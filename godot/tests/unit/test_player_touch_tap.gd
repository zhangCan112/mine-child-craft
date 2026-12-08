## test_player_touch_tap.gd — test
## 职责：票 R2-07 ① 触屏点按落在非首帧不丢——McPlayer 非首帧按下沿锁存在下一刻首帧被消费一次且仅一次（use / drop / 触屏经典点按 attack），阻断期间的点按不产生消费，外加桌面键鼠「按住 ≥ 2 帧的 just_pressed 仍只消费一次」回归保护
## interface: test_*（GUT）；夹具 = 子类 TapPlayer（关物理回调，测试手动逐物理帧调 _physics_process；覆写 _gameplay_tick / _hotbar_tick 计 _just_pressed 消费次数）+ 手动驱动 McInput._touch_frame 模拟每物理帧的 _touch_once 递减
## 依赖: Mc 门面（input / world）、McPlayer / McInput、helpers/world_reset.gd、GUT
## 可测性: headless GUT（godot-headless.test.js 包装）；帧推进 = 同步调用（不 await，锁定「点按落在刻中第 2 / 3 帧」的相位）；桌面用例跨真实物理帧边界 await 1 次 physics_frame
## 禁止事项: 不经 parse_input_event 注入真实触摸（手势判定归 test_hud_touch_input）；只清场不断言；不写盘；不用墙钟
extends GutTest

const _WorldReset = preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")  # push_rules：手势 rule 门（tap_ticks）

# 消费计数探针：玩法 tick / 快捷栏 tick 只数 _just_pressed，不触发放置 / 丢弃链（零包无 mc:item）
class TapPlayer extends McPlayer:
	var uses: int = 0
	var drops: int = 0
	var attacks: int = 0

	func _gameplay_tick() -> void:
		if _dead:
			return
		_hotbar_tick()  # 快捷栏 / drop 在真玩家的玩法 tick 内消费（保留原调用序）
		if _just_pressed(&"attack"):
			attacks += 1
		if _just_pressed(&"use"):
			uses += 1

	func _hotbar_tick() -> void:
		if Mc.input != null and _just_pressed(&"drop"):
			drops += 1


var _added_use_action: bool = false


func before_each() -> void:
	_WorldReset.reset(self)
	Mc.input._clear_touch()
	Mc.input._set_blocked(false)
	Mc.input._set_touch_mode(true)


func after_each() -> void:
	if _added_use_action:
		Input.action_release(&"mc_use")
		InputMap.erase_action(&"mc_use")
		_added_use_action = false
	Mc.input._set_touch_mode(false)
	_WorldReset.reset_all(self)


# ---- 夹具 ----

# 探针玩家（关树内物理回调；每帧由 _frame 驱动）
func _probe() -> TapPlayer:
	var p := TapPlayer.new()
	add_child_autofree(p)
	p.set_physics_process(false)
	return p


# 一个物理帧：McInput 先于树中其它节点处理（autoload）→ 先递减 _touch_once，再轮到玩家
func _frame(p: TapPlayer) -> void:
	Mc.input._touch_frame()
	p._physics_process(1.0 / 60)


func _frames(p: TapPlayer, n: int) -> void:
	for i in range(n):
		_frame(p)


func _tick(p: TapPlayer) -> void:
	_frames(p, 3)


# 模拟点按到达（McInput._tap_action 非经典分支的写入：只写 _touch_once，不写 _touch_held）
func _tap(action: StringName) -> void:
	Mc.input._touch_once[action] = McInput._JUST_FRAMES


# ---- ① 非首帧点按：锁存 → 下一刻首帧消费一次 ----

# 点按落在刻中第 2 帧（本刻首帧已过）→ 下一刻首帧消费恰一次
func test_tap_use_on_nonfirst_frame_consumed_once() -> void:
	var p := _probe()
	_tick(p)  # 对齐到刻边界（_f 回 −1）
	_frame(p)  # 本刻首帧：无输入
	_tap(&"use")
	assert_eq(int(Mc.input._touch_once.get(&"use", 0)), 2, "夹具：点按脉冲在册")
	_frame(p)  # 第 2 帧：锁存
	_frame(p)  # 第 3 帧：脉冲到期
	assert_eq(p.uses, 0, "刻中不消费（玩法 tick 只在首帧）")
	_frame(p)  # 下一刻首帧：消费
	assert_eq(p.uses, 1, "非首帧点按在下一刻首帧被消费一次（修复前锁存因 is_pressed 假被丢弃 = 0）")
	_tick(p)
	assert_eq(p.uses, 1, "后续刻不再消费（恰一次）")


# 刻中第 3 帧到达的 drop 点按同样只消费一次
func test_tap_drop_exactly_once() -> void:
	var p := _probe()
	_tick(p)
	_frame(p)
	_frame(p)  # 第 2 帧
	_tap(&"drop")
	_frame(p)  # 第 3 帧：锁存
	assert_eq(p.drops, 0, "刻中不丢")
	_frame(p)  # 下一刻首帧
	assert_eq(p.drops, 1, "drop 点按消费一次")
	_tick(p)
	assert_eq(p.drops, 1, "恰一次")


# 阻断（HUD 开屏）期间的点按不产生消费：手势入口 _touch_input 在 _blocked 时早退、_touch_once 不写入 → 无锁存
# （走真实手势入口而非直接调 _tap_action：后者自身无阻断守卫）
func test_pulse_blocked_by_screen_not_consumed() -> void:
	var rules := FX.push_rules({&"tap_ticks": 6, &"tap_dist": 10})
	var p := _probe()
	_tick(p)
	_frame(p)
	Mc.input._set_blocked(true)
	var e := InputEventScreenTouch.new()
	e.index = 0
	e.position = Vector2(200, 80)
	e.pressed = true
	Mc.input._touch_input(e)  # 按下
	e = InputEventScreenTouch.new()
	e.index = 0
	e.position = Vector2(200, 80)
	Mc.input._touch_input(e)  # 松开 = 点按
	assert_true((Mc.input._touch_once as Dictionary).is_empty(), "阻断期点按不产生脉冲")
	assert_false(Mc.input.just_pressed(&"use"), "阻断期 just_pressed 假")
	_frame(p)
	_frame(p)
	_frame(p)
	Mc.input._set_blocked(false)
	_tick(p)
	assert_eq(p.uses, 0, "阻断期间的点按不被消费（不穿透开屏）")
	assert_eq(p.attacks, 0, "经典点按同理")
	FX.pop_rules(rules)


# ---- 桌面键鼠回归：按住跨 ≥ 2 帧的 just_pressed 仍只消费一次 ----

# 桌面 just_pressed 的沿以引擎帧计（同一渲染帧内手动连调多次 _physics_process 仍为真）→ 本用例每步跨真实物理帧，
# 玩家仍由测试手动驱动（树内物理回调已关）
func _live_frame(p: TapPlayer) -> void:
	await get_tree().physics_frame
	p._physics_process(1.0 / 60)


# 右键在第 2 帧按下并一直按住 → 下一刻首帧消费一次，按住期间不重复
func test_desktop_hold_just_pressed_consumed_once() -> void:
	var p := _probe()
	if not InputMap.has_action(&"mc_use"):
		InputMap.add_action(&"mc_use")
		_added_use_action = true
	Mc.input._set_touch_mode(false)
	await _live_frame(p)  # 首帧
	await _live_frame(p)  # 第 2 帧
	Input.action_press(&"mc_use")
	await _live_frame(p)  # 第 3 帧：just_pressed 真 → 锁存（引擎帧沿以真实物理帧计，须跨帧）
	assert_true(p._just_latched.has(&"use"), "非首帧按下沿已锁存")
	assert_eq(p.uses, 0, "刻中不消费")
	await _live_frame(p)  # 下一刻首帧：is_action_just_pressed 转假、is_action_pressed 仍真 → 走锁存消费
	assert_eq(p.uses, 1, "按住型 just_pressed 消费一次")
	for i in 6:
		await _live_frame(p)
	assert_eq(p.uses, 1, "按住期间不重复消费")
	Input.action_release(&"mc_use")
