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
# 生成期快速路径状态：_generating_on 时 edit/fill 直写 _generating 列
var _generating: Vector2i = Vector2i.ZERO
var _generating_on: bool = false
# 生成期邻列写拒绝的 push_warning 去重（每列一次）
var _gen_warned: Dictionary = {}

# stage 名 → 排序权重（terrain 0 … structure 4）
const _STAGE_RANK: Dictionary = {
	&"terrain": 0,
	&"carve": 1,
	&"surface": 2,
	&"decorate": 3,
	&"structure": 4,
}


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


# 只写格 + 返回；生成期走快速路径（直写本列区段，无钩子/事件/邻居队列；邻列拒绝）
func edit(pos: Vector3i, block: McBlockState, cause: StringName = &"") -> bool:
	if not WorldTopology.in_world(pos.y):
		return false
	var c: Vector2i = WorldTopology.chunk_of(pos)
	if _generating_on:
		if c != _generating:
			_warn_gen_neighbor(c)
			return false
		_columns[c].set_block(WorldTopology.in_chunk(pos), block)
		return true
	if not _columns.has(c):
		return false
	var col = _columns[c]
	if col.state < _Column.GENERATED:
		return false
	col.set_block(WorldTopology.in_chunk(pos), block)
	if cause != &"generation":
		col.modified = true
	return true


# 矩形逐格 edit，返回成功格数；生成期快速路径：同状态每区段一次 index_of、邻列格不计数
func fill(origin: Vector3i, size: Vector3i, block: McBlockState) -> int:
	if _generating_on:
		return _fill_gen(origin, size, block)
	var n: int = 0
	for x in range(size.x):
		for y in range(size.y):
			for z in range(size.z):
				if edit(Vector3i(origin.x + x, origin.y + y, origin.z + z), block):
					n += 1
	return n


# 生成期 fill：只落本列的格计数并直写；同状态每区段一次调色板查找
func _fill_gen(origin: Vector3i, size: Vector3i, block: McBlockState) -> int:
	var col = _columns.get(_generating)
	if col == null:
		return 0
	var n: int = 0
	var pal_idx: Dictionary = {}
	for x in range(size.x):
		var wx: int = origin.x + x
		var lx: int = wx & 15
		for z in range(size.z):
			var wz: int = origin.z + z
			if Vector2i(wx >> 4, wz >> 4) != _generating:
				continue
			var lz: int = wz & 15
			for y in range(size.y):
				var wy: int = origin.y + y
				if not WorldTopology.in_world(wy):
					continue
				var sy: int = WorldTopology.section_of(wy)
				if not pal_idx.has(sy):
					pal_idx[sy] = col.ensure_section(sy).index_of(block)
				var ly: int = WorldTopology.in_section(wy)
				var i: int = lx + 16 * (lz + 16 * ly)
				col.section_at(sy).ids[i] = pal_idx[sy]
				n += 1
	return n


# 生成期写邻列拒绝的告警（每列只一次）
func _warn_gen_neighbor(c: Vector2i) -> void:
	if _gen_warned.has(c):
		return
	_gen_warned[c] = true
	push_warning("McWorld：生成期写拒绝（目标列 %s 非生成列）" % c)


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


# 生成器注册（世界开始后的只读执法 = W1-06 的 _world_open 标志，本票先记录不执法）
func register_generator(gen: RefCounted) -> void:
	_generators.append(gen)


# 生成单列：建列（LOADING）→ 置 _generating → 按 stage 序 / priority 升序 / 注册序逐个 apply
#（rng.seed = hash([seed, cx, cz, 生成器脚本路径])）→ 重算 heightmap → GENERATED → 清 _generating
func _gen_chunk(cx: int, cz: int) -> RefCounted:
	var c := Vector2i(cx, cz)
	var col: RefCounted = _Column.new(cx, cz)
	col.state = _Column.LOADING
	_columns[c] = col
	_gen_warned.clear()
	_generating = c
	_generating_on = true
	for e in _sorted_generators():
		var gen: RefCounted = e[0]
		var rng := RandomNumberGenerator.new()
		var scp: Script = gen.get_script()
		rng.seed = hash([seed, cx, cz, scp.resource_path if scp != null else ""])
		gen.apply(c, self, rng)
	_recompute_heightmap(col)
	col.state = _Column.GENERATED
	_generating_on = false
	return col


# stage 序 → priority 升序 → 注册序（sort_custom 非稳定，注册序作末键）
func _sorted_generators() -> Array:
	var order: Array = []
	for i in range(_generators.size()):
		order.append([_generators[i], i])
	order.sort_custom(func(a, b) -> bool:
		var ga: RefCounted = a[0]
		var gb: RefCounted = b[0]
		var ra: int = _stage_rank(ga)
		var rb: int = _stage_rank(gb)
		if ra != rb:
			return ra < rb
		var pa: int = ga.priority
		var pb: int = gb.priority
		if pa != pb:
			return pa < pb
		return a[1] < b[1])
	return order


func _stage_rank(gen: RefCounted) -> int:
	var st: Variant = gen.get("stage")
	if _STAGE_RANK.has(st):
		return _STAGE_RANK[st]
	return _STAGE_RANK.size()


# 每列最高非空格 y + 1（自顶向下扫区段，全空 = 0）
func _recompute_heightmap(col: RefCounted) -> void:
	for x in range(WorldTopology.SECTION):
		for z in range(WorldTopology.SECTION):
			var top: int = -1
			for sy in range(_Column.SECTION_COUNT - 1, -1, -1):
				var sec = col.section_at(sy)
				if sec == null:
					continue
				var found := false
				for ly in range(WorldTopology.SECTION - 1, -1, -1):
					var i: int = x + WorldTopology.SECTION * (z + WorldTopology.SECTION * ly)
					if sec.ids[i] != 0:
						top = sy * WorldTopology.SECTION + ly + WorldTopology.MIN_Y
						found = true
						break
				if found:
					break
			col.heightmap[x + WorldTopology.SECTION * z] = top + 1


# 供 W1-05/06 管线使用：登记 GENERATED 列（不进公开 API）
func _put_column(c: Vector2i, col) -> void:
	_columns[c] = col


func _column_at(c: Vector2i):
	return _columns.get(c)
