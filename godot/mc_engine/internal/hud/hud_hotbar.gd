## hud_hotbar.gd — internal
## 职责：常驻组件 `hotbar`——底图 182×22 底贴屏底 + 9 槽（图标 = McItemDef.icon、右下计数 > 1 才显示）+ 选中框 24×23 随 selected_slot；
##   订 player.inventory.changed 与 stats_changed，零轮询；票 W10-02：touch_layout 真走 Bedrock 几何（槽 32 / 选中框 36 / 底贴安全区）+ 槽 gui_input 点按 = hotbar_N just
## interface: bind(player) · tex_panel / tex_selection / touch_layout（@export，皮肤覆盖点）（无 class_name）
## 依赖: internal/hud_layout、Mc（items / input）、McPlayer / McInventory、皮肤场景 CountProto 标签样式
## 可测性: headless GUT tests/unit/test_hud_components.gd（① 9 槽 / 图标 / 计数 / 选中跟随）+ test_hud_touch_skin.gd（槽 32 px / 热区注册）
## 禁止事项: 无 _process / _physics_process；不写贴图路径 / 原版 id（贴图在皮肤场景）
## 详情（票 W10-03）：槽触控拖出快捷栏（位移 > TOUCH_BUTTON 且终点在栏外）= 整组丢弃（drop just + sprint 一拍，§6.3）
extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")

# 皮肤覆盖点：null = 透明（mc_bare 无贴图仍有几何）
@export var tex_panel: Texture2D = null
@export var tex_selection: Texture2D = null
# Bedrock 触屏几何（票 W10-02 契约 7）：真 = touch_hotbar_rect 系函数 + 图标 24 px 缩放 + 热区注册
@export var touch_layout := false

var _player = null
var _panel: TextureRect = null
var _sel: TextureRect = null
var _icons: Array[TextureRect] = []
var _counts: Array[Label] = []
var _slots: Array[Control] = []
var _drag: Dictionary = {} # W10-03 拖出丢弃态 {i, start, pos}（空 = 无按住）


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel = TextureRect.new()
	_panel.texture = tex_panel
	if touch_layout:
		_panel.expand_mode = TextureRect.EXPAND_IGNORE_SIZE  # 底图拉伸到 288×32（Bedrock 占位，贴图 PO 提供后换）
	_sel = TextureRect.new()
	_sel.texture = tex_selection
	if touch_layout:
		_sel.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	add_child(_panel)
	add_child(_sel)
	var proto: Label = get_node("CountProto")
	for i in range(9):  # t3:allow 快捷栏 9 槽（规格 §6.1 结构常量）
		var icon := TextureRect.new()
		if touch_layout:
			icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		add_child(icon)
		_icons.append(icon)
		var count: Label = proto.duplicate()
		add_child(count)
		_counts.append(count)
		# 槽热区（透明 Control，STOP 吃触摸）：点按 → hotbar_i+1 just（触屏 + 桌面左键同口径，§6.1 Java 行无害）
		var slot := Control.new()
		slot.mouse_filter = Control.MOUSE_FILTER_STOP
		slot.gui_input.connect(_on_slot_input.bind(i))
		add_child(slot)
		_slots.append(slot)
	get_viewport().size_changed.connect(_layout)
	_layout()


func bind(player) -> void:
	_player = player
	if player == null:
		return
	player.inventory.changed.connect(_refresh)
	player.stats_changed.connect(_refresh)
	_refresh()


func _exit_tree() -> void:
	var inp := _inp()
	if inp != null:
		inp._touch_rects.erase(&"hotbar")


# 门面输入服务（内部缝：引擎 internal → McInput 私有触控回调）
func _inp() -> McInput:
	return Mc.input


# 槽点按：原始触摸按下 / 鼠标左键按下（emulate_mouse_from_touch 生成的鼠标事件 device = EMULATION，去重）
func _on_slot_input(i: int, ev: InputEvent) -> void:
	if ev is InputEventScreenTouch and ev.pressed:
		accept_event()
		_drag = {"i": i, "start": ev.position, "pos": ev.position}
		if _inp() != null:
			_inp()._touch_tap(StringName("hotbar_%d" % (i + 1)))
	elif ev is InputEventScreenTouch and not ev.pressed and int(_drag.get("i", -1)) == i:
		_drag["pos"] = ev.position
		_try_drag_drop(i)
		_drag = {}
	elif ev is InputEventScreenDrag and int(_drag.get("i", -1)) == i:
		_drag["pos"] = ev.position
	elif ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT \
			and ev.device != InputEvent.DEVICE_ID_EMULATION:
		if _inp() != null:
			_inp()._touch_tap(StringName("hotbar_%d" % (i + 1)))


# 拖出快捷栏 = 整组丢弃（票 W10-03 契约 3 / spec §6.3）：位移 > TOUCH_BUTTON 且终点出栏
# → drop just + sprint 一拍（W3-02「Ctrl+Q」同按语义；屏幕打开时输入阻断 ⇒ 恒无效，免判栈）
func _try_drag_drop(i: int) -> void:
	var inp := _inp()
	var start: Vector2 = _drag.get("start", Vector2.ZERO)
	var end_pos: Vector2 = _drag.get("pos", Vector2.ZERO)
	var hb := Rect2(_panel.position, _panel.size)
	if inp == null or start.distance_to(end_pos) <= _Layout.TOUCH_BUTTON \
			or hb.has_point(end_pos):
		return
	inp._touch_set(&"sprint", true)
	inp._touch_tap(&"drop")
	get_tree().create_timer(0.5).timeout.connect(_release_sprint)


func _release_sprint() -> void:
	if _inp() != null:
		_inp()._touch_set(&"sprint", false)


func _layout() -> void:
	var c := get_viewport().get_visible_rect().size
	var hb := _Layout.touch_hotbar_rect(c) if touch_layout else _Layout.hotbar_rect(c)
	_panel.position = hb.position
	_panel.size = hb.size
	var slot := 0
	if _player != null:
		slot = _player.selected_slot
	var sr := _Layout.touch_selection_rect(c, slot) if touch_layout else _Layout.selection_rect(c, slot)
	_sel.position = sr.position
	_sel.size = sr.size
	for i in range(_icons.size()):
		var ic := _Layout.touch_icon_rect(c, i) if touch_layout else _Layout.icon_rect(c, i)
		_icons[i].position = ic.position
		_icons[i].size = ic.size
		_counts[i].position = ic.position
		_counts[i].size = ic.size
		var sl := _Layout.touch_slot_rect(c, i) if touch_layout else _Layout.slot_rect(c, i)
		_slots[i].position = sl.position
		_slots[i].size = sl.size
	if touch_layout:
		# 触控模式：整条快捷栏注册为控件热区（画布 GUI px；世界层手势不把点槽当成视角点按）
		_inp()._touch_rects[&"hotbar"] = hb


func _refresh(_p: Variant = null) -> void:
	if _player == null:
		return
	for i in range(_icons.size()):
		var st: McStack = _player.inventory.get_slot(i)
		var icon: TextureRect = _icons[i]
		var count: Label = _counts[i]
		if st.is_empty() or not Mc.items.has(st.item_id):
			icon.texture = null
			count.visible = false
			continue
		var def := Mc.items.get_def(st.item_id)
		icon.texture = def.icon if def != null else null
		count.text = str(st.count)
		count.visible = st.count > 1
	_layout()  # 选中格可能变化（stats_changed 携带 selected_slot 变更）
