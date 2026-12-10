## test_event_subscriptions.gd — test
## 职责：R3-04 发现的系统性盲区——事件 handler 与 API §3.10 载荷不符时 GDScript 静默不调用
##   （vanilla_pack._on_entity_spawned 写成 func(payload: Array) 收 [entity: McEntity]，自 W9-02 起从未执行：
##   幼年北极熊 600 次 spawn 出现 0 次）。门禁两层：① arity（Callable.get_argument_count ≥ 载荷个数）；
##   ② 行为：真实载荷实弹派发，断言 handler 真被执行——覆盖「个数对、类型错」这一 arity 抓不到的情形
## interface: test_*（GUT）
## 依赖: Mc 门面、packs/vanilla（订阅来源）、docs/mc-base/engine-api-v0.1.md §3.10（载荷表）
## 可测性: headless GUT；红自证：arity 少参必被 ① 抓到、类型错必被 ② 抓到
extends GutTest

const VANILLA := "res://packs/vanilla"

const ARITY := {
	&"block_edited": 4, &"block_broken": 3, &"furnace_progress": 3,
	&"entity_spawned": 1, &"entity_died": 2, &"entity_hurt": 3,
	&"player_changed": 2, &"player_died": 1, &"player_respawned": 1,
	&"recipe_crafted": 2, &"item_picked_up": 2,
	&"item_damaged": 3, &"item_broke": 2,
	&"world_started": 2, &"world_ended": 0,
	&"tick": 1, &"phase_changed": 2, &"save_loaded": 1, &"save_saved": 1,
	&"pack_loaded": 1, &"pack_unloaded": 1, &"explosion": 2,
}


func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA), "vanilla 载入")


func after_each() -> void:
	Mc.packs.unload(&"vanilla")


func _mismatches() -> Array:
	var bad: Array = []
	for ev_v: Variant in Mc.events._subs.keys():
		var ev: StringName = ev_v
		if not ARITY.has(ev):
			continue
		var need: int = ARITY[ev]
		for s in Mc.events._subs[ev]:
			var cb: Callable = s.handler
			if not cb.is_valid():
				continue
			var have := cb.get_argument_count()
			if have < need:
				bad.append("%s ← %s：handler 只收 %d 参，载荷 %d 参（少收的参数静默丢弃 / 类型不符则整个 handler 不执行）" % [
					ev, str(cb), have, need])
	return bad


func test_all_subscriptions_accept_full_payload() -> void:
	var bad := _mismatches()
	assert_eq(bad.size(), 0, "事件订阅签名与 API §3.10 载荷不符 %d 处：\n%s" % [bad.size(), "\n".join(PackedStringArray(bad))])


func _polar_bear() -> McEntity:
	var col_script := preload("res://mc_engine/internal/chunk_column.gd")
	var col = col_script.new(0, 0)
	col.state = col_script._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	return Mc.entities.spawn(&"minecraft:polar_bear", Vector3(4, 0, 4))


# ② 行为：正确签名 (e: McEntity) 的 handler 随真实 spawn 被调用
func test_correct_signature_handler_runs_on_real_spawn() -> void:
	var ran := [false]
	var id := Mc.events.on(&"entity_spawned", func(e: McEntity) -> void: ran[0] = e != null)
	var e := _polar_bear()
	Mc.events.off(id)
	assert_not_null(e, "spawn polar_bear")
	assert_true(ran[0], "正确签名 handler 随真实 spawn 被调用")
	if e != null:
		e.despawn(false)
	Mc.world._columns.clear()


# ② 行为：原 bug 形态「func(payload: Array) 收 [entity]」——个数相同、类型不符 ⇒ 静默不调用（这是门禁存在的理由）
func test_wrong_type_same_arity_handler_is_silently_skipped() -> void:
	var ran := [false]
	var id := Mc.events.on(&"entity_spawned", func(_payload: Array) -> void: ran[0] = true)
	var e := _polar_bear()
	Mc.events.off(id)
	assert_not_null(e, "spawn polar_bear")
	assert_false(ran[0], "个数相同但类型错的 handler 不会被调用（GDScript 静默跳过）——即原 bug 形态")
	if e != null:
		e.despawn(false)
	Mc.world._columns.clear()


# vanilla 的 entity_spawned handler 真的生效：幼年北极熊按 20% 出现且缩到 0.5（修复前 600 次 0 出现）
func test_vanilla_baby_polar_bear_appears() -> void:
	var babies := 0
	var scaled := 0
	for i in range(300):
		var e := _polar_bear()
		if e == null:
			continue
		if bool(e.data.get("baby", false)):
			babies += 1
			var vis := e.get_node_or_null(^"Visual") as Node3D
			if vis != null and absf(vis.scale.x - 0.5) < 0.001:
				scaled += 1
		e.despawn(false)
	Mc.world._columns.clear()
	assert_gt(babies, 20, "300 次 spawn 应出现幼年北极熊（期望约 60；修复前恒 0）")
	assert_eq(scaled, babies, "每只幼年都被包侧缩到 0.5")


# 红自证 ①：arity 少参的订阅必被 _mismatches 抓到
func test_bad_arity_subscription_is_caught() -> void:
	var id := Mc.events.on(&"block_edited", func(_pos: Vector3i) -> void: pass)
	var bad := _mismatches()
	Mc.events.off(id)
	assert_eq(bad.size(), 1, "arity 少参订阅应被门禁抓到：%s" % str(bad))
