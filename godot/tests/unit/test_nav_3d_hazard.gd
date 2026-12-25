extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Nav3D := preload("res://mc_engine/internal/nav_3d.gd")

const WALKER := &"test:nav3d_walker"

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.put_column()
	FX.fill_floor(self)

func after_each() -> void:
	Mc.game.player = null
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.entities._defs.erase(WALKER)
	Mc.entities._def_owner.erase(WALKER)
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")
	_WorldReset.reset_all(self)

func _put(pos: Vector3i, id: StringName, props: Dictionary = {}) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id, props), &"generation"),
		"edit %s = %s" % [str(pos), String(id)])

func _spawn_walker(pos: Vector3) -> McEntity:
	if not Mc.entities._defs.has(WALKER):
		var d := McEntityDef.new()
		d.id = WALKER
		d.kind = &"mob"
		d.physics_kind = &"character"
		d.category = &"passive"
		d.max_health = 10.0
		d.move_speed = 0.3
		d.follow_range = 16.0
		d.hitbox = Vector2(0.6, 1.8)
		var prev := Mc.entities._loading_id
		Mc.entities._loading_id = &"test:nav3d"
		Mc.entities.register(d)
		Mc.entities._loading_id = prev
	return Mc.entities.spawn(WALKER, pos)

func _cell_of(wp: Dictionary) -> Vector3i:
	var pos: Vector3 = wp.pos
	return Vector3i(int(pos.x), int(pos.y), int(pos.z))

func test_under_roof_path() -> void:
	for x in range(4, 12):
		_put(Vector3i(x, 3, 8), &"minecraft:stone")
	var p := _Nav3D.find_path(Vector3i(3, 0, 8), Vector3i(11, 0, 8))
	assert_gt(p.size(), 0, "顶棚下 3D 路径存在")
	if p.size() == 0:
		return
	assert_eq(p[0].pos, Vector3(3.5, 0.0, 8.5), "起点")
	assert_eq(p[p.size() - 1].pos, Vector3(11.5, 0.0, 8.5), "终点")
	for wp: Dictionary in p:
		assert_eq(float(wp.pos.y), 0.0, "全程在下层 y=0（%s）" % str(wp.pos))

func test_staircase_multi_level() -> void:
	for z in range(0, 16):
		for y in range(0, 4):
			if z != 8:
				_put(Vector3i(7, y, z), &"minecraft:stone")
	_put(Vector3i(6, 0, 8), &"minecraft:stone")
	for x in range(7, 9):
		for y in range(0, 2):
			_put(Vector3i(x, y, 8), &"minecraft:stone")
	_put(Vector3i(9, 0, 8), &"minecraft:stone")
	var p := _Nav3D.find_path(Vector3i(4, 0, 8), Vector3i(11, 0, 8))
	assert_gt(p.size(), 0, "台阶联通上层的 3D 路径存在")
	if p.size() == 0:
		return
	var tops := 0
	var jumps := 0
	for wp: Dictionary in p:
		var pos: Vector3 = wp.pos
		if pos.y == 2.0:
			tops += 1
		if bool(wp.jump):
			jumps += 1
		var inside := int(pos.x) >= 7 and int(pos.x) <= 8 and int(pos.z) == 8 and pos.y <= 1.0
		assert_false(inside, "不穿实体平台（%s）" % str(pos))
	assert_gt(tops, 0, "路径登上上层平台")
	assert_gt(jumps, 0, "含上跳节点")
	assert_eq(p[p.size() - 1].pos, Vector3(11.5, 0.0, 8.5), "终点")

func test_hazard_detour() -> void:
	_put(Vector3i(7, 0, 8), &"minecraft:cactus")
	var p := _Nav3D.find_path(Vector3i(3, 0, 8), Vector3i(11, 0, 8))
	assert_gt(p.size(), 0, "存在绕行路径")
	if p.size() == 0:
		return
	for wp: Dictionary in p:
		assert_ne(_cell_of(wp), Vector3i(7, 0, 8), "路径零危险格（%s）" % str(wp.pos))

func test_lava_sealed_unreachable() -> void:
	for z in range(0, 16):
		_put(Vector3i(8, 0, z), &"minecraft:lava")
	var p := _Nav3D.find_path(Vector3i(4, 0, 8), Vector3i(12, 0, 8))
	assert_eq(p.size(), 0, "岩浆墙封死 → 空数组")
	var t := _Nav3D.find_path(Vector3i(4, 0, 8), Vector3i(8, 0, 8))
	assert_eq(t.size(), 0, "岩浆格不可站 → 空数组")

func test_water_cost_prefers_dry_bridge() -> void:
	for x in range(6, 10):
		for z in range(0, 16):
			_put(Vector3i(x, 0, z), &"minecraft:water")
	for x in range(6, 10):
		_put(Vector3i(x, 0, 8), &"minecraft:stone")
	var p := _Nav3D.find_path(Vector3i(4, 0, 8), Vector3i(12, 0, 8))
	assert_gt(p.size(), 0, "有干燥陆桥 → 可达")
	if p.size() == 0:
		return
	assert_eq(p.size(), 9, "直线过桥 9 节点最短")
	for wp: Dictionary in p:
		var c := _cell_of(wp)
		if c.x >= 6 and c.x <= 9:
			assert_eq(c.z, 8, "只走干燥陆桥不走水（%s）" % str(wp.pos))
	for x in range(6, 10):
		_put(Vector3i(x, 0, 8), &"minecraft:water")
	var p2 := _Nav3D.find_path(Vector3i(4, 0, 8), Vector3i(12, 0, 8))
	assert_gt(p2.size(), 0, "陆桥拆除后仍可渡水到达")

func test_climb_ladder() -> void:
	for y in range(1, 4):
		_put(Vector3i(7, y, 8), &"minecraft:ladder")
	var shut := _Nav3D.find_path(Vector3i(7, 0, 8), Vector3i(7, 3, 8), {"can_climb": false})
	assert_eq(shut.size(), 0, "未开攀爬 → 梯格不可通行")
	var p := _Nav3D.find_path(Vector3i(7, 0, 8), Vector3i(7, 3, 8), {"can_climb": true})
	assert_eq(p.size(), 4, "垂直攀爬 4 节点")
	if p.size() != 4:
		return
	assert_false(bool(p[0].climb), "起点无 climb")
	for i in range(1, 4):
		assert_eq(int(p[i].pos.y), i, "逐格上升")
		assert_true(bool(p[i].climb), "climb 标记")

func test_doors() -> void:
	for z in range(0, 16):
		if z == 8:
			continue
		for y in range(0, 3):
			_put(Vector3i(8, y, z), &"minecraft:stone")
	_put(Vector3i(8, 0, 8), &"minecraft:oak_door")
	_put(Vector3i(8, 1, 8), &"minecraft:oak_door")
	var shut := _Nav3D.find_path(Vector3i(6, 0, 8), Vector3i(10, 0, 8))
	assert_eq(shut.size(), 0, "关门阻挡")
	var open_way := _Nav3D.find_path(Vector3i(6, 0, 8), Vector3i(10, 0, 8), {"can_open_doors": true})
	assert_gt(open_way.size(), 0, "can_open_doors 可穿门格")
	_put(Vector3i(8, 0, 8), &"minecraft:oak_door", {"open": true})
	_put(Vector3i(8, 1, 8), &"minecraft:oak_door", {"open": true})
	var opened := _Nav3D.find_path(Vector3i(6, 0, 8), Vector3i(10, 0, 8))
	assert_gt(opened.size(), 0, "开启的门可穿行")

func test_max_nodes_cap() -> void:
	var short := _Nav3D.find_path(Vector3i(0, 0, 0), Vector3i(15, 0, 15), {"max_nodes": 1})
	assert_eq(short.size(), 0, "超 max_nodes 预算 → 空数组")
	var p := _Nav3D.find_path(Vector3i(0, 0, 0), Vector3i(15, 0, 15))
	assert_eq(p.size(), 31, "缺省预算完整路径")
	var big := _Nav3D.find_path(Vector3i(0, 0, 0), Vector3i(15, 0, 15), {"max_nodes": 5000})
	assert_eq(big.size(), 31, "max_nodes 封顶 1000 内正常寻路")

func test_find_path_repeat_copy_and_memo_invalidation() -> void:
	var from := Vector3i(3, 0, 8)
	var to := Vector3i(7, 0, 8)
	var a := _Nav3D.find_path(from, to)
	assert_eq(a.size(), 5, "直线 5 节点")
	if a.size() != 5:
		return
	assert_true(a[0].is_read_only(), "路点字典只读（与结果缓存共享）")
	a.pop_front()
	var b := _Nav3D.find_path(from, to)
	assert_eq(b.size(), 5, "重复查询返回独立完整副本")
	assert_eq(b[0].pos, Vector3(3.5, 0.0, 8.5), "副本起点")
	_put(Vector3i(5, 0, 8), &"minecraft:lava")
	var around := _Nav3D.find_path(from, to)
	assert_gt(around.size(), 5, "世界改动后缓存失效 → 绕行岩浆（实测 %d）" % around.size())
	var stone := Mc.blocks.state(&"minecraft:stone")
	Mc.world.fill(Vector3i(2, 0, 7), Vector3i(7, 2, 3), stone)
	Mc.world.fill(Vector3i(3, 0, 8), Vector3i(5, 2, 1), McBlockState.new())
	_put(Vector3i(5, 0, 8), &"minecraft:lava")
	assert_eq(_Nav3D.find_path(from, to).size(), 0, "石廊封死 + 岩浆致命 → 无路")
	var handle := FX.push_rules({"nav_hazard_tags": {"avoid_fluid_emission": false}})
	assert_eq(_Nav3D.find_path(from, to).size(), 5, "规则变化后缓存失效 → 岩浆可涉直行")
	FX.pop_rules(handle)
	assert_eq(_Nav3D.find_path(from, to).size(), 0, "规则还原后再次失效")

func test_cell_cost_contract() -> void:
	var c := _Nav3D._Ctx.new()
	_put(Vector3i(5, 0, 5), &"minecraft:water")
	assert_eq(_Nav3D._cell_cost(Vector3i(5, 0, 5), c), 5.0, "水格代价 = 1 + 4")
	_put(Vector3i(10, 0, 5), &"minecraft:lava")
	assert_eq(_Nav3D._cell_cost(Vector3i(10, 0, 5), c), -1.0, "发光流体不可行")
	assert_eq(_Nav3D._cell_cost(Vector3i(9, 0, 5), c), 9.0, "邻危险格代价 = 1 + 8")
	assert_eq(_Nav3D._cell_cost(Vector3i(2, 0, 5), c), 1.0, "普通格代价 1")

func test_nav_to_uses_3d_and_avoids_hazard() -> void:
	var handle := FX.push_rules({"nav_3d_enabled": true})
	_put(Vector3i(7, 0, 8), &"minecraft:cactus")
	var e := _spawn_walker(Vector3(4.5, 0.1, 8.5))
	assert_ne(e, null, "walker 生成")
	if e == null:
		FX.pop_rules(handle)
		return
	e.nav_to(Vector3(10.5, 0.1, 8.5))
	var p: Array = e._nav._path
	assert_gt(p.size(), 0, "3D 路径写入 _path")
	if p.size() == 0:
		FX.pop_rules(handle)
		return
	assert_true(p[0].has("climb"), "3D 节点带 climb 键")
	for wp: Dictionary in p:
		assert_ne(_cell_of(wp), Vector3i(7, 0, 8), "绕开仙人掌（%s）" % str(wp.pos))
	FX.pop_rules(handle)

func test_2d_compat_when_disabled() -> void:
	var handle := FX.push_rules({"nav_3d_enabled": false})
	_put(Vector3i(7, 0, 8), &"minecraft:cactus")
	var e := _spawn_walker(Vector3(4.5, 0.1, 8.5))
	assert_ne(e, null, "walker 生成")
	if e == null:
		FX.pop_rules(handle)
		return
	e.nav_to(Vector3(10.5, 0.1, 8.5))
	var p: Array = e._nav._path
	assert_gt(p.size(), 0, "2D 路径仍存在")
	if p.size() == 0:
		FX.pop_rules(handle)
		return
	for wp: Dictionary in p:
		assert_false(wp.has("climb"), "2D 节点无 climb 键")
		var c := _cell_of(wp)
		assert_false(c.x == 7 and c.z == 8, "2D 路径绕开危险格柱（%s）" % str(wp.pos))
	var last := _cell_of(p[p.size() - 1])
	assert_true(last.x == 10 and last.z == 8, "2D 绕行后到达目标格柱（%s）" % str(last))
	FX.pop_rules(handle)

func test_fallback_to_2d_when_3d_fails() -> void:
	var handle := FX.push_rules({"nav_3d_enabled": true})
	_put(Vector3i(9, 0, 8), &"minecraft:fire")
	var e := _spawn_walker(Vector3(4.5, 0.1, 8.5))
	assert_ne(e, null, "walker 生成")
	if e == null:
		FX.pop_rules(handle)
		return
	e.nav_to(Vector3(9.5, 0.1, 8.5))
	var p: Array = e._nav._path
	assert_gt(p.size(), 0, "3D 失败回落 2D 仍得路径")
	if p.size() == 0:
		FX.pop_rules(handle)
		return
	assert_false(p[0].has("climb"), "回落路径为既有 2D 节点")
	for wp: Dictionary in p:
		var c := _cell_of(wp)
		assert_false(c.x == 9 and c.z == 8, "2D 回落路径不站进危险格（%s）" % str(wp.pos))
	var last := _cell_of(p[p.size() - 1])
	assert_true(absi(last.x - 9) <= 2 and absi(last.z - 8) <= 2,
		"目标格是危险格时 2D 停在它外侧（%s）" % str(last))
	FX.pop_rules(handle)

func test_climb_wish_y_via_nav() -> void:
	var handle := FX.push_rules({"nav_3d_enabled": true})
	for y in range(1, 4):
		_put(Vector3i(7, y, 8), &"minecraft:ladder")
	var e := _spawn_walker(Vector3(7.5, 0.1, 8.5))
	assert_ne(e, null, "walker 生成")
	if e == null:
		FX.pop_rules(handle)
		return
	e.nav_to(Vector3(7.5, 3.1, 8.5))
	assert_eq(e._nav._path.size(), 4, "攀爬路径 4 节点")
	e._nav.progress()
	assert_eq(e._nav._path.size(), 3, "起点路点已出列")
	assert_almost_eq(float(e.data.get("wish_y", -9.0)), 0.2, 0.001, "climb → wish_y = climb_speed")
	e._nav.progress()
	assert_eq(e._nav._path.size(), 3, "未到攀爬格高度不弹出")
	e.stop_nav()
	assert_false(e.data.has("wish_y"), "stop_nav 清 wish_y")
	FX.pop_rules(handle)
