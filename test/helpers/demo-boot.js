'use strict';
/* ============================================================
   DemoBootKit — 带参全链引导装具(测试 helper)
   一句话职责: 按 index.html 真实顺序在独立 vm 上下文里装载全链(lib/ 除外,
   THREE 用全放行桩), 供带入口参数的会话测试(T-W2 宿主行为 / 存档隔离
   两会话钉测)把「脚本什么时候到」显式推进到任意步; 每次调用新建会话,
   隔离钉测把同一个内存 localStorage 对象交给两个会话。
   interface: mkBoot({search, localStorage, protocol}) → {ctx, load, run,
     deliver, fire, injected, links, fetches, replaces, timers, location,
     probe}
   与 test/boot.test.js 的差别(蓝本 §6.4 的四个坑, 每样都是实踩过的坑):
   ① location.search 按用例给、href 可读可设, location.replace 是录制型
     (记下 URL 不真跳转 — 重载型的全部可观察行为就是 replace 的实参);
   ② document.createElement 只对 script/link 返回可触发的假元素(记入
     injected/links, 测试手动调 onload/onerror — 探针侧踩过「对所有标签
     都返回记录对象会破坏 canvas 桩」), 其余标签回落 mkEl; getElementById
     按 id 记忆稳定返回同一实例(同一个元素别记两次);
   ③ fetch 录制型: /id 回固定测试设备 id、/progress 回空进度、/ping 回
     正常; 桩不依赖 AbortController(main.js 心跳传 signal 也不炸);
   ④ setInterval 桩成空转、setTimeout 记录不执行(全链的 10 秒心跳定时器
     会挂住 Node 进程尾; 异步回调不跑, 时序由测试显式推进)。
   另: localStorage 由调用方传入(隔离钉测共享同一对象 — 隔离的判据面);
   codeOverrides 按 src 换源装载(隔离钉测的有牙自证: 换入删了析取项的
   sync.js 变异源, 证明断言不是空转); pagehide 等全局监听记入 fire 面
   (关页兜底存档由测试显式触发); probe(expr) 在 vm 域求值并 JSON 往返
   摊平回宿主域(规范 §7.1 第 1 条)。
   依赖(均经全局名, 调用期解析): node:fs/node:path/node:vm +
   test/helpers/fake-dom.js 的 mkEl(假元素唯一来源, conventions §7.2;
   本文件不定义元素工厂, 函数名避开守门的 fakeEl/mkEl/mkFakeEl)
   可测性声明: 装具由消费它的 demo-host / demo-host-isolation 测试覆盖;
   不进 index.html 默认装载序(不是产线文件)。
   ============================================================ */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {mkEl} = require('./fake-dom.js');

const ROOT = path.join(__dirname, '..', '..');

/* 全放行桩: 任意属性/调用/构造都返回自身(boot.test.js 同款) — 只让
   「真错误」(重名/未声明/逻辑抛错)浮出来, 不被缺 DOM/THREE 噪声淹没 */
function mkAnyProxy() {
  const f = function() {
    return any;
  };
  const any = new Proxy(f, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => '{}';
      if (k === Symbol.iterator) {
        return function() {
          return {next: () => ({done: true, value: any})};
        };
      }
      return any;
    },
    set() {
      return true;
    },
    apply() {
      return any;
    },
    construct() {
      return any;
    },
    has() {
      return true;
    },
  });
  return any;
}

function mkBoot(opts) {
  opts = opts || {};
  const search = opts.search || '';
  const protocol = opts.protocol || 'http:'; /* http 面使 SyncDB.enabled 为真 —
      隔离钉测要证的是「http 下也零 /id 零 /progress」, file: 会天然旁路 */
  const mem = opts.localStorage || new Map();
  /* Map 或对象面都可; 统一成 localStorage 方法面给 sandbox */
  const store = typeof mem.getItem === 'function' ? mem : {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
    clear: () => mem.clear(),
  };
  const fetches = [];
  const injected = [];
  const links = [];
  const replaces = [];
  const timers = [];
  const exitLocks = [];
  const blobs = [];
  const objectUrls = [];
  const globalListeners = Object.create(null);
  const elsById = Object.create(null);

  const doc = mkEl('#document');
  doc.exitPointerLock = () => {
    /* 桌面放锁记录(即时型异步切换发起时宿主先放锁, 蓝本 §2.6) */
    exitLocks.push(1);
  };
  doc.createElement = (tag) => {
    const t = String(tag).toLowerCase();
    if (t === 'script') {
      const el = mkEl('script');
      injected.push(el);
      return el;
    }
    if (t === 'link') {
      const el = mkEl('link');
      links.push(el);
      return el;
    }
    if (t === 'canvas') {
      /* world.js 的天体纹理走 canvas.getContext('2d') — 全放行桩吃掉绘制面
         (boot.test.js 的全放行 document 同效); 不给面会在 makeCelestialTexture
         TypeError(探针侧踩过的「所有标签都返回记录对象」反向坑: 只给要的标签) */
      const el = mkEl('canvas');
      el.getContext = () => mkAnyProxy();
      el.toDataURL = () => 'data:;base64,'; /* 世界纹理打包要读回数据面 */
      return el;
    }
    return mkEl(t);
  };
  doc.getElementById = (id) => {
    /* 树扫描优先(真实语义: 只认已在文档中的元素) — demoBuildChrome 建的
       #demoChrome 经 appendChild 入树, 收集器按 id 找得到真身; 未命中时
       创建并挂到 body(模拟 HTML 预置 id 的元素: overlay/score/splash 等
       装载期查询面), 同一 id 稳定返回同一实例 */
    const find = (el) => {
      if (!el) return null;
      if (el.id === id) return el;
      const kids = el.children;
      for (let i = 0; i < kids.length; i++) {
        const hit = find(kids[i]);
        if (hit) return hit;
      }
      return null;
    };
    const inTree = find(doc.body) || find(doc.head);
    if (inTree) return inTree;
    if (!elsById[id]) {
      const el = mkEl('x');
      el.id = id;
      doc.body.appendChild(el);
      elsById[id] = el;
    }
    return elsById[id];
  };
  /* button-icons 等模块在初始化路径消费 document.querySelector(All) —
     空结果面(全链装载 + demo 会话不建这些面板, 空数组即真语义) */
  doc.querySelector = () => null;
  doc.querySelectorAll = () => [];
  doc.head = mkEl('head');
  doc.body = mkEl('body');
  doc.addEventListener = (type, fn) => {
    globalListeners['document:' + type] = fn;
  };

  const location = {
    href: 'index.html' + (search || ''),
    search,
    protocol,
    replace(url) {
      replaces.push(String(url));
    },
  };

  const sandbox = {
    console: {log() {}, warn() {}, error() {}},
    performance: {now: () => 0},
    /* CSV 模板导出(W2-05)的记录桩: Blob 记 parts/type, createObjectURL 记 blob 返回假址 —
       全部记录型, 不真下载; 断言走 blobs/objectUrls 记录面(蓝本 §5.5 下载在浏览器做) */
    Blob: function(parts, opts) {
      const text = (parts || []).map(String).join('');
      blobs.push({text, type: (opts && opts.type) || ''});
      this.parts = parts;
      this.type = (opts && opts.type) || '';
    },
    URL: {createObjectURL(blob) {
      objectUrls.push(blob);
      return 'blob:demo-boot-fake';
    }},
    requestAnimationFrame() {},
    fetch(url, init) {
      const u = String(url);
      fetches.push({url: u, init: init || {}});
      if (u.indexOf('/id') === 0) {
        return Promise.resolve({ok: true, json: () => Promise.resolve({id: 'demo-boot-device'})});
      }
      if (u.indexOf('/progress') === 0) {
        return Promise.resolve({ok: true, json: () => Promise.resolve({})});
      }
      return Promise.resolve({ok: true}); /* /ping 与其它 */
    },
    setTimeout(fn) {
      timers.push(fn);
      return timers.length;
    },
    clearTimeout() {},
    setInterval() {
      return 0;
    },
    clearInterval() {},
    localStorage: store,
    THREE: mkAnyProxy(),
    document: doc,
    navigator: {maxTouchPoints: 0, hardwareConcurrency: 8},
    location,
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    addEventListener(type, fn) {
      globalListeners[type] = fn;
    },
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);

  function listSrcs() {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    return [...html.matchAll(/<script src="([^"]+)"[^>]*><\/script>/g)]
        .map((m) => m[1]).filter((s) => !s.startsWith('lib/'));
  }
  function run(src, codeOverride) {
    const code = codeOverride !== undefined ? codeOverride :
      (opts.codeOverrides && opts.codeOverrides[src]) || fs.readFileSync(path.join(ROOT, src), 'utf8');
    vm.runInContext(code, ctx, {filename: src});
  }
  function load() {
    for (const src of listSrcs()) run(src);
  }
  /* 装具代浏览器: 执行一条注入记录对应的脚本(到达), onload/onerror 由测试手动调 */
  function deliver(el) {
    run(el.src);
  }
  /* 触发全局监听(如 pagehide 的关页兜底存档) */
  function fire(type, arg) {
    const fn = globalListeners[type];
    if (fn) fn(arg);
  }
  /* vm 域表达式求值并 JSON 往返摊平(§7.1: 跨 realm 产物先摊平再断言) */
  function probe(expr) {
    return JSON.parse(JSON.stringify(vm.runInContext(expr, ctx)));
  }
  return {ctx, sandbox, location, fetches, injected, links, replaces, timers, exitLocks,
    blobs, objectUrls, load, run, deliver, fire, probe};
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {mkBoot};
}
