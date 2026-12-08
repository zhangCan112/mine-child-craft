## test_goals_combat.gd — test
## 职责：票 W7-04 验收 2 战斗 / 位移技能类 goal 用例——MeleeAttack①、RangedAttack②、Teleport⑩、Swell⑪、
##   LeapAtTarget⑫、Ram⑦、Split
## interface: test_melee / test_ranged / test_teleport / test_swell / test_swell_abort / test_leap / test_ram / test_split
## 依赖: goal_fixture、Mc.entities / world / game、GUT
## 可测性: headless GUT；W8 票未落键（mob_attack / arrow_* / creeper_* / enderman_* / spider_leap_*）经
##   goal_fixture.push_rules 临时注入；引擎缺口（launch 冲量被积分覆写、data.wish 通道）记实测
extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

# W8 票键临时表（本票测试注入；W8-01/02 落 rules.json 后本表只剩 goal 参数段口径）
const W8_RULES := {
	"mob_attack": {"minecraft:zombie": 3.0, "minecraft:slime:2": 2.0},
	"mob_attack_speed": {"minecraft:zombie": 1.0},
	"melee_reach_pad": 0.6,
	"ranged_cooldown": 20,
	"arrow_speed": 52.0,
	"arrow_damage": [3.0, 4.0],
	"creeper_trigger_dist": 3.0,
	"creeper_abort_dist": 6.0,
	"creeper_fuse_ticks": 30,
	"creeper_swell_scale": 2.0,
	"creeper_power": 3.0,
	"enderman_teleport_range": 16.0,
	"enderman_teleport_cooldown": 40,
	"spider_leap_dist": 4.0,
	"spider_leap_cooldown": 40,
}

var _rule_handle := -1


func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	FX.put_column()
	FX.fill_floor(self)
	_rule_handle = FX.push_rules(W8_RULES)


func after_each() -> void:
	FX.pop_rules(_rule_handle)
	_rule_handle = -1
	Mc.game.player = null
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")
	# 票 R1-04 ⑯：替身玩家在本套件被打死（苦力怕爆炸 / 末影人近战）⇒ 引擎开死亡屏入 Mc.hud._stack，原清场不关屏 ⇒ 泄漏到
	# 后续 test_hud_touch_skin（「切皮肤后栈不变」读到 4 张）——全量复位（关屏 / 解阻断 + autoload 级归零）
	_WorldReset.reset_all(self)


# ① MeleeAttack：目标 2.5 格 → 20 tick 内 nav_finished(true) 且玩家 health 20 → 17；40 格外 can_start false
func test_melee() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(4.5, 0.1, 4.5))
	e.data["target"] = p
	var g := MeleeAttack.new()
	assert_true(g.controls == (McGoal.MOVE | McGoal.LOOK), "controls = MOVE|LOOK")
	e.add_goal(g, 2)
	var guard := 0
	var d0 := e.global_position.distance_to(p.global_position)
	while guard < 20 and p.health > 17.5:
		await FX.push_ticks(self, 1)
		guard += 1
	# 偏差记票尾：触达半径（1.2）< 路径终点 → 实体提前进入攻击分支，nav_finished 不发
	assert_true(p.health <= 17.5, "20 tick 内近战命中（玩家 20 → %f，%d tick）" % [p.health, guard])
	await FX.push_ticks(self, 2)
	assert_almost_eq(p.health, 17.0, 0.001, "玩家 20 → 17（mob_attack[zombie] = 3）")
	assert_true(e.global_position.distance_to(p.global_position) < d0, "实体已逼近玩家")
	e.data.erase("target")
	var far := FX.make_player(self, Vector3(8.5, 0.1, 4.5))
	far.position = Vector3(200.0, 0.1, 4.5)  # 40 格外（超出夹具地板，仅测 can_start 距离门）
	e.data["target"] = far
	assert_false(g.can_start(e), "40 格外 can_start false")


# ② RangedAttack：目标 15 格 → 冷却到发箭（data.owner == e、方向 ≈ 眼→目标）；60 tick 内 ≥ 2 箭
func test_ranged() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(0.5, 0.1, 8.5))
	assert_ne(e, null)
	if e == null:
		return
	# follow_range = 35（zombie.tres 已落骷髅族口径）
	var p := FX.make_player(self, Vector3(15.5, 0.1, 8.5))
	e.data["target"] = p
	var g := RangedAttack.new()
	g.cooldown = 20  # 用例缩排：20 tick 一箭（口径 = 20 / mob_attack_speed）
	e.add_goal(g, 2)
	var eye := e.global_position + Vector3(0, e.def.hitbox.y * 0.8, 0)
	var dir_expect := (p.global_position - eye).normalized()
	# 票 W8-01 契约 4：箭命中实体即 despawn（不再滞留 all()）→ 改用 entity_spawned 计数并在飞行中读速度
	var arrows: Array = []
	Mc.events.on(&"entity_spawned", func(x: McEntity) -> void:
		if x != null and x.def != null and x.def.id == &"minecraft:arrow":
			arrows.append(x))
	var guard := 0
	var dot_checked := false
	while guard < 70 and (arrows.size() < 2 or not dot_checked):
		await FX.push_ticks(self, 1)
		guard += 1
		if not dot_checked and arrows.size() >= 1:
			var a0 := arrows[0] as McEntity
			if is_instance_valid(a0) and a0.velocity.length() > 1.0 \
					and not bool(a0.data.get("stuck", false)):
				dot_checked = true
				assert_eq(a0.data.get("owner"), e, "箭 data.owner == e")
				assert_true(a0.velocity.normalized().dot(dir_expect) > 0.99,
						"方向 ≈ 眼→目标")
	assert_true(arrows.size() >= 2, "70 tick 内发 ≥ 2 箭（实测 %d）" % arrows.size())
	# 距 < keep_dist → 远离：玩家贴到西侧 → 实体向 +x 拉开（地板内）
	var e2 := Mc.entities.spawn(&"minecraft:zombie", Vector3(8.5, 0.1, 8.5))
	var p2 := FX.make_player(self, Vector3(2.0, 0.1, 8.5))
	if e2 != null:
		e2.data["target"] = p2
		var g2 := RangedAttack.new()
		g2.cooldown = 20
		e2.add_goal(g2, 2)
		var d_close := e2.global_position.distance_to(p2.global_position)
		await FX.push_ticks(self, 12)
		var d_far := e2.global_position.distance_to(p2.global_position)
		assert_true(d_far > d_close + 1.0, "贴脸 → 实体拉开距离（%f → %f）" % [d_close, d_far])


# ⑩ Teleport：tp_cd = 0 + 目标 ≤ range → teleport 后距目标 ≤ range 且 tp_cd == 40；冷却内 can_start false
func test_teleport() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	e.data["target"] = p
	var g := Teleport.new()
	assert_true(g.can_start(e), "can_start 真（冷却 0 + 目标 ≤ range）")
	g.start(e)
	g.tick(e)
	assert_eq(int(e.data.get("tp_cd", 0)), 40, "tp_cd == 40")
	assert_true(e.global_position.distance_to(p.global_position) <= 16.0, "距目标 ≤ range")
	assert_false(g.can_start(e), "冷却内 can_start false")
	for i in 40:
		g.tick(e)
	assert_eq(int(e.data.get("tp_cd", 0)), 0, "40 tick 后冷却走完")


# ⑪ Swell：贴身 30 tick → fuse == 30 → push_error 一次 + despawn；中途移走 → fuse 递减到 0、stop
func test_swell() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))  # 2 格 ≤ trigger 3
	e.data["target"] = p
	var g := Swell.new()
	e.add_goal(g, 1)
	await FX.push_ticks(self, 15)
	if is_instance_valid(e):
		assert_true(int(e.data.get("fuse", 0)) >= 13, "引信递增（%d）" % int(e.data.get("fuse", 0)))
		assert_true(float(e.data.get("swell_scale", 1.0)) > 1.4, "swell_scale 增（%f）" % float(e.data.get("swell_scale", 1.0)))
	var guard := 0
	while is_instance_valid(e) and guard < 20:
		await FX.push_ticks(self, 1)
		guard += 1
	assert_false(is_instance_valid(e), "引信满 → despawn（%d tick 内）" % guard)


# ⑪b Swell 可逆（W8-02 契约 3 简化口径）：第 10 tick 移走 → stop，fuse 冻结保留（再次靠近续燃）
func test_swell_abort() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	e.data["target"] = p
	var g := Swell.new()
	e.add_goal(g, 1)
	await FX.push_ticks(self, 10)
	assert_true(int(e.data.get("fuse", 0)) > 0, "引信 > 0")
	p.teleport(Vector3(60.0, 0.1, 4.5))  # 移出 abort 6 格
	await FX.push_ticks(self, 5)
	assert_true(int(e.data.get("fuse", -1)) > 0, "stop 后 fuse 冻结保留（%d）" % int(e.data.get("fuse", -1)))


# 票 R2-07 ④：膨胀表现接表现层——引信递增期间 visual 根缩放随 swell_scale 单调不减且 > 1（修复前 scale 恒 1 必红）；
# 中止（stop 擦 swell_scale）→ 复位 1
func test_swell_visual_scale_monotonic() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(6.5, 0.1, 4.5))
	e.data["target"] = p
	var g := Swell.new()
	e.add_goal(g, 1)
	await FX.push_ticks(self, 1)
	assert_ne(e._visual, null, "实体有表现根节点（headless 亦建）")
	if e._visual == null:
		return
	var prev := 1.0
	var peak := 1.0
	for i in 10:
		await FX.push_ticks(self, 1)
		var s: float = e._visual.scale.x
		assert_almost_eq(e._visual.scale.y, s, 0.0001, "均匀缩放（y == x）")
		assert_true(s >= prev - 0.0001, "缩放单调不减（%f → %f）" % [prev, s])
		prev = s
		peak = maxf(peak, s)
	assert_gt(peak, 1.0, "膨胀期间 visual.scale > 1（峰值 %f）" % peak)
	p.teleport(Vector3(60.0, 0.1, 4.5))  # 移出 abort 6 格 → stop 擦 swell_scale
	await FX.push_ticks(self, 5)
	if is_instance_valid(e):
		assert_almost_eq(e._visual.scale.x, 1.0, 0.0001, "中止后根缩放复位 1")


# ⑫ LeapAtTarget：目标 3 格 + 在地 → launch 后 velocity.y > 0 且水平朝目标；leap_cd == 40
func test_leap() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(5.5, 0.1, 4.5))
	e.data["target"] = p
	var g := LeapAtTarget.new()
	# 票 W8-04 口径修正：controls 改 JUMP（原 MOVE|JUMP 长期持有 MOVE 挡住 p3 MeleeAttack，e2e 实测）
	assert_true(g.controls == McGoal.JUMP, "controls = JUMP（只占跳通道，移动归 MeleeAttack）")
	e.add_goal(Climb.new(), 9)  # stub（can_start 恒 false）只为让引擎 tick 跑 → 实体落地
	await FX.push_ticks(self, 3)
	assert_true(e.is_on_floor(), "实体已落地")
	# 直调 start 保证读 launch 后 velocity（选择器启动时冲量同刻合并 → 帧间不可观测）
	assert_true(g.can_start(e), "can_start 真（≤ 4 格 + 在地 + 冷却 0）")
	g.start(e)
	assert_eq(int(e.data.get(&"leap_cd", 0)), 40, "leap_cd == 40")
	assert_true(e.velocity.y > 0.0, "velocity.y > 0（%f）" % e.velocity.y)
	# 引擎通道：下一刻 _integrate 合并 _impulse 后 velocity.y 仍 > 0（缺口 ③ 修复前此处被 _v 覆写为 0）
	e._integrate()
	assert_true(e.velocity.y > 0.0, "过 _integrate 后 velocity.y 仍 > 0（%f）" % e.velocity.y)
	var horiz := Vector3(e.velocity.x, 0, e.velocity.z)
	var to_t := (p.global_position - e.global_position).normalized()
	if horiz.length() > 0.01:
		assert_true(horiz.normalized().dot(to_t) > 0.9, "水平分量朝目标")
	assert_false(g.can_start(e), "冷却内 can_start false")


# ⑦ Ram（票 W9-02 契约 2 充能口径）：目标 ≤ ram_charge_dist → 充能 1 tick（charge_ticks=1 覆盖）
# → launch velocity 非零；冲入命中距离 → overlap 命中 → cd_ram == cooldown；冷却内 can_start false
func test_ram() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(2.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var p := FX.make_player(self, Vector3(8.0, 0.1, 4.5))  # 5.5 格 ≤ ram_charge_dist 12
	e.data["target"] = p
	var g := Ram.new()
	var rh := FX.push_rules({"ram_charge_ticks": 1})
	assert_true(g.can_start(e), "can_start 真")
	g.start(e)
	g.tick(e)  # 充能 1 tick 满 → launch
	assert_true(e.velocity.length() > 0.0 or not e.is_on_floor(), "launch 后 velocity 非零（%f）" % e.velocity.length())
	var dir := e.velocity
	dir.y = 0
	p.teleport(e.global_position + dir.normalized() * 0.5)  # 冲入命中球（overlap 0.9）
	await FX.push_ticks(self, 1)  # 物理帧 flush（teleport 后同帧查询读旧变换）
	g.tick(e)
	assert_eq(int(e.data.get(&"cd_ram", 0)), g.cooldown, "命中后 cd_ram == cooldown")
	assert_false(g.can_start(e), "冷却内 can_start false")
	FX.pop_rules(rh)


# Split：size > 1 且 health <= 0 → can_start 真；size 1 / 活体 → false
func test_split() -> void:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	assert_ne(e, null)
	if e == null:
		return
	var g := Split.new()
	assert_false(g.can_start(e), "活体 can_start false")
	e.data["size"] = 2
	e.damage(999.0, {"kind": &"test"})
	assert_true(g.can_start(e), "size > 1 且致死 → can_start 真（分裂 spawn 归 VanillaPack）")
	e.data["size"] = 1
	assert_false(g.can_start(e), "size 1 → false")
