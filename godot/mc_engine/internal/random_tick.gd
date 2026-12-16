extends RefCounted

const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _ChunkView := preload("res://mc_engine/internal/chunk_view.gd")
const _FarmingBed := preload("res://mc_engine/internal/farming_bed.gd")

const _CELLS: int = 16 * 16 * 16

static var _rt_filter_on: bool = false
static var _rt_filter_ids: Dictionary = {}
static var _rt_filter_props: Array = []
static var _rt_filter_n: int = -1
static var _rt_entries: Array = []
static var _rt_mask_cache: Dictionary = {}
static var _rt_filter_ver: int = 0

var _sorted_keys: Array[Vector2i] = []
var _sorted_ver: int = -1
var _sorted_size: int = -1

static func bind_entries(entries: Array) -> void:
	_rt_entries = entries

static func set_filter(spec: Dictionary, entries_n: int) -> void:
	var ids_v: Variant = spec.get("ids")
	var props_v: Variant = spec.get("props")
	_rt_filter_ids = ids_v if ids_v is Dictionary else {}
	_rt_filter_props = props_v if props_v is Array else []
	_rt_filter_n = entries_n
	_rt_filter_on = not _rt_filter_ids.is_empty() or not _rt_filter_props.is_empty()
	_rt_filter_ver += 1
	_rt_mask_cache.clear()

static func clear_filter() -> void:
	_rt_filter_on = false
	_rt_filter_n = -1
	_rt_filter_ids.clear()
	_rt_filter_props.clear()
	_rt_mask_cache.clear()

static func reset_cache() -> void:
	_rt_mask_cache.clear()

static func _refresh_sec_rt(sec) -> void:
	var pn: int = sec.pal.size()
	var mask := PackedByteArray()
	mask.resize(pn)
	var any := false
	for i in range(1, pn):
		var st: McBlockState = sec.pal[i]
		if st == null or st.is_air():
			continue
		var hit := _rt_filter_ids.has(st.def_id)
		if not hit and not _rt_filter_props.is_empty():
			var d := st.def()
			if d != null and not d.properties.is_empty():
				for pk: Variant in _rt_filter_props:
					if d.properties.has(pk):
						hit = true
						break
		if hit:
			mask[i] = 1
			any = true
	sec.rt_mask = mask
	sec.rt_any = any
	sec.rt_pal_n = pn
	sec.rt_ver = _rt_filter_ver

func _get_sorted_keys(cols: Dictionary, cols_ver: int) -> Array[Vector2i]:
	if cols_ver >= 0 and cols_ver == _sorted_ver and cols.size() == _sorted_size:
		return _sorted_keys
	var raw: Array = cols.keys()
	raw.sort_custom(func(a_v, b_v) -> bool:
		var a: Vector2i = a_v
		var b: Vector2i = b_v
		if a.x != b.x:
			return a.x < b.x
		return a.y < b.y)
	_sorted_keys.clear()
	_sorted_keys.resize(raw.size())
	for i in range(raw.size()):
		_sorted_keys[i] = raw[i]
	_sorted_ver = cols_ver
	_sorted_size = cols.size()
	return _sorted_keys

func tick(cols: Dictionary, rng: RandomNumberGenerator, cols_ver: int = -1) -> void:
	var speed: int = int(_Rule.value(&"random_tick_speed"))
	if speed <= 0:
		return
	var cb := Mc.hooks.get_hook(&"random_tick")
	if not cb.is_valid():
		return
	if cols.is_empty() or rng == null:
		return
	var radius: int = int(_Rule.value(&"random_tick_radius"))
	var center := Vector2i.ZERO
	if Mc.game != null and Mc.game.player != null:
		center = Mc.world.chunk_of(_Topo.floor_pos((Mc.game.player as Node3D).global_position))
	var keys := _get_sorted_keys(cols, cols_ver)
	var use_filter: bool = _rt_filter_on and _rt_entries.size() == _rt_filter_n
	for c: Vector2i in keys:
		if radius > 0 and maxi(absi(c.x - center.x), absi(c.y - center.y)) > radius:
			continue
		if _ChunkView.is_pending(c):
			continue
		var col_v: Variant = cols.get(c)
		if col_v == null:
			continue
		var col: _Column = col_v
		if col.state < _Column._GENERATED:
			continue
		var ox: int = col.cx * 16
		var oz: int = col.cz * 16
		var secs: Array = col.sections
		var fver: int = _rt_filter_ver
		for sy in range(_Column._SECTION_COUNT):
			var sec = secs[sy]
			if sec == null or sec.non_air == 0:
				continue
			if sec.non_air == -1 and sec.is_empty():
				continue
			if use_filter:
				if sec.rt_ver != fver or sec.rt_pal_n != sec.pal.size():
					_refresh_sec_rt(sec)
				if not sec.rt_any:
					continue
				var mask: PackedByteArray = sec.rt_mask
				var ids: PackedByteArray = sec.ids
				var wy_base: int = sy * 16 + _Topo._MIN_Y
				for _n in range(speed):
					var idx: int = rng.randi_range(0, _CELLS - 1)
					var pid: int = ids[idx]
					if mask[pid] == 0:
						continue
					var at := Vector3i(ox + (idx & 15), wy_base + (idx >> 8), oz + ((idx >> 4) & 15))
					var st: McBlockState = sec.pal[pid]
					cb.call(at, st)
					_farm(at, st, rng)
			else:
				var ids2: PackedByteArray = sec.ids
				var wy_base2: int = sy * 16 + _Topo._MIN_Y
				for _n in range(speed):
					var idx2: int = rng.randi_range(0, _CELLS - 1)
					var pid2: int = ids2[idx2]
					if pid2 == 0:
						continue
					var state2: McBlockState = sec.pal[pid2]
					if state2 == null or state2.is_air():
						continue
					var at2 := Vector3i(ox + (idx2 & 15), wy_base2 + (idx2 >> 8), oz + ((idx2 >> 4) & 15))
					cb.call(at2, state2)
					_farm(at2, state2, rng)

static func _farm(pos: Vector3i, state: McBlockState, rng: RandomNumberGenerator) -> void:
	if state == null:
		return
	var def := state.def()
	if def == null:
		return
	if def.properties.has(&"moisture"):
		_FarmingBed.step_farmland(pos)
	elif def.properties.has(&"age"):
		_FarmingBed.step_crop(pos, rng)
