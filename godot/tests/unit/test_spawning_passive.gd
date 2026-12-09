## test_spawning_passive.gd — test
## 职责：票 W9-04 验收 4 GUT（被动节拍组）——白天平原刷被动 ∈ (0, 10] 且成群 ≥ 2 / 石头地不刷 / 节拍 0 不刷 / 预放 10 封顶不再增（票 R1-04 ③：自 test_spawning.gd 拆出）；票 R2-10：节拍刻全量扫描候选 / 列新生成带动物群且不受类别上限封顶 / 概率 0 不刷 / LOADING 入表路径不刷 / 批量桥接管列同样生成（R=4 小世界）
## interface: test_passive_day_spawn / test_passive_stone_no_spawn / test_passive_interval_zero / test_passive_cap · test_passive_beat_scans_all_candidates / test_gen_spawn_group_on_new_column / test_gen_spawn_zero_rule_no_animals / test_gen_spawn_not_on_restored_column / test_gen_spawn_on_bridge_handled_column / test_gen_passive_not_growing_across_reload（R2-12 ①）（GUT）
## 依赖: spawn_fixture（def / 真世界 / 昼夜 / 可站格 / rule 句柄）、Mc.game._spawn_tick 直连、internal/spawn_engine.tick 白盒、Mc.game._streamer._do_gen / set_executor 白盒（纯函数无 await）
## 可测性: headless GUT（godot-headless.test.js 包装）；被动节拍按 rule spawn_passive_interval，2000 tick 覆盖多个节拍；R2-10 各例用 can_spawn 计数探针钩子，不跑周期刷怪 tick；世界起手带地形生成动物 ⇒ W9-04 四例先清场
## 禁止事项: 不碰 addons/；不改引擎只调公开面 + 白盒列读（测试允许）；R2-10 例的动物只来自列生成路径（新列远离加载区）
extends GutTest

const SF := preload("res://tests/unit/fixtures/spawn_fixture.gd")
const _SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

# 票 R2-03 轮转切片的每刻扫描下限（修复前 passive 节拍刻最多扫这么多候选；R2-10 ① 的对照值）
const SLICE_MIN := 25
# vanilla rules.json mob_cap.passive（测试基准；R2-10 ② 用它证明地形生成路径不受类别上限封顶）
const PASSIVE_CAP := 10
# R2-10：新生成列的落点（远离 R=4 加载区，(60..99, 30) 共 40 列）
const GEN_ORIGIN := Vector2i(60, 30)
const GEN_COLS := 40


func before_each() -> void:
	SF.setup()


func after_each() -> void:
	# 票 R1-03：reset_all 的共享状态候选 = test_terrain_plains::test_generation_fast_path 泄漏的 GenProbe 生成器（owner 空、
	# 不随包回滚）——每个生成列 (5,70,5) 多一块石头，heightmap 抬高 ⇒ 刷怪点 ground = stone ≠ grass_block ⇒ 被动 grass_only 全拒
	SF.teardown(self)


# 票 R2-10：世界起手已带地形生成动物（不受类别上限封顶）⇒ 验周期性刷新的四例先清场被动
func _clear_passives() -> void:
	for e in Mc.entities.all():
		if e.def != null and e.def.category == &"passive":
			e.despawn(false)


# ===== 票 W9-04 验收 4 ①：白天平原 2000 tick 内 count_in(passive) ∈ (0, 10]、群 2–3 =====
func test_passive_day_spawn() -> void:
	await SF.start_world(self)
	SF.day()
	_clear_passives()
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
	_clear_passives()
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
	_clear_passives()
	SF.push_rules({"spawn_passive_interval": 0})
	for i in range(2000):
		Mc.game._spawn_tick(i)
	assert_eq(Mc.entities.count_in(&"passive"), 0, "节拍 0 → 被动 0（该类不刷）")


# ===== 票 W9-04 验收 4 ④：预放 10 被动 → 2000 tick 不再增（cap 10 封顶；周期性刷新路径的上限门不受 R2-10 影响）=====
func test_passive_cap() -> void:
	await SF.start_world(self)
	SF.day()
	_clear_passives()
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


# ===== 票 R2-10：小世界 + 地形生成动物群五例 =====

# R=4 小世界（81 列；vanilla 包 + 真玩家 + 真光照）
func _start_small_world() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 4, "ready_radius": 4})
	assert_true(ok, "R=4 start_world 前置")


# R2-10 各例共用 rule：地形生成概率 / 群规模 / 被动表只留羊（夹具只自带 sheep）。
# mob_cap 不覆盖 = vanilla 缺省 passive 10：地形生成路径的 ctx 带 from_generation ⇒ VanillaPack 跳过上限门，
# 40 列 × 4 只须远超 10（② 的断言）
func _push_gen_rules(chance: float) -> void:
	SF.push_rules({
		"spawn_gen_passive_chance": chance,
		"spawn_gen_group_min": 4,
		"spawn_gen_group_max": 4,
		"spawn_table_passive": {"minecraft:sheep": 1},
	})


# can_spawn 计数探针（转发原钩子，不改判定）；返回计数盒（calls = 调用数，gen_flagged = ctx 带 from_generation 的次数）
func _probe_can_spawn() -> Dictionary:
	var box := {"calls": 0, "gen_flagged": 0}
	var base := Mc.hooks.get_hook(&"can_spawn")
	Mc.hooks.set_hook(&"can_spawn", func(def: McEntityDef, pos: Vector3, ctx: Dictionary) -> bool:
		box["calls"] = int(box["calls"]) + 1
		if ctx.has("from_generation"):
			box["gen_flagged"] = int(box["gen_flagged"]) + 1
		return bool(base.call(def, pos, ctx)) if base.is_valid() else false)
	return box


# 某列内的被动实体
func _passives_in(c: Vector2i) -> Array[McEntity]:
	var out: Array[McEntity] = []
	for e in Mc.entities.all():
		if e.def != null and e.def.category == &"passive" \
				and _Topo.chunk_of(_Topo.floor_pos(e.global_position)) == c:
			out.append(e)
	return out


# 经 streamer 的 gen job 新生成 GEN_COLS 列（列新生成分支）
func _generate_columns() -> void:
	for i in range(GEN_COLS):
		Mc.game._streamer._do_gen(GEN_ORIGIN.x + i, GEN_ORIGIN.y)


# ===== 票 R2-10 ③ ①：passive 节拍刻扫描全部候选（修复前只扫 k ≤ SLICE_MIN 个，必红）=====
func test_passive_beat_scans_all_candidates() -> void:
	await _start_small_world()
	SF.day()
	# 只留 passive 一类跑（hostile 表清空）；钩子恒假 ⇒ 计数 = 进入环带的尝试数
	SF.push_rules({"spawn_table": {}, "spawn_table_extra": {},
		"spawn_table_passive": {"minecraft:sheep": 1}})
	var box := _probe_can_spawn()
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261209
	Mc.clock.tick_count = 0  # 被动节拍看 n % spawn_passive_interval：置节拍刻（teardown 全量复位）
	_SpawnEngine.tick(Mc.world, Mc.game.player, rng)
	var calls := int(box["calls"])
	assert_true(calls > 0, "节拍刻 passive 有尝试（实测钩子调用 %d）" % calls)
	assert_true(calls > SLICE_MIN,
		"节拍刻尝试数超过轮转切片下限 %d（R=4 共 81 候选，减去 24 格内环带外者；实测 %d）" % [SLICE_MIN, calls])
	assert_eq(int(box["gen_flagged"]), 0, "周期性刷新的 ctx 不带 from_generation（上限门照常）")


# ===== 票 R2-10 ③ ②：新生成 40 列（概率 1、vanilla 上限 10）→ 每个带群的列恰一群、规模在区间内、全站草方块、
# 钩子被调且带 from_generation、被动总数超过 mob_cap.passive（地形生成路径不受类别上限封顶——lead 裁决 1）=====
func test_gen_spawn_group_on_new_column() -> void:
	await _start_small_world()
	SF.day()
	_push_gen_rules(1.0)
	var box := _probe_can_spawn()
	_generate_columns()
	assert_true(int(box["calls"]) > 0, "can_spawn 钩子被调用（实测 %d）" % int(box["calls"]))
	assert_eq(int(box["gen_flagged"]), int(box["calls"]), "列生成路径每次调钩子都带 from_generation")
	var total := 0
	var herded := 0
	var one_herd_ok := true
	var size_ok := true
	var grass_ok := true
	for i in range(GEN_COLS):
		var c := Vector2i(GEN_ORIGIN.x + i, GEN_ORIGIN.y)
		var herd := _passives_in(c)
		if herd.is_empty():
			continue  # 列内随机格落在非草面（水面 / 钩子拒）⇒ 本列不带群（原版同为概率性）
		herded += 1
		total += herd.size()
		if herd.size() > 4:
			size_ok = false
		var ids := {}
		for e in herd:
			ids[e.def.id] = true
			var foot = Mc.world.get_block(Vector3i(int(e.global_position.x),
				int(e.global_position.y) - 1, int(e.global_position.z)))
			if foot == null or foot.def_id != &"minecraft:grass_block":
				grass_ok = false
		if ids.size() != 1:
			one_herd_ok = false  # 同列多种 def = 不止一群
	assert_true(herded >= GEN_COLS / 2, "新生成列过半带群（实测 %d / %d 列）" % [herded, GEN_COLS])
	assert_true(one_herd_ok, "每个带群列恰一群（同列单一 def）")
	assert_true(size_ok, "群规模不超 rule 上界 4（实测总 %d）" % total)
	assert_true(grass_ok, "全部站在草方块上（can_spawn 草方块门生效）")
	assert_true(total > PASSIVE_CAP,
		"地形生成路径不受 mob_cap.passive %d 封顶（实测 %d）" % [PASSIVE_CAP, total])


# ===== 票 R2-10 ③ ③：spawn_gen_passive_chance 0（零包口径）→ 新生成列不带动物 =====
func test_gen_spawn_zero_rule_no_animals() -> void:
	await _start_small_world()
	SF.day()
	_push_gen_rules(0.0)
	var box := _probe_can_spawn()
	_generate_columns()
	var n := 0
	for i in range(GEN_COLS):
		n += _passives_in(Vector2i(GEN_ORIGIN.x + i, GEN_ORIGIN.y)).size()
	assert_eq(n, 0, "概率 0 → 40 个新生成列被动 0")
	assert_eq(int(box["calls"]), 0, "概率 0 → 不调 can_spawn（列生成路径）")


# ===== 票 R2-10 ③ ④：同一列 LOADING 入表路径（读档口径）→ _do_gen 只推进状态机，不触发动物群 =====
func test_gen_spawn_not_on_restored_column() -> void:
	await _start_small_world()
	SF.day()
	_push_gen_rules(1.0)
	# 存档入表列的形态：列已在表且 LOADING（McSave.load 口径）；内容按生成器出（平原草地）
	var c := Vector2i(GEN_ORIGIN.x, GEN_ORIGIN.y)
	var col = Mc.world._gen_chunk(c.x, c.y)
	col.state = _Column._LOADING
	var box := _probe_can_spawn()
	Mc.game._streamer._do_gen(c.x, c.y)
	assert_eq(int(box["calls"]), 0, "LOADING 入表路径不调 can_spawn（不触发地形生成动物群）")
	assert_eq(_passives_in(c).size(), 0, "LOADING 入表路径该列被动 0")


# ===== 票 R2-10（lead 裁决 2）：批量桥接管的列同样带动物群——桥口径 = exec 返回 HANDLED，列稍后由桥自行调
# _gen_commit（缺省 generated）⇒ 替身执行器照此做，断言该列出一群 =====
func test_gen_spawn_on_bridge_handled_column() -> void:
	await _start_small_world()
	SF.day()
	_push_gen_rules(1.0)
	var st: Node = Mc.game._streamer
	var handled: String = st.HANDLED
	st.set_executor(func(kind: String, req: Dictionary):
		if kind != "gen":
			return null  # mesh 不接管，落回缺省
		var bc := Vector2i(int(req["cx"]), int(req["cz"]))
		st._gen_commit(bc, Mc.world._gen_chunk(bc.x, bc.y))  # 桥内部 commit 口径（不传 generated）
		return handled)
	var c := Vector2i(GEN_ORIGIN.x, GEN_ORIGIN.y)
	st._do_gen(c.x, c.y)
	var herd := _passives_in(c)
	assert_false(herd.is_empty(), "桥接管的新生成列带动物群（实测 %d 只）" % herd.size())
	assert_true(herd.size() <= 4, "群规模不超 rule 上界 4（实测 %d）" % herd.size())
	st.set_executor(Callable())


# ===== 票 R2-12 ①：存档 → 重进 3 次被动总数不增长（修复前 end_world 不清实体 ⇒ 每会话 +本世界地形生成数）=====
# 判据：首次进场被动数 n0 > 0；每次 end_world(true) 后实体清单为空；同槽重进后被动数 == n0（地形生成 rng 由种子 × 列坐标派生，
# 同 seed 同分布；周期性刷新关掉 = 只留地形生成路径，排除节拍刻补刷的抖动）
func test_gen_passive_not_growing_across_reload() -> void:
	var slot := 1
	Mc.save.delete(slot)
	SF.push_rules({"spawn_passive_interval": 0})
	var opts := {"seed": 1, "view_radius": 3, "ready_radius": 3, "save_slot": slot}
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	_push_gen_rules(0.5)
	var ok: bool = await Mc.game.start_world(opts)
	assert_true(ok, "首次 start_world 前置")
	var n0 := Mc.entities.count_in(&"passive")
	assert_true(n0 > 0, "首次进场带地形生成动物（实测 %d）" % n0)
	for i in range(3):
		var ended := {"ok": false}
		Mc.events.on(&"world_ended", func() -> void: ended["ok"] = true)
		await Mc.game.end_world(true)
		assert_true(bool(ended["ok"]), "第 %d 次 end_world 派发 world_ended" % (i + 1))
		assert_eq(Mc.entities.all().size(), 0, "第 %d 次 end_world 后实体清单为空" % (i + 1))
		assert_eq(Mc.entities._pending.size(), 0, "第 %d 次 end_world 后挂起表为空" % (i + 1))
		var ok2: bool = await Mc.game.start_world(opts)
		assert_true(ok2, "第 %d 次重进 start_world 前置" % (i + 1))
		var n := Mc.entities.count_in(&"passive")
		# 容差 ≤ 一群（rule 上界 4）：重进以存档出生点重定心，边缘一列是否在加载区与首次起手的螺旋找点不同 ⇒ 该列的群可有可无；
		# 「增长」的判据 = 超过一群（修复前每会话 +n0）
		assert_true(n <= n0 and n0 - n <= 4,
			"第 %d 次重进被动数不增长（首次 %d，实测 %d）" % [i + 1, n0, n])
	Mc.save.delete(slot)
