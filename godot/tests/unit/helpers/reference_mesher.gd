## reference_mesher.gd — test
## 职责：W0-06 参考网格器原样只读拷贝（bench_meshing.gd 的 _build_arrays 系），
##       供契约测试做逐顶点相等对比；W5-01 光照同步邻格采样口径；禁止修改（例外：票 R2-11 AO 两轴出界的「棱」格改为不算实心，与引擎 scan 同口径）。
## interface: static build_arrays(v, sky_light, block_light) -> Array
## 依赖：无（仅 Godot 原生 Packed*Array / Color / Vector3）。
## 可测性：纯函数；tests/unit/test_chunk_mesher_contract.gd 使用。
extends RefCounted

# 面表：法线 + 4 顶点（参考实现原样；绕序为参考口径，契约对比只看顶点集合与索引多重集）
const FACES := [
	[Vector3(1, 0, 0), Vector3(1, 0, 0), Vector3(1, 1, 0), Vector3(1, 1, 1), Vector3(1, 0, 1)],
	[Vector3(-1, 0, 0), Vector3(0, 0, 1), Vector3(0, 1, 1), Vector3(0, 1, 0), Vector3(0, 0, 0)],
	[Vector3(0, 1, 0), Vector3(0, 1, 1), Vector3(1, 1, 1), Vector3(1, 1, 0), Vector3(0, 1, 0)],
	[Vector3(0, -1, 0), Vector3(0, 0, 0), Vector3(1, 0, 0), Vector3(1, 0, 1), Vector3(0, 0, 1)],
	[Vector3(0, 0, 1), Vector3(1, 0, 1), Vector3(1, 1, 1), Vector3(0, 1, 1), Vector3(0, 0, 1)],
	[Vector3(0, 0, -1), Vector3(0, 0, 0), Vector3(0, 1, 0), Vector3(1, 1, 0), Vector3(1, 0, 0)],
]
const FACE_NORMALS := [
	Vector3(1, 0, 0), Vector3(-1, 0, 0),
	Vector3(0, 1, 0), Vector3(0, -1, 0),
	Vector3(0, 0, 1), Vector3(0, 0, -1),
]
const SIZE := 16


static func _idx(x: int, y: int, z: int) -> int:
	return x + SIZE * (z + SIZE * y)


static func _is_solid(v: PackedByteArray, x: int, y: int, z: int) -> bool:
	if x < 0 or x >= SIZE or y < 0 or y >= SIZE or z < 0 or z >= SIZE:
		return true
	return v[_idx(x, y, z)] != 0


static func build_arrays(v: PackedByteArray, sky_light: PackedByteArray, block_light: PackedByteArray) -> Array:
	var verts := PackedVector3Array()
	var norms := PackedVector3Array()
	var colors := PackedColorArray()
	var uvs := PackedVector2Array()
	var indices := PackedInt32Array()
	for y in range(SIZE):
		for z in range(SIZE):
			for x in range(SIZE):
				if v[_idx(x, y, z)] == 0:
					continue
				for f in range(6):
					var nrm: Vector3 = FACE_NORMALS[f]
					if _is_solid(v, x + int(nrm.x), y + int(nrm.y), z + int(nrm.z)):
						continue
					var base := verts.size()
					for k in range(4):
						var corner: Vector3 = FACES[f][k + 1]
						var wx := x + int(corner.x)
						var wy := y + int(corner.y)
						var wz := z + int(corner.z)
						verts.append(Vector3(wx, wy, wz))
						norms.append(nrm)
						var s := _ao_solids(v, x, y, z, nrm, corner)
						# W5-01 邻格采样：面光 = 面朝向邻格的光照（参考口径无光照 border，缺省 0；
						# 出界邻格不可达——_is_solid 出界即剔除）
						var nl := Vector3i(x + int(nrm.x), y + int(nrm.y), z + int(nrm.z))
						var bl := block_light[_idx(nl.x, nl.y, nl.z)]
						var sk := sky_light[_idx(nl.x, nl.y, nl.z)]
						colors.append(Color(float(bl) / 15.0, float(sk) / 15.0, 1.0 - 0.2 * float(s), 0.0))
						uvs.append(Vector2(fposmod(float(wx), 1.0), fposmod(float(wy), 1.0)))
					indices.append(base)
					indices.append(base + 1)
					indices.append(base + 2)
					indices.append(base)
					indices.append(base + 2)
					indices.append(base + 3)
	var arrays := Array()
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_NORMAL] = norms
	arrays[Mesh.ARRAY_COLOR] = colors
	arrays[Mesh.ARRAY_TEX_UV] = uvs
	arrays[Mesh.ARRAY_INDEX] = indices
	return arrays


static func _ao_solids(v: PackedByteArray, x: int, y: int, z: int, nrm: Vector3, corner: Vector3) -> int:
	var ox := x + int(nrm.x)
	var oy := y + int(nrm.y)
	var oz := z + int(nrm.z)
	var count := 0
	for a in range(3):
		if nrm[a] != 0:
			continue
		var d1 := Vector3.ZERO
		d1[a] = 1 if corner[a] == 1 else -1
		var d2 := Vector3.ZERO
		var b := (a + 1) % 3
		while nrm[b] != 0:
			b = (b + 1) % 3
		d2[b] = 1 if corner[b] == 1 else -1
		# 票 R2-11：两轴同时出界的格（= 引擎 scan 填充数组的「棱」）不算实心——与 chunk_mesher.gd scan 的棱清 0 同口径
		#（无证据不遮挡）；单轴出界（边界面）仍按「出界即实心」，只可能出现在 border 全实心的对比夹具里
		if not _is_edge(v, ox + int(d1.x), oy + int(d1.y), oz + int(d1.z)) and _is_solid(v, ox + int(d1.x), oy + int(d1.y), oz + int(d1.z)):
			count += 1
		if not _is_edge(v, ox + int(d2.x), oy + int(d2.y), oz + int(d2.z)) and _is_solid(v, ox + int(d2.x), oy + int(d2.y), oz + int(d2.z)):
			count += 1
		if not _is_edge(v, ox + int(d1.x + d2.x), oy + int(d1.y + d2.y), oz + int(d1.z + d2.z)) and _is_solid(v, ox + int(d1.x + d2.x), oy + int(d1.y + d2.y), oz + int(d1.z + d2.z)):
			count += 1
	return count


# 票 R2-11：该格是否同时有两个坐标出界
static func _is_edge(_v: PackedByteArray, x: int, y: int, z: int) -> bool:
	var out := 0
	for c in [x, y, z]:
		if c < 0 or c >= SIZE:
			out += 1
	return out >= 2
