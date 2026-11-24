# LOD/流送复活调研:旧失败模式的现代避法 + 硬前提对账

> 调研票:PO 追令第三题 Q3b/c。背景:T14 距离环 LOD 2026-11-07 用户拍板退役
> (docs/world-edge-tickets.md:283-289);PO 现授权「退役了如果有用,符合前提也可加回」。
> 本票即 GLOSSARY「距离环」词条「复活须先立票」的立票依据。
> 日期:2026-11-23 · 性质:**只调研不决策,未动一行码**;达标与否只对账,裁夺归 PO。
> 姊妹篇:performance-scaling.md(Q1 + Q3a 转正点账,本文引用其结论)、voxel-conventions.md(Q2)。

## TL;DR

1. T14 三大失败模式(翻转闪动/批量重排卡顿/裙边纯色大墙)**各有带出处的现代避法**,但全部要自建:three.js r128 `THREE.LOD` 无滞回、无淡入,只是个纯距离阈值切档器(r128 源码核实)。
2. 分帧/增量的机制本仓已在(fillQueue 距离排序 + 每帧派发 8 + token 防陈旧)——复活环若走同一泵,「批量重排卡顿」这条最容易达标。
3. 硬前提对账:**①iPad5 ≥30fps 无法以现有数据判**——320²+ 与 LOD 在 A9 上零实测;②尺寸优先:尺寸天花板由内存定(且 three.js LOD 不减常驻内存,要省内存必须降档弃网格;2026-11-23 实测对账:内存墙后移至 **480² 一带/640² 必超**,320² 先触建场防呆线——见 performance-scaling.md §5.5);③不闪不丑:避法存在但在「滞回+淡入」落地前不能许诺。**三条里只有②有完整账面,①是数据缺口,③是工程成本未付。**
4. 复活=新写不是开关:VIEW 三参数(fullChunks/lodChunks/lodStep)与 mesh-core LOD 四测已删,world-rings.test.js 有「VIEW 三参数 undefined 防复活钉」+全图 100 区块驻留断言,须一并改写(world-edge-tickets.md:312、config.js:108-111 注释)。

## 1. Q3b:旧失败模式逐项——现代避法(做法+出处)

### 1.1 形态批量翻转闪动 → 滞回环(切换阈值缓冲带)+ 层间淡入

**失败实录(一手)**:T13 排查探针 v5——沙漠图北缘→南缘往返一趟 **158 chunk·次翻转、最大单批 100 chunk(整图重排)**;**原地小范围晃动 20 次亦触发 100 chunk·次**;树冠/雪盖在 LOD 纯色裙边大墙与 full 纹理间批量切换 = 「斑驳出现的块疯狂闪动」。桌面档 full=8 chunk vs 地图 10×10 chunk——玩家每次跨区块边界都可能触发批量翻转(docs/world-edge-tickets.md:277、:289)。

**避法:**
- **滞回带(升/降档阈值错开)**:带宽 > 玩家振荡幅度即零重触发。一阶算术:探针里「晃动 20 次→100 chunk·次」= 环边界恰落在振荡幅度内;带宽外推(如 ±1~2 chunk)同场景触发归零。⚠️ **three.js r128 `THREE.LOD` 无内置滞回**——`update()` 对 levels 纯距离比较切档、无缓冲带(r128 `src/objects/LOD.js` 源码逐行核实,本仓 chunk-streaming-lod-research.md §4.1 早已同结论)。要用须自写阈值状态机。
- **层间淡入淡出(cross-fade)**:voxel-tools `VoxelLodTerrain.lod_fade_duration`(默认 0=瞬切,设秒数做 LOD 切换过渡)——官方 API 文档明载,是「切换不可见化」的现成参照(https://voxel-tools.readthedocs.io/en/latest/api/VoxelLodTerrain/)。
- **几何形变(geomorphing)**:层间顶点插值消跳变,CDLOD/Chunked LOD 论文路线——经本仓 chunk-streaming-lod-research.md §3 转引。⚠️ **论文原文 PDF 均不可达**(flipcode 归档页仅存导语、CDLOD 正文拿不到),此条为二级信源;如实施须先补一手。

### 1.2 批量重排卡顿(单批 100 chunk 整图重排)→ 增量差量 + 分帧铺开

**避法:**
- **同心盒差量更新(clipbox/clipmap 思路)**:voxel-tools 流送系统 STREAMING_SYSTEM_CLIPBOX——「Loads blocks in concentric boxes and **updates only differences** as viewers move」(官方 smooth_terrain 文档,命名自高度场地形的 clipmaps)。按构造,移动只产生新旧盒之间的差量环,整图重排不发生。
- **本仓既有可复用机制(一手)**:建场 fillQueue 按距离排序(world.js:574-589)、每帧派发上限 8(config.js:114)、pumpRemesh 预算消费(world.js:862-864)、meshGen token 防陈旧响应(world.js)——升/降档走同一泵,分帧天然成立,不需要新发明调度器。
- **空闲分帧**:idle 时段做重排(chunk-streaming-lod-research.md §5.5 转引 0fps 口径)。

### 1.3 树冠裙边纯色大墙 → 裙边(skirt)正用 + 层间一致性

**失败实录(一手)**:第二张用户截图实证「中景巨大纯绿/纯白无纹理方块墙」= meshChunkLod「高塔抬升+裙边」把树冠拉成纯色大墙(world-edge-tickets.md:277)。

**避法/正用:**
- **裙边的正用途**是贴在**区块拼缝边缘**的垂直围裙,遮挡相邻 LOD 层的高度差/裂缝(Chunked LOD 惯例;经 chunk-streaming-lod-research.md §3 转引)——**不是**拿来拉伸树冠等内容物。旧实现的病根 = 把「降采样时内容物拉伸」误当裙边用途:树冠这种「内容」在降档时应做形态简化(或直接不进 LOD 通道),不是拉高糊墙。
- **层间色彩一致性**:降档网格与全档网格同源采样(同 faceColor 色值/同图集 UV 量化口径,mesh-core 现有 faceColor 通道可同源),避免降档后整片塌成纯色。⚠️ 一手缺口:CDLOD 论文的纹理/色彩 LOD 章节不可达(PDF),此条以 voxel-tools lod_fade(观感缓冲)+ 本仓同源采样推论,**实施前须验证**。

### 1.4 建场过程观感 → 渐进铺满保留 + 已铺区域不回退

**现状即达标面(一手)**:rebuildAll 近距优先渐进铺满(fillQueue,world.js:574-589);chunkMeshes 全常驻、会话内不中途卸载(world.js:427);空区块记空数组作「已服务」凭据(world.js:470,test/world-rings.test.js 锁定)。

**复活时的守则(事实性)**:降档只发生在「新建/空闲」时机;已铺全分辨率网格在会话内不主动回退(回退=重建成本+闪动面一起回来);跨会话重进按新档装场。voxel-tools 的 `full_load_mode`(关流送全量载入)是反面选项:内存换「随处可编辑」自由度,其官方文档自述代价(https://voxel-tools.readthedocs.io/en/latest/smooth_terrain/)。

## 2. Q3c:硬前提逐条对账(不达标明说)

PO 前提重申:①iPad5 ≥30fps;②地图尺寸优先于帧率余量;③不闪不丑(不影响体验)。

| 前提 | 账面事实 | 判 |
|---|---|---|
| ① iPad5 ≥30fps | 每帧提交量被 far 240 封顶:站中心 320² ×4、480² 饱和 ×7(对 160² 全图;performance-scaling.md §2.3);LOD 在 320 档起可把提交压回 ~201 chunk 盘。**但 A9 上 320²+ 与 LOD 的实测帧率 = 0 数据**(T7 钉测仅开发机,test/adventure-core.test.js:3027) | **无法以一手数据判达标或不达标——必须实机钉测后才准下结论** |
| ② 尺寸优先于帧率余量 | 先到顶的墙是内存:超限=杀进程(performance-scaling.md §2)。**three.js LOD 不减常驻内存**(r128 LOD.js 各档全挂场景),要兑现内存收益必须「降档即弃全分辨率网格」→ 升档重建成本回到 §1.1/§1.2 的失败面;voxel-tools 数据级 LOD 可「内存近恒定」但换远处不可编辑等约束 | 账面成立:尺寸天花板由内存定,**LOD 的内存必要性起点实测后移至 480²+**(2026-11-23 对账:内存墙 480² 一带/640² 必超、320² 先触建场防呆线,performance-scaling.md §5.5;转正点见 performance-scaling.md §4) |
| ③ 不闪不丑 | 三失败模式各有带出处的避法(§1.1-§1.3),但:滞回须自写(r128 无)、geomorph 一手缺、层间一致性须实施验证;淡入参照 voxel-tools lod_fade_duration。T14 防复活钉(world-rings.test.js「VIEW 三参数 undefined」+ 全图 100 区块驻留/走远零翻转断言)须改写(world-edge-tickets.md:312) | **避法存在但成本未付:「不闪」在滞回+淡入落地并实测前不能许诺;「不丑」的裙边正用与层间一致性须走查验证** |

## 3. 若复活,账面上的工程既成事实(只列账,不做决策)

- **新写不是开关**:VIEW 三参数与 mesh-core LOD 四测已删(config.js:108-111 注释、world-edge-tickets.md:312);等于重做一层,不是解注释。
- **转正点约束**:160² 上环放不下(201>100)、240² 仅省 ~11%——LOD 与「扩到 320/480」是绑定点;只扩到 240 则复活无收益(performance-scaling.md §4)。2026-11-23 实测对账:内存墙后移至 480² 一带——**LOD 作为内存工具的必要性起点随之从 320² 移至 480²+**;转正比例账(11/50/78%)系 chunk 几何,不变(performance-scaling.md §5.5)。
- **可复用家底**:fillQueue/dispatch 8/pumpRemesh/token(§1.2)、faceColor 同源通道(§1.3)、渐进铺满与已服务账面(§1.4)。
- **参照系**:voxel-tools 是 blocky mesher + LOD 的先行者,其官方自述「Blocky meshers can be used, but currently don't have as much support for LOD」(VoxelLodTerrain 页)——方块风 LOD 连专门引擎都自认支持弱,属品类难点而非本仓独有。

## 4. 缺口登记(如实)

1. **GeoMipmapping/CDLOD/Chunked LOD 论文原文 PDF 均不可达**(flipcode 归档仅导语)→ 滞回设计先例、geomorphing、skirt 规格三条的论文级一手缺;现以 voxel-tools 官方文档 + three.js r128 源码 + 本仓 T13/T14 探针数据三腿替代。如进入实施,须先补一手(或改为仓内实测驱动)。
2. **iPad5 实机**:320²/480²、有无 LOD 的帧率与建场时长,零数据(唯一闸门 T7_PERF 在开发机)。
3. voxel-tools 的 lod_fade_duration 实现为 shader 级 cross-fade 的细节(插值方式/性能成本)未读其源码,只到官方 API 文档层。

## 5. 信源清单

仓库(一手,行号本轮核实):
- docs/world-edge-tickets.md:255(T13 双根因)、:266-267(排假说)、:277(探针 v5 数据/裙边大墙实证/full=8 chunk)、:279(转 T14)、:283-289(T14 决议与用户拍板原文)、:312(测试面/防复活钉)
- docs/chunk-streaming-lod-research.md §3(Chunked LOD/CDLOD/geomorph/skirt 转引)、§4.1(r128 LOD 无滞回)、§5.5(空闲分帧)
- js/config.js:106-115(VIEW 与 T14 注释)、:114(dispatch 8)
- js/world.js:427(chunkMeshes 常驻)、:470(空区块记账)、:574-589(fillQueue)、:862-864(pumpRemesh)
- test/adventure-core.test.js:3027-3028(T7 钉测,开发机)
- GLOSSARY「距离环」词条(复活须先立票钉)

外部(一手):
- three.js r128 src/objects/LOD.js 源码:<https://raw.githubusercontent.com/mrdoob/three.js/r128/src/objects/LOD.js>(update() 纯距离阈值、levels 全量 add、无滞回/无淡入)
- voxel-tools 官方文档:<https://voxel-tools.readthedocs.io/en/latest/api/VoxelLodTerrain/>(lod_fade_duration/blocky LOD 支持弱自认/STREAMING_SYSTEM_CLIPBOX)、<https://voxel-tools.readthedocs.io/en/latest/smooth_terrain/>(Clipbox「updates only differences」/full_load_mode/数据级 LOD 内存近恒定)

外部(二手,标注使用):Chunked LOD/CDLOD/geomorphing(skirt)——经本仓 chunk-streaming-lod-research.md §3 转引,原文 PDF 不可达(缺口 #1)。
