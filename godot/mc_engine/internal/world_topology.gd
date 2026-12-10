extends RefCounted

const _SECTION: int = 16
const _SECTIONS: int = 24
const _MIN_Y: int = -64
const _WORLD_H: int = 384
const _CELLS: int = 4096

const _CELL_INDEX_FMT: String = "i = x + 16 * (z + 16 * y)"

static func chunk_of(p: Vector3i) -> Vector2i:
	return Vector2i(p.x >> 4, p.z >> 4)

static func in_chunk(p: Vector3i) -> Vector3i:
	return Vector3i(p.x & 15, p.y, p.z & 15)

static func chunk_origin(c: Vector2i) -> Vector3i:
	return Vector3i(c.x << 4, 0, c.y << 4)

static func section_of(y: int) -> int:
	return (y + 64) >> 4

static func in_section(y: int) -> int:
	return (y + 64) & 15

static func in_world(y: int) -> bool:
	return y >= _MIN_Y and y < _MIN_Y + _WORLD_H

static func floor_pos(v: Vector3) -> Vector3i:
	return Vector3i(floori(v.x), floori(v.y), floori(v.z))

static func cell_center(p: Vector3i) -> Vector3:
	return Vector3(p) + Vector3(0.5, 0.5, 0.5)
