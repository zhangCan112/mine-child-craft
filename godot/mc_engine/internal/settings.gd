extends RefCounted

signal changed

const _PATH := "user://mc/settings.cfg"
const _SECTION := "mc"

static var _shared: RefCounted = null

var _values: Dictionary = {
	"gui_scale": 0,
	"view_distance": 0,
	"volume_master": 1.0,
	"volume_music": 1.0,
	"volume_sfx": 1.0,
	"volume_voice": 1.0,
	"skin": "",
	"resolution": "",
	"touch_classic_tap": false,
}
var _dirty := false

static func shared() -> RefCounted:
	if _shared == null:
		_shared = load("res://mc_engine/internal/settings.gd").new()
	return _shared

static func load() -> void:
	var cf := ConfigFile.new()
	if cf.load(_PATH) != OK:
		return
	for key: String in shared()._values.keys():
		if cf.has_section_key(_SECTION, key):
			shared()._values[key] = cf.get_value(_SECTION, key)

static func save() -> void:
	var s: RefCounted = shared()
	if not s._dirty:
		return
	s._dirty = false
	DirAccess.make_dir_recursive_absolute("user://mc")
	var cf := ConfigFile.new()
	for key: String in s._values.keys():
		cf.set_value(_SECTION, key, s._values[key])
	cf.save(_PATH)

static func gui_scale() -> int:
	return int(shared()._values["gui_scale"])

static func view_distance() -> int:
	return int(shared()._values["view_distance"])

static func volume_master() -> float:
	return float(shared()._values.get("volume_master", 1.0))

static func volume_music() -> float:
	return float(shared()._values.get("volume_music", 1.0))

static func volume_sfx() -> float:
	return float(shared()._values.get("volume_sfx", 1.0))

static func volume_voice() -> float:
	return float(shared()._values.get("volume_voice", 1.0))

static func skin() -> String:
	return String(shared()._values["skin"])

static func resolution() -> String:
	return String(shared()._values["resolution"])

static func touch_classic_tap() -> bool:
	return bool(shared()._values["touch_classic_tap"])

static func set_key(key: String, value: Variant) -> void:
	if not shared()._values.has(key):
		push_warning("Settings.set_key：未知键 %s，忽略" % key)
		return
	shared()._values[key] = value
	shared()._dirty = true
	shared().changed.emit()
