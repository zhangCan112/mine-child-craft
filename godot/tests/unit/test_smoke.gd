## test_smoke.gd — test
## 职责：验证 GUT 9.7.1 在 Godot 4.7.2 headless 能跑通
## interface: test_passes()（唯一用例）
## 依赖: GUT（addons/gut）
## 可测性: 零 Node·零 SceneTree·有单测
extends GutTest


func test_passes() -> void:
	# S11: 冒烟有实义——断言引擎版本 ≥ 4.7.2（hex 高位比较）
	assert_true(Engine.get_version_info().hex >= 0x040702,
		"Godot 版本 hex=%s 应 >= 4.7.2" % Engine.get_version_info().hex)
	assert_true(true, "GUT 在 4.7.2 跑通")
