extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Shapes := preload("res://mc_engine/internal/block_shapes.gd")
const _Custom := preload("res://mc_engine/internal/custom_mesher.gd")
const _Dda := preload("res://mc_engine/internal/volume_dda.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Streamer := preload("res://mc_engine/internal/streamer.gd")
const _ChunkView := preload("res://mc_engine/internal/chunk_view.gd")
const _TransShader := preload("res://mc_engine/internal/chunk_translucent.gdshader")
const _CubeMesher := preload("res://mc_engine/internal/chunk_mesher.gd")

const _PACK := &"test:m3geo"
const _C := Vector2i(0, 0)
const _SY := 4

const _DEFAULT_SHAPES: Dictionary = {
	"slab": [[0.0, 0.0, 0.0, 1.0, 0.5, 1.0]],
	"slab:top": [[0.0, 0.5, 0.0, 1.0, 1.0, 1.0]],
	"slab:double": [[0.0, 0.0, 0.0, 1.0, 1.0, 1.0]],
	"stairs": [[0.0, 0.0, 0.0, 1.0, 0.5, 1.0], [0.0, 0.5, 0.0, 1.0, 1.0, 0.5]],
	"fence": [[0.375, 0.0, 0.375, 0.625, 1.0, 0.625]],
	"door": [[0.0, 0.0, 0.8125, 1.0, 1.0, 1.0]],
	"door:closed": [[0.0, 0.0, 0.8125, 1.0, 1.0, 1.0]],
	"door:open": [[0.0, 0.0, 0.0, 0.1875, 1.0, 1.0]],
	"dust": {"boxes": [[0.0, 0.0, 0.0, 1.0, 0.0625, 1.0]], "parts": [
		{"id": "dot", "when": {"any": [{"north": "none", "south": "none", "east": "none", "west": "none"},
			{"north": ["side", "up"], "east": ["side", "up"]}, {"south": ["side", "up"], "east": ["side", "up"]},
			{"south": ["side", "up"], "west": ["side", "up"]}, {"north": ["side", "up"], "west": ["side", "up"]}]},
			"box": [0.0, 0.015625, 0.0, 1.0, 0.015625, 1.0], "tex": "dot"},
		{"id": "north", "when": {"north": ["side", "up"]}, "box": [0.0, 0.015625, 0.0, 1.0, 0.015625, 0.5], "tex": "line0", "uv": [0.0, 0.0, 1.0, 0.5]},
		{"id": "south", "when": {"south": ["side", "up"]}, "box": [0.0, 0.015625, 0.5, 1.0, 0.015625, 1.0], "tex": "line0", "uv": [0.0, 0.5, 1.0, 1.0]},
		{"id": "east", "when": {"east": ["side", "up"]}, "box": [0.5, 0.015625, 0.0, 1.0, 0.015625, 1.0], "tex": "line1", "rot": 90, "uv": [0.0, 0.5, 1.0, 1.0]},
		{"id": "west", "when": {"west": ["side", "up"]}, "box": [0.0, 0.015625, 0.0, 0.5, 0.015625, 1.0], "tex": "line1", "rot": 90, "uv": [0.0, 0.0, 1.0, 0.5]},
		{"id": "north_up", "when": {"north": "up"}, "box": [0.0, 0.0, 0.015625, 1.0, 1.0, 0.015625], "tex": "line0"},
		{"id": "south_up", "when": {"south": "up"}, "box": [0.0, 0.0, 0.984375, 1.0, 1.0, 0.984375], "tex": "line0"},
		{"id": "east_up", "when": {"east": "up"}, "box": [0.984375, 0.0, 0.0, 0.984375, 1.0, 1.0], "tex": "line1"},
		{"id": "west_up", "when": {"west": "up"}, "box": [0.0, 0.0, 0.0, 0.015625, 1.0, 1.0], "tex": "line1"},
	]},
}
const _DEFAULT_ALPHA: Dictionary = {&"test:water": 0.72}

const _RAIL_SHAPE: Dictionary = {"boxes": [[0.0, 0.0, 0.0, 1.0, 0.0625, 1.0]], "parts": [
	{"id": "flat", "when": {"shape": ["north_south", "east_west", "south_east", "south_west",
		"north_west", "north_east"]}, "box": [0.0, 0.0625, 0.0, 1.0, 0.0625, 1.0], "tex": "top"},
	{"id": "ascending_east", "when": {"shape": "ascending_east"}, "box": [0.0, 0.0625, 0.0, 1.0, 1.0625, 1.0],
		"slope": [1, 0, 0], "tex": "top"},
	{"id": "ascending_west", "when": {"shape": "ascending_west"}, "box": [0.0, 0.0625, 0.0, 1.0, 1.0625, 1.0],
		"slope": [-1, 0, 0], "tex": "top"},
	{"id": "ascending_north", "when": {"shape": "ascending_north"}, "box": [0.0, 0.0625, 0.0, 1.0, 1.0625, 1.0],
		"slope": [0, 0, -1], "tex": "top"},
	{"id": "ascending_south", "when": {"shape": "ascending_south"}, "box": [0.0, 0.0625, 0.0, 1.0, 1.0625, 1.0],
		"slope": [0, 0, 1], "tex": "top"},
]}

var _shapes: Dictionary = {}
var _alpha: Dictionary = {}
var _hook: int = -1
var _streamer: Node = null
var _view: Node3D = null

var _slab_def: McBlockDef = null
var _stairs_def: McBlockDef = null
var _fence_def: McBlockDef = null
var _door_def: McBlockDef = null
var _stone_def: McBlockDef = null
var _water_def: McBlockDef = null
var _wire_def: McBlockDef = null
var _rail_def: McBlockDef = null
const _GRID: int = 32

func before_each() -> void:
	_WorldReset.reset_all(self)
	_shapes = _DEFAULT_SHAPES.duplicate(true)
	_alpha = _DEFAULT_ALPHA.duplicate()
	_hook = Mc.hooks.set_hook(&"rule", _rule_hook)
	_register_defs()

func after_each() -> void:
	if _streamer != null and is_instance_valid(_streamer):
		_streamer.free()
	_streamer = null
	if _view != null and is_instance_valid(_view):
		_view.free()
	_view = null
	if _hook >= 0:
		Mc.hooks.reset(_hook)
	_hook = -1
	Mc.blocks._rollback(_PACK)
	Mc.packs._end_pack(_PACK, true)
	_WorldReset.reset_all(self)

func _rule_hook(name: StringName, d: Variant) -> Variant:
	if name == &"block_shapes":
		return _shapes
	if name == &"translucent_alpha":
		return _alpha
	return d

func _register_defs() -> void:
	Mc.packs._loading_id = _PACK
	Mc.packs._begin_pack(_PACK)
	_slab_def = McBlockDef.new()
	_slab_def.id = &"test:slab"
	_slab_def.hitbox = "slab"
	_slab_def.render_kind = &"custom"
	_slab_def.properties = {&"type": ["bottom", "top", "double"]}
	Mc.blocks.register(_slab_def)
	_stairs_def = McBlockDef.new()
	_stairs_def.id = &"test:stairs"
	_stairs_def.hitbox = "stairs"
	_stairs_def.render_kind = &"custom"
	_stairs_def.properties = {&"facing": ["north", "east", "south", "west"], &"half": ["bottom", "top"]}
	Mc.blocks.register(_stairs_def)
	_fence_def = McBlockDef.new()
	_fence_def.id = &"test:fence"
	_fence_def.hitbox = "fence"
	_fence_def.render_kind = &"custom"
	_fence_def.properties = {}
	Mc.blocks.register(_fence_def)
	_door_def = McBlockDef.new()
	_door_def.id = &"test:door"
	_door_def.hitbox = "door"
	_door_def.render_kind = &"custom"
	_door_def.properties = {&"facing": ["north", "east", "south", "west"], &"open": [false, true]}
	Mc.blocks.register(_door_def)
	_stone_def = McBlockDef.new()
	_stone_def.id = &"test:stone"
	_stone_def.hitbox = "full"
	_stone_def.render_kind = &"cube"
	Mc.blocks.register(_stone_def)
	_water_def = McBlockDef.new()
	_water_def.id = &"test:water"
	_water_def.hitbox = "full"
	_water_def.render_kind = &"cube"
	_water_def.is_fluid = true
	Mc.blocks.register(_water_def)
	_wire_def = McBlockDef.new()
	_wire_def.id = &"test:dust"
	_wire_def.hitbox = "dust"
	_wire_def.render_kind = &"custom"
	_wire_def.properties = {&"power": range(16)}
	for d: StringName in [&"north", &"south", &"east", &"west"]:
		_wire_def.properties[d] = ["side", "none", "up"]
	Mc.blocks.register(_wire_def)
	_rail_def = McBlockDef.new()
	_rail_def.id = &"test:rail"
	_rail_def.hitbox = "decal:rail"
	_rail_def.render_kind = &"custom"
	_rail_def.properties = {&"shape": ["north_south", "east_west", "ascending_east", "ascending_west",
		"ascending_north", "ascending_south", "south_east", "south_west", "north_west", "north_east"]}
	Mc.blocks.register(_rail_def)
	Mc.packs._end_pack(_PACK, true)

func _st(def: McBlockDef, props: Dictionary = {}) -> McBlockState:
	var s := McBlockState.new()
	s.def_id = def.id
	s._def = def
	s.props = props
	return s

func _idx(x: int, y: int, z: int) -> int:
	return x + 16 * (z + 16 * y)

func _intersects(a: AABB, b: AABB) -> bool:
	return a.position.x < b.end.x - 0.001 and b.position.x < a.end.x - 0.001 \
		and a.position.y < b.end.y - 0.001 and b.position.y < a.end.y - 0.001 \
		and a.position.z < b.end.z - 0.001 and b.position.z < a.end.z - 0.001

func test_shapes_slab_variants() -> void:
	var bottom := _Shapes.boxes_for(_st(_slab_def))
	assert_eq(bottom.size(), 1, "下半砖单盒")
	assert_eq(bottom[0], AABB(Vector3(0, 0, 0), Vector3(1, 0.5, 1)), "下半砖 [0..0.5]")
	var top := _Shapes.boxes_for(_st(_slab_def, {&"type": "top"}))
	assert_eq(top[0], AABB(Vector3(0, 0.5, 0), Vector3(1, 0.5, 1)), "上半砖 [0.5..1]")
	var dbl := _st(_slab_def, {&"type": "double"})
	var bd := _Shapes.boxes_for(dbl)
	assert_eq(bd[0], AABB(Vector3(0, 0, 0), Vector3(1, 1, 1)), "double 满盒")
	assert_true(_Shapes.is_full_cube(dbl), "double 是满块")
	assert_false(_Shapes.is_full_cube(_st(_slab_def)), "下半砖非满块")

func test_shapes_stairs_facing_and_top() -> void:
	var north := _Shapes.boxes_for(_st(_stairs_def))
	assert_eq(north.size(), 2, "北向楼梯 2 盒")
	assert_eq(north[0], AABB(Vector3(0, 0, 0), Vector3(1, 0.5, 1)), "底层板")
	assert_eq(north[1], AABB(Vector3(0, 0.5, 0), Vector3(1, 0.5, 0.5)), "顶层北半")
	assert_false(_intersects(north[0], north[1]), "两盒不重叠")
	var east := _Shapes.boxes_for(_st(_stairs_def, {&"facing": "east"}))
	assert_eq(east[1], AABB(Vector3(0.5, 0.5, 0), Vector3(0.5, 0.5, 1)), "东向顶层东半")
	var south := _Shapes.boxes_for(_st(_stairs_def, {&"facing": "south"}))
	assert_eq(south[1], AABB(Vector3(0, 0.5, 0.5), Vector3(1, 0.5, 0.5)), "南向顶层南半")
	var west := _Shapes.boxes_for(_st(_stairs_def, {&"facing": "west"}))
	assert_eq(west[1], AABB(Vector3(0, 0.5, 0), Vector3(0.5, 0.5, 1)), "西向顶层西半")
	var flipped := _Shapes.boxes_for(_st(_stairs_def, {&"half": "top"}))
	assert_eq(flipped.size(), 2, "half=top 仍 2 盒")
	assert_eq(flipped[0], AABB(Vector3(0, 0.5, 0), Vector3(1, 0.5, 1)), "镜像后顶板")
	assert_eq(flipped[1], AABB(Vector3(0, 0, 0), Vector3(1, 0.5, 0.5)), "镜像后底半")
	assert_false(_intersects(flipped[0], flipped[1]), "镜像两盒不重叠")
	var flipped_east := _Shapes.boxes_for(_st(_stairs_def, {&"facing": "east", &"half": "top"}))
	assert_eq(flipped_east[1], AABB(Vector3(0.5, 0, 0), Vector3(0.5, 0.5, 1)), "顶东镜像旋转复合")

func test_shapes_door_open_toggle() -> void:
	var closed := _Shapes.boxes_for(_st(_door_def, {&"open": false}))
	assert_eq(closed[0], AABB(Vector3(0, 0, 0.8125), Vector3(1, 1, 0.1875)), "关门靠 +Z 侧")
	var open := _Shapes.boxes_for(_st(_door_def, {&"open": true}))
	assert_eq(open[0], AABB(Vector3(0, 0, 0), Vector3(0.1875, 1, 1)), "开门切到 −X 侧")
	var default_state := _Shapes.boxes_for(_st(_door_def))
	assert_eq(default_state[0], closed[0], "缺省 open=false 回 closed 键")

func test_shapes_zero_pack_and_full() -> void:
	var saved := _shapes
	_shapes = {}
	assert_eq(_Shapes.boxes_for(_st(_slab_def)).size(), 0, "零包非满块 → 空表")
	assert_eq(_Shapes.boxes_for(_st(_stone_def)), [AABB(Vector3(0, 0, 0), Vector3(1, 1, 1))], "零包满块仍整盒")
	assert_true(_Shapes.is_full_cube(_st(_stone_def)), "满块判满")
	_shapes = saved

func test_ray_hit_local() -> void:
	var boxes := _Shapes.boxes_for(_st(_slab_def))
	var miss: Dictionary = _Shapes.ray_hit(Vector3(0.5, 0.75, 0.5), Vector3(1, 0, 0), 4.0, boxes)
	assert_false(miss["hit"], "上半空隙未命中")
	var hit: Dictionary = _Shapes.ray_hit(Vector3(-0.5, 0.25, 0.5), Vector3(1, 0, 0), 4.0, boxes)
	assert_true(hit["hit"], "下半命中")
	assert_almost_eq(float(hit["t"]), 0.5, 0.0001, "命中 t")
	assert_eq(hit["normal"], Vector3(-1, 0, 0), "命中法线")
	var down: Dictionary = _Shapes.ray_hit(Vector3(0.5, 2.5, 0.5), Vector3(0, -1, 0), 4.0, boxes)
	assert_true(down["hit"], "顶面命中")
	assert_almost_eq(float(down["t"]), 2.0, 0.0001, "顶面 t")
	assert_eq(down["normal"], Vector3(0, 1, 0), "顶面法线")
	var beyond: Dictionary = _Shapes.ray_hit(Vector3(0.5, 0.25, 2.5), Vector3(0, 0, -1), 1.2, boxes)
	assert_false(beyond["hit"], "max_t 截断")

func _section_with(cells: Dictionary) -> RefCounted:
	var col := _Column.new(_C.x, _C.y)
	var sec = col.ensure_section(_SY)
	for i: int in cells:
		sec.ids[i] = sec.index_of(cells[i])
	return sec

func _empty_borders() -> Array:
	var out := []
	for f in range(6):
		var b := PackedByteArray()
		b.resize(256)
		out.append(b)
	return out

func _check_contract(surf: Array, label: String) -> void:
	var verts: PackedVector3Array = surf[Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = surf[Mesh.ARRAY_NORMAL]
	var cols: PackedColorArray = surf[Mesh.ARRAY_COLOR]
	var uvs: PackedVector2Array = surf[Mesh.ARRAY_TEX_UV]
	var idx: PackedInt32Array = surf[Mesh.ARRAY_INDEX]
	assert_eq(idx.size() / 3, verts.size() / 2, "%s 索引与四边形数一致" % label)
	for i in range(verts.size()):
		var c := cols[i]
		assert_true(c.r >= 0.0 and c.r <= 1.0, "%s COLOR.r ∈ [0,1]" % label)
		assert_true(c.g >= 0.0 and c.g <= 1.0, "%s COLOR.g ∈ [0,1]" % label)
		assert_true(c.b >= 0.3999 and c.b <= 1.00001, "%s COLOR.b ∈ [0.4,1]" % label)
		assert_true(c.a >= 0.0 and c.a <= 1.0, "%s COLOR.a ∈ [0,1]" % label)
		assert_true(uvs[i].x >= 0.0 and uvs[i].x <= 1.0 and uvs[i].y >= 0.0 and uvs[i].y <= 1.0,
			"%s UV ∈ [0,1]" % label)
	for t in range(idx.size() / 3):
		var a := verts[idx[t * 3]]
		var b := verts[idx[t * 3 + 1]]
		var c2 := verts[idx[t * 3 + 2]]
		var n := norms[idx[t * 3]]
		assert_true((b - a).cross(c2 - a).dot(n) < 0.0, "%s 绕序 cross·n < 0" % label)

func test_custom_boxes_mesh() -> void:
	var sec := _section_with({_idx(2, 0, 3): _st(_slab_def), _idx(5, 0, 6): _st(_stairs_def, {&"facing": "east"})})
	var res: Dictionary = _Custom.build_custom(sec, _empty_borders(), _empty_borders(), {}, 16)
	var verts: PackedVector3Array = res["solid"][Mesh.ARRAY_VERTEX]
	assert_gt(verts.size(), 0, "custom 半砖 + 楼梯产非空顶点")
	_check_contract(res["solid"], "custom solid")
	assert_eq((res["translucent"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 0, "不在 translucent_alpha → 全落 solid")
	for v: Vector3 in verts:
		var in_slab := v.x >= 1.9999 and v.x <= 3.0001 and v.y >= -0.0001 and v.y <= 0.5001 \
			and v.z >= 2.9999 and v.z <= 4.0001
		var in_stairs := v.x >= 4.9999 and v.x <= 6.0001 and v.y >= -0.0001 and v.y <= 1.0001 \
			and v.z >= 5.9999 and v.z <= 7.0001
		assert_true(in_slab or in_stairs, "顶点落在所在格子内 %s" % str(v))
	var top_count := 0
	for v2: Vector3 in verts:
		if v2.x >= 5.4999 and v2.x <= 6.0001 and v2.y >= 0.4999 and v2.z >= 5.9999 and v2.z <= 7.0001:
			top_count += 1
	assert_gt(top_count, 0, "东向楼梯顶步落在 x [5.5..6]")

func _face_uvs(surf: Array, nrm: Vector3) -> PackedStringArray:
	var out := PackedStringArray()
	var verts: PackedVector3Array = surf[Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = surf[Mesh.ARRAY_NORMAL]
	var uvs: PackedVector2Array = surf[Mesh.ARRAY_TEX_UV]
	for i in range(verts.size()):
		if norms[i] == nrm:
			var p := verts[i] * 8.0
			out.append("%d,%d,%d %s" % [roundi(p.x), roundi(p.y), roundi(p.z), uvs[i]])
	out.sort()
	return out

func _cube_at(cells: PackedInt32Array, at: int) -> Dictionary:
	var vox := PackedByteArray()
	vox.resize(16 * 16 * 16)
	vox[at] = 1
	var dark := PackedByteArray()
	dark.resize(16 * 16 * 16)
	return _CubeMesher.build(vox, PackedByteArray([0, 1]), PackedByteArray([0, 1]), PackedByteArray([0, 0]),
		[cells, cells], dark, dark, _empty_borders(), _empty_borders(), _empty_borders())

func test_custom_box_uv_matches_cube() -> void:
	var at := _idx(2, 0, 3)
	var sec := _section_with({at: _st(_slab_def, {&"type": "double"})})
	var res: Dictionary = _Custom.build_custom(sec, _empty_borders(), _empty_borders(), {}, 16)
	var cube: Dictionary = _cube_at(_CubeMesher.face_cells(_slab_def.id, false, {}, 16), at)
	assert_eq((res["solid"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 24, "整盒六面 24 顶点")
	assert_eq((cube["solid"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 24, "立方体六面 24 顶点")
	var norms := [Vector3(1, 0, 0), Vector3(-1, 0, 0), Vector3(0, 1, 0), Vector3(0, -1, 0), Vector3(0, 0, 1),
		Vector3(0, 0, -1)]
	for f in range(6):
		assert_eq(_face_uvs(res["solid"], norms[f]).size(), 4, "第 %d 面四角" % f)
		assert_eq(_face_uvs(res["solid"], norms[f]), _face_uvs(cube["solid"], norms[f]),
			"第 %d 面各角 UV 与立方体一致" % f)
	var dsec := _section_with({at: _st(_door_def)})
	var door: Dictionary = _Custom.build_custom(dsec, _empty_borders(), _empty_borders(), {}, 16)
	var dcell := _CubeMesher.face_cells(_door_def.id, false, {}, 16)[1]
	var dv: PackedVector3Array = door["solid"][Mesh.ARRAY_VERTEX]
	var dn: PackedVector3Array = door["solid"][Mesh.ARRAY_NORMAL]
	var du: PackedVector2Array = door["solid"][Mesh.ARRAY_TEX_UV]
	var seen := 0
	for i in range(dv.size()):
		if dn[i] != Vector3(-1, 0, 0):
			continue
		seen += 1
		var u_px: float = du[i].x * 256.0 - float((dcell % 16) * 16)
		assert_true(u_px > 12.6 and u_px < 15.6, "门 -X 面取样落在盒体所在 z 区段，实际 %f" % u_px)
	assert_eq(seen, 4, "门 -X 面四角")

func test_custom_scene_variants() -> void:
	var ps := PackedScene.new()
	var root := Node3D.new()
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(0.5, 0.5, 0.5)
	mi.mesh = bm
	mi.position = Vector3(0.25, 0.25, 0.25)
	root.add_child(mi)
	mi.owner = root
	assert_eq(ps.pack(root), OK, "夹具场景打包")
	root.free()
	_stairs_def.visual = ps
	_stairs_def.variants = [
		{"props": {&"facing": "east"}, "scene": ps, "rot_y": PI * 0.5},
		{"props": {&"facing": "north"}, "scene": ps},
	]
	var sec := _section_with({_idx(2, 0, 3): _st(_stairs_def, {&"facing": "east"})})
	var res: Dictionary = _Custom.build_custom(sec, _empty_borders(), _empty_borders(), {}, 16)
	var verts: PackedVector3Array = res["solid"][Mesh.ARRAY_VERTEX]
	assert_gt(verts.size(), 0, "变体命中 → 场景顶点烘焙")
	_check_contract(res["solid"], "scene solid")
	var corner := Vector3(2, 0, 3)
	var found := false
	for v: Vector3 in verts:
		if v.distance_to(corner) < 0.001:
			found = true
	assert_true(found, "rot_y 90° 后夹具角点变换到格原点")
	var sec2 := _section_with({_idx(2, 0, 3): _st(_stairs_def, {&"facing": "north"})})
	var res2: Dictionary = _Custom.build_custom(sec2, _empty_borders(), _empty_borders(), {}, 16)
	var verts2: PackedVector3Array = res2["solid"][Mesh.ARRAY_VERTEX]
	var shifted := false
	for v2: Vector3 in verts2:
		if v2.distance_to(Vector3(2.5, 0.5, 3.5)) < 0.001:
			shifted = true
	assert_true(shifted, "无 rot_y 时节点平移原样保留")
	assert_eq(verts.size(), verts2.size(), "两种朝向顶点数一致")

func test_split_translucent_passthrough() -> void:
	var sec := _section_with({_idx(1, 0, 1): _st(_stone_def)})
	var decor := _Custom.empty_surface()
	var solid := _Custom.empty_surface()
	_alpha = {}
	var out := _Custom.split_translucent(sec, decor, solid)
	assert_true(is_same(out["decor"], decor), "零包 decor 原对象返回")
	assert_true(is_same(out["solid"], solid), "零包 solid 原对象返回")
	assert_eq((out["translucent"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 0, "零包无半透明表面")
	_alpha = {&"test:water": 0.72}
	var out2 := _Custom.split_translucent(sec, decor, solid)
	assert_true(is_same(out2["decor"], decor), "调色板无半透明 id → 原对象返回")

func _pipeline(cells: Dictionary) -> RefCounted:
	var col := _Column.new(_C.x, _C.y)
	var sec = col.ensure_section(_SY)
	for i: int in cells:
		sec.ids[i] = sec.index_of(cells[i])
	col.state = _Column._GENERATED
	Mc.world._put_column(_C, col)
	for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		var nb := _Column.new(_C.x + d.x, _C.y + d.y)
		nb.state = _Column._GENERATED
		Mc.world._put_column(_C + d, nb)
	col.state = _Column._LIT
	_streamer = _Streamer.new()
	_streamer.attach(Mc.world, null)
	_view = _ChunkView.new()
	_view.setup(_C.x, _C.y, 2)
	add_child(_view)
	_streamer._views[_C] = _view
	_streamer._mesh_job(_C.x, _C.y, _SY)
	return sec

func _find_main(view: Node3D) -> MeshInstance3D:
	for ch in view.get_children():
		if ch is MeshInstance3D:
			return ch
	return null

func _find_trans(view: Node3D) -> MeshInstance3D:
	for ch in view.get_children():
		if ch is MeshInstance3D:
			for sub in (ch as MeshInstance3D).get_children():
				if sub is MeshInstance3D:
					return sub
	return null

func test_translucent_channel_view() -> void:
	_pipeline({_idx(2, 0, 3): _st(_water_def)})
	var tmi := _find_trans(_view)
	assert_not_null(tmi, "含水区段产出独立半透明 MeshInstance3D")
	var tverts: PackedVector3Array = tmi.mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
	assert_gt(tverts.size(), 0, "半透明表面非空")
	var mat: Material = tmi.mesh.surface_get_material(0)
	assert_true(mat is ShaderMaterial, "半透明表面挂 ShaderMaterial")
	assert_eq((mat as ShaderMaterial).shader, _TransShader, "使用 chunk_translucent.gdshader")
	assert_false(_TransShader.code.contains("ALPHA_SCISSOR_THRESHOLD"), "无 alpha-scissor")
	var uv2: PackedVector2Array = tmi.mesh.surface_get_arrays(0)[Mesh.ARRAY_TEX_UV2]
	assert_eq(uv2.size(), tverts.size(), "UV2 与顶点等长")
	for i in range(uv2.size()):
		assert_almost_eq(uv2[i].x, 0.72, 0.0001, "顶点携带水 alpha 0.72")
	var mi := _find_main(_view)
	assert_not_null(mi, "主节点存在")
	assert_eq(_view.section_vertex_count(_SY), 0, "水全部迁出 solid/decor 主网格")
	var has_body := false
	for ch in mi.get_children():
		if ch is StaticBody3D:
			has_body = true
	assert_false(has_body, "纯水区段无碰撞体")

func test_translucent_zero_pack_absent() -> void:
	_alpha = {}
	_pipeline({_idx(2, 0, 3): _st(_water_def)})
	assert_null(_find_trans(_view), "零包无半透明表面")
	assert_eq(_view.section_vertex_count(_SY), 24, "水回到 decor 既有口径（6 面 24 顶点）")

func test_sub_box_collision() -> void:
	_pipeline({_idx(2, 0, 3): _st(_slab_def), _idx(6, 0, 7): _st(_fence_def)})
	var mi := _find_main(_view)
	assert_not_null(mi, "custom 几何主节点存在")
	assert_gt(_view.section_vertex_count(_SY), 0, "custom 几何入 solid 表面")
	var body: StaticBody3D = null
	for ch in mi.get_children():
		if ch is StaticBody3D:
			body = ch
	assert_not_null(body, "StaticBody3D 存在（nv_solid == 0 依赖 sub_boxes 仍建）")
	var sizes: Array = []
	var non_box := 0
	for oid in body.get_shape_owners():
		for j in range(body.shape_owner_get_shape_count(oid)):
			var s: Shape3D = body.shape_owner_get_shape(oid, j)
			if s is BoxShape3D:
				sizes.append((s as BoxShape3D).size)
			else:
				non_box += 1
	assert_eq(non_box, 0, "无三角网格回落")
	assert_eq(sizes.size(), 2, "半砖 + 栅栏各一精确盒")
	var has_slab := false
	var has_fence := false
	for sz: Vector3 in sizes:
		if absf(sz.x - 1.0) < 0.001 and absf(sz.y - 0.5) < 0.001 and absf(sz.z - 1.0) < 0.001:
			has_slab = true
		if absf(sz.x - 0.25) < 0.001 and absf(sz.y - 1.0) < 0.001 and absf(sz.z - 0.25) < 0.001:
			has_fence = true
	assert_true(has_slab, "高度 0.5 的半砖盒")
	assert_true(has_fence, "窄柱栅栏盒")

func test_sub_boxes_without_solid_surface() -> void:
	_alpha = {&"test:slab": 0.5}
	_pipeline({_idx(2, 0, 3): _st(_slab_def)})
	var mi := _find_main(_view)
	assert_not_null(mi, "主节点存在")
	assert_eq(_view.section_vertex_count(_SY), 0, "半砖几何全在 translucent（nv_solid == 0）")
	var tmi := _find_trans(_view)
	assert_not_null(tmi, "半透明表面存在")
	var body: StaticBody3D = null
	for ch in mi.get_children():
		if ch is StaticBody3D:
			body = ch
	assert_not_null(body, "nv_solid == 0 且 sub_boxes > 0 仍建碰撞体")
	var n := 0
	for oid in body.get_shape_owners():
		n += body.shape_owner_get_shape_count(oid)
	assert_eq(n, 1, "恰一个半砖精确盒")

func _dda_cb(cells: Dictionary) -> Callable:
	return func(p: Vector3i) -> McBlockState:
		if cells.has(p):
			return cells[p]
		return McBlockState.new()

func test_dda_sub_box_penetration() -> void:
	var cells := {Vector3i(2, 0, 0): _st(_slab_def), Vector3i(4, 0, 0): _st(_stone_def)}
	var cb := _dda_cb(cells)
	var high := _Dda.traverse(cb, Vector3(0.5, 0.75, 0.5), Vector3(1, 0, 0), 8.0, false)
	assert_eq(high.hit_kind, &"block", "y=0.75 射线穿透半砖命中后方满块")
	assert_eq(high.block_pos, Vector3i(4, 0, 0), "命中格 = 后方满块")
	assert_eq(high.normal, Vector3(-1, 0, 0), "满块法线")
	assert_almost_eq(high.position.x, 4.0, 0.0001, "命中面 x = 4")
	var low := _Dda.traverse(cb, Vector3(0.5, 0.25, 0.5), Vector3(1, 0, 0), 8.0, false)
	assert_eq(low.hit_kind, &"block", "y=0.25 射线精确命中半砖")
	assert_eq(low.block_pos, Vector3i(2, 0, 0), "命中格 = 半砖")
	assert_eq(low.normal, Vector3(-1, 0, 0), "半砖法线")
	assert_almost_eq(low.position.x, 2.0, 0.0001, "命中面 x = 2")
	assert_almost_eq(low.position.y, 0.25, 0.0001, "命中 y 保持")

func test_dda_stairs_gap() -> void:
	var cells := {Vector3i(2, 0, 0): _st(_stairs_def), Vector3i(4, 0, 0): _st(_stone_def)}
	var cb := _dda_cb(cells)
	var gap := _Dda.traverse(cb, Vector3(0.5, 0.75, 0.75), Vector3(1, 0, 0), 8.0, false)
	assert_eq(gap.hit_kind, &"block", "楼梯缺口穿透")
	assert_eq(gap.block_pos, Vector3i(4, 0, 0), "缺口后方满块")
	var step := _Dda.traverse(cb, Vector3(0.5, 0.75, 0.25), Vector3(1, 0, 0), 8.0, false)
	assert_eq(step.block_pos, Vector3i(2, 0, 0), "顶层北半精确命中")
	assert_almost_eq(step.position.x, 2.0, 0.0001, "命中面 x = 2")
	assert_eq(step.normal, Vector3(-1, 0, 0), "顶层法线")

func test_dda_start_inside_nonfull() -> void:
	var cells := {Vector3i(2, 0, 0): _st(_slab_def), Vector3i(5, 0, 0): _st(_stone_def)}
	var cb := _dda_cb(cells)
	var res := _Dda.traverse(cb, Vector3(2.5, 0.25, 0.5), Vector3(1, 0, 0), 8.0, false)
	assert_eq(res.hit_kind, &"block", "起点在半砖内即命中")
	assert_eq(res.block_pos, Vector3i(2, 0, 0), "命中起点格")
	assert_eq(res.normal, Vector3.ZERO, "起点在内法线零")
	assert_almost_eq(res.position.x, 2.5, 0.0001, "命中点 = 起点")

func test_dda_zero_pack_full_hit() -> void:
	_shapes = {}
	var cells := {Vector3i(2, 0, 0): _st(_slab_def), Vector3i(4, 0, 0): _st(_stone_def)}
	var cb := _dda_cb(cells)
	var res := _Dda.traverse(cb, Vector3(0.5, 0.75, 0.5), Vector3(1, 0, 0), 8.0, false)
	assert_eq(res.block_pos, Vector3i(2, 0, 0), "零包形状表 → 半砖回满块命中（既有行为）")

func test_dda_fluid_unchanged() -> void:
	var cells := {Vector3i(2, 0, 0): _st(_water_def), Vector3i(4, 0, 0): _st(_stone_def)}
	var cb := _dda_cb(cells)
	var no_fluid := _Dda.traverse(cb, Vector3(0.5, 0.5, 0.5), Vector3(1, 0, 0), 8.0, false)
	assert_eq(no_fluid.block_pos, Vector3i(4, 0, 0), "hit_fluids=false 穿水命中石")
	var with_fluid := _Dda.traverse(cb, Vector3(0.5, 0.5, 0.5), Vector3(1, 0, 0), 8.0, true)
	assert_eq(with_fluid.hit_kind, &"fluid", "hit_fluids=true 命中流体")
	assert_eq(with_fluid.block_pos, Vector3i(2, 0, 0), "流体命中格")

func test_sub_box_count_helper() -> void:
	var sec := _section_with({_idx(2, 0, 3): _st(_slab_def), _idx(6, 0, 7): _st(_fence_def)})
	var boxes: PackedFloat32Array = _Custom.sub_collision_boxes(sec)
	assert_eq(boxes.size(), 12, "两格各 6 float")
	var a := AABB(Vector3(boxes[0], boxes[1], boxes[2]), Vector3(boxes[3] - boxes[0], boxes[4] - boxes[1], boxes[5] - boxes[2]))
	assert_eq(a, AABB(Vector3(2, 0, 3), Vector3(1, 0.5, 1)), "半砖区段局部盒")
	var b := AABB(Vector3(boxes[6], boxes[7], boxes[8]), Vector3(boxes[9] - boxes[6], boxes[10] - boxes[7], boxes[11] - boxes[8]))
	assert_eq(b, AABB(Vector3(6.375, 0, 7.375), Vector3(0.25, 1, 0.25)), "栅栏区段局部盒")
	var col := _Column.new(0, 0)
	var empty_sec = col.ensure_section(0)
	assert_eq(_Custom.sub_collision_boxes(empty_sec).size(), 0, "空区段无子盒")

func _rect(cx: int, cy: int) -> Array:
	return [float(cx) / float(_GRID), float(cy) / float(_GRID),
		float(cx + 1) / float(_GRID), float(cy + 1) / float(_GRID)]

func _wire_atlas() -> Dictionary:
	var states := {}
	for p in range(16):
		states["power=%d" % p] = {"dot": _rect(p, 20), "line0": _rect(p, 21), "line1": _rect(p, 22)}
	return {"_meta": {"size": 512, "grid": _GRID}, "test:dust": {
		"top": _rect(0, 20), "side": _rect(0, 20), "bottom": _rect(0, 20), "states": states}}

func _wire_mesh(props: Dictionary) -> Dictionary:
	var sec := _section_with({_idx(2, 0, 3): _st(_wire_def, props)})
	return _Custom.build_custom(sec, _empty_borders(), _empty_borders(), _wire_atlas(), _GRID)

func _quads(surf: Array) -> int:
	return (surf[Mesh.ARRAY_VERTEX] as PackedVector3Array).size() / 4

func _axis_values(surf: Array, axis: int) -> Array:
	var out: Array = []
	for v: Vector3 in (surf[Mesh.ARRAY_VERTEX] as PackedVector3Array):
		var val := roundf(v[axis] * 1000000.0) / 1000000.0
		if not out.has(val):
			out.append(val)
	out.sort()
	return out

func _uvs_within(surf: Array, u_lo: float, u_hi: float) -> bool:
	for uv: Vector2 in (surf[Mesh.ARRAY_TEX_UV] as PackedVector2Array):
		if uv.x < u_lo - 0.0001 or uv.x > u_hi + 0.0001:
			return false
	return true

func test_wire_parts_follow_shape_and_power() -> void:
	var none := &"none"
	var cross := _wire_mesh({&"power": 15})
	var dot := _wire_mesh({&"power": 15, &"north": none, &"south": none, &"east": none, &"west": none})
	var line := _wire_mesh({&"power": 7, &"east": none, &"west": none})
	var climb := _wire_mesh({&"power": 7, &"north": &"up", &"south": none, &"east": none, &"west": none})
	for surf_v: Variant in [cross["solid"], dot["solid"], line["solid"], climb["solid"]]:
		_check_contract(surf_v, "wire")
	assert_eq(_quads(cross["solid"]), 10, "十字 = 点 + 4 条平臂，每段上下两面")
	assert_eq(_quads(dot["solid"]), 2, "点只有一段")
	assert_eq(_quads(line["solid"]), 4, "南北直线 = 2 条平臂，不画点")
	assert_eq(_quads(climb["solid"]), 4, "单一上爬连接 = 1 条平臂 + 1 条上爬臂")
	assert_eq(_axis_values(dot["solid"], 1), [0.015625] as Array, "点是离地 0.25/16 的面片")
	assert_eq(_axis_values(line["solid"], 2), [3.0, 3.5, 4.0] as Array, "南北两臂在格子中线相接")
	assert_eq(_axis_values(line["solid"], 0), [2.0, 3.0] as Array, "平臂横跨整格")
	assert_true(_axis_values(climb["solid"], 1).has(1.0), "上爬臂一直画到格子顶")
	assert_true(_axis_values(climb["solid"], 2).has(3.015625), "上爬臂贴在北侧面内侧 0.25/16 处")
	var has_side_normal := false
	for n: Vector3 in (climb["solid"][Mesh.ARRAY_NORMAL] as PackedVector3Array):
		has_side_normal = has_side_normal or absf(n.z) > 0.5
	assert_true(has_side_normal, "上爬臂的面朝南北两侧")
	assert_true(_uvs_within(cross["solid"], 15.0 / _GRID, 16.0 / _GRID), "功率 15 取第 15 档贴图")
	assert_true(_uvs_within(line["solid"], 7.0 / _GRID, 8.0 / _GRID), "功率 7 取第 7 档贴图")
	var ew := _wire_mesh({&"power": 15, &"north": none, &"south": none})
	assert_eq(_quads(ew["solid"]), 4, "东西直线 = 2 条平臂")
	var ew_verts: PackedVector3Array = ew["solid"][Mesh.ARRAY_VERTEX]
	var ew_uvs: PackedVector2Array = ew["solid"][Mesh.ARRAY_TEX_UV]
	var west_rows: Array = []
	var east_rows: Array = []
	var mid_rows: Array = []
	for i in range(ew_verts.size()):
		var row := ew_uvs[i].y * 512.0 - 352.0
		if ew_verts[i].x < 2.25:
			assert_true(row == 0.5 or row == 7.5, "西臂只取贴图的上半段（行 %s）" % row)
			if not west_rows.has(row):
				west_rows.append(row)
		elif ew_verts[i].x > 2.75:
			assert_true(row == 8.5 or row == 15.5, "东臂只取贴图的下半段（行 %s）" % row)
			if not east_rows.has(row):
				east_rows.append(row)
		else:
			assert_true(row == 7.5 or row == 8.5, "两条臂在格子中线相接：西臂到此是贴图上半段的末行，东臂从此是下半段的首行（行 %s）" % row)
			if not mid_rows.has(row):
				mid_rows.append(row)
	mid_rows.sort()
	assert_eq(west_rows, [0.5] as Array, "西臂从贴图首行起笔")
	assert_eq(east_rows, [15.5] as Array, "东臂到贴图末行收笔")
	assert_eq(mid_rows, [7.5, 8.5] as Array,
		"两条臂在格子中线相接：西臂到此是上半段末行、东臂从此是下半段首行，每条臂只取半张线贴图")
	var boxes := _Shapes.boxes_for(_st(_wire_def, {}))
	assert_eq(boxes.size(), 1, "碰撞盒仍是一个薄板")
	if boxes.size() == 1:
		assert_almost_eq(boxes[0].size.y, 0.0625, 0.0001, "薄板厚 1/16")
		assert_almost_eq(boxes[0].size.x, 1.0, 0.0001, "薄板盖满整格")
		assert_almost_eq(boxes[0].size.z, 1.0, 0.0001, "薄板盖满整格")

func test_shape_parts_condition_grammar() -> void:
	var corner := _st(_wire_def, {&"north": "side", &"east": "up", &"south": "none", &"west": "none"})
	assert_true(_Shapes.cond_match({"north": "side"}, corner), "单属性等于")
	assert_true(_Shapes.cond_match({"north": ["side", "up"], "east": "up"}, corner), "多属性取值表")
	assert_false(_Shapes.cond_match({"north": ["none", "up"]}, corner), "取值不在表里不成立")
	assert_true(_Shapes.cond_match({"any": [{"north": "none"}, {"east": "up"}]}, corner), "any：任一成立")
	assert_false(_Shapes.cond_match({"all": [{"east": "up"}, {"north": "none"}]}, corner), "all：须全部成立")
	assert_true(_Shapes.cond_match({"not": {"north": "none"}}, corner), "not：取反")
	assert_false(_Shapes.cond_match({"south": "side"}, corner), "不成立")
	var ids: Array = []
	for part: Dictionary in _Shapes.parts_for(corner):
		ids.append(part["id"])
	assert_eq(ids, ["dot", "north", "east", "east_up"] as Array, "拐角：点 + 北臂 + 东臂 + 东面上爬臂")
	var lone := _st(_wire_def, {&"north": "side", &"south": "none", &"east": "none", &"west": "none"})
	ids.clear()
	for part: Dictionary in _Shapes.parts_for(lone):
		ids.append(part["id"])
	assert_eq(ids, ["north"] as Array, "单臂：只有那条平臂，不画点")
	assert_true(_Shapes.parts_for(_st(_stone_def)).is_empty(), "没有分段定义的方块返回空表")

func _rail_atlas() -> Dictionary:
	var states := {}
	for name: String in ["north_south", "east_west"]:
		states["shape=%s" % name] = {"top": _rect(0, 30)}
	for name: String in ["south_east", "south_west", "north_west", "north_east"]:
		states["shape=%s" % name] = {"top": _rect(1, 30)}
	for name: String in ["ascending_east", "ascending_west", "ascending_north", "ascending_south"]:
		states["shape=%s" % name] = {"top": _rect(2, 30)}
	return {"_meta": {"size": 512, "grid": _GRID}, "test:rail": {"top": _rect(3, 30), "states": states}}

func _rail_mesh(shape: String) -> Dictionary:
	_shapes["rail"] = _RAIL_SHAPE
	var sec := _section_with({_idx(2, 0, 3): _st(_rail_def, {&"shape": shape})})
	return _Custom.build_custom(sec, _empty_borders(), _empty_borders(), _rail_atlas(), _GRID)

func _y_at(surf: Array, axis: int, value: float) -> Array:
	var out: Array = []
	var verts: PackedVector3Array = surf[Mesh.ARRAY_VERTEX]
	for i in range(verts.size()):
		if is_equal_approx(verts[i][axis], value) and not out.has(verts[i].y):
			out.append(verts[i].y)
	out.sort()
	return out

func test_rail_parts_follow_shape_flat_corner_and_slope() -> void:
	for shape: String in ["north_south", "east_west", "south_east", "north_west", "ascending_east",
			"ascending_west", "ascending_north", "ascending_south"]:
		var mesh := _rail_mesh(shape)
		_check_contract(mesh["solid"], "rail %s" % shape)
		assert_eq(_quads(mesh["solid"]), 2, "%s 只出上下两面" % shape)
	var flat: Array = _rail_mesh("east_west")["solid"]
	assert_eq(_axis_values(flat, 1), [0.0625] as Array, "平轨贴在离地 1/16")
	assert_true(_uvs_within(flat, 0.0 / _GRID, 1.0 / _GRID), "平轨取平轨贴图槽")
	assert_true(_uvs_within(_rail_mesh("south_east")["solid"], 1.0 / _GRID, 2.0 / _GRID), "弯道取 rail_corner 槽")
	assert_true(_uvs_within(_rail_mesh("north_west")["solid"], 1.0 / _GRID, 2.0 / _GRID), "四种弯道同一槽（靠贴图旋转）")
	var east: Array = _rail_mesh("ascending_east")["solid"]
	assert_eq(_y_at(east, 0, 2.0), [0.0625] as Array, "ascending_east 西端低")
	assert_eq(_y_at(east, 0, 3.0), [1.0625] as Array, "ascending_east 东端高出一格")
	assert_true(_uvs_within(east, 2.0 / _GRID, 3.0 / _GRID), "斜坡取斜坡贴图槽")
	var west: Array = _rail_mesh("ascending_west")["solid"]
	assert_eq(_y_at(west, 0, 2.0), [1.0625] as Array, "ascending_west 西端高")
	assert_eq(_y_at(west, 0, 3.0), [0.0625] as Array, "ascending_west 东端低")
	var south: Array = _rail_mesh("ascending_south")["solid"]
	assert_eq(_y_at(south, 2, 3.0), [0.0625] as Array, "ascending_south 北端低")
	assert_eq(_y_at(south, 2, 4.0), [1.0625] as Array, "ascending_south 南端高")
	var north: Array = _rail_mesh("ascending_north")["solid"]
	assert_eq(_y_at(north, 2, 3.0), [1.0625] as Array, "ascending_north 北端高")
	assert_eq(_y_at(north, 2, 4.0), [0.0625] as Array, "ascending_north 南端低")
	var boxes := _Shapes.boxes_for(_st(_rail_def, {&"shape": "ascending_east"}))
	assert_eq(boxes.size(), 1, "斜坡的碰撞盒仍是一个薄板")
	if boxes.size() == 1:
		assert_almost_eq(boxes[0].size.y, 0.0625, 0.0001, "薄板厚 1/16")
	var ids: Array = []
	for part: Dictionary in _Shapes.parts_for(_st(_rail_def, {&"shape": "ascending_north"})):
		ids.append(part["id"])
	assert_eq(ids, ["ascending_north"] as Array, "每个形状只出一段")
	ids.clear()
	for part: Dictionary in _Shapes.parts_for(_st(_rail_def, {&"shape": "south_east"})):
		ids.append(part["id"])
	assert_eq(ids, ["flat"] as Array, "四种弯道共用平段")
