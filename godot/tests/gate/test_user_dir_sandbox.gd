## test_user_dir_sandbox.gd — test
## 职责: 守门（GUT 侧）——本测试进程的 user:// 必须落在沙箱（godot-headless.test.js 以子进程环境 APPDATA + MC_USER_SANDBOX 指定），防测试写脏 / 删掉玩家的真实设置与存档
## interface: test_user_dir_is_sandbox
## 依赖: GUT、godot-headless.test.js（沙箱环境注入）
## 可测性: headless GUT（godot-headless.test.js 包装）；裸跑 GUT（未注入环境）本套件应红——即提示正在用真实用户目录
## 禁止事项: 不写任何文件；不读 Mc 门面
## 详情: 根因 = 2026-12-08 test_hud_touch_screens 把 skin=mc_bare 存进真实 settings.cfg，游戏把占位皮肤当「用户已选」⇒ 快捷栏 / 血量 / 饥饿全空（票 R2-05）
extends GutTest


func test_user_dir_is_sandbox() -> void:
	var root: String = OS.get_environment("MC_USER_SANDBOX")
	assert_ne(root, "", "未注入 MC_USER_SANDBOX——GUT 须经 godot-headless.test.js（npm run test:gut）运行")
	var dir: String = OS.get_user_data_dir().replace("\\", "/")
	assert_true(root != "" and dir.begins_with(root.replace("\\", "/")),
		"用户数据目录不在沙箱内（%s；沙箱根 %s）" % [dir, root])
