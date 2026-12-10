extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Section := preload("res://mc_engine/internal/section.gd")

const _STEP := 0.5

static func explode(world, center: Vector3, power: float, source: Node = null) -> void:
	var radius := 2.0 * power
	var cutoff := float(_Rule.value(&"explosion_resist_cutoff"))
	if radius <= 0.0 or cutoff <= 0.0:
		return
	_destroy_blocks(world, center, radius, cutoff)
	_damage_entities(center, radius, source)
	Mc.events.emit(&"explosion", [center, power])

static func _destroy_blocks(world, center: Vector3, radius: float, cutoff: float) -> void:
	world._ensure_rng()
	var rng: RandomNumberGenerator = world._rng
	var c := Vector3i(floori(center.x), floori(center.y), floori(center.z))
	var ir := ceili(radius)
	for dx in range(-ir, ir + 1):
		for dy in range(-ir, ir + 1):
			for dz in range(-ir, ir + 1):
				var cell := c + Vector3i(dx, dy, dz)
				var target := Vector3(cell) + Vector3(0.5, 0.5, 0.5)
				if center.distance_to(target) > radius:
					continue
				_ray_destroy(world, center, target, radius, cutoff, rng)

static func _ray_destroy(world, center: Vector3, target: Vector3, radius: float, cutoff: float,
		rng: RandomNumberGenerator) -> void:
	var to := target - center
	var dist := to.length()
	if dist < 0.01:
		return
	var dir := to / dist
	var steps := ceili(dist / _STEP)
	var intensity := radius
	var last := Vector3i(1 << 28, 0, 1 << 28)
	for i in range(1, steps + 1):
		var p := center + dir * (minf(float(i) * _STEP, dist))
		var cell := Vector3i(floori(p.x), floori(p.y), floori(p.z))
		if cell == last:
			continue
		last = cell
		intensity -= 0.3 + 0.3 * rng.randf()
		if intensity <= 0.0:
			return
		var st = world.get_block(cell)
		if st == null or st.is_air():
			continue
		var d = st.def()
		if d == null or d.is_fluid:
			continue
		if d.blast_resistance >= cutoff:
			return
		intensity -= (d.blast_resistance + 0.3) * 0.3
		if intensity <= 0.0:
			return
	var tgt := Vector3i(floori(target.x), floori(target.y), floori(target.z))
	var ts = world.get_block(tgt)
	if ts == null or ts.is_air():
		return
	var td = ts.def()
	if td == null or td.is_fluid or td.blast_resistance >= cutoff:
		return
	world.edit(tgt, _Section._AIR, &"explosion")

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
			var dmg := ((f * f) + f) * base * mult + add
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
