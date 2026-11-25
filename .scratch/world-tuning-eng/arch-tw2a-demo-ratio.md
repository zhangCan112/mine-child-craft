# T-W2a demo ① 方块比例三档（丢弃式样例场）· 架构设计

> **状态：完稿 v1.0（2026-11-25）**，待经理与需求线过目。
> **基线**：集成 worktree `feat/world-tuning`——第一轮读 `afa2c66`，续令时点 tip `7ff13ce`（代码门禁通过态 `00ac5e2`；其间并入 T-W8 对 `js/voxel.js` 自动跳段的改动）；宿主施工分支 `tw2`——第一轮 `22ef2da`（W2-03 红测试），续令时点 `86b1cb4`（W2-03 / W2-04 完工，W2-05 施工中）。两处全程只读（`git --no-optional-locks` 的 `log` / `show` / `grep` / `diff`），本文零代码改动。**行号口径**：未注明者是 `tw2 @ 22ef2da` 的行号；标「续令时点」的是 `tw2 @ 86b1cb4` 或集成分支的行号。
> **输入**：票面 T-W2a 节（`docs/world-tuning-tickets.md`）· 蓝本 `.scratch/world-tuning-eng/arch-tw2-demo-host.md`（§3.2–§3.3 提供方与子项形状、§5.4–§5.5 轮次与计时口径、§8.2 十问、§8.3 已定项）· U9 定稿 v1.0.3（`docs/design/world-tuning-demo-ratio-visual-spec.md`）· spec `docs/world-tuning-spec.md` §4.1 / §5.5。
> **口径声明**：标「实读」= 本轮读过源码原文；标「纸面」= 算术或几何推演，**不是实测**；iPad 五代**零实测**（U9 表 SLOT `DEMO_PERF_IPAD5`），凡涉它的耗时、帧率、内存，本文只给量级与量测办法。
> **不覆盖**：观感细节（一律照抄 U9，本文不重述坐标与造型）；T-W2d 的 PO 走查与量测；T-W6 的真 K 换算缝。

**修订记录**

- 2026-11-25 v0.1：§1 基线与现状证据落盘（第一批）。
- 2026-11-25 v0.9：§1.10、§2–§16、附录 A–C 落盘（中途应经理错峰请求在 §9–§16 后暂停一次）。
- 2026-11-25 v1.0：按续令复核三点现状——T-W8 对 `js/voxel.js` 的改动与本缝不相邻、语义相关（§1.3、§3.4）；W2-04 已落与未落按 `tw2 @ 86b1cb4` 重核（§1.10、§5.3、§6.4、§8、§11、§13、§16.2）；书签当前站高亮的样式规则记为对 T-W2 补漏小卡的依赖（§1.10、§6.4、§11、§16.2 的 H8）。补 §0，订正交叉引用与 §4.3 的常量归属，删断点节。

---

## 0. 一页结论

### 0.1 十问十答（蓝本 §8.2 的 Q1–Q10）

| # | 问题 | 一句话结论 |
|---|---|---|
| Q1 | 档三细格世界与全局体素平面的关系 | **建在引擎的全局平面上**，整个会话跑 240²（`wtSize=240`），细格就是引擎格。U9 §6.1 的换算式加一个常量平移 T = (32, 0, 16) 收掉负坐标；换算只在 `DemoRatioCore.toWorld / fromWorld` 两处；渐进铺满与 `rebuildAll` 照用（§4） |
| Q2 | 即时型切换的世界替换 | **清场 ＋ `loadScene` 重建 ＋ 一次排空。** 无残影 = 引擎 `clearWorld()` 的既有保证 ＋ 子项清自己的清单 ＋ 场景普查测试。三档网格并存不预做，按 iPad 五代实测门控（§5） |
| Q3 | 观察机位怎么给 | **复用 `CameraRig.mount`（载具锚源口），零主线改动。** 朝向经 `ModeKit.spawn` 落、位置由锚源给；观察态里真实人物隐藏，站位上放静态小人。不采「把人物传到机位」——S5 是悬空机位（§6） |
| Q4 | PLAYER 覆盖层 | **落 `js/demo-ratio-core.js`，作用对象是 `js/config.js` 的 PLAYER / CAM 表，config.js 零文件改动。** 14 个数值字段同乘 K，配逐字段枚举的守门；进场与切到档三时施加，切回 / 退出 / 回滚时还原；站位换算走 `ModeKit.spawn`（§2） |
| Q5 | 细件网格化与号段 | **私有网格 ＋ 细件格留空气 ＋ 整格进实心集。** 几何的剔面 / 取光 / UV 照抄 mesh-core，材质用 `atlasMat`。不要新 id、不要图集格——停票条款不触发（§3） |
| Q6 | 受控变量表逐行归属 | 十行里九行靠宿主已有、引擎已有或子项写表就够；**只有 CV-8（止步线）要新入口**：`js/voxel.js` 的 `collideExtra` 两行，本票唯一的主线改动（§7.1、§3.4） |
| Q7 | 亚格件与树冠圆化的数据来源 | **一个发射器派生三档。** 实景坐标誊抄 U9 §4.2，树形用 scene-kit 的生成器，42 件小物件的位置用一次性探针导出快照、以 vm 重跑守门；圆化是程序化规则（§7.2） |
| Q8 | P2 / P3 的调度与开关 | **首版只做 P1。** P2、P3 都要求三档网格并存，是 U9 的【UI 建议】，列为范围项请需求线裁（§7.3） |
| Q9 | 测试策略 | **四层**：纯核心单测（字段清单守门、三档布局等价、顶点快照）→ 缝的缺省行为测试 → 子项 vm 集成（进场 / 切档 / 幂等 / 场景普查 / 自愈 / 观察态 / 令牌）→ 源文本守门。切档耗时、弹入观感、触屏串扰只能人腿（§12） |
| Q10 | 契约对表 | `apply` **一律返回 Promise** 且幂等可重入；`enter` 排空后 resolve；`ctx.tier` 当不可信输入；令牌不存站位、`restoreState` 幂等（宿主目前不调它，子项自恢复）；观察态 / 自由态两个状态（§8、§6.4） |

### 0.2 取舍一览

| 事 | 选定 | 否决的 |
|---|---|---|
| 覆盖层落位 | 全在 demo（config.js 零文件改动） | 行为进主线；声明进主线（备选） |
| 档三真实人物的缩放 | 场景遍历找根节点 ＋ 自检报红 | 改 avatar.js（票面明写不改；一行 `rescale()` 是更干净的备选） |
| 细件渲染 | 私有网格 | 主线原生（U9 §5.5 的建议）；洞号 id；既有薄块；运行期补形状 |
| 细件与止步线的碰撞 | `collideExtra`（voxel.js 两行） | 运行期包 `collides`；每帧传送拉回；可见围墙 |
| 档三世界 | 全局平面 ＋ 常量平移 | 私有平面；局部缩放 |
| 平面尺寸 | 240²，`wtSize=240` 三重保证 | 默认 160²（放不下）；紧凑档预做 |
| 换档手法 | 清场重建 ＋ 排空 | 网格并存（门控备选）；原位改写 |
| 观察机位 | `CameraRig.mount` | 引擎覆盖口（备选）；包 `apply`；人物传到机位 |
| 对比呈现 | 只做 P1 | P2 / P3（范围项） |

### 0.3 需经理与需求线处理的事项

1. **停票条款不触发，但主线有一处改动**：`js/voxel.js` 两行（§3.4）。请需求线按 §10 把票面验收项的「文件 diff 边界清单」括注补全（§16 的 Q-A4）。
2. **需求线九问**（§16.1）。建议开工前裁三问：Q-A1 覆盖层「落位」的读法、Q-A4 主线缝进括注、Q-A3 P2 / P3 的范围。
3. **对宿主的依赖**（§16.2）：W2a-08 需要书签条（已随 W2-04 落地）；人腿之前需要 `.demo-bm-cur` 的样式规则（T-W2 的补漏小卡，H8）与 W2-05 的读数条。`restoreState` 调用点、`item.update` 转发、触屏切换冻结三样宿主还没落，子项都不依赖。
4. **基线衔接**（§13）：W2-00 … W2-05（连同补漏小卡）子集预并后从集成分支 tip 切；前五张纯核心卡现在就能开；W2a-05 等预并之后再开。
5. **检查点**（§11）：CP-A 在 W2a-05 之后（最重要）；CP-B 在 W2a-08 之后；CP-C 在 W2a-10 之后。
6. **U9 两只槽可回填为空**：`FINE_PART_BLOCK_IDS`、`FINE_PART_ATLAS_TILES`（附录 B）。
7. **不需要 ADR**（§15）。

---

## 1. 基线与现状证据（实读）

本节只记会左右设计结论的引擎事实，每条带文件与行号锚。五件硬骨头（蓝本 §8.1）各自的落点在 §1.9 的事实差异表里对号。

### 1.1 网格化管线：主路径在 Worker，形状代码到不了运行期注册

**事实**

- `js/mesh-worker.js` 头注释之后第一句可执行代码：`importScripts('config.js', 'voxel.js', 'mesh-core.js', 'texture-atlas.js');`。Worker 自带这四个文件的副本；世界数据按消息打包（`packChunkData`，transferable 零拷贝），与主线程不共享。
- 主路径判定在 `js/world.js` L517–521：`ensureWorker()` 在 `try` 里 `new Worker('js/mesh-worker.js')`；构造失败（`file://` 下浏览器拒绝）则 `meshWorker` 为 null，L566 走同步兜底 `mountChunk(cx, cz, MeshCore.meshChunk(packChunkData(cx, cz, 1), MESH_OPTS))`。两条路径跑同一份 mesh-core。
- `js/mesh-core.js` 全部形状函数都在 IIFE 里：`pushThin` L69、`pushBedBox` L95、`pushCampfireParts` L162、`pushCross` L213、`pushTorch` L255、`pushGateSign` L306、`pushPane` L354。L677 只 `return {meshChunk}`。
- 单元循环 L488–492：`const id = lget(lx, y, lz); if (id===0) continue; const b = BLOCKS[id]; if (b.fluid) {…}`。**没有 BLOCKS 行的 id，`b` 是 undefined，下一句就 TypeError。** 在 Worker 里抛 = 这一列没有回包，主线程 `inFlight` 里那条永不消，这一列永远不挂载。
- 主线程侧 `js/voxel.js` 的 `isSolid`（L82）/ `isOpaque`（L89）对同一种「没有行的 id」却按实心 / 不透明处理（上一轮实读）。两处口径相反，没有任何契约把它们拴在一起。

**对设计的含义**

- 运行期往 `BLOCKS` 加行、或给 mesh-core 换形状，**到不了 Worker**。要让引擎原生渲染一种新形状，必须改 Worker 导入的文件（`js/config.js`、`js/mesh-core.js`）。
- 「借一个没有 BLOCKS 行的 id 当隐形实心格」不成立：碰撞说它是实心，网格化却会炸。

### 1.2 世界存储、建场链与清场

**事实**

- `js/voxel.js` L28 `worldCells = new Uint8Array(WORLD_W * WORLD_D * WORLD_H)`（id ≤ 255）；L35 / L36 / L48 `lightSky` / `lightBlock` / `fluidLv` 与之同布局；L57 `cellIdx = (y*WORLD_D + z)*WORLD_W + x`。越界读：`getBlock` 返 0（L58–62），`lightSkyAt` 返 15、`lightBlockAt` 返 0（L37–44）。写入口 `setBlockRaw(x, y, z, id)`（L63–66，连带失效该列的 `topCache`）。`world.clear()`（L49–55）把四个面一并清零并清 `topCache`。
- 尺寸：`js/config.js` L7 `CHUNK = 16`、L18 `WT_SIZES = [160, 240, 320, 480]`、L37 `WORLD_H = 48`。平面是 `WT_SIZE × WT_SIZE`，列高 48，列数 `(WT_SIZE / 16)²`：160² → 100 列，240² → 225 列。
- 建场 `loadScene(buildFn)`（`js/world.js` L605–611）：`clearWorld()` → `buildFn()` → `activateFluids()` → `LightCore.computeAll(整平面)` → `rebuildAll()`（全列入队，含空列）。
- 清场 `clearWorld()`（L870–884）：`meshGen++`（在途 Worker 响应整体作废——L524 `if (m.gen !== meshGen) return;`）、清 `inFlight` 与两条队列、卸载全部区块网格。**旧档的区块网格不会残影，是引擎的既有保证。**
- 渐进挂载：`pumpRemesh(n)`（L851–867）每帧由主循环调，预算 `meshWorker ? VIEW.dispatch : n`，`VIEW.dispatch = 8`（`js/config.js` L170）。`serveChunkKey`（L550–569）没有在途上限，除坐标越界外恒返回 true。
- **排空手法可用**：`while (fillQueue.length \|\| remeshQueue.length) pumpRemesh(1e9);`。Worker 路径下这一句把两条队列在一个 tick 内全部派发（每次调用派 8 列，循环到队列空）；同步路径下一次建完。随后逐帧看 `inFlight.size === 0` 即全部挂载。`fillQueue` / `remeshQueue` / `inFlight` 都是 `js/world.js` 的顶层绑定，demo 文件按名可读。
- 时刻：`let dayTime = 0;`（L67）是 world.js 的顶层 `let`；`js/main.js` L400–401 `if (dayCycleOn) { dayTime = Daylight.advance(dayTime, dt); }`。`js/daylight-core.js` 是纯函数（L12–14 接口清单里没有时刻状态），消费方是 world.js / main.js / adventure.js。
- 雾只有三处在写：L49 初始化读 `VIEW.fogNear / fogFar`；L890–903 `updateFluidFog()` 头进水 / 岩浆时改写，出来时**还原成 `VIEW.fogNear / fogFar`**（状态机三态，仅切换时写）。**没有按模式的雾预设。**
- 四材质都是顶层 `const`：`blockMat`（L257）/ `glassMat`（L258）/ `tntMat`（L303）/ `atlasMat`（L326），L389 起统一 `onBeforeCompile` 注入顶点光 `aSky` / `aBlock`。图集通道几何由 `makeTexGeo(b)`（L443–452）装配：`position`(3) / `normal`(3) / `uv`(2) / `aSky`(1，每顶点等级 ÷ 15) / `aBlock`(1) ＋ `Uint32` 索引。`makeTexGeo` 也是顶层 `const`。
- 相机 `new THREE.PerspectiveCamera(72, aspect, 0.1, VIEW.far)`（L52）；主光 `DirectionalLight 0.75`（L56）。

**对设计的含义**

- 「清场 ＋ `loadScene` 重建」这条最朴素的切换路线，无残影是白拿的；代价是每次都跑整平面光场并把全平面（含空列）入队。
- 样例场自己的雾要落在 `VIEW.fogNear / fogFar` 上，而不是每帧去写 `scene.fog`：只有前者会在出水时被自动还原成正确的值。
- 定时刻 = 写 `dayTime`（跨文件写顶层 `let`，与 `bootOverride` / `flyMode` 同款）；停表 = 不置 `dayCycleOn`（它只有探险模式置位）。

### 1.3 碰撞：唯一查询口、整格贴齐、自动跳

**事实**

- `collides(px, py, pz)`（`js/voxel.js` L258–272）是碰撞的唯一查询口：按 `PLAYER.hx / hz / height` 圈出 AABB 覆盖的格，逐格 `isSolid(getBlock(...))`。
- 它的调用方全在 `physics(dt)` 里：`stepMove`（L438–450，每子步 ≤ `PLAYER.substep`）；自动跳的探测——`tw2 @ 22ef2da` 只有一次净空探测（L493–496，`!collides(pos.x + dx/len*0.45, pos.y + 1.05, pos.z + dz/len*0.45)`），集成分支并入 T-W8 之后多了一次受阻复核，共两次（L501–504，见 §3.4）；挤压兜底（L498，T-W8 之后是 L508）。
- 受阻后的贴齐（L454、L467、L476–477、L485–486）全是 `Math.floor(...)`，**按格面吸附**。例如下落受阻 `pos.y = Math.floor(hitY.ny + 1e-4) + 1`：脚被吸到「受阻点所在格」的顶面，不是吸到任意高度的面。
- 自动跳开关 `PLAYER.autoJump = IS_TOUCH`（`js/config.js` L128）：触屏开、桌面关。
- 世界边缘隐形墙（L472–473、L481–482）只在世界边界，按 `PLAYER.hx / hz` 收。**引擎里没有「区域屏障」这种东西。**

**对设计的含义**

- 亚格碰撞在不改 `physics` 的前提下做不到自洽：就算 `collides` 对半砖返回 true，贴齐也会把人吸到格顶。所以「细件物理沿用整格碰撞」（U9 表 WA-9）不只是设计取舍，是引擎唯一自洽的口径。
- 任何「额外的整格实心」只要在 `collides()` 内部生效，`stepMove`、贴齐、自动跳、挤压兜底四处自动一致，不必再碰 `physics`。
- 需要「额外整格实心」的地方有两处：档二的细件格；三档都有的裁片止步线（U9 §4.1【设计定稿】「人物止于裁片边、不进延展带；挡法归实现自由度」）。引擎没有现成的隐形实心格（§1.1）。

### 1.4 PLAYER / CAM / VIEW：全部用时动态读

**事实**

- `PLAYER`（`js/config.js` L110–129）是普通对象 `const`，未冻结，16 个字段：

| 类别 | 字段（`tw2` 现值） |
|---|---|
| 长度（格） | `hx` 0.3 · `hz` 0.3 · `height` 1.8 · `eye` 1.62 · `modelScale` 0.9375（模型以格计：2 格高 × 缩放）· `substep` 0.25 · `voidY` −12 · `reach` 6 |
| 速度（格每秒） | `speed` 4.317 · `sprint` 5.612 · `jump` 8.6 · `flyVert` 7.0 · `fallCap` −30 |
| 加速度（格每秒每秒） | `gravity` 26.0 |
| 不带单位 | `heldItem` `'hoe'`（字符串）· `autoJump`（布尔） |

- 消费方式：本轮复核了五个文件，**除 `modelScale` 外全是函数体内用时读，没有任何装载期缓存**——`js/voxel.js` 物理步（L261–263、L295–298、L305、L310、L372–384、L440、L472–473、L493–495）；`js/camera-rig.js`（L38、L56 读 `eye`）；`js/world.js` L891（读 `eye`）；`js/main.js` L230、L496（读 `heldItem`）；`js/avatar.js` L248（每帧读 `speed` 算步幅）。上一轮审计另记 `js/hand-view.js`（步频）与三处 `reach`，本轮未复核。
- **唯一的例外是 `PLAYER.modelScale`**：只在 `js/avatar.js` L57 建模时读一次（见 §1.5）。
- `CAM`（L147–154）六个字段全是长度（格）：`dist` 3.2 · `shoulder` 0.55 · `lift` 0.18 · `minDist` 0.35 · `margin` 0.28 · `hideDist` 0.9；`CameraRig.apply` 每帧读（L63、L71、L78），`js/avatar.js` L240 每帧读 `hideDist`。
- `VIEW`（L168–171）：`fogNear` 90 · `fogFar` 230 · `far` 240 · `dispatch` 8。
- `GLIDE`（L136–144）由 `js/voxel.js` 物理消费（展翼阈值整格比较、缓降速率、水平速度），不在 PLAYER 里。
- `js/config.js` L156–160 的注释是本仓的一条既有原则：**单消费者常量不留在引擎共享命名空间里**（「ambient 可见会诱惑跨层乱读」）。

**对设计的含义**

- 运行期就地改写 `PLAYER` / `CAM` 的属性值，对全部消费方立即生效——覆盖层不需要任何注入点，只需要「改表」。
- 档三要「人物物理尺寸不变、方块减半」，把上表前两类的 14 个数值字段同乘 K 就是全部（加速度与速度在时间轴不变时同乘；`modelScale` 的模型以格计，同乘）。U9 §6.2 的派生值表可以逐项对上（纸面）：`hx` 0.6 ✓ · `height` 3.6 ✓ · `eye` 3.24 ✓ · `speed` 8.634 ✓ · `sprint` 11.224 ✓；跳高 `jump² / (2·gravity)` = 8.6² / 52 = 1.42 格，档三 17.2² / 104 = 2.84 细格 = 1.42 米 ✓。
- 所以覆盖层真正要守的不是「怎么乘」，是「**字段清单不漏**」：`PLAYER` 将来新增一个数值字段，没登记就会在档三静默保持 1 格口径。

### 1.5 人物模型：缩放只在装载期施加一次

**事实**

- `Avatar` 是装载期就执行完的 IIFE（`js/avatar.js` L278–279 `return {update, setItem, swing, flash, setArmor, setWings, forceWingsHidden}; })();`）。L50–51 `const puppet = MobLookKit.puppet('player'); const root = puppet.root;`，L57 `root.scale.setScalar(PLAYER.modelScale || 1);`，L66 `scene.add(root); // 加载即挂`。
- `root` 是闭包私有，接口七个成员里没有任何一个能碰到它。`update` 每帧只写 `root.visible`（L240，`camDist > CAM.hideDist`）、`root.position`（L243）、`root.rotation.y`（L244）与骨骼旋转。
- `MobLookKit.puppet(type)`（`js/mob-look-kit.js` L460–477）返回 `{root, bones, material, scale}`；`root` 是裸 `new THREE.Group()`，**没有 `name`、没有 `userData`**。它是一个公开的 kit，`js/paper-doll.js` L51 就用它另建了一个独立小人。
- 步频：L247–249 `const hs = Math.hypot(vel.x, vel.z); … walkT += dt * (2 + hs*1.6);`——相位速度随「格每秒」走。

**对设计的含义**

- demo 脚本由 `js/main.js` 文件尾的装载器注入，晚于 index.html 的全部 defer 脚本。所以**改 `PLAYER.modelScale` 对已经建好的模型无效**：票面挂靠点写的「`js/avatar.js`（modelScale 施加点，只读参照）」在引擎上不成立（§1.10 第 1 行）。
- 不改 avatar.js 而给真实人物换缩放，只有一条路：在场景里按结构找出根节点（直接挂在 `scene` 下的 `Group`，子节点是一组各含一个 `Mesh` 的 `Group`），自己持引用。没有稳定标记可依，只能自检「恰找到一个」，找不到就报红不缩放。
- **档三的一个固有失真**：`hs` 的单位是格每秒，档三同米速下 `hs` 翻倍，步频随之变快。纸面：步行 8.9 → 15.8 rad/s（×1.78），疾跑 11.0 → 20.0（×1.82）。avatar.js 不改就消不掉，应进失真项告知清单的补齐项（§7.5 的 ⑥）。

### 1.6 相机：唯一入口，和它已经有的一个「锚源」口

**事实**

- `CameraRig`（`js/camera-rig.js`，139 行）接口（L134–138）：`apply(camera, dt)` / `cycle()` / `aim(camera)` / `holdAim(pt)` / `mount(fn)` ＋ 只读的 `mode`、`mounted`。头注释 L5：「玩家视角的唯一入口」。
- `apply`（L50–80）：`camera.rotation.set(pitch, yaw, 0, 'YXZ')`——朝向恒取自玩家的 `yaw` / `pitch`；位置有三种来源：第一人称 = 眼位；第三人称 = 眼位 ＋ 越肩偏移（`CAM.shoulder / lift / dist`），并沿偏移方向做不透明射线防穿墙收拢（L70–74）；**`mount` 之后 = 锚源给出的点 ＋ `CAM_TANK` 偏移**（L52–54），且**恒返回 0**（L79）。
- `mount(fn)`（L129–132）：`fn` 是 `() => {x, y, z}`，`eyePos()` 改读它（L36–40）。设计意图是载具炮塔眼位；返回 0 复用「近距隐藏玩家形象」契约，所以挂载期间 `Avatar` 自动隐藏，`HandView` 按 `mounted` 判定隐藏，`cycle()` 被锁（L84 弹「🚙 驾驶中 · 视角锁定」）。
- `CAM_TANK`（`js/config.js` L226）`= {dist: 6.5, lift: 1.6, eye: 1.8}`，是普通对象 `const`。
- 相机模式缺省 `mode = 1`（第三人称背后，L22）。

**对设计的含义**

- 书签的观察机位与人物站位是两个点（U9 §8.2：S0 相距 7.9 格；S5 眼高抬到 y = 30、俯视 −36°、无人物）。蓝本 §8.2 Q3 的候选 (c)「把人物传到机位」走不通：S5 是悬空机位，而且第三人称相机会退到人物身后 3.2 格。
- `mount` 是一个现成的「眼位不由玩家给」的口，不改任何文件就能得到一个任意位置的相机：朝向仍取自玩家 `yaw` / `pitch`（经 `ModeKit.spawn` 落位即可，不直写六绑定），位置 = 锚源点 ＋ `CAM_TANK` 偏移。代价是三条：真实人物被隐藏（要另放一个静态小人）、偏移量是载具参数（要临时覆盖）、相机身后 0.4 格内有不透明方块时会被推离（L70 的射线长度是 `len + 0.4`）。
- 蓝本 Q3 的 (a)「引擎加覆盖机位口」仍是更干净的做法，代价是动 `js/camera-rig.js` 并过引擎层评审。两条路的取舍见 §6。

### 1.7 图集、像素窗与取光

**事实**

- 图集（上一轮实读）：`TILE = 16`，16 × 16 = 256 格，已用 77、最高格号 76。U9 §5.1 点名的母格：木板 `T_PLANKS = 8`、圆石 `T_COBBLE = 4`。
- 取光（`js/mesh-core.js`）：逐面取**面朝向邻格**的光——标准面 L598 `const fSky = lsky(nx, ny, nz)/15; const fBlk = lblk(nx, ny, nz)/15;`，四个顶点同值（平光，没有逐顶点 AO）；越界口径 sky 15 / block 0（L477–484），与主线程 `lightSkyAt` / `lightBlockAt` 一致。主线程可以直接读这两张表。
- 剔面（L595）：邻格是不透明的普通实心就剔——`if (nb && !nb.glass && !nb.thin && !nb.pane) continue;`。
- UV（L603–605）：`faceUV(face.dir, cor)` 把格内位置映射成瓦片内位置，再 `(tc + u) / atlas.cols`、`(atlas.rows − 1 − tr + v) / atlas.rows`（画布 y 向下、纹理 v 向上）。`faceUV`（L44–57）：顶面 `u = cor[0], v = 1 − cor[2]`；底面 `u = 1 − cor[0], v = 1 − cor[2]`；东 `u = 1 − cor[2], v = cor[1]`；西 `u = cor[2], v = cor[1]`；南 `u = cor[0], v = cor[1]`；北 `u = 1 − cor[0], v = cor[1]`。
- 像素窗（`pushPane` 内的 `quad`，L359–371）：`u0 + (win[0] + uv[0]*(win[2]-win[0]))*du`，其中 `v0 = (atlas.rows − 1 − row) / atlas.rows`。

**对设计的含义**

- **图集零新格成立**：细件只用现有母格。
- 像素窗不必另写「开窗」逻辑：`faceUV` 的映射对格内**分数**坐标同样成立。一个从格内 (x0, y0, z0) 到 (x1, y1, z1) 的盒子，各面按分数坐标算 UV，侧面自然取到母格的对应条带、端面自然取到对应小块——下半砖的侧面就是瓦片的下半条。
- 在主线程为细件自建网格，材质、取光、剔面三条照抄 mesh-core 的规则即可与区块网格同着色：材质用 `atlasMat`，几何用 `makeTexGeo` 的形状，取光读 `lightSkyAt` / `lightBlockAt`。
- 贴格边界的面取邻格光；落在格内部的面（半砖顶面、楼梯踏面）取本格光——细件格在引擎世界里是空气，光场已把它当空气算好，直接可用。

### 1.8 守门测试对 demo 文件的扫描面

**事实**

- `test/conventions.test.js` L138–145「模式文件零直写玩家六绑定与滑翔旗标」：扫描 `js/modes/` 与 `js/demo-*`（W2-00 起扩项），正则按**裸标识符**匹配赋值，其中一条是 `/(?<!\.)\b(yaw|pitch|onGround|flyMode|gliding)\s*(?:\+=|-=|\*=|\/=|=)(?!=)/`。
- `test/demo-entry.test.js` Z3：主线源码零 demo 路径字面量，唯一豁免是 `js/config.js` 里含 `WT_DEMO_SRC` 的那一行；Z4：既有 css（`css/` 下文件名不以 `demo-` 开头者）零 `demo-` 类名，精确豁免 `demo-ok`。
- `WT_DEMO_SRC` 是三项固定清单（`js/demo-host-core.js,js/demo-record-registry.js,js/demo-host.js`），宿主自身的装载器只给末项挂 `onload`。

**对设计的含义**

- 子项脚本不能进 `WT_DEMO_SRC`（那会动已冻结的清单、且要过 Z3 豁免），只能由宿主按需注入。
- demo 文件里的「传送 / 出生」一律走 `ModeKit.spawn`（`js/mode-kit.js` L79–87：`pos.set` · `vel.set(0,0,0)` · 落 `yaw` / `pitch` · `onGround = false`），这正是票面「不从 demo 文件直写玩家六绑定」的守门口径。
- 那条正则会误伤：demo 文件里**任何**形如 `pitch = …` 的文本都算，包括局部变量与形参缺省值 `(yaw = 0)`。写法约束见 §14。

### 1.9 U9 / 票面 / 蓝本与引擎事实对不上的地方

| # | 出处 | 写的是 | 引擎事实（锚） | 本文的处置 |
|---|---|---|---|---|
| 1 | 票面挂靠点 | `js/avatar.js`（modelScale 施加点，只读参照） | 缩放只在装载期读一次，`root` 不外露（§1.5） | 需求线裁：一行缝，或场景遍历（§16 Q-A2） |
| 2 | U9 §5.5 命名建议；表 SLOT `FINE_PART_BLOCK_IDS`「待定」 | BLOCKS 行旗标 ＋ 网格化核心按旗标走分支；预留新 id 号段 | 形状分支到不了 Worker；无行 id 网格化会炸（§1.1）；票面明写 mesh-core 只读不改 | 不走这条。细件 = demo 私有网格；**不需要新 id、不需要图集格**，停票条款不触发（§3） |
| 3 | U9 §6.1、§8.2 | 档三坐标 = O + (p − O)·K，O = (48, 24, 64) | 按 96 × 96 米范围展开，x′ ∈ [−16, 176)：**有 16 格落到负坐标**，`getBlock` 对负坐标一律返 0 | 实现加一个常量平移，换算收在纯核心一处（§4.3） |
| 4 | U9 §4.1 体量（纸面） | 体素平面档一 / 档二约 1.7 MiB、档三约 13.5 MiB | 那是「样例自带一张平面」的数。落进全局平面后是平面尺寸决定：240² × 48 × 4 面 = 约 10.5 MiB，三档相同（纸面） | 量级无碍；数字以本文为准（§4.4） |
| 5 | U9 表 CV-4 | 样例雾「宿主常量，三档同读」 | 宿主（蓝本 §5.3）不设雾；雾只有 `VIEW.*` 与 `updateFluidFog` 两个来源（§1.2） | 归子项：写 `VIEW.fogNear / fogFar`，档三乘 K（§7.1） |
| 6 | 蓝本 §8.2 Q3 候选 (c) | 用 `ModeKit.spawn` 把人物传到机位 | 书签机位与人物站位是两个点，S5 悬空（§1.6） | 不采；取 `mount` 或引擎口（§6） |
| 7 | 票面要求 3「人物参数 ×K」 | 语焉不详是哪些参数 | PLAYER 的 14 个数值字段同乘 K 即全部（§1.4） | 覆盖层 = 改表 ＋ 字段清单守门（§2） |

---

### 1.10 宿主契约现状（第一轮读的是 `tw2 @ 22ef2da`；续令时点按 `86b1cb4` 复核，标「续令时点」的行号是后者）

**事实**

| 面 | 现状（锚） | 对子项的含义 |
|---|---|---|
| 三槽家族 | `DEMO_SLOTS`（`js/demo-host-core.js` L23–27）：`size → wtSize`、`ratio → wtRatio`、`lod → wtLod` | **尺寸槽的 URL 参数名就是引擎的 `wtSize`** |
| 判档 | `current(slotId, params)`（L78–85）原样返回 URL 上该槽参数的字符串；没有提供方返 `''` | 不做清单校验、不回落基线：`ctx.tier` 可能是空串或垃圾值 |
| 决策 | `plan`（L127–145）：只有「本槽是当前主变量（`wtItem`）且提供方是即时型」才 `instant`；其余（含从空壳首进、跨子项）一律 `reload` | 比例提供方声明 `instant` 即可；首进由宿主重载带进来 |
| 归一 | `nextParams`（L90–105）：其它**已接入**槽按发起子项的 `fixedTiers` 或各自基线归一；**未接入槽的参数原样保留** | `fixedTiers: {size: '240'}` 只在尺寸槽已接入（demo ② 已挂载）时才把 `wtSize=240` 写进 URL；没接入时要靠入口 URL 自带 |
| 挂载 | `mountItem(item)`（`js/demo-host.js` L239–247）：登记 → 重渲染档位条 → 宿主已启动且 `wtItem` 正是它则立即 `item.enter({tier})` | 子项脚本必须先于这一刻装载完 |
| 即时切换 | `demoRunInstant`（续令时点 L251–311，含 W2-04 / W2-05）：`demoBusy = true` → `provider.apply(to)`（同步抛错即 `fail`）→ 返回 thenable 则 `document.exitPointerLock()`、挂 1 秒后的「切换中…」、`then(finish, fail)`；量测轮计切档时长 | `fail` 会**再调一次 `provider.apply(from)` 且不等它**：`apply` 必须幂等、可重入 |
| 重载 | `demoRunReload`（约 L314–325）：`wtPose` = 人物站位，`provider.captureState()` 非 null 写 `wtState`，`location.replace`；`demoRestorePose`（L233–247）校验站位在世界坐标界内，出界整条不恢复（W2-04） | 令牌由子项自定；站位由宿主负责 |
| 启动序 | L487–503：读 `wtItem` → **先恢复站位** → `demoStarted = true` → 装子项脚本（现只有 `wtSelftest=1` 的自测脚本）→ 挂上当前主变量就 `enter` | 与蓝本 §3.5 写的「`enter` 之后才恢复站位」**次序相反**；子项的恢复逻辑必须次序无关 |
| 会话当前档 | `demoInstantTier`（即时型不写 URL）；`demoEffectiveParams()`（L45–51）把它叠到入口参数上 | 即时切换后 URL 是旧的；子项自己记当前档，`ctx.tier` 只在进场时读一次 |
| 主循环 | `js/main.js` L383–420：`if (locked \|\| touchPlaying) { physics(dt); … MODES.cur.update(dt); }` → `pumpRemesh(2)` → `CameraRig.apply(camera, dt)` → `updateFluidFog()` → `Avatar.update(dt, camDist)` → `HandView.update(dt)` | 子项 `update(dt)` 在相机装置之前跑，但**桌面光标态（未锁定）下不被调用**；异步等待不能放在它里面 |
| 冻结 | W2-04 落的是**桌面放锁**：异步 `apply` 发起时 `document.exitPointerLock()`，未锁定则主循环不跑 `physics(dt)`（`js/main.js` L383）。`demoBusy` 仍只挡 `plan` | **触屏（`touchPlaying`）上没有冻结**：切换途中推摇杆，人物会在新档里走动。子项的同步段原子完成，保住的是正确性；体验缺口归宿主（§16.2 的 H2） |

**W2-04（`9ea99ff`）已落**：书签条的 DOM 与点击行为（`demoRenderBookmarks`，L157–190：每书签一枚 `button.demo-bm[data-bm]`，点按调 `apply()` 并把 `.demo-bm-cur` 迁到它身上，初始无高亮）；「切换中…」（`DEMO_SWITCH_LABEL_MS = 1000`）；桌面放锁；`wtPose` 越界整条不恢复；跨子项一律重载。

**仍未落**（续令时点，tw2 @ `86b1cb4`，W2-05 施工中）：

| 缺口 | 现状 | 归谁 |
|---|---|---|
| `.demo-bm-cur` 的样式规则 | `css/demo-host.css` 里只有档位条的 `.demo-seg-cur`；书签换了类，看不出高亮 | T-W2 补一张小卡（经理 2026-11-25 裁定：W2-05 之后、W2-06 之前，编号由 T-W2 主定） |
| `provider.restoreState(token)` 的调用点 | 全文件只有 `captureState` 一处调用；蓝本 §3.5 重载型时序第 4 步没实现 | T-W2。子项按「宿主不调」自保（§8） |
| `DemoMode` 对 `item.update(dt)` 的转发 | `DemoMode.update()`（L596–600）只做「锁定即收面板」 | T-W2。子项不依赖，自跑 `requestAnimationFrame` |
| 真实子项的装载清单 | 启动时只按 `wtSelftest=1` 装自测脚本（L500–501） | T-W2a 自己往 `js/demo-host.js` 加一组（§11 的 W2a-05） |
| 触屏上切换期间的冻结 | 见上表「冻结」行 | T-W2 |

W2-05（两轮制与量测面）施工中：建场 / 切档计时已在 `demoRunInstant` 与 `mountItem` 的量测轮分支里。

**对设计的含义**（逐条落到后面各节）

1. `enter(ctx)` 把 `ctx.tier` 当不可信输入：不在清单里就按基线档。
2. `apply` 的同步部分在一个调用内原子完成，不依赖宿主冻结。
3. 子项自己的等待与输入监视用 `requestAnimationFrame`——`item.update(dt)` 收不到。
4. 重载恢复与宿主次序无关：宿主现在不调 `restoreState`，子项在 `enter` 末尾自己按 URL 令牌恢复，`restoreState` 做成幂等。
5. `wtSize=240` 由子项三重保证（§4.4）。
6. 桌面上每次异步切档后指针锁被放开、停在光标态（W2-04 的设计）：走查脚本里要有一句「切完档点一下画面再走」（归 T-W2d）。
7. 书签的当前站高亮是点击驱动的，子项不负责熄它（§6.4）。

---

## 2. 问题一（Q4）：人物参数覆盖层

蓝本 §8.2 Q4 要答四件：落在哪、注入时机、还原时机、怎么做到「人物物理尺寸不变、方块减半」而不碰六绑定。

### 2.1 结论

**覆盖层落在 `js/demo-ratio-core.js`（纯核心），作用对象是 `js/config.js` 的 `PLAYER` / `CAM` 两张表；`js/config.js` 文件零改动。** 做法是运行期改写这两张表的属性值，配一条逐字段枚举的守门测试。

### 2.2 三个候选

| 候选 | 做法 | 裁决 | 理由 |
|---|---|---|---|
| (a) 行为进主线 | `js/config.js` 里加「按格长缩放」的函数，主线自己会缩放 PLAYER | 否决 | 主线多出一段只有 demo 调用的行为，产线路径背上一个永远用不上的分支；`js/config.js` L156–160 的既有原则就是单消费者常量不留共享命名空间。真要做是 T-W6 的事 |
| (b) 声明进主线 | `js/config.js` 里只加一张冻结的字段分类表（无函数、无行为），demo 读它 | 可行，备选 | 知识与字段定义同处；代价是删 demo 时要多删一处，主线多一个只有 demo 读的顶层名。若需求线坚持「落位 = 代码在 config.js」，取这一案，原文见 §16 Q-A1 |
| (c) 全在 demo | 分类表与行为都在 `js/demo-ratio-core.js`；守门测试把 `PLAYER` / `CAM` 的键与分类表逐个对 | **选定** | 删除边干净（删 demo 文件即回到主线原样）；「分类表离开被分类的表会静默不全」这个风险由守门测试兜住，不靠摆放位置 |

票面挂靠点写「`js/config.js`（PLAYER 覆盖层的落位）」。本文按「覆盖层**落在 PLAYER 表上**」读：它的作用对象是那张表，数值只引那张表、不抄数（票面要求 3 原文）；代码住 demo 文件。这个读法请需求线确认（§16 Q-A1）。

### 2.3 形状

纯核心里只有一张表和一个纯函数：

```js
/* js/demo-ratio-core.js */
const DEMO_CELL_UNIT = Object.freeze({
  player: Object.freeze(['hx', 'hz', 'height', 'eye', 'modelScale', 'speed', 'sprint',
    'jump', 'gravity', 'flyVert', 'fallCap', 'substep', 'voidY', 'reach']),
  unscaled: Object.freeze(['heldItem', 'autoJump']),
  cam: Object.freeze(['dist', 'shoulder', 'lift', 'minDist', 'margin', 'hideDist']),
});

/* 纯函数：不改入参，返回缩放后的两张新表；k = 1 时与入参逐字段相等 */
function demoRatioOverlay(basePlayer, baseCam, k) { /* … */ }
```

装配在 `js/demo-ratio.js`，只有三步：挂载时 `Object.assign({}, PLAYER)` / `Object.assign({}, CAM)` 存基线；`setK(k)` = `Object.assign(PLAYER, demoRatioOverlay(basePlayer, baseCam, k).player)`，CAM 同款；`k = 1` 即还原。

三条写死在测试里的不变量：

- **完备**：`Object.keys(PLAYER)` 恰等于 `player ∪ unscaled`，`Object.keys(CAM)` 恰等于 `cam`。主线将来给 `PLAYER` 加字段，这条必红。
- **纯**：`demoRatioOverlay` 不改入参；`k = 1` 时返回与入参逐字段 `===`。
- **可逆**：档三值 ÷ K 与基线逐字段 `===`（K = 2 时乘除都精确）。

### 2.4 为什么是「14 个数值字段同乘 K」，不用再分长度 / 速度

§1.4：格长变、时间轴不变，长度、速度、加速度同乘一个系数。`modelScale` 的模型以格计，也同乘。所以分类只有「随格长缩放」与「不带单位」两类。

`voidY` 是绝对世界坐标（坠出世界判定线），同乘 K 后仍在世界下方，样例里不可达——按缩放处理，注释写明。

### 2.5 注入与还原时机

| 时机 | 动作 | 锚 |
|---|---|---|
| 进场 `enter(ctx)` | 先 `setK(1)`，世界建好后 `setK(ctx.tier 对应的 K)` | 宿主在 `enter` 的 Promise 完成前不解冻 |
| 切到档三 `apply('small')` | `setK(1)` → `loadScene` → `setK(2)` → 站位换算，四步在同一个调用内 | §5.3 |
| 切回档一 / 档二 | `setK(1)` | 同上 |
| 失败回滚 | 宿主再调一次 `apply(from)`，而 `apply` 的第一步就是 `setK(1)`，回滚天然正确 | §1.10 |
| 退出 `exit()` | `setK(1)` | — |
| 跨子项 | 重载 = 新页面 | — |

不做的：不写任何存储；不写玩家六绑定（站位换算走 `ModeKit.spawn`，§2.6）；不碰 `GLIDE` / `FLUID`（前者在 demo 会话里不可达——没有翼可装备；后者的失真进告知清单，§7.5）。

### 2.6 不碰六绑定，站位怎么做到「不变」

逻辑站位永远用 home 坐标记。换档时先 `fromWorld(pos, 旧档)` 得到 home 站位，再 `ModeKit.spawn(toWorld(home, 新档), {yaw, pitch})`（`js/mode-kit.js` L79–87：`kitSpawn` 清速度、落朝向）。yaw / pitch 无量纲，原样带过去。

`kitSpawn` 把 `onGround` 置 false、速度清零，下一步物理照常落地；换档若发生在跳跃途中，离地高度按米不变（y 方向也按 O 点缩放），人会落回地面。

### 2.7 档三的真实人物怎么 ×K

覆盖层把 `PLAYER.modelScale` 乘了 K，但 avatar.js 只在装载期读它一次（§1.5）。票面把 `js/avatar.js` 标成「只读参照」，所以选定不改文件的做法：

- 挂载时在场景里按结构找出真实人物的根节点：`scene` 的直接子节点里，是 `THREE.Group`、且有四个以上「各含一个 `Mesh` 的 `Group`」子节点的那些，去掉子项自己建的静态小人，**必须恰有一个**。
- 每次 `setK` 之后对它 `root.scale.setScalar(PLAYER.modelScale)`——读的是覆盖后的表，与 avatar.js L57 是同一个式子。
- 自检不过（找到 0 个或多个）就不缩放，并在状态行报「人物模型缩放未生效」。宁可报红，不要静默半高。

观察态里画面上的是静态小人，它的缩放由子项直接写（§6.3）；这一节只影响自由走动。

备选：avatar.js 的返回对象里加一行 `rescale()`（`root.scale.setScalar(PLAYER.modelScale || 1)`）。更干净、可单测，但要需求线放开「只读参照」（§16 的 Q-A9）。

---

## 3. 问题二（Q5）：档二细件的网格化与号段

### 3.1 结论

**细件 = demo 自己在主线程建的私有网格；细件格在引擎世界里是空气；碰撞走「额外整格实心」。不需要新方块 id，不需要图集格——停票条款不触发。**

### 3.2 候选

| 候选 | 做法 | 裁决 | 理由 |
|---|---|---|---|
| U9 §5.5 的建议（主线原生） | `js/config.js` 的 BLOCKS 加旗标行，`js/mesh-core.js` 加形状分支 | 否决 | ① 票面明写 mesh-core「只读参照，不改」；② 形状分支必须改 Worker 导入的文件才生效（§1.1）；③ 新 BLOCKS 行会牵动调色板可见性与金样测试（上一轮核对）；④ 细件机制不转正（票面要求 6），为丢弃式样例场动主线不划算 |
| 洞号 id | 借一个没有 BLOCKS 行的 id | 否决 | 网格化直接 TypeError（§1.1） |
| 既有薄块（`pushThin`） | 用现成的薄块形状做半砖 | 否决 | 只有底部薄块、走纯色通道没有像素窗；做不出上半砖、楼梯、栅栏；且仍要新 BLOCKS 行 |
| 运行期给 mesh-core 补形状 | 不改文件，运行期塞函数 | 否决 | 塞不进 Worker；主线程兜底路径与 Worker 路径会分叉 |
| **私有网格** | 细件几何由 demo 产出，材质与取光照抄 mesh-core 的规则 | **选定** | 零主线改动；图集零新格；外观完全由 demo 文件决定，删掉即无痕 |

### 3.3 三件套

**几何**（`js/demo-ratio-mesh-core.js`，纯核心）：细件全部是轴对齐盒子（§1.7：按格内分数坐标算 UV，像素窗自然出来）。接口：

```js
/* list: [{x, y, z, tile, box: [x0, y0, z0, x1, y1, z1]}]，box 是格内 0..1 的分数坐标
   ctx:  {light(x, y, z) → {sky, block}（0..15）, opaque(x, y, z) → boolean, cols, rows}
   返回 makeTexGeo 认的形状：{positions, normals, uvs, sky, block, indices} */
DemoRatioMesh.boxes(list, ctx)
```

每个盒子六个面，每个面四顶点、六个索引，规则与 mesh-core 的标准面逐条对应：

| 规则 | mesh-core（锚） | 私有网格 |
|---|---|---|
| 剔面 | 邻格是不透明普通实心则剔（L595） | 贴着格边界的面，邻格 `opaque` 为真则剔（半砖底面贴地、窗台背面贴墙） |
| 取光 | 面朝向邻格的 sky / block ÷ 15，四顶点同值（L598） | 贴边界面取邻格；落在格内部的面取本格 |
| UV | `faceUV(dir, cor)` 再 `(tc + u) / cols`、`(rows − 1 − tr + v) / rows`（L603–605、L44–57） | 同一个映射，`cor` 换成格内分数坐标 |
| 索引 | `n, n+1, n+2, n+2, n+1, n+3`（L609） | 同 |

**装配**（`js/demo-ratio.js`）：`ctx.light` 读 `lightSkyAt` / `lightBlockAt`，`ctx.opaque` 读 `isOpaque(getBlock(...))`；`new THREE.Mesh(makeTexGeo(DemoRatioMesh.boxes(...)), atlasMat)` 挂进场景。全部细件合成**一个**网格（一次 draw call）。

取光必须在光场算完之后：`loadScene` 内部才算光场，所以私有网格在 `loadScene` 返回之后装配。

**碰撞**：见 §3.4。

### 3.4 额外整格实心与主线缝 `collideExtra`

需要的两处（§1.3）：

- 档二：**每个细件格整格实心**。不分「哪半格实心」——引擎的贴齐是整格的，分了也不自洽；U9 失真项②「站上半砖会悬空半格」说的就是这个结果。
- 三档共有：**裁片止步线**——范围里有格落在裁片盒之外即实心（整列如此）。这样自动跳的净空探测探不到「台阶上方有净空」，不会在隐形墙边连跳。

主线唯一的改动，`js/voxel.js` 两行：

```js
let collideExtra = null; /* 额外整格实心的查询钩子(应用层可选): (x0,y0,z0,x1,y1,z1)=>boolean,
   入参是 collides 圈出的格范围(含端点); 缺省 null = 行为与从前逐字相同 */

function collides(px, py, pz) {
  /* …前文不动… */
        if (isSolid(getBlock(x, y, z))) return true;
  /* ……… */
  return collideExtra !== null && collideExtra(minX, minY, minZ, maxX, maxY, maxZ); /* 原: return false; */
}
```

- 无参数路径：多一次判空，结果与从前相同。
- 子项赋的谓词只有两条判断：范围里有格落在裁片盒之外 → true；范围里有格在细件实心集里 → true。细件实心集是一个 `Set`，键用 `cellIdx`。
- `collides` 的调用方（`stepMove`、自动跳的两次探测、挤压兜底）自动一致，`physics` 一行不动。
- 入参给「格范围」而不是「点」，是为了把契约钉在整格上：亚格实心在这个缝上表达不出来，也就不会被误用。

**与 T-W8 的改动不相邻，但语义相关**（续令时点核过，集成分支 `feat/world-tuning` 的 `afa2c66..7ff13ce`）：T-W8 改的是 `js/voxel.js` 的自动跳条件，diff 全部落在 `physics(dt)` 里（L489–506，＋12 / −2）；`collides()` 在 L258–272 原样未动。本缝的 diff 不与它重叠，两边不会冲突。相关在于 T-W8 给自动跳多加了一次 `collides()` 调用——**受阻复核** `collides(pos.x + dx*0.05, pos.y, pos.z + dz*0.05)`：沿输入方向再挪一小步仍撞才算真被挡；净空探测改为只朝受阻轴探 0.45 格。两次探测都经 `collides()`，额外整格实心对它们同样生效，结果是对的：

- 止步线：复核仍撞（判「真被挡」）；净空探测撞的是裁片外的整列实心 → 不起跳，不会在隐形墙边连跳。
- 细件格：复核仍撞；净空探测在格顶上方 1.05 格 → 上方是空气就起跳，与普通整块台阶一样。

反过来，T-W8 的注释写明复核步距「须大于 `collides` 的贴齐 ε、须小于最窄的可站立间隙」，这依赖 `collides` 的整格语义。本缝的入参是格范围、只表达整格实心，正是保住这个前提的形状。**W2a-01 的改动说明里要提这一句**，并把「止步线前不连跳」写成一条测试（§12.3）。

### 3.5 号段与图集：两个槽的回填建议

| U9 表 SLOT 槽 | 建议 |
|---|---|
| `FINE_PART_BLOCK_IDS`（细件的新方块 id 号段，「待定」） | **空**——细件不进 BLOCKS |
| `FINE_PART_ATLAS_TILES`（细件占用的图集格，「预期为空」） | **空**——只用母格 `T_PLANKS = 8`、`T_COBBLE = 4` 的像素窗 |

票面要求 6「若非改主线不可（例如需要新方块 id 号段 / 图集格）→ 停票回报需求线」：这两样都不需要。**主线有一处改动（`js/voxel.js` 两行）**，属票面验收项括注里的「文件 diff 边界清单」，不是停票条件；请需求线按 §10 的清单把括注补全（§16 Q-A7）。

### 3.6 细件格的世界状态一览

| 东西 | 引擎世界里 | 私有 |
|---|---|---|
| 细件格 | 空气（光场照常把它当空气算） | 一个或几个盒子 → 私有网格 |
| 细件格的碰撞 | — | 进细件实心集 |
| 邻居整块朝向细件格的面 | 照常渲染（邻格是空气，不剔） | — |
| 细件贴着邻居的面 | — | 剔（`opaque(邻格)`） |

已知代价：细件不挡光（空气格）、不挡相机射线（`isOpaque` 对空气为假）。前者在户外清晨看不出；后者即第三人称相机可以穿过细件，与它穿过花草、玻璃板是同一类行为。

---

## 4. 问题三（Q1）：档三细格世界与全局体素平面

### 4.1 结论

**档三直接建在引擎的全局体素平面上**（细格就是引擎格，坐标全是整数）；负坐标由一个常量平移收掉；半格步长不存在；渐进铺满与 `rebuildAll` 照用。换算收在纯核心的 `toWorld` / `fromWorld` 一处。

### 4.2 候选

| 候选 | 做法 | 裁决 | 理由 |
|---|---|---|---|
| (a) 子项私有一张平面 | demo 自己的体素存储 | 否决 | 网格化、光场、碰撞、射线、流体全读引擎的 `worldCells`（§1.1、§1.2）；私有平面等于重做整套 |
| (b′) 局部缩放 | 把细格样例按 160 / 192 缩放进默认平面 | 否决 | 引擎坐标是整数格，缩放出非整数格就落不进 `worldCells` |
| (b) 全局平面 ＋ 常量平移 | 细格直接是引擎格 | **选定** | 引擎一行不动；U9 §6.1【实现自由度】明许「档三世界怎么搭」 |

### 4.3 换算

```js
/* js/demo-ratio-registry.js —— 常量只住清单（§9.1）；裁片盒、R、雾、时刻、所需平面一并在这里 */
const DEMO_RATIO_CONST = Object.freeze({
  K: 2,                    // U9 槽 WT-K-DEMO（已确认）
  origin: [48, 24, 64],    // U9 §6.1 的 O
  shift: [32, 0, 16],      // 平面平移 T，见下
});

/* js/demo-ratio-core.js —— 只做换算，不带数据 */
DemoRatioCore.toWorld(p, k);   // p 是 home 坐标；k = 1 原样返回；k = 2 → O + (p − O)·K + T
DemoRatioCore.fromWorld(p, k); // 逆运算
```

K = 2 时三个分量是 `x′ = 2x − 16`、`y′ = 2y − 24`、`z′ = 2z − 48`。

| 点 | home（档一 / 档二） | 档三（含平移） |
|---|---|---|
| 样例世界（延展带外缘） | x∈[16, 112) · z∈[32, 128) | x′∈[16, 208) · z′∈[16, 208) |
| 裁片 | x∈[48, 80) · z∈[64, 96) | x′∈[80, 144) · z′∈[80, 144) |
| 地面顶 | y = 25 | y′ = 26 |
| S0 观察机位 | (75.5, 26.62, 74.5) | (135.0, 29.24, 101.0) |
| S0 人物站位 | (67.5, 25, 76.5) | (119.0, 26.0, 105.0) |

**为什么要加平移**：U9 §6.1 的式子按 96 × 96 米范围展开是 x′ ∈ [−16, 176)，有 16 格落到负坐标，而 `getBlock` 对负坐标一律返 0（§1.2）。`T = (32, 0, 16)` 让细格样例落在 [16, 208)²：西、南各留 16 格（8 米），东、北各留 32 格（16 米）；起点 16 = 1 个区块，所以样例恰占第 1–12 号区块的 144 列，与 U9 §4.1「档三 144 细格区块」对得上。

**y 方向不平移**：地面 26，最高的树冠顶约 y = 33 → y′ = 42，离 `WORLD_H = 48` 还有 6 格；地形底面取 home 的 y = 12 → y′ = 0。这两条写成布局纯核心的边界断言。

**U9 的例值别抄**：§6.1、§8.2 给的档三例值是没加平移的局部值（S0 机位写作 (103.0, 29.24, 85.0)）。清单里只存 home 坐标，档三坐标一律现算（§16 Q-A10 知会设计线）。

**负坐标与半格步长谁收**：负坐标 → `T`；半格步长 → 不存在。「半格」只出现在米那一侧（1 细格 = 0.5 米），引擎格坐标全是整数。

### 4.4 平面尺寸：`wtSize=240`

档三样例 192 格宽，默认的 160² 放不下；白名单里最小的容得下的是 240（`WT_SIZES = [160, 240, 320, 480]`）。整个 demo ① 会话都跑在 240² 上，三档共用。

**三重保证**（§1.10：尺寸槽没接入时宿主不会替它写参数）：

1. 入口 URL 带 `wtSize=240`（访问方式文案归 T-W2d）。
2. 子项声明 `fixedTiers: {size: '240'}`：尺寸槽已接入（demo ② 已挂载）时，重载归一会把它写进 URL。
3. 自愈：子项脚本顶层核 `WT_SIZE !== 240` 就 `location.replace` 补上参数再返回。只跳一次——跳完 URL 已带参数。没带参数直接进 `wtItem=ratio` 也能到 240²，代价是多一次重载。

**纸面代价**（不是实测； iPad 五代零实测）：

| 段 | 160² 默认世界（参照） | 240² · 档一 / 档二 | 240² · 档三 |
|---|---|---|---|
| 体素数组（四张 `Uint8Array`） | 约 4.7 MiB | 约 10.5 MiB | 约 10.5 MiB |
| 全平面光场（每次 `loadScene`） | 123 万格 | 276 万格（×2.25） | 同左 |
| 入队列数 | 100 | 225（含 189 个空列） | 225（含 81 个空列） |
| Worker 实际要算的非空列 | 100 | 36 | 144 |

U9 §4.1 的「1.7 / 13.5 MiB」是按样例自带一张平面算的；落进全局平面后由平面尺寸决定，与档无关。

**紧凑档不预做**：U9 表 SLOT `DEMO_APRON` 的回退档（R = 24 / 雾 14 / 23）触发条件是「iPad 五代内存吃紧时」，回填时点是「实现期实机钉测」。R 与雾做成清单里的两个常量，默认 R = 32 / 雾 18 / 28；要不要动用回退档等 W2a-10 的实测（§16 Q-A9）。回退档在 240² 上同样放得下（160 细格），不与平面尺寸耦合。

**尺寸槽的显示**：`'240'` 不在 demo ② 的三段里，尺寸槽已接入时没有可高亮的段。归 T-W2b / 宿主定显示（§16 Q-A4）。

### 4.5 档三世界里有什么（U9 §6.2 逐条的工程落点）

| U9 §6.2 | 工程落点 | 渲染 |
|---|---|---|
| 1 整块 → 2×2×2 细格 | 发射器按 `part = 'solid'` 展开 | 引擎原生 |
| 2 亚格现状件按米原样保留 | 十字片花草、熟麦：一个 1 米的十字（瓦片用一次）；窗上的玻璃板 | **私有网格** |
| 3 做精项（檐板 / 窗 / 窗台 / 小径 / 细格栅栏 / 草坡） | 都是整细格 | 引擎原生 |
| 3 树冠圆化 | 程序化规则：每个水平层凸角削 1 细格、凹角补 1 细格、层间不圆化、包围盒不变 | 引擎原生 |
| 4 不含细格内的细件 | 发射器在档三不产出 `part = 'fine'`（测试断言） | — |
| 5 对照台是固定展品 | 台面按 1 米格发射（每格 2×2 细格同材质）；九件展品照 U9 §4.2 D 表 | 引擎原生 |

档三的私有网格只剩十字片与玻璃板两类；档三的额外整格实心只有止步线。

十字片在档三不能用引擎的十字块拼：引擎十字块一格一张完整瓦片，四个拼起来是四棵小草，不是一棵 1 米的草。私有的 2× 十字形态与米制尺寸不变，贴图密度则与档一相同（瓦片里只有 16 × 16 的信息，这是素材上限，不是实现取舍）。

---

## 5. 问题四（Q2）：即时型切换的世界替换

### 5.1 结论

**基线 = 清场 ＋ `loadScene` 重建 ＋ 一次排空。** 三档网格并存不预做，列为按实测门控的备选。

### 5.2 候选

| 候选 | 做法 | 裁决 | 理由 |
|---|---|---|---|
| (a) 三档网格并存、切可见性 | 进场建三次，换档只切 `visible` | 备选（门控） | 换档瞬时、没有逐列弹入。但体素数据只有一份（碰撞、光、射线都读它），换档要换四张表并清 `topCache`；三份网格常驻（36 ＋ 36 ＋ 144 列）；要伸手进 world.js 的内部记账。P2 / P3 必须先有它（§7.3） |
| (b) 清场 ＋ `loadScene` 重建 | 每次换档走引擎正路 | **选定** | 无残影是引擎的既有保证（§1.2）；代码最少；代价是每次全平面光场 ＋ 全列入队 |
| (c) 单场原位改写 | 只改差异区块，`markDirty` 局部重建 | 否决 | 档三与档一 / 档二没有共同区块；光场仍要全量；省不了大头 |

### 5.3 `apply` 的时序

```text
apply(tierId)                       返回 Promise；幂等、可重入
  ① setK(1)                         覆盖层回基线
  ② 清自己的：私有网格、静态小人、细件实心集；collideExtra = null
  ③ loadScene(() => DemoRatioLayout.build(tierId, 发射器))      同步：写引擎格，顺手收私有件清单
  ④ setK(k)；写 VIEW.fogNear / fogFar 与 scene.fog
  ⑤ 装配私有网格；给 collideExtra 赋谓词
  ⑥ 站位换算（ModeKit.spawn）
  ⑦ return 排空的 Promise           从这里起才是异步
```

①–⑥ 在一个调用内跑完、中间不让出。宿主的冻结只有桌面放锁一种，触屏上没有（§1.10），所以设计上不依赖它：下一步物理面对的已经是新世界、新站位、新参数，三者永远一致。⑦ 异步等的只是画面。宿主在 ⑦ 期间会做两件事（W2-04）：桌面上放开指针锁；超过 1 秒在状态行出「切换中…」。

排空（用 `requestAnimationFrame`，不用 `item.update`——后者在桌面光标态下不被调用）：

```js
function drained() {
  return new Promise((res) => {
    const tick = () => {
      while (fillQueue.length || remeshQueue.length) pumpRemesh(1e9);
      if (inFlight.size === 0 && !fillQueue.length && !remeshQueue.length) res();
      else requestAnimationFrame(tick);
    };
    tick();
  });
}
```

- Worker 路径：第一拍把两队列全派发；之后每拍只看 `inFlight` 是否归零（回包时 `inFlight.delete(k)`，`js/world.js` L528）。
- 同步路径（`file://`）：第一拍的 `while` 里预算是 1e9，一次建完。
- Worker 加载失败会回落同步并把在途的列退回 `remeshQueue`（L531–539），所以每一拍都重泵一次，不只在第一拍。
- 幂等与重入：每次 `apply` 从 ① 重新来过；上一次还没排完的 Promise 照常 resolve，宿主对过期的那次不做任何事（§1.10）。

### 5.4 无残影：三类拥有者

| 东西 | 谁拥有 | 谁清 |
|---|---|---|
| 区块网格 | 引擎（`chunkMeshes`） | `clearWorld()`：卸载全部，`meshGen++` 作废在途回包 |
| 私有网格、静态小人 | 子项（自己的清单） | 第 ② 步，先于 `loadScene` |
| 常驻的非世界物（天色、日月、云、真实人物） | 引擎 | 不清，三档共用 |

**证明方式**：vm 测试在每次 `apply` 后做一次场景普查——`scene` 下每个 `Mesh` 要么在 `chunkMeshes` 里，要么在子项清单里，要么属于进场前登记的常驻集合；出现第四种即红（孤儿 = 残影）。

### 5.5 耗时与门控

纸面量级：档三的一次切换 ≈ 「默认世界一次全量网格化的 1.4 倍」＋「2.25 倍的光场」＋ 225 列的打包派发。桌面应在几百毫秒量级；iPad 五代未知。

门控放在 W2a-10（人腿）：在 iPad 五代上读宿主量测轮的「切档 X.XX s」（W2-05 的读数条）。超过约 2 秒才启用下面两条，不预做：

- **跳过空列**（十行以内）：`loadScene` 之后把 `fillQueue` 里与样例区块盒不相交的项摘掉，派发量 225 → 36 / 144。要按名改引擎的队列，属于 demo 对引擎内部的伸手，删除边里一并写明。
- **三档网格并存**（§5.2 的 (a)）：换档零重建。只有 P2 / P3 要做时才值得。

**冻结帧替身**（可选，同样按实测门控）：排空期间画面是空的——区块网格一清，要等 Worker 回包才逐列出现。怕难看可以在第 ② 步之前 `renderer.render` 一次、把画布 `drawImage` 到一个盖在画布上的 2D `<canvas>`，排空完成后撤掉：看到的是「旧画面定住 → 新画面整体出现」，没有逐列弹入，也不是过渡动画（U9 §7.4【设计定稿】无过渡动画、无淡入淡出）。

---

## 6. 问题五（Q3）：观察机位与书签

### 6.1 结论

**观察机位复用 `CameraRig.mount`（载具锚源口），零主线改动。** 代价是观察态里真实人物被隐藏，站位上另放一个静态小人；朝向沿用玩家的 yaw / pitch（经 `ModeKit.spawn` 落，不直写六绑定）。

### 6.2 候选

| 候选 | 做法 | 裁决 | 理由 |
|---|---|---|---|
| (a) 引擎加覆盖机位口 | `js/camera-rig.js` 加 `override(pose)` | 备选 | 更干净，但要动引擎文件并过引擎层评审（蓝本 Q3(a)）；票面挂靠点没列这个文件。引擎层若愿意收，子项只换 `setLook` 一个内部函数 |
| (b) 运行期包住 `CameraRig.apply` | 不改文件 | 否决 | 改写了「唯一入口」的行为，偏离要登记（蓝本 Q3(b)） |
| (c) 把人物传到机位 | `ModeKit.spawn` | 否决 | S5 是悬空机位；第三人称相机会退到人物身后 3.2 格（§1.6） |
| (m) 复用 `mount` 锚源口 | `CameraRig.mount(() => 机位)` ＋ 临时覆盖 `CAM_TANK` | **选定** | 用的是相机装置自己的公开口，「唯一入口」没有被绕过；零主线改动 |

### 6.3 选定做法与它的四条代价

进观察态：`ModeKit.spawn(停车位, {yaw: 机位朝向, pitch: 机位俯仰})` → `CAM_TANK.dist = 0.01`、`CAM_TANK.lift = 0` → `CameraRig.mount(() => 机位坐标)` → 在站位放静态小人。
出观察态：`CameraRig.mount(null)` → 还原 `CAM_TANK` → 撤静态小人 → `ModeKit.spawn(toWorld(站位), {yaw, pitch})`。

| 代价 | 处置 |
|---|---|
| 真实人物被隐藏（挂载期间 `apply` 恒返回 0，`js/camera-rig.js` L79） | 站位上放 `MobLookKit.puppet('player')` 的静态小人（`js/mob-look-kit.js` L460–477 是公开 kit，`js/paper-doll.js` L51 有先例）。缩放直接写它的 `root.scale`，取 `PLAYER.modelScale`（读的是覆盖后的表，单一来源）——**观察态里的人物缩放不依赖 avatar.js**。S5「无人物」：不放小人，人物停在机位正后方（画幅外） |
| 偏移是载具参数（`CAM_TANK = {dist: 6.5, lift: 1.6, …}`） | 临时覆盖 `dist` / `lift`，出观察态与 `exit()` 时还原。不覆盖的话相机在锚源身后 6.5 格，锚源到相机之间还要过一道防穿墙射线——纸面核算 S1：锚源落在小屋室内，射线穿北墙，相机会被拉走 |
| 相机身后 0.4 格内有不透明方块时会被推离约 0.35 格（L70 的射线长 `len + 0.4`） | 写成书签的前置条件测试：逐书签从机位沿「身后」方向打 0.41 格，必须无命中。纸面看 S0–S6 的机位都在空旷处 |
| 切视角键在观察态被锁，会弹「🚙 驾驶中 · 视角锁定」（L84） | `DemoMode.onKey` 只绑了 `[` `]` 与 B（L601–606），没有切视角键；若 `js/input.js` 另有全局键位，在子项 `onKey` 里吞掉。实现期核 |

顺带两条是好处：挂载期间第一人称手持视图按 `mounted` 隐藏，观察画面里没有手；`cycle()` 被锁，观察态不会被误切成第一人称。

### 6.4 观察态与自由态（书签与自由走动怎么并存）

| | 观察态 | 自由态 |
|---|---|---|
| 怎么进 | 点书签 | 观察态下推摇杆或按方向键 |
| 相机 | 位置钉在机位；朝向 = 玩家 yaw / pitch，可拖动环视，再点书签复位 | 第三人称跟随（引擎规则） |
| 画面里的人 | 静态小人在站位（S5 无） | 真实人物，从站位走起 |
| 移动输入 | 转入自由态 | 正常 |
| 当前站高亮 | 该书签（宿主在点按时迁移 `.demo-bm-cur`） | **仍亮着上一次点的书签。** 高亮是点击驱动的，子项不替宿主熄它；设计线若要求走开即熄，需宿主加一个轮询口（§16.2 的 H5） |
| 切档时 | 机位按 `toWorld` 换算、朝向不变；站位换算 | 站位按 `toWorld`、相机距离按 ×K，构图不变 |

U9 §8.1 的标准动作（点书签 → 四连切档静看 → 记录 → 站后自由走动）落在这两个状态上。这一段交互 U9 没有规定，是接缝内裁定，请设计线过目（§16 Q-A6）。

书签条的 DOM 与点击行为已随 W2-04 落地（§1.10），但 `.demo-bm-cur` 目前没有样式规则，看不出高亮；补规则归 T-W2 的一张小卡（W2-05 之后、W2-06 之前，编号由 T-W2 主定）。T-W2a 的人腿（W2a-09）排在它之后。

### 6.5 书签数据

清单 `DEMO_RATIO_BOOKMARKS` 八条，照 U9 §8.2 誊抄，一律 home 坐标：`{id, label, cam: {x, y, z, yaw, pitch}, stand: {x, z} | null, look}`。`look` 是 G3 要的那句「看什么」，取该站判据。

U9 没给站位的人物朝向。缺省面北（出生朝向，U9 §4.1 锚点 `ADV_SPAWN` 面北），请设计线确认或补给（§16 Q-A5）。

---

## 7. 问题六（Q6–Q8）：受控变量、数据来源、P2 / P3

### 7.1 表 CV 逐行归属（Q6）

三类归属：**宿主已有** / **引擎已有** / **子项**；最后一列标出真正需要新入口的行。

| # | 恒定量 | 归属 | 怎么保证 | 需新入口？ |
|---|---|---|---|---|
| CV-1 | 样例的物理布局 | 子项 | 同一个发射器派生三档（§7.2） | 否 |
| CV-2 | 相机位姿与 FOV | 子项 ＋ 宿主 | 书签是机位唯一来源（§6）；切档时机位按 `toWorld` 换算、朝向不动；FOV 72° 引擎既有；宿主负责冻结（W2-04） | 否（`mount` 是既有口） |
| CV-3 | 时刻与光照 | 子项 | 进场写 `dayTime = 0`，不置 `dayCycleOn`；样例内不放光源 | 否 |
| CV-4 | 雾 | 子项 | `VIEW.fogNear = 18·k`、`VIEW.fogFar = 28·k`，同时写一次 `scene.fog`（§1.2） | 否 |
| CV-5 | 人物 | 子项 | 覆盖层（§2）；静态小人 / 真实人物的缩放读同一张表 | 否 |
| CV-6 | 操作 | 宿主不改输入配置；子项管换算 | 覆盖层（§2） | 否 |
| CV-7 | 渲染设置（判读轮） | 宿主 | `wtRound`（W2-05） | 否 |
| CV-8 | 样例世界范围 | 子项 | R 与雾是清单常量；止步线 = `collideExtra` | **是：`collideExtra`** |
| CV-9 | 动态元素 | 宿主 ＋ 子项 | 空壳场无怪；子项不刷怪、不放掉落物；水路三格建场后流体应无待处理项（测试断言） | 否 |
| CV-10 | 宿主与 PerfKit 的呈现 | 宿主 | 两轮制 | 否 |

十行里只有 CV-8 需要新入口，就是 §3.4 那两行。这张表减去宿主已做的，就是 §11 的卡序。

### 7.2 布局数据的来源（Q7）

**唯一来源**：`js/demo-ratio-registry.js` 里的布局数据 ＋ `js/demo-ratio-layout-core.js` 里的一个发射器 `DemoRatioLayout.build(tier, emit)`。发射器对每个方块调一次 `emit(x, y, z, id, part)`，`part ∈ {solid, canopy, cross, pane, fine, exhibit}`；档一 / 档二的 `emit` 直接落 `setBlockRaw`，档三的 `emit` 按 §4.5 的表展开。

| 数据 | 来源 | 守卫 |
|---|---|---|
| U9 §4.2 A 表的实景件（小屋、三棵树、农田、东栏、踏石、石带、小径） | 誊抄 U9 §4.2 | 关键锚点在测试里再手抄一遍对表 |
| 树形 | `js/scene-kit.js` 的既有树生成器，只读调用（U9 §8.2 修订记录：树形按 js/scene-kit.js:58-76） | 同一棵树在 home 图与样例里逐格相同 |
| 42 件草丛 / 花 / 南瓜的位置 | **U9 只给件数、没给坐标。** 实现期用一次性探针导出「实景裁片快照」进清单；探针命令记进测试文件头 | 守门测试用 vm 装具重跑 home 图，核对快照逐格一致——主线改了出生小屋一带就红 |
| 样例专属件（草坡、坡道小径、对照台、延展带） | 程序化生成，规则照 U9 §4.2 B 表 | 高度表逐行测试 |

WA-13 的清件 18 件与截断规则在发射器里，清单外不散落坐标。

**三档布局等价的机器核（CV-1）**：

- 档二 − 档一 = 恰好「细件格变空气」＋ U9 §5.6 的做精项（一张显式差异清单）；清单外逐格相同。
- 档三降采样（每 2×2×2 细格取「任一非空」）≈ 档一，差异恰是 U9 §6.2 列出的重做项。
- 布局表里的每个锚点经 `toWorld` 后落在预期的细格。

**树冠圆化是程序化的**：一个纯函数吃一层 5×5 或 3×3 的掩码，吐 10×10 或 6×6 的细格掩码——凸角削 1 细格、凹角补 1 细格、层间不圆化、包围盒不变。测试锁三样：掩码快照、包围盒不变、层数不变。

### 7.3 P2 / P3（Q8）

U9 §7.4 的标注：P1 是【设计定稿】判读基线；P2、P3 是【UI 建议】；「成立路径：只有 P1 是判读所必需的；P2、P3 关掉不影响任何走查项」。

一条前置事实：P2 的两格缩略与 P3 的三视口都要「另两档的画面」与当前档同时存在，所以**必须先有三档网格并存**（§5.2 的 (a)）。基线 (b) 做不出来——另两档的网格已经清掉了。

**建议：首版只做 P1；P2、P3 不进卡序**，作为范围项请需求线裁（§16 Q-A3）。这与派令红线「对比呈现不依赖任何未实测的三视口帧率」同向。

若要做，形状先定在这里，等 `DEMO_PERF_IPAD5` 实测之后排：三档网格并存 → 同一个 renderer 多视口（`setViewport` / `setScissor`），缩略相机纵横比 = 主视口、垂直 FOV 72°；「松手」= 输入静默若干毫秒后重画缩略，静止时零每帧成本；展开 / 收起不进 URL（`wt*` 参数归蓝本 §3 冻结），会话内记，缺省按 WA-7（桌面展开、iPad 收起）；挂载点 `.demo-aux`；iPad 上不提供 P3。

### 7.4 偏离四参数与已裁四项不动

覆盖层不改基线值：`jump` / `gravity` / `flyVert` / `fallCap`（PO 已裁不扩围）与步速 / 疾跑 / 碰撞宽 / 模型缩放（T-W1b）都只在 `demoRatioOverlay(base, k)` 里被读。T-W1b 复验若有回退，三档同时跟随——这正是「数值只引 PLAYER 表、不抄数」换来的。

### 7.5 失真项告知清单的补齐

U9 §8.1 已列 ①–⑤，并写「spec 原文『等』字的其余失真项由 T-W2a 按 spec 补齐」。本轮读引擎新发现下面几条，建议并入；告知动作的执行归 T-W2d。

| # | 失真 | 档 | 依据 |
|---|---|---|---|
| ⑥ | 人物迈步的动画频率变快（纸面约 1.8 倍；走图速度本身三档相同） | 档三 | `js/avatar.js` L247–249 的相位速度随「格每秒」走（§1.5） |
| ⑦ | 细件不挡光、不挡第三人称相机 | 档二 | §3.6 |
| ⑧ | 在水里的游速与水中雾的米制值减半（样例内只有农田水路三格） | 档三 | `FLUID` 与 `updateFluidFog` 的常量不在覆盖层内（实现期核） |
| ⑨ | 天上的云若按世界坐标锚定，三档位置不同 | 三档 | 实现期核；若是，建议 demo 会话内隐藏云 |

---

## 8. 问题七（Q10）：契约对表

蓝本 §3 冻结了 `provider` / `item` / `plan`。比例子项逐条对如下，右侧是子项给的答案。

| 契约点 | 子项的答案 |
|---|---|
| `provider.tiers` | 三段：`now`「现状」· `fine`「按《我的世界》不缩 + 格内细件」· `small`「缩小方块」。文案是 U9 §7.9【设计定稿】的 P14 原文，一字不改；id 入口参数安全 |
| `baseline` / `protocol` | `'now'` / `'instant'` |
| `apply(tierId)` 同步还是 Promise | **一律返回 Promise**（两条网格化路径都一样），在排空完成后 resolve。宿主放不放指针锁不由子项决定，子项不碰指针锁 |
| `apply` 的幂等与重入 | 每次从「回基线 → 清自己的」重新来过（§5.3）；宿主回滚时再调一次 `apply(from)` 是安全的 |
| `enter(ctx)` 何时 resolve | 建场 ＋ 排空之后。渐进铺满的尾巴**算在**建场时长里（蓝本 §5.5 的计时口径把这一步交给子票） |
| `ctx.tier` | 当不可信输入：不在清单里按基线档 |
| `readTier` | 不提供。宿主已是会话内当前档的记录者（`demoInstantTier`），子项只在 `apply` / `enter` 里被动跟随，免得两个真源 |
| `note(tierId)` | U9 §7.9 的三句，档一那句即限定语 |
| `captureState()` / `restoreState(s)` | 令牌是 `JSON` 串：`{v: 1, tier, view: 'look' \| 'free', station}`。**不存站位**——站位归宿主的 `wtPose`。`restoreState` 幂等，且分三种情况：令牌是本子项的 → 按令牌恢复观察态 / 自由态，令牌里的档与当前档不同时把站位按两档换算；令牌不是本子项的（跨子项重载会带来别的子项的令牌）或缺席 → 回缺省站位（S0 全景、观察态），**不采信宿主恢复的 `wtPose`**（那是别的世界的坐标） |
| 重载恢复的次序 | **宿主目前不调 `restoreState`**（W2-04 没有落调用点，`js/demo-host.js` 里只有 `captureState` 一处调用），现状又是先恢复站位后 `enter`，与蓝本 §3.5 相反。做法：`enter` 末尾自己读 URL 上的 `wtState` 调一次 `restoreState`；宿主将来补上调用是无害的重复 |
| 书签与自由走动怎么并存 | 两个状态，见 §6.4 |
| `bookmarks` | 八条（S0–S7），`apply()` = 进该站的观察态；S7「踩踏」是自由态跟随，`apply()` = 把人物放到展台前 |
| `columns` | U9 §8.5：专用读数① = 体感观察项编号（O-1 … O-4），专用读数② 留空 |
| `fixedTiers` | `{size: '240'}`（§4.4） |
| `exit()` | 回基线、卸载相机锚源、还原 `CAM_TANK`、清私有件、`collideExtra = null` |

子项的骨架（名字在 §9 冻结）：

```js
/* js/demo-ratio.js 文件尾 */
DemoHost.mountItem({
  slot: 'ratio',
  title: '① 方块比例',
  provider: {tiers, baseline: 'now', protocol: 'instant', apply, note, captureState, restoreState},
  enter, exit,                                 // 不提供 update：宿主不转发，子项自跑 requestAnimationFrame
  bookmarks,                                  // 八条
  columns: {read1: '体感观察项（O-1…O-4）', read2: ''},
  fixedTiers: {size: '240'},
});
```

---

## 9. 契约定形（名字冻结）

本节的名字一旦落进实现即冻结；改名要走架构澄清。五个脚本按「清单 → 核心 → 布局核心 → 几何核心 → 装配」的依赖序装载，这个序同时是宿主子项清单里 ratio 一组的序。

### 9.1 文件与顶层名

| 文件 | 后缀语义 | 顶层名 | 一句话 |
|---|---|---|---|
| `js/demo-ratio-registry.js` | `-registry` 清单唯一权威 | `DEMO_RATIO_CONST`（K、O、T、裁片盒、R、雾、时刻、所需平面）· `DEMO_RATIO_TIERS`（id / 档名 / 当前档一句话）· `DEMO_RATIO_BOOKMARKS`（八条，home 坐标）· `DEMO_RATIO_LAYOUT`（实景裁片快照 ＋ 样例专属件的规则参数）· `DEMO_RATIO_FINE_PARTS`（细件盒表，1/16 格） | 纯数据，没有函数；与宿主的 `js/demo-record-registry.js` 同体例，文件尾带 CommonJS 导出守卫供单测 |
| `js/demo-ratio-core.js` | `-core` 纯核心 | `DEMO_CELL_UNIT` · `demoRatioOverlay(basePlayer, baseCam, k)` · `DemoRatioCore{toWorld(p, k), fromWorld(p, k), clipBox(k), tierK(tierId)}` | 覆盖层与坐标换算 |
| `js/demo-ratio-layout-core.js` | `-core` | `DemoRatioLayout{build(tier, emit), roundLayer(mask)}` | 同一张表派生三档 |
| `js/demo-ratio-mesh-core.js` | `-core` | `DemoRatioMesh{boxes(list, ctx)}` | 细件与十字片的几何 |
| `js/demo-ratio.js` | 无后缀（THREE / DOM 装配） | `DemoRatioItem`（子项对象）；文件尾 `DemoHost.mountItem(DemoRatioItem)` | 装配：建场、切档、观察态、令牌 |

每个 `-core` 配同名 `test/demo-ratio-*-core.test.js`（仓库硬规则）；清单配 `test/demo-ratio-registry.test.js`；装配配 `test/demo-ratio.test.js`。三个纯核心与清单零 THREE、零 DOM。

### 9.2 入口参数的值

`wtRatio` 取 `now` / `fine` / `small` 三个值（匹配宿主的 `^[a-z0-9][a-z0-9._-]*$`）。`wtState` 是 JSON 串 `{v: 1, tier, view, station}`。不新增任何 `wt*` 参数——`wt*` 归蓝本 §3 冻结。

### 9.3 主线缝的名字

`collideExtra`（`js/voxel.js` 顶层 `let`，缺省 `null`）。它按蓝本 §3.9 冻结表的同一纪律管理：主线侧新增的顶层名，必须登记在某一处。建议登记在票面 T-W2a 的「文件 diff 边界清单」括注里。

### 9.4 子项伸手够到的引擎面（给评审的对账单）

| 用法 | 名字 |
|---|---|
| 只读 | `PLAYER` `CAM` `VIEW` `WT_SIZE` `WORLD_W` `WORLD_H` `atlasMat` `makeTexGeo` `lightSkyAt` `lightBlockAt` `getBlock` `isOpaque` `cellIdx` `setBlockRaw` `loadScene` `fillQueue` `remeshQueue` `inFlight` `pumpRemesh` `CameraRig` `CAM_TANK` `MobLookKit.puppet` `SceneKit`（树）`applyDaylight` `scene` `camera` `renderer` `touchMove` `keys` |
| 运行期写（都不是玩家六绑定） | `PLAYER.*` `CAM.*`（经覆盖层）· `VIEW.fogNear` `VIEW.fogFar` · `CAM_TANK.dist` `CAM_TANK.lift` · `collideExtra` · `dayTime` · `scene.fog.near` `scene.fog.far` |
| 经 kit 间接写 | `CameraRig.mount(fn \| null)` · `ModeKit.spawn(x, y, z, o)` |
| 不碰 | 玩家六绑定（`pos` `vel` `yaw` `pitch` `onGround` `flyMode`）· `gliding` · `BLOCKS` · `index.html` · 任何存储 · 指针锁 |

---

## 10. 文件清单与删除边（给票面验收项括注用的边界清单）

### 10.1 新建：demo 专属（`demo-` 前缀平铺，不进 index.html 默认装载序）

| 文件 | 内容 |
|---|---|
| `js/demo-ratio-registry.js` | 清单 |
| `js/demo-ratio-core.js` · `test/demo-ratio-core.test.js` | 覆盖层与坐标换算 |
| `js/demo-ratio-layout-core.js` · `test/demo-ratio-layout-core.test.js` | 三档布局 |
| `js/demo-ratio-mesh-core.js` · `test/demo-ratio-mesh-core.test.js` | 细件几何 |
| `js/demo-ratio.js` · `test/demo-ratio.test.js` | 装配与集成 |
| `test/demo-ratio-registry.test.js` | 清单的结构断言与「快照 = 实跑裁片」守门 |
| `test/demo-ratio-entry.test.js` | 零变化锁：主线零引用 `js/demo-ratio*`、装载序零 demo、demo 文件不在 index.html |
| `css/demo-ratio.css` | **尽量不建。** 只有启用「冻结帧替身」（§5.5）时才需要一条全屏盖布样式；能内联就不建文件 |
| `.scratch/world-tuning-eng/tw2a-acceptance.md` | 验收留痕（命名随 `tw1-acceptance.md`、`tw2-acceptance.md`） |

### 10.2 动既有主线文件：逐个列，其余零改动

| 文件 | 改动 | 无参数路径 |
|---|---|---|
| `js/voxel.js` | 新增 1 行顶层 `let collideExtra = null;`；`collides()` 的末行 `return false;` 换成 `return collideExtra !== null && collideExtra(minX, minY, minZ, maxX, maxY, maxZ);`（原文见 §3.4） | 多一次判空，结果与从前相同 |
| `test/voxel-collide-extra.test.js`（新） | 缝的缺省行为：`collideExtra` 为 null 时 `collides` 与旧式逐点相同；赋值后生效；清空后恢复 | 不是运行时文件 |

**其余主线文件零改动**：`index.html`、`js/main.js`、`js/config.js`、`js/avatar.js`、`js/mesh-core.js`、`js/mesh-worker.js`、`js/texture-atlas.js`、`js/world.js`、`js/camera-rig.js`、`js/mode-kit.js`、`js/mode-registry.js`、`css/*`、`test/conventions.test.js`、`test/boot.test.js`。

两处要说清楚，因为票面或 U9 的写法容易让人以为要改：

- **`js/config.js` 零文件改动。** 覆盖层运行期写它的 `PLAYER` / `CAM` / `VIEW` 三张表的属性值，不改文件。
- **`js/avatar.js`、`js/mesh-core.js`、`js/texture-atlas.js` 零改动**，与票面「只读参照，不改」一致。

### 10.3 动宿主文件（demo 家族，不是主线）

| 文件 | 改动 |
|---|---|
| `js/demo-host.js` | 子项装载清单加 ratio 一组（§9.1 的五个脚本，序 = 依赖序）。宿主没有为真实子项预留表（§1.10），这一处由 W2a-05 自己加；动它的时机等 W2-05 落定 |
| `css/demo-host.css` | 零改动（书签条是宿主的） |

### 10.4 删除边（拍板后 D1 未选细件 / 缩小 → 样例场随 demo 文件删除）

1. 删 §10.1 的全部文件。
2. `js/demo-host.js` 清单去掉 ratio 一组。
3. `js/voxel.js` 两行还原、删 `test/voxel-collide-extra.test.js`。**或者留下**：`collideExtra` 是「应用层可加额外整格实心」的通用能力，那时若已有第二个消费方就留——两个 adapter 才算真缝；没有就删。
4. `npm test` ＋ `npm run lint` 全绿；无参数打开游戏与改前无差。

主线回到原样的判据：`git diff <T-W2a 起点>..HEAD -- js/voxel.js` 为空。

### 10.5 转正边（D1 选中 → 按 T-W6 正式票重做，demo 代码不直接转正）

交给 T-W6 的是三样**输入**，不是代码：

- `DEMO_CELL_UNIT` 那张分类表与「14 个数值字段同乘 K」的结论。真缝要覆盖 `GLIDE`、`FLUID`、`VIEW` 等全部以格计的常量，范围远大于此；这张表只是审计 C 的一个已核对角落。
- §7.5 的失真项清单 = 真 K 必须解决、而样例场没有解决的问题。
- U9 §6 的重做规则。

---

## 11. tracer-bullet 卡序与检查点

子弹 = **「带参数进得去、看得见档一样例场、比例槽变三段、止步线生效」**，整条落在 W2a-05 一张原子卡里；前四张卡都是在给它备料，哪一张都不需要先铺路才见得了效果。

| 卡 | 目标 | 触及文件 | 红绿形态 | 依赖 |
|---|---|---|---|---|
| **W2a-00 基线锁与守门面** | 先把「不变」的锁住：主线零引用 `js/demo-ratio*`、装载序零 demo、demo 文件不在 index.html | 新 `test/demo-ratio-entry.test.js`；`test/conventions.test.js` 零改动（六绑定守门已覆盖 `js/demo-*`） | 绿 → 绿（零变化锁，内嵌「合成一份含 demo 路径的清单必被拦」的有牙自证） | — |
| **W2a-01 引擎缝 `collideExtra`** | `js/voxel.js` 两行 ＋ 缺省行为测试 | `js/voxel.js`；新 `test/voxel-collide-extra.test.js` | 红 → 绿（「赋值后生效」先红；缺省行为断言前后都绿） | — |
| **W2a-02 清单与覆盖层纯核心** | 档位 / 书签 / 常量；分类表、`demoRatioOverlay`、坐标换算；字段清单守门 | 新 `js/demo-ratio-registry.js`、`js/demo-ratio-core.js` 及同名 `test/*` | 红 → 绿。新文件缺席是 MODULE_NOT_FOUND，属**装具炸**；转绿后逐条变异自证 | W2a-00 |
| **W2a-03 布局纯核心** | 一个发射器派生三档；实景快照与「快照 = 实跑裁片」守门；树冠圆化 | 新 `js/demo-ratio-layout-core.js`、快照探针、同名 `test/*` | 红 → 绿 | W2a-02 |
| **W2a-04 细件几何纯核心** | `DemoRatioMesh.boxes`：剔面 / 取光 / 像素窗 / 索引 | 新 `js/demo-ratio-mesh-core.js` 及同名 `test/*` | 红 → 绿（顶点快照） | W2a-02 |
| **W2a-05 子弹（原子卡）** | `?wtDemo=1&wtItem=ratio&wtSize=240` → 比例槽变三段 → 档一样例场可见 → 止步线生效；此时档二、档三与档一同形 | 新 `js/demo-ratio.js`、`test/demo-ratio.test.js`；`js/demo-host.js` 清单一组 | 红 → 绿（真断言红：带参后比例槽仍是「未接入」、世界里没有小屋的门） | W2a-01、02、03；宿主 W2-02（已在集成分支） |
| **W2a-06 档二细件** | 私有网格 ＋ 细件实心集；`apply` 幂等与排空；场景普查无孤儿 | `js/demo-ratio.js`、`js/demo-ratio-registry.js`（盒表）、测试扩 | 红 → 绿 | W2a-04、05 |
| **W2a-07 档三细格与覆盖层** | 档三发射；覆盖层施加 / 还原；站位换算；真实人物缩放（场景遍历自检） | 同上扩 | 红 → 绿 | W2a-05、06 |
| **W2a-08 书签与观察机位** | 八枚书签；观察态 / 自由态；令牌往返；与宿主书签条对上 | `js/demo-ratio.js`、测试扩 | 红 → 绿 | W2a-07；宿主 W2-04 的书签条（已落，`9ea99ff`） |
| **W2a-09 人腿：桌面与 iPad 五代走通** | 两端各走 S0–S6 × 三档；读切档耗时；核失真项清单逐条能对上画面 | 无代码。留痕 `tw2a-acceptance.md` | 手玩项，不阻塞 W2a-10 之外的卡 | W2a-08；读数条来自宿主 W2-05 |
| **W2a-10 收口（原子卡）** | 按 W2a-09 的读数决定是否启用门控备选（跳过空列 / 冻结帧替身 / 紧凑档），启用则落；票尾写删除边 / 转正边；U9 两只槽回填（附录 C）；全量 test ＋ lint | 视读数定；票面 T-W2a 票尾 | 绿 → 绿 | W2a-09 |

**对宿主的依赖，按 `tw2 @ 86b1cb4` 核过**：书签条的 DOM 与点击行为已随 W2-04 落地，W2a-08 可以直接接。`.demo-bm-cur` 的样式规则、`restoreState` 的调用点、`item.update` 的转发、触屏上的切换冻结四样还没落（§1.10）。后三样子项都不依赖（§8、§5.3）；第一样是人腿时认得出当前站的前提，归 T-W2 的补漏小卡（W2-05 之后、W2-06 之前，编号由 T-W2 主定），W2a-09 排在它之后。子项装载清单宿主没有为真实子项预留，W2a-05 自己往 `js/demo-host.js` 加一组。

**原子卡**：W2a-05（子项文件与清单一组不可分——留半截就是槽变分段、点进去报错）；W2a-10（回填与留痕不可分）。

**首卡建议**：W2a-00 → 01 → 02 → 03 → 04 → 05。前五张不依赖宿主的后续卡，现在就能开（基线见 §13）。

**检查点建议**：

- **CP-A，W2a-05 之后（最重要）**。经理独立跑 `node --test test/demo-ratio*.test.js test/voxel-collide-extra.test.js`；浏览器开 `?wtDemo=1&wtItem=ratio&wtSize=240` 与不带 `wtSize` 各一次（后者应自愈到同一画面）。同时核三件：`git diff --stat` 里主线只有 `js/voxel.js`，且 diff 只有 §3.4 那两行；`index.html`、`js/main.js`、`js/config.js`、`js/avatar.js`、`js/mesh-core.js`、`js/texture-atlas.js`、`js/world.js`、`js/camera-rig.js` 均为空；无参数打开游戏与改前无差。
- **CP-B，W2a-08 之后**。功能面齐，放人去做 W2a-09 之前过一遍。经理在桌面上把 S0–S6 × 三档各切一遍，核「切档后构图不变、无残影」与档一限定语；核字段清单守门测试在且绿（往 `PLAYER` 临时加一个字段应当红，核完撤掉）。
- **CP-C，W2a-10 之后**。删除边可执行：按 §10.4 在纸上走一遍，每一步指得到文件；U9 回填与票尾留痕在。

---

## 12. 测试策略（Q9）

四层，由内向外。红绿纪律照 conventions §7：新接口缺席的 MODULE_NOT_FOUND 是装具炸，转绿后每条行为断言用变异自证。

### 12.1 纯核心单测（Node 直跑，零 THREE 零 DOM）

| 对象 | 锁什么 |
|---|---|
| 清单 | 三段档名逐字 = P14 原文；当前档一句话三句逐字；八条书签 id 唯一、S5 无站位；常量（K = 2、R = 32、雾 18 / 28、tick 0、所需平面 240） |
| 覆盖层 | 三条不变量（完备 / 纯 / 可逆，§2.3）；档三的 `hx` = 0.6、`height` = 3.6、`eye` = 3.24、`speed` = 8.634、`sprint` = 11.224、`CAM.dist` = 6.4 |
| 坐标 | `fromWorld(toWorld(p, k), k)` 与 `p` 逐分量 `===`；样例盒在 [0, 240) 内且区块对齐；**回归**：按 U9 式子会出负坐标的那个角（home x = 16）经 `toWorld` 后 ≥ 0 |
| 布局 | 档二 − 档一 = 显式差异清单；档三降采样 ≈ 档一；`emit` 出的 y 落在 [12, 36)（home）；档三不产出 `fine`；树冠掩码快照、包围盒不变、层数不变 |
| 快照守门 | 用 vm 装具重跑 home 图，清单里的实景裁片快照与之逐格相同 |
| 几何 | 一个下半砖的顶点快照（底面贴地被剔，五面 × 四顶点）；侧面 UV 的 v 落在瓦片下半条；楼梯 = 两个盒子；取光注入桩——贴边界面取邻格、格内部面取本格；索引绕序与 mesh-core 同 |

### 12.2 缝的测试（主线侧）

`test/voxel-collide-extra.test.js`：`collideExtra` 为 null 时 `collides` 与「没有这行时的式子」在一组采样点上逐点相同；赋值后生效；清空后恢复。

### 12.3 子项的 vm 集成测试

用 `test/helpers/demo-boot.js` 带参引导（与 `test/demo-host.test.js` 同装具）。

| 面 | 断言 |
|---|---|
| 进场 | 比例槽三段；`ctx.tier` 给垃圾值时进的是档一；小屋的门那几格在；裁片内一点 `collides` 假、裁片外一点真；贴着止步线朝外推、`autoJump` 开着也不起跳（T-W8 的受阻复核之后仍成立）；`dayTime === 0`；`VIEW.fogNear === 18` |
| 切档 | `apply('small')` 后 `PLAYER.height === 3.6`、`VIEW.fogNear === 36`；home 站位往返不变；再 `apply('now')` 后 `PLAYER`、`CAM` 与基线 `deepStrictEqual`；场景普查无孤儿；`apply` 连调两次，世界与参数相同 |
| 平面自愈 | `WT_SIZE` 不是 240 时 `location.replace` 恰被调一次且带上 `wtSize=240`；URL 已带 `wtSize=240` 而平面仍不对时不跳、报状态 |
| 观察态 | 书签 `apply()` 后 `CameraRig.mounted` 为真、静态小人在站位、`CAM_TANK.dist` 被覆盖；转自由态后三者全部还原 |
| 令牌 | `captureState` → `restoreState` 往返；令牌里的档与当前档不同时站位被换算；外来令牌 → 缺省站位 |
| 真实人物缩放 | 场景里恰找到一个根节点时缩放生效；人为多放一个同形结构的 `Group` 时不缩放并报状态 |

### 12.4 源文本级守门（不执行）

`js/demo-ratio*.js` 不含 `localStorage` / `sessionStorage` / `indexedDB`、不含局域网地址；六绑定守门由 `test/conventions.test.js` 既有断言覆盖，不另抄一份正则。

### 12.5 只能人腿的（iPad 五代 / 桌面浏览器）

切档耗时与「切换中…」是否出现；逐列弹入的观感；触屏点 chrome 会不会串进画布；出水后雾是否仍是 18 / 28；书签机位与 U9「画面要点」的实机核对；静态小人与真实人物看上去是不是同一个人；云。

---

## 13. 基线衔接：T-W2a 的票分支从哪里切

**依赖事实**

- W2a-00 … W2a-04 只依赖 `feat/world-tuning` 已有的东西（`js/config.js`、`js/voxel.js`、`js/mesh-core.js` 的源文本与测试装具），**不依赖宿主的任何后续卡**。
- W2a-05 起要往宿主的子项装载清单加一组（宿主没有为真实子项预留表，本票自己往 `js/demo-host.js` 加）。
- W2a-08 需要 W2-04 的书签条（已落，`9ea99ff`）；W2a-09 想读切档耗时需要 W2-05 的读数条，人腿时认得出当前站需要 `.demo-bm-cur` 的样式规则（T-W2 的补漏小卡）。

**建议：子集预并，再从集成分支 tip 切。** 与 T-W1c 的「W1c-00 ＋ 01 预并」同款——W2-00 … W2-05（连同书签高亮样式的补漏小卡）完工并过检查点后，把 tw2 到那时为止的提交并进 `feat/world-tuning`，**不必等 W2-06 的 iPad 人腿与 W2-07 撤除**；T-W2a 的票分支从 `feat/world-tuning` 当时的 tip 切。在那之前，W2a-00 … 04 可以直接从 `feat/world-tuning`（续令时点 tip `7ff13ce`，代码门禁通过态 `00ac5e2`）切出来先做。W2a-05 要往 `js/demo-host.js` 加一组装载清单，等预并之后再开，免得与 W2-05 改同一个文件。

**不建议的两个做法**

- 叠在 tw2 上（stacked）：tw2 还在施工，叠上去会跟着它每次合并 main 而动；T-W2 整票清要等 PO 侧 iPad 时间窗，叠在上面会被它卡住。
- 等 T-W2 整票清：同上，白等。

**冲突面**：T-W2a 只动 `js/voxel.js`，tw2 不动它，零冲突。与 T-W1b（玩家数值）的交集是 `js/config.js` 的 `PLAYER`——本票不改文件，零冲突，且自动跟随（§7.4）。

**票面状态**：T-W2a 现在 blocked-by T-W2。建议把阻塞边收窄为「W2-05 与补漏小卡完成并预并」，开工不必等整票——这条请经理转 scrum-master。

---

## 14. 派主陷阱（给施工主，逐条带锚）

1. **U9 的档三例值别抄。** §6.1、§8.2 的例值是没加平移的局部值。清单只存 home 坐标，档三坐标一律 `toWorld` 现算；测试里锁「home x = 16 → 档三 x′ ≥ 0」。
2. **`ctx.tier` 不是可信输入。** 宿主原样传 URL 字符串（§1.10），空串、垃圾值都按基线档。
3. **`apply` 的同步部分别拆。** 宿主的冻结没落地、回滚也不等 Promise。「回基线 → 清自己的 → `loadScene` → 施加 → 站位」必须在一个调用里跑完（§5.3）。
4. **私有网格在 `loadScene` 之后装配。** 光场在 `loadScene` 里才算，早一步取到的全是 0。
5. **清自己的要先于 `loadScene`。** `clearWorld()` 只认 `chunkMeshes`，私有网格与静态小人它不管。
6. **细件格一律留空气 ＋ 进实心集。** 别为了「能站」去填一个没有 BLOCKS 行的 id（网格化会炸），也别填真方块（画面上多出一个整块）。
7. **雾写 `VIEW.fogNear / fogFar`**，并顺手写一次 `scene.fog`。只写 `scene.fog` 的话，人物一出水就被还原成 90 / 230（§1.2）。
8. **`mount` 的三条尾巴**：`CAM_TANK` 要还原；机位身后 0.4 格要空；切视角键会弹「驾驶中」（§6.3）。
9. **静态小人与真实人物只能看见一个。** 观察态里真实人物是隐藏的，别再想办法把它显示出来；自由态里要撤掉静态小人。
10. **守门正则按裸标识符匹配。** `js/demo-*` 里任何 `yaw = …`、`pitch = …`、`onGround = …`、`flyMode = …`、`gliding = …` 的文本都会被判「直写六绑定」——包括形参缺省值 `(pitch = 0)` 和同名局部变量（§1.8）。书签的 yaw / pitch 只放在对象字面量里，经 `ModeKit.spawn` 落。
11. **`WT_SIZE` 自愈只跳一次。** URL 已带 `wtSize=240` 而平面仍不对时不要跳（会循环重载），报状态、不挂载。
12. **异步等待别放在 `item.update(dt)` 里。** 桌面光标态下它不被调用（§1.10），用 `requestAnimationFrame`。
13. **排空每拍都要重泵。** Worker 加载失败会回落同步并把在途的列退回队列（`js/world.js` L531–539）。
14. **档三有上下界。** 地形底面不低于 home 的 y = 12（细格 y′ = 0），最高的方块不高于 home 的 y = 35（细格 47）。别为了好看往深处填石头。
15. **即时切换后 URL 是旧的。** 子项自己记当前档；令牌里带档位，档不同就换算站位。
16. **跨子项重载带来的 `wtPose` 不是本世界的坐标。** 令牌不是本子项的一律回缺省站位（§8）。
17. **测试装具**：假 DOM 一律 `require('./helpers/fake-dom.js')`，不许自定义；vm 域产物 JSON 往返再 `deepStrictEqual`；sandbox 里 `setInterval` 桩空转（否则留 10 秒心跳定时器，进程尾未捕获异常）。
18. **数字口径**：本文所有耗时、帧率、内存都是纸面量级。回执与验收记录里别写成实测；iPad 五代零实测。
19. **桌面切档后指针锁是放开的。** 宿主在异步 `apply` 发起时 `document.exitPointerLock()`（W2-04）。测试里别断言切档后仍锁定；走查脚本里提醒 PO「切完档点一下画面再走」。
20. **T-W8 之后 `js/voxel.js` 的行号整体后移 10 行**（L489 起）。本票只动 `collides()` 里的两行，提交前对一眼 diff：应当只有那两行。

---

## 15. ADR 需要与否

**不需要。** 本票的决定全部活在 demo 文件里，删了就没；唯一进主线的是 `collideExtra` 两行，可逆、缺省零行为。

三种情形出现时再立：

1. 需求线选了引擎覆盖机位口（§6.2 的 (a)）——`js/camera-rig.js` 永久多一个接口。
2. 需求线选了 config.js 声明表（§2.2 的 (b)）并打算留给 T-W6。
3. 删除边里决定把 `collideExtra` 保留为正式引擎能力。

给 T-W6 的输入记在票面 T-W2a 票尾（§10.5），不立 ADR。

---

## 16. 需要裁的问题清单

### 16.1 需求线（Q-A1、Q-A3、Q-A4 建议开工前裁；其余不阻塞）

| # | 问题 | 本文的建议 | 不裁会怎样 |
|---|---|---|---|
| **Q-A1** | 覆盖层「落位」怎么读：票面挂靠点写「`js/config.js`（PLAYER 覆盖层的落位）」 | 按「落在 PLAYER 表上」读：代码与分类表住 `js/demo-ratio-core.js`，config.js 零文件改动（§2.2 的 (c)）。若坚持代码在 config.js，取 (b)，只多一张冻结的声明表 | W2a-02 先按 (c) 落；两种只差一张表的位置，后改是搬一次 |
| **Q-A3** | P2 / P3 做不做：U9 把它们标成【UI 建议】，又写 P2「桌面缺省展开」 | 首版只做 P1。P2、P3 都要求三档网格并存，与「不依赖未实测帧率」同向不预做（§7.3） | 卡序里没有它们；若要做要追加三张卡并等实测 |
| **Q-A4** | 主线有一处改动（`js/voxel.js` 两行），要不要进验收项括注 | 进。与停票条款举的例子（新 id 号段 / 图集格）不同类：没有新 id、没有新格；行为口径零可见、零变化（§3.4、§10.2） | 验收项「文件 diff 边界清单」补不全 |
| Q-A2 | 入口 URL 带 `wtSize=240`：R = 32 时档三 192 格放不进默认 160² | 访问方式文案里带上；子项另有 `fixedTiers` 与自愈两重保证（§4.4）。尺寸槽已接入时 `'240'` 无高亮段，显示归 T-W2b / 宿主 | 只靠自愈也能进，多一次重载 |
| Q-A5 | U9 三处要设计线过目：① §6.1 换算式按 96 × 96 米展开会出负坐标，实现加了常量平移 T = (32, 0, 16)，例值是局部值；② 书签没给站位的人物朝向（本文缺省面北）；③ 档三窗上玻璃板落在两层厚墙的哪一层 | ① 知会即可；② 面北或请设计线补；③ 请设计线答 | ③ 不答则 W2a-07 的窗做不了 |
| Q-A6 | 观察态 / 自由态的交互规则（§6.4）U9 没有规定 | 按本文：观察态相机钉在机位、可环视，移动即转自由态；再点书签复位 | 不裁也行，属接缝内裁定 |
| Q-A7 | 失真项告知清单要补四条（§7.5 的 ⑥–⑨）；云是否在 demo 会话内隐藏 | 并入 T-W2d 的走查脚本；云实现期核，是世界锚定就隐藏 | PO 可能把步频变快读成「走快了」（正是 X7） |
| Q-A8 | `DEMO_APRON` 的回退档（R = 24）要不要现在出样 | 不出。做成常量，等 iPad 五代实测（§4.4） | 无 |
| Q-A9 | `js/avatar.js` 的「只读参照」要不要放开一行 | 不放开也行：场景遍历 ＋ 自检报红够用（§2.7）。愿意放开的话一行 `rescale()` 更干净 | 无 |

**停票条款**：不触发。新方块 id 号段、图集格都不需要（§3.5）。

### 16.2 给宿主（T-W2）的需求，不是需求线的事

| # | 需求 | 为什么 |
|---|---|---|
| H1 | 子项装载清单——**撤回**：T-W2a 自己往 `js/demo-host.js` 加一组（W2a-05，等 W2-05 落定再动） | 宿主没有为真实子项预留表（§1.10）；五件同进同出，不需要按组链式装载 |
| H2 | 即时型切换期间在**触屏上**也冻结 `physics(dt)`——W2-04 落的是桌面放锁，`demoBusy` 仍只挡 `plan`（§1.10） | 子项已设计成不依赖它，但 iPad 五代上切换途中推摇杆会让人物在新档里走动，「构图不变」就断了。建议 PO 走查（T-W2d）之前落 |
| H3 | `DemoMode` 转发 `item.update(dt)`——**撤回**：子项自跑 `requestAnimationFrame` | `DemoMode.update()` 现在只做「锁定即收面板」（L596–600）；子项不依赖它 |
| H4 | `provider.restoreState(token)` 的调用点：蓝本 §3.5 重载型时序第 4 步写了，W2-04 没落（全文件只有 `captureState` 一处调用） | 子项已在 `enter` 末尾按 URL 令牌自恢复、`restoreState` 幂等，宿主补不补都不影响 T-W2a；但这是宿主自己的一步缺口，建议补上并写进测试 |
| H5 | 书签「当前站高亮」走开后要不要熄：若设计线要求熄，需可选的 `item.bookmarkCurrent()`，宿主重渲染时问一次 | 现状是点击驱动（W2-04），子项不替宿主熄它（§6.4）。不要求熄就不必做 |
| H6 | `mountItem` 传给 `enter` 的 `ctx.tier` 在宿主侧归一（不在清单 → 基线） | 免得每个子项各写一遍（子项已自保） |
| H7 | 尺寸槽的当前值不在分段清单里时怎么显示（`'240'`） | 见 Q-A2 |
| H8 | `.demo-bm-cur` 的样式规则（经理已裁定的补漏小卡：W2-05 之后、W2-06 之前，编号由 T-W2 主定） | W2a-09（人腿）与 T-W2d 的 PO 走查要靠它认当前站。**这是 T-W2a 对宿主唯一一条硬依赖** |

---

## 附录 A　符号索引

| 名字 | 住在哪 | 见 |
|---|---|---|
| `collideExtra` | `js/voxel.js`（`let`，缺省 `null`） | §3.4、§9.3 |
| `DEMO_CELL_UNIT` / `demoRatioOverlay` | `js/demo-ratio-core.js` | §2.3 |
| `DemoRatioCore.toWorld` / `fromWorld` | `js/demo-ratio-core.js` | §4.3 |
| `DEMO_RATIO_CONST` / `_TIERS` / `_BOOKMARKS` / `_LAYOUT` / `_FINE_PARTS` | `js/demo-ratio-registry.js` | §9.1 |
| `DemoRatioLayout.build` / `roundLayer` | `js/demo-ratio-layout-core.js` | §7.2 |
| `DemoRatioMesh.boxes` | `js/demo-ratio-mesh-core.js` | §3.3 |
| `DemoRatioItem` | `js/demo-ratio.js` | §8 |
| `wtRatio` / `wtState` | URL | §9.2 |
| `wtSize=240` | URL（引擎 `WT_SIZE`，也是宿主尺寸槽的参数） | §4.4 |
| 观察态 / 自由态 | 子项的两个状态 | §6.4 |

## 附录 B　U9 表 SLOT 的回填建议（回填是需求线 / 设计线的动作，这里只给建议）

| 槽 | 建议 | 何时能定 |
|---|---|---|
| `FINE_PART_BLOCK_IDS` | **空**——细件不进 BLOCKS，走私有网格 | W2a-06 |
| `FINE_PART_ATLAS_TILES` | **空**——只用母格 `T_PLANKS = 8`、`T_COBBLE = 4` 的像素窗 | W2a-06 |
| `DEMO_APRON` | R = 32、雾 18 / 28；平面 `wtSize=240`。回退档（24 / 14 / 23）未动用，以 iPad 五代实测为准 | W2a-10 |
| `DEMO_PERF_IPAD5` | 本票只取「切档耗时」一个读数留痕，正式量测归 T-W2d | W2a-09 |

## 附录 C　本文没有核实、实现期要核的

| 事 | 为什么没核 | 核的办法 |
|---|---|---|
| `js/scene-kit.js` 树生成器的接口名与签名 | 只读了 U9 对它的引用，没读源文件 | W2a-03 读 L40–90 |
| 六枚楼梯、栅栏直线段与端头的盒表 | U9 §5.2 的逐像素几何本轮没有重读，本文只定了「全是盒子」 | W2a-06 照 U9 §5.2 誊抄进 `DEMO_RATIO_FINE_PARTS` |
| 云是否按世界坐标锚定 | 没读 world.js 的云 | W2a-05 进场后切一档看 |
| demo 会话里切视角键是否绑定 | 没读 input.js 的键位 | W2a-08 |
| `FLUID` 常量里哪些以格计 | 没读 | W2a-10 补失真项 ⑧ 时读 |
| `test/helpers/sized-world.js` 能否在测试里重跑 home 图 | 本轮的探针只跑到 `advTreeSpots` | W2a-03；跑不动则快照守门降为「件数对表」 |
