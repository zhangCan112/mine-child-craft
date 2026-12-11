extends GutTest

const Mesher := preload("res://mc_engine/internal/chunk_mesher.gd")

const VANILLA := "res://packs/vanilla"
const ATLAS_JSON := "res://packs/vanilla/textures/atlas/block_atlas.json"

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))

func after_each() -> void:
	if Mc.packs.has(&"vanilla"):
		Mc.packs.unload(&"vanilla")

func _atlas() -> Dictionary:
	return (load(ATLAS_JSON) as JSON).data

func test_chest_face_cells_front_and_top_differ_from_side() -> void:
	var cells: PackedInt32Array = Mesher.face_cells(&"minecraft:chest", false, _atlas())
	assert_eq(cells.size(), 6, "六面六格")
	assert_ne(cells[5], cells[0], "−Z 正面格 ≠ +X 侧面格")
	assert_ne(cells[5], cells[1], "−Z 正面格 ≠ −X 侧面格")
	assert_ne(cells[5], cells[4], "−Z 正面格 ≠ +Z 侧面格")
	assert_ne(cells[2], cells[0], "顶面格 ≠ 侧面格")
	assert_eq(cells[0], cells[1], "+X −X 同为侧面格")
	assert_eq(cells[0], cells[4], "+Z 与侧面同格")

func test_oak_planks_face_cells_without_front_unchanged() -> void:
	var cells: PackedInt32Array = Mesher.face_cells(&"minecraft:oak_planks", false, _atlas())
	assert_eq(cells, PackedInt32Array([10, 10, 10, 10, 10, 10]), "oak_planks 无 front 槽：六面全为格 10（本票前口径）")

func test_chest_item_def_icon_not_null() -> void:
	var def: McItemDef = Mc.items.get_def(&"minecraft:chest")
	assert_not_null(def, "chest 物品已注册")
	assert_not_null(def.icon, "chest 物品 icon 非 null")
	assert_true(def.icon is Texture2D, "chest icon 是贴图资源")
	assert_eq((def.icon as Texture2D).resource_path, "res://packs/vanilla/textures/item/chest.png", "chest icon 指向烘焙图标")
	assert_eq(Mc.blocks.get_def(&"minecraft:chest").render_kind, &"box", "箱子是部分方块（render_kind box）")

const _CELLS := 16 * 16 * 16
const _AIR := 0
const _STONE := 1
const _BOX := 2
const _INSET := 1.0 / 16.0
const _TOP := 15.0 / 16.0

func _box_vox() -> PackedByteArray:
	var v := PackedByteArray()
	v.resize(_CELLS)
	v[5 + 16 * (5 + 16 * 5)] = _BOX
	v[6 + 16 * (5 + 16 * 5)] = _STONE
	return v

func _box_borders(val: int) -> Array:
	var out := []
	for f in range(6):
		var b := PackedByteArray()
		b.resize(256)
		b.fill(val)
		out.append(b)
	return out

func _box_build(vox: PackedByteArray, opaque: PackedByteArray, with_partial: bool) -> Dictionary:
	var solid := PackedByteArray([0, 1, 1])
	var tint := PackedByteArray([0, 0, 0])
	var cell: Array = [PackedInt32Array([0, 0, 0, 0, 0, 0]), PackedInt32Array([5, 5, 5, 5, 5, 5]),
		PackedInt32Array([7, 7, 7, 7, 7, 7])]
	var light := PackedByteArray()
	light.resize(_CELLS)
	light.fill(15)
	var opts: Dictionary = {}
	if with_partial:
		opts["partial"] = PackedByteArray([0, 0, 1])
	return Mesher.build(vox, opaque, solid, tint, cell, light, light.duplicate(), _box_borders(0),
		_box_borders(15), _box_borders(0), PackedByteArray(), opts)

func test_box_faces_always_drawn_and_neighbours_not_culled() -> void:
	var vox := _box_vox()
	var partial := _box_build(vox, PackedByteArray([0, 1, 3]), true)
	assert_eq(int(partial["faces"]), 12, "部分方块 6 面 + 邻居石头 6 面（石头贴箱子的面不剔）")
	var cube := _box_build(vox, PackedByteArray([0, 1, 1]), false)
	assert_eq(int(cube["faces"]), 10, "对照：两个整方块相邻时互相剔掉共享面（6 + 6 − 2）")

func test_box_geometry_is_inset() -> void:
	var partial := _box_build(_box_vox(), PackedByteArray([0, 1, 3]), true)
	var verts: PackedVector3Array = (partial["solid"] as Array)[Mesh.ARRAY_VERTEX]
	var decor: Array = partial["decor"]
	assert_eq((decor[Mesh.ARRAY_VERTEX] as PackedVector3Array).size(), 0, "部分方块进实心面（不透明材质）")
	var box_n := 0
	var stone_n := 0
	for v in verts:
		if v.x < 5.999:
			box_n += 1
			assert_true(is_equal_approx(v.x, 5.0 + _INSET) or is_equal_approx(v.x, 5.0 + _TOP),
				"箱体 x 缩进 1/16（实得 %s）" % v)
			assert_true(is_equal_approx(v.z, 5.0 + _INSET) or is_equal_approx(v.z, 5.0 + _TOP),
				"箱体 z 缩进 1/16（实得 %s）" % v)
			assert_true(is_equal_approx(v.y, 5.0) or is_equal_approx(v.y, 5.0 + _TOP),
				"箱体高 14/16、贴地（实得 %s）" % v)
		else:
			stone_n += 1
	assert_eq(box_n, 24, "箱体 6 面 × 4 顶点")
	assert_eq(stone_n, 24, "邻居石头 6 面 × 4 顶点")
	var cols: PackedColorArray = (partial["solid"] as Array)[Mesh.ARRAY_COLOR]
	for c in cols:
		assert_almost_eq(c.b, 1.0, 0.0001, "部分方块不产生环境光遮蔽")

func test_box_uv_skips_transparent_border() -> void:
	var partial := _box_build(_box_vox(), PackedByteArray([0, 1, 3]), true)
	var verts: PackedVector3Array = (partial["solid"] as Array)[Mesh.ARRAY_VERTEX]
	var uvs: PackedVector2Array = (partial["solid"] as Array)[Mesh.ARRAY_TEX_UV]
	var n := 0
	for i in range(verts.size()):
		if verts[i].x >= 5.999:
			continue
		n += 1
		var fu := uvs[i].x * 16.0 - floorf(uvs[i].x * 16.0)
		var fv := uvs[i].y * 16.0 - floorf(uvs[i].y * 16.0)
		assert_true(is_equal_approx(fu, _INSET) or is_equal_approx(fu, _TOP), "箱体 U 落在贴图内容区（实得 %s）" % fu)
		assert_true(is_equal_approx(fv, _INSET) or is_equal_approx(fv, _TOP), "箱体 V 落在贴图内容区（实得 %s）" % fv)
	assert_eq(n, 24, "逐顶点核对")

func test_cube_blocks_unchanged_by_partial_option() -> void:
	var vox := _box_vox()
	vox[5 + 16 * (5 + 16 * 5)] = _STONE
	var plain := _box_build(vox, PackedByteArray([0, 1, 1]), false)
	var flagged := _box_build(vox, PackedByteArray([0, 1, 1]), true)
	assert_eq(int(plain["faces"]), int(flagged["faces"]), "面数不变")
	var a: Array = plain["solid"]
	var b: Array = flagged["solid"]
	assert_eq(a[Mesh.ARRAY_VERTEX], b[Mesh.ARRAY_VERTEX], "整方块顶点不受部分方块选项影响")
	assert_eq(a[Mesh.ARRAY_TEX_UV], b[Mesh.ARRAY_TEX_UV], "整方块 UV 不受部分方块选项影响")

func test_chest_atlas_map_has_four_slots_in_range() -> void:
	var atlas := _atlas()
	assert_true(atlas.has("minecraft:chest"), "图集 map 有 chest")
	var entry: Dictionary = atlas["minecraft:chest"]
	for slot: String in ["top", "side", "bottom", "front"]:
		assert_true(entry.has(slot), "chest 有 %s 槽" % slot)
		var rect: Array = entry[slot]
		assert_eq(rect.size(), 4, "%s 槽为四元矩形" % slot)
		for v: Variant in rect:
			var f := float(v)
			assert_true(f >= 0.0 and f <= 1.0, "%s 槽坐标在 [0,1] 内" % slot)
		var size := float(atlas["_meta"]["size"])
		var cell := int(round(float(rect[0]) * size / 16.0)) + int(round(float(rect[1]) * size / 16.0)) * 16
		assert_true(cell >= 0 and cell < int(atlas["_meta"]["grid"]) * int(atlas["_meta"]["grid"]), "%s 槽格在图集范围内" % slot)
