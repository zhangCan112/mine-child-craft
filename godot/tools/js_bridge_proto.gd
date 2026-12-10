extends SceneTree

func _initialize() -> void:
	var sections := 180
	var warmup := 10
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--sections="):
			sections = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--warmup="):
			warmup = arg.get_slice("=", 1).to_int()
		else:
			printerr("js_bridge_proto: unknown arg: " + arg)
			quit(2)
			return
	if sections <= 0 or warmup < 0:
		printerr("js_bridge_proto: bad --sections/--warmup")
		quit(2)
		return
	var proto := load("res://app/js_proto.gd")
	var r: Dictionary = proto.run(sections, warmup)
	print(proto.format_json(r))
	if not r.js_ok:
		print("JS_BRIDGE_UNAVAILABLE")
	quit(0)
