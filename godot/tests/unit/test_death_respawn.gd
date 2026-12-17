extends GutTest

const VANILLA := "res://packs/vanilla"
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

var _player: McPlayer = null
var _hook_h: int = -1

func before_each() -> void:
	_hook_h = -1
	assert_true(Mc.packs.load(VANILLA))

func after_each() -> void:
	if _hook_h > 0 and Mc.hooks != null:
		Mc.hooks.reset(_hook_h)
		_hook_h = -1
	if _player != null and is_instance_valid(_player):
		_player.free()
	_player = null
	_WorldReset.reset_all(self, true)

func _simple_world() -> McPlayer:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(64, 1, 64)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(0, -0.5, 0)
	add_child_autofree(body)
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.teleport(Vector3(4.5, 0, 4.5))
	Mc.world._set_spawn_point(Vector3(4.5, 0, 4.5))
	return _player

func _load_player() -> McPlayer:
	var p := _simple_world()
	for id: StringName in [&"minecraft:apple", &"minecraft:bread", &"minecraft:porkchop",
			&"minecraft:beef", &"minecraft:cooked_porkchop"]:
		p.inventory.add(Mc.items.stack(id, 1))
	p.add_xp(27)
	return p

func _counts() -> Dictionary:
	var items := 0
	var item_cnt := 0
	var orbs := 0
	var orb_val := 0
	for e in Mc.entities.all():
		if e.def == null:
			continue
		if e.def.kind == &"item":
			items += 1
			item_cnt += int((e.data.get("stack", {}) as Dictionary).get("count", 0))
		elif e.def.kind == &"xp_orb":
			orbs += 1
			orb_val = int(e.data.get("value", 0))
	return {"items": items, "item_cnt": item_cnt, "orbs": orbs, "orb_val": orb_val}

func _inv_empty(p: McPlayer) -> bool:
	for i in range(p.inventory.size):
		if not p.inventory.get_slot(i).is_empty():
			return false
	return true

func _start_world(opts: Dictionary) -> bool:
	return await Mc.game.start_world(opts)

func _frames(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func test_death_drops_xp_screen() -> void:
	var p := _load_player()
	assert_eq(p.xp_level, 3, "前置：等级 3")
	var died_n := {"n": 0}
	p.died.connect(func(_pl) -> void: died_n["n"] += 1)
	var ev_n := {"n": 0}
	Mc.events.on(&"player_died", func(_pl) -> void: ev_n["n"] += 1)
	assert_true(p.damage(50.0, {"kind": &"fall"}), "致命伤实际受伤")
	assert_eq(died_n["n"], 1, "died 恰 1 次")
	assert_eq(ev_n["n"], 1, "player_died 恰 1 次")
	assert_true(bool(p.get("_dead")), "_dead 置真")
	assert_true(not Mc.hud._stack.is_empty() and Mc.hud._stack.back().screen_id == &"death",
		"HUD 栈顶 screen_id == death")
	assert_true(Mc.hud._blocked, "death 屏阻断输入")
	assert_false(p.damage(5.0, {"kind": &"attack"}), "死亡后再 damage 回 false")
	var c := _counts()
	assert_eq(int(c["items"]), 5, "掉 5 个 mc:item")
	assert_eq(int(c["item_cnt"]), 5, "count 合计 5（各 1）")
	assert_eq(int(c["orbs"]), 1, "恰 1 个 mc:xp_orb")
	assert_eq(int(c["orb_val"]), 21, "XP 球 value 21 = min(7×3, 100)")
	assert_true(_inv_empty(p), "背包全空")
	assert_eq(p.xp_level, 0, "等级归 0")

func test_respawn_full_reset_and_button() -> void:
	var p := _load_player()
	var sp: Vector3 = Mc.world.spawn_point
	p.damage(50.0, {"kind": &"fall"})
	var rsp_n := {"n": 0}
	p.respawned.connect(func(_pl) -> void: rsp_n["n"] += 1)
	var ev_n := {"n": 0}
	Mc.events.on(&"player_respawned", func(_pl) -> void: ev_n["n"] += 1)
	p.request_respawn()
	assert_false(bool(p.get("_dead")), "_dead 复位")
	assert_eq(p.global_position, sp, "位置 = 世界出生点")
	assert_eq(p.health, 20.0, "满血 20")
	assert_eq(p.hunger, 20, "满饥饿 20")
	assert_eq(p.saturation, 5.0, "饱和 5（respawn_saturation）")
	assert_eq(int(p.air), 300, "air 300（air_max_ticks）")
	assert_true(Mc.hud._stack.is_empty(), "death 屏已关（栈空）")
	assert_false(Mc.hud._blocked, "_blocked 复位")
	assert_eq(rsp_n["n"], 1, "respawned 恰 1 次")
	assert_eq(ev_n["n"], 1, "player_respawned 恰 1 次")
	p.damage(50.0, {"kind": &"fall"})
	assert_true(bool(p.get("_dead")), "前置：再死")
	var screen: Control = Mc.hud._stack.back()
	assert_true(screen != null and screen.screen_id == &"death", "death 屏在栈顶")
	screen.get_node("BtnRespawn").emit_signal("pressed")
	assert_false(bool(p.get("_dead")), "按钮复活同效")
	assert_eq(p.global_position, Mc.world.spawn_point, "按钮复活位置 = 出生点")

func test_death_penalty_hook_override() -> void:
	var p := _load_player()
	_hook_h = Mc.hooks.set_hook(&"death_penalty",
		func(_pl) -> Dictionary: return {"drop_inventory": false, "xp": 0.0})
	p.damage(50.0, {"kind": &"fall"})
	var c := _counts()
	assert_eq(int(c["items"]), 0, "不掉落")
	assert_eq(int(c["orbs"]), 0, "不出 XP 球")
	assert_eq(p.xp_level, 3, "等级保留")

func test_spawn_point_save_roundtrip() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 3, "ready_radius": 3, "save_slot": 1})
	assert_true(ok, "start_world 前置")
	var p0: Vector3 = Mc.world.spawn_point + Vector3(1.5, 0, 0.5)
	Mc.world._set_spawn_point(p0)
	await Mc.save.save(1)
	await Mc.game.end_world(false)
	ok = await _start_world({"save_slot": 1})
	assert_true(ok, "读档 start_world")
	assert_eq(Mc.world.spawn_point, p0, "出生点随存档恢复")

func test_creative_mode() -> void:
	if not InputMap.has_action(&"mc_sprint"):
		var key := InputEventKey.new()
		var bindings: Array[InputEvent] = [key]
		Mc.input.register_action(&"sprint", bindings)
	var ok: bool = await _start_world({"seed": 1, "view_radius": 3, "game_mode": &"creative"})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	assert_true(p != null, "玩家已生成")
	assert_eq(StringName(String(p.get("_game_mode"))), &"creative", "_game_mode 落地")
	assert_false(p.damage(50.0, {"kind": &"fall"}), "creative damage 回 false")
	assert_eq(p.health, 20.0, "不受伤")
	p.hunger = 20
	Input.action_press(&"mc_sprint")
	for i in range(1000):
		p._pre_move()
		p._gameplay_tick()
	Input.action_release(&"mc_sprint")
	assert_eq(p.hunger, 20, "疾跑千刻饥饿不变")
	assert_eq(p.exhaustion, 0.0, "疾跑千刻疲劳不变")
	assert_eq(p.health, 20.0, "千刻生命不变")

func test_respawn_waits_for_spawn_chunk_and_stays_safe() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	var spawn: Vector3 = Mc.world.spawn_point
	var spawn_c: Vector2i = Mc.world.chunk_of(
		Vector3i(int(floor(spawn.x)), int(floor(spawn.y)), int(floor(spawn.z))))
	assert_true(Mc.world.is_loaded(spawn_c), "前置：出生区块已加载")
	var far: Vector3 = spawn + Vector3(512.0, 0.0, 0.0)
	p.set_physics_process(false)
	p.teleport(far)
	Mc.world.stream_around(far, 2)
	assert_true(await Mc.world.ready_at(far), "远区 ready_at")
	Mc.world._drop_column(spawn_c)
	assert_false(Mc.world.is_loaded(spawn_c), "前置：出生区块已卸载")
	p.damage(1000.0, {"kind": &"fall"})
	assert_true(bool(p.get("_dead")), "远区死亡")
	p.request_respawn()
	assert_eq(p.global_position, spawn, "重生传送到出生点")
	assert_true(bool(p.get("_respawn_hold")), "出生区块未就绪时冻结")
	p.set_physics_process(true)
	var released := false
	for i in range(1200):
		await get_tree().physics_frame
		if not bool(p.get("_respawn_hold")):
			released = true
			break
	assert_true(released, "出生区块就绪后解除冻结")
	for i in range(30):
		await get_tree().physics_frame
	assert_false(bool(p.get("_dead")), "重生后不再死亡")
	assert_eq(p.health, 20.0, "重生后满血")
	assert_true(p.global_position.y >= spawn.y - 1.0, "重生后未跌入地形")

func test_follow_streaming() -> void:
	var ok: bool = await _start_world({"seed": 1, "view_radius": 4, "ready_radius": 4})
	assert_true(ok, "start_world 前置")
	var p: McPlayer = Mc.game.player
	var from: Vector3 = Mc.world.spawn_point
	var near := from + Vector3(17, 0, 0)
	p.teleport(near)
	Mc.game.set("_has_last_chunk", false)
	assert_true(await Mc.world.ready_at(near), "新区块 ready_at（超时保护由 ready_at 内置）")
	assert_true(Mc.world.is_loaded(Mc.world.chunk_of(Vector3i(int(near.x), 0, int(near.z)))),
		"+17 格新 chunk 已加载")
	var far := from + Vector3(112, 0, 0)
	p.teleport(far)
	Mc.game.set("_has_last_chunk", false)
	assert_true(await Mc.world.ready_at(far), "远区块 ready_at")
	var far_c: Vector2i = Mc.world.chunk_of(Vector3i(int(far.x), 0, int(far.z)))
	p.teleport(from)
	Mc.game.set("_has_last_chunk", false)
	var done := false
	for i in range(240):
		await get_tree().process_frame
		if not Mc.world.is_loaded(far_c):
			done = true
			break
		var q: Dictionary = Mc.game._streamer._sched._queued
		for k: String in q.keys():
			if k.begins_with("unload:"):
				done = true
				break
		if done:
			break
	assert_true(done, "远区块卸载（已卸 / 入队列）")
