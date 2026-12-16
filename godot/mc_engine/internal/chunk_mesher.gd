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
const FRONT_FACE := {&"north": 5, &"south": 4, &"east": 0, &"west": 1}
const STATES_KEY := &"states"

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
static var _ao_occ := PackedByteArray()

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
	_ao_occ = PackedByteArray([0, 1, 1, 0])

static func face_cells(def_id: StringName, cross: bool, atlas_map: Dictionary, grid: int = ATLAS_GRID,
		state: McBlockState = null) -> PackedInt32Array:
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
	var over := state_override(entry, state)
	var slots: Array = FACE_SLOT
	var front_face: int = 5
	if state != null:
		var axis_v: Variant = state.get_prop(&"axis")
		if axis_v is String:
			slots = _axis_slots(String(axis_v))
		var facing_v: Variant = state.get_prop(&"facing")
		if facing_v is String:
			front_face = int(FRONT_FACE.get(StringName(String(facing_v)), 5))
	var slot_cell := func(slot: StringName) -> int:
		var rect_v: Variant = over.get(slot, entry.get(slot, null))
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
		var c: int = slot_cell.call(slots[f])
		if f == front_face and front_c >= 0:
			c = front_c
		cells.append(c if c >= 0 else placeholder)
	return cells

static func _axis_slots(axis: String) -> Array:
	var slots: Array = FACE_SLOT.duplicate()
	if axis == "x":
		slots[0] = &"top"
		slots[1] = &"bottom"
		slots[2] = &"side"
		slots[3] = &"side"
	elif axis == "z":
		slots[2] = &"side"
		slots[3] = &"side"
		slots[4] = &"top"
		slots[5] = &"bottom"
	return slots

static func state_override(entry: Dictionary, state: McBlockState) -> Dictionary:
	if state == null:
		return {}
	var states_v: Variant = entry.get(STATES_KEY, null)
	if not (states_v is Dictionary):
		return {}
	var states: Dictionary = states_v
	var best: Dictionary = {}
	var best_n := 0
	for key_v: Variant in states:
		var n := _match_count(str(key_v), state)
		if n > best_n:
			var spec_v: Variant = states[key_v]
			if spec_v is Dictionary:
				best_n = n
				best = spec_v
	return best

static func _match_count(key: String, state: McBlockState) -> int:
	var n := 0
	for part: String in key.split(",", false):
		var eq := part.split("=")
		if eq.size() != 2:
			return -1
		var v: Variant = state.get_prop(StringName(eq[0]))
		if v == null or str(v) != eq[1]:
			return -1
		n += 1
	return n

static func scan(vox: PackedByteArray, pal_opaque: PackedByteArray, pal_solid: PackedByteArray, border: Array) -> PackedInt32Array:
	_init_tables()
	var pn: int = pal_opaque.size()
	var all_op1 := pn > 1
	for pi in range(1, pn):
		if pal_opaque[pi] != 1 or pal_solid[pi] != 1:
			all_op1 = false
			break
	var b0: PackedByteArray = border[0]
	var b1: PackedByteArray = border[1]
	var b2: PackedByteArray = border[2]
	var b3: PackedByteArray = border[3]
	var b4: PackedByteArray = border[4]
	var b5: PackedByteArray = border[5]
	var full_solid := false
	if all_op1 and vox.find(0) < 0:
		full_solid = true
		if b0.find(0) < 0 and b0.find(3) < 0 and b1.find(0) < 0 and b1.find(3) < 0 \
				and b2.find(0) < 0 and b2.find(3) < 0 and b3.find(0) < 0 and b3.find(3) < 0 \
				and b4.find(0) < 0 and b4.find(3) < 0 and b5.find(0) < 0 and b5.find(3) < 0:
			return PackedInt32Array()
	var pad := PackedByteArray()
	var pad_id := PackedByteArray()
	pad.resize(PAD * PAD * PAD)
	pad_id.resize(PAD * PAD * PAD)
	var layer_any := PackedByteArray()
	layer_any.resize(SZ)
	var any_vox := false
	if full_solid:
		for y in range(SZ):
			var py := P2 * (y + 1)
			var vy := SZ * SZ * y
			for z in range(SZ):
				var row := py + PAD * (z + 1) + 1
				var vz := vy + SZ * z
				for x in range(SZ):
					var p := row + x
					pad_id[p] = vox[vz + x]
					pad[p] = 1
		layer_any.fill(1)
		any_vox = true
	else:
		var air_op0 := pn > 0 and pal_opaque[0] == 0
		for y in range(SZ):
			var py := P2 * (y + 1)
			var vy := SZ * SZ * y
			var y_hit := 0
			for z in range(SZ):
				var row := py + PAD * (z + 1) + 1
				var vz := vy + SZ * z
				for x in range(SZ):
					var id := vox[vz + x]
					if id == 0:
						if not air_op0:
							pad[row + x] = pal_opaque[0]
						continue
					y_hit = 1
					var p := row + x
					pad_id[p] = id
					pad[p] = pal_opaque[id]
			layer_any[y] = y_hit
			if y_hit != 0:
				any_vox = true
	if not any_vox:
		return PackedInt32Array()
	for v in range(SZ):
		var pyb := P2 * (v + 1)
		var vb := SZ * v
		var p_top := P2 * (PAD - 1) + PAD * (v + 1) + 1
		var p_bot := PAD * (v + 1) + 1
		var p_pz := pyb + PAD * (PAD - 1) + 1
		var p_nz := pyb + 1
		for u in range(SZ):
			var ub := vb + u
			var pu := PAD * (u + 1) + pyb
			pad[(PAD - 1) + pu] = b0[ub]
			pad[pu] = b1[ub]
			pad[p_top + u] = b2[ub]
			pad[p_bot + u] = b3[ub]
			pad[p_pz + u] = b4[ub]
			pad[p_nz + u] = b5[ub]
	var ft := _ft
	var occ := _ao_occ
	var recs := PackedInt32Array()
	for y in range(SZ):
		if layer_any[y] == 0:
			continue
		var py := P2 * (y + 1)
		var vy := SZ * SZ * y
		var y_edge := y == 0 or y == SZ - 1
		for z in range(SZ):
			var row := py + PAD * (z + 1) + 1
			var vz := vy + SZ * z
			var shell_row := full_solid and not y_edge and z > 0 and z < SZ - 1
			var x: int = 0
			while x < SZ:
				var id := vox[vz + x]
				if id != 0:
					var op := pal_opaque[id]
					var p := row + x
					if op == 1 and pad[p + 1] == 1 and pad[p - 1] == 1 \
							and pad[p + P2] == 1 and pad[p - P2] == 1 \
							and pad[p + PAD] == 1 and pad[p - PAD] == 1:
						x = SZ - 1 if (shell_row and x == 0) else x + 1
						continue
					var sol := pal_solid[id] == 1
					var rec_base := x | (y << 4) | (z << 8)
					if not sol:
						rec_base |= 1 << 23
					for f in range(6):
						var fb := f * 26
						var npq := p + ft[fb]
						var nb := pad[npq]
						if nb != 0 and nb != 3 and op != 3 and not (op == 2 and nb == 2):
							continue
						if not sol and pad_id[npq] != 0:
							continue
						var rec := rec_base | (f << 12)
						if op == 3:
							recs.append(rec)
							continue
						var us := ft[fb + 4]
						var vs := ft[fb + 5]
						for k in range(4):
							var cb := fb + 6 + k * 5
							var ou := (ft[cb + 3] * 2 - 1) * us
							var ov := (ft[cb + 4] * 2 - 1) * vs
							var s := occ[pad[npq + ou]] + occ[pad[npq + ov]] + occ[pad[npq + ou + ov]]
							rec |= s << (15 + k * 2)
						recs.append(rec)
				x = SZ - 1 if (shell_row and x == 0) else x + 1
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
	var n := recs.size()
	if n == 0:
		var e_s := Array()
		e_s.resize(Mesh.ARRAY_MAX)
		e_s[Mesh.ARRAY_VERTEX] = PackedVector3Array()
		e_s[Mesh.ARRAY_NORMAL] = PackedVector3Array()
		e_s[Mesh.ARRAY_COLOR] = PackedColorArray()
		e_s[Mesh.ARRAY_TEX_UV] = PackedVector2Array()
		e_s[Mesh.ARRAY_INDEX] = PackedInt32Array()
		var e_d := Array()
		e_d.resize(Mesh.ARRAY_MAX)
		e_d[Mesh.ARRAY_VERTEX] = PackedVector3Array()
		e_d[Mesh.ARRAY_NORMAL] = PackedVector3Array()
		e_d[Mesh.ARRAY_COLOR] = PackedColorArray()
		e_d[Mesh.ARRAY_TEX_UV] = PackedVector2Array()
		e_d[Mesh.ARRAY_INDEX] = PackedInt32Array()
		return {"solid": e_s, "decor": e_d, "faces": 0}
	var grid: int = int(opts.get("atlas_grid", ATLAS_GRID))
	var inv_atlas := 1.0 / float(grid * CELL_PX)
	var tint_face: Array = opts.get("tint_face", [])
	var has_tint: bool = tint_face.size() > 0
	var fluid: PackedByteArray = opts.get("fluid", PackedByteArray())
	var partial: PackedByteArray = opts.get("partial", PackedByteArray())
	var has_partial: bool = partial.size() > 0 and partial.find(1) >= 0
	var has_fluid: bool = fluid.size() > 0 and fluid.find(1) >= 0
	var fluid_border: Array = opts.get("fluid_border", [])
	var has_fb: bool = fluid_border.size() == 6
	var sf := 0
	var df := 0
	var cross_cells := {}
	var has_cross := pal_cross.size() > 0 and pal_cross.find(1) >= 0
	var mask_decor := 1 << 23
	for rec in recs:
		if has_cross:
			var ccx := rec & 15
			var ccy := (rec >> 4) & 15
			var ccz := (rec >> 8) & 15
			var ci := ccx + SZ * (ccz + SZ * ccy)
			if pal_cross[vox[ci]] == 1:
				cross_cells[ci] = true
				continue
		if has_fb and (rec & mask_decor) != 0 and _same_fluid_edge(rec, fluid_border):
			continue
		if (rec & mask_decor) != 0:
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
	var ft := _ft
	var div15 := _div15
	var uv_span := float(CELL_PX - 1)
	var w := 0
	var icur := 0
	var dw := 0
	var dicur := 0
	for rec in recs:
		var x := rec & 15
		var y := (rec >> 4) & 15
		var z := (rec >> 8) & 15
		var f := (rec >> 12) & 7
		var decor := rec & mask_decor
		var i := x + SZ * (z + SZ * y)
		var id := vox[i]
		if ncross > 0 and cross_cells.has(i):
			continue
		if has_fb and decor != 0 and _same_fluid_edge(rec, fluid_border):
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
				var kind: int = (tf as PackedInt32Array)[f]
				if kind > 0 and kind < 8:
					tint = float(kind) / TINT_KIND_SCALE
		var v_lo := 0.0
		if has_fluid and id < fluid.size() and fluid[id] == 1 and f != 2 and f != 3:
			v_lo = FLUID_SIDE_V_LO
		var is_box: bool = has_partial and id < partial.size() and partial[id] == 1
		var fb := f * 26
		var nnx: int = ft[fb + 1]
		var nny: int = ft[fb + 2]
		var nnz: int = ft[fb + 3]
		var nrm := Vector3(nnx, nny, nnz)
		var nx := x + nnx
		var ny := y + nny
		var nz := z + nnz
		var bl: float
		var skl: float
		if nx >= 0 and nx < SZ and ny >= 0 and ny < SZ and nz >= 0 and nz < SZ:
			var ni := nx + SZ * (nz + SZ * ny)
			bl = div15[block[ni]]
			skl = div15[sky[ni]]
		else:
			var bu: int = nz if nnx != 0 else nx
			var bv: int = nz if nny != 0 else ny
			var bi := bu + 16 * bv
			bl = div15[block_border[f][bi]]
			skl = div15[sky_border[f][bi]]
		var u0_f := (float(cu_px) + 0.5) * inv_atlas
		var u1_f := (float(cu_px) + 0.5 + uv_span) * inv_atlas
		var fv0 := v_lo if v_lo > 0.0 else 0.0
		var v0_f := (float(cv_px) + 0.5 + fv0 * uv_span) * inv_atlas
		var v1_f := (float(cv_px) + 0.5 + uv_span) * inv_atlas
		var u_lo := u1_f if flip_u else u0_f
		var u_hi := u0_f if flip_u else u1_f
		var v_a := v1_f if flip_v else v0_f
		var v_b := v0_f if flip_v else v1_f
		if decor == 0:
			var base := w
			for k in range(4):
				var cb := fb + 6 + k * 5
				var cu := ft[cb + 3]
				var cv := ft[cb + 4]
				var s := (rec >> (15 + k * 2)) & 3
				var pos := _box_pos(x, y, z, ft[cb], ft[cb + 1], ft[cb + 2]) if is_box \
					else Vector3(x + ft[cb], y + ft[cb + 1], z + ft[cb + 2])
				var uv_v := Vector2(u_lo if cu == 0 else u_hi, v_a if cv == 0 else v_b)
				if is_box:
					uv_v = _box_uv(uv_v, cu_px, cv_px, inv_atlas)
				sv[w] = pos
				sn[w] = nrm
				scol[w] = Color(bl, skl, 1.0 - AO_STEP * float(s * 2), tint)
				suv[w] = uv_v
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
				var cu := ft[cb + 3]
				var cv := ft[cb + 4]
				var s := (rec >> (15 + k * 2)) & 3
				var pos := _box_pos(x, y, z, ft[cb], ft[cb + 1], ft[cb + 2]) if is_box \
					else Vector3(x + ft[cb], y + ft[cb + 1], z + ft[cb + 2])
				var uv_v := Vector2(u_lo if cu == 0 else u_hi, v_a if cv == 0 else v_b)
				if is_box:
					uv_v = _box_uv(uv_v, cu_px, cv_px, inv_atlas)
				dv[dw] = pos
				dn[dw] = nrm
				dcol[dw] = Color(bl, skl, 1.0 - AO_STEP * float(s * 2), tint)
				duv[dw] = uv_v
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
		var czz := (ci_v / SZ) % SZ
		var cyy := ci_v / (SZ * SZ)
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
				var xkind: int = (xtf as PackedInt32Array)[0]
				if xkind > 0 and xkind < 8:
					xtint = float(xkind) / TINT_KIND_SCALE
		var xbl := div15[block[ci_v]]
		var xskl := div15[sky[ci_v]]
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
					(cu_px + 0.5 + uv.x * uv_span) * inv_atlas,
					(cv_px + 0.5 + uv.y * uv_span) * inv_atlas)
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
