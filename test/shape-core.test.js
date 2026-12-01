'use strict';
/* 形状核心 (js/shape-core.js) 单测 — node --test (零依赖)
   运行: node --test test/shape-core.test.js
   加载器: vm context 依次执行 config.js + shape-core.js — 精确镜像浏览器
   <script defer> 的共享词法环境(与 voxel.test.js / blocks-fields.test.js 同惯例)。
   被测 seam(T-W6a 拆解件 §12.0 Se-1): ShapeCore.mkPolicy(BLOCKS) 七谓词 —
   isDetail / boxesOf / partsOf / topOf / topFlat / occludesUnitFace / connectTo。
   期望值来源(独立于实现, 不从实现抄回): U1 表 GEO-D 字面值(px/16 表达)、
   §4.1 栅栏连接定稿句、裁决⑨栅栏碰撞盒 [0,0,0,1,1.75,1]。
   盒坐标两套口径(拆解件 §2.2): partsOf=视觉部件 px/16(0..16);
   boxesOf=碰撞盒 格单位(1=整格, 栅栏 1.75 越出本格)。
   红阶纪律(conventions §7.4): 首条红=模块存在断言(C1-1); 其余片在模块缺席时
   以「前置缺口」断言红表达(needShape 门), 不拿装具炸充红。
   vm 跨域: 数组产物 JSON 摊平进宿主域再 deepStrictEqual(conventions §7.1)。 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SHAPE_FILE = path.join(__dirname, '..', 'js', 'shape-core.js');

function loadShape() {
  if (!fs.existsSync(SHAPE_FILE)) return null;
  const ctx = vm.createContext({console,
    location: {search: '?wtSize=160', protocol: 'file:'}}); /* W4-00 钉回归基线档 */
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8'),
      ctx, {filename: 'config.js'});
  vm.runInContext(fs.readFileSync(SHAPE_FILE, 'utf8'), ctx, {filename: 'shape-core.js'});
  vm.runInContext('globalThis.__s = {ShapeCore, BLOCKS};', ctx);
  return ctx.__s;
}
/* 红阶前置门: 模块缺席时断言红(断言红非装具炸); 绿后返回真件 */
function needShape() {
  const s = loadShape();
  assert.ok(s, '前置缺口: js/shape-core.js 未装载(T-W6a C1 未绿, 本片以断言红表达前置)');
  return s;
}
/* vm 域产物摊平进宿主域(conventions §7.1: 跨 realm 原型不同, strict 恒假阳性红) */
const flat = (x) => JSON.parse(JSON.stringify(x));

/* ============ C1-1 模块存在(首条红) ============ */

test('C1-1 形状核心模块存在: js/shape-core.js(T-W6a C1 首条红=存在性断言)', () => {
  assert.ok(fs.existsSync(SHAPE_FILE),
      'js/shape-core.js 应存在(T-W6a C1: 形状核心与 15 行注册, D2 新纯核心只依赖 config.js)');
});

/* ============ C1-2 几何=表 GEO-D(px/16 字面值) ============ */

test('C1-2 几何=表 GEO-D(px/16): 半砖上下与楼梯基准形(高台阶朝东)下/上部件字面值', () => {
  const s = needShape();
  const pol = s.ShapeCore.mkPolicy(s.BLOCKS);
  const B = s.BLOCKS;
  assert.deepEqual(flat(pol.partsOf(B.B_SLAB_PLANKS)), [[0, 0, 0, 16, 8, 16]],
      '下半砖视觉盒 [0,0,0,16,8,16](y 占下半)');
  assert.deepEqual(flat(pol.partsOf(B.B_SLAB_PLANKS_TOP)), [[0, 8, 0, 16, 16, 16]],
      '上半砖视觉盒 [0,8,0,16,16,16](y 占上半)');
  /* 楼梯基准形=高台阶朝东(东=+x): 低部件全幅半高 + 上部件东半幅全高;
     顺序=[低部件, 上部件] */
  assert.deepEqual(flat(pol.partsOf(B.B_STAIRS_PLANKS_E)), [[0, 0, 0, 16, 8, 16], [8, 8, 0, 16, 16, 16]],
      '楼梯·朝东: 下部件 [0,0,0,16,8,16] + 上部件 [8,8,0,16,16,16]');
  assert.deepEqual(flat(pol.partsOf(B.B_STAIRS_PLANKS_N)), [[0, 0, 0, 16, 8, 16], [0, 8, 0, 16, 16, 8]],
      '楼梯·朝北(北=-Z): 上部件 [0,8,0,16,16,8]');
  assert.deepEqual(flat(pol.partsOf(B.B_STAIRS_PLANKS_S)), [[0, 0, 0, 16, 8, 16], [0, 8, 8, 16, 16, 16]],
      '楼梯·朝南: 上部件 [0,8,8,16,16,16]');
  assert.deepEqual(flat(pol.partsOf(B.B_STAIRS_PLANKS_W)), [[0, 0, 0, 16, 8, 16], [0, 8, 0, 8, 16, 16]],
      '楼梯·朝西: 上部件 [0,8,0,8,16,16]');
  /* 圆石楼梯四向同形(同构, 材质不同) */
  assert.deepEqual(flat(pol.partsOf(B.B_STAIRS_COBBLE_N)), [[0, 0, 0, 16, 8, 16], [0, 8, 0, 16, 16, 8]],
      '圆石楼梯·朝北同构');
  assert.deepEqual(flat(pol.partsOf(B.B_STAIRS_COBBLE_E)), [[0, 0, 0, 16, 8, 16], [8, 8, 0, 16, 16, 16]],
      '圆石楼梯·朝东同构');
});

test('C1-2b 栅栏视觉部件=表 GEO-D(px/16): 柱 [6,0,6,10,16,10] 与四向上/下档字面值', () => {
  const s = needShape();
  const pol = s.ShapeCore.mkPolicy(s.BLOCKS);
  const B = s.BLOCKS;
  /* 每连接向两档(上档 y12..15 / 下档 y6..9, 2px 厚, 从柱伸到格边);
     顺序=[柱, 上档, 下档]; links={n,e,s,w} 布尔对象(连接现算, 零存储) */
  assert.deepEqual(flat(pol.partsOf(B.B_FENCE_PLANKS)),
      [[6, 0, 6, 10, 16, 10]], '孤柱=柱单盒 [6,0,6,10,16,10]');
  assert.deepEqual(flat(pol.partsOf(B.B_FENCE_PLANKS, {n: true})),
      [[6, 0, 6, 10, 16, 10], [7, 12, 0, 9, 15, 9], [7, 6, 0, 9, 9, 9]],
      '北连: 上档 [7,12,0,9,15,9] + 下档 [7,6,0,9,9,9]');
  assert.deepEqual(flat(pol.partsOf(B.B_FENCE_PLANKS, {e: true})),
      [[6, 0, 6, 10, 16, 10], [7, 12, 7, 16, 15, 9], [7, 6, 7, 16, 9, 9]],
      '东连: 上档 [7,12,7,16,15,9] + 下档 [7,6,7,16,9,9]');
  assert.deepEqual(flat(pol.partsOf(B.B_FENCE_PLANKS, {s: true})),
      [[6, 0, 6, 10, 16, 10], [7, 12, 7, 9, 15, 16], [7, 6, 7, 9, 9, 16]],
      '南连: 上档 [7,12,7,9,15,16] + 下档 [7,6,7,9,9,16]');
  assert.deepEqual(flat(pol.partsOf(B.B_FENCE_PLANKS, {w: true})),
      [[6, 0, 6, 10, 16, 10], [0, 12, 7, 9, 15, 9], [0, 6, 7, 9, 9, 9]],
      '西连: 上档 [0,12,7,9,15,9] + 下档 [0,6,7,9,9,9]');
});

/* ============ C1-3 碰撞盒(格单位 AABB 列) ============ */

test('C1-3 碰撞盒(格单位): 半砖/楼梯=视觉盒换算; 栅栏满格脚印高 1.75(裁决⑨); 非细件与 I-7 两件=缺省整盒', () => {
  const s = needShape();
  const pol = s.ShapeCore.mkPolicy(s.BLOCKS);
  const B = s.BLOCKS;
  assert.deepEqual(flat(pol.boxesOf(B.B_SLAB_PLANKS)), [[0, 0, 0, 1, 0.5, 1]],
      '下半砖碰撞盒=视觉盒(px/16 换算格单位)');
  assert.deepEqual(flat(pol.boxesOf(B.B_SLAB_PLANKS_TOP)), [[0, 0.5, 0, 1, 1, 1]],
      '上半砖碰撞盒=视觉盒换算(顶半盒, 拆解件 §12.2 C1 红相 3「碰撞盒=各自视觉盒」)');
  /* 楼梯碰撞盒=两部件换算(px 除以 16), 顺序与 partsOf 一致(低+上) */
  assert.deepEqual(flat(pol.boxesOf(B.B_STAIRS_PLANKS_E)), [[0, 0, 0, 1, 0.5, 1], [0.5, 0.5, 0, 1, 1, 1]],
      '楼梯·朝东碰撞盒=低部件+东半幅上部件');
  assert.deepEqual(flat(pol.boxesOf(B.B_STAIRS_PLANKS_N)), [[0, 0, 0, 1, 0.5, 1], [0, 0.5, 0, 1, 1, 0.5]],
      '楼梯·朝北碰撞盒');
  assert.deepEqual(flat(pol.boxesOf(B.B_STAIRS_PLANKS_S)), [[0, 0, 0, 1, 0.5, 1], [0, 0.5, 0.5, 1, 1, 1]],
      '楼梯·朝南碰撞盒');
  assert.deepEqual(flat(pol.boxesOf(B.B_STAIRS_PLANKS_W)), [[0, 0, 0, 1, 0.5, 1], [0, 0.5, 0, 0.5, 1, 1]],
      '楼梯·朝西碰撞盒');
  assert.deepEqual(flat(pol.boxesOf(B.B_FENCE_PLANKS)), [[0, 0, 0, 1, 1.75, 1]],
      '栅栏碰撞盒=满格脚印 × 高 1.75(裁决⑨定稿面; 越格件高出本格 0.75)');
  assert.deepEqual(flat(pol.boxesOf(3)), [[0, 0, 0, 1, 1, 1]], '非细件(石头)=整格');
  assert.deepEqual(flat(pol.boxesOf(B.B_SLAB_PLANKS_FULL)), [[0, 0, 0, 1, 1, 1]],
      '叠成整块=普通整块碰撞(无 shape, 零特判)');
  assert.deepEqual(flat(pol.boxesOf(B.B_SLAB_COBBLE_FULL)), [[0, 0, 0, 1, 1, 1]],
      '叠成整块(圆石)=普通整块碰撞');
  /* I-7(拆解件 §3.3): 存量两件 solid:true 薄块(门额牌/篝火)缺省整盒——踩火起飞零回归 */
  assert.deepEqual(flat(pol.boxesOf(80)), [[0, 0, 0, 1, 1, 1]], 'I-7 门额牌 80 缺省整盒');
  assert.deepEqual(flat(pol.boxesOf(81)), [[0, 0, 0, 1, 1, 1]], 'I-7 燃篝火 81 缺省整盒(踩火起飞零回归)');
  assert.deepEqual(flat(pol.boxesOf(82)), [[0, 0, 0, 1, 1, 1]], 'I-7 熄篝火 82 缺省整盒');
});

/* ============ C1-4 部件拼装(盒数) ============ */

test('C1-4 部件拼装: 楼梯=两部件; 栅栏盒数=1+2×连接数(孤柱1 端头3 直线/拐角5 丁字7 十字9)', () => {
  const s = needShape();
  const pol = s.ShapeCore.mkPolicy(s.BLOCKS);
  const B = s.BLOCKS;
  assert.strictEqual(pol.partsOf(B.B_STAIRS_PLANKS_E).length, 2, '楼梯=低+上两部件');
  assert.strictEqual(pol.partsOf(B.B_FENCE_PLANKS).length, 1, '孤柱=1 盒');
  assert.strictEqual(pol.partsOf(B.B_FENCE_PLANKS, {n: true}).length, 3, '端头(1 连接)=3');
  assert.strictEqual(pol.partsOf(B.B_FENCE_PLANKS, {n: true, s: true}).length, 5, '直线(2 连接)=5');
  assert.strictEqual(pol.partsOf(B.B_FENCE_PLANKS, {n: true, e: true}).length, 5, '拐角(2 连接)=5');
  assert.strictEqual(pol.partsOf(B.B_FENCE_PLANKS, {n: true, e: true, s: true}).length, 7, '丁字(3 连接)=7');
  assert.strictEqual(pol.partsOf(B.B_FENCE_PLANKS, {n: true, e: true, s: true, w: true}).length, 9,
      '十字(4 连接)=9');
});

/* ============ C1-5 谓词真值表 ============ */

test('C1-5a isDetail: 带 shape 的 13 行 true; 叠整块两行与其余全表 false(I-7: 80/81/82 非细件)', () => {
  const s = needShape();
  const pol = s.ShapeCore.mkPolicy(s.BLOCKS);
  const B = s.BLOCKS;
  const shapeRows = [B.B_SLAB_PLANKS, B.B_SLAB_PLANKS_TOP, B.B_SLAB_COBBLE, B.B_SLAB_COBBLE_TOP,
    B.B_STAIRS_PLANKS_N, B.B_STAIRS_PLANKS_E, B.B_STAIRS_PLANKS_S, B.B_STAIRS_PLANKS_W,
    B.B_STAIRS_COBBLE_N, B.B_STAIRS_COBBLE_E, B.B_STAIRS_COBBLE_S, B.B_STAIRS_COBBLE_W,
    B.B_FENCE_PLANKS];
  assert.strictEqual(shapeRows.length, 13, '带 shape 的细件行恰 13(15 行减两张叠整块)');
  for (const id of shapeRows) {
    assert.strictEqual(pol.isDetail(id), true, '细件行 ' + id + ' 应判细件');
  }
  for (const id of [B.B_SLAB_PLANKS_FULL, B.B_SLAB_COBBLE_FULL]) {
    assert.strictEqual(pol.isDetail(id), false, '叠成整块 ' + id + ' 不得判细件(无 shape)');
  }
  /* 全表扫描: 83~97 之外的一切行(含 80/81/82 与玻璃/薄块)都非细件 */
  for (const k of Object.keys(s.BLOCKS)) {
    const id = Number(k);
    if (id >= 83 && id <= 97) continue; // 15 行已逐行断言
    assert.strictEqual(pol.isDetail(id), false, '全表扫描: 行 ' + id + ' 不得判细件');
  }
});

test('C1-5b occludesUnitFace 整面遮挡=不透明整块: 细件与玻璃/薄块/薄板恒 false', () => {
  const s = needShape();
  const pol = s.ShapeCore.mkPolicy(s.BLOCKS);
  const B = s.BLOCKS;
  for (const id of [3, 6, 4, B.B_SLAB_PLANKS_FULL, B.B_SLAB_COBBLE_FULL]) {
    assert.strictEqual(pol.occludesUnitFace(id), true, '不透明整块 ' + id + ' 应判遮挡(叠整块含)');
  }
  for (const id of [18, 68, 80, 81, 82, 40, B.B_SLAB_PLANKS, B.B_SLAB_PLANKS_TOP,
    B.B_STAIRS_PLANKS_E, B.B_FENCE_PLANKS]) {
    assert.strictEqual(pol.occludesUnitFace(id), false, '非遮挡 ' + id + '(玻璃/薄块/薄板/细件)');
  }
});

test('C1-5c topOf 列碰撞顶高(格单位): 下半砖 0.5 栅栏 1.75; 上半砖/楼梯/叠整块/整块=1', () => {
  const s = needShape();
  const pol = s.ShapeCore.mkPolicy(s.BLOCKS);
  const B = s.BLOCKS;
  assert.strictEqual(pol.topOf(B.B_SLAB_PLANKS), 0.5, '下半砖列顶 0.5');
  assert.strictEqual(pol.topOf(B.B_FENCE_PLANKS), 1.75, '栅栏列顶 1.75');
  assert.strictEqual(pol.topOf(B.B_SLAB_PLANKS_TOP), 1, '上半砖列顶 1');
  assert.strictEqual(pol.topOf(B.B_STAIRS_PLANKS_E), 1, '楼梯列顶 1(取高级, 列顶模型)');
  assert.strictEqual(pol.topOf(B.B_SLAB_PLANKS_FULL), 1, '叠成整块列顶 1');
  assert.strictEqual(pol.topOf(3), 1, '整块列顶 1');
  assert.strictEqual(pol.topOf(81), 1, 'I-7 篝火缺省列顶 1');
});

test('C1-5d topFlat 顶面齐格顶: 下半砖/栅栏 false; 上半砖/楼梯/叠整块/整块(含 I-7 缺省)true', () => {
  const s = needShape();
  const pol = s.ShapeCore.mkPolicy(s.BLOCKS);
  const B = s.BLOCKS;
  for (const id of [B.B_SLAB_PLANKS, B.B_SLAB_COBBLE, B.B_FENCE_PLANKS]) {
    assert.strictEqual(pol.topFlat(id), false, '顶不齐格顶 ' + id + '(下半砖/栅栏)');
  }
  for (const id of [B.B_SLAB_PLANKS_TOP, B.B_STAIRS_PLANKS_E, B.B_SLAB_PLANKS_FULL, 3, 81]) {
    assert.strictEqual(pol.topFlat(id), true, '顶齐格顶 ' + id + '(上半砖/楼梯/叠整块/整块/I-7 缺省)');
  }
});

test('C1-5e connectTo 栅栏连接对象: 栅栏与不透明整块 true; 玻璃板/门/花草/半砖/楼梯 false(§4.1 定稿句)', () => {
  const s = needShape();
  const pol = s.ShapeCore.mkPolicy(s.BLOCKS);
  const B = s.BLOCKS;
  for (const id of [B.B_FENCE_PLANKS, 3, 6, 4]) {
    assert.strictEqual(pol.connectTo(id), true, '可连接 ' + id + '(栅栏/不透明整块)');
  }
  for (const id of [68, 64, 40, 18, B.B_SLAB_PLANKS, B.B_STAIRS_PLANKS_E]) {
    assert.strictEqual(pol.connectTo(id), false, '不连接 ' + id + '(玻璃板/门/花草/玻璃/半砖/楼梯)');
  }
});

/* ============ T-W6a C7: rayBox 射线对盒求交(同层导出单函数, -core 必配同名单测) ============
   入参 origin/dir/min/max 鸭类型 {x,y,z}; 命中 {t, face:[nx,ny,nz]} / 未命中 null;
   盒内起步(含恰在盒面)按 t=0·face 全零——voxel C7 形状感知射线的几何底座(§4.3,
   盒面字面值/越格件/列探起点全走它)。 */

test('C7-R1 rayBox 轴对齐命中: t=进入距离严格值, face=进入面单位轴(min 面 -1/max 面 +1)', () => {
  const s = needShape();
  const rb = s.ShapeCore.rayBox;
  const min = {x: 10, y: 20, z: 30};
  const max = {x: 11, y: 21.75, z: 31}; /* 栅栏盒形: 高 1.75 越格件 */
  const down = rb({x: 10.5, y: 25, z: 30.5}, {x: 0, y: -1, z: 0}, min, max);
  assert.ok(down, '向下命中顶面');
  assert.strictEqual(down.t, 3.25, 't=25-21.75');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(down.face)), [0, 1, 0], '顶面法线 +y');
  const east = rb({x: 8, y: 20.5, z: 30.5}, {x: 1, y: 0, z: 0}, min, max);
  assert.ok(east, '东行命中西面');
  assert.strictEqual(east.t, 2, 't=10-8');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(east.face)), [-1, 0, 0], '西面法线 -x');
  const up = rb({x: 10.5, y: 18.75, z: 30.5}, {x: 0, y: 1, z: 0}, min, max);
  assert.ok(up, '向上命中底面');
  assert.strictEqual(up.t, 1.25, 't=20-18.75');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(up.face)), [0, -1, 0], '底面法线 -y');
});

test('C7-R2 rayBox 落空三路: 盒在身后/斜穿擦肩(t 倒挂)/平行轴在板外 → null', () => {
  const s = needShape();
  const rb = s.ShapeCore.rayBox;
  const min = {x: 10, y: 20, z: 30};
  const max = {x: 11, y: 21, z: 31};
  assert.strictEqual(rb({x: 8, y: 20.5, z: 30.5}, {x: -1, y: 0, z: 0}, min, max), null,
      '盒在射线身后(t<0)不解命中');
  assert.strictEqual(rb({x: 9, y: 20.5, z: 34}, {x: 1, y: 0, z: -1}, min, max), null,
      '斜穿擦肩: 行至 x=11 东面时 z=32 已越过北面(z 带 t 区间倒挂)');
  assert.strictEqual(rb({x: 9, y: 21.5, z: 30.5}, {x: 1, y: 0, z: 0}, min, max), null,
      '平行 x 轴但起点在 y 板外(高于盒顶)恒不相交');
});

test('C7-R3 rayBox 盒内起步: 严格盒内与恰在盒面都 t=0·face 全零(列探起点=细件顶面语义)', () => {
  const s = needShape();
  const rb = s.ShapeCore.rayBox;
  const min = {x: 10, y: 20, z: 30};
  const max = {x: 11, y: 21.75, z: 31};
  const inBox = rb({x: 10.5, y: 21, z: 30.5}, {x: 0, y: -1, z: 0}, min, max);
  assert.ok(inBox, '盒内起步命中');
  assert.strictEqual(inBox.t, 0, 't=0(即时命中)');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(inBox.face)), [0, 0, 0],
      '起步命中法线全零(同旧起步格语义)');
  const onFace = rb({x: 10.5, y: 21.75, z: 30.5}, {x: 0, y: -1, z: 0}, min, max);
  assert.ok(onFace, '恰在盒面(闭区间含界)命中');
  assert.strictEqual(onFace.t, 0, 't=0');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(onFace.face)), [0, 0, 0], 'face 全零');
});

test('C7-R4 rayBox 对角线命中: t/face 钉死先交轴, 命中点在盒面上可反算(origin+dir·t)', () => {
  const s = needShape();
  const rb = s.ShapeCore.rayBox;
  /* 45° 斜下行先交顶面 y=1(x=0 的 t=0.5 时 y=1.5 尚在盒带外): t=1,
     入点 (0.5,1,0.5) 落在顶面内缘 */
  const r = rb({x: -0.5, y: 2, z: 0.5}, {x: 1, y: -1, z: 0},
      {x: 0, y: 0, z: 0}, {x: 1, y: 1, z: 1});
  assert.ok(r, '对角命中');
  assert.strictEqual(r.t, 1, 't: 先交 y=1 顶面');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.face)), [0, 1, 0], '顶面法线 +y');
  assert.strictEqual(-0.5 + r.t, 0.5, '命中点 x=origin.x+t');
  assert.strictEqual(2 - r.t, 1, '命中点 y=面值(可反算)');
});

/* ============ T-W6a C9: 放置解析 resolvePlace(§8.1 表 PLACE-D) ============
   纯函数契约: resolvePlace(hit, heldId, yaw, get, opts) → null | {x,y,z,id};
   hit 带 px/py/pz(C7 命中点), get 注入不碰世界态, opts {blocks, world:{w,h,d},
   playerPos?, touch?}。半格判法一条: 顶面⇒下半/底面⇒上半/侧面按 frac(py−格y)
   ≥0.5; 同材质下半砖顶面叠整块是唯一特例(DB-I2), 异材质零特判落上一格下半
   (§8.3 裁决); 楼梯朝向=面朝四向取整(yaw 0 朝北, 前向 (−sin yaw, −cos yaw),
   高台阶在面朝侧), 触屏水平距大取人物→命中点方向、小取 yaw(阈值 2 格)。 */

test('C9-1 resolvePlace 规则表(红, 十六行): 函数在册且半砖几何/同材质补半/异材质/楼梯朝向/触屏/' +
    '恒正置/拒放/覆盖/越界逐行判定', () => {
  const s = needShape();
  const blocks = s.BLOCKS;
  const bad = [];
  if (typeof s.ShapeCore.resolvePlace !== 'function') {
    bad.push('ShapeCore.resolvePlace 不在册(红因: 现码无此函数)');
  }
  const mkGet = (cells) => {
    const m = new Map();
    for (const [x, y, z, id] of cells) m.set(x + ',' + y + ',' + z, id);
    return (x, y, z) => m.get(x + ',' + y + ',' + z) || 0;
  };
  const world = {w: 4, h: 6, d: 4};
  const h9 = (x, y, z, nx, ny, nz, px, py, pz) => ({x, y, z, nx, ny, nz, px, py, pz});
  const rows = [
    /* [名, cells, hit, held, yaw, extraOpts, 期望 null|{x,y,z,id}] */
    ['r1 整块顶面', [[1, 2, 1, 3]], h9(1, 2, 1, 0, 1, 0, 1.5, 3, 1.5), 83, 0, null,
      {x: 1, y: 3, z: 1, id: 83}],
    ['r2 整块侧面下半', [[1, 2, 1, 3]], h9(1, 2, 1, -1, 0, 0, 1, 2.3, 1.5), 83, 0, null,
      {x: 0, y: 2, z: 1, id: 83}],
    ['r3 整块侧面上半', [[1, 2, 1, 3]], h9(1, 2, 1, -1, 0, 0, 1, 2.7, 1.5), 83, 0, null,
      {x: 0, y: 2, z: 1, id: 84}],
    ['r4 整块底面', [[1, 2, 1, 3]], h9(1, 2, 1, 0, -1, 0, 1.5, 3, 1.5), 83, 0, null,
      {x: 1, y: 1, z: 1, id: 84}],
    ['r5 同材质下半砖顶面叠整块', [[1, 1, 1, 83]], h9(1, 1, 1, 0, 1, 0, 1.5, 1.5, 1.5), 83, 0, null,
      {x: 1, y: 1, z: 1, id: 85}],
    ['r5b 圆石同族叠整块', [[1, 1, 1, 86]], h9(1, 1, 1, 0, 1, 0, 1.5, 1.5, 1.5), 86, 0, null,
      {x: 1, y: 1, z: 1, id: 88}],
    /* r5c 补半不受上格占据影响(纯解析不建模遮挡, 遮挡是射线的事; §8.1 例外无此条款) */
    ['r5c 补半上格被占仍叠整块', [[1, 1, 1, 83], [1, 2, 1, 1]], h9(1, 1, 1, 0, 1, 0, 1.5, 1.5, 1.5),
      83, 0, null, {x: 1, y: 1, z: 1, id: 85}],
    ['r6 异材质下半砖顶面(零特判)', [[1, 1, 1, 86]], h9(1, 1, 1, 0, 1, 0, 1.5, 1.5, 1.5), 83, 0, null,
      {x: 1, y: 2, z: 1, id: 83}],
    ['r7 下半砖侧面下半', [[1, 1, 1, 83]], h9(1, 1, 1, -1, 0, 0, 1, 1.2, 1.5), 83, 0, null,
      {x: 0, y: 1, z: 1, id: 83}],
    ['r8 楼梯露出低踏面', [[1, 1, 1, 90]], h9(1, 1, 1, 0, 1, 0, 1.2, 1.5, 1.8), 83, 0, null,
      {x: 1, y: 2, z: 1, id: 83}],
    ['r9 楼梯高级顶面', [[1, 1, 1, 90]], h9(1, 1, 1, 0, 1, 0, 1.8, 2, 1.5), 83, 0, null,
      {x: 1, y: 2, z: 1, id: 83}],
    ['r10 栅栏碰撞顶', [[1, 1, 1, 97]], h9(1, 1, 1, 0, 1, 0, 1.5, 1.75, 1.5), 83, 0, null,
      {x: 1, y: 2, z: 1, id: 83}],
    ['r11a 楼梯 yaw0 朝北', [[1, 2, 1, 3]], h9(1, 2, 1, 0, 1, 0, 1.5, 3, 1.5), 89, 0, null,
      {x: 1, y: 3, z: 1, id: 89}],
    ['r11b 楼梯 yaw 东', [[1, 2, 1, 3]], h9(1, 2, 1, 0, 1, 0, 1.5, 3, 1.5), 89, -Math.PI / 2, null,
      {x: 1, y: 3, z: 1, id: 90}],
    ['r11c 楼梯 yaw 南', [[1, 2, 1, 3]], h9(1, 2, 1, 0, 1, 0, 1.5, 3, 1.5), 89, Math.PI, null,
      {x: 1, y: 3, z: 1, id: 91}],
    ['r11d 楼梯 yaw 西', [[1, 2, 1, 3]], h9(1, 2, 1, 0, 1, 0, 1.5, 3, 1.5), 89, Math.PI / 2, null,
      {x: 1, y: 3, z: 1, id: 92}],
    /* r12a 取向=人物→命中点(卡面字面, §8.1; 人东于命中点 → 西向 → 92) */
    ['r12a 触屏大距离取向', [[1, 2, 1, 3]], h9(1, 2, 1, 0, 1, 0, 1.5, 3, 1.5), 89, Math.PI,
      {playerPos: {x: 10.5, z: 1.5}, touch: true}, {x: 1, y: 3, z: 1, id: 92}],
    ['r12b 触屏小距离取 yaw', [[1, 2, 1, 3]], h9(1, 2, 1, 0, 1, 0, 1.5, 3, 1.5), 89, Math.PI,
      {playerPos: {x: 1.5, z: 1.5}, touch: true}, {x: 1, y: 3, z: 1, id: 91}],
    ['r13a 楼梯侧面下半恒正置', [[1, 2, 1, 3]], h9(1, 2, 1, -1, 0, 0, 1, 2.2, 1.5), 89, 0, null,
      {x: 0, y: 2, z: 1, id: 89}],
    ['r13b 楼梯侧面上半恒正置', [[1, 2, 1, 3]], h9(1, 2, 1, -1, 0, 0, 1, 2.7, 1.5), 89, 0, null,
      {x: 0, y: 2, z: 1, id: 89}],
    /* r14a 真目标非空案: 楼梯恒整格, target=hit+normal 被占 → 拒(不涉补半) */
    ['r14a 目标非空气拒', [[1, 1, 1, 83], [1, 2, 1, 1]], h9(1, 1, 1, 0, 1, 0, 1.5, 1.5, 1.5), 89, 0,
      null, null],
    ['r14b 目标是水拒', [[1, 1, 1, 83], [1, 2, 1, 24]], h9(1, 1, 1, 0, 1, 0, 1.5, 1.5, 1.5), 89, 0,
      null, null],
    ['r15 覆盖 replaceable 半砖', [[1, 2, 1, 40]], h9(1, 2, 1, 0, 1, 0, 1.5, 3, 1.5), 83, 0, null,
      {x: 1, y: 2, z: 1, id: 83}],
    ['r15b 覆盖格楼梯按朝向', [[1, 2, 1, 40]], h9(1, 2, 1, 0, 1, 0, 1.5, 3, 1.5), 89, -Math.PI / 2,
      null, {x: 1, y: 2, z: 1, id: 90}],
    ['r15c 覆盖格栅栏', [[1, 2, 1, 40]], h9(1, 2, 1, 0, 1, 0, 1.5, 3, 1.5), 97, 0, null,
      {x: 1, y: 2, z: 1, id: 97}],
    ['r16a 落点越界 y', [[1, 5, 1, 3]], h9(1, 5, 1, 0, 1, 0, 1.5, 6, 1.5), 83, 0, null, null],
    ['r16b 落点越界 x', [[0, 1, 1, 3]], h9(0, 1, 1, -1, 0, 0, 0, 1.3, 1.5), 83, 0, null, null],
  ];
  for (const [name, cells, hitRow, held, yaw, extra, want] of rows) {
    if (typeof s.ShapeCore.resolvePlace !== 'function') break;
    const get = mkGet(cells);
    const o = Object.assign({blocks, world}, extra || {});
    const r = s.ShapeCore.resolvePlace(hitRow, held, yaw, get, o);
    const flat = r ? JSON.parse(JSON.stringify(r)) : null;
    if (JSON.stringify(flat) !== JSON.stringify(want)) {
      bad.push(name + ' 得 ' + JSON.stringify(flat) + ' want ' + JSON.stringify(want));
    }
  }
  assert.strictEqual(bad.length, 0, 'resolvePlace 规则表违例(红: 现码无此函数): ' +
      bad.join('; ') + ' 实 ' + bad.length);
});
