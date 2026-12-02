# R5 · 怪物指挥官（robot，编程解谜训练营） — 需求提炼（草稿 v0.1）

> **状态**：从旧项目（main `4fa622d`）提炼的**现有需求基线**，不是新项目的最终需求——PO 后续会修改与优化。
> **提炼日期**：2026-12-02 · **提炼人**：req-r5-robot · **领域编号**：R5
> **审计修订**：aud-camps，2026-12-02——抽查 15 条（✅13/⚠️1/❌1），修正 8 处（FR-021/022/024、§2 预算行、§8 两行、§9），新增 1 条（§7 Q8 dev=1 三营口径），移动 0 条（§6），调级 0 条。
> **口径**：见 [../README.md](../README.md) §提炼原则；模板见 [_TEMPLATE.md](_TEMPLATE.md)。

## 0. 领域一句话

编程解谜训练营（训练营家族第三员，id `robot`）：孩子在槽位队列里提前编排指令序列（点卡无拖拽、无循环），按「出发」回放看被控怪物从起点走到终点旗；100 关（4 带×25），把五维注意力训练嵌入棋盘机制与回放环节，复用训练营成壳（每日预算/三星/战利品/图章/村长主持/TTS 零文字/零惩罚）。设计权威 `docs/robot-program-design.md` **标注「已定稿已实施」（D1~D15 全拍板，T1~T5 全落地）**，但 2026-10-28 之后的大量真机调参（D10~D15 v7）已使代码与设计稿 §3/§4 的部分数值表脱节——**设计稿主体已定稿，难度曲线数值以代码（robot-levels.js paramsFor）为最新权威**，详见 §7。

## 1. 玩家可见行为需求（FR）

### 1a. 指令集与执行语义（确定性模拟、失败条件）

| ID | 需求陈述（玩家行为层面，可验证） | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R5-FR-001 | 孩子能用 4 种基础指令卡编排程序：前进、左转、右转、怪物特技（每怪一种）；v1 无循环/函数/条件 | Core | `docs/robot-program-design.md §3.1`（D3 拍板）、`js/robot-core.js:24`（CARDS='F','L','R','S'） | 「再来一次」重复卡留二期；无循环是研究一致结论（KIBO N=64「指令越少表现越好」） |
| R5-FR-002 | 每种怪物有一张专属特技卡，语义随怪物包不同：苦力怕「炸」开 1 格软障碍（炸后原地打盹 2 回合吞掉任何卡）；铁傀儡「砸」碎前方软障碍；蜘蛛「爬」上 1 格高台；小鸡「滑翔」飞越 1 格水面（普通前进遇水=落水失败） | Core | `docs/robot-program-design.md §3.2`、`js/robot-core.js:341-370`、GLOSSARY「指令模拟器（RobotCore）」 | 特技空放（没得炸/砸）= 耸肩不罚（零惩罚，`js/robot-core.js:367`） |
| R5-FR-003 | 障碍分软硬两档：软障碍（木板箱）可被炸/砸清除，硬障碍（石墙）必须绕行；孩子需判断「能不能拆」 | Core | `docs/robot-program-design.md §3.2`、`js/robot-core.js:20`（CELL.SOFT/HARD/WATER/GOAL/LEDGE） | 软硬混用是抑制控制判别载体（研究 §4.4） |
| R5-FR-004 | 回放是逐卡执行的确定性模拟：同一段程序在同一棋盘上必产生同一结果与同一动画账本；程序失败（撞墙 bonk/落水 splash/步数用完没到 out）时怪物**倒着走回起点**（倒放回滚+滑稽音效），不做瞬间重置 | Core | `docs/robot-program-design.md §2`（确定性重放红线、D7）、`js/robot-core.js:392-408`（simulate→trace）、`js/robot-world.js:10-14`（rollback） | 失败零惩罚：卖萌+村长安抚话术，免费无限重试 |
| R5-FR-005 | 回放时程序条当前卡 LED 式高亮，与怪物位置逐步强绑定（孩子逐卡追踪=持续警觉训练）；已到旗后多余卡全部空转（安全失败，怪物不出棋盘外） | Core | `docs/robot-program-design.md §5`、`js/robot-core.js:375`、测试「程序再长怪物也不出棋盘外」 | |
| R5-FR-006 | 编辑即调试：点槽位上的卡=移除（pop 音效，无限撤销），点托盘=追加；无拖拽（点选搬运） | Core | `docs/robot-program-design.md §2`、GLOSSARY「怪物指挥官（RobotMode）」 | 与合成面板「无拖拽」拍板同款口径 |
| R5-FR-007 | 整段规划模式下，「出发」按钮在程序为空时禁按（按钮锁=抑制控制训练）；带0 教学关为「直接驱动」：点一张卡怪物立即走一步，无按钮锁 | Core | `docs/robot-program-design.md §2/§5`（D4）、`js/robot-core.js` tut parCap 分支、`js/modes/robot.js:716`（stepOnce） | Robot Turtles「放完才能跑」一手机制 |
| R5-FR-008 | 三类特殊关卡形态：解码关（预置程序缺最后 1 张卡，孩子看演示补上）；找错关（预置含 1 处错误的程序，看失败回放找出修好）；双怪接力关（程序条分两色段，A 段铁傀儡方言/B 段苦力怕方言，交接格高凸显——徽章+光柱+TTS「换苦力怕啦！」） | Important | `docs/robot-program-design.md §4`、`js/robot-levels.js:193-219`（presetFor/debugPresetFor）、`js/robot-levels.js:58-71`（kind 模板） | decode 预置=最短解去尾卡；debug 预置=最短解中段换一张必坏卡；接力=规则切换载体（DCCS：高凸显线索+低切换频率） |
| R5-FR-009 | 带2 演示复现关：怪物先亲自走一遍最短解（脚印逐格亮起），演示完脚印随难度加速淡出（淡出秒数随 tier 递减），孩子凭记忆编程 | Important | `docs/robot-program-design.md §5`（D5）、`js/robot-levels.js:176-177`（previewSec 曲线） | 视空记忆主载体；2026 Corsi 研究：3D 具身演示优于 2D 快闪 |
| R5-FR-010 | 带2 起托盘低概率出现「陷阱卡」（闪亮的宝箱卡，排进去白费一槽转圈），概率随难度渐进上升且封顶 30% | Important | `docs/robot-program-design.md §5`、`js/robot-levels.js:178`（trapRate） | 抑制控制进阶；教学关无陷阱 |
| R5-FR-011 | 带3 部分关卡场上出现 1~2 面假旗（纯装饰无害，真旗有光柱），孩子需辨认真终点 | Nice | `docs/robot-program-design.md §5`、`js/robot-levels.js:179`（decoy） | 干扰控制「无关无害」降档入场 |
| R5-FR-012 | 出生朝向恒向东（画面右），「前进」的走向俯视角一眼读懂；棋盘西起东终，终点有悬浮金杯贴片与木偶脚下朝向箭头 | Core | `docs/robot-program-design.md D10/D11`、`js/robot-core.js:49-54`、`js/robot-world.js:60-64` | 真机反馈产物；金杯/箭头像素贴片（方块杯退役） |

### 1b. 关卡与难度曲线

| ID | 需求陈述 | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R5-FR-013 | 100 关 = 4 带 × 25 关，带主题递进：带0「跟着走」（直接驱动+解码）→ 带1「排程序」（整段规划+特技解锁）→ 带2「记忆与找错」（演示复现+找错+陷阱）→ 带3「大护送」（双怪接力+假旗+boss） | Core | `docs/robot-program-design.md §4`、`js/robot-levels.js:58-71`（逐带 kind 模板测试钉住） | |
| R5-FR-014 | 每关 = 4 块棋盘谜题（试次），通过 = 解答 ≥3/4；单关 2~3 分钟 | Core | `docs/robot-program-design.md §4`、`js/robot-levels.js:223-225` | 0.70 训练带同源 |
| R5-FR-015 | 三星口径：⭐通关（≥3/4）；⭐⭐全对（4/4）；⭐⭐⭐全对且 ≥3 块打到 par 预算（指令数 ≤ BFS 最短解+1） | Core | `docs/robot-program-design.md §4`（D8）、`js/robot-levels.js:229-235` | Cargo-Bot/Lightbot「优雅解」口径 |
| R5-FR-016 | 怪物包解锁制：带0 苦力怕（炸）→ 带1 第 9 关起铁傀儡（砸）→ 带2 前 8 蜘蛛（爬）接 8 小鸡（滑翔）再交替 → 带3 relay 关接力、其余全铁傀儡；解锁首关只给 1 个特征（一包只教一个新语义） | Core | `docs/robot-program-design.md §3.2`、`js/robot-levels.js:81-86`（轮换表）、`js/robot-levels.js:170-172` | 带3 苦力怕退出（v7：boom 预算数学装不下） |
| R5-FR-017 | 难度主轴=程序长度（槽位上限 1/6→8→9→10 分带递增，v7 口径），棋盘尺寸为次要轴（3×3~7×7 让步）；转弯数爬坡且跨带不回降（带0 1→2 转、带1 boom 1/smash 2、带2 2→3、带3 恒 3），全游戏仅第一关第一盘是纯直线 | Core | `js/robot-levels.js:108-184`（paramsFor v7）、`js/robot-levels.js:126-140`（D15 v6/v7）、GLOSSARY「怪物指挥官」 | **注意：设计稿 §4 的槽位曲线 4→6→8→10 已被 v4~v7 真机迭代调整为 1/6→8→9→10，par 阶梯 5→6→8→9→10 逐关只升不降**——以代码为准，见 §7 Q1 |
| R5-FR-018 | 同一关 4 块棋盘的最短解指令串互不重复（盘位风味错开+确定性重试防重）；生成即保证可解且 par ≤ 槽位预算、特技关最短解必含特技卡（出题三闸：预算/教学/形状，装不下静默降档） | Core | `js/robot-levels.js:242-326`（boardFlavor/mkBoardUnique）、`docs/robot-program-design.md D12/D13` | v7 用户红线「同关 4 盘不要重复」 |
| R5-FR-019 | 出题全确定性：同 seed 同棋盘（RandCore.seedAt 派生，零 Math.random），生成的棋盘必有 BFS 最短解 | Core | `docs/robot-program-design.md §2/§6`、`js/robot-core.js:42-44`、测试「200 种子全可解」 | 确定性重放红线 |
| R5-FR-020 | 前沿制：孩子按序解锁关卡（前沿=首个无星关），不能跳关 | Core | `js/modes/robot.js:10-11`（robotFrontier）、D9 | |

### 1c. 训练营壳接入（预算/图章/结算）

| ID | 需求陈述 | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R5-FR-021 | 训练营类模式：全屏接管、无菜单页、不计儿童时限（gated:false）、无 BGM（mood:'none'，只有 TTS + 音效）；独立每日预算 6 关 / 25 分钟，额度尽→锁定文案「明天再来」；只认连续在场的真实训练时长入账（后台挂机不灌） | Core | `docs/robot-program-design.md §6`（D1）、`js/mode-registry.js:28`、`js/daily-budget.js:38-39`、`js/modes/robot.js:66-74,101-109` | **ROBOT_DAILY_LEVELS=6 / ROBOT_DAILY_MIN=25**（审计修正：原稿写 20 且自认"未核对文件原文"——代码 2026-11-14 已随三营统一 +5，D1 的"20 分钟"与 GLOSSARY 均为旧值）；跨切权威 R1-FR-016/021/023 |
| R5-FR-022 | 三营轮换放行：每天按轮换表（robot→focus→math 按日期天序）只放出一个今日营，未放行的营在主菜单彻底隐藏；今日营 6 关全做完+总用时 ≤8 分钟+平均正确率 ≥80% 时，当天解锁一个奖励营（剩余两营二选一），一天至多 2 营 | Important | GLOSSARY「训练营轮换」词条（`GLOSSARY.md:347`）、docs/camp-rotation-design.md、`js/camp-rotation-core.js:19-57`（CAMP_ROTATION_ORDER/REWARD_MAX_MS=8min/REWARD_MIN_ACC=80/evalReward） | 2026-10-28 上线日=robot；只改「开不开门」不碰防沉迷红线；**跨切需求，权威 R1-FR-028~030**（本条只是 robot 侧复述，综合者取 R1） |
| R5-FR-023 | 结算：过盘/过关后星显+战利品入包+图章落账，自动续程回地图页（自动续程 4500ms，TTS 更长是刻意）；战利品掷骰=每块答对棋盘 p=0.45（2 成稀有），boss 答对 ≥3 追加稀有保底，教学关（tut/decode）豁免不掷 | Core | `js/modes/robot.js:98-99,777`、`js/robot-levels.js:328-352` | |
| R5-FR-024 | 战利品按怪物包主题化（苦力怕→火药系、铁傀儡→铁锭系、蜘蛛→线系、小鸡→羽毛系），进共享背包（只产出不消耗）；满包 toast 每关至多一次 | Important | `docs/robot-program-design.md §8`、`js/robot-levels.js:330-335`、`js/modes/robot.js:83-96` | ADR 0002 共享背包；⚠️ 代码按**带**取池（`ROBOT_LOOT[band]`，`:342`）而非按包——带1 前 8 关是苦力怕却掉铁锭系、带3 relay 关掉铁锭系；"按包主题化"是设计意图，新底座若要严格按包需改取池键 |
| R5-FR-025 | 独立图章一本：当日 ≥1 关盖普通章（图案三选一自选），满 3 关大章；达成线表二期再填（表空时仪式块恒空、进度行不预告奖励） | Important | `js/robot-levels.js:378-384`、`js/modes/robot.js:117-120` | 不与 focus/math 共用账本 |
| R5-FR-026 | dev 预览通道：URL `?dev=1` 全程只读试玩——不写星表/不推前沿/不计每日预算/零战利品，日限锁屏可绕过；动机是前沿制+日限下家长查后续内容需要旁路 | Important | `docs/robot-program-design.md D14`、`js/modes/robot.js:111-115,344,391,460`（ROBOT_DEV_PREVIEW） | 零落盘故不碰 D9 跳关红线；**三营口径不一致**：focus/math 的 dev=1 存档照常写（R1-FR-050），且本旗标直读 location.search 未走 config.js 的 DEV——见 Q8 |
| R5-FR-027 | 加关纪律（D9 用户拍板）：新增关卡必须被从头玩到——追加式扩容不升版本位（星表按关号对位保留，前沿自然推进）；插入/重排/删改编排必须升存档版本位→星表清空从头玩；图章/战利品/家长日志两条路都保留 | Core | `docs/robot-program-design.md D9`、`js/robot-levels.js:52-57,354-376` | 「重玩不是惩罚，是保护收藏回路」 |

## 2. 规则与数值（需要保留的设计口径）

**指令集语义**（`js/robot-core.js:20-27`，设计稿 §3.1/§3.2）：

- 卡：`F` 前进 1 格 · `L`/`R` 原地转向（左转=dir+3 mod 4）· `S` 怪物特技 · `X` 陷阱卡（转圈白费一槽）。朝向 E=0 顺时针。
- 格型：地面 / 软障碍（可炸可砸）/ 硬障碍（必绕）/ 水（普通前进=落水）/ 旗 / 高台（爬才可上）/ 界外。
- 特技：boom 炸软障碍+打盹 2 回合（打盹吞掉任何卡）· smash 砸软障碍 · climb 上高台 · glide 过水面。特技空放=「nothing」不罚。
- 意图全集：move/turn/skill/win/bonk/splash/nap/spin/nothing/idle；win 后多余卡全 idle。
- 结束状态：win / bonk（撞墙）/ splash（落水）/ out（步数用完没到）。

**关卡数值**（`js/robot-levels.js paramsFor`，**v7 现行口径，与设计稿 §4 有出入**）：

| 带 | kind 分布 | 槽位上限 | par 预算阶梯 | 转弯 turnsMin | 棋盘尺寸表 |
|---|---|---|---|---|---|
| 带0 | 6 tut + 4 decode + 14 normal + boss | tut 1 张/其余 6 | 5（1 转）/6（2 转）→…阶梯 5→6 | 1（tut k0-2）→2（k3+） | 4~5 ×4~5 |
| 带1 | 全 normal + boss（k0-7 boom 教学期） | 8 | 6→…→8 | boom 1 / smash 2 | 5~6 |
| 带2 | 每 3~4 关混 1 debug + boss | 9 | 8→…→9 | 2（k<15）→3 | 6~6 |
| 带3 | 后半混 8 relay + boss | 10 | 9→…→10 | 恒 3 | 7~7 |

- tier = band×5 + ⌊k/5⌋ + 1，顶格 19。
- 特征量：包解锁首关 1 个，之后 1~2 随 tier；带0 特征量全 0（封印特技卡）。
- 演示淡出 previewSec：带0/1 恒 0（教学不消退）；带2 起 debug 恒 8s，其余 max(3, 8−⌊t/4⌋)。
- 陷阱率 trapRate：带2 起 min(0.3, 0.05×(t−9))；假旗 decoy：带3 min(2, ⌊t/8⌋)。
- boom 关棋盘宽钳到 slots−2（boom 代价恒 +3 卡：S+打盹吞 2）。
- 种子：ROBOT_SEED_BASE=20261028，boardSeed=seedAt(base, levelIdx, boardIdx)；mkBoardUnique 重试用小基数派生（严禁大数溢出 2^53）。
- 战利品：答对盘 p=0.45 掷一次、20% 稀有、boss ≥3 保底稀有、tut/decode 豁免。
- 存档：`robot_camp_save`，v=1，`{v, stars, stamps, stampClaimed, stampKind, log}`（log 滚动 90 天）。
- 预算：ROBOT_DAILY_LEVELS=6 / ROBOT_DAILY_MIN=**25**（`daily-budget.js:38-39`，2026-11-14 三营统一 +5；D1/GLOSSARY 的 20 为旧值）；轮换评估=6 关全做+≤8 分钟+acc ≥80%（`camp-rotation-core.js:22-23`）。
- 回放节奏（真机调参，`js/robot-world.js:43-46`）：move 380ms/卡、turn 220、bonk/splash 650、skill 800、nap 900、win 900、spin 600、倒放 300；怪物 Q 版 scale 0.6、步速 2.6 格/秒；相机俯角 −0.68。

## 3. 反馈与观感需求

- **回放是奖励时刻也是训练时刻**：怪物走路动画+每步音效+程序条当前卡高亮（Cubetto 槽位 LED 范式）——孩子的程序「活」起来。
- **失败表演化**：倒放回滚+滑稽音效；撞墙摇头晃脑+bonk 音；落水 splash；零惩罚、零倒计时。
- **零文字**：指令卡=图标（BTN_PIX 字符画）+固定色+TTS 念名三编码（「前进！」「左转！」）；图卡 TTS 点名。
- **话术**：过程性表扬表（夸方法与努力：「你想清楚了才下指令」「改一个指令就成功了，你会调试啦」）+中性安慰表（「没关系，怪物撞了一下不疼，我们改改指令」）；训练师村长（chiefFace）主持开场/规则/安抚；SpeechKit cancel-then-speak 并句。
- **棋盘可读性**（真机拍板）：起点蓝羊毛/终点红羊毛+悬浮金杯贴片（浮动+摇摆）；木偶脚下朝向箭头 decal（俯视角读得出朝向）；观景台让程序条不遮盘。
- **UI 形态**：大按钮、触屏目标、无文字依赖（css 纪律同 focus.css）；怪物 Q 版化 0.6 缩放（呆萌）；固定俯角相机看整盘。

来源：`docs/robot-program-design.md §2/§3.1/§6`、`js/robot-world.js:34-64`、`js/modes/robot.js:48-64`。

## 4. 持久化与进度

- 存档 `robot_camp_save`（SyncDB.slot，家族第三员 prefix 'r'）：`{v, stars:{关i:星数}, stamps:{日期:当日关数}, stampClaimed, stampKind, log:{日期:{band:{acc,n,par}}}}`；log 滚动 90 天裁剪（家长面板数据源）。
- 存档单一写入点 `robotSettleSave`（星表/图章/家长日志）；前沿=派生值（首个无星关）不持久化。
- 迁移（migrateRobotSave）：v≠当前版 → 星表一次性清空（关号语义变化的 D9 纪律）；图章/战利品/日志按日期记账原样保留；v=当前版只做幂等修形。
- 共享背包（ADR 0002）：robot 是只产出的新消费方，不自开存档键。
- 家长面板：分带正确率矩阵、par 达成率单列、近 7 日趋势迷你图、CSV 导出；**只报过程指标**（不报智商/能力结论）。
- 每日预算账本走家族单键（ADR 0001）；三营轮换独立账本 `camp_rotation_save`（午夜翻转）。

来源：`docs/robot-program-design.md §8`、`js/robot-levels.js:354-376`、`js/modes/robot.js:183-264`、GLOSSARY「训练营轮换」。

## 5. 非功能需求

- **确定性**：出题与指令模拟全纯函数，同 seed 同棋盘同结果（RandCore 全程，禁 Math.random）；陷阱骰/战利品骰也走派生种子。确定性重放是可测试红线（200 种子断言、500 随机卡序列安全失败）。
- **性能**：单关 2~3 分钟、每关 4 盘独立小场景（≤32×32 场景纪律），装场退出清场，与建造/探险世界零互写；iPad5 预算同家族。
- **可测试性**：判定与模拟（robot-core）、关卡数值（robot-levels）零 THREE/零 DOM，有同名 node 单测；世界宿主「只演不算」（判定与账本单份在 RobotCore）；THREE/DOM 全惰性（顶层零执行，Node vm 可安全加载）。
- **可维护性红线**：robot-levels 是关卡数值唯一权威（par 第二实现不许写进世界宿主或关卡库）；kind 编排有逐带模板测试防漂移；注册表三重命名断言覆盖。
- **儿童安全**：训练营类 gated:false 不计儿童时限，但受每日预算+三营轮换防沉迷约束；零惩罚、零倒计时、零文字依赖；宣称口径只说「练习规划顺序、路径记忆与按规则行动」，**不宣称**提升智商/治疗/编程游戏提升执行功能（CAL-ScratchJr RCT 无显著正效应）——教学关/解码关是训练效果的承载件不是装饰（脚手架=效应量调节变量）。

来源：`docs/robot-program-design.md §2/§6/§8/§9`、GLOSSARY「指令模拟器」「棋盘世界宿主」。

## 6. 「需求」vs「实现偶然」判别

| 真需求（应随迁到新底座） | 旧底座带来的实现偶然（不应束缚新底座） |
|---|---|
| 确定性重放：同 seed 同棋盘、同指令序列同终局（含失败账本）——单测红线 | 种子实现用 RandCore.seedAt 整数派生与 2^53 精度纪律（Godot 可用自己的确定性 RNG） |
| 逐卡回放+程序条当前卡高亮强绑定（持续警觉训练载体） | 程序条用 DOM 槽位队列实现（新底座用 Control 节点即可） |
| 点选搬运（点卡入槽/点卡移除）、无拖拽——是拍板口径不是 DOM 限制 | 编辑器具体 DOM id/class、prefix 'r' 拼命名约定 |
| 失败倒放回滚的表演化处理（逐步还原+滑稽音效，非瞬间重置） | 倒放 trace 用 simulate 逐意图数组驱动（新底座可用自己的动画状态机） |
| 出题三闸（预算 par≤槽位 / 教学 S 承重 / 形状转向足额）与「生成即可解」保证 | mkBoard 的游走/路点刻路具体算法与 80 次重试细节（只要「可解+预算+转向」三性质成立即可） |
| 槽位上限曲线、par 阶梯、转弯爬坡、陷阱率/淡出秒数等数值口径（§2 表） | 关卡参数写成 paramsFor 函数还是数据表（Godot 用 Resource 更自然） |
| 加关纪律 D9（追加不升版本位/重排必清星表）与前沿制 | 存档键 `robot_camp_save` 字段形状与 SyncDB 槽位机制 |
| 零惩罚话术原则、过程性表扬/中性安慰双表 | 话术的具体中文文案（可沿用但属内容非结构） |
| 五维嵌入机制映射（按钮锁/演示淡出/陷阱卡/双怪方言/假旗） | BFS 最短解的 stateKey 具体编码、 intending 数组的 10 种意图命名 |
| 宣称诚实边界（只说练习规划/序列/按规则行动） | 「引擎层零改动」「一文件一模块」的旧架构分层（Godot 有自己的场景组织） |

## 7. 开放问题 / 模糊点（给 PO）

| # | 问题 | 现状证据 | 建议 PO 决定的事 |
|---|---|---|---|
| Q1 | **设计稿 §3/§4 数值与代码脱节（候选 vs 已实现的更大差距在「文档滞后」而非「功能未做」）**：设计稿槽位曲线 4→6→8→10、par 阶梯带均 4.1/6.0/7.8/9.8、直线盘 114/400 留教学段——但代码 v4~v7 迭代后槽位=1/6→8→9→10、par 阶梯 5→6→8→9→10、全游戏仅第 1 盘直线、带3 苦力怕退出、同关防重红线、v6「难度提升一档」 | `docs/robot-program-design.md §4/D15 v4-v4 段` vs `js/robot-levels.js:117-158,296-326` | 新基线以哪个为准？建议：以 robot-levels.js v7 现状为基线，并把 design 文档 §4 数值表整体重写 |
| Q2 | 设计稿标注「已定稿已实施（D1~D9 拍板）」但 D10~D15（含 v2/v3/v4/v6/v7 五次同日/跨日修订）属真机迭代追加——文档地图口径「设计候选待拍板」与文内「已定稿」矛盾 | `docs/robot-program-design.md:8` vs `:83,174-179` | PO 确认 D10~D15 是否全部追认为正式设计（建议：是，全部有测试钉住） |
| Q3 | 图章达成线表为空（「二期再填」，奖励领取仪式二期） | `js/modes/robot.js:117-120` | 二期要不要做？不做则图章只是日历记录无奖励回路 |
| Q4 | 带0 decode 关 preset 可能出不了题（最短解 <2 卡时该盘换下一盘），decode cap3 曾数学锁死直路——v7 后 decode 槽位/预算已改，此兜底路径是否仍会触发未验证 | `js/robot-levels.js:193-201` | 抽样验证 100 关 decode/debug 全部能出题，否则简化兜底 |
| Q5 | 「预测下一格」问句、重复卡（再来一次）、逆直觉步骤（绕路）均明确留二期/7 岁档 | `docs/robot-program-design.md §2/§4/§5` | 新基线里保留二期清单还是砍掉 |
| Q6 | 三营轮换（GLOSSARY「训练营轮换」）是家族级需求但不在 robot-design.md 内——归属 R5 还是单独领域，综合者需定 | `GLOSSARY.md:348`、docs/camp-rotation-design.md | 建议综合者把轮换提为跨营（R3/R4/R5 共享）需求 |
| Q7 | CameraRig 无人机镜头、观景台 dz=4/lift=3、相机 back=5 等观感参数是真机调参产物，Godot 相机体系不同，数值不必照搬 | `js/robot-world.js:54-64` | 新底座只保留「固定俯角看整盘+程序条不遮盘」目标，数值重调 |
| Q8 | **dev=1 三营口径不一致**（审计新增）：robot 的 `?dev=1` 是只读预览零落盘（D14），focus/math 的 dev=1 只旁路预算/解锁、**存档照常写**（dev-mode-design D2、R1-FR-050）；robot 旗标还直读 location.search 绕过 config.js 的 DEV（"全游戏唯一口径"） | `robot.js:111-115` · `focus.js:297` · `math.js:126` · `config.js:90` · R3 §7 Q13 | 同一 URL 参数两种语义；新底座统一（建议：只读预览拆成独立 `?preview=1`，dev 保持"照常写"以免破坏家长面板/图章全链验收） |

## 8. 覆盖清单（诚实标注）

| 来源 | 读取程度 | 说明 |
|---|---|---|
| `docs/robot-program-design.md` | 全文 | 设计权威；§4/D15 段超长行截断处（v4 修订尾部）未逐字读完 |
| `docs/robot-program-research.md` | 结构+关键节 | 只读 §0 结论速览 + §1.0/§1.1 头部（392KB 级，结论节已带足证据链） |
| `GLOSSARY.md` | 词条定位 | 「怪物指挥官（RobotMode）」「指令模拟器（RobotCore）」「棋盘世界宿主（RobotWorld）」「训练营轮换」四词条全文 |
| `js/modes/robot.js`（991 行） | 头注释+分段注释+局部函数体 | 头注释五要素+20 个分段标记+话术/预算/图章段函数体 |
| `js/robot-core.js`（461 行） | 头注释+分段+关键函数体 | 出题/模拟/BFS 三段全读（指令集语义必须逐字核对） |
| `js/robot-levels.js`（461 行） | 头注释+分段+函数体大半 | 编排/paramsFor/预置/三星/战利品/存档全读；图章薄委托段只读注释 |
| `js/robot-world.js`（663 行） | 头注释+分段注释+参数表 | 回放驱动函数体未读（头注释 interface 已完整） |
| `js/camp-kit.js` | grep | grep 'robot' 零命中——CampKit 是家族通用件，robot 差异点全部住在 modes/robot.js 的实例化参数里（prefix 'r'/autoMs 4500/预算注入），无 robot 专属分支 |
| HopWorld 复用确认 | grep | robot 全部文件 grep 'HopWorld' 零命中——**不复用** hop-world-core，棋盘是独立小场景轨 |
| `test/robot-core/levels/world.test.js` | 测试头注释+局部 | node:test 无 describe/it，改读文件头覆盖清单注释（信息等价）；world.test.js 仅确认桩存在 |
| `js/mode-registry.js:24-33` | 头注释 + 三营行（审计扩读） | `{id:'robot', …, gated:false, page:false, mood:'none'}`；头注释 10-12 行写明 mood 字段是"模式情绪的唯一权威、每行必声明、test 逐行断言"——**"无 BGM"是拍板口径（跨切权威 R1-FR-016/021）**，非实现现状 |
| `js/daily-budget.js:32-39` | **审计直读**（原稿未读、数值取自 design 注释致错） | 三营常量同为 6 关 / **25** 分钟（2026-11-14 +5 拍板注释在 32 行）；FR-021 已据此修正 |
| `js/camp-rotation-core.js:19-57` · `js/config.js:90` · `js/main.js:74,191` | **审计补读**局部 | 轮换序/奖励判据常量；DEV 全游戏唯一口径与 dev 下预算/卡显旁路（Q8 依据） |
| index.html 接线 / css/robot.css | 跳过 | 实现偶然，不涉需求 |
| docs/adr/*.md（robot 相关） | 跳过 | design §7 已引用 ADR 0001/0002 结论，无独立 robot ADR |

## 9. 给基线的摘要（≤15 行；综合者可能只读此节，务必精炼）

- **Core 需求清单**：
  - `R5-FR-001~003` 四原语指令卡+每怪一特技（炸/砸/爬/滑翔，打盹代价）+软硬障碍两档，无循环。
  - `R5-FR-004~005` 确定性逐卡回放+卡拉OK高亮，失败倒放回滚零惩罚（win/bonk/splash/out 四态）。
  - `R5-FR-006~007` 点选编辑（无拖拽、无限撤销）+出发按钮锁；带0 直接驱动起步（防挫败阶梯）。
  - `R5-FR-012` 出生恒东向+终点金杯+朝向箭头（俯视角可读）。
  - `R5-FR-013~017` 100 关 4 带递进（直接驱动→整段规划→记忆找错→双怪接力）、每关 4 盘过 3、三星=通关/全对/par 预算、程序长度主轴爬坡。
  - `R5-FR-018~020` 同关 4 盘指令防重、生成即可解且三闸约束、出题全确定性、前沿制不跳关。
  - `R5-FR-021` 训练营壳：全屏接管、无 BGM、独立预算 6 关/25 分钟、不计儿童时限。
  - `R5-FR-027` 加关纪律 D9：追加不升版本位、重排必清星表。
- **最关键的 3 个数值口径**：每关 4 盘过 ≥3；三星第三星=指令数 ≤ par+1 且 ≥3 盘；每日 6 关/25 分钟（2026-11-14 由 20 上调，三营同值，D1/GLOSSARY 为旧值）+轮换（≤8 分钟 & acc ≥80% 解锁奖励营）。
- **本领域最大的 1 个开放问题**：设计稿 §4 数值表已被 v4~v7 真机迭代调整（槽位/par 阶梯/直线盘/包轮换），新基线必须以 robot-levels.js v7 为准并重写文档（Q1/Q2）。
