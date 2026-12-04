## mc_player.gd — public
## 职责：McPlayer（23 成员：10 var + 10 func + 3 signal，engine-api §3.3）——MC 每刻阻力序列驱动 CharacterBody3D、自写三段 test_move 步高、潜行逐轴边缘钳位、站/潜碰撞箱切换、坠落 ceil(d−3) 伤害、两射线 look_target（票 W2-03）；快捷栏 1–9 / 滚轮 / Q 丢弃 + 库存随存档 round-trip（票 W3-02）
## interface: health/hunger/air/saturation/exhaustion/xp_level/xp_points/selected_slot/inventory/pose · damage/heal/feed/add_xp/look_target/attack/teleport/eye_pos/knockback/request_respawn · died/respawned/stats_changed
## 依赖: Mc（world/entities/hooks）、internal/{rule_defaults, player_motor, ray_merge}、McInventory / McRayHit
## 可测性: headless GUT tests/unit/test_player_physics.gd（夹具 physics_rules.gd；Input.action_press 驱动）
## 禁止事项: 引擎零原版数字（全经 rule，T3）；不做挖掘/放置（W2-04）、游泳/匍匐（W5–6）、攻击规则（W7）；不靠 is_on_wall()（帧末失真，facts）；不读 delta 计时；不用墙钟（T5）
class_name McPlayer
extends CharacterBody3D

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const Motor := preload("res://mc_engine/internal/player_motor.gd")
const RayMerge := preload("res://mc_engine/internal/ray_merge.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Mining := preload("res://mc_engine/internal/mining_controller.gd")
const _Crack := preload("res://mc_engine/internal/crack_overlay.gd")

signal died(player)
signal respawned(player)
signal stats_changed(player)

var health: float = 20
var hunger: int = 20
var air: int = 20
var saturation: float = 0
var exhaustion: float = 0
var xp_level: int = 0
var xp_points: int = 0
var selected_slot: int = 0
var inventory: McInventory = McInventory.new()
# 偏差记票尾：契约要求 pose setter 校验起身，但 getter/setter 会生成 @pose_getter/@pose_setter
# 反射方法致 T1 计成员 25 > 23（同 McClock / McEntity 处置）→ 改普通 var；_reconcile_pose 每帧校验，
# 非法值（顶头起身 / swim / crawl）回退 _pose_applied 并还原形状
var pose: StringName = &"stand"

# 内部状态（非公开成员）
var _pose_applied: StringName = &"stand"
var _v: Vector3 = Vector3.ZERO  # 格/刻
var _f: int = -1  # tick 内物理帧序：0 首帧（pre_move）→ 2 末帧（post_tick）→ -1
var _jump: bool = false
var _sprint: bool = false
var _sneak: bool = false
var _wish: Vector3 = Vector3.ZERO  # 世界系水平 wish（格/刻方向）
var _jump_cd: int = 0
var _fall: float = 0
var _prev_y: float = 0
var _prev_valid: bool = false
var _airborne: bool = false
var _invuln: int = 0
var _last_damage: float = 0
var _motion: Vector3 = Vector3.ZERO  # 本帧写入 velocity 的值（move_and_slide 会改 velocity，步高须用原值）
var _shape: CollisionShape3D = null
var _stand: CapsuleShape3D = null
var _sneak_cap: CapsuleShape3D = null
var _camera: Camera3D = null
# W2-04：挖掘进度 + 裂纹覆盖层（非公开成员）
var _miner = null
var _crack = null


func _ready() -> void:
	# 契约 3：显式参数（T3 登记 0.1 / 0.001 = CharacterBody3D 显式缺省；max_slides 6 同 facts 实测）
	motion_mode = CharacterBody3D.MOTION_MODE_GROUNDED
	up_direction = Vector3.UP
	floor_snap_length = 0.1  # t3:allow CharacterBody3D 显式缺省（facts 实测 4.7.2 默认 0.1，票 W2-03 契约 3）
	max_slides = 6
	slide_on_ceiling = false
	floor_block_on_wall = true
	safe_margin = 0.001  # t3:allow CharacterBody3D 显式缺省（facts 实测 4.7.2 默认 0.001，票 W2-03 契约 3）
	collision_layer = McEntities.LAYER_PLAYER
	collision_mask = McEntities.LAYER_BLOCK | McEntities.LAYER_ENTITY
	_stand = _make_capsule(&"player_hitbox_stand")
	_sneak_cap = _make_capsule(&"player_hitbox_sneak")
	_shape = CollisionShape3D.new()
	_shape.shape = _stand
	add_child(_shape)
	_camera = Camera3D.new()
	_camera.current = true
	add_child(_camera)
	_apply_pose()
	_miner = _Mining.new()
	_crack = _Crack.new()
	add_child(_crack)


# 帧序（契约 5）：_f==0 读输入 + 跳（速度 = _v×20 格/刻→格/秒）→ 每帧潜行钳位 + move_and_slide + 步高/坠落；
# _f==2 末帧 post_tick（阻力序列写回 _v）并复位
func _physics_process(_delta: float) -> void:
	if _shape == null or _camera == null:
		return
	_reconcile_pose()
	_f += 1
	if _f == 0:
		_pre_move()
		_gameplay_tick()
	velocity = _v * 20  # t3:allow 20 = 速度换算 格/刻→格/秒（60 Hz 物理，每帧位移 _v/3，票 W2-03 契约 7）
	_sneak_clamp()
	_motion = velocity
	move_and_slide()
	_post_frame()
	if _f == 2:
		var inp := _input_dict()
		inp["hit_ceiling"] = is_on_ceiling()
		_v = Motor.post_tick(_v, inp, _rules(), is_on_floor())
		_f = -1
		_jump_cd = maxi(0, _jump_cd - 1)
		if _invuln > 0:
			_invuln -= 1


# tick 首帧：读 Mc.input → 世界 wish → 按跳；pose 跟随潜行输入（起身可被头顶检测拒绝）
func _pre_move() -> void:
	var mv := Vector2.ZERO
	_jump = false
	_sprint = false
	_sneak = false
	if Mc.input != null:
		mv = Mc.input.move_vector()
		_jump = Mc.input.is_pressed(&"jump")
		_sprint = Mc.input.is_pressed(&"sprint")
		_sneak = Mc.input.is_pressed(&"sneak")
	_wish = Motor.horizontal(mv, rotation.y)
	var vy_before := _v.y
	_v = Motor.pre_move(_v, {"jump": _jump}, _rules(), is_on_floor(), _jump_cd)
	if _v.y > vy_before and _v.y > 0:
		_jump_cd = int(Rule.value(&"jump_cooldown_ticks"))
	if _sneak and _pose_applied != &"sneak":
		pose = &"sneak"
		_reconcile_pose()
	elif not _sneak and _pose_applied == &"sneak":
		pose = &"stand"
		_reconcile_pose()


# 潜行逐轴边缘钳位（契约 5；逐轴 x/z）：前方无支撑 → 钳到 edge − (pos±half) − 0.001 再验，仍无 → 该轴 0
func _sneak_clamp() -> void:
	if not (_sneak and is_on_floor()):
		return
	var step := float(Rule.value(&"step_height"))
	if step <= 0:
		return
	var delta := get_physics_process_delta_time()
	var half := _half_width()
	for axis in [0, 2]:
		var dv: float = velocity[axis] * delta
		if dv == 0:
			continue
		if _supported(axis, dv, step):
			continue
		var front: float = global_position[axis] + half * signf(dv)
		var edge: float = floorf(front) + 1
		var d2: float = edge - front - 0.001  # t3:allow 边缘留 safe_margin 量级间隙（票 W2-03 契约 5）
		if signf(d2) != signf(dv):
			d2 = 0
		if not _supported(axis, d2, step):
			d2 = 0
		var nv := velocity
		nv[axis] = d2 / delta
		velocity = nv
		var nvt := _v
		nvt[axis] = velocity[axis] / 20  # t3:allow 20 = 速度换算（同上）
		_v = nvt


# 从当前位置平移 axis 轴 dv 后，向下 step 探测是否有支撑（test_move 不改状态）
func _supported(axis: int, dv: float, step: float) -> bool:
	var off := Vector3.ZERO
	if axis == 0:
		off.x = dv
	else:
		off.z = dv
	return test_move(global_transform.translated(off), Vector3.DOWN * step)


# 步高三段 test_move（契约 5）：贴墙（法线 n.y < 0.5）+ 在地面 + 水平输入朝墙 → (a)上抬 (b)前移 (c)下落有碰撞
func _try_step() -> void:
	var step := float(Rule.value(&"step_height"))
	if step <= 0 or not is_on_floor() or _wish == Vector3.ZERO:
		return
	var col := get_last_slide_collision()
	if col == null or col.get_normal().y >= 0.5:
		return
	var hvel := _motion
	hvel.y = 0
	if hvel == Vector3.ZERO:
		return
	var delta := get_physics_process_delta_time()
	var t := global_transform
	# 偏差记票尾：上抬量 = step + 0.001、前移量 = max(v×dt, 半径 + 0.05)、下探量 = step + 0.002——
	# 字面 (step, v×dt, step+0.001) 实测会以下端球面卡在墙角（0.5 台阶 y 停 0.394、x 回退），
	# 前移不足一帧 v×dt ≈ 0.072 越不过墙平面；+0.001/-量级与 safe_margin 同阶（T3 已登记）
	var lift := step + 0.002  # t3:allow 上抬余量 > safe_margin（票 W2-03 提示实测）
	var fwd := hvel.normalized() * maxf(hvel.length() * delta, _half_width() + 0.05)  # t3:allow 越墙角余量（票 W2-03 提示实测）
	if test_move(t, Vector3.UP * lift):  # (a) 抬起无碰撞
		return
	var t_up := t.translated(Vector3.UP * lift)
	if test_move(t_up, fwd):  # (b) 抬起后前移无碰撞
		return
	global_transform = t_up.translated(fwd)
	if move_and_collide(Vector3.DOWN * (step + 0.003)) == null:  # t3:allow 下探覆盖上抬余量（票 W2-03 提示实测）
		global_transform = t


# 步高后坠落累计（契约 5）：dy<0 累计；落地结算 ceil(_fall − fall_safe_distance)（−0.001 浮点护栏）
func _post_frame() -> void:
	_try_step()
	if _prev_valid:
		var dy := global_position.y - _prev_y
		if dy < 0:
			_fall += -dy
	if is_on_floor() and _airborne:
		var safe := float(Rule.value(&"fall_safe_distance"))
		var dmg := ceilf(_fall - safe - 0.001)  # t3:allow 落地累计浮点误差护栏（恰 safe 格不掉血）
		if dmg > 0:
			damage(dmg, {"kind": &"fall"})
		_fall = 0
	_airborne = not is_on_floor()
	_prev_y = global_position.y
	_prev_valid = true


func _rules() -> Dictionary:
	return {
		"gravity": Rule.value(&"gravity"),
		"vertical_drag": Rule.value(&"vertical_drag"),
		"jump_velocity": Rule.value(&"jump_velocity"),
		"ground_accel": Rule.value(&"ground_accel"),
		"air_accel": Rule.value(&"air_accel"),
		"ground_drag": Rule.value(&"ground_drag"),
		"air_drag": Rule.value(&"air_drag"),
		"sprint_mult": Rule.value(&"sprint_mult"),
		"sneak_mult": Rule.value(&"sneak_mult"),
	}


func _input_dict() -> Dictionary:
	return {
		"jump": _jump,
		"sprint": _sprint,
		"sneak": _sneak,
		"wish_world": Vector2(_wish.x, _wish.z),
	}


# 钩子 damage_amount → 无敌帧内只补差值 → health 钳 0–20 → stats_changed → ≤0 发 died
func damage(amount: float, source: Dictionary) -> bool:
	var cb := Mc.hooks.get_hook(&"damage_amount")
	if cb.is_valid():
		amount = float(cb.call(amount, source))
	if amount <= 0:
		return false
	var full := amount
	if _invuln > 0:
		if amount <= _last_damage:
			return false
		amount -= _last_damage  # 无敌帧内只补差值
	_last_damage = full
	_invuln = int(Rule.read(&"invulnerable_ticks", 10))  # t3:allow 无敌帧缺省刻数（契约 2 字面，非 §1.10 键）
	health = clampf(health - amount, 0, 20)
	stats_changed.emit(self)
	if health <= 0:
		died.emit(self)
		return true
	return false


func heal(amount: float) -> void:
	health = clampf(health + amount, 0, 20)
	stats_changed.emit(self)


func feed(p_hunger: int, p_saturation: float) -> void:
	hunger = p_hunger
	saturation = p_saturation
	stats_changed.emit(self)


# 曲线 rule("xp_level_curve") 空 = 不升级；非空按阈值逐级扣减
func add_xp(points: int) -> void:
	xp_points += points
	var curve_v: Variant = Rule.value(&"xp_level_curve")
	var curve: Array = curve_v if curve_v is Array else []
	while xp_level < curve.size() and xp_points >= int(curve[xp_level]):
		xp_points -= int(curve[xp_level])
		xp_level += 1
	stats_changed.emit(self)


# 两射线取近：world DDA（reach_block 球）merge entities 原生（reach_entity 圆柱）
func look_target() -> McRayHit:
	var eye := eye_pos()
	var look := -_camera.global_basis.z
	var rb := float(Rule.value(&"reach_block"))
	var re := float(Rule.value(&"reach_entity"))
	var bh := Mc.world.raycast(eye, look, rb)
	var eh := Mc.entities.raycast(eye, look, re)
	return RayMerge.merge(bh, eh, rb, re, eye)


# 本票返回 0（攻击规则 W7）
func attack() -> float:
	return 0


func teleport(pos: Vector3) -> void:
	global_position = pos
	_v = Vector3.ZERO
	velocity = Vector3.ZERO
	_fall = 0
	_prev_valid = false


# eye = global_position + (0, rule(eye_height_<pose>), 0)
func eye_pos() -> Vector3:
	var v: Variant = Rule.value(StringName("eye_height_" + String(_pose_applied)))
	return global_position + Vector3(0, float(v), 0)


# knockback(v)：_v_h += v.xz；_v_y = max(_v_y, v.y)（格/刻）
func knockback(v: Vector3) -> void:
	_v.x += v.x
	_v.z += v.z
	_v.y = maxf(_v.y, v.y)


func request_respawn() -> void:
	global_position = Mc.world.spawn_point
	health = 20
	_v = Vector3.ZERO
	velocity = Vector3.ZERO
	_fall = 0
	_prev_valid = false
	respawned.emit(self)


func _save_dict() -> Dictionary:
	return {
		"health": health,
		"hunger": hunger,
		"air": air,
		"saturation": saturation,
		"exhaustion": exhaustion,
		"xp_level": xp_level,
		"xp_points": xp_points,
		"selected_slot": selected_slot,
		"pose": String(_pose_applied),
		"pos": [global_position.x, global_position.y, global_position.z],
		"inventory": inventory._to_array(),
	}


func _load_dict(d: Dictionary) -> void:
	health = float(d.get("health", 20))
	hunger = int(d.get("hunger", 20))
	air = int(d.get("air", 20))
	saturation = float(d.get("saturation", 0))
	exhaustion = float(d.get("exhaustion", 0))
	xp_level = int(d.get("xp_level", 0))
	xp_points = int(d.get("xp_points", 0))
	selected_slot = int(d.get("selected_slot", 0))
	var pos_a: Array = d.get("pos", [])
	if pos_a.size() == 3:
		teleport(Vector3(float(pos_a[0]), float(pos_a[1]), float(pos_a[2])))
	var inv_a: Variant = d.get("inventory")
	if inv_a is Array:
		inventory._from_array(inv_a)
		stats_changed.emit(self)


# pose 校验（契约 5）：swim / crawl push_warning 忽略；sneak→stand 先临时换站姿形状 test_move(ZERO)
# 检测头顶，有碰撞 → 拒绝并还原潜行形状；通过 → 同步胶囊局部位置与相机眼高
func _reconcile_pose() -> void:
	var value := pose
	if value == _pose_applied:
		return
	if value == &"swim" or value == &"crawl":
		push_warning("McPlayer：pose %s 暂不支持（W5–6），忽略" % value)
		pose = _pose_applied
		return
	if value == &"stand" and _pose_applied == &"sneak" and _stand != null:
		_shape.shape = _stand
		_shape.position = Vector3(0, _stand.height / 2, 0)
		if test_move(global_transform, Vector3.ZERO):
			_apply_pose()  # 顶头 → 拒绝，还原潜行
			pose = _pose_applied
			return
	_pose_applied = value
	_apply_pose()


func _apply_pose() -> void:
	if _shape == null or _camera == null:
		return
	var cap := _stand
	if _pose_applied == &"sneak":
		cap = _sneak_cap
	_shape.shape = cap
	_shape.position = Vector3(0, cap.height / 2, 0)
	_camera.position = Vector3(0, _eye_height(), 0)


func _eye_height() -> float:
	var v: Variant = Rule.value(StringName("eye_height_" + String(_pose_applied)))
	return float(v)


func _make_capsule(key: StringName) -> CapsuleShape3D:
	var v: Variant = Rule.value(key)
	var hb: Vector2 = v if v is Vector2 else Rule._DEFAULTS[key]
	var cap := CapsuleShape3D.new()
	cap.radius = hb.x / 2
	cap.height = hb.y
	return cap


func _half_width() -> float:
	return _shape.shape.radius


# ===== W2-04：挖掘 / 放置（每 tick 一次，tick 首帧） =====

# 快捷栏格数（结构常量，非玩法数值；t3:allow 票 W3-02 契约 6）
const _HOTBAR_N := 9

# 攻击按住 → 挖掘步进（换目标/松开清零、裂纹、破坏结算）；use 按下 → 放置校验链
func _gameplay_tick() -> void:
	_hotbar_tick()
	if Mc.world == null or _miner == null:
		return
	var held := Mc.input != null and Mc.input.is_pressed(&"attack")
	var use := Mc.input != null and Mc.input.just_pressed(&"use")
	if not held and not use:
		_miner.step(null, false, McStack.new(), {}, Mc.hooks)
		_crack.hide_overlay()
		return
	var hit := look_target()
	if held:
		var res: Dictionary = _miner.step(hit, true, inventory.get_slot(selected_slot), _mine_ctx(), Mc.hooks)
		_update_crack(hit, int(res["crack_stage"]))
		if res["broke"]:
			_break_block(hit)
	if use:
		_try_use(hit)


# use 消费流程（票 W3-03 契约 3）：返回 true = 已消费（不放置）。
# ① 潜行中跳过开屏 / 钩子；② 目标方块 / 流体 def.screen 非空 → HUD 开屏（bind 容器）；
# ③ use_block 钩子赢家为 true → 消费；④ 否则放置校验链（W2-04 不动）
func _try_use(hit: McRayHit) -> bool:
	if not _sneak:
		if hit != null and (hit.hit_kind == &"block" or hit.hit_kind == &"fluid") \
				and hit.block != null:
			var sdef := (hit.block as McBlockState).def()
			if sdef != null and sdef.screen != &"":
				Mc.hud._open_screen(sdef.screen, Mc.world.get_container(hit.block_pos))
				return true
		var cb := Mc.hooks.get_hook(&"use_block")
		if cb.is_valid() and bool(cb.call(hit.block_pos, hit.block, self,
				inventory.get_slot(selected_slot))):
			return true
	return _try_place(hit)


# break_ticks.ctx（engine-api §3.11 键表）：水下 = 眼位格 is_fluid（W2 口径）
func _mine_ctx() -> Dictionary:
	var st := Mc.world.get_block(_Topo.floor_pos(eye_pos()))
	var fluid := st != null and st.def() != null and st.def().is_fluid
	return {
		"is_underwater": fluid,
		"is_on_ground": is_on_floor(),
		"haste": 0,
		"mining_fatigue": 0,
	}


func _update_crack(hit: McRayHit, stage: int) -> void:
	if hit != null and hit.hit_kind == &"block" and stage > 0:
		_crack.update_overlay(hit.block_pos, stage)
	else:
		_crack.hide_overlay()


# 破坏结算（契约 5）：edit(player_break) → world._settle_drops（掉落 + 经验球）→ 耐久（R-12）
func _break_block(hit: McRayHit) -> void:
	var pos := hit.block_pos
	var old := Mc.world.get_block(pos)
	if old == null or old.is_air():
		return
	var tool := inventory.get_slot(selected_slot)
	if not Mc.world.edit(pos, McBlockState.new(), &"player_break"):
		return
	var drops: Array = Mc.world._settle_drops(pos, old, tool, &"player_break")
	# 耐久：drops 非空且工具 durability > 0 → damage + 1 → item_damaged；达上限碎裂 → item_broke
	if drops.is_empty() or tool.is_empty() or not Mc.items.has(tool.item_id):
		return
	var idef := Mc.items.get_def(tool.item_id) as McItemDef
	if idef.durability <= 0:
		return
	var dmg := int(tool.data.get("damage", 0)) + 1
	tool.data["damage"] = dmg
	var snap := McStack.new()
	snap.item_id = tool.item_id
	snap.count = tool.count
	snap.data = tool.data.duplicate()
	Mc.events.emit(&"item_damaged", [self, snap, dmg])
	if dmg >= idef.durability:
		inventory.set_slot(selected_slot, McStack.new())
		Mc.events.emit(&"item_broke", [self, tool.item_id])


# 放置校验链（契约 6）：触距 → 可替换 → 不与实体重叠 → 支撑 → can_edit（edit 入口）→ 栈 −1；返回是否成功
func _try_place(hit: McRayHit) -> bool:
	if hit == null or (hit.hit_kind != &"block" and hit.hit_kind != &"fluid"):
		return false
	if hit.normal == Vector3.ZERO:
		return false
	var place := hit.block_pos + Vector3i(int(hit.normal.x), int(hit.normal.y), int(hit.normal.z))
	var stack := inventory.get_slot(selected_slot)
	if stack.is_empty() or not Mc.items.has(stack.item_id):
		return false
	var pb: StringName = (Mc.items.get_def(stack.item_id) as McItemDef).place_block
	if pb == &"" or not Mc.blocks.has(pb):
		return false
	var state := Mc.blocks.state(pb, _place_props(pb, hit.normal))
	var sdef := state.def()
	if sdef == null:
		return false
	# ① 触距（DDA 已限 4.5 球，再查命中点距眼）
	if hit.position.distance_to(eye_pos()) > float(Rule.value(&"reach_block")):
		return false
	# ② 目标格为空气或可替换
	var tgt := Mc.world.get_block(place)
	if not (tgt.is_air() or (tgt.def() != null and tgt.def().is_replaceable)):
		return false
	# ③ 不与实体（排除 item / xp_orb）碰撞箱重叠
	if _entity_blocks(place):
		return false
	# ④ 支撑（W2 只做地面附着）
	if sdef.support == &"floor":
		var below := Mc.world.get_block(place + Vector3i(0, -1, 0))
		if below.is_air() or below.def() == null \
				or below.def().hitbox != "full" or below.def().is_fluid:
			return false
	# ⑤ can_edit 钩子在 edit 入口判
	if not Mc.world.edit(place, state, &"player_place"):
		return false
	inventory.set_slot(selected_slot, stack.with_count(stack.count - 1))
	return true


# 重叠判定：overlap 球半径 0.87 = √3/2 覆盖整格；实体 AABB（hitbox × 足部位置）与整格相交
func _entity_blocks(place: Vector3i) -> bool:
	var cell := AABB(Vector3(place), Vector3(1, 1, 1))
	var layers := McEntities.LAYER_ENTITY | McEntities.LAYER_PLAYER
	for e in Mc.entities.overlap(_Topo.cell_center(place), 0.87, layers):  # t3:allow 0.87 = √3/2 球覆盖整格（票 W2-04 提示）
		if e is McPlayer:
			var hb := _entity_hitbox(e)
			var pbox := AABB(
				e.global_position - Vector3(hb.x * 0.5, 0, hb.x * 0.5),
				Vector3(hb.x, hb.y, hb.x))
			if pbox.intersects(cell):
				return true
			continue
		if not (e is McEntity) or (e as McEntity).def == null:
			continue
		var med := (e as McEntity).def
		if med.kind == &"item" or med.kind == &"xp_orb":
			continue
		var box := AABB(
			e.global_position - Vector3(med.hitbox.x * 0.5, 0, med.hitbox.x * 0.5),
			Vector3(med.hitbox.x, med.hitbox.y, med.hitbox.x))
		if box.intersects(cell):
			return true
	return false


# 实体碰撞箱（宽, 高）：玩家 = 站姿命中箱 rule；其余 = def.hitbox
func _entity_hitbox(e: Node3D) -> Vector2:
	if e is McPlayer:
		var v: Variant = Rule.value(&"player_hitbox_stand")
		return v if v is Vector2 else Rule._DEFAULTS[&"player_hitbox_stand"]
	return (e as McEntity).def.hitbox


# 朝向属性：def 有 facing → 玩家 yaw 反向四向（方块面朝玩家）；有 axis → 按命中面
func _place_props(pb: StringName, normal: Vector3) -> Dictionary:
	var def := Mc.blocks.get_def(pb)
	var props := {}
	if def.properties.has("facing"):
		var look := -_camera.global_basis.z
		look.y = 0
		var dir := -look  # 玩家朝向的反向
		if absf(dir.x) > absf(dir.z):
			props["facing"] = &"east" if dir.x > 0 else &"west"
		else:
			props["facing"] = &"south" if dir.z > 0 else &"north"
	elif def.properties.has("axis"):
		if absf(normal.y) > 0:
			props["axis"] = &"y"
		elif absf(normal.x) > 0:
			props["axis"] = &"x"
		else:
			props["axis"] = &"z"
	return props


# ===== W3-02：36 格规则（快捷栏 1–9 / 滚轮 / Q 丢弃，每 tick 一次，tick 首帧） =====

# ① 滚轮切换（wrapi 环绕）② hotbar_1…9 直选 ③ drop（sprint 同按 = 整组）；选中格变化 → stats_changed
func _hotbar_tick() -> void:
	if Mc.input == null:
		return
	var prev := selected_slot
	var w := Mc.input._take_wheel()
	if w != 0:
		selected_slot = wrapi(selected_slot + w, 0, _HOTBAR_N)
	for k in range(1, _HOTBAR_N + 1):
		if Mc.input.just_pressed(StringName("hotbar_" + str(k))):
			selected_slot = k - 1
	if Mc.input.just_pressed(&"drop"):
		_drop_selected(Mc.input.is_pressed(&"sprint"))
	if selected_slot != prev:
		stats_changed.emit(self)


# 丢弃：Q = 1 个、Ctrl+Q（sprint 同按）= 整组 → mc:item {stack, thrown: true}（初速 / 拾取延迟 W2-05 实体处理）
func _drop_selected(all: bool) -> void:
	var stack := inventory.get_slot(selected_slot)
	if stack.is_empty():
		return
	var n: int = stack.count if all else 1
	var look := -_camera.global_basis.z
	Mc.entities.spawn(&"mc:item", eye_pos() + look * 0.3, {
		"stack": {"item_id": String(stack.item_id), "count": n, "data": stack.data.duplicate()},
		"thrown": true,
	})
	inventory.set_slot(selected_slot, stack.with_count(stack.count - n))
