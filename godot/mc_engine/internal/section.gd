## section.gd — internal
## 职责：16x16x16 区段存储（调色板 + 索引 + 光照），全空气可回收到 null
## interface: sy / pal / ids / sky / block_light / dirty_mesh / index_of / get / set / is_empty / hash_bytes / AIR
## 依赖: McBlockState（public 值类型）
## 可测性: 可脱离 SceneTree 单测（tests/unit/test_section.gd）
## 禁止事项: 不给本文件加 class_name；调色板溢出只 push_error 一次并写回索引 0
extends RefCounted

# 共享 AIR 实例（def_id = &"" ⇒ is_air() 真；索引 0 恒为它）
# 常量下划线前缀（T2：public/packs 禁引用 internal 非下划线常量）
static var _AIR: McBlockState = McBlockState.new()

# 结构常量（T3 已登记）
const _PALETTE_MAX: int = 255
const _CELLS: int = 4096

var sy: int = 0
var pal: Array[McBlockState] = [_AIR]
var ids: PackedByteArray = PackedByteArray()
var sky: PackedByteArray = PackedByteArray()
var block_light: PackedByteArray = PackedByteArray()
var dirty_mesh: bool = false

var _overflow_reported: bool = false


func _init(p_sy: int = 0) -> void:
	sy = p_sy
	ids.resize(_CELLS)
	sky.resize(_CELLS)
	block_light.resize(_CELLS)


# 线性查 pal（同 def_id + 同 props 视为同一状态）；未命中且调色板未满则追加；溢出报错一次并回 0
func index_of(state: McBlockState) -> int:
	for i in range(pal.size()):
		var s: McBlockState = pal[i]
		if s.def_id == state.def_id and s.props == state.props:
			return i
	if pal.size() <= _PALETTE_MAX:
		pal.append(state)
		return pal.size() - 1
	if not _overflow_reported:
		push_error("Section：调色板溢出（sy=%d），该格写回空气" % sy)
		_overflow_reported = true
	return 0


func get_cell(i: int) -> McBlockState:
	return pal[ids[i]]


func set_cell(i: int, state: McBlockState) -> void:
	ids[i] = index_of(state)


func is_empty() -> bool:
	for v in ids:
		if v != 0:
			return false
	return true


# pal 各状态的 def_id 字节 + ids，供 SHA-256 摘要
func hash_bytes() -> PackedByteArray:
	var out: PackedByteArray = PackedByteArray()
	for s in pal:
		out.append_array(String(s.def_id).to_utf8_buffer())
	out.append_array(ids)
	return out
