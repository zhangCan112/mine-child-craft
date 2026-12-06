## plain_night.gd — test
## 职责：票 W8-04 提示——W7-05 平地 + 夜晚夹具抽出：vanilla 包、def 幂等注册、平地列、玩家固定、夜、全清场
## interface: setup(parent, def_paths) / teardown(parent) / ticks(node, n)
## 依赖: goal_fixture、Mc.packs / entities / world / hud / game / clock / blocks、McPlayer
## 可测性: headless GUT（tests/unit/test_hostile_e2e.gd）
## 禁止事项: def 只注册一次（幂等门）；等 tick 一律走 ticks（goal_fixture.push_ticks 口径）
extends RefCounted

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

static var _registered: Dictionary = {}


# vanilla 载入 + def 幂等注册 + 平地列 + 夜（18000）；推进 1 tick 结算
static func setup(parent: Node, def_paths: Array[String]) -> void:
	assert(parent != null, "夹具 parent 必填")
	assert_true_pack()
	FX.register_defs()
	# 跨套件污染根因（W8-03 实测）：上游文件残留 world._columns → register 静默拒注册 →
	# 列清空后再注册（与 test_hostile_others 同口径），put_column 补测试列
	Mc.world._columns.clear()
	for path in def_paths:
		var def: McEntityDef = load(path)
		if not Mc.entities._defs.has(def.id):
			Mc.entities.register(def)
		_registered[def.id] = true
	FX.put_column()
	FX.fill_floor(parent)
	Mc.clock.set_time_of_day(18000)
	await ticks(parent, 1)


# 全清场：暂停 / HUD / 事件 / 昼夜 / 玩家 / 实体 / 方块 / 列 / 包（三张敌对测试文件收敛口径）
static func teardown(parent: Node) -> void:
	if parent.is_inside_tree():
		parent.get_tree().paused = false
	if Mc.hud != null:
		Mc.hud._close_all()
		Mc.hud._on_world_ended()
	Mc.events.off_all(parent)
	Mc.clock.set_time_of_day(0)
	Mc.game.player = null
	for c in parent.get_children():
		if c is McPlayer or c is StaticBody3D:
			c.free()
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")


# vanilla 载入（幂等：已加载 → false 但不红）
static func assert_true_pack() -> void:
	var ok := Mc.packs.load("res://packs/vanilla")
	assert(ok or Mc.packs.has(&"vanilla"), "vanilla 载入")


# 推进 n 个引擎 tick（每 tick 3 物理帧 + 1 process_frame）
static func ticks(node: Node, n: int) -> void:
	await FX.push_ticks(node, n)
