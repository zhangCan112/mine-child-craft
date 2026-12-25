extends GutTest

const Section := preload("res://mc_engine/internal/section.gd")

var _old_treat: int = -1

func after_each() -> void:
	if _old_treat >= 0:
		var et = GutUtils.get_error_tracker()
		et.treat_push_error_as = _old_treat
		_old_treat = -1

func _state(id: StringName) -> McBlockState:
	var s := McBlockState.new()
	s.def_id = id
	return s

func test_new_section_air() -> void:
	var sec := Section.new(4)
	assert_eq(sec.sy, 4, "sy 记录")
	assert_true(sec.is_empty(), "新区段全空")
	for i in range(0, 4096, 97):
		assert_true(sec.get_cell(i).is_air(), "get(%d) 全 AIR" % i)
	assert_eq(sec.ids.size(), 4096, "ids 4096")
	assert_eq(sec.sky.size(), 4096, "sky 4096")
	assert_eq(sec.block_light.size(), 4096, "block_light 4096")

func test_palette_reuse() -> void:
	var sec := Section.new(0)
	var stone := _state(&"test:stone")
	sec.set_cell(0, stone)
	sec.set_cell(1, _state(&"test:stone"))
	assert_eq(sec.index_of(stone), 1, "同 def_id 复用同索引")
	assert_eq(sec.pal.size(), 2, "调色板不重复增长")
	assert_eq(sec.get_cell(1), stone, "get 回原实例")

func test_set_get_and_recycle() -> void:
	var sec := Section.new(0)
	sec.set_cell(5, _state(&"test:dirt"))
	assert_false(sec.is_empty(), "写入后非空")
	sec.set_cell(5, Section._AIR)
	assert_true(sec.is_empty(), "写回 AIR 后复空")

func test_palette_overflow() -> void:
	var sec := Section.new(0)
	var et = GutUtils.get_error_tracker()
	_old_treat = et.treat_push_error_as
	et.treat_push_error_as = GutUtils.TREAT_AS.NOTHING
	for n in range(255):
		sec.set_cell(0, _state(StringName("test:b%d" % n)))
	assert_eq(sec.pal.size(), 256, "AIR + 255 状态")
	assert_eq(sec.set_cell(0, _state(&"test:extra")), false, "调色板满后写入返回假")
	assert_eq(sec.ids[0], 255, "溢出格保持原索引")
	assert_eq(sec.get_cell(0).def_id, &"test:b254", "溢出格读回原方块")
	assert_eq(sec.index_of(_state(&"test:extra")), -1, "溢出状态拿不到索引")
	assert_eq(sec.pal.size(), 256, "调色板不再增长")
	assert_true(sec._overflow_reported, "溢出已报（一次）")
	assert_eq(sec.set_cell(1, _state(&"test:b3")), true, "满后已有状态照常写入")
	assert_eq(sec.get_cell(1).def_id, &"test:b3", "满后已有状态读回")

func test_hash_stable() -> void:
	var a := Section.new(0)
	var b := Section.new(0)
	a.set_cell(3, _state(&"test:stone"))
	b.set_cell(3, _state(&"test:stone"))
	var ha := a.hash_bytes()
	assert_eq(ha, b.hash_bytes(), "同输入同输出")
	assert_eq(ha.size(), 4096 + String(&"test:stone").length(), "长度 = def_id 字节 + ids")
	a.set_cell(7, _state(&"test:dirt"))
	assert_ne(a.hash_bytes(), ha, "内容变则哈希变")
