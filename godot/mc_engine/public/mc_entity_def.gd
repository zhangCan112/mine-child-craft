## mc_entity_def.gd — public
## 职责：实体定义数据载体（纯声明值，13 个 @export 字段按 engine-api §3.13 顺序与名）
## interface: id / kind / physics_kind / category / max_health / move_speed / follow_range / hitbox / goals / visual / loot / burns_in_daylight / despawns
## 依赖: 无（extends Resource）
## 可测性: 零 Node·零 SceneTree；GUT 直接构造断言（tests/unit/test_entities_raycast.gd）
## 禁止事项: 字段数固定 13（T1 登记表）；kind ∈ mob/item/xp_orb/projectile/falling_block/tnt；physics_kind ∈ character/flyer/ballistic/static
class_name McEntityDef
extends Resource

@export var id: StringName = &""
@export var kind: StringName = &"mob"
@export var physics_kind: StringName = &"character"
@export var category: StringName = &"misc"
@export var max_health: float = 1.0
@export var move_speed: float = 0
@export var follow_range: float = 16
@export var hitbox: Vector2 = Vector2(0.5, 0.5)
@export var goals: Array[Dictionary] = []
@export var visual: PackedScene = null
@export var loot: Array[Dictionary] = []
@export var burns_in_daylight: bool = false
@export var despawns: bool = false
