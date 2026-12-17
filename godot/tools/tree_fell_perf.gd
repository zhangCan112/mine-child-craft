extends Node

const _GenTreesBiomes := preload("res://packs/vanilla/gen/trees_biomes.gd")
const _M3 := preload("res://packs/vanilla/m3_behaviors.gd")
const _TreeFallVisual := preload("res://packs/vanilla/tree_fall_visual.gd")

const VANILLA := "res://packs/vanilla"
const STAGE_Y: int = 120
const STONE_ID: StringName = &"minecraft:stone"
const OAK_LOG: StringName = &"minecraft:oak_log"
const OAK_LEAVES: StringName = &"minecraft:oak_leaves"
const CACTUS: StringName = &"minecraft:cactus"
const BAMBOO: StringName = &"minecraft:bamboo"
const RECOG_BATCH: int = 100
const RECOG_SAMPLES: int = 11
const REMOVE_REPS: int = 24
const VISUAL_REPS: int = 24
const WARMUP: int = 4
const OUT_DIR := "res://test-results"

var _tag := ""
var _rows: Array = []
var _sigs: Dictionary = {}

func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--tag="):
			_tag = arg.get_slice("=", 1)
	if not Mc.packs.load(VANILLA):
		printerr("tree_fell_perf: vanilla pack load failed")
		get_tree().quit(2)
		return
	print("TREE_FELL_PERF env godot=%s cpu=%s debug=%s" % [
		Engine.get_version_info().string, OS.get_processor_name(), str(OS.is_debug_build())])
	var plants: Array = _build_plants()
	_measure_noop()
	for p_v: Variant in plants:
		_measure(p_v)
	_write_out()
	print("TREE_FELL_PERF done rows=%d" % _rows.size())
	get_tree().quit(0)

func _measure_noop() -> void:
	var n0 := func(_p: Vector3i, _s: McBlockState, _c: StringName) -> Array[Vector3i]:
		return []
	var st: McBlockState = Mc.blocks.state(&"minecraft:air")
	for _w in range(WARMUP * RECOG_BATCH):
		n0.call(Vector3i.ZERO, st, &"player_break")
	var samples: Array = []
	for _i in range(RECOG_SAMPLES):
		var t0 := Time.get_ticks_usec()
		for _j in range(RECOG_BATCH):
			n0.call(Vector3i.ZERO, st, &"player_break")
		samples.append(float(Time.get_ticks_usec() - t0) / float(RECOG_BATCH))
	var st_ref := _stats(samples)
	_rows.append({"case": "ref", "metric": "noop_hook_call_us", "reps": RECOG_SAMPLES,
		"stats": st_ref})
	print("TREE_FELL_PERF ref noop_hook_call_us median_us=%.4f" % float(st_ref["median"]))

func _gen_ring(nc: Vector2i, r: int) -> void:
	for dcx in range(-r, r + 1):
		for dcz in range(-r, r + 1):
			Mc.world._gen_chunk(nc.x + dcx, nc.y + dcz)

func _clear_world_for(s: int) -> void:
	Mc.world._columns.clear()
	Mc.world._gen_warned.clear()
	Mc.world._gen_owner.clear()
	Mc.world._set_seed(s)

func _find_tree(kind: String, want_th: int) -> Dictionary:
	for s in range(1, 40):
		for cx in range(-4, 5):
			for cz in range(-4, 5):
				for t_v: Variant in _GenTreesBiomes.tree_positions_for(s, cx, cz):
					var t: Dictionary = t_v
					if String(t.kind) == kind and (want_th <= 0 or int(t.th) == want_th):
						return {"seed": s, "nc": Vector2i(cx, cz), "t": t}
	return {}

func _seed_for_h(target: int) -> int:
	for s in range(1, 400):
		var r := RandomNumberGenerator.new()
		r.seed = s
		if r.randi_range(4, 6) == target:
			return s
	return 1

func _state_id(pos: Vector3i) -> StringName:
	return Mc.world.get_block(pos).def_id

func _plant_from_tree(found: Dictionary) -> Dictionary:
	_clear_world_for(found.seed)
	_gen_ring(found.nc, 1)
	var kind := String(found.t.kind)
	var log_id := StringName("minecraft:%s_log" % kind)
	var leaf_id := StringName("minecraft:%s_leaves" % kind)
	var cells: Array[Vector3i] = []
	var ids: Dictionary = {}
	var logs: Array[Vector3i] = []
	var raw: Dictionary = _GenTreesBiomes.tree_cells(found.t, found.nc)
	var logs_raw: Array = raw["logs"]
	for c_v: Variant in logs_raw:
		var c: Vector3i = c_v
		var id := _state_id(c)
		if id != log_id or ids.has(c):
			continue
		ids[c] = id
		cells.append(c)
		logs.append(c)
	for c_v: Variant in raw["leaves"]:
		var c: Vector3i = c_v
		if ids.has(c) or _state_id(c) != leaf_id:
			continue
		ids[c] = leaf_id
		cells.append(c)
	var origin: Vector3i = logs[logs.size() >> 1]
	return {"name": kind + "_" + str(int(found.t.th)), "seed": found.seed, "nc": found.nc,
		"origin": origin, "cells": cells, "ids": ids, "extra": {},
		"meta": "seed=%d chunk=%s kind=%s th=%d" % [found.seed, str(found.nc), kind, int(found.t.th)]}

func _plant_from_cactus() -> Dictionary:
	var found := _find_tree("cactus", 3)
	if found.is_empty():
		found = _find_tree("cactus", 2)
	_clear_world_for(found.seed)
	_gen_ring(found.nc, 1)
	var raw: Dictionary = _GenTreesBiomes.tree_cells(found.t, found.nc)
	var cells: Array[Vector3i] = []
	var ids: Dictionary = {}
	for c_v: Variant in raw["logs"]:
		var c: Vector3i = c_v
		if _state_id(c) == CACTUS:
			cells.append(c)
			ids[c] = CACTUS
	var origin: Vector3i = cells[cells.size() >> 1]
	return {"name": "cactus", "seed": found.seed, "nc": found.nc, "origin": origin,
		"cells": cells, "ids": ids, "extra": {},
		"meta": "seed=%d chunk=%s th=%d" % [found.seed, str(found.nc), int(found.t.th)]}

func _plant_from_jungle_bamboo() -> Dictionary:
	var tries := 0
	for s in range(1, 16):
		_clear_world_for(s)
		for cx in range(-4, 5):
			for cz in range(-4, 5):
				for t_v: Variant in _GenTreesBiomes.tree_positions_for(s, cx, cz):
					var t: Dictionary = t_v
					if String(t.kind) != "jungle":
						continue
					if tries >= 8:
						return {}
					tries += 1
					var nc := Vector2i(cx, cz)
					_gen_ring(nc, 1)
					var tx: int = (nc.x << 4) + int(t.lx)
					var tz: int = (nc.y << 4) + int(t.lz)
					var base_y: int = int(t.base)
					for off: Vector2i in [Vector2i(2, 0), Vector2i(-2, 1)]:
						var bx: int = tx + off.x
						var bz: int = tz + off.y
						var run: Array[Vector3i] = []
						var y: int = base_y + 1
						while _state_id(Vector3i(bx, y, bz)) == BAMBOO:
							run.append(Vector3i(bx, y, bz))
							y += 1
						if run.size() >= 3:
							var ids: Dictionary = {}
							for c in run:
								ids[c] = BAMBOO
							return {"name": "bamboo", "seed": s, "nc": nc, "origin": run[1],
								"cells": run, "ids": ids, "extra": {},
								"meta": "seed=%d chunk=%s side_bamboo=%d" % [s, str(nc), run.size()]}
	return {}

func _plant_from_sapling() -> Dictionary:
	_clear_world_for(1)
	_gen_ring(Vector2i(0, 0), 1)
	var base := Vector3i(3, STAGE_Y, 3)
	var rng := RandomNumberGenerator.new()
	rng.seed = _seed_for_h(6)
	_M3._grow_oak(base, rng)
	Mc.world._flush_edits()
	Mc.world._flush_edits()
	var cells: Array[Vector3i] = []
	var ids: Dictionary = {}
	for i in range(6):
		var c := base + Vector3i(0, i, 0)
		cells.append(c)
		ids[c] = OAK_LOG
	for dx in range(-2, 3):
		for dz in range(-2, 3):
			for dy in range(2, 9):
				var c := Vector3i(base.x + dx, base.y + dy, base.z + dz)
				if _state_id(c) == OAK_LEAVES:
					cells.append(c)
					ids[c] = OAK_LEAVES
	return {"name": "sapling_oak", "seed": 1, "nc": Vector2i(0, 0),
		"origin": base + Vector3i(0, 2, 0), "cells": cells, "ids": ids, "extra": {},
		"meta": "seed=1 stage=%s h=6" % str(base)}

func _plant_from_staged_bamboo() -> Dictionary:
	_clear_world_for(1)
	_gen_ring(Vector2i(0, 0), 1)
	var x := 9
	var z := 9
	var floor_pos := Vector3i(x, STAGE_Y - 1, z)
	Mc.world.edit(floor_pos, Mc.blocks.state(STONE_ID), &"generation")
	var st := Mc.blocks.state(BAMBOO)
	var run: Array[Vector3i] = []
	var ids: Dictionary = {}
	for i in range(9):
		var p := Vector3i(x, STAGE_Y + i, z)
		Mc.world.edit(p, st, &"generation")
		run.append(p)
		ids[p] = BAMBOO
	return {"name": "bamboo", "seed": 1, "nc": Vector2i(0, 0), "origin": run[1],
		"cells": run, "ids": ids, "extra": {floor_pos: STONE_ID},
		"meta": "seed=1 staged=%s h=9" % str(Vector3i(x, STAGE_Y, z))}

func _build_plants() -> Array:
	var plants: Array = []
	var small := _find_tree("oak", 4)
	if small.is_empty():
		small = _find_tree("birch", 5)
	var big := _find_tree("jungle", 11)
	var cac := _plant_from_cactus()
	var bam := _plant_from_jungle_bamboo()
	var sap := _plant_from_sapling()
	if not small.is_empty():
		plants.append(_plant_from_tree(small))
	if not big.is_empty():
		plants.append(_plant_from_tree(big))
	plants.append(sap)
	plants.append(cac)
	if bam.is_empty():
		bam = _plant_from_staged_bamboo()
	plants.append(bam)
	return plants

func _setup_world(plant: Dictionary) -> void:
	_clear_world_for(int(plant["seed"]))
	_gen_ring(plant["nc"], 1)
	_restore(plant)

func _restore(plant: Dictionary) -> void:
	var cells: Array = plant["cells"]
	var ids: Dictionary = plant["ids"]
	for c_v: Variant in cells:
		Mc.world.edit(c_v, Mc.blocks.state(ids[c_v]), &"generation")
	var extra: Dictionary = plant["extra"]
	for p_v: Variant in extra.keys():
		Mc.world.edit(p_v, Mc.blocks.state(extra[p_v]), &"generation")

func _clear_transient() -> void:
	for c in Mc.world.get_children():
		if c.get_script() == _TreeFallVisual and is_instance_valid(c):
			c.free()
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		if is_instance_valid(e):
			e.free()
	Mc.world._block_updates._queue.clear()
	Mc.world._block_updates._queued.clear()

func _sorted_members(list: Array) -> Array:
	var out: Array = []
	for v: Variant in list:
		out.append(v)
	out.sort_custom(func(a: Vector3i, b: Vector3i) -> bool:
		if a.x != b.x:
			return a.x < b.x
		if a.y != b.y:
			return a.y < b.y
		return a.z < b.z)
	return out

func _sha_of(members: Array) -> String:
	var ctx := HashingContext.new()
	ctx.start(HashingContext.HASH_SHA256)
	for c_v: Variant in members:
		var c: Vector3i = c_v
		ctx.update(("%d,%d,%d;" % [c.x, c.y, c.z]).to_utf8_buffer())
	return ctx.finish().hex_encode()

func _stats(samples: Array) -> Dictionary:
	var arr: Array = samples.duplicate()
	arr.sort()
	var n := arr.size()
	var sum := 0.0
	for v: Variant in arr:
		sum += float(v)
	var med: float = float(arr[n >> 1]) if n % 2 == 1 \
		else (float(arr[n / 2 - 1]) + float(arr[n / 2])) * 0.5
	return {"n": n, "median": med, "mean": sum / float(n), "min": float(arr[0]),
		"p90": float(arr[mini(n - 1, int(ceil(float(n) * 0.9)) - 1)]), "max": float(arr[n - 1])}

func _measure(plant: Dictionary) -> void:
	var pname := String(plant["name"])
	var origin: Vector3i = plant["origin"]
	var cells: Array = plant["cells"]
	_setup_world(plant)
	Mc.world._flush_edits()
	Mc.world._flush_edits()
	var hook: Callable = Mc.hooks.get_hook(&"break_group")
	var state: McBlockState = Mc.world.get_block(origin)
	var members0: Array = hook.call(origin, state, &"player_break")
	var sorted0 := _sorted_members(members0)
	var sig := _sha_of(sorted0)
	_sigs[pname] = {"sha": sig, "n": sorted0.size(), "members": sorted0}
	print("TREE_FELL_PERF plant %s %s cells=%d members=%d sig=%s" % [
		pname, String(plant["meta"]), cells.size(), sorted0.size(), sig.substr(0, 16)])
	for _w in range(WARMUP * RECOG_BATCH):
		hook.call(origin, state, &"player_break")
	var recog: Array = []
	for _i in range(RECOG_SAMPLES):
		var t0 := Time.get_ticks_usec()
		var got: Array = []
		for _j in range(RECOG_BATCH):
			got = hook.call(origin, state, &"player_break")
		var dt := float(Time.get_ticks_usec() - t0) / float(RECOG_BATCH)
		recog.append(dt)
		if got.is_empty():
			printerr("tree_fell_perf: %s recognition returned empty" % pname)
	_rows.append({"case": pname, "metric": "recognize_us", "reps": RECOG_SAMPLES * RECOG_BATCH,
		"stats": _stats(recog)})
	_measure_remove(plant, origin, cells)
	_measure_visual(plant, origin, members0)
	for metric: String in ["recognize_us", "remove_us", "visual_us"]:
		var st := {}
		for r_v: Variant in _rows:
			var r: Dictionary = r_v
			if r["case"] == pname and r["metric"] == metric:
				st = r["stats"]
		print("TREE_FELL_PERF metric %s %s median_us=%.3f mean_us=%.3f min_us=%.3f p90_us=%.3f n=%d" % [
			pname, metric, float(st["median"]), float(st["mean"]), float(st["min"]),
			float(st["p90"]), int(st["n"])])

func _measure_remove(plant: Dictionary, origin: Vector3i, cells: Array) -> void:
	var pname := String(plant["name"])
	_setup_world(plant)
	Mc.world._flush_edits()
	Mc.world._flush_edits()
	var bad := 0
	for _w in range(WARMUP):
		_restore(plant)
		Mc.world.edit(origin, McBlockState.new(), &"player_break")
		Mc.world._flush_edits()
		Mc.world._flush_edits()
		_clear_transient()
	var samples: Array = []
	for _i in range(REMOVE_REPS):
		_restore(plant)
		_clear_transient()
		var t0 := Time.get_ticks_usec()
		Mc.world.edit(origin, McBlockState.new(), &"player_break")
		Mc.world._flush_edits()
		Mc.world._flush_edits()
		var guard := 0
		while not Mc.world._pending_edits.is_empty() and guard < 16:
			Mc.world._flush_edits()
			guard += 1
		var dt := Time.get_ticks_usec() - t0
		for c_v: Variant in cells:
			if not Mc.world.get_block(c_v).is_air():
				bad += 1
		samples.append(dt)
	if bad > 0:
		printerr("tree_fell_perf: %s cells not cleared: %d" % [pname, bad])
	_rows.append({"case": pname, "metric": "remove_us", "reps": REMOVE_REPS, "stats": _stats(samples)})

func _measure_visual(plant: Dictionary, origin: Vector3i, members: Array) -> void:
	var pname := String(plant["name"])
	_setup_world(plant)
	Mc.world._flush_edits()
	Mc.world._flush_edits()
	_clear_transient()
	for _w in range(WARMUP):
		var n0: Node3D = _TreeFallVisual.new()
		n0.setup(origin, members)
		Mc.world.add_child(n0)
		n0.free()
	var samples: Array = []
	for _i in range(VISUAL_REPS):
		var t0 := Time.get_ticks_usec()
		var n: Node3D = _TreeFallVisual.new()
		n.setup(origin, members)
		Mc.world.add_child(n)
		var dt := Time.get_ticks_usec() - t0
		samples.append(dt)
		n.free()
	_rows.append({"case": pname, "metric": "visual_us", "reps": VISUAL_REPS, "stats": _stats(samples)})

func _write_out() -> void:
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(OUT_DIR))
	var path := "%s/tree_fell_perf_%s.json" % [OUT_DIR, _tag]
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify({"tag": _tag, "rows": _rows, "sigs": _sigs,
			"date": Time.get_datetime_string_from_system()}, " "))
		f.close()
	print("TREE_FELL_PERF saved %s" % path)
