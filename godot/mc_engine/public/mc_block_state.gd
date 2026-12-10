class_name McBlockState
extends RefCounted

var def_id: StringName = &""
var props: Dictionary = {}

var _def: McBlockDef = null

func def() -> McBlockDef:
	if _def != null:
		return _def
	return Mc.blocks._peek_def(def_id)

func get_prop(prop_name: StringName) -> Variant:
	if props.has(prop_name):
		return props[prop_name]
	var d := def()
	if d != null and d.properties.has(prop_name):
		var vals: Array = d.properties[prop_name]
		if vals.size() > 0:
			return vals[0]
	return null

func with(p: Dictionary) -> McBlockState:
	var s := McBlockState.new()
	s.def_id = def_id
	var base := props.duplicate()
	for k in p:
		base[k] = p[k]
	if Mc.blocks.has(def_id):
		s.props = Mc.blocks._normalize(def_id, base)
		s._def = Mc.blocks._peek_def(def_id)
	else:
		s.props = base
	return s

func is_air() -> bool:
	return def_id == &""
