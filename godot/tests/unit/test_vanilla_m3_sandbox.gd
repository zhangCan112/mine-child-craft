extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const VANILLA := "res://packs/vanilla"

const NEW_BLOCKS: Array[StringName] = [
	&"minecraft:oak_slab", &"minecraft:oak_stairs", &"minecraft:oak_fence", &"minecraft:oak_door",
	&"minecraft:oak_trapdoor", &"minecraft:ladder", &"minecraft:fire", &"minecraft:cactus",
	&"minecraft:powder_snow",
]
const NEW_ITEMS: Array[StringName] = [
	&"minecraft:flint_and_steel", &"minecraft:bucket", &"minecraft:water_bucket",
	&"minecraft:lava_bucket",
]

var _player: McPlayer = null
var _rule_handle: int = -1
var _extra_rules: Dictionary = {}

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func after_each() -> void:
	if _rule_handle > 0:
		Mc.hooks.reset(_rule_handle)
	_rule_handle = -1
	_extra_rules = {}
	Mc.game.player = null
	_player = null
	_WorldReset.reset_all(self)
	Mc.world._columns.clear()

func _player_ready() -> McPlayer:
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.global_position = Vector3(4.5, 0, 7.5)
	Mc.game.player = _player
	return _player

func _override_rules(table: Dictionary) -> void:
	_extra_rules = table
	var base := Mc.hooks.get_hook(&"rule")
	_rule_handle = Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		if _extra_rules.has(name):
			return _extra_rules[name]
		return base.call(name, d) if base.is_valid() else d, -5)

func _set_block(pos: Vector3i, id: StringName, props: Dictionary = {}) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id, props), &"generation"),
		"预置 " + String(id) + " @ " + str(pos))

func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	var guard := 0
	while Mc.clock.tick_count < target and guard < n * 180:
		guard += 1
		await get_tree().physics_frame

func _find_entity(id: StringName) -> McEntity:
	for e in Mc.entities.all():
		if e.def != null and e.def.id == id:
			return e
	return null

func _top_hit(pos: Vector3i) -> McRayHit:
	var h := McRayHit.new()
	h.hit_kind = &"block"
	h.block_pos = pos
	h.block = Mc.world.get_block(pos)
	h.normal = Vector3(0, 1, 0)
	var eye := _player.eye_pos()
	var face := Vector3(pos) + Vector3(0.5, 1.0, 0.5)
	var dir := face - eye
	h.position = (eye + dir.normalized() * 3.0) if dir.length() > 0.001 else face
	return h

func test_m3_blocks_and_items_registered() -> void:
	for id in NEW_BLOCKS:
		assert_true(Mc.blocks.has(id), String(id) + " 已注册")
	for id in NEW_ITEMS:
		assert_true(Mc.items.has(id), String(id) + " 已注册")
	var door := Mc.blocks.get_def(&"minecraft:oak_door")
	assert_eq(door.render_kind, &"custom", "门 render_kind custom")
	assert_eq(door.hitbox, "door", "门 hitbox door")
	assert_eq(door.support, &"floor", "门 support floor")
	assert_true(door.properties.has(&"open"), "门有 open 属性")
	assert_eq(Mc.blocks.get_def(&"minecraft:oak_trapdoor").render_kind, &"custom")
	assert_eq(Mc.blocks.get_def(&"minecraft:oak_slab").hitbox, "slab")
	assert_eq(Mc.blocks.get_def(&"minecraft:oak_stairs").hitbox, "stairs")
	assert_eq(Mc.blocks.get_def(&"minecraft:oak_fence").hitbox, "fence")
	assert_eq(Mc.blocks.get_def(&"minecraft:ladder").hitbox, "ladder")
	assert_eq(Mc.blocks.get_def(&"minecraft:cactus").hitbox, "cactus")
	assert_eq(Mc.blocks.get_def(&"minecraft:fire").hitbox, "none")
	assert_eq(Mc.blocks.get_def(&"minecraft:powder_snow").hitbox, "none")
	assert_eq(Mc.blocks.get_def(&"minecraft:fire").light_emission, 15)
	assert_true(Mc.blocks.get_def(&"minecraft:fire").is_replaceable, "火可替换")
	assert_true(Mc.blocks.get_def(&"minecraft:ladder").tags.has(&"minecraft:climbable"), "梯子 climbable")
	assert_true(Mc.blocks.get_def(&"minecraft:sand").tags.has(&"minecraft:falling_blocks"), "沙 falling_blocks")
	assert_true(Mc.blocks.get_def(&"minecraft:gravel").tags.has(&"minecraft:falling_blocks"), "砾石 falling_blocks")
	assert_true(Mc.blocks.get_def(&"minecraft:fire").tags.has(&"minecraft:fire"), "火 fire tag")
	assert_true(Mc.blocks.get_def(&"minecraft:cactus").tags.has(&"minecraft:cactus"), "仙人掌 tag")
	assert_true(Mc.blocks.get_def(&"minecraft:powder_snow").tags.has(&"minecraft:powder_snow"), "细雪 tag")
	assert_true(Mc.entities._defs.has(&"minecraft:falling_block"), "falling_block 实体已登记")
	assert_true(Mc.entities._defs.has(&"minecraft:tnt"), "tnt 实体已登记")
	assert_eq(Mc.items.get_def(&"minecraft:flint_and_steel").durability, 64, "打火石耐久 64")
	assert_eq(Mc.items.get_def(&"minecraft:bucket").max_stack, 16, "空桶 max_stack 16")
	assert_eq(Mc.items.get_def(&"minecraft:water_bucket").max_stack, 1, "水桶 max_stack 1")
	assert_eq(Mc.items.get_def(&"minecraft:lava_bucket").max_stack, 1, "岩浆桶 max_stack 1")
	for placeable in [&"minecraft:oak_slab", &"minecraft:oak_stairs", &"minecraft:oak_fence",
			&"minecraft:oak_door", &"minecraft:oak_trapdoor", &"minecraft:ladder",
			&"minecraft:cactus", &"minecraft:powder_snow"]:
		assert_eq(Mc.items.get_def(placeable).place_block, placeable, String(placeable) + " place_block")
	for bare in [&"minecraft:flint_and_steel", &"minecraft:bucket", &"minecraft:water_bucket",
			&"minecraft:lava_bucket"]:
		assert_eq(Mc.items.get_def(bare).place_block, &"", String(bare) + " 非放块物品")

func test_door_trapdoor_flip_blocks_raycast() -> void:
	_player_ready()
	var door := Vector3i(4, 1, 4)
	_set_block(Vector3i(4, 0, 4), &"minecraft:stone")
	for wall in [Vector3i(4, 1, 1), Vector3i(4, 1, 7), Vector3i(1, 1, 4), Vector3i(7, 1, 4)]:
		_set_block(wall, &"minecraft:stone")
	_set_block(door, &"minecraft:oak_door")
	var rays: Array = [
		[Vector3(4.5, 1.5, 6.5), Vector3(0, 0, -1)],
		[Vector3(4.5, 1.5, 2.5), Vector3(0, 0, 1)],
		[Vector3(6.5, 1.5, 4.5), Vector3(-1, 0, 0)],
		[Vector3(2.5, 1.5, 4.5), Vector3(1, 0, 0)],
	]
	var closed: Array = []
	for r_v: Variant in rays:
		var r: Array = r_v
		if Mc.world.raycast(r[0], r[1], 8.0).block_pos == door:
			closed.append(true)
		else:
			closed.append(false)
	assert_eq(closed.filter(func(v: Variant) -> bool: return v).size(), 2,
		"关门恰挡一对轴线的射线")
	var flip := Mc.hooks.get_hook(&"use_block")
	assert_true(flip.call(door, Mc.world.get_block(door), _player, McStack.new()),
		"右键门返回 true")
	assert_true(bool(Mc.world.get_block(door).get_prop(&"open")), "门 open 翻转")
	var opened: Array = []
	for r_v: Variant in rays:
		var r2: Array = r_v
		if Mc.world.raycast(r2[0], r2[1], 8.0).block_pos == door:
			opened.append(true)
		else:
			opened.append(false)
	assert_eq(opened.filter(func(v: Variant) -> bool: return v).size(), 2,
		"开门后另一对轴线被挡（门板转向）")
	for i in range(4):
		assert_true(opened[i] != closed[i], "开合挡线互补（射线 %d）" % i)
	assert_true(flip.call(door, Mc.world.get_block(door), _player, McStack.new()), "再右键关门")
	assert_false(bool(Mc.world.get_block(door).get_prop(&"open")), "门已关回")
	var trap := Vector3i(8, 1, 8)
	_set_block(Vector3i(8, 0, 8), &"minecraft:stone")
	_set_block(trap, &"minecraft:oak_trapdoor")
	var down := Mc.world.raycast(Vector3(8.5, 2.5, 8.5), Vector3(0, -1, 0), 4.0)
	assert_eq(down.block_pos, trap, "关着的活板门挡垂直射线")
	assert_true(flip.call(trap, Mc.world.get_block(trap), _player, McStack.new()), "右键活板门")
	assert_true(bool(Mc.world.get_block(trap).get_prop(&"open")), "活板门 open 翻转")
	down = Mc.world.raycast(Vector3(8.5, 2.5, 8.5), Vector3(0, -1, 0), 4.0)
	assert_eq(down.block_pos, Vector3i(8, 0, 8), "开着的活板门穿透至地面")

func test_sand_gravity_spawns_falling_block() -> void:
	_player_ready()
	_set_block(Vector3i(4, 0, 5), &"minecraft:stone")
	_set_block(Vector3i(4, 1, 5), &"minecraft:stone")
	_set_block(Vector3i(4, 2, 5), &"minecraft:sand")
	var floor_body := StaticBody3D.new()
	floor_body.collision_layer = McEntities.LAYER_BLOCK
	var floor_shape := CollisionShape3D.new()
	var floor_box := BoxShape3D.new()
	floor_box.size = Vector3(1, 1, 1)
	floor_shape.shape = floor_box
	floor_body.add_child(floor_shape)
	floor_body.position = Vector3(4.5, 0.5, 5.5)
	add_child_autofree(floor_body)
	await get_tree().physics_frame
	Mc.world.edit(Vector3i(4, 1, 5), McBlockState.new(), &"pack")
	await _ticks(3)
	assert_true(Mc.world.get_block(Vector3i(4, 2, 5)).is_air(), "沙失支后本格转空气")
	var falling := _find_entity(&"minecraft:falling_block")
	assert_true(falling != null, "falling_block 实体已生成")
	if falling != null:
		assert_eq(falling.data.get("block_id"), &"minecraft:sand", "实体携带 block_id")
	var guard := 0
	while guard < 240 and Mc.world.get_block(Vector3i(4, 1, 5)).is_air():
		guard += 1
		await _ticks(1)
	assert_eq(Mc.world.get_block(Vector3i(4, 1, 5)).def_id, &"minecraft:sand", "落至新地面还原为沙")

func test_flint_ignites_tnt_explodes() -> void:
	var p := _player_ready()
	p.global_position = Vector3(4.5, 0, 14.5)
	_override_rules({"tnt_fuse_ticks": 3})
	_set_block(Vector3i(4, 0, 4), &"minecraft:stone")
	_set_block(Vector3i(4, 1, 4), &"minecraft:tnt")
	_set_block(Vector3i(6, 1, 4), &"minecraft:stone")
	_set_block(Vector3i(4, 1, 13), &"minecraft:stone")
	var use_block := Mc.hooks.get_hook(&"use_block")
	var flint := Mc.items.stack(&"minecraft:flint_and_steel", 1)
	assert_true(use_block.call(Vector3i(4, 1, 4), Mc.world.get_block(Vector3i(4, 1, 4)), p, flint),
		"打火石右键 TNT 消费本次使用")
	assert_true(Mc.world.get_block(Vector3i(4, 1, 4)).is_air(), "TNT 方块变空气")
	var tnt := _find_entity(&"minecraft:tnt")
	assert_true(tnt != null, "点燃 TNT 实体已生成")
	if tnt != null:
		assert_eq(int(tnt.data.get("fuse", -1)), 3, "引信来自 rule tnt_fuse_ticks")
	var guard := 0
	while guard < 120 and _find_entity(&"minecraft:tnt") != null:
		guard += 1
		await _ticks(1)
	assert_null(_find_entity(&"minecraft:tnt"), "引信走完实体销毁")
	await _ticks(2)
	assert_true(Mc.world.get_block(Vector3i(6, 1, 4)).is_air(), "爆炸波及 2 格外石头")
	assert_eq(Mc.world.get_block(Vector3i(4, 1, 13)).def_id, &"minecraft:stone", "8 格外石头幸存")

func test_flint_sets_fire_on_stone_top() -> void:
	var p := _player_ready()
	_set_block(Vector3i(12, 0, 4), &"minecraft:stone")
	var use_item := Mc.hooks.get_hook(&"use_item")
	assert_true(use_item.call(p, Mc.items.stack(&"minecraft:flint_and_steel", 1),
		_top_hit(Vector3i(12, 0, 4))), "打火石生火消费本次使用")
	assert_eq(Mc.world.get_block(Vector3i(12, 1, 4)).def_id, &"minecraft:fire", "石顶放上火")
	assert_false(use_item.call(p, Mc.items.stack(&"minecraft:flint_and_steel", 1),
		_top_hit(Vector3i(12, 0, 4))), "火已占格 → 再点失败")

func test_creative_flint_sets_fire_without_wear() -> void:
	var p := _player_ready()
	Mc.events.emit(&"mc:set_gamemode", [p, &"creative"])
	_set_block(Vector3i(12, 0, 4), &"minecraft:stone")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:flint_and_steel", 1))
	var use_item := Mc.hooks.get_hook(&"use_item")
	assert_true(use_item.call(p, p.inventory.get_slot(0), _top_hit(Vector3i(12, 0, 4))),
		"打火石生火消费本次使用")
	assert_eq(Mc.world.get_block(Vector3i(12, 1, 4)).def_id, &"minecraft:fire", "石顶放上火")
	assert_eq(int(p.inventory.get_slot(0).data.get("damage", 0)), 0, "创造模式打火石不磨损")

func test_flint_fire_wear_emits_item_damaged() -> void:
	var p := _player_ready()
	_set_block(Vector3i(12, 0, 4), &"minecraft:stone")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:flint_and_steel", 1))
	var damaged: Array = []
	Mc.events.on(&"item_damaged", func(_pl, _s, d: int) -> void: damaged.append(d))
	var use_item := Mc.hooks.get_hook(&"use_item")
	assert_true(use_item.call(p, p.inventory.get_slot(0), _top_hit(Vector3i(12, 0, 4))), "打火石生火")
	assert_eq(int(p.inventory.get_slot(0).data.get("damage", 0)), 1, "打火石扣 1 点")
	assert_eq(damaged, [1], "发 item_damaged（damage 1）")

func test_flint_fire_on_last_durability_breaks() -> void:
	var p := _player_ready()
	_set_block(Vector3i(12, 0, 4), &"minecraft:stone")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:flint_and_steel", 1, {"damage": 63}))
	var broke: Array = []
	Mc.events.on(&"item_broke", func(_pl, id: StringName) -> void: broke.append(id))
	var use_item := Mc.hooks.get_hook(&"use_item")
	assert_true(use_item.call(p, p.inventory.get_slot(0), _top_hit(Vector3i(12, 0, 4))), "打火石最后一次生火")
	assert_eq(Mc.world.get_block(Vector3i(12, 1, 4)).def_id, &"minecraft:fire", "火放上了")
	assert_true(p.inventory.get_slot(0).is_empty(), "打火石用尽后从手上消失")
	assert_eq(broke, [&"minecraft:flint_and_steel"], "发 item_broke")

func test_bucket_scoop_and_pour() -> void:
	var p := _player_ready()
	p.inventory.set_slot(p.selected_slot, Mc.items.stack(&"minecraft:water_bucket", 1))
	_set_block(Vector3i(4, 0, 4), &"minecraft:stone")
	var use_item := Mc.hooks.get_hook(&"use_item")
	var hit := _top_hit(Vector3i(4, 0, 4))
	assert_true(use_item.call(p, p.inventory.get_slot(p.selected_slot), hit), "水桶倾倒成功")
	assert_eq(Mc.world.get_block(Vector3i(4, 1, 4)).def_id, &"minecraft:water", "放出水")
	assert_eq(Mc.world.fluid_level(Vector3i(4, 1, 4)), 8, "且为水源 level 8")
	assert_eq(p.inventory.get_slot(p.selected_slot).item_id, &"minecraft:bucket", "桶换回空桶")
	assert_true(use_item.call(p, p.inventory.get_slot(p.selected_slot), hit), "空桶舀水成功")
	assert_true(Mc.world.get_block(Vector3i(4, 1, 4)).is_air(), "水源格变空气")
	assert_eq(p.inventory.get_slot(p.selected_slot).item_id, &"minecraft:water_bucket", "舀回水桶")
	_set_block(Vector3i(8, 0, 4), &"minecraft:stone")
	p.inventory.set_slot(p.selected_slot, Mc.items.stack(&"minecraft:lava_bucket", 1))
	assert_true(use_item.call(p, p.inventory.get_slot(p.selected_slot), _top_hit(Vector3i(8, 0, 4))),
		"岩浆桶倾倒成功")
	assert_eq(Mc.world.get_block(Vector3i(8, 1, 4)).def_id, &"minecraft:lava", "放出岩浆源")
	assert_eq(p.inventory.get_slot(p.selected_slot).item_id, &"minecraft:bucket", "岩浆桶换回空桶")

func test_random_tick_grass_decay_and_spread() -> void:
	_player_ready()
	_override_rules({"grass_decay_max_light": 15, "grass_spread_min_light": 0})
	var rt := Mc.hooks.get_hook(&"random_tick")
	_set_block(Vector3i(4, 1, 4), &"minecraft:grass_block")
	_set_block(Vector3i(4, 2, 4), &"minecraft:stone")
	rt.call(Vector3i(4, 1, 4), Mc.world.get_block(Vector3i(4, 1, 4)))
	assert_eq(Mc.world.get_block(Vector3i(4, 1, 4)).def_id, &"minecraft:dirt", "被石块盖住的草退化")
	var grass := Vector3i(10, 1, 10)
	_set_block(grass, &"minecraft:grass_block")
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var t := grass + Vector3i(dx, 0, dz)
			if t != grass and Mc.world.get_block(t).is_air():
				_set_block(t, &"minecraft:dirt")
	for i in range(60):
		rt.call(grass, Mc.world.get_block(grass))
		await _ticks(1)
	var spread := 0
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			if Mc.world.get_block(grass + Vector3i(dx, 0, dz)).def_id == &"minecraft:grass_block":
				spread += 1
	assert_true(spread >= 4, "多次 random_tick 后源草 + ≥3 格蔓延（实际 %d）" % spread)

func test_random_tick_sapling_grows_oak() -> void:
	_player_ready()
	_override_rules({"grass_spread_min_light": 0, "sapling_grow_chance": 1.0})
	_set_block(Vector3i(12, 0, 12), &"minecraft:dirt")
	_set_block(Vector3i(12, 1, 12), &"minecraft:oak_sapling")
	var rt := Mc.hooks.get_hook(&"random_tick")
	rt.call(Vector3i(12, 1, 12), Mc.world.get_block(Vector3i(12, 1, 12)))
	assert_eq(Mc.world.get_block(Vector3i(12, 1, 12)).def_id, &"minecraft:oak_log", "树苗长出树干")
	var leaves := 0
	for dy in range(2, 8):
		for dx in range(-2, 3):
			for dz in range(-2, 3):
				if Mc.world.get_block(Vector3i(12 + dx, 1 + dy, 12 + dz)).def_id == &"minecraft:oak_leaves":
					leaves += 1
	assert_true(leaves > 0, "树冠有树叶（%d 格）" % leaves)
