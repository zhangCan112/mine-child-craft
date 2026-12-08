# G-02 天空随时间变化 + 距离雾 + 区段可见距离裁剪（Godot 规范审查 · 第二批）
> 依赖：G-01（资源管线，Godot 窗口先后）· 预估 1 d · 实现者 sky-fog-a（glm-5.3-flash；着色器雾不生效等卡点超过 3 轮即报 lead 升 5.4）· 上游：PO「新里程：基于 godot-ai 做规范审查与优化」· 审查记录：`docs/godot-reset/godot-conventions-audit.md`

## 背景事实（lead 已读源码确认，2026-12-09）
- `mc_world.gd` 持有 `WorldEnvironment`（≈ :583–591 建，`_chunk_root` 同级），在两份**共享的**预载资源间切换：`internal/env/day.tres`（`background_mode = 1`、`background_color = Color(0.47, 0.65, 1, 1)`、无雾）与 `internal/env/underwater.tres`（深蓝背景 + 指数雾 `fog_density = 0.1`）。切换点 `_update_underwater_visual()` ≈ :175–184。
- **天空色固定为白天蓝**：夜里只有方块经材质 `sky_factor`（`Mc.clock.sky_light_factor()`，:163–167 每刻写）变暗，天空不变。原版天空色随昼夜变化。
- **无距离雾**：视距 R 的方形加载区边界处，世界直接裸露为天空色；两阶段进场（R2-06/06b）后外圈是逐秒补齐的，地平线处区块「凭空出现」看得见。
- 区段网格节点 `internal/chunk_view.gd` `sync_section`：`MeshInstance3D` 无 `visibility_range*`，只靠默认远裁剪面（Camera3D 缺省 far 4000）→ 视距内全部区段都提交绘制。
- 区块材质 `internal/chunk_material.gdshader`：`render_mode unshaded` 自定义着色器，光照全在顶点色；**未声明 `fog_disabled`**。
- 现有基线：站立 draw call p50/p95/max = 267/317/317（`godot/test-results/r208/perf_probe_stand_r10.json`）；图元约 15.9 万。

## 契约
### ① Environment 实例化（不再在运行期切换共享资源）
- `mc_world`：世界开始时 `_env.environment = _EnvDay.duplicate()`（每个世界一份实例）；水下同理用 `_EnvUnder.duplicate()` 的实例（两份实例按需建一次、复用）。预载的 `.tres` 只作模板，运行期只改实例。
- 头注释同步；headless 下 Environment 可建可改（不渲染）。

### ② 天空色随昼夜
- 颜色值**不住引擎**：VanillaPack `rules.json` 新增 `sky_day_color`、`sky_night_color`（RGBA 数组或十六进制，按 rules.json 既有颜色的写法——先 `grep` `color` 看现有格式）；零包缺省（`internal/rule_defaults.gd`）两键都 = 现 `day.tres` 的 `(0.47, 0.65, 1, 1)`（零包观感不变，T3 口径；若 T3 登记表需要新条目按格式补）。
- 每刻（与 `sky_factor` 同处，仅值变时写）：`background_color = night.lerp(day, f)`，`f = Mc.clock.sky_light_factor()`。夜间色取原版 1.21.4 的夜间天空观感（实现者查原版资源 / 既有研究文档给值，写进工单；参考 `docs/mc-base/existing-solutions-research.md`、`facts/`）。
- 水下环境不受昼夜影响（保持现状）。

### ③ 距离雾（白天 / 夜间环境同一套，颜色跟天空）
- 实例 Environment：`fog_enabled = true`、`fog_mode = FOG_MODE_DEPTH`、`fog_depth_curve = 1.0`、`fog_density = 1.0`、`fog_light_color = 当前天空色`（每刻与背景色同步）、`fog_sky_affect = 1.0`、`fog_aerial_perspective = 0.0`、`fog_sun_scatter = 0.0`。
- 起止：`fog_depth_end = (R + 0.5) × 16`（轴向恰好到加载区外沿；对角方向加载更远，被雾盖住不浪费），`fog_depth_begin = fog_depth_end − 24`。R 变化（设置页改视距 / `start_world(view_radius)`）时重算——找出半径到达世界的现有路径（`streamer._radius` / `recenter`），**不要新增公开成员**（T1 预算紧）：走下划线内部方法或现有内部调用链。
- **区块材质必须吃到雾**：先实测自定义 unshaded 着色器在 gl_compatibility 下是否自动应用环境雾；不吃则在着色器里补雾（片元按视距深度 `mix(col, fog_color, smoothstep(begin, end, depth))`，新增 `fog_params: vec4` / `fog_color: vec4` uniform，由 `mc_world` 每刻 / R 变化时写；与 Environment 的雾二选一，不能叠两遍）。把实测结论写进工单。
- 实体材质（`StandardMaterial3D`）与手持物、方块裂纹等若无故吃不到 / 吃到两遍雾，记录并处理到观感一致。

### ④ 区段可见距离裁剪
- `chunk_view.sync_section`：`mi.visibility_range_end = (R + 1) × 16`、`visibility_range_end_margin = 0`、`visibility_range_fade_mode = VISIBILITY_RANGE_FADE_DISABLED`（Compatibility 不支持淡入淡出，硬切由雾遮挡）。R 变化时更新已建节点（遍历 `_chunk_root` 下区段节点即可，R 变化是低频操作）。
- 玩家相机 `mc_player.gd` ≈ :148 `Camera3D.new()`：`far` 设为 `(R + 2) × 16` 上限（保留余量给云 / 天空类；R 变化时同步），`near` 不动。
- 载入页 / 进场期（内圈就绪即进场、外圈未到）：雾正好遮住未加载区，**不要**为了遮边而延长雾程。

### ⑤ 测试与文档
- GUT：`tests/unit/test_world_env.gd`（新建）：① 世界开始后 `_env.environment` 不是共享模板（`!= preload` 的那份）；② 正午 `background_color == sky_day`、午夜 `== sky_night`（`Mc.clock.set_time_of_day` 推进后等一拍）；③ `fog_depth_end == (R + 0.5) × 16`、`fog_light_color == background_color`；④ 改视距后雾程与已建区段的 `visibility_range_end` 同步更新；⑤ 零包下两色缺省相等（天空不随时间变，观感不变）。
- `tests/unit/test_streaming.gd` 或 `test_chunk_mesher_contract.gd` 加 1 例：区段节点带 `visibility_range_end`。
- 文档：`docs/godot-reset/decisions-log.md` 追加决策 **A-10**（环境实例化 / 天空色随昼夜 / 距离雾与可见距离裁剪的口径与实测数据）；`engine-api` 无 API 变更不动；工单「实测记录」。
- 任何新增引擎数字（16、24、0.5 等）按 `t3:allow` 注明结构缺省并在 `godot/tools/t3_numbers.json` 登记。

### ⑥ 验收（必须实测并附证据）
1. 截图（同机位，站出生点朝地平线，R=10 与桌面缺省 R=8 各一组）：正午、午夜、水下三态；判据 = 夜里天空为夜色、地平线处区块边界被雾盖住看不出裸边。放 `godot/test-results/g02/`，工单内嵌路径。
2. `perf_probe` 站立 + 走动 60 s（`--slot=-1`）：draw call p95 相对基线 317 下降（给出数值）；超预算帧比例不升（走动基线 0.2%）。
3. GUT：新套件 + `test_streaming,test_clock,test_water_swim,test_day_one_loop,test_hud_components` 绿；`npm run lint:gd` 零命中；`npm run test:fast` 63/63。

## 不要做
- 不做日落 / 日出色调过渡、不做云、不做 volumetric fog；不改 `sky_light_factor` 曲线；不改区块光照。
- 不动 addons/；不 git 提交；不删 `.scratch` 已跟踪文件；不碰 G-01 的文件（`tools/prune-vanilla-textures.mjs`、`export_presets.cfg`、`*.png.import`）。
- **两段式**：第一阶段只写代码，不跑 Godot，写完 `send_message` 报 lead「已写完，申请 Godot 窗口」并停下；收到「窗口给你」后再跑。PO 的编辑器进程（pid 32308）及其 godot-ai 服务端绝对不要动；禁止 `Get-Process Godot* | Stop-Process`；同一时刻只允许一个 GUT 实例；跑完按 pid 结束自己起的进程。
- 改文件只用 edit/write 工具（不用 shell 重定向 / Set-Content / Out-File）；LF / 无 BOM / 结尾换行；`godot/project.godot` 出现在 `git status` 就 `git checkout` 还原并报告。
- 每次 `read` ≤ 200 行。文档禁用黑话：守门（改「质量门禁」）、装具（改「夹具」）、对拍（改「比对」）、不落（改「不回填」）、钉死（改「锁定」）、护栏（改「保护」）、转绿（改「修复通过」）、在飞、欠账、立票、拆票、断言红、代改、红因。

## 提示
- 先读 `mc_world.gd` :156–191、:566–615；`internal/env/day.tres`、`underwater.tres`；`internal/chunk_view.gd`（72 行全文）；`mc_player.gd` :140–160。再动手。
- Environment 的 `fog_*` 属性名以 Godot 4.7 的 `Environment` 类为准（可用 godot-ai 的 `api_manage(op="get_class", class_name="Environment", sections="properties")` 核对，别凭记忆）。

## 实测记录（实现者 sky-fog-a，2026-12-09，Godot 4.7.2 桌面 gl_compatibility）

- **雾通道定论（契约 ③）**：自定义 `unshaded` 区块着色器在 gl_compatibility 下**自动吃到 Environment 深度雾**。同机位（出生点平视）R=8 正午三组：Environment 雾 / 片元手动 `smoothstep` 雾 / 全关。前两者画面一致——画面右侧远处地形融入天空色；全关组同位置地形原色清晰、加载区边界裸露。证据：`godot/test-results/g02/probe_fog_env.png`、`probe_fog_manual.png`、`probe_fog_none.png`。→ 只保留 Environment 雾，手动雾通道（着色器 uniform 与 `mc_world` 开关）已删除。实体 `StandardMaterial3D` 与区块同一套雾；手持物 / 方块裂纹在近处（距离小于雾起点 112 m @R=8）不受影响，未见重复施加。
- **截图（验收 ⑥.1）**：`godot/test-results/g02/g02_r8_noon.png`、`g02_r8_midnight.png`、`g02_r8_underwater.png`、`g02_r10_noon.png`、`g02_r10_midnight.png`、`g02_r10_underwater.png`（探针：`tools/hud_shot.gd --scene=horizon --radius=R --tod=6000|18000 --underwater=0|1`）。午夜天空 = #0A1430 暗蓝、雾色同步为夜色，地平线处加载区外沿融入天空、看不出裸边；水下为蓝雾。
- **性能（验收 ⑥.2）**：`godot/test-results/g02/perf_probe_{stand,stand_r10,walk}.json`（`--slot=-1` 新世界，60 s）。站立 R=10：draw call p50/p95/max **232 / 232 / 232**（基线 267 / 317 / 317，p95 −27%），图元 13.1 万（基线约 15.9 万）。站立 R=8：159 / 159 / 159，图元 8.7 万。走动 60 s R=8：154 / 173 / 174，超预算帧 0.2%（基线 0.2%，未升）。
- **门禁（验收 ⑥.3）**：GUT `test_world_env,test_streaming,test_clock,test_water_swim,test_day_one_loop,test_hud_components` 退出码 0（`test_world_env` 7 例、`test_streaming` 13 例）；`npm run lint:gd` 零命中；`npm run test:fast` 63/63。

### 偏差与登记
- **午夜归一化**：票面 `lerp(night, day, f)` 的 `f = sky_light_factor()` 在原版夜间下限 4/15，午夜到不了夜色。实装 `_day_phase(f) = (f − 夜底)/(1 − 夜底)`，夜底取 `daylight_curve` 最小因子（lead 认可）。
- **夜间色来源**：#0A1430 是既有调研（`docs/mc-daylight-torch-design.md` §2.3）的观测值，不是 1.21.4 jar 常量（lead 认可）。
- **相机 far**：由 world 侧经视口查询（`get_viewport().get_camera_3d()`）回写，根因是 `mc_player` / `mc_game` 的 T8 基线已满；后续若预算放开应改由玩家自设（lead 裁决暂时接受）。
- **R 传给区段节点**：按 lead 裁决改显式参数（`ChunkView.setup(cx, cz, radius)` / `sync_section(…, radius)`，streamer 传自有 `_radius`），不走反射读私有成员。
- **改视距回退（lead 裁决：现在修）**：设置页改视距后 `Mc.game._radius` 未同步，玩家下一次跨区块时视距被跟随流式推回开局值（既有缺陷）。修复 = 新增公开方法 `Mc.game.set_view_radius(radius: int) -> void`（engine-api v0.1.12，M 179 → 180，lead 授权用掉最后一个预算槽）：钳 ≥ 1 → 写 `_radius` → 重定加载区；`hud_pause._on_view_distance_changed` 改调它（public → public）。登记：`godot/api_registry.json`（McGame members 7、totals 180、`changes_g02`）、`test/mc-engine/t1-api-registry.test.js` 期望 M=180、`docs/mc-base/engine-api-v0.1.md` §0 表 + §3 方法行 + §9 v0.1.12、decisions-log A-10。用例 `test_world_env::test_set_view_radius_persists_across_chunks`。
- **新增结构缺省（t3 登记）**：`mc_world.gd` 雾程 1.5 区块（= 24 格）、雾终点余量 0.5 区块、相机余量 2 区块；`rule_defaults.gd` 两色缺省 120 / 167。
