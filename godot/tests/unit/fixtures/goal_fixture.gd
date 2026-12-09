## goal_fixture.gd — test
## 职责：W7-04 goal 库测试公共夹具（票 W7-04 验收 2）：zombie / arrow def 注册（.tres，一次）、平地 / 水池、
##   玩家注入、rule 覆盖（W8 票未落键的临时表，after 还原）、tick 推进
## interface: register_defs / register_paths / rollback_defs / fill_floor / put_floor_body / put_water / make_player / push_ticks / push_rules / pop_rules
## 依赖: Mc.entities / world / game / hooks、McEntityDef、chunk_column
## 可测性: headless GUT（tests/unit/test_goals_*.gd 共用）
## 禁止事项: 不加 class_name Mc；不引用 Time.get_ticks；def 注册幂等（按 _defs 实况，不用进程级「已注册」门——票 R1-03）
extends RefCounted

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")

# 直登 def 的归属包 id（Mc.entities._def_owner；不经 Mc.packs.load，故永不随包回滚）
const DEF_OWNER := &"test:goal_fixture"


# zombie.tres / arrow.tres 注册（跨用例复用）：每次按 Mc.entities._defs 实况补登——票 R1-03 根因：W11-01 G1 起实体 def
# 随 vanilla 卸包回滚，旧 static _defs_done 门在首个卸包后永久失效 ⇒ 零包用例 spawn zombie 得 null（顺序依赖）。
# 走 Mc.entities._loading_id 登记窗口：与包加载同口径放行（世界有列时窗口外注册会被守卫拒）
static func register_defs() -> void:
	register_paths(["res://packs/vanilla/entities/zombie.tres", "res://packs/vanilla/entities/arrow.tres"])


# 任意 .tres def 直登（同 DEF_OWNER 归属；票 R2-10：vanilla 清单已登记实体 def ⇒ 包在时这里恒为空操作；
# 只有不载包的零包用例才真正补登，teardown 须调 rollback_defs 回滚——带 owner 的登记不回滚会让后续套件
# 载 vanilla 时报「重复 id」（原 R1-04 ⑧「靠前序套件直登且永不回滚」的做法就此废止）
static func register_paths(paths: Array[String]) -> void:
	var prev: StringName = Mc.entities._loading_id
	Mc.entities._loading_id = DEF_OWNER
	for res_path in paths:
		var def: McEntityDef = load(res_path)
		if not Mc.entities._defs.has(def.id):
			Mc.entities.register(def)
	Mc.entities._loading_id = prev


# 回滚夹具 owner 的全部 def 登记及其存活实体（票 R2-10；McEntities._rollback 同包卸载口径）
static func rollback_defs() -> void:
	Mc.entities._rollback(DEF_OWNER)


static func put_column() -> void:
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)


# 平地：16×16 grass 顶面 y = 0 + StaticBody 供 move_and_slide
static func fill_floor(parent: Node) -> void:
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	Mc.world.fill(Vector3i(0, -1, 0), Vector3i(16, 1, 16), grass)
	put_floor_body(parent)


# 仅地面 StaticBody（不 edit 任何方块：零包用例 blocks 未注册，fill 会 push_error）
static func put_floor_body(parent: Node) -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(16, 1, 16)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(8, -0.5, 8)
	parent.add_child(body)


# 水池：3×1×3 静态水（from = 左下角，逐格 edit；test_water_swim 同口径）
static func put_water(from: Vector3i) -> void:
	var water := Mc.blocks.state(&"minecraft:water")
	for dx in 3:
		for dz in 3:
			Mc.world.edit(from + Vector3i(dx, 0, dz), water, &"generation")


static func make_player(parent: Node, pos: Vector3) -> McPlayer:
	var p := McPlayer.new()
	p.position = pos
	parent.add_child(p)
	Mc.game.player = p
	return p


# 推进 n 个引擎 tick（每 tick 3 物理帧 + 1 process_frame）
static func push_ticks(node: Node, n: int) -> void:
	for i in range(n * 3):
		await node.get_tree().physics_frame
	await node.get_tree().process_frame


# rule 覆盖：W8 票未落键的临时表（优先级同 0、seq 更晚 → 赢；未知键转发原钩子）
# 返回句柄；after_each 用 pop_rules 还原
static func push_rules(extra: Dictionary) -> int:
	var base := Mc.hooks.get_hook(&"rule")
	var cb := func(name: StringName, default: Variant) -> Variant:
		if extra.has(String(name)):
			return extra[String(name)]
		if base.is_valid():
			return base.call(name, default)
		return default
	return Mc.hooks.set_hook(&"rule", cb)


static func pop_rules(handle: int) -> void:
	if handle > 0:
		Mc.hooks.reset(handle)
