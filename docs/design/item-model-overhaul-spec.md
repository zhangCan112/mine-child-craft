# 道具建模体检+优化 · 设计定稿（item-model-overhaul 专项）

- 日期：2026-11-30 · 分支：`item-model-overhaul`（worktree E:\my-craft-demo-wt-item-model，**不 merge 回 main**）
- 上游：摸底报告 `item-model-overhaul-notes.md`（P1~P5 诊断）· 正典口径 `docs/mc-held-item-render-research.md`
- 施工方：asset-artist（design-lead 线内派单，本 spec 为唯一施工依据）
- 收工门禁：`npm test` + `npm run lint` 全过；回执落 `item-model-overhaul-notes.md` §5

---

## 0. 定稿结论（一页读完）

| 问题 | 定稿方案 | 票 |
| --- | --- | --- |
| P1 · 薄片兜底 ~50 件单色/灰板 | `mkPlateDef` 升级为 **art 贴图挤出薄片**（= 盔甲薄片同款管线，ITEM_PIX 已全覆盖，零新贴图）；握持改盔甲薄片同档 | IMT-01 |
| P3 · sapling/三花/campfire/glass_pane 手持=立方本体 | **thin/pane 路由**：非 wall 非 bed 的 thin/pane 方块物品落薄片档（正典 item/generated 平面薄片） | IMT-02 |
| P3 · blaze_rod 落灰板 | `ROD_IDS` 入棒档 + 棒色表（烈焰橙） | IMT-03 |
| P3 · lantern 薄片凑合 | `mkLanternDef` 专形小装配（金属框+暖芯） | IMT-04 |
| P2 · 方块兜底纯色砖 vs 世界贴图割裂 | `mount()` 增 **atlas 贴图通道**（共享图集 CanvasTexture + BoxGeometry 逐面 UV 重映射）；`mkBlockDef` 接线分面格号；glass 半透明；TNT art 立方；床垫贴图化 | IMT-05 / 06 |
| P3 · door/nether_portal/bag_upgrade | **随 IMT-01 自动覆盖**（ITEM_PIX 已有 DOOR/PORTAL/BAGUP 字符画，薄片化即正典 item/generated），不开专形票 | — |
| P4 · 穿戴（相对健康） | 抽查清单，不重构 | §6 |
| P5 · 图标（健康） | 抽查清单，不改码 | §7 |

与摸底报告的一处分歧裁决（design-lead 拍板，审计评论）：P3 摸底建议 sapling/花手持走「交叉双平面」；
本定稿改走**正典薄片**——MC 口径（调研 Q2）手持态一切非方块物品 = 图标挤出薄片（item/generated），
十字面片是世界内方块模型的语言。薄片路线零新几何、零新贴图、与全部手持薄片同族；
交叉双平面降级为「验收观感不达时的可选强化」，届时再开票。

---

## 1. 总原则（四路径口径）

1. **图标**：`js/icons.js` ITEM_PIX ≈134 键已全覆盖 ITEMS 且有测试门禁——四条路径中唯一不动代码的路径。
   所有 P1/P3 票的手持贴图**直接复用图标字符画**（同 art 键同 map），图标↔手持观感天然一致。
2. **第一人称手持**：fp 两族常量（FP_BLOCK / FP_HANDHELD / FP_SWORD）**一律不动**（avatar.js / hand-view.js
   原则上不动；两族姿态已成熟）。薄片/方块各自的族归属不变。
3. **第三人称手持**：与第一人称共用 def（grip/swing 在 def 数据里）——改 def 即两视角同时生效，
   无第三人称独开票。grip 改档只发生在 IMT-01（薄片档对齐盔甲薄片）。
4. **穿戴**：armor-overlay / paper-doll 不重构，只抽查（§6）。滑翔翼（armor slot glider）现走
   mkArmorDef 金阶薄片已达标，不在票面。
5. **正典锚点**：方块=缩小方块本体带真实六面贴图（Q1）；非方块=图标挤出薄片（Q2）；
   火把=专用细棒小盒（已达标，不动）；空槽=空手（已达标，不动）。

**红线（施工中逐条自检，违反=返工）**：
- `held-item.js` 顶层零表依赖：BLOCKS/ITEMS/TextureAtlas/ITEM_PIX 只准调用期触碰（defFor/mount/工厂内）。
- `mkArtMats` 相框锁（edge.visible=false）与 `side=FrontSide` **一个字不动**；其现有分支不重构。
- 双色板纪律：ARMOR_TIER_COLORS（穿戴层）与图标色板（PIX_TIER）不得混用（两处测试互钉）。
- 改任何测试断言必须连同口径注记一起改；不得迁就实现删断言。
- 一文件一模块 / 注释中文 / 模块头 ==== 五要素。
- Node 单测环境无 TextureAtlas/document/THREE：**所有新路径必须有守卫回落**，
  回落行为 = 存量行为（这是存量断言零改动的根基）。boot.test.js 是全放行 Proxy 桩：
  新代码守卫要用 `typeof x.count === 'number'` 这类可判假的条件，不得只判存在性。

---

## 2. P1 票（薄片兜底 art 化）

施工清单（defFor('id') 现落 mkPlateDef 的 50 件；bow_item 实走 defs 不在列；
blaze_rod 由 IMT-03 转棒档后余 49 件）：
coal, charcoal, iron_ore, iron_ingot, iron_nugget, gold_ore, gold_ingot, diamond, ancient_debris,
netherite_scrap, netherite_ingot, rotten_flesh, bone, gunpowder, string, slimeball, ender_pearl,
nether_star, phantom_membrane, spider_eye, magma_cream, gold_nugget, shulker_shell,
prismarine_shard, prismarine_crystals, copper_ingot, ghast_tear, wheat, wheat_seeds, bone_meal,
clay_ball, brick, apple, bread, golden_apple, raw_beef, cooked_beef, raw_porkchop, cooked_porkchop,
raw_chicken, cooked_chicken, raw_mutton, cooked_mutton, leather, feather, door, nether_portal,
bag_upgrade, snowball（+ IMT-03 前的 blaze_rod）。

### IMT-01 · mkPlateDef art 薄片化（P1 主票）

文件：`js/held-item.js` 仅 mkPlateDef（+PLATE_COLORS 扩表）。

规格：
```js
function mkPlateDef(id) {
  const it = ITEMS[id];
  if (!it) return null;
  return {
    label: it.name,
    /* MC 口径: 非方块物品 = 16×16 图标挤出薄片(item/generated)——与 mkArmorDef 同构,
       art 键=物品 id(ITEM_PIX 全覆盖, icons-item.test 门禁); color 仅 Node/无画布回落观感 */
    parts: [{w: 0.62, h: 0.62, d: 0.05, color: PLATE_COLORS[id] || 0x9aa0a8, art: id, pos: [0, 0.14, 0]}],
    grip: {pos: [0, -0.50, -0.10], rot: [-0.71, 0, 0]}, /* 盔甲薄片同档(拿起展示观感) */
    fp: fpOf(FP_HANDHELD),
    swing: {dur: 0.24, amp: 1.1, curlZ: 0},
    sway: {idle: 0.03},
  };
}
```
- 薄片尺寸 0.62×0.62×0.05 与 mkArmorDef 逐字同构（坐姿已验证的展示观感）；旧 0.30 单色板退役。
- grip 从 `[-1.13,0,0]` 前伸档改 `[-0.71,0,0]` 前倾档（= TOOL_GRIPS/盔甲档）：薄片现在是「一张画」，
  展示面朝外比朝下插更可读；fp 族不变所以第一人称观感不动。
- **PLATE_COLORS 扩表**：上列 49 件逐键补齐（值取 `icons.js` 该键 `ITEM_PIX[id].map` 主色折 24bit，
  例：golden_apple `#f0c53a` → 0xf0c53a）。注释注明两用途：①Node/无画布回落观感 ②挤出侧面色
  （侧面 invisible，仅回落路径可见）。存量 20 键不动；`shears` 键留存无害（defFor 先命中 defs）。
- 验收：
  - 测试：`held-item.test.js` 存量断言 `defFor 薄片`（单部件/薄片比 d<w*0.5/label）**零改动照过**；
    新增断言——`defFor('golden_apple').parts[0].art === 'golden_apple'` 且 `w === 0.62`；
    PLATE_COLORS 覆盖断言（上列 49 件逐键 `PLATE_COLORS[id] !== undefined`）。
  - 探针（node -e 同 held-item.test 装载法）：抽查 golden_apple / cooked_beef / nether_star /
    ender_pearl 的 parts[0] 形状字段打印回执。
  - 截图：`node server.js` → 背包塞 golden_apple+生熟肉+烈焰棒 → 快捷栏选中 → fp/第三人称各一张：
    **图形与快捷栏图标一致、非灰板**。

### IMT-02 · thin/pane 路由（植物/薄板不再拿立方）

文件：`js/held-item.js` 仅 defFor 链。受益 6 件：sapling, orchid, flower_y, flower_w, campfire, glass_pane。

规格（defFor 的 it.block 分支改）：
```js
if (it.block != null) {
  const b = BLOCKS[it.block];
  /* thin/pane(非 wall 非 bed) = 世界内十字面片/薄板语言, 手持按正典落 item/generated 薄片
     (设计定稿 §0 裁决: 不做交叉双平面); wall(火把) 先命中 mkTorchDef, bed 走床形装配 */
  def = mkTorchDef(it.block) ||
        (b && (b.thin || b.pane) && !b.bed ? null : mkBlockDef(it.block));
}
```
后续 `if (!def)` 再走 ROD/armor/plate 链（现链是顺序赋值，改成薄板路线时保持
rod → armor → lantern(见 IMT-04) → plate 的顺序与「惰性首做驻 defs」盔甲语义不变）。
数字方块 id 路径（建造调色板 `typeof id === 'number'`）**不动**（调色板无 thin 块）。

- 验收：
  - 测试：新增断言——`defFor('sapling').parts[0].art === 'sapling'`（薄片）；
    `defFor('torch')` 现状细棒断言照旧零改动；`defFor('bed')` 仍床形装配（parts.length 不变）。
  - 截图：手持树苗/兰花/蒲公英 = 苗/花图薄片；手持篝火 = 篝火图标薄片；手持玻璃板 = 板框薄片。

### IMT-03 · 烈焰棒入棒档

文件：`js/held-item.js` ROD_IDS/mkRodDef。
```js
const ROD_IDS = ['stick', 'blaze_rod'];
const ROD_COLORS = {stick: 0x8a5a2b, blaze_rod: 0xf5b32a}; /* 烈焰橙=ITEM_PIX.blaze_rod map 主色 */
/* mkRodDef: color: ROD_COLORS[id] || 0x8a5a2b */
```
- 形状/握持/grip 完全沿用木柄件（vanilla 烈焰棒 handheld 同口径），只换色。
- 验收：测试——`defFor('blaze_rod').parts[0].h > w*4`（细长棒）+ 色锚 0xf5b32a；
  截图——手持橙色棒。

### IMT-04 · 灯笼专形（手持光源件值得立体）

文件：`js/held-item.js` 新增 mkLanternDef + defFor 链 plate 兜底前插 `if (id === 'lantern')`。
（就一件，不造表；灯笼光效政策在模式层 uGlowPos，观感票只管造型。）

规格（件表尺寸以握点为原点、-Z 前；总高 ~0.45 格，比 0.38 方块略高显瘦）：
```js
parts: [
  {w: 0.05, h: 0.07, d: 0.05, color: 0x3d434c, pos: [0, 0.42, 0]},  // 吊环(挂钩)
  {w: 0.17, h: 0.05, d: 0.17, color: 0x4a5058, pos: [0, 0.35, 0]},  // 顶盖
  {w: 0.13, h: 0.17, d: 0.13, color: 0xffd24a, pos: [0, 0.22, 0]},  // 暖芯(发光体观感)
  {w: 0.17, h: 0.05, d: 0.17, color: 0x4a5058, pos: [0, 0.10, 0]},  // 底座
  {w: 0.15, h: 0.05, d: 0.15, color: 0x3d434c, pos: [0, 0.045, 0]}, // 底脚
]
grip: {pos: [0, -0.50, -0.10], rot: [-0.71, 0, 0]}  /* 提灯笼=棒档握 */
fp: fpOf(FP_HANDHELD), swing: {dur: 0.24, amp: 1.1, curlZ: 0}, sway: {idle: 0.03}
```
金属灰/暖黄取 `ITEM_PIX.lantern` map（h/K/k/暖芯色）同源。可在暖芯与金属件之间加
4 根立柱（w:0.03）补「笼」意，件数 ≤8 自酌；**暖芯必须在金属框之间可见**。
- 验收：测试——`defFor('lantern')` parts.length ≥ 4、含 0xffd24a 芯件、总高 > 0.4；
  截图——手持灯笼 fp/第三人称各一张，暖芯可见。

---

## 3. P2 票（方块兜底贴图化）

方块路径 24 件处置表（世界观感为准绳：世界有贴图的手里也要有）：

| 组 | 物品 | 处置 |
| --- | --- | --- |
| atlas 覆盖（19） | log, planks, wool, dirt, sand, cobble, stone, mossy_cobble, leaves, craft_table, furnace, chest, snow, ice, cactus, sandstone, iron_block, pumpkin, carved_pumpkin | 六面吃图集贴图（分面格号照 layout） |
| 半透明特例（1） | glass | 透渲半透明色盒（世界 glass 纯色透渲同观感，无贴图） |
| 专形特例（1） | tnt | art 立方（六面同贴 ITEM_PIX.tnt 侧图；顶面无引信为已知取舍） |
| 专形保留（1） | bed | 床形装配保留；床垫部件贴图化（撤白枕盒防双枕） |
| 图集未收录（2） | bricks, stone_bricks | 维持纯色盒——世界内它们也是 faceColor 纯色，**一致不算割裂** |

### IMT-05 · 手持图集贴图管线（P2 主票，held-item.js）

新增三件（模块内，全调用期守卫）：

1. **惰性共享图集纹理** `heldAtlasTex()`：
   - 守卫：`typeof TextureAtlas !== 'undefined' && typeof document !== 'undefined' &&
     typeof THREE !== 'undefined'` + **try/catch**（boot Proxy 桩 makeCanvas 可能半途假成功，
     catch 后缓存 null）；
   - `new THREE.CanvasTexture(TextureAtlas.makeCanvas(document))`，magFilter/minFilter =
     NearestFilter、generateMipmaps=false（与 world.js makeAtlasTexture 同口径——禁 mip 防透明边）；
   - 模块级缓存，含 **null 回落缓存**（armor-overlay ARMOR_TEX_CACHE 同纪律）。
2. **part 新字段 `atlas`**：`{top, side, bottom}` 三键齐全的格号（mkBlockDef 折算时补齐：
   缺 bottom 用 top、缺 top 用 side、缺 side 用 top——镜像 mesh-core atlasTileOf 的分面语义）。
3. **UV 重映射纯函数**（供单测直调，mkToolDef 出口同款纪律）：
   `remapBoxUV(uvAttr, rects)`——uvAttr 为 count===24 的 uv attribute（BoxGeometry 默认段数，
   面序 [+x,-x,+y,-y,+z,-z] 每面 4 顶点），rects = {top, side, bottom} 各 `[u0,v0,u1,v1]`
   （取自 `TextureAtlas.tileUV(idx)`）；面向折算：面 2(+y)=top、面 3(−y)=bottom、其余=side；
   映射 `u' = u0 + u*(u1-u0), v' = v0 + v*(v1-v0)`。守卫 `uvAttr.count === 24` 不满足直接返回
   （桩环境天然跳过）。
   **已实锤验证（design-lead 2026-11-30，Node require lib/three.min.js 直测）**：r128
   `new THREE.BoxGeometry(1,1,1)` → uv.count=24/itemSize=2，面序恰为 [+x,-x,+y,-y,+z,-z]，
   每面 4 顶点 uv 四角 = (0,1)(1,1)(0,0)(1,0)，normal 逐面对应 ±轴——上式与守卫成立，照抄即可。
   侧面（±x/±z）v 轴对应世界 Y（贴图直立不倒）；顶/底面 v 轴对应 ±Z（顶面贴图朝向随
   BoxGeometry 默认，观感验收以 IMT-07 截图为准，方向性 tile 如刻脸在侧面天然直立）。

mount() 装配分支改为（在 mkArtMats 之前判）：
```js
if (p.atlas) {
  const tex = heldAtlasTex();
  if (tex) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d),
        new THREE.MeshLambertMaterial({map: tex, alphaTest: 0.5, side: THREE.FrontSide}));
    const uvA = m.geometry.attributes.uv;
    if (uvA && uvA.count === 24) remapBoxUV(uvA, {
      top: TextureAtlas.tileUV(p.atlas.top),
      side: TextureAtlas.tileUV(p.atlas.side),
      bottom: TextureAtlas.tileUV(p.atlas.bottom),
    });
    /* position 设置后 add, 走既有收尾 */
  } /* tex null → 落 p.color 纯色材质(存量路径) */
}
else if (p.translucent) { /* 见 IMT-06: 玻璃半透明 */ }
else if (p.art6) { /* 见 IMT-06: 六面同图立方 */ }
else HeldItems.mkArtMats(p) || 纯色  /* 存量 art 薄片/纯色, 一字不动 */
```
- **贴图生命周期**：atlas 纹理模块级共享，swap() 的材质 dispose 不触贴图（r128 语义）——
  注释注明「共享贴图不随 swap 释放」。alphaTest 0.5 承接树叶孔洞/镂空格。
- 红线自检：mkArtMats 分支零改动；atlas 材质恒 FrontSide（手持方块永不包围相机，
  无 DoubleSide 需求——与相框锁是两回事，但同样写进注释）。
- 验收（测试）：held-item.test.js 加「TextureAtlas 同境」装载器
  （config + texture-atlas + items-core + held-item 顺序 vm 同载——TextureAtlas 零 DOM 零 THREE 可载）：
  - `defFor('planks')` 单部件带 `atlas`，值与 `TextureAtlas.layout.tiles[6]` 一致；
  - `defFor('log')` atlas = {top: T_LOG_TOP, side: T_LOG_SIDE, bottom: T_LOG_TOP}；
  - `remapBoxUV` 直测：构造 {count:24, 数组+setXY 记账桩} 断言 4 顶点映射进 tileUV 矩形、
    count≠24 时原样不动。

### IMT-06 · 方块 def 贴图接线（P2 配套，mkBlockDef）

`mkBlockDef` 开头折算：
```js
const ae = (typeof TextureAtlas !== 'undefined') ? TextureAtlas.layout.tiles[blockId] : undefined;
```
- **ae 存在且非 bed**：单部件 `{w:0.38, h:0.38, d:0.38, color: heldHex(b.side||b.all), pos:[0,0,0],
  atlas: {top, side, bottom 折算}}`；b.side 分面装配（三件端面盖）**只在 ae 不存在时走**（Node 回落
  = 存量行为，held-item.test.js 方块两断言零改动照过）。grip/fp/swing/sway 不变。
- **bed**：床形装配保留；床垫部件加 `atlas: {top: T_BED_TOP, side: T_BED_SIDE, bottom: T_BED_SIDE}`
  （从 layout.tiles[53] 折算，不硬编码格号），**撤白枕盒**（枕已画进 T_BED_TOP 顶图，双枕重复）；
  床头/床脚板木色件保留。
- **glass（18）/水（24，调色板）**：部件加 `translucent: true`；mount 分支 →
  `MeshLambertMaterial({color, transparent: true, opacity: 0.32, depthWrite: false, side: FrontSide})`
  （world glassMat 观感折算；手持无内侧视，FrontSide 防排序毛刺）。
- **tnt（20）**：部件加 `art6: 'tnt'`；mount 分支 → 单材质
  `MeshLambertMaterial({map: artTex('tnt'), alphaTest: 0.5, side: FrontSide})`（六面同图立方，
  artTex = mkArtMats 同款 16×16 字符画 CanvasTexture，NearestFilter）。已知取舍注进注释：
  顶/底面同侧图（正典顶面是引信图），六岁观感 TNT 字带可读优先。
- **bricks/stone_bricks/石英等图集未收录**：原路纯色盒零改动。
- 验收：
  - 测试：Node 存量断言零改动（无 TextureAtlas 回落）；TextureAtlas 同境新增——
    `defFor('chest')` atlas 折算三键 = layout.tiles[51] 分面；`defFor(18)` 部件带 translucent、
    无 atlas；`defFor('tnt')` 部件带 art6='tnt'。
  - 截图走查（IMT-07 清单执行）：手持原木（顶年轮+侧树皮）/木板（板缝）/箱子（金扣）/
    工作台（灶面）/南瓜（棱瓣+茎顶）/雕刻南瓜（侧刻脸）/铁块（金属框）/羊毛（绒毛）/
    玻璃（半透明）/TNT（TNT 字带）——与世界内同方块观感一致即达标。

### IMT-07 · 四视角走查清单（验收票，不写码）

对 P1/P2/P3 全部涉及物品执行下表走查（`node server.js` → 手动切物品截图），
结果逐格回执到 notes §5（达标 ✓ / 不达 ✗+复开票）：

| 物品组 | 图标 | fp 手持 | tp 手持 | 穿戴 |
| --- | --- | --- | --- | --- |
| 薄片 49 件抽 8（golden_apple/熟牛排/nether_star/ender_pearl/door/nether_portal/bag_upgrade/snowball） | 与手持同图 | 薄片族姿态+图形可读 | 展示面朝外 | N/A |
| 植物 4+campfire+glass_pane | 同图 | 薄片（非立方） | 薄片 | N/A |
| stick/blaze_rod | 同图 | 棒档 | 棒档 | N/A |
| lantern | 同图 | 专形+暖芯 | 专形 | N/A |
| atlas 方块抽 8（log/planks/chest/craft_table/pumpkin/carved_pumpkin/iron_block/wool） | N/A（图标另有方块图） | 贴图立方 | 贴图立方 | N/A |
| glass/tnt/bed/bricks/stone_bricks | — | 半透明/art 立方/床形/纯色 | 同左 | N/A |
| 盔甲 24 抽 4（回归不回退） | 同图 | 薄片 | 薄片 | overlay 已达标 |

走查同时核对： 相框观感不回潮（薄片斜视无亮色边框）； 剑/弓/剪刀/工具/火把
五条已达标路径回归不动。

---

## 4. P3 特例索引（票面归属）

| 特例 | 归属票 |
| --- | --- |
| sapling / orchid / flower_y / flower_w | IMT-02 |
| blaze_rod | IMT-03 |
| lantern | IMT-04 |
| door / nether_portal / bag_upgrade | IMT-01（薄片化自动覆盖，不开专形） |
| campfire / glass_pane | IMT-02 |
| tnt / bed / glass | IMT-06 |

## 5. 测试面影响预告（改动票对号入座）

| 测试文件 | 影响 |
| --- | --- |
| test/held-item.test.js | 存量断言**零改动照过**（Node 无 TextureAtlas/document → 全回落存量行为）；
  新增：薄片 art 断言、PLATE_COLORS 覆盖、blaze_rod 棒档、lantern 专形、
  TextureAtlas 同境装载器的 atlas/translucent/art6 断言、remapBoxUV 直测。
  唯一必改的**口径注记**：`defFor 薄片: apple/coal/iron_ingot → 单色薄板` 标题与注记
  更新为「浏览器=art 薄片（item/generated 正典），Node 回落单色薄片」（断言本体不变） |
| test/boot.test.js | 全链冒烟自动覆盖新分支（Proxy 桩 + count 守卫跳过），预期零改动 |
| test/icons-item.test.js / drops.test.js / armor-overlay 系 | 零改动（工具/盔甲/图标路径未触碰） |
| test/conventions.test.js（规范门禁） | 新增代码守中文注释/==== 五要素/一文件一模块，零豁免 |

## 6. P4 · 穿戴抽查清单（不重构，走查回执）

- ①翼显隐一致性：第三人称穿戴 glider 翼骨显示 vs 纸娃娃无翼常置（paper-doll paint 刻意不消费
  worn.glider——设计如此，装备信号由第五槽图标承载）；截图确认观感仍成立。
- ②头盔面具前脸（alphaTest 抠窗露五官）在纸娃娃 140×176 定格下可读性；六 tier 各一图。
- ③六材质 tier 贴图互异度（皮革缝线/锁链网纹/铁金板缝铆钉/钻晶纹/下界火山纹）一眼可辨。
- ④盔甲手持薄片抽 4 件（iron 全套+1 金件）fp/tp 观感复核（IMT-01 改动不波及，纯回归）。

## 7. P5 · 图标抽查清单（不改码，走查回执）

- 新件风格一致度：iron_block/pumpkin/carved_pumpkin/campfire 图标 vs 存量图（同描边语言/同色板纪律）。
- iconOfGray 缺格灰化观感（抽 5 件灰化态）。
- 六岁可读性抽 10 件（豆知识：图标路径有 icons-item.test 全量对齐门禁，本清单只管「像不像」）。

## 8. 派单批次与顺序（asset-artist 线内施工）

1. **批次一（P1）**：IMT-01 → IMT-02 → IMT-03 → IMT-04（同一会话串行，同文件顺序施工）；
   每票自测 `node --test test/held-item.test.js`；批次收口 `npm test` + `npm run lint` + IMT-07 走查表
   P1 行 → 回执 notes §5。
2. **批次二（P2）**：IMT-05 → IMT-06（同会话续派）；收口同上 + IMT-07 走查表 P2 行 → 回执。
3. **批次三（验收）**：IMT-07 全表走查 + P4/P5 抽查清单执行 → 回执；design-lead 把关后收工门禁。

## 9. 后续合入建议（收工时回填 notes）

全部票落地且门禁全过后：本分支整体自评（四路径观感 + 测试面零回归），由用户事后验收
决定是否 merge 回 main；预期无 schema/存档兼容影响（def 为纯观感数据，存档不存 def）。
