## mc_entity.gd — public
## 职责：实体节点骨架（McEntity extends CharacterBody3D；20 成员 = 4 var + 13 func + 3 signal，engine-api §3.4）
## 战斗结算（票 W8-03）：damage() = damage_amount 钩子 + 无敌帧补差不重置（V#24）+ entity_hurt [entity, amount, source] 3 元 + 自动击退（source.knockback 优先）+ 致死 _die（died → entity_died → entity_drops / xp_reward 掉落链）；knockback 叠加 _v（与玩家同口径）
## interface: def / health / rng / data · damage / heal / despawn / knockback / teleport / launch / nav_to / stop_nav / can_see / play_anim / add_goal / remove_goal / target · died / hurt / nav_finished
## 依赖: Mc（门面）、McEntityDef / McRayHit、McEntities（LAYER_* 与清单）；internal：rule_defaults / goal_selector / nav_grid（W7-02）
## 可测性: headless GUT（tests/unit/test_entities_raycast.gd、test_goal_selector.gd 经 Mc.entities.spawn；test_passive_aquatic.gd 水中积分 / 离水窒息 W9-03）
## 禁止事项: 不做刷怪 / 燃烧 / 消失（W7-05）；ballistic 积分 + 溅射归本文件
##   票 R2-10（lead 裁决）：实体模拟范围门——rule entity_tick_range 外的 mob 冻结（_out_of_sim_range / _frozen；数值只经 rule，零包 0 = 不设限；不动 mc_entities.gd）；
##   _tick_projectile（票 W8-02 契约 6：命中效果 = 数据驱动 data.damage / data.splash_radius，零包无 def 不触发）；
##   item / xp_orb 的数值（重力/阻力/延迟/合并/消失）全经 _Rule，引擎零原版数字；
##   goal-selector / NavGrid 类型名不出现在 public 面（内部 preloads）；目标传递走 data["target"]（引擎保留键，零新成员）
class_name McEntity
extends CharacterBody3D

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Topo := preload("res://mc_engine/internal/world_topology.gd")
const _GoalSelector := preload("res://mc_engine/internal/goal_selector.gd")
const _NavGrid := preload("res://mc_engine/internal/nav_grid.gd")
const _ModelBuilder := preload("res://mc_engine/internal/model_builder.gd")
const _Combat := preload("res://mc_engine/internal/combat.gd")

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
# 票 W8-03：无敌帧计时 / 上次伤害（McPlayer.damage 同语义，V#24 补差不重置计时）
var _invuln: int = 0
var _last_damage: float = 0.0

# W7-02 goal / 寻路内部状态（非登记成员）：_selector 槽表 · _nav 寻路包装 · _wish 期望方向（goal / nav 写，每刻清零）·
# _jump_req 寻路上 1 格的跳请求
var _selector: RefCounted = null
var _nav: RefCounted = null
var _wish: Vector3 = Vector3.ZERO
var _jump_req: bool = false
# 票 W7-04：goal launch 冲量缓冲（格/刻；本刻积分合并后清零——不被 _v 覆写）
var _impulse: Vector3 = Vector3.ZERO
# 票 W9-03：水生（category aquatic）判水结果（每刻 _integrate 算一次；离水窒息 _tick_mob 读；非 aquatic 恒 false）
var _in_water: bool = false
# 票 R2-10（lead 裁决）：实体模拟范围——_frozen = 本刻在 rule entity_tick_range 之外（只对 mob）：不跑 goal / 寻路 /
# 积分 / 消失·燃烧·溺水，物理帧不 move_and_slide（与原版模拟距离外不 tick 一致）；每刻在 _on_clock_tick 判一次
var _frozen: bool = false
# 票 R2-12 ③：空闲 mob 物理帧跳步——_idle = 上一刻积分时落地且速度为零；_slide_tick = 本物理帧是 tick 帧（空闲也滑一次）
var _idle: bool = false
var _slide_tick: bool = false
# 票 R2-12 甲①：摆腿姿态是否已写过首次（静止 mob 只在首刻定姿态，之后有位移才重写骨骼）
var _swing_init: bool = false

# 票 W7-03 表现层内部状态（非登记成员）：_mats 实例材质（红闪 / 渐隐）· _mat_base 材质底色 ·
# _flash_left 红闪剩余刻 · _dying_left / _death_total 倒地剩余 / 总刻 · _last_pos 上刻位置（摆腿位移）
var _mats: Array[StandardMaterial3D] = []
var _mat_base := Color(1, 1, 1, 1)
var _flash_left: int = 0
# 票 R2-07 ④：本刻的 visual.scale 是否由 data.swell_scale 写入——只有自己写过才在键消失时复位，
# 不覆盖包侧别的目标对根缩放的写入（河豚 Puff 直接写 visual.scale，全量实测被复位成 1）
var _swell_scaled: bool = false
var _dying_left: int = 0
var _death_total: int = 0
var _last_pos := Vector3.ZERO

# 占位图集 16×16 格（W1-01 口径，global_allow）；票 R2-02：映射矩形 → 格号换算同口径
const _ATLAS_GRID := 16
const _CELL_PX := 16
const _ATLAS_PX := _ATLAS_GRID * _CELL_PX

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
	elif def.kind == &"mob":
		_build_visual()
	elif def.kind == &"projectile":
		_build_visual()  # 票 W8-02：投射物占位小方块（splash_potion 紫色口径在 def 注释；占位统一 _hit_size）
	# physics_kind：flyer 无重力、static 不动；item / xp_orb 积分见 _physics_process（W2-05）
	# S-03：tick 相位对齐 McClock——订阅 Mc.clock.tick（自计数与 spawn 帧相位差 0–2 帧非确定）
	if def.kind == &"item" or def.kind == &"xp_orb":
		Mc.clock.tick.connect(_on_clock_tick)
	# 票 W8-02：projectile（ballistic）同口径按刻积分 + 扫掠命中（internal 逻辑在 _tick_projectile）
	elif def.kind == &"projectile":
		Mc.clock.tick.connect(_on_clock_tick)
	# W7-02：mob 物理口径——首帧 move_and_slide 前显式 up_direction（floor_max_angle 用缺省）
	elif def.kind == &"mob":
		up_direction = Vector3.UP
		# 票 W7-03：mob 亦订阅 tick（表现层每刻：摆腿 / 红闪 / 倒地；无 goal 也不漏）
		Mc.clock.tick.connect(_on_clock_tick)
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
	_slide_tick = true
	if def.kind == &"item" or def.kind == &"xp_orb":
		_tick_item_orb()
		return
	if def.kind == &"projectile":
		_tick_projectile()
		return
	# 票 R2-10：实体模拟范围门（到此只剩 mob 类；掉落物 / 经验球 / 投射物已在上面 return，不受此门）
	_frozen = def.kind == &"mob" and _out_of_sim_range()
	# 票 W8-01：死亡动画期 goal 停摆（自爆实体死亡动画期反复爆炸的根因；倒地结算见 _tick_visual）
	if not _frozen and _selector != null and _selector.size() > 0 and _dying_left <= 0:
		_selector.tick(self)
		if _nav != null:
			_nav.progress()
		_integrate()
		_wish = Vector3.ZERO
		_jump_req = false
		_apply_look_at()
	# 票 W7-03：mob 表现层每刻（摆腿 / 红闪复原 / 倒地渐隐；表现不回写玩法）
	if def.kind == &"mob":
		if _invuln > 0:
			_invuln -= 1  # 票 W8-03 契约 3：无敌帧每刻 −1（max 自然钳 0）
		_tick_visual()
		if _frozen:
			return  # 模拟范围外：表现层照常（倒地 / 红闪复原），玩法结算（消失 / 燃烧 / 溺水）停
		# 票 W7-05：消失 + 白天燃烧（引擎机制；def.despawns / burns_in_daylight 全假 → 零开销早退）
		_tick_mob()


# 票 R2-10（lead 裁决）：实体模拟范围。rule entity_tick_range = 格（水平距离；0 = 不设限，零包口径）。范围外的 mob 冻结
#（见 _frozen）；掉落物 / 经验球 / 投射物是别的 kind 不受此门；无玩家（进场期）不设限。每刻一次、平方距离、不分配。
# 距离口径：本引擎取水平欧氏距离；原版是玩家所在区块为中心的方形区域（边长 min(2s+1, 63) 区块）——记偏差
func _out_of_sim_range() -> bool:
	var r := float(_Rule.value(&"entity_tick_range"))
	if r <= 0:
		return false
	if Mc.game == null or Mc.game.player == null or not is_instance_valid(Mc.game.player):
		return false
	var o: Vector3 = Mc.game.player.global_position
	return Vector2(global_position.x - o.x, global_position.z - o.z).length_squared() > r * r


# physics_kind 积分（票 W7-02 契约 4，每刻一次；物理 3 帧保持 velocity）：
# character = _wish.xz × move_speed + 重力 / 阻力序列 + 落地钳；flyer = _wish3d × move_speed 无重力；
# ballistic（W8-01 接管）与 static 不积分。
# 票 W7-04 goal 通道（data 键，引擎解释、每刻清）：wish3d（flyer 三维 wish）· wish_y（character 上浮）·
# speed_mult（goal 速度倍率，Panic/Tempt/Stroll 写）
func _integrate() -> void:
	if def == null or def.physics_kind == &"static" or def.physics_kind == &"ballistic":
		return
	_idle = false
	var mult := _speed_mult()
	if def.physics_kind == &"flyer":
		var w: Vector3 = _wish
		if data.has("wish3d") and data["wish3d"] is Vector3:
			w = data["wish3d"]
		_v = w * def.move_speed * mult
		velocity = (_v + _impulse) * 20
		_impulse = Vector3.ZERO
		return
	# 票 W9-03 契约 1（lead 授权）：水生 = def.category aquatic（零新 physics_kind）——判水每刻一次（身格中点格
	# is_fluid，W7-05 燃烧段同读法；0.5 = 身格中点结构常量）；水中三维积分：w（wish3d，缺省回退水平 _wish ⇒
	# nav 驱动 goal 水中同样可走）× move_speed × mult 经 water_drag 阻力序列（W6-03 键复用）、无重力、不读落地钳；
	# wish_y 为垂直wish（负 = 下沉）；离水走 character 分支 × aquatic_land_mult（窒息归 _tick_mob）
	var aquatic := def.category == &"aquatic"
	if aquatic:
		_in_water = _cell_fluid(global_position + Vector3.UP * def.hitbox.y * 0.5)
	if aquatic and _in_water:
		var w3: Vector3 = _wish
		if data.has("wish3d") and data["wish3d"] is Vector3:
			w3 = data["wish3d"]
		var drag: float = float(_Rule.value(&"water_drag"))
		_v = _v * drag + w3 * def.move_speed * mult * (1.0 - drag)
		if data.has("wish_y"):
			_v.y = float(data["wish_y"])
		if is_on_floor():
			_v.y = maxf(_v.y, 0.0)
		velocity = (_v + _impulse) * 20
		_impulse = Vector3.ZERO
		return
	if aquatic:
		mult *= float(_Rule.value(&"aquatic_land_mult"))
	_v.x = _wish.x * def.move_speed * mult
	_v.z = _wish.z * def.move_speed * mult
	if _jump_req:
		_v.y = float(_Rule.value(&"jump_velocity"))
	_v.y = (_v.y - float(_Rule.value(&"gravity"))) * float(_Rule.value(&"vertical_drag"))
	# 票 W9-01 契约 8（lead 授权，≤ 5 行）：鸡缓降——Float(slow_fall) goal 写 data.slow_fall，
	# 下落时垂直速度 × 系数（消费后不清，常驻 goal 重写；唯一引擎改动，水中分支归 W9-03）
	if _v.y < 0.0 and data.has("slow_fall"):
		_v.y *= float(data["slow_fall"])
	if is_on_floor():
		_v.y = maxf(_v.y, 0)
	# Float goal：水中上浮 wish（经 water_* 阻力序列后保底）
	if data.has("wish_y"):
		_v.y = maxf(_v.y, float(data["wish_y"]))
	velocity = (_v + _impulse) * 20
	_impulse = Vector3.ZERO
	# 票 R2-12 ③：空闲判定（落地且本刻速度为零）——非 tick 物理帧跳过 move_and_slide（见 _physics_process）
	_idle = is_on_floor() and velocity.is_zero_approx()


# goal 写的每刻速度倍率（缺省 1；非法值忽略）
func _speed_mult() -> float:
	var v: Variant = data.get(&"speed_mult", 1.0)
	if v is float or v is int:
		return maxf(float(v), 0.0)
	return 1.0


# LookAtPlayer goal 的 data["look_at"] → 本刻 look_at（原生转向；用后清，goal 每刻重写）
func _apply_look_at() -> void:
	var look: Variant = data.get("look_at")
	if look is Vector3:
		var p := look as Vector3
		var flat := Vector3(p.x - global_position.x, 0, p.z - global_position.z)
		if flat.length() > 0.01:
			rotation.y = atan2(-flat.x, -flat.z)
		data.erase("look_at")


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


# visual 构建（票 W7-03 契约 2/3）：mob + def.visual 占位（meta geo_json / anim_json / texture）→
# model_builder 懒建 + Mc.entities 缓存 + duplicate()；其他 PackedScene 原样 instantiate()（API 原口径）；
# item / xp_orb = 占位小方块（W3 口径）。
# 票 R3-02 C1：全实体场景（B+）——Visual 子节点已烘在场景里，直接采用；instantiate 的 sub_resource
# 跨实例共享同 duplicate 语义，材质仍须逐实例复制（红闪不改模板）
func _build_visual() -> void:
	var baked := get_node_or_null(^"Visual") as Node3D
	if baked != null:
		_visual = baked
		_instance_materials(baked)
		_collect_mats(baked)
		_last_pos = global_position
		return
	# 票 W8-01：projectile 的 def.visual（models/arrow.tscn BoxMesh 占位）同口径走场景实例化
	if def != null and (def.kind == &"mob" or def.kind == &"projectile") and def.visual != null:
		_build_mob_visual()
		return
	var s := _hit_size()
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = Vector3(s, s, s)
	var mat := StandardMaterial3D.new()
	if def.kind == &"item":
		var tex := _atlas_texture()
		var cell := _atlas_cell() if tex != null else -1
		if tex != null and cell >= 0:
			var grid := _atlas_grid()
			@warning_ignore("integer_division")
			var gx := cell % grid
			@warning_ignore("integer_division")
			var gy := cell / grid
			mat.albedo_texture = tex
			mat.uv1_scale = Vector3.ONE / float(grid)
			mat.uv1_offset = Vector3(gx, gy, 0) / float(grid)
			mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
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


# UV 格号（票 R2-02）：材质带 atlas 映射（block_material meta atlas_map，包 _setup 写）→ 物品的 place_block
# 方块 side 槽格，物品无 place_block / 无映射 → -1（不贴图）；无映射表（零包 / TrialPack 占位图集）→ hash(item_id) 占位格
func _atlas_cell() -> int:
	var mat: ShaderMaterial = Mc.world.block_material
	var id: StringName = def.id
	if Mc.items != null and Mc.items.has(def.id):
		var pb: StringName = (Mc.items.get_def(def.id) as McItemDef).place_block
		if pb != &"":
			id = pb
	if not mat.has_meta(&"atlas_map"):
		return absi(hash(String(id))) % (_ATLAS_GRID * _ATLAS_GRID)
	var map_v: Variant = mat.get_meta(&"atlas_map")
	if not (map_v is Dictionary):
		return -1
	var map: Dictionary = map_v
	var entry_v: Variant = map.get(id, map.get(String(id), null))
	if not (entry_v is Dictionary):
		return -1
	var rect_v: Variant = (entry_v as Dictionary).get(&"side", null)
	if not (rect_v is Array) or (rect_v as Array).size() < 4:
		return -1
	var size := float(_ATLAS_PX)
	var meta_v: Variant = map.get("_meta", null)
	if meta_v is Dictionary and (meta_v as Dictionary).has("size"):
		size = float(meta_v["size"])
	var rect: Array = rect_v
	var grid := _atlas_grid()
	return int(round(float(rect[0]) * size / float(_CELL_PX))) + int(round(float(rect[1]) * size / float(_CELL_PX))) * grid


# 图集每行格数（材质 meta atlas_grid；缺省 16）
func _atlas_grid() -> int:
	if Mc.world != null and Mc.world.block_material.has_meta(&"atlas_grid"):
		return int(Mc.world.block_material.get_meta(&"atlas_grid"))
	return _ATLAS_GRID


func _process(delta: float) -> void:
	# 缓慢自转（item / xp_orb 占位方块的表现层；mob 模型不转——朝向即面朝）
	if _visual != null and is_instance_valid(_visual) and def != null \
			and (def.kind == &"item" or def.kind == &"xp_orb"):
		_visual.rotate_y(delta)


func _physics_process(_delta: float) -> void:
	# item / xp_orb：每帧写速度 → move_and_slide（物理积分）；tick 结算由 Mc.clock.tick 驱动（S-03）
	if def == null:
		return
	if def.kind == &"item" or def.kind == &"xp_orb":
		velocity = _v * 20
		move_and_slide()
		return
	# mob（character / flyer）：velocity 已在 tick 积分，物理 3 帧保持（S-05 口径）；ballistic / static 不动（W8-01）；
	# 票 R2-10：模拟范围外（_frozen，每刻判一次）不 move_and_slide
	# 票 R2-12 ③：空闲 mob（_idle = 落地且速度为零）只在 tick 帧滑一次（每刻一次落地复核，脚下被挖 ≤ 1 刻内恢复下落），
	# 其余物理帧跳过——站着的动物占多数，省掉的是无谓的形状查询；有速度 / 悬空 / 冻结的照常
	if def.kind == &"mob" and def.physics_kind != &"static" and def.physics_kind != &"ballistic" \
			and not _frozen:
		if _idle and not _slide_tick:
			return
		_slide_tick = false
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


# ===== 票 W8-02：投射物 ballistic 积分 + 数据驱动命中效果（箭直击复用；药水 splash_radius 溅射）=====
# 每刻：重力 / 阻力（rule，零包缺省 0/1 = 直线匀速）→ 本刻位移线段 entities.raycast 扫掠（层 = BLOCK|
# ENTITY|PLAYER，排除自身 PROJECTILE 层防自命中）→ 命中实体 damage(data.damage, kind=attack, projectile)；
# 命中方块 / 实体后 data.splash_radius > 0 → 命中点 overlap 溅射 potion_damage → despawn；非溅射 → 卡方块
# （data.stuck 停积分），rule("arrow_life_ticks") 缺省 0 = 不消失（零包投射物不受此机制影响）
func _tick_projectile() -> void:
	if _dead:
		return
	if data.has("stuck"):
		_age += 1
		var life_stuck := int(_Rule.read(&"arrow_life_ticks", 0))
		if life_stuck > 0 and _age >= life_stuck:
			despawn(false)
		return
	var g := float(_Rule.read(&"projectile_gravity", 0.0))
	var drag := float(_Rule.read(&"projectile_drag", 1.0))
	_v.y = _v.y - g  # 票 W8-01 契约 3：重力 → 全矢量阻力（水平也衰减，弹道随距离变短）
	_v *= drag
	var from := global_position
	var to := from + _v
	var seg := to - from
	var dist := seg.length()
	if dist > 0.01:
		var layers := McEntities.LAYER_BLOCK | McEntities.LAYER_ENTITY | McEntities.LAYER_PLAYER
		var hit := Mc.entities.raycast(from, seg / dist, dist + 0.01, layers)  # 0.01 扫掠余量（file_allow 同款）
		if hit.hit_kind == &"entity" and hit.entity != null:
			_projectile_hit(hit.position, hit.entity)
			return
		if hit.hit_kind == &"block":
			_projectile_hit(hit.position, null)
			return
	global_position = to
	velocity = _v * 20
	_age += 1
	var life := int(_Rule.read(&"arrow_life_ticks", 0))
	if life > 0 and _age >= life:
		despawn(false)


# 命中结算：直击目标（data.damage，attacker = data.owner）→ 溅射（data.splash_radius > 0：命中点 AoE）
# → 溅射 despawn / 非溅射卡住（停积分，寿命由 arrow_life_ticks 结算）
func _projectile_hit(pos: Vector3, target: Node3D) -> void:
	var owner_v: Variant = data.get("owner")
	var attacker: Node3D = owner_v if owner_v is Node3D else null
	var dmg := float(data.get("damage", 0.0))
	if target != null and is_instance_valid(target) and target.has_method("damage") and dmg > 0.0:
		target.call("damage", dmg, {"kind": &"attack", "attacker": attacker, "projectile": true})
	var sr := float(data.get("splash_radius", 0.0))
	if sr > 0.0:
		var pd := float(_Rule.read(&"potion_damage", dmg))
		for t_v in Mc.entities.overlap(pos, sr,
				McEntities.LAYER_PLAYER | McEntities.LAYER_ENTITY):
			var t := t_v as Node3D
			if t == null or not is_instance_valid(t) or t == self:
				continue
			if t.has_method("damage") and t.get("health") != null \
					and float(t.get("health")) > 0.0 and pd > 0.0:
				t.call("damage", pd, {"kind": &"attack", "attacker": attacker, "projectile": true})
		despawn(false)
		return
	if target != null:
		despawn(false)  # 票 W8-01 契约 4：实体命中 → despawn（卡柱 = 方块命中专属）
		return
	data["stuck"] = true
	_v = Vector3.ZERO
	velocity = Vector3.ZERO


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


# 与 McPlayer.damage 同语义（票 W8-03 契约 4 补齐）：damage_amount(target, amount, source) 钩子 →
# 无敌帧补差不重置计时（V#24）→ 扣血 → hurt + entity_hurt（载荷 [entity, amount, source]，API §3.10 3 元）
# → 自动击退（source.knockback 优先，缺省 = attacker→self 方向 × rule("knockback")）→ ≤0 → _die。
# 票 W7-03 契约 3：mob 表现层——hurt 红闪（rule hurt_flash_ticks）、death 倒地渐隐（despawn 由 _tick_death 末刻）
# 返回是否实际受伤（无敌帧免疫 / 死亡 → false）
func damage(amount: float, source: Dictionary) -> bool:
	if _dead or _dying_left > 0:
		return false
	var cb := Mc.hooks.get_hook(&"damage_amount")
	if cb.is_valid():
		amount = float(cb.call(self, amount, source))
	if amount <= 0.0:
		return false
	var full := amount
	if _invuln > 0:
		if amount <= _last_damage:
			return false  # 无效攻击：不扣血、不激怒、攻击方不扣耐久
		amount -= _last_damage  # 补差值
	_last_damage = full
	if _invuln == 0:  # V#24：只在新伤时置计时，补差不重置
		_invuln = int(_Rule.value(&"invulnerable_ticks"))
	data["_last_hurt_kind"] = String(source.get("kind", ""))
	_health = clampf(_health - amount, 0.0, def.max_health)
	hurt.emit(self, amount)
	# entity_hurt 总线事件（载荷 [entity, amount, source]，票 W8-03 契约 4；VanillaPack 订阅写 hurt_by）
	if Mc.events != null:
		Mc.events.emit(&"entity_hurt", [self, amount, source])
	# 自动击退（受害者侧，票 W8-03 契约 4）：source.knockback 优先，否则 attacker→self 方向缺省向量
	var attacker_v: Variant = source.get("attacker")
	if attacker_v is Node3D and is_instance_valid(attacker_v as Node3D):
		var kb_v: Variant = source.get("knockback")
		if kb_v is Vector3:
			knockback(kb_v)
		else:
			knockback(_Combat.knockback_vec(
				global_position - (attacker_v as Node3D).global_position,
				_Rule.value(&"knockback"), 0.0))
	if _health <= 0.0:
		_die(source)
		return true
	if def.kind == &"mob":
		_flash_hurt()
	return true


# 致死收尾（票 W8-03 契约 4，顺序锁死）：_dead 门 → died → entity_died [entity, cause] →
# 掉落 + XP 结算 → 表现收尾（death_anim_ticks > 0 的 mob 走 _tick_death 倒地渐隐后 _remove，否则立即移除）
func _die(source: Dictionary) -> void:
	_dead = true
	_v = Vector3.ZERO
	velocity = Vector3.ZERO
	died.emit(self)
	var cause := StringName(String(source.get("kind", "")))
	if Mc.events != null:
		Mc.events.emit(&"entity_died", [self, cause])
	_settle_loot(cause)
	var dt := int(_Rule.value(&"death_anim_ticks"))
	if def.kind == &"mob" and dt > 0:
		_dying_left = dt
		_death_total = dt
	else:
		_remove()


# 掉落链（票 W8-03 契约 4）：entity_drops 钩子（ctx = {last_attacker, looting_level, cause}）→
# spawn mc:item 于 pos + (0, 0.5, 0)；xp_reward 钩子（source = {entity}，ctx = {attacker, tool}）> 0 →
# spawn mc:xp_orb。玩家击杀门控（requires_player_kill / attacker is McPlayer）在 VanillaPack 钩子内
func _settle_loot(cause: StringName) -> void:
	var drops_cb := Mc.hooks.get_hook(&"entity_drops")
	if drops_cb.is_valid():
		var ctx := {
			"last_attacker": data.get("hurt_by"),
			"looting_level": 0,
			"cause": cause,
			"burning": bool(data.get("burning", false)) or cause == &"on_fire",  # 票 W9-04 契约 3②：着火熟肉
		}
		var drops_v: Variant = drops_cb.call(self, ctx)
		if drops_v is Array:
			for d_v in drops_v:
				var d := d_v as McStack
				if d == null or d.is_empty():
					continue
				Mc.entities.spawn(&"mc:item", global_position + Vector3(0, 0.5, 0), {
					"stack": {"item_id": String(d.item_id), "count": d.count,
						"data": d.data.duplicate()},
				})
	var xp_cb := Mc.hooks.get_hook(&"xp_reward")
	if not xp_cb.is_valid():
		return
	var xp := int(xp_cb.call({"entity": self}, {"attacker": data.get("hurt_by"), "tool": null}))
	if xp > 0:
		Mc.entities.spawn(&"mc:xp_orb", global_position, {"value": xp})


func heal(amount: float) -> void:
	_health = minf(def.max_health, _health + amount)


# 移出清单 + queue_free；drop_loot → entity_drops / xp_reward 钩子结算掉落（票 W8-03 契约 4；
# cause 取 data._last_hurt_kind——苦力怕自爆 despawn(true) 时为 explosion，无伤史为空）
func despawn(drop_loot := false) -> void:
	if _dead:
		return
	if drop_loot:
		_settle_loot(StringName(String(data.get("_last_hurt_kind", ""))))
	_remove()


# 内部移除（清单 + queue_free；despawn / _tick_death 共用，不动 _dead 门语义）
func _remove() -> void:
	_dead = true
	if Mc.entities != null:
		Mc.entities._forget(self)
	queue_free()


# 票 W8-03 契约 4：与玩家同口径——叠加到 _v（格/刻）而非 velocity（mob 每刻积分保持 _v 语义）
func knockback(v: Vector3) -> void:
	_v.x += v.x
	_v.z += v.z
	_v.y = maxf(_v.y, v.y)


func teleport(pos: Vector3) -> void:
	global_position = pos


# 初速（格/秒）；item / xp_orb 内部以格/刻积分；mob = velocity 直写 + _impulse 缓冲
# （票 W7-04：本刻积分合并后清零，goal launch 不被 _v 覆写）
func launch(v: Vector3) -> void:
	velocity = v
	if def != null and (def.kind == &"item" or def.kind == &"xp_orb"):
		_v = v / float(20)
	elif def != null and def.kind == &"projectile":
		_v = v / float(20)  # 票 W8-02：projectile 按 _v（格/刻）每刻积分 + 扫掠
	elif def != null and def.kind == &"mob":
		_impulse += v / float(20)
		_idle = false  # 票 R2-12 ③：发射 / 击退立即生效，不等下一刻的空闲判定翻转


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
	if _visual == null or not is_instance_valid(_visual):
		return
	var ap := _visual.get_node_or_null(NodePath("AnimationPlayer")) as AnimationPlayer
	if ap == null or not ap.has_animation(name):
		return  # 无该动画 → 忽略（API §3.4 口径）
	ap.play(name)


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
	var v: Variant = data.get("target")
	if is_instance_valid(v) and v is Node3D:
		return v as Node3D
	return null  # 目标已释放（跨用例清场 / despawn 后残留）→ 视为无目标


# ===== 票 W7-05：消失 + 白天燃烧（引擎机制，阈值全经 rule；零包缺省 ⇒ 不消失不燃烧）=====


# 消失：距最近玩家 > despawn_far_dist 立即移除；(near, far) 闲置超 despawn_idle_ticks 后
# 每刻以 despawn_chance 抽签（V#43）。despawn_far_dist ≤ 0（零包）→ 整段跳过（T3：置真也不消失）
func _tick_mob() -> void:
	if _dead:
		return
	if def.despawns:
		_tick_despawn()
	if def.burns_in_daylight:
		_tick_burn()
	if def.category == &"aquatic":
		_tick_drown()


# 格是否流体（def() 为 null 视为非流体；W7-05 燃烧段同读法）
func _cell_fluid(p: Vector3) -> bool:
	var st := Mc.world.get_block(_Topo.floor_pos(p))
	return st != null and st.def() != null and (st.def() as McBlockDef).is_fluid


# 票 W9-03 契约 1：离水窒息——data._dry 每刻 +1（回水归 0），达 aquatic_drown_ticks 后每 drown_damage_ticks
# 扣 drown_damage（W6-01 键复用）{kind: drown}；零包 aquatic_drown_ticks 0 ⇒ 永不窒息（T3）
func _tick_drown() -> void:
	if _in_water:
		data["_dry"] = 0
		return
	var dry := int(data.get("_dry", 0)) + 1
	data["_dry"] = dry
	var hold := int(_Rule.value(&"aquatic_drown_ticks"))
	var every := int(_Rule.value(&"drown_damage_ticks"))
	if hold > 0 and every > 0 and dry >= hold and (dry - hold) % every == 0:
		damage(float(_Rule.value(&"drown_damage")), {"kind": &"drown"})


func _tick_despawn() -> void:
	var far := float(_Rule.value(&"despawn_far_dist"))
	if far <= 0:
		return  # 零包双保险：区间与抽签全关
	var p := _player() as Node3D
	if p == null:
		return
	var d := global_position.distance_to(p.global_position)
	if d > far:
		despawn(false)
		return
	if d > float(_Rule.value(&"despawn_near_dist")):
		data["_idle"] = int(data.get("_idle", 0)) + 1
	else:
		data["_idle"] = 0  # 玩家靠近 → 闲置归零（V#43）
	if int(data["_idle"]) >= int(_Rule.value(&"despawn_idle_ticks")) \
			and rng.randf() < float(_Rule.value(&"despawn_chance")):
		despawn(false)


# 白天燃烧：头顶格有效天光 ≥ daylight_burn_sky_light（原版 12；零包缺省 16 ⇒ sky ≤ 15 恒不满足）
# 且脚格 / 身格非流体 → data.burning = true，每 fire_damage_ticks damage(fire_damage, on_fire)；
# 表现 M1 只红闪（hurt 信号驱动，W7-03），火焰 overlay 归 M2 粒子
func _tick_burn() -> void:
	var sky := Mc.world.get_sky_light(
		_Topo.floor_pos(global_position + Vector3(0, def.hitbox.y, 0)))
	var threshold := int(_Rule.value(&"daylight_burn_sky_light"))
	var wet := false
	for dy in range(2):
		var st := Mc.world.get_block(_Topo.floor_pos(global_position) + Vector3i(0, dy, 0))
		if st != null and st.def() != null and (st.def() as McBlockDef).is_fluid:
			wet = true
			break
	if sky >= threshold and not wet:
		if not bool(data.get("burning", false)):
			data["burning"] = true
			data["_fire"] = 0
		data["_fire"] = int(data.get("_fire", 0)) + 1
		var every := int(_Rule.value(&"fire_damage_ticks"))
		if every > 0 and int(data["_fire"]) % every == 0:
			damage(float(_Rule.value(&"fire_damage")), {"kind": &"on_fire"})
	else:
		data["burning"] = false
		data["_fire"] = 0


# ===== 票 W7-03：mob 模型挂接点（懒建 + 缓存 + duplicate）与表现层每刻 =====


# 模型 visual：def.visual 占位（根 Node3D 带 metadata geo_json / anim_json / texture）→ builder 懒建
# 缓存 + duplicate()；其他 PackedScene（真 glTF / .tscn）原样 instantiate()（API 原口径不变）
func _build_mob_visual() -> void:
	var ents := Mc.entities
	if ents == null:
		return
	var scene := def.visual
	var probe := scene.instantiate() as Node3D
	if probe != null and probe.has_meta(&"geo_json"):
		var geo_path := String(probe.get_meta(&"geo_json"))
		var anim_path := String(probe.get_meta(&"anim_json"))
		var tex_path := String(probe.get_meta(&"texture", ""))
		probe.free()
		var tpl_v: Variant = ents._visual_cache.get(def.id)
		var tpl := tpl_v as Node3D
		if tpl == null or not is_instance_valid(tpl):
			var geo := _ModelBuilder.load_json(geo_path)
			var an := _ModelBuilder.load_json(anim_path)
			var tex: Texture2D = null
			if tex_path != "":
				tex = load(tex_path) as Texture2D
			tpl = _ModelBuilder.build(def.id, geo, an, tex)
			ents._visual_cache[def.id] = tpl
		var inst := tpl.duplicate() as Node3D
		_instance_materials(inst)
		add_child(inst)
		_visual = inst
		_last_pos = global_position
		_collect_mats(inst)
		return
	# 非 占位场景：实例化结果直接当 visual（API §3.13 原口径不变）
	if probe != null:
		add_child(probe)
		_visual = probe


# duplicate 后逐 MeshInstance 复制材质（override 共享 → 模板不被表现层改写）
func _instance_materials(root: Node3D) -> void:
	for c in root.get_children():
		var child := c as Node
		if child is MeshInstance3D:
			var mi := child as MeshInstance3D
			if mi.material_override != null:
				mi.material_override = mi.material_override.duplicate()
		if child is Node3D:
			_instance_materials(child as Node3D)


# 收集实例材质（红闪 / 渐隐用）+ 底色（递归骨架）
func _collect_mats(root: Node3D) -> void:
	_mats.clear()
	_mat_base = Color(1, 1, 1, 1)
	for mi_v in root.find_children("*", "MeshInstance3D", true, false):
		var mi := mi_v as MeshInstance3D
		if mi.material_override is StandardMaterial3D:
			var m := mi.material_override as StandardMaterial3D
			_mats.append(m)
			_mat_base = m.albedo_color


# mob 表现层每刻：摆腿（水平位移 → 相位）→ 红闪复原 → 倒地渐隐（表现不回写玩法）
func _tick_visual() -> void:
	if _dying_left > 0:
		_tick_death()
		return
	if _visual == null or not is_instance_valid(_visual):
		return
	# 摆腿：data._swing 累加（白盒保留键）；amp / per_block 全经 rule（零包 0 ⇒ 不摆）
	# 票 R2-12 甲①：只有位移 > 0（真有摆腿输入）或首次（定姿态）才累加并写骨骼；静止 / 冻结的 mob 不再每刻重写同一姿态
	var ddx := global_position.x - _last_pos.x
	var ddz := global_position.z - _last_pos.z
	if _visual.get_meta(&"humanoid", false) and (ddx != 0.0 or ddz != 0.0 or not _swing_init):
		var per := float(_Rule.value(&"limb_swing_per_block"))
		var amp := float(_Rule.value(&"limb_swing_amp"))
		if per > 0 and amp > 0:
			data["_swing"] = float(data.get("_swing", 0)) + Vector2(ddx, ddz).length() * per
			_ModelBuilder.apply_swing(_visual, float(data["_swing"]), amp)
		_swing_init = true
	_last_pos = global_position
	# 红闪复原
	if _flash_left > 0:
		_flash_left -= 1
		if _flash_left == 0:
			_restore_mats()
	# 票 R2-07 ④：数据驱动的根缩放——目标写 data.swell_scale（> 0）→ 均匀放大 visual.scale；
	# 键消失且上刻是本处写的 → 复位 ONE（未写过则不动，留给包侧其它目标）。
	# 引擎不认具体实体、不含数值（增幅 / 引信刻数全由包侧 rule 给）；均匀缩放是各轴分别缩放的近似（偏差记票尾）
	if data.has("swell_scale"):
		var swell := float(data["swell_scale"])
		if swell > 0.0:
			_visual.scale = Vector3.ONE * swell
			_swell_scaled = true
	elif _swell_scaled:
		_visual.scale = Vector3.ONE
		_swell_scaled = false


# hurt 红闪：albedo_color 乘红 Color(1, 0.5, 0.5)（表3 §5），rule hurt_flash_ticks 刻后复原
func _flash_hurt() -> void:
	var ticks := int(_Rule.value(&"hurt_flash_ticks"))
	if ticks <= 0 or _mats.is_empty():
		return
	_flash_left = ticks
	for m in _mats:
		m.albedo_color = Color(_mat_base.r, _mat_base.g * 0.5, _mat_base.b * 0.5, _mat_base.a)


func _restore_mats() -> void:
	for m in _mats:
		m.albedo_color = _mat_base


# death 倒地：rule death_anim_ticks 内 visual.rotation.z 0 → 90° + albedo alpha 渐隐，末刻 despawn(false)
func _tick_death() -> void:
	_dying_left -= 1
	if _visual != null and is_instance_valid(_visual) and _death_total > 0:
		var t := 1.0 - float(_dying_left) / float(_death_total)
		_visual.rotation.z = PI / 2 * t
		for m in _mats:
			m.albedo_color = Color(_mat_base.r, _mat_base.g, _mat_base.b, _mat_base.a * (1.0 - t))
	if _dying_left <= 0:
		_remove()  # 票 W8-03：_die 已置 _dead → despawn 会早退；表现收尾直接内部移除
