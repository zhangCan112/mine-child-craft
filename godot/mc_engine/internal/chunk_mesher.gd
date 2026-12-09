## chunk_mesher.gd — internal
## 职责：16³ 区段网格器 scan/emit 两段拆分（票 W2-07）：scan() 纯整数面记录、emit() 浮点格式化单处；build() = emit(scan(...))，输出与拆分前逐顶点相等（W0-06 参考网格器 cross·n < 0）；
##       票 R2-02：UV 取向（侧面 v 翻转 / +X·−Z u 翻转 = 观察者视角贴图正立不镜像）+ 图集格数 opts.atlas_grid（512 图集 = 32）+ face_cells()：def 面槽 → 图集格查表（无映射回退占位 hash 格）；票 R2-04：pal_opaque / border 三态（2 = 分层实心：本格与邻格同为 2 时不剔面 —— Java 精致树叶叶|叶六面全画），AO 钳位 mini(·,1)，JS 桥 scan 同口径（parity 锁）。票 R2-08：群系着色落顶点色 —— opts.tint_face（每 def 六面着色类 0 无 / 1 grass / 2 foliage / 3 water）；COLOR.a 改为**着色类 / 8**（0 = 不着色；色值住 shader uniform tint_colors[类号]——Godot 顶点色按 8 位落 mesh，24 位 RGB 编码实测被量化破坏，故走回退预案），零新通道；opts.fluid → 流体侧面格内 V 取 [1/9, 1]、顶底面全格；两项缺省 → 与旧口径逐字节相同；颜色 / 帧数不住引擎（T3）。票 R2-09：opts.fluid_border（区块边界邻格同种流体 1 bit 表，streamer 给）→ emit 丢弃水|水 的边界侧面记录，scan 不变。票 R2-11：scan 的 18³ 填充数组 12 条棱清 0（两张边界面写不到、原留 fill(1) 被 AO 角采样读成幻影实心 → 区段顶层边缘格顶面沿区块边界发暗）；JS 桥 scan 镜像同口径（parity 锁）；只改 AO、不改面数。
## interface: static scan(vox, pal_opaque, pal_solid, border) -> PackedInt32Array · static emit(recs, vox, pal_tint, pal_cell, sky, block, sky_border, block_border, pal_cross = [], opts = {}) -> {"solid": Array, "decor": Array, "faces": int} · static build(vox, pal_opaque, pal_solid, pal_tint, pal_cell, sky, block, border, sky_border, block_border, pal_cross = [], opts = {}) -> {"solid": Array, "decor": Array, "faces": int} · static face_cells(def_id, cross, atlas_map, grid) -> PackedInt32Array(6)
## 依赖：无（仅 Godot 原生 Packed*Array / Color / Vector3 / Mesh 常量）。
## 可测性：纯函数、无场景依赖；tests/unit/test_chunk_mesher_contract.gd + tools/bridge_fixture.gd + tools/bench_meshing.gd。
extends RefCounted

const SZ := 16
const PAD := 18
const P2 := PAD * PAD  # padded y 步长
# 面序 +X −X +Y −Y +Z −Z；border[f] 的 u/v 轴向：±X u=z v=y / ±Y u=x v=z / ±Z u=x v=y
const ATLAS_PX := 256  # t3:allow 图集结构常量（16×16 格 ×16px，§5.5 登记；512 图集经 opts.atlas_grid=32）
const ATLAS_GRID := 16  # t3:allow 占位 / 缺省图集每行格数（结构常量）
const CELL_PX := 16
const INV_ATLAS := 1.0 / ATLAS_PX
# 票 R2-02 UV 取向（GUT test_uv_orientation 逐顶点实测校正）：Godot UV (0,0) = 图左上；面表 cv=0 在面底 → 侧面 v 须翻转才正立
# （面顶取格顶行）；+Y 面 v = z、贴图顶 = 北（z=0）已正确不翻；u 轴：+X / −Z 面与观察者左右相反 → 翻转（−X / +Z 已正确）。
# 判据：观察者站在面外侧，贴图左 = 其左手侧、贴图顶 = 世界上方（顶面 = 北）。
const UV_FLIP_V := [true, true, false, false, true, true]
const UV_FLIP_U := [true, false, false, false, false, true]
# 面序 → 面槽名（face_cells 查表；cross 方块取 "cross" 槽，缺则 "side"）
const FACE_SLOT := [&"side", &"side", &"top", &"bottom", &"side", &"side"]
# 图集映射 JSON 形制（tools/bake-block-atlas.mjs 产出）：{id: {槽: [u0, v0, u1, v1]}}，归一化格矩形；
# _meta.size = 图集边长像素（缺省 ATLAS_PX），格号 = (u0·size/16) + (v0·size/16)·grid
const AO_STEP := 0.2  # t3:allow AO 结构系数（与参考网格器 1 - 0.2*s 一致，s = 2×三邻固体数）
const CROSS_INSET := 0.146  # t3:allow 0.146 = cross 几何设计常量（1 − 2×0.146 ≈ 原版十字宽 0.8125，票 W10-01 D8）
# 票 R2-08 顶点色着色类编码（结构常量）：COLOR.a = 着色类 / 8（Godot 顶点色按 8 位落 mesh，实测 24 位 RGB 编码会被量化破坏 → 回退预案：
# a 只存类号，色值住 shader uniform tint_colors[8]）；类号 0..7 → a ∈ {0, 1/8..7/8}，8 位量化后 floor(a·8+0.5) 仍精确还原
const TINT_KIND_SCALE := 8.0  # t3:allow 着色类编码基数（结构常量）
# 票 R2-08 流体侧面格内 V 下界：水面几何不降高（顶面仍在 y+1），侧面贴图取格内 V ∈ [1/9, 1] 近似水位段（原版 14/16，记偏差）
const FLUID_SIDE_V_LO := 1.0 / 9.0  # t3:allow 流体贴图 V 段结构常量
# 平铺面表（static 惰性构建）：每面 26 int =
#   nstep(padded 邻格步长) nx ny nz us vs + 4×(cx cy cz cu cv)
#   us/vs = padded 空间 u/v 轴步长；cu/cv = 角点在 u/v 轴上的 0/1（UV 与 AO 符号共用）
const _FACE_DESC := [
	1, 1, 0, 0, PAD, P2, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0,
	-1, -1, 0, 0, PAD, P2, 0, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0,
	P2, 0, 1, 0, 1, PAD, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0,
	-P2, 0, -1, 0, 1, PAD, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1,
	PAD, 0, 0, 1, 1, P2, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0,
	-PAD, 0, 0, -1, 1, P2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0,
]
static var _ft := PackedInt32Array()
static var _div15 := PackedFloat32Array()


static func _init_tables() -> void:
	if _ft.size() > 0:
		return
	_ft = PackedInt32Array()
	for i in range(_FACE_DESC.size()):
		_ft.append(_FACE_DESC[i])
	_div15 = PackedFloat32Array()
	_div15.resize(SZ)
	for i in range(SZ):
		_div15[i] = float(i) / 15


# 票 R2-02：def 面槽 → 图集格查表。atlas_map 空 / id 无映射 / 槽缺 → 占位格（hash(def_id) % grid²，与
# 拆分前 cell 派生同口径；零包 / TrialPack 走占位图集）。cross = 取 "cross" 槽（缺则 "side"），六面同格。
static func face_cells(def_id: StringName, cross: bool, atlas_map: Dictionary, grid: int = ATLAS_GRID) -> PackedInt32Array:
	var g := maxi(grid, 1)
	var placeholder := absi(hash(String(def_id))) % (g * g)
	var entry_v: Variant = atlas_map.get(def_id, atlas_map.get(String(def_id), null))
	if not (entry_v is Dictionary):
		return PackedInt32Array([placeholder, placeholder, placeholder, placeholder, placeholder, placeholder])
	var entry: Dictionary = entry_v
	var size := float(ATLAS_PX)
	var meta_v: Variant = atlas_map.get("_meta", null)
	if meta_v is Dictionary and (meta_v as Dictionary).has("size"):
		size = float(meta_v["size"])
	var slot_cell := func(slot: StringName) -> int:
		var rect_v: Variant = entry.get(slot, null)
		if not (rect_v is Array) or (rect_v as Array).size() < 4:
			return -1
		var rect: Array = rect_v
		var cx := int(round(float(rect[0]) * size / float(CELL_PX)))
		var cy := int(round(float(rect[1]) * size / float(CELL_PX)))
		return cx + cy * g
	if cross:
		var xc: int = slot_cell.call(&"cross")
		if xc < 0:
			xc = slot_cell.call(&"side")
		if xc < 0:
			xc = placeholder
		return PackedInt32Array([xc, xc, xc, xc, xc, xc])
	var cells := PackedInt32Array()
	for f in range(6):
		var c: int = slot_cell.call(FACE_SLOT[f])
		cells.append(c if c >= 0 else placeholder)
	return cells


# scan 段（W2-07）：纯整数 —— 18³ 填充 + 邻 opaque=1 剔除 + decor 判定（pal_solid=0 且邻 id=0）
# + 每面 4 角 AO 三邻计数；遍历序 y→z→x→f 与记录序即 emit() 写序。
# 面记录 u32 LE = x | y<<4 | z<<8 | f<<12 | ao0<<15 | ao1<<17 | ao2<<19 | ao3<<21 | decor<<23
#（ao = 该角 pad[npq+ou]+pad[npq+ov]+pad[npq+ou+ov] ∈ 0..3；decor = 非 solid 且邻为空气）。
# 票 R2-04 三态（pal_opaque / border 同口径，0/1 旧夹具输出逐字节不变）：0 透明 · 1 实心 · 2 分层实心
#（遮挡他者 + 计 AO 同 1；但本格亦为 2 时邻格 2 不剔 —— Java 精致树叶叶|叶六面全画，快速图形才互剔）。
# AO 三邻按 mini(·,1) 钳位：分层格仍算 1，且防 2 进入 2 bit 字段溢出。
static func scan(vox: PackedByteArray, pal_opaque: PackedByteArray, pal_solid: PackedByteArray, border: Array) -> PackedInt32Array:
	_init_tables()
	# 18³ 填充：opaque（剔除 + AO）与 id（decor 只对空气发面；边界 id = 0 空气）
	var pad := PackedByteArray()
	var pad_id := PackedByteArray()
	pad.resize(PAD * PAD * PAD)
	pad_id.resize(PAD * PAD * PAD)
	pad.fill(1)  # 越界一律实心 = 与参考实现出界口径一致；边界**面**随后由 border 覆盖，边界**棱**随后清 0（票 R2-11）
	pad_id.fill(0)
	for y in range(SZ):
		var py := P2 * (y + 1)
		var vy := SZ * SZ * y
		for z in range(SZ):
			var row := py + PAD * (z + 1)
			var vz := vy + SZ * z
			for x in range(SZ):
				var id := vox[vz + x]
				var p := row + x + 1
				pad_id[p] = id
				pad[p] = pal_opaque[id]
	# 边界 = border[f][u + 16*v]（三态同 pal_opaque）
	for v in range(SZ):
		var pyb := P2 * (v + 1)
		var vb := SZ * v
		for u in range(SZ):
			var ub := vb + u
			pad[(PAD - 1) + PAD * (u + 1) + pyb] = border[0][ub]  # +X: u=z v=y
			pad[0 + PAD * (u + 1) + pyb] = border[1][ub]  # -X
			pad[(u + 1) + PAD * (v + 1) + P2 * (PAD - 1)] = border[2][ub]  # +Y: u=x v=z
			pad[(u + 1) + PAD * (v + 1)] = border[3][ub]  # -Y
			pad[(u + 1) + PAD * (PAD - 1) + P2 * (v + 1)] = border[4][ub]  # +Z: u=x v=y
			pad[(u + 1) + P2 * (v + 1)] = border[5][ub]  # -Z
	# 票 R2-11：12 条棱（两坐标同为越界层）两张边界面都写不到，若留 fill(1) 会被 AO 的侧邻 / 角采样读成幻影实心
	#（区段顶层边缘格的顶面 → 顶点色 b 通道 0.2 → 湖面沿区块边界的近黑直线）。棱一律记 0：「无证据不遮挡」——
	# 棱格对应邻列对角 / 斜上方的格，本区段拿不到它的实心性；边界面已写的格不受影响（它们只有一个坐标在越界层）。
	for t in range(PAD):
		for ei in [0, PAD - 1]:
			for ej in [0, PAD - 1]:
				pad[t + PAD * ei + P2 * ej] = 0
				pad[ei + PAD * t + P2 * ej] = 0
				pad[ei + PAD * ej + P2 * t] = 0
	var recs := PackedInt32Array()
	for y in range(SZ):
		var py := P2 * (y + 1)
		var vy := SZ * SZ * y
		for z in range(SZ):
			var row := py + PAD * (z + 1)
			var vz := vy + SZ * z
			for x in range(SZ):
				var id := vox[vz + x]
				if id == 0:
					continue
				var op := pal_opaque[id]
				var sol := pal_solid[id] == 1
				var p := row + x + 1
				for f in range(6):
					var fb := f * 26
					var npq := p + _ft[fb]
					var nb := pad[npq]
					if nb != 0 and not (op == 2 and nb == 2):
						continue
					if not sol and pad_id[npq] != 0:
						continue
					var us := _ft[fb + 4]
					var vs := _ft[fb + 5]
					var rec := x | y << 4 | z << 8 | f << 12
					if not sol:
						rec |= 1 << 23
					for k in range(4):
						var cb := fb + 6 + k * 5
						var cu: int = _ft[cb + 3]
						var cv: int = _ft[cb + 4]
						var ou := (cu * 2 - 1) * us
						var ov := (cv * 2 - 1) * vs
						var s := mini(pad[npq + ou], 1)
						s += mini(pad[npq + ov], 1)
						s += mini(pad[npq + ou + ov], 1)
						rec |= s << (15 + k * 2)
					recs.append(rec)
	return recs


# emit 段（W2-07）：浮点格式化单处 —— 预分配 + 下标写 + UV / 光 / AO / tint；
# bl / sky / id 自取自 vox / sky / block（W5-01：光照改邻格采样 —— 面朝向邻格的 (sky, block)；
# 邻格在区段内取数组偏移，越界取 sky_border / block_border[f·256 + u + 16·v]，u/v 轴向同 scan border）；
# AO / 位置 / 面向自取自面记录；记录序 = scan() 遍历序。
# opts（票 R2-02）：atlas_grid = 图集每行格数（缺省 16 = 256px 占位图集；512 图集传 32）。
# opts（票 R2-08）：tint_face = 每 def 的 PackedInt32Array(6) 着色类（0 无 / 1 grass / 2 foliage / 3 water，面序同 pal_cell）；
#   fluid = PackedByteArray（1 = 流体）；fluid_border = 6 张 PackedByteArray(256)（票 R2-09：区块边界邻格同种流体 1 bit，丢弃水|水边界侧面）。任一缺省 → 对应项走旧口径。色值不在顶点里：shader uniform tint_colors[类号]（包给）。
static func emit(recs: PackedInt32Array, vox: PackedByteArray, pal_tint: PackedByteArray, pal_cell: Array, sky: PackedByteArray, block: PackedByteArray, sky_border: Array, block_border: Array, pal_cross: PackedByteArray = PackedByteArray(), opts: Dictionary = {}) -> Dictionary:
	_init_tables()
	var grid: int = int(opts.get("atlas_grid", ATLAS_GRID))
	var inv_atlas := 1.0 / float(grid * CELL_PX)
	# 票 R2-08：群系着色 / 流体 UV 段（包经材质缝给；缺省 = 不着色 / 全格，与旧口径逐字节相同）
	var tint_face: Array = opts.get("tint_face", [])
	var has_tint: bool = tint_face.size() > 0
	var fluid: PackedByteArray = opts.get("fluid", PackedByteArray())
	var has_fluid: bool = fluid.size() > 0
	# 票 R2-09：区块边界「邻格同种流体」1 bit 表（6 张 256，布局同 border；仅竖直面 0/1/4/5 有效）→ 丢弃
	# 流体|同种流体的边界侧面记录（scan 的边界 pad_id 恒 0，否则贴边水格一律朝邻区发竖直面 → 湖面区块边界近黑直线）
	var fluid_border: Array = opts.get("fluid_border", [])
	var has_fb: bool = fluid_border.size() == 6
	var n := recs.size()
	var sf := 0
	var df := 0
	# 票 W10-01 D8：render_kind = cross 的格不按 scan 面记录出（scan 只知实心性，桥只走 cube 路径，
	# cross 由 GDScript 侧补）——每格 4 quad（两条对角 × 正反面）= 16 顶点 / 24 索引入 decor surface
	var cross_cells := {}
	var has_cross := pal_cross.size() > 0
	for rec in recs:
		if has_cross:
			var ccx := rec & 15
			var ccy := (rec >> 4) & 15
			var ccz := (rec >> 8) & 15
			var ci := ccx + SZ * (ccz + SZ * ccy)
			if pal_cross[vox[ci]] == 1:
				cross_cells[ci] = true
				continue
		if has_fb and rec & (1 << 23) and _same_fluid_edge(rec, fluid_border):
			continue  # 票 R2-09：水|水 边界侧面不计
		if rec & (1 << 23):
			df += 1
		else:
			sf += 1
	var ncross := cross_cells.size()
	# 预分配 + 下标写
	var sv := PackedVector3Array()
	sv.resize(sf * 4)
	var sn := PackedVector3Array()
	sn.resize(sf * 4)
	var scol := PackedColorArray()
	scol.resize(sf * 4)
	var suv := PackedVector2Array()
	suv.resize(sf * 4)
	var sidx := PackedInt32Array()
	sidx.resize(sf * 6)
	var dv := PackedVector3Array()
	dv.resize(df * 4 + ncross * 16)
	var dn := PackedVector3Array()
	dn.resize(df * 4 + ncross * 16)
	var dcol := PackedColorArray()
	dcol.resize(df * 4 + ncross * 16)
	var duv := PackedVector2Array()
	duv.resize(df * 4 + ncross * 16)
	var didx := PackedInt32Array()
	didx.resize(df * 6 + ncross * 4 * 6)
	var w := 0
	var icur := 0
	var dw := 0
	var dicur := 0
	for rec in recs:
		var x := rec & 15
		var y := (rec >> 4) & 15
		var z := (rec >> 8) & 15
		var f := (rec >> 12) & 7
		var decor := rec & (1 << 23)
		var i := x + SZ * (z + SZ * y)
		var id := vox[i]
		if cross_cells.has(i):
			continue  # D8：cross 格面记录跳过，几何由下方 cross 段写
		if has_fb and decor and _same_fluid_edge(rec, fluid_border):
			continue  # 票 R2-09：流体|同种流体 的区块边界侧面丢弃（水|空气 / 水|固体照旧）
		var cell: int = pal_cell[id][f]
		if cell < 0:  # 缺省图集格 → 0（与拆分前 cells 派生一致）
			cell = 0
		var cu_px := (cell % grid) * CELL_PX
		var cv_px := (cell / grid) * CELL_PX
		var flip_u: bool = UV_FLIP_U[f]
		var flip_v: bool = UV_FLIP_V[f]
		# 票 R2-08：着色表在场 → 该面着色类 > 0 时顶点 a = rgb888 编码的群系色，类 0 → a = 0（不着色，不再读 pal_tint）；
		# 表缺省（has_tint 假）→ a = pal_tint 旧口径
		var tint := float(pal_tint[id])
		if has_tint and id < tint_face.size():
			var tf: Variant = tint_face[id]
			if tf is PackedInt32Array and (tf as PackedInt32Array).size() == 6:
				tint = 0.0
				var kind: int = tf[f]
				if kind > 0 and kind < 8:
					tint = float(kind) / TINT_KIND_SCALE
		var v_lo := 0.0  # t3:allow 0.0 = 全格缺省（结构缺省）
		if has_fluid and id < fluid.size() and fluid[id] == 1 and f != 2 and f != 3:
			v_lo = FLUID_SIDE_V_LO  # 流体侧面：格内 V ∈ [1/9, 1]
		var fb := f * 26
		var us := _ft[fb + 4]
		var vs := _ft[fb + 5]
		var nrm := Vector3(_ft[fb + 1], _ft[fb + 2], _ft[fb + 3])
		# W5-01 邻格采样：面光 = 面朝向邻格的 (block, sky)；区段内取偏移，越界取光照 border
		#（越界分支按面法线分量选 u/v 轴向；u/v 取邻格坐标）
		var nnx: int = _ft[fb + 1]
		var nny: int = _ft[fb + 2]
		var nx := x + nnx
		var ny := y + nny
		var nz := z + _ft[fb + 3]
		var bl: float
		var skl: float
		if nx >= 0 and nx < SZ and ny >= 0 and ny < SZ and nz >= 0 and nz < SZ:
			var ni := nx + SZ * (nz + SZ * ny)
			bl = _div15[block[ni]]
			skl = _div15[sky[ni]]
		else:
			# ±X：u = z, v = y；±Y：u = x, v = z；±Z：u = x, v = y（与 scan 的 border 布局同）
			var u: int
			var v: int
			if nnx != 0:
				u = nz
				v = ny
			elif nny != 0:
				u = nx
				v = nz
			else:
				u = nx
				v = ny
			var bi := u + 16 * v
			bl = _div15[block_border[f][bi]]
			skl = _div15[sky_border[f][bi]]
		if decor == 0:
			var base := w
			for k in range(4):
				var cb := fb + 6 + k * 5
				var cu := _ft[cb + 3]
				var cv := _ft[cb + 4]
				var s := (rec >> (15 + k * 2)) & 3
				sv[w] = Vector3(x + _ft[cb], y + _ft[cb + 1], z + _ft[cb + 2])
				sn[w] = nrm
				scol[w] = Color(bl, skl, 1.0 - AO_STEP * float(s * 2), tint)
				suv[w] = _face_uv(cu_px, cv_px, cu, cv, flip_u, flip_v, inv_atlas, v_lo)
				w += 1
			sidx[icur] = base
			sidx[icur + 1] = base + 3
			sidx[icur + 2] = base + 2
			sidx[icur + 3] = base
			sidx[icur + 4] = base + 2
			sidx[icur + 5] = base + 1
			icur += 6
		else:
			var base := dw
			for k in range(4):
				var cb := fb + 6 + k * 5
				var cu := _ft[cb + 3]
				var cv := _ft[cb + 4]
				var s := (rec >> (15 + k * 2)) & 3
				dv[dw] = Vector3(x + _ft[cb], y + _ft[cb + 1], z + _ft[cb + 2])
				dn[dw] = nrm
				dcol[dw] = Color(bl, skl, 1.0 - AO_STEP * float(s * 2), tint)
				duv[dw] = _face_uv(cu_px, cv_px, cu, cv, flip_u, flip_v, inv_atlas, v_lo)
				dw += 1
			didx[dicur] = base
			didx[dicur + 1] = base + 3
			didx[dicur + 2] = base + 2
			didx[dicur + 3] = base
			didx[dicur + 4] = base + 2
			didx[dicur + 5] = base + 1
			dicur += 6
	# D8 cross：单元内两条对角面 (0.146..0.854) × 正反面；UV 全贴图、顶点色 = 所在格 (block, sky) 光、
	# NORMAL 取面法线、无 AO（b 通道恒 1）、不参与面剔除（不写邻格遮挡）
	var dvt := df * 4
	var dit := df * 6
	var lo := CROSS_INSET
	var hi := 1.0 - CROSS_INSET
	var uvs := [Vector2(0, 1), Vector2(1, 1), Vector2(1, 0), Vector2(0, 0)]
	for ci_v: int in cross_cells:
		var cx := ci_v % SZ
		var cyy := (ci_v / SZ) % SZ
		var czz := ci_v / (SZ * SZ)
		var pid := vox[ci_v]
		var xcell: int = pal_cell[pid][0]
		if xcell < 0:  # 缺省图集格 → 0（同面记录口径）
			xcell = 0
		var cu_px := (xcell % grid) * CELL_PX
		var cv_px := (xcell / grid) * CELL_PX
		# 票 R2-08：cross 六面同着色类（烘焙表保证），取面 0；类 0 → a = 0
		var xtint := float(pal_tint[pid])
		if has_tint and pid < tint_face.size():
			var xtf: Variant = tint_face[pid]
			if xtf is PackedInt32Array and (xtf as PackedInt32Array).size() == 6:
				xtint = 0.0
				var xkind: int = xtf[0]
				if xkind > 0 and xkind < 8:
					xtint = float(xkind) / TINT_KIND_SCALE
		var xbl := _div15[block[ci_v]]
		var xskl := _div15[sky[ci_v]]
		var diags := [
			[Vector3(cx + lo, cyy, czz + lo), Vector3(cx + hi, cyy, czz + hi), Vector3(1, 0, -1).normalized()],
			[Vector3(cx + hi, cyy, czz + lo), Vector3(cx + lo, cyy, czz + hi), Vector3(1, 0, 1).normalized()],
		]
		for dg: Array in diags:
			var a: Vector3 = dg[0]
			var b: Vector3 = dg[1]
			var nm: Vector3 = dg[2]
			var base := dvt
			dv[base] = a
			dv[base + 1] = b
			dv[base + 2] = b + Vector3(0, 1, 0)
			dv[base + 3] = a + Vector3(0, 1, 0)
			dv[base + 4] = a
			dv[base + 5] = b
			dv[base + 6] = b + Vector3(0, 1, 0)
			dv[base + 7] = a + Vector3(0, 1, 0)
			for k in range(8):
				dn[base + k] = nm if k < 4 else -nm
				dcol[base + k] = Color(xbl, xskl, 1.0, xtint)
				var uv: Vector2 = uvs[k % 4]
				duv[base + k] = Vector2(
					(cu_px + 0.5 + uv.x * (CELL_PX - 1)) * inv_atlas,
					(cv_px + 0.5 + uv.y * (CELL_PX - 1)) * inv_atlas)
			# 正面绕序 cross·n < 0（Godot 正面 = 顺时针），背面反绕
			var front_idx := [0, 2, 3, 0, 1, 2]
			var back_idx := [4, 7, 6, 4, 6, 5]
			for k in range(6):
				didx[dit + k] = base + front_idx[k]
				didx[dit + 6 + k] = base + back_idx[k]
			dit += 6 * 2
			dvt += 8
	var solid := Array()
	solid.resize(Mesh.ARRAY_MAX)
	solid[Mesh.ARRAY_VERTEX] = sv
	solid[Mesh.ARRAY_NORMAL] = sn
	solid[Mesh.ARRAY_COLOR] = scol
	solid[Mesh.ARRAY_TEX_UV] = suv
	solid[Mesh.ARRAY_INDEX] = sidx
	var decor_arr := Array()
	decor_arr.resize(Mesh.ARRAY_MAX)
	decor_arr[Mesh.ARRAY_VERTEX] = dv
	decor_arr[Mesh.ARRAY_NORMAL] = dn
	decor_arr[Mesh.ARRAY_COLOR] = dcol
	decor_arr[Mesh.ARRAY_TEX_UV] = duv
	decor_arr[Mesh.ARRAY_INDEX] = didx
	return {"solid": solid, "decor": decor_arr, "faces": sf + df + ncross * 4}


# 票 R2-09：面记录是否为「贴区段边界、朝邻区段、且邻格为同种流体」的竖直侧面（fluid_border[f][u + 16·v]，u/v 轴向同 border：
# ±X u=z v=y / ±Z u=x v=y）。只对竖直面 0/1/4/5 与区段边缘格成立；邻列缺失时表项为 0 → 不丢（保留旧行为）。
static func _same_fluid_edge(rec: int, fb: Array) -> bool:
	var x := rec & 15
	var y := (rec >> 4) & 15
	var z := (rec >> 8) & 15
	var f := (rec >> 12) & 7
	var t: PackedByteArray
	match f:
		0:
			if x != 15:
				return false
			t = fb[0]
			return t[z + 16 * y] == 1
		1:
			if x != 0:
				return false
			t = fb[1]
			return t[z + 16 * y] == 1
		4:
			if z != 15:
				return false
			t = fb[4]
			return t[x + 16 * y] == 1
		5:
			if z != 0:
				return false
			t = fb[5]
			return t[x + 16 * y] == 1
	return false


# 面顶点 UV（票 R2-02）：格起点 + ½ 像素内缩；cu/cv = 角点 u/v 轴 0/1，按面翻转后落在正立 / 不镜像的格内
# v_lo（票 R2-08）：格内 V 下界，fv 映射到 [v_lo, 1]（0 = 全格；流体侧面 = 1/9 水位段）
static func _face_uv(cu_px: int, cv_px: int, cu: int, cv: int, flip_u: bool, flip_v: bool, inv_atlas: float, v_lo: float = 0.0) -> Vector2:  # t3:allow 0.0 = 全格缺省（结构缺省）
	var fu := (1 - cu) if flip_u else cu
	var fv: float = float((1 - cv) if flip_v else cv)  # 须显式 float：int 推断会把水位段 1/9 截成 0
	if v_lo > 0.0:  # t3:allow 0.0 = 全格缺省判定（结构缺省）
		fv = v_lo + fv * (1.0 - v_lo)
	return Vector2((cu_px + 0.5 + fu * (CELL_PX - 1)) * inv_atlas, (cv_px + 0.5 + fv * (CELL_PX - 1)) * inv_atlas)


# 主入口：vox[i] = 调色板索引（i = x + 16*(z + 16*y)）；border = 6 张 PackedByteArray(256)；
# sky_border / block_border 同布局（W5-01 邻格采样的越界光照）；
# pal_opaque / border 三态（票 R2-04）：0 透明 · 1 实心 · 2 分层实心（叶|叶不剔；缺省全 0/1 = 旧口径）；
# pal_cross = 调色板 render_kind 标记（1 = cross，票 W10-01 D8；空 = 全 cube，输出与旧口径逐字节相同）；
# opts = {atlas_grid}（票 R2-02，缺省 16）+ {tint_face, fluid}（票 R2-08，缺省 = 不着色 / 全格，见 emit）。
# W2-07 拆分后 = emit(scan(...))；输出与拆分前逐顶点相等（golden 由 tools/bridge_fixture.gd 落档）。
static func build(vox: PackedByteArray, pal_opaque: PackedByteArray, pal_solid: PackedByteArray, pal_tint: PackedByteArray, pal_cell: Array, sky: PackedByteArray, block: PackedByteArray, border: Array, sky_border: Array, block_border: Array, pal_cross: PackedByteArray = PackedByteArray(), opts: Dictionary = {}) -> Dictionary:
	return emit(scan(vox, pal_opaque, pal_solid, border), vox, pal_tint, pal_cell, sky, block, sky_border, block_border, pal_cross, opts)
