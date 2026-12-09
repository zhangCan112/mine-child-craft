## spawn_fixture.gd — test
## 职责：票 W7-05 / W9-04 刷怪套件公共夹具（票 R1-04 ③：test_spawning.gd 单件 632 s 拆 3 套件后抽出）——实体序号 _seq 归零、
##   test:creeper 自带登记、真世界 start_world（vanilla 生成器 + 光照，半径 9）、昼夜切换、敌对实体枚举 / 清场、列内可站格、预放僵尸、光照结算、rule 覆盖句柄（票 R2-10：原版 def 改由 vanilla 清单登记，夹具不再预登）
## interface: setup(test) / teardown(test) / start_world(test) / night() / day() / hostiles() / clear_hostiles() / surface(test, offset) / spawn_zombie_at(test, offset) / settle(test) / push_rules(test, extra)
## 依赖: goal_fixture、world_reset.reset_all、vanilla 包、Mc.game.start_world / _spawn_tick、world_topology、chunk_column
## 可测性: headless GUT（test_spawning_ring / test_spawning_cap / test_spawning_passive 三套件共用；本文件无断言）
## 禁止事项: 不碰 addons/；不改引擎只调公开面 + 白盒列读（测试允许）；RADIUS 9 = 玩家区块 ± 8 的 cap 池（17×17 = 289）须全加载，不可缩
extends RefCounted

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")

const RADIUS := 9

static var _rule_handles: Array[int] = []


# 每用例：白天起手（防上一用例的夜在 start_world 期间刷怪）+ _seq 归零 + def 自带
static func setup() -> void:
	Mc.clock.set_time_of_day(6000)
	# 票 R1-04 ⑧：实体 rng 种子 = hash([world.seed, def.id, 进程级 _seq])（同 R1-03 aquatic 根因）——前序套件 spawn 次数改 _seq ⇒
	# test_burn 的僵尸随机轨迹变（item_entity → spawning 实测：40 tick 内走出树荫，天光 11 < 12 不烧红）→ 每用例从 0 起算
	Mc.entities._seq = 0
	# 票 R2-10：vanilla 清单已登记全部实体 def（随包登记 / 卸包回滚）⇒ 夹具不再在载包前预登 zombie / sheep / arrow
	#（原 R1-04 ⑧ 的补登在此与清单登记相撞：push_error「重复 id」+ 夹具 owner 的登记跨用例泄漏）。
	# 不载包的零包用例需要 def 时自己调 FX.register_defs()，teardown 经 FX.rollback_defs() 回滚
	if not Mc.entities._defs.has(&"test:creeper"):
		var c := McEntityDef.new()
		c.id = &"test:creeper"
		c.kind = &"mob"
		c.category = &"hostile"
		c.max_health = 20.0
		c.hitbox = Vector2(0.6, 1.7)
		c.spawn_group = Vector2i(4, 4)
		Mc.entities.register(c)


# rule 句柄还原 + 事件摘订阅 + 全量复位（钩子表 / Settings / 物理帧率 / 实体缓存 / 生成器表；R1-03）
static func teardown(test: Node) -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	FX.rollback_defs()  # 票 R2-10：摘除零包用例补登的夹具 owner def（不泄漏到后续套件的 vanilla 载入）
	Mc.events.off_all(test)
	_WorldReset.reset_all(test)


# 真世界（vanilla 生成器 + 光照 + 规则）；大预算解耦墙钟（test_block_light 同口径）
# 票 R2-10：缺省关掉「地形生成动物群」——R=9 夹具世界起手会带约 200 只动物跑 AI（本夹具三套件实测慢约一倍）；
# 本夹具的用例验的是周期性刷新（上限 10），动物不是对象 ⇒ 显式关；验地形生成的用例自行用 rule 句柄开并手动生成列
static func start_world(test: Node, gen_animals := false) -> void:
	test.assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	if not gen_animals:
		push_rules({"spawn_gen_passive_chance": 0.0})
	# 票 R2-06：start_world 缺省只等内圈 2 就绪即返回；本夹具要在整个 RADIUS=9 范围内放怪 / 取列，显式等全量就绪（与旧行为一致）
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": RADIUS, "ready_radius": RADIUS})
	test.assert_true(ok, "start_world 前置")
	Mc.game._scheduler.set_budget_usec(10_000_000)


static func night() -> void:
	Mc.clock.set_time_of_day(18000)


static func day() -> void:
	Mc.clock.set_time_of_day(6000)


static func hostiles() -> Array[McEntity]:
	var out: Array[McEntity] = []
	for e in Mc.entities.all():
		if e.def != null and e.def.category == &"hostile":
			out.append(e)
	return out


static func clear_hostiles() -> void:
	for e in hostiles():
		e.despawn(false)


# 列内可站格（白盒 heightmap；测试允许）
static func surface(test: Node, offset: Vector2) -> Vector3:
	var base: Vector3 = Mc.game.player.global_position
	var p := _Topo.floor_pos(base + Vector3(offset.x, 0, offset.y))
	var c := _Topo.chunk_of(p)
	var col = Mc.world._column_at(c)
	if col == null:
		return Vector3.ZERO
	var ic := _Topo.in_chunk(p)
	var h: int = col.heightmap[ic.x + 16 * ic.z]
	return Vector3(p.x + 0.5, h, p.z + 0.5)


static func spawn_zombie_at(test: Node, offset: Vector2) -> McEntity:
	var pos := surface(test, offset)
	if pos == Vector3.ZERO:
		return null
	return Mc.entities.spawn(&"minecraft:zombie", pos)


# 编辑 → 光照 job 结算（≥ 2 帧，取 6 带余量；test_block_light 同口径）
static func settle(test: Node) -> void:
	for i in range(6):
		await test.get_tree().physics_frame
	await test.get_tree().process_frame


static func push_rules(extra: Dictionary) -> void:
	_rule_handles.append(FX.push_rules(extra))
