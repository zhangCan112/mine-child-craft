extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const VANILLA := "res://packs/vanilla"
const APPLE := &"minecraft:apple"
const STICK := &"minecraft:stick"
const BEEF := &"minecraft:cooked_beef"
const HONEY_BOTTLE := &"minecraft:honey_bottle"
const MUSHROOM_STEW := &"minecraft:mushroom_stew"
const GLASS_BOTTLE := &"minecraft:glass_bottle"
const BOWL := &"minecraft:bowl"

const FAST_TPS := 240

const WALK_SPEED := 4.317

var _player: McPlayer = null

func before_each() -> void:
	Engine.physics_ticks_per_second = FAST_TPS
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	assert_true(Mc.world.edit(Vector3i(4, 0, 4), Mc.blocks.state(&"minecraft:dirt"), &"generation"))
	_player = null

func after_each() -> void:
	Engine.physics_ticks_per_second = 60
	if _player != null and is_instance_valid(_player):
		_player.free()
	_player = null
	_WorldReset.reset_all(self)

func _floor() -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(200, 1, 100)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(50, -0.5, 49.5)
	add_child_autofree(body)

func _player_at(pos: Vector3) -> McPlayer:
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.global_position = pos
	_player.rotation.y = -PI / 2
	return _player

func _ticks(n: int) -> void:
	var p: McPlayer = _player
	for i in range(n):
		var frames := 0
		while int(p.get("_f")) == 0:
			await get_tree().physics_frame
		while int(p.get("_f")) != 0:
			await get_tree().physics_frame
			frames += 1
			if frames > 240:
				fail_test("等待玩家刻超时（McPlayer._f 未回 0）")
				return
	await get_tree().process_frame

func _give(id: StringName, count := 3) -> void:
	_player.inventory.set_slot(0, Mc.items.stack(id, count))

func test_apple_32_ticks() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 10
	p.set("_saturation", 0.0)
	_give(APPLE)
	var stats := {"n": 0}
	p.stats_changed.connect(func(_pl) -> void: stats["n"] += 1)
	Input.action_press(&"mc_use")
	var guard := 0
	while int(p.get("_eat_left")) != 1 and guard < 400:
		await get_tree().physics_frame
		guard += 1
	assert_eq(int(p.get("_eat_left")), 1, "还剩 1 tick")
	assert_eq(p.hunger, 10, "31 tick 无变化")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "31 tick 栈不减")
	await _ticks(1)
	assert_eq(p.hunger, 14, "第 32 tick：10 + 4 = 14")
	assert_almost_eq(float(p.saturation), 2.4, 0.001, "饱和 = min(14, 0 + 2.4)")
	assert_eq(int(p.inventory.get_slot(0).count), 2, "栈 −1")
	assert_gt(stats["n"], 0, "stats_changed 已发")

func test_release_at_20_cancels() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 10
	p.set("_saturation", 0.0)
	_give(APPLE)
	Input.action_press(&"mc_use")
	await _ticks(20)
	Input.action_release(&"mc_use")
	await _ticks(1)
	assert_eq(int(p.get("_eat_left")), 0, "松手 → 取消")
	assert_eq(p.hunger, 10, "取消不返还")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "取消不扣物品")
	Input.action_press(&"mc_use")
	await _ticks(32)
	assert_eq(p.hunger, 14, "再按从 32 重计 → 完成")
	assert_eq(int(p.inventory.get_slot(0).count), 2, "完成扣 1")

func test_use_on_chest_beats_eating() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 10
	_give(APPLE)
	var chest := Vector3i(6, 1, 4)
	assert_true(Mc.world.edit(chest, Mc.blocks.state(&"minecraft:chest"), &"generation"), "放箱子")
	var hit := p.look_target()
	assert_true(hit.hit_kind == &"block" and hit.block_pos == chest, "前置：注视命中箱子")
	Input.action_press(&"mc_use")
	await _ticks(5)
	var top: Control = null if Mc.hud._stack.is_empty() else Mc.hud._stack.back()
	assert_true(top != null and top.screen_id == &"chest", "对着箱子按 use：箱子屏打开")
	assert_eq(int(p.get("_eat_left")), 0, "对着箱子：进食进度不动")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "苹果未消耗")
	Input.action_release(&"mc_use")

func test_use_on_empty_air_still_eats() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 10
	_give(APPLE)
	assert_true(p.look_target().hit_kind == &"none", "前置：注视空地")
	Input.action_press(&"mc_use")
	await _ticks(3)
	assert_gt(int(p.get("_eat_left")), 0, "对着空地：进食照常开始")
	assert_true(Mc.hud._stack.is_empty(), "空地不开屏")
	Input.action_release(&"mc_use")

func test_full_hunger_no_eat() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 20
	_give(APPLE)
	Input.action_press(&"mc_use")
	await _ticks(35)
	assert_eq(int(p.get("_eat_left")), 0, "饥饿满不开吃")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "栈不减")

func test_eat_slow_and_no_sprint() -> void:
	_floor()
	var p := _player_at(Vector3(2, 0, 0.5))
	p.hunger = 20
	p.set("_saturation", 0.0)
	_give(APPLE)
	Input.action_press(&"mc_use")
	Input.action_press(&"mc_forward")
	await _ticks(1)
	var x0: float = p.global_position.x
	await _ticks(10)
	var base_x: float = p.global_position.x - x0
	Input.action_release(&"mc_use")
	Input.action_release(&"mc_forward")
	var q := _player_at(Vector3(2, 0, 2.5))
	q.hunger = 10
	q.set("_saturation", 0.0)
	_give(APPLE)
	Input.action_press(&"mc_use")
	Input.action_press(&"mc_forward")
	await _ticks(1)
	assert_gt(int(q.get("_eat_left")), 0, "预热 tick 已开吃")
	var ex0: float = q.global_position.x
	await _ticks(10)
	var eat_x: float = q.global_position.x - ex0
	Input.action_release(&"mc_use")
	Input.action_release(&"mc_forward")
	var base_min: float = WALK_SPEED * 0.5 * (60.0 / float(FAST_TPS)) * 0.8
	assert_gt(base_x, base_min, "基线在走（%f > %f）" % [base_x, base_min])
	assert_almost_eq(eat_x, base_x * float(Rule.read(&"eat_slow_mult", 0.0)), base_x * 0.1,
			"进食中位移 ≈ 基线 × eat_slow_mult（±10%）")
	var r := _player_at(Vector3(2, 0, 3.5))
	r.hunger = 10
	r.set("_saturation", 0.0)
	_give(APPLE)
	Input.action_press(&"mc_use")
	Input.action_press(&"mc_sprint")
	await _ticks(2)
	assert_gt(int(r.get("_eat_left")), 0, "进食中")
	assert_false(r._sprint, "进食中按疾跑键 → _sprint == false")
	Input.action_release(&"mc_use")
	Input.action_release(&"mc_sprint")

func test_slot_switch_cancels() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 10
	p.set("_saturation", 0.0)
	_give(APPLE)
	Input.action_press(&"mc_use")
	await _ticks(5)
	assert_gt(int(p.get("_eat_left")), 0, "进食中")
	Input.action_press(&"mc_hotbar_2")
	await _ticks(1)
	Input.action_release(&"mc_hotbar_2")
	assert_eq(int(p.get("_eat_left")), 0, "换格 → 取消")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "取消不扣物品")

func test_damage_cancels() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 10
	p.set("_saturation", 0.0)
	_give(APPLE)
	Input.action_press(&"mc_use")
	await _ticks(5)
	assert_gt(int(p.get("_eat_left")), 0, "进食中")
	assert_true(p.damage(1.0, {"kind": &"attack"}), "实际受伤")
	assert_eq(int(p.get("_eat_left")), 0, "受伤 → 取消进食")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "取消不扣物品")
	Input.action_release(&"mc_use")

func test_stick_not_food() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 10
	_give(STICK)
	Input.action_press(&"mc_use")
	await _ticks(40)
	assert_eq(int(p.get("_eat_left")), 0, "非食物不开吃")
	assert_eq(p.hunger, 10, "饥饿不变")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "栈不减")
	Input.action_release(&"mc_use")

func test_feed_clamp_to_hunger() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 19
	p.set("_saturation", 19.0)
	_give(BEEF)
	Input.action_press(&"mc_use")
	await _ticks(32)
	assert_eq(p.hunger, 20, "19 + 8 → 钳 20")
	assert_almost_eq(float(p.saturation), 20.0, 0.001, "饱和钳 ≤ hunger")
	assert_eq(int(p.inventory.get_slot(0).count), 2, "栈 −1")
	Input.action_release(&"mc_use")

func test_creative_food_eats_without_consuming() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.set("_game_mode", &"creative")
	p.hunger = 20
	p.set("_saturation", 0.0)
	_give(APPLE, 3)
	var stats := {"n": 0}
	p.stats_changed.connect(func(_pl) -> void: stats["n"] += 1)
	Input.action_press(&"mc_use")
	var peak := 0
	var finished := false
	var frames := 0
	while frames < 400 and not finished:
		await get_tree().physics_frame
		frames += 1
		var left := int(p.get("_eat_left"))
		peak = maxi(peak, left)
		if peak > 0 and left == 0:
			finished = true
	assert_gt(peak, 0, "创造模式满饥饿也能开吃")
	assert_true(finished, "进食进度走完")
	assert_gt(stats["n"], 0, "进食完成有 stats_changed")
	assert_eq(p.hunger, 20, "创造模式饥饿不变")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "创造模式栈不扣")
	Input.action_release(&"mc_use")

func test_honey_bottle_full_hunger_eats_and_gives_glass_bottle() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 20
	p.set("_saturation", 0.0)
	_give(HONEY_BOTTLE, 2)
	Input.action_press(&"mc_use")
	await _ticks(2)
	assert_gt(int(p.get("_eat_left")), 0, "蜂蜜瓶满饥饿也能喝")
	await _ticks(40)
	assert_eq(p.inventory.count_of(HONEY_BOTTLE), 1, "40 刻内喝完 1 瓶")
	assert_eq(p.inventory.get_slot(0).item_id, HONEY_BOTTLE, "主格仍是蜂蜜瓶")
	assert_eq(int(p.inventory.get_slot(0).count), 1, "2 → 1")
	assert_eq(p.inventory.count_of(GLASS_BOTTLE), 1, "空玻璃瓶进背包")
	Input.action_release(&"mc_use")

func test_honey_bottle_takes_40_ticks() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 20
	p.set("_saturation", 0.0)
	_give(HONEY_BOTTLE, 2)
	Input.action_press(&"mc_use")
	var prev_f := -9
	var ticks := 0
	var frames := 0
	while frames < 1200 and (int(p.get("_eat_left")) > 0 or ticks == 0):
		await get_tree().physics_frame
		frames += 1
		var f := int(p.get("_f"))
		if f == 0 and prev_f != 0 and int(p.get("_eat_left")) > 0:
			ticks += 1
		prev_f = f
	assert_eq(ticks, 39, "喝完前过了 39 刻，加上喝完那一刻共 40 刻（苹果是 32 刻）")
	assert_eq(int(p.inventory.get_slot(0).count), 1, "2 → 1")
	assert_eq(p.inventory.count_of(GLASS_BOTTLE), 1, "空玻璃瓶进背包")
	Input.action_release(&"mc_use")

func test_mushroom_stew_leaves_bowl() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 10
	p.set("_saturation", 0.0)
	_give(MUSHROOM_STEW, 1)
	Input.action_press(&"mc_use")
	await _ticks(2)
	assert_gt(int(p.get("_eat_left")), 0, "蘑菇煲开吃")
	await _ticks(30)
	assert_eq(p.hunger, 16, "10 + 6 = 16")
	assert_eq(p.inventory.get_slot(0).item_id, BOWL, "主格变成碗")
	assert_eq(int(p.inventory.get_slot(0).count), 1, "碗 1 个")
	Input.action_release(&"mc_use")

func test_plain_food_full_hunger_survival_refused() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 20
	p.set("_saturation", 0.0)
	_give(APPLE, 3)
	Input.action_press(&"mc_use")
	await _ticks(40)
	assert_eq(int(p.get("_eat_left")), 0, "普通食物满饥饿不开吃")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "栈不减")
	Input.action_release(&"mc_use")

func test_creative_mushroom_stew_not_consumed_no_bowl() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.set("_game_mode", &"creative")
	p.hunger = 20
	_give(MUSHROOM_STEW, 1)
	Input.action_press(&"mc_use")
	await _ticks(2)
	assert_gt(int(p.get("_eat_left")), 0, "创造模式蘑菇煲开吃")
	await _ticks(30)
	assert_eq(p.inventory.get_slot(0).item_id, MUSHROOM_STEW, "主格仍是蘑菇煲")
	assert_eq(int(p.inventory.get_slot(0).count), 1, "创造模式栈不变")
	assert_eq(p.inventory.count_of(BOWL), 0, "创造模式不出碗")
	Input.action_release(&"mc_use")
