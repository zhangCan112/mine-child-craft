## mc_entity.gd — public
## 职责：实体节点骨架（McEntity extends CharacterBody3D；19 成员 = 4 var + 12 func + 3 signal，engine-api §3.4）
## interface: def / health / rng / data · damage / heal / despawn / knockback / teleport / launch / nav_to / stop_nav / can_see / play_anim / add_goal / remove_goal · died / hurt / nav_finished
## 依赖: Mc（门面）、McEntityDef / McRayHit、McEntities（LAYER_* 与清单）
## 可测性: headless GUT（tests/unit/test_entities_raycast.gd 经 Mc.entities.spawn）
## 禁止事项: 不做 goal / 寻路 / 刷怪（W7–8）；item / xp_orb 行为与 character / ballistic 积分归 W2-05
class_name McEntity
extends CharacterBody3D

# 偏差：契约写 def / health 只读（getter-only），但 getter 会在反射里多计条目致 T1 > 19
# （同 mc_world.block_material 的 W1-03 处置），改为普通 var；写仍应只走 damage / heal 与 Mc.entities.spawn
var def: McEntityDef = null
var health: float = 1.0
var rng: RandomNumberGenerator = RandomNumberGenerator.new()
var data: Dictionary = {}

# spawn 期由 McEntities 写入的派生序号（rng 种子成分，非公开成员）
var _seq: int = 0

signal died(entity)
signal hurt(entity, amount)
signal nav_finished(reached: bool)


func _ready() -> void:
	if def == null:
		def = McEntityDef.new()
	health = def.max_health
	# 碰撞层按 kind 分配（层位由引擎分配，包不碰 ProjectSettings 层名）
	if def.kind == &"item" or def.kind == &"xp_orb":
		collision_layer = McEntities.LAYER_ITEM
	elif def.kind == &"projectile":
		collision_layer = McEntities.LAYER_PROJECTILE
	else:
		collision_layer = McEntities.LAYER_ENTITY
	collision_mask = McEntities.LAYER_BLOCK
	# 形状缺建（spawn 路径已在入树前建好——CollisionShape3D 入树后才挂，同帧查询不可见）
	if _find_shape() == null:
		_build_collision()
	# rng 种子按 world.seed 派生（随机只许用它）
	rng.seed = hash([Mc.world.seed, def.id, _seq])
	# physics_kind：flyer 无重力、static 不动；character / ballistic 积分 = W2-05
	# 偏差记票尾：def / health 普通 var（见类头注释）


# 入树前调用：建胶囊（半径 hitbox.x/2，高 hitbox.y 钳最小 0.1，中心 y = h/2）
func _build_collision() -> void:
	var old := _find_shape()
	if old != null:
		old.free()
	if def == null:
		def = McEntityDef.new()
	var h: float = maxf(def.hitbox.y, 0.1)
	var shape := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = def.hitbox.x / 2
	capsule.height = h
	shape.shape = capsule
	shape.position = Vector3(0, h / 2, 0)
	add_child(shape)


func _find_shape() -> CollisionShape3D:
	for c in get_children():
		if c is CollisionShape3D:
			return c
	return null


# 与 McPlayer.damage 同语义；本票不接 damage_amount 钩子（W2-03）；返回是否致死
func damage(amount: float, source: Dictionary) -> bool:
	health = maxf(0, health - amount)
	hurt.emit(self, amount)
	if health <= 0:
		died.emit(self)
		despawn(false)
		return true
	return false


func heal(amount: float) -> void:
	health = minf(def.max_health, health + amount)


# 移出清单 + queue_free；drop_loot → entity_drops 钩子（W2-05 接）
func despawn(drop_loot := false) -> void:
	if Mc.entities != null:
		Mc.entities._forget(self)
	queue_free()


func knockback(v: Vector3) -> void:
	velocity += v


func teleport(pos: Vector3) -> void:
	global_position = pos


# ballistic 引擎积分 = W2-05；本票只赋初速
func launch(v: Vector3) -> void:
	velocity = v


# stub：寻路 W7–8；立即发失败
func nav_to(target: Vector3) -> void:
	nav_finished.emit(false)


func stop_nav() -> void:
	pass


# 原生射线 + def.follow_range（不含隐身 / 亮度）；被方块挡住 = 不可见
func can_see(target: Vector3) -> bool:
	var d := global_position.distance_to(target)
	if d > def.follow_range:
		return false
	var hit := Mc.entities.raycast(global_position, (target - global_position).normalized(), d)
	return hit.hit_kind != &"block"


func play_anim(name: StringName) -> void:
	pass


# goal / 行为系统 W7–8；本票 no-op（参数用 RefCounted 承接未来 McGoal，避免引用仓库尚无的类）
func add_goal(goal: RefCounted, priority: int) -> void:
	pass


func remove_goal(goal: RefCounted) -> void:
	pass
