extends GutTest

func test_user_dir_is_sandbox() -> void:
	var root: String = OS.get_environment("MC_USER_SANDBOX")
	assert_ne(root, "", "未注入 MC_USER_SANDBOX——GUT 须经 godot-headless.test.js（npm run test:gut）运行")
	var dir: String = OS.get_user_data_dir().replace("\\", "/")
	assert_true(root != "" and dir.begins_with(root.replace("\\", "/")),
		"用户数据目录不在沙箱内（%s；沙箱根 %s）" % [dir, root])
