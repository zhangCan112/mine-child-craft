extends Node

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _HudRootScene := "res://packs/vanilla/hud/java_desktop"
const _Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _TOL := 2.0
const _PASS_RATE := 0.98
const _CROSS_MIN := 15

func _ready() -> void:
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
	var skin := _arg("skin", "")
	if skin != "":
		load("res://mc_engine/internal/settings.gd").set_key("skin", skin)
	var scene := _arg("scene", "basic")
	if scene == "basic":
		return await _run_basic()
	if scene == "touch_basic":
		return await _run_touch_basic()
	if scene == "touch_inventory" or scene == "touch_crafting" or scene == "touch_creative":
		return await _run_screen(scene.trim_prefix("touch_"),
			"res://test-results/hud/touch_%s.png" % scene.trim_prefix("touch_"))
	if scene == "touch_furnace":
		return await _run_furnace("res://test-results/hud/touch_furnace.png")
	if scene == "touch_pause" or scene == "touch_settings":
		return await _run_menu(scene.trim_prefix("touch_"),
			"res://test-results/hud/touch_%s.png" % scene.trim_prefix("touch_"), 0.9)
	if scene == "touch_death":
		return await _run_touch_death()
	if scene == "touch_day":
		return await _run_day_night("day")
	if scene == "inventory" or scene == "crafting" or scene == "creative":
		return await _run_screen(scene)
	if scene == "furnace":
		return await _run_furnace()
	if scene == "held":
		return await _run_held()
	if scene == "pause" or scene == "settings":
		return await _run_menu(scene)
	if scene == "f3":
		return await _run_f3()
	if scene == "play":
		return await _run_play()
	if scene == "day" or scene == "night":
		return await _run_day_night(scene)
	if scene == "underwater":
		return await _run_underwater()
	if scene == "hole":
		return await _run_hole()
	if scene == "horizon":
		return await _run_horizon()
	if scene == "zh":
		return await _run_zh()
	return _fail("unknown scene " + scene + "（basic / touch_basic / touch_inventory / touch_crafting / touch_creative / touch_furnace / touch_pause / touch_settings / touch_death / touch_day / inventory / crafting / creative / held / pause / settings / f3 / play / day / night / underwater / zh / hole）")

func _run_screen(scene: String, out_def: String = "") -> int:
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
	p.inventory.add(Mc.items.stack(&"minecraft:iron_pickaxe", 1, {"damage": 1}))
	p.inventory.add(Mc.items.stack(&"minecraft:iron_pickaxe", 1, {"damage": 150}))
	p.inventory.add(Mc.items.stack(&"minecraft:stone_pickaxe", 1, {"damage": 124}))
	p.selected_slot = 0
	if scene == "creative":
		Mc.events.emit(&"mc:set_gamemode", [p, &"creative"])
	for i in 6:
		await get_tree().process_frame
	var s: int = Mc.hud.get("_s")
	var screen: Control = Mc.hud._open_screen(StringName(scene), p)
	if screen == null:
		return _fail("开屏失败 " + scene)
	screen.visible = false
	for i in 3:
		await get_tree().process_frame
	var bg: Image = get_viewport().get_texture().get_image()
	if bg == null or bg.is_empty():
		return _fail("背景抓图为空")
	if _arg("bg", "") != "":
		bg.save_png(ProjectSettings.globalize_path(_arg("bg", "")))
	screen.visible = true
	await get_tree().process_frame
	var grab_hidden := false
	if scene != "creative":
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
		if _arg("skin", "") == "bedrock_touch" and grabbed != null:
			grabbed.visible = false
			grab_hidden = true
	for i in 4:
		await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return _fail("root 抓图为空")
	if grab_hidden:
		var back := GrabbedItemStackView.get_instance()
		if back != null:
			back.visible = true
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
	var out := _arg("out", out_def if out_def != "" else "res://test-results/hud/hud_%s.png" % scene)
	var path := ProjectSettings.globalize_path(out)
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	var saved := img.save_png(path)
	if saved != OK:
		return _fail("PNG 存档失败 " + path)
	var msg := "panel_rate=%.4f (total=%d non_bg=%d) rect=%s" % [rate, total, non_bg, str(rect)]
	if rate < 0.6:
		return _fail("面板矩形非背景像素 < 60%（%s）" % msg)
	if _arg("skin", "") == "bedrock_touch":
		var c := Vector2(_Layout.canvas_size(DisplayServer.window_get_size(), s))
		var sx: float = img.get_width() / c.x
		var sy: float = img.get_height() / c.y
		var band := _safe_band_hud_px(img, bg, c, sx, sy)
		msg += " safe_band_blocks=%d" % band
		if band != 0:
			msg += " " + _band_bbox(img, bg, c, sx, sy)
			return _fail("安全区带内整块像素被改写（%s）" % msg)
	print("HUD_SHOT_OK " + path + " | " + msg)
	return 0

func _run_play() -> int:
	ProjectSettings.set_setting("mc/world/view_radius_chunks", 3)
	Mc.save.delete(1)
	var play: Node = load("res://app/play.tscn").instantiate()
	add_child(play)
	var guard := 0
	while guard < 1800 and Mc.game.player == null:
		guard += 1
		await get_tree().process_frame
	if Mc.game.player == null:
		return _fail("play 玩家未就绪（%d 帧）" % guard)
	var p: McPlayer = Mc.game.player
	p.set("_health", 17)
	p.hunger = 15
	p.stats_changed.emit(p)
	p.inventory.add(Mc.items.stack(&"minecraft:oak_planks", 37))
	p.selected_slot = 0
	for i in range(90 * 3):
		await get_tree().process_frame
	var held: Control = (Mc.hud.get("_residents") as Dictionary).get(&"held_item")
	if held != null and is_instance_valid(held):
		held.visible = false
	Mc.game.pause()
	await get_tree().process_frame
	var hud_root: CanvasLayer = Mc.hud.get("_root")
	hud_root.visible = false
	for i in range(2):
		await get_tree().process_frame
	var bg_img: Image = get_viewport().get_texture().get_image()
	hud_root.visible = true
	for i in range(2):
		await get_tree().process_frame
	if held != null and is_instance_valid(held):
		held.visible = true
	if bg_img == null or bg_img.is_empty():
		return _fail("背景抓图为空")
	var img := get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return _fail("root 抓图为空")
	var win := DisplayServer.window_get_size()
	var s: int = Mc.hud.get("_s")
	var c := Vector2(_Layout.canvas_size(win, s))
	var sx: float = img.get_width() / c.x
	var sy: float = img.get_height() / c.y
	var msgs: Array[String] = []
	if img.get_size() != Vector2i(win):
		return _fail("图像 %s ≠ 窗口 %s" % [str(img.get_size()), str(win)])
	msgs.append("size=%s s=%d canvas=%s guard_frames=%d" % [str(img.get_size()), s, str(c), guard])
	var full_img: Image = _tex_image("res://packs/vanilla/textures/gui/sprites/hud/heart/full.png")
	var food_img: Image = _tex_image("res://packs/vanilla/textures/gui/sprites/hud/food_full.png")
	var hotbar_img: Image = _tex_image("res://packs/vanilla/textures/gui/sprites/hud/hotbar.png")
	if full_img == null or food_img == null or hotbar_img == null:
		return _fail("源贴图读取失败")
	var res_heart := _region_rate(img, bg_img, full_img, _Layout.heart_rect(c, 0), sx, sy, [])
	var res_food := _region_rate(img, bg_img, food_img, _Layout.food_rect(c, 0), sx, sy, [])
	var holes: Array[Rect2] = []
	for i in range(9):
		if not p.inventory.get_slot(i).is_empty():
			holes.append(_Layout.icon_rect(c, i))
	holes.append(_Layout.selection_rect(c, p.selected_slot))
	var res_hotbar := _region_rate(img, bg_img, hotbar_img, _Layout.hotbar_rect(c), sx, sy, holes)
	msgs.append("heart=%.4f food=%.4f hotbar=%.4f (holes=%d)" % [
		res_heart[0], res_food[0], res_hotbar[0], res_hotbar[2]])
	var rates_ok: bool = res_heart[0] >= _PASS_RATE and res_food[0] >= _PASS_RATE \
		and res_hotbar[0] >= _PASS_RATE
	var lum := 0.0
	var lum_n := 0
	for y in range(img.get_height() / 2, img.get_height()):
		for x in range(img.get_width()):
			var cpx := img.get_pixel(x, y)
			lum += (cpx.r + cpx.g + cpx.b) / 3.0
			lum_n += 1
	lum = 0.0 if lum_n == 0 else lum / lum_n
	msgs.append("ground_lum=%.4f" % lum)
	rates_ok = rates_ok and lum > 0.15
	var out := _arg("out", "res://test-results/hud/hud_play.png")
	var path := ProjectSettings.globalize_path(out)
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	var saved := img.save_png(path)
	if saved != OK:
		return _fail("PNG 存档失败 " + path)
	if not rates_ok:
		return _fail("像素通过率不足（%s）" % " ".join(msgs))
	print("HUD_SHOT_OK " + path + " | " + " ".join(msgs))
	return 0

func _run_furnace(out_def: String = "") -> int:
	if not Mc.packs.load("res://packs/vanilla"):
		return _fail("vanilla 载入失败")
	if _arg("skin", "") == "":
		Mc.hud.set_skin(&"java_desktop")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 3})
	if not ok:
		return _fail("start_world 未完成")
	for i in 6:
		await get_tree().process_frame
	var bg: Image = get_viewport().get_texture().get_image()
	if bg == null or bg.is_empty():
		return _fail("背景抓图为空")
	var s: int = Mc.hud.get("_s")
	var screen: Control = Mc.hud._open_screen(&"furnace", null, Vector3i.ZERO)
	if screen == null:
		return _fail("开熔炉屏失败")
	await get_tree().process_frame
	Mc.events.emit(&"furnace_progress", [Vector3i.ZERO, 0.5, 0.25])
	await get_tree().process_frame
	var flame: TextureProgressBar = screen.get_node("Flame")
	var arrow: TextureProgressBar = screen.get_node("Arrow")
	if absf(flame.ratio - 0.5) > 0.001 or absf(arrow.ratio - 0.25) > 0.001:
		return _fail("ratio 未写入（flame=%s arrow=%s）" % [str(flame.ratio), str(arrow.ratio)])
	var p: McPlayer = Mc.game.player
	p.inventory.set_slot(9, Mc.items.stack(&"minecraft:coal", 16))
	p.stats_changed.emit(p)
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if gi != null:
		gi.grab(ItemStack.new(preload("res://mc_engine/internal/hud/item_type_cache.gd").shared()
			.type_for(&"minecraft:coal"), 16, {"mc_data": {}}))
	if screen.has_method("_show_tooltip"):
		screen._show_tooltip(Mc.items.stack(&"minecraft:coal", 16), (screen.get_node("Main") as Control).position + Vector2(24, 12))
	for i in 4:
		await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return _fail("root 抓图为空")
	var rate_f := _rect_rate_w43(img, bg, flame, s)
	var rate_a := _rect_rate_w43(img, bg, arrow, s)
	var path := ProjectSettings.globalize_path(_arg("out", out_def if out_def != ""
		else "res://test-results/hud/hud_furnace.png"))
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	if img.save_png(path) != OK:
		return _fail("PNG 存档失败 " + path)
	var msg := "flame=%.4f arrow=%.4f" % [rate_f, rate_a]
	if rate_f < 0.3 or rate_a < 0.3:
		return _fail("火焰 / 箭头矩形非背景像素 < 30%（%s）" % msg)
	print("HUD_SHOT_OK " + path + " | " + msg)
	return 0

func _run_touch_basic() -> int:
	if _arg("skin", "") != "bedrock_touch":
		return _fail("touch_basic 须配 --skin=bedrock_touch")
	var p := await _boot_w43()
	if p == null:
		return _fail("启动失败（touch_basic）")
	var tc: Control = Mc.hud._residents.get(&"touch_controls")
	if tc == null or not is_instance_valid(tc):
		return _fail("touch_controls 常驻缺失（皮肤非 bedrock_touch？）")
	p.set("_health", 17)
	p.hunger = 15
	p.set("_air", 150)
	p.set("_xp_level", 3)
	p.set("_xp_points", 4)
	p.stats_changed.emit(p)
	var cross: Control = Mc.hud._residents.get(&"crosshair")
	var cross_hidden := cross != null and not cross.visible
	for i in range(90 * 3):
		await get_tree().process_frame
	var held: Control = Mc.hud._residents.get(&"held_item")
	if held != null and is_instance_valid(held):
		held.visible = false
	p.set("_air", 150)
	p.stats_changed.emit(p)
	Mc.game.pause()
	await get_tree().process_frame
	var residents: Array = []
	for id_v: Variant in Mc.hud._residents.keys():
		var rn: Control = Mc.hud._residents[id_v]
		if rn != null and is_instance_valid(rn) and rn.visible:
			residents.append(rn)
			rn.visible = false
	for i in range(2):
		await get_tree().process_frame
	var ground: Image = get_viewport().get_texture().get_image()
	for rn_v: Variant in residents:
		(rn_v as Control).visible = true
	held = Mc.hud._residents.get(&"held_item")
	if held != null and is_instance_valid(held):
		held.visible = false
	for i in range(2):
		await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	Mc.game.resume()
	if ground == null or ground.is_empty() or img == null or img.is_empty():
		return _fail("抓图为空（touch_basic）")
	var win := DisplayServer.window_get_size()
	var s: int = Mc.hud.get("_s")
	var c := Vector2(_Layout.canvas_size(win, s))
	var sx: float = img.get_width() / c.x
	var sy: float = img.get_height() / c.y
	var msgs: Array[String] = ["size=%s s=%d canvas=%s cross_hidden=%s" % [str(img.get_size()), s, str(c), str(cross_hidden)]]
	var ok := cross_hidden
	for which: String in ["Dpad/Up", "Dpad/Down", "Dpad/Left", "Dpad/Right", "Jump", "Sneak", "Inv", "Pause"]:
		var btn: Control = tc.get_node(which)
		var r := Rect2(btn.global_position, btn.size)
		var rate := _rect_rate_px(img, ground, r, sx, sy)
		msgs.append("%s=%.4f@%s" % [which, rate, str(r)])
		if rate < 0.9:
			ok = false
	var hotbar: Control = Mc.hud._residents.get(&"hotbar")
	var hb: Control = hotbar.get("_panel")
	var hb_rate := _rect_rate_px(img, ground, Rect2(hb.global_position, hb.size), sx, sy)
	var heart: Control = Mc.hud._residents.get(&"health")
	var hcell: Control = heart.get("_cells")[1]
	var heart_rate := _rect_rate_px(img, ground, Rect2(hcell.global_position, hcell.size), sx, sy)
	var air: Control = Mc.hud._residents.get(&"air")
	var abubble: Control = air.get("_bubbles")[0]
	var air_rate := _rect_rate_px(img, ground, Rect2(abubble.global_position, abubble.size), sx, sy)
	msgs.append("hotbar=%.4f heart=%.4f air=%.4f" % [hb_rate, heart_rate, air_rate])
	if hb_rate < 0.3 or heart_rate < 0.3 or air_rate < 0.3:
		ok = false
	var band := 0
	var band_total := 0
	for y in range(int(c.y)):
		for x in range(int(c.x)):
			if y < 24 or y >= int(c.y) - 48 or x < 24 or x >= int(c.x) - 24:
				band_total += 1
				if _differs(_sample(img, x, y, sx, sy), _sample(ground, x, y, sx, sy)):
					band += 1
	msgs.append("safe_band_hud_px=%d/%d" % [band, band_total])
	if band != 0:
		ok = false
	var path := ProjectSettings.globalize_path(_arg("out", "res://test-results/hud/touch_basic.png"))
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	if img.save_png(path) != OK:
		return _fail("PNG 存档失败 " + path)
	if not ok:
		return _fail("触屏像素判据不过（%s；失败帧已存 %s）" % [" ".join(msgs), path])
	print("HUD_SHOT_OK " + path + " | " + " ".join(msgs))
	return 0

func _rect_rate_px(img: Image, bg: Image, r: Rect2, sx: float, sy: float) -> float:
	var total := 0
	var non_bg := 0
	for x in range(int(r.size.x)):
		for y in range(int(r.size.y)):
			var px := Vector2i(int(r.position.x) + x, int(r.position.y) + y)
			total += 1
			if _differs(_sample(img, px.x, px.y, sx, sy), _sample(bg, px.x, px.y, sx, sy)):
				non_bg += 1
	return 0.0 if total == 0 else float(non_bg) / float(total)

const _BAND_BLOCK := 12
const _BAND_BLOCK_RATE := 0.6

func _band_changed(shot: Color, base: Color) -> bool:
	return _differs(shot, base) and _differs(shot, base * 0.5)

func _safe_band_hud_px(img: Image, bg: Image, c: Vector2, sx: float, sy: float) -> int:
	var hit := 0
	for by in range(ceili(c.y / _BAND_BLOCK)):
		for bx in range(ceili(c.x / _BAND_BLOCK)):
			var changed := 0
			var total := 0
			for y in range(_BAND_BLOCK):
				for x in range(_BAND_BLOCK):
					var px := Vector2i(bx * _BAND_BLOCK + x, by * _BAND_BLOCK + y)
					if px.y < 24 or px.y >= int(c.y) - 48 or px.x < 24 or px.x >= int(c.x) - 24:
						total += 1
						if _band_changed(_sample(img, px.x, px.y, sx, sy),
								_sample(bg, px.x, px.y, sx, sy)):
							changed += 1
			if total > 0 and float(changed) >= float(total) * _BAND_BLOCK_RATE:
				hit += 1
	return hit

func _band_bbox(img: Image, bg: Image, c: Vector2, sx: float, sy: float) -> String:
	var lo := Vector2i(1 << 30, 1 << 30)
	var hi := Vector2i(-1, -1)
	for y in range(int(c.y)):
		for x in range(int(c.x)):
			if y < 24 or y >= int(c.y) - 48 or x < 24 or x >= int(c.x) - 24:
				if _band_changed(_sample(img, x, y, sx, sy), _sample(bg, x, y, sx, sy)):
					lo = Vector2i(mini(lo.x, x), mini(lo.y, y))
					hi = Vector2i(maxi(hi.x, x), maxi(hi.y, y))
	return "band_bbox=%s..%s" % [str(lo), str(hi)]

func _boot_w43() -> McPlayer:
	if not Mc.packs.load("res://packs/vanilla"):
		return null
	if _arg("skin", "") == "":
		Mc.hud.set_skin(&"java_desktop")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 3})
	if not ok:
		return null
	var p: McPlayer = Mc.game.player
	if p == null:
		return null
	p.inventory.add(Mc.items.stack(&"minecraft:stick", 12))
	p.inventory.add(Mc.items.stack(&"minecraft:oak_planks", 64))
	p.inventory.add(Mc.items.stack(&"minecraft:cobblestone", 32))
	p.selected_slot = 0
	for i in 6:
		await get_tree().process_frame
	return p

func _run_held() -> int:
	var p := await _boot_w43()
	if p == null:
		return _fail("启动失败（held）")
	var held: Control = Mc.hud._residents.get(&"held_item")
	if held == null or not is_instance_valid(held):
		return _fail("held_item 常驻缺失")
	p.selected_slot = 1
	if held.has_method("_refresh"):
		held._refresh()
	Mc.game.pause()
	await get_tree().process_frame
	held.visible = false
	for i in 2:
		await get_tree().process_frame
	var bg: Image = get_viewport().get_texture().get_image()
	held.visible = true
	for i in 2:
		await get_tree().process_frame
	if bg == null or bg.is_empty():
		return _fail("背景抓图为空")
	if held.has_method("swing"):
		held.swing()
	for i in 9:
		await get_tree().physics_frame
	await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return _fail("root 抓图为空")
	Mc.game.resume()
	var win := DisplayServer.window_get_size()
	var s: int = Mc.hud.get("_s")
	var c := Vector2(_Layout.canvas_size(win, s))
	var sx: float = img.get_width() / c.x
	var sy: float = img.get_height() / c.y
	var total := 0
	var non_bg := 0
	for x in range(int(c.x / 2.0), int(c.x)):
		for y in range(int(c.y / 2.0), int(c.y)):
			if _differs(_sample(img, x, y, sx, sy), _sample(bg, x, y, sx, sy)):
				non_bg += 1
			total += 1
	var rate := 0.0 if total == 0 else float(non_bg) / float(total)
	var path := ProjectSettings.globalize_path(_arg("out",
		"res://test-results/hud/hud_held.png"))
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	if img.save_png(path) != OK:
		return _fail("PNG 存档失败 " + path)
	var msg := "held_rate=%.4f (total=%d non_bg=%d)" % [rate, total, non_bg]
	if rate < 0.05:
		return _fail("右下四分之一非背景像素 < 5%（%s）" % msg)
	print("HUD_SHOT_OK " + path + " | " + msg)
	return 0

func _run_menu(scene: String, out_def: String = "", min_rate := 0.6) -> int:
	var p := await _boot_w43()
	if p == null:
		return _fail("启动失败（" + scene + "）")
	var bg: Image = get_viewport().get_texture().get_image()
	if bg == null or bg.is_empty():
		return _fail("背景抓图为空")
	Mc.game.pause()
	var screen: Control = Mc.hud._open_screen(&"pause", null)
	if screen == null:
		return _fail("开 pause 屏失败")
	await get_tree().process_frame
	if scene == "settings" and screen.has_method("_on_open_settings"):
		screen._on_open_settings()
		await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return _fail("root 抓图为空")
	Mc.game.resume()
	var s: int = Mc.hud.get("_s")
	var rate := _rect_rate_w43(img, bg, screen.get_node("PanelPause/BtnBack"), s)
	if scene == "settings":
		rate = _rect_rate_w43(img, bg, screen.get_node("PanelSettings/BtnDone"), s)
	var path := ProjectSettings.globalize_path(_arg("out", out_def if out_def != ""
		else "res://test-results/hud/hud_%s.png" % scene))
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	if img.save_png(path) != OK:
		return _fail("PNG 存档失败 " + path)
	var msg := "btn_rate=%.4f" % rate
	if rate < min_rate:
		return _fail("按钮矩形非背景像素 < %d%%（%s）" % [int(min_rate * 100.0), msg])
	print("HUD_SHOT_OK " + path + " | " + msg)
	return 0

func _run_touch_death() -> int:
	if _arg("skin", "") != "bedrock_touch":
		return _fail("touch_death 须配 --skin=bedrock_touch")
	var p := await _boot_w43()
	if p == null:
		return _fail("启动失败（touch_death）")
	var bg: Image = get_viewport().get_texture().get_image()
	if bg == null or bg.is_empty():
		return _fail("背景抓图为空")
	Mc.game.pause()
	var screen: Control = Mc.hud._open_screen(&"death", p)
	if screen == null:
		return _fail("开 death 屏失败")
	await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return _fail("root 抓图为空")
	Mc.game.resume()
	var s: int = Mc.hud.get("_s")
	var rate := _rect_rate_w43(img, bg, screen.get_node("BtnRespawn"), s)
	var path := ProjectSettings.globalize_path(_arg("out",
		"res://test-results/hud/touch_death.png"))
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	if img.save_png(path) != OK:
		return _fail("PNG 存档失败 " + path)
	var msg := "btn_rate=%.4f" % rate
	if rate < 0.9:
		return _fail("重生钮矩形非背景像素 < 90%（%s）" % msg)
	print("HUD_SHOT_OK " + path + " | " + msg)
	return 0

func _run_f3() -> int:
	var p := await _boot_w43()
	if p == null:
		return _fail("启动失败（f3）")
	var bg: Image = get_viewport().get_texture().get_image()
	var dbg: Control = Mc.hud._residents.get(&"debug")
	if dbg == null or not is_instance_valid(dbg):
		return _fail("debug 常驻缺失")
	dbg.visible = true
	if dbg.has_method("_refresh"):
		dbg._refresh()
	await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return _fail("root 抓图为空")
	dbg.visible = false
	var win := DisplayServer.window_get_size()
	var s: int = Mc.hud.get("_s")
	var c := Vector2(_Layout.canvas_size(win, s))
	var sx: float = img.get_width() / c.x
	var sy: float = img.get_height() / c.y
	var total := 0
	var non_bg := 0
	for x in range(int(c.x / 2.0)):
		for y in range(int(c.y / 2.0)):
			if _differs(_sample(img, x, y, sx, sy), _sample(bg, x, y, sx, sy)):
				non_bg += 1
			total += 1
	var rate := 0.0 if total == 0 else float(non_bg) / float(total)
	var path := ProjectSettings.globalize_path(_arg("out",
		"res://test-results/hud/hud_f3.png"))
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	if img.save_png(path) != OK:
		return _fail("PNG 存档失败 " + path)
	var msg := "f3_rate=%.4f (total=%d non_bg=%d)" % [rate, total, non_bg]
	if rate < 0.01:
		return _fail("左上区域文本像素 < 1%（%s）" % msg)
	print("HUD_SHOT_OK " + path + " | " + msg)
	return 0

func _differs(a: Color, b: Color) -> bool:
	return absf(a.r - b.r) * 255.0 > _TOL or absf(a.g - b.g) * 255.0 > _TOL \
		or absf(a.b - b.b) * 255.0 > _TOL

func _rect_rate_w43(img: Image, bg: Image, node: Control, s: int) -> float:
	var rect := Rect2(node.global_position, node.size)
	var total := 0
	var non_bg := 0
	for x in range(int(rect.size.x)):
		for y in range(int(rect.size.y)):
			var px := Vector2i(int(rect.position.x) + x, int(rect.position.y) + y)
			if _differs(img.get_pixel(px.x * s + s / 2, px.y * s + s / 2),
					bg.get_pixel(px.x * s + s / 2, px.y * s + s / 2)):
				non_bg += 1
			total += 1
	return 0.0 if total == 0 else float(non_bg) / float(total)

func _run_basic() -> int:
	if not Mc.packs.load("res://packs/vanilla"):
		return _fail("vanilla 载入失败")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 3})
	if not ok:
		return _fail("start_world 未完成")
	var p: McPlayer = Mc.game.player
	if p == null:
		return _fail("玩家未生成")
	p.set("_health", 17)
	p.hunger = 15
	p.set("_air", 150)
	p.set("_xp_level", 3)
	p.set("_xp_points", 4)
	p.stats_changed.emit(p)
	p.inventory.add(Mc.items.stack(&"minecraft:oak_planks", 37))
	p.inventory.add(Mc.items.stack(&"minecraft:stick", 12))
	p.inventory.add(Mc.items.stack(&"minecraft:wooden_pickaxe", 1))
	p.inventory.add(Mc.items.stack(&"minecraft:apple", 5))
	p.selected_slot = 0
	for i in range(10):
		await get_tree().process_frame
	Mc.game.pause()
	await get_tree().process_frame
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
	var sx: float = img.get_width() / c.x
	var sy: float = img.get_height() / c.y
	var msgs: Array[String] = []
	if img.get_size() != Vector2i(win):
		return _fail("图像 %s ≠ 窗口 %s" % [str(img.get_size()), str(win)])
	msgs.append("size=%s s=%d canvas=%s" % [str(img.get_size()), s, str(c)])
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

func _run_underwater() -> int:
	var p := await _boot_w43()
	if p == null:
		return _fail("启动失败（underwater）")
	Mc.world._env.environment = Mc.world._env_under
	var overlay: Control = Mc.hud._water_overlay
	if overlay == null or not is_instance_valid(overlay):
		return _fail("water_overlay 缺失")
	overlay.visible = true
	for i in range(6):
		await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return _fail("root 抓图为空")
	var blue := 0
	var total := 0
	for y in range(img.get_height()):
		for x in range(img.get_width()):
			var c := img.get_pixel(x, y)
			total += 1
			if c.b > c.r and c.b > c.g:
				blue += 1
	var ratio := 0.0 if total == 0 else float(blue) / float(total)
	var path := ProjectSettings.globalize_path(_arg("out",
		"res://test-results/hud/hud_underwater.png"))
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	if img.save_png(path) != OK:
		return _fail("PNG 存档失败 " + path)
	var msg := "blue_ratio=%.4f (total=%d blue=%d)" % [ratio, total, blue]
	if ratio <= 0.5:
		return _fail("画面蓝色占比 ≤ 50%（%s）" % msg)
	print("HUD_SHOT_OK " + path + " | " + msg)
	return 0

func _drain_jobs() -> void:
	for i in range(600):
		if Mc.game._scheduler.pending() == 0:
			break
		await get_tree().process_frame
	for i in range(4):
		await get_tree().process_frame

func _plane_verts(cq: Vector2i, sy: int, nrm: Vector3, val: float, b_min: Vector3, b_max: Vector3) -> int:
	var mi = Mc.world._streamer._views[cq]._sec_nodes.get(sy)
	if mi == null or not is_instance_valid(mi):
		return 0
	var axis: int = 0 if nrm.x != 0.0 else (1 if nrm.y != 0.0 else 2)
	var n: int = 0
	for s in range(mi.mesh.get_surface_count()):
		var arrays: Array = mi.mesh.surface_get_arrays(s)
		var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
		var norms: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
		for i in range(verts.size()):
			var v := verts[i]
			if norms[i].dot(nrm) < 0.9 or absf(v[axis] - val) > 0.001:
				continue
			var ok := true
			for a in range(3):
				if a != axis and (v[a] < b_min[a] - 0.001 or v[a] > b_max[a] + 0.001):
					ok = false
			if ok:
				n += 1
	return n

func _color_dist(a: Color, b: Color) -> float:
	return Vector3(a.r - b.r, a.g - b.g, a.b - b.b).length()

func _run_horizon() -> int:
	if not Mc.packs.load("res://packs/vanilla"):
		return _fail("vanilla 载入失败（horizon）")
	if _arg("skin", "") == "":
		Mc.hud.set_skin(&"java_desktop")
	var radius: int = _arg("radius", "8").to_int()
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": radius, "ready_radius": radius})
	if not ok:
		return _fail("启动失败（horizon）")
	var p: McPlayer = Mc.game.player
	if p == null:
		return _fail("玩家缺失（horizon）")
	var w := Mc.world
	var env: Environment = w._env_day
	var fog := _arg("fog", "env")
	if fog == "none":
		env.fog_enabled = false
	Mc.clock.set_time_of_day(_arg("tod", "6000").to_int())
	var guard := 0
	while not p.is_on_floor() and guard < 60:
		guard += 1
		await get_tree().physics_frame
	await _drain_jobs()
	p.rotation.y = _arg("yaw", "0").to_float()
	p._camera.rotation.x = 0.0
	p.force_update_transform()
	for i in range(12):
		await get_tree().physics_frame
	if _arg("underwater", "0") == "1":
		w._env.environment = w._env_under
		Mc.hud._water_overlay.visible = true
	await get_tree().process_frame
	await get_tree().process_frame
	Mc.game.pause()
	await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	Mc.game.resume()
	if img == null or img.is_empty():
		return _fail("root 抓图为空")
	var wid: int = img.get_width()
	var hei: int = img.get_height()
	var x0: int = wid * 3 / 10
	var x1: int = wid * 7 / 10
	var sky := img.get_pixel(wid / 2, hei / 2 - 60)
	var far_n := 0
	var near_n := 0
	var total := 0
	for x in range(x0, x1):
		for dy in range(3, 13):
			total += 1
			if _color_dist(img.get_pixel(x, hei / 2 + dy), sky) < 0.04:
				far_n += 1
		for dy in range(40, 61):
			if _color_dist(img.get_pixel(x, hei / 2 + dy), sky) < 0.04:
				near_n += 1
	var far_ratio := float(far_n) / float(total)
	var near_ratio := float(near_n) / float(total * 2)
	var path := ProjectSettings.globalize_path(_arg("out", "res://test-results/g02/horizon.png"))
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	if img.save_png(path) != OK:
		return _fail("PNG 存档失败 " + path)
	var msg := "fog=%s R=%d tod=%s fog_end=%.1f sky=%s far_band_sky=%.3f near_band_sky=%.3f draw=%d cam_far=%.0f" % [
		fog, radius, _arg("tod", "6000"), env.fog_depth_end, str(sky), far_ratio, near_ratio,
		int(Performance.get_monitor(Performance.RENDER_TOTAL_OBJECTS_IN_FRAME)),
		p._camera.far]
	print("HORIZON_OK " + path + " | " + msg)
	return 0

func _run_hole() -> int:
	var p := await _boot_w43()
	if p == null:
		return _fail("启动失败（hole）")
	var legacy := _arg("legacy", "0") == "1"
	var b: Vector2i = Mc.world.chunk_of(_Topology.floor_pos(Mc.world.spawn_point))
	var cc: Vector2i = b + Vector2i(1, 0)
	var colb = Mc.world._column_at(b)
	var colc = Mc.world._column_at(cc)
	if colb == null or colc == null:
		return _fail("出生列 / 东邻列未加载")
	var h: int = 0
	for cell: Vector2i in [Vector2i(14, 7), Vector2i(15, 8)]:
		h = maxi(h, colb.heightmap[cell.x + 16 * cell.y])
	h = maxi(h, colc.heightmap[0 + 16 * 8])
	var stone := Mc.blocks.state(&"minecraft:stone")
	Mc.world.fill(Vector3i(b.x * 16 + 14, h + 1, 6), Vector3i(4, 4, 3), stone)
	Mc.world.fill(Vector3i(cc.x * 16 + 15, h + 1, 7), Vector3i(1, 4, 1), stone)
	await _drain_jobs()
	var air := McBlockState.new()
	for y in range(h + 2, h + 4):
		Mc.world.edit(Vector3i(cc.x * 16, y, 7), air, &"pack")
		Mc.world.edit(Vector3i(cc.x * 16 + 1, y, 7), air, &"pack")
	Mc.world.edit(Vector3i(cc.x * 16, h + 2, 7), Mc.blocks.state(&"minecraft:torch"), &"pack")
	await _drain_jobs()
	await _drain_jobs()
	Mc.game._scheduler.set_budget_usec(0)
	if legacy:
		var seen := {}
		for y in range(h + 2, h + 4):
			seen[(y + 64) >> 4] = true
		for sy_v: int in seen.keys():
			_rebuild_legacy_border(b, sy_v, cc)
		for i in range(6):
			await get_tree().process_frame
	p.set_physics_process(false)
	p.set_process(false)
	var cam: Camera3D = p._camera
	cam.position = Vector3.ZERO
	cam.top_level = true
	cam.global_position = Vector3(cc.x * 16 + 1.5, h + 3.0, 7.5)
	cam.rotation = Vector3(0.0, PI / 2, 0.0)
	cam.make_current()
	Mc.hud.get("_root").visible = false
	for i in range(10):
		await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var img: Image = get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return _fail("hole 抓图为空")
	var path := ProjectSettings.globalize_path(_arg("out",
		"res://test-results/hud/hud_hole%s.png" % ("_legacy" if legacy else "")))
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	if img.save_png(path) != OK:
		return _fail("PNG 存档失败 " + path)
	var cx := img.get_width() / 2
	var cy := img.get_height() / 2
	var sky_px: int = 0
	for x in range(cx - 30, cx + 30):
		for y in range(cy - 30, cy + 30):
			var c := img.get_pixel(x, y)
			if c.b > 0.45 and c.b > c.r * 1.3 and c.b > c.g * 1.1:
				sky_px += 1
	var ray: Vector3 = cam.project_ray_normal(get_viewport().get_visible_rect().size / 2.0)
	var hit := cam.global_position + ray * ((b.x * 16 + 16 - cam.global_position.x) / ray.x)
	var sy: int = (h + 2 + 64) >> 4
	var y0 := float((h + 2) - (sy * 16 - 64))
	var y1 := y0 + 2.0
	var msg := "sky_px=%d%s hit=%s B[back=%d zmin=%d zmax=%d ceil=%d floor=%d] C[ceil=%d floor=%d zmin=%d zmax=%d]" % [
		sky_px, " legacy" if legacy else "", hit,
		_plane_verts(b, sy, Vector3(1, 0, 0), 16.0, Vector3(16, y0, 7), Vector3(16, y1, 8)),
		_plane_verts(b, sy, Vector3(0, 0, 1), 7.0, Vector3(15, y0, 7), Vector3(16, y1, 7)),
		_plane_verts(b, sy, Vector3(0, 0, -1), 8.0, Vector3(15, y0, 8), Vector3(16, y1, 8)),
		_plane_verts(b, sy, Vector3(0, -1, 0), y1, Vector3(15, y1, 7), Vector3(16, y1, 8)),
		_plane_verts(b, sy, Vector3(0, 1, 0), y0, Vector3(15, y0, 7), Vector3(16, y0, 8)),
		_plane_verts(cc, sy, Vector3(0, -1, 0), y1, Vector3(0, y1, 7), Vector3(1, y1, 8)),
		_plane_verts(cc, sy, Vector3(0, 1, 0), y0, Vector3(0, y0, 7), Vector3(1, y0, 8)),
		_plane_verts(cc, sy, Vector3(0, 0, 1), 7.0, Vector3(0, y0, 7), Vector3(1, y1, 7)),
		_plane_verts(cc, sy, Vector3(0, 0, -1), 8.0, Vector3(0, y0, 8), Vector3(1, y1, 8))]
	print("HOLE_SHOT " + path + " | " + msg)
	var passed := sky_px > 0 if legacy else sky_px == 0
	if not passed:
		return _fail("像素判据不过（%s；失败帧已存 %s）" % [msg, path])
	print("HUD_SHOT_OK " + path + " | " + msg)
	return 0

func _rebuild_legacy_border(b: Vector2i, sy: int, cc: Vector2i) -> void:
	var st: Node = Mc.world._streamer
	var req: Dictionary = st._mesh_request(b, sy)
	var far: PackedByteArray = st._section_solid(Mc.world._column_at(cc).section_at(sy))
	var bx: PackedByteArray = req["border"][0]
	for v in range(16):
		for u in range(16):
			bx[u + 16 * v] = far[15 + 16 * (u + 16 * v)]
	req["border"][0] = bx
	var res := _Mesher.build(req["vox"], req["opaque"], req["solid"], req["tint"], req["cell"], req["sky"],
		req["block"], req["border"], req["sky_border"], req["block_border"], req["cross"],
		{"atlas_grid": req["atlas_grid"]})
	st._views[b].sync_section(sy, res, sy * 16 + _Topology._MIN_Y)

func _run_day_night(scene: String) -> int:
	var p := await _boot_w43()
	if p == null:
		return _fail("启动失败（%s）" % scene)
	var guard := 0
	while not p.is_on_floor() and guard < 30:
		guard += 1
		await get_tree().physics_frame
	p.rotation.y = 0.0
	p._camera.rotation.x = 0.0
	p.force_update_transform()
	var cam: Camera3D = p._camera
	var sx := int(p.global_position.x)
	var sz := int(p.global_position.z)
	var torch := Vector3i(sx, 0, sz - 3)
	var col = Mc.world._column_at(Vector2i(torch.x >> 4, torch.z >> 4))
	if col == null:
		return _fail("火把列未加载")
	torch.y = col.heightmap[(torch.x & 15) + 16 * (torch.z & 15)]
	if scene == "night":
		Mc.clock.set_time_of_day(18000)
	for i in range(12):
		await get_tree().physics_frame
	await get_tree().process_frame
	var factor: float = Mc.world._sky_factor
	var ground_img := await _capture_ground()
	if ground_img == null:
		return _fail("地面底图抓图为空")
	var lum := _region_lum(ground_img, Rect2i(0, ground_img.get_height() / 2, ground_img.get_width(),
		ground_img.get_height() / 2))
	var spot := -1.0
	var msgs := "ground_lum=%.4f sky_factor=%.4f" % [lum, factor]
	if scene == "night":
		if absf(factor - 4.0 / 15.0) > 0.01:
			return _fail("夜 sky_factor 未到 4/15（%s）" % factor)
		if not Mc.world.edit(torch, Mc.blocks.state(&"minecraft:torch"), &"pack"):
			return _fail("放火把失败 %s" % torch)
		for i in range(12):
			await get_tree().physics_frame
		await get_tree().process_frame
		if Mc.world.get_block_light(torch) != 14:
			return _fail("火把格方块光 %d ≠ 14" % Mc.world.get_block_light(torch))
		for i in range(10):
			await get_tree().process_frame
		Mc.game.pause()
		await get_tree().process_frame
		var img: Image = get_viewport().get_texture().get_image()
		Mc.game.resume()
		if img == null or img.is_empty():
			return _fail("火把帧抓图为空")
		var sp: Vector2 = cam.unproject_position(Vector3(torch) + Vector3(0.5, 0.5, 0.5))
		spot = _region_lum_max(img, Rect2i(int(sp.x) - 72, int(sp.y) - 72, 145, 145))
		msgs += " torch_spot=%.4f at %s light=%d" % [spot, sp, Mc.world.get_block_light(torch)]
		msgs += " (线性空间)"
	var img2: Image = get_viewport().get_texture().get_image()
	if img2 == null or img2.is_empty():
		return _fail("root 抓图为空")
	var path := ProjectSettings.globalize_path(_arg("out",
		"res://test-results/hud/hud_%s.png" % scene))
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	if img2.save_png(path) != OK:
		return _fail("PNG 存档失败 " + path)
	var ok := lum > 0.06 if scene == "day" else (lum < 0.08 and spot > 0.2)
	if not ok:
		return _fail("像素判据不过（%s；失败帧已存 %s）" % [msgs, path])
	print("HUD_SHOT_OK " + path + " | " + msgs)
	return 0

func _capture_ground() -> Image:
	Mc.game.pause()
	await get_tree().process_frame
	var hud_root: CanvasLayer = Mc.hud.get("_root")
	hud_root.visible = false
	for i in range(2):
		await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	hud_root.visible = true
	for i in range(2):
		await get_tree().process_frame
	Mc.game.resume()
	if img == null or img.is_empty():
		return null
	return img

func _region_lum(img: Image, r: Rect2i) -> float:
	var acc := 0.0
	var n := 0
	for y in range(r.position.y, r.end.y):
		for x in range(r.position.x, r.end.x):
			if x < 0 or y < 0 or x >= img.get_width() or y >= img.get_height():
				continue
			acc += _lin(img.get_pixel(x, y))
			n += 1
	return 0.0 if n == 0 else acc / n

func _region_lum_max(img: Image, r: Rect2i) -> float:
	var m := 0.0
	for y in range(r.position.y, r.end.y):
		for x in range(r.position.x, r.end.x):
			if x < 0 or y < 0 or x >= img.get_width() or y >= img.get_height():
				continue
			m = maxf(m, _lin(img.get_pixel(x, y)))
	return m

func _lin(c: Color) -> float:
	var v := (c.r + c.g + c.b) / 3.0
	return v / 12.92 if v <= 0.04045 else pow((v + 0.055) / 1.055, 2.4)

func _run_zh() -> int:
	if not Mc.packs.load("res://packs/vanilla"):
		return _fail("vanilla 载入失败")
	if TranslationServer.get_locale() != "zh_CN":
		return _fail("locale 非 zh_CN（实际 %s）" % TranslationServer.get_locale())
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 3})
	if not ok:
		return _fail("start_world 未完成")
	var p: McPlayer = Mc.game.player
	if p == null:
		return _fail("玩家未生成")
	p.set("_health", 17)
	p.hunger = 15
	p.set("_air", 150)
	p.set("_xp_level", 3)
	p.set("_xp_points", 4)
	p.stats_changed.emit(p)
	p.inventory.add(Mc.items.stack(&"minecraft:oak_log", 1))
	p.selected_slot = 0
	for i in range(10):
		await get_tree().process_frame
	Mc.game.pause()
	await get_tree().process_frame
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
	var img: Image = get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return _fail("root 抓图为空")
	var s: int = Mc.hud.get("_s")
	var win := DisplayServer.window_get_size()
	var c := Vector2(_Layout.canvas_size(win, s))
	var sx: float = img.get_width() / c.x
	var sy: float = img.get_height() / c.y
	var item_name: Control = hud_root.get_viewport().find_child("ItemName", true, false)
	if item_name == null:
		return _fail("找不到 ItemName 组件")
	var lbl := item_name.get_node("Name") as Label
	if lbl.text != "橡木原木":
		return _fail("物品名文本非「橡木原木」（实际「%s」）" % lbl.text)
	var rect := Rect2(lbl.global_position, lbl.size)
	var white := 0
	var lo := Vector2i(1 << 30, 1 << 30)
	var hi := Vector2i(-1, -1)
	for x in range(int(rect.size.x)):
		for y in range(int(rect.size.y)):
			var px := Vector2i(int(rect.position.x) + x, int(rect.position.y) + y)
			var ic := _sample(img, px.x, px.y, sx, sy)
			if ic.r >= 0.98 and ic.g >= 0.98 and ic.b >= 0.98:
				white += 1
				lo = Vector2i(mini(lo.x, px.x), mini(lo.y, px.y))
				hi = Vector2i(maxi(hi.x, px.x), maxi(hi.y, px.y))
	var bbox := 0 if hi.x < 0 else (hi.x - lo.x + 1) * (hi.y - lo.y + 1)
	var ratio := 1.0 if bbox == 0 else float(white) / float(bbox)
	var non_bg := white
	var total := int(rect.size.x) * int(rect.size.y)
	var msgs := "item_name=%s white=%d/%d bbox=%d ratio=%.4f" % [lbl.text, white, total, bbox, ratio]
	var path := ProjectSettings.globalize_path("res://test-results/hud/hud_zh_item_name.png")
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	if img.save_png(path) != OK:
		return _fail("PNG 存档失败 " + path)
	if non_bg < 20:
		return _fail("物品名非背景像素 < 20（%s）" % msgs)
	if ratio >= 0.6:
		return _fail("字形占比 ≥ 60%%（方框 / 实心嫌疑）（%s）" % msgs)
	print("HUD_SHOT_OK " + path + " | " + msgs)
	Mc.game.resume()
	p.inventory.add(Mc.items.stack(&"minecraft:stick", 12))
	var screen: Control = Mc.hud._open_screen(&"inventory", p)
	if screen == null:
		return _fail("开屏失败 inventory")
	await get_tree().process_frame
	if screen.has_method("_show_tooltip"):
		screen._show_tooltip(Mc.items.stack(&"minecraft:stick", 12), Vector2(150, 120))
	for i in range(4):
		await get_tree().process_frame
	var img2: Image = get_viewport().get_texture().get_image()
	if img2 == null or img2.is_empty():
		return _fail("root 抓图为空（tooltip 帧）")
	var tip := screen.find_child("TooltipBase", true, false) as Control
	if tip == null or not tip.visible:
		return _fail("tooltip 未显示")
	var trect := Rect2(tip.global_position, tip.size)
	var border := 0
	var body := 0
	for x in range(int(trect.size.x)):
		for y in range(int(trect.size.y)):
			var ic := _sample(img2, int(trect.position.x) + x, int(trect.position.y) + y, sx, sy)
			if _near(ic, Color("5000ff")):
				border += 1
			if _near(ic, Color("100010")):
				body += 1
	var path2 := ProjectSettings.globalize_path("res://test-results/hud/hud_inventory_zh.png")
	if img2.save_png(path2) != OK:
		return _fail("PNG 存档失败 " + path2)
	var msgs2 := "tooltip_border=%d tooltip_body=%d rect=%s" % [border, body, str(trect)]
	if border < 1 or body < 1:
		return _fail("tooltip 配色断言不过（%s）" % msgs2)
	print("HUD_SHOT_OK " + path2 + " | " + msgs2)
	return 0

func _near(c: Color, want: Color) -> bool:
	return absf(c.r - want.r) * 255.0 <= _TOL and absf(c.g - want.g) * 255.0 <= _TOL \
		and absf(c.b - want.b) * 255.0 <= _TOL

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

func _sample(img: Image, x: int, y: int, sx: float, sy: float) -> Color:
	return img.get_pixel(int((x + 0.5) * sx), int((y + 0.5) * sy))

func _blend_cmp(src: Color, shot: Color, b: Color) -> bool:
	var a := src.a
	var comp := Color(
		src.r * a + b.r * (1.0 - a),
		src.g * a + b.g * (1.0 - a),
		src.b * a + b.b * (1.0 - a),
		1.0)
	return absf(comp.r - shot.r) * 255.0 <= _TOL and absf(comp.g - shot.g) * 255.0 <= _TOL \
		and absf(comp.b - shot.b) * 255.0 <= _TOL
