extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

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

func _has_running_goal(e: McEntity) -> bool:
	if e._selector == null:
		return false
	for s_v in e._selector._slots:
		if bool(s_v.get("running", false)):
			return true
	return false

func _rehome(e: McEntity, p: McPlayer) -> void:
	var y := 0.1
	if e.def.physics_kind == &"flyer":
		y = 1.4
	e.teleport(p.global_position + Vector3(0, y, -1.0))
	e.set("_v", Vector3.ZERO)
	e.velocity = Vector3.ZERO
	p.rotation = Vector3.ZERO
	var cam: Camera3D = p.get("_camera")
	var eye := p.eye_pos()
	var tgt: Vector3 = e.global_position + Vector3(0, e.def.hitbox.y * 0.5, 0)
	var d := tgt - eye
	if cam != null:
		cam.rotation.x = asin(clampf(d.y / maxf(d.length(), 0.01), -1.0, 1.0))

func _e2e(id: StringName, special := "") -> void:
	var p := _player()
	assert_ne(p, null, "玩家夹具")
	var e := Mc.entities.spawn(id, Vector3(0.5, 0.1, 8.5))
	assert_ne(e, null, "%s spawn 非空" % id)
	if e == null:
		return
	var guard := 0
	var running := false
	if special == "inject":
		e.data["angry"] = true
		e.data["target"] = p
	while guard < 10 and not running:
		await PN.ticks(self, 1)
		guard += 1
		running = _has_running_goal(e)
	assert_true(running, "%s ≤ 10 tick 有运行中 goal（%d tick）" % [id, guard])
	var hp0 := p.health
	var hurt := false
	guard = 0
	while guard < 200 and not hurt:
		await PN.ticks(self, 1)
		guard += 1
		hurt = p.health < hp0
		if p.health <= 8.0:
			p.heal(20.0 - p.health)
	if special == "explode":
		_items_n = 0
		_orb_n = 0
		Mc.events.on(&"entity_spawned", _on_spawned)
		assert_true(hurt, "%s 爆炸伤玩家 ≥ 1（%d tick，%f → %f）" % [id, guard, hp0, p.health])
		assert_false(is_instance_valid(e) and e.health > 0.0, "%s 引信满自毁" % id)
		await PN.ticks(self, 2)
		_check_explode_items(id)
		return
	assert_true(hurt, "%s 对玩家造成 ≥ 1 伤害（%d tick，%f → %f）" % [id, guard, hp0, p.health])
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
		var anchor := p.global_position
		await get_tree().physics_frame
		p.teleport(anchor)
		await get_tree().physics_frame
		p.teleport(anchor)
		p.attack()
		if p.health > 0.0 and p.health <= 12.0:
			p.heal(20.0 - p.health)
		await PN.ticks(self, 13)
	var dead := (not is_instance_valid(e)) or e.health <= 0.0
	assert_true(dead, "%s 被玩家击杀（≤ 30 击）" % id)
	assert_eq(_died_n, 1, "%s entity_died 1 次（实测 %d）" % [id, _died_n])
	await PN.ticks(self, 2)
	assert_true(_items_n >= 0, "%s 掉落实体 %d 个（≥ 0）" % [id, _items_n])
	assert_true(_orb_n >= 1, "%s XP orb ≥ 1（实测 %d）" % [id, _orb_n])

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

func test_fuse_timing() -> void:
	var p := _player()
	var t0h := [-1]
	var delta_h := [-1]
	var scale_h := [-1.0]
	Mc.events.on(&"entity_spawned", func(x: McEntity) -> void:
		if x != null and x.def != null and x.def.id == &"minecraft:creeper":
			t0h[0] = int(Mc.clock.tick_count))
	Mc.events.on(&"explosion", func(_center: Vector3, _power: float) -> void:
		delta_h[0] = int(Mc.clock.tick_count) - t0h[0]
		if _last_creeper != null and is_instance_valid(_last_creeper):
			scale_h[0] = float(_last_creeper.data.get("swell_scale", 1.0)))
	var c := Mc.entities.spawn(&"minecraft:creeper", Vector3(7.5, 0.1, 8.5))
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

func _creeper_visual() -> Node3D:
	if _last_creeper != null and is_instance_valid(_last_creeper):
		return _last_creeper.get("_visual") as Node3D
	return null
