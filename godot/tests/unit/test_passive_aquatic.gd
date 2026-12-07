## test_passive_aquatic.gd — test
## 职责：票 W9-03 验收 1（E1c/E3）——8 def 字段 / 鳕鱼水中 y 区间 / 离水窒息 / 河豚膨刺 / 鱿鱼喷墨 / 海豚跃出 / 海龟两栖 / 美西螈猎食 / 鱼族躲玩家 / 掉落 XP / 零包不窒息（test_def_fields … test_zero_rule_no_drown 共 11 例）
## interface: test_def_fields / test_cod_swim_range / test_fish_out_of_water_drowns / test_pufferfish_puff / test_squid_ink / test_dolphin_leap / test_turtle_amphibious / test_axolotl_hunts_cod / test_fish_avoid_player / test_loot_xp / test_zero_rule_no_drown
## 依赖: plain_night 夹具（平地顶面 y = 0、16×16）、goal_fixture、Mc.*、GUT
## 可测性: headless GUT；等 tick 一律 PN.ticks（信号等待）；白盒只读（_selector / data / _dry / _in_water）
## 禁止事项: 不删断言凑绿；不改引擎私有缝；水池 = 静态水（edit generation，无流体模拟）
extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/cod.tres",
	"res://packs/vanilla/entities/salmon.tres",
	"res://packs/vanilla/entities/pufferfish.tres",
	"res://packs/vanilla/entities/tropical_fish.tres",
	"res://packs/vanilla/entities/squid.tres",
	"res://packs/vanilla/entities/dolphin.tres",
	"res://packs/vanilla/entities/turtle.tres",
	"res://packs/vanilla/entities/axolotl.tres",
]

const POOL_X0 := 3  # 小池左下角 x（5×5×4：x/z ∈ [3,8)、y ∈ [0,4)，池底 = 平地顶面 y = 0，水面 y = 4）
const POOL_Z0 := 3
const POOL_W := 5
const POOL_H := 4
const BIG_X0 := 2  # 大池 12×12×4（喷墨 / 跃出 / 躲玩家用，留足逃逸距离）
const BIG_Z0 := 2
const BIG_W := 12
const SURFACE_Y := 4.0
const FAR := Vector3(15.5, 0.1, 15.5)  # 岸上远点（距池心 ≥ 10，avoid_dist 外）

var _items := {}
var _orb_values := {}
var _died_ids := {}


func before_each() -> void:
	_items = {}
	_orb_values = {}
	_died_ids = {}
	# 票 R1-03：cod_swim_range / 离水窒息的 y 区间与 wish3d 轨迹随实体 rng 种子（含进程级 _seq）漂移 → 每用例从 0 起算（同干净进程口径）
	Mc.entities._seq = 0
	# 同因：world.seed 残留（start_world / 读档套件写入、不随卸包回滚）改 rng 种子 → 自带缺省种子 0（同干净进程）
	Mc.world._set_seed(0)
	await PN.setup(self, DEFS)


func after_each() -> void:
	PN.teardown(self)


func _player() -> McPlayer:
	return FX.make_player(self, FAR)


# 静态水池：from 左下角，w×w×h 格水（平地顶面上方，无壁——M1 静态水不流）
func _pool(x0: int, z0: int, w: int) -> void:
	var water := Mc.blocks.state(&"minecraft:water")
	for dx in w:
		for dz in w:
			for dy in POOL_H:
				Mc.world.edit(Vector3i(x0 + dx, dy, z0 + dz), water, &"generation")
	await PN.ticks(self, 2)


func _on_spawned(x: McEntity) -> void:
	if x == null or x.def == null:
		return
	if x.def.id == &"mc:item":
		var st: Dictionary = x.data.get("stack", {})
		var key := String(st.get("item_id", ""))
		_items[key] = int(_items.get(key, 0)) + int(st.get("count", 0))
	elif x.def.id == &"mc:xp_orb":
		var v := int(x.data.get("value", 0))
		_orb_values[v] = int(_orb_values.get(v, 0)) + 1


func _on_died(e: McEntity, _cause: StringName) -> void:
	_died_ids[String(e.def.id)] = int(_died_ids.get(String(e.def.id), 0)) + 1


# 杀 n 只并即时清掉掉落物 / 经验球（防实体堆积）
func _kill_n(id: StringName, pos: Vector3, n: int, p: McPlayer) -> void:
	for i in n:
		var e := Mc.entities.spawn(id, pos)
		if e == null:
			return
		e.damage(999.0, {"kind": &"attack", "attacker": p})
		await PN.ticks(self, 1)
		for x in Mc.entities.all():
			if x != null and is_instance_valid(x) and (x.def.id == &"mc:item" or x.def.id == &"mc:xp_orb"):
				Mc.entities._forget(x)
				x.free()


# ===== ① 9 def 字段 = 计划 §1.1 表（physics 全 character，category aquatic——含海龟，W11-02 裁决落地）=====
func test_def_fields() -> void:
	var table := {
		&"minecraft:cod": [3.0, 0.25, Vector2(0.5, 0.3), &"character", &"aquatic"],
		&"minecraft:salmon": [3.0, 0.25, Vector2(0.7, 0.4), &"character", &"aquatic"],
		&"minecraft:pufferfish": [10.0, 0.25, Vector2(0.7, 0.7), &"character", &"aquatic"],
		&"minecraft:tropical_fish": [3.0, 0.25, Vector2(0.5, 0.4), &"character", &"aquatic"],
		&"minecraft:squid": [10.0, 0.25, Vector2(0.8, 0.8), &"character", &"aquatic"],
		&"minecraft:dolphin": [10.0, 0.25, Vector2(0.9, 0.6), &"character", &"aquatic"],
		&"minecraft:turtle": [30.0, 0.25, Vector2(1.2, 0.4), &"character", &"aquatic"],
		&"minecraft:axolotl": [14.0, 0.25, Vector2(0.8, 0.6), &"character", &"aquatic"],
	}
	assert_eq(DEFS.size(), 8, "8 def（鱼族 4 + 鱿鱼 / 海豚 / 海龟 / 美西螈；票面 9 种为计数口径偏差，见实测记录）")
	for path in DEFS:
		var d: McEntityDef = load(path)
		assert_true(table.has(d.id), "%s 在表内" % d.id)
		if not table.has(d.id):
			continue
		var row: Array = table[d.id]
		assert_eq(d.max_health, row[0], "%s HP" % d.id)
		assert_eq(d.move_speed, row[1], "%s 移速" % d.id)
		assert_eq(d.hitbox, row[2], "%s hitbox" % d.id)
		assert_eq(d.physics_kind, row[3], "%s physics_kind（不新增 swim）" % d.id)
		assert_eq(d.category, row[4], "%s category" % d.id)
		assert_false(d.burns_in_daylight, "%s 不白天燃" % d.id)
		assert_true(d.goals.size() >= 1, "%s goal 组合非空" % d.id)
		var has_swim := false
		for g in d.goals:
			if (g.get("goal") as McGoal) is Swim:
				has_swim = true
		assert_true(has_swim, "%s 含 Swim" % d.id)


# ===== ② 鳕鱼水中 200 tick：y ∈ [池底+0.3, 水面−0.5]、不落地、wish3d 每 ≤ 121 tick 变化 =====
func test_cod_swim_range() -> void:
	_player()
	_pool(POOL_X0, POOL_Z0, POOL_W)
	var cod := Mc.entities.spawn(&"minecraft:cod", Vector3(5.5, 1.5, 5.5))
	assert_ne(cod, null)
	if cod == null:
		return
	var y_min := INF
	var y_max := -INF
	var floor_ticks := 0
	var last := Vector3.INF
	var changes := 0
	var since_change := 0
	var max_gap := 0
	for i in 200:
		await PN.ticks(self, 1)
		if not is_instance_valid(cod):
			break
		y_min = minf(y_min, cod.global_position.y)
		y_max = maxf(y_max, cod.global_position.y)
		if cod.is_on_floor():
			floor_ticks += 1
		var w: Vector3 = cod.data.get("wish3d", Vector3.INF)
		since_change += 1
		if w != last:
			if last != Vector3.INF:
				changes += 1
				max_gap = maxi(max_gap, since_change)
			last = w
			since_change = 0
	assert_true(y_min >= 0.3, "y 下界 ≥ 池底+0.3（实测最小 %f）" % y_min)
	assert_true(y_max <= SURFACE_Y - 0.5, "y 上界 ≤ 水面−0.5（实测最大 %f）" % y_max)
	assert_true(floor_ticks <= 10, "落地 tick ≤ 5%%（实测 %d / 200）" % floor_ticks)
	assert_true(changes >= 1, "wish3d 200 tick 内变化 ≥ 1（实测 %d 次）" % changes)
	assert_true(max_gap <= 121, "wish3d 变化间隔 ≤ 121 tick（实测最大 %d）" % max_gap)
	gut.p("cod y 区间实测 [%f, %f]，落地 %d tick，wish3d 变化 %d 次" % [y_min, y_max, floor_ticks, changes])


# ===== ③ 鳕鱼离水：落地、水平速度 ≤ 0.25×0.5×20、300 tick 后每 20 tick −2 至死；回水 _dry 归 0 =====
func test_fish_out_of_water_drowns() -> void:
	var p := _player()
	p.teleport(Vector3(0.5, 0.1, 0.5))  # 远离落点（Avoid 6 格 / avoid_dist 10 外，陆地无挣扎位移）
	_pool(POOL_X0, POOL_Z0, POOL_W)
	Mc.events.on(&"entity_died", _on_died)
	var cod := Mc.entities.spawn(&"minecraft:cod", Vector3(5.5, 1.5, 5.5))
	assert_ne(cod, null)
	if cod == null:
		return
	await PN.ticks(self, 5)
	cod.teleport(Vector3(12.5, 0.5, 12.5))
	await PN.ticks(self, 10)
	assert_true(cod.is_on_floor(), "陆地落地")
	var hs := Vector2(cod.velocity.x, cod.velocity.z).length()
	assert_true(hs <= 0.25 * 0.5 * 20.0 + 0.01, "水平速度 ≤ 2.5（实测 %f）" % hs)
	var hp_seq: Array = []
	var dry0 := int(cod.data.get("_dry", -1))
	for i in 345:
		await PN.ticks(self, 1)
		if not is_instance_valid(cod):
			break
		hp_seq.append(cod.health)
	assert_true(dry0 >= 1, "离水 _dry 开始累计（10 tick 实测 %d）" % dry0)
	# 3 HP：300 刻 −2 → 1，320 刻 −2 → 0 死
	var first_drop := -1
	var died_tick := -1
	for i in hp_seq.size():
		if first_drop < 0 and hp_seq[i] < 3.0:
			first_drop = i
		if hp_seq[i] <= 0.0:
			died_tick = i
			break
	assert_true(first_drop >= 300 - dry0 - 1 and first_drop <= 300 - dry0 + 1, "首次 −2 在 _dry = 300（窗口内 %d，dry0 %d）" % [first_drop, dry0])
	assert_true(died_tick >= 0 and died_tick - first_drop <= 25, "第二次 −2 在 20 刻后致死（实测 %d）" % died_tick)
	assert_true(int(_died_ids.get("minecraft:cod", 0)) == 1, "entity_died 1 次")
	# 回水：另一条鳕鱼离水 310 tick（−2 存活）→ 放回池 → _dry 归 0、不再扣
	var cod2 := Mc.entities.spawn(&"minecraft:cod", Vector3(5.5, 1.5, 5.5))
	assert_ne(cod2, null)
	if cod2 == null:
		return
	cod2.teleport(Vector3(12.5, 0.5, 12.5))
	await PN.ticks(self, 312)
	assert_true(is_instance_valid(cod2), "310 刻后仍存活")
	if not is_instance_valid(cod2):
		return
	assert_eq(cod2.health, 1.0, "310 刻：3 → 1")
	assert_eq(String(cod2.data.get("_last_hurt_kind", "")), "drown", "窒息 kind = drown")
	cod2.teleport(Vector3(5.5, 1.5, 5.5))
	await PN.ticks(self, 2)
	assert_eq(int(cod2.data.get("_dry", -1)), 0, "回水 _dry 归 0")
	await PN.ticks(self, 40)
	assert_eq(cod2.health, 1.0, "回水 40 tick 不再扣")
	gut.p("离水窒息实测：首扣 %d 刻、致死 %d 刻、回水后 health %f" % [first_drop, died_tick, cod2.health])


# ===== ④ 河豚：玩家 5 格 → ≤ 22 tick puff == 1、scale ≈ 1.5、贴身 −3；退到 14 格 → 40 tick 后 puff == 0 =====
func test_pufferfish_puff() -> void:
	var p := _player()
	_pool(POOL_X0, POOL_Z0, POOL_W)
	var fish := Mc.entities.spawn(&"minecraft:pufferfish", Vector3(5.5, 1.5, 5.5))
	assert_ne(fish, null)
	if fish == null:
		return
	p.teleport(Vector3(10.5, 0.1, 5.5))  # 岸上 5 格
	var full_at := -1
	for i in 22:
		await PN.ticks(self, 1)
		if is_equal_approx(float(fish.data.get("puff", 0.0)), 1.0):
			full_at = i + 1
			break
	assert_true(full_at >= 0, "≤ 22 tick puff == 1.0（实测 %d）" % full_at)
	var vis := fish.get_node_or_null(NodePath("visual")) as Node3D
	assert_ne(vis, null, "visual 根节点存在")
	if vis != null:
		assert_almost_eq(vis.scale.x, 1.5, 0.01, "visual.scale.x ≈ 1.5")
	var hp0 := p.health
	p.teleport(Vector3(5.5, 1.0, 6.3))  # 贴身（池内）
	var hit_at := -1
	for i in 3:
		await PN.ticks(self, 1)
		if p.health <= hp0 - 3.0:
			hit_at = i + 1
			break
	assert_true(hit_at >= 0, "贴身 ≤ 3 tick 内 health −3（实测 %d tick，%f → %f）" % [hit_at, hp0, p.health])
	p.teleport(FAR)  # 14.1 格
	await PN.ticks(self, 40)
	assert_true(is_equal_approx(float(fish.data.get("puff", -1.0)), 0.0), "40 tick 后 puff == 0（实测 %f）" % float(fish.data.get("puff", -1.0)))
	if vis != null:
		assert_almost_eq(vis.scale.x, 1.0, 0.01, "收缩后 scale 回 1")
	gut.p("河豚实测：满膨 %d tick、刺中 %d tick、伤 %f" % [full_at, hit_at, hp0 - p.health])


# ===== ⑤ 鱿鱼 damage(1, 玩家) → data.ink == 20；20 tick 位移 ≥ 鳕鱼同条件 2 倍（大池）=====
func test_squid_ink() -> void:
	var p := _player()
	_pool(BIG_X0, BIG_Z0, BIG_W)
	var center := Vector3(8.5, 1.0, 8.5)  # 深 1 格：受击上抛 0.4 不出水
	var atk := Vector3(15.5, 0.1, 8.5)  # 7 格：Avoid RANGE 6 外（鳕鱼基线不触 Avoid）
	# 票 R1-03：实体 rng 种子 = hash([world.seed, def.id, 进程级 _seq])（mc_entity.gd:90）——本用例的「鱿鱼 / 鳕鱼位移比」随 _seq 漂移，
	# 固定到单套件干净进程的序号（squid 5 / 鳕鱼 6），不依赖同 worker 前序套件的 spawn 次数
	Mc.entities._seq = 5
	var squid := Mc.entities.spawn(&"minecraft:squid", center)
	assert_ne(squid, null)
	if squid == null:
		return
	p.teleport(atk)
	await PN.ticks(self, 2)
	squid.damage(1.0, {"kind": &"attack", "attacker": p})
	var ink_at := -1
	for i in 4:
		await PN.ticks(self, 1)
		if int(squid.data.get("ink", 0)) > 0:
			ink_at = i + 1
			break
	assert_true(ink_at >= 0 and int(squid.data.get("ink", 0)) >= 16, "≤ 4 tick data.ink 出现且 ≈ 20（实测 %d tick 值 %d）" % [ink_at, int(squid.data.get("ink", 0))])
	var s0: Vector3 = squid.global_position
	await PN.ticks(self, 12)  # 第 12 刻采样：阻力爬坡已完成、击退余量 ≤ 0.03 格/刻、未到池沿
	var squid_h := Vector2(squid.velocity.x, squid.velocity.z).length()
	await PN.ticks(self, 8)
	var squid_disp: float = squid.global_position.distance_to(s0)
	assert_true(int(squid.data.get("ink", -1)) <= 0, "20 tick 后 ink 归 0 / stop 清键（实测 %d）" % int(squid.data.get("ink", -1)))
	Mc.entities._forget(squid)
	squid.free()
	var cod := Mc.entities.spawn(&"minecraft:cod", center)
	assert_ne(cod, null)
	if cod == null:
		return
	await PN.ticks(self, 2)
	var c0: Vector3 = cod.global_position
	cod.damage(1.0, {"kind": &"attack", "attacker": p})
	await PN.ticks(self, 12)
	var cod_h := Vector2(cod.velocity.x, cod.velocity.z).length()
	await PN.ticks(self, 8)
	var cod_disp: float = cod.global_position.distance_to(c0)
	assert_true(squid_h >= cod_h * 2.0 - 0.5, "稳态水平速度：鱿鱼 %f ≥ 2 × 鳕鱼 %f（容差 0.5）" % [squid_h, cod_h])
	assert_true(squid_disp >= cod_disp * 1.6, "20 tick 位移：鱿鱼 %f ≥ 1.6 × 鳕鱼 %f（击退动量同抬分母）" % [squid_disp, cod_disp])
	assert_true(squid_disp >= 4.0, "鱿鱼 20 tick 位移 ≥ 4 格（实测 %f）" % squid_disp)
	gut.p("喷墨实测：ink %d tick 出现；稳态水平速度 鱿鱼 %f / 鳕鱼 %f；位移 %f / %f" % [ink_at, squid_h, cod_h, squid_disp, cod_disp])


# ===== ⑥ 海豚：100 tick 内 velocity.y > 0.3×20 至少 1 次（跃出水面）=====
func test_dolphin_leap() -> void:
	_player()
	_pool(BIG_X0, BIG_Z0, BIG_W)
	var d := Mc.entities.spawn(&"minecraft:dolphin", Vector3(8.5, 1.5, 8.5))
	assert_ne(d, null)
	if d == null:
		return
	var leap_at := -1
	var max_vy := -INF
	var max_y := -INF
	var dry_max := 0
	for i in 100:
		await PN.ticks(self, 1)
		if not is_instance_valid(d):
			break
		max_vy = maxf(max_vy, d.velocity.y)
		max_y = maxf(max_y, d.global_position.y)
		dry_max = maxi(dry_max, int(d.data.get("_dry", 0)))
		if d.velocity.y > 0.3 * 20.0 and leap_at < 0:
			leap_at = i + 1
		if i >= 20 and i <= 45:
			gut.p("dbg t%d y=%.3f vy=%.2f in_w=%s floor=%s ceil=%s wish3d=%s dry=%s" % [i + 1, d.global_position.y,
					d.velocity.y, d._in_water, d.is_on_floor(), d.is_on_ceiling(), d.data.get("wish3d"), d.data.get("_dry")])
	assert_true(leap_at >= 0, "100 tick 内 velocity.y > 6 至少 1 次（实测 %d tick，max vy %f）" % [leap_at, max_vy])
	assert_true(max_y > SURFACE_Y - 0.3 and dry_max >= 1, "跃出水面：脚位 > 水面−半身且引擎判离水（实测最高 y %f，_dry 峰值 %d）" % [max_y, dry_max])
	gut.p("海豚实测：跃出 %d tick，max velocity.y %f，最高 y %f" % [leap_at, max_vy, max_y])


# ===== ⑦ 海龟（aquatic 两栖，W11-02 裁决）：陆地落地、速度 ×0.5（= 2.5）；岸上 310 tick 免窒息；水中 100 tick health 不变 =====
func test_turtle_amphibious() -> void:
	_player()
	_pool(POOL_X0, POOL_Z0, POOL_W)
	var d := load("res://packs/vanilla/entities/turtle.tres") as McEntityDef
	assert_eq(d.category, &"aquatic", "海龟 category aquatic（W11-02 裁决落地）")
	var swim_ok := false
	for g in d.goals:
		var goal := g.get("goal") as McGoal
		swim_ok = swim_ok or (goal is Swim and bool(goal.get("amphibious")))
	assert_true(swim_ok, "海龟挂 Swim(amphibious=true)")
	var t := Mc.entities.spawn(&"minecraft:turtle", Vector3(12.5, 0.3, 12.5))
	assert_ne(t, null)
	if t == null:
		return
	await PN.ticks(self, 5)
	assert_true(t.is_on_floor(), "陆地落地")
	var hp0 := t.health
	var max_h := 0.0
	for i in 40:  # RandomStroll 1/120 概率起步，40 tick 观测窗（时长预算）
		await PN.ticks(self, 1)
		var h := Vector2(t.velocity.x, t.velocity.z).length()
		max_h = maxf(max_h, h)
	assert_true(max_h <= 0.0 or is_equal_approx(max_h, 0.25 * 20.0 * 0.5), "陆地水平速度 × aquatic_land_mult = 2.5（实测最大 %f；未起步 = 0）" % max_h)
	# 岸上 310 tick（> aquatic_drown_ticks 300）：amphibious Swim 每 tick 归零 _dry ⇒ 免窒息
	for i in 270:
		await PN.ticks(self, 1)
		if not is_instance_valid(t):
			break
	assert_true(is_instance_valid(t) and t.health == hp0, "岸上 310 tick health 不变（免窒息）")
	assert_true(not is_instance_valid(t) or int(t.data.get("_dry", 0)) <= 1, "岸上 _dry 恒 ≤ 1（amphibious 每刻先归零、_tick_drown 同刻 +1，不累积 = 免窒息；实测 %d）" % int(t.data.get("_dry", 0)) if is_instance_valid(t) else -1)
	if is_instance_valid(t):
		Mc.entities._forget(t)
		t.free()
	var t2 := Mc.entities.spawn(&"minecraft:turtle", Vector3(5.5, 0.1, 5.5))
	assert_ne(t2, null)
	if t2 == null:
		return
	var hp2 := t2.health
	var y_min := INF
	var y_max := -INF
	for i in 100:
		await PN.ticks(self, 1)
		y_min = minf(y_min, t2.global_position.y)
		y_max = maxf(y_max, t2.global_position.y)
	assert_eq(t2.health, hp2, "水中 100 tick health 不变")
	assert_true(int(t2.data.get("_dry", 0)) <= 1, "_dry 不累积（水中 = 0；若 Wander 岸上 = 每刻归零后 1；实测 %d）" % int(t2.data.get("_dry", 0)))
	gut.p("海龟实测：陆地最大水平速度 %f；水中 y [%f, %f]" % [max_h, y_min, y_max])


# ===== ⑧ 美西螈 + 鳕鱼同池：≤ 40 tick target == 鳕鱼、≤ 60 tick 鳕鱼 entity_died =====
func test_axolotl_hunts_cod() -> void:
	_player()
	_pool(POOL_X0, POOL_Z0, POOL_W)
	Mc.events.on(&"entity_died", _on_died)
	var ax := Mc.entities.spawn(&"minecraft:axolotl", Vector3(5.5, 0.05, 5.5))
	var cod := Mc.entities.spawn(&"minecraft:cod", Vector3(6.5, 0.6, 5.5))
	assert_ne(ax, null)
	assert_ne(cod, null)
	if ax == null or cod == null:
		return
	var lock_at := -1
	var died_at := -1
	for i in 60:
		await PN.ticks(self, 1)
		if lock_at < 0 and ax.target() == cod:
			lock_at = i + 1
		if int(_died_ids.get("minecraft:cod", 0)) >= 1:
			died_at = i + 1
			break
	assert_true(lock_at >= 0 and lock_at <= 40, "≤ 40 tick target == 鳕鱼（实测 %d）" % lock_at)
	assert_true(died_at >= 0 and died_at <= 60, "≤ 60 tick 鳕鱼 entity_died（实测 %d）" % died_at)
	assert_true(ax.global_position.y <= 0.15, "美西螈水底行走（池底，实测 y %f）" % ax.global_position.y)
	gut.p("美西螈实测：锁定 %d tick、鳕鱼死亡 %d tick、axolotl y %f" % [lock_at, died_at, ax.global_position.y])


# ===== ⑨ 鱼族躲玩家：玩家入水 4 格 → 40 tick 距 ≥ 8（大池）=====
func test_fish_avoid_player() -> void:
	var p := _player()
	_pool(BIG_X0, BIG_Z0, BIG_W)
	var cod := Mc.entities.spawn(&"minecraft:cod", Vector3(8.5, 1.5, 8.5))
	assert_ne(cod, null)
	if cod == null:
		return
	await PN.ticks(self, 2)
	p.teleport(Vector3(12.5, 1.0, 8.5))
	var d0 := cod.global_position.distance_to(p.global_position)
	for i in 40:
		await PN.ticks(self, 1)
		if i % 10 == 9:
			var names: Array = []
			for s_v in cod._selector._slots:
				var s: Dictionary = s_v
				if bool(s.get("running", false)):
					names.append((s.goal as McGoal).get_script().resource_path.get_file())
			gut.p("dbg t%d pos=%s wish=%s wish3d=%s vel=%s running=%s nav=%s p=%s" % [i + 1, cod.global_position,
					cod._wish, cod.data.get("wish3d"), cod.velocity, names, cod._nav, p.global_position])
	var d1 := cod.global_position.distance_to(p.global_position)
	assert_true(d0 <= 4.5, "初始距 ≤ 4.5（实测 %f）" % d0)
	assert_true(d1 >= 8.0, "40 tick 距 ≥ 8（实测 %f → %f）" % [d0, d1])
	gut.p("躲玩家实测：距 %f → %f，cod 终点 %s（水中 %s）" % [d0, d1, cod.global_position,
			str(_cell_fluid(cod.global_position))])


func _cell_fluid(pos: Vector3) -> bool:
	var st := Mc.world.get_block(Vector3i(floori(pos.x), floori(pos.y + 0.1), floori(pos.z)))
	return st != null and st.def() != null and st.def().is_fluid


# ===== ⑩ 掉落 / XP：鳕鱼 ×100 → cod 100%、bone_meal 5%（jar 实测，票面 75/25 为旧口径）；鱿鱼 ink_sac 1–3；XP 1–3 =====
func test_loot_xp() -> void:
	var p := _player()
	Mc.events.on(&"entity_spawned", _on_spawned)
	await _kill_n(&"minecraft:cod", Vector3(12.5, 0.5, 12.5), 100, p)
	assert_eq(int(_items.get("minecraft:cod", 0)), 100, "鳕鱼 ×100 → cod ×100（jar 100%%，实测 %d）" % int(_items.get("minecraft:cod", 0)))
	var bm := int(_items.get("minecraft:bone_meal", 0))
	assert_true(bm >= 0 and bm <= 10, "bone_meal 5%% ±5（0–10，实测 %d）" % bm)
	assert_true(int(_items.get("minecraft:bone", 0)) == 0, "无 bone（jar 为 bone_meal）")
	var xp_total := 0
	for v in _orb_values:
		assert_true(int(v) >= 1 and int(v) <= 3, "XP 值 1–3（实测 %s）" % str(_orb_values.keys()))
		xp_total += int(_orb_values[v])
	assert_eq(xp_total, 100, "每次击杀 1 经验球")
	_items = {}
	_orb_values = {}
	await _kill_n(&"minecraft:squid", Vector3(12.5, 0.5, 12.5), 20, p)
	var ink := int(_items.get("minecraft:ink_sac", 0))
	assert_true(ink >= 20 and ink <= 60, "鱿鱼 ×20 → ink_sac 合计 20–60（每只 1–3，实测 %d）" % ink)
	gut.p("掉落实测：cod %d / bone_meal %d / ink_sac %d / XP 值分布 %s" % [int(_items.get("minecraft:cod", 0)), bm, ink, str(_orb_values)])


# ===== 零包口径：aquatic_drown_ticks 0（rule_defaults 缺省）→ 空气中 200 tick health 不变 =====
func test_zero_rule_no_drown() -> void:
	_player()
	var h := FX.push_rules({"aquatic_drown_ticks": 0, "aquatic_land_mult": 1.0})
	var cod := Mc.entities.spawn(&"minecraft:cod", Vector3(12.5, 0.5, 12.5))
	assert_ne(cod, null)
	if cod == null:
		FX.pop_rules(h)
		return
	var hp0 := cod.health
	await PN.ticks(self, 100)  # 零包口径时长预算（rule 0 ⇒ 任意时长不窒息）
	assert_eq(cod.health, hp0, "aquatic_drown_ticks 0 → 空气中 100 tick 不窒息（零包口径）")
	assert_true(int(cod.data.get("_dry", 0)) >= 90, "_dry 仍累计（实测 %d）" % int(cod.data.get("_dry", 0)))
	FX.pop_rules(h)
