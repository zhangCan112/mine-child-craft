extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _Adv := preload("res://mc_engine/internal/advancements_stats.gd")
const _BossRuntime := preload("res://mc_engine/internal/boss_runtime.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")

const VANILLA := "res://packs/vanilla"
const SEED: int = 23
const SLOT: int = 6
const STONE := &"minecraft:stone"
const DRAGON := &"minecraft:ender_dragon"
const CRYSTAL := &"minecraft:ender_crystal"
const WITHER := &"minecraft:wither"
const SKULL_PROJ := &"minecraft:wither_skull"
const SOUL := &"minecraft:soul_sand"
const SKULL := &"minecraft:wither_skeleton_skull"

const _CHEST_SLOT: int = 16 * 2 + 4 + 1
const _T_SOULS: Array[Vector3i] = [Vector3i(0, 0, 0), Vector3i(1, 0, 0), Vector3i(2, 0, 0), Vector3i(1, 1, 0)]
const _T_SKULLS: Array[Vector3i] = [Vector3i(0, 1, 0), Vector3i(2, 1, 0), Vector3i(1, 2, 0)]
const _DRAGON_CFG := {
	"def": "minecraft:ender_dragon", "orbit_radius": 3, "orbit_height": 3, "angle_step": 0.05,
	"arrive_dist": 0.5, "perch_height": 1.0, "attack_range": 4.0, "attack_damage": 10.0,
	"attack_cooldown": 20, "attack_knockback": 0.5,
}
const _WITHER_CFG := {
	"def": "minecraft:wither", "skull": "minecraft:wither_skull",
	"soul_blocks": ["minecraft:soul_sand"], "skull_block": "minecraft:wither_skeleton_skull",
	"skull_damage": 8.0, "skull_speed": 0.6, "skull_cooldown": 30, "skull_effect": "minecraft:wither",
	"skull_effect_ticks": 200, "keep_dist": 8.0, "hover_height": 4.0, "spawn_power": 0,
	"stat": "kill_wither",
}

func before_each() -> void:
	_WorldReset.reset_all(self, true)
	assert_true(Mc.packs.load(VANILLA), "载入 vanilla 包")
	Mc.world._rollback(&"vanilla")

func after_each() -> void:
	_WorldReset.reset_all(self, true)

func _begin() -> void:
	Mc.world._begin(SEED)
	assert_not_null(Mc.world._gen_chunk(0, 0), "空列已生成")
	Mc.world.fill(Vector3i(0, 63, 0), Vector3i(16, 1, 16), Mc.blocks.state(STONE))
	Mc.clock._tick()

func _floor_body() -> void:
	var body := StaticBody3D.new()
	body.collision_layer = McEntities.LAYER_BLOCK
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(16, 1, 16)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(8, 63.5, 8)
	add_child_autofree(body)

func _ticks(n: int) -> void:
	for i in range(n):
		Mc.clock._tick()

func _count(id: StringName) -> int:
	var n := 0
	for ent in Mc.entities.all():
		if ent != null and is_instance_valid(ent) and ent.def != null and ent.def.id == id \
				and ent.health > 0:
			n += 1
	return n

func _find(id: StringName) -> McEntity:
	for ent in Mc.entities.all():
		if ent != null and is_instance_valid(ent) and ent.def != null and ent.def.id == id \
				and ent.health > 0:
			return ent
	return null

func _rt():
	return Mc.world._bosses

func _wait_until(cond: Callable, max_frames: int) -> bool:
	for i in range(max_frames):
		if bool(cond.call()):
			return true
		await get_tree().process_frame
	return bool(cond.call())

func _summon_wither(base: Vector3i) -> void:
	var soul := Mc.blocks.state(SOUL)
	var skull := Mc.blocks.state(SKULL)
	for off: Vector3i in _T_SOULS:
		assert_true(Mc.world.edit(base + off, soul, &"player_place"), "灵魂沙 T 座 %s" % str(off))
	for off: Vector3i in _T_SKULLS.slice(0, 2):
		assert_true(Mc.world.edit(base + off, skull, &"player_place"), "侧颅 %s" % str(off))
	Mc.clock._tick()
	assert_eq(_rt().wither_count(), 0, "缺顶颅尚未成形")
	assert_true(Mc.world.edit(base + _T_SKULLS[2], skull, &"player_place"), "放上顶颅")
	Mc.clock._tick()
	Mc.clock._tick()

func test_runtime_and_endgame_data_are_registered() -> void:
	_begin()
	var rt = _rt()
	assert_not_null(rt, "McWorld 持有 Boss 运行时实例")
	assert_eq(rt.get_script(), _BossRuntime, "实例脚本 = boss_runtime")
	_ticks(3)
	assert_eq(rt.dragon_count(), 0, "主世界不生成末影龙")
	assert_eq(rt.wither_count(), 0, "无召唤无凋灵")
	assert_true(Mc.blocks.has(SKULL), "凋灵骷髅头颅方块已注册")
	assert_eq(Mc.blocks.get_def(SKULL).hitbox, "skull", "头颅 = 半格盒体")
	assert_eq(String(Mc.items.get_def(SKULL).place_block), "minecraft:wither_skeleton_skull",
		"头颅物品放置头颅方块")
	assert_true(Mc.items.has(&"minecraft:elytra"), "鞘翅物品已注册")
	assert_true(Mc.items.has(&"minecraft:firework_rocket"), "烟花火箭物品已注册")
	var bosses: Dictionary = _Rule.value(&"bosses")
	assert_true(bosses.has("dragon") and bosses.has("wither"), "bosses 规则表含龙与凋灵")
	var adv: Dictionary = _Rule.value(&"advancements")
	assert_true(adv.has("kill_wither"), "kill_wither 进度已定义")
	var effects: Dictionary = _Rule.value(&"status_effects")
	assert_true(effects.has("minecraft:bad_omen"), "bad_omen 状态效果已定义")
	Mc.world._end()
	assert_eq(rt.dragon_count(), 0, "world 结束清空运行时")

func test_free_fall_without_elytra_accels_and_hurts() -> void:
	_begin()
	_floor_body()
	var p: McPlayer = FX.make_player(self, Vector3(8.5, 80, 8.5))
	await FX.push_ticks(self, 20)
	assert_false(p._gliding, "未穿鞘翅不滑翔")
	assert_lt(p._v.y, -0.6, "未穿鞘翅自由下落越掉越快（%s）" % str(p._v.y))
	assert_lt(p.global_position.y, 70.0, "未穿鞘翅 1 秒掉落超过 10 格")
	for i in range(40):
		if p.is_on_floor():
			break
		await FX.push_ticks(self, 1)
	assert_true(p.is_on_floor(), "自由落体最终落地")
	assert_lt(p.health, 20.0, "高处自由落体摔伤（血量 %.0f）" % p.health)

func test_elytra_glide_caps_sink_and_prevents_fall_damage() -> void:
	_begin()
	_floor_body()
	var p: McPlayer = FX.make_player(self, Vector3(8.5, 80, 8.5))
	p.inventory.set_slot(_CHEST_SLOT, Mc.items.stack(&"minecraft:elytra", 1))
	await FX.push_ticks(self, 20)
	assert_true(p._gliding, "胸甲位穿鞘翅且空中下落 → 滑翔")
	assert_almost_eq(p._v.y, -0.35, 0.0001, "下沉封顶 elytra_max_sink 0.35 格每刻")
	assert_gt(p.global_position.y, 70.0, "滑翔 1 秒掉落不足 10 格（y=%.1f）" % p.global_position.y)
	assert_lt(p._fall, 1.0, "滑翔不累积摔落高度")
	for i in range(70):
		if p.is_on_floor():
			break
		await FX.push_ticks(self, 1)
	assert_true(p.is_on_floor(), "滑翔最终落地")
	await FX.push_ticks(self, 1)
	assert_false(p._gliding, "落地即停止滑翔")
	assert_eq(p.health, 20.0, "鞘翅落地零摔伤")
	p.inventory.set_slot(_CHEST_SLOT, McStack.new())
	assert_false(p._firework_glide(), "未滑翔时烟花不推进")

func _glide_ticks(p: McPlayer, want: int) -> int:
	var glided := 0
	var prev_f := -9
	for i in range(1200):
		await get_tree().physics_frame
		var f := int(p._f)
		if f == 0 and prev_f != 0:
			if p._gliding:
				glided += 1
				if glided >= want:
					break
			elif glided > 0:
				break
		prev_f = f
	return glided

func test_elytra_gliding_costs_one_durability_per_second() -> void:
	_begin()
	_floor_body()
	var p: McPlayer = FX.make_player(self, Vector3(8.5, 100, 8.5))
	p.inventory.set_slot(_CHEST_SLOT, Mc.items.stack(&"minecraft:elytra", 1))
	var glided := await _glide_ticks(p, 45)
	assert_eq(glided, 45, "滑翔了 45 刻")
	assert_eq(int(p.inventory.get_slot(_CHEST_SLOT).data.get("damage", 0)), 2,
		"45 刻 = 2 整秒 → 扣 2 点耐久")

func test_elytra_stops_gliding_at_one_durability_left() -> void:
	_begin()
	_floor_body()
	var p: McPlayer = FX.make_player(self, Vector3(8.5, 100, 8.5))
	var dur := Mc.items.get_def(&"minecraft:elytra").durability
	var elytra := Mc.items.stack(&"minecraft:elytra", 1)
	elytra.data["damage"] = dur - 2
	p.inventory.set_slot(_CHEST_SLOT, elytra)
	var glided := await _glide_ticks(p, 60)
	assert_eq(glided, 20, "只滑翔了 20 刻就停下")
	assert_eq(int(p.inventory.get_slot(_CHEST_SLOT).data.get("damage", 0)), dur - 1,
		"滑翔 1 秒后扣到只剩 1 点")
	assert_false(p._gliding, "只剩 1 点后不再滑翔")
	assert_eq(p.inventory.get_slot(_CHEST_SLOT).item_id, &"minecraft:elytra", "鞘翅没碎，还在胸甲位")

func test_elytra_firework_boost_keeps_momentum() -> void:
	_begin()
	_floor_body()
	var p: McPlayer = FX.make_player(self, Vector3(8.5, 80, 8.5))
	p.inventory.set_slot(_CHEST_SLOT, Mc.items.stack(&"minecraft:elytra", 1))
	await FX.push_ticks(self, 20)
	p.rotation.y = 0
	p._camera.rotation.x = 0
	var before := Vector2(p._v.x, p._v.z).length()
	p.inventory.set_slot(p.selected_slot, Mc.items.stack(&"minecraft:firework_rocket", 2))
	assert_true(p._try_use(null), "滑翔中右键烟花 → 推进")
	assert_almost_eq(Vector2(p._v.x, p._v.z).length() - before, 1.5, 0.01, "沿视线水平推进 1.5")
	assert_eq(p.inventory.count_of(&"minecraft:firework_rocket"), 1, "烟花消耗 1 个")
	await FX.push_ticks(self, 10)
	assert_gt(Vector2(p._v.x, p._v.z).length(), 1.0, "滑翔期间水平动量仅按 0.99 衰减")

func test_dragon_heals_from_crystals_and_bound_crystal_blasts() -> void:
	_begin()
	var dragon := Mc.entities.spawn(DRAGON, Vector3(8.5, 75, 8.5), {"persistent": true})
	assert_not_null(dragon, "末影龙实体生成")
	_ticks(1)
	assert_eq(_rt().dragon_count(), 1, "运行时接管末影龙")
	assert_true(bool(dragon.data.get(&"mc:drive", false)), "龙进入直驱模式")
	var state: Dictionary = dragon.data["boss"]
	assert_eq(StringName(String(state["phase"])), &"circling", "初始盘旋")
	var c0 := Mc.entities.spawn(CRYSTAL, Vector3(4.5, 64, 4.5), {"persistent": true})
	var c1 := Mc.entities.spawn(CRYSTAL, Vector3(12.5, 64, 12.5), {"persistent": true})
	_ticks(1)
	assert_eq((state["crystals"] as Array).size(), 2, "龙感知 2 颗存活水晶")
	var bound: Vector3 = state["bound_crystal"]
	var bound_ent: McEntity = c0 if bound == c0.global_position else c1
	var other: McEntity = c1 if bound_ent == c0 else c0
	assert_true(bound_ent != null, "绑定水晶在场")
	assert_true(dragon.damage(50.0, {"kind": &"attack"}), "对龙输出 50 伤")
	_ticks(1)
	assert_almost_eq(dragon.health, 150.1, 0.0001, "水晶在场每刻回血 0.1")
	assert_true(bound_ent.damage(1.0, {"kind": &"attack"}), "击碎绑定水晶")
	assert_almost_eq(dragon.health, 140.1, 0.0001, "绑定水晶碎裂 → 龙爆发 10 伤")
	_ticks(1)
	assert_almost_eq(dragon.health, 140.2, 0.0001, "余下水晶继续回血")
	assert_eq((state["crystals"] as Array).size(), 1, "水晶表移除被毁的一颗")
	assert_true(other.damage(1.0, {"kind": &"attack"}), "击碎第二颗水晶")
	assert_almost_eq(dragon.health, 140.2, 0.0001, "非绑定水晶碎裂不再爆发")
	_ticks(1)
	assert_almost_eq(dragon.health, 140.2, 0.0001, "水晶全毁 → 停止回血")
	assert_eq((state["crystals"] as Array).size(), 0, "水晶表清空")

func test_dragon_strafing_phase_dives_at_player_and_melees() -> void:
	var h := FX.push_rules({"bosses": {"dragon": _DRAGON_CFG}})
	_begin()
	_floor_body()
	var p: McPlayer = FX.make_player(self, Vector3(8.5, 64.05, 8.5))
	var start := Vector3(8.5, 68, 8.5)
	var dragon := Mc.entities.spawn(DRAGON, start, {"persistent": true})
	_ticks(1)
	var state: Dictionary = dragon.data["boss"]
	var moved := false
	for i in range(60):
		_ticks(1)
		if dragon.global_position.distance_to(start) > 1.0:
			moved = true
	assert_eq(StringName(String(state["phase"])), &"strafing", "60 刻后轮转俯冲")
	assert_false(moved, "无物理帧时逻辑轮转不搬动实体")
	var hit := false
	for i in range(80):
		await FX.push_ticks(self, 1)
		if p.health < 20.0:
			hit = true
			break
	assert_true(hit, "俯冲近身后龙近战命中玩家（血量 %.0f）" % p.health)
	assert_lt(dragon.global_position.distance_to(p.global_position), 6.0, "龙已飞到玩家身边")
	Mc.hooks.reset(h)

func test_dragon_death_builds_exit_portal_egg_and_unlocks_free_the_end() -> void:
	_begin()
	var p: McPlayer = FX.make_player(self, Vector3(3.5, 64.05, 3.5))
	_Adv.record_stat(&"custom", &"enter_nether")
	assert_true(_Adv.has_advancement(&"enter_nether"), "前置进度入下界已解锁")
	var earned: Array = []
	Mc.events.on(&"advancement_earned", func(_who, id: StringName) -> void:
		earned.append(id))
	var dragon := Mc.entities.spawn(DRAGON, Vector3(8.5, 70, 8.5), {"persistent": true})
	_ticks(1)
	dragon.data["hurt_by"] = p
	assert_true(dragon.damage(999.0, {"kind": &"attack", "attacker": p}), "击杀末影龙")
	var state: Dictionary = dragon.data["boss"]
	assert_true(bool(state["dead"]), "龙状态 dead")
	assert_true(bool(state["portal_open"]), "龙状态 portal_open")
	assert_eq(Mc.world.get_block(Vector3i(8, 64, 8)).def_id, &"minecraft:bedrock", "落点地面 3×3 基岩中心")
	assert_eq(Mc.world.get_block(Vector3i(7, 64, 7)).def_id, &"minecraft:bedrock", "基岩角")
	assert_eq(Mc.world.get_block(Vector3i(9, 64, 9)).def_id, &"minecraft:bedrock", "基岩对角")
	assert_eq(Mc.world.get_block(Vector3i(7, 65, 8)).def_id, &"minecraft:end_portal", "基岩上一圈末地门")
	assert_eq(Mc.world.get_block(Vector3i(8, 65, 9)).def_id, &"minecraft:end_portal", "末地门环另一侧")
	assert_eq(Mc.world.get_block(Vector3i(8, 65, 8)).def_id, &"minecraft:bedrock", "中央基岩柱")
	assert_eq(Mc.world.get_block(Vector3i(8, 66, 8)).def_id, &"minecraft:dragon_egg", "柱顶龙蛋")
	assert_eq(_Adv.get_stat(&"custom", &"kill_ender_dragon"), 1, "击龙自定义统计 +1")
	assert_true(_Adv.has_advancement(&"free_the_end"), "沿父链解锁 free_the_end")
	assert_eq(earned, [&"free_the_end"] as Array[StringName], "进度事件载荷")
	_ticks(1)
	assert_eq(_rt().dragon_count(), 0, "死后运行时释放龙")

func test_dragon_dying_over_void_builds_exit_portal_at_battle_center() -> void:
	Mc.world._begin(SEED)
	assert_not_null(Mc.world._gen_chunk(0, 0), "空列已生成")
	Mc.world.fill(Vector3i(6, 63, 6), Vector3i(5, 1, 5), Mc.blocks.state(STONE))
	Mc.clock._tick()
	var dragon := Mc.entities.spawn(DRAGON, Vector3(8.5, 70, 8.5), {"persistent": true})
	_ticks(1)
	dragon.global_position = Vector3(2.5, 70, 2.5)
	assert_true(dragon.damage(999.0, {"kind": &"attack"}), "虚空上方击杀末影龙")
	assert_eq(Mc.world.get_block(Vector3i(8, 64, 8)).def_id, &"minecraft:bedrock", "死亡列是虚空：出口门改建在战斗中心列")
	assert_eq(Mc.world.get_block(Vector3i(7, 65, 8)).def_id, &"minecraft:end_portal", "战斗中心列的门环")
	assert_eq(Mc.world.get_block(Vector3i(8, 66, 8)).def_id, &"minecraft:dragon_egg", "战斗中心列柱顶的龙蛋")
	assert_ne(Mc.world.get_block(Vector3i(2, _Topo._MIN_Y + 1, 2)).def_id, &"minecraft:bedrock", "世界底层不铺基岩")

func test_wither_pattern_summons_and_charging_immune_then_boom() -> void:
	_begin()
	_summon_wither(Vector3i(4, 64, 8))
	assert_eq(_rt().wither_count(), 1, "T 形 + 3 颅 → 凋灵召唤")
	var wither := _find(WITHER)
	assert_not_null(wither, "凋灵实体在场")
	assert_true(bool(wither.data.get(&"mc:drive", false)), "凋灵进入直驱模式")
	for off: Vector3i in _T_SOULS:
		assert_true(Mc.world.get_block(Vector3i(4, 64, 8) + off).is_air(), "召唤后灵魂沙清空 %s" % str(off))
	for off: Vector3i in _T_SKULLS:
		assert_true(Mc.world.get_block(Vector3i(4, 64, 8) + off).is_air(), "召唤后头颅清空 %s" % str(off))
	assert_almost_eq(wither.health, 300.0, 0.0001, "凋灵满血 300")
	assert_eq(wither.data.get(&"mc:damage_immune", false), true, "充能期伤害免疫")
	assert_false(wither.damage(50.0, {"kind": &"attack"}), "充能期受伤被拒")
	assert_almost_eq(wither.health, 300.0, 0.0001, "充能期血量不变")
	assert_false(Mc.world.get_block(Vector3i(5, 63, 8)).is_air(), "引爆前地面完好")
	var state: Dictionary = wither.data["boss"]
	assert_eq(int(state["invuln_ticks"]), 219, "召唤后 3 刻充能剩 219")
	_ticks(218)
	assert_eq(int(state["invuln_ticks"]), 1, "充能剩 1 刻")
	assert_eq(wither.data.get(&"mc:damage_immune", false), true, "充能最后一刻仍免疫")
	_ticks(1)
	assert_eq(int(state["invuln_ticks"]), 0, "充能耗尽")
	assert_eq(wither.data.get(&"mc:damage_immune", false), false, "充能结束后可受伤")
	assert_true(wither.damage(10.0, {"kind": &"attack"}), "充能后受伤生效")
	assert_true(Mc.world.get_block(Vector3i(5, 63, 8)).is_air(), "充能引爆在地面炸出坑")

func test_wither_fires_skulls_then_armors_and_dies_unlocking_kill_wither() -> void:
	var h := FX.push_rules({"bosses": {"wither": _WITHER_CFG}})
	_begin()
	_floor_body()
	_summon_wither(Vector3i(4, 64, 8))
	var wither := _find(WITHER)
	_ticks(220)
	assert_eq(wither.data.get(&"mc:damage_immune", false), false, "充能结束")
	var perch := wither.global_position
	var p: McPlayer = FX.make_player(self, Vector3(8.5, 64.05, 12.5))
	var hit := false
	for i in range(60):
		await FX.push_ticks(self, 1)
		if p.health < 20.0:
			hit = true
			break
	assert_true(hit, "凋灵头颅命中玩家（血量 %.0f）" % p.health)
	assert_lt(wither.global_position.distance_to(perch), 0.1, "玩家在 keep_dist 内时凋灵原地悬停")
	var has_wither := false
	for eff: Dictionary in p.get_effects():
		if StringName(String(eff.get("id", ""))) == &"minecraft:wither":
			has_wither = true
	assert_true(has_wither, "头颅附带凋零效果")
	assert_true(wither.damage(200.0, {"kind": &"attack"}), "近战扣 200")
	assert_lte(wither.health, 100.1, "半血以下")
	_ticks(10)
	assert_true(bool((wither.data["boss"] as Dictionary).get("armored", false)), "半血以下进入二阶段护甲")
	assert_eq(wither.data.get(&"mc:projectile_immune", false), true, "二阶段免疫投射物")
	var hp := wither.health
	assert_false(wither.damage(5.0, {"kind": &"attack", "projectile": true}), "二阶段箭矢不掉血")
	assert_almost_eq(wither.health, hp, 0.0001, "投射物伤害被拒")
	assert_true(wither.damage(10.0, {"kind": &"attack"}), "二阶段近战仍生效")
	_Adv.record_stat(&"killed", &"minecraft:zombie")
	assert_true(_Adv.has_advancement(&"monster_hunter"), "前置进度怪物猎人已解锁")
	wither.data["hurt_by"] = p
	assert_true(wither.damage(999.0, {"kind": &"attack", "attacker": p}), "近战击杀凋灵")
	assert_eq(_Adv.get_stat(&"custom", &"kill_wither"), 1, "击凋灵自定义统计 +1")
	assert_true(_Adv.has_advancement(&"kill_wither"), "沿父链解锁 kill_wither")
	_ticks(1)
	assert_eq(_rt().wither_count(), 0, "死后运行时释放凋灵")
	Mc.hooks.reset(h)

func _reload_real_pack() -> void:
	Mc.packs.unload(&"vanilla")
	assert_true(Mc.packs.load(VANILLA), "重载 vanilla（真实生成器）")

func test_end_entry_spawns_dragon_on_pillars_and_survives_save_load() -> void:
	_reload_real_pack()
	var h := FX.push_rules({"worldgen_profile": "plains", "spawn_gen_passive_chance": 0.0})
	var ok: bool = await Mc.game.start_world({"seed": 5, "view_radius": 2, "ready_radius": 1})
	assert_true(ok, "start_world 真")
	Mc.game._scheduler.set_budget_usec(10_000_000)
	var rt = _rt()
	var p: McPlayer = Mc.game.player
	p.process_mode = Node.PROCESS_MODE_DISABLED
	assert_eq(rt.dragon_count(), 0, "主世界无龙")
	assert_true(Mc.world.switch_layer(&"the_end"), "切至末地")
	Mc.world.stream_around(Vector3(8.5, 64, 8.5), 2)
	var spawned: bool = await _wait_until(func() -> bool:
		return rt.dragon_count() == 1, 1800)
	assert_true(spawned, "进入末地后末影龙生成")
	var lit: bool = await _wait_until(func() -> bool:
		return _count(CRYSTAL) >= 4, 1800)
	assert_true(lit, "黑曜石柱顶水晶随区块加载落位（%d 颗）" % _count(CRYSTAL))
	var dragon := _find(DRAGON)
	var state: Dictionary = dragon.data["boss"]
	var center: Vector3 = state["center"]
	assert_almost_eq(center.x, 0.5, 0.01, "龙巢中心 x = 黑曜石柱环中心")
	assert_almost_eq(center.z, 0.5, 0.01, "龙巢中心 z = 黑曜石柱环中心")
	assert_eq((state["spots"] as Array).size(), 10, "10 根柱位登记")
	assert_gt(dragon.global_position.y, center.y + 15, "龙在高空盘旋")
	var on_pillars := 0
	for ent in Mc.entities.all():
		if ent == null or ent.def == null or ent.def.id != CRYSTAL or ent.health <= 0:
			continue
		var below := _Topo.floor_pos(ent.global_position) + Vector3i(0, -1, 0)
		if Mc.world.get_block(below).def_id == &"minecraft:obsidian":
			on_pillars += 1
	assert_true(on_pillars >= 4, "水晶坐在黑曜石柱顶（%d 颗）" % on_pillars)
	p.global_position = Vector3(8.5, 66, 8.5)
	assert_true(await Mc.save.save(SLOT), "末地活动时存档")
	assert_true(await Mc.game.end_world(false), "end_world")
	assert_true(await Mc.game.start_world({"seed": 5, "save_slot": SLOT, "view_radius": 2,
		"ready_radius": 1}), "读档开局")
	Mc.game._scheduler.set_budget_usec(10_000_000)
	assert_eq(Mc.world.current_layer(), &"the_end", "读档后活动层 = the_end")
	rt = _rt()
	var restored: bool = await _wait_until(func() -> bool:
		return rt.dragon_count() == 1, 1800)
	assert_true(restored, "读档后末影龙恢复且不重复生成")
	assert_eq(_count(DRAGON), 1, "恰一条龙")
	dragon = _find(DRAGON)
	assert_true(dragon.data.get("boss") is Dictionary, "龙状态随存档恢复")
	assert_true(bool(dragon.data.get(&"mc:drive", false)), "恢复后仍直驱")
	var restored_center: Vector3 = (dragon.data["boss"] as Dictionary)["center"]
	assert_almost_eq(restored_center.x, 0.5, 0.01, "Vector3 龙巢中心随存档往返 x")
	assert_almost_eq(restored_center.y, center.y, 0.01, "Vector3 龙巢中心随存档往返 y")
	assert_true(_count(CRYSTAL) >= 1, "水晶实体随存档恢复")
	p = Mc.game.player
	_Adv.record_stat(&"custom", &"enter_nether")
	dragon.data["hurt_by"] = p
	assert_true(dragon.damage(999.0, {"kind": &"attack", "attacker": p}), "实机世界击杀末影龙")
	var at := dragon.global_position
	var x := int(floor(at.x))
	var z := int(floor(at.z))
	var y := 0
	for cand in range(60, 100):
		if Mc.world.get_block(Vector3i(x, cand, z)).def_id == &"minecraft:bedrock":
			y = cand
			break
	assert_gt(y, 0, "末地落点出现基岩（龙死于 %s）" % str(at))
	assert_eq(Mc.world.get_block(Vector3i(x, y, z)).def_id, &"minecraft:bedrock", "末地落点基岩中心")
	assert_eq(Mc.world.get_block(Vector3i(x + 1, y, z)).def_id, &"minecraft:bedrock", "基岩 3×3")
	assert_eq(Mc.world.get_block(Vector3i(x + 1, y + 1, z)).def_id, &"minecraft:end_portal", "末地门环")
	assert_eq(Mc.world.get_block(Vector3i(x, y + 1, z)).def_id, &"minecraft:bedrock", "中央基岩柱")
	assert_eq(Mc.world.get_block(Vector3i(x, y + 2, z)).def_id, &"minecraft:dragon_egg", "龙蛋")
	assert_true(_Adv.has_advancement(&"free_the_end"), "实机击龙解锁 free_the_end")
	Mc.hooks.reset(h)

func _real_ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame

func _slot_meta() -> Dictionary:
	return JSON.parse_string(FileAccess.get_file_as_string("user://mc/slot%d/meta.json" % SLOT))

func _count_blocks(id: StringName) -> int:
	var n := 0
	for x in range(16):
		for y in range(60, 80):
			for z in range(16):
				if Mc.world.get_block(Vector3i(x, y, z)).def_id == id:
					n += 1
	return n

func _rule_num(kind: StringName, key: StringName) -> float:
	var bosses: Dictionary = _Rule.value(&"bosses")
	var cfg_v: Variant = bosses.get(String(kind), {})
	if not (cfg_v is Dictionary):
		return 0.0
	return float((cfg_v as Dictionary).get(String(key), 0))

func _boss_fragment(meta: Dictionary) -> Dictionary:
	var frag_v: Variant = (meta.get("fragments", {}) as Dictionary).get("mc:bosses", {})
	return (frag_v as Dictionary).get("data", {}) if frag_v is Dictionary else {}

func test_dragon_defeat_is_final_across_ticks_layer_switch_and_save_load() -> void:
	_reload_real_pack()
	var h := FX.push_rules({"worldgen_profile": "plains", "spawn_gen_passive_chance": 0.0})
	var ok: bool = await Mc.game.start_world({"seed": 5, "view_radius": 2, "ready_radius": 1})
	assert_true(ok, "start_world 真")
	Mc.game._scheduler.set_budget_usec(10_000_000)
	var rt = _rt()
	var p: McPlayer = Mc.game.player
	p.process_mode = Node.PROCESS_MODE_DISABLED
	assert_true(Mc.world.switch_layer(&"the_end"), "切至末地")
	Mc.world.stream_around(Vector3(8.5, 64, 8.5), 2)
	assert_true(await _wait_until(func() -> bool:
		return rt.dragon_count() == 1, 1800), "进入末地后末影龙生成")
	assert_true(await _wait_until(func() -> bool:
		return _count(CRYSTAL) >= 4, 1800), "水晶落位")
	var hold := int(_rule_num(&"dragon", &"spawn_delay")) + 60
	assert_gt(int(_rule_num(&"dragon", &"spawn_delay")), 0, "前置：龙有进层生成延迟（rule）")
	_Adv.record_stat(&"custom", &"enter_nether")
	var dragon := _find(DRAGON)
	dragon.data["hurt_by"] = p
	assert_true(dragon.damage(999.0, {"kind": &"attack", "attacker": p}), "击杀末影龙")
	var crystals_at_death := _count(CRYSTAL)
	assert_true(_Adv.has_advancement(&"free_the_end"), "击龙解锁 free_the_end")
	await _real_ticks(hold)
	assert_eq(rt.dragon_count(), 0, "击杀后 %d 刻龙数仍为 0（不重生）" % hold)
	assert_eq(_count(DRAGON), 0, "击杀后场上没有龙")
	assert_lte(_count(CRYSTAL), crystals_at_death,
		"击杀后水晶没有被补满（击杀时 %d，%d 刻后 %d）" % [crystals_at_death, hold, _count(CRYSTAL)])
	assert_true(Mc.world.switch_layer(&"overworld"), "离开末地")
	assert_true(Mc.world.switch_layer(&"the_end"), "回到末地")
	Mc.world.stream_around(Vector3(8.5, 64, 8.5), 2)
	await _real_ticks(hold)
	assert_eq(rt.dragon_count(), 0, "离开再回到末地 %d 刻后龙数仍为 0" % hold)
	p.global_position = Vector3(8.5, 66, 8.5)
	assert_true(await Mc.save.save(SLOT), "击败后存档")
	assert_eq(_boss_fragment(_slot_meta()).get("dragon_defeated"), true, "存档片段 mc:bosses 记下已击败")
	assert_true(await Mc.game.end_world(false), "end_world")
	assert_true(await Mc.game.start_world({"seed": 5, "save_slot": SLOT, "view_radius": 2,
		"ready_radius": 1}), "读档开局")
	Mc.game._scheduler.set_budget_usec(10_000_000)
	assert_eq(Mc.world.current_layer(), &"the_end", "读档后活动层 = the_end")
	rt = _rt()
	Mc.game.player.process_mode = Node.PROCESS_MODE_DISABLED
	await _real_ticks(hold)
	assert_eq(rt.dragon_count(), 0, "读档后 %d 刻龙数仍为 0（标志随存档走）" % hold)
	assert_eq(_count(DRAGON), 0, "读档后场上没有龙")
	assert_lte(_count(CRYSTAL), crystals_at_death, "读档后水晶没有被补满（%d）" % _count(CRYSTAL))
	assert_eq(_Adv.get_stat(&"custom", &"kill_ender_dragon"), 1, "击龙统计始终是 1")
	Mc.hooks.reset(h)

func test_undefeated_dragon_still_spawns_after_save_load() -> void:
	_reload_real_pack()
	var h := FX.push_rules({"worldgen_profile": "plains", "spawn_gen_passive_chance": 0.0})
	var ok: bool = await Mc.game.start_world({"seed": 5, "view_radius": 2, "ready_radius": 1})
	assert_true(ok, "start_world 真")
	Mc.game._scheduler.set_budget_usec(10_000_000)
	var rt = _rt()
	Mc.game.player.process_mode = Node.PROCESS_MODE_DISABLED
	assert_eq(rt.dragon_count(), 0, "主世界无龙")
	assert_true(await Mc.save.save(SLOT), "未进末地先存档")
	assert_true(await Mc.game.end_world(false), "end_world")
	assert_true(await Mc.game.start_world({"seed": 5, "save_slot": SLOT, "view_radius": 2,
		"ready_radius": 1}), "读档开局")
	Mc.game._scheduler.set_budget_usec(10_000_000)
	rt = _rt()
	Mc.game.player.process_mode = Node.PROCESS_MODE_DISABLED
	assert_eq(rt.dragon_count(), 0, "读档后主世界无龙")
	assert_true(Mc.world.switch_layer(&"the_end"), "切至末地")
	Mc.world.stream_around(Vector3(8.5, 64, 8.5), 2)
	assert_true(await _wait_until(func() -> bool:
		return rt.dragon_count() == 1, 1800), "未击败：读档后进末地仍生成末影龙")
	assert_eq(_count(DRAGON), 1, "恰一条龙")
	assert_true(await _wait_until(func() -> bool:
		return _count(CRYSTAL) >= 4, 1800), "水晶照常落位")
	assert_eq(_Adv.get_stat(&"custom", &"kill_ender_dragon"), 0, "没有击龙统计")
	Mc.hooks.reset(h)

func test_dragon_defeat_settles_once_and_flag_round_trips_through_save_fragment() -> void:
	_begin()
	var p: McPlayer = FX.make_player(self, Vector3(3.5, 64.05, 3.5))
	_Adv.record_stat(&"custom", &"enter_nether")
	var first := Mc.entities.spawn(DRAGON, Vector3(8.5, 70, 8.5), {"persistent": true})
	_ticks(1)
	first.data["hurt_by"] = p
	assert_true(first.damage(999.0, {"kind": &"attack", "attacker": p}), "第一次击杀")
	assert_eq(_count_blocks(&"minecraft:bedrock"), 10, "首次击败：出口基岩 3×3 + 中央柱")
	assert_eq(_count_blocks(&"minecraft:end_portal"), 8, "首次击败：末地门环")
	assert_eq(_count_blocks(&"minecraft:dragon_egg"), 1, "首次击败：龙蛋")
	assert_eq(_Adv.get_stat(&"custom", &"kill_ender_dragon"), 1, "首次击败：统计 1")
	var ok: bool = await Mc.save.save(SLOT)
	assert_true(ok, "击败后存档")
	assert_eq(_boss_fragment(_slot_meta()).get("dragon_defeated"), true, "片段 mc:bosses 记下已击败")
	var second := Mc.entities.spawn(DRAGON, Vector3(4.5, 70, 12.5), {"persistent": true})
	_ticks(1)
	assert_eq(_rt().dragon_count(), 1, "手动放的第二条龙被接管")
	second.data["hurt_by"] = p
	assert_true(second.damage(999.0, {"kind": &"attack", "attacker": p}), "已击败后再杀一条龙")
	assert_eq(_Adv.get_stat(&"custom", &"kill_ender_dragon"), 1, "再杀龙：统计不再 +1")
	assert_eq(_count_blocks(&"minecraft:dragon_egg"), 1, "再杀龙：不再建龙蛋")
	assert_eq(_count_blocks(&"minecraft:end_portal"), 8, "再杀龙：不再建末地门")
	assert_eq(_count_blocks(&"minecraft:bedrock"), 10, "再杀龙：不再建基岩")
	assert_true(Mc.world.switch_layer(&"the_end"), "切层")
	assert_eq(bool(_rt().snapshot().get("dragon_defeated", false)), true, "切层不清已击败标志")
	Mc.world._end()
	assert_eq(bool(_rt().snapshot().get("dragon_defeated", true)), false, "世界结束清掉标志")
	assert_true(Mc.save.load(SLOT), "读档")
	assert_eq(bool(_rt().snapshot().get("dragon_defeated", false)), true, "读档恢复标志")
