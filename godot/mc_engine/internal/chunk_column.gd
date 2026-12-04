## chunk_column.gd — internal
## 职责：单列区块（24 个惰性区段 + 状态机 + 脏标记），world 的 Dictionary 值类型
## interface: cx / cz / sections / state / dirty / modified / heightmap / get_block / set_block / section_at / ensure_section
## 依赖: Section（internal）、WorldTopology（internal）、McBlockState
## 可测性: 可脱离 SceneTree 单测（tests/unit/test_chunk_column.gd）
## 禁止事项: 不给本文件加 class_name；不在 public/ 签名出现本类型
extends RefCounted

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const Section := preload("res://mc_engine/internal/section.gd")

# 状态机：UNLOADED → LOADING → GENERATED → LIT → MESHED → READY
# 常量下划线前缀（T2：public/packs 禁引用 internal 非下划线常量）
const _UNLOADED: int = 0
const _LOADING: int = 1
const _GENERATED: int = 2
const _LIT: int = 3
const _MESHED: int = 4
const _READY: int = 5

# 列级脏位
const _DIRTY_LIGHT: int = 1
const _DIRTY_MESH: int = 2
const _DIRTY_COLLISION: int = 4

const _SECTION_COUNT: int = 24
const _HEIGHTMAP_CELLS: int = 256

var cx: int = 0
var cz: int = 0
var sections: Array = []
var state: int = _UNLOADED
var dirty: int = 0
var modified: bool = false
# 票 W1-07：自上次存档后有编辑（autosave 只重写脏列；decode 后为 false）
var save_dirty: bool = true
var heightmap: PackedInt32Array = PackedInt32Array()
# 票 W5-02：列首次进网格前方块光已重算（存档恢复列 = false ⇒ 首网格触发 block_apply；内部字段不计 T1）
var block_lit_done: bool = false


func _init(p_cx: int = 0, p_cz: int = 0) -> void:
	cx = p_cx
	cz = p_cz
	sections.resize(_SECTION_COUNT)
	heightmap.resize(_HEIGHTMAP_CELLS)


# 越界 y 或区段 null → AIR（共享实例）
func get_block(local: Vector3i) -> McBlockState:
	if not WorldTopology.in_world(local.y):
		return Section._AIR
	var sec := section_at(WorldTopology.section_of(local.y))
	if sec == null:
		return Section._AIR
	var p := WorldTopology.in_chunk(local)
	var ly: int = WorldTopology.in_section(local.y)
	var i: int = p.x + 16 * (p.z + 16 * ly)
	return sec.get_cell(i)


# 区段 null 时惰性创建；写 AIR 且区段已空 → 置回 null 回收
func set_block(local: Vector3i, block: McBlockState) -> void:
	if not WorldTopology.in_world(local.y):
		return
	var sy: int = WorldTopology.section_of(local.y)
	var sec := ensure_section(sy)
	var p := WorldTopology.in_chunk(local)
	var ly: int = WorldTopology.in_section(local.y)
	var i: int = p.x + 16 * (p.z + 16 * ly)
	sec.set_cell(i, block)
	if block.is_air() and sec.is_empty():
		sections[sy] = null


# null 安全读取：越界或未创建 → null
func section_at(sy: int) -> Section:
	if sy < 0 or sy >= _SECTION_COUNT:
		return null
	return sections[sy]


func ensure_section(sy: int) -> Section:
	if sy < 0 or sy >= _SECTION_COUNT:
		return null
	if sections[sy] == null:
		sections[sy] = Section.new(sy)
	return sections[sy]
