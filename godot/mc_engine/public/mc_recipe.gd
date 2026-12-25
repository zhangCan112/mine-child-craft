class_name McRecipe
extends Resource

@export var kind: StringName = &"CRAFT_SHAPED"
@export var pattern: PackedStringArray = []
@export var key: Dictionary = {}
@export var ingredients: Array[StringName] = []
@export var result_id: StringName = &""
@export var result_count: int = 1
@export var input: StringName = &""
@export var xp: float = 0
@export var burn_ticks: int = 0
@export var cook_ticks: int = 0
