## avoid.gd — pack
## 职责：Avoid goal（票 W7-04 契约 1 #9 / W9-01 契约 2 补 player 分支）：@export mob_tag（def.id 或
##   category 匹配）实体 ≤ 6 格 → 远离；mob_tag == &"player" → 躲玩家（_player() 同 tempt 写法）
## interface: class_name Avoid（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity / Mc.entities.all()、rule_util（follow_speed_mult）
## 可测性: headless GUT（tests/unit/test_goals_move.gd ⑦：替身实体 6 格内 can_start 真、远离方向断言）
## 禁止事项: 只用 nav_to / stop_nav / data；扫描用 Mc.entities.all() 每决策刻一次（tick 缓存）
class_name Avoid
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const RANGE := 6.0  # 结构常量：bedrock avoid_mob_type 缺省感知半径（格）
const FLEE_DIST := 8.0  # 结构常量：一次逃离的规划距离（格）

@export var mob_tag: StringName = &""  # 匹配 def.id / def.category；&"player" = 躲玩家（W9-01 契约 2）
@export var speed_mult := 1.0
@export var is_target_goal := false

var _threat: Node3D = null  # 每实例缓存（can_start 决策刻扫、tick 用；player 分支为 McPlayer）
var _nav_cell := Vector3i(1 << 28, 0, 1 << 28)  # 上次寻路目标格（哨兵；每实例）
var _flee_rot := 0  # 逃跑方向 45° 步进尝试（边缘 / 不可达时换向）


func _init() -> void:
	controls = McGoal.MOVE


func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null


func _match(e: McEntity, other: McEntity) -> bool:
	if other == e or other.def == null or other.health <= 0.0:
		return false
	if mob_tag == &"":
		return false
	return other.def.id == mob_tag or other.def.category == mob_tag


func _scan(e: McEntity) -> Node3D:
	if mob_tag == &"player":  # 票 W9-01 契约 2：躲玩家分支
		var p := _player()
		if p != null and e.global_position.distance_to(p.global_position) <= RANGE:
			return p
		return null
	for other in Mc.entities.all():
		if _match(e, other) and e.global_position.distance_to(other.global_position) <= RANGE:
			return other
	return null


func can_start(e: McEntity) -> bool:
	_threat = _scan(e)
	return _threat != null


func can_continue(e: McEntity) -> bool:
	if _threat == null or not is_instance_valid(_threat):
		return false
	# 票 W9-02 验收⑦：逃离持续到 avoid_dist（豹猫 ≥ 8 格；检测半径 RANGE 只管触发）
	var bound := maxf(_RU.number(&"avoid_dist", 0.0), RANGE)
	return e.global_position.distance_to(_threat.global_position) <= bound


func start(e: McEntity) -> void:
	# 票 W9-02：player 分支读 avoid_speed_mult（计划 §1.8 读点口径；mob 分支保持 follow_speed_mult）
	var key := &"avoid_speed_mult" if mob_tag == &"player" else &"follow_speed_mult"
	e.data[&"speed_mult"] = _RU.number(key, speed_mult)
	e.play_anim(&"walk")
	if not e.nav_finished.is_connected(_on_nav):
		e.nav_finished.connect(_on_nav, CONNECT_ONE_SHOT)


func stop(e: McEntity) -> void:
	e.stop_nav()
	_threat = null
	e.data.erase(&"speed_mult")
	_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
	if e.nav_finished.is_connected(_on_nav):
		e.nav_finished.disconnect(_on_nav)


func tick(e: McEntity) -> void:
	if _threat == null:
		return
	# nav_finished 是 ONE_SHOT 连接（到点即断）——每 tick 补接（同 panic 口径；否则二次到点后
	# _flee_target 不清零 + cell 不变 ⇒ 永久冻结在原地，票 W9-02 探针实测）
	if not e.nav_finished.is_connected(_on_nav):
		e.nav_finished.connect(_on_nav, CONNECT_ONE_SHOT)
	var away := e.global_position - _threat.global_position
	away.y = 0
	if away.length() < 0.01:
		return
	# 票 R2-07 ③（与 panic._pick_target 同式，包内不互相依赖）：目标钳回已加载列——自 _flee_rot 起 8 个 45°
	# 方向逐个试，每方向从 FLEE_DIST 起逐格回退到目标格所在列已加载；残余 < FLEE_DIST/2 换向；全周未加载 → 原地
	var base := away.normalized()
	var target := e.global_position
	for k in range(8):
		var dir := base.rotated(Vector3.UP, float(_flee_rot + k) * 0.25 * PI)
		var dist := FLEE_DIST
		while dist >= FLEE_DIST * 0.5:
			var cand := e.global_position + dir * dist
			if Mc.world.is_loaded(Mc.world.chunk_of(Vector3i(floori(cand.x), 0, floori(cand.z)))):
				target = cand
				break
			dist -= 1.0
		if target != e.global_position:
			break
	var cell := Vector3i(floori(target.x), 0, floori(target.z))
	if cell != _nav_cell:  # 目标格变了才重算路径（逐刻重路径 → 原地抖动）
		_nav_cell = cell
		e.nav_to(target)


# 寻路失败 → 换向重试（一次连接，触发后自动断开）
func _on_nav(reached: bool) -> void:
	if not reached:
		_flee_rot += 1
		_nav_cell = Vector3i(1 << 28, 0, 1 << 28)
