## spawn_engine.gd — internal
## 职责：刷怪引擎机制（票 W7-05 契约 2）：候选区块 → 随机点 → 环带 → 权重选 def → can_spawn → 成群；票 R2-10：慢节拍类别节拍刻全量扫描 + 列新生成时的被动生物群
## interface: static tick(world, player, rng)（McGame._spawn_tick 每刻调）· static on_column_generated(world, col, c, rng = null)（internal：streamer._gen_commit 列新生成分支调）；无 class_name
## 依赖: Mc（hooks/entities）、rule_defaults；白盒 world 列数据（mc_game T8 恰在上限，经局部转交记票尾）
## 可测性: headless GUT tests/unit/test_spawning_{ring,cap,passive}.gd（_spawn_tick 直连 / tick 白盒，纯函数无 await）
## 禁止事项: 钩子假即结束本区块本刻（一次一 def）；上限不在引擎判（category_count 塞 ctx）；不在钩子 edit/await/spawn；
##   地形生成动物群只走列新生成分支（读档恢复 / LOADING 入表不调，避免与存档实体重复）；数值只经 rule；
##   零包 rule 缺省 0 ⇒ 环带空 ⇒ 天然不刷（双保险）；16/8/2 = 结构常量（T3 global_allow）
extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")

# M1 恒定群系（契约 2 ctx.biome；M1 只 plains，W9+ 世界生成落真实群系）
const _BIOME := &"minecraft:plains"
# 票 W9-04：按类别节拍与 spawn_table 键（hostile 每刻 1；passive / ambient = spawn_passive_interval；
# aquatic M1 不刷——无水体生成，两表均无 aquatic 键 ⇒ 天然不出）
const _CATEGORIES: Array[StringName] = [&"hostile", &"passive", &"ambient"]
const _HOSTILE_BEAT := 1  # 敌对每刻（结构常量，W7-05 原口径）
# 随机点可站格扫描深度 / 身体上方需透光格数（结构常量：人形脚 + 头）
const _SCAN_DEPTH := 8
const _HEAD_CELLS := 2


# 类别节拍：hostile 1；passive / ambient = spawn_passive_interval；0 = 该类不刷（契约 4）
static func _beat(category: StringName) -> int:
	if category == &"hostile":
		return _HOSTILE_BEAT
	return int(_Rule.value(&"spawn_passive_interval"))


# 类别 → spawn_table 键（契约 4：保留扁平表，被动 / 环境另开两键；_table_key）
static func _table_key(category: StringName) -> StringName:
	match category:
		&"passive":
			return &"spawn_table_passive"
		&"ambient":
			return &"spawn_table_ambient"
	return &"spawn_table"


# 每刻入口：候选区块遍历 + 每区块每类别 1 次尝试（spec §7.3「每刻每区块每类别 1 点」）。
# 世界未开 / 无玩家 / 环带空 → 零开销早退；被动 / 环境按节拍日 `n % interval == 0` 才跑。
# 票 R2-03 轮转切片：每刻只扫 ⌈候选 / _SLICE_N⌉ 个候选区块（游标轮转，任一区块 ≤ N 刻必被扫到一次；
# 候选 ≤ _SLICE_MIN 时整批扫 = 小世界 / 夹具口径不变）。原每刻 290 列全扫 ≈ 9 ms/物理帧（R=10），
# 切后 ≤ 1 ms；单列刷怪期望频率降为 1/N（N = 12，cap 池与环带口径不变）。
# 票 R2-10 ①：切片只对每刻类别（hostile）成立——每刻都补回来；passive / ambient 节拍 400 tick 一次，
# 节拍刻若也只扫 k 列则单次节拍尝试数降到 1/N 且无处补回（动物密度同比降一个数量级）⇒ 慢节拍类别节拍刻全量扫描。
const _SLICE_N := 12  # t3:allow 轮转切片 N（性能结构常量；票 R2-03）
const _SLICE_MIN := 25  # t3:allow 每刻最少扫描列数（性能结构常量；票 R2-03）
static var _cursor: int = 0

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
	var n := int(Mc.clock.tick_count)
	# 轮转窗口（仅 hostile 用）：起点游标，长度 ⌈cand / N⌉（下限 _SLICE_MIN），越界回绕；慢节拍类别节拍刻扫全部 cn
	var cn := cand.size()
	var k := maxi(_SLICE_MIN, (cn + _SLICE_N - 1) / _SLICE_N) if cn > 0 else 0
	_cursor = (_cursor + k) % cn if cn > 0 else 0
	for category in _CATEGORIES:
		var beat := _beat(category)
		# 票 R2-03：类别表总权重每刻每类别只算一次（原每候选区块重算 4 次 rule 钩子 + 建表，R=10 时 ~290 列 ≈ 10 ms/刻）
		var weight: int = _table_weight_total(category)
		if beat <= 0 or n % beat != 0 or weight <= 0:
			continue  # 节拍未到 / 节拍 0 = 该类不刷 / 类别表空（零包 / aquatic 不刷）
		# 票 R2-10 ①：慢节拍类别节拍刻全量扫描（k_full = cn）；每刻类别维持轮转切片 k
		var scan := k if category == &"hostile" else cn
		for j in range(scan):
			_try_chunk(world, player, cand[(_cursor + j) % cn], min_d, max_d, chunk_count, rng, category, weight)


# 票 R2-10 ②：列新生成时的被动生物群（原版 1.18+ 区块生成按群系 creature 表成群，周期性刷新只是补充）。
# 内部入口（不进公开 API）：streamer._gen_commit 仅在列新生成分支调；读档恢复 / LOADING 入表路径不调
#（读档的动物走既有实体存档片段，再生成 = 重复）。流程：掷概率 → 随机格找可站格 → spawn_table_passive
# 权重选 def → can_spawn 钩子（草方块 / cap 不绕过）→ _spawn_group 成群。
# 不依赖玩家（进场期尚无玩家）：群以列内随机格落位，ctx.chunk_count = 以该列为中心的 cap 池列数；
# 实体直接入树（Mc.entities.spawn 只要求 def 已注册 + 列已加载，均不依赖玩家）。
# rng：调用方可传；缺省按 hash([world.seed, "spawn_gen", cx, cz]) 逐列派生（同 seed 同动物分布，列序无关）。
# 概率 / 群规模只经 rule（spawn_gen_passive_chance / spawn_gen_group_min / spawn_gen_group_max；零包缺省 0 ⇒ 不刷）。
# 类别上限（lead 裁决，对齐原版区块生成不做 cap 检查）：本路径 ctx 带 from_generation = true（首只 + 群内逐只），
# VanillaPack can_spawn 据此跳过类别上限门，其余条件（草方块等）照旧；周期性刷新的 ctx 不带此键 ⇒ 上限门照常。
const _GEN_TRIES := 4  # t3:allow 列内找可站格的随机格尝试次数（结构常量；票 R2-10）
const _POOL_R := 8  # t3:allow cap 池半径 = 玩家区块 ± 8（结构常量，tick() 同口径；票 R2-10）
static func on_column_generated(world, col, c: Vector2i, rng: RandomNumberGenerator = null) -> void:
	var chance := float(_Rule.value(&"spawn_gen_passive_chance"))
	if world == null or col == null or chance <= 0:
		return  # 零包 / 关地形生成动物
	var weight := _table_weight_total(&"passive")
	if weight <= 0:
		return  # 被动表空 ⇒ 天然不刷
	var r := rng
	if r == null:
		r = RandomNumberGenerator.new()
		r.seed = hash([world.seed, &"spawn_gen", c.x, c.y])
	if r.randf() >= chance:
		return  # 本列不带动物群
	var can_spawn := Mc.hooks.get_hook(&"can_spawn")
	if not can_spawn.is_valid():
		return
	var chunk_count := _cap_pool(world, c)
	for _attempt in range(_GEN_TRIES):
		var lx := r.randi_range(0, 15)
		var lz := r.randi_range(0, 15)
		var pos := _pick_y(world, col, c, lx, lz, _HEAD_CELLS)
		if pos == Vector3.ZERO:
			continue  # 本格无可站位（树冠 / 水面）→ 换格
		var def := _pick_def(r, &"passive")
		if def == null:
			return
		var ctx := _build_ctx(world, pos, col, c, lx, lz, chunk_count, &"passive", true)
		if not bool(can_spawn.call(def, pos, ctx)):
			return  # 钩子假即结束本列（与 _try_chunk 同口径：一次一 def）
		_spawn_group(world, null, def, pos, col, c, chunk_count, r, can_spawn, &"passive",
			_gen_group_size(def, r), true)
		return


# 地形生成动物群的规模：rule 区间有效（max ≥ 1 且 min ≤ max）→ 在区间内抽；否则回落 def.spawn_group
static func _gen_group_size(def: McEntityDef, rng: RandomNumberGenerator) -> int:
	var gmax := int(_Rule.value(&"spawn_gen_group_max"))
	var gmin := int(_Rule.value(&"spawn_gen_group_min"))
	if gmax >= 1 and gmin <= gmax:
		return rng.randi_range(maxi(gmin, 1), gmax)
	return rng.randi_range(def.spawn_group.x, def.spawn_group.y)


# cap 池列数（tick() 同口径：中心区块 ± 8 内已加载列数，上限 289）；地形生成时无玩家 ⇒ 以该列为中心。
# 只走 world.is_loaded（17×17 逐列问，不经列清单反射——T8 缝不增）
static func _cap_pool(world, c: Vector2i) -> int:
	var pool := 0
	for dx in range(-_POOL_R, _POOL_R + 1):
		for dy in range(-_POOL_R, _POOL_R + 1):
			if world.is_loaded(c + Vector2i(dx, dy)):
				pool += 1
	return pool


# 单区块单刻单类别一次尝试（契约 2：随机点 → 环带球距 → ctx → 权重选 def → can_spawn → 成群）
static func _try_chunk(world, player: Node3D, c: Vector2i,
		min_d: float, max_d: float, chunk_count: int, rng: RandomNumberGenerator,
		category: StringName, weight: int) -> void:
	if weight <= 0:
		return  # 类别表空（零包 / aquatic 不刷；调用方每刻算一次）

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
	var def := _pick_def(rng, category)
	var ctx := _build_ctx(world, pos, col, c, lx, lz, chunk_count, category)
	var can_spawn := Mc.hooks.get_hook(&"can_spawn")
	if not can_spawn.is_valid() or not bool(can_spawn.call(def, pos, ctx)):
		return
	_spawn_group(world, player, def, pos, col, c, chunk_count, rng, can_spawn, category)


# 权重选 def：hostile = rule("spawn_table")[biome] 合并 spawn_table_extra；passive / ambient =
# rule(_table_key)[biome]（无 biome 段则直接取表——两新键是全局表非按群系分段，W9-04 契约 4）。
# 未注册 def 跳过重抽（W8 def 渐次落地期防 spawn push_error 刷屏；全量落地后表即全注册）
static func _pick_def(rng: RandomNumberGenerator, category := &"hostile") -> McEntityDef:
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
				return def  # 类别一致才选（hostile 表混入非 hostile def 时拒，cap 计数按类别）
		elif id != &"":
			continue  # 未注册 / 类别不符 → 重抽（W8 渐次落地期口径）
	return null


# 类别表总权重（空表/零包 = 0 ⇒ 该类本区块本刻零开销早退，不抽随机）
static func _table_weight_total(category: StringName) -> int:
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
			merged = t2
	var total := 0
	for w_v: Variant in merged.values():
		total += int(w_v)
	return total


# 成群：n = randi_range(spawn_group.x, y)；同群水平散布 ≤ spawn_pack_spread；逐只重算 pos / ctx
# 并过 can_spawn（空间 + 光度逐只）；成功 → Mc.entities.spawn（entity_spawned 由 spawn 同源发）
# group_size > 0 = 调用方给定规模（票 R2-10 地形生成动物群走 rule 区间）；缺省按 def.spawn_group 抽。
# from_generation = 票 R2-10 地形生成路径（群内逐只的 ctx 同样带 from_generation）
static func _spawn_group(world, _player: Node3D, def: McEntityDef, pos: Vector3, col,
		c: Vector2i, chunk_count: int, rng: RandomNumberGenerator, can_spawn: Callable,
		category := &"hostile", group_size := -1, from_generation := false) -> void:
	var spread := float(_Rule.value(&"spawn_pack_spread"))
	var n := group_size if group_size > 0 else rng.randi_range(def.spawn_group.x, def.spawn_group.y)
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
			var ctx := _build_ctx(world, p, col, c, lx, lz, chunk_count, category, from_generation)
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


# ctx（API §3.11 键表 + 票契约 3 新键 chunk_count + 票 W9-04 新键 category_count 按类别 / ground
# = 脚下方块 id，VanillaPack can_spawn 被动分支读）：sky_light = 有效值（W5-02 已乘昼夜系数）
# 票 R2-10：from_generation 真时多一键 from_generation: true（仅地形生成动物群路径；周期性刷新 ctx 键集不变）
static func _build_ctx(world, pos: Vector3, col, c: Vector2i, lx: int, lz: int,
		chunk_count: int, category := &"hostile", from_generation := false) -> Dictionary:
	var pi := Vector3i(pos)
	var h: int = col.heightmap[lx + 16 * lz]
	var ground := &""
	var foot = world.get_block(Vector3i(pi.x, pi.y - 1, pi.z))
	if foot != null:
		ground = foot.def_id
	var ctx := {
		"category_count": Mc.entities.count_in(category),
		"block_light": world.get_block_light(pi),
		"sky_light": world.get_sky_light(pi),
		"is_surface": pos.y >= float(h - 2),
		"biome": _BIOME,
		"chunk_count": chunk_count,
		"ground": ground,
	}
	if from_generation:
		ctx["from_generation"] = true
	return ctx
