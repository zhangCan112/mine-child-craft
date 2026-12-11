extends RefCounted

const SZ := 16
const PAD := 18
const P2 := PAD * PAD

const ATLAS_PX := 256
const ATLAS_GRID := 16
const CELL_PX := 16
const INV_ATLAS := 1.0 / ATLAS_PX

const UV_FLIP_V := [true, true, false, false, true, true]
const UV_FLIP_U := [true, false, false, false, false, true]

const FACE_SLOT := [&"side", &"side", &"top", &"bottom", &"side", &"side"]

const AO_STEP := 0.2
const CROSS_INSET := 0.146

const _BOX_INSET := 1.0 / float(CELL_PX)
const _BOX_TOP := float(CELL_PX - 1) / float(CELL_PX)
const _BOX_SPAN := float(CELL_PX - 2)

const TINT_KIND_SCALE := 8.0

const FLUID_SIDE_V_LO := 1.0 / 9.0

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

static func face_cells(def_id: StringName, cross: bool, atlas_map: Dictionary, grid: int = ATLAS_GRID) -> PackedInt32Array:
	var g := maxi(grid, 1)
	var placeholder := absi(hash(String(def_id))) % (g * g)
	var entry_v: Variant = atlas_map.get(def_id, atlas_map.get(String(def_id), null))
	if not (entry_v is Dictionary):
		return PackedInt32Array([placeholder, placeholder, placeholder, placeholder, placeholder, placeholder])
	var entry: Dictionary = entry_v
	var size := float(ATLAS_PX)
	var meta_v: Variant = atlas_map.get("_meta", null)
	if meta_v is Dictionary and (meta_v as Dictionary).has("size"):
		size = float(meta_v["size"])
	var slot_cell := func(slot: StringName) -> int:
		var rect_v: Variant = entry.get(slot, null)
		if not (rect_v is Array) or (rect_v as Array).size() < 4:
			return -1
		var rect: Array = rect_v
		var cx := int(round(float(rect[0]) * size / float(CELL_PX)))
		var cy := int(round(float(rect[1]) * size / float(CELL_PX)))
		return cx + cy * g
	if cross:
		var xc: int = slot_cell.call(&"cross")
		if xc < 0:
			xc = slot_cell.call(&"side")
		if xc < 0:
			xc = placeholder
		return PackedInt32Array([xc, xc, xc, xc, xc, xc])
	var front_c: int = slot_cell.call(&"front")
	var cells := PackedInt32Array()
	for f in range(6):
		var c: int = slot_cell.call(FACE_SLOT[f])
		if f == 5 and front_c >= 0:
			c = front_c
		cells.append(c if c >= 0 else placeholder)
	return cells

static func scan(vox: PackedByteArray, pal_opaque: PackedByteArray, pal_solid: PackedByteArray, border: Array) -> PackedInt32Array:
	_init_tables()
	var pad := PackedByteArray()
	var pad_id := PackedByteArray()
	pad.resize(PAD * PAD * PAD)
	pad_id.resize(PAD * PAD * PAD)
	pad.fill(1)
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
	for v in range(SZ):
		var pyb := P2 * (v + 1)
		var vb := SZ * v
		for u in range(SZ):
			var ub := vb + u
			pad[(PAD - 1) + PAD * (u + 1) + pyb] = border[0][ub]
			pad[0 + PAD * (u + 1) + pyb] = border[1][ub]
			pad[(u + 1) + PAD * (v + 1) + P2 * (PAD - 1)] = border[2][ub]
			pad[(u + 1) + PAD * (v + 1)] = border[3][ub]
			pad[(u + 1) + PAD * (PAD - 1) + P2 * (v + 1)] = border[4][ub]
			pad[(u + 1) + P2 * (v + 1)] = border[5][ub]
	for t in range(PAD):
		for ei in [0, PAD - 1]:
			for ej in [0, PAD - 1]:
				pad[t + PAD * ei + P2 * ej] = 0
				pad[ei + PAD * t + P2 * ej] = 0
				pad[ei + PAD * ej + P2 * t] = 0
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
				var op := pal_opaque[id]
				var sol := pal_solid[id] == 1
				var p := row + x + 1
				for f in range(6):
					var fb := f * 26
					var npq := p + _ft[fb]
					var nb := pad[npq]
					if nb != 0 and nb != 3 and op != 3 and not (op == 2 and nb == 2):
						continue
					if not sol and pad_id[npq] != 0:
						continue
					var us := _ft[fb + 4]
					var vs := _ft[fb + 5]
					var rec := x | y << 4 | z << 8 | f << 12
					if not sol:
						rec |= 1 << 23
					if op == 3:
						recs.append(rec)
						continue
					for k in range(4):
						var cb := fb + 6 + k * 5
						var cu: int = _ft[cb + 3]
						var cv: int = _ft[cb + 4]
						var ou := (cu * 2 - 1) * us
						var ov := (cv * 2 - 1) * vs
						var s := _ao_occluder(pad[npq + ou])
						s += _ao_occluder(pad[npq + ov])
						s += _ao_occluder(pad[npq + ou + ov])
						rec |= s << (15 + k * 2)
					recs.append(rec)
	return recs

static func _ao_occluder(v: int) -> int:
	return 1 if v > 0 and v < 3 else 0

static func _box_pos(x: int, y: int, z: int, cx: float, cy: float, cz: float) -> Vector3:
	var px := _BOX_INSET if cx <= 0.0 else 1.0 - _BOX_INSET
	var pz := _BOX_INSET if cz <= 0.0 else 1.0 - _BOX_INSET
	var py := 0.0 if cy <= 0.0 else _BOX_TOP
	return Vector3(float(x) + px, float(y) + py, float(z) + pz)

static func _box_uv(uv: Vector2, cu_px: int, cv_px: int, inv: float) -> Vector2:
	var full := float(CELL_PX - 1)
	var fu := (uv.x / inv - float(cu_px) - 0.5) / full
	var fv := (uv.y / inv - float(cv_px) - 0.5) / full
	return Vector2((float(cu_px) + 1.0 + fu * _BOX_SPAN) * inv,
		(float(cv_px) + 1.0 + fv * _BOX_SPAN) * inv)

static func emit(recs: PackedInt32Array, vox: PackedByteArray, pal_tint: PackedByteArray, pal_cell: Array, sky: PackedByteArray, block: PackedByteArray, sky_border: Array, block_border: Array, pal_cross: PackedByteArray = PackedByteArray(), opts: Dictionary = {}) -> Dictionary:
	_init_tables()
	var grid: int = int(opts.get("atlas_grid", ATLAS_GRID))
	var inv_atlas := 1.0 / float(grid * CELL_PX)
	var tint_face: Array = opts.get("tint_face", [])
	var has_tint: bool = tint_face.size() > 0
	var fluid: PackedByteArray = opts.get("fluid", PackedByteArray())
	var partial: PackedByteArray = opts.get("partial", PackedByteArray())
	var has_partial: bool = partial.size() > 0
	var has_fluid: bool = fluid.size() > 0
	var fluid_border: Array = opts.get("fluid_border", [])
	var has_fb: bool = fluid_border.size() == 6
	var n := recs.size()
	var sf := 0
	var df := 0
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
		if has_fb and rec & (1 << 23) and _same_fluid_edge(rec, fluid_border):
			continue
		if rec & (1 << 23):
			df += 1
		else:
			sf += 1
	var ncross := cross_cells.size()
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
			continue
		if has_fb and decor and _same_fluid_edge(rec, fluid_border):
			continue
		var cell: int = pal_cell[id][f]
		if cell < 0:
			cell = 0
		var cu_px := (cell % grid) * CELL_PX
		var cv_px := (cell / grid) * CELL_PX
		var flip_u: bool = UV_FLIP_U[f]
		var flip_v: bool = UV_FLIP_V[f]
		var tint := float(pal_tint[id])
		if has_tint and id < tint_face.size():
			var tf: Variant = tint_face[id]
			if tf is PackedInt32Array and (tf as PackedInt32Array).size() == 6:
				tint = 0.0
				var kind: int = tf[f]
				if kind > 0 and kind < 8:
					tint = float(kind) / TINT_KIND_SCALE
		var v_lo := 0.0
		if has_fluid and id < fluid.size() and fluid[id] == 1 and f != 2 and f != 3:
			v_lo = FLUID_SIDE_V_LO
		var is_box: bool = has_partial and id < partial.size() and partial[id] == 1
		var fb := f * 26
		var us := _ft[fb + 4]
		var vs := _ft[fb + 5]
		var nrm := Vector3(_ft[fb + 1], _ft[fb + 2], _ft[fb + 3])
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
				var pos := Vector3(x + _ft[cb], y + _ft[cb + 1], z + _ft[cb + 2])
				if is_box:
					pos = _box_pos(x, y, z, _ft[cb], _ft[cb + 1], _ft[cb + 2])
				sv[w] = pos
				sn[w] = nrm
				scol[w] = Color(bl, skl, 1.0 - AO_STEP * float(s * 2), tint)
				suv[w] = _face_uv(cu_px, cv_px, cu, cv, flip_u, flip_v, inv_atlas, v_lo)
				if is_box:
					suv[w] = _box_uv(suv[w], cu_px, cv_px, inv_atlas)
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
				var pos := Vector3(x + _ft[cb], y + _ft[cb + 1], z + _ft[cb + 2])
				if is_box:
					pos = _box_pos(x, y, z, _ft[cb], _ft[cb + 1], _ft[cb + 2])
				dv[dw] = pos
				dn[dw] = nrm
				dcol[dw] = Color(bl, skl, 1.0 - AO_STEP * float(s * 2), tint)
				duv[dw] = _face_uv(cu_px, cv_px, cu, cv, flip_u, flip_v, inv_atlas, v_lo)
				if is_box:
					duv[dw] = _box_uv(duv[dw], cu_px, cv_px, inv_atlas)
				dw += 1
			didx[dicur] = base
			didx[dicur + 1] = base + 3
			didx[dicur + 2] = base + 2
			didx[dicur + 3] = base
			didx[dicur + 4] = base + 2
			didx[dicur + 5] = base + 1
			dicur += 6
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
		if xcell < 0:
			xcell = 0
		var cu_px := (xcell % grid) * CELL_PX
		var cv_px := (xcell / grid) * CELL_PX
		var xtint := float(pal_tint[pid])
		if has_tint and pid < tint_face.size():
			var xtf: Variant = tint_face[pid]
			if xtf is PackedInt32Array and (xtf as PackedInt32Array).size() == 6:
				xtint = 0.0
				var xkind: int = xtf[0]
				if xkind > 0 and xkind < 8:
					xtint = float(xkind) / TINT_KIND_SCALE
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
					(cu_px + 0.5 + uv.x * (CELL_PX - 1)) * inv_atlas,
					(cv_px + 0.5 + uv.y * (CELL_PX - 1)) * inv_atlas)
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

static func _same_fluid_edge(rec: int, fb: Array) -> bool:
	var x := rec & 15
	var y := (rec >> 4) & 15
	var z := (rec >> 8) & 15
	var f := (rec >> 12) & 7
	var t: PackedByteArray
	match f:
		0:
			if x != 15:
				return false
			t = fb[0]
			return t[z + 16 * y] == 1
		1:
			if x != 0:
				return false
			t = fb[1]
			return t[z + 16 * y] == 1
		4:
			if z != 15:
				return false
			t = fb[4]
			return t[x + 16 * y] == 1
		5:
			if z != 0:
				return false
			t = fb[5]
			return t[x + 16 * y] == 1
	return false

static func _face_uv(cu_px: int, cv_px: int, cu: int, cv: int, flip_u: bool, flip_v: bool, inv_atlas: float, v_lo: float = 0.0) -> Vector2:
	var fu := (1 - cu) if flip_u else cu
	var fv: float = float((1 - cv) if flip_v else cv)
	if v_lo > 0.0:
		fv = v_lo + fv * (1.0 - v_lo)
	return Vector2((cu_px + 0.5 + fu * (CELL_PX - 1)) * inv_atlas, (cv_px + 0.5 + fv * (CELL_PX - 1)) * inv_atlas)

static func build(vox: PackedByteArray, pal_opaque: PackedByteArray, pal_solid: PackedByteArray, pal_tint: PackedByteArray, pal_cell: Array, sky: PackedByteArray, block: PackedByteArray, border: Array, sky_border: Array, block_border: Array, pal_cross: PackedByteArray = PackedByteArray(), opts: Dictionary = {}) -> Dictionary:
	return emit(scan(vox, pal_opaque, pal_solid, border), vox, pal_tint, pal_cell, sky, block, sky_border, block_border, pal_cross, opts)
