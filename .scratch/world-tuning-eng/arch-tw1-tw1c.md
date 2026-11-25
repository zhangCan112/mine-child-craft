# T-W1 / T-W1c 架构设计：边缘几何权威 · 内容偏移 o · 外扩·居中

> 状态：**v2（2026-11-24 就地修订）**。v1 = 设计产出（T-W1 施工级 + T-W1c 路线级）；v2 = T-W1 as-built 独立复核 + T-W1c 施工级。
> 基线：主 checkout main @ `7d73d9a`（T-W0 已并入）；T-W1 实现分支 `tw1` @ `cc71b79`（JS 相对 `7c76dda` 只有注释变化，逐 hunk 核过 diff；待评审合入；本线全程只读）；
> 票面 = 集成分支 `feat/world-tuning` @ `a7d2936` 的 docs/world-tuning-tickets.md。
> 引用纪律：全文「文件 + 锚名」，不写裸行号（解票须知第 6 条）。**本文节号已被入库工件按名引用**——
> test/edge-geometry.test.js（「架构 §2.8 表」「架构 §2.3」「架构 §2.6 规则③」「架构 §4.5」「蓝本 §2.7」）、test/adventure-core.test.js（「架构 §6」「架构 §2.1 缝 1」）、
> js/adventure-core.js 与 js/adventure-maps-core.js 的注释（「T-W1 §2.6」「蓝本 §2.6」「架构 §2.5」）、js/scene-kit.js（「T-W1 §2.7」）、
> docs/adr/0023-content-offset-single-authority.md（「§7 X1」「§2 / §9」）、tw1-acceptance.md（「§1.4」「§2.7 允许面」）——
> 所以本版**保持 §0–§10 的节号与主题映射不变**，只换内容。
> 口径：性能 / 内存数字均为**开发机**（Intel Core Ultra 7 265K / Node v24 / Windows，2026-11-24）实测；**iPad 5 零实测**；标「算术」的是乘除出来的，不是量出来的。

---

## 0. 一页结论

### 0.1 三项复核裁决（T-W1；读实现 + 独立探针，不凭回报）

| # | 问题 | 裁决 | 落点 |
|---|---|---|---|
| ① | 帧的散列原点 org（蓝本 §2.6 自相矛盾） | **施工方正确，v1 写错。** org 是帧按向派生的量：北 `(o.x, 0)`、南 `(o.x, D−160)`、西 `(0, o.z)`、东 `(fenceX−157, o.z)`——不是 `ADV_O`。v1 逐函数表里 `scrub / tree / pineSnowy(…, ADV_O)` 的写法作废，as-built 传 `fs.org`。 | §2.6、§2.7 |
| ② | 门系挂结构线 + `ADV_EDGE_BASE` 非消费字段 | **结构线锚语义正确；「门离边距离不变」在结构线锚下构造性成立，且已被测试钉死；表要清。** 实测非消费字段 **11 个**（经理清单 5 个之外还有东的 `gate.d`、四向 `transitD` 与 `east.depth`；以 §2.3 对账表为准，初稿散文误写 10），建议随 T-W1 评审修复删除，160² 布局值只留在回归锚夹具。施工方已在表头注把去留交给架构裁决，本条即答复。 | §2.3、§2.5、§2.10 |
| ③ | W1-06 撤销「SE 精确同构」的原因 | **「本质不同、非实现偏差」成立，但归因措辞要改，且测试口径有盲区。** 带饰件的散列相位没有随 o 平移（rand 收到的是内容坐标）；滑动的是角楔的**读取窗口**——贴边锚定的角去读内容锚定的带，两者相对位置每档差 o 格。另外，现行「阳性对照 + 象限并集零漏」对角帧 / 散列相位错误是**盲的**（探针实证），应补「合成纯角夹具」的精确口径。 | §2.8 |

### 0.2 T-W1c 施工级要点

1. **手法按「书写形态」分六类**（§4.2），不是一个平移开关：表驱动内容走装载期派生；散列与高度场走内容坐标；
   「全域候选取前 N」走候选域分治（**只换散列保不住核区的树**）；小镇走 op 执行器帧（`townConsumeOp` 是唯一写口，TOWN_MAP 一个字面量不动）；
   建造与坦克走「换原语名、不动字面量」的垫片帧；数学岛 / 指挥官 / 跳一跳只换一个中心常量（坦克另加草海满铺，体验馆走表派生）。
2. **14 张卡（10 个编号）**（§5）：W1c-00 基线锁扩面 → **W1c-01 开关 + 存档隔离（原子）** → W1c-02a / 02b 家园核平移 → W1c-03 分带 + 参数槽（原子）→
   W1c-04 东向主路接东门 → W1c-05 远征三图 → W1c-06a 下界 / 副本 → **W1c-06b 小镇（原子）** → W1c-07 建造（原子）→
   W1c-08a 数学岛 / 跳一跳 / 指挥官 → **W1c-08b 坦克（原子）** → **W1c-08c 体验馆（原子）** → W1c-09 收口。
   07 与 08a / 08b 不依赖 02，可在 01 之后并行；08c 要等 02b。
3. **一处勘误**：四个固定坐标场地在 160² 的中心是 (64, 64)——「一期 128 区居中，扩容后坐标不动」。恒等式是 `64 + o ≡ 图心 − 16`，
  **不是** v1 §4.7 写的 `≡ 图心`（差 16）。做法不变（零跨模式依赖 + 恒等钉测），钉测右边要改（§4.7）。
4. `loadScene` 链与 mode-registry.js **零改动**的结论不变；引擎层平移帧继续否决（§4.10）。

### 0.3 需经理处理

1. **清表（11 字段）与「合成纯角夹具」测试的落地时点**：建议都随 T-W1 评审修复（前者零行为、后者只加测试）；评审窗口已关则列为 T-W1c 首卡前置，不得再后移（§3）。
2. **固定坐标恒等式勘误的追认**（§4.7）：裁决原文「按图心恒等式取位」里的「图心」应为「图心 − 16」。
3. **两项新退回**（§8 ⑧ ⑨）：旧带足印在非默认档的归属；分带最小生成的场景覆盖面。
4. **T-W1 验收记录的手玩腿仍待验**（东门进小镇、四向越线、回程落点）——它是 W1c-04 与 W1c-06b 的前置证据。
5. ADR X2（§7）在 T-W1c 合入前落笔，编号落笔时目录实查（现存最大号 0023）。

### 0.4 取舍一览

| # | 取舍 | 一句话理由 |
|---|---|---|
| 1 | 边缘几何权威放 adventure-core.js 边缘段，不另立文件 | 票面指定 AdventureCore 内；边缘段 40 余函数互相调用，拆文件是纯搬迁 |
| 2 | 权威表 = 160 基准的「离边距离 × 沿边内容坐标」 | 两类数的锚不同：离边距离恒定，沿边坐标随内容平移 o |
| 3 | 判据函数保留世界坐标签名，加缺省参数 `g` | mode 层调用点零改动；缺省参数让变异测试能注入改过的表 |
| 4 | 带建场件走带帧、字面量不动 | 817 个 token 逐个改写是算术错误面；帧只在 I/O 边界换算，160² 恒等 |
| 5 | 沿边周期 / 窗口 / 散列函数的自变量一律内容坐标 | 建场与保护判据同相位（东栅栏 `a % 3`）；带内沿边 [0,160) 与 160² 可证逐块相等 |
| 6 | 唯贴边件按离边距离（北山脊东端收势、NE 融雪楔、SE 草甸楔） | 它们存在的原因是让位栅栏，栅栏贴新边它们就得跟着 |
| 7 | 门表 `ADV_HOME_EDGE_GATES` 改派生，不留 160 基准回退字面量表 | 回退表就是门数据的第二份副本 |
| 8 | SceneKit 树家族加可选尾参 `org`（散列原点） | 干高按坐标散列；不传时零偏移，既有调用点零改动 |
| 9 | T-W1c：表装载期派生 / 建场入口内容帧 / 散列与高度场走内容坐标 / 固定坐标场地注入原点 | 内容形状不同，一种手法硬套要么「+o 满天飞」要么「帧包不住核」 |
| 10 | T-W1c：否决引擎层平移帧 | `getBlock` 是最热路径；带在 `advBuildWorld` 内建；replay 的世界坐标不得被平移；越界回卷；引擎不得知道玩法布局 |
| 11 | T-W1c：非默认档存档隔离落在 `SyncDB.slot` 与 `SyncDB.init` 的 storage 注入点 | 一个缝隔离全部槽，模式文件零改动；`init` 会把服务端镜像写进 localStorage，必须一并旁路 |
| 12 | 尺寸档开关读 URL 参数 `wtSize`，白名单，重载生效 | 四平面装载期一次分配；无参数路径零变化 |
| 13 | **（v2）权威表清表**：删 11 个非消费字段，160² 门系布局值只留回归锚夹具 | 权威表里放没人读的字段，等于把「同源靠约定」的病根请回权威表本身 |
| 14 | **（v2）「取前 N」清单按候选域分治**：核区候选与新区候选分开选 | 候选域变大后全局排序的前 N 必然换人，散列换成内容坐标也救不回来 |
| 15 | **（v2）高度场走内容坐标的落点是 `SceneKit.heightAt` 的可选 `org`**（噪声原点） | 压平圆与圈层幅度是世界坐标表，噪声要内容坐标——两者必须在同一个函数里分开喂 |
| 16 | **（v2）小镇平移落在 op 执行器**（`townConsumeOp`），运行期锚点走单一出入口 | 镇的全部世界写入只此一处；TOWN_MAP 是零依赖纯数据，不为平移引入 adventure-core 依赖 |
| 17 | **（v2）建造 / 坦克用「换原语名」的垫片帧** | 两个模式的写入只经过 2–4 个原语；改原语名是机械替换，字面量一个不碰 |
| 18 | **（v2）固定坐标场地中心走 config 常量 `PHASE1_CENTER` + 恒等钉测** | 这些模式在装载序上排在 adventure-core.js 之前，装载期读不到 `ADV_O` |
| 19 | **（v2）角区测试两层口径**：合成纯角夹具精确等价 + 真实带内容结构式断言 | 角函数自身平移协变可精确验证；角读带的交互跨尺寸本质不等价 |

---

## 1. 基线与现状证据（本线实读 / 实跑）

### 1.1 「边缘在哪」的副本清单与 as-built 对账

v1 立项时列的 12 处副本，逐处对 T-W1 实现核销：

| # | 位置 | v1 立项时的写法 | as-built 归宿 |
|---|---|---|---|
| 1 | 带矩形·北 `advEdgeNorth` | `advEdgeRewrite(0, WORLD_W-1, 0, 23, …)` | 帧：`fs.rewrite`（adventure-core.js `advEdgeFrame('north')`） |
| 2 | 带矩形·南 `advEdgeSouth` | `(0, WORLD_W-1, 128, 159, …)` 写死 | 帧：`fs.rewrite`（`advEdgeFrame('south')`） |
| 3 | 带矩形·西 `advEdgeWest` | `(0, 31, 0, WORLD_D-1, …)` | 帧：`fw.rewrite`（`advEdgeFrame('west')`） |
| 4 | 东带 Dress / Sign / Fence / Skyline | x 132..159 绝对值 | 帧：整带贴栅栏线相对映射（`advEdgeFrame('east')`） |
| 5 | 触发线 `advEdgeTransitDirAt` | 南 `z >= WORLD_D-1`；东 `x >= 157` | `g.south.rect.z2` / `g.east.transitX` + `ADV_TOWN_GATE_OPEN_Z` |
| 6 | 引导区 `advEdgeHintAt` | `z <= 18` / `z >= 140` / `x <= 22` | `g.north.hintZ` / `g.south.hintZ` / `g.west.hintX` |
| 7 | 门表 `ADV_HOME_EDGE_GATES` | 绝对 px / pz | `= ADV_EDGE_GEOM.homeGates`（adventure-maps-core.js） |
| 8 | 保护判据 `advEdgeProtectedAt` | 南脊、西深水、东门墩绝对值 | `g` 派生；新增方向词版 `advEdgeProtectedDir` 作布尔薄壳的底座 |
| 9 | 禁放判据 `advEdgeProtectedZone` | 同上三向 | `g` 派生 |
| 10 | 主题带 `advEdgeThemeAt` | `z < 24` / `z >= 128` / `x < 32` | `g` 派生 |
| 11 | 树禁区带排除 `advTreeBlocked` | 四向带绝对值 | 首行四向带矩形走 `g` |
| 12 | 「挖不动」话术分向 `advMineHardText`（modes/adventure.js） | `z <= 31` / `z >= 128` / `x <= 31` 三阈值 | W1-02 随票收口：改取 `advEdgeProtectedDir` 的方向词，阈值副本退役 |

已是离边相对、免改：`advEdgeSkyAt` 与 `ADV_EDGE_SKY` 锚点表；北 / 西两向的深度行。

### 1.2 带内建场工作量（机械口径，历史 sizing 证据）

口径：main @ `080b9d6` 去注释后取数值 token，剔除 ≥1000 的（本仓散列盐一律四位）。token 含块 id 与高度偏移，坐标类字面量是其子集。

| 段 | 含 token 的声明 | token | 含 token 行 |
|---|---|---|---|
| 判据层（解锁状态 / 触发线 / 引导区） | — | 11 | 9 |
| 共享缝（Keep / Rewrite / Decorate） | 3 | 14 | 10 |
| 北带 | 9 | 169 | 61 |
| 南带 | 9 | 145 | 63 |
| 西带 | 6 | 114 | 44 |
| **东带** | 5 | **247** | **77** |
| 四角 | 12 | 128 | 48 |
| 保护判据＋禁放 | 2 | 43 | 19 |
| 主题判据 | 1 | 3 | 3 |

T-W1 落地的写法证实了「字面量不动、只改 I/O 边界」的估算：带内 40 余个函数没有一个改字面量，改动集中在帧、循环界与散列自变量。

### 1.3 越界回卷（结论不变）

`setBlockRaw` 无界检查（js/voxel.js），`replay` 无界检查（js/world-journal-core.js）。越界键的实际落点：

| 越界键 | 实际落点 |
|---|---|
| x = −1 / x = W | (W−1, y, z−1) / (0, y, z+1)——串进相邻 z 列的对侧 |
| z = −1 / z = D | (x, y−1, D−1) / (x, y+1, 0)——串进相邻 y 层的对侧 |
| y 越界 | TypedArray 界外写静默丢弃 |

`setFluidLv` 有界检查。对本线的含义：任何「把平移放进写入口」的做法都失去越界可见性；平移必须留在应用层。
T-W1 的越界写哨兵（test/helpers/sized-world.js）在 160 / 240 / 480² × 两锁态上零命中（tw1-acceptance.md §3）。

### 1.4 T7 参考读数（同机同日，改前 / 改后）

协议：预热 2 次，全量 / 禁带各 5 次取中位，独立进程；`T7_PERF=1`。登记基线 0.807 / 655.2 ms，判定线 0.93 / 1500 ms。

| 时点 | 带建场增量倍率 ratio | 全量中位 medFull | 出处 |
|---|---|---|---|
| T-W1 改前（main @ `080b9d6`），4 轮 | 0.783 / 0.776 / 0.797 / 0.786 | 670.7 / 667.7 / 660.7 / 677.0 ms | 本线探针（附录 A.3） |
| T-W1 改后（`tw1`），3 轮 | 0.701 / 0.808 / 0.793 | 651.7 / 671.8 / 682.0 ms | tw1-acceptance.md §4 |

同分布，无回归，不调阈值。读数本身有 ±0.05 量级的轮间漂移，单轮不作结论。

### 1.5 装载与依赖事实（决定落位）

- index.html 加载序要点：**js/config.js 排第 2** → … → js/voxel.js（四平面）→ js/world.js → js/save-slot.js → js/sync.js → … →
  数学系与跳一跳（math-build-world.js、hop-world-core.js、math-world.js）→ js/robot-world.js → js/modes/arena.js … **js/modes/tank-range.js** →
  **js/adventure-core.js** → js/adventure-maps-core.js → js/town-map-core.js → js/adventure-dims-core.js → … → js/town-npc-anchor-core.js → … →
  js/modes/adventure.js → js/showroom-core.js → js/modes/showroom.js → js/town-assembly-core.js → … → js/mode-registry.js → js/main.js。
- 推论一：**四个固定坐标模式与建造模式的文件都排在 adventure-core.js 之前**，装载期读不到 `ADV_O`；config.js 是唯一能当它们共同落点的地方。
- 推论二：adventure-maps-core.js、town-map-core.js、adventure-dims-core.js、town-npc-anchor-core.js、showroom-core.js 排在 adventure-core.js **之后**，
  可以在装载期读 `ADV_O` 与 `ADV_EDGE_GEOM`（T-W1 的门表派生已经是这么做的）。
- 推论三：js/town-map-core.js 自述「零运行时依赖」——TOWN_MAP 是纯布局数据，有同名单测。不为平移给它引入对 adventure-core 的硬依赖。
- 测试装具：`require` 模式下 adventure-core.js 从 Node globalThis 读 `WORLD_W` 等常量（test/adventure-core.test.js 装具段）；
  多尺寸断言走 test/helpers/sized-world.js 的源码 vm 装载（`mkSizedWorld({size})`）。
- 存档槽全部经 `SyncDB.slot(key, schema)`（js/sync.js → js/save-slot.js `mkSaveSlot`）：冒险 3 槽、建造 1 槽、背包、篝火 kit、每日预算、营地轮换
  （后两者在 js/main.js 直接用 `SyncDB.get / set / ready / push`）。

### 1.6 T-W1c 现状证据（本版实读，施工级设计的依据）

**(a) 固定坐标场地在 160² 的落位**——全部以 (64, 64) 为心，即「一期 128 区居中；2026-10 世界扩容 160×160 后坐标不动」：

| 模式 | 160² 足印 / 中心 | 原点写法（锚） | 坐标散列 | 备注 |
|---|---|---|---|---|
| 坦克演习场 | 围栏内 96×96，x / z ∈ [16, 112] | js/modes/tank-range.js `TANK_RANGE`；`buildRange` 内几十处字面量 | 无（`SceneKit.rand` 吃循环序号） | 草海打底写死 `fill(0, …, 0, 127, …, 127)`：东 / 南各 32 格无地面（现网潜伏缺陷，已登记） |
| 数学岛 | 平台 32×32，x / z ∈ [48, 79] | js/math-build-world.js `MATH_WORLD`；`x0 = 64 − floor(w/2)` 一类 7 处；出生 x = 64.5 两处 | 无 | 每关画布 / 牌阵各自居中 |
| 指挥官 | 棋盘随关卡尺寸，以 (64, 64) 为心 | js/robot-world.js `build`：`x0 / z0`、观景台 `fill(63, …, 65, …)`、出生 x = 64.5 | 无 | 相机锚点由 `x0 / z0` 派生 |
| 跳一跳 | 路 ≤32×32，以 (64, 64) 为心 | js/hop-world-core.js `hopPathPlan`：`x0 = 64 − floor(last/2)`（或 60）、`z0 = 64`（或 66） | 无 | 纯核心、有同名单测；消费方是 js/math-world.js |
| 体验馆 | 展厅 32×32，x ∈ [48, 79]、z ∈ [44, 75] | js/showroom-core.js `SHOWROOM` 表（出生点、展台、地下室、楼梯、夜怪点……） | 无 | 体验馆 = 家营 + 派生账本重放；奖励箱定点在 js/modes/showroom.js `showroomLootChest` |
| 竞技场 | 中心 (80, 80) | js/arena-core.js `cx: WORLD_W/2, cz: WORLD_D/2` | — | **真图心**，已随尺寸走 |

160² 的图心是 (80, 80)，上面五个场地的中心是 (64, 64)——偏西北 16 格。随内容平移后中心 = (64 + o, 64 + o) = (W/2 − 16, D/2 − 16)。

**(b) 各场景的书写形态**（T-W1 合入后的计数口径：`git grep` 产线 js，非 test）：

| 场景 | 书写形态 | 世界写入出入口 | 坐标散列 / 高度场 |
|---|---|---|---|
| 家园图（js/adventure-core.js `advBuildWorld`） | 表驱动锚点 + 字面量偏移的过程式建场；地层 / 矿 / 树 / 草丛 / 花是全域循环 | `setBlockRaw`、`SceneKit.fill`、树家族、`PrefabKit.place`，散在各建场函数 | `SceneKit.rand` 41 处；`advHeightAt`；树家族 7 处；`PrefabKit.place` 2 处 |
| 远征三图（js/adventure-maps-core.js） | 图常量表 + 全域地层循环 + 定点 POI | 同上 | `SceneKit.rand` 5、`SceneKit.heightAt` 2、树家族 2、`PrefabKit.place` 4 |
| 下界 / 副本（js/adventure-dims-core.js） | 全域基座循环（自动满跨度）+ 锚点表 | 同上 | `SceneKit.rand` 7、`hashRand` 1、树家族 2、`PrefabKit.place` 2 |
| 小镇 | TOWN_MAP 纯数据十段 → 规划器 `townAssemblyOps` → op 流 | **唯一写口 `townConsumeOp`**（adventure-dims-core.js） | 规划器零散列；op 内的树 / 矮丛走树家族 |
| 建造（js/modes/build.js） | 字面量密集的过程式（prop 助手 + 两场景），基座是全域循环 | `SceneKit.fill`、`setBlockRaw`、`SceneKit.tree`、`hashRand` | `SceneKit.rand` 4、`hashRand` 1、树家族 5 |
| 体验馆 | 数据驱动表 + 仿真派生账本 | 账本派生内的 `setBlockRaw` | 无 |

**(c) 「全域候选取前 N」**：js/adventure-core.js `advTreeSpots` 在 `[2, W−2) × [2, D−2)` 上取 `SceneKit.rand(x, z, 7001) > 0.995` 的候选，
按 `(r, x, z)` 排序取前 `ADV_TREES`（56）。`advBuildPineGrove` 是同一手法但候选域是松林圆（内容锚定，安全）。

**(d) SyncDB 的旁路写**：js/sync.js `SyncDB.init` 在收到服务端镜像后，把镜像里的**每一个键**（不止 `SYNC_KEYS`）写进 localStorage，
再由 `SyncDB.get` 兜底读 localStorage。所以开发档若只把 `slot()` 的 storage 换成内存、不旁路 `init`，真实存档仍会被镜像覆盖、也仍会被读到。

**(e) 小镇基底**：js/town-assembly-core.js `townAssemblyOps` 的「基底三层垫底」只铺 `TOWN_MAP.core` 矩形（[32, 127]²），core 之外本来就是虚空，
玩家靠镇界防坠墙圈留在 core 内。所以小镇不需要「新区」，只需随核平移。

**(f) 东带的门前路**：js/adventure-core.js `advEdgeEastDress` / `advEdgeEastSkyline` 在门口开间两行（沿边 a ∈ [74, 75]）上，
从栅栏线前 9 格（r = 148）到栅栏线铺石砖；东带内缘到 r = 147 之间是土斑与草面。核内主路东段止于内容 x = 108（`ADV_PATH`）。

**(g) 散列原语的现状签名**：js/scene-kit.js `SceneKit.rand(x, z, salt)`；`SceneKit.heightAt(x, z, opts)` 的噪声在 16×16 控制格上取
`SceneKit.rand(ci, cj, salt)`、压平圆按控制格左上角 `(ci·16, cj·16)` 与 `flats[i]` 求距；树家族 `tree / pine / pineSnowy / scrub` 已带可选尾参 `org`（T-W1）；
js/prefab-kit.js 的 mound 行用 `SceneKit.rand(x + dx, z + dz, salt)` 掷点缀（无 `org`）。


---

## 2. T-W1 设计（as-built）

本节按 `tw1` @ `cc71b79` 的实现改写。v1 的设计意图全部落地；与 v1 有出入的地方标 **〔v2 修正〕**，三项复核的裁决与证据就放在对应小节里。

### 2.1 模块与缝

| 项 | 内容（as-built） |
|---|---|
| 模块 | **边缘几何权威**，住在 js/adventure-core.js 边缘段开头（`advContentOffset` → `advEdgeHintAt`，其后是带帧与角区帧） |
| 接口 | `advContentOffset(W, D)` · `ADV_O` · `ADV_EDGE_BASE` · `advEdgeGeom(W, D, base = ADV_EDGE_BASE)` · `ADV_EDGE_GEOM` · `advEdgeFrame(dir, g = ADV_EDGE_GEOM)` · `advEdgeCornerFrame(g = ADV_EDGE_GEOM)` |
| 缝 1（判据） | 判据函数与调用方之间：调用方传世界坐标；缺省 `g` 由测试注入变异表 |
| 缝 2（带建场） | 带建场件与世界 I/O 之间：带帧是这条缝上的适配器 |
| 缝 3（门） | adventure-maps-core.js 对门表的引用点：`ADV_HOME_EDGE_GATES = ADV_EDGE_GEOM.homeGates` |
| 缝 4（散列） | js/scene-kit.js 树家族的干高 / 缺角散列：可选尾参 `org` |
| 缝 5（角区） | **〔新增〕** `advEdgeCornerFrame` → `{offX, offZ}`：四角 post-pass 只需两个深度偏移 |

删除测试不变：删掉这个模块，「边缘在哪」的知识会重新散回 §1.1 的 12 处。

### 2.2 o 的单一权威

```js
function advContentOffset(W, D) {/* 内容偏移(格): 外扩·居中, 新图边长 S=160·M ⇒ o=(S−160)/2 */
  return {x: (W - 160) / 2, z: (D - 160) / 2};
}
const ADV_O = advContentOffset(WORLD_W, WORLD_D);
```

纯函数、无钳位、不读全局；装载期求值；**不进存档**（§9）。单一权威的 grep 验收（全仓 `WORLD_W − 160` / `WORLD_D − 160` 只许此处）已由
test/edge-geometry.test.js「W1-07 同源 grep」钉住。16 的倍数边长下 o ∈ {0, 40, 80, 160}；40 不是 16 的倍数，所以 240² 必须进矩阵。

### 2.3 边缘几何权威（as-built；复核②落点）

**权威表逐字段对账**（`ADV_EDGE_BASE`；✓ = 有人消费，✗ = 非消费——grep js 与 test 全量实证）：

| 向 | 字段 | 值 | 消费者 |
|---|---|---|---|
| 北 | `depth` | 24 | `north.rect`、`north.gate.pz` |
| 北 | `transitD` | 1 | **✗**（触发线用字面量 `z < 1`） |
| 北 | `hintD` | 18 | `north.hintZ` |
| 北 | `gate.d` | 23 | **✗**（门挂带内缘） |
| 北 | `gate.along` | 58 | `north.gate.px` |
| 北 | `taperFromFence` | 13 | `north.taperX`（山脊收势起点） |
| 南 | `depth` | 32 | `south.rect`、`south.gate.pz` |
| 南 | `transitD` | 1 | **✗**（触发线用 `south.rect.z2`） |
| 南 | `hintD` | 19 | `south.hintZ` |
| 南 | `gate.d` | 31 | **✗** |
| 南 | `gate.along` | 54 | `south.gate.px` |
| 南 | `ridge` | {dLo 12, dHi 15} | `south.ridge` |
| 西 | `depth` | 32 | `west.rect`、`west.gate.px` |
| 西 | `transitD` | 1 | **✗**（触发线用字面量 `x < 1`） |
| 西 | `hintD` | 22 | `west.hintX` |
| 西 | `gate.d` | 31 | **✗** |
| 西 | `gate.along` | 70 | `west.gate.pz` |
| 西 | `deep` | {dLo 13, dHi 18} | `west.deep` |
| 东 | `depth` | 32 | **✗**（只透传进输出，无读者） |
| 东 | `transitD` | 2 | **✗**（与 `fenceD` 同值，触发线用 `transitX = fenceX`） |
| 东 | `fenceD` | 2 | `east.fenceX` → 一切东带几何 |
| 东 | `signD` | 3 | **✗**（门楼挂栅栏线） |
| 东 | `padD` | 5 | **✗**（门墩挂栅栏线） |
| 东 | `gate.d` | 2.5 | **✗** |
| 东 | `gate.along` | 72.5 | `east.gate.pz` |
| 东 | `openAlong` | [74, 75] | `east.openZ`（`ADV_TOWN_GATE_OPEN_Z`） |
| 东 | `wallAlong` | {lo 66, hi 90} | `east.wall`（`ADV_TOWN_WALL_ZONE`） |

**派生公式**（`advEdgeGeom(W, D, base)` 的输出，节选）：

| 字段 | 公式 | 锚 |
|---|---|---|
| `fenceX` | `W − 1 − fenceD` | 栅栏线 |
| `north.rect` | z ∈ [0, depth − 1] 全 x | 世界北缘 |
| `north.gate` | `{px: along + o.x, pz: depth − 1}` | **带内缘**（= `rect.z2`） |
| `south.rect` | z ∈ [D − depth, D − 1] 全 x | 世界南缘 |
| `south.gate` | `{px: along + o.x, pz: D − depth}` | **带内缘**（= `rect.z1`） |
| `west.gate` | `{px: depth − 1, pz: along + o.z}` | **带内缘**（= `rect.x2`） |
| `east.rect` | x ∈ [fenceX − 29, W − 1] 全 z | **栅栏线** |
| `east.gate` | `{px: fenceX − 0.5, pz: along + o.z}` | 栅栏线上退半格（.5 二进制精确） |
| `east.transitX` / `padX` / `signX` | `fenceX` / `fenceX − 3` / `fenceX − 1` | 栅栏线 |
| `east.openZ` / `east.wall` | along + o.z | 沿边内容坐标 |
| `north.taperX` | `fenceX − taperFromFence` | 栅栏线 |
| `homeGates` | 四向门的 `{px, pz, face}` | — |

**「门离边距离不变」在结构线锚下的核对**（票面要求 8 与验收「南门离南缘与 160² 相同、东门离东缘与 160² 相同」）：

| 向 | 门的世界坐标 | 离边距离 | 旧 d 锚 |
|---|---|---|---|
| 北 | pz = depth − 1 | pz − 0 = **23** | 23 |
| 南 | pz = D − depth | (D − 1) − pz = depth − 1 = **31** | 31 |
| 西 | px = depth − 1 | px − 0 = **31** | 31 |
| 东 | px = fenceX − 0.5 = W − 1 − fenceD − 0.5 | (W − 1) − px = fenceD + 0.5 = **2.5** | 2.5 |

四个距离都是**表常量的函数，不含 W / D**——对任意尺寸严格成立，且与旧 d 锚逐值相同。门墩 / 门楼离栅栏线 3 / 1 格，即离东缘 5 / 3，同旧 `padD` / `signD`。
沿边方向 px = along + o.x（北 / 南）、pz = along + o.z（西 / 东），符合重锚规则。
测试钉：test/adventure-core.test.js「W1-01 四向门离边距离不变性」（160 / 320 / 480 三档同值）；test/edge-geometry.test.js 的 B3 / B4 两行。
语义上锚的参照系从「世界缘」换成了「结构线」：表常量不动时两种锚逐值相同，变异时才分叉——而新锚才是「玩家到得了的边缘就是带，带内有门」（票面要求 4）的正确读法。

**裁决：清表。** 理由与执行要点：

1. 非消费字段实测 **11 个**：四向的 `gate.d`（4，东的 2.5 = `fenceD + 0.5`）、东的 `padD` / `signD` / `transitD` / `depth`（4）、北 / 南 / 西的 `transitD`（3）。
   以本节对账表为准——初稿此处散文漏计东 `gate.d`、误写 10。
   经理清单与验收记录起初只记了前 5 个；评审修复 `cc71b79` 已把四向 `transitD` 补进表头注，`east.depth` 仍未记。
   表头注同时写明「字段去留归 architect 裁，本票不删」——本裁决就是答复。
2. 它们不是「回归锚文档值」，是**权威表内部的第二份副本**：`gate.d` 恒等于 `depth − 1`（东：`fenceD + 0.5`），`padD` / `signD` / 东 `transitD` 恒等于 `fenceD + 常数`。
   改 `depth` 而忘改 `gate.d`，表就自相矛盾，而且没有任何代码会报错。回归锚夹具已经持有全部 160² 值（test/adventure-core.test.js 的 W1-01 段），表里不必再留。
3. 删除后 `advEdgeGeom` 输出字段名不变（`rect` / `gate` / `transitX` / `padX` / `signX`），判据层、门表、全部测试零改。输出里的 `east.depth` 随之删除（同样无读者）。
4. **建议同批**：东带内缘公式里的字面量 `29` 升进表，写成 `east.innerFromFence: 29`——与 `north.taperFromFence: 13` 同款（单消费者，但属 160 基准布局量，该在表里）。
   「W1-07 同源变异(东)」的断言（`fenceD` 2→4 ⇒ `rect.x1` 同移 2 格）不变。
5. 北 / 西触发线的 `z < 1` / `x < 1` 是物理常量（最外一行 = 碰撞钳制面，函数注释已写明），不进表。
6. 表头注「〔W1-08 记账〕非消费字段」整段删除；GLOSSARY「边缘几何权威」词条若列了字段清单，同步。
7. 验证：七场景快照锁不变；W1-01 回归锚、两条同源变异、B3 / B4 不动即绿；剥注释逐字节比对零行为变化。
8. **若清表延后**：验收记录的非消费字段清单须补上 `east.depth`，并把清表列为 T-W1c 首卡的前置——T-W1c 要往这张表里加远征图回程门一节（§4.8），不该在带病的表上继续加。

**「三者同动」的可执行读法**（as-built）：带深是观感定稿量，本票不让建场随 depth 变化，变异只在纯函数层做——
test/edge-geometry.test.js「W1-07 同源变异(东)」（`fenceD` 2→4 ⇒ 带矩形内缘 / 触发线 / 门 / 门墩 / 门楼同移 2 格，开间与矮墙沿边不动）与
「W1-07 同源变异(南)」（`depth` 32→40 ⇒ 内缘与门同移 8 格，脊线 d 锚与引导区 d 锚不动）。

### 2.4 判据层（as-built）

| 函数 | 改法 |
|---|---|
| `advEdgeTransitDirAt(x, z, g)` | 南 `z >= g.south.rect.z2`；东 `x >= g.east.transitX && ADV_TOWN_GATE_OPEN_Z.includes(z)`；北 / 西保持最外一行字面量 |
| `advEdgeHintAt(x, z, g)` | 三向阈值取 `g` |
| `advEdgeProtectedDir(x, y, z, g)` | **〔新增〕**返回命中保护的方向词或 null——判据唯一权威 |
| `advEdgeProtectedAt(x, y, z, g)` | 布尔薄壳 = `advEdgeProtectedDir(...) !== null` |
| `advEdgeProtectedZone(x, z, g)` · `advEdgeThemeAt(x, z, g)` · `advTreeBlocked(x, z, g)` | 四向带矩形走 `g` |
| `advEdgeNorthMountainH(x, z, g)` | 自变量 `a = x − g.o.x`；去掉 `Math.min(9, floor(x/16))` 夹紧；收势起点 `x >= g.north.taperX` |
| `ADV_TOWN_GATE_OPEN_Z` / `ADV_TOWN_WALL_ZONE` | 派生别名：`= ADV_EDGE_GEOM.east.openZ` / `.east.wall` |
| `advMineHardText`（js/modes/adventure.js） | 分向话术改取 `advEdgeProtectedDir` 的方向词；mode 层带缘阈值副本退役（v1 §8 末的票面外发现，已随票） |

### 2.5 门表派生（as-built）

```js
/* js/adventure-maps-core.js */
const ADV_HOME_EDGE_GATES = ADV_EDGE_GEOM.homeGates;
```

不留 160 基准回退字面量表。这是 adventure-maps-core.js 唯一一处对 adventure-core 的**装载期**依赖，文件头的依赖句已如实改写。
`homeGates` 保持 `{px, pz, face}` 形状，`advHomeArriveGate` / `advMapArriveAt` / `ADV_GATE_FACE` 零改动。
代价：先装载 adventure-maps-core.js 的测试装具必须已把 `ADV_EDGE_GEOM` 挂上全局，漏挂 = 装载即 ReferenceError（响得快，不会静默）。

### 2.6 带帧（as-built；复核①落点）

带建场件的字面量是 160 基准的「局部坐标」：`a` = 沿边内容坐标（大图上可达 `[−o, 159 + o]`，**可为负**），`r` = 深度行（北 z 0..23、南 z 128..159、西 x 0..31、东 x 128..159）。
换算只发生在带建场件与世界 I/O 之间（js/adventure-core.js `advEdgeFrame`）：

| 向 | 世界 x | 世界 z | `rand(a, r, salt)` 的实参 | `org`（树家族散列原点） |
|---|---|---|---|---|
| 北 | `a + o.x` | `r` | `(a, r)` | `(o.x, 0)` |
| 南 | `a + o.x` | `r + (D − 160)` | `(a, r)` | `(o.x, D − 160)` |
| 西 | `r` | `a + o.z` | `(r, a)`——帧内换序，保 160² 相位 | `(0, o.z)` |
| 东 | `r + (fenceX − 157)` | `a + o.z` | `(r, a)` | `(fenceX − 157, o.z)` |

**〔v2 修正 · 复核①〕org 是帧按向派生的量，不是 `ADV_O`。** 树家族（js/scene-kit.js `skTrunkH` / `scrub`）按 `(x − org.x, z − org.z)` 反解散列坐标；
带内调用点必须传 `fs.org`（as-built 如此），才能回到该向的局部散列约定。v1 §2.6 的坐标列本来就对（南带 z 写的是 `r + (D − 160)`），
错在逐函数表与 §2.7 的示例：`scrub(…, ADV_O)` / `tree(…, ADV_O)` / `pineSnowy(…, ADV_O)` 会让南带散列的 z 实参变成 `r + o.z` 而不是 `r`——
160² 下 `ADV_O` 为零偏移所以不显形，240² 起南带等价必红。W1-03 首卡撞上后按向改派生，施工方的裁决正确。

**帧接口（as-built）**：

```js
advEdgeFrame(dir, g) → {
  dir, o, org, aLo, aHi, rLo, rHi,          // aLo/aHi 沿边闭区间 [−o, 159+o]; rLo/rHi 深度行(160 基准)
  wx(a, r), wz(a, r),                       // → 世界 x / z
  get(a, y, r), put(a, y, r, id),           // 包 getBlock / setBlockRaw
  top(a, r), surfaceId(a, r),               // = ADV_GROUND + advHeightAt(世界坐标); 带材质查表
  rand(a, r, salt),                         // = SceneKit.rand(a, r, salt); 西/东换序 (r, a)
  rewrite(a1, a2, r1, r2, pick),            // 原 advEdgeRewrite 的帧版; pick(a, r) 收局部坐标; 豁免圈走世界坐标
  decorate(a, r, id),                       // 原 advEdgeDecorate 的帧版
}
```

v1 草图缺 `org` 与 `surfaceId`，本版补齐。`advBuildEdgeBands` 保持顶层可赋值函数声明（T7 钉测靠覆盖它做禁带对照），
每向建帧一次后传入：`advEdgeNorth(fn)` → `advEdgeSouth(fs)` → `advEdgeWest(fw)` → `advEdgeEast(fs)` → `advEdgeCorners(advEdgeCornerFrame())`。

**四角（as-built）**：角区帧包 `advEdgeCornerFrame` → `{offX: fenceX − 157, offZ: south.rect.z1 − 128}`，两个偏移都从边缘几何权威派生。
NW 两轴皆深度恒等（免改）；NE 的 x 贴栅栏（+offX）、z 是北深；SW 的 x 是西深、z 是南深（+offZ）；SE 两者。各角散列实参：
NE `(x − offX, z)`、SW `(x, r)`（`r = wz − offZ`）、SE `(wx − offX, r)`、NW `(x, z)`。原理与测试口径见 §2.8「角区」。

**三条硬规则**（as-built 注释与实现一致）：

1. **散列自变量永远是局部坐标**（`fs.rand` / `fc` 的局部实参）。负数索引一律 `Math.floor`，不得用 `| 0` / `parseInt` 截断。
2. **POI 引用用世界坐标比较**（`ADV_NESTS[3]`、`ADV_MEADOW`）。T-W1c 把内容表平移后，带建场函数零改动自动跟随。
3. **贴边件按离边距离**。as-built 清单：北山脊东端收势（`taperFromFence`）、NE 融雪楔（x ∈ [fenceX − 11, fenceX − 1]）、SE 草甸楔（x ∈ [fenceX − 13, fenceX]）与栈桩（x = fenceX）、东带整带。

### 2.7 SceneKit 树家族的散列原点（as-built）

```js
/* js/scene-kit.js */
function skTrunkH(x, z, salt, org) {/* org = 内容原点 {x, z}, 缺省零偏移; 干高散列吃 (x−org.x, z−org.z) */
```

`tree / pine / pineSnowy / scrub` 各带可选尾参 `org` 并透传（先例：第 4 参可选盐）。不传 = 与今天逐字节相同，既有调用点零改动。
**〔v2 修正〕带内调用点传的是帧的 `org`**（南带 `advEdgeSouthScrub` 是首个消费者），不是 `ADV_O`——理由见 §2.6。
`SceneKit.fill` 无界检查，树家族的越界守卫在家族内核 `skInWorld`——帧算错不会报错，靠越界写哨兵兜。

### 2.8 测试策略（as-built；复核③落点）

| 族 | 放哪 | 内容 | 红绿 |
|---|---|---|---|
| 回归锚 | test/adventure-core.test.js（W1-01 段） | `advEdgeGeom(160,160)` = 字面夹具：四门、四向带矩形、触发线 / 引导区 / 保护判据抽样；320² 派生锚；480² 抽样；四向门离边距离三档同值 | 红 = TypeError（新接口），如实标注 |
| 160² 快照锁 | 同上（W1-00 段）+ test/helpers/sized-world.js | 七场景 `worldCells` 的 sha256；自证有牙：翻转一格哈希必变、240² 哈希必异 | 绿 → 绿 |
| BUG-1 行 | test/edge-geometry.test.js | 下表 B1–B11，(320,320) 与 (480,480) | AssertionError 红 → 绿 |
| 带等价 | 同上 | 纯带建场对照，S ∈ {160, 240, 480} × {全锁, 强制全开} 全矩阵；320² 逐带细节 | 各带卡内先红后绿 |
| 角区 delta | 同上 | 真实带内容下「阳性对照 + 象限并集零漏」 | 绿（**口径盲区见下**） |
| 同源变异 | 同上 | §2.3 两条 | 绿 → 绿（行为锁） |
| 同源 grep | 同上 | 10 个 pattern 扫 js/ 产线文本；允许面 = 权威区 + 四角 post-pass 函数体 | 绿 → 绿 |
| 越界写哨兵 | test/helpers/sized-world.js | 检查版 `setBlockRaw`，x / z / y 越界记账 | 零命中 |

**BUG-1 断言行**（S = 边长，o = (S−160)/2；as-built 全绿）：

| 行 | 断言 | 160² | 320² / 480²（修复前 → 后） | 卡 |
|---|---|---|---|---|
| B1 新南缘地表 | 列顶块 (S/2, S−3) === 8（沙） | 8 | 1 → 8 | W1-03 |
| B2 新东缘地表 | 列顶块 (S−3, 80+o) === 13（石砖） | 13 | 1 → 13 | W1-04 |
| B3 南门离南缘 | `(D−1) − homeGates.south.pz` | 31 | 191 / 351 → 31 | W1-02 |
| B4 东门离东缘 | `(W−1) − homeGates.east.px` | 2.5 | 162.5 / 322.5 → 2.5 | W1-02 |
| B5 东触发线 | `advEdgeTransitDirAt(S−3, 74+o)` | 'east' | null → 'east' | W1-02 |
| B6 南回家落点 | `advMapArriveAt(advHomeArriveGate('desert'))` 的 {x, z} | (56.5, 126) | 滞留 → (136.5, 286) / (216.5, 446) | W1-02 |
| B7 树禁区 | `advTreeBlocked(W/2 + 40, D/2)` | — | true → false | W1-02 |
| B8 引导区负例 | 全锁 `advEdgeHintAt(S/2, 150)` | — | 'south' → null | W1-02 |
| B9 禁放 | 全锁 `advEdgeProtectedZone(S/2, S−14)` | true | false → true | W1-02 |
| B10 不可挖 | `advEdgeProtectedAt(S−3, …, 80+o)` | true | false → true | W1-02 |
| B11 主题带负例 | `advEdgeThemeAt(S/2, 150)` | — | 'desert' → null | W1-02 |

**带等价**（as-built）：两个世界各自只跑 `advBaseTerrain()` + `advBuildEdgeBands()`，高度场桩平，大图侧把 `ADV_MEADOW` 与 `ADV_NESTS[3]` 预演平移，
逐向、逐深度行、逐 y 比较「带局部坐标」下的方块。排除集如实反映「带读带」的交叠：北带排除西带足印列（a ≤ 31）；南带排除西带足印列、
花田豁免圈影响列与 SE 楔足印（a ∈ [144, 157]）；西带排除南北两带足印行（a ≤ 23、a ≥ 128）与黑巢圈列；东带排除南北两带足印行。
这四个排除集本身就是 §2.8「角区」机理的直接证据——**相邻带的交叠处跨尺寸不等价**。

**装具 `test/helpers/sized-world.js`**：`mkSizedWorld({size})` 每个 size 一个独立 vm context，按 index.html 顺序装载引擎件与冒险系源码；
尺寸注入 = 源串替换 js/config.js 的 `const NCX = 10; const NCZ = 10;`（断言恰好替换 1 处）——T-W1c 的 W1c-01 起换成给上下文 `location.search` 走真解析器；
返回 `{W, D, H, run, build(sceneId), cells, hash, cell, topBlock, oob, flip}`；一进程一尺寸。

#### 角区（W1-06）——复核③：原因判断、测试口径、贴边件与角楔原理

**现象**（as-built 测试段头与 tw1-acceptance.md §7）：320² 全锁态下 SE 的角自体写入 160² 是 18 格、320² 是 20 格；
施工方撤销「SE 精确同构」，四象限统一「阳性对照 + 象限并集零漏」，归因写作「南带饰件层 `rand(a, r)` 的相位随内容偏移平移，角楔输入切片跨尺寸本质不同」。

**读实现**（三件事，逐件核对）：

1. **角函数自体的 rand 收到的是什么坐标**：全部是「贴边局部坐标」，没有任何随尺寸移动的轴把世界坐标送进 rand——
   `advEdgeCornerNW` 用 `(x, z)`（NW 在世界原点角，世界 = 局部）；`advEdgeCornerNE` 用 `(x − offX, z)`；`advEdgeCornerSW` 用 `(x, r)`，`r = wz − offZ`；
   `advEdgeCornerSE` 用 `(wx − offX, r)`；`advEdgeCornerSweep` 零散列。角自体散列值是与尺寸无关的常量（探针：`rand(154, 132, 8506) = 0.451`、`rand(152, 135, 8506) = 0.395`，四档同值）。
2. **南带饰件的 rand 收到的是什么坐标**：`fs.rand(a, 132, 8215) > 0.88`（js/adventure-core.js `advEdgeSouthDress`），实参 `(a, r)` =（内容 x，160 基准深度行）——**内容锚定，相位不随 o 平移**。
   探针 E：SE 楔足印内 154 个内容坐标的「带 only」列，160² 的 (a, r) 与大图的 (a + o, r + 2o) 有 143 列逐块相同；11 列不同全部在 a = 157（160² 的栅栏线列，东栅栏桩 / 杆在场上），东带足印之外零差异。
3. **角楔读了什么带内容**：守卫 `getBlock(wx, t + 1, wz) !== 0 → continue`（「仙人掌 / 枯灌木 / 草丛脚下不掏」）——读的是**贴边相对位置上的带内容**。

**机理**（三步）：SE 草甸楔占贴边局部 a ∈ [144, 157]（离栅栏 0..13 格），各档不变；南带饰件按内容坐标铺；于是同一个局部位置在各档对应的内容坐标是 `a + o`。
320²「多 2 格」的两格 (a154, r132) 与 (a152, r135)，在 160² 上恰好有南带草丛占位（`rand(154, 132, 8215) = 0.987`、`rand(152, 135, 8215) = 0.982`）而守卫跳过；
320² 对应内容 a = 234 / 232 处 `rand = 0.407 / 0.378`，无草丛，守卫放行，楔写入草皮（8 → 1）。规则一致，输入切片不同。

**独立探针**（脚本与方法见附录 A.6；口径：纯带建场、高度场桩平、POI 预演平移，与 as-built `cornerDeltaPair` 同装具）：

角自体写入差集（「带 only」对「带 + 角」），大图侧按角帧逆映射回 160 基准局部坐标后比较。括号内 = 仅 160² 有的格数 / 仅大图有的格数。

| 尺寸 | NW | NE | SW | SE |
|---|---|---|---|---|
| 160²（基准写入数） | 27 | 1 | 68 | 18 |
| 240² | 27（19 / 19） | 11（0 / 10） | 68（9 / 9） | 18（2 / 2） |
| 320² | 21（25 / 19） | 6（1 / 6） | 69（7 / 8） | 20（0 / 2） |
| 480² | 31（12 / 16） | 1（0 / 0） | 63（13 / 8） | 18（2 / 2） |

全锁态；强制全开态同样全不相等（基准 28 / 9 / 64 / 18）。读法：**四个象限跨尺寸全都不精确相等**；偶发的相等都是巧合——
240² 与 480² 的 SE 是「丢两格、得两格」的计数巧合（不是验收记录写的「映射位恰有草丛挡住同两格」），480² 的 NE 是逐格巧合。
320² 的 NW 还少了 6 格。「big 恒多 2 格」只是 320² SE 的特例，不是普遍规律。

**裁决**：**原因分析成立，是「本质不同」，不是实现偏差**——取舍 5 没有被违反。要让角跨尺寸精确等价只有三条路，每条都违反一条已定规则：
(a) 角改内容锚定 → 非默认档角楔离开栅栏，违反取舍 6；(b) 角楔足印下的带饰件改贴边锚定 → 带内出现第二套锚定规则，带等价在该区破；
(c) 角楔不读带内容、无条件覆写 → 改 160² 行为，违反默认档零变化红线。

**措辞更正**（请施工方回执与测试段头同步）：

- 「南带饰件层 rand(a, r) 的相位随内容偏移平移」→ **「带饰件相位不动（内容锚定），滑动的是角楔的读取窗口（贴边锚定，相对内容每档平移 o 格）」**。
- 「精确等价数学不可达（归 T-W1c）」→ 精确等价对「真实带内容下的角区差集」不可达，**与 T-W1c 无关**：T-W1c 平移的是内容核，不是带饰件；
  角与带的相对滑动在 T-W1c 之后原样存在。但对「角函数自身」精确等价是可达的——见下。

**盲区与测试口径**（本复核的新增结论）：

| 探针段 | 做法 | 结果 |
|---|---|---|
| C | **合成纯角夹具**：平地 + 指定表面（水 / 雪 / 沙），不建边缘带；单跑各角函数，写入差集按局部坐标跨尺寸比 | 四角**逐格精确相等**：NW 116、NE 23、SW 150、SE 76 格，240 / 320 / 480² 三档全同 |
| D | 注入假想相位 bug：让角散列的第一实参吃世界 x | 合成精确口径**红**（NE 差 17 / 11 / 8 格，SE 差 43 / 30 / 37 格）；as-built 的结构式口径（非空 + 象限内）**全绿** |

结构式口径抓不到「角帧算错」或「角散列吃了世界坐标」——160² 下 offX 为 0，快照锁也不会红。建议口径分两层：

1. **角函数自身（帧换算 + 散列相位）**：合成纯角夹具，四角 × {240, 320, 480}，逐格精确等价。可加进 test/edge-geometry.test.js（只加测试，不改产线）。
2. **角 × 带的交互**：保留「阳性对照 + 象限并集零漏」；可选追加「写入种类白名单」（SE 的 8 → 1 只发生在平沙顶、栈桩只发生在栅栏线三处水格等与尺寸无关的规则）。
3. **等价域声明**：带等价、T-W1c 的核区平移等价（§4.5）都排除四角矩形——角区在这两种等价里没有精确 oracle。

**贴边件 / 角楔原理**（供 T-W1c 直接引用）：

- **R1 自体散列跟随自己的锚**：内容锚定件的 rand 吃内容坐标，贴边件的 rand 吃贴边局部坐标。两类件各自的散列都与尺寸无关，但彼此之间差 o。
- **R2 贴边读内容，必不协变**：任何「贴边锚定的读取者」去读「内容锚定的流」，跨尺寸不可能等价。这是设计后果不是缺陷——
  非默认档的角区是「新土地上贴着栅栏长出来的新角」，不是 160² 角的放大。新区生成（§4.6）在带与角里读到不同的邻带饰件，同理。
- **R3 T-W1c 不平移带与角**：内容核平移只动内容表与核建场件；带与角每次建场按当档几何重建。
- **R4 POI 引用用世界坐标比较**：带与角读 `ADV_MEADOW` / `ADV_NESTS[3]` 用世界坐标，T-W1c 把内容表平移到世界坐标后自动跟随
  （as-built 带等价测试已预演：大图侧 `ADV_MEADOW.cx += off`）。后果：花田豁免圈与黑巢 r9 圈在非默认档离开新带，守卫空转——预期。
- **分析陷阱**：东栅栏柱位 `a % 3` 是内容相位，角矩形内的柱位随 (o mod 3) 变；比较角差异必须用「带 only 对带 + 角」的两阶段差集隔离角自体写入（as-built `cornerDeltaPair`），不要拿全图直接比。

### 2.9 否决的方案

| 方案 | 否决理由 |
|---|---|
| 逐个改写带内字面量为 `+ o` / `+ (D − 160)` | 817 个 token 的算术错误面；沿边 `+ o` 会散进 40 个函数 |
| 判据函数改成收「内容坐标」 | mode 层调用点与测试直引全要改签名；世界坐标是调用方唯一自然的坐标系 |
| `ADV_HOME_EDGE_GATES` 保留 160 基准字面量、运行时再平移 | 门数据两份；票面验收「grep 不到门坐标字面量副本」不过 |
| 门表改成惰性 getter / 函数 | 可行但多一层机关；选直接写法，代价是装具各加一行 |
| 把 `depth` 也做成建场可变 | 南带地表查表恰 32 行；带深是观感定稿量 |
| 边缘段拆成 `adventure-edge-core.js` | 合理的后续加深项，但纯搬迁 40 余函数并波及全部导出与测试，不进本票 |
| 角区「真实带内容下精确等价」当测试口径 | 对四象限都不成立（§2.8 探针表）；勉强成立的档位是散列巧合 |

### 2.10 三项复核的落地清单

| # | 结论一句 | 需跟进 |
|---|---|---|
| ① | 帧的 org 按向派生，施工方正确，v1 写错 | 本文档已改；无代码跟进 |
| ② | 结构线锚正确；门离边距离构造性不变；权威表有 11 个非消费字段 | 随 T-W1 评审修复清表（§2.3 八条）；验收记录补记 `east.depth` |
| ③ | 本质不同、非实现偏差；滑动的是角的读取窗口不是带的相位；现行角区测试口径对帧 / 相位错误盲 | 更正措辞（§2.8）；补「合成纯角夹具」精确口径；T-W1c 遵守 R1–R4 |

---

## 3. T-W1 施工记录（as-built；v1 的拆解已落地）

卡序即合入序，每卡合入时 `npm test` 全绿、`lint` 零错。v1 的八张卡全部落地，这里只留对账用的结果与偏离。

| 卡 | 目标 | 落地结果（`tw1` @ `cc71b79`） |
|---|---|---|
| W1-00 | 基线锁与装具 | test/helpers/sized-world.js（新）；test/adventure-core.test.js「W1-00 160² 七场景建场快照锁」「W1-00 快照锁有牙自证」；越界写哨兵在 160² 七场景与全矩阵六测试上零命中 |
| W1-01 | o 权威 + 纯函数 + 回归锚 | 只加不接；回归锚、320² 派生锚、480² 抽样、四向门离边距离三档同值 |
| W1-02 | 判据层 + 门表 + BUG-1 判据行 | 判据 7 处走 `g`；门表派生；`advEdgeProtectedDir` 落地并收口 `advMineHardText`；B3–B11 AssertionError 红 → 绿 |
| W1-03 | 南带帧 + 树家族 `org` | B1 转绿；撞上 v1 §2.6 的 org 错写，改按向派生（复核①） |
| W1-04 | 东带帧 | B2 转绿 |
| W1-05 | 北带帧 | 去夹紧、窗口负索引；山脊贴边件断言（test/edge-geometry.test.js「W1-05 山脊贴边件」） |
| W1-06 | 西带帧 + 四角帧 | 西带等价转绿；SE 精确同构撤销，四象限改结构式口径（复核③） |
| W1-07 | 全矩阵 + 同源变异 + 同源 grep | 三红转绿（`advEdgeFrame` 两处 `WORLD_D` 字面量、adventure-maps-core.js 门值注释清单）；门系重绑结构线（复核②） |
| W1-08 | 收口 | 注释如实化；GLOSSARY 增「边缘几何权威」、改写「边缘传送」「触发线」；ADR 0023；T7 复核；验收记录 |
| 评审修复 `078881b` | — | GLOSSARY「传送门阵」词条的回家落点改派生口径（v1 退回项 ⑦ 就此关闭）；JS 零改动 |
| 评审修复 `cc71b79` | — | 表头注补记四向 `transitD` 非消费、去留交给架构裁决；触发线头注里过期的 `hx = hz = 0.2` 改为引用 PLAYER 表；验收记录把越界哨兵的描述校准为「记账不拦截」；JS 只有注释变化 |

**触及文件（as-built）**：js/adventure-core.js · js/adventure-maps-core.js · js/scene-kit.js · js/config.js（仅注释）· js/modes/adventure.js（仅 `advMineHardText`）·
GLOSSARY.md · docs/adr/0023-content-offset-single-authority.md · test/helpers/sized-world.js（新）· test/edge-geometry.test.js（新）·
test/adventure-core.test.js · test/adventure-mode.test.js · test/scene-kit.test.js · test/campfire-kit.test.js。`git diff --stat` 不含 town-* 任何文件。

**评审与合入前的待办**（按紧急度）：

1. **手玩腿待验**（tw1-acceptance.md §5）：东门进小镇、四向越线传送、回程落点安全性，需人在浏览器走查——agent 不可执行。这是 T-W1c 的 W1c-04 / W1c-06b 的前置证据。
2. **清表**（§2.3）：11 个非消费字段 + 字面量 29 升表。零行为变化，建议随评审修复。
3. **补「合成纯角夹具」精确口径**（§2.8）：只加测试。
4. **措辞更正**（§2.8）：「相位随内容偏移平移」与「归 T-W1c」两处，改测试段头与验收记录。
5. GLOSSARY 一览计数在 T-W1 之后是 53（T-W1c 增三词条到 56）。

---

## 4. T-W1c 施工级设计

### 4.1 对判型的回应

经理判型写「跨全模式建场注入缝、波及 mode-registry 全表与 `loadScene` 链」。结论不变：spec §4.7 缝 1 的两端里，**注入点全部落在「各场景的书写面」这一侧**，
`loadScene`（js/world.js）零改动，mode-registry.js 零改动。mode-registry 的八行里：竞技场已是图心（零改动）；专注训练营无场地（零改动）；
建造、坦克、数学岛、指挥官、体验馆五个模式的建场要动；跳一跳归在数学岛模式里一并处理。冒险系七个场景在 adventure-core / maps-core / dims-core / town-* 四组文件里处理。

### 4.2 平移路线 = 按书写形态分六类

票面给的两条路线（逐个改写字面量 / 建场入口注入偏移）各只适合一类内容。实读源码后分六类（§1.6(b) 的计数）：

| 类 | 内容形状 | 例 | 手法 | 理由 |
|---|---|---|---|---|
| 1 | 表驱动内容 | 家园核常量表、远征三图常量、维度锚点、体验馆表、`TANK_RANGE` | **装载期派生**：字面量写在原位、名字不变，经逐字段显式平移 helper 得到世界坐标表 | 运行期消费者（刷怪锚、触发矩形、出生点、避让判据）零改动就拿到世界坐标 |
| 2 | 散列与高度场 | 冒险系坐标散列、`advHeightAt`、树家族、mound 掷点 | **一律内容坐标**：`advContentRand`；`SceneKit.heightAt` 的 `org`；树家族 `org`；`PrefabKit` 的 `v.org` | 核区平移等价只有散列与噪声都平移不变才成立 |
| 3 | 全域候选「取前 N」 | `advTreeSpots` | **候选域分治**：核区候选与新区候选分开选 | 全局排序的前 N 在候选域变大后必然换人，类 2 救不了它 |
| 4 | 唯一写口的 op 流 | 小镇 | **执行器帧**：`townConsumeOp` 入口平移 op 的 x / z | 全部世界写入只此一处；布局表零改动 |
| 5 | 字面量密集的过程式建场 | 建造两场景、坦克 `buildRange` | **垫片帧**：换原语名（`SceneKit.fill` → `bFill` 等），字面量一个不碰 | 写入只经过 2–4 个原语；改原语名是机械替换 |
| 6 | 固定坐标场地 | 数学岛、指挥官、跳一跳（+ 上两类的中心） | **中心常量**：config.js `PHASE1_CENTER` | 这些文件在装载序上排在 adventure-core.js 之前；只需要一个数 |

逐字段显式是硬要求：表里混着非坐标数值（`r`、`size`、`y`、`salt`、`groundY`、`face`、`kinds`），平移 helper 只动点名的 x / z 字段，绝不按「所有数字」扫。

### 4.3 尺寸档开发开关（config.js）

```js
/* js/config.js */
const WT_SIZES = [160, 240, 320, 480];
const WT_SIZE = (() => {/* ?wtSize= 选档, 重载生效; 缺省/非法回 160 */
  try {
    const q = (typeof location !== 'undefined' && location.search) || '';
    const m = /(?:^|[?&])wtSize=(\d+)/.exec(q);
    const v = m ? parseInt(m[1], 10) : 160;
    return WT_SIZES.indexOf(v) >= 0 ? v : 160;
  } catch (e) {
    return 160;
  }
})();
const NCX = WT_SIZE / CHUNK; const NCZ = WT_SIZE / CHUNK;
```

- 读法仿 js/config.js `IS_TOUCH` / `DEV` 的 try / catch：test/boot.test.js 的 vm 上下文没有 `location`。
- 用正则不用 `URLSearchParams`：vm 上下文默认没有这个全局，静默回 160 会让装具失真。
- 白名单含 240：spec §5.7 把它定为备选档（不出样、不进设计稿），但 o = 40 不是 16 的倍数，测试矩阵必须有它。demo 三档 160 / 320 / 480 即锚名 `WT-M-DEMO`。
- **无参数路径逐字节不变**：`WT_SIZE = 160` ⇒ `NCX = NCZ = 10`。四平面在 js/voxel.js 装载期一次分配，重载生效。
- `WT_SIZE` / `WT_SIZES` 只喂 `NCX` / `NCZ` 与 §4.7 的 `PHASE1_CENTER`；别处要尺寸一律读 `WORLD_W` / `WORLD_D`。
- 开发专属入口：无 UI、无模式卡。孩子的 URL 不带参数 → 零可见。demo 宿主（T-W2）到时在它外面再包一层。

### 4.4 非默认档存档隔离（与开关同一张卡，原子）

**缝 = js/sync.js 的 `SyncDB.slot` 与 `SyncDB.init`。** `WT_SIZE !== 160` 时：

- `slot()` 不调 `registerSyncKeys`，改挂模块级内存 storage（`get / set / remove` 走一张 `Object.create(null)` 表）——槽在会话内可重放；
- `init()` 直接 resolve `ready`，**不发 fetch、不把服务端镜像写进 localStorage**（§1.6(d)：`init` 会写镜像里的每一个键，不止 `SYNC_KEYS`）；
- `get / set / remove` 三个方法入口按开发档分流到同一张内存表——js/main.js 的每日预算与营地轮换直接用这三个，不走 `slot`；
- `push()` 空转（`deviceId` 恒为 null，既有早退已覆盖，显式写明）。

效果：冒险 3 槽 + 建造 + 背包 + 篝火 kit + 两个直接键，一个缝全部隔离，模式文件零改动。体验馆的还原目标陷阱
（js/modes/showroom.js `showroomDevRestore` 还原到 `advStoreDefault`）自然消解——开发档下 `advStoreDefault` 的槽本来就是内存槽；仍留一条钉测。

**原子理由**：开关先落、隔离后落，中间哪怕一个提交，开发者带参数进一次游戏，世界坐标与 160² 不相容的 edits 就写进了真实存档。
所以 W1c-01 两件必须同一提交，且排在所有内容平移卡之前。

否决的替代（把 `advStore` 整体换成 `mkShowroomStore` 骨架）：要在 adventure.js 装载期引用一个在其之后加载的工厂，且体验馆 store 的 payload 政策是「篡改档」，语义不对。

### 4.5 家园核平移与嵌套不变量

**(a) 表：装载期派生到世界坐标。** js/adventure-core.js 加两个纯函数 helper（挨着 `advContentOffset`）：
`advShift(obj, xFields, zFields)` 与 `advShiftAll(list, xFields, zFields)`——返回新对象，只给点名的字段加 `ADV_O`，y 不动。写法示例：

```js
const ADV_LAKE = advShift({cx: 36, cz: 58, r: 7}, ['cx'], ['cz']); /* 湖 */
```

字面量不动、名字不动、160² 恒等。要平移的表（坐标表清单，同时是验收面）：`ADV_HUT`、`ADV_SPAWN`、`ADV_LAKE`、`ADV_PITS`、`ADV_CAVE`、`ADV_NESTS`、
`ADV_GATE_PLAZA`、`ADV_FARM`、`ADV_PEN`、`ADV_PATH`、`ADV_PINE`、`ADV_TOWER`、`ADV_STONES`、`ADV_MEADOW`、`ADV_POND`、`ADV_LIVESTOCK_HERDS`、`ADV_PUMPKIN_SPOTS_XZ`。
自动跟随、不单独处理：`ADV_DEN_NEST_DOOR`、`ADV_HUT_C`、`ADV_FLATS`（都从上表派生）；`advTreeBlocked` 的内容禁区、`advStoneAltarHit`、`advLivestockHerdOk` 等运行期判据
（世界坐标对世界坐标表）；js/modes/adventure.js 的 `ADV` 对象（装载期拷的是表引用）。清单之外若还有游离的坐标字面量，由不变量 (A) 与结构锚点断言兜出来。

**(b) 散列：一律内容坐标。** `advContentRand(x, z, salt)` = `SceneKit.rand(x − ADV_O.x, z − ADV_O.z, salt)`。冒险系核区的坐标散列调用点改走它
（adventure-core.js 的核区部分、adventure-maps-core.js 5 处、adventure-dims-core.js 7 处）；带与角已由帧和局部实参解决，不动。
树家族核区调用点（`advPlantTrees` 的 `tree`、`advBuildPineGrove` 的 `pine`）传 `org = ADV_O`——**核区以 `ADV_O` 为原点是对的**，带内不行（§2.6）。
js/prefab-kit.js 的 mound 行加可选 `v.org`，掷点改吃 `(x + dx − org.x, z + dz − org.z)`；调用点 `advBuildNest` / `advBuildDenNest` / `advMapNest` 传 `ADV_O`。

**(c) 高度场：噪声走内容坐标，压平圆留世界坐标。** js/scene-kit.js `SceneKit.heightAt` 加可选 `opts.org`（噪声原点）：
控制格索引按 `(x − org.x, z − org.z)` 取（噪声 `rand(ci, cj, salt)` 的公式不变），压平圆求距与 `amp` 回调用的控制格世界坐标按 `(ci·16 + org.x, cj·16 + org.z)`。
`advHeightAt` 传 `org: ADV_O`，`flats: ADV_FLATS`（世界坐标表），`amp` 回调里控制格到小屋中心的距离用 `ADV_HUT_C`（世界坐标）。
不传 `org` = 今天逐字节相同。这正是 T-W1 给树家族加 `org` 的同款手法：几何与写坐标不动，只有散布吃内容坐标。o = 40 时内容控制格与世界格错开半格，无碍——噪声格与压平圆各自在自己的坐标系里算。

**(d) 「取前 N」：候选域分治。** `advTreeSpots` 现在在 `[2, W−2)²` 上取候选、全局排序、取前 `ADV_TREES`。候选循环里先问 `advNewlandBand(x, z)`（§4.6）：

- `'core'`：走老路——候选域 = 内容坐标 ∈ [2, 158)² 且不在 160² 带足印，恰好就是 160² 的候选域；散列值相同（内容坐标）；并列打破按平移后的 (x, z) 仍保序。**结果 = 160² 的 38 棵逐棵平移 o**（`ADV_TREES` 的上限是 56；现网 160² 的候选池只有 38 个，不足上限，不是放置失败——2026-11-25 实跑 `advTreeSpots().length` = 38、取上限前的候选数 = 38）。
- `'near'` / `'far'`：走新区规则（逐格独立概率，§4.6），不参与全局排序。
- 带矩形内：跳过。

为什么必须分治：候选域随尺寸变大，且 160² 的带足印在非默认档不再被禁区挡——`advTreeBlocked` 的注释记着 160² 首跑 56 棵里有 33 棵原本落在带内被排除，这些位置在非默认档全部变成候选。只把散列换成内容坐标，取前 `ADV_TREES`（56）名照样换人——现网核区实有 38 棵，上限下还有 18 个空名额，新候选一补进来就会换人。

**(e) 不变量与等价域。**

- **(A) 核区平移等价**：家园图全量 `advBuildWorld`，内容坐标 x ∈ [35, 125) × z ∈ [27, 125) 内逐块、逐 y 满足 `世界_S(x + o.x, z + o.z) === 世界_160(x, z)`。
  域的取法：家园图的内容核 = 内容窗 [0, 160)² 减 160² 四条带足印 = 矩形 [32, 128) × [24, 128)；再向内收 3 格——带内云杉与树冠半径 2 可越过带内缘，160² 上这些叶子落在核区邻带 2 格内，非默认档那里没有带。四角矩形自然在域外（§2.8）。
- **(B) 带等价**：沿用 T-W1 装具（高度场桩平），不受影响。去掉桩的「全地形版」不需要：带在非默认档坐落在新区的 height field 上，本就不与 160² 的带内地形逐块相等。
- **跨在 160² 带足印上的核 POI 随核走**：花田 (72, 126) r11、南池 (98, 132) r5、松林 (122, 28) r15、黑巢 (26, 72)。平移后它们落在旧带足印 = 新区近圈里；伸进 160² 带的那部分在非默认档变「干净」，属预期（§8 ⑧）。
  as-built test/edge-geometry.test.js 带等价装具注释里引的「架构 §4.5」指的就是这一条。
- 核区哈希阈值保留字面量写法，不要顺手重构成派生表达式——浮点运算序一变，逐块等价就破。
- 建场序不动：`advBuildWorld` 的步骤序保持，新区生成与核区共用同一批植被循环。

### 4.6 分带最小生成 + 参数槽

**参数槽**（集中一处、带默认值；**默认值是工程线临时样例，待 W1-3 回填，回填不判需求变更**）：

```js
/* js/adventure-core.js —— 分带参数槽(外扩·居中的新区) */
const ADV_NEWLAND = {
  nearW: 32,                          // 近圈进深(自内容核界向外, 格): 旧带足印(深 24~32)整段落近圈
  rimW: 16, rimH: 3, rimGap: 4,       // 最外地形屏障: 宽 / 高 / 门洞走廊半宽(格)
  tree:   {near: 0.003,  far: 0.0008}, // 新区橡树落位概率(每格; 样例值——原按上限 56 棵折算; 现网 160² 实有 38 棵、合格格 7735(2026-11-25 实跑), 按「38 棵 / 约 1.9 万新区合格格」折算是 0.002: 取 0.003 还是 0.002 不在这处勘误内, 由 T-W1c 主确认)（T-W1c 主 2026-11-25 确认：卡内现用 0.003，密度断言从槽值现读；终值随 W1-3 回填定）
  tuft:   {near: 0.045,  far: 0.012},  // 草丛(现网约 4.5% 列)
  flower: {near: 0.02,   far: 0.004},  // 花(现网核心圈约 2% 列)
};
```

**分带判据**（纯函数）：`advNewlandBand(x, z)` → `'core'` / `'near'` / `'far'`。内容坐标 c = (x − o.x, z − o.z)：
c ∈ [32, 128) × [24, 128) → `'core'`；否则 d = 到该矩形的格距离，d ≤ `nearW` → `'near'`，否则 `'far'`。带与角不在这个函数的值域里（调用方先用 `ADV_EDGE_GEOM` 的带矩形排除）。

**新区的范围**：内容核与新边缘带之间的一切 = 旧带足印（平移后）∪ 外环。spec §2.2.2 只写了外环（「四向宽度 = o − 该向带深」），
没写 160² 四条带的足印算什么——它们在非默认档既不是平移过来的内容、也不是新带。本设计把两者并入同一个新区，近圈从内容核界向外起算，旧带足印（深 24–32）整段落近圈。这是工程读法，已列退回项（§8 ⑧）。

**逐规则接线**：

| 规则 | `'core'` | `'near'` / `'far'` |
|---|---|---|
| 橡树 | 老路（取前 N） | `advContentRand(x, z, 7002) < ADV_NEWLAND.tree[band]`，且 `!advTreeBlocked(x, z)`（内容禁区自动用平移后的表），且脚下草皮、顶上无物；四向回家落点 3 格内不落树 |
| 草丛 / 花 | 老阈值、老盐，逐字节同 160² | 新盐（94xx）+ 槽内概率；守卫同老规则（脚下草皮、顶上无物、巢 3 格内不长） |
| 矿 | 逐列密度规则，与尺寸无关；散列内容坐标化后自动铺满全域，不分带（地下，且不新增内容类型） | 同左 |
| 地层 | 全域循环已是；高度场见 §4.5(c) | 同左 |

240²（o = 40）的外环只有 8–16 格宽，近圈就把它占满，远圈与屏障退化——该档不是 demo 档，只需不崩、不断言两档可辨。

**最外地形屏障**：纯函数 `advNewlandRim(x, z)` → 额外高度（格），加进 `advHeightAt`。

- 家园图（有带）用**山脊形**：到本向带内缘的距离 e ∈ (0, rimW] 内，高度 = `round(rimH × (1 − |2e − rimW| / rimW))`——带内缘处与 rimW 处都归 0，两侧可走，不在带边界造断崖。
- 无带图（远征三图）用**斜坡形**：到世界缘的距离 e < rimW 内，高度 = `round(rimH × (1 − e / rimW))`；门区压平圆内归零。
- **门洞走廊**：家园图四向门的沿边位置 ± `rimGap` 内归零（东向覆盖主路两行）。
- 只在新区生效：`'core'` 与带矩形内恒 0 → 160² 没有新区，逐字节不变。相邻高差 ≤ 1 的条件：山脊形斜率是 2·rimH / rimW，须 `rimW ≥ 2·rimH`；斜坡形须 `rimW ≥ rimH`（样例值 16 / 3 满足），钉测锁住。
- 带建场件的 `top` 读 `advHeightAt`，屏障在带外，带内地形不受影响。

### 4.7 固定坐标模式（含一处勘误）

```js
/* js/config.js */
/* 一期 128 区中心的落位: 160² 为 (64, 64) = 图心 − 16; 随内容平移 o ≡ 64 + o (恒等钉测守) */
const PHASE1_CENTER = {x: Math.round(WORLD_W / 2) - 16, z: Math.round(WORLD_D / 2) - 16};
```

**〔v2 修正〕**v1 §4.7 写「`64 + o` 在『居中』布局下恒等于 `WORLD_W / 2`」——算错了 16：`64 + o = W/2 − 16`。实读确认五个场地在 160² 都以 (64, 64) 为心
（§1.6(a)，代码注释原文「一期 128 区居中；2026-10 世界扩容后坐标不动」），只有竞技场在真图心。经理裁决「按图心恒等式取位」的做法成立，**恒等式的右边要改成「图心 − 16」**：

`PHASE1_CENTER.x − 64 === ADV_O.x`，`PHASE1_CENTER.z − 64 === ADV_O.z`，四档同成立（恒等钉测）。

各模式要动的点：

| 模式 | 改动 |
|---|---|
| 坦克 | `TANK_RANGE` 的 x0 / z0 / x1 / z1 / tank / spawn 由 `PHASE1_CENTER` 派生；`buildRange` 走垫片帧（§4.11 同法）；草海打底的非默认档满铺见下 |
| 数学岛 | `MATH_WORLD` 表平移；8 处 `64 − floor(w/2)` 一类原点表达式与 2 处出生 x 改读 `PHASE1_CENTER` |
| 指挥官 | `build` 的 `x0 / z0`、观景台、出生改读 `PHASE1_CENTER`；相机锚点由 `x0 / z0` 派生，自动跟随 |
| 跳一跳 | `hopPathPlan(p, org)` 加可选第二参（默认零偏移，既有单测不动）；js/math-world.js 传 `org = {x: PHASE1_CENTER.x − 64, z: PHASE1_CENTER.z − 64}` |
| 体验馆 | 见 §4.12 |
| 竞技场 | 零改动；恒等钉测顺带钉「js/arena-core.js 的中心 = 图心」 |

坦克草海的 `127`：非默认档满铺到 `WORLD_W − 1` / `WORLD_D − 1`（票面代贴：随尺寸推导铺满，不另立缺陷票）；默认档东 / 南各 32 格的缺口是现网既有潜伏缺陷，原样保留、快照锁住，是否修留 PO 后裁。
满铺必须与原点平移同一提交（否则非默认档场地四边都是无地面带）。

### 4.8 跨区连接件：东向主路

票面分治：**默认档逐值不变**（x 109..131 × z 74..75 两行 46 格缺口，记录不修）；**非默认档生成完整接东门**。

- 做法：链接段行在装载期**追加进 `ADV_PATH` 本身**（仅 `ADV_O.x > 0` 时），位置在 `ADV_EDGE_GEOM` 求值之后：
  `{x1: 东段行.x2 + 1 + o.x, x2: ADV_EDGE_GEOM.east.rect.x1 − 1, z1: 东段行.z1 + o.z, z2: 东段行.z2 + o.z}`。
  东段行 = `ADV_PATH` 里 `{x1: 93, x2: 108, z1: 74, z2: 75}` 那一行（建议提成具名常量，免下标引用）。没有新字面量。
- 三个消费者零改动：`advBuildPath`（偶数格圆石贴地铺装）、`advTreeBlocked`（禁区）、`advLivestockHerdOk`（避让）。
- 东带内由门前路接管（栅栏线前 9 格起铺石砖，§1.6(f)）：从出生点沿主路可一路走到东触发线。z 向对位由同源保证——开间 `openZ` 与主路两行都是内容坐标 74 / 75 加 o。
- 160²：o = 0，不追加，缺口原样。

### 4.9 远征图与维度

**远征三图**（adventure-maps-core.js；装载序在 adventure-core.js 之后，可读 `ADV_O`）：

- 内容表派生：`ADV_DESERT` / `ADV_SNOW` / `ADV_SWAMP` 的 temple / oasis / hut / lakes / pools / nests，用 `advShift` / `advShiftAll`。
- **回程门进边缘几何权威**：`ADV_EDGE_BASE` 加一节 `expedition`——沙漠（北缘，d 3，along 58）、雪原（南缘，d 4，along 58）、沼泽（东缘，d 5，along 70）；
  `advEdgeGeom` 多输出一个 `expeditionGates`（`{px, pz, face}`），三图的 `gate` 字段改派生。规则与 home 的门是同一条：离边距离不变、沿边 + o。清表（§2.3）先做，再加这一节。
- 门区压平圆跟门走：`advDesertFlats` 一类的首项本来就取 gate，派生后自动。
- 地层与散布：`SceneKit.heightAt` 传 `org`；`SceneKit.rand` 改 `advContentRand`；巢穴丘 `PrefabKit.place` 传 `v.org`；沼泽树传 `org`。
- 新区：三图没有边缘带，新区 = 内容核之外到世界缘。本票不做密度分带（散布规则逐格独立，内容坐标化后自动铺满全域、密度同核区），屏障用斜坡形。已列退回项（§8 ⑨）。
- 等价断言的域：定点 POI 采样格 + 回程门区。

**下界 / 副本**（adventure-dims-core.js；经理裁定：随核平移）：

- 下界：`ADV_NETHER` 的 portal / base 平移；基座是全域循环，自动满跨度；散列改 `advContentRand`；`ADV_DIMS` 行的 spawn 装载期派生自 `ADV_NETHER`，自动跟随。
- 副本：`ADV_DEN` 的房间 / 隧道 / 守卫 / 基点平移（嵌套结构逐字段显式）；`advDenMineRoom` 的矿簇散列内容坐标；矿位白名单键是世界坐标，开发档下是内存档，自洽。

**小镇**（经理裁定：随核平移，镇回程线 132 作内件）。TOWN_MAP、`townBuildSteps`、`townAssemblyOps` 零改动；基底只铺 core（core 外本来就是虚空），没有新区。五个缝**同一提交**：

| 缝 | 改动 |
|---|---|
| ① op 执行器帧 | `townConsumeOp` 入口给 op 的 x / z 字段加 `ADV_O`（fill / recolor：x1、z1、x2、z2；tree / scrub / place / spinner：x、z）；spinner 分支里的 `PrefabKit.spinnerOf` 同步；tree / scrub 传 `org` |
| ② 出生 | `townSpawnIntent` 加 `ADV_O`；`ADV_DIMS` town 行的 spawn 派生自它，自动跟随 |
| ③ 保护判据 | `townProtectedAt` 入口把世界坐标换成内容坐标后走原字面量；`ADV_O` 用 `typeof` 守卫取（TOWN_MAP 所在文件保持零依赖，装具没装 adventure-core 时零偏移） |
| ④ 运行期锚点 | adventure-dims-core.js 镇段加单一出入口 `townAnchor(id)` → 世界坐标；消费方：`townSpawnIntent`、js/town-ui.js 的 bell-tower 锚、js/town-interact-core.js 的 `anchorById`、js/modes/adventure.js 的 NPC 锚行。`TOWN_NPC_ANCHORS` 在 js/town-npc-anchor-core.js 装载期平移（该文件排在 adventure-core.js 之后） |
| ⑤ 回程线 | js/modes/adventure.js `ADV_TOWN_RETURN_Z` 加 `ADV_O.z`（武装 / 缓冲逻辑里的减法同随） |

东门—镇界联动：home 东门开间 `openZ = [74 + o, 75 + o]` 与主路两行同源；进镇落点 = spawn 锚 + o；回程线 132 + o。

### 4.10 否决的方案

**引擎层平移帧**（在 `getBlock` / `setBlockRaw` 或 `loadScene` 外包一层平移）。五条理由：

1. `getBlock` 是全游戏最热路径，帧的代价落在每一帧而不是建场那一次；
2. 带在 `advBuildWorld` 内建，帧包在 `loadScene` 外会连带一起平移，包不住「核平移、带贴边」；
3. journal replay 与建场同在 `loadScene` 链里先后发生，重放的是存档里的世界坐标，不得被平移；
4. `setBlockRaw` 无界检查且越界会回卷（§1.3），帧算错一次不会报错，只会污染对侧；
5. 引擎不得知道玩法布局（conventions §1.6）。

**逐个改写字面量**：对家园核、冒险系坐标散列与建造 834 个 token 同样成立——算术错误面。

**（v2 新增）TOWN_MAP 装载期整体平移**：十段形状不一，要写十套字段清单；还要给一个自述「零运行时依赖」的纯数据文件引入 adventure-core 依赖。镇已经有唯一写口，用执行器帧更小。

**（v2 新增）四个固定坐标模式直连 `ADV_O`**：调用期读得到（建场时全部脚本已装载），但让四个模式文件对 adventure-core 产生依赖、各自的测试装具要先装冒险核心导出。经理已裁恒等式路线。

**（v2 新增）平移 helper 按「所有数字」扫**：表里一半数值不是坐标（半径、高度、盐、尺寸、概率）。

### 4.11 建造模式

现状：两场景与 11 个 prop 助手，全部经 `SceneKit.fill(x1, y1, z1, x2, y2, z2, id)`、`setBlockRaw(x, y, z, id)`、`SceneKit.tree(x, y, z)` 写世界；
基座 `buildGrassField` 是全域循环（场地随图变大，已是）+ 保护矩形（内容坐标）+ `hashRand(x + 53, z + 91) > 0.988` 落野树。

**垫片帧**（换原语名，不换字面量）：

- js/modes/build.js 加模块级 `let bfX = 0, bfZ = 0` 与两个垫片 `bFill(...)` / `bPut(...)`（x / z 各加偏移后转调原语）；
- 场景函数与 prop 助手内的 `SceneKit.fill(` / `setBlockRaw(` 机械改名——行范围明确、形状单一；
- `buildLoadScene` / `buildResetScene` 进 `loadScene` 回调前设 `bfX / bfZ = {x: PHASE1_CENTER.x − 64, z: PHASE1_CENTER.z − 64}`；
- 野树：哈希吃内容坐标 `hashRand(cx + 53, cz + 91)`（`cx = x − bfX`），保护矩形的判断在内容坐标下做（字面量不动），`SceneKit.tree` 传 `org`；
- 出生：`BUILD_SCENES` 行的 spawn 加偏移（`buildSpawnAt`）；
- **replay 前复位偏移**：`buildJournal.replay` 在同一个 `loadScene` 回调里、`sc.build()` 之后执行，垫片偏移必须先归零再重放——重放的是存档里的世界坐标。
  开发档下重放的是内存档自己的坐标，自洽；
- 160²：偏移为 0，逐字节相同。

「旧作平移 o」：存档 edits 是世界坐标，正式迁移归 T-W3；开发档不落盘。

### 4.12 体验馆

体验馆 = 家营 + 仿真派生的账本重放。表在 js/showroom-core.js（装载序在 adventure-core.js 之后）：

- `SHOWROOM` 装载期平移，字段清单：`spawn`(x, z)、`house`、`door`、`spawnFurnace`、`kitchen[]`、`craftTables[]`、`bed`、`crateX` / `crateZ0`、`tables[][]`、`basement`、`stairs`、`nightMobs[]`。
  非坐标字段不动：`groundY`、`crateStep`、`crateMax`、`flatPad`、`yaw`、`type`。
- 展馆账本派生（`showroomFlatRegion` / `showroomPaint*`）读表，自动跟随；paint 函数里若有表外的字面量坐标，由下面的等价断言兜出来。
- 奖励箱定点（js/modes/showroom.js `showroomLootChest`）是三个散落的字面量——建议入表（`lootChest` 字段），随表平移。
- 账本在家营世界坐标下派生：仿真时 `advBuildWorld` 已按当档平移，表也平移，「屋南紧贴圆石小径两行与家园广场」的相对关系保持。
- 等价断言：展馆账本条目在 320² = 160² 条目逐条 (x, z) 加 o、方块 id 不变。

### 4.13 不变量、测试矩阵与时长

| # | 不变量 | 断言方式 | 尺寸 |
|---|---|---|---|
| I0 | 默认档零变化 | 全部 160² 快照锁（七场景 + W1c-00 扩面）逐字节 | 160² |
| I1 | 恒等钉测 | `PHASE1_CENTER − 64 === ADV_O`；竞技场中心 = 图心 | 四档 |
| I2 | 核区平移等价 (A) | 家园图全量建场，§4.5(e) 的域逐块逐 y | 240²（非对齐偏移）/ 320² 全量；480² 抽样 |
| I3 | 带等价 (B) | T-W1 装具原样 | 四档 × 两锁态 |
| I4 | 门与带对位 | 四向门落在各自带矩形内，且 = `advEdgeGeom` 输出；回程门离边距离不变 | 四档（纯函数，不建场） |
| I5 | 可步行性 | 出生点到各门回家落点的 BFS：脚下实底、头顶两格空气、允许一级台阶；东向另测到触发线那一格 | 320² / 480² |
| I6 | 固定坐标场地 | 中心 = 160² 中心 + o、场地尺寸不变；坦克草海无裸空 | 四档 |
| I7 | 分带可辨 | 近圈 / 远圈的树、草丛、花密度（每面积）之比与槽值一致；屏障脊高 = `rimH`；门洞走廊内屏障为 0 | 320² / 480² |
| I8 | 坐标表 / 账本逐项 + o | 家园核坐标表清单、远征图 POI、维度锚点、镇 op 流前 N 条、NPC 锚、体验馆账本 | 320² |
| I9 | 开关纪律 | 解析表；无参数路径 `WT_SIZE = 160`；boot 冒烟不变 | — |
| I10 | 存档隔离 | 开发档下 `slot` 不注册、不写假 localStorage、`init` 不发假 fetch；默认档行为同旧 | 160² / 320² |

矩阵纪律：160² 全量；240² 只跑 I1 / I2 抽样 / I9（专打非 16 对齐偏移）；320² 跑全部；480² 只跑 I2 抽样、I5、I6。
开发档建场时长按尺寸逐档记进回执，供 T-W2d——参考量级（开发机）：320² 全量建场单跑约 1.9–2.0 s（实测），480² 约 3.8–4 s（实测 / 内插两说，见 spec §5.2）；四平面 18.8 / 42.2 MiB（算术）。
T7 防呆线不动：产线默认尺寸没变，钉测照旧，不为开发档调阈值。

---

## 5. T-W1c 卡序（施工级）

卡序即合入序，每卡合入时 `npm test` 全绿、`lint` 零错。不变量编号 I0–I10 见 §4.13。

| 卡 | 目标 | 触及文件 | 红绿形态 | 依赖 | 原子 / 联动 |
|---|---|---|---|---|---|
| **W1c-00** | 基线锁扩面 | test/size-tiers.test.js（新）· test/helpers/sized-world.js | 绿 → 绿 | T-W1 合入 | — |
| **W1c-01** | 开关 + 存档隔离 + 中心常量 | js/config.js · js/sync.js · test/helpers/sized-world.js | I1 / I9 红 = ReferenceError（新接口，如实标注）；I10 红 = AssertionError | — | **原子** |
| **W1c-02a** | 家园核·地层与高度场 | js/adventure-core.js · js/scene-kit.js | 核区地表等价 AssertionError 红 → 绿 | 01 | 可与 02b 并一个 PR |
| **W1c-02b** | 家园核·结构段与植被 | js/adventure-core.js · js/prefab-kit.js | I2 全量 AssertionError 红 → 绿 | 02a | 同上 |
| **W1c-03** | 分带 + 参数槽 + 地形屏障 | js/adventure-core.js | I7 AssertionError 红 → 绿 | 02b | **原子** |
| **W1c-04** | 东向主路接东门 | js/adventure-core.js | 路面连续 AssertionError 红 → 绿 | 02a；顺序在 03 后 | **依赖东门镇界联动复核** |
| **W1c-05** | 远征三图 | js/adventure-core.js · js/adventure-maps-core.js | 门与 POI AssertionError 红 → 绿 | 02a；清表 | **原子** |
| **W1c-06a** | 下界 + 副本 | js/adventure-dims-core.js | 锚点 AssertionError 红 → 绿 | 02a | — |
| **W1c-06b** | 小镇 | js/adventure-dims-core.js · js/town-map-core.js · js/town-npc-anchor-core.js · js/town-interact-core.js · js/town-ui.js · js/modes/adventure.js | I8 镇段 AssertionError 红 → 绿 | 02a | **原子 · 依赖东门镇界联动复核** |
| **W1c-07** | 建造模式 | js/modes/build.js | 结构锚点 AssertionError 红 → 绿 | 01（不依赖 02） | **原子** |
| **W1c-08a** | 数学岛 + 跳一跳 + 指挥官 | js/math-build-world.js · js/hop-world-core.js · js/math-world.js · js/robot-world.js | I6 AssertionError 红 → 绿 | 01 | — |
| **W1c-08b** | 坦克 | js/modes/tank-range.js | 草海裸空 AssertionError 红 → 绿 | 01 | **原子** |
| **W1c-08c** | 体验馆 | js/showroom-core.js · js/modes/showroom.js | 表与账本 AssertionError 红 → 绿 | 02b | **原子** |
| **W1c-09** | 收口 | test/size-tiers.test.js · GLOSSARY.md · js/config.js（注释）· docs/adr/（新） | 清单式验收 | 全部 | **依赖东门镇界联动复核** |

并行道：01 之后，07 与 08a / 08b 可以和 02a → 02b 同时开工（文件不相交）；02b 之后 03 → 04、05、06a、06b、08c 互不相交，可并行。

**W1c-00 基线锁扩面**（绿 → 绿）

- 新专题测试 test/size-tiers.test.js（尺寸档专题，跨 config / sync / 多个模式；头注释登记「专题文件不对应单一模块」的命名偏差，先例 test/edge-geometry.test.js）。
- 160² 快照：建造两场景（`worldCells` sha256）、坦克 `buildRange()`、体验馆展馆账本条目清单。
- 结构锚点字面夹具：`TANK_RANGE` / `MATH_WORLD` / `SHOWROOM` 的关键字段，跳一跳样例关的路界，指挥官样例盘的 `x0 / z0`，竞技场中心，
  镇 op 流前 N 条与出生意图与回程线，`ADV_NETHER` / `ADV_DEN` 锚点，远征三图的回程门。
- 自证有牙：翻转一格哈希必变。专注训练营无场地，不锁。
- test/helpers/sized-world.js 的建场入口清单按需扩（建造 / 坦克 / 体验馆）。

**W1c-01 开关 + 存档隔离 + 中心常量（原子）**

- js/config.js：`WT_SIZES` / `WT_SIZE`（§4.3）、`NCX / NCZ` 改派生、`PHASE1_CENTER`（§4.7，本卡只加不接，消费者在 07 / 08a / 08b 接）。
- js/sync.js：内存槽、`init` 旁路、`get / set / remove` 分流（§4.4）。
- test/helpers/sized-world.js：尺寸注入换成给上下文 `location.search`（160 不带 `location`，保持无参数路径），删除源串替换。
- 红：I1 / I9 = ReferenceError（`WT_SIZE` / `PHASE1_CENTER` 未定义）——回执如实写「装具炸，非断言红」；I10 = AssertionError
  （开发档下假 localStorage 记录到写入、假 fetch 被调用）。
- 装具迁移后 T-W1 的全矩阵与七场景快照必须原样绿。
- 原子理由见 §4.4。

**W1c-02a 家园核·地层与高度场**

- js/adventure-core.js：`advShift` / `advShiftAll` 与坐标表清单（§4.5(a)）；`advContentRand`；`advHeightAt` 传 `org`；`advBaseTerrain` / `advScatterOres` 的散列内容坐标。
- js/scene-kit.js：`heightAt` 的可选 `opts.org` + 单测两条（不传 = 旧值；传 = 噪声平移、压平圆不动）。
- 红：只跑 `advBaseTerrain()`，核区每个内容坐标的列顶（y 与方块 id）在 320² 上与 160² 不等——AssertionError。
- 七场景 160² 快照不变。

**W1c-02b 家园核·结构段与植被**

- js/adventure-core.js：核区其余坐标散列改 `advContentRand`；树家族传 `org = ADV_O`；`advInCore(x, z)`（纯几何，是否内容核格）；
  `advTreeSpots` 分治——本卡只把非核格排除出全局排序（新区暂无树），密度归 03。
- js/prefab-kit.js：mound 行可选 `v.org` + 单测。
- 红：I2 全量（`advBuildWorld` 后，域 [35, 125) × [27, 125) 逐块逐 y）在 320² 失配——AssertionError；转绿。240² 同断言（非对齐偏移）。
- 结构段里若有游离的坐标字面量，在这张卡里被 I2 逐个兜出来；修法一律是「入表」，不在建场函数里写 `+ o`。

**W1c-03 分带 + 参数槽 + 地形屏障（原子）**

- js/adventure-core.js：`ADV_NEWLAND`、`advNewlandBand`、`advNewlandRim`；`advTreeSpots` 与草丛 / 花的新区分支；`advHeightAt` 加屏障项（§4.6）。
- 红（AssertionError，320²）：新区橡树数与草丛数为 0（02b 之后的事实）→ 转绿且 I7 成立；屏障样本格的高度与环中部相等 → 转绿且脊高 = `rimH`、门洞走廊内为 0。
- 参数槽守门：键集字面夹具；源文本 grep——新区密度数值只许出现在 `ADV_NEWLAND` 一处。
- 160² 快照不变（没有新区，屏障恒 0）。W1-3 回填时只改槽值。

**W1c-04 东向主路接东门**

- js/adventure-core.js：东段行提成具名常量；链接段装载期追加进 `ADV_PATH`（§4.8）。
- 红（AssertionError，320²）：主路两行上 x ∈ [109 + o, `east.rect.x1`) 的每一列至少一格列顶是圆石——修前有断口；转绿。
  160² 回归锚：x ∈ [109, 131] 列顶不是圆石（缺口原样，绿 → 绿）。
- **东门镇界联动复核**：前置证据是 T-W1 验收记录里待验的手玩腿（默认档：东门进小镇、回程落点）。本卡收尾在 320² 手玩一遍：
  沿主路走到东触发线 → 进镇落点 → 越回程线回家。

**W1c-05 远征三图（原子）**

- js/adventure-core.js：`ADV_EDGE_BASE.expedition` 一节 + `advEdgeGeom` 输出 `expeditionGates`；回归锚夹具补三扇回程门。
- js/adventure-maps-core.js：三图 `gate` 改派生；内容表平移；`heightAt` 传 `org`；散列改 `advContentRand`；mound 传 `v.org`；沼泽树传 `org`；斜坡形屏障。
- 红（AssertionError，320²）：`ADV_DESERT.temple.cx === 64 + o`、`ADV_SNOW.gate.pz === D − 5`、`ADV_SWAMP.gate.px === W − 6`、`ADV_DESERT.gate.px === 58 + o`；
  POI 采样格列顶与 160² 等价。160² 回归锚：三扇门逐值 (58, 3) / (58, 155) / (154, 70)。
- 原子理由：权威表新节、派生、三图接线拆开落，中间态是「表里有门、图不读」的死字段。

**W1c-06a 下界 + 副本**

- js/adventure-dims-core.js：`ADV_NETHER` / `ADV_DEN` 锚点平移（嵌套结构逐字段显式）；散列改 `advContentRand`。
- 红（AssertionError，320²）：下界回程门框在 (24 + o, 24 + o) 处有门体块、在 (24, 24) 处没有；副本房间中心 + o；`ADV_DIMS` 两行的 spawn + o。

**W1c-06b 小镇（原子）**

- 五个缝见 §4.9。触及：js/adventure-dims-core.js · js/town-map-core.js · js/town-npc-anchor-core.js · js/town-interact-core.js · js/town-ui.js · js/modes/adventure.js。
- 红（AssertionError，320²）：捕获 `townConsumeOp` 入参，前 N 条 op = 160² 的 op 逐字段 (x, z) 加 o；出生意图 + o；
  `townProtectedAt(x + o, y, z + o)` 在采样网格上等于 160² 的 `townProtectedAt(x, y, z)`；NPC 站位 + o；`ADV_TOWN_RETURN_Z === 132 + o`。
- 原子理由：漏掉任一缝的症状是 NPC 站在旧坐标、保护判据不认镇域件、或回程线错位——三者都是静默的。
- **东门镇界联动复核**：同 W1c-04，本卡负责「进镇落点 + 越回程线回家」两腿。
- 装置陷阱：test/town-map-core.test.js 的装具不装 adventure-core.js，`townProtectedAt` 里的 `ADV_O` 必须用 `typeof` 守卫。

**W1c-07 建造模式（原子）**

- js/modes/build.js：垫片 `bFill` / `bPut`、原语改名、偏移设置、野树哈希与保护矩形走内容坐标、出生点平移、replay 前复位（§4.11）。
- 红（AssertionError，320²）：两场景的结构锚点采样格（门洞、屋顶尖、楼梯口、烟囱顶）`世界_S(x + o, z + o) === 世界_160(x, z)`；场景出生点 + o；
  保护区外的野树树干集合 = 160² 的野树平移。
- 原子理由：改名、设偏移、replay 前复位三者缺一，症状分别是「全场景落在旧位置」「全场景平移但重放错位」。

**W1c-08a 数学岛 + 跳一跳 + 指挥官**

- js/math-build-world.js（`MATH_WORLD` 表、8 处原点表达式与 2 处出生点）· js/hop-world-core.js（`hopPathPlan(p, org)`）· js/math-world.js（传 `org`）· js/robot-world.js（原点、观景台、出生）。
- 红（AssertionError，320²）：`MATH_WORLD.x1 === 48 + o`、`.x2 − .x1 === 31`；指挥官 `x0 + floor(w / 2) === 64 + o`；给定 `org` 的跳一跳路界整体平移。
  160²：js/hop-world-core.js 的既有单测不动（`org` 缺省零偏移）。

**W1c-08b 坦克（原子）**

- js/modes/tank-range.js：`TANK_RANGE` 由 `PHASE1_CENTER` 派生；`buildRange` 走垫片帧；草海非默认档满铺。
- 红（AssertionError，320²）：`groundY` 层全图空气格数修前为 86,016（320² − 128²，算术）→ 转绿为 0；`x1 − x0 === 96`（尺寸不变）；场地中心 + o。
- 160² 快照不变（东 / 南各 32 格缺口原样）。
- 原子理由见 §4.7。

**W1c-08c 体验馆（原子）**

- js/showroom-core.js（`SHOWROOM` 平移、paint 函数跟随、奖励箱定点入表）· js/modes/showroom.js（`showroomLootChest` 读表）。
- 红（AssertionError，320²）：`SHOWROOM.spawn.x === 64.5 + o`；展馆账本条目逐条 (x, z) 加 o、id 不变；奖励箱三格 + o。
- 依赖 02b：账本是在家营世界上仿真派生的，家营先平移。

**W1c-09 收口**

- 对位断言 I4 / I5 在 320² / 480² 全绿；I0–I10 全矩阵留痕。
- GLOSSARY 增「扩容倍数 M」「外扩·居中」「分带」三词条，一览计数 53 → 56（守门）。
- js/config.js 尺寸旋钮注释改写（开关用法 + 默认档零变化）；模块横幅接口清单补 §6 的新名字；`module.exports` 手工清单同步。
- 开关纪律走查：无参数路径 boot 冒烟不变；`?wtSize` 不出现在任何儿童可见入口；体验馆还原目标钉测（非默认档 `showroomDevRestore` 后槽仍是内存槽）。
- 开发档建场时长按尺寸逐档记进回执（口径：开发机 Node，单跑），供 T-W2d。
- ADR X2 落笔（§7）。T-W1 手玩腿的补验结论在此确认归档。

---

## 6. 契约名冻结

**T-W1 已落地的名字以实现为准**（与 v1 冻结表的差异列在表后）：

| 名字 | 落位 | 含义 |
|---|---|---|
| `advContentOffset(W, D)` | js/adventure-core.js | 内容偏移唯一出入口 |
| `ADV_O` | js/adventure-core.js | 装载期 `{x, z}` |
| `ADV_EDGE_BASE` | js/adventure-core.js | 160 基准权威表（清表后只留消费字段；T-W1c 加 `expedition` 一节） |
| `advEdgeGeom(W, D, base?)` | js/adventure-core.js | 纯函数 |
| `ADV_EDGE_GEOM` | js/adventure-core.js | 装载期几何对象（含 `homeGates`；T-W1c 加 `expeditionGates`） |
| `advEdgeFrame(dir, g?)` | js/adventure-core.js | 带帧；对象含 `org`（按向派生的散列原点）与 `surfaceId` |
| `advEdgeCornerFrame(g?)` | js/adventure-core.js | 角区帧包 `{offX, offZ}` |
| `advEdgeProtectedDir(x, y, z, g?)` | js/adventure-core.js | 不可挖判据的方向词版；`advEdgeProtectedAt` 的底座 |

与 v1 冻结表的差异：六个原名逐一相同，无改名；`advEdgeCornerFrame` 与 `advEdgeProtectedDir` 是 as-built 新增（后者 v1 在票面外发现里提议过）；
帧对象比 v1 草图多 `org` / `surfaceId`；表字段按 §2.3 清表。

**T-W1c 自引入的名字（本版定稿）**：

| 名字 | 落位 | 含义 |
|---|---|---|
| `WT_SIZES` / `WT_SIZE` | js/config.js | 白名单 / 当前档 |
| `wtSize` | URL 参数 | 开发专属入口 |
| `PHASE1_CENTER` | js/config.js | 一期 128 区中心的落位 ≡ 64 + o |
| `ADV_NEWLAND` | js/adventure-core.js | 分带参数槽（集中一处、带默认值） |
| `advShift(obj, xFields, zFields)` / `advShiftAll(list, …)` | js/adventure-core.js | 逐字段显式的装载期平移 |
| `advContentRand(x, z, salt)` | js/adventure-core.js | 冒险系内容坐标散列 |
| `advInCore(x, z)` | js/adventure-core.js | 是否内容核格（纯几何） |
| `advNewlandBand(x, z)` / `advNewlandRim(x, z)` | js/adventure-core.js | 近圈 / 远圈判据；地形屏障高度 |
| `townAnchor(id)` | js/adventure-dims-core.js | 镇运行期锚点的世界坐标唯一出入口 |
| `SceneKit.heightAt` 的 `opts.org` | js/scene-kit.js | 高度场噪声原点 |
| `PrefabKit.place` 的 `v.org` | js/prefab-kit.js | mound 掷点的内容原点 |
| `hopPathPlan(p, org)` | js/hop-world-core.js | 跳一跳路界的可选原点 |
| `mkSizedWorld({size})` | test/helpers/sized-world.js | 签名不变；尺寸注入改走 `location.search` |
| test/size-tiers.test.js | test/ | 尺寸档专题测试（I0–I10 的家） |

160² 门表基准（只许出现在权威表与回归锚夹具）：北 (58, 23) · 南 (54, 128) · 西 (31, 70) · 东 (156.5, 72.5)。

---

## 7. ADR

落笔归属与编号按 conventions §1.11 与 spec §4.6（需求线落笔、派令方把关；编号落笔时目录实查，不复用、不撞号）。

| # | 拟名 | 状态 | 决策 | 为什么够格（不可逆性） |
|---|---|---|---|---|
| X1 | 内容偏移 o 的单一权威与消费纪律 | **已落笔**：docs/adr/0023-content-offset-single-authority.md（T-W1 W1-08 入册，决策原文照录本行） | o 只由 `advContentOffset` 定义、不落盘；离边距离恒定、沿边位置 = 内容坐标 + o；沿边周期与散列函数的自变量是内容坐标 | T-W3 迁移一旦按此规则发布，改规则会让已迁移的档二次错位；T-W2b / T-W2c 的 demo 锚点也建在它上面 |
| X2 | 外扩·居中走内容坐标系 | 待落笔：T-W1c 合入前；现存最大号 0023，实查后取下一号 | 所有场景以内容坐标书写，平移只发生在书写面的缝上（表装载期派生 / 执行器帧 / 垫片帧 / 散列原点 / 中心常量）；引擎层保持纯世界坐标；带与角不随核平移 | 这是此后每个新场景、新模式的书写规则；两边都积累了内容之后再换坐标系，成本是全量重写 |

ADR 0023 的交叉指针指回本文「§7 X1 表行」与「§2 / §9」——这三处的节号与 X1 行不要动。

**明示不立**：边缘几何权威本体（可逆，spec §4.6 已裁）· 开关参数契约（开发专属，可改名）· 分带参数槽（可迁移）· `PHASE1_CENTER` 恒等式（有钉测，可逆）。

---

## 8. 退回项

**已关闭**（裁定或施工已覆盖，留作对账）：

| # | 事项 | 关闭方式 |
|---|---|---|
| ① | T-W1 票面「五处」的覆盖缺口 | 判据 7 处、mode 层话术分向、带内建场件全部随票收口（§3）；量级按「中」施工 |
| ② | 小镇 / 下界 / 副本「同上」的读法 | 经理自裁、需求线追认：随核平移，镇回程线 132 作内件 |
| ③ | 分带参数默认值的归属 | 裁定：T-W1c 用工程线临时样例，W1-3 定稿后回填不判需求变更 |
| ④ | 东向主路的旧断口 | 票面代贴：默认档逐值不变、非默认档完整接东门 |
| ⑤ | 坦克草海 `127` 字面量 | 票面代贴：非默认档随尺寸铺满，不另立缺陷票 |
| ⑥ | 固定坐标模式 / 建造取 o 的通道 | 经理裁定：恒等式取位 + 恒等钉测。**勘误见下** |
| ⑦ | GLOSSARY「传送门阵」词条 | `tw1` 评审修复 `078881b` 已改派生口径 |
| — | 票面外发现 `advMineHardText` | W1-02 随票收口 |

**勘误（请追认）**：⑥ 的恒等式右边是「图心 − 16」，不是「图心」（§4.7）。做法与钉测不变，只是钉测断言的期望值要改。
spec §2.2.5 走查清单写的「指挥官：心 = 64 + o」本来就对，不受影响。

**新退回**：

| # | 事项 | 现状 | 建议 |
|---|---|---|---|
| ⑧ | **旧带足印在非默认档的归属** | spec §2.2.2 把新区定义为「内容核与新边缘带之间的环形带（四向宽度 = o − 该向带深）」，只覆盖内容窗之外。160² 四条带的足印平移后位于内容窗内缘，既不是平移过来的内容、也不是新带。工程读法：并入新区，整段落近圈（§4.6）。连带后果：跨在旧带上的核 POI（黑巢 (26, 72)、花田、南池、松林）平移后离开主题带——160² 上「黑巢从沼泽里长出来」这层观感关系在非默认档不成立 | 需求线确认读法并在 spec §2.2.2 补一句；观感后果转 W1-3（样例观感）与 U3 |
| ⑨ | **分带最小生成的场景覆盖面** | 票面要求「新区近圈 / 远圈两档密度可辨」，没写哪些场景。本设计：家园图必做（demo ② 的呈现场）；远征三图本票只做内容坐标化 + 屏障，密度分带用同一个参数槽、T-W4 接全；下界 / 副本 / 小镇 / 建造 / 固定坐标场地不做 | 需求线确认「家园图一处可辨」满足本票验收 |

---

## 9. 给 T-W3 的约束（只识别，不设计）

- 档内新增的尺寸档是真源，o 是派生量、不落盘；迁移不得把 o 写进档。
- **T-W1c 的平移规则就是迁移规则**（v2）：存档坐标 = 内容坐标 + o，所以从 160² 档迁到边长 S 的档 = 全部坐标键加 `advContentOffset(S, S)`；
  y 不变（`WORLD_H` 不动）；七个冒险场景共用同一个 o。带坐标的存档键起点清单（T-W3 实查补全）：`edits`（"x,y,z" 键）· `pos` · `furnaces` · `campfires` ·
  `oreRegen`（`'<场景>:x,y,z'`）· `golems` · `denMobs` · `denPos` · 建造的 `edits` 分桶。
- **索引型键**（`livestock.dead`、`pumpkinRegen` 等）依赖一条不变量：初始清单在任意尺寸下与 160² **同序同值**。这直接约束 T-W1c 的新区生成——
  新区不新增牲畜与南瓜点（本设计满足：群位表固定在围栏内，南瓜点固定在农田旁）。
- **replay 越界必须显式拒绝，不得静默重放**：`setBlockRaw` 无界检查，越界键会落到别的列或别的层（§1.3）。迁移后的重放入口要带界检查，界外键计数并留痕，不丢档。
- `_v` 升版须幂等；迁移失败不丢档（spec §4.8-7）。
- **开发档的内存档验证不了迁移**，而且开发档的 edits 与真实档的坐标不相容——所以 W1c-01 的存档隔离是硬要求，不是便利设施（§4.4）。
- T-W2d 的 demo 量测在内存档上做，同样验证不了迁移。

---

## 10. 派主时必写的陷阱

**引用与文档**

- 新增引用一律「锚名 + 文件」，不写裸行号（解票须知第 6 条）。**本文的节号已被入库的测试、注释与 ADR 0023 按名引用**——再修订时保持 §0–§10 的节号与主题映射，只换内容。
- v1 里的行号基于 main @ `080b9d6`，已经双重漂移（main 到了 `7d73d9a`；T-W1 又改了三个 JS 文件）。本文全文换成了锚名。
- as-built 的同源 grep 测试把允许面引作「蓝本 §2.7」，实指 §2.8 测试策略表的同源 grep 行与 §3 的 W1-07。T-W7 做引用收口时顺手改。

**只读取证**

- 读别人的施工 worktree：git 一律加 `--no-optional-locks`，只用 `log` / `show` / `diff` 类命令——`status` / `diff` 可能刷新索引的 stat 缓存写盘。
- **架构线不要在施工 worktree 里建代码图谱**：会往施工目录写 `.code-review-graph/`。直接读源码与 grep。施工线相反——纪律三件第 ② 条要求开工先全量建。
- test/helpers/sized-world.js 可以跨树 `require`：`ROOT` 按 `__dirname` 解析，从哪个路径 require 就指向哪棵树的源码。
- vm 里的顶层函数声明可以赋值（`advHeightAt`、各带 Dress、`advEdgeCorners` 等，探针与静默对照用）；`const` 对象的字段可变（`ADV_MEADOW` 预演平移用）。
- 探针写成临时文件再跑，不内联；首版探针的期望值算错过（附录 A.2）。本版的角区探针第二版也有两处自己的 bug（大图侧差集键没做逆映射；合成夹具给四个角都套了 SE 的偏移），
  读数与第一版矛盾才查出来——**探针结论要两个独立版本对上才采信**。

**装载与依赖**

- `require` 缓存：adventure-core.js 一个 Node 进程只能实例化一个尺寸。多尺寸断言按源码 vm 装载。
- vm 域摊平门面（conventions §7.1-1）：vm 内对象与宿主 `deepStrictEqual` 必假红，先 JSON 往返或逐字段比。
- `module.exports` 是手工清单：新符号要加进去；漏加的症状是某个装具 ReferenceError——修装具，不加回退表。
- 门表是装载期派生：先装载 adventure-maps-core.js 的装具必须已挂 `ADV_EDGE_GEOM`。
- js/config.js 读 `location.search` 必须 `typeof location !== 'undefined'` 守卫 + try / catch（test/boot.test.js 的 vm 上下文没有 `location`）。
- 装载序决定落位：config.js 排第 2；固定坐标模式与建造的文件排在 adventure-core.js **之前**（装载期读不到 `ADV_O`）；
  adventure-maps-core.js、town-map-core.js、adventure-dims-core.js、town-npc-anchor-core.js、showroom-core.js 排在**之后**（可以装载期派生）。
- TOWN_MAP 所在文件自述零运行时依赖，别为平移给它引入 adventure-core 的硬依赖；要读 `ADV_O` 的地方用 `typeof` 守卫（test/town-map-core.test.js 的装具不装 adventure-core）。
- 装载期追加的派生行（`ADV_PATH` 的东向链接段）必须写在 `ADV_EDGE_GEOM` 求值之后。

**带帧与角区**

- 树家族的 `org` 在带内传帧的 `fs.org`（按向派生），**不要传 `ADV_O`**——南带会差 `o.z` 行，160² 不显形、240² 起必红。核区传 `ADV_O` 才对。
- `advBuildEdgeBands` 必须保持可赋值的顶层函数声明（T7 钉测在 vm 里覆盖它）；帧每次建场建一次，不进逐格循环。
- `Math.min(9, floor(x/16))` 这类 160 基准夹紧靠跨尺寸等价测试暴露，不靠读代码——240² 必须进矩阵。
- 负索引一律 `Math.floor`；`a % 3 === 0` 对负数成立，不必特判，但别改成位运算。建场与判据的沿边周期必须同相位。
- `SceneKit.fill` 没有越界守卫，树家族的守卫在 `skInWorld`——帧算错不会报错，靠越界写哨兵兜。
- **角区没有跨尺寸的精确 oracle**（真实带内容下四象限都不相等，相等的档位是巧合——§2.8 探针表）。角函数自身的精确口径用合成纯角夹具。
  分析角差异必须用「带 only 对带 + 角」的两阶段差集隔离角自体写入；东栅栏柱位 `a % 3` 是内容相位，会随 (o mod 3) 变，别和角自体差异混在一起。
- 带等价的排除集（北排除西带足印列等）如实反映「带读带」的交叠，不是测试妥协。

**T-W1c**

- **「取前 N」必须按候选域分治**，别指望散列换内容坐标能保住核区的树（§4.5(d)）。
- `SceneKit.heightAt` 的 `amp` 回调拿到的下标是**内容**控制格；回调用它算世界坐标时要加 `org`。压平圆是世界坐标表，噪声是内容坐标，两者在同一个函数里分开喂。
- 固定坐标场地的恒等式是 `64 + o ≡ 图心 − 16`，**不是图心**；竞技场才是图心。
- `SyncDB.init` 会把服务端镜像的每一个键写进 localStorage。开发档只换 `slot` 的 storage 不够，必须旁路 `init` 并让 `get / set / remove` 也走内存。
- 坦克草海满铺必须与原点平移同一提交；体验馆表、paint、奖励箱同一提交；镇的五个缝同一提交；建造的「改名 + 设偏移 + replay 前复位」同一提交。
- 清表先于「远征图回程门入权威表」；别在带非消费字段的表上继续加节。
- 新区生成不得写进带矩形与角矩形（先用 `ADV_EDGE_GEOM` 排除），不得写进核区；花田豁免圈、黑巢 r9 圈在非默认档离开新带、守卫空转，是预期。
- 核区平移等价 (A) 的域是 [35, 125) × [27, 125)（内容坐标，向内收 3 格）；四角矩形在任何等价断言里都排除。
- 索引型存档键要求初始清单同序同值：新区不新增牲畜 / 南瓜点。
- 性能 / 内存数字必带口径：开发机 vs iPad 5、实测 vs 内插 / 算术、MiB vs MB。iPad 5 零实测。
- 引用审计只引归位路径 docs/world-tuning-deepening-audit.md，不引会话私有目录下的原路径。审计附录 A 的探针手法（源串替换 `NCX`）在 W1c-01 之后失效——审计件是只读快照，不改；新探针一律走 `location.search`。

**测试纪律**

- 零变化锁没有红，是绿 → 绿；用「翻转一格哈希必变」自证有牙，不要为了凑红去改被测行为。
- 新接口的红因是 TypeError / ReferenceError，回执里如实写「装具炸，非断言红」（conventions §7.4）；行为修复的各行必须是 AssertionError。
- 自检脚本必须打印匹配计数。
- 越界写哨兵是**记账不拦截**（保留回卷语义）：测试必须显式断言 `oob()` 为空。T-W1 的 320² 带等价 / 角区测试本身不查 `oob()`，那一档的零越界结论由 B1 / B2 的全图建场断言承担
  （tw1-acceptance.md §3）——T-W1c 在 320² 建场的每条测试都要自己断言 `oob()`。
- 带等价要把高度场桩平、把 POI 引用预演平移，否则比的是高度场与内容表，不是带逻辑。
- T7 复核协议：`T7_PERF=1`、同机同日对照、先复核基线再判回归、不硬调阈值。读数有 ±0.05 量级的轮间漂移（§1.4），单轮不作结论。
  独立 context 里覆盖 `advBuildEdgeBands` 后不可复用同一个 context 跑第二轮。
- 红线速记（经理驾驶断点 §6）：T14 三钉 T-W5 前不动；T-W3~T-W6 不预实施；设计异议退回需求线。

---

## 附录 A · 探针方法与读数

全部脚本在仓外 `C:\Users\user\AppData\Local\Temp\opencode\`，只读仓库，未落任何仓内文件。

**A.1 字面量计数**（`wt-arch-count.js`）。去注释 → 正则取数值 token → 剔除 ≥1000 → 「行」= 含至少一个 token 的代码行。输出见 §1.2（基线 main @ `080b9d6`）。
T-W1c 相关文件的整文件读数（token / 行，上界口径）：build.js 834 / 191 · town-map-core.js 1224 / 288 · town-npc-anchor-core.js 150 / 35 · adventure-dims-core.js 660 / 179 ·
adventure-maps-core.js 311 / 146 · showroom-core.js 231 / 85 · tank-range.js 255 / 89 · math-build-world.js 243 / 145 · math-world.js 200 / 95 · robot-world.js 110 / 71 · hop-world-core.js 74 / 40。

**A.2 越界回卷**（`wt-arch-probe-replay-oob.js`，8×8×8 世界装载 voxel.js 与 world-journal-core.js，走真实 `replay` 与生产适配器）：`MATCH 15/15`。
首版探针的期望值算错过一次（把 x = −1 的落点猜成 (W−1, y, z)），实跑纠正为 (W−1, y, z−1)——§1.3 的表以实跑为准。

**A.3 T7 协议复测**（`wt-arch-probe-t7.js`，装载清单与采样口径同 test/adventure-core.test.js 的 T7 性能钉测，额外打印实值）：读数见 §1.4。每轮用独立进程。

**A.4 调用面计数**（`git grep -c`）：v1 的读数是 T-W1 之前的；T-W1 合入后带内散列改走 `fs.rand`，`SceneKit.rand(` 在 adventure-core.js 降到 41 处。现行读数见 §1.6(b)。

**A.5 160² 基准值核对**（`wt-arch-probe-b160.js`，装载清单同 A.3，建家园图后直读）：`MATCH 9/9`——B1 / B2 / B3 / B4 / B5 / B6 / B9 / B10 的 160² 值与 §2.8 表一致；
东向主路沿线的列顶块分布（x 109..131 两行 46 格：35 格草皮顶、11 格被路边树冠覆盖）也由这条探针打印。

**A.6 角区独立探针**（`wt-arch-probe-corner-se.js` v3 + `wt-arch-probe-corner-e2.js`；基线 `tw1` @ `078881b`；`cc71b79` 只改注释，读数不变）。
只 `require` 施工树的 test/helpers/sized-world.js 读源码建 vm 世界，对施工目录零写入。口径：纯带建场（高度场桩平 + POI 预演平移），与 as-built `cornerDeltaPair` 同装具。

- A 段（真实带内容）：同尺寸各建「带 only」与「带 + 角」两个世界，差集 = 角自体写入；大图侧按 `(offX, offZ)` 逆映射回 160 基准局部坐标后与 160² 比。读数见 §2.8 探针表。
- B 段（SE 差异格两侧输入并排）：320² 的两格 (154, r132) / (152, r135)，160² 对应位的带 only 列是 `[[25, 草丛], [24, 沙], …]`，320² 对应位（内容 a = 234 / 232）是 `[[24, 沙], …]`。
- C 段（合成纯角夹具）：不建边缘带，角矩形内平地 + 指定表面（NW 水、NE 雪、SW / SE 沙；SE 另置栅栏线三处水格与上方桩以触发栈桩分支），单跑各角函数，差集按局部坐标跨尺寸比。四角逐格精确相等。
- D 段（假想相位 bug）：在 C 段夹具上把 `SceneKit.rand` 包一层，盐 8501 / 8506 的第一实参加 `offX`（等价于角散列吃世界 x）。
- E 段（带平移协变对照，`e2`）：SE 楔足印 14 × 11 = 154 个内容坐标的带 only 列，160² 的 (a, r) 对大图的 (a + o, r + 2o)：240² 与 320² 都是 143 列相同，11 列不同且全在 a = 157，东带足印之外 0 差异。

## 附录 B · 符号索引（代替 v1 的行号锚点）

| 文件 | 锚名 |
|---|---|
| js/adventure-core.js | `ADV_GROUND` · `ADV_HUT` / `ADV_SPAWN` / `ADV_LAKE` / `ADV_PITS` / `ADV_CAVE` / `ADV_NESTS` / `ADV_DEN_NEST_DOOR`（家园核常量表）· `ADV_GATE_PLAZA` / `ADV_FARM` / `ADV_PEN` / `ADV_PATH` · `ADV_PINE` / `ADV_TOWER` / `ADV_STONES` / `ADV_MEADOW` / `ADV_POND` · `ADV_RING` / `ADV_HUT_C` / `ADV_FLATS` / `advHeightAt` · `advBaseTerrain` · `advTreeBlocked` / `advTreeSpots` / `advPlantTrees` · `advScatterTufts` / `advScatterFlowers` · `advBuildPath` · `advBuildPineGrove` / `advBuildMeadow` · `advContentOffset` / `ADV_O` · `ADV_EDGE_BASE` / `advEdgeGeom` / `ADV_EDGE_GEOM` · `ADV_TOWN_GATE_OPEN_Z` / `ADV_TOWN_WALL_ZONE` · `advEdgeTransitDirAt` / `advEdgeHintAt` · `advEdgeFrame` · `ADV_EDGE_KEEP` / `advEdgeKeep` · `advEdgeNorth…` / `advEdgeSouth…` / `advEdgeWest…` / `advEdgeEast…`（四带函数族）· `advEdgeCornerNW` / `NE` / `SW` / `SE` / `Sweep` / `advEdgeCornerFrame` / `advEdgeCorners` · `advBuildEdgeBands` / `advBuildWorld` · `advEdgeProtectedDir` / `advEdgeProtectedAt` / `advEdgeProtectedZone` / `advEdgeThemeAt` · `module.exports` |
| js/adventure-maps-core.js | `ADV_DESERT` / `ADV_SNOW` / `ADV_SWAMP` · `advMapNest` · `advDesertBuild` / `advSnowBuild` / `advSwampBuild` 与各自的 Flats / Terrain · `ADV_GATE_FACE` · `advMapArriveAt` / `advHomeArriveGate` · `ADV_HOME_EDGE_GATES` |
| js/adventure-dims-core.js | `ADV_NETHER` / `advNetherBuild` · `ADV_DEN` / `advDenBuild` / `advDenRoomCenter` / `advDenMineRoom` · `ADV_TOWN` / `townSpawnIntent` / `townConsumeOp` / `townBuild` · `ADV_DIMS` |
| js/town-map-core.js · js/town-assembly-core.js · js/town-npc-anchor-core.js | `TOWN_MAP`（core / plaza / beyond / zones / anchors / prefab / roads / ground / backdrop / scatter 十段）· `townBuildSteps` / `townProtectedAt` · `townAssemblyOps` · `TOWN_NPC_ANCHORS` |
| js/modes/adventure.js | `ADV`（表引用拷贝）· `advStoreDefault` · `ADV_TOWN_RETURN_Z` · `advMineHardText` · journal replay 适配器 |
| js/scene-kit.js · js/prefab-kit.js | `skTrunkH` / `skInWorld` · `SceneKit.fill` / `tree` / `pine` / `pineSnowy` / `scrub` / `rand` / `heightAt` · `PrefabKit.place`（mound 行） |
| js/voxel.js · js/world-journal-core.js · js/world.js | 四平面（`worldCells` / `lightSky` / `lightBlock` / `fluidLv`）· `getBlock` / `setBlockRaw` / `setFluidLv` · `replay` · `loadScene` / `clearWorld` |
| js/config.js · js/sync.js · js/save-slot.js | `CHUNK` / `NCX` / `NCZ` / `WORLD_W` / `WORLD_D` / `WORLD_H` · `IS_TOUCH` / `DEV`（防御读法先例）· `SyncDB`（`init` / `get` / `set` / `remove` / `slot` / `push` / `ready`）· `registerSyncKeys` · `mkSaveSlot` |
| 固定坐标场地 | js/modes/tank-range.js `TANK_RANGE` / `buildRange` · js/math-build-world.js `MATH_WORLD` · js/robot-world.js `build` · js/hop-world-core.js `hopPathPlan` ← js/math-world.js · js/showroom-core.js `SHOWROOM` / `mkShowroomStore` / `showroomWorldEdits` · js/modes/showroom.js `showroomDevInstall` / `showroomDevRestore` / `showroomLootChest` · js/arena-core.js（`cx: WORLD_W/2`） |
| js/modes/build.js · js/mode-registry.js | `buildGrassField` · `buildHouseScene` / `buildBasementScene` · `BUILD_SCENES` / `buildSpawnAt` · `buildSlot` / `buildJournal` / `buildLoadScene` / `buildResetScene` |
| 测试 | test/helpers/sized-world.js `mkSizedWorld` · test/adventure-core.test.js（装具段、W1-00 快照锁、W1-01 段、T7 性能钉测、T8 与 T-SEAM 钉测）· test/edge-geometry.test.js（B1–B11、带等价、`bandPair` / `cornerDeltaPair`、W1-07 全矩阵 / 同源变异 / 同源 grep）· test/scene-kit.test.js · test/showroom-mode.test.js · test/town-map-core.test.js · test/hop-world-core.test.js · test/boot.test.js |
| GLOSSARY.md · docs/adr/ | 「边缘几何权威」·「边缘传送」·「触发线」·「传送门阵」· 一览计数 · docs/adr/0023-content-offset-single-authority.md |
