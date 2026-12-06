# 交接文：主世界森林场景重规划 — 设计主导阶段（impl-manager → design-lead）

- 日期：2026-11-29
- 交接方：impl-manager（实现工程师经理，本会话封箱前最后状态：现状摸底已完成，未动任何代码、未建任何分支）
- 接棒方：design-lead（本任务**设计主导**，创意与设计定稿归你）
- PO 指令：**全程不咨询 PO**，团队自主推进，交付一个惊喜。

## 1. 任务是什么

主世界（home 维度）森林场景**重规划**。PO 原话要点（需求源头在设计师灵感，以下只是 PO 给的引子与硬性点）：

1. **小屋 + 农场 = 绝对核心**，向外辐射重排周围森林、怪物分布、巢穴分布；
2. 用「环境叙事」与「涌现式探索」理念，让世界充满生机与探险感；
3. 设计师可以做**有野心的设计**，加更多细件让世界栩栩如生；天上、地上、地下都是发挥空间；
4. 简陋设计可推翻重做——PO 举例：最早的露天矿坑可升级成**深入地下的矿场/矿洞**（例子是引子不是束缚）；
5. **资源稀缺性**：整体资源不要给那么富，像真的 MC 一样创造稀缺；
6. **怪物种类要丰富但符合场景**；怪物巢穴要细致、有探索性；
7. **宝箱全部换成真宝箱**：不许再用储物箱（B_CHEST=51 玩家箱）当场景战利品——已有真宝箱方块：`B_LOOT_CHEST=71 战利品宝箱`（红金双格）、`B_LOOT_CHEST_SMALL=72 低档奖励箱`（config.js ~L554-575）；
8. **本期只限主世界（home 维度）空间**，不动其他维度/模式。

## 2. 现状指针（摸底结论，施工与细读归后续）

- **产线主世界 480×480**（config.js `WT_PROD_SIZE=480`）；旧内容 160² 居中（`advContentOffset` ⇒ o=160），**老内容只是新世界正中一小块，四周全是 world-tuning 扩容后新敞开的旷野**（密度槽 `ADV_NEWLAND`，只有稀树/草/花的最小生成）——这是本轮设计的最大画布。
- 旧核心内容常量全在 **js/adventure-core.js** 常量区（L230 起）：小屋 `ADV_HUT`、出生点 `ADV_SPAWN`、湖 `ADV_LAKE`、两露天矿坑 `ADV_PITS`（煤/铁）、山洞 `ADV_CAVE`、四巢穴 `ADV_NESTS`（三普通巢+黑巢主巢 `den:true` 走 advBuildDenNest 副本）、矿物深度带 `ADV_ORES`、圈层 `ADV_RING`（CORE 18/DEEP 60 距小屋辐射）、广场/农田/围栏/小径（`ADV_GATE_PLAZA/ADV_FARM/ADV_PEN/ADV_PATH`）、扩容期五 POI：松林 `ADV_PINE`/望塔 `ADV_TOWER`/石阵 `ADV_STONES`/花田 `ADV_MEADOW`/南池 `ADV_POND`。
- 四条边缘带（world-edge 线产物）：北带雪原（落雪杉/冰湖）、西带沼泽门（黑巢主巢驻此）、东带、南带——设计权威 **docs/world-edge-design/north-spec.md** 与 docs/world-edge-map.md；夜间按落点带主题换怪（`advEdgeThemeAt` + `ADV_EDGE_NIGHT_POOL`）。
- 巢穴与地下副本机制设计权威：**docs/den-nest-design.md**（普通巢/黑巢主巢两层）；怪物谱系 **docs/monster-taxonomy-design.md**；远征图（沼泽等）在 js/adventure-maps-core.js（女巫小屋等可借鉴的建场件）。
- 怪物库 40+ 种已实现（js/ 根目录一文件一怪）：zombie/skeleton/stray/husk/drowned/creeper/mutant_creeper/spider/cave_spider/bogged/witch/slime/enderman/phantom/silverfish/blaze/ghast/piglin 系/hoglin/zoglin/magma_cube/guardian 系/shulker/vex/vindicator/evoker/illusioner/pillager/ravager/warden/wither 系/creaking/铁傀儡 + 友方 pig/cow/sheep/chicken——「丰富但符合场景」的选材面很大。
- 资源经济现状：矿物四档深度带（ADV_ORES）、露天双坑 + 山洞镶钻；生态恢复（繁育/树位再生/矿位回填，ADR 0006）与挖矿硬度（docs/mining-hardness-design.md）已在库——稀缺性口径要接住这两套既有机制。
- 格内细件（半砖/楼梯/栅栏，ADR 0028 + docs/design/world-tuning-detail-blocks-visual-spec.md）已进主线——细件设计的积木面比旧 POI 丰富得多。

## 3. 硬约束红线（设计稿必须兼容）

- 目标用户 6 岁：**零文字依赖**（图标+中文 TTS）、纯鼠标点选、无恐怖血腥；
- 建场**确定性**：零 Math.random（种子化散列 SceneKit.rand/盐值分层是既有惯例）；
- 引擎层不知道玩法；应用可依赖引擎，反向不行；一文件一模块、kebab-case、模块头五要素注释（docs/conventions.md）；
- 不动存档格式与迁移链（save-migration-core/WorldJournal 语义不破）；新方块/新物品走 config 号段顺延惯例；
- 本期只在 home 维度（下界/den 副本/小镇等维度不属本批）。

## 4. 期望产出（设计定稿稿）

落 **docs/design/world-forest-redesign-spec.md**（命名可按设计线惯例调整，落 docs/design/ 即可），至少含：

- 设计愿景与叙事骨架（环境叙事主题线、涌现式探索的引导手法）；
- 全图布局总图（480² 空间上的分区/带/动线，小屋+农场为核心锚）；
- POI/地标清单（每个：定位、体量、建场语言、探索节奏）；
- 怪物分布表（昼夜/分带/分场景的怪种与密度口径）；
- 巢穴规格（普通巢/主巢的差异化主题与内部探索性；复用 den-nest 机制的口径）；
- 地下空间案（矿业重做：矿场/矿洞/洞穴网的层级与稀缺性数值口径——只定设计口径，机制接线归工程）；
- 宝箱落点表（统一 71/72 真宝箱，含稀缺度分档）；
- 细件/装饰清单（新增细件、复用件、所需新方块/贴图/素材需求清单——素材需求单独列节供 asset 线消化）;
- 可施工性：每块设计给「行为面候选」一句话（工程判型用）。

设计稿即本批施工的需求权威（后继架构/票图以它为规格轴评审依据）。定稿口径：你（design-lead）拍板即定稿，**不需 PO 确认**（PO 已授权全程自主）。

## 5. 交回路径（关键）

设计定稿后，请 **handoff_to 回 scrum-master 岗**（流程入口与派单归口；原交接文写 impl-manager 有误——编制内无此岗，2026-11-29 更正），prompt 指针给三点即可：设计稿路径（docs/design/world-forest-redesign-spec.md）、「设计已定稿，进入施工」、素材需求清单位置（若有）。scrum-master 收稿后判型派 architect 出实现方案与拆解 → engineer-manager 排期施工 → 评审合并收口。

## 6. 本会话留档

- 现状摸底即本文件 §2，无其他进行中工件；仓库工作区有 world-tuning 线遗留未跟踪过程文件（.scratch/ 下），与本批无关，勿清理勿提交。
- 群组 design-sync 已由本会话 founder，line 名 impl-manager（封箱后线即关；交回后请以 handoff 链为准，不依赖群内回话）。
