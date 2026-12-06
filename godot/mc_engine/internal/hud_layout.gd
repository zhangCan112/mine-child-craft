## hud_layout.gd — internal
## 职责：Java 桌面 HUD 几何常量唯一真源（规格 §6.1）+ GUI scale / 画布尺寸纯函数；票 W10-02 加 Bedrock 触屏几何
##   （规格 §6.2 S-24 固定安全边距 / §6.1 触控最小 48 px：安全区、放大快捷栏、心 / 腿 / 气泡 / 经验行、5 控件矩形）
## interface: 常量 GUI_MIN / SCALE_MANUAL_MAX / SLOT_PITCH / ICON_OFFSET / BEDROCK_SAFE / TOUCH_* · static gui_scale / canvas_size / hotbar_rect / selection_rect / slot_rect / icon_rect / heart_rect / food_rect / air_rect / xp_rect / xp_label_pos / item_name_rect / crosshair_rect / panel_rect / safe_rect / in_safe / touch_button_size / touch_hotbar_rect / touch_selection_rect / touch_slot_rect / touch_icon_rect / touch_heart_rect / touch_food_rect / touch_air_rect / touch_xp_rect / touch_xp_label_pos / touch_item_name_rect / touch_button_rect / touch_action_bar_origin（无 class_name）
## 依赖: 无（纯函数）
## 可测性: headless GUT tests/unit/test_hud_layout.gd（s 向量 10 组 + c=426×240 矩形）+ test_hud_touch_skin.gd（5 控件 ⊆ 安全区）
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

# ===== 票 W10-02：Bedrock 触屏几何（设计常量，非玩法数值；规格 §6.2 S-24 安全边距 / §6.1 触控最小 48 px）=====
const BEDROCK_SAFE := Rect2(24, 24, 272, 168)  # 320×240 参考画布的安全区：上 24 / 下 48 / 左右 24 GUI px
const TOUCH_MARGIN := 24  # 左右 / 上安全边距 24 GUI px（规格 §6.2 S-24）
const TOUCH_BOTTOM := 48  # 下安全边距 48 GUI px（规格 §6.2 S-24）
const TOUCH_SLOT := 32  # 触屏快捷栏槽 32 px（s 缺省档 9×32 = 288 ≤ 画布宽 320，m1-w9-plan §1.4）
const TOUCH_SLOT_MAIN := 28  # t3:allow 触屏屏幕主格 / 快捷栏行槽 28 px（9×28 = 252 ≤ 安全区宽 272，票 W10-03 契约 1）
const TOUCH_BUTTON := 48  # 触控按钮最小 48 GUI px（规格 §6.1 Bedrock 注）
const TOUCH_ICON := 24  # 触屏槽内图标 24×24（16 原图 ×1.5 居中，占位口径）
const TOUCH_SEL := TOUCH_SLOT + 4  # 触屏选中框 36×36（槽外扩 2 px；票 W10-02 契约 7）
const TOUCH_HEART_UP := 13  # 心 / 腿行 y = hotbar.y − 13（票 W10-02 契约 5）
const TOUCH_AIR_UP := 10  # 气泡行在心行上 10 px（票 W10-02 契约 7）
const TOUCH_XP_UP := 6  # 经验条 y = hotbar.y − 6（快捷栏与生命行之间）
const TOUCH_DPAD := TOUCH_BUTTON * 2  # D-pad 96×96 = 2×2 个 48 按钮
const TOUCH_BTN_GAP := 8  # jump / sneak 两行间距 8 px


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


# ===== 票 W10-02：Bedrock 触屏几何（画布 c = HUD 子视口尺寸；全部 GUI px）=====

# 安全区：上 / 左右 TOUCH_MARGIN、下 TOUCH_BOTTOM（BEDROCK_SAFE 为 320×240 时的取值）
static func safe_rect(c: Vector2) -> Rect2:
	return Rect2(TOUCH_MARGIN, TOUCH_MARGIN, c.x - TOUCH_MARGIN * 2, c.y - TOUCH_MARGIN - TOUCH_BOTTOM)


# 矩形完全落在安全区内（控件热区断言）
static func in_safe(r: Rect2, c: Vector2) -> bool:
	return safe_rect(c).encloses(r)


# 触控按钮最小边长（McInput 摇杆半径同取此值：拖满一个按钮宽 = 全速）
static func touch_button_size() -> float:
	return float(TOUCH_BUTTON)


# 触屏快捷栏 9×32 居中，槽底边 = 高 − 48 − 选中框外扩（36 选中框底贴安全区；实测选中框下沿 2 px 原落入下边距带）
static func touch_hotbar_rect(c: Vector2) -> Rect2:
	var w := float(TOUCH_SLOT * _SLOT_N)
	var d := float(TOUCH_SEL - TOUCH_SLOT) / 2.0
	return Rect2(roundf((c.x - w) / 2.0), c.y - TOUCH_BOTTOM - TOUCH_SLOT - d, w, TOUCH_SLOT)


# 触屏选中框 36×36：居中盖在第 slot 槽（槽外扩 2）
static func touch_selection_rect(c: Vector2, slot: int) -> Rect2:
	var hb := touch_hotbar_rect(c)
	var d := float(TOUCH_SEL - TOUCH_SLOT) / 2.0
	return Rect2(hb.position.x + TOUCH_SLOT * slot - d, hb.position.y - d, TOUCH_SEL, TOUCH_SEL)


# 触屏第 slot 槽 32×32
static func touch_slot_rect(c: Vector2, slot: int) -> Rect2:
	var hb := touch_hotbar_rect(c)
	return Rect2(hb.position.x + TOUCH_SLOT * slot, hb.position.y, TOUCH_SLOT, TOUCH_SLOT)


# 触屏槽内图标 24×24 居中
static func touch_icon_rect(c: Vector2, slot: int) -> Rect2:
	var s := touch_slot_rect(c, slot)
	var o := float(TOUCH_SLOT - TOUCH_ICON) / 2.0
	return Rect2(s.position.x + o, s.position.y + o, TOUCH_ICON, TOUCH_ICON)


# 触屏第 i 颗心（i = 0 最左）：x = hotbar.x + 8i，y = hotbar.y − 13
static func touch_heart_rect(c: Vector2, i: int) -> Rect2:
	var hb := touch_hotbar_rect(c)
	return Rect2(hb.position.x + _PIECE_PITCH * i, hb.position.y - TOUCH_HEART_UP, _PIECE, _PIECE)


# 触屏第 i 颗腿（i = 0 最右）：右止 hotbar 右边，y 同心行
static func touch_food_rect(c: Vector2, i: int) -> Rect2:
	var hb := touch_hotbar_rect(c)
	return Rect2(hb.end.x - _PIECE - _PIECE_PITCH * i, hb.position.y - TOUCH_HEART_UP, _PIECE, _PIECE)


# 触屏第 i 个气泡（i = 0 最右，与腿同 x）：心行上 10 px
static func touch_air_rect(c: Vector2, i: int) -> Rect2:
	var f := touch_food_rect(c, i)
	return Rect2(f.position.x, f.position.y - TOUCH_AIR_UP, _PIECE, _PIECE)


# 触屏经验条：宽 = 快捷栏宽，y = hotbar.y − 6
static func touch_xp_rect(c: Vector2) -> Rect2:
	var hb := touch_hotbar_rect(c)
	return Rect2(hb.position.x, hb.position.y - TOUCH_XP_UP, hb.size.x, _XP_H)


# 触屏等级数字：条上方居中
static func touch_xp_label_pos(c: Vector2) -> Rect2:
	var xp := touch_xp_rect(c)
	return Rect2(xp.position.x, xp.position.y - _LINE_H, xp.size.x, _LINE_H)


# 触屏物品名：宽 = 快捷栏宽，底 = 心行顶 − 2
static func touch_item_name_rect(c: Vector2) -> Rect2:
	var hb := touch_hotbar_rect(c)
	return Rect2(hb.position.x, hb.position.y - TOUCH_HEART_UP - _NAME_GAP - _LINE_H, hb.size.x, _LINE_H)


# 触屏 5 控件矩形（票 W10-02 契约 5；全部 ⊆ 安全区、320×240 下互不重叠且不压心 / 腿 / 气泡 / 经验行）：
# 右侧 2×2 簇 = 右上 pause、其左 inv、pause 下 jump、jump 左 sneak；dpad 左下 96×96（顶 = 心行上 8 px）。
# 偏差（记票尾）：票面 jump (hotbar.y−48−56) / sneak (hotbar.y−48) / inv (hotbar 右侧外 8) 在 320 宽画布上
# 分别压 pause / 压心腿气泡经验行 / 越出安全区 ⇒ 改右簇；票面 dpad (hotbar.y−48−96) 压心行 ⇒ 上移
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


# 动作栏首钮左上（竖排，钮距 TOUCH_BTN_GAP）：右簇左侧一列（320×240 只容 1 钮不压状态行，多钮记 PO 校正）
static func touch_action_bar_origin(c: Vector2) -> Vector2:
	var jump := touch_button_rect(c, &"jump")
	return jump.position - Vector2(TOUCH_BUTTON + TOUCH_BTN_GAP, 0)
