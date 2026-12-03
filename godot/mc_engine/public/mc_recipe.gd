## mc_recipe.gd — public
## 职责：配方定义数据载体（纯数据，零脚本；kind 四值，见 engine-api §4.2 / §3.13）
## interface: 10 个 @export 字段（engine-api §3.13 fields 全集，名与类型精确）
## 依赖: 无（extends Resource）
## 可测性: 零 Node·零 SceneTree；经 packs/trial .tres 与 McRecipes.match 验证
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
