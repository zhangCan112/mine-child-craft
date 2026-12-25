extends "res://mc_engine/internal/hud/hud_screen.gd"

const _Trade := preload("res://mc_engine/internal/villager_raid.gd")
const _HudText := preload("res://mc_engine/internal/hud_text.gd")

const _TRADER_ID := &"minecraft:wandering_trader"
const _TRADER_PROFESSION := "wandering_trader"
const _MAX_LEVEL := 5
const _STATUS_OK_COLOR := Color("#1F7A1F")
const _STATUS_FAIL_COLOR := Color("#B02020")
const _STATUS_HINT := "灰的不能用"
const _REASONS := {
	"no_trade": "没有这条交易",
	"max_uses": "本条交易已用完",
	"bad_trade": "这条交易配置有误",
	"missing_buy": "缺少要支付的物品",
	"no_room": "背包已满",
	"invalid": "无法交易",
}

var _villager: McEntity = null
var _offers: Array[Dictionary] = []
var _status: String = ""
var _status_ok: bool = false
var _status_ls: LabelSettings = null

func _init() -> void:
	screen_id = &"trade"

func bind(model) -> void:
	_model = model
	_villager = model as McEntity
	_player = Mc.game.player if Mc.game != null else null
	_container = null
	_quick_mode = false
	_clear_drag()
	if _player != null:
		bind_player_views($"Main", $"Hotbar", _player.inventory, _bridges)
	_connect_grabbed()
	_connect_tooltips()
	_ensure_chrome()
	_layout_screen()
	_refresh_offers()

func profession() -> String:
	if _villager == null or not is_instance_valid(_villager) or _villager.def == null:
		return ""
	if _villager.def.id == _TRADER_ID:
		return _TRADER_PROFESSION
	return String(_villager.data.get("profession", "farmer"))

func level() -> int:
	if _villager == null or not is_instance_valid(_villager):
		return 1
	return clampi(int(_villager.data.get("level", 1)), 1, _MAX_LEVEL)

func offers() -> Array[Dictionary]:
	if _villager == null or not is_instance_valid(_villager) or _villager.def == null:
		var empty: Array[Dictionary] = []
		return empty
	return _Trade.trades_for(StringName(profession()), level())

func _uses() -> int:
	if _villager == null or not is_instance_valid(_villager):
		return 0
	return maxi(int(_villager.data.get("trade_uses", 0)), 0)

func _offer_text(i: int) -> String:
	var off := _offers[i]
	var buy: Array = off.get("buy", [])
	var sell: Array = off.get("sell", [])
	var buy_id := StringName(String(buy[0])) if buy.size() >= 2 else &""
	var sell_id := StringName(String(sell[0])) if sell.size() >= 2 else &""
	var buy_n := int(buy[1]) if buy.size() >= 2 else 0
	var sell_n := int(sell[1]) if sell.size() >= 2 else 0
	return "%s ×%d → %s ×%d  (%d/%d)" % [_HudText.item_name(buy_id), buy_n,
		_HudText.item_name(sell_id), sell_n, _uses(), int(off.get("max_uses", 1))]

func _copy_offer_row(src: Button, dst: Button) -> void:
	dst.custom_minimum_size = src.custom_minimum_size
	for st: StringName in [&"normal", &"hover", &"pressed", &"disabled"]:
		if src.has_theme_stylebox_override(st):
			dst.add_theme_stylebox_override(st, src.get_theme_stylebox(st))
	for child in src.get_children():
		if dst.get_node_or_null(String(child.name)) != null:
			continue
		var copy := child.duplicate() as Control
		if copy != null:
			dst.add_child(copy)

func _set_row_icon(btn: Button, node_name: String, id: StringName) -> void:
	var icon := btn.get_node_or_null(node_name) as TextureRect
	if icon == null:
		return
	var def: McItemDef = Mc.items.get_def(id) if id != &"" and Mc.items.has(id) else null
	icon.texture = def.icon if def != null else null

func _set_row_label(btn: Button, node_name: String, value: String) -> void:
	var lbl := btn.get_node_or_null(node_name) as Label
	if lbl != null:
		lbl.text = value

func _fill_offer_row(btn: Button, i: int) -> void:
	var off := _offers[i]
	var buy: Array = off.get("buy", [])
	var sell: Array = off.get("sell", [])
	var buy_id := StringName(String(buy[0])) if buy.size() >= 2 else &""
	var sell_id := StringName(String(sell[0])) if sell.size() >= 2 else &""
	var buy_n := int(buy[1]) if buy.size() >= 2 else 0
	var sell_n := int(sell[1]) if sell.size() >= 2 else 0
	_set_row_icon(btn, "BuyIcon", buy_id)
	_set_row_icon(btn, "SellIcon", sell_id)
	_set_row_label(btn, "BuyCount", str(buy_n))
	_set_row_label(btn, "SellCount", str(sell_n))
	_set_row_label(btn, "BuyName", _HudText.item_name(buy_id))
	_set_row_label(btn, "SellName", _HudText.item_name(sell_id))
	_set_row_label(btn, "Uses", "%d/%d" % [_uses(), int(off.get("max_uses", 1))])

func _has_disabled_row() -> bool:
	var box := get_node_or_null("Offers") as VBoxContainer
	if box == null:
		return false
	for i in range(mini(box.get_child_count(), _offers.size())):
		var btn := box.get_child(i) as Button
		if btn != null and btn.visible and btn.disabled:
			return true
	return false

func _refresh_status_label(lbl: Label) -> void:
	lbl.text = _STATUS_HINT if _status == "" and _has_disabled_row() else _status
	if _status == "" or lbl.label_settings == null:
		return
	if _status_ls == null:
		_status_ls = lbl.label_settings.duplicate() as LabelSettings
		lbl.label_settings = _status_ls
	_status_ls.font_color = _STATUS_OK_COLOR if _status_ok else _STATUS_FAIL_COLOR

func _refresh_offers() -> void:
	_offers = offers()
	var box := get_node_or_null("Offers") as VBoxContainer
	if box == null:
		return
	var touch := _is_touch_screen()
	var uses := _uses()
	var proto := get_node_or_null("OfferProto") as Button
	while box.get_child_count() < _offers.size():
		var btn: Button = proto.duplicate() if proto != null else Button.new()
		if proto != null:
			_copy_offer_row(proto, btn)
		var idx := box.get_child_count()
		btn.name = "Offer%d" % idx
		btn.visible = true
		btn.focus_mode = Control.FOCUS_NONE
		if touch:
			btn.custom_minimum_size = Vector2(float(0), _Layout.touch_button_size())
		btn.pressed.connect(_on_offer_pressed.bind(idx))
		box.add_child(btn)
	for i in range(box.get_child_count()):
		var btn := box.get_child(i) as Button
		btn.visible = i < _offers.size()
		if i >= _offers.size():
			continue
		if btn.get_node_or_null("BuyName") != null:
			btn.text = ""
			_fill_offer_row(btn, i)
		else:
			btn.text = _offer_text(i)
		btn.disabled = uses >= int(_offers[i].get("max_uses", 1))
	var lbl := get_node_or_null("Status") as Label
	if lbl != null:
		_refresh_status_label(lbl)
	var title := get_node_or_null("Title") as Label
	if title != null:
		var who := _HudText.entity_name(_villager.def.id) if _villager != null \
				and is_instance_valid(_villager) and _villager.def != null else ""
		title.text = "%s Lv.%d" % [who, level()] if who != "" else "Lv.%d" % level()
	var bar_bg := get_node_or_null("LevelBarBg") as TextureRect
	var bar_fg := get_node_or_null("LevelBarFg") as TextureRect
	if bar_bg != null and bar_fg != null:
		var done := _Trade.level_progress(_villager) if _villager != null and is_instance_valid(_villager) else float(0)
		bar_fg.position = bar_bg.position
		bar_fg.size = Vector2(bar_bg.size.x * done, bar_bg.size.y)

func trade_index(i: int) -> Dictionary:
	var res: Dictionary = _Trade.execute_trade(_player, _villager, i)
	if bool(res.get("ok", false)):
		_status = "交易成功"
		_status_ok = true
	else:
		_status = String(_REASONS.get(String(res.get("reason", "")), "交易失败"))
		_status_ok = false
	_refresh_offers()
	return res

func _on_offer_pressed(i: int) -> void:
	trade_index(i)
