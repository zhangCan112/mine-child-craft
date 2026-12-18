extends GutTest

const _Format := preload("res://mc_engine/internal/save_format.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _TitleScene := preload("res://mc_engine/public/hud/title_base.tscn")

var _screen: Control = null

func before_each() -> void:
	_wipe_mc()

func after_each() -> void:
	if _screen != null and is_instance_valid(_screen):
		_screen.queue_free()
	_screen = null
	_WorldReset.reset_all(self)
	_wipe_mc()

func _wipe_mc() -> void:
	var root := "user://mc/"
	if not DirAccess.dir_exists_absolute(root):
		return
	for f: String in DirAccess.get_files_at(root):
		DirAccess.remove_absolute(root + f)
	for d: String in DirAccess.get_directories_at(root):
		for f: String in DirAccess.get_files_at(root + d + "/"):
			DirAccess.remove_absolute(root + d + "/" + f)
		DirAccess.remove_absolute(root + d)

func _write_slot(slot: int, label: String) -> void:
	DirAccess.make_dir_recursive_absolute(_Format.slot_dir(slot))
	_Format.write_json(_Format.meta_path(slot), {"format": _Format._FORMAT, "seed": 1,
		"label": label, "tick_count": 7, "entities": [], "fragments": {}})

func _spawn() -> Control:
	_screen = _TitleScene.instantiate()
	add_child_autofree(_screen)
	await get_tree().process_frame
	return _screen

func test_bind_syncs_slot_list() -> void:
	_write_slot(1, "Alpha")
	_write_slot(2, "Beta")
	var s := await _spawn()
	s.bind(null)
	assert_eq(Mc.save.list().size(), 2, "list 2 项")
	var slot_list: ItemList = s.get_node("PanelMain/SlotList")
	assert_eq(slot_list.item_count, 2, "SlotList 与 Mc.save.list() 同步")
	assert_true(String(slot_list.get_item_text(0)).contains("1"), "第 0 项含 slot 号")
	assert_true(String(slot_list.get_item_text(0)).contains("Alpha"), "第 0 项含 label")
	assert_true(String(slot_list.get_item_text(0)).contains("7"), "第 0 项含 saved_tick")
	assert_eq(s._selected_slot, -1, "初始无选中")
	assert_true(s.get_node("PanelMain/BtnPlay").disabled, "未选中时 Play 禁用")
	s._on_slot_selected(0)
	assert_eq(s._selected_slot, 1, "选中槽 1")
	assert_false(s.get_node("PanelMain/BtnPlay").disabled, "选中槽后 Play 启用")
	assert_false(s.get_node("PanelMain/BtnDelete").disabled, "选中槽后 Delete 启用")
	assert_false(s.get_node("PanelMain/BtnExport").disabled, "选中槽后 Export 启用")

func test_new_panel_switch() -> void:
	var s := await _spawn()
	s.bind(null)
	assert_false(s.get_node("PanelNew").visible, "PanelNew 初始隐藏")
	s._on_new_world()
	assert_true(s.get_node("PanelNew").visible, "_on_new_world → PanelNew 显示")
	assert_eq(s.get_node("PanelNew/ModeSelect").item_count, 2, "模式选项两项")
	s._on_cancel_new()
	assert_false(s.get_node("PanelNew").visible, "取消后 PanelNew 隐藏")

func test_delete_selected_slot() -> void:
	_write_slot(1, "A")
	var s := await _spawn()
	s.bind(null)
	s._on_slot_selected(0)
	assert_eq(s._selected_slot, 1, "选中槽 1")
	s._on_delete_selected()
	assert_false(Mc.save.has(1), "槽 1 已删除")
	assert_eq(s.get_node("PanelMain/SlotList").item_count, 0, "列表已刷新为空")
	assert_eq(s._selected_slot, -1, "选中已清")

func test_export_import_callbacks() -> void:
	_write_slot(1, "A")
	var s := await _spawn()
	s.bind(null)
	s._on_slot_selected(0)
	s._on_export_selected()
	assert_gt(DirAccess.get_files_at("user://mc/exports/").size(), 0, "导出生成 zip")
	s._on_import_file()
	assert_eq(Mc.save.list().size(), 2, "导入后 2 槽")
	assert_eq(Mc.save._last_imported_slot, 2, "导入新槽记录")
	assert_eq(s.get_node("PanelMain/SlotList").item_count, 2, "导入后列表已刷新")

func test_export_selected_slot2() -> void:
	_write_slot(1, "A")
	_write_slot(2, "B")
	var s := await _spawn()
	s.bind(null)
	s._on_slot_selected(1)
	assert_eq(s._selected_slot, 2, "选中槽 2")
	s._on_export_selected()
	var names := Array(DirAccess.get_files_at("user://mc/exports/"))
	assert_eq(names.size(), 1, "仅导出一个 zip")
	assert_true(String(names[0]).begins_with("slot2_"), "导出文件名前缀 slot2_（真选槽导出）")

func test_corrupt_slot_shows_notice() -> void:
	_write_slot(1, "Alpha")
	DirAccess.make_dir_recursive_absolute(_Format.slot_dir(2))
	var f := FileAccess.open(_Format.meta_path(2), FileAccess.WRITE)
	f.store_string("{\"format\":2,\"trunc")
	f.close()
	var s := await _spawn()
	s.bind(null)
	assert_eq(Mc.save.list().size(), 2, "坏档也进 list")
	var slot_list: ItemList = s.get_node("PanelMain/SlotList")
	assert_eq(slot_list.item_count, 2, "SlotList 列出坏档")
	assert_true(String(slot_list.get_item_text(1)).contains("2"), "第 1 项是槽 2")
	var notice: Label = s.get_node("PanelMain/Notice")
	assert_eq(notice.text, "", "没选坏档时无提示")
	s._on_slot_selected(1)
	assert_eq(s._selected_slot, 2, "坏档可选中")
	assert_ne(notice.text, "", "选中坏档即提示")
	assert_true(s.get_node("PanelMain/BtnPlay").disabled, "坏档 Play 禁用")
	assert_false(s.get_node("PanelMain/BtnDelete").disabled, "坏档仍可删除")
	assert_false(s.get_node("PanelMain/BtnExport").disabled, "坏档仍可导出")
	s._on_slot_selected(0)
	assert_eq(notice.text, "", "选回好档提示消失")
	assert_false(s.get_node("PanelMain/BtnPlay").disabled, "好档 Play 启用")
	s._request_start({"save_slot": 2})
	assert_true(s._starting, "开局期间进入等待")
	assert_true(s.get_node("PanelMain/BtnNew").disabled, "开局期间不能新建")
	var guard := 0
	while guard < 60 and s._starting:
		guard += 1
		await get_tree().process_frame
	assert_false(s._starting, "开局失败后恢复")
	assert_null(Mc.game.player, "绕过按钮直接请求坏档 → 玩家未生成")
	assert_ne(notice.text, "", "开局失败后标题屏有提示")
	assert_eq(slot_list.item_count, 2, "标题屏留在原处")
	assert_false(s.get_node("PanelMain/BtnNew").disabled, "恢复后可新建")

func test_no_frame_callbacks() -> void:
	var src := FileAccess.get_file_as_string("res://mc_engine/internal/hud/hud_title.gd")
	assert_gt(src.length(), 0, "脚本可读")
	assert_false(src.contains("func _process"), "零 _process")
	assert_false(src.contains("func _physics_process"), "零 _physics_process")
