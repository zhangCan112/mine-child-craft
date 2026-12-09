## mesh_gen_bridge.gd — internal
## 职责：W2-07 Web 专属 JS 批量桥（生成 + 网格化）——噪声高度图 / rng 决策由 Godot 原生产出，桥上只过整数；
##       scan 纯整数可被 JS 同构执行、emit 浮点留 GDScript；三层逐字节差分锁（Node / Web 自检 + 抽检 / 回落）。票 R2-08：emit / build 的 opts 透传 tint_face / tint_colors / fluid（群系着色 / 水面 UV 段；桥协议不变）。
## interface: setup(world) · exec(kind, req)（streamer 执行器接缝；接管成功返回 Streamer.HANDLED）· cancel_column(cx, cz) · enabled / stats / breakdown（白盒）· JS_SRC / encode_gen_input / decode_gen_output / col_sections_canonical（static，对拍共用）
## 依赖: internal/{chunk_mesher,streamer,chunk_column,section}、packs/vanilla/gen/{plains_noise,trees_oak}（票面裁定：决策原生产出）、Mc.blocks（角色 → 方块状态）、JavaScriptBridge（Web 专属）
## 可测性: headless GUT tests/unit/test_mesh_gen_bridge.gd（假桥回环 / 线格式）+ test/mc-engine/bridge-parity.test.js（Node vm 跑 JS_SRC 对 fixture）+ Web tools/pages/bridge_check 实跑
## 禁止事项: 桥上不过浮点；不在 JS 实现噪声 / PCG32 / rng；桌面（OS.has_feature("web") 为假）恒 enabled=false
extends Node

const Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")
const Streamer := preload("res://mc_engine/internal/streamer.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Section := preload("res://mc_engine/internal/section.gd")
const PlainsNoise := preload("res://packs/vanilla/gen/plains_noise.gd")
const TreesOak := preload("res://packs/vanilla/gen/trees_oak.gd")

const JS_SRC := """
// <js-batch>
if (!window.__mcBatch) {
window.__mcBatch = (function () {
'use strict';
var PAD = 18, P2 = 324;
// 平铺面表镜像 = chunk_mesher.gd _FACE_DESC（每面 26 int）
var FT = [
1, 1, 0, 0, PAD, P2, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0,
-1, -1, 0, 0, PAD, P2, 0, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0,
P2, 0, 1, 0, 1, PAD, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0,
-1 * P2, 0, -1, 0, 1, PAD, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1,
PAD, 0, 0, 1, 1, P2, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0,
-1 * PAD, 0, 0, -1, 1, P2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0,
];
function rd64(s) {
var bin = atob(s), n = bin.length, a = new Uint8Array(n);
for (var i = 0; i < n; i++) a[i] = bin.charCodeAt(i);
return a;
}
function binStr(bytes) {
var s = '', CH = 1024;
for (var i = 0; i < bytes.length; i += CH) {
s += String.fromCharCode.apply(null, bytes.slice(i, i + CH));
}
return s;
}
function u8(a, p) { var v = a[p[0]]; p[0] += 1; return v; }
function u16(a, p) { var v = a[p[0]] | (a[p[0] + 1] << 8); p[0] += 2; return v; }
function u32(a, p) { var v = a[p[0]] | (a[p[0] + 1] << 8) | (a[p[0] + 2] << 16) | ((a[p[0] + 3] << 24) >>> 0); p[0] += 4; return v; }
function i16(a, p) { var v = u16(a, p); return v >= 32768 ? v - 65536 : v; }
function ping() { return 42; }
function cellOK(xx, zz) { return xx >= 0 && xx <= 15 && zz >= 0 && zz <= 15; }
// scan：一批 n 个 16³ 区段；入参 base64 = [n:u8] × [np][opaque][solid][border 1536][vox 4096]
// 出参 base64 = [n:u32] × [hdr = sf | df<<16][sf+df 条面记录 u32 LE]
function scan(input) {
var a = rd64(input), p = [0], out = [];
var n = u8(a, p);
out.push(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255);
var pad = new Uint8Array(PAD * PAD * PAD);
var padId = new Uint8Array(PAD * PAD * PAD);
for (var s = 0; s < n; s++) {
var np = u8(a, p);
var opaque = a.subarray(p[0], p[0] + np); p[0] += np;
var solid = a.subarray(p[0], p[0] + np); p[0] += np;
var border = a.subarray(p[0], p[0] + 1536); p[0] += 1536;
var vox = a.subarray(p[0], p[0] + 4096); p[0] += 4096;
pad.fill(1);
padId.fill(0);
var y, z, x, q, f, fb, k;
for (y = 0; y < 16; y++) {
var py = P2 * (y + 1), vy = 256 * y;
for (z = 0; z < 16; z++) {
var row = py + PAD * (z + 1), vz = vy + 16 * z;
for (x = 0; x < 16; x++) {
var id = vox[vz + x];
q = row + x + 1;
padId[q] = id;
pad[q] = opaque[id];
}
}
}
for (var v = 0; v < 16; v++) {
var pyb = P2 * (v + 1), vb = 16 * v;
for (var u = 0; u < 16; u++) {
var ub = vb + u;
pad[17 + PAD * (u + 1) + pyb] = border[ub];
pad[0 + PAD * (u + 1) + pyb] = border[256 + ub];
pad[(u + 1) + PAD * (v + 1) + P2 * 17] = border[512 + ub];
pad[(u + 1) + PAD * (v + 1)] = border[768 + ub];
pad[(u + 1) + PAD * 17 + P2 * (v + 1)] = border[1024 + ub];
pad[(u + 1) + P2 * (v + 1)] = border[1280 + ub];
}
}
// 票 R2-11（镜像 chunk_mesher.gd scan）：12 条棱清 0 —— 两坐标同为越界层的格两张边界面都写不到，
// 留 fill(1) 会被 AO 角采样读成幻影实心（区段顶层边缘格顶面发暗）；棱格实心性无证据 → 不遮挡
for (var te = 0; te < PAD; te++) {
for (var e1 = 0; e1 <= 17; e1 += 17) {
for (var e2 = 0; e2 <= 17; e2 += 17) {
pad[te + PAD * e1 + P2 * e2] = 0;
pad[e1 + PAD * te + P2 * e2] = 0;
pad[e1 + PAD * e2 + P2 * te] = 0;
}
}
}
var sf = 0, df = 0, recs = [];
for (y = 0; y < 16; y++) {
var py2 = P2 * (y + 1), vy2 = 256 * y;
for (z = 0; z < 16; z++) {
var row2 = py2 + PAD * (z + 1), vz2 = vy2 + 16 * z;
for (x = 0; x < 16; x++) {
var id2 = vox[vz2 + x];
if (id2 === 0) continue;
var sol = solid[id2] === 1;
var op = opaque[id2];  // R2-04 三态（镜像 chunk_mesher.gd scan）：2 = 分层实心，本格与邻格同为 2 不剔（叶|叶）
q = row2 + x + 1;
for (f = 0; f < 6; f++) {
fb = f * 26;
var npq = q + FT[fb];
var nb = pad[npq];
if (nb !== 0 && !(op === 2 && nb === 2)) continue;
if (!sol && padId[npq] !== 0) continue;
var us = FT[fb + 4], vs = FT[fb + 5];
var rec = x | (y << 4) | (z << 8) | (f << 12);
if (!sol) rec |= 1 << 23;
for (k = 0; k < 4; k++) {
var cb = fb + 6 + k * 5;
var cu = FT[cb + 3], cv = FT[cb + 4];
var ou = (cu * 2 - 1) * us, ov = (cv * 2 - 1) * vs;
var s3 = Math.min(pad[npq + ou], 1) + Math.min(pad[npq + ov], 1) + Math.min(pad[npq + ou + ov], 1);
rec |= s3 << (15 + k * 2);
}
recs.push(rec);
if (sol) sf++; else df++;
}
}
}
}
out.push(sf & 255, (sf >> 8) & 255, df & 255, (df >> 8) & 255);
for (var r = 0; r < recs.length; r++) {
var rc = recs[r];
out.push(rc & 255, (rc >> 8) & 255, (rc >> 16) & 255, (rc >> 24) & 255);
}
}
return btoa(binStr(out));
}
// gen：一批 n 列；入参 base64 = [n:u8][角色→序数 9 B] × [h 256][bedrock 位图 96][n_blob:u8]
//   × [px][pz][py i16][steps u8][steps×(dx+1 | dy+1<<2 | dz+1<<4)][9 邻域计数 u8 行序]
//   × 树 [lx][lz][th][base][corners u8]
// 出参 base64 = [n_sec:u8] × [sy][pal_len][pal 序数][n_run:u16] × [count:u8][value:u8]（Σcount = 4096）
// canonical 材料：1=bedrock 2=stone 3=dirt 4=grass(land_top 依 h) 5=water 6=coal 7=log 8=leaf
var CANON_ROLE = [0, 1, 2, 3, 4, 5, 6, 7, 8];
var BEDROCK = 1, STONE = 2, DIRT = 3, GRASS = 4, WATER = 5, COAL = 6, LOG = 7, LEAF = 8;
function idx(x, y, z) { return x + 16 * (z + 16 * (y + 64)); }
function gen(input) {
var a = rd64(input), p = [0], out = [];
var n = u8(a, p);
p[0] += 9;  // 角色→序数表（JS 槽序自管，Godot 解码按角色解析）
out.push(n & 255);  // n_cols（批量列数，与 decode_gen_output 口径一致）
for (var c = 0; c < n; c++) {
var h = a.subarray(p[0], p[0] + 256); p[0] += 256;
var bed = a.subarray(p[0], p[0] + 96); p[0] += 96;
var col = new Uint8Array(98304);
var lx, lz, k, i;
for (lx = 0; lx < 16; lx++) {
for (lz = 0; lz < 16; lz++) {
var hh = h[lx + 16 * lz];
var ci = lx * 16 + lz;  // 基岩位图序 = encode 行主序 (lx·16+lz)·3+k（票 W2-07b 裁决：位图行主序）
col[idx(lx, -64, lz)] = BEDROCK;
for (k = 0; k < 3; k++) {
var bi = ci * 3 + k;
if ((bed[bi >> 3] >> (bi & 7)) & 1) col[idx(lx, -63 + k, lz)] = BEDROCK;
}
for (var yy = -60; yy <= hh - 3; yy++) col[idx(lx, yy, lz)] = STONE;
col[idx(lx, hh - 2, lz)] = DIRT;
col[idx(lx, hh - 1, lz)] = DIRT;
col[idx(lx, hh, lz)] = hh >= 63 ? GRASS : DIRT;
if (hh < 63) {
for (var wy = hh + 1; wy <= 63; wy++) col[idx(lx, wy, lz)] = WATER;
}
}
}
var nb = u8(a, p);
for (var b = 0; b < nb; b++) {
var px = u8(a, p), pz = u8(a, p);
var py = i16(a, p);
var steps = u8(a, p);
for (var st = 0; st < steps; st++) {
if (px >= 0 && px <= 15 && pz >= 0 && pz <= 15 && py >= -64 && py <= 319) {
if (col[idx(px, py, pz)] === STONE) col[idx(px, py, pz)] = COAL;
}
var d = u8(a, p);
px += (d & 3) - 1;
py += ((d >> 2) & 3) - 1;
pz += ((d >> 4) & 3) - 1;
}
}
var tc = [];
for (var d2 = 0; d2 < 9; d2++) tc.push(u8(a, p));
var ti = 0;
for (var dc = 0; dc < 9; dc++) {
var dcx = (dc % 3) - 1, dcz = ((dc / 3) | 0) - 1;
for (var t = 0; t < tc[dc]; t++) {
var tlx = u8(a, p), tlz = u8(a, p), th = u8(a, p), base = u8(a, p), corners = u8(a, p);
var tx = tlx + 16 * dcx, tz = tlz + 16 * dcz;
if (tx >= 0 && tx <= 15 && tz >= 0 && tz <= 15) {
for (var ty = base + 1; ty <= base + th; ty++) col[idx(tx, ty, tz)] = LOG;
var CORN = [[-2, -2], [2, -2], [-2, 2], [2, 2]];
for (var li = 0; li < 2; li++) {
var ly = base + th - 2 + li;
for (var x2 = -2; x2 <= 2; x2++) {
for (var z2 = -2; z2 <= 2; z2++) {
if (x2 === 0 && z2 === 0) continue;
if (Math.abs(x2) === 2 && Math.abs(z2) === 2) {
var cii = 0;
for (var cc = 0; cc < 4; cc++) { if (CORN[cc][0] === x2 && CORN[cc][1] === z2) cii = cc; }
if ((corners >> (li * 4 + cii)) & 1) continue;
}
if (cellOK(tx + x2, tz + z2) && col[idx(tx + x2, ly, tz + z2)] === 0) col[idx(tx + x2, ly, tz + z2)] = LEAF;
}
}
}
for (var x3 = -1; x3 <= 1; x3++) {
for (var z3 = -1; z3 <= 1; z3++) {
if (x3 === 0 && z3 === 0) continue;
if (cellOK(tx + x3, tz + z3) && col[idx(tx + x3, base + th, tz + z3)] === 0) col[idx(tx + x3, base + th, tz + z3)] = LEAF;
}
}
var CROSS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
for (var dd = 0; dd < 5; dd++) {
if (cellOK(tx + CROSS[dd][0], tz + CROSS[dd][1]) && col[idx(tx + CROSS[dd][0], base + th + 1, tz + CROSS[dd][1])] === 0) col[idx(tx + CROSS[dd][0], base + th + 1, tz + CROSS[dd][1])] = LEAF;
}
}
}
}
// 区段 RLE 输出（槽序 = canonical 升序，W2-07b 裁决；槽键 = canonical；pal 序数 = 角色序数）
var nSecPos = out.length;
out.push(0);
var nSec = 0;
for (var sy = 0; sy < 24; sy++) {
var off = sy * 4096;
var any = false;
for (i = 0; i < 4096; i++) { if (col[off + i] !== 0) { any = true; break; } }
if (!any) continue;
nSec++;
// W2-07b 裁决：槽序 = canonical 键升序（对齐 GDScript col_sections_canonical；写入序 JS 不可复现）
var slot = [0, -1, -1, -1, -1, -1, -1, -1, -1];
var pal = [0];  // GDScript Section.pal 预占槽 0 = AIR
var seen = {};
var present = [];
for (i = 0; i < 4096; i++) {
var m0 = col[off + i];
if (m0 !== 0 && !seen[m0]) { seen[m0] = 1; present.push(m0); }
}
present.sort(function (a2, b2) { return a2 - b2; });
for (i = 0; i < present.length; i++) { slot[present[i]] = i + 1; pal.push(present[i]); }
var runs = [];
var runSlot = -1, runC = 0;
for (i = 0; i < 4096; i++) {
var m = col[off + i];
var sl = slot[m];
if (sl === runSlot && runC < 255) { runC++; }
else {
if (runC > 0) { runs.push(runC, runSlot); }
runSlot = sl; runC = 1;
}
}
if (runC > 0) { runs.push(runC, runSlot); }
out.push(sy, pal.length);
for (i = 0; i < pal.length; i++) out.push(pal[i]);
var nrun = runs.length / 2;
out.push(nrun & 255, (nrun >> 8) & 255);
for (i = 0; i < runs.length; i += 2) {
var cc2 = runs[i];
while (cc2 > 255) { out.push(255, runs[i + 1]); cc2 -= 255; }
out.push(cc2, runs[i + 1]);
}}
out[nSecPos] = nSec;
}
return btoa(binStr(out));
}
return { ping: ping, scan: scan, gen: gen };
})();
}
// </js-batch>
"""

# 协议角色表（0=AIR；序数 = 角色下标；JS 不写死方块 id，Godot 由 Mc.blocks.state 查得）
const ROLES := ["air", "bedrock", "stone", "dirt", "land_top", "water", "coal", "log", "leaf"]
# canonical 材料键（两边共用）：0=AIR 1=bedrock 2=stone 3=dirt 4=grass 5=water 6=coal 7=log 8=leaf
const CANON_DEFS := ["", "minecraft:bedrock", "minecraft:stone", "minecraft:dirt", "minecraft:grass_block", "minecraft:water", "minecraft:coal_ore", "minecraft:oak_log", "minecraft:oak_leaves"]

const SEC_CELLS := 4096  # t3:allow 区段 16³ 格数（协议结构常量，票 W2-07）
const BORDER_BYTES := 1536  # t3:allow 6 面 × 256 格（协议结构常量，票 W2-07）
const SECTION_N := 24  # t3:allow 每列 24 区段（协议结构常量，票 W2-07）
const N_MAX := 64  # t3:allow 批量上界（协议结构常量，票 W2-07 契约 4）
const C_EMA0 := 800  # t3:allow 每区段 EMA 初值 µs（协议结构常量，票 W2-07 契约 4）
const SAMPLE_EVERY := 256  # t3:allow 每 256 批抽 1 复比（协议结构常量，票 W2-07 契约 6）
const SLOW_STREAK := 3  # t3:allow 连续 3 批超时回落（协议结构常量，票 W2-07 契约 6）

var enabled: bool = false  # 执行器接缝开关（与 stats.enabled 同步）
var stats: Dictionary = {
	"enabled": false, "gen_ok": false, "mesh_ok": false, "parity_ok": false,
	"batches": 0, "sections": 0, "n_mean": 0.0, "n_max": 0,  # t3:allow 统计初值（票 W2-07 契约 7）
	"c_ema_usec": C_EMA0, "last_batch_usec": 0,
	"fallbacks": {"mesh": 0, "gen": 0, "slow": 0},
}
var _world = null
var _js_ready := false
var _checked := false
var _dead := {"gen": false, "mesh": false}
var _slow_streak := {"gen": 0, "mesh": 0}
var _since_check := {"gen": 0, "mesh": 0}
var _gen_q: Array = []
var _mesh_q: Array = []
# 每区段 µs 分解（白盒实测供 W2-06 / 实测记录；不计入 stats 契约）
var breakdown: Dictionary = {"encode_usec": 0, "eval_usec": 0, "decode_usec": 0, "emit_usec": 0, "commit_usec": 0}


func _process(_delta: float) -> void:
	if not _js_ready:
		return
	var fr := _frame_now()
	# 只冲上帧以前的残批：本帧 job 入队的留给批量阈值 / 下帧，避免逐条 eval
	if not _dead["gen"] and not _gen_q.is_empty() and int(_gen_q[0]["frame"]) < fr:
		_flush("gen")
	if not _dead["mesh"] and not _mesh_q.is_empty() and int(_mesh_q[0]["frame"]) < fr:
		_flush("mesh")


func _frame_now() -> int:
	if _world._scheduler != null:
		return int(_world._scheduler.stats.frames)
	return 0


# 安装探测：Web 且 bridge_mode ≠ off 由 McWorld._install_bridge 调；桌面恒 disabled
func setup(world) -> void:
	_world = world
	if not OS.has_feature("web"):
		return
	var probe = JavaScriptBridge.eval("1+1", true)
	if probe == null or int(probe) != 2:
		push_warning("McEngine：JS 桥探针不可用，不安装")
		return
	JavaScriptBridge.eval(JS_SRC, true)
	var ping = JavaScriptBridge.eval("window.__mcBatch.ping()", true)
	if ping == null or int(ping) != 42:  # t3:allow 42 = 桥探针常量（票 W1-02 同款）
		push_warning("McEngine：JS 桥安装失败，不启用")
		return
	_js_ready = true
	enabled = true
	stats.enabled = true


# streamer 执行器接缝（_run_executor 调）：返回 Streamer.HANDLED = 已接管；null = 落回 GDScript
func exec(kind: String, req: Dictionary):
	if kind == "gen" and not _checked:
		return _selfcheck_and_commit(req)
	if _dead[kind]:
		return null
	var c := Vector2i(int(req["cx"]), int(req["cz"]))
	if kind == "gen":
		var col: RefCounted = _Column.new(c.x, c.y)
		col.state = _Column._LOADING
		_world._put_column(c, col)
		_gen_q.append({"c": c, "col": col, "frame": _frame_now()})
	else:
		_mesh_q.append({"c": c, "sy": int(req["sy"]), "req": req, "frame": _frame_now()})
	var q: Array = _gen_q if kind == "gen" else _mesh_q
	if q.size() >= _target_n():
		_flush(kind)
	return Streamer.HANDLED


# unload 时丢弃队列内该列请求（streamer._do_unload 调）
func cancel_column(cx: int, cz: int) -> void:
	var c := Vector2i(cx, cz)
	_gen_q = _gen_q.filter(func(it) -> bool: return it["c"] != c)
	_mesh_q = _mesh_q.filter(func(it) -> bool: return it["c"] != c)


# ---- 批量执行 ----

func _target_n() -> int:
	var rem := 0
	if _world._scheduler != null:
		rem = _world._scheduler.remaining_usec()
	var n := int(float(rem) * 0.9 / float(maxi(int(stats["c_ema_usec"]), 1)))  # t3:allow 0.9 批量预算系数（票契约 4）
	return clampi(n, 1, N_MAX)


func _flush(kind: String) -> void:
	var q: Array = _gen_q if kind == "gen" else _mesh_q
	if q.is_empty():
		return
	var t_all := Time.get_ticks_usec()
	var items: Array = q.duplicate()
	q.clear()
	# 编码
	var t0 := Time.get_ticks_usec()
	var bytes := PackedByteArray()
	var hsets: Array = []
	if kind == "gen":
		var chunks: Array = []
		for it in items:
			chunks.append({"cx": it["c"].x, "cz": it["c"].y})
		bytes = encode_gen_input(_world.seed, chunks, hsets)
	else:
		var list: Array = []
		for it in items:
			list.append(_scan_item(it["req"]))
		bytes = scan_wire(list)
	var t_enc := Time.get_ticks_usec()
	# eval（入参 / 出参均 base64；get_string_from_latin1 在 4.7.2 缺失，偏差见实测记录）
	var out = _call_js("scan" if kind == "mesh" else kind, bytes)  # W2-07b：JS 侧函数名 = scan（mesh 是 GDScript 侧 kind）
	var t_eval := Time.get_ticks_usec()
	var ok := typeof(out) == TYPE_PACKED_BYTE_ARRAY
	var decoded: Array = []
	if ok:
		if kind == "gen":
			decoded = decode_gen_output(out, hsets)
		else:
			decoded = decode_scan_output(out)
		ok = decoded.size() == items.size()
	var t_dec := Time.get_ticks_usec()
	# 抽检（每 256 批 1 区段/列双路复比）
	var sampled := false
	if ok and _since_check[kind] >= SAMPLE_EVERY:
		sampled = true
		ok = _sample_parity(kind, items, decoded)
	# 提交 / 回落
	var t_emit := 0
	var t_commit := 0
	if ok:
		var res := _commit(kind, items, decoded)
		t_emit = res[0]
		t_commit = res[1]
	else:
		_drop_batch(kind, items, "parity" if sampled else "eval", sampled)
	var t_end := Time.get_ticks_usec()
	# 计时与 stats（每区段 µs 分解累加）
	var batch_usec := t_end - t_all
	var n := items.size()
	breakdown["encode_usec"] = int(breakdown["encode_usec"]) + (t_enc - t0)
	breakdown["eval_usec"] = int(breakdown["eval_usec"]) + (t_eval - t_enc)
	breakdown["decode_usec"] = int(breakdown["decode_usec"]) + (t_dec - t_eval)
	breakdown["emit_usec"] = int(breakdown["emit_usec"]) + t_emit
	breakdown["commit_usec"] = int(breakdown["commit_usec"]) + t_commit
	stats["batches"] = int(stats["batches"]) + 1
	stats["sections"] = int(stats["sections"]) + n
	stats["n_mean"] = float(stats["sections"]) / float(stats["batches"])
	stats["n_max"] = maxi(int(stats["n_max"]), n)
	stats["last_batch_usec"] = batch_usec
	var per_sec := float(batch_usec) / float(n)
	stats["c_ema_usec"] = int(float(stats["c_ema_usec"]) * 0.75 + per_sec * 0.25)  # t3:allow 0.25 EMA α（票契约 4）
	# 超时监测：单批 > 2× 预算连续 3 批 → 该路回落（本批结果已有效，仍提交）
	var budget := 12000  # t3:allow loading 档预算兜底 µs（缺省 = frame_scheduler 登记值）
	if _world._scheduler != null:
		budget = _world._scheduler.budget_usec
	if batch_usec > 2 * budget:
		_slow_streak[kind] = int(_slow_streak[kind]) + 1
		if int(_slow_streak[kind]) >= SLOW_STREAK:
			stats["fallbacks"]["slow"] = int(stats["fallbacks"]["slow"]) + 1
			_dead[kind] = true
			push_warning("McEngine：JS 桥单批持续超预算，回落 GDScript（%s）" % kind)
	else:
		_slow_streak[kind] = 0
	_since_check[kind] = 0 if sampled else int(_since_check[kind]) + 1


# 提交一批（解码已通过比对门）；返回 [emit_usec, commit_usec]
func _commit(kind: String, items: Array, decoded: Array) -> Array:
	var t_emit := 0
	var t_commit := 0
	for i in range(items.size()):
		var it: Dictionary = items[i]
		if kind == "mesh":
			var col = _world._column_at(it["c"])
			if col == null:  # commit 前列不存在（unload）→ 丢弃
				continue
			var t0 := Time.get_ticks_usec()
			var req: Dictionary = it["req"]
			var res = Mesher.emit(decoded[i], req["vox"], req["tint"], req["cell"], req["sky"], req["block"],
				req["sky_border"], req["block_border"], req["cross"], _mesh_opts(req))  # 票 R2-08：群系着色 / 水面动画参数透传
			t_emit += Time.get_ticks_usec() - t0
			var t1 := Time.get_ticks_usec()
			_world._streamer._mesh_commit(it["c"], it["sy"], res)
			t_commit += Time.get_ticks_usec() - t1
		else:
			var col2 = _world._column_at(it["c"])
			if col2 == null or col2 != it["col"]:
				continue
			var t2 := Time.get_ticks_usec()
			_fill_column(col2, decoded[i])
			_world._recompute_heightmap(col2)
			col2.state = _Column._GENERATED
			_world._streamer._gen_commit(it["c"], col2)
			t_commit += Time.get_ticks_usec() - t2
	return [t_emit, t_commit]


# 本批整体回落：队列内 request 原样改走桌面路径（GDScript 重算 + commit）；
# permanent = true 时该路永久回落（比对不符），false 仅本批（eval 异常）
func _drop_batch(kind: String, items: Array, why: String, permanent: bool) -> void:
	stats["fallbacks"][kind] = int(stats["fallbacks"][kind]) + 1
	stats["parity_ok"] = false
	if permanent:
		_dead[kind] = true
	push_warning("McEngine：JS 桥回落 GDScript（%s / %s）" % [kind, why])
	for it in items:
		if kind == "gen":
			var c: Vector2i = it["c"]
			var col = _world._gen_chunk(c.x, c.y)
			_world._streamer._gen_commit(c, col)
		else:
			var req: Dictionary = it["req"]
			var res = Mesher.build(req["vox"], req["opaque"], req["solid"], req["tint"],
				req["cell"], req["sky"], req["block"], req["border"],
				req["sky_border"], req["block_border"], req["cross"], _mesh_opts(req))  # 票 R2-08：群系着色 / 水面动画参数透传
			_world._streamer._mesh_commit(it["c"], it["sy"], res)


# 票 R2-08：群系着色 / 水面动画参数透传 —— mesh 请求里的 tint_face / tint_colors / fluid（streamer 写入；桥协议不含）原样转给 Mesher
func _mesh_opts(req: Dictionary) -> Dictionary:
	var mopts: Dictionary = {"atlas_grid": req.get("atlas_grid", Mesher.ATLAS_GRID)}
	for k: Variant in [&"tint_face", &"fluid", &"fluid_border"]:
		if req.has(k):
			mopts[k] = req[k]
	return mopts


# 每 256 批抽首项复比；不符 = 丢弃该批 + 该路永久回落
func _sample_parity(kind: String, items: Array, decoded: Array) -> bool:
	var it: Dictionary = items[0]
	if kind == "mesh":
		var req: Dictionary = it["req"]
		var ref: PackedInt32Array = Mesher.scan(req["vox"], req["opaque"], req["solid"], req["border"])
		if ref != decoded[0]:
			return false
	else:
		var col = _world._column_at(it["c"])
		if col == null:
			return true
		var ref_secs: Array = col_sections_canonical(col)
		var got_secs: Array = decoded[0]
		if ref_secs.size() != got_secs.size():
			return false
		for i in range(ref_secs.size()):
			if sections_sha([got_secs[i]]) != sections_sha([ref_secs[i]]):
				return false
	return true


# 自检（首个 gen job 处触发 = start_world 时）：② 9 列 gen 双路（GDScript 结果留用）；
# ① 合成 16 区段 scan 双路；gen_ok / mesh_ok 独立开关
func _selfcheck_and_commit(req: Dictionary) -> Variant:
	_checked = true
	if not _js_ready:
		return Streamer.HANDLED
	# ② gen：9 列（含本 job 列）
	var c := Vector2i(int(req["cx"]), int(req["cz"]))
	var chunks: Array = []
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			chunks.append({"cx": c.x + dx, "cz": c.y + dz})
	var cols: Array = []
	for ch in chunks:
		cols.append(_world._gen_chunk(ch["cx"], ch["cz"]))
	var hsets: Array = []
	var bytes := encode_gen_input(_world.seed, chunks, hsets)
	var out = _call_js("gen", bytes)
	var gen_ok := typeof(out) == TYPE_PACKED_BYTE_ARRAY
	if gen_ok:
		var decoded := decode_gen_output(out, hsets)
		gen_ok = decoded.size() == chunks.size()
		if gen_ok:
			for i in range(cols.size()):
				if sections_sha(decoded[i]) != sections_sha(col_sections_canonical(cols[i])):
					gen_ok = false
					break
	# ① mesh：合成 16 区段 scan 双路（gen / mesh 独立开关）
	var mesh_ok := true
	var items := synth_sections(16, 7)
	var wire := scan_wire(items)
	var out2 = _call_js("scan", wire)
	mesh_ok = typeof(out2) == TYPE_PACKED_BYTE_ARRAY
	if mesh_ok:
		var recs: Array = decode_scan_output(out2)
		mesh_ok = recs.size() == items.size()
		if mesh_ok:
			for i in range(items.size()):
				var ref := Mesher.scan(items[i]["vox"], items[i]["opaque"], items[i]["solid"],
					_border_unflat(items[i]["border"]))
				if ref != recs[i]:
					mesh_ok = false
					break
	stats["gen_ok"] = gen_ok
	stats["mesh_ok"] = mesh_ok
	stats["parity_ok"] = gen_ok and mesh_ok
	if not gen_ok:
		stats["fallbacks"]["gen"] = int(stats["fallbacks"]["gen"]) + 1
		_dead["gen"] = true
		push_warning("McEngine：JS 桥比对不符，回落 GDScript（gen / 自检）")
	if not mesh_ok:
		stats["fallbacks"]["mesh"] = int(stats["fallbacks"]["mesh"]) + 1
		_dead["mesh"] = true
		push_warning("McEngine：JS 桥比对不符，回落 GDScript（mesh / 自检）")
	# 结果留用：GDScript 列照常 commit（次序 = 行序）
	for i in range(cols.size()):
		var ch: Dictionary = chunks[i]
		_world._streamer._gen_commit(Vector2i(ch["cx"], ch["cz"]), cols[i])
	return Streamer.HANDLED


# ---- 协议：scan ----

# 单区段 scan 输入项（req = streamer._mesh_request 产出的纯整数输入）
func _scan_item(req: Dictionary) -> Dictionary:
	return {
		"np": req["opaque"].size(),
		"opaque": req["opaque"],
		"solid": req["solid"],
		"border": border_flat(req["border"]),
		"vox": req["vox"],
	}


# scan 入参 wire（static；fixture / GUT / 桥共用）
static func scan_wire(items: Array) -> PackedByteArray:
	var out := PackedByteArray()
	out.append(items.size())
	for it in items:
		out.append(it["np"])
		out.append_array(it["opaque"])
		out.append_array(it["solid"])
		out.append_array(it["border"])
		out.append_array(it["vox"])
	return out


# border：6 张 256 B → f·256 + u + 16·v 扁平 1536 B
static func border_flat(border: Array) -> PackedByteArray:
	var out := PackedByteArray()
	out.resize(BORDER_BYTES)
	for f in range(6):
		for i in range(256):  # t3:allow 256 = 每面边界格数（协议结构常量）
			out[f * 256 + i] = border[f][i]
	return out


static func _border_unflat(flat: PackedByteArray) -> Array:
	var out: Array = []
	for f in range(6):
		var b := PackedByteArray()
		b.resize(256)  # t3:allow 256 = 每面边界格数（协议结构常量）
		for i in range(256):  # t3:allow 256 = 每面边界格数（协议结构常量）
			b[i] = flat[f * 256 + i]
		out.append(b)
	return out


# scan 出参解码：[n:u32] × [hdr][sf+df 条 u32 记录] → 每区段 PackedInt32Array
static func decode_scan_output(raw: PackedByteArray) -> Array:
	var cur := [0]
	var n := _rd_u32(raw, cur)
	var out: Array = []
	for i in range(n):
		var hdr := _rd_u32(raw, cur)
		var cnt := (hdr & 65535) + (hdr >> 16)  # t3:allow 65535 = u32 记录数半字段掩码（协议结构常量）
		var recs := PackedInt32Array()
		recs.resize(cnt)
		for j in range(cnt):
			recs[j] = _rd_u32(raw, cur)
		out.append(recs)
	return out


# GDScript scan 记录 → 出参 wire（假桥回环 / fixture 用）
static func scan_records_wire(recs: PackedInt32Array, sf: int, df: int) -> PackedByteArray:
	var out := PackedByteArray()
	_u32(out, 1)
	_u32(out, sf | (df << 16))
	for r in recs:
		_u32(out, r)
	return out


# ---- 协议：gen ----

# gen 入参 wire；hsets_out 回填每列 {h: 256 B}（解码 land_top 用）
static func encode_gen_input(seed: int, chunks: Array, hsets_out: Array) -> PackedByteArray:
	var out := PackedByteArray()
	out.append(chunks.size())
	for r in range(9):  # t3:allow 9 = 协议角色表长度（票 W2-07 契约 3）
		out.append(r)  # 角色 → 序数（序数 = 角色下标）
	for ch in chunks:
		var cx: int = ch["cx"]
		var cz: int = ch["cz"]
		var ox := cx << 4
		var oz := cz << 4
		var h := PackedByteArray()
		h.resize(256)  # t3:allow 256 = 高度图格数（协议结构常量，票 W2-07 契约 3）
		for lx in range(16):
			for lz in range(16):
				h[lx + 16 * lz] = PlainsNoise.height_at(seed, ox + lx, oz + lz)
		out.append_array(h)
		hsets_out.append({"h": h})
		# 基岩位图（terrain rng 原生消费序 lx→lz→k，768 次 randf）
		var rng := RandomNumberGenerator.new()
		rng.seed = hash([seed, cx, cz, "res://packs/vanilla/gen/terrain_plains.gd"])
		var grad: Array = [0.75, 0.5, 0.25]  # t3:allow 基岩渐变概率（票 W2-07 契约，与 terrain_plains 同源）
		var bits := PackedByteArray()
		bits.resize(96)  # t3:allow 96 = 基岩位图字节数（协议结构常量，票 W2-07 契约 3）
		for lx2 in range(16):
			for lz2 in range(16):
				for k in range(3):
					if rng.randf() < grad[k]:
						var bi := (lx2 * 16 + lz2) * 3 + k
						bits[bi >> 3] |= 1 << (bi & 7)
		out.append_array(bits)
		# 煤矿游走（ore rng 原生消费，JS 只重放 steps）
		var orngr := RandomNumberGenerator.new()
		orngr.seed = hash([seed, cx, cz, "res://packs/vanilla/gen/ore_coal.gd"])
		var blob_n := orngr.randi_range(0, 2)
		out.append(blob_n)
		for b in range(blob_n):
			var px := orngr.randi_range(0, 15)
			var pz := orngr.randi_range(0, 15)
			var hb: int = PlainsNoise.height_at(seed, ox + px, oz + pz)
			var py := orngr.randi_range(-32, hb - 4)  # t3:allow 32 = 煤矿 py 下界（ore_coal 同源结构常量，票 W2-07 契约）
			var steps := orngr.randi_range(4, 8)
			out.append(px)
			out.append(pz)
			_i16(out, py)
			out.append(steps)
			for s in range(steps):
				var dx := orngr.randi_range(-1, 1)
				var dy := orngr.randi_range(-1, 1)
				var dz := orngr.randi_range(-1, 1)
				out.append((dx + 1) | ((dy + 1) << 2) | ((dz + 1) << 4))
		# 树（9 邻域行序计数；tree_positions_for 同 rng 派生，原生产出）
		var per: Array = []
		for dcx in range(-1, 2):
			for dcz in range(-1, 2):
				per.append(TreesOak.tree_positions_for(seed, cx + dcx, cz + dcz))
		for ts2 in per:
			out.append(ts2.size())
		for ts3 in per:
			for t in ts3:
				out.append(int(t["lx"]))
				out.append(int(t["lz"]))
				out.append(int(t["th"]))
				out.append(int(t["base"]))
				var cb := 0
				for i in range(8):
					if t["corners"][i]:
						cb |= 1 << i
				out.append(cb)
	return out


# gen 出参解码：[n_sec:u8] × [sy][pal_len][pal 序数][n_run:u16] × [count][value]
# 返回每列 [{sy, pal: PackedInt32Array(canonical), ids: PackedByteArray(4096)}]
static func decode_gen_output(raw: PackedByteArray, hsets: Array) -> Array:
	var cur := [0]
	var n := _rd_u8(raw, cur)
	var out: Array = []
	for c in range(n):
		var h: PackedByteArray = hsets[c]["h"]
		var n_sec := _rd_u8(raw, cur)
		var secs: Array = []
		for s in range(n_sec):
			var sy := _rd_u8(raw, cur)
			var pal_len := _rd_u8(raw, cur)
			var roles := PackedInt32Array()
			roles.resize(pal_len)
			for i in range(pal_len):
				roles[i] = _rd_u8(raw, cur)
			var n_run := _rd_u16(raw, cur)
			# 第一遍：解析槽 canonical（land_top 依首用格 h）；pal 槽序 = wire 槽序
			var slot_canon := PackedInt32Array()
			slot_canon.resize(pal_len)
			slot_canon.fill(-1)
			var pairs := PackedInt32Array()
			var ci := 0
			for r in range(n_run):
				var cnt := _rd_u8(raw, cur)
				var v := _rd_u8(raw, cur)
				if slot_canon[v] < 0:
					slot_canon[v] = _canon_of_role(roles[v], h, ci)
				pairs.append(cnt)
				pairs.append(v)
				ci += cnt
			# 第二遍：pal = 槽序 canonical 去重；ids = 去重后索引
			var pal := PackedInt32Array()
			var slot_map := PackedInt32Array()
			slot_map.resize(pal_len)
			for i in range(pal_len):
				if slot_canon[i] < 0:
					slot_canon[i] = 0  # 未引用槽 = AIR（GDScript Section.pal 槽 0 预占）
				var pos := -1
				for pi in range(pal.size()):
					if pal[pi] == slot_canon[i]:
						pos = pi
						break
				if pos < 0:
					pal.append(slot_canon[i])
					pos = pal.size() - 1
				slot_map[i] = pos
			var ids := PackedByteArray()
			ids.resize(SEC_CELLS)
			ci = 0
			for r in range(n_run):
				for j in range(pairs[r * 2]):
					ids[ci] = slot_map[pairs[r * 2 + 1]]
					ci += 1
			secs.append({"sy": sy, "pal": pal, "ids": ids})
		out.append(secs)
	return out


# 角色 → canonical（land_top 依该列首用格的 h 解析 grass / dirt，与 JS 首用槽一致）
static func _canon_of_role(role: int, h: PackedByteArray, cell_i: int) -> int:
	if role == 4:
		var lx := cell_i & 15
		var lz := (cell_i >> 4) & 15
		if int(h[lx + 16 * lz]) >= PlainsNoise.SEA_LEVEL:
			return 4
		return 3
	return role


# GDScript 列 → canonical 区段（pal 序 = canonical 键升序，W2-07b 裁决；对拍 / fixture 共用）
static func col_sections_canonical(col) -> Array:
	var out: Array = []
	for sy in range(SECTION_N):
		var sec = col.section_at(sy)
		if sec == null:
			continue
		var pal := PackedInt32Array()
		var uniq := {}
		var remap := PackedByteArray()
		remap.resize(sec.pal.size())
		for i in range(sec.pal.size()):
			var st: McBlockState = sec.pal[i]
			var k := 0
			if st.def_id != &"":
				k = _canon_of_def(String(st.def_id))
			uniq[k] = true
			remap[i] = k
		# W2-07b 裁决：canonical 键升序定槽（JS 按格序填体素，无法复现 Section 写入序）
		var keys: Array = uniq.keys()
		keys.sort()
		for i in range(keys.size()):
			pal.append(keys[i])
		var slot_of := {}
		for i in range(pal.size()):
			slot_of[pal[i]] = i
		var ids := PackedByteArray()
		ids.resize(SEC_CELLS)
		for i in range(SEC_CELLS):
			ids[i] = slot_of[remap[sec.ids[i]]]
		out.append({"sy": sy, "pal": pal, "ids": ids})
	return out


static func _canon_of_def(def_id: String) -> int:
	for i in range(CANON_DEFS.size()):
		if CANON_DEFS[i] == def_id:
			return i
	return 0


# 区段列表 SHA-256（pal canonical 字节 + ids，逐区段拼接）
static func sections_sha(secs: Array) -> String:
	var ctx := HashingContext.new()
	ctx.start(HashingContext.HASH_SHA256)
	for s in secs:
		for v in s["pal"]:
			ctx.update(PackedByteArray([v]))
		ctx.update(s["ids"])
	return ctx.finish().hex_encode()


# GDScript 列 → gen 出参 wire（GUT ④ 假桥回环；槽序 = index_of 首用序，序数 = canonical）
static func encode_gen_output(col) -> PackedByteArray:
	var secs: Array = col_sections_canonical(col)
	var out := PackedByteArray()
	out.append(1)  # n_cols（解码器口径 = 每批列数）
	out.append(secs.size())
	for s in secs:
		# s["pal"] = canonical 列表（槽 0 = AIR，canonical 1..8 = 角色序数）；s["ids"] = 槽序
		var runs := PackedInt32Array()
		var n_run := 0
		var cur_v := -1
		var cur_c := 0
		for i in range(SEC_CELLS):
			var v: int = s["ids"][i]
			if v == cur_v and cur_c < 255:
				cur_c += 1
			else:
				if cur_c > 0:
					runs.append(cur_c)
					runs.append(cur_v)
					n_run += 1
				cur_v = v
				cur_c = 1
		if cur_c > 0:
			runs.append(cur_c)
			runs.append(cur_v)
			n_run += 1
		out.append(s["sy"])
		out.append(s["pal"].size())
		for pv in s["pal"]:
			out.append(pv)
		_u16(out, n_run)
		for i in range(0, runs.size(), 2):
			out.append(runs[i])
			out.append(runs[i + 1])
	return out


# 解码列填入 GDScript Section（pal 状态由 Mc.blocks.state 查得；槽序 = 首用序，0 = AIR）
func _fill_column(col, secs: Array) -> void:
	for s in secs:
		var sec = col.ensure_section(int(s["sy"]))
		for v in s["pal"]:
			var st: McBlockState = _Section._AIR if int(v) == 0 else Mc.blocks.state(StringName(CANON_DEFS[int(v)]))
			sec.index_of(st)  # 首用序追加（应与槽序一致）
		var ids: PackedByteArray = s["ids"]
		for i in range(SEC_CELLS):
			sec.ids[i] = ids[i]


# 合成 scan 自检区段（种子 PRG：50% 实心 / 棋盘 + 随机 border）；票 R2-04：槽 3（np = 4 时存在）= 分层实心 2、
# border 三态 —— 自检 / 假桥回环同时覆盖叶|叶不剔与 AO 钳位分支
static func synth_sections(n: int, seed: int) -> Array:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed
	var items: Array = []
	for s in range(n):
		var np := 2 + s % 3
		var opaque := PackedByteArray()
		var solid := PackedByteArray()
		opaque.resize(np)
		solid.resize(np)
		for i in range(1, np):
			var cube := i % 3 != 2
			opaque[i] = 2 if i == 3 else (1 if cube else 0)
			solid[i] = 1 if cube else 0
		var vox := PackedByteArray()
		vox.resize(SEC_CELLS)
		if s % 4 == 0:
			for i in range(SEC_CELLS):
				var x := i & 15
				var z := (i >> 4) & 15
				var y := i >> 8
				vox[i] = 1 if (x + z + y) % 2 == 0 else 0
		else:
			for i in range(SEC_CELLS):
				vox[i] = 1 if rng.randf() < 0.5 else 0
		var border := PackedByteArray()
		border.resize(BORDER_BYTES)
		for i in range(BORDER_BYTES):
			var r := rng.randi_range(0, 2)
			border[i] = r  # R2-04 三态 border（0 透明 / 1 实心 / 2 分层，各 1/3）
		items.append({"np": np, "opaque": opaque, "solid": solid, "border": border, "vox": vox})
	return items


# build() 输出序列化 + SHA-256（golden / 回环比对）
static func mesh_ser(res: Dictionary) -> PackedByteArray:
	var out := PackedByteArray()
	for arr in [res["solid"], res["decor"]]:
		for k in [Mesh.ARRAY_VERTEX, Mesh.ARRAY_NORMAL, Mesh.ARRAY_COLOR, Mesh.ARRAY_TEX_UV, Mesh.ARRAY_INDEX]:
			out.append_array(arr[k].to_byte_array())
	return out


static func mesh_sha(res: Dictionary) -> String:
	var ctx := HashingContext.new()
	ctx.start(HashingContext.HASH_SHA256)
	ctx.update(mesh_ser(res))
	return ctx.finish().hex_encode()


# ---- eval 通道（入参 / 出参均 base64）----

func _call_js(fn: String, bytes: PackedByteArray):
	var payload := Marshalls.raw_to_base64(bytes)
	var src := "window.__mcBatch.%s('%s')" % [fn, payload]
	var out = JavaScriptBridge.eval(src, true)
	if typeof(out) != TYPE_STRING:
		return null
	return Marshalls.base64_to_raw(String(out))


static func _u8(out: PackedByteArray, v: int) -> void:
	out.append(v & 255)


static func _u16(out: PackedByteArray, v: int) -> void:
	out.append(v & 255)
	out.append((v >> 8) & 255)


static func _u32(out: PackedByteArray, v: int) -> void:
	out.append(v & 255)
	out.append((v >> 8) & 255)
	out.append((v >> 16) & 255)
	out.append((v >> 24) & 255)


static func _i16(out: PackedByteArray, v: int) -> void:
	_u16(out, v & 65535)  # t3:allow 65535 = i16 掩码（协议结构常量）


static func _rd_u8(a: PackedByteArray, cur: Array) -> int:
	var v: int = a[cur[0]]
	cur[0] += 1
	return v


static func _rd_u16(a: PackedByteArray, cur: Array) -> int:
	var v := a[cur[0]] | (a[cur[0] + 1] << 8)
	cur[0] += 2
	return v


static func _rd_u32(a: PackedByteArray, cur: Array) -> int:
	var v := a[cur[0]] | (a[cur[0] + 1] << 8) | (a[cur[0] + 2] << 16) | (a[cur[0] + 3] << 24)
	cur[0] += 4
	return v
