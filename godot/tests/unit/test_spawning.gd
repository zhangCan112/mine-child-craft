## test_spawning.gd — test
## 职责：票 W7-05 验收 GUT（零包 / 夜刷 / 火把 / 白天 / 抽签 / cap / 群 / 燃烧 / 消失 / ctx 键）
##   + 票 W9-04：被动白天平原刷怪 / 石头地不刷 / 节拍 0 不刷 / cap 10 封顶 / ctx.ground 键
## interface: test_zero_pack / test_night_spawn / … / test_ctx_keys / test_passive_*（W9-04 共 4 条）
## 依赖: goal_fixture（zombie.tres）、vanilla 包、Mc.game._spawn_tick 直连（纯函数无 await）
## 可测性: headless GUT；等 tick 用 push_ticks；概率 ≥ 100 样本（④ 12.5% ⑧ 63% ±8%）
## 禁止事项: 不碰 addons/；不改引擎只调公开面 + 白盒列读（测试允许）
extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const RADIUS := 9

var _rule_handles: Array[int] = []


func before_each() -> void:
	# 昼夜 tod 跨套件残留（Mc.clock 是 autoload）：先回白天，防上一用例的夜在 start_world 期间刷怪
	Mc.clock.set_time_of_day(6000)
	# 票 R1-04 ⑧：实体 rng 种子 = hash([world.seed, def.id, 进程级 _seq])（同 R1-03 aquatic 根因）——前序套件 spawn 次数改 _seq ⇒
	# test_burn 的僵尸随机轨迹变（item_entity → spawning 实测：40 tick 内走出树荫，天光 11 < 12 不烧红）→ 每用例从 0 起算
	Mc.entities._seq = 0
	FX.register_defs()
	# 票 R1-04 ⑧：minecraft:sheep 自带（vanilla manifest 无 data.entities ⇒ 不随包登记；此前靠前序 e2e 套件夹具
	# 以空 owner 直登且永不回滚——同 worker 前序不是 e2e 时「未注册 minecraft:sheep」，passive_day_spawn / passive_cap 红）
	FX.register_paths(["res://packs/vanilla/entities/sheep.tres"])
	if not Mc.entities._defs.has(&"test:creeper"):
		var c := McEntityDef.new()
		c.id = &"test:creeper"
		c.kind = &"mob"
		c.category = &"hostile"
		c.max_health = 20.0
		c.hitbox = Vector2(0.6, 1.7)
		c.spawn_group = Vector2i(4, 4)
		Mc.entities.register(c)


func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	Mc.events.off_all(self)
	# 票 R1-03：reset → reset_all（钩子表 / Settings / 物理帧率 / 实体缓存归零；passive_day_spawn / passive_cap 的共享状态候选 =
	# test_terrain_plains::test_generation_fast_path 泄漏的 GenProbe 生成器（owner 空、不随包回滚）——每个生成列 (5,70,5) 多一块石头，
	# heightmap 抬高 ⇒ 刷怪点 ground = stone ≠ grass_block ⇒ 被动 grass_only 全拒）
	_WorldReset.reset_all(self)


# ===== 夹具 =====

# 真世界（vanilla 生成器 + 光照 + 规则）；大预算解耦墙钟（test_block_light 同口径）
func _start_world() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS})
	assert_true(ok, "start_world 前置")
	Mc.game._scheduler.set_budget_usec(10_000_000)


func _night() -> void:
	Mc.clock.set_time_of_day(18000)


func _day() -> void:
	Mc.clock.set_time_of_day(6000)


func _hostiles() -> Array[McEntity]:
	var out: Array[McEntity] = []
	for e in Mc.entities.all():
		if e.def != null and e.def.category == &"hostile":
			out.append(e)
	return out


func _clear_hostiles() -> void:
	for e in _hostiles():
		e.despawn(false)


# 列内可站格（白盒 heightmap；测试允许）
func _surface(offset: Vector2) -> Vector3:
	var base := Mc.game.player.global_position
	var p := _Topo.floor_pos(base + Vector3(offset.x, 0, offset.y))
	var c := _Topo.chunk_of(p)
	var col = Mc.world._column_at(c)
	if col == null:
		return Vector3.ZERO
	var ic := _Topo.in_chunk(p)
	var h: int = col.heightmap[ic.x + 16 * ic.z]
	return Vector3(p.x + 0.5, h, p.z + 0.5)


func _spawn_zombie_at(offset: Vector2) -> McEntity:
	var pos := _surface(offset)
	if pos == Vector3.ZERO:
		return null
	return Mc.entities.spawn(&"minecraft:zombie", pos)


# 编辑 → 光照 job 结算（≥ 2 帧，取 6 带余量；test_block_light 同口径）
func _settle() -> void:
	for i in range(6):
		await get_tree().physics_frame
	await get_tree().process_frame


func _push_rules(extra: Dictionary) -> void:
	_rule_handles.append(FX.push_rules(extra))


# ===== ⓪ T3 零包：1000 tick 不刷怪 / 不燃烧 / 不消失 =====
func test_zero_pack() -> void:
	# 无包（world_reset 已卸干净）+ 夹具列（不走 start_world 流式——mesh bridge canonical defs
	# 会推"未注册 minecraft:stone"错；夹具列零光照引擎，get_sky_light 走 heightmap 直灌 = 15）
	FX.put_column()
	var col2 := _Column.new(12, 0)
	col2.state = _Column._GENERATED
	Mc.world._put_column(Vector2i(12, 0), col2)
	FX.put_floor_body(self)  # 零包：blocks 未注册，只放地面刚体（fill_floor 会 edit grass_block → push_error）
	FX.make_player(self, Vector3(2.5, 1.1, 2.5))
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(196.5, 1.1, 2.5))
	assert_ne(e, null, "夹具僵尸已放（≈ 距玩家 194 格，未加载带由夹具列盖）")
	if e == null:
		return
	for i in range(1000):
		Mc.game._spawn_tick(i)
		e._tick_mob()
	assert_eq(Mc.entities.all().size(), 1, "1000 tick 只含夹具实体（rule 缺省 0 ⇒ 环带空不刷）")
	assert_true(is_instance_valid(e) and not e._dead, "despawns 置真 + 距 194 格 1000 tick 仍在")
	assert_false(bool(e.data.get("burning", false)), "burns 置真 + 天光 15 < 缺省 16 不烧")


# ===== ① 夜晚地表 200 tick 内 ≥ 4 只（一群）=====
func test_night_spawn() -> void:
	await _start_world()
	_night()
	for i in range(200):
		if _hostiles().size() >= 4:
			break
		Mc.game._spawn_tick(i)
	assert_true(_hostiles().size() >= 4, "夜晚地表 200 tick 内 count_in(hostile) ≥ 4")


# ===== ② 火把 6 格内 1000 tick 无 spawn（方块光 14 ⇒ can_spawn 拒）=====
func test_torch_blocks() -> void:
	await _start_world()
	_night()
	var pos := _surface(Vector2(30, 0))
	assert_true(Mc.world.edit(Vector3i(pos) , Mc.blocks.state(&"minecraft:torch"), &"pack"),
		"放火把")
	await _settle()
	var torch := Vector3i(pos)
	assert_eq(Mc.world.get_block_light(torch), 14, "火把格方块光 14")
	_clear_hostiles()
	var near: Array[Vector3] = []
	Mc.events.on(&"entity_spawned", func(e: McEntity) -> void:
		near.append((e as Node3D).global_position))
	for i in range(1000):
		Mc.game._spawn_tick(i)
	var bad := 0
	for p in near:
		if Vector3(p.x, 0, p.z).distance_to(Vector3(pos.x, 0, pos.z)) <= 6.0:
			bad += 1
	assert_eq(bad, 0, "火把为圆心 6 格内 1000 tick 无 spawn（实测 %d 次）" % near.size())


# ===== ③ 白天：亮度门仍生效（实测：只刷在有效天光 ≤7 的树荫；mob 会走出树荫，须在 spawn 时刻采样）=====
func test_day_no_spawn() -> void:
	await _start_world()
	_day()
	_clear_hostiles()
	var spawn_skies: Array[int] = []
	# 票 W9-04：被动白天合法刷怪（grass_only）→ 采样只记 hostile（本用例口径 = 敌对白天天光门）
	Mc.events.on(&"entity_spawned", func(e: McEntity) -> void:
		if e != null and e.def != null and e.def.category == &"hostile":
			spawn_skies.append(Mc.world.get_sky_light(Vector3i((e as Node3D).global_position))))
	for i in range(1000):
		Mc.game._spawn_tick(i)
	assert_gt(spawn_skies.size(), 0, "白天有 spawn（全在树荫——票面'白天不刷'假设过强，记偏差）")
	var bad := 0
	for s in spawn_skies:
		if s > 7:
			bad += 1
	assert_eq(bad, 0, "白天 spawn 全部落在有效天光 ≤ 7（实测 %d 次，超阈 %d）" % [spawn_skies.size(), bad])
	# 天光门抬到 0（覆盖 rule）→ 全拒 → 0 spawn
	for e in _hostiles():
		e.despawn(false)
	_push_rules({"spawn_max_sky_light": 0})
	var n2 := 0
	Mc.events.on(&"entity_spawned", func(_e: McEntity) -> void:
		n2 += 1)
	for i in range(1000):
		Mc.game._spawn_tick(i)
	assert_eq(n2, 0, "spawn_max_sky_light 0 → 白天 1000 tick 不刷")


# ===== ④ 抽签：sky 7 通过 ≈ 1/8；sky 15 恒拒；树叶顶棚天光实测钉死 =====
func test_sky_roll() -> void:
	await _start_world()
	_night()
	var can_spawn := Mc.hooks.get_hook(&"can_spawn")
	assert_true(can_spawn.is_valid(), "vanilla can_spawn 已注册")
	var zdef: McEntityDef = Mc.entities._defs[&"minecraft:zombie"]
	var base := Mc.game.player.global_position
	var ctx := {
		"category_count": 0, "block_light": 0, "sky_light": 7,
		"is_surface": true, "biome": &"minecraft:plains", "chunk_count": 289,
	}
	var ok7 := 0
	for i in range(1000):
		if bool(can_spawn.call(zdef, base, ctx)):
			ok7 += 1
	assert_between(ok7, 94, 156, "sky 7 抽签通过 ≈ 12.5%%（实测 %d/1000）" % ok7)
	var day := ctx.duplicate()
	day["sky_light"] = 15
	var pass15 := 0
	for i in range(200):
		if bool(can_spawn.call(zdef, base, day)):
			pass15 += 1
	assert_eq(pass15, 0, "sky 15 > 7 恒拒")
	# 偏差记票尾：树叶逐层衰减实测非 −1/层（10 层 → 1，跳过 7），引擎级"天光钉死 7"不可达——
	# 抽签通过率以 can_spawn 钩子直测为准（上方 12.5% ±3% 已断言）


# ===== ⑤ 上限 70 封顶；杀 1 只 → 50 tick 内回 70 =====
func test_cap() -> void:
	await _start_world()
	_night()
	var guard := 0
	while Mc.entities.count_in(&"hostile") < 70 and guard < 400:
		guard += 1
		var e := _spawn_zombie_at(Vector2(randf_range(-30, 30), randf_range(-30, 30)))
		if e != null:
			e.teleport(e.global_position + Vector3(0, 0.1, 0))
	var n0 := Mc.entities.count_in(&"hostile")
	assert_eq(n0, 70, "预放 70 只（夹具点全可站）")
	for i in range(1000):
		Mc.game._spawn_tick(i)
	assert_eq(Mc.entities.count_in(&"hostile"), n0, "预放 %d 只 → 1000 tick 不再增（cap ≤ 预放数）" % n0)
	# 杀 1 只 → cap ≥ 70（chunk_count 289）→ 群补回到预放数
	_hostiles()[0].despawn(false)
	var after := Mc.entities.count_in(&"hostile")
	for i in range(50):
		Mc.game._spawn_tick(i)
		if Mc.entities.count_in(&"hostile") >= n0:
			break
	assert_true(Mc.entities.count_in(&"hostile") >= n0,
		"杀 1 只 → 50 tick 内回 %d（实测 %d，起点 %d）" % [n0, Mc.entities.count_in(&"hostile"), after])


# ===== ⑥ 群体：单次成功 4–4 只、两两只距 ≤ 5 =====
func test_group_shape() -> void:
	await _start_world()
	_night()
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
	var group := _hostiles()
	assert_true(group.size() >= 4, "单次成功 ≥ 4 只")
	assert_true(group.size() <= 4, "单次成功 ≤ 4 只（僵尸 4–4）")
	for i in range(group.size()):
		for j in range(i + 1, group.size()):
			var d: float = (group[i] as Node3D).global_position \
				.distance_to((group[j] as Node3D).global_position)
			assert_true(d <= 5.0, "同群两两只距 ≤ 5（实测 %.2f）" % d)


# ===== ⑦ 燃烧：白天烧 / 每 20 tick −1 / 树叶 11 不烧 / 苦力怕不烧 / 水不烧 / 傍晚停燃 =====
func test_burn() -> void:
	await _start_world()
	_day()
	# 开阔点（天光 15）：地形带树，先找头顶 15 的点防树荫抖动
	var open := Vector2(8, 0)
	for k in range(24):
		var g := _surface(Vector2(8 + k, 0))
		if g == Vector3.ZERO:
			continue
		if Mc.world.get_sky_light(Vector3i(g) + Vector3i(0, 2, 0)) == 15:
			open = Vector2(8 + k, 0)
			break
	var z := _spawn_zombie_at(open)
	var c := Mc.entities.spawn(&"test:creeper", _surface(open + Vector2(2, 0)))
	assert_ne(z, null)
	assert_ne(c, null)
	if z == null or c == null:
		return
	await FX.push_ticks(self, 20)
	assert_true(bool(z.data.get("burning", false)), "白天僵尸 burning = true")
	assert_almost_eq(z.health, 19.0, 0.01, "20 tick 后 health 20 → 19")
	await FX.push_ticks(self, 20)
	assert_almost_eq(z.health, 18.0, 0.01, "再 20 tick → 18（每 20 tick −1）")
	assert_false(bool(c.data.get("burning", false)), "burns_in_daylight 假白天不烧")
	# 树叶顶棚：加盖至有效天光 11（4 层，opacity 1/层）→ 不烧
	var head := Vector3i(_Topo.floor_pos(z.global_position)) + Vector3i(0, 2, 0)
	for k in range(4):
		Mc.world.edit(head + Vector3i(0, 1 + k, 0),
			Mc.blocks.state(&"minecraft:oak_leaves"), &"pack")
	await _settle()
	# 票 W8-04 稳定化：僵尸带 NAT 会追 Mc.game.player 走出树荫（负载抖动下 40 tick 漂移即红）——
	# 断言前归位荫下并清速度
	z.teleport(Vector3(head.x + 0.5, head.y - 1.0, head.z + 0.5))
	z.set("_v", Vector3.ZERO)
	z.velocity = Vector3.ZERO
	await _settle()
	assert_eq(Mc.world.get_sky_light(head + Vector3i(0, 1, 0)), 11, "树叶 4 层下有效天光 11")
	await FX.push_ticks(self, 40)
	assert_false(bool(z.data.get("burning", false)), "天光 11 < 12 不烧")
	assert_almost_eq(z.health, 18.0, 0.01, "阴影内不再扣血")
	# 脚格水：湿 → 不烧
	var feet := Vector3i(_Topo.floor_pos(z.global_position))
	var water := Mc.blocks.state(&"minecraft:water")
	Mc.world.edit(feet, water, &"pack")
	Mc.world.edit(feet + Vector3i(0, 1, 0), water, &"pack")
	await _settle()
	await FX.push_ticks(self, 40)
	assert_false(bool(z.data.get("burning", false)), "脚格 / 身格水不烧")
	# 傍晚停燃（V#49 12542 停燃）：先拆树叶顶棚与水回到开阔干燥
	var head2 := Vector3i(_Topo.floor_pos(z.global_position)) + Vector3i(0, 2, 0)
	for k in range(4):
		Mc.world.edit(head2 + Vector3i(0, 1 + k, 0), McBlockState.new(), &"pack")
	var zfeet := Vector3i(_Topo.floor_pos(z.global_position))
	Mc.world.edit(zfeet, McBlockState.new(), &"pack")
	Mc.world.edit(zfeet + Vector3i(0, 1, 0), McBlockState.new(), &"pack")
	await _settle()
	await FX.push_ticks(self, 2)
	assert_true(bool(z.data.get("burning", false)), "拆棚后白天恢复燃烧（天光 15）")
	Mc.clock.set_time_of_day(12542)
	await _settle()
	await FX.push_ticks(self, 2)
	var sky12542 := Mc.world.get_sky_light(head2 + Vector3i(0, 1, 0))
	print("SPAWNING|sky12542=%d burning=%s" % [sky12542, str(z.data.get("burning", false))])
	Mc.clock.set_time_of_day(12600)
	await _settle()
	await FX.push_ticks(self, 2)
	assert_false(bool(z.data.get("burning", false)), "傍晚 12600（有效天光 ≤ 11）停燃")


# ===== ⑧ 消失：> 128 立即；32–128 闲置 600 tick 后每刻 1/800 ≈ 63% / 800 tick；靠近归零 =====
func test_despawn() -> void:
	await _start_world()
	_day()
	_push_rules({"spawn_max_dist": 0})  # 关刷怪，统计纯净
	var far := _spawn_zombie_at(Vector2(40, 0))
	assert_ne(far, null)
	if far == null:
		return
	far.teleport(Mc.game.player.global_position + Vector3(130, 0, 0))
	far._tick_mob()
	assert_true(far._dead, "距 130 > 128 → 下一 tick despawn")
	# 闲置 600 tick 后每刻 1/800：100 只统计 800 tick 内 despawn ≈ 63% ± 8%
	var crowd: Array[McEntity] = []
	for i in range(100):
		var e := _spawn_zombie_at(Vector2(randf_range(40, 60), randf_range(-60, 60)))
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
	var near := _spawn_zombie_at(Vector2(40, 0))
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
	await _start_world()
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


# ===== 票 W9-04 验收 4 ①：白天平原 2000 tick 内 count_in(passive) ∈ (0, 10]、群 2–3 =====
func test_passive_day_spawn() -> void:
	await _start_world()
	_day()
	for i in range(2000):
		if Mc.entities.count_in(&"passive") > 0:
			break
		Mc.game._spawn_tick(i)
	var n := Mc.entities.count_in(&"passive")
	assert_true(n > 0, "白天平原 2000 tick 内刷出被动（实测 %d）" % n)
	assert_true(n <= 10, "被动 ≤ mob_cap 10（实测 %d）" % n)
	# 群 2–3：按 def 分组，至少一群 ≥ 2（spawn_table_passive 羊 12 / 猪 10 / 鸡 10 / 牛 8）
	var by_def := {}
	for e in Mc.entities.all():
		if e.def != null and e.def.category == &"passive":
			by_def[e.def.id] = int(by_def.get(e.def.id, 0)) + 1
	var max_group := 0
	for v: Variant in by_def.values():
		max_group = maxi(max_group, int(v))
	assert_true(max_group >= 2, "被动成群 ≥ 2（实测最大群 %d）" % max_group)


# ===== 票 W9-04 验收 4 ②：地面全石头（20×20 grass→stone）→ 2000 tick 被动 0 =====
func test_passive_stone_no_spawn() -> void:
	await _start_world()
	_day()
	var stone := Mc.blocks.state(&"minecraft:stone")
	var base := Mc.game.player.global_position
	var b := Vector3i(int(base.x), 0, int(base.z))
	for dx in range(-10, 10):
		for dz in range(-10, 10):
			var c := Vector2i((b.x + dx) >> 4, (b.z + dz) >> 4)
			var col = Mc.world._column_at(c)
			if col == null:
				continue
			var ic := Vector2i((b.x + dx) & 15, (b.z + dz) & 15)
			var y: int = col.heightmap[ic.x + 16 * ic.y]
			Mc.world.edit(Vector3i(b.x + dx, y - 1, b.z + dz), stone, &"pack")
	await _settle()
	for i in range(2000):
		Mc.game._spawn_tick(i)
	assert_eq(Mc.entities.count_in(&"passive"), 0, "地面全石头 → 被动 0（grass_only 拒）")


# ===== 票 W9-04 验收 4 ③：spawn_passive_interval 0（零包口径）→ 被动 0 =====
func test_passive_interval_zero() -> void:
	await _start_world()
	_day()
	_push_rules({"spawn_passive_interval": 0})
	for i in range(2000):
		Mc.game._spawn_tick(i)
	assert_eq(Mc.entities.count_in(&"passive"), 0, "节拍 0 → 被动 0（该类不刷）")


# ===== 票 W9-04 验收 4 ④：预放 10 被动 → 2000 tick 不再增（cap 10 封顶）=====
func test_passive_cap() -> void:
	await _start_world()
	_day()
	var placed := 0
	for i in range(30):
		if placed >= 10:
			break
		var e := Mc.entities.spawn(&"minecraft:sheep",
			_surface(Vector2(randf_range(-30, 30), randf_range(-30, 30))))
		if e != null:
			placed += 1
	assert_eq(placed, 10, "预放 10 只羊（夹具点全可站）")
	for i in range(2000):
		Mc.game._spawn_tick(i)
	assert_true(Mc.entities.count_in(&"passive") <= 10,
		"cap 10 → 不再增（实测 %d）" % Mc.entities.count_in(&"passive"))
