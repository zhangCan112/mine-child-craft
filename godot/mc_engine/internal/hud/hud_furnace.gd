## hud_furnace.gd — internal
## 职责：熔炉基场景脚本（screen_id = furnace）——bind(容器 McInventory) 建三槽桥（Input 0 / Fuel 1 / Output 2）、
## unbind 断桥（票 W3-03 契约 8；火焰 / 箭头 / 烧炼归 W5–6）
## interface: screen_id · bind(model: McInventory | null) · unbind()（无 class_name）
## 依赖: inv_bridge、McInventory / McStack
## 可测性: headless GUT tests/unit/test_container.gd 用例 ④
## 禁止事项: 不做烧炼逻辑 / 常驻组件；不改 hud_screen.gd 的玩家屏路径
extends Control

const _Bridge := preload("res://mc_engine/internal/hud/inv_bridge.gd")

var screen_id: StringName = &"furnace"
var _container: McInventory = null
var _bridges: Array = []


func bind(model) -> void:
	_container = null
	if model is McInventory:
		_container = model
		_bridge($"Input", 0)
		_bridge($"Fuel", 1)
		_bridge($"Output", 2)


func unbind() -> void:
	for b: Inventory in _bridges:
		b.unbind()
	_bridges.clear()


# 建单槽桥（一维 Inventory，width = 1）+ pull 初帧镜像
func _bridge(view: Control, offset: int) -> void:
	var bridge := _Bridge.new()
	bridge.setup(_container, offset, 1)
	view.inventory = bridge
	_bridges.append(bridge)
	bridge.pull_now()
