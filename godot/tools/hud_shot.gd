## hud_shot.gd — tool
## 职责：桌面截图 + 像素断言（票 W4-01 契约 8，basic 场景）——vanilla 起世界 → 注入玩家状态 →
##   等 10 帧 → 抓根视口图 → 存 godot/test-results/hud/hud_basic.png → 三区域像素断言 →
##   HUD_SHOT_OK / HUD_SHOT_FAIL + quit(0|1)
## interface: 场景入口 tools/hud_shot.tscn；user args --scene=basic|inventory|crafting|furnace|held|pause|settings|f3|play|day|night|underwater|zh|hole|horizon|touch_basic|touch_inventory|touch_crafting|touch_furnace|touch_pause|touch_settings|touch_death|touch_day --out=<png> --skin=java_desktop|bedrock_touch
##   （票面 -s 直跑不可行：-s 编译期无 autoload，Mc 标识符编译失败——terrain_stats 同款 tscn 备用路径；day / night = 票 W6-04 契约 3；
##   --skin / touch_basic = 票 W10-02 契约 8：皮肤经 Settings.skin 在包登记期生效，开局 _on_world_started 按皮肤建常驻；
##   touch_inventory…touch_day = 票 W10-03 契约 5：bedrock_touch 屏幕皮肤全屏布局 6 屏 + 常驻日景，输出 touch_*.png）
## 依赖: Mc 门面、packs/vanilla（java_desktop 皮肤 + gui 贴图）、internal/hud_layout、DisplayServer
## 可测性: 桌面非 headless：godot --path godot --windowed --resolution 1280x720 res://tools/hud_shot.tscn
##   -- --scene=basic；判定 = 退出码 + 脚本内断言 + PNG 留档
## 禁止事项: 不 headless 抓图（facts 实测不可用）；不为过线改判据；调试日志写 $TEMP
extends Node

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _HudRootScene := "res://packs/vanilla/hud/java_desktop"
const _Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")  # 票 R2-04 hole 对照重网格
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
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
	# 票 W10-02：--skin=<id> 经设置键在包登记期生效（register_skin 命中持久化皮肤即 set_skin）；不写盘
	var skin := _arg("skin", "")
	if skin != "":
		load("res://mc_engine/internal/settings.gd").set_key("skin", skin)
	var scene := _arg("scene", "basic")
	if scene == "basic":
		return await _run_basic()
	if scene == "touch_basic":
		return await _run_touch_basic()  # 票 W10-02 验收 3：D-pad / 按钮 / 放大快捷栏 / 气泡 / 无准星 + 安全区带像素
	if scene == "touch_inventory" or scene == "touch_crafting":
		return await _run_screen(scene.trim_prefix("touch_"),  # 票 W10-03 契约 5：全屏面板 60% + 安全区带
			"res://test-results/hud/touch_%s.png" % scene.trim_prefix("touch_"))
	if scene == "touch_furnace":
		return await _run_furnace("res://test-results/hud/touch_furnace.png")  # 票 W10-03 契约 5
	if scene == "touch_pause" or scene == "touch_settings":
		return await _run_menu(scene.trim_prefix("touch_"),  # 票 W10-03 契约 5：按钮 ≥ 90%
			"res://test-results/hud/touch_%s.png" % scene.trim_prefix("touch_"), 0.9)
	if scene == "touch_death":
		return await _run_touch_death()  # 票 W10-03 契约 5
	if scene == "touch_day":
		return await _run_day_night("day")  # 票 W10-03 契约 5：bedrock_touch 常驻白景（复用 W6-04 判据）
	if scene == "inventory" or scene == "crafting":
		return await _run_screen(scene)  # W4-02 验收 3
	if scene == "furnace":
		return await _run_furnace()  # 票 W5-03 验收 7：火焰 / 箭头可见
	if scene == "held":
		return await _run_held()  # W4-03 验收 3
	if scene == "pause" or scene == "settings":
		return await _run_menu(scene)  # W4-03 验收 3
	if scene == "f3":
		return await _run_f3()  # W4-03 验收 3
	if scene == "play":
		return await _run_play()  # W4-06 验收 2
	if scene == "day" or scene == "night":
		return await _run_day_night(scene)  # 票 W6-04 契约 3：白天地面 > 0.06（R2-02 真实贴图后下调）/ 夜晚地面 < 0.08 且火把光斑 > 0.2
	if scene == "underwater":
		return await _run_underwater()  # 票 W6-03 验收 5：水下视觉蓝色占比 > 50%
	if scene == "hole":
		return await _run_hole()  # 票 R2-04 ①：列界挖洞背面不露天空（--legacy=1 = 修前远层 border 对照）
	if scene == "horizon":
		return await _run_horizon()  # 票 G-02：地平线雾探针（--radius --tod --yaw --fog=env|none --underwater=1）
	if scene == "zh":
		return await _run_zh()  # W4-04 验收 3：中文物品名 + stick tooltip
	return _fail("unknown scene " + scene + "（basic / touch_basic / touch_inventory / touch_crafting / touch_furnace / touch_pause / touch_settings / touch_death / touch_day / inventory / crafting / held / pause / settings / f3 / play / day / night / underwater / zh / hole）")


# W4-02 屏幕截图：vanilla 起世界 → 开对应屏 + 光标持物 + tooltip + 选中格 → 抓图 →
# 像素断言（面板矩形内 ≥ 60% 像素 ≠ 开屏前背景）→ 存 PNG
# 票 W10-03：out_def 覆盖缺省输出名（touch_* 场景）；--skin=bedrock_touch 时附安全区带 HUD 像素 = 0 断言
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
	# 票 W10-03：bedrock 屏幕的安全区带断言前藏光标持物（grabbed 视图跟 headless 鼠标 (0,0)，必入左上带）
	var grab_hidden := false
	if _arg("skin", "") == "bedrock_touch" and grabbed != null:
		grabbed.visible = false
		grab_hidden = true
	for i in 4:
		await get_tree().process_frame
	var img: Image = get_viewport().get_texture().get_image()
	if img == null or img.is_empty():
		return _fail("root 抓图为空")
	if grab_hidden:
		grabbed.visible = true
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
	# 票 W10-03 契约 5①：bedrock_touch 屏幕截图附安全区带（上 24 / 下 48 / 左右 24 画布 px）HUD 像素 = 0
	if _arg("skin", "") == "bedrock_touch":
		var c := Vector2(_Layout.canvas_size(DisplayServer.window_get_size(), s))
		var sx: float = img.get_width() / c.x
		var sy: float = img.get_height() / c.y
		var band := _safe_band_hud_px(img, bg, c, sx, sy)
		msg += " safe_band_hud_px=%d" % band
		if band != 0:
			msg += " " + _band_bbox(img, bg, c, sx, sy)
			return _fail("安全区带内 HUD 像素 ≠ 0（%s）" % msg)
	print("HUD_SHOT_OK " + path + " | " + msg)
	return 0


# W4-06 play 场景截图：实例化 app/play.tscn（save_slot 1，先删槽保新世界）→ 等玩家 ≤ 1800 帧 →
# 注入 HUD 状态 → 暂停冻底 → HUD 隐藏抓真底 → 目标帧 → heart/food/hotbar/准星断言（同 basic）→ 存 PNG
func _run_play() -> int:
	# play 走 ProjectSettings 半径（缺省 6）；截图压到 3 缩短进场（同 basic 的 view_radius 口径）
	ProjectSettings.set_setting("mc/world/view_radius_chunks", 3)
	Mc.save.delete(1)  # play 用 save_slot 1：清档保新世界（seed 1），HUD 注入状态可控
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
	# 等物品名 hold+fade（rule 40+10）衰减完再抓帧；世界暂停后 tick 停 → 必须在暂停前等
	for i in range(90 * 3):
		await get_tree().process_frame
	# 偏差（记票尾实测）：W4-03 held_item 手持方块/手臂常驻覆盖快捷栏右段，基础三区域像素断言
	# （票面"同 basic"写于 held_item 存在前）→ 抓帧期间隐藏 held_item，截图不含手持物
	var held: Control = (Mc.hud.get("_residents") as Dictionary).get(&"held_item")
	if held != null and is_instance_valid(held):
		held.visible = false
	# 暂停冻结 3D 底 → HUD 隐藏抓真底 → 恢复抓目标帧（同 _run_basic 口径）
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
	# 票 W5-01 验收 5：画面下半（地面带）平均亮度 > 0.15（改前 mesher 取本格光照 ≈ 0 → 地形全黑）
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


# 票 W5-03 验收 7 furnace 场景：vanilla 起世界 → 开熔炉屏（pos = ZERO）→ emit
# furnace_progress(ZERO, 0.5, 0.25) → 断言 Flame/Arrow ratio → 抓图断言焰/箭矩形非背景 → 存 PNG
func _run_furnace(out_def: String = "") -> int:
	if not Mc.packs.load("res://packs/vanilla"):
		return _fail("vanilla 载入失败")
	if _arg("skin", "") == "":  # 同 _boot_w43：未指定皮肤按 java_desktop 出图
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
	# 票 W10-01 D7 目检件：背包槽 9 煤 ×16（Main 视图 (0,0)）+ 光标持煤 + 悬停 tooltip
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
	# 焰 / 箭头矩形内非背景像素率（同 _rect_rate_w43 口径）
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


# 票 W10-02 验收 3 touch_basic：--skin=bedrock_touch 起世界 → 注入血 17 / 饥 15 / 气泡 150 / 经验 → 等物品名淡出 →
# 暂停冻底、HUD 隐藏抓底 → 恢复抓目标帧 → ① 8 钮矩形（D-pad 4 向 + jump / sneak / inv / pause）非背景 ≥ 90%
# ② 快捷栏 / 心 / 腿 / 气泡 / 经验矩形非背景 ≥ 30% ③ 准星不可见 ④ 安全区带（上 24 / 下 48 / 左右 24 画布 px）HUD 像素 = 0
# （held_item = 3D 层手持物，抓帧期间隐藏，同 _run_play 口径）→ 存 hud/touch_basic.png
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
	for i in range(90 * 3):  # 物品名 hold + fade（rule 40 + 10 tick × 3 帧）衰减完再抓帧
		await get_tree().process_frame
	var held: Control = Mc.hud._residents.get(&"held_item")
	if held != null and is_instance_valid(held):
		held.visible = false
	# 气泡：等待期玩家不在水下 → air 回满 300 即隐藏；抓帧前重注 150 再发 stats_changed（toast 不受影响）
	p.set("_air", 150)
	p.stats_changed.emit(p)
	Mc.game.pause()
	await get_tree().process_frame
	# 底图 = 常驻组件逐个隐藏（HUD 层 / 子视口保持显示）：整层隐藏会改变 3D 底图合成口径
	#（本机实测 HUD 隐藏帧偏亮 ≈ 幂曲线，java basic 同现象）⇒ 逐像素比必须同合成路径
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
		held.visible = false  # 目标帧仍隐藏 held（3D 层手持物不参与比）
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


# 画布矩形内非背景像素占比（块中心采样，_run_basic 同款缩放口径）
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


# 安全区带（上 24 / 下 48 / 左右 24 画布 px）内 HUD 像素计数（票 W10-02 / W10-03 契约 5① 同口径）
func _safe_band_hud_px(img: Image, bg: Image, c: Vector2, sx: float, sy: float) -> int:
	var band := 0
	for y in range(int(c.y)):
		for x in range(int(c.x)):
			if y < 24 or y >= int(c.y) - 48 or x < 24 or x >= int(c.x) - 24:
				if _differs(_sample(img, x, y, sx, sy), _sample(bg, x, y, sx, sy)):
					band += 1
	return band


# 安全区带内 HUD 像素包围盒（诊断用，画布坐标）
func _band_bbox(img: Image, bg: Image, c: Vector2, sx: float, sy: float) -> String:
	var lo := Vector2i(1 << 30, 1 << 30)
	var hi := Vector2i(-1, -1)
	for y in range(int(c.y)):
		for x in range(int(c.x)):
			if y < 24 or y >= int(c.y) - 48 or x < 24 or x >= int(c.x) - 24:
				if _differs(_sample(img, x, y, sx, sy), _sample(bg, x, y, sx, sy)):
					lo = Vector2i(mini(lo.x, x), mini(lo.y, y))
					hi = Vector2i(maxi(hi.x, x), maxi(hi.y, y))
	return "band_bbox=%s..%s" % [str(lo), str(hi)]


# 公共启动（W4-03 各场景同款）：vanilla 载入 + 起世界 + 注入库存
func _boot_w43() -> McPlayer:
	if not Mc.packs.load("res://packs/vanilla"):
		return null
	# 未指定 --skin 的场景按 java_desktop 出图（票 W10-02 起自动选皮只在开局且让位持久化 skin 键；
	# user://mc/settings.cfg 残留 mc_bare 时原会回落裸皮肤，furnace 贴图 / 背包区不出）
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


# held（票 W4-03 验收 3）：右下四分之一区域非背景像素占比 ≥ 5%（挥手 t = 3 tick 中段抓图）
func _run_held() -> int:
	var p := await _boot_w43()
	if p == null:
		return _fail("启动失败（held）")
	var held: Control = Mc.hud._residents.get(&"held_item")
	if held == null or not is_instance_valid(held):
		return _fail("held_item 常驻缺失")
	p.selected_slot = 1  # oak_planks（place_block）→ BlockCube
	if held.has_method("_refresh"):
		held._refresh()
	Mc.game.pause()  # 冻结底图（_run_basic 口径）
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
		held.swing()  # 挥手中段：3 tick（每 tick 3 物理帧）后抓图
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


# pause / settings（票 W4-03 验收 3）：开暂停屏（settings 加开设置面板）→ 抓图 →
# 按钮矩形非背景断言 → PNG（票 W10-03：out_def 覆盖输出名、min_rate 放宽 / 收紧判据）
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


# 票 W10-03 契约 5 touch_death：bedrock_touch death 屏（玩家模型）→ 重生钮矩形非背景 ≥ 90% → PNG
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


# f3（票 W4-03 验收 3）：debug 常驻显形 + 刷新 → 抓图 → 左上四分之一文本像素 ≥ 1% → PNG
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


# Control 画布矩形 → 物理像素非背景占比（块中心采样；_run_screen 同款）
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


# 票 W6-03 验收 5 underwater 场景：vanilla 起世界 → 切水下环境实例 + overlay 可见 → 抓图 →
# 画面蓝色占比（b > r 且 b > g）> 50% → 存 hud_underwater.png
func _run_underwater() -> int:
	var p := await _boot_w43()
	if p == null:
		return _fail("启动失败（underwater）")
	Mc.world._env.environment = Mc.world._env_under  # 票 G-02：环境实例（.tres 只作模板）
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


# 票 W6-04 契约 3 day / night 场景：vanilla 起世界 → 玩家落地平视 → 夜 = set_time_of_day(18000) → 暂停冻底、HUD 隐藏
# 抓底图量地面亮度（画面下半均值，线性空间；夜在放火把前量，火把 14 格光照会点亮周围地面）→ 夜再于眼前 3 格放火把
# （光照 job 结算 + 网格重建帧）→ 暂停抓火把帧 → 火把屏坐标 unproject ±72 px 窗取最亮像素（线性）→ 存 hud_{day,night}.png。
# 判据（线性）：白天地面 > 0.06；夜晚地面 < 0.08 且火把光斑 > 0.2（票 R2-02 真实贴图后由 0.15 / 0.3 下调）（sRGB 回读实测夜 0.27 ≈ 线性 0.06，记票尾）
# 调度器排空（上限 600 帧）+ 再等 4 帧（视图 sync / 光照 job 连锁）
func _drain_jobs() -> void:
	for i in range(600):
		if Mc.game._scheduler.pending() == 0:
			break
		await get_tree().process_frame
	for i in range(4):
		await get_tree().process_frame


# 列 cq 区段 sy 网格内：法线 ≈ nrm、axis 分量 == val、其余分量落在 [b_min, b_max] 的顶点数（≥ 4 = 该面已画）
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


# 票 G-02 验收 ⑥.1 / 契约 ③ 雾实测探针：vanilla 起世界（--radius=R，等全 R 就绪 + 排空 job）→ 玩家站出生点平视朝 --yaw →
# 设 --tod（6000 正午 / 18000 午夜）→ 暂停抓图 → 量地平线下两条横带的「≈ 天空色像素占比」：
#   远带 = 屏心下 3..12 行（平地眼高 1.6 m ⇒ 距离 ≈ 92 m 以远，R=8 时雾终点 136 m 落带内）、近带 = 屏心下 40..60 行（≈ 15–23 m，对照）。
# 雾生效判据：远带占比高、近带 ≈ 0；不生效：两带皆 ≈ 0（远处地形原色）。只取中间 40% 列避开 HUD。
# --fog=env（缺省）= Environment 深度雾；none = 全关对照（定论前的 manual 对照通道已随结论删除，见工单实测记录）。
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


# 票 R2-04 ①：列界挖洞探针。出生列 B 东邻 c；B 局部 x 14..15 ∥ c 局部 x 0..1、z 6..8 立墙（h+1..h+4）+ c 远层
# (15, h+1..h+4, 7) 立柱（根因触发件：修前 _build_border 取邻列远层实心 → 洞背面被剔露天空）；
# 沿 x 挖 2 高 × 1 宽 × 2 深跨列界洞（c x0 | B x15，z=7；两侧 z 6|8 有实心壁），洞底放火把照亮背面，
# 相机站洞口朝 −X 平视背面。判据：屏心 60×60 内天空色像素 = 0。
# --legacy=1 = 用修前远层 border 重网格 B 区段作对照（预期红）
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
	await _drain_jobs()  # 光照 job 连锁再推的 mesh job 也排空
	Mc.game._scheduler.set_budget_usec(0)  # 冻结：对照重网格不被后续 job 覆盖
	if legacy:
		var seen := {}
		for y in range(h + 2, h + 4):
			seen[(y + 64) >> 4] = true
		for sy_v: int in seen.keys():
			_rebuild_legacy_border(b, sy_v, cc)
		for i in range(6):
			await get_tree().process_frame
	# 停玩家节点更新（每物理帧重写 _camera.position）→ 摆玩家相机进洞，朝 −X 平视背面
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
	# 诊断：屏心射线与背面平面 x = b.x*16+16（B x15 格 +X 面）的交点 + 洞格周全面（法线匹配）顶点数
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
	# 判据：修后 = 屏心无天空；legacy 对照 = 屏心见天空（背面被剔 → 看穿世界外壳），否则对照不成立
	var passed := sky_px > 0 if legacy else sky_px == 0
	if not passed:
		return _fail("像素判据不过（%s；失败帧已存 %s）" % [msg, path])
	print("HUD_SHOT_OK " + path + " | " + msg)
	return 0


# 修前口径重网格（对照用）：B 的 +X border 改取 c 远层 x=15（旧 nx = [15, 0]），其余不动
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
		# 光照 job 结算后网格重建（顶点烘光）另有 1–2 个 process 帧：等够再暂停抓火把帧
		for i in range(10):
			await get_tree().process_frame
		Mc.game.pause()
		await get_tree().process_frame
		var img: Image = get_viewport().get_texture().get_image()
		Mc.game.resume()
		if img == null or img.is_empty():
			return _fail("火把帧抓图为空")
		var sp: Vector2 = cam.unproject_position(Vector3(torch) + Vector3(0.5, 0.5, 0.5))
		# 光斑 = 火把屏坐标 ±72 px（≈ ±1.1 格，含 13 光照亮的邻格地面）内最亮像素（线性）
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
	# 票 R2-02：真实贴图后草顶 = 灰度贴图 × plains 草色，地面线性亮度实测 ≈ 0.09、夜火把光斑 ≈ 0.26（占位纯色图集时 > 0.15 / > 0.3）→ 日判据 > 0.06、夜光斑 > 0.2
	#（另：HUD WaterOverlay 陆地误可见致整屏蒙水色的缺陷已修，见 mc_hud._update_water_overlay）
	var ok := lum > 0.06 if scene == "day" else (lum < 0.08 and spot > 0.2)
	if not ok:
		return _fail("像素判据不过（%s；失败帧已存 %s）" % [msgs, path])
	print("HUD_SHOT_OK " + path + " | " + msgs)
	return 0


# 暂停冻底 → HUD 层隐藏抓一帧（画面无 HUD 的 3D 底）→ 恢复 → resume；空图回 null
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


# 矩形内平均亮度（线性空间；sRGB 回读先转线性——夜晚地面 sRGB≈0.27 对应线性≈0.06，票面 0.08 按线性口径成立）；越界像素跳过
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


# 矩形内最亮像素（线性）：火把"光斑"口径 = 光斑中心亮度而非含边缘暗背景的窗口均值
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


# W4-04 zh 场景：vanilla（zh_CN）起世界 → 选中 oak_log 显示物品名「橡木原木」→ CJK 断言
#（物品名 Label 矩形内非背景像素 ≥ 20 且字形占比 < 60%，非方框 / 非实心）→ 存
# hud_zh_item_name.png → 再开物品栏屏显示 stick tooltip「木棍」→ 配色断言（边框 #5000FF
# 与底 #100010 各 ≥ 1）→ 存 hud_inventory_zh.png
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

	# 物品名 CJK 断言：Label 全局矩形（canvas 坐标）内，对截图逐块比背景帧
	var item_name: Control = hud_root.get_viewport().find_child("ItemName", true, false)
	if item_name == null:
		return _fail("找不到 ItemName 组件")
	var lbl := item_name.get_node("Name") as Label
	if lbl.text != "橡木原木":
		return _fail("物品名文本非「橡木原木」（实际「%s」）" % lbl.text)
	var rect := Rect2(lbl.global_position, lbl.size)
	# 字形断言用白像素口径：物品名文本 = 白字 + #3F3F3F 阴影，而 Label 控件矩形下沿压在
	# xp 条 / 快捷栏底图上（对背景帧比会大面积假阳性），故只统计近白像素（字形本体）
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

	# 物品栏屏 + stick tooltip：复用 _run_screen 流程（stick 光标持物 + tooltip），追加配色断言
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


# 配色近似：逐通道差 ≤ 容差（tooltip 断言用）
func _near(c: Color, want: Color) -> bool:
	return absf(c.r - want.r) * 255.0 <= _TOL and absf(c.g - want.g) * 255.0 <= _TOL \
		and absf(c.b - want.b) * 255.0 <= _TOL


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
