## mc.gd — public 门面（唯一 autoload）
## 职责：按加载序创建并持有全部引擎服务，对应用暴露统一入口 Mc
## interface: 属性 blocks/items/recipes/packs（W1+ 扩充）；version() -> String
## 依赖: 各服务类（McBlocks/McItems/McRecipes/McPacks）；Godot 4.7.2 不允许 class_name 与同名 autoload 并存，故本文件无 class_name
## 可测性: 需 autoload 场景，headless GUT 验证 boot 行（tests/gate/test_t3_zero_pack）
## 禁止事项: 禁止在本文件写玩法逻辑；禁止应用绕过 Mc 直接访问服务类；禁止把服务注册成独立 autoload
extends Node

# 加载序（完整目标序 W1+ 逐个加）：
# events → hooks → clock → blocks → items → recipes → entities → world → save → hud → audio → input → packs → game

var blocks: McBlocks
var items: McItems
var recipes: McRecipes
var packs: McPacks

var _created: Array[Node] = []


func _ready() -> void:
	blocks = McBlocks.new()
	blocks.name = "Blocks"
	add_child(blocks)
	_created.append(blocks)

	items = McItems.new()
	items.name = "Items"
	add_child(items)
	_created.append(items)

	recipes = McRecipes.new()
	recipes.name = "Recipes"
	add_child(recipes)
	_created.append(recipes)

	packs = McPacks.new()
	packs.name = "Packs"
	add_child(packs)
	_created.append(packs)

	# W1+ 逐个加：events/hooks/clock/entities/world/save/hud/audio/input/game


func version() -> String:
	return "0.1.2"


func _exit_tree() -> void:
	for i in range(_created.size() - 1, -1, -1):
		var c: Node = _created[i]
		if is_instance_valid(c):
			c.queue_free()
	_created.clear()
