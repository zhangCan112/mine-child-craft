extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _EB := preload("res://mc_engine/internal/elytra_bosses.gd")
const _Col := preload("res://mc_engine/internal/chunk_column.gd")

const VANILLA := "res://packs/vanilla"
const SOUL := &"minecraft:stone"
const SKULL := &"minecraft:cobblestone"
const NONE := Vector3i(-9, -9, -9)

const _X_SOUL: Array = [Vector3i(0, 0, 0), Vector3i(1, 0, 0), Vector3i(2, 0, 0), Vector3i(1, 1, 0)]
const _X_SKULL: Array = [Vector3i(0, 1, 0), Vector3i(1, 2, 0), Vector3i(2, 1, 0)]
const _Z_SOUL: Array = [Vector3i(0, 0, 0), Vector3i(0, 0, 1), Vector3i(0, 0, 2), Vector3i(0, 1, 1)]
const _Z_SKULL: Array = [Vector3i(0, 1, 0), Vector3i(0, 2, 1), Vector3i(0, 1, 2)]

var _rule_handles: Array[int] = []
var _subs: Array = []

func before_each() -> void:
	_WorldReset.reset_all(self)
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")
	var col := _Col.new(0, 0)
	col.state = _Col._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func after_each() -> void:
	for h in _rule_handles:
		Mc.hooks.reset(h)
	_rule_handles.clear()
	for s in _subs:
		Mc.events.off(s)
	_subs.clear()
	_WorldReset.reset_all(self)

func _set_rules(table: Dictionary) -> void:
	_rule_handles.append(Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return table.get(name, d)))

func _fill(pos: Vector3i, id: StringName) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), &"generation"), "放置 %s 于 %s" % [id, pos])

func _build_wither(base: Vector3i, souls: Array, skulls: Array, skip: Vector3i) -> void:
	for c_v in souls:
		var c: Vector3i = c_v
		if c != skip:
			_fill(base + c, SOUL)
	for c_v in skulls:
		var c: Vector3i = c_v
		if c != skip:
			_fill(base + c, SKULL)

func test_elytra_does_not_wear_from_damage() -> void:
	var p := McPlayer.new()
	add_child_autofree(p)
	var chest := 16 * 2 + 4 + 1
	var feet := 16 * 2 + 4 + 3
	p.inventory.set_slot(chest, Mc.items.stack(&"minecraft:elytra", 1))
	p.inventory.set_slot(feet, Mc.items.stack(&"minecraft:diamond_boots", 1))
	p.damage(8.0, {"kind": &"attack"})
	assert_eq(int(p.inventory.get_slot(chest).data.get("damage", 0)), 0, "鞘翅不因受击损耗")
	assert_gt(int(p.inventory.get_slot(feet).data.get("damage", 0)), 0, "靴子照常损耗")

func test_glide_wears_elytra_once_per_second() -> void:
	var p := McPlayer.new()
	add_child_autofree(p)
	var chest := 16 * 2 + 4 + 1
	p.inventory.set_slot(chest, Mc.items.stack(&"minecraft:elytra", 1))
	var worn: Array = []
	_subs.append(Mc.events.on(&"item_damaged", func(_pl, _snap, d: int) -> void: worn.append(d)))
	p._gliding = true
	for i in range(19):
		p._glide_tick()
	assert_eq(int(p.inventory.get_slot(chest).data.get("damage", 0)), 0, "滑翔 19 刻不损耗")
	assert_eq(worn.size(), 0, "19 刻内不发 item_damaged")
	p._glide_tick()
	assert_eq(int(p.inventory.get_slot(chest).data.get("damage", 0)), 1, "滑翔第 20 刻扣 1 点")
	assert_eq(worn.size(), 1, "每秒发 1 次 item_damaged")
	for i in range(20):
		p._glide_tick()
	assert_eq(int(p.inventory.get_slot(chest).data.get("damage", 0)), 2, "再滑翔 20 刻再扣 1 点")

func test_glide_wear_stops_at_one_durability_left() -> void:
	var p := McPlayer.new()
	add_child_autofree(p)
	var chest := 16 * 2 + 4 + 1
	var dur := Mc.items.get_def(&"minecraft:elytra").durability
	var elytra := Mc.items.stack(&"minecraft:elytra", 1)
	elytra.data["damage"] = dur - 2
	p.inventory.set_slot(chest, elytra)
	p._gliding = true
	for i in range(20):
		p._glide_tick()
	assert_eq(int(p.inventory.get_slot(chest).data.get("damage", 0)), dur - 1, "扣到只剩 1 点")
	for i in range(40):
		p._glide_tick()
	assert_eq(int(p.inventory.get_slot(chest).data.get("damage", 0)), dur - 1, "只剩 1 点后不再损耗")
	assert_eq(p.inventory.get_slot(chest).item_id, &"minecraft:elytra", "鞘翅不会滑翔到碎")

func test_one_durability_elytra_cannot_glide() -> void:
	var p := McPlayer.new()
	add_child_autofree(p)
	var chest := 16 * 2 + 4 + 1
	var dur := Mc.items.get_def(&"minecraft:elytra").durability
	var elytra := Mc.items.stack(&"minecraft:elytra", 1)
	elytra.data["damage"] = dur - 1
	p.inventory.set_slot(chest, elytra)
	p.set("_v", Vector3(0, -0.5, 0))
	assert_false(p._can_glide(), "只剩 1 点耐久的鞘翅不能再滑翔")
	elytra.data["damage"] = dur - 2
	assert_true(p._can_glide(), "还剩 2 点可以滑翔")

func test_glide_dive_converts_fall_to_forward() -> void:
	var rules := {"elytra_glide_drag": 0.99, "elytra_lift_factor": 0.04}
	var vel := Vector3(0, -2.0, -0.2)
	var out := _EB.step_glide(vel, -0.8, 0, rules)
	assert_gt(Vector2(out.x, out.z).length(), Vector2(vel.x, vel.z).length(),
		"俯冲（pitch < 0）水平速度增大")

func test_glide_climb_converts_speed_to_lift() -> void:
	var rules := {"elytra_glide_drag": 0.99, "elytra_lift_factor": 0.04}
	var vel := Vector3(2.0, -0.05, 0)
	var out := _EB.step_glide(vel, 0.5, 0, rules)
	assert_gt(out.y, vel.y, "拉升（pitch > 0）竖直速度上升")

func test_glide_level_flight_only_damped() -> void:
	var rules := {"elytra_glide_drag": 0.99, "elytra_lift_factor": 0.04}
	var vel := Vector3(1.0, -0.1, 0)
	var out := _EB.step_glide(vel, 0, 0, rules)
	assert_almost_eq(out.length(), vel.length() * 0.99, 0.0001, "平飞仅施加热空气阻尼")

func test_glide_zero_pack_silent() -> void:
	var vel := Vector3(0.3, -0.4, 0.7)
	assert_eq(_EB.step_glide(vel, -0.8, 0, {}), vel, "零包 drag 0 → 原样返回")
	assert_eq(_EB.step_glide(vel, 0.5, 0, {"elytra_lift_factor": 0.04}), vel,
		"缺 drag 键同样静默")
	assert_eq(_EB.apply_firework_boost(vel, Vector3(0, 0, -1), {}), vel,
		"零包 boost 0 → 原样返回")

func test_firework_boost_accelerates_along_look() -> void:
	var rules := {"elytra_firework_boost": 1.5}
	var vel := Vector3(0, 0, -1)
	var out := _EB.apply_firework_boost(vel, Vector3(0, 0, -1), rules)
	assert_almost_eq(out.length() - vel.length(), 1.5, 0.0001, "沿视线叠加推进 1.5")

func test_dragon_heals_per_tick_with_live_crystals() -> void:
	_set_rules({"dragon_max_health": 200.0, "dragon_crystal_heal_per_tick": 0.1})
	var d := _EB.create_dragon(Vector3.ZERO, [Vector3(4, 2, 4), Vector3(-4, 2, 4)])
	assert_almost_eq(float(d["hp"]), 200.0, 0.0001, "初始满血")
	assert_eq(d["phase"], &"circling", "初始盘旋")
	assert_false(bool(d["portal_open"]), "传送门未开")
	assert_false(bool(d["dead"]), "初始存活")
	_EB.damage_dragon(d, 5.0)
	_EB.step_dragon(d, Vector3.ZERO)
	assert_almost_eq(float(d["hp"]), 195.1, 0.001, "存活水晶每刻回血 0.1")
	var full := _EB.create_dragon(Vector3.ZERO, [Vector3(4, 2, 4)])
	_EB.step_dragon(full, Vector3.ZERO)
	assert_almost_eq(float(full["hp"]), 200.0, 0.0001, "回血封顶 max_hp")

func test_dragon_destroy_bound_crystal_deals_blast() -> void:
	_set_rules({"dragon_max_health": 200.0})
	var d := _EB.create_dragon(Vector3.ZERO, [Vector3(4, 2, 4), Vector3(-4, 2, 4)])
	_EB.destroy_crystal(d, 0)
	assert_eq((d["crystals"] as Array).size(), 1, "绑定水晶被移除")
	assert_almost_eq(float(d["hp"]), 190.0, 0.001, "摧毁绑定水晶 → 爆发 10 伤")
	_EB.destroy_crystal(d, 0)
	assert_eq((d["crystals"] as Array).size(), 0, "第二颗水晶移除")
	assert_almost_eq(float(d["hp"]), 190.0, 0.001, "无绑定水晶时不再爆发伤")
	_EB.damage_dragon(d, 10.0)
	_EB.step_dragon(d, Vector3.ZERO)
	assert_almost_eq(float(d["hp"]), 180.0, 0.001, "水晶全毁 → 停止回血")

func test_dragon_phase_rotation() -> void:
	_set_rules({"dragon_max_health": 200.0})
	var d := _EB.create_dragon(Vector3.ZERO, [])
	for i in range(59):
		_EB.step_dragon(d, Vector3(2, 0, 2))
	assert_eq(d["phase"], &"circling", "第 59 刻仍在盘旋")
	_EB.step_dragon(d, Vector3(2, 0, 2))
	assert_eq(d["phase"], &"strafing", "第 60 刻轮转俯冲")
	for i in range(60):
		_EB.step_dragon(d, Vector3(2, 0, 2))
	assert_eq(d["phase"], &"perching", "再 60 刻轮转栖息")
	assert_almost_eq((d["center"] as Vector3).x, 2.0, 0.0001, "栖息锚定目标位置")
	for i in range(60):
		_EB.step_dragon(d, Vector3.ZERO)
	assert_eq(d["phase"], &"circling", "再 60 刻回盘旋")

func test_dragon_death_opens_portal_and_spawns_egg() -> void:
	_set_rules({"dragon_max_health": 200.0})
	var center := Vector3(1, 64, 2)
	var d := _EB.create_dragon(center, [])
	_EB.damage_dragon(d, 150.0)
	assert_false(bool(d["dead"]), "未归 0 不死")
	_EB.damage_dragon(d, 100.0)
	assert_true(bool(d["dead"]), "血量归 0 → 死亡")
	assert_true(bool(d["portal_open"]), "死亡开启返回传送门")
	assert_eq(d["egg_pos"], center + Vector3(0, 4, 0), "龙蛋 = 中心上方 4 格")
	assert_almost_eq(float(d["hp"]), 0.0, 0.0001, "血量钳 0")

func test_zero_pack_boss_rules_silent() -> void:
	_set_rules({})
	var d := _EB.create_dragon(Vector3.ZERO, [])
	assert_almost_eq(float(d["hp"]), 0.0, 0.0001, "零包 dragon_max_health → 血 0")
	var w := _EB.create_wither()
	assert_almost_eq(float(w["hp"]), 0.0, 0.0001, "零包 wither_max_health → 血 0")
	assert_eq(int(w["invuln_ticks"]), 220, "充能刻为结构常量")

func test_wither_pattern_x_axis_complete() -> void:
	var base := Vector3i(2, 8, 2)
	_build_wither(base, _X_SOUL, _X_SKULL, NONE)
	var cells := _EB.detect_wither_pattern(base, SOUL, SKULL)
	assert_eq(cells.size(), 7, "X 轴 4 灵魂沙 T 形 + 3 头颅 → 7 格")
	assert_eq(cells[0], base, "首格 = base_pos")
	assert_eq(cells[3], base + Vector3i(1, 1, 0), "第 4 格 = T 心")
	assert_eq(cells[5], base + Vector3i(1, 2, 0), "顶颅 = T 心上方")

func test_wither_pattern_z_axis_complete() -> void:
	var base := Vector3i(3, 8, 5)
	_build_wither(base, _Z_SOUL, _Z_SKULL, NONE)
	assert_eq(_EB.detect_wither_pattern(base, SOUL, SKULL).size(), 7, "Z 轴同判 7 格")

func test_wither_pattern_missing_skull_returns_empty() -> void:
	var base := Vector3i(4, 8, 4)
	_build_wither(base, _X_SOUL, _X_SKULL, Vector3i(1, 2, 0))
	assert_eq(_EB.detect_wither_pattern(base, SOUL, SKULL).size(), 0, "缺 1 头颅 → 空")

func test_wither_pattern_broken_soul_row_returns_empty() -> void:
	var base := Vector3i(5, 8, 5)
	_build_wither(base, _X_SOUL, _X_SKULL, Vector3i(1, 0, 0))
	_fill(base + Vector3i(1, 0, 0), &"minecraft:dirt")
	assert_eq(_EB.detect_wither_pattern(base, SOUL, SKULL).size(), 0, "底座杂质 → 空")

func test_wither_invuln_charging_then_boom() -> void:
	_set_rules({"wither_max_health": 300.0, "wither_regen_per_tick": 0.05})
	var w := _EB.create_wither()
	assert_almost_eq(float(w["hp"]), 300.0, 0.0001, "初始 300")
	assert_eq(int(w["invuln_ticks"]), 220, "充能无敌 220 刻")
	var r := _EB.damage_wither(w, 10.0, false)
	assert_almost_eq(float(r["dealt"]), 0.0, 0.0001, "无敌期近战免疫")
	var rp := _EB.damage_wither(w, 10.0, true)
	assert_almost_eq(float(rp["dealt"]), 0.0, 0.0001, "无敌期远程免疫")
	assert_almost_eq(float(w["hp"]), 300.0, 0.0001, "无敌期血量不变")
	for i in range(220):
		_EB.step_wither(w)
	assert_eq(int(w["invuln_ticks"]), 0, "充能耗尽")
	assert_true(bool(w["spawn_boom"]), "归 0 → 引爆标记")

func test_wither_regen_armored_and_melee_kill() -> void:
	_set_rules({"wither_max_health": 300.0, "wither_regen_per_tick": 0.05})
	var w := _EB.create_wither()
	for i in range(220):
		_EB.step_wither(w)
	var r := _EB.damage_wither(w, 100.0, true)
	assert_almost_eq(float(r["dealt"]), 100.0, 0.0001, "常规期远程正常")
	assert_almost_eq(float(w["hp"]), 200.0, 0.0001, "扣血 100")
	_EB.step_wither(w)
	assert_almost_eq(float(w["hp"]), 200.05, 0.001, "常规期每刻回血 0.05")
	assert_false(bool(w["armored"]), "半血以上无甲")
	_EB.damage_wither(w, 100.05, false)
	assert_almost_eq(float(w["hp"]), 100.0, 0.0001, "至 100 ≤ 半血 150")
	_EB.step_wither(w)
	assert_true(bool(w["armored"]), "半血以下自动二阶段护甲")
	var ra := _EB.damage_wither(w, 10.0, true)
	assert_almost_eq(float(ra["dealt"]), 0.0, 0.0001, "二阶段免疫远程箭矢")
	assert_almost_eq(float(w["hp"]), 100.05, 0.0001, "箭矢不掉血")
	var rm := _EB.damage_wither(w, 200.0, false)
	assert_almost_eq(float(rm["dealt"]), 200.0, 0.0001, "近战仍全额")
	assert_true(bool(w["dead"]), "近战可击杀")
	assert_almost_eq(float(w["hp"]), 0.0, 0.0001, "死亡钳 0")
