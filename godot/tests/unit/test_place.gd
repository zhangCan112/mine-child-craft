extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"

const STONE := Vector3i(4, 0, 4)
const PLACE := Vector3i(4, 1, 4)

var _player: McPlayer = null
var _edited: Array = []

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	_fill(STONE, &"minecraft:stone")
	_edited = []

func after_each() -> void:
	Mc.game.player = null
	if _player != null and is_instance_valid(_player):
		_player.free()
	_player = null
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.events.off_all(self)
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")

func _fill(pos: Vector3i, id: StringName) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), &"generation"))

func _player_ready() -> McPlayer:
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.global_position = Vector3(4.5, 0, 7.5)
	Mc.game.player = _player
	return _player

func _slot(id: StringName) -> void:
	var s := McStack.new()
	s.item_id = id
	s.count = 16
	_player.inventory.set_slot(_player.selected_slot, s)

func _hit(pos: Vector3i, kind := &"block", normal := Vector3(0, 1, 0), dist := 3.2) -> McRayHit:
	var h := McRayHit.new()
	h.hit_kind = kind
	h.block_pos = pos
	h.block = Mc.world.get_block(pos)
	h.normal = normal
	h.position = Vector3(pos) + Vector3(0.5, 0.5, 0.5) + normal * 0.5
	if dist > 0:
		var eye := _player.eye_pos()
		var dir := h.position - eye
		if dir.length() > 0.001:
			h.position = eye + dir.normalized() * dist
	return h

func test_out_of_reach() -> void:
	_player_ready()
	_slot(&"minecraft:dirt")
	assert_false(_player._try_place(_hit(STONE, &"block", Vector3(0, 1, 0), 5.0)),
		"触距外放置失败")
	assert_true(Mc.world.get_block(PLACE).is_air(), "触距外目标格无变化")
	assert_true(_player._try_place(_hit(STONE, &"block", Vector3(0, 1, 0), 3.2)),
		"触距内成功")

func test_target_replaceable() -> void:
	_player_ready()
	_slot(&"minecraft:dirt")
	_fill(PLACE, &"minecraft:stone")
	assert_false(_player._try_place(_hit(STONE, &"block", Vector3(0, 1, 0), 3.2)),
		"目标格不可替换 → 失败")
	_fill(PLACE, &"minecraft:water")
	assert_true(_player._try_place(_hit(STONE, &"block", Vector3(0, 1, 0), 3.2)),
		"replaceable 水 → 覆盖成功")
	assert_eq(Mc.world.get_block(PLACE).def_id, &"minecraft:dirt", "水被泥覆盖")

func test_player_overlap_fails() -> void:
	_player_ready()
	_slot(&"minecraft:dirt")
	var feet_cell := Vector3i(4, 0, 7)
	var h := McRayHit.new()
	h.hit_kind = &"block"
	h.block_pos = feet_cell + Vector3i(0, -1, 0)
	h.block = Mc.world.get_block(h.block_pos)
	h.normal = Vector3(0, 1, 0)
	h.position = Vector3(4.5, 0, 7.5)
	await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().process_frame
	assert_false(_player._try_place(h), "与玩家碰撞箱重叠 → 失败")
	assert_true(Mc.world.get_block(feet_cell).is_air(), "玩家所在格未被填")

func test_item_entity_excluded() -> void:
	_player_ready()
	_slot(&"minecraft:dirt")
	Mc.entities.spawn(&"mc:item", Vector3(4.5, 1.0, 4.5), {
		"stack": {"item_id": &"minecraft:stick", "count": 1, "data": {}},
	})
	Mc.entities.spawn(&"mc:xp_orb", Vector3(4.5, 1.2, 4.5), {"value": 1})
	assert_true(_player._try_place(_hit(STONE, &"block", Vector3(0, 1, 0), 3.2)),
		"只有 item / xp_orb 重叠 → 成功")
	assert_eq(Mc.world.get_block(PLACE).def_id, &"minecraft:dirt", "放置生效")

func test_torch_support() -> void:
	_player_ready()
	_slot(&"minecraft:torch")
	assert_true(_player._try_place(_hit(STONE, &"block", Vector3(0, 1, 0), 3.2)),
		"火把放石顶成功")
	assert_eq(Mc.world.get_block(PLACE).def_id, &"minecraft:torch", "火把就位")
	assert_false(_player._try_place(_hit(PLACE, &"block", Vector3(0, 1, 0), 3.2)),
		"火把上放火把 → 无支撑失败")
	assert_true(Mc.world.get_block(PLACE + Vector3i(0, 1, 0)).is_air(), "空中格未变")

func test_facing_and_axis() -> void:
	_player_ready()
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(64, 1, 64)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(0, -0.5, 0)
	add_child_autofree(body)
	_slot(&"minecraft:furnace")
	var hit := McRayHit.new()
	hit.hit_kind = &"block"
	hit.block_pos = STONE
	hit.block = Mc.world.get_block(STONE)
	hit.normal = Vector3(0, 1, 0)
	hit.position = Vector3(4.5, 1.0, 4.5)
	assert_true(_player._try_place(hit), "熔炉放置成功")
	assert_eq(Mc.world.get_block(PLACE).get_prop(&"facing"), &"south", "facing = 玩家反向（south）")
	_slot(&"minecraft:oak_log")
	var side_z := McRayHit.new()
	side_z.hit_kind = &"block"
	side_z.block_pos = STONE
	side_z.block = Mc.world.get_block(STONE)
	side_z.normal = Vector3(0, 0, 1)
	side_z.position = Vector3(4.5, 0.5, 5.0)
	assert_true(_player._try_place(side_z), "原木放侧面成功")
	var log_pos := STONE + Vector3i(0, 0, 1)
	assert_eq(Mc.world.get_block(log_pos).get_prop(&"axis"), &"z", "南向面 → axis z")
	var side_x := McRayHit.new()
	side_x.hit_kind = &"block"
	side_x.block_pos = STONE
	side_x.block = Mc.world.get_block(STONE)
	side_x.normal = Vector3(1, 0, 0)
	side_x.position = Vector3(5.0, 0.5, 4.5)
	assert_true(_player._try_place(side_x), "原木放东向侧面成功")
	assert_eq(Mc.world.get_block(STONE + Vector3i(1, 0, 0)).get_prop(&"axis"), &"x", "东向面 → axis x")
	var top := McRayHit.new()
	top.hit_kind = &"block"
	top.block_pos = log_pos
	top.block = Mc.world.get_block(log_pos)
	top.normal = Vector3(0, 1, 0)
	top.position = Vector3(4.5, 1.0, 5.0)
	assert_true(_player._try_place(top), "原木放原木顶成功")
	assert_eq(Mc.world.get_block(log_pos + Vector3i(0, 1, 0)).get_prop(&"axis"), &"y", "顶面 → axis y")

func test_success_event_and_stack() -> void:
	_player_ready()
	_slot(&"minecraft:dirt")
	await _ticks(1)
	_edited = []
	Mc.events.on(&"block_edited", func(pos, old, new, cause) -> void:
		_edited.append([pos, old, new, cause]))
	var before := _player.inventory.get_slot(_player.selected_slot).count
	assert_true(_player._try_place(_hit(STONE, &"block", Vector3(0, 1, 0), 3.2)), "放置成功")
	assert_eq(_player.inventory.get_slot(_player.selected_slot).count, before - 1, "栈 −1")
	_edited = []
	await _ticks(1)
	assert_eq(_edited.size(), 1, "block_edited 恰一次（下一 tick 结算）")
	if _edited.size() == 1:
		assert_eq(_edited[0][0], PLACE, "载荷 pos")
		assert_eq((_edited[0][1] as McBlockState).def_id, &"", "载荷 old = 空气（def_id 空）")
		assert_eq((_edited[0][2] as McBlockState).def_id, &"minecraft:dirt", "载荷 new = 泥土")
		assert_eq(_edited[0][3], &"player_place", "载荷 cause = player_place")
	var zero := _hit(STONE, &"block", Vector3.ZERO, 3.2)
	var cnt := _player.inventory.get_slot(_player.selected_slot).count
	assert_false(_player._try_place(zero), "normal ZERO → 无")
	assert_eq(_player.inventory.get_slot(_player.selected_slot).count, cnt, "栈不变")
	_player.inventory.set_slot(_player.selected_slot, McStack.new())
	assert_false(_player._try_place(_hit(STONE, &"block", Vector3(0, 1, 0), 3.2)), "空手 → 无")

func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame
	await get_tree().physics_frame
	await get_tree().process_frame
