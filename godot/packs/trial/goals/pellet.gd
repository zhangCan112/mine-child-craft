## pellet.gd — pack
## 职责：TrialPack 目标类 goal Pellet（票 W11-01 契约 1，controls = 0）：锁定玩家为 target，每 cooldown 刻从口位（实体头顶 muzzle_height
##   + 朝向 muzzle_fwd）spawn trial:pellet 并 launch(玩家 − 实体 归一 × speed)；ballistic 积分 / 扫掠命中归引擎，首刻冷却 0 即发射
## interface: class_name Pellet（extends McGoal；controls = 0）· @export projectile / cooldown / speed / damage
## 依赖: McGoal / McEntity / Mc.game.player / Mc.entities
## 可测性: headless GUT tests/gate/test_t4_trial_pack.gd ①②（entity_spawned 计数；初速方向 ≈ 玩家 − 实体）
## 禁止事项: 只用 spawn / launch / data；不自判命中（T2 对 3D 节点只做 tripwire，包不自写物理）
class_name Pellet
extends McGoal

@export var projectile: StringName = &"trial:pellet"
@export var cooldown := 40  # 发射间隔（tick；数据缺省）
@export var speed := 20.0  # 初速（格/秒；launch 契约单位）
@export var damage := 1.0
@export var muzzle_height := 0.5  # 口位 = 实体原点 + UP × 此值（drone hitbox 高 0.5 = 头顶）
@export var muzzle_fwd := 0.5  # 口位再沿射向前移（出自家碰撞体，防扫掠自命中）


func _init() -> void:
	controls = 0


func _player() -> McPlayer:
	var p := Mc.game.player
	if p != null and is_instance_valid(p) and p.health > 0.0:
		return p
	return null


func can_start(e: McEntity) -> bool:
	var p := _player()
	if p == null:
		return false
	return e.global_position.distance_to(p.global_position) <= e.def.follow_range


func can_continue(e: McEntity) -> bool:
	return can_start(e)


func start(e: McEntity) -> void:
	e.data["target"] = _player()
	e.data["cd_pellet"] = 0


func stop(e: McEntity) -> void:
	e.data.erase("target")
	e.data.erase("cd_pellet")


func tick(e: McEntity) -> void:
	var cd := int(e.data.get("cd_pellet", 0))
	if cd > 0:
		cd -= 1
		e.data["cd_pellet"] = cd
	var t := e.target()
	if t == null or cd > 0:
		return
	var dir := (t.global_position - e.global_position).normalized()
	if dir.length_squared() < 0.25:
		return  # 与目标重合：无射向
	var muzzle := e.global_position + Vector3.UP * muzzle_height + dir * muzzle_fwd
	var p := Mc.entities.spawn(projectile, muzzle, {"owner": e, "damage": damage})
	if p == null:
		return
	p.launch(dir * speed)
	e.data["cd_pellet"] = cooldown
	e.play_anim(&"attack")
