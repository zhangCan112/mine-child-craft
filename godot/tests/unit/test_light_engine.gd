## test_light_engine.gd — test
## 职责：票 W5-01 验收 2 —— light_engine 天光几何值：空气列 15 / 草顶 0 / 树叶 14·13 / 水 14·13·12 /
##       石封 0 / sky_recolumn 挖叶回 15 变化集合 / relight 合并 / 未注册 id 不透明 / 横向天光 sky_spread 檐下 ≥ 12（票 R2-02）
## interface: test_air_column / test_grass_top / test_leaves / test_water / test_stone_cap / test_recolumn / test_relight / test_unregistered / test_sky_spread_overhang
## 依赖: internal/light_engine（白盒）、internal/chunk_column、Mc 门面、自注册 opacity 夹具（plain_blocks 不含 opacity 值）
## 可测性: headless GUT（godot-headless.test.js 包装），判定 = 退出码 + junit
## 禁止事项: 不起真实世界（列直建 _put_column）；push_error 预期报错 get_errors 标记已处理
extends GutTest

const LightEngine := preload("res://mc_engine/internal/light_engine.gd")
const Column := preload("res://mc_engine/internal/chunk_column.gd")
const FrameScheduler := preload("res://mc_engine/internal/frame_scheduler.gd")  # 票 R2-13：可续 sky_apply 经真调度器分片

const PACK: StringName = &"w5_light_test"
const _IDS := {
	&"minecraft:stone": 15,
	&"minecraft:grass_block": 15,
	&"minecraft:sand": 15,
	&"minecraft:water": 1,
	&"minecraft:oak_leaves": 1,
}


func before_each() -> void:
	if Mc.blocks.has(&"minecraft:stone"):
		return
	Mc.packs._loading_id = PACK
	Mc.packs._begin_pack(PACK)
	for id: StringName in _IDS.keys():
		var d := McBlockDef.new()
		d.id = id
		d.light_opacity = _IDS[id]
		Mc.blocks.register(d)
	Mc.packs._end_pack(PACK, true)
	Mc.packs._loading_id = &""


func after_each() -> void:
	Mc.world._columns.clear()
	if Mc.blocks.has(&"minecraft:stone"):
		Mc.blocks._rollback(PACK)
	for err in get_errors():
		err.handled = true


func _col() -> Column:
	var col := Column.new(0, 0)
	col.state = Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	return col


func _put_col(col: Column, x: int, wy: int, z: int, b: Variant) -> void:
	var s: McBlockState = b if b is McBlockState else McBlockState.new()
	if b is StringName:
		s = McBlockState.new()
		s.def_id = b
	col.set_block(Vector3i(x, wy, z), s)


func _sky(col: Column, x: int, wy: int, z: int) -> int:
	var sec = col.section_at((wy + 64) >> 4)
	assert_not_null(sec, "区段应存在（wy=%d）" % wy)
	var i: int = x + 16 * (z + 16 * ((wy + 64) & 15))
	return sec.sky[i]


# ① 纯空气列（区段存在但全 AIR）→ 全 15
func test_air_column() -> void:
	var col := _col()
	col.ensure_section(5)
	LightEngine.sky_apply(col)
	var sum := 0
	var sec = col.section_at(5)
	for v in sec.sky:
		sum += v
	assert_eq(sum, 15 * 4096, "纯空气区段全 15")


# ② 顶层草方块：本体 0、上方 15（y=0 石头保活下方区段）
func test_grass_top() -> void:
	var col := _col()
	_put_col(col, 8, 16, 8, &"minecraft:grass_block")
	_put_col(col, 8, 0, 8, &"minecraft:stone")
	LightEngine.sky_apply(col)
	assert_eq(_sky(col, 8, 17, 8), 15, "草上方 15")
	assert_eq(_sky(col, 8, 16, 8), 0, "草本体 0")
	assert_eq(_sky(col, 8, 15, 8), 0, "草下方 0")


# ③ 两层树叶：14 / 13、其下空气 13（opacity 1 逐格 −1）
func test_leaves() -> void:
	var col := _col()
	_put_col(col, 4, 18, 4, &"minecraft:oak_leaves")
	_put_col(col, 4, 17, 4, &"minecraft:oak_leaves")
	LightEngine.sky_apply(col)
	assert_eq(_sky(col, 4, 19, 4), 15, "叶上 15")
	assert_eq(_sky(col, 4, 18, 4), 14, "顶叶 14")
	assert_eq(_sky(col, 4, 17, 4), 13, "次叶 13")
	assert_eq(_sky(col, 4, 16, 4), 13, "叶下空气 13")


# ④ 三层水 14 / 13 / 12、水下沙 0（op ≥ 15 截断）
func test_water() -> void:
	var col := _col()
	_put_col(col, 2, 18, 2, &"minecraft:water")
	_put_col(col, 2, 17, 2, &"minecraft:water")
	_put_col(col, 2, 16, 2, &"minecraft:water")
	_put_col(col, 2, 15, 2, &"minecraft:sand")
	LightEngine.sky_apply(col)
	assert_eq(_sky(col, 2, 18, 2), 14, "水面 14")
	assert_eq(_sky(col, 2, 17, 2), 13, "水中 13")
	assert_eq(_sky(col, 2, 16, 2), 12, "水底 12")
	assert_eq(_sky(col, 2, 15, 2), 0, "水下沙 0")
	assert_eq(_sky(col, 2, 14, 2), 0, "沙下 0")


# ⑤ 石头封顶下方全 0
func test_stone_cap() -> void:
	var col := _col()
	_put_col(col, 6, 20, 6, &"minecraft:stone")
	LightEngine.sky_apply(col)
	assert_eq(_sky(col, 6, 21, 6), 15, "石上 15")
	for wy in range(19, 15, -1):
		assert_eq(_sky(col, 6, wy, 6), 0, "石下全 0（wy=%d）" % wy)


# ⑥ sky_recolumn：挖掉树叶 → 下方回 15、变化集合 = {该区段}
func test_recolumn() -> void:
	var col := _col()
	_put_col(col, 4, 18, 4, &"minecraft:oak_leaves")
	_put_col(col, 4, 17, 4, &"minecraft:oak_leaves")
	_put_col(col, 10, 16, 10, &"minecraft:stone")  # 区段保活格（别的列，不影响 lx=4 重算）
	LightEngine.sky_apply(col)
	_put_col(col, 4, 18, 4, Column.Section._AIR)
	_put_col(col, 4, 17, 4, Column.Section._AIR)
	var changed: Dictionary = LightEngine.sky_recolumn(Mc.world, col, 4, 4)
	assert_eq(changed.keys(), [5], "变化集合 = {该区段}")
	assert_eq(_sky(col, 4, 16, 4), 15, "挖叶后下方回 15")


# ⑦ relight 合并：两列各自 sky_recolumn + 本区块 block_apply 全 0
func test_relight() -> void:
	var col := _col()
	_put_col(col, 4, 18, 4, &"minecraft:oak_leaves")
	_put_col(col, 4, 17, 4, &"minecraft:oak_leaves")
	_put_col(col, 6, 52, 6, &"minecraft:stone")
	_put_col(col, 6, 48, 6, &"minecraft:stone")  # sy7 保活格
	_put_col(col, 10, 16, 10, &"minecraft:stone")  # sy5 保活格（别的列）
	LightEngine.sky_apply(col)
	_put_col(col, 4, 18, 4, Column.Section._AIR)
	_put_col(col, 4, 17, 4, Column.Section._AIR)
	_put_col(col, 6, 52, 6, Column.Section._AIR)
	var changed: Dictionary = LightEngine.relight(Mc.world, Vector2i.ZERO,
		[Vector2i(4, 4), Vector2i(6, 6)])
	assert_true(changed.has(5), "叶列区段入变化集合")
	assert_true(changed.has(7), "石列区段入变化集合")
	assert_eq(_sky(col, 4, 16, 4), 15, "relight 后回 15")
	var sec7 = col.section_at(7)
	var bsum := 0
	for v in sec7.block_light:
		bsum += v
	assert_eq(bsum, 0, "block_apply 占位全 0")


# ⑧ 未注册 id 视作不透明（get_def 回占位 def，opacity 缺省 15；预期 push_error 标记已处理）
func test_unregistered() -> void:
	var col := _col()
	_put_col(col, 8, 16, 8, &"w5_light_test:nope")
	_put_col(col, 8, 0, 8, &"minecraft:stone")
	LightEngine.sky_apply(col)
	for err in get_errors():
		err.handled = true
	assert_eq(_sky(col, 8, 17, 8), 15, "未注册块上方 15")
	assert_eq(_sky(col, 8, 16, 8), 0, "未注册块本体 0")
	assert_eq(_sky(col, 8, 15, 8), 0, "未注册块下方 0")


# ⑨ 票 R2-02 sky_spread：石檐（y=20）下方空气格由邻列（同一区块、空列）横向得天光 14（每格 −1；邻列逐层直灌 15 故各层 14）；
# 石檐本体仍 0；区段外远处格不受影响（距离 > 14）；变化集合含该区段
func test_sky_spread_overhang() -> void:
	var col := _col()
	_put_col(col, 8, 20, 8, &"minecraft:stone")  # 檐
	_put_col(col, 8, 0, 8, &"minecraft:stone")  # 保活
	Mc.world._recompute_heightmap(col)
	LightEngine.sky_apply(col)
	assert_eq(_sky(col, 8, 19, 8), 0, "传播前檐下 0（直灌口径）")
	var changed: Dictionary = LightEngine.sky_spread(Mc.world, Vector2i.ZERO)
	assert_true(changed.has(5), "变化集合含区段 5（世界 y 19 → (19+64)>>4）")
	assert_eq(_sky(col, 8, 20, 8), 0, "石檐本体仍 0（op 15 不进入）")
	assert_eq(_sky(col, 8, 19, 8), 14, "檐下首格 14（邻列 15 − 1）")
	assert_eq(_sky(col, 8, 18, 8), 14, "檐下次格 14（邻列同层直灌 15，各层各得 14）")
	assert_true(_sky(col, 8, 19, 8) >= 12, "檐下面天光 ≥ 12（PO 不再全黑）")
	assert_eq(_sky(col, 8, 0, 8), 0, "保活石本体 0")
	# 二次传播幂等（只升不降，已 ≥ 不写）
	var changed2: Dictionary = LightEngine.sky_spread(Mc.world, Vector2i.ZERO)
	assert_eq(changed2.size(), 0, "二次传播无变化")


# ⑩ 票 R2-13：可续 sky_spread（每个让出点都让）与一次性执行结果逐字节相同——天光数组逐格、变化集合相同
func _overhang_world() -> void:
	var col := _col()
	for dz in range(4, 13):  # 一道石檐（多格，横向传播有实际工作量）+ 保活石
		_put_col(col, 8, 20, dz, &"minecraft:stone")
		_put_col(col, 8, 0, dz, &"minecraft:stone")
	for dx in range(3, 7):
		_put_col(col, dx, 20, 4, &"minecraft:stone")
	Mc.world._recompute_heightmap(col)
	LightEngine.sky_apply(col)


func _sky_snapshot() -> PackedByteArray:
	var out := PackedByteArray()
	var col = Mc.world._column_at(Vector2i.ZERO)
	for sy in range(Column._SECTION_COUNT):
		var sec = col.section_at(sy)
		if sec == null:
			out.append(255)  # 空区段标记
			continue
		out.append(254)
		out.append_array(sec.sky)
	return out


func test_sky_spread_resumable_equals_oneshot() -> void:
	_overhang_world()
	var changed: Dictionary = LightEngine.sky_spread(Mc.world, Vector2i.ZERO)
	var snap: PackedByteArray = _sky_snapshot()
	assert_eq(_sky(Mc.world._column_at(Vector2i.ZERO), 8, 19, 8), 14, "前置：一次性执行檐下 14")
	# 同一世界重来：重建同款列，可续版每个让出点都让
	Mc.world._columns.clear()
	_overhang_world()
	var st = LightEngine.sky_spread_new(Mc.world, Vector2i.ZERO)
	st.force_yield = true
	var steps := 0
	while LightEngine.sky_spread_step(Mc.world, st, true):
		steps += 1
		assert_lt(steps, 5000, "让出次数有上限（不会停不下来）")
	assert_gt(steps, 12, "强制让出下确实分了多段（实测 %d 次让出）" % steps)
	assert_eq(st.changed, changed, "变化区段集合相同")
	assert_eq(_sky_snapshot(), snap, "天光数组逐字节相同（一次性 vs 强制分片）")


# ⑪ 票 R2-13：可续 sky_apply（经真调度器、切片预算 1 µs ⇒ 每个区段后都让出）与一次性执行天光数组逐字节相同
class SkyJob extends RefCounted:
	var st = null
	var n: int = 0

	func next() -> Variant:
		n += 1
		return Callable(self, "next") if LightEngine.sky_apply_step(st, true) else null


func test_sky_apply_resumable_equals_oneshot() -> void:
	_overhang_world()
	LightEngine.sky_apply(Mc.world._column_at(Vector2i.ZERO))
	var snap: PackedByteArray = _sky_snapshot()
	Mc.world._columns.clear()
	_overhang_world()
	var sched = FrameScheduler.new()
	add_child_autofree(sched)
	sched.set_budget_usec(4000)
	sched.job_slice_usec = 1  # 每个区段做完都已超 ⇒ 下一帧再继续
	var job := SkyJob.new()
	job.st = LightEngine.sky_apply_new(Mc.world._column_at(Vector2i.ZERO))
	sched.push(FrameScheduler._LANE_STREAM, "sky", Callable(job, "next"))
	for i in range(40):
		await get_tree().process_frame
		if sched.pending() == 0:
			break
	assert_eq(sched.pending(), 0, "可续 sky_apply 跑完")
	assert_gt(job.n, 4, "确实分了多段（实测 %d 段）" % job.n)
	assert_eq(_sky_snapshot(), snap, "天光数组逐字节相同（一次性 vs 经调度器分片）")
