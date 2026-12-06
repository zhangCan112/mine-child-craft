## hud_screen.gd — internal
## 职责：库存基场景骨架脚本——bind(model) 建镜像桥 + pull、unbind() 光标栈回包 / 合成临时库存回收 / 断桥（票 W3-01 契约 4）
## interface: screen_id · bind(model: McPlayer | McInventory | null) · unbind()（无 class_name）
## 依赖: inv_mirror / inv_bridge / inv_bridge_grid、Mc（entities / items）、McPlayer / McInventory / McStack
## 可测性: headless GUT tests/unit/test_inv_bridge.gd + 基场景实例化用例
## 禁止事项: 不做开屏 / 屏幕栈 / 输入阻断（W3-03）、合成结果（W3-04）、贴图（W4-01）
## 详情（票 W10-03）：触屏分支——槽长按 ≥ hold_ticks 刻静止 = tooltip（触屏偏移 16,−16）+ 拆半（_grab_stack ceil 半组），
##   位移超 tap_dist 判拖拽（addon 鼠标模拟接管）取消触发；松开收 tooltip
extends Control

const _Mirror := preload("res://mc_engine/internal/hud/inv_mirror.gd")
const _Bridge := preload("res://mc_engine/internal/hud/inv_bridge.gd")
const _BridgeGrid := preload("res://mc_engine/internal/hud/inv_bridge_grid.gd")
const _Crafting := preload("res://mc_engine/internal/hud/hud_crafting.gd") # W3-04 契约 8
const _TooltipScene := preload("res://mc_engine/public/hud/tooltip_base.tscn") # W4-02 契约 3
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd") # W10-03：hold_ticks / tap_dist（引擎内唯一数值读口）

const HOTBAR_COLS := 9  # t3:allow 9 = 快捷栏 9 列（规格 §6.1 结构常量，票 W3-01 契约 4）
const MAIN_ROWS := 3  # t3:allow 3 = 主格 3 行（已在 global_allow；标注登记用）
const DROP_AHEAD := 0.3  # t3:allow 0.3 = 丢弃物落点在眼前方 0.3 格（W2-05 契约 1 口径，票 W3-01 契约 4）

var screen_id: StringName = &""
var _player = null
var _container: McInventory = null
var _craft: McInventory = null
var _result: McInventory = null
var _bridges: Array = []
var _crafting = null # hud_crafting（W3-04 契约 8）
var _tooltip: Control = null # 光标悬停物品名（W4-02 契约 3）
var _qt_pending: Dictionary = {} # {view, stack}：Shift 转移补清来源格（孤儿竞态，见 _on_grab_attempted）
var _touch_hold: Dictionary = {} # W10-03 触屏长按态 {view, gpos, tick, fired}（空 = 无按住）


# model：McPlayer → 玩家屏（快捷栏 offset 0 / 主格 offset 9）；McInventory → 容器屏（槽区桥接 0..size−1）；
# null → 合成屏（玩家取 Mc.game.player 回落，工作台屏 production 入口即 null 模型，§1.3）。合成格
# 尺寸按 screen_id：crafting = 3×3，其余 2×2。合成格 + 结果格恒接临时 McInventory
# （InventoryView._ready 无条件 load_state()，inventory 为空即 SCRIPT ERROR，实测 4.7.2）。
# 建桥后各 pull 一次；bind 末尾建 hud_crafting（W3-04 契约 8）。
func bind(model) -> void:
	_player = null
	_container = null
	var craft_width := 3 if screen_id == &"crafting" else 2
	_craft = McInventory.new(craft_width * craft_width)
	_result = McInventory.new(1)
	_bridge_grid($"Craft", _craft, 0, craft_width, craft_width)
	_bridge($"Result", _result, 0, 1)
	if model is McPlayer:
		_player = model
	elif model == null and Mc.game != null and Mc.game.player != null:
		_player = Mc.game.player
	if _player != null:
		# 玩家背包双视图桥接（W10-01 D7 抽出供熔炉屏共用；行为不变）
		bind_player_views($"Main", $"Hotbar", _player.inventory, _bridges)
	elif model is McInventory:
		_container = model
		var rows := ceili(_container.size / float(HOTBAR_COLS))
		_bridge_grid($"Main", _container, 0, HOTBAR_COLS, rows)
	_crafting = _Crafting.new()
	_crafting.setup(_craft, craft_width, _result,
		_player.inventory if _player != null else null)
	# W4-02：点外丢弃 + 光标悬停 tooltip（两屏共用）
	_connect_grabbed()
	_connect_tooltips()


# unbind：① 合成消耗逻辑断开（W3-04 契约 8，回包前）② 光标栈回包（入背包，剩余掉玩家脚前）
# ③ 合成临时库存逐格回包 → 剩余丢弃 ④ 全部桥断开
func unbind() -> void:
	_hide_tooltip()
	_touch_hold = {}  # W10-03：触屏长按态随手清
	var grabbed: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if grabbed != null and grabbed.input_on_empty.is_connected(_on_drop_outside):
		grabbed.input_on_empty.disconnect(_on_drop_outside)
	if _crafting != null:
		_crafting.unbind()
		_crafting = null
	if _player != null:
		_return_grabbed()
		for src: McInventory in [_craft, _result]:
			if src == null:
				continue
			for i in range(src.size):
				var st := src.get_slot(i)
				if st.is_empty():
					continue
				var remaining: int = _player.inventory.add(st)
				if remaining > 0:
					_drop_at_player(st.with_count(remaining), false)
				src.set_slot(i, McStack.new())
	for b: Inventory in _bridges:
		b.unbind()
	_bridges.clear()


# 光标栈回包：grabbed_stack 非空 → 玩家 inventory.add，剩余 _drop_at_player，再清光标（避 addon assert）
func _return_grabbed() -> void:
	var grabbed: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if grabbed == null or GrabbedItemStackView.grabbed_stack == null:
		return
	var st := _Mirror.stack_of(GrabbedItemStackView.grabbed_stack)
	var remaining: int = _player.inventory.add(st)
	if remaining > 0:
		_drop_at_player(st.with_count(remaining), false)
	grabbed.update_stack(null)


# 掉落：spawn mc:item（eye + look × DROP_AHEAD，stack 字典 + thrown，W2-05 契约 1 口径）
func _drop_at_player(stack: McStack, thrown: bool) -> void:
	if _player == null or stack == null or stack.is_empty():
		return
	var eye: Vector3 = _player.eye_pos()
	var look: Vector3 = -_player.global_basis.z
	look.y = 0
	look = look.normalized() if look.length() > 0 else Vector3(0, 0, -1)
	Mc.entities.spawn(&"mc:item", eye + look * DROP_AHEAD,
		{"stack": {"item_id": stack.item_id, "count": stack.count, "data": stack.data},
		"thrown": thrown})


# ===== 点外丢弃（W4-02 契约 3，plan §1.1-5）=====

# 常驻光标视图接 input_on_empty（幂等：bind 可多次，防重复连接）
func _connect_grabbed() -> void:
	var grabbed: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if grabbed == null or grabbed.input_on_empty.is_connected(_on_drop_outside):
		return
	grabbed.input_on_empty.connect(_on_drop_outside)


# 点面板外：左 = 整组、右 = 1 个 → spawn mc:item（thrown = true）并取消 addon 默认落地点处理
func _on_drop_outside(event: InputEvent, _item: ItemStack) -> void:
	if not (event is InputEventMouseButton) or not event.pressed:
		return
	var grabbed: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	var ist: ItemStack = GrabbedItemStackView.grabbed_stack
	if grabbed == null or ist == null or _player == null:
		return
	grabbed.item_input_cancelled = true  # 拦 addon drop_on_ground（无 GroundItemManager assert）
	var st := _Mirror.stack_of(ist)
	if event.button_index == MOUSE_BUTTON_LEFT:
		_drop_at_player(st, true)
		grabbed.update_stack(null)
	elif event.button_index == MOUSE_BUTTON_RIGHT:
		_drop_at_player(Mc.items.stack(st.item_id, 1, st.data), true)
		grabbed.add_items_to_stack(-1)
		if ist.count <= 0:
			grabbed.update_stack(null)


# ===== tooltip（W4-02 契约 3）=====

func _connect_tooltips() -> void:
	# W10-01 D7：Craft / Result 用 get_node_or_null（熔炉屏继承本段，无该二节点）
	for view_path in ["Craft", "Result", "Main", "Hotbar"]:
		var view: InventoryView = get_node_or_null(view_path)
		if view == null:
			continue
		if not view.item_stack_selected.is_connected(_on_stack_selected):
			view.item_stack_selected.connect(_on_stack_selected)
		if not view.item_stack_deselected.is_connected(_on_stack_deselected):
			view.item_stack_deselected.connect(_on_stack_deselected)
		if not view.before_quick_transfer.is_connected(_on_before_quick_transfer):
			view.before_quick_transfer.connect(_on_before_quick_transfer.bind(view))
		if not view.grab_attempted.is_connected(_on_grab_attempted):
			view.grab_attempted.connect(_on_grab_attempted)
		# W10-03：触屏长按（gui_input = 空格 / 背景，item_stack_gui_input = 格上物品；桌面鼠标事件早退无害）
		if not view.gui_input.is_connected(_on_touch_gui.bind(view)):
			view.gui_input.connect(_on_touch_gui.bind(view))
		if not view.item_stack_gui_input.is_connected(_on_touch_gui.bind(view)):
			view.item_stack_gui_input.connect(_on_touch_gui.bind(view))


func _on_stack_selected(view_node: Control) -> void:
	_show_tooltip(_Mirror.stack_of(view_node.stack),
		view_node.global_position - global_position)


func _on_stack_deselected(_view_node: Control) -> void:
	_hide_tooltip()


# Shift 转移登记（配对 grab_attempted 用；bind(view) 带来源视图）
func _on_before_quick_transfer(_targets: Array[InventoryView], stack: ItemStack,
		_rect: Rect2, view: InventoryView) -> void:
	_qt_pending = {"view": view, "stack": stack}


# 镜像桥孤儿竞态补清：目标桥 push → src.changed → 本视图 pull 重建（格对象换新）→ addon
# remove_item 拿旧对象 no-op → 来源格未清（物品翻倍）。整组转移成功（原栈 count 归 0）且
# 来源格仍是新对象时补 remove（拉镜像回真值）；部分转移由 addon 放回残栈自愈，不碰。
func _on_grab_attempted(stack: ItemStack, success: bool) -> void:
	var pending: Dictionary = _qt_pending
	_qt_pending = {}
	if pending.is_empty() or not success or stack == null:
		return
	var transferred: ItemStack = pending["stack"]
	var view: InventoryView = pending["view"]
	if transferred == null or transferred.count > 0:
		return
	var cur: ItemStack = view.inventory.get_item_at_positionv(
		transferred.position_in_inventory)
	if cur != null and cur != transferred:
		view.inventory.remove_item(cur)


# 指针旁偏移显示物品名（W4-01 接 HudText.item_name 显示名前 = 注册 id 字符串，item_type_cache 口径）
func _show_tooltip(stack: McStack, pos: Vector2) -> void:
	if stack == null or stack.is_empty():
		_hide_tooltip()
		return
	if _tooltip == null or not is_instance_valid(_tooltip):
		_tooltip = _TooltipScene.instantiate()
		add_child(_tooltip)
	# 显示名（W4-01 HudText）：存在即用，缺席回退注册 id 字符串
	var label := _tooltip.get_node("Label") as Label
	if ResourceLoader.exists("res://mc_engine/internal/hud_text.gd"):
		label.text = load("res://mc_engine/internal/hud_text.gd").item_name(stack.item_id)
	else:
		label.text = String(stack.item_id)
	_tooltip.position = pos + Vector2(12, -12)  # t3:allow 12/-12 = tooltip 指针偏移（规格 §6.1，票 W4-02 契约 3）
	_tooltip.visible = true


func _hide_tooltip() -> void:
	if _tooltip != null and is_instance_valid(_tooltip):
		_tooltip.visible = false


# 建格桥：桥挂到视图 + pull 初帧镜像
func _bridge_grid(view: Control, src: McInventory, offset: int, cols: int, rows: int) -> void:
	var bridge := _BridgeGrid.new()
	bridge.setup(src, offset, cols, rows)
	_attach(view, bridge, src, offset, cols)


# 建一维桥（结果格等单槽）
func _bridge(view: Control, src: McInventory, offset: int, size: int) -> void:
	var bridge := _Bridge.new()
	bridge.setup(src, offset, size)
	_attach(view, bridge, src, offset, size)


func _attach(view: Control, bridge: Inventory, _src: McInventory, _offset: int, _cols: int) -> void:
	view.inventory = bridge
	_bridges.append(bridge)
	bridge.pull_now()


# 玩家背包双视图桥接：Hotbar = inventory offset 0（9×1）、Main = offset 9（9×3）。
# 票 W10-01 D7：抽成 static 供熔炉屏（hud_furnace extends 本脚本）与玩家屏共用；
# 只搬 bind 的原两行桥接段，行为不变（W4-02 9 用例零回归）。
static func bind_player_views(main_view: Control, hotbar_view: Control,
		player_inv: McInventory, bridges: Array) -> void:
	var hb := _BridgeGrid.new()
	hb.setup(player_inv, 0, HOTBAR_COLS, 1)
	hotbar_view.inventory = hb
	bridges.append(hb)
	hb.pull_now()
	var mn := _BridgeGrid.new()
	mn.setup(player_inv, HOTBAR_COLS, HOTBAR_COLS, MAIN_ROWS)
	main_view.inventory = mn
	bridges.append(mn)
	mn.pull_now()


# ===== 触屏长按（票 W10-03 契约 3）：按下起静止计时，≥ hold_ticks 刻 → 拆半 + tooltip；拖超 tap_dist 取消 =====

func _process(_delta: float) -> void:
	if _touch_hold.is_empty() or bool(_touch_hold["fired"]):
		return
	var hold := int(_Rule.value(&"hold_ticks"))
	if hold <= 0 or Mc.clock.tick_count - int(_touch_hold["tick"]) < hold:
		return
	_touch_hold["fired"] = true
	var view: InventoryView = _touch_hold["view"]
	if view == null:
		return
	var it: ItemStack = view.inventory.get_item_at_positionv(
		view.global_position_to_cell(_touch_hold["gpos"]))
	if it == null:
		return
	var st := _Mirror.stack_of(it)
	view._grab_stack(it.index_in_inventory, (st.count + 1) / 2)  # 右键语义：拆半 ceil（整数 = (n+1)/2）
	_show_tooltip(st, _touch_hold["gpos"] + Vector2(4, -4))  # 触屏偏移 16,−16（_show_tooltip 内再加 12,−12）


func _on_touch_gui(ev: InputEvent, _stack_view: Variant, view: Control) -> void:
	if not (ev is InputEventScreenTouch or ev is InputEventScreenDrag):
		return
	if ev is InputEventScreenTouch:
		if ev.pressed:
			_touch_hold = {"view": view, "gpos": ev.position,
				"tick": Mc.clock.tick_count, "fired": false}
		else:
			_touch_hold = {}
			_hide_tooltip()  # 松开收 tooltip
	elif not _touch_hold.is_empty() and (ev.position
			- Vector2(_touch_hold["gpos"])).length() > float(_Rule.value(&"tap_dist")):
		_touch_hold["fired"] = true  # 位移超点按半径 = 长按拖拽（addon 鼠标模拟接管），不再拆半 / tooltip
		_hide_tooltip()
