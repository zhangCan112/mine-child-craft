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
- [ ] asset-artist：素材落地（贴图/造型，design-lead 线内派）
- [ ] npm test + npm run lint 门禁
- [ ] 阶段收工回执（改动面/验收方式/后续合入建议）

**quota 值守去向**：quota-reset-wake 锚点（aut_22b126396001eQ6KJkynWLVOZL）已随派令改挂设计线会话
`ses_dd4edc93cffeFukS3zAcqKoEzq` 名下（下一班 2026-11-30 15:06，探针 200→relay design-sync 叫醒全队+重排
下一班；429→+10 分钟重试锚点）。值守链：开工会话 14:00 接班 → 14:15 随 handoff 改挂设计线会话——
谁在工谁值守，不落空。
