extends GutTest

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")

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
	assert_eq(_Layout.slot_rect(c, 0), Rect2(123, 219, 20, 20), "slot_rect(c, 0)")
	assert_eq(_Layout.icon_rect(c, 0), Rect2(125, 221, 16, 16), "icon_rect(c, 0)")
	assert_eq(_Layout.air_rect(c, 0), Rect2(295, 191, 9, 9), "air_rect(c, 0)")
	assert_eq(_Layout.xp_label_pos(c), Rect2(122, 199, 182, 9), "xp_label_pos")
	assert_eq(_Layout.item_name_rect(c), Rect2(122, 175, 182, 14), "item_name_rect")
	assert_eq(_Layout.panel_rect(c, Vector2(176, 166)), Rect2(125, 37, 176, 166), "panel_rect")
	assert_eq(_Layout.panel_rect(c, Vector2(276, 166)), Rect2(75, 37, 276, 166), "panel_rect 276×166")

func test_item_name_clear_of_status_rows() -> void:
	for v: Array in _VECTORS:
		var c := Vector2(_Layout.canvas_size(Vector2i(int(v[0]), int(v[1])), int(v[3])))
		var tag := "%s s=%d" % [str(c), int(v[3])]
		var name_r := _Layout.item_name_rect(c)
		assert_false(name_r.intersects(_Layout.xp_rect(c)), "%s 物品名不压经验条（%s）" % [tag, str(name_r)])
		assert_false(name_r.intersects(_Layout.xp_label_pos(c)), "%s 物品名不压等级数字" % tag)
		assert_false(name_r.intersects(_Layout.hotbar_rect(c)), "%s 物品名不压快捷栏" % tag)
		for i in range(10):
			assert_false(name_r.intersects(_Layout.armor_rect(c, i)), "%s 物品名不压护甲行 %d" % [tag, i])
			assert_false(name_r.intersects(_Layout.heart_rect(c, i)), "%s 物品名不压生命行 %d" % [tag, i])
			assert_false(name_r.intersects(_Layout.food_rect(c, i)), "%s 物品名不压饥饿行 %d" % [tag, i])
			assert_false(name_r.intersects(_Layout.air_rect(c, i)), "%s 物品名不压氧气行 %d" % [tag, i])
		assert_gt(_Layout.xp_label_pos(c).position.y - name_r.end.y, 0, "%s 等级数字上方留空" % tag)
