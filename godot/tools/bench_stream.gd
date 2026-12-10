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
