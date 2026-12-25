extends RefCounted

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

static var _registered: Dictionary = {}

static func setup(parent: Node, def_paths: Array[String]) -> void:
	assert(parent != null, "夹具 parent 必填")
	assert_true_pack()
	FX.register_defs()
	Mc.world._columns.clear()
	for path in def_paths:
		var def: McEntityDef = load(path)
		if not Mc.entities._defs.has(def.id):
			Mc.entities.register(def)
		_registered[def.id] = true
	FX.put_column()
	FX.fill_floor(parent)
	Mc.clock.set_time_of_day(18000)
	await ticks(parent, 1)

static func teardown(parent: Node) -> void:
	if parent.is_inside_tree():
		parent.get_tree().paused = false
	if Mc.hud != null:
		Mc.hud._close_all()
		Mc.hud._on_world_ended()
	Mc.events.off_all(parent)
	Mc.clock.set_time_of_day(0)
	Mc.game.player = null
	for c in parent.get_children():
		if c is McPlayer or c is StaticBody3D:
			c.free()
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.world._columns.clear()
	Mc.clock.set_time_of_day(_WorldReset.NOON)
	Mc.packs.unload(&"vanilla")
	_WorldReset.reset_all(parent)

static func assert_true_pack() -> void:
	var ok := Mc.packs.load("res://packs/vanilla")
	assert(ok or Mc.packs.has(&"vanilla"), "vanilla 载入")

static func ticks(node: Node, n: int) -> void:
	await FX.push_ticks(node, n)
