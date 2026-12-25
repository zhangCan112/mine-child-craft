extends GutTest

const _Format := preload("res://mc_engine/internal/save_format.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _TitleScene := preload("res://mc_engine/public/hud/title_base.tscn")
const _RED := Color(0.87, 0.22, 0.22)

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

func _confirm_pair(s: Control) -> Array[Button]:
	var yes: Button = s.get_node_or_null("PanelMain/BtnConfirmYes")
	var no: Button = s.get_node_or_null("PanelMain/BtnConfirmNo")
	assert_not_null(yes, "标题屏有确认钮 BtnConfirmYes")
	assert_not_null(no, "标题屏有取消钮 BtnConfirmNo")
	if yes == null or no == null:
		return []
	return [yes, no]

func _assert_main_menu(s: Control) -> void:
	for bn: String in ["BtnPlay", "BtnNew", "BtnDelete", "BtnExport", "BtnImport"]:
		assert_true(s.get_node("PanelMain/" + bn).visible, "回主菜单：%s 可见" % bn)
	assert_false(s.get_node("PanelMain/BtnConfirmYes").visible, "回主菜单：确认钮隐藏")
	assert_false(s.get_node("PanelMain/BtnConfirmNo").visible, "回主菜单：取消钮隐藏")

func test_delete_asks_before_deleting() -> void:
	_write_slot(1, "A")
	var s := await _spawn()
	s.bind(null)
	s._on_slot_selected(0)
	assert_eq(s._selected_slot, 1, "选中槽 1")
	s._on_delete_selected()
	assert_true(Mc.save.has(1), "按 Delete 只进确认态，存档还在")
	var pair := _confirm_pair(s)
	if pair.is_empty():
		return
	var yes: Button = pair[0]
	var no: Button = pair[1]
	assert_true(yes.visible, "确认钮可见")
	assert_true(no.visible, "取消钮可见")
	assert_eq(yes.text, "确认删掉", "确认钮文字")
	assert_eq(no.text, "先不删", "取消钮文字")
	assert_eq(yes.get_theme_color("font_color"), _RED, "确认钮红字")
	assert_eq(no.get_theme_color("font_color"), s.get_node("PanelMain/BtnDelete").get_theme_color("font_color"),
		"取消钮是按钮默认色")
	for bn: String in ["BtnPlay", "BtnNew", "BtnDelete", "BtnExport", "BtnImport"]:
		assert_false(s.get_node("PanelMain/" + bn).visible, "确认态隐藏 %s" % bn)
	var notice: Label = s.get_node("PanelMain/Notice")
	assert_true(notice.text.contains("1"), "警示含槽号")
	assert_eq(notice.modulate, _RED, "警示红字")
	assert_eq(s.get_viewport().gui_get_focus_owner(), no, "进确认态焦点落「先不删」")
	assert_false(yes.get_rect().intersects(s.get_node("PanelMain/SlotList").get_rect()), "确认钮不压 SlotList")
	assert_false(no.get_rect().intersects(notice.get_rect()), "取消钮不压 Notice")

func test_delete_cancel_keeps_slot() -> void:
	_write_slot(1, "A")
	var s := await _spawn()
	s.bind(null)
	s._on_slot_selected(0)
	s._on_delete_selected()
	var pair := _confirm_pair(s)
	if pair.is_empty():
		return
	pair[1].pressed.emit()
	assert_true(Mc.save.has(1), "按「先不删」存档还在")
	_assert_main_menu(s)
	assert_eq(s._selected_slot, 1, "取消后选中保留")
	var notice: Label = s.get_node("PanelMain/Notice")
	assert_eq(notice.text, "", "取消后警示撤下")
	assert_eq(notice.modulate, Color.WHITE, "取消后 Notice 恢复原色")
	assert_eq(s.get_viewport().gui_get_focus_owner(), s.get_node("PanelMain/BtnDelete"), "焦点回到 Delete")

func test_delete_confirm_removes_slot() -> void:
	_write_slot(1, "A")
	var s := await _spawn()
	s.bind(null)
	s._on_slot_selected(0)
	s._on_delete_selected()
	var pair := _confirm_pair(s)
	if pair.is_empty():
		return
	pair[0].pressed.emit()
	assert_false(Mc.save.has(1), "按「确认删掉」槽 1 已删除")
	assert_eq(s.get_node("PanelMain/SlotList").item_count, 0, "列表已刷新为空")
	assert_eq(s._selected_slot, -1, "选中已清")
	_assert_main_menu(s)

func test_delete_confirm_cancelled_by_timeout() -> void:
	_write_slot(1, "A")
	var s := await _spawn()
	s.bind(null)
	s._on_slot_selected(0)
	s._on_delete_selected()
	var pair := _confirm_pair(s)
	if pair.is_empty():
		return
	var stale: int = s._confirm_gen
	pair[1].pressed.emit()
	s._on_delete_selected()
	s._on_confirm_timeout(stale)
	assert_true(pair[0].visible, "上一轮的旧定时器不退出新一轮确认")
	s._on_confirm_timeout(s._confirm_gen)
	assert_true(Mc.save.has(1), "超时自动取消，存档还在")
	_assert_main_menu(s)
	s._on_delete_selected()
	s.unbind()
	assert_eq(s._confirm_slot, -1, "unbind 退出确认态")
	assert_true(Mc.save.has(1), "unbind 不删")

func test_delete_confirm_cancelled_by_real_timer() -> void:
	_write_slot(1, "A")
	var s := await _spawn()
	s.bind(null)
	s._on_slot_selected(0)
	s._on_delete_selected()
	var pair := _confirm_pair(s)
	if pair.is_empty():
		return
	await get_tree().create_timer(5.5).timeout
	assert_true(Mc.save.has(1), "5 秒没点：存档还在")
	_assert_main_menu(s)

func test_delete_confirm_cancelled_by_reselect() -> void:
	_write_slot(1, "A")
	_write_slot(2, "B")
	var s := await _spawn()
	s.bind(null)
	s._on_slot_selected(0)
	s._on_delete_selected()
	var pair := _confirm_pair(s)
	if pair.is_empty():
		return
	s._on_slot_selected(1)
	assert_eq(s._selected_slot, 2, "改选槽 2")
	assert_true(Mc.save.has(1), "改选后槽 1 还在")
	_assert_main_menu(s)

func test_delete_confirm_cancelled_by_esc() -> void:
	_write_slot(1, "A")
	var s := await _spawn()
	s.bind(null)
	s._on_slot_selected(0)
	s._on_delete_selected()
	var pair := _confirm_pair(s)
	if pair.is_empty():
		return
	var yes: Button = pair[0]
	var no: Button = pair[1]
	assert_eq(no.find_valid_focus_neighbor(SIDE_TOP), yes, "上键从「先不删」到「确认删掉」")
	assert_eq(yes.find_valid_focus_neighbor(SIDE_BOTTOM), no, "下键从「确认删掉」回「先不删」")
	var down := InputEventKey.new()
	down.keycode = KEY_ESCAPE
	down.pressed = true
	get_viewport().push_input(down)
	await get_tree().process_frame
	var up := InputEventKey.new()
	up.keycode = KEY_ESCAPE
	get_viewport().push_input(up)
	await get_tree().process_frame
	assert_true(Mc.save.has(1), "ui_cancel 等效「先不删」")
	_assert_main_menu(s)

func test_delete_confirm_esc_inside_hud_viewport() -> void:
	_write_slot(1, "A")
	var base: Control = _TitleScene.instantiate()
	var s: Control = Mc.hud.open(base, true)
	assert_not_null(s, "经 Mc.hud.open 打开标题屏")
	if s == null:
		return
	s.bind(null)
	await get_tree().process_frame
	s._on_slot_selected(0)
	s._on_delete_selected()
	var yes: Button = s.get_node_or_null("PanelMain/BtnConfirmYes")
	assert_not_null(yes, "有确认钮")
	if yes == null:
		Mc.hud.close(s)
		return
	assert_true(yes.visible, "HudViewport 里进确认态")
	assert_eq(s.get_viewport(), Mc.hud._viewport, "标题屏挂在 HudViewport 下")
	var down := InputEventKey.new()
	down.keycode = KEY_ESCAPE
	down.pressed = true
	get_tree().root.push_input(down)
	await get_tree().process_frame
	assert_true(Mc.save.has(1), "HudViewport 里 ui_cancel 也只是取消，存档还在")
	_assert_main_menu(s)
	Mc.hud.close(s)
	await get_tree().process_frame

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
