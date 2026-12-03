## test_smoke.gd — test
## 职责：验证 GUT 9.7.1 在 Godot 4.7.2 headless 能跑通
## interface: test_passes()（唯一用例）
## 依赖: GUT（addons/gut）
## 可测性: 零 Node·零 SceneTree·有单测
extends GutTest


func test_passes() -> void:
	assert_true(true, "GUT 在 4.7.2 跑通")
