## crack_overlay.gd — internal
## 职责：破坏裂纹覆盖层（票 W2-04 契约 4；R3-01 top_level 世界锚定）——1.002³ 盒 + 裂纹着色器 + 程序化 10 格噪声图；
##   玩家持一个，进度 > 0 贴目标格（世界系，玩家移动不带走），visible = crack_stage > 0；换目标 / 破坏即隐藏
## interface: update_overlay(pos, stage) · hide_overlay()
## 依赖: rule_defaults（crack_stages）；crack_overlay.gdshader（res 同目录）
## 可测性: headless GUT（test_mining.gd 经 McPlayer 白盒断言 visible / crack_stage）
## 禁止事项: 不做粒子 / 音效；jar destroy_stage_* 贴图替换 = W3 渲染票；不给本文件加 class_name
extends MeshInstance3D

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")

var _mat: ShaderMaterial = null


func _init() -> void:
	var mesh := BoxMesh.new()
	mesh.size = Vector3(1.002, 1.002, 1.002)  # t3:allow 外扩 2mm 防 z-fighting（票 W2-04 契约 4）
	_mat = ShaderMaterial.new()
	_mat.shader = preload("res://mc_engine/internal/crack_overlay.gdshader")
	_mat.set_shader_parameter("crack_stage", 0)
	_mat.set_shader_parameter("stages", int(_Rule.value(&"crack_stages")))
	_mat.set_shader_parameter("crack_tex", _build_noise())
	mesh.material = _mat
	self.mesh = mesh
	visible = false
	# 覆盖层不参与物理拾取
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	# R3-01：世界锚定——本节点挂玩家子级，update_overlay 写的是世界格心；
	# top_level 断开父变换（玩家移动 / 转身不再把裂纹带跑，此前渲染在玩家偏移×2 的空中）
	top_level = true


# 贴目标格中心（世界系，top_level）；stage ≤ 0 → 隐藏（裂纹首 tick 为 0 不显示）
func update_overlay(pos: Vector3i, stage: int) -> void:
	position = _Topo.cell_center(pos)
	_mat.set_shader_parameter("crack_stage", maxi(stage, 0))
	visible = stage > 0


func hide_overlay() -> void:
	visible = false
	_mat.set_shader_parameter("crack_stage", 0)


# 程序化噪声图：16×16 RGBA8，每像素一个固定序列随机灰度（阈值随格号递增即扩散）
func _build_noise() -> ImageTexture:
	var img := Image.create(16, 16, false, Image.FORMAT_RGBA8)
	var rng := RandomNumberGenerator.new()
	rng.seed = hash("mc_crack_noise")
	for y in range(16):
		for x in range(16):
			var v := int(rng.randf() * 255)
			img.set_pixel(x, y, Color8(v, v, v, 255))
	return ImageTexture.create_from_image(img)
