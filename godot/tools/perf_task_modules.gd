extends Node

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const _NavGrid := preload("res://mc_engine/internal/nav_grid.gd")
const _NavScan := preload("res://mc_engine/internal/nav_scan.gd")
const _Nav3D := preload("res://mc_engine/internal/nav_3d.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const REPS := 5
const EFFECT_N := 16
const MOB_N := 100
const RAID_N := 5
const NOON := 6000
const OUT := "res://test-results/perf_task_modules"

var _only: Array[String] = []
var _scale := 1.0
var _tag := ""
var _rows: Array = []
var _player: McPlayer = null
var _ids: Array[StringName] = []
var _flip := false
var _tk := 0
var _store: Dictionary = {}
var _targets: Array[Vector3] = [Vector3.ZERO, Vector3.ZERO]

func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--case="):
			for part in arg.get_slice("=", 1).split(","):
				_only.append(part.strip_edges())
		elif arg.begins_with("--scale="):
			_scale = arg.get_slice("=", 1).to_float()
		elif arg.begins_with("--tag="):
			_tag = arg.get_slice("=", 1)
		else:
			printerr("perf_task_modules: unknown arg: " + arg)
			get_tree().quit(2)
			return
	_run()

func _run() -> void:
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path("res://test-results"))
	print("PERF-ENV godot=%s cpu=%s debug=%s" % [
		Engine.get_version_info().string, OS.get_processor_name(), str(OS.is_debug_build())])
	_bench("noop", 400000, func() -> void:
		pass)
	_group_flat()
	await _group_world()
	var f := FileAccess.open(OUT + _tag + ".json", FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify({"tag": _tag, "rows": _rows,
			"date": Time.get_datetime_string_from_system()}, " "))
		f.close()
	print("PERF-DONE rows=%d" % _rows.size())
	get_tree().quit(0)

func _want(label: String) -> bool:
	if _only.is_empty():
		return true
	for k in _only:
		if label.findn(k) >= 0:
			return true
	return false

func _bench(label: String, iters: int, fn: Callable, pre: Callable = Callable()) -> void:
	if not _want(label):
		return
	var n := maxi(int(float(iters) * _scale), 1)
	var has_pre := pre.is_valid()
	for _i in range(maxi(n / 8, 1)):
		if has_pre:
			pre.call()
		fn.call()
	var best := 0
	var samples: Array = []
	for _rep in range(REPS):
		var t0 := Time.get_ticks_usec()
		if has_pre:
			for _i in range(n):
				pre.call()
				fn.call()
		else:
			for _i in range(n):
				fn.call()
		var dt: int = Time.get_ticks_usec() - t0
		samples.append(dt)
		if best == 0 or dt < best:
			best = dt
	var per := 1000.0 * float(best) / float(n)
	_rows.append({"case": label, "iters": n, "ns_per_op": per, "samples_us": samples})
	print("PERF\t%s\t%d\t%.0f" % [label, n, per])

func _clear_entities() -> void:
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		if is_instance_valid(e):
			e.free()

func _nav_alt(e: McEntity) -> void:
	_flip = not _flip
	e.nav_to(_targets[1] if _flip else _targets[0])

func _nav_alt_fn(e: McEntity) -> Callable:
	return func() -> void:
		_nav_alt(e)

func _nav_cold_pre(e: McEntity) -> Callable:
	return func() -> void:
		_NavScan.invalidate_all()
		e._nav_grid()._dirty = true

func _put_door(x: int, z: int) -> void:
	Mc.world.edit(Vector3i(x, 0, z), Mc.blocks.state(&"minecraft:oak_door", {"half": "lower"}), &"generation")
	Mc.world.edit(Vector3i(x, 1, z), Mc.blocks.state(&"minecraft:oak_door", {"half": "upper"}), &"generation")

func _group_flat() -> void:
	if not Mc.packs.has(&"vanilla"):
		Mc.packs.load("res://packs/vanilla")
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	for cx in range(-1, 2):
		for cz in range(-1, 2):
			var col := _Column.new(cx, cz)
			col.state = _Column._GENERATED
			Mc.world._put_column(Vector2i(cx, cz), col)
			Mc.world.fill(Vector3i(cx * 16, -1, cz * 16), Vector3i(cx * 16 + 16, 1, cz * 16 + 16), grass)
	_targets[0] = Vector3(12.5, 0.1, 20.5)
	_targets[1] = Vector3(4.5, 0.1, 20.5)
	var e: McEntity = Mc.entities.spawn(&"minecraft:cow", Vector3(8.5, 0.1, 8.5))
	if e == null:
		printerr("perf_task_modules: flat entity spawn failed")
		return
	_nav_alt(e)
	print("PERF-INFO flat path=%d active=%s" % [e._nav._path.size(), str(e._nav._active)])
	var two_d := FX.push_rules({"nav_3d_enabled": false})
	_bench("nav_flat_2d_cold", 30, _nav_alt_fn(e), _nav_cold_pre(e))
	_bench("nav_flat_2d_warm", 400, _nav_alt_fn(e))
	FX.pop_rules(two_d)
	_bench("nav_flat_cold", 30, _nav_alt_fn(e), _nav_cold_pre(e))
	_bench("nav_flat_warm", 400, _nav_alt_fn(e))
	var nav = e._nav_grid()
	var try3d := Callable(nav, "_try_nav_3d")
	var fp0: Vector3 = e.global_position
	var fp := Vector3i(int(floor(fp0.x)), int(floor(fp0.y)), int(floor(fp0.z)))
	var two := false
	var nav_script: Script = _NavGrid
	for mt: Dictionary in nav_script.get_script_method_list():
		if mt["name"] == "_try_nav_3d":
			two = (mt["args"] as Array).size() > 1
	_bench("diag_nav_try3d", 400, func() -> void:
		if two:
			try3d.call(_targets[0], fp)
		else:
			try3d.call(_targets[0]))
	_bench("diag_nav_refresh", 4000, func() -> void:
		nav._refresh())
	_bench("diag_nav_loaded", 4000, func() -> void:
		nav._loaded_state_same())
	_bench("diag_nav_hz", 4000, func() -> void:
		_NavScan.sync_hazard())
	_bench("nav_progress_tick", 20000, func() -> void:
		nav.progress())
	var opts := {"entity_height": 2, "can_climb": true, "can_open_doors": false, "aquatic": false, "max_nodes": 128}
	_bench("nav3d_flat_find_path", 400, func() -> void:
		_Nav3D.find_path(Vector3i(8, 0, 8), Vector3i(12, 0, 20), opts))
	_bench("nav3d_flat_repeat", 400, func() -> void:
		_Nav3D.find_path(Vector3i(8, 0, 8), Vector3i(12, 0, 12), opts))
	var miss := [0]
	_bench("nav3d_flat_miss", 300, func() -> void:
		var k: int = miss[0]
		miss[0] = (k + 1) % 40
		_Nav3D.find_path(Vector3i(8 + k % 8, 0, 8 + (k / 8) % 5), Vector3i(12, 0, 12), opts))
	var src: Array[Dictionary] = _Nav3D.find_path(Vector3i(8, 0, 8), Vector3i(12, 0, 20), opts)
	_bench("diag_nav3d_dup", 400, func() -> void:
		var d: Array[Dictionary] = src.duplicate(true) as Array[Dictionary]
		d.clear())
	_bench("diag_nav3d_copy", 400, func() -> void:
		var n := src.size()
		var out: Array[Dictionary] = []
		out.resize(n)
		for i in range(n):
			var w: Dictionary = src[i]
			var m := {}
			m["pos"] = w["pos"]
			m["jump"] = w["jump"]
			m["climb"] = w["climb"]
			out[i] = m
		out.clear())
	_bench("diag_nav3d_copy2", 400, func() -> void:
		var out: Array[Dictionary] = []
		for w: Dictionary in src:
			out.append({"pos": w["pos"], "jump": w["jump"], "climb": w["climb"]})
		out.clear())
	_bench("diag_nav3d_ctx", 4000, func() -> void:
		_Nav3D._Ctx.new())
	_bench("diag_nav3d_key", 4000, func() -> void:
		var key := "%d,%d,%d>%d,%d,%d;%d;%d;%s;%s;%s;%s;%d" % [
			8, 0, 8, 12, 0, 20, 2, 3, true, false, true, false, 128]
		key.length())
	_bench("diag_nav3d_rules", 4000, func() -> void:
		_Rule.value(&"nav_hazard_tags")
		_Rule.value(&"climbable_tags"))
	_bench("diag_nav3d_shallow", 4000, func() -> void:
		var d: Array[Dictionary] = src.duplicate()
		d.clear())
	var v: McEntity = Mc.entities.spawn(&"minecraft:villager", Vector3(3.5, 0.1, 8.5))
	v._wish = Vector3.RIGHT
	var open_fn := Callable(v._door_opener, "tick")
	_bench("door_opener_no_door", 20000, open_fn)
	_put_door(4, 8)
	open_fn.call()
	_bench("door_opener_open_door_ahead", 20000, open_fn)
	_put_door(6, 8)
	_bench("door_opener_closed_door_out_of_reach", 20000, open_fn)
	var mx := [3.51]
	var move_pre := func() -> void:
		mx[0] = mx[0] + 0.01
		if mx[0] > 4.4:
			mx[0] = 3.51
		v.global_position = Vector3(mx[0], 0.1, 12.5)
	_bench("door_opener_moving_pre", 20000, func() -> void:
		pass, move_pre)
	_bench("door_opener_moving_no_door", 20000, open_fn, move_pre)
	e._wish = Vector3.RIGHT
	_bench("door_opener_no_flag", 20000, func() -> void:
		if e._door_opener != null:
			e._door_opener.tick())
	_clear_entities()
	Mc.world._columns.clear()
	_NavScan.invalidate_all()

func _group_world() -> void:
	for a: StringName in [&"inventory", &"pause"]:
		if not Mc.input._actions.has(a):
			var empty: Array[InputEvent] = []
			Mc.input.register_action(a, empty)
	_Settings.set_key("skin", "")
	Mc.clock.set_time_of_day(NOON)
	await Mc.game.start_world({"seed": 1, "view_radius": 2})
	await get_tree().process_frame
	_player = Mc.game.player
	if _player == null:
		printerr("perf_task_modules: no player")
		return
	Mc.hud.set_skin(&"java_desktop")
	await get_tree().process_frame
	_effect_ids()
	_hud_cases()
	_fov_cases()
	_nav_natural_cases()
	_screen_cases()
	_hud_touch_case()

func _effect_ids() -> void:
	var table: Variant = Mc.hooks.get_hook(&"rule").call(&"status_effects", {})
	_ids.clear()
	if table is Dictionary:
		for k: Variant in (table as Dictionary).keys():
			_ids.append(StringName(String(k)))

func _add_effects(n: int, duration: int = 600) -> void:
	for i in range(mini(n, _ids.size())):
		_player.add_effect(_ids[i], duration, i % 2)

func _pre_tick() -> void:
	_tk += 1
	for k: Variant in _store.keys():
		var ee: Dictionary = _store[k]
		ee["duration"] = int(ee["duration"]) - 1

func _print_connections() -> void:
	var parts: Array[String] = []
	for c: Dictionary in _player.stats_changed.get_connections():
		var cb: Callable = c["callable"]
		var obj = cb.get_object()
		var path := ""
		if obj != null and obj.get_script() != null:
			path = (obj.get_script() as Script).resource_path.get_file()
		elif obj != null:
			path = obj.get_class()
		parts.append("%s.%s" % [path, cb.get_method()])
	print("PERF-INFO stats_changed connections: %s" % "; ".join(parts))

func _hud_touch_case() -> void:
	_add_effects(EFFECT_N, 10000000)
	_store = _player._effects
	Mc.hud.set_skin(&"bedrock_touch")
	var touch: Control = (Mc.hud._residents as Dictionary).get(&"effects")
	var touch_tick := Callable(touch, "_on_tick")
	_bench("hud_effects_tick_16_touch", 4000, func() -> void:
		touch_tick.call(_tk), Callable(self, "_pre_tick"))
	Mc.hud.set_skin(&"java_desktop")
	for id in _ids:
		_player.remove_effect(id)

func _hud_cases() -> void:
	var res: Dictionary = Mc.hud._residents
	var effects: Control = res.get(&"effects")
	var bossbar: Control = res.get(&"bossbar")
	var attack: Control = res.get(&"attack")
	var feedback: Control = res.get(&"feedback")
	var durability: Control = res.get(&"durability")
	var armor: Control = res.get(&"armor")
	var offhand: Control = res.get(&"offhand")
	if effects == null or bossbar == null or attack == null or feedback == null:
		printerr("perf_task_modules: residents missing")
		return
	var effects_tick := Callable(effects, "_on_tick")
	var boss_tick := Callable(bossbar, "_on_tick")
	var attack_tick := Callable(attack, "_on_tick")
	var feedback_tick := Callable(feedback, "_on_tick")
	_bench("hud_effects_tick_0", 20000, func() -> void:
		effects_tick.call(_tk))
	_bench("hud_stats_changed_storm_0", 3000, func() -> void:
		_player.stats_changed.emit(_player))
	_print_connections()
	_add_effects(EFFECT_N, 10000000)
	_store = _player._effects
	_bench("hud_effects_pre", 4000, func() -> void:
		pass, Callable(self, "_pre_tick"))
	_bench("hud_effects_tick_16", 4000, func() -> void:
		effects_tick.call(_tk), Callable(self, "_pre_tick"))
	_bench("hud_effects_refresh_16", 4000, func() -> void:
		effects.call("_refresh"))
	_clear_entities()
	var p3: Vector3 = _player.global_position
	var n := 0
	for i in range(MOB_N):
		var at := p3 + Vector3(float(i % 10) * 1.2 - 6.0, 2.0, float(int(float(i) * 0.1)) * 1.2 - 6.0)
		if Mc.entities.spawn(&"minecraft:cow", at) != null:
			n += 1
	print("PERF-INFO mobs_spawned=%d effects=%d" % [n, _ids.size()])
	_player.inventory.set_slot(0, Mc.items.stack(&"minecraft:iron_sword", 1))
	_player.selected_slot = 0
	var tc := int(Mc.clock.tick_count)
	_player._last_attack_tick = tc - 100
	var steady := func() -> void:
		effects_tick.call(_tk)
		boss_tick.call(_tk)
		attack_tick.call(_tk)
		feedback_tick.call(_tk)
	_bench("hud_bossbar_tick_none_100", 4000, func() -> void:
		boss_tick.call(_tk))
	_bench("hud_all_tick_steady", 2000, steady, Callable(self, "_pre_tick"))
	var boss: McEntity = Mc.entities.spawn(&"minecraft:wither", p3 + Vector3(3.0, 6.0, 3.0), {"max_health": 100.0})
	_bench("hud_bossbar_tick_boss_100", 4000, func() -> void:
		boss_tick.call(_tk))
	if boss != null and is_instance_valid(boss):
		boss.despawn()
	for i in range(RAID_N):
		Mc.entities.spawn(&"minecraft:pillager", p3 + Vector3(float(i) * 2.0 - 4.0, 2.0, 4.0), {"raider": true})
	_bench("hud_bossbar_tick_raid_100", 4000, func() -> void:
		boss_tick.call(_tk))
	var loaded_pre := func() -> void:
		_pre_tick()
		feedback.set("_hurt_left", 5)
		_player._last_attack_tick = tc - 3
	_bench("hud_all_tick_loaded_pre", 2000, func() -> void:
		pass, loaded_pre)
	_bench("hud_all_tick_loaded", 2000, steady, loaded_pre)
	_clear_entities()
	_player._last_attack_tick = tc - 3
	_bench("hud_attack_tick_charging", 20000, func() -> void:
		attack_tick.call(0))
	_player._last_attack_tick = tc - 100
	_bench("hud_attack_tick_ready", 20000, func() -> void:
		attack_tick.call(0))
	_bench("hud_feedback_tick_idle", 40000, func() -> void:
		feedback_tick.call(0))
	_bench("hud_feedback_tick_flash", 20000, func() -> void:
		feedback_tick.call(0), func() -> void:
		feedback.set("_hurt_left", 5))
	_bench("hud_feedback_on_stats", 20000, func() -> void:
		feedback.call("_on_stats", _player))
	_diag_feedback(feedback, feedback_tick)
	_diag_badge()
	_diag_effects(effects)
	_bench("hud_durability_refresh", 20000, func() -> void:
		durability.call("_refresh"))
	_bench("hud_armor_refresh", 20000, func() -> void:
		armor.call("_refresh"))
	_bench("hud_offhand_refresh", 20000, func() -> void:
		offhand.call("_refresh"))
	_bench("hud_stats_changed_storm_16", 3000, func() -> void:
		_player.stats_changed.emit(_player))
	_bench("hud_mc_tick", 40000, func() -> void:
		Mc.hud._on_tick(0))
	for id in _ids:
		_player.remove_effect(id)

func _fov_cases() -> void:
	_player._sprint = false
	_bench("player_fov_idle", 20000, func() -> void:
		_player._update_fov())
	_player._sprint = true
	_bench("player_fov_sprint", 20000, func() -> void:
		_player._update_fov())
	_player._sprint = false
	for _i in range(80):
		_player._update_fov()

func _nav_natural_cases() -> void:
	var p3: Vector3 = _player.global_position
	var e: McEntity = Mc.entities.spawn(&"minecraft:cow", p3 + Vector3(0.5, 0.2, 0.5))
	if e == null:
		printerr("perf_task_modules: natural nav entity spawn failed")
		return
	_targets[0] = p3 + Vector3(12.5, 0.0, 12.5)
	_targets[1] = p3 + Vector3(-12.5, 0.0, 8.5)
	_nav_alt(e)
	print("PERF-INFO natural path=%d active=%s y=%.1f" % [e._nav._path.size(), str(e._nav._active), p3.y])
	var two_d := FX.push_rules({"nav_3d_enabled": false})
	_bench("nav_natural_2d_cold", 20, _nav_alt_fn(e), _nav_cold_pre(e))
	_bench("nav_natural_2d_warm", 200, _nav_alt_fn(e))
	FX.pop_rules(two_d)
	_bench("nav_natural_cold", 20, _nav_alt_fn(e), _nav_cold_pre(e))
	_bench("nav_natural_warm", 200, _nav_alt_fn(e))
	var nav = e._nav_grid()
	_bench("diag_nav_refresh_scan", 20, func() -> void:
		nav._refresh(), _nav_cold_pre(e))
	_diag_scan_parts(e)
	_bench("diag_nav_ensure_astar", 100, func() -> void:
		nav._ensure_astar(), func() -> void:
		nav._cache_entry.erase("astar"))
	_bench("diag_nav_ensure_dicts", 100, func() -> void:
		nav._ensure_dicts(), func() -> void:
		nav._cache_entry.erase("walk"))
	var cell := Vector3i(int(floor(p3.x)) - 6, int(floor(p3.y)) - 1, int(floor(p3.z)) - 6)
	var stone := Mc.blocks.state(&"minecraft:stone")
	var cobble := Mc.blocks.state(&"minecraft:cobblestone")
	var alt := [false]
	var edit_pre := func() -> void:
		alt[0] = not alt[0]
		Mc.world.edit(cell, stone if alt[0] else cobble, &"pack")
	_bench("nav_natural_edit_pre", 20, func() -> void:
		pass, edit_pre)
	_bench("nav_natural_edit", 20, _nav_alt_fn(e), edit_pre)
	Mc.entities._forget(e)
	e.free()
	var v: McEntity = Mc.entities.spawn(&"minecraft:villager", p3 + Vector3(0.5, 0.2, 2.5))
	if v != null:
		v._wish = Vector3.RIGHT
		_bench("door_opener_natural_no_door", 20000, Callable(v._door_opener, "tick"))
		Mc.entities._forget(v)
		v.free()

func _diag_scan_parts(e: McEntity) -> void:
	if not _want("diag_scan"):
		return
	var nav = e._nav_grid()
	var hh := ceili(e.def.hitbox.y)
	var no_g: int = nav._base_y - _NavScan.SCAN_BAND - 1
	var aquatic: bool = e.def.category == &"aquatic"
	var mk := func() -> Array:
		var garr := PackedInt32Array()
		garr.resize(_NavScan.GRID_CELLS)
		garr.fill(no_g)
		var ft := PackedByteArray()
		ft.resize(_NavScan.GRID_CELLS)
		var hi := PackedInt32Array()
		hi.resize(_NavScan.GRID_CELLS)
		hi.fill(_NavScan._MIN_Y - 1)
		var lo := PackedInt32Array()
		lo.resize(_NavScan.GRID_CELLS)
		lo.fill(_NavScan._MAX_Y_EXCL)
		return [garr, ft, hi, lo]
	var a: Array = mk.call()
	_bench("diag_scan_a_scan", 20, func() -> void:
		_NavScan._scan_fast(nav._origin, nav._base_y, hh, a[0], a[1], a[2], a[3]))
	var b: Array = mk.call()
	_bench("diag_scan_b_scan_prune", 20, func() -> void:
		_NavScan._scan_fast(nav._origin, nav._base_y, hh, b[0], b[1], b[2], b[3])
		_NavScan._prune_unreachable(b[0], no_g))
	var c: Array = mk.call()
	var wt := PackedByteArray()
	wt.resize(_NavScan.GRID_CELLS)
	_bench("diag_scan_c_scan_prune_weights", 20, func() -> void:
		var wn: int = _NavScan._scan_fast(nav._origin, nav._base_y, hh, c[0], c[1], c[2], c[3])
		wn -= _NavScan._prune_unreachable(c[0], no_g)
		_NavScan._weights(hh, no_g, c[0], c[1], c[2], c[3], wt, aquatic, false))

func _diag_feedback(feedback: Control, feedback_tick: Callable) -> void:
	if not _want("diag_fb"):
		return
	var zero := func() -> void:
		feedback.set("_hurt_left", 0)
	_bench("diag_fb_pre", 40000, func() -> void:
		pass, zero)
	_bench("diag_fb_zero", 40000, func() -> void:
		feedback_tick.call(0), zero)
	_bench("diag_fb_apply", 40000, func() -> void:
		feedback.call("_apply"))
	_bench("diag_fb_trivial", 40000, func() -> void:
		feedback.call("get_mouse_filter"))
	_bench("diag_fb_direct", 40000, func() -> void:
		feedback._on_tick(0), zero)
	_bench("diag_fb_ticks", 40000, func() -> void:
		feedback.call("_flash_ticks"))
	print("PERF-INFO feedback _hurt_left=%d" % int(feedback.get("_hurt_left")))

func _diag_badge() -> void:
	if not _want("diag_badge"):
		return
	var effects: Control = (Mc.hud._residents as Dictionary).get(&"effects")
	if effects == null:
		return
	var proto := effects.get_node("TextProto") as Label
	_bench("diag_badge_label_dup", 2000, func() -> void:
		var l: Label = proto.duplicate()
		l.free())
	_bench("diag_badge_label_new", 2000, func() -> void:
		var l := Label.new()
		l.free())
	_bench("diag_badge_control_new", 4000, func() -> void:
		var c := Control.new()
		c.free())
	_bench("diag_badge_make", 400, func() -> void:
		var b: Control = effects.call("_make_badge")
		b.get_parent().remove_child(b)
		b.free())

func _diag_effects(effects: Control) -> void:
	if not _want("diag_fx"):
		return
	_bench("diag_fx_sorted", 400, func() -> void:
		effects.call("_sorted_effects"))
	_bench("diag_fx_layout", 400, func() -> void:
		effects.call("_layout"))
	_bench("diag_fx_badge", 400, func() -> void:
		effects.call("_apply_badge", 0, _ids[0], 1))
	if effects.has_method("_sync_all"):
		_bench("diag_fx_sync", 400, func() -> void:
			effects.call("_sync_all", _tk))
		_bench("diag_fx_run_due", 400, func() -> void:
			effects.call("_sync_all", _tk)
			effects.call("_run_due", _tk))
	_bench("diag_fx_shown", 4000, func() -> void:
		effects.call("_shown"))
	_bench("diag_fx_cap", 4000, func() -> void:
		effects.call("_capacity"))

func _diag_creative() -> void:
	if not _want("diag_cr"):
		return
	_player.set_meta(&"game_mode", "creative")
	var s: Control = Mc.hud._open_screen(&"creative", _player)
	if s == null:
		return
	var proto := s.get_node_or_null("CellProto") as Button
	_bench("diag_cr_rebuild", 100, func() -> void:
		s.call("_rebuild"))
	if proto != null:
		_bench("diag_cr_dup", 400, func() -> void:
			var b: Button = proto.duplicate()
			b.free())
	_bench("diag_cr_views", 100, func() -> void:
		s.call("_layout_screen"))
	Mc.hud.close(s)
	if is_instance_valid(s):
		s.free()
	_player.set_meta(&"game_mode", "survival")

func _diag_open(id: StringName, model) -> void:
	if not _want("diag_open"):
		return
	var packed: PackedScene = Mc.hud._resolve_scene(id)
	var t := PackedInt64Array()
	t.resize(6)
	var n := 20
	for _rep in range(n):
		var t0 := Time.get_ticks_usec()
		var node: Control = packed.instantiate()
		var t1 := Time.get_ticks_usec()
		if "screen_id" in node:
			node.set("screen_id", id)
		node.theme = Mc.hud._Theme
		Mc.hud._ensure_root()
		var t2 := Time.get_ticks_usec()
		Mc.hud._viewport.add_child(node)
		var t3 := Time.get_ticks_usec()
		if node.has_method("bind"):
			node.bind(model)
		var t4 := Time.get_ticks_usec()
		Mc.hud.open(node, true)
		var t5 := Time.get_ticks_usec()
		Mc.hud.close(node)
		if is_instance_valid(node):
			node.free()
		t[0] += t1 - t0
		t[1] += t2 - t1
		t[2] += t3 - t2
		t[3] += t4 - t3
		t[4] += t5 - t4
		t[5] += Time.get_ticks_usec() - t5
	print("PERF-INFO open %s: instantiate=%d theme=%d add_child=%d bind=%d open=%d close=%d us" % [
		id, t[0] / n, t[1] / n, t[2] / n, t[3] / n, t[4] / n, t[5] / n])

func _diag_residents() -> void:
	if not _want("diag_res"):
		return
	for id_v: Variant in Mc.hud._resident_ids:
		var id: StringName = id_v
		var packed: PackedScene = Mc.hud._resolve_scene(id)
		if packed == null:
			continue
		var t0 := Time.get_ticks_usec()
		var node: Control = packed.instantiate()
		var t1 := Time.get_ticks_usec()
		Mc.hud._viewport.add_child(node)
		var t2 := Time.get_ticks_usec()
		if node.has_method("bind"):
			node.bind(_player)
		var t3 := Time.get_ticks_usec()
		Mc.hud._viewport.remove_child(node)
		node.free()
		print("PERF-INFO resident %s: instantiate=%d add_child=%d bind=%d us" % [id, t1 - t0, t2 - t1, t3 - t2])

func _open_close(id: StringName) -> void:
	var s: Control = Mc.hud._open_screen(id, _player)
	Mc.hud.close(s)
	if s != null and is_instance_valid(s):
		s.free()

func _screen_cases() -> void:
	var probe: Array[StringName] = [&"minecraft:speed", &"minecraft:regeneration", &"minecraft:apple",
		&"minecraft:zombie", &"minecraft:bedrock"]
	var by_name: Array[StringName] = probe.duplicate()
	by_name.sort()
	var by_string: Array[String] = []
	for id: StringName in probe:
		by_string.append(String(id))
	by_string.sort()
	print("PERF-INFO stringname_sort=%s | string_sort=%s" % [str(by_name), str(by_string)])
	_diag_residents()
	_diag_open(&"inventory", _player)
	_diag_open(&"creative", _player)
	_diag_creative()
	_bench("hud_open_inventory", 300, func() -> void:
		_open_close(&"inventory"))
	_bench("hud_open_creative", 300, func() -> void:
		_open_close(&"creative"))
	_bench("hud_set_skin", 40, func() -> void:
		Mc.hud.set_skin(&"bedrock_touch" if Mc.hud._current_skin == &"java_desktop" else &"java_desktop"))
	Mc.hud.set_skin(&"java_desktop")
