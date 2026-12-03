## mc_block_state.gd — public
## 职责：方块状态值类型（值语义；props 只存与缺省不同的属性；缺省回落 def.properties 首值）
## interface: def_id/props · def() / get_prop() / with() / is_air()
## 依赖: Mc.blocks（McBlocks.get_def 供 def）
## 可测性: 零 Node·零 SceneTree；GUT 经注册表间接验证
class_name McBlockState
extends RefCounted

var def_id: StringName = &""
var props: Dictionary = {}


func def() -> McBlockDef:
	return Mc.blocks.get_def(def_id)


func get_prop(prop_name: StringName) -> Variant:
	if props.has(prop_name):
		return props[prop_name]
	var d := def()
	if d.properties.has(prop_name):
		var vals: Array = d.properties[prop_name]
		if vals.size() > 0:
			return vals[0]
	return null


func with(p: Dictionary) -> McBlockState:
	var s := McBlockState.new()
	s.def_id = def_id
	s.props = props.duplicate()
	for k in p:
		s.props[k] = p[k]
	return s


func is_air() -> bool:
	return def_id == &""
