extends "res://mc_engine/internal/hud/hud_screen.gd"

const _Enchant := preload("res://mc_engine/internal/enchant_engine.gd")
const _XpUtil := preload("res://mc_engine/internal/xp_util.gd")

var _screen_pos: Vector3i = Vector3i.ZERO
var _item_inv: McInventory = null
var _lapis_inv: McInventory = null
var _bookshelves: int = 0
var _offers: Array[Dictionary] = []
var _seed_nonce: int = 1
var _busy_en: bool = false

func _init() -> void:
	screen_id = &"enchanting"

func _extra_view_paths() -> Array[String]:
	return ["ItemSlot", "LapisSlot"]

func bind(model) -> void:
	_player = model if model is McPlayer else (Mc.game.player if Mc.game != null else null)
	_container = null
	_quick_mode = false
	_clear_drag()
	_item_inv = McInventory.new(1)
	_lapis_inv = McInventory.new(1)
	_bridge($"ItemSlot", _item_inv, 0, 1)
	var lapis_id := String(_Rule.value(&"enchant_lapis_item"))
	if lapis_id != "":
		var want := StringName(lapis_id)
		_bridge_filtered($"LapisSlot", _lapis_inv, 0, 1,
			func(st: McStack) -> bool: return st != null and st.item_id == want)
	else:
		_bridge($"LapisSlot", _lapis_inv, 0, 1)
	if _player != null:
		bind_player_views($"Main", $"Hotbar", _player.inventory, _bridges)
	_item_inv.changed.connect(_on_slots_changed)
	_lapis_inv.changed.connect(_on_slots_changed)
	for i in range(3):
		var btn := get_node_or_null("Offer%d" % i) as Button
		if btn != null:
			var cb := _on_offer_pressed.bind(i)
			if not btn.pressed.is_connected(cb):
				btn.pressed.connect(cb)
	_bookshelves = count_bookshelves(_screen_pos)
	_seed_nonce = _load_nonce()
	_connect_grabbed()
	_connect_tooltips()
	_ensure_chrome()
	_layout_screen()
	_refresh_offers()

func _load_nonce() -> int:
	if Mc.world == null:
		return 1
	var data: Dictionary = Mc.world.get_block_data(_screen_pos)
	var v: Variant = data.get("enchant_nonce", null)
	if (v is int or v is float) and int(v) > 0:
		return int(v)
	var nonce := _next_nonce([Mc.world.seed, _screen_pos])
	data["enchant_nonce"] = nonce
	Mc.world.set_block_data(_screen_pos, data)
	return nonce

static func _next_nonce(parts: Array) -> int:
	var nonce := absi(hash(parts))
	return nonce if nonce > 0 else 1

func _save_nonce() -> void:
	if Mc.world == null:
		return
	var data: Dictionary = Mc.world.get_block_data(_screen_pos)
	data["enchant_nonce"] = _seed_nonce
	Mc.world.set_block_data(_screen_pos, data)

func unbind() -> void:
	if _item_inv != null and _item_inv.changed.is_connected(_on_slots_changed):
		_item_inv.changed.disconnect(_on_slots_changed)
	if _lapis_inv != null and _lapis_inv.changed.is_connected(_on_slots_changed):
		_lapis_inv.changed.disconnect(_on_slots_changed)
	if _player != null:
		for src: McInventory in [_item_inv, _lapis_inv]:
			if src == null:
				continue
			var st := src.get_slot(0)
			if not st.is_empty():
				var rem: int = _player.inventory.add(st)
				if rem > 0:
					_drop_at_player(st.with_count(rem), false)
				src.set_slot(0, McStack.new())
	super.unbind()

static func count_bookshelves(pos: Vector3i) -> int:
	if Mc.world == null:
		return 0
	var tag_s := String(_Rule.value(&"enchant_bookshelf_tag"))
	if tag_s == "":
		return 0
	var allowed := Mc.blocks.in_tag(StringName(tag_s))
	if allowed.is_empty():
		return 0
	var count := 0
	for dy in range(2):
		for dx in range(-2, 3):
			for dz in range(-2, 3):
				if maxi(absi(dx), absi(dz)) != 2:
					continue
				var mid := pos + Vector3i(clampi(dx, -1, 1), dy, clampi(dz, -1, 1))
				var mst := Mc.world.get_block(mid)
				if mst != null and not mst.is_air():
					continue
				var st := Mc.world.get_block(pos + Vector3i(dx, dy, dz))
				if st != null and allowed.has(st.def_id):
					count += 1
	return mini(count, 15)

func _on_slots_changed() -> void:
	if _busy_en:
		return
	_refresh_offers()

func _refresh_offers() -> void:
	_bookshelves = count_bookshelves(_screen_pos)
	var lbl := get_node_or_null("Bookshelves") as Label
	if lbl != null:
		lbl.text = "书架: %d/15" % _bookshelves
	var item := _item_inv.get_slot(0) if _item_inv != null else McStack.new()
	var lapis := _lapis_inv.get_slot(0) if _lapis_inv != null else McStack.new()
	var already := item.data.has("enchants") and not (item.data["enchants"] as Dictionary).is_empty()
	if item.is_empty() or already:
		_offers = []
	else:
		_offers = _Enchant.offers(item, _bookshelves, _seed_nonce)
	for i in range(3):
		var btn := get_node_or_null("Offer%d" % i) as Button
		if btn == null:
			continue
		if i >= _offers.size():
			btn.text = "-"
			btn.disabled = true
			continue
		var off := _offers[i]
		var cost := int(off.get("cost", 0))
		var need_lapis := int(off.get("lapis", i + 1))
		var ench_d: Dictionary = off.get("enchants", {})
		var preview := ""
		for k_v: Variant in ench_d.keys():
			preview = "%s %d" % [_enchant_name(String(k_v)), int(ench_d[k_v])]
			break
		btn.text = "Lv%d | 青%d | %s" % [cost, need_lapis, preview]
		var enough_lv: bool = _player != null and int(_player.xp_level) >= cost
		var lapis_id := String(_Rule.value(&"enchant_lapis_item"))
		var lapis_ok: bool = lapis_id == "" or (not lapis.is_empty()
			and String(lapis.item_id) == lapis_id and lapis.count >= need_lapis)
		btn.disabled = not (enough_lv and lapis_ok)

func apply_offer_index(idx: int) -> bool:
	if idx < 0 or idx >= _offers.size() or _player == null or _item_inv == null:
		return false
	var item := _item_inv.get_slot(0)
	var lapis := _lapis_inv.get_slot(0) if _lapis_inv != null else McStack.new()
	var off := _offers[idx]
	var need_lapis := int(off.get("lapis", idx + 1))
	var lapis_id := String(_Rule.value(&"enchant_lapis_item"))
	if lapis_id != "" and (lapis.is_empty() or String(lapis.item_id) != lapis_id \
			or lapis.count < need_lapis):
		return false
	var res := _Enchant.apply_offer(_player, item, off)
	if not bool(res.get("ok", false)):
		return false
	var cost_lv := int(res.get("cost_levels", 0))
	if not _XpUtil.spend_levels(_player, cost_lv):
		return false
	_busy_en = true
	_item_inv.set_slot(0, res["result"] as McStack)
	if lapis_id != "" and _lapis_inv != null:
		var left := lapis.count - need_lapis
		_lapis_inv.set_slot(0, lapis.with_count(left) if left > 0 else McStack.new())
	_seed_nonce = _next_nonce([_seed_nonce, idx + 1])
	_save_nonce()
	_busy_en = false
	_refresh_offers()
	return true

func _on_offer_pressed(idx: int) -> void:
	apply_offer_index(idx)
