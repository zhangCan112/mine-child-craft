## test_item_entity.gd — test
## 职责：W2-05 掉落物实体用例——拾取延迟 10/40、合并 0.75、消失 6000（卸载暂停）、满包留原地、
##   重力 / 地面摩擦序列、实体持久化快照 round-trip 与未加载列挂起恢复
## interface: test_*（GUT）；FakePlayer 替身（Mc.game.player 属 W2-03，落地前经 Mc.entities._test_player 注入）
## 依赖: Mc.entities / world / packs / events、McInventory / McStack、GUT
## 可测性: headless GUT（godot-headless.test.js 包装）；tick 推进 = await 3 物理帧
extends GutTest

const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"

var _picked: Array = []


# 玩家替身：inventory（36 格）+ add_xp（契约 7 曲线，W2-03 在 mc_player 实装同一口径）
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
	_fixture_column()
	_picked = []


func after_each() -> void:
	Mc.entities._test_player = null
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")


func _fixture_column() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)


# 平地：64×64 StaticBody 顶面 y = 0（LAYER_BLOCK = 1）
func _fixture_floor() -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(64, 1, 64)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(0, -0.5, 0)
	add_child_autofree(body)


func _make_player(pos: Vector3) -> FakePlayer:
	var p := FakePlayer.new()
	p.position = pos
	add_child_autofree(p)
	Mc.entities._test_player = p
	return p


func _item(id: StringName, count: int, pos: Vector3, thrown := false) -> McEntity:
	var data := {"stack": {"item_id": id, "count": count, "data": {}}}
	if thrown:
		data["thrown"] = true
	return Mc.entities.spawn(&"mc:item", pos, data)


# 推进 n 个引擎 tick（每 tick 3 物理帧；physics_frame 在节点处理前发出 → 末尾以 process_frame 等末帧处理完）
func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame


# ① 自然掉落：第 9 tick 不拾、第 10 tick 入包 + item_picked_up 载荷类型
func test_natural_pickup_delay() -> void:
	_fixture_floor()
	var p := _make_player(Vector3(4.5, 0, 0.5))
	Mc.events.on(&"item_picked_up", func(pl, st: McStack) -> void:
		_picked.append([pl, st]))
	var e := _item(&"minecraft:stick", 1, Vector3(4.5, 0.4, 0.5))
	await _ticks(9)
	assert_eq(p.inventory.count_of(&"minecraft:stick"), 0, "第 9 tick 未拾取")
	assert_true(is_instance_valid(e), "实体仍在")
	await _ticks(1)
	assert_eq(p.inventory.count_of(&"minecraft:stick"), 1, "第 10 tick 入包")
	assert_eq(_picked.size(), 1, "item_picked_up 恰一次")
	if _picked.size() == 1:
		assert_true(_picked[0][0] is Node3D, "载荷 1 = 玩家节点")
		assert_true(_picked[0][1] is McStack, "载荷 2 = API §3.10 McStack")
		assert_eq((_picked[0][1] as McStack).item_id, &"minecraft:stick", "McStack.item_id")
		assert_eq((_picked[0][1] as McStack).count, 1, "McStack.count")


# ② 丢弃（thrown）：第 39 tick 不拾、第 40 tick 拾
func test_thrown_pickup_delay() -> void:
	_fixture_floor()
	var p := _make_player(Vector3(4.5, 0, 0.5))
	var e := _item(&"minecraft:stick", 1, Vector3(4.5, 0.4, 0.5), true)
	assert_eq(e._pickup_delay, 40, "thrown 初值 = rule pickup_delay_thrown_ticks")
	await _ticks(39)
	assert_eq(p.inventory.count_of(&"minecraft:stick"), 0, "第 39 tick 未拾取")
	await _ticks(1)
	assert_eq(p.inventory.count_of(&"minecraft:stick"), 1, "第 40 tick 拾取")


# ③ 合并：0.75 并、0.76 不并、不同 id 不并
func test_merge_distance() -> void:
	_fixture_floor()
	var a := _item(&"minecraft:stick", 32, Vector3(4, 0.1, 0.5))
	var b := _item(&"minecraft:stick", 32, Vector3(4.75, 0.1, 0.5))
	await _ticks(1)
	assert_eq(Mc.entities.all().size(), 1, "相距 0.75 → 下一 tick 并为一堆")
	if not Mc.entities.all().is_empty():
		assert_eq(a._stack().count, 64, "合并后 count = 64")
	# 0.76：不合
	var c := _item(&"minecraft:stick", 32, Vector3(8, 0.1, 0.5))
	var d := _item(&"minecraft:stick", 32, Vector3(8.76, 0.1, 0.5))
	await _ticks(1)
	assert_eq(Mc.entities.all().size(), 3, "相距 0.76 → 不合并（余 a+c+d）")
	# 不同 id：不合
	var f := _item(&"minecraft:dirt", 32, Vector3(12, 0.1, 0.5))
	var g := _item(&"minecraft:apple", 32, Vector3(12.5, 0.1, 0.5))
	await _ticks(1)
	assert_eq(Mc.entities.all().size(), 5, "不同 id → 不合并（a+c+d+f+g）")


# ④ 消失 6000（加速置 _age）+ 卸载列暂停计时
func test_despawn_and_unload_pause() -> void:
	_fixture_floor()
	var e := _item(&"minecraft:stick", 1, Vector3(6.5, 0.1, 0.5))
	e._age = 5999
	await _ticks(2)
	assert_true(not is_instance_valid(e), "age 5999 再 2 tick → 消失")
	var e2 := _item(&"minecraft:stick", 1, Vector3(6.5, 0.1, 0.5))
	Mc.world._columns.erase(Vector2i.ZERO)
	await _ticks(3)
	assert_eq(e2._age, 0, "列卸载 → _age 暂停不增")
	_fixture_column()
	await _ticks(1)
	assert_eq(e2._age, 1, "列恢复 → 继续计时")


# ⑤ 满包：36 格全满 → 实体留原地、_pickup_delay = 防抖延迟
func test_full_inventory_stays() -> void:
	_fixture_floor()
	var p := _make_player(Vector3(4.5, 0, 0.5))
	for i in range(36):
		var s := McStack.new()
		s.item_id = &"minecraft:dirt"
		s.count = 64
		p.inventory.set_slot(i, s)
	var e := _item(&"minecraft:dirt", 5, Vector3(4.5, 0.4, 0.5))
	await _ticks(10)
	assert_true(is_instance_valid(e), "满包 → 实体留在原地")
	assert_eq(e.data["stack"]["count"], 5, "count 不变")
	assert_eq(e._pickup_delay, 10, "防抖 _pickup_delay = rule pickup_delay_ticks")
	assert_eq(p.inventory.count_of(&"minecraft:dirt"), 36 * 64, "包未变")


# ⑥ 重力：落地 tick 数与 v=(v-0.04)×0.98 序列一致（±1）；落地后水平速度每 tick ×0.91
func test_gravity_and_friction() -> void:
	_fixture_floor()
	var e := _item(&"minecraft:stick", 1, Vector3(8.5, 10, 0.5))
	var sim_y := 10.0
	var sim_v := 0.0
	var sim_ticks := 0
	while sim_y > 0.0 and sim_ticks < 200:
		sim_y += sim_v
		if sim_y < 0.0:
			sim_y = 0.0
		sim_v = (sim_v - 0.04) * 0.98
		sim_ticks += 1
	var real_ticks := 0
	while real_ticks < 200:
		await _ticks(1)
		real_ticks += 1
		if is_instance_valid(e) and e.is_on_floor():
			break
	assert_true(is_instance_valid(e), "实体落地仍在")
	assert_almost_eq(e.global_position.y, 0.0, 0.05, "落在地面 y = 0")
	assert_true(absi(real_ticks - sim_ticks) <= 1,
		"落地 tick 实测 %d vs 序列 %d（±1）" % [real_ticks, sim_ticks])
	# 地面摩擦：初速 10 格/秒 → 每 tick _v.x × 0.91
	e.launch(Vector3(10, 0, 0))
	for i in range(5):
		var prev: float = e._v.x
		await _ticks(1)
		assert_almost_eq(e._v.x, prev * 0.91, 0.0001, "落地后水平 _v.x × 0.91（第 %d tick）" % i)


# ④(存档) 实体快照 round-trip：3 掉落物 + 1 经验球；未加载列挂起 → 列就绪恢复
func test_save_list_roundtrip_and_pending() -> void:
	_fixture_floor()
	var e1 := _item(&"minecraft:stick", 3, Vector3(4, 0.1, 0.5))
	var e2 := _item(&"minecraft:dirt", 7, Vector3(6, 0.1, 0.5))
	var e3 := _item(&"minecraft:apple", 1, Vector3(8, 0.1, 0.5))
	var orb := Mc.entities.spawn(&"mc:xp_orb", Vector3(10, 0.1, 0.5), {"value": 5})
	var snap := Mc.entities._save_list()
	assert_eq(snap.size(), 4, "快照收 3 item + 1 xp_orb")
	for e in [e1, e2, e3, orb]:
		Mc.entities._forget(e)
		e.free()
	assert_eq(Mc.entities.all().size(), 0, "清场")
	Mc.entities._load_list(snap)
	assert_eq(Mc.entities.all().size(), 4, "load 后同位置同 data 各一")
	var ok := 0
	for entry in snap:
		for e in Mc.entities.all():
			var pos_a: Array = entry["pos"]
			var pos := Vector3(pos_a[0], pos_a[1], pos_a[2])
			if e.position.distance_to(pos) < 0.001 \
					and JSON.stringify(e.data) == JSON.stringify(entry["data"]):
				ok += 1
	assert_eq(ok, 4, "位置与 data 全部对上")
	# 未加载列：挂起不出现；列就绪后下一物理帧恢复
	Mc.world._columns.erase(Vector2i.ZERO)
	var pend := [{"id": "mc:item", "pos": [12.5, 0.1, 0.5],
		"data": {"stack": {"item_id": "minecraft:stick", "count": 2, "data": {}}}}]
	Mc.entities._load_list(pend)
	assert_eq(Mc.entities.all().size(), 4, "列未加载 → 实体不出现")
	_fixture_column()
	await get_tree().physics_frame
	await get_tree().process_frame
	assert_eq(Mc.entities.all().size(), 5, "列就绪 → 挂起实体恢复")


# T3 对照：引擎读数全经 rule（本用例改 rule 赢家即改变行为）
func test_rules_drive_behavior() -> void:
	_fixture_floor()
	assert_almost_eq(float(Rule.value(&"item_merge_dist")), 0.75, 0.0001, "vanilla 包供 0.75")
	assert_eq(int(Rule.value(&"item_despawn_ticks")), 6000, "vanilla 包供 6000")
	assert_eq(int(Rule.value(&"pickup_delay_ticks")), 10, "vanilla 包供 10")
	assert_eq(int(Rule.value(&"pickup_delay_thrown_ticks")), 40, "vanilla 包供 40")
