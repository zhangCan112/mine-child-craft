## main.gd — app
## 职责：零包启动壳，W0 只打印版本与包清单
## interface: _ready()（打印 boot 行）
## 依赖: autoload Mc（门面，见 mc_engine/public/mc.gd）
## 可测性: 需 autoload/场景，headless --quit 验证 boot 行
extends Node


func _ready() -> void:
	print("McEngine W0 boot ok; packs=", Mc.packs.list(), " api=", Mc.version())
	# W2-07: Web 端 ?bridge=on|off → ProjectSettings（Mc.world 延迟安装桥时读取；W2-06 复用）
	if OS.has_feature("web"):
		var query := str(JavaScriptBridge.eval("window.location.search", true))
		if query.contains("bridge=on") or query.contains("bridge=off"):
			ProjectSettings.set_setting("mc/world/bridge_mode", "on" if query.contains("bridge=on") else "off")
		# W1-02: ?scene=proto → 挂 JS 桥原型页；W2-07: ?scene=bridge → 批量桥验收页
		if query.contains("scene=proto"):
			add_child(load("res://app/js_proto.tscn").instantiate())
		elif query.contains("scene=bridge"):
			add_child(load("res://tools/pages/bridge_check.tscn").instantiate())
		elif query.contains("scene=bench"):
			add_child(load("res://tools/pages/bench_web.tscn").instantiate())  # W2-06 基准页
		elif query.contains("scene=play"):
			add_child(load("res://app/play.tscn").instantiate())  # W4-06 可玩入口
