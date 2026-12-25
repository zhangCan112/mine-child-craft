extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _NavScan := preload("res://mc_engine/internal/nav_scan.gd")
const _Nav3D := preload("res://mc_engine/internal/nav_3d.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _OakTrees := preload("res://packs/vanilla/gen/trees_oak.gd")

const WALKER := &"test:navdch_walker"
const SWIMMER := &"test:navdch_swimmer"
const DEF_OWNER := &"test:navdch"
const MOBS: Array[String] = ["res://packs/vanilla/entities/villager.tres",
	"res://packs/vanilla/entities/zombie.tres", "res://packs/vanilla/entities/cow.tres"]

var _rule_handle := -1

class Hold extends McGoal:
	func _init() -> void:
		controls = McGoal.MOVE | McGoal.JUMP

	func can_start(_e: McEntity) -> bool:
		return true

	func can_continue(_e: McEntity) -> bool:
		return true

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.put_column()
	_floor(-1)

func after_each() -> void:
	if _rule_handle > 0:
		FX.pop_rules(_rule_handle)
	_rule_handle = -1
	Mc.game.player = null
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		if is_instance_valid(e):
			e.free()
	for id: StringName in [WALKER, SWIMMER]:
		Mc.entities._defs.erase(id)
		Mc.entities._def_owner.erase(id)
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")
	_WorldReset.reset_all(self)
	_NavScan._pal_flags_cache.clear()
	_NavScan._ground_cache.clear()
	_NavScan._cell_cache.clear()

func _push(extra: Dictionary) -> void:
	if _rule_handle > 0:
		FX.pop_rules(_rule_handle)
	_rule_handle = FX.push_rules(extra)

func _floor(y: int) -> void:
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	assert_eq(Mc.world.fill(Vector3i(0, y, 0), Vector3i(16, 1, 16), grass), 256, "夹具地表 y=%d" % y)

func _box(center: Vector3, size: Vector3) -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = size
	shape.shape = box
	body.add_child(shape)
	body.position = center
	add_child_autofree(body)

func _floor_body() -> void:
	_box(Vector3(8, -0.5, 8), Vector3(16, 1, 16))

func _step_body() -> void:
	_box(Vector3(12, 0.5, 8), Vector3(8, 1, 16))

func _put(pos: Vector3i, id: StringName, props: Dictionary = {}) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id, props), &"generation"),
		"edit %s = %s" % [str(pos), String(id)])

func _ensure_def(id: StringName, category: StringName) -> void:
	if Mc.entities._defs.has(id):
		return
	var d := McEntityDef.new()
	d.id = id
	d.kind = &"mob"
	d.physics_kind = &"character"
	d.category = category
	d.max_health = 10.0
	d.move_speed = 0.3
	d.follow_range = 16.0
	d.hitbox = Vector2(0.6, 1.8)
	var prev: StringName = Mc.entities._loading_id
	Mc.entities._loading_id = DEF_OWNER
	Mc.entities.register(d)
	Mc.entities._loading_id = prev

func _spawn(id: StringName, pos: Vector3) -> McEntity:
	_ensure_def(id, &"passive" if id == WALKER else &"aquatic")
	return Mc.entities.spawn(id, pos)

func _spawn_walker(pos: Vector3) -> McEntity:
	return _spawn(WALKER, pos)

func _cell(pos: Vector3) -> Vector3i:
	return Vector3i(int(pos.x), int(pos.y), int(pos.z))

func _path_cells(e: McEntity) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	for wp: Dictionary in e._nav._path:
		out.append(_cell(wp.pos))
	return out

func _ground(e: McEntity, x: int, z: int) -> int:
	return int(e._nav._ground.get(Vector2i(x + 16, z + 16), -99))

func _walkable(e: McEntity, x: int, z: int) -> bool:
	return bool(e._nav._walk.get(Vector2i(x + 16, z + 16), false))

func _weight(e: McEntity, x: int, z: int) -> float:
	return e._nav._astar.get_point_weight_scale(Vector2i(x + 16, z + 16))

func _plant_oak(th: int) -> void:
	var t := {"lx": 8, "lz": 8, "th": th, "base": 0,
		"corners": [false, false, false, false, false, false, false, false]}
	var cells: Array[Vector3i] = _OakTrees.tree_cells(t, Vector2i.ZERO)
	var log := Mc.blocks.state(&"minecraft:oak_log")
	var leaf := Mc.blocks.state(&"minecraft:oak_leaves")
	for i in range(cells.size()):
		var pos := cells[i]
		assert_true(Mc.world.edit(pos, log if i < th else leaf, &"generation"), "种橡树 %s" % str(pos))
	var col: Variant = Mc.world._columns[Vector2i.ZERO]
	col.modified = false
	Mc.world._recompute_heightmap(col)

func _door_open(x: int, z: int) -> bool:
	var lo := Mc.world.get_block(Vector3i(x, 0, z))
	var hi := Mc.world.get_block(Vector3i(x, 1, z))
	return bool(lo.get_prop(&"open")) and bool(hi.get_prop(&"open"))

func _put_door(x: int, z: int) -> void:
	_put(Vector3i(x, 0, z), &"minecraft:oak_door", {"half": "lower"})
	_put(Vector3i(x, 1, z), &"minecraft:oak_door", {"half": "upper"})
	for zz in range(16):
		if zz == z:
			continue
		_put(Vector3i(x, 0, zz), &"minecraft:stone")
		_put(Vector3i(x, 1, zz), &"minecraft:stone")

func test_canopy_columns_resolve_to_terrain_under_leaves() -> void:
	_push({"nav_3d_enabled": false})
	_floor(0)
	_plant_oak(5)
	var col: Variant = Mc.world._columns[Vector2i.ZERO]
	assert_false(bool(col.modified), "前置：树所在列未修改")
	assert_eq(int(col.heightmap[10 + 16 * 8]), 5, "前置：外圈树冠列 heightmap = 叶顶 + 1")
	assert_eq(int(col.heightmap[3 + 16 * 8]), 1, "前置：平地列 heightmap = 1")
	var e := _spawn_walker(Vector3(3.5, 1.1, 8.5))
	assert_ne(e, null, "walker 生成")
	if e == null:
		return
	e.nav_to(Vector3(13.5, 1.1, 8.5))
	assert_eq(_ground(e, 10, 8), 1, "外圈树冠列 (10,8) 地面 = 地形高度 1，不是叶顶 5")
	assert_eq(_ground(e, 9, 8), 1, "内圈树冠列 (9,8) 地面 = 1")
	assert_eq(_ground(e, 6, 6), 1, "角落树冠列 (6,6) 地面 = 1")
	assert_true(_walkable(e, 10, 8), "树冠下方可走")
	assert_false(_walkable(e, 8, 8), "树干列 (8,8) 不可走")
	assert_eq(_ground(e, 3, 8), 1, "平地列照旧 = heightmap")
	assert_true(bool(e._nav._active), "穿过树冠下方的 2D 路径成立（不再因台阶 > 1 失败）")
	for wp: Dictionary in e._nav._path:
		var pos: Vector3 = wp.pos
		assert_eq(float(pos.y), 1.0, "路点全程贴地（%s）" % str(pos))
		var c := _cell(pos)
		assert_false(c.x == 8 and c.z == 8, "路径不穿树干（%s）" % str(pos))

func test_low_canopy_is_obstacle_and_path_routes_around() -> void:
	_push({"nav_3d_enabled": false})
	_floor(0)
	_plant_oak(4)
	var e := _spawn_walker(Vector3(3.5, 1.1, 8.5))
	assert_ne(e, null, "walker 生成")
	if e == null:
		return
	e.nav_to(Vector3(13.5, 1.1, 8.5))
	assert_false(_walkable(e, 7, 8), "叶层压到头部高度：树冠列 (7,8) 不可走")
	assert_false(_walkable(e, 10, 8), "外圈树冠列 (10,8) 不可走")
	assert_false(_walkable(e, 6, 6), "角落树冠列 (6,6) 不可走")
	assert_true(bool(e._nav._active), "低树冠当障碍物 → 绕行路径成立")
	for c in _path_cells(e):
		assert_false(c.x >= 6 and c.x <= 10 and c.z >= 6 and c.z <= 10,
			"路径绕开 5×5 树冠占地（%s）" % str(c))

func test_heightmap_fast_path_only_trusts_opaque_top() -> void:
	_push({"nav_3d_enabled": false})
	_floor(0)
	_put(Vector3i(2, 1, 3), &"minecraft:glass")
	_put(Vector3i(4, 1, 3), &"minecraft:short_grass")
	_put(Vector3i(6, 3, 3), &"minecraft:oak_leaves")
	var col: Variant = Mc.world._columns[Vector2i.ZERO]
	col.modified = false
	Mc.world._recompute_heightmap(col)
	assert_eq(int(col.heightmap[3 + 16 * 3]), 1, "前置：平地列 heightmap = 1")
	assert_eq(int(col.heightmap[2 + 16 * 3]), 2, "前置：玻璃列 heightmap = 2")
	assert_eq(int(col.heightmap[6 + 16 * 3]), 4, "前置：浮空树叶列 heightmap = 4")
	var ids: Array = []
	var pf: Array = []
	assert_true(_NavScan._load_span(col, 3, 2, ids, pf), "前置：加载两段调色板")
	assert_true(_NavScan._hm_trusted(ids, pf, 3, 2, 3 + 16 * 3, 1), "平地列（下方是不透明草方块）走 heightmap 快路径")
	assert_false(_NavScan._hm_trusted(ids, pf, 3, 2, 2 + 16 * 3, 2), "玻璃顶不是不透明实心 → 回落扫描")
	assert_false(_NavScan._hm_trusted(ids, pf, 3, 2, 4 + 16 * 3, 2), "草丛顶 → 回落扫描")
	assert_false(_NavScan._hm_trusted(ids, pf, 3, 2, 6 + 16 * 3, 4), "树叶顶 → 回落扫描")
	var e := _spawn_walker(Vector3(8.5, 1.1, 8.5))
	assert_ne(e, null, "walker 生成")
	if e == null:
		return
	e.nav_to(Vector3(13.5, 1.1, 8.5))
	for c: Vector2i in [Vector2i(3, 3), Vector2i(12, 4), Vector2i(8, 12)]:
		assert_eq(_ground(e, c.x, c.y), 1, "平地列 %s 地面 = heightmap（快路径结果不变）" % str(c))
	assert_eq(_ground(e, 2, 3), 2, "玻璃列：回落扫描后站在玻璃顶")
	assert_eq(_ground(e, 4, 3), 1, "草丛列：回落扫描得到真实地面")
	assert_eq(_ground(e, 6, 3), 1, "浮空树叶列：地面是树下地形，不是叶顶 4")

func test_2d_lava_wall_seals_until_bridged() -> void:
	_push({"nav_3d_enabled": false})
	for z in range(16):
		_put(Vector3i(8, 0, z), &"minecraft:lava")
	var e := _spawn_walker(Vector3(4.5, 0.1, 8.5))
	assert_ne(e, null, "walker 生成")
	if e == null:
		return
	var res := [false, false]
	e.nav_finished.connect(func(reached: bool) -> void:
		res[0] = true
		res[1] = reached)
	e.nav_to(Vector3(12.5, 0.1, 8.5))
	assert_true(bool(res[0]) and not bool(res[1]), "岩浆墙封死 → 2D 回落也不得路径")
	for z in range(16):
		assert_false(_walkable(e, 8, z), "岩浆列 (8,%d) 不可走" % z)
	_put(Vector3i(8, 0, 8), &"minecraft:stone")
	e._nav._dirty = true
	e.nav_to(Vector3(12.5, 0.1, 8.5))
	assert_true(bool(e._nav._active), "石桥接通 → 路径成立")
	assert_eq(_path_cells(e).count(Vector3i(8, 1, 8)), 1, "路径经石桥顶 (8,1,8)")
	assert_almost_eq(_weight(e, 8, 8), float(1 + _Nav3D.COST_HAZARD_ADJ), 0.001,
		"桥格紧邻岩浆 → 代价 1 + COST_HAZARD_ADJ")

func test_2d_routes_around_lava_strip() -> void:
	_push({"nav_3d_enabled": false})
	for z in range(13):
		_put(Vector3i(8, 0, z), &"minecraft:lava")
	var e := _spawn_walker(Vector3(4.5, 0.1, 8.5))
	assert_ne(e, null, "walker 生成")
	if e == null:
		return
	e.nav_to(Vector3(12.5, 0.1, 8.5))
	assert_true(bool(e._nav._active), "岩浆带留缺口 → 绕行路径成立")
	var crossed := false
	for c in _path_cells(e):
		assert_false(c.x == 8 and c.z <= 12, "路径不踩岩浆带（%s）" % str(c))
		if c.x == 8:
			assert_gte(c.z, 13, "只从缺口 z ≥ 13 处穿过（%s）" % str(c))
			crossed = true
	assert_true(crossed, "路径确实穿到岩浆带另一侧")

func test_2d_cactus_cell_never_walked() -> void:
	_push({"nav_3d_enabled": false})
	_put(Vector3i(7, 0, 8), &"minecraft:cactus")
	var e := _spawn_walker(Vector3(4.5, 0.1, 8.5))
	assert_ne(e, null, "walker 生成")
	if e == null:
		return
	e.nav_to(Vector3(10.5, 0.1, 8.5))
	assert_false(_walkable(e, 7, 8), "仙人掌列不可走（不再站到仙人掌顶上）")
	assert_true(bool(e._nav._active), "两侧可绕 → 路径成立")
	var cells := _path_cells(e)
	assert_eq(cells.count(Vector3i(7, 0, 8)), 0, "路径不含仙人掌格")
	assert_eq(cells.count(Vector3i(7, 1, 8)), 0, "路径不含仙人掌顶")
	assert_almost_eq(_weight(e, 7, 7), float(1 + _Nav3D.COST_HAZARD_ADJ), 0.001,
		"紧邻仙人掌的格子代价 1 + COST_HAZARD_ADJ")
	for c in cells:
		assert_gte(absi(c.x - 7) + absi(c.z - 8), 2, "有绕行时连紧邻格也避开（%s）" % str(c))

func test_2d_avoids_cell_next_to_lava_when_detour_exists() -> void:
	_push({"nav_3d_enabled": false})
	_put(Vector3i(8, 0, 8), &"minecraft:lava")
	var e := _spawn_walker(Vector3(4.5, 0.1, 8.5))
	assert_ne(e, null, "walker 生成")
	if e == null:
		return
	e.nav_to(Vector3(12.5, 0.1, 8.5))
	assert_false(_walkable(e, 8, 8), "岩浆格不可走（岩浆面不再是可站地面）")
	assert_almost_eq(_weight(e, 7, 8), float(1 + _Nav3D.COST_HAZARD_ADJ), 0.001,
		"岩浆旁一格代价 1 + COST_HAZARD_ADJ")
	assert_almost_eq(_weight(e, 6, 8), 1.0, 0.001, "隔一格代价 1")
	assert_true(bool(e._nav._active), "有绕行 → 路径成立")
	for c in _path_cells(e):
		assert_gte(absi(c.x - 8) + absi(c.z - 8), 2, "存在绕行时避开紧邻岩浆的格子（%s）" % str(c))

func test_2d_water_cost_only_for_land_mobs() -> void:
	_push({"nav_3d_enabled": false})
	for x in range(6, 10):
		for z in range(16):
			_put(Vector3i(x, 0, z), &"minecraft:water")
	var land := _spawn(WALKER, Vector3(4.5, 0.1, 8.5))
	var fish := _spawn(SWIMMER, Vector3(4.5, 0.1, 4.5))
	assert_ne(land, null, "陆生 walker 生成")
	assert_ne(fish, null, "水生 walker 生成")
	if land == null or fish == null:
		return
	land.nav_to(Vector3(12.5, 0.1, 8.5))
	fish.nav_to(Vector3(12.5, 0.1, 4.5))
	assert_false(is_same(land._nav._cache_entry, fish._nav._cache_entry), "水生与陆生不共用同一张网格")
	assert_true(bool(land._nav._active), "陆生可渡水")
	assert_true(bool(fish._nav._active), "水生可渡水")
	assert_eq(_ground(land, 7, 8), 0, "水列地面 = 湖床 0（脚格是水）")
	assert_almost_eq(_weight(land, 7, 8), float(1 + _Nav3D.COST_WATER), 0.001,
		"陆生：水中脚格代价 1 + COST_WATER")
	assert_almost_eq(_weight(fish, 7, 4), 1.0, 0.001, "水生：水不额外计价")
	assert_almost_eq(_weight(land, 5, 8), 1.0, 0.001, "陆生岸边代价 1")

func test_2d_flags_refresh_when_hazard_rule_changes() -> void:
	_push({"nav_3d_enabled": false})
	_put(Vector3i(11, 0, 8), &"minecraft:stone")
	var e := _spawn_walker(Vector3(4.5, 0.1, 8.5))
	assert_ne(e, null, "walker 生成")
	if e == null:
		return
	e.nav_to(Vector3(13.5, 0.1, 8.5))
	assert_eq(_ground(e, 11, 8), 1, "前置：普通石头可以站")
	assert_almost_eq(_weight(e, 10, 8), 1.0, 0.001, "前置：邻格代价 1")
	_push({"nav_3d_enabled": false,
		"nav_hazard_tags": {"danger": ["minecraft:base_stone_overworld"], "avoid_fluid_emission": true}})
	e.nav_to(Vector3(13.5, 0.1, 8.5))
	assert_false(_walkable(e, 11, 8), "规则表换成「石头致命」→ 调色板标记重建，石头列不可走")
	assert_almost_eq(_weight(e, 10, 8), float(1 + _Nav3D.COST_HAZARD_ADJ), 0.001,
		"规则改后：邻列代价 1 + COST_HAZARD_ADJ")
	assert_true(bool(e._nav._active), "绕开致命石头仍有路径")
	_push({"nav_3d_enabled": false})
	e.nav_to(Vector3(13.5, 0.1, 8.5))
	assert_eq(_ground(e, 11, 8), 1, "规则还原 → 标记再次重建，石头重新可站")
	assert_almost_eq(_weight(e, 10, 8), 1.0, 0.001, "规则还原后邻格代价回到 1")

func test_climb_step_up_survives_section_switch() -> void:
	var air := McBlockState.new()
	for y in range(-3, 0):
		assert_true(Mc.world.edit(Vector3i(8, y, 8), air, &"generation"), "清空 (8,%d,8)" % y)
	_put(Vector3i(8, -4, 8), &"minecraft:stone")
	_put(Vector3i(7, 0, 8), &"minecraft:vine")
	for y in range(1, 4):
		_put(Vector3i(8, y, 8), &"minecraft:vine")
	for x in range(9, 12):
		_put(Vector3i(x, 3, 8), &"minecraft:stone")
	var no_climb := _Nav3D.find_path(Vector3i(7, 0, 8), Vector3i(11, 4, 8), {"can_climb": false})
	assert_eq(no_climb.size(), 0, "不能攀爬 → 无路（唯一通路是藤蔓）")
	var p := _Nav3D.find_path(Vector3i(7, 0, 8), Vector3i(11, 4, 8), {"can_climb": true})
	assert_eq(p.size(), 7, "攀爬路径 7 节点（掉落扫描跨到别的区块段后仍找到斜上一步）")
	if p.size() != 7:
		return
	assert_eq(p[1].pos, Vector3(8.5, 1.0, 8.5), "第二节点 = 斜上一步进藤蔓")
	assert_true(bool(p[1].jump), "斜上一步带 jump")
	assert_true(bool(p[2].climb) and bool(p[3].climb), "沿藤蔓垂直攀爬")
	assert_eq(p[6].pos, Vector3(11.5, 4.0, 8.5), "终点")

func test_door_opener_flag_from_rule() -> void:
	FX.register_paths(MOBS)
	var list_v: Variant = _Rule.value(&"door_opener_entities")
	assert_true(list_v is Array, "规则 door_opener_entities 为数组")
	if list_v is Array:
		for id: String in ["minecraft:villager", "minecraft:zombie", "minecraft:zombie_villager"]:
			assert_true((list_v as Array).has(id), "规则含 %s" % id)
	assert_eq(_Rule._DEFAULTS[&"door_opener_entities"], [], "零包缺省 []")
	var v := Mc.entities.spawn(&"minecraft:villager", Vector3(3.5, 0.1, 3.5))
	var z := Mc.entities.spawn(&"minecraft:zombie", Vector3(5.5, 0.1, 3.5))
	var c := Mc.entities.spawn(&"minecraft:cow", Vector3(7.5, 0.1, 3.5))
	if v == null or z == null or c == null:
		return
	assert_true(bool(v.data.get("can_open_doors", false)), "villager data.can_open_doors = true")
	assert_true(bool(z.data.get("can_open_doors", false)), "zombie data.can_open_doors = true")
	assert_false(bool(c.data.get("can_open_doors", false)), "cow 无开门标记")

func test_open_doors_ahead_needs_flag_and_range() -> void:
	FX.register_paths(MOBS)
	_put_door(8, 8)
	_put(Vector3i(8, 0, 12), &"minecraft:oak_door", {"half": "lower"})
	_put(Vector3i(8, 1, 12), &"minecraft:oak_door", {"half": "upper"})
	var v := Mc.entities.spawn(&"minecraft:villager", Vector3(6.4, 0.1, 8.5))
	var c := Mc.entities.spawn(&"minecraft:cow", Vector3(6.6, 0.1, 12.5))
	if v == null or c == null:
		return
	v._wish = Vector3.RIGHT
	v._door_opener.tick()
	assert_false(_door_open(8, 8), "离门 1.6 格：超出开门距离")
	v.global_position = Vector3(6.6, 0.1, 8.5)
	v._door_opener.tick()
	assert_true(_door_open(8, 8), "进入 1.5 格且朝门移动 → 上下半扇都打开")
	c._wish = Vector3.RIGHT
	assert_null(c._door_opener, "无标记的牛没有开门器")
	assert_false(_door_open(8, 12), "无标记的牛不开门")
	assert_true(_door_open(8, 8), "牛的动作不影响已开的门")

func test_door_opener_cache_survives_path_growth() -> void:
	FX.register_paths(MOBS)
	var e := Mc.entities.spawn(&"minecraft:villager", Vector3(6.5, 0.1, 8.5))
	assert_ne(e, null, "村民生成")
	if e == null:
		return
	e.nav_to(Vector3(7.5, 0.1, 8.5))
	e._door_opener.tick()
	e.nav_to(Vector3(9.5, 0.1, 8.5))
	e._door_opener.tick()
	assert_true(bool(e.data.get("can_open_doors", false)), "路径变长后缓存重建，不越界")

func test_villager_opens_closed_door_and_passes() -> void:
	FX.register_paths(MOBS)
	_floor_body()
	_put_door(8, 8)
	var e := Mc.entities.spawn(&"minecraft:villager", Vector3(6.5, 0.1, 8.5))
	assert_ne(e, null, "villager 生成")
	if e == null:
		return
	e.add_goal(Hold.new(), 0)
	var res := [false, false]
	e.nav_finished.connect(func(reached: bool) -> void:
		res[0] = true
		res[1] = reached)
	e.nav_to(Vector3(10.5, 0.1, 8.5))
	assert_true(bool(e._nav._active), "can_open_doors → 3D 路径穿门成立")
	assert_false(_door_open(8, 8), "前置：门关着")
	var guard := 0
	while guard < 40 and not _door_open(8, 8):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(_door_open(8, 8), "导航途中开门（第 %d tick）" % guard)
	assert_lt(e.global_position.x, 8.0, "开门发生在撞门之前（x=%.2f）" % e.global_position.x)
	guard = 0
	while guard < 80 and not bool(res[0]):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(bool(res[0]), "nav_finished 已发")
	assert_true(bool(res[1]), "到达门另一侧 → reached")
	assert_gt(e.global_position.x, 9.0, "实体已穿过门（x=%.2f）" % e.global_position.x)

func test_zombie_opens_closed_door_and_passes() -> void:
	FX.register_paths(MOBS)
	_floor_body()
	_put_door(8, 8)
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(6.5, 0.1, 8.5))
	assert_ne(e, null, "zombie 生成")
	if e == null:
		return
	e.data["baby"] = false
	e.add_goal(Hold.new(), 0)
	var res := [false, false]
	e.nav_finished.connect(func(reached: bool) -> void:
		res[0] = true
		res[1] = reached)
	e.nav_to(Vector3(10.5, 0.1, 8.5))
	assert_true(bool(e._nav._active), "can_open_doors → 3D 路径穿门成立")
	assert_false(_door_open(8, 8), "前置：门关着")
	var guard := 0
	while guard < 40 and not _door_open(8, 8):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(_door_open(8, 8), "导航途中开门（第 %d tick）" % guard)
	assert_lt(e.global_position.x, 8.0, "开门发生在撞门之前（x=%.2f）" % e.global_position.x)
	guard = 0
	while guard < 80 and not bool(res[0]):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(bool(res[0]), "nav_finished 已发")
	assert_true(bool(res[1]), "到达门另一侧 → reached")
	assert_gt(e.global_position.x, 9.0, "实体已穿过门（x=%.2f）" % e.global_position.x)

func _put_door_kind(x: int, z: int, id: StringName) -> void:
	_put(Vector3i(x, 0, z), id, {"half": "lower", "facing": "north", "hinge": "left"})
	_put(Vector3i(x, 1, z), id, {"half": "upper", "facing": "north", "hinge": "left"})

func _door_wall(x: int) -> void:
	for zz in range(16):
		_put(Vector3i(x, 0, zz), &"minecraft:stone")
		_put(Vector3i(x, 1, zz), &"minecraft:stone")

func _through(e: McEntity, x: int, z: int) -> bool:
	return _path_cells(e).any(func(c: Vector3i) -> bool: return c.x == x and c.z == z)

func test_villager_opens_spruce_door_but_an_iron_door_is_a_wall_to_him() -> void:
	FX.register_paths(MOBS)
	_floor_body()
	_door_wall(8)
	_put_door_kind(8, 8, &"minecraft:spruce_door")
	_put_door_kind(8, 12, &"minecraft:iron_door")
	var v := Mc.entities.spawn(&"minecraft:villager", Vector3(6.5, 0.1, 8.5))
	var w := Mc.entities.spawn(&"minecraft:villager", Vector3(6.5, 0.1, 12.5))
	if v == null or w == null:
		return
	v.global_position = Vector3(6.6, 0.1, 8.5)
	w.global_position = Vector3(6.6, 0.1, 12.5)
	v._wish = Vector3.RIGHT
	w._wish = Vector3.RIGHT
	v._door_opener.tick()
	w._door_opener.tick()
	assert_true(_door_open(8, 8), "村民开云杉门：开门器认 door_opener_blocks 登记的木质门（R15）")
	assert_false(_door_open(8, 12), "村民不开铁门：铁门只认红石")
	v.nav_to(Vector3(10.5, 0.1, 8.5))
	assert_true(bool(v._nav._active), "云杉门对村民可通行")
	assert_true(_through(v, 8, 8), "路径经过云杉门")
	w.nav_to(Vector3(10.5, 0.1, 12.5))
	assert_false(_through(w, 8, 12), "铁门对寻路是墙：宁绕开着的云杉门也不穿铁门")

func test_closed_iron_door_leaves_no_path_when_it_is_the_only_way() -> void:
	FX.register_paths(MOBS)
	_floor_body()
	_door_wall(8)
	_put_door_kind(8, 8, &"minecraft:iron_door")
	var w := Mc.entities.spawn(&"minecraft:villager", Vector3(6.5, 0.1, 8.5))
	assert_ne(w, null, "villager 生成")
	if w == null:
		return
	w.global_position = Vector3(6.6, 0.1, 8.5)
	w._wish = Vector3.RIGHT
	w._door_opener.tick()
	assert_false(_door_open(8, 8), "村民不开铁门")
	var res: Array = [false, true]
	w.nav_finished.connect(func(reached: bool) -> void:
		res[0] = true
		res[1] = reached)
	w.nav_to(Vector3(10.5, 0.1, 8.5))
	assert_false(bool(w._nav._active), "铁门是唯一的路 → 无路可走，nav 失败")
	assert_true(bool(res[0]) and not bool(res[1]), "nav_finished(false)")

func test_cow_does_not_open_door() -> void:
	FX.register_paths(MOBS)
	_floor_body()
	_put_door(8, 8)
	var e := Mc.entities.spawn(&"minecraft:cow", Vector3(6.5, 0.1, 8.5))
	assert_ne(e, null, "cow 生成")
	if e == null:
		return
	e.add_goal(Hold.new(), 0)
	var res := [false, false]
	e.nav_finished.connect(func(reached: bool) -> void:
		res[0] = true
		res[1] = reached)
	e.nav_to(Vector3(10.5, 0.1, 8.5))
	assert_false(bool(e._nav._active), "牛：关门挡路 → 3D 与 2D 都无路，nav 失败")
	assert_true(bool(res[0]) and not bool(res[1]), "nav_finished(false)")
	await FX.push_ticks(self, 4)
	assert_false(_door_open(8, 8), "牛不开门")
	assert_almost_eq(e.global_position.x, 6.5, 0.05, "牛停在门前原地")

func _has_jump_waypoint(e: McEntity) -> bool:
	for wp: Dictionary in e._nav._path:
		if bool(wp.get("jump", false)):
			return true
	return false

func test_mob_jump_matches_player_motor_before_gravity() -> void:
	FX.register_paths(MOBS)
	_floor_body()
	var e := Mc.entities.spawn(&"minecraft:villager", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null, "villager 生成")
	if e == null:
		return
	e.add_goal(Hold.new(), 0)
	var settle := 0
	while settle < 20 and not e.is_on_floor():
		await FX.push_ticks(self, 1)
		settle += 1
	assert_true(e.is_on_floor(), "前置：已落地")
	var motor := load("res://mc_engine/internal/player_motor.gd")
	var mr: Dictionary = e._mob_rules()
	var mods_v: Variant = e.get("_effect_mods")
	var mods: Dictionary = mods_v if mods_v is Dictionary else {}
	var want_v: float = float(mr["jump_v"]) + float(mods.get("jump_add", 0.0))
	var rules := {"gravity": mr["gravity"], "vertical_drag": mr["v_drag"]}
	var pv := Vector3(0, want_v, 0)
	var want_apex := 0.0
	while pv.y > 0.0:
		want_apex += pv.y
		pv = motor.post_tick(pv, {}, rules, false)
	e.set("_jump_req", true)
	e._integrate()
	var first: float = e._v.y
	var apex := 0.0
	for i in range(40):
		if e._v.y <= 0.0:
			break
		apex += e._v.y
		e.set("_jump_req", false)
		e._integrate()
	assert_almost_eq(first, want_v, 0.0001,
		"起跳刻速度 = jump_velocity，不先扣重力（实测 %.4f，期望 %.4f）" % [first, want_v])
	assert_almost_eq(apex, want_apex, 0.001,
		"实体跳高 Σv 与玩家 post_tick 同口径（实测 %.4f，玩家 %.4f）" % [apex, want_apex])

func test_villager_climbs_one_step_with_one_jump() -> void:
	FX.register_paths(MOBS)
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	assert_eq(Mc.world.fill(Vector3i(8, 0, 0), Vector3i(8, 1, 16), grass), 128, "夹具台阶 x≥8 高 1 格")
	_floor_body()
	_step_body()
	var e := Mc.entities.spawn(&"minecraft:villager", Vector3(4.5, 0.1, 8.5))
	assert_ne(e, null, "villager 生成")
	if e == null:
		return
	e.add_goal(Hold.new(), 0)
	var settle := 0
	while settle < 20 and not e.is_on_floor():
		await FX.push_ticks(self, 1)
		settle += 1
	assert_true(e.is_on_floor(), "前置：村民落地站稳")
	var res := [false, false]
	e.nav_finished.connect(func(reached: bool) -> void:
		res[0] = true
		res[1] = reached)
	e.nav_to(Vector3(12.5, 1.1, 8.5))
	assert_true(bool(e._nav._active), "路径成立")
	assert_true(_has_jump_waypoint(e), "路径含起跳路点（1 格台阶要跳）")
	var ticks := 0
	var jumps := 0
	var airborne := 0
	var prev_floor := e.is_on_floor()
	while ticks < 150 and not bool(res[0]):
		await FX.push_ticks(self, 1)
		ticks += 1
		var on_floor := e.is_on_floor()
		if not on_floor:
			airborne += 1
		if prev_floor and not on_floor:
			jumps += 1
		prev_floor = on_floor
	var tag := "第 %d tick x=%.2f 起跳 %d 次 腾空 %d 刻" % [
		ticks, e.global_position.x, jumps, airborne]
	assert_true(bool(res[0]), "150 tick 内 nav_finished 已发（%s）" % tag)
	assert_true(bool(res[1]), "到达台阶上 → reached（%s）" % tag)
	assert_gt(e.global_position.x, 9.0, "已上台阶（%s）" % tag)
	assert_lte(jumps, 2, "一次起跳就上去，不原地反复蹦（%s）" % tag)
	assert_lte(airborne, 20, "腾空刻不超过一跳的滞空（%s）" % tag)
