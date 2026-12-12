extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const Motor := preload("res://mc_engine/internal/player_motor.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const VANILLA := "res://packs/vanilla"

const FLY_RULES := {
	"creative_fly_speed": 0.5,
	"creative_fly_vertical_speed": 0.3,
	"creative_fly_drag": 0.8,
}

var p: McPlayer = null
var _view_pay: Array = []

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	_view_pay = []

func after_each() -> void:
	p = null
	Mc.events.off_all(self)
	_WorldReset.reset_all(self)

func _player_at(pos: Vector3, mode := &"survival") -> McPlayer:
	p = McPlayer.new()
	add_child_autofree(p)
	p.global_position = pos
	p.set("_game_mode", mode)
	return p

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _fill_ground() -> void:
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	Mc.world.fill(Vector3i(0, -1, 0), Vector3i(16, 1, 16), grass)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(16, 1, 16)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(8, -0.5, 8)
	add_child_autofree(body)

func _double_tap() -> void:
	Input.action_press(&"mc_jump")
	await _ticks(1)
	Input.action_release(&"mc_jump")
	await _ticks(1)
	Input.action_press(&"mc_jump")
	await _ticks(1)
	Input.action_release(&"mc_jump")
	await _ticks(1)

func test_motor_flying_rise_hover_sink() -> void:
	var v := Vector3.ZERO
	v = Motor.post_tick(v, {"flying": true, "jump": true, "wish_world": Vector2.ZERO}, FLY_RULES, false)
	assert_almost_eq(v.y, 0.24, 0.0001, "飞行按跳首刻 vy = 0.3 × 0.8")
	for i in range(4):
		v = Motor.post_tick(v, {"flying": true, "jump": true, "wish_world": Vector2.ZERO}, FLY_RULES, false)
	assert_almost_eq(v.y, 0.3, 0.001, "飞行按跳稳态钳在 creative_fly_vertical_speed")
	var w := Vector3.ZERO
	for i in range(30):
		w = Motor.post_tick(w, {"flying": true, "wish_world": Vector2.ZERO}, FLY_RULES, false)
	assert_almost_eq(w.y, 0.0, 0.0001, "松手悬停 vy → 0")
	var s := Vector3.ZERO
	s = Motor.post_tick(s, {"flying": true, "sneak": true, "wish_world": Vector2.ZERO}, FLY_RULES, false)
	assert_almost_eq(s.y, -0.24, 0.0001, "飞行潜行下降")
	var h := Vector3.ZERO
	for i in range(60):
		h = Motor.post_tick(h, {"flying": true, "wish_world": Vector2(1, 0)}, FLY_RULES, false)
	assert_almost_eq(h.x, 0.5, 0.001, "飞行水平稳态 = creative_fly_speed")
	var g := Motor.post_tick(Vector3(0, 0.3, 0), {"flying": true, "wish_world": Vector2.ZERO}, {}, false)
	assert_eq(g.y, 0.0, "零包 flying 分支悬停不坠")
	var j := Motor.pre_move(Vector3.ZERO, {"flying": true, "jump": true}, {"jump_velocity": 0.42}, true, 0)
	assert_eq(j.y, 0.0, "飞行中 pre_move 不给地面跳初速")

func test_double_jump_toggles_flight() -> void:
	_fill_ground()
	_player_at(Vector3(8.5, 0.1, 4.5), &"creative")
	await _ticks(2)
	await _double_tap()
	assert_true(bool(p.get("_flying")), "creative 双击 jump → _flying 真")
	Input.action_press(&"mc_jump")
	await _ticks(3)
	assert_gt(float(p.get("_v").y), 0.0, "飞行按住 jump 上升")
	Input.action_release(&"mc_jump")
	await _ticks(12)
	assert_almost_eq(float(p.get("_v").y), 0.0, 0.05, "飞行松开悬停 vy 稳定")
	assert_eq(float(p.get("_fall")), 0.0, "飞行中 _fall 恒 0")
	Input.action_press(&"mc_sneak")
	await _ticks(3)
	assert_lt(float(p.get("_v").y), 0.0, "飞行 sneak 下降")
	Input.action_release(&"mc_sneak")
	await _double_tap()
	assert_false(bool(p.get("_flying")), "再双击退出飞行")

func test_survival_double_jump_no_flight() -> void:
	_fill_ground()
	_player_at(Vector3(8.5, 0.1, 4.5))
	await _ticks(2)
	await _double_tap()
	assert_false(bool(p.get("_flying")), "survival 双击不进飞行")

func test_zero_pack_flight_disabled() -> void:
	_fill_ground()
	var h := FX.push_rules({&"creative_double_jump_ticks": 0})
	_player_at(Vector3(8.5, 0.1, 4.5), &"creative")
	await _ticks(2)
	await _double_tap()
	assert_false(bool(p.get("_flying")), "creative_double_jump_ticks = 0 → 无飞行")
	Mc.hooks.reset(h)

func test_flying_landing_no_fall_damage() -> void:
	_fill_ground()
	_player_at(Vector3(8.5, 6.0, 4.5), &"creative")
	await _ticks(1)
	Input.action_press(&"mc_jump")
	await _ticks(1)
	Input.action_release(&"mc_jump")
	await _ticks(1)
	Input.action_press(&"mc_jump")
	await _ticks(1)
	Input.action_release(&"mc_jump")
	await _ticks(1)
	assert_true(bool(p.get("_flying")), "空中双击进入飞行")
	Input.action_press(&"mc_sneak")
	await _ticks(40)
	Input.action_release(&"mc_sneak")
	assert_true(p.is_on_floor(), "飞行下降触地")
	assert_eq(p.health, 20.0, "飞行降落 _fall = 0 → 不摔伤")

func test_creative_instant_break_no_drops() -> void:
	_fill_ground()
	_player_at(Vector3(8.5, 0.1, 4.5), &"creative")
	Mc.game.player = p
	p._camera.rotation.x = -PI / 2
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:wooden_pickaxe", 1))
	p.selected_slot = 0
	await _ticks(2)
	var hit := p.look_target()
	assert_eq(hit.hit_kind, &"block", "射线命中地面方块")
	var target: Vector3i = hit.block_pos
	Input.action_press(&"mc_attack")
	await _ticks(1)
	Input.action_release(&"mc_attack")
	Mc.world._flush_edits()
	assert_true(Mc.world.get_block(target).is_air(), "creative 攻击 1 tick → 方块即空气")
	assert_eq(Mc.entities.all().size(), 0, "瞬破无掉落物实体")
	assert_eq(int(p.inventory.get_slot(0).data.get("damage", 0)), 0, "工具耐久不扣")
	assert_eq(p.inventory.get_slot(0).count, 1, "工具栈数不变")

func test_creative_place_no_consume() -> void:
	_fill_ground()
	_player_at(Vector3(8.5, 0.1, 4.5), &"creative")
	Mc.game.player = p
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:oak_planks", 64))
	p.selected_slot = 0
	p.rotation.y = -PI / 2
	p._camera.rotation.x = -PI / 2 + 0.5
	await _ticks(2)
	Input.action_press(&"mc_use")
	await _ticks(1)
	Input.action_release(&"mc_use")
	assert_eq(p.inventory.get_slot(0).count, 64, "creative 放置后栈数不变")
	var placed := 0
	for x in range(16):
		for z in range(8):
			if not Mc.world.get_block(Vector3i(x, 0, z)).is_air():
				placed += 1
	assert_gt(placed, 0, "确实放下了方块")
	p.set("_game_mode", &"survival")
	p.rotation.y = -PI / 2 + 0.9
	await _ticks(1)
	Input.action_press(&"mc_use")
	await _ticks(1)
	Input.action_release(&"mc_use")
	assert_eq(p.inventory.get_slot(0).count, 63, "survival 放置照常消耗")

func test_perspective_cycles_and_payload() -> void:
	_fill_ground()
	_player_at(Vector3(8.5, 0.1, 4.5))
	Mc.events.on(&"view_changed", func(who, mode: int) -> void: _view_pay.append([who, mode]))
	p._cycle_view()
	assert_eq(int(p.get("_view_mode")), 1, "第一次 → 背向第三人称")
	p._cycle_view()
	assert_eq(int(p.get("_view_mode")), 2, "第二次 → 正向第三人称")
	p._cycle_view()
	assert_eq(int(p.get("_view_mode")), 0, "第三次 → 回第一人称")
	assert_eq(_view_pay.size(), 3, "view_changed 发出 3 次")
	if _view_pay.size() == 3:
		assert_true(_view_pay[0][0] == p, "载荷 who = 玩家")
		assert_eq(int(_view_pay[0][1]), 1, "载荷 mode = 1")
		assert_eq(int(_view_pay[2][1]), 0, "载荷 mode 归 0")

func test_perspective_action_driven() -> void:
	_fill_ground()
	_player_at(Vector3(8.5, 0.1, 4.5))
	if not InputMap.has_action(&"mc_perspective"):
		var bindings: Array[InputEvent] = []
		Mc.input.register_action(&"perspective", bindings)
	await _ticks(2)
	Input.action_press(&"mc_perspective")
	await _ticks(1)
	Input.action_release(&"mc_perspective")
	await _ticks(1)
	assert_eq(int(p.get("_view_mode")), 1, "perspective 动作 → 切到背向第三人称")

func test_third_person_camera_distance_and_wall() -> void:
	_fill_ground()
	_player_at(Vector3(8.5, 0.1, 4.5))
	p.rotation.y = PI / 2
	p._cycle_view()
	await _ticks(2)
	var d1: float = p._camera.global_position.distance_to(p.eye_pos())
	assert_almost_eq(d1, 4.0, 0.05, "开阔地背向相机后移 ≈ third_person_distance")
	var body_shown := p.get_node("Body") as Node3D
	assert_true(body_shown.visible, "第三人称玩家模型可见")
	var stone := Mc.blocks.state(&"minecraft:stone")
	Mc.world.fill(Vector3i(10, 0, 0), Vector3i(2, 4, 8), stone)
	await _ticks(2)
	var d2: float = p._camera.global_position.distance_to(p.eye_pos())
	assert_lt(d2, 1.6, "背后有墙 → 后移收缩")
	assert_gt(d2, 0.2, "相机不贴脸")
	var cam_pos: Vector3 = p._camera.global_position
	assert_lt(cam_pos.x, 10.0, "相机不穿入墙格")
	p._cycle_view()
	await _ticks(2)
	assert_eq(int(p.get("_view_mode")), 2, "切到正向第三人称")
	assert_lt(p._camera.global_position.x, p.global_position.x, "正向模式相机在玩家前方")
	assert_almost_eq(p._camera.global_position.distance_to(p.eye_pos()), 4.0, 0.05,
		"正向模式相机前移 third_person_distance")
	p._cycle_view()
	await _ticks(2)
	assert_eq(int(p.get("_view_mode")), 0, "回第一人称")
	var body_node := p.get_node("Body") as Node3D
	assert_false(body_node.visible, "第一人称模型隐藏")
	assert_almost_eq(p._camera.global_position.distance_to(p.eye_pos()), 0.0, 0.001,
		"第一人称相机回眼位")

func test_player_model_parts() -> void:
	_fill_ground()
	_player_at(Vector3(8.5, 0.1, 4.5))
	var body := p.get_node_or_null(^"Body") as Node3D
	assert_not_null(body, "玩家挂 Body 模型节点")
	if body == null:
		return
	assert_false(body.visible, "第一人称默认隐藏")
	for n in ["head", "body", "leftArm", "rightArm", "leftLeg", "rightLeg"]:
		assert_not_null(body.get_node_or_null(NodePath(n)), "模型部件 %s 就位" % n)
	var head := body.get_node(^"head") as Node3D
	assert_almost_eq(head.position.y, 1.5, 0.001, "头部枢轴在颈位 24 px = 1.5 m")
