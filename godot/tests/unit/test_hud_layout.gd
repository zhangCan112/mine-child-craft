## test_hud_layout.gd — test
## 职责：W4-01 验收 2 GUT —— gui_scale s 向量 10 组（plan §1.5）+ canvas_size + c = 426×240 各矩形
## interface: test_*（GUT）
## 依赖: mc_engine/internal/hud_layout.gd（纯静态，零 SceneTree）
## 可测性: headless GUT（godot-headless.test.js 包装）
## 禁止事项: 不改判定值（照票验收抄）；不 load 世界
extends GutTest

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")

# 计划 §1.5 十组：[W, H, forced, 期望 s]
const _VECTORS: Array = [
	[1280, 720, 0, 3],
	[1920, 1080, 0, 4],
	[2560, 1440, 0, 6],
	[2048, 1536, 0, 6],
	[3840, 2160, 0, 9],
	[1366, 768, 0, 3],
	[800, 600, 0, 2],
	[640, 480, 0, 2],
	[1280, 720, 4, 3],
	[1920, 1080, 2, 2],
]


func test_gui_scale_vectors() -> void:
	for v: Array in _VECTORS:
		var got := _Layout.gui_scale(Vector2i(int(v[0]), int(v[1])), int(v[2]))
		assert_eq(got, int(v[3]), "gui_scale(%d×%d, forced=%d)" % [v[0], v[1], v[2]])


func test_canvas_size() -> void:
	assert_eq(_Layout.canvas_size(Vector2i(2560, 1440), 6), Vector2i(426, 240), "canvas_size 2560×1440 s=6")


func test_rects_at_426x240() -> void:
	var c := Vector2(426, 240)
	assert_eq(_Layout.hotbar_rect(c), Rect2(122, 218, 182, 22), "hotbar_rect")
	assert_eq(_Layout.selection_rect(c, 0), Rect2(120, 217, 24, 23), "selection_rect(c, 0)")
	assert_eq(_Layout.heart_rect(c, 0), Rect2(122, 201, 9, 9), "heart_rect(c, 0)")
	assert_eq(_Layout.food_rect(c, 0), Rect2(295, 201, 9, 9), "food_rect(c, 0)")
	assert_eq(_Layout.xp_rect(c), Rect2(122, 208, 182, 5), "xp_rect")
	assert_eq(_Layout.crosshair_rect(c), Rect2(206, 113, 15, 15), "crosshair_rect")
	# 补充几何：槽 / 图标 / 气泡 / 等级 / 物品名 / 面板
	assert_eq(_Layout.slot_rect(c, 0), Rect2(123, 219, 20, 20), "slot_rect(c, 0)")
	assert_eq(_Layout.icon_rect(c, 0), Rect2(125, 221, 16, 16), "icon_rect(c, 0)")
	assert_eq(_Layout.air_rect(c, 0), Rect2(295, 191, 9, 9), "air_rect(c, 0)")
	assert_eq(_Layout.xp_label_pos(c), Rect2(122, 199, 182, 9), "xp_label_pos")
	assert_eq(_Layout.item_name_rect(c), Rect2(122, 207, 182, 9), "item_name_rect")
	assert_eq(_Layout.panel_rect(c, Vector2(176, 166)), Rect2(125, 37, 176, 166), "panel_rect")
