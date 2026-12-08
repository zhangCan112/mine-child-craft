## test_spawn_point.gd — test
## 职责：票 W10-01 验收 3（D6）——start_world(seed 1) 后玩家出生 y 与 spawn_point 齐平（脚底坐标）、落地（≤ 12 刻，同 test_day_one_loop._wait_floor）、
##       health 20 不变、request_respawn 后同（不再高 1 格坠落：落地时相对 spawn_point 下落量 ≤ 0.05）
## interface: test_spawn_on_ground / test_respawn_same
## 依赖: Mc 门面、packs/vanilla、GUT
## 可测性: headless GUT；判定 = 退出码 + junit
## 禁止事项：不改 _find_spawn 夹具；23 格高坠落（A6）归 test_player_physics / test_death_respawn 零回归
extends GutTest

const SEED := 1  # 票面 seed 7 在 0,0 附近为全海（_find_spawn 回落兜底 y 80 悬空），改用与 test_death_respawn 同款 seed 1
# 出生列碰撞体由流送异步建（W1-06：gen → chunk_ready 可达数百帧）⇒ 落地等待上界取 day_one_loop 同款 12 刻
const FLOOR_MAX_TICKS := 12


func before_all() -> void:
	# 零包下 0,0 为空列 → _find_spawn 回落兜底 y 80 悬空；出生点断言须载 vanilla（test_death_respawn 同款）
	assert_true(Mc.packs.load("res://packs/vanilla"), "load vanilla")


func after_each() -> void:
	if Mc.game != null:
		await Mc.game.end_world(false)
	Mc.world._end()


func after_all() -> void:
	if Mc.packs.has(&"vanilla"):
		Mc.packs.unload(&"vanilla")


# 等 is_on_floor（信号等待，每刻查）；返回 (落地?, 经过刻数)
func _wait_floor(p) -> Array:
	var t0: int = Mc.clock.tick_count
	while not p.is_on_floor():
		if Mc.clock.tick_count - t0 >= FLOOR_MAX_TICKS:
			return [false, Mc.clock.tick_count - t0]
		await Mc.clock.tick
	return [true, Mc.clock.tick_count - t0]


# start_world(seed 1) → 出生点脚底坐标：player.y − spawn_point.y ≤ 0.05、落地时下落量 ≤ 0.05、满血
func test_spawn_on_ground() -> void:
	var ok: bool = await Mc.game.start_world({"seed": SEED, "view_radius": 3, "ready_radius": 3})
	assert_true(ok, "start_world(seed 1)")
	var p = Mc.game.player
	assert_not_null(p, "玩家就位")
	var sp: Vector3 = Mc.world.spawn_point
	assert_true(absf(p.global_position.y - sp.y) <= 0.05,
		"出生 y 与 spawn_point 齐平（Δ = %f）" % absf(p.global_position.y - sp.y))
	var r: Array = await _wait_floor(p)
	assert_true(bool(r[0]), "落地（≤ %d 刻，实测 %d 刻）" % [FLOOR_MAX_TICKS, int(r[1])])
	var drop: float = sp.y - p.global_position.y
	assert_true(drop <= 0.05 and drop >= -0.05,
		"落地时下落量 ≤ 0.05（不再高 1 格：实测 %f）" % drop)
	assert_eq(p.health, 20.0, "health 20 不变")


# request_respawn 后同口径：位置 = spawn_point、落地、下落量 ≤ 0.05、满血
func test_respawn_same() -> void:
	var ok: bool = await Mc.game.start_world({"seed": SEED, "view_radius": 3, "ready_radius": 3})
	assert_true(ok, "start_world(seed 1) 前置")
	var p = Mc.game.player
	var r0: Array = await _wait_floor(p)
	assert_true(bool(r0[0]), "首次落地前置")
	p.request_respawn()
	var sp: Vector3 = Mc.world.spawn_point
	assert_eq(p.global_position, sp, "重生位置 = spawn_point")
	var r: Array = await _wait_floor(p)
	assert_true(bool(r[0]), "重生落地（≤ %d 刻，实测 %d 刻）" % [FLOOR_MAX_TICKS, int(r[1])])
	var drop: float = sp.y - p.global_position.y
	assert_true(drop <= 0.05 and drop >= -0.05, "重生落地下落量 ≤ 0.05（实测 %f）" % drop)
	assert_eq(p.health, 20.0, "重生满血 20")
