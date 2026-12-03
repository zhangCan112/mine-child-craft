## test_xp_orb.gd — test
## 职责：W2-05 经验球用例——拾取 → add_xp 传值与升级（曲线经 rule）、零包空曲线不升级
## interface: test_*（GUT）；FakePlayer 替身按契约 7 实装 add_xp（W2-03 在 mc_player 同一口径）
## 依赖: Mc.entities / packs、GUT
## 可测性: headless GUT；tick 推进 = await 3 物理帧
extends GutTest

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"


# 玩家替身：add_xp 曲线逻辑 = 契约 7（空曲线不升级）
class FakePlayer extends Node3D:
	const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
	var inventory: McInventory
	var xp_points: int = 0
	var xp_level: int = 0

	func _init() -> void:
		inventory = McInventory.new(36)

	func add_xp(points: int) -> void:
		xp_points += points
		var curve_v: Variant = Rule.value(&"xp_level_curve")
		var curve: Array = curve_v if curve_v is Array else []
		while xp_level < curve.size() and xp_points >= int(curve[xp_level]):
			xp_points -= int(curve[xp_level])
			xp_level += 1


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
	Mc.entities._test_player = null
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


func _player_at(pos: Vector3) -> FakePlayer:
	var p := FakePlayer.new()
	p.position = pos
	add_child_autofree(p)
	Mc.entities._test_player = p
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
