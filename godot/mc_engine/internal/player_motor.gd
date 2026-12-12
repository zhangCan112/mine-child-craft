extends RefCounted

static func pre_move(v: Vector3, input: Dictionary, rules: Dictionary, on_floor: bool, jump_cooldown_left: int) -> Vector3:
	if input.get("flying", false) or input.get("in_water", false):
		return v
	if on_floor and input.get("jump", false) and jump_cooldown_left == 0:
		v.y = float(rules.get("jump_velocity", 0))
	return v

static func post_tick(v: Vector3, input: Dictionary, rules: Dictionary, on_floor: bool) -> Vector3:
	if input.get("flying", false):
		var fv: float = float(rules.get("creative_fly_vertical_speed", 0))
		var fdrag: float = float(rules.get("creative_fly_drag", 1.0))
		var up := 0.0
		if input.get("jump", false):
			up = fv
		elif input.get("sneak", false):
			up = -fv
		v.y = clampf((v.y + up) * fdrag, -fv, fv)
		var faccel: float = float(rules.get("creative_fly_speed", 0)) * (1.0 - fdrag)
		var fwish: Vector2 = input.get("wish_world", Vector2.ZERO)
		v.x = v.x * fdrag + fwish.x * faccel
		v.z = v.z * fdrag + fwish.y * faccel
		return v
	if input.get("in_water", false):
		var wup: float = float(rules.get("water_swim_up", 0))
		var wdrag_v: float = float(rules.get("water_drag", 1.0))
		var wup_v := wup if input.get("jump", false) else 0.0
		v.y = (v.y + wup_v) * wdrag_v - float(rules.get("water_gravity", 0))
		if v.y > 0 and input.get("hit_ceiling", false):
			v.y = 0
		var wdrag_h: float = float(rules.get(
			"water_sprint_drag" if input.get("sprint", false) else "water_drag", 1.0))
		var waccel: float = float(rules.get("water_accel", 0))
		var wwish: Vector2 = input.get("wish_world", Vector2.ZERO)
		v.x = v.x * wdrag_h + wwish.x * waccel
		v.z = v.z * wdrag_h + wwish.y * waccel
		return v
	var g: float = float(rules.get("gravity", 0))
	var vdrag: float = float(rules.get("vertical_drag", 1.0))
	v.y = (v.y - g) * vdrag
	if v.y > 0 and input.get("hit_ceiling", false):
		v.y = 0
	var accel: float = float(rules.get("ground_accel" if on_floor else "air_accel", 0))
	if input.get("sprint", false):
		accel *= float(rules.get("sprint_mult", 1.0))
	if input.get("sneak", false):
		accel *= float(rules.get("sneak_mult", 1.0))
	var drag: float = float(rules.get("ground_drag" if on_floor else "air_drag", 1.0))
	var wish: Vector2 = input.get("wish_world", Vector2.ZERO)
	v.x = v.x * drag + wish.x * accel
	v.z = v.z * drag + wish.y * accel
	return v

static func horizontal(wish: Vector2, yaw: float) -> Vector3:
	var moved := Basis(Vector3.UP, yaw) * Vector3(wish.x, 0, -wish.y)
	moved.y = 0
	return moved
