## settings.gd — internal
## 职责：用户设置读写（user://mc/settings.cfg，ConfigFile）——gui_scale / view_distance / volume_master /
## interface: static load / save / gui_scale / view_distance / volume_master / skin / resolution / touch_classic_tap / set_key（static 单例，无 class_name；W4-03 设置页经 set_key 写）
##   set_key（static 单例，无 class_name；W4-03 设置页经 set_key 写）
## 依赖: 无（ConfigFile；McHUD._ready 调 Settings.load()）
## 可测性: headless 可读写 user://；tests/unit/test_hud_components.gd 夹具清理 settings.cfg
## 禁止事项: 不做设置 UI（W4-03）；不阻塞主线程；未知键忽略
## 详情：gui_scale 0 = 自动（1–4）；view_distance 0 = 缺省；resolution "" = 未改
extends RefCounted

signal changed

const _PATH := "user://mc/settings.cfg"
const _SECTION := "mc"

static var _shared: RefCounted = null

# 键 → 缺省（0 = 自动 / 缺省语义，见各键注释）
var _values: Dictionary = {
	"gui_scale": 0,
	"view_distance": 0,
	"volume_master": 1.0,
	"skin": "",
	"resolution": "",
	"touch_classic_tap": false,
}
var _dirty := false


static func shared() -> RefCounted:
	if _shared == null:
		_shared = load("res://mc_engine/internal/settings.gd").new()
	return _shared


# 读盘（文件缺 / 键缺 → 保持缺省）；McHUD._ready 调
static func load() -> void:
	var cf := ConfigFile.new()
	if cf.load(_PATH) != OK:
		return
	for key: String in shared()._values.keys():
		if cf.has_section_key(_SECTION, key):
			shared()._values[key] = cf.get_value(_SECTION, key)


# 写盘：仅置脏后（首次改才写）；无改动为空操作；user://mc 目录缺失时先建（实测 ConfigFile.save
# 不建父目录，静默失败 → settings.cfg 缺失）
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
	return float(shared()._values["volume_master"])


static func skin() -> String:
	return String(shared()._values["skin"])


static func resolution() -> String:
	return String(shared()._values["resolution"])


# 票 W10-02：触屏经典模式（点按 = 攻击 / 长按 = 使用；规格 §6.3 "模式可切"）；设置页开关归 W10-03
static func touch_classic_tap() -> bool:
	return bool(shared()._values["touch_classic_tap"])


# 写键（白名单内才收）：置脏 + changed（hud_root 重排 / W4-03 应用设置）；不自动写盘
static func set_key(key: String, value: Variant) -> void:
	if not shared()._values.has(key):
		push_warning("Settings.set_key：未知键 %s，忽略" % key)
		return
	shared()._values[key] = value
	shared()._dirty = true
	shared().changed.emit()
