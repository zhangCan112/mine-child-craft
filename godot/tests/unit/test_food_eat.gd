## test_food_eat.gd — test
## 职责：票 W6-01 验收 3 —— 进食状态机：32 tick 完成 / 取消不返还 / 满饥饿不开吃 / 减速禁疾跑 / 换格 / 受伤 / 非食物 / feed 钳 ≤ hunger
## interface: test_apple_32_ticks · test_release_at_20_cancels · test_full_hunger_no_eat · test_eat_slow_and_no_sprint · test_slot_switch_cancels · test_damage_cancels · test_stick_not_food · test_feed_clamp_to_hunger
## 依赖: Mc 门面、vanilla 包、McPlayer、GUT（夹具同 W5-04：vanilla 先载 + 自建列 + Input 驱动）
## 可测性: headless GUT（godot-headless.test.js 包装）；tick 推进 = 等 Mc.clock.tick_count 前进（信号 / 帧等待环，超时保护）
## 禁止事项: 等待环带超时保护；不测进食动画 / 音效（M2）
extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const VANILLA := "res://packs/vanilla"
const APPLE := &"minecraft:apple"
const STICK := &"minecraft:stick"
const BEEF := &"minecraft:cooked_beef"
# 提速：纯 tick 驱动（判定全按 tick 数，McClock 按帧计刻）→ 240 tps；全量 240 tps 实测全绿 11.2s → 2.9s
const FAST_TPS := 240
# 基线步速 4.317 格/s（V#10：accel ÷ (1−drag) = 0.2159 格/刻；无单一 rule，仅作健全性阈值量级）
const WALK_SPEED := 4.317


var _player: McPlayer = null


func before_each() -> void:
	# 票面夹具口径：load(vanilla) 先于世界使用（rule 表先就位，eat_ticks 32 等才有原版值）
	Engine.physics_ticks_per_second = FAST_TPS
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	assert_true(Mc.world.edit(Vector3i(4, 0, 4), Mc.blocks.state(&"minecraft:dirt"), &"generation"))
	_player = null


func after_each() -> void:
	Engine.physics_ticks_per_second = 60  # 复位（before_each 提到 FAST_TPS）
	if _player != null and is_instance_valid(_player):
		_player.free()
	_player = null
	# W5 审查 §4：Mc.world._end()（含 _light_cols / 容器）+ 释放 Mc.game.player + 卸包 + 释放 mc_* 动作
	_WorldReset.reset_all(self)


# ---- 夹具 ----

func _floor() -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(200, 1, 100)  # 覆盖用例 z 0.5/2.5/3.5（窄条会让外侧玩家掉落 → 位移口径失真）
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(50, -0.5, 49.5)
	add_child_autofree(body)


func _player_at(pos: Vector3) -> McPlayer:
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.global_position = pos
	_player.rotation.y = -PI / 2
	return _player


# 等 tick 必须信号等待 + 以 Mc.clock.tick_count 为准：240 tps 下按物理帧数刻会偶发偏 1 刻
# （W7-04 收口实测：test_apple_32_ticks「31 tick 无变化」得 14、减速基线 0.494、松手未取消 间歇红）。
# 以被测玩家（_player）的刻为准：McPlayer._f 每 3 物理帧计一刻（与 McClock 相位无关）→ 等 _f 回 0 即 1 玩家刻；
# 松手 / 按键在刻间生效，下一刻必被 _gameplay_tick 看到。
# 环带超时保护：单刻等待超过 240 物理帧视为玩家未推进 → 失败返回
func _ticks(n: int) -> void:
	var p: McPlayer = _player
	for i in range(n):
		var frames := 0
		while int(p.get("_f")) == 0:  # 先离开本刻（上一刻刚观测到 0），再等下一刻
			await get_tree().physics_frame
		while int(p.get("_f")) != 0:
			await get_tree().physics_frame
			frames += 1
			if frames > 240:
				fail_test("等待玩家刻超时（McPlayer._f 未回 0）")
				return
	await get_tree().process_frame


func _give(id: StringName, count := 3) -> void:
	_player.inventory.set_slot(0, Mc.items.stack(id, count))


# ① 饥饿 10、手持苹果：31 tick 无变化；第 32 tick hunger 14、饱和 +2.4、栈 −1、stats_changed
func test_apple_32_ticks() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 10
	p.set("_saturation", 0.0)
	_give(APPLE)
	var stats := {"n": 0}
	p.stats_changed.connect(func(_pl) -> void: stats["n"] += 1)
	Input.action_press(&"mc_use")
	await _ticks(31)
	assert_eq(p.hunger, 10, "31 tick 无变化")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "31 tick 栈不减")
	assert_eq(int(p.get("_eat_left")), 1, "还剩 1 tick")
	await _ticks(1)
	assert_eq(p.hunger, 14, "第 32 tick：10 + 4 = 14")
	assert_almost_eq(float(p.saturation), 2.4, 0.001, "饱和 = min(14, 0 + 2.4)")
	assert_eq(int(p.inventory.get_slot(0).count), 2, "栈 −1")
	assert_gt(stats["n"], 0, "stats_changed 已发")


# ② 第 20 tick 松手 → 取消不返还；再按从 32 重计
func test_release_at_20_cancels() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 10
	p.set("_saturation", 0.0)
	_give(APPLE)
	Input.action_press(&"mc_use")
	await _ticks(20)
	Input.action_release(&"mc_use")
	await _ticks(1)
	assert_eq(int(p.get("_eat_left")), 0, "松手 → 取消")
	assert_eq(p.hunger, 10, "取消不返还")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "取消不扣物品")
	Input.action_press(&"mc_use")
	await _ticks(32)
	assert_eq(p.hunger, 14, "再按从 32 重计 → 完成")
	assert_eq(int(p.inventory.get_slot(0).count), 2, "完成扣 1")


# ③ 饥饿 20 → 不开吃
func test_full_hunger_no_eat() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 20
	_give(APPLE)
	Input.action_press(&"mc_use")
	await _ticks(35)
	assert_eq(int(p.get("_eat_left")), 0, "饥饿满不开吃")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "栈不减")


# ④ 进食中 10 tick 水平位移 = 非进食的 0.2 倍（±10%）；按疾跑键 _sprint == false
# 偏差记票尾：进食在 _gameplay_tick 开吃、_pre_move 已跑完 → 首 tick 仍全速 wish；
# 两侧各 1 tick 预热（计时从第 2 tick 起），量测窗口内全程口径一致
func test_eat_slow_and_no_sprint() -> void:
	_floor()
	# 基线：饥饿 20（不开吃）持苹果按 use + 前进；预热 1 tick 后量 10 tick
	var p := _player_at(Vector3(2, 0, 0.5))
	p.hunger = 20
	p.set("_saturation", 0.0)
	_give(APPLE)
	Input.action_press(&"mc_use")
	Input.action_press(&"mc_forward")
	await _ticks(1)
	var x0: float = p.global_position.x
	await _ticks(10)
	var base_x: float = p.global_position.x - x0
	Input.action_release(&"mc_use")
	Input.action_release(&"mc_forward")
	# 进食：饥饿 10（第 1 预热 tick 开吃）→ 量测窗口内全程减速
	var q := _player_at(Vector3(2, 0, 2.5))
	q.hunger = 10
	q.set("_saturation", 0.0)
	_give(APPLE)
	Input.action_press(&"mc_use")
	Input.action_press(&"mc_forward")
	await _ticks(1)
	assert_gt(int(q.get("_eat_left")), 0, "预热 tick 已开吃")
	var ex0: float = q.global_position.x
	await _ticks(10)
	var eat_x: float = q.global_position.x - ex0
	Input.action_release(&"mc_use")
	Input.action_release(&"mc_forward")
	# 健全性阈值随 tps 折算：速度按刻设定、位移按 velocity × 1/tps 每帧积分 ⇒ 240 tps 下每刻位移 = 60 tps 的
	# 60/FAST_TPS；10 刻基线 ≈ 4.317 × 0.5 × 0.25 ≈ 0.54 格（原固定阈值 0.5 骑线 → 间歇红）
	var base_min: float = WALK_SPEED * 0.5 * (60.0 / float(FAST_TPS)) * 0.8
	assert_gt(base_x, base_min, "基线在走（%f > %f）" % [base_x, base_min])
	assert_almost_eq(eat_x, base_x * float(Rule.read(&"eat_slow_mult", 0.0)), base_x * 0.1,
			"进食中位移 ≈ 基线 × eat_slow_mult（±10%）")
	# 禁疾跑：进食中按疾跑
	var r := _player_at(Vector3(2, 0, 3.5))
	r.hunger = 10
	r.set("_saturation", 0.0)
	_give(APPLE)
	Input.action_press(&"mc_use")
	Input.action_press(&"mc_sprint")
	await _ticks(2)
	assert_gt(int(r.get("_eat_left")), 0, "进食中")
	assert_false(r._sprint, "进食中按疾跑键 → _sprint == false")
	Input.action_release(&"mc_use")
	Input.action_release(&"mc_sprint")


# ⑤ 进食中 hotbar_2 换格 → 取消
func test_slot_switch_cancels() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 10
	p.set("_saturation", 0.0)
	_give(APPLE)
	Input.action_press(&"mc_use")
	await _ticks(5)
	assert_gt(int(p.get("_eat_left")), 0, "进食中")
	Input.action_press(&"mc_hotbar_2")
	await _ticks(1)
	Input.action_release(&"mc_hotbar_2")
	assert_eq(int(p.get("_eat_left")), 0, "换格 → 取消")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "取消不扣物品")


# ⑥ 进食中 damage(1, {kind: attack}) → 取消
func test_damage_cancels() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 10
	p.set("_saturation", 0.0)
	_give(APPLE)
	Input.action_press(&"mc_use")
	await _ticks(5)
	assert_gt(int(p.get("_eat_left")), 0, "进食中")
	assert_true(p.damage(1.0, {"kind": &"attack"}), "实际受伤")
	assert_eq(int(p.get("_eat_left")), 0, "受伤 → 取消进食")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "取消不扣物品")
	Input.action_release(&"mc_use")


# ⑦ 木棍（非食物）不触发
func test_stick_not_food() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 10
	_give(STICK)
	Input.action_press(&"mc_use")
	await _ticks(40)
	assert_eq(int(p.get("_eat_left")), 0, "非食物不开吃")
	assert_eq(p.hunger, 10, "饥饿不变")
	assert_eq(int(p.inventory.get_slot(0).count), 3, "栈不减")
	Input.action_release(&"mc_use")


# ⑧ 饥饿 19、饱和 19 吃熟猪排（8/12.8）→ 饥饿 20、饱和 20（钳 ≤ hunger）
func test_feed_clamp_to_hunger() -> void:
	var p := _player_at(Vector3(4.5, 0, 4.5))
	p.hunger = 19
	p.set("_saturation", 19.0)
	_give(BEEF)
	Input.action_press(&"mc_use")
	await _ticks(32)
	assert_eq(p.hunger, 20, "19 + 8 → 钳 20")
	assert_almost_eq(float(p.saturation), 20.0, 0.001, "饱和钳 ≤ hunger")
	assert_eq(int(p.inventory.get_slot(0).count), 2, "栈 −1")
	Input.action_release(&"mc_use")
