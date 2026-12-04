## bridge_check.gd — app
## 职责：W2-07 Web 批量桥验收页 —— start_world 计 entry_s（169 列 chunk_ready）→ 走动步 foot_circle_s /
##       walk_over_budget → 单行 JSON（console.log + Label；含 gd_web_ms 供 js_bridge_cdp_run.mjs 捕获）。
## interface: _ready()（自跑一次；无公开成员）
## 依赖: Mc 门面、packs/vanilla/gen/*、internal/chunk_mesher（gd_web_ms 参照）
## 可测性: Web 实跑 export-web.ps1 → serve-web.mjs → js_bridge_cdp_run.mjs；桌面不挂载
## 禁止事项: 不下"SP-1 过 / 不过"结论（W2-06 实测后架构师裁决）
extends Node

const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")
const _Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")

var _ready_cols: Dictionary = {}


func _ready() -> void:
	if not Mc.packs.has(&"vanilla"):
		Mc.packs.load("res://packs/vanilla")  # W2-07b：Web 桥页零包启动壳不装包，gen 线 Mc.blocks.state 需方块表
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	_run()


func _run() -> void:
	var count := {"n": 0}
	var on_ready := func(_cx: int, _cz: int) -> void:
		count["n"] += 1
	Mc.world.chunk_ready.connect(on_ready)
	var t0 := Time.get_ticks_usec()
	Mc.game.start_world({"seed": 1, "view_radius": 6})
	# 等 169 列 chunk_ready（start_world 本身等全 READY，此处按信号口径另计墙钟）
	while int(count["n"]) < 169:
		await get_tree().process_frame
	var entry_s := float(Time.get_ticks_usec() - t0) / 1000000.0
	var spawn: Vector3 = Mc.world.spawn_point
	# 走动步：东移 3 列 → 脚下圈 9 列 READY 墙钟 + 超支帧增量
	var sched = Mc.world._scheduler
	var over0: int = int(sched.stats.over_budget_frames)
	var t1 := Time.get_ticks_usec()
	var target := Vector3(spawn.x + 48.0, spawn.y, spawn.z)
	Mc.world.stream_around(target, 6)
	var tc := Vector2i(int(target.x) >> 4, int(target.z) >> 4)
	var frames := 0
	while frames < 3600:
		var all := true
		for dx in range(-1, 2):
			for dz in range(-1, 2):
				var col = Mc.world._column_at(tc + Vector2i(dx, dz))
				if col == null or col.state < 5:
					all = false
					break
			if not all:
				break
		if all:
			break
		frames += 1
		await get_tree().process_frame
	var foot_circle_s := float(Time.get_ticks_usec() - t1) / 1000000.0
	var walk_over_budget: int = int(sched.stats.over_budget_frames) - over0
	# GDScript 网格参照（两口径并列）：出生列一个非空区段 build × 20
	var gd_usec := _gd_mesh_usec(spawn)
	# 桥白盒
	var b = Mc.world._bridge
	var st: Dictionary = {
		"enabled": false, "parity_ok": false, "fallbacks": {"mesh": 0, "gen": 0, "slow": 0},
		"batches": 0, "sections": 0, "n_mean": 0.0, "n_max": 0,
		"c_ema_usec": 0, "last_batch_usec": 0, "gen_ok": false, "mesh_ok": false,
	}
	if b != null:
		st = b.stats.duplicate(true)
	var line := "{\"gd_web_ms\":%.3f,\"js_web_ms\":%.3f,\"enabled\":%s,\"parity_ok\":%s,\"gen_ok\":%s,\"mesh_ok\":%s,\"entry_s\":%.3f,\"foot_circle_s\":%.3f,\"walk_over_budget\":%d,\"fallbacks\":{\"mesh\":%d,\"gen\":%d,\"slow\":%d},\"batches\":%d,\"sections\":%d,\"n_mean\":%.1f,\"n_max\":%d,\"c_ema_usec\":%d,\"last_batch_usec\":%d}" % [
		float(gd_usec) / 1000.0, _js_per_section_ms(b), "true" if st.enabled else "false",
		"true" if st.parity_ok else "false", "true" if st.gen_ok else "false", "true" if st.mesh_ok else "false",
		entry_s, foot_circle_s, walk_over_budget,
		st.fallbacks.mesh, st.fallbacks.gen, st.fallbacks.slow,
		st.batches, st.sections, st.n_mean, st.n_max, st.c_ema_usec, st.last_batch_usec,
	]
	print(line)
	if OS.has_feature("web"):
		JavaScriptBridge.eval("console.log('%s')" % line.replace("'", "\\'"), true)
	var label := Label.new()
	label.text = line
	add_child(label)


# GDScript mesh 参照 µs/区段（spawn 列任一非空区段 build × 20 均值）
func _gd_mesh_usec(spawn: Vector3) -> int:
	var c := Vector2i(int(spawn.x) >> 4, int(spawn.z) >> 4)
	var col = Mc.world._column_at(c)
	if col == null:
		return 0
	for sy in range(24):
		var sec = col.section_at(sy)
		if sec == null:
			continue
		var streamer = Mc.world._streamer
		var req: Dictionary = streamer._mesh_request(c, sy)
		var t0 := Time.get_ticks_usec()
		for i in range(20):
			_Mesher.build(req["vox"], req["opaque"], req["solid"], req["tint"],
				req["cell"], req["sky"], req["block"], req["border"])
		return (Time.get_ticks_usec() - t0) / 20
	return 0


# 桥每区段全链路 ms（encode+eval+decode+emit+commit / sections）
func _js_per_section_ms(b) -> float:
	if b == null or int(b.stats.sections) == 0:
		return 0.0
	var bd: Dictionary = b.breakdown
	var total: int = int(bd.encode_usec) + int(bd.eval_usec) + int(bd.decode_usec) \
		+ int(bd.emit_usec) + int(bd.commit_usec)
	return float(total) / 1000.0 / float(b.stats.sections)
