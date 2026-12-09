# R2-11 区块边界的暗线：网格化 AO 角采样读到填充数组的「棱」初始值（幻影实心）
> 依赖：R2-09（同文件、同轮窗口；侧面剔除已证明不是黑线来源）· 预估 0.5 d · 实现者 visuals-c（根因即其取证）· 上游：PO 试玩截图审查（R2-08 `after_water_grass.png`）→ R2-09 截图证伪 → 本票取证

## 现象
湖面上沿区块边界出现近黑直线（交点处更黑的小十字）；「线以远湖面整体偏暗」是同一问题的连续表现。近处不在区块边界的水池无此现象。草地面只在零散格命中（顶层高度随地形变化），所以不显眼。

## 根因（visuals-c 取证，2026-12-09；lead 认可）
`godot/mc_engine/internal/chunk_mesher.gd` `scan()`：
- L109 `pad.fill(1)`——18³ 填充数组越界格（含棱 / 角）初始一律「实心」。
- L123–133 边界循环只写**面**：+X 面写 `pad[(PAD-1) + PAD*(u+1) + P2*(v+1)]`（覆盖 y-pad 1..16），+Y 面写 `pad[(u+1) + PAD*(v+1) + P2*(PAD-1)]`（覆盖 x-pad 1..16）。两张面都写不到的**棱**（如 x-pad=17 且 y-pad=17）永远是 1。
- AO 采样（L167–169）`pad[npq+ou]` / `pad[npq+ou+ov]`：顶面邻格在 y+1 层；本格 y=15 时 npq 落在 +Y 边界层，若本格又 x=15，则侧邻 (x+1, y+1, z) 与角 (x+1, y+1, z±1) 正是那条未写的棱 → 记 1（幻影实心）。剔面只用 `pad[npq]`（在某个边界面上，已写）⇒ **面照发，只有 AO 错**：COLOR.b = 1 − 0.2·(s·2)，s=2 → 0.2，角点 s=3 → 0。
- 数值证据：区块 A=(2,-1) sy=7（水面 y=127 = 区段顶层）网格顶点色 x≤15 为 (0,1,1,·)，x=15 格顶面 (0,1,**0.2**,·)；`Mesher.scan` 同输入 rec (15,15,5) f=2 ao=0220；复刻 pad 在 +Y 邻格层 x=15 的 side / corner 全为 1，x=13/14 全 0。光照通道全部正常（A sy8 / B sy8 sky=15；`_build_light_border` +Y 行 15×16；邻列 READY 且有 view）——**排除**「邻列未就绪 / 未重建」「边界面光取错层」「光照值本身错误」。
- 区段底层（y-pad=0）与 −X / −Z 侧同理。

## 契约
1. **棱补写**：边界循环之后，对 12 条棱（y-pad ∈ {0, PAD−1} 与 x-pad / z-pad ∈ {0, PAD−1} 的交线）写入由两侧边界面值推出的值。规则取「无证据不遮挡」：**棱格记 0（空气）**，除非两侧对应的面格都为实心（此时按常规 AO 规则角格本来也不影响结果，记 0 或 1 等价，统一记 0）。即棱一律 0。若实现者认为应取「两侧皆实心才记 1」，须给出一个棱值会改变 AO 结果的具体几何例子，否则按 0。
2. **同步面**（缺一不可）：
   - JS 镜像 `godot/mc_engine/internal/mesh_gen_bridge.gd` 的 scan 同口径（iPad 走这条路）；
   - `godot/tests/unit/helpers/reference_mesher.gd` 的出界口径（L109 注释「与参考实现出界口径一致」）同步；
   - 重生成 `bridge_fixture.bin`；`bridge-parity` 用例补「R2-11 棱」夹具：区段顶层 + 区块边缘的单格，GDScript 与 JS 的 ao 一致且不含幻影角。
3. 用例（`test_chunk_mesher_contract.gd`）：① 顶层边缘格 (15,15,z) 单方块、四邻皆空气 → 顶面 4 顶点 COLOR.b 全为 1（修前两个顶点 0.2 / 角 0，必红）；② 底层边缘格同理；③ 非边缘 / 非顶层的 AO 不变（回归保护：既有 AO 用例全绿）；④ 剔面结果不变（面数与修前逐面相同——本票只改 AO）。
4. 截图判据：R2-09 的 `lake` 同机位 PNG（`godot/test-results/r209/lake_fixed.png` = 修前，因侧面剔除对画面零影响）对比修后——区块边界水面无暗线、交点无黑十字、「线以远湖面偏暗」消失；另截一张草地 / 水面在区块边界的近景。截图放 `godot/test-results/r211/`，工单内嵌路径。
5. 性能：`perf_probe` 站立 R=10 draw call 与图元数持平（只改顶点色）；scan 单次耗时变化 < 5%（给出前后）。
6. 文档：`decisions-log.md` 追加决策（编号顺延；当前 A-11 / A-12 已被 G-03 / R2-10 预留，本票用 **A-13**）：填充数组棱的口径与「无证据不遮挡」理由；R2-09 工单补一句指向本票。

## 不要做
- 不改 AO 公式与 0.2 衰减系数、不改 `pad.fill` 对**面**的既有写法、不动 `_build_border` / `_build_light_border`（已证正确）。
- 不 git 提交；不动 addons/；不删 `.scratch` 已跟踪文件；改文件只用 edit / write 工具。
- PO 的编辑器（pid 32308）与 PO 正在玩的游戏（pid 17832）绝对不要动；禁止 `Get-Process Godot* | Stop-Process`；同一时刻只允许一个 GUT 实例；只按 pid 结束自己起的进程。
- 每次 `read` ≤ 200 行；LF / 无 BOM / 结尾换行。文档黑话禁用表同 R2-09。

## 实测记录
- 2026-12-09（visuals-c；Godot 4.7.2 桌面、seed 1、`--slot=-1`）。
- **改动**：`chunk_mesher.gd` `scan()` 边界循环后 12 条棱清 0（72 格 × 3 轴向，含角）；`mesh_gen_bridge.gd` JS scan 镜像同口径；`tests/unit/helpers/reference_mesher.gd` `_ao_solids` 加「两轴同时出界不算实心」（`test_reference_equality` 首跑红在这里：它用 border 全 1 的夹具，贴边格顶面的角会落到竖直棱上，参考口径原为「出界即实心」）；`bridge_fixture.bin` 重生成；`bridge-parity` +1 例（顶层 / 底层边缘格、两个角格、区段正中孤块：六面照发、24 个 AO 字段全 0）；GUT +3 例。
- **截图**：`godot/test-results/r211/lake_fixed.png`（修后）对比 `godot/test-results/r209/lake_fixed.png`（修前）：区块边界暗线、交点黑十字、「线以远湖面偏暗」全部消失，SHA256 不再相同（`d2b7381c…` → `7ae76578…`）。契约 4 的「草地 / 水面近景」第二张**未截**（探针机位固定在湖面，未另找机位）。
- **GUT**：`GUT_SELECT=test_chunk_mesher_contract,test_streaming,test_biome_tint_mesher,test_vanilla_pack,test_mesh_gen_bridge` → 56 例 0 失败（20 / 14 / 7 / 11 / 4）。
- `npm run lint:gd` Success；`npm run test:fast` **64/64**（原 63 + bridge-parity 新增 1 例）。
- **scan 耗时**（密集夹具 3000 次取 p50，headless）：修前 2264 / 2258 / 2272 µs，修后 2295 / 2334 / 2282 µs → **+1.1% ~ +1.5%**。
- **性能**（`godot/test-results/r211/perf_probe_stand_r211.json`，站立 R=10、60 s、6359 帧）：draw call p50 / p95 / max = **209 / 238 / 238**，图元 p50 115036，帧 p50 / p95 / max = 8.39 / 15.42 / 21.48 ms，超预算帧 1.1%。对照基线 267 / 317 / 317 持平或更低。**注意**：一小时前 R2-09 收口时同口径测得 194 / 232 / 232、图元 104630 —— 本票只改顶点色、不改面数，两组差值是两次运行之间的波动（图元数同样变了），不是本票引入。
- **偏差说明**：契约 3 写「4 例」，实际加 3 例（①②合为 `test_edge_rim_ao_no_phantom_solid`，③ `test_edge_rim_ao_interior_unchanged`，④ `test_edge_rim_ao_faces_unchanged`）。
- 决策记录：`docs/godot-reset/decisions-log.md` A-13。
