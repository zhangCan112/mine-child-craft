## test_hud_components.gd — test
## 职责：W4-01 验收 3 GUT —— vanilla + 真实世界/玩家 + _on_world_started 后七组件行为断言
## interface: test_*（GUT）；before_all 起 vanilla 世界，after_all 收场
## 依赖: Mc 门面、packs/vanilla（java_desktop 皮肤）、internal/hud_* / hud_layout / hud_text / rule_defaults
## 可测性: headless GUT（godot-headless.test.js 包装）；headless 无渲染 → 只断几何 / 状态，不抓图
## 禁止事项: 不 headless 抓图（facts 实测不可用）；不 load packs/trial；不释放 GrabbedItemStackView
## 详情：① hotbar 9 槽/图标/计数/选中跟随 ② health 三态 ③ hunger 右起 ④ air 泡数 ⑤ xp 比例与数字
##   ⑥ item_name 显示与 hold / fade（vanilla 40/10，零包 10/2）⑦ 静态断言无 _process
extends GutTest

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _HudText := preload("res://mc_engine/internal/hud_text.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const PLANKS := &"minecraft:oak_planks"
const STICK := &"minecraft:stick"
const PICK := &"minecraft:wooden_pickaxe"
const APPLE := &"minecraft:apple"

var _player: McPlayer = null


func before_all() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	# 票 R1-03：昼夜自带夹具——Mc.clock 是 autoload，开局时刻 = 上游套件残留（plain_night 18000 / test_spawning 12600），
	# 不依赖「白天开局」的套件顺序
	Mc.clock.set_time_of_day(_WorldReset.NOON)
	# 票 W10-02：vanilla_pack 不再在 load 期反射选皮（自动选皮归 McHUD._on_world_started，且受持久化
	# skin 键 / is_touch 影响）→ 本套件显式选 java_desktop，不依赖同进程其它套件留下的设置状态
	Mc.hud.set_skin(&"java_desktop")
	assert_true(await Mc.game.start_world({"seed": 1, "view_radius": 2}), "start_world")
	await get_tree().process_frame
	_player = Mc.game.player
	assert_not_null(_player, "玩家就绪")


func after_all() -> void:
	await Mc.game.end_world(false)
	Mc.packs.unload(&"vanilla")
	Mc.hud._current_skin = &"mc_bare"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	# 票 R1-03：autoload 级共享状态归零（钩子表 / Settings / 物理帧率 / 实体缓存）
	_WorldReset.reset_all(self)


func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().process_frame


func _stats() -> void:
	_player.stats_changed.emit(_player)


func _inject() -> void:
	# 票 W4-05 契约 3：getter-only 复位 → 状态注入走白盒 obj.set("_字段", v)
	_player.set("_health", 17)
	_player.hunger = 15
	_player.set("_air", 150)
	_player.set("_xp_level", 3)
	_player.set("_xp_points", 4)
	_player.selected_slot = 0
	_player.inventory.set_slot(0, McStack.new())
	_player.inventory.set_slot(1, McStack.new())
	_player.inventory.set_slot(2, McStack.new())
	_player.inventory.set_slot(3, McStack.new())
	assert_eq(_player.inventory.add(Mc.items.stack(PLANKS, 37)), 0, "planks 37 入包")
	assert_eq(_player.inventory.add(Mc.items.stack(STICK, 12)), 0, "stick 12 入包")
	assert_eq(_player.inventory.add(Mc.items.stack(PICK, 1)), 0, "pick 入包")
	assert_eq(_player.inventory.add(Mc.items.stack(APPLE, 5)), 0, "apple 5 入包")
	_stats()


# ① hotbar：9 槽、第 0 槽图标 = oak_planks icon、计数 "37"、selected_slot = 2 → 选中框跟随
func test_hotbar() -> void:
	_inject()
	var hotbar: Control = Mc.hud._residents[&"hotbar"]
	assert_not_null(hotbar, "hotbar 常驻已建")
	if hotbar == null:
		return
	var icons: Array = hotbar.get("_icons")
	assert_eq(icons.size(), 9, "9 槽图标")
	var expected: Texture2D = Mc.items.get_def(PLANKS).icon
	assert_not_null(expected, "oak_planks 有 icon（W3-04）")
	assert_true(icons[0].texture == expected, "第 0 槽图标 = oak_planks icon")
	var counts: Array = hotbar.get("_counts")
	assert_eq(counts[0].text, "37", "计数 37")
	assert_true(counts[0].visible, "计数 > 1 显示")
	assert_eq(counts[1].text, "12", "第 1 槽计数 12")
	assert_null(icons[4].texture, "空槽图标 null")
	_player.selected_slot = 2
	_stats()
	var c: Vector2 = hotbar.get_viewport().get_visible_rect().size
	assert_eq(hotbar.get("_sel").position.x, _Layout.selection_rect(c, 2).position.x, "选中框 x 跟随槽 2")
	_player.selected_slot = 0
	_stats()


# ② health：17 → 8 满 + 1 半 + 1 底图；20 → 10 满；0 → 10 底图
func test_health_states() -> void:
	var health: Control = Mc.hud._residents[&"health"]
	assert_not_null(health, "health 常驻已建")
	if health == null:
		return
	var cells: Array = health.get("_cells")
	assert_eq(cells.size(), 10, "10 心格子")
	var full: Texture2D = health.get("tex_full")
	var half: Texture2D = health.get("tex_half")
	var empty: Texture2D = health.get("tex_container")
	assert_not_null(full, "vanilla 满心贴图")
	_player.set("_health", 17)
	_stats()
	var n_full := 0
	var n_half := 0
	var n_empty := 0
	for cell in cells:
		if cell.texture == full:
			n_full += 1
		elif cell.texture == half:
			n_half += 1
		elif cell.texture == empty:
			n_empty += 1
	assert_eq(n_full, 8, "17 血 = 8 满")
	assert_eq(n_half, 1, "17 血 = 1 半")
	assert_eq(n_empty, 1, "17 血 = 1 底图")
	_player.set("_health", 20)
	_stats()
	n_full = 0
	for cell in cells:
		if cell.texture == full:
			n_full += 1
	assert_eq(n_full, 10, "20 血 = 10 满")
	_player.set("_health", 0)
	_stats()
	n_empty = 0
	for cell in cells:
		if cell.texture == empty:
			n_empty += 1
	assert_eq(n_empty, 10, "0 血 = 10 底图")
	_player.set("_health", 20)
	_stats()


# ③ hunger：15 → 7 满 + 1 半，第 0 颗（最右）满
func test_hunger_states() -> void:
	var hunger: Control = Mc.hud._residents[&"hunger"]
	assert_not_null(hunger, "hunger 常驻已建")
	if hunger == null:
		return
	var cells: Array = hunger.get("_cells")
	var full: Texture2D = hunger.get("tex_full")
	var half: Texture2D = hunger.get("tex_half")
	_player.hunger = 15
	_stats()
	var n_full := 0
	var n_half := 0
	for cell in cells:
		if cell.texture == full:
			n_full += 1
		elif cell.texture == half:
			n_half += 1
	assert_eq(n_full, 7, "15 饥 = 7 满")
	assert_eq(n_half, 1, "15 饥 = 1 半")
	assert_true(cells[0].texture == full, "第 0 颗（最右）满")
	assert_true(cells[9].texture != full and cells[9].texture != half, "最左底图")
	_player.hunger = 20
	_stats()


# ④ air：air_max 300（vanilla rule）、air 150 → 5 泡；300 → 组件隐藏
func test_air_bubbles() -> void:
	var air: Control = Mc.hud._residents[&"air"]
	assert_not_null(air, "air 常驻已建")
	if air == null:
		return
	assert_eq(int(_Rule.value(&"air_max_ticks")), 300, "vanilla air_max_ticks = 300")
	_player.set("_air", 150)
	_stats()
	assert_true(air.visible, "水下呼吸行显示")
	var bubbles: Array = air.get("_bubbles")
	var n := 0
	for b in bubbles:
		if b.visible:
			n += 1
	assert_eq(n, 5, "150/300 → 5 泡")
	_player.set("_air", 300)
	_stats()
	assert_false(air.visible, "air 满 → 隐藏")
	_player.set("_air", 20)
	_stats()
	assert_true(air.visible, "air 20 < 300 → 复显（水下离开后回满前的中间态口径）")


# ⑤ xp：level 3 points 4 → 比例 4/13（vanilla 曲线第 4 项）、数字 "3"
func test_xp_ratio_and_level() -> void:
	var xp: Control = Mc.hud._residents[&"xp"]
	assert_not_null(xp, "xp 常驻已建")
	if xp == null:
		return
	_player.set("_xp_level", 3)
	_player.set("_xp_points", 4)
	_stats()
	var fg: TextureRect = xp.get_node("Fg")
	var bg: TextureRect = xp.get_node("Bg")
	assert_almost_eq(fg.size.x, bg.size.x * 4.0 / 13.0, 0.01, "进度比例 4/13")
	assert_eq(xp.get_node("Level").text, "3", "等级数字 3")
	# 曲线空 / 越界 = 0：越界 level → 进度 0
	_player.set("_xp_level", 999)
	_stats()
	assert_almost_eq(fg.size.x, 0.0, 0.001, "曲线越界 → 比例 0")
	_player.set("_xp_level", 3)
	_stats()


# ⑥ item_name：切槽 → 文本 = HudText.item_name(id)；vanilla 40 tick 后开始 fade、50 tick 后 alpha 0
func test_item_name_hold_fade() -> void:
	var item_name: Control = Mc.hud._residents[&"item_name"]
	assert_not_null(item_name, "item_name 常驻已建")
	if item_name == null:
		return
	_player.selected_slot = 1  # stick
	_stats()
	var label: Label = item_name.get_node("Name")
	assert_eq(label.text, _HudText.item_name(STICK), "文本 = 显示名解析")
	assert_almost_eq(item_name.modulate.a, 1.0, 0.001, "初值不透明")
	await _ticks(40)
	assert_almost_eq(item_name.modulate.a, 1.0, 0.001, "hold 40 tick 内不淡")
	await _ticks(1)
	assert_true(item_name.modulate.a < 1.0, "41 tick 起淡出")
	await _ticks(9)
	assert_almost_eq(item_name.modulate.a, 0.0, 0.001, "50 tick 后 alpha 0")
	# 零包口径 10 / 2（rule_defaults 结构缺省）
	assert_eq(int(_Rule._DEFAULTS[&"item_name_hold_ticks"]), 10, "零包 hold 10")
	assert_eq(int(_Rule._DEFAULTS[&"item_name_fade_ticks"]), 2, "零包 fade 2")
	_player.selected_slot = 0
	_stats()


# ⑦ 静态断言：七组件脚本方法表无 _process / _physics_process
func test_no_process_methods() -> void:
	for id: String in ["crosshair", "hotbar", "health", "hunger", "air", "xp", "item_name"]:
		var script: GDScript = load("res://mc_engine/internal/hud/hud_%s.gd" % id)
		assert_not_null(script, "hud_%s.gd 载入" % id)
		if script == null:
			continue
		for m in script.get_script_method_list():
			assert_false(m.name == "_process" or m.name == "_physics_process",
				"hud_%s.gd 不含 %s" % [id, m.name])
