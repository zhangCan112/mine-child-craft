## mc_item_def.gd — public
## 职责：物品定义数据载体（纯声明值，零行为），包经 .tres 提供引擎消费
## interface: 9 个 @export 字段（engine-api §3.13 fields 全集，名与类型精确；icon = W3-04 HUD 图标）
## 依赖: 无（extends Resource）
## 可测性: 零 Node·零 SceneTree；经注册表与 tests/gate/test_t4 间接验证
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
