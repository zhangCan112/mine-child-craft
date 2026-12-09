## test_day_one_loop.gd — test
## 职责：票 W6-04 M1 中期集成验收——第一天循环端到端 headless 脚本：出生 → 砍树 → 木板 / 木棍 / 工作台 → 木镐 → 挖石 → 石镐 → 熔炉 → 烧原木得木炭（lit 13）→ 火把（方块光 14）→ 烤猪排 / 吃（饥饿 / 饱和）→ 过夜（天光 4/15、火把仍亮）→ 溺水（眼入水 320 tick −2 HP）→ 死亡 / 重生（20/20/5）→ 存档重进（熔炉续烧、火把光恢复、昼夜延续）；全部经公开 API + Mc.input 真实输入路径（Input.action_press / parse_input_event），等待一律信号 / 条件 + 短超时
## interface: test_01_spawn … test_12_save_reload（GUT，声明序串行；before_all 起世界一次，after_all 清场 + 打印时间线）
## 依赖: Mc 门面、packs/vanilla、helpers/world_reset.gd、GUT、GrabbedItemStackView（HUD 根树自带）
## 可测性: headless GUT（GUT_SELECT=day_one_loop）；墙钟提速走 physics tps（动作段 240 / 空闲段 1920，Engine.time_scale 实测对 4.7.2 headless 吞吐无效，记票尾）；每段输出 DAY_ONE_LOOP| 行供 .scratch 时间线汇总
## 禁止事项: 不改包数据 / 断言凑绿；引擎缺陷最小修复逐条登记票尾；夹具回退（teleport / 白盒注入）逐条记 _fallbacks
extends GutTest

const VANILLA := "res://packs/vanilla"
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const SEED := 7
const RADIUS := 3
# 动作段（挖掘 / 放置 / 开屏 / 进食）物理帧率：玩家静止、判定全按刻数，逐帧位移积分差不入断言（票面 time_scale 无效的替代）
const ACTION_TPS := 240
# 空闲段（烧炼 / 过夜 / 溺水 / 读档）物理帧率：实测 1920 tps 下 headless fps 不降（物理步开销可忽略），640 tick/s
const FAST_TPS := 1920
const SLOW_STEPS := 8
const FAST_STEPS := 64
# 全脚本墙钟看门狗（信号等待挂死 → quit(3) → 包装层判红；tools 外 T5 墙钟禁令不扫 tests）
const WATCHDOG_SEC := 170.0

const LOG := &"minecraft:oak_log"
const LEAVES := &"minecraft:oak_leaves"
const STONE := &"minecraft:stone"
const PLANKS := &"minecraft:oak_planks"
const STICK := &"minecraft:stick"
const TABLE := &"minecraft:crafting_table"
const FURNACE := &"minecraft:furnace"
const TORCH := &"minecraft:torch"
const CHARCOAL := &"minecraft:charcoal"
const COBBLE := &"minecraft:cobblestone"
const W_PICK := &"minecraft:wooden_pickaxe"
const S_PICK := &"minecraft:stone_pickaxe"
const PORK := &"minecraft:porkchop"
const COOKED := &"minecraft:cooked_porkchop"

var _p: McPlayer = null
var _spawn_pos := Vector3.ZERO  # start_world 刚返回（物理未跑）时的玩家位置，① 断言用
var _ok := true  # 任一段失败 → 后续段 pending（避免级联噪音；脚本整体仍红）
# 事件计数（lambda 按值捕获 → 成员变量接，票提示 5）
var _picked := 0
# 票 R2-10：拾取到的木棍数——清树叶的随机掉落（木棍 2%）会混进背包；③ 段合成产出断言按增量算，排除拾取
var _picked_sticks := 0
var _stick_after_03 := 0
var _crafted := 0
var _lit_true := 0
var _progress := 0
var _placed := 0
var _phases: Array[StringName] = []
var _ev_phases: Array = []  # W10-01 D9：Mc.events phase_changed 载荷捕获 [[phase, time], …]
var _subs: Array[int] = []
var _died_n := 0
# 场地（出生点附近 3×3 平地，_flat_site 找，不写死坐标）
var _site := Vector3i.ZERO  # 站位格（脚）
var _table_pos := Vector3i.ZERO
var _furnace_pos := Vector3i.ZERO
var _torch_pos := Vector3i.ZERO
var _death_pos := Vector3.ZERO
var _fallbacks: Array[String] = []
var _timeline: Array = []  # [段名, 起始 tick, 结束 tick, 墙钟 ms]
var _seg_name := ""
var _seg_tick := 0
var _seg_ms := 0
var _t0_ms := 0


func _on_pick_stick(_pl, st) -> void:
	if st != null and st.item_id == STICK:
		_picked_sticks += 1


func before_all() -> void:
	_t0_ms = Time.get_ticks_msec()  # t2:allow wall_clock
	Engine.max_fps = 0
	get_tree().create_timer(WATCHDOG_SEC).timeout.connect(func() -> void:  # t2:allow wall_clock
		print("DAY_ONE_LOOP|WATCHDOG 超时 %.0fs，强退" % WATCHDOG_SEC)
		get_tree().quit(3))
	_tps(false)
	assert_true(Mc.packs.load(VANILLA), "load vanilla")
	Mc.save.delete(1)
	_subs.append(Mc.events.on(&"item_picked_up", func(_pl, _st) -> void: _picked += 1))
	_subs.append(Mc.events.on(&"item_picked_up", _on_pick_stick))
	_subs.append(Mc.events.on(&"recipe_crafted", func(_r, _n) -> void: _crafted += 1))
	_subs.append(Mc.events.on(&"furnace_progress", func(_pos, _b, _c) -> void: _progress += 1))
	_subs.append(Mc.events.on(&"block_edited", func(pos: Vector3i, _o: McBlockState, n: McBlockState, cause: StringName) -> void:
		if cause == &"player_place":
			_placed += 1
		if pos == _furnace_pos and n.get_prop(&"lit") != null and bool(n.get_prop(&"lit")):
			_lit_true += 1))
	Mc.clock.phase_changed.connect(_on_phase)
	# 票 W10-01 D9：Mc.events phase_changed 真断言数据源
	_subs.append(Mc.events.on(&"phase_changed", func(ph: StringName, t: int) -> void:
		_ev_phases.append([ph, t])))
	# 真实路径：seed 7 / 半径 3 / 槽 1（新世界；autosave 每 6000 刻落槽 1）
	var ok: bool = await Mc.game.start_world({"seed": SEED, "view_radius": RADIUS, "ready_radius": RADIUS, "save_slot": 1})
	assert_true(ok, "start_world(seed 7, radius 3, slot 1)")
	_p = Mc.game.player
	if _p != null:
		_spawn_pos = _p.global_position


func after_all() -> void:
	_tps(false)
	Engine.physics_ticks_per_second = 60
	Engine.max_physics_steps_per_frame = SLOW_STEPS
	if Mc.clock.phase_changed.is_connected(_on_phase):
		Mc.clock.phase_changed.disconnect(_on_phase)
	for id: int in _subs:
		Mc.events.off(id)
	_subs.clear()
	# 时间线（票验收 5 + lead 要求的"第一天时间线"表）
	var wall := Time.get_ticks_msec() - _t0_ms  # t2:allow wall_clock
	print("DAY_ONE_LOOP|asserts=%d pass=%d fail=%d pending=%d tick_end=%d wall_ms=%d" % [
		get_assert_count(), get_pass_count(), get_fail_count(), get_pending_count(),
		Mc.clock.tick_count, wall])
	print("DAY_ONE_LOOP|TIMELINE 段 | 起始 tick | 结束 tick | Δtick | 墙钟 ms")
	for row: Array in _timeline:
		print("DAY_ONE_LOOP|%s | %d | %d | %d | %d" % [row[0], row[1], row[2], row[2] - row[1], row[3]])
	print("DAY_ONE_LOOP|FALLBACKS %d: %s" % [_fallbacks.size(), "; ".join(_fallbacks)])
	_WorldReset.reset_all(self, true)


func after_each() -> void:
	_seg_end()
	if get_fail_count() > 0:
		_ok = false
	for act in InputMap.get_actions():
		if String(act).begins_with("mc_"):
			Input.action_release(act)
	var gi: GrabbedItemStackView = GrabbedItemStackView.get_instance()
	if gi != null and GrabbedItemStackView.grabbed_stack != null:
		gi.update_stack(null)
	_tps(false)


# ===== 等待工具（纪律 §4.11：信号 / 条件 + 短超时；裸轮询不作主等待）=====

func _tps(fast: bool) -> void:
	Engine.physics_ticks_per_second = FAST_TPS if fast else ACTION_TPS
	Engine.max_physics_steps_per_frame = FAST_STEPS if fast else SLOW_STEPS


# 精确推进 n 刻：每刻 await Mc.clock.tick（信号）+ 1 process 帧收尾
func _ticks(n: int) -> void:
	for i in range(n):
		await Mc.clock.tick
	await get_tree().process_frame


# 等条件成立或 max_ticks 刻超时（条件每刻查一次）
func _until(cond: Callable, max_ticks: int) -> bool:
	var deadline := Mc.clock.tick_count + max_ticks
	while not bool(cond.call()):
		if Mc.clock.tick_count >= deadline:
			return false
		await Mc.clock.tick
	return true


func _wait_floor(max_ticks := 12) -> bool:
	return await _until(func() -> bool: return _p.is_on_floor(), max_ticks)


func _bad(msg: String) -> void:
	_ok = false
	assert_false(true, msg)


# 前置段失败 → 本段 pending（返回 false 即早退）
func _pre(what: String) -> bool:
	if _ok:
		return true
	pending("前置段失败（%s 依赖链断），跳过" % what)
	return false


func _seg(name: String) -> void:
	_seg_name = name
	_seg_tick = Mc.clock.tick_count
	_seg_ms = Time.get_ticks_msec()  # t2:allow wall_clock


func _seg_end() -> void:
	if _seg_name == "":
		return
	_timeline.append([_seg_name, _seg_tick, Mc.clock.tick_count, Time.get_ticks_msec() - _seg_ms])  # t2:allow wall_clock
	_seg_name = ""


func _fb(what: String) -> void:
	_fallbacks.append(what)
	print("DAY_ONE_LOOP|FALLBACK " + what)


func _on_phase(phase: StringName) -> void:
	_phases.append(phase)


# ===== 输入工具（真实路径：action_press 按住 ≥ 1 刻；E / ESC 走 InputEventAction → McInput._input 沿检测）=====

func _press(action: StringName, ticks := 2) -> void:
	var act := StringName("mc_" + String(action))
	Input.action_press(act)
	await _ticks(ticks)
	Input.action_release(act)


func _hold_until(action: StringName, cond: Callable, max_ticks: int) -> bool:
	var act := StringName("mc_" + String(action))
	Input.action_press(act)
	var ok := await _until(cond, max_ticks)
	Input.action_release(act)
	await _ticks(1)
	return ok


func _key(action: StringName) -> void:
	var ev := InputEventAction.new()
	ev.action = StringName("mc_" + String(action))
	ev.pressed = true
	Input.parse_input_event(ev)
	await _ticks(1)
	var ev2 := InputEventAction.new()
	ev2.action = ev.action
	ev2.pressed = false
	Input.parse_input_event(ev2)
	await get_tree().process_frame


# ===== 定位工具 =====

# 朝向目标点（眼 → 点），yaw = atan2(−dx, −dz)、pitch = atan2(dy, 水平)；立即刷新全局变换（同帧 look_target 可读）
func _face_point(pt: Vector3) -> void:
	var dir := (pt - _p.eye_pos()).normalized()
	_p.rotation.y = atan2(-dir.x, -dir.z)
	_p._camera.rotation.x = atan2(dir.y, Vector2(dir.x, dir.z).length())
	_p.force_update_transform()
	_p._camera.force_update_transform()


func _face(pos: Vector3i) -> void:
	_face_point(Vector3(pos) + Vector3(0.5, 0.5, 0.5))


# 注视某格顶面中心（命中面法线 = 上 → 放置格 = 本格上方）
func _face_top(pos: Vector3i) -> void:
	_face_point(Vector3(pos) + Vector3(0.5, 1.0, 0.5))


# 传送锚点（脚 = cell.y）→ 等落地（票提示 2：夹具无碰撞体 / 跨格站位用 teleport 锚定）
func _stand(cell: Vector3i) -> bool:
	_p.teleport(Vector3(cell.x + 0.5, cell.y, cell.z + 0.5))
	_p.rotation.y = 0.0
	_p._camera.rotation.x = 0.0
	_p.force_update_transform()
	_p._camera.force_update_transform()
	# 等一拍让 move_and_slide 以新位置重算 is_on_floor（teleport 后回读的是旧帧结果）
	await Mc.clock.tick
	return await _wait_floor()


# 列顶空气格 y（heightmap = 最高非空格 + 1 = 脚落点）；未加载 → -1
func _top(x: int, z: int) -> int:
	var c := Vector2i(x >> 4, z >> 4)
	var col = Mc.world._column_at(c)
	if col == null:
		return -1
	return col.heightmap[(x & 15) + 16 * (z & 15)]


func _solid_full(pos: Vector3i) -> bool:
	var st := Mc.world.get_block(pos)
	var d := st.def() if st != null else null
	return d != null and d.hitbox == "full" and not d.is_fluid


# 出生点 ±r 扫 get_block 找 id（y ∈ [y0, y1]）
func _find(id: StringName, center: Vector3i, r: int, y0: int, y1: int) -> Array[Vector3i]:
	var out: Array[Vector3i] = []
	for x in range(-r, r + 1):
		for z in range(-r, r + 1):
			for y in range(y0, y1 + 1):
				var q := Vector3i(center.x + x, y, center.z + z)
				if Mc.world.get_block(q).def_id == id:
					out.append(q)
	return out


# 原木按树干列分组：列 xz → y 列表（降序 = 从上往下砍）
func _trunks(center: Vector3i, r: int) -> Array:
	var logs := _find(LOG, center, r, center.y - 12, center.y + 12)
	var cols: Dictionary = {}
	for q: Vector3i in logs:
		var k := Vector2i(q.x, q.z)
		if not cols.has(k):
			cols[k] = []
		(cols[k] as Array).append(int(q.y))
	var trunks: Array = []
	for k: Vector2i in cols.keys():
		var ys: Array = cols[k]
		ys.sort()
		ys.reverse()
		trunks.append({"xz": k, "ys": ys, "base": int(ys[ys.size() - 1]) - 1})
	trunks.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.ys.size() > b.ys.size())
	return trunks


# 树干旁站位：4 邻 → 4 对角；脚高取树基 +1 ±1（heightmap 被树冠顶高污染，不可用）、脚/头格空气、脚下实心
func _stand_spot_for(tr: Dictionary) -> Vector3i:
	var t: Vector2i = tr.xz
	var want: int = int(tr.base) + 1
	for d: Vector2i in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1),
			Vector2i(1, 1), Vector2i(-1, -1), Vector2i(1, -1), Vector2i(-1, 1)]:
		var x: int = t.x + d.x
		var z: int = t.y + d.y
		for hh_v in [want, want + 1, want - 1]:
			var hh: int = hh_v
			if not Mc.world.get_block(Vector3i(x, hh, z)).is_air() \
					or not Mc.world.get_block(Vector3i(x, hh + 1, z)).is_air():
				continue
			if not _solid_full(Vector3i(x, hh - 1, z)):
				continue
			return Vector3i(x, hh, z)
	_fb("树旁无等高站位，直接站树基东侧（%s）" % t)
	return Vector3i(t.x + 1, want, t.y)


# 朝向目标格并按住 mc_attack 直至射线首格（命中格）变空气；返回命中格 def_id（命中失败回空串）
# 射线首格即真实路径：下方原木 / 树叶遮挡都会先被打掉，调用方按 def_id 决定是否计数
func _hit_and_break(target: Vector3i, max_ticks: int) -> StringName:
	var hit := McRayHit.new()
	for attempt in range(6):
		_face(target)
		hit = _p.look_target()
		if hit.hit_kind != &"entity":
			break
		await _ticks(3)  # 掉落物挡在视线上：等拾取延迟（真实路径）过后重瞄
	if hit.hit_kind != &"block" or hit.block == null:
		_bad("射线未命中（目标 %s；hit_kind=%s eye=%s player=%s look=%s）" % [target, hit.hit_kind,
			_p.eye_pos(), _p.global_position, -_p._camera.global_basis.z])
		return &""
	var bp := hit.block_pos
	var id := hit.block.def_id
	if not await _hold_until(&"attack", func() -> bool:
			return Mc.world.get_block(bp).is_air(), max_ticks):
		_bad("命中格 %s（%s）%d 刻未破" % [bp, id, max_ticks])
		return &""
	return id


# 选中快捷栏中 id 所在格（真实 hotbar_N 键）；只在主格：物品栏屏光标拖到快捷栏（与杂物格互换）→ 再按键；屏路径失败 → 白盒换格（记回退）
func _select(id: StringName) -> bool:
	var inv: McInventory = _p.inventory
	for attempt in range(2):
		for i in range(9):
			if inv.get_slot(i).item_id == id and not inv.get_slot(i).is_empty():
				# 按住 2 刻（6 帧）：引擎锁存消费要求按下沿在非首帧时消费刻仍按住（真实按键 ≥ 50 ms）
				await _press(StringName("hotbar_%d" % (i + 1)), 2)
				if _p.selected_slot == i:
					return true
		var src := -1
		for i in range(9, inv.size):
			if inv.get_slot(i).item_id == id and not inv.get_slot(i).is_empty():
				src = i
				break
		if src < 0:
			break
		if not await _drag_to_hotbar(src, _swap_slot()):
			_fb("_select(%s)：物品栏屏拖放失败 → 白盒换格" % id)
			var j := _swap_slot()
			inv.set_slot(j, inv.get_slot(src))
			inv.set_slot(src, McStack.new())
	_bad("快捷栏 / 主格均无 %s" % id)
	return false


# 互换目标格：优先杂物（树苗 / 泥土），否则快捷栏末格
func _swap_slot() -> int:
	for i in range(9):
		if _p.inventory.get_slot(i).item_id in [&"minecraft:oak_sapling", &"minecraft:dirt"]:
			return i
	return 8


# 物品栏屏（真实 E 开屏）：Main 格光标拿取 → 放到快捷栏 j 格（非空则互换，换出物随关屏光标回包）
func _drag_to_hotbar(src: int, j: int) -> bool:
	var s := await _open_inventory()
	if s == null:
		return false
	var main: InventoryView = s.get_node("Main")
	var hotbar: InventoryView = s.get_node("Hotbar")
	var col := (src - 9) % 9
	var row := floori((src - 9) / 9.0)
	var view: ItemStackView = main.get_item_view_at_position(col, row)
	if view == null:
		await _close_top()
		return false
	var idx: int = main.inventory.items.find(view.stack)
	main._grab_stack(idx, view.stack.count)
	var ret: ItemStack = hotbar.try_place_stackv(GrabbedItemStackView.grabbed_stack, Vector2(j, 0))
	GrabbedItemStackView.get_instance().update_stack(ret)
	await _close_top()
	await get_tree().process_frame
	return _p.inventory.get_slot(j).item_id != &"" and not _p.inventory.get_slot(j).is_empty()


# 块数：取材料 → 合成格 set_slot（桥镜像，W3-04 契约）→ 取结果（shift = Shift 转移 / grab = 光标拿取 → 放快捷栏）
# cells = {格位: [id, 数量]}；返回是否取到结果
func _craft(screen: Control, cells: Dictionary, take: String) -> bool:
	var inv: McInventory = _p.inventory
	for i: int in cells:
		var c: Array = cells[i]
		if inv.remove(c[0], int(c[1])) != int(c[1]):
			_bad("材料不足 %s ×%d" % [c[0], c[1]])
			return false
		screen._craft.set_slot(i, Mc.items.stack(c[0], int(c[1])))
	await get_tree().process_frame
	await get_tree().process_frame
	var result: InventoryView = screen.get_node("Result")
	var item: ItemStack = result.inventory.get_item_at_position(0, 0)
	if item == null:
		_bad("合成无结果（cells=%s）" % cells)
		return false
	if take == "grab":
		# 光标拿取 → 放到快捷栏首个空格（真实拖放；放非空格会互换）
		var col := -1
		for j in range(9):
			if _p.inventory.get_slot(j).is_empty():
				col = j
				break
		result._grab_stack(0, item.count)
		var hotbar: InventoryView = screen.get_node("Hotbar")
		var ret: ItemStack = hotbar.try_place_stackv(GrabbedItemStackView.grabbed_stack, Vector2(maxi(col, 0), 0))
		GrabbedItemStackView.get_instance().update_stack(ret)
	else:
		var view: ItemStackView = result.get_item_view_at_position(0, 0)
		if view == null or result._quick_transfer_anywhere(view) != null:
			_bad("Shift 转移结果失败")
			return false
	# hud_crafting._consume 延迟到帧尾：消耗 + recipe_crafted + 重新 match
	await get_tree().process_frame
	await get_tree().process_frame
	await get_tree().process_frame
	return true


# 开 / 关屏（真实键）：E 开物品栏；ESC 关栈顶
func _open_inventory() -> Control:
	await _key(&"inventory")
	if not await _until(func() -> bool: return not Mc.hud._stack.is_empty(), 4):
		_bad("E 未开物品栏屏")
		return null
	var s: Control = Mc.hud._stack.back()
	if s.screen_id != &"inventory":
		_bad("栈顶非 inventory（%s）" % s.screen_id)
		return null
	await get_tree().process_frame
	return s


func _close_top() -> void:
	await _key(&"pause")
	await _until(func() -> bool: return Mc.hud._stack.is_empty(), 4)


# 右键方块开屏（真实 mc_use）→ 返回栈顶屏
func _use_screen(pos: Vector3i, id: StringName) -> Control:
	_face(pos)
	var hit := _p.look_target()
	if hit.hit_kind != &"block" or hit.block_pos != pos:
		_bad("注视 %s 实际命中 %s" % [pos, hit.block_pos])
		return null
	await _press(&"use", 2)
	if not await _until(func() -> bool: return not Mc.hud._stack.is_empty(), 4):
		_bad("mc_use 未开 %s 屏" % id)
		return null
	var s: Control = Mc.hud._stack.back()
	if s.screen_id != id:
		_bad("栈顶 %s ≠ %s" % [s.screen_id, id])
		return null
	await get_tree().process_frame
	return s


# 从熔炉屏取走输出（真实光标拿取）→ ESC 关屏（hud_screen.unbind 光标栈回包）
func _take_furnace_output() -> int:
	var s := await _use_screen(_furnace_pos, &"furnace")
	if s == null:
		return 0
	var out: InventoryView = s.get_node("Output")
	var item: ItemStack = out.inventory.get_item_at_position(0, 0)
	var n := 0 if item == null else int(item.count)
	if n > 0:
		out._grab_stack(0, n)
	await _close_top()
	await get_tree().process_frame
	return n


# 熔炉屏内把背包物品放入容器槽（W10-01 D7：真实屏路径——Main / Hotbar 视图光标拿取
# → try_place_stackv 入 Input / Fuel；不再走 get_container.set_slot 回退）
func _put_furnace(slot: int, id: StringName, n: int) -> bool:
	var s: Control = Mc.hud._stack.back()
	if s == null or s.screen_id != &"furnace":
		_bad("_put_furnace 须在 furnace 屏内调用")
		return false
	var dst: InventoryView = s.get_node("Input" if slot == 0 else "Fuel")
	# 在玩家背包镜像（Hotbar 0..8 / Main 9..35）里找 ≥ n 的目标栈
	for j in range(36):
		var st: McStack = _p.inventory.get_slot(j)
		if st.is_empty() or st.item_id != id or st.count < n:
			continue
		var src: InventoryView = s.get_node("Hotbar") if j < 9 else s.get_node("Main")
		var cell := Vector2(j, 0) if j < 9 else Vector2((j - 9) % 9, (j - 9) / 9)
		var view: ItemStackView = src.get_item_view_at_position(cell.x, cell.y)
		if view == null:
			continue
		var idx: int = src.inventory.items.find(view.stack)
		src._grab_stack(idx, n)
		var ret: ItemStack = dst.try_place_stackv(GrabbedItemStackView.grabbed_stack,
			Vector2(0, 0))
		GrabbedItemStackView.get_instance().update_stack(ret)
		await get_tree().process_frame
		var put: McStack = _container().get_slot(slot)
		# 竞态容差：放入到回读之间若跨刻且炉已燃，Fuel 立刻消耗 1（点火）→ 燃料槽接受 n 或 n−1；
		# 不符必 _bad（原静默 false 让 ⑥ 早退而 _ok 仍真 → 后续段拿不到木炭，负载抖动下 2/4 复现）
		var ok := put.item_id == id and (put.count == n or (slot == 1 and put.count == n - 1))
		if not ok:
			_bad("放料回读槽 %d = %s ×%d（期望 %s ×%d）" % [slot, put.item_id, put.count, id, n])
		return ok
	_bad("背包无 %s ×%d（可整栈拿取）" % [id, n])
	return false


func _container() -> McInventory:
	return Mc.world.get_container(_furnace_pos)


func _fstate() -> Dictionary:
	var pack = Mc.packs.get("_entries").get(&"vanilla")
	return (pack.get("_furnaces") as Dictionary).get(_furnace_pos, {})


# 出生点附近 3×3 平地（同高、上方 2 格空气、脚下实心），取最近；返回站位格（脚 y = h）
func _flat_site(center: Vector3i, r: int) -> Vector3i:
	var best := Vector3i(-1, -1, -1)
	var best_d := 1 << 30
	for dx in range(-r, r + 1):
		for dz in range(-r, r + 1):
			var cx := center.x + dx
			var cz := center.z + dz
			var h := _top(cx, cz)
			if h < 0:
				continue
			var flat := true
			for ax in range(-1, 2):
				for az in range(-1, 2):
					var x := cx + ax
					var z := cz + az
					if _top(x, z) != h or not _solid_full(Vector3i(x, h - 1, z)) \
							or not Mc.world.get_block(Vector3i(x, h, z)).is_air() \
							or not Mc.world.get_block(Vector3i(x, h + 1, z)).is_air():
						flat = false
			if not flat:
				continue
			var d := dx * dx + dz * dz
			if d < best_d:
				best_d = d
				best = Vector3i(cx, h, cz)
	return best


# 场地外一列（站位格 top、脚/头空气、脚下实心），从 site 起按距离找
func _outer_column(site: Vector3i, skip: Array) -> Vector3i:
	for r in range(2, 9):
		for dx in range(-r, r + 1):
			for dz in range(-r, r + 1):
				if maxi(absi(dx), absi(dz)) != r:
					continue
				var x := site.x + dx
				var z := site.z + dz
				var h := _top(x, z)
				if h < 0 or Vector3i(x, 0, z) in skip:
					continue
				if Mc.world.get_block(Vector3i(x, h, z)).is_air() \
						and Mc.world.get_block(Vector3i(x, h + 1, z)).is_air() \
						and Mc.world.get_block(Vector3i(x, h + 2, z)).is_air() \
						and _solid_full(Vector3i(x, h - 1, z)) and _solid_full(Vector3i(x, h - 2, z)):
					return Vector3i(x, h, z)
	return Vector3i(-1, -1, -1)


func _items_of_kind(kind: StringName) -> int:
	var n := 0
	for e in Mc.entities.all():
		if e.def != null and e.def.kind == kind:
			n += 1
	return n


# ===== ① 出生：位置 = 出生点、脚下列已加载、头顶天光 15（白天）、因子 1.0 =====
func test_01_spawn() -> void:
	_seg("① 出生")
	if _p == null:
		_bad("玩家未生成")
		return
	assert_eq(_spawn_pos, Mc.world.spawn_point, "出生位置 == spawn_point（start_world 返回瞬间）")
	var feet := Vector3i(int(_spawn_pos.x), int(_spawn_pos.y) - 1, int(_spawn_pos.z))
	assert_true(Mc.world.is_loaded(Mc.world.chunk_of(feet)), "脚下列 is_loaded")
	var head := Vector3i(int(_spawn_pos.x), int(_spawn_pos.y) + 1, int(_spawn_pos.z))
	assert_eq(Mc.world.get_sky_light(head), 15, "头顶格天光 15（白天）")
	assert_almost_eq(Mc.clock.sky_light_factor(), 1.0, 0.0001, "天光系数 1.0（time_of_day %d）" % Mc.clock.time_of_day)
	assert_true(Mc.clock.time_of_day < 12000, "白天段（tod < 12000）")
	# 落地（票 W10-01 D6：出生点 = heightmap 顶格 = 脚底坐标，与地面齐平不再高 1 格——原 D1 缺陷已收口）
	assert_true(await _wait_floor(20), "出生落地")
	assert_almost_eq(_p.global_position.y, Mc.world.spawn_point.y, 0.05,
		"落地后 y = 出生点（脚底贴地，%s）" % _p.global_position)
	assert_eq(_p.health, 20.0, "出生 20 HP")
	assert_eq(_p.hunger, 20, "出生饥饿 20")
	assert_eq(_p.inventory.count_of(LOG), 0, "出生空手")


# ===== ② 砍树：徒手按住 mc_attack 60 刻/根 → oak_log ≥ 6、item_picked_up ≥ 6 =====
func test_02_chop_tree() -> void:
	_seg("② 砍树")
	if not _pre("出生"):
		return
	var sp := Vector3i(int(_spawn_pos.x), int(_spawn_pos.y), int(_spawn_pos.z))
	var trunks := _trunks(sp, 24)
	assert_true(trunks.size() >= 1, "出生点 ±24 格有橡树（%d 棵）" % trunks.size())
	if trunks.is_empty():
		return
	var picked0 := _picked
	var ticks0 := Mc.clock.tick_count
	var want := 6
	var broke := 0
	var leaves := 0
	for tr: Dictionary in trunks:
		if _p.inventory.count_of(LOG) >= want:
			break
		var spot := _stand_spot_for(tr)
		assert_true(await _stand(spot), "站位 %s 落地" % spot)
		var t: Vector2i = tr.xz
		var ys: Array = tr.ys
		# 注视本列最高剩余原木：射线首格 = 真实路径先碰到的东西（下方原木 / 树叶），逐格按住 attack 打掉；
		# 整棵砍完（掉落才落到地面可捡）
		var guard := 0
		while guard < 30:
			guard += 1
			var remaining: Array[int] = []
			for y_v: Variant in ys:
				if Mc.world.get_block(Vector3i(t.x, int(y_v), t.y)).def_id == LOG:
					remaining.append(int(y_v))
			if remaining.is_empty():
				break
			var top := Vector3i(t.x, remaining[0], t.y)
			var got := await _hit_and_break(top, 100)
			if got == &"":
				return
			if got == LOG:
				broke += 1
			else:
				leaves += 1
		# 站进树基（原木已空）捡掉落
		var base_h: int = int(tr.base) + 1
		if Mc.world.get_block(Vector3i(t.x, base_h, t.y)).is_air() \
				and Mc.world.get_block(Vector3i(t.x, base_h + 1, t.y)).is_air():
			await _stand(Vector3i(t.x, base_h, t.y))
		await _until(func() -> bool: return _p.inventory.count_of(LOG) >= want, 120)
	var dticks := Mc.clock.tick_count - ticks0
	print("DAY_ONE_LOOP|② 砍树 broke=%d leaves=%d tick=%d picked_events=%d 首树=%s" % [broke, leaves, dticks,
		_picked - picked0, trunks[0].xz])
	assert_true(broke >= want, "破坏原木 %d ≥ %d" % [broke, want])
	assert_true(_p.inventory.count_of(LOG) >= want, "oak_log ≥ 6（实测 %d）" % _p.inventory.count_of(LOG))
	# 掉落物 0.75 格内自动合并（S-20）→ 一次拾取事件可并入多根；事件数只断言 ≥ 1（票面 ≥ 3 / ≥ 6 按合并口径偏差记票尾）
	assert_true(_picked - picked0 >= 1, "item_picked_up ≥ 1（实测 %d；合并栈口径）" % (_picked - picked0))
	assert_true(dticks >= broke * 60 and dticks <= broke * 60 + 900,
		"砍 %d 根耗时 %d 刻（含清叶 / 拾取；徒手 60 刻/根下限）" % [broke, dticks])


# ===== ③ 2×2 合成：E 开屏 → 1 原木 → 4 木板 ×4 → 木棍 ×2（8）→ 工作台 ×1 → ESC =====
func test_03_craft_2x2() -> void:
	_seg("③ 2×2 合成（木板 / 木棍 / 工作台）")
	if not _pre("砍树"):
		return
	var crafted0 := _crafted
	var stick0 := _p.inventory.count_of(STICK)
	var pick0 := _picked_sticks
	var s := await _open_inventory()
	if s == null:
		return
	for i in range(4):
		if not await _craft(s, {0: [LOG, 1]}, "shift"):
			return
	assert_eq(_p.inventory.count_of(PLANKS), 16, "4 原木 → 16 木板")
	for i in range(2):
		if not await _craft(s, {0: [PLANKS, 1], 2: [PLANKS, 1]}, "shift"):
			return
	# 票 R2-10：按增量断言（背包木棍增量 − 期间拾取的木棍 = 合成产出）。原写法断言背包总数 == 8，把「清树叶零掉落」
	# 当成了确定值：vanilla 清单登记全部敌对 def 后，敌对刷怪的亮度抽签次数变了，而 VanillaPack 的掉落与该抽签
	# 共用同一个随机数发生器 ⇒ 树叶随机掉落序列随之改变，会多拾 1 根木棍（实测 9）
	assert_eq(_p.inventory.count_of(STICK) - stick0 - (_picked_sticks - pick0), 8, "2×（2 木板 → 4 木棍）= 8（不含拾取）")
	_stick_after_03 = _p.inventory.count_of(STICK)
	if not await _craft(s, {0: [PLANKS, 1], 1: [PLANKS, 1], 2: [PLANKS, 1], 3: [PLANKS, 1]}, "grab"):
		return
	assert_eq(_p.inventory.count_of(TABLE), 1, "工作台 ×1（光标拿取 → 放快捷栏）")
	assert_eq(_p.inventory.count_of(PLANKS), 8, "木板剩 16 − 4 − 4 = 8")
	assert_eq(_crafted - crafted0, 7, "recipe_crafted 7 次")
	assert_true(s._craft.count_of(LOG) == 0 and s._craft.count_of(PLANKS) == 0, "合成格已清空")
	await _close_top()
	assert_true(Mc.hud._stack.is_empty(), "ESC 关屏")


# ===== ④ 放工作台（选中 + 注视地面顶面 + mc_use）→ 右键开 crafting 3×3 → 木镐 =====
func test_04_table_and_wooden_pickaxe() -> void:
	_seg("④ 放工作台 → 3×3 木镐")
	if not _pre("2×2 合成"):
		return
	var sp := Vector3i(int(_spawn_pos.x), int(_spawn_pos.y) - 1, int(_spawn_pos.z))
	_site = _flat_site(sp, 8)
	assert_true(_site.x >= 0, "出生点 ±8 有 3×3 平地（%s）" % _site)
	if _site.x < 0:
		return
	assert_true(await _stand(_site), "站位场地中心落地")
	var h := _site.y
	_table_pos = Vector3i(_site.x + 1, h, _site.z)
	_furnace_pos = Vector3i(_site.x - 1, h, _site.z)
	_torch_pos = Vector3i(_site.x, h, _site.z + 1)
	assert_eq(Mc.world.get_sky_light(Vector3i(_site.x, h, _site.z)), 15, "场地中心空气格天光 15（白天）")
	assert_eq(Mc.world.get_sky_light(Vector3i(_site.x, h + 1, _site.z)), 15, "场地头顶格天光 15")
	# 放工作台：选中 → 注视东侧地面格顶面 → 右键
	if not await _select(TABLE):
		return
	var placed0 := _placed
	_face_top(_table_pos + Vector3i(0, -1, 0))
	await _press(&"use", 2)
	await _ticks(2)
	assert_eq(Mc.world.get_block(_table_pos).def_id, TABLE, "工作台就位 %s" % _table_pos)
	assert_eq(_p.inventory.count_of(TABLE), 0, "工作台栈 −1")
	assert_eq(_placed - placed0, 1, "block_edited(player_place) 恰 1 次")
	# 右键开 3×3
	var s := await _use_screen(_table_pos, &"crafting")
	if s == null:
		return
	assert_eq((s.get_node("Craft") as InventoryView).inventory.width, 3, "Craft 桥 3×3")
	if not await _craft(s, {0: [PLANKS, 1], 1: [PLANKS, 1], 2: [PLANKS, 1], 4: [STICK, 1], 7: [STICK, 1]}, "grab"):
		return
	assert_eq(_p.inventory.count_of(W_PICK), 1, "木镐入包（光标拿取 → 快捷栏）")
	assert_eq(_p.inventory.count_of(STICK), _stick_after_03 - 2, "木棍 − 2（③ 段末基数 %d）" % _stick_after_03)
	await _close_top()
	assert_true(Mc.hud._stack.is_empty(), "ESC 关工作台屏")


# ===== ⑤ 挖石：向下挖穿草 / 泥土 → 选木镐 → 石 ×11（23 刻/块）→ cobblestone ≥ 11 =====
func test_05_mine_stone() -> void:
	_seg("⑤ 挖石（木镐）")
	if not _pre("工作台 / 木镐"):
		return
	var skip: Array = [Vector3i(_site.x, 0, _site.z), Vector3i(_table_pos.x, 0, _table_pos.z),
		Vector3i(_furnace_pos.x, 0, _furnace_pos.z), Vector3i(_torch_pos.x, 0, _torch_pos.z)]
	var pit := _outer_column(_site, skip)
	assert_true(pit.x >= 0, "场地外找到挖掘列（%s）" % pit)
	if pit.x < 0:
		return
	assert_true(await _stand(pit), "站到挖掘列顶 %s" % pit)
	_face_point(Vector3(pit.x + 0.5, pit.y - 0.5, pit.z + 0.5))
	var ticks0 := Mc.clock.tick_count
	var c0 := _p.inventory.count_of(COBBLE)
	# 手持原木（无工具 = 徒手速）：草（18 刻）→ 泥土 ×2（15 刻/块），不耗镐耐久
	await _select(LOG)
	for i in range(3):
		var below := Vector3i(pit.x, pit.y - 1 - i, pit.z)
		_face_point(Vector3(below) + Vector3(0.5, 0.5, 0.5))
		if not await _hold_until(&"attack", func() -> bool: return Mc.world.get_block(below).is_air(), 60):
			_bad("徒手挖 %s 超时" % below)
			return
		await _wait_floor(20)
	assert_eq(Mc.world.get_block(Vector3i(pit.x, pit.y - 4, pit.z)).def_id, STONE, "第 4 格为石头")
	# 选木镐 → 石 ×11
	if not await _select(W_PICK):
		return
	for i in range(11):
		var below := Vector3i(pit.x, pit.y - 4 - i, pit.z)
		var before := _p.inventory.count_of(COBBLE)
		_face_point(Vector3(below) + Vector3(0.5, 0.5, 0.5))
		if not await _hold_until(&"attack", func() -> bool:
				return Mc.world.get_block(below).is_air(), 90):
			_bad("挖石 %s 超时（cobble %d）" % [below, _p.inventory.count_of(COBBLE)])
			return
		# 松开 attack 后等掉落拾取（拾取延迟 10 刻；按住等拾取会多挖下一块）
		if not await _until(func() -> bool: return _p.inventory.count_of(COBBLE) > before, 40):
			_bad("挖石 %s 掉落 40 刻未拾取" % below)
			return
		await _wait_floor(20)
	var dticks := Mc.clock.tick_count - ticks0
	assert_true(_p.inventory.count_of(COBBLE) - c0 >= 11, "cobblestone ≥ 11（实测 %d）" % (_p.inventory.count_of(COBBLE) - c0))
	assert_true(dticks >= 18 + 30 + 11 * 23 and dticks <= 18 + 30 + 11 * 23 + 330,
		"挖石耗时 %d 刻（草 18 + 泥 30 + 石 11×23 下限）" % dticks)
	assert_eq(int(_p.inventory.get_slot(_p.selected_slot).data.get("damage", 0)), 11, "木镐 damage 11")
	# 回地面（白盒 teleport 锚点：票提示 2）
	_fb("⑤ 挖完石 teleport 回场地中心（%s 深竖井）" % (pit.y - 4 - 10))
	assert_true(await _stand(_site), "回场地中心落地")


# ===== ⑥ 石镐 + 熔炉（3×3）→ 放置 → 右键开 furnace → 槽 0 放 2 原木、槽 1 放 4 木板 → 关屏 → 420 刻 → 木炭 ≥ 2、lit 曾为真 =====
func test_06_furnace_smelt() -> void:
	_seg("⑥ 石镐 / 熔炉 3×3 → 放置 → 烧原木")
	if not _pre("挖石"):
		return
	var s := await _use_screen(_table_pos, &"crafting")
	if s == null:
		return
	if not await _craft(s, {0: [COBBLE, 1], 1: [COBBLE, 1], 2: [COBBLE, 1], 4: [STICK, 1], 7: [STICK, 1]}, "shift"):
		return
	assert_eq(_p.inventory.count_of(S_PICK), 1, "石镐 ×1（Shift 转移）")
	if not await _craft(s, {0: [COBBLE, 1], 1: [COBBLE, 1], 2: [COBBLE, 1], 3: [COBBLE, 1], 5: [COBBLE, 1],
			6: [COBBLE, 1], 7: [COBBLE, 1], 8: [COBBLE, 1]}, "shift"):
		return
	assert_eq(_p.inventory.count_of(FURNACE), 1, "熔炉 ×1（8 圆石）")
	await _close_top()
	# 放熔炉：选中 → 注视西侧地面顶面 → 右键
	if not await _select(FURNACE):
		return
	_face_top(_furnace_pos + Vector3i(0, -1, 0))
	await _press(&"use", 2)
	await _ticks(2)
	assert_eq(Mc.world.get_block(_furnace_pos).def_id, FURNACE, "熔炉就位 %s" % _furnace_pos)
	assert_not_null(_container(), "get_container(熔炉) 非空")
	# 开屏 → 放料（背包 → 容器槽，桥镜像）→ 关屏
	var lit0 := _lit_true
	var fs := await _use_screen(_furnace_pos, &"furnace")
	if fs == null:
		return
	assert_true((fs.get_node("Output") as InventoryView).interaction_mode == 1, "Output 只取")
	if not await _put_furnace(0, LOG, 2) or not await _put_furnace(1, PLANKS, 4):
		return
	# 同步断言（下一刻点火即消耗 1 木板，刻边界相位不定 → 不跨帧等待再查）
	assert_true(_container().get_slot(0).item_id == LOG and _container().get_slot(0).count == 2 \
		and _container().get_slot(1).item_id == PLANKS and _container().get_slot(1).count >= 3,  # 燃料槽 4 或已点火耗 1
		"槽 0 原木 2 / 槽 1 木板 ≥ 3（背包 → 容器，桥镜像；点火耗 1）")
	await get_tree().process_frame
	assert_true((fs.get_node("Input") as InventoryView).inventory.get_item_at_position(0, 0) != null \
		and (fs.get_node("Fuel") as InventoryView).inventory.get_item_at_position(0, 0) != null,
		"熔炉屏 Input / Fuel 视图经桥镜像显示")
	await _close_top()
	_tps(true)
	await _ticks(420)
	_tps(false)
	assert_true(_container().get_slot(2).item_id == CHARCOAL and _container().get_slot(2).count >= 2,
		"420 刻后输出木炭 ≥ 2（实测 %s ×%d）" % [_container().get_slot(2).item_id, _container().get_slot(2).count])
	assert_true(_lit_true - lit0 >= 1, "lit 曾为 true（block_edited 计 %d）" % (_lit_true - lit0))
	assert_true(_progress > 0, "furnace_progress 事件 ≥ 1（实测 %d）" % _progress)
	assert_eq(Mc.world.get_block_light(_furnace_pos), 13, "烧炼中熔炉格方块光 13")


# ===== ⑦ 火把：取出木炭（光标拿取 + 关屏回包）→ 木炭 + 木棍 → 4 火把 → 放置 → ≤ 2 帧 14 / 邻 13 =====
func test_07_torch() -> void:
	_seg("⑦ 取木炭 → 火把 → 放置")
	if not _pre("熔炉"):
		return
	var coal0 := _p.inventory.count_of(CHARCOAL)
	var n := await _take_furnace_output()
	assert_true(n >= 2, "熔炉屏 Output 光标拿取木炭 %d" % n)
	assert_eq(_p.inventory.count_of(CHARCOAL) - coal0, n, "关屏光标栈回包 → 背包木炭 + %d" % n)
	var s := await _open_inventory()
	if s == null:
		return
	if not await _craft(s, {0: [CHARCOAL, 1], 2: [STICK, 1]}, "shift"):
		return
	assert_eq(_p.inventory.count_of(TORCH), 4, "木炭 + 木棍 → 4 火把")
	await _close_top()
	if not await _select(TORCH):
		return
	_face_top(_torch_pos + Vector3i(0, -1, 0))
	await _press(&"use", 2)
	await _ticks(2)
	assert_eq(Mc.world.get_block(_torch_pos).def_id, TORCH, "火把就位 %s" % _torch_pos)
	assert_true(await _until(func() -> bool: return Mc.world.get_block_light(_torch_pos) == 14, 20),
		"≤ 20 刻火把格方块光 14（光引擎异步结算；tick %d）" % Mc.clock.tick_count)
	assert_eq(Mc.world.get_block_light(_torch_pos + Vector3i(0, 1, 0)), 13, "火把上方邻格 13")
	assert_eq(Mc.world.get_block_light(_torch_pos + Vector3i(1, 0, 0)), 13, "火把东侧邻格 13")


# ===== ⑧ 食物：生猪排（白盒注入，猪归 W9）→ 入炉 200 刻 → 熟猪排 → hunger 10 → 按住 mc_use 32 刻 → 18 / 12.8 =====
func test_08_food_eat() -> void:
	_seg("⑧ 烤猪排 → 吃")
	if not _pre("火把"):
		return
	_fb("⑧ 生猪排 ×1 经 inventory.add 注入（猪 / 牛归 W9）")
	_p.inventory.add(Mc.items.stack(PORK, 1))
	assert_eq(_p.inventory.count_of(PORK), 1, "生猪排 ×1 入包")
	var fs := await _use_screen(_furnace_pos, &"furnace")
	if fs == null:
		return
	if not await _put_furnace(0, PORK, 1):
		return
	await _close_top()
	_tps(true)
	var cooked := await _until(func() -> bool:
		return _container().get_slot(2).item_id == COOKED, 230)
	_tps(false)
	assert_true(cooked, "入炉 ≤ 230 刻出熟猪排")
	var m := await _take_furnace_output()
	assert_eq(m, 1, "取出熟猪排 ×1")
	_p.hunger = 10
	await _ticks(1)
	assert_eq(_p.hunger, 10, "饥饿置 10")
	if not await _select(COOKED):
		return
	var sat0 := _p.saturation
	Input.action_press(&"mc_use")
	await _ticks(33)
	Input.action_release(&"mc_use")
	assert_eq(_p.hunger, 18, "吃完饥饿 10 + 8 = 18")
	assert_almost_eq(_p.saturation, 12.8, 0.01, "饱和 ≈ 12.8（起点 %s）" % sat0)
	assert_eq(_p.inventory.count_of(COOKED), 0, "熟猪排栈 −1")


# ===== ⑨ 过夜：set_time_of_day(12000) → 推到 18000 → 4/15 / 天光 4 / shader 0.2667 / phase night / 火把仍 14 → 24010 回 1.0 =====
func test_09_night() -> void:
	_seg("⑨ 过夜（12000 → 18000 → 24010）")
	if not _pre("食物"):
		return
	var air := Vector3i(_site.x, _site.y + 1, _site.z)
	assert_eq(Mc.world.get_sky_light(air), 15, "过夜前场地空气格天光 15")
	_tps(true)
	Mc.clock.set_time_of_day(12000)
	var tod0 := Mc.clock.time_of_day
	var reached := await _until(func() -> bool: return Mc.clock.time_of_day >= 18000, 6100)
	_tps(false)
	assert_true(reached, "推进到 time_of_day ≥ 18000（起点 %d）" % tod0)
	assert_almost_eq(Mc.clock.sky_light_factor(), 4.0 / 15.0, 0.001, "sky_light_factor ≈ 4/15")
	assert_eq(Mc.world.get_sky_light(air), 4, "夜里地上格 get_sky_light == 4")
	var mat: ShaderMaterial = Mc.world.block_material
	assert_almost_eq(float(mat.get_shader_parameter(&"sky_factor")), 0.2667, 0.001,
		"block_material sky_factor ≈ 0.2667（实测 %s）" % mat.get_shader_parameter(&"sky_factor"))
	assert_true(_phases.has(&"sunset") and _phases.has(&"night"), "phase_changed 收到 sunset / night（%s）" % [_phases])
	# 票 W10-01 D9：Mc.events phase_changed 真断言——night 恰 1 次、载荷 [&"night", int ∈ 13000±1]
	var night_events := 0
	var night_time := -1
	var sunset_events := 0
	for e: Array in _ev_phases:
		if e[0] == &"night":
			night_events += 1
			night_time = int(e[1])
		elif e[0] == &"sunset":
			sunset_events += 1
	assert_eq(night_events, 1, "events phase_changed(night) 计数 1（实测 %d）" % night_events)
	assert_true(night_time >= 12999 and night_time <= 13001,
		"night 载荷 time ∈ 13000±1（实测 %d）" % night_time)
	assert_true(sunset_events >= 1, "events phase_changed(sunset) 已派发（实测 %d）" % sunset_events)
	assert_eq(Mc.world.get_block_light(_torch_pos), 14, "夜里火把格仍 14")
	assert_eq(Mc.world.get_sky_light(Vector3i(_torch_pos.x, _torch_pos.y + 1, _torch_pos.z)), 4, "火把上方格夜里有效天光 4")
	_tps(true)
	var t_night := Mc.clock.tick_count
	var wrapped := await _until(func() -> bool:
		return Mc.clock.tick_count - t_night >= 24010 - 18000, 6200)
	_tps(false)
	assert_true(wrapped, "推进到 24010")
	assert_almost_eq(Mc.clock.sky_light_factor(), 1.0, 0.0001, "24010 因子回 1.0（tod %d）" % Mc.clock.time_of_day)
	assert_eq(Mc.world.get_sky_light(air), 15, "天亮后地上格天光 15")
	assert_true(_phases.has(&"sunrise"), "phase_changed 收到 sunrise（%s）" % [_phases])


# ===== ⑩ 溺水（可选段）：edit 造 3 格水柱、眼入水 320 刻 → −2 HP；出水回满 =====
func test_10_drown() -> void:
	_seg("⑩ 溺水（3 格水柱）")
	if not _pre("过夜"):
		return
	var skip: Array = [Vector3i(_site.x, 0, _site.z), Vector3i(_table_pos.x, 0, _table_pos.z),
		Vector3i(_furnace_pos.x, 0, _furnace_pos.z), Vector3i(_torch_pos.x, 0, _torch_pos.z)]
	var pool := _outer_column(_site, skip)
	assert_true(pool.x >= 0, "场地外找到水池列（%s）" % pool)
	if pool.x < 0:
		return
	_fb("⑩ edit 造 1×1×3 水柱于 %s（夹具水池，票提示）" % pool)
	var water := Mc.blocks.state(&"minecraft:water")
	for i in range(-1, 2):
		assert_true(Mc.world.edit(Vector3i(pool.x, pool.y + i, pool.z), water, &"pack"), "水格 %d" % i)
	assert_true(await _stand(Vector3i(pool.x, pool.y - 1, pool.z)), "站进水池底")
	assert_true(await _until(func() -> bool: return bool(_p.get("_head_in_water")), 5), "眼格入水（脚格 is_fluid → _in_water）")
	assert_true(bool(_p.get("_in_water")), "脚格入水 _in_water")
	_p.set("_saturation", 0.0)  # 排除快回血干扰（疲劳/饱和结算是 W5-04 范围）
	var h0 := _p.health
	_tps(true)
	var hurt := await _until(func() -> bool: return _p.health < h0, 330)
	_tps(false)
	assert_true(hurt, "眼入水 ≤ 330 刻扣血")
	assert_almost_eq(_p.health, h0 - 2.0, 0.001, "溺水 −2 HP（%s → %s）" % [h0, _p.health])
	assert_eq(_p.air, 0, "air 归 0")
	assert_true(await _stand(_site), "出水回场地")
	assert_eq(_p.air, 300, "出水 air 回满 300")


# ===== ⑪ 死亡 / 重生：damage(50) → mc:item 掉落 ≥ 1、death 屏 → request_respawn → 出生点 20/20/5 =====
func test_11_death_respawn() -> void:
	_seg("⑪ 死亡 → 重生")
	if not _pre("溺水"):
		return
	var slots := 0
	for i in range(_p.inventory.size):
		if not _p.inventory.get_slot(i).is_empty():
			slots += 1
	assert_true(slots >= 5, "死亡前背包非空格 ≥ 5（%d）" % slots)
	_death_pos = _p.global_position
	_died_n = 0
	_p.died.connect(func(_pl) -> void: _died_n += 1)
	var items0 := _items_of_kind(&"item")
	assert_true(_p.damage(50.0, {"kind": &"fall"}), "致命伤实际受伤")
	assert_eq(_died_n, 1, "died 恰 1 次")
	assert_eq(_items_of_kind(&"item") - items0, slots, "掉落 mc:item == 非空格数 %d" % slots)
	assert_true(not Mc.hud._stack.is_empty() and Mc.hud._stack.back().screen_id == &"death", "death 屏栈顶")
	assert_false(_p.damage(5.0, {"kind": &"attack"}), "死亡后再 damage 无效")
	_p.request_respawn()
	assert_false(bool(_p.get("_dead")), "_dead 复位")
	assert_eq(_p.global_position, Mc.world.spawn_point, "重生位置 = 出生点")
	assert_eq(_p.health, 20.0, "重生 20 HP")
	assert_eq(_p.hunger, 20, "重生饥饿 20")
	assert_almost_eq(_p.saturation, 5.0, 0.001, "重生饱和 5")
	assert_true(Mc.hud._stack.is_empty(), "death 屏已关")
	var empty := true
	for i in range(_p.inventory.size):
		if not _p.inventory.get_slot(i).is_empty():
			empty = false
	assert_true(empty, "重生背包全空")


# ===== ⑫ 存档重进：捡回掉落 → 熔炉再放 1 原木 + 木板 → cook ≈ 100 存档 → end_world → start_world(save_slot 1) → 续烧 +1 / 火把 14 / tod 延续 =====
func test_12_save_reload() -> void:
	_seg("⑫ 存档重进（熔炉续烧）")
	if not _pre("死亡 / 重生"):
		return
	# 死亡掉落物在死亡点：传送过去捡回（真实拾取路径；掉落含原木 / 木板各 1 栈）
	assert_true(await _stand(Vector3i(int(_death_pos.x), int(_death_pos.y), int(_death_pos.z))), "回到死亡点")
	var got := await _until(func() -> bool:
		return _p.inventory.count_of(LOG) >= 1 and _p.inventory.count_of(PLANKS) >= 1, 120)
	if not got:
		_fb("⑫ 掉落物未在 120 刻内捡回原木 / 木板 → 白盒补料")
		_p.inventory.add(Mc.items.stack(LOG, 1))
		_p.inventory.add(Mc.items.stack(PLANKS, 1))
	assert_true(got, "死亡掉落物捡回原木 ≥ 1 / 木板 ≥ 1")
	var fs := await _use_screen(_furnace_pos, &"furnace")
	if fs == null:
		return
	# 再放 1 原木 + 1 木板（300 刻燃料足够从 cook 100 烧完）
	if not await _put_furnace(0, LOG, 1) or not await _put_furnace(1, PLANKS, 1):
		return
	await _close_top()
	_tps(true)
	var cooked := await _until(func() -> bool: return int(_fstate().get("cook", 0)) >= 100, 320)
	_tps(false)
	assert_true(cooked, "cook 推到 ≥ 100（实测 %d，burn_left %d）" % [
		int(_fstate().get("cook", -1)), int(_fstate().get("burn_left", -1))])
	var tod_saved := Mc.clock.time_of_day
	var tick_saved := Mc.clock.tick_count
	var inv_before := _p.inventory.count_of(STICK)
	assert_true(await Mc.save.save(1), "save(1) 完成")
	assert_true(await Mc.game.end_world(false), "end_world(false)")
	var t_reload := Time.get_ticks_msec()  # t2:allow wall_clock
	assert_true(await Mc.game.start_world({"save_slot": 1, "view_radius": RADIUS, "ready_radius": RADIUS}), "读档 start_world(save_slot 1)")
	print("DAY_ONE_LOOP|RELOAD start_world %d ms" % (Time.get_ticks_msec() - t_reload))  # t2:allow wall_clock
	_p = Mc.game.player
	assert_not_null(_p, "读档后玩家就位")
	_tps(true)
	await _ticks(120)
	_tps(false)
	var out: McStack = _container().get_slot(2)
	assert_true(out.item_id == CHARCOAL and out.count >= 1, "读档续烧 120 刻输出 +1（%s ×%d）" % [out.item_id, out.count])
	assert_eq(Mc.world.get_block(_torch_pos).def_id, TORCH, "火把方块随存档恢复")
	assert_eq(Mc.world.get_block_light(_torch_pos), 14, "读档后火把格方块光 14")
	var d_tod := Mc.clock.time_of_day - tod_saved
	if d_tod < 0:
		d_tod += 24000
	# 读档 start_world 本身走 ~400 刻（动作段 240 tps 下 5 s 墙钟）+ 120 刻等待；未恢复时 tod ≈ 400 < tod_saved → 红
	assert_true(d_tod > 0 and d_tod <= 800, "time_of_day 延续（存 %d → 读档 +120 刻 %d，Δ %d）" % [tod_saved, Mc.clock.time_of_day, d_tod])
	assert_true(Mc.clock.tick_count > tick_saved, "tick_count 延续（%d → %d）" % [tick_saved, Mc.clock.tick_count])
	assert_eq(_p.inventory.count_of(STICK), inv_before, "背包随存档 round-trip（木棍 %d）" % inv_before)
