## chunk_mesher.gd — internal
## 职责：16³ 区段网格器正式实现 —— 18³ 填充体素 + 平铺面表 + 预分配下标写；solid / decor 双
##       surface（邻 opaque=1 剔除；decor 只对空气发面）；与 W0-06 参考网格器逐顶点相等（cross·n < 0）。
## interface: static build(vox, pal_opaque, pal_solid, pal_tint, pal_cell, sky, block, border) -> {"solid": Array, "decor": Array, "faces": int}
## 依赖：无（仅 Godot 原生 Packed*Array / Color / Vector3 / Mesh 常量）。
## 可测性：纯函数、无场景依赖；tests/unit/test_chunk_mesher_contract.gd + tools/bench_meshing.gd。
extends RefCounted

const SZ := 16
const PAD := 18
const P2 := PAD * PAD  # padded y 步长
# 面序 +X −X +Y −Y +Z −Z；border[f] 的 u/v 轴向：±X u=z v=y / ±Y u=x v=z / ±Z u=x v=y
const ATLAS_PX := 256  # t3:allow 图集结构常量（16×16 格 ×16px，§5.5 登记）
const CELL_PX := 16
const INV_ATLAS := 1.0 / ATLAS_PX
const AO_STEP := 0.2  # t3:allow AO 结构系数（与参考网格器 1 - 0.2*s 一致，s = 2×三邻固体数）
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


# 主入口：vox[i] = 调色板索引（i = x + 16*(z + 16*y)）；border = 6 张 PackedByteArray(256)。
static func build(vox: PackedByteArray, pal_opaque: PackedByteArray, pal_solid: PackedByteArray, pal_tint: PackedByteArray, pal_cell: Array, sky: PackedByteArray, block: PackedByteArray, border: Array) -> Dictionary:
	_init_tables()
	var np := pal_opaque.size()
	# 调色板派生：平铺图集格（-1 缺省格 → 0）与 tint 浮点表（每 def 一次）
	var cells := PackedInt32Array()
	cells.resize(np * 6)
	var tint_tab := PackedFloat32Array()
	tint_tab.resize(np)
	for i in range(np):
		tint_tab[i] = float(pal_tint[i])
		var pc: PackedInt32Array = pal_cell[i]
		if pc.size() == 6:
			for f in range(6):
				var c := pc[f]
				cells[i * 6 + f] = c if c >= 0 else 0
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
	# 面计数（第一遍只做剔除判断）
	var sf := 0
	var df := 0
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
					var npq := p + _ft[f * 26]
					if pad[npq] == 1:
						continue
					if sol:
						sf += 1
					elif pad_id[npq] == 0:  # decor（流体/cross）只对空气发面
						df += 1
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
	dv.resize(df * 4)
	var dn := PackedVector3Array()
	dn.resize(df * 4)
	var dcol := PackedColorArray()
	dcol.resize(df * 4)
	var duv := PackedVector2Array()
	duv.resize(df * 4)
	var didx := PackedInt32Array()
	didx.resize(df * 6)
	var w := 0
	var icur := 0
	var dw := 0
	var dicur := 0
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
					var cell := cells[id * 6 + f]
					var cu_px := (cell % CELL_PX) * CELL_PX
					var cv_px := (cell / CELL_PX) * CELL_PX
					var bl := _div15[block[vz + x]]
					var skl := _div15[sky[vz + x]]
					var tint := tint_tab[id]
					var us := _ft[fb + 4]
					var vs := _ft[fb + 5]
					var nrm := Vector3(_ft[fb + 1], _ft[fb + 2], _ft[fb + 3])
					if sol:
						var base := w
						for k in range(4):
							var cb := fb + 6 + k * 5
							var cu := _ft[cb + 3]
							var cv := _ft[cb + 4]
							sv[w] = Vector3(x + _ft[cb], y + _ft[cb + 1], z + _ft[cb + 2])
							sn[w] = nrm
							# AO：与参考网格器同式 s = 2×三邻固体数（参考实现三邻重复计数）
							var ou := (cu * 2 - 1) * us
							var ov := (cv * 2 - 1) * vs
							var s := pad[npq + ou]
							s += pad[npq + ov]
							s += pad[npq + ou + ov]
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
							dv[dw] = Vector3(x + _ft[cb], y + _ft[cb + 1], z + _ft[cb + 2])
							dn[dw] = nrm
							var ou := (cu * 2 - 1) * us
							var ov := (cv * 2 - 1) * vs
							var s := pad[npq + ou]
							s += pad[npq + ov]
							s += pad[npq + ou + ov]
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
	var solid := Array()
	solid.resize(Mesh.ARRAY_MAX)
	solid[Mesh.ARRAY_VERTEX] = sv
	solid[Mesh.ARRAY_NORMAL] = sn
	solid[Mesh.ARRAY_COLOR] = scol
	solid[Mesh.ARRAY_TEX_UV] = suv
	solid[Mesh.ARRAY_INDEX] = sidx
	var decor := Array()
	decor.resize(Mesh.ARRAY_MAX)
	decor[Mesh.ARRAY_VERTEX] = dv
	decor[Mesh.ARRAY_NORMAL] = dn
	decor[Mesh.ARRAY_COLOR] = dcol
	decor[Mesh.ARRAY_TEX_UV] = duv
	decor[Mesh.ARRAY_INDEX] = didx
	return {"solid": solid, "decor": decor, "faces": sf + df}
