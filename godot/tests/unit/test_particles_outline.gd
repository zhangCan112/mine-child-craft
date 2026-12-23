extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const Crack := preload("res://mc_engine/internal/crack_overlay.gd")
const VANILLA := "res://packs/vanilla"

const TARGET := Vector3i(4, 0, 4)
const CHEST_POS := Vector3i(8, 0, 4)

var _player: McPlayer = null

func before_each() -> void:
	_WorldReset.reset_all(self)
	Mc.world.get_node(^"Particles").clear()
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

func _fill(pos: Vector3i, id: StringName) -> void:
	assert_true(Mc.world.edit(pos, Mc.blocks.state(id), &"generation"))

func test_emit_burst_life_and_visible() -> void:
	_load_vanilla()
	_put_flat_column()
	var eng = Mc.world.get_node(^"Particles")
	assert_eq(int(_Rule.value(&"particle_max")), 512, "vanilla 粒子上限 512")
	eng.emit_burst(&"block_break", _Topo.cell_center(TARGET), 20, Color(1, 1, 1), 0.2, 12, 0.04)
	assert_eq(eng.active_count(), 20, "emit_burst 后活跃粒子数 = count")
	eng._advance(1)
	assert_true(eng.visible, "有活跃粒子 → MultiMesh visible 真")
	eng._advance(12 * 3 + 4)
	assert_eq(eng.active_count(), 0, "推进 life_ticks 后活跃归零")
	assert_false(eng.visible, "无活跃粒子 → visible 假")

func test_emit_burst_capped_at_particle_max() -> void:
	_load_vanilla()
	_put_flat_column()
	var eng = Mc.world.get_node(^"Particles")
	var cap := int(_Rule.value(&"particle_max"))
	eng.emit_burst(&"xp", Vector3(4, 1, 4), 600, Color(1, 1, 1), 0.12, 30, 0)
	assert_true(eng.active_count() <= cap, "超发不崩溃且活跃数 ≤ 上限")
	assert_eq(eng.active_count(), cap, "环形缓冲顶满 = particle_max")

func test_zero_pack_silent() -> void:
	assert_eq(int(_Rule.value(&"particle_max")), 0, "零包缺省上限 0")
	var eng = Mc.world.get_node(^"Particles")
	assert_null(eng.multimesh, "零包不建 MultiMesh")
	eng.emit_burst(&"block_break", Vector3(1, 1, 1), 20, Color(1, 1, 1), 0.2, 12, 0.04)
	assert_eq(eng.active_count(), 0, "零包 emit 静默")
	Mc.events.emit(&"block_broken", [Vector3i.ZERO, McBlockState.new(), null])
	Mc.events.emit(&"explosion", [Vector3.ZERO, 4.0])
	assert_eq(eng.active_count(), 0, "零包事件均不发射（particles rule 为空）")

func test_events_drive_particles() -> void:
	_load_vanilla()
	_put_flat_column()
	_fill(TARGET, &"minecraft:stone")
	var eng = Mc.world.get_node(^"Particles")
	var before: int = eng.active_count()
	Mc.events.emit(&"block_broken", [TARGET, Mc.world.get_block(TARGET), null])
	assert_eq(eng.active_count(), before + 16, "block_broken → block_break 16 粒")
	before = eng.active_count()
	Mc.events.emit(&"explosion", [Vector3(4, 1, 4), 3.0])
	assert_eq(eng.active_count(), before + 40, "explosion → explosion 32 + smoke 8")
	var bear = Mc.entities.spawn(&"minecraft:polar_bear", Vector3(4, 0, 8))
	assert_not_null(bear, "实体生成")
	before = eng.active_count()
	Mc.events.emit(&"entity_hurt", [bear, 1.0, {"kind": &"attack"}])
	assert_eq(eng.active_count(), before, "非暴击 → 不发射")
	Mc.events.emit(&"entity_hurt", [bear, 5.0, {"kind": &"attack", "crit": true}])
	assert_eq(eng.active_count(), before + 8, "source.crit → crit 8 粒")
	before = eng.active_count()
	Mc.events.emit(&"entity_died", [bear, &"attack"])
	assert_eq(eng.active_count(), before + 12, "死亡 → poof 12 粒")
	before = eng.active_count()
	Mc.events.emit(&"item_picked_up", [bear, McStack.new()])
	assert_eq(eng.active_count(), before + 5, "拾取 → xp 5 粒")

func test_flame_particles_on_burning_entities() -> void:
	_load_vanilla()
	_put_flat_column()
	var eng = Mc.world.get_node(^"Particles")
	assert_eq(int(_Rule.value(&"flame_interval_ticks")), 4, "vanilla 火焰间隔 4 刻")
	var bear = Mc.entities.spawn(&"minecraft:polar_bear", Vector3(4, 0, 8))
	bear.data["burning"] = true
	var calm = Mc.entities.spawn(&"minecraft:polar_bear", Vector3(4, 0, 12))
	var before: int = eng.active_count()
	Mc.clock.tick.emit(40)
	assert_eq(eng.active_count(), before + 2, "燃烧实体 → 每 4 刻 2 粒 flame")
	Mc.clock.tick.emit(41)
	assert_eq(eng.active_count(), before + 2, "非间隔刻不发射")
	bear.data["burning"] = false
	Mc.clock.tick.emit(44)
	assert_eq(eng.active_count(), before + 2, "未燃烧实体不产生 flame")

func test_only_alive_instances_are_drawn() -> void:
	_load_vanilla()
	_put_flat_column()
	var eng = Mc.world.get_node(^"Particles")
	eng.emit_burst(&"block_break", Vector3(4, 1, 4), 4, Color(1, 1, 1), 0.2, 2, 0.04)
	eng.emit_burst(&"block_break", Vector3(4, 1, 4), 6, Color(1, 1, 1), 0.2, 12, 0.04)
	eng._advance(1)
	assert_eq(eng.multimesh.visible_instance_count, 10, "只画 10 个活跃实例，不画其余 502 个空槽")
	eng._advance(2 * 3)
	assert_eq(eng.active_count(), 6, "短寿命的 4 个先消亡，长寿命的 6 个仍在")
	assert_eq(eng.multimesh.visible_instance_count, 6, "消亡后只画剩下的 6 个")
	eng._advance(10 * 3)
	assert_eq(eng.active_count(), 0, "长寿命的到点后归零")
	assert_false(eng.visible, "没有活跃粒子 → 不显示")

func _set_test_atlas(id: StringName, color: Color) -> void:
	var img := Image.create(16, 16, false, Image.FORMAT_RGBA8)
	img.fill(color)
	var mat: ShaderMaterial = Mc.world.block_material
	mat.set_shader_parameter(&"atlas", ImageTexture.create_from_image(img))
	mat.set_meta(&"atlas_map", {id: {&"side": [0.0, 0.0, 1.0, 1.0]}})

func test_break_color_follows_atlas_swap() -> void:
	_load_vanilla()
	_put_flat_column()
	_fill(TARGET, &"minecraft:grass_block")
	var eng = Mc.world.get_node(^"Particles")
	var state := Mc.world.get_block(TARGET)
	_set_test_atlas(&"minecraft:grass_block", Color(1, 0, 0))
	Mc.events.emit(&"block_broken", [TARGET, state, null])
	var first: Color = eng._col[0]
	assert_true(first.r - first.g > 0.2, "前置：破坏粒子取图集里的红色")
	_set_test_atlas(&"minecraft:grass_block", Color(0, 0, 1))
	Mc.events.emit(&"block_broken", [TARGET, state, null])
	var second: Color = eng._col[16]
	assert_true(second.b - second.r > 0.2, "换图集后同一种方块的破坏粒子取新图集的颜色")

func _outline_aabb(outline: MeshInstance3D) -> AABB:
	var arrays: Array = outline.mesh.surface_get_arrays(0)
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var aabb := AABB(outline.position + verts[0], Vector3.ZERO)
	for v in verts:
		aabb = aabb.expand(outline.position + v)
	return aabb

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

func test_outline_block_box_air_entity() -> void:
	_load_vanilla()
	_put_flat_column()
	_fill(TARGET, &"minecraft:stone")
	_fill(CHEST_POS, &"minecraft:chest")
	var outline: MeshInstance3D = Mc.world.get_node(^"BlockOutline")
	assert_false(outline.visible, "世界开始前 clear 后隐藏")
	_mount_player(Vector3(4.5, 2, 4.5))
	_player._camera.rotation.x = -PI / 2
	await get_tree().physics_frame
	await get_tree().physics_frame
	Mc.clock.tick.emit(Mc.clock.tick_count)
	assert_true(outline.visible, "面向石头 → Outline.visible 真")
	var aabb := _outline_aabb(outline)
	assert_almost_eq(aabb.position.x, 4.0, 0.01, "包围盒 x 起点 = 目标格")
	assert_almost_eq(aabb.position.y, 0.0, 0.01, "包围盒 y 起点 = 目标格")
	assert_almost_eq(aabb.position.z, 4.0, 0.01, "包围盒 z 起点 = 目标格")
	assert_almost_eq(aabb.size.x, 1.0, 0.01, "cube → 单位盒")
	assert_almost_eq(aabb.size.y, 1.0, 0.01, "cube → 单位盒")
	_player.global_position = Vector3(8.5, 2, 4.5)
	await get_tree().physics_frame
	Mc.clock.tick.emit(Mc.clock.tick_count)
	assert_true(outline.visible, "面向 chest（render_kind box）→ 可见")
	aabb = _outline_aabb(outline)
	assert_almost_eq(aabb.position.x, 8.0 + 1.0 / 16, 0.01, "箱体缩进 x 起点")
	assert_almost_eq(aabb.size.x, 14.0 / 16, 0.01, "箱体缩进尺寸 1/16 → 宽 14/16")
	assert_almost_eq(aabb.size.y, 15.0 / 16, 0.01, "箱体高 15/16")
	_player._camera.rotation.x = PI / 2
	await get_tree().physics_frame
	Mc.clock.tick.emit(Mc.clock.tick_count)
	assert_false(outline.visible, "面向空气 → 不可见")
	_player.global_position = Vector3(4.5, 0, 4.5)
	_player.rotation.y = 0
	_player._camera.rotation.x = 0
	_player.force_update_transform()
	_player._camera.force_update_transform()
	await get_tree().physics_frame
	_fill(Vector3i(4, 1, 1), &"minecraft:stone")
	Mc.clock.tick.emit(Mc.clock.tick_count)
	assert_eq(_player.look_target().hit_kind, &"block", "平视先命中石头")
	assert_true(outline.visible, "面向石头（平视）→ 可见")
	var z = Mc.entities.spawn(&"minecraft:zombie", Vector3(4.5, 0, 2.5))
	z.force_update_transform()
	await get_tree().physics_frame
	await get_tree().physics_frame
	assert_eq(_player.look_target().hit_kind, &"entity", "僵尸挡在视线正中 → entity")
	Mc.clock.tick.emit(Mc.clock.tick_count)
	assert_false(outline.visible, "面向实体 → 不可见")
	z.despawn(false)

func test_outline_hidden_without_player() -> void:
	_load_vanilla()
	_put_flat_column()
	var outline: MeshInstance3D = Mc.world.get_node(^"BlockOutline")
	Mc.clock.tick.emit(Mc.clock.tick_count)
	assert_false(outline.visible, "玩家为空 → 隐藏")

func test_crack_atlas_under_vanilla() -> void:
	_load_vanilla()
	var crack: MeshInstance3D = Crack.new()
	add_child_autofree(crack)
	var mat: ShaderMaterial = (crack.mesh as BoxMesh).material
	var tex = mat.get_shader_parameter("crack_tex")
	assert_true(tex is Texture2D, "vanilla → crack_tex 为图集贴图")
	assert_true(String((tex as Texture2D).resource_path).contains("destroy_stages"),
		"贴图来自 destroy_stages 图集")
	assert_eq(int(mat.get_shader_parameter("frames")), 10, "frames = crack_texture_frames")
	assert_eq(int(mat.get_shader_parameter("stages")), 10, "stages = crack_stages")
	crack.update_overlay(Vector3i(2, 5, -3), 3)
	assert_eq(int(mat.get_shader_parameter("crack_stage")), 3, "crack_stage 驱动 UV 偏移")
	assert_true(crack.visible, "stage > 0 → 可见")
	crack.update_overlay(Vector3i(2, 5, -3), 7)
	assert_eq(int(mat.get_shader_parameter("crack_stage")), 7, "换阶位 → stage 更新")
	crack.hide_overlay()
	assert_false(crack.visible, "隐藏 → visible 假")

func test_crack_noise_fallback_zero_pack() -> void:
	var crack: MeshInstance3D = Crack.new()
	add_child_autofree(crack)
	var mat: ShaderMaterial = (crack.mesh as BoxMesh).material
	assert_true(mat.get_shader_parameter("crack_tex") is ImageTexture, "零包回落程序化噪声")
	assert_eq(int(mat.get_shader_parameter("frames")), 0, "零包无图集帧")
	crack.update_overlay(Vector3i(1, 1, 1), 2)
	assert_true(crack.visible, "visible 语义不变：stage > 0 可见")
	crack.hide_overlay()
	assert_false(crack.visible, "visible 语义不变：hide 后隐藏")
