## mc_ray_hit.gd — public
## 职责：射线命中结果值类型（engine-api §3.10）
## interface: position / normal / block_pos / block / entity / is_fluid / hit_kind
## 依赖: McBlockState
## 可测性: 纯值类型，GUT 直接构造断言
## 禁止事项: 不携带引擎内部类型；缺省命中即 hit_kind = &"none"
class_name McRayHit
extends RefCounted

var position: Vector3 = Vector3.ZERO
var normal: Vector3 = Vector3.ZERO
var block_pos: Vector3i = Vector3i.ZERO
var block: McBlockState = null
var entity: Node = null
var is_fluid: bool = false
var hit_kind: StringName = &"none"
