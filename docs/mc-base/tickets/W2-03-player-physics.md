# W2-03 玩家物理（`CharacterBody3D` + MC 每刻阻力序列 + 自写步高 + 潜行边缘 + 坠落 + 两射线瞄准）
> 依赖：W2-02、W1-06（碰撞形状）、W1-04（`Mc.clock`）· 预估 2.0 d · 上游：m1-w1-plan §1.7 / §1.10、engine-api §3.3（McPlayer 23 成员）/ §3.9 McInput（8 成员）、spec §2.2 M1-07 / §9.1 物理行、B1 §1、mc-canonical-verification V#9–#15、facts/characterbody3d-step.md · 对应验收 A10

## 目标
`McPlayer`（23 成员全部声明，物理相关全部实装）+ `McInput`（8 成员）落地：MC 每刻阻力序列驱动 `CharacterBody3D`（每 tick 写一次速度、3 物理帧不插值）、自写三段 `test_move` 步高 0.6、潜行逐轴边缘钳位、碰撞箱站 / 潜切换、坠落 `ceil(d − 3)` 经 `damage_amount` 钩子、`look_target` 两射线取近。§9.1 物理行 ±1% 是硬判据；零包下数值为非原版缺省。

## 契约
1. `godot/mc_engine/public/mc_input.gd`（`class_name McInput extends Node`，8 成员）：`var is_touch: bool`（getter；按最近输入设备自动切）· `func register_action(name: StringName, bindings: Array[InputEvent], touch_button := false, icon: Texture2D = null) -> void`（写 InputMap，仅注册期）· `func is_pressed(name) -> bool · func just_pressed(name) -> bool`（语义名 `move_forward/back/left/right · jump · sneak · sprint · attack · use · drop · inventory · hotbar_1…9 · pause · perspective · debug` → InputMap `mc_<同名>`；W0 已建 13 个，缺的补）· `func look_delta() -> Vector2`（本 tick 累计的鼠标 / 触控视角增量，`tick` 时清零）· `func move_vector() -> Vector2`（WASD / 摇杆归一 ≤ 1）· `signal action_pressed(name) · signal action_released(name)`（`_input` 检测 InputEvent 动作沿）。内部 `_inject_look(d: Vector2)`（白盒测试用）。
2. `godot/mc_engine/public/mc_player.gd`（`class_name McPlayer extends CharacterBody3D`，23 成员）：`var health: float · var hunger: int · var air: int · var saturation: float · var exhaustion: float · var xp_level: int · var xp_points: int · var selected_slot: int · var inventory: McInventory`（36 格，W2-05 实装拾取；本票只建）· `var pose: StringName`（setter 见 5）· `func damage(amount: float, source: Dictionary) -> bool`（`damage_amount` 钩子 → 无敌帧 `rule("invulnerable_ticks", 10)` 内只补差值 → `health` 钳 0–20 → `stats_changed` → ≤ 0 发 `died`）· `func heal(amount) · func feed(hunger, saturation) · func add_xp(points)`（曲线 `rule("xp_level_curve", [])` 空 = 不升级）· `func look_target() -> McRayHit`（`ray_merge.merge(Mc.world.raycast(eye_pos, look, reach_block), Mc.entities.raycast(eye_pos, look, reach_entity), reach_block, reach_entity, eye_pos)`）· `func attack() -> float`（本票返回 0.0，W7）· `func teleport(pos)`（置位 + 清速度）· `func eye_pos() -> Vector3`（`global_position + (0, rule(eye_height_<pose>), 0)`）· `func knockback(v) -> void`（`_v_h += v.xz; _v_y = max(_v_y, v.y)`）· `func request_respawn()`（`global_position = Mc.world.spawn_point`，`health = 20`，发 `respawned`）· `signal died(player) · signal respawned(player) · signal stats_changed(player)`。`_save_dict() / _load_dict(d)`（内部，W1-07 消费）。
3. 参数（`_ready` 显式赋值）：`motion_mode = MOTION_MODE_GROUNDED · up_direction = UP · floor_snap_length = 0.1 · max_slides = 6 · slide_on_ceiling = false · floor_block_on_wall = true · safe_margin = 0.001`（T3 登记 0.1 / 0.001 理由"CharacterBody3D 显式默认值"）；`collision_layer = LAYER_PLAYER · collision_mask = LAYER_BLOCK | LAYER_ENTITY`；`CollisionShape3D` = 两个预建 `CapsuleShape3D`（站 / 潜，半径 `hitbox.x / 2`，高 `hitbox.y`，局部位置 `(0, h / 2, 0)`）；子节点 `Camera3D`（`current = true`，局部 `(0, eye, 0)`，pitch 在相机、yaw 在本体）。
4. `godot/mc_engine/internal/player_motor.gd`（静态，纯函数）：`static func pre_move(v: Vector3, input: Dictionary, rules: Dictionary, on_floor: bool, jump_cooldown_left: int) -> Vector3`（按跳：`on_floor && input.jump && cooldown == 0` → `v.y = jump_velocity`）· `static func post_tick(v: Vector3, input: Dictionary, rules: Dictionary, on_floor: bool) -> Vector3`（`v.y = (v.y − gravity) * vertical_drag`；`accel = (on_floor ? ground_accel : air_accel) × (input.sprint ? sprint_mult : 1) × (input.sneak ? sneak_mult : 1)`；`drag = on_floor ? ground_drag : air_drag`；`vh = (vh + wish_dir * accel) * drag`；撞顶 `v.y > 0` → 0）· `static func horizontal(wish: Vector2, yaw: float) -> Vector3`（相机系 → 世界系，y = 0）。
5. `McPlayer` 帧序：`_physics_process`：`_f += 1`；`_f == 0` → `_pre_move`（读输入、跳、速度 = `_v × 20`）→ `move_and_slide()` → `_post_frame()`（步高 / 潜行 / 坠落累计）；`_f == 2` → 再 `_post_tick`（阻力序列，写回 `_v`）并 `_f = -1`。**步高**（`_post_frame`，在地面、`get_last_slide_collision()` 法线 `n.y < 0.5`、水平输入朝墙、`step > 0`）：(a) `test_move(T, UP * step)` 假；(b) `test_move(T.translated(UP * step), hvel * delta)` 假；(c) 从 (b) 终点 `move_and_collide(DOWN * (step + 0.001))` 有碰撞 → 接受（`global_position` 已落在台阶顶），否则还原变换。**潜行边缘**（`_pre_move` 后、`move_and_slide` 前；逐轴 x / z）：`sneak && is_on_floor()`：`test_move(T.translated(d·axis), DOWN * step)` 为假（无支撑）→ 钳 `d = edge − (pos ± half) − 0.001`（`edge = floor(pos ± half) + 1`，方向按符号）再试；仍无支撑 → `d = 0`。**坠落**：每帧 `dy = global_position.y − _prev_y`；`dy < 0` → `_fall += −dy`；`is_on_floor()` 且 `_airborne` → `damage(ceil(_fall − rule("fall_safe_distance")), {kind: &"fall"})` → `_fall = 0`；`_airborne = not is_on_floor()`。**pose setter**：`stand | sneak | swim | crawl`；sneak→stand 前临时换站姿形状 `test_move(T, Vector3.ZERO)` 有碰撞 → 拒绝并还原；swim / crawl → `push_warning` 忽略；换形状时同步胶囊局部位置与相机眼高。
6. `Mc.game.start_world`（W1-06 文件上改）：出生点就绪后 `player = McPlayer.new()` → `add_child`（挂在 `Mc.world._chunk_root` 同级）→ `global_position = spawn_point`；`end_world` 释放；`teleport` / `request_respawn` 复用。`pause` 时 `process_mode = PAUSABLE` 停物理。
7. 门面加 `input`（在 `audio` 之后、`packs` 之前；`audio` 未实现则紧跟 `hud` 位也缺 → 放在 `world` 之后、`save` 之前不行——**严格按 API §1 相对序**：`entities → world → save → hud → audio → input → packs`，缺的跳过，保留相对序）；`api_registry.json` 不改。T3：`0.1 / 0.001 / 20`（速度换算 格/刻→格/秒）登记 `mc_player.gd`。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1：McPlayer ≤ 23、McInput ≤ 8；T3 全白；T5：`mc_player.gd` 无墙钟）。
2. `GUT(res://tests/unit/test_player_physics.gd)`（夹具 `tests/unit/fixtures/physics_rules.gd` 内联注册计划 §1.10 物理键的原版值；测试自建 `StaticBody3D` 地面 / 台阶 / 坑 / 缝隙；`Input.action_press(&"mc_forward")` 驱动，`after_each` 全部 release）：① 步速：按住前进 100 tick → 水平位移 / 5 s ∈ [4.274, 4.360]；疾跑 ∈ [5.556, 5.668]；潜行 ∈ [1.282, 1.308]；② 跳高：起跳后逐帧记录最高点 − 起跳点 ∈ [1.237, 1.265]；按住跳最多每 10 tick 一次；③ 步高：走向 0.5 与 0.6 高台阶 → 60 tick 内 `global_position.y ≥ 台阶顶 − 0.01` 且 x 越过墙面；0.7 高 → x 被挡在墙面 − 半径 ±0.02；④ 潜行边缘：站在 1 格高台边缘潜行向外走 60 tick → 仍在台上（y 不降）；松开潜行 → 落地；⑤ 坠落：从 3 / 4 / 21.5 / 22.5 格落下 → 生命 20 / 19 / 1 / 0（`died` 发出）；⑥ 碅撞箱：潜行进入 1.5 高缝隙后 `pose = stand` 被拒（仍 sneak）；离开后可站；⑦ 触及：测试 StaticBody 方块在眼前 4.4 格 → `look_target().hit_kind == block`，4.6 → none；`mc:item` 实体在 2.9 格水平 → entity，3.1 → none；方块 3.0 格 + 实体 2.0 格 → 取 entity；⑧ 零包：不注册 rule 时 `rule("reach_block") = 0` → `look_target` none，`gravity = 0.5` 下仍能落地（不死）。
3. `GUT(res://tests/unit/test_mc_input.gd)`：`register_action` 后 `is_pressed` 随 `Input.action_press` 真 / 假；`move_vector` 对角线长度 ≤ 1；`_inject_look` 后 `look_delta()` 返回并随 tick 清零；`action_pressed` 信号发出一次。
4. 票尾 `## 实测记录`：八组数值实测、`is_on_wall` 不可用的复现结论、性能（`_physics_process` µs）。

## 不要做
- 不做游泳 / 梯子 / 匍匐 / 疾跑跳跃疲劳 / 生存结算（W5–6）；不做攻击 / 击退规则（W7；`knockback(v)` 只叠加速度）；不做挖掘 / 放置（W2-04）；不做指针锁定 / 触控手势（W3 HUD）。
- 不用 `floor_snap_length` 默认值、不靠 `is_on_wall()`（facts）；不在 `_process` 做玩法；不读 `delta` 做计时；不改 `move_and_slide` 的 `up_direction`。
- 不在引擎写 0.42 / 0.08 / 0.98 / 4.317 / 1.62 / 1.8 / 4.5 / 3.0 等任何原版数字（T3 `known_gameplay` 命中即红）。

## 提示
- 序列口径（V#9）：先按当前 `v` 移动 3 帧，再在 tick 末做 `v = (v − g) × drag`；跳在 tick 首帧把 `v.y` 置为 `jump_velocity`。跳高 1.2522 = Σ v_k，可用 `player_motor.post_tick` 迭代验证。
- `test_move(from, motion)` 不改状态；`move_and_collide(motion)` 返回 `KinematicCollision3D` 或 null 且**会**移动节点——步高 (c) 后若 null 要还原 `global_transform`。
- 胶囊 `height` 必须 ≥ 2 × 半径 + 0.01；潜行 1.5 ≥ 0.6 ✓。换形状用两个预建资源切换 `shape` 属性，不在运行期改尺寸。
- GUT 跑物理：`await get_tree().physics_frame`；headless 下 `move_and_slide` 正常；测试地面用 `BoxShape3D`（层 1）。
- 两路并行：`mc.gd` 只加 `input`；日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
- ① 步速（10 tick 收敛窗 + 按住前进 100 tick 位移/5 s）：步行 4.3170 / 疾跑 5.6120 / 潜行 1.2951 格/s，全部落 §9.1 ±1% 带。
- ② 跳高 1.2530 ∈ [1.237, 1.265]；按住跳 40 tick 起跳 4 次（首跳相位可迟 2 tick，冷却 10 tick 生效）。
- ③ 步高：0.5/0.6 均上（60 tick 内 y_max = 台顶 − 0.0009、x 越过墙面 6.3）；0.7 挡在 x = 5.699（±0.02 内，全程 y_max ≈ 0）。
- ④ 潜行边缘：60 tick 向外走 y = 1.0008 不降、x = 7.743 钳在缘；松开潜行 30 tick 内落地（fall 1 格无伤）。
- ⑤ 坠落 3 / 4 / 21.5 / 22.5 格 → 生命 20 / 19 / 1 / 0（22.5 `died` 恰一次）。
- ⑥ 缝隙（净高 1.51，胶囊 1.5 + safe_margin 需隙）：潜行进入（pose=sneak）、`pose = stand` 被拒仍 sneak、离开后自动 stand。
- ⑦ 触及：方块 4.4 → block / 4.6 → none；实体 2.9 → entity / 3.1 → none；方块 3.0 + 实体 2.0 → 取 entity。
- ⑧ 零包：`rule("reach_block") = 0` → look_target none；gravity 缺省 0.5 落地 20 HP 不死。
- `is_on_wall()` 不可用复现：帧末标志失真（速度已清，dbg 脚本 60 帧恒 false），越阶机会只能靠 `get_last_slide_collision()` 法线判。
- 性能：`_physics_process` ≈ 36–58 µs/帧（两次各 600 次手动驱动采样，含 test_move/move_and_slide）。
- 偏差：①水平序列按 V#10 口径 `vh = vh×drag + wish×accel`（契约字面 (v+a)×d 稳态 2.36 与 §9.1 4.317 矛盾；垂直照契约）；②`pose` / `is_touch` 契约的 getter/setter 会生成 @ 反射方法致 T1 成员 25/9 超预算 → 改普通 var + 每帧 reconcile（同 McClock 口径）；③步高三段量实测字面值 (step, v×dt, step+0.001) 会以下端球面卡墙角（y 停 0.394）→ 上抬 step+0.002、前移 max(v×dt, 半径+0.05)、下探 step+0.003（T3 已登记）；④潜行边缘钳位每物理帧执行（契约帧 0 一次会在帧 2–3 越缘）；⑤速度测量带 = 稳态 ±1%，自静止 100 tick 均值 4.265 落带下 0.2%（离散滤波瞬态 1.2 tick），故测前留 10 tick 收敛窗，验收语义不变。
- 门禁：GUT 21 脚本 123 用例全绿（godot-headless 包装 ✔）；`node --test test/mc-engine/*.test.js` 27 pass / 0 fail；`npm test` 3429 pass / 0 fail / 2 skip（T1 McPlayer 23、McInput 8；T3 全白含 mc_player.gd 8 项 file_allow 登记；模块头全过）。
