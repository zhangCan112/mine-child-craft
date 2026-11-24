'use strict';
/* ============================================================
   DemoSelftestItem — 应用层(原型 demo 宿主的临时自测子项, 开发专属)
   一句话职责: 仅 ?wtSelftest=1 时由宿主装载清单注入的手验件 — 在比例槽
   挂一个即时型提供方、在远处简化槽挂一个重载型提供方、比例子项带两枚
   假书签, 供 iPad/桌面手验「注册 → 可切 → 按协议切换」(票面验收项);
   不带该参数进入时三槽均为「未接入」, 与验收原文一致。W2-07 随收口删除
   本文件与装载清单行(原子卡)。
   interface: 无(一次立即调用包住, 不留顶层名 — 契约名前缀规则 §3.9;
     经 DemoHost.mountItem 登记, 状态全走宿主)
   依赖(均经全局名, 调用期解析): js/demo-host.js 的 DemoHost(注入序在
     宿主之后, 装载期调用其 mountItem — 宿主已启动, wtItem 命中则立即 enter)
   可测性声明: 行为由 test/demo-host.test.js 的内联自测提供方等价覆盖
     (蓝本 §3.8 两处自测件); 本文件供真机手验, 不在 index.html 默认装载序
   ============================================================ */
(function() {
  if (typeof DemoHost === 'undefined') return;
  /* 比例槽: 即时型(原地换, 不重载) — 重载型故意放远处简化槽, 不碰 wtSize
     (本票不验收任何真实档位生效, 尺寸参数原样往返) */
  DemoHost.mountItem({
    slot: 'ratio',
    title: '自测: 方块比例(即时型)',
    provider: {
      tiers: [{id: 'now', label: '现状'}, {id: 'alt', label: '备选'}],
      baseline: 'now',
      protocol: 'instant',
      apply() {},
      note(tierId) {
        return tierId === 'now' ? '自测: 现状档(即时切换)' : '自测: 备选档(即时切换)';
      },
    },
    enter() {},
    exit() {},
    bookmarks: [
      {id: 'bm1', label: '自测书签甲', apply() {}},
      {id: 'bm2', label: '自测书签乙', apply() {}},
    ],
    columns: {read1: '自测读数一', read2: '自测读数二'},
  });
  /* 远处简化槽: 重载型(带着所选档重载) */
  DemoHost.mountItem({
    slot: 'lod',
    title: '自测: 远处简化(重载型)',
    provider: {
      tiers: [{id: 'near', label: '近'}, {id: 'far', label: '远'}],
      baseline: 'near',
      protocol: 'reload',
      apply() {},
      captureState() {
        return 'selftest-token';
      },
      restoreState() {},
    },
    enter() {},
    exit() {},
    bookmarks: [],
    columns: {read1: '', read2: ''},
  });
})();
