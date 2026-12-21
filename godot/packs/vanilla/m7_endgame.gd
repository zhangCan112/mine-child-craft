extends RefCounted

const _Stack := preload("res://mc_engine/public/mc_stack.gd")

const _FRAME := &"minecraft:end_portal_frame"
const _EYE := &"minecraft:ender_eye"

static func on_pillager_spawned(e: McEntity) -> void:
	if e == null or bool(e.data.get("raider", false)) or e.data.has("captain"):
		return
	var cb := Mc.hooks.get_hook(&"rule")
	if not cb.is_valid():
		return
	var chance := float(cb.call(&"raid_captain_chance", 0.0))
	if chance > 0.0 and e.rng.randf() < chance:
		e.data["captain"] = true

static func on_entity_died(entity: McEntity) -> void:
	if entity == null or not bool(entity.data.get("captain", false)):
		return
	var by: Variant = entity.data.get("hurt_by", null)
	if not is_instance_valid(by) or not (by is McPlayer):
		return
	var cb := Mc.hooks.get_hook(&"rule")
	if not cb.is_valid():
		return
	var effect := StringName(String(cb.call(&"raid_bad_omen_effect", "")))
	var ticks := int(cb.call(&"raid_bad_omen_ticks", 0))
	if effect != &"" and ticks > 0:
		(by as McPlayer).add_effect(effect, ticks, 0)

static func on_use_block(pos: Vector3i, state: McBlockState, player: McPlayer,
		tool: McStack, prev: Callable) -> bool:
	if prev.is_valid() and bool(prev.call(pos, state, player, tool)):
		return true
	if state == null or state.is_air() or Mc.world == null or player == null:
		return false
	if state.def_id == _FRAME and state.get_prop(&"eye") == false \
			and tool != null and not tool.is_empty() and tool.item_id == _EYE:
		return _insert_eye(pos, state, player, tool)
	return false

static func _insert_eye(pos: Vector3i, state: McBlockState, player: McPlayer, tool: McStack) -> bool:
	if not Mc.world.edit(pos, state.with({&"eye": true}), &"pack"):
		return false
	var data := Mc.world.get_block_data(pos)
	data["eye"] = true
	Mc.world.set_block_data(pos, data)
	if tool.count > 1:
		player.inventory.set_slot(player.selected_slot, tool.with_count(tool.count - 1))
	else:
		player.inventory.set_slot(player.selected_slot, _Stack.new())
	return true
