# 深模块审计报告 · 方块比例精致化 × 地图扩容（world-tuning）

> 生命周期：分析快照（只读审计）——2026-11-24 归位 docs/（world-tuning T-W0 同批入册）；正文、数字与附录 A 探针脚本自源件零改动
> 派令：scrum-master，2026-11-23｜审计基线：main @ 080b9d6c｜性质：**只读审计，零代码改动**
> （量化探针在仓库外运行；NCX/NCZ 只在内存源串上替换，脚本见附录 A，可复现）
> 读者：scrum-master（挑选项）/ analyst-manager（选中项立票）/ PO（取舍）。本文自足，不依赖任何会话。
> 词汇依 codebase-design：module / interface / seam / adapter；模块名依 GLOSSARY.md。
> 性能基准：**iPad 5（A9）**——PO 口头「iPad 2」是误称，已当面更正。
> 本文只出报告：不拍产品决策、不做技术选型。LOD 复活是需求线在途的选型，**不是本文候选**；候选 B 只标注插槽位置。

## 0. 一页结论

**候选 7 条，最高档 2 条（A、B）。** 2 条无门控（E、D），1 条门控只定范围（A），4 条门控决定做不做（B、C、F、G）——门控全是需求线的问题，不是工程问题。

**中央问题的答案**（「怎么加深能让爆炸半径变小、让调参变成一行常量」）：

1. **「一行常量」今天只对「被当作循环上界 / 数组长度消费」的常量成立**（CHUNK：4 文件；VIEW：单消费者。WORLD_H 基本如此，仅有的内容锚点已有单点登记，见 §5）。
   常量一旦参与**内容几何**（带在哪、门在哪、落点在哪），内容就自带一份「边缘在哪」的手抄。
   实测：NCX/NCZ 拧到 20，南带滞留在图中部、南触发线与南门相距 191 格（§1.2）。
2. **「方块缩放」今天连常量都不是**：「1 格 = 1 世界单位」是全仓隐式恒等，没有一处写下来，所以没有一处可以改（候选 C）。
3. **加深的手法是「让一份知识只有一个归属模块」**，不是加层：边缘几何归 AdventureCore 的一张表（A）、
   驻留决策归一个纯策略核心（B）、档位参数归一张表（E）、方块形状只留 MeshCore 一份（D 是删镜像）。

**最硬的数字**（开发机 Node v24 / Windows 口径，**非 iPad 5 真机**；口径与局限见 §1.1）：

| 家园图 | 160²（现网） | 320² | 640² |
|---|---|---|---|
| 常驻三角 / 网格数 | 195,816 / 156 | 606,050 / 496 | 2,156,556 / 1,776 |
| 显存估算 | 17 MB | 53 MB | 189 MB |
| 同屏锥内三角 / chunk | 53,800 / 30 | 170,956 / 118 | 270,910 / 220 |
| 同步建场阻塞（主线程） | 0.68 s | 1.96 s | 6.8 s |
| 四体素平面 | 4.7 MB | 18.8 MB | 75 MB |
| far=240 内的 chunk（玩家在图心） | 100 / 100 | 400 / 400 | 788 / 1600 |

**与需求线纸面账的对账**（§1.4）：三处实质出入，方向一致——内存墙与建场墙都比 `.scratch/world-tuning/performance-scaling.md`
的工作估算远一档（该文「320² 逼近红线、建场 ~6 s」；实测 53 MB、1.96 s）。该文自标未实测；这些是开发机口径的补测，不替代真机钉测。
需求线正在写 spec，这条有时效。

## 1. 爆炸半径实测

### 1.1 口径

- **常量消费面**：`git grep -c`（按行计；图谱不索引顶层 const 全局，故不用图谱）。
- **量化探针**：独立 vm 按 index.html 顺序装载 19 个引擎件，建真实地图 → `LightCore.computeAll` →
  全 chunk `packChunkData` + `MeshCore.meshChunk`（与 mesh-worker.js 同一代码路径），统计顶点/三角/网格。
  建场/光场/网格化耗时、三角/网格数为**实测**；以下三项是**推算**：
  - 显存 = Σ(色通道 44 B/顶点 + 图集通道 40 B/顶点) + 12 B/三角——公式对照 world.js:434-450 的属性布局
    （position3+normal3+color3+aSky1+aBlock1 = 11 float；图集通道 uv2 代 color3 = 10 float；索引 Uint32）。
  - 「锥内」= 玩家在图心、far=240 内、水平 ±50° 扇区的 chunk 三角和，是横屏视锥的粗上界（忽略纵横比/遮挡）。
  - 四平面 = W×D×H×4 字节。
- **未测**：iPad 5 真机的一切；开发机到 A9 的倍率未知。

### 1.2 NCX/NCZ 旋钮实验（候选 A 的核心证据）

js/config.js:8-9 声明：「走本旋钮即设计预留的扩容通道——既有内容坐标零改动」。探针只把这两个数拧大，其余不动：

| 探针点（家园图） | 160² | 320² | 640² | 读法 |
|---|---|---|---|---|
| 北带 z=2 地表 | 覆雪树叶* | 雪块 | 雪块 | 北带跟到新北缘 ✓ |
| 西带 x=2 地表 | 泥土 | 泥土 | 泥土 | 跟到 ✓ |
| 南带 z=140 / z=155 | 沙子 / 沙子 | 沙子 / 沙子 | 沙子 / 沙子 | **南带滞留 z∈[128,159]** |
| 新南缘 z=D−3 地表 | 沙子 | 草地 | 草地 | 新南缘无带 |
| 新东缘 x=W−3 地表 | 石砖 | 草地 | 草地 | **东带滞留** |
| 图心 (W/2, D/2) | 圆石（广场） | 草地 | 草地 | 内容核留在原 128 区 |
| 南门离南缘 | 31 格 | **191 格** | **511 格** | 门滞留 |
| 东门离东缘 | 2.5 格 | **162.5 格** | **482.5 格** | 门滞留 |
| (W/2, D−0.5) 的越线触发 | south | **south** | **south** | 触发线跟到新南缘——**与门/带脱钩** |

\* 160² 该点被树冠覆盖，带仍在。

**结论**：「零改动」是真的——正因内容不动，带和门不跟边缘走。北/西两向碰巧用原点侧小数值写的，所以跟随；
南/东两向写的是 128 区时代的绝对值，所以滞留。而南触发线用的是 `WORLD_D - 1`，所以**玩家在新南缘的空草地上会被传送**，那里既没有门也没有带。

历史印证：2d76b48（128→160 扩容）共 12 文件 +374/−64，其中 adventure-core.js 250 行、config.js 8 行、voxel.js 3 行（注释）。
引擎侧几乎免费，爆炸半径全在内容锚点。

### 1.3 扩容的三条成本轴（都 ∝ 面积，归属的缝不同）

| 成本轴 | 160² → 320² → 640² | 哪种手段管用 |
|---|---|---|
| ① 常驻网格：显存 + 挂载数 | 三角 3.1× → 11.0×；网格 3.2× → 11.4× | 候选 B（驻留策略） |
| ② 体素平面 + 同步建场阻塞 | 平面 4× → 16×；建场 2.9× → 10.1× | 候选 F；渲染侧任何手段都**不**解决 |
| ③ 同屏可见量 | 锥内三角 3.2× → 5.0×；锥内 chunk 3.9× → 7.3× | 候选 B（决定 30fps 红线） |

三条旁证：

- **内存**：640² 全图常驻 ≈ 显存 189 MB + JS 侧同量级类型化数组（three.js BufferAttribute 持有原数组，r128 通例，未在本仓实测）
  + 平面 75 MB ≈ **450 MB**，超研究稿的工程目标 ~300 MB（docs/ipad5-performance-research.md:76；该目标值是本仓建议值，非 Apple 数值）。
  320² 同口径 ≈ 125 MB；160²（现网）≈ 39 MB。
- **建场阻塞**：`loadScene` 的 `buildFn()` 同步跑完整图（world.js:605-611）。320² 单跑 1,961 ms，
  已越 T7 性能钉的防呆线 1,500 ms（test/adventure-core.test.js:3024；单跑非中位，须按 `T7_PERF=1` 口径复测）。
- **T14 的退役前提到 320² 仍成立**：docs/world-edge-tickets.md:295 的理由是「full 环几乎覆盖全图」。
  图半对角线 113 / 226 / 453 对 far=240——边长 ≤339 时从图心恒见全图，640² 才只剩 49% chunk 在 far 内。

其余三图在 160²（沙漠/雪原/沼泽）：三角 146k / 149k / 141k，网格 103 / 100 / 109，显存估算 12.3–13.1 MB，均全图在 far 内。家园图最重。

### 1.4 与需求线工作估算的对账

需求线在写的 `.scratch/world-tuning/performance-scaling.md`（2026-11-23 15:39 版，自标「工作估算 / 未实测」，§5 列了数据缺口）
与本次实测有三处实质出入，**方向一致：墙比纸面账远一档**。下表是开发机口径的补测，不替代 iPad 5 真机钉测。

| 项 | 需求线工作估算 | 本次实测（开发机 Node，单跑） | 差因 |
|---|---|---|---|
| 网格显存基线 M（160²） | 「数十 MB」，取自设计稿预期（docs/ipad5-performance-design.md:113-115；performance-scaling.md:47） | **17.2 MB** | 两边每 quad 字节公式一致（solid 200 B / 图集 184 B）；设计稿是预期值，此前没人量过 |
| 320² 网格显存 | 4M →「逼近红线」（:53） | **53 MB**；加 JS 侧数组与四平面 ≈125 MB，约 ~300 MB 目标的四成 | M 实测偏小；新增区是素地形，增幅次线性（3.1× 而非 4×） |
| 480² 网格显存 | 9M →「必超」（:54） | 未测；按 320²→640² 实测斜率内插 ≈110 MB，加 JS 侧与平面 ≈265 MB → 落在「逼近」档 | 同上。实测的「必超」档是 640²（≈450 MB） |
| 建场时长 320² / 480² | ~6 s / ~13.5 s（:88-89） | **1.96 s** / ≈4 s（内插） | 其表内数值 = 1,500 ms × 面积倍数，即以 T7**防呆线**为基线外推；T7 实测中位是 655 ms（test/adventure-core.test.js:3021） |
| 每帧提交上限 | 480² 站图心「≈700 chunk → ≤~2800 draw」（:68） | 640² 站图心 ±50° 锥内 **220 chunk** | 其数按 360° 全向视盘算；chunk 网格没关视锥剔除（world.js:453-456 未设 `frustumCulled`，three.js 缺省逐对象剔除），实际只提交视锥内 |

**对结论的影响**（只报事实，取舍归需求线与 PO）：

- 该文「320² 逼近红线、480² 必超」是按 M = 数十 MB 的上沿推出的。按实测 M，内存墙落在 480² 一带、640² 必超。
- 按实测，320² 最先触到的**既有量化线**是建场防呆线（1.5 s），不是内存。（防呆线是回归 Tripwire，不是设备极限。）
- 该文「瓶颈序：内存 > 建场时长 > 帧率」的排序依据需要重算；帧率一项两边都是零真机数据，无法排序。

**这组数字的边界**：

- 新增区目前是素地形。若填满与今天核心区同密度的内容，显存回到线性：320² ≈ 69 MB、480² ≈ 155 MB——320² 仍不到红线四分之一，480² 过半。
- JS 侧类型化数组常驻是按 three.js r128 行为推断；驱动对齐/后备放大未计（该文 §5 同样未计）。
- iPad 5 零实测。**「必须实机钉测」的结论不变**，变的只是纸面账里各档的落点。

## 2. 候选清单（按价值排序）

| # | 候选 | 价值 | 代价 | 门控 |
|---|---|---|---|---|
| A | 边缘带/门的坐标锚定缝 | 高 | 小–中 | 轻：只定范围——需求线定「带/门是否跟到新边缘」 |
| B | 驻留/绘制策略缝 | 高 | 中 | 需求线选型 + PO 对退役钉的态度 |
| E | 性能分档 → 参数表 | 中 | 小 | 无（随 B 做最划算） |
| C | 格 ↔ 世界单位换算缝 | 高（条件） | 大 | 仅「网格细化」读法成立 |
| D | 高亮框形状镜像（遗骸） | 低 | 很小 | 无 |
| F | 体素存储的尺寸与布局 | 中（条件） | 中–大 | 扩容范围与目标尺寸 |
| G | 贴图 texel 密度 | 低 | 小 | 仅选「提高贴图分辨率」时 |

### A · 边缘带/门的坐标锚定缝

**证据**

- js/adventure-core.js:1174 北带 `advEdgeRewrite(0, WORLD_W-1, 0, 23, …)`｜:1336 南带 `(0, WORLD_W-1, 128, 159, …)`｜
  :1448 西带 `(0, 31, 0, WORLD_D-1, …)`｜:1472-1596 东带各件（x 132..159）
- js/adventure-core.js:847-860 `advEdgeTransitDirAt`：北/南/西 = `z < 1` / `z >= WORLD_D-1` / `x < 1`（边缘相对）；东 = `x >= 157`（绝对）
- js/adventure-core.js:862-871 `advEdgeHintAt`：`z <= 18` / `z >= 140` / `x <= 22`（全绝对）
- js/adventure-core.js:1878-1916 `advEdgeProtectedAt`：`x === 154` 等绝对值
- js/adventure-maps-core.js:611-624 `ADV_HOME_EDGE_GATES`：绝对 px/pz；:606-607 注释自述与带矩形「同源口径」——同源靠约定，不靠代码
- 探针 §1.2；git 2d76b48

**因果假设**：「边缘在哪」这份几何知识没有归属模块，散在带矩形、触发线、引导区、门表、保护判据五处，各手写一份。

**提议**：在 AdventureCore 内立一份边缘几何权威（每向的带深 + 门离边距离、沿边偏移），一个纯函数收 (W, D) → 世界坐标矩形。
带矩形、触发线、引导区、门世界坐标、保护判据全部改从它派生。mode 层只有 2 个调用点（js/modes/adventure.js:3202、:3207），不用动。
此后 NCX/NCZ 对边缘内容才真是一行常量。

**代价**：小–中。`advEdgeTransitDirAt` / `advEdgeHintAt` 已是纯函数，注释自述「纯几何, 解锁判定分离可分维测试」（:847-848）。

**风险（含误伤面与撤法）**

- 这是**产品可见变化**：带和门会挪到新边缘，步行距离变。2d76b48 当时「门阵广场东移 8 格」是逐件手调的观感。
- 门位与地形纠缠：门落点是探针实测挑出来的「平草净空」（adventure-maps-core.js:609-615、:617-623），挪门要重验落点。属内容成本。
- 东向与镇界耦合最深（`ADV_TOWN_GATE_OPEN_Z` 五处同源，adventure-core.js:842-846），四向里最重。
- 待查：门位若按世界坐标进了存档，需核兼容（本审计未核）。
- 撤法：纯函数替换，单票可整体 revert。

### B · 驻留/绘制策略缝

**边界**：本项**不是 LOD 候选**。它只标出「该驻留哪些 chunk」这个决策今天在哪、抽出来要付什么代价；插槽里放什么归需求线选型。

**证据**

- js/world.js:579-592 `rebuildAll`：全 NCX×NCZ 入队——「全图常驻」不是一个决策，是循环边界
- js/world.js:483-487 `unloadChunk`：「卸载只剩重建替换与清场两条路径」
- js/world.js:489-503：「环心/距离只剩一处消费: rebuildAll 按远近排序入队」
- js/world.js:851-867 `pumpRemesh`：机制侧（预算、编辑优先、铺满）健全
- docs/world-edge-tickets.md:289：旧失败根因②——环切换在消费侧、出队时逐 chunk 按距离定形态、整批翻转（最大单批 100 chunk）
- test/world-rings.test.js:79「全图 100 区块驻留」、:93「玩家走远不卸载不降级」、:123-129 退役钉
- 探针 §0 / §1.3：640² 常驻 2,156,556 三角 / 1,776 网格，同屏锥内只有 270,910 三角 / 220 chunk

**因果假设**：策略与机制之间没有缝，所以任何非「全图」的策略都要改 world.js 的队列、挂载、卸载三处，并重新面对 T14 的失败模式。

**提议**：把「该驻留哪些 chunk」抽成一个纯策略核心（`-core` + 同名单测）。interface：输入 {玩家格坐标, 图尺寸, 档位参数, 上次状态} →
输出 {应挂载[], 应卸载[]}。**滞回**与**每帧翻转预算**写进 interface 契约——正对 T14 根因②。world.js 只消费输出。
**缺省策略 = 全图常驻，输出与今天逐字节一致。**

**代价**：中。插槽本身（行为中性）小；任何非缺省策略都要重建降采样路径——c0e8e44 退役时删了 12 文件 +128/−350
（world.js 136 行、mesh-core.js 86 行、Worker 协议、4 个测试文件），复活爆炸半径 ≈ 其逆。

**风险（含误伤面与撤法）**

- **与 PO 拍板的钉正面相撞**：任何非缺省策略都会让 test/world-rings.test.js:93 与 :123-129 转红。插槽本身不撞（不加 VIEW 环参数、不卸载），
  用插槽才撞。解钉须 PO 明示。
- T14 三种复发风险：批量翻转闪动 / 树冠裙边大墙 / 整图重排卡顿（docs/world-edge-tickets.md:289）。
- docs/ipad5-performance-research.md:76 明确：`geometry.dispose()` 卸载「不只是帧率手段，也是保命手段」——§1.3 的内存账说明这条在扩容后重新成立。
- 撤法：缺省策略下整体 revert 无行为差。

### E · 性能分档 → 参数表

**证据**：js/quality-core.js:15-25（全部阈值都是 DPR 一根轴）｜js/world.js:42（DPR 上限读 `IS_LOWCORE_TOUCH`）｜
js/modes/adventure.js:1023（篝火 `lowcore` 旗标，第二处消费者）｜js/perf-kit.js:71（显示）｜
`IS_LOWCORE_TOUCH|LOWCORE_DPR_MAX` 共 4 文件 11 行。

**因果假设**：「档位」是一个布尔旗标，不是一张参数表。每个要分档的消费者各自读旗标自己决定；第二根自适应轴出现时，只能在 N 个文件里再加 N 个三元表达式。

**提议**：一张档位参数表（config.js：档位 → {dprMax, campfireLowcore, …}），消费者读表取键。加一根轴 = 加一个键。QualityCore 保持只管 DPR。

**代价**：小。

**风险**：test/world-rings.test.js:129 钉「低核档与桌面档 VIEW 键集一致」——档位表不得把环半径类参数塞回 VIEW。
iPad 5 真机行为须不变（docs/ipad5-performance-design.md:5-7「触发外设备行为逐字节同现状」）。撤法：单票 revert。
今天只有 2 个消费者，单独做收益有限；B 的策略核心需要「档位参数」作输入，**随 B 一起做最划算**。

### C · 格 ↔ 世界单位换算缝（条件项）

**证据**——「1 格 = 1 世界单位」的烘焙点（核实过的锚点，非穷举）：

| 位置 | 烘焙形态 |
|---|---|
| js/voxel.js:155-191 `raycastVoxel` | :157 `Math.floor(origin)`；:161-163 `1/dir`；:164-169 `+1 - origin` |
| js/voxel.js:258-263 `collides` | `Math.floor(px ± PLAYER.hx)` |
| js/voxel.js:454、:467、:476-477、:485-486、:525 | 落格吸附里的 `+1`、`1e-4` |
| js/voxel.js:494 | 自动跳探测 `0.45`、`1.05`（格单位字面量） |
| js/voxel.js:472-473、:481-482 | 世界边缘墙 `WORLD_W - PLAYER.hx` |
| js/mesh-core.js:252-254、:261-262、:376、:390 | 形状常量是格的分数；格心 `x + 0.5` |
| js/world.js:908、:962 | 高亮框 `BoxGeometry(1.002)`；位置 = 格 + 格心 |
| js/main.js:422 | `raycastVoxel(…, PLAYER.reach)`：reach 以格计，射线以世界单位计 |
| js/config.js:60-70 vs :112-114 | PLAYER 多标「格」（:65 速度无单位注）；VIEW 是世界单位 |

**因果假设**：恒等从未写下，所以三类常量（格单位 / 世界单位 / 无量纲）在恒等下可以互换，谁也没标谁是谁。

**提议**：在体素模型（voxel.js，「格」语义的归属模块）立换算入口（实体坐标→格、格→世界坐标）+ 一个单位常量；
把内联换算点改走入口；config.js 常量按单位分类标注。

**代价**：大。上表只是锚点，全仓内联换算点需在票内先盘点。

**风险**：热路径性能——voxel.js:21-23 记录过「字符串键 Map → 平面数组」的 GC 掉帧史，入口须是内联友好的纯算术。
MeshCore 的依赖清单有两处登记（index.html 加载序 + js/mesh-worker.js:15 `importScripts`），新增被 MeshCore 依赖的模块要登记两次。
撤法：恒等值下入口是恒等函数，可分批改、分批撤。

**门控**：比例读法。三种读法的耦合面见 §3.2——只有「网格细化」需要 C。

### D · 高亮框形状镜像（遗骸）

**证据**：js/world.js:927-965 `highlightShape`。:931 `framed = true`，:933 与 :942 对所有贴形薄块置 `framed = false`；
唯一调用方 js/main.js:427-428 `hlShow = highlightShape(hit); highlight.visible = hlShow`；`highlight.visible` 全仓只有两个写入点
（world.js:912、main.js:428）；**全仓零测试引用 `highlightShape`**。

所以 :932-960 那段手抄形状尺寸算完之后从不显示：

| 种类 | world.js 高亮 | mesh-core 渲染 | 差 |
|---|---|---|---|
| 十字片 | 0.84（:957） | 0.8（:220-223，角点 0.1–0.9） | +0.04 |
| 玻璃板 | 0.19（:935） | 0.125（:376） | +0.065 |
| 门 | 0.21（:937、:939） | 0.1875（:390） | +0.0225 |
| 火把 | 宽 0.25 / 长 0.68（:949） | 宽 0.125 / 长 0.625（:252-253） | +0.125 / +0.055 |

**因果假设**：2026-10-28「选中框贴形状」立了一份渲染口径的只读镜像（:915-922 注释自述），同日「边框干掉」拍板让贴形分支一律不画——镜像留下了，可见性没了。它看起来像形状知识的第二个消费者，实际不是。

**提议**：**删遗骸，不加深**。`highlightShape` 收成「贴形薄块返回 false、整格返回 true」的纯判据，删掉位置/缩放计算与手抄尺寸（约 30 行）。先例：T9「机制不存在即无覆盖对象」。

**代价**：很小。**风险**：无行为变化（删的是不可达的可见性）；若日后要恢复贴形框，从 git 取回。**门控**：无，可独立做或并入 R3 票。

### F · 体素存储的尺寸与布局（条件项）

**证据**：js/voxel.js:28、:35、:36、:48——四个平面在装载期按 `WORLD_W × WORLD_D × WORLD_H` 一次分配，全场景共用；
索引式 `(y*WORLD_D+z)*WORLD_W+x` 在 voxel.js 热路径内联多份，同时是 light-core.js:21-22 与 js/mesh-worker.js:21 的跨线程契约；探针 §0。

**提议**：(a) 若只扩部分图：平面改在 `loadScene` 按场景尺寸分配；(b) 布局若要改（稀疏/分块存储），先给索引式立单一权威。

**代价**：(a) 中；(b) 大。**风险**：(b) 动的是跨线程契约与最热路径，须 Worker 协议同步。

**门控**：扩容范围。全维度统一扩且目标 ≤320² → (a) 不必做（18.8 MB 不成问题）。目标 640² 时 75 MB + 三份内联索引式是否值得动，需真机数据。

### G · 贴图 texel 密度

**证据**：js/mesh-core.js:196-197、:280-281 的 `/16` 是 tile 像素边长的硬编码，同一表达式里的 `atlas.cols/rows` 却是注入的；形状常量以 px/16 表达（:240、:252-254、:376、:390）。

**提议**：`/16` 改读注入图集的 tile 尺寸。**代价**：小。**风险**：零行为变化。
**门控**：只有「比例精致化」选「提高贴图分辨率」时才有价值；今天 16px 已是近似单旋钮（mesh-core.js + texture-atlas.js 两文件）。

## 3. 横切回答

### 3.1 seam 放哪、interface 怎么收

| 要变成「一行常量」的东西 | seam 位置 | interface 收法 |
|---|---|---|
| 地图尺寸（NCX/NCZ） | AdventureCore 内：边缘几何 | (W, D) → 带矩形 / 触发线 / 门坐标 |
| 驻留范围 | world.js 的「决策」与「挂载/卸载机制」之间 | (玩家位, 图尺寸, 档位, 上次状态) → {挂载[], 卸载[]}；滞回与翻转预算入契约 |
| 档位 | config.js：档位参数表 | 档位 → 参数键值 |
| 格的比例 | voxel.js：换算入口 | 实体坐标 ↔ 格；一个单位常量 |
| 方块形状 | MeshCore 独占（删 world.js 镜像） | BLOCKS 注册表已有的 pane/thin/wall/glass 旗标 |
| tile 像素 | MeshCore 读注入图集 | `opts.atlas` 已是注入点，补一个 tile 尺寸字段 |

### 3.2 「方块缩放」的耦合面（按读法分）

三种读法是审计为画耦合面做的**工程分类，不代表 PO 意图**。

| 读法 | 固定什么 | 爆炸半径 | 需要的缝 |
|---|---|---|---|
| R1 网格细化（1 格 = S<1 世界单位） | 世界单位 | 大：候选 C 全表 + 全仓内联换算点 | C |
| R2 人物相对格变大/变小 | 格（= 1 单位不变） | 常量小（config.js:60-70；先例 8d14410、da13c14 都是单文件级）；内容大——按旧身高做的东西（2 格高的门洞等）要盘点 | 无缝可加深；内容面待需求线盘点 |
| R3 仅视觉（碰撞格不变，模型/贴图更精致） | 碰撞格 | mesh-core.js + texture-atlas.js | D（删镜像）、G |

注：docs/door-window-design.md:231、:236 把整格碰撞登记为「已知 v1 限制（格粒度引擎口径，与所有方块一致）」——R3 动形状时勿顺手把物理拖进来，那是另一张票。

### 3.3 建议次序

1. **A**——任何扩容票之前。它是「NCX/NCZ 是一行常量」这句话成立的前提。
2. **D**——随时。很小，独立。
3. **B + E**——同票或相邻票，门控开了再做；E 给 B 供档位参数。
4. **C**——仅 R1。票内第一步是盘点清单，不是改代码。
5. **F**、**G**——各自门控开了再做。

## 4. 移交需求线的问题（本报告不拍板）

1. **比例读法**：R1 / R2 / R3（§3.2）——决定 C 是否成立、D/G 是否入票。
2. **扩容后带和门跟不跟到新边缘**——决定 A 的范围。若答案是「带留原地、只加外围空地」，A 降级为只修南触发线脱钩。
3. **扩容范围与目标尺寸**：全维度统一还是只扩部分图（→ F）；目标 ≤320² 还是更大（→ B 的必要性、建场阻塞是否成问题）。
   §1.4 的实测把内存墙从纸面账的 320² 推到 480² 一带——尺寸上限的取舍请按实测重算后再问 PO。

## 5. 正面样本（不用动）

- **光照核心**：W/D/H/policy/read 全参数注入、零全局（js/light-core.js:15-23）——对尺寸、比例两类改动都免疫。
- **网格 Worker**：世界数据随消息携带不共享（js/mesh-worker.js:8-10）——对地图尺寸免疫。
- **CHUNK**：4 文件 18 行（world.js 8、voxel.js 4、config.js 3、mesh-core.js 3）。**VIEW**：单消费者 world.js（:49、:52、:856、:903）。
- **`ADV_TOWN_GATE_OPEN_Z`「五处同源消费」**（js/adventure-core.js:842-846）——A 要的做法在这里已经局部做到了。
- **`roof: 38`「未来扩 WORLD_H 只改此处」**（js/adventure-dims-core.js:149）——WORLD_H 的扩高锚点。

## 6. 未确认事项

- 探针全部是开发机 Node 口径，iPad 5 真机倍率未测。
- JS 侧几何数组常驻是按 three.js r128 行为推断，未在本仓实测。
- 门位是否按世界坐标进存档，未核（A 的风险项）。
- §1.4 引用的 performance-scaling.md 行号是 15:39 版的；该文在写，行号会漂，以节号为准。
- 引用面计数：WORLD_W/D/H 16 文件 128 行、PLAYER. 15 文件 59 行、NCX/NCZ 3 文件 7 行；测试侧 20 个测试文件引用 WORLD_/NCX、7 个引用 PLAYER.。

## 附录 A · 探针脚本（仓库外，可复现）

运行：`node audit-probe-world.js <仓库根> 10,20,40`，stdout 为 JSON。Windows 下勿用 PowerShell `>` 重定向（写出 UTF-16 且中文乱码），由 node 直接 `fs.writeFileSync` 落盘。
每图流程：重置四平面与缓存 → `buildFn()` 计时 → `LightCore.computeAll` 计时 → 全 chunk 打包网格化统计 → 视盘/锥估算 → 边缘与门采样。

```js
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = process.argv[2];
const SIZES = (process.argv[3] || '10,20').split(',').map(Number);
const FILES = ['js/config.js', 'js/mob-registry.js', 'js/daylight-core.js', 'js/light-core.js', 'js/updraft-core.js',
  'js/voxel.js', 'js/cascade-core.js', 'js/fluid-core.js', 'js/mesh-core.js', 'js/texture-atlas.js', 'js/scene-kit.js',
  'js/prefab-kit.js', 'js/drops.js', 'js/items-core.js', 'js/inventory-core.js', 'js/craft-core.js',
  'js/adventure-spawn-core.js', 'js/adventure-core.js', 'js/adventure-maps-core.js'];

function mkCtx(ncx) {
  const ctx = vm.createContext({console: {log() {}, warn() {}, error(e) { throw e; }}, performance});
  for (const f of FILES) {
    let src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    if (f === 'js/config.js' && ncx !== 10) {
      const needle = 'const NCX = 10; const NCZ = 10;';
      if (src.indexOf(needle) === -1) throw new Error('NCX needle not found');
      src = src.replace(needle, 'const NCX = ' + ncx + '; const NCZ = ' + ncx + ';');
    }
    vm.runInContext(src, ctx, {filename: f});
  }
  return ctx;
}

function measure(ncx, buildFn) {
  const ctx = mkCtx(ncx);
  const run = (s) => vm.runInContext(s, ctx);
  const W = run('WORLD_W'); const D = run('WORLD_D'); const H = run('WORLD_H');
  run('worldCells.fill(0); topCache.clear(); fluidLv.fill(0); lightSky.fill(0); lightBlock.fill(0);');
  const t0 = performance.now();
  run(buildFn + '()');
  const tBuild = performance.now() - t0;
  const nonAir = run('(()=>{let n=0;const a=worldCells;for(let i=0;i<a.length;i++) if(a[i]) n++;return n;})()');
  const t1 = performance.now();
  run('LightCore.computeAll(getBlock, WORLD_W, WORLD_D, WORLD_H, LightCore.mkPolicy(BLOCKS), lightSky, lightBlock)');
  const tLight = performance.now() - t1;
  const res = run(`(()=>{
    const opts = {hashRand, tntTiles: TNT_TILES, atlas: TextureAtlas.layout};
    const out = {verts:0, tris:0, meshes:0, bytes:0, perChunk:[], ch:{solid:0, glass:0, tnt:0, atlas:0}, ms:0, maxChunkTris:0};
    const t0 = performance.now();
    for (let cx=0; cx<NCX; cx++) for (let cz=0; cz<NCZ; cz++) {
      const r = MeshCore.meshChunk(packChunkData(cx, cz, 1), opts);
      let tv=0, tt=0, tm=0, by=0;
      for (const k of ['solid','glass','tnt','atlas']) {
        const c = r[k]; if (!c) continue;
        const v = c.positions.length/3; const t = c.indices.length/3;
        tv+=v; tt+=t; tm++; by += v*((k==='solid'||k==='glass')?44:40) + t*3*4; out.ch[k]+=t;
      }
      out.verts+=tv; out.tris+=tt; out.meshes+=tm; out.bytes+=by;
      if (tt > out.maxChunkTris) out.maxChunkTris = tt;
      out.perChunk.push({cx, cz, tris:tt, m:tm});
    }
    out.ms = performance.now()-t0;
    return out;
  })()`);
  /* 视盘估算: 玩家在图心, far=240(区块半对角 11.3 余量)内区块的三角形合计; 全向 与 ±50° 锥两种 */
  const ccx = (ncx/2 - 0.5); const ccz = ccx;
  let discTris = 0; let discChunks = 0; let coneTris = 0; let coneChunks = 0;
  for (const c of res.perChunk) {
    const dx = c.cx - ccx; const dz = c.cz - ccz;
    const dist = Math.hypot(dx, dz) * 16;
    if (dist <= 240 + 11.4) { discTris += c.tris; discChunks++; }
    const ang = Math.abs(Math.atan2(dz, dx));
    if (dist <= 240 + 11.4 && ang <= 50*Math.PI/180) { coneTris += c.tris; coneChunks++; }
  }
  const surf = (x, z) => {
    const n = run('(()=>{const y=groundTop(' + x + ',' + z + ');const b=BLOCKS[getBlock(' + x + ',y,' + z + ')];return b?b.name:"air";})()');
    return n;
  };
  const mx = Math.floor(W/2);
  const edges = {
    north_z2: surf(mx, 2), south_zD3: surf(mx, D-3), west_x2: surf(2, Math.floor(D/2)), east_xW3: surf(W-3, Math.floor(D/2)),
    south_oldBand_z140: surf(mx, 140), south_oldBand_z155: surf(mx, 155), south_oldBand_plus20: surf(mx, 180),
    center: surf(mx, Math.floor(D/2)),
  };
  const gates = run('ADV_HOME_EDGE_GATES');
  const gateInfo = {};
  for (const k of Object.keys(gates)) {
    const g = gates[k];
    gateInfo[k] = {px: g.px, pz: g.pz, distToEdge: (k === 'north' ? g.pz : k === 'south' ? (D-1-g.pz) : k === 'west' ? g.px : (W-1-g.px))};
  }
  const transitSouth = run('advEdgeTransitDirAt(' + mx + ',' + (D-0.5) + ')');
  const transitNorth = run('advEdgeTransitDirAt(' + mx + ',0.5)');
  return {ncx, W, D, H, buildFn, tBuild, tLight, nonAir, planesMB: (W*D*H*4/1048576).toFixed(2),
    verts: res.verts, tris: res.tris, meshes: res.meshes, gpuMB: (res.bytes/1048576).toFixed(2),
    avgChunkTris: Math.round(res.tris/(ncx*ncx)), maxChunkTris: res.maxChunkTris, meshMs: Math.round(res.ms), ch: res.ch,
    discChunks, discTris, coneChunks, coneTris, edges, gateInfo, transitSouth, transitNorth};
}

const out = [];
for (const n of SIZES) {
  out.push(measure(n, 'advBuildWorld'));
}
if (SIZES[0] === 10) {
  out.push(measure(10, 'advDesertBuild'));
  out.push(measure(10, 'advSnowBuild'));
  out.push(measure(10, 'advSwampBuild'));
}
console.log(JSON.stringify(out, null, 1));
```

## 附录 B · 证据索引

- 常量枢纽：js/config.js:8-12（NCX/NCZ/WORLD_*）、:34/:43（低核档）、:60-70（PLAYER）、:112-114（VIEW）
- 渲染 adapter：js/world.js:42、:49-52、:434-450、:462-487、:489-503、:579-611、:851-867、:903-965
- 体素模型：js/voxel.js:21-48、:117、:155-191、:258-263、:274-556
- 网格化：js/mesh-core.js:15-23（依赖与注入约定）、:196-197、:213、:240-262、:280-281、:354-390、:457；js/mesh-worker.js:8-21
- 光照：js/light-core.js:15-23
- 分档：js/quality-core.js:15-25；js/perf-kit.js:71；js/modes/adventure.js:1023
- 边缘几何：js/adventure-core.js:842-871、:1174、:1336、:1448、:1472-1596、:1878-1916；js/adventure-maps-core.js:606-629
- 钉与线：test/world-rings.test.js:79、:93、:123-129；test/adventure-core.test.js:3020-3028
- 设计权威：docs/world-edge-tickets.md:283-300；docs/ipad5-performance-research.md:66-76；docs/ipad5-performance-design.md:5-17；GLOSSARY.md:67
- git：2d76b48（128→160 扩容，12 文件 +374/−64）｜c0e8e44（LOD 退役，12 文件 +128/−350）｜8d14410、da13c14（比例调参先例，单文件级）
