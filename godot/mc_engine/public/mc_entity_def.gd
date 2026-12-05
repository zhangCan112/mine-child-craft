## mc_entity_def.gd — public
## 职责：实体定义数据载体（纯声明值，@export 字段按 engine-api §3.13 顺序与名；W7-02 加 spawn_group → 14 字段）
## interface: id / kind / physics_kind / category / max_health / move_speed / follow_range / hitbox / goals / visual / loot / burns_in_daylight / despawns / spawn_group
## 依赖: 无（extends Resource）
## 可测性: 零 Node·零 SceneTree；GUT 直接构造断言（tests/unit/test_entities_raycast.gd）
## 禁止事项: kind ∈ mob/item/xp_orb/projectile/falling_block/tnt；physics_kind ∈ character/flyer/ballistic/static；
##   goals = [{goal: McGoal 子资源（模板，spawn 时按脚本复制）, priority: int 小者先}]（票 W7-02 契约 6）；
##   spawn_group = 群体大小 min–max（Vector2i，零包缺省 (1,1) 非原版数）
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
@export var goals: Array[Dictionary] = []  # 元素 {goal: McGoal 模板子资源, priority: int}
@export var visual: PackedScene = null
@export var loot: Array[Dictionary] = []
@export var burns_in_daylight: bool = false
@export var despawns: bool = false
@export var spawn_group: Vector2i = Vector2i(1, 1)  # 群体大小 min–max（W7-05 刷怪引擎读）
