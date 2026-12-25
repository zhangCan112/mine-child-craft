extends GutTest

const VANILLA := "res://packs/vanilla"
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

var _play: Node = null
var _world_ended := false

func before_all() -> void:
	ProjectSettings.set_setting("mc/world/view_radius_chunks", 3)
	Mc.game.player = null

func after_all() -> void:
	ProjectSettings.clear("mc/world/view_radius_chunks")

func before_each() -> void:
	if not Mc.packs.has(&"vanilla"):
		assert_true(Mc.packs.load(VANILLA))
	assert_true(Mc.save.delete(1))
	assert_true(Mc.save.delete(2))
	_world_ended = false
	_play = load("res://app/play.tscn").instantiate()
	add_child_autofree(_play)
	await get_tree().process_frame
	_play.enter({"seed": 1, "save_slot": 1})
	assert_true(await _wait_player(), "play 场景 → 玩家就绪")

func after_each() -> void:
	for act in [&"mc_forward", &"mc_attack", &"mc_use", &"mc_inventory", &"mc_pause"]:
		Input.action_release(act)
	Mc.events.off_all(self)
	await Mc.game.end_world(false)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	Mc.save.delete(1)
	Mc.save.delete(2)
	Mc.packs.unload(&"vanilla")
	_WorldReset.reset(self)

func _wait_player() -> bool:
	var n := 0
	while n < 1800 and Mc.game.player == null:
		n += 1
		await get_tree().process_frame
	return Mc.game.player != null

func _ticks(n: int) -> void:
	for i in range(n * 3):
		await get_tree().physics_frame
	await get_tree().process_frame

func _tap_action(act: StringName) -> void:
	var ev := InputEventAction.new()
	ev.action = act
	ev.pressed = true
	Input.parse_input_event(ev)
	await get_tree().process_frame
	await get_tree().physics_frame
	var ev2 := InputEventAction.new()
	ev2.action = act
	ev2.pressed = false
	Input.parse_input_event(ev2)
	await get_tree().process_frame
	await get_tree().physics_frame

func _solid_ground(pos: Vector3i) -> bool:
	var st := Mc.world.get_block(pos)
	if st.is_air():
		return false
	var def := Mc.blocks.get_def(st.def_id)
	return def != null and String(def.hitbox) == "full" and not def.is_fluid

func _flat_around(s: Vector3i) -> bool:
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			if not _solid_ground(Vector3i(s.x + dx, s.y - 1, s.z + dz)):
				return false
			if not Mc.world.get_block(Vector3i(s.x + dx, s.y, s.z + dz)).is_air():
				return false
			if not Mc.world.get_block(Vector3i(s.x + dx, s.y + 1, s.z + dz)).is_air():
				return false
	return true

func _flat_spot(near: Vector3i, r: int) -> Vector3i:
	for d in range(r + 1):
		for dx in range(-d, d + 1):
			for dz in range(-d, d + 1):
				if maxi(absi(dx), absi(dz)) != d:
					continue
				for y in range(near.y + 2, near.y - 3, -1):
					var s := Vector3i(near.x + dx, y, near.z + dz)
					if _flat_around(s):
						return s
	return Vector3i(-1, -1, -1)

func _clear_mobs(around: Vector3, r: float) -> void:
	var gone: Array = []
	for e: McEntity in Mc.entities.all():
		if not is_instance_valid(e) or e.def == null or e.def.kind != &"mob":
			continue
		if e.def.category != &"passive" or e.global_position.distance_to(around) <= r:
			gone.append(e)
	for e: McEntity in gone:
		e.despawn(false)
	await get_tree().process_frame

func _stand_center(cell: Vector3i) -> bool:
	var p: McPlayer = Mc.game.player
	p.teleport(Vector3(cell.x + 0.5, cell.y, cell.z + 0.5))
	for i in range(12):
		await FX.ticks(self, 1)
		if p.is_on_floor():
			return true
	return false

func test_play_scene_smoke_six() -> void:
	var p: McPlayer = Mc.game.player
	assert_true(p != null, "① 前置：玩家在树")
	await FX.ticks(self, 10)
	var p0: Vector3 = p.global_position
	Input.action_press(&"mc_forward")
	await FX.ticks(self, 30)
	Input.action_release(&"mc_forward")
	await FX.ticks(self, 6)
	var d: Vector3 = p.global_position - p0
	var horiz := Vector2(d.x, d.z).length()
	assert_gt(horiz, 2.0, "① 走 30 tick 水平位移 ≥ 2.0")
	print("PLAY_SMOKE walk=%.3f blocks/30ticks" % horiz)
	var here := Vector3i(int(floorf(p.global_position.x)), int(floorf(p.global_position.y)),
		int(floorf(p.global_position.z)))
	var spot := _flat_spot(here, 6)
	assert_true(spot.y >= 0, "② 前置：落点 6 格内有 3×3 平地（落点 %s）" % here)
	if spot.y < 0:
		return
	await _clear_mobs(Vector3(spot.x + 0.5, spot.y, spot.z + 0.5), 8.0)
	assert_true(await _stand_center(spot), "② 前置：站到平地中心 %s 落地" % spot)
	print("PLAY_SMOKE spot=%s landing=%s" % [spot, here])
	var foot := spot + Vector3i(0, -1, 0)
	assert_false(Mc.world.get_block(foot).is_air(), "② 前置：脚下格非空气")
	p._camera.rotation.x = -PI / 2
	var n0 := _count_items()
	Input.action_press(&"mc_attack")
	var dig := 0
	while dig < 60 and not Mc.world.get_block(foot).is_air():
		dig += 1
		await FX.ticks(self, 1)
	Input.action_release(&"mc_attack")
	await FX.ticks(self, 2)
	assert_true(Mc.world.get_block(foot).is_air(), "② 脚下格变空气（≤ 60 tick）")
	assert_eq(_count_items(), n0 + 1, "② 掉落 mc:item + 1")
	print("PLAY_SMOKE dig=%d ticks" % dig)
	var drain := 0
	while drain < 300 and Mc.game._scheduler.pending() > 0:
		drain += 1
		await get_tree().physics_frame
	await get_tree().process_frame
	p.inventory.add(Mc.items.stack(&"minecraft:oak_planks", 5))
	var slot := -1
	for i in range(9):
		if p.inventory.get_slot(i).item_id == &"minecraft:oak_planks":
			slot = i
			break
	assert_true(slot >= 0, "③ 前置：木板入快捷栏")
	p.selected_slot = slot
	var settled := false
	for i in range(12):
		if p.is_on_floor():
			settled = true
			break
		await FX.ticks(self, 1)
	assert_true(settled, "③ 前置：挖完脚下落进坑里站定")
	p._camera.rotation.x = -0.55
	var hit := p.look_target()
	assert_true(hit != null and hit.hit_kind == &"block", "③ 前置：准星命中地形")
	var place: Vector3i = hit.block_pos + Vector3i(int(hit.normal.x), int(hit.normal.y),
		int(hit.normal.z))
	assert_false(p._entity_blocks(place), "③ 前置：目标格 %s 没有实体挡着" % place)
	var placed := false
	for i in range(12):
		if not Mc.world.get_block(place).is_air():
			break
		Input.action_press(&"mc_use")
		await FX.ticks(self, 2)
		Input.action_release(&"mc_use")
		await FX.ticks(self, 1)
		if Mc.world.get_block(place).is_air():
			p._try_use(p.look_target())
			await FX.ticks(self, 1)
	placed = not Mc.world.get_block(place).is_air()
	assert_true(placed, "③ 目标格非空气")
	assert_eq(p.inventory.get_slot(slot).count, 4, "③ 手持 5 → 4")
	p._camera.rotation.x = 0.0
	await _tap_action(&"mc_inventory")
	await get_tree().process_frame
	var stack: Array = Mc.hud.get("_stack")
	assert_true(stack.size() > 0, "④ 物品栏入栈")
	assert_eq(stack.back().screen_id, &"inventory", "④ 栈顶 screen_id = inventory")
	await _tap_action(&"mc_pause")
	await get_tree().process_frame
	assert_eq((Mc.hud.get("_stack") as Array).size(), 0, "④ ESC → 栈空")
	assert_false(Mc.hud.get("_blocked"), "④ 输入阻断解除")
	if DisplayServer.get_name() != "headless":
		assert_eq(Input.mouse_mode, Input.MOUSE_MODE_CAPTURED, "④ 指针回捕获")
	var residents: Dictionary = Mc.hud.get("_residents")
	for id in [&"hotbar", &"health", &"hunger"]:
		var node: Control = residents.get(id)
		assert_true(node != null and is_instance_valid(node) and node.visible,
			"⑤ 常驻 %s 在树且可见" % String(id))
	Mc.events.on(&"world_ended", func() -> void: _world_ended = true)
	await Mc.game.end_world(true)
	assert_true(_world_ended, "⑥ world_ended 回执")
	assert_true(Mc.save.has(1), "⑥ 槽 1 存档在")
	_play.enter()
	assert_true(await _wait_player(), "⑥ Enter 重进 → 玩家重新就绪")
	print("PLAY_SMOKE reenter=ok world_ended=true save_slot1=true")

func test_play_scene_title_first() -> void:
	var prev_skin: StringName = Mc.hud._current_skin
	Mc.hud.set_skin(&"java_desktop")
	await Mc.game.end_world(true)
	_play.queue_free()
	await get_tree().process_frame
	_play = load("res://app/play.tscn").instantiate()
	add_child_autofree(_play)
	await get_tree().process_frame
	await get_tree().process_frame
	assert_null(Mc.game.player, "① 启动不自动进世界")
	var stack: Array = Mc.hud.get("_stack")
	assert_eq(stack.size(), 1, "① 启动即主菜单（栈 1）")
	var title: Control = stack.back()
	assert_eq(title.screen_id, &"title", "① 栈顶 = title")
	assert_true(title.scene_file_path.contains("java_desktop/title"), "① 主菜单走当前皮肤")
	var list: ItemList = title.get_node("PanelMain/SlotList")
	assert_gt(list.item_count, 0, "① 存档列表非空")
	var btn_play: Button = title.get_node("PanelMain/BtnPlay")
	assert_true(btn_play.disabled, "① 未选中槽时 Play 禁用")
	title._on_slot_selected(0)
	assert_false(btn_play.disabled, "① 选中槽后 Play 启用")
	btn_play.pressed.emit()
	assert_true(await _wait_player(), "② 点 Play 进世界")
	assert_eq((Mc.hud.get("_stack") as Array).size(), 0, "② 进世界后主菜单关闭")
	assert_eq(_play._title, null, "② play 释放主菜单引用")
	Mc.hud.set_skin(prev_skin)

func test_play_scene_title_play_resumes_selected_slot() -> void:
	var p: McPlayer = Mc.game.player
	var pos_a := _stand_pos(4, -10)
	var pos_b := _stand_pos(12, -4)
	var pos_c := _stand_pos(16, 0)
	p.teleport(pos_a)
	await get_tree().physics_frame
	assert_true(await Mc.save.save(1), "槽 1 保存")
	p.teleport(pos_b)
	await get_tree().physics_frame
	assert_true(await Mc.save.save(2), "槽 2 保存")
	await Mc.game.end_world(false)
	await get_tree().process_frame
	await get_tree().process_frame
	var title := _title_screen()
	assert_not_null(title, "结束回标题")
	var idx := _slot_index(title, 2)
	assert_gt(idx, -1, "列表含槽 2")
	_press_play(title, idx)
	assert_true(await _wait_player(), "点 Play 进世界")
	assert_eq(Mc.game._current_slot, 2, "进入选中的槽 2")
	assert_true(Mc.game._loaded_from_slot, "走读档分支")
	p = Mc.game.player
	_assert_xz(p.global_position, pos_b, "首次读档")
	var before := _slot_tick(2)
	await _ticks(2)
	p.teleport(pos_c)
	await get_tree().physics_frame
	Mc.game._save_and_quit()
	var guard := 0
	while guard < 600 and (Mc.game.player != null or Mc.hud._stack.is_empty()):
		guard += 1
		await get_tree().process_frame
	assert_null(Mc.game.player, "保存并退出完成")
	await get_tree().process_frame
	var after := _slot_tick(2)
	assert_gt(after, before, "保存并退出更新槽 2 saved_tick")
	var title2 := _title_screen()
	assert_not_null(title2, "保存退出回标题")
	var idx2 := _slot_index(title2, 2)
	_press_play(title2, idx2)
	assert_true(await _wait_player(), "再次点 Play 进世界")
	assert_eq(Mc.game._current_slot, 2, "再次进入槽 2")
	p = Mc.game.player
	_assert_xz(p.global_position, pos_c, "再次读档")
	assert_eq(_slot_tick(2), after, "saved_tick 保持最新")

func test_play_scene_corrupt_slot_returns_to_title() -> void:
	await Mc.game.end_world(false)
	await get_tree().process_frame
	DirAccess.make_dir_recursive_absolute("user://mc/slot1/")
	var f := FileAccess.open("user://mc/slot1/meta.json", FileAccess.WRITE)
	f.store_string("{\"format\":2,\"trunc")
	f.close()
	var before := FileAccess.get_file_as_string("user://mc/slot1/meta.json")
	_play.enter({"seed": 1, "save_slot": 1})
	assert_true(_play._entering, "进入流程已启动")
	var guard := 0
	while guard < 300 and _play._entering:
		guard += 1
		await get_tree().process_frame
	assert_false(_play._entering, "进入流程已结束")
	assert_null(Mc.game.player, "坏档不生成玩家")
	var title := _title_screen()
	assert_not_null(title, "回到标题屏")
	if title != null:
		var notice: Label = title.get_node("PanelMain/Notice")
		assert_ne(notice.text, "", "标题屏提示存档读不出")
	assert_eq(Mc.game._current_slot, -1, "未绑槽号")
	assert_eq(FileAccess.get_file_as_string("user://mc/slot1/meta.json"), before, "原文件未被改写")

func test_window_close_saves_and_ends_world() -> void:
	var p: McPlayer = Mc.game.player
	var pos := _stand_pos(12, -4)
	p.teleport(pos)
	await get_tree().physics_frame
	assert_false(Mc.save.has(1), "关窗口前槽 1 没有存档")
	var intercepted := not get_tree().auto_accept_quit
	_play.quit_after_close = false
	_play.notification(Node.NOTIFICATION_WM_CLOSE_REQUEST)
	var guard := 0
	while guard < 600 and Mc.game.player != null:
		guard += 1
		await get_tree().process_frame
	assert_null(Mc.game.player, "点窗口关闭按钮 → 世界结束")
	assert_true(Mc.save.has(1), "关窗口前存了档")
	var restored := get_tree().auto_accept_quit
	_play.enter({"seed": 1, "save_slot": 1})
	assert_true(await _wait_player(), "重新进入槽 1")
	if Mc.game.player == null:
		return
	_assert_xz(Mc.game.player.global_position, pos, "关窗口时存下的位置还在")
	assert_true(intercepted, "世界进行中，关窗口由主场景接管")
	assert_true(restored, "回到标题后关窗处理交还缺省")

func test_window_close_saves_while_paused() -> void:
	var p: McPlayer = Mc.game.player
	p.teleport(_stand_pos(16, 0))
	await get_tree().physics_frame
	Mc.game.pause()
	assert_true(Mc.game.is_paused(), "布景：游戏处于暂停")
	_play.quit_after_close = false
	_play.notification(Node.NOTIFICATION_WM_CLOSE_REQUEST)
	var guard := 0
	while guard < 600 and Mc.game.player != null:
		guard += 1
		await get_tree().process_frame
	assert_null(Mc.game.player, "暂停时点窗口关闭按钮 → 世界结束")
	assert_true(Mc.save.has(1), "暂停时关窗口也存档")
	assert_false(Mc.game.is_paused(), "关窗口后没有留在暂停状态")
	Mc.game.resume()

func _stand_pos(x: int, z: int) -> Vector3:
	for y in range(100, -60, -1):
		var st := Mc.world.get_block(Vector3i(x, y, z))
		if st.is_air():
			continue
		var def := Mc.blocks.get_def(st.def_id)
		if def == null or def.is_fluid or String(def.hitbox) != "full" or def.render_kind != &"cube":
			continue
		var bname := String(st.def_id)
		if bname.contains("leaves") or bname.contains("log") or bname.contains("wood"):
			continue
		if not Mc.world.get_block(Vector3i(x, y + 1, z)).is_air():
			continue
		return Vector3(float(x) + 0.5, float(y) + 1.0, float(z) + 0.5)
	return Mc.world.spawn_point

func _title_screen() -> Control:
	var stack: Array = Mc.hud.get("_stack")
	if stack.is_empty():
		return null
	var top: Control = stack.back()
	if top.screen_id != &"title":
		return null
	return top

func _slot_index(title: Control, slot: int) -> int:
	var ids: Array = title._slot_ids
	return ids.find(slot)

func _press_play(title: Control, idx: int) -> void:
	var list: ItemList = title.get_node("PanelMain/SlotList")
	list.select(idx)
	title._on_slot_selected(idx)
	var btn_play: Button = title.get_node("PanelMain/BtnPlay")
	btn_play.pressed.emit()

func _slot_tick(slot: int) -> int:
	for entry: Dictionary in Mc.save.list():
		if int(entry.get("slot", -1)) == slot:
			return int(entry.get("saved_tick", 0))
	return -1

func _assert_xz(got: Vector3, want: Vector3, tag: String) -> void:
	assert_almost_eq(got.x, want.x, 0.05, "%s x" % tag)
	assert_almost_eq(got.z, want.z, 0.05, "%s z" % tag)
	assert_almost_eq(got.y, want.y, 1.5, "%s y" % tag)

func _count_items() -> int:
	var n := 0
	for e in Mc.entities.all():
		if e.def != null and e.def.id == &"mc:item":
			n += 1
	return n

func _count_prefix(prefix: String) -> int:
	var n := 0
	for r: Dictionary in Mc.audio._pool._recent_plays:
		if String(r.event).begins_with(prefix):
			n += 1
	return n

func test_play_scene_audio() -> void:
	var pool = Mc.audio._pool
	assert_true(AudioServer.get_bus_index("music") >= 0 and AudioServer.get_bus_index("sfx") >= 0 \
		and AudioServer.get_bus_index("voice") >= 0, "① 总线 music / sfx / voice 存在")
	assert_true(pool._current_mood in [&"day", &"night", &"calm", &"battle", &"nether"],
		"② 进世界即由 vanilla 导演定情绪（%s）" % pool._current_mood)
	for i in 60:
		if pool._bgm_state == &"playing":
			break
		await _ticks(1)
	assert_eq(pool._bgm_state, &"playing", "③ 首曲延迟到点起播")
	assert_true(pool._bgm != null and pool._bgm.playing, "③ BGM 播放器在播")
	if pool._bgm != null:
		assert_true(pool._bgm.stream is AudioStreamOggVorbis, "③ 播的是 vanilla 曲库（Ogg Vorbis）")
		assert_eq(pool._bgm.bus, &"music", "③ BGM 走 music 总线")
	var p: McPlayer = Mc.game.player
	pool._recent_plays.clear()
	p._camera.rotation.x = -PI / 2
	Input.action_press(&"mc_attack")
	for i in 20:
		if _count_prefix("hit.") > 0:
			break
		await _ticks(1)
	Input.action_release(&"mc_attack")
	assert_gt(_count_prefix("hit."), 0, "④ 挖掘出敲击声")
	p._camera.rotation.x = 0.0
	pool._recent_plays.clear()
	Input.action_press(&"mc_forward")
	await _ticks(30)
	Input.action_release(&"mc_forward")
	assert_gt(_count_prefix("step."), 0, "④ 走路出脚步声")
