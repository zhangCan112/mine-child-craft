extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _VillagerRaid := preload("res://mc_engine/internal/villager_raid.gd")
const _Ops := preload("res://mc_engine/internal/container_ops.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const VANILLA := "res://packs/vanilla"
const HERO := &"minecraft:hero_of_the_village"

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))

func after_each() -> void:
	_WorldReset.reset_all(self)

func test_trades_table_lookup() -> void:
	var lv1 := _VillagerRaid.trades_for(&"farmer", 1)
	assert_eq(lv1.size(), 2, "farmer 1 级两档交易")
	var lv2 := _VillagerRaid.trades_for(&"farmer", 2)
	assert_eq(lv2.size(), 1, "farmer 2 级一档交易")
	assert_true(_VillagerRaid.trades_for(&"farmer", 3).is_empty(), "3 级未解锁 → 空")
	assert_true(_VillagerRaid.trades_for(&"weaponsmith", 1).size() == 1, "weaponsmith 1 级一档")
	assert_true(_VillagerRaid.trades_for(&"no_such_prof", 1).is_empty(), "未知职业 → 空")
	var t := lv1[0]
	assert_eq(StringName(String((t as Dictionary)["buy"][0])), &"minecraft:wheat", "buy[0] = 小麦")
	assert_eq(int((t as Dictionary)["buy"][1]), 20, "buy[1] = 20")
	assert_eq(StringName(String((t as Dictionary)["sell"][0])), &"minecraft:bread", "sell[0] = 面包")
	assert_eq(int((t as Dictionary)["max_uses"]), 16, "max_uses = 16")
	assert_eq(int((t as Dictionary)["xp"]), 2, "xp = 2")

func test_execute_trade_restock_and_limits() -> void:
	var p := McPlayer.new()
	add_child_autofree(p)
	var v := _make_villager()
	var out_of_range := _VillagerRaid.execute_trade(p, v, 5)
	assert_false(bool(out_of_range["ok"]), "越界档位拒绝")
	assert_eq(String(out_of_range["reason"]), "no_trade")
	_give(p, &"minecraft:wheat", 40)
	var res := _VillagerRaid.execute_trade(p, v, 0)
	assert_true(bool(res["ok"]), "小麦换面包成功")
	assert_eq(p.inventory.count_of(&"minecraft:wheat"), 20, "扣 20 小麦")
	assert_eq(p.inventory.count_of(&"minecraft:bread"), 6, "发 6 面包")
	assert_eq(int(v.data["trade_uses"]), 1, "uses 递增")
	assert_eq(int(v.data["trade_xp"]), 2, "xp 记账")
	v.data["trade_uses"] = 16
	var capped := _VillagerRaid.execute_trade(p, v, 0)
	assert_false(bool(capped["ok"]), "达 max_uses 拒绝")
	assert_eq(String(capped["reason"]), "max_uses")
	assert_eq(p.inventory.count_of(&"minecraft:wheat"), 20, "拒绝交易不扣货")
	_VillagerRaid.restock(v)
	assert_eq(int(v.data["trade_uses"]), 0, "restock 清空 uses")
	var again := _VillagerRaid.execute_trade(p, v, 0)
	assert_true(bool(again["ok"]), "restock 后恢复交易")
	assert_eq(p.inventory.count_of(&"minecraft:wheat"), 0, "小麦耗尽")
	var broke := _VillagerRaid.execute_trade(p, v, 0)
	assert_false(bool(broke["ok"]), "小麦不足拒绝")
	assert_eq(String(broke["reason"]), "missing_buy")
	assert_eq(int(v.data["trade_xp"]), 4, "两次成交 xp 累计 4")

func test_trade_xp_levels_up_and_hero_discount() -> void:
	var p := McPlayer.new()
	add_child_autofree(p)
	var v := _make_villager()
	_give(p, &"minecraft:wheat", 200)
	for i in 5:
		var res := _VillagerRaid.execute_trade(p, v, 0)
		assert_true(bool(res["ok"]), "第 %d 次交易成功" % (i + 1))
	assert_eq(int(v.data["trade_xp"]), 10, "5 次 × xp 2 累计 10")
	assert_eq(int(v.data["level"]), 2, "xp 达阈值 → 升 2 级")
	_give(p, &"minecraft:apple", 8)
	var golden := _VillagerRaid.execute_trade(p, v, 0)
	assert_true(bool(golden["ok"]), "2 级档位苹果换金胡萝卜")
	assert_eq(p.inventory.count_of(&"minecraft:apple"), 4, "扣 4 苹果")
	assert_eq(p.inventory.count_of(&"minecraft:golden_carrot"), 3, "发 3 金胡萝卜")
	p.add_effect(HERO, 100, 0)
	var hero := _VillagerRaid.execute_trade(p, v, 0)
	assert_true(bool(hero["ok"]), "持英雄效果继续交易")
	assert_eq(p.inventory.count_of(&"minecraft:apple"), 1, "4 − floor(4 × 0.3) = 扣 3 苹果")
	assert_eq(p.inventory.count_of(&"minecraft:golden_carrot"), 6, "英雄折扣再发 3")

func test_raid_waves_victory_and_hero() -> void:
	_put_column()
	var p := McPlayer.new()
	add_child_autofree(p)
	Mc.game.player = p
	var raid := _VillagerRaid.start_raid(Vector3i(8, 1, 8), 1)
	assert_true(bool(raid["active"]), "袭击启动")
	assert_eq(int(raid["wave"]), 0, "首波")
	assert_eq(int(raid["wave_total"]), 3, "共 3 波")
	assert_eq((raid["raiders"] as Array).size(), 4, "首波 3 僵尸 + 1 骷髅")
	_free_raiders(raid)
	_VillagerRaid.step_raid(raid)
	assert_eq(int(raid["wave"]), 1, "清空首波 → 推进第二波")
	assert_eq((raid["raiders"] as Array).size(), 6, "第二波 3+2+1")
	_free_raiders(raid)
	_VillagerRaid.step_raid(raid)
	assert_eq(int(raid["wave"]), 2, "清空第二波 → 推进第三波")
	assert_eq((raid["raiders"] as Array).size(), 7, "第三波 4+2+1")
	_free_raiders(raid)
	_VillagerRaid.step_raid(raid)
	assert_true(bool(raid["victory"]), "全波清空 → victory")
	assert_false(bool(raid["active"]), "状态机关闭")
	assert_false(bool(raid["defeat"]))
	assert_true(_effects_has(p, HERO), "胜出授 hero_of_the_village")
	_VillagerRaid.step_raid(raid)
	assert_true(bool(raid["victory"]), "关闭后再 step 不复活")

func test_raid_defeat_when_village_falls() -> void:
	_put_column()
	if not Mc.entities._defs.has(&"minecraft:villager"):
		var def := McEntityDef.new()
		def.id = &"minecraft:villager"
		def.kind = &"mob"
		def.category = &"passive"
		def.despawns = false
		Mc.entities._loading_id = FX.DEF_OWNER
		Mc.entities.register(def)
		Mc.entities._loading_id = &""
	var villager := Mc.entities.spawn(&"minecraft:villager", Vector3(8.5, 1, 8.5))
	assert_not_null(villager, "村民生成")
	if villager == null:
		return
	var raid := _VillagerRaid.start_raid(Vector3i(8, 1, 8), 1)
	assert_eq(int(raid["villager_total"]), 1, "start_raid 记录村民数")
	villager.despawn(false)
	_VillagerRaid.step_raid(raid)
	assert_true(bool(raid["defeat"]), "村民尽灭 → defeat")
	assert_false(bool(raid["active"]))
	assert_false(bool(raid["victory"]))

func test_raid_raiders_land_on_surface_not_inside_terrain_or_air() -> void:
	_put_column()
	var stone := Mc.blocks.state(&"minecraft:stone")
	Mc.world.fill(Vector3i(0, 0, 0), Vector3i(16, 1, 16), stone)
	Mc.world.fill(Vector3i(14, 1, 8), Vector3i(1, 40, 1), stone)
	var raid := _VillagerRaid.start_raid(Vector3i(8, 30, 8), 1)
	var raiders: Array = raid["raiders"]
	assert_eq(raiders.size(), 4, "首波 4 名袭击者")
	if raiders.size() < 2:
		return
	var hill: McEntity = raiders[0]
	var air: McEntity = raiders[1]
	assert_eq(Vector3i(hill.global_position.floor()), Vector3i(14, 41, 8), "山体里的落点抬到山顶")
	assert_eq(Vector3i(air.global_position.floor()), Vector3i(14, 1, 10), "空中的落点落到地面")

func test_container_ops_shift_split_drag_craft() -> void:
	var src := McInventory.new(4)
	var dst := McInventory.new(4)
	src.set_slot(0, Mc.items.stack(&"minecraft:dirt", 64))
	dst.set_slot(0, Mc.items.stack(&"minecraft:dirt", 10))
	var moved := _Ops.shift_transfer(src, 0, dst)
	assert_eq(moved, 64, "整堆 64 尽量叠入")
	assert_true(src.get_slot(0).is_empty(), "源槽清空")
	assert_eq(dst.get_slot(0).count, 64, "同 id 先叠满")
	assert_eq(dst.get_slot(1).count, 10, "余量落空槽")

	var inv := McInventory.new(2)
	inv.set_slot(0, Mc.items.stack(&"minecraft:dirt", 7))
	var took := _Ops.split_half(inv, 0)
	assert_eq(took.count, 4, "奇数栈 7 → 拿 4")
	assert_eq(took.item_id, &"minecraft:dirt", "半堆同 id")
	assert_eq(inv.get_slot(0).count, 3, "槽中留 3")

	var grid_inv := McInventory.new(6)
	var slots: Array[int] = [0, 1, 2]
	var rest := _Ops.drag_distribute(Mc.items.stack(&"minecraft:dirt", 10), grid_inv, slots)
	assert_eq(rest.count, 1, "左键 10 分 3 格 → 余 1")
	assert_eq(grid_inv.get_slot(0).count, 3, "均分 3")
	assert_eq(grid_inv.get_slot(1).count, 3, "均分 3")
	assert_eq(grid_inv.get_slot(2).count, 3, "均分 3")
	var rest2 := _Ops.drag_distribute(Mc.items.stack(&"minecraft:dirt", 10), grid_inv, slots, true)
	assert_eq(rest2.count, 7, "右键每格 1 → 余 7")
	assert_eq(grid_inv.get_slot(0).count, 4, "右键叠加 +1")
	assert_eq(grid_inv.get_slot(1).count, 4, "右键叠加 +1")
	assert_eq(grid_inv.get_slot(2).count, 4, "右键叠加 +1")

	var grid: Array[McStack] = []
	grid.append(Mc.items.stack(&"minecraft:oak_log", 4))
	grid.append(McStack.new())
	grid.append(McStack.new())
	grid.append(McStack.new())
	var target := McInventory.new(4)
	var crafted := _Ops.shift_craft_all(grid, 2, target)
	assert_eq(crafted, 4, "4 原木逐次匹配合成 4 次")
	assert_eq(target.count_of(&"minecraft:oak_planks"), 16, "4 × 4 = 16 木板")
	assert_true(grid[0].is_empty(), "合成格耗尽")

func test_vanilla_use_entity_hooks_registered_and_reset() -> void:
	_put_column()
	var p := McPlayer.new()
	add_child_autofree(p)
	Mc.game.player = p
	var cb := Mc.hooks.get_hook(&"use_entity")
	assert_true(cb.is_valid(), "vanilla 加载 → use_entity 已注册")
	var wolf := Mc.entities.spawn(&"minecraft:wolf", Vector3(4.5, 0.1, 4.5))
	assert_not_null(wolf)
	if wolf != null:
		wolf.data["tamed"] = true
		var empty := Mc.items.stack(&"", 0)
		assert_true(bool(cb.call(p, wolf, empty)), "空手右键已驯服宠物 → 消费")
		assert_true(bool(wolf.data["sitting"]), "坐下切换")
		assert_true(bool(cb.call(p, wolf, empty)), "再次右键消费")
		assert_false(bool(wolf.data["sitting"]), "再按起身")
	var pig := Mc.entities.spawn(&"minecraft:pig", Vector3(6.5, 0.1, 4.5))
	assert_not_null(pig)
	if pig != null:
		p.inventory.set_slot(0, Mc.items.stack(&"minecraft:carrot", 2))
		assert_true(bool(cb.call(p, pig, p.inventory.get_slot(0))), "手持食物喂动物 → 消费")
		assert_eq(int(pig.data["love"]), 600, "喂食进入繁殖态")
		assert_eq(p.inventory.get_slot(0).count, 1, "胡萝卜 −1")
	var horse := Mc.entities.spawn(&"minecraft:horse", Vector3(8.5, 0.1, 4.5))
	assert_not_null(horse)
	if horse != null:
		assert_true(bool(cb.call(p, horse, Mc.items.stack(&"", 0))), "右键可骑乘生物 → 消费")
		assert_eq(p.vehicle, horse, "player.mount(entity) 生效")
	var door_pos := Vector3i(4, 0, 4)
	assert_true(Mc.world.edit(door_pos, Mc.blocks.state(&"minecraft:oak_door"), &"generation"))
	var use_block := Mc.hooks.get_hook(&"use_block")
	assert_true(use_block.is_valid(), "use_block 链式钩子已注册")
	assert_true(bool(use_block.call(door_pos, Mc.world.get_block(door_pos), null, null)),
		"M5 链先调 M3 前赢家 → 门被消费")
	assert_true(bool(Mc.world.get_block(door_pos).get_prop(&"open")), "门已开（M3 行为经链保留）")
	assert_true(Mc.packs.unload(&"vanilla"))
	assert_false(Mc.hooks.get_hook(&"use_entity").is_valid(), "卸载后 use_entity 干净 reset")
	assert_false(Mc.hooks.get_hook(&"use_block").is_valid(), "卸载后 use_block 干净 reset")
	assert_false(Mc.hooks.get_hook(&"use_item").is_valid(), "卸载后 use_item 干净 reset")
	assert_false(Mc.hooks.get_hook(&"random_tick").is_valid(), "卸载后 random_tick 干净 reset")

func _make_villager() -> McEntity:
	var v := McEntity.new()
	v.def = McEntityDef.new()
	add_child_autofree(v)
	v.data["profession"] = "farmer"
	v.data["level"] = 1
	v.data["trade_uses"] = 0
	v.data["trade_xp"] = 0
	return v

func _give(p: McPlayer, id: StringName, n: int) -> void:
	var left := n
	while left > 0:
		var batch := mini(left, 64)
		var put := batch - p.inventory.add(Mc.items.stack(id, batch))
		if put <= 0:
			break
		left -= put

func _effects_has(p: McPlayer, id: StringName) -> bool:
	for eff_v: Variant in p.get_effects():
		if StringName(String((eff_v as Dictionary).get("id", ""))) == id:
			return true
	return false

func _put_column() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func _free_raiders(raid: Dictionary) -> void:
	for v: Variant in raid.get("raiders", []):
		if v != null and is_instance_valid(v) and v is McEntity:
			(v as McEntity).despawn(false)
	raid["raiders"] = []
