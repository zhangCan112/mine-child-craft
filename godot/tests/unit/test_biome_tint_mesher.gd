## test_biome_tint_mesher.gd — test
## 职责: 票 R2-08 网格化用例 —— 群系着色落顶点色（草方块仅顶面 = grass 类、侧面 / 石块不着色；树叶六面 foliage 类；水六面 water 类；cross 着色）、COLOR.a = 着色类 / 8 经 8 位量化后类号精确还原（Godot 顶点色按 8 位落 mesh，实测）、类号 ≥ 8 忽略、水格 UV 落图集水槽且侧面格内 V 取水位段 [1/9,1] / 顶底面全格、opts 缺省 → 输出与旧口径逐字节相同（a = pal_tint）
## interface: test_*（GUT）
## 依赖: internal/chunk_mesher（白盒）、GUT
## 可测性: headless GUT（godot-headless.test.js 包装），判定 = 退出码 + junit
## 禁止事项: 不读 Mc 门面、不读包 JSON（色值住 shader uniform，由 test_vanilla_pack 核包数据；本套件只核网格器口径）
extends GutTest

const Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")

const AIR := 0
const STONE := 1
const GRASS := 2
const WATER := 3
const LEAF := 4
const SHORTHOP := 5
const SZ := 16
const CELLS := SZ * SZ * SZ
# 着色类（烘焙表口径）：1 grass / 2 foliage / 3 water
const K_GRASS := 1
const K_FOLIAGE := 2
const K_WATER := 3
# 面序 +X −X +Y −Y +Z −Z
const FACE_NORMS := [Vector3(1, 0, 0), Vector3(-1, 0, 0), Vector3(0, 1, 0), Vector3(0, -1, 0), Vector3(0, 0, 1), Vector3(0, 0, -1)]


func _idx(x: int, y: int, z: int) -> int:
	return x + SZ * (z + SZ * y)


# 顶点色 a 解码（shader 同口径）类号：floor(a·8 + 0.5)；quantize = 模拟 Godot 顶点色 8 位落 mesh（round(a·255)/255）
func _decode_kind(a: float, quantize: bool = true) -> int:
	var v := a
	if quantize:
		v = round(a * 255.0) / 255.0
	return int(floor(v * 8.0 + 0.5))


func _border(val: int) -> Array:
	var border := Array()
	for f in range(6):
		var b := PackedByteArray()
		b.resize(256)
		b.fill(val)
		border.append(b)
	return border


func _light_all(val: int) -> PackedByteArray:
	var a := PackedByteArray()
	a.resize(CELLS)
	a.fill(val)
	return a


# 夹具：区段内 sky 15 / block 0；越界光照 border = 6 张 256 全 0（须 6×256 形制）
func _build(vox: PackedByteArray, pal: Dictionary, opts: Dictionary) -> Dictionary:
	return Mesher.build(vox, pal["opaque"], pal["solid"], pal["tint"], pal["cell"], _light_all(15), _light_all(0), _border(0), _border(0), _border(0), PackedByteArray(), opts)


# 调色板：六 id；cell = id × 3 起（水 id 3 → 格 9..14）
func _palette() -> Dictionary:
	var pal_cell := Array()
	for id in range(6):
		pal_cell.append(PackedInt32Array([id * 3, id * 3 + 1, id * 3 + 2, id * 3 + 3, id * 3 + 4, id * 3 + 5]))
	return {
		"opaque": PackedByteArray([0, 1, 1, 0, 1, 0]),
		"solid": PackedByteArray([0, 1, 1, 0, 1, 0]),
		"tint": PackedByteArray([0, 0, 1, 0, 1, 0]),
		"cell": pal_cell,
	}


# 票 R2-08 opts 夹具：tint_face（草仅 +Y grass / 叶六面 foliage / 水六面 water / 短草六面 grass）+ fluid
func _opts() -> Dictionary:
	var tf := Array()
	tf.resize(6)
	tf[AIR] = PackedInt32Array([0, 0, 0, 0, 0, 0])
	tf[STONE] = PackedInt32Array([0, 0, 0, 0, 0, 0])
	tf[GRASS] = PackedInt32Array([0, 0, K_GRASS, 0, 0, 0])
	tf[WATER] = PackedInt32Array([K_WATER, K_WATER, K_WATER, K_WATER, K_WATER, K_WATER])
	tf[LEAF] = PackedInt32Array([K_FOLIAGE, K_FOLIAGE, K_FOLIAGE, K_FOLIAGE, K_FOLIAGE, K_FOLIAGE])
	tf[SHORTHOP] = PackedInt32Array([K_GRASS, K_GRASS, K_GRASS, K_GRASS, K_GRASS, K_GRASS])
	return {
		"atlas_grid": 16,
		"tint_face": tf,
		"fluid": PackedByteArray([0, 0, 0, 1, 0, 0]),
	}


func _single(id: int, x: int = 4, y: int = 4, z: int = 4) -> PackedByteArray:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	vox[_idx(x, y, z)] = id
	return vox


# ① 草方块：仅顶面（+Y）顶点 a = 1/8（grass 类，8 位量化后还原为 1）；五侧面 a = 0；pal_tint 旧标志（草 = 1）不再生效
func test_grass_top_tint_only() -> void:
	var r := _build(_single(GRASS), _palette(), _opts())
	var verts: PackedVector3Array = r["solid"][Mesh.ARRAY_VERTEX]
	var norms: PackedVector3Array = r["solid"][Mesh.ARRAY_NORMAL]
	var cols: PackedColorArray = r["solid"][Mesh.ARRAY_COLOR]
	assert_eq(verts.size(), 24, "单块六面 24 顶点")
	for i in range(verts.size()):
		var f := FACE_NORMS.find(norms[i])
		if f == 2:
			assert_almost_eq(cols[i].a, 1.0 / 8.0, 0.0000001, "顶面 a = 1/8（grass）")
			assert_eq(_decode_kind(cols[i].a), K_GRASS, "顶面 8 位量化后类号 = grass")
		else:
			assert_almost_eq(cols[i].a, 0.0, 0.0000001, "侧面不着色 a = 0（面 %d）" % f)
		# r / g / b 通道不受着色影响
		assert_almost_eq(cols[i].r, 0.0, 0.0001, "方块光 0")
		assert_almost_eq(cols[i].g, 1.0, 0.0001, "天光 15/15")
		assert_almost_eq(cols[i].b, 1.0, 0.0001, "无邻格 AO")


# ② 非 tint 方块（石）：a = 0（pal_tint = 0 旧标志相同）
func test_untouched_faces() -> void:
	var r := _build(_single(STONE), _palette(), _opts())
	var cols: PackedColorArray = r["solid"][Mesh.ARRAY_COLOR]
	assert_eq(cols.size(), 24, "石块六面")
	for i in range(cols.size()):
		assert_almost_eq(cols[i].a, 0.0, 0.0000001, "石块不着色 a = 0")


# ③ 树叶六面 foliage 类（solid surface 分层实心口径不影响顶点色）
func test_leaves_foliage_all_faces() -> void:
	var r := _build(_single(LEAF), _palette(), _opts())
	var cols: PackedColorArray = r["solid"][Mesh.ARRAY_COLOR]
	assert_eq(cols.size(), 24, "树叶六面")
	for i in range(cols.size()):
		assert_eq(_decode_kind(cols[i].a), K_FOLIAGE, "叶面类号 = foliage")


# ④ 类号 1..7 经 8 位量化全部精确还原；类号 ≥ 8（越界）→ a = 0 忽略（shader 侧另有 tint_count 保护）
func test_kind_survives_8bit_quantization() -> void:
	var pal := _palette()
	pal["tint"] = PackedByteArray([0, 0, 0, 0, 0, 0])
	for kind in range(1, 10):
		var o := _opts()
		var tf := Array()
		tf.resize(6)
		tf[GRASS] = PackedInt32Array([kind, kind, kind, kind, kind, kind])
		o["tint_face"] = tf
		o["fluid"] = PackedByteArray()
		var r := _build(_single(GRASS), pal, o)
		var cols: PackedColorArray = r["solid"][Mesh.ARRAY_COLOR]
		assert_eq(cols.size(), 24, "类号 %d 六面" % kind)
		for i in range(cols.size()):
			if kind < 8:
				assert_eq(_decode_kind(cols[i].a), kind, "类号 %d 经 8 位量化还原" % kind)
			else:
				assert_almost_eq(cols[i].a, 0.0, 0.0000001, "类号 %d 越界 → a = 0" % kind)


# ⑤ 水格：decor surface；UV 落在图集水槽（格 9 = (9,0)）且侧面格内 V ∈ [1/9, 1]、顶 / 底面全格；a 类号 = water
func test_water_uv_and_tint() -> void:
	var r := _build(_single(WATER), _palette(), _opts())
	var dv: PackedVector3Array = r["decor"][Mesh.ARRAY_VERTEX]
	var dn: PackedVector3Array = r["decor"][Mesh.ARRAY_NORMAL]
	var dcol: PackedColorArray = r["decor"][Mesh.ARRAY_COLOR]
	var duv: PackedVector2Array = r["decor"][Mesh.ARRAY_TEX_UV]
	assert_eq(dv.size(), 24, "单水格六面（decor）")
	assert_eq((r["solid"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 0, "水无 solid 顶点")
	var eps := 0.00001
	for i in range(dv.size()):
		var f := FACE_NORMS.find(dn[i])
		var cell: int = WATER * 3 + f
		var cu := float(cell % 16) * 16.0
		var cv := float(cell / 16) * 16.0
		var uv := duv[i]
		# 格内像素坐标（0.5..15.5 = ½ 像素内缩）
		var px := uv.x * 256.0 - cu
		var py := uv.y * 256.0 - cv
		assert_true(px >= 0.5 - eps and px <= 15.5 + eps, "u 落水槽格 %d" % cell)
		assert_true(py >= 0.5 - eps and py <= 15.5 + eps, "v 落水槽格 %d" % cell)
		if f == 2 or f == 3:
			# 顶 / 底面全格：四角覆盖 0.5 与 15.5
			assert_true(is_equal_approx(px, 0.5) or is_equal_approx(px, 15.5), "顶底面 u 全格")
			assert_true(is_equal_approx(py, 0.5) or is_equal_approx(py, 15.5), "顶底面 v 全格")
		else:
			# 侧面 V 段 [1/9, 1]：像素 ∈ [0.5 + 15/9, 15.5]
			var lo := 0.5 + 15.0 / 9.0
			assert_true(py >= lo - eps, "侧面 v ≥ 水位段下界（面 %d，py=%.3f < %.3f）" % [f, py, lo])
			assert_true(is_equal_approx(py, lo) or is_equal_approx(py, 15.5), "侧面 v 取水位段两端")
		assert_eq(_decode_kind(dcol[i].a), K_WATER, "水面类号 = water")


# ⑥ 缺省口径：opts 不含 tint_face / fluid → 5 个数组与旧口径逐字节相同（a = pal_tint）
func test_default_opts_byte_identical() -> void:
	var vox := PackedByteArray()
	vox.resize(CELLS)
	for x in range(SZ):
		for z in range(SZ):
			vox[_idx(x, 0, z)] = STONE
			vox[_idx(x, 1, z)] = GRASS if (x + z) % 3 == 0 else STONE
	vox[_idx(8, 1, 8)] = WATER
	vox[_idx(8, 2, 8)] = LEAF
	var pal := _palette()
	var old := _build(vox, pal, {"atlas_grid": 16})
	var fresh := _build(vox, pal, {"atlas_grid": 16, "tint_face": Array(), "fluid": PackedByteArray()})
	assert_true(old["faces"] > 0, "夹具有面")
	for surf_name in ["solid", "decor"]:
		for slot in [Mesh.ARRAY_VERTEX, Mesh.ARRAY_NORMAL, Mesh.ARRAY_COLOR, Mesh.ARRAY_TEX_UV, Mesh.ARRAY_INDEX]:
			var a: PackedByteArray = old[surf_name][slot].to_byte_array()
			var b: PackedByteArray = fresh[surf_name][slot].to_byte_array()
			assert_eq(a, b, "%s 槽 %d 逐字节相同" % [surf_name, slot])
	# 旧口径 a = pal_tint（草 / 叶 1、水 / 石 0）
	var ocols: PackedColorArray = old["solid"][Mesh.ARRAY_COLOR]
	for i in range(ocols.size()):
		assert_true(is_zero_approx(ocols[i].a) or is_equal_approx(ocols[i].a, 1.0), "旧口径 a ∈ {0,1}")


# ⑦ cross：无 pal_cross 标记 → 按 cube（短草 opaque 0 → decor 面）grass 类；有标记 → cross 几何（decor 16 顶点）同为 grass 类
func test_cross_tint() -> void:
	var r := _build(_single(SHORTHOP), _palette(), _opts())
	var dcols: PackedColorArray = r["decor"][Mesh.ARRAY_COLOR]
	assert_eq(dcols.size(), 24, "无 pal_cross 标记 → 按 cube 六面（decor：非实心）")
	for i in range(dcols.size()):
		assert_eq(_decode_kind(dcols[i].a), K_GRASS, "短草六面类号 = grass")
	var pc := PackedByteArray()
	pc.resize(6)
	pc[SHORTHOP] = 1
	var r2: Dictionary = Mesher.build(_single(SHORTHOP), _palette()["opaque"], _palette()["solid"], _palette()["tint"], _palette()["cell"],
		_light_all(15), _light_all(0), _border(0), _border(0), _border(0), pc, _opts())
	var dv: PackedVector3Array = r2["decor"][Mesh.ARRAY_VERTEX]
	var dcol: PackedColorArray = r2["decor"][Mesh.ARRAY_COLOR]
	assert_eq(dv.size(), 16, "cross 16 顶点")
	assert_eq((r2["solid"][Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 0, "cross 无 cube 面")
	for i in range(dv.size()):
		assert_eq(_decode_kind(dcol[i].a), K_GRASS, "cross 顶点类号 = grass")
