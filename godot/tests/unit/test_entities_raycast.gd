## test_entities_raycast.gd — test
## 职责：W2-02 实体侧用例 —— StaticBody 命中回填 block_pos / spawn 内置 mc:item 射线命中实体 / overlap / count_in / despawn / McInventory add / remove / changed / 越界 / intersect_ray 耗时
## interface: test_block_hit / test_entity_hit / test_overlap / test_count_and_despawn / test_inventory / test_ray_timing
## 依赖: Mc.entities / Mc.world（测试列）、McInventory / McStack、GUT
## 可测性: headless GUT 跑，判定 = 退出码 + junit；intersect_ray 耗时打印供票尾实测记录
extends GutTest

var _old_treat: int = -1


func before_each() -> void:
	# 测试 def：物品堆叠上限 16（使 4 格总容量 = 64，对齐票面 add 数）
	Mc.packs._loading_id = &"test:w2t"
	Mc.packs._begin_pack(&"test:w2t")
	var gem := McItemDef.new()
	gem.id = &"test:gem"
	gem.max_stack = 16
	Mc.items.register(gem)
	Mc.packs._end_pack(&"test:w2t", true)


func after_each() -> void:
	if _old_treat >= 0:
		var et = GutUtils.get_error_tracker()
		et.treat_push_error_as = _old_treat
		_old_treat = -1
	# free（非 queue_free）：避免帧末才出物理空间，泄漏进下一个用例的 overlap
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test:w2t")
	Mc.items._rollback(&"test:w2t")
	Mc.world._columns.clear()


func _put_loaded_column() -> void:
	var col := preload("res://mc_engine/internal/chunk_column.gd").new(0, 0)
	col.state = preload("res://mc_engine/internal/chunk_column.gd")._GENERATED
	Mc.world._put_column(Vector2i(0, 0), col)


func _put_block_body() -> StaticBody3D:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(1, 1, 1)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(1.5, 0.5, 0.5)
	add_child_autofree(body)
	return body


func test_block_hit() -> void:
	_put_block_body()
	var hit := Mc.entities.raycast(Vector3(0.5, 0.5, 0.5), Vector3(1, 0, 0), 4.5)
	assert_eq(hit.hit_kind, &"block", "StaticBody 命中 → hit_kind block")
	assert_eq(hit.block_pos, Vector3i(1, 0, 0), "block_pos = floor_pos(position - normal * 0.5)")
	assert_eq(hit.normal, Vector3(-1, 0, 0), "命中面法线")
	assert_eq(hit.entity, null, "entity = null")


func test_entity_hit() -> void:
	_put_loaded_column()
	var e := Mc.entities.spawn(&"mc:item", Vector3(3.5, 0.25, 0.5))
	assert_ne(e, null, "spawn mc:item 成功")
	# 从胶囊中心高度打（spawn y=0.25 时胶囊底缘 y=0.25，正好切线不打）
	var hit := Mc.entities.raycast(Vector3(0.5, 0.5, 0.5), Vector3(1, 0, 0), 5.0)
	assert_eq(hit.hit_kind, &"entity", "命中实体 → hit_kind entity")
	assert_ne(hit.entity, null, "entity 非空")
	if hit.entity != null:
		assert_eq(hit.entity.def.id, &"mc:item", "entity.def.id = mc:item")
	assert_eq(hit.block_pos, Vector3i.ZERO, "实体命中不填 block_pos（缺省）")


func test_overlap() -> void:
	_put_loaded_column()
	Mc.entities.spawn(&"mc:item", Vector3(3.5, 0.25, 0.5))
	var center := Vector3(3.5, 0.25, 1.3)
	assert_eq(Mc.entities.overlap(center, 1.0).size(), 1, "半径 1.0 含实体")
	assert_eq(Mc.entities.overlap(center, 0.1).size(), 0, "半径 0.1 不含")


func test_count_and_despawn() -> void:
	_put_loaded_column()
	Mc.entities.spawn(&"mc:item", Vector3(3.5, 0.25, 0.5))
	assert_eq(Mc.entities.count_in(&"misc"), 1, "count_in(misc) = 1")
	assert_eq(Mc.entities.all().size(), 1, "all().size() 一致")
	var e := Mc.entities.all()[0]
	e.despawn()
	assert_eq(Mc.entities.all().size(), 0, "despawn 后清单为空")


func test_inventory() -> void:
	var inv := McInventory.new(4)
	var stack := McStack.new()
	stack.item_id = &"test:gem"
	stack.count = 70
	var changed := [0]
	inv.changed.connect(func() -> void: changed[0] += 1)
	assert_eq(inv.add(stack), 6, "add(70) 返回未放入 6（4 槽 × 上限 16 = 64）")
	assert_eq(inv.count_of(&"test:gem"), 64, "count_of = 64")
	assert_eq(changed[0], 1, "changed 发出一次")
	assert_eq(inv.remove(&"test:gem", 10), 10, "remove 10 返回 10")
	assert_eq(inv.count_of(&"test:gem"), 54, "移除后余 54")
	assert_gt(changed[0], 1, "remove 也发 changed")
	# 越界 set_slot：push_error 忽略不崩（GUT push_error 监视降档，after_each 恢复）
	var et = GutUtils.get_error_tracker()
	_old_treat = et.treat_push_error_as
	et.treat_push_error_as = GutUtils.TREAT_AS.NOTHING
	inv.set_slot(-1, stack)
	inv.set_slot(4, stack)
	assert_eq(inv.count_of(&"test:gem"), 54, "越界写被忽略")


func test_ray_timing() -> void:
	_put_loaded_column()
	Mc.entities.spawn(&"mc:item", Vector3(3.5, 0.25, 0.5))
	# 预热（票 W2-02 验收 5：tests 侧测 intersect_ray 单次耗时）
	Mc.entities.raycast(Vector3(0.5, 0.5, 0.5), Vector3(1, 0, 0), 5.0)  # t2:allow wall_clock
	var t0 := Time.get_ticks_usec()  # t2:allow wall_clock
	for i in range(200):
		Mc.entities.raycast(Vector3(0.5, 0.5, 0.5), Vector3(1, 0, 0), 5.0)
	var per_us := float(Time.get_ticks_usec() - t0) / 200.0  # t2:allow wall_clock
	print(" intersect_ray 单次耗时 = %.2f us" % per_us)
	assert_true(per_us >= 0.0, "耗时测量有效")
