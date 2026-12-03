## mc_blocks.gd — public
## 职责：方块注册表（Mc.blocks）；仅包 _setup 期可注册，卸载按包整批回滚
## interface: register / get_def / has / state / in_tag / register_tag（engine-api §3.2）
## 依赖: Mc（门面）、McBlockDef / McBlockState、McPacks._loading_id（登记归属）
## 可测性: 零 SceneTree；GUT 黑盒经 tests/gate/test_t4 验证
class_name McBlocks
extends Node

var _defs: Dictionary = {}
var _owner: Dictionary = {}
var _tags: Dictionary = {}
var _tag_log: Dictionary = {}
var _missing: McBlockDef
var _loading_id: StringName = &""


func _init() -> void:
	# 占位 def：get_def 未注册 id 时返回，不崩（engine-api §3.2）
	_missing = McBlockDef.new()
	_missing.id = &"mc:missing"


func register(def: McBlockDef) -> void:
	if _loading_id == &"":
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
		return _missing
	return _defs[id]


func has(id: StringName) -> bool:
	return _defs.has(id)


func state(id: StringName, props: Dictionary = {}) -> McBlockState:
	var s := McBlockState.new()
	s.def_id = id
	s.props = props.duplicate()
	return s


func in_tag(tag: StringName) -> Array[StringName]:
	var out: Array[StringName] = []
	if _tags.has(tag):
		out.assign(_tags[tag])
	return out


func register_tag(tag: StringName, ids: Array[StringName], append := true) -> void:
	if _loading_id == &"":
		push_error("McBlocks.register_tag 仅限包 _setup 期")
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
