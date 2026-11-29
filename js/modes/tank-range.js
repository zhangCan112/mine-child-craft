'use strict';
/* ============================================================
   坦克演习场 (TankRangeMode, 术语见 GLOSSARY.md) — 应用层
   ------------------------------------------------------------
   载具能力的第一个投放场: 96×96 多地形场(丘陵·峡谷·乱石阵·瞭望台)
   + 五类可破坏靶(靶排·环靶·靶墙·靶屋红心·远距靶塔)。
   进场先在出发配置页选好坦克与怪物(主菜单坦克卡 → #menuTank: 坦克一行 +
   怪物一行): 六款坦克样子/颜色/炮弹/性能各异, 卡片按 order 排序; 点"出发"
   才重建演习场(没变直回战场保进度), Esc 随时回来换; 张廷彧号自带四联追踪
   导弹(索敌政策 nearestFoe 经 Tank.targeter 注入引擎)。怪物走共享怪物库
   (js/mobs.js, 竞技场同款五怪): 出发配置页与游戏内浮动面板(#mobPicker,
   👾 按钮/M 键)共用同一份 mobCfg, 一次性部署无波次, 清场后按 R 再来一批。
   炮弹被怪物身体阻挡即引爆(真直击)。伤害走本文件的 TANK_VS_MOBS 表
   (直击/波及/碾压, 各型号同伤, 对孩子公平)。
   政策全在此层(引擎不知道"提示"与"语音"):
   · E 键与触屏 🚙 按钮同走 Tank.toggle(单一入口)
   · 靠近邀请语音 10 秒节流; 上下车话术随 toggle 结果
   · Esc/菜单保底下车; 不挖不放, 隐藏方块高亮
   场景每次进入重建(switchMode 已 clearWorld), 天然"退出还原"。
   ============================================================ */
/* 场心恒等式(蓝本 §4.7): 原点偏移 o = PHASE1_CENTER − 64(160² 场心 (64,64)
   即图心 − 16, o=0 现值不变; 320² PHASE1_CENTER=144 → 场 96..192)。
   Node require 域(test/tank-mode.test.js)不装 config → typeof 守卫兜零偏移,
   风格同 08a rwO/wwO 先例 */
const TR_O = (typeof PHASE1_CENTER !== 'undefined') ?
  {x: PHASE1_CENTER.x - 64, z: PHASE1_CENTER.z - 64} : {x: 0, z: 0};

const TANK_RANGE = {
  x0: 16 + TR_O.x, z0: 16 + TR_O.z, x1: 112 + TR_O.x, z1: 112 + TR_O.z, // 围栏内场地 96×96(场心 64+o 随核, 恒等钉测守)
  groundY: 12, // 草地顶层(y=12, 站立面 y=13)
  tank: {x: 56 + TR_O.x, z: 94 + TR_O.z, yaw: 0}, // 坦克初始位(南区, 朝 -Z 正对全场)
  spawn: {x: 59.5 + TR_O.x, z: 98 + TR_O.z, yaw: 0}, // 玩家出生在坦克侧后方, 抬眼即见坦克
  targetId: 16, // 靶方块 id(红羊毛): 建靶与命中判定, 演习场专属玩法
};
/* 坦克打怪物伤害表(本模式唯一消费者, 归位自 config.js; 怪物血量沿用
   MOB_TYPES(js/mob-registry.js)原值) direct=直击(炮弹碰身体或近爆心) splash=波及起点
   edge=波及边缘(线性递减) crush=碾压
   调参依据真机试玩: 近弹必须一炮一个脆怪(僵尸30), 否则像"没伤害" */
const TANK_VS_MOBS = {
  direct: 40, splash: 42, edge: 12, crush: 40,
  blastR: 3.1, // 爆炸波及判定半径(格, ≈ shellR+0.9)
  blastDy: 7, // 波及高度差(格): 放宽到 7 让低飞的末影龙(flyY=地面+6)能被平地炮波及
};

let selModel = 'classic'; // 当前坦克型号(TANK_MODELS 键; 出发配置页点卡切换)
let placedModel = null; let placedMob = null; // 场上实际部署的型号/怪种(出发时比对, 变了才重建)

let speakArmed = 10; // 邀请语音计时: 初始即"到点"(首靠近就说)
let praiseT = 0; // 命中表扬节流计时(pad 实测: iOS TTS 频繁
// cancel+speak 是连环炮掉帧源之一, 3 秒最多一句)
let hitCount = 0; // 已命中炮数(爆炸炸到靶才算)
let killCount = 0; // 已消灭怪物数(跨批累计, 过程性表扬)
let deployed = false; let clearPraised = false;

/* ---------- 选怪: 游戏内浮动面板(👾 按钮 / M 键开关) ----------
   训练场是单边选靶, 不做竞技场那种"赛前双方配置页";
   面板选种类和数量 → 一次性部署; R 随时按当前配置再来一批
   种类清单来自怪物库的 spawnable()(mix 伪类型已在引擎侧排除):
   以后加怪自动出现 */
const mobCfg = {type: 'zombie', count: 6};
const RANGE_MOBS_MAX = 30;
let pickerBuilt = false; let pickerOpen = false;
let pkPicker = null; /* 选怪按钮组(mkMobPicker 实例: 分组渲染与选中态重读收编 kit) */
let pkCntEl = null; let pkEl = null;

function buildPicker() {
  if (pickerBuilt) {
    updatePicker(); return;
  }
  pickerBuilt = true;
  pkEl = document.getElementById('mobPicker');
  /* 选怪按钮族收编 ModeKit.mkMobPicker(评审候选 6): 头像+名字+谱系分组簇
     +active 高亮在 kit, 键清单动态来自怪物库(families→spawnable,
     以后加怪自动出现); 整组重画自带幂等(类名撞车的历史教训不再是双保险) */
  pkPicker = mkMobPicker({
    mount: document.getElementById('pkMobBtns'),
    activeOf: () => mobCfg.type,
    onPick(k) {
      mobCfg.type = k; updatePicker();
    },
  });
  pkPicker.render();
  pkCntEl = document.getElementById('pkCnt');
  document.getElementById('pkCntM').onclick = ()=>{
    mobCfg.count = Math.max(1, mobCfg.count - 1); updatePicker();
  };
  document.getElementById('pkCntP').onclick = ()=>{
    mobCfg.count = Math.min(RANGE_MOBS_MAX, mobCfg.count + 1); updatePicker();
  };
  document.getElementById('pkGo').onclick = ()=> deployMobs(); // 部署即关面板
  document.getElementById('pkClose').onclick = ()=> togglePicker(false);
  updatePicker();
}
function updatePicker() {
  if (!pickerBuilt) return;
  if (pkPicker) pkPicker.sync(); /* 选中态经按钮组重读(activeOf→mobCfg.type) */
  if (pkCntEl) pkCntEl.textContent = mobCfg.count;
}
function togglePicker(open) {
  pickerOpen = (open !== undefined) ? open : !pickerOpen;
  if (pkEl) pkEl.classList.toggle('open', pickerOpen);
  if (pickerOpen) updatePicker();
}

function speakForToggle(r) {
  const def = Tank.model(selModel);
  if (r === 'entered') {
    SpeechKit.speak('开坦克喽！你开的是' + def.name + '！');
    showToast('🚙 ' + def.name + ' 出动！W 前进 · S 倒车 · A D 转向 · 左键开炮 · E 下车');
  } else if (r === 'exited') {
    SpeechKit.speak('下车喽，再见！'); showToast('🚙 下车');
  } else if (r === 'far') {
    showToast('🚙 先走近坦克一点');
  }
}

/* ---------- 出发配置页: 坦克一行(按 order 排序) + 怪物一行 ----------
   主菜单坦克卡 → 本页(buildMenu 刷新高亮); 卡片只改选择, 重建演习场
   收在"出发"(launchField) — 浏览几款再出发只重建一次, 没变则直回战场保进度 */
function buildTankMenu() {
  const grid = document.getElementById('tankPick');
  if (grid) {
    grid.innerHTML = ''; // 幂等: 每次重绘(高亮随 selModel 走)
    const keys = Object.keys(TANK_MODELS)
        .sort((a, b) => (TANK_MODELS[a].order || 99) - (TANK_MODELS[b].order || 99));
    for (const key of keys) {
      const def = TANK_MODELS[key];
      const div = document.createElement('div');
      div.className = 'scene-card';
      div.classList.toggle('active', key === selModel); // 高亮当前型号(与选怪面板同法)
      div.dataset.model = key;
      div.innerHTML = '<div class="big"><img alt="' + def.name + '" src="' + Tank.icon(key) + '"></div>' +
        '<h2>' + def.name + '</h2><small>' + def.desc + '</small>';
      div.onclick = ()=>{
        selectTank(key);
      };
      grid.appendChild(div);
    }
  }
  /* 怪物行: 与游戏内 👾 面板同一份 mobCfg(选的种类即出发部署的第一批) —
     按钮族同走 mkMobPicker, 差异经 opts: 卡片流平铺(groupOf 恒 null, 不建
     谱系组头) + scene-card 卡片结构(itemTag/itemCls/itemHtml) */
  const mrow = document.getElementById('tankMobPick');
  if (mrow) {
    mkMobPicker({
      mount: mrow,
      groupOf: () => null,
      itemTag: 'div',
      itemCls: 'scene-card',
      itemHtml: (k) => '<div class="big"><img alt="" src="' + Mobs.face(k) + '"></div>' +
        '<h2>' + Mobs.types[k].name + '</h2>',
      activeOf: () => mobCfg.type,
      onPick(k) {
        mobCfg.type = k; buildTankMenu(); // 重画刷新高亮(与选坦克卡同法)
      },
    }).render();
  }
  const go = document.getElementById('tankGoBtn');
  if (go) go.onclick = ()=> launchField();
}

/* 选车页点卡: 只改选择并刷新高亮(换车重建收在"出发") */
function selectTank(key) {
  if (!TANK_MODELS[key] || key === selModel) return;
  selModel = key;
  buildTankMenu();
  showToast('🚙 ' + TANK_MODELS[key].name + ' 就绪！');
}

/* 出发: 型号或怪种变了才重建演习场(没变直接回战场, 进度不丢) */
function launchField() {
  if (selModel !== placedModel || mobCfg.type !== placedMob) enterField();
  requestLock();
}

/* 开炮单一入口: 桌面左键与触屏 💥 按钮共用, 装填中给提示 */
function fireOnce() {
  if (!Tank.driving()) return;
  const r = Tank.fire();
  if (r === 'cooldown') showToast('⏳ 装填中…');
}

/* 爆炸保护: 只护平坦草海(全图 y≤groundY 的草/泥基层) —
   丘陵草帽在 y≥13、峡谷石壁/乱石/围栏都不是草海, 照炸 */
function keepGround(id, bx, by) {
  return by <= TANK_RANGE.groundY && (id === 1 || id === 2);
}

/* 爆炸回调(引擎在命中点回调, 带爆点坐标): 炸到靶表扬 + 波及怪物 —
   直击(近爆心)满伤, 边缘按距离线性衰减 */
function onBoom(x, y, z, res) {
  const hits = (res.counts && res.counts[TANK_RANGE.targetId]) || 0;
  if (hits > 0) {
    hitCount++;
    if (praiseT <= 0) { // 表扬 3 秒节流(计数照常累计, 语音不刷屏)
      praiseT = 3;
      SpeechKit.speak('打中啦！好厉害！');
    }
    showToast('🎯 命中 ' + hitCount);
  }
  for (const m of Mobs.near(x, z, TANK_VS_MOBS.blastR, y, TANK_VS_MOBS.blastDy)) {
    const d = Math.hypot(m.pos.x - x, m.pos.z - z);
    const dmg = d < 1.2 ? TANK_VS_MOBS.direct :
      Math.round(TANK_VS_MOBS.splash - (TANK_VS_MOBS.splash - TANK_VS_MOBS.edge) *
          Math.min(1, d / TANK_VS_MOBS.blastR));
    const r = Mobs.hit(m, dmg, m.pos.x - x, m.pos.z - z, 0.8);
    if (r.freshDead) onKill(m);
  }
}

/* 炮弹障碍: 怪物身体挡炮弹, 碰上即停在接触点引爆(真·直击)。
   注册进 Tank.obstacle(物理缝), "什么挡炮弹"的判定归模式层 */
function mobSolid(x, y, z) {
  for (const m of Mobs.list()) {
    if (m.dead || m.gone) continue;
    if (Math.hypot(m.pos.x - x, m.pos.z - z) > m.cfg.hitR + 0.35) continue;
    if (y < m.pos.y - 0.3 || y > m.pos.y + m.cfg.h) continue;
    return true;
  }
  return false;
}

/* 导弹索敌: 64 格内最近活怪的身体中心(张廷彧号追踪导弹用)。
   与 mobSolid 同族的 seam: 注册进 Tank.targeter, "谁是敌人"归模式层,
   引擎只拿坐标做转向(飞行怪按 3D 距离一起算, 低飞的龙也追得到) */
function nearestFoe(x, y, z) {
  let best = null; let bestD = 64;
  for (const m of Mobs.list()) {
    if (m.dead || m.gone) continue;
    const cy = m.pos.y + (m.cfg.h || 1.9)*0.5;
    const d = Math.hypot(m.pos.x - x, cy - y, m.pos.z - z);
    if (d < bestD) {
      bestD = d; best = m;
    }
  }
  if (!best) return null;
  return {x: best.pos.x, y: best.pos.y + (best.cfg.h || 1.9)*0.5, z: best.pos.z};
}

/* 击杀反馈: 碎块 + 计数(死亡音效怪物库已播, 话术是模式政策) —
   逐怪碎块色收在怪物库(Mobs.debrisColor, 与竞技场共用), 缺省灰 */
function onKill(m) {
  killCount++;
  CombatKit.killBurst(m, killCount, {after: checkCleared}); /* 击杀观感(CombatKit, C6-T3): 碎块+计数 toast, 清场表扬挂尾回调 */
}

function aliveCount() {
  return Mobs.list().filter((m) => !m.dead && !m.gone).length;
}

/* 清场播报: 一批全灭 → 表扬一次(不罚失误, R 再来) */
function checkCleared() {
  if (deployed && !clearPraised && aliveCount() === 0) {
    clearPraised = true;
    SpeechKit.speak('全部消灭！你好棒！按 R 再来一批吧！');
    showToast('🎉 全部消灭！R 再来 · Esc 换怪物');
  }
}

/* ---------- 部署: 面板配置一次性撒进场(围栏内, 避开坦克与头顶障碍) ---------- */
function deployMobs() {
  Mobs.clear(); // 先清当前批(击杀计数跨批累计, 不清零)
  deployed = true;
  clearPraised = false;
  togglePicker(false);
  const tk = TANK_RANGE.tank;
  let placed = 0; let salt = 7;
  while (placed < mobCfg.count && salt < 4000) {
    /* 撒怪域随核: 引 TR_O 同乘 o(160² o=0 恒等回原值 [24,104], 320² 随场平移入场) */
    const x = TR_O.x + 24 + Math.floor(SceneKit.rand(salt, 11, 1)*80);
    const z = TR_O.z + 24 + Math.floor(SceneKit.rand(salt, 13, 2)*80);
    salt += 7;
    if (Math.hypot(x - tk.x, z - tk.z) < 12) continue; /* 别刷在坦克脸上 */
    if (isSolid(getBlock(x, groundTop(x, z) + 1, z))) continue; /* 头顶要有净空 */
    Mobs.spawn(mobCfg.type, x + 0.5, z + 0.5, {
      label: {prefix: '', color: '#ffd44d'}, /* 名牌: 名字+血条, 无阵营前缀 */
      /* 游荡栅栏随核: 四界引 TR_O 同乘 o(160² o=0 恒等回原值; 怪物库本能, 可关) */
      wander: {x0: 18 + TR_O.x, x1: 110 + TR_O.x, z0: 18 + TR_O.z, z1: 110 + TR_O.z},
      flyY: TANK_RANGE.groundY + 6, /* 飞行怪(末影龙)巡航高度: 低飞才够得着(平地炮波及) */
    });
    placed++;
  }
  /* 报实际部署数: 场地极端拥挤时 while 可能提前放弃, 说 8 只实际 5 只
     对 6 岁用户是"听到的和看到的不一样" */
  const nm = (Mobs.types[mobCfg.type] || {}).name || '';
  SpeechKit.speak(placed + '只' + nm + '来啦！开炮！');
  showToast('👾 ' + nm + ' × ' + placed);
}

/* ---------- 建场: 全图草海为底, 围栏内布设多地形与多类靶 ----------
   布局(俯视, x→东 z→南): 西北丘陵 · 西侧峡谷 | 中部环靶 · 中东乱石阵 |
   东侧爬坡+瞭望台 | 南区靶屋/靶排(近) → 中距靶墙 → 北端远距靶塔 */
function buildRange() {
  const R = TANK_RANGE; const G = R.groundY; const T = R.targetId;

  /* 草海打底(全图铺到边界, 围栏外也有地平线, 不见虚空)。
     160² 沿用一期硬域 0..127(东/南各 32 格缺口是现网既有潜伏缺陷,
     快照锁原样、留 PO 后裁); 非默认档满铺到 WORLD_W−1 / WORLD_D−1,
     与原点平移同一提交, 否则扩容档场地四边都是无地面带(蓝本 §4.7)。
     Node require 域 TR_O 兜零 → 走 127 分支, 不碰 WORLD_W(未装载) */
  const edgeX = (TR_O.x === 0 && TR_O.z === 0) ? 127 : WORLD_W - 1;
  const edgeZ = (TR_O.x === 0 && TR_O.z === 0) ? 127 : WORLD_D - 1;
  SceneKit.fill(0, G-2, 0, edgeX, G-1, edgeZ, 2);
  SceneKit.fill(0, G, 0, edgeX, G, edgeZ, 1);

  /* 石围栏(高 3): 演习场一圈, 坦克宽 1.9 格不设窄口 */
  SceneKit.fill(R.x0-1, G+1, R.z0-1, R.x1+1, G+3, R.z0-1, 3);
  SceneKit.fill(R.x0-1, G+1, R.z1+1, R.x1+1, G+3, R.z1+1, 3);
  SceneKit.fill(R.x0-1, G+1, R.z0, R.x0-1, G+3, R.z1, 3);
  SceneKit.fill(R.x1+1, G+1, R.z0, R.x1+1, G+3, R.z1, 3);

  /* 西北丘陵 ×2(双层草帽, 可炸出弹坑) */
  SceneKit.fill(20 + TR_O.x, G+1, 18 + TR_O.z, 32 + TR_O.x, G+2, 30 + TR_O.z, 2);
  SceneKit.fill(20 + TR_O.x, G+3, 18 + TR_O.z, 32 + TR_O.x, G+3, 30 + TR_O.z, 1);
  SceneKit.fill(34 + TR_O.x, G+1, 20 + TR_O.z, 46 + TR_O.x, G+3, 34 + TR_O.z, 2);
  SceneKit.fill(34 + TR_O.x, G+4, 20 + TR_O.z, 46 + TR_O.x, G+4, 34 + TR_O.z, 1);

  /* 西侧南北峡谷: 双石壁(高 4)夹 6 宽通道, 穿行与掩体射击 */
  SceneKit.fill(24 + TR_O.x, G+1, 44 + TR_O.z, 24 + TR_O.x, G+4, 104 + TR_O.z, 3);
  SceneKit.fill(31 + TR_O.x, G+1, 44 + TR_O.z, 31 + TR_O.x, G+4, 104 + TR_O.z, 3);

  /* 中东乱石阵: 石/圆石确定性散布(掩体, 可被炸毁)
     掷点吃索引 i 非坐标, rand 序列不动; 世界坐标 = 内容坐标 + o */
  for (let i=0; i<26; i++) {
    const x = 88 + Math.floor(SceneKit.rand(i, 7, 1)*18);
    const z = 44 + Math.floor(SceneKit.rand(i, 9, 2)*24);
    SceneKit.fill(x + TR_O.x, G+1, z + TR_O.z, x + TR_O.x, G+1 + (i % 2), z + TR_O.z,
        (i % 3 === 0) ? 3 : 4);
  }

  /* 东侧履带爬坡(六级台阶) → 瞭望台(全场制高点, 顶上旗杆蓝旗) */
  for (let i=0; i<6; i++) {
    SceneKit.fill(96-i + TR_O.x, G+1, 88 + TR_O.z, 96-i + TR_O.x, G+1+i, 100 + TR_O.z, 3);
  }
  SceneKit.fill(78 + TR_O.x, G+1, 88 + TR_O.z, 90 + TR_O.x, G+6, 100 + TR_O.z, 3);
  SceneKit.fill(84 + TR_O.x, G+7, 94 + TR_O.z, 84 + TR_O.x, G+11, 94 + TR_O.z, 5); /* 旗杆(木头) */
  SceneKit.fill(85 + TR_O.x, G+10, 93 + TR_O.z, 86 + TR_O.x, G+11, 93 + TR_O.z, 15); /* 蓝旗 */

  /* 近距靶排 ×7(双柱, 新手直线练习) */
  for (let x=44; x<=68; x+=4) {
    SceneKit.fill(x + TR_O.x, G+1, 80 + TR_O.z, x + TR_O.x, G+2, 80 + TR_O.z, T);
  }

  /* 环心散靶 ×8(绕场心两格一圈, 练绕场机动射击) */
  for (let i=0; i<8; i++) {
    const a = i/8*Math.PI*2;
    const x = Math.round((64 + TR_O.x) + Math.cos(a)*10);
    const z = Math.round((64 + TR_O.z) + Math.sin(a)*10);
    SceneKit.fill(x, G+1, z, x, G+1, z, T);
  }

  /* 中距靶墙 ×3(5 宽 3 高) */
  for (const wx of [36, 60, 84]) {
    SceneKit.fill(wx + TR_O.x, G+1, 58 + TR_O.z, wx+4 + TR_O.x, G+3, 58 + TR_O.z, T);
  }

  /* 靶屋 ×2(木壳红心: 炸开外壳露出靶心; hx 比较吃内容坐标, 不动) */
  for (const hx of [36, 90]) {
    const hz = (hx === 36) ? 86 : 74;
    SceneKit.fill(hx + TR_O.x, G+1, hz + TR_O.z, hx+6 + TR_O.x, G+3, hz+4 + TR_O.z, 6); /* 木壳 */
    SceneKit.fill(hx+2 + TR_O.x, G+1, hz+1 + TR_O.z, hx+4 + TR_O.x, G+2, hz+3 + TR_O.z, T); /* 红心 */
  }

  /* 远距靶塔 ×2(3×3 底 · 8 高, 远程射击的显眼目标) */
  for (const tx of [33, 87]) {
    SceneKit.fill(tx + TR_O.x, G+1, 28 + TR_O.z, tx+2 + TR_O.x, G+8, 30 + TR_O.z, T);
  }
}

/* 模式钩子一次注册(Tank.clear 只清实体不解除钩子): 命中反馈/爆炸保护/
   炮弹障碍/导弹索敌 — "什么该炸/谁挡炮弹/谁是敌"归模式层, 引擎只回调 */
Tank.onExplode(onBoom);
Tank.protect(keepGround);
Tank.obstacle(mobSolid);
Tank.targeter(nearestFoe);

/* 进场/换车同一条路: 清场 → 建场 → 放当前型号的坦克 → 出生。
   switchMode 进来时 world 已清, loadScene 的清场再兜一次"换车型重建"(幂等) */
function enterField() {
  Tank.clear();
  loadScene(buildRange); // 场景装填 seam: 建场+收尾重建一步到位(漏收尾整场不可见已成历史)
  Tank.place(TANK_RANGE.tank.x, TANK_RANGE.groundY+1, TANK_RANGE.tank.z,
      {yaw: TANK_RANGE.tank.yaw, model: selModel});
  ModeKit.spawn(TANK_RANGE.spawn.x, TANK_RANGE.groundY+1, TANK_RANGE.spawn.z, {yaw: TANK_RANGE.spawn.yaw});
  buildPicker(); /* 游戏内选怪面板(只绑一次) */
  buildTankMenu(); /* 出发配置页刷新(高亮随 selModel/mobCfg) */
  placedModel = selModel; /* 记住场上部署, 出发时没变就不重建(保进度) */
  placedMob = mobCfg.type;
  speakArmed = 10; // 重进模式即可再次邀请
  praiseT = 0;
  hitCount = 0; killCount = 0;
  deployed = false; clearPraised = false;
  deployMobs(); // 第一批: 默认僵尸×6, 挑完坦克进场即有得玩
}

const TankRangeMode = mkMode({
  id: 'tank',

  init() {
    enterField();
  },

  buildMenu() {
    buildTankMenu();
  }, // Esc/主菜单进选坦克页时刷新高亮(与建造模式同钩子)

  cleanup() {
    togglePicker(false); /* 选怪面板是 index.html 静态浮层: .open 类不随模式卸载,
       开着退场会渗进菜单/其他模式(pkClose/pkGo 之外的第三条关闭路=模式边界) */
    Tank.clear();
    Mobs.clear(); // 共享怪物: 回收名牌/挂件并冲刷批次
  },

  onKey(code) {
    if (code === 'KeyE') speakForToggle(Tank.toggle());
    else if (code === 'KeyR') deployMobs(); // 清场/想换批: 按当前配置再来一批
    else if (code === 'KeyM') togglePicker(); // 换怪物面板(游戏内, 与触屏 👾 同入口)
  },

  onMouse(button) {/* 左键开炮(准星方向 = 车头目标 + 视角俯仰) */
    if (button === 0) fireOnce();
  },

  /* 靠近邀请: 未驾驶 + 近旁有车 + 距上次满 10 秒 → 语音一次;
     怪物本能(游荡/受击/死亡/名牌)在 Mobs.update, 碾压与清场播报在此 */
  update(dt) {
    speakArmed += dt;
    praiseT = Math.max(0, praiseT - dt);
    if (!Tank.driving() && Tank.nearby() !== null && speakArmed >= 10) {
      speakArmed = 0;
      const def = Tank.model(selModel);
      SpeechKit.speak('要开坦克吗？' + def.name + '在等你哦！按 E！');
    }
    Mobs.update(dt);
    /* 坦克碾压: 驾驶中贴身即压(脆怪一发, 硬怪要补炮——孩子的最爱) */
    const tp = Tank.driving() ? Tank.at() : null;
    if (tp) {
      for (const m of Mobs.near(tp.x, tp.z, 1.8, tp.y, 2.5)) {
        const r = Mobs.hit(m, TANK_VS_MOBS.crush, m.pos.x - tp.x, m.pos.z - tp.z, 0.5);
        if (r.freshDead) onKill(m);
      }
    }
    Mobs.render();
    checkCleared();
  },

  hud() {
    let lines;
    const def = Tank.model(selModel);
    if (Tank.driving()) {
      const n = aliveCount();
      lines = ['🚙 ' + def.name + ' · 左键/💥 开炮 · E 下车'];
      if (n > 0) lines.push('👾 剩 ' + n + ' 只 · 冲上去压！');
      else if (deployed) lines.push('🎉 全消灭！R 再来 · M 换怪物');
      if (killCount > 0) lines.push('☠️ 已消灭 ' + killCount);
      if (hitCount > 0) lines.push('🎯 已命中 ' + hitCount);
      lines.push('Esc 换坦克');
    } else if (Tank.nearby() !== null) lines = ['🚙 按 E 开坦克 · ' + def.name + ' · M 换怪物'];
    else return [];
    lines.push('FPS ' + fps); // 与竞技场/建造同款帧率显示(pad 排查刚需)
    return lines;
  },

  touch: [ /* 开炮/上下车 常用(右缘动作条); 选怪低频 → 顶部小键区(用户拍板 2026-10-24) */
    {icon: 'tank', label: '上下车', act() {
      speakForToggle(Tank.toggle());
    }},
    {icon: 'boom', label: '开炮', act: fireOnce},
    {icon: 'creeper', label: '选怪物', rare: true, act() {
      togglePicker();
    }}, // 换怪物面板(部署在面板里, 与 M 键同入口)
  ],

  onMenu() {
    Tank.exitAll();
    togglePicker(false); /* 暂停进菜单时收起浮动选怪面板: .open 面板(z 40)会浮在菜单页之上(T2b, pad spec §7) */
  }, // Esc/暂停保底: 人在车里也要安全落地
  onHighlight() {
    return false;
  }, // 本模式不挖不放, 隐藏方块高亮
});

if (typeof module !== 'undefined' && module.exports) module.exports = TankRangeMode;
