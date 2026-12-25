extends "res://mc_engine/internal/hud/hud_resident.gd"

const _HudText := preload("res://mc_engine/internal/hud_text.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _MAX_BADGES := 16
const _ROMAN: Array[String] = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]
const _FALLBACK: Array[Color] = [
	Color8(255, 60, 60), Color8(60, 255, 60), Color8(60, 60, 255), Color8(255, 255, 60),
	Color8(255, 60, 255), Color8(60, 255, 255), Color8(255, 255, 255), Color8(60, 60, 60),
]
const _WHEEL := 60

@export var tex_frame: Texture2D = null

@export var icons: Dictionary = {}

var _badges: Array[Control] = []
var _frames: Array[Control] = []
var _icons: Array[TextureRect] = []
var _tints: Array[ColorRect] = []
var _shades: Array[ColorRect] = []
var _glyphs: Array[Label] = []
var _texts: Array[Label] = []
var _peak: Dictionary = {}
var _effects: Array = []
var _store: Dictionary = {}
var _direct := false
var _ids: Array[StringName] = []
var _entry: Array[Dictionary] = []
var _peaks: Array[int] = []
var _rects: Array[Rect2] = []
var _text_rects: Array[Rect2] = []
var _inner: Array[Vector2i] = []
var _secs: Array[int] = []
var _shade_h: Array[int] = []
var _shade_d: Array[int] = []
var _text_id: Array[StringName] = []
var _text_pre: Array[String] = []
var _badge_id: Array[StringName] = []
var _badge_amp: Array[int] = []
var _shown_last: int = -1
var _wheel := PackedInt32Array()
var _bit_pos: Dictionary = {}
var _due_all: int = 0
var _last_n: int = 0
var _names: Dictionary = {}
var _times: Dictionary = {}
var _colors: Dictionary = {}
var _color_table = null

func _build() -> void:
	for i in range(_MAX_BADGES):
		_badges.append(_make_badge())
		_rects.append(Rect2())
		_text_rects.append(Rect2())
		_inner.append(Vector2i.ZERO)
		_secs.append(-1)
		_shade_h.append(-1)
		_shade_d.append(0)
		_text_id.append(&"")
		_text_pre.append("")
		_peaks.append(1)
		_entry.append({})
		_bit_pos[1 << i] = i
	_wheel.resize(_WHEEL)
	Mc.clock.tick.connect(_on_tick)

func _notification(what: int) -> void:
	if what == NOTIFICATION_TRANSLATION_CHANGED and _player != null:
		_names.clear()
		for i in range(_MAX_BADGES):
			_text_id[i] = &""
		_sync_all(_last_n)

func _wire(player) -> void:
	_direct = "_effects" in _player
	_store = _player._effects if _direct else {}
	player.stats_changed.connect(_refresh)

func _make_badge() -> Control:
	var badge := Control.new()
	badge.mouse_filter = Control.MOUSE_FILTER_IGNORE
	badge.visible = false
	var frame: Control = _layer(tex_frame, Color(0, 0, 0, 0.5))
	badge.add_child(frame)
	_frames.append(frame)
	var icon := TextureRect.new()
	icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon.stretch_mode = TextureRect.STRETCH_SCALE
	icon.visible = false
	badge.add_child(icon)
	_icons.append(icon)
	var tint := _tint(Color.WHITE)
	badge.add_child(tint)
	_tints.append(tint)
	var shade := _tint(Color(0, 0, 0, 0.5))
	badge.add_child(shade)
	_shades.append(shade)
	var proto := get_node("TextProto") as Label
	var glyph: Label = _label_like(proto)
	glyph.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
	badge.add_child(glyph)
	_glyphs.append(glyph)
	add_child(badge)
	var text: Label = _label_like(proto)
	text.visible = false
	add_child(text)
	_texts.append(text)
	return badge

func _label_like(proto: Label) -> Label:
	var out := Label.new()
	out.mouse_filter = proto.mouse_filter
	out.vertical_alignment = proto.vertical_alignment
	out.horizontal_alignment = proto.horizontal_alignment
	out.label_settings = proto.label_settings
	return out

func _capacity() -> int:
	if not touch_layout:
		return _MAX_BADGES
	var c := _canvas()
	return _Layout.touch_effects_cols(c) * _Layout.touch_effects_rows(c)

func _shown() -> int:
	return mini(_effects.size(), mini(_capacity(), _badges.size()))

func _layout() -> void:
	var c := _canvas()
	var shown := _shown()
	for i in range(_badges.size()):
		var on := i < shown
		if _badges[i].visible != on:
			_badges[i].visible = on
		var text_on := on and not touch_layout
		if _texts[i].visible != text_on:
			_texts[i].visible = text_on
		if not on:
			continue
		var r := _Layout.touch_effects_rect(c, i) if touch_layout else _Layout.effects_rect(c, i)
		if _rects[i] != r:
			_rects[i] = r
			_place_badge(i, r)
		if not touch_layout:
			var tr := _Layout.effects_text_rect(c, i)
			if _text_rects[i] != tr:
				_text_rects[i] = tr
				_texts[i].position = tr.position
				_texts[i].size = tr.size
	_shown_last = shown
	_sync_all(_last_n)

func _place_badge(i: int, r: Rect2) -> void:
	_badges[i].position = r.position
	_badges[i].size = r.size
	_frames[i].position = Vector2.ZERO
	_frames[i].size = r.size
	var inner: Vector2 = r.size - Vector2(4, 4)
	_icons[i].position = Vector2(2, 2)
	_icons[i].size = inner
	_tints[i].position = Vector2(2, 2)
	_tints[i].size = inner
	_shades[i].position = Vector2(2, 2)
	_glyphs[i].position = r.size * 0.5
	_glyphs[i].size = r.size * 0.5
	_inner[i] = Vector2i(maxi(int(inner.x), 0), maxi(int(inner.y), 0))
	_shade_h[i] = -1
	_shades[i].size = Vector2.ZERO

static func format_ticks(ticks: int) -> String:
	var secs := maxi(ticks, 0) / 20
	return "%d:%02d" % [secs / 60, secs % 60]

static func level_roman(amplifier: int) -> String:
	if amplifier <= 0:
		return ""
	if amplifier < _ROMAN.size():
		return _ROMAN[amplifier]
	return str(amplifier + 1)

func _color_of(id: StringName) -> Color:
	var table_v: Variant = _Rule.value(&"status_effects")
	if not is_same(table_v, _color_table):
		_color_table = table_v
		_colors.clear()
	else:
		var cached: Variant = _colors.get(id, null)
		if cached is Color:
			return cached
	var out := _FALLBACK[absi(hash(String(id))) % _FALLBACK.size()]
	if table_v is Dictionary:
		var def_v: Variant = (table_v as Dictionary).get(id, (table_v as Dictionary).get(String(id), null))
		if def_v is Dictionary:
			var col_v: Variant = (def_v as Dictionary).get("color", null)
			if col_v is Array and (col_v as Array).size() >= 3:
				var col: Array = col_v
				out = Color8(int(col[0]), int(col[1]), int(col[2]))
	_colors[id] = out
	return out

func _name_of(id: StringName) -> String:
	var cached: Variant = _names.get(id, null)
	if cached is String:
		return cached
	var out := _HudText.effect_name(id)
	_names[id] = out
	return out

func _sorted_effects() -> Array:
	var out: Array = []
	if _store.is_empty():
		return out
	if _ids.size() == _store.size():
		var same := true
		for id in _ids:
			if not _store.has(id):
				same = false
				break
		if same:
			for id in _ids:
				out.append(_store[id])
			return out
	var keys: Array[String] = []
	for k: Variant in _store.keys():
		keys.append(String(k))
	keys.sort()
	for k: String in keys:
		var e_v: Variant = _store[k]
		if e_v is Dictionary and (e_v as Dictionary).has("id"):
			out.append(e_v)
	return out

func _refresh(_p: Variant = null) -> void:
	_effects = _sorted_effects()
	if not is_same(_Rule.value(&"status_effects"), _color_table):
		_badge_id.clear()
		_badge_amp.clear()
	var shown := _shown()
	_ids.resize(_effects.size())
	_entry.resize(shown)
	_peaks.resize(shown)
	for i in range(_effects.size()):
		var e: Dictionary = _effects[i]
		var id := StringName(String(e.get("id", "")))
		_ids[i] = id
		var peak := maxi(int(_peak.get(id, 0)), int(e.get("duration", 0)))
		_peak[id] = peak
		if i >= shown:
			continue
		var amp := int(e.get("amplifier", 0))
		_entry[i] = e
		_peaks[i] = maxi(peak, 1)
		_shade_h[i] = -1
		if i >= _badge_id.size() or _badge_id[i] != id or _badge_amp[i] != amp:
			_apply_badge(i, id, amp)
			if i >= _badge_id.size():
				_badge_id.append(id)
				_badge_amp.append(amp)
			else:
				_badge_id[i] = id
				_badge_amp[i] = amp
	if _peak.size() != _effects.size():
		var live: Dictionary = {}
		for id in _ids:
			live[id] = true
		for id_v: Variant in _peak.keys():
			if not live.has(id_v):
				_peak.erase(id_v)
	if shown == _shown_last:
		_sync_all(_last_n)
	else:
		_layout()

func _icon_of(id: StringName) -> Texture2D:
	var tex_v: Variant = icons.get(id, icons.get(String(id), null))
	return (tex_v as Texture2D) if tex_v is Texture2D else null

func _apply_badge(i: int, id: StringName, amplifier: int) -> void:
	var tex := _icon_of(id)
	_icons[i].texture = tex
	_icons[i].visible = tex != null
	_tints[i].visible = tex == null
	_tints[i].color = _color_of(id)
	_glyphs[i].text = level_roman(amplifier)

func _run_due(n: int) -> void:
	var slot: int = n % _WHEEL
	var bits: int = _wheel[slot]
	if bits == 0:
		return
	_wheel[slot] = 0
	while bits != 0:
		var low: int = bits & -bits
		bits -= low
		var i: int = int(_bit_pos[low])
		var d := int(_entry[i].get("duration", 0))
		if _shade_h[i] < 0 or d <= _shade_d[i]:
			var frac := clampf(float(d) / float(_peaks[i]), 0, 1.0)
			var h := mini(ceili(float(_inner[i].y) * (1.0 - frac)), _inner[i].y)
			if h != _shade_h[i]:
				_shade_h[i] = h
				_shade_d[i] = ceili(float(_peaks[i]) - float(h) * float(_peaks[i]) / float(maxi(_inner[i].y, 1))) - 1
				_shades[i].size = Vector2(float(_inner[i].x), float(h))
		var secs := d / 20
		if secs != _secs[i] or _ids[i] != _text_id[i]:
			if _ids[i] != _text_id[i]:
				_text_id[i] = _ids[i]
				_text_pre[i] = _name_of(_ids[i]) + " "
			_secs[i] = secs
			var tstr: String = _times.get(secs, "")
			if tstr == "":
				tstr = format_ticks(d)
				_times[secs] = tstr
			_texts[i].text = _text_pre[i] + tstr
		var step: int = d % 20 + 1
		var shade_step: int = d - _shade_d[i]
		if shade_step < step:
			step = shade_step
		if step < 1:
			step = 1
		slot = (n + step) % _WHEEL
		_wheel[slot] = _wheel[slot] | (1 << i)

func _sync_all(n: int) -> void:
	_wheel.fill(0)
	var shown := _shown()
	if shown > 0:
		_wheel[n % _WHEEL] = (1 << shown) - 1
		_run_due(n)
	_due_all = n + 1

func _on_tick(n: int) -> void:
	if _player == null:
		return
	var prev: int = _last_n
	_last_n = n
	if _store.size() != _ids.size():
		_refresh()
		return
	if _ids.is_empty() or n < _due_all:
		return
	var resync: bool = n < prev or n - prev > 1 \
		or (_direct and not is_same(_store, _player._effects))
	if resync:
		_sync_all(n)
		return
	_run_due(n)
	_due_all = n + 1
