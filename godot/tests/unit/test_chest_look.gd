extends GutTest

const _Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")

const VANILLA := "res://packs/vanilla"

const ATLAS_JSON := "res://packs/vanilla/textures/atlas/block_atlas.json"

func _atlas() -> Dictionary:
	var text := FileAccess.get_file_as_string(ATLAS_JSON)
	var parsed: Variant = JSON.parse_string(text)
	return parsed if parsed is Dictionary else {}

func _cell(entry: Dictionary, slot: StringName, grid: int) -> int:
	var rect: Array = entry[String(slot)]
	return int(round(float(rect[0]) * 256.0 / 16.0)) + int(round(float(rect[1]) * 256.0 / 16.0)) * grid

func after_each() -> void:
	if Mc.packs.has(&"vanilla"):
		Mc.packs.unload(&"vanilla")

func test_chest_faces_use_own_tiles() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var atlas := _atlas()
	var grid: int = int(atlas.get("_meta", {}).get("grid", 16))
	var entry: Dictionary = atlas.get("minecraft:chest", {})
	for slot in [&"top", &"side", &"bottom", &"front"]:
		assert_true(entry.has(String(slot)), "箱子图集映射含 %s" % slot)
	if entry.size() < 4:
		return
	var cells := _Mesher.face_cells(&"minecraft:chest", false, atlas, grid)
	assert_eq(cells.size(), 6, "6 面")
	var side: int = _cell(entry, &"side", grid)
	assert_eq(cells[0], side, "+X 侧面")
	assert_eq(cells[1], side, "−X 侧面")
	assert_eq(cells[2], _cell(entry, &"top", grid), "顶面用箱盖")
	assert_ne(cells[2], side, "顶面 ≠ 侧面")
	assert_eq(cells[3], _cell(entry, &"bottom", grid), "底面")
	assert_eq(cells[4], side, "+Z 侧面")
	assert_eq(cells[5], _cell(entry, &"front", grid), "−Z 正面带搭扣")
	assert_ne(cells[5], side, "正面 ≠ 侧面")
	for c in cells:
		assert_true(c >= 0 and c < grid * grid, "图集格 %d 在范围内" % c)

func test_blocks_without_front_unchanged() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var atlas := _atlas()
	var grid: int = int(atlas.get("_meta", {}).get("grid", 16))
	for id in [&"minecraft:oak_planks", &"minecraft:grass_block", &"minecraft:bookshelf"]:
		var entry: Dictionary = atlas.get(String(id), {})
		assert_false(entry.has("front"), "%s 无 front 槽位" % id)
		var cells := _Mesher.face_cells(id, false, atlas, grid)
		var want := [
			_cell(entry, &"side", grid), _cell(entry, &"side", grid),
			_cell(entry, &"top", grid), _cell(entry, &"bottom", grid),
			_cell(entry, &"side", grid), _cell(entry, &"side", grid),
		]
		assert_eq(Array(cells), want, "%s 六面输出不变（正面仍是 side）" % id)

func test_unknown_block_still_placeholder() -> void:
	var atlas := _atlas()
	var a := _Mesher.face_cells(&"test:no_such_block", false, atlas, 16)
	var b := _Mesher.face_cells(&"test:no_such_block", false, atlas, 16)
	assert_eq(Array(a), Array(b), "未登记方块输出确定")
	for c in a:
		assert_eq(c, a[0], "未登记方块六面同一占位格")

func test_chest_item_icon_present() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var def := Mc.items.get_def(&"minecraft:chest")
	assert_not_null(def, "箱子物品已注册")
	if def == null:
		return
	assert_not_null(def.icon, "箱子物品有图标")
	assert_eq(def.place_block, &"minecraft:chest", "箱子物品放置箱子方块")
