# 主世界森林重规划 · 实现拆解（架构结论 → 工单图）

> 状态：v1 定稿（architect，2026-11-29）。
> 上游：`docs/design/world-forest-redesign-spec.md`（be6723b，下称**主稿**）· 四分区附录
> `docs/design/world-forest-redesign-spec-{core,north,south,underground}.md`（下称 **K / N / S / U 稿**）·
> `docs/design/death-rescue-transition-visual-spec.md` v1.0.2（下称 **D 稿**）·
> `.scratch/world-forest-redesign/scrum-master/changes.md`（C1~C3）。
> 本件只做工程拆解：不改设计数值（一律引规格节号）、不改任何既有文件。
> 文中源码事实全部于 2026-11-29 对 main 工作区逐条重核，行号以当日工作区为准；
> 凡未经运行验证、仅由读码推出的结论，标「静态预判」。

---

## 0. 一页结论

| 项 | 结论 |
|---|---|
| 可行性 | 主稿 P0 全部可落地，**零新存档键、引擎层零玩法**两条红线守得住。引擎层只有三个文件「只加几何 / 只加实体级能力」的改动（`scene-kit.js` 的 `tree` 可选入参、`mobs.js` 的造型覆盖、`mob-look-kit.js` 的惰性派生）；另有 `paired-block-core.js:79` 一行参数透传。 |
| 最大风险 | 不在任何单点机制，而在**建场面**：adventure-core.js 已是全仓最大文件（282 KB），本批要往 home 世界加 4 个分区的件。对策 = 机制与建场分离、建场按分区拆新模块（§A.3）。 |
| 必须先定的三件事 | ① 巢心是挡光光源格，规格的「巢心格方块光」读数点永不触发——工程改读六邻格最大值（§A.7-2，需设计确认文字）。② 地下巢站位 y 有引擎上界（§A.7-1）。③ `ADV_NESTS` 追加行时总装循环会多建通用丘（§A.7-3）。 |
| 工单数 | **41 枚**：P0 22（工程 19 + 素材 3）· P1 10（工程 9 + 素材 1）· P2 占号 8 · 追认后 1。P0 首批两枚微票在 §B.1。 |
| 并行度 | P0 分三条泳道：机制（7 枚）/ 建场（10 枚）/ 素材（3 枚）；建场泳道在骨架票之后可 4 路并行。 |
| 回退面 | P0 机制全部挂在 home 地图行的能力旗标上，其他三张远征图与副本走「退化档 = 现网常量」，逐字节不变（§A.4-2）。 |

---

## A. 架构结论

### A.1 分层不变，变的是探险应用层内部的切分

引擎层（config / scene-kit / prefab-kit / mobs / mob-look-kit / light-core / updraft-core / spinner-core）只允许三类改动：

| 引擎件 | 改动 | 依据 | 归属工单 |
|---|---|---|---|
| `js/scene-kit.js` `tree(x, baseY, z, salt, org)`（:68–86，干 5 / 叶 7 写死） | 加第 6 参可选 `ids: {log, leaf}`，缺省路径逐字节不变 | 主稿 E-14、§10.4.1 `B-N01/N02`；先例 `pineSnowy(…, snowLeafId)`（:114） | T-FOR-16 |
| `js/mobs.js` | `spawn` 的 `opts.look` → 实体字段 `m.look`；三处骨架消费点 `rigOf(m.look \|\| m.type)`（render :110、gait :382、自检 :639）+ 碎块色 `debrisOf` | §10.4.1 五个造型变体；`rigOf` 是骨架唯一入口（:59–61） | T-FOR-07 |
| `js/mob-look-kit.js` | 惰性派生：变体档案引用基座档案而不破坏「声明期零依赖」（头注 :21） | 同上 | T-FOR-07 |

明确**不动**的引擎件：light-core、updraft-core、voxel.js 物理、cascade-core、mesh-core、spinner-core、paired-block-core 的规则面。其中两处要说明：

- 主稿 §7.2 R-01 写「paired-block-core（零改）」不成立：小箱计划闭包 `js/paired-block-core.js:79` 是 `(read, x, y, z, ctx) => advLootChestSmallPlan(ctx.id, ctx.rnd)`，**位置在闭包里被丢掉**，按位置取档必须改这一行把 `(read, x, y, z, ctx)` 传下去。规则面不动，只是透传参数。
- `voxel.js` land 事件落地后不补采流体（主稿 E-11）**本批不修**：设计已用 3 格深水垫闭合（U 稿 J.2 `FR-U-SINK-POOL-DEPTH`），修它是全游戏物理行为变更，应另立工单评估。

### A.2 依赖方向

```
引擎层（零玩法）
  ▲
adventure-spawn-core ── 机制核心三件（difficulty / nest / loot）── 维度与地图核心（dims / maps）
  ▲                         ▲                                    ▲
  └──────────────────── adventure-core（存量件原地升级 + 常量表 + 建场总装）
                                   │ 调用期（仅两处：advBuildWorld、植被避让）
                                   ▼
                    junction-registry（交界接口表）→ paths-core（路网与引导物）
                                   ▼
              建场分区四件（underground / north / south / k）—— 互不依赖
                                   ▲
                                   │
                      modes/adventure.js（壳：AI / 刷怪 / 死亡流程 / 过渡）
```

三条硬规则：

1. **机制核心不反向依赖 adventure-core 的装载期求值**：只用调用期解析的全局名。装载序规定在 `js/adventure-spawn-core.js`（index.html:379）与 `js/adventure-core.js`（:380）之间。
2. **建场分区核心装载在 adventure-core 之后**：与 adventure-maps-core 同款先例，装载期可用 `advShift / advShiftAll` 派生坐标表。分区之间零依赖，共享几何只经交界接口表（§A.4-5）。
3. **adventure-core 对分区核心的调用期依赖只许出现在两处**：建场总装 `advBuildWorld`（:2610–2637）与植被避让（`advTreeBlocked` :865、`advTreeSpots` :899、`advPlantNewlandTrees` :929）。这两处的依赖面决定测试装载清单的补齐范围（§A.7-7），集中在一处才查得全。

### A.3 新模块清单（10 个，均配同名单测）

命名是建议，责任边界不变；定名由 engineer-manager 确认后写进 GLOSSARY。

| 模块 | 一句话职责（§1.3 三问） | interface 草案（调用期解析） | index.html 位置 |
|---|---|---|---|
| `js/adventure-difficulty-core.js` | **难度与安全**：四档难度表的唯一权威 + 「哪里不刷怪 / 不索敌」的纯判据 | `ADV_TIERS`（D0~D3 + `LEGACY`）· `advTierAt(px, pz)` · `advTierY(y)` · `advTierOf(row, px, pz)` · `advNightCapAt` · `advDmgCapAt` · `advHomeSafeAt(px, pz)` · `advSafeZoneAt(px, py, pz)` · `advLandingSafeAt(px, pz)` | spawn-core 之后、adventure-core 之前 |
| `js/adventure-nest-core.js` | **巢位机制**：巢位行的 schema 单源 + 刷不刷 / 落在哪 / 卸不卸的纯决策 | `advNestRows(raw)`（schema 驱动的平移器）· `advNestGate(nest, tier, ctx)` → `{spawn, reason}` · `advNestSpot(nest, rnd, read)`（显式 y + 落位校验重掷）· `advNestUnload(nest, px, pz)` · `advNestCoreLit(read, nest)` | 同上 |
| `js/adventure-loot-core.js` | **真宝箱分档**：坐标 → 档的运行期索引 + 四档掉落表的掷骰 | `advLootReset()` · `advLootRegister(id)` · `advLootTableAt(x, y, z)` → 表 \| null · `advLootRoll(rnd, table)` | 同上 |
| `js/adventure-loot-registry.js` | **真宝箱清单**：74 只箱的静态唯一权威（主稿 §10.2 自称「登记表的全图索引」） | `ADV_LOOT_CHESTS`（`{id, part, tier, size, x, y, z, table?}`）· `ADV_LOOT_TIERS`（T1~T4 表）· `advLootChestsOf(part)` | adventure-core 之后（用 `advShiftAll`） |
| `js/adventure-junction-registry.js` | **交界接口**：四分区之间的锚点与禁入足迹（主稿 §3.9 锚点表 + U 稿 I.1 / I.2） | `ADV_JUNCTIONS`（`A-COAL-ADIT`、`A-CAVE-END`、`A-N-MINE`、`SK-1..3`、`A-U09-ESCAPE` …）· `ADV_U_KEEPOUT` | adventure-core 之后 |
| `js/adventure-paths-core.js` | **路网与引导物**：四径 / 外环 / 内环的路床与灯柱 / 家向石 / 路标石 / 冷篝火 / 起飞坪的建场件（K / N / S 共用） | `advBuildPaths()` · `advPathCorridorAt(x, z)`（通廊判据，供植被与落点门）· `advLampPost / advHomeWayStone / advSignStone / advColdFire / advTakeoffPad` | 分区核心之前 |
| `js/adventure-underground-core.js` · `-north-core.js` · `-south-core.js` · `-k-core.js` | **四分区建场**：各附录 B / D / F 节的件 | U：`advBuildUndergroundCarve()`（批 A）· `advBuildUndergroundDress()`（批 B）· 标准件 `advBuildAdit / advBuildMine / advBuildCaveNet / advBuildShaft / advBuildSink`；N：`advBuildNorth()`；S：`advBuildSouth()`；K：`advBuildK()`（K 的新件；存量件的原地升级留在 adventure-core 原函数） | 紧随 adventure-dims-core.js（:383）之后 |

**为什么不都塞进 adventure-core**：它已是 282 KB / 约 3100 行；本批四分区并行施工时它会是唯一的合并冲突点。新件进新模块后，adventure-core 的改动收窄为四类——常量表加行（`ADV_NESTS` / `ADV_FLATS`）、总装接线、K 存量件的原函数、植被函数接簇。**为什么 U 是两个入口**：U 稿 B.13 规定两批插入（批 A 在散矿之前只掏不加件，批 B 在两坑与山洞之后），一个函数表达不了两个插入点。

K 的模块名：K = 核心分区，而 `-core` 后缀已被「纯核心」占用，`adventure-core-core` 不可读；按附录字母取 `adventure-k-core.js`。备选 `adventure-heartland-core.js`。

### A.4 关键数据契约

#### A.4-1 巢位行 schema（`ADV_NESTS` 行字段扩展）

现状（`js/adventure-core.js:250–266`）：`{x, z, kinds}` + 黑巢行 `den: true`，经 `advShiftAll([...], ['x'], ['z'])` 平移。主稿把巢从 4 行扩到 20 余行（16 处巢 + 黑巢，地表可见锚位各成一行）并要求显式 y、近场首刷、巢主、档位取法。**行仍住 `ADV_NESTS`（adventure-core），尾部追加，索引 0..3 不动**——`ADV_NESTS[3]` 被 7 个测试文件按下标引用（§B.6）。schema 的权威在巢位核心的头注与单测：行上出现 schema 之外的键即红。

| 字段 | 缺省 | 语义 |
|---|---|---|
| `x, z` | 必填 | 巢位锚（既有） |
| `y` | 无 = 地表 | 巢守站位 y；无则维持现状 `Mobs.spawn` 取列顶 |
| `kinds` | 必填 | 守卫池（既有） |
| `near` | 无 = 进场即刷 | 近场首刷半径；卸载半径 = `near + 16`（主稿 R-G1「同一条 16 格滞回带」） |
| `vis` | `false` | 地表可见锚位：`near` 取 `FR-NEST-VIS-NEAR-R`（96） |
| `lord` / `cx, cy, cz` | 无 | 巢主怪种 + 王座箱格（重生门：箱在才刷） |
| `ring` | 现状 1.5~4.5 | 出生环带（地下巢收紧，K 稿 J.2 `FR-K-NEST-RING-*`） |
| `ax, az` | = `x, z` | 守卫家锚（黑巢地上守卫 = `ADV_DEN_GUARD_ANCHOR`） |
| `custom` | `false` | 腔体 / 地表件由分区建场函数负责，**总装的通用丘循环跳过** |
| `only480` | `false` | 仅生产默认档生成（K-19） |
| `den` | 既有 | 黑巢（不动） |

三点说明：

- **一行 = 一个锚**。N 稿的「N-08 地面 3 锚 · N-09 塔顶 2 锚 · N-11 柱顶 2 键」各成一行（`vis: true`），不做一行多锚——复用现有「一巢一存量一再刷」的全部机制，schema 不引入嵌套。
- **平移器要对缺省字段跳过**。现 `advShift`（:173–178）对不在场的字段会写出 `NaN`；新行走巢位核心的 `advNestRows(raw)`，逐行只平移在场的坐标键。
- **档位取法**（主稿 R-G10）：行有 `y` 且 `y < 17` → 地层档 `advTierY(y)`；否则环带档 `advTierAt(玩家位置)`。两档并存不取更严的。

#### A.4-2 难度表与「退化档」

`ADV_TIERS` 六行：D0~D3 取主稿 §3.4.2 的四档数值（夜怪封顶 12 / 13 / 15 / 18 · 伤害封顶 4 / 10 / 11 / 12 · 巢守存量 · 再刷间隔 · 索敌 / 收队 · 夜池），另加一行 `LEGACY`，数值等于现网常量（`ADV_NIGHT.CAP = 12` :2901 · `ADV_DMG_CAP = 10` :2829 · `ADV_NEST_MIN/MAX = 2/3`、`RESPAWN_T = 60`、`AGGRO_R/LEASH_R = 12/16` :2823–2828）。

`advTierOf(row, px, pz)`：`row.tiers` 为真才查环带 / 地层，否则返回 `LEGACY`。`ADV_HOME_ROW`（:2911）加 `tiers: true`，三张远征图的行不加。这样壳层只有一条代码路径，「其他图逐字节不变」是一句可断言的话（非 home 行恒得 `LEGACY`，且 `LEGACY` 数值逐项等于旧常量），不是两套分支。

既有纯函数签名不动：`advMobDmg(m)`（:2867）、`advNestStep(alive, t, dt)`（:2855）、`advNightStep`（:2941，「签名冻结」）。按档的新函数另起名字，壳层换调。

#### A.4-3 真宝箱

- **静态清单** `ADV_LOOT_CHESTS`：74 行，内容坐标书写、`advShiftAll` 平移。数据测试不必建场即可断言 28 / 27 / 13 / 6 与分区配额（K 8/6/2/0 · N 7/8/4/2 · S 7/8/4/2 · U 6/5/3/2）。
- **运行期索引**（loot-core）：建场期「坐标 → 档」登记，先例 `advOreSpots`（:666，建场期累积、`advOreSpotsReset` 进场清空重建）。两个白名单的清空必须同拍。
- **落位由件负责，数据由清单负责**：分区建场函数调用 `advLootRegister('K-13-C1')`，坐标与档只查清单，不抄第二份。
- **查不到回落**现网两张表（`ADV_DEN_LOOT` / `ADV_DEN_LOOT_SMALL`，adventure-dims-core.js:319–337），副本与体验馆零变化。
- **掉落表要两种扩形**（主稿 §3.3.2 说「与 `ADV_DEN_LOOT` 同形状」，实际不够）：
  - 等权候选（「apple 2~3 或 bread 2~3」「pick_iron / axe_iron / … 等权」）→ `any: [[候选…]]`；
  - 材料包 rare（T4「滑翔材料包 = gold_ingot 4 + string 2 + leather 2，p=0.5」）→ rare 条目带子清单，同一次掷骰。
  - 范围条目不必扩：现形 `[id, 保底, 加成掷数]` 已覆盖「2~3 = 2 + 1 掷」「4~8 = 4 + 4 掷」。
  - 建议做法：loot-core 的 `advLootRoll(rnd, table)` 先把 `any` 与材料包归一成标准 rolls，再交 `advDenLootRoll`（:343–356）——**掷骰本体零改**。
- **专属表**：K-02-C1 应急食盒是「T1 食物专表」（K 稿 B.2 / E 节），清单行用 `table` 覆盖缺省档表。

#### A.4-4 压平区行的档位条件

`ADV_FLATS`（:333 起）经 `advNoiseAt`（:442–448，`flats: ADV_FLATS`）进入高度场，补平表 `advFootTab`（:439）惰性建。**压平区行必须在 `advBaseTerrain()` 之前就绪**，而分区核心装载在 adventure-core 之后、建场又在运行期——所以：

- 四档同构的行（K 的风车、灯油棚等，锚在小屋常量上）直接进 `ADV_FLATS`；
- 仅 480 档的行（N 稿 N-M02 的 17 行、S 稿 S-J09 的 1 行）**也进 `ADV_FLATS`**，带 `only480: true`；adventure-core 加一个薄函数 `advFlats()` 按档过滤后喂给 `advNoiseAt`。
- 不采用「分区核心登记压平区」的做法：`-core` 后缀要求加载零副作用，而且第一处 `advHeightAt` 调用早于任何分区建场函数。
- 代价是分区工单要改 adventure-core 的 `ADV_FLATS`；纯追加行，冲突面小。

#### A.4-5 交界接口表

U 稿 I.1（:1092–1111）与 I.2（:1113–1129）已经是两张表：接口锚点（两侧各负责什么、从哪一格接）与禁入足迹。它们被 K / N / S / U 四个建场函数和测试消费，手滑炸在运行时（井筒对不上头架），符合 conventions §1.10 升格判据 → 独立成 `-registry`，测试对着消费端断言（例：`A-N-MINE` 井口心 = north-core 的 N-14 头架心）。

### A.5 建场总装新序

现状 `advBuildWorld`（:2610–2637）18 步。新序（▲ = 新增）：

```
advBaseTerrain();  advBuildLake();
▲ advBuildUndergroundCarve();            // U 批 A：只掏不加件（湖之后、散矿之前；U 稿 B.13）
advScatterOres();
for (p of ADV_PITS) advBuildPit(p);  advBuildCave();
▲ advBuildUndergroundDress();            // U 批 B：硐道口 + 接口厅 → 保底矿 → 液体 → 道具
                                         //   （两坑与山洞之后、巢穴建场之前；U 稿 B.13）
advBuildHut();
for (n of ADV_NESTS) 分派(n);            // 改：custom 行跳过通用丘（§A.7-3）
… 既有 T5 四件与主题件（Plaza … Stones）
▲ advBuildK();  ▲ advBuildNorth();  ▲ advBuildSouth();
▲ advBuildPaths();                       // 路床与 K 段引导物（结构件之后、带与植被之前）
advBuildEdgeBands();
… 既有植被段
```

档位判据统一成三个薄函数（放 adventure-core，挨着 `advInCore` :185–192）：

| 判据 | 语义 | 用在 |
|---|---|---|
| `advOnlyProdTier()` | `ADV_O.x >= 160`（仅生产默认档 480；现仓「非 160 档」的既有写法是 `ADV_O.x > 0` :1412） | 远圈件、压平区行、`only480` 巢位行 |
| `advInKRect(x, z)` | 内容坐标落在 [0,160)² | 主稿 §3.10「件中心落在该档 K 矩形内才生成」（K-19 在 320² 的 K 矩形外） |
| `advOnOpenLand(x0, z0, x1, z1)` | 矩形全在档内世界内、且不压该档的任何带足迹。带足迹取 `ADV_EDGE_GEOM` 各向矩形（`ADV_EDGE_BASE` :1298 起，带内各量按离外缘格数取值，四档各自正确）；160² 下它等价于 `advInCore` 的补集 | 小档的 U 生成范围（E-8，见 §C） |

### A.6 壳层改动面（`js/modes/adventure.js`）

| 函数 | 改动 | 工单 |
|---|---|---|
| `advSpawnNest(i)`（:1379–1388） | 行有 `y` → spawn 后显式落位（先例 `advDenLay` :3012–3027 直写 `m.pos.y`）；落位校验不过重掷，`FR-K-NEST-SPAWN-RETRY` = 3 次不过本拍作废；巢主与个体乘数走既有通道（`hpMult` / `speedMult` / `Mobs.scaleTo`） | T-FOR-05 |
| `advNestTick`（:1389–1395） | 四道门：近场首刷 / 远场卸载 / 平息门 / 王座箱门；存量与再刷间隔读档；卸载 = `Mobs.remove`（不掉落不计击杀） | T-FOR-05 |
| `advSeedMapMobs`（:2604–2643） | `:2608` 的「逐巢首刷」改为只对无 `near` 的行执行 | T-FOR-05 |
| `advMobAI`（:1640） | 索敌条件读 `advSafeZoneAt` / `advHomeSafeAt`；索敌与收队半径读档 | T-FOR-03 |
| `advNightLayRing`（:1432） | 封顶与夜池按环带；落点门加家环与落点安全圈 | T-FOR-03 |
| `advPlayerDied` | D 稿 S-1 / S-2 / S-9 / S-10（流程不变版） | T-FOR-08 |

`advNestT.length` 随行伸缩（:2406）已是现成机制，行数增加不需要改。

### A.7 施工红线（七条，逐条对过源码）

1. **地下巢站位 y 的引擎上界**。`Mobs.groundHeightUnder(x, z, refY)`（mobs.js:321–347）的「洞」判据是 `列顶站面 > 脚高 + 2.5`（:324）；不满足时走近场分支，把怪抬回列顶。本地地表站位 24（列顶 23）时，巢腔站位 **y ≤ 21** 才落在洞分支，且 y = 21 的余量只有 0.5。主稿 §3.5.1 的普通巢站位上界恰好是 21。→ 每个地下巢的验收加一条探针：在巢心站位放一只怪走 N 步，`pos.y` 不变、不嵌墙。若 y = 21 不稳，上界需要设计线下调，**施工中不得自行改巢腔几何**。
2. **巢心读数点**。`BLOCKS[B_SPAWNER] = {…, light: 5}`（config.js:545）没有 `solid: false`，按缺省实体判为挡光，巢心格自身的方块光恒为 5。规格「巢心格方块光 ≥ 8 → 不刷」字面实现永不触发，而且「建场后断言巢心格 < 8」会空转通过。→ 平息门与建场断言统一读**巢心六邻格方块光的最大值**。连带：主稿 R-G7「场景常亮光源离巢心 ≥ 8」只对火把（光 14）成立，对灯块 / 发光岩（光 15）需要 **≥ 9**；设计实距全部 ≥ 13（K 稿 B.2「≥ 17」、U 稿 D.4），无需改任何坐标，只需改文字。
3. **追加巢位行时总装会多建丘**。`for (const n of ADV_NESTS) (n.den ? advBuildDenNest : advBuildNest)(n)`（:2621）对每行无条件建丘。新行必须带 `custom: true` 并改分派。
4. **其他图逐字节不变**。desert / snow / swamp 的巢位行只有 `{x, z, kinds}`（adventure-maps-core.js:521 / 534 / 547），新字段一律可选、缺省即现状；每张机制工单的验收含「三张远征图 + den + nether 的既有测试零改动」。
5. **确定性**。建场零 `Math.random` 的红线不变；盐值按主稿 §5.3 分段（K 91xx · N 92xx · S 93xx · U 94xx）。运行期刷怪的 `Math.random`（`advSpawnNest` :1381–1384）是现状，不在本批改动面。
6. **加载零副作用**。新 `-core` / `-registry` 顶层只许常量与函数声明；任何「注册」都发生在建场期（`advLootRegister` 等），不在装载期。
7. **测试装载清单**。7 个测试文件直接建场（adventure-core / adventure-den / adventure-maps-core / adventure-mode / showroom-mode / size-tiers + `test/helpers/sized-world.js` 的 `FILES` 清单），20 个引用 adventure-core.js。`advBuildWorld` 调到分区核心之后，这 7 处必须补装新模块，否则 `ReferenceError`。boot 冒烟（index.html 真实顺序）是兜底。

### A.8 需要立 ADR 的只有一件

死亡代价推翻写进 MISSION 的「零惩罚」口径 → ADR 一件（D 稿 §6.5 已给决策 / 背景 / 替代案 / 后果四段草稿）。仓库现有 ADR 到 0030（0027 空缺），**下一可用号 0031**，以立时仓库实际为准（README 有撞号注记在案）。其余改动均可逆：模块切分可合回、能力旗标可摘、建场件可裁，不立 ADR。

---

## B. 工单图

工单号 `T-FOR-nn`（FORest）。每枚工单一枚 PR；红测先行，失败原因分类留档；合并前 `npm test` + `npm run lint` 零错。CI 是 Node 20（`.github/workflows/ci.yml`），测试侧别用更新版本的 API。

### B.1 首批两枚微票（零设计依赖，先行）

**T-FOR-00 · lint 范围卫生（eslint 豁免 `.scratch/`）**

- 现状实测（2026-11-29）：`npx eslint . --format json` 共 499 个文件，其中 `.scratch/` 159 个、`.code-review-graph/` 1 个（`d3.v7.min.js`，工具产物）。这些文件不匹配任何 `files` 块，解析出的配置是 `rules: {}`——**能致红的只有解析错误**（PowerShell `>` 重定向写出的 UTF-16 坏档、带顶层 `return` 的脚本），不是规则违例。先例：2026-11-16 DLG-01 因此红过一次（`.opencode/power-luna/feedback/2026-11-16-vw3-train-engmgr-retro.md` §7）。
- **对派工原文的订正**：派工写「eslint / stylelint / htmlhint 豁免」。实测 `npm run lint` 是 `eslint . && stylelint "css/**/*.css" && htmlhint index.html`，后两关只扫 `css/**` 与根 `index.html`，**从未扫到 `.scratch/`，无需也不应改**。
- 改动：`eslint.config.mjs` 的 `ignores` 加 `'.scratch/'` 与 `'.code-review-graph/'`；**同票联改 `docs/conventions.md` §7.7**（:356–358 现文「eslint 不豁免 .scratch，gen js 禁入仓库——town 线裁决一在案」）——这是改一条已登记的约定，属规约裁量。
- 若规约侧不批：退化为批次纪律条款——`.scratch/` 内探针脚本须能被 espree 以 module 模式解析（无顶层 `return`、非 UTF-16），或改用 `node -e` 内联。
- 验收：`npx eslint . --format json` 文件数 499 → 339；`npm run lint` 退出码 0；在 `.scratch/` 临时放一个带顶层 `return` 的 `.js`（不提交）lint 仍为 0，验后删除。

**T-FOR-01 · README 设计权威索引补行**

- 六个文件入 `docs/README.md`「设计权威」节（:17–31）：主稿 + K / N / S / U 四附录 + D 稿（D 稿 §6.5 也把索引行列为待补）。形态随该节既有体例（一个主题域一条、行内多链接），不强制六个物理行。
- **他线在途改动**：`docs/README.md` 第 25 行有菜单线未提交的改动（`design/arena-tank-menu-pad-spec.md` 链接）。本票只动森林重规划条目，提交用 `git add -p` 只暂存本票的块；或与菜单线约定先后。
- 无测试约束索引完整性（conventions.test.js 没有索引检查）；相关的只有零死链测试（:96–121，六个文件都已存在）与黑话回流检查（README 在豁免集合内）。
- 验收：`npm test` 零变化；`git show --stat` 只有 README 一个文件、且不含第 25 行的改动。

### B.2 P0 机制泳道（7 枚）

**T-FOR-02 · 难度核心（纯）** — 主稿 R-07 / R-05 判据 / R-U10 判据 / N-M05 判据；§3.4.2、§3.1.2、U 稿 R-U10、N 稿 N-M05
- 新建 `js/adventure-difficulty-core.js` + 同名单测。`ADV_TIERS` 六行、`advTierAt / advTierY / advTierOf`、`advHomeSafeAt`（家圆，半径 24 = `FR-HOME-SAFE-R`）、`advSafeZoneAt`（家圆 ∪ 两条新手硐道安全区矩形，`FR-U-ADIT-SAFE-ZONE`）、`advLandingSafeAt`（三门锚 + 半径 9 + 走廊矩形，`FR-N-LANDSAFE-R` / `FR-N-LAND-CORRIDOR`）。
- 硐道安全区矩形以 `ADV_PITS` 为锚派生（函数求值），装载期不读 adventure-core 的常量。
- 验收：四档数值逐项对 §3.4.2；`LEGACY` 逐项等于旧常量；安全区每条边界内外各取一点；零 THREE / 零 DOM / 加载零副作用。

**T-FOR-03 · 难度接线（壳）** — R-02 / R-03 / R-06 / R-05 / R-U10 / N-M05；主稿 §7.1 #1 #2 #3 #9 #10 #18
- `advNightLayRing`：封顶 `advNightCapAt`、夜池按环带（取法与 `advEdgeNightPoolAt` :2788 同构，带主题优先）、落点门。`advMobAI`：索敌与收队半径读档；玩家在安全区内不索敌、已在追的立即收队。`advMobDmg` 改读环带封顶经新函数。
- 验收：家环内不刷不索敌；D0 单击 ≤ 4（血 5 挨一下剩 1）；远征图 `advTierOf` 恒 `LEGACY`，相关既有测试零改动；160² 建场快照不变（本票不建场）。

**T-FOR-04 · 巢位核心（纯）** — R-04；主稿 §3.5；§A.4-1
- 新建 `js/adventure-nest-core.js` + 同名单测。schema 单源与 `advNestRows`、`advNestGate`、`advNestSpot`、`advNestUnload`、`advNestCoreLit`（六邻取最大值）。
- 验收：滞回带（48 首刷 / 64 卸载；96 / 112）边界内外各一点；光照门用真实 `light-core` 在 vm 同一上下文里跑 `computeAll` 的探针（火把相邻 → 命中；光源距巢心 8 格灯块 → 命中、9 格 → 不命中）；`advNestRows` 对缺省字段不写 `NaN`；schema 外的键必红。

**T-FOR-05 · 巢位接线（壳）** — R-04 四件；§A.6
- `advSpawnNest` / `advNestTick` / `advSeedMapMobs` 按 §A.6 改；平息沿反馈（音效复用 `win` + toast「巢穴安静下来了」，主稿 §3.5.3）；王座箱门读格。
- 验收：黑巢行（无 `near`）仍进场即刷、常驻不卸载（R-G1 例外）；其他图巢穴测试零改动；**守卫不上地表**（地下巢 y 落位后走 200 步不越出腔体）；18 只同屏时桌面档 `update` 耗时记录进回执（`FR-MOB-CAP-MAX` 的回填依据，iPad 5 读数另回填）。

**T-FOR-06 · 真宝箱分档** — R-01；主稿 §3.3；§A.4-3；E-5
- 新建 `js/adventure-loot-registry.js`（74 行，本票先录 K 的 P0 段 + 全表占位行可选）与 `js/adventure-loot-core.js` + 同名单测。`advLootChestPlan` / `advLootChestSmallPlan`（adventure-dims-core.js:365–386）按位置取表；`paired-block-core.js:79` 一行透传位置。
- 首个消费者：望塔顶角箱 51 → 72（K-13-C1，T2），改 `advBuildTower`（:1063）。E-5 结论：储物箱走全局大宝箱账户，结构箱不在箱轨账本（GLOSSARY「大宝箱」：只有玩家放置的箱子进账本），**内容零丢失，「老档保留 51」不需要**；玩家已打碎的格子 edits 记空气，重放后新箱不出现，与一次性语义一致。
- 验收：四张表里的物品 id 全部存在于 `ITEMS`；等权候选与材料包的分布用注入 rnd 逐支路断言；未登记坐标回落旧表（副本 / 体验馆测试零改动）；480 建场后零 `B_CHEST(51)` 场景箱；登记表与 `advOreSpots` 同拍清空。本票改 160² 世界（望塔顶角一格），适用建场工单的共同验收 ① ②（§B.3）。

**T-FOR-07 · 造型变体机制（引擎件）** — §A.1；§10.4.1 `M-*`
- `MobLookKit` 加惰性派生（变体档案记「基于谁 + 补丁」，首次 `rig()` 时求值，保持声明期零依赖）；`Mobs.spawn` 加 `opts.look`；三处骨架消费点与 `debrisOf` 读 `m.look || m.type`。
- 批次按 rig 分（`getMobBatch` :66，每型一份材质），变体自带材质批次，现有怪零影响。
- 白名单测试扩规则（`test/mob-look.test.js:70–73` 现只放行 `town_` 前缀）：`<base>-<variant>` 且 base ∈ `MOB_TYPES` 的键放行；变体文件必须声明 `from`。变体**不是新怪种**：`m.type` / `m.cfg` / 掉落 / AI 不变。
- 验收：`instanceColor` 是乘性 tint（:127），表达不了换色与像素补丁——以「黄眼 → 青眼」的像素断言证明实例级换色不可行、档案级可行；既有全部造型档案的贴图缓冲逐字节不变。

**T-FOR-08 · 死亡代价机制 + ADR + 文档修订** — D 稿 P0 机制票（S-1 / S-2 / S-9 / S-10 + 流程不变版）；C3；E-16 / E-18
- `advDeathPlan` 出参 `hp: ADV_DEATH_HP`（5）；`HungerCore.rescue(st)`（饥饿 `floor(h/2)`、饱和 0、耗竭 0）；`advDeathSpawn`（账本落点在家环内才用，否则回落 `ADV_SPAWN`，`advMapDeathPlan` 口径同步）；话术表 `ADV_RESCUE_SAY`。家环半径与 T-FOR-02 的 `ADV_HOME_SAFE_R` 同一个常量（D 稿 `DR-HOME-R`「随总纲取值」）。
- E-16 答复：读档兜底已是满血（adventure.js:5779–5780，`advLoad.hp >= 1` 才采用，否则 `maxHp`）——**保留不改**，本票补一条零变化基线测试（存档 hp = 0 / 缺键 / 超界 → 满血）。D 稿 T-9 / T-10 两条工程核实项：T-9 同上；T-10 候选复用 `advBedSpot`，结算帧在切图同步建场之后，方块读有效（签名由测试岗核）。
- ADR-0031（D 稿 §6.5 草稿四段）；文档修订按 D 稿 §6.5「建议改为」列**逐字**落：GLOSSARY 三词条（探险模式 / 过渡页 / 饥饿核心）、`docs/hunger-spec.md` D15、MISSION 一行。措辞是设计线依 PO 原话给的，工程不另造；GLOSSARY 一览计数随改（conventions.test.js:370 验平）。
- 验收：D 稿 §6.4 单测面逐行；`test/showroom-mode.test.js` 零改动（原地复活政策不变）。

### B.3 P0 建场泳道（10 枚）

每枚建场工单的共同验收（下称「建场四件」）：
① 160² 快照随票重定基线，并附**差分比对**——用 `git show <基线提交>:js/…` 把旧版源码装进第二个 vm 建场，断言新旧差异格 ⊆ 本票申报的足迹矩形；② 越界写哨兵零命中；③ `advBuildWorld` 480² 耗时（开发机）记录进回执，超基线 1.5× 即停并回报（红线 `FR-BUILD-TIME-MULT` ≤ 2.0）；④ 树叶件过真清扫器 `CascadeCore.cascadeSweep` 零移除（主稿 §10.7 #30）。

**T-FOR-09 · 建场骨架** — R-U13；U 稿 I.1 / I.2；§A.3 / A.5
- 新建 junction-registry（锚点表 + `ADV_U_KEEPOUT`）、paths-core、四个分区核心，**含头注与同名单测**；`advBuildWorld` 接新序（U 稿 B.13 两批）；三个档位判据薄函数；`advFlats()`；巢位行分派改 `custom` 跳过；index.html 加 6 行脚本（本票新建的 6 个模块；机制四件由 02 / 04 / 06 各自加）；7 处测试装载清单补齐（§A.7-7）；新模块的 GLOSSARY 词条。
- 验收：五个新入口此时是恒等函数——**建场结果与接线前逐字节一致**（160² 快照不变，是一条真断言）；交界表对着消费端断言；档位判据在 160 / 240 / 320 / 480 四档各取点；boot 冒烟绿。

**T-FOR-10 · 地下批 A（掏洞）** — P0-11；R-U03；U 稿 B.1~B.4、B.13
- `advBuildUndergroundCarve()`：U-00 灯房、U-01 / U-02 厅室与环巷（不含硐道口）、家下环四边与两厅、各龛；标准件 `advBuildShaft`（3×3 中心柱螺旋）。
- 验收（另加）：叠置留厚（上下 ≥ 2 格实心、并行壁厚 ≥ 1）与坑下留守（坑心 2 格内空气顶 ≤ 最低石面 − 2）的探针逐对；小档裁剪按 §C E-8 的几何判据——**任何 U 空气格不在带足迹列之下**、不在屏障列之下；U 空气顶 ≤ 19。

**T-FOR-11 · 新手硐道 + 接口厅 + 保底矿 + 密度回填** — P0-6；R-U01 / R-U05 / R-U11；主稿 §3.2
- `advBuildAdit`（两条新手硐道 + 灯房 + 支架门口）、TN-V 接口厅（山洞之后，U 稿 I.1 `A-CAVE-END`：穴室东界以源码 223 为准）；`advGuaranteeOre(candidates, id, min)` 与 `advVein`（唯一写方块口 = `advTryOre`）；`ADV_ORES[].p` 回填 0.005 / 0.0016 / 0.0012 / 0.0006；家下环金腔。
- E-9 结论：钻种子 y 带保持 [0,5] **不改**——改 `yLo` 会让四档的矿分布与快照全部漂移，而设计 §3.2.1 的现状基线是按现网算的；y0 种子格本身不可挖，但簇内邻格可挖。回执附探针读数（160² / 480² 钻块总数、位于 y0 的占比）供设计核对稀缺数值。
- E-10 结论：现网已处理——`advOreRegenTick`（adventure.js:4196–4223）到期时按**当前基座**的 `advOreSpots` 查矿种，「查无 = 孤儿账一并核销」，不回填、不残留。零改动，本票补一条零变化基线测试。U 稿 I.3 建议的「回填一次原矿种」做不到：账键不存矿种（`advOreKey` :3343）。
- 验收（另加）：保底矿探针（`FR-ORE-GUARANTEE-COAL/IRON` = 12 / 8，`FR-U-VEIN-*`）；q9 / q11 / q15 任务链在 160² 上仍可完成（探针或既有测试）。

**T-FOR-12 · 地下道具层（矿场件）** — R-U02 / R-U09 / R-U12；U 稿 B.2 / B.3、F.1、D.3
- `advBuildMine` 的道具层：支架（`P-U01` 经 PrefabKit）、轨道（`B_RAIL_OLD`，R-11）、灯、支架门、箱（`advLootRegister`）、引导物件；三处矿场守卫巢位行（带 `y`，`custom`）。
- 依赖素材 T-FOR-A1 / A2 / A3 与 T-FOR-05。
- 验收（另加）：`FR-U-GUARD-DOOR-LEAK` 的实机项（两扇门都开着，硐道最深处与灯房各站 2 分钟，守卫 0 次索敌）归走查，单测面为安全区判据；`texture-atlas` 的 `count` 由 T-FOR-A1 一次改到 81（含本票消费的 `T-U01`），本票不再动。

**T-FOR-13 · 家** — P0-7 / P0-1 的建场面；K 稿 B.1~B.3、F.1 `N-K12`
- 小屋周边 / 农田扩容 / 畜栏两道门 / 广场枢纽件；复活保障三件（16 根已点灯柱 + 门灯 + 应急食盒 `K-02-C1`）；家标风车 `PrefabKit.place('windmill-tower')` 缺省静态叶片（`sailStatic: true`，prefab-kit.js:893）+ 顶灯 + 压平区一行。
- 灯柱等引导物件取自 paths-core（T-FOR-15 先行，或本票先内联后由 T-FOR-15 收编——二选一由经理排期定，不要两边各写一份）。
- 验收（另加）：常亮光源计数 ≤ 24 盏（R-G3 口径）；出生点到农田、畜栏门每格方块光 ≥ 1（K 稿 B.2 H2）；R-G8——`stilt-hut` 缺省 `chest: true`（prefab-kit.js:303）不得落下储物箱 51。
- 可按「K-01」与「K-02 + K-03」拆两枚。

**T-FOR-14 · 两坑口 · 山洞口 · 湖 · 望塔** — P0-7 / P0-3；K 稿 B.5~B.8、B.10
- 两坑保留漏斗 + 矿井头架 / 安全栅栏 / 冷篝火 / 路标石（硐口正前方 3 格不放高于踩面的件，U 稿 I.1）；山洞口东侧阶；湖的码头与垂柳；望塔起飞坪 + 垛口上木栅栏护沿 ×20（主稿 §10.7 #31）。
- 依赖 T-FOR-11（硐口几何）与交界表。
- 验收（另加）：望塔护沿探针（20 格原为空气、垛口基座为圆石、真清扫器移除 0、不碰楼梯口与顶角箱）；R-G12 逐处排查结论（§10.7 #32）钉成测试。

**T-FOR-15 · 路网与引导物 + 到达体验** — P0-8 / P0-10；R-17 / R-18；K 稿 G.1~G.5、N 稿 G.1 / G.6、S 稿 G.1 / G.4
- `adventure-paths-core.js` 实体化：路床（四径 / 外环 / 内环，东径零变化）、K 段引导物落位、`advPathCorridorAt`（R-G11：通廊两侧 3 格约束路径家具的边界；落点走廊内不得有高于 1 格的件）；让树表 13 处进 `advTreeSpots` 删除清单（K 稿 G.5）；北 / 南 / 西三处落点。
- E-6：让树 #3 #4 两点 (307,241) / (312,239) 是近圈的新地树，位于东径轴线（z 234~235）南侧 4~7 格的通廊外带内。town v2 的件全部在 x ≥ 448 的东带里（引道 x∈[468,475]，N 稿 B.18 / I.3），两点离它们 136 格以上——**让树不触碰任何 town v2 件**。「对表」保护的是 v2 的构图母题「主径轴线全程贯通、一眼看穿门到塔」（镇东界景观 v2 §3）：通廊被树冠遮住才需要让。本票用 480 的 `advTreeSpots` 清单确认这两棵确为新地树，把删除清单钉进单测，并断言轴线通廊（x∈[304,468)、\|z − 234.5\| ≤ 8）内零树。
- E-1：到达朝向与规格注释相反属实（§C）。设计已声明两种朝向下到达体验都成立 → **本票不改朝向**；若设计线后续要求「面朝图内」，作为本票的追加子任务处理（只改回家落点一侧，不动远征门）。
- 验收（另加）：通廊内无高于 1 格的件；落点 9 格与走廊内无件；160² 四个落点位置逐字节不变。

**T-FOR-16 · 成簇野林 + 桦树** — P0-9；R-15；N 稿 N-M03、F.1 / F.2；主稿 E-3 / E-14
- 9 簇簇清单（带盐值）与建场；`ADV_NEWLAND.tree.far` 0.0008 → 0.0004；`advTreeBlocked` 接簇；`SceneKit.tree` 可选 `ids`；config 两行（`B_BIRCH_LOG` / `B_BIRCH_LEAVES`，叶 `need {id: B_BIRCH_LOG, dist: 4}`）；图集 3 格。
- E-14 结论：可行，引擎层只加几何；第 6 参缺省逐字节不变有测试钉。
- E-3：旧规格 `docs/design/world-tuning-expansion-full-visual-spec.md` 表 DENS-F 加一行后继指针（文档一行，随本票）。
- 依赖 T-FOR-A1、T-FOR-15（簇避开通廊与落点走廊）。
- 验收（另加）：簇树位进再生清单的接口留给 T-FOR-27（R-08），本票只保证 `advTreeSpots` 对簇内格返回真；K 稿 K-20 巨橡是 P1，不进本票。

**T-FOR-17 · 黑巢地上前庭** — P0-3；R-10；K 稿 B.4；主稿 §3.1.3、§10.7 #22
- 前庭件（翻倒灯柱 / 浅弹坑 / 苔石斑 / 白羊毛茧）；`ADV_NESTS[3].kinds` 改守卫池、派生锚 `ADV_DEN_GUARD_ANCHOR`、`ADV_ERUPT.POOL` 只换池不改配额、涌出怪游荡半径 `FR-K-DEN-WANDER-R`。
- E-2：`q26_den_chest.hint`（adventure-core.js:4057）「东北边的黑石丘下」→「西边的黑石丘」。这是给孩子的 TTS 文案，改字按主稿 §11 E-2 的建议原文，不另造；查有无测试断言该字串。
- 验收（另加）：丘体与副本维度内部零变化（副本测试零改动）；黑巢守卫锚距西径 K 段 ≥ 14 格。

**T-FOR-18 · 近巢地窖** — P0-3；K 稿 D.1
- K-09 掏腔（入口阶梯 / 入口厅 / 后阶梯 / 巢心室）、地盘标记环、真宝箱 `K-09-C1`、`ADV_NESTS[0]` 行加 `y / near / ring`。第一个显式 y 落位的地下巢。
- 验收（另加）：§A.7-1 的「守卫不出地表」探针在此首测；巢心六邻最大方块光 < 8 的建场断言；「出生点就在近场首刷半径内，出门即遇守卫」（主稿 §10.8 #9）的行为测试；后阶梯 1 格级双向可走。

### B.4 P1（10 枚，可并行）

| 工单 | 内容（规格出处） | 依赖 |
|---|---|---|
| T-FOR-20 · 北野主体 | N-M01 `advBuildNorth()`（结构段、480 档）· N-M02 压平区 17 行 · 10 地标 · 带内点缀 N-M09 · N-M04 引导物 · 树线密度回填（N 稿 F.1） | 09、15、A4 |
| T-FOR-21 · 北野五巢与高处锚 | N-M07 锚表（五巢地下 + 地面 / 塔顶 / 柱顶可见锚）· N-M08 巢心光距校验（全分区通查）· N-M13 嘎枝备选版 | 05、20 |
| T-FOR-22 · 南野主体 | 10 地标 + 带内点缀 · S-J07 引导物与地灯 · S-J08 路床南段 · S-J09 压平区 1 行 · S 稿 F.5 盐值表 | 09、15、A4 |
| T-FOR-23 · 南野五巢与逃生井 | S-J01 五巢巢位行 · S-J02 巢主乘数 · S-J06 敞口版逃生井 + 螺旋梯 · S-J10 常驻女巫（E-15） | 05、22 |
| T-FOR-24 · K 其余件 | K-10 / K-11 精英巢（后阶梯隧道，全区零敞口竖井）· K-19（`only480`）· K-12 松林营地 · K-14~K-16 节点件 · K-20 巨橡与簇 · K-21 灯油棚 · K-22 老屋基 | 09、16、A4（M-K01/K02 可裁） |
| T-FOR-25 · 天空层 | 起飞坪 · K-18 教学岛链 · N / S 浮岛链 · R-G9 锁定带屏障背面禁入（R-20） | 15、20、22 |
| T-FOR-26 · 地下 P1 段 | U-03 / U-04 · U-06 / U-07 主干 · U-09 深暗之主（封井版逃生井 R-U15）· 落水洞 ×3 · 暗河 / 岩浆池 · R-U07 蠹虫巢 · 锈断轨道 `B_RAIL_OLD_BROKEN` 的 config 行（图集 `T-U02` 归 A4） | 12、A4 |
| T-FOR-27 · 野群与簇树再生 | R-08（簇树位接进再生清单）· R-09（`ADV_LIVESTOCK_HERDS` 加 4 行、繁育判据、`advHerdClamp` 参数化） | 16、03 |
| T-FOR-28 · 救护过渡呈现 | D 稿 P1 呈现票（S-3 ~ S-8）：先行一拍两段化、`mkRescue` 状态机、暮色皮、素材 DR-A1~A7、`rescue_lift` 音效、HUD 复活扫掠与先吃提示 | 08、A6 |
| T-FOR-A4 · P1 素材 | 蓝图行 `P-S01` / `P-S02` · 造型变体 `M-S01` / `M-U01` / `M-N01`（可选）· `M-K01` / `M-K02`（P2 可裁） | 07 |

P1 的真宝箱 T3 / T4 **随所在件同批**，不单列。

### B.5 P2 占号与追认项（8 + 1 枚，不排期、不开工）

T-FOR-30 幻翼与俯冲 AI（R-12）· 31 分裂 / 瞬移行为（R-13）· 32 环带 BGM mood 与地下声（R-14）· 33 三条径向主干与连通点（P2-2、R-U18、N-M14、S-J13）· 34 灯路复明 + 塔根雾带（N-M06 / N-M15）· 35 地下雾色 / 环境光按层分档（R-U16）· 36 让步梯第 1 级（iPad 5 不达标时条件触发，主稿 §4.3）· T-FOR-A5 P2 音频与特效（`A-U01` / `A-U02` / `F-U01`）· T-FOR-40 风车叶片旋转（追认后，§G）。

P1 / P2 工单要预留的接口只有三处，都在 P0 就位：巢位行的 `y / near / lord`（P1 的 14 处巢直接加行）、`advLootRegister`（T3 / T4 只是清单行）、交界表的连通点坐标（P2 隧道开工时行已在）。

### B.6 依赖图与泳道

```
00 ─┐                                   （微票，无依赖，最先）
01 ─┘
02 ─→ 03 ──────────────┐
04 ────────────→ 05 ←──┤                 机制泳道（adventure-core 的纯函数面 + 壳）
06                    │
07                    │
02 ─→ 08              │
        09 ─┬→ 10 ─→ 11 ─→ 12 ←─ A1,A2,A3,05
            ├→ 13 ←──────── 15*
            ├→ 14 ←─ 11
            ├→ 15 ─→ 16 ←─ A1
            ├→ 17 ←─ 05
            └→ 18 ←─ 05
```

- 合并热点三处：`js/adventure-core.js`（`ADV_NESTS` / `ADV_FLATS` 加行、总装、K 存量件、植被）、`js/modes/adventure.js`（03 / 05 / 08）、`index.html`（09 一次加齐，后续工单不再动）。**建议合入顺序**：00、01 → 02 → 04 → 07 → 06 → 09 → 其余按完成先后，但 03 先于 05、10 先于 11 先于 12。
- 13 与 15 的先后由经理定（§B.3 T-FOR-13）；其余建场工单在 09 之后互不阻塞。
- 每张建场工单都会重定 160² 快照 → **同一时间只允许一张改 160² 世界的工单处于待合并状态**（含 T-FOR-06），否则快照基线互相踩。四路并行的是开发，合并是串行的。

### B.7 被测试固定的值清单（动到必联改，改要写明依据）

| 锁定值 | 位置 | 谁会动 |
|---|---|---|
| `ADV_NESTS.length === 4` | `test/adventure-core.test.js:96` · `test/adventure-mode.test.js:778` | 首个追加巢位行的工单（T-FOR-12） |
| 四巢落位 `map([x, z])` 逐项相等 | `test/adventure-core.test.js:122–123` | 同上（改成前四行或新期望） |
| `ADV_FLATS.length === 14` | `test/adventure-core.test.js:476` | 每个加压平区行的工单（13、14、20、22、24） |
| 160² 七场景快照 `SNAP_160` | `test/adventure-core.test.js:3677–3685`；`test/size-tiers.test.js:37` | 每张改 160² 世界的建场工单（主稿 §7.1 #17 授权重定） |
| `texture-atlas` `count = 77` | `js/texture-atlas.js` + 三处测试 | T-FOR-A1（+4 → 81）、A4 若涉及 |
| 下标引用 `ADV_NESTS[3]` / `[0]` | adventure-den / adventure-nether / adventure-core / edge-geometry / showroom-mode 七个文件 | 不动——尾部追加保索引稳定 |
| 装载 config.js 的测试须显式定档 | `test/conventions.test.js:504–523`（W4-00） | 每个新核心的单测（用 `{size: N}` 形） |
| GLOSSARY 一览计数 | `test/conventions.test.js:370` | 08、09 |

---

## C. 主稿 §11.1 转工程项（E-1 ~ E-18）落位

| # | 结论 | 依据 | 落位 | 阻塞 |
|---|---|---|---|---|
| E-1 到达朝向 | **属实**。`ADV_GATE_FACE`（adventure-maps-core.js:634–639）注释按 forward = (sin yaw, cos yaw) 写「面朝图内」；玩家视线与移动前向是 (−sin yaw, −cos yaw)（camera-rig.js:45；combat-kit.js:87、adventure-core.js:4525 同式）。按后者，四向落点都面朝来路。该表同时服务三张远征图的回程门——改常量 = 全游戏到达朝向的行为变更 | 设计已声明不依赖朝向 | T-FOR-15 不改；要改则作追加子任务，只动回家落点一侧 | 否 |
| E-2 黑巢提示语 | 改「西边的黑石丘」（adventure-core.js:4057） | 主稿 §8.1 #8 | T-FOR-17 | 否 |
| E-3 旧规格后继指针 | 文档一行 | 主稿 §7.1 #16 | T-FOR-16 | 否 |
| E-4 K-19 追加方式 | 尾部追加 + `only480` + `custom`；生成判据 `advInKRect` | 主稿 §3.10 | schema T-FOR-04，行 T-FOR-24 | 否 |
| E-5 望塔箱老档账 | 无需「老档保留 51」：结构箱不在箱轨账本，内容零丢失 | GLOSSARY「大宝箱」；`advCountChestEdits` 只数 edits | T-FOR-06 | 否 |
| E-6 东径让树对表 | 两点是近圈新地树，在东径轴线通廊外带内；town v2 的件全在 x ≥ 448 的东带，让树不触碰它们。对表保护的是 v2 的轴线通视母题 | N 稿 B.18 / I.3、G.3；镇东界景观 v2 §3 / §5 | T-FOR-15 探针确认 + 通廊零树断言 | 否 |
| E-7 气柱超顶 | **不封顶**。`UpdraftCore.query` 垂直界是 `[源 y, 源 y + h]`（updraft-core.js:54），不看 `WORLD_H`；voxel.js 对玩家 y 无上钳制。玩家会升到柱顶（可高于世界顶）再滑翔。设计按「封顶到 y≈46」估的续航偏保守，只多不少 | 同左 | 不改码；封顶语义若要做须另立工单并回设计 | 否 |
| E-8 小档 U 范围 | **工程定则**：U 件按 `advOnOpenLand` 几何判据裁——整件足迹在该档世界内且不压该档的带足迹才生成。160² 下家下环西厅（内容坐标 x∈[6,16]）落在西带深水足迹内 → 不生成；240² / 320² 下它在空地上 → 生成。**比 U 稿 I.3 的示意清单多出生成件**，属主稿 §3.10 授权的「由工程按档位裁」 | `advInCore` = 内容坐标 [32,128)×[24,128) | T-FOR-09 判据、10 / 11 执行 | 否 |
| E-9 钻种子 y | 保持 [0,5] 不改 | adventure-core.js:276、:633 | T-FOR-11 回执附读数 | 否 |
| E-10 矿位销账 | 现网已处理：孤儿账核销、不回填 | adventure.js:4196–4223 | T-FOR-11 补锁定测试 | 否 |
| E-11 land 不补采流体 | 本批不修；设计已用 3 格水垫闭合 | 主稿 §11 E-11 | T-FOR-26 落水洞验收按 U 稿 J.2 `FR-U-SINK-FALL` 实机采样 | 否 |
| E-12 `distHome` 是 xz 距 | 不改。`Math.hypot(hx, hz)`（adventure.js:1682）确为平面距，守卫可沿台阶追到地表口。加 \|Δy\| 索敌门是设计面的取舍，作为可选提议回设计线；T-FOR-18 / 21 / 23 的「守卫不出腔体」验收兜住浅层巢 | 同左 | T-FOR-05 票面注记 | 否 |
| E-13 巢心光距 | 读数点改**六邻格最大值**；R-G7 安全距对灯块 / 发光岩需 ≥ 9；实距 ≥ 13，坐标不动 | config.js:545；light-core `opaque` 规则 | T-FOR-04 定读法、T-FOR-21 全分区通查 | 否（文字待设计确认） |
| E-14 桦树 | 可行：2 新方块 + `SceneKit.tree` 第 6 参可选 `ids` | scene-kit.js:68–86 | T-FOR-16 + A1 | 否 |
| E-15 地图怪账本 | **没有覆盖 home 的通用账本**。现状只有进场播种 `advSeedMapMobs`（:2604）、畜类 dead 桶、会话旗。方案：home 地图行加 `residents` 常驻位数组（显式 y——现有 `witchHut` 分支把 y 写死为 `ADV_GROUND + 5`，:2640）+ 会话级内存 dead 旗（`advSessionResets` 归零，不随切图清，零新键）。「本次会话内」的实义 = 本次页面会话内 | 同左 | T-FOR-23 | 否 |
| E-16 读档 hp ≤ 0 | 兜底已是满血，保留；补锁定测试 | adventure.js:5779–5780 | T-FOR-08 | 否 |
| E-17 工程定性项 | R-12 幻翼：可行，P2——`advMobAI` 加巡航 / 俯冲 / 拉起三态 + 夜空刷怪通道，不开通用飞行 AI 框架。R-13 分裂 / 瞬移：可行，P2——mob-registry 个体特化表。R-19 风车旋转：可行，追认后（§G）。R-20 屏障背面禁入：可行，薄——逐帧位置判定 + `ModeKit.spawn` 送回 + 既有提示，P1。R-U16 地下雾：雾按 y 分档可行（`scene.fog` 逐帧插值，模式层允许 THREE）；环境光按 y 分档涉及光照 / 材质通道，**需先出探针** | 同左 | §B.4 / B.5 | 否 |
| E-18 ADR | 立，号 0031 | D 稿 §6.5 | T-FOR-08 | 否 |

---

## D. 素材分票（主稿 §10.4.1 实际 20 行 + D 稿表 ASSET-R）

本仓零位图资产：贴图格、造型、蓝图行、图标都是代码里的像素数据。归属按「谁对最终像素负责」划：贴图格 / 造型变体 / 图标 / 字符画归 asset-artist；config 方块行、蓝图行内核（几何）、`SceneKit` 入参归 implement-engineer，asset-artist 提供观感规格与验收。

| 素材工单 | 行 | 依赖的工程工单 | 验收要点 |
|---|---|---|---|
| **T-FOR-A1**（P0）· 图集格 | `T-N01` `T-N02` `T-N03`（白桦木侧 / 顶、白桦叶）· `T-U01`（锈蚀轨道） | T-FOR-16（config 两行 + `SceneKit.tree`）、T-FOR-12（`B_RAIL_OLD`） | 像素基线 16×16；`count` 77 → 81 与三处基线同步；逐格 Node 直测；N 稿 F.2 / U 稿 F.4 的色板 |
| **T-FOR-A2**（P0）· 蓝图行 | `P-U01` `mine-support`（3×1×3，`span` 变体到 4 宽；槽 = post / beam / brace；变体轴 = span · broken · heavy） | T-FOR-12 | 无箱槽无水；`PrefabKit.footOf` 足迹；U 稿 F.5 |
| **T-FOR-A3**（P0）· 造型变体 | `M-U02` 皮帽矿工（基于 zombie；帽 / 煤灰斑 / 灭掉的矿灯） | **T-FOR-07**（机制前置） | U 稿 F.6 逐像素规格；肤色 / 衣色不动；基座档案贴图缓冲逐字节不变 |
| **T-FOR-A4**（P1） | 图集格 `T-U02`（锈断轨道）· 蓝图行 `P-S01` `mine-headframe` · `P-S02` `raider-tent`；造型变体 `M-S01`（劫掠兽·营主）· `M-U01`（深暗之主）· `M-N01`（塔主，可选）· `M-K01` / `M-K02`（P2 可裁） | T-FOR-07、22 / 23 / 24 / 26 | 同上；`M-U01` 的「黄眼 → 钻石矿斑青」是档案级换色的验收样板；`count` 81 → 82 |
| **T-FOR-A5**（P2） | `A-U01` 滴水声 · `A-U02` 岩浆噼啪声 · `F-U01` 岩浆火星 | T-FOR-26 | 先查 `audio-registry` 能否复用；低核档不做火星 |
| **T-FOR-28 内**（P1）· 救护过渡素材 | `DR-A1` ~ `DR-A6` 字符画 · `BTN_PIX.paw` · `DR-S1` `rescue_lift` | T-FOR-28 | D 稿 §5 自检清单（行列数、≤ 16 色、A1 / A2 逐帧对齐、平铺无缝、A3 人物三色与 `js/mob-look/player.js` 同源） |

三条口径：

1. **救护小狗不进怪物库**。`changes.md` C3 写「救护小狗造型 + 动画帧（怪物库无犬科）」，D 稿定为过渡页上的 2D 字符画（「零 3D 造型」）。以 D 稿为准，不建 `mob-look` 档案。
2. **`js/rescue-art.js` 的文件名**（D 稿 S-5「候选」）不符合 conventions §1.2 后缀语义表——无后缀 = adapter。建议 `js/rescue-icons.js`（归「数据表 / 图标资源」一类），零约定改动；若要保留原名，须在 conventions §6 登记偏离。加载序在 `transition-page.js` 之前。
3. **不占素材工单的行**：零新资产的编号项（主稿 §10.4.1 末条：`L-N01` `A-N01` `A-N02` `A-S01` `F-U02`）；「配套引擎件」N-M03 的 `SceneKit.tree` 入参（T-FOR-16）；`F-N01` 塔根雾带（复用篝火烟粒子通道换参数，纯工程，T-FOR-34）；`L-S01` / `L-S02` / `L-U01` 是既有方块的摆法或参数表，归所在建场工单，计入盏数（R-G3）。

---

## E. 两条跨工单注记

**注记一 · 存档与老档（零新键的落地方式）**

- 新内容全是基座建场；玩家既有 edits 重放赢（先例 T7 P4）。与箱位 / 灯位 / 保底矿位重合的 edits：箱与灯不出现，保底矿由建场后探针复核（U 稿 I.3）。
- 平息与重生门的状态都在世界里（火把、灯、王座箱都是 edits 或基座格），不进存档。
- 运行期白名单两个（`advOreSpots`、真宝箱索引）都是建场期累积、进场清空重建，不进存档；二者清空同拍。
- 常驻怪的 dead 旗是会话级内存（E-15），不进存档。
- 三处会改变老档体验、且是设计有意的：散布矿变少（`oreRegen` 孤儿账核销）、望塔顶箱换型、160² / 各档世界基座变化后旧 edits 落在新隧道里（孩子自己拆）。都已在规格登记，施工不另做迁移。

**注记二 · 性能与回填时点**

| 参数 | 红线 / 初值 | 谁测 | 时点 |
|---|---|---|---|
| `FR-BUILD-TIME-MULT` | 新内容建场时长倍数 ≤ 2.0× | 每张建场工单（开发机） | 随票；P0 收尾复核 |
| `FR-U-BUILD-TIME-U` | U 建场占现网 480² 建场 ≤ 25% | T-FOR-10 / 11 / 12 | 随票；P1 收尾复核 |
| `FR-BUD-FACE-RATIO` | 新增常驻面 ≤ 30%（≈ 20.4 万 QE） | 设计线 + 工程 | **P0 开工前** iPad 5 实测现网（主稿 §7.4）——这是本批唯一一条「开工前」回填，请经理排进 P0 之前 |
| `FR-MOB-CAP-MAX` | 敌对同活 ≤ 18 | T-FOR-05 桌面读数；iPad 5 实机 | P0 收尾 |
| `FR-LIGHT-MAX` | 新增常亮光源 ≤ 60 盏 | 每张建场工单自报 | P0 收尾合计 |
| 让步梯（主稿 §4.3） | 第 1 级 = P2 件整级裁 | — | iPad 5 不达标时触发，施工期**不得自行调密度以外的设计** |

---

## F. 编号纪律

1. **规格编号原样引用，不重编**：POI（`K-13`）、机制件（`R-01`~`R-20`、`N-M01`~`N-M16`、`S-J01`~`S-J15`、`R-U01`~`R-U18`）、口径（`R-G1`~`R-G12`）、参数占位（`FR-*`）、红线偏离（#1~#74）、素材（`B-/T-/P-/M-/L-/F-/A-`）、宝箱（`<POI>-C<n>`）。工单票面写「实现 X」，不把规格编号当工单号。
2. **工单号 `T-FOR-nn`**：00~01 微票 · 02~08 P0 机制 · 09~18 P0 建场 · 20~28 P1 · 30~36 P2 占号 · 40 追认后 · `T-FOR-A1`~`A5` 素材。号码一经分配不复用；裁掉的工单留号并注明「已裁」。
3. **新代码的命名前缀**：函数 `advXxx`、常量 `ADV_XXX`（沿仓例）；模块名见 §A.3。规格里的候选名（`advBuildNorth`、`advBuildShaft`、`advGuaranteeOre`、`advTierAt` …）照用，避免票面与代码两套词。
4. **参数占位 → 常量**：`FR-<名>` 在代码里落成具名常量，注释写回规格名与设计初值（例：`ADV_HOME_SAFE_R = 24; /* FR-HOME-SAFE-R */`）。回填只改常量。
5. **盐值**：按主稿 §5.3 分段，K 91xx · N 92xx · S 93xx · U 94xx；同一盐不跨用途。
6. **规格与源码冲突时以源码为准并登记**（主稿 §5.3「坐标自核」）：U 稿 I.1 已有一例（穴室东界 223）。

---

## G. P-1 家标风车：静态降级案为基线

- **基线（P0，T-FOR-13）**：`PrefabKit.place('windmill-tower')` 缺省 `sailStatic: true`（prefab-kit.js:893——轴对齐十字骨架 + 错位帆板）+ 顶灯 + 压平区一行。**零引擎改动、零新方块、零图集格**；不触碰 GLOSSARY「旋转核心」词条的范围红线（ADR-0011 增补①：第二件旋转体须再过 PO）。
- **追认后（T-FOR-40，不在 P0~P2）**：home 建场段加一条 spinner 装配，镇维度同款——`PrefabKit.spinnerOf(id, x, y, z, v)` → `mkSpinnerMesh` → `SpinnerCore.register({mesh, axis, period})`（先例 adventure-dims-core.js:726–731），匀速 4~6 秒一圈；切图 drain 照旧（adventure.js:2754 已有 `SpinnerCore.drain()`）。`windmill-tower` 行已声明 `spin`（`spinnerOf` 靠差分查叶片组件，prefab-kit.js:1751–1763）。
- **基线不为追认预埋任何东西**：不做旗标、不留空函数。追认票的改动面就是「建场段加一条装配」，届时再写。
- 追认不了或一直不追认，基线即终态。

---

## H. 存疑与订正清单（回设计线 / scrum-master）

**对派工原文的订正（2 条）**

1. 微票①「eslint / stylelint / htmlhint 豁免 `.scratch/`」→ 只有 eslint 有暴露面，另两关的脚本范围从未包含 `.scratch/`（§B.1）。
2. 「素材需求清单 19 行」→ §10.4.1 实际 20 行（D 节按 20 行分票）。

**规格与源码出入（请设计线改文字，均不阻塞开工）**

3. §7.2 R-01「paired-block-core（零改）」→ 需改 :79 一行（§A.1）。
4. §3.3.1「四张新掉落表（与 `ADV_DEN_LOOT` 同形状）」→ 需两种扩形：等权候选、材料包 rare（§A.4-3）。
5. §3.5.2 / R-G7 / N-M08 的「巢心格方块光」→ 应为「巢心六邻格方块光最大值」；R-G7 安全距 ≥ 8 → 灯块 / 发光岩 ≥ 9（§A.7-2）。
6. U 稿 I.2 注（:1129）「`ADV_U_KEEPOUT`（R-U16）」→ 应为 R-U16 之外的 R-U13（编号错位）。
7. N 稿 J.2 `FR-N-CLIFF-TOP` 依据「受 `WORLD_H = 48` 封顶到 y≈46」→ 现网不封顶（E-7）；续航只多不少，建议改表述。
8. 「核心窗」一词两义：主稿 §3.10 的「核窗」与 U 稿 I.3 的「核心窗（x ≥ 192）」。代码事实是 `advInCore` = 内容坐标 [32,128)×[24,128)（160² 内容窗减四带足印）；K 分区矩形是内容坐标 [0,160)²。二者不同，E-8 按 `advInCore` 裁。
9. U 稿 I.3「四档同构」清单与同节「160 / 240 / 320 只生成…」自相矛盾 → 已按几何判据定则（§C E-8），240² / 320² 会多出生成件，请知悉。
10. D 稿 S-5 `js/rescue-art.js` 无后缀 → 建议 `rescue-icons.js`（D 节口径 2）。
11. `changes.md` C3「救护小狗造型 + 动画帧（怪物库）」与 D 稿「零 3D 造型」不一致 → 以 D 稿为准（D 节口径 1）。
12. 主稿 §3.5.1 普通巢站位上界 21 恰是引擎洞判据的临界值（余量 0.5，§A.7-1）→ T-FOR-18 首测；若不稳需下调上界。

**需设计线答复（不阻塞）**

13. E-1：是否要「面朝图内」。
14. E-12：是否加 \|Δy\| 索敌门。
15. K-20 / K-21 / K-22 的小档归属：工程按 §3.10「件中心在 K 矩形内才生成」处理，三件在核心窗内的部分四档同构——如有例外请说明。

**归需求线（主稿 §11.2，实现批次须同窗口落地）**

16. D-1 `docs/story-quest-research.md` 步序表过期——独立文档修订，不绑工单。
17. D-2 MISSION / GLOSSARY「零惩罚」表述——随 T-FOR-08，措辞取 D 稿 §6.5。
18. D-3 K 不新增蓝图行等口径——已体现在 D 节（K 的复用行 `P-K01`~`P-K06` 零成本，不占素材工单）。

**环境观察（转 env-steward，非本批范围）**

19. `test/helpers/glossary-guard.js` 是子串匹配：`docs/process-glossary.md:153` 那条 `_Avoid_` 行的第四个词，恰好是同一行推荐的第二个标准词的前缀——正式文档照术语表写也会被报。建议解析器对「黑话是某标准词的前缀」做排除，或该词换推荐说法。

---

## I. 本件的边界

- 未做：任何代码改动、任何运行时实测（除 lint 范围的只读探测）；§A.7-1 的 y = 21 稳定性、§C E-17 的 R-U16 环境光分档是静态预判，分别由 T-FOR-18 与探针验证。
- 未读全文的部分：N / S / U 三稿的 B 节逐 POI 细部与 F 节像素规格——它们是各建场工单与素材工单的票面输入，由测试岗抄录规格时逐条对；本件只读到 J 节与交界 / 存档节。
- 下一手：engineer-manager 按 §B.6 排期；首批派发 T-FOR-00 / 01，并把 `FR-BUD-FACE-RATIO` 的开工前实测排进 P0 之前。
