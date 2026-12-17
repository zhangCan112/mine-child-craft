extends Control

signal start_requested(opts: Dictionary)

const _Archive := preload("res://mc_engine/internal/save_archive.gd")

var screen_id: StringName = &"title"
var _selected_slot: int = -1
var _slot_ids: Array[int] = []
var _import_sub: int = -1

@onready var _panel_main: Control = $PanelMain
@onready var _notice: Label = $PanelMain/Notice
@onready var _slot_list: ItemList = $PanelMain/SlotList
@onready var _btn_play: Button = $PanelMain/BtnPlay
@onready var _btn_delete: Button = $PanelMain/BtnDelete
@onready var _btn_export: Button = $PanelMain/BtnExport
@onready var _panel_new: Control = $PanelNew
@onready var _seed_edit: LineEdit = $PanelNew/SeedEdit
@onready var _mode_select: OptionButton = $PanelNew/ModeSelect

func _ready() -> void:
	_panel_main.visible = true
	_panel_new.visible = false
	_btn_play.pressed.connect(_on_play_selected)
	$PanelMain/BtnNew.pressed.connect(_on_new_world)
	_btn_delete.pressed.connect(_on_delete_selected)
	_btn_export.pressed.connect(_on_export_selected)
	$PanelMain/BtnImport.pressed.connect(_on_import_file)
	$PanelNew/BtnCreate.pressed.connect(_on_create_world)
	$PanelNew/BtnCancel.pressed.connect(_on_cancel_new)
	_slot_list.item_selected.connect(_on_slot_selected)
	_mode_select.clear()
	_mode_select.add_item("survival")
	_mode_select.add_item("creative")
	_mode_select.select(0)

func bind(_model = null) -> void:
	if _slot_list == null:
		return
	if _import_sub < 0 and Mc.events != null:
		_import_sub = Mc.events.on(&"mc:import_finished", _on_import_finished)
	_panel_main.visible = true
	_panel_new.visible = false
	_refresh()
	if not Mc.save.persistence_reliable:
		_notice.text = "Storage is not persistent. Export your saves!"

func unbind() -> void:
	_selected_slot = -1
	_slot_ids.clear()
	if _import_sub >= 0 and Mc.events != null:
		Mc.events.off(_import_sub)
		_import_sub = -1

func _refresh() -> void:
	if _slot_list == null:
		return
	var keep := _selected_slot
	_slot_list.clear()
	_slot_ids.clear()
	for entry: Dictionary in Mc.save.list():
		var slot := int(entry.get("slot", -1))
		_slot_ids.append(slot)
		_slot_list.add_item("%d  %s  %d" % [slot, String(entry.get("label", "")),
			int(entry.get("saved_tick", 0))])
	_selected_slot = -1
	if _slot_ids.has(keep):
		_selected_slot = keep
		_slot_list.select(_slot_ids.find(keep))
	_update_buttons()

func _update_buttons() -> void:
	var valid := _selected_slot >= 0
	_btn_play.disabled = not valid
	_btn_delete.disabled = not valid
	_btn_export.disabled = not valid

func _resolve_selection() -> void:
	if _selected_slot >= 0:
		return
	var sel := _slot_list.get_selected_items()
	if sel.is_empty():
		return
	var idx := int(sel[0])
	if idx >= 0 and idx < _slot_ids.size():
		_selected_slot = _slot_ids[idx]

func _on_slot_selected(idx: int) -> void:
	if idx >= 0 and idx < _slot_ids.size():
		_selected_slot = _slot_ids[idx]
	_update_buttons()

func _request_start(opts: Dictionary) -> void:
	if start_requested.get_connections().size() > 0:
		start_requested.emit(opts)
	else:
		Mc.game.start_world(opts)

func _on_play_selected() -> void:
	_resolve_selection()
	if _selected_slot < 0 or not Mc.save.has(_selected_slot):
		return
	var slot := _selected_slot
	Mc.hud.close(self)
	_request_start({"save_slot": slot})

func _on_new_world() -> void:
	_panel_main.visible = false
	_panel_new.visible = true

func _on_cancel_new() -> void:
	_panel_new.visible = false
	_panel_main.visible = true

func _on_create_world() -> void:
	var new_slot := _Archive.next_free_slot()
	var seed_val := 1
	var seed_text := _seed_edit.text.strip_edges()
	if seed_text.is_valid_int():
		seed_val = seed_text.to_int()
	elif not seed_text.is_empty():
		seed_val = seed_text.hash()
	var mode := _mode_select.get_item_text(_mode_select.selected)
	_panel_new.visible = false
	Mc.hud.close(self)
	_request_start({"seed": seed_val, "save_slot": new_slot, "game_mode": mode})

func _on_delete_selected() -> void:
	_resolve_selection()
	if _selected_slot < 0:
		return
	Mc.save.delete(_selected_slot)
	_selected_slot = -1
	_refresh()

func _on_export_selected() -> void:
	_resolve_selection()
	if _selected_slot < 0 or not Mc.save.has(_selected_slot):
		return
	DirAccess.make_dir_recursive_absolute("user://mc/exports/")
	var dest := "user://mc/exports/slot%d_%d.zip" % [_selected_slot, Mc.clock.tick_count]
	var ok: bool = _Archive.export_slot(_selected_slot, dest)
	if ok and OS.has_feature("web"):
		var bytes := _Archive.export_slot_bytes(_selected_slot)
		JavaScriptBridge.download_buffer(bytes, "mc_slot%d.zip" % _selected_slot, "application/zip")
	Mc.hud.toast("Export slot %d: %s" % [_selected_slot, "ok" if ok else "failed"])

func _on_import_file() -> void:
	var ok: bool = Mc.save.import_file()
	if OS.has_feature("web"):
		Mc.hud.toast("Import: %s" % ("pick a .zip" if ok else "failed"))
		return
	if ok:
		_refresh()
	Mc.hud.toast("Import: %s" % ("ok" if ok else "failed"))

func _on_import_finished(ok: bool, _slot: int) -> void:
	if ok:
		_refresh()
	Mc.hud.toast("Import: %s" % ("ok" if ok else "failed"))
