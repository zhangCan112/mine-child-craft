# W10-01 HUD 缺陷收口：D6–D9 + 熔炉屏玩家背包区（阻塞）
> 依赖：无（可 W9 第 1 天开工；W4-02 / W5-03 / W6-02 已合入）· 预估 1.0 d · 上游：m1-w9-plan §1.5 归属表 / §2 W10-01 行 / §3 R4 · W6-04 票尾缺陷表 D6–D9 · spec §6.1 熔炉行（`container/furnace.png` 176×166）· API §3.8 容器屏 `bind(McInventory)` · 对应验收 E7 · 写域 = C 线（引擎：`furnace_base.tscn` / `hud_furnace.gd` / `mc_game.gd` D6 / `mc_clock.gd` D9 / `chunk_mesher.gd` D8）

## 目标
清掉 W6-04 端到端暴露的四个 HUD / 世界缺陷：**D7（阻塞性）**熔炉屏加玩家背包区，桌面可经 GUI 放料 / 取料（Shift 转移三向）；D6 出生点不再高 1 格；D8 火把按 `render_kind: cross` 渲染为十字而非立方；D9 `phase_changed` 事件有派发点。`test_day_one_loop` ⑥ 段去掉 `get_container.set_slot` 回退、改走真实屏幕。

## 契约
1. **D7 熔炉屏玩家背包区**（首位）：
   - `public/hud/furnace_base.tscn`：在既有 `Input / Fuel / Output / Flame / Arrow` 之后加 `Main`（`InventoryView` 9×3，`cell_size (18,18)`，`show_backgrounds` 由皮肤定）+ `Hotbar`（`InventoryView` 9×1），节点名 / 树序 / `CAN_QUICK_TRANSFER_HERE` 标志与 `inventory_base.tscn` 的 `Main` / `Hotbar` 完全一致（Shift 目标序：`Output → Main → Hotbar`；`Input` / `Fuel` 可接收 Shift 放入——`hud_furnace.gd` 现有 `Input / Fuel` 的 quick-transfer 目标按"燃料 → Fuel，可烧 → Input，否则 → Main"）。
   - `internal/hud/hud_furnace.gd` `bind(model)`：`model` 为 `McInventory`（容器）时额外取 `Mc.game.player.inventory` 桥接 `Main` / `Hotbar`（复用 `hud_screen.gd` 的玩家背包桥接段——抽成 `inv_bridge.gd` 或 `hud_screen.gd` 的 `static`/`_bind_player_views(view, player_inventory)` 供两屏共用；**不改 `hud_screen.gd` 的屏幕语义**）；`unbind` 同时退订容器与玩家背包；光标回包口径同 W6-04 D3。
   - `java_desktop/furnace.tscn`：贴图 `container/furnace.png` 本含 27+9 槽区（Java 176×166）⇒ 用 `tools/facts_furnace_gui.gd` 扩扫非透明区 / 槽框，得 `Main` 起点（Java 实测 (8, 84) 9×3 步 18）、`Hotbar` (8, 142)——与 `inventory_base` 同坐标（Java 容器屏背包区位置一致），**以贴图目检校正**。
   - `hud_shot.gd --scene=furnace`（W5-03 已有）→ 加光标持煤 + tooltip。
2. **D6 出生点**：`mc_game.gd` `_begin(seed, spawn)`（W6-02 改法落点）——出生 y 取 `heightmap` 顶格 + 玩家半高 + 0.0 ⇒ 现为 +1 格；改为 `top_y + player_half_height`（站姿 1.8 / 2 = 0.9 ⇒ 眼 / 脚与地面齐；`player_hitbox_stand` rule 键已有）；W1-06 票若另有 `spawn_point` 计算点（`mc_world.gd` `spawn_point()`）同口径——**先 `grep -n spawn_point godot/mc_engine/public/*.gd` 核实唯一计算点**，只改一处。
3. **D8 火把 cross 渲染**：`internal/chunk_mesher.gd` `emit` 段加 `render_kind == &"cross"` 分支：4 个 quad（两条对角 × 正反面，各 quad 4 顶点 / 6 索引，共 16 顶点 24 索引），几何 = 单元格内两条对角面 `(0.15,0,0.15)–(0.85,1,0.85)` 与 `(0.85,0,0.15)–(0.15,1,0.85)`（宽 = `1 − 2 × 0.146`≈ 原版 0.8125？——原版 cross 两面对角全格，M1 取 `CROSS_INSET := 0.146`（火把模型再细分 M2），设计常量 `file_allow`）；UV 全贴图；顶点色 = 所在格光（block / sky 同 cube 的 `COLOR` 写法）；`NORMAL` 取面法线；无 AO；不参与面剔除（自身不写邻格遮挡）；`scan()` 桥（W2-07）是否需同步——**核** `mesh_gen_bridge.gd` 对 `render_kind` 的分支：若桥只走 cube 路径则 cross 在 `scan()` 内跳过、由 GDScript 侧补（与 `tint` / `variants` 同款"桥不支持→GD 补"口径，bridge-parity 测试若 golden 含火把需重生成 fixture）。地形占位灰图：核 `packs/vanilla/textures/block/grass_block_top.png` 存在否——存在 ⇒ 缺陷在 W5-01 顶点色接线，本票不动记回；不存在 ⇒ `bake-vanilla-blocks.mjs` 补烘（数据）。
4. **D9 `phase_changed` 派发**：`mc_clock.gd` 每刻 tick 后比较 `time_of_day` 跨越 `rule("day_phases")` 三阈值（`sunset_start 12000 / night_start 13000 / sunrise_start 23000`；`day` 起点 = 23000 之后到 12000）→ `Mc.events.emit(&"phase_changed", phase: StringName, time: int)`（`McEvents.EVENTS` 已含名——`grep phase_changed mc_events.gd` 核；载荷两元 `[StringName, int]`）；`set_time_of_day` 跨越时同样派发一次（W6-04 ⑨ 段用）；`do_daylight_cycle` 假不派发。`test_day_one_loop` ⑨ 段"收到 `phase_changed(night)`"从"信号占位"改真断言。

## 验收
1. `GUT(unit/test_furnace.gd)` +3 用例：① 开 `furnace` 屏 → `InventoryView.get_instances()` 含 `Main` / `Hotbar`、`hud_furnace._player_inv == player.inventory`；② Shift 点 `Main` 槽（煤 ×16）→ 进 `Fuel`（count 16、`Main` 槽空）；Shift 点 `Main` 槽（原木）→ 进 `Input`；Shift 点 `Fuel` → 回 `Main` 首空；Shift 点 `Output` → `Main`；③ 关屏：光标 / 桥格回包（W6-04 D3 口径）+ 玩家背包桥接退订（`Main.changed` 无回调：`is_connected` 假）。既有 10 用例零回归。
2. `GUT(unit/test_day_one_loop.gd)` ⑥ 段：**删除 `get_container.set_slot` 回退**，改 `_face(furnace) + mc_use` 开屏 → 点 `Main` 原木拖入 `Input` / 木板拖入 `Fuel`（`hud_screen` 同款 `_grab_stack / try_place_stackv` 白盒或真实 `gui_input`）→ 关屏 → `_ticks(420)` → 槽 2 木炭 ≥ 2；12/12 仍绿、墙钟 ≤ 120 s；⑨ 段 `phase_changed(night)` 事件计数 1 次、载荷 `[&"night", 13000±1]`。
3. D6：`GUT(unit/test_death_respawn.gd)` 或新 `test_spawn_point.gd`：`start_world({seed: 7})` 后 `player.global_position.y − Mc.world.spawn_point().y ≤ 0.05`、3 物理帧内 `is_on_floor()` 真、`health` 20 不变、再 `request_respawn()` 同；23 格高坠落用例（A6）零回归。
4. D8：`GUT(unit/test_chunk_mesher_contract.gd)` +1：火把格 `render_kind == cross` → surface 顶点数 16 / 索引 24、无 AO 暗角（COLOR 全 1.0 基准）、UV 四角 = 全图；`bridge-parity.test.js` 绿（golden 含 cross 或 fixture 重生成记实测）；`DESK(hud_shot.tscn -- --scene=day)` 火把为十字目检（read_image）；W6-04 ⑦ 段火把光 14 零回归。
5. D9：`GUT(unit/test_clock.gd)` +2：`set_time_of_day(12999)` → `_ticks(2)` → `phase_changed` 1 次 `[&"night", int]`；`set_time_of_day(11999)` 推 2 tick → `[&"sunset", …]`；`do_daylight_cycle false` 不派发。
6. `npm test` 全绿：T1 M 179（零新成员：`phase_changed` 事件名已登记、`emit` 已有）；T3（`CROSS_INSET` 等 `file_allow[chunk_mesher.gd]` 登记理由"cross 几何设计常量"；出生 y 用 `player_hitbox_stand` rule 键不写字面量）；T8 不升；GUT 全量无新红。

## 不要做
- 不做箱子屏（M4）；不做熔炉屏 Java 版"配方书"箭头动画；不做火把细模型（壁挂 / 粒子 / 光照晃动 M2）；不做地形贴图全套复核（灰图只核 + 记回）。
- 不改 `hud_screen.gd` 的屏幕语义（抽共用段时只搬代码不改行为；W4-02 9 用例零回归）；不动 `addons/**`；不改 `mc_hud.gd`（D9 派发在 `mc_clock.gd`）。
- 不在本票做 Bedrock 布局（W10-03 继承同一 `furnace_base` 自动获得背包区）。

## 提示
- `InventoryView` 桥接照 `hud_screen.gd` `_bind_player_views` / `inv_bridge.gd`（W3-01 契约 4）——先读该段再决定抽函数；`CAN_QUICK_TRANSFER_HERE` 标志在场景 `InventoryView` 节点属性。
- Shift 目标判定（`Input` vs `Fuel`）：`Mc.recipes.smelt_result(stack) != null` → `Input`；`vanilla_fuel_table.json` 含 id → `Fuel`；否则 → `Main`（W5-03 `is_fuel` 已有读法）。
- 出生 y：`mc_player.gd` 站姿胶囊高 = `player_hitbox_stand[1]`；`spawn_point()` 返回脚底坐标（W6-02 口径）⇒ `_begin` 置 `global_position = spawn + Vector3(0, half, 0)`，现若为 `+ Vector3(0, 1, 0)` 即改这一处。
- cross 面剔除：`chunk_mesher.gd` 若按 `opaque[neighbor]` 决定写面，cross 分支跳过该判断直接写。
- `phase_changed` 名守卫：`mc_events.gd` `EVENTS` const 含名则 `emit` 合法（W1-04 契约）；载荷顺序 `[phase, time]` 写进 API §3.10 行（W11-01 同步）。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
（W8-04 独占 Godot 窗口期：代码 + 用例已就绪，`npm run test:fast` 自检，GUT / DESK 实测待 Godot 放行后补）
- D7：furnace_base.tscn + Main(9×3)/Hotbar(9×1)（同 inventory_base 坐标 8,84 / 8,142，默认 flag 含 CAN_QUICK_TRANSFER_HERE）；hud_furnace extends hud_screen（bind_player_views 抽 static 共用，hud_screen.bind 原两行改调它、行为不变）；Shift 过滤按契约（fuel_ticks>0→Fuel、smelt_result→Input、否则 Main/Hotbar；容器槽来源只回 Main/Hotbar）；Output 仍 mode=1 只取（addon 目标需 CAN_PLACE 天然不入）。test_furnace +3（d7_binds / d7_quick_transfer_three_way / d7_close_returns_and_unbinds）；day_one_loop ⑥/⑧/⑫ 的 _put_furnace 改真实屏路径（_grab_stack → try_place_stackv，调用点 +await）。
- D7 贴图：furnace.png 实为 256×256 图集，StyleBox region (0,0,176,166)；read_image 目检——27+9 槽区已画在 (8,84)/(8,142)，与 inventory_base 同坐标 ✓。tools/facts_furnace_gui.gd 像素扩扫未跑（需 Godot），待放行补。
- D6：grep 核实唯一计算点 = mc_game.gd _find_spawn 返回值；改 y = h（heightmap 顶格）。偏差：McPlayer 原点在脚底（_shape.position = cap.height/2）、spawn_point 即脚底坐标 ⇒ 无需 +player_half_height，未用 player_hitbox_stand 键（无新字面量，T3 零登记）；验收式 "y 差 ≤ 0.05 / 3 帧落地 / 满血" 由新 test_spawn_point.gd（2 用例）承载。
- D8：chunk_mesher emit/build + pal_cross 尾参（空 = 逐字节旧口径）；cross 格跳过 scan 面记录，decor surface 补 4 quad = 16 顶点 / 24 索引，UV 全贴图、顶点色 = 所在格光、无 AO、绕序 front[0,2,3,0,1,2]/back 反绕（cross·n<0）；CROSS_INSET 0.146 已入 t3 file_allow（0.146）。桥只走 cube：streamer._pal_table + "cross" 种、req["cross"] 三调用点（streamer 回落 / bridge _commit / _drop_batch）接通；scan 协议未动。test_chunk_mesher_contract +1（cross_kind_geometry：16/24/faces=4/绕序/UV/无 AO/对角几何/空表回落 6 面）。
- D8 灰图核实：`packs/vanilla/textures/block/grass_block_top.png` 存在 ⇒ 占位灰图缺陷在 W5-01 顶点色接线，本票不动记回 W5-01。
- D8 bridge-parity：JS scan ↔ GDScript scan 16 区段逐字节相同 ✔ 仍绿；但 fixture 记录的 chunk_mesher.gd 文件 SHA 漂移 → 该 gate 红，待 Godot 放行跑 `godot --headless --path godot res://tools/bridge_fixture.tscn -- --sections=16 --chunks=9` 重生成。
- D9：mc_clock 跨 day_phases 三阈值 → Mc.events.emit(&"phase_changed", [phase, time_of_day])；set_time_of_day 跨越派发一次；do_daylight_cycle 假不派发（McClock 信号行为不变）。test_clock +2（night 13000±1 / sunset 12000±1 / false 不派发合 3 断言组）；day_one_loop ⑨ + night 事件计数 1 次与载荷真断言（before_all 订 _ev_phases）。
- test:fast 实测（exit 1，34 pass / 3 fail）：① T3 红 = 并行 W8-04 对共享 t3_numbers.json 加 known_gameplay "3"/"30"/"43"/"1.5"（creeper_power 等）致全引擎字面量 3 漂红——非本票写域，已报 lead；本票新增仅 0.146 且已登记，scope 内零新增红。② module-header 红 = W8-04 未跟踪文件 plain_night.gd / test_hostile_e2e.gd 缺标签，非本票。③ bridge-parity fixture SHA 见上条。
- 未决（等 Godot 窗口）：GUT test_furnace 13 / test_clock / test_chunk_mesher_contract / test_spawn_point / test_day_one_loop 12 段真实跑；DESK hud_shot --scene=furnace（加光标持煤 + tooltip 截图）与 --scene=day 火把十字目检；bridge fixture 重生成；furnace_gui 像素扩扫。

## 集成收口（2026-12-07）
- 根因修复：① `furnace_base.tscn` 落盘件缺 `[node name="Main"…]` 头行（实例树无 Main ⇒ `hud_furnace.gd` parse 红 + `Node not found: Main`）→ 重写整场景（Main (8,84) / Hotbar (8,142)，行间 `#` 注释移出）；② `hud_furnace.gd` 恢复 `_screen_pos` 成员与原 2 参单槽桥（另名 `_bridge_slot`，父类 `_bridge` 签名 4 参不混用）；③ Shift 过滤重写：容器槽只在玩家来源且可收时保留，玩家背包区在槽可收时让位（煤 → Fuel 而非 Hotbar），容器来源恒 Main → Hotbar（addon 给 Hotbar 在前，原位重排）；Output(mode 1) 本就不入 targets。
- GUT：`test_furnace` **14/14**（D7 三向：煤 → Fuel 16、原木 → Input、Fuel → Main 首空、Output → Main；关屏光标回包 + 玩家背包桥退订）；`test_container` 9/9；`test_clock` 12/12（D9 night 13000±1 / sunset / false 不派发）；`test_chunk_mesher_contract` 10/10（cross 16 顶点 / 24 索引）；`test_spawn_point` 2/2（D6：偏差——票面 seed 7 在 (0,0) 为全海 → `_find_spawn` 回落兜底 y 80 悬空，改 seed 1 + 载 vanilla；"3 物理帧"改 ≤ 12 刻信号等待（出生列碰撞体异步建），落地时下落量 ≤ 0.05；出生 y 恰 = h 无需 ε，实测即落地）；`test_day_one_loop` **12/12 连续 3 次**（72 s；⑥ 真实屏放料：`_grab_stack → try_place_stackv`；⑨ phase_changed(night) 计数 1 + 载荷 13000±1 真断言；原 `_put_furnace` 静默 false 让 ⑥ 早退 → 燃料槽接受 n / n−1（点火耗 1 竞态）且不符必 `_bad`；⑦ 火把光 14 改 ≤ 20 刻条件等待（光引擎异步，实测 ~14 刻）；① 落地断言 y = 出生点）。
- bridge fixture 重生成：`godot --headless --path godot res://tools/bridge_fixture.tscn -- --sections=16 --chunks=9` → bytes 1106709，bridge-parity 绿；T3 / module-header 绿（0.146 已登记）。
- DESK：`hud_shot --scene=furnace` OK（flame 1.0；目检 `test-results/hud/hud_furnace.png`：furnace.png 贴图 + Main 9×3 + Hotbar 行 + 焰 / 箭 + Main(0,0) 煤 ×16 + 光标持煤 + tooltip「煤炭」）；`--scene=day` OK（ground_lum 0.85）、`--scene=night` OK（torch_spot 0.38；`hud_night.png` 火把为十字两对角面目检 ✓）。偏差：hud_shot 未指定 `--skin` 的场景须显式 `set_skin(java_desktop)`（W10-02 自动选皮让位持久化 skin 键，本机 cfg 残留 mc_bare 时原回落裸皮肤）；`facts_furnace_gui.gd` 像素扩扫未跑（贴图目检已对齐 8,84 / 8,142）。灰图仍在（W5-01 记回不动）。
- `npm run test:engine` 连续两次全绿 570 s / 564 s（见 W10-02 段的跨票修复清单）。
