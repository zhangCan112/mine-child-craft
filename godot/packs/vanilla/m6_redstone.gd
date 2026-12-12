extends RefCounted

const _LEVER := &"minecraft:lever"
const _POWERED_KEY := &"powered"

static func on_use_block(pos: Vector3i, state: McBlockState, player: McPlayer,
		tool: McStack, prev: Callable) -> bool:
	if prev.is_valid() and bool(prev.call(pos, state, player, tool)):
		return true
	if state == null or state.is_air() or Mc.world == null:
		return false
	if state.def_id != _LEVER:
		return false
	var powered := not bool(state.get_prop(_POWERED_KEY))
	Mc.world.edit(pos, state.with({_POWERED_KEY: powered}), &"pack")
	var data := Mc.world.get_block_data(pos)
	data["powered"] = powered
	Mc.world.set_block_data(pos, data)
	return true
