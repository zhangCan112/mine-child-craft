## test_xp_orb.gd — test
## 职责：W2-05 经验球用例——拾取 → add_xp 传值与升级（曲线经 rule）、零包空曲线不升级
## interface: test_*（GUT）；玩家 = 真 McPlayer（add_xp 契约 7 已在 mc_player 实装；拾取目标统一走 Mc.game.player）
## 依赖: Mc.entities / packs、GUT
## 可测性: headless GUT；tick 推进 = await 3 物理帧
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
	Mc.game.player = p  # 欠账四：拾取目标统一 Mc.game.player（mc_entity._player 唯一来源）
	return p


# 同一玩家连续拾 7 / 9 / 30：L1 余 0 → L2 余 0 → L3 余 3（rules.json 曲线 7,9,11，票面括号核对同）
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
	# 连续 7+9+30 = 46：curve 7,9,11,13 → L1 L2 L3 L4 余 6（票面 "30 → level 4" 以 vanilla 曲线核对成立）
	assert_eq(p.xp_level, 4, "value 30 → level 4")
	assert_eq(p.xp_points, 6, "余 6")


# 零包：曲线空 → 不升级
func test_zero_pack_empty_curve_no_level() -> void:
	Mc.packs.unload(&"vanilla")
	assert_eq((Rule.value(&"xp_level_curve") as Array).size(), 0, "零包曲线为空")
	var p := _player_at(Vector3(4.5, 0, 0.5))
	_orb(30, Vector3(4.5, 0.1, 0.5))
	await _ticks(1)
	assert_eq(p.xp_level, 0, "空曲线 → 不升级")
	assert_eq(p.xp_points, 30, "点数保留")


# 票 W6-02 验收 6：曲线 31+ 段按公式 9n−158 复核（原表 125..197 → 121..193，记票尾实测）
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
