extends RefCounted

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _PHASE_TICKS := 60
const _CRYSTAL_BLAST := 8 + 2
const _WITHER_INVULN_TICKS := 20 * (8 + 3)

static func step_glide(vel: Vector3, pitch: float, yaw: float, rules: Dictionary) -> Vector3:
	var drag := float(rules.get("elytra_glide_drag", 0))
	var lift := float(rules.get("elytra_lift_factor", 0))
	if drag <= 0:
		return vel
	var out := vel * drag
	var dive := clampf(-pitch, 0, 1.0)
	var rise := clampf(pitch, 0, 1.0)
	if dive > 0:
		var forward := Vector3(-sin(yaw), 0, -cos(yaw))
		out += forward * (lift * dive * maxf(-vel.y, 0))
	elif rise > 0:
		out.y += lift * rise * Vector2(out.x, out.z).length()
	return out

static func apply_firework_boost(vel: Vector3, look_dir: Vector3, rules: Dictionary) -> Vector3:
	var boost := float(rules.get("elytra_firework_boost", 0))
	if boost <= 0:
		return vel
	var dir := look_dir
	if dir.length() > 0:
		dir = dir.normalized()
	return vel + dir * boost

static func create_dragon(center: Vector3, crystal_positions: Array[Vector3]) -> Dictionary:
	var max_hp := float(Rule.value(&"dragon_max_health"))
	var crystals: Array[Vector3] = []
	crystals.assign(crystal_positions)
	var bound: Variant = null
	if not crystals.is_empty():
		bound = crystals[0]
	return {
		"center": center,
		"max_hp": max_hp,
		"hp": max_hp,
		"phase": &"circling",
		"phase_ticks": 0,
		"crystals": crystals,
		"bound_crystal": bound,
		"portal_open": false,
		"dead": false,
	}

static func step_dragon(state: Dictionary, target_pos: Vector3) -> Dictionary:
	if bool(state.get("dead", false)):
		return state
	state["target"] = target_pos
	var crystals: Array = state.get("crystals", [])
	if not crystals.is_empty():
		state["hp"] = minf(float(state.get("hp", 0)) \
			+ float(Rule.value(&"dragon_crystal_heal_per_tick")),
			float(state.get("max_hp", 0)))
	var ticks := int(state.get("phase_ticks", 0)) + 1
	if ticks >= _PHASE_TICKS:
		ticks = 0
		_advance_phase(state, target_pos)
	state["phase_ticks"] = ticks
	return state

static func destroy_crystal(state: Dictionary, idx: int) -> Dictionary:
	var crystals: Array = state.get("crystals", [])
	if idx < 0 or idx >= crystals.size():
		return state
	var pos: Vector3 = crystals[idx]
	crystals.remove_at(idx)
	var bound: Variant = state.get("bound_crystal", null)
	if bound is Vector3 and pos == bound:
		state["bound_crystal"] = null
		damage_dragon(state, float(_CRYSTAL_BLAST))
	return state

static func damage_dragon(state: Dictionary, amount: float) -> Dictionary:
	if bool(state.get("dead", false)):
		return state
	var hp := float(state.get("hp", 0)) - amount
	if hp <= 0:
		hp = 0
		state["dead"] = true
		state["portal_open"] = true
		state["egg_pos"] = Vector3(state.get("center", Vector3.ZERO)) + Vector3(0, 4, 0)
	state["hp"] = hp
	return state

static func detect_wither_pattern(base_pos: Vector3i, soul_id: StringName, skull_id: StringName) -> Array[Vector3i]:
	var none: Array[Vector3i] = []
	for axis: Vector3i in [Vector3i(1, 0, 0), Vector3i(0, 0, 1)]:
		var cells := _wither_cells(base_pos, axis)
		if _cells_match(cells, soul_id, skull_id):
			return cells
	return none

static func create_wither() -> Dictionary:
	var max_hp := float(Rule.value(&"wither_max_health"))
	return {
		"max_hp": max_hp,
		"hp": max_hp,
		"invuln_ticks": _WITHER_INVULN_TICKS,
		"armored": false,
		"dead": false,
	}

static func step_wither(state: Dictionary) -> Dictionary:
	if bool(state.get("dead", false)):
		return state
	var invuln := int(state.get("invuln_ticks", 0))
	if invuln > 0:
		invuln -= 1
		state["invuln_ticks"] = invuln
		if invuln <= 0:
			state["spawn_boom"] = true
		return state
	var max_hp := float(state.get("max_hp", 0))
	state["hp"] = minf(float(state.get("hp", 0)) \
		+ float(Rule.value(&"wither_regen_per_tick")), max_hp)
	if float(state["hp"]) <= max_hp * 0.5:
		state["armored"] = true
	return state

static func damage_wither(state: Dictionary, amount: float, is_projectile: bool) -> Dictionary:
	var hp := float(state.get("hp", 0))
	if bool(state.get("dead", false)) or int(state.get("invuln_ticks", 0)) > 0 \
			or (bool(state.get("armored", false)) and is_projectile):
		return {"dealt": 0, "hp": hp}
	hp -= amount
	if hp <= 0:
		hp = 0
		state["dead"] = true
	state["hp"] = hp
	return {"dealt": amount, "hp": hp}

static func _advance_phase(state: Dictionary, target_pos: Vector3) -> void:
	var phase := StringName(String(state.get("phase", &"circling")))
	var next := &"circling"
	if phase == &"circling":
		next = &"strafing"
	elif phase == &"strafing":
		next = &"perching"
	state["phase"] = next
	if next == &"perching":
		state["center"] = target_pos

static func _wither_cells(base_pos: Vector3i, axis: Vector3i) -> Array[Vector3i]:
	var up := Vector3i(0, 1, 0)
	var out: Array[Vector3i] = [base_pos, base_pos + axis, base_pos + axis * 2,
		base_pos + up + axis, base_pos + up, base_pos + up * 2 + axis,
		base_pos + up + axis * 2]
	return out

static func _cells_match(cells: Array[Vector3i], soul_id: StringName, skull_id: StringName) -> bool:
	for i in cells.size():
		var want := soul_id
		if i >= 4:
			want = skull_id
		if Mc.world.get_block(cells[i]).def_id != want:
			return false
	return true
