## mc_entity.gd — public
## 职责：实体节点骨架（McEntity extends CharacterBody3D；20 成员 = 4 var + 13 func + 3 signal，engine-api §3.4）
## interface: def / health / rng / data · damage / heal / despawn / knockback / teleport / launch / nav_to / stop_nav / can_see / play_anim / add_goal / remove_goal / target · died / hurt / nav_finished
## 依赖: Mc（门面）、McEntityDef / McRayHit、McEntities（LAYER_* 与清单）；internal：rule_defaults / goal_selector / nav_grid（W7-02）
## 可测性: headless GUT（tests/unit/test_entities_raycast.gd、test_goal_selector.gd 经 Mc.entities.spawn）
## 禁止事项: 不做刷怪 / 燃烧 / 消失（W7-05）、不接 damage_amount 钩子（W8-03）、不做 ballistic 积分（W8-01）；
##   item / xp_orb 的数值（重力/阻力/延迟/合并/消失）全经 _Rule，引擎零原版数字；
##   goal-selector / NavGrid 类型名不出现在 public 面（内部 preloads）；目标传递走 data["target"]（引擎保留键，零新成员）
class_name McEntity
extends CharacterBody3D

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _GoalSelector := preload("res://mc_engine/internal/goal_selector.gd")
const _NavGrid := preload("res://mc_engine/internal/nav_grid.gd")

# 票 W4-05 契约 3：def / health getter-only 复位（写仍只走 damage / heal 与 Mc.entities.spawn；
# 外部赋值 = 编译错误，白盒读私有经 obj.get("_health")）
var def: McEntityDef = null
var health: float:
	get:
		return _health
var rng: RandomNumberGenerator = RandomNumberGenerator.new()
var data: Dictionary = {}

var _health: float = 1.0

# spawn 期由 McEntities 写入的派生序号（rng 种子成分，非公开成员）
var _seq: int = 0

# W2-05 item / xp_orb 内部状态（非登记成员）：_v 格/刻 · _age 年龄 · _pickup_delay 拾取延迟
var _v: Vector3 = Vector3.ZERO
var _age: int = 0
var _pickup_delay: int = 0
var _visual: Node3D = null
# despawn 幂等保护（同 tick 内防已被并方的重复结算）
var _dead: bool = false

# W7-02 goal / 寻路内部状态（非登记成员）：_selector 槽表 · _nav 寻路包装 · _wish 期望方向（goal / nav 写，每刻清零）·
# _jump_req 寻路上 1 格的跳请求
var _selector: RefCounted = null
var _nav: RefCounted = null
var _wish: Vector3 = Vector3.ZERO
var _jump_req: bool = false

# 占位图集 16×16 格（W1-01 口径，global_allow）
const _ATLAS_GRID := 16

signal died(entity)
signal hurt(entity, amount)
signal nav_finished(reached: bool)


func _ready() -> void:
	if def == null:
		def = McEntityDef.new()
	_health = def.max_health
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
	# W7-02：mob 物理口径——首帧 move_and_slide 前显式 up_direction（floor_max_angle 用缺省）
	elif def.kind == &"mob":
		up_direction = Vector3.UP
	# goal-selector 接线（票 W7-02 契约 3）：def.goals 的 goal 子资源是模板——spawn 时按脚本复制 + 拷贝
	# @export 参数（PROPERTY_USAGE_SCRIPT_VARIABLE），同 def 多实例互不串状态；零包（无 goals）零开销不订阅 clock
	if _selector == null:
		_selector = _GoalSelector.new()
	for entry_v in def.goals:
		var entry: Dictionary = entry_v
		var tpl_v: Variant = entry.get("goal")
		if not (tpl_v is McGoal):
			continue
		var tpl := tpl_v as McGoal
		var g := (tpl.get_script() as GDScript).new() as McGoal
		for p in tpl.get_property_list():
			if int(p.usage) & PROPERTY_USAGE_SCRIPT_VARIABLE == 0:
				continue
			var pn := String(p.name)
			if pn == "controls" or pn.begins_with("_"):
				continue
			g.set(pn, tpl.get(pn))
		_selector.add(g, int(entry.get("priority", 0)))
	if _selector.size() > 0 and not Mc.clock.tick.is_connected(_on_clock_tick):
		Mc.clock.tick.connect(_on_clock_tick)


# S-03：每 McClock tick 结算一次（信号在 clock._physics_process 内发出，与 spawn 帧无关）
# 顺序锁死（plan §1.1）：item / xp_orb 结算 · mob = _selector.tick（goal 决策 / tick）→ 寻路推进 → 引擎积分 → _wish 清零
func _on_clock_tick(_n: int) -> void:
	if def == null:
		return
	if def.kind == &"item" or def.kind == &"xp_orb":
		_tick_item_orb()
		return
	if _selector != null and _selector.size() > 0:
		_selector.tick(self)
		if _nav != null:
			_nav.progress()
		_integrate()
		_wish = Vector3.ZERO
		_jump_req = false


# physics_kind 积分（票 W7-02 契约 4，每刻一次；物理 3 帧保持 velocity）：
# character = _wish.xz × move_speed + 重力 / 阻力序列 + 落地钳；flyer = _wish3d × move_speed 无重力；
# ballistic（W8-01 接管）与 static 不积分
func _integrate() -> void:
	if def == null or def.physics_kind == &"static" or def.physics_kind == &"ballistic":
		return
	if def.physics_kind == &"flyer":
		_v = _wish * def.move_speed
		velocity = _v * 20
		return
	_v.x = _wish.x * def.move_speed
	_v.z = _wish.z * def.move_speed
	if _jump_req:
		_v.y = float(_Rule.value(&"jump_velocity"))
	_v.y = (_v.y - float(_Rule.value(&"gravity"))) * float(_Rule.value(&"vertical_drag"))
	if is_on_floor():
		_v.y = maxf(_v.y, 0)
	velocity = _v * 20


# 寻路回调（nav_grid 内部调）：终点 / 不可达
func _nav_finish(reached: bool) -> void:
	nav_finished.emit(reached)


func _exit_tree() -> void:
	if _nav != null:
		_nav.dispose()
		_nav = null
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
	if def == null:
		return
	if def.kind == &"item" or def.kind == &"xp_orb":
		velocity = _v * 20
		move_and_slide()
		return
	# mob（character / flyer）：velocity 已在 tick 积分，物理 3 帧保持（S-05 口径）；ballistic / static 不动（W8-01）
	if def.kind == &"mob" and def.physics_kind != &"static" and def.physics_kind != &"ballistic":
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


# 拾取目标：统一走 Mc.game.player（W2-03 已提供）。欠账四：删优先读测试缝的分支；
# 测试缝 = mc_entities.gd 的显式测试注入口（供 GUT 拾取用例直接构造场景）
func _player() -> Node:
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
	_health = maxf(0, _health - amount)
	hurt.emit(self, amount)
	if _health <= 0:
		died.emit(self)
		despawn(false)
		return true
	return false


func heal(amount: float) -> void:
	_health = minf(def.max_health, _health + amount)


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


# 寻路（W7-02 实装）：AStarGrid2D 包装（internal/nav_grid.gd，懒建）；不可达 → nav_finished(false)
func nav_to(target: Vector3) -> void:
	_nav_grid().nav_to(target)


func stop_nav() -> void:
	_nav_grid().stop_nav()


# 寻路包装懒建（每实体一实例）
func _nav_grid() -> RefCounted:
	if _nav == null:
		_nav = _NavGrid.new(self)
	return _nav


# 原生射线 + def.follow_range（不含隐身 / 亮度）；被方块挡住 = 不可见
func can_see(target: Vector3) -> bool:
	var d := global_position.distance_to(target)
	if d > def.follow_range:
		return false
	var hit := Mc.entities.raycast(global_position, (target - global_position).normalized(), d)
	return hit.hit_kind != &"block"


func play_anim(name: StringName) -> void:
	pass


# goal / 行为系统（W7-02 实装）：签名收窄 McGoal（成员数不变），转发选择器；运行期可加 / 移（驯服 / 转化 / 剧本）
func add_goal(goal: McGoal, priority: int) -> void:
	_selector.add(goal, priority)
	if not Mc.clock.tick.is_connected(_on_clock_tick):
		Mc.clock.tick.connect(_on_clock_tick)


func remove_goal(goal: McGoal) -> void:
	_selector.remove(goal, self)


# 当前目标（登记成员，T1 M 19 → 20）：目标 goal 在 start(e) 内写 e.data["target"]（引擎保留键 data 公开），
# 引擎不解释只读出；无目标 → null
func target() -> Node3D:
	return data.get("target") as Node3D
