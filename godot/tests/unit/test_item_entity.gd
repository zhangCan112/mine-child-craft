extends GutTest

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

var _picked: Array = []
var _sub := -1

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_fixture_column()
	_picked = []
	await get_tree().process_frame

func after_each() -> void:
	Mc.game.player = null
	if _sub >= 0:
		Mc.events.off(_sub)
		_sub = -1
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")

func _fixture_column() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func _fixture_floor() -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(64, 1, 64)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(0, -0.5, 0)
	add_child_autofree(body)

func _fixture_block_floor() -> void:
	var col = Mc.world._column_at(Vector2i.ZERO)
	var stone := Mc.blocks.state(&"minecraft:stone")
	for lx in range(16):
		for lz in range(16):
			col.set_block(Vector3i(lx, -1, lz), stone)

func _make_player(pos: Vector3) -> McPlayer:
	var p := McPlayer.new()
	p.position = pos
	add_child_autofree(p)
	Mc.game.player = p
	return p

func _item(id: StringName, count: int, pos: Vector3, thrown := false) -> McEntity:
	var data := {"stack": {"item_id": id, "count": count, "data": {}}}
	if thrown:
		data["thrown"] = true
	return Mc.entities.spawn(&"mc:item", pos, data)

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func test_natural_pickup_delay() -> void:
	_fixture_floor()
	var p := _make_player(Vector3(4.5, 0, 0.5))
	_sub = Mc.events.on(&"item_picked_up", func(pl, st: McStack) -> void:
		_picked.append([pl, st]))
	var e := _item(&"minecraft:stick", 1, Vector3(4.5, 0.4, 0.5))
	await FX.ticks(self, 9)
	assert_eq(p.inventory.count_of(&"minecraft:stick"), 0, "第 9 tick 未拾取")
	assert_true(is_instance_valid(e), "实体仍在")
	await FX.ticks(self, 1)
	assert_eq(p.inventory.count_of(&"minecraft:stick"), 1, "第 10 tick 入包")
	assert_eq(_picked.size(), 1, "item_picked_up 恰一次")
	if _picked.size() == 1:
		assert_true(_picked[0][0] is Node3D, "载荷 1 = 玩家节点")
		assert_true(_picked[0][1] is McStack, "载荷 2 = API §3.10 McStack")
		assert_eq((_picked[0][1] as McStack).item_id, &"minecraft:stick", "McStack.item_id")
		assert_eq((_picked[0][1] as McStack).count, 1, "McStack.count")

func test_thrown_pickup_delay() -> void:
	_fixture_floor()
	var p := _make_player(Vector3(4.5, 0, 0.5))
	var e := _item(&"minecraft:stick", 1, Vector3(4.5, 0.4, 0.5), true)
	assert_eq(e._pickup_delay, 40, "thrown 初值 = rule pickup_delay_thrown_ticks")
	await FX.ticks(self, 39)
	assert_eq(p.inventory.count_of(&"minecraft:stick"), 0, "第 39 tick 未拾取")
	await FX.ticks(self, 1)
	assert_eq(p.inventory.count_of(&"minecraft:stick"), 1, "第 40 tick 拾取")

func test_merge_distance() -> void:
	_fixture_floor()
	var a := _item(&"minecraft:stick", 32, Vector3(4, 0.1, 0.5))
	var b := _item(&"minecraft:stick", 32, Vector3(4.75, 0.1, 0.5))
	await _ticks(1)
	assert_eq(Mc.entities.all().size(), 1, "相距 0.75 → 下一 tick 并为一堆")
	if not Mc.entities.all().is_empty():
		assert_eq(a._stack().count, 64, "合并后 count = 64")
	var c := _item(&"minecraft:stick", 32, Vector3(8, 0.1, 0.5))
	var d := _item(&"minecraft:stick", 32, Vector3(8.76, 0.1, 0.5))
	await _ticks(1)
	assert_eq(Mc.entities.all().size(), 3, "相距 0.76 → 不合并（余 a+c+d）")
	var f := _item(&"minecraft:dirt", 32, Vector3(12, 0.1, 0.5))
	var g := _item(&"minecraft:apple", 32, Vector3(12.5, 0.1, 0.5))
	await _ticks(1)
	assert_eq(Mc.entities.all().size(), 5, "不同 id → 不合并（a+c+d+f+g）")

func test_merge_tolerates_freed_grid_entry() -> void:
	_fixture_floor()
	var a := _item(&"minecraft:stick", 1, Vector3(4, 0.1, 0.5))
	var stale = _item(&"minecraft:stick", 1, Vector3(4.75, 0.1, 0.5))
	Mc.entities._forget(stale)
	stale.free()
	McEntity._item_grid.clear()
	McEntity._item_grid[McEntity._item_grid_cell(4, 0)] = [a, stale]
	McEntity._item_grid_tick = int(Mc.clock.tick_count)
	a._try_merge({"merge": 0.75})
	assert_eq(a._stack().count, 1, "格子表里只剩已释放的条目：跳过、不合并、不报错")
	Mc.entities._clear_all()
	assert_true(McEntity._item_grid.is_empty() and McEntity._item_grid_tick == -1, "实体清单清空时合并格子表一并清空")

func test_despawn_and_unload_pause() -> void:
	_fixture_floor()
	var e := _item(&"minecraft:stick", 1, Vector3(6.5, 0.1, 0.5))
	e._age = 5999
	await _ticks(2)
	assert_true(not is_instance_valid(e), "age 5999 再 2 tick → 消失")
	var e2 := _item(&"minecraft:stick", 1, Vector3(6.5, 0.1, 0.5))
	Mc.world._columns.erase(Vector2i.ZERO)
	await _ticks(3)
	assert_eq(e2._age, 0, "列卸载 → _age 暂停不增")
	_fixture_column()
	await FX.ticks(self, 1)
	assert_eq(e2._age, 1, "列恢复 → 继续计时")

func test_full_inventory_stays() -> void:
	_fixture_floor()
	var p := _make_player(Vector3(4.5, 0, 0.5))
	for i in range(36):
		var s := McStack.new()
		s.item_id = &"minecraft:dirt"
		s.count = 64
		p.inventory.set_slot(i, s)
	var e := _item(&"minecraft:dirt", 5, Vector3(4.5, 0.4, 0.5))
	await FX.ticks(self, 9)
	assert_eq(e._pickup_delay, 1, "第 9 tick 防抖倒数到 1")
	await FX.ticks(self, 1)
	assert_true(is_instance_valid(e), "满包 → 实体留在原地")
	assert_eq(e.data["stack"]["count"], 5, "count 不变")
	assert_eq(e._pickup_delay, 10, "防抖 _pickup_delay = rule pickup_delay_ticks")
	assert_eq(p.inventory.count_of(&"minecraft:dirt"), 36 * 64, "包未变")
	await FX.ticks(self, 1)
	assert_eq(e._pickup_delay, 9, "第 11 tick 重新倒数")

func test_gravity_and_friction() -> void:
	_fixture_floor()
	var e := _item(&"minecraft:stick", 1, Vector3(8.5, 10, 0.5))
	var sim_y := 10.0
	var sim_v := 0.0
	var sim_ticks := 0
	while sim_y > 0.0 and sim_ticks < 200:
		sim_y += sim_v
		if sim_y < 0.0:
			sim_y = 0.0
		sim_v = (sim_v - 0.04) * 0.98
		sim_ticks += 1
	var real_ticks := 0
	var t0: int = Mc.clock.tick_count
	while real_ticks < 200:
		await get_tree().physics_frame
		real_ticks = Mc.clock.tick_count - t0
		if is_instance_valid(e) and e.is_on_floor():
			break
	assert_true(is_instance_valid(e), "实体落地仍在")
	assert_almost_eq(e.global_position.y, 0.0, 0.05, "落在地面 y = 0")
	assert_true(absi(real_ticks - sim_ticks) <= 1,
		"落地 tick 实测 %d vs 序列 %d（±1）" % [real_ticks, sim_ticks])
	e.launch(Vector3(10, 0, 0))
	for i in range(5):
		var prev: float = e._v.x
		await FX.ticks(self, 1)
		assert_almost_eq(e._v.x, prev * 0.91, 0.0001, "落地后水平 _v.x × 0.91（第 %d tick）" % i)

func test_save_list_roundtrip_and_pending() -> void:
	_fixture_floor()
	var e1 := _item(&"minecraft:stick", 3, Vector3(4, 0.1, 0.5))
	var e2 := _item(&"minecraft:dirt", 7, Vector3(6, 0.1, 0.5))
	var e3 := _item(&"minecraft:apple", 1, Vector3(8, 0.1, 0.5))
	var orb := Mc.entities.spawn(&"mc:xp_orb", Vector3(10, 0.1, 0.5), {"value": 5})
	var snap := Mc.entities._save_list()
	assert_eq(snap.size(), 4, "快照收 3 item + 1 xp_orb")
	for e in [e1, e2, e3, orb]:
		Mc.entities._forget(e)
		e.free()
	assert_eq(Mc.entities.all().size(), 0, "清场")
	Mc.entities._load_list(snap)
	assert_eq(Mc.entities.all().size(), 4, "load 后同位置同 data 各一")
	var ok := 0
	for entry in snap:
		for e in Mc.entities.all():
			var pos_a: Array = entry["pos"]
			var pos := Vector3(pos_a[0], pos_a[1], pos_a[2])
			if e.position.distance_to(pos) < 0.001 \
					and JSON.stringify(e.data) == JSON.stringify(entry["data"]):
				ok += 1
	assert_eq(ok, 4, "位置与 data 全部对上")
	Mc.world._columns.erase(Vector2i.ZERO)
	var pend := [{"id": "mc:item", "pos": [12.5, 0.1, 0.5],
		"data": {"stack": {"item_id": "minecraft:stick", "count": 2, "data": {}}}}]
	Mc.entities._load_list(pend)
	assert_eq(Mc.entities.all().size(), 4, "列未加载 → 实体不出现")
	_fixture_column()
	await get_tree().physics_frame
	await get_tree().process_frame
	assert_eq(Mc.entities.all().size(), 5, "列就绪 → 挂起实体恢复")

func test_void_items_despawn_and_load_filter() -> void:
	_fixture_floor()
	var e := _item(&"minecraft:stick", 1, Vector3(6.5, -129, 0.5))
	var orb := Mc.entities.spawn(&"mc:xp_orb", Vector3(8.5, -129, 0.5), {"value": 3})
	await _ticks(1)
	assert_true(not is_instance_valid(e), "y < minY-64 的掉落物下一 tick 清除")
	assert_true(not is_instance_valid(orb), "y < minY-64 的经验球下一 tick 清除")
	var keep := _item(&"minecraft:stick", 1, Vector3(6.5, -127, 0.5))
	await _ticks(1)
	assert_true(is_instance_valid(keep), "y = minY-63 仍保留")
	Mc.entities._forget(keep)
	keep.free()
	var before := Mc.entities.all().size()
	Mc.entities._load_list([
		{"id": "mc:item", "pos": [6.5, -200.0, 0.5],
			"data": {"stack": {"item_id": "minecraft:stick", "count": 1, "data": {}}}},
		{"id": "mc:xp_orb", "pos": [8.5, -200.0, 0.5], "data": {"value": 1}},
		{"id": "mc:item", "pos": [10.5, 0.1, 0.5],
			"data": {"stack": {"item_id": "minecraft:stick", "count": 1, "data": {}}}},
	])
	assert_eq(Mc.entities.all().size(), before + 1, "读档跳过虚空掉落物与经验球，近地掉落物照常恢复")

func test_resting_item_sleeps_and_wakes_when_support_removed() -> void:
	_fixture_floor()
	_fixture_block_floor()
	var e := _item(&"minecraft:stick", 1, Vector3(4.5, 0.2, 4.5))
	await _ticks(12)
	assert_true(is_instance_valid(e), "落地仍在")
	assert_true(e._item_resting, "落地且下方有方块时进入休眠")
	assert_false(e.is_physics_processing(), "休眠期关闭每物理帧 move_and_slide")
	var col = Mc.world._column_at(Vector2i.ZERO)
	col.set_block(Vector3i(4, -1, 4), McBlockState.new())
	await _ticks(8)
	assert_true(is_instance_valid(e), "支撑移除后实体仍在")
	assert_false(e._item_resting, "支撑移除后唤醒")
	assert_true(e.is_physics_processing(), "唤醒后恢复物理帧")

func test_resting_item_pickup_and_merge() -> void:
	_fixture_floor()
	_fixture_block_floor()
	var p := _make_player(Vector3(4.5, 0.1, 4.5))
	var e := _item(&"minecraft:stick", 1, Vector3(4.5, 0.2, 4.5), true)
	await _ticks(16)
	assert_true(is_instance_valid(e), "thrown 40 tick 前未拾取")
	assert_true(e._item_resting, "拾取延迟期间保持休眠")
	await _ticks(26)
	assert_eq(p.inventory.count_of(&"minecraft:stick"), 1, "休眠中仍按 40 tick 拾取")
	p.position = Vector3(12.5, 0.1, 12.5)
	var a := _item(&"minecraft:stick", 32, Vector3(6.5, 0.2, 6.5))
	await _ticks(12)
	assert_true(a._item_resting, "合并候选先休眠")
	var b := _item(&"minecraft:stick", 32, Vector3(7.0, 0.2, 6.5))
	assert_not_null(b, "新掉落物生成")
	await _ticks(2)
	var items := 0
	var total := 0
	for ent in Mc.entities.all():
		if ent.def.kind == &"item":
			items += 1
			total += int(ent.data["stack"]["count"])
	assert_eq(items, 1, "新掉落物并入休眠掉落物后仅剩一个 item 实体")
	assert_eq(total, 64, "合并后 count = 64")

func test_far_item_freezes_and_wakes() -> void:
	_fixture_floor()
	for cx in range(0, 8):
		var col := ColumnScript.new(cx, 0)
		col.state = ColumnScript._GENERATED
		Mc.world._put_column(Vector2i(cx, 0), col)
	var p := _make_player(Vector3(4.5, 0.1, 0.5))
	var e := _item(&"minecraft:stick", 1, Vector3(100.5, 0.2, 0.5))
	await _ticks(2)
	assert_true(is_instance_valid(e), "远处实体仍在")
	assert_true(e._item_dormant, "超出 entity_tick_range 后冻结")
	assert_false(e.is_physics_processing(), "冻结期关闭物理帧")
	assert_false(e.is_processing(), "冻结期关闭渲染旋转帧回调")
	var age0: int = e._age
	await _ticks(3)
	assert_eq(e._age, age0, "冻结期寿命计时暂停")
	p.position = Vector3(98.5, 0.1, 0.5)
	await _ticks(1)
	assert_false(e._item_dormant, "玩家靠近后唤醒")
	assert_true(e.is_physics_processing(), "唤醒后物理帧恢复")
	assert_true(e.is_processing(), "唤醒后旋转帧回调恢复")

func test_rules_drive_behavior() -> void:
	_fixture_floor()
	assert_almost_eq(float(Rule.value(&"item_merge_dist")), 0.75, 0.0001, "vanilla 包供 0.75")
	assert_eq(int(Rule.value(&"item_despawn_ticks")), 6000, "vanilla 包供 6000")
	assert_eq(int(Rule.value(&"pickup_delay_ticks")), 10, "vanilla 包供 10")
	assert_eq(int(Rule.value(&"pickup_delay_thrown_ticks")), 40, "vanilla 包供 40")

func test_block_drop_shows_own_texture() -> void:
	var e := _item(&"minecraft:cobblestone", 3, Vector3(4.5, 0.3, 4.5))
	assert_not_null(e, "掉落物生成")
	if e == null:
		return
	await get_tree().process_frame
	var mi := (e.get("_visual") as Variant) as MeshInstance3D
	assert_not_null(mi, "方块掉落物是网格")
	if mi == null or mi.mesh == null:
		return
	var mat := mi.mesh.surface_get_material(0) as StandardMaterial3D
	assert_not_null(mat, "方块掉落物有材质")
	if mat == null:
		return
	assert_not_null(mat.albedo_texture, "方块掉落物贴图取自方块图集（修复前恒为无贴图的灰块）")
	var grid := int(Mc.world.block_material.get_meta(&"atlas_grid", 16))
	assert_eq(grid, 32, "vanilla 图集 32×32 格（512 图集）")
	assert_almost_eq(mat.uv1_scale.x, 1.0 / float(grid), 0.0001, "UV 缩放到单个图集格（1/%d）" % grid)
	assert_false(is_zero_approx(mat.uv1_offset.x), "UV 偏移指向圆石所在格")
	var other := _item(&"minecraft:oak_planks", 1, Vector3(6.5, 0.3, 4.5))
	await get_tree().process_frame
	var mi2 := (other.get("_visual") as Variant) as MeshInstance3D
	if mi2 != null and mi2.mesh != null:
		var mat2 := mi2.mesh.surface_get_material(0) as StandardMaterial3D
		if mat2 != null:
			assert_true(mat2.uv1_offset != mat.uv1_offset, "不同方块落到不同图集格")

func test_non_block_drop_shows_item_icon() -> void:
	var e := _item(&"minecraft:apple", 2, Vector3(4.5, 0.3, 4.5))
	assert_not_null(e, "掉落物生成")
	if e == null:
		return
	await get_tree().process_frame
	var sp := (e.get("_visual") as Variant) as Sprite3D
	assert_not_null(sp, "非方块掉落物是图标精灵")
	if sp == null:
		return
	assert_eq(sp.texture, Mc.items.get_def(&"minecraft:apple").icon, "精灵贴图 = 物品图标")
	assert_eq(sp.billboard, BaseMaterial3D.BILLBOARD_ENABLED, "始终面向相机")
	assert_almost_eq(sp.pixel_size * 16.0, float(Rule.read(&"item_hitbox", 0.25)), 0.01,
		"图标高度 = 掉落物碰撞尺寸")
