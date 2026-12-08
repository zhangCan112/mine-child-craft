## panic.gd — pack
## 职责：Panic goal（票 W7-04 契约 1 #3 / W9-01 契约 2）trigger = hurt（data.hurt_by 现状）或 player_near
##   （玩家 ≤ rule("avoid_dist") 且 can_see）；远离刺激源；速度 × avoid_speed_mult / panic_speed_mult；W9-03 契约 4 ink 变体（鱿鱼）：data.ink = squid_ink_ticks 倒计时、速度 × squid_flee_mult、wish3d 直线逃离不寻路
## interface: class_name Panic（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity、rule_util（panic_speed_mult / avoid_dist / avoid_speed_mult / squid_ink_ticks / squid_flee_mult）
## 可测性: headless GUT（test_goals_move.gd ③；test_passive_farm.gd ③④；test_passive_aquatic.gd ⑤）
## 禁止事项: 只用 nav_to / stop_nav / data；hurt_by 由 VanillaPack entity_hurt 订阅写入（W8 接线）
class_name Panic
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const FLEE_DIST := 8.0  # 结构常量：一次逃离的规划距离（格）

@export var trigger: StringName = &"hurt"  # 票 W9-01 契约 2：&"hurt"（现状）| &"player_near"（兔）
@export var speed_mult := 1.0  # rule 缺省回退（数据缺省）
@export var is_target_goal := false
@export var ink := false  # 票 W9-03 契约 4：鱿鱼喷墨——start 写 data.ink = squid_ink_ticks、速度 × squid_flee_mult，ink 归 0 即停

var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)  # 上次寻路目标格（哨兵；每实例）
var _flee_rot := 0  # 逃跑方向 45° 步进尝试（边缘 / 不可达时换向）
var _flee_target := Vector3.ZERO  # 当前逃离规划点（ZERO 哨兵 = 需重算；W9-01 探针：逐刻重算会抖动死锁）
var _last_pos := Vector3.ZERO  # 停滞守卫：窗口起点位置（每实例）
var _stall := 0  # 停滞窗口 tick 计数（10 tick 位移 < 1 格 → 换向重规划）
var _hp_at_ink := -1.0  # 喷墨时的 health（票 W9-03：再受伤才再喷的判据；每实例）


func _init() -> void:
	controls = McGoal.MOVE


func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null


func _source(e: McEntity) -> Node3D:
	if trigger == &"player_near":
		var p := _player()
		if p == null:
			return null
		if e.global_position.distance_to(p.global_position) > _RU.number(&"avoid_dist", 0.0):
			return null
		if not e.can_see(p.global_position + Vector3(0, 1.0, 0)):
			return null
		return p
	var v: Variant = e.data.get("hurt_by")
	if v is Node3D and is_instance_valid(v as Node3D):
		return v as Node3D
	return null


func can_start(e: McEntity) -> bool:
	if ink and _hp_at_ink >= 0.0 and e.health >= _hp_at_ink:
		return false  # 喷墨一次一伤：hurt_by 常驻，再受伤（health 更低）才再喷
	return _source(e) != null and e.health > 0.0


func can_continue(e: McEntity) -> bool:
	if ink:
		return _source(e) != null and int(e.data.get("ink", 0)) > 0  # 不走 can_start 的再受伤门
	return can_start(e)


func start(e: McEntity) -> void:
	var rule_key := &"avoid_speed_mult" if trigger == &"player_near" else &"panic_speed_mult"
	if ink:  # 票 W9-03 契约 4：喷墨标记 + 加速逃逸（视觉 M2）
		e.data["ink"] = int(_RU.number(&"squid_ink_ticks", 0.0))
		_hp_at_ink = e.health
		var flee := _RU.number(&"squid_flee_mult", 1.0)
		if flee > 0.0:
			e.data[&"speed_mult"] = flee
			e.play_anim(&"walk")
			return  # 喷墨逃逸不寻路：tick 写 wish3d（引擎水中分支读）
	e.data[&"speed_mult"] = _RU.number(rule_key, speed_mult)
	e.play_anim(&"walk")
	_ensure_nav(e)


# nav_finished 是 ONE_SHOT 连接（到点即断）——每 tick 补接（到点 / 不可达都经 _on_nav 重规划）
func _ensure_nav(e: McEntity) -> void:
	if not e.nav_finished.is_connected(_on_nav):
		e.nav_finished.connect(_on_nav, CONNECT_ONE_SHOT)


func stop(e: McEntity) -> void:
	e.stop_nav()
	e.data.erase(&"speed_mult")
	e.data.erase("ink")
	e.data.erase("wish3d")
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	_flee_target = Vector3.ZERO
	_stall = 0
	if e.nav_finished.is_connected(_on_nav):
		e.nav_finished.disconnect(_on_nav)


func tick(e: McEntity) -> void:
	if ink:  # 喷墨计时递减（到 0 → can_continue 假 → stop）
		e.data["ink"] = maxi(0, int(e.data.get("ink", 0)) - 1)
	var s := _source(e)
	if s == null:
		return
	if ink:
		var away := e.global_position - s.global_position
		away.y = 0.0
		if away.length() > 0.01:
			var dir := away.normalized()
			e.data["wish3d"] = dir
			e.data["look_at"] = e.global_position + dir
		return
	_ensure_nav(e)
	# 停滞守卫（W9-01 探针实测：nav active 有路径但实体振荡不进 → 10 tick 窗口位移
	# < 1 格判停滞 → 换向重规划解死锁）
	_stall += 1
	if _stall >= 10:
		if e.global_position.distance_to(_last_pos) < 1.0:
			_flee_rot += 1
			_flee_target = Vector3.ZERO
		_last_pos = e.global_position
		_stall = 0
	if _flee_target == Vector3.ZERO:
		_flee_target = _pick_target(e, s)
		_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	var cell := Vector3i(floori(_flee_target.x), 0, floori(_flee_target.z))
	if cell != _nav_cell:  # 目标格变了才重算路径（逐刻重路径 → 原地抖动）
		_nav_cell = cell
		e.nav_to(_flee_target)


# 逃离规划点：远离刺激源 FLEE_DIST（换向经 _flee_rot 45° 步进）
# 票 R2-07 ③：目标钳回已加载列——贴列缘时背向威胁的点落在未加载列（nav_grid 当实心 → 不可达 → 换向 → 往返抖动）。
# 自 _flee_rot 起 8 个 45° 方向逐个试：每方向从 FLEE_DIST 起逐格回退到目标格所在列已加载（Mc.world.is_loaded）；
# 残余距离 < FLEE_DIST/2 视为该方向不可用换下一个；全周未加载 → 原地（nav_to 自身位置 = 立即到点）
func _pick_target(e: McEntity, s: Node3D) -> Vector3:
	var away := e.global_position - s.global_position
	away.y = 0
	if away.length() < 0.01:
		away = Vector3(1, 0, 0)
	var base := away.normalized()
	for k in range(8):
		var dir := base.rotated(Vector3.UP, float(_flee_rot + k) * 0.25 * PI)
		var dist := FLEE_DIST
		while dist >= FLEE_DIST * 0.5:
			var target := e.global_position + dir * dist
			var cell := Vector3i(floori(target.x), 0, floori(target.z))
			if Mc.world.is_loaded(Mc.world.chunk_of(cell)):
				return target
			dist -= 1.0
	return e.global_position


# 寻路回调（一次连接，触发后自动断开）：到点 → 从新位置重选点；不可达 → 换向重选
func _on_nav(reached: bool) -> void:
	if not reached:
		_flee_rot += 1
	_flee_target = Vector3.ZERO
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
