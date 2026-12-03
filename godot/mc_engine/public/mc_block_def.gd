## mc_block_def.gd — public
## 职责：方块定义数据载体（纯声明值，零行为），包经 .tres 提供引擎消费
## interface: 19 个 @export 字段（engine-api §3.13 fields 全集，名与类型精确）
## 依赖: 无（extends Resource）
## 可测性: 零 Node·零 SceneTree；经 packs/trial .tres 与 tests/gate/test_t4 加载验证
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
