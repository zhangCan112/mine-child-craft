## player_motor.gd — internal
## 职责：MC 每刻阻力序列纯函数（票 W2-03 契约 4）——按跳、tick 末阻力积分、相机系 wish → 世界系
## interface: static pre_move(v, input, rules, on_floor, jump_cooldown_left) -> Vector3 · static post_tick(v, input, rules, on_floor) -> Vector3 · static horizontal(wish, yaw) -> Vector3
## 依赖: 无（纯静态函数；全部数值经 rules 传入——引擎零原版数字，T3）
## 可测性: 纯函数可脱离 SceneTree 迭代验证（跳高 = Σ v_k；tests/unit/test_player_physics.gd）
## 禁止事项: 不读节点、不写全局状态、不含玩法数值字面量
extends RefCounted

# 偏差记票尾：契约 4 字面 "vh = (vh + wish×accel) × drag" 的稳态 = accel·drag/(1−drag) ≈ 2.36 格/s，
# 与 §9.1 物理行 / V#10（accel ÷ (1−drag) = 0.2159 格/刻 = 4.317 格/s）矛盾；
# 按 V#10 口径实装为 "vh = vh × drag + wish × accel"（摩擦在前、加速度在后），垂直序列照契约字面。


# tick 首帧：在地面 + 按跳 + 冷却满 → vy = jump_velocity（冷却由 McPlayer 维护）
static func pre_move(v: Vector3, input: Dictionary, rules: Dictionary, on_floor: bool, jump_cooldown_left: int) -> Vector3:
	if on_floor and input.get("jump", false) and jump_cooldown_left == 0:
		v.y = float(rules.get("jump_velocity", 0))
	return v


# tick 末帧：垂直 (vy − g) × drag（撞顶 vy>0 → 0）；水平摩擦在前、加速度在后（见头部偏差）
static func post_tick(v: Vector3, input: Dictionary, rules: Dictionary, on_floor: bool) -> Vector3:
	var g: float = float(rules.get("gravity", 0))
	var vdrag: float = float(rules.get("vertical_drag", 1.0))
	v.y = (v.y - g) * vdrag
	if v.y > 0 and input.get("hit_ceiling", false):
		v.y = 0
	var accel: float = float(rules.get("ground_accel" if on_floor else "air_accel", 0))
	if input.get("sprint", false):
		accel *= float(rules.get("sprint_mult", 1.0))
	if input.get("sneak", false):
		accel *= float(rules.get("sneak_mult", 1.0))
	var drag: float = float(rules.get("ground_drag" if on_floor else "air_drag", 1.0))
	var wish: Vector2 = input.get("wish_world", Vector2.ZERO)
	v.x = v.x * drag + wish.x * accel
	v.z = v.z * drag + wish.y * accel
	return v


# 相机系 wish（x 右 / y 前）→ 世界系水平速度方向（yaw 在本体；y = 0）
static func horizontal(wish: Vector2, yaw: float) -> Vector3:
	var moved := Basis(Vector3.UP, yaw) * Vector3(wish.x, 0, -wish.y)
	moved.y = 0
	return moved
