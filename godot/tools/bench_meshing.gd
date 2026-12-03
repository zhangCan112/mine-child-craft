# ==== bench_meshing.gd ====
# 名称：bench_meshing
# 职责：SP-1 桌面 headless 基准 —— 一次性参考网格器（天光直灌 + 方块光 BFS +
#       面剔除 + 顶点色/AO + ArrayMesh 上传）对 N 个 16³ 区段分段计时，
#       末行输出单行 JSON，按 sections_per_s ≥ 180 给退出码（0 过 / 1 不过 / 2 参数非法）。
# 边界：只依赖 Godot 原生（ArrayMesh / FastNoiseLite / RandomNumberGenerator），
#       不依赖 mc_engine 任何类；不是引擎 internal 网格器，W1 须重跑并 ≥ 本数。
# 依赖：无（SceneTree 自足脚本，-s 运行）。
# 变更：W0-06 新建。
extends SceneTree

const SIZE := 16
const CELLS := SIZE * SIZE * SIZE
const AIR := 0
const STONE := 1
const GRASS := 2
# 面表：法线 + 4 顶点（保证从外侧看逆时针，索引 0,1,2 / 0,2,3）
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

var _quiet := false


func _initialize() -> void:
	var sections := 180
	var seed_v := 1
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--sections="):
			sections = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--seed="):
			seed_v = arg.get_slice("=", 1).to_int()
		elif arg == "--quiet":
			_quiet = true
		else:
			_fail("unknown arg: " + arg)
			return
	if sections <= 0 or seed_v < 0:
		_fail("bad --sections/--seed")
		return

	var noise := FastNoiseLite.new()
	noise.seed = seed_v
	noise.frequency = 0.05
	noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH

	var light_usec := 0
	var mesh_usec := 0
	var upload_usec := 0
	var counted := 0
	var verts_sum := 0

	for n in range(sections):
		var t0 := Time.get_ticks_usec()
		var voxels := _gen_voxels(noise, seed_v, n)
		var light := _gen_light(voxels, seed_v, n)
		var t1 := Time.get_ticks_usec()
		var arrays := _build_arrays(voxels, light[0], light[1])
		var t2 := Time.get_ticks_usec()
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
		var t3 := Time.get_ticks_usec()
		if n == 0:
			continue  # 预热区段不计入
		counted += 1
		light_usec += t1 - t0
		mesh_usec += t2 - t1
		upload_usec += t3 - t2
		verts_sum += arrays[Mesh.ARRAY_VERTEX].size()

	var ms_light := float(light_usec) / 1000.0
	var ms_mesh := float(mesh_usec) / 1000.0
	var ms_upload := float(upload_usec) / 1000.0
	var ms_total := ms_light + ms_mesh + ms_upload
	var per_section := ms_total / float(maxi(counted, 1))
	var per_s := float(counted) / (ms_total / 1000.0) if ms_total > 0.0 else 0.0
	var verts_avg := float(verts_sum) / float(maxi(counted, 1))
	var line := "{\"sections\":%d,\"seed\":%d,\"light_ms\":%.3f,\"mesh_ms\":%.3f,\"upload_ms\":%.3f,\"total_ms\":%.3f,\"ms_per_section\":%.3f,\"sections_per_s\":%.3f,\"verts_avg\":%.3f,\"cpu\":\"%s\",\"godot\":\"%s\"}" % [
		sections, seed_v, ms_light, ms_mesh, ms_upload, ms_total, per_section, per_s,
		verts_avg, OS.get_processor_name(), Engine.get_version_info().string,
	]
	print(line)
	quit(0 if per_s >= 180.0 else 1)


func _fail(msg: String) -> void:
	if not _quiet:
		printerr("bench_meshing: ", msg)
	quit(2)


func _idx(x: int, y: int, z: int) -> int:
	return x + SIZE * (z + SIZE * y)


# 地形：噪声高度 h ∈ [4,12]，y < h-1 石头、y == h-1 草；随后 RNG 8% 挖洞。
func _gen_voxels(noise: FastNoiseLite, seed_v: int, n: int) -> PackedByteArray:
	var v := PackedByteArray()
	v.resize(CELLS)
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_v * 1000 + n
	for y in range(SIZE):
		for z in range(SIZE):
			for x in range(SIZE):
				var h := 4 + int(round((noise.get_noise_2d(x, z) + 1.0) * 0.5 * 8.0))
				var b := AIR
				if y < h - 1:
					b = STONE
				elif y == h - 1:
					b = GRASS
				if b != AIR and rng.randf() < 0.08:
					b = AIR
				v[_idx(x, y, z)] = b
	return v


# 天光直灌 + 方块光单通道 BFS；返回 [sky: PackedByteArray, block: PackedByteArray]。
func _gen_light(v: PackedByteArray, seed_v: int, n: int) -> Array:
	var sky := PackedByteArray()
	sky.resize(CELLS)
	for z in range(SIZE):
		for x in range(SIZE):
			var h := _column_height(v, x, z)
			for y in range(h, SIZE):
				sky[_idx(x, y, z)] = 15
	var block := PackedInt32Array()
	block.resize(CELLS)
	var queue := PackedInt32Array()
	if n % 8 == 7:  # 每 8 个区段放 1 个光源
		var rng := RandomNumberGenerator.new()
		rng.seed = seed_v * 1000 + n
		for _try in range(64):
			var i := rng.randi_range(0, CELLS - 1)
			if v[i] == AIR:
				block[i] = 14
				queue.append(i)
				break
	var head := 0
	while head < queue.size():
		var i := head
		head += 1
		var cur := block[queue[i]] - 1
		if cur <= 0:
			continue
		var cx := queue[i] % SIZE
		var cy := queue[i] / (SIZE * SIZE)
		var cz := (queue[i] / SIZE) % SIZE
		for d in range(6):
			var nrm2: Vector3 = FACE_NORMALS[d]
			var nx: int = cx + nrm2.x
			var ny: int = cy + nrm2.y
			var nz: int = cz + nrm2.z
			if nx < 0 or nx >= SIZE or ny < 0 or ny >= SIZE or nz < 0 or nz >= SIZE:
				continue
			var j := _idx(nx, ny, nz)
			if v[j] != AIR:
				continue
			if block[j] < cur:
				block[j] = cur
				queue.append(j)
	var block_b := PackedByteArray()
	block_b.resize(CELLS)
	for i in range(CELLS):
		block_b[i] = block[i]
	return [sky, block_b]


func _column_height(v: PackedByteArray, x: int, z: int) -> int:
	for y in range(SIZE - 1, -1, -1):
		if v[_idx(x, y, z)] != AIR:
			return y + 1
	return 0


func _is_solid(v: PackedByteArray, x: int, y: int, z: int) -> bool:
	if x < 0 or x >= SIZE or y < 0 or y >= SIZE or z < 0 or z >= SIZE:
		return true  # 出界视为固体 = 剔除
	return v[_idx(x, y, z)] != AIR


# 面剔除 + 顶点色 COLOR=(block/15, sky/15, ao, 0)，AO 简化三邻法。
func _build_arrays(v: PackedByteArray, sky_light: PackedByteArray, block_light: PackedByteArray) -> Array:
	var verts := PackedVector3Array()
	var norms := PackedVector3Array()
	var colors := PackedColorArray()
	var uvs := PackedVector2Array()
	var indices := PackedInt32Array()
	for y in range(SIZE):
		for z in range(SIZE):
			for x in range(SIZE):
				if v[_idx(x, y, z)] == AIR:
					continue
				for f in range(6):
					var nrm: Vector3 = FACE_NORMALS[f]
					if _is_solid(v, x + nrm.x, y + nrm.y, z + nrm.z):
						continue  # 邻居为固体（含出界）= 剔除
					var base := verts.size()
					for k in range(4):
						var corner: Vector3 = FACES[f][k + 1]
						var wx := x + corner.x
						var wy := y + corner.y
						var wz := z + corner.z
						verts.append(Vector3(wx, wy, wz))
						norms.append(nrm)
						# AO：三邻法（两个边邻 + 角邻的固体数 s）
						var s := _ao_solids(v, x, y, z, nrm, corner)
						var bl := block_light[_idx(x, y, z)]
						var sk := sky_light[_idx(x, y, z)]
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


# 顶点 corner（0/1 坐标）沿法线外侧一层：两边邻 + 角邻的固体数。
func _ao_solids(v: PackedByteArray, x: int, y: int, z: int, nrm: Vector3, corner: Vector3) -> int:
	var ox := x + nrm.x
	var oy := y + nrm.y
	var oz := z + nrm.z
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
		if _is_solid(v, ox + d1.x, oy + d1.y, oz + d1.z):
			count += 1
		if _is_solid(v, ox + d2.x, oy + d2.y, oz + d2.z):
			count += 1
		if _is_solid(v, ox + d1.x + d2.x, oy + d1.y + d2.y, oz + d1.z + d2.z):
			count += 1
	return count
