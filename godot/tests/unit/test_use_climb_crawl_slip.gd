extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const VANILLA := "res://packs/vanilla"
const OWNER := &"test:m3_05"

var p: McPlayer = null
var _block_owner: StringName = &""

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_reg_action(&"use")
	_reg_action(&"jump")
	_reg_action(&"sneak")
	_reg_action(&"forward")
	_reg_action(&"sprint")

func after_each() -> void:
	p = null
	if _block_owner != &"":
		Mc.blocks._rollback(_block_owner)
		_block_owner = &""
	_WorldReset.reset_all(self)

func _reg_action(name: StringName) -> void:
	var empty: Array[InputEvent] = []
	if not Mc.input._actions.has(name):
		Mc.input.register_action(name, empty)

func _column() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func _fill_ground() -> void:
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	Mc.world.fill(Vector3i(0, -1, 0), Vector3i(16, 1, 16), grass)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(16, 1, 16)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(8, -0.5, 8)
	add_child_autofree(body)

func _edit(pos: Vector3i, id: StringName) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), &"generation"))

func _register_block(id: StringName, tags: Array) -> void:
	var tag_list: Array[StringName] = []
	for t: Variant in tags:
		tag_list.append(StringName(String(t)))
	var def := McBlockDef.new()
	def.id = id
	def.tags = tag_list
	def.hitbox = "none"
	Mc.packs._loading_id = OWNER
	Mc.blocks._begin_pack(OWNER)
	Mc.blocks.register(def)
	Mc.blocks._end_pack()
	Mc.packs._loading_id = &""
	_block_owner = OWNER

func _player_at(pos: Vector3, yaw := 0.0) -> McPlayer:
	p = McPlayer.new()
	add_child_autofree(p)
	p.global_position = pos
	p.rotation.y = yaw
	return p

func _give(slot: int, id: StringName, count: int) -> void:
	var s := McStack.new()
	s.item_id = id
	s.count = count
	p.inventory.set_slot(slot, s)

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func test_use_entity_consumes_before_place() -> void:
	_column()
	_fill_ground()
	_player_at(Vector3(8.5, 0.1, 8.5))
	var e := Mc.entities.spawn(&"minecraft:pig", Vector3(8.5, 0.1, 6.5))
	assert_ne(e, null)
	if e != null:
		for s_v in (e._selector._slots as Array).duplicate():
			e.remove_goal(s_v["goal"] as McGoal)
	await _ticks(1)
	var rec: Array = []
	Mc.hooks.set_hook(&"use_entity", func(pl, ent, st) -> bool:
		rec.append([pl, ent, st])
		return true)
	_give(0, &"minecraft:dirt", 8)
	p._camera.rotation.x = -0.5
	var hit := p.look_target()
	assert_eq(hit.hit_kind, &"entity", "准星命中实体")
	assert_true(p._try_use(hit), "use_entity 消费")
	assert_eq(rec.size(), 1, "use_entity 恰一次")
	if rec.size() == 1:
		assert_eq(rec[0][0], p, "载荷 player")
		assert_eq(rec[0][1], e, "载荷 entity")
		assert_eq((rec[0][2] as McStack).item_id, &"minecraft:dirt", "载荷 stack")
	assert_eq(p.inventory.get_slot(0).count, 8, "消费 → 不再放块，栈不变")

func test_use_item_consumes_block_face() -> void:
	_column()
	_fill_ground()
	_edit(Vector3i(4, 1, 4), &"minecraft:stone")
	_player_at(Vector3(4.5, 0.1, 7.5))
	var calls: Array = []
	Mc.hooks.set_hook(&"use_item", func(pl, st, h) -> bool:
		calls.append([pl, st, h])
		return true)
	_give(0, &"minecraft:dirt", 8)
	var hit := p.look_target()
	assert_eq(hit.hit_kind, &"block", "准星命中方块")
	assert_true(p._try_use(hit), "use_item 消费")
	assert_eq(calls.size(), 1, "use_item 恰一次")
	if calls.size() == 1:
		assert_eq(calls[0][0], p, "载荷 player")
		assert_eq((calls[0][1] as McStack).item_id, &"minecraft:dirt", "载荷 stack")
		assert_eq(calls[0][2], hit, "载荷 hit")
	assert_eq(p.inventory.get_slot(0).count, 8, "消费 → 栈不变")
	assert_true(Mc.world.get_block(Vector3i(4, 1, 5)).is_air(), "消费 → 未放块")

func test_use_item_empty_look_and_empty_hand() -> void:
	_column()
	_fill_ground()
	_player_at(Vector3(0.5, 0.1, 0.5))
	var calls: Array = []
	Mc.hooks.set_hook(&"use_item", func(_pl, _st, _h) -> bool:
		calls.append(1)
		return true)
	_give(0, &"minecraft:dirt", 4)
	assert_eq(p.look_target().hit_kind, &"none", "空指方向")
	assert_true(p._try_use(p.look_target()), "空指 use_item 消费")
	assert_eq(calls.size(), 1, "use_item 恰一次")
	p.inventory.set_slot(0, McStack.new())
	calls.clear()
	assert_false(p._try_use(p.look_target()), "空手 → 不消费也无放置")
	assert_eq(calls.size(), 0, "空手 use_item 不触发")

func test_use_item_release_charge_and_slot_cancel() -> void:
	_column()
	_fill_ground()
	_player_at(Vector3(0.5, 0.1, 0.5))
	var rel: Array = []
	Mc.hooks.set_hook(&"use_item_release", func(pl, st, charge) -> void:
		rel.append([pl, st, charge]))
	_give(0, &"minecraft:dirt", 4)
	_give(3, &"minecraft:dirt", 4)
	Input.action_press(&"mc_use")
	await FX.ticks(self, 6)
	Input.action_release(&"mc_use")
	await FX.ticks(self, 1)
	assert_eq(rel.size(), 1, "按住 5+ 刻松开 → use_item_release 恰一次")
	if rel.size() == 1:
		assert_eq(rel[0][0], p, "载荷 player")
		assert_eq((rel[0][1] as McStack).item_id, &"minecraft:dirt", "载荷 stack")
		assert_gte(int(rel[0][2]), 4, "charge >= 4")
	rel.clear()
	Input.action_press(&"mc_use")
	await FX.ticks(self, 2)
	p.selected_slot = 3
	Input.action_release(&"mc_use")
	await FX.ticks(self, 2)
	assert_eq(rel.size(), 0, "切格中断 → 不触发释放")

func test_climb_jump_sneak_slow_fall_no_fall_damage() -> void:
	_column()
	_fill_ground()
	_register_block(&"test:m3_ladder", [&"minecraft:climbable"])
	_edit(Vector3i(8, 0, 4), &"test:m3_ladder")
	_edit(Vector3i(8, 1, 4), &"test:m3_ladder")
	_player_at(Vector3(8.5, 0.1, 4.5))
	await _ticks(2)
	assert_true(p._on_climbable, "脚格 + 胸格 climbable → 爬梯态")
	Input.action_press(&"mc_jump")
	await _ticks(2)
	assert_almost_eq(float(p._v.y), 0.2, 0.05, "按 jump → v.y = climb_speed")
	Input.action_release(&"mc_jump")
	Input.action_press(&"mc_sneak")
	await _ticks(2)
	assert_eq(float(p._v.y), 0.0, "按 sneak → 抓梯悬停")
	Input.action_release(&"mc_sneak")
	await _ticks(2)
	assert_between(float(p._v.y), -0.2, -0.02, "松开 → 慢降（不低于 -climb_max_fall）")
	assert_eq(float(p.get("_fall")), 0.0, "爬梯期 _fall 恒零")
	var waited := 0
	while not p.is_on_floor() and waited < 120:
		await _ticks(1)
		waited += 1
	assert_true(p.is_on_floor(), "已落地")
	assert_eq(p.health, 20.0, "爬梯免摔伤")
	assert_eq(float(p.get("_fall")), 0.0, "落地 _fall = 0")

func test_crawl_pose_auto_enter_and_exit() -> void:
	_column()
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(16, 1, 16)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(8, -0.5, 8)
	add_child_autofree(body)
	var roof := StaticBody3D.new()
	roof.collision_layer = 1
	var rshape := CollisionShape3D.new()
	var rbox := BoxShape3D.new()
	rbox.size = Vector3(6, 1, 2)
	rshape.shape = rbox
	roof.add_child(rshape)
	roof.position = Vector3(11, 1.5, 4.5)
	add_child_autofree(roof)
	for dx in range(6):
		_edit(Vector3i(8 + dx, 1, 4), &"minecraft:stone")
	_player_at(Vector3(10.5, 0.1, 4.5))
	await _ticks(2)
	assert_eq(p._pose_applied, &"crawl", "1 格隧道 → 自动匍匐")
	assert_almost_eq(float(p._shape.shape.height), 0.6, 0.01, "匍匐碰撞箱高 0.6")
	assert_almost_eq(p.eye_pos().y - p.global_position.y, 0.4, 0.01, "匍匐眼高 0.4")
	p.teleport(Vector3(15.5, 0.1, 4.5))
	await _ticks(2)
	assert_eq(p._pose_applied, &"stand", "走出隧道 → 恢复站立")

func test_ice_slip_vs_grass_baseline() -> void:
	var grass := await _slide_on(&"minecraft:grass_block")
	var ice := await _slide_on(&"minecraft:ice")
	assert_between(grass, 0.05, 0.8, "草地减速与 M2 基线同量级")
	assert_gt(ice, 1.0, "冰面滑出 1 格以上")
	assert_gt(ice, grass * 2, "冰面滑行显著大于草地")

func _slide_on(id: StringName) -> float:
	if p != null and is_instance_valid(p):
		p.free()
	p = null
	for cx in range(3):
		var col := ColumnScript.new(cx, 0)
		col.state = ColumnScript._GENERATED
		Mc.world._put_column(Vector2i(cx, 0), col)
	Mc.world.fill(Vector3i(0, -1, 0), Vector3i(48, 1, 4), Mc.blocks.state(id))
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(64, 1, 8)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(32, -0.5, 4)
	add_child_autofree(body)
	_player_at(Vector3(2.5, 0.1, 0.5), -PI / 2)
	await _ticks(3)
	assert_almost_eq(p._ground_slipperiness(), 0.0 if id == &"minecraft:grass_block" else 0.98,
		0.001, "脚下格滑度查表")
	Input.action_press(&"mc_forward")
	Input.action_press(&"mc_sprint")
	await _ticks(60)
	Input.action_release(&"mc_forward")
	Input.action_release(&"mc_sprint")
	var x0: float = p.global_position.x
	await _ticks(40)
	var dist: float = p.global_position.x - x0
	print("[M3-05] %s 释放后滑行 %.3f 格" % [id, dist])
	return dist

func test_fire_block_tag_ignites() -> void:
	_column()
	_fill_ground()
	_register_block(&"test:m3_fire", [&"minecraft:fire"])
	_edit(Vector3i(8, 0, 4), &"test:m3_fire")
	FX.push_rules({"fire_duration_ticks": 300, "fire_damage_ticks": 20, "fire_damage": 1.0})
	_player_at(Vector3(8.5, 0.1, 4.5))
	Mc.game.player = p
	await _ticks(25)
	assert_gt(int(p.get("_fire_ticks")), 0, "火方块 tag → 点燃")
	assert_lt(p.health, 20.0, "着火扣血")

func test_cactus_tag_adjacent_damage() -> void:
	_column()
	_fill_ground()
	_register_block(&"test:m3_cactus", [&"minecraft:cactus"])
	_edit(Vector3i(9, 0, 4), &"test:m3_cactus")
	FX.push_rules({"cactus_damage_ticks": 10, "cactus_damage": 1.0})
	_player_at(Vector3(8.5, 0.1, 4.5))
	Mc.game.player = p
	await _ticks(25)
	assert_lt(p.health, 20.0, "贴靠仙人掌 tag → 扣血")

func test_powder_snow_freeze_and_respawn_reset() -> void:
	_column()
	_fill_ground()
	_register_block(&"test:m3_snow", [&"minecraft:powder_snow"])
	_edit(Vector3i(8, 0, 4), &"test:m3_snow")
	FX.push_rules({"freeze_ticks": 40, "freeze_damage": 1.0})
	_player_at(Vector3(8.5, 0.1, 4.5))
	Mc.game.player = p
	await _ticks(12)
	assert_gt(int(p.get("_snow_ticks")), 0, "细雪格累计冻结刻")
	await _ticks(75)
	assert_lt(p.health, 20.0, "冻结扣血")
	p.request_respawn()
	assert_eq(int(p.get("_snow_ticks")), 0, "重生清零 _snow_ticks")
