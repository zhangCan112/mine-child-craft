extends MeshInstance3D

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")

var _mat: ShaderMaterial = null

func _init() -> void:
	var mesh := BoxMesh.new()
	mesh.size = Vector3(1.002, 1.002, 1.002)
	_mat = ShaderMaterial.new()
	_mat.shader = preload("res://mc_engine/internal/crack_overlay.gdshader")
	_mat.set_shader_parameter("crack_stage", 0)
	_mat.set_shader_parameter("stages", int(_Rule.value(&"crack_stages")))
	_mat.set_shader_parameter("crack_tex", _build_noise())
	_mat.set_shader_parameter("frames", 0)
	_apply_atlas()
	mesh.material = _mat
	self.mesh = mesh
	visible = false
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	top_level = true

func update_overlay(pos: Vector3i, stage: int) -> void:
	position = _Topo.cell_center(pos)
	_mat.set_shader_parameter("crack_stage", maxi(stage, 0))
	visible = stage > 0

func hide_overlay() -> void:
	visible = false
	_mat.set_shader_parameter("crack_stage", 0)

func _apply_atlas() -> void:
	var path := String(_Rule.value(&"crack_texture_path"))
	if path.is_empty():
		return
	var res: Variant = load(path)
	if not (res is Texture2D):
		return
	_mat.set_shader_parameter("crack_tex", res)
	_mat.set_shader_parameter("frames", int(_Rule.value(&"crack_texture_frames")))

func _build_noise() -> ImageTexture:
	var img := Image.create(16, 16, false, Image.FORMAT_RGBA8)
	var rng := RandomNumberGenerator.new()
	rng.seed = hash("mc_crack_noise")
	for y in range(16):
		for x in range(16):
			var v := int(rng.randf() * 255)
			img.set_pixel(x, y, Color8(v, v, v, 255))
	return ImageTexture.create_from_image(img)
