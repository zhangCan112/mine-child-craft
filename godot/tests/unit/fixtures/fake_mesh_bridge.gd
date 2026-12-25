extends "res://mc_engine/internal/mesh_gen_bridge.gd"

var wrong_mesh := false
var gen_calls := 0
var scan_calls := 0
var last_req: Dictionary = {}

func exec(kind: String, req: Dictionary):
	if kind == "gen":
		last_req = req.duplicate()
	return super.exec(kind, req)

func _call_js(fn: String, bytes: PackedByteArray):
	if fn == "gen":
		gen_calls += 1
		return _gen_answer()
	scan_calls += 1
	var out := _scan_answer(bytes)
	if wrong_mesh:
		_corrupt_first_section(out)
	return out

func _gen_answer() -> PackedByteArray:
	var out := PackedByteArray()
	var chunks: Array = []
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			chunks.append(Vector2i(int(last_req["cx"]) + dx, int(last_req["cz"]) + dz))
	out.append(chunks.size())
	for c: Vector2i in chunks:
		out.append_array(_reference_column(c).slice(1))
	return out

func _reference_column(c: Vector2i) -> PackedByteArray:
	var kept: Variant = _world._columns.get(c)
	var col = _world._gen_chunk(c.x, c.y)
	var out := encode_gen_output(col)
	if kept == null:
		_world._columns.erase(c)
	else:
		_world._put_column(c, kept)
	return out

func _scan_answer(wire: PackedByteArray) -> PackedByteArray:
	var cur := [0]
	var n := _rd_u8(wire, cur)
	var out := PackedByteArray()
	_u32(out, n)
	for s in range(n):
		var np := _rd_u8(wire, cur)
		var opaque: PackedByteArray = wire.slice(cur[0], cur[0] + np)
		cur[0] += np
		var solid: PackedByteArray = wire.slice(cur[0], cur[0] + np)
		cur[0] += np
		var border: PackedByteArray = wire.slice(cur[0], cur[0] + BORDER_BYTES)
		cur[0] += BORDER_BYTES
		var vox: PackedByteArray = wire.slice(cur[0], cur[0] + SEC_CELLS)
		cur[0] += SEC_CELLS
		var recs := Mesher.scan(vox, opaque, solid, _border_unflat(border))
		var sf := 0
		for r in recs:
			if r & (1 << 23) == 0:
				sf += 1
		_u32(out, sf | ((recs.size() - sf) << 16))
		for r in recs:
			_u32(out, r)
	return out

func _corrupt_first_section(out: PackedByteArray) -> void:
	var sf := int(out[4]) | (int(out[5]) << 8)
	var df := (int(out[6]) | (int(out[7]) << 8)) + 1
	out[6] = df & 255
	out[7] = (df >> 8) & 255
	var at := 8 + 4 * (sf + df - 1)
	for i in range(4):
		out.insert(at, 0)
