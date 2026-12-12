extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _OBSIDIAN: StringName = &"minecraft:obsidian"

static func detect_nether_frame(inner_pos: Vector3i, axis: StringName) -> Dictionary:
	if axis != &"x" and axis != &"z":
		return {"ok": false}
	var min_w := int(_Rule.value(&"portal_min_width"))
	var min_h := int(_Rule.value(&"portal_min_height"))
	var max_s := int(_Rule.value(&"portal_max_size"))
	if min_w <= 0 or min_h <= 0 or max_s <= 0:
		return {"ok": false}
	var cap := max_s - 2
	if cap < 1:
		return {"ok": false}
	var lo := _scan_flat(inner_pos, axis, -1, cap)
	var hi := _scan_flat(inner_pos, axis, 1, cap)
	var bottom := _scan_up(inner_pos, -1, cap)
	var top := _scan_up(inner_pos, 1, cap)
	for v in range(lo, hi + 1):
		for y in range(bottom, top + 1):
			if not _is_air(Mc.world.get_block(_cell(inner_pos, axis, v, y))):
				return {"ok": false}
	var tags: Array = _immovable_tags()
	if not _edge_ok(inner_pos, axis, lo, hi, bottom, top, tags):
		return {"ok": false}
	var iw: int = hi - lo + 1
	var ih: int = top - bottom + 1
	if iw < min_w - 2 or iw > cap or ih < min_h - 2 or ih > cap:
		return {"ok": false}
	var min_p: Vector3i
	var max_p: Vector3i
	if axis == &"x":
		min_p = Vector3i(lo - 1, bottom - 1, inner_pos.z)
		max_p = Vector3i(hi + 1, top + 1, inner_pos.z)
	else:
		min_p = Vector3i(inner_pos.x, bottom - 1, lo - 1)
		max_p = Vector3i(inner_pos.x, top + 1, hi + 1)
	return {"ok": true, "min": min_p, "max": max_p, "width": iw + 2, "height": ih + 2,
		"axis": axis}

static func map_nether_pos(pos: Vector3, from_layer: StringName, to_layer: StringName) -> Vector3:
	var scale := float(_Rule.value(&"nether_coord_scale"))
	if scale <= 0:
		return pos
	if from_layer == &"overworld" and to_layer == &"nether":
		return Vector3(pos.x / scale, pos.y, pos.z / scale)
	if from_layer == &"nether" and to_layer == &"overworld":
		return Vector3(pos.x * scale, pos.y, pos.z * scale)
	return pos

static func is_end_portal_ready(center: Vector3i) -> bool:
	for dx in range(-2, 3):
		for dz in range(-2, 3):
			var on_x: bool = absi(dx) == 2
			var on_z: bool = absi(dz) == 2
			if on_x == on_z:
				continue
			var pos := center + Vector3i(dx, 0, dz)
			var st: McBlockState = Mc.world.get_block(pos)
			if _is_air(st):
				return false
			var data: Dictionary = Mc.world.get_block_data(pos)
			var eye_v: Variant = data.get("eye", st.get_prop(&"eye"))
			if not (eye_v is bool and bool(eye_v)):
				return false
	return true

static func travel(player: McPlayer, target_layer: StringName, target_pos: Vector3) -> bool:
	if player == null or Mc.world == null:
		return false
	if not Mc.world.switch_layer(target_layer):
		return false
	player.teleport(target_pos)
	return true

static func _cell(inner_pos: Vector3i, axis: StringName, v: int, y: int) -> Vector3i:
	if axis == &"x":
		return Vector3i(v, y, inner_pos.z)
	return Vector3i(inner_pos.x, y, v)

static func _scan_flat(inner_pos: Vector3i, axis: StringName, dir: int, cap: int) -> int:
	var cur: int = inner_pos.x if axis == &"x" else inner_pos.z
	for i in range(1, cap + 1):
		var v: int = cur + dir * i
		if not _is_air(Mc.world.get_block(_cell(inner_pos, axis, v, inner_pos.y))):
			return cur + dir * (i - 1)
	return cur + dir * cap

static func _scan_up(inner_pos: Vector3i, dir: int, cap: int) -> int:
	for i in range(1, cap + 1):
		var y: int = inner_pos.y + dir * i
		if not _is_air(Mc.world.get_block(Vector3i(inner_pos.x, y, inner_pos.z))):
			return inner_pos.y + dir * (i - 1)
	return inner_pos.y + dir * cap

static func _edge_ok(inner_pos: Vector3i, axis: StringName, lo: int, hi: int, bottom: int,
		top: int, tags: Array) -> bool:
	for v in range(lo, hi + 1):
		if not _is_frame(Mc.world.get_block(_cell(inner_pos, axis, v, bottom - 1)), tags):
			return false
		if not _is_frame(Mc.world.get_block(_cell(inner_pos, axis, v, top + 1)), tags):
			return false
	for y in range(bottom, top + 1):
		if not _is_frame(Mc.world.get_block(_cell(inner_pos, axis, lo - 1, y)), tags):
			return false
		if not _is_frame(Mc.world.get_block(_cell(inner_pos, axis, hi + 1, y)), tags):
			return false
	return true

static func _immovable_tags() -> Array:
	var v: Variant = _Rule.value(&"piston_immovable_tags")
	return v if v is Array else []

static func _is_air(st: McBlockState) -> bool:
	return st == null or st.is_air()

static func _is_frame(st: McBlockState, tags: Array) -> bool:
	if _is_air(st):
		return false
	if st.def_id == _OBSIDIAN:
		return true
	var d := st.def()
	if d == null:
		return false
	for t_v: Variant in tags:
		if d.tags.has(StringName(String(t_v))):
			return true
	return false
