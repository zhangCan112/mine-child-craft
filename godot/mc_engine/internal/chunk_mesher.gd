## chunk_mesher.gd — internal
## 职责：16³ 区段网格器 scan/emit 两段拆分（票 W2-07）：scan() 纯整数面记录、emit() 浮点格式化单处；
##       build() = emit(scan(...))，输出与拆分前逐顶点相等（W0-06 参考网格器 cross·n < 0）。
## interface: static scan(vox, pal_opaque, pal_solid, border) -> PackedInt32Array · static emit(recs, vox, pal_tint, pal_cell, sky, block, sky_border, block_border) -> {"solid": Array, "decor": Array, "faces": int} · static build(vox, pal_opaque, pal_solid, pal_tint, pal_cell, sky, block, border, sky_border, block_border) -> {"solid": Array, "decor": Array, "faces": int}
## 依赖：无（仅 Godot 原生 Packed*Array / Color / Vector3 / Mesh 常量）。
## 可测性：纯函数、无场景依赖；tests/unit/test_chunk_mesher_contract.gd + tools/bridge_fixture.gd + tools/bench_meshing.gd。
extends RefCounted

const SZ := 16
const PAD := 18
const P2 := PAD * PAD  # padded y 步长
# 面序 +X −X +Y −Y +Z −Z；border[f] 的 u/v 轴向：±X u=z v=y / ±Y u=x v=z / ±Z u=x v=y
const ATLAS_PX := 256  # t3:allow 图集结构常量（16×16 格 ×16px，§5.5 登记）
const CELL_PX := 16
const INV_ATLAS := 1.0 / ATLAS_PX
const AO_STEP := 0.2  # t3:allow AO 结构系数（与参考网格器 1 - 0.2*s 一致，s = 2×三邻固体数）
const CROSS_INSET := 0.146  # t3:allow 0.146 = cross 几何设计常量（1 − 2×0.146 ≈ 原版十字宽 0.8125，票 W10-01 D8）
# 平铺面表（static 惰性构建）：每面 26 int =
#   nstep(padded 邻格步长) nx ny nz us vs + 4×(cx cy cz cu cv)
#   us/vs = padded 空间 u/v 轴步长；cu/cv = 角点在 u/v 轴上的 0/1（UV 与 AO 符号共用）
const _FACE_DESC := [
	1, 1, 0, 0, PAD, P2, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0,
	-1, -1, 0, 0, PAD, P2, 0, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0,
	P2, 0, 1, 0, 1, PAD, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0,
	-P2, 0, -1, 0, 1, PAD, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1,
	PAD, 0, 0, 1, 1, P2, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0,
	-PAD, 0, 0, -1, 1, P2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0,
]
static var _ft := PackedInt32Array()
static var _div15 := PackedFloat32Array()


static func _init_tables() -> void:
	if _ft.size() > 0:
		return
	_ft = PackedInt32Array()
	for i in range(_FACE_DESC.size()):
		_ft.append(_FACE_DESC[i])
	_div15 = PackedFloat32Array()
	_div15.resize(SZ)
	for i in range(SZ):
		_div15[i] = float(i) / 15


# scan 段（W2-07）：纯整数 —— 18³ 填充 + 邻 opaque=1 剔除 + decor 判定（pal_solid=0 且邻 id=0）
# + 每面 4 角 AO 三邻计数；遍历序 y→z→x→f 与记录序即 emit() 写序。
# 面记录 u32 LE = x | y<<4 | z<<8 | f<<12 | ao0<<15 | ao1<<17 | ao2<<19 | ao3<<21 | decor<<23
#（ao = 该角 pad[npq+ou]+pad[npq+ov]+pad[npq+ou+ov] ∈ 0..3；decor = 非 solid 且邻为空气）。
static func scan(vox: PackedByteArray, pal_opaque: PackedByteArray, pal_solid: PackedByteArray, border: Array) -> PackedInt32Array:
	_init_tables()
	# 18³ 填充：opaque（剔除 + AO）与 id（decor 只对空气发面；边界 id = 0 空气）
	var pad := PackedByteArray()
	var pad_id := PackedByteArray()
	pad.resize(PAD * PAD * PAD)
	pad_id.resize(PAD * PAD * PAD)
	pad.fill(1)  # 越界（含 border 平面交叠的棱 / 角格）一律实心 = 与参考实现出界口径一致
	pad_id.fill(0)
	for y in range(SZ):
		var py := P2 * (y + 1)
		var vy := SZ * SZ * y
		for z in range(SZ):
			var row := py + PAD * (z + 1)
			var vz := vy + SZ * z
			for x in range(SZ):
				var id := vox[vz + x]
				var p := row + x + 1
				pad_id[p] = id
				pad[p] = pal_opaque[id]
	# 边界 = border[f][u + 16*v]
	for v in range(SZ):
		var pyb := P2 * (v + 1)
		var vb := SZ * v
		for u in range(SZ):
			var ub := vb + u
			pad[(PAD - 1) + PAD * (u + 1) + pyb] = border[0][ub]  # +X: u=z v=y
			pad[0 + PAD * (u + 1) + pyb] = border[1][ub]  # -X
			pad[(u + 1) + PAD * (v + 1) + P2 * (PAD - 1)] = border[2][ub]  # +Y: u=x v=z
			pad[(u + 1) + PAD * (v + 1)] = border[3][ub]  # -Y
			pad[(u + 1) + PAD * (PAD - 1) + P2 * (v + 1)] = border[4][ub]  # +Z: u=x v=y
			pad[(u + 1) + P2 * (v + 1)] = border[5][ub]  # -Z
	var recs := PackedInt32Array()
	for y in range(SZ):
		var py := P2 * (y + 1)
		var vy := SZ * SZ * y
		for z in range(SZ):
			var row := py + PAD * (z + 1)
			var vz := vy + SZ * z
			for x in range(SZ):
				var id := vox[vz + x]
				if id == 0:
					continue
				var sol := pal_solid[id] == 1
				var p := row + x + 1
				for f in range(6):
					var fb := f * 26
					var npq := p + _ft[fb]
					if pad[npq] == 1:
						continue
					if not sol and pad_id[npq] != 0:
						continue
					var us := _ft[fb + 4]
					var vs := _ft[fb + 5]
					var rec := x | y << 4 | z << 8 | f << 12
					if not sol:
						rec |= 1 << 23
					for k in range(4):
						var cb := fb + 6 + k * 5
						var cu: int = _ft[cb + 3]
						var cv: int = _ft[cb + 4]
						var ou := (cu * 2 - 1) * us
						var ov := (cv * 2 - 1) * vs
						var s := pad[npq + ou]
						s += pad[npq + ov]
						s += pad[npq + ou + ov]
						rec |= s << (15 + k * 2)
					recs.append(rec)
	return recs


# emit 段（W2-07）：浮点格式化单处 —— 预分配 + 下标写 + UV / 光 / AO / tint；
# bl / sky / id 自取自 vox / sky / block（W5-01：光照改邻格采样 —— 面朝向邻格的 (sky, block)；
# 邻格在区段内取数组偏移，越界取 sky_border / block_border[f·256 + u + 16·v]，u/v 轴向同 scan border）；
# AO / 位置 / 面向自取自面记录；记录序 = scan() 遍历序。
static func emit(recs: PackedInt32Array, vox: PackedByteArray, pal_tint: PackedByteArray, pal_cell: Array, sky: PackedByteArray, block: PackedByteArray, sky_border: Array, block_border: Array, pal_cross: PackedByteArray = PackedByteArray()) -> Dictionary:
	_init_tables()
	var n := recs.size()
	var sf := 0
	var df := 0
	# 票 W10-01 D8：render_kind = cross 的格不按 scan 面记录出（scan 只知实心性，桥只走 cube 路径，
	# cross 由 GDScript 侧补）——每格 4 quad（两条对角 × 正反面）= 16 顶点 / 24 索引入 decor surface
	var cross_cells := {}
	var has_cross := pal_cross.size() > 0
	for rec in recs:
		if has_cross:
			var ccx := rec & 15
			var ccy := (rec >> 4) & 15
			var ccz := (rec >> 8) & 15
			var ci := ccx + SZ * (ccz + SZ * ccy)
			if pal_cross[vox[ci]] == 1:
				cross_cells[ci] = true
				continue
		if rec & (1 << 23):
			df += 1
		else:
			sf += 1
	var ncross := cross_cells.size()
	# 预分配 + 下标写
	var sv := PackedVector3Array()
	sv.resize(sf * 4)
	var sn := PackedVector3Array()
	sn.resize(sf * 4)
	var scol := PackedColorArray()
	scol.resize(sf * 4)
	var suv := PackedVector2Array()
	suv.resize(sf * 4)
	var sidx := PackedInt32Array()
	sidx.resize(sf * 6)
	var dv := PackedVector3Array()
	dv.resize(df * 4 + ncross * 16)
	var dn := PackedVector3Array()
	dn.resize(df * 4 + ncross * 16)
	var dcol := PackedColorArray()
	dcol.resize(df * 4 + ncross * 16)
	var duv := PackedVector2Array()
	duv.resize(df * 4 + ncross * 16)
	var didx := PackedInt32Array()
	didx.resize(df * 6 + ncross * 4 * 6)
	var w := 0
	var icur := 0
	var dw := 0
	var dicur := 0
	for rec in recs:
		var x := rec & 15
		var y := (rec >> 4) & 15
		var z := (rec >> 8) & 15
		var f := (rec >> 12) & 7
		var decor := rec & (1 << 23)
		var i := x + SZ * (z + SZ * y)
		var id := vox[i]
		if cross_cells.has(i):
			continue  # D8：cross 格面记录跳过，几何由下方 cross 段写
		var cell: int = pal_cell[id][f]
		if cell < 0:  # 缺省图集格 → 0（与拆分前 cells 派生一致）
			cell = 0
		var cu_px := (cell % CELL_PX) * CELL_PX
		var cv_px := (cell / CELL_PX) * CELL_PX
		var tint := float(pal_tint[id])
		var fb := f * 26
		var us := _ft[fb + 4]
		var vs := _ft[fb + 5]
		var nrm := Vector3(_ft[fb + 1], _ft[fb + 2], _ft[fb + 3])
		# W5-01 邻格采样：面光 = 面朝向邻格的 (block, sky)；区段内取偏移，越界取光照 border
		#（越界分支按面法线分量选 u/v 轴向；u/v 取邻格坐标）
		var nnx: int = _ft[fb + 1]
		var nny: int = _ft[fb + 2]
		var nx := x + nnx
		var ny := y + nny
		var nz := z + _ft[fb + 3]
		var bl: float
		var skl: float
		if nx >= 0 and nx < SZ and ny >= 0 and ny < SZ and nz >= 0 and nz < SZ:
			var ni := nx + SZ * (nz + SZ * ny)
			bl = _div15[block[ni]]
			skl = _div15[sky[ni]]
		else:
			# ±X：u = z, v = y；±Y：u = x, v = z；±Z：u = x, v = y（与 scan 的 border 布局同）
			var u: int
			var v: int
			if nnx != 0:
				u = nz
				v = ny
			elif nny != 0:
				u = nx
				v = nz
			else:
				u = nx
				v = ny
			var bi := u + 16 * v
			bl = _div15[block_border[f][bi]]
			skl = _div15[sky_border[f][bi]]
		if decor == 0:
			var base := w
			for k in range(4):
				var cb := fb + 6 + k * 5
				var cu := _ft[cb + 3]
				var cv := _ft[cb + 4]
				var s := (rec >> (15 + k * 2)) & 3
				sv[w] = Vector3(x + _ft[cb], y + _ft[cb + 1], z + _ft[cb + 2])
				sn[w] = nrm
				scol[w] = Color(bl, skl, 1.0 - AO_STEP * float(s * 2), tint)
				suv[w] = Vector2((cu_px + 0.5 + cu * (CELL_PX - 1)) * INV_ATLAS, (cv_px + 0.5 + cv * (CELL_PX - 1)) * INV_ATLAS)
				w += 1
			sidx[icur] = base
			sidx[icur + 1] = base + 3
			sidx[icur + 2] = base + 2
			sidx[icur + 3] = base
			sidx[icur + 4] = base + 2
			sidx[icur + 5] = base + 1
			icur += 6
		else:
			var base := dw
			for k in range(4):
				var cb := fb + 6 + k * 5
				var cu := _ft[cb + 3]
				var cv := _ft[cb + 4]
				var s := (rec >> (15 + k * 2)) & 3
				dv[dw] = Vector3(x + _ft[cb], y + _ft[cb + 1], z + _ft[cb + 2])
				dn[dw] = nrm
				dcol[dw] = Color(bl, skl, 1.0 - AO_STEP * float(s * 2), tint)
				duv[dw] = Vector2((cu_px + 0.5 + cu * (CELL_PX - 1)) * INV_ATLAS, (cv_px + 0.5 + cv * (CELL_PX - 1)) * INV_ATLAS)
				dw += 1
			didx[dicur] = base
			didx[dicur + 1] = base + 3
			didx[dicur + 2] = base + 2
			didx[dicur + 3] = base
			didx[dicur + 4] = base + 2
			didx[dicur + 5] = base + 1
			dicur += 6
	# D8 cross：单元内两条对角面 (0.146..0.854) × 正反面；UV 全贴图、顶点色 = 所在格 (block, sky) 光、
	# NORMAL 取面法线、无 AO（b 通道恒 1）、不参与面剔除（不写邻格遮挡）
	var dvt := df * 4
	var dit := df * 6
	var lo := CROSS_INSET
	var hi := 1.0 - CROSS_INSET
	var uvs := [Vector2(0, 1), Vector2(1, 1), Vector2(1, 0), Vector2(0, 0)]
	for ci_v: int in cross_cells:
		var cx := ci_v % SZ
		var cyy := (ci_v / SZ) % SZ
		var czz := ci_v / (SZ * SZ)
		var pid := vox[ci_v]
		var xcell: int = pal_cell[pid][0]
		if xcell < 0:  # 缺省图集格 → 0（同面记录口径）
			xcell = 0
		var cu_px := (xcell % CELL_PX) * CELL_PX
		var cv_px := (xcell / CELL_PX) * CELL_PX
		var xtint := float(pal_tint[pid])
		var xbl := _div15[block[ci_v]]
		var xskl := _div15[sky[ci_v]]
		var diags := [
			[Vector3(cx + lo, cyy, czz + lo), Vector3(cx + hi, cyy, czz + hi), Vector3(1, 0, -1).normalized()],
			[Vector3(cx + hi, cyy, czz + lo), Vector3(cx + lo, cyy, czz + hi), Vector3(1, 0, 1).normalized()],
		]
		for dg: Array in diags:
			var a: Vector3 = dg[0]
			var b: Vector3 = dg[1]
			var nm: Vector3 = dg[2]
			var base := dvt
			dv[base] = a
			dv[base + 1] = b
			dv[base + 2] = b + Vector3(0, 1, 0)
			dv[base + 3] = a + Vector3(0, 1, 0)
			dv[base + 4] = a
			dv[base + 5] = b
			dv[base + 6] = b + Vector3(0, 1, 0)
			dv[base + 7] = a + Vector3(0, 1, 0)
			for k in range(8):
				dn[base + k] = nm if k < 4 else -nm
				dcol[base + k] = Color(xbl, xskl, 1.0, xtint)
				var uv: Vector2 = uvs[k % 4]
				duv[base + k] = Vector2(
					(cu_px + 0.5 + uv.x * (CELL_PX - 1)) * INV_ATLAS,
					(cv_px + 0.5 + uv.y * (CELL_PX - 1)) * INV_ATLAS)
			# 正面绕序 cross·n < 0（Godot 正面 = 顺时针），背面反绕
			var front_idx := [0, 2, 3, 0, 1, 2]
			var back_idx := [4, 7, 6, 4, 6, 5]
			for k in range(6):
				didx[dit + k] = base + front_idx[k]
				didx[dit + 6 + k] = base + back_idx[k]
			dit += 6 * 2
			dvt += 8
	var solid := Array()
	solid.resize(Mesh.ARRAY_MAX)
	solid[Mesh.ARRAY_VERTEX] = sv
	solid[Mesh.ARRAY_NORMAL] = sn
	solid[Mesh.ARRAY_COLOR] = scol
	solid[Mesh.ARRAY_TEX_UV] = suv
	solid[Mesh.ARRAY_INDEX] = sidx
	var decor_arr := Array()
	decor_arr.resize(Mesh.ARRAY_MAX)
	decor_arr[Mesh.ARRAY_VERTEX] = dv
	decor_arr[Mesh.ARRAY_NORMAL] = dn
	decor_arr[Mesh.ARRAY_COLOR] = dcol
	decor_arr[Mesh.ARRAY_TEX_UV] = duv
	decor_arr[Mesh.ARRAY_INDEX] = didx
	return {"solid": solid, "decor": decor_arr, "faces": sf + df + ncross * 4}


# 主入口：vox[i] = 调色板索引（i = x + 16*(z + 16*y)）；border = 6 张 PackedByteArray(256)；
# sky_border / block_border 同布局（W5-01 邻格采样的越界光照）；
# pal_cross = 调色板 render_kind 标记（1 = cross，票 W10-01 D8；空 = 全 cube，输出与旧口径逐字节相同）。
# W2-07 拆分后 = emit(scan(...))；输出与拆分前逐顶点相等（golden 由 tools/bridge_fixture.gd 落档）。
static func build(vox: PackedByteArray, pal_opaque: PackedByteArray, pal_solid: PackedByteArray, pal_tint: PackedByteArray, pal_cell: Array, sky: PackedByteArray, block: PackedByteArray, border: Array, sky_border: Array, block_border: Array, pal_cross: PackedByteArray = PackedByteArray()) -> Dictionary:
	return emit(scan(vox, pal_opaque, pal_solid, border), vox, pal_tint, pal_cell, sky, block, sky_border, block_border, pal_cross)
