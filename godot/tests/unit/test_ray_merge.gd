extends GutTest

const RayMerge := preload("res://mc_engine/internal/ray_merge.gd")

const FROM := Vector3(0.5, 1.62, 0.5)
const REACH_BLOCK := 4.5
const REACH_ENTITY := 3.0

func _hit(kind: StringName, offset: Vector3) -> McRayHit:
	var h := McRayHit.new()
	h.hit_kind = kind
	h.position = FROM + offset
	return h

func test_block_reach() -> void:
	var near := RayMerge.merge(_hit(&"block", Vector3(4.4, 0, 0)), null, REACH_BLOCK, REACH_ENTITY, FROM)
	assert_eq(near.hit_kind, &"block", "方块 4.4 ≤ 4.5 命中")
	var far := RayMerge.merge(_hit(&"block", Vector3(4.6, 0, 0)), null, REACH_BLOCK, REACH_ENTITY, FROM)
	assert_eq(far.hit_kind, &"none", "方块 4.6 > 4.5 → none")

func test_entity_cylinder() -> void:
	var near := RayMerge.merge(null, _hit(&"entity", Vector3(2.9, 0.5, 0)), REACH_BLOCK, REACH_ENTITY, FROM)
	assert_eq(near.hit_kind, &"entity", "实体水平 2.9 ≤ 3.0 命中")
	var far := RayMerge.merge(null, _hit(&"entity", Vector3(3.1, 0.5, 0)), REACH_BLOCK, REACH_ENTITY, FROM)
	assert_eq(far.hit_kind, &"none", "实体水平 3.1 > 3.0 → none")

func test_entity_vertical() -> void:
	var res := RayMerge.merge(null, _hit(&"entity", Vector3(0, 5, 0)), REACH_BLOCK, REACH_ENTITY, FROM)
	assert_eq(res.hit_kind, &"entity", "垂直差 5 仍命中（圆柱）")

func test_take_nearest() -> void:
	var block := _hit(&"block", Vector3(4.4, 0, 0))
	var entity := _hit(&"entity", Vector3(2.9, 0, 0))
	var res := RayMerge.merge(block, entity, REACH_BLOCK, REACH_ENTITY, FROM)
	assert_eq(res, entity, "取近者（实体 2.9 < 方块 4.4）")
	assert_eq(res.hit_kind, &"entity", "hit_kind 保留来源 entity")
	var res2 := RayMerge.merge(_hit(&"block", Vector3(1.0, 0, 0)), _hit(&"entity", Vector3(2.9, 0, 0)), REACH_BLOCK, REACH_ENTITY, FROM)
	assert_eq(res2.hit_kind, &"block", "hit_kind 保留来源 block")

func test_both_empty() -> void:
	var res := RayMerge.merge(null, null, REACH_BLOCK, REACH_ENTITY, FROM)
	assert_eq(res.hit_kind, &"none", "皆空 → none")
