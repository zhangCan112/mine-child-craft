## hud_screen.gd — internal
## 职责：库存基场景骨架脚本——bind(model) 建镜像桥 + pull、unbind() 光标栈回包 / 合成临时库存回收 / 断桥（票 W3-01 契约 4）
## interface: screen_id · bind(model: McPlayer | McInventory | null) · unbind()（无 class_name）
## 依赖: inv_mirror / inv_bridge / inv_bridge_grid、Mc（entities / items）、McPlayer / McInventory / McStack
## 可测性: headless GUT tests/unit/test_inv_bridge.gd + 基场景实例化用例
## 禁止事项: 不做开屏 / 屏幕栈 / 输入阻断（W3-03）、合成结果（W3-04）、贴图（W4-01）
extends Control

const _Mirror := preload("res://mc_engine/internal/hud/inv_mirror.gd")
const _Bridge := preload("res://mc_engine/internal/hud/inv_bridge.gd")
const _BridgeGrid := preload("res://mc_engine/internal/hud/inv_bridge_grid.gd")

const HOTBAR_COLS := 9  # t3:allow 9 = 快捷栏 9 列（规格 §6.1 结构常量，票 W3-01 契约 4）
const MAIN_ROWS := 3  # t3:allow 3 = 主格 3 行（已在 global_allow；标注登记用）
const DROP_AHEAD := 0.3  # t3:allow 0.3 = 丢弃物落点在眼前方 0.3 格（W2-05 契约 1 口径，票 W3-01 契约 4）

var screen_id: StringName = &""
var _player = null
var _container: McInventory = null
var _craft: McInventory = null
var _result: McInventory = null
var _bridges: Array = []


# model：McPlayer → 玩家屏（快捷栏 offset 0 / 主格 offset 9）；McInventory → 容器屏（槽区桥接 0..size−1）；
# null → 合成屏。合成 2×2 + 结果格恒接临时 McInventory（InventoryView._ready 无条件 load_state()，
# inventory 为空即 SCRIPT ERROR，实测 4.7.2；偏差记票尾）。建桥后各 pull 一次。
func bind(model) -> void:
	_player = null
	_container = null
	_craft = McInventory.new(4)
	_result = McInventory.new(1)
	_bridge_grid($"Craft", _craft, 0, 2, 2)
	_bridge($"Result", _result, 0, 1)
	if model is McPlayer:
		_player = model
		_bridge_grid($"Hotbar", _player.inventory, 0, HOTBAR_COLS, 1)
		_bridge_grid($"Main", _player.inventory, HOTBAR_COLS, HOTBAR_COLS, MAIN_ROWS)
	elif model is McInventory:
		_container = model
		var rows := ceili(_container.size / float(HOTBAR_COLS))
		_bridge_grid($"Main", _container, 0, HOTBAR_COLS, rows)


# unbind：① 光标栈回包（入背包，剩余掉玩家脚前）② 合成临时库存逐格回包 → 剩余丢弃 ③ 全部桥断开
func unbind() -> void:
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
