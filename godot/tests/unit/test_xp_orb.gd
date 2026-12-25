extends GutTest

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"

func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(64, 1, 64)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(0, -0.5, 0)
	add_child_autofree(body)

func after_each() -> void:
	Mc.game.player = null
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._columns.clear()
	if Mc.packs.has(&"vanilla"):
		Mc.packs.unload(&"vanilla")

func _orb(value: int, pos: Vector3) -> McEntity:
	return Mc.entities.spawn(&"mc:xp_orb", pos, {"value": value})

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _player_at(pos: Vector3) -> McPlayer:
	var p := McPlayer.new()
	p.position = pos
	add_child_autofree(p)
	Mc.game.player = p
	return p

func test_orb_pickup_and_levels() -> void:
	var p := _player_at(Vector3(4.5, 0, 0.5))
	var e1 := _orb(7, Vector3(4.5, 0.1, 0.5))
	await _ticks(1)
	assert_eq(p.xp_level, 1, "value 7 → level 1")
	assert_eq(p.xp_points, 0, "余 0")
	assert_true(not is_instance_valid(e1), "经验球拾取后消失")
	_orb(9, Vector3(4.5, 0.1, 0.5))
	await _ticks(1)
	assert_eq(p.xp_level, 2, "value 9 → level 2")
	assert_eq(p.xp_points, 0, "余 0")
	_orb(30, Vector3(4.5, 0.1, 0.5))
	await _ticks(1)
	assert_eq(p.xp_level, 4, "value 30 → level 4")
	assert_eq(p.xp_points, 6, "余 6")

func test_zero_pack_empty_curve_no_level() -> void:
	Mc.packs.unload(&"vanilla")
	assert_eq((Rule.value(&"xp_level_curve") as Array).size(), 0, "零包曲线为空")
	var p := _player_at(Vector3(4.5, 0, 0.5))
	_orb(30, Vector3(4.5, 0.1, 0.5))
	await _ticks(1)
	assert_eq(p.xp_level, 0, "空曲线 → 不升级")
	assert_eq(p.xp_points, 30, "点数保留")

func test_curve_values_w6_02() -> void:
	var curve: Array = Rule.value(&"xp_level_curve")
	assert_eq(int(curve[0]), 7, "0→1 需 7")
	assert_eq(int(curve[30]), 112, "30→31 需 112（5×30−38）")
	assert_eq(int(curve[31]), 121, "31→32 需 121 = 9×31−158（复核改值）")
	assert_eq(int(curve[35]), 157, "35→36 需 157 = 9×35−158")
	assert_eq(int(curve[39]), 193, "39→40 需 193 = 9×39−158")
	var p := _player_at(Vector3(4.5, 0, 0.5))
	p.add_xp(7)
	assert_eq(p.xp_level, 1, "add_xp(7) → 等级 1")
	assert_eq(p.xp_points, 0, "余 0 点")
	p.add_xp(9)
	assert_eq(p.xp_level, 2, "累计 16 → 等级 2")
	assert_eq(p.xp_points, 0, "余 0 点（票面「1 点」应为 17，偏差记票尾）")
	var total := 0
	for i in range(30):
		total += int(curve[i])
	p.add_xp(total - 16)
	assert_eq(p.xp_level, 30, "等级 30 所需 = Σ 前 30 项")
	assert_eq(p.xp_points, 0, "余 0 点")
