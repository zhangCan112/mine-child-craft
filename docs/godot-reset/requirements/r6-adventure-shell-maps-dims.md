# R6 · 探险模式 I：冒险壳、多地图与维度、刷怪、昼夜、任务与进程、世界边缘 — 需求提炼（草稿 v0.1）

> **状态**：从旧项目（main `4fa622d`）提炼的**现有需求基线**，不是新项目的最终需求——PO 后续会修改与优化。
> **提炼日期**：2026-12-02 · **提炼人**：req-r6-adv-shell-c · **领域编号**：R6
> **审计修订**：aud-adventure，2026-12-02——抽查 26 条（✅18/⚠️5/❌3），修正 12 处，新增 1 条，移动 0 条（§6 补 1 行），调级 1 条。
> **复核**：aud-adventure-b，2026-12-03——§9 Core 清单与 §1 对账修正 4 处（补 002/042、剔 027/033）；抽查 5 条 Core 全部 ✅（FR-006/010/031/034/042）。
> **口径**：见 [../README.md](../README.md) §提炼原则；模板见 [_TEMPLATE.md](_TEMPLATE.md)。

## 0. 领域一句话

探险模式是全游戏最大、最"像 Minecraft"的模式：一张确定性生成的主世界家园图（home）为安全基地，孩子经边缘传送/地图门去沙漠/雪原/沼泽三张远征图、经传送门进下界、经巢穴之门进副本、沿主路进小镇维度；昼夜、夜怪、巢穴/涌出/波次刷怪、28 条任务链、分场景分桶存档和世界边缘过渡带都由"冒险壳"统一承载。旧规模：壳 `js/modes/adventure.js` 6400+ 行、核心 `js/adventure-core.js` 数千行 + maps/dims/spawn/daylight 四个纯核心，测试面 580+ 用例。

## 1. 玩家可见行为需求（FR）

### §1.1 冒险壳（进入/暂停/死亡与复活/睡觉与出生点/昼夜与刷怪节拍/存档与重放/维度切换）

| ID | 需求陈述（玩家行为层面，可验证） | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R6-FR-001 | 进入探险模式时，孩子在确定性生成的草原 world 出生小屋门口落地，血量满、头顶血条可见 | Core | GLOSSARY「探险模式」；`js/modes/adventure.js:2-34` | 出生点权威 ADV_SPAWN |
| R6-FR-002 | 孩子挖掘/放置按"按住蓄力"节奏进行；硬度不足的方块原地不动并给节流的儿童话术（挖不动≠碎不掉） | Core | GLOSSARY「探险模式」；`js/modes/adventure.js:24` | 2026-11-04 用户票口径 |
| R6-FR-003 | 孩子死亡时零惩罚：背包保留、按死亡政策传送（真档=满血回 home 出生点；下界/副本死亡先切回主世界再回家）、TTS 安抚 | Core | `docs/adventure-maps-design.md §10`；`docs/nether-merge-design.md D11`；`docs/den-nest-design.md D14`；GLOSSARY「冒险壳政策缝」 | 政策值 death='home'，见 §6 |
| R6-FR-004 | 孩子点击床且床 8 格内无怪时，打开"时钟拨盘"面板自选醒来时刻；确认后渐黑→时间推进到所选时刻→渐亮+分档播报；白天也能用拨盘选时刻 | Core | `docs/mc-daylight-torch-design.md §7.2`；GLOSSARY「昼夜核心」 | 夜窗一键睡已撤销（2026-10-28 拍板） |
| R6-FR-005 | 睡醒后出生点设为床边（真档口径） | Core | GLOSSARY「冒险壳政策缝」sleepWakeSetsSpawn | dev profile 显式关闭（体验馆保调试现场） |
| R6-FR-006 | 游戏内一日 = 20 分钟（24000 tick，tick0=06:00）；重进世界时间连续（dayTime 随档持久），孩子退出重进不会永远白天 | Core | `js/daylight-core.js:22-36`；`docs/mc-daylight-torch-design.md §2.5` | |
| R6-FR-007 | 入夜跨沿时 TTS 播报"天黑了"（首夜加一句引导放火把，一次性）；天亮跨沿时全部夜怪原地灰白烟消散并播报"天亮了，怪物回家啦" | Core | `docs/mc-daylight-torch-design.md §6.2` | 首夜标志随档 |
| R6-FR-008 | 夜间怪物只刷在玩家环带（24~40 格）外的黑暗处（方块光 0 且天光 ≤7）；火把照亮的圈里不刷怪——"放火把守家"成立 | Core | `docs/mc-daylight-torch-design.md §6.1` | 夜池无骷髅=夜间无远程 |
| R6-FR-009 | 夜怪总量有儿童封顶（含巢穴怪 CAP=12），且每图按替换语义换池：沙漠尸壳、雪原流浪者、沼泽沼骸+水边史莱姆；home 图夜间按落点邻接的边缘带主题换怪种 | Core | `docs/adventure-maps-design.md §3`；GLOSSARY「冒险壳政策缝」nightLay/「冒险地图」 | 替换语义=布尔整池换防，不混刷 |
| R6-FR-010 | 巢穴（home 图 4 处＝3 普通巢＋黑巢，黑巢门口走同一巢穴机制）白天门口保持 2~3 只、清空 60s 再刷、怪不追出巢区 | Core | GLOSSARY「探险模式」「怪物巢穴」；`js/adventure-core.js:250-266`（ADV_NESTS 4 行）/`:2823-2824`（2~3 只/60s）；`docs/den-nest-design.md §3 D4` | 巢穴怪与昼夜解耦，黎明清场不清；GLOSSARY 仍写「3 巢」是黑巢加入前口径 |
| R6-FR-011 | 夜间黑巢洞口"涌出"怪（每 3s 一拍、60% 概率 1 只），家锚=巢口、游荡不远离巢穴；涌出另有自持小配额 5 只（防把环带名额吃光），总量仍受夜怪封顶 | Important | `docs/den-nest-design.md §2.2 D5`；`js/adventure-dims-core.js:152-157`（ADV_ERUPT TRY_S 3/P 0.6/QUOTA 5） | 与环带铺怪并行的第二通道；涌出池无苦力怕（洞口贴脸爆炸对 6 岁是惊吓） |
| R6-FR-012 | 世界重进（关页再开）后世界与玩家状态完整恢复：确定性基座 + 玩家改动重放 + 位置/血量/炉态/昼夜恢复，逐块复现 | Core | `docs/nether-merge-design.md 红线`；GLOSSARY「探险模式」 | 确定性重放，见 §6 |
| R6-FR-013 | 切换场景/维度时：怪物、掉落物、投射物全部清场（不跨场景携带）；树苗计时、站点缓存、熔炉沉降等运行时状态按当前场景重挂 | Core | `docs/adventure-maps-design.md §4.2`；`docs/nether-merge-design.md §3.3` | 清场契约 |
| R6-FR-014 | 体验馆（dev 会话）复用同一个冒险壳：全解锁/全顶格/世界为固化展馆、退出无痕、真实存档逐字节不变；死亡原地复活、床边不设出生点、夜怪固定点位铺 | Important | `docs/adventure-shell-unification-design.md §2`；ADR 0005/0025 | dev profile 政策值，见 §6 |

### §1.2 多地图与维度（home/下界/巢穴/镇/边缘带；传送门阵与回程）

| ID | 需求陈述 | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R6-FR-015 | 探险世界 = 多张主题场景：home（安全基地+教学关）+ 沙漠/雪原/沼泽三张远征图（五件套：调色板四元组/专属怪替换/唯一结构/专属资源）+ 下界/副本/小镇三个维度相位 | Core | `docs/adventure-maps-design.md §2`；`docs/dimension-registry-design.md §0` | home 有床/熔炉/工作台/大宝箱；远征图无床 |
| R6-FR-016 | 每张图有自己的调色板（地表/植被/水/天基准色），切换后天穹/雾/水色随图更换，昼夜插值仍连续 | Core | `docs/adventure-maps-design.md §2.1`；GLOSSARY「冒险地图」palette | |
| R6-FR-017 | home 图四边视觉无限化：北雪山/南沙漠/西沼泽三条 24~32 格地形过渡带 + 东向小镇主路；任何方向不出现裸露空气墙/世界断面 | Core | `docs/world-edge-map.md 拍板 2`；`docs/world-edge-design/*-spec.md` | 走得通的边做过渡、走不通的边做自然屏障 |
| R6-FR-018 | 从 home 走到北/南/西缘触发线立即白闪传送到对应远征图（无站桩），0.8s 冷却防连触；到达点=该图面向 home 边缘的回程门旁（"哪边出、哪边进"） | Core | `docs/world-edge-map.md 拍板 6/8`；GLOSSARY「边缘传送」「回程门挪边」 | home 三扇门阵已退役，边缘传送是唯一入口 |
| R6-FR-019 | 未解锁方向的过渡带中段有自然屏障（雪崩堆/沙暴墙·沙丘/迷雾深水带）挡住，并给 30s 节流的分级引导话术（不剧透未来步、不引用已拆除的门）；已解锁则屏障"让开"（白闪+同图重建演出） | Core | `docs/world-edge-map.md 拍板 8`；GLOSSARY「触发线」「白闪变体」 | 解锁随任务链分向派生；带内可挖可建，仅屏障件不可挖 |
| R6-FR-020 | 远征图回程门常亮，站进 2s（可反悔）经紫白渐晕切回 home 落来向缘锚 | Core | GLOSSARY「传送门阵」；test/adventure-mode.test.js T7-2 | 站桩仪式是地图门专属 |
| R6-FR-021 | 下界入口 = 合成全表最贵物品"下界传送门"（8 金锭环+1 钻石）→ 放置长出整座 6×7 门 → 踏入即时传送（0.8s 冷却）；门体/门面不可破坏（含 TNT 免疫）；可放多座，回程永远通向"最后进入的上界门"旁 | Core | `docs/nether-merge-design.md D3-D7`；GLOSSARY「下界传送门」 | |
| R6-FR-022 | 下界 = 无怪恒夜暗红天相位，唯一危险=岩浆；改动记账落盘（分桶），重进原样重放；在下界时全局时钟暂停 | Core | `docs/nether-merge-design.md D2/D8/D10`；`docs/dimension-registry-design.md §2` | dayCycle=false 维度行字段 |
| R6-FR-023 | 黑巢（home 西带沼泽 POI：黑石巨丘+苦力怕王半身像+深洞道+巢厅）洞口的巢穴紫门站 2s 切入副本维度 den | Core | `docs/den-nest-design.md §2`；GLOSSARY「怪物巢穴」 | 入口判定锚从巢之心旁迁到巢穴之门（用户实测反馈） |
| R6-FR-024 | 副本 den = 恒暗地下巨洞：大厅+西翼两苦力怕巢房（各驻突变巨型苦力怕小 boss）+两矿腔+宝箱室+北关底王座房（苦力怕王）+深处祭坛房；七条弯曲隧道（每条 ≥2 转折）；谱系分层布防 30 只、苦力怕占比 ≥60%（测试锁定） | Core | `docs/den-nest-design.md §7.1 D1-D3/D21` | 洞穴蜘蛛的家；无熔岩 |
| R6-FR-025 | 祭坛房波次挑战：当波全清 →10s→ 下一波从祭坛环带涌出，逐波变强（hp×1.25/波 封顶 2.75、速度封顶 1.2、伤害封顶）；**5 轮封顶**，第 5 波全清即刷战利品宝箱，之后熄火 | Core | `docs/den-nest-design.md D8/D15/D22` | 波次门只数当波怪，守卫不挡 |
| R6-FR-026 | 苦力怕战斗 = 引信自爆（常款 3s/突变 2.5s/王 2s，读条早期可取消）：AOE 伤玩家（封顶）、**不拆方块**、自爆 60% 掉 1 火药、击杀保底 100% ≥1 火药；王掉 10 火药+必得钻石剑 | Core | `docs/den-nest-design.md D5/D6/D9/D14` | "看到鼓起来就后退"动作课 |
| R6-FR-027 | 战利品宝箱（2 格红金）敲 2 秒打碎、掉落恰一次；副本宝箱室预置低档小宝箱（单格，敲碎掉铁剑 1+苹果 10，一次性补给） | Important | `docs/den-nest-design.md D16-D19` | 与玩家储物箱 B_CHEST 不是同一物品 |
| R6-FR-028 | 副本是"滚动两日窗口"实例：窗内重进续局（地形破坏/尸账/波次旗保持，打死的守卫不复活）；窗口翻篇彻底复原（含玩家摆设清、小宝箱补给回来）；关页时停在副本且窗口未翻 → 重进直接回副本原位原血续局 | Core | `docs/den-nest-design.md D20/D23` | 用户票"每天游戏时间短打不完" |
| R6-FR-029 | 小镇 = 冒险模式内第三维度：home 主路尽头（东带式触发线，恒开放随时可去）白闪进镇；镇内恒祥和——无怪、calm 曲、风车慢旋（4-6s/圈）、简化环境音；南缘越线白闪回 home 东锚 | Core | `docs/adr/0011` 决策 1-7+增补；GLOSSARY「小镇维度」 | dayCycle 已解冻随世界钟（ADR 0017） |
| R6-FR-030 | 进镇/出镇零条件门槛：不挂任务解锁键、不设时段窗、不做渐进解锁（PO 拍板"随时可去"） | Core | `docs/adr/0011` 决策 3；GLOSSARY「边缘传送」_Avoid_ | |

### §1.3 任务/剧情与进程（任务档、故事线索）

| ID | 需求陈述 | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R6-FR-031 | 28 条引导任务链（安家 5 章 → 挖矿 → 冶炼 → 冒险 → 终章钻石剑 → 远征章 11 条 → 滑翔翼）：每步有 emoji 图标+中文短句目标+引导 hint+表扬 praise，HUD 常显当前步 | Core | `js/adventure-core.js:3939-4067`（ADV_QUESTS：q1~q27 ＋ 终章 `finale` 共 28 行；`test/adventure-core.test.js:1623` 锁长度 28）；`docs/story-quest-research.md §1.1 现行表`（2026-11-30 订正） | v2 链；q1=5 原木；源码头注释「15 步+终章」与 GLOSSARY「扩远征章 10 条」均未同步 |
| R6-FR-032 | 任务只按序推进不越级：0.5s 节流查当前步谓词，完成即步进；计数账本只增不减（跳步防护）；完成后表扬与下一步引导并成一句 TTS 播报 | Core | `docs/story-quest-research.md §1.2/§1.3` | 防止 cancel-then-speak 顶掉话术 |
| R6-FR-033 | 挖到第一颗钻石触发专属庆祝仪式（音效+钻色特效+专属 TTS），与任务步无关；终章合成钻石剑授予"小小探险家"称号+烟花，称号随档恢复、重进不重复授予 | Important | `docs/story-quest-research.md §1.5/§1.6` | 审计调级 Core→Important：仪式/称号是反馈与奖励层，任务链本体（FR-031/032）才是 Core |
| R6-FR-034 | 远征门/边缘方向解锁 = 任务链点亮：完成前置任务后对应远征方向开放（点亮仪式+播报）；解锁账记在任务档 counts 键 | Core | `docs/adventure-maps-design.md §2.3/§10-3`；`js/adventure-maps-core.js:562-586`（ADV_UNLOCK_KEYS/advMapUnlocked/advEdgeDirUnlocked）；GLOSSARY「冒险地图」advMapUnlocked | 不做"亲手搭门"；键名 `unlockedDesert/unlockedSnow/unlockedSwamp`；分向派生 北=雪原/南=沙漠/西=沼泽（east 恒开放不经此派生） |
| R6-FR-035 | 工具耐久归零时：工具消失+安抚话术+顺势并句当前任务步的引导（把挫折转成指路） | Important | `docs/story-quest-research.md §1.7` | |
| R6-FR-036 | 结构宝箱（神殿/雪屋/女巫小屋/副本）打开/打碎各挂专属任务计数键，按所在场景判定 | Important | `docs/story-quest-research.md §1.1`；test/adventure-maps-core.test.js | advMapChestKey 按场景键 |

### §1.4 世界边缘与扩容（边缘带主题、门落点、外扩居中）

| ID | 需求陈述 | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R6-FR-037 | 四条过渡带各有定稿主题观感：北雪山脊+落雪杉+冰湖、南大沙丘丘原+植被梯度、西迷雾深水带、东镇郊（主路+栅栏+剪影灯点）；四角有交接 post-pass 渐变 | Important | `docs/world-edge-design/{north,south,west,east}-spec.md` | 视觉规格权威在四份 spec |
| R6-FR-038 | 过渡带天/雾随深度连续渐变（逐帧 lerp+量化、腹地零分配旁路）；东侧不做全带渐变、只加 4 档暖晕 | Nice | `docs/world-edge-map.md T7`；east-spec §4 | 性能基准锁定测试倍率 ≤0.93 |
| R6-FR-039 | 世界尺寸可扩容（160 基准 → 240/320/480 四档共存），所有场景内容"外扩·居中"：内容核整体平移到图中央、边缘内容按"离边距离恒定"重新锚定；默认档（160 基准）逐字节不变 | Core | ADR 0023/0024；GLOSSARY「边缘几何权威」「外扩居中」 | 生产默认档已转 480²（W4-01），160²=回归基线基准快照 |
| R6-FR-040 | 切图/进维/白闪的阻塞期有"过渡页"盖层：按下即盖、脚下圈就绪才揭幕（封顶 250ms）、皮肤按入口类型分紫/白/暖白；没有加载条 | Important | GLOSSARY「过渡页」；`docs/design/town-entry-transition-visual-spec.md §A` | 细节呈现归 R10 |
| R6-FR-041 | 老档玩家 edits 在带内重放赢过带建场（确定性忠实重现，不做"治愈"迁移——带是生成物，孩子改动保持与出生点/小屋的相对位置随核平移） | Important | `docs/world-edge-map.md Not yet specified` T7 P4；`docs/adr/0026` 决策 3 | 与 FR-042 的"纯平移"不矛盾：不治愈≠不搬家 |
| R6-FR-042 | 存档随尺寸档换布局自动对账：世界档记自身布局 `layout{w,d}`，读档时记录≠当前尺寸档 ⇒ 全部坐标键纯平移 Δ＝o(当前)−o(记录)（y 不动、K=1 无换算），下次落盘改写记录；相同或无记录（史前档读作 160²）⇒ 不动；读档永不写存储、任何 JSON 值不抛、读不懂的键原样保留交既有 decode 过滤；偏移 o 永不持久化 | Core | `docs/adr/0026-save-migration-strategy-a.md` 决策 1/4/5；`js/save-migration-core.js:1-23`（ADV_KEYS：8 坐标键 shift ＋ 10 非坐标键 keep）；GLOSSARY「存档迁移核心」 | 审计新增：没有它 160→480 切档会让全部旧档整体错位；长期约束＝新尺寸档不得增删/重排初始牲畜/南瓜点/副本守卫表（索引键不迁）；规则发布后冻结 |

## 2. 规则与数值（需要保留的设计口径）

**维度/场景规格**（`docs/dimension-registry-design.md §2`；GLOSSARY「维度规格」）
- 维度行字段：id / build 建场闭包 / sky 四参（color/fogNear/fogFar/sunI）/ mood 曲目 / dayCycle 昼夜开关 / spawn 落点 / hud{banner,showMobs} / assets 预留。三条全局判据不设行字段：pos 进档（维度≠overworld 时存 null）、死亡单分支、分桶键=地图 ids+维度 ids 派生。
- nether：恒夜暗红天、dayCycle=false、落点离回程门 5 格；den：ADV_SKY_DEN{0x07040a, 18, 80, 0.12}、巨洞 y6 地面/y38 穹顶、**波次祭坛环带 1.2~4.6 格**（ADV_DEN.RING，`js/adventure-dims-core.js:209`；den-nest §3 旧稿的"环带 1.8~4.2/配额 6"已被 §7 波次制取代，代码注释 `adventure.js:6189` 仍残留旧口径）、逐波伤害封顶 1.6（玩家侧另受 ADV_DMG_CAP=10）、波次 5 封顶；town：无怪、hud 无怪物行、spawn 锚派生自 TOWN_MAP、dayCycle=true（ADR 0017 解冻）。
- 分桶键 ADV_SCENE_KEYS = home/desert/snow/swamp + nether/den/town（7 桶）；炉键前缀（`js/modes/adventure.js:2673` ADV_FURN_PREFIX，单份权威+质量门禁用例）：home/town 无前缀、desert `'d|'`、snow `'s|'`、swamp `'w|'`、nether `'n|'`、den `'k|'`。

**夜怪/刷怪节拍**（`docs/mc-daylight-torch-design.md §6.1`；GLOSSARY「刷怪核心」；代码 `js/adventure-core.js:2900-2919`、`js/adventure-dims-core.js:152-167`）
- 夜怪 CAP=12；环带 24~40 格；每 2s 一拍尝试；池 [[zombie,2],[creeper,1],[spider,1]]（home）；光照门 blockLight===0 且 internalSky≤7；涌出 3s/拍 60%、自持配额 5、池 [[zombie,2],[skeleton,1],[spider,1]]；副本波次全清→10s→下一波；巢穴清空 60s 再刷、每巢限量 2~3 只；苦力怕 ≥60% 谱系不变量；玩家伤害封顶 ADV_DMG_CAP=10。
- 节拍机制三件（pulse/weightedPick/ringSpot）零状态零政策——机制/政策分离是可随迁的架构口径。

**昼夜 tick**（`js/daylight-core.js:22-36`）
- 一日 24000 tick=20 分钟，20 tick/秒；夜窗 [13000,23000)；skyDim 折线五点 [[0,0],[12040,0],[13670,11],[22330,11],[23961,0]]；渲染亮度 bright(x)=0.05+0.93·(x/15)^1.6；夜色染色至 [0.60,0.66,1.00]；时钟拨盘吸附 500 tick=游戏内 30 分钟；睡觉窗口（保留备用）[12542,23459)；火把 light 14、发光块 15；灯笼 300 秒耐久、只在天黑亮且耗。

**存档键与档形**（GLOSSARY「冒险存档 store」「探险模式」「存档迁移核心」；`docs/adventure-maps-design.md §5`；代码 `js/modes/adventure.js:243-270`，档形 `_v:3`）
- 四份存档：`adventure_world_save`（edits 按场景 7 桶 + map 当前场景 + pos〔维度期间 null〕+ hp + furnaces + campfires + livestock〔v3：dead/bred/sheared〕+ dayTime + den 副本字段 denPos/denMobs/deadGuards/day 键 + oreRegen + armor 穿戴 + hunger/sat/exh 饥饿三值 + pumpkinRegen + golems 桶 + layout 布局记录〔ADR 0026〕）、`adventure_quest_save`（step/counts/title/firstNight）、`adventure_chest_save`（{size,slots} 全局单账户）、共享背包（ADR 0002）。跨域键归属：armor/hunger 三值→R7，campfires→R8b，pumpkinRegen→R8a，golems→R9/R10。
- 老档兼容：一代裸 edits 数组→home 桶；二代顶层 `netherEdits`→nether 桶（`netherEdits` 是**已退役的二代键**，现行档不再写）；缺键补缺省自动归位。
- 任务计数键族：collect_/craft_/mine_/place_/smelt_/kill_/chest_/visit_ + unlockedDesert/unlockedSnow/unlockedSwamp。
- 世界档落盘 5s 节流 + pagehide 兜底；任务步进即时落盘（见 §6 判别）。

**世界与坐标**
- 世界基准 160×160×48（WORLD_H 不动，"地下厚"由结构承担）；生产默认 480²；内容偏移 o=(S−160)/2 单一权威派生、**永不持久化**；边缘带北 24 格/南/西/东各 32 格；回程门挪边坐标（160² 基准）：沙漠北缘(58,3)/雪原南缘(58,155)/沼泽东缘(154,70)；home 来向锚北(60.5,26)/南(56.5,126)/西(34,72.5)/东落(154.5,75)面朝西（自镇回家的虚拟门面贴门口开间，floor x=154<157 天然避 east 去程带）；east 触发线 x≥157 且 z∈[74,75]，镇侧回程 z≥132（`js/modes/adventure.js:3413` ADV_TOWN_RETURN_Z）。

**地图门/传送**
- 地图门站桩 2s 可反悔；遮罩淡入/淡出各 400ms，全程 ≈2.8s、红线 ≤5s；同步切图 160² 口径 12–25ms（480² 133–583ms 开发机，iPad 待实测）；传送冷却 0.8s；落点=门内侧 2.5 格面朝图内。

## 3. 反馈与观感需求

- 转场遮罩**忌纯黑**：地图门/副本入口用紫白渐晕（#portalVeil），越线传送/解锁让开用白闪变体（"紫=地图门语义、白=大地让开语义"），进镇用暖白径向渐变；全程 ≤5s、真黑屏仅 ~0.8s（GLOSSARY「白闪变体」「传送门阵」；`docs/design/town-entry-transition-visual-spec.md §A.2-A.3`）。
- 到达仪式感：切图双段音效（蓄能+travel）+ TTS 到达播报（"到沙漠啦！"等）；站桩期间门面光束变亮+上升音效、0~2s 内走出可反悔。
- 传送门/巢穴之门常驻紫色光束动效；熄灭的门=暗紫微光门面（读得出"是门，只是没开"，幼儿忌纯黑口径）。
- 锁门/屏障话术**分级且不剧透**：未到步=泛指"先做完任务卡的任务"；已是当前步=点名任务；近前引导 30s 节流、拟人+指回任务+给期待、**不引用门**（差异 #17 用户实测踩坑）。
- 入夜/黎明/睡觉/死亡/解锁仪式均有 TTS+特效，全程零惩罚话术（"天亮了，怪物回家啦"）；死亡过渡有专门视觉规格（救护小狗演出、可跳过、iPad5 低核档降级）——呈现细节归 R10，需求面=R6-FR-003 的零惩罚口径。
- HUD：每场景横幅行（🏡 家园草原 / 🏜️ 黄沙沙漠 / 🌨️ 白白雪原 / 🌿 青苔沼泽 / 🌌 下界 / 🕳️ 苦力怕巢穴·深处 / 🏘️ 小镇，文案权威=ADV_MAPS.hud/ADV_DIMS.hud.banner）；overworld 才显示昼夜时段行，维度态隐去；过场禁焦虑（无倒计时、无恐吓画面）。

## 4. 持久化与进度

- **分场景分桶账本**是存档的核心形状：edits/furnaces/livestock 按场景键分桶，切场景=换装当前桶，加桶零迁移（decode 补缺省自动归位；两代旧档形状〔裸数组/顶层 netherEdits〕已验证自动归位，test/adventure-nether T6-2）。
- **换尺寸档≠零迁移**（ADR 0026，2026-11-27 已采纳）：档内记布局 `layout{w,d}`，读档对账后 8 个坐标键（edits/pos/furnaces/campfires/denPos/denMobs/golems/oreRegen）纯平移，10 个非坐标键原样；偏移 o 永不进档；"老档零迁移"只对**生成物**成立，存档坐标键必须经此对账（见 FR-042）。
- 切走再切回世界逐字节一致（分桶互锁红线）；重进幂等（cleanup→init 循环世界逐字节一致）。
- 结构放置只以 edits 形态存在（放置逐格记账），基座建场不记账（互锁红线）——重进时玩家件与建场件不打架。
- 副本状态两日窗口：世界档 den 字段（day 键、deadGuards、denPos/denMobs 快照 ≤5s 节流+pagehide 末拍）；波次怪不进存档=会话内整波重铺近似（关页续局由快照补齐）。
- 下界/小镇/副本期间 pos 存 null（维度不进档，重进回主世界）——单点判据；副本例外走 denPos 副本专属字段，判据本身不动。
- 大宝箱全局账户不分桶（"全冒险一个家底"）；背包跨图随身。
- 家长可见性/隐私：探险与全游戏共享儿童时限（gated），进镇不新增时限面；dev 会话全内存零落盘。

## 5. 非功能需求

- **确定性**：基座建场零 Math.random（种子化 hashRand/SceneKit.rand，同 seed 同图）；两次建场逐字节一致是每图单测红线；同一份桶 edits 重放后状态必一致；矿石/巢穴/涌出/波次掷点全注入 rnd。
- **性能预算（iPad5）**：切图硬开销一二帧（160²）；480² 全细节常驻（LOD 层已全局退役，防"走动闪动"）；边缘天雾渐变零分配；副本关页续局快照 ≤5s 节流；死亡过渡低核档降级。
- **注册表唯一权威**：ADV_MAPS（地图行）、ADV_DIMS（维度行）、ADV_EDGE_GEOM（边缘几何派生链）、ADV_O（内容偏移）、DAYLIGHT（时间轴常量）、ADV_FURN_PREFIX（炉键前缀）——各是单一权威，桶键/HUD/兜底全派生；新地图/新副本边际成本="一行注册+一处前缀"。
- **可测试性**：政策纯函数与壳装配分离（maps/dims/spawn/daylight 四核心零 THREE 零 DOM）；行为等价红线（注册表收口不改变行为）；profile 缺省=现行行为逐字等价（还原锚点 advProfileDefault/advStoreDefault）。
- **儿童安全边界**：夜怪/波次/伤害全封顶；无坠落陷阱、无站桩不可反悔、无 debuff（中毒/饥饿/减速不进冒险）；监守者/凋灵/末影龙/幻翼不进冒险模式；传送落点默认不在怪物索敌圈（12 格缓冲）。

## 6. 「需求」vs「实现偶然」判别

| 真需求（应随迁到新底座） | 旧底座带来的实现偶然（不应束缚新底座） |
|---|---|
| **同编辑序同终态的确定性重放**：同 seed 建场逐字节一致、edits 重放收敛同一世界——存档与测试的根基（红线多处） | **edits 账本的字符串键编码 `"x,y,z"`**：Godot 侧可用字典/数组/自定义序列化，键形不是需求 |
| **死亡切图回出生点 vs 原地复活是可配置政策**（AdventureProfile.death）：真档默认 `'home'`（满血回 home 出生点，强化"家=安全"）；体验馆 dev profile 取 `'inPlace'` 原地满血复活保调试现场——新底座应保留政策缝而非焊死一种 | **5s 世界档节流落盘**：节流数值与"advDirty 标志+定时 flush"的写法是实现；需求只是"状态及时持久+退出/关页不丢" |
| 维度/地图=数据行（一行注册一个维度，切界政策表驱动，无生命周期钩子） | 经典 `<script>` 共享词法环境、顶层 let 全局、加载序即依赖序 |
| 替换语义（整池换防不混刷）、昼夜/刷怪/伤害数值封顶等儿童红线 | 顶点光烘焙 aSky/aBlock 属性、onBeforeCompile 材质注入、Uint8Array 光场布局 |
| 分场景分桶存档 + 老档缺省自动归位（零迁移加桶） | 世界档具体键名（adventure_world_save 等字符串）、SyncDB 三槽、localStorage 供给 |
| 转场观感契约：紫/白皮肤语义分流、≤5s、忌纯黑、可反悔站桩 | #portalVeil DOM id、CSS class（.edge）、400ms 淡入淡出的具体实现载体 |
| 结构放置以"账本差异"存在、基座建场不记账的互锁原则 | set 注入 sink、setBlockRaw、advMarkEdit 等函数缝名 |
| 边缘几何"离边恒定、沿边内容坐标"的重新锚定规则与外扩居中语义 | 160 这个具体基准数与 PHASE1_CENTER 恒等式通道（Godot 可另选基准） |

## 7. 开放问题 / 模糊点（给 PO）

| # | 问题 | 现状证据 | 建议 PO 决定的事 |
|---|---|---|---|
| Q1 | **480² 切图性能未实测**：同步切图 160² 实测 12–25ms，480² 开发机 133–583ms，iPad 读数"归 W4-06b 实测回填"，转场 ≤5s 红线在产线档可能被同步建场吃掉大半 | GLOSSARY「传送门阵」；world-edge-map T14 | 产线档的切图时序是否要改异步/分帧；过渡页揭幕闸是否够用 |
| Q2 | **任务链权威漂移**：item-crafting-design D11 仍写 12 步旧链，现行事实权威是源码 28 条表+测试 id 序列断言；设计稿未同步 | `docs/story-quest-research.md §1.1 订正/§7.2` | 新底座需求以哪版链为准；链长/步序是否算冻结口径 |
| Q3 | **glider（滑翔翼）疑似未完工**：q27 合成滑翔翼在链尾，但任务简报提示"glider 施工中"；本次未读 glider-spec | `_BRIEF.md`；story-quest §1.1 下标 27 | 滑翔翼玩法是否随迁、其飞行/受风规则需补需求 |
| Q4 | **雪原远处纹理沸腾（T13）未修**：双材质拆分（实心 mip/镂空禁用）"待实机分诊后实施" | world-edge-map T13 | 480² 全细节常驻后该问题是否仍在清单上 |
| Q5 | **东向"野心版 v2"改稿状态**：east-spec 有 2026-11-15 两次改稿记录（"已开放"/"野心版"），与 ADR 0011 增补的边界需确认哪版是终稿 | east-spec 改稿记录 | 镇郊外观终稿 |
| Q6 | **涌出/夜怪主题换怪待实机走查**：T11"待实机走查"标注仍在 | world-edge-map T11 | 边缘带主题夜怪是否定稿 |
| Q7 | **副本"整波重铺"与快照续局并存的近似**：会话内重进走整波重铺、关页走快照——两套语义是否统一，PO 是否接受 | den-nest D23 | 会话内重进行为 |

## 8. 覆盖清单（诚实标注）

| 来源 | 读取程度 | 说明 |
|---|---|---|
| `docs/adventure-maps-design.md`（29KB） | 全文 | 设计权威主源 |
| `docs/dimension-registry-design.md`（10KB） | 全文 | 全文 |
| `docs/nether-merge-design.md`（11KB） | 全文 | 全文 |
| `docs/adventure-shell-unification-design.md`（11KB） | 全文 | 全文 |
| `docs/den-nest-design.md`（53KB） | 结构+关键节（§0-§6 全读、§7.1 决策表全读、§7.5 部分读、§7.6 跳过——D21 已概括突变苦力怕） | §7.5 后半（宝箱链路细节）与 §7.6（模组转译取证）未逐行读 |
| `docs/world-edge-map.md`（11KB） | 全文 | 全文 |
| `docs/story-quest-research.md`（50KB） | 结构+关键节（§0/§1.1-1.7 全读；§2-§6 箱子/测试质量门禁/MC 参考只读结构） | 箱子机制细节归物品领域（R 其他） |
| `docs/mc-daylight-torch-design.md`（35KB） | 结构+关键节（§2-§8 全读；§1/§4 网格实现面/§9-§11 部分） | §4 材质注入按实现偶然处理 |
| `docs/minecraft-biome-research.md`（33KB） | 仅结构 | 结论已被 adventure-maps-design 引用吸收 |
| `docs/map-transition-research.md`（35KB） | 仅结构 | 同上，结论被引用吸收 |
| `docs/design/death-rescue-transition-visual-spec.md`（81KB） | 仅结构 | 需求面（零惩罚死亡政策）已提取；呈现细节归 R10 |
| `docs/design/town-entry-transition-visual-spec.md`（22KB） | 仅结构 | §A 需求面提取；细节归 R10 |
| `docs/world-edge-design/{n,s,w,e}-spec.md`（共 77KB） | 仅结构 | 主题/带宽/屏障口径经 world-edge-map 拍板记录提取；逐格渐变序列未读 |
| ADR 0005 / 0008 / 0011 / 0023 / 0024 / 0025 | 全文 | 0008 实为专注模式第六维度（与 R6 关系弱，仅登记）；0017（镇昼夜解冻）经 0011 修订注记间接覆盖，未读原文 |
| GLOSSARY 18 词条 | 逐词条读（grep 定位+局部 read） | 全部指定词条已读；个别超长词条（探险模式/怪物巢穴）尾部截断处依赖设计稿交叉印证 |
| `js/modes/adventure.js`（387KB→现 6417 行） | 头注释（1-80 行） | 按策略未进函数体 |
| `js/adventure-core.js`（289KB） | 跳过（头注释未单读） | 其口径经 maps/dims 头注释、GLOSSARY「探险核心」词条与设计稿覆盖——诚实标注为跳过 |
| `js/adventure-dims-core.js`（54KB） | 头注释（1-60 行） | |
| `js/adventure-maps-core.js`（44KB） | 头注释+图常量段（1-70 行） | |
| `js/adventure-spawn-core.js`（3KB） | 全文 | 短文件全文读 |
| `js/daylight-core.js`（9KB） | 头注释+常量表（1-45 行） | |
| `js/spinner-core.js`（3KB） | 头注释+前 30 行 | |
| `test/adventure*.test.js` ×7、`test/daylight*.test.js` | describe/it/test 标题 | mode/core 两文件只统计数量（331/150 条）未逐条读题；den/nether/maps/spawn/daylight/dims 标题已读 |

## 9. 给基线的摘要（≤15 行；综合者可能只读此节，务必精炼）

- **Core 需求清单**：
  `R6-FR-001/002/012` 确定性世界+出生小屋落地+按住蓄力挖掘+重进完整恢复 · `R6-FR-003` 死亡零惩罚回 home（政策可配）· `R6-FR-004/005` 床=时钟拨盘自选醒来+床边出生 · `R6-FR-006~010` 昼夜 20 分钟/夜怪环带光照门封顶/黎明清场/火把守家/巢穴节拍 · `R6-FR-013` 切场景清场契约 · `R6-FR-015/016` 四图+三维度、每图调色板 · `R6-FR-017~020` 边缘过渡带+越线白闪传送+回程门挪边+解锁屏障分级话术 · `R6-FR-021/022` 下界门合成放置踏入、无怪恒夜、分桶落盘 · `R6-FR-023~026/028` 黑巢+副本维度（七房谱系布防、5 轮波次、两日窗口+关页续局）· `R6-FR-029/030` 小镇维度恒开放白闪进出 · `R6-FR-031/032/034` 28 条任务链/不越级/解锁=任务点亮 · `R6-FR-039/042` 外扩居中多尺寸+存档布局对账。
- **最关键的 3 个数值口径**：一日 24000 tick=20 分钟、夜窗 [13000,23000)、夜怪 CAP=12（环带 24~40、2s/拍）；地图门站桩 2s 可反悔+遮罩全程 ≤5s+传送冷却 0.8s；副本波次 5 轮封顶、逐波 hp×1.25 封顶 2.75、伤害封顶 10。
- **本领域最大的 1 个开放问题**：产线 480² 档的切图同步开销在 iPad 上未实测，"切图 ≤5s"红线是否需要异步/分帧重建（Q1）。
