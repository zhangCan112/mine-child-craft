## mc_entities.gd — public
## 职责：实体服务（Mc.entities）：def 注册、spawn / 清单、原生实体射线与球形重叠、内置 mc:item / mc:xp_orb、进场期模型预热写入懒建缓存（票 G-03，自驱）
## interface: register / spawn / all / count_in / raycast / overlap · _save_list / _load_list（W1-07 meta 接线） · _clear_all（世界结束清场，R2-12 ①，内部） · _prewarm_model_ids / _prewarm_drive / _prewarm_step（G-03，内部） · enum LAYER_{BLOCK=1, ENTITY=2, PLAYER=4, ITEM=8, PROJECTILE=16, TRIGGER=32}
## 依赖: Mc（门面）、McEntity / McEntityDef / McRayHit、world_topology（floor_pos / chunk_of）、internal/model_builder.gd
## 可测性: headless GUT（tests/unit/test_entities_raycast.gd、tests/unit/test_model_prewarm.gd）
## 禁止事项: 包内 PhysicsDirectSpaceState3D 只许出现在本文件；不做刷怪条件判定（can_spawn 钩子归后续票）；不做 goal / 刷怪（W7–8）
class_name McEntities
extends Node

const _WorldTopology := preload("res://mc_engine/internal/world_topology.gd")
const _ModelBuilder := preload("res://mc_engine/internal/model_builder.gd")  # 票 G-03：进场期模型预热（解析 + 建模；与 mc_entity 懒建同式）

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
# W2-05：未加载列挂起的实体存档条目（Vector2i 列 → Array[{id, pos, data}]）
var _pending: Dictionary = {}
# 测试注入拾取目标（W2-03 McGame 落地后走 Mc.game.player，此变量仅供 GUT 用例）
var _test_player: Node = null
# 票 W7-03 契约 2：模型懒建缓存（def.id → 构建好的 Node3D 模板；spawn 时首建后 duplicate()）
var _visual_cache: Dictionary = {}
# 票 W11-01 G1：def 归属（def.id → 包 id；McPacks._begin_pack 写 _loading_id，卸包按包回滚；内置 def 归属空 = 不回滚）
var _def_owner: Dictionary = {}
var _loading_id: StringName = &""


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
	# 票 R2-12 ①：世界结束清场挂 world_ended（API §3.10；McGame._do_end 在存档落盘之后派发 ⇒ 掉落物片段不漏）
	Mc.events.on(&"world_ended", _clear_all)


# 仅注册期：世界已开（且不在包登记窗口内）→ 忽略；重复 id 同
func register(def: McEntityDef) -> void:
	# 票 W11-01：与 blocks / items / recipes 同口径——McPacks._begin_pack…_end_pack 窗口内放行
	#（T4 容器用例存档回载后有列再 load 包；窗口外运行期注册仍拒）
	if Mc.world != null and not Mc.world._columns.is_empty() and _loading_id == &"":
		push_error("McEntities.register：世界已开，忽略 %s" % def.id)
		return
	if def == null or def.id == &"":
		push_error("McEntities.register：def 为空或 id 为空，忽略")
		return
	if _defs.has(def.id):
		push_error("McEntities.register：重复 id %s，忽略" % def.id)
		return
	_defs[def.id] = def
	_def_owner[def.id] = _loading_id


# ===== McPacks._registries() 协议（票 W11-01 G1：实体 def 随包回滚，与 blocks / items / recipes 同一 _begin/_end/_rollback）=====

func _begin_pack(id: StringName) -> void:
	_loading_id = id


func _end_pack() -> void:
	_loading_id = &""


# 卸载回滚：摘除本包注册的 def 并移除其存活实体（mc:item / mc:xp_orb 等内置 def 归属空，不动）
func _rollback(id: StringName) -> void:
	var gone: Array[StringName] = []
	for did_v in _def_owner.keys():
		if _def_owner[did_v] == id:
			gone.append(did_v)
	for did in gone:
		_def_owner.erase(did)
		_defs.erase(did)
		_visual_cache.erase(did)
		_prewarm_queue.erase(did)
	for e in all():
		if e != null and is_instance_valid(e) and e.def != null and gone.has(e.def.id):
			e.despawn(false)


# 未注册 / 区块未加载 → null
func spawn(id: StringName, pos: Vector3, data: Dictionary = {}) -> McEntity:
	if not _defs.has(id):
		push_error("McEntities.spawn：未注册 %s" % id)
		return null
	if Mc.world == null or not Mc.world.is_loaded(_WorldTopology.chunk_of(_WorldTopology.floor_pos(pos))):
		return null
	var def: McEntityDef = _defs[id]
	# 票 R3-02 C1：def.visual 根为 CharacterBody3D = 全实体场景（体节 + Collision + Visual 烘在场景里，
	# B+ 口径）→ instantiate；占位薄壳 / 真外观场景 / 无 visual 仍走 McEntity.new() 代码路径
	var e: McEntity = null
	if def.visual != null and String((def.visual as PackedScene).get_state().get_node_type(0)) == "CharacterBody3D":
		e = (def.visual as PackedScene).instantiate() as McEntity
	else:
		e = McEntity.new()
		e._build_collision()  # 形状须在入树前建好（CollisionShape3D 入树后才挂，同帧物理查询不可见）；场景路径形状随实例自带
	e.def = def
	e.data = data.duplicate()
	e._seq = _seq
	_seq += 1
	e.position = pos
	add_child(e)
	_list.append(e)
	Mc.events.emit(&"entity_spawned", [e])  # API §3.10：所有 spawn 同源发事件（刷怪 / 掉落 / 分裂 / 投射物）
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
	# 票 W8-01 契约 4：McPlayer 与 McEntity 同归 entity（箭扫掠命中玩家；overlap 同口径先行）
	if collider is McEntity or collider is McPlayer:
		hit.entity = collider
		hit.hit_kind = &"entity"
	elif collider is StaticBody3D:
		hit.block_pos = _WorldTopology.floor_pos(res.position - res.normal * 0.5)
		hit.block = Mc.world.get_block(hit.block_pos)
		hit.hit_kind = &"block"
	else:
		hit.hit_kind = &"none"
	return hit


# 球形重叠（回 McEntity 与 McPlayer，最多 OVERLAP_MAX 个；调用方按 kind 过滤）
func overlap(center: Vector3, radius: float, layers := -1) -> Array:
	var out: Array = []
	var sphere := SphereShape3D.new()
	sphere.radius = radius
	var params := PhysicsShapeQueryParameters3D.new()
	params.shape = sphere
	params.transform = Transform3D(Basis(), center)
	params.collision_mask = layers
	for res in _space().intersect_shape(params, OVERLAP_MAX):
		var collider: Object = res.collider
		if collider is McEntity or collider is McPlayer:
			out.append(collider)
	return out


# ===== 票 G-03：进场期模型预热（自驱：不经调度器、不在 McGame 加触发点）=====
# 预热名单 = 带占位模型的已登记 def（按 id 排序，确定性）。世界开始（spawn_point 非 ZERO）后每个物理帧建一个
# 模型写入现有懒建缓存 _visual_cache，首次生成即命中、不再现场解析 + 建模（桌面全部模型合计约 64 ms，最重约 10 ms；
# 落在进场加载期，单帧超长不可见）。世界结束（spawn_point 归 ZERO）名单清空，下次开始重算；卸包回滚摘除本包条目。
var _prewarm_queue: Array = []
var _prewarm_armed: bool = false  # 真 = 世界已开始、名单待重算


# 可预热的已登记实体 id，按 id 字典序（确定性）；无模型 / 非占位场景 def 不在内
func _prewarm_model_ids() -> Array:
	var keys: Array = []
	for id in _defs.keys():
		if _is_model_def(_defs[id]):
			keys.append(String(id))
	keys.sort()
	var out: Array = []
	for k: String in keys:
		out.append(StringName(k))
	return out


# def.visual 是否为 占位模型场景（根 Node3D 带 metadata geo_json）
func _is_model_def(def: McEntityDef) -> bool:
	if def == null or def.visual == null:
		return false
	var probe := def.visual.instantiate() as Node3D
	var ok := probe != null and probe.has_meta(&"geo_json")
	if probe != null:
		probe.free()
	return ok


# 预热一步：名单队首模型建好入缓存（缓存已有效则零开销）
func _prewarm_step() -> void:
	if _prewarm_queue.is_empty():
		return
	var id: StringName = _prewarm_queue.pop_front()
	var def: McEntityDef = _defs.get(id)
	if def == null or def.visual == null:
		return
	var tpl_v: Variant = _visual_cache.get(id)
	if tpl_v != null and is_instance_valid(tpl_v as Node3D):
		return
	# 与 mc_entity._build_mob_visual 的懒建同式（占位场景 metadata → ModelBuilder）——改一处须同改另一处
	var probe := def.visual.instantiate() as Node3D
	if probe == null or not probe.has_meta(&"geo_json"):
		if probe != null:
			probe.free()
		return
	var geo_path := String(probe.get_meta(&"geo_json"))
	var anim_path := String(probe.get_meta(&"anim_json"))
	var tex_path := String(probe.get_meta(&"texture", ""))
	probe.free()
	var geo := _ModelBuilder.load_json(geo_path)
	var an := _ModelBuilder.load_json(anim_path)
	var tex: Texture2D = null
	if tex_path != "":
		tex = load(tex_path) as Texture2D
	_visual_cache[id] = _ModelBuilder.build(id, geo, an, tex)


# 预热驱动：世界未开始 / 已结束 → 清名单并待命；世界开始后首帧算名单，之后每物理帧建一个直到清空
func _prewarm_drive() -> void:
	var started := Mc.world != null and Mc.world.spawn_point != Vector3.ZERO
	if not started:
		if not _prewarm_queue.is_empty():
			_prewarm_queue.clear()
		_prewarm_armed = true
		return
	if _prewarm_armed:
		_prewarm_armed = false
		_prewarm_queue = _prewarm_model_ids()
	if _prewarm_queue.is_empty():
		return
	_prewarm_step()


# despawn 回调：移出清单（非公开成员，仅供 McEntity 调用）
func _forget(e: McEntity) -> void:
	_list.erase(e)


# 票 R2-12 ①：世界结束清场（world_ended 回调，McGame._do_end 存档落盘后派发）。此前 end_world 不清实体 ⇒ 重进后上一会话的 mob 仍留在树里，
# 新世界又按地形生成一遍 ⇒ 被动每会话 +10（实测 10 → 20 → 30 → 40，R2-12 reload_probe）。mob 不入存档
#（_save_list 只收 item / xp_orb），读档后动物由未改动列的地形生成重建；未加载列挂起条目同清（跨世界残留）
func _clear_all(_args: Array = []) -> void:
	var alive: Array[McEntity] = []
	for e in _list:
		if e != null and is_instance_valid(e) and not e._dead:
			alive.append(e)
	for e in alive:
		e.despawn(false)
	_list.clear()
	_pending.clear()


# W2-05 实体持久化快照（只收 kind item / xp_orb；mob W7+）：[{id, pos:[x,y,z], data}]
func _save_list() -> Array:
	var out: Array = []
	for e in _list:
		if not is_instance_valid(e) or e.def == null:
			continue
		if e.def.kind != &"item" and e.def.kind != &"xp_orb":
			continue
		out.append({
			"id": String(e.def.id),
			"pos": [e.position.x, e.position.y, e.position.z],
			"data": _data_to_save(e.data),
		})
	return out


# 存档前规整：McStack 字典的 StringName → String（JSON 可写）
func _data_to_save(data: Dictionary) -> Dictionary:
	var out: Dictionary = {}
	for k in data.keys():
		var v: Variant = data[k]
		if k == "stack" and v is Dictionary:
			var s: Dictionary = v
			out[k] = {
				"item_id": String(s.get("item_id", "")),
				"count": int(s.get("count", 0)),
				"data": s.get("data", {}),
			}
		else:
			out[k] = v
	return out


# 世界 _begin 后按 GENERATED 列恢复（W1-07 meta.entities 空位）；未加载列挂起，列就绪自动 spawn
func _load_list(list: Array) -> void:
	for entry_v in list:
		if not (entry_v is Dictionary):
			continue
		var entry: Dictionary = entry_v
		var id := StringName(String(entry.get("id", "")))
		var pos_a: Array = entry.get("pos", [0, 0, 0])
		var pos := Vector3(float(pos_a[0]), float(pos_a[1]), float(pos_a[2]))
		var data_v: Variant = entry.get("data", {})
		var data: Dictionary = data_v if data_v is Dictionary else {}
		if data.has("stack") and data["stack"] is Dictionary:
			var s: Dictionary = data["stack"]
			s["item_id"] = StringName(String(s.get("item_id", "")))
		var c: Vector2i = _WorldTopology.chunk_of(_WorldTopology.floor_pos(pos))
		if Mc.world != null and Mc.world.is_loaded(c):
			spawn(id, pos, data)
		else:
			if not _pending.has(c):
				_pending[c] = []
			_pending[c].append({"id": String(id), "pos": [pos.x, pos.y, pos.z], "data": data})


# 挂起条目在列 GENERATED 后补 spawn（每物理帧检查一次；空表零成本）；同处驱动进场期模型预热（票 G-03）
func _physics_process(_delta: float) -> void:
	_prewarm_drive()
	if _pending.is_empty():
		return
	for c in _pending.keys():
		if Mc.world == null or not Mc.world.is_loaded(c):
			continue
		var arr: Array = _pending[c]
		_pending.erase(c)
		for entry_v in arr:
			var entry: Dictionary = entry_v
			var pos_a: Array = entry.get("pos", [0, 0, 0])
			var pos := Vector3(float(pos_a[0]), float(pos_a[1]), float(pos_a[2]))
			spawn(StringName(String(entry.get("id", ""))), pos, entry.get("data", {}))


# 射线 / 重叠共用空间（实体挂在 Mc 子树，继承根视口 World3D）
func _space() -> PhysicsDirectSpaceState3D:
	return get_tree().root.world_3d.direct_space_state
