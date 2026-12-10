extends CanvasLayer

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")

var viewport: SubViewport = null

var _container: SubViewportContainer = null

func _ready() -> void:
	layer = 10
	_container = SubViewportContainer.new()
	_container.name = "ViewportContainer"
	_container.stretch = false
	_container.set_anchors_preset(Control.PRESET_FULL_RECT)
	_container.mouse_filter = Control.MOUSE_FILTER_PASS
	add_child(_container)
	viewport = SubViewport.new()
	viewport.name = "HudViewport"
	viewport.transparent_bg = true
	viewport.canvas_item_default_texture_filter = Viewport.DEFAULT_CANVAS_ITEM_TEXTURE_FILTER_NEAREST
	_container.add_child(viewport)
	var overlay: Control = (load("res://mc_engine/internal/hud/water_overlay.tscn")
			as PackedScene).instantiate()
	overlay.name = "WaterOverlay"
	overlay.visible = false
	viewport.add_child(overlay)
	var grabbed: Node = load("res://addons/wyvernbox_prefabs/grabbed_item_stack_view.tscn").instantiate()
	_container.add_child(grabbed)
	_layout()
	get_viewport().size_changed.connect(_layout)
	_Settings.shared().changed.connect(_layout)

func _layout() -> void:
	if viewport == null or _container == null or get_viewport() == null:
		return
	var win := DisplayServer.window_get_size()
	if win.x <= 0 or win.y <= 0 or DisplayServer.get_name() == "headless":
		win = Vector2i(
			int(ProjectSettings.get_setting("display/window/size/viewport_width")),
			int(ProjectSettings.get_setting("display/window/size/viewport_height")))
	var r := maxi(1, int(round(get_viewport().get_final_transform().get_scale().x)))
	var s := _Layout.gui_scale(win, _Settings.gui_scale())
	_write_parent_s(s)
	_container.stretch = false
	viewport.size = Vector2(_Layout.canvas_size(win, s))
	var k := float(s) / float(r)
	_container.scale = Vector2(k, k)

func _write_parent_s(s: int) -> void:
	var p := get_parent()
	if p != null and "_s" in p:
		p._s = s
