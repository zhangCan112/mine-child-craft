extends GutTest

const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Cache := preload("res://mc_engine/internal/hud/item_type_cache.gd")
const _EquipCombat := preload("res://mc_engine/internal/equipment_combat.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

var _player: McPlayer = null

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.global_position = Vector3(4.5, 70.0, 4.5)
	Mc.game.player = _player
	Mc.hud.set_skin(&"java_desktop")
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	var floor_blk := Mc.blocks.state(&"minecraft:stone")
	Mc.world.fill(Vector3i(0, 69, 0), Vector3i(16, 1, 16), floor_blk)

func after_each() -> void:
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if gi != null:
		gi.update_stack(null)
	Mc.hud._close_all()
	Mc.game.player = null
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")
	_Cache.shared().clear()
	_WorldReset.reset_all(self)

func _ticks(n: int) -> void:
	for _i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _ist(id: StringName, count: int = 1, extra: Dictionary = {}) -> ItemStack:
	return ItemStack.new(_Cache.shared().type_for(id), count, {"mc_data": extra})

func test_01_inventory_armor_and_offhand_slots_and_filter() -> void:
	var screen: Control = Mc.hud._open_screen(&"inventory", _player)
	assert_not_null(screen, "打开背包")
	await get_tree().process_frame
	var a0: InventoryView = screen.get_node("Armor/Armor0")
	var a1: InventoryView = screen.get_node("Armor/Armor1")
	var a2: InventoryView = screen.get_node("Armor/Armor2")
	var a3: InventoryView = screen.get_node("Armor/Armor3")
	var off: InventoryView = screen.get_node("Offhand")
	assert_false(a0.inventory.matches_entry_filter(_ist(&"minecraft:wooden_sword"), Vector2.ZERO),
		"头盔槽拒绝非护甲")
	assert_false(a0.inventory.matches_entry_filter(_ist(&"minecraft:iron_chestplate"), Vector2.ZERO),
		"头盔槽拒绝胸甲")
	assert_true(a0.inventory.matches_entry_filter(_ist(&"minecraft:iron_helmet"), Vector2.ZERO),
		"头盔槽接受铁头盔")
	assert_null(a0.try_place_stackv(_ist(&"minecraft:iron_helmet"), Vector2.ZERO), "穿戴头盔")
	assert_null(a1.try_place_stackv(_ist(&"minecraft:iron_chestplate"), Vector2.ZERO), "穿戴胸甲")
	assert_null(a2.try_place_stackv(_ist(&"minecraft:iron_leggings"), Vector2.ZERO), "穿戴护腿")
	assert_null(a3.try_place_stackv(_ist(&"minecraft:iron_boots"), Vector2.ZERO), "穿戴靴子")
	assert_null(off.try_place_stackv(_ist(&"minecraft:shield"), Vector2.ZERO), "副手装备盾牌")
	assert_eq(_player.inventory.get_slot(36).item_id, &"minecraft:iron_helmet", "槽 36 = 铁头盔")
	assert_eq(_player.inventory.get_slot(40).item_id, &"minecraft:shield", "槽 40 = 盾牌")
	var stats := _EquipCombat.armor_stats(_player.inventory)
	assert_almost_eq(float(stats["defense"]), 15.0, 0.01, "全套铁甲防御 = 15")
	Mc.hud.close(screen)

func test_02_crafting_shift_craft_all_and_drag_distribute() -> void:
	var crafted := [0]
	var sub := Mc.events.on(&"recipe_crafted", func(_r, _c) -> void: crafted[0] += 1)
	var screen: Control = Mc.hud._open_screen(&"crafting", _player)
	await get_tree().process_frame
	screen._craft.set_slot(0, Mc.items.stack(&"minecraft:oak_log", 5))
	await get_tree().process_frame
	var made: int = screen.shift_craft_all()
	assert_eq(made, 5, "Shift 批量合成 5 次原木→木板")
	assert_eq(_player.inventory.count_of(&"minecraft:oak_planks"), 20, "背包得 20 块木板")
	assert_true(screen._craft.get_slot(0).is_empty(), "原料格耗空")
	assert_eq(crafted[0], 5, "recipe_crafted 发射 5 次")
	Mc.events.off(sub)
	var gi := GrabbedItemStackView.get_instance()
	gi.grab(_ist(&"minecraft:stick", 9))
	var craft_view: InventoryView = screen.get_node("Craft")
	assert_true(screen.apply_drag_distribute(craft_view, [0, 1, 2], false), "左键拖 3 格均分")
	assert_eq(screen._craft.get_slot(0).count, 3, "格 0 = 3")
	assert_eq(screen._craft.get_slot(1).count, 3, "格 1 = 3")
	assert_eq(screen._craft.get_slot(2).count, 3, "格 2 = 3")
	assert_null(GrabbedItemStackView.grabbed_stack, "9 均分 3 格后光标空")
	gi.grab(_ist(&"minecraft:coal", 5))
	assert_true(screen.apply_drag_distribute(craft_view, [3, 4, 5], true), "右键拖 3 格每格放 1")
	assert_eq(screen._craft.get_slot(3).count, 1, "格 3 = 1")
	assert_eq(screen._craft.get_slot(4).count, 1, "格 4 = 1")
	assert_eq(screen._craft.get_slot(5).count, 1, "格 5 = 1")
	assert_eq(GrabbedItemStackView.grabbed_stack.count, 2, "光标余 2")
	gi.update_stack(null)
	Mc.hud.close(screen)

func test_03_enchanting_table_bookshelves_offers_and_apply() -> void:
	var pos := Vector3i(8, 70, 8)
	assert_true(Mc.world.edit(pos, Mc.blocks.state(&"minecraft:enchanting_table"), &"pack"), "置附魔台")
	var placed := 0
	for dy in range(2):
		for dx in range(-2, 3):
			for dz in range(-2, 3):
				if maxi(absi(dx), absi(dz)) != 2:
					continue
				if placed >= 15:
					break
				Mc.world.edit(pos + Vector3i(dx, dy, dz), Mc.blocks.state(&"minecraft:bookshelf"), &"pack")
				placed += 1
	await _ticks(2)
	_player.set("_xp_level", 30)
	var screen: Control = Mc.hud._open_screen(&"enchanting", _player, pos)
	assert_not_null(screen, "打开附魔台屏")
	await get_tree().process_frame
	assert_eq(int(screen.get("_bookshelves")), 15, "检测到周围 15 书架")
	screen._item_inv.set_slot(0, Mc.items.stack(&"minecraft:iron_sword", 1))
	screen._lapis_inv.set_slot(0, Mc.items.stack(&"minecraft:lapis_lazuli", 5))
	await get_tree().process_frame
	var btn2: Button = screen.get_node("Offer2")
	assert_false(btn2.disabled, "30 级 + 5 青金石 → 第 3 档可点")
	var lv_before := _player.xp_level
	assert_true(screen.apply_offer_index(2), "执行第 3 档附魔")
	assert_lt(_player.xp_level, lv_before, "扣除经验等级")
	assert_eq(screen._lapis_inv.get_slot(0).count, 2, "青金石 5 → 2")
	var res_sword: McStack = screen._item_inv.get_slot(0)
	assert_true(res_sword.data.has("enchants") and not (res_sword.data["enchants"] as Dictionary).is_empty(),
		"剑已写入附魔")
	Mc.hud.close(screen)
	await get_tree().process_frame
	assert_eq(_player.inventory.count_of(&"minecraft:iron_sword"), 1, "关屏后附魔剑回包")
	assert_eq(_player.inventory.count_of(&"minecraft:lapis_lazuli"), 2, "关屏后余青金石回包")

func test_03b_enchanting_offers_show_translated_names() -> void:
	var pos := Vector3i(8, 70, 8)
	assert_true(Mc.world.edit(pos, Mc.blocks.state(&"minecraft:enchanting_table"), &"pack"), "置附魔台")
	await _ticks(2)
	_player.set("_xp_level", 30)
	var screen: Control = Mc.hud._open_screen(&"enchanting", _player, pos)
	assert_not_null(screen, "打开附魔台屏")
	await get_tree().process_frame
	screen._item_inv.set_slot(0, Mc.items.stack(&"minecraft:iron_sword", 1))
	screen._lapis_inv.set_slot(0, Mc.items.stack(&"minecraft:lapis_lazuli", 9))
	await get_tree().process_frame
	var offers: Array = screen.get("_offers")
	assert_eq(offers.size(), 3, "三档报价就位")
	var checked := 0
	for i in range(mini(offers.size(), 3)):
		var btn: Button = screen.get_node("Offer%d" % i)
		assert_false(btn.disabled, "30 级 + 9 青金石 → 第 %d 档可点" % (i + 1))
		var ench: Dictionary = (offers[i] as Dictionary).get("enchants", {})
		for id_v: Variant in ench.keys():
			var id := String(id_v)
			var key := "enchantment.minecraft.%s" % id
			var want := String(TranslationServer.translate(key))
			assert_ne(want, key, "语言表里有 %s" % key)
			assert_true(btn.text.contains(want), "第 %d 档报价显示译名「%s」（实际 %s）" % [i + 1, want, btn.text])
			assert_false(btn.text.contains("%s %d" % [id, int(ench[id_v])]),
				"第 %d 档报价不露原始 id（实际 %s）" % [i + 1, btn.text])
			checked += 1
	assert_gt(checked, 0, "至少核对了一条附魔名")

func test_04_anvil_rename_merge_and_xp_spend() -> void:
	var pos := Vector3i(6, 70, 6)
	assert_true(Mc.world.edit(pos, Mc.blocks.state(&"minecraft:anvil"), &"pack"), "置铁砧")
	await _ticks(1)
	_player.set("_xp_level", 20)
	var screen: Control = Mc.hud._open_screen(&"anvil", _player, pos)
	assert_not_null(screen, "打开铁砧屏")
	await get_tree().process_frame
	screen._left_inv.set_slot(0, Mc.items.stack(&"minecraft:wooden_sword", 1,
		{"enchants": {"sharpness": 2}}))
	screen._right_inv.set_slot(0, Mc.items.stack(&"minecraft:wooden_sword", 1,
		{"enchants": {"sharpness": 2}}))
	var ne: LineEdit = screen.get_node("NameEdit")
	ne.text = "勇者之剑"
	ne.text_changed.emit("勇者之剑")
	await get_tree().process_frame
	assert_false(screen._out_inv.get_slot(0).is_empty(), "预览结果就位")
	assert_true(screen.apply_anvil(), "点击锻造成功")
	assert_lt(_player.xp_level, 20, "扣除锻造经验级")
	var found_sword: McStack = null
	for i in range(36):
		var st := _player.inventory.get_slot(i)
		if st.item_id == &"minecraft:wooden_sword":
			found_sword = st
			break
	assert_not_null(found_sword, "背包收到锻造剑")
	if found_sword != null:
		assert_eq(String(found_sword.data.get("custom_name", "")), "勇者之剑", "改名生效")
		assert_eq(int((found_sword.data.get("enchants", {}) as Dictionary).get("sharpness", 0)), 3,
			"同名附魔 2+2 → 3")
	Mc.hud.close(screen)

func test_05_grindstone_disenchant_and_xp_refund() -> void:
	var pos := Vector3i(5, 70, 6)
	assert_true(Mc.world.edit(pos, Mc.blocks.state(&"minecraft:grindstone"), &"pack"), "置砂轮")
	await _ticks(1)
	var screen: Control = Mc.hud._open_screen(&"grindstone", _player, pos)
	assert_not_null(screen, "打开砂轮屏")
	await get_tree().process_frame
	screen._a_inv.set_slot(0, Mc.items.stack(&"minecraft:iron_sword", 1,
		{"enchants": {"sharpness": 3, "unbreaking": 2}}))
	await get_tree().process_frame
	assert_false(screen._out_inv.get_slot(0).is_empty(), "祛魔预览就位")
	var xp0 := _player.xp_points
	assert_true(screen.apply_grindstone(), "执行祛魔成功")
	assert_gt(_player.xp_points, xp0, "返还经验生效")
	var out_s: McStack = null
	for i in range(36):
		var st := _player.inventory.get_slot(i)
		if st.item_id == &"minecraft:iron_sword":
			out_s = st
			break
	assert_not_null(out_s, "背包收到祛魔后铁剑")
	if out_s != null:
		assert_false(out_s.data.has("enchants"), "非诅咒附魔已清除")
	Mc.hud.close(screen)

func test_05b_grindstone_take_output_then_close_same_frame() -> void:
	var pos := Vector3i(5, 70, 6)
	assert_true(Mc.world.edit(pos, Mc.blocks.state(&"minecraft:grindstone"), &"pack"), "置砂轮")
	await _ticks(1)
	var screen: Control = Mc.hud._open_screen(&"grindstone", _player, pos)
	assert_not_null(screen, "打开砂轮屏")
	await get_tree().process_frame
	screen._a_inv.set_slot(0, Mc.items.stack(&"minecraft:iron_sword", 1,
		{"enchants": {"sharpness": 3, "unbreaking": 2}}))
	await get_tree().process_frame
	assert_false(screen._out_inv.get_slot(0).is_empty(), "祛魔预览就位")
	var xp0 := _player.xp_points
	var out_view: InventoryView = screen.get_node("Output")
	out_view._grab_stack(0, 1)
	Mc.hud.close(screen)
	await get_tree().process_frame
	assert_eq(_player.inventory.count_of(&"minecraft:iron_sword"), 1, "只拿到产出，附魔原剑不退回")
	var out_s: McStack = null
	for i in range(36):
		var st := _player.inventory.get_slot(i)
		if st.item_id == &"minecraft:iron_sword":
			out_s = st
			break
	if out_s != null:
		assert_false(out_s.data.has("enchants"), "背包里的是祛魔后的剑")
	assert_gt(_player.xp_points, xp0, "关屏时结算照常返还经验")

func test_06_brewing_stand_runtime_ticks_and_hud() -> void:
	var pos := Vector3i(4, 70, 6)
	assert_true(Mc.world.edit(pos, Mc.blocks.state(&"minecraft:brewing_stand"), &"pack"), "置酿造台")
	await _ticks(2)
	var inv := Mc.world.get_container(pos)
	assert_not_null(inv, "酿造台 5 槽持久容器")
	inv.set_slot(0, Mc.items.stack(&"minecraft:potion", 1, {"potion": "water"}))
	inv.set_slot(3, Mc.items.stack(&"minecraft:nether_wart", 1))
	inv.set_slot(4, Mc.items.stack(&"minecraft:blaze_powder", 2))
	var screen: Control = Mc.hud._open_screen(&"brewing", inv, pos)
	assert_not_null(screen, "打开酿造台屏")
	for _i in range(402):
		Mc.world._brewing.tick()
	screen._refresh_bars()
	assert_eq(String(inv.get_slot(0).data.get("potion", "")), "awkward", "400 刻后水瓶酿成粗制药水")
	assert_eq(int(Mc.world.get_block_data(pos).get("fuel", 0)), 19, "烈焰粉燃料持久余 19")
	assert_gt((screen.get_node("FuelBar") as Range).ratio, 0.5, "燃料条更新")
	Mc.hud.close(screen)

func test_06b_brewing_fuel_slot_only_takes_blaze_powder() -> void:
	var pos := Vector3i(4, 70, 8)
	assert_true(Mc.world.edit(pos, Mc.blocks.state(&"minecraft:brewing_stand"), &"pack"), "置酿造台")
	await _ticks(2)
	var inv := Mc.world.get_container(pos)
	assert_not_null(inv, "酿造台 5 槽容器")
	var screen: Control = Mc.hud._open_screen(&"brewing", inv, pos)
	assert_not_null(screen, "打开酿造台屏")
	var fuel: InventoryView = screen.get_node("Fuel")
	assert_false(fuel.inventory.matches_entry_filter(_ist(&"minecraft:coal"), Vector2.ZERO), "燃料槽拒收煤")
	assert_false(fuel.inventory.matches_entry_filter(_ist(&"minecraft:blaze_rod"), Vector2.ZERO), "燃料槽拒收烈焰棒")
	assert_false(fuel.inventory.matches_entry_filter(_ist(&"minecraft:potion", 1, {"potion": "water"}), Vector2.ZERO),
		"燃料槽拒收水瓶")
	assert_true(fuel.inventory.matches_entry_filter(_ist(&"minecraft:blaze_powder"), Vector2.ZERO), "燃料槽收烈焰粉")
	var bottle: InventoryView = screen.get_node("Bottle0")
	assert_true(bottle.inventory.matches_entry_filter(_ist(&"minecraft:potion", 1, {"potion": "water"}), Vector2.ZERO),
		"瓶槽仍收水瓶（过滤只挂在燃料槽）")
	Mc.hud.close(screen)

func test_07_hopper_dispenser_dropper_chest_skins() -> void:
	var cases := [
		[&"minecraft:chest", &"chest", 27, "java_desktop/chest"],
		[&"minecraft:hopper", &"hopper", 5, "java_desktop/hopper"],
		[&"minecraft:dispenser", &"dispenser", 9, "java_desktop/dispenser"],
		[&"minecraft:dropper", &"dropper", 9, "java_desktop/dropper"],
	]
	for idx in range(cases.size()):
		var row: Array = cases[idx]
		var pos := Vector3i(2 + idx, 70, 4)
		assert_true(Mc.world.edit(pos, Mc.blocks.state(row[0]), &"pack"), "放置 %s" % row[0])
		await _ticks(1)
		var def := Mc.blocks.get_def(row[0])
		assert_eq(def.screen, row[1], "%s screen 绑定" % row[0])
		var inv := Mc.world.get_container(pos)
		assert_eq(inv.size, int(row[2]), "%s 槽数" % row[0])
		var scr: Control = Mc.hud._open_screen(def.screen, inv, pos)
		assert_not_null(scr, "打开 %s 屏" % row[1])
		assert_true(scr.scene_file_path.contains(String(row[3])),
			"%s 走桌面皮肤（%s）" % [row[1], scr.scene_file_path])
		Mc.hud.close(scr)

func test_08_desktop_shift_quick_transfer_craft_real_signal_path() -> void:
	var had_action := InputMap.has_action(&"inventory_more")
	if not had_action:
		InputMap.add_action(&"inventory_more")
	var crafted := [0]
	var sub := Mc.events.on(&"recipe_crafted", func(_r, _c) -> void: crafted[0] += 1)
	var screen: Control = Mc.hud._open_screen(&"crafting", _player)
	await get_tree().process_frame
	assert_null(screen.get_node_or_null("QuickBtn"), "桌面端不显示触屏快移按钮")
	assert_null(screen.get_node_or_null("CraftAllBtn"), "桌面端不显示触屏全合按钮")
	screen._craft.set_slot(0, Mc.items.stack(&"minecraft:oak_log", 5))
	await get_tree().process_frame
	var res_view: InventoryView = screen.get_node("Result")
	var sv: ItemStackView = res_view.get_item_view_at_position(0, 0)
	assert_not_null(sv, "多份材料结果格视图就位")
	Input.action_press(&"inventory_more")
	res_view._quick_transfer_anywhere(sv)
	await get_tree().process_frame
	await get_tree().process_frame
	Input.action_release(&"inventory_more")
	assert_eq(_player.inventory.count_of(&"minecraft:oak_planks"), 20,
		"真实 Shift 快捷转移信号链：5 原木精准合 20 木板（不多刷不漏扣）")
	assert_true(screen._craft.get_slot(0).is_empty(), "5 原木全部消耗完")
	assert_eq(crafted[0], 5, "recipe_crafted 精准 5 次")
	crafted[0] = 0
	screen._craft.set_slot(0, Mc.items.stack(&"minecraft:oak_log", 1))
	await get_tree().process_frame
	var sv2: ItemStackView = res_view.get_item_view_at_position(0, 0)
	assert_not_null(sv2, "单份材料结果格视图就位")
	Input.action_press(&"inventory_more")
	res_view._quick_transfer_anywhere(sv2)
	await get_tree().process_frame
	await get_tree().process_frame
	Input.action_release(&"inventory_more")
	assert_eq(_player.inventory.count_of(&"minecraft:oak_planks"), 24,
		"单份 Shift 转移后 _recipe 为空零崩溃且精准 +4 木板")
	assert_eq(crafted[0], 1, "单份发射 1 次 recipe_crafted")
	crafted[0] = 0
	for i in range(36):
		_player.inventory.set_slot(i, Mc.items.stack(&"minecraft:stick", 64))
	screen._craft.set_slot(0, Mc.items.stack(&"minecraft:oak_log", 3))
	await get_tree().process_frame
	var sv3: ItemStackView = res_view.get_item_view_at_position(0, 0)
	assert_not_null(sv3, "满包场景结果格视图就位")
	Input.action_press(&"inventory_more")
	res_view._quick_transfer_anywhere(sv3)
	await get_tree().process_frame
	await get_tree().process_frame
	Input.action_release(&"inventory_more")
	assert_eq(screen._craft.get_slot(0).count, 3, "满包 Shift 转移失败不扣原料")
	assert_eq(crafted[0], 0, "满包 Shift 转移失败不误发 recipe_crafted")
	Mc.events.off(sub)
	Mc.hud.close(screen)

func _handler_takes(fn: Callable, provided: int) -> bool:
	var script: Script = (fn.get_object() as Object).get_script()
	while script != null:
		for m: Dictionary in script.get_script_method_list():
			if StringName(String(m["name"])) == fn.get_method():
				var total := (m["args"] as Array).size()
				return provided >= total - (m["default_args"] as Array).size() and provided <= total
		script = script.get_base_script()
	return false

func _signal_arity(obj: Object, sig_name: StringName) -> int:
	var script: Script = obj.get_script()
	while script != null:
		for s: Dictionary in script.get_script_signal_list():
			if StringName(String(s["name"])) == sig_name:
				return (s["args"] as Array).size()
		script = script.get_base_script()
	return ((ClassDB.class_get_signal(obj.get_class(), sig_name).get("args", []) as Array)).size()

func test_09_view_gui_input_handlers_match_signal_arity_and_arm_drag() -> void:
	var screen: Control = Mc.hud._open_screen(&"inventory", _player)
	await get_tree().process_frame
	for v: Node in screen.find_children("*", "InventoryView", true, false):
		var view := v as InventoryView
		for sig: Signal in [view.gui_input, view.item_stack_gui_input]:
			for cb: Dictionary in sig.get_connections():
				var fn := cb["callable"] as Callable
				var provided := _signal_arity(view, sig.get_name()) + fn.get_bound_arguments_count()
				assert_true(_handler_takes(fn, provided),
					"%s.%s → %s：信号给 %d 个实参，形参数对不上" % [view.name, sig.get_name(), fn.get_method(), provided])
	var gi := GrabbedItemStackView.get_instance()
	gi.grab(_ist(&"minecraft:stick", 9))
	var main := screen.get_node("Main") as InventoryView
	var press := InputEventMouseButton.new()
	press.button_index = MOUSE_BUTTON_LEFT
	press.pressed = true
	press.position = main.cell_position_to_global(Vector2(0, 0), true) + Vector2(4, 4)
	press.global_position = press.position
	main.gui_input.emit(press)
	assert_true(bool(screen.get("_drag_active")),
		"抓着物品按下背包格即进入拖拽分配（gui_input 实参对得上才到得了）")
	assert_eq((screen.get("_drag_cells") as Array).size(), 1, "按下记 1 格")
	var release := InputEventMouseButton.new()
	release.button_index = MOUSE_BUTTON_LEFT
	release.pressed = false
	release.position = press.position
	release.global_position = press.position
	main.gui_input.emit(release)
	assert_false(bool(screen.get("_drag_active")), "松开结束拖拽")
	gi.update_stack(null)
	Mc.hud.close(screen)
