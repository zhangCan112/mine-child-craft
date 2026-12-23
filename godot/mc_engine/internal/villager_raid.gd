extends RefCounted

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Ops := preload("res://mc_engine/internal/container_ops.gd")

const _Topo := preload("res://mc_engine/internal/world_topology.gd")

const _LEVEL_XP: Array = [0, 8 + 2, 60 + 8 + 2, 15 * (8 + 2), 15 * 16 + 8 + 2]
const _HERO_ID := &"minecraft:hero_of_the_village"
const _HERO_TICKS := 1000 * 16 * 3

static func trades_for(profession: StringName, level: int) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	var table_v: Variant = Rule.value(&"villager_trades")
	if not (table_v is Dictionary):
		return out
	var prof_v: Variant = (table_v as Dictionary).get(String(profession), null)
	if not (prof_v is Dictionary):
		return out
	var lv_v: Variant = (prof_v as Dictionary).get(str(level), null)
	if not (lv_v is Array):
		return out
	for t_v: Variant in lv_v:
		if t_v is Dictionary:
			out.append(t_v as Dictionary)
	return out

static func execute_trade(player: McPlayer, villager: McEntity, trade_idx: int) -> Dictionary:
	if player == null or villager == null or villager.def == null:
		return {"ok": false, "reason": "invalid"}
	var trades := trades_for(_profession(villager), _level(villager))
	if trade_idx < 0 or trade_idx >= trades.size():
		return {"ok": false, "reason": "no_trade"}
	var trade := trades[trade_idx]
	var uses := _uses(villager)
	if uses >= int(trade.get("max_uses", 1)):
		return {"ok": false, "reason": "max_uses"}
	var buy_v: Variant = trade.get("buy", null)
	var sell_v: Variant = trade.get("sell", null)
	if not (buy_v is Array) or not (sell_v is Array) \
			or (buy_v as Array).size() < 2 or (sell_v as Array).size() < 2:
		return {"ok": false, "reason": "bad_trade"}
	var buy: Array = buy_v
	var sell: Array = sell_v
	var buy_id := StringName(String(buy[0]))
	var sell_id := StringName(String(sell[0]))
	var sell_n := int(sell[1])
	var buy_n := int(buy[1]) - _hero_discount(player, int(buy[1]))
	if buy_n < 1:
		buy_n = 1
	var inv := player.inventory
	if inv.count_of(buy_id) < buy_n:
		return {"ok": false, "reason": "missing_buy"}
	if _Ops.room_for(inv, sell_id, sell_n, {}) < sell_n:
		return {"ok": false, "reason": "no_room"}
	if inv.remove(buy_id, buy_n) != buy_n:
		return {"ok": false, "reason": "missing_buy"}
	if inv.add(Mc.items.stack(sell_id, sell_n)) > 0:
		return {"ok": false, "reason": "no_room"}
	var xp := int(villager.data.get("trade_xp", 0)) + maxi(int(trade.get("xp", 0)), 0)
	var uses_now := uses + 1
	villager.data["trade_uses"] = uses_now
	villager.data["trade_xp"] = xp
	villager.data["level"] = _level_up(_level(villager), xp)
	return {"ok": true, "uses": uses_now, "xp": xp, "level": int(villager.data["level"])}

static func restock(villager: McEntity) -> void:
	if villager == null:
		return
	villager.data["trade_uses"] = 0

static func start_raid(center: Vector3i, bad_omen_level: int) -> Dictionary:
	var participants: Array = []
	if Mc.game != null:
		var p := Mc.game.player
		if p != null and is_instance_valid(p) and p.health > 0:
			participants.append(p)
	var raid := {
		"center": center,
		"bad_omen": maxi(bad_omen_level, 1),
		"wave": 0,
		"wave_total": _waves().size(),
		"raiders": [],
		"participants": participants,
		"villager_total": _count_villagers(center),
		"active": true,
		"victory": false,
		"defeat": false,
	}
	_spawn_wave(raid)
	return raid

static func step_raid(raid: Dictionary) -> Dictionary:
	if raid.is_empty() or not bool(raid.get("active", false)):
		return raid
	_prune_raid(raid)
	if int(raid.get("villager_total", 0)) > 0 \
			and _count_villagers(_center_of(raid)) == 0:
		raid["active"] = false
		raid["defeat"] = true
		return raid
	if not (raid.get("raiders", []) as Array).is_empty():
		return raid
	var next := int(raid.get("wave", 0)) + 1
	if next >= int(raid.get("wave_total", 0)):
		raid["active"] = false
		raid["victory"] = true
		_award_hero(raid)
		return raid
	raid["wave"] = next
	_spawn_wave(raid)
	return raid

static func _profession(villager: McEntity) -> StringName:
	var v: Variant = villager.data.get("profession", "farmer")
	return StringName(String(v))

static func _level(villager: McEntity) -> int:
	return clampi(int(villager.data.get("level", 1)), 1, _LEVEL_XP.size())

static func level_progress(villager) -> float:
	var lv := _level(villager)
	if lv >= _LEVEL_XP.size():
		return 1.0
	var lo := int(_LEVEL_XP[lv - 1])
	return clampf(float(int(villager.data.get("trade_xp", 0)) - lo) / float(int(_LEVEL_XP[lv]) - lo), float(0), 1.0)

static func _uses(villager: McEntity) -> int:
	return maxi(int(villager.data.get("trade_uses", 0)), 0)

static func _level_up(level: int, xp: int) -> int:
	var lv := level
	while lv < _LEVEL_XP.size() and xp >= int(_LEVEL_XP[lv]):
		lv += 1
	return lv

static func _hero_discount(player: McPlayer, price: int) -> int:
	for eff_v: Variant in player.get_effects():
		if not (eff_v is Dictionary):
			continue
		var eff := eff_v as Dictionary
		if StringName(String(eff.get("id", ""))) != _HERO_ID:
			continue
		var table_v: Variant = Rule.value(&"status_effects")
		if not (table_v is Dictionary):
			return 0
		var def_v: Variant = (table_v as Dictionary).get(String(_HERO_ID), null)
		if not (def_v is Dictionary):
			return 0
		return int(floor(float(price) * float((def_v as Dictionary).get("trade_discount", 0))))
	return 0

static func _waves() -> Array:
	var v: Variant = Rule.value(&"raid_waves")
	if v is Array:
		return v
	return []

static func _spawn_wave(raid: Dictionary) -> void:
	var wave_idx := int(raid.get("wave", 0))
	var waves := _waves()
	if wave_idx < 0 or wave_idx >= waves.size():
		return
	var wave_v: Variant = waves[wave_idx]
	if not (wave_v is Array):
		return
	var raiders: Array = raid.get("raiders", [])
	var bonus := int(raid.get("bad_omen", 1)) - 1
	var idx := raiders.size()
	for entry_v: Variant in wave_v:
		if not (entry_v is Dictionary):
			continue
		var entry := entry_v as Dictionary
		var id := StringName(String(entry.get("id", "")))
		var n := maxi(int(entry.get("count", 0)) + bonus, 0)
		for i in n:
			var mob := Mc.entities.spawn(id, _spawn_pos(_center_of(raid), idx), {"raider": true})
			idx += 1
			if mob != null:
				raiders.append(mob)
	raid["raiders"] = raiders

static func _spawn_pos(center: Vector3i, idx: int) -> Vector3:
	var angle := TAU * float(idx % 16) / float(16)
	var ring := Vector3(cos(angle), 0, sin(angle)) * float(6)
	var pos := Vector3(center) + Vector3(0.5, 1, 0.5) + ring
	var cell := Vector3i(pos.floor())
	if not Mc.world.is_loaded(Mc.world.chunk_of(cell)):
		return pos
	var y := _surface_y(cell.x, cell.z)
	if y > _Topo._MIN_Y:
		pos.y = float(y + 1)
	return pos

static func _surface_y(x: int, z: int) -> int:
	var y := _Topo._MIN_Y + _Topo._WORLD_H - 1
	while y > _Topo._MIN_Y:
		var st: McBlockState = Mc.world.get_block(Vector3i(x, y, z))
		if st != null and not st.is_air():
			return y
		y -= 1
	return _Topo._MIN_Y - 1

static func _prune_raid(raid: Dictionary) -> void:
	var keep: Array = []
	for v: Variant in raid.get("raiders", []):
		if v == null or not is_instance_valid(v) or not (v is McEntity):
			continue
		var mob: McEntity = v
		if mob.health <= 0:
			continue
		keep.append(mob)
	raid["raiders"] = keep

static func _center_of(raid: Dictionary) -> Vector3i:
	var v: Variant = raid.get("center", Vector3i.ZERO)
	return v if v is Vector3i else Vector3i.ZERO

static func is_villager(mob: McEntity) -> bool:
	if mob == null or not is_instance_valid(mob) or mob.def == null or mob.health <= 0:
		return false
	var eid := String(mob.def.id)
	return eid.ends_with("villager") and not eid.contains("zombie")

static func nearest_villager(at: Vector3, radius: float) -> McEntity:
	var best: McEntity = null
	var best_d := radius
	for mob in Mc.entities.all():
		if not is_villager(mob):
			continue
		var d: float = mob.global_position.distance_to(at)
		if d > best_d:
			continue
		best_d = d
		best = mob
	return best

static func _count_villagers(center: Vector3i) -> int:
	var n := 0
	var origin := Vector3(center) + Vector3(0.5, 1, 0.5)
	for mob in Mc.entities.all():
		if not is_villager(mob):
			continue
		if mob.global_position.distance_to(origin) > float(60):
			continue
		n += 1
	return n

static func _award_hero(raid: Dictionary) -> void:
	for v: Variant in raid.get("participants", []):
		if v == null or not is_instance_valid(v) or not (v is McPlayer):
			continue
		var p: McPlayer = v
		if p.health <= 0:
			continue
		p.add_effect(_HERO_ID, _HERO_TICKS, 0)
