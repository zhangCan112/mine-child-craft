## hud_shot.gd — tool
## 职责：桌面截图 + 像素断言（票 W4-01 契约 8，basic 场景）——vanilla 起世界 → 注入玩家状态 →
##   等 10 帧 → 抓根视口图 → 存 godot/test-results/hud/hud_basic.png → 三区域像素断言 →
##   HUD_SHOT_OK / HUD_SHOT_FAIL + quit(0|1)
## interface: 场景入口 tools/hud_shot.tscn；user args --scene=basic|inventory|crafting --out=<png>
##   （票面 -s 直跑不可行：-s 编译期无 autoload，Mc 标识符编译失败——terrain_stats 同款 tscn 备用路径）
## 依赖: Mc 门面、packs/vanilla（java_desktop 皮肤 + gui 贴图）、internal/hud_layout、DisplayServer
## 可测性: 桌面非 headless：godot --path godot --windowed --resolution 1280x720 res://tools/hud_shot.tscn
##   -- --scene=basic；判定 = 退出码 + 脚本内断言 + PNG 留档
## 禁止事项: 不 headless 抓图（facts 实测不可用）；不为过线改判据；调试日志写 $TEMP
extends Node

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _HudRootScene := "res://packs/vanilla/hud/java_desktop"
const _TOL := 2.0  # 逐像素容差 2/255（票 W4-01 契约 8）
const _PASS_RATE := 0.98  # 三区域逐像素通过率下限（票 W4-01 契约 8）
const _CROSS_MIN := 15  # 准星区域须命中的贴图像素下限（十字臂 ≈ 29 px）


func _ready() -> void:
	# 看门狗：卡死 240 s 强退（tools 不受 T5 墙钟禁令）
	get_tree().create_timer(240.0).timeout.connect(func() -> void:
		print("HUD_SHOT_FAIL watchdog timeout")
		get_tree().quit(2))
	var code: int = await _run()
	print("HUD_SHOT_EXIT code=", code)
	get_tree().quit(code)


func _arg(key: String, def_v: String) -> String:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--%s=" % key):
			return a.get_slice("=", 1)
	return def_v


func _fail(reason: String) -> int:
	print("HUD_SHOT_FAIL " + reason)
	return 1


func _run() -> int:
	var scene := _arg("scene", "basic")
	if scene == "basic":
		return await _run_basic()
	if scene == "inventory" or scene == "crafting":
		return await _run_screen(scene)  # W4-02 验收 3
	return _fail("unknown scene " + scene + "（basic / inventory / crafting）")


# W4-02 屏幕截图：vanilla 起世界 → 开对应屏 + 光标持物 + tooltip + 选中格 → 抓图 →
# 像素断言（面板矩形内 ≥ 60% 像素 ≠ 开屏前背景）→ 存 PNG
func _run_screen(scene: String) -> int:
	if not Mc.packs.load("res://packs/vanilla"):
		return _fail("vanilla 载入失败")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 3})
	if not ok:
		return _fail("start_world 未完成")
	var p: McPlayer = Mc.game.player
	if p == null:
		return _fail("玩家未生成")
	p.inventory.add(Mc.items.stack(&"minecraft:stick", 12))
	p.inventory.add(Mc.items.stack(&"minecraft:oak_planks", 64))
	p.inventory.add(Mc.items.stack(&"minecraft:apple", 3))
	p.inventory.add(Mc.items.stack(&"minecraft:cobblestone", 32))
	p.selected_slot = 0
	for i in 6:
		await get_tree().process_frame
	var bg: Image = get_viewport().get_texture().get_image()
	if bg == null or bg.is_empty():
		return _fail("背景抓图为空")
	var s: int = Mc.hud.get("_s")
	var screen: Control = Mc.hud._open_screen(StringName(scene), p)
	if screen == null:
		return _fail("开屏失败 " + scene)
	await get_tree().process_frame
	var grabbed: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	grabbed.grab(ItemStack.new(
		(load("res://mc_engine/internal/hud/item_type_cache.gd") as GDScript).shared()
			.type_for(&"minecraft:stick"), 7, {"mc_data": {}}))
	if "Main" in screen:
		GrabbedItemStackView.select_cell(screen.get_node("Main") as InventoryView,
			Vector2(2, 1))
	await get_tree().process_frame
	if screen.has_method("_show_tooltip"):
		screen._show_tooltip(Mc.items.stack(&"minecraft:oak_planks", 64), Vector2(150, 120))
	for i in 4:
		await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return _fail("root 抓图为空")
	var panel: Control = screen.get_node("Panel")
	var rect := Rect2(panel.global_position, panel.size)
	var total := 0
	var non_bg := 0
	for x in range(int(rect.size.x)):
		for y in range(int(rect.size.y)):
			var px := Vector2i(int(rect.position.x) + x, int(rect.position.y) + y)
			var bc := bg.get_pixel(px.x * s + s / 2, px.y * s + s / 2)
			var ic := img.get_pixel(px.x * s + s / 2, px.y * s + s / 2)
			total += 1
			if absf(ic.r - bc.r) * 255.0 > _TOL or absf(ic.g - bc.g) * 255.0 > _TOL \
					or absf(ic.b - bc.b) * 255.0 > _TOL:
				non_bg += 1
	var rate := 0.0 if total == 0 else float(non_bg) / float(total)
	var out := _arg("out", "res://test-results/hud/hud_%s.png" % scene)
	var path := ProjectSettings.globalize_path(out)
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	var saved := img.save_png(path)
	if saved != OK:
		return _fail("PNG 存档失败 " + path)
	var msg := "panel_rate=%.4f (total=%d non_bg=%d) rect=%s" % [rate, total, non_bg, str(rect)]
	if rate < 0.6:
		return _fail("面板矩形非背景像素 < 60%（%s）" % msg)
	print("HUD_SHOT_OK " + path + " | " + msg)
	return 0


func _run_basic() -> int:
	if not Mc.packs.load("res://packs/vanilla"):
		return _fail("vanilla 载入失败")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 3})
	if not ok:
		return _fail("start_world 未完成")
	var p: McPlayer = Mc.game.player
	if p == null:
		return _fail("玩家未生成")
	p.health = 17
	p.hunger = 15
	p.air = 150
	p.xp_level = 3
	p.xp_points = 4
	p.stats_changed.emit(p)
	p.inventory.add(Mc.items.stack(&"minecraft:oak_planks", 37))
	p.inventory.add(Mc.items.stack(&"minecraft:stick", 12))
	p.inventory.add(Mc.items.stack(&"minecraft:wooden_pickaxe", 1))
	p.inventory.add(Mc.items.stack(&"minecraft:apple", 5))
	p.selected_slot = 0
	for i in range(10):
		await get_tree().process_frame

	# 暂停世界：冻结 3D 底（玩家物理 / 刻），使 HUD 隐藏帧与目标帧的背景逐像素一致
	Mc.game.pause()
	await get_tree().process_frame

	# 背景参考帧：光标栈为空 → 允许短暂隐藏 HUD 层抓一帧（半透明贴图 alpha 混合的真底），
	# 恢复后再抓目标帧（plan §4.10 硬约束口径）
	var hud_root: CanvasLayer = Mc.hud.get("_root")
	hud_root.visible = false
	for i in range(2):
		await get_tree().process_frame
	var bg_img: Image = get_viewport().get_texture().get_image()
	hud_root.visible = true
	for i in range(2):
		await get_tree().process_frame
	if bg_img == null or bg_img.is_empty():
		return _fail("背景抓图为空")

	var img := get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return _fail("root 抓图为空")
	var win := DisplayServer.window_get_size()
	var s: int = Mc.hud.get("_s")
	var c := Vector2(_Layout.canvas_size(win, s))
	# 实际物理缩放（stretch_shrink 路径 = W/canvas.x ≈ 3.0047 非整）→ 按块中心比例采样
	var sx: float = img.get_width() / c.x
	var sy: float = img.get_height() / c.y
	var msgs: Array[String] = []
	# ① 图像尺寸 == 窗口尺寸
	if img.get_size() != Vector2i(win):
		return _fail("图像 %s ≠ 窗口 %s" % [str(img.get_size()), str(win)])
	msgs.append("size=%s s=%d canvas=%s" % [str(img.get_size()), s, str(c)])

	# ② 心（第 0 颗满心）/ 腿（第 0 颗）/ 快捷栏区域逐像素（贴图 alpha 与截图像素混合后比）
	var full_img: Image = _tex_image("res://packs/vanilla/textures/gui/sprites/hud/heart/full.png")
	var food_img: Image = _tex_image("res://packs/vanilla/textures/gui/sprites/hud/food_full.png")
	var hotbar_img: Image = _tex_image("res://packs/vanilla/textures/gui/sprites/hud/hotbar.png")
	if full_img == null or food_img == null or hotbar_img == null:
		return _fail("源贴图读取失败")
	var r_heart := _Layout.heart_rect(c, 0)
	var r_food := _Layout.food_rect(c, 0)
	var r_hotbar := _Layout.hotbar_rect(c)
	var res_heart := _region_rate(img, bg_img, full_img, r_heart, sx, sy, [])
	var res_food := _region_rate(img, bg_img, food_img, r_food, sx, sy, [])
	# 快捷栏区域排除覆盖像素：非空槽图标（含计数）+ 选中框与区域交集
	var holes: Array[Rect2] = []
	for i in range(9):
		if not p.inventory.get_slot(i).is_empty():
			holes.append(_Layout.icon_rect(c, i))
	holes.append(_Layout.selection_rect(c, p.selected_slot))
	var res_hotbar := _region_rate(img, bg_img, hotbar_img, r_hotbar, sx, sy, holes)
	msgs.append("heart=%.4f food=%.4f hotbar=%.4f (holes=%d)" % [
		res_heart[0], res_food[0], res_hotbar[0], res_hotbar[2]])
	var rates_ok: bool = res_heart[0] >= _PASS_RATE and res_food[0] >= _PASS_RATE \
		and res_hotbar[0] >= _PASS_RATE

	# ③ 中心 15×15 有非背景像素（准星）：源贴图 alpha > 0.5 且与截图命中
	var cross_img: Image = _tex_image("res://packs/vanilla/textures/gui/sprites/hud/crosshair.png")
	var r_cross := _Layout.crosshair_rect(c)
	var cross_hit := 0
	if cross_img != null:
		for x in range(int(r_cross.size.x)):
			for y in range(int(r_cross.size.y)):
				var src := cross_img.get_pixel(x, y)
				var px := Vector2i(int(r_cross.position.x) + x, int(r_cross.position.y) + y)
				if src.a > 0.5 and _blend_cmp(src, _sample(img, px.x, px.y, sx, sy),
						_sample(bg_img, px.x, px.y, sx, sy)):
					cross_hit += 1
	msgs.append("cross_hit=%d" % cross_hit)
	var cross_ok := cross_img != null and cross_hit >= _CROSS_MIN

	# 存档 + 日志（$TEMP）
	var out := _arg("out", "res://test-results/hud/hud_basic.png")
	var path := ProjectSettings.globalize_path(out)
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	var saved := img.save_png(path)
	var logf := FileAccess.open(OS.get_environment("TEMP").path_join("hud_shot.log"), FileAccess.WRITE)
	if logf != null:
		logf.store_string("\n".join(msgs))
		logf.close()
	if saved != OK:
		return _fail("PNG 存档失败 " + path)
	if not rates_ok:
		return _fail("像素通过率不足（%s）" % " ".join(msgs))
	if not cross_ok:
		return _fail("准星未检出（%s）" % " ".join(msgs))
	print("HUD_SHOT_OK " + path + " | " + " ".join(msgs))
	return 0


func _tex_image(res_path: String) -> Image:
	var tex: Variant = load(res_path)
	if tex is Texture2D:
		return (tex as Texture2D).get_image()
	return null


# 区域逐像素：截图取块中心样本，源贴图与 HUD 后真底（bg 帧）混合后比（容差 2/255）；
# holes = 排除矩形（icons / 选中框覆盖）；α < 0.99 的半透明像素不计入（子视口透明合成的
# 实际底不可稳定复现——见票尾实测记录）；返回 [通过率, 总像素, 排除数, 半透明数]
func _region_rate(img: Image, bg: Image, src: Image, region: Rect2, sx: float, sy: float,
		holes: Array[Rect2]) -> Array:
	var total := 0
	var passed := 0
	var excluded := 0
	var translucent := 0
	for x in range(int(region.size.x)):
		for y in range(int(region.size.y)):
			var px := Vector2i(int(region.position.x) + x, int(region.position.y) + y)
			var in_hole := false
			for hole in holes:
				if hole.has_point(Vector2(px)):
					in_hole = true
					break
			if in_hole:
				excluded += 1
				continue
			var sp := src.get_pixel(x, y)
			if sp.a < 0.99:
				translucent += 1
				continue
			total += 1
			if _blend_cmp(sp, _sample(img, px.x, px.y, sx, sy), _sample(bg, px.x, px.y, sx, sy)):
				passed += 1
	var rate := 1.0 if total == 0 else float(passed) / float(total)
	return [rate, total, excluded, translucent]


# 块中心采样：canvas 像素 (x, y) → 物理 (int((x+0.5)·sx), int((y+0.5)·sy))
# （nearest 放大 = 原像素值；sx/sy = 实际物理缩放，允许非整）
func _sample(img: Image, x: int, y: int, sx: float, sy: float) -> Color:
	return img.get_pixel(int((x + 0.5) * sx), int((y + 0.5) * sy))


# composite = src·a + b·(1−a)（b = HUD 隐藏帧同物理位置像素 = 真底），逐通道差 ≤ 容差
func _blend_cmp(src: Color, shot: Color, b: Color) -> bool:
	var a := src.a
	var comp := Color(
		src.r * a + b.r * (1.0 - a),
		src.g * a + b.g * (1.0 - a),
		src.b * a + b.b * (1.0 - a),
		1.0)
	return absf(comp.r - shot.r) * 255.0 <= _TOL and absf(comp.g - shot.g) * 255.0 <= _TOL \
		and absf(comp.b - shot.b) * 255.0 <= _TOL
