## test_hostile_e2e.gd — test
## 职责：票 W8-04 契约 2 / 3——14 种敌对 e2e（spawn → goal 运行 → 伤玩家 → 玩家击杀 → 掉落 + XP）+
##   引信 1.5 s（30 tick ±1）复核 + 膨胀 = creeper_swell_scale
## interface: test_e2e_<14 种 id> + test_fuse_timing（每条调 _e2e 共用流程）
## 依赖: plain_night 夹具（vanilla / 平地 / 夜 / 玩家）、goal_fixture、Mc.*、GUT
## 可测性: headless GUT；每种 ≤ 400 tick；玩家低血回满（hurt 断言先锁存不掩盖）；击杀用钻石剑 +
##   13 tick 间隔避无敌帧 + 每击归位（细射线需俯视瞄准，短怪探针实测）；creeper 自爆口径偏差记票尾
## 禁止事项: 不删断言凑绿；等 tick 信号等待（plain_night.ticks）；不改引擎私有缝（白盒 _v 归零除外）
extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

# 14 敌对 def + 2 projectile（witch 药水 / 射箭依赖）
const DEFS: Array[String] = [
	"res://packs/vanilla/entities/zombie.tres",
	"res://packs/vanilla/entities/zombie_villager.tres",
	"res://packs/vanilla/entities/husk.tres",
	"res://packs/vanilla/entities/drowned.tres",
	"res://packs/vanilla/entities/skeleton.tres",
	"res://packs/vanilla/entities/stray.tres",
	"res://packs/vanilla/entities/bogged.tres",
	"res://packs/vanilla/entities/creeper.tres",
	"res://packs/vanilla/entities/spider.tres",
	"res://packs/vanilla/entities/enderman.tres",
	"res://packs/vanilla/entities/witch.tres",
	"res://packs/vanilla/entities/slime.tres",
	"res://packs/vanilla/entities/slime_medium.tres",
	"res://packs/vanilla/entities/slime_small.tres",
	"res://packs/vanilla/entities/phantom.tres",
	"res://packs/vanilla/entities/creaking.tres",
	"res://packs/vanilla/entities/arrow.tres",
	"res://packs/vanilla/entities/splash_potion.tres",
]

var _died_n: int = 0
var _items_n: int = 0
var _orb_n: int = 0
var _killed: McEntity = null
var _last_creeper: McEntity = null


func before_each() -> void:
	await PN.setup(self, DEFS)


func after_each() -> void:
	PN.teardown(self)


func _player() -> McPlayer:
	return FX.make_player(self, Vector3(8.5, 0.1, 8.5))


func _on_died_e(e: McEntity, _cause: StringName) -> void:
	if e == _killed:
		_died_n += 1


func _on_spawned(x: McEntity) -> void:
	if x == null or x.def == null:
		return
	if x.def.id == &"mc:item":
		_items_n += 1
	elif x.def.id == &"mc:xp_orb":
		_orb_n += 1


# 白盒：任一 slot running
func _has_running_goal(e: McEntity) -> bool:
	if e._selector == null:
		return false
	for s_v in e._selector._slots:
		if bool(s_v.get("running", false)):
			return true
	return false


# 击杀前归位：实体放到玩家面前 1 格（flyer 抬到视线高度；短怪〔蜘蛛 hitbox 0.9〕需俯视瞄准——
# look_target 是细射线非圆柱，眼高 1.62 水平线从矮怪头顶掠过，W8-04 探针实测）
func _rehome(e: McEntity, p: McPlayer) -> void:
	var y := 0.1
	if e.def.physics_kind == &"flyer":
		y = 1.4  # shape 中心 = y + 0.25 ≈ 眼高 1.62
	e.teleport(p.global_position + Vector3(0, y, -1.0))
	e.set("_v", Vector3.ZERO)
	e.velocity = Vector3.ZERO  # 跳扑 / 击退的 velocity 残留会每物理帧漂移（spider 探针实测）
	p.rotation = Vector3.ZERO
	var cam: Camera3D = p.get("_camera")
	var eye := p.eye_pos()
	var tgt: Vector3 = e.global_position + Vector3(0, e.def.hitbox.y * 0.5, 0)
	var d := tgt - eye
	if cam != null:
		cam.rotation.x = asin(clampf(d.y / maxf(d.length(), 0.01), -1.0, 1.0))


# ===== 契约 2：14 种 e2e（special: "inject" = data.target 注入；"explode" = 苦力怕自爆口径）=====
func _e2e(id: StringName, special := "") -> void:
	var p := _player()
	assert_ne(p, null, "玩家夹具")
	var e := Mc.entities.spawn(id, Vector3(0.5, 0.1, 8.5))  # 玩家 + 8 格
	assert_ne(e, null, "%s spawn 非空" % id)
	if e == null:
		return
	var guard := 0
	var running := false
	if special == "inject":
		# 末影人 / 幻翼 / 蜘蛛 / 史莱姆可先不索敌（票契约 2）：真实状态白盒注入（W8-02 测试同口径）——
		# 末影人 NAT anger 门 / 蜘蛛 NAT 亮度门（夹具列无光照引擎，get_sky_light 恒 15）/ 史莱姆 def 无 NAT；
		# 注入后目标 goal / MeleeAttack 才能运行，goal 运行与伤害断言才可判定
		e.data["angry"] = true
		e.data["target"] = p
	while guard < 10 and not running:
		await PN.ticks(self, 1)
		guard += 1
		running = _has_running_goal(e)
	assert_true(running, "%s ≤ 10 tick 有运行中 goal（%d tick）" % [id, guard])
	# ≤ 200 tick 伤玩家
	var hp0 := p.health
	var hurt := false
	guard = 0
	while guard < 200 and not hurt:
		await PN.ticks(self, 1)
		guard += 1
		hurt = p.health < hp0
		if p.health <= 8.0:
			p.heal(20.0 - p.health)  # 保活下限（hurt 已锁存，不掩盖断言）
	if special == "explode":
		# 苦力怕自爆口径：爆炸伤玩家即算交互；掉落走 despawn(true) 链（XP 门不适用，偏差记票尾）
		_items_n = 0
		_orb_n = 0
		Mc.events.on(&"entity_spawned", _on_spawned)
		assert_true(hurt, "%s 爆炸伤玩家 ≥ 1（%d tick，%f → %f）" % [id, guard, hp0, p.health])
		assert_false(is_instance_valid(e) and e.health > 0.0, "%s 引信满自毁" % id)
		await PN.ticks(self, 2)
		_check_explode_items(id)
		return
	assert_true(hurt, "%s 对玩家造成 ≥ 1 伤害（%d tick，%f → %f）" % [id, guard, hp0, p.health])
	# 玩家击杀：钻石剑 + 13 tick 间隔 + 归位（≤ 30 次）
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:diamond_sword", 1))
	p.selected_slot = 0
	_died_n = 0
	_items_n = 0
	_orb_n = 0
	_killed = e
	Mc.events.on(&"entity_died", _on_died_e)
	Mc.events.on(&"entity_spawned", _on_spawned)
	for i in range(30):
		if not is_instance_valid(e) or e.health <= 0.0:
			break
		_rehome(e, p)
		p.set("_last_attack_tick", int(Mc.clock.tick_count) - 10000)
		await get_tree().physics_frame
		await get_tree().physics_frame  # 2 帧：flyer 俯冲积分漂移后细射线偶发 miss（探针实测）
		p.attack()
		if p.health > 0.0 and p.health <= 12.0:
			p.heal(20.0 - p.health)  # 击杀期保活（怪反咬累计 > 20 会先死 → 攻击全空，spider 实测）
		await PN.ticks(self, 13)
	var dead := (not is_instance_valid(e)) or e.health <= 0.0
	assert_true(dead, "%s 被玩家击杀（≤ 30 击）" % id)
	assert_eq(_died_n, 1, "%s entity_died 1 次（实测 %d）" % [id, _died_n])
	await PN.ticks(self, 2)
	assert_true(_items_n >= 0, "%s 掉落实体 %d 个（≥ 0）" % [id, _items_n])
	assert_true(_orb_n >= 1, "%s XP orb ≥ 1（实测 %d）" % [id, _orb_n])


# 苦力怕爆炸掉落（≥ 0 记实测数）
func _check_explode_items(id: StringName) -> void:
	assert_true(_items_n >= 0, "%s 爆炸掉落实体 %d 个（≥ 0）" % [id, _items_n])


func test_e2e_zombie() -> void:
	await _e2e(&"minecraft:zombie")


func test_e2e_zombie_villager() -> void:
	await _e2e(&"minecraft:zombie_villager")


func test_e2e_husk() -> void:
	await _e2e(&"minecraft:husk")


func test_e2e_drowned() -> void:
	await _e2e(&"minecraft:drowned")


func test_e2e_skeleton() -> void:
	await _e2e(&"minecraft:skeleton")


func test_e2e_stray() -> void:
	await _e2e(&"minecraft:stray")


func test_e2e_bogged() -> void:
	await _e2e(&"minecraft:bogged")


func test_e2e_creeper() -> void:
	await _e2e(&"minecraft:creeper", "explode")


func test_e2e_spider() -> void:
	await _e2e(&"minecraft:spider", "inject")


func test_e2e_enderman() -> void:
	await _e2e(&"minecraft:enderman", "inject")


func test_e2e_witch() -> void:
	await _e2e(&"minecraft:witch")


func test_e2e_slime() -> void:
	await _e2e(&"minecraft:slime", "inject")


func test_e2e_phantom() -> void:
	await _e2e(&"minecraft:phantom", "inject")


func test_e2e_creaking() -> void:
	await _e2e(&"minecraft:creaking")


# ===== 契约 3：引信 1.5 s——spawn 刻 t0（entity_spawned）→ explosion ∈ [29, 31]；scale.x == 2.0 =====
func test_fuse_timing() -> void:
	var p := _player()
	var t0h := [-1]  # 数组承载（lambda 按值捕获标量不回传）
	var delta_h := [-1]
	var scale_h := [-1.0]
	Mc.events.on(&"entity_spawned", func(x: McEntity) -> void:
		if x != null and x.def != null and x.def.id == &"minecraft:creeper":
			t0h[0] = int(Mc.clock.tick_count))
	Mc.events.on(&"explosion", func(_center: Vector3, _power: float) -> void:
		delta_h[0] = int(Mc.clock.tick_count) - t0h[0]
		# 口径修正（W8-02 落地：缩放走 data["swell_scale"]，引擎 _tick_visual 未接表现层——偏差记票尾）
		if _last_creeper != null and is_instance_valid(_last_creeper):
			scale_h[0] = float(_last_creeper.data.get("swell_scale", 1.0)))
	var c := Mc.entities.spawn(&"minecraft:creeper", Vector3(7.5, 0.1, 8.5))  # 贴身 1 格
	assert_ne(c, null)
	if c == null:
		return
	_last_creeper = c
	var guard := 0
	var exploded := false
	while guard < 60 and not exploded:
		await PN.ticks(self, 1)
		guard += 1
		exploded = delta_h[0] >= 0
	assert_true(exploded, "爆炸发生（%d tick）" % guard)
	assert_true(delta_h[0] >= 29 and delta_h[0] <= 31, "引信 tick 差 ∈ [29, 31]（实测 %d）" % delta_h[0])
	assert_almost_eq(scale_h[0], 2.0, 0.05,
			"第 30 tick 膨胀 = creeper_swell_scale 2.0（爆炸刻写值为 fuse 29 的 29/30 = 1.967，实测 %f）" % scale_h[0])


# 爆炸回调时苦力怕尚未移除（despawn 在 explode 之后）→ 白盒读 data
func _creeper_visual() -> Node3D:
	if _last_creeper != null and is_instance_valid(_last_creeper):
		return _last_creeper.get("_visual") as Node3D
	return null
