## mc.gd — public 门面（唯一 autoload）
## 职责：按加载序创建并持有全部引擎服务，对应用暴露统一入口 Mc
## interface: 属性 blocks/items/recipes/packs（W1+ 扩充）；version() -> String
## 依赖: 各服务类（McBlocks/McItems/McRecipes/McPacks）；Godot 4.7.2 不允许 class_name 与同名 autoload 并存，故本文件无 class_name
## 可测性: 需 autoload 场景，headless GUT 验证 boot 行（tests/gate/test_t3_zero_pack）
## 禁止事项: 禁止在本文件写玩法逻辑；禁止应用绕过 Mc 直接访问服务类；禁止把服务注册成独立 autoload
extends Node

# 加载序（完整目标序 W1+ 逐个加）：
# events → hooks → clock → blocks → items → recipes → entities → world → save → hud → audio → input → packs → game

var _blocks: McBlocks
var _items: McItems
var _recipes: McRecipes
var _packs: McPacks
var _world: McWorld

# R4：门面 14 属性为 getter-only 只读属性（外部赋值即编译错误）；W0 实现 4 个子集
var blocks: McBlocks:
	get:
		return _blocks
var items: McItems:
	get:
		return _items
var recipes: McRecipes:
	get:
		return _recipes
var world: McWorld:
	get:
		return _world
var packs: McPacks:
	get:
		return _packs

var _created: Array[Node] = []


func _ready() -> void:
	_blocks = McBlocks.new()
	_blocks.name = "Blocks"
	add_child(_blocks)
	_created.append(_blocks)

	_items = McItems.new()
	_items.name = "Items"
	add_child(_items)
	_created.append(_items)

	_recipes = McRecipes.new()
	_recipes.name = "Recipes"
	add_child(_recipes)
	_created.append(_recipes)

	_packs = McPacks.new()
	_packs.name = "Packs"
	add_child(_packs)
	_created.append(_packs)

	_world = McWorld.new()
	_world.name = "World"
	add_child(_world)
	_created.append(_world)

	# W1+ 逐个加：events/hooks/clock/entities/world/save/hud/audio/input/game


func version() -> String:
	# R1：单一真源 = McPacks.API_VERSION（API 版本 "0.1"，文档修订号只留在 api_registry.json.version）
	return McPacks.API_VERSION


func _exit_tree() -> void:
	# S13：退出时父节点级联即将释放子节点，queue_free 的帧末队列序不可靠 → 显式逆序 free
	for i in range(_created.size() - 1, -1, -1):
		var c: Node = _created[i]
		if is_instance_valid(c):
			remove_child(c)
			c.free()
	_created.clear()
