extends GutTest

const Column := preload("res://mc_engine/internal/chunk_column.gd")

var _col = null

func after_each() -> void:
	if Mc.world != null:
		Mc.world._columns.erase(Vector2i.ZERO)
		Mc.world._columns.erase(Vector2i(1, 0))
	_col = null

func _put_generated(c: Vector2i) -> void:
	_col = Column.new(c.x, c.y)
	_col.state = Column._GENERATED
	Mc.world._put_column(c, _col)

func _stone() -> McBlockState:
	var s := McBlockState.new()
	s.def_id = &"test:stone"
	return s

func test_lazy_section_and_recycle() -> void:
	var col := Column.new(3, 4)
	assert_eq(col.sections.size(), 24, "24 区段槽")
	assert_null(col.section_at(5), "初始 null")
	var sec = col.ensure_section(5)
	assert_not_null(sec, "ensure_section 惰性创建")
	assert_eq(sec.sy, 5, "sy 传入")
	assert_same(col.section_at(5), sec, "再取同实例")
	assert_null(col.section_at(24), "越界 null 安全")
	assert_null(col.section_at(-1), "负索引 null 安全")
	col.set_block(Vector3i(2, 100, 2), _stone())
	assert_not_null(col.section_at(10), "set_block 惰性建区段")
	col.set_block(Vector3i(2, 100, 2), Column.Section._AIR)
	assert_null(col.section_at(10), "写空回收为 null")

func test_y_bounds() -> void:
	var col := Column.new(0, 0)
	col.set_block(Vector3i(0, -64, 0), _stone())
	col.set_block(Vector3i(1, 319, 1), _stone())
	assert_false(col.get_block(Vector3i(0, -64, 0)).is_air(), "y=-64 可写读")
	assert_false(col.get_block(Vector3i(1, 319, 1)).is_air(), "y=319 可写读")
	assert_true(col.get_block(Vector3i(0, 320, 0)).is_air(), "y=320 越界 AIR")
	assert_true(col.get_block(Vector3i(0, -65, 0)).is_air(), "y=-65 越界 AIR")

func test_world_get_block_unloaded() -> void:
	assert_false(Mc.world.is_loaded(Vector2i.ZERO), "未加载")
	assert_true(Mc.world.get_block(Vector3i(0, 0, 0)).is_air(), "未加载读 AIR")
	assert_eq(Mc.world.chunk_of(Vector3i(-1, 0, -17)), Vector2i(-1, -2), "chunk_of 委托 topology")

func test_edit_fill() -> void:
	_put_generated(Vector2i.ZERO)
	assert_true(Mc.world.is_loaded(Vector2i.ZERO), "GENERATED 即 loaded")
	var pos := Vector3i(5, 0, 6)
	assert_true(Mc.world.edit(pos, _stone()), "edit 成功")
	assert_true(_col.modified, "非 generation edit 标 modified")
	assert_false(Mc.world.get_block(pos).is_air(), "读回非 AIR")
	assert_false(Mc.world.edit(Vector3i(5, 320, 6), _stone()), "越界 edit 假")
	assert_false(Mc.world.edit(Vector3i(50, 0, 60), _stone()), "未加载列 edit 假")
	var n: int = Mc.world.fill(Vector3i(0, 0, 0), Vector3i(2, 2, 2), _stone())
	assert_eq(n, 8, "fill 计数")
	var m: int = Mc.world.fill(Vector3i(14, 1, 14), Vector3i(4, 1, 4), _stone())
	assert_eq(m, 4, "跨界 fill 只计已加载格")
	assert_eq(Mc.world.get_block_light(pos), 0, "光照 stub 0")
	assert_eq(Mc.world.fluid_level(pos), -1, "fluid stub -1")
	var hit := Mc.world.raycast(Vector3.ZERO, Vector3.FORWARD, 4.5)
	assert_eq(hit.hit_kind, &"block", "raycast 真 DDA 命中起点格实心")
	assert_eq(hit.block_pos, Vector3i(0, 0, 0), "命中起点格")
	assert_null(Mc.world.get_container(pos), "get_container stub null")

func test_modified_not_on_generation() -> void:
	_put_generated(Vector2i.ZERO)
	assert_false(_col.modified, "初始未改")
	assert_true(Mc.world.edit(Vector3i(1, 1, 1), _stone(), &"generation"), "generation 写成功")
	assert_false(_col.modified, "generation 不标 modified")

func test_edit_palette_full_keeps_block_and_fails() -> void:
	_put_generated(Vector2i.ZERO)
	var pos := Vector3i(5, -64, 6)
	var sec = _col.ensure_section(0)
	for n in range(255):
		var s := McBlockState.new()
		s.def_id = StringName("test:e%d" % n)
		sec.set_cell(0, s)
	sec.set_cell(101, sec.pal[10])
	assert_eq(sec.pal.size(), 256, "前置：这一格所在区段的调色板已满")
	var before := Mc.world.get_block(pos)
	assert_eq(before.def_id, &"test:e9", "前置：这一格是非空气方块")
	var extra := McBlockState.new()
	extra.def_id = &"test:extra"
	var edited: bool = Mc.world.edit(pos, extra)
	assert_false(edited, "调色板满后 edit 返回假")
	assert_push_error("调色板溢出", "溢出仍报错")
	assert_eq(Mc.world.get_block(pos), before, "原方块没被改成空气")
	assert_false(_col.modified, "失败的 edit 不标 modified")
	assert_true(Mc.world.edit(pos, sec.pal[11]), "换成已有状态仍成功")
	assert_eq(Mc.world.get_block(pos).def_id, &"test:e10", "已有状态写进去了")

func test_ready_at() -> void:
	_put_generated(Vector2i.ZERO)
	_col.state = Column._READY
	var ok: bool = await Mc.world.ready_at(Vector3.ZERO)
	assert_true(ok, "READY 列 ready_at 下一帧 done(true)")
