## terrain_stats.gd — tool
## 职责：W1-05 地形统计 bench：32×32 列顺序打乱生成，输出分位 / 水占比 / 树 / 煤直方图 / gen_ms JSON
## interface: 场景入口 tools/terrain_stats.tscn，user args --chunks=1024 --seed=1；末行 JSON；退出码按分位带判据
##   （票面 -s 直跑不可行：-s 编译期无 autoload 全局，引擎脚本 Mc 标识符全部编译失败，走票内备用 tscn 路径）
## 依赖: Mc 门面（autoload）、packs/vanilla/gen 生成器、tests 夹具 plain_blocks
## 可测性: godot --headless --path godot res://tools/terrain_stats.tscn -- --chunks=1024 --seed=1 exit 0；两次运行除 gen_ms_avg 外逐字节相同
## 禁止事项: 不为过线改判据（P50∈[64,68] P95≤75 P5≤62 树∈[0.2,1.0]）；只读统计
extends Node

const _Noise := preload("res://packs/vanilla/gen/plains_noise.gd")
const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")


func _ready() -> void:
	var code := _run()
	get_tree().quit(code)


func _arg_int(key: String, def_v: int) -> int:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--%s=" % key):
			return int(a.get_slice("=", 1))
	return def_v


func _percentile(sorted: Array, f: float) -> int:
	var idx: int = clampi(roundi(f * (sorted.size() - 1)), 0, sorted.size() - 1)
	return sorted[idx]


func _run() -> int:
	_Fixture.register()
	var wseed := _arg_int("seed", 1)
	var chunks := _arg_int("chunks", 1024)
	var side := roundi(sqrt(float(chunks)))
	Mc.world._set_seed(wseed)  # 票 W4-05：seed getter-only，注入走内部缝
	# 生成器归属会话（票 W4-05 契约 ⑤）：本工具依赖 plain_blocks 夹具不能 load vanilla 包 →
	# 会话内注册同款 4 生成器，末尾 _rollback 摘除
	Mc.world._begin_pack(&"terrain_stats")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()
	# 顺序打乱：先 (1,0) 再 (0,0)，其余按 seed 派生 rng 洗牌（顺序无关验证）
	var coords: Array = [Vector2i(1, 0), Vector2i(0, 0)]
	for x in range(side):
		for z in range(side):
			var c := Vector2i(x, z)
			if c != Vector2i(1, 0) and c != Vector2i(0, 0):
				coords.append(c)
	var order_rng := RandomNumberGenerator.new()
	order_rng.seed = wseed
	for i in range(coords.size() - 1, 0, -1):
		var j: int = order_rng.randi_range(0, i)
		var tmp = coords[i]
		coords[i] = coords[j]
		coords[j] = tmp
	# 顺序生成 + 计时
	var gen_usec: int = 0
	var heights: Array = []
	var hm_heights: Array = []
	var water_cols: int = 0
	var trees: int = 0
	var coal_total: int = 0
	var coal_hist: Dictionary = {}
	var coal_id: StringName = &"minecraft:coal_ore"
	for c in coords:
		var t0: int = Time.get_ticks_usec()
		var col = Mc.world._gen_chunk(c.x, c.y)
		gen_usec += Time.get_ticks_usec() - t0
		trees += _GenTrees.tree_positions_for(wseed, c.x, c.y).size()
		for lx in range(16):
			for lz in range(16):
				var hm: int = col.heightmap[lx + 16 * lz]
				hm_heights.append(hm)
				var wx: int = (c.x << 4) + lx
				var wz: int = (c.y << 4) + lz
				# 分位统计用地形面高度（噪声高度图，水列 = 其水下地面高度）
				heights.append(_Noise.height_at(wseed, wx, wz))
				if Mc.world.get_block(Vector3i(wx, hm - 1, wz)).def_id == &"minecraft:water":
					water_cols += 1
		for sy in range(col.sections.size()):
			var sec = col.sections[sy]
			if sec == null:
				continue
			for pi in range(sec.pal.size()):
				if sec.pal[pi].def_id != coal_id:
					continue
				var n: int = sec.ids.count(pi)
				if n == 0:
					continue
				coal_total += n
				coal_hist[str(sy)] = int(coal_hist.get(str(sy), 0)) + n
	# 统计汇总
	heights.sort()
	hm_heights.sort()
	var total: int = side * side
	var p5 := _percentile(heights, 0.05)
	var p50 := _percentile(heights, 0.5)
	var p95 := _percentile(heights, 0.95)
	var water_frac := float(water_cols) / float(total * 256)
	var trees_pc := float(trees) / float(total)
	var coal_pc := float(coal_total) / float(total)
	var gen_ms := float(gen_usec) / 1000.0 / float(total)
	var res := {
		"chunks": total,
		"seed": wseed,
		"height_p5": p5,
		"height_p50": p50,
		"height_p95": p95,
		"heightmap_p5": _percentile(hm_heights, 0.05),
		"heightmap_p50": _percentile(hm_heights, 0.5),
		"heightmap_p95": _percentile(hm_heights, 0.95),
		"water_frac": water_frac,
		"trees_per_chunk": trees_pc,
		"coal_per_chunk": coal_pc,
		"coal_hist_y16": coal_hist,
		"gen_ms_avg": gen_ms,
	}
	print(JSON.stringify(res))
	_Fixture.rollback()
	Mc.world._columns.clear()
	Mc.world._rollback(&"terrain_stats")
	# 判据：P50 ∈ [64,68] 且 P95 ≤ 75 且 P5 ≤ 62 且树 ∈ [0.2, 1.0]
	var ok := p50 >= 64 and p50 <= 68 and p95 <= 75 and p5 <= 62 and trees_pc >= 0.2 and trees_pc <= 1.0
	return 0 if ok else 1
