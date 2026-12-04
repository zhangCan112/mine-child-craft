# ==== bench_meshing.gd ====
# 名称：bench_meshing
# 职责：SP-1 桌面 headless 基准 —— 参考网格器（一次性，天光直灌 + 方块光 BFS +
#       面剔除 + 顶点色/AO + ArrayMesh 上传）与引擎网格器（mc_engine/internal/chunk_mesher）
#       在同体素 / 同光照输入上分段计时，末行输出单行 JSON，
#       --impl=both 时退出码 = ratio ≥ 2.0（0 过 / 1 不过 / 2 参数非法）。
# 边界：参考实现函数保持 W0-06 原样（口径基准）；引擎实现只经 chunk_mesher.build；
#       Time.get_ticks_usec 只在本 tools 脚本使用。
# 依赖：mc_engine/internal/chunk_mesher.gd（preload）+ Godot 原生。
# 变更：W0-06 新建；W1-01 加 --impl=reference|engine|both 与引擎对比字段。
extends SceneTree

const ChunkMesher := preload("res://mc_engine/internal/chunk_mesher.gd")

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
	var impl := "both"
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--sections="):
			sections = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--seed="):
			seed_v = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--impl="):
			impl = arg.get_slice("=", 1)
		elif arg == "--quiet":
			_quiet = true
		else:
			_fail("unknown arg: " + arg)
			return
	if sections <= 0 or seed_v < 0 or (impl != "reference" and impl != "engine" and impl != "both"):
		_fail("bad --sections/--seed/--impl")
		return

	var noise := FastNoiseLite.new()
	noise.seed = seed_v
	noise.frequency = 0.05
	noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	# 引擎侧调色板派生表与 border（全 1 = 出界实心，与参考口径一致）
	var pal_opaque := PackedByteArray([0, 1, 1])
	var pal_solid := PackedByteArray([0, 1, 1])
	var pal_tint := PackedByteArray([0, 0, 0])
	var pal_cell := Array()
	for i in range(3):
		pal_cell.append(PackedInt32Array([0, 0, 0, 0, 0, 0]))
	var border := Array()
	for f in range(6):
		var b := PackedByteArray()
		b.resize(256)
		b.fill(1)
		border.append(b)
	# W5-01：光照边界（基准口径：边界面全被 border=1 剔除 → 全 0 不影响输出）
	var sky_border := Array()
	var block_border := Array()
	for f in range(6):
		var sb := PackedByteArray()
		sb.resize(256)
		sky_border.append(sb)
		var bb := PackedByteArray()
		bb.resize(256)
		block_border.append(bb)

	var light_usec := 0
	var mesh_usec := 0
	var upload_usec := 0
	var engine_light_usec := 0
	var engine_mesh_usec := 0
	var engine_upload_usec := 0
	var counted := 0
	var verts_sum := 0
	var verts_equal := true
	var ref_arrays: Array = Array()

	for n in range(sections):
		if impl == "reference" or impl == "both":
			var t0 := Time.get_ticks_usec()
			var voxels := _gen_voxels(noise, seed_v, n)
			var light := _gen_light(voxels, seed_v, n)
			var t1 := Time.get_ticks_usec()
			ref_arrays = _build_arrays(voxels, light[0], light[1])
			var t2 := Time.get_ticks_usec()
			var mesh := ArrayMesh.new()
			mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, ref_arrays)
			var t3 := Time.get_ticks_usec()
			if n != 0:
				counted += 1
				light_usec += t1 - t0
				mesh_usec += t2 - t1
				upload_usec += t3 - t2
				verts_sum += ref_arrays[Mesh.ARRAY_VERTEX].size()
		if impl == "engine" or impl == "both":
			var e0 := Time.get_ticks_usec()
			var e_voxels := _gen_voxels(noise, seed_v, n)
			var e_light := _gen_light(e_voxels, seed_v, n)
			var e1 := Time.get_ticks_usec()
			var e_out: Dictionary = ChunkMesher.build(e_voxels, pal_opaque, pal_solid, pal_tint, pal_cell, e_light[0], e_light[1], border, sky_border, block_border)
			var e2 := Time.get_ticks_usec()
			var e_mesh := ArrayMesh.new()
			var e_solid: Array = e_out["solid"]
			if (e_solid[Mesh.ARRAY_VERTEX] as PackedVector3Array).size() > 0:
				e_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, e_solid)
			var e_decor: Array = e_out["decor"]
			if (e_decor[Mesh.ARRAY_VERTEX] as PackedVector3Array).size() > 0:
				e_mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, e_decor)
			var e3 := Time.get_ticks_usec()
			if n != 0:
				engine_light_usec += e1 - e0
				engine_mesh_usec += e2 - e1
				engine_upload_usec += e3 - e2
				if impl == "both" and not _verts_equal(ref_arrays, e_out):
					verts_equal = false

	var ms_light := float(light_usec) / 1000.0
	var ms_mesh := float(mesh_usec) / 1000.0
	var ms_upload := float(upload_usec) / 1000.0
	var ms_total := ms_light + ms_mesh + ms_upload
	var ref_per_s := float(counted) / (ms_total / 1000.0) if ms_total > 0.0 else 0.0
	var ms_elight := float(engine_light_usec) / 1000.0
	var emesh := float(engine_mesh_usec) / 1000.0
	var eupload := float(engine_upload_usec) / 1000.0
	var ms_etotal := ms_elight + emesh + eupload
	var eng_per_s := float(counted) / (ms_etotal / 1000.0) if ms_etotal > 0.0 else 0.0
	var per_section := ms_etotal / float(maxi(counted, 1))
	var ratio := eng_per_s / ref_per_s if ref_per_s > 0.0 else 0.0
	var sections_per_s := eng_per_s if impl != "reference" else ref_per_s
	var verts_avg := float(verts_sum) / float(maxi(counted, 1))
	var line := "{\"sections\":%d,\"seed\":%d,\"impl\":\"%s\",\"light_ms\":%.3f,\"mesh_ms\":%.3f,\"upload_ms\":%.3f,\"total_ms\":%.3f,\"ms_per_section\":%.3f,\"sections_per_s\":%.3f,\"verts_avg\":%.3f,\"reference_per_s\":%.3f,\"engine_per_s\":%.3f,\"ratio\":%.3f,\"engine_light_ms\":%.3f,\"engine_mesh_ms\":%.3f,\"engine_upload_ms\":%.3f,\"verts_equal\":%s,\"cpu\":\"%s\",\"godot\":\"%s\"}" % [
		sections, seed_v, impl, ms_light, ms_mesh, ms_upload, ms_total, per_section, sections_per_s,
		verts_avg, ref_per_s, eng_per_s, ratio, ms_elight, emesh, eupload,
		"true" if verts_equal else "false", OS.get_processor_name(), Engine.get_version_info().string,
	]
	print(line)
	if impl == "reference":
		quit(0)
	elif impl == "engine":
		quit(0)
	else:
		quit(0 if ratio >= 2.0 else 1)


# 引擎 vs 参考逐顶点相等：位置 / 法线 / 颜色逐分量相等（UV 图集口径与参考 fposmod 不同，
# 不在对比内；索引按多重集，绕序契约不同）。bench 专用（无内部堆对象要求）。
func _verts_equal(ref_arr: Array, eng: Dictionary) -> bool:
	var s: Array = eng["solid"]
	var rv: PackedVector3Array = ref_arr[Mesh.ARRAY_VERTEX]
	var ev: PackedVector3Array = s[Mesh.ARRAY_VERTEX]
	if rv.size() != ev.size():
		return false
	var rn: PackedVector3Array = ref_arr[Mesh.ARRAY_NORMAL]
	var en: PackedVector3Array = s[Mesh.ARRAY_NORMAL]
	var rc: PackedColorArray = ref_arr[Mesh.ARRAY_COLOR]
	var ec: PackedColorArray = s[Mesh.ARRAY_COLOR]
	for i in range(rv.size()):
		if rv[i] != ev[i] or rn[i] != en[i] or rc[i] != ec[i]:
			return false
	var ri: PackedInt32Array = ref_arr[Mesh.ARRAY_INDEX]
	var ei: PackedInt32Array = s[Mesh.ARRAY_INDEX]
	var rs := ri.duplicate()
	rs.sort()
	var es := ei.duplicate()
	es.sort()
	return rs == es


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
						# AO：三邻法（两个边邻 + 角邻的固体数 s）；光照 = 邻格（W5-01 邻格采样口径，
						# 出界邻格不可达：border 全 1 时边界面已剔除）
						var s := _ao_solids(v, x, y, z, nrm, corner)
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
