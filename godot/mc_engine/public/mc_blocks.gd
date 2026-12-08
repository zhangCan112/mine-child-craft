## mc_blocks.gd — public
## 职责：方块注册表（Mc.blocks）；仅包 _setup 期可注册，卸载按包整批回滚
## interface: register / get_def / has / state / in_tag / register_tag（engine-api §3.2）
## 依赖: Mc（门面）、McBlockDef / McBlockState、McPacks._loading_id（登记归属 + session 守卫）
## 可测性: 零 SceneTree；GUT 黑盒经 tests/gate/test_t4 验证
class_name McBlocks
extends Node

var _defs: Dictionary = {}
var _owner: Dictionary = {}
var _tags: Dictionary = {}
var _tag_log: Dictionary = {}
var _loading_id: StringName = &""

# 票 W2-01 契约 5：JSON 表可赋值字段全集（visual 为场景引用，JSON 表不携带，缺席不算错）
# 票 R2-04：+cull_self（缺席 = 缺省 true，只有分层方块才写 false，不算错）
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
		# S2：每次返回新占位实例，避免共享可变 Resource 被外部改坏全局
		var d := McBlockDef.new()
		d.id = &"mc:missing"
		return d
	return _defs[id]


func has(id: StringName) -> bool:
	return _defs.has(id)


func state(id: StringName, props: Dictionary = {}) -> McBlockState:
	# R5：唯一状态工厂；未注册 id → 报错回空气，props 按 def 校验 + 去缺省归一化
	if not _defs.has(id):
		push_error("McBlocks.state：未注册 %s，返回空气" % id)
		return McBlockState.new()
	var s := McBlockState.new()
	s.def_id = id
	s.props = _normalize(id, props)
	# 票 W4-05 契约 ④：工厂盖戳 _def——状态值方法不再每次查注册表
	s._def = _defs[id]
	return s


# 票 W4-05 契约 ④：静默查 def（未注册回 null，无 get_def 的 push_error 副作用；
# 与 _normalize 同属注册表内部——值类型经本缝取 def，不自查 Mc.blocks.has）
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
		# S1：append=false 不得抹掉他包的标签归属记录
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


# R5：按 def.properties 校验属性名与取值，去掉等于缺省值（首值）的键
func _normalize(id: StringName, props: Dictionary) -> Dictionary:
	var def: McBlockDef = _defs[id]
	var out: Dictionary = {}
	for k in props:
		if not def.properties.has(k):
			push_error("McBlocks：未知属性 %s（%s），丢弃" % [k, id])
			continue
		var vals: Array = def.properties[k]
		if vals.size() > 0 and not vals.has(props[k]):
			push_error("McBlocks：属性 %s=%s 不在允许表（%s），丢弃" % [k, props[k], id])
			continue
		if vals.size() > 0 and props[k] == vals[0]:
			continue
		out[k] = props[k]
	return out


# 票 W2-01 契约 5：JSON 表逐条构造 McBlockDef（下划线方法，T1 不计成员）；
# 缺字段用类型缺省并 push_warning；StringName 字段接受 String；tags 元素 String → StringName
func _from_dict(d: Dictionary) -> McBlockDef:
	var def := McBlockDef.new()
	for field in _JSON_FIELDS:
		if not d.has(field):
			# visual 等场景引用在 JSON 表缺席属正常；cull_self 缺席 = 缺省 true（R2-04），均不报
			if field != "visual" and field != "cull_self":
				push_warning("McBlocks._from_dict：%s 缺字段 %s，用类型缺省" % [d.get("id", "?"), field])
			continue
		var v: Variant = d[field]
		match field:
			"id", "support", "render_kind", "screen", "sound_group":
				def.set(field, StringName(String(v)))
			"tags":
				var arr: Array[StringName] = []
				for e: Variant in v:
					arr.append(StringName(String(e)))
				def.tags = arr
			_:
				def.set(field, v)
	return def


# S4：session 守卫——McPacks 漏调 _end_pack 时（其 _loading_id 已清而本表未清）拒绝运行期注册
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
