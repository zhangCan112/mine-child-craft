## hud_furnace.gd — internal
## 职责：熔炉基场景脚本（screen_id = furnace）：bind 建三槽桥 + 订阅 furnace_progress（W5-03）驱动焰 / 箭；
##   unbind 关屏光标栈回包 + 桥全退订（继承 hud_screen.unbind 主体）
## interface: screen_id · _screen_pos（McHUD._open_screen 写入）· bind(model) · unbind() · _player_inv（白盒断言口）
## 依赖: hud_screen（extends，W10-01 D7 抽共用段）、inv_bridge、McInventory / McStack、Mc.events
## 可测性: headless GUT tests/unit/test_furnace.gd（W10-01 验收 1）+ tests/unit/test_day_one_loop.gd ⑥
##   W10-01 D7：容器屏额外桥接玩家背包（Main 9×3 / Hotbar 9×1，复用 hud_screen.bind_player_views）+
##   Shift 目标过滤（燃料 → Fuel、可烧 → Input、否则 → Main / Hotbar；来源 Input / Fuel / Output → 回 Main）
## 禁止事项: 不做烧炼逻辑 / 常驻组件；不改 hud_screen.gd 的玩家屏路径
extends "res://mc_engine/internal/hud/hud_screen.gd"

const _EVENT := &"furnace_progress"

@export var tex_flame: Texture2D = null
@export var tex_arrow: Texture2D = null

# 玩家背包镜像（W10-01 验收 ① 白盒断言口；bind 时接 Mc.game.player.inventory）
var _player_inv: McInventory = null
# 命中格 pos（McHUD._open_screen 按「实例有此成员」写入；默认 ZERO）
var _screen_pos: Vector3i = Vector3i.ZERO
# furnace_progress 订阅 id（unbind 退订）
var _sub_id: int = -1


func _init() -> void:
	screen_id = &"furnace"  # 继承成员缺省 &"" → 熔炉屏覆写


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
	_player = null
	_player_inv = null
	_container = null
	if model is McInventory:
		_container = model
		_bridge_slot($"Input", 0)
		_bridge_slot($"Fuel", 1)
		_bridge_slot($"Output", 2)
		# 票 W10-01 D7：容器屏额外桥接玩家背包区（桌面可经 GUI 放料 / 取料）
		if Mc.game != null and Mc.game.player != null:
			_player = Mc.game.player
			_player_inv = _player.inventory
			bind_player_views($"Main", $"Hotbar", _player_inv, _bridges)
	# 票 W5-03 契约 7：订阅引擎事件（关屏 unbind 退订；节点释放后 Mc.events 对失效
	# handler 只跳过并告警，这里成对 off 保证干净）
	if _sub_id < 0:
		_sub_id = Mc.events.on(_EVENT, _on_furnace_progress)
	# tooltip / 点外丢弃 / Shift 孤儿竞态补清（hud_screen 同段继承复用；Craft / Result 缺席已守卫）
	_connect_grabbed()
	_connect_tooltips()
	_connect_qt_filter()


func unbind() -> void:
	# 光标栈回包 + 桥格回包 + 桥退订 + tooltip 收尾 = hud_screen.unbind 主体（W6-04 D3 口径）
	super.unbind()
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


# ===== Shift 转移目标过滤（票 W10-01 D7 契约 1）=====

func _connect_qt_filter() -> void:
	for view: InventoryView in [$Input, $Fuel, $Output, $Main, $Hotbar]:
		if not view.before_quick_transfer.is_connected(_on_qt_targets):
			view.before_quick_transfer.connect(_on_qt_targets.bind(view))


# targets 数组按引用传（addon emit 后立即消费）→ 原位过滤：
# 来源 Main / Hotbar（玩家背包）→ 燃料（fuel_ticks > 0）→ Fuel；可烧（smelt_result != null）→ Input；
# 否则 → Main / Hotbar。来源 Input / Fuel / Output（容器槽）→ 只回 Main / Hotbar。
# Output 的 interaction_mode = 1（只取）本就不进 targets（addon 需 CAN_PLACE + CAN_QUICK_TRANSFER_HERE）。
func _on_qt_targets(targets: Array[InventoryView], stack: ItemStack, _rect: Rect2,
		src: InventoryView) -> void:
	var fuel: InventoryView = get_node_or_null("Fuel")
	var input: InventoryView = get_node_or_null("Input")
	var allow_fuel := false
	var allow_input := false
	var from_player := src == $"Main" or src == $"Hotbar"
	if from_player:
		var st: McStack = _Mirror.stack_of(stack)
		allow_fuel = Mc.recipes.fuel_ticks(st.item_id) > 0
		allow_input = Mc.recipes.smelt_result(st.item_id) != null
	for i in range(targets.size() - 1, -1, -1):
		var t: InventoryView = targets[i]
		var keep := true
		if t == fuel:
			keep = from_player and allow_fuel
		elif t == input:
			keep = from_player and allow_input
		else:
			# 玩家背包区：容器槽可收时不参与（煤 → Fuel 而非 Hotbar）；容器槽来源恒保留
			keep = not from_player or not (allow_fuel or allow_input)
		if not keep:
			targets.remove_at(i)
	# 容器槽来源：Shift 目标序 Output → Main → Hotbar（addon 按实例序给 Hotbar 在前）
	if not from_player:
		var mi := targets.find($"Main")
		if mi > 0:
			targets.remove_at(mi)
			targets.push_front($"Main")


# 容器单槽桥（Input / Fuel / Output）：槽区 offset 0..2 → InventoryView.inventory（W5-03 原口径；
# 父类 _bridge 签名不同（view, src, offset, size）故另名）
func _bridge_slot(view: Control, offset: int) -> void:
	var bridge := _Bridge.new()
	bridge.setup(_container, offset, 1)
	view.inventory = bridge
	_bridges.append(bridge)
	bridge.pull_now()
