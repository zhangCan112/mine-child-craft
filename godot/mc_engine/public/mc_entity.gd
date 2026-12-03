## mc_entity.gd — public
## 职责：实体节点骨架（McEntity extends CharacterBody3D；19 成员 = 4 var + 12 func + 3 signal，engine-api §3.4）
## interface: def / health / rng / data · damage / heal / despawn / knockback / teleport / launch / nav_to / stop_nav / can_see / play_anim / add_goal / remove_goal · died / hurt / nav_finished
## 依赖: Mc（门面）、McEntityDef / McRayHit、McEntities（LAYER_* 与清单）
## 可测性: headless GUT（tests/unit/test_entities_raycast.gd 经 Mc.entities.spawn）
## 禁止事项: 不做 goal / 寻路 / 刷怪（W7–8）；item / xp_orb 的数值（重力/阻力/延迟/合并/消失）全经 _Rule，引擎零原版数字
class_name McEntity
extends CharacterBody3D

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")

# 偏差：契约写 def / health 只读（getter-only），但 getter 会在反射里多计条目致 T1 > 19
# （同 mc_world.block_material 的 W1-03 处置），改为普通 var；写仍应只走 damage / heal 与 Mc.entities.spawn
var def: McEntityDef = null
var health: float = 1.0
var rng: RandomNumberGenerator = RandomNumberGenerator.new()
var data: Dictionary = {}

# spawn 期由 McEntities 写入的派生序号（rng 种子成分，非公开成员）
var _seq: int = 0

# W2-05 item / xp_orb 内部状态（非登记成员）：_v 格/刻 · _age 年龄 · _pickup_delay 拾取延迟
var _v: Vector3 = Vector3.ZERO
var _age: int = 0
var _pickup_delay: int = 0
var _visual: Node3D = null
# despawn 幂等保护（同 tick 内防已被并方的重复结算）
var _dead: bool = false

# 占位图集 16×16 格（W1-01 口径，global_allow）
const _ATLAS_GRID := 16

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
	# W2-05：item / xp_orb 初始化——拾取延迟（thrown → 经 _Rule）与占位 visual
	if def.kind == &"item":
		if data.get("thrown", false):
			_pickup_delay = int(_Rule.value(&"pickup_delay_thrown_ticks"))
		else:
			_pickup_delay = int(_Rule.value(&"pickup_delay_ticks"))
		_build_visual()
	elif def.kind == &"xp_orb":
		_build_visual()
	# physics_kind：flyer 无重力、static 不动；item / xp_orb 积分见 _physics_process（W2-05）
	# S-03：tick 相位对齐 McClock——订阅 Mc.clock.tick（自计数与 spawn 帧相位差 0–2 帧非确定）
	if def.kind == &"item" or def.kind == &"xp_orb":
		Mc.clock.tick.connect(_on_clock_tick)
	# 偏差记票尾：def / health 普通 var（见类头注释）


# S-03：每 McClock tick 结算一次（信号在 clock._physics_process 内发出，与 spawn 帧无关）
func _on_clock_tick(_n: int) -> void:
	_tick_item_orb()


func _exit_tree() -> void:
	if Mc.clock != null and Mc.clock.tick.is_connected(_on_clock_tick):
		Mc.clock.tick.disconnect(_on_clock_tick)


# 入树前调用：建形状——item / xp_orb = 边长 s 的 BoxShape3D（s 经 _Rule），其余胶囊
func _build_collision() -> void:
	var old := _find_shape()
	if old != null:
		old.free()
	if def == null:
		def = McEntityDef.new()
	var shape := CollisionShape3D.new()
	if def.kind == &"item" or def.kind == &"xp_orb":
		var s := _hit_size()
		var box := BoxShape3D.new()
		box.size = Vector3(s, s, s)
		shape.shape = box
		shape.position = Vector3(0, s * 0.5, 0)
	else:
		var h: float = maxf(def.hitbox.y, 0.1)
		var capsule := CapsuleShape3D.new()
		capsule.radius = def.hitbox.x / 2
		capsule.height = h
		shape.shape = capsule
		shape.position = Vector3(0, h / 2, 0)
	add_child(shape)


# item / xp_orb 碰撞箱边长：_Rule("item_hitbox"/"xp_orb_hitbox", def.hitbox.x)
func _hit_size() -> float:
	var key := &"item_hitbox" if def.kind == &"item" else &"xp_orb_hitbox"
	return float(_Rule.read(key, def.hitbox.x))


# 占位 visual（表现层，W3 换真实渲染）：item = 图集格小方块；xp_orb = 黄绿色小方块
func _build_visual() -> void:
	var s := _hit_size()
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = Vector3(s, s, s)
	var mat := StandardMaterial3D.new()
	if def.kind == &"item":
		var tex := _atlas_texture()
		if tex != null:
			var cell := _atlas_cell()
			@warning_ignore("integer_division")
			var gx := cell % _ATLAS_GRID
			@warning_ignore("integer_division")
			var gy := cell / _ATLAS_GRID
			mat.albedo_texture = tex
			mat.uv1_scale = Vector3.ONE / float(_ATLAS_GRID)
			mat.uv1_offset = Vector3(gx, gy, 0) / float(_ATLAS_GRID)
		else:
			mat.albedo_color = Color(0.5, 0.5, 0.5)
	else:
		mat.albedo_color = Color(0.5, 1.0, 0)
	mesh.material = mat
	mi.mesh = mesh
	mi.position = Vector3(0, s * 0.5, 0)
	add_child(mi)
	_visual = mi


# 图集纹理取 chunk 材质的 atlas uniform（流式管线注入；缺省无）
func _atlas_texture() -> Texture2D:
	if Mc.world == null:
		return null
	var v: Variant = Mc.world.block_material.get_shader_parameter("atlas")
	if v is Texture2D:
		return v
	return null


# UV 格号：物品有 place_block → 该方块格，否则按 hash(item_id)（占位口径）
func _atlas_cell() -> int:
	var id: StringName = def.id
	if Mc.items != null and Mc.items.has(def.id):
		var pb: StringName = (Mc.items.get_def(def.id) as McItemDef).place_block
		if pb != &"":
			id = pb
	return absi(hash(String(id))) % (_ATLAS_GRID * _ATLAS_GRID)


func _process(delta: float) -> void:
	# 缓慢自转（表现层）
	if _visual != null and is_instance_valid(_visual):
		_visual.rotate_y(delta)


func _physics_process(_delta: float) -> void:
	# item / xp_orb：每帧写速度 → move_and_slide（物理积分）；tick 结算由 Mc.clock.tick 驱动（S-03）
	if def == null or (def.kind != &"item" and def.kind != &"xp_orb"):
		return
	velocity = _v * 20
	move_and_slide()


# 每 tick 末帧：阻力 / 摩擦（数值全经 _Rule）→ 未加载列暂停计时 → 合并 → 拾取 → 消失
func _tick_item_orb() -> void:
	if _dead:
		return
	var g: float = float(_Rule.value(&"item_gravity"))
	var drag: float = float(_Rule.value(&"item_drag"))
	_v.y = (_v.y - g) * drag
	if is_on_ceiling():
		_v.y = minf(_v.y, 0)
	if is_on_floor():
		var f: float = float(_Rule.value(&"item_ground_friction"))
		_v.x *= f
		_v.z *= f
	else:
		_v.x *= drag
		_v.z *= drag
	# 区块未加载 → 不计 _age、不合并、不拾取、不消失（卸载暂停）
	if not Mc.world.is_loaded(Mc.world.chunk_of(_Topo.floor_pos(global_position))):
		return
	_age += 1
	if def.kind == &"item":
		_try_merge()
	_pickup_delay = maxi(0, _pickup_delay - 1)
	if _pickup_delay == 0:
		_try_pickup()
	var despawn_ticks := int(_Rule.value(&"item_despawn_ticks"))
	if despawn_ticks > 0 and _age >= despawn_ticks:
		despawn(false)


# 合并（kind item）：overlap 同层同类、can_merge 且距离 ≤ item_merge_dist → 并入 self、对方 despawn；一次只并一个
func _try_merge() -> void:
	var dist: float = float(_Rule.value(&"item_merge_dist"))
	if dist <= 0:
		return
	var mine := _stack()
	if mine == null or mine.is_empty():
		return
	for other in Mc.entities.overlap(global_position, dist, McEntities.LAYER_ITEM):
		if other == self or other._dead or not is_instance_valid(other):
			continue
		if other.def == null or other.def.kind != &"item":
			continue
		var theirs: McStack = other._stack()
		if not mine.can_merge(theirs):
			continue
		if global_position.distance_to(other.global_position) > dist:
			continue
		mine.count += theirs.count
		data["stack"]["count"] = mine.count
		_age = mini(_age, other._age)
		_pickup_delay = mini(_pickup_delay, other._pickup_delay)
		other.despawn(false)
		return


# 拾取：延迟满 + 距玩家 ≤ item_pickup_range → 入包（满包留原地 + 防抖延迟）/ xp_orb → add_xp
func _try_pickup() -> void:
	var p_v := _player()
	if p_v == null:
		return
	var p := p_v as Node3D
	if not _in_pickup_range(p):
		return
	if def.kind == &"xp_orb":
		if p.has_method("add_xp"):
			p.call("add_xp", int(data.get("value", 0)))
		despawn(false)
		return
	var s := _stack()
	if s == null or s.is_empty():
		return
	var inv_v: Variant = p.get("inventory")
	if not (inv_v is McInventory):
		return
	var left: int = (inv_v as McInventory).add(s)
	if left == 0:
		# S-01：载荷 = API §3.10 的 McStack 快照（Inventory.add 不改 s 本体，s 即入包前快照）
		Mc.events.emit(&"item_picked_up", [p, s])
		despawn(false)
	else:
		data["stack"]["count"] = left
		_pickup_delay = int(_Rule.value(&"pickup_delay_ticks"))


# 拾取目标：Mc.game.player（W2-03 落地后生效）。测试缝 = Mc.entities._test_player 显式注入
#（不走 Mc.get("game").get("player") 反射——McEntity→McGame 有 preload 环风险，W2-03 后删 _test_player）
func _player() -> Node:
	if Mc.entities != null and Mc.entities._test_player != null:
		return Mc.entities._test_player
	if Mc.game != null and Mc.game.player != null:
		return Mc.game.player
	return null


# 水平 / 垂直距离（玩家站姿胶囊）均 ≤ item_pickup_range
func _in_pickup_range(p: Node3D) -> bool:
	var r: float = float(_Rule.value(&"item_pickup_range"))
	var hb_v: Variant = _Rule.value(&"player_hitbox_stand")
	var hb: Vector2 = hb_v if hb_v is Vector2 else Vector2(0.5, 2)
	var pp := p.global_position
	var dh := Vector2(global_position.x - pp.x, global_position.z - pp.z).length()
	var top := pp.y + hb.y
	var dv: float = maxf(pp.y - global_position.y, maxf(global_position.y - top, 0))
	return dh <= r and dv <= r


# data.stack 字典 → McStack（缺 / 空 → null）
func _stack() -> McStack:
	var v: Variant = data.get("stack")
	if not (v is Dictionary):
		return null
	var d: Dictionary = v
	var s := McStack.new()
	s.item_id = StringName(String(d.get("item_id", "")))
	s.count = int(d.get("count", 0))
	var sd: Variant = d.get("data", {})
	if sd is Dictionary:
		s.data = sd
	return s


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


# 移出清单 + queue_free；drop_loot → entity_drops 钩子（W7 生物掉落再接）
func despawn(drop_loot := false) -> void:
	if _dead:
		return
	_dead = true
	if Mc.entities != null:
		Mc.entities._forget(self)
	queue_free()


func knockback(v: Vector3) -> void:
	velocity += v


func teleport(pos: Vector3) -> void:
	global_position = pos


# 初速（格/秒）；item / xp_orb 内部以格/刻积分
func launch(v: Vector3) -> void:
	velocity = v
	if def != null and (def.kind == &"item" or def.kind == &"xp_orb"):
		_v = v / float(20)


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
