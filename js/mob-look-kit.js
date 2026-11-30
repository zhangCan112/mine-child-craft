'use strict';
/* ============================================================
   造型档案 (MobLookKit) — 引擎层 (术语见 GLOSSARY「造型档案」)
   ------------------------------------------------------------
   怪物/人物「一怪一对象」的造型唯一权威: js/mob-look/<type>.js 每怪
   一文件 declare {base 基座骨, bones 追加骨, tex 自绘贴图, armStyle,
   weaponArm, debris, scale}(全部官方模型像素, 数据源与逐怪规格见
   docs/mc-mob-models-research.md — Mojang bedrock-samples 核对,
   版权口径 D13: 只取结构比例, 像素自绘)。本 kit 负责: 基座生成 →
   px 换算(怪物 z 镜像成 +Z 朝向 / 玩家 −Z 原生傀儡) → 六面 UV 铺展
   → 程序贴图(纯数据缓冲+种子化随机, 画布惰性, texture-atlas 同惯例;
   画布两态: tex{size} 方形(存量)与 tex{w,h} 非方形 — T-NPC-01;
   密度乘子: tex.dens 缺省 1, >1 时 UV 区随乘子放大而几何/枢轴不动 —
   SK-2 路 A, spec §3.2, T-W10)
   → 变体派生(T-FOR-07): 变体档案声明 {from: 基座键, ...补丁} — 惰性解析
   (首次消费 rig/textureBuffer/regions/facePixels/debrisOf 才求值,
   声明期零依赖不破: 变体可先于基座入册); 未声明字段逐项继承基座
   (scale/armStyle/weaponArm/debris/base/bones 与 tex 尺寸/dens 按字段
   合并), 已声明字段生效; tex.patch(g, R) 在基座缓冲的独立副本上落墨
   (g 画笔 API 与 mkSheet 同形, R=变体键的 regions), 基座缓存零污染;
   缺基座消费即抛(中文报错点名变体与基座两键); 变体不是新怪种,
   缓存键仍按变体键(rigCache/bufCache/matCache, 变体自带材质批次)。
   → 头像裁切(head 正面 16×16, 替代手绘 face) → 碎块色查询。
   UV 铺展约定(kit 自有口径, 非 MC 换皮兼容; 面均按「自立方体外部看」定向):
     front=[u+d,v+d,w,h](官方北面=脸) · back=[u+2d+w,v+d,w,h]
     left=[u,v+d,d,h] · right=[u+d+w,v+d,d,h] · top=[u+d,v,w,d] · bottom=[u+d+w,v,w,d]
   interface: declare / has / keys / defOf(原始声明·含 from) / rig / puppet / regions /
     textureBuffer / facePixels / debrisOf / PX
   依赖: 声明期零依赖(look 文件加载序任意, 需先于消费方 mobs/avatar;
     变体 from 同口径 — 消费期才解析基座);
     THREE/document 全惰性(几何/材质/傀儡期) — 引导桩与 Node 测试可安全加载
   可测性声明: 声明/基座/换算/UV/贴图缓冲/裁切/变体派生全纯逻辑, 有单测
     (test/mob-look.test.js · test/mob-variant.test.js);
     几何与傀儡的 THREE 段经 boot 冒烟覆盖
   ============================================================ */
const MobLookKit = (() => {
  const PX = 1 / 16; // 1 模型像素 = 1/16 格(官方口径)

  /* ---------- 声明注册表 ---------- */
  const looks = {};
  function declare(type, def) {
    looks[type] = def;
  }
  function has(type) {
    return !!looks[type];
  }
  function keys() {
    return Object.keys(looks);
  }

  /* ---------- 变体解析(T-FOR-07): 惰性派生, 首次消费才求值 ----------
     defOf 露原始声明(from 是「基于谁」的唯一权威); resolve 返回合并后
     档案(未声明字段逐项落基座, 已声明字段生效; tex 按字段合并 — 尺寸/
     dens 继承, patch 追加)。解析结果按变体键缓存; 缺基座消费即抛中文错
     (点名两键); from 链成环同抛(基座不得引用自身或后代)。 */
  const resolved = {};
  const resolving = {};
  function defOf(type) {
    return looks[type];
  }
  function resolve(type) {
    const def = looks[type];
    if (!def || !def.from) return def; /* 非变体(含未声明键)原样返回 */
    if (resolved[type]) return resolved[type];
    if (resolving[type]) {
      throw new Error('[MobLookKit] 造型变体「' + type + '」的 from 链成环(基座不得引用自身或后代)');
    }
    const from = def.from;
    if (!looks[from]) {
      throw new Error('[MobLookKit] 造型变体「' + type + '」的基座档案「' +
        from + '」未声明(变体声明期零依赖: 变体可先于基座入册, 首次消费时基座必须已在册)');
    }
    resolving[type] = true;
    let base;
    try {
      base = resolve(from);
    } finally {
      delete resolving[type];
    }
    const merged = Object.assign({}, base, def);
    if (def.tex) merged.tex = Object.assign({}, base.tex, def.tex);
    resolved[type] = merged;
    return merged;
  }

  /* ---------- 种子化伪随机(mulberry32, texture-atlas 同款) ---------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function() {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seedOf(type) {
    let s = 7;
    for (let i = 0; i < type.length; i++) s = (s * 31 + type.charCodeAt(i)) | 0;
    return s >>> 0;
  }

  /* ---------- 画师: 纯数据 RGBA 缓冲, 零 DOM ----------
     g.fill(rect, c) 整区填色 · g.noise(rect, c, amp) 明暗噪底 ·
     g.px(x, y, c) 单像素 · g.mul(rect, f) 区内明暗乘 · g.rng 种子随机。
     六面批量(评审收口: 替代声明文件里 130+ 处六面枚举循环):
     g.fillAll(part, c) / g.noiseAll(part, c, amp) — part = regions 的
     单部件六面组(如 R.head)。
     rect = [u, v, w, h](贴图像素矩形, 一般取自 regions()); c = [r,g,b] 0..255; mkSheet 按 (w,h) 两态画布(方形存量逐字节不变) */
  const FACES = ['front', 'back', 'left', 'right', 'top', 'bottom'];
  /* mkSheet 画布两态: 方形 h=w 存量不变, 非方形按 (w,h);
     第 4 参 into(可缺省)= 既有缓冲上落墨(变体补丁画基座副本, T-FOR-07),
     缺省自分配零变化 */
  function mkSheet(w, h, seed, into) {
    const buf = into || new Uint8ClampedArray(w * h * 4);
    const rng = mulberry32(seed);
    const put = (x, y, c) => {
      x |= 0; y |= 0;
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const o = (y * w + x) * 4;
      buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; buf[o + 3] = 255;
    };
    const each = (rect, fn) => {
      for (let y = 0; y < rect[3]; y++) {
        for (let x = 0; x < rect[2]; x++) fn(rect[0] + x, rect[1] + y);
      }
    };
    return {
      buf, rng,
      fill: (rect, c) => each(rect, (x, y) => put(x, y, c)),
      noise: (rect, c, amp) => each(rect, (x, y) => {
        const v = 1 + (rng() * 2 - 1) * amp;
        put(x, y, [c[0] * v, c[1] * v, c[2] * v]);
      }),
      mul: (rect, f) => each(rect, (x, y) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return; /* 按轴裁界(越界段不透 wrap) */
        const o = (y * w + x) * 4;
        if (buf[o + 3] === 0) return;
        buf[o] *= f; buf[o + 1] *= f; buf[o + 2] *= f;
      }),
      px: put,
      fillAll: (part, c) => {
        for (const f of FACES) {
          each(part[f], (x, y) => put(x, y, c));
        }
      },
      noiseAll: (part, c, amp) => {
        for (const f of FACES) {
          each(part[f], (x, y) => {
            const v = 1 + (rng() * 2 - 1) * amp;
            put(x, y, [c[0] * v, c[1] * v, c[2] * v]);
          });
        }
      },
    };
  }

  /* ---------- 基座: 官方像素骨架(研究笔记 §3/§4; 脸朝 −Z, origin=角点) ----------
     humanoid: 人形(玩家/僵尸系) — 玩家版 64×64 UV 布局(左右肢各有独立区,
     不用官方 mirror 共区——自绘贴图无需省位); 官方腿位 ±1.9 取整 ±2(0.2 缝贴地无感);
     headW 参数 = 头半宽覆写(猪灵官方宽头 10×8×8 → 5)
     skeleton: 细骨(骷髅系) — 同布局, 四肢 2×12×2
     illager: 灾厄村民(卫道士系) — 头 8×10×8+鼻 2×4×2 前突+身 8×12×6 加厚+
     长袍 overlay(inflate 0.5, 下摆收到 y6 让腿露一段——引擎步态可见优先,
     官方下摆 y0 会把摆腿动画整个罩没); 官方交叉臂是 idle 姿态语言, 与引擎
     挥击摆臂互斥, 取摆臂(持械怪持械手必须垂臂)
     quad: 四足(牛/猪/羊…) — 官方「竖模 bind_pose 90°」的等价水平盒(预躺平,
     推导注引研究笔记 §5); wool 参数 = 身/头同盒 inflate 的**羊毛独立骨**
     (woolBody/woolHead, 剪毛态可整骨隐藏, 羊; 研究笔记 §5 农场一家);
     bodyUV/headUV/legUVs 参数 = 大怪 128 档的布局重排覆写
     spider: 蜘蛛(虫虫族) — 头前置+前体+腹+八腿一腿一骨(手法与参数见本表内注);
     headKey = 头骨键名覆写(蜘蛛骑士把 'head' 让给骑手), UV 号段可覆写 */
  const BASES = {
    humanoid(o) {
      o = o || {};
      const hw = o.headW || 4; /* 头半宽(px) */
      return {
        head: {pivot: [0, 24, 0], cubes: [{origin: [-hw, 24, -4], size: [hw * 2, 8, 8], uv: [0, 0]}]},
        root: {pivot: [0, 24, 0], cubes: [{origin: [-4, 12, -2], size: [8, 12, 4], uv: [16, 16]}]},
        armR: {pivot: [-5, 22, 0], cubes: [{origin: [-8, 12, -2], size: [4, 12, 4], uv: [40, 16]}]},
        armL: {pivot: [5, 22, 0], cubes: [{origin: [4, 12, -2], size: [4, 12, 4], uv: [32, 48]}]},
        legR: {pivot: [-2, 12, 0], cubes: [{origin: [-4, 0, -2], size: [4, 12, 4], uv: [0, 16]}]},
        legL: {pivot: [2, 12, 0], cubes: [{origin: [0, 0, -2], size: [4, 12, 4], uv: [16, 48]}]},
      };
    },
    skeleton(o) {
      const b = BASES.humanoid(o);
      b.armR.cubes[0] = {origin: [-6, 12, -1], size: [2, 12, 2], uv: [40, 16]};
      b.armL.cubes[0] = {origin: [4, 12, -1], size: [2, 12, 2], uv: [32, 48]};
      b.legR.cubes[0] = {origin: [-3, 0, -1], size: [2, 12, 2], uv: [0, 16]};
      b.legL.cubes[0] = {origin: [1, 0, -1], size: [2, 12, 2], uv: [16, 48]};
      return b;
    },
    illager(o) {
      o = o || {};
      return {
        head: {pivot: [0, 24, 0], cubes: [
          {origin: [-4, 24, -4], size: [8, 10, 8], uv: [0, 0]},
          {origin: [-1, 23, -6], size: [2, 4, 2], uv: [40, 0]}, /* 鼻(前突, 官方立体脸件) */
        ]},
        root: {pivot: [0, 24, 0], cubes: [
          {origin: [-4, 12, -3], size: [8, 12, 6], uv: [0, 20]},
          {origin: [-4, 6, -3], size: [8, 12, 6], inflate: 0.5, uv: [32, 20]}, /* 长袍 overlay */
        ]},
        armR: {pivot: [-5, 22, 0], cubes: [{origin: [-8, 12, -2], size: [4, 12, 4], uv: [48, 0]}]},
        armL: {pivot: [5, 22, 0], cubes: [
          {origin: [4, 12, -2], size: [4, 12, 4], uv: [48, 0]}, /* 与右臂共区(对称袖) */
        ]},
        legR: {pivot: [-2, 12, 0], cubes: [{origin: [-4, 0, -2], size: [4, 12, 4], uv: [0, 40]}]},
        legL: {pivot: [2, 12, 0], cubes: [
          {origin: [0, 0, -2], size: [4, 12, 4], uv: [0, 40]}, /* 与右腿共区(同色靴) */
        ]},
      };
    },
    /* spider: 蜘蛛骨架(虫虫族) — 头 8³ 前置+前体 6³+腹 10×8×12+八腿一腿一骨。
       官方 Java 版手法与参数全收在这里(腿 pivot 挤前体+ry 放射+两段折线 rz
       下垂, 前后腿加大补偿; 推导与事故注引见 spider.js 头注释), 本尊与三家
       蜘蛛骑士共用同一骨架。headKey = 头骨键名(蜘蛛骑士把 'head' 让给骑手
       ——facePixels 裁骑手脸作面板头像, 蜘蛛头改名 spiderHead 静态骨);
       headUV/bodyUVs/legUVs = 骑士 64 档贴图重排覆写(quad 同惯例) */
    spider(o) {
      o = o || {};
      const hk = o.headKey || 'head';
      const headUV = o.headUV || [32, 0];
      const bodyUVs = o.bodyUVs || [[0, 0], [0, 20]]; /* 前体/腹 */
      const legUVs = o.legUVs || [[0, 44], [0, 48]]; /* 股/胫各一区(八腿共区) */
      const out = {};
      out[hk] = {pivot: [0, 9, -3], cubes: [{origin: [-4, 5, -11], size: [8, 8, 8], uv: headUV}]};
      out.root = {pivot: [0, 9, 0], cubes: [
        {origin: [-3, 6, -3], size: [6, 6, 6], uv: bodyUVs[0]}, /* 前体 */
        {origin: [-5, 5, 3], size: [10, 8, 12], uv: bodyUVs[1]}, /* 腹 */
      ]};
      /* 八腿一腿一骨(与本尊逐字同参): 前腿朝前外 45° · 后腿朝后外 45°(ry),
         两段折线下垂(rz), 左右反号; 四对 pivot z 2/1/0/−1 扇形交错
         (腿盒 z 原点比 pivot 低 1px), 声明序 legL1..4 → legR1..4 */
      const RY = [0.785, 0.26, -0.26, -0.785];
      const RZ = [[0.5, 1.0], [0.35, 0.7], [0.35, 0.7], [0.5, 1.0]];
      for (let i = 0; i < 4; i++) {
        const pz = 2 - i;
        const zo = pz - 1;
        out['legL' + (i + 1)] = {pivot: [-4, 9, pz], cubes: [
          {origin: [-12, 8, zo], size: [8, 2, 2], ry: RY[i], rz: RZ[i][0], uv: legUVs[0]},
          {origin: [-19, 4, zo], size: [8, 2, 2], ry: RY[i], rz: RZ[i][1], uv: legUVs[1]},
        ]};
      }
      for (let i = 0; i < 4; i++) {
        const pz = 2 - i;
        const zo = pz - 1;
        out['legR' + (i + 1)] = {pivot: [4, 9, pz], cubes: [
          {origin: [4, 8, zo], size: [8, 2, 2], ry: -RY[i], rz: -RZ[i][0], uv: legUVs[0]},
          {origin: [11, 4, zo], size: [8, 2, 2], ry: -RY[i], rz: -RZ[i][1], uv: legUVs[1]},
        ]};
      }
      return out;
    },
    quad(o) {
      const body = {
        origin: [-o.w / 2, o.bodyCY - o.h / 2, o.bodyCZ - o.len / 2],
        size: [o.w, o.h, o.len], uv: o.bodyUV || [0, 16],
      };
      const bodyCubes = [body];
      const head = {
        origin: [-o.headW / 2, o.headCY - o.headH / 2, o.headCZ - o.headD / 2],
        size: [o.headW, o.headH, o.headD], uv: o.headUV || [0, 0],
      };
      const headCubes = [head];
      const legUVs = o.legUVs || /* 四腿各一区(左前/左后/右前/右后) */
        [[32, 0], [48, 0], [32, 16], [48, 16]];
      const leg = (x, z, uv) => ({
        origin: [x - o.legW / 2, 0, z - o.legW / 2], size: [o.legW, o.legH, o.legW], uv,
      });
      const out = {
        head: {pivot: [0, o.headPY !== undefined ? o.headPY : o.headCY,
          o.headPZ !== undefined ? o.headPZ : o.headCZ], cubes: headCubes},
        root: {pivot: [0, o.bodyCY, o.bodyCZ], cubes: bodyCubes},
        legR: {pivot: [-o.legX, o.legH, 0],
          cubes: [leg(-o.legX, o.legZF, legUVs[2]), leg(-o.legX, o.legZB, legUVs[3])]},
        legL: {pivot: [o.legX, o.legH, 0],
          cubes: [leg(o.legX, o.legZF, legUVs[0]), leg(o.legX, o.legZB, legUVs[1])]},
      };
      /* 羊毛 overlay(羊): **独立骨**(身随 root 枢轴/头随 head 枢轴)而非同槽
         第二盒——羊毛单独成槽 = 渲染侧可逐实例隐藏(剪羊毛: 没毛羊不写羊毛
         批次即裸身示人, 批处理零额外开销); 羊毛头骨 poseKey='head' 随头俯仰 */
      if (o.wool) {
        out.woolBody = {pivot: [0, o.bodyCY, o.bodyCZ],
          cubes: [{...body, inflate: o.wool.inflate, uv: o.wool.bodyUV}]};
        out.woolHead = {pivot: out.head.pivot, poseKey: 'head',
          cubes: [{...head, inflate: o.wool.headInflate, uv: o.wool.headUV}]};
      }
      return out;
    },
  };

  /* ---------- 骨架组装: 基座 + 追加骨(无 base = 全部骨自声明, 苦力怕/蜘蛛式) ---------- */
  function bonesOf(type) {
    const look = resolve(type); /* 变体在此解析(继承基座骨架, T-FOR-07) */
    const base = (look.base && BASES[look.base[0]]) ?
        BASES[look.base[0]](look.base[1] || {}) : {};
    if (look.bones) {
      for (const name of Object.keys(look.bones)) {
        const spec = look.bones[name] || {};
        if (!base[name]) base[name] = {pivot: spec.pivot || [0, 0, 0], cubes: []};
        if (spec.axis) base[name].axis = spec.axis; /* 新建/既有骨均可声明 axis(翼槽) */
        if (spec.add) base[name].cubes = base[name].cubes.concat(spec.add);
      }
    }
    return base;
  }

  /* ---------- 换算: 官方 px(−Z) → 引擎槽位(世界单位; mirror=true 镜像成 +Z) ----------
     槽位形状与 mobs.js 旧 MOB_RIG 同构(joint/axis/boxes) — render/gait/hasSlot 零改动;
     slot.cubes 附 px 原始数据(几何/贴图用)。z 镜像时 rx 取负(手性翻转)。 */
  function toSlots(type, mirror) {
    const look = resolve(type); /* 变体在此解析(scale 覆写生效, 骨架继承基座) */
    const bones = bonesOf(type);
    const s = (look.scale || 1) * PX;
    const slots = {};
    for (const name of Object.keys(bones)) {
      const bone = bones[name];
      const mz = mirror ? -1 : 1;
      const nz = (v) => v || 0; /* 镜像乘出 -0 归零(deepStrictEqual 可辨) */
      const slot = {
        joint: [bone.pivot[0] * s, bone.pivot[1] * s, nz(bone.pivot[2] * s * mz)],
        axis: bone.axis, boxes: [], cubes: bone.cubes,
      };
      if (bone.poseKey) slot.poseKey = bone.poseKey; /* 共姿槽: 随声明骨同关节角(羊毛头随 head) */
      for (const c of bone.cubes) {
        const w = c.size[0]; const h = c.size[1]; const d = c.size[2];
        let cx = (c.origin[0] + w / 2 - bone.pivot[0]) * s;
        const cy = (c.origin[1] + h / 2 - bone.pivot[1]) * s;
        let cz = ((c.origin[2] + d / 2) - bone.pivot[2]) * s * mz;
        if (c.ry) {/* 段中心绕 pivot y 转 — 与 slotGeo 的 cube 自转同参同系
            (镜像系 + 取负, 引擎槽位即终态): 蜘蛛腿 pivot 挤前体 + 杆放射
            (官方 Java 版), 只自转不移心 = 原地扭(2026-10-28 事故);
            位置转与自转反向 = 股胫对折(同日二连坑) */
          const a = mirror ? -c.ry : c.ry;
          const co = Math.cos(a); const si = Math.sin(a);
          const nx = cx * co + cz * si;
          cz = -cx * si + cz * co;
          cx = nx;
        }
        slot.boxes.push({w: w * s, h: h * s, d: d * s, hex: 0xffffff,
          x: cx, y: cy, z: nz(cz),
          rx: c.rx ? (mirror ? -c.rx : c.rx) : 0,
          ry: c.ry ? (mirror ? -c.ry : c.ry) : 0,
          rz: c.rz || 0}); /* rz 与 z 镜像交换不变(绕 z 轴), 不取负;
            ry 在 x-z 平面转(z 镜像反向), 取负保放射朝向跟骨架走(蜘蛛腿) */
      }
      slots[name] = slot;
    }
    return slots;
  }

  /* ---------- 密度乘子(SK-2 路 A, spec §3.2) ----------
     tex.dens 缺省 1; >1 时 UV 区(faceRects/regions/slotGeo 的 UV 矩形)
     按乘子放大、画布由 tex.size/w·h 直接声明放大档——几何换算
     (toSlots/slotGeo 的 origin/size×PX)与枢轴零变化, 穿戴层(puppet.scale)
     零波及; asSeen 半纹素内缩公式不变(矩形放大后按纹素自动成立)。
     其余 look(dens 缺省 1)逐字节零漂移。 */
  function densOf(type) {
    const look = resolve(type); /* 变体 dens 解析走基座(未声明即继承, T-FOR-07) */
    const t = look && look.tex;
    return (t && t.dens) || 1;
  }

  /* ---------- UV 区域表: 每骨每立方体六面矩形(贴图像素坐标) ---------- */
  function faceRects(c, dens) {
    const m = dens || 1;
    const w = c.size[0]; const h = c.size[1]; const d = c.size[2];
    const u = c.uv[0]; const v = c.uv[1];
    return {
      front: [(u + d) * m, (v + d) * m, w * m, h * m],
      back: [(u + 2 * d + w) * m, (v + d) * m, w * m, h * m],
      left: [u * m, (v + d) * m, d * m, h * m],
      right: [(u + d + w) * m, (v + d) * m, d * m, h * m],
      top: [(u + d) * m, v * m, w * m, d * m],
      bottom: [(u + d + w) * m, v * m, w * m, d * m],
    };
  }
  function regions(type) {
    const bones = bonesOf(type);
    const dens = densOf(type);
    const out = {};
    for (const name of Object.keys(bones)) {
      bones[name].cubes.forEach((c, i) => {
        out[name + (i ? i + 1 : '')] = faceRects(c, dens);
      });
    }
    return out;
  }

  /* ---------- 贴图: 纯数据缓冲(缓存, Node 可逐像素直测) ----------
     画布两态: tex{size:n} 方形(存量 48 怪+player 零漂移)与 tex{w,h} 非方形
     (G01 64×80 基线等); 返回恰 {w, h, buf}——size=w 兼容字段已退役
     (T-NPC-06 F3: 该字段对非方形画布是错误行距, 全仓读者已改读 w/h) */
  const bufCache = {};
  function textureBuffer(type) {
    if (bufCache[type]) return bufCache[type];
    const look = resolve(type); /* 变体在此解析(缺基座即抛, T-FOR-07) */
    if (look.from) {
      /* 变体贴图: 基座缓冲的独立副本上落墨(基座缓存零污染);
         画布尺寸随基座副本, 补丁画笔 g 与 mkSheet 同形(R=变体键 regions);
         缓存键=变体键, 同键复用同对象 */
      const base = textureBuffer(look.from);
      const buf = new Uint8ClampedArray(base.buf);
      if (look.tex && look.tex.patch) {
        look.tex.patch(mkSheet(base.w, base.h, seedOf(type), buf), regions(type));
      }
      bufCache[type] = {w: base.w, h: base.h, buf};
      return bufCache[type];
    }
    const t = look.tex || {};
    const w = t.w || t.size || 64;
    const h = t.h || t.size || 64;
    const sheet = mkSheet(w, h, seedOf(type));
    look.tex.paint(sheet, regions(type));
    bufCache[type] = {w, h, buf: sheet.buf};
    return bufCache[type];
  }
  /* 画布两态解析: {size:n}→n×n, {w,h}→w×h(几何/傀儡 UV 归一化按轴用) */
  function texDims(look) {
    const t = look.tex || {};
    return [t.w || t.size || 64, t.h || t.size || 64];
  }

  /* ---------- 几何(THREE 惰性): 逐立方体盒 + as-seen UV → 合并 BufferGeometry ---------- */
  function asSeen(x, y, z, nx, ny, nz, ex, ey, ez, rects, mirror) {
    /* 平面盒(w/h/d=0 的装饰件)退化面分母为 0 → NaN; 换 1 保有限值
       (退化面零面积不栅格化, 取值无观感, 但 NaN 会污染顶点属性) */
    const dx = 2 * ex || 1; const dy = 2 * ey || 1; const dz = 2 * ez || 1;
    let r; let u; let v;
    if (nz > 0.5 || nz < -0.5) {
      const front = (mirror ? nz > 0.5 : nz < -0.5); /* 镜像后 +Z 面=官方北面(脸) */
      r = front ? rects.front : rects.back;
      u = front ? (x + ex) / dx : (ex - x) / dx;
      v = (ey - y) / dy;
    } else if (nx > 0.5 || nx < -0.5) {
      r = nx > 0.5 ? rects.right : rects.left; /* +X 面=官方 +X 区(研究笔记 §2 的官方坐标) */
      u = nx > 0.5 ? (ez - z) / dz : (z + ez) / dz;
      v = (ey - y) / dy;
    } else {
      r = ny > 0.5 ? rects.top : rects.bottom;
      u = ny > 0.5 ? (x + ex) / dx : (ex - x) / dx;
      v = mirror ? (ez - z) / dz : (z + ez) / dz; /* 区顶边=官方北缘(镜像后=+Z 缘) */
    }
    /* 半纹素内缩: 顶点 u/v∈[0,1] 的端点恰好压在矩形外缘(t=r[0]+r[2]),
       NearestFilter 会采到邻区/未涂间隙(黑缝/串色); 收进半个 texel 使
       采样始终落在矩形内纹素中心, 每纹素恰好显示一次。
       u/v 夹 [0,1]: 旋转装饰件(劫掠兽角 rx)的面投影可越出盒半宽,
       夹回后采矩形边缘纹素(纯色 fillAll 件无感), 不再外溢采间隙 */
    const cu = Math.min(1, Math.max(0, u)); const cv = Math.min(1, Math.max(0, v));
    return [r[0] + 0.5 + cu * (r[2] - 1), r[1] + 0.5 + cv * (r[3] - 1)];
  }
  function slotGeo(slot, texW, texH, mirror, scale, dens) {
    const positions = []; const normals = []; const uvs = []; const indices = [];
    const s = (scale || 1) * PX;
    let n = 0;
    for (const c of slot.cubes) {
      const inf = (c.inflate || 0) * s;
      const g = new THREE.BoxGeometry(c.size[0] * s + inf * 2, c.size[1] * s + inf * 2,
          c.size[2] * s + inf * 2);
      if (c.rx) g.rotateX(c.rx);
      if (c.ry) g.rotateY(mirror ? -c.ry : c.ry); /* 水平面转向(z 镜像反向): 蜘蛛腿放射 */
      if (c.rz) g.rotateZ(c.rz); /* 立方体级倾斜(猪灵耳/劫掠兽角/幻翼翼尖/蜘蛛腿下垂) */
      const off = slot.boxes[slot.cubes.indexOf(c)];
      g.translate(off.x, off.y, off.z);
      const rects = faceRects(c, dens); /* UV 矩形随密度乘子放大(几何不动, §3.2 路 A) */
      const pos = g.attributes.position; const nor = g.attributes.normal;
      const ex = c.size[0] * s / 2 + inf; const ey = c.size[1] * s / 2 + inf;
      const ez = c.size[2] * s / 2 + inf;
      for (let i = 0; i < pos.count; i++) {
        positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
        /* UV 用立方体中心系坐标(减枢轴偏移): asSeen 的 [0,1] 映射以盒中心为原点,
           喂平移后坐标会把整面 UV 推出矩形 → 采到未涂间隙 = 模型黑块 */
        const t = asSeen(pos.getX(i) - off.x, pos.getY(i) - off.y, pos.getZ(i) - off.z,
            nor.getX(i), nor.getY(i), nor.getZ(i), ex, ey, ez, rects, mirror);
        uvs.push(t[0] / texW, 1 - t[1] / texH); /* canvas 顶行 = v 大(THREE flipY); UV 按轴归一 */
      }
      const idx = g.index;
      for (let i = 0; i < idx.count; i++) indices.push(idx.getX(i) + n);
      n += pos.count;
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  /* ---------- 材质(每型一份, 惰性缓存): NearestFilter 保像素画风+防邻区串色 ---------- */
  const matCache = {};
  function material(type) {
    if (matCache[type]) return matCache[type];
    const tex = textureBuffer(type);
    const cv = document.createElement('canvas');
    cv.width = tex.w;
    cv.height = tex.h;
    const ctx2d = cv.getContext('2d');
    const img = ctx2d.createImageData(tex.w, tex.h); /* 不用 new ImageData(引导桩沙箱无此全局) */
    img.data.set(tex.buf);
    ctx2d.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(cv);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    matCache[type] = new THREE.MeshLambertMaterial({map: t});
    return matCache[type];
  }

  /* ---------- rig: mobs.js 消费(缓存; +Z 镜像; 附惰性材质出口) ---------- */
  const rigCache = {};
  function rig(type) {
    if (!looks[type]) return null;
    if (rigCache[type]) return rigCache[type];
    const look = resolve(type); /* 变体在此解析(缺基座即抛, T-FOR-07);
      armStyle/weaponArm 未声明即继承基座; rig.look 保持变体键(批次/材质按变体分) */
    rigCache[type] = {
      slots: toSlots(type, true),
      armStyle: look.armStyle,
      weaponArm: look.weaponArm,
      look: type,
      mat: () => material(type),
    };
    return rigCache[type];
  }
  /* 怪物路径逐槽几何(+Z 镜像, 尺寸含 inflate); 外部签名不动(js/mobs.js:69 消费) */
  function slotGeoOf(type, slot) {
    const look = resolve(type); /* 变体 UV 归一化按解析后档案(尺寸/dens 继承基座) */
    const dims = texDims(look);
    return slotGeo(slot, dims[0], dims[1], true, look.scale, densOf(type));
  }

  /* ---------- puppet: avatar.js 消费(−Z 原生; 逐骨 Group+Mesh, 手持物挂臂骨) ---------- */
  function puppet(type) {
    const look = resolve(type); /* 变体傀儡同口径(继承/覆写已解析) */
    const s = (look.scale || 1) * PX;
    const slots = toSlots(type, false);
    const mat = material(type);
    const dims = texDims(look);
    const root = new THREE.Group();
    const bones = {};
    for (const name of Object.keys(slots)) {
      const g = new THREE.Group();
      g.position.fromArray(slots[name].joint);
      g.add(new THREE.Mesh(slotGeo(slots[name], dims[0], dims[1], false, look.scale,
          densOf(type)), mat));
      root.add(g);
      bones[name === 'root' ? 'body' : name] = g; /* 槽位 root(身体)改名 body 让位傀儡根 */
    }
    bones.root = root; /* 傀儡根组(挂场景/整体位姿用) */
    return {root, bones, material: mat, scale: s};
  }

  /* ---------- 头像裁切: head 首立方体 front 区 → 16×16 [r,g,b]|null 网(居中) ---------- */
  function facePixels(type) {
    if (!looks[type]) return null;
    const reg = regions(type);
    if (!reg.head) return null;
    const rect = reg.head.front;
    const tex = textureBuffer(type);
    const out = new Array(16 * 16).fill(null);
    const ox = Math.floor((16 - rect[2]) / 2); const oy = Math.floor((16 - rect[3]) / 2);
    for (let y = 0; y < rect[3]; y++) {
      for (let x = 0; x < rect[2]; x++) {
        const gx = rect[0] + x; const gy = rect[1] + y;
        const o = (gy * tex.w + gx) * 4; /* 行距按轴(非方形行距=w) */
        out[(oy + y) * 16 + (ox + x)] = [tex.buf[o], tex.buf[o + 1], tex.buf[o + 2]];
      }
    }
    return out;
  }

  /* ---------- 碎块色(可选声明; 缺省由 mobs.js debrisColor 灰兜底) ----------
     变体在此解析: 未声明 debris 即继承基座(消费面即解析口, T-FOR-07) */
  function debrisOf(type) {
    const def = resolve(type);
    return (def && def.debris) || null;
  }

  return {PX, declare, has, keys, defOf, rig, slotGeoOf, puppet, regions, textureBuffer,
    facePixels, debrisOf};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = MobLookKit;
