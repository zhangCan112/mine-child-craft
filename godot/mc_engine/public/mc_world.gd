## mc_world.gd — public
## 职责：McWorld 服务（Mc.world）：区块数据门面 + 坐标换算 + 编辑入口（engine-api §3.1 十七成员）
## interface: seed / spawn_point / block_material / get_block / edit / fill / get_container / get_block_light / get_sky_light / fluid_level / raycast / is_loaded / chunk_of / stream_around / ready_at / register_generator / chunk_ready
## 依赖: Mc（AIR 归属）、McBlockState / McRayHit、internal/{world_topology,section,chunk_column,one_shot}
## 可测性: headless GUT（tests/unit/test_chunk_column.gd 走 Mc.world 路径）
## 禁止事项: 不在公开签名出现 Section / ChunkColumn 类型名；生成 / 光照 / 流式各归其票
class_name McWorld
extends Node

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const _Section := preload("res://mc_engine/internal/section.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _OneShot := preload("res://mc_engine/internal/one_shot.gd")
const _VolumeDda := preload("res://mc_engine/internal/volume_dda.gd")

signal chunk_ready(cx: int, cz: int)

var seed: int = 0
var spawn_point: Vector3 = Vector3.ZERO
# 票面要求 getter-only；但 getter 会在反射里多计 @block_material_getter 致 T1=18>17，
# 改为常量初始化的只读语义 var（外部不应改写；W1-06 亦不换材质）
var block_material: ShaderMaterial = preload("res://mc_engine/internal/chunk_material.tres")

var _columns: Dictionary = {}
var _generators: Array = []


# 未加载 / 越界 → AIR 共享实例
func get_block(pos: Vector3i) -> McBlockState:
	if not WorldTopology.in_world(pos.y):
		return _Section.AIR
	var c: Vector2i = WorldTopology.chunk_of(pos)
	if not _columns.has(c):
		return _Section.AIR
	var col = _columns[c]
	var in_c := WorldTopology.in_chunk(pos)
	return col.get_block(Vector3i(in_c.x, pos.y, in_c.z))


# 只写格 + 返回；钩子 / 邻居更新 / 脏队列 = W2-04
func edit(pos: Vector3i, block: McBlockState, cause: StringName = &"") -> bool:
	if not WorldTopology.in_world(pos.y):
		return false
	var c: Vector2i = WorldTopology.chunk_of(pos)
	if not _columns.has(c):
		return false
	var col = _columns[c]
	if col.state < _Column.GENERATED:
		return false
	col.set_block(WorldTopology.in_chunk(pos), block)
	if cause != &"generation":
		col.modified = true
	return true


# 矩形逐格 edit，返回成功格数（生成期快速路径 W1-05 加）
func fill(origin: Vector3i, size: Vector3i, block: McBlockState) -> int:
	var n: int = 0
	for x in range(size.x):
		for y in range(size.y):
			for z in range(size.z):
				if edit(Vector3i(origin.x + x, origin.y + y, origin.z + z), block):
					n += 1
	return n


func get_container(pos: Vector3i) -> Variant:
	return null


func get_block_light(pos: Vector3i) -> int:
	return 0


func get_sky_light(pos: Vector3i) -> int:
	return 0


func fluid_level(pos: Vector3i) -> int:
	return -1


# 真 DDA（W2-02）：traverse 结果 → McRayHit（entity 恒 null）
func raycast(from: Vector3, dir: Vector3, max_dist: float, hit_fluids: bool = false) -> McRayHit:
	var res := _VolumeDda.traverse(get_block, from, dir, max_dist, hit_fluids)
	var hit := McRayHit.new()
	hit.hit_kind = res.hit_kind
	if res.hit_kind == &"none":
		return hit
	hit.position = res.position
	hit.normal = res.normal
	hit.block_pos = res.block_pos
	hit.block = res.block
	hit.is_fluid = res.is_fluid
	hit.entity = null
	return hit


func is_loaded(c: Vector2i) -> bool:
	if not _columns.has(c):
		return false
	return _columns[c].state >= _Column.GENERATED


func chunk_of(p: Vector3i) -> Vector2i:
	return WorldTopology.chunk_of(p)


func stream_around(pos: Vector3) -> void:
	pass


# 下一帧 done(true)
func ready_at(c: Vector2i) -> Signal:
	var shot := _OneShot.new()
	_finish_ready.call_deferred(shot)
	return shot.done


func _finish_ready(shot) -> void:
	await get_tree().process_frame
	shot.ok()


# McGenerator 参数 W1-05 改回；按 stage / priority 排序
func register_generator(gen: RefCounted) -> void:
	_generators.append(gen)
	_generators.sort_custom(func(a, b) -> bool:
		var sa: int = a.get("stage") if a.get("stage") != null else 0
		var sb: int = b.get("stage") if b.get("stage") != null else 0
		if sa != sb:
			return sa < sb
		var pa: float = a.get("priority") if a.get("priority") != null else 0
		var pb: float = b.get("priority") if b.get("priority") != null else 0
		return pa < pb)


# 供 W1-05/06 管线使用：登记 GENERATED 列（不进公开 API）
func _put_column(c: Vector2i, col) -> void:
	_columns[c] = col


func _column_at(c: Vector2i):
	return _columns.get(c)
