## world_topology.gd — internal
## 职责：区块坐标换算的唯一真源（纯静态函数、零依赖、无 class_name）
## interface: chunk_of / in_chunk / chunk_origin / section_of / in_section / in_world / floor_pos / cell_center
## 依赖: 无（仅 Godot 内建数学）
## 可测性: 纯函数，可脱离 SceneTree 单测（tests/unit/test_world_topology.gd）
## 禁止事项: 禁止在此读 Mc、禁止时间与随机；公开面只经 Mc.world.chunk_of 暴露
extends RefCounted

# 区块结构常量（T3 已按 §5.5 登记；下划线前缀：T2 禁 public/packs 引用非下划线常量）
const _SECTION: int = 16
const _SECTIONS: int = 24
const _MIN_Y: int = -64
const _WORLD_H: int = 384
const _CELLS: int = 4096

# 区段内格索引公式（与 bench_meshing / W1-01 同式，一处定义）
const _CELL_INDEX_FMT: String = "i = x + 16 * (z + 16 * y)"


static func chunk_of(p: Vector3i) -> Vector2i:
	# 算术右移即 floor 语义：-1 >> 4 == -1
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
	# 禁 int() 截断：负数 floor 才是格语义
	return Vector3i(floori(v.x), floori(v.y), floori(v.z))


static func cell_center(p: Vector3i) -> Vector3:
	return Vector3(p) + Vector3(0.5, 0.5, 0.5)
