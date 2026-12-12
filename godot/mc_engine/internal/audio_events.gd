extends RefCounted

func attach() -> void:
	Mc.events.on(&"block_broken", _on_block_broken)
	Mc.events.on(&"block_edited", _on_block_edited)
	Mc.events.on(&"explosion", _on_explosion)
	Mc.events.on(&"entity_hurt", _on_entity_hurt)
	Mc.events.on(&"entity_died", _on_entity_died)
	Mc.events.on(&"item_picked_up", _on_item_picked_up)
	Mc.events.on(&"item_broke", _on_item_broke)
	Mc.events.on(&"player_died", _on_player_died)

func detach() -> void:
	Mc.events.off_all(self)

func _on_block_broken(pos: Vector3i, state: McBlockState, _player) -> void:
	var at := Vector3(pos) + Vector3(0.5, 0.5, 0.5)
	Mc.audio.play(StringName("dig." + String(_group_of(state))), at)

func _on_block_edited(pos: Vector3i, _old: McBlockState, new_st: McBlockState, cause: StringName) -> void:
	if cause != &"player_place" or new_st == null or new_st.is_air():
		return
	var at := Vector3(pos) + Vector3(0.5, 0.5, 0.5)
	Mc.audio.play(StringName("place." + String(_group_of(new_st))), at)

func _on_explosion(center: Vector3, _power: float) -> void:
	Mc.audio.play(&"entity.generic.explode", center)

func _on_entity_hurt(entity: McEntity, _amount: float, _source: Dictionary) -> void:
	Mc.audio.play(&"entity.generic.hurt", _pos_of(entity))

func _on_entity_died(entity: McEntity, _cause: StringName) -> void:
	Mc.audio.play(&"entity.generic.death", _pos_of(entity))

func _on_item_picked_up(player, _stack: McStack) -> void:
	Mc.audio.play(&"entity.item.pickup", _pos_of(player))

func _on_item_broke(player, _item_id: StringName) -> void:
	Mc.audio.play(&"entity.item.break", _pos_of(player))

func _on_player_died(player) -> void:
	Mc.audio.play(&"entity.player.death", _pos_of(player))

func _pos_of(n: Variant) -> Vector3:
	if n is Node3D and is_instance_valid(n):
		return (n as Node3D).global_position
	return Vector3.INF

func _group_of(state: McBlockState) -> StringName:
	var grp := &"stone"
	if state != null:
		var d := state.def()
		if d != null and d.sound_group != &"":
			grp = d.sound_group
	return grp
