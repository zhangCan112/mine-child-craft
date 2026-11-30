# 道具建模体检与优化 · 摸底报告（开工纪要）

- 日期：2026-11-30 14:00 · 分支：`item-model-overhaul`（自 origin/main `080b9d6` 切出）
- PO 指令：设计团队重新检查并优化现有道具建模——物品栏图标 / 第一人称手持 / 第三人称手持 / 穿戴外观
  四条呈现路径，道具长相必须符合其身份；现状部分道具手持就是"一块砖"。全程自主，**做完不合并回 main**，
  成果留本 worktree 供用户事后验收。收工门禁：`npm test` + `npm run lint` 全过。
- 值守纪律：quota-reset-wake 锚点本日 14:00 起由开工会话接管（探针 200→relay design-sync 叫醒全队并重排下一班；
  429→+10 分钟重试锚点）。派令 handoff 后锚点随实际在工会话走，值守不落空。

## 一、四条呈现路径现状地图（模块与数据流）

| 路径 | 模块 | 现状 |
| --- | --- | --- |
| 物品栏图标 | `js/icons.js`（ITEM_PIX ≈134 键全量对齐 ITEMS）→ `iconOf` 统一出口 | **基本健康**（T8 收口）：快捷栏槽/掉落物 Sprite/配方书卡片/装备条全走 dataURL 像素图，emoji 仅兜底 |
| 第一人称手持 | `js/held-item.js`（HeldItems 注册表+fp 两族常量）+ `js/hand-view.js`（独立小场景+相机通道） | 体系成熟（MC 正典折算），**问题在喂进来的 def 观感**（见二） |
| 第三人称手持 | `js/avatar.js` `setItem`→同经 `HeldItems.defFor`→`mount/swap` | 与第一人称共用 def 与换装生命周期，同上 |
| 穿戴外观 | `js/equipment-core.js`（五槽纯数据权威）+ `js/armor-overlay.js`（骨挂 overlay 几何唯一权威）+ `js/paper-doll.js`（背包面板 3D 定格预览，共享同源） | **相对健康**（2026-11-05 三修：面具前脸/双色描边+程序像素贴图 per tier）；检查点见 P4 |

掉落物地面观感：`js/drops.js` 全走 `iconOf` 图标 Sprite——健康，不在问题域。

## 二、问题诊断（按严重度排序）

### P1 · 薄片兜底路径 ≈50 件物品"一块板"，其中 ~30 件纯灰板（最重）
- `HeldItems.defFor` 兜底链末端：非方块非工具非盔甲的注册物品全部落 `mkPlateDef`
  = **0.30×0.30×0.06 单色薄板**；`PLATE_COLORS` 仅登记 20 键，未登记回落中性灰 `0x9aa0a8`。
- 灰板名单（抽查）：golden_apple、八种生熟肉（raw/cooked_beef/porkchop/chicken/mutton）、leather、feather、
  ender_pearl、nether_star、phantom_membrane、spider_eye、magma_cream、gold_nugget、shulker_shell、
  prismarine_shard/crystals、copper_ingot、ghast_tear、snowball、ancient_debris、netherite_scrap/ingot、
  iron_nugget、blaze_rod……（以 ITEMS 全表对 PLATE_COLORS 求差为准）
- **关键事实：升级材料已齐**——`ITEM_PIX` 像素字符画已全覆盖这些物品 id（icons-item.test.js 断言与
  ITEMS 全量对齐），`mkArtMats` 贴图管线现成（sword/bow_item/shears/盔甲 24 键在用，正面贴图+alphaTest
  裁透明角+相框回归锁）。MC 正典口径（docs/mc-held-item-render-research.md）：非方块物品=16×16 贴图
  挤出薄片（item/generated）——**把 mkPlateDef 从单色板升级为 art 贴图薄片即正典做法**，fp 姿态沿用
  FP_HANDHELD 族不动。

### P2 · 方块兜底路径 ≈25 件物品+建造调色板"一块砖"（纯色 vs 贴图不一致）
- `mkBlockDef` = `heldHex(BLOCKS.rgb)` 纯色小立方（0.38 边，top/side 异色加端面盖）。
- 但世界内方块走 `TextureAtlas` 贴图（`js/texture-atlas.js`，layout{cols,rows,tiles}/tileUV，
  经 `opts.atlas` 注入 MeshCore；掉落物实体/箱子/TNT 面已有注入先例）——**地上有颗粒贴图、
  手里是光滑纯色砖**，观感割裂正是 PO 说的"一块砖"。
- 方向：手持方块贴图化（六面吃 atlas，同一数据源）；方块 id↔tile 映射施工时在
  texture-atlas.js layout 与 voxel/mesh-core 消费侧钉死。半透明特例（glass/ice）世界内是
  透明材质，手持也应透明或至少不作实心色块。

### P3 · 观感错配特例（逐件钉）
- `sapling` + 三种花（orchid/flower_y/flower_w）：手持=立方块本体；MC 正典=交叉双平面 sprite
  （alphaTest，与火把墙块同族语言）。
- `blaze_rod`：棒状材料但 `ROD_IDS` 只登记 `stick` → 落灰板；应入棒状档。
- `door` / `nether_portal` / `bag_upgrade`：无 block 无专形 → 薄片凑合；至少走 art 贴图薄片
  （P1 覆盖），是否给专形由设计侧裁量。
- `lantern`（可耗损手持光源）：现落薄片档；灯笼是"手持才亮"的功能件，观感值得专形（金框+光孔）。

### P4 · 穿戴路径检查点（相对健康，重点抽查而非重构）
- 盔甲手持薄片（mkArmorDef，art 24 键）已达标。
- 检查点①：翼（glider 第五槽）第三人称显隐与纸娃娃"无翼常置"的观感一致性（paper-doll paint
  刻意不消费 worn.glider——设计如此，复核观感是否仍成立）。
- 检查点②：头盔面具前脸（alphaTest 抠窗露五官）在纸娃娃 140×176 定格下的可读性。
- 检查点③：六材质 tier 贴图观感互异度（皮革/锁链/铁/金/钻石/下界合金一眼可辨）。

### P5 · 物品栏图标抽查（健康，抽查即可）
- ITEM_PIX ≈134 键与 ITEMS 全量对齐有测试守门；抽查方向：16×16 字符画与道具身份的相符度
  （六岁可读性）、iconOfGray 缺格灰化观感、新加入物品（怪物合成件 iron_block/pumpkin/carved_pumpkin、
  篝火）与存量图的风格一致度。

## 三、施工约束（红线，违反=返工）

1. **加载序纪律**：held-item.js 顶层零表依赖（index.html 中先于 items-core 加载）；defFor/mount
   调用期才读 BLOCKS/ITEMS/ITEM_PIX——薄片/方块贴图化必须走调用期路径，不得顶层触表。
2. **相框回归锁**：mkArtMats 侧壁 edge.visible=false 不得打开（2026-11-06「拿着相框」用户反馈的修复）；
   材质 side=FrontSide 不得改 DoubleSide（镜像武器破相根因）。
3. **双色板纪律**：ARMOR_TIER_COLORS（穿戴层）与图标色板是两套独立调色，勿混（两处测试互钉）。
4. **测试面**：held-item.test.js（fp 形状/工厂断言）、icons-item.test.js（ITEM_PIX↔ITEMS 全量对齐）、
   drops.test.js（工具观感豁免集）、armor-overlay/avatar/paper-doll.test.js——观感升级会触碰断言，
   改断言须连同口径注记一起改，不得迁就实现删断言。
5. worktree 纪律：绝不 junction 主仓库 node_modules（已独立 npm install --ignore-scripts --strict-ssl=false）；
   图谱已全量建（repo_root=本 worktree）；收尾不 merge 回 main。

## 四、设计权威文档（施工前必读）

- docs/mc-held-item-render-research.md —— 手持渲染正典口径（方块=本体缩小/非方块=贴图挤出薄片）
- docs/first-person-hand-design.md —— fp 姿态两族 D3/D6 口径
- docs/mc-first-person-hand-research.md · docs/mc-sword-model-research.md —— 第一人称/剑模型取证
- docs/equipment-design.md §9.3/§9.4 —— 纸娃娃/overlay 设计权威
- docs/pixel-pipeline-design.md —— 像素管线
- docs/held-sprite-tuning-playbook.md —— 手持观感调参 playbook（历史调参回合沉淀）
- GLOSSARY.md —— 手持物注册表/第一人称手持视图/穿戴层几何/纸娃娃预览/像素图标工坊等词条

## 五、派令与值守去向（回执区，随进度回填）

- [x] 摸底报告（本文件）· 2026-11-30 14:xx · 开工会话（scrum-master）
- [x] 派令 design-lead · 2026-11-30 · 设计线会话 `ses_dd4edc93cffeFukS3zAcqKoEzq`（接令即开工：先出 spec，后线内派 asset-artist 落地；已令其 relay design-sync 同名群入群）
- [x] design-lead：道具建模体检+优化 spec · 2026-11-30 —— 定稿
  `docs/design/item-model-overhaul-spec.md`（IMT-01~07 七票：P1=IMT-01~04 薄片 art 化/thin 路由/
  烈焰棒棒档/灯笼专形；P2=IMT-05~06 图集管线+方块接线、IMT-07 四视角走查表；P4/P5=抽查清单 §6/§7。
  与本报告的一处分歧裁决留痕：P3 植物手持改走正典 item/generated 薄片，不采「交叉双平面」）
- [x] asset-artist：素材落地 · 2026-11-30 —— 三批次全闭（design-lead 逐批把关：diff 对 spec+门禁复跑）
  批次一 IMT-01~04（9343bbc/4b14fcf/2182657/4a0d66d/734f0d6）· 批次二 IMT-05~06（2448354/7f97bd8/
  8f2004e）· 批次三 IMT-07 走查 Node 档（47f5ea7/7fc3749）；回执见下方三分区块
- [x] npm test + npm run lint 门禁 · 2026-11-30 —— 终跑（design-lead 复核）：**2619 tests / 2618 pass /
  0 fail / 1 skipped + lint 零错误**（开工基线 2602/2601/0/1 → 净增 17 断言零回归）
- [x] 阶段收工回执 · 2026-11-30 —— 见下方「收工总结」

**quota 值守去向**：quota-reset-wake 锚点（aut_22b126396001eQ6KJkynWLVOZL）已随派令改挂设计线会话
`ses_dd4edc93cffeFukS3zAcqKoEzq` 名下（下一班 2026-11-30 15:06，探针 200→relay design-sync 叫醒全队+重排
下一班；429→+10 分钟重试锚点）。值守链：开工会话 14:00 接班 → 14:15 随 handoff 改挂设计线会话——
谁在工谁值守，不落空。

### 批次一（P1 · IMT-01~04）· 2026-11-30 · asset-artist（item-model-overhaul 分支，提交 9343bbc/4b14fcf/2182657/4a0d66d/734f0d6，未 push 未 merge）

- **IMT-01**（9343bbc）· `js/held-item.js` `mkPlateDef`+`PLATE_COLORS`——薄片 art 化：部件改
  0.62×0.62×0.05+`art:id`+pos[0,0.14,0]（与 mkArmorDef 盔甲薄片逐字同构，item/generated 正典）；
  grip 由旧前伸档 [-1.13,0,0] 改前倾展示档 [-0.71,0,0]（fp 族不动）；PLATE_COLORS 扩 30 键
  （49 件兜底清单全覆盖，值=ITEM_PIX[id].map 主色折 24bit，存量 20 键不动）。测试：'defFor 薄片'
  口径注记更新（断言本体零改动）+新增「IMT-01 薄片 art 化」（golden_apple art/尺寸/grip 断言）、
  「IMT-01 PLATE_COLORS 覆盖」（49 键逐键+0xf0c53a spec 例锚）。
- **IMT-02**（4b14fcf）· `js/held-item.js` `HeldItems.defFor`——it.block 分支加 thin/pane 路由：
  `mkTorchDef || ((b.thin||b.pane)&&!b.bed ? null : mkBlockDef)`，薄块路由 null 落薄片档
  （受益 6 件：sapling/orchid/flower_y/flower_w/campfire/glass_pane）；wall（火把）先命中、
  bed 走床形、数字方块 id 路径不动；后续链改 rod→armor（惰性首做驻 defs 语义不变）→plate
  守卫化。测试：+「IMT-02 thin/pane 路由」（受益 6 件 art 薄片+torch/bed/planks 回归锁）。
- **IMT-03**（2182657）· `js/held-item.js` `ROD_IDS`/`mkRodDef`——ROD_IDS 扩 'blaze_rod'、
  新增 ROD_COLORS 色表（blaze_rod=0xf5b32a=ITEM_PIX 主色，stick=0x8a5a2b），形状/握持/grip
  完全沿用木柄件只换色。测试：+「defFor 烈焰棒」（细长棒+色锚 0xf5b32a+棒档握）。
- **IMT-04**（4a0d66d）· `js/held-item.js` 新增 `mkLanternDef`+defFor 链 plate 兜底前专判+
  HeldItems 出口——五件小装配（吊环/顶盖/暖芯 0xffd24a/底座/底脚，金属灰取 ITEM_PIX.lantern
  K/h 色源，总高 0.435>0.4）。测试：+「defFor 灯笼」（件数≥4/含芯件/总高/暖芯在框之间可见/
  色源同源/棒档握/工厂直调同构/越界 null）。
- **测试证据**：held-item.test.js 单文件 41/41 绿（存量断言零改动照过）；全量 `npm test`
  **2607 tests / 2606 pass / 0 fail / 1 skipped**（存量基线 2602/2601/0/1 → 零回归+新增 5 断言）；
  `npm run lint`（ESLint+Stylelint+htmlhint）**零错误**（lint 收口提交 734f0d6）。
- **探针**（node -e 同 held-item.test 装载法，parts[0] 字段）：
  - golden_apple `{w:0.62,h:0.62,d:0.05,color:0xf0c53a,art:'golden_apple',pos:[0,0.14,0]}`
  - cooked_beef `{w:0.62,h:0.62,d:0.05,color:0xa8643c,art:'cooked_beef',pos:[0,0.14,0]}`
  - nether_star `{w:0.62,h:0.62,d:0.05,color:0xf8f4dc,art:'nether_star',pos:[0,0.14,0]}`
  - ender_pearl `{w:0.62,h:0.62,d:0.05,color:0x1fa89a,art:'ender_pearl',pos:[0,0.14,0]}`
- **遗留/裁量点**：
  1. 灯笼未加 4 根 w:0.03 立柱（5+4=9 件超 spec「件数 ≤8」上限，5 件基础装配暖芯已在
     金属框之间可见——spec 允许「自酌」，取保守档）。
  2. PLATE_COLORS 测试导出：loadHeld 的 __h 出口加 PLATE_COLORS（49 键直断言需要，非断言改动）。
  3. phantom_membrane 主色为 rgba(184,188,200,.30) 半透明串，取 RGB 分量 0xb8bcc8（表内注释注明）。
  4. spec §2 截图验收（fp/第三人称各一张）属浏览器走查，本批次为 Node 施工线未截——
     留 IMT-07 四视角走查票（批次三）统一执行，届时补 P1 行逐格回执。
  5. door/nether_portal/bag_upgrade/snowball 等其余 43 件薄片兜底件已随 IMT-01 自动覆盖
     （spec §0 预告），无专形票。
- **红线自检**：held-item.js 顶层零表依赖（全部改动在工厂/defFor 调用期）✓；mkArtMats
  相框锁与 FrontSide 一字未动 ✓；盔甲惰性首做驻 defs 语义不变 ✓；数字方块 id 路径未动 ✓；
  改动的唯一口径注记（'defFor 薄片' 标题）已随注记更新、断言本体零改动 ✓。

### 批次二（P2 · IMT-05~06）· 2026-11-30 · asset-artist（同分支续工，提交 2448354/7f97bd8/8f2004e，未 push 未 merge）

- **IMT-05**（2448354）· `js/held-item.js` 手持图集贴图管线三件——
  ①`heldAtlasTex()` 惰性共享图集纹理（CanvasTexture 吃 `TextureAtlas.makeCanvas`，
  NearestFilter×2+generateMipmaps=false 与 world.js makeAtlasTexture 同口径；模块级缓存含
  **null 回落缓存**+try/catch 兜 boot Proxy 桩半途假成功；注释注明**共享贴图不随 swap 释放**
  ——r128 材质 dispose 不触贴图）；②`remapBoxUV(uvAttr, rects)` 纯函数（count===24 守卫可判假、
  面 2(+y)=top/面 3(−y)=bottom/余四面=side、`u'=u0+u*(u1-u0)` 线性映射、rects 缺键整批不动防
  半映射；加 HeldItems 出口供单测直调）；③`mount()` 插 `p.atlas` 分支（判定先于 mkArtMats——
  **mkArtMats 函数本体与其调用表达式一字未动**，tex null 回落存量纯色；alphaTest 0.5 承接树叶
  孔洞、side 恒 FrontSide 注释写明与相框锁是两回事）。测试：+TextureAtlas 四件同境装载器
  `loadHeldWithAtlas()`（config→texture-atlas→items-core→held-item，固化 design-lead 验证）、
  remapBoxUV 直测（24 顶点逐面映射+四角相对位置保持）、守卫直测（count 20 与缺键整批不动）。
- **IMT-06**（7f97bd8）· `js/held-item.js` `mkBlockDef` 贴图接线——开头折算
  `ae = TextureAtlas.layout.tiles[blockId]`（调用期触碰，Node 无 TextureAtlas → ae undefined →
  全回落存量）；新增 `atlasFacesOf()` 折算（number 简写三面同格/分面缺 bottom 用 top、缺 top 用
  side、缺 side 用 top——镜像 mesh-core atlasTileOf 分面语义）；ae 存在 → 单部件 0.38 立方带
  atlas 三键（b.side 分面装配只在 ae 不存在时走）；glass 旗标（玻璃 18/水 24/传送门面）→
  translucent 半透盒无贴图（冰已摘 glass 旗标入集走 atlas，与世界一致）；tnt 旗标 → art6='tnt'
  art 立方（新 `artTex()` 缓存表，mkArtMats 同款画法但独立函数**不重构 mkArtMats**；注释注明
  顶面无引信为已知取舍）；bed 床垫部件从 tiles[53] 折算 atlas（不硬编码格号）+**撤白枕盒**
  （枕已画进 T_BED_TOP 顶图防双枕）4→3 件，床头/床脚板木色件保留。`mount()` 再插
  translucent（transparent+opacity 0.32+depthWrite false+FrontSide）与 art6 分支。
- **新增断言名**（held-item.test.js，44→50）：
  - 「TextureAtlas 同境装载: 四件模块 vm 共境零冲突, layout/tileUV 可直读」
  - 「remapBoxUV 直测: 24 顶点逐面映射进 tileUV 矩形(+y=top/-y=bottom/余=side), 四角相对位置保持」
  - 「remapBoxUV 守卫: count!==24 原样不动(桩环境天然跳过)、rects 缺键整批不动(防半映射)」
  - 「IMT-06 atlas 接线: 木板=六面同格 8 折算、原木=分面 {top:6,side:7,bottom:6} 单部件」
  - 「IMT-06 atlas 接线: 箱子分面三键 = layout.tiles[51] (top:30/side:29/bottom:8 木板底)」
  - 「IMT-06 玻璃半透明: defFor(18) 单部件 translucent 且无 atlas(世界透渲同观感)」
  - 「IMT-06 TNT art 立方: defFor tnt 部件带 art6=tnt(六面同贴侧图, 顶面无引信为已知取舍)」
  - 「IMT-06 床垫贴图化: 床形装配撤白枕盒(4→3 件), 床垫 atlas=tiles[53] 折算(T_BED_TOP 顶图含枕)」
  - 「IMT-06 回落: 图集未收录(石英 17)与 Node 无 TextureAtlas 均原路纯色(存量行为)」
- **TextureAtlas 同境断言清单**（spec §3 对号）：planks 三面同格 8=layout.tiles[6] ✓ ·
  log 分面 {6,7,6}=tiles[5] ✓ · chest 分面 {30,29,8}=tiles[51] ✓ · defFor(18) translucent
  无 atlas ✓ · defFor('tnt') art6 ✓ · bed 床垫 tiles[53] 折算 ✓ · remapBoxUV 直测/守卫 ✓。
- **测试证据**：held-item.test.js 单文件 **50/50 绿**；存量断言零改动照过（唯一改动=批次一
  自加的床形断言 4→3 件，随撤白枕盒口径注记一并更新——spec §5 预告口径注记之外的追加，
  如实记录）；全量 `npm test` **2616 tests / 2615 pass / 0 fail / 1 skipped**（批次一
  基线 2607/2606/0/1 → 零回归+新增 9 断言，boot Proxy 桩全链冒烟走新分支零炸）；
  `npm run lint` **零错误**（收口提交 8f2004e）。
- **裁量点**：
  1. `artTex()` 加了表级缓存（spec 伪码未言明）：swap 的 dispose 不触贴图，不缓存则每次
     mount 泄漏一张 CanvasTexture——按 heldAtlasTex 同纪律缓存+null 回落。
  2. `heldAtlasTex`/`artTex`/`atlasFacesOf` 未加 HeldItems 出口（spec 只要求 remapBoxUV 出口
     直调；浏览器路径由 boot 全链冒烟覆盖——Proxy 桩下 count 守卫判假跳过 remap，零炸已验证）。
  3. glass 分支置于 ae 判定之前：玻璃块即使未来入集也优先半透（当前 layout 玻璃确实不入集，
     行为一致；冰经 config 摘旗标自然走 atlas 分支，无需特判）。
  4. spec IMT-05 验收段的 planks/log 断言实际随 IMT-06 提交（依赖 mkBlockDef 接线才有 atlas
     字段）；IMT-05 提交只含装载器+remapBoxUV 直测——票序串行下的归属微调，断言清单齐全。
  5. boot.test 全放行桩下新分支走 Proxy（heldAtlasTex 缓存 any、mount 建桩 Mesh）——语义
     零炸，全量 npm test 冒烟已过。
- **红线自检**：mkArtMats 函数本体一字未动（diff 可查）✓；mount 的 mkArtMats 调用表达式
  逐字保留（仅包 `if (!mesh)` 守卫）✓；共享贴图不随 swap 释放已注 ✓；held-item.js 顶层
  零表依赖（TextureAtlas/ITEM_PIX 全在调用期）✓；数字方块 id 路径（defFor 数字分支）未动 ✓；
  Node 存量回落=存量行为 ✓；跨 realm 断言展开后比对（boot.test 同款纪律）✓。
### 批次三（IMT-07·走查与收工）· 2026-11-30 · asset-artist（同分支续工，未 push 未 merge）

#### 一、IMT-07 走查 · Node 可执行档（test/held-item.test.js 固化，永久回归价值；53/53 绿）

新增三测试（50→53）：
1. **「IMT-07 兜底网」**——全量扫描：全 ITEMS 键 + BUILD_PALETTE 全部数字方块 id（从
   build.js 源码 const 字面量正则提取——该文件顶层依赖 mkHotbar/mkHeldSync 不能 vm 直载，
   锚定声明行读真实单一数据源，build.js 改调色板本测试自动跟随）+ 特殊键（hoe/sword）
   共 157 id 逐一 defFor 不炸 + 形状不变量（label/parts 非空/尺寸正/pos 三元/color/grip
   三元/swing 正/sway 非负/fp 存在）+ atlas 件三键齐（格号 number 契约）。
2. **「IMT-07 归类抽核」**——全量逐件对号：薄片件（无 block 非棒非灯笼非工具非盔甲）
   art=自身 id · thin/pane 件薄片化 · wall 火把两件 · bed 三件（撤枕） · glass 件
   translucent 无 atlas · tnt 件 art6 · 图集件三键齐 · 未收录件（bricks/stone_bricks/
   石英）无 atlas 无 art6 纯色回落 · 调色板抽核（水 24 半透/石英 17 回落）。口径注记：
   归类判定链与 defFor 同序（wall→bed→thin/pane→glass→tnt→图集→未收录）——glass_pane
   有 pane+glass 双旗标必须先 pane 后 glass，链序错会误判，本测试即防该回归。
3. **「IMT-07 实 THREE mount UV 探针」**——新装载器 loadHeldWithRealThree()：
   lib/three.min.js r128 UMD 同境直载（globalThis 分支挂 THREE）+ config+texture-atlas+
   items-core+held-item + document 最小桩（makeCanvas 够用；CanvasTexture 只存 image
   引用不需真像素）→ defFor(planks/log/chest/carved_pumpkin) → **真 mount(def)** →
   真 BoxGeometry uv.count=24 逐面数值断言：±x/±z 四顶点∈side 格 tileUV 矩形、+y∈top
   格、−y∈bottom 格（格号硬值独立抄录 T_* 契约）。**探针零炸——remapBoxUV 直测桩与
   真实 BoxGeometry 无出入，未发现实现 bug**（spec 红线「炸了先退回」未触发，js 零改动）。

#### 二、P4/P5 抽查 · 静态核对档

- **P4① 翼显隐**（design-lead 已核实，此处留痕）：avatar.js setArmor 刻意不消费
  worn.glider=设计如此，翼显隐唯一出口=模式层 setWings/forceWingsHidden——结论：设计
  如此无需改码。
- **P4②③（面具前脸可读性/六 tier 贴图互异度）**：真渲染走查做不到（施工线无浏览器），
  **待用户事后验收**（操作见下表）。
- **P5 静态档 · 已做**（逐图读 ITEM_PIX 字符画对比）：
  - iron_block：STONE_ART 同形换金属三色板 {s:#d8dde4/L:#eef1f5/d:#9aa1a8}，主/亮两档
    与 PIX_TIER.iron（main/light）逐字同源，画法与矿系存量图（四矿 ore）完全同构——
    **同描边语言同色板纪律 ✓**。
  - pumpkin / carved_pumpkin：PUMPKIN_FACE_ART 同画换板（carved 的 k 刻脸 #3a2208 vs
    pumpkin 的 k 棱缝 #b96a12，其余四色逐字同值）——正典「雕刻=南瓜换脸」惯例，边缘
    d 环+顶茎 w(#7a5228=PIX_HANDLE.dark) 与存量食物/水果图同描边语言——**✓**。
  - campfire：焰五档 w/W/f/F/e（#ffffff/#ffff97/#ffd800/#ff8f00/#e05a1a）与世界图集
    texture-atlas CF_PAL8 焰档**逐色同源**（f/F/e/W 四值逐字节一致）；木架 L/l/d 三档
    锚定仓库木色系（#8a5a2b 主/#a8743d=PIX_HANDLE.light/#6b451f=PIX_TIER.wood.dark），
    焰区同心结构与图集 CF char art 同构——**✓ 且与世界贴图同源**。
  - P5 其余（iconOfGray 灰化观感/六岁可读性抽 10 件）：真渲染做不到，**待用户事后验收**。
- **P4④ 盔甲手持薄片抽 4 回归**：IMT-01 未触碰 mkArmorDef（diff 可查），兜底网扫描
  已全量覆盖盔甲 24 键不变量——**Node 档已守，观感回归待用户验收表**。

#### 三、浏览器截图走查表（spec §3 原样搬入 · 全格「待用户事后验收」）

操作步骤：`node server.js`（端口 8080）→ 进创意/家园模式 → 背包塞入物品 → 快捷栏
选中 → 第一人称（V 视角）与第三人称（F5 或视角切换）各截一张；方块件放地上对照世界
观感。**本专项施工线无浏览器（Node vm 线），截图档未执行**——以下是用户打开页面后
的逐格验收单，判据抄 spec §3：

| 物品组 | 图标 | fp 手持 | tp 手持 | 穿戴 | 状态 |
| --- | --- | --- | --- | --- | --- |
| 薄片 49 抽 8（golden_apple/熟牛排/nether_star/ender_pearl/door/nether_portal/bag_upgrade/snowball） | 与手持同图 | 薄片族姿态+图形可读（非灰板） | 展示面朝外 | N/A | 待用户验收 |
| 植物 4+campfire+glass_pane | 同图 | 薄片（非立方） | 薄片 | N/A | 待用户验收 |
| stick/blaze_rod | 同图 | 棒档（烈焰棒=橙色棒） | 棒档 | N/A | 待用户验收 |
| lantern | 同图 | 专形+暖芯可见 | 专形 | N/A | 待用户验收 |
| atlas 方块抽 8（log/planks/chest/craft_table/pumpkin/carved_pumpkin/iron_block/wool） | N/A | 贴图立方（与世界同图） | 贴图立方 | N/A | 待用户验收 |
| glass/tnt/bed/bricks/stone_bricks | — | 半透明/art 立方（TNT 字带）/床形（无白枕）/纯色 | 同左 | N/A | 待用户验收 |
| 盔甲 24 抽 4（iron 全套+1 金件） | 同图 | 薄片 | 薄片 | overlay 已达标 | 待用户验收 |
| 相框不回潮（薄片斜视无亮色边框） | — | — | — | — | 待用户验收 |
| 五条已达标路径回归（剑/弓/剪刀/工具/火把） | — | — | — | — | 待用户验收 |

#### 四、门禁与收工状态

- **门禁**：npm test **2619 tests / 2618 pass / 0 fail / 1 skipped**（批次二基线 2616/2615/0/1
  → 零回归+新增 3 断言）· npm run lint **零错误**（批次三只加测试零改 js）。
- **累计改动面**（全专项，item-model-overhaul 分支）：js/held-item.js（IMT-01~06）、
  test/held-item.test.js（批次一~三）、notes 回执；**批次三零 js 改动**（IMT-07 只固化测试）。
- **收工建议**：Node 档门禁全绿+归档齐 → design-lead 把关 → 用户按上表浏览器验收 →
  验收过再议 merge（spec §9：def 纯观感数据，无 schema/存档兼容影响）。

---

## �����չ��ܽᣨdesign-lead �� 2026-11-30��

**�Ķ���**����֧ item-model-overhaul������ 080b9d6���� 16 �ύ��δ push δ merge����
- js/held-item.js Ψһ�Ķ�Դ�ļ���+~330 �У���IMT-01 mkPlateDef art ��Ƭ����49 ������ȫ�ѻҰ壬
  ����ױ�Ƭͬ����+ IMT-02 thin/pane ·�ɣ�ֲ��4/����/�����岻����������+ IMT-03 ����������
  + IMT-04 ����ר�� + IMT-05 �ֳ�ͼ�����ߣ�heldAtlasTex ��������/remapBoxUV ���� UV/mount
  atlas ��֧��+ IMT-06 ������ͼ���ߣ�19 �� atlas ����/glass ��͸/tnt art ����/��������ͼ������
  mkArtMats ������� FrontSide һ��δ����fp ����/����/����/���/��/����/�������Ѵ��·���㴥����
  avatar/hand-view/icons/texture-atlas ���ļ���Ķ���
- 	est/held-item.test.js��+~440 �У�41��53 ���ԣ�������������Ķ��չ���������Ƭ art/PLATE_COLORS
  49 ������/thin-pane ·��/�����/����/TextureAtlas ͬ������/remapBoxUV ֱ��������/������
  157 id ɨ��/����ȫ���Ժ�/ʵ THREE mount UV ��ֵ̽�롣Ψһ�ھ�ע�ǸĶ���'defFor ��Ƭ' ����
  �������=art ��Ƭ/Node ���䵥ɫ�����Ա��岻�䣩+ ����һ�ԼӴ����� 4��3 ����IMT-06 �������У���

**���ӽ����շ�ʽ**��
- ͼ��/��������Ķ���ITEM_PIX ȫ���Ǽ��в������ţ�armor-overlay/paper-doll δ��������
- һ���˳��ֳ֣�Node ������Ӳ��֤�������� 157 id ��ը + ����ȫ���Ժ� + �� BoxGeometry UV
  �������̽�룩ȫ�̣�**�������ͼ�߲���� ��5 ���������飬�����û��º�����**
  ��
ode server.js �� ����Ʒ �� fp/�����˳Ƹ�һ�ţ�ʩ���������������ʵδִ�У���
- P4/P5 ��飺������Ѻˣ�P4�� setArmor ���ⲻ���� worn.glider=�����ˣ�+ P5 ��̬��
  �����ļ�ͼ�������ͬ�������ͬɫ����� ?�������ؼ��۸��߲�ͬ�����û����ա�

**�������뽨��**���� schema/�浵����Ӱ�죨def Ϊ���۸����ݣ��浵���� def���������û��� ��5
�������߲���������һ�飨�ص㣺�ֳ�ԭľ/����/����Ϲ�/����/TNT/��ƻ��/����/�����˼���
�� ���������� merge �� main���۸в���ĸ��Ӱ�������Ʒ�Ŷ�Ӧ IMT Ʊ������spec
��docs/design/item-model-overhaul-spec.md��ΪΨһʩ�����ݿ����á�

**ê��ֵ��ȥ��**��quota-reset-wake �ֹұ��Ự��aut_22b46f3b2001T2ymsZIVhYEaHm����һ��
2026-11-30 20:06��̽�� 200��relay ����+���ţ�429��+10 �������ԣ���15:06 �����ɱ��Ự����
��̽�� 200���´��� 5%��ͨ���Ѵ� engineer-manager/scrum-master ���ߣ������Ự�������ê��
������������Ӧ��lastOutcome=late/failed�����ɵ�ʱʵ���ڹ��Ự�� RUNBOOK �ӹ��عң�ֵ�ز���ա�
