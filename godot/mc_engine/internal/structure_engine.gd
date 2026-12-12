extends RefCounted

const _CHUNK_BITS: int = 4
const _CHUNK_EDGE: int = 15

static func grid_start(world_seed: int, cell: Vector2i, spacing: int, separation: int,
		salt: int) -> Vector2i:
	if spacing <= 0:
		return Vector2i(cell.x * spacing, cell.y * spacing)
	var span := clampi(spacing - separation, 1, spacing)
	var h := hash([world_seed, cell.x, cell.y, salt])
	return Vector2i(cell.x * spacing + posmod(h, span), cell.y * spacing + posmod(hash([h]), span))

static func nearby_starts(world_seed: int, chunk_pos: Vector2i, spacing: int, separation: int,
		salt: int, reach: int = 1) -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	if spacing <= 0:
		return out
	var bx := _floor_div(chunk_pos.x, spacing)
	var bz := _floor_div(chunk_pos.y, spacing)
	for dcx in range(-reach, reach + 1):
		for dcz in range(-reach, reach + 1):
			out.append(grid_start(world_seed, Vector2i(bx + dcx, bz + dcz), spacing, separation,
				salt))
	return out

static func clip_box(min_p: Vector3i, max_p: Vector3i, chunk_pos: Vector2i) -> Dictionary:
	var x0: int = maxi(min_p.x, chunk_pos.x << _CHUNK_BITS)
	var x1: int = mini(max_p.x, (chunk_pos.x << _CHUNK_BITS) + _CHUNK_EDGE)
	var z0: int = maxi(min_p.z, chunk_pos.y << _CHUNK_BITS)
	var z1: int = mini(max_p.z, (chunk_pos.y << _CHUNK_BITS) + _CHUNK_EDGE)
	if x0 > x1 or z0 > z1:
		return {"hit": false, "min": Vector3i.ZERO, "max": Vector3i.ZERO}
	return {"hit": true, "min": Vector3i(x0, min_p.y, z0), "max": Vector3i(x1, max_p.y, z1)}

@warning_ignore("integer_division")
static func _floor_div(v: int, m: int) -> int:
	var q := v / m
	if v % m != 0 and (v < 0) != (m < 0):
		q -= 1
	return q
