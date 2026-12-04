'use strict';
/* ============================================================
   进度同步层: 每台设备进度双写 (localStorage + 服务端)
   服务端按 IP 分配固定设备 ID → 浏览器清缓存后仍能找回进度
   file:// 直开(桌面)自动降级为纯 localStorage
   存档键注册制: 各存档模块在加载期顶层调 registerSyncKeys(或经
   SyncDB.slot 创建即注册)。全部 <script defer> 执行完之后才会收到
   服务器镜像, 注册永远先于回填 — "新模式存档"不再跨层改本文件。
   开发档存档隔离 (T-W1c W1c-01, 蓝本 §4.4; T-W4 W4-00 起第一项改读产线默认档
   常量 WT_PROD_SIZE): WT_SIZE 非产线档或开发专属入口
   ?wtDemo=1(T-W2 宿主并轨同一判定面)时(装载期可判, config.js 排在本文件
   之前) slot 不注册、init 整体旁路(不发 fetch、
   不把服务端镜像写进 localStorage)、get/set/remove 分流到模块级内存表
   WT_DEV_STORE(与 slot 共用同一张表), push 显式空转——冒险 3 槽 + 建造 +
   背包 + 篝火 kit + 两个直接键, 一个缝全部隔离, 模式文件零改动。产线档
   行为逐字节不变(注册制、双写、推送、镜像回填原样)。
   每键时间戳与回填新旧判定 (2026-12 用户票 存档回退修复): set 时给每键
   盖 '<key>.ts' 时间戳(localStorage+镜像缓存都带, POST 整份自然往返);
   启动回填不再盲目以服务器为准——本地较新(或服务器无时间戳)的键保本地
   并补推, 服务器较新才收养。背景: 尾批推送本就会丢(800ms 防抖窗口内关页/
   pagehide 补发被浏览器掐/超限被服务器拆线全静默), 旧口径下新会话回填
   会把本地最新档冲回服务器旧快照=「存档回退」; 本地永远同步写(权威),
   服务器降级为备份。
   超限键(单键 >SYNC_KEY_MAX)只落本地不进镜像缓存: 整份 POST 上限
   200KB(server.js 204800 拆连接), 一颗大键会让每次推送全被拒, 连累
   其他键的云端备份; 本地照存(清缓存后云端找回退化为该键拿不到, 但
   「活着的小键」全保)。
============================================================ */
const SYNC_KEYS = [];
function registerSyncKeys(...keys) {
  for (const k of keys) {
    if (SYNC_KEYS.indexOf(k) < 0) SYNC_KEYS.push(k);
  }
}

/* 每键时间戳 meta 后缀与单键镜像上限(字符): '<key>.ts' 随 POST 整份往返;
   上限对齐 server.js 整份 204800 拆连接线, 留余量给同设备其他键 */
const TS_SUFFIX = '.ts';
const SYNC_KEY_MAX = 190000;

/* 开发档判定(装载期一次求值; config.js 排在本文件之前, WT_SIZE 可读):
   非产线档全方法走内存隔离, 产线档原路径不动。放在 enabled 判定之外
   —— enabled 只表「有无 http 面」(开发档下 enabled 仍可为 true), 隔离与
   它正交, 不改 enabled 语义。 */
const WT_DEV_SYNC = WT_SIZE !== WT_PROD_SIZE || WT_DEMO; /* 非产线档, 或开发专属入口(demo 宿主) */
/* 开发档内存存档表(模块级单例): slot 的槽与 get/set/remove 的直用面共用
   同一张表——键 → JSON 字符串, Object.create(null) 防原型链误命中; 只活在
   会话内, 与真实 localStorage 及服务端完全隔离(重载即弃, 重载也换档)。 */
const WT_DEV_STORE = Object.create(null);

let _readyRes = null;
const SyncDB = {
  ready: new Promise((r)=>{
    _readyRes = r;
  }), // 服务器镜像完成后 resolve (file:// 或离线立即) — 每日预算等它, 见 main.js setupBudgets
  enabled: (typeof location !== 'undefined' && location.protocol.indexOf('http') === 0),
  deviceId: null,
  cache: {}, // 服务端整份镜像
  dirty: new Set(), // 本次会话本地改过的键 (防加载竞态覆盖)
  loaded: false,
  _timer: 0,

  init() {
    if (WT_DEV_SYNC) {
      /* 开发档: 镜像获取与回填整体旁路 — 不发 fetch, 也不把服务端镜像的
         每一个键写进 localStorage(现状回填会写镜像里的全部键, 不止
         SYNC_KEYS——隔离的主目标)。ready 立即 resolve, 每日预算照常走。 */
      _readyRes(); return;
    }
    if (!this.enabled) {
      _readyRes(); return;
    }
    fetch('/id', {cache: 'no-store'})
        .then((r)=>r.json())
        .then(({id})=>{
          this.deviceId = id;
          return fetch('/progress?id=' + encodeURIComponent(id), {cache: 'no-store'});
        })
        .then((r)=>r.ok ? r.json() : {})
        .then((blob)=>{
          /* 回填(新旧判定版, 存档回退修复): 逐键比本地与镜像的时间戳,
             本地较新(或服务器无时间戳)保本地并补推, 服务器较新才收养——
             旧口径盲目以服务器为准, 上会话尾部推送一丢(关页时序/超限拆线),
             新会话一开机就把本地最新档冲回服务器旧快照。dirty 键(本会话
             已写)照旧铁定不动。ts meta 键只随主键判定, 不当数据直写。 */
          let changed = false;
          const localRead = (k) => {
            try {
              return localStorage.getItem(k);
            } catch (e) {
              return null;
            }
          };
          const tsOf = (s) => (parseInt(s, 10) || 0);
          for (const k in blob) {
            if (k.slice(-TS_SUFFIX.length) === TS_SUFFIX) continue;
            if (this.dirty.has(k)) continue;
            const local = localRead(k);
            const localTs = tsOf(localRead(k + TS_SUFFIX) || '0');
            const serverTs = tsOf(blob[k + TS_SUFFIX] || '0');
            if (local !== null && localTs >= serverTs) {
              /* 本地赢: 镜像缓存也装本地(get 是缓存优先, 不装则本会话读脏);
                 与服务器有分歧 → 补推本地(含 ts)让服务器追上 */
              this.cache[k] = local;
              this.cache[k + TS_SUFFIX] = String(localTs);
              if (local !== blob[k]) changed = true;
            } else {
              this.cache[k] = blob[k];
              this.cache[k + TS_SUFFIX] = String(serverTs);
              try {
                localStorage.setItem(k, blob[k]);
                localStorage.setItem(k + TS_SUFFIX, String(serverTs));
              } catch (e) {}
            }
          }
          // 老玩家本地有进度而服务端还没有 → 补传
          for (const k of SYNC_KEYS) {
            if (this.cache[k] === undefined) {
              const local = localRead(k);
              if (local !== null) {
                this.cache[k] = local; changed = true;
                const t = localRead(k + TS_SUFFIX);
                if (t !== null) this.cache[k + TS_SUFFIX] = t;
              }
            }
          }
          this.loaded = true;
          if (changed) this.push();
          _readyRes();
        })
        .catch(()=>{
          /* 桌面/离线: 静默降级 */ _readyRes();
        });
  },

  get(key) {
    if (WT_DEV_SYNC) {
      /* 开发档: 只读内存表, miss 返 null(与 localStorage.getItem miss 同形) */
      return Object.prototype.hasOwnProperty.call(WT_DEV_STORE, key) ? WT_DEV_STORE[key] : null;
    }
    if (Object.prototype.hasOwnProperty.call(this.cache, key)) return this.cache[key];
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  },
  /* 存档槽: 声明即得 load/save/reset (逻辑在 js/save-slot.js, 纯函数可单测)
     创建即注册进 SYNC_KEYS(加载期顶层调用, 先于服务器镜像到达, 无回填竞态) */
  slot(key, schema) {
    /* 开发档 slot 不注册: 经 slot 的 8 个存档键不进 SYNC_KEYS 册, 隔离可被
       SYNC_KEYS 直接观察(默认档注册制原样)。口径注(T-W2 全链装载实测,
       两版探针互证): js/daily-budget.js 与 js/camp-rotation-core.js 直调
       registerSyncKeys 的 3 键(daily_budget_save/play_extra_save/
       camp_rotation_save)开发档下仍登记——它们不经 slot, 本注不覆盖;
       init 旁路后 SYNC_KEYS 在开发档无消费方(回填/补传不跑), 3 键纯登记,
       其数据读写走 get/set 内存表, 零 localStorage 写、零网络(boot 口径
       全链实测: 假 localStorage 写 0 条、假 fetch 0 条)。 */
    if (!WT_DEV_SYNC) registerSyncKeys(key);
    return mkSaveSlot(
        {get: (k)=>this.get(k), set: (k, v)=>this.set(k, v), remove: (k)=>this.remove(k)},
        key, schema);
  },
  set(key, value) {
    if (WT_DEV_SYNC) {
      /* 开发档: 只写内存表 — 本方法现状每次直写 localStorage, 是隔离的
         直写面(main.js 每日预算与营地轮换不走 slot, 经此入口), 必须分流 */
      WT_DEV_STORE[key] = value; return;
    }
    try {
      localStorage.setItem(key, value);
    } catch (e) {}
    const ts = String(Date.now()); /* 每键时间戳: 回填新旧判定的依据(头注) */
    try {
      localStorage.setItem(key + TS_SUFFIX, ts);
    } catch (e) {}
    this.cache[key + TS_SUFFIX] = ts;
    /* 超单键上限: 只落本地不进镜像缓存(头注「超限键」节)——整份 POST 会
       超服务器 200KB 线被拆连接, 连累其他键的备份; 缓存里留旧值(若有),
       新旧判定保本地, 服务器端该键停在旧副本 */
    if (value.length <= SYNC_KEY_MAX) this.cache[key] = value;
    this.dirty.add(key);
    this.schedule();
  },
  remove(key) {
    if (WT_DEV_SYNC) {
      delete WT_DEV_STORE[key]; return;
    }
    try {
      localStorage.removeItem(key);
    } catch (e) {}
    try {
      localStorage.removeItem(key + TS_SUFFIX);
    } catch (e) {}
    delete this.cache[key];
    delete this.cache[key + TS_SUFFIX];
    this.dirty.add(key);
    this.schedule();
  },

  schedule() {
    if (!this.enabled) return;
    clearTimeout(this._timer);
    this._timer = setTimeout(()=>this.push(), 800);
  },
  push() {
    if (WT_DEV_SYNC) return; /* 开发档显式空转: 不向服务端推送任何开发档
        状态。deviceId 恒为 null(init 旁路不发 /id), 下方既有 !this.deviceId
        早退本已覆盖, 按蓝本 §4.4 要求显式分支写明 */
    if (!this.enabled || !this.deviceId) return;
    try {
      fetch('/progress?id=' + encodeURIComponent(this.deviceId), {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(this.cache),
        keepalive: true, /* 关页补发也要能发出去: unload 期普通 fetch 常被浏览器
            掐掉(尾部存档丢失的推手之一); keepalive 内保活(64KB 上限, 超限本
            请求直接 reject, catch 吞掉与旧行为同形) */
      }).catch(()=>{});
    } catch (e) {}
  },
};
SyncDB.init();
addEventListener('pagehide', ()=>SyncDB.push());
