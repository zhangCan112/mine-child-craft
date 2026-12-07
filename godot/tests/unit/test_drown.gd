## test_drown.gd — test
## 职责：票 W6-01 验收 4 —— 溺水结算：眼格入水 _air −1/t、300 t 归零后每 20 t −2 HP、出水回满 / 脚格不计 / air 150 → 5 泡（W4-01 回归）/ _mine_ctx 水下
## interface: test_air_countdown_then_damage · test_out_of_water_refills · test_feet_only_not_counted · test_hud_air_bubbles · test_mine_ctx_underwater
## 依赖: Mc 门面、vanilla 包（water is_fluid）、McPlayer、internal/hud_air、GUT
## 可测性: headless GUT；夹具 edit 造水池（R8 口径）+ StaticBody 地面；直推 _survival_tick
## 禁止事项: 等待环带超时保护；不做游泳物理断言（W6-03）
extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const HudAir := preload("res://mc_engine/internal/hud/hud_air.gd")
const RuleDefaults := preload("res://mc_engine/internal/rule_defaults.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const VANILLA := "res://packs/vanilla"

const BASE := Vector3i(4, 70, 4)  # 池心：脚格 y=70、眼格 y=71（脚 70 → 眼 71.62）

var _player: McPlayer = null


func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	_player = null


func after_each() -> void:
	if _player != null and is_instance_valid(_player):
		_player.free()
	_player = null
	# W5 审查 §4：Mc.world._end()（含 _light_cols / 容器）+ 释放 Mc.game.player + 卸包 + 释放 mc_* 动作
	_WorldReset.reset_all(self)


# ---- 夹具 ----

# 地面 StaticBody：顶面 y = 70（box 中心 y=69.5）
func _floor_at_y70() -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(200, 1, 4)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(50, 69.5, 2.0)
	add_child_autofree(body)


# 水池：3×3 水平范围，y ∈ [70, top]（top = 72 全池 / 70 仅脚层）
func _pool(top_y: int) -> void:
	for y in range(70, top_y + 1):
		for dx in range(3):
			for dz in range(3):
				var p := Vector3i(3 + dx, y, 3 + dz)
				assert_true(Mc.world.edit(p, Mc.blocks.state(&"minecraft:water"), &"generation"))


func _player_in_pool() -> McPlayer:
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.teleport(Vector3(4.5, 70, 4.5))
	_player.set("_air", int(RuleDefaults.value(&"air_max_ticks")))
	_player.set("_health", 20.0)
	return _player


# 直接推进 _survival_tick（不经物理帧 → 无敌帧不衰减，手动模拟；照 test_survival ⑤ 口径）
func _tick(n: int) -> void:
	for i in range(n):
		_player._survival_tick()
		_player.set("_invuln", maxi(0, int(_player.get("_invuln")) - 1))


# ① 眼格入水：_air 每刻 −1；300 tick 后 _air == 0；之后每 20 tick −2 HP
func test_air_countdown_then_damage() -> void:
	_floor_at_y70()
	_pool(72)
	var p := _player_in_pool()
	var stats := {"n": 0}
	p.stats_changed.connect(func(_pl) -> void: stats["n"] += 1)
	_tick(10)
	assert_eq(int(p.air), int(RuleDefaults.value(&"air_max_ticks")) - 10, "入水每刻 −1")
	assert_gt(stats["n"], 0, "_air 变化发 stats_changed")
	_tick(int(RuleDefaults.value(&"air_max_ticks")) - 10)
	assert_eq(int(p.air), 0, "300 tick 后 _air == 0")
	assert_eq(p.health, 20.0, "憋气期不掉血")
	_tick(int(RuleDefaults.value(&"drown_damage_ticks")))
	assert_eq(p.health, 18.0, "air 0 后每 20 tick −2")
	_tick(int(RuleDefaults.value(&"drown_damage_ticks")))
	assert_eq(p.health, 16.0, "再 20 tick −2（≈ 2 HP/s，V#47）")


# ② 出水 → _air 回满 300、不再扣血
func test_out_of_water_refills() -> void:
	_floor_at_y70()
	_pool(72)
	var p := _player_in_pool()
	_tick(50)
	assert_lt(int(p.air), int(RuleDefaults.value(&"air_max_ticks")), "水下已耗气")
	p.teleport(Vector3(30.5, 70, 0.5))  # 池外
	_tick(1)
	assert_eq(int(p.air), int(RuleDefaults.value(&"air_max_ticks")), "出水回满 300")
	_tick(100)
	assert_eq(p.health, 20.0, "出水不再扣血")
	assert_eq(int(p.air), int(RuleDefaults.value(&"air_max_ticks")), "air 保持满")


# ③ 仅脚格入水（眼格在外）→ _air 不变
func test_feet_only_not_counted() -> void:
	_floor_at_y70()
	_pool(70)  # 只有 y=70 脚层水，眼格 71 为空气
	var p := _player_in_pool()
	_tick(50)
	assert_eq(int(p.air), int(RuleDefaults.value(&"air_max_ticks")), "脚格入水眼格在外 → 不计")
	assert_eq(p.health, 20.0, "不掉血")


# ④ _air == 150 → hud_air 5 泡（W4-01 断言回归，air_max 经 rule = 300）
func test_hud_air_bubbles() -> void:
	_floor_at_y70()
	_pool(72)
	var p := _player_in_pool()
	var air: Control = HudAir.new()
	add_child_autofree(air)
	air.bind(p)
	p.set("_air", 150)
	p.stats_changed.emit(p)
	var bubbles: Array = air.get("_bubbles")
	var n := 0
	for b in bubbles:
		if b.visible:
			n += 1
	assert_eq(n, 5, "air 150 / 300 → 5 泡")
	p.set("_air", 300)
	p.stats_changed.emit(p)
	assert_false(air.visible, "满气 → 组件隐藏")


# ⑤ _mine_ctx().is_underwater 随眼格为真（票 W6-03：_mine_ctx 复用 _head_in_water 字段 →
# 传送后先 _update_fluid_state() 刷新）
func test_mine_ctx_underwater() -> void:
	_floor_at_y70()
	_pool(72)
	var p := _player_in_pool()
	p._update_fluid_state()
	assert_true(bool(p._mine_ctx()["is_underwater"]), "眼格在水 → is_underwater true")
	p.teleport(Vector3(30.5, 70, 0.5))
	p._update_fluid_state()
	assert_false(bool(p._mine_ctx()["is_underwater"]), "出水 → false")
