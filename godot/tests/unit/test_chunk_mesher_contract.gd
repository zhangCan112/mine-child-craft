extends GutTest

const Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")
const RefMesher := preload("res://tests/unit/helpers/reference_mesher.gd")

const AIR := 0
const STONE := 1
const GRASS := 2
const WATER := 3
const LEAF := 4
const SZ := 16
const CELLS := SZ * SZ * SZ

func _idx(x: int, y: int, z: int) -> int:
	return x + SZ * (z + SZ * y)

func _fixture_vox() -> PackedByteArray:
	var v := PackedByteArray()
	v.resize(CELLS)
	for y in range(SZ):
		for z in range(SZ):
			for x in range(SZ):
				var b := AIR
				if y < 4:
					b = STONE
				elif y == 4:
					b = GRASS
				if (x * 7 + z * 13 + y * 5) % 11 == 0:
					b = AIR
				if y <= 3 and x >= 3 and x <= 5 and z >= 3 and z <= 5 and b == AIR:
					b = WATER
				if x == 0 or x == SZ - 1 or z == 0 or z == SZ - 1:
					if y < 4:
						b = STONE
				v[_idx(x, y, z)] = b
	return v

func _fixture_light() -> Array:
	var sky := PackedByteArray()
	var block := PackedByteArray()
	sky.resize(CELLS)
	block.resize(CELLS)
	for y in range(SZ):
		for z in range(SZ):
			for x in range(SZ):
				sky[_idx(x, y, z)] = 15 if y >= 5 else 3
	block[_idx(8, 6, 8)] = 12
	return [sky, block]

func _palette(all_solid: bool) -> Dictionary:
	var pal_opaque := PackedByteArray([0, 1, 1, 0 if not all_solid else 1])
	var pal_solid := PackedByteArray([0, 1, 1, 0 if not all_solid else 1])
	var pal_tint := PackedByteArray([0, 0, 1, 0])
	var pal_cell := Array()
	for id in range(4):
		pal_cell.append(PackedInt32Array([id * 7, id * 7 + 1, id * 7 + 2, id * 7 + 3, id * 7 + 4, id * 7 + 5]))
	return {"opaque": pal_opaque, "solid": pal_solid, "tint": pal_tint, "cell": pal_cell}

func _border(val: int) -> Array:
	var border := Array()
	for f in range(6):
		var b := PackedByteArray()
		b.resize(256)
		b.fill(val)
		border.append(b)
	return border

func _light_borders(val: int) -> Array:
	return [_border(val), _border(val)]

func _build(vox: PackedByteArray, pal: Dictionary, border: Array) -> Dictionary:
	var light := _fixture_light()
	return Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"], light[0], light[1], border, _light_borders(0)[0], _light_borders(0)[1])

func _sha(text: String) -> String:
	var hc := HashingContext.new()
	hc.start(HashingContext.HASH_SHA256)
	hc.update(text.to_utf8_buffer())
	return hc.finish().hex_encode()

func _vertex_sha(arr: Array) -> String:
	var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = arr[Mesh.ARRAY_NORMAL]
	var colors: PackedColorArray = arr[Mesh.ARRAY_COLOR]
	var items := PackedStringArray()
	for i in range(verts.size()):
		items.append("%s|%s|%s" % [verts[i], norms[i], colors[i]])
	items.sort()
	return _sha("\n".join(items))

func _tri_ok(arr: Array) -> bool:
	var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = arr[Mesh.ARRAY_NORMAL]
	var idx: PackedInt32Array = arr[Mesh.ARRAY_INDEX]
	for t in range(idx.size() / 3):
		var a := verts[idx[t * 3]]
		var b := verts[idx[t * 3 + 1]]
		var c := verts[idx[t * 3 + 2]]
		var n := norms[idx[t * 3]]
		if (b - a).cross(c - a).dot(n) >= 0.0:
			return false
	return true

func test_winding() -> void:
	var r := _build(_fixture_vox(), _palette(false), _border(1))
	assert_true(_tri_ok(r["solid"]), "solid 绕序 cross·n < 0")
	assert_true(_tri_ok(r["decor"]), "decor 绕序 cross·n < 0")

func test_reference_equality() -> void:
	var vox := _fixture_vox()
	var light := _fixture_light()
	var pal := _palette(true)
	pal["tint"] = PackedByteArray([0, 0, 0, 0])
	var eng := Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"], light[0], light[1], _border(1), _light_borders(0)[0], _light_borders(0)[1])
	var ref := RefMesher.build_arrays(vox, light[0], light[1])
	assert_eq(_vertex_sha(eng["solid"]), _vertex_sha(ref), "顶点集合（位置|法线|颜色）SHA 相等")
	var ei: PackedInt32Array = eng["solid"][Mesh.ARRAY_INDEX]
	var ri: PackedInt32Array = ref[Mesh.ARRAY_INDEX]
	var ecs := ei.duplicate()
	ecs.sort()
	var rcs := ri.duplicate()
	rcs.sort()
	assert_eq(ecs, rcs, "索引多重集相等")

func test_color_ranges() -> void:
	var r := _build(_fixture_vox(), _palette(false), _border(1))
	for surf_name in ["solid", "decor"]:
		var colors: PackedColorArray = r[surf_name][Mesh.ARRAY_COLOR]
		for i in range(colors.size()):
			var c := colors[i]
			assert_true(c.r >= 0.0 and c.r <= 1.0, "COLOR.r ∈ [0,1]")
			assert_true(c.g >= 0.0 and c.g <= 1.0, "COLOR.g ∈ [0,1]")
			assert_true(c.b >= 0.3999 and c.b <= 1.00001, "COLOR.b(AO) ∈ [0.4,1]")
			assert_true(c.a >= 0.0 and c.a <= 1.0, "COLOR.a(tint) ∈ [0,1]")

func test_uv_cells() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(1, 1, 1)] = STONE
	var pal := _palette(false)
	pal["opaque"] = PackedByteArray([0, 1])
	pal["solid"] = PackedByteArray([0, 1])
	pal["tint"] = PackedByteArray([0, 0])
	pal["cell"] = [PackedInt32Array([0, 0, 0, 0, 0, 0]), PackedInt32Array([10, 11, 12, 13, 14, 15])]
	var light := _fixture_light()
	var r := Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"], light[0], light[1], _border(0), _light_borders(0)[0], _light_borders(0)[1])
	var face_cells := [10, 11, 12, 13, 14, 15]
	var face_norms := [Vector3(1, 0, 0), Vector3(-1, 0, 0), Vector3(0, 1, 0), Vector3(0, -1, 0), Vector3(0, 0, 1), Vector3(0, 0, -1)]
	var verts: PackedVector3Array = r["solid"][Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = r["solid"][Mesh.ARRAY_NORMAL]
	var uvs: PackedVector2Array = r["solid"][Mesh.ARRAY_TEX_UV]
	assert_eq(r["faces"], 6, "单块六面全发")
	for i in range(verts.size()):
		var uv := uvs[i]
		assert_true(uv.x >= 0.0 and uv.x <= 1.0 and uv.y >= 0.0 and uv.y <= 1.0, "UV ∈ [0,1]")
		for f in range(6):
			if norms[i] != face_norms[f]:
				continue
			var cell: int = face_cells[f]
			var u0 := (float(cell % 16) * 16.0 + 0.5) / 256.0
			var u1 := (float(cell % 16) * 16.0 + 15.5) / 256.0
			var v0 := (float(cell / 16) * 16.0 + 0.5) / 256.0
			var v1 := (float(cell / 16) * 16.0 + 15.5) / 256.0
			assert_true(uv.x >= u0 and uv.x <= u1 and uv.y >= v0 and uv.y <= v1,
				"UV 落在格 %d 且 ½ 内缩" % cell)

func test_determinism() -> void:
	var vox := _fixture_vox()
	var pal := _palette(false)
	var a := _build(vox, pal, _border(1))
	var b := _build(vox, pal, _border(1))
	for surf_name in ["solid", "decor"]:
		for slot in [Mesh.ARRAY_VERTEX, Mesh.ARRAY_NORMAL, Mesh.ARRAY_COLOR, Mesh.ARRAY_TEX_UV, Mesh.ARRAY_INDEX]:
			var pa: PackedByteArray = a[surf_name][slot].to_byte_array()
			var pb: PackedByteArray = b[surf_name][slot].to_byte_array()
			assert_eq(pa.size(), pb.size(), "两次 build %s/%d 大小相同" % [surf_name, slot])
			if pa.size() > 0:
				assert_eq(pa.hex_encode(), pb.hex_encode(),
					"两次 build %s/%d 逐字节相同" % [surf_name, slot])
	assert_eq(a["faces"], b["faces"], "两次 faces 相同")

func test_water_decor() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(1, 1, 1)] = WATER
	vox[_idx(2, 1, 1)] = WATER
	var r := _build(vox, _palette(false), _border(1))
	assert_eq(r["faces"], 10, "两格水 6+6-2 共享面 = 10")
	assert_eq((r["solid"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 0, "无 solid 顶点")
	assert_eq((r["decor"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 40, "decor 40 顶点")

func test_border_faces() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(0, 8, 8)] = STONE
	var r := _build(vox, _palette(false), _border(1))
	assert_eq(r["faces"], 5, "border 全 1 = 仅边界面剔除，余 5 面朝空气")
	var border := _border(1)
	var bx := PackedByteArray()
	bx.resize(256)
	bx.fill(0)
	border[1] = bx
	var r2 := _build(vox, _palette(false), border)
	assert_eq(r2["faces"], 6, "border[1]=0 → -X 面也发出")
	var verts: PackedVector3Array = r2["solid"][Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = r2["solid"][Mesh.ARRAY_NORMAL]
	var on_face := 0
	for i in range(verts.size()):
		if norms[i] == Vector3(-1, 0, 0):
			on_face += 1
			assert_eq(verts[i].x, 0.0, "-X 面顶点 x = 0")
	assert_eq(on_face, 4, "-X 面恰 4 顶点")

func test_neighbor_light() -> void:
	var r := _build(_fixture_vox(), _palette(true), _border(1))
	var verts: PackedVector3Array = r["solid"][Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = r["solid"][Mesh.ARRAY_NORMAL]
	var colors: PackedColorArray = r["solid"][Mesh.ARRAY_COLOR]
	assert_gt(verts.size(), 0, "夹具应发面")
	var top_count := 0
	for i in range(verts.size()):
		var c := colors[i]
		assert_almost_eq(c.r, 0.0, 0.0001, "r = 邻格 block 0")
		if norms[i] == Vector3(0, 1, 0) and verts[i].y == 5.0:
			top_count += 1
			assert_almost_eq(c.g, 1.0, 0.0001, "顶面 g = 上格 sky 15/15")
		elif norms[i] == Vector3(0, -1, 0) and verts[i].y == 0.0:
			assert_almost_eq(c.g, 0.0, 0.0001, "y=0 底面越界 → border 天光 0")
		else:
			assert_almost_eq(c.g, 0.2, 0.0001, "其余面 g = 侧格 sky 3/15")
	assert_gt(top_count, 0, "顶面顶点非空")

func test_border_light() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(0, 8, 8)] = STONE
	var border := _border(1)
	var bx := PackedByteArray()
	bx.resize(256)
	bx.fill(0)
	border[1] = bx
	var sky_border := _border(0)
	var s1 := PackedByteArray()
	s1.resize(256)
	s1.fill(7)
	sky_border[1] = s1
	var r := Mesher.build(vox, _palette(false)["opaque"], _palette(false)["solid"],
		_palette(false)["tint"], _palette(false)["cell"], _fixture_light()[0], _fixture_light()[1],
		border, sky_border, _border(0))
	var verts: PackedVector3Array = r["solid"][Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = r["solid"][Mesh.ARRAY_NORMAL]
	var colors: PackedColorArray = r["solid"][Mesh.ARRAY_COLOR]
	var on_face := 0
	for i in range(verts.size()):
		if norms[i] == Vector3(-1, 0, 0):
			on_face += 1
			assert_almost_eq(colors[i].g, 7.0 / 15.0, 0.0001, "-X 面 g = sky_border 7/15")
		else:
			assert_almost_eq(colors[i].g, 1.0, 0.0001, "内部面 g = 上格 15/15")
	assert_eq(on_face, 4, "-X 面恰 4 顶点")

func test_cross_kind_geometry() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(8, 8, 8)] = STONE
	var pal := _palette(false)
	var pal_cross := PackedByteArray([0, 1])
	var light := _fixture_light()
	var r := Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"],
		light[0], light[1], _border(0), _light_borders(0)[0], _light_borders(0)[1], pal_cross)
	var dv: PackedVector3Array = r["decor"][Mesh.ARRAY_VERTEX]
	var dn: PackedVector3Array = r["decor"][Mesh.ARRAY_NORMAL]
	var dcol: PackedColorArray = r["decor"][Mesh.ARRAY_COLOR]
	var duv: PackedVector2Array = r["decor"][Mesh.ARRAY_TEX_UV]
	var di: PackedInt32Array = r["decor"][Mesh.ARRAY_INDEX]
	assert_eq(dv.size(), 16, "cross 16 顶点（4 quad × 4）")
	assert_eq(di.size(), 24, "cross 24 索引（4 quad × 6）")
	assert_eq(r["faces"], 4, "faces = 4 quad")
	assert_true(_tri_ok(r["decor"]), "cross 绕序 cross·n < 0")
	assert_eq((r["solid"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 0, "cross 格无 cube 面记录出顶点")
	var cell := 7
	var u0 := (float(cell % 16) * 16.0 + 0.5) / 256.0
	var u1 := (float(cell % 16) * 16.0 + 15.5) / 256.0
	var v0 := (float(cell / 16) * 16.0 + 0.5) / 256.0
	var v1 := (float(cell / 16) * 16.0 + 15.5) / 256.0
	for i in range(dv.size()):
		assert_almost_eq(dcol[i].b, 1.0, 0.0001, "无 AO（COLOR.b 恒 1）")
		assert_almost_eq(dcol[i].g, 1.0, 0.0001, "顶点色 = 所在格天光 15/15")
		assert_true(duv[i].x >= u0 and duv[i].x <= u1 and duv[i].y >= v0 and duv[i].y <= v1,
			"UV 全贴图（格 %d 四角）" % cell)
		assert_true(dn[i] == Vector3(1, 0, -1).normalized() or dn[i] == Vector3(1, 0, 1).normalized()
			or dn[i] == -Vector3(1, 0, -1).normalized() or dn[i] == -Vector3(1, 0, 1).normalized(),
			"NORMAL = 对角面法线")
		var lx := absf(dv[i].x - 8.0)
		var lz := absf(dv[i].z - 8.0)
		var on_diag := (absf(lx - 0.146) < 0.001 and absf(lz - 0.146) < 0.001) \
			or (absf(lx - 0.854) < 0.001 and absf(lz - 0.854) < 0.001) \
			or (absf(lx - 0.854) < 0.001 and absf(lz - 0.146) < 0.001) \
			or (absf(lx - 0.146) < 0.001 and absf(lz - 0.854) < 0.001)
		assert_true(on_diag, "顶点落在两条对角面（CROSS_INSET）上")
	var r2 := Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"],
		light[0], light[1], _border(0), _light_borders(0)[0], _light_borders(0)[1])
	assert_eq(r2["faces"], 6, "无 pal_cross → cube 6 面旧口径")

func test_cross_kind_geometry_asymmetric_cell() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(3, 7, 11)] = STONE
	vox[_idx(3, 8, 11)] = WATER
	var pal := _palette(false)
	var pal_cross := PackedByteArray([0, 0, 0, 1])
	var light := _fixture_light()
	var r := Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"],
		light[0], light[1], _border(0), _light_borders(0)[0], _light_borders(0)[1], pal_cross)
	var dv: PackedVector3Array = r["decor"][Mesh.ARRAY_VERTEX]
	assert_eq(dv.size(), 16, "十字 16 顶点（4 quad × 4）")
	for i in range(dv.size()):
		var v: Vector3 = dv[i]
		assert_true(v.x > 3.0 and v.x < 4.0, "顶点 x 落在所在格 x=3（体素索引 y 为主序），实际 %s" % v)
		assert_true(v.y >= 8.0 and v.y <= 9.0, "顶点 y 落在所在格 y=8，实际 %s" % v)
		assert_true(v.z > 11.0 and v.z < 12.0, "顶点 z 落在所在格 z=11，实际 %s" % v)
	assert_eq((r["solid"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 24, "仅支撑石头的 6 面出 cube 顶点")

func test_face_cells_mapping() -> void:
	var atlas := {
		"_meta": {"size": 256, "grid": 16},
		"minecraft:grass_block": {"top": [0.125, 0.0, 0.1875, 0.0625], "side": [0.1875, 0.0, 0.25, 0.0625], "bottom": [0.0625, 0.0, 0.125, 0.0625]},
		"minecraft:dandelion": {"cross": [0.0, 0.125, 0.0625, 0.1875]},
		"minecraft:top_only": {"top": [0.5, 0.5, 0.5625, 0.5625]},
	}
	var g := Mesher.face_cells(&"minecraft:grass_block", false, atlas)
	assert_eq(g, PackedInt32Array([3, 3, 2, 1, 3, 3]), "草：side=3 / top=2 / bottom=1，面序 +X −X +Y −Y +Z −Z")
	var d := Mesher.face_cells(&"minecraft:dandelion", true, atlas)
	assert_eq(d, PackedInt32Array([32, 32, 32, 32, 32, 32]), "cross → cross 槽格 32（v0 = 0.125 → 行 2 首格）")
	var miss := Mesher.face_cells(&"minecraft:unknown", false, atlas)
	var hp := absi(hash("minecraft:unknown")) % 256
	assert_eq(miss, PackedInt32Array([hp, hp, hp, hp, hp, hp]), "无映射 id → 占位 hash 格（六面同格）")
	var half := Mesher.face_cells(&"minecraft:top_only", false, atlas)
	var ph := absi(hash("minecraft:top_only")) % 256
	assert_eq(half, PackedInt32Array([ph, ph, 136, ph, ph, ph]), "槽缺 → 该面占位 hash 格，top 取映射格 8+8·16=136")
	var none := Mesher.face_cells(&"minecraft:grass_block", false, {})
	assert_eq(none, PackedInt32Array([absi(hash("minecraft:grass_block")) % 256, absi(hash("minecraft:grass_block")) % 256,
		absi(hash("minecraft:grass_block")) % 256, absi(hash("minecraft:grass_block")) % 256,
		absi(hash("minecraft:grass_block")) % 256, absi(hash("minecraft:grass_block")) % 256]), "空映射表 → 全占位格")

func _state(id: StringName, props: Dictionary) -> McBlockState:
	var st := McBlockState.new()
	st.def_id = id
	st.props = props
	return st

func test_face_cells_follow_state() -> void:
	var atlas := {
		"_meta": {"size": 256, "grid": 16},
		"minecraft:test_front": {"top": [0.0, 0.0, 0.0625, 0.0625], "side": [0.0625, 0.0, 0.125, 0.0625], "bottom": [0.125, 0.0, 0.1875, 0.0625], "front": [0.1875, 0.0, 0.25, 0.0625]},
		"minecraft:test_axis": {"top": [0.0, 0.0, 0.0625, 0.0625], "side": [0.0625, 0.0, 0.125, 0.0625], "bottom": [0.125, 0.0, 0.1875, 0.0625]},
		"minecraft:test_states": {"top": [0.0, 0.0, 0.0625, 0.0625], "side": [0.0625, 0.0, 0.125, 0.0625], "bottom": [0.125, 0.0, 0.1875, 0.0625], "front": [0.1875, 0.0, 0.25, 0.0625], "states": {
			"lit=true": {"side": [0.25, 0.0, 0.3125, 0.0625]},
			"facing=east,lit=true": {"side": [0.0, 0.0625, 0.0625, 0.125], "front": [0.0625, 0.0625, 0.125, 0.125]},
		}},
	}
	var front := &"minecraft:test_front"
	assert_eq(Mesher.face_cells(front, false, atlas), PackedInt32Array([1, 1, 0, 2, 1, 3]), "无状态 → front 落北面（旧口径）")
	assert_eq(Mesher.face_cells(front, false, atlas, 16, _state(front, {"facing": "north"})),
		PackedInt32Array([1, 1, 0, 2, 1, 3]), "facing north → front 在 −Z 面")
	assert_eq(Mesher.face_cells(front, false, atlas, 16, _state(front, {"facing": "south"})),
		PackedInt32Array([1, 1, 0, 2, 3, 1]), "facing south → front 在 +Z 面")
	assert_eq(Mesher.face_cells(front, false, atlas, 16, _state(front, {"facing": "east"})),
		PackedInt32Array([3, 1, 0, 2, 1, 1]), "facing east → front 在 +X 面")
	assert_eq(Mesher.face_cells(front, false, atlas, 16, _state(front, {"facing": "west"})),
		PackedInt32Array([1, 3, 0, 2, 1, 1]), "facing west → front 在 −X 面")
	var axis := &"minecraft:test_axis"
	assert_eq(Mesher.face_cells(axis, false, atlas, 16, _state(axis, {"axis": "y"})),
		PackedInt32Array([1, 1, 0, 2, 1, 1]), "axis y → 顶底面戴端面贴图")
	assert_eq(Mesher.face_cells(axis, false, atlas, 16, _state(axis, {"axis": "x"})),
		PackedInt32Array([0, 2, 1, 1, 1, 1]), "axis x → 东西面戴端面贴图")
	assert_eq(Mesher.face_cells(axis, false, atlas, 16, _state(axis, {"axis": "z"})),
		PackedInt32Array([1, 1, 1, 1, 0, 2]), "axis z → 南北面戴端面贴图")
	var ts := &"minecraft:test_states"
	assert_eq(Mesher.face_cells(ts, false, atlas, 16, _state(ts, {"lit": false})),
		PackedInt32Array([1, 1, 0, 2, 1, 3]), "条件不命中 → 基础槽位")
	assert_eq(Mesher.face_cells(ts, false, atlas, 16, _state(ts, {"facing": "east"})),
		PackedInt32Array([3, 1, 0, 2, 1, 1]), "facing 单独不触发 lit 覆盖")
	assert_eq(Mesher.face_cells(ts, false, atlas, 16, _state(ts, {"lit": true})),
		PackedInt32Array([4, 4, 0, 2, 4, 3]), "lit=true → 侧面换格 4，front 仍在缺省北面")
	assert_eq(Mesher.face_cells(ts, false, atlas, 16, _state(ts, {"lit": true, "facing": "east"})),
		PackedInt32Array([17, 16, 0, 2, 16, 16]), "两条都命中 → 取条件更多的那条（侧 16 / 前 17），front 落东面")

func test_uv_orientation() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(1, 1, 1)] = STONE
	var pal := _palette(false)
	pal["opaque"] = PackedByteArray([0, 1])
	pal["solid"] = PackedByteArray([0, 1])
	pal["tint"] = PackedByteArray([0, 0])
	pal["cell"] = [PackedInt32Array([0, 0, 0, 0, 0, 0]), PackedInt32Array([0, 0, 0, 0, 0, 0])]
	var light := _fixture_light()
	var r := Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"], light[0], light[1], _border(0), _light_borders(0)[0], _light_borders(0)[1])
	var verts: PackedVector3Array = r["solid"][Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = r["solid"][Mesh.ARRAY_NORMAL]
	var uvs: PackedVector2Array = r["solid"][Mesh.ARRAY_TEX_UV]
	var top_px := 0.5 / 256.0
	var bot_px := 15.5 / 256.0
	assert_eq(verts.size(), 24, "单块 24 顶点")
	var checked := {}
	for i in range(verts.size()):
		var n := norms[i]
		var v := verts[i]
		var south := v.z > 1.5
		var east := v.x > 1.5
		var up := v.y > 1.5
		if n.x != 0.0 or n.z != 0.0:
			checked["side_v"] = true
			assert_almost_eq(uvs[i].y, top_px if up else bot_px, 1e-6, "侧面 v 翻转：面顶 = 格顶行（图像顶）")
		if n == Vector3(1, 0, 0):
			checked["+X"] = true
			assert_almost_eq(uvs[i].x, top_px if south else bot_px, 1e-6, "+X：南为观察者左 = u 小（翻转）")
		if n == Vector3(0, 0, -1):
			checked["-Z"] = true
			assert_almost_eq(uvs[i].x, top_px if east else bot_px, 1e-6, "−Z：东为观察者左 = u 小（翻转）")
		if n == Vector3(-1, 0, 0):
			checked["-X"] = true
			assert_almost_eq(uvs[i].x, top_px if not south else bot_px, 1e-6, "−X：北为观察者左 = u 小")
		if n == Vector3(0, 0, 1):
			checked["+Z"] = true
			assert_almost_eq(uvs[i].x, top_px if not east else bot_px, 1e-6, "+Z：西为观察者左 = u 小")
		if n == Vector3(0, 1, 0):
			checked["+Y"] = true
			assert_almost_eq(uvs[i].y, top_px if not south else bot_px, 1e-6, "+Y：贴图顶 = 北（不翻）")
			assert_almost_eq(uvs[i].x, top_px if not east else bot_px, 1e-6, "+Y：东为观察者右 = u 大")
	assert_eq(checked.size(), 6, "六面全覆盖")

func test_uv_atlas_grid() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(1, 1, 1)] = STONE
	var pal := _palette(false)
	pal["opaque"] = PackedByteArray([0, 1])
	pal["solid"] = PackedByteArray([0, 1])
	pal["tint"] = PackedByteArray([0, 0])
	var cell := 400
	pal["cell"] = [PackedInt32Array([0, 0, 0, 0, 0, 0]), PackedInt32Array([cell, cell, cell, cell, cell, cell])]
	var light := _fixture_light()
	var r := Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"], light[0], light[1], _border(0), _light_borders(0)[0], _light_borders(0)[1], PackedByteArray(), {"atlas_grid": 32})
	var uvs: PackedVector2Array = r["solid"][Mesh.ARRAY_TEX_UV]
	var u0 := (16.0 * 16.0 + 0.5) / 512.0
	var u1 := (16.0 * 16.0 + 15.5) / 512.0
	var v0 := (12.0 * 16.0 + 0.5) / 512.0
	var v1 := (12.0 * 16.0 + 15.5) / 512.0
	assert_eq(uvs.size(), 24, "单块 24 顶点")
	for i in range(uvs.size()):
		assert_true(uvs[i].x >= u0 and uvs[i].x <= u1 and uvs[i].y >= v0 and uvs[i].y <= v1, "512 图集：UV 落在格 400（32 格口径）")
	var r16 := Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"], light[0], light[1], _border(0), _light_borders(0)[0], _light_borders(0)[1])
	var uvs16: PackedVector2Array = r16["solid"][Mesh.ARRAY_TEX_UV]
	assert_eq(uvs16.size(), 24, "缺省 opts 仍出 24 顶点（16 格口径）")
	assert_true(uvs16[0] != uvs[0], "缺省 16 格口径与 32 格口径 UV 不同（opts 生效）")

func _palette_layers() -> Dictionary:
	return {
		"opaque": PackedByteArray([0, 1, 1, 0, 2]),
		"solid": PackedByteArray([0, 1, 1, 0, 1]),
		"tint": PackedByteArray([0, 0, 1, 0, 1]),
		"cell": [PackedInt32Array([0, 0, 0, 0, 0, 0]), PackedInt32Array([7, 8, 9, 10, 11, 12]),
			PackedInt32Array([14, 15, 16, 17, 18, 19]), PackedInt32Array([21, 22, 23, 24, 25, 26]),
			PackedInt32Array([28, 29, 30, 31, 32, 33])],
	}

func _face_keys(recs: PackedInt32Array) -> PackedStringArray:
	var out := PackedStringArray()
	for r in recs:
		out.append("%d,%d,%d,%d" % [r & 15, (r >> 4) & 15, (r >> 8) & 15, (r >> 12) & 7])
	return out

func test_layers_cull_self() -> void:
	var pal := _palette_layers()
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(0, 0, 0)] = LEAF
	vox[_idx(1, 0, 0)] = LEAF
	vox[_idx(2, 0, 0)] = STONE
	var recs := Mesher.scan(vox, pal["opaque"], pal["solid"], _border(0))
	var keys := _face_keys(recs)
	var want := PackedStringArray()
	for f in range(6):
		want.append("0,0,0,%d" % f)
	for f in [1, 2, 3, 4, 5]:
		want.append("1,0,0,%d" % f)
	for f in [0, 2, 3, 4, 5]:
		want.append("2,0,0,%d" % f)
	assert_eq(keys.size(), 16, "叶|叶 12 + 石 4 …合计 16 面（叶0 六 + 叶1 五 + 石2 五）")
	assert_eq(keys, want, "逐面键 = 预期（叶|叶共享面两侧都画、叶|石两侧都剔）")
	var one := PackedByteArray()
	one.resize(CELLS)
	one[_idx(0, 0, 0)] = LEAF
	assert_eq(Mesher.scan(one, pal["opaque"], pal["solid"], _border(0)).size(), 6, "单叶孤块 6 面")
	var two := PackedByteArray()
	two.resize(CELLS)
	two[_idx(0, 0, 0)] = LEAF
	two[_idx(1, 0, 0)] = LEAF
	assert_eq(Mesher.scan(two, pal["opaque"], pal["solid"], _border(0)).size(), 12, "两叶相邻 = 单棵×2 − 公共剔面 0 = 12")
	var old := _palette_layers()
	old["opaque"] = PackedByteArray([0, 1, 1, 0, 1])
	assert_eq(Mesher.scan(two, old["opaque"], old["solid"], _border(0)).size(), 10, "旧口径（叶=1）两叶 10 面 —— 新规则确有差异")
	var light := _fixture_light()
	var r := Mesher.build(two, pal["opaque"], pal["solid"], pal["tint"], pal["cell"], light[0], light[1], _border(0), _light_borders(0)[0], _light_borders(0)[1])
	assert_eq(r["faces"], 12, "build faces = 12")
	assert_eq((r["decor"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 0, "叶不进 decor")
	var cols: PackedColorArray = r["solid"][Mesh.ARRAY_COLOR]
	for i in range(cols.size()):
		assert_almost_eq(cols[i].a, 1.0, 0.0001, "叶顶点 tint 标记 = 1")

func test_layers_border_and_ao() -> void:
	var pal := _palette_layers()
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(0, 0, 0)] = LEAF
	for bv in [2, 0]:
		var border := _border(0)
		var bx := PackedByteArray()
		bx.resize(256)
		bx.fill(bv)
		border[1] = bx
		var recs := Mesher.scan(vox, pal["opaque"], pal["solid"], border)
		assert_eq(_face_keys(recs).size(), 6, "border[1]=%d（%s）→ −X 面发出，共 6 面" % [bv, "邻区段叶 2：叶|叶跨区段不剔" if bv == 2 else "空气"])
	var border1 := _border(0)
	var bx1 := PackedByteArray()
	bx1.resize(256)
	bx1.fill(1)
	border1[1] = bx1
	assert_eq(_face_keys(Mesher.scan(vox, pal["opaque"], pal["solid"], border1)).size(), 5, "border[1]=1（邻区段石）→ −X 面剔除，共 5 面")
	var dense := PackedByteArray()
	dense.resize(CELLS)
	for x in range(5, 8):
		for y in range(5, 8):
			for z in range(5, 8):
				dense[_idx(x, y, z)] = LEAF
	var recs2 := Mesher.scan(dense, pal["opaque"], pal["solid"], _border(0))
	assert_eq(recs2.size(), 27 * 6, "3×3×3 叶块内部面全画 = 162 面")
	var center_checked := 0
	for r in recs2:
		assert_eq(r & (1 << 23), 0, "全 solid 夹具 decor 位 = 0（AO 和 6 未溢进 decor 位 = 已钳位）")
		assert_eq(r >> 24, 0, "记录高位 0")
		if (r & 15) == 6 and ((r >> 4) & 15) == 6 and ((r >> 8) & 15) == 6:
			center_checked += 1
			for k in range(4):
				assert_eq((r >> (15 + k * 2)) & 3, 3, "中心格面角三邻全叶（2）→ ao = 3（钳位后仍按实心计）")
	assert_eq(center_checked, 6, "中心格六面均在记录内")

func _side_verts(arr: Array, nrm: Vector3, axis: int, plane: int) -> int:
	var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = arr[Mesh.ARRAY_NORMAL]
	var n := 0
	for i in range(verts.size()):
		if norms[i].dot(nrm) > 0.9 and absf(verts[i][axis] - float(plane)) < 0.001:
			n += 1
	return n

func _build_fb(vox: PackedByteArray, fb: Variant) -> Dictionary:
	var pal := _palette(false)
	var light := _fixture_light()
	var lb := _light_borders(0)
	var opts: Dictionary = {}
	if fb != null:
		opts["fluid_border"] = fb
	return Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"], light[0], light[1], _border(0), lb[0], lb[1], PackedByteArray(), opts)

func test_fluid_border_culls_same_fluid_side() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(15, 4, 4)] = WATER
	var base := _build_fb(vox, null)
	var bv: PackedVector3Array = base["decor"][Mesh.ARRAY_VERTEX]
	assert_eq(bv.size(), 24, "无表：单水格六面 24 顶点（含朝邻区的 +X 侧面）")
	assert_eq(_side_verts(base["decor"], Vector3(1, 0, 0), 0, 16), 4, "无表：+X 边界侧面已画（既有行为）")
	var fb := _border(0)
	fb[0][4 + 16 * 4] = 1
	var culled := _build_fb(vox, fb)
	assert_eq(_side_verts(culled["decor"], Vector3(1, 0, 0), 0, 16), 0, "水|水：+X 边界侧面已剔")
	assert_eq((culled["decor"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 20, "只少这一面（20 顶点）")
	assert_eq(culled["faces"], 5, "faces = 5")
	for pr in [[Vector3(-1, 0, 0), 0, 15], [Vector3(0, 1, 0), 1, 5], [Vector3(0, -1, 0), 1, 4], [Vector3(0, 0, 1), 2, 5], [Vector3(0, 0, -1), 2, 4]]:
		assert_eq(_side_verts(culled["decor"], pr[0], pr[1], pr[2]), 4, "其余面保留（法线 %s）" % str(pr[0]))
	fb[0][4 + 16 * 4] = 0
	var kept := _build_fb(vox, fb)
	assert_eq(_side_verts(kept["decor"], Vector3(1, 0, 0), 0, 16), 4, "水|空气：+X 边界侧面保留（湖岸在区块边界不缺面）")
	vox[_idx(15, 4, 4)] = STONE
	fb[0][4 + 16 * 4] = 1
	var st := _build_fb(vox, fb)
	assert_eq(_side_verts(st["solid"], Vector3(1, 0, 0), 0, 16), 4, "石格的 +X 边界面不受流体表影响（solid 面照发）")
	assert_eq((st["decor"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 0, "石格无 decor")

func test_fluid_border_pool_2x2_across_chunk_border() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	for x in [14, 15]:
		for z in [4, 5]:
			vox[_idx(x, 4, z)] = WATER
	var base := _build_fb(vox, null)
	assert_eq(_side_verts(base["decor"], Vector3(1, 0, 0), 0, 16), 8, "无表：区块边界 x=15 上两张水|水 侧面（8 顶点）")
	var fb := _border(0)
	for z in [4, 5]:
		fb[0][z + 16 * 4] = 1
	var full := _build_fb(vox, fb)
	assert_eq(_side_verts(full["decor"], Vector3(1, 0, 0), 0, 16), 0, "水|水：区块边界处竖直面顶点 = 0")
	assert_eq(full["faces"], base["faces"] - 2, "只少边界两张侧面")
	fb[0][4 + 16 * 4] = 0
	var shore := _build_fb(vox, fb)
	assert_eq(_side_verts(shore["decor"], Vector3(1, 0, 0), 0, 16), 4, "水|空气：z=4 格朝邻区的面存在（4 顶点）")
	var shore_v: PackedVector3Array = shore["decor"][Mesh.ARRAY_VERTEX]
	var shore_n: PackedVector3Array = shore["decor"][Mesh.ARRAY_NORMAL]
	var at_z4 := 0
	for i in range(shore_v.size()):
		if shore_n[i].dot(Vector3(1, 0, 0)) > 0.9 and absf(shore_v[i].x - 16.0) < 0.001 and shore_v[i].z >= 4.0 and shore_v[i].z < 5.5:
			at_z4 += 1
	assert_eq(at_z4, 4, "该面落在 z=4 格（法线 +X、x=16 平面）")
	assert_eq(shore["faces"], base["faces"] - 1, "挖空一列后只少一张")

func _ao_min_b(x: int, y: int, z: int) -> float:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(x, y, z)] = STONE
	var res := _build(vox, _palette(false), _border(0))
	var cols: PackedColorArray = res["solid"][Mesh.ARRAY_COLOR]
	var m := 1.0
	for c in cols:
		m = minf(m, c.b)
	return m

func test_edge_rim_ao_no_phantom_solid() -> void:
	for p in [[15, 15, 5], [15, 0, 5], [15, 15, 0], [0, 15, 0], [0, 0, 15], [8, 8, 8]]:
		assert_eq(_ao_min_b(p[0], p[1], p[2]), 1.0, "孤立方块 %s 的 AO 全为 1（无幻影实心）" % str(p))
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(15, 15, 5)] = STONE
	var recs := Mesher.scan(vox, _palette(false)["opaque"], _palette(false)["solid"], _border(0))
	assert_eq(recs.size(), 6, "六条面记录")
	for r in recs:
		assert_eq((r >> 15) & 0xFFFF, 0, "记录 (15,15,5) f=%d 的四个 AO 字段全 0（修前顶面为 0220）" % ((r >> 12) & 7))

func test_edge_rim_ao_interior_unchanged() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	for p in [[8, 8, 8], [9, 9, 8], [8, 9, 9], [9, 9, 9]]:
		vox[_idx(p[0], p[1], p[2])] = STONE
	var pal := _palette(false)
	var recs := Mesher.scan(vox, pal["opaque"], pal["solid"], _border(0))
	for r in recs:
		if (r & 15) == 8 and ((r >> 4) & 15) == 8 and ((r >> 8) & 15) == 8 and ((r >> 12) & 7) == 2:
			var fields: Array = [(r >> 15) & 3, (r >> 17) & 3, (r >> 19) & 3, (r >> 21) & 3]
			fields.sort()
			assert_eq(fields, [0, 1, 1, 3], "区段内 (8,8,8) +Y 面 AO 字段 = [0,1,1,3]")
	var res := _build(vox, pal, _border(0))
	assert_eq(res["faces"], recs.size(), "build 面数 = scan 记录数（AO 改动不改面数）")
	var cols: PackedColorArray = res["solid"][Mesh.ARRAY_COLOR]
	var has_06 := false
	var has_08 := false
	for c in cols:
		has_06 = has_06 or absf(c.b - 0.6) < 0.001
		has_08 = has_08 or absf(c.b - 0.8) < 0.001
	assert_true(has_06 and has_08, "b 通道含 0.6（s=2）与 0.8（s=1）")

func test_edge_rim_ao_faces_unchanged() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(15, 15, 5)] = STONE
	var pal := _palette(false)
	var bd := _border(0)
	bd[0].fill(1)
	var res := _build(vox, pal, bd)
	assert_eq(res["faces"], 5, "+X 边界实心 → +X 面剔，余 5 面（与修前同）")
	assert_eq(_side_verts(res["solid"], Vector3(0, 1, 0), 1, 16), 4, "顶面照发（+Y 边界为空气）")
	assert_eq((res["solid"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 20, "20 顶点")
	bd[2].fill(1)
	assert_eq(_build(vox, pal, bd)["faces"], 4, "+Y 边界也实心 → 顶面剔，余 4 面")
	assert_eq(_build(vox, pal, _border(0))["faces"], 6, "四面全空 → 6 面")

func _full_sky_light() -> Array:
	var sky := PackedByteArray()
	var blk := PackedByteArray()
	sky.resize(CELLS)
	sky.fill(15)
	blk.resize(CELLS)
	return [sky, blk]

func _ao_levels(res: Dictionary) -> Dictionary:
	var out: Dictionary = {}
	for surf_name in ["solid", "decor"]:
		var colors: PackedColorArray = res[surf_name][Mesh.ARRAY_COLOR]
		for c in colors:
			out[snappedf(c.b, 0.01)] = true
	return out

func test_ao_one_step_per_occluder() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	for x in range(5, 10):
		for z in range(5, 10):
			vox[_idx(x, 3, z)] = STONE
	for p in [[7, 4, 7], [7, 5, 7], [8, 5, 7], [8, 4, 6], [8, 5, 6]]:
		vox[_idx(p[0], p[1], p[2])] = STONE
	var pal := _palette(false)
	var light := _full_sky_light()
	var res := Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"], light[0], light[1],
		_border(0), _light_borders(15)[0], _light_borders(15)[1])
	var levels := _ao_levels(res)
	assert_eq(levels.size(), 4, "AO 共四档，顶点色 b 取值 = %s" % str(levels.keys()))
	for want in [1.0, 0.8, 0.6, 0.4]:
		assert_true(levels.has(want), "AO 档 %.1f 出现（1 − 0.2 × 遮挡数）" % want)
	assert_false(levels.has(0.2), "双遮挡不再落到 0.2")
	assert_false(levels.has(-0.2), "三遮挡不再为负")

func _box_light_min(res: Dictionary, lo: Vector3, hi: Vector3, side_only: bool) -> float:
	var verts: PackedVector3Array = res["solid"][Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = res["solid"][Mesh.ARRAY_NORMAL]
	var cols: PackedColorArray = res["solid"][Mesh.ARRAY_COLOR]
	var m := 1.0
	for i in range(verts.size()):
		var v: Vector3 = verts[i]
		if v.x < lo.x - 0.001 or v.x > hi.x + 0.001 or v.y < lo.y - 0.001 or v.y > hi.y + 0.001 \
				or v.z < lo.z - 0.001 or v.z > hi.z + 0.001:
			continue
		if side_only and absf(norms[i].y) > 0.5:
			continue
		m = minf(m, maxf(cols[i].r, cols[i].g) * cols[i].b)
	return m

func test_trunk_on_ground_keeps_light() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	for x in range(5, 10):
		for z in range(5, 10):
			vox[_idx(x, 3, z)] = STONE
			vox[_idx(x, 7, z)] = STONE
	for y in range(4, 7):
		vox[_idx(7, y, 7)] = STONE
	var pal := _palette(false)
	var light := _full_sky_light()
	var res := Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"], light[0], light[1],
		_border(0), _light_borders(15)[0], _light_borders(15)[1])
	assert_almost_eq(_box_light_min(res, Vector3(7, 4, 7), Vector3(8, 7, 8), true), 0.6, 0.001,
		"天光全满时树干侧面顶点光 = 0.6（立于地面的两遮挡角）")
