## mc_entities.gd — public
## 职责：实体服务（Mc.entities）：def 注册、spawn / 清单、原生实体射线与球形重叠、内置 mc:item / mc:xp_orb
## interface: register / spawn / all / count_in / raycast / overlap · enum LAYER_{BLOCK=1, ENTITY=2, PLAYER=4, ITEM=8, PROJECTILE=16, TRIGGER=32}
## 依赖: Mc（门面）、McEntity / McEntityDef / McRayHit、world_topology（floor_pos / chunk_of）
## 可测性: headless GUT（tests/unit/test_entities_raycast.gd）
## 禁止事项: 包内 PhysicsDirectSpaceState3D 只许出现在本文件；不做刷怪条件判定（can_spawn 钩子归后续票）；不做 goal / 刷怪（W7–8）
class_name McEntities
extends Node

const WorldTopology := preload("res://mc_engine/internal/world_topology.gd")

# 碰撞层位（引擎分配；按类名访问 McEntities.LAYER_*；16 / 32 已 T3 file_allow 登记）
const LAYER_BLOCK: int = 1
const LAYER_ENTITY: int = 2
const LAYER_PLAYER: int = 4
const LAYER_ITEM: int = 8
const LAYER_PROJECTILE: int = 16
const LAYER_TRIGGER: int = 32

# overlap 结果上限（结构常量，T3 file_allow 登记）
const OVERLAP_MAX: int = 32

var _defs: Dictionary = {}
var _list: Array[McEntity] = []
var _seq: int = 0


func _ready() -> void:
	# 内置 def（零包即有；hitbox 零包缺省，原版值 W2-05 经 rule("item_hitbox") 在 spawn 时覆盖）
	var item := McEntityDef.new()
	item.id = &"mc:item"
	item.kind = &"item"
	item.physics_kind = &"character"
	item.category = &"misc"
	item.hitbox = Vector2(0.5, 0.5)
	item.visual = null
	item.despawns = false
	register(item)
	var orb := McEntityDef.new()
	orb.id = &"mc:xp_orb"
	orb.kind = &"xp_orb"
	orb.physics_kind = &"character"
	orb.category = &"misc"
	orb.hitbox = Vector2(0.5, 0.5)
	orb.visual = null
	orb.despawns = false
	register(orb)


# 仅注册期：世界已开 → 忽略；重复 id 同
func register(def: McEntityDef) -> void:
	if Mc.world != null and not Mc.world._columns.is_empty():
		push_error("McEntities.register：世界已开，忽略 %s" % def.id)
		return
	if def == null or def.id == &"":
		push_error("McEntities.register：def 为空或 id 为空，忽略")
		return
	if _defs.has(def.id):
		push_error("McEntities.register：重复 id %s，忽略" % def.id)
		return
	_defs[def.id] = def


# 未注册 / 区块未加载 → null
func spawn(id: StringName, pos: Vector3, data: Dictionary = {}) -> McEntity:
	if not _defs.has(id):
		push_error("McEntities.spawn：未注册 %s" % id)
		return null
	if Mc.world == null or not Mc.world.is_loaded(WorldTopology.chunk_of(WorldTopology.floor_pos(pos))):
		return null
	var def: McEntityDef = _defs[id]
	var e := McEntity.new()
	e.def = def
	e.data = data.duplicate()
	e._seq = _seq
	_seq += 1
	e.position = pos
	# 形状须在入树前建好（CollisionShape3D 入树后才挂，同帧物理查询不可见）
	e._build_collision()
	add_child(e)
	_list.append(e)
	return e


func all() -> Array[McEntity]:
	return _list.duplicate()


func count_in(category: StringName) -> int:
	var n: int = 0
	for e in _list:
		if e.def != null and e.def.category == category:
			n += 1
	return n


# 原生实体层射线（layers = -1 全部；hit_from_inside = false ⇒ 不打自己）
# 命中 McEntity → entity / hit_kind = entity；命中 StaticBody3D → block_pos / block / hit_kind = block
func raycast(from: Vector3, dir: Vector3, max_dist: float, layers := -1) -> McRayHit:
	var hit := McRayHit.new()
	var params := PhysicsRayQueryParameters3D.create(from, from + dir * max_dist, layers)
	params.hit_from_inside = false
	var res := _space().intersect_ray(params)
	if res.is_empty():
		hit.hit_kind = &"none"
		return hit
	hit.position = res.position
	hit.normal = res.normal
	var collider: Object = res.collider
	if collider is McEntity:
		hit.entity = collider
		hit.hit_kind = &"entity"
	elif collider is StaticBody3D:
		hit.block_pos = WorldTopology.floor_pos(res.position - res.normal * 0.5)
		hit.block = Mc.world.get_block(hit.block_pos)
		hit.hit_kind = &"block"
	else:
		hit.hit_kind = &"none"
	return hit


# 球形重叠（只回 McEntity，最多 OVERLAP_MAX 个）
func overlap(center: Vector3, radius: float, layers := -1) -> Array[McEntity]:
	var out: Array[McEntity] = []
	var sphere := SphereShape3D.new()
	sphere.radius = radius
	var params := PhysicsShapeQueryParameters3D.new()
	params.shape = sphere
	params.transform = Transform3D(Basis(), center)
	params.collision_mask = layers
	for res in _space().intersect_shape(params, OVERLAP_MAX):
		var collider: Object = res.collider
		if collider is McEntity:
			out.append(collider)
	return out


# despawn 回调：移出清单（非公开成员，仅供 McEntity 调用）
func _forget(e: McEntity) -> void:
	_list.erase(e)


# 射线 / 重叠共用空间（实体挂在 Mc 子树，继承根视口 World3D）
func _space() -> PhysicsDirectSpaceState3D:
	return get_tree().root.world_3d.direct_space_state
