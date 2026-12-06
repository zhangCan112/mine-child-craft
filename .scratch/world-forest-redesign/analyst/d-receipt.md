# 需求线文档修订回执 · D-1 / D-3（2026-11-30）

> 岗位：business-analyst · 工作目录 `E:\my-craft-demo` · 基线 main @ be6723b · **零代码改动 · 未 commit**（提交由 scrum-master 统筹）· D-2（MISSION / GLOSSARY）不在范围、未触碰 · GLOSSARY.md 只查不写。

## 0. 状态一览

| 件 | 落点文件 | 结果 |
|---|---|---|
| D-1 | `docs/story-quest-research.md` | 已订正（+90 / −10 行）：文头订正注记 1 行 + §1.1 现行 28 条全表 + 9 处行内订正标记 + 新增 §7 订正对照表 |
| D-3 · K 复用行编号 | `docs/design/town-prefab-specs.md` | 已补（+18 行）：新增 §2.4，`P-K01`~`P-K06` → `PF_ROWS` 行对照表 + 订正注记 |
| D-3 · 路标石 3 新主题 | 无既有权威文档 | **未动任何文件**：落点只在设计稿自身（主稿 §0.4 #6 · 附录一 F.1 `N-K04` / G.2），如实说明见 §3 |

**先报一条与任务文本不符的事实**：主稿 §8.1 #9 / §11.2 D-1 与任务文本都写「源码 `ADV_QUESTS` 是 27 条」，源码实读是 **28 条**（`ADV_QUESTS.length === 28`，两份单测锁定【test/adventure-core.test.js:1623、test/adventure-mode.test.js:2737】）。链尾 id 是 `q27`，但终章 `finale` 不带编号、夹在 q15 与 q16 之间，所以数组长比链尾编号多 1。按「以源码为准」，文头订正注记写成「按源码 `ADV_QUESTS` 28 条订正」并写明与主稿的出入；主稿本身的「27 条」未改（不在本任务范围，见 §5 未决项 1）。

## 1. 开工前核查

- `git status` / `git diff`：两目标文件开工前干净，无他线未提交改动。
- 他线未提交改动（**未触碰**）：`docs/README.md`（「菜单与入口」行追加触屏框架页索引）、`docs/menu-ui-design.md`、`.opencode/*`、`.scratch/*` 等。
- `js/adventure-core.js`、`js/modes/adventure.js`、`js/prefab-kit.js`、`test/adventure-*.test.js` 工作区干净 → 源码实读 = HEAD be6723b（与设计定稿同一提交，即定稿落库当天源码已是 28 条）。

## 2. D-1 · `docs/story-quest-research.md`

### 2.1 核对结论（先于修订）

- **条数**：静态计数（`const ADV_QUESTS = [` 起至 `];`，js/adventure-core.js:3939-4067）得 28 个 `{id: …}`；`node --test test/adventure-core.test.js` 149 pass / 0 fail / 1 skip（含 `length === 28` 断言）。
- **构成**：主线 15 步 + 终章（下标 15）+ 远征章 11 条（q16~q26：家园引导 1 + 沙漠 / 雪原 / 沼泽各 3 + 巢穴宝箱 1）+ 滑翔翼 q27（链尾追加）。
- **q1**：`goal: '砍树收集 5 根原木'`、`target: 5`、`check` 为 `collect_log ≥ 5`【js/adventure-core.js:3940-3943】。
- **与原文的差异不止任务点名的两处**（12 步 + 终章、q1 3 根），逐项核出：
  1. v2 插了 3 步：`q4_chest` 箱子步（合成 + 放下 + 打开）、`q5_sapling` 树苗步、`q14_fight` 战斗教学步；原 4~12 步与终章下标整体后移。
  2. 终章之后追加远征章 11 条 + 滑翔翼 1 条；前 16 条序不变（老档 `step` 不回退）。
  3. 终章不再是表外：通关后 `step = 16` 指向 `q16_plaza`，终章句并句远征引导；表外上界 28【js/modes/adventure.js:5508-5525、5785】。
  4. 计数键五类 → 主线七类（增 `open_<站点>`、`kill_mob`）+ 远征章四类（`visit_` / `chest_` / `throw_` / `kill_<怪种>`）；`ADV_MINE_TALLY` 增仙人掌【js/adventure-core.js:3922-3927、3929-3935、4013-4015】。
  5. 放置挂点「只有两行」→ 四行（增 `place_chest`、`place_sapling`），现挂点在 `advPlaceKit` 的 `onPlaced` 回调【js/modes/adventure.js:3891-3904】。
  6. 原文全部【文件:行号】已漂移（如 `advQuestTick` 971-993 → 5494-5534；`advTally` 925-929 → 5429-5433）。
  7. 单测断言：13 元素 id 序列 → 28 元素 deepStrictEqual【test/adventure-mode.test.js:2735-2752】。

### 2.2 修订清单（行号为修订后的新行号）

| # | 位置 | 改了什么 | 依据 |
|---|---|---|---|
| 1 | 文头 :6 | 新增一行订正注记：按源码 `ADV_QUESTS` 28 条订正（森林重规划定稿 §8.1 #9 / §11.2 D-1 转呈）；声明 §0~§6 是 2026-10-23 快照不逐句回改；写明主稿「27 条」与源码的出入 | 主稿 `docs/design/world-forest-redesign-spec.md` :1367、:2135；test/adventure-core.test.js:1623 |
| 2 | §0 #1 :10 | 行内标记：现行 28 条的构成 + 表位置 3939-4067 | js/adventure-core.js:3929-3938 |
| 3 | §0 #7 :16 | 行内标记：v2 已把 q1 提到 5 根（即本条「5 原木才稳」口径） | js/adventure-core.js:3936-3937 |
| 4 | §1.1 标题与导语 :25-27 | 标题改为「v1 快照（十二步 + 终章）与现行表」；加订正导语说明两张表的关系。**v1 表本体原样保留** | — |
| 5 | §1.1 话术段 :47 | 两处行内标记：步 1 hint 现「捡回 5 根原木哦」；计数键现为主线七类 + 远征章四类 | js/adventure-core.js:3941、3929-3935、4013-4015 |
| 6 | §1.1 设计权威段 :49 | 行内标记：D11 清单仍写 12 步未随 v2 更新；现行事实权威是源码表 + 单测 id 序列断言；D11 修订不在本次范围 | docs/item-crafting-design.md:380-381 |
| 7 | §1.1 第二张表 :51-83 | **现行 28 条全表**（现行下标 / 序 / id / icon / goal / target / 计数键 / check / 相对 v1）+ 章节划分与三处语义变化（下标移位、终章不再表外、计数键扩类） | js/adventure-core.js:3939-4067 逐条实读 |
| 8 | §1.2 放置挂点行 :97 | 行内标记：现为四行，挂点在 `advPlaceKit.onPlaced` | js/modes/adventure.js:3891-3904 |
| 9 | §1.5 :119 | 行内标记：钻石步现为第 15 步 `q15_diamond`，仪式与任务步无关的口径不变 | js/adventure-core.js:4000-4003；js/modes/adventure.js:5444-5449 |
| 10 | §1.6 :123 | 行内标记：终章下标 15；通关后 `step = 16` 接远征章首条；表外上界 28 | js/modes/adventure.js:5508-5525 |
| 11 | §4.2 导语 :236 | 订正导语：本节行号与「13 元素」是 v1 快照；给出 28 元素断言的现行位置 | test/adventure-mode.test.js:2735-2752；test/adventure-core.test.js:1603-1645 |
| 12 | §6 末条 :330 | 行内标记：头注释已随 v2 更新；GLOSSARY 词条「扩远征章 10 条」与源码有出入；D11 仍 12 步——后两处不在本次范围 | GLOSSARY.md:232；docs/item-crafting-design.md:380-381 |
| 13 | 新增 §7 :333-361 | **订正对照表**：§7.1 逐处对照 13 行（本文位置 / 原文 / 现行 / 依据）；§7.2 现行设计权威指针（源码 / 单测 / 设计文档） | 见表内逐行指针 |

未动：v1 步序表本体、§2~§6 其余叙述与全部原始【文件:行号】、§5 的 Minecraft 外部来源章节。

### 2.3 取舍说明

原文是带日期的调研快照（2026-10-23），且被两处当作「12 步版」的历史依据引用——源码表头注释「12 步版与插步依据见 docs/story-quest-research.md」【js/adventure-core.js:3929-3930】、单测步序说明【test/adventure-mode.test.js:2746】。整篇改写成 v2 会让这两处引用失去所指，也会抹掉「当时为什么这么设计」的记录，所以采用任务给的第二路径：**订正注记 + 修正对照表**，v1 表保留作对照，现行表放在同一节里紧随其后。

## 3. D-3 · K 复用行编号与路标石主题

### 3.1 落点调查

- **GLOSSARY.md**「蓝图件库（PrefabKit）」词条 :155-156：行表 kit 自持（`js/prefab-kit.js` 的 `PF_ROWS`），记「十六行」。
- **docs/README.md**：唯一的蓝图行库文档是 `docs/design/town-prefab-specs.md`（「素材件库就绪规格：PrefabKit 蓝图名 / `footOf` / `v` 变种面 / 材质注入…城镇落库契约」）。
- **town-prefab-specs.md 现状**：§2.3「现有蓝图基底」十行表 + §4 逐件规格；`scarecrow` / `hencoop` / `woodpile`（波次一陈设行）未入表；`docs/` 下也没有这三行的规格文档（grep `TIDEA-04|TIDEA-08` 零命中）。
- **源码 `PF_ROWS`**【js/prefab-kit.js:280-291 头注】：十七行。K 复用六行逐行核实，与附录一 F.2 逐项一致：
  - `scarecrow` :1387（缺省材质 5/6/15/76，无箱无光）· `hencoop` :1483（58/52/16）· `woodpile` :1452（5）
  - `stash-hut` :771（`ids.chest` 缺省 51；内核 :843 `put(-1, 1, 2, ids.chest)` 无条件写箱；`porchLamp` 缺省 false）
  - `windmill-tower` :874（`sailStatic: true`、`bladeSpan: 4` 缺省）· `mound` :500（`require: ['top','rock']`）
- **「现行编号」是什么**：行表按形命名、无数值编号；既有编号只有两类票号——城镇 ingest 票 `T-PREFAB-01..09`（`stash-hut` = 03、`windmill-tower` = 04、`mound` 属 09「复用行验收基线」）与 TIDEA 波次票号（`scarecrow` = TIDEA-04、`hencoop` / `woodpile` = TIDEA-08）。对照表据此登记，并给出 `PF_ROWS` 行号。
- **路标石**：`git grep 路标石` 全仓只命中森林重规划六件与 `.scratch/`；`js/` 里的「路标」是镇维度 `signpost` 道具和下界「微光路标」，都不是路标石。结论：**路标石是本稿新引入的引导物，没有既有需求权威文档**。3 新主题的规格只存在于设计稿内——主稿 §0.4 引导物词汇表 #6（词汇）、附录一 F.1 `N-K04`（构成）、附录一 G.2 末段（K 主题清单 :660）、R-G3（灯块顶计入常亮光源）。
- **任务文本的一处指针不准**：「像素 / 材质口径引用附录一 F.2 节号」——F.2 是「复用件与蓝图行」表；路标石的构成在 **F.1 `N-K04`**，主题词汇在主稿 §0.4 #6。回执与 town-prefab-specs.md 的指针按实际节号写。

### 3.2 修订清单

| # | 文件 · 位置 | 改了什么 | 依据 |
|---|---|---|---|
| 1 | `docs/design/town-prefab-specs.md` 新增 §2.4 :53-70（插在 §2.3 表注与 §3 之间） | 订正注记（2026-11-30 · 森林重规划 D-3 转呈）+ `P-K01`~`P-K06` → `PF_ROWS` 键对照表（行的来历 / 既有编号 / 源码行号 / 本文档对应节）+ 四条注：① K 复用与本文规格有出入的两处（`stash-hut` 箱位注入 51 → 72；`windmill-tower` 缺省静态）② K 不复用的行（含 `stilt-hut` R-G8）③ 路径家具不入行表 + 路标石主题规格所在（按引用，不转抄）④ 状态注（§2.3 十行是 2026-11-12 快照，`PF_ROWS` 现十七行） | 主稿 §11.2 D-3、§10.4.3；附录一 F.2；js/prefab-kit.js 行号见 §3.1 |

未动：town-prefab-specs.md 的 §2.3 表与 §3~§7 全部；路标石 3 新主题**没有在任何文件里新增规格行**——没有既有权威文档可落，规格本体已在设计稿内，不转抄、不另建文件。

## 4. 验证

- `node --test test/conventions.test.js`：**24 pass / 0 fail**（含文本卫生 LF·无 BOM·收尾换行、文档指针零死链、黑话回流守门）。
- 两文件：LF、无 BOM、收尾换行；新增 98 行零尾随空白。
- 黑话自律自检：对新增行按 `docs/process-glossary.md` `_Avoid_` 清单做子串扫描，改前命中 1 处（「守门」）→ 已改为「断言位置」，现 0 命中（两文件本就在文件级豁免快照内，此为自律）。
- 未复跑全量 `npm test` / `npm run lint`：本次只改两份 md、无 js / css / html 改动；全量基线以 be6723b 的 3383 pass 为准。

## 5. 未决项（上报，均未动）

1. **主稿「27 条」多数了一条**：`docs/design/world-forest-redesign-spec.md` :2135（§11.2 D-1「源码 `ADV_QUESTS` 是 27 条」）。建议回改为 28 条或加一行订正注记；主稿不在本任务范围。
2. **D11 设计权威清单自身过期**：`docs/item-crafting-design.md` :380-381（12 步、q1 3 原木）、:419、:433 仍写 12 步。story-quest-research.md 已标注「不在本次订正范围」。
3. **GLOSSARY 两处与源码有出入**（只查不写，可并入 D-2 批次）：:232「`ADV_QUESTS` 扩远征章 10 条」vs 源码远征章 11 + 滑翔翼 1；:156「行表 kit 自持十六行」vs 源码头注十七行（`town-gate`）。
4. **源码注释一处过期**（零代码改动，未动）：`js/modes/adventure.js` :5442-5443「第 12 步之前挖到第一颗同样庆祝」应为第 15 步；可随施工批次顺手修。
5. **town-prefab-specs.md §2.3「十行」快照** vs `PF_ROWS` 十七行；陈设五行在 `docs/` 下无规格文档——本次只加状态注、未扩表（城镇线文档，归城镇线或需求线另办）。
6. **设计稿内部观察**（未审完，供 design-lead 参考）：「原木顶 = 守林人」在四份分区附录里查无具体落点（K-12 松林的路标石用的是雪块顶 = 北）；「苔石顶 = 废墟」只在附录四出现，读法却是「回山洞 / 天然洞穴」（`world-forest-redesign-spec-underground.md` :213、:243、:272、:293-294、:327、:354）；「灯块顶 = 点灯人设施」在附录一有 2 处落点（:116、:347）。
7. `docs/README.md`「设计权威」索引尚未收录森林重规划六件（SM 会话状态已列为施工批次微票）——本任务未动 README（他线有未提交改动）。

## 6. 落盘清单

- 改（均未 commit）：`docs/story-quest-research.md` · `docs/design/town-prefab-specs.md`
- 新建：`.scratch/world-forest-redesign/analyst/d-receipt.md`（本件）
- 只读：`GLOSSARY.md` · `docs/README.md` · `MISSION.md` · `docs/design/world-forest-redesign-spec*.md` · `js/*` · `test/*`

## 7. 总结

D-1 改了 `docs/story-quest-research.md` 一件十三处：文头一行订正注记、§1.1 换成「v1 快照 + 现行 28 条全表」的双表结构（v1 表原样保留）、§0 #1 / #7、§1.1 话术段与设计权威段、§1.2 放置挂点、§1.5、§1.6、§4.2 导语、§6 末条共九处行内订正标记、新增 §7 订正对照表（逐处对照 13 行 + 现行权威指针）；依据是源码 `ADV_QUESTS`【js/adventure-core.js:3939-4067】逐条实读与两份单测，其中条数按源码写 28 而非主稿与任务文本的 27（终章无编号所致）。D-3 改了 `docs/design/town-prefab-specs.md` 一件一处：新增 §2.4，把 `P-K01`~`P-K06` 对照到 `PF_ROWS` 现行行（来历票号 + 源码行号 + 本文档对应节），规格按引用指向附录一 F.2 不转抄；路标石 3 新主题查无既有权威文档、落点只在设计稿自身（主稿 §0.4 #6 · 附录一 F.1 `N-K04` / G.2），未动文件。未决项七条：主稿「27 条」、D11 清单仍 12 步、GLOSSARY 两处出入、`js/modes/adventure.js` :5443 注释、town-prefab-specs §2.3 十行快照、路标石新主题在设计稿内的落点观察、README 索引未收录；全部未动、待 scrum-master 统筹。验证：`test/conventions.test.js` 24 pass / 0 fail，两文件 LF 无 BOM；未 commit。
