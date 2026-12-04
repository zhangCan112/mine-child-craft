## hud_layout.gd — internal
## 职责：Java 桌面 HUD 几何常量唯一真源（规格 §6.1）+ GUI scale / 画布尺寸纯函数
## interface: 常量 GUI_MIN / SCALE_MANUAL_MAX / SLOT_PITCH / ICON_OFFSET · static gui_scale / canvas_size / hotbar_rect / selection_rect / slot_rect / icon_rect / heart_rect / food_rect / air_rect / xp_rect / xp_label_pos / item_name_rect / crosshair_rect / panel_rect（无 class_name）
## 依赖: 无（纯函数）
## 可测性: headless GUT tests/unit/test_hud_layout.gd（s 向量 10 组 + c=426×240 矩形）
## 禁止事项: 只做几何；不读 Mc / 不碰节点；其他 .gd 不得私写 §6.1 尺寸字面量（经本表引用）
## 详情：自动 = 最大整数 k 使 W/k ≥ 320 且 H/k ≥ 240；手选 1–4 不满足回自动（原版 calculateScale）
extends RefCounted

const GUI_MIN := Vector2i(320, 240)  # t3:allow GUI scale 最小画布（规格 §6.2 / 票 W4-01 契约 2）
const SCALE_MANUAL_MAX := 4  # t3:allow GUI scale 手选上限（规格 §6.2 滑块 1–4）
const SLOT_PITCH := 18  # t3:allow 容器槽距 18 px（规格 §6.1 通用几何）
const ICON_OFFSET := 1  # t3:allow 容器图标 16×16 槽内偏移 1,1（规格 §6.1 通用几何）

const _HOTBAR_W := 182  # t3:allow hotbar 底图 182×22（规格 §6.1 实测）
const _HOTBAR_H := 22
const _SEL_W := 24  # t3:allow 选中框 24×23（规格 §6.1 实测）
const _SEL_H := 23
const _SLOT_N := 9  # t3:allow 快捷栏 9 槽（规格 §6.1 结构常量）
const _CELL := 20  # t3:allow 快捷栏槽 20×20（规格 §6.1 实测）
const _ICON := 16  # t3:allow 槽内图标 16×16（规格 §6.1 通用几何）
const _ICON_IN_SLOT := 2  # t3:allow 快捷栏图标在 20×20 槽内偏移 (2,2)（规格 §6.1 几何）
const _PIECE := 9  # t3:allow 心 / 腿 / 气泡 9×9（规格 §6.1 实测）
const _PIECE_PITCH := 8  # t3:allow 心 / 腿行距 8 px（规格 §6.1 通用几何）
const _HEART_Y_UP := 39  # t3:allow 心行 y = 高 − 39（规格 §6.1 实测）
const _AIR_Y_UP := 49  # t3:allow 气泡行在心上一行：y = 高 − 49（规格 §6.1 实测）
const _XP_H := 5  # t3:allow 经验条 182×5，y = 高 − 32（规格 §6.1 实测）
const _XP_Y_UP := 32
const _LINE_H := 9  # t3:allow 文本行高 9 GUI px（规格 §6.1 debug 行高 / 位图字 8+1）
const _CROSS := 15  # t3:allow 准星 15×15（规格 §6.1 实测）
const _NAME_GAP := 2  # t3:allow 物品名栏顶上 2 px（规格 §6.1 实测）


# forced ≤ 0 = 自动；forced 1–4 不满足最小画布 → 回自动
static func gui_scale(window: Vector2i, forced: int) -> int:
	if forced >= 1 and forced <= SCALE_MANUAL_MAX:
		if window.x / forced >= GUI_MIN.x and window.y / forced >= GUI_MIN.y:
			return forced
	var s := 1
	while window.x / (s + 1) >= GUI_MIN.x and window.y / (s + 1) >= GUI_MIN.y:
		s += 1
	return s


# HUD 子视口画布 = floor(W/s) × floor(H/s)（正整数除法即 floor）
static func canvas_size(window: Vector2i, s: int) -> Vector2i:
	if s <= 0:
		return window
	return Vector2i(window.x / s, window.y / s)


# 快捷栏：底边贴屏底、水平居中（x = 宽/2 − 91）
static func hotbar_rect(c: Vector2) -> Rect2:
	return Rect2(c.x / 2.0 - 91.0, c.y - _HOTBAR_H, _HOTBAR_W, _HOTBAR_H)


# 选中框：x = hotbar.x − 2 + 20·slot，y = hotbar.y − 1
static func selection_rect(c: Vector2, slot: int) -> Rect2:
	var hb := hotbar_rect(c)
	return Rect2(hb.position.x - 2.0 + _CELL * slot, hb.position.y - 1.0, _SEL_W, _SEL_H)


# 第 slot 槽内容区 20×20（图标 / 计数锚点）
static func slot_rect(c: Vector2, slot: int) -> Rect2:
	var hb := hotbar_rect(c)
	return Rect2(hb.position.x + 1.0 + _CELL * slot, hb.position.y + 1.0, _CELL, _CELL)


# 第 slot 槽图标 16×16（槽内偏移 2,2）
static func icon_rect(c: Vector2, slot: int) -> Rect2:
	var s := slot_rect(c, slot)
	return Rect2(s.position.x + _ICON_IN_SLOT, s.position.y + _ICON_IN_SLOT, _ICON, _ICON)


# 第 i 颗心（i = 0 最左）：x = 宽/2 − 91 + 8i，y = 高 − 39
static func heart_rect(c: Vector2, i: int) -> Rect2:
	return Rect2(c.x / 2.0 - 91.0 + _PIECE_PITCH * i, c.y - _HEART_Y_UP, _PIECE, _PIECE)


# 第 i 颗腿（i = 0 最右）：x = 宽/2 + 91 − 9 − 8i，y = 高 − 39
static func food_rect(c: Vector2, i: int) -> Rect2:
	return Rect2(c.x / 2.0 + 91.0 - _PIECE - _PIECE_PITCH * i, c.y - _HEART_Y_UP, _PIECE, _PIECE)


# 第 i 个气泡（i = 0 最右，与腿同 x）：y = 高 − 49（心上一行）
static func air_rect(c: Vector2, i: int) -> Rect2:
	var f := food_rect(c, i)
	return Rect2(f.position.x, c.y - _AIR_Y_UP, _PIECE, _PIECE)


# 经验条 182×5，y = 高 − 32（快捷栏与生命行之间）
static func xp_rect(c: Vector2) -> Rect2:
	return Rect2(c.x / 2.0 - 91.0, c.y - _XP_Y_UP, _HOTBAR_W, _XP_H)


# 等级数字：条上方居中（行高 9，底贴条顶）
static func xp_label_pos(c: Vector2) -> Rect2:
	var xp := xp_rect(c)
	return Rect2(xp.position.x, xp.position.y - _LINE_H, _HOTBAR_W, _LINE_H)


# 物品名：水平居中，底 = hotbar.y − 2（栏顶上 2 px）
static func item_name_rect(c: Vector2) -> Rect2:
	var hb := hotbar_rect(c)
	return Rect2(c.x / 2.0 - 91.0, hb.position.y - _NAME_GAP - _LINE_H, _HOTBAR_W, _LINE_H)


# 准星 15×15 居中（奇数宽取整到右下 → 426×240 给 (206,113)）
static func crosshair_rect(c: Vector2) -> Rect2:
	return Rect2(roundf(c.x / 2.0 - _CROSS / 2.0), roundf(c.y / 2.0 - _CROSS / 2.0), _CROSS, _CROSS)


# 面板（inventory / crafting / furnace）居中，size 由屏定（如 176×166）
static func panel_rect(c: Vector2, size: Vector2) -> Rect2:
	return Rect2((c.x - size.x) / 2.0, (c.y - size.y) / 2.0, size.x, size.y)
