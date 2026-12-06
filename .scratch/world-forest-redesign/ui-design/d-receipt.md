# 回执 · 卡片 D「救护小狗死亡过渡」（ui-designer → design-lead，2026-11-29）

> 定稿：`docs/design/death-rescue-transition-visual-spec.md`（v1.0，待把关）· 过程笔记：`notes-death-rescue.md`（同目录）· 本回执：`d-receipt.md`。
> 全程未咨询 PO（授权内）；未动 `js/` `test/` `css/` `index.html` 与任何既有 docs 文件；未 commit；未建 worktree；`.scratch` 下未新建 js/mjs。

## 1. 交付面逐面结论

| 面 | 结论 | 定稿落点 |
|---|---|---|
| **A 机制口径** | 触发面 = 探险全部维度 / 图 + 坠出世界走 E5；体验馆 `inPlace` 不变。结算 = 背包保留 / 血 5 / 饥饿 `floor(h/2)` / 饱和 0 / 耗竭 0（累加器清）/ 位置朝向图维度装备滑翔翼任务炉箱改动全部不变 / 落盘时点 = 结算那一帧。「回家安全」四条硬约束（H1 安全 · H2 食物 60 秒内补到 ≥18 · H3 落位不被封 · H4 难度以血 5 校准，建议值）。「回小屋」逃生口、睡觉、E1–E4 / X3 一字不动 | §2（表 TRIGGER / SETTLE / §2.3 / §2.4 / §2.5） |
| **B 过渡呈现** | 新入口 **E5 死亡救护** = **先行一拍**（死亡那一拍盖幕，下一帧 `update` 才切图结算）+ 九段时间线（盖上 / 先行一拍 / 结算 / 到场 800 / 抬起 800 / 行进 2000 / 到家 800 / 闸 ≤250 / 格片 750；全程 ≈5.2–5.4 秒，1600ms 起可点跳过 ≈2.6 秒）。画面 = 2D DOM 像素精灵（字符画 → dataURL，零外部文件）：侧视两狗前后抬担架向右走、远近两层路景视差、小屋滑入；新皮「暮色」。零文字 + 两句 TTS（盖上安抚 3 句轮换 / 揭幕到家 + 过程性表扬 + 引导 2 句轮换）。音效新增 1（`rescue_lift`）复用 2（`bark`×2、`portal_travel`），零样本。挂点丁 `#rescueVeil` z 17。到家四件同帧：解冻 / 复活扫掠 ≤300ms / 先吃提示（鸡腿图标，首次进食或 15 秒止）/ 到家语音；骷髅 toast 退役 | §3（表 TIMELINE / SKIN-R / SCENE / SAY-R / SFX-R / MOUNT-R / HUD-R） |
| **C 多端与性能** | iPad 5 低核档：全 transform/opacity（4 帧步进 = 条内 translateX + steps(4)），合成层 ≤9 + 揭幕 108 片，`lowcore` 降档形不变，DPR 1.5 取整像素单位。桌面 / 触屏布局用 `--rs = clamp(2px, min(0.55vh, 0.9vw), 5px)` 与百分比定位。暂停 = 幕与状态机同停同走；关页 = 下一帧起存档已是「家 + 血 5 + 饥饿减半」（零新键）；时限到点 = 时限页在上、cleanup 收幕、不补放；渐晕 / 睡觉转场中死亡 = 结算帧先结束它们（需工程核实）。**iPad 5 零实测**，数字口径逐条标明 | §4 |
| **D 素材需求清单** | 字符画 6 张（狗甲 4 帧条 80×16 / 狗乙同 / 担架+主人公 2 帧 48×12 / 远景条 128×32 / 近景条 64×16 / 小屋 40×40）+ 图标 1 键（`BTN_PIX.paw`）+ 音效 1 行 + 话术 5 句；复用零新画：心 / 鸡腿 / `bark` / `portal_travel`。先出狗 + 担架风格板 | §5（表 ASSET-R） |
| **E 行为面 / 参数 / 文档影响** | 候选 S-1 ~ S-9（含类型 / 文件 / 存档影响，零新键）；约束 C1 ~ C14；参数占位 17 项（含 3 项待回填 + 1 项未取证）；单测面 13 行（现有十余处「满血」断言要改）；文档影响 10 行（GLOSSARY 四词条必改 / hunger-spec D15 必改 / MISSION 措辞建议 / **建议立 ADR**）——只列建议未改文件。附施工分期建议：机制票先行、呈现票随后 | §6 |
| **F 红线偏离登记** | D-1「零惩罚死亡」→ 血 5 + 饥饿减半（零掉落）；D-2 U6「零时序改动」→ 仅死亡路径延后一帧；D-3 U6「过渡页不新增声音」→ 仅 E5 新增 1 音效 2 句 TTS；其余红线不动。三条都附 PO 原话 | §7 |
| **G 取舍 / 自检 / 回执** | 取舍记录 18 条（notes §3）；自检 12 项（定稿 §9.1）；待裁决 9 条（定稿 §9.2 = 本回执 §4） | — |

## 2. 核实过的事实清单（2026-11-29 对 main 工作区源码当场重核）

| 事实 | 来源 |
|---|---|
| `advDeathPlan(player, spawn)` → `{hp: player.maxHp, x, y, z, yaw, keepInv: true}`；段注「满血 + 回出生点 + 背包保留(零惩罚哲学)」 | `js/adventure-core.js` 死亡政策纯函数段 |
| `advMapDeathPlan(mapId, player)` = `advDeathPlan` 叠 `map: 'home'` | `js/adventure-maps-core.js` |
| `advPlayerDied()` 全流程：`advEatCancel` → `advGlideDeathReset` → inPlace 分支（满血 + `advHungerReset` + 清夜怪 + toast「💀 不怕不怕，满血原地重来！」）→ 维度分支 `advSetDim('overworld', ADV.spawn)` / 图分支 `advSetMap('home', ADV.spawn)`（都先 `advExitSpot = null`）→ `advDeathPlan` → `resetFighter` → hp 双账本 → `advHungerReset` → `advTeleport` → `flush` → `advSpeak('不怕不怕，回到小屋休息好啦，背包里的宝贝都在！')` + toast「💀 回到出生小屋，满血再来！」——**整条同步** | `js/modes/adventure.js` |
| 四处死亡入口：`advHitPlayer`（近战）/ `advArrows.onHitPlayer`（箭）/ `advEnvHurt`（环境伤血尽）/ `onVoidFall`（坠出世界） | 同上 |
| `advProfileDefault.death = 'home'`；`showroomProfile.death = 'inPlace'` | `js/modes/adventure.js` / `js/modes/showroom.js` |
| `advGoHome`：`advHomeReady(ADV.homeCd, now)` 60 秒冷却、满血、不重置饥饿、话术「回家咯！」 | `js/modes/adventure.js`；`ADV_HOME_CD = 60`、`advHomeReady`（`js/adventure-core.js`） |
| `advHungerReset()` → `HungerCore.reset(advHungerBeat)` → 三值与累加器回 20/5/0；hunger-spec D15「死亡/重生重置三值（20/5/0）；回家、睡觉不重置」 | `js/modes/adventure.js` / `js/hunger-core.js` / `docs/hunger-spec.md` |
| `HUNGER` 表：`regenMin 18` / `regenBeatS 4` / `starveFloorHp 10` / `sprintMin 7` / `exhMax 4.0`；`maxHp` 30；hunger 整数、sat ≤ hunger、exh ∈ [0,4) | `js/config.js` / `docs/hunger-spec.md` §3 |
| 心条 15 心、`hp-low` 边界 ≤4；饥饿条 10 格、`hunger-low` <7、`sat-empty` ≤0；`mkHungerBar` 签名节流；`lowcore` 根类构造即挂 | `docs/design/hunger-ui-spec.md` §5 / `js/mode-kit.js` |
| `TransitionPageCore`：`SKIN`（night / purple / warmwhite）/ `TILE` / `COPY` / `MOTION`（fadeIn 80 · outCard 350 · outVeil 400 · contentFast 150 · contentGate 250 · tileFade 300 · tiles 750 · tileSpread 450）/ `WT_LOAD`（blockFast 200 · gateHold 250 · gateR 1）/ `dress` / `mk`（fast / gate / tiles） | `js/transition-page-core.js` |
| 装配层两挂点：`#transCard` z 35 / `#portalVeil` z 16；揭幕层 12×9；`ringMounted` 脚下圈读数缺席 → 快进快出 | `js/transition-page.js` / `css/style.css` `.tp` 段 |
| U6 稿底线 P1–P4（先行一拍 / 不透明 / 仅 transform·opacity / 零时序改动）；X2 死亡回家不纳入、触发信号「PO 说进下界 / 死亡的时候也会定一下」；开发机 480² 实测切图同步段 133–583ms、进探险 1226ms、近圈 0.34–4.5s；iPad 5 零实测 | `docs/design/world-tuning-loading-visual-spec.md` §1.2–§1.4、§2.1、§2.6、§5.3 |
| 测试环境：boot 测试 rAF 为空函数；多处测试同步断言死亡后 hp = 30 | U6 稿 F15；`test/adventure-mode.test.js`（死亡即时落盘 / 死亡政策 / T14 阵亡 / 烫至血尽 / 摔至血尽 / F1 死亡不动炉 / 滑翔翼保留 等）、`test/adventure-core.test.js`、`test/adventure-maps-core.test.js`、`test/adventure-nether.test.js` C5 / T6-8 |
| 玩家死亡瞬间引擎 `Mobs.hit` 先 `sfx('death')`（重钟闷响，条目注「丧钟感」）再回调消费方 | `js/mobs.js` / `js/audio-registry.js` |
| `SFX_KINDS` 现有 kind 清单（含 `bark`「狼嚎短吠，方波下坠拟汪感」、`portal_travel`「穿门到达」、`praise_jingle`、`wing_open` / `wing_close`）；加音效 = 表加一行 | `js/audio-registry.js` |
| `playTimeUp`：语音 + 暂停层 + 时限页 | `js/main.js` |
| 本仓 `assets/` 仅 audio，**零位图**；像素图标走 `drawArt` → `pixToURL64`（`btnIcon` 16×16 → 64×64 dataURL） | `assets/` 目录 / `js/button-icons.js` |
| `IS_LOWCORE_TOUCH`（触屏且 ≤2 核）、`LOWCORE_DPR_MAX = 1.5` | `js/config.js` |
| GLOSSARY 四词条现文：「探险模式」死亡句与 Avoid 行、「过渡页」四类入口、「饥饿核心」`reset(st)` 括注、「冒险壳政策缝」death 缝；MISSION.md 反馈哲学行「零惩罚」 | `GLOSSARY.md` / `MISSION.md` |
| TTS 口径：话术是数据表的一部分；SpeechKit 取消上一句再说下一句；夸努力不夸聪明 | `docs/story-quest-research.md` §3 / `MISSION.md` |
| 死链检查与黑话扫描规则（扫描面 = docs/ 全部 md；`.scratch` 不在扫描面） | `test/conventions.test.js` |

**与底稿的出入**：无实质出入。补两条底稿没写的现状：① 玩家死亡的丧钟由引擎 `Mobs.hit` 发（模式层之前）；② hunger-ui-spec 的 `hp-low` 边界是 ≤4——血 5 恰好不触发剧烈抖动（对 6 岁是好事，已在 §3.9 写明）。

## 3. 派生口径自裁清单

| 口径 | 选了 | 理由（一句话） | 备选 |
|---|---|---|---|
| 饥饿取整 | **向下取整** | 整数刻度上「÷2」= 整除；代价方向一致；一行可测 | 四舍五入（7→4、1→1，死前越饿代价越轻） |
| 「死亡前」的取值时刻 | **致死拍入账后的账本值** | 现行序不动；差别 ≤1 点 | 入账前（四处入口各截快照） |
| 饱和度 | **清零** | 看不见的储备垫留着会让「减半」读不出来；清零后既有「饱和归零」抖动 = 该吃了 | 减半后钳 ≤ 饥饿 |
| 耗竭度 | **清零**（累加器同清） | 保留 = 到家第一个动作就无故少半格 | 保留 |
| 落点 | **现行出生点账本**（床边优先、小屋兜底） | 睡床回床边是 MC 正典与现行口径 | 恒小屋 / 加「床边不安全回落小屋」新规则 |
| 触发面 | **全部维度与地图 + 坠出世界**；体验馆不变 | PO 没按地图分；副本 / 下界死亡本就是硬切 | 仅主世界 |

## 4. 需 design-lead 裁决的问题（默认案已写进定稿，裁决即定）

1. **J-1 先行一拍**（定稿 D-2 / R-1）：`advPlayerDied` 契约从「同步完成」变「下一帧完成」，十余处测试多喂一帧。备选 = 同一任务里盖上（零契约改动，但同步段的定格画面留着：开发机 0.1–0.6 秒、iPad 5 估 1–3 秒）。**本岗推荐先行一拍**——这是「幕盖住加载」成立的前提。
2. **J-2 取整**：向下取整 vs 四舍五入。
3. **J-3 饱和度**：清零 vs 减半。
4. **J-4 落点**：现行出生点账本；要不要加「床边不安全时回落小屋」（需新判据）。
5. **J-5 回小屋逃生口**满血与死亡血 5 的不对称：保持（推荐）vs 也改血 5。
6. **J-6 §2.4 H4 建议值**（安全圈外第一环带单击伤害 ≤ 4）是否进卡片 M 难度表。
7. **J-7 丧钟**（S-7）：不动（推荐）vs 实体级旗标换救护音。
8. **J-8 ADR**：建议立（改写了 MISSION 层哲学）vs 只改 GLOSSARY。
9. **J-9 施工分期**：机制票（S-1/S-2/S-9，流程不变）先行、呈现票（S-3~S-8）随后（推荐）vs 一张票。
10. **工程核实两项**（非裁决，转工程）：T-9 存档 hp ≤ 0 的读档兜底；渐晕 / 睡觉转场进行中死亡的早退条件是否已覆盖（C6）。

## 5. 检查结果

| 检查 | 结果 |
|---|---|
| 黑话自查（底稿 §0 命令，`docs/design/death-rescue-transition-visual-spec.md`） | **0 命中** |
| 死链（定稿内 12 处 `docs/….md` 引用） | 全部存在；未入 main 的文件只写文件名不写路径（森林重规划合稿）；ADR 用 `NNNN` 占位 |
| `node --test test/conventions.test.js` | 24 pass / 0 fail（含 §1.13 docs 全扫） |
| `npm test` | **全绿**：tests 3384 = pass 3383 / fail 0 / skipped 1（≈269 秒，2026-11-29 main 工作区含他线未提交改动） |
| `npm run lint` | **全绿**：eslint + stylelint + htmlhint 零错误 |

## 6. `docs/README.md` 索引行建议（不改 README）

建议在「设计权威」的 **探险** 行末尾追加：

`· 死亡救护过渡：[design/death-rescue-transition-visual-spec.md](design/death-rescue-transition-visual-spec.md)（探险死亡结算与救护幕 E5——机制口径 表 SETTLE §2.2 / 回家安全前提 §2.4 / 时序 表 TIMELINE §3.2 / 到家 HUD 反馈 §3.9 / 素材清单 表 ASSET-R §5，2026-11-29 定稿待把关；**探险死亡代价与救护过渡的唯一口径权威**，U6 过渡页稿的同族新入口）`

## 7. `git status --short` 对账

本岗新增的文件只有三处，全部是预期内：

| 路径 | git 状态 | 说明 |
|---|---|---|
| `docs/design/death-rescue-transition-visual-spec.md` | `??`（新行） | 定稿 |
| `.scratch/world-forest-redesign/ui-design/notes-death-rescue.md` | 在已未跟踪目录 `.scratch/world-forest-redesign/` 内 | 过程笔记 |
| `.scratch/world-forest-redesign/ui-design/d-receipt.md` | 同上 | 本回执 |

- `git status --short -- docs/design .scratch/world-forest-redesign` 只多出 `?? docs/design/death-rescue-transition-visual-spec.md` 一行；`.scratch/world-forest-redesign/` 这一行在本岗开工前已存在（内含 `design-lead/`、`scrum-master/` 与并行卡片 M 的 `ui-design/00-master-plan.md`、`notes-master.md`——不是本岗产出，未动）。
- 他线未提交改动（`.opencode/`、`.scratch/world-tuning*`、`docs/README.md`、`docs/menu-ui-design.md` 等）一条未碰；`js/` `test/` `css/` `index.html` 零改动；未 commit、未建 worktree、未新建 js/mjs。
- 检查用的两份临时日志已删除，`ui-design/` 下无遗留。

## 8. 限流与中断情况

- 读写已合并（素材定点读约 20 次，无重读）；定稿分 4 次落盘（§0–§2 → §3–§4 → §5–§6 → §7–§9），每段落盘一次。
- 无中断、无限流报错；notes「断点」小节为空。

---

## 9. v1.0.1 订正回执（2026-11-29，design-lead 把关通过后）

**裁决落实**：J-1 ~ J-9 全部落进定稿 §9.2（裁决记录）；工程核实两项保留（T-9 / C6）并新增 T-10（床边落点的可站立性复核）。

### 9.1 逐项改动

| 项 | 改在哪 | 改了什么 |
|---|---|---|
| R1 | §2.1 表 TRIGGER「结算后的位置」列 4 格 | `ADV.spawn` → 「所选落点（§2.2 位置行）」。**连带同步**：这列是 §2.2 位置行的同义重复，不改即与 J-4 矛盾 |
| R1 | §2.2 表 SETTLE「位置 / 朝向」行 + 表后新增一条「落点可站立性」 | 床边只在近家安全圈内才用（距圆心 ≤ `DR-HOME-R`、水平距离、且可站立）；否则回落小屋门口出生点 `ADV_SPAWN`（源码注「门口两步, 面朝旷野」，已核）。落点选择 = 纯函数候选 `advDeathSpawn`，结果喂 `advDeathPlan`。可站立性沿用 `advBedSpot` 的判定思路（两格净空 + 脚下实心），不可站立同样回落；实现归工程核实 T-10 |
| R1 | §2.3 落点行 | 选项加「安全圈内床边、圈外小屋」；定稿 = 改判后的规则，原默认案标「作废」；理由与落选案差异点更新 |
| R1 | §2.5 | J-5 裁决落字；补一句「逃生口落点仍是出生点账本 `ADV.spawn`（满血传送，不受 J-4 影响）」；睡觉一条改为「设账本不变，变的只是死亡结算对账本的取用」 |
| R1 | §6.3 表 SLOT-R | 新增 `DR-HOME-R`：含义（近家安全圈半径，圆心同总纲）/ 建议初值 **24**（容下 `ADV_RING.CORE` = 18 与畜栏西缘约 21，最近的普通巢约 27 在圈外）/ 依据 = 总纲难度分档表的近家安全圈半径（单一权威，本稿不另定数）/ 回填 = 总纲把关后 |
| R1 | §6.4 单测面 | 新增「落点选择（J-4）」行（圈内床边 / 圈外回落 / 不可站立回落 / `advMapDeathPlan` 口径同步）与「T-10 可站立性复核（工程核实）」行；「壳层 home 路径」行的落点改指 §2.2 |
| R1 连带 | §2.4 H4 括注 · §8 A3 判据 | H4「待 design-lead 定」→「裁决 J-6：进总纲难度表，由总纲把关轮转达」；A3「落小屋」→「落 §2.2 位置行所选落点（圈内床边或小屋门口）」。两处都是状态 / 事实同步，不是设计改动 |
| R2 | §3.5 表 SAY-R 盖上第②句 | 「别担心，小狗医生抬你回小屋休息。」→「别担心，小狗医生抬你回家休息。」 |
| R3 | 文档状态行 | 「**设计定稿 v1.0.1 · design-lead 把关通过（2026-11-29）**」 |
| R3 | 头部 | 加一行「把关记录：design-lead/gate-check.md §0」（无链接无路径）；新增修订记录表（v1.0 / v1.0.1 两行） |
| R3 | §9.2 | 标题改「裁决记录（design-lead 代 PO 裁）」，十条逐条写裁决 + 落点；工程核实一行保留 |
| R3 连带 | §0.1 读法一句 · §9 标题 | 「待裁决清单」「待裁决」字样改为「裁决记录」 |

过程笔记同步：R-8 改写为改判后的口径；§4 自裁一览的落点项更新；新增 §7「把关裁决」。

### 9.2 发现但未动（v1.0.1 订正时上报；三条已由 design-lead 全部采纳并改，见 §9.6）

1. **表 SAY-R 揭幕第②句**「回小屋啦，背包里的宝贝都在。吃点东西，再去冒险！」——与 R2 同类的恒真问题：落点是圈内床边时人不在小屋。建议改「到家啦，背包里的宝贝都在。吃点东西，再去冒险！」。
2. **§6.1 表 SURFACE 未为落点选择纯函数单列一行**（候选 `advDeathSpawn` 写在 §2.2 位置行与 §6.4）。若工程拆票以表 SURFACE 为清单，建议补 S-10。
3. **§2.4 H1 判据**「夜里死一次回小屋，站着 10 秒不掉心」在落床边时应读作「回出生点」；措辞未动——H1 的约束本身是超集（小屋门口与圈内床边都要安全），仍成立。

### 9.3 检查结果

| 检查 | 结果 |
|---|---|
| 黑话自查 | 0 命中（中途命中过一次「行账」——出自「现行账本」四字的子串，已改写为「现行出生点账本」） |
| 死链 | 定稿内 12 处 `docs/….md` 引用全部存在；把关记录只写「design-lead/gate-check.md §0」，不带路径不带链接 |
| `npm test` | **全绿**：tests 3384 = pass 3383 / fail 0 / skipped 1（≈272 秒） |
| `npm run lint` | **全绿**：eslint + stylelint + htmlhint 零错误 |

### 9.4 `git status --short` 对账

`git status --short -- docs/design .scratch/world-forest-redesign` 仍只有 `?? .scratch/world-forest-redesign/` 与 `?? docs/design/death-rescue-transition-visual-spec.md` 两行——与 v1.0 时逐字相同（订正只改既有三件的内容，没有新增文件）。`ui-design/` 下本岗三件（`notes-death-rescue.md`、`d-receipt.md`，定稿在 `docs/design/`）无遗留临时文件；检查日志写在系统临时目录并已删除。他线未提交改动一条未碰。

### 9.5 限流与中断

无中断、无限流报错；订正 17 处编辑一次批量落盘，自检后仅补一处改写。

### 9.6 同日补订回执（design-lead 裁决：§9.2 三条全部采纳；未入库不另升版）

| # | 改在哪 | 改了什么 |
|---|---|---|
| 1 | §3.5 表 SAY-R 揭幕第②句 | 「回小屋啦，背包里的宝贝都在。吃点东西，再去冒险！」→「到家啦，背包里的宝贝都在。吃点东西，再去冒险！」（落点恒真） |
| 2 | §6.1 表 SURFACE 新增 S-10 | 落点选择纯函数候选 `advDeathSpawn(spawn, cx, cz, r)`：账本落点距圆心水平距离 ≤ `DR-HOME-R` → 账本落点，否则小屋门口出生点 `ADV_SPAWN`；结果喂 `advDeathPlan`，`advMapDeathPlan` 口径同步；可站立性复核在壳层结算帧（T-10）。类型 = 规则扩展（政策纯函数段新函数）；文件 = adventure-core / adventure-maps-core / modes/adventure；零存档影响；与 §2.2 位置行、§6.4 同名同义 |
| 2 连带 | §6.1 末施工分期 · §0.3 编号 | P0 机制票的候选清单补入 S-10（落点是机制、不依赖呈现）；「候选 S-1 ~ S-9」→「S-1 ~ S-10」 |
| 3 | §2.4 H1 判据 · §8 A16 判据 | 「夜里死一次回小屋……」→「夜里死一次回出生点（§2.2 所选落点）……」；约束本身不动 |
| 3 连带 | §6.3 `RESCUE_MOTION.hintMs` 依据句 | 「足够走到门口农田吃上一口」→「足够从出生点走到最近的一口食物」（同类措辞，值 15 秒不动） |
| 版次 | 修订记录 | v1.0.1 下加一行「同日补订三项（SAY-R 揭幕句 / S-10 / H1·A16 措辞）」 |

「小屋」全文核对（33 处）：改了上表 5 处；其余都是规则文本、现状描述、逃生口名称、幕上 2D 小屋与素材行，不预设死亡落点——未动。两点留意（不改，供 K / M 与施工参考）：

- §2.4 H2 的量度起点仍是小屋（60 秒内食物可达）；圈内床边离小屋中心最多 `DR-HOME-R`（建议 24 格），这段路是否算进 60 秒由卡片 K / M 定。
- 幕上的 2D 归途场景恒以小屋收尾（「回家」的符号），即使实际落点是圈内床边；揭幕后的 3D 世界才是真实落点。这是有意的，不算话术失真。

过程笔记同步：§7 末「发现但未动」段改为已采纳已改。

检查与对账：

| 检查 | 结果 |
|---|---|
| 黑话自查 | **0 命中** |
| 死链 | 定稿内 12 处 `docs/….md` 引用全部存在 |
| `npm test` | **全绿**：tests 3384 = pass 3383 / fail 0 / skipped 1（≈270 秒） |
| `npm run lint` | **全绿**：eslint + stylelint + htmlhint 零错误 |
| `git status --short -- docs/design .scratch/world-forest-redesign` | 仍只有 `?? .scratch/world-forest-redesign/` 与 `?? docs/design/death-rescue-transition-visual-spec.md` 两行，与前两轮逐字相同；`ui-design/` 下无遗留临时文件（检查日志写在系统临时目录并已删除；目录内另有并行卡片 M 的 `00-master-plan.md` / `notes-master.md` / `m-receipt.md`，不是本岗产出，未动）；他线未提交改动一条未碰 |

补订轮无中断、无限流报错。卡片 D 到此收口。

---

## 10. v1.0.2 微订正回执（`DR-HOME-R` 回填，2026-11-29）

**依据**（当场核对，未重读定稿以外材料）：总纲 `00-master-plan.md` §3.1.2「家环安全圈」——家环 = 以 `ADV_HUT_C` 为心、半径 `FR-HOME-SAFE-R` = 24 的圆（行 476 / 480）；参数表行 1263 `FR-HOME-SAFE-R` | 家环半径 | 24；对表行 1305 `FR-HOME-SAFE-R` = `DR-HOME-R` = 24；把关记录 `design-lead/gate-check.md` §1 终判同句。`ADV_HUT_C` 对源码重核存在（`js/adventure-core.js`：「小屋中心: 圈层锚点」）。

**改了哪几行**（`docs/design/death-rescue-transition-visual-spec.md`，共 4 处；其余正文一字未动）：

| 行号 | 位置 | 改成什么 |
|---|---|---|
| 3 | 文档状态行 | 「设计定稿 v1.0.1」→「**设计定稿 v1.0.2** · design-lead 把关通过（2026-11-29）」 |
| 20 | 修订记录新增一行 | `**v1.0.2**`：`DR-HOME-R` 回填 = 总纲 §3.1.2 `FR-HOME-SAFE-R` = **24**（单一权威，本参数随它取值；圆心 `ADV_HUT_C`，与家环同心）；§6.3 与 §9.2 J-4 行改已回填表述；不改任何行为 / 幕 / 话术 / 单测面 |
| 489 | §6.3 表 SLOT-R `DR-HOME-R` 行 | 设计初值「待回填；建议初值 24」→「**24**——与总纲同值：…」（核心圈 18 / 畜栏西缘约 21 / 最近普通巢约 27 的理由保留，措辞「建议」→「与总纲同值」）；含义列圆心写明 = 小屋中心 `ADV_HUT_C`、与总纲家环同心；依据列「总纲 §3.1.2 `FR-HOME-SAFE-R`（单一权威，本参数随它取值）」；回填时点列「已回填（总纲终判 2026-11-29）」 |
| 606 | §9.2 裁决记录 J-4 行 | 「半径与圆心引总纲…总纲把关前用参数占位 `DR-HOME-R`（建议初值 24）」→「半径 = 总纲 §3.1.2 `FR-HOME-SAFE-R` = 24（单一权威，`DR-HOME-R` 随它取值），与家环同心；落点可站立性沿用 `advBedSpot` 同款兜底不变，不可站立同样回落」；落点列标「v1.0.2 已回填」 |

未动：§2.1 / §2.2 / §2.3 / §2.5 / §6.4 / 表 S-10 里凡写 `DR-HOME-R` 的都是引参数名，照旧。过程笔记同步两处（R-8 行、§7 末加 v1.0.2 一段）。

**检查读数**：

| 检查 | 结果 |
|---|---|
| 黑话自查（process-glossary，`test/helpers/glossary-guard.js`） | **0 命中** |
| 死链 | 定稿内 12 处 `docs/….md` 引用全部存在（总纲只写「总纲 §3.1.2」，不写路径——未入 main） |
| `npm test` | **全绿**：tests 3384 = pass 3383 / fail 0 / skipped 1（≈270 秒，与基线一致） |
| `npm run lint` | **全绿**：eslint + stylelint + htmlhint 零错误 |
| `git status --short` 对账 | `git status --short -- docs/design .scratch/world-forest-redesign` 仍只有 `?? .scratch/world-forest-redesign/` 与 `?? docs/design/death-rescue-transition-visual-spec.md` 两行，与前三轮逐字相同；`ui-design/` 下无遗留临时文件（检查日志写在系统临时目录并已删除；目录内其他卡片（M / K / N / S / U）的分区稿、笔记与回执不是本岗产出，未动）；未 commit、未建 worktree、未咨询 PO；他线未提交改动一条未碰 |

微订正轮无中断、无限流报错。
