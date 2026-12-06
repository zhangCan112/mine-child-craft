## spawn_engine.gd — internal
## 职责：刷怪引擎机制（票 W7-05 契约 2）：候选区块 → 随机点 → 环带 → 权重选 def → can_spawn → 成群
## interface: static tick(world, player, rng)（McGame._spawn_tick 每刻调；无 class_name）
## 依赖: Mc（hooks/entities）、rule_defaults；白盒 world 列数据（mc_game T8 恰在上限，经局部转交记票尾）
## 可测性: headless GUT tests/unit/test_spawning.gd（_spawn_tick 直连，纯函数无 await）
## 禁止事项: 钩子假即结束本区块本刻（一次一 def）；上限不在引擎判（category_count 塞 ctx）；不在钩子 edit/await/spawn；
##   零包 rule 缺省 0 ⇒ 环带空 ⇒ 天然不刷（双保险）；16/8/2 = 结构常量（T3 global_allow）
extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

# M1 恒定群系（契约 2 ctx.biome；M1 只 plains，W9+ 世界生成落真实群系）
const _BIOME := &"minecraft:plains"
# M1 每刻节拍类别（passive 400 tick 节拍 W9–10 开）
const _CATEGORY := &"hostile"
# 随机点可站格扫描深度 / 身体上方需透光格数（结构常量：人形脚 + 头）
const _SCAN_DEPTH := 8
const _HEAD_CELLS := 2


# 每刻入口：候选区块遍历 + 每区块 1 次尝试。世界未开 / 无玩家 / 环带空 → 零开销早退。
static func tick(world, player: Node3D, rng: RandomNumberGenerator) -> void:
	if world == null or player == null or not is_instance_valid(player):
		return
	var max_d := float(_Rule.value(&"spawn_max_dist"))
	if max_d <= 0:
		return  # 零包 / 关刷怪
	var min_d := float(_Rule.value(&"spawn_min_dist"))
	var cols_v: Variant = world.get("_columns")
	if not (cols_v is Dictionary):
		return
	var cols: Dictionary = cols_v
	var pc := _Topo.chunk_of(_Topo.floor_pos(player.global_position))
	var cand: Array[Vector2i] = []
	var pool := 0  # cap 池 = 玩家区块 ± 8（17×17 = 289，V#41 原口径）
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
	for c in cand:
		_try_chunk(world, player, c, min_d, max_d, chunk_count, rng)


# 单区块单刻一次尝试（契约 2：随机点 → 环带球距 → ctx → 权重选 def → can_spawn → 成群）
static func _try_chunk(world, player: Node3D, c: Vector2i,
		min_d: float, max_d: float, chunk_count: int, rng: RandomNumberGenerator) -> void:
	var col_v: Variant = world.get("_columns").get(c)
	if col_v == null:
		return
	var col = col_v
	var lx := rng.randi_range(0, 15)
	var lz := rng.randi_range(0, 15)
	var pos := _pick_y(world, col, c, lx, lz, 2)
	if pos == Vector3.ZERO:
		return  # 列内无可站格（前 8 格扫尽）
	var d := pos.distance_to(player.global_position)
	if d < min_d or d >= max_d:
		return  # 环带外不调钩子（省 iPad 开销）
	var def := _pick_def(rng)
	if def == null:
		return
	var ctx := _build_ctx(world, pos, col, c, lx, lz, chunk_count)
	var can_spawn := Mc.hooks.get_hook(&"can_spawn")
	if not can_spawn.is_valid() or not bool(can_spawn.call(def, pos, ctx)):
		return
	_spawn_group(world, player, def, pos, col, c, chunk_count, rng, can_spawn)


# 权重选 def：rule("spawn_table")[biome] 合并 spawn_table_extra；按权重抽 1 个 def id。
# 未注册 def 跳过重抽（W8 def 渐次落地期防 spawn push_error 刷屏；全量落地后表即全注册）
static func _pick_def(rng: RandomNumberGenerator) -> McEntityDef:
	var table: Dictionary = _Rule.value(&"spawn_table").get(String(_BIOME), {})
	var merged := {}
	for k_v: Variant in table.keys():
		merged[k_v] = int(table[k_v])
	for k_v: Variant in _Rule.value(&"spawn_table_extra").keys():
		merged[k_v] = int(_Rule.value(&"spawn_table_extra")[k_v])
	if merged.is_empty():
		return null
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
			return ents._defs[id]
	return null


# 成群：n = randi_range(spawn_group.x, y)；同群水平散布 ≤ spawn_pack_spread；逐只重算 pos / ctx
# 并过 can_spawn（空间 + 光度逐只）；成功 → Mc.entities.spawn（entity_spawned 由 spawn 同源发）
static func _spawn_group(world, _player: Node3D, def: McEntityDef, pos: Vector3, col,
		c: Vector2i, chunk_count: int, rng: RandomNumberGenerator, can_spawn: Callable) -> void:
	var spread := float(_Rule.value(&"spawn_pack_spread"))
	var n := rng.randi_range(def.spawn_group.x, def.spawn_group.y)
	var origin := _Topo.chunk_origin(c)
	for i in range(n):
		var p := pos
		if i > 0:
			# 圆盘均匀散布（半径 spread/2 ⇒ 两两水平距 ≤ spread，V#38「同群水平相距 ≤5」口径）
			var ang := rng.randf() * TAU
			var mag := sqrt(rng.randf()) * spread * 0.5
			var lx := clampi(int(roundf(pos.x - origin.x + cos(ang) * mag)), 0, 15)
			var lz := clampi(int(roundf(pos.z - origin.z + sin(ang) * mag)), 0, 15)
			p = _pick_y(world, col, c, lx, lz, int(ceilf(def.hitbox.y)))
			if p == Vector3.ZERO:
				continue  # 群内该只无位 → 静默跳过（契约 2 ⑥）
			var ctx := _build_ctx(world, p, col, c, lx, lz, chunk_count)
			if not bool(can_spawn.call(def, p, ctx)):
				continue
		Mc.entities.spawn(def.id, p, {})  # entity_spawned 由 spawn 同源发（API §3.10）


# 随机点 y：从列 heightmap 向下扫前 SCAN_DEPTH 个"可站格"取第一个（最高者）。
# 可站 = 脚下 light_opacity == 15 且其上 HEAD_CELLS 格 < 15。无 → Vector3.ZERO。
# head_cells：群体逐只重算时传 ceil(def.hitbox.y)；首点未知 def 传 _HEAD_CELLS（人形近似）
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


# ctx（API §3.11 键表 + 票契约 3 新键 chunk_count）：sky_light = 有效值（W5-02 已乘昼夜系数）
static func _build_ctx(world, pos: Vector3, col, c: Vector2i, lx: int, lz: int,
		chunk_count: int) -> Dictionary:
	var pi := Vector3i(pos)
	var h: int = col.heightmap[lx + 16 * lz]
	return {
		"category_count": Mc.entities.count_in(_CATEGORY),
		"block_light": world.get_block_light(pi),
		"sky_light": world.get_sky_light(pi),
		"is_surface": pos.y >= float(h - 2),
		"biome": _BIOME,
		"chunk_count": chunk_count,
	}
