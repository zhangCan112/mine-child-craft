class_name McRayHit
extends RefCounted

var position: Vector3 = Vector3.ZERO
var normal: Vector3 = Vector3.ZERO
var block_pos: Vector3i = Vector3i.ZERO
var block: McBlockState = null
var entity: Node = null
var is_fluid: bool = false
var hit_kind: StringName = &"none"
