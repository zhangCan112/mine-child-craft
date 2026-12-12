extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Shapes := preload("res://mc_engine/internal/block_shapes.gd")
const _Custom := preload("res://mc_engine/internal/custom_mesher.gd")
const _Dda := preload("res://mc_engine/internal/volume_dda.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Streamer := preload("res://mc_engine/internal/streamer.gd")
const _ChunkView := preload("res://mc_engine/internal/chunk_view.gd")
const _TransShader := preload("res://mc_engine/internal/chunk_translucent.gdshader")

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
}
const _DEFAULT_ALPHA: Dictionary = {&"test:water": 0.72}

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
		assert_true(c.b >= -0.20001 and c.b <= 1.00001, "%s COLOR.b ∈ [-0.2,1]" % label)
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
