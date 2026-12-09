## mc.gd — public 门面（唯一 autoload）
## 职责：按加载序创建并持有全部引擎服务，对应用暴露统一入口 Mc；票 R3-03 C4：World 从 mc_world.tscn 实例化（含 WorldEnv 子场景），加载序不变
## interface: 属性 blocks/items/recipes/packs（W1+ 扩充）；version() -> String
## 依赖: 各服务类（McBlocks/McItems/McRecipes/McPacks）；Godot 4.7.2 不允许 class_name 与同名 autoload 并存，故本文件无 class_name
## 可测性: 需 autoload 场景，headless GUT 验证 boot 行（tests/gate/test_t3_zero_pack）
## 禁止事项: 禁止在本文件写玩法逻辑；禁止应用绕过 Mc 直接访问服务类；禁止把服务注册成独立 autoload
extends Node

const _WorldScene := preload("res://mc_engine/public/mc_world.tscn")  # 票 R3-03 C4

# 加载序：已实现 = events → hooks → clock → blocks → items → recipes → packs → world（W1-04 起）；
# W1+ 余下目标序：entities → save → hud → audio → input → game

var _events: McEvents
var _hooks: McHooks
var _clock: McClock
var _blocks: McBlocks
var _items: McItems
var _recipes: McRecipes
var _entities: McEntities
var _packs: McPacks
var _world: McWorld
var _save: McSave
var _hud: McHUD
var _audio: McAudio
var _input: McInput
var _game: McGame

# R4：门面 14 属性为 getter-only 只读属性（外部赋值即编译错误）；W0 实现 4 个子集
var events: McEvents:
	get:
		return _events
var hooks: McHooks:
	get:
		return _hooks
var clock: McClock:
	get:
		return _clock
var blocks: McBlocks:
	get:
		return _blocks
var items: McItems:
	get:
		return _items
var recipes: McRecipes:
	get:
		return _recipes
var entities: McEntities:
	get:
		return _entities
var world: McWorld:
	get:
		return _world
var save: McSave:
	get:
		return _save
var hud: McHUD:
	get:
		return _hud
var audio: McAudio:
	get:
		return _audio
var packs: McPacks:
	get:
		return _packs
var input: McInput:
	get:
		return _input
var game: McGame:
	get:
		return _game

var _created: Array[Node] = []


func _ready() -> void:
	# 加载序 = API §1 依赖序（票 W1-04：events → hooks → clock 先于 blocks）
	_events = McEvents.new()
	_events.name = "Events"
	add_child(_events)
	_created.append(_events)

	_hooks = McHooks.new()
	_hooks.name = "Hooks"
	add_child(_hooks)
	_created.append(_hooks)

	_clock = McClock.new()
	_clock.name = "Clock"
	add_child(_clock)
	_created.append(_clock)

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

	# 票 W2-02：加载序 ⑦ entities（早于 world——_ready 内不读 Mc.world）
	_entities = McEntities.new()
	_entities.name = "Entities"
	add_child(_entities)
	_created.append(_entities)

	_packs = McPacks.new()
	_packs.name = "Packs"
	add_child(_packs)
	_created.append(_packs)

	# 票 R3-03 C4（B+）：World 从场景实例化（mc_world.tscn：McWorld + WorldEnv 子场景）；加载序不变
	_world = _WorldScene.instantiate() as McWorld
	_world.name = "World"
	add_child(_world)
	_created.append(_world)

	# 票 W1-07：加载序 world 之后加 save（API §1：… → world → save → …）
	_save = McSave.new()
	_save.name = "Save"
	add_child(_save)
	_created.append(_save)

	# 票 W3-03：加载序 save 之后加 hud（API §1：… → save → hud → …）
	_hud = McHUD.new()
	_hud.name = "Hud"
	add_child(_hud)
	_created.append(_hud)

	# 票 W3-03 契约 2：容器存档片段在 Mc.save 创建后、首个世界开始前注册一次
	_save.register_fragment(&"mc:containers", _world._containers_save, _world._containers_load)

	# 票 W4-03 契约 4：加载序 hud 之后、input 之前加 audio（API §1：… → save → hud → audio → input …）
	_audio = McAudio.new()
	_audio.name = "Audio"
	add_child(_audio)
	_created.append(_audio)

	# 票 W2-03：加载序 input（API §1 相对序 entities → world → save → hud → audio → input → packs；缺的跳过）
	_input = McInput.new()
	_input.name = "Input"
	add_child(_input)
	_created.append(_input)

	# 票 W1-06：加载序 game 收尾（API §1：… → input → game；world 已在前）
	_game = McGame.new()
	_game.name = "Game"
	add_child(_game)
	_created.append(_game)

# 加载序全齐（API §1：events → hooks → clock → blocks → items → recipes → entities → packs →
# world → save → hud → audio → input → game）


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
