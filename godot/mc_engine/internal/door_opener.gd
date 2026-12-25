extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _NavScan := preload("res://mc_engine/internal/nav_scan.gd")
const _BlockUpdates := preload("res://mc_engine/internal/block_updates.gd")

const _DOOR_REACH := 1.0 + 0.5

static var _watch := false

var _e: McEntity = null
var _cx := 0
var _cy := 0
var _cz := 0
var _wx := 0
var _wz := 0
var _stamp: int = -1
var _an := 0
var _n := 0
var _has := false
var _cells: Array[Vector3i] = []
var _ahead: Array[Vector3i] = []
var _reach := PackedByteArray()

func _init(ent: McEntity) -> void:
	_e = ent

func setup() -> bool:
	var list_v: Variant = _Rule.value(&"door_opener_entities")
	if not (list_v is Array):
		return false
	var hit := false
	for id_v: Variant in (list_v as Array):
		if (id_v is String or id_v is StringName) and StringName(String(id_v)) == _e.def.id:
			hit = true
			break
	if not hit:
		return false
	_e.data["can_open_doors"] = true
	if not _watch and Mc.world != null:
		_watch = true
		Mc.world.chunk_ready.connect(_on_chunk_ready)
	return true

func tick() -> void:
	if not bool(_e.data.get("can_open_doors", false)) or Mc.world == null:
		return
	var wx: int = 1 if _e._wish.x > 0 else (-1 if _e._wish.x < 0 else 0)
	var wz: int = 1 if _e._wish.z > 0 else (-1 if _e._wish.z < 0 else 0)
	if wx == 0 and wz == 0:
		return
	var pos := _e.global_position
	var feet := _Topo.floor_pos(pos)
	var same: bool = _has and feet.x == _cx and feet.y == _cy and feet.z == _cz \
		and wx == _wx and wz == _wz and _stamp == _NavScan.edit_stamp()
	if same:
		var path: Array = _e._nav._path if _e._nav != null else []
		var pn: int = mini(2, path.size())
		if pn != _an:
			same = false
		else:
			for k in range(pn):
				if _Topo.floor_pos((path[k] as Dictionary).pos) != _ahead[k]:
					same = false
	if same:
		for i in range(_n):
			if _reach[i] == 0 and _near(pos, _cells[i]):
				same = false
	if same:
		return
	_cx = feet.x
	_cy = feet.y
	_cz = feet.z
	_wx = wx
	_wz = wz
	_stamp = _NavScan.edit_stamp()
	_has = true
	_cells.clear()
	_put(feet + Vector3i(wx, 0, wz))
	if wx != 0:
		_put(feet + Vector3i(wx * 2, 0, 0))
	if wz != 0:
		_put(feet + Vector3i(0, 0, wz * 2))
	_ahead.clear()
	if _e._nav != null:
		for cell: Vector3i in _e._nav.ahead_cells(2):
			_ahead.append(cell)
			_put(cell)
	_an = _ahead.size()
	_n = _cells.size()
	_reach.resize(_n)
	for i in range(_n):
		var near := _near(pos, _cells[i])
		_reach[i] = 1 if near else 0
		if near:
			_open_cell(_cells[i], feet.y)

static func _on_chunk_ready(_ccx: int, _ccz: int) -> void:
	_NavScan.bump_edit_stamp()

func _put(cell: Vector3i) -> void:
	if not _cells.has(cell):
		_cells.append(cell)

static func _near(pos: Vector3, cell: Vector3i) -> bool:
	var lo_x: float = maxf(float(cell.x) - pos.x, float(0))
	var hi_x: float = maxf(pos.x - float(cell.x) - 1.0, float(0))
	var lo_z: float = maxf(float(cell.z) - pos.z, float(0))
	var hi_z: float = maxf(pos.z - float(cell.z) - 1.0, float(0))
	return lo_x * lo_x + hi_x * hi_x + lo_z * lo_z + hi_z * hi_z <= _DOOR_REACH * _DOOR_REACH

func _open_cell(cell: Vector3i, y: int) -> void:
	for dy in range(2):
		var pos := Vector3i(cell.x, y + dy, cell.z)
		var st := Mc.world.get_block(pos)
		if st == null or st.is_air():
			continue
		var bd := st.def()
		if bd != null and bd.hitbox == "door" and not bool(st.get_prop(&"open")) and _openable(bd):
			_open_block(pos, st, bd)

static func _openable(bd: McBlockDef) -> bool:
	var list_v: Variant = _Rule.value(&"door_opener_blocks")
	if not (list_v is Array) or (list_v as Array).is_empty():
		return true
	for key_v: Variant in list_v:
		if not (key_v is String or key_v is StringName):
			continue
		var key := String(key_v)
		if key.begins_with("#"):
			if bd.tags.has(StringName(key.substr(1))):
				return true
		elif String(bd.id) == key:
			return true
	return false

func _open_block(pos: Vector3i, st: McBlockState, bd: McBlockDef) -> void:
	if not Mc.world.edit(pos, st.with({&"open": true}), &"pack"):
		return
	var off: Vector3i = _BlockUpdates.twin_offset(bd, st)
	if off == Vector3i.ZERO:
		return
	var twin := pos + off
	var ts := Mc.world.get_block(twin)
	if ts != null and ts.def_id == st.def_id and not bool(ts.get_prop(&"open")):
		Mc.world.edit(twin, ts.with({&"open": true}), &"pack")
