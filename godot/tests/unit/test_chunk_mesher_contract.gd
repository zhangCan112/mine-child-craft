## test_chunk_mesher_contract.gd — test
## 职责：W1-01 网格器顶点契约白盒用例 —— 绕序 cross·n < 0、与参考实现逐顶点相等（顶点集合 SHA + 索引多重集）、COLOR 范围、UV 落格、两次 build 逐字节相同、水 decor、border 边界面；票 R2-02：face_cells 映射 / 占位回退、UV 取向（侧面正立、+X/−Z 不镜像、顶面贴图顶 = 北）、512 图集 atlas_grid；票 R2-04：pal_opaque / border 三态（叶|叶不剔、叶|石互剔、border=2 跨区段叶|叶不剔、AO 钳位）。
## interface: test_winding / test_reference_equality / test_color_ranges / test_uv_cells / test_determinism / test_water_decor / test_border_faces / test_cross_kind_geometry（票 W10-01 D8）/ test_face_cells_mapping / test_uv_orientation / test_uv_atlas_grid（票 R2-02）/ test_layers_cull_self / test_layers_border_and_ao（票 R2-04）
## 依赖: chunk_mesher（internal，白盒）、tests/unit/helpers/reference_mesher.gd、GUT。
## 可测性: headless GUT 跑（godot-headless.test.js 包装），判定 = 退出码 + junit。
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


# 固定夹具：石层 + 草面 + 确定性洞 + 角落水池 + 边界格（含水面 / 草）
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
					b = AIR  # 确定性洞
				if y <= 3 and x >= 3 and x <= 5 and z >= 3 and z <= 5 and b == AIR:
					b = WATER  # 洞里的静水
				if x == 0 or x == SZ - 1 or z == 0 or z == SZ - 1:
					if y < 4:
						b = STONE  # 边界格保证实心到边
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
	block[_idx(8, 6, 8)] = 12  # 夹具光源格
	return [sky, block]


# 调色板：solid 模式 = 全部非空气 opaque+solid（对齐参考实现）；tint / 图集格可配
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


# W5-01：光照边界（sky / block 各 6 张 256，全填 val）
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


# 顶点集合（位置|法线|颜色，UV 除外——参考实现 UV 恒 0，与图集契约不同口径）排序后 SHA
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


# ① 每三角形 (v1-v0).cross(v2-v0).dot(n) < 0（Godot 正面 = 顺时针）
func test_winding() -> void:
	var r := _build(_fixture_vox(), _palette(false), _border(1))
	assert_true(_tri_ok(r["solid"]), "solid 绕序 cross·n < 0")
	assert_true(_tri_ok(r["decor"]), "decor 绕序 cross·n < 0")


# ② 与参考实现顶点集合排序 SHA 相等 + 索引多重集相等
func test_reference_equality() -> void:
	var vox := _fixture_vox()
	var light := _fixture_light()
	var pal := _palette(true)  # 全部非空气 opaque+solid，参考口径
	pal["tint"] = PackedByteArray([0, 0, 0, 0])  # 参考实现 tint 恒 0，对比前对齐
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


# ③ COLOR 四通道范围（b 通道按参考口径最暗 -0.2）
func test_color_ranges() -> void:
	var r := _build(_fixture_vox(), _palette(false), _border(1))
	for surf_name in ["solid", "decor"]:
		var colors: PackedColorArray = r[surf_name][Mesh.ARRAY_COLOR]
		for i in range(colors.size()):
			var c := colors[i]
			assert_true(c.r >= 0.0 and c.r <= 1.0, "COLOR.r ∈ [0,1]")
			assert_true(c.g >= 0.0 and c.g <= 1.0, "COLOR.g ∈ [0,1]")
			assert_true(c.b >= -0.20001 and c.b <= 1.00001, "COLOR.b(AO) ∈ [-0.2,1]")
			assert_true(c.a >= 0.0 and c.a <= 1.0, "COLOR.a(tint) ∈ [0,1]")


# ④ UV ∈ [0,1] 且落在 pal_cell 指定格（含 ½ 像素内缩）：单石块 6 面逐面核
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


# ⑤ 两次 build 的 5 个数组 SHA-256 相同（solid + decor 各 5）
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


# decor：满格水只对空气发面（相邻水格的共享面不发）
func test_water_decor() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(1, 1, 1)] = WATER
	vox[_idx(2, 1, 1)] = WATER
	var r := _build(vox, _palette(false), _border(1))
	assert_eq(r["faces"], 10, "两格水 6+6-2 共享面 = 10")
	assert_eq((r["solid"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 0, "无 solid 顶点")
	assert_eq((r["decor"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 40, "decor 40 顶点")


# border：面实心性来自 border 表（-X 边界面 border=0 → 发面）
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


# W5-01 邻格采样：顶层块顶面 COLOR.g = 上格 sky/15（夹具 y≥5 为 15 → y=4 块顶面 g = 1.0）；
# 侧面取侧格（y < 5 → 3/15 = 0.2）；y=0 底面越界 → border 光 0；COLOR.r = 邻格 block（外露面邻格无光源 → 0）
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


# W5-01 边界面取 sky_border：单块 (0,8,8)，-X 面由 border 剔除放行 → 采 sky_border[1]（填 7）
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


# W10-01 D8：render_kind = cross 格 → 4 quad = 16 顶点 / 24 索引（decor surface）、
# 无 AO（COLOR.b 恒 1）、顶点色 = 所在格光、UV 全贴图、几何 = 单元内两条对角面
func test_cross_kind_geometry() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(8, 8, 8)] = STONE
	var pal := _palette(false)
	var pal_cross := PackedByteArray([0, 1])  # STONE 按 cross 渲染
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
	var cell := 7  # pal_cell[id 1] 首面格 = 1*7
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
	# 无 pal_cross（空表）→ 输出与旧口径一致（同夹具不标 cross → 单块 6 面 cube）
	var r2 := Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"],
		light[0], light[1], _border(0), _light_borders(0)[0], _light_borders(0)[1])
	assert_eq(r2["faces"], 6, "无 pal_cross → cube 6 面旧口径")


# 票 R2-02 ①：face_cells —— 有映射 → top(+Y)/bottom(−Y)/side 各落对应槽格；无映射 id / 槽缺 → 占位 hash 格；cross → cross 槽六面同格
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


# 票 R2-02 ②：UV 取向 —— 判据：观察者站在面外侧，贴图左 = 其左手侧、贴图顶 = 世界上方（顶面贴图顶 = 北）。
# 侧面 v 翻转（面顶顶点取格顶行 = 图像顶）；+X / −Z u 翻转；+Y v = z 不翻（贴图顶 = 北）。
# 夹具块在 (1,1,1)：南 = z 2、东 = x 2、面顶 = y 2。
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
			# 侧面：面顶 → v 取格底行（图像下方）；面底 → 格顶行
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


# 票 R2-02 ③：opts.atlas_grid = 32（512 图集）→ 格 400 的 UV 落在 32 格口径的格内（1/512 换算）；缺省 opts = 16 格旧口径
func test_uv_atlas_grid() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(1, 1, 1)] = STONE
	var pal := _palette(false)
	pal["opaque"] = PackedByteArray([0, 1])
	pal["solid"] = PackedByteArray([0, 1])
	pal["tint"] = PackedByteArray([0, 0])
	var cell := 400  # 32 格口径：列 400 % 32 = 16，行 12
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


# 票 R2-04：分层调色板 —— LEAF(4) opaque = 2（分层实心：遮挡他者、同类相邻不剔）、solid = 1、tint
func _palette_layers() -> Dictionary:
	return {
		"opaque": PackedByteArray([0, 1, 1, 0, 2]),
		"solid": PackedByteArray([0, 1, 1, 0, 1]),
		"tint": PackedByteArray([0, 0, 1, 0, 1]),
		"cell": [PackedInt32Array([0, 0, 0, 0, 0, 0]), PackedInt32Array([7, 8, 9, 10, 11, 12]),
			PackedInt32Array([14, 15, 16, 17, 18, 19]), PackedInt32Array([21, 22, 23, 24, 25, 26]),
			PackedInt32Array([28, 29, 30, 31, 32, 33])],
	}


# 面记录 → "x,y,z,f" 键数组（scan 遍历序）
func _face_keys(recs: PackedInt32Array) -> PackedStringArray:
	var out := PackedStringArray()
	for r in recs:
		out.append("%d,%d,%d,%d" % [r & 15, (r >> 4) & 15, (r >> 8) & 15, (r >> 12) & 7])
	return out


# 票 R2-04 ①：叶|叶不剔、叶|石互剔 —— 夹具叶 (0,0,0)、叶 (1,0,0)、石 (2,0,0)，border 全 0：
# 叶0 六面全画（+X 邻叶 2 不剔）；叶1 五面（+X 邻石 1 剔）；石2 五面（−X 邻叶 ≠0 仍遮挡）= 16 面
#（旧口径叶为 1 时：10 面）。单叶孤块 6 面 = 单棵树；两叶相邻 12 = 单棵×2 − 公共剔面 0。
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
	# 单叶孤块 = 6 面；两叶相邻（无石）= 12 = 6×2 − 0
	var one := PackedByteArray()
	one.resize(CELLS)
	one[_idx(0, 0, 0)] = LEAF
	assert_eq(Mesher.scan(one, pal["opaque"], pal["solid"], _border(0)).size(), 6, "单叶孤块 6 面")
	var two := PackedByteArray()
	two.resize(CELLS)
	two[_idx(0, 0, 0)] = LEAF
	two[_idx(1, 0, 0)] = LEAF
	assert_eq(Mesher.scan(two, pal["opaque"], pal["solid"], _border(0)).size(), 12, "两叶相邻 = 单棵×2 − 公共剔面 0 = 12")
	# 旧口径对照：叶按 1（实心）→ 两叶 10 面（共享面互剔）
	var old := _palette_layers()
	old["opaque"] = PackedByteArray([0, 1, 1, 0, 1])
	assert_eq(Mesher.scan(two, old["opaque"], old["solid"], _border(0)).size(), 10, "旧口径（叶=1）两叶 10 面 —— 新规则确有差异")
	# 分层格仍走 solid 顶点流（非 decor）、tint 标记保留
	var light := _fixture_light()
	var r := Mesher.build(two, pal["opaque"], pal["solid"], pal["tint"], pal["cell"], light[0], light[1], _border(0), _light_borders(0)[0], _light_borders(0)[1])
	assert_eq(r["faces"], 12, "build faces = 12")
	assert_eq((r["decor"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 0, "叶不进 decor")
	var cols: PackedColorArray = r["solid"][Mesh.ARRAY_COLOR]
	for i in range(cols.size()):
		assert_almost_eq(cols[i].a, 1.0, 0.0001, "叶顶点 tint 标记 = 1")


# 票 R2-04 ②：border 三态 —— 叶 (0,0,0) 的 −X 面邻 border[1]：填 2（邻区段叶）→ 不剔（发面）；填 1（邻区段石）→ 剔；
# 填 0 → 发面。AO 钳位：叶 (0,0,0)+叶(1,0,0)+叶(0,1,0)+叶(0,0,1)+叶(1,1,1) 角落三邻全 2 → ao 字段仍 ≤ 3（无 2 bit 溢出到 decor 位）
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
	# AO 钳位：3×3×3 叶块（叶|叶不剔 ⇒ 内部面全画，角三邻全为 2）—— 不钳位时 s = 6 会溢进 k=3 的 decor 位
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
	# 旧口径回归由 test_reference_equality 承担（0/1 调色板与参考网格器逐顶点相等）
