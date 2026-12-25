extends SubViewportContainer

@export var model: PackedScene
@export var texture: Texture2D
@export var auto_turn := true
@export var yaw := 0.0

const _TURN_PER_TICK := 0.012
const _MODEL_EYE := 0.9

var _inst: Node3D = null
var _pivot: Node3D = null
var _vp: SubViewport = null

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	stretch = true
	_vp = SubViewport.new()
	_vp.transparent_bg = true
	_vp.own_world_3d = true
	_vp.handle_input_locally = false
	add_child(_vp)
	var cam := Camera3D.new()
	cam.fov = 32.0
	cam.position = Vector3(0, _MODEL_EYE + 0.15, 4.2)
	_vp.add_child(cam)
	var light := DirectionalLight3D.new()
	light.rotation = Vector3(-0.45, 0.5, 0)
	_vp.add_child(light)
	_pivot = Node3D.new()
	_pivot.position = Vector3(0, _MODEL_EYE, 0)
	_vp.add_child(_pivot)
	if model != null:
		var inst: Node = model.instantiate()
		if inst is Node3D:
			_inst = inst
			_inst.position = Vector3(0, -_MODEL_EYE, 0)
			_pivot.add_child(_inst)
			_apply_texture()
		else:
			inst.free()
	_pivot.rotation.y = yaw
	Mc.clock.tick.connect(_on_tick)

func _exit_tree() -> void:
	Mc.clock.tick.disconnect(_on_tick)

func _on_tick(_n: int) -> void:
	if auto_turn and _pivot != null:
		_pivot.rotation.y += _TURN_PER_TICK

func _apply_texture() -> void:
	if texture == null:
		return
	for mi: MeshInstance3D in _inst.find_children("*", "MeshInstance3D", true, false):
		var mat := mi.material_override as StandardMaterial3D
		if mat == null and mi.mesh != null and mi.mesh.get_surface_count() > 0:
			mat = mi.mesh.surface_get_material(0) as StandardMaterial3D
		if mat != null:
			mat.albedo_texture = texture
