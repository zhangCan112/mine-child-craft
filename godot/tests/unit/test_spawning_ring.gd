## test_spawning_ring.gd — test
## 职责：票 W7-05 验收 GUT（环带 / 亮度门组）——零包 1000 tick 不刷不烧不消失 / 夜晚地表成群 / 火把 6 格内无 spawn /
##   白天敌对只落天光 ≤ 7 / 抽签 sky 7 ≈ 12.5% 且 sky 15 恒拒（票 R1-04 ③：自 test_spawning.gd 拆出）
## interface: test_zero_pack / test_night_spawn / test_torch_blocks / test_day_no_spawn / test_sky_roll（GUT）
## 依赖: spawn_fixture（def / 真世界 / 昼夜 / 可站格）、Mc.game._spawn_tick 直连（纯函数无 await）
## 可测性: headless GUT（godot-headless.test.js 包装）；概率 ≥ 100 样本（抽签 12.5% ±3%）
## 禁止事项: 不碰 addons/；不改引擎只调公开面 + 白盒列读（测试允许）
extends GutTest

const SF := preload("res://tests/unit/fixtures/spawn_fixture.gd")
const SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")


func before_each() -> void:
	SF.setup()


func after_each() -> void:
	SF.teardown(self)


# ===== ⓪ T3 零包：1000 tick 不刷怪 / 不燃烧 / 不消失 =====
func test_zero_pack() -> void:
	# 无包（world_reset 已卸干净）+ 夹具列（不走 start_world 流式——mesh bridge canonical defs
	# 会推"未注册 minecraft:stone"错；夹具列零光照引擎，get_sky_light 走 heightmap 直灌 = 15）
	SF.FX.put_column()
	var col2 := _Column.new(12, 0)
	col2.state = _Column._GENERATED
	Mc.world._put_column(Vector2i(12, 0), col2)
	SF.FX.put_floor_body(self)  # 零包：blocks 未注册，只放地面刚体（fill_floor 会 edit grass_block → push_error）
	SF.FX.make_player(self, Vector3(2.5, 1.1, 2.5))
	# 票 R2-10：夹具不再预登原版 def（vanilla 清单登记）；本例不载包 ⇒ 自己补登僵尸，teardown 回滚
	SF.FX.register_defs()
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
	await SF.start_world(self)
	SF.night()
	for i in range(200):
		if SF.hostiles().size() >= 4:
			break
		Mc.game._spawn_tick(i)
	assert_true(SF.hostiles().size() >= 4, "夜晚地表 200 tick 内 count_in(hostile) ≥ 4")


# ===== ② 火把 6 格内 1000 tick 无 spawn（方块光 14 ⇒ can_spawn 拒）=====
func test_torch_blocks() -> void:
	await SF.start_world(self)
	SF.night()
	var pos := SF.surface(self, Vector2(30, 0))
	assert_true(Mc.world.edit(Vector3i(pos), Mc.blocks.state(&"minecraft:torch"), &"pack"),
		"放火把")
	await SF.settle(self)
	var torch := Vector3i(pos)
	assert_eq(Mc.world.get_block_light(torch), 14, "火把格方块光 14")
	SF.clear_hostiles()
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
	await SF.start_world(self)
	SF.day()
	SF.clear_hostiles()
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
	SF.clear_hostiles()
	SF.push_rules({"spawn_max_sky_light": 0})
	var n2 := 0
	Mc.events.on(&"entity_spawned", func(_e: McEntity) -> void:
		n2 += 1)
	for i in range(1000):
		Mc.game._spawn_tick(i)
	assert_eq(n2, 0, "spawn_max_sky_light 0 → 白天 1000 tick 不刷")


# ===== ④ 抽签：sky 7 通过 ≈ 1/8；sky 15 恒拒；树叶顶棚天光实测钉死 =====
func test_sky_roll() -> void:
	await SF.start_world(self)
	SF.night()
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
