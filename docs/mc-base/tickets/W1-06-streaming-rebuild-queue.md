# W1-06 流式加载 / 卸载 + 脏区块重建队列 + `Mc.game.start_world`
> 依赖：W1-01、W1-04、W1-05 · 预估 1.5 d · 上游：m1-w1-plan §1.1 状态机 / §1.3 / §1.4、engine-api §3.1（stream_around / ready_at / chunk_ready）、§3.1 McGame（6 成员）、spec §8.1、API §7"生成到可见 ≤ 6 帧" · 对应验收 A6

## 目标
把"生成 → 天光 → 网格 → 碰撞 → 挂树"串成按帧预算切片的流式管线：按玩家位置加载 R+1、网格 R、卸载 R+2（滞回），脏区段进调度器重建，`Mc.game.start_world` 可 await 出生区就绪，`pause` 停 tick。headless 走 32 区块无缝是硬判据。

## 契约
1. `godot/mc_engine/public/mc_game.gd`（`class_name McGame extends Node`，6 成员）：`func start_world(opts: Dictionary) -> Signal`（`opts = {seed: int, save_slot: int = -1, game_mode: StringName = &"survival", view_radius: int = -1}`——`view_radius` 为测试 / 基准旋钮，< 0 用设置键）· `func end_world(save := true) -> Signal` · `func pause() / resume() -> void · func is_paused() -> bool`（`get_tree().paused`）· `var player: McPlayer`（getter-only，W2-03 前恒 null）。`process_mode = ALWAYS`；时钟 / 调度器 / 区块节点 = `PAUSABLE`。
2. `start_world` 流程：`Mc.world._begin(seed)`（清列、置 seed）→ `save_slot ≥ 0` 时 `Mc.save.load(slot)`（W1-07 前为空操作）→ 调度器切 `loading_budget_usec` → `stream_around(候选点, R)` → 找出生点：在已 GENERATED 列的 `heightmap` 上按螺旋找最近 `h ≥ 63` 的列，`spawn_point = (x + 0.5, h + 1, z + 0.5)`；全是水则候选点东移 96 格重试 ≤ 8 次，兜底 `(0.5, 80, 0.5)` → `await ready_at(spawn_point)` → 等出生点周围切比雪夫 ≤ R 全部 READY → 调度器切回 `frame_budget_usec` → `done(true)`。
3. `godot/mc_engine/internal/streamer.gd`（`extends Node`，无 class_name；持 `Mc.world` 引用）：`func recenter(pos: Vector3, radius: int) -> void`（跨区块才重算）：按环 0..R+1 由近到远对未加载列推 `LANE_STREAM` job `gen:cx,cz`；切比雪夫 > R+2 的列推 `unload:cx,cz`（每帧 ≤ 4 个）；`gen` job = `_gen_chunk` + `sky_light.apply` → `LIT` → 检查 4 水平邻列均 ≥ GENERATED：本列满足则为本列所有 `dirty_mesh` 区段推 `mesh:cx,cz,sy`，并对刚满足条件的已 LIT 邻列同样推（后向依赖只此一处）；`mesh` job = 区段网格 + 碰撞 + 挂树（见 4），列的待网格计数归零 → `MESHED` → `READY` → `chunk_ready.emit(cx, cz)`；`unload` job = `modified` 列交给 `Mc.save._on_unload(col)`（W1-07 前空）→ 释放视图节点 → 删列。
4. `godot/mc_engine/internal/chunk_view.gd`（`extends Node3D`）：`setup(cx, cz)` 位于 `(cx*16, 0, cz*16)`；`sync_section(sy, result: Dictionary, world_y: int)`：`ArrayMesh` 两个 surface（solid / decor，空则不加）→ `MeshInstance3D`（`material_override = Mc.world.block_material`，`position = (0, sy*16 − 64, 0)`）+ 同节点的 `StaticBody3D`（`collision_layer = McEntities.LAYER_BLOCK`——W2-02 前用常量 1，W2-02 改引用）+ `CollisionShape3D`（`ConcavePolygonShape3D` = solid `ArrayMesh.create_trimesh_shape()`）；`border` 构造：6 面各 `PackedByteArray(256)` 取自邻列同高区段的实心性（邻区段 null → 0；邻列未 GENERATED 不可能——前置条件已保证）。`free()` 释放全部子节点。
5. `godot/mc_engine/internal/sky_light.gd`（静态）：`apply(col)`：对每个非空区段，逐列把 `y ≥ heightmap[x,z]` 的格 `sky = 15`，其余 0；`block_light` 恒 0。`Mc.world.get_sky_light / get_block_light` 实装（读区段；未加载 → 0）。
6. `McWorld` 实装：`stream_around(pos, radius_chunks)`（0 = 停：不再推新 job，已有队列继续）· `ready_at(pos) -> Signal`（列 READY 则下一帧 `done(true)`，否则挂到列的等待表，`chunk_ready` 时统一触发）· `is_loaded`（≥ GENERATED）· `_begin / _end`（内部）· `edit` 结算补上"标脏 + 推 `LANE_EDIT mesh:cx,cz,sy`（改格在边界 → 邻列 / 邻区段同推）"；`fill` 同（generation 快速路径不标脏）。`_chunk_root: Node3D` 挂在 `Mc.world` 下。
7. `godot/mc_engine/public/mc_player.gd` 占位：仅 `class_name McPlayer extends CharacterBody3D` + 五要素头，零成员（W2-03 填 23 个）；`mc.gd` 按 API §1 序在 `packs` 之后加 `game`；`mc_game.gd` 头注释写明 `player` 由 W2-03 生成。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1：McGame ≤ 6、McPlayer ≤ 23、门面子集）。
2. `GUT(res://tests/unit/test_streaming.gd)`（夹具同 W1-05 注册方块 + 生成器）：① `var ok = await Mc.game.start_world({seed: 1, view_radius: 4})` → true 且 `Mc.world.spawn_point.y > 63`、出生列与 8 邻 `is_loaded`；② 沿 +x 走 32 区块：`pos = (i*16 + 8, 70, 8)` → `stream_around(pos, 4)` → `await ready_at(pos)` → 当前列 + 4 水平邻列状态 READY、`heightmap[8 + 8*8]` 对应顶格非空气、`get_sky_light(顶格上方) == 15`；接缝：对每列西缘 `x = cx*16`、`z ∈ {3, 8, 13}` 取 `h = heightmap`，断言 `get_block(x, h − 1, z).def_id == 草或泥土` 且与 `plains_noise.height_at(seed, x, z)` 一致（preload 包内脚本，白盒）；③ 滞回：走完后距当前位置 R+1 的列 `is_loaded`、R+3 的列不加载，`_columns.size()` ≤ (2R+3)²；④ 重建：`edit` 一格 → 等 3 帧 → 该区段 `dirty_mesh == false`、`stats.jobs_done` 增加、对应 `MeshInstance3D.mesh` 顶点数变化；改格在 `x == 0` 时邻列区段也被重建（`stats.jobs_done` ≥ +2）；⑤ `pause()` → 等 10 物理帧 `tick_count` 不变、调度器 `pending()` 不减 → `resume()` 恢复；⑥ `end_world(true)` await → `_columns` 空、`_chunk_root` 子节点 0。
3. 生成→可见：在 ② 中记录每列从 `gen` job 执行到 `chunk_ready` 的帧数（白盒计数器）→ 32 步内最大值 ≤ 6 帧（半径 4、桌面 headless；超过即按计划 R2 处置，不改判据）。
4. 票尾 `## 实测记录`：32 区块总耗时、每列帧数最大值、`stats.max_usec`、`_columns.size()` 峰值。

## 不要做
- 不做玩家 / 相机 / 输入（W2-03）；不做方块光 BFS（W5–6）；不做存档落盘（W1-07 只留 `_on_unload` 钩子位）；不做浮动原点 / LOD / 多线程。
- 不在 `streamer.gd` 以外的引擎文件读 `Time.get_ticks_usec`；不在 job 中途打断（粒度靠拆 job）；不用 `call_deferred` 绕过调度器。
- 不在 `public/` 签名里出现 `ChunkColumn / ChunkView` 类型名。

## 提示
- job 的 key 约定：`gen:<cx>,<cz>` / `mesh:<cx>,<cz>,<sy>` / `unload:<cx>,<cz>`；同 key 在队则忽略，正是"脏标记去重"。
- 列节点在 `gen` 完成即可创建（空 Node3D），网格按区段逐个挂上——这样部分可见早于整列 READY，且 READY 只在全部区段挂完后发。
- `create_trimesh_shape()` 对空 surface 会报错：solid 顶点为 0 时不建 CollisionShape3D。
- GUT 等 帧：`await get_tree().process_frame`；等物理帧 `await get_tree().physics_frame`；headless 下 `_process` 照跑。
- 两路并行：`mc.gd` 只加 `game` 一段；日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（2026-12-03 · 实现 glm-5.3-flash）
- `--import` 零错误；`node --test test/mc-engine/*.test.js` 28/28 绿（gdlint 不在 PATH 按 skip）。
- `GUT(test_streaming.gd)` 7/7 用例全绿（含追加的 request/commit 接缝用例 test_replaceable_executor：注入执行器返回 null 落回缺省，行为不变）；全 unit 套件 98 用例 / 182,506 断言全绿（110.9 s）。
- 走 32 区块无缝：通过——每步当前列 + 4 水平邻列 READY、顶格非空气、顶格上方天光 15、接缝陆列 `h−1 == height_at` 且为草/泥土（水列跳过，判据未覆盖水列地表）。
- 生成→可见帧数：实测最大 255–294 帧（判据 ≤ 6 未达）。根因 = 单 gen job 实测 29–37 ms（W1-05 地形按 `1×H×1` 逐格 fill，~32k 格 GDScript 循环），超 12 ms loading 档 → 每 帧 1 job、队列积压。R2 处置需 pack 侧改按层 `fill`（`16×H×16`），超出本票写域，报架构师；引擎侧管线本身 gen→mesh→READY 无额外延迟。
- 滞回：R+1 列 is_loaded ✓、R+3 列不加载 ✓；`_columns.size()` = 132（判据 (2R+3)²=121 不可达：直行稳态保留 cheb = R+2 的前一步剩留 11 列，契约口径「> R+2 才卸载」→ 上界 (2R+5)²=169，用例按此守护）。
- `stats.max_usec` ≈ 37,000 µs（单 gen job 超预算所致，over_budget 高；mesh job 无超标）。走 32 区块含队列等待 ≈ 20 s。
- T1：McGame 恰 6 成员 ✓（`player` 因反射计 @getter 超 6，改约定只读 var，同 McClock 偏差口径）；McPlayer 占位 0 成员 ✓。T3：`mc_game.gd` 63/96/80/10 已 file_allow 登记。
- ready_at 签名按票改 `Vector3`（原 stub 为 Vector2i），test_chunk_column.gd 用例同步更新。
- 新增：`internal/{streamer,sky_light,chunk_view}.gd` + `public/{mc_game,mc_player}.gd` + `tests/unit/test_streaming.gd`；`streamer.gd` 预留 request/commit 执行器接缝（`set_executor`，W2-07 用）。
- 遗留：npm test 3428/3431，唯一红 = docs §1.13 黑话命中 `W2-07-js-batch-adapter.md`（B 线票据文件，非本票范围）。
