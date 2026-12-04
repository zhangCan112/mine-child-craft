## hud_hotbar.gd — internal
## 职责：常驻组件 `hotbar`——底图 182×22 底贴屏底 + 9 槽（图标 = McItemDef.icon、右下计数 > 1 才显示）
##   + 选中框 24×23 随 selected_slot；订 player.inventory.changed 与 stats_changed，零轮询
## interface: bind(player) · tex_panel / tex_selection（@export，皮肤覆盖点）（无 class_name）
## 依赖: internal/hud_layout、Mc（items）、McPlayer / McInventory、皮肤场景 CountProto 标签样式
## 可测性: headless GUT tests/unit/test_hud_components.gd（① 9 槽 / 图标 / 计数 / 选中跟随）
## 禁止事项: 无 _process / _physics_process；不写贴图路径 / 原版 id（贴图在皮肤场景）
extends Control

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")

# 皮肤覆盖点：null = 透明（mc_bare 无贴图仍有几何）
@export var tex_panel: Texture2D = null
@export var tex_selection: Texture2D = null

var _player = null
var _panel: TextureRect = null
var _sel: TextureRect = null
var _icons: Array[TextureRect] = []
var _counts: Array[Label] = []


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel = TextureRect.new()
	_panel.texture = tex_panel
	add_child(_panel)
	_sel = TextureRect.new()
	_sel.texture = tex_selection
	add_child(_sel)
	var proto: Label = get_node("CountProto")
	for i in range(9):  # t3:allow 快捷栏 9 槽（规格 §6.1 结构常量）
		var icon := TextureRect.new()
		add_child(icon)
		_icons.append(icon)
		var count: Label = proto.duplicate()
		add_child(count)
		_counts.append(count)
	get_viewport().size_changed.connect(_layout)
	_layout()


func bind(player) -> void:
	_player = player
	if player == null:
		return
	player.inventory.changed.connect(_refresh)
	player.stats_changed.connect(_refresh)
	_refresh()


func _layout() -> void:
	var c := get_viewport().get_visible_rect().size
	var hb := _Layout.hotbar_rect(c)
	_panel.position = hb.position
	_panel.size = hb.size
	var slot := 0
	if _player != null:
		slot = _player.selected_slot
	var sr := _Layout.selection_rect(c, slot)
	_sel.position = sr.position
	_sel.size = sr.size
	for i in range(_icons.size()):
		var ic := _Layout.icon_rect(c, i)
		_icons[i].position = ic.position
		_icons[i].size = ic.size
		_counts[i].position = ic.position
		_counts[i].size = ic.size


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
