extends RefCounted

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")

const DEF_OWNER := &"test:goal_fixture"

static func register_defs() -> void:
	register_paths(["res://packs/vanilla/entities/zombie.tres", "res://packs/vanilla/entities/arrow.tres"])

static func register_paths(paths: Array[String]) -> void:
	var prev: StringName = Mc.entities._loading_id
	Mc.entities._loading_id = DEF_OWNER
	for res_path in paths:
		var def: McEntityDef = load(res_path)
		if not Mc.entities._defs.has(def.id):
			Mc.entities.register(def)
	Mc.entities._loading_id = prev

static func rollback_defs() -> void:
	Mc.entities._rollback(DEF_OWNER)

static func put_column() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

static func fill_floor(parent: Node) -> void:
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	Mc.world.fill(Vector3i(0, -1, 0), Vector3i(16, 1, 16), grass)
	put_floor_body(parent)

static func put_floor_body(parent: Node) -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(16, 1, 16)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(8, -0.5, 8)
	parent.add_child(body)

static func put_water(from: Vector3i) -> void:
	var water := Mc.blocks.state(&"minecraft:water")
	for dx in 3:
		for dz in 3:
			Mc.world.edit(from + Vector3i(dx, 0, dz), water, &"generation")

static func make_player(parent: Node, pos: Vector3) -> McPlayer:
	var p := McPlayer.new()
	p.position = pos
	parent.add_child(p)
	Mc.game.player = p
	return p

static func push_ticks(node: Node, n: int) -> void:
	for i in range(n * 3):
		await node.get_tree().physics_frame
	await node.get_tree().process_frame

static func steps(node: Node, n: int) -> void:
	var extra := 0 if Engine.is_in_physics_frame() else 1
	for i in range(n + extra):
		await node.get_tree().physics_frame

static func ticks(node: Node, n: int) -> void:
	var target: int = Mc.clock.tick_count + n
	while Mc.clock.tick_count < target:
		await node.get_tree().physics_frame

class Hog extends Node:
	var usec := 150000
	var active := false
	var frames := 0

	func _process(_delta: float) -> void:
		if not active:
			return
		frames += 1
		var end := Time.get_ticks_usec() + usec
		while Time.get_ticks_usec() < end:
			pass

static func push_rules(extra: Dictionary) -> int:
	var base := Mc.hooks.get_hook(&"rule")
	var cb := func(name: StringName, default: Variant) -> Variant:
		if extra.has(String(name)):
			return extra[String(name)]
		if base.is_valid():
			return base.call(name, default)
		return default
	return Mc.hooks.set_hook(&"rule", cb)

static func pop_rules(handle: int) -> void:
	if handle > 0:
		Mc.hooks.reset(handle)
