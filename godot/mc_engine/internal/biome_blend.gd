extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")

static func sample_color(world: McWorld, pos: Vector3i, channel: StringName, fallback: Color) -> Color:
	var colors := _colors()
	if colors.is_empty():
		return fallback
	var r := clampi(int(_Rule.value(&"biome_blend_radius")), 0, 4)
	var ar := 0
	var ag := 0
	var ab := 0
	var n := 0
	for dx in range(-r, r + 1):
		for dz in range(-r, r + 1):
			var b := world.get_biome(pos + Vector3i(dx, 0, dz))
			if b == &"":
				continue
			var rgb := _entry_rgb(colors, b, channel)
			if rgb.is_empty():
				continue
			ar += rgb[0]
			ag += rgb[1]
			ab += rgb[2]
			n += 1
	if n <= 0:
		return fallback
	return Color(float(ar) / float(n) / float(255), float(ag) / float(n) / float(255),
		float(ab) / float(n) / float(255))

static func biome_color(biome: StringName, channel: StringName, fallback: Color) -> Color:
	var colors := _colors()
	if colors.is_empty():
		return fallback
	var rgb := _entry_rgb(colors, biome, channel)
	if rgb.is_empty():
		return fallback
	return Color8(rgb[0], rgb[1], rgb[2])

static func section_tint_color(world: McWorld, cx: int, cz: int, y: int, channel: StringName,
		fallback: Color) -> Color:
	return sample_color(world, Vector3i((cx << 4) + 8, y, (cz << 4) + 8), channel, fallback)

static func for_window_cells(world: McWorld, c: Vector2i, sy: int, r: int, visit: Callable) -> void:
	var span: int = 4 + 2 * r
	var y: int = sy * _Topo._SECTION + _Topo._MIN_Y + (_Topo._SECTION >> 1)
	for lz in range(span):
		var gz: int = c.y * 4 + (lz - r)
		for lx in range(span):
			var gx: int = c.x * 4 + (lx - r)
			var b: StringName = world.get_biome(Vector3i(gx * 4 + 2, y, gz * 4 + 2))
			if b != &"":
				visit.call(b)

static func window_color(world: McWorld, c: Vector2i, sy: int, channel: StringName, fallback: Color) -> Color:
	if _colors().is_empty():
		return fallback
	var r := clampi(int(_Rule.value(&"biome_blend_radius")), 0, 4)
	var acc := PackedInt32Array([0, 0, 0, 0])
	for_window_cells(world, c, sy, r, func(b: StringName) -> void:
		var rgb := _entry_rgb(_colors(), b, channel)
		if rgb.size() >= 3:
			acc[0] += rgb[0]
			acc[1] += rgb[1]
			acc[2] += rgb[2]
			acc[3] += 1)
	if acc[3] <= 0:
		return fallback
	var inv := float(acc[3]) * float(255)
	return Color(float(acc[0]) / inv, float(acc[1]) / inv, float(acc[2]) / inv)

static func _colors() -> Dictionary:
	var v: Variant = _Rule.value(&"biome_colors")
	if v is Dictionary:
		return v
	return {}

static func _entry_rgb(colors: Dictionary, biome: StringName, channel: StringName) -> PackedInt32Array:
	var entry_v: Variant = colors.get(biome)
	if entry_v == null:
		entry_v = colors.get(String(biome))
	if not (entry_v is Dictionary):
		return PackedInt32Array()
	var ch_v: Variant = (entry_v as Dictionary).get(channel)
	if ch_v == null:
		ch_v = (entry_v as Dictionary).get(String(channel))
	if not (ch_v is Array) or (ch_v as Array).size() < 3:
		return PackedInt32Array()
	var a: Array = ch_v
	return PackedInt32Array([clampi(int(a[0]), 0, 255), clampi(int(a[1]), 0, 255),
		clampi(int(a[2]), 0, 255)])
