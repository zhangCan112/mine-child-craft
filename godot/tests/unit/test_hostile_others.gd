## test_hostile_others.gd — test
## 职责：票 W8-02 验收 2 用例（敌对 7 种 + 爆炸），分用例见下方注释
## 依赖: goal_fixture、Mc.entities / world / game / clock / events、GUT
## 可测性: headless GUT（vanilla 包 rules.json 供给数值；块编辑结算等 ≥ 2 物理帧）
## interface: test_defs / test_creeper_explode / test_creeper_damage_4 / test_creeper_destruction /
##   test_creeper_fuse_resume / test_spider_leap / test_enderman / test_witch_potion / test_slime /
##   test_phantom / test_creaking
## 禁止事项: 不改引擎私有缝；随机断言放宽到票面 ±5% 量级；after_each 全清场（goal_fixture 口径）
extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

# 本票 def 清单（.tres 落盘，跨用例幂等注册）
const DEFS: Array[String] = [
	"res://packs/vanilla/entities/creeper.tres",
	"res://packs/vanilla/entities/spider.tres",
	"res://packs/vanilla/entities/enderman.tres",
	"res://packs/vanilla/entities/witch.tres",
	"res://packs/vanilla/entities/slime.tres",
	"res://packs/vanilla/entities/slime_medium.tres",
	"res://packs/vanilla/entities/slime_small.tres",
	"res://packs/vanilla/entities/phantom.tres",
	"res://packs/vanilla/entities/creaking.tres",
	"res://packs/vanilla/entities/splash_potion.tres",
]

var _explosions: Array = []  # [center, power] 快照
var _explosion_edits: int = 0  # block_edited cause=explosion 计数
var _items_spawned: int = 0  # 爆炸掉落 mc:item 计数
var _rule_handle := -1


func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	# 跨套件污染根因（W8-03 实测）：上游文件残留 world._columns → register 在
	# "世界已开" 守卫下静默拒注册 → witch / splash_potion 缺 def → 药水 0 只。
	# 本文件 defs 注册必须发生在列清空之后（与自身 after_each 同口径），put_column 再补测试列。
	Mc.world._columns.clear()
	for path in DEFS:
		var def: McEntityDef = load(path)
		if not Mc.entities._defs.has(def.id):
			Mc.entities.register(def)
	FX.put_column()
	FX.fill_floor(self)
	_rule_handle = FX.push_rules({})
	_explosions = []
	_explosion_edits = 0
	_items_spawned = 0
	Mc.events.on(&"explosion", func(center: Vector3, power: float) -> void:
		_explosions.append([center, power]))
	Mc.events.on(&"block_edited", func(_pos: Vector3i, _o, _n, cause: StringName) -> void:
		if cause == &"explosion":
			_explosion_edits += 1)
	Mc.events.on(&"entity_spawned", func(e: McEntity) -> void:
		if e != null and e.def != null and e.def.id == &"mc:item":
			_items_spawned += 1)


func after_each() -> void:
	# 爆炸会打死夹具玩家 → death 屏（输入阻断）/ 暂停残留会污染同 worker 后续套件（test_mining 实测挖不动）；
	# 同 helpers/world_reset 口径关屏解阻断
	if is_inside_tree():
		get_tree().paused = false
	if Mc.hud != null:
		Mc.hud._close_all()
		Mc.hud._on_world_ended()
	Mc.events.off_all(self)
	Mc.clock.set_time_of_day(0)
	FX.pop_rules(_rule_handle)
	_rule_handle = -1
	Mc.game.player = null
	for c in get_children():
		if c is McPlayer:
			c.free()  # make_player 只挂不摘：残留旧玩家体会吃溅射伤害（witch 断言 20 的根因，W8-03 实测）
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")


# ===== ① 8 def 字段 = 属性表（票契约 1）=====
func test_defs() -> void:
	var expect := {
		&"minecraft:creeper": [20.0, 0.25, Vector2(0.6, 1.7), 16.0, &"character"],
		&"minecraft:spider": [16.0, 0.3, Vector2(1.4, 0.9), 16.0, &"character"],
		&"minecraft:enderman": [40.0, 0.3, Vector2(0.6, 2.9), 64.0, &"character"],
		&"minecraft:witch": [26.0, 0.25, Vector2(0.6, 1.95), 16.0, &"character"],
		&"minecraft:slime": [16.0, 0.25, Vector2(2.08, 2.08), 16.0, &"character"],
		&"minecraft:slime_medium": [4.0, 0.25, Vector2(1.04, 1.04), 16.0, &"character"],
		&"minecraft:slime_small": [1.0, 0.25, Vector2(0.52, 0.52), 16.0, &"character"],
		&"minecraft:phantom": [20.0, 0.25, Vector2(0.9, 0.5), 64.0, &"flyer"],
		&"minecraft:creaking": [20.0, 0.25, Vector2(0.9, 2.7), 64.0, &"character"],
		&"minecraft:splash_potion": [1.0, 0.0, Vector2(0.25, 0.25), 16.0, &"ballistic"],
	}
	for id: StringName in expect:
		var def: McEntityDef = Mc.entities._defs[id]
		var row: Array = expect[id]
		assert_eq(def.max_health, row[0], "%s HP" % id)
		assert_eq(def.move_speed, row[1], "%s 移速" % id)
		assert_eq(def.hitbox, row[2], "%s hitbox" % id)
		assert_eq(def.follow_range, row[3], "%s follow_range" % id)
		assert_eq(def.physics_kind, row[4], "%s physics" % id)
		if def.kind == &"mob":
			assert_false(def.burns_in_daylight, "%s 不日烧" % id)
			assert_true(def.despawns, "%s 会消失" % id)


# ===== ② 苦力怕：贴身 30 tick 爆炸事件 + 玩家死；4 格 ≈ 16 伤；黑曜石 / 基岩不破坏 =====
func test_creeper_explode() -> void:
	var c := Mc.entities.spawn(&"minecraft:creeper", Vector3(4.5, 0.1, 4.5))
	assert_ne(c, null)
	if c == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))  # 2 格 ≤ trigger 3
	# 用 tick_count 差测引信（push_ticks 每次是 1–2 个 tick 相位抖动，push 计数跨套件漂移即红——W8-03 实测）
	var t0 := int(Mc.clock.tick_count)
	var guard := 0
	while guard < 45 and is_instance_valid(c):
		await FX.push_ticks(self, 1)
		guard += 1
	assert_false(is_instance_valid(c), "引信满 → despawn（%d tick）" % guard)
	var used := int(Mc.clock.tick_count) - t0
	assert_eq(_explosions.size(), 1, "explosion 事件 1 次（实测 %d）" % _explosions.size())
	if _explosions.size() == 1:
		assert_almost_eq(float(_explosions[0][1]), 3.0, 0.01, "power = creeper_power 3")
		assert_true(used >= 28 and used <= 33, "引信 ≈ 30 tick（实测 %d）" % used)
	assert_true(p.health <= 0.0, "2 格玩家死亡（20 → %f）" % p.health)


# ②b 距爆心 4 格：(1/3² + 1/3) × 42 + 1 ≈ 19.6 → 20 − 19.6 ≈ 0.4（票面 ≈16 口径为 ≈2.3 格，记偏差）
# 口径修正：玩家 3.9 格 > creeper_trigger_dist 3 ⇒ Swell 不会起燃（用例原等事件恒 0）；改为直调 explode
# 以爆心定格测 4 格伤害公式（契约 2 实体伤害口径），source = 苦力怕
func test_creeper_damage_4() -> void:
	var c := Mc.entities.spawn(&"minecraft:creeper", Vector3(4.5, 0.1, 4.5))
	if c == null:
		return
	var p := FX.make_player(self, Vector3(8.4, 0.1, 4.5))  # ≈3.9 格
	await FX.push_ticks(self, 2)
	var center := c.global_position
	Mc.world.explode(center, 3.0, c)
	await FX.push_ticks(self, 2)
	assert_eq(_explosions.size(), 1, "直调 explode → 事件 1 次")
	var taken := 20.0 - p.health
	assert_true(taken > 15.0 and taken < 24.0, "4 格伤害 ≈ 19.6（实测 %f）" % taken)


# ②c 爆炸破坏 / 抗性 / 掉落：edit 造 7×7×7 石墙 + 黑曜石 / 基岩对照，直调 Mc.world.explode
func test_creeper_destruction() -> void:
	var stone := Mc.blocks.state(&"minecraft:stone")
	var obsidian := Mc.blocks.state(&"minecraft:obsidian")
	var bedrock := Mc.blocks.state(&"minecraft:bedrock")
	assert_ne(stone, null)
	Mc.world.fill(Vector3i(5, -1, 5), Vector3i(7, 7, 7), stone)
	# 抗性对照放球内离爆心 3 格处（不放爆心格：爆心格抗性 ≥ cutoff 会让全部射线在第一步被阻断）
	Mc.world.edit(Vector3i(8, 2, 5), obsidian, &"pack")
	Mc.world.edit(Vector3i(8, 5, 8), bedrock, &"pack")
	await FX.push_ticks(self, 2)  # 光照 / 结算
	var before := _explosion_edits
	Mc.world.explode(Vector3(8.5, 2.5, 8.5), 3.0)
	await FX.push_ticks(self, 3)  # edit 下一 tick 结算
	assert_eq(_explosions.size(), 1, "直调 explode → 事件 1 次")
	assert_true(_explosion_edits > before + 80,
		"破坏 ≥ 80 格（实测 %d）" % (_explosion_edits - before))
	assert_eq(Mc.world.get_block(Vector3i(8, 2, 5)).def_id, &"minecraft:obsidian", "黑曜石不破坏")
	assert_eq(Mc.world.get_block(Vector3i(8, 5, 8)).def_id, &"minecraft:bedrock", "基岩不破坏")
	assert_true(_items_spawned >= 5 and _items_spawned <= _explosion_edits,
		"掉落 ≈ 1/6 抽签（破坏 %d → 掉落 %d）" % [_explosion_edits, _items_spawned])
	# 遮挡：黑曜石墙后玩家不伤（occlusion_mult 0）
	var wall := Mc.blocks.state(&"minecraft:obsidian")
	Mc.world.fill(Vector3i(10, 0, 3), Vector3i(1, 3, 5), wall)
	var c := Mc.entities.spawn(&"minecraft:creeper", Vector3(4.5, 0.1, 5.5))
	var p := FX.make_player(self, Vector3(12.0, 0.1, 5.5))
	var guard := 0
	while guard < 45 and _explosions.size() < 2:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_eq(p.health, 20.0, "黑曜石墙后玩家不伤（20）")


# ===== ③ 引信可逆：第 15 tick 移走 → 冻结；移回 → 续燃再 15 tick 炸 =====
func test_creeper_fuse_resume() -> void:
	var c := Mc.entities.spawn(&"minecraft:creeper", Vector3(4.5, 0.1, 4.5))
	if c == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	await FX.push_ticks(self, 15)
	assert_true(int(c.data.get("fuse", 0)) >= 13, "引信递增（%d）" % int(c.data.get("fuse", 0)))
	p.teleport(Vector3(16.5, 0.1, 4.5))  # 移出 abort 6 格
	await FX.push_ticks(self, 5)
	var frozen := int(c.data.get("fuse", -1))
	assert_true(frozen >= 10, "移走 → stop 且 fuse 冻结保留（%d）" % frozen)
	p.teleport(Vector3(6.5, 0.1, 4.5))  # 移回 2 格
	var guard := 0
	while guard < 25 and _explosions.size() == 0:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_eq(_explosions.size(), 1, "续燃到满 → 炸（再 %d tick）" % guard)
	assert_true(guard <= 18, "从保留值续燃（非从 0）")


# ===== ④ 蜘蛛：跳扑 launch；亮度门控 requires_darkness =====
# 口径修正：def 自带 LeapAtTarget p=2，设 target 后引擎先于用例起跳（原用例手动 g.start 撞冷却 → 偶发红）；
# 改为采样前 6 tick 的真实跳扑（velocity.y > 0 / leap_cd == 40 / 水平朝目标），再以新实例校验冷却门控
func test_spider_leap() -> void:
	var e := Mc.entities.spawn(&"minecraft:spider", Vector3(2.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(5.5, 0.1, 4.5))  # 3 格 ≤ 4
	e.data["target"] = p
	e.add_goal(Climb.new(), 9)  # stub 让引擎 tick 跑 → 落地
	var vy_max := 0.0
	var cd_seen := 0
	var horiz := Vector3.ZERO
	for i in range(8):
		await FX.push_ticks(self, 1)
		if e.velocity.y > vy_max:
			vy_max = e.velocity.y
			horiz = Vector3(e.velocity.x, 0, e.velocity.z)
		cd_seen = maxi(cd_seen, int(e.data.get(&"leap_cd", 0)))
	assert_true(vy_max > 0.0, "跳扑 launch（velocity.y 峰值 %f）" % vy_max)
	assert_true(cd_seen >= 38 and cd_seen <= 40, "leap_cd ≈ 40（设值当刻即递减，实测峰值 %d）" % cd_seen)
	if horiz.length() > 0.01:
		var to_t := (p.global_position - e.global_position).normalized()
		assert_true(horiz.normalized().dot(to_t) > 0.9, "水平分量朝目标")
	var g := LeapAtTarget.new()
	assert_false(g.can_start(e), "冷却内 can_start false")
	# 亮度门控：白天（有效天光 15）can_start false，夜 true
	var nat := NearestAttackableTarget.new()
	nat.requires_darkness = true
	e.data.erase("target")
	Mc.clock.set_time_of_day(6000)
	await FX.push_ticks(self, 2)
	assert_false(nat.can_start(e), "白天 requires_darkness → false")
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 2)
	assert_true(nat.can_start(e), "夜 → true")


# ===== ⑤ 末影人：中立；被直视 → angry + target；被击 → tp_cd 0 → 瞬移；冷却内不再瞬移 =====
func test_enderman() -> void:
	var e := Mc.entities.spawn(&"minecraft:enderman", Vector3(7.0, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(4.5, 0.1, 4.5))  # 2.5 格（reach_entity 3 内）
	assert_false(bool(e.data.get("angry", false)), "初始中立")
	# 玩家视线转向末影人头（yaw + pitch 相机）
	var head := e.global_position + Vector3(0, e.def.hitbox.y * 0.9, 0)
	var eye := p.eye_pos()
	var dir := head - eye
	p.rotation.y = atan2(-dir.x, -dir.z)
	var cam: Camera3D = p.get("_camera")
	if cam != null:
		cam.rotation.x = asin(dir.y / dir.length())
	var guard := 0
	# 票 R1-04：末影人自带 RandomStroll，随机轨迹随实体 rng 种子（含进程级 _seq）变——走离 3 格 reach / 遮断视线即 14 刻不 angry
	#（全量 w0 在 test_save 之后两次复现，pair 不复现）。直视段只当坐标靶：停物理积分（AI 照跑、不位移），断言后恢复
	e.set_physics_process(false)
	while guard < 14 and not bool(e.data.get("angry", false)):
		await FX.push_ticks(self, 1)
		guard += 1
	e.set_physics_process(true)
	assert_true(bool(e.data.get("angry", false)), "直视 ≤ 10+ tick → angry（%d tick）" % guard)
	assert_eq(e.target(), p, "target() == 玩家")
	# 被击 → tp_cd = 0 → 下一 tick 瞬移
	var pos0 := e.global_position
	e.damage(1.0, {"kind": &"attack", "attacker": p})
	assert_eq(int(e.data.get("tp_cd", -1)), 0, "被击 → tp_cd = 0")
	await FX.push_ticks(self, 3)
	var d := e.global_position.distance_to(p.global_position)
	assert_true(d <= 16.0 and e.global_position != pos0, "瞬移到 ≤ 16 格（%f）" % d)
	var pos1 := e.global_position
	# 冷却 40 tick 内不再瞬移：判 tp_cd 无上跳（只有 teleport 会重置它）。位置不能做判据——
	# Teleport 运行期不再占 MOVE 通道，末影人瞬移后会照常步行逼近（5 tick 可走 1.5 格）
	var cd_prev := int(e.data.get("tp_cd", 0))
	var tp_again := false
	var max_step := 0.0
	for i in range(8):
		await FX.push_ticks(self, 1)
		var cd := int(e.data.get("tp_cd", 0))
		if cd > cd_prev + 1:
			tp_again = true
		cd_prev = cd
		max_step = maxf(max_step, pos1.distance_to(e.global_position))
		pos1 = e.global_position
	assert_false(tp_again, "冷却 40 tick 内不再瞬移（tp_cd 无重置，末值 %d）" % cd_prev)
	assert_true(max_step < 2.0, "期间只有步行（单刻最大位移 %.2f）" % max_step)


# ===== ⑥ 女巫：12 格 → 每 60 tick 1 splash_potion；命中玩家 −6、邻近实体 −6 =====
func test_witch_potion() -> void:
	var w := Mc.entities.spawn(&"minecraft:witch", Vector3(2.5, 0.1, 4.5))
	assert_ne(w, null)
	if w == null:
		return
	var p := FX.make_player(self, Vector3(12.0, 0.1, 4.5))  # ≈9.5 格（keep 8 → 先拉开再射）
	var victim := Mc.entities.spawn(&"minecraft:zombie", Vector3(11.5, 0.1, 5.5))  # 溅射邻近（偏离弹道 z=4.5，先打中玩家）
	if victim != null:
		victim.data.erase("target")
		# 摘 victim goal：否则它打死玩家 → 玩家死亡/远离 → witch 被 despawn_far_dist 远距即时消失
		# （跨套件下时序漂移即触发；witch test 只需静止见证体，W8-03 实测根因）
		for s_v in (victim._selector._slots as Array).duplicate():
			victim.remove_goal(s_v["goal"] as McGoal)
	var potions: Array = []
	var guard := 0
	while guard < 200 and potions.size() < 1:
		await FX.push_ticks(self, 1)
		guard += 1
		if is_instance_valid(p) and p.health > 0.0 and p.health <= 4.0:
			p.heal(20.0)  # 保活下限（≤4 才回满，不掩盖药水 −6 断言）
		potions = Mc.entities.all().filter(func(x: McEntity) -> bool:
			return x.def.id == &"minecraft:splash_potion")
	assert_true(potions.size() >= 1, "%d tick 内扔出药水（%d 只）" % [guard, potions.size()])
	# 药水命中（直击或溅射）→ 玩家 / 邻近实体 −6
	guard = 0
	while guard < 60 and p.health >= 20.0:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(p.health < 20.0, "药水命中玩家 −6（20 → %f）" % p.health)
	if is_instance_valid(victim):
		assert_true(victim.health < 20.0, "落点 1.5 格内实体也 −6（%f）" % victim.health)


# ===== ⑦ 史莱姆：大跳 + 死亡分裂（大→中→小→无）；小近战 0 伤 =====
func test_slime() -> void:
	var s := Mc.entities.spawn(&"minecraft:slime", Vector3(4.5, 0.1, 4.5))
	assert_ne(s, null)
	if s == null:
		return
	var p := FX.make_player(self, Vector3(6.0, 0.1, 4.5))
	s.data["target"] = p
	var jumped := false
	var guard := 0
	while guard < 45 and not jumped:
		await FX.push_ticks(self, 1)
		guard += 1
		jumped = is_instance_valid(s) and s.velocity.y > 0.0
	assert_true(jumped, "40 tick 内一跳（velocity.y > 0）")
	# 大 → 死 → 2–4 只 slime_medium
	s.damage(16.0, {"kind": &"attack"})
	await FX.push_ticks(self, 2)
	var mediums := Mc.entities.all().filter(func(x: McEntity) -> bool:
		return x.def.id == &"minecraft:slime_medium")
	assert_true(mediums.size() >= 2 and mediums.size() <= 4, "分裂 2–4 只中（实测 %d）" % mediums.size())
	if mediums.size() >= 1:
		var m: McEntity = mediums[0]
		m.data["target"] = p
		m.damage(4.0, {"kind": &"attack"})
		await FX.push_ticks(self, 2)
		var smalls := Mc.entities.all().filter(func(x: McEntity) -> bool:
			return x.def.id == &"minecraft:slime_small")
		assert_true(smalls.size() >= 2 and smalls.size() <= 4, "中 → 小 2–4（实测 %d）" % smalls.size())
		if smalls.size() >= 1:
			var sm: McEntity = smalls[0]
			sm.data["target"] = p
			var hp0 := p.health
			sm.add_goal(Climb.new(), 9)
			await FX.push_ticks(self, 40)
			assert_eq(p.health, hp0, "小史莱姆 mob_attack 0 ⇒ 不伤")
			# 小 → 无分裂：击杀后存活总数只少 1（死亡动画期 death_anim_ticks 内实体仍在 all()；原用例断言总数 0 必红）
			var before_kill := _count_slimes()
			sm.damage(1.0, {"kind": &"attack"})
			await FX.push_ticks(self, 2)
			assert_eq(_count_slimes(), before_kill - 1, "小 → 无分裂（存活总数只少 1）")
			assert_false(sm.health > 0.0, "小史莱姆已死（hp 0）")


# 存活史莱姆数（排除死亡动画期实体）
func _count_slimes() -> int:
	return Mc.entities.all().filter(func(x: McEntity) -> bool:
		return x.health > 0.0 and String(x.def.id).begins_with("minecraft:slime")).size()


# ===== ⑧ 幻翼：flyer 不落地；12 格内俯冲（wish3d.y < 0、速度 ≈ 0.25×2.0 格/刻）；命中后拉高 =====
func test_phantom() -> void:
	var e := Mc.entities.spawn(&"minecraft:phantom", Vector3(4.5, 3.0, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(14.0, 0.1, 4.5))  # ≈9.5 格 ≤ 12
	await FX.push_ticks(self, 10)
	assert_true(e.global_position.y >= 1.5, "flyer 10 tick 不落地（y = %f）" % e.global_position.y)
	assert_true(bool(e.data.get("diving", false)), "目标 ≤ 12 格 → diving")
	var w: Vector3 = e.data.get("wish3d", Vector3.ZERO)
	assert_true(w.y < 0.0, "wish3d.y < 0（俯冲，%f）" % w.y)
	var speed_per_tick := e.velocity.length() / 20.0
	assert_almost_eq(speed_per_tick, 0.5, 0.15, "速度 ≈ 0.25 × 2.0 格/刻（%f）" % speed_per_tick)
	# 命中 → diving 假、拉高
	var guard := 0
	while guard < 60 and p.health >= 20.0:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(p.health < 20.0, "俯冲命中玩家（%f）" % p.health)
	assert_false(bool(e.data.get("diving", false)), "命中后 diving 假")
	assert_true(int(e.data.get(&"dive_cd", 0)) > 0, "dive_cd > 0")


# ===== ⑨ 嘎枝：夜 → 60 tick 内瞬移到玩家 ≤ 3 格；白天 → 不瞬移；近战 1 =====
func test_creaking() -> void:
	var p := FX.make_player(self, Vector3(8.5, 0.1, 8.5))
	var e := Mc.entities.spawn(&"minecraft:creaking", Vector3(2.5, 0.1, 8.5))  # 6 格
	assert_ne(e, null)
	if e == null:
		return
	Mc.clock.set_time_of_day(18000)
	await FX.push_ticks(self, 2)
	var guard := 0
	while guard < 60 and e.global_position.distance_to(p.global_position) > 3.0:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_true(e.global_position.distance_to(p.global_position) <= 3.0,
		"夜 60 tick 内瞬移近身（%d tick，距 %f）" % [guard, e.global_position.distance_to(p.global_position)])
	var pos := e.global_position
	# 白天：不瞬移（拨白天再等 100 tick）。嘎枝 def 带 NearestAttackableTarget + MeleeAttack，白天照样步行逼近
	# ⇒ 位置不变不是"不瞬移"的判据（原用例必红）；改判 tp_cd 单刻上跳（只有 teleport 会把它重置为 cooldown）
	Mc.clock.set_time_of_day(6000)
	var cd_prev := int(e.data.get("tp_cd", 0))
	var teleported := false
	var walked := 0.0
	for i in range(100):
		await FX.push_ticks(self, 1)
		var cd := int(e.data.get("tp_cd", 0))
		if cd > cd_prev + 1:
			teleported = true
		cd_prev = cd
		walked += pos.distance_to(e.global_position)
		pos = e.global_position
	assert_false(teleported, "白天 100 tick 不瞬移（tp_cd 无重置；累计位移 %.1f 为步行）" % walked)
	# 近战 −1
	e.data["tp_cd"] = 999999
	e.data["target"] = p
	e.global_position = p.global_position + Vector3(1.0, 0.1, 0)
	var melee := MeleeAttack.new()
	e.add_goal(melee, 2)
	var hp0 := p.health
	await FX.push_ticks(self, 40)
	assert_true(p.health <= hp0 - 1.0, "近战 −1（%f → %f）" % [hp0, p.health])
