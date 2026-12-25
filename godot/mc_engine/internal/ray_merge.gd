extends RefCounted

static func merge(block_hit: McRayHit, entity_hit: McRayHit, reach_block: float, reach_entity: float, from: Vector3) -> McRayHit:
	var b_ok := false
	if block_hit != null and block_hit.hit_kind != &"none":
		b_ok = block_hit.position.distance_to(from) <= reach_block
	var e_ok := false
	if entity_hit != null and entity_hit.hit_kind != &"none":
		var d := entity_hit.position - from
		e_ok = Vector2(d.x, d.z).length() <= reach_entity
	if not b_ok and not e_ok:
		var none := McRayHit.new()
		none.hit_kind = &"none"
		return none
	if b_ok and e_ok:
		if block_hit.position.distance_to(from) <= entity_hit.position.distance_to(from):
			return block_hit
		return entity_hit
	if b_ok:
		return block_hit
	return entity_hit
