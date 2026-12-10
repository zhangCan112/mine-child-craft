extends McPack

var _use_handle: int = -1
var _rule_handle: int = -1

func _setup() -> void:
	_use_handle = Mc.hooks.set_hook(&"use_block",
		func(_pos: Vector3i, state: McBlockState, _player: McPlayer, _tool: McStack) -> bool:
			return state != null and state.def_id == &"trial:test_block")
	var prev := Mc.hooks.get_hook(&"rule")
	_rule_handle = Mc.hooks.set_hook(&"rule",
		func(name: StringName, default: Variant) -> Variant:
			if name == &"trial_speed":
				return 2.0
			return prev.call(name, default) if prev.is_valid() else default)
	Mc.hud.register_skin(load("res://packs/trial/hud/skin.tres") as McHudSkin)

func _teardown() -> void:
	if _use_handle >= 0:
		Mc.hooks.reset(_use_handle)
		_use_handle = -1
	if _rule_handle >= 0:
		Mc.hooks.reset(_rule_handle)
		_rule_handle = -1
