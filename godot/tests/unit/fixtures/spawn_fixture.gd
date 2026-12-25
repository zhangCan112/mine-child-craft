extends RefCounted

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")

const RADIUS := 9

static var _rule_handles: Array[int] = []

static func setup() -> void:
	Mc.clock.set_time_of_day(6000)
	Mc.entities._seq = 0
	if not Mc.entities._defs.has(&"test:creeper"):
		var c := McEntityDef.new()
		c.id = &"test:creeper"
		c.kind = &"mob"
		c.category = &"hostile"
		c.max_health = 20.0
		c.hitbox = Vector2(0.6, 1.7)
		c.spawn_group = Vector2i(4, 4)
		Mc.entities.register(c)

static func teardown(test: Node) -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	FX.rollback_defs()
	Mc.events.off_all(test)
	_WorldReset.reset_all(test)

static func start_world(test: Node, gen_animals := false) -> void:
	test.assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	var ov := {"worldgen_profile": "plains"}
	if not gen_animals:
		ov["spawn_gen_passive_chance"] = 0.0
	push_rules(ov)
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

static func settle(test: Node) -> void:
	for i in range(6):
		await test.get_tree().physics_frame
	await test.get_tree().process_frame

static func push_rules(extra: Dictionary) -> void:
	_rule_handles.append(FX.push_rules(extra))
