extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _InvBase := "res://mc_engine/public/hud/inventory_base.tscn"

const STEVE := "res://packs/vanilla/textures/entity/player/wide/steve.png"

var _player: McPlayer = null

func before_all() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	Mc.hud.set_skin(&"java_desktop")
	assert_true(await Mc.game.start_world({"seed": 1, "view_radius": 2}), "start_world")
	await get_tree().process_frame
	_player = Mc.game.player
	assert_not_null(_player, "玩家就绪")

func after_all() -> void:
	await Mc.game.end_world(false)
	Mc.packs.unload(&"vanilla")
	Mc.hud._current_skin = &"mc_bare"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_WorldReset.reset_all(self)

func _preview_of(screen: Control) -> Control:
	return screen.get_node("Preview") as Control

func test_zero_pack_preview_empty() -> void:
	var screen: Control = (load(_InvBase) as PackedScene).instantiate()
	add_child_autofree(screen)
	await get_tree().process_frame
	await get_tree().process_frame
	var preview: Control = screen.get_node("Preview")
	assert_not_null(preview, "引擎基场景含 Preview 节点")
	assert_null(preview.get("model"), "零包默认 model 为空")
	assert_null(preview.get("_inst"), "无模型不实例化")
	assert_eq(preview.mouse_filter, Control.MOUSE_FILTER_IGNORE, "鼠标事件穿透")

func test_vanilla_preview_has_model() -> void:
	var screen: Control = Mc.hud._open_screen(&"inventory", _player)
	assert_ne(screen, null, "开 inventory 屏")
	await get_tree().process_frame
	var preview: Control = _preview_of(screen)
	assert_not_null(preview, "皮肤屏含 Preview")
	assert_not_null(preview.get("model"), "model 已配置")
	var inst: Node3D = preview.get("_inst")
	assert_not_null(inst, "模型已实例化")
	var meshes := inst.find_children("*", "MeshInstance3D", true, false)
	assert_gt(meshes.size(), 0, "模型含网格")
	var has_tex := false
	for mi: MeshInstance3D in meshes:
		var mat := mi.material_override as StandardMaterial3D
		if mat != null and mat.albedo_texture != null:
			has_tex = true
	assert_true(has_tex, "网格贴图非空")
	var tex: Texture2D = preview.get("texture")
	assert_not_null(tex, "Preview.texture 非空")
	assert_eq(tex.resource_path, STEVE, "贴图为玩家皮肤")
	Mc.hud.close(screen)

func test_preview_layout() -> void:
	var screen: Control = Mc.hud._open_screen(&"inventory", _player)
	await get_tree().process_frame
	var preview: Control = _preview_of(screen)
	assert_eq(preview.position, Vector2(25, 8), "Preview 对位暗底区 (25,8)")
	assert_eq(preview.size, Vector2(50, 72), "Preview 尺寸 50×72")
	Mc.hud.close(screen)
