extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const VANILLA := "res://packs/vanilla"

const DIRT := Vector3i(4, 0, 4)

const FAST_TPS := 240

var _player: McPlayer = null

func before_each() -> void:
	Engine.physics_ticks_per_second = FAST_TPS
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	assert_true(Mc.world.edit(DIRT, Mc.blocks.state(&"minecraft:dirt"), &"generation"))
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
	box.size = Vector3(200, 1, 4)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(50, -0.5, 0.5)
	add_child_autofree(body)

func _player_at(pos: Vector3, yaw := -PI / 2) -> McPlayer:
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.global_position = pos
	_player.rotation.y = yaw
	return _player

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func test_sprint_40m_exhaustion() -> void:
	_floor()
	var p := _player_at(Vector3(2, 0, 0.5))
	p.set("_saturation", 5.0)
	Input.action_press(&"mc_forward")
	Input.action_press(&"mc_sprint")
	var x0: float = p.global_position.x
	for i in range(2000):
		await get_tree().physics_frame
		if p.global_position.x - x0 >= 40.0:
			break
	await _ticks(2)
	assert_almost_eq(float(p.saturation), 4.0, 0.001, "疾跑 40 m → 饱和 5 → 4（结算一次）")
	assert_almost_eq(float(p.exhaustion), 0.0, 0.4, "阈值结算后疲劳归零余量（停止判据按帧量化有 ±3 帧过冲）")
	Input.action_release(&"mc_forward")
	Input.action_release(&"mc_sprint")

func test_mine_crosses_threshold() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 20
	p.set("_saturation", 0.0)
	p.set("_exhaustion", 3.999)
	Mc.game.player = p
	var hit := McRayHit.new()
	hit.hit_kind = &"block"
	hit.block_pos = DIRT
	hit.block = Mc.world.get_block(DIRT)
	hit.normal = Vector3(0, 1, 0)
	hit.position = Vector3(DIRT) + Vector3(0.5, 1.0, 0.5)
	p._break_block(hit)
	Mc.world._flush_edits()
	p._survival_tick()
	assert_eq(p.hunger, 19, "挖块疲劳补齐阈值 → 饥饿 −1")
	assert_almost_eq(float(p.exhaustion), 0.0, 0.01, "阈值结算清余量")

func test_normal_regen_80_ticks() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 18
	p.set("_health", 10.0)
	p.set("_saturation", 0.0)
	for i in range(80):
		p._survival_tick()
	assert_eq(p.health, 11.0, "普回 80 tick 回 1 HP")
	assert_almost_eq(float(p.exhaustion), 6.0, 0.001, "回复疲劳 +6（regen 6.0 × 1）")

func test_fast_regen_then_normal() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 20
	p.set("_health", 10.0)
	p.set("_saturation", 6.0)
	for i in range(10):
		p._survival_tick()
	assert_eq(p.health, 11.0, "快回 10 tick 回 1 HP")
	assert_almost_eq(float(p.saturation), 0.0, 0.001, "快回耗饱和 6 → 0")
	assert_almost_eq(float(p.exhaustion), 6.0, 0.001, "快回疲劳 +6")
	for i in range(80):
		p._survival_tick()
	assert_eq(p.health, 12.0, "转普通回：再 80 tick 回 1 HP")

func test_starve_stops_at_1() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 0
	p.set("_health", 10.0)
	for i in range(1000):
		p._survival_tick()
		p.set("_invuln", maxi(0, int(p.get("_invuln")) - 1))
	assert_eq(p.health, 1.0, "饥饿伤害 9 次后停在 1 HP")
	assert_eq(p.hunger, 0, "饥饿保持 0")

func test_sprint_hunger_gate() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	Input.action_press(&"mc_sprint")
	p.hunger = 6
	p._pre_move()
	assert_false(p._sprint, "hunger 6 ≤ 门槛 6 → 不疾跑")
	p.hunger = 7
	p._pre_move()
	assert_true(p._sprint, "hunger 7 > 6 → 疾跑")
	Input.action_release(&"mc_sprint")

func test_invulnerable_frames() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	assert_true(p.damage(3.0, {"kind": &"attack"}), "第一次受伤")
	assert_eq(p.health, 17.0, "20 − 3 = 17")
	assert_false(p.damage(3.0, {"kind": &"attack"}), "无敌帧内同级 damage(3) → false")
	assert_true(p.damage(5.0, {"kind": &"attack"}), "无敌帧内更高级 damage(5) → true（补差）")
	assert_eq(p.health, 15.0, "补差 2 → 17 − 2 = 15")
	p.set("_invuln", 0)
	p.set("_last_damage", 0.0)
	assert_true(p.damage(3.0, {"kind": &"attack"}), "无敌帧过期后 damage(3) → true")
	assert_eq(p.health, 12.0, "15 − 3 = 12")

func test_jump_exhaustion() -> void:
	_floor()
	var p1 := _player_at(Vector3(4.5, 0, 0.5))
	Input.action_press(&"mc_jump")
	await _ticks(2)
	Input.action_release(&"mc_jump")
	assert_almost_eq(float(p1.exhaustion), 0.05, 0.001, "跳一次 +0.05")
	var p2 := _player_at(Vector3(20.5, 0, 0.5))
	Input.action_press(&"mc_sprint")
	Input.action_press(&"mc_jump")
	await _ticks(2)
	Input.action_release(&"mc_sprint")
	Input.action_release(&"mc_jump")
	assert_almost_eq(float(p2.exhaustion), 0.2, 0.001, "疾跑跳 +0.2")

func test_damage_kind_exhaustion() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.damage(3.0, {"kind": &"fall"})
	assert_almost_eq(float(p.exhaustion), 0.0, 0.001, "fall 不加疲劳")
	p.set("_invuln", 0)
	p.set("_last_damage", 0.0)
	p.damage(3.0, {"kind": &"attack"})
	assert_almost_eq(float(p.exhaustion), 0.1, 0.001, "attack +0.1")

func test_idle_no_stats_events() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 20
	p.set("_saturation", 5.0)
	p.set("_air", int(Rule.value(&"air_max_ticks")))
	var n := {"stats": 0}
	p.stats_changed.connect(func(_pl) -> void: n["stats"] += 1)
	for i in range(100):
		p._survival_tick()
	assert_eq(n["stats"], 0, "静止 100 tick stats_changed 0 次")
	assert_eq(p.hunger, 20, "饥饿不变")
	assert_almost_eq(float(p.saturation), 5.0, 0.001, "饱和不变")
	assert_eq(p.health, 20.0, "生命不变")
	assert_almost_eq(float(p.exhaustion), 0.0, 0.001, "疲劳不变")
