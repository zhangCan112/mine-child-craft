extends GutTest

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	await get_tree().process_frame

func after_each() -> void:
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")

func _spawn_item(id: StringName, count: int, pos: Vector3) -> McEntity:
	var data := {"stack": {"item_id": id, "count": count, "data": {}}}
	return Mc.entities.spawn(&"mc:item", pos, data)

func _visual_of(e: McEntity) -> Node3D:
	return (e.get("_visual") as Variant) as Node3D

func _side_cell(id: StringName) -> Vector2i:
	var mat: ShaderMaterial = Mc.world.block_material
	var map: Dictionary = mat.get_meta(&"atlas_map")
	var entry_v: Variant = map.get(id, map.get(String(id), null))
	assert_true(entry_v is Dictionary, "%s 在图集表内" % id)
	if not (entry_v is Dictionary):
		return Vector2i(-1, -1)
	var rect_v: Variant = (entry_v as Dictionary).get(&"side", null)
	assert_true(rect_v is Array and (rect_v as Array).size() >= 4, "%s 有 side 图集格" % id)
	if not (rect_v is Array) or (rect_v as Array).size() < 4:
		return Vector2i(-1, -1)
	var rect: Array = rect_v
	var size := 512.0
	var meta_v: Variant = map.get("_meta", null)
	if meta_v is Dictionary and (meta_v as Dictionary).has("size"):
		size = float((meta_v as Dictionary)["size"])
	return Vector2i(
		int(round(float(rect[0]) * size / 16.0)),
		int(round(float(rect[1]) * size / 16.0)))

func _assert_atlas_cube(e: McEntity, id: StringName) -> void:
	var vis := _visual_of(e)
	assert_true(vis is MeshInstance3D, "%s 仍为方块网格" % id)
	if not (vis is MeshInstance3D):
		return
	var mi := vis as MeshInstance3D
	assert_true(mi.mesh is BoxMesh, "%s 网格仍为 BoxMesh" % id)
	if not (mi.mesh is BoxMesh):
		return
	var box := mi.mesh as BoxMesh
	var s := float(Rule.read(&"item_hitbox", 0.25))
	assert_almost_eq(box.size.x, s, 0.0001, "%s BoxMesh 宽 = 碰撞尺寸" % id)
	assert_almost_eq(box.size.y, s, 0.0001, "%s BoxMesh 高 = 碰撞尺寸" % id)
	assert_almost_eq(box.size.z, s, 0.0001, "%s BoxMesh 深 = 碰撞尺寸" % id)
	assert_almost_eq(mi.position.y, s * 0.5, 0.0001, "%s 网格锚在碰撞盒中心" % id)
	var mat := box.surface_get_material(0) as StandardMaterial3D
	assert_not_null(mat, "%s 材质仍为 StandardMaterial3D" % id)
	if mat == null:
		return
	var atlas_tex := Mc.world.block_material.get_shader_parameter("atlas") as Texture2D
	assert_not_null(atlas_tex, "图集贴图已就绪")
	assert_eq(mat.albedo_texture, atlas_tex, "%s 贴图仍取方块图集" % id)
	assert_eq(mat.texture_filter, BaseMaterial3D.TEXTURE_FILTER_NEAREST, "%s 最近邻采样不变" % id)
	var grid := int(Mc.world.block_material.get_meta(&"atlas_grid", 16))
	var cell := _side_cell(id)
	assert_almost_eq(mat.uv1_scale.x, 1.0 / float(grid), 0.0001, "%s UV 缩放 x 不变" % id)
	assert_almost_eq(mat.uv1_scale.y, 1.0 / float(grid), 0.0001, "%s UV 缩放 y 不变" % id)
	assert_almost_eq(mat.uv1_offset.x, float(cell.x) / float(grid), 0.0001, "%s UV 偏移 x 不变" % id)
	assert_almost_eq(mat.uv1_offset.y, float(cell.y) / float(grid), 0.0001, "%s UV 偏移 y 不变" % id)

func test_cross_block_drop_shows_item_icon() -> void:
	var ids: Array[StringName] = [
		&"minecraft:torch",
		&"minecraft:oak_sapling",
		&"minecraft:poppy",
		&"minecraft:wheat_seeds",
		&"minecraft:bamboo",
		&"minecraft:turtle_egg",
		&"minecraft:dandelion",
		&"minecraft:blue_orchid",
		&"minecraft:allium",
		&"minecraft:oxeye_daisy",
		&"minecraft:cornflower",
		&"minecraft:lily_of_the_valley",
		&"minecraft:cobweb",
		&"minecraft:redstone_torch",
		&"minecraft:tall_grass",
		&"minecraft:vine",
	]
	var s := float(Rule.read(&"item_hitbox", 0.25))
	for i in range(ids.size()):
		var id := ids[i]
		var idef := Mc.items.get_def(id)
		assert_not_null(idef.icon, "%s 有物品图标" % id)
		var e := _spawn_item(id, 1, Vector3(4.5 + float(i) * 0.25, 0.3, 4.5))
		assert_not_null(e, "%s 掉落物生成" % id)
		if e == null or idef.icon == null:
			continue
		await get_tree().process_frame
		var vis := _visual_of(e)
		assert_true(vis is Sprite3D, "%s 掉落物为图标精灵（修复前为灰方块）" % id)
		assert_eq(e.find_children("*", "MeshInstance3D", true, false).size(), 0,
			"%s 不建无贴图方块网格" % id)
		if not (vis is Sprite3D):
			continue
		var sp := vis as Sprite3D
		assert_eq(sp.texture, idef.icon, "%s 精灵贴图 = 物品图标" % id)
		assert_eq(sp.billboard, BaseMaterial3D.BILLBOARD_ENABLED, "%s 始终面向相机" % id)
		assert_eq(sp.texture_filter, BaseMaterial3D.TEXTURE_FILTER_NEAREST, "%s 最近邻采样" % id)
		assert_almost_eq(sp.pixel_size * 16.0, s, 0.01, "%s 图标高度 = 掉落物碰撞尺寸" % id)
		assert_almost_eq(sp.position.y, s * 0.5, 0.0001, "%s 图标锚在碰撞盒中心" % id)

func test_cube_block_drop_stays_atlas_cube() -> void:
	var ids: Array[StringName] = [&"minecraft:cobblestone", &"minecraft:oak_planks"]
	for i in range(ids.size()):
		var id := ids[i]
		var e := _spawn_item(id, 1, Vector3(4.5 + float(i), 0.3, 4.5))
		assert_not_null(e, "%s 掉落物生成" % id)
		if e == null:
			continue
		await get_tree().process_frame
		_assert_atlas_cube(e, id)

func test_non_cube_render_kinds_with_side_stay_atlas_cube() -> void:
	var ids: Array[StringName] = [
		&"minecraft:chest",
		&"minecraft:cactus",
		&"minecraft:oak_slab",
		&"minecraft:oak_stairs",
		&"minecraft:oak_door",
		&"minecraft:glass_pane",
		&"minecraft:lever",
		&"minecraft:rail",
	]
	for i in range(ids.size()):
		var id := ids[i]
		var e := _spawn_item(id, 1, Vector3(4.5 + float(i), 0.3, 4.5))
		assert_not_null(e, "%s 掉落物生成" % id)
		if e == null:
			continue
		await get_tree().process_frame
		_assert_atlas_cube(e, id)

func test_flat_item_drop_stays_icon_sprite() -> void:
	var id := &"minecraft:stick"
	var idef := Mc.items.get_def(id)
	var e := _spawn_item(id, 1, Vector3(4.5, 0.3, 4.5))
	assert_not_null(e, "非方块掉落物生成")
	if e == null:
		return
	await get_tree().process_frame
	var vis := _visual_of(e)
	assert_true(vis is Sprite3D, "非方块掉落物仍为图标精灵")
	if not (vis is Sprite3D):
		return
	var sp := vis as Sprite3D
	var s := float(Rule.read(&"item_hitbox", 0.25))
	assert_eq(sp.texture, idef.icon, "精灵贴图 = 物品图标")
	assert_eq(sp.billboard, BaseMaterial3D.BILLBOARD_ENABLED, "始终面向相机")
	assert_eq(sp.texture_filter, BaseMaterial3D.TEXTURE_FILTER_NEAREST, "最近邻采样")
	assert_almost_eq(sp.pixel_size * 16.0, s, 0.01, "图标高度 = 掉落物碰撞尺寸")
	assert_almost_eq(sp.position.y, s * 0.5, 0.0001, "图标锚在碰撞盒中心")
