extends Node

func _ready() -> void:
	print("McEngine W0 boot ok; packs=", Mc.packs.list(), " api=", Mc.version())

	if OS.has_feature("web"):
		var query := str(JavaScriptBridge.eval("window.location.search", true))
		if query.contains("bridge=on") or query.contains("bridge=off"):
			ProjectSettings.set_setting("mc/world/bridge_mode", "on" if query.contains("bridge=on") else "off")

		if query.contains("scene=proto"):
			add_child(load("res://app/js_proto.tscn").instantiate())
		elif query.contains("scene=bridge"):
			add_child(load("res://tools/pages/bridge_check.tscn").instantiate())
		elif query.contains("scene=bench"):
			add_child(load("res://tools/pages/bench_web.tscn").instantiate())
		elif query.contains("scene=play"):
			add_child(load("res://app/play.tscn").instantiate())
