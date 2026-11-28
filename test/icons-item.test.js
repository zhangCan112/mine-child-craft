'use strict';
/* 像素图标工坊·物品图标 (js/icons.js 的 itemIcon/iconOf/iconOfGray) 单测 — node --test (零依赖)
   运行: node --test test/icons-item.test.js
   加载器: 同一 vm context 先执行 items-core.js 再执行 icons.js(镜像 index.html
   238→258 行的共享词法环境顺序); document/canvas 桩注入(mode-kit.test.js 先例,
   Node 无 DOM)。绘制本体在桩上验证形状: 桩 canvas 记录 fillRect 的颜色与格数。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8');
const STUB_URL = 'data:image/png;base64,STUB';

/* 造一个会记账的 2D 上下文: _fills 收 [颜色,x,y,w,h], _texts 记 fillText 次数 */
function stubCtx() {
  return {
    _fills: [], _texts: 0, fillStyle: '',
    font: '', textAlign: '', textBaseline: '', imageSmoothingEnabled: true,
    fillRect(x, y, w, h) {
      this._fills.push([this.fillStyle, x, y, w, h]);
    },
    drawImage() {},
    fillText() {
      this._texts++;
    },
  };
}

function loadIcons() {
  const canvases = []; // 每次 createElement('canvas') 的画布桩(缓存断言数创建次数)
  const fakeDoc = {
    createElement() {
      const c = {width: 0, height: 0, ctx: stubCtx(),
        getContext() {
          return this.ctx;
        },
        toDataURL() {
          return STUB_URL;
        }};
      canvases.push(c);
      return c;
    },
    querySelector() {
      return null; // icons.js 尾部入口卡装配 IIFE 安全跳过(无 #cardTank)
    },
  };
  const ctx = vm.createContext({console, document: fakeDoc});
  vm.runInContext(read('items-core.js'), ctx, {filename: 'items-core.js'});
  vm.runInContext(read('icons.js'), ctx, {filename: 'icons.js'});
  vm.runInContext('globalThis.__i = {itemIcon, iconOf, iconOfGray, ITEM_PIX, ITEMS, tankIcon};', ctx);
  return {h: ctx.__i, canvases};
}

/* 最近一次绘制的 16×16 画布(桩序列: [0]=小图 [1]=64 大图) */
function lastSmall(canvases) {
  return canvases[canvases.length - 2];
}

/* ============ 加载: 顶层接口 ============ */

test('加载: 顶层暴露 itemIcon/iconOf/ITEM_PIX, tankIcon 既有函数不受影响', () => {
  const {h} = loadIcons();
  assert.strictEqual(typeof h.itemIcon, 'function');
  assert.strictEqual(typeof h.iconOf, 'function');
  assert.strictEqual(typeof h.ITEMS, 'object');
  assert.strictEqual(typeof h.ITEM_PIX, 'object');
  assert.strictEqual(typeof h.tankIcon, 'function'); // 范围纪律: T8 不动既有图标
});

/* ============ 一期全量替换: 全键覆盖防错网 ============ */

test('全量覆盖: ITEM_PIX 键集与 ITEMS 完全一致(以后加物品漏画图标当场红; 装备 T3 豁免已清空收紧)', () => {
  const {h} = loadIcons();
  assert.deepStrictEqual(
      Object.keys(h.ITEM_PIX).sort(), Object.keys(h.ITEMS).sort());
});

test('全量出口: 每个 ITEMS 键 iconOf 返回 dataURL、itemIcon 返回 64×64 dataURL', () => {
  const {h, canvases} = loadIcons();
  for (const id of Object.keys(h.ITEMS)) {
    assert.ok(h.iconOf(id).startsWith('data:image/png'), id + ' iconOf 应为 dataURL');
    assert.strictEqual(h.itemIcon(id), STUB_URL, id + ' itemIcon');
  }
  // 每个图标都实际画了像素(每对小图/大图序列中的 16×16 小画布至少 20 格填充)
  for (let i = 0; i < canvases.length; i += 2) {
    assert.ok(canvases[i].ctx._fills.length >= 20, '像素画应大量填格');
  }
});

/* ============ 字符画数据形状(纯数据段, 不碰 canvas) ============ */

test('字符画形状: 每条 16 行×16 列, 非点字符都在色表内(手写行长防错网)', () => {
  const {h} = loadIcons();
  for (const [id, def] of Object.entries(h.ITEM_PIX)) {
    assert.strictEqual(def.art.length, 16, id + ' 行数');
    for (let y = 0; y < 16; y++) {
      const row = def.art[y];
      assert.strictEqual(row.length, 16, id + ' 第' + y + '行列数');
      for (const ch of row) {
        assert.ok(ch === '.' || def.map[ch], id + ' 字符 ' + ch + ' 未映射颜色');
      }
    }
  }
});

/* ============ 缓存: 同 id 只画一次 ============ */

test('缓存: 同 id 二次调用不再新建画布', () => {
  const {h, canvases} = loadIcons();
  h.itemIcon('coal');
  const n = canvases.length;
  h.itemIcon('coal');
  h.iconOf('coal'); // iconOf 有像素图时走同一缓存
  assert.strictEqual(canvases.length, n);
});

/* ============ 回落与未注册安全 ============ */

test('emoji 回落: 删掉像素图键后 iconOf 返 emoji 文本、itemIcon 转 emoji 渲染仍出图', () => {
  const {h, canvases} = loadIcons();
  delete h.ITEM_PIX.bow_item; // 模拟「未画像素图的已注册物品」
  assert.strictEqual(h.iconOf('bow_item'), h.ITEMS.bow_item.icon);
  assert.strictEqual(h.itemIcon('bow_item'), STUB_URL);
  const small = lastSmall(canvases);
  assert.strictEqual(small.ctx._texts, 1, 'emoji 应走 fillText 渲染');
  assert.strictEqual(small.ctx._fills.length, 0, 'emoji 渲染不应画像素格');
});

test('未注册 id: iconOf 返回空串、itemIcon 以 ? 兜底渲染不抛异常(永不空白)', () => {
  const {h, canvases} = loadIcons();
  assert.strictEqual(h.iconOf('no_such_item'), '');
  assert.strictEqual(h.itemIcon('no_such_item'), STUB_URL);
  assert.strictEqual(lastSmall(canvases).ctx._texts, 1, '? 兜底走文字渲染');
});

/* ============ 工具四阶色板: 与 held-item.js mkToolDef 同源 ============ */

test('工具色板: 木/石/铁/钻四阶基色出现在对应工具绘制(held-item 同源色)', () => {
  const {h, canvases} = loadIcons();
  const cases = {
    pick_wood: '#8a5a2b', pick_stone: '#8a8f98',
    pick_iron: '#d8dde4', pick_diamond: '#4ee1d2',
    axe_diamond: '#4ee1d2', sword_diamond: '#4ee1d2', shovel_diamond: '#4ee1d2',
  };
  for (const [id, want] of Object.entries(cases)) {
    h.itemIcon(id);
    const colors = lastSmall(canvases).ctx._fills.map((f) => f[0]);
    assert.ok(colors.includes(want), id + ' 应含基色 ' + want);
  }
});

test('剑薄片描边槽: 四阶 map 均带 o 且暗于暗面档(正典通长暗描边的槽位, mc-sword-model-research §2.3)', () => {
  const {h} = loadIcons();
  for (const tier of ['wood', 'stone', 'iron', 'diamond']) {
    const map = h.ITEM_PIX['sword_' + tier].map;
    assert.ok(map.o, 'sword_' + tier + ' 应含描边槽 o');
    assert.notStrictEqual(map.o, map['-'], '描边色 ≠ 暗面档(轮廓语言成立)');
  }
});

/* ============ 生态地图件(冒险模式生态地图 T1): 共用形换色板 ============ */

test('生态地图件: 三花共用一张 FLOWER_ART 换三套色板; 雪球/冰复用 BALL/GLASS 既有形', () => {
  const {h} = loadIcons();
  assert.strictEqual(h.ITEM_PIX.orchid.art, h.ITEM_PIX.flower_y.art, '兰花与蒲公英共用字符画');
  assert.strictEqual(h.ITEM_PIX.flower_y.art, h.ITEM_PIX.flower_w.art, '蒲公英与雏菊共用字符画(FLOWER_ART)');
  assert.notStrictEqual(h.ITEM_PIX.orchid.map, h.ITEM_PIX.flower_y.map, '三花色板各异');
  assert.notStrictEqual(h.ITEM_PIX.flower_y.map, h.ITEM_PIX.flower_w.map);
  assert.strictEqual(h.ITEM_PIX.snowball.art, h.ITEM_PIX.clay_ball.art, '雪球复用 BALL_ART(黏土球同形)');
  assert.strictEqual(h.ITEM_PIX.ice.art, h.ITEM_PIX.glass.art, '冰复用 GLASS_ART(玻璃同形)');
  /* 色板走色: 雪球白 / 冰青蓝 — 三者主色互不相同(换板不是换键) */
  assert.strictEqual(h.ITEM_PIX.snowball.map.m, '#eceff2', '雪球白色板');
  assert.strictEqual(h.ITEM_PIX.ice.map.f, '#a8cbe8', '冰冰色板');
});

/* ============ 灰版图标(2026-11 合成面板缺料观感): iconOfGray ============ */

test('灰版缓存: 同 id 二次调用不再新建画布; 与彩版缓存互不串台', () => {
  const {h, canvases} = loadIcons();
  h.itemIcon('coal'); // 彩版先入缓存
  const n = canvases.length;
  h.iconOfGray('coal'); // 灰版首次: 自画一对画布(不读彩版缓存)
  assert.strictEqual(canvases.length, n + 2, '小图+大图一对新画布');
  h.iconOfGray('coal');
  assert.strictEqual(canvases.length, n + 2, '二次调用走灰版缓存');
});

test('灰版去饱和: 逐格位置不变, 色通道离散度压到 0.4 档(GRAY_MIX=0.6)', () => {
  const {h, canvases} = loadIcons();
  h.itemIcon('apple');
  const colorFills = lastSmall(canvases).ctx._fills.slice();
  h.iconOfGray('apple');
  const grayFills = lastSmall(canvases).ctx._fills;
  assert.strictEqual(grayFills.length, colorFills.length, '填充格数不变(只换色不换形)');
  const rgb = (c) => {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c);
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
  };
  const spread = (a) => Math.max(...a) - Math.min(...a);
  let changed = 0;
  for (let i = 0; i < grayFills.length; i++) {
    assert.deepStrictEqual([grayFills[i][1], grayFills[i][2]], [colorFills[i][1], colorFills[i][2]],
        '第 ' + i + ' 格位置不变');
    const a = rgb(colorFills[i][0]);
    const b = rgb(grayFills[i][0]);
    assert.ok(a && b, 'apple 色板应为 hex 记法: ' + colorFills[i][0]);
    if (spread(a) > 0) {
      assert.ok(spread(b) <= Math.ceil(spread(a) * 0.4) + 2,
          '通道离散度被压缩: ' + colorFills[i][0] + ' → ' + grayFills[i][0]);
    }
    if (colorFills[i][0] !== grayFills[i][0]) changed++;
  }
  assert.ok(changed > 0, '灰版与彩版颜色确有不同');
});

test('灰版 alpha 保留: glass 半透明面的 rgba alpha 原样带过去(0.30)', () => {
  const {h, canvases} = loadIcons();
  h.iconOfGray('glass');
  const fills = lastSmall(canvases).ctx._fills.map((f) => f[0]);
  assert.ok(fills.some((c) => c.endsWith(',0.30)')), '半透明面 alpha 保留: ' + fills.join(' '));
});

test('灰版回落: 无像素图回落 iconOf(emoji 原样), 未注册返回空串', () => {
  const {h, canvases} = loadIcons();
  delete h.ITEM_PIX.bow_item;
  assert.strictEqual(h.iconOfGray('bow_item'), h.ITEMS.bow_item.icon, 'emoji 回落与 iconOf 同值');
  assert.strictEqual(h.iconOfGray('no_such_item'), '', '未注册返回空串(调用方判空跳过)');
  assert.strictEqual(canvases.length, 0, '回落路径不创建画布');
});

/* ============ 装备 T3: 盔甲 4 画 × 6 板 + 金银工具 + 下界材料(设计稿 §4.1) ============ */

test('盔甲 24 键: 4 画共用一张字符画 × 六阶色板(正典「同形换色板」机制, 调研 §7.2)', () => {
  const {h} = loadIcons();
  const tiers = ['leather', 'chain', 'iron', 'gold', 'diamond', 'netherite'];
  for (const slot of ['helmet', 'chestplate', 'leggings', 'boots']) {
    const arts = new Set();
    const mains = new Set();
    for (const tier of tiers) {
      const def = h.ITEM_PIX[slot + '_' + tier];
      assert.ok(def, slot + '_' + tier + ' 应有像素图标');
      arts.add(def.art);
      mains.add(def.map['#']);
    }
    assert.strictEqual(arts.size, 1, slot + ' 六阶共用一张字符画(4 art × 6 板=24 键)');
    assert.strictEqual(mains.size, 6, slot + ' 六阶主色互不相同(换板不是换形)');
  }
});

test('盔甲密度锚: 不透明像素数 自绘逼近正典(头 78/胸 138/腿 104/靴 88, ±8 容差——调研 §7.2)', () => {
  const {h} = loadIcons();
  const density = (id) => h.ITEM_PIX[id].art.reduce((n, row) =>
    n + [...row].filter((ch) => ch !== '.').length, 0);
  const anchors = {helmet: [78, 70, 86], chestplate: [138, 130, 146],
    leggings: [104, 96, 112], boots: [88, 80, 96]};
  for (const [slot, [want, lo, hi]] of Object.entries(anchors)) {
    const n = density(slot + '_iron');
    assert.ok(n >= lo && n <= hi,
        slot + ' 密度 ' + n + ' 应在正典 ' + want + ' ±8 内(自绘逼近不逐像素追)');
  }
});

test('下界金粒高光: 六阶 g 槽 下界=金亮、他阶=本阶亮色融入(设计稿 §4.1 个别点金)', () => {
  const {h} = loadIcons();
  for (const slot of ['helmet', 'chestplate', 'leggings', 'boots']) {
    for (const tier of ['leather', 'chain', 'iron', 'gold', 'diamond']) {
      assert.strictEqual(h.ITEM_PIX[slot + '_' + tier].map.g,
          h.ITEM_PIX[slot + '_' + tier].map['+'],
          slot + '_' + tier + ' g 槽融入亮色(无金粒)');
    }
    assert.strictEqual(h.ITEM_PIX[slot + '_netherite'].map.g, '#e9b115',
        slot + '_netherite g 槽=金粒亮(正典下界盔甲金粒点缀)');
  }
});

test('金银阶工具 8 键: 金板亮黄系/下界板暗紫灰系(PIX_TIER 扩两阶, 工具循环 4 画×6 板)', () => {
  const {h, canvases} = loadIcons();
  assert.strictEqual(h.ITEM_PIX.pick_gold.map['#'], '#e9b115', '金镐主色=金板');
  assert.strictEqual(h.ITEM_PIX.sword_netherite.map['#'], '#5d565d', '下界剑主色=暗紫灰板');
  h.itemIcon('pick_gold');
  const colors = lastSmall(canvases).ctx._fills.map((f) => f[0]);
  assert.ok(colors.includes('#e9b115'), '金镐绘制含金主色');
});

test('下界链材料 3 键: 残骸新画(深底棕纹) · 碎片/锭复用团块/梯形换下界板(共用形先例)', () => {
  const {h} = loadIcons();
  const d = h.ITEM_PIX.ancient_debris;
  assert.ok(d, 'ancient_debris 应有像素图标');
  assert.strictEqual(d.map['#'], '#312828', '残骸深紫灰底');
  assert.strictEqual(d.map.b, '#8a6a4a', '残骸棕纹(化石斑观感)');
  assert.strictEqual(h.ITEM_PIX.netherite_scrap.art, h.ITEM_PIX.coal.art,
      '碎片复用团块形(coal 同款共用形先例)');
  assert.strictEqual(h.ITEM_PIX.netherite_ingot.art, h.ITEM_PIX.iron_ingot.art,
      '合金锭复用锭梯形(iron_ingot 同款共用形先例)');
});

/* ============ 篝火 T-C7: UI 定稿 §3.1/§3.2 定稿字符画(逐字符照抄, 红方=誊写权威) ============ */

/* UI 定稿 docs/design/campfire-visual-spec.md §3.2 CAMPFIRE_ART——观感唯一权威,
   此处逐字符誊抄为验收基准(实现不自创图案); 16 行×16 列, 行宽程序验证同段断言 */
const CAMPFIRE_SPEC_ART = [
  '................',
  '................',
  '........f.......',
  '........fF......',
  '.......fFFf.....',
  '......fFWWFf....',
  '.....fFWwWFf....',
  '....fFWwwWFf....',
  '....FFWwwWFF....',
  '...fFFWWWWFFf...',
  '..keFFWWWFFek...',
  '.L..ekkeekk...L.',
  '..LllllllllllL..',
  '.dLLLLLLLLLLLLd.',
  '.dddddddddddddd.',
  '................',
];

/* UI 定稿 §3.1 九色映射: 焰四档(w/W/f/F)+余烬红 e+炭黑 k+原木三档(L/l/d), hex 逐字 */
const CAMPFIRE_SPEC_MAP = {
  w: '#ffffff', W: '#ffff97', f: '#ffd800', F: '#ff8f00',
  e: '#e05a1a', k: '#2f2a26', L: '#8a5a2b', l: '#a8743d', d: '#6b451f',
};

test('篝火定稿(T-C7): 字符画逐字符=UI 定稿 §3.2, 16 行×16 列(行宽程序验证)', () => {
  const {h} = loadIcons();
  const def = h.ITEM_PIX.campfire;
  assert.ok(def, 'ITEM_PIX.campfire 应已登记(T-C1 占位; 键集守门同源)');
  assert.strictEqual(def.art.length, 16, '行数=16');
  def.art.forEach((row, y) => {
    assert.strictEqual(typeof row, 'string', '第 ' + y + ' 行应为字符串');
    assert.strictEqual(row.length, 16, '第 ' + y + ' 行列数=16(程序验证行宽)');
  });
  assert.deepStrictEqual([...def.art], CAMPFIRE_SPEC_ART,
      '字符画逐字符=UI 定稿 §3.2(vm 域数组先摊平进宿主域, conventions §7.1)');
});

test('篝火定稿(T-C7): 色板九色逐字对账 UI 定稿 §3.1(键集恰九+hex 逐字, 不改色值)', () => {
  const {h} = loadIcons();
  const map = h.ITEM_PIX.campfire.map;
  assert.ok(map, 'campfire 色板应在');
  assert.deepStrictEqual(Object.keys(map).sort(), Object.keys(CAMPFIRE_SPEC_MAP).sort(),
      '色板键集恰九色(w/W/f/F/e/k/L/l/d), 不自创不改档');
  for (const [ch, hex] of Object.entries(CAMPFIRE_SPEC_MAP)) {
    assert.strictEqual(map[ch], hex, '色板字符 ' + ch + ' hex 逐字=§3.1');
  }
});

test('篝火定稿(T-C7): 密度=106 实像素(glider 同档 §3.6-4)+九色字符全在画中(色阶有源 §3.6-1)', () => {
  const {h} = loadIcons();
  const art = h.ITEM_PIX.campfire.art;
  let n = 0;
  const used = new Set();
  for (const row of art) {
    for (const ch of row) {
      if (ch !== '.') {
        n++;
        used.add(ch);
      }
    }
  }
  assert.strictEqual(n, 106, '实像素=106(UI 定稿 §3.2 密度自查, glider 110 同档)');
  for (const ch of Object.keys(CAMPFIRE_SPEC_MAP)) {
    assert.ok(used.has(ch), '九色字符 ' + ch + ' 应出现在画中(§3.6-1 焰四档/原木三档可辨有源)');
  }
});

/* ============ 格内细件临时图标键(T-W6a C12 红相 2) ============ */

test('格内细件五临时键(T-W6a C12): ITEM_PIX 应有 slab_planks/slab_cobble/' +
    'stairs_planks/stairs_cobble/fence_planks(键集全等由既有防错网守)', () => {
  const {h} = loadIcons();
  const FIVE = ['slab_planks', 'slab_cobble', 'stairs_planks', 'stairs_cobble', 'fence_planks'];
  for (const id of FIVE) {
    assert.ok(h.ITEM_PIX[id], 'ITEM_PIX 应有临时键 ' + id + '(T-W6a 临时 emoji/字符画, 正式图标归 T-W6b)');
  }
});

/* ============ 格内细件正式图标(T-W6b · U1 定稿附录 A A1–A5 逐字符) ============ */

/* U1 定稿 docs/design/world-tuning-detail-blocks-visual-spec.md 附录 A——观感唯一
   权威, 此处逐字符誊抄为验收基准(篝火 T-C7 同范式: 实现不自创图案)。五张均
   16 行×16 列, '.'=透明(「字符画形状」防错网同款格式); 前四张=母方块图标切形
   (棱加 l 亮上沿), 第五张(栅栏)=柱加双横档按 GEO-D 比例新画。C12 临时三形
   (SLAB/STAIRS/FENCE_ART 共用换板)随定稿接线退役——同形换板不算可分(DB-I9)。 */
const DB_SPEC_ART = {
  slab_planks: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..llllllllllll..',
    '..mmmmmmmmdmmm..',
    '..mmmmmmmmdmmm..',
    '..dddddddddddd..',
    '..mmmdmmmmmmmm..',
    '..dddddddddddd..',
    '................',
    '................',
  ],
  slab_cobble: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '.llllllllllllll.',
    '.mmddddmmmmmmmm.',
    '.mmmmmmmmmdddmm.',
    '.dmmmmmmmmmdddm.',
    '.ddmmmddddmmmmd.',
    '.dddddddddddddd.',
    '................',
    '................',
  ],
  stairs_planks: [
    '................',
    '................',
    '........llllll..',
    '........mmdmmm..',
    '........mmdmmm..',
    '........dddddd..',
    '........llllll..',
    '........mmmmmm..',
    '..llllllmmmmmm..',
    '..dddddddddddd..',
    '..llllllllllll..',
    '..mmmmmmmmmmdm..',
    '..mmmmmmmmmmdm..',
    '..dddddddddddd..',
    '................',
    '................',
  ],
  stairs_cobble: [
    '................',
    '................',
    '........lllllll.',
    '........mmmmmll.',
    '........dmmmmml.',
    '........ddmmmmm.',
    '........mdddmmm.',
    '........mdddmmm.',
    '.lllllllmmmmmmm.',
    '.mmddddmmmmmmmm.',
    '.mmmmmmmmmdddmm.',
    '.dmmmmmmmmmdddm.',
    '.ddmmmddddmmmmd.',
    '.dddddddddddddd.',
    '................',
    '................',
  ],
  fence_planks: [
    '................',
    '................',
    '......lmmd......',
    '......lmmd......',
    '......lmmd......',
    '......lmmd......',
    '......lmmd......',
    '..lllllmmdllll..',
    '..ddddlmdddddd..',
    '......lmmd......',
    '......lmmd......',
    '..lllllmmdllll..',
    '..ddddlmdddddd..',
    '......lmmd......',
    '................',
    '................',
  ],
};
const DB_FIVE = Object.keys(DB_SPEC_ART);
/* 附录 A 表 DB-PAL 双系色板(零新色, = ITEM_PIX.planks / .cobble 同板):
   planks 系三张(半砖/楼梯/栅栏)用木板列, cobble 系两张用圆石列(同板双系口径) */
const DB_PAL = {
  planks: {m: '#b1804f', l: '#caa06e', d: '#7d5432'},
  cobble: {m: '#7a7f88', l: '#93989f', d: '#5c6169'},
};
const DB_FAMILY = {
  slab_planks: 'planks', stairs_planks: 'planks', fence_planks: 'planks',
  slab_cobble: 'cobble', stairs_cobble: 'cobble',
};
/* 密度锚 = 素材包 .scratch/world-tuning/asset-artist/u1-icons/palette.md 实测
   (附录 A 段头逐张声明, gen-icons.js 自验三条同源): 72/84/108/126/80 */
const DB_DENSITY = {
  slab_planks: 72, slab_cobble: 84, stairs_planks: 108, stairs_cobble: 126, fence_planks: 80,
};

test('细件图标定稿(T-W6b): 五张字符画逐字符=U1 附录 A A1–A5(vm 域数组先摊平)', () => {
  const {h} = loadIcons();
  for (const id of DB_FIVE) {
    const def = h.ITEM_PIX[id];
    assert.ok(def, 'ITEM_PIX 应有 ' + id);
    assert.deepStrictEqual([...def.art], DB_SPEC_ART[id],
        id + ' 字符画逐字符=U1 附录 A(C12 临时形退役, 定稿接线)');
  }
});

test('细件图标同板双系(T-W6b): 色板键集恰 l/m/d, 逐值=表 DB-PAL 本系列(零新色)', () => {
  const {h} = loadIcons();
  for (const id of DB_FIVE) {
    const map = h.ITEM_PIX[id].map;
    assert.deepStrictEqual(Object.keys(map).sort(), ['d', 'l', 'm'], id + ' 色板键集恰三');
    for (const [ch, hex] of Object.entries(DB_PAL[DB_FAMILY[id]])) {
      assert.strictEqual(map[ch], hex, id + ' 色板 ' + ch + ' = DB-PAL ' + DB_FAMILY[id] + ' 列');
    }
  }
});

test('细件图标密度锚(T-W6b): 非透明像素 72/84/108/126/80(素材包实测同源)', () => {
  const {h} = loadIcons();
  for (const id of DB_FIVE) {
    const n = h.ITEM_PIX[id].art.reduce((s, row) =>
      s + [...row].filter((ch) => ch !== '.').length, 0);
    assert.strictEqual(n, DB_DENSITY[id], id + ' 密度');
  }
});

test('细件剪影五眼可分(T-W6b DB-I9): 五张两两互异, 且各与母方块整方面板图标可分', () => {
  const {h} = loadIcons();
  const flat = (def) => [...def.art].join('\n');
  const arts = DB_FIVE.map((id) => flat(h.ITEM_PIX[id]));
  for (let i = 0; i < arts.length; i++) {
    for (let j = i + 1; j < arts.length; j++) {
      assert.notStrictEqual(arts[i], arts[j],
          DB_FIVE[i] + ' 与 ' + DB_FIVE[j] + ' 剪影应不同(同形换板不算可分)');
    }
    assert.notStrictEqual(arts[i], flat(h.ITEM_PIX.planks),
        DB_FIVE[i] + ' 与母方块木板图标应可分(DB-I9 一眼可分)');
    assert.notStrictEqual(arts[i], flat(h.ITEM_PIX.cobble),
        DB_FIVE[i] + ' 与母方块圆石图标应可分(DB-I9 一眼可分)');
  }
});

test('细件灰版走同一管线(T-W6b DB-I9 灰版): iconOfGray 五件逐格位置不变且确有去饱和', () => {
  const {h, canvases} = loadIcons();
  for (const id of DB_FIVE) {
    h.itemIcon(id);
    const colorFills = lastSmall(canvases).ctx._fills.slice();
    h.iconOfGray(id);
    const grayFills = lastSmall(canvases).ctx._fills;
    assert.strictEqual(grayFills.length, colorFills.length, id + ' 灰版填充格数不变(只换色不换形)');
    assert.ok(grayFills.length >= 60, id + ' 灰版有像素(密度锚 ≥72 同量级)');
    assert.ok(colorFills.some((f, i) => f[0] !== grayFills[i][0]),
        id + ' 灰版与彩版颜色确有不同(缺料灰观感成立)');
  }
});
