## hud_root.gd — internal
## 职责：HUD 根树 CanvasLayer(10) → SubViewportContainer → SubViewport（透明底 + NEAREST）+ GUI scale
## interface: viewport（子视口；无 class_name）
## 依赖: addons/wyvernbox_prefabs/grabbed_item_stack_view.tscn（全树唯一 assert）、
##   internal/{hud_layout, settings}、DisplayServer
## 可测性: headless 可建（无渲染不报错）；经 tests/unit/test_hud_components.gd 覆盖
## 禁止事项: 不隐藏 HUD 层；不建第二个 grabbed 实例；根视口不动（3D 全分辨率）
## 详情（票 W4-01 契约 3）：r = 根画布整数缩放、s = HudLayout.gui_scale（自动 = 最大 k 使 ≥320×240，
## 手选 1–4 不满足回自动）；s/r 为整数 → stretch + stretch_shrink，否则 stretch = false + 容器
## scale = s/r、子视口 size = floor(W/s)×floor(H/s)；常驻 GrabbedItemStackView 建一次；
## _layout 随根视口尺寸与设置变更重算
extends CanvasLayer

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")

var viewport: SubViewport = null

var _container: SubViewportContainer = null


func _ready() -> void:
	layer = 10  # t3:allow CanvasLayer 层级（规格 §6 HUD 层序，票 W3-03 契约 5）
	_container = SubViewportContainer.new()
	_container.name = "ViewportContainer"
	_container.stretch = false
	_container.set_anchors_preset(Control.PRESET_FULL_RECT)
	_container.mouse_filter = Control.MOUSE_FILTER_PASS  # 鼠标透传进子视口
	add_child(_container)
	viewport = SubViewport.new()
	viewport.name = "HudViewport"
	viewport.transparent_bg = true
	viewport.canvas_item_default_texture_filter = Viewport.DEFAULT_CANVAS_ITEM_TEXTURE_FILTER_NEAREST
	_container.add_child(viewport)
	# 票 W6-03 契约 5：水下色覆盖建一次置于子 Viewport 第 0 子节点（最底、不挡鼠标；颜色住场景）
	var overlay: Control = (load("res://mc_engine/internal/hud/water_overlay.tscn")
			as PackedScene).instantiate()
	overlay.name = "WaterOverlay"
	overlay.visible = false  # 票 R2-02 缺陷段：场景缺省可见 + 轮询「变化才写」⇒ 陆地上全程蒙一层水色（整屏偏暗），建即隐藏
	viewport.add_child(overlay)
	# 光标栈视图全树唯一（addon assert）：本树只建这一次；DropSurface 由其 _ready 自建。
	# 挂 SubViewportContainer（CanvasItem）而非 SubViewport——addon _on_visibility_changed 只认
	# CanvasItem / CanvasLayer 父亲，挂 Viewport 下 grab 后光标栈被立即清空（实测踩坑）
	var grabbed: Node = load("res://addons/wyvernbox_prefabs/grabbed_item_stack_view.tscn").instantiate()
	_container.add_child(grabbed)
	_layout()
	get_viewport().size_changed.connect(_layout)
	_Settings.shared().changed.connect(_layout)


# GUI scale 重排：窗口物理尺寸 W×H = DisplayServer.window_get_size()（plan §1.5）
func _layout() -> void:
	if viewport == null or _container == null or get_viewport() == null:
		return
	var win := DisplayServer.window_get_size()
	# 偏差记票尾（W4-03）：headless 实测 window_get_size / visible_rect 均为 (1280, 1280)（非项目
	# 视口 1280×720）→ GUI scale 画布失配；headless 一律读项目视口尺寸设置（同 0×0 回退路径）
	if win.x <= 0 or win.y <= 0 or DisplayServer.get_name() == "headless":
		win = Vector2i(
			int(ProjectSettings.get_setting("display/window/size/viewport_width")),
			int(ProjectSettings.get_setting("display/window/size/viewport_height")))
	var r := maxi(1, int(round(get_viewport().get_final_transform().get_scale().x)))
	var s := _Layout.gui_scale(win, _Settings.gui_scale())
	_write_parent_s(s)
	# 偏差记票尾：plan §1.5 原定"s/r 整数优先 stretch + stretch_shrink"，但桌面实测该路径在
	# 非整除窗口（1280/3 = 426.67）下出现相邻画布像素插值（hud-shot 失配诊断）；facts_hud 实测
	# scale 路径（含 2.5 非整）零中间色 → 恒走 stretch = false + 容器 scale + 子视口整画布
	_container.stretch = false
	viewport.size = Vector2(_Layout.canvas_size(win, s))
	var k := float(s) / float(r)
	_container.scale = Vector2(k, k)


# 当前 GUI scale 上报门面（hud_shot 像素断言经 Mc.hud._s 取）
func _write_parent_s(s: int) -> void:
	var p := get_parent()
	if p != null and "_s" in p:
		p._s = s
