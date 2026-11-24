# T-W1 / T-W1c 架构设计：边缘几何权威 · 内容偏移 o · 外扩·居中

> 状态：设计产出，待 engineer-manager 核。基线 main @ `080b9d6`（2026-11-24 实读）。本会话只读——未改任何已跟踪文件；
> 探针脚本在仓外临时目录，方法与读数见附录 A。
> 粒度：**T-W1 = 施工级**（可直接拆红绿）；**T-W1c = 路线级**（按经理驾驶断点 §3-5，T-W1 合入后追令细化，再出施工级）。
> 上游（只读）：docs/world-tuning-tickets.md（T-W1 :193-266、T-W1c :330-386、解票须知 :22-52、守门口径 :54-70）·
> docs/world-tuning-spec.md（§2.2.2 / §2.2.3 / §2.2.5 / §4.4 / §4.7 / §4.8 / §5.1 / §9.4）·
> docs/world-tuning-deepening-audit.md（§1.2 探针表 :57-67、§A :134-150、附录 A）。
> 口径：全文性能数字均为**开发机**（Intel Core Ultra 7 265K / Node v24.13.0 / Windows，2026-11-24）实测；**iPad 5 零实测**。

---

## 0. 一页结论

### 0.1 给经理

1. **T-W1 量级是「中」，不是「小」**。审计 §A 把候选 A 的代价写作「小–中」，提议只列了带矩形 / 触发线 / 引导区 / 门表 / 保护判据；
   实读源码后，判据类副本 7 处（审计列 5 处），另有 mode 层话术分向 1 处；且票面要求 6「东带各件」与 tracer-bullet
   「四向边缘带与门同进同退」要求**带内建场件一并跟随**——带建场段（含三个共享缝）44 个含数值 token 的声明、817 个数值 token（§1.2）。
   落在审计区间的大端。
2. **机制**：一张 160 基准权威表 `ADV_EDGE_BASE`（每向只记「离边距离」与「沿边内容坐标」两类数）＋纯函数
   `advEdgeGeom(W, D, base)` → 世界坐标＋装载期常量 `ADV_EDGE_GEOM`；判据函数加缺省参数 `g = ADV_EDGE_GEOM`；
   带建场件不改字面量，改走**带帧**（局部坐标系 → 世界坐标的换算只发生在世界 I/O 边界）。o 由
   `advContentOffset(W, D)` 单点定义，装载期 `ADV_O`，不进存档。
3. **BUG-1** 由机制机械达成：判据行 10 条（W1-02）＋地表行 2 条（南 W1-03 / 东 W1-04），全部 AssertionError 先红后绿。
4. **T-W1c 路线 = 混合**，对票面「两条路线」的回答是「都不单独成立」：按内容形状分四类手法（§4.2）；
   `loadScene` 链（js/world.js:605-611）与 mode-registry.js **零改动**，注入点全部落在建场函数一侧。
5. **需经理处理**：ADR 建议 2 件（§7）；退回需求线 7 件（§8）；票面外发现 1 件建议随票（§8 末）。

### 0.2 取舍一览

| # | 取舍 | 一句话理由 |
|---|---|---|
| 1 | 边缘几何权威放 adventure-core.js 边缘段，不另立文件 | 票面指定 AdventureCore 内；边缘段 40 余函数互相调用，拆文件是纯搬迁 |
| 2 | 权威表 = 160 基准的「离边距离 × 沿边内容坐标」 | 两类数的锚不同：离边距离恒定，沿边坐标随内容平移 o（spec §2.2.3 重锚规则） |
| 3 | 判据函数保留世界坐标签名，加缺省参数 `g` | mode 层两个调用点（adventure.js:3202 / :3207）零改动；缺省参数让变异测试能注入改过的表 |
| 4 | 带建场件走带帧、字面量不动 | 817 个 token 逐个改写是算术错误面；帧只在 I/O 边界换算，160² 恒等 |
| 5 | 沿边周期 / 窗口 / 散列函数的自变量一律内容坐标 | 建场与保护判据同相位（东栅栏 `z % 3`）；带内沿边 [0,160) 与 160² 可证逐块相等 |
| 6 | 唯贴边件按离边距离（北山脊东端收势、NE 融雪楔） | 它们存在的原因是让位栅栏，栅栏贴新边它们就得跟着 |
| 7 | 门表 `ADV_HOME_EDGE_GATES` 改派生，不留 160 基准回退字面量表 | 回退表就是门数据的第二份副本，同源验收 grep 不过 |
| 8 | SceneKit 树家族加可选尾参 `org`（散列原点） | 杉 / 树 / 矮丛干高按坐标散列；不传时零偏移，既有调用点零改动 |
| 9 | T-W1c：表驱动内容装载期派生 / 过程式建场入口注入内容帧 / 散列与高度场走内容坐标 / 固定坐标场地注入原点 | 四类内容形状不同，一种手法硬套要么「+o 满天飞」要么「帧包不住核」 |
| 10 | T-W1c：否决引擎层平移帧 | getBlock 是最热路径；带在 `advBuildWorld` 内建；replay 的世界坐标不得被平移；越界回卷；引擎不得知道玩法布局 |
| 11 | T-W1c：非默认档存档隔离落在 `SyncDB.slot` 的 storage 注入点 | 一个缝隔离全部槽（冒险 3 槽＋建造＋背包＋篝火），模式文件零改动；体验馆还原目标陷阱随之消解 |
| 12 | 尺寸档开关读 URL 参数 `wtSize`，白名单，重载生效 | 四平面装载期一次分配；无参数路径零变化 |

---

## 1. 现状证据（全部本会话实读 / 实跑）

### 1.1 「边缘在哪」的副本清单

| # | 位置 | 现状写法 | 只拧大尺寸时的表现 | 归宿 |
|---|---|---|---|---|
| 1 | 带矩形·北 `advEdgeNorth` :1174 | `advEdgeRewrite(0, WORLD_W-1, 0, 23, …)` | 跟（原点侧小数值） | 帧 |
| 2 | 带矩形·南 `advEdgeSouth` :1336 | `(0, WORLD_W-1, 128, 159, …)` | **滞留** | 帧 |
| 3 | 带矩形·西 `advEdgeWest` :1448 | `(0, 31, 0, WORLD_D-1, …)` | 跟 | 帧 |
| 4 | 带矩形·东（Dress / Sign / Fence / Skyline，:1472-1638） | x 132..159 绝对值 | **滞留** | 帧 |
| 5 | 触发线 `advEdgeTransitDirAt` :855-858 | 南 `z >= WORLD_D - 1`；东 `x >= 157` | 南线跟、带与门不跟 = **BUG-1**；东滞留 | `g` |
| 6 | 引导区 `advEdgeHintAt` :867-869 | `z <= 18` / `z >= 140` / `x <= 22` | 南阈值过宽（覆盖新区）；北 / 西跟 | `g` |
| 7 | 门表 `ADV_HOME_EDGE_GATES`（adventure-maps-core.js:611-624） | 绝对 px / pz | **滞留** | 派生 |
| 8 | 保护判据 `advEdgeProtectedAt` :1889 / :1895 / :1903-1934 | 南脊 `z >= 144 && z <= 147`；西 `x 13..18`；东 `x === 154 / 157 / 156` | 南 / 东滞留 | `g` |
| 9 | 禁放判据 `advEdgeProtectedZone` :1944-1945 | 同上三向 | 南滞留 | `g` |
| 10 | 主题带 `advEdgeThemeAt` :1983-1985 | `z < 24` / `z >= 128` / `x < 32` | 南过宽 | `g` |
| 11 | 树禁区带排除 `advTreeBlocked` :507 | `z <= 23 \|\| z >= 128 \|\| x <= 31 \|\| x >= 128` | 南 / 东过宽（新区不长树） | `g` |
| 12 | 「挖不动」话术分向 `advMineHardText`（js/modes/adventure.js:3831-3833） | `z <= 31` / `z >= 128` / `x <= 31` | 靠过宽阈值碰巧对 | `advEdgeProtectedDir`（票面外发现，§8） |

已是离边相对、免改：`advEdgeSkyAt` :935-961 与 `ADV_EDGE_SKY` 锚点表；北 / 西两向的深度行（自原点边起）。
票面「五处」= 上表 #4（带矩形）/#5/#6/#7/#8；#9–#12 是读源码补出的同源滞留面。

### 1.2 带内建场工作量（机械口径，可复现）

口径：去注释后取数值 token，剔除 ≥1000 的（本仓散列盐一律四位；世界坐标 ≤640）。token 含块 id 与高度偏移，
**坐标类字面量是其子集**；此表用于排卡与估风险，不是改造量。

| 段 | 行号 | 含 token 的声明 | token | 含 token 行 |
|---|---|---|---|---|
| 判据层（解锁状态 / 触发线 / 引导区） | 812-871 | — | 11 | 9 |
| 共享缝（Keep / Rewrite / Decorate） | 963-1002 | 3 | 14 | 10 |
| 北带 | 1004-1178 | 9 | 169 | 61 |
| 南带 | 1180-1339 | 9 | 145 | 63 |
| 西带 | 1341-1453 | 6 | 114 | 44 |
| **东带** | 1455-1647 | 5 | **247** | **77** |
| 四角 | 1649-1824 | 12 | 128 | 48 |
| 保护判据＋禁放 | 1878-1947 | 2 | 43 | 19 |
| 主题判据 | 1980-1987 | 1 | 3 | 3 |

最重的单个函数：`advEdgeEastSkyline`（108 token / 27 行）· `advEdgeSouthDress`（75 / 32）· `advEdgeEastDress`（68 / 20）·
`advEdgeWestSurface`（52 / 15）· `advEdgeNorthDress`（39 / 9）· `advEdgeNorthMountainH`（37 / 12）。

### 1.3 越界回卷复核（结论：属实，且比「相邻列」更隐蔽）

生产 replay 注入的适配器是 `{block: setBlockRaw, fluid: setFluidLv}`（js/modes/adventure.js:2639 / :2700 / :2779 / :5575、
js/modes/build.js:420）。`replay` 本身无界检查（js/world-journal-core.js:60-70），`setBlockRaw` 直接写下标
`(y*D + z)*W + x`（js/voxel.js:63-66）。探针 15/15 通过（附录 A.2）：

| 越界键 | 实际落点 | 性质 |
|---|---|---|
| x = −1 | (W−1, y, z−1) | 串进相邻 z 列的对侧 |
| x = W | (0, y, z+1) | 同上 |
| z = −1 | (x, y−1, D−1) | 串进相邻 y 层的对侧 |
| z = D | (x, y+1, 0) | 同上 |
| y 越界 | 不落 | TypedArray 界外写静默丢弃 |

`setFluidLv` 有界检查（voxel.js:72-76），不回卷。仓库自己在 adventure-core.js:1167-1170 记过一次同类事故（北带 z=1 冠层）。
对本设计的含义：任何「把平移放进写入口」的做法都失去越界可见性；帧换算必须留在应用层（§2.9、§4.10）。

### 1.4 T7 参考读数（改前对照，同机同日）

T7 协议（预热 2 次、全量 / 禁带各 5 次取中位）独立进程 4 轮：ratio 0.783 / 0.776 / 0.797 / 0.786，
medFull 670.7 / 667.7 / 660.7 / 677.0 ms。登记基线 0.807 / 655.2 ms，线 0.93 / 1500 ms。全部在线内。
（另：前序同日实测 320² 全量建场单跑 ≈1895 ms、480² ≈3810 ms；四平面 4.7 / 18.8 / 42.2 MiB。）

### 1.5 装载与依赖事实（决定落位）

- index.html 加载序：config.js:241 → … → world.js:308 → sync.js:336 → … → math 系 :344-355 → modes/arena…tank-range :359-364 →
  adventure-spawn-core :365 → **adventure-core :366** → **adventure-maps-core :367** → town-map-core :368 → adventure-dims-core :369 →
  … → modes/adventure.js :403 → showroom-core :404 → modes/showroom.js :405 → … → main.js :413。
  后加载的 maps-core 在顶层代码里能读到 adventure-core 的装载期常量。
- 测试装具：`require` 模式下 adventure-core.js 从 Node globalThis 读 `WORLD_W` 等装载期常量（test/adventure-core.test.js:17-54）。
  **maps-core 若在装载期读 `ADV_EDGE_GEOM`，则每个先 `require(adventure-maps-core.js)` 的装具都必须已把它挂上全局**——
  现有 6 处：adventure-core.test.js:53 · adventure-maps-core.test.js:40 · adventure-den.test.js:45 ·
  adventure-nether.test.js:510 · adventure-dims-core.test.js:264 · showroom-mode.test.js:296 / :379。
- adventure-core.js 的 `module.exports`（:3775 起）已含 `advBuildEdgeBands / advEdgeTransitDirAt / advEdgeHintAt /
  advEdgeProtectedAt / advEdgeProtectedZone / advEdgeThemeAt / advEdgeNorthMountainH / advEdgeSouthCrest / advTreeBlocked`（:3818-3825）。
- 带段共享缝（`advEdgeNorthMountainH` 等）在测试里有 6 处直引（adventure-core.test.js 4、adventure-mode.test.js 2）。
- 所有持久化槽都经 `SyncDB.slot(key, schema)` 创建（js/sync.js:84-89 → `mkSaveSlot(storage, …)` js/save-slot.js:16-58）：
  冒险 3 槽（adventure.js:231 / :303 / :309）、建造 1 槽（build.js:380）、背包（backpack.js:25）、篝火 kit（camp-kit.js:476）。

---

## 2. T-W1 设计（施工级）

### 2.1 模块与缝

按 codebase-design 口径，新增一个深模块，住在 adventure-core.js 边缘段（:791 起那段的开头，替换 :842-846）：

| 项 | 内容 |
|---|---|
| 模块 | **边缘几何权威** |
| 接口 | `ADV_EDGE_BASE`（160 基准表）· `advEdgeGeom(W, D, base = ADV_EDGE_BASE)` → 几何对象 · `ADV_EDGE_GEOM`（装载期一次求值）· `advEdgeFrame(dir, g = ADV_EDGE_GEOM)` → 带帧 |
| 实现 | 离边 / 沿边分解、尺寸算术、落点派生、局部坐标 ↔ 世界坐标换算 |
| 缝 1（判据） | 判据函数与调用方之间：调用方传世界坐标；缺省 `g` 由测试注入变异表 |
| 缝 2（带建场） | 带建场件与世界 I/O 之间：带帧是这条缝上的适配器 |
| 缝 3（门） | maps-core 对门表的引用点：`ADV_HOME_EDGE_GATES` 改读 `ADV_EDGE_GEOM.homeGates` |
| 缝 4（散列） | SceneKit 树家族的干高 / 缺角散列：可选尾参 `org` |

删除测试：删掉这个模块，「边缘在哪」的知识会重新散回 §1.1 的 12 处——它在挣钱。
接口即测试面：回归锚、变异测试、带等价都从这四个名字跨缝。

### 2.2 o 的单一权威

```js
function advContentOffset(W, D) {/* 内容偏移(格): 外扩·居中, 新图边长 S=160·M ⇒ o=(S−160)/2; 160² ⇒ {0,0} */
  return {x: (W - 160) / 2, z: (D - 160) / 2};
}
const ADV_O = advContentOffset(WORLD_W, WORLD_D);
```

- 纯函数、无钳位、不读全局；`ADV_O` 装载期求值，只被 `advEdgeGeom` 与帧消费。
- **不进存档**（防双真源；T-W3 约束 C1，§9）。尺寸档本身是真源，o 永远是派生量。
- 单一权威的 grep 验收：全仓 `WORLD_W\s*-\s*160` / `WORLD_D\s*-\s*160` 只允许出现在 `advContentOffset` 一处。
- 16 的倍数边长下 o 恒为 8 的倍数（160 / 240 / 320 / 480 → 0 / 40 / 80 / 160）。

### 2.3 边缘几何权威

**权威表（160 基准；`d` = 离外缘格数，`along` = 沿边内容坐标）**

| 向 | 带深 | 触发线 | 引导区 | 保护带 | 门 | 其它入表项 |
|---|---|---|---|---|---|---|
| 北 | 24 行 | 最外 1 行（d < 1） | d ≤ 18 | 山体足迹 = `advEdgeNorthMountainH` | d = 23, along 58 | 收势起点 = 栅栏线 − 13 |
| 南 | 32 行 | 最外 1 行 | d ≤ 19 | 沙脊 d ∈ [12, 15] | d = 31, along 54 | 栈桩行 d ∈ {6, 5, 0} |
| 西 | 32 行 | 最外 1 行 | d ≤ 22 | 深水带 d ∈ [13, 18] | d = 31, along 70 | — |
| 东 | 32 行（内缘 = 栅栏线 − 29） | 栅栏线 d = 2 且 z ∈ 开间 | 无 | 门墩 d = 5；栅栏 d = 2；门楼 d = 3 | d = 2.5, along 72.5 | 开间 along [74, 75]；矮墙中段 along [66, 90] |

只入表的是**跨消费者**的量（判据、门、建场三方都要的）。单消费者装饰位（花田、灯柱、房位等）留在建场函数里当局部字面量。

**派生（`advEdgeGeom(W, D, base)` 的输出，节选）**

| 字段 | 公式 | (160,160) | (320,320) |
|---|---|---|---|
| `o` | `{x: (W−160)/2, z: (D−160)/2}` | (0, 0) | (80, 80) |
| `south.rect` | z ∈ [D−depth, D−1] 全 x | [128, 159] | [288, 319] |
| `south.gate` | `{px: along + o.x, pz: D − depth, face}` | (54, 128) | (134, 288) |
| `east.fenceX` | `W − 1 − fence.d` | 157 | 317 |
| `east.rect` | x ∈ [fenceX − 29, W−1] 全 z | [128, 159] | [288, 319] |
| `east.gate` | `{px: fenceX − 0.5, pz: along + o.z, face}` | (156.5, 72.5) | (316.5, 152.5) |
| `east.openZ` / `east.wall` | along + o.z | [74, 75] / [66, 90] | [154, 155] / [146, 170] |
| `north.taperX` | `fenceX − 13` | 144 | 304 |
| `homeGates` | 四向门的 `{px, pz, face}` | :611-624 四行逐值 | — |

`homeGates` 保持 `{px, pz, face}` 形状，`advMapArriveAt`（maps-core:586-593）与 `ADV_GATE_FACE`（:570-575）零改动。
320² 南门 (134, 288) 与 spec §2.2.3 的例子逐值一致；半格值全是二进制精确值（`.5`），无浮点漂移。

**「三者同动」的可执行读法**（验收「同源可证」）：带深是观感定稿量（南带地表查表恰 32 行），本票**不让建场随 depth 变化**，
变异只在纯函数层做：

- 东：把 `east.fence.d` 由 2 改 4 → `rect.x1`、`transitX`、`gate.px` 同移 2 格（带矩形 / 触发线 / 门三者）。
- 南 / 西把 `depth` 由 32 改 40、北由 24 改 40 → `rect` 内缘、`gate`、引导区与保护带阈值同移，触发线仍落在矩形内。
- 尺寸维度上的建场证据由 BUG-1 地表行与带等价（§2.8）给出。

### 2.4 判据层改派生

| 函数 | 改法 |
|---|---|
| `advEdgeTransitDirAt(x, z, g = ADV_EDGE_GEOM)` | 南 `z >= g.south.rect.z2`；东 `x >= g.east.transitX && g.east.openZ.includes(z)` |
| `advEdgeHintAt(x, z, g = …)` | 三向阈值取 `g` |
| `advEdgeProtectedAt(x, y, z, g = …)` | 南脊行、西深水带、东门墩 / 栅栏 / 门楼全部走 `g`；沿边比较用内容坐标 `z − g.o.z`（与建场同相位） |
| `advEdgeProtectedZone(x, z, g = …)` | 同上三向 |
| `advEdgeThemeAt(x, z, g = …)` | `z < g.north.rect.z2 + 1`、`z >= g.south.rect.z1`、`x < g.west.depth` |
| `advTreeBlocked(x, z, g = …)` | :507 一行改四向带矩形 |
| `advEdgeNorthMountainH(x, z, g = …)` | 自变量 `a = x − g.o.x`；**去掉 `Math.min(9, floor(x/16))` 夹紧**（160 基准的隐藏夹紧，段索引延到负与 >9）；收势起点 `x >= g.north.taperX` |
| `ADV_TOWN_GATE_OPEN_Z` / `ADV_TOWN_WALL_ZONE` | 改为派生别名：`= ADV_EDGE_GEOM.east.openZ` / `.east.wall`——五处同源消费（:858 / :1512 / :1564 / :1903 / :1915）零改动，同源性保持 |
| 新增 `advEdgeProtectedDir(x, y, z, g = …)` | 返回命中保护的方向词或 null；`advEdgeProtectedAt` = `!== null`。供 §8 末的票面外发现使用（经理定是否随票） |

东栅栏的桩位 `z % 3 === 0` 在建场里算内容坐标、在判据里算 `z − o`，两边同相位——这是「沿边周期函数走内容坐标」的直接收益。

### 2.5 门表派生

```js
/* adventure-maps-core.js :611 */
const ADV_HOME_EDGE_GATES = ADV_EDGE_GEOM.homeGates;
```

- **不留** 160 基准回退字面量表（第二份副本）。装载期解析是本文件唯一一处对 adventure-core 的加载期依赖，
  头注释「依赖（均经全局名, 调用期解析）」要如实改写这一句。
- `advHomeArriveGate`（:627-630）与三处测试读法（adventure-maps-core.test.js:248-282）零改动。
- 代价：§1.5 列的 6 个装具须先把 `ADV_EDGE_GEOM` 挂上全局（adventure-core.js 的 `module.exports` 同步加 `ADV_EDGE_GEOM` / `ADV_O` 等新符号）。
  漏挂 = 装载即 ReferenceError，响得快，不会静默。

### 2.6 带建场：带帧

**定义**。带建场件的字面量全部是 160 基准的「局部坐标」，分两个量：

- `a` = 沿边内容坐标（160² 时就是世界坐标；大图上范围 [−o, 159+o]，**可为负**）；
- `r` = 深度行（160 基准原字面量：北 z 0..23、南 z 128..159、西 x 0..31、东 x 128..159）。

带帧是局部坐标 → 世界坐标的换算，**只在带建场件与世界 I/O 之间**发生：

| 向 | 世界 x | 世界 z | 散列自变量 |
|---|---|---|---|
| 北 | `a + o` | `r` | `(a, r)` |
| 南 | `a + o` | `r + (D − 160)` | `(a, r)` |
| 西 | `r` | `a + o` | `(r, a)` |
| 东 | `r + fenceX − 157` | `a + o` | `(r, a)` |

四角只涉及深度轴（NW 两轴都是深度，恒等；NE 的 z 是北深、x 贴栅栏；SW 的 x 是西深、z 是南深；SE 两轴都是深度），不需要沿边量。

**帧接口（示意，非逐字）**

```js
function advEdgeFrame(dir, g = ADV_EDGE_GEOM) {
  /* 每次 advBuildEdgeBands() 每向建一次, 不进逐格循环 */
  return {
    dir, o, aLo: -o, aHi: 159 + o, rLo, rHi,        // aLo/aHi 沿边可达闭区间; rLo/rHi 深度行(160 基准)
    wx(a, r), wz(a, r),                             // → 世界 x / z
    get(a, y, r), put(a, y, r, id),                 // 包 getBlock / setBlockRaw
    top(a, r),                                      // = ADV_GROUND + advHeightAt(世界坐标)
    rand(a, r, salt),                               // = SceneKit.rand(a, r, salt) — 散列吃局部坐标
    rewrite(a1, a2, r1, r2, pick),                  // 原 advEdgeRewrite, pick(a, r) 收局部坐标
    decorate(a, r, id),                             // 原 advEdgeDecorate
  };
}
```

`advBuildEdgeBands`（:1826）保持顶层可赋值函数声明（T7 钉测靠覆盖它做禁带对照，test/adventure-core.test.js:3063），
建四帧后逐向传入：`advEdgeSouth(fs)`、`advEdgeEast(fe)`、`advEdgeNorth(fn)`、`advEdgeWest(fw)`、`advEdgeCorners(…)`。

**逐函数改造表**（【帧】改走带帧 ·【判据】见 §2.4 ·【贴边】按离边距离 ·【延展】循环界随 o ·【免改】字面量与签名都不动）

| 函数 | 行 | 改法 |
|---|---|---|
| `advEdgeRewrite` | :973 | 【帧】签名收帧，pick 收局部坐标 |
| `advEdgeSurfaceId` / `advEdgeDecorate` | :991-1002 | 保留世界坐标版（测试与外部消费），帧上另有 `top` / `decorate` |
| 北 `advEdgeNorthSurface` | :1006 | 【免改】纯局部查表 |
| 北 `advEdgeNorthStand` / `Pile` / `Spruce` | :1022-1057 | 【帧】巢圈比较用世界坐标 `f.wx / f.wz`；`pineSnowy(…, ADV_O)` |
| 北 `advEdgeNorthMountainH` | :1059 | 【判据】见 §2.4 |
| 北 `advEdgeNorthBarrier` | :1080 | 【帧】+【延展】循环 `a ∈ [aLo, aHi]` |
| 北 `advEdgeNorthDress` | :1131 | 【帧】+【延展】窗口索引 `w ∈ [floor(aLo/16), floor(aHi/16)]`，可负；窗外件跳过 |
| 北 `advEdgeNorthFar` | :1150 | 【帧】定点件随内容平移 |
| 南 `advEdgeSouthSurface` / `Swell` / `Crest` | :1186-1208 | 【免改】查表下标 `r − 128`、正弦自变量 `a` 本就是局部量 |
| 南 `advEdgeSouthTop` / `Decorate` / `Scrub` / `Outcrop` | :1200-1237 | 【帧】界内守卫改 `a` 域；`scrub(…, ADV_O)` |
| 南 `advEdgeSouthDress` | :1239 | 【帧】+【延展】仙人掌 12 步进按内容相位对齐 |
| 南 `advEdgeSouthBarrier` | :1304 | 【帧】`rand(a, r, …)` |
| 西 `advEdgeWestSurface` | :1343 | 【帧】黑巢走廊比较（x 是世界深度、z 是局部 `a`） |
| 西 `advEdgeWestPools` / `Barrier` / `Hut` / `Orchids` | :1375-1445 | 【帧】`PrefabKit.place` 的 `ground` 回调收世界坐标 |
| 东 `advEdgeEastDress` / `ArrivePad` / `Sign` / `Fence` / `Skyline` | :1463-1639 | 【帧】全部；`tree(…, ADV_O)`；开间 / 矮墙比较用内容坐标 `a` |
| 角 `advEdgeCornerNW` | :1685 | 【免改】 |
| 角 `advEdgeCornerNE` | :1719 | 【贴边】x 146..156 → `[fenceX − 11, fenceX − 1]` |
| 角 `advEdgeCornerSW` / `SE` / `Sweep` | :1734-1815 | 【帧】深度轴换算；概率表键是局部 `r` |
| 角常量与衰减函数 | :1670-1682 | 【免改】 |

**三条硬规则**

1. **散列自变量永远是局部坐标**（`f.rand`）。北带窗口段、山体段锚、南带正弦脊线、东栅栏 3 步进、各带散布密度全在此列。
   负数索引一律 `Math.floor`，不得用 `| 0` / `parseInt` 截断。
2. **POI 引用用世界坐标比较**（`ADV_NESTS[3]`、`ADV_MEADOW`）。T-W1c 把内容表装载期平移后，带建场函数**零改动**自动跟随。
3. **贴边件按离边距离**。只有北山脊东端收势与 NE 融雪楔两件：它们存在的原因是让位栅栏。

**为什么不是逐个改写字面量**：817 个 token 里混着块 id、盐、高度偏移与坐标，逐个判断再改写是算术错误面；
帧方案下字面量不动，160² 时帧是恒等映射，回归由字节级快照锁兜底（§2.8）。

### 2.7 SceneKit 树家族的散列原点

`skTrunkH`（js/scene-kit.js:35-38）与 `scrub`（:114-128）按世界坐标散列干高与缺角。带内的杉、圆冠树、矮丛随内容平移后，
若仍按世界坐标散列，同一棵树在大图上干高会变，带等价（§2.8）也证不出来。改法：

```js
function skTrunkH(x, z, salt, org) {/* org = 内容原点 {x, z}, 缺省零偏移 */
  const hx = x - (org ? org.x : 0); const hz = z - (org ? org.z : 0);
  const r = salt === undefined ? hashRand(hx + 7, hz + 3) : SceneKit.rand(hx + 7, hz + 3, salt);
  return 4 + Math.floor(r * 3);
}
```

`tree / pine / pineSnowy / scrub` 各加可选尾参 `org` 并透传。先例是第 4 参可选盐（「既有调用点零改动兼容」）。
不传 = 与今天逐字节相同；T-W1 只改 4 个调用点（`pineSnowy` ×1、`tree` ×2、`scrub` ×1）。
`SceneKit.fill` 无界检查、`PrefabKit.place` 不按坐标散列（只有 mound 行用 `SceneKit.rand`，prefab-kit.js:522），均不需动。

### 2.8 测试策略

| 族 | 放哪 | 内容 | 红绿 |
|---|---|---|---|
| 回归锚 | test/adventure-core.test.js | `advEdgeGeom(160,160)` 输出 = 字面夹具：四门 (58,23) / (54,128) / (31,70) / (156.5,72.5)、四向带矩形、触发线与引导区边界点、保护判据抽样点 | 红 = TypeError（新接口未定义），**如实标注** |
| 160² 快照锁 | 同上 + `test/helpers/sized-world.js` | 七场景 `worldCells` 的 sha256 存进测试；自证有牙：翻转一格后哈希必变 | 绿 → 绿 |
| BUG-1 行 | test/edge-geometry.test.js（专题文件，头注释写明对应 adventure-core.js / adventure-maps-core.js） | 下表 B1–B11，(320,320) 与 (480,480) | 必须 AssertionError 红 |
| 带等价 | 同上 | 纯带建场对照（见下），S ∈ {160, 240, 320, 480} × {全锁, 强制全开} | 各带改造卡内先红后绿 |
| 同源变异 | test/adventure-core.test.js | §2.3 的纯函数层变异 | 绿 → 绿（行为锁） |
| 同源 grep | test/conventions.test.js 或 edge-geometry | 源文本守门（见 W1-07） | 绿 → 绿 |
| 越界写哨兵 | `test/helpers/sized-world.js` | 装载后用检查版覆盖上下文的 `setBlockRaw`，x / z 越界即抛坐标 | 见 W1-00 |

**BUG-1 断言行**（S = 边长，o = (S−160)/2；160² 值是回归锚，立票时以 160² 实跑校准）

| 行 | 断言 | 160² | 320² 红 → 绿 | 480² 红 → 绿 | 卡 |
|---|---|---|---|---|---|
| B1 新南缘地表 | 列顶块 (S/2, S−3) === 8（沙） | 8 | 1 → 8 | 1 → 8 | W1-03 |
| B2 新东缘地表 | 列顶块 (S−3, 80+o) === 13（石砖） | 13 | 1 → 13 | 1 → 13 | W1-04 |
| B3 南门离南缘 | `(D−1) − homeGates.south.pz` | 31 | 191 → 31 | 351 → 31 | W1-02 |
| B4 东门离东缘 | `(W−1) − homeGates.east.px` | 2.5 | 162.5 → 2.5 | 322.5 → 2.5 | W1-02 |
| B5 东触发线 | `advEdgeTransitDirAt(S−3, 74+o)` | 'east' | null → 'east' | null → 'east' | W1-02 |
| B6 南回家落点 | `advMapArriveAt(advHomeArriveGate('desert'))` 的 {x, z} | (56.5, 126) | 滞留 → (136.5, 286) | 滞留 → (216.5, 446) | W1-02 |
| B7 树禁区 | `advTreeBlocked(W/2 + 40, D/2)` | — | true → false | true → false | W1-02 |
| B8 引导区负例 | 全锁 `advEdgeHintAt(S/2, 150)` | —（160² 该点在南带内） | 'south' → null | 'south' → null | W1-02 |
| B9 禁放 | 全锁 `advEdgeProtectedZone(S/2, S−14)` | true | false → true | false → true | W1-02 |
| B10 不可挖 | `advEdgeProtectedAt(S−3, ADV_GROUND+advHeightAt(S−3,80+o)+1, 80+o)` | true | false → true | false → true | W1-02 |
| B11 主题带负例 | `advEdgeThemeAt(S/2, 150)` | —（同 B8） | 'desert' → null | 'desert' → null | W1-02 |

B1、B2 是地表行，分别在南带、东带改造卡里才转绿；每行是独立 `test()`，在让它转绿的那张卡里立——任何一张卡合入时 `npm test` 全绿。
B7 取点避开广场：图心 (W/2, D/2) 在内容坐标 (80, 80) 落在广场矩形 `ADV_GATE_PLAZA`（x 78..92 × z 74..88）内，T-W1c 内容表平移后会重新变成「挡」；
(W/2 + 40, D/2) 的内容坐标是 (120, 80)，逐条核过 `advTreeBlocked` 的全部禁区，两相都不挡。
160² 基准值已实跑核对（附录 A.5，9/9）。

**带等价（纯带建场对照）**。断言对象是「带建场逻辑对尺寸平移完备」，不是内容核：

- 两个世界各自只跑 `advBaseTerrain()` + `advBuildEdgeBands()`，高度场桩平（`advHeightAt = () => 0`，隔离世界坐标高度场的影响）；
- 大图侧在装具里把 POI 引用预演平移（`ADV_MEADOW`、`ADV_NESTS[3]` 各 +o），模拟 T-W1c 的内容表平移；
- 逐向、逐深度行、逐 y 比较「带局部坐标」下的方块：北带沿边 a ∈ [0, 144)（收势之前），其余三向 a ∈ [0, 160)；
- 贴边件单独断言：320² 下山脊在内容坐标 a ∈ [144, 224) 仍是全高、从世界 x = 304 起收势、栅栏线 x = 317 处山体为零。

T-W1c 把高度场改成内容坐标后，同一装具可去掉高度场桩再跑一遍全地形版（§4.5）。

**装具 `test/helpers/sized-world.js`**（先例：test/helpers/glide-anchors.js 的非 DOM 辅助件；命名避开 fakeEl / mkEl / mkFrag）：

- `mkSizedWorld({size})` → 每个 size 一个独立 vm context：按 index.html 顺序装载引擎件与冒险系文件；
- T-W1 阶段尺寸注入 = 内存源串替换 config.js 的 `const NCX = 10; const NCZ = 10;`，并断言恰好替换 1 处（审计附录 A 手法）；
  T-W1c 的 W1c-01 起换成给上下文一个 `location.search = '?wtSize=320'`，走真解析器，删除源串替换；
- 返回 `{W, D, cells, hash, build(sceneId), ctx}`；产物跨 vm 域一律 JSON 往返或逐字段比较（conventions §7.1-1）；
- 一进程一尺寸：`require` 缓存决定 adventure-core.js 在一个 Node 进程里只能实例化一个尺寸，所以多尺寸断言按源码 vm 装载。

### 2.9 否决的方案

| 方案 | 否决理由 |
|---|---|
| 逐个改写带内字面量为 `+ o` / `+ (D − 160)` | 817 个 token 的算术错误面；沿边 `+ o` 会散进 40 个函数 |
| 判据函数改成收「内容坐标」 | mode 层调用点与 6 处测试直引全要改签名；世界坐标是调用方唯一自然的坐标系 |
| `ADV_HOME_EDGE_GATES` 保留 160 基准字面量、运行时再平移 | 门数据两份；票面验收「grep 不到门坐标字面量副本」不过 |
| 门表改成惰性 getter / 函数 | 可行但比装载期派生多一层机关；选直接写法，代价是 6 个装具各加一行 |
| 把 `depth` 也做成建场可变 | 南带地表查表恰 32 行；带深是观感定稿量，本票只对尺寸参数化 |
| 边缘段拆成 `adventure-edge-core.js` | 是合理的后续加深项，但纯搬迁 40 余函数并波及全部导出与测试，不进本票 |

---

## 3. T-W1 施工拆解

卡序即合入序，每卡合入时 `npm test` 全绿、`lint` 零错。东带最重却排在第二，是为了让 BUG-1 的头条（南缘空草地）最早绿、
东带与镇界联动的风险尽早暴露。

| 卡 | 目标 | 主要改动面 | 红绿形态 |
|---|---|---|---|
| **W1-00** | 基线锁与装具 | `test/helpers/sized-world.js`（新）· test/adventure-core.test.js 七场景快照锁 | 绿 → 绿 |
| **W1-01** | o 权威 + 几何纯函数 + 回归锚 | adventure-core.js：`advContentOffset` / `ADV_O` / `ADV_EDGE_BASE` / `advEdgeGeom` / `ADV_EDGE_GEOM` · 导出 | 红 = TypeError（如实标注） |
| **W1-02** | 判据层派生 + 门表派生 + BUG-1 判据行 | adventure-core.js 判据 7 处（§1.1 #5–#11）· adventure-maps-core.js 门表 · 6 个装具挂全局 | B3–B11 AssertionError 红 → 绿 |
| **W1-03** | 南带帧 | adventure-core.js :1180-1339 · scene-kit.js `org` 尾参 | B1 + 南带等价 红 → 绿；160² 快照不变 |
| **W1-04** | 东带帧 | adventure-core.js :1455-1647 | B2 + 东带等价 红 → 绿 |
| **W1-05** | 北带帧 | adventure-core.js :1004-1178（含 MountainH 去夹紧、窗口负索引） | 北带等价 红 → 绿 + 贴边件断言 |
| **W1-06** | 西带帧 + 四角帧 | adventure-core.js :1341-1453 · :1649-1824 | 西带 / 四角等价 红 → 绿 |
| **W1-07** | 带等价全矩阵 + 同源变异 + 同源 grep | test/edge-geometry.test.js | 绿 → 绿（行为锁） |
| **W1-08** | 收口 | 注释改写 · GLOSSARY · 横幅接口清单 · T7 复核 · 东门镇界联动复核 · ADR | 清单式验收 |

**W1-00 基线锁与装具**

- 七场景 = 家园 / 沙漠 / 雪原 / 沼泽 / 小镇 / 下界 / 副本（建场入口取 `ADV_MAPS` 各行与 `ADV_DIMS` 各行）。
- 自证有牙两条：翻转一格再哈希必变；`NCX = 15` 下哈希必异于 160² 锁值。
- 越界写哨兵在 160² 七场景上必须零命中。**若命中，是现网潜伏的越界写**：上报经理，不在本票静默修。
- 小镇场景装具若过重可延到 W1c-00；但 W1-03 动了 scene-kit.js，那张卡须补一次小镇的改前 / 改后哈希对照。

**W1-01 o 权威 + 纯函数**

- 只加不接：本卡合入后新符号尚无消费者，W1-02 才接线。两张卡可以并成一个 PR，由 tdd 主定；并或不并都不留红。
- 回归锚夹具是字面量，属于验收允许的例外（「权威表与 (160, 160) 回归锚夹具除外」）。
- 追加断言：`advContentOffset` 对 (240,240) / (320,320) / (480,480) 返回 (40,40) / (80,80) / (160,160)。

**W1-02 判据层 + 门表**

- 逐条对照 §1.1 的 #5–#11 改；`advMineHardText`（#12）是否随票由经理定（§8 末）。
- B3–B11 先在 (320,320)、(480,480) 上跑出 AssertionError 红，再写绿；红因按 conventions §7.4 引 run-green 的分类段。
- 6 个装具各加一行挂 `ADV_EDGE_GEOM`；不加回退表。
- 本卡合入后非默认尺寸下沿边位置已平移而内容核未平移——这是票面要求 9 写明的窗口，非默认尺寸此时不可达。

**W1-03 南带帧**（BUG-1 头条）

- 先立 B1 与南带等价，红；再按 §2.6 改造。
- `SceneKit` 树家族 `org` 尾参在本卡落地（`scrub` 首个消费者），test/scene-kit.test.js 补「不传 = 旧值、传 org = 内容坐标散列」两条。

**W1-04 东带帧**

- 最重的一卡（247 token / 77 行，`advEdgeEastSkyline` 单函数 108 token）。先立 B2 与东带等价。
- 东带整带按栅栏线相对映射（含「栅栏外隔离带」x158..159 → `fenceX+1..+2`）；`advEdgeEastArrivePad` 的 x 取 `g.east.padX`。
- 窗口期语义：320² 下东门开间在世界 z ∈ [154, 155]，而主路仍在 z 74..75——对位归 T-W1c，本卡不处理。

**W1-05 北带帧**

- `advEdgeNorthMountainH` 去夹紧后段索引 s 可为负、可大于 9；160² 下 x < 160 时 s ≤ 9，逐值不变。
- `advEdgeNorthDress` 窗口索引可负，窗外件跳过；240²（o = 40，非 16 对齐）必须进矩阵，专门打负索引与非对齐偏移。
- 贴边件断言见 §2.8。

**W1-06 西带帧 + 四角帧**

- 西带 `advEdgeWestSurface` / `Pools` / `Orchids` 的黑巢 r9 圈、`advEdgeWestHut` 的兰花与木屋随内容平移。
- `advEdgeCornerNE` 改贴边；`SW_P_WATER` 概率表的键是局部深度行，不动。

**W1-07 全矩阵 + 同源**

- 带等价：S ∈ {160, 240, 320, 480} × {全锁, 强制全开}，逐向全行（北带收势前）。纯带建场只建地层与带，不做全图网格与光照；
  480² 这档的用时立卡时实测，过长就把 480² 收窄到「全锁」一态。
- 同源变异：§2.3 两条。
- 同源 grep（源文本守门，允许面 = 权威表、160² 回归锚夹具、带建场函数体内的局部字面量）：
  `x\s*>=\s*157` · `z\s*>=\s*128\b` · `z\s*<=\s*23\b` · `x\s*>=\s*128\b` · `z\s*>=\s*140\b` · `x\s*<=\s*22\b` · `156\.5` ·
  `z\s*>=\s*144` · `WORLD_W\s*-\s*160` · `WORLD_D\s*-\s*160`。今天这些模式在 js/ 下命中 adventure-core.js、adventure-maps-core.js、
  modes/adventure.js:3832 三处文件，改造后 js/ 下应只剩权威表。
- 越界写哨兵在全部尺寸 × 两个锁态上零命中。

**W1-08 收口**

- 注释改写（「坐标不动 / 零改动」类陈述改如实）：js/config.js:8-9 · adventure-core.js:109-110、:504-507、:803-805 ·
  adventure-maps-core.js:31-36（加载期依赖那一句）、:602-610 · scene-kit.js 头部接口行。
- GLOSSARY：增「边缘几何权威」；改写「边缘传送」(:440-442)、「触发线」(:444-446) 两条里的绝对坐标表述；
  一览计数 :9 的「游戏模式（52）」→ 53。词条名被 js/test 头注释具名引用即冻结——横幅里的「术语见 GLOSSARY『边缘几何权威』」与词条同票落地。
  :437「传送门阵」词条里也写着回家落点字面值，不在票面改写名单内，转需求线（§8）。
- 模块横幅接口清单：adventure-core.js :69-86 边缘段清单加四个新名字；adventure-maps-core.js 接口行写明门表是派生。
- T7 复核：`T7_PERF=1`，同机同日对 §1.4 的读数；先复核基线再判回归，不硬调阈值。
- 东门镇界联动：T-SEAM 两条钉测（test/adventure-core.test.js:3094 / :3139）与门墩钉测（:925）全绿；
  `git diff --stat` 不含 town-* 任何文件；`node server.js` 进探险模式走一遍东门进小镇、四向越线与回程落点。
- ADR 落笔（§7 X1）。

**触及文件清单（预估）**：js/adventure-core.js · js/adventure-maps-core.js · js/scene-kit.js · js/config.js（仅注释）·
（可选）js/modes/adventure.js（仅 #12）· GLOSSARY.md · test/helpers/sized-world.js（新）· test/edge-geometry.test.js（新）·
test/adventure-core.test.js · test/scene-kit.test.js · 6 个装具各一行 · test/conventions.test.js（若同源 grep 落这里）。

---

## 4. T-W1c 路线级设计

### 4.1 对判型的回应

经理判型写「跨全模式建场注入缝、波及 mode-registry 全表与 loadScene 链」。本路线的结论是：
spec §4.7 缝 1 的两端里，**注入点全部落在「各建场函数」这一侧**，`loadScene`（js/world.js:605-611）零改动；
mode-registry.js 零改动（8 行逐个过走查清单，但只有建造、坦克、数学岛、指挥官、体验馆五个模式的建场函数要动；
竞技场只需核实中心 = 图心；专注训练营无场地）。

### 4.2 平移路线 = 混合

票面给的两条路线（逐个改写字面量 / 建场入口注入偏移）各只适合一类内容：

| 内容形状 | 例 | 手法 | 理由 |
|---|---|---|---|
| 表驱动内容 | 家园核常量表（adventure-core.js:111-223）、远征三图常量（adventure-maps-core.js:55 起 `ADV_DESERT` / `ADV_SNOW` / `ADV_SWAMP`）、维度（adventure-dims-core.js:65 / :153）、小镇两表（town-map-core.js 1224 token、town-npc-anchor-core.js 150 token）、体验馆表（showroom-core.js） | **装载期派生**：字面量写成内容坐标，经逐字段显式平移 helper 得到世界坐标表 | 字面量不动、名字不变、运行时消费者（刷怪锚、触发矩形、出生点）自动拿到世界坐标 |
| 字面量密集的过程式建场 | 建造两场景（js/modes/build.js:141-363，机械口径 701 token / 140 行；整文件 834 / 191） | **建场入口注入内容帧**：`buildHouseScene(f)`，函数内 `f.x(a)` / `f.z(a)` | 没有表可派生，逐个改写等于 `+ o` 满天飞 |
| 散列与高度场 | `SceneKit.rand` 调用点（冒险系 81 处）、`advHeightAt`（:224-229）、树家族 | **一律内容坐标**：冒险系自有 `advContentRand(x, z, salt)`（= `SceneKit.rand(x − o.x, z − o.z, salt)`）；`advHeightAt` 以内容坐标采样；树家族传 `org` | 核区平移等价（§4.5）只有散列平移不变才成立 |
| 固定坐标场地 | 坦克 `TANK_RANGE`（tank-range.js:21-27）、数学岛 `MATH_WORLD`（math-build-world.js:43-45）、跳一跳（hop-world-core.js:46-47）、指挥官（robot-world.js:193-194 / :246） | **注入原点**：场地中心 = `64 + o` | 场地尺寸不变、整体居中 |

逐字段显式是硬要求：表里混着非坐标数值（`r`、`size`、`y`、`topY`、远征图的满跨度 x 范围），平移 helper 不得按「所有数字」扫。

### 4.3 尺寸档开发开关（config.js）

```js
const WT_SIZES = [160, 240, 320, 480];
const WT_SIZE = (() => {/* ?wtSize= 选档, 重载生效; 缺省/非法回 160 */
  try {
    const m = /(?:^|[?&])wtSize=(\d+)/.exec(location.search || '');
    const v = m ? parseInt(m[1], 10) : 160;
    return WT_SIZES.indexOf(v) >= 0 ? v : 160;
  } catch (e) {
    return 160;
  }
})();
const NCX = WT_SIZE / CHUNK; const NCZ = NCX;
```

- 读法仿 `IS_TOUCH`（config.js:18-25）的 try/catch：boot.test.js 的 vm 上下文没有 `location`。
- 用正则不用 `URLSearchParams`：vm 上下文默认没有这个全局，静默回 160 会让装具失真。
- `WT_SIZE` / `WT_SIZES` 只喂 `NCX` / `NCZ`；无参数路径逐字节不变。

### 4.4 非默认档存档隔离（与开关同一张卡，原子）

**缝 = `SyncDB.slot` 的 storage 注入点**（js/sync.js:84-89）。`WT_SIZE !== 160` 时：

- `slot()` 不调 `registerSyncKeys`（键不注册 → 不吃服务器镜像回填、不推送），改挂会话内存 storage；
- `SyncDB.get / set / remove` 同步内存化，`init()` 不发 fetch，`push()` 空转。

效果：一个缝隔离全部槽，模式文件零改动；会话内重进模式仍能重放自己的改动（内存槽保留上次 payload），开发档手玩不被「一退出就丢」打扰；
体验馆的还原目标陷阱（`showroomDevRestore` 还原到 `advStoreDefault`，modes/showroom.js:92-97）自然消解——`advStoreDefault` 的槽本来就是内存槽。

对比过的另一条路（把 `advStore` 整体换成 `mkShowroomStore` 骨架）：要在 adventure.js 装载期引用一个在其之后加载的工厂，
且体验馆 store 的 payload 政策是「篡改档」，不是我们要的语义。否决。

「demo 不触真实存档」（spec §4.8-8）由这条缝整体满足，不限于带坐标的槽。

### 4.5 嵌套不变量

- **(A) 核区平移等价**：家园图全量 `advBuildWorld`，x ∈ [32,128) × z ∈ [24,128)（内容坐标）逐块、逐 y 满足
  `世界_S(x+o, z+o) === 世界_160(x, z)`。该矩形不含 160² 的四条带足印，带足印在新图上是新区。
- **(B) 带等价**：沿用 T-W1 的装具；高度场改内容坐标后去掉桩再跑全地形版。
- **新区足印不越核**：新区生成物（含树冠半径）不得写进 (A)——否则近圈的新树会从核区边界外伸进核区。
- **跨在 160² 带足印上的核 POI 随核走**：花田 (72,126) r11、南池 (98,132) r5、松林 (122,28) r15、石阵 (126,106) r6 的足印伸进了 160² 的带。
  它们是内容表，平移后离开新带，新带在这些位置比 160²「干净」——属预期。所以带等价只在纯带建场下断言，不拿全图去套。
- **「取前 N」清单的定义域漂移**（`advTreeSpots` :532-545 等）：候选域变大后，160² 的前 N 不再保证仍在前列。
  保序条件是 N 只增不减且原候选仍是候选；N 的取值归分带参数槽（§4.6），W1c 细化时定。

核区哈希阈值保留字面量写法，不要在改造时顺手重构成派生表达式——浮点运算序一变，逐块等价就破。

### 4.6 分带最小生成

- 参数槽 `ADV_NEWLAND`（集中一处、带默认值）：近圈 / 远圈的宽度或半径、各带密度、屏障参数。
- **默认值是工程线临时样例**，不是需求值：W1-3（demo ② 样例观感）定稿后回填，回填不判需求变更（§8 ③）。
- 新区 = 内容核与新边缘带之间的环带，四向宽 o；复用现有生成规则（地层、散布、树家族），不新增内容类型。
- 最外地形屏障的最小实现：主题带本身已是视觉屏障（山脊 / 沙丘 / 深水 / 栅栏），补的是带内缘之前的一圈地形起伏，让边缘不是「地面突然断掉」。

### 4.7 固定坐标模式

四个模式都只需一个数——场地中心。`64 + o` 在「居中」布局下恒等于 `WORLD_W / 2`。取哪个通道见 §8 ⑥。

坦克演习场的 `127`（tank-range.js:288-289，128×128 草海）是 160² 现网潜伏缺陷：实测 y = 12 层 16,384 格草、9,216 格空气，
东 / 南各 32 格无地面。原样平移后四边都成无地面带。修它会改默认档输出，须授权或另立缺陷票（§8 ⑤）。

### 4.8 跨区连接件：东向主路

现状（160² 实跑）：家园核东段主路止于内容 x = 108（`ADV_PATH` :174）；x 109..131 两行 46 格里没有任何路面材质
（35 格草皮顶、11 格被路边树冠覆盖）——现网就是一段断口；东带土斑 132..135、石板 148..156（:1472-1485）。
大图上核内路段平移到 108+o，东带整体贴新边，两者之间是宽 o 的环带。

推荐做法：**只铺新增段 [132+o, W−28)**（材质同东带主径），160² 的 23 格旧断口原样保留——严格不变量优先。
是否在 M > 1 时顺手补铺旧断口见 §8 ④。

### 4.9 远征图与维度的贴边件

三张远征图的回程门是贴边件：沙漠 (58, 3) 北缘、雪原 (58, 155) 南缘、沼泽 (154, 70) 东缘（adventure-maps-core.js:56 / :74 / :90）。
它们要的是同一条规则「离边距离不变、沿边 + o」，建议 W1c 细化时把 `advEdgeGeom` 的输出扩到这些件（权威表加每场景一节），
不要在 maps-core 另写一套换算。下界门 (24, 24)、副本裂隙门 (76, 69)、小镇回程线 `ADV_TOWN_RETURN_Z = 132`
（modes/adventure.js:3241，「核心区南界 z127 外 5 格」）都是相对内容的内件，随核平移——读法待确认（§8 ②）。

### 4.10 否决的方案

**引擎层平移帧**（在 getBlock / setBlockRaw 或 `loadScene` 外包一层平移）。五条理由：

1. `getBlock` 是全游戏最热路径（voxel.js:21-23 的演进史就是在为它省开销），帧的代价落在每一帧而不是建场那一次；
2. 带在 `advBuildWorld` 内建（:1856），帧包在 `loadScene` 外会连带一起平移，包不住「核平移、带贴边」；
3. journal replay 与建场同在 `loadScene` 链里先后发生（adventure.js:2639 等四处、build.js:420），重放的是存档里的世界坐标，不得被平移；
4. `setBlockRaw` 无界检查且越界会回卷（§1.3），帧算错一次不会报错，只会污染对侧；
5. 引擎不得知道玩法布局（conventions §1.6）。

**逐个改写字面量**：否决理由见 §2.9 第一行，对冒险系 81 处 `SceneKit.rand` 与建造 834 个 token 同样成立。

---

## 5. T-W1c 卡骨架（细化时重排，编号非承诺）

| 卡 | 目标 | 要点 |
|---|---|---|
| W1c-00 | 细化（architect 追令）+ 基线锁扩面 | 出施工级设计；160² 快照锁从七场景扩到其余模式（竞技场、坦克、数学岛、指挥官、建造两场景、体验馆；专注训练营无场地） |
| W1c-01 | **开关 + 存档隔离（原子卡）** | config.js 开关 · sync.js 内存化 · 装具改走 `location.search`；隔离不得晚于开关合入 |
| W1c-02 | 内容帧 + 家园核平移 | 常量表装载期派生 · `advContentRand` · `advHeightAt` 内容采样 · 树家族传 `org`；不变量 (A) 先红后绿 |
| W1c-03 | 分带最小生成 + 参数槽 | `ADV_NEWLAND`；新区足印不越核；近圈 / 远圈两档密度可辨 |
| W1c-04 | 东向主路延伸 | 新增段 [132+o, W−28) |
| W1c-05 | 远征三图 | 图常量派生 · 三扇回程门贴新边 · 地形高度场内容采样（adventure-maps-core.js:149 / :269） |
| W1c-06a / 06b | 下界 / 副本 · 小镇 | 维度表装载期派生（满跨度字段按世界尺寸派生而非 +o）；小镇两表 + 回程线 |
| W1c-07 | 建造模式帧 | 两场景建场入口注入内容帧；旧作平移后完整 |
| W1c-08a / 08b / 08c | 数学岛 + 指挥官 · 坦克 · 体验馆 | 原点注入；场地尺寸不变；体验馆表与 `showroomLootChest`（modes/showroom.js:109-118）的定点 |
| W1c-09 | 收口 | 对位断言（见下）· 开关纪律走查 · GLOSSARY 增三词条（计数 53 → 56）· 开发档建场时长留痕 |

**对位断言**（W1c-09，开发档 320² / 480²）：

- 东向主路从 132+o 连续铺到门楼前（旧断口段除外）；
- 四向门落在各自带内，且与 T-W1 纯函数输出一致；
- 出生点到各门回家落点的 BFS 可步行性（脚下实底、头顶两格空气、允许一级台阶；东向另测到触发线那一格）；
- 竞技场中心 = 图心；四个固定坐标场地中心 = `64 + o`、尺寸不变。

**矩阵与时长**：480² 全量建场单跑 ≈3.8 s（开发机实测），全矩阵只跑家园 + 一张远征图；240² 必进矩阵（非 16 对齐偏移）。
开发档建场时长按尺寸逐档记进回执，供 T-W2d。

**T7 防呆线不动**：产线默认尺寸没变，钉测照旧，不为开发档调阈值。

---

## 6. 契约名冻结

下列名字被 T-W1c / T-W2b / T-W2c / T-W4 按名消费，改名 = 断链：

| 名字 | 落位 | 含义 |
|---|---|---|
| `advContentOffset(W, D)` | adventure-core.js | 内容偏移唯一出入口 |
| `ADV_O` | adventure-core.js | 装载期 `{x, z}` |
| `ADV_EDGE_BASE` | adventure-core.js | 160 基准权威表 |
| `advEdgeGeom(W, D, base?)` | adventure-core.js | 纯函数 |
| `ADV_EDGE_GEOM` | adventure-core.js | 装载期几何对象（含 `homeGates`） |
| `advEdgeFrame(dir, g?)` | adventure-core.js | 带帧 |
| `WT_SIZES` / `WT_SIZE` | config.js | 白名单 / 当前档 |
| `wtSize` | URL 参数 | 开发专属入口 |
| `ADV_NEWLAND` | adventure-core.js | 分带参数槽 |

160² 门表基准（只许出现在权威表与回归锚夹具）：北 (58, 23) · 南 (54, 128) · 西 (31, 70) · 东 (156.5, 72.5)。

---

## 7. ADR 建议

落笔归属与编号按 conventions §1.11 与 spec §4.6（需求线落笔、派令方把关；编号落笔时目录实查，不复用、不撞号）。
现存最大号 0021，另有未跟踪的 0022（T-W0 取舍原则）——建议 0023 / 0024。

| # | 拟名 | 落笔时点 | 决策 | 为什么够格（不可逆性） |
|---|---|---|---|---|
| X1 | 内容偏移 o 的单一权威与消费纪律 | T-W1 合入前 | o 只由 `advContentOffset` 定义、不落盘；离边距离恒定、沿边位置 = 内容坐标 + o；沿边周期与散列函数的自变量是内容坐标 | T-W3 迁移一旦按此规则发布，改规则会让已迁移的档二次错位；T-W2b / T-W2c 的 demo 锚点也建在它上面 |
| X2 | 外扩·居中走内容坐标系 | T-W1c 合入前 | 所有场景以内容坐标书写，平移只发生在建场入口的缝上（表装载期派生 / 建场入口内容帧 / 散列原点）；引擎层保持纯世界坐标 | 这是此后每个新场景、新模式的书写规则；两边都积累了内容之后再换坐标系，成本是全量重写 |

**明示不立**：边缘几何权威本体（可逆，spec §4.6 已裁「边界外移可逆、不立」）· 开关参数契约（开发专属，可改名）·
分带参数槽（可迁移）。

---

## 8. 退回项（转需求线）

| # | 事项 | 现状 | 建议 |
|---|---|---|---|
| ① | T-W1 票面「五处」的覆盖缺口 | 判据类副本实为 7 处（§1.1 #5–#11），另有 mode 层话术分向 1 处（#12）与带内建场件 44 个声明；验收未探屏障件、妆点、树禁区、主题带是否跟随 | 票面要求 6 与验收「同源可证」补上这几类；量级改「中」 |
| ② | 小镇 / 下界 / 副本「同上」的读法 | 三者没有贴边件；镇回程线 132 是「核心区南界外 5 格」，是内件 | 确认「全场景随核平移」；spec §2.2.5 该行写明 |
| ③ | 分带参数默认值的归属 | W1-3 是 T-W2b 的 blocking，不是 T-W1c 的 | 确认 T-W1c 用工程线临时样例、W1-3 定稿后回填不判需求变更 |
| ④ | 东向主路的旧断口 | 160² 现网 x 109..131 两行 46 格无路面材质（35 格草皮顶、11 格被树冠覆盖，§4.8） | 推荐保留（严格不变量优先）；若要 M > 1 补铺，须写成不变量的例外 |
| ⑤ | 坦克草海 `127` 字面量 | 160² 现网潜伏缺陷：东 / 南各 32 格无地面（§4.7） | 另立缺陷票，或授权 T-W1c 仅在非默认档铺满 |
| ⑥ | 固定坐标模式 / 建造取 o 的通道 | 票面要求「消费 o 出入口，不另写一份公式」；这五个场地只需要图心，`64 + o ≡ WORLD_W / 2` | 二选一：按图心恒等式实现并加恒等钉测（零跨模式依赖）；或直连 `ADV_O`（5 个模式文件对 adventure-core 新增调用期依赖，相应测试装具先装冒险核心导出）。我倾向前者 |
| ⑦ | GLOSSARY :437「传送门阵」词条 | 写着回家落点字面值 (60.5,26) / (56.5,126) / (34,72.5)，不在 T-W1 改写名单内 | 需求线定是否并入「改写两条」 |

**票面外发现（建议随 T-W1，经理定）**：`advMineHardText`（js/modes/adventure.js:3830-3837）在 `advEdgeProtectedAt` 命中后，
用 `z <= 31` / `z >= 128` / `x <= 31` 三个阈值挑分向话术——mode 层的又一份带缘副本。票面「mode 层两个调用点不用动」
指的是 :3202 / :3207，不含这一处；现状在大图上靠过宽阈值碰巧对。改法：adventure-core.js 加纯函数
`advEdgeProtectedDir(x, y, z)`（返回方向词或 null），mode 层只剩「方向词 → 话术」映射，约 6 行；文案骨架不动（R8）。

---

## 9. 给 T-W3 的约束（只识别，不设计）

- 档内新增的尺寸档是真源，o 是派生量、不落盘；迁移不得把 o 写进档。
- 带坐标的存档键起点清单（T-W3 实查补全）：`edits`（"x,y,z" 键）· `pos` · `furnaces` · `campfires` · `oreRegen`（`'<场景>:x,y,z'`）·
  `golems` · `denMobs` · `denPos`。
- **索引型键**（`livestock.dead`、`pumpkinRegen` 等）依赖一条不变量：初始清单在任意尺寸下与 160² **同序同值**。
  这直接约束 T-W1c 的新区生成——新区新增的牲畜 / 南瓜点只能追加在初始清单之后，或不在开发档新增。
- y 不变（`WORLD_H` 不动，T-W1c 要求 9）；七个冒险场景共用同一个 o。
- **replay 越界必须显式拒绝，不得静默重放**：`setBlockRaw` 无界检查，越界键会落到别的列或别的层（§1.3）。
  迁移后的重放入口要带界检查，界外键计数并留痕，不丢档。
- `_v:2` 升版须幂等；迁移失败不丢档（spec §4.8-7）。
- T-W2d 的 demo 量测在内存档上做，**验证不了迁移**。

---

## 10. 派主时必写的陷阱

**装载与依赖**

- `require` 缓存：adventure-core.js 一个 Node 进程只能实例化一个尺寸。多尺寸断言按源码 vm 装载，或一尺寸一测试文件。
- vm 域摊平门面（conventions §7.1-1）：vm 内对象与宿主 `deepStrictEqual` 必假红，先 JSON 往返或逐字段比。
- `module.exports` 是手工清单：新符号要加进去；漏加的症状是某个装具 ReferenceError——修装具，不加回退表。
- 门表改装载期派生后，先 `require(adventure-maps-core.js)` 的 6 个装具必须已挂 `ADV_EDGE_GEOM`（§1.5 列了行号）。
- config.js 读 `location.search` 必须 try/catch（boot.test.js 的 vm 上下文无 `location`）。

**带帧改造**

- `advBuildEdgeBands` 必须保持可赋值的顶层函数声明（T7 钉测在 vm 里覆盖它）；帧每次建场建一次，不进逐格循环。
- `Math.min(9, floor(x/16))` 这类 160 基准夹紧靠跨尺寸等价测试暴露，不靠读代码——240² 必须进矩阵。
- 负索引一律 `Math.floor`；`a % 3 === 0` 对负数成立（−3 % 3 是 −0，`=== 0` 为真），不必特判，但别改成位运算。
- 建场与判据的沿边周期必须同相位：建场算内容坐标 `a`，判据算 `z − o`。
- SceneKit 树家族越界守卫在家族内核（`skInWorld`），`SceneKit.fill` 没有守卫——帧算错不会报错，靠越界写哨兵兜。

**测试纪律**

- 零变化锁没有红，是绿 → 绿；用「翻转一格哈希必变」自证有牙，不要为了凑红去改被测行为。
- 新接口的红因是 TypeError / ReferenceError，回执里如实写「装具炸，非断言红」（conventions §7.4）；BUG-1 各行必须是 AssertionError。
- 自检脚本必须打印匹配计数；探针写成临时文件再跑，不内联。
- 带等价要把高度场桩平、把 POI 引用预演平移，否则比的是高度场与内容表，不是带逻辑。
- T7 复核协议：`T7_PERF=1`、同机同日对照、先复核基线再判回归、不硬调阈值。T7 读数有漂移（今天四轮 0.776–0.797）。
  独立 context 里覆盖 `advBuildEdgeBands` 后不可复用同一个 context 跑第二轮。

**T-W1c**

- TOWN_MAP 类大表混着满跨度字段与非坐标数值：满跨度字段按世界尺寸派生，非坐标数值不平移，helper 逐字段显式。
- 体验馆还原目标：选了 `SyncDB` 缝之后陷阱消解，但仍留一条钉测（非默认档下 `showroomDevRestore` 后槽仍是内存槽）。
- 「取前 N」清单在定义域变大后会漂移（§4.5）；索引型存档键要求初始清单同序同值（§9）。
- 性能 / 内存数字必带口径：开发机 vs iPad 5、实测 vs 内插、MiB vs MB。iPad 5 零实测。
- 引用审计只引归位路径 docs/world-tuning-deepening-audit.md，不引会话私有目录下的原路径。
- 红线速记（经理驾驶断点 §6）：T14 三钉 T-W5 前不动；T-W3~T-W6 不预实施；设计异议退回需求线。

---

## 附录 A · 探针方法与读数

全部脚本在仓外 `C:\Users\user\AppData\Local\Temp\opencode\`，只读仓库，未落任何仓内文件。

**A.1 字面量计数**（`wt-arch-count.js`）。去块注释与行注释 → 正则 `\b\d+(?:\.\d+)?\b` 取数值 token → 剔除 ≥1000 →
「行」= 含至少一个 token 的代码行。`FN=1` 时按顶层 `function` / `const` 声明切段。输出见 §1.2；
T-W1c 相关文件的整文件读数（token / 行，上界口径）：build.js 834 / 191 · town-map-core.js 1224 / 288 ·
town-npc-anchor-core.js 150 / 35 · adventure-dims-core.js 660 / 179 · adventure-maps-core.js 311 / 146 ·
showroom-core.js 231 / 85 · tank-range.js 255 / 89 · math-build-world.js 243 / 145 · math-world.js 200 / 95 ·
robot-world.js 110 / 71 · hop-world-core.js 74 / 40。

**A.2 越界回卷**（`wt-arch-probe-replay-oob.js`，8×8×8 世界装载 voxel.js 与 world-journal-core.js，走真实 `replay` 与生产适配器）：
`MATCH 15/15`。首版探针的期望值算错过一次（把 x = −1 的落点猜成 (W−1, y, z)），实跑纠正为 (W−1, y, z−1)——
§1.3 的表以实跑为准。

**A.3 T7 协议复测**（`wt-arch-probe-t7.js`，装载清单与 test/adventure-core.test.js:3036-3040 一致，采样口径与 :3044-3071 一致，
额外打印实值）：读数见 §1.4。同一 context 内第二轮起禁带覆盖仍在生效（ratio ≈ 0），所以每轮用独立进程。

**A.4 调用面计数**（`git grep -c`）：`SceneKit.rand(` 在 adventure-core.js 68、adventure-dims-core.js 7、adventure-maps-core.js 5、
modes/adventure.js 1、modes/build.js 4、tank-range.js 4、prefab-kit.js 2；树家族成员调用点全仓 21 处；
`SceneKit.heightAt(` 3 处（adventure-core.js:227、adventure-maps-core.js:149 / :269）。

**A.5 160² 基准值核对**（`wt-arch-probe-b160.js`，装载清单同 A.3，建家园图后直读）：`MATCH 9/9`——
B1 / B2 / B3 / B4 / B5 / B6 / B9 / B10 的 160² 值与 §2.8 表一致，另确认 `advTreeBlocked(80, 80)` 在现网即为 true（广场）。
东向主路沿线的列顶块分布也由这条探针打印（§4.8 的数字）。

## 附录 B · 行号锚点（main @ 080b9d6，2026-11-24）

| 文件 | 锚点 |
|---|---|
| js/adventure-core.js | :111-223 家园核常量表 · :224-229 `advHeightAt` · :502-531 `advTreeBlocked`（:507 带排除）· :791-810 带段头注（:803-805 落位坐标口径）· :842-846 开间与矮墙常量 · :847-860 触发线 · :862-871 引导区 · :935-961 天 / 雾 · :973-989 `advEdgeRewrite` · :1004-1178 北 · :1180-1339 南 · :1341-1453 西 · :1455-1647 东 · :1649-1824 四角 · :1826-1835 `advBuildEdgeBands` · :1837-1863 `advBuildWorld` · :1878-1937 不可挖 · :1939-1947 禁放 · :1980-1987 主题带 · :3775 起 `module.exports`（:3818-3825 边缘符号） |
| js/adventure-maps-core.js | :55-100 三图常量（:56 / :74 / :90 回程门）· :149 / :269 高度场 · :511 方向映射 · :570-575 `ADV_GATE_FACE` · :586-593 `advMapArriveAt` · :602-630 门表与 `advHomeArriveGate` |
| js/modes/adventure.js | :231 / :303 / :309 三个槽 · :351 journal · :489-515 `advStoreDefault` · :2639 / :2700 / :2779 / :5575 replay · :3202 / :3207 边缘判据调用点 · :3241 镇回程线 · :3807-3843 `advMineHardText`（:3831-3833 阈值） |
| js/scene-kit.js | :35-38 `skTrunkH` · :43-45 `skInWorld` · :58-128 树家族 · :129-135 `rand` · :141-173 `heightAt` |
| js/voxel.js | :28 / :35 / :36 / :48 四平面 · :58-62 `getBlock` · :63-66 `setBlockRaw` · :72-76 `setFluidLv` |
| js/world-journal-core.js | :60-70 `replay` |
| js/sync.js · js/save-slot.js | sync.js:84-89 `slot` · save-slot.js:16-58 `mkSaveSlot` |
| js/config.js | :7-12 尺寸旋钮 · :18-25 `IS_TOUCH` 防御读法 |
| js/world.js | :605-611 `loadScene` |
| 固定坐标场地 | tank-range.js:21-27（:288-289 草海）· math-build-world.js:43-45（:522 中心）· hop-world-core.js:46-47 · robot-world.js:193-194 / :246 |
| js/modes/build.js | :125 `buildGrassField` · :141 / :232 两场景 · :380 / :390 槽与 journal · :420 replay |
| js/showroom-core.js · js/modes/showroom.js | core:467-519 `mkShowroomStore` · mode:79-97 装配与还原 · :109-118 奖励箱定点 |
| 测试 | adventure-core.test.js:17-54 装具 · :617 带建场 · :925 门墩 · :3027-3075 T7（spec 写的 :3015-3028 已漂）· :3079 / :3094 / :3139 T8 与 T-SEAM · :3392 T11 · adventure-maps-core.test.js:24-40 装具、:248-282 门表 |
| GLOSSARY.md | :9 一览计数（52）· :437 传送门阵 · :440-442 边缘传送 · :444-446 触发线 |
