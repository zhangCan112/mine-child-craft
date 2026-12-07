## test_spawning_cap.gd — test
## 职责：票 W7-05 验收 GUT（上限回补 / 成群 / 消失 / ctx 键 / 白天燃烧组）——预放 70 封顶且杀 1 回补 / 单群 4 只两两 ≤ 5 / > 128 立即消失 + 闲置 600 tick 后 1/800 抽签 ≈ 63% / 白天烧每 20 tick −1 · 树叶 11 不烧 · 水不烧 · 傍晚停燃（票 R1-04 ③：自 test_spawning.gd 拆出）
## interface: test_cap / test_group_shape / test_despawn / test_ctx_keys / test_burn（GUT）
## 依赖: spawn_fixture（def / 真世界 / 昼夜 / 可站格 / 光照结算 / rule 句柄）、spawn_engine 白盒、Mc.game._spawn_tick 直连
## 可测性: headless GUT（godot-headless.test.js 包装）；概率 ≥ 100 样本（消失 63% ±10%）
## 禁止事项: 不碰 addons/；不改引擎只调公开面 + 白盒列读（测试允许）
extends GutTest

const SF := preload("res://tests/unit/fixtures/spawn_fixture.gd")
const SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")


func before_each() -> void:
	SF.setup()


func after_each() -> void:
	SF.teardown(self)


# ===== ⑤ 上限 70 封顶；杀 1 只 → 50 tick 内回 70 =====
func test_cap() -> void:
	await SF.start_world(self)
	SF.night()
	var guard := 0
	while Mc.entities.count_in(&"hostile") < 70 and guard < 400:
		guard += 1
		var e := SF.spawn_zombie_at(self, Vector2(randf_range(-30, 30), randf_range(-30, 30)))
		if e != null:
			e.teleport(e.global_position + Vector3(0, 0.1, 0))
	var n0 := Mc.entities.count_in(&"hostile")
	assert_eq(n0, 70, "预放 70 只（夹具点全可站）")
	for i in range(1000):
		Mc.game._spawn_tick(i)
	assert_eq(Mc.entities.count_in(&"hostile"), n0, "预放 %d 只 → 1000 tick 不再增（cap ≤ 预放数）" % n0)
	# 杀 1 只 → cap ≥ 70（chunk_count 289）→ 群补回到预放数
	SF.hostiles()[0].despawn(false)
	var after := Mc.entities.count_in(&"hostile")
	for i in range(50):
		Mc.game._spawn_tick(i)
		if Mc.entities.count_in(&"hostile") >= n0:
			break
	assert_true(Mc.entities.count_in(&"hostile") >= n0,
		"杀 1 只 → 50 tick 内回 %d（实测 %d，起点 %d）" % [n0, Mc.entities.count_in(&"hostile"), after])


# ===== ⑥ 群体：单次成功 4–4 只、两两只距 ≤ 5 =====
func test_group_shape() -> void:
	await SF.start_world(self)
	SF.night()
	var zdef: McEntityDef = Mc.entities._defs[&"minecraft:zombie"]
	var c := _Topo.chunk_of(_Topo.floor_pos(Mc.game.player.global_position + Vector3(40, 0, 0)))
	var col = Mc.world._column_at(c)
	assert_not_null(col, "群夹具列已加载")
	var pos := SpawnEngine._pick_y(Mc.world, col, c, 4, 4, 2)
	assert_ne(pos, Vector3.ZERO, "夹具列有可站格")
	if pos == Vector3.ZERO:
		return
	var rng := RandomNumberGenerator.new()
	rng.seed = hash([Mc.world.seed, &"spawn", 1])
	SpawnEngine._spawn_group(Mc.world, Mc.game.player, zdef, pos, col, c, 289, rng,
		func(_d, _p, _ctx) -> bool: return true)
	var group := SF.hostiles()
	assert_true(group.size() >= 4, "单次成功 ≥ 4 只")
	assert_true(group.size() <= 4, "单次成功 ≤ 4 只（僵尸 4–4）")
	for i in range(group.size()):
		for j in range(i + 1, group.size()):
			var d: float = (group[i] as Node3D).global_position \
				.distance_to((group[j] as Node3D).global_position)
			assert_true(d <= 5.0, "同群两两只距 ≤ 5（实测 %.2f）" % d)


# ===== ⑧ 消失：> 128 立即；32–128 闲置 600 tick 后每刻 1/800 ≈ 63% / 800 tick；靠近归零 =====
func test_despawn() -> void:
	await SF.start_world(self)
	SF.day()
	SF.push_rules({"spawn_max_dist": 0})  # 关刷怪，统计纯净
	var far := SF.spawn_zombie_at(self, Vector2(40, 0))
	assert_ne(far, null)
	if far == null:
		return
	far.teleport(Mc.game.player.global_position + Vector3(130, 0, 0))
	far._tick_mob()
	assert_true(far._dead, "距 130 > 128 → 下一 tick despawn")
	# 闲置 600 tick 后每刻 1/800：100 只统计 800 tick 内 despawn ≈ 63% ± 8%
	var crowd: Array[McEntity] = []
	for i in range(100):
		var e := SF.spawn_zombie_at(self, Vector2(randf_range(40, 60), randf_range(-60, 60)))
		if e != null:
			crowd.append(e)
	assert_true(crowd.size() >= 90, "闲置夹具 100 只已放（实测 %d）" % crowd.size())
	for t in range(1400):
		for e in crowd:
			if not e._dead:
				e._tick_mob()
	var alive := 0
	for e in crowd:
		if not e._dead:
			alive += 1
	var dead := crowd.size() - alive
	assert_between(dead, int(crowd.size() * 0.53), int(crowd.size() * 0.73),
		"闲置 1400 tick（含 600 闲置 + 800 抽签）despawn ≈ 63%%（实测 %d/%d，±2σ）"
		% [dead, crowd.size()])
	# 玩家靠近 → idle 归零
	var near := SF.spawn_zombie_at(self, Vector2(40, 0))
	assert_ne(near, null)
	if near == null:
		return
	for t in range(100):
		near._tick_mob()
	assert_gt(int(near.data.get("_idle", 0)), 0, "闲置计数已累计")
	Mc.game.player.teleport(near.global_position + Vector3(2, 0, 0))
	near._tick_mob()
	assert_eq(int(near.data.get("_idle", 0)), 0, "玩家靠近 → idle 归 0")


# ===== 验收 4：can_spawn ctx 键表（新键 chunk_count 类型 int）=====
func test_ctx_keys() -> void:
	await SF.start_world(self)
	var p := Mc.game.player.global_position
	var c := _Topo.chunk_of(_Topo.floor_pos(p))
	var col = Mc.world._column_at(c)
	var ic := _Topo.in_chunk(_Topo.floor_pos(p))
	var ctx := SpawnEngine._build_ctx(Mc.world, p, col, c, ic.x, ic.z, 289)
	assert_eq(typeof(ctx["category_count"]), TYPE_INT, "category_count int")
	assert_eq(typeof(ctx["block_light"]), TYPE_INT, "block_light int")
	assert_eq(typeof(ctx["sky_light"]), TYPE_INT, "sky_light int")
	assert_eq(typeof(ctx["is_surface"]), TYPE_BOOL, "is_surface bool")
	assert_eq(typeof(ctx["biome"]), TYPE_STRING_NAME, "biome StringName")
	assert_eq(typeof(ctx["chunk_count"]), TYPE_INT, "chunk_count int（W7-05 新键）")
	assert_eq(typeof(ctx["ground"]), TYPE_STRING_NAME, "ground StringName（W9-04 新键）")
	assert_eq(ctx["ground"], &"minecraft:grass_block", "玩家脚下 = 草方块")


# ===== ⑦ 燃烧：白天烧 / 每 20 tick −1 / 树叶 11 不烧 / 苦力怕不烧 / 水不烧 / 傍晚停燃 =====
func test_burn() -> void:
	await SF.start_world(self)
	SF.day()
	# 开阔点（天光 15）：地形带树，先找头顶 15 的点防树荫抖动
	var open := Vector2(8, 0)
	for k in range(24):
		var g := SF.surface(self, Vector2(8 + k, 0))
		if g == Vector3.ZERO:
			continue
		if Mc.world.get_sky_light(Vector3i(g) + Vector3i(0, 2, 0)) == 15:
			open = Vector2(8 + k, 0)
			break
	var z := SF.spawn_zombie_at(self, open)
	var c := Mc.entities.spawn(&"test:creeper", SF.surface(self, open + Vector2(2, 0)))
	assert_ne(z, null)
	assert_ne(c, null)
	if z == null or c == null:
		return
	await SF.FX.push_ticks(self, 20)
	assert_true(bool(z.data.get("burning", false)), "白天僵尸 burning = true")
	assert_almost_eq(z.health, 19.0, 0.01, "20 tick 后 health 20 → 19")
	await SF.FX.push_ticks(self, 20)
	assert_almost_eq(z.health, 18.0, 0.01, "再 20 tick → 18（每 20 tick −1）")
	assert_false(bool(c.data.get("burning", false)), "burns_in_daylight 假白天不烧")
	# 树叶顶棚：加盖至有效天光 11（4 层，opacity 1/层）→ 不烧
	var head := Vector3i(_Topo.floor_pos(z.global_position)) + Vector3i(0, 2, 0)
	for k in range(4):
		Mc.world.edit(head + Vector3i(0, 1 + k, 0),
			Mc.blocks.state(&"minecraft:oak_leaves"), &"pack")
	await SF.settle(self)
	# 票 W8-04 稳定化：僵尸带 NAT 会追 Mc.game.player 走出树荫（负载抖动下 40 tick 漂移即红）——
	# 断言前归位荫下并清速度
	z.teleport(Vector3(head.x + 0.5, head.y - 1.0, head.z + 0.5))
	z.set("_v", Vector3.ZERO)
	z.velocity = Vector3.ZERO
	await SF.settle(self)
	assert_eq(Mc.world.get_sky_light(head + Vector3i(0, 1, 0)), 11, "树叶 4 层下有效天光 11")
	await SF.FX.push_ticks(self, 40)
	assert_false(bool(z.data.get("burning", false)), "天光 11 < 12 不烧")
	assert_almost_eq(z.health, 18.0, 0.01, "阴影内不再扣血")
	# 脚格水：湿 → 不烧
	var feet := Vector3i(_Topo.floor_pos(z.global_position))
	var water := Mc.blocks.state(&"minecraft:water")
	Mc.world.edit(feet, water, &"pack")
	Mc.world.edit(feet + Vector3i(0, 1, 0), water, &"pack")
	await SF.settle(self)
	await SF.FX.push_ticks(self, 40)
	assert_false(bool(z.data.get("burning", false)), "脚格 / 身格水不烧")
	# 傍晚停燃（V#49 12542 停燃）：先拆树叶顶棚与水回到开阔干燥
	var head2 := Vector3i(_Topo.floor_pos(z.global_position)) + Vector3i(0, 2, 0)
	for k in range(4):
		Mc.world.edit(head2 + Vector3i(0, 1 + k, 0), McBlockState.new(), &"pack")
	var zfeet := Vector3i(_Topo.floor_pos(z.global_position))
	Mc.world.edit(zfeet, McBlockState.new(), &"pack")
	Mc.world.edit(zfeet + Vector3i(0, 1, 0), McBlockState.new(), &"pack")
	await SF.settle(self)
	await SF.FX.push_ticks(self, 2)
	assert_true(bool(z.data.get("burning", false)), "拆棚后白天恢复燃烧（天光 15）")
	Mc.clock.set_time_of_day(12542)
	await SF.settle(self)
	await SF.FX.push_ticks(self, 2)
	var sky12542 := Mc.world.get_sky_light(head2 + Vector3i(0, 1, 0))
	print("SPAWNING|sky12542=%d burning=%s" % [sky12542, str(z.data.get("burning", false))])
	Mc.clock.set_time_of_day(12600)
	await SF.settle(self)
	await SF.FX.push_ticks(self, 2)
	assert_false(bool(z.data.get("burning", false)), "傍晚 12600（有效天光 ≤ 11）停燃")
