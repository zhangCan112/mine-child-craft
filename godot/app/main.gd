## main.gd — app
## 职责：零包启动壳，W0 只打印版本与包清单
## interface: _ready()（打印 boot 行）
## 依赖: autoload Mc（门面，见 mc_engine/public/mc.gd）
## 可测性: 需 autoload/场景，headless --quit 验证 boot 行
extends Node


func _ready() -> void:
	print("McEngine W0 boot ok; packs=", Mc.packs.list(), " api=", Mc.version())
