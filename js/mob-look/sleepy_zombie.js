'use strict';
/* ============================================================
   造型档案 · 困困僵尸 (sleepy_zombie) — 引擎层 (术语见 GLOSSARY「造型档案」)
   ------------------------------------------------------------
   D3 新怪 M-D3-01(docs/design/world-forest-redesign-rework-spec-mobs.md §6.1):
   僵尸一家「最小的两只」——人形基座 × scale 0.85, 肤色沿僵尸绿; 夜帽 = 帽边一道黄
   (画进头贴图第 1 行, 面板头像跟帽) + 淡蓝帽身两阶盒坐头顶 + 帽尖 rz 倾斜件向一侧
   耷拉 + 白绒球; 脸 = 两条横向深线闭眼 + 一短横嘴(无眼窝无鼻影); 灰蓝睡衣长袖
   (臂下 2 行露手) + 竖纹睡裤。儿童适性: 无伤无血无獠牙。
   步态垂手(不声明 armStyle): 读作睡迷糊的小朋友, 不沿僵尸一家前伸臂(design-lead 裁定)。
   interface: declare('sleepy_zombie', {...}) — 单一声明
   依赖: js/mob-look-kit.js(先载); 键 ∈ mob-registry.js MOB_TYPES; index.html 挂载
   可测性声明: 纯声明数据, test/mob-look.test.js 键集/覆盖断言 +
     test/mob-look-d3.test.js 逐像素(帽色/闭眼/嘴/睡衣/条纹)与视觉高断言
   ============================================================ */
MobLookKit.declare('sleepy_zombie', {
  base: ['humanoid'],
  scale: 0.85,
  debris: 0x68809a, /* 碎块色=睡衣灰蓝(非肤色, 击碎读作布屑不读作皮肉) */
  bones: {
    /* 夜帽四盒挂头骨(随头俯仰): 帽身坐头顶(9 宽出檐 0.5px) · 二级收窄 ·
       帽尖 rz 倾斜件(纯色面, 旋转件采样钳边纹素无感)向 +x 侧耷拉 · 白绒球坠在
       帽尖末端略低处(「耷拉」读法)。帽边黄道不占几何——画在头贴图四面第 1 行 */
    head: {add: [
      {origin: [-4.5, 32, -4.5], size: [9, 2, 9], uv: [0, 32]},
      {origin: [-3, 34, -3], size: [6, 2, 6], uv: [36, 32]},
      {origin: [1, 34, -1.5], size: [3, 5, 3], uv: [0, 43], rz: -1.15},
      {origin: [4, 34.5, -1.5], size: [3, 3, 3], uv: [36, 40]},
    ]},
  },
  tex: {size: 64, paint: (g, R) => {
    const SKIN = [94, 148, 64]; const DARK = [28, 43, 22]; /* 僵尸绿/深线: 配色锚同 zombie.js */
    const CAP = [150, 184, 224]; const YELLOW = [240, 196, 72]; const POM = [246, 246, 240];
    const SHIRT = [112, 132, 156]; const PANTS = [82, 96, 120]; const STRIPE = [142, 158, 182];
    /* 头: 绿肤噪底 · 闭眼两条横线(第 4 行各 3 宽, 取代僵尸 2×2 眼窝) · 短横嘴(第 6 行 2 宽)
       · 四面首行淡蓝帽身 + 第 1 行黄帽边(几何帽身罩住这两行, 贴图同步是为了面板头像) */
    const F = R.head.front;
    g.noise(F, SKIN, 0.06);
    g.fill([F[0], F[1] + 4, 3, 1], DARK); g.fill([F[0] + 5, F[1] + 4, 3, 1], DARK);
    g.fill([F[0] + 3, F[1] + 6, 2, 1], DARK);
    for (const f of ['back', 'left', 'right']) g.noise(R.head[f], SKIN, 0.06);
    for (const f of ['front', 'back', 'left', 'right']) {
      const r = R.head[f];
      g.fill([r[0], r[1], r[2], 1], CAP);
      g.fill([r[0], r[1] + 1, r[2], 1], YELLOW);
    }
    g.noise(R.head.top, CAP, 0.04);
    g.noise(R.head.bottom, SKIN, 0.06); g.mul(R.head.bottom, 0.8);
    /* 帽身两盒(head2/head3): 淡蓝 · 帽身底沿压暗 · 二级顶面提亮; 帽尖(head4)/绒球(head5)纯色 */
    g.noiseAll(R.head2, CAP, 0.04); g.mul(R.head2.bottom, 0.85);
    g.noiseAll(R.head3, CAP, 0.04); g.mul(R.head3.top, 1.08);
    g.fillAll(R.head4, CAP);
    g.fillAll(R.head5, POM); g.mul(R.head5.bottom, 0.9);
    /* 身: 灰蓝睡衣(顶随衣色, 底随裤色压暗) */
    for (const f of ['front', 'back', 'left', 'right', 'top']) g.noise(R.root[f], SHIRT, 0.05);
    g.noise(R.root.bottom, PANTS, 0.05); g.mul(R.root.bottom, 0.85);
    /* 臂: 睡衣长袖, 下 2 行与端面露绿手 */
    for (const arm of [R.armR, R.armL]) {
      for (const f of ['front', 'back', 'left', 'right', 'top']) g.noise(arm[f], SHIRT, 0.05);
      for (const f of ['front', 'back', 'left', 'right']) {
        const r = arm[f];
        g.noise([r[0], r[1] + r[3] - 2, r[2], 2], SKIN, 0.06);
      }
      g.noise(arm.bottom, SKIN, 0.06); g.mul(arm.bottom, 0.85);
    }
    /* 腿: 竖纹睡裤(隔列一道亮纹, 四侧同相) · 端面裤色压暗 */
    for (const leg of [R.legR, R.legL]) {
      for (const f of ['front', 'back', 'left', 'right', 'top', 'bottom']) g.noise(leg[f], PANTS, 0.05);
      for (const f of ['front', 'back', 'left', 'right']) {
        const r = leg[f];
        for (let x = 0; x < r[2]; x += 2) g.noise([r[0] + x, r[1], 1, r[3]], STRIPE, 0.04);
      }
      g.mul(leg.bottom, 0.8);
    }
  }},
});
