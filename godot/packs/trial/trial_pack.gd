## trial_pack.gd — pack
## 职责：TrialPack 入口（数据包 + use_block 钩子：trial:test_block 右键消费不放置，票 W3-03 契约 10）
## interface: 无公开成员（仅覆写 McPack._setup / _teardown，不写 class_name）
## 依赖: res://mc_engine/public/mc_pack.gd（extends McPack）、Mc（hooks）
## 可测性: 零 SceneTree；经 tests/gate/test_t4_trial_pack 加载验证
## 禁止事项: 不写引擎容器 id / 数值；teardown 须 reset 钩子
extends McPack

var _use_handle: int = -1


func _setup() -> void:
	_use_handle = Mc.hooks.set_hook(&"use_block",
		func(_pos: Vector3i, state: McBlockState, _player: McPlayer, _tool: McStack) -> bool:
			return state != null and state.def_id == &"trial:test_block")


func _teardown() -> void:
	if _use_handle >= 0:
		Mc.hooks.reset(_use_handle)
		_use_handle = -1
