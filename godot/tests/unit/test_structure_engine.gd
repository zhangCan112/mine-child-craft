extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Engine := preload("res://mc_engine/internal/structure_engine.gd")

const FX: StringName = &"test:structure_engine"
const PROBE: StringName = &"test:structure_probe"
const SEED: int = 4242
const STONE: StringName = &"minecraft:stone"
const COBBLE: StringName = &"minecraft:cobblestone"
const PLANKS: StringName = &"minecraft:oak_planks"
const GLASS: StringName = &"minecraft:glass"
const LOG: StringName = &"minecraft:oak_log"
const DOOR: StringName = &"minecraft:oak_door"
const STAIRS: StringName = &"minecraft:oak_stairs"
const PATH: StringName = &"minecraft:dirt_path"
const CHEST: StringName = &"minecraft:chest"
const VANILLA_TEMPLATES: String = "res://packs/vanilla/structures/vanilla_structures.json"
const ZERO: Vector2i = Vector2i.ZERO
const MISS: Vector3i = Vector3i(-1, -1, -1)
const AIR: StringName = &""

var _gen: StampGen
var _terrain: Terrain
var _heights: Dictionary = {}
var _default_height: int = 63

func before_each() -> void:
	_WorldReset.reset_all(self)
	Fixture.register()
	_heights = {}
	_default_height = 63

func after_each() -> void:
	_gen = null
	_terrain = null
	_WorldReset.reset_all(self)
	Fixture.rollback()

func _height_at(x: int, z: int) -> int:
	return int(_heights.get(Vector2i(x, z), _default_height))

func _const_height(_x: int, _z: int, h: int) -> int:
	return h

func _floor(extra: Dictionary = {}) -> Dictionary:
	var out := {"mode": "floor", "fill": COBBLE, "height": _height_at}
	out.merge(extra, true)
	return out

func _drape(extra: Dictionary = {}) -> Dictionary:
	var out := {"mode": "drape", "height": _height_at}
	out.merge(extra, true)
	return out

func _fresh_world() -> void:
	Mc.world._columns.clear()
	Mc.world._containers.clear()
	Mc.world._block_data.clear()
	Mc.world._generators.clear()
	Mc.world._gen_owner.clear()
	Mc.world._gen_warned.clear()
	Mc.world._generating_on = false
	Mc.world._set_seed(SEED)
	_terrain = Terrain.new()
	_terrain.height = _height_at
	_gen = StampGen.new()
	Mc.world._begin_pack(FX)
	Mc.world.register_generator(_terrain)
	Mc.world.register_generator(_gen)
	Mc.world._end_pack()

func _generate(requests: Array, cells: Array) -> void:
	_gen.requests = requests
	var warned := 0
	for c_v: Variant in cells:
		var c: Vector2i = c_v
		Mc.world._gen_chunk(c.x, c.y)
		warned += Mc.world._gen_warned.size()
	assert_eq(warned, 0, "经 stamps 钩子生成应零越界警告")

func _run(c: Vector2i, requests: Array) -> void:
	Mc.world._generating = c
	Mc.world._generating_on = true
	_Engine.run(Mc.world, c, requests)
	Mc.world._generating_on = false
	assert_eq(Mc.world._gen_warned.size(), 0, "直接盖章应零越界警告")

func _id(pos: Vector3i) -> StringName:
	return Mc.world.get_block(pos).def_id

func _column(x: int, z: int, y_lo: int, y_hi: int) -> Array:
	var out: Array = []
	for y in range(y_lo, y_hi + 1):
		out.append(_id(Vector3i(x, y, z)))
	return out

func _capture(lo: Vector3i, hi: Vector3i) -> Dictionary:
	var out := {}
	for x in range(lo.x, hi.x + 1):
		for z in range(lo.z, hi.z + 1):
			for y in range(lo.y, hi.y + 1):
				var st := Mc.world.get_block(Vector3i(x, y, z))
				if not st.is_air():
					out[Vector3i(x, y, z)] = st.def_id
	return out

func _capture_chunk(c: Vector2i, y_lo: int, y_hi: int) -> Dictionary:
	var x0: int = c.x << 4
	var z0: int = c.y << 4
	return _capture(Vector3i(x0, y_lo, z0), Vector3i(x0 + 15, y_hi, z0 + 15))

func _diff(got: Dictionary, want: Dictionary) -> Array:
	var out: Array = []
	for p: Vector3i in want:
		if not got.has(p):
			out.append("缺 %s=%s" % [str(p), String(want[p])])
		elif got[p] != want[p]:
			out.append("错 %s=%s 应为 %s" % [str(p), String(got[p]), String(want[p])])
	for p: Vector3i in got:
		if not want.has(p):
			out.append("多 %s=%s" % [str(p), String(got[p])])
	return out

func _slice(map: Dictionary, c: Vector2i) -> Dictionary:
	var out := {}
	for p: Vector3i in map:
		if Mc.world.chunk_of(p) == c:
			out[p] = map[p]
	return out

func _size(tpl: Dictionary) -> Vector3i:
	return Vector3i(int(tpl["size"][0]), int(tpl["size"][1]), int(tpl["size"][2]))

func _entry(spec: Variant) -> Dictionary:
	if spec is Dictionary:
		return spec
	return {"id": String(spec)}

func _tpl(size: Vector3i, cells: Dictionary) -> Dictionary:
	var raw := PackedByteArray()
	raw.resize(size.x * size.y * size.z)
	var palette: Array = []
	var index: Dictionary = {}
	for local: Vector3i in cells:
		var spec := _entry(cells[local])
		var key := JSON.stringify(spec)
		if not index.has(key):
			palette.append(spec)
			index[key] = palette.size()
		raw[local.x + local.z * size.x + local.y * size.x * size.z] = index[key]
	return {"size": [size.x, size.y, size.z], "palette": palette, "cells": Marshalls.raw_to_base64(raw)}

func _slab(size: Vector3i, y: int, spec: Variant) -> Dictionary:
	var out := {}
	for x in range(size.x):
		for z in range(size.z):
			out[Vector3i(x, y, z)] = spec
	return out

func _decoded(tpl: Dictionary) -> Dictionary:
	var size := _size(tpl)
	var cells := Marshalls.base64_to_raw(String(tpl["cells"]))
	var out := {}
	for y in range(size.y):
		for z in range(size.z):
			for x in range(size.x):
				var code: int = cells[x + z * size.x + y * size.x * size.z]
				if code > 0:
					out[Vector3i(x, y, z)] = tpl["palette"][code - 1]
	return out

func _id_of(spec: Variant) -> String:
	if spec is Dictionary:
		return String((spec as Dictionary).get("id", ""))
	return String(spec)

func _reference_place(p: Vector3i, size: Vector3i, rot: int, mirror: String) -> Vector3i:
	var q := p
	if mirror.contains("x"):
		q.x = size.x - 1 - q.x
	if mirror.contains("z"):
		q.z = size.z - 1 - q.z
	if rot == 1:
		return Vector3i(size.z - 1 - q.z, q.y, q.x)
	if rot == 2:
		return Vector3i(size.x - 1 - q.x, q.y, size.z - 1 - q.z)
	if rot == 3:
		return Vector3i(q.z, q.y, size.x - 1 - q.x)
	return q

func _expected(tpl: Dictionary, origin: Vector3i, rot: int, mirror: String) -> Dictionary:
	var decoded := _decoded(tpl)
	var size := _size(tpl)
	var out := {}
	for local: Vector3i in decoded:
		var id := _id_of(decoded[local])
		if id != "":
			out[origin + _reference_place(local, size, rot, mirror)] = StringName(id)
	return out

func _tower() -> Dictionary:
	var size := Vector3i(5, 3, 5)
	var cells := _slab(size, 0, COBBLE)
	cells.merge(_slab(size, 2, PLANKS), true)
	for x in range(5):
		for z in range(5):
			if x == 0 or x == 4 or z == 0 or z == 4:
				cells[Vector3i(x, 1, z)] = GLASS
	cells[Vector3i(2, 2, 2)] = ""
	return _tpl(size, cells)

func _entity_keys() -> Array:
	var out: Array = []
	for e in Mc.entities.all():
		out.append("%s@%.1f,%.1f,%.1f" % [String(e.data.get("tag", "")), e.position.x, e.position.y,
			e.position.z])
	out.sort()
	return out

func _slots(pos: Vector3i) -> Array:
	var inv := Mc.world.get_container(pos)
	assert_ne(inv, null, "箱子容器应已创建 %s" % str(pos))
	if inv == null:
		return []
	var out: Array = []
	for i in range(inv.size):
		var st := inv.get_slot(i)
		out.append(AIR if st.is_empty() else "%s x%d" % [String(st.item_id), st.count])
	return out

func _loot_slots(pos: Vector3i, table: Array) -> Array:
	var tpl := _tpl(Vector3i(1, 1, 1), {Vector3i.ZERO: {"id": CHEST, "loot": "cache"}})
	_fresh_world()
	var before: int = Mc.clock._scheduled.size()
	_generate([{"template": tpl, "origin": pos, "loot": {"cache": table}}], [Mc.world.chunk_of(pos)])
	assert_eq(Mc.clock._scheduled.size(), before + 1, "调色板 loot 应排一次填充")
	Mc.clock.tick_count += 1
	Mc.clock._run_due()
	return _slots(pos)

func test_to_world_to_local_round_trip_for_every_rotation_and_mirror() -> void:
	var size := Vector3i(3, 4, 5)
	var bad := 0
	var first := ""
	var mirrors := ["", "x", "z", "xz"]
	for rot in range(4):
		var want_size := Vector3i(size.z, size.y, size.x) if rot % 2 == 1 else size
		if _Engine.placed_size(size, rot) != want_size:
			bad += 1
			first = "放置尺寸 rot=%d" % rot
		for m: String in mirrors:
			bad += _round_trip_errors(size, rot, m, want_size)
			if first == "" and bad > 0:
				first = "rot=%d mirror=%s" % [rot, m]
	assert_eq(bad, 0, "全旋转全镜像往返与双射（首例 %s）" % first)
	assert_eq(_Engine.to_world(Vector3i(0, 1, 4), size, 1, ""), Vector3i(0, 1, 0), "rot1 锚点")
	assert_eq(_Engine.to_world(Vector3i(0, 1, 4), size, 2, ""), Vector3i(2, 1, 0), "rot2 锚点")
	assert_eq(_Engine.to_world(Vector3i(0, 1, 4), size, 3, ""), Vector3i(4, 1, 2), "rot3 锚点")
	assert_eq(_Engine.to_world(Vector3i(0, 1, 4), size, 0, "x"), Vector3i(2, 1, 4), "镜像 x 锚点")
	assert_eq(_Engine.to_world(Vector3i(0, 1, 4), size, 0, "z"), Vector3i(0, 1, 0), "镜像 z 锚点")
	assert_eq(_Engine.to_local(Vector3i(-1, 0, 0), size, 0, ""), MISS, "x 越界")
	assert_eq(_Engine.to_local(Vector3i(3, 0, 0), size, 0, ""), MISS)
	assert_eq(_Engine.to_local(Vector3i(0, 4, 0), size, 0, ""), MISS, "y 越界")
	assert_eq(_Engine.to_local(Vector3i(0, 0, 5), size, 0, ""), MISS, "z 越界")
	assert_eq(_Engine.to_local(Vector3i(5, 0, 0), size, 1, ""), MISS, "旋转后按放置尺寸判界")

func _round_trip_errors(size: Vector3i, rot: int, mirror: String, placed: Vector3i) -> int:
	var bad := 0
	var seen := {}
	for x in range(size.x):
		for y in range(size.y):
			for z in range(size.z):
				var local := Vector3i(x, y, z)
				var w: Vector3i = _Engine.to_world(local, size, rot, mirror)
				if _Engine.to_local(w, size, rot, mirror) != local:
					bad += 1
				if w.y != y or w.x < 0 or w.x >= placed.x or w.z < 0 or w.z >= placed.z:
					bad += 1
				seen[w] = true
	if seen.size() != size.x * size.y * size.z:
		bad += 1
	return bad

func test_rotation_and_mirror_rewrite_block_properties() -> void:
	var north := {"facing": "north"}
	assert_eq(_Engine.rot_props(north, 0, ""), {"facing": "north"})
	assert_eq(_Engine.rot_props(north, 1, ""), {"facing": "east"}, "顺时针一步 北→东")
	assert_eq(_Engine.rot_props(north, 2, ""), {"facing": "south"})
	assert_eq(_Engine.rot_props(north, 3, ""), {"facing": "west"})
	assert_eq(_Engine.rot_props(north, 0, "x"), {"facing": "north"}, "镜像 x 南北不变")
	assert_eq(_Engine.rot_props({"facing": "east"}, 0, "x"), {"facing": "west"}, "镜像 x 东西互换")
	assert_eq(_Engine.rot_props({"facing": "east"}, 0, "z"), {"facing": "east"}, "镜像 z 东西不变")
	assert_eq(_Engine.rot_props(north, 0, "z"), {"facing": "south"}, "镜像 z 南北互换")
	assert_eq(_Engine.rot_props({"facing": "west"}, 1, "x"), {"facing": "south"}, "镜像后再旋转")
	assert_eq(_Engine.rot_props({"axis": "x"}, 1, ""), {"axis": "z"}, "奇数旋转轴 x↔z")
	assert_eq(_Engine.rot_props({"axis": "z"}, 3, ""), {"axis": "x"})
	assert_eq(_Engine.rot_props({"axis": "x"}, 2, ""), {"axis": "x"}, "偶数旋转轴不变")
	assert_eq(_Engine.rot_props({"axis": "y"}, 1, ""), {"axis": "y"})
	var src := {"facing": "north", "half": "top"}
	_Engine.rot_props(src, 1, "x")
	assert_eq(src, {"facing": "north", "half": "top"}, "不改写入参")
	assert_eq(_Engine.rot_props({"half": "top"}, 1, "x"), {"half": "top"}, "无朝向属性原样返回")
	assert_eq(_Engine.rot_dir(Vector3i(0, 0, -1), 1, ""), Vector3i(1, 0, 0), "rot_dir 北→东")
	assert_eq(_Engine.rot_dir(Vector3i(1, 0, 0), 1, ""), Vector3i(0, 0, 1))
	assert_eq(_Engine.rot_dir(Vector3i(0, 0, -1), 0, "x"), Vector3i(0, 0, -1))
	assert_eq(_Engine.rot_dir(Vector3i(1, 0, 0), 0, "x"), Vector3i(-1, 0, 0))
	assert_eq(_Engine.rot_dir(Vector3i(0, 0, -1), 0, "z"), Vector3i(0, 0, 1))
	assert_eq(_Engine.rot_dir(Vector3i(0, 1, 0), 2, "x"), Vector3i(0, 1, 0), "竖直方向不变")
	assert_eq(_Engine.rot_dir(Vector3i(2, 0, 2), 1, ""), Vector3i(2, 0, 2), "非轴向向量原样")

func test_placed_box_rotates_around_fixed_origin() -> void:
	var size := Vector3i(4, 2, 6)
	var origin := Vector3i(10, 64, 20)
	var lo := Vector3i(1, 0, 2)
	var hi := Vector3i(3, 1, 5)
	var b: Dictionary = _Engine.placed_box(lo, hi, size, 0, "", origin)
	assert_eq(b["min"], Vector3i(11, 64, 22))
	assert_eq(b["max"], Vector3i(13, 65, 25))
	b = _Engine.placed_box(lo, hi, size, 1, "", origin)
	assert_eq(b["min"], Vector3i(10, 64, 21), "rot1 盒随模板旋转")
	assert_eq(b["max"], Vector3i(13, 65, 23))
	b = _Engine.placed_box(lo, hi, size, 0, "x", origin)
	assert_eq(b["min"], Vector3i(10, 64, 22), "镜像 x 盒随模板翻转")
	assert_eq(b["max"], Vector3i(12, 65, 25))
	b = _Engine.placed_box(Vector3i.ZERO, size - Vector3i(1, 1, 1), size, 3, "xz", origin)
	assert_eq(b["min"], origin)
	assert_eq(b["max"], origin + _Engine.placed_size(size, 3) - Vector3i(1, 1, 1))

func test_template_lookup_and_compile() -> void:
	var doc: Dictionary = (load(VANILLA_TEMPLATES) as JSON).data
	var first: String = (doc["templates"] as Dictionary).keys()[0]
	var found: Dictionary = _Engine.template({"template": first, "source": VANILLA_TEMPLATES})
	var got: Dictionary = found.duplicate()
	var want: Dictionary = ((doc["templates"] as Dictionary)[first] as Dictionary).duplicate()
	got.erase(_Engine._COMPILED)
	want.erase(_Engine._COMPILED)
	assert_eq(got, want, "按名从 source 文档取模板（不计引擎回写的 compiled 缓存键）")
	assert_eq(_Engine.compile(found)["size"], _size(found), "编译后尺寸一致")
	assert_true(is_same(_Engine.compile(found), _Engine.compile(found)), "编译结果缓存同一对象")
	assert_eq(_Engine.compile({"size": [2, 2], "cells": "", "palette": []}), {}, "尺寸不合法拒绝编译")
	assert_eq(_Engine.template({"template": "nope", "source": ""}), {}, "空 source 安全返回空")
	assert_eq(_Engine.template({"template": {"size": [1, 1, 1]}}), {"size": [1, 1, 1]}, "内联模板原样返回")
	var raw := {"size": [2, 1, 1], "cells": PackedByteArray([1, 1]), "palette": [COBBLE]}
	assert_eq((_Engine.compile(raw)["cells"] as PackedByteArray).size(), 2, "cells 可直接给字节数组")

func test_stamp_positions_for_all_rotations_and_mirrors() -> void:
	var tpl := _tpl(Vector3i(4, 2, 3), {
		Vector3i(0, 0, 0): COBBLE,
		Vector3i(1, 0, 0): {"id": LOG, "props": {"axis": "x"}},
		Vector3i(2, 0, 0): {"id": DOOR, "props": {"facing": "north"}},
		Vector3i(2, 0, 1): {"id": DOOR, "props": {"facing": "east"}},
		Vector3i(3, 0, 0): GLASS,
		Vector3i(0, 1, 2): PLANKS,
		Vector3i(3, 1, 2): {"id": STAIRS, "props": {"facing": "north"}},
	})
	var origin := Vector3i(2, 64, 3)
	var bad := ""
	for rot in range(4):
		for m: String in ["", "x", "z", "xz"]:
			_fresh_world()
			_generate([{"template": tpl, "origin": origin, "rot": rot, "mirror": m}], [ZERO])
			var diff := _diff(_capture(Vector3i(0, 64, 0), Vector3i(15, 66, 15)),
				_expected(tpl, origin, rot, m))
			if not diff.is_empty() and bad == "":
				bad = "rot=%d mirror=%s %s" % [rot, m, str(diff.slice(0, 3))]
	assert_eq(bad, "", "16 种朝向盖章应逐格等于参考摆放")
	_fresh_world()
	_generate([{"template": tpl, "origin": origin, "rot": 1, "mirror": ""}], [ZERO])
	assert_eq(_id(Vector3i(4, 64, 3)), COBBLE, "rot1：局部 (0,0,0) 落到 origin+(2,0,0)")
	assert_eq(_id(Vector3i(4, 64, 6)), GLASS, "rot1：局部 (3,0,0) 落到 origin+(2,0,3)")
	assert_eq(_id(Vector3i(2, 65, 3)), PLANKS, "rot1：局部 (0,1,2) 落到 origin+(0,1,0)")
	assert_eq(Mc.world.get_block(Vector3i(4, 64, 5)).get_prop(&"facing"), &"east", "rot1：门朝北→东")
	assert_eq(Mc.world.get_block(Vector3i(4, 64, 4)).get_prop(&"axis"), &"z", "rot1：原木 x 轴→z 轴")
	assert_eq(Mc.world.get_block(Vector3i(2, 65, 6)).get_prop(&"facing"), &"east", "rot1：楼梯同步转向")
	_fresh_world()
	_generate([{"template": tpl, "origin": origin, "rot": 0, "mirror": "x"}], [ZERO])
	assert_eq(_id(Vector3i(5, 64, 3)), COBBLE, "镜像 x：局部 (0,0,0) 落到 origin+(3,0,0)")
	assert_eq(_id(Vector3i(2, 64, 3)), GLASS)
	assert_eq(_id(Vector3i(5, 65, 5)), PLANKS)
	assert_eq(Mc.world.get_block(Vector3i(3, 64, 3)).get_prop(&"facing"), &"north", "镜像 x：朝北不变")
	assert_eq(Mc.world.get_block(Vector3i(3, 64, 4)).get_prop(&"facing"), &"west", "镜像 x：朝东→西")
	_fresh_world()
	_generate([{"template": tpl, "origin": origin, "rot": 2, "mirror": ""}], [ZERO])
	assert_eq(_id(Vector3i(5, 64, 5)), COBBLE, "rot2：局部 (0,0,0) 落到 origin+(3,0,2)")
	_fresh_world()
	_generate([{"template": tpl, "origin": origin, "rot": 3, "mirror": ""}], [ZERO])
	assert_eq(_id(Vector3i(2, 64, 6)), COBBLE, "rot3：局部 (0,0,0) 落到 origin+(0,0,3)")
	_fresh_world()
	_generate([{"template": tpl, "origin": origin, "rot": 0, "mirror": "z"}], [ZERO])
	assert_eq(_id(Vector3i(2, 64, 5)), COBBLE, "镜像 z：局部 (0,0,0) 落到 origin+(0,0,2)")

func _check_orientation(tpl: Dictionary, origin: Vector3i, rot: int, mirror: String, cells: Array) -> void:
	var label := "rot=%d mirror=%s" % [rot, mirror]
	var want := _expected(tpl, origin, rot, mirror)
	var req := {"template": tpl, "origin": origin, "rot": rot, "mirror": mirror}
	var rev: Array = cells.duplicate()
	rev.reverse()
	var mixed := [cells[2], cells[1], cells[3], cells[0]]
	for order: Array in [cells, rev, mixed]:
		_fresh_world()
		_generate([req], order)
		assert_eq(_diff(_capture(Vector3i(-16, 64, -16), Vector3i(31, 66, 31)), want), [],
			"%s 顺序 %s 四区块拼合应等于整体" % [label, str(order)])
	var union := {}
	for c_v: Variant in cells:
		var c: Vector2i = c_v
		_fresh_world()
		_generate([req], [c])
		var own := _capture_chunk(c, 64, 66)
		assert_gt(own.size(), 0, "%s 区块 %s 应分到份额" % [label, str(c)])
		assert_eq(_diff(own, _slice(want, c)), [], "%s 孤立生成 %s 应恰为本区块份额" % [label, str(c)])
		union.merge(own, true)
	assert_eq(union.size(), want.size(), "%s 四份孤立切片并集应等于整体大小" % label)

func test_cross_chunk_slices_stitch_into_whole_for_every_orientation() -> void:
	var tpl := _tower()
	var origin := Vector3i(-2, 64, -3)
	var cells := [Vector2i(-1, -1), Vector2i(-1, 0), Vector2i(0, -1), Vector2i(0, 0)]
	for orient: Array in [[0, ""], [1, ""], [2, "x"], [3, "xz"]]:
		_check_orientation(tpl, origin, int(orient[0]), String(orient[1]), cells)
	assert_eq(_expected(tpl, origin, 0, "").size(), 65, "模板实心格数")

func test_unlisted_cells_keep_ground_and_explicit_air_clears() -> void:
	var tpl := _tpl(Vector3i(3, 2, 3), {
		Vector3i(1, 0, 1): COBBLE, Vector3i(0, 0, 0): "", Vector3i(2, 1, 2): PLANKS,
	})
	var origin := Vector3i(4, 64, 4)
	_default_height = 66
	_fresh_world()
	_generate([{"template": tpl, "origin": origin}], [ZERO])
	assert_eq(_id(Vector3i(5, 64, 5)), COBBLE)
	assert_eq(_id(Vector3i(4, 64, 4)), AIR, "显式空气替换石块")
	assert_eq(_id(Vector3i(6, 65, 6)), PLANKS)
	assert_eq(_id(Vector3i(4, 64, 5)), STONE, "未列出格保留原方块")
	assert_eq(_id(Vector3i(5, 65, 5)), STONE)
	_fresh_world()
	_generate([{"template": tpl, "origin": origin, "place_air": false}], [ZERO])
	assert_eq(_id(Vector3i(4, 64, 4)), STONE, "place_air=false 时显式空气不写")
	assert_eq(_id(Vector3i(5, 64, 5)), COBBLE)
	_default_height = 63
	_fresh_world()
	_generate([{"template": tpl, "origin": origin}], [ZERO])
	assert_eq(_column(4, 4, 63, 65), [STONE, AIR, AIR], "地表之上未列出格保持空气")
	assert_eq(_column(5, 5, 63, 65), [STONE, COBBLE, AIR])

func test_floor_ground_fills_below_and_clears_above() -> void:
	var tpl := _tpl(Vector3i(3, 2, 3), {
		Vector3i(0, 0, 0): COBBLE, Vector3i(2, 0, 2): COBBLE,
		Vector3i(0, 1, 2): "", Vector3i(2, 1, 0): "",
	})
	_heights = {Vector2i(4, 4): 60, Vector2i(4, 6): 66, Vector2i(5, 4): 66}
	_fresh_world()
	_generate([{"template": tpl, "origin": Vector3i(4, 64, 4), "ground": _floor()}], [ZERO])
	assert_eq(_column(4, 4, 60, 65), [STONE, COBBLE, COBBLE, COBBLE, COBBLE, AIR],
		"支撑列：地表下填实到基座")
	assert_eq(_column(6, 6, 62, 65), [STONE, STONE, COBBLE, AIR], "地表齐基座：不填不清")
	assert_eq(_column(4, 6, 62, 67), [STONE, STONE, AIR, AIR, AIR, AIR], "仅占位列：清到地表")
	assert_eq(_column(6, 4, 62, 65), [STONE, STONE, AIR, AIR], "地表低于基座的占位列不动")
	assert_eq(_column(5, 5, 62, 65), [STONE, STONE, AIR, AIR], "无格列不动")
	assert_eq(_column(5, 4, 65, 67), [STONE, STONE, AIR], "无格列保留地形")

func test_floor_ground_options_depth_thin_clear_from_overwrite() -> void:
	var tpl := _tpl(Vector3i(3, 2, 3), {
		Vector3i(0, 0, 0): COBBLE, Vector3i(2, 0, 2): COBBLE,
		Vector3i(0, 1, 2): "", Vector3i(2, 1, 0): "",
	})
	var req := {"template": tpl, "origin": Vector3i(4, 64, 4)}
	_heights = {Vector2i(4, 4): 60}
	req["ground"] = _floor({"depth": 2})
	_fresh_world()
	_generate([req], [ZERO])
	assert_eq(_column(4, 4, 60, 64), [STONE, AIR, COBBLE, COBBLE, COBBLE], "depth=2 只填基座下两格")
	_heights = {Vector2i(5, 5): 60}
	req["ground"] = _floor({"thin": false})
	_fresh_world()
	_generate([req], [ZERO])
	assert_eq(_column(5, 5, 60, 65), [STONE, COBBLE, COBBLE, COBBLE, AIR, AIR], "thin=false 全列填实")
	_heights = {Vector2i(4, 6): 66}
	req["ground"] = _floor({"clear_from": 1})
	_fresh_world()
	_generate([req], [ZERO])
	assert_eq(_column(4, 6, 63, 66), [STONE, STONE, AIR, AIR], "clear_from=1 保留地表那格")
	var under := {"template": _tpl(Vector3i(1, 1, 1), {Vector3i.ZERO: GLASS}), "origin": Vector3i(4, 62, 4),
		"layer": -1}
	_heights = {Vector2i(4, 4): 60}
	req["ground"] = _floor()
	_fresh_world()
	_generate([under, req], [ZERO])
	assert_eq(_column(4, 4, 61, 64), [COBBLE, GLASS, COBBLE, COBBLE], "默认不覆盖已有实心块")
	req["ground"] = _floor({"overwrite": true})
	_fresh_world()
	_generate([under, req], [ZERO])
	assert_eq(_column(4, 4, 61, 64), [COBBLE, COBBLE, COBBLE, COBBLE], "overwrite=true 覆盖填充")

func test_pads_extend_outside_template_and_across_chunk_edge() -> void:
	var tpl := _tpl(Vector3i(1, 1, 1), {Vector3i.ZERO: PLANKS})
	_heights = {Vector2i(13, 2): 60, Vector2i(14, 2): 66, Vector2i(15, 2): 63}
	var req := {"template": tpl, "origin": Vector3i(16, 64, 2), "ground": _floor(), "pad": [
		{"box": [-3, 0, 0, -1, 0, 0], "block": PATH, "fill": COBBLE, "depth": 2, "headroom": 3}]}
	_fresh_world()
	_generate([req], [Vector2i(0, 0)])
	assert_eq(_id(Vector3i(16, 64, 2)), AIR, "模板格在另一区块，尚未写入")
	assert_eq(_column(13, 2, 60, 65), [STONE, AIR, COBBLE, COBBLE, PATH, AIR], "垫路：填到地表、留头空")
	assert_eq(_column(14, 2, 63, 66), [STONE, PATH, AIR, AIR], "垫路：headroom=3 清出头顶两格")
	assert_eq(_column(15, 2, 62, 65), [STONE, STONE, PATH, AIR])
	_generate([req], [Vector2i(1, 0)])
	assert_eq(_id(Vector3i(16, 64, 2)), PLANKS, "模板格随后一区块补齐")

func test_drape_follows_terrain_offset_and_skip_boxes() -> void:
	var size := Vector3i(3, 2, 3)
	var cells := _slab(size, 0, PATH)
	cells.merge(_slab(size, 1, ""), true)
	var tpl := _tpl(size, cells)
	tpl["entities"] = [{"id": PROBE, "pos": [2, 1, 2], "data": {"tag": "drape"}}]
	_heights = {Vector2i(4, 4): 60, Vector2i(6, 4): 64, Vector2i(5, 5): 66, Vector2i(6, 6): 65}
	var req := {"template": tpl, "origin": Vector3i(4, 0, 4), "ground": _drape(), "skip": [[4, 5, 5, 6]]}
	_fresh_world()
	_generate([req], [ZERO])
	assert_eq(_column(4, 4, 60, 62), [PATH, AIR, AIR], "贴地：y=0 落在地表")
	assert_eq(_column(6, 4, 63, 65), [STONE, PATH, AIR])
	assert_eq(_column(5, 5, 65, 67), [STONE, STONE, AIR], "skip 盒内列不写")
	assert_eq(_column(4, 6, 63, 64), [STONE, AIR], "skip 盒内列不写")
	assert_eq(_column(6, 6, 64, 66), [STONE, PATH, AIR])
	assert_eq(Mc.entities.all().size(), 0)
	_Engine.on_column_generated(Mc.world, ZERO)
	assert_eq(_entity_keys(), ["drape@6.5,66.0,6.5"], "贴地件的实体 y 取所在列地表")
	req["ground"] = _drape({"offset": 1})
	_fresh_world()
	_generate([req], [ZERO])
	assert_eq(_column(4, 4, 60, 62), [STONE, PATH, AIR], "offset=1 整体抬一格")

func test_drape_cells_are_soft_for_rigid_ground_fill() -> void:
	var size := Vector3i(3, 1, 3)
	var drape := {"template": _tpl(size, _slab(size, 0, PATH)), "origin": Vector3i(4, 0, 4),
		"ground": _drape()}
	var glass := {"template": _tpl(Vector3i(1, 1, 1), {Vector3i.ZERO: GLASS}),
		"origin": Vector3i(5, 63, 5), "layer": 1}
	var floor_req := {"template": _tpl(Vector3i(1, 1, 1), {Vector3i.ZERO: COBBLE}),
		"origin": Vector3i(5, 64, 5),
		"ground": {"mode": "floor", "fill": COBBLE, "height": _const_height.bind(62)}}
	_fresh_world()
	_generate([glass, floor_req], [ZERO])
	assert_eq(_id(Vector3i(5, 63, 5)), GLASS, "刚体格挡住后到的地基填充")
	_fresh_world()
	_generate([drape, floor_req], [ZERO])
	assert_eq(_id(Vector3i(4, 63, 4)), PATH, "贴地件落到地表")
	assert_eq(_id(Vector3i(5, 63, 5)), COBBLE, "贴地格是软格，刚体地基填充可盖过")
	_fresh_world()
	_generate([floor_req, drape], [ZERO])
	assert_eq(_id(Vector3i(5, 64, 5)), COBBLE, "请求数组顺序不影响：贴地件仍先写")
	assert_eq(_id(Vector3i(6, 63, 6)), PATH)

func test_higher_layer_wins_and_lower_layer_keeps_its_own_cells() -> void:
	var size := Vector3i(3, 1, 3)
	var a := {"template": _tpl(size, {Vector3i(0, 0, 0): COBBLE, Vector3i(1, 0, 0): COBBLE,
		Vector3i(0, 0, 1): GLASS}), "origin": Vector3i(4, 64, 4), "layer": 0}
	var b := {"template": _tpl(size, {Vector3i(0, 0, 0): PLANKS}), "origin": Vector3i(4, 64, 4), "layer": 2}
	var d := {"template": _tpl(size, {Vector3i(0, 0, 0): PATH, Vector3i(1, 0, 0): PATH}),
		"origin": Vector3i(4, 64, 4), "layer": 1}
	_fresh_world()
	_generate([], [ZERO])
	_run(ZERO, [d, b, a])
	assert_eq(_id(Vector3i(4, 64, 4)), PLANKS, "层 2 覆盖层 0 / 层 1")
	assert_eq(_id(Vector3i(5, 64, 4)), PATH, "层 1 覆盖层 0")
	assert_eq(_id(Vector3i(4, 64, 5)), GLASS, "高层未列出的格保留低层")
	assert_eq(_id(Vector3i(6, 64, 6)), AIR)
	var e := {"template": _tpl(size, {Vector3i(0, 0, 0): LOG, Vector3i(2, 0, 2): LOG}),
		"origin": Vector3i(4, 64, 4), "layer": 1}
	_run(ZERO, [e, d, b, a])
	assert_eq(_id(Vector3i(4, 64, 4)), PLANKS, "同批低层请求写不进已被高层占的格")
	assert_eq(_id(Vector3i(6, 64, 6)), LOG, "低层请求仍可写空格")

func test_ground_work_respects_higher_layers_and_may_cover_layer_minus_one() -> void:
	var size := Vector3i(3, 1, 3)
	var cells := _slab(size, 0, PLANKS)
	var hollow_solid := {"template": _tpl(size, cells), "origin": Vector3i(4, 63, 4), "layer": -1}
	cells[Vector3i(1, 0, 1)] = ""
	var hollow_air := {"template": _tpl(size, cells), "origin": Vector3i(4, 63, 4), "layer": -1}
	var floor_req := {"template": _tpl(Vector3i(3, 1, 3), {Vector3i(1, 0, 1): COBBLE}),
		"origin": Vector3i(4, 64, 4), "ground": _floor()}
	var high := {"template": _tpl(Vector3i(1, 1, 1), {Vector3i.ZERO: PLANKS}),
		"origin": Vector3i(5, 62, 5), "layer": 2}
	var same_layer := {"template": _tpl(Vector3i(3, 1, 3), {Vector3i(1, 0, 1): PLANKS}),
		"origin": Vector3i(4, 62, 4), "layer": 0}
	_heights = {Vector2i(5, 5): 60}
	_fresh_world()
	_generate([hollow_air, floor_req], [ZERO])
	assert_eq(_column(5, 5, 60, 64), [STONE, COBBLE, COBBLE, COBBLE, COBBLE],
		"层 0 的地基填充可填层 -1 留下的空格")
	assert_eq(_id(Vector3i(4, 63, 4)), PLANKS, "层 -1 未被触碰的格保留")
	_fresh_world()
	_generate([hollow_solid, floor_req], [ZERO])
	assert_eq(_column(5, 5, 60, 64), [STONE, COBBLE, COBBLE, PLANKS, COBBLE],
		"层 -1 的实心格默认不被填充覆盖")
	floor_req["ground"] = _floor({"overwrite": true})
	_fresh_world()
	_generate([hollow_solid, floor_req], [ZERO])
	assert_eq(_column(5, 5, 60, 64), [STONE, COBBLE, COBBLE, COBBLE, COBBLE],
		"overwrite=true 时层 -1 实心格被覆盖")
	floor_req["ground"] = _floor()
	_fresh_world()
	_generate([floor_req, high], [ZERO])
	assert_eq(_column(5, 5, 60, 64), [STONE, COBBLE, PLANKS, COBBLE, COBBLE],
		"层 2 的实心格挡住层 0 的地基填充")
	_fresh_world()
	_generate([floor_req, same_layer], [ZERO])
	assert_eq(_column(5, 5, 60, 64), [STONE, COBBLE, PLANKS, COBBLE, COBBLE],
		"同层先写入的格不被后到的地基填充覆盖")

func test_skip_cells_leave_holes_in_template_space() -> void:
	var tpl := _tpl(Vector3i(3, 1, 3), _slab(Vector3i(3, 1, 3), 0, COBBLE))
	var req := {"template": tpl, "origin": Vector3i(2, 64, 2), "rot": 1, "skip_cells": [[0, 0, 0, 1, 0, 1]]}
	_fresh_world()
	_generate([req], [ZERO])
	var holes := [Vector3i(4, 64, 2), Vector3i(4, 64, 3), Vector3i(3, 64, 2), Vector3i(3, 64, 3)]
	var kept := [Vector3i(2, 64, 2), Vector3i(2, 64, 3), Vector3i(2, 64, 4), Vector3i(3, 64, 4),
		Vector3i(4, 64, 4)]
	for p: Vector3i in holes:
		assert_eq(_id(p), AIR, "skip_cells 盖住的格 %s 应留空" % str(p))
	for p: Vector3i in kept:
		assert_eq(_id(p), COBBLE, "其余格 %s 应照写" % str(p))

func test_clear_boxes_cut_air_and_widen_the_chunk_clip() -> void:
	var tpl := _tpl(Vector3i(1, 1, 1), {Vector3i.ZERO: COBBLE})
	var req := {"template": tpl, "origin": Vector3i(16, 64, 2), "clear": [[-4, 0, 0, -1, 2, 0]]}
	_default_height = 66
	_fresh_world()
	_generate([req], [Vector2i(0, 0)])
	assert_eq(_column(13, 2, 63, 66), [STONE, AIR, AIR, AIR], "清空盒延伸到相邻区块")
	assert_eq(_column(15, 2, 63, 66), [STONE, AIR, AIR, AIR])
	assert_eq(_id(Vector3i(11, 66, 2)), STONE, "清空盒外不动")
	assert_eq(_id(Vector3i(16, 64, 2)), AIR, "模板格在另一区块")
	_generate([req], [Vector2i(1, 0)])
	assert_eq(_id(Vector3i(16, 64, 2)), COBBLE)

func test_entities_queue_per_chunk_and_spawn_once() -> void:
	var tpl := _tpl(Vector3i(2, 1, 2), _slab(Vector3i(2, 1, 2), 0, COBBLE))
	tpl["entities"] = [{"id": PROBE, "pos": [0, 0, 0], "data": {"tag": "tpl"}},
		{"id": PROBE, "pos": [1, 0, 1], "data": {"tag": "tpl"}}]
	var req := {"template": tpl, "origin": Vector3i(15, 64, 2),
		"entities": [{"id": PROBE, "pos": Vector3i(1, 1, 0), "data": {"tag": "req"}}]}
	_fresh_world()
	_generate([req], [Vector2i(0, 0), Vector2i(1, 0)])
	var n0: int = Mc.entities.all().size()
	assert_eq(n0, 0, "列生成完成前不生成实体")
	_Engine.on_column_generated(Mc.world, Vector2i(0, 0))
	assert_eq(_entity_keys(), ["tpl@15.5,64.0,2.5"], "模板实体随请求坐标换算")
	_Engine.on_column_generated(Mc.world, Vector2i(0, 0))
	assert_eq(_entity_keys(), ["tpl@15.5,64.0,2.5"], "同一列重复通知不重复生成")
	_Engine.on_column_generated(Mc.world, Vector2i(1, 0))
	assert_eq(_entity_keys(), ["req@16.5,65.0,2.5", "tpl@15.5,64.0,2.5", "tpl@16.5,64.0,3.5"],
		"请求实体与模板实体按所在列各自入队")
	var snapshot: Array = _Engine.spawned_snapshot()
	assert_eq(snapshot, [[0, 0], [1, 0]], "已生成列快照")
	_Engine.reset()
	assert_eq(_Engine.spawned_snapshot(), [], "reset 清空")
	assert_true(_Engine.spawned_restore(snapshot, 0), "恢复快照")
	_fresh_world()
	_generate([req], [Vector2i(0, 0), Vector2i(1, 0)])
	_Engine.on_column_generated(Mc.world, Vector2i(0, 0))
	_Engine.on_column_generated(Mc.world, Vector2i(1, 0))
	assert_eq(Mc.entities.all().size(), n0 + 3, "读档后已生成列不再刷实体")
	assert_true(_Engine.spawned_restore("junk", 0), "坏数据不崩")
	assert_eq(_Engine.spawned_snapshot(), [])

func test_chest_loot_is_deterministic_and_respects_pools() -> void:
	var table := [
		{"rolls": [1, 1], "chance": 1.0, "entries": [{"item": "test:loot_a", "weight": 1, "min": 2, "max": 5}]},
		{"rolls": [1, 1], "chance": 0.0, "entries": [{"item": "test:loot_b", "weight": 1, "min": 1, "max": 1}]},
		{"rolls": [2, 4], "chance": 1.0, "entries": [{"item": "test:loot_c", "weight": 3, "min": 1, "max": 1},
			{"item": "test:nope", "weight": 1, "min": 1, "max": 1}]},
	]
	var a := _loot_slots(Vector3i(5, 64, 5), table)
	var b := _loot_slots(Vector3i(5, 64, 5), table)
	assert_eq(a.size(), 27, "箱子容器应 27 格")
	assert_eq(a, b, "同 seed 同坐标战利品应逐槽一致")
	var filled := 0
	var count_a := 0
	var has_b := false
	var count_c := 0
	for slot: String in a:
		if slot == AIR:
			continue
		filled += 1
		var parts: PackedStringArray = slot.split(" x")
		if parts[0] == "test:loot_a":
			count_a += int(parts[1])
		elif parts[0] == "test:loot_b":
			has_b = true
		elif parts[0] == "test:loot_c":
			count_c += int(parts[1])
	assert_between(count_a, 2, 5, "chance=1 池恰好填 min..max 个")
	assert_false(has_b, "chance=0 池永不出现")
	assert_between(count_c, 0, 4, "未注册物品被跳过，其余至多 rolls 次")
	assert_eq(filled, 1 + count_c, "占用格数 = 1 + 命中数")
	assert_eq(Mc.world.get_container(Vector3i(5, 64, 5)).size, 27)
	_Engine._fill_loot(Vector3i(5, 64, 5), [])
	assert_eq(_slots(Vector3i(5, 64, 5)), a, "空表不改动箱子")
	_Engine._fill_loot(Vector3i(5, 65, 5), table)
	assert_null(Mc.world.get_container(Vector3i(5, 65, 5)), "非容器位置不建容器")
	_Engine._fill_loot(Vector3i(500, 64, 5), table)
	assert_false(Mc.world.is_loaded(Vector2i(31, 0)), "未加载区块不崩")
	_fresh_world()
	_generate([], [ZERO])
	_Engine._fill_loot(Vector3i(5, 64, 5), table)
	assert_null(Mc.world.get_container(Vector3i(5, 64, 5)), "空位置不建容器")

func test_palette_data_is_written_and_bad_requests_are_ignored() -> void:
	var tpl := _tpl(Vector3i(1, 1, 1), {Vector3i.ZERO: {"id": DOOR, "props": {"facing": "east"},
		"data": {"marker": true}}})
	var junk := {"size": [2, 1, 1], "cells": Marshalls.raw_to_base64(PackedByteArray([1, 2])),
		"palette": [GLASS, 7]}
	_fresh_world()
	_generate([null, 3, "x", [], {"template": "missing", "source": ""},
		{"template": {"size": [2, 2], "cells": "", "palette": []}},
		{"template": junk, "origin": Vector3i(6, 64, 4)},
		{"template": tpl, "origin": Vector3i(4, 64, 4)}], [ZERO])
	assert_eq(Mc.world.get_block_data(Vector3i(4, 64, 4)), {"marker": true}, "调色板 data 写入块数据")
	assert_eq(String(Mc.world.get_block(Vector3i(4, 64, 4)).get_prop(&"facing")), "east")
	assert_eq(_column(6, 4, 64, 65), [AIR, AIR], "非法请求不写任何块")
	assert_eq(Mc.world.get_block_data(Vector3i(6, 64, 4)), {})
	assert_eq(_id(Vector3i(4, 64, 5)), AIR)

class StampGen extends McGenerator:
	var requests: Array = []

	func _init() -> void:
		stage = &"structure"
		priority = 10

	func apply(_chunk_pos: Vector2i, _world: McWorld, _rng: RandomNumberGenerator) -> void:
		pass

	func stamps(_chunk_pos: Vector2i, _world: McWorld, _rng: RandomNumberGenerator) -> Array:
		return requests

class Terrain extends McGenerator:
	const BASE_Y: int = 56

	var height: Callable = Callable()

	func _init() -> void:
		stage = &"terrain"
		priority = 0

	func apply(chunk_pos: Vector2i, world: McWorld, _rng: RandomNumberGenerator) -> void:
		var st := Mc.blocks.state(&"minecraft:stone")
		for lx in range(16):
			for lz in range(16):
				var x: int = (chunk_pos.x << 4) + lx
				var z: int = (chunk_pos.y << 4) + lz
				for y in range(BASE_Y, int(height.call(x, z)) + 1):
					world.edit(Vector3i(x, y, z), st, &"generation")

class Fixture extends RefCounted:
	const PACK_ID: StringName = &"test:structure_engine"
	const PROPS := {
		&"minecraft:oak_log": {&"axis": [&"y", &"x", &"z"]},
		&"minecraft:oak_door": {&"facing": [&"north", &"east", &"south", &"west"]},
		&"minecraft:oak_stairs": {&"facing": [&"north", &"east", &"south", &"west"]},
	}
	const BLOCKS: Array[StringName] = [
		&"minecraft:stone", &"minecraft:cobblestone", &"minecraft:oak_planks", &"minecraft:glass",
		&"minecraft:oak_log", &"minecraft:oak_door", &"minecraft:oak_stairs", &"minecraft:chest",
		&"minecraft:dirt_path",
	]
	const ITEMS: Array[StringName] = [&"test:loot_a", &"test:loot_b", &"test:loot_c"]

	static func register() -> void:
		Mc.packs._loading_id = PACK_ID
		Mc.packs._begin_pack(PACK_ID)
		for id in BLOCKS:
			var d := McBlockDef.new()
			d.id = id
			if PROPS.has(id):
				d.properties = PROPS[id]
			if id == &"minecraft:chest":
				d.inventory_size = 27
			Mc.blocks.register(d)
		for id in ITEMS:
			var item := McItemDef.new()
			item.id = id
			Mc.items.register(item)
		var probe := McEntityDef.new()
		probe.id = &"test:structure_probe"
		probe.kind = &"misc"
		probe.physics_kind = &"character"
		probe.category = &"misc"
		probe.hitbox = Vector2(0.5, 0.5)
		probe.visual = null
		probe.despawns = false
		Mc.entities.register(probe)
		Mc.packs._end_pack(PACK_ID, true)
		Mc.packs._loading_id = &""

	static func rollback() -> void:
		Mc.blocks._rollback(PACK_ID)
		Mc.items._rollback(PACK_ID)
		Mc.entities._rollback(PACK_ID)
