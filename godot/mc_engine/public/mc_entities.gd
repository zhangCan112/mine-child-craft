class_name McEntities
extends Node

const _WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const _ModelBuilder := preload("res://mc_engine/internal/model_builder.gd")
const _LayerDefs := preload("res://mc_engine/internal/layer_defs.gd")

const _LAYER_KEY: String = "mc:layer"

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
var _layer_stash: Dictionary = {}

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
	Mc.events.on(&"world_started", _relink_players)
	Mc.events.on(&"layer_changed", _on_layer_changed)

func _exit_tree() -> void:
	for id in _visual_cache.keys():
		var tpl_v: Variant = _visual_cache[id]
		if is_instance_valid(tpl_v) and tpl_v is Node:
			(tpl_v as Node).free()
	_visual_cache.clear()

func _relink_players(_seed: int, _slot: int) -> void:
	if Mc.game == null:
		return
	var p: Variant = Mc.game.player
	if p == null or not is_instance_valid(p):
		return
	for e in _list:
		if e == null or not is_instance_valid(e):
			continue
		for k: String in ["owner", "leashed_to"]:
			var v: Variant = e.data.get(k)
			if (v is String or v is StringName) and String(v) == "__player__":
				e.data[k] = p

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
	if (id == &"mc:item" or id == &"mc:xp_orb") \
			and pos.y < float(_WorldTopology._MIN_Y) - 64.0:
		return
	var layer := _entry_layer(entry)
	if Mc.world != null and layer != String(Mc.world.current_layer()):
		_stash_add(layer, entry)
		return
	var c: Vector2i = _WorldTopology.chunk_of(_WorldTopology.floor_pos(pos))
	if Mc.world != null and Mc.world.is_loaded(c):
		spawn(id, pos, _spawn_data(entry))
		return
	if not _pending.has(c):
		_pending[c] = []
	var data_v: Variant = entry.get("data", {})
	var held := {"id": String(id), "pos": [pos.x, pos.y, pos.z],
		"data": data_v if data_v is Dictionary else {}}
	if bool(entry.get("regen", false)):
		held["regen"] = true
	_pending[c].append(held)

func _spawn_data(entry: Dictionary) -> Dictionary:
	var data_v: Variant = entry.get("data", {})
	var data: Dictionary = _restore_data(data_v) if data_v is Dictionary else {}
	if data.has("stack") and data["stack"] is Dictionary:
		var s: Dictionary = data["stack"]
		s["item_id"] = StringName(String(s.get("item_id", "")))
	return data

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
		var tpl_v: Variant = _visual_cache.get(did)
		if is_instance_valid(tpl_v) and tpl_v is Node:
			(tpl_v as Node).free()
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
	if not e.data.has(_LAYER_KEY) and Mc.world != null:
		e.data[_LAYER_KEY] = Mc.world.current_layer()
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
	_layer_stash.clear()
	McEntity._item_grid.clear()
	McEntity._item_grid_tick = -1

func _on_layer_changed(_prev: StringName, id: StringName) -> void:
	var active := String(id)
	for e in all():
		if e == null or not is_instance_valid(e) or e._dead:
			continue
		var lay := _entity_layer(e)
		if lay == active:
			continue
		_dismount_player(e)
		var entry := _entry_of(e)
		if not entry.is_empty():
			_stash_add(lay, entry)
		e.despawn(false)
	_park_foreign_pending(active)
	if not _layer_stash.has(active):
		return
	var back: Array = _layer_stash[active]
	_layer_stash.erase(active)
	_load_list(back)

func _entity_layer(e: McEntity) -> String:
	var v: Variant = e.data.get(_LAYER_KEY, null)
	if v is String or v is StringName:
		var s := String(v)
		if s != "":
			return s
	return String(_LayerDefs.root())

func _entry_layer(entry: Dictionary) -> String:
	var d_v: Variant = entry.get("data", {})
	if d_v is Dictionary:
		var v: Variant = (d_v as Dictionary).get(_LAYER_KEY, null)
		if v is String or v is StringName:
			var s := String(v)
			if s != "":
				return s
	return String(_LayerDefs.root())

func _stash_add(layer: String, entry: Dictionary) -> void:
	if not _layer_stash.has(layer):
		_layer_stash[layer] = []
	(_layer_stash[layer] as Array).append(entry)

func _park_foreign_pending(active: String) -> void:
	for c: Vector2i in _pending.keys():
		var arr: Array = _pending[c]
		var keep: Array = []
		for entry_v: Variant in arr:
			var entry: Dictionary = entry_v
			var lay := _entry_layer(entry)
			if lay == active:
				keep.append(entry)
			else:
				_stash_add(lay, entry)
		if keep.is_empty():
			_pending.erase(c)
		else:
			_pending[c] = keep

func _dismount_player(e: McEntity) -> void:
	if Mc.game == null:
		return
	var p: Variant = Mc.game.player
	if p != null and is_instance_valid(p) and p.vehicle == e:
		p.dismount()

func _layer_entities_save() -> Dictionary:
	var out: Dictionary = {}
	for lid_v: Variant in _layer_stash:
		out[String(lid_v)] = (_layer_stash[lid_v] as Array).duplicate(true)
	return {"layers": out}

func _layer_entities_load(data: Dictionary, _version: int) -> bool:
	var layers_v: Variant = data.get("layers", {})
	if not (layers_v is Dictionary):
		return false
	for lid_v: Variant in (layers_v as Dictionary).keys():
		var arr_v: Variant = (layers_v as Dictionary)[lid_v]
		if not (arr_v is Array):
			continue
		for entry_v: Variant in (arr_v as Array):
			if entry_v is Dictionary:
				_stash_add(String(lid_v), entry_v)
	return true

func _regenerable(e: McEntity) -> bool:
	if e == null or e.def == null or e.def.kind != &"mob":
		return false
	if bool(e.data.get("persistent", false)) or bool(e.data.get("tamed", false)):
		return false
	return not e.def.despawns

func _save_list() -> Array:
	var out: Array = []
	for e in _list:
		var entry := _entry_of(e)
		if entry.is_empty():
			continue
		out.append(entry)
	for entry_v in _frozen_unknown:
		if entry_v is Dictionary:
			out.append(entry_v)
	var active := String(Mc.world.current_layer())
	for c: Vector2i in _pending.keys():
		for entry_v: Variant in _pending[c]:
			if entry_v is Dictionary and _entry_layer(entry_v) == active:
				out.append(entry_v)
	return out

func _entry_of(e: McEntity) -> Dictionary:
	if not is_instance_valid(e) or e.def == null:
		return {}
	if not _is_persistent(e):
		return {}
	var entry := {
		"id": String(e.def.id),
		"pos": [e.position.x, e.position.y, e.position.z],
		"data": _data_to_save(e.data),
	}
	if _regenerable(e):
		entry["regen"] = true
		var home_v: Variant = e.data.get(&"mc:gen_home")
		if home_v is Array and (home_v as Array).size() == 2:
			entry["gen_home"] = [(home_v as Array)[0], (home_v as Array)[1]]
	return entry

func _is_persistent(e: McEntity) -> bool:
	var k: StringName = e.def.kind
	if k == &"item" or k == &"xp_orb" or k == &"falling_block" or k == &"tnt":
		return true
	if k != &"mob":
		return false
	if bool(e.data.get("persistent", false)) or bool(e.data.get("tamed", false)):
		return true
	return not e.def.despawns and e.def.category != &"hostile"

func _data_to_save(data: Dictionary) -> Dictionary:
	var out: Dictionary = {}
	for k in data.keys():
		var v: Variant = data[k]
		if k == "owner":
			if v is McPlayer or (v is int and instance_from_id(int(v)) is McPlayer) \
					or ((v is String or v is StringName) and String(v) == "__player__"):
				out[k] = "__player__"
			continue
		if k == "stack" and v is Dictionary:
			var s: Dictionary = v
			out[k] = {
				"item_id": String(s.get("item_id", "")),
				"count": int(s.get("count", 0)),
				"data": _save_safe(s.get("data", {})),
			}
			continue
		if is_instance_valid(v) and v is McInventory:
			out[k] = {"__inv__": (v as McInventory)._to_array()}
			continue
		var sv: Variant = _save_safe(v)
		if sv != null:
			out[k] = sv
	return out

func _save_safe(v: Variant) -> Variant:
	if v == null or v is bool or v is int or v is float or v is String or v is StringName:
		return v
	if v is Vector3i:
		var vi := v as Vector3i
		return {"__v3i__": [vi.x, vi.y, vi.z]}
	if v is Vector3:
		var v3 := v as Vector3
		return {"__v3__": [v3.x, v3.y, v3.z]}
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

func _restore_data(d: Dictionary) -> Dictionary:
	var out: Dictionary = {}
	for k in d.keys():
		var v: Variant = d[k]
		if k == "owner" and (v is String or v is StringName) and String(v) == "__player__":
			if Mc.game != null and Mc.game.player != null and is_instance_valid(Mc.game.player):
				out[k] = Mc.game.player
			else:
				out[k] = "__player__"
			continue
		out[k] = _restore_val(v)
	return out

func _restore_val(v: Variant) -> Variant:
	if v is Dictionary:
		var d := v as Dictionary
		if d.size() == 1 and d.has("__inv__"):
			var inv_v: Variant = d["__inv__"]
			if inv_v is Array:
				var inv := McInventory.new((inv_v as Array).size())
				inv._from_array(inv_v as Array)
				return inv
		if d.size() == 1 and (d.has("__v3i__") or d.has("__v3__")):
			var a_v: Variant = d.get("__v3__", d.get("__v3i__"))
			if a_v is Array and (a_v as Array).size() == 3:
				var a: Array = a_v
				if d.has("__v3__"):
					return Vector3(float(a[0]), float(a[1]), float(a[2]))
				return Vector3i(int(a[0]), int(a[1]), int(a[2]))
		var out := {}
		for k in d.keys():
			out[k] = _restore_val(d[k])
		return out
	if v is Array:
		var out_arr: Array = []
		for e_v in (v as Array):
			out_arr.append(_restore_val(e_v))
		return out_arr
	return v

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
		var active := String(Mc.world.current_layer())
		for entry_v in arr:
			var entry: Dictionary = entry_v
			if _entry_layer(entry) != active:
				_stash_add(_entry_layer(entry), entry)
				continue
			var pos_a: Array = entry.get("pos", [0, 0, 0])
			var pos := Vector3(float(pos_a[0]), float(pos_a[1]), float(pos_a[2]))
			spawn(StringName(String(entry.get("id", ""))), pos, _spawn_data(entry))

func _space() -> PhysicsDirectSpaceState3D:
	return get_tree().root.world_3d.direct_space_state
