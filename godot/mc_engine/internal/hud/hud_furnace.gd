## hud_furnace.gd — internal
## 职责：熔炉基场景脚本（screen_id = furnace）：bind 建三槽桥 + 订阅 furnace_progress（W5-03）驱动焰 / 箭；
##   unbind 关屏时光标栈回包到玩家背包、满包剩货落地（票 W6-04 端到端暴露：此前取走输出后关屏物品丢失）
## interface: screen_id · _screen_pos（McHUD._open_screen 写入）· bind(model) · unbind()（无 class_name）
## 依赖: inv_bridge、inv_mirror、McInventory / McStack、Mc.events
## 可测性: headless GUT tests/unit/test_container.gd 用例 ④ + 票 W5-03 验收 7 + tests/unit/test_day_one_loop.gd ⑦
## 禁止事项: 不做烧炼逻辑 / 常驻组件；不改 hud_screen.gd 的玩家屏路径
extends Control

const _Bridge := preload("res://mc_engine/internal/hud/inv_bridge.gd")
const _Mirror := preload("res://mc_engine/internal/hud/inv_mirror.gd")
const _EVENT := &"furnace_progress"

@export var tex_flame: Texture2D = null
@export var tex_arrow: Texture2D = null

var screen_id: StringName = &"furnace"
# 命中格 pos（McHUD._open_screen 按「实例有此成员」写入；默认 ZERO）
var _screen_pos: Vector3i = Vector3i.ZERO
var _container: McInventory = null
var _bridges: Array = []
# furnace_progress 订阅 id（unbind 退订）
var _sub_id: int = -1


func _ready() -> void:
	# 无贴图（mc_bare）→ StyleBoxFlat 矩形回落：焰自下而上 / 箭头自左向右按 ratio 拉伸
	if tex_flame == null or tex_arrow == null:
		_fallback()


func _fallback() -> void:
	if tex_flame == null and has_node("Flame"):
		var flame: TextureProgressBar = $Flame
		var fill := Panel.new()
		fill.name = "Fill"
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color.ORANGE
		fill.add_theme_stylebox_override("panel", sb)
		flame.add_child(fill)
		fill.set_anchors_preset(Control.PRESET_FULL_RECT)
		fill.anchor_top = 1.0
		fill.offset_left = 0
		fill.offset_right = 0
		fill.offset_bottom = 0
		fill.offset_top = 0
	if tex_arrow == null and has_node("Arrow"):
		var arrow: TextureProgressBar = $Arrow
		var fill := Panel.new()
		fill.name = "Fill"
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color.SILVER
		fill.add_theme_stylebox_override("panel", sb)
		arrow.add_child(fill)
		fill.set_anchors_preset(Control.PRESET_FULL_RECT)
		fill.anchor_right = 0
		fill.offset_left = 0
		fill.offset_top = 0
		fill.offset_bottom = 0
		fill.offset_right = 0


func bind(model) -> void:
	_container = null
	if model is McInventory:
		_container = model
		_bridge($"Input", 0)
		_bridge($"Fuel", 1)
		_bridge($"Output", 2)
	# 票 W5-03 契约 7：订阅引擎事件（关屏 unbind 退订；节点释放后 Mc.events 对失效
	# handler 只跳过并告警，这里成对 off 保证干净）
	if _sub_id < 0:
		_sub_id = Mc.events.on(_EVENT, _on_furnace_progress)


func unbind() -> void:
	# 票 W6-04 端到端暴露：关屏时光标栈回包（hud_screen.unbind 同口径；此前熔炉屏取走输出后关屏，
	# 光标物品既不回包也不落地 = 丢失）。满包剩货掉在玩家脚下
	var grabbed: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if grabbed != null and GrabbedItemStackView.grabbed_stack != null \
			and Mc.game != null and Mc.game.player != null:
		var st := _Mirror.stack_of(GrabbedItemStackView.grabbed_stack)
		var left: int = Mc.game.player.inventory.add(st)
		grabbed.update_stack(null)
		if left > 0:
			Mc.entities.spawn(&"mc:item", Mc.game.player.global_position, {
				"stack": {"item_id": String(st.item_id), "count": left, "data": st.data.duplicate()},
				"thrown": false,
			})
	for b: Inventory in _bridges:
		b.unbind()
	_bridges.clear()
	if _sub_id >= 0:
		Mc.events.off(_sub_id)
		_sub_id = -1


# pos 相等 → 焰 / 箭头比例；别 pos 不动本屏
func _on_furnace_progress(pos: Vector3i, burn: float, cook: float) -> void:
	if pos != _screen_pos:
		return
	var flame: TextureProgressBar = get_node_or_null("Flame")  # W5 审查 §2：$Flame / $Arrow 无 has_node 守卫
	var arrow: TextureProgressBar = get_node_or_null("Arrow")
	if flame == null or arrow == null:
		return
	flame.ratio = clampf(burn, 0, 1)  # 比例钳位与 Fill 回落同口径
	arrow.ratio = clampf(cook, 0, 1)
	# 无贴图回落：Fill 面板按 ratio 伸缩
	var ffill := flame.get_node_or_null("Fill")
	if ffill != null:
		ffill.anchor_top = 1.0 - clampf(burn, 0, 1)
		ffill.offset_top = 0
		ffill.offset_bottom = 0
	var afill := arrow.get_node_or_null("Fill")
	if afill != null:
		afill.anchor_right = clampf(cook, 0, 1)
		afill.offset_right = 0


# 建单槽桥（一维 Inventory，width = 1）+ pull 初帧镜像
func _bridge(view: Control, offset: int) -> void:
	var bridge := _Bridge.new()
	bridge.setup(_container, offset, 1)
	view.inventory = bridge
	_bridges.append(bridge)
	bridge.pull_now()
