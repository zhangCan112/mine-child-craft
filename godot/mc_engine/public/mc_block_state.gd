## mc_block_state.gd — public
## 职责：方块状态值类型（值语义；props 只存与缺省不同的属性；缺省回落 def.properties 首值）
## interface: def_id/props · def() / get_prop() / with() / is_air()
## 依赖: Mc.blocks（McBlocks 供 def / _normalize 归一化——需 autoload，非纯函数）
## 可测性: 零 Node·零 SceneTree·需 Mc 门面；GUT 经注册表间接验证
class_name McBlockState
extends RefCounted

var def_id: StringName = &""
var props: Dictionary = {}


func def() -> McBlockDef:
	# S3：未注册 id 静默回 null，不带 get_def 的 push_error 副作用
	if not Mc.blocks.has(def_id):
		return null
	return Mc.blocks.get_def(def_id)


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
	# R5：复用注册表归一化（校验 + 去缺省），未注册 id 原样复制
	var s := McBlockState.new()
	s.def_id = def_id
	var base := props.duplicate()
	for k in p:
		base[k] = p[k]
	if Mc.blocks.has(def_id):
		s.props = Mc.blocks._normalize(def_id, base)
	else:
		s.props = base
	return s


func is_air() -> bool:
	return def_id == &""
