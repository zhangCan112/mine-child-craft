## trial_pack.gd — pack
## 职责：TrialPack 入口（纯数据包样板，_setup 留空，注册全走 data glob）
## interface: 无公开成员（仅覆写 McPack._setup / _teardown，不写 class_name）
## 依赖: res://mc_engine/public/mc_pack.gd（extends McPack）
## 可测性: 零 SceneTree；经 tests/gate/test_t4_trial_pack 加载验证
extends McPack


func _setup() -> void:
	pass
