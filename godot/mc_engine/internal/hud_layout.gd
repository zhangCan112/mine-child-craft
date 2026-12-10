extends RefCounted

const GUI_MIN := Vector2i(320, 240)
const SCALE_MANUAL_MAX := 4
const SLOT_PITCH := 18
const ICON_OFFSET := 1

const _HOTBAR_W := 182
const _HOTBAR_H := 22
const _SEL_W := 24
const _SEL_H := 23
const _SLOT_N := 9
const _CELL := 20
const _ICON := 16
const _ICON_IN_SLOT := 2
const _PIECE := 9
const _PIECE_PITCH := 8
const _HEART_Y_UP := 39
const _AIR_Y_UP := 49
const _XP_H := 5
const _XP_Y_UP := 32
const _LINE_H := 9
const _CROSS := 15
const _NAME_GAP := 2

const BEDROCK_SAFE := Rect2(24, 24, 272, 168)
const TOUCH_MARGIN := 24
const TOUCH_BOTTOM := 48
const TOUCH_SLOT := 32
const TOUCH_SLOT_MAIN := 28
const TOUCH_BUTTON := 48
const TOUCH_ICON := 24
const TOUCH_SEL := TOUCH_SLOT + 4
const TOUCH_HEART_UP := 13
const TOUCH_AIR_UP := 10
const TOUCH_XP_UP := 6
const TOUCH_DPAD := TOUCH_BUTTON * 2
const TOUCH_BTN_GAP := 8

static func gui_scale(window: Vector2i, forced: int) -> int:
	if forced >= 1 and forced <= SCALE_MANUAL_MAX:
		if window.x / forced >= GUI_MIN.x and window.y / forced >= GUI_MIN.y:
			return forced
	var s := 1
	while window.x / (s + 1) >= GUI_MIN.x and window.y / (s + 1) >= GUI_MIN.y:
		s += 1
	return s

static func canvas_size(window: Vector2i, s: int) -> Vector2i:
	if s <= 0:
		return window
	return Vector2i(window.x / s, window.y / s)

static func hotbar_rect(c: Vector2) -> Rect2:
	return Rect2(c.x / 2.0 - 91.0, c.y - _HOTBAR_H, _HOTBAR_W, _HOTBAR_H)

static func selection_rect(c: Vector2, slot: int) -> Rect2:
	var hb := hotbar_rect(c)
	return Rect2(hb.position.x - 2.0 + _CELL * slot, hb.position.y - 1.0, _SEL_W, _SEL_H)

static func slot_rect(c: Vector2, slot: int) -> Rect2:
	var hb := hotbar_rect(c)
	return Rect2(hb.position.x + 1.0 + _CELL * slot, hb.position.y + 1.0, _CELL, _CELL)

static func icon_rect(c: Vector2, slot: int) -> Rect2:
	var s := slot_rect(c, slot)
	return Rect2(s.position.x + _ICON_IN_SLOT, s.position.y + _ICON_IN_SLOT, _ICON, _ICON)

static func heart_rect(c: Vector2, i: int) -> Rect2:
	return Rect2(c.x / 2.0 - 91.0 + _PIECE_PITCH * i, c.y - _HEART_Y_UP, _PIECE, _PIECE)

static func food_rect(c: Vector2, i: int) -> Rect2:
	return Rect2(c.x / 2.0 + 91.0 - _PIECE - _PIECE_PITCH * i, c.y - _HEART_Y_UP, _PIECE, _PIECE)

static func air_rect(c: Vector2, i: int) -> Rect2:
	var f := food_rect(c, i)
	return Rect2(f.position.x, c.y - _AIR_Y_UP, _PIECE, _PIECE)

static func xp_rect(c: Vector2) -> Rect2:
	return Rect2(c.x / 2.0 - 91.0, c.y - _XP_Y_UP, _HOTBAR_W, _XP_H)

static func xp_label_pos(c: Vector2) -> Rect2:
	var xp := xp_rect(c)
	return Rect2(xp.position.x, xp.position.y - _LINE_H, _HOTBAR_W, _LINE_H)

static func item_name_rect(c: Vector2) -> Rect2:
	var hb := hotbar_rect(c)
	return Rect2(c.x / 2.0 - 91.0, hb.position.y - _NAME_GAP - _LINE_H, _HOTBAR_W, _LINE_H)

static func crosshair_rect(c: Vector2) -> Rect2:
	return Rect2(roundf(c.x / 2.0 - _CROSS / 2.0), roundf(c.y / 2.0 - _CROSS / 2.0), _CROSS, _CROSS)

static func panel_rect(c: Vector2, size: Vector2) -> Rect2:
	return Rect2((c.x - size.x) / 2.0, (c.y - size.y) / 2.0, size.x, size.y)

static func safe_rect(c: Vector2) -> Rect2:
	return Rect2(TOUCH_MARGIN, TOUCH_MARGIN, c.x - TOUCH_MARGIN * 2, c.y - TOUCH_MARGIN - TOUCH_BOTTOM)

static func in_safe(r: Rect2, c: Vector2) -> bool:
	return safe_rect(c).encloses(r)

static func touch_button_size() -> float:
	return float(TOUCH_BUTTON)

static func touch_hotbar_rect(c: Vector2) -> Rect2:
	var w := float(TOUCH_SLOT * _SLOT_N)
	var d := float(TOUCH_SEL - TOUCH_SLOT) / 2.0
	return Rect2(roundf((c.x - w) / 2.0), c.y - TOUCH_BOTTOM - TOUCH_SLOT - d, w, TOUCH_SLOT)

static func touch_selection_rect(c: Vector2, slot: int) -> Rect2:
	var hb := touch_hotbar_rect(c)
	var d := float(TOUCH_SEL - TOUCH_SLOT) / 2.0
	return Rect2(hb.position.x + TOUCH_SLOT * slot - d, hb.position.y - d, TOUCH_SEL, TOUCH_SEL)

static func touch_slot_rect(c: Vector2, slot: int) -> Rect2:
	var hb := touch_hotbar_rect(c)
	return Rect2(hb.position.x + TOUCH_SLOT * slot, hb.position.y, TOUCH_SLOT, TOUCH_SLOT)

static func touch_icon_rect(c: Vector2, slot: int) -> Rect2:
	var s := touch_slot_rect(c, slot)
	var o := float(TOUCH_SLOT - TOUCH_ICON) / 2.0
	return Rect2(s.position.x + o, s.position.y + o, TOUCH_ICON, TOUCH_ICON)

static func touch_heart_rect(c: Vector2, i: int) -> Rect2:
	var hb := touch_hotbar_rect(c)
	return Rect2(hb.position.x + _PIECE_PITCH * i, hb.position.y - TOUCH_HEART_UP, _PIECE, _PIECE)

static func touch_food_rect(c: Vector2, i: int) -> Rect2:
	var hb := touch_hotbar_rect(c)
	return Rect2(hb.end.x - _PIECE - _PIECE_PITCH * i, hb.position.y - TOUCH_HEART_UP, _PIECE, _PIECE)

static func touch_air_rect(c: Vector2, i: int) -> Rect2:
	var f := touch_food_rect(c, i)
	return Rect2(f.position.x, f.position.y - TOUCH_AIR_UP, _PIECE, _PIECE)

static func touch_xp_rect(c: Vector2) -> Rect2:
	var hb := touch_hotbar_rect(c)
	return Rect2(hb.position.x, hb.position.y - TOUCH_XP_UP, hb.size.x, _XP_H)

static func touch_xp_label_pos(c: Vector2) -> Rect2:
	var xp := touch_xp_rect(c)
	return Rect2(xp.position.x, xp.position.y - _LINE_H, xp.size.x, _LINE_H)

static func touch_item_name_rect(c: Vector2) -> Rect2:
	var hb := touch_hotbar_rect(c)
	return Rect2(hb.position.x, hb.position.y - TOUCH_HEART_UP - _NAME_GAP - _LINE_H, hb.size.x, _LINE_H)

static func touch_button_rect(c: Vector2, which: StringName) -> Rect2:
	var hb := touch_hotbar_rect(c)
	var b := float(TOUCH_BUTTON)
	var right := c.x - TOUCH_MARGIN - b
	var col_l := right - b - TOUCH_BTN_GAP
	var row_2 := TOUCH_MARGIN + b + TOUCH_BTN_GAP
	match which:
		&"pause":
			return Rect2(right, TOUCH_MARGIN, b, b)
		&"inv":
			return Rect2(col_l, TOUCH_MARGIN, b, b)
		&"jump":
			return Rect2(right, row_2, b, b)
		&"sneak":
			return Rect2(col_l, row_2, b, b)
		&"dpad":
			var top := hb.position.y - TOUCH_HEART_UP - _PIECE - TOUCH_BTN_GAP - TOUCH_DPAD
			return Rect2(TOUCH_MARGIN, top, TOUCH_DPAD, TOUCH_DPAD)
	return Rect2()

static func touch_action_bar_origin(c: Vector2) -> Vector2:
	var jump := touch_button_rect(c, &"jump")
	return jump.position - Vector2(TOUCH_BUTTON + TOUCH_BTN_GAP, 0)
