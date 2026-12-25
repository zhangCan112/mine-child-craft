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
const _Fluid := preload("res://mc_engine/internal/fluid_engine.gd")
const _CameraRig := preload("res://mc_engine/internal/player_camera.gd")
const _PlayerModel := preload("res://mc_engine/internal/player_model.gd")
const _EnvDmg := preload("res://mc_engine/internal/environment_damage.gd")
const _StatusEffects := preload("res://mc_engine/internal/status_effects.gd")
const _EquipCombat := preload("res://mc_engine/internal/equipment_combat.gd")
const _MountBreed := preload("res://mc_engine/internal/mount_breed.gd")
const _FarmingBed := preload("res://mc_engine/internal/farming_bed.gd")
const _LayerDefs := preload("res://mc_engine/internal/layer_defs.gd")
const _XpUtil := preload("res://mc_engine/internal/xp_util.gd")
const _PlayerAudio := preload("res://mc_engine/internal/player_audio.gd")
const _Enchant := preload("res://mc_engine/internal/enchant_engine.gd")
const _NightVision := preload("res://mc_engine/internal/night_vision.gd")
const _BlockUpdates := preload("res://mc_engine/internal/block_updates.gd")

const _PortalRuntime := preload("res://mc_engine/internal/portal_runtime.gd")
const _RedstoneRuntime := preload("res://mc_engine/internal/redstone_runtime.gd")
const _Vibrations := preload("res://mc_engine/internal/vibrations.gd")
const _Rails := preload("res://mc_engine/internal/automation_rails.gd")
const _ElytraBosses := preload("res://mc_engine/internal/elytra_bosses.gd")

signal died(player)
signal respawned(player)
signal stats_changed(player)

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
		if Mc.clock != null:
			_last_attack_tick = Mc.clock.tick_count
	get:
		return _selected_slot
var inventory: McInventory:
	get:
		return _inventory
var vehicle: Node3D:
	get:
		return _vehicle if _vehicle != null and is_instance_valid(_vehicle) else null

var pose: StringName:
	set(v):
		if v == _pose:
			return
		if v == &"stand" and (_pose == &"sneak" or _pose == &"crawl") \
				and _shape != null and _stand != null:
			_shape.shape = _stand
			_shape.position = Vector3(0, _stand.height / 2, 0)
			if test_move(global_transform, Vector3.ZERO):
				_apply_pose()
				return
		_pose = v
	get:
		return _pose

var _health: float = 20
var _air: int = 20
var _saturation: float = 0
var _exhaustion: float = 0
var _xp_level: int = 0
var _xp_points: int = 0
var _selected_slot: int = 0
var _inventory: McInventory = McInventory.new(20 * 2 + 1, 16 * 2 + 4)
var _pose: StringName = &"stand"
var _vehicle: Node3D = null
var _effects: Dictionary = {}
var _effect_mods: Dictionary = {}
var _absorption: float = 0.0
var _shield_blocking: bool = false

var _pose_applied: StringName = &"stand"
var _v: Vector3 = Vector3.ZERO
var _f: int = -1
var _jump: bool = false
var _sprint: bool = false
var _sneak: bool = false
var _wish: Vector3 = Vector3.ZERO
var _jump_cd: int = 0
var _fall: float = 0
var _prev_y: float = 0
var _prev_valid: bool = false
var _airborne: bool = false
var _invuln: int = 0
var _last_damage: float = 0
var _food_timer: int = 0
var _eat_left: int = 0
var _eat_slot: int = -1
var _eat_id: StringName = &""
var _use_charge_ticks: int = 0
var _use_charge_slot: int = -1
var _use_consumed: bool = false
var _drown_timer: int = 0
var _dead: bool = false
var _game_mode: StringName = &"survival"
var _prev_xz: Vector2 = Vector2.ZERO
var _motion: Vector3 = Vector3.ZERO

var _just_latched: Dictionary = {}
var _shape: CollisionShape3D = null
var _stand: CapsuleShape3D = null
var _sneak_cap: CapsuleShape3D = null
var _swim_cap: CapsuleShape3D = null
var _crawl_cap: CapsuleShape3D = null
var _camera: Camera3D = null

var _in_water: bool = false
var _head_in_water: bool = false

var _miner = null
var _audio = null
var _crack = null

var _last_attack_tick: int = -100
var _last_mult: float = 1.0

var _flying: bool = false
var _gliding: bool = false
var _glide_wear_ticks: int = 0
var _fly_tap_left: int = 0
var _view_mode: int = 0
var _cam_pitch: float = 0
var _fov_base: float = 0.0
var _fire_ticks: int = 0
var _env_ticks: int = 0
var _env_kind: StringName = &""
var _snow_ticks: int = 0
var _on_climbable: bool = false
var _body: Node3D = null
var _body_swing: float = 0
var _body_last: Vector3 = Vector3.ZERO
var _body_leg_l: Node3D = null
var _body_leg_r: Node3D = null
var _body_arm_l: Node3D = null
var _body_arm_r: Node3D = null
var _gm_sub: int = -1
var _slept_sub: int = -1
var _world_sub: int = -1
var _respawn_hold: bool = false
var _respawn_wait_id: int = 0

func _ready() -> void:
	motion_mode = CharacterBody3D.MOTION_MODE_GROUNDED
	up_direction = Vector3.UP
	floor_snap_length = 0.1
	max_slides = 6
	slide_on_ceiling = false
	floor_block_on_wall = true
	safe_margin = 0.001
	collision_layer = McEntities.LAYER_PLAYER
	collision_mask = McEntities.LAYER_BLOCK | McEntities.LAYER_ENTITY
	_stand = _make_capsule(&"player_hitbox_stand")
	_sneak_cap = _make_capsule(&"player_hitbox_sneak")
	_swim_cap = _make_capsule(&"player_hitbox_swim")
	_crawl_cap = _make_capsule(&"player_hitbox_crawl")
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
	set_meta(&"game_mode", String(_game_mode))
	_apply_pose()
	_miner = _Mining.new()
	_audio = _PlayerAudio.new()
	_crack = get_node_or_null(^"Crack")
	if _crack == null:
		_crack = _Crack.new()
		add_child(_crack)
	_body = get_node_or_null(^"Body") as Node3D
	if _body == null:
		_body = _PlayerModel.build()
		add_child(_body)
	_body.visible = false
	_body_leg_l = _body.get_node_or_null(^"leftLeg") as Node3D
	_body_leg_r = _body.get_node_or_null(^"rightLeg") as Node3D
	_body_arm_l = _body.get_node_or_null(^"leftArm") as Node3D
	_body_arm_r = _body.get_node_or_null(^"rightArm") as Node3D
	_body_last = global_position
	if Mc.events != null:
		_gm_sub = Mc.events.on(&"mc:set_gamemode", _on_set_gamemode)
		_slept_sub = Mc.events.on(&"player_slept", _on_player_slept)
		_world_sub = Mc.events.on(&"world_ended", _on_world_ended)

func _exit_tree() -> void:
	if _gm_sub >= 0 and Mc.events != null:
		Mc.events.off(_gm_sub)
		_gm_sub = -1
	if _slept_sub >= 0 and Mc.events != null:
		Mc.events.off(_slept_sub)
		_slept_sub = -1
	if _world_sub >= 0 and Mc.events != null:
		Mc.events.off(_world_sub)
		_world_sub = -1

func _on_world_ended(_args: Array = []) -> void:
	_respawn_wait_id += 1
	_respawn_hold = false

func _on_player_slept(who, bed_pos: Vector3i) -> void:
	if who != self:
		return
	set_meta(&"bed_pos", bed_pos)

func _on_set_gamemode(target, mode: StringName) -> void:
	if target != self:
		return
	if mode != &"survival" and mode != &"creative":
		return
	_game_mode = mode
	set_meta(&"game_mode", String(mode))
	if _game_mode != &"creative":
		_flying = false
		_fly_tap_left = 0

func _physics_process(_delta: float) -> void:
	if _shape == null or _camera == null:
		return
	if _dead:
		_f = -1
		return
	if _respawn_hold:
		_f = -1
		_v = Vector3.ZERO
		velocity = Vector3.ZERO
		_update_camera()
		_update_body()
		return
	_reconcile_pose()
	if _f != -1 and Mc.input != null:
		for a: StringName in _JUST_ACTIONS:
			if Mc.input.just_pressed(a):
				_just_latched[a] = true
	_f += 1
	if _f == 0:
		_update_fluid_state()
		_pre_move()
		_gameplay_tick()
	var riding := _vehicle != null and is_instance_valid(_vehicle)
	if riding:
		_v = Vector3.ZERO
		_fall = 0
		velocity = Vector3.ZERO
	else:
		velocity = _v * 20
		_sneak_clamp()
		_motion = velocity
		move_and_slide()
		_post_frame()
	_update_camera()
	_update_body()
	if _f == 2:
		if not riding:
			var inp := _input_dict()
			inp["hit_ceiling"] = is_on_ceiling()
			_v = Motor.post_tick(_v, inp, _rules(), is_on_floor())
			_glide_tick()
		_f = -1
		_jump_cd = maxi(0, _jump_cd - 1)
		if _invuln > 0:
			_invuln -= 1

func _pre_move() -> void:
	var mv := Vector2.ZERO
	_jump = false
	_sprint = false
	_sneak = false
	_gliding = false
	var tapped := false
	if Mc.input != null:
		mv = Mc.input.move_vector()
		_jump = Mc.input.is_pressed(&"jump")
		_sprint = Mc.input.is_pressed(&"sprint")
		_sneak = Mc.input.is_pressed(&"sneak")
		tapped = _just_pressed(&"jump")
		_apply_look()
	_fly_gate(tapped)
	if _vehicle != null and is_instance_valid(_vehicle):
		if _sneak:
			dismount()
		else:
			_v = Vector3.ZERO
			_drive_mount(mv)
		return
	_mv_sprint_gate()
	_on_climbable = not _flying and _is_on_climbable()
	_wish = Motor.horizontal(mv, rotation.y)
	if _eat_left > 0:
		_wish *= float(Rule.value(&"eat_slow_mult"))
		_sprint = false
	_flow_push()
	var vy_before := _v.y
	_v = Motor.pre_move(_v, {"jump": _jump, "in_water": _in_water, "flying": _flying},
		_rules(), is_on_floor(), _jump_cd)
	_gliding = _can_glide()
	if bool(_effect_mods.get("slow_fall", false)) and _v.y < 0.0:
		_v.y = maxf(_v.y, -(0.05 + 0.05 / 2))
	if _v.y > vy_before and _v.y > 0:
		_jump_cd = int(Rule.value(&"jump_cooldown_ticks"))
		_exhaust(&"sprint_jump" if _sprint else &"jump")
	pose = _desired_pose()
	_reconcile_pose()

func _mv_sprint_gate() -> void:
	_sprint = _sprint and hunger > int(Rule.value(&"sprint_hunger_min"))

func _drive_mount(mv: Vector2) -> void:
	var jump := _jump and _vehicle is CharacterBody3D \
			and (_vehicle as CharacterBody3D).is_on_floor()
	var wdir := Motor.horizontal(mv, rotation.y)
	var drv := _MountBreed.drive_vehicle(self, _vehicle, Vector2(wdir.x, wdir.z),
		jump, _in_water)
	if _vehicle is McEntity:
		var ent := _vehicle as McEntity
		ent.data["ride_drive"] = drv
		ent.data["ride_yaw"] = rotation.y

func _is_on_climbable() -> bool:
	var tags_v: Variant = Rule.value(&"climbable_tags")
	if not (tags_v is Array) or (tags_v as Array).is_empty():
		return false
	if Mc.world == null:
		return false
	var feet := _Topo.floor_pos(global_position)
	var chest := feet + Vector3i(0, 1, 0)
	for cell: Vector3i in [feet, chest]:
		var st := Mc.world.get_block(cell)
		if st == null or st.def() == null:
			continue
		for t: StringName in tags_v:
			if (st.def() as McBlockDef).tags.has(t):
				return true
	return false

func _ground_slipperiness() -> float:
	if Mc.world == null:
		return 0
	var slip_v: Variant = Rule.value(&"block_slipperiness")
	if not (slip_v is Dictionary):
		return 0
	var slip: Dictionary = slip_v
	if slip.is_empty():
		return 0
	var cell := _Topo.floor_pos(global_position - Vector3(0, 1.0 / 16, 0))
	var st := Mc.world.get_block(cell)
	if st == null or st.is_air() or st.def() == null:
		return 0
	var did := String((st as McBlockState).def_id)
	for k: Variant in slip:
		if String(k) == did:
			return float(slip[k])
	return 0

func _low_space() -> bool:
	if _in_water or Mc.world == null:
		return false
	var st := Mc.world.get_block(_Topo.floor_pos(global_position + Vector3(0, 1, 0)))
	if st == null or st.def() == null:
		return false
	var d := st.def()
	if d.is_fluid or d.hitbox != "full" or d.light_opacity < 15:
		return false
	return not _can_fit(_stand) and _can_fit(_crawl_cap)

func _can_stand() -> bool:
	return _can_fit(_stand)

func _can_fit(cap: CapsuleShape3D) -> bool:
	if _shape == null or cap == null:
		return true
	_shape.shape = cap
	_shape.position = Vector3(0, cap.height / 2, 0)
	var blocked := test_move(global_transform, Vector3.ZERO)
	_apply_pose()
	return not blocked

func _desired_pose() -> StringName:
	if _in_water:
		if _sprint or _sneak:
			return &"swim"
		return _pose
	if _pose == &"swim":
		return &"sneak" if _sneak else &"stand"
	if _low_space():
		return &"crawl"
	if _pose_applied == &"crawl" and not _can_stand():
		return &"crawl"
	if _sneak:
		return &"sneak"
	return &"stand"

func _apply_look() -> void:
	var d: Vector2 = Mc.input.look_delta() * float(Rule.value(&"look_sens"))
	if d == Vector2.ZERO:
		return
	rotation.y -= d.x
	var base := _live_pitch()
	_cam_pitch = clampf(base - d.y, -PI * 0.5, PI * 0.5)
	if _view_mode != 2:
		_camera.rotation.x = _cam_pitch

func _fly_gate(tapped: bool) -> void:
	var win := int(Rule.value(&"creative_double_jump_ticks"))
	if _game_mode != &"creative" or win <= 0:
		_flying = false
		_fly_tap_left = 0
		return
	if tapped:
		if _fly_tap_left > 0:
			_flying = not _flying
			_fly_tap_left = 0
			if _flying:
				_v.y = 0
		else:
			_fly_tap_left = win
	elif _fly_tap_left > 0:
		_fly_tap_left -= 1
	if _flying:
		_fall = 0

func _can_glide() -> bool:
	if _flying or _in_water or _on_climbable or _v.y >= 0 or is_on_floor():
		return false
	return _glider_usable()

func _glider_usable() -> bool:
	var want := StringName(String(Rule.value(&"elytra_item")))
	if want == &"":
		return false
	var chest := inventory.get_slot(_ARMOR_FIRST + 1)
	if chest == null or chest.is_empty() or chest.item_id != want:
		return false
	if not Mc.items.has(chest.item_id):
		return true
	var max_dur := Mc.items.get_def(chest.item_id).durability
	return max_dur <= 0 or int(chest.data.get("damage", 0)) < max_dur - 1

func _glide_tick() -> void:
	if not _gliding:
		_glide_wear_ticks = 0
		return
	_v = _ElytraBosses.step_glide(_v, _live_pitch(), rotation.y, {
		"elytra_glide_drag": Rule.value(&"elytra_glide_drag"),
		"elytra_lift_factor": Rule.value(&"elytra_lift_factor"),
	})
	var sink := float(Rule.value(&"elytra_max_sink"))
	if sink > 0:
		_v.y = maxf(_v.y, -sink)
	_fall = 0
	_glide_wear_ticks += 1
	var every := int(Rule.read(&"elytra_glide_wear_ticks", 0))
	if every <= 0 or _glide_wear_ticks < every:
		return
	_glide_wear_ticks = 0
	var wear := int(Rule.read(&"elytra_glide_wear", 0))
	if wear > 0 and _glider_usable():
		_hurt_stack(_ARMOR_FIRST + 1, wear)

func _firework_glide() -> bool:
	if not _gliding:
		return false
	var want := StringName(String(Rule.value(&"elytra_boost_item")))
	if want == &"":
		return false
	var stack := inventory.get_slot(selected_slot)
	if stack == null or stack.is_empty() or stack.item_id != want:
		return false
	_v = _ElytraBosses.apply_firework_boost(_v, _look_dir(), {
		"elytra_firework_boost": Rule.value(&"elytra_firework_boost")})
	_consume_held(stack)
	return true

func _flow_push() -> void:
	if Mc.world == null or _flying:
		return
	var feet_cell := _Topo.floor_pos(global_position)
	if Mc.world.fluid_level(feet_cell) < 0:
		return
	var flow := _Fluid.flow_vector(feet_cell)
	_v.x += flow.x
	_v.z += flow.z

func _live_pitch() -> float:
	if _view_mode != 2:
		_cam_pitch = _camera.rotation.x
	return _cam_pitch

func _look_dir() -> Vector3:
	return Basis(Vector3.UP, rotation.y) * Basis(Vector3.RIGHT, _live_pitch()) \
		* Vector3(0, 0, -1)

func _update_camera() -> void:
	if _view_mode == 2:
		_camera.rotation = Vector3(-_cam_pitch, PI, 0)
	else:
		_cam_pitch = _camera.rotation.x
		_camera.rotation = Vector3(_cam_pitch, 0, 0)
	var off := _CameraRig.eye_offset(_view_mode, -_look_dir(), _ray_dist)
	_camera.global_position = eye_pos() + off
	_update_fov()

func _update_fov() -> void:
	if _fov_base <= float(0):
		_fov_base = _camera.fov
	var base := float(Rule.value(&"camera_fov"))
	if base > float(0):
		_fov_base = base
	var add := float(Rule.value(&"sprint_fov_add"))
	var target := _fov_base + (add if _sprint else float(0))
	var k := clampf(float(Rule.value(&"fov_lerp")), 0, 1.0)
	_camera.fov = _camera.fov + (target - _camera.fov) * k

func _ray_dist(dir: Vector3, far: float) -> float:
	if Mc.world == null:
		return -1.0
	var eye := eye_pos()
	var hit := Mc.world.raycast(eye, dir, far)
	if hit == null or hit.hit_kind != &"block":
		return -1.0
	return eye.distance_to(hit.position)

func _update_body() -> void:
	if _body == null:
		return
	_body.visible = _view_mode != 0
	var d := global_position - _body_last
	_body_last = global_position
	if not _body.visible:
		return
	var step := Vector2(d.x, d.z).length()
	if step <= 0:
		return
	var per := float(Rule.value(&"limb_swing_per_block"))
	var amp := float(Rule.value(&"limb_swing_amp"))
	if per <= 0 or amp <= 0:
		return
	_body_swing += step * per
	var swing := sin(_body_swing) * amp
	var ratio := float(16) / 20
	if _body_leg_l != null:
		_body_leg_l.rotation.x = swing
	if _body_leg_r != null:
		_body_leg_r.rotation.x = -swing
	if _body_arm_l != null:
		_body_arm_l.rotation.x = -swing * ratio
	if _body_arm_r != null:
		_body_arm_r.rotation.x = swing * ratio

func _survival_tick() -> void:
	_update_fluid_state()
	_exhaustion += float(_effect_mods.get("hunger_exhaust", 0))
	var hunger0 := hunger
	var sat0 := _saturation
	var threshold := float(Rule.value(&"exhaustion_threshold"))
	if threshold > 0:
		while _exhaustion >= threshold:
			_exhaustion -= threshold
			if _saturation > 0:
				_saturation = maxf(0, _saturation - 1.0)
			else:
				hunger = maxi(0, hunger - 1)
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
	_saturation = minf(_saturation, float(hunger))
	if hunger != hunger0 or _saturation != sat0:
		stats_changed.emit(self)
	var air0 := _air
	if _head_in_water:
		if bool(_effect_mods.get("water_breathing", false)):
			_air = int(Rule.value(&"air_max_ticks"))
			_drown_timer = 0
		elif _air > 0:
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
	_effects_tick()
	_env_tick()

func _effects_tick() -> void:
	var nv_before := bool(_effect_mods.get("night_vision", false))
	var shield_before := _absorption
	var tn := int(Mc.clock.tick_count) if Mc.clock != null else 0
	_effect_mods = _StatusEffects.tick_host(_effects, self, tn, true)
	if float(_effect_mods.get("absorption", 0.0)) <= 0.0:
		_absorption = 0.0
	var nv := bool(_effect_mods.get("night_vision", false))
	if nv != nv_before:
		_NightVision.apply(nv)
	if _absorption != shield_before:
		stats_changed.emit(self)

func _env_tick() -> void:
	if Mc.world == null:
		return
	var rules := {
		"lava_damage_ticks": Rule.value(&"lava_damage_ticks"),
		"lava_damage": Rule.value(&"lava_damage"),
		"suffocate_damage_ticks": Rule.value(&"suffocate_damage_ticks"),
		"suffocate_damage": Rule.value(&"suffocate_damage"),
		"void_damage_ticks": Rule.value(&"void_damage_ticks"),
		"void_damage": Rule.value(&"void_damage"),
		"cactus_damage_ticks": Rule.value(&"cactus_damage_ticks"),
		"cactus_damage": Rule.value(&"cactus_damage"),
		"freeze_ticks": Rule.value(&"freeze_ticks"),
		"freeze_damage": Rule.value(&"freeze_damage"),
		"fire_duration_ticks": Rule.value(&"fire_duration_ticks"),
		"fire_damage_ticks": Rule.value(&"fire_damage_ticks"),
		"fire_damage": Rule.value(&"fire_damage"),
	}
	var feet_cell := _Topo.floor_pos(global_position)
	var body_cell := feet_cell + Vector3i(0, 1, 0)
	var in_lava := _is_lava_cell(feet_cell)
	var in_fire := _EnvDmg.cell_matches_tags(feet_cell, &"fire_block_tags") \
			or _EnvDmg.cell_matches_tags(body_cell, &"fire_block_tags")
	if in_lava or in_fire:
		_fire_ticks = int(Rule.value(&"fire_duration_ticks"))
	elif _in_water:
		_fire_ticks = 0
	elif _fire_ticks > 0:
		_fire_ticks -= 1
	if _EnvDmg.cell_matches_tags(feet_cell, &"powder_snow_tags") \
			or _EnvDmg.cell_matches_tags(body_cell, &"powder_snow_tags"):
		_snow_ticks += 1
	elif _snow_ticks > 0:
		_snow_ticks -= 1
	var vmin := int(Rule.value(&"void_min_y"))
	var flags := {
		"lava": in_lava,
		"fire_left": _fire_ticks,
		"head_solid": _head_in_solid(),
		"void": vmin > -1000 and global_position.y < float(vmin),
		"cactus": _EnvDmg.adjacent_matches_tags(feet_cell, &"cactus_block_tags"),
		"snow_ticks": _snow_ticks,
		"creative": _game_mode == &"creative",
	}
	var res := _EnvDmg.evaluate(flags, rules)
	if res.is_empty():
		_env_kind = &""
		_env_ticks = 0
		return
	if res["kind"] != _env_kind:
		_env_kind = res["kind"]
		_env_ticks = 0
	_env_ticks += 1
	var iv := int(res["interval"])
	if iv <= 0 or _env_ticks % iv != 0:
		return
	damage(float(res["amount"]), {"kind": res["kind"]})

func _is_lava_cell(pos: Vector3i) -> bool:
	if Mc.world == null:
		return false
	var st := Mc.world.get_block(pos)
	if st == null or st.def() == null:
		return false
	var d := st.def()
	return d.is_fluid and d.light_emission > 0

func _head_in_solid() -> bool:
	if Mc.world == null:
		return false
	var st := Mc.world.get_block(_Topo.floor_pos(eye_pos()))
	if st == null or st.def() == null:
		return false
	var d := st.def()
	if d.is_fluid:
		return false
	return d.light_opacity >= 15 and d.hitbox == "full"

func _landing_reset() -> bool:
	var tags_v: Variant = Rule.value(&"fall_damage_reset_tags")
	if not (tags_v is Array) or (tags_v as Array).is_empty():
		return false
	if Mc.world == null:
		return false
	var feet_cell := _Topo.floor_pos(global_position)
	var below := _Topo.floor_pos(global_position - Vector3(0, 0.1, 0))
	for cell: Vector3i in [feet_cell, below]:
		var st := Mc.world.get_block(cell)
		if st == null or st.def() == null:
			continue
		for t: StringName in tags_v:
			if (st.def() as McBlockDef).tags.has(t):
				return true
	return false

func _update_fluid_state() -> void:
	var head := _is_fluid(_Topo.floor_pos(eye_pos())) if Mc.world != null else false
	_head_in_water = head
	var was_in_water := _in_water
	_in_water = head or (Mc.world != null \
			and _is_fluid(_Topo.floor_pos(global_position + Vector3(0, 0.1, 0))))
	if _in_water and not was_in_water:
		_audio.enter_water(global_position, _fall)

func _is_fluid(pos: Vector3i) -> bool:
	if Mc.world == null:
		return false
	var st := Mc.world.get_block(pos)
	return st != null and st.def() != null and st.def().is_fluid

func _exhaust(action: StringName, amount := 1.0) -> void:
	var cb := Mc.hooks.get_hook(&"exhaustion")
	if cb.is_valid():
		_exhaustion += float(cb.call(amount, action, self))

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
		var d2: float = edge - front - 0.001
		if signf(d2) != signf(dv):
			d2 = 0
		if not _supported(axis, d2, step):
			d2 = 0
		var nv := velocity
		nv[axis] = d2 / delta
		velocity = nv
		var nvt := _v
		nvt[axis] = velocity[axis] / 20
		_v = nvt

func _supported(axis: int, dv: float, step: float) -> bool:
	var off := Vector3.ZERO
	if axis == 0:
		off.x = dv
	else:
		off.z = dv
	return test_move(global_transform.translated(off), Vector3.DOWN * step)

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
	var lift := step + 0.002
	var fwd := hvel.normalized() * maxf(hvel.length() * delta, _half_width() + 0.05)
	if test_move(t, Vector3.UP * lift):
		return
	var t_up := t.translated(Vector3.UP * lift)
	if test_move(t_up, fwd):
		return
	global_transform = t_up.translated(fwd)
	if move_and_collide(Vector3.DOWN * (step + 0.003)) == null:
		global_transform = t

func _post_frame() -> void:
	_try_step()
	if _prev_valid:
		var dy := global_position.y - _prev_y
		if dy < 0:
			_fall += -dy
	if _in_water:
		_fall = 0
	if _on_climbable:
		_fall = 0
	if is_on_floor() and _airborne:
		var safe := float(Rule.value(&"fall_safe_distance"))
		var dmg := ceilf(_fall - safe - 0.001)
		_Vibrations.emit(_Topo.floor_pos(global_position), &"hit_ground", self)
		if dmg > 0 and _game_mode != &"creative" and not _landing_reset():
			damage(dmg, {"kind": &"fall"})
		_fall = 0
	_airborne = not is_on_floor()
	var xz := Vector2(global_position.x, global_position.z)
	var dxz := xz.distance_to(_prev_xz)
	_prev_xz = xz
	if _prev_valid:
		if _in_water:
			_audio.swam(dxz, global_position)
		elif dxz > 0 and is_on_floor() and not _sneak and not _flying:
			_audio.stepped(dxz, _step_block(), global_position, self)
	if _in_water:
		if dxz > 0:
			_exhaust(&"swim", dxz)
	elif _sprint and _wish != Vector3.ZERO and dxz > 0:
		_exhaust(&"sprint", dxz)
	_prev_y = global_position.y
	_prev_valid = true

func _step_block() -> McBlockState:
	if Mc.world == null:
		return null
	return Mc.world.get_block(_Topo.floor_pos(global_position - Vector3(0, 0.1, 0)))

func _rules() -> Dictionary:
	var spd := maxf(float(_effect_mods.get("speed_mult", 1.0)), float(1) / float(8))
	var out := {
		"gravity": Rule.value(&"gravity"),
		"vertical_drag": Rule.value(&"vertical_drag"),
		"jump_velocity": Rule.value(&"jump_velocity") + float(_effect_mods.get("jump_add", 0)),
		"ground_accel": Rule.value(&"ground_accel") * spd,
		"air_accel": Rule.value(&"air_accel") * spd,
		"ground_drag": Rule.value(&"ground_drag"),
		"air_drag": Rule.value(&"air_drag"),
		"sprint_mult": Rule.value(&"sprint_mult"),
		"sneak_mult": Rule.value(&"sneak_mult"),
		"water_drag": Rule.value(&"water_drag"),
		"water_sprint_drag": Rule.value(&"water_sprint_drag"),
		"water_gravity": Rule.value(&"water_gravity"),
		"water_accel": Rule.value(&"water_accel") * spd,
		"water_swim_up": Rule.value(&"water_swim_up"),
		"creative_fly_speed": Rule.value(&"creative_fly_speed"),
		"creative_fly_vertical_speed": Rule.value(&"creative_fly_vertical_speed"),
		"creative_fly_drag": Rule.value(&"creative_fly_drag"),
		"climb_speed": Rule.value(&"climb_speed"),
		"climb_max_fall": Rule.value(&"climb_max_fall"),
		"slip": _ground_slipperiness(),
		"slip_drag_mult": Rule.value(&"slip_drag_mult"),
		"slip_default": Rule.value(&"block_slipperiness_default"),
	}
	if _gliding:
		out["air_drag"] = float(1)
		out["air_accel"] = float(0)
	return out

func _input_dict() -> Dictionary:
	return {
		"jump": _jump,
		"sprint": _sprint,
		"sneak": _sneak,
		"wish_world": Vector2(_wish.x, _wish.z),
		"in_water": _in_water,
		"flying": _flying,
		"climbing": _on_climbable,
	}

func damage(amount: float, source: Dictionary) -> bool:
	if _dead:
		return false
	if _game_mode == &"creative":
		return false
	var cb := Mc.hooks.get_hook(&"damage_amount")
	if cb.is_valid():
		amount = float(cb.call(self, amount, source))
	if amount <= 0:
		return false
	var kind := StringName(String(source.get("kind", &"")))
	if _EnvDmg.damage_gated(kind):
		return false
	if bool(_effect_mods.get("fire_immune", false)) \
			and (kind == &"lava" or kind == &"on_fire"):
		return false
	var attacker_v: Variant = source.get("attacker")
	if not _EquipCombat.kind_bypasses(kind) and is_instance_valid(attacker_v) and attacker_v is Node3D:
		var shield_slot := _shield_slot()
		if shield_slot >= 0 and _shield_up() \
				and _EquipCombat.is_shield_blocking(_look_dir(),
					(attacker_v as Node3D).global_position,
					global_position, true):
			_hurt_stack(shield_slot, 1)
			_audio.shield_block(global_position)
			return false
	if not _EquipCombat.kind_bypasses(kind):
		var stats := _EquipCombat.armor_stats(inventory)
		var epf := int(stats["epf"])
		if kind == &"fall":
			epf += int(stats["feather"]) * int(Rule.value(&"enchant_feather_falling_epf"))
		amount = _EquipCombat.reduce_damage(amount, float(stats["defense"]),
			float(stats["toughness"]), epf, kind)
		if not _EquipCombat.skips_armor(kind):
			var wear := maxi(1, int(amount / 4))
			var glider := StringName(String(Rule.value(&"elytra_item")))
			for i in range(_ARMOR_FIRST, _ARMOR_FIRST + 4):
				if glider != &"" and _inventory.get_slot(i).item_id == glider:
					continue
				_hurt_stack(i, wear)
	if _resist_applies(kind):
		amount *= float(_effect_mods.get("damage_taken_mult", 1.0))
	amount = _absorb(amount)
	if amount <= 0:
		return false
	var full := amount
	if _invuln > 0:
		if amount <= _last_damage:
			return false
		amount -= _last_damage
	_last_damage = full
	if _invuln == 0:
		_invuln = int(Rule.value(&"invulnerable_ticks"))
	var hp_before := _health
	_health = clampf(_health - amount, 0, 20)
	if _health < hp_before:
		_audio.hurt(global_position)
	if is_instance_valid(attacker_v) and attacker_v is Node3D:
		var kb_v: Variant = source.get("knockback")
		knockback(kb_v if kb_v is Vector3 else _Combat.knockback_vec(
			global_position - (attacker_v as Node3D).global_position,
			Rule.value(&"knockback"), 0.0))
	if _eat_left > 0:
		_eat_left = 0
	_exhaust(StringName("damage:" + String(source.get("kind", &""))))
	stats_changed.emit(self)
	if _health <= 0:
		_die(source)
	return true

func _resist_applies(kind: StringName) -> bool:
	return kind != &"void" and kind != &"starvation"

func _absorb(amount: float) -> float:
	if _absorption <= 0.0 or amount <= 0.0:
		return amount
	var used := minf(_absorption, amount)
	_absorption -= used
	stats_changed.emit(self)
	return amount - used

func _die(source: Dictionary) -> void:
	_dead = true
	dismount()
	_eat_left = 0
	_use_charge_ticks = 0
	_use_charge_slot = -1
	_shield_blocking = false
	_v = Vector3.ZERO
	velocity = Vector3.ZERO
	set_meta(&"death_cause", _death_cause_of(source))
	died.emit(self)
	Mc.events.emit(&"player_died", [self])
	_apply_death_penalty()

func _death_cause_of(source: Dictionary) -> Dictionary:
	var attacker_id: StringName = &""
	var attacker_v: Variant = source.get("attacker")
	if is_instance_valid(attacker_v) and attacker_v is McEntity:
		var ent := attacker_v as McEntity
		if ent.def != null:
			attacker_id = ent.def.id
	return {
		"kind": StringName(String(source.get("kind", &""))),
		"attacker_id": attacker_id,
		"projectile": bool(source.get("projectile", false)),
	}

func _apply_death_penalty() -> void:
	var cb := Mc.hooks.get_hook(&"death_penalty")
	var pen: Dictionary = {"drop_inventory": true, "xp": 1.0}
	if cb.is_valid():
		pen = cb.call(self)
	if bool(pen.get("drop_inventory", true)):
		var drop := global_position + Vector3(0, 1, 0)
		for i in range(_inventory.size):
			var stack := _inventory.get_slot(i)
			if stack.is_empty():
				continue
			Mc.entities.spawn(&"mc:item", drop, {
				"stack": {"item_id": String(stack.item_id), "count": stack.count,
					"data": stack.data.duplicate()},
				"thrown": false,
			})
			_inventory.set_slot(i, McStack.new())
	var v := roundi(minf(float(_xp_level) * float(Rule.value(&"death_xp_per_level")),
		float(Rule.value(&"death_xp_cap"))) * float(pen.get("xp", 1.0)))
	if v >= 1:
		Mc.entities.spawn(&"mc:xp_orb", global_position + Vector3(0, 1, 0), {"value": v})
		_xp_level = 0
		_xp_points = 0
	stats_changed.emit(self)

func heal(amount: float) -> void:
	_health = clampf(_health + amount, 0, 20)
	stats_changed.emit(self)

func feed(p_hunger: int, p_saturation: float) -> void:
	hunger = mini(20, hunger + p_hunger)
	_saturation = minf(float(hunger), _saturation + p_saturation)
	stats_changed.emit(self)

func add_xp(points: int) -> void:
	var level_before := _xp_level
	if points > 0:
		points -= _mend(points)
	_xp_points += points
	var curve_v: Variant = Rule.value(&"xp_level_curve")
	var curve: Array = curve_v if curve_v is Array else []
	if points >= 0:
		if not curve.is_empty():
			var need := _XpUtil.curve_cost(curve, _xp_level)
			while need > 0 and _xp_points >= need:
				_xp_points -= need
				_xp_level += 1
				need = _XpUtil.curve_cost(curve, _xp_level)
	else:
		while _xp_points < 0 and _xp_level > 0:
			_xp_level -= 1
			var step := _XpUtil.curve_cost(curve, _xp_level) if not curve.is_empty() else 0
			_xp_points += maxi(1, step)
		if _xp_points < 0:
			_xp_points = 0
	if _xp_level > level_before:
		_audio.levelup(global_position)
	stats_changed.emit(self)

func _mend(points: int) -> int:
	var per := float(Rule.value(&"enchant_mending_per_xp"))
	if per <= 0.0:
		return 0
	var used := 0
	for i: int in _mend_order():
		if used >= points:
			break
		var stack := _inventory.get_slot(i)
		if stack.is_empty() or not Mc.items.has(stack.item_id):
			continue
		var idef := Mc.items.get_def(stack.item_id)
		if idef == null or idef.durability <= 0 or _ench_level(stack, &"mending") <= 0:
			continue
		var dmg := int(stack.data.get("damage", 0))
		while dmg > 0 and used < points:
			dmg -= int(minf(per, float(dmg)))
			used += 1
		stack.data["damage"] = dmg
		_inventory.changed.emit()
		var snap := McStack.new()
		snap.item_id = stack.item_id
		snap.count = stack.count
		snap.data = stack.data.duplicate()
		Mc.events.emit(&"item_damaged", [self, snap, dmg])
	return used

func _mend_order() -> Array:
	var out: Array = [selected_slot]
	for i in range(_ARMOR_FIRST, _OFFHAND + 1):
		out.append(i)
	for i in range(_ARMOR_FIRST):
		if i != selected_slot:
			out.append(i)
	return out

func look_target() -> McRayHit:
	var eye := eye_pos()
	var look := _look_dir()
	var rb := float(Rule.value(&"reach_block"))
	var re := float(Rule.value(&"reach_entity"))
	var bh := Mc.world.raycast(eye, look, rb)
	var eh := Mc.entities.raycast(eye, look, re, ~McEntities.LAYER_BLOCK)
	var hit := RayMerge.merge(bh, eh, rb, re, eye)
	if hit.hit_kind == &"none":
		hit.position = eye + look * rb
	return hit

func _is_attackable(ent: Object) -> bool:
	if ent is McPlayer:
		return true
	if ent is McEntity:
		var d: McEntityDef = (ent as McEntity).def
		return d != null and d.kind == &"mob"
	return false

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
	var T := float(20) / speed if speed > 0.0 else 0.0
	var cd: Dictionary = Rule.value(&"attack_cooldown")
	var mult := _Combat.cooldown_mult(t, T, cd)
	_last_attack_tick = now
	_last_mult = mult
	var hit := look_target()
	if hit == null or hit.entity == null:
		return 0.0
	if hit.entity is McEntity and (hit.entity as McEntity).def != null \
			and (hit.entity as McEntity).def.kind != &"mob":
		return 0.0
	var base_v: Variant = tool.get("attack_damage")
	var base := float(base_v) if base_v != null else float(Rule.value(&"hand_attack_damage"))
	var charge: Dictionary = {"crit_charge_mult": Rule.value(&"crit_charge_mult")}
	var crit := _Combat.is_crit(is_on_floor(), _v.y, mult, _sprint, _in_water, charge)
	var sprinting := _sprint
	var sharp := _ench_level(stack, &"sharpness")
	var sharp_add := (0.5 * float(sharp) + 0.5) if sharp > 0 else 0.0
	var effect_add := float(_effect_mods.get("damage_add", 0))
	var smite_add := _smite_bonus(stack, hit.entity)
	var dmg := (base + sharp_add + smite_add + effect_add) * mult \
		* (float(Rule.value(&"crit_multiplier")) if crit else 1.0)
	var sprint_bonus := float(Rule.value(&"sprint_knockback_bonus")) \
		if _sprint and mult > float(charge["crit_charge_mult"]) else 0.0
	var bonus := sprint_bonus + float(Rule.value(&"enchant_knockback_bonus")) \
		* float(_ench_level(stack, &"knockback"))
	var kb := _Combat.knockback_vec(hit.position - eye_pos(), Rule.value(&"knockback"), bonus)
	if sprint_bonus > 0.0:
		_sprint = false
	var src := {"kind": &"attack", "attacker": self, "knockback": kb, "crit": crit}
	var dealt: bool = hit.entity.damage(dmg, src)
	if not dealt:
		return 0.0
	_fire_aspect(stack, hit.entity)
	_sweep_after_hit(base, mult, crit, sprinting, hit.entity as Node3D, tool,
		float(charge["crit_charge_mult"]))
	if idef != null and idef.durability > 0 and inventory.get_slot(selected_slot) == stack \
			and _game_mode != &"creative":
		_Break.apply_durability(self, stack, null, true)
	_exhaust(&"attack", 1.0)
	return dmg

func _ench_level(stack: McStack, ench: StringName) -> int:
	var v: Variant = stack.data.get("enchants", null)
	if not (v is Dictionary):
		return 0
	return int((v as Dictionary).get(ench, 0))

func _smite_bonus(stack: McStack, target: Object) -> float:
	var lv := _ench_level(stack, &"smite")
	if lv <= 0 or not (target is McEntity):
		return 0.0
	var ids_v: Variant = Rule.value(&"enchant_smite_targets")
	if not (ids_v is Array):
		return 0.0
	var ent := target as McEntity
	if ent.def == null or not (ids_v as Array).has(String(ent.def.id)):
		return 0.0
	return float(lv) * float(Rule.value(&"enchant_smite_per_level"))

func _fire_aspect(stack: McStack, target: Object) -> void:
	var lv := _ench_level(stack, &"fire_aspect")
	if lv <= 0 or not (target is McEntity):
		return
	var ticks := float(lv) * float(Rule.value(&"enchant_fire_aspect_ticks"))
	if ticks > 0.0:
		(target as McEntity)._ignite(int(ticks))

func _sweep_after_hit(base: float, mult: float, crit: bool, sprinting: bool, primary: Node3D,
		tool: Dictionary, charge_mult: float) -> void:
	if String(tool.get("type", "")) != "sword":
		return
	if mult <= charge_mult or crit or sprinting or not is_on_floor():
		return
	var radius := float(Rule.value(&"sweep_radius"))
	if radius <= 0.0:
		return
	var sweep_dmg := 1.0 + base * float(Rule.value(&"sweep_damage_ratio"))
	for t_v in _EquipCombat.sweep_targets(self, primary, radius):
		var t := t_v as Node3D
		if t == null or not is_instance_valid(t):
			continue
		var kb := _Combat.knockback_vec(t.global_position - eye_pos(),
			Rule.value(&"knockback"), 0.0) * 0.5
		t.call("damage", sweep_dmg, {"kind": &"attack", "attacker": self,
			"knockback": kb, "sweep": true})

func _shield_slot() -> int:
	if _is_shield_stack(inventory.get_slot(selected_slot)):
		return selected_slot
	if _is_shield_stack(inventory.get_slot(_OFFHAND)):
		return _OFFHAND
	return -1

func _is_shield_stack(stack: McStack) -> bool:
	if stack.is_empty() or not Mc.items.has(stack.item_id):
		return false
	return Mc.items.get_def(stack.item_id).tags.has(&"shield")

func _shield_up() -> bool:
	if _shield_blocking:
		return true
	return Mc.input != null and Mc.input.is_pressed(&"use")

func _hurt_stack(slot: int, n: int) -> void:
	if _game_mode == &"creative":
		return
	var stack := inventory.get_slot(slot)
	if stack.is_empty() or not Mc.items.has(stack.item_id):
		return
	var idef := Mc.items.get_def(stack.item_id)
	if idef.durability <= 0:
		return
	if not _Enchant.roll_durability(stack):
		return
	var dmg := int(stack.data.get("damage", 0)) + n
	stack.data["damage"] = dmg
	if dmg < idef.durability:
		inventory.changed.emit()
	var snap := McStack.new()
	snap.item_id = stack.item_id
	snap.count = stack.count
	snap.data = stack.data.duplicate()
	Mc.events.emit(&"item_damaged", [self, snap, dmg])
	if dmg >= idef.durability:
		inventory.set_slot(slot, McStack.new())
		Mc.events.emit(&"item_broke", [self, stack.item_id])

func teleport(pos: Vector3) -> void:
	global_position = pos
	_v = Vector3.ZERO
	velocity = Vector3.ZERO
	_fall = 0
	_prev_xz = Vector2(pos.x, pos.z)
	_prev_valid = false
	_body_last = pos
	if Mc.world == null:
		return
	_respawn_wait_id += 1
	_respawn_hold = _respawn_hold \
		or not Mc.world.is_loaded(Mc.world.chunk_of(_Topo.floor_pos(pos)))
	if _respawn_hold:
		_await_respawn_ready(pos, _respawn_wait_id)

func eye_pos() -> Vector3:
	var v: Variant = Rule.value(StringName("eye_height_" + String(_pose_applied)))
	return global_position + Vector3(0, float(v), 0)

func knockback(v: Vector3) -> void:
	_v.x += v.x
	_v.z += v.z
	_v.y = maxf(_v.y, v.y)

func add_effect(id: StringName, duration: int, amplifier: int = 0) -> void:
	_StatusEffects.add(_effects, id, duration, amplifier)
	var shield := _StatusEffects.shield_for(id, amplifier) if duration > 0 else 0.0
	if shield > 0.0:
		_absorption = minf(_absorption + shield, float(Rule.value(&"absorption_max")))
	stats_changed.emit(self)

func remove_effect(id: StringName) -> void:
	_StatusEffects.remove(_effects, id)
	stats_changed.emit(self)

func get_effects() -> Array[Dictionary]:
	return _StatusEffects.list(_effects)

func mount(target: Node3D) -> bool:
	if target == null or not is_instance_valid(target) or target == self:
		return false
	_vehicle = target
	_fall = 0
	_v = Vector3.ZERO
	if target is McEntity:
		(target as McEntity).data["rider"] = self
	_Vibrations.emit(_Topo.floor_pos(global_position), &"entity_mount", self)
	return true

func dismount() -> void:
	if _vehicle != null and is_instance_valid(_vehicle):
		global_position = _vehicle.global_position + Vector3(1.0, 0, 0)
		if _vehicle is McEntity:
			(_vehicle as McEntity).data.erase("rider")
			(_vehicle as McEntity).data.erase("ride_drive")
			(_vehicle as McEntity).data.erase("ride_yaw")
		_Vibrations.emit(_Topo.floor_pos(global_position), &"entity_dismount", self)
	_vehicle = null
	_fall = 0

func _await_respawn_ready(target: Vector3, wait_id: int) -> void:
	if is_inside_tree():
		await get_tree().process_frame
	if not is_instance_valid(self) or wait_id != _respawn_wait_id:
		return
	await Mc.world.ready_at(target)
	if not is_instance_valid(self) or wait_id != _respawn_wait_id:
		return
	_respawn_hold = false

func _respawn_target() -> Vector3:
	var root := _LayerDefs.root()
	var layer := _FarmingBed.respawn_layer_for(self)
	if Mc.world.current_layer() != layer:
		Mc.world.switch_layer(layer)
	if _FarmingBed.has_respawn_bed(self):
		return _FarmingBed.respawn_pos_for(self)
	if Mc.world.current_layer() != root:
		Mc.world.switch_layer(root)
	return Mc.world.spawn_point

func request_respawn() -> void:
	_dead = false
	if has_meta(&"death_cause"):
		remove_meta(&"death_cause")
	var from := Mc.world.current_layer()
	var target := _respawn_target()
	_respawn_hold = _respawn_hold or from != Mc.world.current_layer()
	teleport(target)
	_health = 20
	hunger = 20
	_saturation = float(Rule.value(&"respawn_saturation"))
	_air = int(Rule.value(&"air_max_ticks"))
	_exhaustion = 0
	_food_timer = 0
	_drown_timer = 0
	_invuln = 0
	_fire_ticks = 0
	_env_ticks = 0
	_env_kind = &""
	_snow_ticks = 0
	_StatusEffects.clear(_effects)
	_effect_mods = {}
	_absorption = 0.0
	_NightVision.apply(false)
	_shield_blocking = false
	_vehicle = null
	_flying = false
	_fly_tap_left = 0
	respawned.emit(self)
	Mc.events.emit(&"player_respawned", [self])
	stats_changed.emit(self)

func _save_effects() -> Array:
	var out: Array = []
	for ef: Dictionary in _StatusEffects.list(_effects):
		out.append({
			"id": String(ef.get("id", "")),
			"duration": int(ef.get("duration", 0)),
			"amplifier": int(ef.get("amplifier", 0)),
		})
	return out

func _save_dict() -> Dictionary:
	var d := {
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
		"look": [rotation.y, _live_pitch()],
		"game_mode": String(_game_mode),
		"flying": _flying,
		"fire_ticks": _fire_ticks,
		"snow_ticks": _snow_ticks,
		"absorption": _absorption,
		"effects": _save_effects(),
		"inventory": _inventory._to_array(),
	}
	if has_meta(&"bed_pos"):
		var bp := get_meta(&"bed_pos") as Vector3i
		d["bed_pos"] = [bp.x, bp.y, bp.z]
		if has_meta(&"bed_layer"):
			d["bed_layer"] = String(get_meta(&"bed_layer"))
	return d

func _load_dict(d: Dictionary) -> void:
	_health = float(d.get("health", 20))
	hunger = int(d.get("hunger", 20))
	_air = int(d.get("air", 20))
	_saturation = float(d.get("saturation", 0))
	_exhaustion = float(d.get("exhaustion", 0))
	_xp_level = int(d.get("xp_level", 0))
	_xp_points = int(d.get("xp_points", 0))
	_selected_slot = clampi(int(d.get("selected_slot", 0)), 0, _HOTBAR_N - 1)
	if d.has("game_mode"):
		var gm := StringName(String(d.get("game_mode", "survival")))
		if gm == &"survival" or gm == &"creative":
			_game_mode = gm
	_flying = _game_mode == &"creative" and bool(d.get("flying", false))
	set_meta(&"game_mode", String(_game_mode))
	_fire_ticks = maxi(int(d.get("fire_ticks", 0)), 0)
	_snow_ticks = maxi(int(d.get("snow_ticks", 0)), 0)
	_StatusEffects.clear(_effects)
	_effect_mods = {}
	_absorption = maxf(float(d.get("absorption", 0.0)), 0.0)
	var efs_v: Variant = d.get("effects")
	if efs_v is Array:
		for ef_v: Variant in (efs_v as Array):
			if ef_v is Dictionary:
				var ef: Dictionary = ef_v
				_StatusEffects.add(_effects, StringName(String(ef.get("id", ""))),
					int(ef.get("duration", 0)), int(ef.get("amplifier", 0)))
	var bp_v: Variant = d.get("bed_pos")
	if bp_v is Array and (bp_v as Array).size() >= 3:
		var bpa: Array = bp_v
		set_meta(&"bed_pos", Vector3i(int(bpa[0]), int(bpa[1]), int(bpa[2])))
		var bl_v: Variant = d.get("bed_layer")
		if (bl_v is String or bl_v is StringName) and String(bl_v) != "":
			set_meta(&"bed_layer", StringName(String(bl_v)))
		elif has_meta(&"bed_layer"):
			remove_meta(&"bed_layer")
	elif has_meta(&"bed_pos"):
		remove_meta(&"bed_pos")
	if not has_meta(&"bed_pos") and has_meta(&"bed_layer"):
		remove_meta(&"bed_layer")
	var pos_a: Array = d.get("pos", [])
	if pos_a.size() == 3:
		teleport(Vector3(float(pos_a[0]), float(pos_a[1]), float(pos_a[2])))
	var look_v: Variant = d.get("look")
	if look_v is Array and (look_v as Array).size() >= 2:
		var la: Array = look_v
		rotation.y = float(la[0])
		_cam_pitch = clampf(float(la[1]), -PI * 0.5, PI * 0.5)
		if _camera != null and _view_mode != 2:
			_camera.rotation.x = _cam_pitch
	if d.has("pose"):
		var ps := StringName(String(d.get("pose", "stand")))
		if ps == &"stand" or ps == &"sneak" or ps == &"swim" or ps == &"crawl":
			_pose = ps
			_pose_applied = ps
			_apply_pose()
	var inv_a: Variant = d.get("inventory")
	if inv_a is Array:
		_inventory._from_array(inv_a)
	stats_changed.emit(self)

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
		cap = _swim_cap
	elif _pose_applied == &"crawl":
		cap = _crawl_cap
	_shape.shape = cap
	_shape.position = Vector3(0, cap.height / 2, 0)
	_camera.position = Vector3(0, _eye_height(), 0)

func _eye_height() -> float:
	var v: Variant = Rule.value(StringName("eye_height_" + String(_pose_applied)))
	return float(v)

func _make_capsule(key: StringName) -> CapsuleShape3D:
	var v: Variant = Rule.value(key)
	var hb: Vector2 = v if v is Vector2 \
			else (Vector2(v[0], v[1]) if v is Array and v.size() == 2 else Rule._DEFAULTS[key])
	var cap := CapsuleShape3D.new()
	cap.radius = hb.x / 2
	cap.height = hb.y
	return cap

func _half_width() -> float:
	return _shape.shape.radius

const _HOTBAR_N := 9
const _ARMOR_FIRST := 16 * 2 + 4
const _ARMOR_SLOTS: Array[String] = ["helmet", "chestplate", "leggings", "boots"]
const _OFFHAND := 20 * 2

const _JUST_ACTIONS: Array[StringName] = [&"use", &"drop", &"attack", &"jump", &"perspective",
	&"hotbar_1", &"hotbar_2", &"hotbar_3", &"hotbar_4", &"hotbar_5", &"hotbar_6", &"hotbar_7", &"hotbar_8", &"hotbar_9"]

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

func _gameplay_tick() -> void:
	if _dead:
		return
	_view_tick()
	if _game_mode != &"creative":
		_survival_tick()
	else:
		_effects_tick()
	_hotbar_tick()
	var use := _just_pressed(&"use") and _eat_left == 0
	_eat_tick(not use)
	_charge_tick()
	if Mc.world == null or _miner == null:
		return
	var attack_just := _just_pressed(&"attack")
	var held := Mc.input != null and (Mc.input.is_pressed(&"attack") or attack_just)
	if not held and not use:
		_miner.step(null, false, McStack.new(), {}, Mc.hooks)
		_crack.hide_overlay()
		return
	var hit := look_target()
	if held:
		if hit != null and hit.hit_kind == &"entity" and _is_attackable(hit.entity):
			_miner.step(null, false, McStack.new(), {}, Mc.hooks)
			_crack.hide_overlay()
			if attack_just:
				attack()
		else:
			var mine_hit: McRayHit = hit
			if attack_just and mine_hit != null and mine_hit.hit_kind == &"block" \
					and mine_hit.block != null:
				_RedstoneRuntime.touch_lit(mine_hit.block_pos, mine_hit.block)
			if hit != null and hit.hit_kind == &"entity":
				mine_hit = Mc.world.raycast(eye_pos(), _look_dir(), float(Rule.value(&"reach_block")))
			if _game_mode == &"creative":
				_creative_break(mine_hit)
			else:
				var res: Dictionary = _miner.step(mine_hit, true, inventory.get_slot(selected_slot),
					_mine_ctx(), Mc.hooks)
				_update_crack(mine_hit, int(res["crack_stage"]))
				if res["broke"]:
					_break_block(mine_hit)
				elif mine_hit != null:
					_audio.mine(mine_hit.block, int(res.get("elapsed", 0)),
						int(res.get("total", 0)), mine_hit.block_pos)
	if use:
		if _try_use(hit):
			_use_consumed = true
		else:
			_eat_tick(true)

func _view_tick() -> void:
	if _just_pressed(&"perspective"):
		_cycle_view()

func _cycle_view() -> void:
	if _camera != null and _view_mode != 2:
		_cam_pitch = _camera.rotation.x
	_view_mode = (_view_mode + 1) % 3
	if _camera != null and _view_mode != 2:
		_camera.rotation.x = _cam_pitch
	Mc.events.emit(&"view_changed", [self, _view_mode])

func _creative_break(hit: McRayHit) -> void:
	_crack.hide_overlay()
	if hit == null or hit.hit_kind != &"block" or hit.block == null \
			or (hit.block as McBlockState).is_air():
		return
	if _miner.cooldown > 0:
		_miner.cooldown -= 1
		return
	_miner.cooldown = int(Rule.value(&"block_break_cooldown_ticks"))
	_break_block(hit)

func _eat_tick(allow_start := true) -> void:
	if Mc.input == null:
		return
	var estack := inventory.get_slot(selected_slot)
	var edef: McItemDef = null
	if not estack.is_empty() and Mc.items.has(estack.item_id):
		edef = Mc.items.get_def(estack.item_id)
	var is_food := edef != null and edef.food != Vector2.ZERO
	var potion := _is_potion(estack)
	var can_eat := (is_food and (hunger < 20 or _game_mode == &"creative" \
			or _always_edible(estack.item_id))) or potion
	if not Mc.input.is_pressed(&"use"):
		_use_consumed = false
	if allow_start and _eat_left == 0 and Mc.input.is_pressed(&"use") and can_eat \
			and not _use_consumed:
		var ticks := _eat_ticks_for(estack.item_id)
		if ticks > 0:
			_eat_left = ticks
			_eat_slot = selected_slot
			_eat_id = estack.item_id
	if _eat_left > 0:
		var cancel := not Mc.input.is_pressed(&"use") or selected_slot != _eat_slot \
				or estack.is_empty() or estack.item_id != _eat_id
		if cancel:
			_eat_left = 0
		else:
			var drink := potion or Mc.items.in_tag(&"mc:drinkable").has(estack.item_id)
			_eat_left -= 1
			if _eat_left == 0:
				if is_food:
					feed(int(edef.food.x), edef.food.y)
				if _game_mode != &"creative":
					var next := estack.with_count(estack.count - 1)
					if potion and next.is_empty():
						next = _potion_container()
					if not next.is_empty():
						inventory.set_slot(_eat_slot, next)
						var extra := _food_container(estack.item_id)
						if not extra.is_empty():
							_add_food_container(extra)
					else:
						var container := _food_container(estack.item_id)
						inventory.set_slot(_eat_slot, container if not container.is_empty() else next)
				if potion:
					_apply_potion(estack)
				_eat_slot = -1
				_eat_id = &""
				_audio.eat_done(global_position, drink)
			else:
				var bite := int(Rule.read(&"audio_eat_bite_ticks", 0))
				if bite > 0 and _eat_left % bite == 0:
					_audio.eat_bite(global_position, drink)

func _eat_ticks_for(item_id: StringName) -> int:
	var table_v: Variant = Rule.read(&"eat_ticks_items", {})
	if table_v is Dictionary:
		for key: Variant in (table_v as Dictionary).keys():
			if String(key) == String(item_id):
				return int((table_v as Dictionary)[key])
	return int(Rule.value(&"eat_ticks"))

func _is_potion(stack: McStack) -> bool:
	if stack.is_empty() or bool(stack.data.get("splash", false)):
		return false
	return stack.data.get("effects") is Array or stack.data.get("potion") is String

func _potion_container() -> McStack:
	var cid := StringName(String(Rule.value(&"potion_container_item")))
	if cid == &"" or not Mc.items.has(cid):
		return McStack.new()
	return Mc.items.stack(cid, 1)

func _always_edible(item_id: StringName) -> bool:
	var ids_v: Variant = Rule.read(&"always_edible_items", [])
	if not (ids_v is Array):
		return false
	for id_v: Variant in (ids_v as Array):
		if String(id_v) == String(item_id):
			return true
	return false

func _food_container(item_id: StringName) -> McStack:
	var table_v: Variant = Rule.read(&"food_container_items", {})
	if not (table_v is Dictionary):
		return McStack.new()
	var table: Dictionary = table_v
	var cid: StringName = &""
	for key: Variant in table.keys():
		if String(key) == String(item_id):
			cid = StringName(String(table[key]))
			break
	if cid == &"" or not Mc.items.has(cid):
		return McStack.new()
	return Mc.items.stack(cid, 1)

func _add_food_container(stack: McStack) -> void:
	var leftover := inventory.add(stack)
	if leftover <= 0:
		return
	var spill := stack.with_count(leftover)
	Mc.entities.spawn(&"mc:item", global_position + Vector3(0, 1, 0), {
		"stack": {"item_id": String(spill.item_id), "count": spill.count,
			"data": spill.data.duplicate()},
		"thrown": false,
	})

func _apply_potion(stack: McStack) -> void:
	var fx: Variant = stack.data.get("effects", null)
	if not (fx is Array):
		return
	for ef_v: Variant in (fx as Array):
		if not (ef_v is Dictionary):
			continue
		var ef: Dictionary = ef_v
		add_effect(StringName(String(ef.get("id", ""))), int(ef.get("duration", 0)),
			int(ef.get("amplifier", 0)))

func _charge_tick() -> void:
	if Mc.input == null:
		return
	var cb := Mc.hooks.get_hook(&"use_item_release")
	var held := inventory.get_slot(selected_slot)
	if (not cb.is_valid() and not _held_is_bow(held)) or _eat_left > 0 or held.is_empty():
		_use_charge_ticks = 0
		_use_charge_slot = -1
		return
	if selected_slot != _use_charge_slot:
		_use_charge_slot = selected_slot
		_use_charge_ticks = 0
		return
	if Mc.input.is_pressed(&"use"):
		var cap := int(Rule.value(&"use_item_charge_max_ticks"))
		if _use_charge_ticks == 0 and _held_is_bow(held):
			_audio.bow_draw(global_position)
		_use_charge_ticks = mini(_use_charge_ticks + 1, maxi(cap, 0))
		return
	if _use_charge_ticks > 0:
		var consumed := false
		if cb.is_valid():
			var res: Variant = cb.call(self, held, _use_charge_ticks)
			consumed = res is bool and bool(res)
		var charge := _use_charge_ticks
		_use_charge_ticks = 0
		if not consumed:
			_fire_bow(charge)

func _held_is_bow(stack: McStack) -> bool:
	if stack.is_empty() or not Mc.items.has(stack.item_id):
		return false
	return String(Mc.items.get_def(stack.item_id).tool.get("type", "")) == "bow"

func _find_arrow_slot(bow: McStack) -> int:
	var tag := StringName(String((Mc.items.get_def(bow.item_id).tool as Dictionary).get("ammo_tag", "")))
	if tag == &"":
		return -1
	var arrows := Mc.items.in_tag(tag)
	for i in range(_ARMOR_FIRST):
		var stack := inventory.get_slot(i)
		if not stack.is_empty() and arrows.has(stack.item_id):
			return i
	return -1

func _fire_bow(charge_ticks: int) -> McEntity:
	var bow := inventory.get_slot(selected_slot)
	if not _held_is_bow(bow):
		return null
	var spec: Dictionary = Mc.items.get_def(bow.item_id).tool
	var projectile := StringName(String(spec.get("projectile", "")))
	if projectile == &"":
		return null
	var power := _EquipCombat.bow_power(charge_ticks)
	if power <= 0.0:
		return null
	var creative := _game_mode == &"creative"
	var infinity := _ench_level(bow, &"infinity") > 0
	var need_arrow := not infinity or bool(Rule.value(&"enchant_infinity_needs_arrow"))
	var arrow_slot := _find_arrow_slot(bow)
	if arrow_slot < 0 and not creative and need_arrow:
		return null
	var dmg := power * float(Rule.value(&"bow_max_damage"))
	var power_lv := _ench_level(bow, &"power")
	if power_lv > 0:
		dmg *= 1.0 + float(Rule.value(&"enchant_power_step")) * float(power_lv + 1)
	var dir := _look_dir()
	var proj := Mc.entities.spawn(projectile, eye_pos() + dir * 0.5,
		{"owner": self, "damage": dmg})
	if proj == null:
		return null
	proj.launch(dir * power * float(Rule.value(&"bow_max_speed")) * float(20))
	_audio.bow_shoot(eye_pos())
	if not creative:
		if not infinity and arrow_slot >= 0:
			var arrow := inventory.get_slot(arrow_slot)
			inventory.set_slot(arrow_slot, arrow.with_count(arrow.count - 1))
		_hurt_stack(selected_slot, 1)
	return proj

func _try_use(hit: McRayHit) -> bool:
	if _firework_glide():
		return true
	var stack := inventory.get_slot(selected_slot)
	if hit != null and hit.hit_kind == &"entity" and hit.entity is McEntity:
		var cbe := Mc.hooks.get_hook(&"use_entity")
		if cbe.is_valid() and bool(cbe.call(self, hit.entity, stack)):
			return true
		if _open_cart_container(hit.entity as McEntity):
			return true
		if _RedstoneRuntime.push_cart(hit.entity as McEntity, _look_dir()):
			return true
	if not _sneak:
		if hit != null and (hit.hit_kind == &"block" or hit.hit_kind == &"fluid") \
				and hit.block != null:
			var sdef := (hit.block as McBlockState).def()
			if sdef != null and sdef.screen != &"":
				_open_screen_at(sdef.screen, hit.block_pos)
				return true
		if hit != null and hit.hit_kind == &"block" and hit.block != null:
			_RedstoneRuntime.touch_lit(hit.block_pos, hit.block)
			_RedstoneRuntime.use_pulse(hit.block_pos, hit.block)
			if _FarmingBed.is_bed(hit.block):
				_FarmingBed.use_bed(self, hit.block_pos)
				return true
			if _PortalRuntime.try_ignite(self, hit):
				_hurt_stack(selected_slot, 1)
				return true
			var cb := Mc.hooks.get_hook(&"use_block")
			if cb.is_valid() and bool(cb.call(hit.block_pos, hit.block, self,
					inventory.get_slot(selected_slot))):
				return true
			if _RedstoneRuntime.use_toggle(hit.block_pos, hit.block):
				return true
			if _RedstoneRuntime.use_sound(hit.block_pos, hit.block):
				return true
	if hit != null and hit.hit_kind == &"block" and hit.block != null \
			and _FarmingBed.use_bonemeal(stack, hit.block_pos):
		_consume_held(stack)
		return true
	var cbi := Mc.hooks.get_hook(&"use_item")
	if cbi.is_valid() and not stack.is_empty() \
			and bool(cbi.call(self, stack, hit)):
		return true
	if _equip_held(stack):
		return true
	return _try_place(hit)

func _equip_held(stack: McStack) -> bool:
	if stack.is_empty() or not Mc.items.has(stack.item_id):
		return false
	var idef := Mc.items.get_def(stack.item_id)
	if not (idef.tool is Dictionary):
		return false
	var t: Dictionary = idef.tool
	if String(t.get("type", "")) != "armor":
		return false
	var idx := _ARMOR_SLOTS.find(String(t.get("slot", "")))
	if idx < 0 or not inventory.get_slot(_ARMOR_FIRST + idx).is_empty():
		return false
	inventory.set_slot(_ARMOR_FIRST + idx, stack.with_count(1))
	inventory.set_slot(selected_slot, stack.with_count(stack.count - 1))
	return true

func _open_screen_at(screen_id: StringName, pos: Vector3i) -> bool:
	var screen: Control = Mc.hud._open_screen(screen_id, Mc.world.get_container(pos), pos)
	if screen == null:
		return false
	_audio.screen_open(screen, screen_id, pos)
	return true

func _open_cart_container(cart: McEntity) -> bool:
	var spec := _Rails.container_spec(cart)
	if spec.is_empty() or Mc.hud == null or Mc.world == null:
		return false
	var screen_id := StringName(String(spec.get("screen", "")))
	if screen_id == &"":
		return false
	return _open_screen_at(screen_id, _RedstoneRuntime.cart_cell(cart.global_position))

func _mine_ctx() -> Dictionary:
	var ml: Vector2i = _StatusEffects.mining_levels(_effects)
	return {
		"is_underwater": _head_in_water,
		"is_on_ground": is_on_floor(),
		"haste": ml.x,
		"mining_fatigue": ml.y,
		"mining_mult": float(_effect_mods.get("mining_mult", 1.0)),
		"creative": _game_mode == &"creative",
	}

func _update_crack(hit: McRayHit, stage: int) -> void:
	if hit != null and hit.hit_kind == &"block" and stage > 0:
		_crack.update_overlay(hit.block_pos, stage)
	else:
		_crack.hide_overlay()

func _break_block(hit: McRayHit) -> void:
	if Mc.world != null:
		var stamp := int(Mc.clock.tick_count) if Mc.clock != null else -1
		Mc.world.set_meta(&"player_break_creative", [_game_mode == &"creative", stamp])
	Mc.world.edit(hit.block_pos, McBlockState.new(), &"player_break")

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
	var def := Mc.blocks.get_def(pb)
	if def == null:
		return false
	if hit.position.distance_to(eye_pos()) > float(Rule.value(&"reach_block")):
		return false
	var props := _place_props(def, hit)
	var tall := _tall_parts(def)
	if not tall.is_empty():
		props[&"half"] = tall[0]
	var state := Mc.blocks.state(pb, props)
	if _merge_slab(def, hit, state):
		_consume_held(stack)
		return true
	var tgt := Mc.world.get_block(place)
	if not (tgt.is_air() or (tgt.def() != null and tgt.def().is_replaceable)):
		return false
	if _entity_blocks(place):
		return false
	var cells: Array[Vector3i] = [place]
	if not tall.is_empty():
		var head := place + _BlockUpdates.twin_offset(def, state)
		var above := Mc.world.get_block(head)
		if not (above.is_air() or (above.def() != null and above.def().is_replaceable)):
			return false
		if _entity_blocks(head):
			return false
		cells.append(head)
	if not _place_supported(def, state, place, hit):
		return false
	if cells.size() > 1 and cells[1].y == place.y \
			and not _place_supported(def, state, cells[1], hit):
		return false
	if not Mc.world.edit(place, state, &"player_place"):
		return false
	if cells.size() > 1:
		Mc.world.edit(cells[1], state.with({&"half": tall[1]}), &"player_place")
	_consume_held(stack)
	return true

func _consume_held(stack: McStack) -> void:
	if _game_mode != &"creative":
		inventory.set_slot(selected_slot, stack.with_count(stack.count - 1))

func _tall_parts(def: McBlockDef) -> Array:
	var values: Variant = def.properties.get(&"half", null)
	if not (values is Array):
		return []
	var vals: Array = values
	if vals.has(&"foot") and vals.has(&"head"):
		return [&"foot", &"head"]
	if vals.has(&"lower") and vals.has(&"upper"):
		return [&"lower", &"upper"]
	return []

func _is_doubleable(def: McBlockDef) -> bool:
	var values: Variant = def.properties.get(&"type", null)
	return values is Array and (values as Array).has(&"double")

func _points_along_look(def: McBlockDef) -> bool:
	var values: Variant = def.properties.get(&"half", null)
	return values is Array and ((values as Array).has(&"foot") or (values as Array).has(&"lower"))

func _upper_half(hit: McRayHit) -> bool:
	if hit.normal.y > 0.0:
		return false
	if hit.normal.y < 0.0:
		return true
	return hit.position.y - float(hit.block_pos.y) >= 0.5

func _merge_slab(def: McBlockDef, hit: McRayHit, state: McBlockState) -> bool:
	if not _is_doubleable(def) or hit.block == null or hit.block.def_id != def.id:
		return false
	var kind := str(hit.block.get_prop(&"type"))
	if hit.normal.y > 0.0 and kind != "bottom":
		return false
	if hit.normal.y < 0.0 and kind != "top":
		return false
	if is_zero_approx(hit.normal.y):
		return false
	return Mc.world.edit(hit.block_pos, state.with({&"type": "double"}), &"player_place")

func _place_supported(def: McBlockDef, state: McBlockState, place: Vector3i,
		hit: McRayHit) -> bool:
	var attach: Variant = state.get_prop(&"attach")
	if attach is String and String(attach) == "wall":
		return _BlockUpdates.anchored_state(Mc.world.get_block(hit.block_pos))
	match def.support:
		&"floor":
			return _BlockUpdates.anchored_state(Mc.world.get_block(place + Vector3i(0, -1, 0)))
		&"ceiling":
			return _BlockUpdates.anchored_state(Mc.world.get_block(place + Vector3i(0, 1, 0)))
		&"side_facing":
			return _BlockUpdates.anchored_state(
				Mc.world.get_block(_BlockUpdates.facing_anchor(place, state)))
	return true

func _entity_blocks(place: Vector3i) -> bool:
	var cell := AABB(Vector3(place), Vector3(1, 1, 1))
	var layers := McEntities.LAYER_ENTITY | McEntities.LAYER_PLAYER
	for e in Mc.entities.overlap(_Topo.cell_center(place), 0.87, layers):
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

func _entity_hitbox(e: Node3D) -> Vector2:
	if e is McPlayer:
		var v: Variant = Rule.value(&"player_hitbox_stand")
		return v if v is Vector2 else Rule._DEFAULTS[&"player_hitbox_stand"]
	return (e as McEntity).def.hitbox

func _place_props(def: McBlockDef, hit: McRayHit) -> Dictionary:
	var props := {}
	var normal := hit.normal
	var wall_attach := absf(normal.y) < 0.5 and def.properties.has(&"attach") \
			and (def.properties[&"attach"] as Array).has(&"wall")
	if def.properties.has(&"facing") and not wall_attach:
		if def.support == &"side_facing":
			var side_vals: Variant = def.properties[&"facing"]
			if side_vals is Array and (side_vals as Array).has(&"up") and absf(normal.y) > 0.5:
				props["facing"] = &"up" if normal.y > 0 else &"down"
			else:
				props["facing"] = _BlockUpdates.facing_of(normal)
		else:
			var look := _look_dir()
			var fvals: Variant = def.properties[&"facing"]
			var vertical: bool = fvals is Array and (fvals as Array).has(&"up") \
					and absf(look.y) >= maxf(absf(look.x), absf(look.z))
			if vertical:
				props["facing"] = &"down" if look.y > 0 else &"up"
			else:
				look.y = 0
				var dir := look if _points_along_look(def) else -look
				if absf(dir.x) > absf(dir.z):
					props["facing"] = &"east" if dir.x > 0 else &"west"
				else:
					props["facing"] = &"south" if dir.z > 0 else &"north"
				if def.properties.has(&"hinge"):
					var place := hit.block_pos + Vector3i(int(hit.normal.x), int(hit.normal.y), int(hit.normal.z))
					props["hinge"] = _door_hinge(def, place, props["facing"], hit.position)
	elif def.properties.has(&"axis"):
		var axis_vals: Variant = def.properties[&"axis"]
		var allowed: Array = axis_vals if axis_vals is Array else []
		if absf(normal.y) > 0 and allowed.has(&"y"):
			props["axis"] = &"y"
		elif absf(normal.x) > 0 and allowed.has(&"x"):
			props["axis"] = &"x"
		elif not allowed.has(&"y"):
			var flat := _look_dir()
			flat.y = 0
			props["axis"] = &"x" if absf(flat.x) > absf(flat.z) else &"z"
		else:
			props["axis"] = &"z"
	elif def.properties.has(&"shape"):
		var shape_vals: Variant = def.properties[&"shape"]
		if shape_vals is Array and (shape_vals as Array).has(&"north_south"):
			var shape_look := _look_dir()
			shape_look.y = float(0)
			props["shape"] = &"east_west" if absf(shape_look.x) > absf(shape_look.z) else &"north_south"
	if wall_attach:
		props["attach"] = &"wall"
	if _is_doubleable(def):
		props["type"] = &"top" if _upper_half(hit) else &"bottom"
	var halves: Variant = def.properties.get(&"half", null)
	if halves is Array and (halves as Array).has(&"bottom"):
		props["half"] = &"top" if _upper_half(hit) else &"bottom"
	return props

func _horiz(name: Variant) -> Vector3i:
	match String(name):
		"east":
			return Vector3i(1, 0, 0)
		"west":
			return Vector3i(-1, 0, 0)
		"south":
			return Vector3i(0, 0, 1)
	return Vector3i(0, 0, -1)

func _left_of(f: Vector3i) -> Vector3i:
	return Vector3i(f.z, 0, -f.x)

func _door_mate(def: McBlockDef, cell: Vector3i) -> Dictionary:
	var st := Mc.world.get_block(cell)
	if st == null or st.def_id != def.id:
		return {}
	if str(st.get_prop(&"half")) == "upper":
		st = Mc.world.get_block(cell - Vector3i(0, 1, 0))
		if st == null or st.def_id != def.id:
			return {}
	return {"facing": st.get_prop(&"facing"), "hinge": st.get_prop(&"hinge")}

func _solid_face(cell: Vector3i) -> int:
	var d := Mc.world.get_block(cell).def()
	return 1 if d != null and d.hitbox == "full" and not d.is_fluid and d.light_opacity >= 15 else 0

func _door_hinge(def: McBlockDef, place: Vector3i, facing: Variant, at: Vector3) -> StringName:
	var left := _left_of(_horiz(facing))
	for side: Vector3i in [left, -left]:
		var mate := _door_mate(def, place + side)
		if mate.is_empty():
			continue
		var mate_left := _left_of(_horiz(mate["facing"]))
		var hinge_at: Vector3i = place + side + (mate_left if str(mate["hinge"]) != "right" else -mate_left)
		if hinge_at != place:
			return &"right" if side == left else &"left"
	var up := Vector3i(0, 1, 0)
	var left_faces := _solid_face(place + left) + _solid_face(place + left + up)
	var right_faces := _solid_face(place - left) + _solid_face(place - left + up)
	if left_faces != right_faces:
		return &"left" if left_faces > right_faces else &"right"
	var off := at - Vector3(place) - Vector3(0.5, 0, 0.5)
	return &"right" if off.x * float(left.x) + off.z * float(left.z) < 0.0 else &"left"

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

func _drop_selected(all: bool) -> void:
	var stack := inventory.get_slot(selected_slot)
	if stack.is_empty():
		return
	var n: int = stack.count if all else 1
	var look := _look_dir()
	Mc.entities.spawn(&"mc:item", eye_pos() + look * 0.3, {
		"stack": {"item_id": String(stack.item_id), "count": n, "data": stack.data.duplicate()},
		"thrown": true,
	})
	inventory.set_slot(selected_slot, stack.with_count(stack.count - n))
