## ray_merge.gd — internal
## 职责：方块 4.5 球 + 实体 3.0 圆柱两射线取近纯函数（McPlayer.look_target 的算法，W2-03 接入）
## interface: static merge(block_hit: McRayHit, entity_hit: McRayHit, reach_block: float, reach_entity: float, from: Vector3) -> McRayHit
## 依赖: McRayHit（public 值类型）
## 可测性: 纯函数，直接构造 McRayHit 断言（tests/unit/test_ray_merge.gd）
## 禁止事项: 公开签名不出现本类型名；合并不改 hit_kind 来源标记
extends RefCounted


# 方块按球形距离 ≤ reach_block 过滤；实体按水平（圆柱）距离 ≤ reach_entity 过滤；取 position 距 from 近者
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
