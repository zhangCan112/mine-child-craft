extends RefCounted

const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _ChunkView := preload("res://mc_engine/internal/chunk_view.gd")

const _CELLS: int = 16 * 16 * 16

func tick(cols: Dictionary, rng: RandomNumberGenerator) -> void:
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
	var keys: Array = cols.keys()
	keys.sort_custom(func(a_v, b_v) -> bool:
		var a: Vector2i = a_v
		var b: Vector2i = b_v
		if a.x != b.x:
			return a.x < b.x
		return a.y < b.y)
	for key_v: Variant in keys:
		var c: Vector2i = key_v
		if radius > 0 and _chebyshev(c, center) > radius:
			continue
		if _ChunkView.is_pending(c):
			continue
		var col_v: Variant = cols.get(c)
		if col_v == null:
			continue
		var col: _Column = col_v
		if col.state < _Column._GENERATED:
			continue
		for sy in range(_Column._SECTION_COUNT):
			var sec := col.section_at(sy)
			if sec == null or sec.is_empty():
				continue
			for _n in range(speed):
				var idx: int = rng.randi_range(0, _CELLS - 1)
				var state: McBlockState = sec.pal[sec.ids[idx]]
				if state == null or state.is_air():
					continue
				var lx: int = idx & 15
				var lz: int = (idx >> 4) & 15
				var ly: int = idx >> 8
				var pos := Vector3i(col.cx * 16 + lx, sy * 16 + _Topo._MIN_Y + ly,
					col.cz * 16 + lz)
				cb.call(pos, state)

func _chebyshev(c: Vector2i, center: Vector2i) -> int:
	return maxi(absi(c.x - center.x), absi(c.y - center.y))
