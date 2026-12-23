extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const W1_OWNER := &"test:w1"

var _rule_handle := -1

class Wish3dGoal extends McGoal:
	func _init() -> void:
		controls = 0
	func can_start(_e: McEntity) -> bool:
		return true
	func can_continue(_e: McEntity) -> bool:
		return true
	func tick(e: McEntity) -> void:
		e.data["wish3d"] = Vector3(1, 0, 0)

class CountGoal extends McGoal:
	var n_can := 0
	var n_start := 0
	func _init() -> void:
		controls = McGoal.MOVE
	func can_start(_e: McEntity) -> bool:
		n_can += 1
		return true
	func can_continue(_e: McEntity) -> bool:
		return true
	func start(_e: McEntity) -> void:
		n_start += 1

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	Mc.world._columns.clear()
	_register_w1_defs()
	FX.put_column()
	FX.fill_floor(self)
	_rule_handle = FX.push_rules({})

func after_each() -> void:
	if is_inside_tree():
		get_tree().paused = false
	if Mc.hud != null:
		Mc.hud._close_all()
		Mc.hud._on_world_ended()
	Mc.events.off_all(self)
	FX.pop_rules(_rule_handle)
	_rule_handle = -1
	Mc.game.player = null
	for c in get_children():
		if c is McPlayer:
			c.free()
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.entities._rollback(W1_OWNER)
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")

func _put_def(id: StringName, cat: StringName, hb: Vector2, hp: float, speed: float,
		kind := &"mob", physics := &"character") -> void:
	if Mc.entities._defs.has(id):
		return
	var d := McEntityDef.new()
	d.id = id
	d.kind = kind
	d.physics_kind = physics
	d.category = cat
	d.max_health = hp
	d.move_speed = speed
	d.follow_range = 16
	d.hitbox = hb
	d.despawns = false
	Mc.entities.register(d)

func _register_w1_defs() -> void:
	var prev: StringName = Mc.entities._loading_id
	Mc.entities._loading_id = W1_OWNER
	_put_def(&"test:w1mob", &"hostile", Vector2(0.6, 1.8), 10.0, 0.5)
	_put_def(&"test:w1wide", &"hostile", Vector2(1.4, 0.9), 10.0, 0.5)
	_put_def(&"test:w1aqua", &"aquatic", Vector2(0.5, 0.4), 10.0, 0.3)
	_put_def(&"test:w1neutral", &"neutral", Vector2(0.6, 1.8), 10.0, 0.5)
	_put_def(&"test:w1proj", &"misc", Vector2(0.25, 0.25), 1.0, 0.0,
		&"projectile", &"ballistic")
	Mc.entities._loading_id = prev

func test_a1_non_aquatic_uses_wish3d_in_water() -> void:
	var lava := Mc.blocks.state(&"minecraft:lava")
	Mc.world.edit(Vector3i(9, 0, 9), lava, &"pack")
	Mc.world.edit(Vector3i(9, 1, 9), lava, &"pack")
	var e2 := Mc.entities.spawn(&"test:w1mob", Vector3(9.5, 0.1, 9.5))
	assert_ne(e2, null, "岩浆格实体生成")
	if e2 == null:
		return
	e2._update_in_water()
	assert_false(bool(e2.get("_in_water")), "岩浆不算水（light_emission > 0 被排除）")
	FX.put_water(Vector3i(5, 0, 5))
	FX.put_water(Vector3i(5, 1, 5))
	var e := Mc.entities.spawn(&"test:w1mob", Vector3(5.5, 0.1, 5.5))
	assert_ne(e, null, "水格实体生成")
	if e == null:
		return
	e._update_in_water()
	assert_true(bool(e.get("_in_water")), "非水生 mob 入水 _in_water 判真")
	e.add_goal(Wish3dGoal.new(), 1)
	var x0 := e.global_position.x
	await FX.push_ticks(self, 3)
	assert_true(e.global_position.x > x0 + 0.05,
		"水中消费 wish3d 位移 +x（实测 %f → %f）" % [x0, e.global_position.x])

func test_a2_amphibious_and_dry_limit() -> void:
	var hold := FX.push_rules({
		"aquatic_drown_ticks": 300,
		"drown_damage_ticks": 20,
		"drown_damage": 2.0,
	})
	var a := Mc.entities.spawn(&"test:w1aqua", Vector3(2.5, 0.1, 2.5), {"amphibious": true})
	assert_ne(a, null, "两栖水生生成")
	if a == null:
		FX.pop_rules(hold)
		return
	for i in range(310):
		a._tick_mob()
	assert_almost_eq(float(a.health), 10.0, 0.0001, "两栖离水 310 tick 不窒息")
	var b := Mc.entities.spawn(&"test:w1aqua", Vector3(2.5, 0.1, 2.5), {"dry_limit_ticks": 60})
	assert_ne(b, null, "耐干水生生成")
	if b == null:
		FX.pop_rules(hold)
		return
	for i in range(62):
		b._tick_mob()
		b.set("_invuln", 0)
	assert_almost_eq(float(b.health), 8.0, 0.0001,
		"dry_limit 60 → 第 60 刻 −2（实测 %f）" % float(b.health))
	FX.put_water(Vector3i(2, 0, 2))
	FX.put_water(Vector3i(2, 1, 2))
	var c := Mc.entities.spawn(&"test:w1aqua", Vector3(2.5, 0.1, 2.5), {
		"air_breather": true,
		"submerged_limit_ticks": 50,
		"dry_limit_ticks": 40,
	})
	assert_ne(c, null, "空气呼吸者生成")
	if c == null:
		FX.pop_rules(hold)
		return
	c.teleport(Vector3(2.5, 0.1, 2.5))
	c._update_in_water()
	assert_true(bool(c.get("_in_water")), "前置：空气呼吸者入水")
	for i in range(52):
		c._tick_mob()
		c.set("_invuln", 0)
	assert_almost_eq(float(c.health), 8.0, 0.0001,
		"水下 52 tick（限额 50）→ −2（实测 %f）" % float(c.health))
	assert_eq(int(c.data.get("_dry", -1)), 0, "水下 _dry 恒 0")
	c.teleport(Vector3(12.5, 0.1, 12.5))
	c._update_in_water()
	assert_false(bool(c.get("_in_water")), "前置：出水")
	for i in range(42):
		c._tick_mob()
		c.set("_invuln", 0)
	assert_almost_eq(float(c.health), 6.0, 0.0001,
		"离水 42 tick（限额 40）→ 再 −2（实测 %f）" % float(c.health))
	assert_eq(int(c.data.get("_submerged", -1)), 0, "离水 _submerged 清零")
	FX.pop_rules(hold)

func test_a3_jump_requires_floor() -> void:
	var e := Mc.entities.spawn(&"test:w1mob", Vector3(10.5, 0.1, 2.5))
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	e.velocity = Vector3(0, -10, 0)
	await get_tree().physics_frame
	await get_tree().physics_frame
	assert_true(e.is_on_floor(), "前置：已落地")
	e.set("_jump_req", true)
	e._integrate()
	var v_up: Vector3 = e.get("_v")
	assert_true(v_up.y > 0.0, "在地面 _jump_req 起跳（_v.y %f）" % v_up.y)
	e.set("_v", Vector3.ZERO)
	e.velocity = Vector3(0, 5, 0)
	await get_tree().physics_frame
	await get_tree().physics_frame
	assert_false(e.is_on_floor(), "前置：腾空")
	e.set("_v", Vector3.ZERO)
	e.set("_jump_req", true)
	e._integrate()
	var v_air: Vector3 = e.get("_v")
	assert_true(v_air.y < 0.0, "腾空 _jump_req 不起跳只受重力（_v.y %f）" % v_air.y)

func test_a4_goal_selector_single_can_start() -> void:
	var e := Mc.entities.spawn(&"test:w1mob", Vector3(4.5, 0.1, 14.5))
	assert_ne(e, null, "实体生成")
	if e == null:
		return
	var hi := CountGoal.new()
	var lo := CountGoal.new()
	e.add_goal(hi, 1)
	e.add_goal(lo, 5)
	await FX.push_ticks(self, 4)
	assert_eq(hi.n_start, 1, "高优先级 goal 启动一次")
	assert_eq(hi.n_can, 1, "高优先级 can_start 恰调一次")
	assert_eq(lo.n_start, 0, "被压制 goal 不启动")
	assert_eq(lo.n_can, 0, "被压制 goal 连 can_start 都不调（旧实现每轮必调）")

func test_a8_mount_horse_and_donkey_move_and_dismount() -> void:
	var p := FX.make_player(self, Vector3(2.5, 0.1, 4.5))
	var horse := Mc.entities.spawn(&"minecraft:horse", Vector3(4.5, 0.1, 4.5))
	var donkey := Mc.entities.spawn(&"minecraft:donkey", Vector3(8.5, 0.1, 4.5))
	assert_ne(horse, null, "马生成")
	assert_ne(donkey, null, "驴生成")
	if horse == null or donkey == null:
		return
	assert_true(p.mount(horse), "骑上马")
	assert_eq(horse.data.get("rider"), p, "mount 写 data.rider")
	var z0 := horse.global_position.z
	Input.action_press(&"mc_forward")
	await FX.push_ticks(self, 2)
	Input.action_release(&"mc_forward")
	assert_true(horse.global_position.z < z0 - 0.1,
		"ride_drive 消费 → 马 −z 位移（%f → %f）" % [z0, horse.global_position.z])
	assert_almost_eq(p.global_position.distance_to(
		horse.global_position + Vector3(0, horse.def.hitbox.y, 0)), 0.0, 0.05, "乘客贴鞍座")
	p.rotation.y = 1.5
	await FX.push_ticks(self, 2)
	assert_almost_eq(horse.rotation.y, 1.5, 0.001, "ride_yaw 同步载具朝向")
	p.dismount()
	assert_false(horse.data.has("rider"), "下马清 rider")
	assert_false(horse.data.has("ride_drive"), "下马清 ride_drive")
	assert_false(horse.data.has("ride_yaw"), "下马清 ride_yaw")
	assert_true(p.mount(donkey), "骑上驴")
	var x0 := donkey.global_position.x
	p.rotation.y = 0
	Input.action_press(&"mc_right")
	await FX.push_ticks(self, 2)
	Input.action_release(&"mc_right")
	assert_true(donkey.global_position.x > x0 + 0.05,
		"驴（donkey → horse 通道）驱动 +x 位移（%f → %f）" % [x0, donkey.global_position.x])
	Input.action_press(&"mc_sneak")
	p._pre_move()
	Input.action_release(&"mc_sneak")
	assert_eq(p.vehicle, null, "潜行即下马")
	assert_false(donkey.data.has("rider"), "驴 rider 清除")

func test_a9_player_speed_and_hunger_effects_and_proj_effects() -> void:
	var p := FX.make_player(self, Vector3(2.5, 0.1, 12.5))
	var base_accel := float(_Rule.value(&"ground_accel"))
	var base_air := float(_Rule.value(&"air_accel"))
	var base_jump := float(_Rule.value(&"jump_velocity"))
	p.set("_effect_mods", {"speed_mult": 1.5, "jump_add": 1.0})
	var rules := p._rules()
	assert_almost_eq(float(rules["ground_accel"]), base_accel * 1.5, 0.0001,
		"speed_mult 1.5 → ground_accel × 1.5")
	assert_almost_eq(float(rules["air_accel"]), base_air * 1.5, 0.0001, "air_accel 同乘")
	assert_almost_eq(float(rules["jump_velocity"]), base_jump + 1.0, 0.0001, "jump_add 加到跳跃")
	p.set("_effect_mods", {})
	var h := FX.push_rules({"status_effects": {"test:tired": {"exhaust_per_tick": 0.5}}})
	p.add_effect(&"test:tired", 100, 0)
	p._survival_tick()
	var mods: Dictionary = p.get("_effect_mods")
	assert_almost_eq(float(mods.get("hunger_exhaust", 0)), 0.5, 0.0001, "饥饿效果进 _effect_mods")
	var ex0 := float(p.get("_exhaustion"))
	p._survival_tick()
	assert_true(float(p.get("_exhaustion")) > ex0, "_survival_tick 消费 hunger_exhaust 增疲劳")
	FX.pop_rules(h)
	p.remove_effect(&"test:tired")
	var target := Mc.entities.spawn(&"test:w1mob", Vector3(6.5, 0.1, 6.5))
	assert_ne(target, null, "直击目标生成")
	if target == null:
		return
	var proj := Mc.entities.spawn(&"test:w1proj", Vector3(6.5, 1.0, 6.5), {
		"damage": 2.0,
		"effects": [{"id": "test:slow", "duration": 30, "amplifier": 1}],
	})
	assert_ne(proj, null, "投射物生成")
	if proj == null:
		return
	proj._projectile_hit(target.global_position, target)
	assert_almost_eq(float(target.health), 8.0, 0.0001, "直击伤害 2")
	assert_true(target.get_effects().size() >= 1, "直击附带状态效果")
	var proj2 := Mc.entities.spawn(&"test:w1proj", Vector3(10.5, 0.6, 6.5), {
		"owner": p,
		"damage": 3.0,
		"effects": [{"id": "test:slow", "duration": 30, "amplifier": 0}],
	})
	assert_ne(proj2, null, "溅射投射物生成")
	if proj2 == null:
		return
	proj2.data["splash_radius"] = 2.0
	var near := Mc.entities.spawn(&"test:w1mob", Vector3(11.5, 0.1, 6.5))
	assert_ne(near, null, "溅射目标生成")
	if near == null:
		return
	proj2._projectile_hit(proj2.global_position, null)
	assert_almost_eq(float(p.health), 20.0, 0.0001, "溅射不伤发射者")
	assert_true(float(near.health) < 10.0, "溅射伤害命中范围内实体")
	assert_true(near.get_effects().size() >= 1, "溅射也施加状态效果")
	var proj3 := Mc.entities.spawn(&"test:w1proj", Vector3(3.5, 1.0, 3.5), {"no_stick": true})
	assert_ne(proj3, null, "no_stick 投射物生成")
	if proj3 == null:
		return
	proj3._projectile_hit(proj3.global_position, null)
	assert_true(bool(proj3.get("_dead")), "no_stick → 撞墙直接 despawn 不插墙")
	var proj4 := Mc.entities.spawn(&"test:w1proj", Vector3(3.5, 1.0, 3.5), {})
	assert_ne(proj4, null, "普通投射物生成")
	if proj4 == null:
		return
	proj4._projectile_hit(proj4.global_position, null)
	assert_true(bool(proj4.data.get("stuck", false)), "无 no_stick → 照旧插墙")

func test_a10_spawn_engine_categories_and_water() -> void:
	assert_true(SpawnEngine._CATEGORIES.has(&"neutral"), "neutral 类别入引擎类别表")
	assert_true(SpawnEngine._CATEGORIES.has(&"aquatic"), "aquatic 类别入引擎类别表")
	assert_eq(SpawnEngine._table_key(&"neutral"), &"spawn_table_neutral", "neutral 表键")
	assert_eq(SpawnEngine._table_key(&"aquatic"), &"spawn_table_aquatic", "aquatic 表键")
	FX.put_water(Vector3i(4, 0, 4))
	FX.put_water(Vector3i(4, 1, 4))
	var col = Mc.world._column_at(Vector2i.ZERO)
	assert_not_null(col, "夹具列在")
	if col == null:
		return
	var wp := SpawnEngine._pick_water_y(Mc.world, col, Vector2i.ZERO, 4, 4)
	assert_ne(wp, Vector3.ZERO, "水体采样命中水格")
	if wp != Vector3.ZERO:
		var st: McBlockState = Mc.world.get_block(
			Vector3i(floori(wp.x), floori(wp.y), floori(wp.z)))
		var d := st.def() if st != null else null
		assert_true(d != null and d.is_fluid and d.light_emission == 0, "采样格 = 非岩浆流体")
	assert_eq(SpawnEngine._pick_water_y(Mc.world, col, Vector2i.ZERO, 12, 12), Vector3.ZERO,
		"干列采样回零")
	var stone := Mc.blocks.state(&"minecraft:stone")
	Mc.world.fill(Vector3i(8, -1, 8), Vector3i(1, 18, 1), stone)
	Mc.world.edit(Vector3i(8, 4, 8), McBlockState.new(), &"pack")
	Mc.world.edit(Vector3i(8, 5, 8), McBlockState.new(), &"pack")
	col.heightmap[8 + 16 * 8] = 17
	var cp := SpawnEngine._pick_cave_y(Mc.world, col, Vector2i.ZERO, 8, 8, 2)
	assert_ne(cp, Vector3.ZERO, "洞穴采样命中地下空腔")
	if cp != Vector3.ZERO:
		assert_almost_eq(cp.y, 4.0, 0.01, "腔位 = 空腔底（实测 %f）" % cp.y)
	var h1 := FX.push_rules({"spawn_table_neutral": {"test:w1neutral": 5}})
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	var nd := SpawnEngine._pick_def(rng, &"neutral", &"")
	assert_ne(nd, null, "neutral 表经 _pick_def 可达")
	if nd != null:
		assert_eq(nd.id, &"test:w1neutral", "neutral def 命中")
	FX.pop_rules(h1)
	var h2 := FX.push_rules({"spawn_table_passive": {"test:w1neutral": 5}})
	var pd := SpawnEngine._pick_def(rng, &"passive", &"")
	assert_ne(pd, null, "passive 表收纳 neutral 类别 def")
	if pd != null:
		assert_eq(pd.id, &"test:w1neutral", "passive 经 neutral 通道命中")
	FX.pop_rules(h2)

func test_a11_explosion_damage_half_formula() -> void:
	var contact := Mc.entities.spawn(&"test:w1wide", Vector3(10.5, 0.5, 4.5))
	var far := Mc.entities.spawn(&"test:w1wide", Vector3(14.5, 0.1, 4.5))
	assert_ne(contact, null, "贴脸实体生成")
	assert_ne(far, null, "4 格实体生成")
	if contact == null or far == null:
		return
	contact.data["max_health"] = 100.0
	contact.heal(90.0)
	far.data["max_health"] = 100.0
	far.heal(90.0)
	Mc.world.explode(Vector3(10.5, 0.5, 4.5), 3.0)
	var taken1 := 100.0 - float(contact.health)
	var taken2 := 100.0 - float(far.health)
	assert_almost_eq(taken1, 43.0, 2.0, "贴脸 f≈1 → base*mult+add = 43（实测 %f）" % taken1)
	assert_true(taken2 > 8.0 and taken2 < 14.0, "4 格 ≈ 10.3（实测 %f）" % taken2)

func test_a12_wide_mob_uses_box_collision_and_death_alpha() -> void:
	var e := Mc.entities.spawn(&"test:w1wide", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null, "宽扁实体生成")
	if e == null:
		return
	var cs: CollisionShape3D = null
	for c in e.get_children():
		if c is CollisionShape3D:
			cs = c
	assert_ne(cs, null, "碰撞体存在")
	if cs != null:
		assert_true(cs.shape is BoxShape3D, "宽扁 hitbox（1.4 > 0.9）→ BoxShape3D")
		if cs.shape is BoxShape3D:
			var box := cs.shape as BoxShape3D
			assert_almost_eq(box.size.y, 0.9, 0.0001, "盒高 = hitbox.y")
			assert_almost_eq(box.size.x, 1.4, 0.0001, "盒宽 = hitbox.x")
	var h := FX.push_rules({"death_anim_ticks": 8})
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	var mat := StandardMaterial3D.new()
	mesh.material = mat
	mi.mesh = mesh
	mi.material_override = mat
	e.add_child(mi)
	e._setup_visual_mats(e)
	e.damage(float(e.def.max_health) + 10.0, {"kind": &"attack"})
	assert_true(int(e.get("_dying_left")) > 0, "进入死亡动画")
	await FX.push_ticks(self, 1)
	var mats: Array = e.get("_mats")
	assert_true(mats.size() >= 1, "材质已收集")
	if mats.size() >= 1:
		var m := mats[0] as StandardMaterial3D
		assert_eq(m.transparency, BaseMaterial3D.TRANSPARENCY_ALPHA, "死亡渐隐切 TRANSPARENCY_ALPHA")
		assert_true(m.albedo_color.a < 1.0, "alpha 自 1 平滑衰减（实测 %f）" % m.albedo_color.a)
	FX.pop_rules(h)

func test_persistent_tamed_and_baby_save_roundtrip() -> void:
	var e := Mc.entities.spawn(&"test:w1mob", Vector3(12.5, 0.1, 2.5), {
		"tamed": true,
		"persistent": false,
		"sitting": true,
		"baby": true,
		"baby_until": int(Mc.clock.tick_count) + 10000,
		"max_health": 40.0,
		"saddled": true,
		"sheared": false,
		"variant": "gold",
		"armor": 5.0,
		"ride_speed": 1.2,
		"jump_strength": 0.6,
	})
	assert_ne(e, null, "驯服实体生成")
	if e == null:
		return
	var wild := Mc.entities.spawn(&"test:w1mob", Vector3(14.5, 0.1, 2.5), {})
	assert_ne(wild, null, "野生实体生成")
	if wild == null:
		return
	assert_true(Mc.entities._is_persistent(e), "tamed 视为持久化（无需 persistent）")
	assert_false(Mc.entities._is_persistent(wild), "野生不持久化")
	var rider := Node3D.new()
	add_child(rider)
	e.data["rider"] = rider
	var saved := Mc.entities._data_to_save(e.data)
	assert_false(saved.has("rider"), "Node 引用被过滤不进存档")
	for k in ["tamed", "sitting", "baby", "baby_until", "max_health", "saddled",
			"sheared", "variant", "armor", "ride_speed", "jump_strength"]:
		assert_true(saved.has(k), "存档保留 %s" % k)
	var txt := JSON.stringify(saved)
	var back: Variant = JSON.parse_string(txt)
	assert_true(back is Dictionary, "JSON 往返成功")
	if back is Dictionary:
		var d := back as Dictionary
		assert_eq(bool(d.get("tamed", false)), true, "tamed 保留")
		assert_eq(bool(d.get("sitting", false)), true, "sitting 保留")
		assert_eq(bool(d.get("baby", false)), true, "baby 保留")
		assert_eq(int(d.get("baby_until", 0)), int(Mc.clock.tick_count) + 10000, "baby_until 保留")
		assert_almost_eq(float(d.get("max_health", 0)), 40.0, 0.0001, "max_health 保留")
		assert_almost_eq(float(d.get("armor", 0)), 5.0, 0.0001, "armor 保留")
		assert_almost_eq(float(d.get("ride_speed", 0)), 1.2, 0.0001, "ride_speed 保留")
		assert_almost_eq(float(d.get("jump_strength", 0)), 0.6, 0.0001, "jump_strength 保留")
		assert_eq(String(d.get("variant", "")), "gold", "variant 保留")
		assert_eq(bool(d.get("sheared", true)), false, "sheared false 保留")
		assert_eq(bool(d.get("saddled", false)), true, "saddled 保留")
	rider.free()
	await FX.push_ticks(self, 1)
	assert_almost_eq((e.get("_visual") as Node3D).scale.y, 0.5, 0.001, "幼崽视觉缩放 0.5")
	assert_true(bool(e.data.get("sitting", false)), "sitting 保持不被误删")
	e.data.erase("rider")
	e.data["baby_until"] = int(Mc.clock.tick_count)
	await FX.push_ticks(self, 2)
	assert_false(e.data.has("baby"), "到期擦除 baby")
	assert_false(e.data.has("baby_until"), "到期擦除 baby_until")
	assert_almost_eq((e.get("_visual") as Node3D).scale.y, 1.0, 0.001, "成年视觉缩放回 1")
	e.set("_invuln", 0)
	e.set("_last_damage", 0.0)
	var before := float(e.health)
	e.damage(4.0, {"kind": &"attack"})
	var taken := before - float(e.health)
	assert_true(taken > 0.0 and taken < 4.0, "armor 5 天然护甲减伤（实测 %f）" % taken)

func test_projectile_sweep_passes_its_owner_through() -> void:
	var p: McPlayer = FX.make_player(self, Vector3(0.5, 0.1, 0.5))
	await FX.push_ticks(self, 1)
	var before := float(p.health)
	var above := Mc.entities.spawn(&"minecraft:arrow", p.global_position + Vector3(0, 2.5, 0),
		{"owner": p, "damage": 5.0})
	assert_ne(above, null, "头顶的箭生成")
	if above == null:
		return
	above.launch(Vector3(0, -60.0, 0))
	await FX.push_ticks(self, 3)
	assert_almost_eq(float(p.health), before, 0.0001, "箭扫过射手自己：射手血量不变（实测 %f）" % float(p.health))
	assert_true(is_instance_valid(above) and bool(above.data.get("stuck", false)), "箭穿过射手后钉入脚下地面")

func test_projectile_shot_straight_down_or_point_blank_never_hurts_shooter() -> void:
	var p: McPlayer = FX.make_player(self, Vector3(0.5, 0.1, 0.5))
	await FX.push_ticks(self, 1)
	var before := float(p.health)
	var down := Mc.entities.spawn(&"minecraft:arrow", p.eye_pos() + Vector3(0, -0.5, 0),
		{"owner": p, "damage": 5.0})
	down.launch(Vector3(0, -60.0, 0))
	Mc.entities.spawn(&"test:w1mob", Vector3(0.5, 0.1, 1.2))
	var dir := Vector3(0, 0, 1)
	var close := Mc.entities.spawn(&"minecraft:arrow", p.eye_pos() + dir * 0.5, {"owner": p, "damage": 5.0})
	close.launch(dir * 60.0)
	await FX.push_ticks(self, 3)
	assert_almost_eq(float(p.health), before, 0.0001, "朝下射与贴脸射：射手血量不变（实测 %f）" % float(p.health))
	assert_true(bool(down.data.get("stuck", false)), "朝下的箭钉入脚下地面")
