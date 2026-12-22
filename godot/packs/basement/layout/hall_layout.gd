extends RefCounted

const ORIGIN := Vector3i(-21, 54, -24)
const SIZE := Vector3i(44, 10, 50)
const AIR := ""
const BRICK := "minecraft:stone_bricks"
const BRICK_STAIRS := "minecraft:stone_brick_stairs"
const PLANKS := "minecraft:oak_planks"
const SLAB := "minecraft:oak_slab"
const OAK_STAIRS := "minecraft:oak_stairs"
const COBBLE := "minecraft:cobblestone"
const GLOW := "minecraft:glowstone"
const WHITE_WOOL := "minecraft:white_wool"
const YELLOW_WOOL := "minecraft:yellow_wool"
const TERRACOTTA := "minecraft:terracotta"
const RED_CARPET := "minecraft:red_carpet"
const COAL := "minecraft:coal_block"
const RED_BED := "minecraft:red_bed"
const YELLOW_BED := "minecraft:yellow_bed"
const BOOKSHELF := "minecraft:bookshelf"
const CRAFTING := "minecraft:crafting_table"
const SMOOTH_STONE := "minecraft:smooth_stone"
const FURNACE := "minecraft:furnace"
const CHEST := "minecraft:chest"
const TORCH := "minecraft:torch"
const NORTH := {}
const SOUTH := {"facing": "south"}
const WEST := {"facing": "west"}
const EAST := {"facing": "east"}
const STAIRS := 7

static var _cells := PackedByteArray()
static var _palette: Array = []
static var _codes: Dictionary = {}

static func build() -> Dictionary:
	if _cells.is_empty():
		_paint()
	return {
		"template": {"size": [SIZE.x, SIZE.y, SIZE.z], "cells": _cells, "palette": _palette},
		"name": "basement:hall", "origin": ORIGIN, "rot": 0, "mirror": "",
	}

static func _paint() -> void:
	_cells.resize(SIZE.x * SIZE.y * SIZE.z)
	_box(-21, 54, -17, 22, 61, 18, BRICK)
	_box(-19, 56, -15, 20, 60, 16, AIR)
	_box(-18, 55, -6, -7, 55, 6, PLANKS)
	for x in range(-3, 5):
		for z in range(-3, 5):
			_put(x, 55, z, WHITE_WOOL if (x + z) % 2 == 0 else TERRACOTTA)
	_box(-16, 56, -4, -9, 56, 4, RED_CARPET)
	_box(9, 56, -13, 13, 56, -7, RED_CARPET)
	_living_room()
	_bedroom()
	_study()
	_kitchen()
	for px in [-11, 12]:
		for pz in [-8, 0, 8]:
			_box(px, 56, pz, px, 60, pz, COBBLE)
	for lx in [-18, -12, -6, 0, 6, 12, 18]:
		for lz in [-13, -7, -1, 5, 11]:
			_put(lx, 61, lz, GLOW)
	_staircase(-1, 1, -18, -1, NORTH)
	_staircase(0, 1, 19, 1, SOUTH)

static func _living_room() -> void:
	_box(-19, 57, -3, -19, 57, 3, YELLOW_WOOL)
	_box(-18, 56, -3, -18, 56, 3, WHITE_WOOL)
	_box(-17, 57, 5, -13, 57, 5, YELLOW_WOOL)
	_box(-17, 56, 4, -13, 56, 4, WHITE_WOOL)
	_box(-14, 56, -1, -13, 56, 1, SLAB)
	_box(-8, 56, -1, -8, 56, 1, PLANKS)
	_box(-8, 57, -1, -8, 57, 1, COAL)

static func _bedroom() -> void:
	_bed(16, -12, RED_BED)
	_bed(16, -6, YELLOW_BED)
	for z in [-12, -6]:
		_put(14, 56, z, PLANKS)
		_put(14, 57, z, TORCH)
	_box(20, 56, -14, 20, 57, -6, PLANKS)

static func _bed(x: int, z: int, id: String) -> void:
	_put(x, 56, z, id, {"facing": "west", "half": "foot"})
	_put(x - 1, 56, z, id, {"facing": "west", "half": "head"})

static func _study() -> void:
	_box(-17, 56, -15, -12, 57, -15, BOOKSHELF)
	_box(-19, 56, -14, -19, 57, -11, BOOKSHELF)
	for x in [-16, -13]:
		_box(x, 56, -10, x + 1, 56, -10, PLANKS)
		_put(x, 57, -10, TORCH)
		_put(x + 1, 56, -9, OAK_STAIRS, SOUTH)
	_put(-9, 56, -14, CRAFTING)

static func _kitchen() -> void:
	_box(8, 56, 16, 18, 56, 16, SMOOTH_STONE)
	_put(10, 56, 16, FURNACE)
	_put(13, 56, 16, CRAFTING)
	_put(16, 56, 16, CHEST)
	_box(15, 56, 10, 17, 56, 12, PLANKS)
	_put(16, 56, 9, OAK_STAIRS, NORTH)
	_put(16, 56, 13, OAK_STAIRS, SOUTH)
	_put(14, 56, 11, OAK_STAIRS, WEST)
	_put(18, 56, 11, OAK_STAIRS, EAST)

static func _staircase(x0: int, x1: int, z_start: int, step: int, facing: Dictionary) -> void:
	var zw0: int = z_start - step
	var zw1: int = z_start - 2 * step
	_box(x0, 56, mini(zw0, zw1), x1, 60, maxi(zw0, zw1), AIR)
	for i in range(STAIRS):
		var z: int = z_start + step * i
		var y: int = 56 + i
		_box(x0, y, z, x1, y, z, BRICK_STAIRS, facing)
		if y - 1 >= 55:
			_box(x0, 55, z, x1, y - 1, z, BRICK)
		_box(x0, y + 1, z, x1, 63, z, AIR)
	var z_lo: int = mini(z_start, z_start + step * (STAIRS - 1))
	var z_hi: int = maxi(z_start, z_start + step * (STAIRS - 1))
	_box(x0 - 1, 56, z_lo, x0 - 1, 61, z_hi, BRICK)
	_box(x1 + 1, 56, z_lo, x1 + 1, 61, z_hi, BRICK)

static func _box(x0: int, y0: int, z0: int, x1: int, y1: int, z1: int, id: String,
		props: Dictionary = {}) -> void:
	for y in range(y0, y1 + 1):
		for z in range(z0, z1 + 1):
			for x in range(x0, x1 + 1):
				_put(x, y, z, id, props)

static func _put(x: int, y: int, z: int, id: String, props: Dictionary = {}) -> void:
	var lx: int = x - ORIGIN.x
	var ly: int = y - ORIGIN.y
	var lz: int = z - ORIGIN.z
	if lx < 0 or ly < 0 or lz < 0 or lx >= SIZE.x or ly >= SIZE.y or lz >= SIZE.z:
		push_warning("hall_layout：%s 越界（%d, %d, %d）" % [id, x, y, z])
		return
	var key := id + JSON.stringify(props)
	if not _codes.has(key):
		var entry := {"id": id}
		if not props.is_empty():
			entry["props"] = props
		_palette.append(entry)
		_codes[key] = _palette.size()
	_cells[lx + lz * SIZE.x + ly * SIZE.x * SIZE.z] = _codes[key]
