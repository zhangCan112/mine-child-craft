## test_chunk_column.gd — test
## 职责：W1-03 列与 McWorld 用例 —— 惰性创建 / 写空回收、y 边界读 AIR、edit/fill/is_loaded、ready_at await
## interface: test_lazy_section / test_y_bounds / test_world_get_block_unloaded / test_edit_fill / test_ready_at
## 依赖: internal/chunk_column.gd（白盒）、Mc 门面、GUT
## 可测性: headless GUT 跑（autoload 场景），判定 = 退出码 + junit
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
	col.set_block(Vector3i(2, 100, 2), _stone())  # y=100 → sy=10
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
	# 未加载列 edit 假
	assert_false(Mc.world.edit(Vector3i(50, 0, 60), _stone()), "未加载列 edit 假")
	# fill：目标列内 2x2x2 全成功
	var n: int = Mc.world.fill(Vector3i(0, 0, 0), Vector3i(2, 2, 2), _stone())
	assert_eq(n, 8, "fill 计数")
	# fill 跨越未加载列：只有本列格成功
	var m: int = Mc.world.fill(Vector3i(14, 1, 14), Vector3i(4, 1, 4), _stone())
	assert_eq(m, 4, "跨界 fill 只计已加载格")
	assert_eq(Mc.world.get_block_light(pos), 0, "光照 stub 0")
	assert_eq(Mc.world.fluid_level(pos), -1, "fluid stub -1")
	# 真 DDA（W2-02 实装）：起点格被 fill 写入实心 → 命中
	var hit := Mc.world.raycast(Vector3.ZERO, Vector3.FORWARD, 4.5)
	assert_eq(hit.hit_kind, &"block", "raycast 真 DDA 命中起点格实心")
	assert_eq(hit.block_pos, Vector3i(0, 0, 0), "命中起点格")
	assert_null(Mc.world.get_container(pos), "get_container stub null")


func test_modified_not_on_generation() -> void:
	_put_generated(Vector2i.ZERO)
	assert_false(_col.modified, "初始未改")
	assert_true(Mc.world.edit(Vector3i(1, 1, 1), _stone(), &"generation"), "generation 写成功")
	assert_false(_col.modified, "generation 不标 modified")


func test_ready_at() -> void:
	_put_generated(Vector2i.ZERO)
	_col.state = Column._READY
	var ok: bool = await Mc.world.ready_at(Vector3.ZERO)
	assert_true(ok, "READY 列 ready_at 下一帧 done(true)")
