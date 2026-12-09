## model_load_probe.gd — tools
## 职责：只读计时探针（票 G-03 第一阶段立项用；结论见 decisions-log A-11）——载 vanilla 包（计墙钟）后对 models/*.tscn
##       全部实体模型逐个计时：load_json(geo) + load_json(anim)（parse）与 ModelBuilder.build()（build），每模型 3 次
##       （首次单独记为 cold，后两次取中位为 warm）；打印汇总表并写 test-results/g03/model_load.{json,md}。
##       不起世界（无 save_slot，零落盘到 userdata）。保留为工具：模型 JSON / 建模代码改动后重跑，看单模型耗时是否仍低于
##       8 ms 可见卡顿线、进场预热总量是否可接受。
## interface: 场景入口 tools/model_load_probe.tscn；打印 MODEL_LOAD_PROBE 后 quit(0)；无输入参数。
## 依赖: Mc 门面（Mc.packs.load）、mc_engine/internal/model_builder.gd、packs/vanilla/models。
## 可测性: E:\godot\4.7.2-stable\Godot_v4.7.2-stable_win64_console.exe --path godot res://tools/model_load_probe.tscn
##       （加 --headless 走 headless 渲染；非 headless 的桌面窗口跑法产物带 _desktop 后缀）
## 禁止事项: 不改引擎状态（不 spawn、不写 _visual_cache，自建模板测完即 free）；不写 test-results/g03 以外任何文件。
extends Node

const _ModelBuilder := preload("res://mc_engine/internal/model_builder.gd")
const _PACK := "res://packs/vanilla"
const _OUT := "res://test-results/g03"
const _REPS := 3


func _ready() -> void:
	_run.call_deferred()


func _median(v: Array) -> float:
	var s := v.duplicate()
	s.sort()
	return float(s[s.size() / 2])


func _run() -> void:
	var headless := DisplayServer.get_name() == "headless"
	var suffix := "" if headless else "_desktop"
	var preloaded := Mc.packs.has(&"vanilla")
	var pack_ms := -1.0
	if not preloaded:
		var t0 := Time.get_ticks_usec()
		var ok := Mc.packs.load(_PACK)
		pack_ms = (Time.get_ticks_usec() - t0) / 1000.0
		if not ok:
			push_error("[probe] 包加载失败")
			get_tree().quit(1)
			return
	# 包内全部 .json 字节（含 models/geo、models/anim、数据 json）——解析占比估算用
	var jb := _walk_json(_PACK)
	var json_bytes: int = jb.all
	var model_json_bytes: int = jb.model

	var rows: Array = []
	var ids: Array[String] = []
	var dir := DirAccess.open(_PACK + "/models")
	if dir != null:
		for f in dir.get_files():
			if f.ends_with(".tscn"):
				ids.append(f.get_basename())
	ids.sort()
	var rate_w := 0.0  # 字节 / ms（warm，按全部模型累计）
	var bytes_w := 0
	var parse_w_sum := 0.0
	for id in ids:
		var scene := load("%s/models/%s.tscn" % [_PACK, id]) as PackedScene
		var probe := scene.instantiate() as Node3D
		var geo_path := String(probe.get_meta(&"geo_json", ""))
		var anim_path := String(probe.get_meta(&"anim_json", ""))
		var tex_path := String(probe.get_meta(&"texture", ""))
		probe.free()
		var tex: Texture2D = null
		if tex_path != "":
			tex = load(tex_path) as Texture2D
		var geo_kb := _kb(geo_path)
		var anim_kb := _kb(anim_path)
		var cold := {"geo": 0.0, "anim": 0.0, "build": 0.0}
		var warm_geo: Array = []
		var warm_anim: Array = []
		var warm_build: Array = []
		for r in range(_REPS):
			var t1 := Time.get_ticks_usec()
			var geo := _ModelBuilder.load_json(geo_path)
			var t2 := Time.get_ticks_usec()
			var an := _ModelBuilder.load_json(anim_path)
			var t3 := Time.get_ticks_usec()
			var node := _ModelBuilder.build(StringName(id), geo, an, tex)
			var t4 := Time.get_ticks_usec()
			node.free()
			if r == 0:
				cold = {"geo": _ms(t2 - t1), "anim": _ms(t3 - t2), "build": _ms(t4 - t3)}
			else:
				warm_geo.append(_ms(t2 - t1))
				warm_anim.append(_ms(t3 - t2))
				warm_build.append(_ms(t4 - t3))
		var pg := _median(warm_geo)
		var pa := _median(warm_anim)
		var pb := _median(warm_build)
		var bytes := maxf(geo_kb, 0.0) * 1024 + maxf(anim_kb, 0.0) * 1024
		bytes_w += bytes
		parse_w_sum += pg + pa
		rows.append({
			"id": id, "geo_kb": geo_kb, "anim_kb": anim_kb,
			"cold_parse_ms": snappedf(cold.geo + cold.anim, 0.001), "cold_build_ms": snappedf(cold.build, 0.001),
			"cold_total_ms": snappedf(cold.geo + cold.anim + cold.build, 0.001),
			"parse_ms": snappedf(pg + pa, 0.001), "geo_ms": snappedf(pg, 0.001), "anim_ms": snappedf(pa, 0.001),
			"build_ms": snappedf(pb, 0.001), "total_ms": snappedf(pg + pa + pb, 0.001),
		})
	rate_w = bytes_w / parse_w_sum if parse_w_sum > 0.0 else 0.0
	# 包加载里 JSON 解析占比估算：按模型 warm 解析速率外推到包内全部 json 字节
	var est_parse_ms := (json_bytes / rate_w) if rate_w > 0.0 else -1.0
	var out := {
		"mode": "headless" if headless else "desktop",
		"godot": Engine.get_version_info().string,
		"pack_preloaded": preloaded,
		"pack_load_ms": snappedf(pack_ms, 0.001),
		"pack_json_bytes": json_bytes, "model_json_bytes": model_json_bytes,
		"model_parse_rate_kb_per_ms": snappedf(rate_w / 1024.0, 0.001),
		"pack_json_parse_est_ms": snappedf(est_parse_ms, 0.001),
		"note": "pack_json_parse_est_ms 为估算：包内 json 字节 ÷ 模型 warm 解析速率（KB/ms），非直接计时",
		"models": rows,
	}
	var stats := {}
	for k in ["parse_ms", "build_ms", "total_ms", "cold_total_ms"]:
		var v: Array = []
		for r in rows:
			v.append(r[k])
		stats[k] = {"max": v.max(), "median": _median(v), "sum": snappedf(v.reduce(func(a, b): return a + b, 0.0), 0.001)}
	out["summary"] = stats
	_write(_OUT + "/model_load%s.json" % suffix, JSON.stringify(out, "  ", false))
	_write(_OUT + "/model_load%s.md" % suffix, _md(out))
	print("MODEL_LOAD_PROBE done mode=%s models=%d pack_ms=%.1f est_json_parse_ms=%.1f" % [
		out.mode, rows.size(), pack_ms, est_parse_ms])
	for k in stats:
		print("  %s max=%.2f median=%.2f sum=%.1f" % [k, stats[k].max, stats[k].median, stats[k].sum])
	get_tree().quit(0)


func _walk_json(path: String) -> Dictionary:
	var res := {"all": 0, "model": 0}
	var d := DirAccess.open(path)
	if d == null:
		return res
	for f in d.get_files():
		if f.ends_with(".json"):
			var n := FileAccess.open(path + "/" + f, FileAccess.READ).get_length()
			res.all += n
			if path.contains("/models/"):
				res.model += n
	for sub in d.get_directories():
		var r := _walk_json(path + "/" + sub)
		res.all += r.all
		res.model += r.model
	return res


# 文件不存在返回 -1（如 phantom / slime 等无 anim json，load_json 返回 {}）
func _kb(path: String) -> float:
	var f := FileAccess.open(path, FileAccess.READ)
	return -1.0 if f == null else f.get_length() / 1024.0


func _ms(us: int) -> float:
	return us / 1000.0


# 只写本探针的产物（test-results/g03/）；LF / 无 BOM / 结尾换行
func _write(path: String, text: String) -> void:
	var f := FileAccess.open(path, FileAccess.WRITE)
	f.store_string(text.replace("\r\n", "\n") + "\n")
	f.close()


func _n(kb: float) -> String:
	return "无" if kb < 0.0 else "%.1f" % kb


func _md(o: Dictionary) -> String:
	var s: Dictionary = o.summary
	var ip := "×2–4（推算非实测）"
	var l := PackedStringArray()
	l.append("# G-03 实体模型加载耗时实测（%s 口径，Godot %s）" % [o.mode, o.godot])
	l.append("")
	l.append("- 计时口径：`%s`（%s）；每模型 3 次：cold = 进程内首次，warm = 后两次取中位；单位 ms。" % [
		o.mode, "无窗口、无渲染线程" if o.mode == "headless" else "桌面窗口、gl_compatibility"])
	l.append("- parse = `load_json(geo)` + `load_json(anim)`；build = `ModelBuilder.build()`；total = parse + build。")
	l.append("- 判定线（工单 §第一阶段 4）：单模型 total > 8 ms ⇒ 可见卡顿、须进第二阶段；包加载 > 300 ms（桌面）⇒ 须给优化方案。")
	l.append("")
	l.append("## 包加载")
	l.append("")
	l.append("| 项 | 值 |")
	l.append("| --- | --- |")
	l.append("| `Mc.packs.load(vanilla)` 墙钟 | %.1f ms（%s） |" % [o.pack_load_ms, "进程启动后已预载，本次未计时" if o.pack_preloaded else "本次进程实测"])
	l.append("| 包内 .json 总字节 | %.0f KB（其中 models/ 下 %.0f KB） |" % [o.pack_json_bytes / 1024.0, o.model_json_bytes / 1024.0])
	l.append("| JSON 解析占比（估算） | ≈ %.0f ms = 包内 json 字节 ÷ 模型 warm 解析速率 %.2f KB/ms；**非直接计时** |" % [
		o.pack_json_parse_est_ms, o.model_parse_rate_kb_per_ms])
	l.append("")
	l.append("## 逐模型")
	l.append("")
	l.append("| id | geo KB | anim KB | cold parse | cold build | cold total | parse | build | **total** | iPad 估计 %s |" % ip)
	l.append("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |")
	var over: Array = []
	for r in o.models:
		var t: float = r.total_ms
		if t > 8.0:
			over.append("%s(%.1f)" % [r.id, t])
		l.append("| %s | %s | %s | %.2f | %.2f | %.2f | %.2f | %.2f | **%.2f**%s | %.1f–%.1f |" % [
			r.id, _n(r.geo_kb), _n(r.anim_kb), r.cold_parse_ms, r.cold_build_ms, r.cold_total_ms,
			r.parse_ms, r.build_ms, t, " ⚠" if t > 8.0 else "", t * 2.0, t * 4.0])
	l.append("")
	l.append("## 汇总（warm 口径，%d 个模型）" % (o.models as Array).size())
	l.append("")
	l.append("| 指标 | 最大 | 中位 | 总和 |")
	l.append("| --- | ---: | ---: | ---: |")
	for k in ["parse_ms", "build_ms", "total_ms", "cold_total_ms"]:
		l.append("| %s | %.2f | %.2f | %.1f |" % [k, s[k].max, s[k].median, s[k].sum])
	l.append("")
	l.append("## 判定")
	l.append("")
	var smax: float = s.total_ms.max
	var smed: float = s.total_ms.median
	l.append("- 超过 8 ms 判定线的模型（warm total）：%d 个%s。" % [over.size(), "" if over.is_empty() else " — " + ", ".join(over)])
	l.append("- iPad 口径估计（×2–4，推算非实测）：单模型最大 %.1f–%.1f ms，中位 %.1f–%.1f ms。" % [
		smax * 2.0, smax * 4.0, smed * 2.0, smed * 4.0])
	l.append("- 包加载墙钟 %.1f ms（%s 口径）%s" % [
		o.pack_load_ms, o.mode,
		"（未计时）" if o.pack_preloaded else ("；> 300 ms，须给优化方案" if o.pack_load_ms > 300.0 else "；≤ 300 ms 桌面判定线")])
	return "\n".join(l)
