class_name McItemDef
extends Resource

@export var id: StringName = &""
@export var max_stack: int = 64
@export var food: Vector2 = Vector2.ZERO
@export var tool: Dictionary = {}
@export var durability: int = 0
@export var visual: PackedScene = null
@export var tags: Array[StringName] = []
@export var place_block: StringName = &""
@export var icon: Texture2D = null
