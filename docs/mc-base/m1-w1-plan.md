# W1–W2 计划

> 日期 2026-12-03 · 作者 架构师（5.4）· 实现者 glm-5.3-flash · 依据 spec-v0.1 §2.2（M1-01/02/03/05/07/08）· §8 · §9.1 · §10.1 W1–2 行；engine-api v0.1.2 §1 / §3.1–3.3 / §3.6 / §3.10–3.11 / §3.13；decisions-log A-01 / A-02 / **A-02-补（体验指标替代 180 区块/s）** / P-01；m1-w0-plan §1 / §5 / §6；facts/characterbody3d-step.md；mc-canonical-verification 修正后数值
> **目标**：两周内 McEngine 从"空壳 + 门禁"长成"可走、可挖、可放、可存"的 headless 世界：区块存储 + 坐标换算 + 帧调度 + 单群系地形 + 流式 + 存档（W1）；方块注册表数据化 + DDA 射线 + 玩家物理 + 方块行为 + 掉落物/经验球 + Web 帧预算基准（W2）。公开 API **零新增**（全部成员已在登记表），预算余量保留。
> **验收总览**（全部本机 headless 可判定；A2 / A13 的 Web 数字为桌面 Chrome 实机）：A1 网格器 ratio ≥ 2.0（同口径 bench）+ 两次逐字节相同 + 顶点契约 + iPad 代理推算三值结论 · A2 JS 桥吞吐数字落档（不下结论）· A3 坐标/区段/调色板用例 · A4 McClock 1000 tick 与调度器预算 · A5 同 seed SHA-256 相同 + 边界树顺序无关 + 高度分位带 · A6 headless 走 32 区块无缝 · A7 存档 round-trip · A8 vanilla 方块/物品/规则表加载 · A9 DDA 用例 + 两射线取近 · A10 §9.1 物理行 · A11 §9.1 挖掘行 + 放置校验链 + 附着 1 刻 · A12 拾取 10/40 · 合并 0.75 · 消失 6000 · 经验球 · A13 进场 169 列序列（每帧 ≤ 预算档、代理进场 ≤ 10 s、脚下圈 ≤ 0.2 s）

## 0. 工单依赖图（文本 DAG）与并行面
```
W1-01 网格器优化+顶点契约（独立，首日启动）──────────────────────────────┐ 产出 internal/chunk_mesher + 材质，W1-06 直接挂接
W1-02 JS 桥原型（独立，Web 实机，只出数字）                                 │
W1-03 区块数据/拓扑 ─┬─→ W1-04 McClock/帧调度 ─┬─→ W1-05 地形 ─→ W1-06 流式 ←┘─→ W1-07 存档 ──────────────┐
                    │                          └─→ W2-01 注册表/vanilla 包 ────┬──────────┐               │
                    └─→ W2-02 DDA/实体射线 ──────────────────────────────────┴─→ W2-05 掉落物/经验球（核心；持久化 ← W1-07）
W1-06（碰撞形状）+ W2-02 + W1-04 ─→ W2-03 玩家物理 ─→ W2-04 挖掘/放置（← W2-01 硬度/工具表；接 W2-05 的掉落入口）─→ W2-06 Web 帧预算基准（← 全部 + W2-07）──┐
W1-01（网格器）+ W1-04（调度器）+ W1-05（生成）+ W1-06（gen/mesh 拆 request/commit 接缝）─→ W2-07 Web JS 批量桥适配器（A-02-终局 / -补；桌面 noop）─┘
```
- 边的实质：W1-04/W1-05/W2-02 只要 W1-03 的区段读写；W1-06 把"生成→光→网格→碰撞→挂树"串成管线并提供 `start_world`；W2-03 的胶囊要踩在 W1-06 的 `ConcavePolygonShape3D` 上、瞄准用 W2-02 的 `raycast`、计时用 W1-04 的 `Mc.clock`；W2-04 的钩子要 W2-01 的 def/工具表；W2-05 的掉落入口在 W2-04 的破坏结算里；**W2-07** 在 W1-06 的 gen/mesh job 上开 request/commit 接缝，复用 W1-01 的 `scan / emit`（拆分后字节不变）与 W1-05 的原生噪声 / rng 决策，JS 只做每体素循环（A-02-终局-补），W2-06 以它开 / 关各量一次。
- 并行面（两路 flash，写域不相交）：**A 线** W1-01 → W1-03 → W1-04 → W1-05 → W1-06 → W2-03（≈ 8.5 d）；**B 线** W1-02 → W2-02（等 W1-03）→ W2-01（等 W1-04）→ W2-05 核心（实体行为，等 W2-01/02）→ W1-07（等 W1-06）→ W2-04（等 W2-03，接上"破坏 → 掉落"）→ **W2-07**（等 W1-06；插在 W2-04 等 W2-03 的空档，≈ 2.5 d）→ W2-06（≈ 12.5 d）。关键路径 = W1-03 → W1-04 → W1-05 → W1-06 → W2-03 → W2-04 → W2-07 → W2-06。
- 写域：A = `internal/{chunk_mesher,section,chunk_column,world_topology,frame_scheduler,streamer,sky_light,chunk_view,one_shot,rule_defaults,player_motor}.gd` + `public/{mc_world,mc_clock,mc_events,mc_hooks,mc_game,mc_player,mc_generator,mc_ray_hit}.gd`；B = `tools/*` + `app/**` + `packs/vanilla/**` + `internal/{volume_dda,mining_controller,block_updates,crack_overlay,item_logic,chunk_codec,save_format}.gd` + `public/{mc_entities,mc_entity,mc_entity_def,mc_input,mc_inventory,mc_save}.gd`；**W2-07**（B 线执行，A 线此时已收口 W1-06）= `internal/mesh_gen_bridge.gd`（新）+ A 域内的 `chunk_mesher.gd`（拆 scan/emit）/ `streamer.gd`（request/commit）/ `frame_scheduler.gd`（`remaining_usec`）/ `mc_world.gd`（`_bridge`）+ `app/bridge_check.*` + `tools/bridge_fixture.gd` + `tests/unit/{test_mesh_gen_bridge.gd,fixtures/bridge_fixture.bin}` + `test/mc-engine/bridge-parity.test.js`。**共享文件**（每票只加自己的行、按位置插入、不重排）：`public/mc.gd`（门面，加载序 = API §1）、`app/main.gd`（`?scene=` / `?bridge=` 分支）、`godot/api_registry.json`（本计划零新增，只核对）、`godot/tools/t3_numbers.json`（`file_allow` 追加）。

## 1. 关键契约决定（架构师拍板，写在票前）
### 1.1 区块数据布局——裁决：**直接 16³ 惰性区段 × 24（y −64..319），不做 0..47 单段**
- 不先做 0..47 的理由：海平面 63 根本放不进 0..47；M1 煤矿、M3 洞穴都压在负 y；"先单段后迁移"是一次性弃件。24 个区段的惰性数组成本可忽略，且与 SP-1 基准的 16³ 口径一致，W1-01 的结果直接复用。
- 区段 `internal/section.gd`（`extends RefCounted`）：`pal: Array[McBlockState]`（调色板，索引 0 恒 AIR，≤ 255；溢出 → `push_error` 一次 + 该格写 AIR，M3 再评估 wide 模式）· `ids: PackedByteArray(4096)`（`i = x + 16 * (z + 16 * y)`，与 bench_meshing.gd 同式）· `sky / block_light: PackedByteArray(4096)`（0–15）· `dirty_mesh: bool`。全空气区段 = `null`。
- 列 `internal/chunk_column.gd`（`extends RefCounted`）：`cx, cz: int` · `sections: Array`（24，null 惰性）· `state: int` · `modified: bool`（被非 generation 的 edit 写过 → 存档要写盘）· `heightmap: PackedInt32Array(256)`（每列最高非空格 y+1，供天光直灌 / 出生点）。
- 读路径 O(1)：`get_block(pos)` → `chunk_of` → `Dictionary[Vector2i → ChunkColumn]` → 区段 null → AIR → `pal[ids[i]]`；未加载 = AIR（要区分先问 `is_loaded`）。
- **状态机**：`UNLOADED → LOADING(在队) → GENERATED(生成器全部 stage 跑完，数据可读) → LIT(天光直灌) → MESHED(非空区段 ArrayMesh + 碰撞形状已挂树) → READY(发 chunk_ready)`。**网格化前置 = 本列 GENERATED 且 4 水平邻列 GENERATED**（边界剔除正确、边界树冠不截断）。LIT 在 W1 是占位：高度图以上 15 / 其余 0、方块光恒 0，接口留给 W5–6 的 M1-04 替换。
- **卸载滞回**：加载半径 R（`mc/world/view_radius_chunks`：Web 6 / 桌面 10，P-12）、数据环 R+1（只生成不网格）、卸载距离 R+2（切比雪夫距离，防边界抖动）；卸载前 `modified` 列经 W1-07 编码器落盘；每帧卸载 ≤ 4 列。
- 渲染节点：`McWorld → _chunk_root(Node3D) → 每列 Node3D(位于 cx*16, 0, cz*16) → 每非空区段 MeshInstance3D(位于 (0, sy*16−64, 0)) + StaticBody3D/CollisionShape3D`；顶点用区段局部坐标 0..16（M1-01"渲染用区块局部坐标"）。碰撞 = 区段 solid 面的 `ConcavePolygonShape3D`（`ArrayMesh.create_trimesh_shape()`，层 `LAYER_BLOCK`）。

### 1.2 坐标换算——`internal/world_topology.gd`（静态函数、无 class_name、唯一换算点；公开只经 `Mc.world.chunk_of`）
| 函数 | 公式 | 用例 |
|---|---|---|
| `chunk_of(p: Vector3i) -> Vector2i` | `(p.x >> 4, p.z >> 4)` | (−1,·,−17) → (−1,−2) |
| `in_chunk(p) -> Vector3i` | `(p.x & 15, p.y, p.z & 15)` | (−1,·,−17) → (15,·,15) |
| `chunk_origin(c) -> Vector3i` | `(c.x << 4, 0, c.y << 4)` | (−1,−2) → (−16,0,−32) |
| `section_of(y) / in_section(y)` | `(y + 64) >> 4` / `(y + 64) & 15` | −64→0/0 · −1→3/15 · 319→23/15 |
| `in_world(y) -> bool` | `-64 <= y < 320`（越界：读 = AIR，写 = false） | 320 / −65 → false |
| `floor_pos(v: Vector3) -> Vector3i` | `(floor(v.x), floor(v.y), floor(v.z))`——禁 `int()` 截断 | (−0.2,·,·) → −1 |
| `cell_center(p) -> Vector3` | `p + (0.5, 0.5, 0.5)` | 掉落物出生点 |

### 1.3 脏标记与重建队列
- 列级位：`DIRTY_LIGHT = 1 · DIRTY_MESH = 2 · DIRTY_COLLISION = 4`；区段级 `dirty_mesh`（只重建被改区段；改格在区段/列边界 → 邻区段、邻列同高区段一并标脏，否则接缝面错）。
- `edit` 结算（下一 tick，API §3.1）：写格 → 标脏 → 推 `(cx, cz, sy)` 进调度器 `LANE_EDIT`（key 去重）。邻列新到 GENERATED → 其 4 个已 MESHED 邻列标 `DIRTY_MESH`（唯一的后向依赖）。
- 每 tick 结算顺序：计划刻 → 邻居更新队列 → edit 结算（写格 + 事件）→ 标脏；重建在后续帧的调度器里做 ⇒ "edit → 网格更新 ≤ 1 帧"（API §7）。

### 1.4 帧调度器——`internal/frame_scheduler.gd`（`extends Node`，无 class_name）
- 接口：`push(lane: int, key: String, job: Callable)`（`LANE_EDIT = 0` 前插优先 / `LANE_STREAM = 1` 后追加；同 key 在队则忽略）· `cancel(key)` · `stats: Dictionary{last_usec, max_usec, frames, jobs_done, over_budget_frames, per_frame: PackedInt32Array}` · `set_budget_usec(u)`。
- 每帧 `_process`：先排空 LANE_EDIT 再 LANE_STREAM；每个 job **开始前**检查剩余预算（开始后不打断，故 job 粒度 = 1 区段网格 / 1 列生成 / 1 列光照 / ≤ 4 列卸载）；帧末写 stats（W2-06 基准只读它）。流式队列排序键 = 切比雪夫距离（近者先），每 tick 跨区块才重算集合。
- 预算两档（ProjectSettings，A-02-补）：`mc/world/frame_budget_usec = 4000`（走动：② 每帧分片 ≤ 4 ms）· `mc/world/loading_budget_usec = 12000`（loading 页期间：① 进场）· `mc/world/view_radius_chunks`（缺省按 `OS.has_feature("web")` = 6 / 否则 10）· `mc/world/unload_hysteresis = 2`。
- 墙钟：`Time.get_ticks_usec` 只许出现在 `frame_scheduler.gd`（预算）与 `mc_save.gd`（F1b 等待）；玩法计时一律 `Mc.clock`。

### 1.5 McClock
- `_physics_process` 计数：每 3 个物理帧 = 1 tick（`tick_count += 1`、`emit tick(n)`）；`max_physics_steps_per_frame = 8` ⇒ 掉帧慢放不跳 tick。`pause` 停 tick、计划刻冻结（`process_mode = PAUSABLE`）。
- `schedule(delay, cb) -> int`（`delay ≤ 0` 视为 1，到期 tick 内按入队序执行）· `cancel(id)`；W1-07 只持久化 `tick_count`（计划刻持久化随 W5 熔炉票）。
- 昼夜**数据驱动**：`rule("day_ticks", 0)`（0 = 无循环，`time_of_day = tick_count`）· `rule("daylight_curve", [])`（`[[tick, factor], …]` 线性插值，空 = 1.0）· `rule("day_phases", {})`（`{sunset_start, night_start, sunrise_start}`，空 = 恒 day）——引擎零昼夜字面量，V#49/#50 的值由 VanillaPack 规则表填。`set_time_of_day(t)` 只前进。

### 1.6 DDA 射线契约——`internal/volume_dda.gd`（纯函数、Amanatides–Woo、可脱离 SceneTree 单测）
- `traverse(blocks: Callable, from: Vector3, dir: Vector3, max_dist: float, hit_fluids: bool) -> Dictionary`；`blocks(pos: Vector3i) -> McBlockState` 回调（`Mc.world.raycast` 传 `get_block`，未加载 = 空气）。`dir` 零向量 / `max_dist ≤ 0` → `hit_kind = none`。
- 起点 = `floor_pos(from)`；`tDelta = 1/|dir|`、`tMax` 按轴；逐格：空气跳；流体仅 `hit_fluids` 命中（W1 顶面 = 满格）；`hitbox == none` 的非流体（火把/花 cross）**W2 按满块处理**（M2 改形状精确，记偏差）；命中 → `position = from + dir × t_enter`、`normal = −最后步进轴`、`block_pos`、`hit_kind = block|fluid`；起点格即命中 → `position = from`、`normal = ZERO`。步数上限 `ceili(max_dist) × 4 + 4`（4.5 → 22 ≪ API 的 64）；命中点距起点 > `max_dist` → none（球）。
- 实体射线 `Mc.entities.raycast(from, dir, max_dist, layers)`：`PhysicsDirectSpaceState3D.intersect_ray`（exclude 玩家）；命中区块 `StaticBody3D` → `block_pos = floor_pos(position − normal × 0.5)`、`hit_kind = block`；命中实体 → `entity`、`hit_kind = entity`。`McPlayer.look_target()`：方块 4.5（球）+ 实体 3.0（圆柱：水平距 ≤ 3.0 才接受）取 `position` 距眼近者；皆空 = none。

### 1.7 物理适配（`McPlayer extends CharacterBody3D`；序列在 `internal/player_motor.gd` 纯函数化）
- 参数显式赋值（facts：默认值与文档不符）：`motion_mode = GROUNDED` · `up_direction = UP` · `floor_snap_length = 0.1` · `max_slides = 6` · `slide_on_ceiling = false` · `floor_block_on_wall = true` · `safe_margin = 0.001`；形状 = `CapsuleShape3D`（半径 = 宽/2，高 = 站 1.8 / 潜 1.5——经 `rule("player_hitbox_stand"/"_sneak")`），胶囊中心在脚上方 height/2；`collision_layer = LAYER_PLAYER`、`mask = LAYER_BLOCK | LAYER_ENTITY`。
- **tick 序列**（每 tick 一次；随后 3 个物理帧 `velocity = v_tick × 20` 不插值，S-05）：① 跳：在地面 + 按跳 + 冷却 `rule("jump_cooldown_ticks")` 满 → `vy = rule("jump_velocity")`；② 运动（3 帧 `move_and_slide`）；③ 阻力：`vy = (vy − rule("gravity")) × rule("vertical_drag")`；`vh = (vh + accel) × drag`，`accel = rule(地面 ? ground_accel : air_accel) × (疾跑 ? sprint_mult : 1) × (潜行 ? sneak_mult : 1)`，`drag = rule(地面 ? ground_drag : air_drag)`。VanillaPack 填 0.098/0.546/0.02/0.91 ⇒ 4.317 / 5.612 / 1.295 格/s 自动成立（§9.1 ±1% 可验）。
- **步高三段 `test_move`**（按物理帧）：`move_and_slide` 后 `get_last_slide_collision()` 法线 `n.y < 0.5`、在地面、水平输入朝墙 → (a) 上抬 `step = rule("step_height")` 探测无碰撞；(b) 上抬后前移 `v × dt` 无碰撞；(c) 下移 `step + 0.001` 有碰撞且抬升 ≤ step → 接受：`global_position.y += 抬升`，补一次水平 `move_and_slide`。任一失败不上。**不靠 `is_on_wall()`**（帧末失真，facts）。
- **潜行边缘**（按物理帧，逐轴）：潜行且在地面 → 对 x、z 各试 `test_move(from.translated(d·axis), DOWN × step)`；无碰撞 = 前方无支撑 → 钳到所在方块边缘（`edge − (pos ± half) − 0.001`）再试；仍无支撑 → 该轴位移 0。
- 碰撞箱切换：`pose` setter，sneak→stand 前以站姿形状 `test_move`，卡头拒绝；swim/crawl W2 `push_warning` 忽略（M1-06）。眼高 `rule("eye_height_stand/_sneak/_swim")` → 相机局部 (0, eye, 0)。
- **坠落裁决**：`fall_distance += max(0, −dy_tick)`（实际位移，逐 tick）；落地 tick `damage(ceil(fall_distance − rule("fall_safe_distance")), {kind: "fall"})` 并归零。实现 1.21.5+ 干净公式（精确距离）：21.5 格剩 1 HP、22.5 与 23.5 格致死——§9.1 的"23 格剩 1 HP"是 1.21.4 MC-130639 末刻位移 bug 的产物，**不复刻**，A6 手玩口径按此标注。
- 零包缺省全部来自 `internal/rule_defaults.gd` 一张表（取 global_allow 内的数：gravity 0.5 · jump 0 · step 0.5 · reach 0 …，非原版数）；原版值由 VanillaPack 规则表供（§1.10）。挖掘/放置/丢弃输入由 `Mc.input`（`attack/use/drop` 动作）驱动，公开面不加方法。

### 1.8 存档——`Mc.save.save(slot) -> Signal`
- Signal 形态：`internal/one_shot.gd`（`extends RefCounted`，`signal done(ok)`）；`save()` 新建 OneShot、启动协程 `_do_save`（不 await）、返回 `shot.done` ⇒ 调用方 `await Mc.save.save(1)`。`start_world` / `ready_at` 同形。
- 布局：`user://mc/slot<N>/meta.json` + `c_<cx>_<cz>.json`（**只存 `modified` 列**，未改动的由 seed 确定性重生成——R-09 因此是硬前提）。列文件 `{"cx","cz","sections":{"<sy>":{"pal":[[def_id,{props}],…],"ids":"<base64>"}}}`（`Marshalls.raw_to_base64`）。
- meta 版本字段：`{"format": 1, "api": "0.1", "seed", "tick_count", "spawn_point", "player": {…}|null, "entities": [{"id","pos","data"}], "fragments": {"<id>": {"version": int, "data": {…}}}}`；`format ≠ 1` → `load` 返回 false 并记录（迁移链后续票）。
- `save()`：写脏列 + meta → 桌面立即 `done(true)`；Web `JavaScriptBridge.force_fs_sync()` 后墙钟等 ≥ 1 s 再 `done`（F1b）。自动存档 `rule("autosave_interval_ticks", 0)`（0 = 关）+ 列卸载时 + `end_world(true)`。`register_fragment` W1 最小实现（on_save → meta.fragments；on_load(data, from_version)）。

### 1.9 事件与钩子（W1-04 落 `McEvents` / `McHooks` 服务）
- `McEvents.on/once/off/off_all/emit`：handler 抛错记录并继续；同名递归深度 > 4 丢弃（T6）；handler 内 `edit` 延后到下一 tick。W1–W2 用到：`block_edited block_broken item_picked_up item_damaged item_broke entity_spawned entity_died save_loaded save_saved tick phase_changed`。
- `McHooks.set/reset/get` 唯一赢家；`rule(name, default)` 是数值唯一通道。W2 使用点：`can_edit`（edit 入口）· `break_ticks`（每 tick 重算 total；< 0 不可破、0 瞬破；`progress += 1/max(1, total)`）· `block_drops`（破坏结算 → 掉落物）· `xp_reward`（→ 经验球）· `damage_amount`（坠落入口）· `exhaustion`（疾跑/跳/挖累加）。handler 纯且快、不 edit。
- **引擎内置 def**（结构，零包即有）：`mc:item`（kind item，physics character，hitbox 零包缺省 0.5，原版 0.25 由 `rule("item_hitbox")` 在 spawn 时覆盖）· `mc:xp_orb`（kind xp_orb，同法）。引擎破坏结算只 spawn 这两个 id；VanillaPack 不注册同名。

### 1.10 W1–W2 rule 键表（键名固定；引擎只传零包缺省，VanillaPack `rules/rules.json` 供原版值）
| 域 | 键 → VanillaPack 值 |
|---|---|
| 物理 | gravity 0.08 · vertical_drag 0.98 · jump_velocity 0.42 · jump_cooldown_ticks 10 · ground_accel 0.098 · ground_drag 0.546 · air_accel 0.02 · air_drag 0.91 · sprint_mult 1.3 · sneak_mult 0.3 · step_height 0.6 · reach_block 4.5 · reach_entity 3.0 · fall_safe_distance 3.0 · player_hitbox_stand (0.6, 1.8) · player_hitbox_sneak (0.6, 1.5) · eye_height_stand 1.62 · eye_height_sneak 1.27 · eye_height_swim 0.4 |
| 时钟/挖掘 | day_ticks 24000 · daylight_curve [[0,1],[12040,1],[13670,4/15],[22331,4/15],[23961,1]] · day_phases {12000, 13000, 23000} · block_break_cooldown_ticks 6 · crack_stages 10 |
| 掉落物 | pickup_delay_ticks 10 · pickup_delay_thrown_ticks 40 · item_merge_dist 0.75 · item_despawn_ticks 6000 · item_pickup_range 1.0 · item_hitbox 0.25 · xp_orb_hitbox 0.25 · item_gravity 0.04 · item_drag 0.98 · item_ground_friction 0.91 · item_throw_speed 0.3 · xp_level_curve […7,9,13,…] |
| 存档 | autosave_interval_ticks 6000 |

### 1.11 内容归属（引擎 vs 包）与生成期快速路径
- 引擎：区块/区段/网格/调度/流式/存档/射线/物理序列/挖掘进度机制/放置校验链/邻居更新队列/实体 kind 行为/事件/钩子/`McGenerator` 基类与调度。
- VanillaPack（`res://packs/vanilla/`，W2-01 建包，T2 同受禁令）：`gen/`（地形/表土/水/基岩/煤/橡树 `extends McGenerator`，只经 `Mc.world.fill/edit` 写）· `blocks/ items/` **打包表 = `.json` 以 `JSON` 资源加载**（`McPacks._register_data` 识别 Array[Dictionary] 逐条构造 def，S-17）· `rules/rules.json` · `loot/blocks.json`（精简掉落表）· `vanilla_pack.gd`（`_setup` 注册 rule；W2-04 加 break_ticks/block_drops/can_edit）。
- 生成期快速路径：管线调用 `apply` 前 `world._generating = chunk_pos`；对该列的 `fill / edit(cause = generation)` 直接写区段（`fill` 同状态一次调色板查找、无钩子/事件/邻居队列）；写邻列 → `edit` 返回 false / `fill` 不计数并记录一次。`chunk_ready` 是生成期唯一通知。
- 跨界契约实现：地形高度 = 纯函数 `height_at(seed, wx, wz)`（`FastNoiseLite` 世界坐标，不按区块偏移）；橡树/煤矿位置 = `rng.seed = hash([seed, cx, cz, rule_id])` 的纯函数；decorate 对本列 ±1 邻域逐个算特征、只写落在本列的格 ⇒ 顺序无关、边界树冠完整、同 seed 逐字节相同。

### 1.12 loading 页 + 进场计时（临时组件，归 M1-17 之前的过渡）
- `godot/app/loading.{tscn,gd}`：`Control`（纯色底 + "加载中…" Label + 进度条），只用公开 API：`start_world` 启动后订阅 `Mc.world.chunk_ready`，按半径 6（13×13 = 169）计数到齐 → 隐藏、放行玩家输入；显示墙钟秒数（表现层允许）。进场时长 = `t_169_ready − t_loading_shown`，写 `user://bench/entry.json`。
- 引擎侧唯一配合：`start_world` 未完成前调度器用 `loading_budget_usec`，完成即切回走动档；**不加公开成员**。

## 2. 网格化优化票（W1-01）与 JS 桥原型票（W1-02）的精确判据（A-02-补：**180 区块/s 作废**，改体验指标）
### 2.1 iPad 代理推算（三票同一口径，写进 `.scratch/mc-engine/bench-sp1.md`）
- 系数 `C` = iPad Safari wasm 相对桌面 headless 的保守系数，取 **5**（区间 4–8）；每次 5 与 8 各报一次。
- 每列世界工作 `ms_col = gen_ms + light_ms + N_sec × mesh_ms + coll_ms`；`N_sec` = 有面区段数，推算取 2（W2-06 用实测替换）。
- ① 进场：loading 期可用世界工作 = 10 s × 12 ms × 60 fps = **7200 ms**；需求 = 225 × gen + 169 × (light + N_sec × mesh + coll)（数据环 R+1 只生成）。过 ⇔ 需求 × C ≤ 7200 ⇒ **桌面每列 ≤ 8.4 ms（C=5）/ 5.3 ms（C=8）**。W2-06 的实口径：`entry_s_ipad = max(entry_work_ms × C / 1000, entry_frames / 60)`（工作量与 60 fps 帧数取大）。
- ② 走动：每帧 ≤ 4 ms 由调度器保证（断言 `stats`）；"脚下圈" = 玩家所在列 + 8 邻：走动时按半径 6 早已就绪（断言 `is_loaded` 全真），传送/重生场景要求从 `stream_around(new_pos)` 起 9 列 READY ≤ 0.2 s ⇒ 9 × ms_col × C ≤ 200 ⇒ 桌面每列 ≤ 4.4 ms（C=5）。
- 三值结论：`LIKELY_OK`（C=8 下①②均过）· `AT_RISK`（C=5 过、C=8 不过）· `NOT_OK`（C=5 仍不过 → 触发 §4 的 JS 桥 / GDExtension 裁决，附 W1-02 数字）。基准区段偏密（756 面/区段，真实 300–600），推算偏保守。

### 2.2 W1-01 判据
1. `bench_meshing.gd` 加 `--impl=reference|engine|both`（默认 both）：同进程、同体素/光照输入，先参考后引擎；末行 JSON 追加 `reference_per_s, engine_per_s, ratio, engine_light_ms, engine_mesh_ms, engine_upload_ms, verts_equal`；**退出码 ratio ≥ 2.0 → 0，否则 1**（目标 ≥ 3.0 只记录）；`sections_per_s` = engine 值，仅作回归监控。
2. 确定性：同 seed 两次，引擎输出的 5 个 `PackedArray` SHA-256 逐字节相同；且与参考实现**逐顶点相等**（不做贪婪合并——M1-03"按需"，W1 只优化常量因子）。
3. 契约测试 `tests/unit/test_chunk_mesher_contract.gd` + `public/VERTEX_CONTRACT.md`：每三角形 `(v1−v0).cross(v2−v0).dot(normal) < 0`（Godot 正面 = 顺时针；W2-06 Web 目视复核，若背面被剔除则索引 1↔2 并改契约）；COLOR.r 方块光 / .g 几何天光 / .b AO / .a tint 标记；UV = 图集像素坐标含 ½ 像素内缩；索引 0,1,2 / 0,2,3。
4. 票内优化手段：18³ 填充体素（边界 = 邻区段实心性，免边界判断与函数调用）、面表平铺 `PackedInt32Array`、预分配 `resize` + 下标写、区段级调色板派生表（opaque / solid / fluid / 图集格，每 def 缓存一次）、内层零堆对象、`print` 只在末行。
5. 代理推算按 §2.1 写入 bench-sp1.md 新段，给 `entry_s_ipad`、`foot_circle_ms_ipad` 与三值结论；一个区段网格 ≤ 8 ms 桌面（API §7，超则拆两帧）。

### 2.3 W1-02 判据（只出数字，不下结论）
1. `godot/app/js_proto.{tscn,gd}` + `tools/js_bridge_proto.gd`（`-s`）+ `app/main.gd` 的 `?scene=proto` 开关（**不改导出预设**，复用 W0-07 的 Web 导出）；桌面 headless 运行 → 打印 `JS_BRIDGE_UNAVAILABLE` 且 exit 0；Chrome 打开 → 页面显示表格并 `console.log` 单行 JSON。
2. 三个数字（同一热循环：对 16³ 区段算 6 邻面剔除掩码 + 顶点数；180 区段均值、预热 10）：`gd_desktop_ms` · `gd_web_ms`（Chrome 内同一 GDScript 循环）· `js_web_ms`（`Marshalls.raw_to_base64` → `JavaScriptBridge.eval`：`atob` → `Uint8Array` → 循环 → `btoa` → `base64_to_raw` 全链路，分段 `encode_ms / eval_ms / decode_ms`）；`create_callback` 往返时延可选；`faces_check` = JS 与 GDScript 结果逐字节相同。
3. 代理推算：以 (b)/(c) 替换 §2.1 的 `mesh_ms`，给 `entry_s_ipad(gd_web)` / `entry_s_ipad(js_bridge)`，与 W1-01 的 `entry_s_ipad(gd_desktop)` 并列；结论栏只写"数字已备，裁决见架构师"。结果写 `.scratch/mc-engine/js-bridge-proto.md`（两次运行、Chrome 版本、CPU）。

### 2.4 W2-06 判据变更要点（A-02-补：判据 = 体验指标 ①②；**两口径**，吞吐只作监控）
- **桌面口径**（headless `tools/bench_stream.gd`）：真实管线加载 169 列（+ 数据环）→ 每帧世界工作 µs 序列 `stats.per_frame` 与 `entry_work_ms / entry_frames`；断言 loading 档每帧 ≤ 12000 µs + 单 job、走动档每帧 ≤ 4000 µs + 单 job（warm-up 后）、代理 `entry_work_ms × 5 ≤ 10000`、脚下圈 `× 5 ≤ 200`；桥在桌面为 noop（`bridge_enabled: false`）。
- **Web 口径**（Chrome `app/bench_web.tscn`）：W2-07 桥**开 / 关各两次**；开桥判 A-02-补 ① 进场墙钟（loading 页 → 169 列 `chunk_ready` 到齐）≤ 10 s、② 走动每帧分片 ≤ 4 ms（`per_frame ≤ 4000 + 单 job`，`walk_over_budget == 0`）且脚下圈 9 列 READY 墙钟 ≤ 0.2 s，外加 `parity_ok && fallbacks 全 0`；关桥只记基线。写 `user://bench/web.json` 并 `console.log`；贴 `.scratch/mc-engine/web-budget.md`（桌面代理 ×5 / Chrome 开 / Chrome 关三列对照）。iPad Safari 实机 = 末周（P-09）。

### 2.5 W2-07 判据（A-02-终局 / A-02-终局-补：Web 批量桥；两路逐字节差分锁为不变量）
- **生成分工裁决 B**：噪声高度图与 rng 决策（基岩位图 / 煤团游走 / 树参数）由 Godot 原生一次性产出（≈ 1 200 次调用 / 区块，预估 1–3 ms Web），JS 只做每体素循环（按列填充 + RLE、18³ 面扫描）；**桥上只过整数**（区段 id / 面记录 u32 / 高度 / 决策包），UV / 光 / AO / tint 浮点格式化全部留在 GDScript `chunk_mesher.emit()` 单处 ⇒ 逐字节全等由构造保证；"JS 复刻 FastNoiseLite / PCG32"的 A 路线不采纳（float32 分形 + 播种逐字节复刻风险高、收益小）。
- 协议：一批 = 一次 `eval`（同步，一个调度器 job）；入参 latin1 字串（`get_string_from_latin1` → `charCodeAt`），出参 base64（`btoa` → `Marshalls.base64_to_raw` → `to_int32_array`）；面记录 u32 = `x | y<<4 | z<<8 | f<<12 | ao0..3<<15,17,19,21 | decor<<23`；生成出参 = 每区段 `pal`（首用序）+ RLE ids；角色→方块序数由 Godot 传入（JS 不写死 id）。
- **N 自适应**：`N = clamp(0.9 × remaining_usec / c_ema, 1, 64)`（c_ema = 每区段含摊销 EMA，初值 800 µs）→ loading 档预期 12–16、走动档 4–5；一批 = 一个 job，预算断言由构造成立。
- 锁：① 桌面 `npm test` Node 用例对 fixture 逐字节（scan 16 区段 + gen 9 区块；fixture 带参考文件 SHA，`chunk_mesher.gd` / `gen/*.gd` 变更未重生成即红）；② Web 自检（合成 16 区段 + 出生列双路）+ 每 256 批抽 1 复比；③ 不符 → 丢弃该批、该路永久回落 GDScript + `push_warning` + `fallbacks` 计数；单批 > 2× 预算连续 3 批 = 超时等价回落。桌面 `_bridge == null`、公开面零新增（M 177/180 不动）。

## 3. 工单清单
> 票文件 `docs/mc-base/tickets/W1-0N-*.md` / `W2-0N-*.md`（五节固定：目标 / 契约 / 验收 / 不要做 / 提示）。命令缩写：`GUT(f)` = `%GODOT% --headless --path godot -s res://addons/gut/gut_cmdln.gd -gtest=<f> -gexit`；`BENCH(s, a)` = `%GODOT% --headless --path godot -s res://tools/<s> -- <a>`；`%GODOT%` = `E:\godot\4.7.2-stable\Godot_v4.7.2-stable_win64_console.exe`；全量门禁 = `npm test`。**公开 API 新增一律 0**（登记表 M 177/180 · N 28/32 · D 53/56 保持；本列只写"核对"）。

| 票 | 名称 | 依赖 | 契约要点（文件 / 类 / 方法 / 设置） | 验收（命令 → 期望） | 预估 | API |
|---|---|---|---|---|---|---|
| [W1-01](tickets/W1-01-mesher-optimize-vertex-contract.md) | 网格器优化重测 + 顶点契约 | — | `internal/chunk_mesher.gd`（`static build(vox, pal_opaque, pal_solid, pal_tint, pal_cell, sky, block, border: Array[6 张边界面实心性]) -> {solid: Array, decor: Array, faces: int}`；18³ 填充、平铺面表、预分配）；`bench_meshing.gd --impl=both`；`public/VERTEX_CONTRACT.md`；`internal/chunk_material.{gdshader,tres}` + 占位图集（uniform `atlas` / `sky_factor`）；`McWorld.block_material` | §2.2 全部：`BENCH(bench_meshing.gd, --impl=both --sections=180 --seed=1)` exit 0、ratio ≥ 2.0；两次 SHA-256 相同；`GUT(tests/unit/test_chunk_mesher_contract.gd)` 绿 | 1.5 d | 核对 |
| [W1-02](tickets/W1-02-js-bridge-proto.md) | JS 桥原型 | — | `app/js_proto.{tscn,gd}`；`tools/js_bridge_proto.gd` + `tools/serve-web.mjs`；`app/main.gd` 加 `?scene=proto` 开关（**不改导出预设**）；`.scratch/mc-engine/js-bridge-proto.md` | §2.3：headless 打印 `JS_BRIDGE_UNAVAILABLE` exit 0；Chrome 两次 JSON 行（实机）；代理推算并列 | 1.0 d | 0 |
| [W1-03](tickets/W1-03-chunk-data-topology.md) | 区块数据 + WorldTopology | — | `internal/{world_topology,section,chunk_column}.gd`；`public/mc_world.gd`（17 成员**声明**；实装 get_block / edit（只写格 + 返回）/ fill / is_loaded / chunk_of / seed / spawn_point / block_material；其余 stub）；门面加 `world`；`t3_numbers.json` file_allow 登记 24/64/320/4096 | `GUT(tests/unit/test_world_topology.gd)` 负坐标 / 区段 / 越界全过；`GUT(test_section.gd)` 调色板 / 惰性 / 溢出；T1/T2/T3 绿 | 1.0 d | 核对 |
| [W1-04](tickets/W1-04-clock-scheduler-events-hooks.md) | McClock + 帧调度器 + 事件/钩子 | 03 | `public/{mc_clock,mc_events,mc_hooks}.gd`；`internal/{frame_scheduler,one_shot,rule_defaults}.gd`；门面按序插 events/hooks/clock；设置键 §1.4 | `GUT(test_clock.gd)`：1000 tick → 1000 次信号、schedule 计数一致、cancel、只前进、curve 插值；`GUT(test_frame_scheduler.gd)`：预算不破、超额只计一次、key 去重、lane 序；`GUT(test_events_hooks.gd)`：赢家序、递归 5 丢弃、抛错继续 | 1.0 d | 核对 |
| [W1-05](tickets/W1-05-terrain-plains.md) | 地形生成 M1（平原 + 橡树 + 煤 + 静水 + 基岩） | 03、04 | `public/mc_generator.gd`（3 成员）；`McWorld.register_generator` + `_gen_chunk(cx, cz)`（stage/priority 序、rng 派生、`_generating` 快速路径、邻列写拒绝）；`packs/vanilla/gen/{plains_noise,terrain_plains,water_plains,ore_coal,trees_oak}.gd`；`tools/terrain_stats.gd` | `GUT(test_terrain_plains.gd)`：同 seed 两次 SHA-256 相同；先生成 (1,0) 后 (0,0) 仍相同；边界树冠两列都在；基岩 / 水 / 表土断言；邻列写 false；`BENCH(terrain_stats.gd, --chunks=1024)` → P50 ∈ [64, 68]、P95 ≤ 75、树/区块 ∈ [0.2, 1.0] | 1.5 d | 核对 |
| [W1-06](tickets/W1-06-streaming-rebuild-queue.md) | 流式加载/卸载 + 脏重建队列 + start_world | 01、04、05 | `public/mc_game.gd`（6 成员）；`internal/{streamer,chunk_view,sky_light}.gd`；`McWorld.stream_around / ready_at / chunk_ready` 实装；出生点螺旋找陆地；R / R+1 / R+2；邻列 GENERATED → 邻列标脏；pause 停 tick | `GUT(test_streaming.gd)`：`start_world({seed: 1})` await 成功；沿 +x 走 32 区块（半径 4）每步 `await ready_at` → 当前列 + 4 邻 READY、中心非空气、接缝两侧与生成器纯函数一致；滞回 R+1 不卸 / R+3 卸；edit → 下一帧重建；pause 后 tick 停 | 1.5 d | 核对 |
| [W1-07](tickets/W1-07-save-signal.md) | 存档接口（save → Signal） | 06 | `public/mc_save.gd`（9 成员）；`internal/{chunk_codec,save_format}.gd`；只存 modified 列；meta 版本字段；fragment 最小 | `GUT(test_save.gd)`：编辑 3 格 → `await save(1)` ok → `end_world` → `has/list` → `load(1)` 3 格相等、其余 = 重生成；`format` 改坏 → false；`user://mc/slot1/` 文件数 = 修改列数 + 1；T5 绿 | 1.0 d | 核对 |
| [W2-01](tickets/W2-01-block-registry-vanilla-pack.md) | 方块/物品注册表数据化 + vanilla 包 + 规则表 | 04 | `tools/bake-vanilla-blocks.mjs`（raw/minecraft-data + raw/tags → `packs/vanilla/{blocks,items}/*.json` 打包表 + `rules/rules.json` + `manifest.json`）；`McPacks._register_data` 支持 `JSON` 资源（Array[Dictionary] → def）；`vanilla_pack.gd`（`_setup` 注册 rule）；`tools/vanilla_tool_table.json`（V#29 / V#1 补数） | `node godot/tools/bake-vanilla-blocks.mjs --verify` exit 0；`GUT(test_vanilla_pack.gd)`：加载 → ≥ 40 方块 / ≥ 16 物品；硬度泥土 0.5 / 石 1.5 / 黑曜石 50 / 基岩 −1 / 火把 0；replaceable 含水不含花；`rule("gravity", 0) == 0.08`；T2/T3/T4-结构 绿 | 1.5 d | 核对 |
| [W2-02](tickets/W2-02-dda-raycast.md) | DDA 方块射线 + 实体射线 + 取近 | 03 | `public/{mc_ray_hit(W1-03 已建),mc_entities,mc_entity,mc_entity_def,mc_inventory}.gd`（按登记表成员数声明；McEntity 最小：字段 + damage/heal/despawn/knockback/teleport/launch，其余 stub；内置 def `mc:item` / `mc:xp_orb`）；`internal/{volume_dda,ray_merge}.gd`；`LAYER_*` + 层分配；`McWorld.raycast` 实装 | `GUT(test_volume_dda.gd)`：轴向命中格/法线、斜向 4.5 格 ≤ 22 步、未命中 none、负坐标、起点在固体内 normal = ZERO、流体开关；`GUT(test_entities_raycast.gd)`：StaticBody → block_pos、胶囊 → entity、McInventory add/remove；`GUT(test_ray_merge.gd)` 取近者 4.4/4.6、2.9/3.1 | 1.0 d | 核对 |
| [W2-03](tickets/W2-03-player-physics.md) | 玩家物理 | 02、06 | `public/{mc_player,mc_input}.gd`（McPlayer 23 成员声明；物理 + damage/heal/knockback/teleport/eye_pos/pose/look_target 实装；attack/feed/add_xp/xp 最小）；`internal/player_motor.gd`（纯序列 `step(v, input, rules) -> v`）；胶囊 / 层 / 显式参数；步高三段；潜行边缘；坠落；`start_world` 生成玩家 | `GUT(test_player_physics.gd)`（测试造地面/台阶/坑，`Input.action_press(&"mc_forward")` 驱动）：步速 4.317 ±1%；跳高 1.25 ±1%；0.5/0.6 上、0.7 不上；潜行不出缘；坠落 3 → 0、4 → 1、21.5 → 剩 1 HP、22.5 → 死；1.6 高缝隙拒绝起身 | 2.0 d | 核对 |
| [W2-04](tickets/W2-04-mine-place-updates.md) | 挖掘 / 放置 / 邻居更新 / 附着掉落 | W2-03、W2-01、W2-02、W2-05 | `internal/{mining_controller,block_updates,crack_overlay}.gd`；`Mc.world.edit` 完整结算（can_edit → 写 → 脏 → PP 队列 → 事件）；`use` 放置校验链；`vanilla_pack.gd` 加 break_ticks / block_drops / xp_reward / can_edit；`packs/vanilla/loot/blocks.json`（≈15 方块，文件头注明 jar 来源） | `GUT(test_mining.gd)`：徒手泥土 15 / 钻镐石头 6 / 钻镐黑曜石 188 / 火把 0 刻 / `speed ≥ 30×hardness` 瞬破 / 换目标清零 / 裂纹 0→9 / 冷却 6；`GUT(test_place.gd)`：触距外、不可替换、与玩家重叠、无支撑各 false，成功 → 事件 + PP；`GUT(test_block_updates.gd)`：拆支撑 → 1 tick 后掉落物；树叶 10⁴ 分布 ±2%、砂砾燧石 10%；T6 绿 | 1.5 d | 核对 |
| [W2-05](tickets/W2-05-item-xp-entities.md) | 掉落物与经验球 + 拾取入包 | 02、W2-01（持久化接 W1-07） | `McPlayer.inventory`（36 格，W2-02 的 McInventory）；`McEntity` kind item / xp_orb 行为（重力 / 阻力 / 地面摩擦经 rule、拾取延迟、合并、消失、拾取 → `inventory.add`、`drop` 动作）；xp_orb → `add_xp`；实体持久化进 meta（`_save_list`）；占位 visual | `GUT(test_item_entity.gd)`：第 10 tick 可拾（9 不可）、丢弃第 40；0.75 合并 / 0.76 不合；6000 消失（卸载暂停）；满包留原地；`GUT(test_xp_orb.gd)`：拾取 → 点数 + 升级；存档 round-trip 含实体 | 1.5 d | 核对 |
| [W2-06](tickets/W2-06-web-budget-bench.md) | Web 导出 + 帧预算基准（169 区块进场计时 + 帧分片序列 + ≤ 4 ms 断言 + 脚下圈就绪计时）+ loading 页 | 全部 + W2-07 | `tools/bench_stream.gd`（+`bridge_enabled`）；`app/bench_web.{tscn,gd}`（`?bridge=on|off` 各两次、`bridge_*` 白盒、页面内 `pass`）；`app/loading.{tscn,gd}`（§1.12）；`export-web.ps1` 保留 BOM；`.scratch/mc-engine/web-budget.md` | §2.4：`BENCH(bench_stream.gd, --radius=6)` exit 0（桌面代理：每帧 ≤ 预算档、entry × 5 ≤ 10000、脚下圈 × 5 ≤ 200）；`pwsh godot/tools/export-web.ps1` exit 0；Web 开桥两次 `pass == true`（A-02-补 ①② 实测墙钟）、关桥两次基线落档 | 1.0 d | 核对 |
| [W2-07](tickets/W2-07-js-batch-adapter.md) | Web JS 批量桥适配器（生成 + 网格化；**先于 W2-06**） | W1-01、04、05、06 | `internal/mesh_gen_bridge.gd`（`JS_SRC` 原始字串；latin1 进 / base64 出；自适应 N ≤ 64；自检 + 抽检 + 回落计数；stats 白盒）；`chunk_mesher.gd` 拆 `scan`（纯整数，JS 同构）/ `emit`（浮点，GDScript 单处），`build` 字节不变；`streamer.gd` gen/mesh 拆 request/commit；`frame_scheduler.gd` 加 `remaining_usec()`；`mc_world.gd` 加 `_bridge`（`mc/world/bridge_mode` auto/on/off）；`app/bridge_check.{tscn,gd}` + `?scene=bridge` / `?bridge=`；`tools/bridge_fixture.gd` + fixture + `test/mc-engine/bridge-parity.test.js` | §2.5：`npm test` 绿（桌面 noop + Node 逐字节锁）；`GUT(tests/unit/test_mesh_gen_bridge.gd)` 绿；`BENCH(bridge_fixture.gd, --sections=16 --chunks=9)` 两次相同；Web `?scene=bridge` 两次 `parity_ok == true`、`fallbacks` 全 0、`entry_s` 落档 | 2.5 d | 核对 |
- 合计 ≈ 19.5 d；A 线（W1-01 → W1-03 → W1-04 → W1-05 → W1-06 → W2-03）≈ 8.5 d；B 线（W1-02 → W2-02 → W2-01 → W2-05 核心 → W1-07 → W2-04 → W2-07 → W2-06）≈ 12.5 d，其中 W2-04 要等 A 线 W2-03 收口，W2-07 要等 A 线 W1-06 收口（两者都不与 A 线写域冲突）；W2-06 的 Web 实机段允许滑到 W3 第 1 天（W3 起手 M1-08/09 不依赖它）。

## 4. 风险与 Spike 触发点
| # | 风险 | 触发信号（可观测） | 处置 |
|---|---|---|---|
| R1 | 优化后 ratio < 2，或代理推算 `NOT_OK` | W1-01 实测 | 架构师裁决（A-02）：Web 走 JS 桥（看 W1-02 数字）/ 桌面 GDExtension C++（新票）；接口不变；可视半径 6 → 4 兜底 |
| R2 | 进场 > 10 s 代理不过 / 生成→可见 > 6 帧 | W1-06 `stats`、W2-06 序列 | 只网格有面区段（已是）、loading 档 12 → 14 ms、半径 6 → 5；W2-06 实测后再定 |
| R3 | 步高 / 潜行在 `CharacterBody3D` 上抖动（`test_move` 边缘） | W2-03：0.6 上不去、潜行抖 | 备选：步高改"先上抬后移动"两段；胶囊半径留 0.01 缝；仍不过 → 玩家改 `BoxShape3D` + 自写 AABB 扫描 |
| R4 | 同 seed 不逐字节相同 | W1-05 SHA 不同 | 禁 Dictionary 迭代序写块；rng 固定 `hash([seed, cx, cz, id])`；噪声只 `get_noise_2d`（不用 `get_image_2d` 的批次边界） |
| R5 | T3 白名单外字面量冒红 | `npm test` T3 红 | 按 §5.5 一次性登记 `file_allow`；玩法数值零出现 |
| R6 | 两路并行改门面冲突 | `mc.gd` 合并冲突 | 加载序固定、按位置插入、lead 合并；每票只加自己的属性 |
| R7 | 关键路径 ≈ 10 d 无缓冲 | W2-03 滑 1 d | W2-06 Web 实机段滑到 W3 D1；W2-05 砍经验球吸引/分裂 |
| R8 | Godot 正面绕序判错（顺时针 vs 逆时针） | W2-06 目视全黑 / 透视 | 契约测试 `cross·n < 0` 先定；Web 目视不对则索引 1↔2 并改契约 |
| R9 | 生成期 `fill` 走公开入口被钩子/事件拖慢 | W1-05 gen_ms > 2 ms 桌面 | `_generating` 快速路径必须先于任何钩子；`fill` 一次调色板查找 |
- Spike 触发点：**SP-1 正式判定** = W2-06 页面在 iPad Safari 跑一次（末周，P-09）；**SP-4**（地形 ≤ 2 ms/区块 iPad）= W1-05 stats 的 `gen_ms × 5` 推算，超则噪声降为 2 倍频；**SP-5**（6 半径常驻 ≤ 300 MB）= W2-06 用 `Performance.get_monitor(MEM_STATIC)` 粗记一次。

## 5. 给 flash 实现者的统一纪律（W0 教训；每票"提示"只补本票特有事实）
1. **门面写法（A-01）**：新 service = `class_name McXxx extends Node`（一文件一类 `mc_xxx.gd`，五要素头）；门面 `mc.gd` 按 API §1 加载序 `Xxx.new()` + `name` + `add_child` + `_created.append` + getter-only 属性（`var x: McX:\n\tget:\n\t\treturn _x`）；服务间依赖只经 `Mc.xxx`，**禁 `get_node("/root/…")`**；不新增 autoload。
2. **typed GDScript 4.7**：热循环只用 `Packed*Array`；`&"ns:id"`；从 untyped 常量表取分量不能 `:=` 推断（W0-06 坑）；tab 缩进；注释中文；内部类**不给 `class_name`**（只 `preload`），`public/` 签名出现 `_Mc` / `internal/` = 泄漏。
3. **GUT**：`extends GutTest` + `func test_*` + `add_child_autofree` + `after_each` 回滚全局（`Mc.world` 卸世界、`Mc.hooks` 全 reset、`Input.action_release` 全部、删 `user://mc/slot*`、`Mc.packs.unload` 全部）；headless 三坑：新增 `class_name` 后先 `--import`；`-s` 脚本结尾必须 `quit()`（报错挂起要 kill）；判定只认退出码 + junit。夹具炸 ≠ 断言失败，实测记录要分清。
4. **T1 登记表同步**：本计划**零新增**公开成员；stub 也是成员（McPlayer 一次声明 23 个、不许多）；每票 `npm test` 看 T1 / T2 / T3 / module-header 四门禁；`api_registry.json` 不改。
5. **T3 字面量登记**（结构常量 → `godot/tools/t3_numbers.json` `file_allow["<res 路径>"]["<n>"] = "理由"`；玩法数值零出现，`known_gameplay` 命中即红）。本计划预批：`internal/world_topology.gd` `section.gd` `chunk_column.gd`：24 / 64 / 320 / 384 / 4096 / 256 / 255；`public/mc_clock.gd`：3；`public/mc_entities.gd`：16 / 32、`public/mc_inventory.gd`：36、`public/mc_player.gd`：0.1 / 0.001 / 20；`internal/save_format.gd`：1；`internal/rule_defaults.gd`：整表（理由"零包结构缺省，非原版数"）；预算 / 半径经 ProjectSettings 读入（无字面量）。
6. **不碰**：`addons/`（GUT / Wyvernbox 原样）、旧 `js/`、`package.json`、`docs/mc-base/*.md` 设计文档（偏差写票尾实测记录，架构师处置）；`packs/vanilla/raw/` 不入库；`export-web.ps1` **保留 BOM**（只用 read / edit 直改，禁 `| Out-File`）。
7. **范围**：只做票内契约，不提前实现 W3+ 成员（McPlayer 的 attack/feed/add_xp 只许"声明 + 最小实现"）；每票完成在票尾追加 / 更新 `## 实测记录` ≤ 15 行（命令、输出摘要、偏差、未决）。
8. **Windows 提交**：日志 write / edit 直写；提交消息避免 `~` `#` em-dash，多语句拆多个 `-m`；中文核对用 read 直读；Godot 路径参数用正斜杠。
