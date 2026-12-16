class_name McBlocks
extends Node

var _defs: Dictionary = {}
var _owner: Dictionary = {}
var _tags: Dictionary = {}
var _tag_log: Dictionary = {}
var _loading_id: StringName = &""

const _JSON_FIELDS: Array[String] = [
	"id", "properties", "tags", "hardness", "blast_resistance", "light_opacity",
	"light_emission", "light_emission_lit", "is_fluid", "is_replaceable", "support",
	"hitbox", "render_kind", "visual", "variants", "tint", "inventory_size", "screen",
	"sound_group", "cull_self",
]

func register(def: McBlockDef) -> void:
	if not _session_active():
		push_error("McBlocks.register 仅限包 _setup 期")
		return
	if def == null or def.id == &"":
		push_error("McBlocks.register：def 为空或 id 为空，忽略")
		return
	if _defs.has(def.id):
		push_error("McBlocks.register：重复 id %s，忽略" % def.id)
		return
	_defs[def.id] = def
	_owner[def.id] = _loading_id
	for tag in def.tags:
		register_tag(tag, [def.id] as Array[StringName])

func get_def(id: StringName) -> McBlockDef:
	if not _defs.has(id):
		push_error("McBlocks.get_def：未注册 %s，返回占位" % id)
		var d := McBlockDef.new()
		d.id = &"mc:missing"
		return d
	return _defs[id]

func has(id: StringName) -> bool:
	return _defs.has(id)

func state(id: StringName, props: Dictionary = {}) -> McBlockState:
	if not _defs.has(id):
		push_error("McBlocks.state：未注册 %s，返回空气" % id)
		return McBlockState.new()
	var s := McBlockState.new()
	s.def_id = id
	s.props = _normalize(id, props)
	s._def = _defs[id]
	return s

func _peek_def(id: StringName) -> McBlockDef:
	return _defs.get(id)

func in_tag(tag: StringName) -> Array[StringName]:
	var out: Array[StringName] = []
	if _tags.has(tag):
		out.assign(_tags[tag])
	return out

func register_tag(tag: StringName, ids: Array[StringName], append := true) -> void:
	if not _session_active():
		push_error("McBlocks.register_tag 仅限包 _setup 期")
		return
	if _tags.has(tag) and not append:
		for e in _tag_log[tag]:
			if e[0] != _loading_id:
				push_error("McBlocks.register_tag：标签 %s 已有他包归属，拒绝 append=false" % tag)
				return
	if not _tags.has(tag):
		_tags[tag] = [] as Array[StringName]
		_tag_log[tag] = []
	var arr: Array[StringName] = _tags[tag]
	var entries: Array = _tag_log[tag]
	if not append:
		arr.clear()
		entries.clear()
	for id in ids:
		if not arr.has(id):
			arr.append(id)
			entries.append([_loading_id, id])

func _normalize(id: StringName, props: Dictionary) -> Dictionary:
	var def: McBlockDef = _defs[id]
	var out: Dictionary = {}
	for k in props:
		if not def.properties.has(k):
			push_error("McBlocks：未知属性 %s（%s），丢弃" % [k, id])
			continue
		var val: Variant = props[k]
		if val is float and is_equal_approx(val, floorf(val)):
			val = int(val)
		var vals: Array = def.properties[k]
		if vals.is_empty():
			out[k] = val
			continue
		var idx := vals.find(val)
		if idx < 0:
			push_error("McBlocks：属性 %s=%s 不在允许表（%s），丢弃" % [k, val, id])
			continue
		if idx == 0:
			continue
		out[k] = vals[idx]
	return out

func _from_dict(d: Dictionary) -> McBlockDef:
	var def := McBlockDef.new()
	for field in _JSON_FIELDS:
		if not d.has(field):
			if field != "visual" and field != "cull_self":
				push_warning("McBlocks._from_dict：%s 缺字段 %s，用类型缺省" % [d.get("id", "?"), field])
			continue
		var v: Variant = d[field]
		match field:
			"id", "support", "render_kind", "screen", "sound_group":
				def.set(field, StringName(String(v)))
			"properties":
				var props: Dictionary = {}
				for k: Variant in v:
					var raw_vals: Variant = v[k]
					if not (raw_vals is Array):
						props[k] = raw_vals
						continue
					var vals: Array = []
					for e: Variant in raw_vals:
						if e is float and is_equal_approx(e, floorf(e)):
							vals.append(int(e))
						else:
							vals.append(e)
					props[k] = vals
				def.properties = props
			"tags":
				var arr: Array[StringName] = []
				for e: Variant in v:
					arr.append(StringName(String(e)))
				def.tags = arr
			_:
				def.set(field, v)
	return def

func _session_active() -> bool:
	return _loading_id != &"" and Mc.packs != null and Mc.packs._loading_id == _loading_id

func _begin_pack(id: StringName) -> void:
	_loading_id = id

func _end_pack() -> void:
	_loading_id = &""

func _rollback(id: StringName) -> void:
	for def_id in _owner.keys():
		if _owner[def_id] == id:
			_defs.erase(def_id)
			_owner.erase(def_id)
	for tag in _tag_log.keys():
		var entries: Array = _tag_log[tag]
		entries = entries.filter(func(e: Array) -> bool: return e[0] != id)
		_tag_log[tag] = entries
		var arr: Array[StringName] = []
		for e in entries:
			arr.append(e[1])
		if arr.is_empty():
			_tags.erase(tag)
			_tag_log.erase(tag)
		else:
			_tags[tag] = arr
