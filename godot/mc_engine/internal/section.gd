extends RefCounted

static var _AIR: McBlockState = McBlockState.new()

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

func hash_bytes() -> PackedByteArray:
	var out: PackedByteArray = PackedByteArray()
	for s in pal:
		out.append_array(String(s.def_id).to_utf8_buffer())
	out.append_array(ids)
	return out
