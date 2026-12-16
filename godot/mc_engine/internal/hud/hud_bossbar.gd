extends "res://mc_engine/internal/hud/hud_resident.gd"

const _HudText := preload("res://mc_engine/internal/hud_text.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const _RAID_NAME := "袭击"

@export var tex_background: Texture2D = null
@export var tex_progress: Texture2D = null
@export var tex_raid_background: Texture2D = null
@export var tex_raid_progress: Texture2D = null

@onready var _label: Label = $Title

var _bg: Control = null
var _fg: Control = null
var _title: String = ""
var _ratio: float = 1.0
var _raid: bool = false
var _raid_peak: int = 0
var _bosses: Dictionary = {}
var _watch: Array[McEntity] = []
var _watch_boss: Array[bool] = []
var _watch_name: Array[String] = []
var _watch_hp := PackedFloat64Array()
var _boss_n: int = 0
var _dirty: bool = true
var _rect := Rect2()
var _text_rect := Rect2()
var _bar_size := Vector2.ZERO
var _shown_ratio: float = float(-1)
var _shown_raid: bool = false
var _names: Dictionary = {}

func _build() -> void:
	_bg = _layer(tex_background, Color(0, 0, 0, 0.5))
	_fg = _layer(tex_progress, Color(0.5, 0.5, 1))
	add_child(_bg)
	add_child(_fg)
	move_child(_label, -1)
	Mc.clock.tick.connect(_on_tick)
	if Mc.entities != null:
		Mc.entities.child_entered_tree.connect(_mark_dirty)
		Mc.entities.child_exiting_tree.connect(_mark_dirty)
	visible = false

func _notification(what: int) -> void:
	if what == NOTIFICATION_TRANSLATION_CHANGED:
		_names.clear()
		_dirty = true

func _wire(_pl) -> void:
	pass

func _refresh(_p: Variant = null) -> void:
	_on_tick(0)

func _mark_dirty(_n: Node = null) -> void:
	_dirty = true

static func boss_ids() -> Dictionary:
	var out: Dictionary = {}
	var v: Variant = _Rule.value(&"bosses")
	if v is Dictionary:
		for k: Variant in (v as Dictionary).keys():
			var d: Variant = (v as Dictionary)[k]
			if d is Dictionary:
				var id := StringName(String((d as Dictionary).get("def", "")))
				if id != &"":
					out[id] = String(k)
	return out

static func max_health_of(ent: McEntity) -> float:
	var v: Variant = ent.data.get("max_health", 0)
	if (v is float or v is int) and float(v) > float(0):
		return float(v)
	return ent.def.max_health if ent.def != null else 1.0

static func is_raider(ent: McEntity) -> bool:
	return ent != null and is_instance_valid(ent) and ent.health > float(0) \
		and bool(ent.data.get("raider", false))

func _name_of(id: StringName) -> String:
	var cached: Variant = _names.get(id, null)
	if cached is String:
		return cached
	var out := _HudText.entity_name(id)
	_names[id] = out
	return out

func _rescan() -> void:
	_dirty = false
	_bosses = boss_ids()
	_watch.clear()
	_watch_boss.clear()
	_watch_name.clear()
	_watch_hp.clear()
	_boss_n = 0
	for ent_v: Variant in Mc.entities.all():
		if ent_v == null or not is_instance_valid(ent_v):
			continue
		var ent := ent_v as McEntity
		if ent == null or ent.def == null:
			continue
		var boss := _bosses.has(ent.def.id)
		if boss or bool(ent.data.get("raider", false)):
			_watch.append(ent)
			_watch_boss.append(boss)
			_watch_name.append(_name_of(ent.def.id) if boss else "")
			_watch_hp.append(ent._health)
			if boss:
				_boss_n += 1

func _evaluate() -> void:
	var best: McEntity = null
	var best_i := -1
	var best_d := INF
	var raiders := 0
	var many: bool = _boss_n > 1
	var at: Vector3 = _player.global_position if many and _player != null else Vector3.ZERO
	var gone := false
	for i in range(_watch.size()):
		var ent: McEntity = _watch[i]
		if not is_instance_valid(ent) or ent.is_queued_for_deletion() or ent.def == null:
			gone = true
			continue
		var hp: float = ent._health
		_watch_hp[i] = hp
		if hp <= 0:
			continue
		if _watch_boss[i]:
			if not many:
				best = ent
				best_i = i
			else:
				var d: float = ent.global_position.distance_to(at)
				if d < best_d:
					best_d = d
					best = ent
					best_i = i
		else:
			raiders += 1
	if gone:
		_dirty = true
	if best != null:
		var mv: Variant = best.data.get("max_health", 0)
		var mh: float = float(mv) if (mv is float or mv is int) and float(mv) > 0 \
			else (best.def.max_health if best.def != null else 1.0)
		_present(_watch_name[best_i], false, clampf(best._health / mh, 0, 1.0))
		return
	if raiders <= 0:
		_raid_peak = 0
		if _raid or _title != "":
			_raid = false
			_title = ""
			_apply()
		return
	_raid_peak = maxi(_raid_peak, raiders)
	_present("%s %d/%d" % [_RAID_NAME, raiders, _raid_peak], true,
		clampf(float(raiders) / float(_raid_peak), 0, 1.0))

func _present(title: String, raid: bool, ratio: float) -> void:
	_ratio = ratio
	if title != _title or raid != _shown_raid:
		_raid = raid
		_title = title
		_apply()
	elif _ratio != _shown_ratio:
		_shown_ratio = _ratio
		_fg.size = Vector2(_bar_size.x * _ratio, _bar_size.y)

func _apply() -> void:
	visible = _title != ""
	_label.text = _title
	var bg_tex := tex_raid_background if _raid else tex_background
	var fg_tex := tex_raid_progress if _raid else tex_progress
	if _bg is TextureRect:
		(_bg as TextureRect).texture = bg_tex
	if _fg is TextureRect:
		(_fg as TextureRect).texture = fg_tex
	_shown_raid = _raid
	_layout()

func _layout() -> void:
	var c := _canvas()
	var r := _Layout.touch_bossbar_rect(c) if touch_layout else _Layout.bossbar_rect(c)
	_bar_size = r.size
	if _rect != r:
		_rect = r
		_bg.position = r.position
		_bg.size = r.size
		_fg.position = r.position
	var tr := _Layout.touch_bossbar_text_rect(c) if touch_layout else _Layout.bossbar_text_rect(c)
	if _text_rect != tr:
		_text_rect = tr
		_label.position = tr.position
		_label.size = tr.size
	_label.visible = not touch_layout
	_shown_ratio = _ratio
	_fg.size = Vector2(r.size.x * _ratio, r.size.y)

func _on_tick(_n: int) -> void:
	if _player == null:
		return
	if _dirty:
		_rescan()
		_evaluate()
		return
	if _boss_n > 1:
		_evaluate()
		return
	for i in range(_watch.size()):
		var ent: McEntity = _watch[i]
		if not is_instance_valid(ent) or ent._health != _watch_hp[i]:
			_evaluate()
			return
