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
@export var spawn_group: Vector2i = Vector2i(1, 1)
