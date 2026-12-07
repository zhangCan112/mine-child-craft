## test_spawning_passive.gd — test
## 职责：票 W9-04 验收 4 GUT（被动节拍组）——白天平原刷被动 ∈ (0, 10] 且成群 ≥ 2 / 石头地不刷 / 节拍 0 不刷 / 预放 10 封顶不再增（票 R1-04 ③：自 test_spawning.gd 拆出；2000 tick 直连 _spawn_tick 为本套件主要耗时）
## interface: test_passive_day_spawn / test_passive_stone_no_spawn / test_passive_interval_zero / test_passive_cap（GUT）
## 依赖: spawn_fixture（def / 真世界 / 昼夜 / 可站格 / rule 句柄）、Mc.game._spawn_tick 直连（纯函数无 await）
## 可测性: headless GUT（godot-headless.test.js 包装）；被动节拍按 rule spawn_passive_interval，2000 tick 覆盖多个节拍
## 禁止事项: 不碰 addons/；不改引擎只调公开面 + 白盒列读（测试允许）
extends GutTest

const SF := preload("res://tests/unit/fixtures/spawn_fixture.gd")


func before_each() -> void:
	SF.setup()


func after_each() -> void:
	# 票 R1-03：reset_all 的共享状态候选 = test_terrain_plains::test_generation_fast_path 泄漏的 GenProbe 生成器（owner 空、
	# 不随包回滚）——每个生成列 (5,70,5) 多一块石头，heightmap 抬高 ⇒ 刷怪点 ground = stone ≠ grass_block ⇒ 被动 grass_only 全拒
	SF.teardown(self)


# ===== 票 W9-04 验收 4 ①：白天平原 2000 tick 内 count_in(passive) ∈ (0, 10]、群 2–3 =====
func test_passive_day_spawn() -> void:
	await SF.start_world(self)
	SF.day()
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
	await SF.start_world(self)
	SF.day()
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
	await SF.settle(self)
	for i in range(2000):
		Mc.game._spawn_tick(i)
	assert_eq(Mc.entities.count_in(&"passive"), 0, "地面全石头 → 被动 0（grass_only 拒）")


# ===== 票 W9-04 验收 4 ③：spawn_passive_interval 0（零包口径）→ 被动 0 =====
func test_passive_interval_zero() -> void:
	await SF.start_world(self)
	SF.day()
	SF.push_rules({"spawn_passive_interval": 0})
	for i in range(2000):
		Mc.game._spawn_tick(i)
	assert_eq(Mc.entities.count_in(&"passive"), 0, "节拍 0 → 被动 0（该类不刷）")


# ===== 票 W9-04 验收 4 ④：预放 10 被动 → 2000 tick 不再增（cap 10 封顶）=====
func test_passive_cap() -> void:
	await SF.start_world(self)
	SF.day()
	var placed := 0
	for i in range(30):
		if placed >= 10:
			break
		var e := Mc.entities.spawn(&"minecraft:sheep",
			SF.surface(self, Vector2(randf_range(-30, 30), randf_range(-30, 30))))
		if e != null:
			placed += 1
	assert_eq(placed, 10, "预放 10 只羊（夹具点全可站）")
	for i in range(2000):
		Mc.game._spawn_tick(i)
	assert_true(Mc.entities.count_in(&"passive") <= 10,
		"cap 10 → 不再增（实测 %d）" % Mc.entities.count_in(&"passive"))
