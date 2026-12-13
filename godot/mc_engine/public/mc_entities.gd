class_name McEntities
extends Node

const _WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const _ModelBuilder := preload("res://mc_engine/internal/model_builder.gd")

const LAYER_BLOCK: int = 1
const LAYER_ENTITY: int = 2
const LAYER_PLAYER: int = 4
const LAYER_ITEM: int = 8
const LAYER_PROJECTILE: int = 16
const LAYER_TRIGGER: int = 32

const OVERLAP_MAX: int = 32

var _defs: Dictionary = {}
var _list: Array[McEntity] = []
var _cat_counts: Dictionary = {}
var _seq: int = 0

var _pending: Dictionary = {}

var _frozen_unknown: Array[Dictionary] = []

var _test_player: Node = null

var _visual_cache: Dictionary = {}

var _def_owner: Dictionary = {}
var _loading_id: StringName = &""

func _ready() -> void:
	var item := McEntityDef.new()
	item.id = &"mc:item"
	item.kind = &"item"
	item.physics_kind = &"character"
	item.category = &"misc"
	item.hitbox = Vector2(0.5, 0.5)
	item.visual = null
	item.despawns = false
	register(item)
	var orb := McEntityDef.new()
	orb.id = &"mc:xp_orb"
	orb.kind = &"xp_orb"
	orb.physics_kind = &"character"
	orb.category = &"misc"
	orb.hitbox = Vector2(0.5, 0.5)
	orb.visual = null
	orb.despawns = false
	register(orb)
	Mc.events.on(&"world_ended", _clear_all)

func register(def: McEntityDef) -> void:
	if Mc.world != null and not Mc.world._columns.is_empty() and _loading_id == &"":
		push_error("McEntities.register：世界已开，忽略 %s" % def.id)
		return
	if def == null or def.id == &"":
		push_error("McEntities.register：def 为空或 id 为空，忽略")
		return
	if _defs.has(def.id):
		push_error("McEntities.register：重复 id %s，忽略" % def.id)
		return
	_defs[def.id] = def
	_def_owner[def.id] = _loading_id
	_thaw_unknown(def.id)

func _thaw_unknown(id: StringName) -> void:
	if _frozen_unknown.is_empty():
		return
	var stay: Array[Dictionary] = []
	for entry_v in _frozen_unknown:
		var entry: Dictionary = entry_v
		if StringName(String(entry.get("id", ""))) != id:
			stay.append(entry)
			continue
		_restore_entry(id, entry)
	_frozen_unknown = stay

func _restore_entry(id: StringName, entry: Dictionary) -> void:
	var pos_a: Array = entry.get("pos", [0, 0, 0])
	var pos := Vector3(float(pos_a[0]), float(pos_a[1]), float(pos_a[2]))
	var data_v: Variant = entry.get("data", {})
	var data: Dictionary = data_v if data_v is Dictionary else {}
	if data.has("stack") and data["stack"] is Dictionary:
		var s: Dictionary = data["stack"]
		s["item_id"] = StringName(String(s.get("item_id", "")))
	var c: Vector2i = _WorldTopology.chunk_of(_WorldTopology.floor_pos(pos))
	if Mc.world != null and Mc.world.is_loaded(c):
		spawn(id, pos, data)
		return
	if not _pending.has(c):
		_pending[c] = []
	_pending[c].append({"id": String(id), "pos": [pos.x, pos.y, pos.z], "data": data})

func _begin_pack(id: StringName) -> void:
	_loading_id = id

func _end_pack() -> void:
	_loading_id = &""

func _rollback(id: StringName) -> void:
	var gone: Array[StringName] = []
	for did_v in _def_owner.keys():
		if _def_owner[did_v] == id:
			gone.append(did_v)
	for did in gone:
		_def_owner.erase(did)
		_defs.erase(did)
		_visual_cache.erase(did)
		_prewarm_queue.erase(did)
	for e in all():
		if e != null and is_instance_valid(e) and e.def != null and gone.has(e.def.id):
			e.despawn(false)

func spawn(id: StringName, pos: Vector3, data: Dictionary = {}) -> McEntity:
	if not _defs.has(id):
		push_error("McEntities.spawn：未注册 %s" % id)
		return null
	if Mc.world == null or not Mc.world.is_loaded(_WorldTopology.chunk_of(_WorldTopology.floor_pos(pos))):
		return null
	var def: McEntityDef = _defs[id]
	var e: McEntity = null
	if def.visual != null and String((def.visual as PackedScene).get_state().get_node_type(0)) == "CharacterBody3D":
		e = (def.visual as PackedScene).instantiate() as McEntity
	else:
		e = McEntity.new()
	e.def = def
	if e._find_shape() == null:
		e._build_collision()
	e.data = data.duplicate()
	e._seq = _seq
	_seq += 1
	e.position = pos
	add_child(e)
	_list.append(e)
	if def != null:
		_cat_counts[def.category] = int(_cat_counts.get(def.category, 0)) + 1
	Mc.events.emit(&"entity_spawned", [e])
	e.notification(Node3D.NOTIFICATION_VISIBILITY_CHANGED)
	return e

func all() -> Array[McEntity]:
	return _list.duplicate()

func count_in(category: StringName) -> int:
	return int(_cat_counts.get(category, 0))

func raycast(from: Vector3, dir: Vector3, max_dist: float, layers := -1) -> McRayHit:
	var hit := McRayHit.new()
	var params := PhysicsRayQueryParameters3D.create(from, from + dir * max_dist, layers)
	params.hit_from_inside = false
	var res := _space().intersect_ray(params)
	if res.is_empty():
		hit.hit_kind = &"none"
		return hit
	hit.position = res.position
	hit.normal = res.normal
	var collider: Object = res.collider
	if collider is McEntity or collider is McPlayer:
		hit.entity = collider
		hit.hit_kind = &"entity"
	elif collider is StaticBody3D:
		hit.block_pos = _WorldTopology.floor_pos(res.position - res.normal * 0.5)
		hit.block = Mc.world.get_block(hit.block_pos)
		hit.hit_kind = &"block"
	else:
		hit.hit_kind = &"none"
	return hit

func overlap(center: Vector3, radius: float, layers := -1) -> Array:
	var out: Array = []
	var sphere := SphereShape3D.new()
	sphere.radius = radius
	var params := PhysicsShapeQueryParameters3D.new()
	params.shape = sphere
	params.transform = Transform3D(Basis(), center)
	params.collision_mask = layers
	for res in _space().intersect_shape(params, OVERLAP_MAX):
		var collider: Object = res.collider
		if collider is McEntity or collider is McPlayer:
			out.append(collider)
	return out

var _prewarm_queue: Array = []
var _prewarm_armed: bool = false

func _prewarm_model_ids() -> Array:
	var keys: Array = []
	for id in _defs.keys():
		if _is_model_def(_defs[id]):
			keys.append(String(id))
	keys.sort()
	var out: Array = []
	for k: String in keys:
		out.append(StringName(k))
	return out

func _is_model_def(def: McEntityDef) -> bool:
	if def == null or def.visual == null:
		return false
	var st := def.visual.get_state()
	if st == null or st.get_node_count() == 0:
		return false
	for p in range(st.get_node_property_count(0)):
		if String(st.get_node_property_name(0, p)) == "metadata/geo_json":
			return true
	return false

func _prewarm_step() -> void:
	if _prewarm_queue.is_empty():
		return
	var id: StringName = _prewarm_queue.pop_front()
	var def: McEntityDef = _defs.get(id)
	if def == null or def.visual == null:
		return
	var tpl_v: Variant = _visual_cache.get(id)
	if tpl_v != null and is_instance_valid(tpl_v as Node3D):
		return
	var probe := def.visual.instantiate() as Node3D
	if probe == null or not probe.has_meta(&"geo_json"):
		if probe != null:
			probe.free()
		return
	var geo_path := String(probe.get_meta(&"geo_json"))
	var anim_path := String(probe.get_meta(&"anim_json"))
	var tex_path := String(probe.get_meta(&"texture", ""))
	probe.free()
	var geo := _ModelBuilder.load_json(geo_path)
	var an := _ModelBuilder.load_json(anim_path)
	var tex: Texture2D = null
	if tex_path != "":
		tex = load(tex_path) as Texture2D
	_visual_cache[id] = _ModelBuilder.build(id, geo, an, tex)

func _prewarm_drive() -> void:
	var started := Mc.world != null and Mc.world.spawn_point != Vector3.ZERO
	if not started:
		if not _prewarm_queue.is_empty():
			_prewarm_queue.clear()
		_prewarm_armed = true
		return
	if _prewarm_armed:
		_prewarm_armed = false
		_prewarm_queue = _prewarm_model_ids()
	if _prewarm_queue.is_empty():
		return
	_prewarm_step()

func _forget(e: McEntity) -> void:
	var idx := _list.find(e)
	if idx >= 0:
		_list.remove_at(idx)
		if e != null and e.def != null:
			var cat: StringName = e.def.category
			var cur: int = int(_cat_counts.get(cat, 0)) - 1
			if cur <= 0:
				_cat_counts.erase(cat)
			else:
				_cat_counts[cat] = cur

func _clear_all(_args: Array = []) -> void:
	var alive: Array[McEntity] = []
	for e in _list:
		if e != null and is_instance_valid(e) and not e._dead:
			alive.append(e)
	for e in alive:
		e.despawn(false)
	_list.clear()
	_cat_counts.clear()
	_pending.clear()
	_frozen_unknown.clear()

func _save_list() -> Array:
	var out: Array = []
	for e in _list:
		if not is_instance_valid(e) or e.def == null:
			continue
		if not _is_persistent(e):
			continue
		out.append({
			"id": String(e.def.id),
			"pos": [e.position.x, e.position.y, e.position.z],
			"data": _data_to_save(e.data),
		})
	for entry_v in _frozen_unknown:
		if entry_v is Dictionary:
			out.append(entry_v)
	return out

func _is_persistent(e: McEntity) -> bool:
	var k: StringName = e.def.kind
	if k == &"item" or k == &"xp_orb" or k == &"falling_block" or k == &"tnt":
		return true
	return k == &"mob" and (bool(e.data.get("persistent", false))
		or bool(e.data.get("tamed", false)))

func _data_to_save(data: Dictionary) -> Dictionary:
	var out: Dictionary = {}
	for k in data.keys():
		var v: Variant = data[k]
		if k == "stack" and v is Dictionary:
			var s: Dictionary = v
			out[k] = {
				"item_id": String(s.get("item_id", "")),
				"count": int(s.get("count", 0)),
				"data": _save_safe(s.get("data", {})),
			}
			continue
		var sv: Variant = _save_safe(v)
		if sv != null:
			out[k] = sv
	return out

func _save_safe(v: Variant) -> Variant:
	if v == null or v is bool or v is int or v is float or v is String or v is StringName:
		return v
	if v is Dictionary:
		var d := v as Dictionary
		var out := {}
		for k in d.keys():
			var sv: Variant = _save_safe(d[k])
			if sv != null:
				out[k] = sv
		return out
	if v is Array:
		var arr := v as Array
		var out_arr: Array = []
		for e_v in arr:
			var sv2: Variant = _save_safe(e_v)
			if sv2 != null:
				out_arr.append(sv2)
		return out_arr
	return null

func _load_list(list: Array) -> void:
	for entry_v in list:
		if not (entry_v is Dictionary):
			continue
		var entry: Dictionary = entry_v
		var id := StringName(String(entry.get("id", "")))
		if not _defs.has(id):
			_frozen_unknown.append(entry)
			continue
		_restore_entry(id, entry)

func _physics_process(_delta: float) -> void:
	_prewarm_drive()
	if _pending.is_empty():
		return
	for c in _pending.keys():
		if Mc.world == null or not Mc.world.is_loaded(c):
			continue
		var arr: Array = _pending[c]
		_pending.erase(c)
		for entry_v in arr:
			var entry: Dictionary = entry_v
			var pos_a: Array = entry.get("pos", [0, 0, 0])
			var pos := Vector3(float(pos_a[0]), float(pos_a[1]), float(pos_a[2]))
			spawn(StringName(String(entry.get("id", ""))), pos, entry.get("data", {}))

func _space() -> PhysicsDirectSpaceState3D:
	return get_tree().root.world_3d.direct_space_state
