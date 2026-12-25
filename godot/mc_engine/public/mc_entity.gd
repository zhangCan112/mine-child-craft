class_name McEntity
extends CharacterBody3D

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _GoalSelector := preload("res://mc_engine/internal/goal_selector.gd")
const _NavGrid := preload("res://mc_engine/internal/nav_grid.gd")
const _ModelBuilder := preload("res://mc_engine/internal/model_builder.gd")
const _Combat := preload("res://mc_engine/internal/combat.gd")
const _EquipCombat := preload("res://mc_engine/internal/equipment_combat.gd")
const _LightEngine := preload("res://mc_engine/internal/light_engine.gd")
const _Fluid := preload("res://mc_engine/internal/fluid_engine.gd")
const _EnvDmg := preload("res://mc_engine/internal/environment_damage.gd")
const _FallingTnt := preload("res://mc_engine/internal/falling_tnt.gd")
const _ChunkView := preload("res://mc_engine/internal/chunk_view.gd")
const _StatusEffects := preload("res://mc_engine/internal/status_effects.gd")
const _GameRules := preload("res://mc_engine/internal/gamerules.gd")
const _AiTuning := preload("res://mc_engine/internal/ai_tuning.gd")
const _NightVision := preload("res://mc_engine/internal/night_vision.gd")
const _RedstoneRuntime := preload("res://mc_engine/internal/redstone_runtime.gd")
const _Vibrations := preload("res://mc_engine/internal/vibrations.gd")
const _Rails := preload("res://mc_engine/internal/automation_rails.gd")
const _Shapes := preload("res://mc_engine/internal/rail_shapes.gd")
const _BlockShapes := preload("res://mc_engine/internal/block_shapes.gd")
const _DoorOpener := preload("res://mc_engine/internal/door_opener.gd")

static var _mr_tick: int = -1
static var _mr_rev: int = -1
static var _mr_cb_h: int = 0
static var _mr_cb_o: int = 0
static var _mr_cache: Dictionary = {}
static var _sr_tick: int = -1
static var _sr_rev: int = -1
static var _sr_cb_h: int = 0
static var _sr_cb_o: int = 0
static var _sr_cache: Dictionary = {}
static var _tex_cache: Dictionary = {}
static var _item_cfg_tick: int = -1
static var _item_cfg_rev: int = -1
static var _item_cfg: Dictionary = {}
static var _item_grid_tick: int = -1
static var _item_grid: Dictionary = {}
const _ITEM_VOID_MARGIN: float = 64.0

static func _swing_rules() -> Dictionary:
	var t_now: int = int(Mc.clock.tick_count) if Mc.clock != null else -1
	var cb: Callable = Mc.hooks.get_hook(&"rule") if Mc.hooks != null else Callable()
	var cb_h: int = cb.hash()
	var cb_o: int = cb.get_object_id()
	var rev: int = _GameRules.rev
	if t_now > 0 and t_now == _sr_tick and rev == _sr_rev and cb_h == _sr_cb_h and cb_o == _sr_cb_o \
			and not _sr_cache.is_empty():
		return _sr_cache
	var cfg := {
		"per": float(_Rule.value(&"limb_swing_per_block")),
		"amp": float(_Rule.value(&"limb_swing_amp")),
	}
	if t_now > 0:
		_sr_tick = t_now
		_sr_rev = rev
		_sr_cb_h = cb_h
		_sr_cb_o = cb_o
		_sr_cache = cfg
	return cfg

static func _mob_rules() -> Dictionary:
	var t_now: int = int(Mc.clock.tick_count) if Mc.clock != null else -1
	var cb: Callable = Mc.hooks.get_hook(&"rule") if Mc.hooks != null else Callable()
	var cb_h: int = cb.hash()
	var cb_o: int = cb.get_object_id()
	var rev: int = _GameRules.rev
	if t_now > 0 and t_now == _mr_tick and rev == _mr_rev and cb_h == _mr_cb_h and cb_o == _mr_cb_o \
			and not _mr_cache.is_empty():
		return _mr_cache
	var r: float = float(_Rule.value(&"entity_tick_range"))
	var cfg := {
		"tick_range": r,
		"tick_range_sq": r * r,
		"gravity": float(_Rule.value(&"gravity")),
		"v_drag": float(_Rule.value(&"vertical_drag")),
		"jump_v": float(_Rule.value(&"jump_velocity")),
		"water_drag": float(_Rule.value(&"water_drag")),
		"aq_land": float(_Rule.value(&"aquatic_land_mult")),
		"light_iv": int(_Rule.value(&"entity_light_interval_ticks")),
		"light_min": float(_Rule.value(&"entity_light_min")),
		"desp_far": float(_Rule.value(&"despawn_far_dist")),
		"desp_near": float(_Rule.value(&"despawn_near_dist")),
		"desp_idle": int(_Rule.value(&"despawn_idle_ticks")),
		"desp_chance": float(_Rule.value(&"despawn_chance")),
		"burn_sky": int(_Rule.value(&"daylight_burn_sky_light")),
		"g_drag": float(_Rule.value(&"ground_drag")),
		"ai_speed": float(_Rule.value(&"ai_speed_scale")),
		"ai_move": float(_Rule.value(&"ai_move_speed_scale")),
		"ai_react": float(_Rule.value(&"ai_reaction_scale")),
		"ai_overrides": _Rule.value(&"ai_entity_overrides"),
	}
	if t_now > 0:
		_mr_tick = t_now
		_mr_rev = rev
		_mr_cb_h = cb_h
		_mr_cb_o = cb_o
		_mr_cache = cfg
	return cfg

var def: McEntityDef = null
var health: float:
	get:
		return _health
var rng: RandomNumberGenerator = RandomNumberGenerator.new()
var data: Dictionary = {}

var _health: float = 1.0

var _seq: int = 0

var _tp_wait_id: int = 0

var _v: Vector3 = Vector3.ZERO
var _age: int = 0
var _pickup_delay: int = 0
var _item_dormant: bool = false
var _item_resting: bool = false
var _item_rest_ticks: int = 0
var _fall_vy: float = 0.0
var _visual: Node3D = null

var _dead: bool = false

var _invuln: int = 0
var _last_damage: float = 0.0

var _selector: RefCounted = null
var _nav: RefCounted = null
var _wish: Vector3 = Vector3.ZERO
var _jump_req: bool = false

var _impulse: Vector3 = Vector3.ZERO
var _kb: Vector3 = Vector3.ZERO

var _in_water: bool = false

var _frozen: bool = false

var _idle: bool = false
var _slide_tick: bool = false
var _rail_ride: Dictionary = {}
var _effects: Dictionary = {}
var _effect_mods: Dictionary = {}
var _absorption: float = 0.0

var _swing_init: bool = false
var _pose_tail: int = 0

var _mats: Array[StandardMaterial3D] = []
var _mat_base := Color(1, 1, 1, 1)
var _last_tint := Color(1, 1, 1, 1)
var _feet_tick: int = -1
var _feet_cell := Vector3i.ZERO
var _feet_st: McBlockState = null
var _light_scale: float = 1.0
var _flash_left: int = 0
var _part_mats: Dictionary = {}
var _last_part_hash: int = 0
var _last_tex_path := ""
var _orig_tex: Texture2D = null
var _held_node: Sprite3D = null
var _last_held := ""

var _swell_scaled: bool = false
var _dying_left: int = 0
var _death_total: int = 0
var _last_pos := Vector3.ZERO

var _rig: Dictionary = {}
var _pose_opts: Dictionary = {
	"tick": 0,
	"airborne": false,
	"in_water": false,
	"aiming": false,
	"attack_t": 0.0,
}
var _head_base: Vector3 = Vector3.ZERO
var _head_yaw: float = 0.0
var _head_pitch: float = 0.0
var _anim_tick: int = 0
var _flash_swell: bool = false

const _ATLAS_GRID := 16
const _CELL_PX := 16
const _ATLAS_PX := _ATLAS_GRID * _CELL_PX

const _ANIM_ALIASES: Dictionary = {
	&"fly": [&"flying", &"move"],
	&"walk": [&"move.v2", &"walk_floor", &"move"],
	&"swim": [&"swim", &"walk_floor_underwater", &"move"],
	&"attack": [&"attack_bare_hand", &"ram_attack", &"tongue"],
	&"idle": [&"idle_floor", &"idle_underwater", &"resting"],
	&"sit": [&"sitting", &"sit"],
}

signal died(entity)
signal hurt(entity, amount)
signal nav_finished(reached: bool)

func _ready() -> void:
	if def == null:
		def = McEntityDef.new()
	_health = _max_hp()
	if def.kind == &"mob":
		var doors := _DoorOpener.new(self)
		if doors.setup():
			_door_opener = doors
	if def.kind == &"item" or def.kind == &"xp_orb":
		collision_layer = McEntities.LAYER_ITEM
	elif def.kind == &"projectile":
		collision_layer = McEntities.LAYER_PROJECTILE
	else:
		collision_layer = McEntities.LAYER_ENTITY
	collision_mask = McEntities.LAYER_BLOCK
	if _find_shape() == null:
		_build_collision()
	rng.seed = hash([Mc.world.seed, def.id, _seq])
	if def.kind == &"item":
		if data.get("thrown", false):
			_pickup_delay = int(_Rule.value(&"pickup_delay_thrown_ticks"))
		else:
			_pickup_delay = int(_Rule.value(&"pickup_delay_ticks"))
		_build_visual()
	elif def.kind == &"xp_orb":
		_build_visual()
	elif def.kind == &"mob":
		_build_visual()
	elif def.kind == &"projectile":
		_build_visual()
	elif def.kind == &"falling_block" or def.kind == &"tnt":
		_build_block_visual()
	if def.kind == &"item" or def.kind == &"xp_orb":
		Mc.clock.tick.connect(_on_clock_tick)
	elif def.kind == &"projectile":
		Mc.clock.tick.connect(_on_clock_tick)
	elif def.kind == &"falling_block" or def.kind == &"tnt":
		Mc.clock.tick.connect(_on_clock_tick)
	elif def.kind == &"mob":
		up_direction = Vector3.UP
		_frozen = Mc.world != null and _ChunkView.is_pending(
			Mc.world.chunk_of(_Topo.floor_pos(global_position)))
		Mc.clock.tick.connect(_on_clock_tick)
	if _selector == null:
		_selector = _GoalSelector.new()
	for entry_v in def.goals:
		var entry: Dictionary = entry_v
		var tpl_v: Variant = entry.get("goal")
		if not (tpl_v is McGoal):
			continue
		var tpl := tpl_v as McGoal
		var g := (tpl.get_script() as GDScript).new() as McGoal
		for p in tpl.get_property_list():
			if int(p.usage) & PROPERTY_USAGE_SCRIPT_VARIABLE == 0:
				continue
			var pn := String(p.name)
			if pn == "controls" or pn.begins_with("_"):
				continue
			g.set(pn, tpl.get(pn))
		_selector.add(g, int(entry.get("priority", 0)))
	if _selector.size() > 0 and not Mc.clock.tick.is_connected(_on_clock_tick):
		Mc.clock.tick.connect(_on_clock_tick)

func add_effect(id: StringName, duration: int, amplifier: int = 0) -> void:
	_StatusEffects.add(_effects, id, duration, amplifier)
	var shield := _StatusEffects.shield_for(id, amplifier) if duration > 0 else 0.0
	if shield > 0.0:
		_absorption = minf(_absorption + shield, float(_Rule.value(&"absorption_max")))

func remove_effect(id: StringName) -> void:
	_StatusEffects.remove(_effects, id)

func get_effects() -> Array[Dictionary]:
	return _StatusEffects.list(_effects)

func _on_clock_tick(_n: int) -> void:
	if def == null:
		return
	_slide_tick = true
	if def.kind == &"item" or def.kind == &"xp_orb":
		if _item_dormant:
			_tick_item_dormant()
		else:
			_tick_item_orb()
		return
	if def.kind == &"projectile":
		_tick_projectile()
		return
	if def.kind == &"falling_block":
		_tick_falling_block()
		return
	if def.kind == &"tnt":
		_tick_tnt()
		return
	_frozen = def.kind == &"mob" and (_out_of_sim_range() \
		or (Mc.world != null and _ChunkView.is_pending(
			Mc.world.chunk_of(_Topo.floor_pos(global_position)))))
	if not _frozen and _dying_left <= 0:
		var ridden: bool = data.has("rider") and is_instance_valid(data.get("rider"))
		if def.kind == &"mob" and bool(data.get("sitting", false)):
			_wish = Vector3.ZERO
			_jump_req = false
			data.erase("wish3d")
			stop_nav()
		if _selector != null and _selector.size() > 0 and not ridden:
			_selector.tick(self)
			if _nav != null:
				_nav.progress()
			var move_wish := _wish
			if def.physics_kind == &"flyer" and data.get("wish3d") is Vector3:
				var fw := data["wish3d"] as Vector3
				move_wish = Vector3(fw.x, 0, fw.z)
			if _door_opener != null:
				_door_opener.tick()
			_integrate()
			_wish = Vector3.ZERO
			_jump_req = false
			_apply_look_at(move_wish)
		elif ridden or data.has("ride_drive"):
			_integrate()
			_apply_look_at(Vector3.ZERO)
		elif def.kind == &"mob" and (_kb != Vector3.ZERO or _impulse != Vector3.ZERO
				or def.physics_kind == &"rail" or bool(data.get(&"mc:drive", false))):
			_integrate()
			var drive_wish: Variant = data.get("wish3d")
			if bool(data.get(&"mc:drive", false)) and drive_wish is Vector3:
				var drive_dir: Vector3 = drive_wish
				_apply_look_at(drive_dir)
	if def.kind == &"mob":
		if _invuln > 0:
			_invuln -= 1
		_tick_visual()
		if _frozen:
			if def.despawns:
				_tick_despawn()
			return
		_tick_mob()

func _out_of_sim_range() -> bool:
	var r_sq: float = float(_mob_rules()["tick_range_sq"])
	if r_sq <= 0:
		return false
	if Mc.game == null or Mc.game.player == null or not is_instance_valid(Mc.game.player):
		return false
	var o: Vector3 = Mc.game.player.global_position
	var dx: float = global_position.x - o.x
	var dz: float = global_position.z - o.z
	return dx * dx + dz * dz > r_sq

func _integrate() -> void:
	if def == null or def.physics_kind == &"static" or def.physics_kind == &"ballistic":
		return
	if def.physics_kind == &"rail":
		_integrate_rail()
		return
	var aquatic := def.category == &"aquatic"
	var has_w3 := data.has("wish3d") and data["wish3d"] is Vector3
	if not aquatic and not has_w3 and _idle and is_on_floor() and not _jump_req \
			and _wish.is_zero_approx() and _kb.is_zero_approx() and _impulse.is_zero_approx() \
			and _v.is_zero_approx() and not data.has("ride_drive") and not data.has("wish_y"):
		if Mc.world != null:
			var fc0 := _Topo.floor_pos(global_position)
			var fs0 := _block_at_tick(fc0)
			if fs0 == null or fs0.is_air() or fs0.def() == null or not (fs0.def() as McBlockDef).is_fluid:
				_in_water = false
				return
	_idle = false
	var mr := _mob_rules()
	var mult := _speed_mult() * _ai_move_scale(mr)
	if def.physics_kind == &"flyer":
		var w: Vector3 = _wish
		if has_w3:
			w = data["wish3d"]
		_v = w * def.move_speed * mult
		velocity = (_v + _impulse) * 20
		_impulse = Vector3.ZERO
		return
	_update_in_water()
	if _in_water and (aquatic or has_w3):
		var w3: Vector3 = _wish
		if data.has("wish3d") and data["wish3d"] is Vector3:
			w3 = data["wish3d"]
		var drag: float = float(mr["water_drag"])
		_v = _v * drag + w3 * def.move_speed * mult * (1.0 - drag)
		if data.has("wish_y"):
			_v.y = float(data["wish_y"])
		if is_on_floor():
			_v.y = maxf(_v.y, 0)
		velocity = (_v + _impulse) * 20
		_impulse = Vector3.ZERO
		return
	var ride_v: Variant = data.get("ride_drive")
	if ride_v is Vector3:
		var drv := ride_v as Vector3
		var yaw_v: Variant = data.get("ride_yaw")
		if yaw_v is float or yaw_v is int:
			rotation.y = float(yaw_v)
		_v.x = drv.x
		_v.z = drv.z
		if drv.y > 0:
			_v.y = drv.y
		else:
			_v.y = (_v.y - float(mr["gravity"])) * float(mr["v_drag"])
			if is_on_floor():
				_v.y = maxf(_v.y, 0)
		velocity = (_v + _impulse) * 20
		_impulse = Vector3.ZERO
		data.erase("ride_drive")
		return
	if aquatic:
		mult *= float(mr["aq_land"])
	var kb_drag: float = float(mr["g_drag"])
	_kb.x *= kb_drag
	_kb.z *= kb_drag
	if _kb.length_squared() < 0.01 * 0.01:
		_kb = Vector3.ZERO
	_v.x = _wish.x * def.move_speed * mult + _kb.x
	_v.z = _wish.z * def.move_speed * mult + _kb.z
	_v.y = (_v.y - float(mr["gravity"])) * float(mr["v_drag"])
	if _v.y < 0 and data.has("slow_fall"):
		_v.y *= float(data["slow_fall"])
	if _v.y < 0 and bool(_effect_mods.get("slow_fall", false)):
		_v.y *= 0.5
	if _jump_req and is_on_floor():
		_v.y = float(mr["jump_v"]) + float(_effect_mods.get("jump_add", 0.0))
	elif aquatic and not _in_water and not bool(data.get("amphibious", false)) \
			and bool(data.get("flop", false)) and is_on_floor() \
			and int(data.get("_dry", 0)) >= 15 \
			and (int(Mc.clock.tick_count) + _seq) % 16 == 0:
		_v.y = float(mr["jump_v"]) * 0.5
		_v.x += (rng.randf() * 2 - 1) * 0.1
		_v.z += (rng.randf() * 2 - 1) * 0.1
	if is_on_floor():
		_v.y = maxf(_v.y, 0)
	if data.has("wish_y"):
		_v.y = maxf(_v.y, float(data["wish_y"]))
	if Mc.world != null:
		var feet_cell := _Topo.floor_pos(global_position)
		var fst := _block_at_tick(feet_cell)
		if fst != null and not fst.is_air() and fst.def() != null and (fst.def() as McBlockDef).is_fluid:
			var flow := _Fluid.flow_vector(feet_cell)
			_v.x += flow.x
			_v.z += flow.z
	velocity = (_v + _impulse) * 20
	_impulse = Vector3.ZERO
	_idle = is_on_floor() and velocity.is_zero_approx()

func _integrate_rail() -> void:
	var mr := _mob_rules()
	var drive := {}
	var drive_v: Variant = data.get("ride_drive")
	if drive_v is Vector3:
		drive["push"] = drive_v
		data.erase("ride_drive")
	var gravity: float = float(mr["gravity"])
	var on_floor := is_on_floor()
	var info: Dictionary = {}
	var cell := _Topo.floor_pos(global_position)
	if Mc.world != null:
		cell = _RedstoneRuntime.cart_cell(global_position)
		info = _RedstoneRuntime.rail_info(_block_at_tick(cell), cell)
	if info.is_empty():
		_rail_ride = {}
		collision_mask = McEntities.LAYER_BLOCK
		gravity = float(_Rule.value(&"minecart_off_rail_gravity"))
		if on_floor:
			var fric: float = float(mr["g_drag"])
			_v.x *= fric
			_v.z *= fric
	else:
		if int(data.get("fuel", 0)) > 0:
			drive["furnace"] = float(_Rule.value(&"furnace_minecart_speed"))
			var facing_v: Variant = data.get("facing", Vector3.ZERO)
			if facing_v is Vector3:
				drive["facing"] = facing_v
		var drag := _Rails.cart_drag(self)
		if drag < 1.0:
			drive["drag"] = drag
		var start_v: Variant = info.get("start", Vector3.ZERO)
		if start_v is Vector3:
			drive["start"] = start_v
		var res: Dictionary = _Rails.step_minecart(global_position, _v, StringName(String(info["kind"])),
			StringName(String(info["shape"])), bool(info["powered"]), drive)
		_v = res["vel"]
		var asc := Vector3i(res["asc"])
		if asc == Vector3i.ZERO:
			_rail_ride = {}
			collision_mask = McEntities.LAYER_BLOCK
		else:
			_rail_ride = {"cell": cell, "asc": asc, "top": _rail_top(cell)}
			collision_mask = 0
	_v.y = (_v.y - gravity) * float(mr["v_drag"])
	if on_floor:
		_v.y = maxf(_v.y, float(0))
	velocity = (_v + _impulse) * 20
	_impulse = Vector3.ZERO
	if _v.length_squared() > 0:
		_apply_look_at(Vector3(_v.x, float(0), _v.z))

func _rail_top(cell: Vector3i) -> float:
	var top := float(0)
	for box in _BlockShapes.boxes_for(_block_at_tick(cell)):
		top = maxf(top, box.end.y)
	return top

func _rail_follow() -> void:
	var asc := Vector3i.ZERO
	if not _rail_ride.is_empty():
		var cell: Vector3i = _rail_ride["cell"]
		asc = _rail_ride["asc"]
		global_position.y = float(cell.y) + float(_rail_ride["top"]) + _Shapes.climb_at(global_position, cell, asc)
	if _visual == null or not is_instance_valid(_visual):
		return
	var tilt := PI / float(4)
	var want := Vector3(-tilt * float(asc.z), float(0), tilt * float(asc.x))
	if _visual.rotation.is_equal_approx(want):
		return
	_visual.rotation = _visual.rotation.lerp(want, 0.5)

func _speed_mult() -> float:
	var v: Variant = data.get(&"speed_mult", 1.0)
	var em := float(_effect_mods.get("speed_mult", 1.0))
	var bm := 1.0
	if bool(data.get("baby", false)):
		var bv := float(data.get("baby_speed_mult", 0))
		if bv > 0:
			bm = bv
	if v is float or v is int:
		return maxf(float(v), 0.0) * em * bm
	return em * bm

func _ai_move_scale(mr: Dictionary = {}) -> float:
	if mr.is_empty():
		return _AiTuning.move_scale(self)
	return _AiTuning.move_scale(self, float(mr["ai_speed"]), float(mr["ai_move"]),
		mr["ai_overrides"])

func _ai_reaction_scale(mr: Dictionary = {}) -> float:
	if mr.is_empty():
		return _AiTuning.reaction_scale(self)
	return _AiTuning.reaction_scale(self, float(mr["ai_speed"]), float(mr["ai_react"]),
		mr["ai_overrides"])

func _apply_look_at(move_dir: Vector3 = Vector3.ZERO) -> void:
	var flat := Vector3.ZERO
	var look: Variant = data.get("look_at")
	if look is Vector3:
		var p := look as Vector3
		flat = Vector3(p.x - global_position.x, 0, p.z - global_position.z)
		data.erase("look_at")
	elif move_dir.length_squared() > 0.01 * 0.01:
		flat = Vector3(move_dir.x, 0, move_dir.z)
	var head_only := false
	if look is Vector3 and _rig.has("head") and _rig.get("head") is Node3D \
			and move_dir.length_squared() <= 0.01 * 0.01 and flat.length() > 0.01:
		var want_h := atan2(-flat.x, -flat.z)
		var diff_h := wrapf(want_h - rotation.y, -PI, PI)
		if absf(diff_h) <= PI / float(3):
			head_only = true
	if flat.length() > 0.01 and not head_only:
		var want := atan2(-flat.x, -flat.z)
		var diff := wrapf(want - rotation.y, -PI, PI)
		var r_scale := clampf(_ai_reaction_scale(_mob_rules()), float(1) / float(8), float(4))
		var step := clampf((PI / float(4)) * r_scale, PI / float(16), PI)
		rotation.y += clampf(diff, -step, step)
	_head_look(look if look is Vector3 else null)
	_flyer_pitch()

func _head_look(look_v: Variant) -> void:
	if def == null:
		return
	if look_v == null and absf(_head_yaw) < 0.01 and absf(_head_pitch) < 0.01:
		return
	var head_v: Variant = _rig.get("head")
	if not is_instance_valid(head_v) or not (head_v is Node3D):
		return
	var target_yaw := 0.0
	var target_pitch := 0.0
	if look_v is Vector3:
		var p := look_v as Vector3
		var eye := global_position + Vector3(0, def.hitbox.y * float(3) / float(4), 0)
		var rel := p - eye
		var flat := Vector3(rel.x, 0, rel.z)
		var hd := flat.length()
		if hd > 0.01:
			var yaw_diff := wrapf(atan2(-flat.x, -flat.z) - rotation.y, -PI, PI)
			target_yaw = clampf(yaw_diff, -PI / float(3), PI / float(3))
			target_pitch = clampf(atan2(rel.y, hd), -PI / float(4), PI / float(4))
	if _head_anim_drives():
		return
	var head := head_v as Node3D
	_head_yaw = lerpf(_head_yaw, target_yaw, float(1) / float(4))
	_head_pitch = lerpf(_head_pitch, target_pitch, float(1) / float(4))
	if look_v == null and absf(_head_yaw) < 0.01 and absf(_head_pitch) < 0.01:
		_head_yaw = 0.0
		_head_pitch = 0.0
	head.rotation = Vector3(_head_base.x + _head_pitch, _head_base.y + _head_yaw, _head_base.z)

func _head_anim_drives() -> bool:
	var ap_v: Variant = _rig.get("ap")
	if not is_instance_valid(ap_v) or not (ap_v is AnimationPlayer):
		return false
	var ap := ap_v as AnimationPlayer
	if not ap.is_playing():
		return false
	var cur := ap.current_animation
	if cur == "" or not ap.has_animation(cur):
		return false
	var anim := ap.get_animation(cur)
	for t in range(anim.get_track_count()):
		if String(anim.track_get_path(t)).contains("head"):
			return true
	return false

func _flyer_pitch() -> void:
	if def == null or def.physics_kind != &"flyer":
		return
	if _visual == null or not is_instance_valid(_visual):
		return
	var w_v: Variant = data.get("wish3d")
	if not (w_v is Vector3):
		return
	var w := w_v as Vector3
	var target := clampf(atan2(w.y, Vector2(w.x, w.z).length()), -PI / float(6), PI / float(6))
	_visual.rotation.x = lerpf(_visual.rotation.x, target, float(1) / float(4))

func _nav_finish(reached: bool) -> void:
	nav_finished.emit(reached)

func _exit_tree() -> void:
	if _nav != null:
		_nav.dispose()
		_nav = null
	if Mc.clock != null and Mc.clock.tick.is_connected(_on_clock_tick):
		Mc.clock.tick.disconnect(_on_clock_tick)

static var _item_box_shapes: Dictionary = {}
static var _item_meshes: Dictionary = {}

static func _shared_item_shape(s: float) -> BoxShape3D:
	var key := int(round(s * float(1000)))
	var cached: Variant = _item_box_shapes.get(key)
	if cached is BoxShape3D:
		return cached as BoxShape3D
	var box := BoxShape3D.new()
	box.size = Vector3(s, s, s)
	_item_box_shapes[key] = box
	return box

func _build_collision() -> void:
	var old := _find_shape()
	if old != null:
		old.free()
	if def == null:
		def = McEntityDef.new()
	var shape := CollisionShape3D.new()
	if def.kind == &"item" or def.kind == &"xp_orb":
		var s := _hit_size()
		shape.shape = _shared_item_shape(s)
		shape.position = Vector3(0, s * 0.5, 0)
	else:
		var h: float = maxf(def.hitbox.y, 0.1)
		if def.hitbox.x > def.hitbox.y:
			var box := BoxShape3D.new()
			box.size = Vector3(def.hitbox.x, h, def.hitbox.x)
			shape.shape = box
		else:
			var capsule := CapsuleShape3D.new()
			capsule.radius = def.hitbox.x / 2
			capsule.height = h
			shape.shape = capsule
		shape.position = Vector3(0, h / 2, 0)
	add_child(shape)

func _hit_size() -> float:
	var key := &"item_hitbox" if def.kind == &"item" else &"xp_orb_hitbox"
	return float(_Rule.read(key, def.hitbox.x))

func _build_visual() -> void:
	var baked := get_node_or_null(^"Visual") as Node3D
	if baked != null:
		_visual = baked
		_setup_visual_mats(baked)
		_refresh_rig()
		_last_pos = global_position
		return
	if def != null and (def.kind == &"mob" or def.kind == &"projectile") and def.visual != null:
		_build_mob_visual()
		return
	var s := _hit_size()
	var tex := _atlas_texture() if def.kind == &"item" else null
	var cell := _atlas_cell(def.id) if tex != null else -1
	if def.kind == &"item":
		var idef := _stack_item_def()
		if idef != null and idef.icon != null and (idef.place_block == &"" or cell < 0):
			var sp := Sprite3D.new()
			sp.texture = idef.icon
			sp.pixel_size = s / float(_CELL_PX)
			sp.billboard = BaseMaterial3D.BILLBOARD_ENABLED
			sp.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
			sp.position = Vector3(0, s * 0.5, 0)
			add_child(sp)
			_visual = sp
			return
	var mi := MeshInstance3D.new()
	var grid := _atlas_grid() if (tex != null and cell >= 0) else 0
	var tex_id: int = tex.get_instance_id() if tex != null else 0
	var mkey := [def.kind, int(round(s * float(1000))), tex_id, cell, grid]
	var mesh_v: Variant = _item_meshes.get(mkey)
	if mesh_v is BoxMesh:
		mi.mesh = mesh_v as BoxMesh
	else:
		var mesh := BoxMesh.new()
		mesh.size = Vector3(s, s, s)
		var mat := StandardMaterial3D.new()
		if def.kind == &"item":
			if tex != null and cell >= 0:
				@warning_ignore("integer_division")
				var gx := cell % grid
				@warning_ignore("integer_division")
				var gy := cell / grid
				mat.albedo_texture = tex
				mat.uv1_scale = Vector3.ONE / float(grid)
				mat.uv1_offset = Vector3(gx, gy, 0) / float(grid)
				mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
			else:
				mat.albedo_color = Color(0.5, 0.5, 0.5)
		else:
			mat.albedo_color = Color(0.5, 1.0, 0)
		mesh.material = mat
		_item_meshes[mkey] = mesh
		mi.mesh = mesh
	mi.position = Vector3(0, s * 0.5, 0)
	add_child(mi)
	_visual = mi

func _atlas_texture() -> Texture2D:
	if Mc.world == null:
		return null
	var v: Variant = Mc.world.block_material.get_shader_parameter("atlas")
	if v is Texture2D:
		return v
	return null

func _stack_item_def() -> McItemDef:
	var st_v: Variant = data.get("stack", {})
	if Mc.items == null or not (st_v is Dictionary):
		return null
	var id_v: Variant = (st_v as Dictionary).get("item_id", null)
	if not (id_v is String or id_v is StringName):
		return null
	var id := StringName(id_v)
	if not Mc.items.has(id):
		return null
	return Mc.items.get_def(id) as McItemDef

func _atlas_cell(id: StringName) -> int:
	var mat: ShaderMaterial = Mc.world.block_material
	var idef := _stack_item_def()
	if idef != null and idef.place_block != &"":
		id = idef.place_block
	if not mat.has_meta(&"atlas_map"):
		return absi(hash(String(id))) % (_ATLAS_GRID * _ATLAS_GRID)
	var map_v: Variant = mat.get_meta(&"atlas_map")
	if not (map_v is Dictionary):
		return -1
	var map: Dictionary = map_v
	var entry_v: Variant = map.get(id, map.get(String(id), null))
	if not (entry_v is Dictionary):
		return -1
	var rect_v: Variant = (entry_v as Dictionary).get(&"side", null)
	if not (rect_v is Array) or (rect_v as Array).size() < 4:
		return -1
	var size := float(_ATLAS_PX)
	var meta_v: Variant = map.get("_meta", null)
	if meta_v is Dictionary and (meta_v as Dictionary).has("size"):
		size = float(meta_v["size"])
	var rect: Array = rect_v
	var grid := _atlas_grid()
	return int(round(float(rect[0]) * size / float(_CELL_PX))) + int(round(float(rect[1]) * size / float(_CELL_PX))) * grid

func _atlas_grid() -> int:
	if Mc.world != null and Mc.world.block_material.has_meta(&"atlas_grid"):
		return int(Mc.world.block_material.get_meta(&"atlas_grid"))
	return _ATLAS_GRID

func _process(delta: float) -> void:
	if _visual != null and is_instance_valid(_visual) and def != null \
			and (def.kind == &"item" or def.kind == &"xp_orb"):
		_visual.rotate_y(delta)

func _physics_process(_delta: float) -> void:
	if def == null:
		return
	if def.kind == &"item" or def.kind == &"xp_orb":
		if _dead or _item_dormant or _item_resting:
			return
		velocity = _v * 20
		move_and_slide()
		return
	if def.kind == &"falling_block" or def.kind == &"tnt":
		if _dead:
			return
		velocity = _v * 20
		move_and_slide()
		return
	if def.kind == &"mob" and def.physics_kind != &"static" and def.physics_kind != &"ballistic" \
			and not _frozen:
		if _idle and not _slide_tick:
			return
		_slide_tick = false
		move_and_slide()
		if def.physics_kind == &"rail":
			_rail_follow()
		var rider_v: Variant = data.get("rider")
		if is_instance_valid(rider_v) and rider_v is Node3D:
			(rider_v as Node3D).global_position = global_position + Vector3(0, def.hitbox.y, 0)

static func _item_rules() -> Dictionary:
	var tn: int = int(Mc.clock.tick_count) if Mc.clock != null else -1
	var rev: int = _GameRules.rev
	if tn == _item_cfg_tick and rev == _item_cfg_rev and not _item_cfg.is_empty():
		return _item_cfg
	var hb_v: Variant = _Rule.value(&"player_hitbox_stand")
	var hb: Vector2 = hb_v if hb_v is Vector2 else Vector2(0.5, 2)
	var range_v: float = float(_Rule.value(&"entity_tick_range"))
	var pv: Variant = Mc.game.player if Mc.game != null else null
	var player: Node3D = pv as Node3D if pv != null and is_instance_valid(pv) and pv is Node3D else null
	var pickup_range: float = float(_Rule.value(&"item_pickup_range"))
	_item_cfg = {
		"gravity": float(_Rule.value(&"item_gravity")),
		"drag": float(_Rule.value(&"item_drag")),
		"friction": float(_Rule.value(&"item_ground_friction")),
		"despawn": int(_Rule.value(&"item_despawn_ticks")),
		"merge": float(_Rule.value(&"item_merge_dist")),
		"pickup_range": pickup_range,
		"pickup_range_sq": pickup_range * pickup_range,
		"pickup_delay": int(_Rule.value(&"pickup_delay_ticks")),
		"pickup_h": float(hb.y),
		"tick_range_sq": range_v * range_v,
		"player": player,
		"ppos": player.global_position if player != null else Vector3.INF,
	}
	_item_cfg_tick = tn
	_item_cfg_rev = rev
	return _item_cfg

static func _item_grid_cell(x: int, z: int) -> int:
	return ((x & 0xFFF) << 12) | (z & 0xFFF)

static func _item_ensure_grid(tn: int) -> void:
	if tn == _item_grid_tick:
		return
	_item_grid_tick = tn
	_item_grid.clear()
	var min_y: float = float(_Topo._MIN_Y) - _ITEM_VOID_MARGIN
	for e: McEntity in Mc.entities.all():
		if e == null or not is_instance_valid(e) or e._dead:
			continue
		if e.def == null or e.def.kind != &"item" or e._item_dormant:
			continue
		var p: Vector3 = e.global_position
		if p.y < min_y:
			continue
		var key := _item_grid_cell(floori(p.x), floori(p.z))
		var bucket_v: Variant = _item_grid.get(key)
		if bucket_v == null:
			_item_grid[key] = [e]
		else:
			(bucket_v as Array).append(e)

func _item_out_of_range(cfg: Dictionary) -> bool:
	var range_sq: float = float(cfg["tick_range_sq"])
	if range_sq <= 0.0:
		return false
	var pp: Vector3 = cfg["ppos"]
	if pp == Vector3.INF:
		return false
	var dx: float = global_position.x - pp.x
	var dy: float = global_position.y - pp.y
	var dz: float = global_position.z - pp.z
	return dx * dx + dy * dy + dz * dz > range_sq

func _item_support_ok() -> bool:
	if Mc.world == null:
		return false
	var cell := _Topo.floor_pos(global_position - Vector3(0, 0.5, 0))
	var st := Mc.world.get_block(cell)
	if st == null or st.is_air():
		return false
	var d := st.def()
	return d != null and not d.is_fluid and d.hitbox != "none"

func _item_update_rest() -> void:
	var rest := is_on_floor() and is_zero_approx(_v.x) and is_zero_approx(_v.z)
	if rest and _item_support_ok():
		if not _item_resting:
			_item_resting = true
			_item_rest_ticks = 0
			set_physics_process(false)
		return
	if _item_resting:
		_item_resting = false
		_item_rest_ticks = 0
		set_physics_process(true)

func _item_wake_rest() -> void:
	if _item_resting:
		_item_resting = false
		_item_rest_ticks = 0
		if not _item_dormant:
			set_physics_process(true)

func _item_wake_motion() -> void:
	_item_wake_rest()
	if _item_dormant:
		_item_dormant = false
		set_process(true)
		set_physics_process(true)

func _tick_item_dormant() -> void:
	var tn: int = int(Mc.clock.tick_count) if Mc.clock != null else -1
	if tn != _item_cfg_tick or _item_cfg.is_empty():
		_item_rules()
	var cfg := _item_cfg
	if _item_out_of_range(cfg):
		return
	_item_dormant = false
	set_process(true)
	set_physics_process(true)
	_tick_item_orb()

func _tick_item_rest() -> void:
	var tn: int = int(Mc.clock.tick_count) if Mc.clock != null else -1
	if tn != _item_cfg_tick or _item_cfg.is_empty():
		_item_rules()
	var cfg := _item_cfg
	_age += 1
	var rest_lim: int = int(cfg["despawn"])
	if rest_lim > 0 and _age >= rest_lim:
		despawn(false)
		return
	if _pickup_delay > 0:
		_pickup_delay -= 1
	if _pickup_delay == 0 and _item_pickup_near(cfg):
		_try_pickup(cfg)
		if _dead:
			return
	_item_rest_ticks += 1
	if _item_rest_ticks < 4:
		return
	_item_rest_ticks = 0
	var cell := _Topo.floor_pos(global_position)
	if not Mc.world.is_loaded(Mc.world.chunk_of(cell)):
		return
	if _item_out_of_range(cfg):
		_item_dormant = true
		_item_resting = false
		set_process(false)
		set_physics_process(false)
		return
	if not _item_support_ok():
		_item_resting = false
		set_physics_process(true)
		return
	if Mc.world.fluid_level(cell) >= 0:
		_item_resting = false
		set_physics_process(true)

func _tick_item_orb() -> void:
	if _dead:
		return
	if _item_resting:
		_tick_item_rest()
		return
	var feet_cell := _Topo.floor_pos(global_position)
	if not Mc.world.is_loaded(Mc.world.chunk_of(feet_cell)):
		return
	if global_position.y < float(_Topo._MIN_Y) - _ITEM_VOID_MARGIN:
		despawn(false)
		return
	var tn: int = int(Mc.clock.tick_count) if Mc.clock != null else -1
	if tn != _item_cfg_tick or _item_cfg.is_empty():
		_item_rules()
	var cfg := _item_cfg
	if _item_out_of_range(cfg):
		if not _item_dormant:
			_item_dormant = true
			_item_resting = false
			set_process(false)
			set_physics_process(false)
		_age += 1
		var far_lim: int = int(cfg["despawn"])
		if far_lim > 0 and _age >= far_lim:
			despawn(false)
		return
	if _item_dormant:
		_item_dormant = false
		set_process(true)
		set_physics_process(true)
	var drag: float = float(cfg["drag"])
	_v.y = (_v.y - float(cfg["gravity"])) * drag
	if is_on_ceiling():
		_v.y = minf(_v.y, 0)
	if is_on_floor():
		var f: float = float(cfg["friction"])
		_v.x *= f
		_v.z *= f
		if _fall_vy < -0.1:
			_Vibrations.emit(feet_cell, &"hit_ground")
		_fall_vy = 0.0
	else:
		_v.x *= drag
		_v.z *= drag
		_fall_vy = minf(_fall_vy, _v.y)
	if Mc.world.fluid_level(feet_cell) >= 0:
		var flow := _Fluid.flow_vector(feet_cell)
		_v.x += flow.x
		_v.z += flow.z
	_age += 1
	if def.kind == &"item":
		_try_merge(cfg)
	_pickup_delay = maxi(0, _pickup_delay - 1)
	if _pickup_delay == 0 and _item_pickup_near(cfg):
		_try_pickup(cfg)
		if _dead:
			return
	var despawn_ticks: int = int(cfg["despawn"])
	if despawn_ticks > 0 and _age >= despawn_ticks:
		despawn(false)
		return
	_item_update_rest()

func _tick_projectile() -> void:
	if _dead:
		return
	var tv := _read_tint()
	if not tv.is_equal_approx(_last_tint):
		_last_tint = tv
		_apply_mats()
	if data.has("stuck"):
		_age += 1
		var life_stuck := int(_Rule.read(&"arrow_life_ticks", 0))
		if life_stuck > 0 and _age >= life_stuck:
			despawn(false)
		return
	var g := float(data.get("gravity", _Rule.read(&"projectile_gravity", 0.0)))
	var drag := float(_Rule.read(&"projectile_drag", 1.0))
	_v.y = _v.y - g
	_v *= drag
	var from := global_position
	var to := from + _v
	var seg := to - from
	var dist := seg.length()
	if dist > 0.01:
		var layers := McEntities.LAYER_BLOCK | McEntities.LAYER_ENTITY | McEntities.LAYER_PLAYER
		var step := seg / dist
		var hit := Mc.entities.raycast(from, step, dist + 0.01, layers)
		var owner_v: Variant = data.get("owner")
		if is_instance_valid(owner_v) and owner_v is Node3D and hit.entity == (owner_v as Node3D):
			hit = Mc.entities.raycast(hit.position + step * 0.01, step,
				dist + 0.01 - from.distance_to(hit.position), layers)
		if hit.hit_kind == &"entity" and hit.entity != null:
			_projectile_hit(hit.position, hit.entity)
			return
		if hit.hit_kind == &"block":
			_projectile_hit(hit.position, null)
			return
	global_position = to
	velocity = _v * 20
	if _v.length_squared() > 0.01 * 0.01 and _visual != null and is_instance_valid(_visual):
		_visual.rotation = Vector3(atan2(_v.y, Vector2(_v.x, _v.z).length()),
			atan2(-_v.x, -_v.z), 0)
	_age += 1
	var life := int(_Rule.read(&"arrow_life_ticks", 0))
	if life > 0 and _age >= life:
		despawn(false)

func _apply_proj_effects(target: Node3D, at := Vector3.INF, falloff := 0.0) -> void:
	var eff_v: Variant = data.get("effects")
	if not (eff_v is Array) or target == null or not is_instance_valid(target):
		return
	if not target.has_method("add_effect"):
		return
	var factor := 1.0
	if falloff > 0.0 and at.is_finite():
		factor = clampf(1.0 - (target.global_position - at).length() / falloff, 0.0, 1.0)
	for ef_v in (eff_v as Array):
		if not (ef_v is Dictionary):
			continue
		var ef := ef_v as Dictionary
		var id := StringName(String(ef.get("id", "")))
		var dur := int(ef.get("duration", 0))
		if factor < 1.0 and not _StatusEffects.is_instant(id):
			dur = int(float(dur) * factor)
		if dur <= 0:
			continue
		target.call("add_effect", id, dur, int(ef.get("amplifier", 0)))

func _projectile_hit(pos: Vector3, target: Node3D) -> void:
	var owner_v: Variant = data.get("owner")
	var attacker: Node3D = owner_v as Node3D if (is_instance_valid(owner_v) and owner_v is Node3D) else null
	var dmg := float(data.get("damage", 0.0))
	var sr := float(data.get("splash_radius", 0.0))
	if sr > 0.0:
		var pd := float(data.get("damage", float(_Rule.read(&"potion_damage", 0.0))))
		var falloff := float(_Rule.read(&"potion_splash_falloff", 0.0))
		for t_v in Mc.entities.overlap(pos, sr,
				McEntities.LAYER_PLAYER | McEntities.LAYER_ENTITY):
			var t := t_v as Node3D
			if t == null or not is_instance_valid(t) or t == self:
				continue
			if t.has_method("damage") and t.get("health") != null \
					and float(t.get("health")) > 0.0 and pd > 0.0:
				t.call("damage", pd, {"kind": &"attack", "attacker": attacker, "projectile": true})
			_apply_proj_effects(t, pos, falloff)
		despawn(false)
		return
	if target != null and is_instance_valid(target):
		_apply_proj_effects(target)
		if target.has_method("damage") and dmg > 0.0:
			target.call("damage", dmg, {"kind": &"attack", "attacker": attacker, "projectile": true})
		despawn(false)
		return
	var cell := _Topo.floor_pos(pos + _v.normalized() * (1.0 / 1000)) if _v.length_squared() > 0.0 \
			else _Topo.floor_pos(pos)
	_RedstoneRuntime.projectile_strike(cell, pos, self)
	if bool(data.get("no_stick", false)):
		despawn(false)
		return
	data["stuck"] = true
	data["hit_cell"] = cell
	_v = Vector3.ZERO
	velocity = Vector3.ZERO

func _tick_falling_block() -> void:
	if _dead:
		return
	if Mc.world == null or not Mc.world.is_loaded(
			Mc.world.chunk_of(_Topo.floor_pos(global_position))):
		return
	_age += 1
	var rules := {
		"falling_block_gravity": _Rule.value(&"falling_block_gravity"),
		"falling_block_drag": _Rule.value(&"falling_block_drag"),
		"falling_block_max_ticks": _Rule.value(&"falling_block_max_ticks"),
	}
	var res: Dictionary = _FallingTnt.step_falling(global_position, _v, _age,
		is_on_floor(), rules)
	var action := StringName(String(res.get("action", &"noop")))
	if action == &"noop":
		return
	if action == &"drop":
		_spawn_block_drop()
		despawn(false)
		return
	var v_v: Variant = res.get("v", Vector3.ZERO)
	_v = v_v if v_v is Vector3 else Vector3.ZERO
	if action == &"move":
		velocity = _v * 20
		return
	_land_block()

func _land_block() -> void:
	var id_v: Variant = data.get("block_id")
	if not (id_v is String or id_v is StringName) \
			or not Mc.blocks.has(StringName(String(id_v))):
		_spawn_block_drop()
		despawn(false)
		return
	var props_v: Variant = data.get("props", {})
	var props: Dictionary = props_v if props_v is Dictionary else {}
	var cell := _Topo.floor_pos(global_position + Vector3(0, 0.5, 0))
	var st := Mc.world.get_block(cell)
	if st == null or st.is_air() \
			or (st.def() != null and (st.def() as McBlockDef).is_replaceable):
		Mc.world.edit(cell, Mc.blocks.state(StringName(String(id_v)), props), &"entity")
		despawn(false)
		return
	_spawn_block_drop()
	despawn(false)

func _spawn_block_drop() -> void:
	var id_v: Variant = data.get("block_id")
	if not (id_v is String or id_v is StringName):
		return
	Mc.entities.spawn(&"mc:item", global_position + Vector3(0, 0.5, 0), {
		"stack": {"item_id": StringName(String(id_v)), "count": 1, "data": {}},
	})

func _tick_tnt() -> void:
	if _dead:
		return
	if Mc.world == null or not Mc.world.is_loaded(
			Mc.world.chunk_of(_Topo.floor_pos(global_position))):
		return
	var fuse := int(data.get("fuse", int(_Rule.value(&"tnt_fuse_ticks"))))
	var rules := {
		"falling_block_gravity": _Rule.value(&"falling_block_gravity"),
		"falling_block_drag": _Rule.value(&"falling_block_drag"),
		"tnt_power": _Rule.value(&"tnt_power"),
	}
	var res: Dictionary = _FallingTnt.step_tnt(_v, fuse, is_on_floor(), rules)
	var v_v: Variant = res.get("v", Vector3.ZERO)
	_v = v_v if v_v is Vector3 else Vector3.ZERO
	var left := int(res.get("fuse", fuse))
	data["fuse"] = left
	if StringName(String(res.get("action", &"tick"))) != &"explode":
		return
	var power := float(res.get("power", 0))
	despawn(false)
	if power > 0:
		Mc.world.explode(global_position, power, self)

func _build_block_visual() -> void:
	var id_v: Variant = data.get("block_id")
	if not (id_v is String or id_v is StringName):
		return
	var id := StringName(String(id_v))
	if Mc.world == null or not Mc.blocks.has(id):
		return
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = Vector3.ONE
	var mat := StandardMaterial3D.new()
	var tex := _atlas_texture()
	var cell := _atlas_cell(id) if tex != null else -1
	if tex != null and cell >= 0:
		var grid := _atlas_grid()
		@warning_ignore("integer_division")
		var gx := cell % grid
		@warning_ignore("integer_division")
		var gy := cell / grid
		mat.albedo_texture = tex
		mat.uv1_scale = Vector3.ONE / float(grid)
		mat.uv1_offset = Vector3(gx, gy, 0) / float(grid)
		mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	else:
		mat.albedo_color = Color(0.5, 0.5, 0.5)
	mesh.material = mat
	mi.mesh = mesh
	mi.position = Vector3(0, 0.5, 0)
	add_child(mi)
	_visual = mi

func _try_merge(cfg: Dictionary) -> void:
	var dist: float = float(cfg["merge"])
	if dist <= 0.0:
		return
	var tn: int = int(Mc.clock.tick_count) if Mc.clock != null else -1
	_item_ensure_grid(tn)
	var r := int(ceil(dist))
	var x0 := floori(global_position.x)
	var z0 := floori(global_position.z)
	var mine: McStack = null
	for dx in range(-r, r + 1):
		var kx := ((x0 + dx) & 0xFFF) << 12
		for dz in range(-r, r + 1):
			var bucket_v: Variant = _item_grid.get(kx | ((z0 + dz) & 0xFFF))
			if bucket_v == null:
				continue
			for other_v in (bucket_v as Array):
				if other_v == self or not is_instance_valid(other_v):
					continue
				var other: McEntity = other_v
				if other._dead:
					continue
				if other.def == null or other.def.kind != &"item":
					continue
				if mine == null:
					mine = _stack()
					if mine == null or mine.is_empty():
						return
				var theirs: McStack = other._stack()
				if not mine.can_merge(theirs):
					continue
				if global_position.distance_to(other.global_position) > dist:
					continue
				mine.count += theirs.count
				data["stack"]["count"] = mine.count
				_age = mini(_age, other._age)
				_pickup_delay = mini(_pickup_delay, other._pickup_delay)
				other.despawn(false)
				return

func _item_pickup_near(cfg: Dictionary) -> bool:
	var pp: Vector3 = cfg["ppos"]
	if pp == Vector3.INF:
		return false
	var dx: float = global_position.x - pp.x
	var dz: float = global_position.z - pp.z
	if dx * dx + dz * dz > float(cfg["pickup_range_sq"]):
		return false
	var r: float = float(cfg["pickup_range"])
	return global_position.y >= pp.y - r and global_position.y <= pp.y + float(cfg["pickup_h"]) + r

func _try_pickup(cfg: Dictionary) -> void:
	var pv: Variant = cfg["player"]
	if pv == null or not is_instance_valid(pv) or not (pv is Node3D):
		return
	var p := pv as Node3D
	if p is McPlayer and (p as McPlayer).health <= 0:
		return
	if not _in_pickup_range(p, cfg):
		return
	if def.kind == &"xp_orb":
		if p.has_method("add_xp"):
			p.call("add_xp", int(data.get("value", 0)))
		if Mc.audio != null:
			Mc.audio.play(&"entity.experience_orb.pickup", global_position)
		despawn(false)
		return
	var s := _stack()
	if s == null or s.is_empty():
		return
	var inv_v: Variant = p.get("inventory")
	if not (inv_v is McInventory):
		return
	var left: int = (inv_v as McInventory).add(s)
	if left == 0:
		Mc.events.emit(&"item_picked_up", [p, s])
		despawn(false)
	else:
		data["stack"]["count"] = left
		_pickup_delay = int(cfg["pickup_delay"])

func _player() -> Node:
	if Mc.game != null and Mc.game.player != null:
		return Mc.game.player
	return null

func _in_pickup_range(p: Node3D, cfg: Dictionary) -> bool:
	var r: float = float(cfg["pickup_range"])
	var pp := p.global_position
	var dx: float = global_position.x - pp.x
	var dz: float = global_position.z - pp.z
	if dx * dx + dz * dz > r * r:
		return false
	var top: float = pp.y + float(cfg["pickup_h"])
	return global_position.y >= pp.y - r and global_position.y <= top + r

func _stack() -> McStack:
	var v: Variant = data.get("stack")
	if not (v is Dictionary):
		return null
	var d: Dictionary = v
	var s := McStack.new()
	s.item_id = StringName(String(d.get("item_id", "")))
	s.count = int(d.get("count", 0))
	var sd: Variant = d.get("data", {})
	if sd is Dictionary:
		s.data = sd
	return s

func _find_shape() -> CollisionShape3D:
	for c in get_children():
		if c is CollisionShape3D:
			return c
	return null

func damage(amount: float, source: Dictionary) -> bool:
	if _dead or _dying_left > 0:
		return false
	if bool(data.get(&"mc:damage_immune", false)):
		return false
	if bool(data.get(&"mc:projectile_immune", false)) and bool(source.get("projectile", false)):
		return false
	var cb := Mc.hooks.get_hook(&"damage_amount")
	if cb.is_valid():
		amount = float(cb.call(self, amount, source))
	if amount <= 0.0:
		return false
	if def.physics_kind == &"rail" and float(_Rule.value(&"minecart_damage_scale")) > 0 \
			and int(_Rule.value(&"minecart_break_threshold")) > 0:
		return _hurt_cart(amount, source)
	var kind := StringName(String(source.get("kind", "")))
	if _EnvDmg.damage_gated(kind):
		return false
	var armor := float(data.get("armor", 0.0))
	if armor > 0.0 and kind != &"fall" and kind != &"drown" and kind != &"on_fire" \
			and not _EquipCombat.kind_bypasses(kind):
		amount = _EquipCombat.reduce_damage(amount, armor, 0.0, 0, kind)
	if kind != &"void" and kind != &"starvation":
		amount *= float(_effect_mods.get("damage_taken_mult", 1.0))
	if _absorption > 0.0 and amount > 0.0:
		var used := minf(_absorption, amount)
		_absorption -= used
		amount -= used
	if amount <= 0.0:
		return false
	var full := amount
	var pierce := bool(source.get("pierce", false))
	if _invuln > 0 and not pierce:
		if amount <= _last_damage:
			return false
		amount -= _last_damage
	if not pierce:
		_last_damage = full
	if _invuln == 0:
		_invuln = int(_Rule.value(&"invulnerable_ticks"))
	data["_last_hurt_kind"] = String(source.get("kind", ""))
	_health = clampf(_health - amount, 0.0, _max_hp())
	hurt.emit(self, amount)
	if Mc.events != null:
		Mc.events.emit(&"entity_hurt", [self, amount, source])
	var attacker_v: Variant = source.get("attacker")
	if is_instance_valid(attacker_v) and attacker_v is Node3D:
		var kb_v: Variant = source.get("knockback")
		if kb_v is Vector3:
			knockback(kb_v)
		else:
			knockback(_Combat.knockback_vec(
				global_position - (attacker_v as Node3D).global_position,
				_Rule.value(&"knockback"), 0.0))
	if _health <= 0.0:
		_die(source)
		return true
	if def.kind == &"mob":
		_flash_hurt()
	return true

func _hurt_cart(amount: float, source: Dictionary) -> bool:
	if _dead or _dying_left > 0:
		return false
	var dmg := int(data.get("damage", 0)) + int(round(amount * float(_Rule.value(&"minecart_damage_scale"))))
	data["damage"] = dmg
	data["_last_hurt_kind"] = String(source.get("kind", ""))
	var attacker_v: Variant = source.get("attacker")
	if is_instance_valid(attacker_v) and attacker_v is McPlayer:
		data["hurt_by"] = attacker_v
	hurt.emit(self, amount)
	if dmg <= int(_Rule.value(&"minecart_break_threshold")):
		_flash_hurt()
		return true
	if String(_Rails.cart_kind(def)) == "tnt" and (_v.length_squared() > float(0) \
			or int(data.get("_fire", 0)) > 0):
		_Rails.cart_explode(self)
		return true
	_die(source)
	return true

func _die(source: Dictionary) -> void:
	_dead = true
	_v = Vector3.ZERO
	_kb = Vector3.ZERO
	velocity = Vector3.ZERO
	died.emit(self)
	var cause := StringName(String(source.get("kind", "")))
	if Mc.events != null:
		Mc.events.emit(&"entity_died", [self, cause])
	_settle_loot(cause)
	var dt := int(_Rule.value(&"death_anim_ticks"))
	if def.kind == &"mob" and dt > 0:
		_dying_left = dt
		_death_total = dt
	else:
		_remove()

func _settle_loot(cause: StringName) -> void:
	if bool(data.get("no_loot", false)):
		return
	var drops_cb := Mc.hooks.get_hook(&"entity_drops")
	if drops_cb.is_valid():
		var looting := 0
		var by_v: Variant = data.get("hurt_by")
		if is_instance_valid(by_v) and by_v is McPlayer:
			var pl := by_v as McPlayer
			var held := pl.inventory.get_slot(pl.selected_slot)
			var ench_v: Variant = held.data.get("enchants", {})
			if ench_v is Dictionary:
				looting = int((ench_v as Dictionary).get("looting", 0))
		var ctx := {
			"last_attacker": data.get("hurt_by"),
			"looting_level": looting,
			"cause": cause,
			"burning": bool(data.get("burning", false)) or cause == &"on_fire",
		}
		var drops_v: Variant = drops_cb.call(self, ctx)
		if drops_v is Array:
			for d_v in drops_v:
				var d := d_v as McStack
				if d == null or d.is_empty():
					continue
				Mc.entities.spawn(&"mc:item", global_position + Vector3(0, 0.5, 0), {
					"stack": {"item_id": String(d.item_id), "count": d.count,
						"data": d.data.duplicate()},
				})
	var xp_cb := Mc.hooks.get_hook(&"xp_reward")
	if not xp_cb.is_valid():
		return
	var xp := int(xp_cb.call({"entity": self}, {"attacker": data.get("hurt_by"), "tool": null}))
	if xp > 0:
		Mc.entities.spawn(&"mc:xp_orb", global_position, {"value": xp})

func _max_hp() -> float:
	var v: Variant = data.get("max_health", 0)
	if (v is float or v is int) and float(v) > 0.0:
		return float(v)
	return def.max_health

func heal(amount: float) -> void:
	_health = minf(_max_hp(), _health + amount)

func despawn(drop_loot := false) -> void:
	if _dead:
		return
	if drop_loot:
		_settle_loot(StringName(String(data.get("_last_hurt_kind", ""))))
	_remove()

func _remove() -> void:
	_dead = true
	if Mc.entities != null:
		Mc.entities._forget(self)
	queue_free()

func knockback(v: Vector3) -> void:
	_v.x += v.x
	_v.z += v.z
	_v.y = maxf(_v.y, v.y)
	_kb.x += v.x
	_kb.z += v.z
	_idle = false
	velocity = (_v + _impulse) * 20
	if def != null and (def.kind == &"item" or def.kind == &"xp_orb"):
		_item_wake_motion()

func teleport(pos: Vector3) -> void:
	_tp_wait_id += 1
	if Mc.world != null and not Mc.world.is_loaded(
			Mc.world.chunk_of(_Topo.floor_pos(pos))):
		Mc.world.ready_at(pos).connect(_on_tp_ready.bind(pos, _tp_wait_id))
		return
	_tp_land(pos)

func _on_tp_ready(ok: bool, pos: Vector3, wait_id: int) -> void:
	if ok and wait_id == _tp_wait_id:
		_tp_land(pos)

func _tp_land(pos: Vector3) -> void:
	global_position = pos
	_kb = Vector3.ZERO
	velocity = Vector3.ZERO
	_idle = false
	if def != null and (def.kind == &"item" or def.kind == &"xp_orb"):
		_item_wake_motion()
	force_update_transform()

func launch(v: Vector3) -> void:
	velocity = v
	if def != null and (def.kind == &"item" or def.kind == &"xp_orb"):
		_v = v / float(20)
		_item_wake_motion()
	elif def != null and def.kind == &"projectile":
		_v = v / float(20)
		var owner_v: Variant = data.get("owner")
		var shooter: Node3D = owner_v as Node3D if is_instance_valid(owner_v) and owner_v is Node3D else null
		_Vibrations.emit(_Topo.floor_pos(global_position), &"projectile_shoot", shooter)
	elif def != null and def.kind == &"mob":
		_impulse += v / float(20)
		_idle = false

func nav_to(target: Vector3) -> void:
	_nav_grid().nav_to(target)

func stop_nav() -> void:
	_nav_grid().stop_nav()

func _nav_grid() -> RefCounted:
	if _nav == null:
		_nav = _NavGrid.new(self)
	return _nav

var _door_opener: _DoorOpener = null

func can_see(target: Vector3) -> bool:
	var d := global_position.distance_to(target)
	var reach := def.follow_range
	var see_v: Variant = _Rule.value(&"invisibility_see_range")
	if float(see_v) > 0.0 and Mc.game != null and Mc.game.player != null:
		var p: Node3D = Mc.game.player
		if is_instance_valid(p) and _StatusEffects.invisible(p.call("get_effects")) \
				and _point_of_body(target, p.global_position):
			reach = minf(reach, float(see_v))
	if d > reach:
		return false
	var eye := global_position + Vector3(0, def.hitbox.y * float(3) / float(4), 0)
	var diff := target - eye
	var ed := diff.length()
	if ed <= 0.01:
		return true
	var hit := Mc.entities.raycast(eye, diff / ed, ed, McEntities.LAYER_BLOCK)
	return hit.hit_kind != &"block"

func _point_of_body(target: Vector3, origin: Vector3) -> bool:
	var top := float(_Rule.value(&"eye_height_stand")) + 1.0
	return absf(target.x - origin.x) <= 1.0 and absf(target.z - origin.z) <= 1.0 \
		and target.y >= origin.y - 1.0 and target.y <= origin.y + top

func _ignite(ticks: int) -> void:
	if ticks <= 0 or def == null:
		return
	data["burning"] = true
	data["_burn_src"] = &"hot"
	data["_fire"] = maxi(int(data.get("_fire", 0)), ticks)

func play_anim(name: StringName) -> void:
	if _visual == null or not is_instance_valid(_visual):
		return
	var ap := _visual.get_node_or_null(NodePath("AnimationPlayer")) as AnimationPlayer
	if ap == null:
		return
	if ap.has_animation(name) and ap.get_animation(name).get_track_count() > 0:
		ap.play(name)
		return
	var aliases: Array = _ANIM_ALIASES.get(name, [])
	for a_v: Variant in aliases:
		var alias := StringName(String(a_v))
		if ap.has_animation(alias) and ap.get_animation(alias).get_track_count() > 0:
			ap.play(alias)
			return
	if ap.has_animation(name):
		ap.play(name)

func add_goal(goal: McGoal, priority: int) -> void:
	_selector.add(goal, priority)
	if not Mc.clock.tick.is_connected(_on_clock_tick):
		Mc.clock.tick.connect(_on_clock_tick)

func remove_goal(goal: McGoal) -> void:
	_selector.remove(goal, self)

func target() -> Node3D:
	var v: Variant = data.get("target")
	if is_instance_valid(v) and v is Node3D:
		return v as Node3D
	return null

func _tick_mob() -> void:
	if _dead:
		return
	_effect_mods = _StatusEffects.tick_host(_effects, self, int(Mc.clock.tick_count), false)
	if float(_effect_mods.get("absorption", 0.0)) <= 0.0:
		_absorption = 0.0
	_update_in_water()
	if def.despawns:
		_tick_despawn()
	if def.burns_in_daylight:
		_tick_burn()
	_env_tick_mob()
	if def.category == &"aquatic":
		_tick_drown()
	if bool(data.get("baby", false)):
		if _visual != null and is_instance_valid(_visual) \
				and not data.has("swell_vec") and not data.has("swell_scale") \
				and not data.has("squish") \
				and _visual.scale != Vector3.ONE * 0.5:
			_visual.scale = Vector3.ONE * 0.5
		if int(data.get("baby_until", 0)) > 0 and Mc.clock != null \
				and int(Mc.clock.tick_count) >= int(data["baby_until"]):
			data.erase("baby")
			data.erase("baby_until")
			if _visual != null and is_instance_valid(_visual):
				_visual.scale = Vector3.ONE

func _block_at_tick(cell: Vector3i) -> McBlockState:
	var tn := int(Mc.clock.tick_count) if Mc.clock != null else -1
	if tn > 0 and tn == _feet_tick and cell == _feet_cell:
		return _feet_st
	var st := Mc.world.get_block(cell)
	if tn > 0:
		_feet_tick = tn
		_feet_cell = cell
		_feet_st = st
	return st

func _update_in_water() -> void:
	if def == null or Mc.world == null:
		return
	_in_water = _cell_fluid(global_position + Vector3.UP * def.hitbox.y * 0.5)

func _cell_fluid(p: Vector3) -> bool:
	var st := _block_at_tick(_Topo.floor_pos(p))
	return st != null and st.def() != null and (st.def() as McBlockDef).is_fluid \
		and (st.def() as McBlockDef).light_emission == 0

func _tick_drown() -> void:
	if bool(data.get("amphibious", false)):
		data["_dry"] = 0
		return
	if bool(data.get("air_breather", false)):
		if _in_water:
			data["_dry"] = 0
			var sub := int(data.get("_submerged", 0)) + 1
			data["_submerged"] = sub
			var lim := int(data.get("submerged_limit_ticks", 0))
			var every := int(_Rule.value(&"drown_damage_ticks"))
			if lim > 0 and every > 0 and sub >= lim and (sub - lim) % every == 0:
				damage(float(_Rule.value(&"drown_damage")), {"kind": &"drown"})
		else:
			data["_submerged"] = 0
			var dry := int(data.get("_dry", 0)) + 1
			data["_dry"] = dry
			var dlim := int(data.get("dry_limit_ticks", 0))
			var ev := int(_Rule.value(&"drown_damage_ticks"))
			if dlim > 0 and ev > 0 and dry >= dlim and (dry - dlim) % ev == 0:
				damage(float(_Rule.value(&"drown_damage")), {"kind": &"drown"})
		return
	if bool(data.get("rain_wet", false)):
		data["_dry"] = 0
		return
	if _in_water:
		data["_dry"] = 0
		return
	var dry2 := int(data.get("_dry", 0)) + 1
	data["_dry"] = dry2
	var hold := int(_Rule.value(&"aquatic_drown_ticks"))
	if int(data.get("dry_limit_ticks", 0)) > 0:
		hold = int(data.get("dry_limit_ticks", 0))
	var every2 := int(_Rule.value(&"drown_damage_ticks"))
	if hold > 0 and every2 > 0 and dry2 >= hold and (dry2 - hold) % every2 == 0:
		damage(float(_Rule.value(&"drown_damage")), {"kind": &"drown"})

func _tick_despawn() -> void:
	var mr := _mob_rules()
	var far: float = float(mr["desp_far"])
	if far <= 0:
		return
	var p := _player() as Node3D
	if p == null:
		return
	var d_sq := global_position.distance_squared_to(p.global_position)
	if d_sq > far * far:
		despawn(false)
		return
	if _frozen:
		return
	var near: float = float(mr["desp_near"])
	if d_sq > near * near:
		var idle_n: int = int(data.get("_idle", 0)) + 1
		data["_idle"] = idle_n
		if idle_n >= int(mr["desp_idle"]) and rng.randf() < float(mr["desp_chance"]):
			despawn(false)
	elif data.has("_idle") and int(data["_idle"]) != 0:
		data["_idle"] = 0

func _tick_burn() -> void:
	var sky := Mc.world.get_sky_light(
		_Topo.floor_pos(global_position + Vector3(0, def.hitbox.y, 0)))
	var threshold: int = int(_mob_rules()["burn_sky"])
	if sky >= threshold and not _env_wet():
		data["burning"] = true
		data["_burn_src"] = &"day"
	elif StringName(String(data.get("_burn_src", &""))) != &"hot":
		if bool(data.get("burning", false)):
			data["burning"] = false
			data["_fire"] = 0

func _env_tick_mob() -> void:
	if Mc.world == null:
		return
	var cfg := _EnvDmg.tick_config()
	var feet := _Topo.floor_pos(global_position)
	var feet_st := _block_at_tick(feet)
	var lava := false
	var hot := false
	var wet_feet := false
	var in_snow := false
	if feet_st != null and not feet_st.is_air():
		var fd := feet_st.def()
		if fd != null:
			if fd.is_fluid:
				if fd.light_emission > 0:
					lava = true
				else:
					wet_feet = true
			hot = lava or _EnvDmg.state_matches_set(feet_st, cfg["fire_tags"])
			in_snow = _EnvDmg.state_matches_set(feet_st, cfg["snow_tags"])
	var fire: int = int(data.get("_fire", 0))
	var burning: bool = bool(data.get("burning", false))
	var dur: int = int(cfg["fire_dur"])
	if hot:
		data["burning"] = true
		data["_burn_src"] = &"hot"
		fire = maxi(fire, dur)
		data["_fire"] = fire
	elif fire > 0 or burning:
		var wet := wet_feet
		if not wet:
			var up_st := Mc.world.get_block(feet + Vector3i(0, 1, 0))
			if up_st != null and not up_st.is_air():
				var ud := up_st.def()
				if ud != null and ud.is_fluid and ud.light_emission == 0:
					wet = true
		if wet:
			data["burning"] = false
			data["_burn_src"] = &""
			fire = 0
			data["_fire"] = 0
		elif burning and StringName(String(data.get("_burn_src", &""))) == &"day":
			fire = maxi(fire, dur)
			data["_fire"] = fire
		elif fire > 0:
			fire -= 1
			if fire == 0:
				data["burning"] = false
				data["_burn_src"] = &""
			data["_fire"] = fire
	var snow: int = int(data.get("_snow", 0))
	if in_snow and not bool(data.get("freeze_immune", false)):
		snow = mini(snow + 1, maxi(int(cfg["freeze_ticks"]), 1))
		data["_snow"] = snow
	elif snow != 0:
		snow = 0
		data["_snow"] = 0
	var head_cell := _Topo.floor_pos(global_position + Vector3(0, def.hitbox.y * float(3) / 4, 0))
	var head_st := feet_st if head_cell == feet else Mc.world.get_block(head_cell)
	var head_solid := false
	if head_st != null and not head_st.is_air():
		var hd := head_st.def()
		if hd != null and not hd.is_fluid and hd.light_opacity >= 15 and hd.hitbox == "full":
			head_solid = true
	var vmin: int = int(cfg["void_min_y"])
	var in_void: bool = vmin > -1000 and global_position.y < float(vmin)
	var cactus := false
	if int(cfg["cactus_ticks"]) > 0:
		var env_t := int(data.get("_env_ticks", 0))
		if not _idle or env_t > 0 or (int(Mc.clock.tick_count) + _seq) % 4 == 0:
			cactus = _EnvDmg.adjacent_matches_set(feet, feet_st, cfg["cactus_tags"])
	var fire_eff: int = 0 if bool(_effect_mods.get("fire_immune", false)) else fire
	var lava_eff: bool = false if bool(_effect_mods.get("fire_immune", false)) else lava
	if not lava_eff and fire_eff <= 0 and not head_solid and not in_void and not cactus and snow <= 0:
		if data.has("_env_ticks") and int(data["_env_ticks"]) != 0:
			data["_env_kind"] = &""
			data["_env_ticks"] = 0
		return
	var flags := {
		"lava": lava_eff,
		"fire_left": fire_eff,
		"head_solid": head_solid,
		"void": in_void,
		"cactus": cactus,
		"snow_ticks": snow,
		"creative": false,
	}
	var res: Dictionary = _EnvDmg.evaluate(flags, cfg["rules"])
	if res.is_empty():
		data["_env_kind"] = &""
		data["_env_ticks"] = 0
		return
	var kind := StringName(String(res.get("kind", &"")))
	if kind != StringName(String(data.get("_env_kind", &""))):
		data["_env_kind"] = kind
		data["_env_ticks"] = 0
	var ticks := int(data.get("_env_ticks", 0)) + 1
	data["_env_ticks"] = ticks
	var iv := int(res.get("interval", 0))
	if iv <= 0 or ticks % iv != 0:
		return
	damage(float(res.get("amount", 0)), {"kind": kind})

func _env_wet() -> bool:
	for dy in range(2):
		var st := Mc.world.get_block(_Topo.floor_pos(global_position) + Vector3i(0, dy, 0))
		if st != null and st.def() != null:
			var d := st.def() as McBlockDef
			if d.is_fluid and d.light_emission == 0:
				return true
	return false

func _is_lava_cell(pos: Vector3i) -> bool:
	var st := Mc.world.get_block(pos)
	if st == null or st.def() == null:
		return false
	var d := st.def()
	return d.is_fluid and d.light_emission > 0

func _head_in_solid() -> bool:
	var st := Mc.world.get_block(
		_Topo.floor_pos(global_position + Vector3(0, def.hitbox.y * float(3) / 4, 0)))
	if st == null or st.is_air() or st.def() == null:
		return false
	var d := st.def()
	if d.is_fluid:
		return false
	return d.light_opacity >= 15 and d.hitbox == "full"

func _build_mob_visual() -> void:
	var ents := Mc.entities
	if ents == null:
		return
	var scene := def.visual
	var probe := scene.instantiate() as Node3D
	if probe != null and probe.has_meta(&"geo_json"):
		var geo_path := String(probe.get_meta(&"geo_json"))
		var anim_path := String(probe.get_meta(&"anim_json"))
		var tex_path := String(probe.get_meta(&"texture", ""))
		probe.free()
		var tpl_v: Variant = ents._visual_cache.get(def.id)
		var tpl := tpl_v as Node3D
		if tpl == null or not is_instance_valid(tpl):
			var geo := _ModelBuilder.load_json(geo_path)
			var an := _ModelBuilder.load_json(anim_path)
			var tex: Texture2D = null
			if tex_path != "":
				tex = load(tex_path) as Texture2D
			tpl = _ModelBuilder.build(def.id, geo, an, tex)
			ents._visual_cache[def.id] = tpl
		var inst := tpl.duplicate() as Node3D
		_setup_visual_mats(inst)
		add_child(inst)
		_visual = inst
		_refresh_rig()
		_last_pos = global_position
		return
	if probe != null:
		add_child(probe)
		_visual = probe
		_setup_visual_mats(probe)

func _refresh_rig() -> void:
	_rig = _ModelBuilder.collect_rig(_visual)
	var head_v: Variant = _rig.get("head")
	if is_instance_valid(head_v) and head_v is Node3D:
		_head_base = (head_v as Node3D).rotation
	else:
		_head_base = Vector3.ZERO
	_head_yaw = 0.0
	_head_pitch = 0.0

static var _merged_meshes: Dictionary = {}

static func _merge_mesh_surfaces(am: ArrayMesh) -> ArrayMesh:
	var key: int = am.get_instance_id()
	var cached: Variant = _merged_meshes.get(key)
	if cached is ArrayMesh:
		return cached as ArrayMesh
	var sv := PackedVector3Array()
	var sn := PackedVector3Array()
	var su := PackedVector2Array()
	var si := PackedInt32Array()
	var sc := PackedColorArray()
	var has_c := false
	for s in range(am.get_surface_count()):
		var arr := am.surface_get_arrays(s)
		var v_v: Variant = arr[Mesh.ARRAY_VERTEX]
		if not (v_v is PackedVector3Array):
			continue
		var av: PackedVector3Array = v_v
		var base := sv.size()
		sv.append_array(av)
		var n_v: Variant = arr[Mesh.ARRAY_NORMAL]
		if n_v is PackedVector3Array:
			sn.append_array(n_v as PackedVector3Array)
		var u_v: Variant = arr[Mesh.ARRAY_TEX_UV]
		if u_v is PackedVector2Array:
			su.append_array(u_v as PackedVector2Array)
		var c_v: Variant = arr[Mesh.ARRAY_COLOR]
		if c_v is PackedColorArray:
			has_c = true
			sc.append_array(c_v as PackedColorArray)
		var i_v: Variant = arr[Mesh.ARRAY_INDEX]
		if i_v is PackedInt32Array:
			for iv: int in (i_v as PackedInt32Array):
				si.append(iv + base)
		else:
			for j in range(av.size()):
				si.append(base + j)
	var out := ArrayMesh.new()
	if not sv.is_empty():
		var a := Array()
		a.resize(Mesh.ARRAY_MAX)
		a[Mesh.ARRAY_VERTEX] = sv
		if sn.size() == sv.size():
			a[Mesh.ARRAY_NORMAL] = sn
		if su.size() == sv.size():
			a[Mesh.ARRAY_TEX_UV] = su
		if has_c and sc.size() == sv.size():
			a[Mesh.ARRAY_COLOR] = sc
		a[Mesh.ARRAY_INDEX] = si
		out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	_merged_meshes[key] = out
	return out

func _setup_visual_mats(root: Node3D) -> void:
	_mats.clear()
	_part_mats.clear()
	_orig_tex = null
	_last_tex_path = ""
	_mat_base = Color(1, 1, 1, 1)
	_light_scale = 1.0
	var cloned: Dictionary = {}
	_instance_materials(root, cloned)
	_tick_light()
	_last_tint = _read_tint()
	_apply_mats()
	_last_part_hash = _part_hash()
	_sync_texture_override()
	_sync_held_item()

func _instance_materials(root: Node3D, cloned: Dictionary = {}) -> void:
	for c in root.get_children():
		var child := c as Node
		if child is MeshInstance3D:
			var mi := child as MeshInstance3D
			if mi.mesh is ArrayMesh and (mi.mesh as ArrayMesh).get_surface_count() > 1:
				mi.mesh = _merge_mesh_surfaces(mi.mesh as ArrayMesh)
			if mi.material_override != null and not bool(mi.get_meta(&"emissive", false)) \
					and not bool(mi.get_meta(&"aux_mat", false)):
				var sid: int = mi.material_override.get_instance_id()
				var dup: Material = cloned.get(sid)
				if dup == null:
					dup = mi.material_override.duplicate() as Material
					cloned[sid] = dup
					if dup is StandardMaterial3D:
						var sm := dup as StandardMaterial3D
						var tp := StringName(String(mi.get_meta(&"tint_part", &"")))
						if tp != &"":
							var arr_v: Variant = _part_mats.get(tp)
							var arr: Array = arr_v if arr_v is Array else []
							arr.append(sm)
							_part_mats[tp] = arr
						else:
							_mats.append(sm)
							if _orig_tex == null:
								_orig_tex = sm.albedo_texture
							_mat_base = sm.albedo_color
				mi.material_override = dup
		if child is Node3D:
			_instance_materials(child as Node3D, cloned)

func _tick_light() -> void:
	if _mats.is_empty():
		return
	var mr := _mob_rules()
	var interval: int = int(mr["light_iv"])
	if interval <= 0 or (int(Mc.clock.tick_count) + _seq) % interval != 0:
		return
	var p := _Topo.floor_pos(global_position)
	var lvl := maxi(Mc.world.get_block_light(p), Mc.world.get_sky_light(p))
	var scale := maxf(float(mr["light_min"]),
		float(lvl) / float(_LightEngine.MAX_LEVEL))
	if _NightVision.active():
		scale = 1.0
	if is_equal_approx(scale, _light_scale):
		return
	_light_scale = scale
	_apply_mats()

func _read_tint() -> Color:
	var tv: Variant = data.get("tint")
	if tv is Color:
		return tv as Color
	if tv is Array and (tv as Array).size() >= 3:
		var ta := tv as Array
		return Color(float(ta[0]), float(ta[1]), float(ta[2]), 1.0)
	return Color(1, 1, 1, 1)

func _mat_tint() -> Color:
	if bool(data.get("swell_flash", false)):
		return Color(2, 2, 2, _mat_base.a)
	var c := _mat_base
	if data.has("tint"):
		var dt := _read_tint()
		c = Color(dt.r, dt.g, dt.b, _mat_base.a)
	if _flash_left > 0:
		c = Color(c.r, c.g * 0.5, c.b * 0.5, c.a)
	return Color(c.r * _light_scale, c.g * _light_scale, c.b * _light_scale, c.a)

func _notification(what: int) -> void:
	if what == Node3D.NOTIFICATION_VISIBILITY_CHANGED and _visual != null and is_instance_valid(_visual):
		_sync_texture_override()
		_sync_held_item()
		_apply_mats()

func _apply_mats() -> void:
	_sync_texture_override()
	_sync_held_item()
	var tint := _mat_tint()
	for m in _mats:
		m.albedo_color = tint
	for tp_v in _part_mats:
		var pc := _part_tint(String(tp_v))
		var arr: Array = _part_mats[tp_v]
		for m_v in arr:
			var pm := m_v as StandardMaterial3D
			if pm != null:
				pm.albedo_color = pc

func _part_tint(tp: String) -> Color:
	var c := _mat_base
	var pv: Variant = data.get("part_tint", {})
	if pv is Dictionary:
		var tv: Variant = (pv as Dictionary).get(tp, null)
		if tv is Array and (tv as Array).size() >= 3:
			var ta := tv as Array
			c = Color(float(ta[0]), float(ta[1]), float(ta[2]), _mat_base.a)
	if bool(data.get("swell_flash", false)):
		return Color(2, 2, 2, c.a)
	if _flash_left > 0:
		c = Color(c.r, c.g * 0.5, c.b * 0.5, c.a)
	return Color(c.r * _light_scale, c.g * _light_scale, c.b * _light_scale, c.a)

func _part_hash() -> int:
	var pv: Variant = data.get("part_tint", {})
	if pv is Dictionary:
		return (pv as Dictionary).hash()
	return 0

func _sync_texture_override() -> void:
	var tp := String(data.get("texture_path", ""))
	if tp == _last_tex_path:
		return
	_last_tex_path = tp
	var want: Texture2D = null
	if tp != "":
		if not ResourceLoader.exists(tp):
			return
		var cv: Variant = _tex_cache.get(tp)
		if cv is Texture2D:
			want = cv as Texture2D
		else:
			want = load(tp) as Texture2D
			if want != null:
				_tex_cache[tp] = want
		if want == null:
			return
	else:
		want = _orig_tex
	if want == null:
		return
	for m in _mats:
		m.albedo_texture = want

func _sync_held_item() -> void:
	if not data.has("held_item") and _last_held == "":
		return
	var hi := String(data.get("held_item", ""))
	if hi == _last_held:
		return
	_last_held = hi
	if hi == "":
		if _held_node != null and is_instance_valid(_held_node):
			_held_node.visible = false
		return
	if Mc.items == null or not Mc.items.has(StringName(hi)):
		return
	var idef := Mc.items.get_def(StringName(hi))
	if idef == null or idef.icon == null:
		return
	if _held_node == null and _visual != null and is_instance_valid(_visual):
		var anchors := ["rightItem", "held_item", "rightArm", "head"]
		var found: Node3D = null
		var on_arm := false
		for a_v in anchors:
			var n := _visual.find_child(String(a_v), true, false) as Node3D
			if n != null:
				found = n
				on_arm = String(a_v) == "rightArm"
				break
		if found == null:
			return
		var sp := Sprite3D.new()
		sp.name = "HeldItemSprite"
		sp.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
		sp.shaded = false
		sp.double_sided = true
		sp.pixel_size = 1.0 / float(16) / float(2)
		if on_arm:
			sp.position = Vector3(0, -0.5, -float(1) / float(4))
		found.add_child(sp)
		_held_node = sp
	if _held_node == null:
		return
	_held_node.texture = idef.icon
	_held_node.visible = true

func _tick_pose(ddx: float, ddz: float, per: float, amp: float,
		moving: bool, atk: float, aiming: bool, airborne: bool) -> void:
	if moving:
		data["_swing"] = float(data.get("_swing", 0.0)) + sqrt(ddx * ddx + ddz * ddz) * per
	var phase := float(data.get("_swing", 0.0))
	if not _rig.is_empty():
		_pose_opts["tick"] = _anim_tick
		_pose_opts["airborne"] = airborne
		_pose_opts["in_water"] = _in_water
		_pose_opts["aiming"] = aiming
		_pose_opts["attack_t"] = atk / float(8)
		_ModelBuilder.apply_rig_pose(_rig, phase, amp, moving, _pose_opts)
		_swing_init = true
	elif _visual.get_meta(&"humanoid", false) and (moving or not _swing_init):
		_ModelBuilder.apply_swing(_visual, phase, amp)
		_swing_init = true
	if atk > 0.0:
		data["_atk_anim"] = atk - 1.0

func _tick_visual() -> void:
	if _dying_left > 0:
		_tick_death()
		return
	if _visual == null or not is_instance_valid(_visual):
		return
	var hidden := bool(_effect_mods.get("invisible", false))
	if _visual.visible == hidden:
		_visual.visible = not hidden
	_tick_light()
	if data.has("tint") or not _last_tint.is_equal_approx(Color(1, 1, 1, 1)):
		var tv := _read_tint()
		if not tv.is_equal_approx(_last_tint):
			_last_tint = tv
			_apply_mats()
	_sync_texture_override()
	_sync_held_item()
	if data.has("part_tint") or _last_part_hash != 0:
		var ph := _part_hash()
		if ph != _last_part_hash:
			_last_part_hash = ph
			_apply_mats()
	var ddx := global_position.x - _last_pos.x
	var ddz := global_position.z - _last_pos.z
	if not _frozen:
		var moving := absf(ddx) + absf(ddz) > 0.01
		var atk := float(data.get("_atk_anim", 0.0))
		var aiming := bool(data.get("aiming", false))
		var airborne := not is_on_floor() and not _in_water
		var continuous := (not _rig.is_empty()) and (
			(not (_rig.get("wings", []) as Array).is_empty() and (airborne or moving))
			or not (_rig.get("tentacles", []) as Array).is_empty())
		var active := moving or atk > 0.0 or aiming or continuous
		if active:
			_pose_tail = 6
		if not _swing_init or active or _pose_tail > 0:
			var sr := _swing_rules()
			var per: float = float(sr["per"])
			var amp: float = float(sr["amp"])
			if per > 0 and amp > 0:
				_tick_pose(ddx, ddz, per, amp, moving, atk, aiming, airborne)
			if not active and _pose_tail > 0:
				_pose_tail -= 1
	_anim_tick += 1
	_last_pos = global_position
	if _flash_left > 0:
		_flash_left -= 1
		if _flash_left == 0:
			_restore_mats()
	var sf := bool(data.get("swell_flash", false))
	if sf != _flash_swell:
		_flash_swell = sf
		_apply_mats()
	if data.has("swell_vec") and data["swell_vec"] is Vector3:
		_visual.scale = data["swell_vec"] as Vector3
		_swell_scaled = true
	elif data.has("swell_scale"):
		var swell := float(data["swell_scale"])
		if swell > 0.0:
			_visual.scale = Vector3.ONE * swell
			_swell_scaled = true
	elif _swell_scaled:
		_visual.scale = Vector3.ONE
		_swell_scaled = false
	if data.has("squish") and not data.has("baby") \
			and not data.has("swell_vec") and not data.has("swell_scale"):
		var sq := float(data["squish"])
		if absf(sq) < 0.01:
			data.erase("squish")
			_visual.scale = Vector3.ONE
		else:
			var sx := 1.0 + sq
			_visual.scale = Vector3(sx, maxf(0.5, 1.0 - sq), sx)
			data["squish"] = sq * float(3) / float(4)

func _flash_hurt() -> void:
	var ticks := int(_Rule.value(&"hurt_flash_ticks"))
	if ticks <= 0 or _mats.is_empty():
		return
	_flash_left = ticks
	_apply_mats()

func _restore_mats() -> void:
	_apply_mats()

func _tick_death() -> void:
	_dying_left -= 1
	if _dying_left == _death_total - 1:
		for m in _mats:
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	if _visual != null and is_instance_valid(_visual) and _death_total > 0:
		var t := 1.0 - float(_dying_left) / float(_death_total)
		_visual.rotation.z = PI / 2 * t
		var bc := _read_tint() if data.has("tint") else _mat_base
		var tint := Color(bc.r * _light_scale, bc.g * _light_scale,
			bc.b * _light_scale, _mat_base.a * (1.0 - t))
		for m in _mats:
			m.albedo_color = tint
	if _dying_left <= 0:
		_remove()
