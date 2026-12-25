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
var non_air: int = 0
var rt_ver: int = -1
var rt_pal_n: int = -1
var rt_any: bool = false
var rt_mask: PackedByteArray = PackedByteArray()

var _overflow_reported: bool = false
var _pal_plain: Dictionary = {}
var _pal_plain_n: int = 1

func _init(p_sy: int = 0) -> void:
	sy = p_sy
	ids.resize(_CELLS)
	sky.resize(_CELLS)
	block_light.resize(_CELLS)
	_pal_plain[&""] = 0

func _sync_pal_plain() -> void:
	_pal_plain.clear()
	for i in range(pal.size()):
		var s: McBlockState = pal[i]
		if s != null and s.props.is_empty():
			_pal_plain[s.def_id] = i
	_pal_plain_n = pal.size()

func index_of(state: McBlockState) -> int:
	if state.props.is_empty():
		if _pal_plain_n != pal.size():
			_sync_pal_plain()
		var hit: Variant = _pal_plain.get(state.def_id)
		if hit != null:
			return int(hit)
		if pal.size() <= _PALETTE_MAX:
			var idx: int = pal.size()
			pal.append(state)
			_pal_plain[state.def_id] = idx
			_pal_plain_n = idx + 1
			return idx
		if not _overflow_reported:
			push_error("Section：调色板溢出（sy=%d），写入被拒绝" % sy)
			_overflow_reported = true
		return -1
	for i in range(pal.size()):
		var s: McBlockState = pal[i]
		if s.def_id == state.def_id and s.props == state.props:
			return i
	if pal.size() <= _PALETTE_MAX:
		pal.append(state)
		_pal_plain_n = pal.size()
		return pal.size() - 1
	if not _overflow_reported:
		push_error("Section：调色板溢出（sy=%d），写入被拒绝" % sy)
		_overflow_reported = true
	return -1

func get_cell(i: int) -> McBlockState:
	return pal[ids[i]]

func set_cell(i: int, state: McBlockState) -> bool:
	var old_id: int = ids[i]
	var new_id: int = index_of(state)
	if new_id < 0:
		return false
	ids[i] = new_id
	if non_air >= 0:
		if old_id == 0 and new_id != 0:
			non_air += 1
		elif old_id != 0 and new_id == 0:
			non_air -= 1
	elif new_id == 0:
		non_air = -1
	return true

func is_empty() -> bool:
	if non_air == 0:
		return true
	if non_air > 0 or non_air == -2:
		return false
	var a64: PackedInt64Array = ids.to_int64_array()
	for w in range(a64.size()):
		if a64[w] != 0:
			non_air = -2
			return false
	non_air = 0
	return true

func hash_bytes() -> PackedByteArray:
	var out: PackedByteArray = PackedByteArray()
	for s in pal:
		out.append_array(String(s.def_id).to_utf8_buffer())
	out.append_array(ids)
	return out
