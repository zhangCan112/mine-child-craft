extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Redstone := preload("res://mc_engine/internal/redstone_engine.gd")
const _Piston := preload("res://mc_engine/internal/piston_engine.gd")
const _Rails := preload("res://mc_engine/internal/automation_rails.gd")
const _Shapes := preload("res://mc_engine/internal/rail_shapes.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _BlockUpdates := preload("res://mc_engine/internal/block_updates.gd")
const _BlockShapes := preload("res://mc_engine/internal/block_shapes.gd")
const _Weather := preload("res://mc_engine/internal/weather.gd")
const _Vibrations := preload("res://mc_engine/internal/vibrations.gd")
const _VolumeDDA := preload("res://mc_engine/internal/volume_dda.gd")

const _SIX: Array[Vector3i] = [
	Vector3i(1, 0, 0), Vector3i(-1, 0, 0),
	Vector3i(0, 0, 1), Vector3i(0, 0, -1),
	Vector3i(0, 1, 0), Vector3i(0, -1, 0),
]
const _CELL_MID: Vector3 = Vector3(0.5, 0.5, 0.5)
const _SCAN_SLICE: int = 2
const _TICK_KEY: String = "mc:tick"
const _FED_KEY: String = "mc:fed"
const _TRIG_KEY: String = "mc:triggered"
const _POWERED_KEY: StringName = &"powered"
const _DETECTOR_OFF: StringName = &"detector_off"
const _DIRS: Dictionary = {
	"north": Vector3i(0, 0, -1), "south": Vector3i(0, 0, 1),
	"west": Vector3i(-1, 0, 0), "east": Vector3i(1, 0, 0),
	"up": Vector3i(0, 1, 0), "down": Vector3i(0, -1, 0),
}

var _world = null

var _dirty: Dictionary = {}
var _queue: Array[Vector3i] = []
var _done: Dictionary = {}
var _due: Dictionary = {}
var _active: Dictionary = {}
var _order: Array[Vector3i] = []
var _was_powered: Dictionary = {}
var _react_power: Dictionary = {}
var _extend_tick: Dictionary = {}
var _scan_queue: Array[Vector2i] = []
var _seen: Dictionary = {}
var _rng: RandomNumberGenerator = null
var _kinds: Dictionary = {}
var _rel: Dictionary = {}
var _tok: Array = []
var _shape_queue: Dictionary = {}
var _shape_order: Array[Vector3i] = []
var _updated: Dictionary = {}
var _torch_offs: Dictionary = {}
var _touch_cells: Dictionary = {}
var _sound_memo: Dictionary = {}
var _sense_shape: BoxShape3D = null
var _viewers: Dictionary = {}
var _opened: Dictionary = {}
var _vib_in: Dictionary = {}
var _trip_shapes: Dictionary = {}
var _target_fed: Dictionary = {}
var _quiet: Dictionary = {}
var _cart_live: Dictionary = {}
var _vib = null
static var _inst: WeakRef = null

const _SENSE_SIZE: Vector3 = Vector3(1.0, 1.0 / 4, 1.0)
const _SENSE_MID: Vector3 = Vector3(0.5, 1.0 / 8, 0.5)
const _SENSE_LAYERS: Dictionary = {
	"mob": McEntities.LAYER_ENTITY, "player": McEntities.LAYER_PLAYER,
	"item": McEntities.LAYER_ITEM, "projectile": McEntities.LAYER_PROJECTILE,
}
const _CART_LAYER: String = "minecart"

const _ROLE_ORDER: Array[StringName] = [&"wire", &"torch", &"repeater", &"comparator", &"lamp",
	&"button", &"plate", &"observer"]
const _QUIET: Array[StringName] = [&"", &"solid", &"piston", &"container", &"rail", &"reactor", &"touch"]
const _HORIZ: Array[Vector3i] = [Vector3i(1, 0, 0), Vector3i(-1, 0, 0),
	Vector3i(0, 0, 1), Vector3i(0, 0, -1)]
const _UP: Vector3i = Vector3i(0, 1, 0)
const _DOWN: Vector3i = Vector3i(0, -1, 0)

func _init(p_world = null) -> void:
	_world = p_world
	_inst = weakref(self)
	if Mc.events != null:
		Mc.events.on(&"lightning_struck", _on_lightning)
		Mc.events.on(&"vibration", _on_vibration)
	_vib = _Vibrations.new()

func _notification(what: int) -> void:
	if what == NOTIFICATION_PREDELETE and Mc.events != null and is_instance_valid(Mc.events):
		Mc.events.off_all(self)
		_vib = null

func clear() -> void:
	_dirty.clear()
	_queue.clear()
	_done.clear()
	_due.clear()
	_active.clear()
	_order.clear()
	_was_powered.clear()
	_react_power.clear()
	_extend_tick.clear()
	_scan_queue.clear()
	_seen.clear()
	_kinds.clear()
	_rel.clear()
	_tok.clear()
	_shape_queue.clear()
	_shape_order.clear()
	_updated.clear()
	_torch_offs.clear()
	_touch_cells.clear()
	_sound_memo.clear()
	_viewers.clear()
	_opened.clear()
	_vib_in.clear()
	_target_fed.clear()
	_quiet.clear()
	_cart_live.clear()

func wake(pos: Vector3i) -> void:
	if _dirty.has(pos):
		return
	_dirty[pos] = true
	_queue.append(pos)

func wake_moved(pos: Vector3i) -> void:
	wake(pos)
	_quiet[pos] = true

func wake_around(pos: Vector3i) -> void:
	wake(pos)
	for off: Vector3i in _SIX:
		wake(pos + off)

func wake_updated(pos: Vector3i) -> void:
	wake(pos)
	_updated[pos] = true

func on_edit(pos: Vector3i, old_st: McBlockState, new_st: McBlockState, tool: McStack = null) -> void:
	if new_st == null or new_st.is_air():
		_sound_memo.erase(pos)
		_queue_shapes(pos)
		if old_st != null and not old_st.is_air() and _class_of(old_st.def()) == &"tripwire":
			_trip_broken(pos, old_st, tool)
		return
	var replaced := old_st == null or old_st.def_id != new_st.def_id
	if replaced:
		_sound_memo.erase(pos)
	if _class_of(new_st.def()) == &"wire":
		if not replaced:
			return
		if _Redstone.reshape_wire(pos):
			wake(pos)
		_queue_shapes(pos)
		return
	if replaced:
		_queue_shapes(pos)

func _queue_shapes(pos: Vector3i) -> void:
	if _shape_queue.has(pos):
		return
	_shape_queue[pos] = true
	_shape_order.append(pos)

func _recompute_shapes() -> void:
	if _shape_order.is_empty():
		return
	var order := _shape_order
	_shape_order = []
	_shape_queue.clear()
	var cells: Dictionary = {}
	var rail_cells: Dictionary = {}
	var trip_cells: Dictionary = {}
	for anchor: Vector3i in order:
		for p: Vector3i in [anchor, anchor + _DOWN]:
			cells[p] = true
		for p: Vector3i in [anchor, anchor + _DOWN, anchor + _UP]:
			rail_cells[p] = true
		for off: Vector3i in _HORIZ:
			for p: Vector3i in [anchor + off, anchor + off + _DOWN, anchor + off + _UP]:
				cells[p] = true
				rail_cells[p] = true
		var ast := _state(anchor)
		if ast != null:
			var acls := _class_of(ast.def())
			if acls == &"tripwire" or acls == &"hook":
				_collect_trip_line(anchor, trip_cells)
	for p_v: Variant in cells.keys():
		var p: Vector3i = p_v
		if _Topo.in_world(p.y) and _Redstone.reshape_wire(p):
			wake(p)
	for p_v: Variant in rail_cells.keys():
		var p: Vector3i = p_v
		if _Topo.in_world(p.y) and _reshaped_rail(p):
			wake(p)
	for p_v: Variant in trip_cells.keys():
		var p: Vector3i = p_v
		if _Topo.in_world(p.y) and _reshape_tripwire(p):
			wake(p)

func _reshaped_rail(pos: Vector3i) -> bool:
	var st := _state(pos)
	if st == null:
		return false
	var def := st.def()
	if def == null or not def.properties.has(&"shape") or rail_kind_of(def) == &"":
		return false
	var cur := _shape_of(st)
	var vals: Array = def.properties[&"shape"]
	var want := _Shapes.desired_shape(pos, cur, vals.has(&"south_east"), _rail_at)
	if want == cur or want == &"":
		return false
	return _world.edit(pos, st.with({&"shape": String(want)}), &"pack")

func _rail_at(cell: Vector3i) -> McBlockState:
	var st := _state(cell)
	if st == null or rail_kind_of(st.def()) == &"":
		return null
	return st

func dirty_count() -> int:
	return _queue.size()

func active_count() -> int:
	return _active.size()

func timer_count() -> int:
	return _due.size()

func rescan_loaded() -> void:
	if _world == null:
		return
	for c_v: Variant in _world._columns.keys():
		var c: Vector2i = c_v
		if _world.is_loaded(c) and not _scan_queue.has(c):
			_scan_queue.append(c)

func on_chunk_ready(cx: int, cz: int) -> void:
	scan_column(Vector2i(cx, cz))

func scan_column(c: Vector2i) -> int:
	if _world == null or not _enabled():
		return 0
	_validate_kinds()
	var col = _world._column_at(c)
	if col == null or col.state < _Column._GENERATED:
		return 0
	var n := 0
	for sy in range(col.sections.size()):
		var sec = col.sections[sy]
		if sec == null:
			continue
		var hit: Dictionary = {}
		for i in range(1, sec.pal.size()):
			var ps: McBlockState = sec.pal[i]
			if ps == null:
				continue
			var cls := _class_of(ps.def())
			if cls == &"" or cls == &"solid":
				continue
			if cls == &"touch" and ps.get_prop(&"lit") != true:
				continue
			hit[i] = cls
		if hit.is_empty():
			continue
		var cells: PackedByteArray = sec.ids
		var base_y: int = _Topo._MIN_Y + (sy << 4)
		for i in range(cells.size()):
			if cells[i] == 0 or not hit.has(cells[i]):
				continue
			var cell := Vector3i((c.x << 4) + (i & 15), base_y + (i >> 8),
				(c.y << 4) + ((i >> 4) & 15))
			var cls: StringName = hit[cells[i]]
			if cls == &"reactor" or cls == &"container":
				_seed_memo(cell, cls)
			wake(cell)
			if cls != &"touch":
				_register(cell, true)
			n += 1
	return n

func _seed_memo(pos: Vector3i, cls: StringName) -> void:
	if cls == &"reactor":
		if _react_power.has(pos):
			return
		var fed := int(_world.get_block_data(pos).get(_FED_KEY, -1))
		_react_power[pos] = [Mc.world.get_block(pos).def_id,
			_Redstone.weak_power_at(pos) if fed < 0 else fed]
	elif not _was_powered.has(pos) and not _world.get_block_data(pos).has(_TRIG_KEY):
		_was_powered[pos] = _Redstone.is_powered(pos)

func process_tick() -> void:
	if _world == null:
		return
	var now := int(Mc.clock.tick_count) if Mc.clock != null else 0
	_validate_kinds()
	_done.clear()
	_recompute_shapes()
	_drain_dirty(now)
	_run_timers(now)
	_tick_vibrations(now)
	_scan_step()
	_tick_active(now)
	_tick_carts(now)
	_tick_projectiles(now)
	_tick_touch()

static func push_cart(cart: McEntity, dir: Vector3) -> bool:
	if cart == null or not is_instance_valid(cart) or cart.def == null \
			or cart.def.physics_kind != &"rail" or Mc.world == null:
		return false
	var flat := Vector3(dir.x, float(0), dir.z)
	var cell := cart_cell(cart.global_position)
	var info := rail_info(Mc.world.get_block(cell), cell)
	if not info.is_empty():
		var axis: Vector3 = info["axis"]
		if axis.length_squared() > float(0):
			flat = axis * (1.0 if flat.dot(axis) >= float(0) else -1.0)
	elif flat.length_squared() > float(0):
		flat = flat.normalized()
	else:
		return false
	cart.data["ride_drive"] = flat * float(_Rule.value(&"minecart_push_speed"))
	return true

static func touch_lit(pos: Vector3i, state: McBlockState) -> bool:
	if state == null or state.is_air() or Mc.world == null or not _Redstone.touch_lit_block(state.def()):
		return false
	if state.get_prop(&"lit") == true:
		return true
	return Mc.world.edit(pos, state.with({&"lit": true}), &"pack")


static func use_sound(pos: Vector3i, state: McBlockState) -> bool:
	if _inst == null or state == null or state.is_air():
		return false
	var rt: Variant = _inst.get_ref()
	return rt != null and bool(rt._tune_sound(pos, state))


static func _rails() -> Dictionary:
	var v: Variant = _Rule.value(&"redstone_rails")
	return v if v is Dictionary else {}

static func rail_kind_of(def: McBlockDef) -> StringName:
	if def == null:
		return &""
	var rails: Dictionary = _rails()
	var kinds_v: Variant = rails.get("kinds", {})
	if kinds_v is Dictionary:
		var raw: Variant = (kinds_v as Dictionary).get(String(def.id), null)
		if raw is String or raw is StringName:
			return StringName(String(raw))
	var tag_v: Variant = rails.get("tag", "")
	if (tag_v is String or tag_v is StringName) and def.tags.has(StringName(String(tag_v))):
		return &"rail"
	return &""

static func rail_info(st: McBlockState, pos = null) -> Dictionary:
	if st == null or st.is_air() or st.def() == null:
		return {}
	var kind := rail_kind_of(st.def())
	if kind == &"":
		return {}
	var shape := _shape_of(st)
	if shape == &"":
		shape = &"north_south"
	var out := {"kind": kind, "shape": shape, "axis": _Shapes.axis_of(shape)}
	var pv: Variant = st.get_prop(&"powered")
	out["powered"] = pv is bool and bool(pv)
	if pos is Vector3i:
		out["start"] = _cart_start(pos, shape)
	return out

static func _cart_start(pos: Vector3i, shape: StringName) -> Vector3:
	var out := Vector3.ZERO
	if Mc.world == null:
		return out
	var ends := _Shapes.ends_of(shape)
	for d: Vector3i in [Vector3i(-1, 0, 0), Vector3i(1, 0, 0), Vector3i(0, 0, -1), Vector3i(0, 0, 1)]:
		if not ends.has(d):
			continue
		var st := Mc.world.get_block(pos + d)
		if st != null and st.def() != null and _Redstone._solid_def(st.def()):
			out = -Vector3(d)
	return out

static func _shape_of(st: McBlockState) -> StringName:
	if st == null or st.is_air():
		return &""
	var v: Variant = st.get_prop(&"shape")
	if (v is String or v is StringName) and String(v) != "":
		return StringName(String(v))
	return &""

static func cart_cell(pos: Vector3) -> Vector3i:
	var c0: Vector3i = _Topo.floor_pos(pos)
	if Mc.world == null:
		return c0
	var below := c0 - _UP
	var st := Mc.world.get_block(below)
	if st != null and not st.is_air() and rail_kind_of(st.def()) != &"" \
			and _Shapes.ascent_of(_shape_of(st)) != Vector3i.ZERO:
		return below
	return c0

static func facing_dir(st: McBlockState, fallback: StringName = &"north") -> Vector3i:
	var v: Variant = _DIRS.get(str(st.get_prop(&"facing")), null)
	if v is Vector3i:
		return v
	return _DIRS.get(String(fallback), Vector3i(0, 0, -1))

static func _rule_id(key: StringName) -> StringName:
	var v: Variant = _Rule.value(key)
	if (v is String or v is StringName) and String(v) != "":
		return StringName(String(v))
	return &""

static func _pistons() -> Dictionary:
	var v: Variant = _Rule.value(&"redstone_pistons")
	return v if v is Dictionary else {}

static func _piston_kind(def: McBlockDef) -> StringName:
	if def == null:
		return &""
	var pistons := _pistons()
	var raw: Variant = pistons.get(String(def.id), pistons.get(def.id, null))
	return StringName(String(raw)) if (raw is String or raw is StringName) else &""

static func _containers() -> Dictionary:
	var v: Variant = _Rule.value(&"redstone_containers")
	return v if v is Dictionary else {}

static func _container_role(def: McBlockDef) -> StringName:
	if def == null:
		return &""
	var v: Dictionary = _containers()
	for role_v: Variant in v.keys():
		var id: Variant = (v as Dictionary)[role_v]
		if (id is String or id is StringName) and def.id == StringName(String(id)):
			return StringName(String(role_v))
	return &""

func _validate_kinds() -> void:
	var tok: Array = [_Redstone._roles(), _pistons(), _containers(), _rails(), _Redstone._reactors(),
		_Redstone._nonconductors(), _Redstone._qc_roles(), _Rule.value(&"redstone_touch_lit"),
		_Rule.value(&"redstone_sensors"), _Rule.value(&"redstone_weighted_plates"),
		_Rule.value(&"redstone_arrow_buttons"), _Rule.value(&"redstone_touch_signal"),
		_Rule.value(&"redstone_target"), _Rule.value(&"redstone_tripwire"),
		_Rule.value(&"redstone_daylight_detectors"), _Rule.value(&"redstone_viewers"),
		_Rule.value(&"redstone_sculk_sensors")]
	if _tok.size() == tok.size():
		var same := true
		for i in range(tok.size()):
			same = same and is_same(_tok[i], tok[i])
		if same:
			return
	_tok = tok
	_kinds.clear()

func _class_of(def: McBlockDef) -> StringName:
	if def == null:
		return &""
	var hit: Variant = _kinds.get(def.id, null)
	if hit is StringName:
		return hit
	var cls := _classify(def)
	_kinds[def.id] = cls
	return cls

func _classify(def: McBlockDef) -> StringName:
	for role: StringName in _ROLE_ORDER:
		if _Redstone._role_is(def, role):
			return role
	if not _spec_of(&"redstone_target", def).is_empty():
		return &"target"
	if not _spec_of(&"redstone_daylight_detectors", def).is_empty():
		return &"daylight"
	if not _spec_of(&"redstone_sculk_sensors", def).is_empty():
		return &"sculk"
	if def.inventory_size > 0 and _Redstone._listed(&"redstone_viewers", def):
		return &"viewer"
	var trip := _trip_rules()
	if not trip.is_empty():
		if String(def.id) == String(trip.get("hook", "")):
			return &"hook"
		if String(def.id) == String(trip.get("wire", "")):
			return &"tripwire"
	for role_v: Variant in _Redstone._roles().keys():
		var role := StringName(String(role_v))
		if _ROLE_ORDER.has(role):
			continue
		if _Redstone._role_is(def, role):
			return role
	if _piston_kind(def) != &"":
		return &"piston"
	if _container_role(def) != &"":
		return &"container"
	if rail_kind_of(def) != &"":
		return &"rail"
	if not _Redstone.reactor_spec(def).is_empty():
		return &"reactor"
	if _Redstone.touch_lit_block(def):
		return &"touch"
	return &"solid" if _Redstone._solid_def(def) else &""

func _register(pos: Vector3i, on: bool) -> void:
	var k := _sec_key(pos)
	if on:
		var cells: Dictionary = _rel.get(k, {})
		cells[pos] = true
		_rel[k] = cells
		return
	if not _rel.has(k):
		return
	var cells: Dictionary = _rel[k]
	cells.erase(pos)
	if cells.is_empty():
		_rel.erase(k)

func _sec_key(pos: Vector3i) -> Vector3i:
	var c: Vector2i = _world.chunk_of(pos)
	return Vector3i(c.x, _Topo.section_of(pos.y), c.y)

func _nearby(pos: Vector3i) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	if _rel.is_empty():
		return out
	var span := Vector3i.ONE * 2
	var s0 := _sec_key(pos - span)
	var s1 := _sec_key(pos + span)
	for sx in range(s0.x, s1.x + 1):
		for sy in range(s0.y, s1.y + 1):
			for sz in range(s0.z, s1.z + 1):
				var cells: Variant = _rel.get(Vector3i(sx, sy, sz), null)
				if not (cells is Dictionary):
					continue
				for p_v: Variant in (cells as Dictionary).keys():
					var p: Vector3i = p_v
					var d := p - pos
					if absi(d.x) <= 2 and absi(d.y) <= 2 and absi(d.z) <= 2:
						out.append(p)
	return out

func _drain_dirty(now: int) -> void:
	var budget := int(_Rule.value(&"redstone_updates_per_tick"))
	var done := 0
	while done < _queue.size():
		if budget > 0 and done >= budget:
			break
		var pos: Vector3i = _queue[done]
		done += 1
		_dirty.erase(pos)
		_eval(pos, now)
	if done > 0:
		_queue = _queue.slice(done)

func _state(pos: Vector3i) -> McBlockState:
	if not _world.is_loaded(_world.chunk_of(pos)):
		return null
	var st: McBlockState = _world.get_block(pos)
	if st == null or st.is_air() or st.def() == null:
		return null
	return st

func _flag(st: McBlockState, data: Dictionary, key: String) -> bool:
	return _Redstone._flag(st, data, key)

func _set_prop(pos: Vector3i, st: McBlockState, key: StringName, value: Variant) -> bool:
	var def: McBlockDef = st.def()
	if def == null or not def.properties.has(key) or st.get_prop(key) == value:
		return false
	return _world.edit(pos, st.with({key: value}), &"pack")

func _enabled() -> bool:
	return not _Redstone._roles().is_empty() or not _pistons().is_empty() \
		or not _containers().is_empty() or not _rails().is_empty() \
		or not _Redstone._reactors().is_empty() or not _touch_rules().is_empty() \
		or not _trip_rules().is_empty() or not _Rule.value(&"redstone_target").is_empty() \
		or not _Rule.value(&"redstone_daylight_detectors").is_empty() \
		or not _Rule.value(&"redstone_sculk_sensors").is_empty()

func _eval(pos: Vector3i, now: int) -> void:
	if not _enabled():
		_updated.erase(pos)
		return
	var st := _state(pos)
	if st == null:
		if not _world.is_loaded(_world.chunk_of(pos)):
			return
		_forget(pos)
		_seen.erase(pos)
		_extend_tick.erase(pos)
		_react_power.erase(pos)
		_target_fed.erase(pos)
		_due.erase(pos)
		_updated.erase(pos)
		_register(pos, false)
		_after_eval(pos, now)
		return
	var cls := _class_of(st.def())
	_register(pos, cls != &"" and cls != &"solid" and cls != &"touch")
	if cls != &"reactor":
		_react_power.erase(pos)
	var data: Dictionary = _world.get_block_data(pos)
	_index(pos, _tick_list(data))
	var updated := _updated.has(pos)
	_updated.erase(pos)
	match cls:
		&"wire":
			_wire(pos)
		&"torch":
			_torch(pos, st, data, now, updated)
		&"repeater":
			_repeater(pos, st, data, now)
		&"comparator":
			_comparator(pos, st)
		&"lamp":
			_set_prop(pos, st, &"lit", _Redstone.update_lamp(pos))
		&"button":
			_button(pos, st, data, now)
		&"plate":
			_remember(pos)
		&"observer":
			_seen[pos] = _sig(pos - _Redstone._facing(st, data))
		&"piston":
			_piston(pos, st, data, now)
		&"container":
			_remember(pos)
		&"rail":
			_remember(pos)
			_rail(pos, st)
		&"reactor":
			_reactor(pos, st)
			if _is_sound(st.def()):
				_remember(pos)
		&"touch":
			_touch_tick(pos, st, data, now)
		&"daylight", &"viewer", &"sculk":
			_remember(pos)
		&"hook":
			_hook(pos, st, data)
			_queue_shapes(pos)
		&"target":
			_target_watch(pos)
		&"tripwire":
			_remember(pos)
			_queue_shapes(pos)
		&"solid":
			_relay(pos)
	if not _QUIET.has(cls):
		_fan_out(pos)
	_after_eval(pos, now)

func _after_eval(pos: Vector3i, now: int) -> void:
	var silent := _quiet.has(pos)
	_quiet.erase(pos)
	_notice_observers(pos, now, silent)

func _store_fed(pos: Vector3i, power: int) -> void:
	var data: Dictionary = _world.get_block_data(pos)
	if int(data.get(_FED_KEY, -1)) == power:
		return
	data[_FED_KEY] = power
	_world.set_block_data(pos, data)

func _reactor(pos: Vector3i, st: McBlockState) -> void:
	var def: McBlockDef = st.def()
	var twin: Variant = null
	var off: Vector3i = _BlockUpdates.twin_offset(def, st)
	if off != Vector3i.ZERO:
		var tst := _state(pos + off)
		if tst != null and tst.def_id == def.id:
			twin = pos + off
	var power := _Redstone.weak_power_at(pos)
	if twin != null and power <= 0:
		power = maxi(power, _Redstone.weak_power_at(twin))
	var memo: Variant = _react_power.get(pos, null)
	var prev := 0
	if memo is Array and memo[0] == def.id:
		prev = int(memo[1])
	else:
		prev = int(_world.get_block_data(pos).get(_FED_KEY, 0))
	_react_power[pos] = [def.id, power]
	_store_fed(pos, power)
	if twin != null:
		_react_power[twin] = [def.id, power]
		_store_fed(twin, power)
	if (power > 0) == (prev > 0):
		return
	var cb: Callable = Mc.hooks.get_hook(&"redstone_activate") if Mc.hooks != null else Callable()
	if cb.is_valid() and bool(cb.call(pos, st, power, prev)):
		return
	var spec: Dictionary = _Redstone.reactor_spec(def)
	var key := StringName(String(spec.get("prop", "")))
	if _is_sound(def):
		if key != &"" and def.properties.has(key):
			_set_prop(pos, st, key, power > 0)
		if power > 0:
			_play_sound(pos, st)
		return
	if key == &"" or not def.properties.has(key):
		return
	var value := power > 0
	if StringName(String(spec.get("mode", "follow"))) == &"toggle":
		var pkey := StringName(String(spec.get("power_prop", "")))
		if pkey != &"" and def.properties.has(pkey):
			_set_prop(pos, st, pkey, value)
			st = _state(pos)
			if st == null:
				return
		if power <= 0:
			return
		value = not bool(st.get_prop(key))
	_set_prop(pos, st, key, value)
	if twin == null:
		return
	var top := _state(twin)
	if top != null and top.get_prop(key) != value:
		_world.edit(twin, top.with({key: value}), &"pack")

func _relay(pos: Vector3i) -> void:
	for target in _nearby(pos):
		var d := target - pos
		var span: int = absi(d.x) + absi(d.y) + absi(d.z)
		if span == 1:
			wake(target)
		elif span == 2 and _shared_solid(pos, d):
			wake(target)

func _shared_solid(pos: Vector3i, d: Vector3i) -> bool:
	var steps: Array[Vector3i] = []
	if d.x != 0:
		steps.append(Vector3i(signi(d.x), 0, 0))
	if d.y != 0:
		steps.append(Vector3i(0, signi(d.y), 0))
	if d.z != 0:
		steps.append(Vector3i(0, 0, signi(d.z)))
	for step: Vector3i in steps:
		var st := _state(pos + step)
		if st != null and _class_of(st.def()) == &"solid":
			return true
	return false

func _wire(pos: Vector3i) -> void:
	if _done.has(pos):
		return
	var net := _Redstone._collect_network(pos)
	for wpos_v: Variant in net.keys():
		var wpos: Vector3i = wpos_v
		_done[wpos] = true
		if _Redstone.reshape_wire(wpos):
			wake(wpos)
	for c: Vector3i in _Redstone.propagate_wire(pos):
		wake_around(c)
		_fan_out(c)


func _fan_out(pos: Vector3i) -> void:
	if _Redstone._qc_roles().is_empty():
		return
	for target in _nearby(pos):
		var tst := _state(target)
		if tst == null:
			continue
		var d := target - pos
		if absi(d.x) + absi(d.y) + absi(d.z) > 2:
			continue
		var cls := _class_of(tst.def())
		if cls == &"piston":
			if _qc_has(&"piston"):
				wake(target)
		elif cls == &"container" and _qc_has(_container_role(tst.def())):
			wake(target)


func _qc_has(role: StringName) -> bool:
	for role_v: Variant in _Redstone._qc_roles():
		if (role_v is String or role_v is StringName) and StringName(String(role_v)) == role:
			return true
	return false


func _touch_rules() -> Array:
	var v: Variant = _Rule.value(&"redstone_touch_lit")
	return v if v is Array else []


func _burnout() -> Dictionary:
	var v: Variant = _Rule.value(&"redstone_torch_burnout")
	return v if v is Dictionary else {}


func _burn_field(spec: Dictionary, key: String) -> int:
	return maxi(int(spec.get(key, 0)), 0)


func _recent_offs(pos: Vector3i, now: int, window: int) -> Array:
	var kept: Array = []
	for t_v: Variant in _torch_offs.get(pos, []):
		if now - int(t_v) < window:
			kept.append(int(t_v))
	if kept.is_empty():
		_torch_offs.erase(pos)
	else:
		_torch_offs[pos] = kept
	return kept


func _torch_blocked(pos: Vector3i, data: Dictionary, now: int, updated: bool) -> bool:
	var spec := _burnout()
	if spec.is_empty():
		return false
	var window := _burn_field(spec, "window_ticks")
	var limit := _burn_field(spec, "turnoffs")
	if window <= 0 or limit <= 0:
		return false
	if _recent_offs(pos, now, window).size() >= limit:
		return true
	if _has_timer(data, &"torch_restart"):
		if not updated:
			return true
		_cancel(pos, data, &"torch_restart")
		_torch_offs.erase(pos)
	return false

func _torch(pos: Vector3i, st: McBlockState, data: Dictionary, now: int, updated: bool) -> void:
	if _torch_blocked(pos, data, now, updated):
		return
	if _Redstone.torch_target(pos) == _Redstone._lit(st, data):
		return
	if not _has_timer(data, &"torch"):
		_arm(pos, data, &"torch", now + maxi(int(_Rule.value(&"redstone_torch_delay")), 1), true)

func _torch_apply(pos: Vector3i, now: int) -> void:
	var st := _state(pos)
	if st == null or _class_of(st.def()) != &"torch":
		return
	var data: Dictionary = _world.get_block_data(pos)
	if _torch_blocked(pos, data, now, false):
		return
	var want := _Redstone.torch_target(pos)
	if want == _Redstone._lit(st, data):
		return
	data["lit"] = want
	_world.set_block_data(pos, data)
	_set_prop(pos, st, &"lit", want)
	if want:
		return
	var spec := _burnout()
	var window := _burn_field(spec, "window_ticks")
	var limit := _burn_field(spec, "turnoffs")
	if window <= 0 or limit <= 0:
		return
	var offs := _recent_offs(pos, now, window)
	offs.append(now)
	_torch_offs[pos] = offs
	if offs.size() >= limit:
		_arm(pos, data, &"torch_restart", now + maxi(_burn_field(spec, "restart_ticks"), 1), false)


func _torch_restart(pos: Vector3i, now: int) -> void:
	var st := _state(pos)
	if st == null or _class_of(st.def()) != &"torch":
		return
	_torch_offs.erase(pos)
	if _Redstone.torch_target(pos):
		_torch_apply(pos, now)

func _repeater(pos: Vector3i, st: McBlockState, data: Dictionary, now: int) -> void:
	var res := _Redstone.repeater_target(pos)
	var locked := bool(res["locked"])
	if locked != _flag(st, data, "locked"):
		data["locked"] = locked
		_world.set_block_data(pos, data)
		_set_prop(pos, st, &"locked", locked)
	if locked:
		return
	if bool(res["powered"]) == _flag(st, data, "powered"):
		return
	if not _has_timer(data, &"repeater"):
		_arm(pos, data, &"repeater", now + maxi(int(res["delay_ticks"]), 1), bool(res["powered"]))

func _write_repeater(pos: Vector3i, st: McBlockState, data: Dictionary, value: bool) -> void:
	data["powered"] = value
	data["locked"] = false
	_world.set_block_data(pos, data)
	_set_prop(pos, st, &"powered", value)


func _repeater_apply(pos: Vector3i, on: bool, now: int) -> void:
	var st := _state(pos)
	if st == null or _class_of(st.def()) != &"repeater":
		return
	var res := _Redstone.repeater_target(pos)
	if bool(res["locked"]):
		return
	var data: Dictionary = _world.get_block_data(pos)
	var cur := _flag(st, data, "powered")
	var input := bool(res["powered"])
	if on:
		if cur:
			return
		_write_repeater(pos, st, data, true)
		if not input:
			_arm(pos, data, &"repeater", now + maxi(int(res["delay_ticks"]), 1), false)
	elif cur and not input:
		_write_repeater(pos, st, data, false)

func _comparator(pos: Vector3i, st: McBlockState) -> void:
	var before := int(Mc.world.get_block_data(pos).get("output_power", -1))
	var out := _Redstone.evaluate_comparator(pos)
	_set_prop(pos, st, &"powered", out > 0)
	_set_prop(pos, st, &"locked", false)
	if out != before:
		wake_around(pos)

func _button(pos: Vector3i, st: McBlockState, data: Dictionary, now: int) -> void:
	if not _flag(st, data, "powered"):
		_cancel(pos, data, &"button")
		return
	if not _has_timer(data, &"button"):
		_arm(pos, data, &"button", now + _button_ticks(st), false)

func _button_ticks(st: McBlockState) -> int:
	var v: Variant = _Rule.value(&"redstone_button_ticks")
	if v is Dictionary:
		var hit: Variant = _Redstone._entry_for(v, st.def())
		v = hit if hit != null else (v as Dictionary).get("default", 0)
	return maxi(int(v), 1) if (v is int or v is float) else 1

func _button_apply(pos: Vector3i, now: int) -> void:
	var st := _state(pos)
	if st == null or _class_of(st.def()) != &"button":
		return
	if _projectile_stuck(pos):
		_arm(pos, _world.get_block_data(pos), &"button", now + _button_ticks(st), false)
		return
	var data: Dictionary = _world.get_block_data(pos)
	data["powered"] = false
	_world.set_block_data(pos, data)
	_set_prop(pos, st, &"powered", false)

func _tick_projectiles(now: int) -> void:
	if Mc.entities == null or not _table_on(&"redstone_arrow_buttons"):
		return
	for ent in Mc.entities.all():
		if ent == null or not is_instance_valid(ent) or ent.def == null \
				or ent.def.kind != &"projectile" or bool(ent.data.get("pressed", false)):
			continue
		var cell_v: Variant = ent.data.get("hit_cell")
		if not (cell_v is Vector3i) or not bool(ent.data.get("stuck", false)):
			continue
		ent.data["pressed"] = true
		_press_button(cell_v, now)

func _press_button(pos: Vector3i, now: int) -> void:
	var st := _state(pos)
	if st == null or _class_of(st.def()) != &"button" \
			or not _Redstone._listed(&"redstone_arrow_buttons", st.def()):
		return
	if not _flag(st, _world.get_block_data(pos), "powered"):
		_set_prop(pos, st, &"powered", true)
		var data: Dictionary = _world.get_block_data(pos)
		data["powered"] = true
		_world.set_block_data(pos, data)
	wake(pos)

func _projectile_stuck(pos: Vector3i) -> bool:
	var st := _state(pos)
	if st == null or not _Redstone._listed(&"redstone_arrow_buttons", st.def()) or Mc.entities == null:
		return false
	for ent in Mc.entities.all():
		if ent != null and is_instance_valid(ent) and ent.def != null and ent.def.kind == &"projectile" \
				and bool(ent.data.get("stuck", false)) and ent.data.get("hit_cell") == pos:
			return true
	return false

func _piston(pos: Vector3i, st: McBlockState, data: Dictionary, now: int) -> void:
	var kind := _piston_kind(st.def())
	var dir := facing_dir(st)
	var head := pos + dir
	var powered := _Redstone.is_powered(pos) or _Redstone.is_powered(head) \
		or _Redstone.qc_powered(pos, &"piston")
	var extended := bool(st.get_prop(&"extended")) or bool(data.get("extended", false))
	if powered == extended:
		return
	if powered:
		_extend(pos, st, dir, kind, now)
	else:
		_retract(pos, st, dir, head, now)

func _extend(pos: Vector3i, st: McBlockState, dir: Vector3i, kind: StringName, now: int) -> void:
	var res := _Piston.extend(pos, dir, kind == "sticky")
	if not bool(res.get("ok", false)):
		return
	_extend_tick[pos] = now
	var head := pos + dir
	var head_id := _rule_id(&"redstone_piston_head")
	if head_id != &"" and Mc.blocks.has(head_id):
		var props := {&"facing": str(st.get_prop(&"facing")),
			&"type": "sticky" if kind == "sticky" else "normal"}
		_quiet[head] = true
		_world.edit(head, Mc.blocks.state(head_id, props), &"pack")
	_set_prop(pos, st, &"extended", true)
	wake_around(head)

func _retract(pos: Vector3i, st: McBlockState, dir: Vector3i, head: Vector3i, now: int) -> void:
	var hst := _state(head)
	var head_id := _rule_id(&"redstone_piston_head")
	if hst != null and head_id != &"" and hst.def_id == head_id:
		_quiet[head] = true
		_world.edit(head, McBlockState.new(), &"pack")
	var short_pulse: bool = _extend_tick.has(pos) and now - int(_extend_tick[pos]) \
			<= maxi(int(_Rule.value(&"piston_move_ticks")), 0)
	_extend_tick.erase(pos)
	_Piston.retract(pos, dir, _piston_kind(st.def()) == "sticky", short_pulse)
	_set_prop(pos, st, &"extended", false)
	wake_around(head)

func _notice_observers(pos: Vector3i, now: int, silent: bool = false) -> void:
	for n in _nearby(pos):
		var d := n - pos
		if absi(d.x) + absi(d.y) + absi(d.z) != 1:
			continue
		var nst := _state(n)
		if nst == null:
			_seen.erase(n)
			continue
		if _class_of(nst.def()) != &"observer":
			continue
		var ndata: Dictionary = _world.get_block_data(n)
		if n - _Redstone._facing(nst, ndata) != pos:
			continue
		var sig := _sig(pos)
		if not _seen.has(n) or silent:
			_seen[n] = sig
			continue
		if int(_seen[n]) == sig:
			continue
		_seen[n] = sig
		if _has_timer(ndata, &"observer_on") or _has_timer(ndata, &"observer_off"):
			continue
		_arm(n, ndata, &"observer_on", now + maxi(int(_Rule.value(&"redstone_observer_delay_ticks")), 1),
			true)

func _sig(pos: Vector3i) -> int:
	var st := _state(pos)
	if st == null:
		return 0
	return hash([st.def_id, st.props, _sound_value(pos)])

func _observer_on(pos: Vector3i, now: int) -> void:
	var st := _state(pos)
	if st == null or _class_of(st.def()) != &"observer":
		return
	_Redstone.trigger_observer(pos)
	_set_prop(pos, st, &"powered", true)
	_arm(pos, _world.get_block_data(pos), &"observer_off",
		now + maxi(int(_Rule.value(&"redstone_observer_pulse_ticks")), 1), false)

func _observer_off(pos: Vector3i) -> void:
	var st := _state(pos)
	if st == null or _class_of(st.def()) != &"observer":
		return
	var data: Dictionary = _world.get_block_data(pos)
	data["powered"] = false
	_world.set_block_data(pos, data)
	_set_prop(pos, st, &"powered", false)

static func _tick_list(data: Dictionary) -> Array:
	var v: Variant = data.get(_TICK_KEY, [])
	return v if v is Array else []

static func _entry_kind(t_v: Variant) -> StringName:
	if t_v is Dictionary and (t_v as Dictionary).has("kind"):
		return StringName(String((t_v as Dictionary)["kind"]))
	return &""

static func _entry_at(t_v: Variant) -> int:
	if t_v is Dictionary:
		var at_v: Variant = (t_v as Dictionary).get("at")
		if at_v is int or at_v is float:
			return int(at_v)
	return -1

static func _entry_on(t_v: Variant) -> bool:
	if t_v is Dictionary:
		return bool((t_v as Dictionary).get("on", false))
	return false

func _index(pos: Vector3i, arr: Array) -> void:
	var first := -1
	for t_v: Variant in arr:
		var at := _entry_at(t_v)
		if at >= 0 and (first < 0 or at < first):
			first = at
	if first < 0:
		_due.erase(pos)
	else:
		_due[pos] = first

func _write_ticks(pos: Vector3i, data: Dictionary, arr: Array) -> void:
	data.erase(_TICK_KEY)
	if not arr.is_empty():
		data[_TICK_KEY] = arr
	_world.set_block_data(pos, data)
	_index(pos, arr)

func _has_timer(data: Dictionary, kind: StringName) -> bool:
	for t_v: Variant in _tick_list(data):
		if _entry_kind(t_v) == kind and _entry_at(t_v) >= 0:
			return true
	return false

func _arm(pos: Vector3i, data: Dictionary, kind: StringName, at: int, on: bool) -> void:
	var arr: Array = _tick_list(data)
	for i in range(arr.size() - 1, -1, -1):
		if _entry_kind(arr[i]) == kind:
			arr.remove_at(i)
	arr.append({"at": at, "kind": String(kind), "on": on})
	_write_ticks(pos, data, arr)

func _cancel(pos: Vector3i, data: Dictionary, kind: StringName) -> void:
	var arr: Array = _tick_list(data)
	var kept: Array = []
	for t_v: Variant in arr:
		if _entry_kind(t_v) != kind:
			kept.append(t_v)
	if kept.size() == arr.size():
		return
	_write_ticks(pos, data, kept)

func _run_timers(now: int) -> void:
	if _due.is_empty():
		return
	var due: Array[Vector3i] = []
	for pos_v: Variant in _due.keys():
		var pos: Vector3i = pos_v
		if int(_due[pos]) <= now and _world.is_loaded(_world.chunk_of(pos)):
			due.append(pos)
	for pos: Vector3i in due:
		_due.erase(pos)
		var data: Dictionary = _world.get_block_data(pos)
		var arr: Array = _tick_list(data)
		var kept: Array = []
		var fire: Array = []
		for t_v: Variant in arr:
			var at := _entry_at(t_v)
			if at > now:
				kept.append(t_v)
			elif at >= 0 and _entry_kind(t_v) != &"":
				fire.append([_entry_kind(t_v), _entry_on(t_v)])
		if kept.size() == arr.size():
			_index(pos, kept)
		else:
			_write_ticks(pos, data, kept)
		for item: Array in fire:
			_fire(pos, StringName(item[0]), now, bool(item[1]))

func restore_ticks(block_data: Dictionary) -> void:
	_due.clear()
	for pos_v: Variant in block_data.keys():
		if block_data[pos_v] is Dictionary:
			_index(pos_v, _tick_list(block_data[pos_v]))

func _fire(pos: Vector3i, kind: StringName, now: int, on: bool = false) -> void:
	match kind:
		&"torch":
			_torch_apply(pos, now)
		&"torch_restart":
			_torch_restart(pos, now)
		&"repeater":
			_repeater_apply(pos, on, now)
		&"button":
			_button_apply(pos, now)
		&"observer_on":
			_observer_on(pos, now)
		&"observer_off":
			_observer_off(pos)
		&"touch_unlit":
			_touch_unlit(pos)
		&"rod_off":
			_rod_off(pos)
		&"target_off":
			_target_off(pos)
		&"hook_off":
			_hook_off(pos)
		&"tripwire":
			_trip_recheck(pos, now)
		&"sculk_off":
			_sculk_off(pos, now)
		&"sculk_cool":
			_sculk_cool(pos)
		&"use_off":
			_use_off(pos)
		&"detector_off":
			_detector_off(pos, now)


func _table_on(key: StringName) -> bool:
	var v: Variant = _Rule.value(key)
	return v is Array and not (v as Array).is_empty()


func _is_sound(def: McBlockDef) -> bool:
	return StringName(String(_Redstone.reactor_spec(def).get("mode", ""))) == &"sound"


func _sound_key(def: McBlockDef) -> String:
	return String(_Redstone.reactor_spec(def).get("key", ""))


func _sound_value(pos: Vector3i) -> Variant:
	var st := _state(pos)
	if st == null or not _is_sound(st.def()):
		return null
	return _world.get_block_data(pos).get(_sound_key(st.def()), null)


func _sound_watch(pos: Vector3i, now: int) -> void:
	var st := _state(pos)
	if st == null or not _is_sound(st.def()):
		_sound_memo.erase(pos)
		_forget(pos)
		return
	var cur: Variant = _sound_value(pos)
	if _sound_memo.has(pos) and _sound_memo[pos] != cur:
		_play_sound(pos, st)
	_sound_memo[pos] = cur
	_notice_observers(pos, now)


func _tune_sound(pos: Vector3i, st: McBlockState) -> bool:
	var def: McBlockDef = st.def()
	if def == null or not _is_sound(def):
		return false
	var key := _sound_key(def)
	var pitch_key := StringName(String(_Redstone.reactor_spec(def).get("pitch", "")))
	if key == "" or pitch_key == &"":
		return false
	var cfg: Variant = _Rule.read(pitch_key, null)
	if not (cfg is Dictionary):
		return false
	var count := maxi(int((cfg as Dictionary).get("count", 0)), 0)
	if count <= 0:
		return false
	var data: Dictionary = _world.get_block_data(pos)
	data[key] = (int(data.get(key, 0)) + 1) % count
	_world.set_block_data(pos, data)
	_remember(pos)
	_sound_memo.erase(pos)
	_play_sound(pos, st)
	_sound_memo[pos] = _sound_value(pos)
	_notice_observers(pos, int(Mc.clock.tick_count) if Mc.clock != null else 0)
	return true


func _play_sound(pos: Vector3i, st: McBlockState) -> void:
	if Mc.audio == null or _state(pos + _UP) != null:
		return
	var spec: Dictionary = _Redstone.reactor_spec(st.def())
	var event := StringName(String(spec.get("event", "")))
	var sounds_key := StringName(String(spec.get("sounds", "")))
	_Vibrations.emit(pos, &"note_block_play")
	if sounds_key != &"":
		var sounds: Variant = _Rule.read(sounds_key, null)
		var table_key := StringName(String(spec.get("instruments", "")))
		var table: Variant = _Rule.read(table_key, null) if table_key != &"" else null
		var instrument: Variant = null
		var below := _state(pos + _DOWN)
		if below != null and table is Dictionary:
			instrument = _Redstone._entry_for(table, below.def())
		if instrument == null and table is Dictionary:
			instrument = (table as Dictionary).get("default", null)
		if instrument != null and sounds is Dictionary:
			event = StringName(String((sounds as Dictionary).get(String(instrument), "")))
	if event == &"":
		return
	var pitch := 1.0
	var pitch_key := StringName(String(spec.get("pitch", "")))
	if pitch_key != &"":
		pitch = _note_pitch(pos, String(spec.get("key", "")), pitch_key)
	Mc.audio.play(event, Vector3(pos) + _CELL_MID, pitch)


func _note_pitch(pos: Vector3i, key: String, pitch_key: StringName) -> float:
	var cfg: Variant = _Rule.read(pitch_key, null)
	if not (cfg is Dictionary):
		return 1.0
	var count := maxi(int((cfg as Dictionary).get("count", 0)), 0)
	var note := int(_world.get_block_data(pos).get(key, 0)) if key != "" else 0
	if count > 0:
		note = clampi(note, 0, count - 1)
	var steps := maxi(int((cfg as Dictionary).get("steps", 1)), 1)
	return pow(2, float(note - int((cfg as Dictionary).get("reference", 0))) / float(steps))


func _on_lightning(cell: Variant) -> void:
	if _world == null or not (cell is Vector3i):
		return
	for p: Vector3i in [cell, (cell as Vector3i) + _DOWN]:
		var st := _state(p)
		if st != null and _rod_ticks(st.def()) > 0:
			_rod_strike(p, st)


func _rod_ticks(def: McBlockDef) -> int:
	var table: Variant = _Rule.value(&"redstone_lightning_rod")
	var spec: Variant = _Redstone._entry_for(table, def) if table is Dictionary else null
	return maxi(int((spec as Dictionary).get("ticks", 0)), 0) if spec is Dictionary else 0


func _rod_strike(pos: Vector3i, st: McBlockState) -> void:
	var now := int(Mc.clock.tick_count) if Mc.clock != null else 0
	var data: Dictionary = _world.get_block_data(pos)
	data["power"] = _Redstone._max_power()
	_world.set_block_data(pos, data)
	_set_prop(pos, st, &"powered", true)
	_arm(pos, data, &"rod_off", now + _rod_ticks(st.def()), false)
	wake_around(pos)


func _rod_off(pos: Vector3i) -> void:
	var st := _state(pos)
	if st == null or _rod_ticks(st.def()) <= 0:
		return
	var data: Dictionary = _world.get_block_data(pos)
	data["power"] = 0
	_world.set_block_data(pos, data)
	_set_prop(pos, st, &"powered", false)
	wake_around(pos)


func _spec_of(key: StringName, def: McBlockDef) -> Dictionary:
	if def == null:
		return {}
	var table: Variant = _Rule.value(key)
	if not (table is Dictionary):
		return {}
	var spec: Variant = _Redstone._entry_for(table, def)
	return spec if spec is Dictionary else {}


func _trip_rules() -> Dictionary:
	var v: Variant = _Rule.value(&"redstone_tripwire")
	return v if v is Dictionary else {}


static func set_viewers(entries: Array) -> void:
	if _inst == null:
		return
	var rt: Variant = _inst.get_ref()
	if rt != null:
		rt._apply_viewers(entries)


func _apply_viewers(entries: Array) -> void:
	var opened: Dictionary = {}
	var counts: Dictionary = {}
	for en_v: Variant in entries:
		if not (en_v is Array) or (en_v as Array).size() != 2 or not (en_v[0] is Vector3i):
			continue
		var pos: Vector3i = en_v[0]
		var st := _state(pos)
		if st == null or String(st.def().screen) != String(en_v[1]):
			continue
		opened[pos] = int(opened.get(pos, 0)) + 1
		if _Redstone._listed(&"redstone_viewers", st.def()):
			counts[pos] = int(counts.get(pos, 0)) + 1
	for pos_v: Variant in _opened.keys():
		var pos: Vector3i = pos_v
		if not opened.has(pos):
			_Vibrations.emit(pos, &"container_close")
	for pos_v: Variant in opened.keys():
		var pos: Vector3i = pos_v
		if not _opened.has(pos):
			_Vibrations.emit(pos, &"container_open")
	_opened = opened
	for pos_v: Variant in _viewers.keys():
		var pos: Vector3i = pos_v
		if not counts.has(pos):
			wake(pos)
	for pos_v: Variant in counts.keys():
		var pos: Vector3i = pos_v
		wake(pos)
	_viewers = counts


func _viewer(pos: Vector3i, st: McBlockState, now: int) -> void:
	var want := mini(int(_viewers.get(pos, 0)), _Redstone._max_power())
	var data: Dictionary = _world.get_block_data(pos)
	if int(data.get("power", -1)) == want:
		return
	data["power"] = want
	_world.set_block_data(pos, data)
	wake_around(pos)
	_notice_observers(pos, now)


static func projectile_strike(cell: Vector3i, at: Vector3, who: McEntity) -> void:
	_Vibrations.emit(cell, &"projectile_land", who)
	if _inst == null:
		return
	var rt: Variant = _inst.get_ref()
	if rt != null:
		rt._target_hit(cell, at, who)


func _target_hit(cell: Vector3i, at: Vector3, who: McEntity) -> void:
	var st := _state(cell)
	if st == null:
		return
	var spec := _spec_of(&"redstone_target", st.def())
	if spec.is_empty():
		return
	var ticks := maxi(int(spec.get("ticks", 0)), 1)
	if who != null and who.def != null:
		for id_v: Variant in spec.get("long", []):
			if String(id_v) == String(who.def.id):
				ticks = maxi(int(spec.get("long_ticks", 0)), 1)
	var strength := _target_strength(cell, at, _Redstone._max_power())
	var now := int(Mc.clock.tick_count) if Mc.clock != null else 0
	var data: Dictionary = _world.get_block_data(cell)
	data["power"] = strength
	_world.set_block_data(cell, data)
	_set_prop(cell, st, &"power", strength)
	_arm(cell, data, &"target_off", now + ticks, false)
	wake_around(cell)


func _target_strength(cell: Vector3i, at: Vector3, mp: int) -> int:
	var local := at - Vector3(cell)
	var face := -1
	for a in range(3):
		if is_zero_approx(local[a]) or is_equal_approx(local[a], 1.0):
			face = a
			break
	var worst: float = 0
	for a in range(3):
		if a != face:
			worst = maxf(worst, absf(local[a] - 0.5))
	return clampi(maxi(ceili(float(mp) * (1.0 - 2 * worst)), 1), 1, mp)


func _target_watch(pos: Vector3i) -> void:
	var fed := false
	var st := _state(pos)
	if st != null and _Redstone._conducts_target(st.def()):
		fed = _Redstone._fed_power(pos, _Redstone._max_power()) > 0
	if bool(_target_fed.get(pos, false)) == fed:
		return
	_target_fed[pos] = fed
	wake_around(pos)


func _target_off(pos: Vector3i) -> void:
	var st := _state(pos)
	if st == null or _spec_of(&"redstone_target", st.def()).is_empty():
		return
	var data: Dictionary = _world.get_block_data(pos)
	if int(data.get("power", 0)) <= 0:
		return
	data["power"] = 0
	_world.set_block_data(pos, data)
	_set_prop(pos, st, &"power", 0)
	wake_around(pos)


static func use_toggle(pos: Vector3i, state: McBlockState) -> bool:
	if _inst == null or state == null or state.is_air():
		return false
	var rt: Variant = _inst.get_ref()
	return rt != null and bool(rt._invert(pos, state))


func _invert(pos: Vector3i, state: McBlockState) -> bool:
	var def := state.def()
	var spec := _spec_of(&"redstone_daylight_detectors", def)
	var key := StringName(String(spec.get("inverted_prop", "")))
	if spec.is_empty() or key == &"" or not def.properties.has(key):
		return false
	_world.edit(pos, state.with({key: not bool(state.get_prop(key))}), &"pack")
	_update_daylight(pos, spec)
	return true


func _daylight(pos: Vector3i, st: McBlockState, now: int) -> void:
	var spec := _spec_of(&"redstone_daylight_detectors", st.def())
	var every := int(spec.get("update_ticks", 0))
	if every > 0 and now % every == 0:
		_update_daylight(pos, spec)


func _update_daylight(pos: Vector3i, spec: Dictionary) -> void:
	var st := _state(pos)
	if st == null:
		return
	var mp := _Redstone._max_power()
	var key := StringName(String(spec.get("inverted_prop", "")))
	var inverted := key != &"" and bool(st.get_prop(key))
	var want := _daylight_power(pos, inverted, spec, mp)
	var data: Dictionary = _world.get_block_data(pos)
	if int(data.get("power", -1)) == want:
		return
	data["power"] = want
	_world.set_block_data(pos, data)
	wake_around(pos)


func _daylight_power(pos: Vector3i, inverted: bool, spec: Dictionary, mp: int) -> int:
	var sky: int = _world.get_sky_light(pos)
	if inverted:
		return clampi(mp - sky, 0, mp)
	if Mc.clock == null or sky <= 0:
		return 0
	var curves: Variant = _Rule.value(StringName(String(spec.get("curve", ""))))
	if not (curves is Dictionary):
		return 0
	var pts: Variant = (curves as Dictionary).get(String(_Weather.current), [])
	if not (pts is Array) or (pts as Array).is_empty():
		return 0
	var tod := int(Mc.clock.time_of_day)
	var base := 0
	for pt_v: Variant in pts:
		var pt: Array = pt_v
		if int(pt[0]) <= tod:
			base = int(pt[1])
	var factor: float = _world._cached_sky_factor()
	if factor <= 0:
		return 0
	var raw := clampi(roundi(float(sky) / factor), 0, mp)
	return clampi(floori(float(base) * float(raw) / float(mp)), 0, mp)


func _collect_trip_line(anchor: Vector3i, out: Dictionary) -> void:
	out[anchor] = true
	var limit := int(_trip_rules().get("max_length", 0)) + 2
	for d: Vector3i in _HORIZ:
		var cur := anchor + d
		for i in range(limit):
			var st := _state(cur)
			if st == null:
				break
			var cls := _class_of(st.def())
			if cls != &"tripwire" and cls != &"hook":
				break
			out[cur] = true
			cur += d


func _trip_dirs(pos: Vector3i) -> Dictionary:
	var out := {}
	for d: StringName in [&"north", &"south", "west", "east"]:
		var off: Vector3i = _DIRS[String(d)]
		var nst := _state(pos + off)
		var hit := false
		if nst != null:
			var cls := _class_of(nst.def())
			if cls == &"tripwire":
				hit = true
			elif cls == &"hook" and _Redstone._facing(nst, _world.get_block_data(pos + off)) == -off:
				hit = true
		out[d] = hit
	return out


func _trip_end(pos: Vector3i, off: Vector3i) -> Vector3i:
	var limit := int(_trip_rules().get("max_length", 0))
	var cur := pos + off
	for i in range(limit + 1):
		var st := _state(cur)
		if st == null or _class_of(st.def()) != &"tripwire":
			return cur
		cur += off
	return cur


func _hook_faces(hook_pos: Vector3i, toward: Vector3i) -> bool:
	var st := _state(hook_pos)
	if st == null or _class_of(st.def()) != &"hook":
		return false
	var off := toward - hook_pos
	return _Redstone._facing(st, _world.get_block_data(hook_pos)) \
		== Vector3i(signi(off.x), signi(off.y), signi(off.z))


func _trip_attached(pos: Vector3i, dirs: Dictionary) -> bool:
	for pair: Array in [[Vector3i(-1, 0, 0), Vector3i(1, 0, 0), &"west", &"east"],
			[Vector3i(0, 0, -1), Vector3i(0, 0, 1), &"north", &"south"]]:
		if not (bool(dirs[pair[2]]) and bool(dirs[pair[3]])):
			continue
		var a: Vector3i = _trip_end(pos, pair[0])
		var b: Vector3i = _trip_end(pos, pair[1])
		if _hook_faces(a, pos) and _hook_faces(b, pos):
			return true
	return false


func _reshape_tripwire(pos: Vector3i) -> bool:
	var st := _state(pos)
	if st == null or _trip_rules().is_empty():
		return false
	var cls := _class_of(st.def())
	var props := {}
	if cls == &"tripwire":
		var dirs := _trip_dirs(pos)
		for d: StringName in [&"north", &"south", "west", "east"]:
			if bool(st.get_prop(d)) != bool(dirs[d]):
				props[d] = bool(dirs[d])
		var attached := _trip_attached(pos, dirs)
		if bool(st.get_prop(&"attached")) != attached:
			props[&"attached"] = attached
	elif cls == &"hook":
		var attached := bool(_trip_circuit(pos, st)["ok"])
		if bool(st.get_prop(&"attached")) != attached:
			props[&"attached"] = attached
	if props.is_empty():
		return false
	return _world.edit(pos, st.with(props), &"pack")


func _trip_circuit(hook_pos: Vector3i, hook_st: McBlockState) -> Dictionary:
	var out := {"ok": false, "wires": []}
	var trip := _trip_rules()
	var limit := int(trip.get("max_length", 0))
	var dir := _Redstone._facing(hook_st, _world.get_block_data(hook_pos))
	if limit <= 0 or dir.y != 0:
		return out
	var wire_id := StringName(String(trip.get("wire", "")))
	var wires: Array[Vector3i] = []
	var cur := hook_pos + dir
	while wires.size() < limit:
		var st := _state(cur)
		if st == null or st.def_id != wire_id:
			break
		wires.append(cur)
		cur += dir
	if wires.is_empty():
		return out
	out["wires"] = wires
	out["ok"] = _hook_faces(cur, hook_pos) and String(_state(cur).def_id) == String(trip.get("hook", ""))
	return out


func _set_hook(pos: Vector3i, st: McBlockState, on: bool) -> void:
	var data: Dictionary = _world.get_block_data(pos)
	data["power"] = _Redstone._max_power() if on else 0
	_world.set_block_data(pos, data)
	_set_prop(pos, st, &"powered", on)
	wake_around(pos)


func _hook(pos: Vector3i, st: McBlockState, data: Dictionary) -> void:
	var want := false
	var circuit := _trip_circuit(pos, st)
	if bool(circuit["ok"]):
		for w: Vector3i in circuit["wires"]:
			var wst := _state(w)
			if wst != null and bool(wst.get_prop(&"powered")):
				want = true
				break
	if want == bool(st.get_prop(&"powered")):
		return
	if not want and _has_timer(data, &"hook_off"):
		return
	_set_hook(pos, st, want)


func _wake_hooks_of(pos: Vector3i) -> void:
	for off: Vector3i in _HORIZ:
		var end := _trip_end(pos, off)
		var est := _state(end)
		if est != null and _class_of(est.def()) == &"hook":
			wake(end)


func _hook_pulse(pos: Vector3i, now: int) -> void:
	var st := _state(pos)
	if st == null or _class_of(st.def()) != &"hook" or bool(st.get_prop(&"powered")):
		return
	_set_hook(pos, st, true)
	var data: Dictionary = _world.get_block_data(pos)
	_arm(pos, data, &"hook_off", now + maxi(int(_trip_rules().get("pulse_ticks", 0)), 1), false)


func _hook_off(pos: Vector3i) -> void:
	var st := _state(pos)
	if st != null:
		_hook(pos, st, _world.get_block_data(pos))


func _trip_broken(pos: Vector3i, old_st: McBlockState, tool: McStack) -> void:
	if tool != null and not tool.is_empty() and Mc.items.has(tool.item_id):
		var tdef := Mc.items.get_def(tool.item_id)
		if tdef != null and tdef.tool != null and StringName(String(tdef.tool.get("type", ""))) == &"shears":
			return
	var now := int(Mc.clock.tick_count) if Mc.clock != null else 0
	var ends: Dictionary = {}
	for d: StringName in [&"north", &"south", &"west", &"east"]:
		if not bool(old_st.get_prop(d)):
			continue
		var end := _trip_end(pos, _DIRS[String(d)])
		if _hook_faces(end, pos):
			ends[end] = true
	for end_v: Variant in ends.keys():
		_hook_pulse(end_v, now)
		wake(end_v)


func _trip_sensed(pos: Vector3i, st: McBlockState) -> bool:
	if Mc.entities == null:
		return false
	var boxes := _BlockShapes.boxes_for(st)
	if boxes.is_empty():
		return false
	var space: PhysicsDirectSpaceState3D = Mc.entities.get_tree().root.world_3d.direct_space_state
	if space == null:
		return false
	var params := PhysicsShapeQueryParameters3D.new()
	params.collision_mask = McEntities.LAYER_ENTITY | McEntities.LAYER_PLAYER \
		| McEntities.LAYER_ITEM | McEntities.LAYER_PROJECTILE
	for box: AABB in boxes:
		params.shape = _trip_shape(box.size)
		if params.shape == null:
			continue
		params.transform = Transform3D(Basis(), Vector3(pos) + box.position + box.size * 0.5)
		if not space.intersect_shape(params, 1).is_empty():
			return true
	return false


func _trip_shape(size: Vector3) -> BoxShape3D:
	if size.x <= 0 or size.y <= 0 or size.z <= 0:
		return null
	if not _trip_shapes.has(size):
		var shape := BoxShape3D.new()
		shape.size = size
		_trip_shapes[size] = shape
	return _trip_shapes[size]


func _set_wire_power(pos: Vector3i, st: McBlockState, on: bool) -> void:
	var data: Dictionary = _world.get_block_data(pos)
	data["powered"] = on
	_world.set_block_data(pos, data)
	_set_prop(pos, st, &"powered", on)
	wake_around(pos)
	_wake_hooks_of(pos)


func _tripwire(pos: Vector3i, st: McBlockState, now: int) -> void:
	var data: Dictionary = _world.get_block_data(pos)
	var recheck := maxi(int(_trip_rules().get("recheck_ticks", 0)), 1)
	var pressed := bool(st.get_prop(&"powered"))
	if _trip_sensed(pos, st):
		if not pressed:
			_set_wire_power(pos, st, true)
		if not _has_timer(data, &"tripwire"):
			_arm(pos, data, &"tripwire", now + recheck, false)
	elif pressed and not _has_timer(data, &"tripwire"):
		_arm(pos, data, &"tripwire", now + recheck, false)


func _trip_recheck(pos: Vector3i, now: int) -> void:
	var st := _state(pos)
	if st == null or _class_of(st.def()) != &"tripwire":
		return
	var data: Dictionary = _world.get_block_data(pos)
	if not bool(st.get_prop(&"powered")):
		return
	if _trip_sensed(pos, st):
		_arm(pos, data, &"tripwire", now + maxi(int(_trip_rules().get("recheck_ticks", 0)), 1), false)
		return
	_set_wire_power(pos, st, false)


func _on_vibration(pos: Variant, freq: Variant, _who: Variant = null) -> void:
	if not (pos is Vector3i) or not (freq is int or freq is float) or Mc.clock == null:
		return
	var mp := _Redstone._max_power()
	if mp <= 0:
		return
	var now := int(Mc.clock.tick_count)
	var source: Vector3i = pos
	var f := int(freq)
	for sp_v: Variant in _active.keys():
		var sp: Vector3i = sp_v
		var st := _state(sp)
		if st == null or _class_of(st.def()) != &"sculk" or _vib_in.has(sp):
			continue
		if String(st.get_prop(&"sculk_sensor_phase")) != "inactive":
			continue
		var spec := _spec_of(&"redstone_sculk_sensors", st.def())
		var rng := int(spec.get("range", 0))
		if rng <= 0:
			continue
		var dist := Vector3(sp).distance_to(Vector3(source))
		if dist > float(rng):
			continue
		if bool(spec.get("filter", false)):
			var facing := _Redstone._facing(st, _world.get_block_data(sp))
			var side := _Redstone._input_from(sp + facing, -facing, mp, sp)
			if side > 0 and side != f:
				continue
		if _occluded(sp, source):
			continue
		_vib_in[sp] = {"at": now + floori(dist), "freq": f,
			"strength": maxi(1, mp - floori(float(mp) * dist / float(rng)))}


func _occluded(from_pos: Vector3i, to_pos: Vector3i) -> bool:
	var occluders: Variant = _Rule.value(&"vibration_occluders")
	if not (occluders is Array) or (occluders as Array).is_empty():
		return false
	var a := Vector3(from_pos) + _CELL_MID
	var b := Vector3(to_pos) + _CELL_MID
	var d := b - a
	var length := d.length()
	if is_zero_approx(length):
		return false
	var hit := _VolumeDDA.traverse(func(p: Vector3i) -> McBlockState:
		var st := _state(p)
		if st != null and _Redstone._listed(&"vibration_occluders", st.def()):
			return st
		return McBlockState.new(), a, d / length, length, false)
	return String(hit.get("hit_kind", &"none")) == "block"


func _tick_vibrations(now: int) -> void:
	if _vib_in.is_empty():
		return
	var due: Array[Vector3i] = []
	for pos_v: Variant in _vib_in.keys():
		var pos: Vector3i = pos_v
		if int((_vib_in[pos] as Dictionary)["at"]) <= now:
			due.append(pos)
	for pos: Vector3i in due:
		var v: Dictionary = _vib_in[pos]
		_vib_in.erase(pos)
		_sculk_on(pos, v, now)


func _sculk_phase(pos: Vector3i, phase: String) -> void:
	var st := _state(pos)
	if st != null:
		_set_prop(pos, st, &"sculk_sensor_phase", phase)


func _sculk_on(pos: Vector3i, v: Dictionary, now: int) -> void:
	var st := _state(pos)
	if st == null or _class_of(st.def()) != &"sculk":
		return
	var spec := _spec_of(&"redstone_sculk_sensors", st.def())
	var data: Dictionary = _world.get_block_data(pos)
	data["power"] = int(v["strength"])
	data["frequency"] = int(v["freq"])
	_world.set_block_data(pos, data)
	_sculk_phase(pos, "active")
	st = _state(pos)
	if st != null:
		_set_prop(pos, st, &"power", int(v["strength"]))
	_arm(pos, data, &"sculk_off", now + maxi(int(spec.get("active_ticks", 0)), 1), false)
	wake_around(pos)


func _sculk_off(pos: Vector3i, now: int) -> void:
	var st := _state(pos)
	if st == null or _class_of(st.def()) != &"sculk":
		return
	var data: Dictionary = _world.get_block_data(pos)
	data["power"] = 0
	_world.set_block_data(pos, data)
	_sculk_phase(pos, "cooldown")
	st = _state(pos)
	if st != null:
		_set_prop(pos, st, &"power", 0)
	var spec := _spec_of(&"redstone_sculk_sensors", st.def() if st != null else null)
	_arm(pos, data, &"sculk_cool", now + maxi(int(spec.get("cooldown_ticks", 0)), 1), false)
	wake_around(pos)


func _sculk_cool(pos: Vector3i) -> void:
	_sculk_phase(pos, "inactive")


static func use_pulse(pos: Vector3i, state: McBlockState) -> void:
	if _inst == null or state == null or state.is_air():
		return
	var rt: Variant = _inst.get_ref()
	if rt != null:
		rt._use_pulse(pos, state)


func _use_pulse(pos: Vector3i, state: McBlockState) -> void:
	var table: Variant = _Rule.value(&"redstone_use_pulses")
	var spec: Variant = _Redstone._entry_for(table, state.def()) if table is Dictionary else null
	if not (spec is Dictionary):
		return
	var need := String((spec as Dictionary).get("needs", ""))
	if need != "" and not _world.get_block_data(pos).has(need):
		return
	var now := int(Mc.clock.tick_count) if Mc.clock != null else 0
	var data: Dictionary = _world.get_block_data(pos)
	data["power"] = _Redstone._max_power()
	_world.set_block_data(pos, data)
	var key := StringName(String((spec as Dictionary).get("prop", "")))
	if key != &"" and state.def().properties.has(key):
		_set_prop(pos, state, key, true)
	_arm(pos, data, &"use_off", now + maxi(int((spec as Dictionary).get("ticks", 0)), 1), false)
	wake_around(pos)


func _use_off(pos: Vector3i) -> void:
	var st := _state(pos)
	if st == null:
		return
	var data: Dictionary = _world.get_block_data(pos)
	data["power"] = 0
	_world.set_block_data(pos, data)
	var key := StringName(String(_spec_of(&"redstone_use_pulses", st.def()).get("prop", "")))
	if key != &"" and st.def().properties.has(key):
		_set_prop(pos, st, key, false)
	wake_around(pos)


func _touch_tick(pos: Vector3i, st: McBlockState, data: Dictionary, now: int) -> void:
	var ticks := maxi(int(_Rule.value(&"redstone_touch_lit_ticks")), 0)
	if st.get_prop(&"lit") != true:
		if _has_timer(data, &"touch_unlit"):
			_cancel(pos, data, &"touch_unlit")
	if st.get_prop(&"lit") == true and ticks > 0 and not _has_timer(data, &"touch_unlit"):
		_arm(pos, data, &"touch_unlit", now + ticks, false)
	_touch_signal(pos, st, data)


func _touch_signal(pos: Vector3i, st: McBlockState, data: Dictionary) -> void:
	if not _Redstone._listed(&"redstone_touch_signal", st.def()):
		return
	var want := _Redstone._max_power() if st.get_prop(&"lit") == true else 0
	if int(data.get("power", -1)) == want:
		return
	data["power"] = want
	_world.set_block_data(pos, data)
	wake_around(pos)


func _touch_unlit(pos: Vector3i) -> void:
	var st := _state(pos)
	if st != null and _class_of(st.def()) == &"touch":
		_set_prop(pos, st, &"lit", false)


func _touch_under(who: Object, feet: Vector3, live: Dictionary) -> void:
	var id := who.get_instance_id()
	var cell := _Topo.floor_pos(feet)
	var ground := cell + _DOWN
	var found := false
	for p: Vector3i in [ground, cell]:
		var st := _state(p)
		if st != null and _class_of(st.def()) == &"touch":
			ground = p
			found = true
			break
	if not found:
		_touch_cells.erase(id)
		return
	live[id] = true
	if _touch_cells.get(id) != ground:
		_touch_cells[id] = ground
		touch_lit(ground, _state(ground))


func _tick_touch() -> void:
	if _touch_rules().is_empty():
		return
	var live: Dictionary = {}
	for ent in Mc.entities.all():
		if ent == null or not is_instance_valid(ent) or not ent.is_on_floor():
			continue
		if ent.def != null and ent.def.physics_kind == &"ballistic":
			continue
		_touch_under(ent, ent.global_position, live)
	var player = Mc.game.player if Mc.game != null else null
	if player != null and is_instance_valid(player) and player.is_on_floor():
		_touch_under(player, player.global_position, live)
	for id_v: Variant in _touch_cells.keys():
		if not live.has(id_v):
			_touch_cells.erase(id_v)

func _scan_step() -> void:
	var n := mini(_scan_queue.size(), _SCAN_SLICE)
	for i in range(n):
		var c: Vector2i = _scan_queue.pop_front()
		scan_column(c)

func _remember(pos: Vector3i) -> void:
	if _active.has(pos):
		return
	_active[pos] = true
	_order.append(pos)

func _forget(pos: Vector3i) -> void:
	_active.erase(pos)
	_was_powered.erase(pos)

func _tick_active(now: int) -> void:
	if _order.is_empty():
		return
	if _order.size() > _active.size() * 2:
		_order.assign(_active.keys())
		if _order.is_empty():
			return
	for pos_v: Variant in _order:
		var pos: Vector3i = pos_v
		if _active.has(pos):
			_step_active(pos, now)

func _step_active(pos: Vector3i, now: int) -> void:
	var st := _state(pos)
	if st == null:
		_forget(pos)
		return
	var def: McBlockDef = st.def()
	match _class_of(def):
		&"plate":
			_plate(pos, st)
		&"container":
			_container(pos, def, now)
		&"rail":
			_rail(pos, st)
		&"reactor":
			_sound_watch(pos, now)
		&"daylight":
			_daylight(pos, st, now)
		&"viewer":
			_viewer(pos, st, now)
		&"tripwire":
			_tripwire(pos, st, now)
		&"sculk":
			pass
		_:
			_forget(pos)

func _plate(pos: Vector3i, st: McBlockState) -> void:
	var data: Dictionary = _world.get_block_data(pos)
	var strength := _sensed_strength(pos, st.def())
	var pressed := strength > 0
	var changed := false
	if pressed != _flag(st, data, "powered"):
		data["powered"] = pressed
		_set_prop(pos, st, &"powered", pressed)
		changed = true
	if int(data.get("power", -1)) != strength:
		data["power"] = strength
		_set_prop(pos, st, &"power", strength)
		changed = true
	if changed:
		_world.set_block_data(pos, data)
		wake_around(pos)

func _sensed_strength(pos: Vector3i, def: McBlockDef) -> int:
	var spec := _sensor_spec(def)
	var count := _sensed_count(pos, int(spec.get("mask", 0)), bool(spec.get("carts", false)))
	if count <= 0:
		return 0
	var mp := _Redstone._max_power()
	var table: Variant = _Rule.value(&"redstone_weighted_plates")
	var wspec: Variant = _Redstone._entry_for(table, def) if table is Dictionary else null
	if not (wspec is Dictionary):
		return mp
	return mini(mp, ceili(float(count) / float(maxi(int((wspec as Dictionary).get("divisor", 1)), 1))))

func _sensor_spec(def: McBlockDef) -> Dictionary:
	var table: Variant = _Rule.value(&"redstone_sensors")
	var spec: Variant = _Redstone._entry_for(table, def) if table is Dictionary else null
	if not (spec is Dictionary) or not ((spec as Dictionary).get("layers") is Array):
		return {"mask": McEntities.LAYER_ENTITY | McEntities.LAYER_PLAYER, "carts": false}
	var mask := 0
	var carts := false
	for layer_v: Variant in (spec as Dictionary).get("layers"):
		if String(layer_v) == _CART_LAYER:
			mask |= McEntities.LAYER_ENTITY
			carts = true
		else:
			mask |= int(_SENSE_LAYERS.get(String(layer_v), 0))
	return {"mask": mask, "carts": carts}

func _sensed_count(pos: Vector3i, layers: int, carts: bool) -> int:
	if Mc.entities == null or layers == 0:
		return 0
	var space: PhysicsDirectSpaceState3D = Mc.entities.get_tree().root.world_3d.direct_space_state
	if space == null:
		return 0
	if _sense_shape == null:
		_sense_shape = BoxShape3D.new()
		_sense_shape.size = _SENSE_SIZE
	var params := PhysicsShapeQueryParameters3D.new()
	params.shape = _sense_shape
	params.transform = Transform3D(Basis(), Vector3(pos) + _SENSE_MID)
	params.collision_mask = layers
	var seen: Dictionary = {}
	for res: Dictionary in space.intersect_shape(params, McEntities.OVERLAP_MAX):
		var ent = res.get("collider")
		if not carts and ent is McEntity and (ent as McEntity).def != null \
				and (ent as McEntity).def.physics_kind == &"rail":
			continue
		seen[res.get("rid")] = true
	return seen.size()

func _rail(pos: Vector3i, st: McBlockState) -> void:
	var kind := rail_kind_of(st.def())
	if kind == &"detector":
		_detector_watch(pos, st)
		return
	if kind != &"powered" and kind != &"activator":
		return
	var active := _Redstone.is_powered(pos) or _chain_active(pos, st, kind)
	_set_prop(pos, st, &"powered", active)

func _hold_ticks() -> int:
	return maxi(int(_Rule.value(&"detector_rail_hold_ticks")), 1)

func _detector_watch(pos: Vector3i, st: McBlockState) -> void:
	var data: Dictionary = _world.get_block_data(pos)
	if not _flag(st, data, _POWERED_KEY) or _cart_live.has(pos) or _has_timer(data, _DETECTOR_OFF):
		return
	_arm(pos, data, _DETECTOR_OFF,
		int(Mc.clock.tick_count) + _hold_ticks() if Mc.clock != null else _hold_ticks(), false)

func _chain_active(pos: Vector3i, st: McBlockState, kind: StringName) -> bool:
	var limit := int(_Rule.value(&"powered_rail_chain"))
	if limit <= 0:
		return false
	var seen := {pos: true}
	for start in _Shapes.connected_cells(pos, _shape_of(st)):
		if _chain_from(start, pos, kind, limit, seen):
			return true
	return false

func _chain_from(cell: Vector3i, from: Vector3i, kind: StringName, limit: int, seen: Dictionary) -> bool:
	var cur := cell
	var prev := from
	for i in range(limit):
		if seen.has(cur):
			return false
		seen[cur] = true
		var st := _state(cur)
		if st == null or rail_kind_of(st.def()) != kind:
			return false
		if _Redstone.is_powered(cur):
			return true
		var ends := _Shapes.connected_cells(cur, _shape_of(st))
		if ends.size() != 2:
			return false
		var nxt: Vector3i = ends[0] if ends[0] != prev else ends[1]
		if nxt == prev:
			return false
		prev = cur
		cur = nxt
	return false

func _container(pos: Vector3i, def: McBlockDef, now: int) -> void:
	var role := _container_role(def)
	if role == &"hopper":
		if _Rails.hopper_cooling(_world.get_block_data(pos), now):
			return
		var st: McBlockState = _world.get_block(pos)
		_Rails.tick_hopper(pos, facing_dir(st, &"down"), _Redstone.is_powered(pos), now)
		return
	var powered := _Redstone.is_powered(pos) or _Redstone.qc_powered(pos, role)
	var memo: Variant = _was_powered.get(pos, null)
	var was := bool(memo) if memo is bool else bool(_world.get_block_data(pos).get(_TRIG_KEY, powered))
	_was_powered[pos] = powered
	if was == powered:
		return
	var data: Dictionary = _world.get_block_data(pos)
	data[_TRIG_KEY] = powered
	_world.set_block_data(pos, data)
	if powered:
		_Rails.fire_dispenser(pos, facing_dir(_world.get_block(pos)), role == &"dispenser",
			_ensure_rng())

func _tick_carts(now: int) -> void:
	var rails_v: Variant = _Rule.value(&"redstone_rails")
	if not (rails_v is Dictionary) or Mc.entities == null:
		return
	var live: Dictionary = {}
	for cart in Mc.entities.all():
		if cart == null or not is_instance_valid(cart) or cart.def == null \
				or cart.def.physics_kind != &"rail":
			continue
		var cell := cart_cell(cart.global_position)
		_Rails.cart_tick(cart, cell)
		if cart._dead:
			continue
		var st := _state(cell)
		var kind := &"" if st == null else rail_kind_of(st.def())
		if kind == &"activator":
			_activator_cart(cart, bool(st.get_prop(&"powered")))
		if kind == &"detector":
			live[cell] = true
	_detectors_tick(live, now)

func _activator_cart(cart: McEntity, active: bool) -> void:
	var hopper := String(_Rails.cart_kind(cart.def)) == "hopper"
	if not active:
		if hopper:
			cart.data["enabled"] = true
		return
	_eject_rider(cart)
	if hopper:
		cart.data["enabled"] = false
	_Rails.ignite_cart(cart)

func _eject_rider(cart: McEntity) -> void:
	if not cart.data.has("rider"):
		return
	var rider_v: Variant = cart.data.get("rider")
	if is_instance_valid(rider_v):
		if rider_v is McPlayer:
			(rider_v as McPlayer).dismount()
			return
		if rider_v is Node3D:
			(rider_v as Node3D).global_position = cart.global_position + Vector3(1.0, float(0), float(0))
	cart.data.erase("rider")
	cart.data.erase("ride_drive")
	cart.data.erase("ride_yaw")

func _detectors_tick(live: Dictionary, now: int) -> void:
	_cart_live = live
	var hold := _hold_ticks()
	for pos_v: Variant in live.keys():
		var pos: Vector3i = pos_v
		var st := _state(pos)
		if st == null:
			continue
		var data: Dictionary = _world.get_block_data(pos)
		if _flag(st, data, _POWERED_KEY):
			if int(_due.get(pos, now)) <= now + 1:
				_arm(pos, data, _DETECTOR_OFF, now + hold, false)
			continue
		data[_POWERED_KEY] = true
		_world.set_block_data(pos, data)
		_set_prop(pos, st, _POWERED_KEY, true)
		wake_around(pos)
		_arm(pos, data, _DETECTOR_OFF, now + hold, false)

func _detector_off(pos: Vector3i, now: int) -> void:
	var st := _state(pos)
	if st == null or rail_kind_of(st.def()) != &"detector":
		return
	var data: Dictionary = _world.get_block_data(pos)
	if _cart_live.has(pos):
		_arm(pos, data, _DETECTOR_OFF, now + _hold_ticks(), false)
		return
	if not _flag(st, data, _POWERED_KEY):
		return
	data[_POWERED_KEY] = false
	_world.set_block_data(pos, data)
	_set_prop(pos, st, _POWERED_KEY, false)
	wake_around(pos)

func _ensure_rng() -> RandomNumberGenerator:
	if _rng == null:
		_rng = RandomNumberGenerator.new()
		_rng.seed = hash([_world.seed, "mc:redstone"]) if _world != null else 0
	return _rng
