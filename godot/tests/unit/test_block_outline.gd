extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"

const TARGET := Vector3i(4, 0, 4)
const EPS := 0.01

var _player: McPlayer = null

func before_each() -> void:
	_WorldReset.reset_all(self)
	Mc.world.get_node(^"BlockOutline").clear()

func after_each() -> void:
	_WorldReset.reset_all(self)
	_player = null

func _load_vanilla() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")

func _put_flat_column() -> void:
	var col = _ColumnScript.new(0, 0)
	col.state = _ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)

func _fill(pos: Vector3i, state: McBlockState) -> void:
	assert_true(Mc.world.edit(pos, state, &"generation"), "放置 %s" % state.def_id)

func _outline() -> MeshInstance3D:
	return Mc.world.get_node(^"BlockOutline")

func _outline_aabb(outline: MeshInstance3D) -> AABB:
	var arrays: Array = outline.mesh.surface_get_arrays(0)
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var aabb := AABB(outline.position + verts[0], Vector3.ZERO)
	for v in verts:
		aabb = aabb.expand(outline.position + v)
	return aabb

func _outline_verts(outline: MeshInstance3D) -> PackedVector3Array:
	var arrays: Array = outline.mesh.surface_get_arrays(0)
	return arrays[Mesh.ARRAY_VERTEX]

func _mount_player(pos: Vector3) -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(64, 1, 64)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(0, -0.5, 0)
	add_child_autofree(body)
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.process_mode = Node.PROCESS_MODE_DISABLED
	_player.global_position = pos
	Mc.game.player = _player

func _aim_down_and_tick() -> void:
	_player._camera.rotation.x = -PI / 2
	_player.force_update_transform()
	_player._camera.force_update_transform()
	await get_tree().physics_frame
	await get_tree().physics_frame
	_outline()._on_tick(Mc.clock.tick_count)

func _show(state: McBlockState, at := Vector3(4.5, 2, 4.5)) -> AABB:
	var outline := _outline()
	_fill(TARGET, state)
	_player.global_position = at
	_player.force_update_transform()
	await _aim_down_and_tick()
	assert_true(outline.visible, "面向 %s → 选中框可见" % state.def_id)
	return _outline_aabb(outline)

func test_outline_slab_follows_half_box() -> void:
	_load_vanilla()
	_put_flat_column()
	_mount_player(Vector3(4.5, 2, 4.5))
	var bottom := await _show(Mc.blocks.state(&"minecraft:oak_slab", {&"type": "bottom"}))
	assert_almost_eq(bottom.position.y, 0.0, EPS, "下半砖框 y 起点 = 格底")
	assert_almost_eq(bottom.size.y, 0.5, EPS, "下半砖框高 1/2")
	assert_almost_eq(bottom.size.x, 1.0, EPS, "下半砖框宽 1")
	Mc.world.edit(TARGET, Mc.blocks.state(&"minecraft:oak_slab", {&"type": "top"}), &"generation")
	await _aim_down_and_tick()
	var top := _outline_aabb(_outline())
	assert_almost_eq(top.position.y, 0.5, EPS, "上半砖框 y 起点 = 格中")
	assert_almost_eq(top.size.y, 0.5, EPS, "上半砖框高 1/2")

func test_outline_stairs_draws_both_sub_boxes() -> void:
	_load_vanilla()
	_put_flat_column()
	_mount_player(Vector3(4.5, 2, 4.5))
	var aabb := await _show(Mc.blocks.state(&"minecraft:oak_stairs"))
	assert_almost_eq(aabb.size.x, 1.0, EPS, "楼梯整体框宽 1")
	assert_almost_eq(aabb.size.y, 1.0, EPS, "楼梯整体框高 1")
	assert_eq(_outline_verts(_outline()).size(), 48, "两段子盒各 24 个线段顶点（12 条棱）")
	var top_z := -1.0
	var top_n := 0
	var low_z := -1.0
	var low_n := 0
	for v in _outline_verts(_outline()):
		if v.y > 0.01:
			top_n += 1
			top_z = maxf(top_z, v.z)
		elif v.y < -0.01:
			low_n += 1
			low_z = maxf(low_z, v.z)
	assert_eq(top_n, 12, "上半子盒顶棱 12 顶点（每侧 tl / tr / tl）")
	assert_true(top_z <= 0.01, "朝北楼梯上半段只占后半格（局部 z ≤ 0）")
	assert_eq(low_n, 12, "下半子盒底棱 12 顶点（每侧 bl / br / bl）")
	assert_almost_eq(low_z, 0.5, EPS, "下半段是整半砖（z 到 1/2）")

func test_outline_thin_blocks_use_shape_boxes() -> void:
	_load_vanilla()
	_put_flat_column()
	_mount_player(Vector3(4.5, 2, 4.5))
	var fence := await _show(Mc.blocks.state(&"minecraft:oak_fence"))
	assert_almost_eq(fence.size.x, 0.25, EPS, "栅栏柱宽 1/4")
	assert_almost_eq(fence.size.z, 0.25, EPS, "栅栏柱深 1/4")
	assert_almost_eq(fence.size.y, 1.0, EPS, "栅栏柱高 1")
	var door := await _show(Mc.blocks.state(&"minecraft:oak_door", {&"facing": "north", &"open": false}), Vector3(4.5, 2, 4.0 + 29.0 / 32.0))
	assert_almost_eq(door.size.z, 3.0 / 16.0, EPS, "关闭的门厚 3/16")
	assert_almost_eq(door.position.z, 4.0 + 13.0 / 16.0, EPS, "关闭的门贴格北侧")
	var open := await _show(Mc.blocks.state(&"minecraft:oak_door", {&"facing": "north", &"open": true}), Vector3(4.0 + 3.0 / 32.0, 2, 4.5))
	assert_almost_eq(open.position.x, 4.0, EPS, "打开的门贴格西侧")
	assert_almost_eq(open.size.x, 3.0 / 16.0, EPS, "打开的门厚 3/16")
	assert_almost_eq(open.size.z, 1.0, EPS, "打开的门沿 z 展开整格")
	var trap := await _show(Mc.blocks.state(&"minecraft:oak_trapdoor", {&"facing": "north", &"half": "bottom", &"open": false}))
	assert_almost_eq(trap.size.y, 3.0 / 16.0, EPS, "关闭活板门厚 3/16")
	var ladder := await _show(Mc.blocks.state(&"minecraft:ladder", {&"facing": "north"}), Vector3(4.5, 2, 4.0 + 29.0 / 32.0))
	assert_almost_eq(ladder.size.z, 3.0 / 16.0, EPS, "梯子厚 3/16")
	var cactus := await _show(Mc.blocks.state(&"minecraft:cactus"))
	assert_almost_eq(cactus.size.x, 14.0 / 16.0, EPS, "仙人掌缩进 1/16")

func test_outline_cross_plant_is_a_small_box() -> void:
	_load_vanilla()
	_put_flat_column()
	_mount_player(Vector3(4.5, 2, 4.5))
	var plant := await _show(Mc.blocks.state(&"minecraft:poppy"))
	assert_almost_eq(plant.position.x, 4.0 + 1.0 / 8.0, EPS, "花草框 x 内缩 1/8")
	assert_almost_eq(plant.position.z, 4.0 + 1.0 / 8.0, EPS, "花草框 z 内缩 1/8")
	assert_almost_eq(plant.size.x, 0.75, EPS, "花草框宽 3/4")
	assert_almost_eq(plant.size.y, 0.75, EPS, "花草框高 3/4（不再整格）")
	assert_almost_eq(plant.position.y, 0.0, EPS, "花草框落在格底")

func test_outline_hides_while_menu_or_inventory_open() -> void:
	_load_vanilla()
	_put_flat_column()
	_mount_player(Vector3(4.5, 2, 4.5))
	var outline := _outline()
	await _show(Mc.blocks.state(&"minecraft:stone"))
	var menu := Control.new()
	Mc.hud.open(menu)
	_outline()._on_tick(Mc.clock.tick_count)
	assert_false(outline.visible, "菜单打开（hud.open）→ 选中框自动隐藏")
	Mc.hud.close(menu)
	_outline()._on_tick(Mc.clock.tick_count)
	assert_true(outline.visible, "关闭（hud.close）后下一刻恢复")
	var inv: Control = Mc.hud._open_screen(&"inventory", _player)
	assert_eq(Mc.hud._stack.size(), 1, "背包屏入栈")
	_outline()._on_tick(Mc.clock.tick_count)
	assert_false(outline.visible, "背包打开 → 隐藏")
	Mc.hud._close_screen_id(&"inventory")
	assert_eq(Mc.hud._stack.size(), 0, "背包屏出栈")
	_outline()._on_tick(Mc.clock.tick_count)
	assert_true(outline.visible, "关背包（_close_screen_id）后恢复")
	Mc.hud.open(Control.new())
	Mc.hud.open(Control.new())
	_outline()._on_tick(Mc.clock.tick_count)
	assert_false(outline.visible, "两层屏 → 隐藏")
	Mc.hud._close_all()
	_outline()._on_tick(Mc.clock.tick_count)
	assert_true(outline.visible, "清空屏幕栈（_close_all）后恢复")
	Mc.hud.open(Control.new())
	_outline()._on_tick(Mc.clock.tick_count)
	assert_false(outline.visible, "再次打开 → 再次隐藏")
	Mc.hud._close_all()
	assert_true(inv == null or not is_instance_valid(inv) or inv.is_queued_for_deletion(), "背包屏实例已释放")

func test_outline_hides_on_pause() -> void:
	_load_vanilla()
	_put_flat_column()
	_mount_player(Vector3(4.5, 2, 4.5))
	var outline := _outline()
	await _show(Mc.blocks.state(&"minecraft:stone"))
	outline._notification(NOTIFICATION_PAUSED)
	assert_false(outline.visible, "暂停通知（暂停菜单）→ 隐藏")
	_outline()._on_tick(Mc.clock.tick_count)
	assert_true(outline.visible, "恢复后下一刻重绘")

func test_outline_width_zero_still_hides() -> void:
	_load_vanilla()
	_put_flat_column()
	_mount_player(Vector3(4.5, 2, 4.5))
	_fill(TARGET, Mc.blocks.state(&"minecraft:stone"))
	var h := Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return 0.0 if name == &"outline_width" else d)
	await _aim_down_and_tick()
	assert_false(_outline().visible, "outline_width 0 → 不显示")
	Mc.hooks.reset(h)
