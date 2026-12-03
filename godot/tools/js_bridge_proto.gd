# ==== js_bridge_proto.gd（tool）====
# 名称：js_bridge_proto
# 职责：W1-02 桌面 headless 入口 —— 调 app/js_proto.gd 的 static run 跑热循环基准，
#       末行打印单行 JSON；JavaScriptBridge 桌面不可用时追加一行 JS_BRIDGE_UNAVAILABLE。
# 边界：只做计时与打印，不下结论；复用 app/js_proto.gd 逻辑，本文件零热循环。
# 依赖：res://app/js_proto.gd（load，非 class_name）。
# 变更：W1-02 新建。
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
