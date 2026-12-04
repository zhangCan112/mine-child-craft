# ==== bench_stream.gd（tool）====
# 名称：bench_stream
# 职责：W2-06 桌面口径基准入口 —— -s SceneTree 下 gen/*.gd 编译期无 autoload 全局（bridge_fixture
#       同教训）→ 本文件不引用 Mc，只重 exec 同目录 bench_stream.tscn（位置参数）并转发退出码。
# 边界：只做进程转发与打印，不做任何基准逻辑；逻辑全在 tools/bench_stream_main.gd。
# 依赖：OS.execute、OS.get_executable_path、ProjectSettings.globalize_path。
# 用法：%GODOT% --headless --path godot -s res://tools/bench_stream.gd -- --radius=6 --seed=1 --walk=60
# 变更：W2-06 新建。
extends SceneTree


func _initialize() -> void:
	var user_args := OS.get_cmdline_user_args()
	var proj := ProjectSettings.globalize_path("res://")
	var args: PackedStringArray = [
		"--headless", "--path", proj, "res://tools/bench_stream.tscn",
	]
	args.append_array(user_args)
	var out: Array = []
	var code := OS.execute(OS.get_executable_path(), args, out, true)
	for line: String in out:
		print(line.trim_suffix("\n"))
	quit(code)
