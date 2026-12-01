'use strict';
/* ============================================================
   造型档案 · 荆棘仔 (thornling) — 引擎层 (术语见 GLOSSARY「造型档案」)
   ------------------------------------------------------------
   D3 新怪 M-D3-02(docs/design/world-forest-redesign-rework-spec-mobs.md §6.2):
   会走的小树丛——橡树叶色圆身(五阶盒叠圆, 色板取图集 T_LEAVES 橡叶 [51,128,56]),
   两只白点眼 + 一道弯弯笑嘴画在核盒正面; 两根短枝手 = 同骨侧伸 2×2 枝, 外端下垂
   (钝口浅木色端面, 不上举不握物——不设 armL/armR 槽, 步态不摆臂、攻击不走抡臂);
   底下两片叶子当脚(legL/legR: 短茎 + 叶片, 步态随腿摆动一摇一摆)。视觉高 19px
   ≈ 1.2 格。儿童适性: 不带刺、不红眼、不做尖牙。
   interface: declare('thornling', {...}) — 单一声明
   依赖: js/mob-look-kit.js(先载); 键 ∈ mob-registry.js MOB_TYPES; index.html 挂载
   可测性声明: 纯声明数据, test/mob-look.test.js 键集/覆盖断言 +
     test/mob-look-d3.test.js 逐像素(白眼/笑嘴/橡叶色/无红色)与视觉高断言
   ============================================================ */
MobLookKit.declare('thornling', {
  debris: 0x338038, /* 碎块色=橡叶绿(击碎读作叶子) */
  bones: {
    /* head 槽 = 圆身 + 短枝: 首盒=核盒(面板头像裁其正面), 枢轴在身底——无臂有头,
       引擎攻击姿态走「头部前扑」= 整丛前倾; 短枝同骨随倾, 不另立槽 */
    head: {pivot: [0, 2, 0], add: [
      {origin: [-6, 7, -6], size: [12, 6, 12], uv: [0, 0]}, /* 核(脸) */
      {origin: [-5, 13, -5], size: [10, 3, 10], uv: [0, 18]}, /* 上肩 */
      {origin: [-3, 16, -3], size: [6, 3, 6], uv: [32, 31]}, /* 顶簇 */
      {origin: [-5, 4, -5], size: [10, 3, 10], uv: [0, 48]}, /* 下肩(独立区: 自带压暗) */
      {origin: [-4, 2, -4], size: [8, 2, 8], uv: [0, 31]}, /* 底 */
      {origin: [5.5, 10, -1], size: [4, 2, 2], uv: [0, 41], rz: -0.35}, /* 左短枝(外端下垂) */
      {origin: [-9.5, 10, -1], size: [4, 2, 2], uv: [0, 41], rz: 0.35}, /* 右短枝(共区) */
    ]},
    /* 叶脚: 短茎(上段藏进身底)+ 叶片(前趾略长), 枢轴在茎顶——随步态前后摆 */
    legL: {pivot: [3, 5, 0], add: [
      {origin: [2, 1, -1], size: [2, 4, 2], uv: [12, 41]}, /* 茎 */
      {origin: [1, 0, -2], size: [4, 1, 5], uv: [20, 41]}, /* 叶片 */
    ]},
    legR: {pivot: [-3, 5, 0], add: [
      {origin: [-4, 1, -1], size: [2, 4, 2], uv: [12, 41]},
      {origin: [-5, 0, -2], size: [4, 1, 5], uv: [20, 41]},
    ]},
  },
  tex: {size: 64, paint: (g, R) => {
    const LEAF = [51, 128, 56]; const LEAF2 = [34, 96, 40]; /* 橡叶底/深斑: 同 texture-atlas T_LEAVES */
    const FOOT = [44, 112, 50]; const VEIN = [104, 182, 92]; /* 叶脚略深 · 叶脉亮 */
    const STEM = [58, 96, 48]; const BARK = [104, 82, 58]; const CUT = [186, 158, 112];
    const WHITE = [245, 250, 240]; const SMILE = [22, 54, 28];
    /* 叶团笔触: 橡叶强噪底(底色可换: 叶脚用 FOOT)+ 种子化深斑(同 type 同图) */
    const leaf = (r, amp, base) => {
      g.noise(r, base || LEAF, amp);
      for (let i = 0; i < Math.max(1, r[2] * r[3] / 10); i++) {
        g.px(r[0] + Math.floor(g.rng() * r[2]), r[1] + Math.floor(g.rng() * r[3]), LEAF2);
      }
    };
    const leafAll = (part, amp, shade) => {
      for (const f of ['front', 'back', 'left', 'right', 'top', 'bottom']) leaf(part[f], amp);
      if (shade) {
        for (const f of ['front', 'back', 'left', 'right', 'top', 'bottom']) g.mul(part[f], shade);
      }
    };
    /* 核盒(head): 脸面低噪保可读; 两只白点眼 2×2 + 笑嘴(两角上一行, 底边 4 宽) */
    leafAll(R.head, 0.08);
    const F = R.head.front;
    g.fill([F[0] + 2, F[1] + 1, 2, 2], WHITE); g.fill([F[0] + 8, F[1] + 1, 2, 2], WHITE);
    g.px(F[0] + 3, F[1] + 3, SMILE); g.px(F[0] + 8, F[1] + 3, SMILE);
    g.fill([F[0] + 4, F[1] + 4, 4, 1], SMILE);
    /* 肩/顶簇/底: 同款叶团, 自下而上由暗到亮(球体感) */
    leafAll(R.head2, 0.12, 1.0); /* 上肩 */
    leafAll(R.head3, 0.12, 1.08); /* 顶簇 */
    leafAll(R.head4, 0.12, 0.92); /* 下肩 */
    leafAll(R.head5, 0.12, 0.82); /* 底 */
    /* 短枝(head6/head7): 树皮棕 · 两端面钝口浅木色(读作折枝不读作刺) */
    for (const t of [R.head6, R.head7]) {
      g.fillAll(t, BARK);
      g.fill(t.left, CUT); g.fill(t.right, CUT);
    }
    /* 叶脚: 茎深绿 · 叶片叶团 + 顶面一道亮叶脉 */
    for (const [stem, blade] of [[R.legL, R.legL2], [R.legR, R.legR2]]) {
      g.fillAll(stem, STEM);
      for (const f of ['front', 'back', 'left', 'right', 'top', 'bottom']) leaf(blade[f], 0.1, FOOT);
      g.fill([blade.top[0] + 1, blade.top[1], 2, blade.top[3]], VEIN);
    }
  }},
});
