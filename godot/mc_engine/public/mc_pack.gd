## mc_pack.gd — public
## 职责：内容包入口基类；包脚本继承它，_setup 期的一切注册自动归属本包
## interface: id / dir 属性 · _setup() / _teardown()（空实现，供覆写）
## 依赖: 无（extends RefCounted）；由 McPacks.load 实例化并赋 id / dir
## 可测性: 零 Node·零 SceneTree；经 packs/trial 与 tests/gate/test_t4 验证
class_name McPack
extends RefCounted

var id: StringName = &""
var dir: String = ""


func _setup() -> void:
	pass


func _teardown() -> void:
	pass
