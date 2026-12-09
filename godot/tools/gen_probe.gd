## gen_probe.gd — tools
## 职责：票 R2-13 ② 实测探针（只读计时）——载 vanilla → 新世界（slot −1）后，对玩家周围若干已生成列在离线重跑一遍列生成，
##   逐项报耗时：每个生成器的 apply、重算高度图、sky_apply（各自 p50 / max，µs），给 gen 分片定边界；不落盘、不改世界（重跑结果丢弃）
## interface: 无（独立场景 tools/gen_probe.tscn；参数 --seed= --cols=）
## 依赖: Mc 门面、packs/vanilla；白盒 Mc.world._gen_chunk / _sorted_generators / _recompute_heightmap、LightEngine.sky_apply（tools 不在 T8 扫描域）
## 可测性: headless 实跑 Godot --headless --path godot res://tools/gen_probe.tscn -- --cols=12；输出 [gen_probe] 行供人工抄录
## 禁止事项: 不改 rule、不写世界；不进 T1 / T2 / T3 扫描域
extends Node

var _seed := 1
var _cols := 12


func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--seed="):
			_seed = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--cols="):
			_cols = arg.get_slice("=", 1).to_int()
		else:
			printerr("gen_probe: unknown arg: " + arg)
			get_tree().quit(2)
			return
	Mc.packs.load("res://packs/vanilla")
	var ok: bool = await Mc.game.start_world({"seed": _seed, "save_slot": -1, "view_radius": 2})
	print("[gen_probe] started ok=%s" % ok)
	var names: Array = []
	var us: Array = []
	var gens: Array = Mc.world._sorted_generators()
	for e: Array in gens:
		var scp: Script = (e[0] as RefCounted).get_script()
		names.append(scp.resource_path.get_file() if scp != null else "?")
		us.append([])
	var hm_us: Array = []
	var sky_us: Array = []
	var whole: Array = []
	var n := 0
	for c_v: Vector2i in Mc.world._columns.keys():
		if n >= _cols:
			break
		n += 1
		# 整体一次（对照）
		var t_all := Time.get_ticks_usec()
		var col = Mc.world._gen_chunk(c_v.x, c_v.y)
		whole.append(Time.get_ticks_usec() - t_all)
		# 分项：逐生成器（列重建一次后各自重跑；生成器对同一列重跑结果相同，耗时口径有效）
		var col2: RefCounted = Mc.world._gen_chunk(c_v.x, c_v.y)
		for i in range(gens.size()):
			var gen: RefCounted = gens[i][0]
			var rng := RandomNumberGenerator.new()
			var scp: Script = gen.get_script()
			rng.seed = hash([_seed, c_v.x, c_v.y, scp.resource_path if scp != null else ""])
			Mc.world._generating_on = true
			Mc.world._generating = c_v
			var t := Time.get_ticks_usec()
			gen.apply(c_v, Mc.world, rng)
			(us[i] as Array).append(Time.get_ticks_usec() - t)
			Mc.world._generating_on = false
		var t2 := Time.get_ticks_usec()
		Mc.world._recompute_heightmap(col2)
		hm_us.append(Time.get_ticks_usec() - t2)
		t2 = Time.get_ticks_usec()
		(LightEngine as GDScript).sky_apply(col2)
		sky_us.append(Time.get_ticks_usec() - t2)
		Mc.world._columns.erase(c_v)
	print("[gen_probe] cols=%d gen_chunk_whole_us p50/max=%d/%d" % [n, _p(whole, 50), _p(whole, 100)])
	for i in range(names.size()):
		print("[gen_probe] gen[%s] p50/max us=%d/%d" % [names[i], _p(us[i], 50), _p(us[i], 100)])
	print("[gen_probe] heightmap p50/max us=%d/%d sky_apply p50/max us=%d/%d" % [
		_p(hm_us, 50), _p(hm_us, 100), _p(sky_us, 50), _p(sky_us, 100)])
	Mc.game.end_world(false)
	await get_tree().process_frame
	get_tree().quit()


func _p(a: Array, pct: int) -> int:
	if a.is_empty():
		return 0
	var s := a.duplicate()
	s.sort()
	return int(s[mini(s.size() - 1, (s.size() * pct) / 100)])


const LightEngine := preload("res://mc_engine/internal/light_engine.gd")
