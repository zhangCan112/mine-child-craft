## swim.gd — pack
## 职责：Swim goal（票 W9-03 契约 2/5 重写，水生通用）：can_start 恒真常驻（引擎按 category aquatic 自动切水中积分，goal 不判水）；tick = 有 data.target → wish3d 朝目标 ｜ 玩家 ≤ avoid_dist → 远离 ｜ 每 wander_interval 取球内随机目标（钳 [池底+0.5, 水面−1.0]、须在流体，折半重取；离水 = 挣扎方向）；leap 海豚贴水面 launch + 持续上冲；bottom 美西螈 wish_y 负 = 水底行走；amphibious 两栖变体（W11-02 海龟裁决，plan §1.1）每 tick 归零 data._dry ⇒ 离水免窒息（goal tick 在 _tick_mob 前，mc_entity.gd:152→165 顺序锁）
## interface: class_name Swim（extends McGoal；controls = MOVE）
## 依赖: McGoal / McEntity（target / rng / launch）、rule_util、Mc.world.get_block
## 可测性: headless GUT（tests/unit/test_goals_move.gd ⑦ 朝目标；test_passive_aquatic.gd ②⑥⑧⑨）
## 禁止事项: 只写 data["wish3d"] / ["wish_y"] / ["look_at"] / ["cd_leap"]；不做网格寻路；随机只用 e.rng
class_name Swim
extends McGoal

const _RU := preload("res://packs/vanilla/goals/rule_util.gd")

const SURFACE_SCAN := 8  # 结构常量：向上扫非流体格的探测上限（票 W9-03 提示 ≤ 8 次）
const SURFACE_MARGIN := 1.0  # 结构常量：目标钳水面下 1 格（票 W9-03 契约 2）
const FLOOR_MARGIN := 0.5  # 结构常量：目标钳池底上 0.5（票 W9-03 契约 2）
const ARRIVE := 0.3  # 结构常量：距目标 < 0.3 取新目标（票 W9-03 契约 2）
const PROBE := 0.75  # 结构常量：前进探测距（下一刻身格中点不落空气；结构阈值）
const RETRIES := 4  # 结构常量：目标不在水体时距离折半重取次数
const LEAP_NEAR := 1.5  # 结构常量：海豚自身距水面 ≤ 1.5 格才跃出（票契约 5 的 1.2 为目标口径；到点停距 0.3 取 1.5 更稳）
const LEAP_CD := 100  # 结构常量：跃出冷却 tick（票 W9-03 契约 5）
const SINK := 0.1  # 结构常量：水底行走向下 wish（格/刻，结构量级）
const FLOP_DIST := 1.0  # 结构常量：离水挣扎目标距（格；引擎陆地分支不消费 wish3d，仅表现方向）
const LEAP_TICKS := 10  # 结构常量：跃出持续上冲 tick（单刻冲量只抬 0.5 格，持续 wish3d 上冲才离水；实测 6 → 最高 3.96 不出水）

@export var speed_mult := 1.0
@export var leap := false  # 票 W9-03 契约 5：海豚跃出水面
@export var bottom := false  # 票 W9-03 契约 6：美西螈水底行走（wish_y 负 + 引擎落地钳）
@export var amphibious := false  # 票 W11-02 海龟裁决：两栖免窒息——每 tick 归零 data._dry（引擎 _tick_drown 永不达阈值）
@export var avoid_player := true  # 票 W9-03 契约 2 ①：躲玩家融合（avoid_dist）
@export var is_target_goal := false

var _target := Vector3.ZERO  # 当前游动目标（每实例）
var _has_target := false  # 目标有效标志（false = 下刻重取）
var _wander_left := 0  # wander 换向倒计时（tick 递减，到 0 重取随机点）
var _leap_left := 0  # 跃出剩余 tick（每实例）
var _wet := false  # 身格在流体内（每刻 tick 算；离水 = 挣扎：仍写 wish3d，引擎 character 分支按陆地口径消费）


func _init() -> void:
	controls = McGoal.MOVE


# 点所在格是否流体（取脚位 +0.1 格；偏移为结构常量——同 float.gd 脚格口径）
func _cell_fluid(p: Vector3) -> bool:
	var cell := Vector3i(floori(p.x), floori(p.y + 0.1), floori(p.z))
	var st := Mc.world.get_block(cell)
	return st != null and st.def() != null and st.def().is_fluid


# 水面 = 身格向上扫到首个非流体格的 y（def() 为 null 视为非流体；票提示）
func _water_surface(e: McEntity) -> float:
	var p := e.global_position
	var x := floori(p.x)
	var z := floori(p.z)
	for i in range(1, SURFACE_SCAN + 1):
		var cell := Vector3i(x, floori(p.y) + i, z)
		var st := Mc.world.get_block(cell)
		if st == null or st.def() == null or not st.def().is_fluid:
			return float(floori(p.y) + i)
	return float(floori(p.y) + SURFACE_SCAN)


# 池底 = 身格向下扫到首个非流体格的顶面 y
func _floor_y(e: McEntity) -> float:
	var p := e.global_position
	var x := floori(p.x)
	var z := floori(p.z)
	for i in SURFACE_SCAN:
		var cell := Vector3i(x, floori(p.y) - i, z)
		var st := Mc.world.get_block(cell)
		if st == null or st.def() == null or not st.def().is_fluid:
			return float(cell.y + 1)
	return float(floori(p.y) - SURFACE_SCAN + 1)


func can_start(e: McEntity) -> bool:
	# 计划 §1.7 裁决：水生（category aquatic）恒真常驻——引擎自动切水中积分，goal 不判水；
	# 非 aquatic 挂 Swim（W7 溺尸 def p=0，hostile）保持 W7-04 原口径「身格在流体才启动」，陆地不压住 MeleeAttack
	return e.def != null and (e.def.category == &"aquatic" or _cell_fluid(e.global_position))


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func start(e: McEntity) -> void:
	_has_target = false
	_wander_left = 0
	e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	e.play_anim(&"swim")


func stop(e: McEntity) -> void:
	e.data.erase("wish3d")
	e.data.erase("wish_y")
	e.data.erase(&"speed_mult")
	_has_target = false


func tick(e: McEntity) -> void:
	e.data[&"speed_mult"] = _RU.number(&"follow_speed_mult", speed_mult)
	var cd := int(e.data.get(&"cd_leap", 0))
	if cd > 0:
		e.data[&"cd_leap"] = cd - 1
	if bottom:
		e.data["wish_y"] = -SINK
	if amphibious:
		e.data["_dry"] = 0  # 两栖：离水免窒息（引擎 _tick_mob 同刻后读，先归零即免疫）
	var p := e.global_position
	_wet = _cell_fluid(p)
	if _leap_left > 0:  # 跃出段：持续上冲（出水后引擎自动切 character 重力落回）
		_leap_left -= 1
		_write(e, Vector3.UP, p + Vector3.UP)
		return
	# ① 目标类 goal 锁定（PreyHunt / HurtByTarget）→ 朝目标胸口
	var t := e.target()
	if t != null and is_instance_valid(t):
		_steer(e, t.global_position + Vector3(0, 0.3, 0))
		return
	# ② 躲玩家（avoid_dist；水平远离，探测不落空气）
	if avoid_player:
		var pl := Mc.game.player
		var bound := _RU.number(&"avoid_dist", 0.0)
		if pl != null and is_instance_valid(pl) and pl.health > 0.0 and bound > 0.0 \
				and p.distance_to(pl.global_position) <= bound:
			var away := p - pl.global_position
			away.y = 0.0
			if away.length() > 0.01 and (not _wet or _cell_fluid(p + away.normalized() * PROBE)):
				_write(e, away.normalized(), p + away)
				return
	# ③ 随机游（目标钳水面下 / 池底上，须在流体）
	_wander_left -= 1
	var surface := _water_surface(e)
	if _wander_left <= 0 or not _has_target or p.distance_to(_target) < ARRIVE:
		_pick(e, surface)
		_wander_left = int(_RU.number(&"wander_interval", 120.0))
	if not _has_target:
		e.data["wish3d"] = Vector3.ZERO
		return
	# 跃出：自身贴水面（≤ LEAP_MARGIN）且冷却到 → launch 冲量 + 持续上冲 LEAP_TICKS（出水后引擎切 character 落回）
	if leap and cd == 0 and p.y >= surface - LEAP_NEAR and _cell_fluid(p):
		e.launch(Vector3.UP * _RU.number(&"dolphin_leap_v", 0.0) * 20.0)
		e.data[&"cd_leap"] = LEAP_CD
		_leap_left = LEAP_TICKS
	_steer(e, _target)


func _steer(e: McEntity, goal: Vector3) -> void:
	var w: Vector3 = goal - e.global_position
	if w.length() < ARRIVE:
		e.data["wish3d"] = Vector3.ZERO
		return
	var dir := w.normalized()
	if _wet and not _cell_fluid(e.global_position + dir * PROBE):
		_has_target = false  # 前方出水 → 下刻重取目标
		e.data["wish3d"] = Vector3.ZERO
		return
	_write(e, dir, goal)


func _write(e: McEntity, dir: Vector3, look: Vector3) -> void:
	e.data["wish3d"] = dir
	e.data["look_at"] = look


# 取随机目标：球内随机点（半径 wander_dist），y 钳 [floor+FLOOR_MARGIN, surface−SURFACE_MARGIN]，
# 不在水体 → 距离折半重取 RETRIES 次；仍不在 → 目标 = 当前位置（原地浮游）
func _pick(e: McEntity, surface: float) -> void:
	var p := e.global_position
	var d := _RU.number(&"wander_dist", 10.0)
	var lo := _floor_y(e) + FLOOR_MARGIN
	if not _wet:
		d = minf(d, FLOP_DIST)
	for i in RETRIES:
		var dir := Vector3(e.rng.randf_range(-1.0, 1.0), e.rng.randf_range(-1.0, 1.0),
				e.rng.randf_range(-1.0, 1.0))
		if dir.length() < 0.01:
			continue
		var point := p + dir.normalized() * d * e.rng.randf()
		if leap:
			point.y = surface - SURFACE_MARGIN  # 海豚目标贴水面（跃出口径）
		else:
			point.y = clampf(point.y, lo, maxf(surface - SURFACE_MARGIN, lo))
		if not _wet or _cell_fluid(point):  # 离水：任意短距目标（挣扎方向）
			_target = point
			_has_target = true
			return
		d *= 0.5
	_target = p
	_has_target = true
