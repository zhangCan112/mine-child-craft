extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Section := preload("res://mc_engine/internal/section.gd")

const _STEP := 0.5
const _RES_PASS: float = -1

static func explode(world, center: Vector3, power: float, source: Node = null) -> void:
	var radius := 2.0 * power
	var cutoff := float(_Rule.value(&"explosion_resist_cutoff"))
	if radius <= 0.0 or cutoff <= 0.0:
		return
	_destroy_blocks(world, center, radius, cutoff)
	_damage_entities(center, radius, source)
	Mc.events.emit(&"explosion", [center, power])

static func _cell_resist(world, cell: Vector3i, cache: Dictionary) -> float:
	var cached: Variant = cache.get(cell)
	if cached != null:
		return float(cached)
	var st = world.get_block(cell)
	var res: float = _RES_PASS
	if st != null and not st.is_air():
		var d = st.def()
		if d != null and not d.is_fluid:
			res = float(d.blast_resistance)
	cache[cell] = res
	return res

static func _destroy_blocks(world, center: Vector3, radius: float, cutoff: float) -> void:
	world._ensure_rng()
	var rng: RandomNumberGenerator = world._rng
	var c := Vector3i(floori(center.x), floori(center.y), floori(center.z))
	var ir := ceili(radius)
	var r_sq := radius * radius
	var res_cache: Dictionary = {}
	for dx in range(-ir, ir + 1):
		var tx: float = float(c.x + dx) + 0.5
		var ddx: float = tx - center.x
		var ddx2: float = ddx * ddx
		if ddx2 > r_sq:
			continue
		for dy in range(-ir, ir + 1):
			var ty: float = float(c.y + dy) + 0.5
			var ddy: float = ty - center.y
			var ddxy2: float = ddx2 + ddy * ddy
			if ddxy2 > r_sq:
				continue
			for dz in range(-ir, ir + 1):
				var tz: float = float(c.z + dz) + 0.5
				var ddz: float = tz - center.z
				var d2: float = ddxy2 + ddz * ddz
				if d2 > r_sq:
					continue
				var tgt := Vector3i(c.x + dx, c.y + dy, c.z + dz)
				var tr := _cell_resist(world, tgt, res_cache)
				if tr < 0.0 or tr >= cutoff:
					continue
				_ray_destroy(world, center, Vector3(tx, ty, tz), tgt, sqrt(d2), radius, cutoff, rng, res_cache)

static func _ray_destroy(world, center: Vector3, target: Vector3, tgt: Vector3i, dist: float,
		radius: float, cutoff: float, rng: RandomNumberGenerator, res_cache: Dictionary) -> void:
	if dist < 0.01:
		return
	var inv_d: float = 1.0 / dist
	var dir_x: float = (target.x - center.x) * inv_d
	var dir_y: float = (target.y - center.y) * inv_d
	var dir_z: float = (target.z - center.z) * inv_d
	var steps := ceili(dist / _STEP)
	var intensity := radius
	var last_x: int = 1 << 28
	var last_y: int = 0
	var last_z: int = 1 << 28
	for i in range(1, steps + 1):
		var s_d: float = minf(float(i) * _STEP, dist)
		var cx: int = floori(center.x + dir_x * s_d)
		var cy: int = floori(center.y + dir_y * s_d)
		var cz: int = floori(center.z + dir_z * s_d)
		if cx == last_x and cy == last_y and cz == last_z:
			continue
		last_x = cx
		last_y = cy
		last_z = cz
		intensity -= 0.3 + 0.3 * rng.randf()
		if intensity <= 0.0:
			return
		var br: float = _cell_resist(world, Vector3i(cx, cy, cz), res_cache)
		if br < 0.0:
			continue
		if br >= cutoff:
			return
		intensity -= (br + 0.3) * 0.3
		if intensity <= 0.0:
			return
	if world.edit(tgt, _Section._AIR, &"explosion"):
		res_cache[tgt] = _RES_PASS

static func _damage_entities(center: Vector3, radius: float, source: Node) -> void:
	var table_v: Variant = _Rule.value(&"explosion_damage")
	var table: Dictionary = table_v if table_v is Dictionary else {}
	var base := float(table.get("base", 0.0))
	var mult := float(table.get("mult", 0.0))
	var add := float(table.get("add", 0.0))
	var knock := float(_Rule.value(&"explosion_knockback"))
	var occl := float(_Rule.value(&"explosion_occlusion_mult"))
	var diff := float(_Rule.value(&"difficulty_scale"))
	for t_v in Mc.entities.overlap(center, radius,
			McEntities.LAYER_PLAYER | McEntities.LAYER_ENTITY):
		var t := t_v as Node3D
		if t == null or not is_instance_valid(t):
			continue
		if t == source:
			continue
		var d := center.distance_to(t.global_position)
		var f := clampf(1.0 - d / radius, 0.0, 1.0)
		if f <= 0.0:
			continue
		var dir := (t.global_position - center) / maxf(d, 0.01)
		var aim := t.global_position + Vector3(0, 0.5, 0)
		var adir := (aim - center).normalized()
		var origin := _clear_origin(center, adir)
		var hit := Mc.world.raycast(origin, adir, origin.distance_to(aim))
		if hit.hit_kind == &"block":
			f *= occl
		if f <= 0.0:
			continue
		if t.has_method("damage"):
			var dmg := (((f * f) + f) * 0.5) * base * mult + add
			if dmg > 0.0:
				t.call("damage", dmg * diff, {"kind": &"explosion", "attacker": source})
		if knock > 0.0 and t.has_method("knockback"):
			t.call("knockback", dir * f * knock)

static func _clear_origin(center: Vector3, dir: Vector3) -> Vector3:
	var c0 := Vector3i(floori(center.x), floori(center.y), floori(center.z))
	var probe := Mc.world.raycast(center, dir, 0.01)
	if probe.hit_kind != &"block":
		return center
	for k in range(4):
		var o := center + dir * (_STEP * float(k + 1))
		var ck := Vector3i(floori(o.x), floori(o.y), floori(o.z))
		if ck != c0:
			return o
	return center
