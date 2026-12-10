class_name McBlockDef
extends Resource

@export var id: StringName = &""
@export var properties: Dictionary = {}
@export var tags: Array[StringName] = []
@export var hardness: float = 0
@export var blast_resistance: float = 0
@export var light_opacity: int = 15
@export var light_emission: int = 0
@export var light_emission_lit: int = -1
@export var is_fluid: bool = false
@export var is_replaceable: bool = false
@export var support: StringName = &"none"
@export var hitbox: String = "full"
@export var render_kind: StringName = &"cube"
@export var visual: PackedScene = null
@export var variants: Array[Dictionary] = []
@export var tint: bool = false
@export var inventory_size: int = 0
@export var screen: StringName = &""
@export var sound_group: StringName = &"stone"

@export var cull_self: bool = true
