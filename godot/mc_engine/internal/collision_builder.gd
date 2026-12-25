extends RefCounted

const EDGE: int = 16
const CELLS: int = EDGE * EDGE * EDGE

static func solid_bitmap(ids: PackedByteArray, pal_solid: PackedByteArray) -> PackedByteArray:
	var out := PackedByteArray()
	var n: int = ids.size()
	out.resize(n)
	var ps_n: int = pal_solid.size()
	if ps_n == 0 or n == 0:
		return out
	var any_solid := false
	var all_nonzero_solid := pal_solid[0] == 0
	for p in range(ps_n):
		if pal_solid[p] != 0:
			any_solid = true
		elif p > 0:
			all_nonzero_solid = false
	if not any_solid:
		return out
	if all_nonzero_solid and ids.find(0) < 0:
		out.fill(1)
		return out
	var ps_norm := PackedByteArray()
	ps_norm.resize(ps_n)
	for p in range(ps_n):
		ps_norm[p] = 1 if pal_solid[p] != 0 else 0
	if ps_n >= EDGE * EDGE:
		for i in range(n):
			out[i] = ps_norm[ids[i]]
	else:
		for i in range(n):
			var id := ids[i]
			if id < ps_n:
				out[i] = ps_norm[id]
	return out

static func merge(solid: PackedByteArray) -> PackedInt32Array:
	var n_cells: int = solid.size()
	if n_cells == 0:
		return PackedInt32Array()
	var n: int = EDGE
	if n_cells != CELLS:
		var r := 0
		while (r + 1) * (r + 1) * (r + 1) <= n_cells:
			r += 1
		if r < 1 or r * r * r != n_cells:
			return PackedInt32Array()
		n = r
	if solid.find(1) < 0:
		var has_any := false
		for v in solid:
			if v != 0:
				has_any = true
				break
		if not has_any:
			return PackedInt32Array()
	if solid.find(0) < 0:
		return PackedInt32Array([0, 0, 0, n, n, n])
	var used := PackedByteArray()
	used.resize(n_cells)
	return _run_merge(solid, used, n)

static func _run_merge(solid: PackedByteArray, used: PackedByteArray, n: int) -> PackedInt32Array:
	var out := PackedInt32Array()
	var nn: int = n * n
	for y in range(n):
		var y_base: int = nn * y
		for z in range(n):
			var row: int = y_base + n * z
			var x: int = 0
			while x < n:
				var i: int = row + x
				if used[i] != 0 or solid[i] == 0:
					x += 1
					continue
				var sx: int = 1
				while x + sx < n and solid[i + sx] != 0 and used[i + sx] == 0:
					sx += 1
				var sz: int = 1
				while z + sz < n:
					var rbase: int = i + sz * n
					var ok_z := true
					for xx in range(sx):
						var k: int = rbase + xx
						if solid[k] == 0 or used[k] != 0:
							ok_z = false
							break
					if not ok_z:
						break
					sz += 1
				var sy: int = 1
				while y + sy < n:
					var sbase: int = i + sy * nn
					var ok_y := true
					for zz in range(sz):
						var rbase2: int = sbase + zz * n
						for xx in range(sx):
							var k2: int = rbase2 + xx
							if solid[k2] == 0 or used[k2] != 0:
								ok_y = false
								break
						if not ok_y:
							break
					if not ok_y:
						break
					sy += 1
				for yy in range(sy):
					var yoff: int = i + yy * nn
					for zz in range(sz):
						var base: int = yoff + zz * n
						for xx in range(sx):
							used[base + xx] = 1
				out.append(x)
				out.append(y)
				out.append(z)
				out.append(sx)
				out.append(sy)
				out.append(sz)
				x += sx
	return out

static func shape_count(boxes: PackedInt32Array) -> int:
	return boxes.size() / 6

static func sub_box_count(sub_boxes: PackedFloat32Array) -> int:
	return sub_boxes.size() / 6
