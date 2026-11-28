'use strict';
/* ============================================================
   D5 素材数据包解析器 (test 装具) — T-W10 贴图机械比对的期望值源
   ------------------------------------------------------------
   职责: 解析素材岗交付包 .scratch/world-tuning/asset-artist/d5-skin/
   的三份字符画数据(maps-1x / maps-2x / maps-glider-2x), 供测试对
   MobLookKit.textureBuffer('player') 做逐纹素机械比对——期望值独立
   持真(数据包与实现互为对方的三源之一, 防实现漂移; CHECKS.md 自验
   五关已锚定数据包与 fin-*.png 出样图同源, 数据级比对=出样对照)。
   数据包身份: 批(二-k) 入库, `node gen-maps.js` 可重出, 与
   d5-proto/out/maps.txt FINAL 段逐字节一致(spec §9.3 口径)。
   段头语法(两份文件同构): `== 2x head.front (12 行 x 16 列) —注记
   · front=[x,y,w,h]`; 变体: `rect=[…]`(翼/臂/腿段), `叠放 oy=N`(层段,
   叠在 1× 底上), `×0.85`(噪底压暗因子), 段名含 `反光` = A5 反光态特段
   (runtime 由 avatar.js 私有快照切换, 非绘制面, 解析时跳过)。
   区域名映射(消费侧口径, T-W9 施工裁决): 素材 `pack.*` → kit 区
   `root2.*`(背包并进躯干骨); 素材腿段用解剖学腿名——kit legR←素材
   legL(镜像份, 影列落外侧 col0)、kit legL←素材 legR(原样份);
   翼段名 `wingL(骨杆).front` 去括号注后直映 kit 区名(双翼共区单份)。
   interface: PAL · WING_PAL · load1x() · load2x() · loadGlider2x() ·
              regionOf(segName) · face2xArt(seg, maps1x) ·
              expectFaceTexels(label, tex, rect, art, opts) ·
              expectSegment(tex, regions, seg, maps1x, opts) ·
              BASE_BY_SEG · SEG_COUNT_2X · SEG_COUNT_GLIDER
   消费者: test/player-density.test.js · test/player-detail.test.js
   可测性: 纯 Node fs 解析, 零 DOM 零 THREE; 段计数常量供测试断言
   「无段被静默跳过」。
   ============================================================ */
const fs = require('node:fs');
const path = require('node:path');

const DIR = path.join(__dirname, '..', '..', '.scratch', 'world-tuning',
    'asset-artist', 'd5-skin');

/* palette.md §1 定稿消费集 36 字母↔RGB(表 PD-PAL 同值; 测试持独立真值,
   与 player.js 内 PAL/现有测试文件各持一份互为防漂移钉——仓内惯例)。
   r=背带暗影(2× 附录 B 身背面层消费, 1× 元素表无此粒故 T-W9 侧无此键) */
const PAL = {
  S: [240, 194, 151], s: [214, 168, 128], L: [250, 220, 188],
  H: [40, 34, 32], h: [26, 22, 22], i: [74, 64, 60],
  U: [98, 130, 216], u: [70, 100, 184], p: [236, 238, 246],
  F: [86, 198, 236], D: [40, 34, 36], G: [104, 100, 108],
  T: [79, 143, 221], t: [58, 108, 176], y: [116, 170, 238],
  O: [236, 232, 224], Q: [78, 76, 74],
  P: [46, 74, 143], d: [32, 54, 106], q: [72, 104, 180],
  E: [47, 50, 56], e: [30, 32, 36], m: [112, 116, 126],
  K: [245, 160, 140], M: [176, 86, 80],
  R: [138, 50, 50], r: [108, 36, 36], B: [217, 79, 79], b: [176, 57, 57], c: [240, 126, 120],
  W: [246, 244, 240],
};
/* 翼五色(maps-glider-2x.txt 头注: 字母为本交付新定, 色值 = glider-ui-spec
   §6.3 = player.js 常量 = icons.js ITEM_PIX.glider 同源钉值) */
const WING_PAL = {
  g: [233, 177, 21], l: [253, 255, 118], n: [208, 138, 90],
  v: [176, 85, 58], z: [138, 64, 40],
};

/* 段清单: `== ` 起段, 首行=段头(名字/注记/矩形), 其后 /^[A-Za-z.]+$/ 行=字符画。
   段名形态(两份文件同构): `2x head.front` · `2x head.front 层`(层段) ·
   `2x wingL(骨杆).front`(括号注在面键前) · `2x head.front 层·反光态(A5)`(A5 特段) */
function parseSegments(file) {
  const text = fs.readFileSync(path.join(DIR, file), 'utf8');
  return text.split(/^== /m).slice(1).map((chunk) => {
    const lines = chunk.split(/\r?\n/);
    const header = lines[0];
    const m = header.match(
        /^[0-9]+x\s+([A-Za-z0-9_]+(?:\([^)]*\))?\.(?:front|back|left|right|top|bottom))(?:\s+(层[^)]*))?\s*\(/);
    if (!m) return null; /* 散文说明段(A5 差异说明等)非数据段; 真段漏解析由段计数守闸 */
    return {
      name: m[1], tag: m[2] || '', header,
      art: lines.slice(1).filter((l) => /^[A-Za-z.]+$/.test(l)),
    };
  }).filter(Boolean);
}

/* 段头矩形: `<face>=[x,y,w,h]`(人形/立体件段)或 `rect=[x,y,w,h]`(翼/肢段) */
function rectOf(header, face) {
  const m = header.match(new RegExp('(?:' + face + '|rect)=\\[(\\d+),(\\d+),(\\d+),(\\d+)\\]'));
  return m ? [+m[1], +m[2], +m[3], +m[4]] : null;
}

function loadMaps(file, opts) {
  const o = opts || {};
  const out = new Map();
  for (const seg of parseSegments(file)) {
    if (seg.tag.includes('反光')) continue; /* A5 反光态特段: 非绘制面 */
    const face = (seg.name.match(/\.(front|back|left|right|top|bottom)$/) || [])[1];
    const rect = rectOf(seg.header, face);
    if (!rect) throw new Error(file + ' 段 ' + seg.name + ' 段头无矩形');
    out.set(seg.name, {
      name: seg.name, face, rect, art: seg.art,
      oy: (seg.header.match(/oy=(\d+)/) || [])[1] ? +seg.header.match(/oy=(\d+)/)[1] : null,
      factor: (seg.header.match(/×(0\.\d+)/) || [])[1] ? +seg.header.match(/×(0\.\d+)/)[1] : null,
    });
  }
  if (o.expect && out.size !== o.expect) {
    throw new Error(file + ' 段数 ' + out.size + ' ≠ 预期 ' + o.expect + '(解析面失配)');
  }
  return out;
}

/* 2× 全部面(人形 36 + 立体件 18 = 54; A5 特段已跳) */
function load2x() {
  return loadMaps('maps-2x.txt', {expect: 54});
}
/* 1× 底稿(兼回退档): 头面层段的叠放下衬(§4.2: A1 每格放成 2×2 作底)。
   段数 72 = 人形 36 + 立体件 18 + 翼 1× 现状对照 18(CHECKS.md 产出物清单) */
function load1x() {
  return loadMaps('maps-1x.txt', {expect: 72});
}
/* 翼 2× 重排 18 面(骨杆/膜/翼尖 ×6; 双翼共区单份) */
function loadGlider2x() {
  return loadMaps('maps-glider-2x.txt', {expect: 18});
}

/* `.` 落笔格的基色(spec §4.2 通用行: 不落笔的 `.` 露出该件的主色)——
   2× 段内实含 `.` 的段登记于此; 未登记段含 `.` 即抛(数据面失配即红) */
const BASE_BY_SEG = {'root.front': 'T'};

/* 段的整面期望字符画: 整面段直用; 层段(oy!=null)按 §4.2 画法组合——
   1× 底稿每格放成 2×2 作底, 层自 oy 行覆盖 */
function face2xArt(seg, maps1x) {
  if (seg.oy == null) return seg.art;
  const base = maps1x.get(seg.name);
  if (!base) throw new Error('1× 底稿缺段 ' + seg.name + '(层段组合需要)');
  const rows = [];
  for (let y = 0; y < seg.rect[3]; y++) {
    rows.push(base.art[Math.floor(y / 2)].split('').map((c) => c + c).join(''));
  }
  seg.art.forEach((row, i) => {
    rows[seg.oy + i] = row;
  });
  return rows;
}

/* 逐纹素断言(tex 矩形 vs 期望字符画): 噪点容差 dist ≤ tol(实测噪幅 ≤
   5%×255≈13/通道, 25 容差只吞噪不动异色; 翼段用 32 同 mob-look 先例)。
   '.' = 基色(BASE_BY_SEG); factor 段(顶/底噪底压暗)期望色按因子折算。 */
const assert = require('node:assert');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function expectFaceTexels(label, tex, rect, art, opts) {
  const o = opts || {};
  const tol = o.tol || 25;
  const pal = o.pal || PAL;
  assert.ok(art.length >= rect[3], label + ' 期望行数 ' + art.length + ' 应 ≥ 矩形高 ' + rect[3]);
  for (let y = 0; y < rect[3]; y++) {
    const row = art[y];
    assert.strictEqual(row.length, rect[2], label + ' 行' + y + ' 列数=矩形宽');
    for (let x = 0; x < rect[2]; x++) {
      const want = row[x];
      const off = ((rect[1] + y) * tex.w + rect[0] + x) * 4;
      const px = [tex.buf[off], tex.buf[off + 1], tex.buf[off + 2]];
      assert.strictEqual(tex.buf[off + 3], 255, label + ' (' + x + ',' + y + ') 未涂(黑洞)');
      const key = want === '.' ? o.base : want;
      assert.ok(pal[key], label + ' (' + x + ',' + y + ') 未知字母 ' + want);
      const exp = o.factor ? pal[key].map((c) => c * o.factor) : pal[key];
      assert.ok(dist(px, exp) <= tol,
          label + ' (' + x + ',' + y + ') 期望 ' + want + ' 实得 ' + JSON.stringify(px));
    }
  }
}

/* 段级断言: 段→消费区映射(regionOf)+矩形(regions)+整面期望画(face2xArt)
   一次解析后逐纹素比对——两份测试文件共用同一机械比对口径 */
function expectSegment(tex, regions, seg, maps1x, opts) {
  const o = opts || {};
  const rname = regionOf(seg.name);
  const R = regions[rname];
  assert.ok(R, 'kit 区缺 ' + rname + '(段 ' + seg.name + ' 的消费映射)');
  const rect = R[seg.face];
  assert.ok(rect, 'kit 区 ' + rname + ' 缺面 ' + seg.face);
  const art = face2xArt(seg, maps1x);
  expectFaceTexels(seg.name + '[' + rname + '.' + seg.face + ']', tex, rect,
      art.slice(0, rect[3]), {
        tol: o.tol, pal: o.pal,
        base: BASE_BY_SEG[seg.name],
        factor: seg.factor,
      });
}

/* 素材段名 → kit 区名(消费侧映射, 见头注); 返回 regions('player') 的**骨名键**
   (面键由消费方按 seg.face 自取——regions() 按 骨→面 两级组织) */
function regionOf(segName) {
  const bare = segName.replace(/\(.*\)/, ''); /* wingL(骨杆) → wingL */
  const bone = bare.split('.')[0];
  if (bone === 'pack') return 'root2'; /* 背包并进躯干骨 */
  if (bone === 'legR' || bone === 'legL') {
    /* 解剖学腿名 → kit 骨名交叉映射(T-W9 施工裁决: kit legR←素材 legL) */
    return bone === 'legR' ? 'legL' : 'legR';
  }
  return bone;
}

module.exports = {
  PAL, WING_PAL, load1x, load2x, loadGlider2x, regionOf,
  face2xArt, expectFaceTexels, expectSegment, BASE_BY_SEG,
  SEG_COUNT_2X: 54, SEG_COUNT_GLIDER: 18,
};
