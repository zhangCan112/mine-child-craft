extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _GameRules := preload("res://mc_engine/internal/gamerules.gd")

static var _custom: Dictionary = {}

static func register(cmd: StringName, handler: Callable) -> void:
	_custom[cmd] = handler

static func unregister(cmd: StringName) -> void:
	_custom.erase(cmd)

static func reset_custom() -> void:
	_custom.clear()

static func execute(raw: String, sender = null) -> Dictionary:
	var text := raw.strip_edges()
	if text.begins_with("/"):
		text = text.substr(1)
	var res := _out(false, "空命令", null)
	var parts := text.split(" ", false)
	if parts.is_empty():
		_emit_result(sender, raw, res)
		return res
	var cmd := StringName(String(parts[0]).to_lower())
	var args: Array[String] = []
	for i in range(1, parts.size()):
		args.append(String(parts[i]))
	res = _dispatch(cmd, args, sender)
	res["command"] = cmd
	_emit_result(sender, raw, res)
	return res

static func parse_coord(tok: String, base: float) -> Dictionary:
	var t := tok.strip_edges()
	if t.is_empty():
		return {"ok": false, "value": 0}
	if t.begins_with("~"):
		var rest := t.substr(1)
		if rest.is_empty():
			return {"ok": true, "value": base}
		if rest.is_valid_float():
			return {"ok": true, "value": base + rest.to_float()}
		return {"ok": false, "value": 0}
	if t.is_valid_float():
		return {"ok": true, "value": t.to_float()}
	return {"ok": false, "value": 0}

static func _dispatch(cmd: StringName, args: Array[String], sender) -> Dictionary:
	if _custom.has(cmd):
		var cb: Callable = _custom[cmd]
		if not cb.is_valid():
			return _out(false, "命令处理器已失效", null)
		var ov: Variant = cb.call(args, sender)
		if ov is Dictionary:
			var od: Dictionary = ov
			return _out(bool(od.get("ok", true)), String(od.get("message", "")), od.get("data", null))
		return _out(false, "命令处理器返回非字典", null)
	match cmd:
		&"gamemode":
			return _cmd_gamemode(args, sender)
		&"tp":
			return _cmd_tp(args, sender)
		&"give":
			return _cmd_give(args, sender)
		&"time":
			return _cmd_time(args, sender)
		&"weather":
			return _cmd_weather(args, sender)
		&"gamerule":
			return _cmd_gamerule(args, sender)
		&"kill":
			return _cmd_kill(args, sender)
		&"clear":
			return _cmd_clear(args, sender)
		&"summon":
			return _cmd_summon(args, sender)
		&"setblock":
			return _cmd_setblock(args, sender)
		&"fill":
			return _cmd_fill(args, sender)
		&"seed":
			return _cmd_seed(args, sender)
	return _out(false, "未知命令 %s" % String(cmd), null)

static func _out(ok: bool, msg: String, data: Variant = null) -> Dictionary:
	return {"ok": ok, "command": &"", "message": msg, "data": data}

static func _emit_result(sender, raw: String, res: Dictionary) -> void:
	if Mc.events != null:
		Mc.events.emit(&"chat_command", [sender, raw, res])

static func _gamemode_of(tok: String) -> StringName:
	match tok.to_lower():
		"survival", "s", "0":
			return &"survival"
		"creative", "c", "1":
			return &"creative"
	return &""

static func _named_time(tok: String) -> int:
	var low := tok.to_lower()
	var phases: Dictionary = {}
	var pv: Variant = _Rule.value(&"day_phases")
	if pv is Dictionary:
		phases = pv
	match low:
		"day":
			return 1000
		"noon":
			return 6 * 1000
		"night":
			return int(phases.get("night_start", (15 - 2) * 1000))
		"midnight":
			return (16 + 2) * 1000
	return -1

static func _ns_id(tok: String) -> StringName:
	if tok.contains(":"):
		return StringName(tok)
	return StringName("minecraft:" + tok)

static func _need_player(sender, res: Dictionary) -> bool:
	if sender == null or not is_instance_valid(sender):
		res["message"] = "无目标玩家"
		return false
	return true

static func _base_pos(sender) -> Vector3:
	if sender == null or not is_instance_valid(sender):
		return Vector3.ZERO
	var gp: Vector3 = sender.global_position
	return gp

static func _coord3(args: Array[String], base: Vector3, res: Dictionary, at: int) -> Variant:
	var cx: Dictionary = parse_coord(args[at], base.x)
	if not bool(cx["ok"]):
		res["message"] = "坐标无效 %s" % args[at]
		return null
	var cy: Dictionary = parse_coord(args[at + 1], base.y)
	if not bool(cy["ok"]):
		res["message"] = "坐标无效 %s" % args[at + 1]
		return null
	var cz: Dictionary = parse_coord(args[at + 2], base.z)
	if not bool(cz["ok"]):
		res["message"] = "坐标无效 %s" % args[at + 2]
		return null
	return Vector3(float(cx["value"]), float(cy["value"]), float(cz["value"]))

static func _cmd_gamemode(args: Array[String], sender) -> Dictionary:
	if args.size() != 1:
		return _out(false, "用法 /gamemode <survival|creative|s|c|0|1>", null)
	var mode := _gamemode_of(args[0])
	if mode == &"":
		return _out(false, "未知模式 %s" % args[0], null)
	var res := _out(false, "", null)
	if not _need_player(sender, res):
		return res
	Mc.events.emit(&"mc:set_gamemode", [sender, mode])
	res["ok"] = true
	res["message"] = "游戏模式 %s" % String(mode)
	res["data"] = mode
	return res

static func _cmd_tp(args: Array[String], sender) -> Dictionary:
	if args.size() != 3:
		return _out(false, "用法 /tp <x> <y> <z>", null)
	var res := _out(false, "", null)
	if not _need_player(sender, res):
		return res
	var pos_v: Variant = _coord3(args, _base_pos(sender), res, 0)
	if pos_v == null:
		return res
	var pos: Vector3 = pos_v
	sender.teleport(pos)
	res["ok"] = true
	res["message"] = "已传送到 %s" % str(Vector3i(pos))
	res["data"] = pos
	return res

static func _cmd_give(args: Array[String], sender) -> Dictionary:
	if args.is_empty() or args.size() > 2:
		return _out(false, "用法 /give <item_id> [count]", null)
	var res := _out(false, "", null)
	if not _need_player(sender, res):
		return res
	var count := 1
	if args.size() == 2:
		if not args[1].is_valid_int() or int(args[1]) < 1:
			return _out(false, "数量无效 %s" % args[1], null)
		count = mini(int(args[1]), 16 * 4)
	var id := _ns_id(args[0])
	if not Mc.items.has(id):
		return _out(false, "未知物品 %s" % args[0], null)
	var inv: McInventory = sender.inventory
	if inv == null:
		return _out(false, "无背包", null)
	var left: int = inv.add(Mc.items.stack(id, count))
	if left > 0:
		return _out(false, "背包已满，剩余 %d 未入包" % left, left)
	return _out(true, "已给予 %s ×%d" % [String(id), count], count)

static func _cmd_time(args: Array[String], _sender) -> Dictionary:
	if args.is_empty() or args.size() > 2:
		return _out(false, "用法 /time <set|add|query> <值>", null)
	var dt := int(_Rule.value(&"day_ticks"))
	if dt <= 0:
		return _out(false, "昼夜节拍未配置", null)
	match args[0].to_lower():
		"set":
			if args.size() != 2:
				return _out(false, "用法 /time set <day|noon|night|midnight|tick>", null)
			var t := _named_time(args[1])
			if t < 0 and args[1].is_valid_int():
				t = args[1].to_int()
			if t < 0:
				return _out(false, "时间无效 %s" % args[1], null)
			Mc.clock.set_time_of_day(t)
			return _out(true, "时间已设为 %d" % t, t)
		"add":
			if args.size() != 2 or not args[1].is_valid_int():
				return _out(false, "用法 /time add <tick>", null)
			var t := wrapi(int(Mc.clock.time_of_day) + args[1].to_int(), 0, dt)
			Mc.clock.set_time_of_day(t)
			return _out(true, "时间已推进到 %d" % t, t)
		"query":
			if args.size() != 2:
				return _out(false, "用法 /time query <daytime|gametime>", null)
			match args[1].to_lower():
				"daytime":
					var tod := int(Mc.clock.time_of_day)
					return _out(true, "daytime %d" % tod, tod)
				"gametime":
					var gt := int(Mc.clock.tick_count)
					return _out(true, "gametime %d" % gt, gt)
				_:
					return _out(false, "未知查询项 %s" % args[1], null)
	return _out(false, "未知子命令 %s" % args[0], null)

static func _cmd_weather(args: Array[String], _sender) -> Dictionary:
	if args.size() != 1:
		return _out(false, "用法 /weather <clear|rain|thunder>", null)
	var state := StringName(args[0].to_lower())
	if state != &"clear" and state != &"rain" and state != &"thunder":
		return _out(false, "未知天气 %s" % args[0], null)
	Mc.events.emit(&"mc:set_weather", [state])
	return _out(true, "天气已设为 %s" % String(state), state)

static func _cmd_gamerule(args: Array[String], _sender) -> Dictionary:
	if args.is_empty() or args.size() > 2:
		return _out(false, "用法 /gamerule <name> [value]", null)
	var name := StringName(args[0])
	if args.size() == 1:
		var v: Variant = _GameRules.get_rule(name, null)
		if v == null:
			return _out(false, "未知规则 %s" % args[0], null)
		return _out(true, "%s = %s" % [String(name), str(v)], v)
	if not _GameRules.set_rule(name, args[1]):
		return _out(false, "规则设置失败 %s = %s" % [args[0], args[1]], null)
	var cur: Variant = _GameRules.get_rule(name, null)
	return _out(true, "%s = %s" % [String(name), str(cur)], cur)

static func _cmd_kill(args: Array[String], sender) -> Dictionary:
	if not args.is_empty():
		return _out(false, "用法 /kill", null)
	var res := _out(false, "", null)
	if not _need_player(sender, res):
		return res
	var applied: bool = sender.damage(float(1000), {"kind": &"void"})
	res["ok"] = true
	res["message"] = "已处决目标玩家"
	res["data"] = applied
	return res

static func _cmd_clear(args: Array[String], sender) -> Dictionary:
	if args.size() > 1:
		return _out(false, "用法 /clear [item_id]", null)
	var res := _out(false, "", null)
	if not _need_player(sender, res):
		return res
	var inv: McInventory = sender.inventory
	if inv == null:
		return _out(false, "无背包", null)
	var target_id := &""
	if args.size() == 1:
		target_id = _ns_id(args[0])
	var removed := 0
	for i in range(inv.size):
		var st := inv.get_slot(i)
		if st.is_empty():
			continue
		if target_id != &"" and st.item_id != target_id:
			continue
		removed += st.count
		inv.set_slot(i, McStack.new())
	res["ok"] = true
	res["message"] = "已清除 %d 件" % removed
	res["data"] = removed
	return res

static func _cmd_summon(args: Array[String], sender) -> Dictionary:
	if args.is_empty() or args.size() > 4:
		return _out(false, "用法 /summon <entity_id> [x y z]", null)
	var id := _ns_id(args[0])
	var res := _out(false, "", null)
	var base := _base_pos(sender)
	var pos := base
	if args.size() == 4:
		var pos_v: Variant = _coord3(args, base, res, 1)
		if pos_v == null:
			return res
		var np: Vector3 = pos_v
		pos = np
	if Mc.entities == null:
		res["message"] = "实体服务不可用"
		return res
	var ent = Mc.entities.spawn(id, pos)
	if ent == null:
		res["message"] = "生成失败 %s" % String(id)
		return res
	res["ok"] = true
	res["message"] = "已生成 %s" % String(id)
	res["data"] = id
	return res

static func _cmd_setblock(args: Array[String], sender) -> Dictionary:
	if args.size() != 4:
		return _out(false, "用法 /setblock <x> <y> <z> <block_id>", null)
	var res := _out(false, "", null)
	var pos_v: Variant = _coord3(args, _base_pos(sender), res, 0)
	if pos_v == null:
		return res
	var id := _ns_id(args[3])
	if not Mc.blocks.has(id):
		res["message"] = "未知方块 %s" % args[3]
		return res
	var pos: Vector3 = pos_v
	var cell := Vector3i(floori(pos.x), floori(pos.y), floori(pos.z))
	if Mc.world == null or not Mc.world.edit(cell, Mc.blocks.state(id), &"pack"):
		res["message"] = "放置失败 %s" % str(cell)
		return res
	res["ok"] = true
	res["message"] = "已放置 %s @ %s" % [String(id), str(cell)]
	res["data"] = cell
	return res

static func _cmd_fill(args: Array[String], sender) -> Dictionary:
	if args.size() != 3 + 3 + 1:
		return _out(false, "用法 /fill <x1> <y1> <z1> <x2> <y2> <z2> <block_id>", null)
	var res := _out(false, "", null)
	var base := _base_pos(sender)
	var a_v: Variant = _coord3(args, base, res, 0)
	if a_v == null:
		return res
	var b_v: Variant = _coord3(args, base, res, 3)
	if b_v == null:
		return res
	var pa: Vector3 = a_v
	var pb: Vector3 = b_v
	var id := _ns_id(args[6])
	if not Mc.blocks.has(id):
		res["message"] = "未知方块 %s" % args[6]
		return res
	var mn := Vector3i(floori(minf(pa.x, pb.x)), floori(minf(pa.y, pb.y)), floori(minf(pa.z, pb.z)))
	var mx := Vector3i(floori(maxf(pa.x, pb.x)), floori(maxf(pa.y, pb.y)), floori(maxf(pa.z, pb.z)))
	var sz := mx - mn + Vector3i(1, 1, 1)
	var volume := sz.x * sz.y * sz.z
	if volume > 16 * 16 * 16:
		res["message"] = "体积超限 %d（上限 %d）" % [volume, 16 * 16 * 16]
		return res
	if Mc.world == null:
		res["message"] = "世界不可用"
		return res
	var n: int = Mc.world.fill(mn, sz, Mc.blocks.state(id))
	res["ok"] = true
	res["message"] = "已填充 %d 格" % n
	res["data"] = n
	return res

static func _cmd_seed(_args: Array[String], _sender) -> Dictionary:
	if Mc.world == null:
		return _out(false, "世界不可用", null)
	var s: int = Mc.world.seed
	return _out(true, "Seed: %d" % s, s)
