# ==== bridge_fixture.gd（tool）====
# 名称：bridge_fixture
# 职责：W2-07 对拍 fixture 生成 —— 16 合成区段（scan 输入 + GDScript scan 记录 + build golden SHA）
#       + 9 区块 gen（encode_gen_input 线格式 + GDScript canonical 参考 + SHA）
#       + 参考文件 SHA（chunk_mesher.gd / gen/*.gd，Node 锁的失效哨）；写 tests/unit/fixtures/bridge_fixture.bin。
# 边界：只做装具与打印；不下结论；两次生成逐字节相同（不写时间戳）。
# 依赖：Mc（autoload，运行时取）、packs/vanilla/gen、tests/unit/fixtures/plain_blocks、internal/mesh_gen_bridge。
# 退出码：0=成功；2=参数错；3=blocks 注册失败。
# 变更：W2-07 新建。
# 备注：-s 直跑不可行（gen/*.gd 编译期无 autoload 全局，同 terrain_stats 教训）→ 票内备用
#       tscn 路径：godot --headless --path godot res://tools/bridge_fixture.tscn -- --sections=16 --chunks=9
extends Node

const _Bridge := preload("res://mc_engine/internal/mesh_gen_bridge.gd")
const _Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")
const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")

const MAGIC := "MCBFX01"
const OUT := "res://tests/unit/fixtures/bridge_fixture.bin"
const REF_FILES := [
	"res://mc_engine/internal/chunk_mesher.gd",
	"res://packs/vanilla/gen/terrain_plains.gd",
	"res://packs/vanilla/gen/water_plains.gd",
	"res://packs/vanilla/gen/ore_coal.gd",
	"res://packs/vanilla/gen/trees_oak.gd",
	"res://packs/vanilla/gen/plains_noise.gd",
]

var _n_sections := 16
var _n_chunks := 9


func _ready() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--sections="):
			_n_sections = arg.get_slice("=", 1).to_int()
		elif arg.begins_with("--chunks="):
			_n_chunks = arg.get_slice("=", 1).to_int()
		elif arg == "--golden":
			pass  # 兼容票面写法：golden 恒随 fixture 落档
		else:
			printerr("bridge_fixture: unknown arg: " + arg)
			get_tree().quit(2)
			return
	if _n_sections <= 0 or _n_chunks <= 0:
		printerr("bridge_fixture: bad --sections/--chunks")
		get_tree().quit(2)
		return
	var code := _run()
	get_tree().quit(code)


func _run() -> int:
	var mc: Node = Mc
	_Fixture.register()
	if not mc.blocks.has(&"minecraft:stone"):
		printerr("bridge_fixture: blocks 注册失败")
		return 3
	var out := PackedByteArray()
	out.append_array(MAGIC.to_ascii_buffer())
	# ---- mesh：合成区段 + scan 记录 + build golden ----
	var rng_extra := RandomNumberGenerator.new()
	rng_extra.seed = 99
	var items: Array = _Bridge.synth_sections(_n_sections, 7)
	out.append(items.size())
	for it in items:
		var vox: PackedByteArray = it["vox"]
		var np: int = it["np"]
		out.append(np)
		out.append_array(it["opaque"])
		out.append_array(it["solid"])
		out.append_array(it["border"])
		out.append_array(vox)
		# emit 附加输入：sky / block / tint / cell（PRG 派生，先收集再写）
		var sky := PackedByteArray()
		sky.resize(4096)
		var block := PackedByteArray()
		block.resize(4096)
		for i in range(4096):
			sky[i] = 15 if rng_extra.randf() < 0.8 else rng_extra.randi_range(0, 14)
			block[i] = rng_extra.randi_range(0, 4) if rng_extra.randf() < 0.1 else 0
		var tint := PackedByteArray()
		tint.resize(np)
		for i in range(np):
			tint[i] = rng_extra.randi_range(0, 1)
		var cells := PackedInt32Array()
		cells.resize(np * 6)
		for i in range(np * 6):
			var v := rng_extra.randi_range(0, 255)
			cells[i] = -1 if v == 255 else v  # 255 编码缺省格（emit 内 -1 → 0）
		for v2 in [sky, block]:
			out.append_array(v2)
		for i in range(np):
			out.append(tint[i])
		for i in range(np * 6):
			var c: int = cells[i]
			out.append(255 if c < 0 else c)
		# W5-01：emit 邻格采样的光照边界（PRG 派生，0..15；扁平 6×256 写档，golden 可复现）
		var sky_border := PackedByteArray()
		sky_border.resize(6 * 256)
		var block_border := PackedByteArray()
		block_border.resize(6 * 256)
		for i in range(6 * 256):
			sky_border[i] = rng_extra.randi_range(0, 15)
			block_border[i] = rng_extra.randi_range(0, 15) if rng_extra.randf() < 0.2 else 0
		out.append_array(sky_border)
		out.append_array(block_border)
		var border: Array = _Bridge._border_unflat(it["border"])
		var recs := _Mesher.scan(vox, it["opaque"], it["solid"], border)
		var sf := _count_sol(recs)
		out.append_array(_Bridge.scan_records_wire(recs, sf, recs.size() - sf))
		# golden：build() 输出 SHA
		var pal_cell: Array = []
		for i in range(np):
			pal_cell.append(PackedInt32Array([cells[i * 6], cells[i * 6 + 1], cells[i * 6 + 2], cells[i * 6 + 3], cells[i * 6 + 4], cells[i * 6 + 5]]))
		var res := _Mesher.build(vox, it["opaque"], it["solid"], tint, pal_cell, sky, block, border,
			_Bridge._border_unflat(sky_border), _Bridge._border_unflat(block_border))
		out.append_array(_hex2bin(_Bridge.mesh_sha(res)))
	# ---- gen：9 区块线格式 + GDScript canonical 参考 ----
	mc.world._set_seed(1)  # 票 W4-05：seed getter-only，注入走内部缝
	# 生成器归属会话（票 W4-05 契约 ⑤；plain_blocks 夹具不能 load vanilla 包 → 会话内注册，末尾回滚）
	mc.world._begin_pack(&"bridge_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		mc.world.register_generator(sc.new())
	mc.world._end_pack()
	var chunks: Array = []
	var half := _n_chunks / 2
	for dx in range(-half, half + 1):
		for dz in range(-half, half + 1):
			if chunks.size() < _n_chunks:
				chunks.append({"cx": dx, "cz": dz})
	var hsets: Array = []
	var gen_in := _Bridge.encode_gen_input(1, chunks, hsets)
	_u16(out, gen_in.size() & 65535)
	# 32 位长度：低 16 位已写，补高 16 位（fixture 单文件 < 4 GiB，实际恒 0）
	out.append((gen_in.size() >> 16) & 255)
	out.append((gen_in.size() >> 24) & 255)
	out.append_array(gen_in)
	out.append(chunks.size())
	for i in range(chunks.size()):
		var col = mc.world._gen_chunk(chunks[i]["cx"], chunks[i]["cz"])
		_i32(out, chunks[i]["cx"])
		_i32(out, chunks[i]["cz"])
		out.append_array(hsets[i]["h"])
		var secs: Array = _Bridge.col_sections_canonical(col)
		out.append(secs.size())
		for s in secs:
			out.append(s["sy"])
			out.append(s["pal"].size())
			for v in s["pal"]:
				out.append(v)
			out.append_array(s["ids"])
			out.append_array(_hex2bin(_Bridge.sections_sha([s])))
	# ---- 参考文件 SHA（Node 锁失效哨）----
	out.append(REF_FILES.size())
	for f in REF_FILES:
		var txt := FileAccess.get_file_as_string(f)
		var name: String = f.replace("res://", "")
		_u16(out, name.length())
		out.append_array(name.to_ascii_buffer())
		out.append_array(_sha_bytes(txt.to_utf8_buffer()))
	# 落盘
	var path := OUT.replace("res://", "godot/")
	var fa := FileAccess.open(OUT, FileAccess.WRITE)
	if fa == null:
		printerr("bridge_fixture: 写入失败 " + OUT)
		return 4
	fa.store_buffer(out)
	fa.close()
	print(JSON.stringify({
		"ok": true, "bytes": out.size(), "sections": items.size(), "chunks": chunks.size(),
		"path": path,
	}))
	_Fixture.rollback()
	mc.world._columns.clear()
	mc.world._rollback(&"bridge_fixture")
	mc.world._gen_warned.clear()
	return 0


func _count_sol(recs: PackedInt32Array) -> int:
	var n := 0
	for r in recs:
		if r & (1 << 23) == 0:
			n += 1
	return n


func _sha_bytes(data: PackedByteArray) -> PackedByteArray:
	var ctx := HashingContext.new()
	ctx.start(HashingContext.HASH_SHA256)
	ctx.update(data)
	return ctx.finish()


func _hex2bin(hex: String) -> PackedByteArray:
	var out := PackedByteArray()
	out.resize(hex.length() / 2)
	for i in range(out.size()):
		out[i] = hex.substr(i * 2, 2).hex_to_int()
	return out


func _u16(out: PackedByteArray, v: int) -> void:
	out.append(v & 255)
	out.append((v >> 8) & 255)


func _i32(out: PackedByteArray, v: int) -> void:
	out.append(v & 255)
	out.append((v >> 8) & 255)
	out.append((v >> 16) & 255)
	out.append((v >> 24) & 255)
