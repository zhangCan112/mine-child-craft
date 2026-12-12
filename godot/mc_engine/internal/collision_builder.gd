extends RefCounted

const EDGE: int = 16
const CELLS: int = EDGE * EDGE * EDGE

static func solid_bitmap(ids: PackedByteArray, pal_solid: PackedByteArray) -> PackedByteArray:
	var out := PackedByteArray()
	out.resize(ids.size())
	for i in range(ids.size()):
		var id := ids[i]
		if id < pal_solid.size():
			out[i] = 1 if pal_solid[id] != 0 else 0
	return out

static func merge(solid: PackedByteArray) -> PackedInt32Array:
	var used := PackedByteArray()
	used.resize(solid.size())
	var n: int = EDGE
	if solid.size() != CELLS:
		var r := 0
		while (r + 1) * (r + 1) * (r + 1) <= solid.size():
			r += 1
		if r < 1 or r * r * r != solid.size():
			return PackedInt32Array()
		n = r
	return _run_merge(solid, used, n)

static func _run_merge(solid: PackedByteArray, used: PackedByteArray, n: int) -> PackedInt32Array:
	var out := PackedInt32Array()
	var nn: int = n * n
	for y in range(n):
		for z in range(n):
			var row: int = nn * y + n * z
			for x in range(n):
				var i: int = row + x
				if used[i] != 0 or solid[i] == 0:
					continue
				var sx: int = 1
				while x + sx < n and solid[i + sx] != 0 and used[i + sx] == 0:
					sx += 1
				var sz: int = 1
				while z + sz < n and _row_free(solid, used, i + sz * n, sx):
					sz += 1
				var sy: int = 1
				while y + sy < n and _slab_free(solid, used, i + sy * nn, sx, sz, n):
					sy += 1
				for yy in range(sy):
					for zz in range(sz):
						var base: int = i + yy * nn + zz * n
						for xx in range(sx):
							used[base + xx] = 1
				out.append(x)
				out.append(y)
				out.append(z)
				out.append(sx)
				out.append(sy)
				out.append(sz)
	return out

static func _row_free(solid: PackedByteArray, used: PackedByteArray, row: int, sx: int) -> bool:
	for xx in range(sx):
		var i: int = row + xx
		if solid[i] == 0 or used[i] != 0:
			return false
	return true

static func _slab_free(solid: PackedByteArray, used: PackedByteArray, base: int, sx: int, sz: int, n: int) -> bool:
	for zz in range(sz):
		if not _row_free(solid, used, base + zz * n, sx):
			return false
	return true

static func shape_count(boxes: PackedInt32Array) -> int:
	return boxes.size() / 6

static func sub_box_count(sub_boxes: PackedFloat32Array) -> int:
	return sub_boxes.size() / 6
