## mc_items.gd — public
## 职责：物品注册表（Mc.items）；仅包 _setup 期可注册，卸载按包整批回滚
## interface: register / get_def / has / in_tag / register_tag / stack（engine-api §3.2）
## 依赖: Mc（门面）、McItemDef / McStack、McPacks._loading_id（登记归属 + session 守卫）
## 可测性: 零 SceneTree；GUT 黑盒经 tests/gate/test_t4 验证
class_name McItems
extends Node

var _defs: Dictionary = {}
var _owner: Dictionary = {}
var _tags: Dictionary = {}
var _tag_log: Dictionary = {}
var _loading_id: StringName = &""

# 票 W2-01 契约 5：JSON 表可赋值字段全集（visual 为场景引用，JSON 表不携带，缺席不算错）
const _JSON_FIELDS: Array[String] = [
	"id", "max_stack", "food", "tool", "durability", "visual", "tags", "place_block", "icon",
]


func register(def: McItemDef) -> void:
	if not _session_active():
		push_error("McItems.register 仅限包 _setup 期")
		return
	if def == null or def.id == &"":
		push_error("McItems.register：def 为空或 id 为空，忽略")
		return
	if _defs.has(def.id):
		push_error("McItems.register：重复 id %s，忽略" % def.id)
		return
	_defs[def.id] = def
	_owner[def.id] = _loading_id
	for tag in def.tags:
		register_tag(tag, [def.id] as Array[StringName])


func get_def(id: StringName) -> McItemDef:
	if not _defs.has(id):
		push_error("McItems.get_def：未注册 %s，返回占位" % id)
		# S2：每次返回新占位实例，避免共享可变 Resource 被外部改坏全局
		var d := McItemDef.new()
		d.id = &"mc:missing"
		return d
	return _defs[id]


func has(id: StringName) -> bool:
	return _defs.has(id)


func in_tag(tag: StringName) -> Array[StringName]:
	var out: Array[StringName] = []
	if _tags.has(tag):
		out.assign(_tags[tag])
	return out


func register_tag(tag: StringName, ids: Array[StringName], append := true) -> void:
	if not _session_active():
		push_error("McItems.register_tag 仅限包 _setup 期")
		return
	if _tags.has(tag) and not append:
		# S1：append=false 不得抹掉他包的标签归属记录
		for e in _tag_log[tag]:
			if e[0] != _loading_id:
				push_error("McItems.register_tag：标签 %s 已有他包归属，拒绝 append=false" % tag)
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


func stack(id: StringName, count := 1, data: Dictionary = {}) -> McStack:
	var s := McStack.new()
	s.item_id = id
	s.data = data.duplicate()
	# 结构缺省 = McItemDef 缺省值；静默查询（未注册不报错，配方匹配允许未加载的 id）
	var max_stack: int = McItemDef.new().max_stack
	if _defs.has(id):
		max_stack = (_defs[id] as McItemDef).max_stack
	# 票 W4-05 契约 ④：工厂创建时盖戳 _max_stack——值方法只读盖好的数据（卸包后语义不变）
	s._max_stack = max_stack
	s.count = clampi(count, 0, max_stack)
	return s


# 票 W2-01 契约 5：JSON 表逐条构造 McItemDef（下划线方法，T1 不计成员）；
# 缺字段用类型缺省并 push_warning；Vector2 字段（food）接受 [x, y]；StringName 接受 String
func _from_dict(d: Dictionary) -> McItemDef:
	var def := McItemDef.new()
	for field in _JSON_FIELDS:
		if not d.has(field):
			# visual / icon 场景·贴图引用在 JSON 表缺席属正常，不报
			if field != "visual" and field != "icon":
				push_warning("McItems._from_dict：%s 缺字段 %s，用类型缺省" % [d.get("id", "?"), field])
			continue
		var v: Variant = d[field]
		match field:
			"id", "place_block":
				def.set(field, StringName(String(v)))
			"food":
				# JSON 无 Vector2：[x, y] 数组 → Vector2；null → 保持缺省 ZERO
				if v is Array and (v as Array).size() == 2:
					var a: Array = v
					def.food = Vector2(float(a[0]), float(a[1]))
				elif v == null:
					pass
				else:
					push_warning("McItems._from_dict：%s food 非 [x, y]/null，用类型缺省" % String(d.get("id", "?")))
			"tags":
				var arr: Array[StringName] = []
				for e: Variant in v:
					arr.append(StringName(String(e)))
				def.tags = arr
			"icon":
				# W3-04：String → load(path)（res:// 正斜杠）；缺 / null / 加载失败不报，保持 null
				if v is String and not (v as String).is_empty():
					var tex: Texture2D = load(String(v))
					if tex != null:
						def.icon = tex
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
