extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const _BIOME := &"minecraft:plains"
const _CATEGORIES: Array[StringName] = [&"hostile", &"passive", &"neutral", &"ambient",
	&"aquatic"]
const _HOSTILE_BEAT := 1
const _SCAN_DEPTH := 16
const _CAVE_TOP := 8
const _HEAD_CELLS := 2
const _CAP_DENOM := (16 + 1) * (16 + 1)

const _SLICE_N := 12
const _SLICE_MIN := 25
static var _cursor: int = 0

static var _vanilla_fast: bool = false
static var _vanilla_n: int = -1
static var _hook_entries: Array = []

static var _wt_tick: int = -1
static var _wt_cb_h: int = 0
static var _wt_cb_o: int = 0
static var _wt_cache: Dictionary = {}

static var _cand_world_id: int = 0
static var _cand_pc := Vector2i.ZERO
static var _cand_cols_n: int = -1
static var _cand_max_d: float = -1
static var _cand_list: Array[Vector2i] = []
static var _cand_pool: int = 0

static func bind_entries(entries: Array) -> void:
	_hook_entries = entries

static func set_vanilla_fast(on: bool, entries_n: int) -> void:
	_vanilla_fast = on
	_vanilla_n = entries_n

static func _beat(category: StringName) -> int:
	if category == &"hostile":
		return _HOSTILE_BEAT
	return int(_Rule.value(&"spawn_passive_interval"))

static func _table_key(category: StringName) -> StringName:
	match category:
		&"passive":
			return &"spawn_table_passive"
		&"neutral":
			return &"spawn_table_neutral"
		&"ambient":
			return &"spawn_table_ambient"
		&"aquatic":
			return &"spawn_table_aquatic"
	return &"spawn_table"

static func tick(world, player: Node3D, rng: RandomNumberGenerator) -> void:
	if world == null or player == null or not is_instance_valid(player):
		return
	var max_d := float(_Rule.value(&"spawn_max_dist"))
	if max_d <= 0:
		return
	var can_spawn := Mc.hooks.get_hook(&"can_spawn")
	if not can_spawn.is_valid():
		return
	var cols_v: Variant = world.get("_columns")
	if not (cols_v is Dictionary):
		return
	var cols: Dictionary = cols_v
	if cols.is_empty():
		return
	var n := int(Mc.clock.tick_count)
	var vfast: bool = _vanilla_fast and _hook_entries.size() == _vanilla_n
	var mob_cap: Dictionary = {}
	if vfast:
		var cap_v: Variant = _Rule.value(&"mob_cap")
		if cap_v is Dictionary:
			mob_cap = cap_v
		if mob_cap.is_empty():
			return
	var active_cats: Array[StringName] = []
	var active_weights: Array[int] = []
	for category in _CATEGORIES:
		var beat := _beat(category)
		if beat <= 0 or n % beat != 0:
			continue
		if vfast and int(mob_cap.get(String(category), 0)) <= 0:
			continue
		var weight: int = _table_weight_total(category)
		if weight <= 0:
			continue
		active_cats.append(category)
		active_weights.append(weight)
	if active_cats.is_empty():
		return
	var ppos := player.global_position
	var pc := _Topo.chunk_of(_Topo.floor_pos(ppos))
	var wid: int = world.get_instance_id()
	if wid != _cand_world_id or pc != _cand_pc or cols.size() != _cand_cols_n or max_d != _cand_max_d:
		_rebuild_candidates(cols, ppos, pc, max_d, wid)
	var cand: Array[Vector2i] = _cand_list
	var chunk_count := _cand_pool
	var cn := cand.size()
	if cn == 0:
		return
	var min_d := float(_Rule.value(&"spawn_min_dist"))
	var min_d_sq := min_d * min_d
	var max_d_sq := max_d * max_d
	var k := maxi(_SLICE_MIN, (cn + _SLICE_N - 1) / _SLICE_N)
	_cursor = (_cursor + k) % cn
	var max_sky_h: int = int(_Rule.value(&"spawn_max_sky_light")) if vfast else 15
	var cfg := {
		"ppos": ppos, "min_d_sq": min_d_sq, "max_d_sq": max_d_sq,
		"chunk_count": chunk_count, "can_spawn": can_spawn,
		"vfast": vfast, "max_sky_h": max_sky_h,
	}
	for idx in range(active_cats.size()):
		var category: StringName = active_cats[idx]
		var weight: int = active_weights[idx]
		var cap_limit: int = -1
		if vfast:
			cap_limit = int(float(mob_cap.get(String(category), 0)) * float(chunk_count) / float(_CAP_DENOM))
			if Mc.entities.count_in(category) >= cap_limit:
				continue
		cfg["category"] = category
		cfg["weight"] = weight
		var scan := k if category == &"hostile" else cn
		for j in range(scan):
			if vfast and cap_limit >= 0 and Mc.entities.count_in(category) >= cap_limit:
				break
			_try_chunk(world, cols, player, cand[(_cursor + j) % cn], rng, cfg)

static func _rebuild_candidates(cols: Dictionary, ppos: Vector3, pc: Vector2i, max_d: float, wid: int) -> void:
	_cand_list.clear()
	var pool := 0
	var max_d_sq := max_d * max_d
	for c_v: Variant in cols.keys():
		var col = cols[c_v]
		if col == null or col.state < _Column._GENERATED:
			continue
		var c := c_v as Vector2i
		if absi(c.x - pc.x) <= 8 and absi(c.y - pc.y) <= 8:
			pool += 1
		var dx: float = float((c.x << 4) + 8) - ppos.x
		var dz: float = float((c.y << 4) + 8) - ppos.z
		if dx * dx + dz * dz <= max_d_sq:
			_cand_list.append(c)
	_cand_pool = pool
	_cand_world_id = wid
	_cand_pc = pc
	_cand_cols_n = cols.size()
	_cand_max_d = max_d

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

static func _try_chunk(world, cols: Dictionary, player: Node3D, c: Vector2i,
		rng: RandomNumberGenerator, cfg: Dictionary) -> void:
	var weight: int = int(cfg["weight"])
	if weight <= 0:
		return
	var col_v: Variant = cols.get(c)
	if col_v == null:
		return
	var col = col_v
	var lx := rng.randi_range(0, 15)
	var lz := rng.randi_range(0, 15)
	var category: StringName = cfg["category"]
	var pos := Vector3.ZERO
	if category == &"aquatic":
		pos = _pick_water_y(world, col, c, lx, lz)
		if pos == Vector3.ZERO:
			return
	else:
		pos = _pick_y(world, col, c, lx, lz, 2)
		if pos == Vector3.ZERO and (category == &"hostile" or category == &"ambient"):
			var cave_chance := float(_Rule.value(&"spawn_cave_chance"))
			if cave_chance > 0 and rng.randf() < cave_chance:
				pos = _pick_cave_y(world, col, c, lx, lz, 2)
		if pos == Vector3.ZERO:
			return
	var ppos: Vector3 = cfg["ppos"]
	var d_sq := pos.distance_squared_to(ppos)
	if d_sq < float(cfg["min_d_sq"]) or d_sq >= float(cfg["max_d_sq"]):
		return
	var pi := Vector3i(pos)
	if bool(cfg["vfast"]) and category == &"hostile":
		var sl: int = world.get_sky_light(pi)
		if sl > int(cfg["max_sky_h"]) or int(world.get_block_light(pi)) != 0:
			return
	var biome: StringName = col.get_biome(Vector3i(lx, pi.y, lz))
	var def := _pick_def(rng, category, biome)
	if def == null:
		return
	var chunk_count: int = int(cfg["chunk_count"])
	var ctx := _build_ctx(world, pos, col, c, lx, lz, chunk_count, category)
	var can_spawn: Callable = cfg["can_spawn"]
	if not bool(can_spawn.call(def, pos, ctx)):
		return
	_spawn_group(world, player, def, pos, col, c, chunk_count, rng, can_spawn, category)

static func _generic_table(category: StringName) -> Dictionary:
	var merged := {}
	if category == &"hostile":
		var st_v: Variant = _Rule.value(&"spawn_table")
		if st_v is Dictionary:
			var table: Dictionary = (st_v as Dictionary).get(String(_BIOME), {})
			for k_v: Variant in table.keys():
				merged[k_v] = int(table[k_v])
		var ex_v: Variant = _Rule.value(&"spawn_table_extra")
		if ex_v is Dictionary:
			var ex: Dictionary = ex_v
			for k_v: Variant in ex.keys():
				merged[k_v] = int(ex[k_v])
	else:
		var t2: Variant = _Rule.value(_table_key(category))
		if t2 is Dictionary:
			var td: Dictionary = t2
			for k_v: Variant in td.keys():
				merged[k_v] = int(td[k_v])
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
	var td: Dictionary = t_v
	for k_v: Variant in td.keys():
		out[k_v] = int(td[k_v])
	return out

static func _compiled_table(category: StringName, biome: StringName) -> Array:
	var t_now: int = int(Mc.clock.tick_count) if Mc.clock != null else -1
	var cb: Callable = Mc.hooks.get_hook(&"rule") if Mc.hooks != null else Callable()
	var cb_h: int = cb.hash()
	var cb_o: int = cb.get_object_id()
	if t_now != _wt_tick or cb_h != _wt_cb_h or cb_o != _wt_cb_o:
		_wt_cache.clear()
		_wt_tick = t_now
		_wt_cb_h = cb_h
		_wt_cb_o = cb_o
	var key := [category, biome]
	if t_now > 0 and _wt_cache.has(key):
		return _wt_cache[key]
	var merged := _biome_table(category, biome)
	if merged.is_empty():
		merged = _generic_table(category)
	var total := 0
	var ids: Array[StringName] = []
	var wts := PackedInt32Array()
	for k_v: Variant in merged.keys():
		var w := int(merged[k_v])
		total += w
		ids.append(StringName(String(k_v)))
		wts.append(w)
	var compiled := [total, ids, wts]
	if t_now > 0:
		_wt_cache[key] = compiled
	return compiled

static func _pick_def(rng: RandomNumberGenerator, category := &"hostile", biome := &"") -> McEntityDef:
	var comp := _compiled_table(category, biome)
	var total: int = int(comp[0])
	if total <= 0:
		return null
	var ids: Array[StringName] = comp[1]
	var wts: PackedInt32Array = comp[2]
	var n := ids.size()
	var ents := Mc.entities
	for _attempt in range(3):
		var r := rng.randi_range(1, total)
		var id := &""
		for i in range(n):
			r -= wts[i]
			if r <= 0:
				id = ids[i]
				break
		if id != &"" and ents._defs.has(id):
			var def: McEntityDef = ents._defs[id]
			if def.category == category \
					or (category == &"passive" and def.category == &"neutral"):
				return def
		elif id != &"":
			continue
	return null

static func _table_weight_total(category: StringName, biome := &"") -> int:
	return int(_compiled_table(category, biome)[0])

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
			if category == &"aquatic":
				p = _pick_water_y(world, col, c, lx, lz)
			else:
				p = _pick_y(world, col, c, lx, lz, int(ceilf(def.hitbox.y)))
			if p == Vector3.ZERO:
				continue
			var ctx := _build_ctx(world, p, col, c, lx, lz, chunk_count, category, from_generation)
			if not bool(can_spawn.call(def, p, ctx)):
				continue
		Mc.entities.spawn(def.id, p, {&"mc:gen_home": [int(c.x), int(c.y)]} if from_generation else {})

static func _pick_y(world, col, c: Vector2i, lx: int, lz: int, head_cells: int) -> Vector3:
	if lx < 0 or lx > 15 or lz < 0 or lz > 15:
		return Vector3.ZERO
	var h: int = col.heightmap[lx + 16 * lz]
	var wx: int = (c.x << 4) + lx
	var wz: int = (c.y << 4) + lz
	for dy in range(_SCAN_DEPTH):
		var y := h - dy
		if not _Topo.in_world(y - 1):
			break
		var foot = col.get_block(Vector3i(lx, y - 1, lz))
		if foot == null or foot.is_air() or _opacity(foot) != 15:
			continue
		var ok := true
		for k in range(maxi(head_cells, 1)):
			if not _Topo.in_world(y + k):
				ok = false
				break
			var body = col.get_block(Vector3i(lx, y + k, lz))
			if body != null and not body.is_air() and _opacity(body) >= 15:
				ok = false
				break
		if ok:
			return Vector3(wx + 0.5, y, wz + 0.5)
	return Vector3.ZERO

static func _pick_water_y(world, col, c: Vector2i, lx: int, lz: int) -> Vector3:
	if lx < 0 or lx > 15 or lz < 0 or lz > 15:
		return Vector3.ZERO
	var h: int = col.heightmap[lx + 16 * lz]
	var wx: int = (c.x << 4) + lx
	var wz: int = (c.y << 4) + lz
	for dy in range(_SCAN_DEPTH):
		var y := h - dy
		if not _Topo.in_world(y):
			break
		var st = col.get_block(Vector3i(lx, y, lz))
		if st == null or st.is_air():
			continue
		var d = st.def()
		if d == null or not d.is_fluid or d.light_emission != 0:
			return Vector3.ZERO
		return Vector3(wx + 0.5, y, wz + 0.5)
	return Vector3.ZERO

static func _pick_cave_y(world, col, c: Vector2i, lx: int, lz: int, head_cells: int) -> Vector3:
	if lx < 0 or lx > 15 or lz < 0 or lz > 15:
		return Vector3.ZERO
	var h: int = col.heightmap[lx + 16 * lz]
	var wx: int = (c.x << 4) + lx
	var wz: int = (c.y << 4) + lz
	var depth := 16 * 2
	for dy in range(depth):
		var y := h - _CAVE_TOP - dy
		if not _Topo.in_world(y - 1):
			break
		var foot = col.get_block(Vector3i(lx, y - 1, lz))
		if foot == null or foot.is_air() or _opacity(foot) != 15:
			continue
		var ok := true
		for k in range(maxi(head_cells, 1)):
			if not _Topo.in_world(y + k):
				ok = false
				break
			var body = col.get_block(Vector3i(lx, y + k, lz))
			if body != null and not body.is_air() and _opacity(body) >= 15:
				ok = false
				break
		if ok:
			return Vector3(wx + 0.5, y, wz + 0.5)
	return Vector3.ZERO

static func _opacity(st) -> int:
	var d = st.def() if st != null else null
	return int(d.light_opacity) if d != null else 15

static func _build_ctx(world, pos: Vector3, col, c: Vector2i, lx: int, lz: int,
		chunk_count: int, category := &"hostile", from_generation := false) -> Dictionary:
	var pi := Vector3i(pos)
	var h: int = col.heightmap[lx + 16 * lz]
	var ground := &""
	var foot = col.get_block(Vector3i(lx, pi.y - 1, lz))
	if foot != null:
		ground = foot.def_id
	var b: StringName = col.get_biome(Vector3i(lx, pi.y, lz))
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
	if category == &"aquatic":
		ctx["in_water"] = true
	return ctx
