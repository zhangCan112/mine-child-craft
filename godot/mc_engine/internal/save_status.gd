extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

static var _toast_tick: int = 0
static var _toast_shown: bool = false
static var _enter_failed_slot: int = -1

static func reset() -> void:
	_toast_tick = 0
	_toast_shown = false
	_enter_failed_slot = -1

static func retry_ticks() -> int:
	return maxi(1, int(_Rule.value(&"save_retry_ticks")))

static func save_failed(kind: StringName, slot: int) -> void:
	if Mc.events != null:
		Mc.events.emit(&"mc:save_failed", [slot, kind])
	if Mc.hud == null or Mc.clock == null:
		return
	if _toast_shown and absi(Mc.clock.tick_count - _toast_tick) < retry_ticks():
		return
	_toast_shown = true
	_toast_tick = Mc.clock.tick_count
	Mc.hud.toast(_text(&"save_failed_message",
		"Save failed! The world is still open, please try again."), 5.0)

static func enter_failed(slot: int) -> void:
	_enter_failed_slot = slot

static func take_enter_failed() -> int:
	var slot := _enter_failed_slot
	_enter_failed_slot = -1
	return slot

static func enter_failed_text() -> String:
	return _text(&"save_enter_failed_message",
		"This save could not be read. Nothing was changed.")

static func damaged_label() -> String:
	return _text(&"save_damaged_label", "Damaged")

static func _text(key: StringName, fallback: String) -> String:
	var text := String(_Rule.value(key))
	return text if text != "" else fallback
