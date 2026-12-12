extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const _BIOME := &"minecraft:plains"

const _CATEGORIES: Array[StringName] = [&"hostile", &"passive", &"ambient"]
const _HOSTILE_BEAT := 1

const _SCAN_DEPTH := 8
const _HEAD_CELLS := 2

static func _beat(category: StringName) -> int:
	if category == &"hostile":
		return _HOSTILE_BEAT
	return int(_Rule.value(&"spawn_passive_interval"))

static func _table_key(category: StringName) -> StringName:
	match category:
		&"passive":
			return &"spawn_table_passive"
		&"ambient":
			return &"spawn_table_ambient"
	return &"spawn_table"

const _SLICE_N := 12
const _SLICE_MIN := 25
static var _cursor: int = 0

static func tick(world, player: Node3D, rng: RandomNumberGenerator) -> void:
	if world == null or player == null or not is_instance_valid(player):
		return
	var max_d := float(_Rule.value(&"spawn_max_dist"))
	if max_d <= 0:
		return
	var min_d := float(_Rule.value(&"spawn_min_dist"))
	var cols_v: Variant = world.get("_columns")
	if not (cols_v is Dictionary):
		return
	var cols: Dictionary = cols_v
	var pc := _Topo.chunk_of(_Topo.floor_pos(player.global_position))
	var cand: Array[Vector2i] = []
	var pool := 0
	for c_v: Variant in cols.keys():
		var c := c_v as Vector2i
		if not world.is_loaded(c):
			continue
		if absi(c.x - pc.x) <= 8 and absi(c.y - pc.y) <= 8:
			pool += 1
		var center := Vector3((c.x << 4) + 8, 0, (c.y << 4) + 8)
		var dh := Vector2(center.x - player.global_position.x, center.z - player.global_position.z).length()
		if dh <= max_d:
			cand.append(c)
	var chunk_count := pool
	var n := int(Mc.clock.tick_count)
	var cn := cand.size()
	var k := maxi(_SLICE_MIN, (cn + _SLICE_N - 1) / _SLICE_N) if cn > 0 else 0
	_cursor = (_cursor + k) % cn if cn > 0 else 0
	for category in _CATEGORIES:
		var beat := _beat(category)
		var weight: int = _table_weight_total(category)
		if beat <= 0 or n % beat != 0 or weight <= 0:
			continue
		var scan := k if category == &"hostile" else cn
		for j in range(scan):
			_try_chunk(world, player, cand[(_cursor + j) % cn], min_d, max_d, chunk_count, rng, category, weight)

const _GEN_TRIES := 4
const _POOL_R := 8
static func on_column_generated(world, col, c: Vector2i, rng: RandomNumberGenerator = null) -> void:
	var chance := float(_Rule.value(&"spawn_gen_passive_chance"))
	if world == null or col == null or chance <= 0:
		return
	var weight := _table_weight_total(&"passive")
	if weight <= 0:
		return
	var r := rng
	if r == null:
		r = RandomNumberGenerator.new()
		r.seed = hash([world.seed, &"spawn_gen", c.x, c.y])
	if r.randf() >= chance:
		return
	var can_spawn := Mc.hooks.get_hook(&"can_spawn")
	if not can_spawn.is_valid():
		return
	var chunk_count := _cap_pool(world, c)
	for _attempt in range(_GEN_TRIES):
		var lx := r.randi_range(0, 15)
		var lz := r.randi_range(0, 15)
		var pos := _pick_y(world, col, c, lx, lz, _HEAD_CELLS)
		if pos == Vector3.ZERO:
			continue
		var biome: StringName = world.get_biome(_Topo.floor_pos(pos))
		var def := _pick_def(r, &"passive", biome)
		if def == null:
			return
		var ctx := _build_ctx(world, pos, col, c, lx, lz, chunk_count, &"passive", true)
		if not bool(can_spawn.call(def, pos, ctx)):
			return
		_spawn_group(world, null, def, pos, col, c, chunk_count, r, can_spawn, &"passive",
			_gen_group_size(def, r), true)
		return

static func _gen_group_size(def: McEntityDef, rng: RandomNumberGenerator) -> int:
	var gmax := int(_Rule.value(&"spawn_gen_group_max"))
	var gmin := int(_Rule.value(&"spawn_gen_group_min"))
	if gmax >= 1 and gmin <= gmax:
		return rng.randi_range(maxi(gmin, 1), gmax)
	return rng.randi_range(def.spawn_group.x, def.spawn_group.y)

static func _cap_pool(world, c: Vector2i) -> int:
	var pool := 0
	for dx in range(-_POOL_R, _POOL_R + 1):
		for dy in range(-_POOL_R, _POOL_R + 1):
			if world.is_loaded(c + Vector2i(dx, dy)):
				pool += 1
	return pool

static func _try_chunk(world, player: Node3D, c: Vector2i,
		min_d: float, max_d: float, chunk_count: int, rng: RandomNumberGenerator,
		category: StringName, weight: int) -> void:
	if weight <= 0:
		return
	var col_v: Variant = world.get("_columns").get(c)
	if col_v == null:
		return
	var col = col_v
	var lx := rng.randi_range(0, 15)
	var lz := rng.randi_range(0, 15)
	var pos := _pick_y(world, col, c, lx, lz, 2)
	if pos == Vector3.ZERO:
		return
	var d := pos.distance_to(player.global_position)
	if d < min_d or d >= max_d:
		return
	var biome: StringName = world.get_biome(_Topo.floor_pos(pos))
	var def := _pick_def(rng, category, biome)
	var ctx := _build_ctx(world, pos, col, c, lx, lz, chunk_count, category)
	var can_spawn := Mc.hooks.get_hook(&"can_spawn")
	if not can_spawn.is_valid() or not bool(can_spawn.call(def, pos, ctx)):
		return
	_spawn_group(world, player, def, pos, col, c, chunk_count, rng, can_spawn, category)

static func _generic_table(category: StringName) -> Dictionary:
	var merged := {}
	if category == &"hostile":
		var table: Dictionary = _Rule.value(&"spawn_table").get(String(_BIOME), {})
		for k_v: Variant in table.keys():
			merged[k_v] = int(table[k_v])
		for k_v: Variant in _Rule.value(&"spawn_table_extra").keys():
			merged[k_v] = int(_Rule.value(&"spawn_table_extra")[k_v])
	else:
		var t2: Variant = _Rule.value(_table_key(category))
		if t2 is Dictionary:
			for k_v: Variant in (t2 as Dictionary).keys():
				merged[k_v] = int((t2 as Dictionary)[k_v])
	return merged

static func _biome_table(category: StringName, biome: StringName) -> Dictionary:
	if biome == &"":
		return {}
	var all_v: Variant = _Rule.value(&"biome_spawn_tables")
	if not (all_v is Dictionary):
		return {}
	var biomes: Dictionary = all_v
	var sub_v: Variant = biomes.get(biome)
	if sub_v == null:
		sub_v = biomes.get(String(biome))
	if not (sub_v is Dictionary):
		return {}
	var cats: Dictionary = sub_v
	var t_v: Variant = cats.get(category)
	if t_v == null:
		t_v = cats.get(String(category))
	if not (t_v is Dictionary) or (t_v as Dictionary).is_empty():
		return {}
	var out := {}
	for k_v: Variant in (t_v as Dictionary).keys():
		out[k_v] = int((t_v as Dictionary)[k_v])
	return out

static func _pick_def(rng: RandomNumberGenerator, category := &"hostile", biome := &"") -> McEntityDef:
	var merged := _biome_table(category, biome)
	if merged.is_empty():
		merged = _generic_table(category)
	var total := 0
	for w_v: Variant in merged.values():
		total += int(w_v)
	if total <= 0:
		return null
	var ents := Mc.entities
	for _attempt in range(3):
		var r := rng.randi_range(1, total)
		var id := &""
		for k_v: Variant in merged.keys():
			r -= int(merged[k_v])
			if r <= 0:
				id = StringName(String(k_v))
				break
		if id != &"" and ents._defs.has(id):
			var def: McEntityDef = ents._defs[id]
			if def.category == category:
				return def
		elif id != &"":
			continue
	return null

static func _table_weight_total(category: StringName, biome := &"") -> int:
	var merged := _biome_table(category, biome)
	if merged.is_empty():
		merged = _generic_table(category)
	var total := 0
	for w_v: Variant in merged.values():
		total += int(w_v)
	return total

static func _spawn_group(world, _player: Node3D, def: McEntityDef, pos: Vector3, col,
		c: Vector2i, chunk_count: int, rng: RandomNumberGenerator, can_spawn: Callable,
		category := &"hostile", group_size := -1, from_generation := false) -> void:
	var spread := float(_Rule.value(&"spawn_pack_spread"))
	var n := group_size if group_size > 0 else rng.randi_range(def.spawn_group.x, def.spawn_group.y)
	var origin := _Topo.chunk_origin(c)
	for i in range(n):
		var p := pos
		if i > 0:
			var ang := rng.randf() * TAU
			var mag := sqrt(rng.randf()) * spread * 0.5
			var lx := clampi(int(roundf(pos.x - origin.x + cos(ang) * mag)), 0, 15)
			var lz := clampi(int(roundf(pos.z - origin.z + sin(ang) * mag)), 0, 15)
			p = _pick_y(world, col, c, lx, lz, int(ceilf(def.hitbox.y)))
			if p == Vector3.ZERO:
				continue
			var ctx := _build_ctx(world, p, col, c, lx, lz, chunk_count, category, from_generation)
			if not bool(can_spawn.call(def, p, ctx)):
				continue
		Mc.entities.spawn(def.id, p, {})

static func _pick_y(world, col, c: Vector2i, lx: int, lz: int, head_cells: int) -> Vector3:
	if lx < 0 or lx > 15 or lz < 0 or lz > 15:
		return Vector3.ZERO
	var h: int = col.heightmap[lx + 16 * lz]
	for dy in range(_SCAN_DEPTH):
		var y := h - dy
		if not _Topo.in_world(y - 1):
			break
		var foot = world.get_block(Vector3i((c.x << 4) + lx, y - 1, (c.y << 4) + lz))
		if foot == null or foot.is_air() or _opacity(foot) != 15:
			continue
		var ok := true
		for k in range(maxi(head_cells, 1)):
			if not _Topo.in_world(y + k):
				ok = false
				break
			var body = world.get_block(Vector3i((c.x << 4) + lx, y + k, (c.y << 4) + lz))
			if body != null and not body.is_air() and _opacity(body) >= 15:
				ok = false
				break
		if ok:
			return Vector3((c.x << 4) + lx + 0.5, y, (c.y << 4) + lz + 0.5)
	return Vector3.ZERO

static func _opacity(st) -> int:
	var d = st.def() if st != null else null
	return int(d.light_opacity) if d != null else 15

static func _build_ctx(world, pos: Vector3, col, c: Vector2i, lx: int, lz: int,
		chunk_count: int, category := &"hostile", from_generation := false) -> Dictionary:
	var pi := Vector3i(pos)
	var h: int = col.heightmap[lx + 16 * lz]
	var ground := &""
	var foot = world.get_block(Vector3i(pi.x, pi.y - 1, pi.z))
	if foot != null:
		ground = foot.def_id
	var b: StringName = world.get_biome(pi)
	if b == &"":
		b = _BIOME
	var ctx := {
		"category_count": Mc.entities.count_in(category),
		"block_light": world.get_block_light(pi),
		"sky_light": world.get_sky_light(pi),
		"is_surface": pos.y >= float(h - 2),
		"biome": b,
		"chunk_count": chunk_count,
		"ground": ground,
	}
	if from_generation:
		ctx["from_generation"] = true
	return ctx
