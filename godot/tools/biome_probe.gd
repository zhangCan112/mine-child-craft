extends Node

const _GenBiomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")
const _ChunkView := preload("res://mc_engine/internal/chunk_view.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _GameRules := preload("res://mc_engine/internal/gamerules.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _OUT_DIR := "res://test-results/biome_probe"
const _PLAINS := "minecraft:plains"
const _CHANNELS: Array[StringName] = [&"grass", &"foliage", &"water"]
const _BLOCKS: Array[StringName] = [&"minecraft:grass_block", &"minecraft:oak_leaves",
	&"minecraft:water"]
const _DX: Array[int] = [-1, 0, 1]
const _LEAVES := 1
const _SEA := 63
const _CELL := 4
const _CAM_H := 6.0
const _SKY_Y := 140.0
const _PATCH := 10
const _SIDE_D := 5.5
const _SETTLE := 0.6
const _STABLE_WAIT := 0.25
const _STABLE_TRIES := 24
const _ANIM_WAIT := 0.4
const _TOL_DIFF := 10.0
const _TOL_SKY := 6.0
const _TOL_TINT := 1.0
const _TOL_CAL := 3.0
const _GAP_LO := 2.0
const _GAP_HI := 8.0
const _GAP_RATE := 0.3
const _GAP_RATE_WATER := 0.2
const _MASK_DIFF := 2.0
const _MASK_MIN := 0.15
const _ANIM_STILL := 0.3
const _WATCHDOG := 300.0

var _cells: Dictionary = {}
var _view := 3
var _seed := 1
var _cam: Camera3D = null
var _sky_cal := ""
var _bad: Array[String] = []
var _leaf_mask: PackedInt32Array = PackedInt32Array()
var _only: PackedStringArray = []

func _ready() -> void:
	get_tree().create_timer(_WATCHDOG).timeout.connect(func() -> void:
		print("BIOME_PROBE_FAIL watchdog timeout")
		get_tree().quit(2))
	var code: int = await _run()
	print("BIOME_PROBE_EXIT code=", code)
	get_tree().quit(code)

func _arg(key: String, def_v: String) -> String:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--%s=" % key):
			return a.get_slice("=", 1)
	return def_v

func _fail(reason: String) -> int:
	print("BIOME_PROBE_FAIL " + reason)
	return 1

func _run() -> int:
	if not Mc.packs.load("res://packs/vanilla"):
		return _fail("vanilla 载入失败")
	_view = _arg("view", "3").to_int()
	_seed = _arg("seed", "1").to_int()
	for item: String in _arg("only", "").split(","):
		if not item.is_empty():
			_only.append(item)
	var ok: bool = await Mc.game.start_world({"seed": _seed, "view_radius": _view,
		"ready_radius": 1, "save_slot": -1})
	if not ok or Mc.game.player == null:
		return _fail("start_world 未完成")
	var p: McPlayer = Mc.game.player
	Mc.clock.set_time_of_day(6000)
	_GameRules.set_rule(&"do_weather_cycle", false)
	if Mc.world._weather != null:
		Mc.world._weather.force_state(&"clear")
	Mc.hud._root.visible = false
	p.set_physics_process(false)
	p.set_process(false)
	_cam = p._camera
	_cam.top_level = true
	_cam.make_current()
	var table: Dictionary = _Rule.value(&"biome_colors")
	var found: Dictionary = _find_pure(_arg("search", "40").to_int(), table)
	print("BIOME_PROBE seed=%d pure chunks (%d/%d): %s" % [_seed, found.size(), table.size(),
		str(found)])
	if not found.has(_PLAINS):
		return _fail("搜索半径内无 plains 纯区块")
	var results: Dictionary = {}
	var first := true
	for b: String in table.keys():
		if not found.has(b):
			continue
		if not _only.is_empty() and not _only.has(b) and b != _PLAINS:
			continue
		var t0 := Time.get_ticks_msec()
		var r: Dictionary = await _measure(b, found[b], first)
		print("BIOME_PROBE %s measured in %d ms" % [b, Time.get_ticks_msec() - t0])
		if r.is_empty():
			return _fail("群系 %s 测量失败" % b)
		results[b] = r
		first = false
	if results.is_empty():
		return _fail("没有可测量的群系")
	return _verdict(results, table)

func _ring(r: int) -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	for d in range(-r, r + 1):
		out.append(Vector2i(d, -r))
		out.append(Vector2i(d, r))
	for d in range(-r + 1, r):
		out.append(Vector2i(-r, d))
		out.append(Vector2i(r, d))
	return out

func _cell(gx: int, gz: int) -> StringName:
	var key := Vector2i(gx, gz)
	if not _cells.has(key):
		_cells[key] = _GenBiomes.biome_at(_seed, gx * _CELL, gz * _CELL)
	return _cells[key]

func _window_pure(c: Vector2i, b: StringName) -> bool:
	for gz in range(c.y * _CELL - 2, c.y * _CELL + _CELL + 2):
		for gx in range(c.x * _CELL - 2, c.x * _CELL + _CELL + 2):
			if _cell(gx, gz) != b:
				return false
	return true

func _find_pure(max_r: int, table: Dictionary) -> Dictionary:
	var found: Dictionary = {}
	var origin: Vector2i = Mc.world.chunk_of(_Topo.floor_pos(Mc.world.spawn_point))
	for r in range(max_r + 1):
		for off in _ring(r):
			var c: Vector2i = origin + off
			var b: StringName = _cell(c.x * _CELL, c.y * _CELL)
			var bs := String(b)
			if b == &"" or found.has(bs) or not table.has(bs):
				continue
			if _window_pure(c, b):
				found[bs] = c
			if found.size() >= table.size():
				return found
	return found

func _aim(pos: Vector3, rot: Vector3) -> void:
	_cam.global_position = pos
	_cam.global_rotation = rot

func _capture() -> Image:
	await RenderingServer.frame_post_draw
	return get_viewport().get_texture().get_image()

func _top_at(x0: int, z0: int, dx: int, top_y: float) -> Vector2i:
	var p: Vector2 = _cam.unproject_position(Vector3(float(x0 + dx) + 0.5, top_y, float(z0) + 0.5))
	return Vector2i(int(round(p.x)), int(round(p.y)))

func _patch(img: Image, at: Vector2i) -> PackedColorArray:
	var out := PackedColorArray()
	for dy in range(-_PATCH, _PATCH + 1):
		for dx in range(-_PATCH, _PATCH + 1):
			var px := at + Vector2i(dx, dy)
			if px.x < 0 or px.y < 0 or px.x >= img.get_width() or px.y >= img.get_height():
				continue
			out.append(img.get_pixel(px.x, px.y))
	return out

func _mean(px: PackedColorArray, mask: PackedInt32Array) -> Color:
	var acc := Color(0, 0, 0, 0)
	var n := 0
	if mask.is_empty():
		for c: Color in px:
			acc += c
			n += 1
	else:
		for i: int in mask:
			if i < px.size():
				acc += px[i]
				n += 1
	return acc / float(maxi(n, 1))

func _mask_of(nat: PackedColorArray, asp: PackedColorArray) -> PackedInt32Array:
	var out := PackedInt32Array()
	for i in range(mini(nat.size(), asp.size())):
		if _max_c(nat[i], asp[i]) > _MASK_DIFF:
			out.append(i)
	return out

func _box_diff(a: Image, b: Image, at: Vector2i, hw: int, hh: int) -> Array[float]:
	var acc := 0.0
	var mx := 0.0
	var n := 0
	for dy in range(-hh, hh):
		for dx in range(-hw, hw):
			var px := at + Vector2i(dx, dy)
			if px.x < 0 or px.y < 0 or px.x >= a.get_width() or px.y >= a.get_height():
				continue
			if px.x >= b.get_width() or px.y >= b.get_height():
				continue
			var d := _max_c(a.get_pixel(px.x, px.y), b.get_pixel(px.x, px.y))
			acc += d
			mx = maxf(mx, d)
			n += 1
	var inv := 1.0 / float(maxi(n, 1))
	return [acc * inv, mx]

func _face_color(mi: MeshInstance3D, lx: int, lz: int, ly: float) -> Color:
	for s in range(mi.mesh.get_surface_count()):
		var arrays: Array = mi.mesh.surface_get_arrays(s)
		var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
		var cols: PackedColorArray = arrays[Mesh.ARRAY_COLOR]
		if cols.size() != verts.size():
			continue
		for i in range(verts.size()):
			var v := verts[i]
			if absf(v.y - ly) > 0.001 or v.x < lx - 0.001 or v.x > lx + 1.001:
				continue
			if v.z < lz - 0.001 or v.z > lz + 1.001:
				continue
			return cols[i]
	return Color(-1, -1, -1, -1)

func _measure(b: String, c: Vector2i, anim: bool) -> Dictionary:
	var p: McPlayer = Mc.game.player
	var x0: int = c.x * 16 + 8
	var z0: int = c.y * 16 + 8
	var pos := Vector3(float(x0) + 0.5, 150.0, float(z0) + 0.5)
	p.teleport(pos)
	Mc.world.stream_around(pos, _view)
	var ready: bool = await Mc.world.ready_at(pos)
	if not ready:
		return {}
	for i in range(600):
		if Mc.game._scheduler.pending() == 0:
			break
		await get_tree().process_frame
	var col = Mc.world._column_at(c)
	var view = Mc.world._streamer._views.get(c)
	if col == null or col.heightmap.size() != 256 or view == null:
		return {}
	var y: int = maxi(int(col.heightmap[8 + 16 * 8]), _SEA) + 4
	while (y - _Topo._MIN_Y) % 16 < 2 or (y - _Topo._MIN_Y) % 16 > 13:
		y += 1
	var sy: int = (y - _Topo._MIN_Y) >> 4
	_build(x0, y, z0)
	var mi: MeshInstance3D = await _wait_section(view, c, sy)
	if mi == null:
		return {}
	await get_tree().create_timer(_SETTLE).timeout
	var top := Vector3(float(x0) + 0.5, float(y + 2) + _CAM_H, float(z0) + 0.5)
	var down := Vector3(-PI / 2, 0, 0)
	var out := {"y": y}
	var img_a: Image = await _stable(top, down, x0, y, z0)
	out["stone"] = _patch(img_a, _top_at(x0, z0, -2, float(y + 1)))
	out["px_a"] = []
	for k in _DX.size():
		out["px_a"].append(_patch(img_a, _top_at(x0, z0, _DX[k], float(y + 2))))
	var sec_y: int = sy * 16 + _Topo._MIN_Y
	mi = await _wait_section(view, c, sy)
	if mi == null:
		return {}
	out["light"] = _face_color(mi, 7, 8, float(y + 2 - sec_y))
	out["tint"] = _ChunkView.lut_lookup(c.x, c.y, sy)
	out["px_p_a"] = await _as_plains(top, down, x0, y, z0, c, sy, out["tint"])
	_save(img_a, "%s_top" % b.replace("minecraft:", ""))
	if anim:
		out["anim"] = await _anim(x0, y, z0, view, c, sy)
	out["sky"] = await _sky(x0, z0)
	return out

func _build(x0: int, y: int, z0: int) -> void:
	var stone := Mc.blocks.state(&"minecraft:stone")
	Mc.world.fill(Vector3i(x0 - 3, y + 1, z0 - 1), Vector3i(7, 10, 3), McBlockState.new())
	Mc.world.fill(Vector3i(x0 - 3, y - 1, z0 - 1), Vector3i(7, 2, 3), stone)
	for k in _DX.size():
		Mc.world.edit(Vector3i(x0 + _DX[k], y + (1 if k < 2 else 0), z0),
			Mc.blocks.state(_BLOCKS[k]), &"pack")

func _wait_section(view, c: Vector2i, sy: int) -> MeshInstance3D:
	for i in range(300):
		var cur: Variant = view._sec_nodes.get(sy)
		if cur != null and is_instance_valid(cur) and (cur as MeshInstance3D).mesh != null:
			if not _ChunkView.lut_lookup(c.x, c.y, sy).is_empty():
				return cur
		await get_tree().process_frame
	return null

func _stable(top: Vector3, down: Vector3, x0: int, y: int, z0: int, lava_pos := Vector3i(-1, -1, -1)) -> Image:
	var last: Image = null
	var at := Vector2i.ZERO
	var lava_at := Vector2i(-1, -1)
	for i in range(_STABLE_TRIES):
		_aim(top, down)
		await get_tree().process_frame
		at = _top_at(x0, z0, -2, float(y + 1))
		if lava_pos.x >= 0:
			lava_at = _top_at(x0, z0, lava_pos.x - x0, float(y + 1))
		var img: Image = await _capture()
		if not _lava_shown(img, lava_at):
			await get_tree().create_timer(_STABLE_WAIT).timeout
			continue
		if last != null and _box_diff(last, img, at, _PATCH, _PATCH)[0] <= _ANIM_STILL:
			return img
		last = img
		await get_tree().create_timer(_STABLE_WAIT).timeout
	return last

func _lava_shown(img: Image, at: Vector2i) -> bool:
	if at.x < 0:
		return true
	var c := _mean(_patch(img, at), PackedInt32Array())
	return c.r * 255.0 > 150.0 and c.b * 255.0 < 110.0

func _anim(x0: int, y: int, z0: int, view, c: Vector2i, sy: int) -> Dictionary:
	var fire_pos := Vector3i(x0 - 3, y + 1, z0)
	var lava_pos := Vector3i(x0 + 3, y, z0)
	Mc.world.fill(Vector3i(x0 - 4, y, z0 + 2), Vector3i(3, 4, 1), Mc.blocks.state(&"minecraft:stone"))
	Mc.world.edit(lava_pos, Mc.blocks.state(&"minecraft:lava"), &"pack")
	Mc.world.edit(fire_pos, Mc.blocks.state(&"minecraft:fire"), &"pack")
	var top := Vector3(float(x0) + 0.5, float(y + 2) + _CAM_H, float(z0) + 0.5)
	var down := Vector3(-PI / 2, 0, 0)
	var a: Image = await _stable(top, down, x0, y, z0, lava_pos)
	var mat: ShaderMaterial = Mc.world.block_material
	var mi: MeshInstance3D = await _wait_section(view, c, sy)
	if mi == null:
		return {}
	print("BIOME_PROBE anim blocks fire=%s lava=%s surfaces=%d decor_verts=%d fire_anim=%s fire_frame=%s" % [
		Mc.world.get_block(fire_pos).def_id, Mc.world.get_block(lava_pos).def_id,
		mi.mesh.get_surface_count(), _decor_verts(mi), str(mat.get_shader_parameter(&"fire_anim")),
		str(mat.get_shader_parameter(&"fire_frame"))])
	await get_tree().create_timer(_ANIM_WAIT).timeout
	var b: Image = await _capture()
	await get_tree().create_timer(_ANIM_WAIT).timeout
	var bb: Image = await _capture()
	var out := {}
	for item: Array in [["stone", -2, y + 1], ["water", 1, y + 1], ["lava", 3, y + 1]]:
		var at := _top_at(x0, z0, item[1], float(item[2]))
		var d1: Array[float] = _box_diff(a, b, at, _PATCH, _PATCH)
		var d2: Array[float] = _box_diff(b, bb, at, _PATCH, _PATCH)
		out[item[0]] = [maxf(d1[0], d2[0]), maxf(d1[1], d2[1])]
	var side := Vector3(float(x0 - 3) + 0.5, float(y) + 1.5, float(z0) + 0.5 - _SIDE_D)
	_aim(side, Vector3(0, PI, 0))
	await get_tree().process_frame
	var mid := Vector2i(a.get_width() / 2, a.get_height() / 2)
	var s_a: Image = await _capture()
	_save(s_a, "anim_side_a")
	await get_tree().create_timer(_ANIM_WAIT).timeout
	var s_b: Image = await _capture()
	await get_tree().create_timer(_ANIM_WAIT).timeout
	var s_c: Image = await _capture()
	_save(s_c, "anim_side_c")
	var e1: Array[float] = _box_diff(s_a, s_b, mid, 40, 60)
	var e2: Array[float] = _box_diff(s_b, s_c, mid, 40, 60)
	out["fire"] = [maxf(e1[0], e2[0]), maxf(e1[1], e2[1])]
	var ctl: Vector2 = _cam.unproject_position(Vector3(float(x0 - 2) + 0.5, float(y) + 0.5, float(z0 - 1)))
	var cpx := Vector2i(int(round(ctl.x)), int(round(ctl.y)))
	var f1: Array[float] = _box_diff(s_a, s_b, cpx, _PATCH, _PATCH)
	var f2: Array[float] = _box_diff(s_b, s_c, cpx, _PATCH, _PATCH)
	out["stone_side"] = [maxf(f1[0], f2[0]), maxf(f1[1], f2[1])]
	return out

func _decor_verts(mi: MeshInstance3D) -> int:
	if mi.mesh.get_surface_count() < 2:
		return 0
	var arrays: Array = mi.mesh.surface_get_arrays(1)
	return (arrays[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()

func _as_plains(top: Vector3, down: Vector3, x0: int, y: int, z0: int, c: Vector2i, sy: int,
		tint: Dictionary) -> Array:
	_aim(top, down)
	_ChunkView.lut_write(c.x, c.y, sy, _table_tint(_PLAINS))
	_ChunkView.lut_flush()
	await get_tree().process_frame
	await get_tree().process_frame
	var img: Image = await _capture()
	var out := []
	for k in _DX.size():
		out.append(_patch(img, _top_at(x0, z0, _DX[k], float(y + 2))))
	_ChunkView.lut_write(c.x, c.y, sy, tint)
	_ChunkView.lut_flush()
	return out

func _sky(x0: int, z0: int) -> Dictionary:
	var rig: Node3D = Mc.world._sky_rig
	var cloud: GeometryInstance3D = rig._cloud
	var cloud_on := cloud != null and cloud.visible
	if cloud != null:
		cloud.visible = false
	_aim(Vector3(float(x0) + 0.5, _SKY_Y, float(z0) + 0.5), Vector3(PI / 4, 0, 0))
	await get_tree().create_timer(_SETTLE).timeout
	var img: Image = await _capture()
	var cx := img.get_width() / 2
	var cy := img.get_height() / 2
	var out := {"px": img.get_pixel(cx, cy)}
	var mat: ShaderMaterial = rig._sky_mat
	var day: Vector3 = mat.get_shader_parameter(&"day_color")
	out["day"] = day
	if _sky_cal == "":
		var ref := Vector3(0.5, 0.25, 0.75)
		mat.set_shader_parameter(&"day_color", ref)
		await get_tree().process_frame
		await get_tree().process_frame
		var cal: Image = await _capture()
		var cp: Color = cal.get_pixel(cx, cy)
		mat.set_shader_parameter(&"day_color", day)
		_sky_cal = _cal_name(cp, ref)
		print("BIOME_PROBE sky transfer ref=%s px=%s -> %s" % [str(ref), _fmt(cp), _sky_cal])
	if cloud != null:
		cloud.visible = cloud_on
	return out

func _decode(v: Vector3) -> Vector3:
	var c := Color(v.x, v.y, v.z).srgb_to_linear()
	return Vector3(c.r, c.g, c.b)

func _encode(v: Vector3) -> Vector3:
	var c := Color(v.x, v.y, v.z).linear_to_srgb()
	return Vector3(c.r, c.g, c.b)

func _cal_name(cp: Color, ref: Vector3) -> String:
	var v := Vector3(cp.r, cp.g, cp.b)
	if _max_v(v - ref) <= _TOL_CAL:
		return "identity"
	if _max_v(v - _decode(ref)) <= _TOL_CAL:
		return "decode"
	if _max_v(v - _encode(ref)) <= _TOL_CAL:
		return "encode"
	return "unknown"

func _expect_sky(rgb: Vector3) -> Vector3:
	var v := rgb / 255.0
	if _sky_cal == "decode":
		return _decode(v)
	if _sky_cal == "encode":
		return _encode(v)
	return v

func _table_tint(b: String) -> Dictionary:
	var table: Dictionary = _Rule.value(&"biome_colors")
	var out := {}
	for ch: StringName in _CHANNELS:
		var rgb := _table_rgb(table, b, ch)
		out[ch] = Color(rgb.x, rgb.y, rgb.z) / 255.0
	return out

func _table_rgb(table: Dictionary, b: String, ch: StringName) -> Vector3:
	var e: Variant = table.get(b)
	if e is Dictionary:
		var a: Variant = (e as Dictionary).get(String(ch))
		if a is Array and (a as Array).size() >= 3:
			return Vector3(float(a[0]), float(a[1]), float(a[2]))
	return Vector3(-1, -1, -1)

func _fmt(c: Color) -> String:
	return "(%d,%d,%d)" % [roundi(c.r * 255.0), roundi(c.g * 255.0), roundi(c.b * 255.0)]

func _v255(v: Vector3) -> String:
	return "(%d,%d,%d)" % [roundi(v.x), roundi(v.y), roundi(v.z)]

func _max_c(a: Color, b: Color) -> float:
	return _max_v(Vector3(a.r, a.g, a.b) - Vector3(b.r, b.g, b.b))

func _max_v(d: Vector3) -> float:
	return maxf(absf(d.x), maxf(absf(d.y), absf(d.z))) * 255.0

func _gap(a: Vector3, b: Vector3) -> float:
	return maxf(absf(a.x - b.x), maxf(absf(a.y - b.y), absf(a.z - b.z)))

func _save(img: Image, stem: String) -> void:
	var path := ProjectSettings.globalize_path("%s/%s.png" % [_OUT_DIR, stem])
	DirAccess.make_dir_recursive_absolute(path.get_base_dir())
	img.save_png(path)

func _mask_for(k: int) -> PackedInt32Array:
	return _leaf_mask if k == _LEAVES else PackedInt32Array()

func _build_mask(results: Dictionary, table: Dictionary) -> void:
	var best := ""
	var best_gap := 0.0
	for b: String in results:
		var g := _gap(_table_rgb(table, b, &"foliage"), _table_rgb(table, _PLAINS, &"foliage"))
		if g > best_gap:
			best_gap = g
			best = b
	if best == "":
		return
	var r: Dictionary = results[best]
	_leaf_mask = _mask_of(r["px_a"][_LEAVES], r["px_p_a"][_LEAVES])
	print("BIOME_PROBE leaf mask from %s gap=%.0f: %d px" % [best, best_gap, _leaf_mask.size()])

func _verdict(results: Dictionary, table: Dictionary) -> int:
	var plains: Dictionary = results[_PLAINS]
	_build_mask(results, table)
	var total := 4 * _PATCH * _PATCH + 4 * _PATCH + 1
	if float(_leaf_mask.size()) < _MASK_MIN * float(total):
		_bad.append("树叶掩码过小 %d/%d" % [_leaf_mask.size(), total])
	for b: String in results:
		var r: Dictionary = results[b]
		var lut: Dictionary = r["tint"]
		var none := PackedInt32Array()
		var msg := "%s y=%d light=%s lut g%s f%s w%s | stone %s px grass %s leaves %s water %s" % [b,
			int(r["y"]), _fmt(r["light"]), _fmt(_lut_ch(lut, &"grass")), _fmt(_lut_ch(lut, &"foliage")),
			_fmt(_lut_ch(lut, &"water")), _fmt(_mean(r["stone"], none)),
			_fmt(_mean(r["px_a"][0], _mask_for(0))), _fmt(_mean(r["px_a"][1], _mask_for(1))),
			_fmt(_mean(r["px_a"][2], _mask_for(2)))]
		msg += " | as_plains grass %s leaves %s water %s" % [_fmt(_mean(r["px_p_a"][0], _mask_for(0))),
			_fmt(_mean(r["px_p_a"][1], _mask_for(1))), _fmt(_mean(r["px_p_a"][2], _mask_for(2)))]
		msg += " | sky %s day %s table %s" % [_fmt(r["sky"]["px"]), _v255(r["sky"]["day"]),
			_v255(_table_rgb(table, b, &"sky"))]
		if r.has("anim"):
			var an: Dictionary = r["anim"]
			msg += " | anim stone %.2f/%.0f water %.2f/%.0f lava %.2f/%.0f fire %.2f/%.0f stone_side %.2f/%.0f" % [
				an["stone"][0], an["stone"][1], an["water"][0], an["water"][1], an["lava"][0], an["lava"][1],
				an["fire"][0], an["fire"][1], an["stone_side"][0], an["stone_side"][1]]
		print("BIOME_PROBE " + msg)
		_check(b, r, plains, table)
	if _bad.is_empty():
		print("BIOME_PROBE_OK biomes=%d sky_transfer=%s leaf_mask=%d" % [results.size(), _sky_cal,
			_leaf_mask.size()])
		return 0
	print("BIOME_PROBE_FAIL %d 项: %s" % [_bad.size(), "; ".join(_bad)])
	return 1

func _check(b: String, r: Dictionary, plains: Dictionary, table: Dictionary) -> void:
	for k in _DX.size():
		var ch: StringName = _CHANNELS[k]
		var rgb := _table_rgb(table, b, ch)
		var prgb := _table_rgb(table, _PLAINS, ch)
		if rgb.x < 0.0 or prgb.x < 0.0:
			_bad.append("%s 表缺 %s" % [b, ch])
			continue
		if _max_c(_lut_ch(r["tint"], ch), Color(rgb.x, rgb.y, rgb.z) / 255.0) > _TOL_TINT:
			_bad.append("%s lut %s ≠ 表 %s" % [b, ch, _v255(rgb)])
		var nat := _mean(r["px_a"][k], _mask_for(k))
		var asp := _mean(r["px_p_a"][k], _mask_for(k))
		var d1 := _max_c(nat, asp)
		var gap := _gap(rgb, prgb)
		var rate := _GAP_RATE_WATER if k == 2 else _GAP_RATE
		if b == _PLAINS:
			if gap <= _GAP_LO and d1 > _TOL_DIFF:
				_bad.append("%s %s 自身改写后像素差 %.1f" % [b, ch, d1])
			continue
		var d2 := _max_c(asp, _mean(plains["px_a"][k], _mask_for(k)))
		if d2 > _TOL_DIFF:
			_bad.append("%s %s 改写为平原色后像素差 %.1f" % [b, ch, d2])
		if gap <= _GAP_LO and d1 > _TOL_DIFF:
			_bad.append("%s %s 同色却像素差 %.1f" % [b, ch, d1])
		if gap >= _GAP_HI and d1 < gap * rate:
			_bad.append("%s %s 色差 %.0f 只带来像素差 %.1f（需 ≥ %.1f）" % [b, ch, gap, d1, gap * rate])
	var sky_tab := _table_rgb(table, b, &"sky")
	if sky_tab.x < 0.0:
		_bad.append("%s 表缺 sky" % b)
		return
	var sky_exp := _expect_sky(sky_tab)
	var sky_d := _max_c(r["sky"]["px"], Color(sky_exp.x, sky_exp.y, sky_exp.z))
	if sky_d > _TOL_SKY or _sky_cal == "unknown":
		_bad.append("%s 天空像素差 %.1f（传输 %s）" % [b, sky_d, _sky_cal])
	var day: Vector3 = r["sky"]["day"]
	var dday := _gap(day * 255.0, sky_tab)
	if dday > _TOL_TINT:
		_bad.append("%s 天空 uniform 差 %.1f" % [b, dday])
	if r.has("anim"):
		_check_anim(r["anim"])

func _lut_ch(tint: Dictionary, ch: StringName) -> Color:
	var v: Variant = tint.get(ch, tint.get(String(ch), Color.BLACK))
	return v if v is Color else Color.BLACK

func _check_anim(an: Dictionary) -> void:
	var need := {"water": [0.6, 6.0], "lava": [3.0, 12.0], "fire": [8.0, 40.0]}
	for k: String in need:
		if float(an[k][0]) < float(need[k][0]) or float(an[k][1]) < float(need[k][1]):
			_bad.append("动画 %s 两帧差 均值 %.2f 峰值 %.0f 过小（需 ≥ %.1f / %.0f）" % [k, an[k][0],
				an[k][1], need[k][0], need[k][1]])
	for k: String in ["stone", "stone_side"]:
		if float(an[k][0]) > _ANIM_STILL:
			_bad.append("静态 %s 两帧差 %.2f 过大" % [k, an[k][0]])
