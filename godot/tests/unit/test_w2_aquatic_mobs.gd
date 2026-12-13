extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/cod.tres",
	"res://packs/vanilla/entities/salmon.tres",
	"res://packs/vanilla/entities/tropical_fish.tres",
	"res://packs/vanilla/entities/pufferfish.tres",
	"res://packs/vanilla/entities/squid.tres",
	"res://packs/vanilla/entities/dolphin.tres",
	"res://packs/vanilla/entities/turtle.tres",
	"res://packs/vanilla/entities/axolotl.tres",
	"res://packs/vanilla/entities/llama_spit.tres",
	"res://packs/vanilla/entities/splash_potion.tres",
]

const BIG_X0 := 2
const BIG_Z0 := 2
const BIG_W := 12
const POOL_H := 4
const FAR := Vector3(15.5, 0.1, 15.5)
const PULL := 0.25

func before_each() -> void:
	Mc.entities._seq = 0
	Mc.world._set_seed(0)
	await PN.setup(self, DEFS)

func after_each() -> void:
	PN.teardown(self)

func _player() -> McPlayer:
	return FX.make_player(self, FAR)

func _pool(x0: int, z0: int, w: int) -> void:
	var water := Mc.blocks.state(&"minecraft:water")
	for dx in w:
		for dz in w:
			for dy in POOL_H:
				Mc.world.edit(Vector3i(x0 + dx, dy, z0 + dz), water, &"generation")
	await PN.ticks(self, 2)

func _goal_of(d: McEntityDef, script_type: GDScript) -> McGoal:
	for g in d.goals:
		var goal := g.get("goal") as McGoal
		if goal != null and goal.get_script() == script_type:
			return goal
	return null

func _is_running(e: McEntity, script_type: GDScript) -> bool:
	for s_v in e._selector._slots:
		var s: Dictionary = s_v
		if not bool(s.get("running", false)):
			continue
		var g := s.goal as McGoal
		if g != null and g.get_script() == script_type:
			return true
	return false

func _bones_visible(n: Node, prefix: String) -> int:
	var total := 0
	for c in n.get_children():
		var b := c as Node3D
		if b != null:
			var nm := String(b.name)
			var mine := nm.begins_with(prefix)
			if prefix == "":
				mine = not (nm.begins_with("mid_") or nm.begins_with("large_"))
			if mine and b.visible:
				total += 1
		total += _bones_visible(c, prefix)
	return total

func _flee_ticks(e: McEntity, p: McPlayer, ticks: int) -> int:
	var flee := 0
	for i in ticks:
		await PN.ticks(self, 1)
		var w_v: Variant = e.data.get("wish3d")
		if not (w_v is Vector3):
			continue
		var w := w_v as Vector3
		if w.length() < 0.01:
			continue
		var away := e.global_position - p.global_position
		away.y = 0.0
		if away.length() > 0.01 and w.normalized().dot(away.normalized()) > 0.99:
			flee += 1
	return flee

func test_fish_school_cod_salmon_tropical() -> void:
	_player()
	_pool(BIG_X0, BIG_Z0, BIG_W)
	var cod_a := Mc.entities.spawn(&"minecraft:cod", Vector3(8.5, 1.5, 8.5))
	var cod_b := Mc.entities.spawn(&"minecraft:cod", Vector3(6.5, 1.5, 7.5))
	var salmon := Mc.entities.spawn(&"minecraft:salmon", Vector3(11.5, 1.5, 11.5))
	var tropical := Mc.entities.spawn(&"minecraft:tropical_fish", Vector3(3.5, 1.5, 11.5))
	assert_ne(cod_a, null)
	assert_ne(cod_b, null)
	assert_ne(salmon, null)
	assert_ne(tropical, null)
	if cod_a == null or cod_b == null or salmon == null or tropical == null:
		return
	var d := load("res://packs/vanilla/entities/cod.tres") as McEntityDef
	assert_ne(_goal_of(d, FishSchool), null, "cod 挂 FishSchool")
	await PN.ticks(self, 2)
	assert_eq(int(cod_a.data.get("school_size", 0)), 2, "cod_a school_size 2")
	assert_eq(int(cod_b.data.get("school_size", 0)), 2, "cod_b school_size 2")
	assert_eq(int(salmon.data.get("school_size", 0)), 1, "落单 salmon school_size 1")
	assert_eq(int(tropical.data.get("school_size", 0)), 1, "落单 tropical school_size 1")
	var pull_v: Variant = cod_a.data.get("school_pull")
	assert_true(pull_v is Vector3, "cod_a 有 school_pull")
	if not (pull_v is Vector3):
		return
	var pull := pull_v as Vector3
	assert_true(pull.length() > 0.9 and pull.length() < 1.1, "school_pull 归一化")
	var to_mate := (cod_b.global_position - cod_a.global_position).normalized()
	assert_true(pull.dot(to_mate) > 0.9, "school_pull 指向鱼群质心")
	assert_false(salmon.data.has("school_pull"), "落单鱼无 school_pull")
	cod_a.teleport(Vector3(8.5, 1.5, 8.5))
	cod_b.teleport(Vector3(11.0, 1.5, 8.5))
	var p := Mc.game.player
	p.teleport(Vector3(8.5, 0.1, 12.5))
	await PN.ticks(self, 12)
	var pull2_v: Variant = cod_a.data.get("school_pull")
	assert_true(pull2_v is Vector3, "重扫后仍有 school_pull")
	if not (pull2_v is Vector3):
		return
	var pull2 := pull2_v as Vector3
	var w_v: Variant = cod_a.data.get("wish3d")
	assert_true(w_v is Vector3 and (w_v as Vector3).length() > 0.01, "躲避游动中 wish3d 非零")
	if not (w_v is Vector3) or (w_v as Vector3).length() <= 0.01:
		return
	var w := w_v as Vector3
	var away := cod_a.global_position - p.global_position
	away.y = 0.0
	assert_true(away.length() > 0.01, "玩家仍在躲避距离内")
	var expected := away.normalized() * (1.0 - PULL) + pull2 * PULL
	assert_true(w.normalized().dot(expected.normalized()) > 0.95,
		"wish3d == Swim 方向 × 0.75 + 鱼群拉力 × 0.25（实测 dot %f）" % w.normalized().dot(expected.normalized()))

func test_pufferfish_3hp_swims_while_puffed_3_stages_and_poison() -> void:
	var d := load("res://packs/vanilla/entities/pufferfish.tres") as McEntityDef
	assert_eq(d.max_health, 3.0, "原版河豚 3 HP")
	assert_ne(_goal_of(d, Puff), null, "挂 Puff")
	assert_ne(_goal_of(d, Swim), null, "保留 Swim")
	var p := _player()
	_pool(3, 3, 5)
	var fish := Mc.entities.spawn(&"minecraft:pufferfish", Vector3(5.5, 1.5, 5.5))
	assert_ne(fish, null)
	if fish == null:
		return
	p.teleport(Vector3(10.5, 0.1, 5.5))
	var stage1_seen := false
	var stage2_seen := false
	var moved_while_puffed := false
	var pos0 := Vector3.INF
	for i in 40:
		await PN.ticks(self, 1)
		if not is_instance_valid(fish):
			break
		var puff := float(fish.data.get("puff", 0.0))
		var stage := int(fish.data.get("puff_stage", -1))
		if puff <= 0.0:
			continue
		if pos0 == Vector3.INF:
			pos0 = fish.global_position
		if fish.global_position.distance_to(pos0) > 0.3:
			moved_while_puffed = true
		if puff >= 0.35 and puff < 0.85:
			stage1_seen = stage1_seen or stage == 1
		if puff >= 0.85:
			stage2_seen = stage2_seen or stage == 2
	assert_true(stage1_seen, "0.35–0.85 进入 stage 1")
	assert_true(stage2_seen, "≥ 0.85 进入 stage 2")
	assert_true(moved_while_puffed, "膨胀中仍在游动（Puff 不占 MOVE）")
	assert_true(_is_running(fish, Puff) and _is_running(fish, Swim),
		"满膨时 Puff 与 Swim 同时运行")
	assert_eq(int(fish.data.get("puff_stage", -1)), 2, "满膨 stage 2")
	var vis := fish.get_node_or_null(^"Visual") as Node3D
	assert_ne(vis, null, "visual 根节点存在")
	if vis != null:
		assert_true(_bones_visible(vis, "large_") > 0, "满膨仅 large_* 骨骼可见")
		assert_eq(_bones_visible(vis, "mid_"), 0, "满膨 mid_* 骨骼隐藏")
		assert_eq(_bones_visible(vis, ""), 0, "满膨 small 骨骼隐藏")
		assert_almost_eq(vis.scale.x, 1.0, 0.01, "三形态切换不改 visual.scale")
	p.teleport(fish.global_position + Vector3(0.5, 0.3, 0))
	var hp0 := p.health
	var stung := false
	var poisoned := false
	for i in 12:
		await PN.ticks(self, 1)
		if not is_instance_valid(fish):
			break
		if p.health <= hp0 - 3.0:
			stung = true
		for ef in p.get_effects():
			if String(ef.get("id", "")) == "minecraft:poison":
				poisoned = true
		if stung and poisoned:
			break
		p.teleport(fish.global_position + Vector3(0.5, 0.3, 0))
	assert_true(stung, "贴身受刺 −3")
	assert_true(poisoned, "刺击施加剧毒 minecraft:poison")
	p.teleport(FAR)
	var small_seen := false
	for i in 40:
		await PN.ticks(self, 1)
		if not is_instance_valid(fish):
			break
		var puff := float(fish.data.get("puff", 0.0))
		if puff > 0.0 and puff < 0.35:
			small_seen = small_seen or int(fish.data.get("puff_stage", -1)) == 0
	assert_true(small_seen, "衰减回落 stage 0")
	await PN.ticks(self, 40)
	assert_true(is_instance_valid(fish) and is_equal_approx(float(fish.data.get("puff", -1.0)), 0.0),
		"离场 40 tick 后 puff 归 0")
	if is_instance_valid(fish):
		assert_eq(int(fish.data.get("puff_stage", -1)), 0, "puff_stage 归 0")

func test_squid_not_afraid_until_hurt_and_inks() -> void:
	var d := load("res://packs/vanilla/entities/squid.tres") as McEntityDef
	var swim := _goal_of(d, Swim) as Swim
	assert_ne(swim, null, "挂 Swim")
	if swim != null:
		assert_false(swim.avoid_player, "squid Swim avoid_player = false")
	var p := _player()
	_pool(BIG_X0, BIG_Z0, BIG_W)
	var squid := Mc.entities.spawn(&"minecraft:squid", Vector3(8.5, 1.0, 8.5))
	assert_ne(squid, null)
	if squid == null:
		return
	p.teleport(Vector3(11.5, 1.0, 8.5))
	await PN.ticks(self, 3)
	assert_true(_is_running(squid, Swim), "Swim 运行中")
	assert_false(_is_running(squid, Panic), "未受击不触发 Panic")
	var flee := await _flee_ticks(squid, p, 24)
	assert_true(flee <= 2, "未受击不持续背向玩家逃（实测 %d tick）" % flee)
	squid.damage(1.0, {"kind": &"attack", "attacker": p})
	var ink_at := -1
	for i in 6:
		await PN.ticks(self, 1)
		if int(squid.data.get("ink", 0)) > 0:
			ink_at = i + 1
			break
	assert_true(ink_at >= 0, "受击喷墨（%d tick）" % ink_at)
	assert_true(int(squid.data.get("ink", 0)) >= 10, "ink ≈ 20（实测 %d）" % int(squid.data.get("ink", 0)))
	assert_true(_is_running(squid, Panic), "受击后 Panic(ink) 运行")

func test_dolphin_not_afraid_gives_grace_and_pack_retaliates() -> void:
	var d := load("res://packs/vanilla/entities/dolphin.tres") as McEntityDef
	var swim := _goal_of(d, Swim) as Swim
	assert_ne(swim, null, "挂 Swim")
	if swim != null:
		assert_false(swim.avoid_player, "dolphin Swim avoid_player = false")
	assert_ne(_goal_of(d, DolphinGrace), null, "挂 DolphinGrace")
	var p := _player()
	_pool(BIG_X0, BIG_Z0, BIG_W)
	var da := Mc.entities.spawn(&"minecraft:dolphin", Vector3(6.5, 1.5, 6.5))
	var db := Mc.entities.spawn(&"minecraft:dolphin", Vector3(11.5, 1.5, 11.5))
	assert_ne(da, null)
	assert_ne(db, null)
	if da == null or db == null:
		return
	p.teleport(Vector3(9.5, 1.0, 9.5))
	await PN.ticks(self, 14)
	assert_true(bool(da.data.get("grace_given", false)), "海豚恩惠已记录")
	assert_true(bool(db.data.get("grace_given", false)), "同伴同样给出恩惠")
	var speed := false
	for ef in p.get_effects():
		if String(ef.get("id", "")) == "minecraft:speed":
			speed = true
	assert_true(speed, "水中玩家获得 minecraft:speed")
	p.teleport(FAR)
	await PN.ticks(self, 2)
	da.damage(1.0, {"kind": &"attack", "attacker": p})
	var notified := false
	var pack_target := false
	var self_target := false
	for i in 8:
		await PN.ticks(self, 1)
		notified = notified or db.data.get("hurt_by") == p
		pack_target = pack_target or db.target() == p
		self_target = self_target or da.target() == p
		if notified and pack_target and self_target:
			break
	assert_true(notified, "群体反击：同伴 data.hurt_by == 攻击者")
	assert_true(pack_target, "同伴 HurtByTarget 锁定攻击者")
	assert_true(self_target, "自身锁仇攻击者")

func test_turtle_not_afraid_tempt_seagrass_and_breed() -> void:
	var d := load("res://packs/vanilla/entities/turtle.tres") as McEntityDef
	var swim := _goal_of(d, Swim) as Swim
	assert_ne(swim, null, "挂 Swim")
	if swim != null:
		assert_false(swim.avoid_player, "turtle Swim avoid_player = false")
		assert_true(swim.amphibious, "turtle Swim amphibious 保留")
	var tempt := _goal_of(d, Tempt) as Tempt
	assert_ne(tempt, null, "挂 Tempt")
	if tempt != null:
		assert_eq(tempt.item, &"minecraft:seagrass", "诱食物为海草")
	assert_ne(_goal_of(d, Breed), null, "挂 Breed")
	assert_ne(_goal_of(d, Wander), null, "保留 Wander")
	assert_ne(_goal_of(d, Panic), null, "保留 Panic")
	assert_ne(_goal_of(d, LookAtPlayer), null, "保留 LookAtPlayer")
	assert_ne(_goal_of(d, FloatGoal), null, "保留 FloatGoal")
	var p := _player()
	_pool(BIG_X0, BIG_Z0, BIG_W)
	var t := Mc.entities.spawn(&"minecraft:turtle", Vector3(8.5, 1.5, 8.5))
	assert_ne(t, null)
	if t == null:
		return
	p.teleport(Vector3(11.5, 1.0, 8.5))
	await PN.ticks(self, 3)
	var flee := await _flee_ticks(t, p, 20)
	assert_true(flee <= 2, "未受击不躲玩家（实测 %d tick）" % flee)
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:seagrass", 1))
	p.selected_slot = 0
	var tempted := false
	var kept := 0
	for i in 10:
		await PN.ticks(self, 1)
		var running := _is_running(t, Tempt)
		tempted = tempted or running
		if running:
			kept += 1
	assert_true(tempted, "手持海草 → Tempt 运行")
	assert_true(kept >= 5, "Tempt 持续运行每 tick look_at 玩家（引擎同 tick 消费，实测 %d/10）" % kept)

func test_axolotl_hitbox_play_dead_regen_and_day_hunt() -> void:
	var d := load("res://packs/vanilla/entities/axolotl.tres") as McEntityDef
	assert_eq(d.hitbox, Vector2(0.75, 0.42), "原版美西螈碰撞箱 0.75×0.42")
	var swim := _goal_of(d, Swim) as Swim
	assert_ne(swim, null, "挂 Swim")
	if swim != null:
		assert_false(swim.avoid_player, "axolotl Swim avoid_player = false")
	var prey := _goal_of(d, PreyHunt) as PreyHunt
	assert_ne(prey, null, "挂 PreyHunt")
	if prey != null:
		assert_false(prey.night_only, "PreyHunt night_only = false（白天可捕鱼）")
	assert_ne(_goal_of(d, AxolotlPlayDead), null, "挂 AxolotlPlayDead")
	assert_ne(_goal_of(d, Breed), null, "挂 Breed")
	var p := _player()
	_pool(BIG_X0, BIG_Z0, BIG_W)
	var ax := Mc.entities.spawn(&"minecraft:axolotl", Vector3(6.5, 0.5, 6.5))
	assert_ne(ax, null)
	if ax == null:
		return
	var hp0 := ax.health
	ax.damage(8.0, {"kind": &"attack", "attacker": p})
	assert_true(ax.health <= hp0 * 0.5, "残血（%f → %f）" % [hp0, ax.health])
	var started := false
	for i in 6:
		await PN.ticks(self, 1)
		if bool(ax.data.get("playing_dead", false)):
			started = true
			break
	assert_true(started, "残血触发装死")
	var regen := false
	for ef in ax.get_effects():
		if String(ef.get("id", "")) == "minecraft:regeneration":
			regen = true
	assert_true(regen, "装死获得生命恢复")
	var still := true
	for i in 10:
		await PN.ticks(self, 1)
		var w_v: Variant = ax.data.get("wish3d")
		if w_v is Vector3 and (w_v as Vector3).length() > 0.01:
			still = false
	assert_true(still, "装死期间 wish3d 归零不游动")
	var half := hp0 * 0.5
	var healed := false
	var ended := false
	for i in 230:
		await PN.ticks(self, 1)
		if not is_instance_valid(ax):
			break
		if i > 40 and ax.health > half:
			healed = true
		if i > 100 and not bool(ax.data.get("playing_dead", false)):
			ended = true
			break
	assert_true(healed, "装死回血超过半血线")
	assert_true(ended, "200 tick 后装死结束")
	if is_instance_valid(ax):
		assert_true(int(ax.data.get("play_dead_cd_until", 0)) > int(Mc.clock.tick_count), "进入装死冷却")
		ax.damage(6.0, {"kind": &"attack", "attacker": p})
		await PN.ticks(self, 6)
		if is_instance_valid(ax):
			assert_false(bool(ax.data.get("playing_dead", false)), "冷却期内不再装死")
	if not is_instance_valid(ax):
		return
	Mc.clock.set_time_of_day(6000)
	await PN.ticks(self, 2)
	var cod := Mc.entities.spawn(&"minecraft:cod", Vector3(8.5, 1.0, 8.5))
	assert_ne(cod, null)
	if cod == null:
		return
	var locked := false
	for i in 40:
		await PN.ticks(self, 1)
		if not is_instance_valid(ax):
			break
		if ax.target() == cod:
			locked = true
			break
	assert_true(locked, "白天锁定猎物（PreyHunt night_only=false）")

func test_projectile_defs() -> void:
	var spit := load("res://packs/vanilla/entities/llama_spit.tres") as McEntityDef
	assert_eq(spit.kind, &"projectile", "llama_spit kind projectile")
	assert_eq(spit.physics_kind, &"ballistic", "llama_spit physics ballistic")
	assert_eq(spit.hitbox, Vector2(0.25, 0.25), "llama_spit hitbox 0.25")
	assert_ne(spit.visual, null, "llama_spit 有视觉")
	var potion := load("res://packs/vanilla/entities/splash_potion.tres") as McEntityDef
	assert_eq(potion.kind, &"projectile", "splash_potion kind projectile")
	assert_eq(potion.physics_kind, &"ballistic", "splash_potion physics ballistic")
	assert_eq(potion.hitbox, Vector2(0.25, 0.25), "splash_potion hitbox 0.25")
	assert_eq(potion.goals.size(), 0, "splash_potion 无 goal")
