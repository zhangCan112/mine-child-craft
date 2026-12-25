extends GutTest

const _Engine := preload("res://mc_engine/internal/command_engine.gd")
const _GameRules := preload("res://mc_engine/internal/gamerules.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _ChatScene := preload("res://mc_engine/public/hud/chat_base.tscn")

const VANILLA := "res://packs/vanilla"
const SLOT := 1
const SEED := 3

var _gr_events: Array = []
var _gm_events: Array = []
var _weather_events: Array = []
var _cmd_events: Array = []

func after_each() -> void:
	_Engine.reset_custom()
	_WorldReset.reset_all(self, true)

func _on_gamerule(rname: StringName, val: Variant) -> void:
	_gr_events.append([rname, val])

func _on_gamemode(target, mode: StringName) -> void:
	_gm_events.append([target, mode])

func _on_weather(state: StringName, thunder: bool) -> void:
	_weather_events.append([state, thunder])

func _on_chat_event(sender, raw: String, result: Dictionary) -> void:
	_cmd_events.append([sender, raw, result])

func _count_item(p: McPlayer, id: StringName) -> int:
	var inv: McInventory = p.inventory
	var n := 0
	for i in range(inv.size):
		var st := inv.get_slot(i)
		if not st.is_empty() and st.item_id == id:
			n += st.count
	return n

func _chat_subs() -> int:
	if not Mc.events._subs.has(&"chat_command"):
		return 0
	return (Mc.events._subs[&"chat_command"] as Array).size()

func test_parse_coord() -> void:
	var a: Dictionary = _Engine.parse_coord("~", 5.0)
	assert_true(bool(a["ok"]), "~ ok")
	assert_almost_eq(float(a["value"]), 5.0, 0.0001, "~ → base")
	var b: Dictionary = _Engine.parse_coord("~3.5", 2.0)
	assert_true(bool(b["ok"]), "~3.5 ok")
	assert_almost_eq(float(b["value"]), 5.5, 0.0001, "~3.5 → base + 3.5")
	var c: Dictionary = _Engine.parse_coord("~-2", 10.0)
	assert_true(bool(c["ok"]), "~-2 ok")
	assert_almost_eq(float(c["value"]), 8.0, 0.0001, "~-2 → base - 2")
	var d: Dictionary = _Engine.parse_coord("-7", 1.0)
	assert_true(bool(d["ok"]), "绝对值 ok")
	assert_almost_eq(float(d["value"]), -7.0, 0.0001, "绝对坐标直读")
	var e: Dictionary = _Engine.parse_coord("abc", 1.0)
	assert_false(bool(e["ok"]), "非数字拒绝")
	var f: Dictionary = _Engine.parse_coord("~abc", 1.0)
	assert_false(bool(f["ok"]), "~非数字拒绝")
	var g: Dictionary = _Engine.parse_coord("", 1.0)
	assert_false(bool(g["ok"]), "空串拒绝")

func test_gamerule_bridge_and_types() -> void:
	_gr_events.clear()
	assert_true(Mc.packs.load(VANILLA), "load vanilla")
	var sid := Mc.events.on(&"gamerule_changed", _on_gamerule)
	var r1 := _Engine.execute("/gamerule keepInventory true", null)
	assert_true(bool(r1["ok"]), "keepInventory true ok")
	assert_eq(r1["command"], &"gamerule", "command = gamerule")
	assert_eq(bool(_Rule.value(&"keep_inventory")), true, "Rule.value(keep_inventory) → true")
	var r2 := _Engine.execute("/gamerule randomTickSpeed 10", null)
	assert_true(bool(r2["ok"]), "randomTickSpeed 10 ok")
	assert_eq(int(_Rule.value(&"random_tick_speed")), 10, "Rule.value(random_tick_speed) == 10")
	assert_eq(_gr_events.size(), 2, "gamerule_changed 发出两次")
	assert_eq(_gr_events[0][0], &"keepInventory", "事件名 keepInventory")
	assert_eq(bool(_gr_events[0][1]), true, "事件值 true")
	assert_eq(int(_gr_events[1][1]), 10, "事件值 10")
	var r3 := _Engine.execute("/gamerule keepInventory abc", null)
	assert_false(bool(r3["ok"]), "keepInventory abc 拒绝")
	assert_eq(bool(_Rule.value(&"keep_inventory")), true, "类型非法时原覆盖保留")
	var r4 := _Engine.execute("/gamerule noSuchRule 1", null)
	assert_false(bool(r4["ok"]), "未知规则拒绝")
	var r5 := _Engine.execute("/gamerule randomTickSpeed notanumber", null)
	assert_false(bool(r5["ok"]), "int 规则收到非数字串拒绝")
	var q := _Engine.execute("/gamerule randomTickSpeed", null)
	assert_true(bool(q["ok"]), "无 value 查询 ok")
	assert_eq(int(q["data"]), 10, "查询 data == 10")
	assert_eq(_GameRules.list().has(&"keepInventory"), true, "list 含 keepInventory")
	assert_eq(int(_GameRules.list()[&"randomTickSpeed"]), 10, "list 合并 _values")
	var snap := _GameRules.snapshot()
	assert_true(snap.keys()[0] is String, "snapshot 键为字符串")
	assert_eq(int(snap.get("randomTickSpeed", -1)), 10, "snapshot 含 randomTickSpeed")
	Mc.events.off(sid)

func test_gamerule_save_roundtrip() -> void:
	assert_true(Mc.packs.load(VANILLA), "load vanilla")
	assert_true(_GameRules.set_rule(&"keepInventory", true), "set keepInventory")
	assert_true(_GameRules.set_rule(&"randomTickSpeed", 10), "set randomTickSpeed")
	assert_eq(int(_Rule.value(&"random_tick_speed")), 10, "覆盖即时生效")
	assert_true(await Mc.save.save(SLOT), "save slot")
	_GameRules.reset()
	assert_eq(bool(_Rule.value(&"keep_inventory")), false, "reset 后覆盖清零")
	assert_eq(int(_Rule.value(&"random_tick_speed")), 3, "reset 后回 vanilla 缺省 3")
	assert_true(Mc.save.has(SLOT), "槽位已写盘")
	assert_true(Mc.save.load(SLOT), "load slot")
	assert_eq(bool(_Rule.value(&"keep_inventory")), true, "load 后 keep_inventory 恢复")
	assert_eq(int(_Rule.value(&"random_tick_speed")), 10, "load 后 random_tick_speed 恢复")
	assert_eq(int(_GameRules.list()[&"randomTickSpeed"]), 10, "list 同步恢复")

func test_gamerule_damage_switches_and_fire_tick() -> void:
	assert_true(Mc.packs.load(VANILLA), "load vanilla")
	for kind: StringName in [&"fall", &"lava", &"on_fire", &"drowning"]:
		var p := McPlayer.new()
		add_child_autofree(p)
		assert_true(p.damage(3.0, {"kind": kind}), "缺省吃 %s 伤" % String(kind))
	assert_true(bool(_Engine.execute("/gamerule fallDamage false", null)["ok"]), "fallDamage false ok")
	assert_true(bool(_Engine.execute("/gamerule fireDamage false", null)["ok"]), "fireDamage false ok")
	assert_true(bool(_Engine.execute("/gamerule drowningDamage false", null)["ok"]),
		"drowningDamage false ok")
	for pair: Array in [[&"fall", &"fallDamage"], [&"lava", &"fireDamage"],
			[&"on_fire", &"fireDamage"], [&"drowning", &"drowningDamage"]]:
		var hurt := McPlayer.new()
		add_child_autofree(hurt)
		assert_false(hurt.damage(50.0, {"kind": pair[0]}),
			"%s false → 不吃 %s 伤" % [String(pair[1]), String(pair[0])])
		assert_eq(hurt.health, 20.0, "血量不变")
	assert_eq(_Rule.value(&"do_fall_damage"), false, "fallDamage → do_fall_damage")
	assert_eq(_Rule.value(&"do_fire_damage"), false, "fireDamage → do_fire_damage")
	assert_eq(_Rule.value(&"do_drowning_damage"), false, "drowningDamage → do_drowning_damage")
	var def := McEntityDef.new()
	def.id = &"test:dummy"
	def.max_health = 20.0
	def.kind = &"mob"
	var mob := McEntity.new()
	mob.def = def
	mob.position = Vector3(8.0, 0.1, 6.5)
	add_child_autofree(mob)
	assert_false(mob.damage(50.0, {"kind": &"on_fire"}), "fireDamage false → 生物不吃火烧伤")
	assert_false(mob.damage(50.0, {"kind": &"drown"}), "drowningDamage false → 生物不吃溺水伤")
	assert_eq(mob.health, 20.0, "生物血量不变")
	var other := McPlayer.new()
	add_child_autofree(other)
	assert_true(other.damage(1.0, {"kind": &"attack"}), "其余伤害种类不受影响")
	var q: Dictionary = _Engine.execute("/gamerule doFireTick", null)
	assert_true(bool(q["ok"]), "doFireTick 可查询")
	assert_eq(q.get("data"), true, "doFireTick 缺省 true")
	assert_true(bool(_Engine.execute("/gamerule doFireTick false", null)["ok"]), "doFireTick false ok")
	assert_eq(_Engine.execute("/gamerule doFireTick", null).get("data"), false, "doFireTick 查询回 false")

func test_builtin_commands_world() -> void:
	_gm_events.clear()
	_weather_events.clear()
	_cmd_events.clear()
	assert_true(Mc.packs.load(VANILLA), "load vanilla")
	var okw: bool = await Mc.game.start_world(
		{"seed": SEED, "view_radius": 3, "ready_radius": 3})
	assert_true(okw, "start_world")
	var p: McPlayer = Mc.game.player
	assert_not_null(p, "玩家就位")
	var sid_cmd := Mc.events.on(&"chat_command", _on_chat_event)
	var sid_gm := Mc.events.on(&"mc:set_gamemode", _on_gamemode)
	var sid_wx := Mc.events.on(&"weather_changed", _on_weather)
	var r := _Engine.execute("/gamemode creative", p)
	assert_true(bool(r["ok"]), "gamemode creative ok")
	assert_eq(r["data"], &"creative", "data creative")
	r = _Engine.execute("/gamemode survival", p)
	assert_true(bool(r["ok"]), "gamemode survival ok")
	assert_eq(_gm_events.size(), 2, "mc:set_gamemode 转发两次")
	assert_eq(_gm_events[0][0], p, "mc:set_gamemode target = sender")
	assert_eq(_gm_events[0][1], &"creative", "mc:set_gamemode mode")
	var bad_gm := _Engine.execute("/gamemode spectate", p)
	assert_false(bool(bad_gm["ok"]), "未知模式拒绝")
	var base := p.global_position
	var tp := _Engine.execute("/tp ~5 10 ~-2", p)
	assert_true(bool(tp["ok"]), "tp ok")
	assert_almost_eq(p.global_position.x, base.x + 5.0, 0.001, "tp x 相对")
	assert_almost_eq(p.global_position.y, 10.0, 0.001, "tp y 绝对")
	assert_almost_eq(p.global_position.z, base.z - 2.0, 0.001, "tp z 相对")
	var bad_tp := _Engine.execute("/tp ~abc 10 0", p)
	assert_false(bool(bad_tp["ok"]), "tp 坐标非法拒绝")
	var give := _Engine.execute("/give oak_planks 8", p)
	assert_true(bool(give["ok"]), "give ok")
	assert_eq(_count_item(p, &"minecraft:oak_planks"), 8, "背包有 8 木板")
	var bad_give := _Engine.execute("/give oak_planks zero", p)
	assert_false(bool(bad_give["ok"]), "give 数量非法拒绝")
	var t1 := _Engine.execute("/time set night", p)
	assert_true(bool(t1["ok"]), "time set night ok")
	assert_eq(int(Mc.clock.time_of_day), 13000, "night = day_phases.night_start 13000")
	var t2 := _Engine.execute("/time add 200", p)
	assert_true(bool(t2["ok"]), "time add 200 ok")
	assert_eq(int(Mc.clock.time_of_day), 13200, "add 后 13200")
	var t3 := _Engine.execute("/time query daytime", p)
	assert_true(bool(t3["ok"]), "query daytime ok")
	assert_eq(int(t3["data"]), 13200, "query daytime data")
	var t4 := _Engine.execute("/time query gametime", p)
	assert_true(bool(t4["ok"]), "query gametime ok")
	assert_eq(int(t4["data"]), int(Mc.clock.tick_count), "query gametime == tick_count")
	var w1 := _Engine.execute("/weather rain", p)
	assert_true(bool(w1["ok"]), "weather rain ok")
	assert_eq(w1["data"], &"rain", "weather data rain")
	assert_true(_weather_events.size() >= 1, "weather_changed 已发")
	var found_rain := false
	for ev: Array in _weather_events:
		if ev[0] == &"rain":
			found_rain = true
	assert_true(found_rain, "weather_changed 含 rain")
	var w2 := _Engine.execute("/weather clear", p)
	assert_true(bool(w2["ok"]), "weather clear ok")
	assert_eq(w2["data"], &"clear", "weather data clear")
	var bad_w := _Engine.execute("/weather snow", p)
	assert_false(bool(bad_w["ok"]), "未知天气拒绝")
	var g1 := _Engine.execute("/gamerule keepInventory true", p)
	assert_true(bool(g1["ok"]), "gamerule set ok")
	var g2 := _Engine.execute("/gamerule keepInventory", p)
	assert_true(bool(g2["ok"]), "gamerule query ok")
	assert_eq(bool(g2["data"]), true, "gamerule query data true")
	var c1 := _Engine.execute("/clear oak_planks", p)
	assert_true(bool(c1["ok"]), "clear item ok")
	assert_eq(int(c1["data"]), 8, "clear 移除 8 件")
	assert_eq(_count_item(p, &"minecraft:oak_planks"), 0, "指定物品已清空")
	var c2 := _Engine.execute("/clear", p)
	assert_true(bool(c2["ok"]), "clear all ok")
	var sp := Mc.world.spawn_point
	var sc := _Topo.chunk_of(_Topo.floor_pos(sp))
	var col = Mc.world._column_at(sc)
	assert_not_null(col, "出生列已载")
	var h: int = col.heightmap[8 + 16 * 8]
	var cell := Vector3i(sc.x * 16 + 8, h + 8, sc.y * 16 + 8)
	var sb := _Engine.execute("/setblock %d %d %d minecraft:stone" % [cell.x, cell.y, cell.z], p)
	assert_true(bool(sb["ok"]), "setblock ok")
	assert_eq(Mc.world.get_block(cell).def_id, &"minecraft:stone", "setblock 方块已设")
	var bad_sb := _Engine.execute("/setblock 0 0 0 unknown", p)
	assert_false(bool(bad_sb["ok"]), "未知方块拒绝")
	var lo := cell + Vector3i(-1, -1, -1)
	var hi := cell + Vector3i(1, 1, 1)
	var fl := _Engine.execute(
		"/fill %d %d %d %d %d %d minecraft:cobblestone" % [lo.x, lo.y, lo.z, hi.x, hi.y, hi.z], p)
	assert_true(bool(fl["ok"]), "fill ok")
	assert_eq(int(fl["data"]), 27, "fill 3×3×3 = 27 格")
	assert_eq(Mc.world.get_block(lo).def_id, &"minecraft:cobblestone", "fill 负角已设")
	assert_eq(Mc.world.get_block(hi).def_id, &"minecraft:cobblestone", "fill 正角已设")
	var n0: int = Mc.entities.all().size()
	var sm := _Engine.execute("/summon pig ~ ~ ~", p)
	assert_true(bool(sm["ok"]), "summon ok")
	assert_eq(Mc.entities.all().size(), n0 + 1, "实体 +1")
	var sd := _Engine.execute("/seed", p)
	assert_true(bool(sd["ok"]), "seed ok")
	assert_eq(int(sd["data"]), SEED, "seed == 3")
	var kl := _Engine.execute("/kill", p)
	assert_true(bool(kl["ok"]), "kill ok")
	assert_almost_eq(p.health, 0.0, 0.0001, "kill 后血量归零")
	assert_gte(_cmd_events.size(), 12, "chat_command 事件覆盖各命令")
	var first: Array = _cmd_events[0]
	assert_eq(first[0], p, "chat_command sender")
	assert_eq(String(first[1]), "/gamemode creative", "chat_command raw")
	assert_true(bool((first[2] as Dictionary)["ok"]), "chat_command result.ok")
	Mc.events.off(sid_cmd)
	Mc.events.off(sid_gm)
	Mc.events.off(sid_wx)

func test_tp_to_unloaded_chunk_waits_for_ground() -> void:
	assert_true(Mc.packs.load(VANILLA), "load vanilla")
	var okw: bool = await Mc.game.start_world(
		{"seed": SEED, "view_radius": 3, "ready_radius": 3})
	assert_true(okw, "start_world")
	var p: McPlayer = Mc.game.player
	assert_not_null(p, "玩家就位")
	var spawn: Vector3 = Mc.world.spawn_point
	var far := Vector3(floorf(spawn.x) + 160.5, 120.0, floorf(spawn.z) + 0.5)
	var far_chunk: Vector2i = Mc.world.chunk_of(_Topo.floor_pos(far))
	assert_false(Mc.world.is_loaded(far_chunk), "前置：目标区块未加载")
	var gm := _Engine.execute("/gamemode creative", p)
	assert_true(bool(gm["ok"]), "gamemode creative")
	var tp := _Engine.execute("/tp %f 120 %f" % [far.x, far.z], p)
	assert_true(bool(tp["ok"]), "tp ok")
	assert_almost_eq(p.global_position.y, 120.0, 0.001, "tp 当刻已到目标坐标")
	var lowest: float = p.global_position.y
	var frames := 0
	while not Mc.world.is_loaded(far_chunk) and frames < 1800:
		await get_tree().physics_frame
		frames += 1
		lowest = minf(lowest, p.global_position.y)
	assert_gt(frames, 0, "前置：目标区块要等几帧才生成（实测 %d 帧）" % frames)
	assert_almost_eq(lowest, 120.0, 0.001, "目标区块没就绪时玩家原地等待、不下坠（最低 %f）" % lowest)
	var vmin := float(_Rule.value(&"void_min_y"))
	for i in range(1800):
		if p.is_on_floor():
			break
		await get_tree().physics_frame
		lowest = minf(lowest, p.global_position.y)
	assert_true(p.is_on_floor(), "区块就绪后玩家落地，不再下坠")
	assert_gt(lowest, vmin, "全程没掉进虚空（最低 %f，虚空线 %f）" % [lowest, vmin])
	assert_almost_eq(p.health, 20.0, 0.001, "没吃虚空伤害")

func test_custom_and_zero_pack() -> void:
	_cmd_events.clear()
	var sid := Mc.events.on(&"chat_command", _on_chat_event)
	_Engine.register(&"ping", func(args: Array[String], _sender) -> Dictionary:
		return {"ok": true, "command": &"", "message": "pong %d" % args.size(), "data": null})
	var r := _Engine.execute("/ping a b", null)
	assert_true(bool(r["ok"]), "自定义命令 ok")
	assert_eq(r["message"], "pong 2", "自定义命令收参数")
	_Engine.unregister(&"ping")
	var r2 := _Engine.execute("/ping", null)
	assert_false(bool(r2["ok"]), "注销后未知命令拒绝")
	var empty := _Engine.execute("   ", null)
	assert_false(bool(empty["ok"]), "空命令拒绝")
	assert_eq(empty["command"], &"", "空命令 command 为空名")
	assert_eq(empty["message"], "空命令", "空命令 message")
	var gv := _Engine.execute("/give unknown", null)
	assert_false(bool(gv["ok"]), "零包 give unknown 拒绝")
	var sb := _Engine.execute("/setblock 0 0 0 unknown", null)
	assert_false(bool(sb["ok"]), "零包 setblock unknown 拒绝")
	var wt := _Engine.execute("/weather fog", null)
	assert_false(bool(wt["ok"]), "零包非法天气拒绝")
	var pl := _Engine.execute("/tp 1 2 3", null)
	assert_false(bool(pl["ok"]), "无玩家 tp 拒绝")
	assert_gte(_cmd_events.size(), 7, "失败执行也发 chat_command")
	Mc.events.off(sid)

func test_chat_hud_scene() -> void:
	var base_subs := _chat_subs()
	var chat: Control = _ChatScene.instantiate()
	add_child_autofree(chat)
	await get_tree().process_frame
	assert_eq(chat.get("screen_id"), &"chat", "screen_id chat")
	assert_eq(_chat_subs(), base_subs + 1, "订阅 chat_command +1")
	var log: VBoxContainer = chat.get_node("Log")
	var input: LineEdit = chat.get_node("Input")
	var before: int = log.get_child_count()
	var r: Dictionary = chat.submit("/seed")
	assert_true(bool(r["ok"]), "submit /seed ok")
	assert_eq(int(r["data"]), int(Mc.world.seed), "submit 真执行命令")
	assert_eq(log.get_child_count(), before + 1, "日志追加 1 行")
	assert_eq(input.text, "", "submit 清空输入")
	chat.submit("")
	assert_eq(log.get_child_count(), before + 2, "失败执行也记日志")
	chat._on_text_submitted("/seed")
	assert_eq(log.get_child_count(), before + 3, "text_submitted 路径执行命令")
	chat._on_text_submitted("   ")
	assert_eq(log.get_child_count(), before + 3, "纯空白不执行不记日志")
	chat.free()
	assert_eq(_chat_subs(), base_subs, "退树退订无泄漏")
