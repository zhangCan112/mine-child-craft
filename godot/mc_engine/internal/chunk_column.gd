extends RefCounted

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const Section := preload("res://mc_engine/internal/section.gd")

const _UNLOADED: int = 0
const _LOADING: int = 1
const _GENERATED: int = 2
const _LIT: int = 3
const _MESHED: int = 4
const _READY: int = 5

const _DIRTY_LIGHT: int = 1
const _DIRTY_MESH: int = 2
const _DIRTY_COLLISION: int = 4

const _SECTION_COUNT: int = 24
const _HEIGHTMAP_CELLS: int = 256

var cx: int = 0
var cz: int = 0
var sections: Array = []
var state: int = _UNLOADED
var dirty: int = 0
var modified: bool = false

var save_dirty: bool = true

var file_ents: Array = []
var heightmap: PackedInt32Array = PackedInt32Array()

var block_lit_done: bool = false
var biome_pal: Array[StringName] = [&""]
var biomes: PackedByteArray = PackedByteArray()

func _init(p_cx: int = 0, p_cz: int = 0) -> void:
	cx = p_cx
	cz = p_cz
	sections.resize(_SECTION_COUNT)
	heightmap.resize(_HEIGHTMAP_CELLS)

func get_block(local: Vector3i) -> McBlockState:
	if not WorldTopology.in_world(local.y):
		return Section._AIR
	var sec := section_at(WorldTopology.section_of(local.y))
	if sec == null:
		return Section._AIR
	var p := WorldTopology.in_chunk(local)
	var ly: int = WorldTopology.in_section(local.y)
	var i: int = p.x + 16 * (p.z + 16 * ly)
	return sec.get_cell(i)

func set_block(local: Vector3i, block: McBlockState) -> bool:
	if not WorldTopology.in_world(local.y):
		return false
	var sy: int = WorldTopology.section_of(local.y)
	var sec := ensure_section(sy)
	var p := WorldTopology.in_chunk(local)
	var ly: int = WorldTopology.in_section(local.y)
	var i: int = p.x + 16 * (p.z + 16 * ly)
	if not sec.set_cell(i, block):
		return false
	if block.is_air() and sec.is_empty():
		sections[sy] = null
	return true

func section_at(sy: int) -> Section:
	if sy < 0 or sy >= _SECTION_COUNT:
		return null
	return sections[sy]

func ensure_section(sy: int) -> Section:
	if sy < 0 or sy >= _SECTION_COUNT:
		return null
	if sections[sy] == null:
		sections[sy] = Section.new(sy)
	return sections[sy]

func get_biome(local: Vector3i) -> StringName:
	if biomes.is_empty() or not WorldTopology.in_world(local.y):
		return &""
	var bi: int = _biome_idx(local)
	if bi < 0 or bi >= biomes.size():
		return &""
	var pi: int = biomes[bi]
	return biome_pal[pi] if pi < biome_pal.size() else &""

func set_biome(local: Vector3i, id: StringName) -> void:
	if not WorldTopology.in_world(local.y):
		return
	if biomes.is_empty():
		if id == &"":
			return
		biomes.resize(4 * 4 * 4 * _SECTION_COUNT)
	var pi: int = biome_pal.find(id)
	if pi < 0:
		if biome_pal.size() >= 255:
			return
		pi = biome_pal.size()
		biome_pal.append(id)
	biomes[_biome_idx(local)] = pi

func _biome_idx(local: Vector3i) -> int:
	var p := WorldTopology.in_chunk(local)
	var sy: int = WorldTopology.section_of(local.y)
	var ly: int = WorldTopology.in_section(local.y)
	var bx: int = p.x >> 2
	var bz: int = p.z >> 2
	var by: int = ly >> 2
	return bx + 4 * (bz + 4 * (by + 4 * sy))
