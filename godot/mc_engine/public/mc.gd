extends Node

const _WorldScene := preload("res://mc_engine/public/mc_world.tscn")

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
	_entities = McEntities.new()
	_entities.name = "Entities"
	add_child(_entities)
	_created.append(_entities)
	_packs = McPacks.new()
	_packs.name = "Packs"
	add_child(_packs)
	_created.append(_packs)
	_world = _WorldScene.instantiate() as McWorld
	_world.name = "World"
	add_child(_world)
	_created.append(_world)
	_save = McSave.new()
	_save.name = "Save"
	add_child(_save)
	_created.append(_save)
	_hud = McHUD.new()
	_hud.name = "Hud"
	add_child(_hud)
	_created.append(_hud)
	_save.register_fragment(&"mc:containers", _world._containers_save, _world._containers_load)
	_save.register_fragment(&"mc:layer_entities", _entities._layer_entities_save,
		_entities._layer_entities_load)
	_audio = McAudio.new()
	_audio.name = "Audio"
	add_child(_audio)
	_created.append(_audio)
	_input = McInput.new()
	_input.name = "Input"
	add_child(_input)
	_created.append(_input)
	_game = McGame.new()
	_game.name = "Game"
	add_child(_game)
	_created.append(_game)

func version() -> String:
	return McPacks.API_VERSION

func _exit_tree() -> void:
	for i in range(_created.size() - 1, -1, -1):
		var c: Node = _created[i]
		if is_instance_valid(c):
			remove_child(c)
			c.free()
	_created.clear()
