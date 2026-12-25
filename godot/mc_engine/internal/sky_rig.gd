extends Node3D

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _SkyMath := preload("res://mc_engine/internal/sky_math.gd")
const _Weather := preload("res://mc_engine/internal/weather.gd")
const _SkyShader := preload("res://mc_engine/internal/sky_material.gdshader")
const _CloudShader := preload("res://mc_engine/internal/cloud_material.gdshader")

var _sky_mat: ShaderMaterial = null
var _cloud_mat: ShaderMaterial = null
var _sun: DirectionalLight3D = null
var _cloud: MeshInstance3D = null
var _sphere: MeshInstance3D = null
var _base_radius: float = 60
var _scaled_far: float = -1
var _day_col: Vector3 = Vector3(-1, -1, -1)

func set_day_color(c: Color) -> void:
	if _sky_mat == null:
		return
	var v := Vector3(c.r, c.g, c.b)
	if v == _day_col:
		return
	_day_col = v
	_sky_mat.set_shader_parameter(&"day_color", v * _Weather.sky_mult())

func build() -> bool:
	var radius := float(_Rule.value(&"sky_radius"))
	if radius <= 0:
		return false
	_base_radius = minf(radius, 60)
	_sky_mat = ShaderMaterial.new()
	_sky_mat.shader = _SkyShader
	_sky_mat.render_priority = -16
	_sky_mat.set_shader_parameter(&"day_color", _uniform_color(&"sky_day_color"))
	_sky_mat.set_shader_parameter(&"night_color", _uniform_color(&"sky_night_color"))
	_sky_mat.set_shader_parameter(&"sunset_color", _uniform_color(&"sky_sunset_color"))
	_sky_mat.set_shader_parameter(&"star_seed", _star_seed())
	var mesh := SphereMesh.new()
	mesh.radius = _base_radius
	mesh.height = _base_radius + _base_radius
	mesh.material = _sky_mat
	_sphere = MeshInstance3D.new()
	_sphere.name = "SkySphere"
	_sphere.mesh = mesh
	_sphere.custom_aabb = AABB(Vector3.ONE * -radius, Vector3.ONE * (radius + radius))
	_sphere.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_sphere)
	_sun = DirectionalLight3D.new()
	_sun.name = "SunLight"
	_sun.shadow_enabled = false
	add_child(_sun)
	var cr := float(_Rule.value(&"cloud_radius"))
	var ch := float(_Rule.value(&"cloud_height"))
	if cr > 0 and ch > 0:
		_cloud_mat = ShaderMaterial.new()
		_cloud_mat.shader = _CloudShader
		_cloud_mat.set_shader_parameter(&"cloud_scale", float(_Rule.value(&"cloud_scale")))
		_cloud_mat.set_shader_parameter(&"cloud_opacity", float(_Rule.value(&"cloud_opacity")))
		var plane := PlaneMesh.new()
		plane.size = Vector2(cr, cr)
		plane.material = _cloud_mat
		_cloud = MeshInstance3D.new()
		_cloud.name = "CloudPlane"
		_cloud.mesh = plane
		_cloud.position = Vector3(0, ch, 0)
		_cloud.custom_aabb = AABB(Vector3(-cr, -1, -cr), Vector3(cr + cr, 2, cr + cr))
		_cloud.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(_cloud)
	return true

func update(cam_pos: Vector3) -> void:
	position = cam_pos
	if _sky_mat == null:
		return
	_fit_sphere()
	var dt := int(_Rule.value(&"day_ticks"))
	var f := _SkyMath.daylight_sky_factor()
	var lit := f * _Weather.sky_mult()
	var ang := _SkyMath.sun_angle(Mc.clock.time_of_day, dt)
	_sky_mat.set_shader_parameter(&"sun_angle", ang)
	_sky_mat.set_shader_parameter(&"moon_phase",
		float(_SkyMath.moon_phase(Mc.clock.tick_count, dt)))
	_sky_mat.set_shader_parameter(&"day_factor", f)
	if _day_col.x >= 0:
		_sky_mat.set_shader_parameter(&"day_color", _day_col * _Weather.sky_mult())
	if _sun != null:
		_sun.light_energy = float(_Rule.value(&"sun_light_energy")) * lit
		_sun.basis = Basis(Quaternion(Vector3(0, 0, -1),
			-Vector3(cos(ang), sin(ang), 0)))
	if _cloud_mat != null:
		_cloud_mat.set_shader_parameter(&"cloud_offset",
			float(Mc.clock.tick_count) * float(_Rule.value(&"cloud_speed")))
		_cloud_mat.set_shader_parameter(&"day_factor", lit)
	if _cloud != null:
		_cloud.position = Vector3(0, float(_Rule.value(&"cloud_height")) - cam_pos.y, 0)

func _fit_sphere() -> void:
	if _sphere == null or _base_radius <= 0:
		return
	var cam := _camera()
	if cam == null:
		return
	var want := maxf(float(cam.far) * 0.5, 1)
	if is_equal_approx(want, _scaled_far):
		return
	_scaled_far = want
	_sphere.scale = Vector3.ONE * (want / _base_radius)

func _camera() -> Camera3D:
	if Mc.world != null and Mc.world.is_inside_tree():
		return Mc.world.get_viewport().get_camera_3d()
	return null

func _uniform_color(name: StringName) -> Vector3:
	var v: Variant = _Rule.value(name)
	if v is Color:
		var c := v as Color
		return Vector3(c.r, c.g, c.b)
	if v is Array and (v as Array).size() >= 3:
		var a: Array = v
		var alpha: int = int(a[3]) if (a as Array).size() >= 4 else 255
		var c := Color8(int(a[0]), int(a[1]), int(a[2]), alpha)
		return Vector3(c.r, c.g, c.b)
	return Vector3(1, 1, 1)

func _star_seed() -> Vector2:
	var h := hash(Mc.world.seed) if Mc.world != null else 0
	@warning_ignore("integer_division")
	var hx := h % 1000
	@warning_ignore("integer_division")
	var hy := h / 1000 % 1000
	return Vector2(float(absi(hx)) + 1.0, float(absi(hy)) + 1.0)
