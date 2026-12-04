## test_mesh_gen_bridge.gd — test
## 职责：W2-07 验收 GUT：① 桌面桥 disabled；② build() 与 fixture golden SHA 相同；
##       ③ 假桥回环（scan → wire → 解码 → emit）逐字节；④ gen 线格式 encode → decode 逐区段相等。
## interface: test_*（GUT 用例）+ _load_fixture 辅助
## 依赖: Mc 门面、internal/mesh_gen_bridge / chunk_mesher、tests/unit/fixtures/{plain_blocks,bridge_fixture.bin}
## 可测性: headless GUT（godot-headless.test.js 包装），判定只认退出码 + junit
## 禁止事项: 不起真实世界（Web 桥行为归 tools/pages/bridge_check 实跑）；不改 fixture 判据
extends GutTest

const _Bridge := preload("res://mc_engine/internal/mesh_gen_bridge.gd")
const _Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")
const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")

const FIXTURE := "res://tests/unit/fixtures/bridge_fixture.bin"

var _fx: Dictionary = {}


func before_each() -> void:
	_Fixture.register()
	# 票 W4-05 契约 ⑤：夹具依赖 plain_blocks 不能 load vanilla 包 → 会话内注册（可回滚）
	Mc.world._begin_pack(&"gen_fixture")
	for sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(sc.new())
	Mc.world._end_pack()
	Mc.world._set_seed(1)
	_fx = _load_fixture()


func after_each() -> void:
	_Fixture.rollback()
	if Mc.world._bridge != null:
		Mc.world._bridge.free()
		Mc.world._bridge = null
	Mc.world._columns.clear()
	Mc.world._rollback(&"gen_fixture")  # 票 W4-05：生成器归属会话，回滚摘除
	Mc.world._gen_warned.clear()
	Mc.world._generating_on = false
	Mc.world._set_seed(0)
	ProjectSettings.set_setting("mc/world/bridge_mode", "off")


func test_desktop_bridge_disabled() -> void:
	assert_null(Mc.world._bridge, "桌面缺省 _bridge 应为 null")
	ProjectSettings.set_setting("mc/world/bridge_mode", "on")
	Mc.world._install_bridge()
	assert_not_null(Mc.world._bridge, "强制 on 应装节点（enabled 恒 false）")
	var b = Mc.world._bridge
	assert_false(b.enabled, "桌面 enabled 恒 false")
	assert_false(b.stats.enabled, "stats.enabled 恒 false")
	assert_eq(int(b.stats.fallbacks.mesh), 0, "fallbacks.mesh 恒 0")
	assert_eq(int(b.stats.fallbacks.gen), 0, "fallbacks.gen 恒 0")
	assert_eq(int(b.stats.fallbacks.slow), 0, "fallbacks.slow 恒 0")


func test_build_matches_golden_sha() -> void:
	for i in range(_fx.sections.size()):
		var s: Dictionary = _fx.sections[i]
		var res := _Mesher.build(s.vox, s.opaque, s.solid, s.tint, s.cell, s.sky, s.block, s.border,
			s.sky_border, s.block_border)
		var sha := _Bridge.mesh_sha(res)
		assert_eq(sha, s.golden_sha, "区段 %d build() SHA 应等于 golden" % i)


func test_fake_bridge_loop_matches_build() -> void:
	for i in range(_fx.sections.size()):
		var s: Dictionary = _fx.sections[i]
		var recs := _Mesher.scan(s.vox, s.opaque, s.solid, s.border)
		var wire := _Bridge.scan_records_wire(recs, _count_sol(recs), recs.size() - _count_sol(recs))
		var decoded: Array = _Bridge.decode_scan_output(wire)
		assert_eq(decoded.size(), 1, "解码应得 1 区段")
		var via_loop = _Mesher.emit(decoded[0], s.vox, s.tint, s.cell, s.sky, s.block,
			s.sky_border, s.block_border)
		var direct := _Mesher.build(s.vox, s.opaque, s.solid, s.tint, s.cell, s.sky, s.block, s.border,
			s.sky_border, s.block_border)
		assert_eq(_Bridge.mesh_ser(via_loop), _Bridge.mesh_ser(direct), "区段 %d 回环输出应逐字节相同" % i)


func test_gen_wire_roundtrip() -> void:
	for i in range(_fx.chunks.size()):
		var ch: Dictionary = _fx.chunks[i]
		var col = Mc.world._gen_chunk(ch.cx, ch.cz)
		var ref_secs: Array = _Bridge.col_sections_canonical(col)
		var wire := _Bridge.encode_gen_output(col)
		var decoded: Array = _Bridge.decode_gen_output(wire, [{"h": ch.h}])
		assert_eq(decoded.size(), 1, "解码应得 1 列")
		var got: Array = decoded[0]
		assert_eq(got.size(), ref_secs.size(), "区段数应相等（列 %d）" % i)
		for k in range(mini(got.size(), ref_secs.size())):
			if i == 0:
				print("CMP sy=", ref_secs[k]["sy"], " ref pal=", ref_secs[k]["pal"], " got pal=", got[k]["pal"],
					" ref_idsum=", _idsum(ref_secs[k]["ids"]), " got_idsum=", _idsum(got[k]["ids"]))
			assert_eq(_Bridge.sections_sha([got[k]]), _Bridge.sections_sha([ref_secs[k]]),
				"区段 pal/ids 应相等（列 %d sy %d）" % [i, ref_secs[k]["sy"]])
		Mc.world._columns.erase(Vector2i(ch.cx, ch.cz))


# ---- fixture 装载 ----

func _load_fixture() -> Dictionary:
	var fh := FileAccess.open(FIXTURE, FileAccess.READ)
	assert_not_null(fh, "fixture 打开失败")
	var raw: PackedByteArray = fh.get_buffer(fh.get_length() + 1)
	fh.close()
	var magic := raw.slice(0, 7).get_string_from_ascii()
	assert_eq(magic, "MCBFX01", "fixture magic")
	var p := [7]
	var out := {"sections": [], "chunks": []}
	var n := _u8(raw, p)
	for i in range(n):
		var np := _u8(raw, p)
		var opaque: PackedByteArray = raw.slice(p[0], p[0] + np); p[0] += np
		var solid: PackedByteArray = raw.slice(p[0], p[0] + np); p[0] += np
		var border_flat: PackedByteArray = raw.slice(p[0], p[0] + 1536); p[0] += 1536
		var border: Array = []
		for f in range(6):
			border.append(border_flat.slice(f * 256, f * 256 + 256))
		var vox: PackedByteArray = raw.slice(p[0], p[0] + 4096); p[0] += 4096
		var sky: PackedByteArray = raw.slice(p[0], p[0] + 4096); p[0] += 4096
		var block: PackedByteArray = raw.slice(p[0], p[0] + 4096); p[0] += 4096
		var tint := PackedByteArray()
		tint.resize(np)
		for k in range(np):
			tint[k] = _u8(raw, p)
		var cell: Array = []
		for k in range(np):
			var cs := PackedInt32Array()
			cs.resize(6)
			for f in range(6):
				var v := _u8(raw, p)
				cs[f] = -1 if v == 255 else v
			cell.append(cs)
		# W5-01：emit 邻格采样光照边界（sky / block 各 6×256 扁平）
		var sflat: PackedByteArray = raw.slice(p[0], p[0] + 1536); p[0] += 1536
		var bflat: PackedByteArray = raw.slice(p[0], p[0] + 1536); p[0] += 1536
		var sky_border: Array = []
		var block_border: Array = []
		for f in range(6):
			sky_border.append(sflat.slice(f * 256, f * 256 + 256))
			block_border.append(bflat.slice(f * 256, f * 256 + 256))
		var wn := _u32(raw, p)  # scan_records_wire 头部 n = 1
		assert_eq(wn, 1, "wire n")
		var hdr := _u32(raw, p)
		var cnt := (hdr & 65535) + (hdr >> 16)
		p[0] += cnt * 4  # scan 记录（假桥回环自产，不必读回）
		var sha_bytes: PackedByteArray = raw.slice(p[0], p[0] + 32); p[0] += 32
		out.sections.append({
			"np": np, "opaque": opaque, "solid": solid, "border": border, "border_flat": border_flat, "vox": vox,
			"sky": sky, "block": block, "tint": tint, "cell": cell,
			"sky_border": sky_border, "block_border": block_border,
			"golden_sha": sha_bytes.hex_encode(),
		})
	var gen_len := _u32(raw, p)
	p[0] += gen_len  # gen 线格式（本用例不跑 JS，走 encode_gen_output 自产）
	var nc := _u8(raw, p)
	for i in range(nc):
		var cx := _i32(raw, p)
		var cz := _i32(raw, p)
		var h: PackedByteArray = raw.slice(p[0], p[0] + 256); p[0] += 256
		var ns := _u8(raw, p)
		for k in range(ns):
			p[0] += 1  # sy
			var pal_len := _u8(raw, p)
			p[0] += pal_len  # pal canonical
			p[0] += 4096  # ids
			p[0] += 32  # sha
		out.chunks.append({"cx": cx, "cz": cz, "h": h})
	return out


func _u8(a: PackedByteArray, cur: Array) -> int:
	var v: int = a[cur[0]]
	cur[0] += 1
	return v


func _u32(a: PackedByteArray, cur: Array) -> int:
	var v: int = a[cur[0]] | (a[cur[0] + 1] << 8) | (a[cur[0] + 2] << 16) | (a[cur[0] + 3] << 24)
	cur[0] += 4
	return v


func _i32(a: PackedByteArray, cur: Array) -> int:
	return _u32(a, cur)


func _idsum(ids: PackedByteArray) -> int:
	var n := 0
	for v in ids:
		n += v
	return n


func _count_sol(recs: PackedInt32Array) -> int:
	var n := 0
	for r in recs:
		if r & (1 << 23) == 0:
			n += 1
	return n
