extends GutTest

func test_passes() -> void:
	assert_true(Engine.get_version_info().hex >= 0x040702,
		"Godot 版本 hex=%s 应 >= 4.7.2" % Engine.get_version_info().hex)
	assert_true(true, "GUT 在 4.7.2 跑通")
