## mc_player.gd — public
## 职责：McPlayer（23 成员：10 var + 10 func + 3 signal，engine-api §3.3）——MC 每刻阻力序列驱动 CharacterBody3D、自写三段 test_move 步高、潜行逐轴边缘钳位、站/潜碰撞箱切换、坠落 ceil(d−3) 伤害、两射线 look_target（票 W2-03）；快捷栏 1–9 / 滚轮 / Q 丢弃 + 库存随存档 round-trip（票 W3-02）；生存数值在线：饥饿/饱和/疲劳三值五步结算 + exhaustion 钩子累加点 + 疾跑门槛（票 W5-04）；进食状态机（按住 use 32 tick、取消不返还、减速禁疾跑）+ feed 增量语义 + 溺水结算（票 W6-01）
## 死亡闭环：_dead 门 + death_penalty 掉落/XP + request_respawn 复活 + creative 不受伤（W6-02）；静态水 + swim 疲劳（W6-03）；按下沿锁存 + 实体射线排除方块层（W6-04）；近战实装（W8-03）：attack() 冷却 f² + 暴击 + 疾跑击退加成 + 疲劳 attack + 工具命中扣 data.damage，damage() 无敌帧补差不重置计时（V#24），切换快捷栏重置 _last_attack_tick；票 R3-02 C2：可从 mc_player.tscn 实例化（_ready 场景子节点优先，缺则补建，与 McPlayer.new() 结果一致）
## interface: health/hunger/air/saturation/exhaustion/xp_level/xp_points/selected_slot/inventory/pose · damage/heal/feed/add_xp/look_target/attack/teleport/eye_pos/knockback/request_respawn · died/respawned/stats_changed
## 依赖: Mc（world/entities/hooks）、internal/{rule_defaults, player_motor, ray_merge, combat, break_settlement}、McInventory / McRayHit
## 可测性: headless GUT tests/unit/test_player_physics.gd + test_day_one_loop.gd + test_combat.gd（W8-03）+ test_player_touch_tap.gd（票 R2-07 ① 非首帧按下沿锁存消费）
## 禁止事项: 引擎零原版数字（全经 rule，T3）；不做挖掘/放置（W2-04）、游泳/匍匐（W5–6）；不靠 is_on_wall()（帧末失真，facts）；不读 delta 计时；不用墙钟（T5）
class_name McPlayer
extends CharacterBody3D

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const Motor := preload("res://mc_engine/internal/player_motor.gd")
const RayMerge := preload("res://mc_engine/internal/ray_merge.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Mining := preload("res://mc_engine/internal/mining_controller.gd")
const _Crack := preload("res://mc_engine/internal/crack_overlay.gd")
const _Combat := preload("res://mc_engine/internal/combat.gd")
const _Break := preload("res://mc_engine/internal/break_settlement.gd")

signal died(player)
signal respawned(player)
signal stats_changed(player)

# 票 W4-05 契约 3（A-03 口径被推翻）：带不变量属性复位 getter-only / 校验 setter——
# 外部赋值 = 编译错误；引擎内写入点全写 _health 等下划线字段；测试注入走 damage / heal /
# add_xp 公开方法或白盒 obj.set("_health", 17)。hunger 保持普通 var（无不变量）。
var hunger: int = 20

var health: float:
	get:
		return _health
var air: int:
	get:
		return _air
var saturation: float:
	get:
		return _saturation
var exhaustion: float:
	get:
		return _exhaustion
var xp_level: int:
	get:
		return _xp_level
var xp_points: int:
	get:
		return _xp_points
var selected_slot: int:
	set(v):
		_selected_slot = clampi(v, 0, _HOTBAR_N - 1)
		# 票 W8-03 契约 7：切换快捷栏重置攻击冷却（Java"切换物品重置"；t 归 0）
		if Mc.clock != null:
			_last_attack_tick = Mc.clock.tick_count
	get:
		return _selected_slot
var inventory: McInventory:
	get:
		return _inventory
# 校验 setter：swim 放行（票 W6-03）、crawl 仍拒；sneak→stand 先换站姿形状 test_move 探头顶，
# 顶头 → 拒绝并还原潜行形状（不改 _pose）；通过 → 写 _pose，物理帧 _reconcile_pose 只做形状应用
var pose: StringName:
	set(v):
		if v == _pose:
			return
		if v == &"crawl":
			push_warning("McPlayer：pose crawl 暂不支持，忽略")
			return
		if v == &"stand" and _pose == &"sneak" and _shape != null and _stand != null:
			_shape.shape = _stand
			_shape.position = Vector3(0, _stand.height / 2, 0)
			if test_move(global_transform, Vector3.ZERO):
				_apply_pose()  # 顶头 → 拒绝，还原潜行形状
				return
		_pose = v
	get:
		return _pose

# 下划线 backing 字段（非公开成员）
var _health: float = 20
var _air: int = 20
var _saturation: float = 0
var _exhaustion: float = 0
var _xp_level: int = 0
var _xp_points: int = 0
var _selected_slot: int = 0
var _inventory: McInventory = McInventory.new()
var _pose: StringName = &"stand"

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
var _food_timer: int = 0  # 票 W5-04：单一饥饿计时器（原版 FoodData 语义，快回/普回/饥饿伤害共用）
var _eat_left: int = 0  # 票 W6-01：进食剩余 tick（0 = 未在吃）
var _eat_slot: int = -1  # 票 W6-01：开始进食时锁定的快捷栏格
var _eat_id: StringName = &""  # 票 W6-01：开始进食时锁定的物品 id
var _drown_timer: int = 0  # 票 W6-01：溺水伤害计时（_air == 0 后累计）
var _dead: bool = false  # 票 W6-02：死亡门（真 → damage 回 false / 物理早退 / 玩法 tick 停）
var _game_mode: StringName = &"survival"  # 票 W6-02：creative 不受伤不饥饿（Mc.game._spawn_player 写入）
var _prev_xz: Vector2 = Vector2.ZERO  # 票 W5-04：tick 末水平位移（疾跑疲劳按米数累加）
var _motion: Vector3 = Vector3.ZERO  # 本帧写入 velocity 的值（move_and_slide 会改 velocity，步高须用原值）
# 票 W6-04 端到端暴露：非首帧按下的 just_pressed 动作锁存到下一刻首帧消费（玩法 tick 只在 _f==0 采样，
# 而 Input.is_action_just_pressed 只在按下那一物理帧为真 → 实测真实鼠标右键 12 次只开 4 次屏，按住 1/3/6/9 帧均 1/3）
var _just_latched: Dictionary = {}
var _shape: CollisionShape3D = null
var _stand: CapsuleShape3D = null
var _sneak_cap: CapsuleShape3D = null
var _swim_cap: CapsuleShape3D = null  # 票 W6-03：player_hitbox_swim
var _camera: Camera3D = null
# 票 W6-03：水中状态字段（每刻首帧 _update_fluid_state 刷新；world/hud 每 tick 轮询驱动水下视觉）
var _in_water: bool = false
var _head_in_water: bool = false
# W2-04：挖掘进度 + 裂纹覆盖层（非公开成员）
var _miner = null
var _crack = null
# 票 W8-03：上次攻击 tick（−100 防首击被冷却；切换快捷栏重置）+ 白盒充能倍率（测试读）
var _last_attack_tick: int = -100
var _last_mult: float = 1.0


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
	_swim_cap = _make_capsule(&"player_hitbox_swim")  # 票 W6-03
	# 票 R3-02 C2（B+）：场景路径（mc_player.tscn 子节点）优先，缺则补建（McPlayer.new() 代码路径，结果一致）
	_shape = get_node_or_null(^"Collision") as CollisionShape3D
	if _shape == null:
		_shape = CollisionShape3D.new()
		add_child(_shape)
	_shape.shape = _stand
	_camera = get_node_or_null(^"Camera") as Camera3D
	if _camera == null:
		_camera = Camera3D.new()
		add_child(_camera)
	_camera.current = true
	_apply_pose()
	_miner = _Mining.new()
	_crack = get_node_or_null(^"Crack")
	if _crack == null:
		_crack = _Crack.new()
		add_child(_crack)


# 帧序（契约 5）：_f==0 读输入 + 跳（速度 = _v×20 格/刻→格/秒）→ 每帧潜行钳位 + move_and_slide + 步高/坠落；
# _f==2 末帧 post_tick（阻力序列写回 _v）并复位
func _physics_process(_delta: float) -> void:
	if _shape == null or _camera == null:
		return
	if _dead:  # 票 W6-02：死亡早退（tick 序复位，重生后从首帧重来）
		_f = -1
		return
	_reconcile_pose()
	# 票 W6-04：非首帧（本帧 _f 将变 1 / 2）的按下沿锁存，下一刻首帧 _just_pressed 消费（见该注释）；
	# 票 R2-07 ①：动作表含 attack（触屏经典点按 / 刻中快速点击的 2 帧脉冲），消费见 _just_pressed
	if _f != -1 and Mc.input != null:
		for a: StringName in _JUST_ACTIONS:
			if Mc.input.just_pressed(a):
				_just_latched[a] = true
	_f += 1
	if _f == 0:
		_update_fluid_state()  # 票 W6-03：每刻首帧一次（get_block O(1)，不在物理帧重复）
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
		_apply_look()
	_mv_sprint_gate()
	_wish = Motor.horizontal(mv, rotation.y)
	if _eat_left > 0:  # 票 W6-01：进食中 _wish 减速 + 禁疾跑（V#25，减速在 _wish 上乘、不动 motor）
		_wish *= float(Rule.value(&"eat_slow_mult"))
		_sprint = false
	var vy_before := _v.y
	_v = Motor.pre_move(_v, {"jump": _jump, "in_water": _in_water}, _rules(), is_on_floor(), _jump_cd)
	if _v.y > vy_before and _v.y > 0:
		_jump_cd = int(Rule.value(&"jump_cooldown_ticks"))
		_exhaust(&"sprint_jump" if _sprint else &"jump")  # 票 W5-04：起跳疲劳（V#16：0.05 / 0.2）
	if _sneak and _pose_applied != &"sneak":
		pose = &"sneak"
	elif not _sneak and _pose_applied == &"sneak":
		pose = &"stand"
	# 票 W6-03 契约 3：水中（疾跑 / 潜行键）→ swim；离水退出 swim 回 sneak / stand（stand 顶头检测照旧）
	if _in_water and (_sprint or _sneak):
		pose = &"swim"
	elif not _in_water and _pose == &"swim":
		pose = &"sneak" if _sneak else &"stand"
	_reconcile_pose()


# 疾跑门槛（票 W5-04 / V#20）：sprint 按下 && hunger > sprint_hunger_min（零包缺省 0 = 不设门槛）
func _mv_sprint_gate() -> void:
	_sprint = _sprint and hunger > int(Rule.value(&"sprint_hunger_min"))


# 票 R2-01：视角——每刻首帧取走 Mc.input.look_delta()（px；读走清零）× rule look_sens（rad/px，零包 0 = 视角不动）；
# yaw 落身体 rotation.y（鼠标右移 x > 0 → 顺时针 → yaw 减）、pitch 落相机 rotation.x（鼠标上移 y < 0 → 抬头 → 加），
# 俯仰钳 ±π/2（结构极限，非玩法数值）。此前引擎无任何消费者 → 桌面鼠标 / 触屏拖动视角均不动
func _apply_look() -> void:
	var d: Vector2 = Mc.input.look_delta() * float(Rule.value(&"look_sens"))
	if d == Vector2.ZERO:
		return
	rotation.y -= d.x
	_camera.rotation.x = clampf(_camera.rotation.x - d.y, -PI * 0.5, PI * 0.5)


# ===== 票 W5-04：生存数值在线（五步结算，顺序锁死；数值全经 rule，累加经 exhaustion 钩子）=====

# 每刻（_gameplay_tick 开头）：①累加已在事件点完成 ②阈值结算 ③回复（快回 > 普回互斥）
# ④饥饿伤害 ⑤钳位；单一计时器 _food_timer，其余分支计时清零（原版 FoodData 语义）
func _survival_tick() -> void:
	_update_fluid_state()  # 票 W6-03：直推进口的刷新保证（物理帧路径已在 _f==0 刷过，幂等）
	var hunger0 := hunger
	var sat0 := _saturation
	# ② 疲劳阈值结算（while：一刻可跨多个阈值）
	var threshold := float(Rule.value(&"exhaustion_threshold"))
	if threshold > 0:
		while _exhaustion >= threshold:
			_exhaustion -= threshold
			if _saturation > 0:
				_saturation = maxf(0, _saturation - 1.0)
			else:
				hunger = maxi(0, hunger - 1)
	# ③ 回复 / ④ 饥饿伤害（分支互斥 if/elif；快回 > 普回 > 饥饿伤害）
	if bool(Rule.value(&"natural_regeneration")) and _health < 20 \
			and hunger == 20 and _saturation > 0 \
			and int(Rule.value(&"regen_fast_ticks")) > 0:
		_food_timer += 1
		if _food_timer >= int(Rule.value(&"regen_fast_ticks")):
			var cap := float(Rule.value(&"regen_fast_cap"))
			var f := minf(_saturation, cap)
			heal(f / cap)
			_exhaust(&"regen", f / cap)
			_saturation -= f
			_food_timer = 0
	elif bool(Rule.value(&"natural_regeneration")) and _health < 20 \
			and hunger >= int(Rule.value(&"regen_hunger_min")):
		_food_timer += 1
		if _food_timer >= int(Rule.value(&"regen_ticks")):
			heal(1.0)
			_exhaust(&"regen", 1.0)
			_food_timer = 0
	elif hunger == 0 and int(Rule.value(&"starve_damage_interval_ticks")) > 0:
		_food_timer += 1
		if _food_timer >= int(Rule.value(&"starve_damage_interval_ticks")):
			if _health > float(Rule.value(&"starve_min_health")):
				damage(1.0, {"kind": &"starvation"})
			_food_timer = 0
	else:
		_food_timer = 0
	# ⑤ 钳位 + 有可见变化才发 stats_changed（health 变化已由 heal/damage 发过）
	_saturation = minf(_saturation, float(hunger))
	if hunger != hunger0 or _saturation != sat0:
		stats_changed.emit(self)
	# ===== 票 W6-01：溺水结算（末段；眼格判水即计，不依赖游泳物理 W6-03）=====
	var air0 := _air
	if _head_in_water:
		if _air > 0:
			_air -= 1
		else:
			_drown_timer += 1
			var dt := int(Rule.value(&"drown_damage_ticks"))
			if dt > 0 and _drown_timer >= dt:
				damage(float(Rule.value(&"drown_damage")), {"kind": &"drowning"})
				_drown_timer = 0
	else:
		_air = int(Rule.value(&"air_max_ticks"))
		_drown_timer = 0
	if _air != air0:
		stats_changed.emit(self)


# 票 W6-03 契约 2：水中状态判定（每刻首帧一次）。眼格 = _head_in_water；脚格（+0.1 结构偏移）
# 或眼格 is_fluid = _in_water。视觉切换由 mc_world / mc_hud 每 tick 轮询本字段（T8 棘轮：不增 seam）
func _update_fluid_state() -> void:
	var head := _is_fluid(_Topo.floor_pos(eye_pos())) if Mc.world != null else false
	_head_in_water = head
	_in_water = head or (Mc.world != null \
			and _is_fluid(_Topo.floor_pos(global_position + Vector3(0, 0.1, 0))))


# 格位 is_fluid 判定（def 非 null 且 is_fluid；票 W6-03 契约 2）
func _is_fluid(pos: Vector3i) -> bool:
	if Mc.world == null:
		return false
	var st := Mc.world.get_block(pos)
	return st != null and st.def() != null and st.def().is_fluid


# 疲劳累加唯一入口：exhaustion 钩子返回值累进 _exhaustion（零包无钩子 = 不累加，R-02）
func _exhaust(action: StringName, amount := 1.0) -> void:
	var cb := Mc.hooks.get_hook(&"exhaustion")
	if cb.is_valid():
		_exhaustion += float(cb.call(amount, action, self))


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
	if _in_water:
		_fall = 0  # 票 W6-03 契约 2：入水清零（淹不摔）
	if is_on_floor() and _airborne:
		var safe := float(Rule.value(&"fall_safe_distance"))
		var dmg := ceilf(_fall - safe - 0.001)  # t3:allow 落地累计浮点误差护栏（恰 safe 格不掉血）
		if dmg > 0:
			damage(dmg, {"kind": &"fall"})
		_fall = 0
	_airborne = not is_on_floor()
	# 票 W5-04 + W6-03：疲劳按本帧水平位移米数累加——水中 swim（0.01/m，替代疾跑分支），陆地疾跑照旧
	#（wish ≠ 0 才计，被墙挡住不算）
	var xz := Vector2(global_position.x, global_position.z)
	var dxz := xz.distance_to(_prev_xz)
	_prev_xz = xz
	if _in_water:
		if dxz > 0:
			_exhaust(&"swim", dxz)
	elif _sprint and _wish != Vector3.ZERO and dxz > 0:
		_exhaust(&"sprint", dxz)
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
		# 票 W6-03 契约 1：水中分支 5 键
		"water_drag": Rule.value(&"water_drag"),
		"water_sprint_drag": Rule.value(&"water_sprint_drag"),
		"water_gravity": Rule.value(&"water_gravity"),
		"water_accel": Rule.value(&"water_accel"),
		"water_swim_up": Rule.value(&"water_swim_up"),
	}


func _input_dict() -> Dictionary:
	return {
		"jump": _jump,
		"sprint": _sprint,
		"sneak": _sneak,
		"wish_world": Vector2(_wish.x, _wish.z),
		"in_water": _in_water,  # 票 W6-03 契约 1
	}


# 钩子 damage_amount(target, amount, source)（API §3.11 签名，票 W8-03 改 3 参）→ 无敌帧内只补差值
# 且**不重置计时**（V#24：_invuln 仅在 == 0 的"新伤"置 rule("invulnerable_ticks")）→ health 钳 0–20
# → stats_changed → ≤0 发 died。返回是否实际受伤（API §3.3）
func damage(amount: float, source: Dictionary) -> bool:
	if _dead:  # 票 W6-02：死亡后 damage 无效
		return false
	if _game_mode == &"creative":  # 票 W6-02：creative 不受伤（验收 ④）
		return false
	var cb := Mc.hooks.get_hook(&"damage_amount")
	if cb.is_valid():
		amount = float(cb.call(self, amount, source))
	if amount <= 0:
		return false
	var full := amount
	if _invuln > 0:
		if amount <= _last_damage:
			return false
		amount -= _last_damage  # 无敌帧内只补差值
	_last_damage = full
	if _invuln == 0:  # V#24（票 W8-03 契约 3）：只在新伤时重置计时，补差不重置
		_invuln = int(Rule.value(&"invulnerable_ticks"))
	_health = clampf(_health - amount, 0, 20)
	if _eat_left > 0:
		_eat_left = 0  # 票 W6-01：实际受伤打断进食（原版口径），不返还
	# 票 W5-04：实际受伤 → damage:<kind> 疲劳（V#16：仅 attack / lava 等 7 类 0.1，fall/starve = 0）
	_exhaust(StringName("damage:" + String(source.get("kind", &""))))
	stats_changed.emit(self)
	if _health <= 0:
		_die()  # 票 W6-02：死亡闭环（died → player_died → 掉落/XP → death 屏）
	return true


# ===== 票 W6-02：死亡 / 掉落 / 重生（顺序锁死：_dead 先置真再发事件——handler 内 damage 无效）=====

# 致命伤收尾：置门 + 清速度/进食 → died → player_died（McHUD 订阅此事件开 death 屏）→ death_penalty 钩子
# 偏差（记票尾）：death 屏改由 McHUD 订阅 player_died 开、player_respawned 关（HUD 只收"状态→显示"事件，P2），
# 本文件不再调 Mc.hud._open_screen / _close_screen_id（T8 棘轮：mc_player.gd 基线 2 不得增）
func _die() -> void:
	_dead = true
	_eat_left = 0
	_v = Vector3.ZERO
	velocity = Vector3.ZERO
	died.emit(self)
	Mc.events.emit(&"player_died", [self])
	_apply_death_penalty()


# death_penalty 钩子（API §3.11）：{drop_inventory, xp}；缺省 {true, 1.0}
# 掉落点 = 玩家位置 + (0, 1, 0) 结构偏移；XP 球 v = roundi(min(等级×per_level, cap) × penalty.xp)
func _apply_death_penalty() -> void:
	var cb := Mc.hooks.get_hook(&"death_penalty")
	var pen: Dictionary = {"drop_inventory": true, "xp": 1.0}  # API §3.11 缺省
	if cb.is_valid():
		pen = cb.call(self)
	if bool(pen.get("drop_inventory", true)):
		var drop := global_position + Vector3(0, 1, 0)  # t3:allow (0,1,0) = 掉落结构偏移（票 W6-02 契约 2）
		for i in range(_inventory.size):
			var stack := _inventory.get_slot(i)
			if stack.is_empty():
				continue
			Mc.entities.spawn(&"mc:item", drop, {
				"stack": {"item_id": String(stack.item_id), "count": stack.count,
					"data": stack.data.duplicate()},
				"thrown": false,
			})
			_inventory.set_slot(i, McStack.new())  # → 空栈
	var v := roundi(minf(float(_xp_level) * float(Rule.value(&"death_xp_per_level")),
		float(Rule.value(&"death_xp_cap"))) * float(pen.get("xp", 1.0)))
	if v >= 1:
		Mc.entities.spawn(&"mc:xp_orb", global_position + Vector3(0, 1, 0), {"value": v})
		_xp_level = 0  # 票 W6-02 验收 ⑤：倍率 0 → 不出球、等级保留（验收口径优先于「恒归零」）
		_xp_points = 0
	stats_changed.emit(self)


func heal(amount: float) -> void:
	_health = clampf(_health + amount, 0, 20)
	stats_changed.emit(self)


# 票 W6-01 契约 2：增量语义（钳 ≤ 20 / ≤ hunger）；进食不增疲劳（V#17）
func feed(p_hunger: int, p_saturation: float) -> void:
	hunger = mini(20, hunger + p_hunger)
	_saturation = minf(float(hunger), _saturation + p_saturation)
	stats_changed.emit(self)


# 曲线 rule("xp_level_curve") 空 = 不升级；非空按阈值逐级扣减
func add_xp(points: int) -> void:
	_xp_points += points
	var curve_v: Variant = Rule.value(&"xp_level_curve")
	var curve: Array = curve_v if curve_v is Array else []
	while _xp_level < curve.size() and _xp_points >= int(curve[_xp_level]):
		_xp_points -= int(curve[_xp_level])
		_xp_level += 1
	stats_changed.emit(self)


# 两射线取近：world DDA（reach_block 球）merge entities 原生（reach_entity 圆柱）
# 票 W6-04 端到端暴露：实体射线排除方块层（~LAYER_BLOCK）——此前 layers=-1 连区块 StaticBody 一起查，破坏后方块
# 网格重建前碰撞体仍在 → 物理射线回"空气格 block 命中"压过 DDA（实测砍树第二格射线打到已破树叶格）；方块命中权威归 DDA
func look_target() -> McRayHit:
	var eye := eye_pos()
	var look := -_camera.global_basis.z
	var rb := float(Rule.value(&"reach_block"))
	var re := float(Rule.value(&"reach_entity"))
	var bh := Mc.world.raycast(eye, look, rb)
	var eh := Mc.entities.raycast(eye, look, re, ~McEntities.LAYER_BLOCK)
	return RayMerge.merge(bh, eh, rb, re, eye)


# 近战攻击（票 W8-03 契约 2，签名不变 -> float；数值全经 rule，引擎零原版数字）：
# ① look_target 无实体 → 挥空（进冷却，与 Java 一致）return 0；② T = 20/attack_speed（<=0 → 0 零包无冷却）
# → mult = Combat.cooldown_mult；③ crit → dmg = base × mult × (crit ? crit_multiplier : 1)；
# ④ kb = 眼→命中点方向击退向量（疾跑且充能 > crit_charge_mult 加成，命中后取消疾跑）；
# ⑤ dealt = hit.entity.damage(...)，假（无敌帧免疫）→ 不扣耐久 return 0；⑥ 工具命中扣耐久（from_hit）；
# ⑦ 疲劳 attack 累加点；⑧ 返回名义伤害 dmg（偏差记票尾：damage() 无"实际扣除量"返回值，名义口径 API §3.3）
func attack() -> float:
	var now := Mc.clock.tick_count
	var t := now - _last_attack_tick
	var stack := inventory.get_slot(selected_slot)
	var idef: McItemDef = null
	if not stack.is_empty() and Mc.items.has(stack.item_id):
		idef = Mc.items.get_def(stack.item_id)
	var tool: Dictionary = idef.tool if idef != null else {}
	var speed_v: Variant = tool.get("attack_speed")
	var speed := float(speed_v) if speed_v != null else float(Rule.value(&"hand_attack_speed"))
	var T := float(20) / speed if speed > 0.0 else 0.0  # t3:allow 20 = 每 20 tick 1 秒（20 Hz 刻结构常量，票 W8-03）
	var cd: Dictionary = Rule.value(&"attack_cooldown")
	var mult := _Combat.cooldown_mult(t, T, cd)
	_last_attack_tick = now
	_last_mult = mult
	var hit := look_target()
	if hit == null or hit.entity == null:
		return 0.0
	var base_v: Variant = tool.get("attack_damage")
	var base := float(base_v) if base_v != null else float(Rule.value(&"hand_attack_damage"))
	var charge: Dictionary = {"crit_charge_mult": Rule.value(&"crit_charge_mult")}
	var crit := _Combat.is_crit(is_on_floor(), _v.y, mult, _sprint, _in_water, charge)
	var dmg := base * mult * (float(Rule.value(&"crit_multiplier")) if crit else 1.0)
	var bonus := float(Rule.value(&"sprint_knockback_bonus")) \
		if _sprint and mult > float(charge["crit_charge_mult"]) else 0.0
	var kb := _Combat.knockback_vec(hit.position - eye_pos(), Rule.value(&"knockback"), bonus)
	if bonus > 0.0:
		_sprint = false  # 疾跑命中 → 取消疾跑（V#23）
	var src := {"kind": &"attack", "attacker": self, "knockback": kb, "crit": crit}
	var dealt: bool = hit.entity.damage(dmg, src)
	if not dealt:
		return 0.0  # 无敌帧免疫 → 不扣耐久、无疲劳（验收 ③ 反向）
	if idef != null and idef.durability > 0 and inventory.get_slot(selected_slot) == stack:
		_Break.apply_durability(self, stack, [], true)  # 票 W8-03：from_hit 分支（无 drops 门 / 无 mine 疲劳）
	_exhaust(&"attack", 1.0)
	return dmg


func teleport(pos: Vector3) -> void:
	global_position = pos
	_v = Vector3.ZERO
	velocity = Vector3.ZERO
	_fall = 0
	_prev_xz = Vector2(pos.x, pos.z)  # 票 W5-04：传送后疾跑位移从新位置起算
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


# 票 W6-02 契约 3：世界出生点满状态复活 → respawned / player_respawned（McHUD 订阅此事件关 death 屏）→ stats_changed
func request_respawn() -> void:
	_dead = false
	teleport(Mc.world.spawn_point)
	_health = 20
	hunger = 20
	_saturation = float(Rule.value(&"respawn_saturation"))
	_air = int(Rule.value(&"air_max_ticks"))
	_exhaustion = 0
	_food_timer = 0
	_drown_timer = 0
	_invuln = 0
	respawned.emit(self)
	Mc.events.emit(&"player_respawned", [self])
	stats_changed.emit(self)


func _save_dict() -> Dictionary:
	return {
		"health": _health,
		"hunger": hunger,
		"air": _air,
		"saturation": _saturation,
		"exhaustion": _exhaustion,
		"xp_level": _xp_level,
		"xp_points": _xp_points,
		"selected_slot": _selected_slot,
		"pose": String(_pose_applied),
		"pos": [global_position.x, global_position.y, global_position.z],
		"inventory": _inventory._to_array(),
	}


func _load_dict(d: Dictionary) -> void:
	_health = float(d.get("health", 20))
	hunger = int(d.get("hunger", 20))
	_air = int(d.get("air", 20))
	_saturation = float(d.get("saturation", 0))
	_exhaustion = float(d.get("exhaustion", 0))
	_xp_level = int(d.get("xp_level", 0))
	_xp_points = int(d.get("xp_points", 0))
	_selected_slot = clampi(int(d.get("selected_slot", 0)), 0, _HOTBAR_N - 1)
	var pos_a: Array = d.get("pos", [])
	if pos_a.size() == 3:
		teleport(Vector3(float(pos_a[0]), float(pos_a[1]), float(pos_a[2])))
	var inv_a: Variant = d.get("inventory")
	if inv_a is Array:
		_inventory._from_array(inv_a)
		stats_changed.emit(self)


# pose 形状应用（物理帧只做形状应用；校验 / 拒绝已搬进 pose setter——票 W4-05 契约 3）
func _reconcile_pose() -> void:
	if _pose == _pose_applied:
		return
	_pose_applied = _pose
	_apply_pose()


func _apply_pose() -> void:
	if _shape == null or _camera == null:
		return
	var cap := _stand
	if _pose_applied == &"sneak":
		cap = _sneak_cap
	elif _pose_applied == &"swim":
		cap = _swim_cap  # 票 W6-03 契约 3
	_shape.shape = cap
	_shape.position = Vector3(0, cap.height / 2, 0)
	_camera.position = Vector3(0, _eye_height(), 0)


func _eye_height() -> float:
	var v: Variant = Rule.value(StringName("eye_height_" + String(_pose_applied)))
	return float(v)


func _make_capsule(key: StringName) -> CapsuleShape3D:
	var v: Variant = Rule.value(key)
	# 偏差记票尾（W6-03）：vanilla 经 rules.json 注入的 hitbox 为 JSON 数组，规则钩子原样返回 →
	# 补 Array→Vector2 归一（否则 swim 胶囊回落零包缺省 1.0 高，票面「height ≈ 0.6」必红）
	var hb: Vector2 = v if v is Vector2 \
			else (Vector2(v[0], v[1]) if v is Array and v.size() == 2 else Rule._DEFAULTS[key])
	var cap := CapsuleShape3D.new()
	cap.radius = hb.x / 2
	cap.height = hb.y
	return cap


func _half_width() -> float:
	return _shape.shape.radius


# ===== W2-04：挖掘 / 放置（每 tick 一次，tick 首帧） =====

# 快捷栏格数（结构常量，非玩法数值；t3:allow 票 W3-02 契约 6）
const _HOTBAR_N := 9

# 票 W6-04：经 just_pressed 读取的动作表（use / drop / hotbar_1…9）；非首帧按下沿锁存 + 首帧消费
# 票 R2-07 ①：加 attack——触屏经典点按 / 快速点击的 attack 只是 2 帧脉冲，落在刻中即丢
const _JUST_ACTIONS: Array[StringName] = [&"use", &"drop", &"attack",
	&"hotbar_1", &"hotbar_2", &"hotbar_3", &"hotbar_4", &"hotbar_5", &"hotbar_6", &"hotbar_7", &"hotbar_8", &"hotbar_9"]


# 本刻首帧按下沿：本帧 just_pressed，或本刻非首帧锁存（消费一次即摘）。
# 票 R2-07 ①：锁存消费不再要求 is_pressed 仍真——触屏点按只写 _touch_once 脉冲、不写 _touch_held，经典点按 attack 的
# 2 帧保持也在消费刻前到期，「仍按住」检查把整枚点按吞掉。不穿透开屏由入口保证：阻断期 McInput.just_pressed 恒假、
# _touch_input 早退不写脉冲、_set_blocked(true) 清触控态 ⇒ 阻断期不会产生锁存（T8：本文件不读 Mc.input._blocked）
func _just_pressed(action: StringName) -> bool:
	if Mc.input == null:
		return false
	if Mc.input.just_pressed(action):
		_just_latched.erase(action)
		return true
	if _just_latched.has(action):
		_just_latched.erase(action)
		return true
	return false


# 攻击按住 → 挖掘步进（换目标/松开清零、裂纹、破坏结算）；use 按下 → 放置校验链
func _gameplay_tick() -> void:
	if _dead:  # 票 W6-02：死亡跳过玩法 tick
		return
	if _game_mode != &"creative":
		_survival_tick()  # 票 W5-04：生存结算每刻先跑（creative 跳过——票 W6-02 验收 ④）
	_hotbar_tick()
	_eat_tick()  # 票 W6-01：进食状态机（生存 tick 之后、use 分支之前；> 0 时下方 use 跳过）
	if Mc.world == null or _miner == null:
		return
	# 票 R2-07 ①：按住（长按连挖）或本刻首帧的 attack 按下沿（触屏经典点按 / 刻中快速点击，经 _JUST_ACTIONS 锁存到此刻）
	var held := Mc.input != null and (Mc.input.is_pressed(&"attack") or _just_pressed(&"attack"))
	var use := _just_pressed(&"use") and _eat_left == 0  # 互斥：吃时不放置/不开屏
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


# ===== 票 W6-01：进食状态机（按住 use 计 eat_ticks；松手 / 换格 / 换物 / 阻断 / 受伤取消，不返还不扣物）=====
func _eat_tick() -> void:
	if Mc.input == null:
		return
	var estack := inventory.get_slot(selected_slot)
	var edef: McItemDef = null
	if not estack.is_empty() and Mc.items.has(estack.item_id):
		edef = Mc.items.get_def(estack.item_id)
	var is_food := edef != null and edef.food != Vector2.ZERO
	# 阻断（HUD 开屏）不另查 _blocked：is_pressed 阻断时恒 false ⇒ 不开吃 / 已吃必取消（T8 seam 免命中）
	var can_eat := is_food and hunger < 20
	if _eat_left == 0 and Mc.input.is_pressed(&"use") and can_eat:
		var ticks := int(Rule.value(&"eat_ticks"))
		if ticks > 0:  # 0 ⇒ 不开吃（零包缺省）
			_eat_left = ticks
			_eat_slot = selected_slot
			_eat_id = estack.item_id
	if _eat_left > 0:
		var cancel := not Mc.input.is_pressed(&"use") or selected_slot != _eat_slot \
				or estack.is_empty() or estack.item_id != _eat_id
		if cancel:
			_eat_left = 0  # 中途取消：不返还、不扣物品
		else:
			_eat_left -= 1
			if _eat_left == 0:
				feed(int(edef.food.x), edef.food.y)
				inventory.set_slot(_eat_slot, estack.with_count(estack.count - 1))  # 0 → 空栈
				_eat_slot = -1
				_eat_id = &""


# use 消费流程（票 W3-03 契约 3）：返回 true = 已消费（不放置）。
# ① 潜行中跳过开屏 / 钩子；② 目标方块 / 流体 def.screen 非空 → HUD 开屏（bind 容器）；
# ③ use_block 钩子赢家为 true → 消费；④ 否则放置校验链（W2-04 不动）
func _try_use(hit: McRayHit) -> bool:
	if not _sneak:
		if hit != null and (hit.hit_kind == &"block" or hit.hit_kind == &"fluid") \
				and hit.block != null:
			var sdef := (hit.block as McBlockState).def()
			if sdef != null and sdef.screen != &"":
				# 票 W5-03 唯一改动：传命中格 pos（熔炉屏按 pos 过滤 furnace_progress）
				Mc.hud._open_screen(sdef.screen, Mc.world.get_container(hit.block_pos), hit.block_pos)
				return true
		var cb := Mc.hooks.get_hook(&"use_block")
		if cb.is_valid() and bool(cb.call(hit.block_pos, hit.block, self,
				inventory.get_slot(selected_slot))):
			return true
	return _try_place(hit)


# break_ticks.ctx（engine-api §3.11 键表）：水下 = 眼格 is_fluid（票 W6-03 契约 7 复用 _head_in_water 字段）
func _mine_ctx() -> Dictionary:
	return {
		"is_underwater": _head_in_water,
		"is_on_ground": is_on_floor(),
		"haste": 0,
		"mining_fatigue": 0,
	}


func _update_crack(hit: McRayHit, stage: int) -> void:
	if hit != null and hit.hit_kind == &"block" and stage > 0:
		_crack.update_overlay(hit.block_pos, stage)
	else:
		_crack.hide_overlay()


# 破坏（契约 5 / 票 W4-05 契约 1）：只剩 edit(player_break)；掉落 / 经验 / 耐久结算
# 收进 Mc.world.edit() 的下一 tick 结算（_flush_edits 按 cause 调 BreakSettlement）
func _break_block(hit: McRayHit) -> void:
	Mc.world.edit(hit.block_pos, McBlockState.new(), &"player_break")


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
		if _just_pressed(StringName("hotbar_" + str(k))):
			selected_slot = k - 1
	if _just_pressed(&"drop"):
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
