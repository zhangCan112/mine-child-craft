extends RefCounted

const _DIRS: Dictionary = {
	"north": Vector3i(0, 0, -1), "south": Vector3i(0, 0, 1),
	"west": Vector3i(-1, 0, 0), "east": Vector3i(1, 0, 0),
}
const _PREFER: Array[String] = ["west", "east", "south", "north"]
const _ASCEND: String = "ascending"
const _UP: Vector3i = Vector3i(0, 1, 0)
const _DOWN: Vector3i = Vector3i(0, -1, 0)
const _FLAT: String = "flat"
const _UP_LEVEL: String = "up"

static func dir_of(name: String) -> Vector3i:
	var v: Variant = _DIRS.get(name, null)
	return v if v is Vector3i else Vector3i.ZERO

static func ends_of(shape: StringName) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	var parts := String(shape).split("_")
	if parts.size() == 2 and parts[0] == _ASCEND:
		var d := dir_of(parts[1])
		if d != Vector3i.ZERO:
			out.append(-d)
			out.append(d)
		return out
	for p: String in parts:
		var d2 := dir_of(p)
		if d2 != Vector3i.ZERO:
			out.append(d2)
	return out

static func ascent_of(shape: StringName) -> Vector3i:
	var parts := String(shape).split("_")
	if parts.size() == 2 and parts[0] == _ASCEND:
		return dir_of(parts[1])
	return Vector3i.ZERO

static func is_curve(shape: StringName) -> bool:
	var ends := ends_of(shape)
	return ends.size() == 2 and ascent_of(shape) == Vector3i.ZERO \
		and (ends[0].x == 0) != (ends[1].x == 0)

static func axis_of(shape: StringName) -> Vector3:
	var ends := ends_of(shape)
	if ends.is_empty() or is_curve(shape):
		return Vector3.ZERO
	return Vector3(absi(ends[0].x), float(0), absi(ends[0].z))

static func connections(pos: Vector3i, rail_at: Callable) -> Dictionary:
	var out: Dictionary = {}
	for k: Variant in _DIRS.keys():
		var off: Vector3i = _DIRS[k]
		var side := pos + off
		if rail_at.call(side) != null:
			out[String(k)] = _FLAT
		elif rail_at.call(side + _UP) != null:
			out[String(k)] = _UP_LEVEL
		elif rail_at.call(side + _DOWN) != null:
			out[String(k)] = "down"
	return out

static func _first_present(conn: Dictionary, names: Array) -> String:
	for n: String in names:
		if conn.has(n):
			return n
	return ""

static func _axis_of_dir(name: String) -> String:
	return "x" if dir_of(name).x != 0 else "z"

static func _straight(name: String, level: String) -> StringName:
	if level == _UP_LEVEL:
		return StringName(_ASCEND + "_" + name)
	if _axis_of_dir(name) == "x":
		return &"east_west"
	return &"north_south"

static func desired_shape(pos: Vector3i, current: StringName, curves: bool,
		rail_at: Callable) -> StringName:
	var conn := connections(pos, rail_at)
	var n := conn.size()
	if n == 0:
		return current
	var x_dir := _first_present(conn, ["east", "west"])
	var z_dir := _first_present(conn, ["south", "north"])
	if x_dir != "" and z_dir != "":
		if curves:
			return StringName(z_dir + "_" + x_dir)
		var keep_axis := axis_of(current)
		var keep := ""
		if keep_axis.x > float(0):
			keep = x_dir
		elif keep_axis.z > float(0):
			keep = z_dir
		else:
			keep = _first_present(conn, _PREFER)
		conn = {keep: conn[keep]}
	var names: Array[String] = []
	for p: String in _PREFER:
		if conn.has(p):
			names.append(p)
	if names.size() == 1:
		return _straight(names[0], String(conn[names[0]]))
	if String(conn[names[0]]) == _UP_LEVEL:
		return _straight(names[0], _UP_LEVEL)
	if String(conn[names[1]]) == _UP_LEVEL:
		return _straight(names[1], _UP_LEVEL)
	return _straight(names[0], _FLAT)

static func connected_cells(pos: Vector3i, shape: StringName) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	var asc := ascent_of(shape)
	for d: Vector3i in ends_of(shape):
		var step := pos + d
		if d == asc:
			step += _UP
		out.append(step)
	return out

static func climb_at(pos: Vector3, cell: Vector3i, asc: Vector3i) -> float:
	var f := pos.x - float(cell.x)
	if asc.x < 0:
		f = float(cell.x) + 1.0 - pos.x
	elif asc.z > 0:
		f = pos.z - float(cell.z)
	elif asc.z < 0:
		f = float(cell.z) + 1.0 - pos.z
	return clampf(f, float(0), 1.0)
