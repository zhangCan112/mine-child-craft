## test_combat.gd — test
## 职责：票 W8-03 验收 2 战斗基础用例——①冷却曲线逐 t ②切快捷栏 t 归 0 ③无敌帧补差不重置（V#24）④击退
##   0.4/0.4 + 疾跑 0.9 ⑤暴击 ×1.5 ⑥木镐 59 次碎 ⑦掉落分布 + XP 玩家击杀门 ⑧entity_died / entity_hurt 载荷 ⑨零包
## interface: test_cooldown_curve / test_hotbar_reset / test_invuln_diff / test_knockback / test_crit / test_durability_59 / test_drops_xp / test_event_payloads / test_zero_pack
## 依赖: goal_fixture（FX）、vanilla pack（rules.json 战斗段 + loot/entities + items 掉落物登记）、Mc.entities / items / clock、GUT
## 可测性: headless GUT；确定性口径——冷却 t 与无敌帧计时白盒钉值（push_ticks 相位 ±1 tick 抖动）；
##   归位后等 1 物理帧同步 teleport 的物理体（不同步 entities.raycast 用旧 body 位置 → miss，W8-03 实测）；
##   冷却期望按契约公式（t=0 → 0.208，票面 0.2 与公式不自洽，记偏差）
## 禁止事项: 不跑 DESK；不改规则表；白盒只写 _last_attack_tick / _invuln / _last_damage / _sprint / _v；
##   不用 shell 重定向写本文件（UTF-8 无 BOM，票 W8-03 实测 PowerShell 转码毁档教训）
extends GutTest

const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

var p: McPlayer = null
var _broke_n: int = 0
var _hurt_pay: Array = []
var _died_pay: Array = []
var _hurt3_n: int = 0


func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	FX.register_defs()
	FX.put_column()
	FX.fill_floor(self)
	p = FX.make_player(self, Vector3(8.0, 0.1, 8.0))
	p.rotation = Vector3.ZERO  # 面朝 -Z（僵尸放 z = 6.5）
	_broke_n = 0
	_hurt_pay = []
	_died_pay = []
	_hurt3_n = 0


func after_each() -> void:
	Mc.game.player = null
	p = null
	Mc.events.off_all(self)
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.blocks._rollback(&"test")
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")


func _on_item_broke(_pl, _id: StringName) -> void:
	_broke_n += 1


func _on_hurt(e, a, s) -> void:
	_hurt_pay.append([e, a, s])


func _on_died(e, c) -> void:
	_died_pay.append([e, c])


func _on_hurt3(_e, _a, _s) -> void:
	_hurt3_n += 1


func _zombie() -> McEntity:
	var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(8.0, 0.1, 6.5))
	assert_ne(e, null)
	if e != null:
		_defuse(e)  # 摘 goal：AI 走位使射线横向漂移 miss（W8-03 实测），战斗用例要静止靶
	return e


# 白盒摘 goal（tests 白盒口径）：选择器清空 → 实体静止（无 AI 走位 / 攻击干扰）
func _defuse(e: McEntity) -> void:
	for s_v in (e._selector._slots as Array).duplicate():
		e.remove_goal(s_v["goal"] as McGoal)


# 白盒归位：几何（击退/AI 漂移）+ 无敌帧清零 + 双方回满血；等 1 物理帧同步物理体（teleport 后
# entities.raycast 读旧 body 位置会 miss——DBGR 实测 zbody 滞后于节点位置，票 W8-03 实测记录）
func _reset_fight(e: McEntity) -> void:
	e.teleport(Vector3(8.0, 0.1, 6.5))
	e._v = Vector3.ZERO
	e.set("_invuln", 0)
	e.set("_last_damage", 0.0)
	e.heal(20.0)
	p.teleport(Vector3(8.0, 0.0, 8.0))  # 贴地（0.1 会悬空下落 → 满 mult 命中误判暴击，W8-03 实测）
	p.set("_v", Vector3.ZERO)
	p.heal(20.0)
	await get_tree().physics_frame


# 只归位几何（保留无敌帧 / last_damage——免疫链用例用）
func _rehome_sync(e: McEntity) -> void:
	e.teleport(Vector3(8.0, 0.1, 6.5))
	e._v = Vector3.ZERO
	p.teleport(Vector3(8.0, 0.1, 8.0))
	p.set("_v", Vector3.ZERO)
	await get_tree().physics_frame


# 白盒钉冷却：t = tick_count − _last_attack_tick（push_ticks 相位有 ±1 tick 抖动，钉值保确定性）
func _charge(t: int) -> void:
	p.set("_last_attack_tick", int(Mc.clock.tick_count) - t)


# ① 冷却曲线（空手 T = 5）：t=0 → 0.208（票面 0.2 与公式不自洽，偏差记票尾）、t=2 → 0.4、t=5 → 1.0；
# 剑（T = 12.5）：t=6 → 0.41632、t=12 → 1.0
func test_cooldown_curve() -> void:
	var zs := _zombie()
	if zs == null:
		return
	_charge(10000)
	assert_almost_eq(p.attack(), 1.0, 0.001, "空手首击 dmg = 1 × 1.0")
	assert_almost_eq(float(p.get("_last_mult")), 1.0, 0.0001, "首击 mult = 1.0")
	await _reset_fight(zs)
	_charge(0)
	assert_almost_eq(p.attack(), 0.208, 0.0001, "t=0 → 0.2+(0.5/5)²×0.8 = 0.208（票面 0.2 记偏差）")
	await _reset_fight(zs)
	_charge(2)
	assert_almost_eq(p.attack(), 0.4, 0.0001, "t=2 → 0.2+(2.5/5)²×0.8 = 0.4")
	await _reset_fight(zs)
	_charge(5)
	assert_almost_eq(p.attack(), 1.0, 0.0001, "t=5 → clamp((5.5)/5)² → 1.0")
	# 剑：wooden_sword attack_speed 1.6 → T = 12.5
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:wooden_sword", 1))
	p.selected_slot = 0  # 公开路径（setter 重置 _last_attack_tick）
	await _reset_fight(zs)
	_charge(10000)
	assert_almost_eq(p.attack(), 4.0, 0.001, "剑满充 dmg = 4 × 1.0")
	await _reset_fight(zs)
	_charge(6)
	assert_almost_eq(p.attack(), 1.66528, 0.002, "剑 t=6 → 4 × 0.41632（票面 0.416）")
	assert_almost_eq(float(p.get("_last_mult")), 0.41632, 0.001, "剑 t=6 mult ≈ 0.41632")
	await _reset_fight(zs)
	_charge(12)
	p.attack()
	assert_almost_eq(float(p.get("_last_mult")), 1.0, 0.001, "剑 t=12 → 1.0")


# ② 切换快捷栏 → t 归 0（setter 公开路径）
func test_hotbar_reset() -> void:
	var zs := _zombie()
	if zs == null:
		return
	_charge(10000)
	p.attack()  # 满充打一次
	# 票 R1-04 ⑬：setter 记 _last_attack_tick = tick_count，_reset_fight 等 1 物理帧——该帧恰跨刻边界则 t=1（0.272）
	# 是否跨边界取决于用例体恢复点在 3 帧周期里的相位（随前序套件末次 await 变；passive_e2e → combat 实测红）。
	# 先对齐刻边界（退出时处在新刻第 2 帧起）再走 setter：之后 1 帧必不跨刻，t = 0
	var tb := Mc.clock.tick_count
	while Mc.clock.tick_count == tb:
		await get_tree().physics_frame
	p.selected_slot = 1  # 触发 setter → _last_attack_tick = tick_count
	await _reset_fight(zs)
	assert_almost_eq(p.attack(), 0.208, 0.001, "换格后 t 归 0 → mult 0.208（空手）")


# ③ 无敌帧补差（V#24，实体级直打；计时推进白盒钉值消除 tick 相位抖动）：
# 4 伤 → 16；4 tick 后 5 伤 → 补 1 → 15（票面 11 与「补 1」自相矛盾，按 canonical 补差记偏差）且计时不动；
# 再 2 tick 5 伤 → 免疫且不动；到期 5 伤 → 全额 → 10；期内更强新伤 → 补差且不动
func test_invuln_diff() -> void:
	var zs := _zombie()
	if zs == null:
		return
	var src := {"kind": &"attack", "attacker": p}
	zs.damage(4.0, src)
	assert_almost_eq(float(zs.health), 16.0, 0.001, "第 0 tick 4 伤 → HP 16")
	assert_eq(int(zs.get("_invuln")), 10, "新伤 → _invuln = 10")
	zs.set("_invuln", 6)  # 白盒：4 tick 后（push 相位抖动，钉值）
	zs.damage(5.0, src)
	assert_almost_eq(float(zs.health), 15.0, 0.001, "第 4 tick 5 伤 → 补差 1 → HP 15（票面 11 记偏差）")
	assert_eq(int(zs.get("_invuln")), 6, "补差不重置计时（仍 6）")
	zs.set("_invuln", 4)  # 再 2 tick
	zs.damage(5.0, src)
	assert_almost_eq(float(zs.health), 15.0, 0.001, "第 6 tick 5 伤 → 免疫（5 ≤ last 5）")
	assert_eq(int(zs.get("_invuln")), 4, "免疫也不重置计时（仍 4）")
	zs.set("_invuln", 0)  # 到期
	zs.damage(5.0, src)
	assert_almost_eq(float(zs.health), 10.0, 0.001, "第 10 tick 计时到期 → 全额 → HP 10")
	assert_eq(int(zs.get("_invuln")), 10, "新伤 → 重置 10")
	zs.set("_invuln", 9)  # 期内更强的新伤 → 补差且不动
	zs.damage(7.0, src)
	assert_almost_eq(float(zs.health), 8.0, 0.001, "期内 7 伤 → 补差 2 → HP 8")
	assert_eq(int(zs.get("_invuln")), 9, "更强新伤也不重置计时（仍 9）")
	# 每刻递减：推 3 tick（相位 → 2–4 刻）→ 计时必须下降
	await FX.push_ticks(self, 3)
	assert_lt(int(zs.get("_invuln")), 9, "tick 推进后计时递减（%d < 9）" % int(zs.get("_invuln")))
	# 反向：满充剑打两连（第 2 次 mult 0.208 → 0.832 < 4 → 免疫、不扣耐久）
	zs.set("_invuln", 0)
	zs.set("_last_damage", 0.0)
	zs.heal(20.0)
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:wooden_sword", 1))
	p.selected_slot = 0
	await _reset_fight(zs)
	_charge(10000)
	p.attack()  # mult 1.0 → dmg 4 → 耐久 1
	assert_eq(int(p.inventory.get_slot(0).data.get("damage", 0)), 1, "命中扣耐久 → damage 1")
	await _rehome_sync(zs)
	_charge(0)
	p.attack()  # t=0 → mult 0.208 → dmg 0.832 ≤ last 4 → 免疫
	assert_eq(int(p.inventory.get_slot(0).data.get("damage", 0)), 1, "免疫命中不扣耐久")
	assert_almost_eq(float(zs.health), 16.0, 0.001, "第 2 次免疫（HP 只扣首击 4）")


# ④ 击退（V#23）：命中后僵尸 _v 水平 = 0.4 × dir、_v.y = 0.4；疾跑命中 → 水平 0.9 + 玩家 _sprint 清
func test_knockback() -> void:
	var zs := _zombie()
	if zs == null:
		return
	_charge(10000)
	p.attack()  # 满充空手 → 水平 0.4（dir = 眼→命中点 ≈ -Z）、垂直 0.4
	var vxz := Vector2(zs._v.x, zs._v.z)
	assert_almost_eq(vxz.length(), 0.4, 0.01, "击退水平分量 0.4（实测 %f）" % vxz.length())
	assert_almost_eq(zs._v.y, 0.4, 0.01, "击退垂直分量 0.4")
	assert_true(vxz.y < 0.0, "方向沿攻击者视线（-Z）")
	await _reset_fight(zs)
	_charge(10000)
	p.set("_sprint", true)
	p.attack()  # 疾跑满充 → 0.4 + 0.5 = 0.9、取消疾跑
	vxz = Vector2(zs._v.x, zs._v.z)
	assert_almost_eq(vxz.length(), 0.9, 0.01, "疾跑命中水平 0.9（实测 %f）" % vxz.length())
	assert_false(bool(p.get("_sprint")), "疾跑命中 → _sprint 清")


# ⑤ 暴击（V#22）：下落中 + mult 1.0 → 剑 4 → 6；mult 0.232（剑 t=2）不暴击
func test_crit() -> void:
	var zs := _zombie()
	if zs == null:
		return
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:wooden_sword", 1))
	p.selected_slot = 0  # setter 归 t → 需恢复满充
	await _reset_fight(zs)
	# 悬空下落：抬升 0.3 格 → 恰走过一个刻末帧（post_tick 把重力写回 _v）→ is_on_floor 假 + _v.y < 0
	#（眼 ≈2.0 < 僵尸头顶 2.05 保射线命中）
	# 票 R2-10：先对齐到玩家自身 tick 相位（_f == 1 = 刻首帧已过），再抬升、等 1 物理帧——下一帧必是刻末帧 _f == 2，
	# 位移用旧速度（0）而 post_tick 已把重力写回 _v。原写法「抬升后固定等 2 帧」依赖载包后起手帧的相位
	#（vanilla 清单登记 47 个 def 后载包帧变重 ⇒ 相位错位：_v.y 仍 0）；等满一整 tick 则玩家贴地
	var guard := 0
	while int(p.get("_f")) != 1 and guard < 8:
		guard += 1
		await get_tree().physics_frame
	p.teleport(Vector3(8.0, 0.4, 8.0))
	await get_tree().physics_frame
	assert_false(p.is_on_floor(), "玩家悬空")
	var vy: float = (p.get("_v") as Vector3).y
	assert_true(vy < 0.0, "下落中（_v.y = %f）" % vy)
	_charge(10000)
	var hp0 := float(zs.health)
	var d := p.attack()
	assert_almost_eq(d, 6.0, 0.01, "暴击 = 4 × 1.5 = 6（实测 %f）" % d)
	assert_almost_eq(float(zs.health), hp0 - 6.0, 0.01, "HP 差 = 6")
	# 剑 t=2 → mult 0.232 不暴击：低充能 ≤ crit_charge_mult 0.9
	await _reset_fight(zs)
	_charge(2)
	var hp1 := float(zs.health)
	d = p.attack()
	assert_almost_eq(d, 0.928, 0.01, "剑 t=2 → mult 0.232 → dmg 0.928 无暴击（实测 %f）" % d)
	assert_almost_eq(float(zs.health), hp1 - 0.928, 0.01, "HP 差 = 0.928（未 ×1.5）")


# ⑥ 木镐（attack_damage 2 · durability 59）命中 59 次（每轮钉满充 + 归位同步避开无敌帧与 AI 漂移）
# → 第 58 次后栈仍在 damage == 58；第 59 次 item_broke 1 次 + 栈空
func test_durability_59() -> void:
	var zs := _zombie()
	if zs == null:
		return
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:wooden_pickaxe", 1))
	p.selected_slot = 0
	Mc.events.on(&"item_broke", _on_item_broke)
	for i in 58:
		await _reset_fight(zs)
		_charge(10000)
		var dealt := p.attack()
		assert_gt(dealt, 0.0, "第 %d 次命中（dealt %f）" % [i + 1, dealt])
		if dealt <= 0.0:
			break
		await FX.push_ticks(self, 13)
	assert_eq(_broke_n, 0, "第 58 次后未碎")
	var stack := p.inventory.get_slot(0)
	assert_false(stack.is_empty(), "栈仍在")
	assert_eq(int(stack.data.get("damage", 0)), 58, "data.damage == 58")
	await _reset_fight(zs)
	_charge(10000)
	p.attack()  # 第 59 次
	assert_eq(_broke_n, 1, "第 59 次 item_broke 1 次")
	assert_true(p.inventory.get_slot(0).is_empty(), "栈空")


# ⑥b 票 W8-04 契约 4 跨路径复核：挖掘路径（W2-04 _break_block）与命中实体路径（W8-03 attack）
# 共用同一耐久计数——挖 30 块石头 + 打僵尸 28 次 = 58 用 → 第 59 用（第 29 击）碎；第 58 用不碎
func test_durability_59_cross_path() -> void:
	var zs := _zombie()
	if zs == null:
		return
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:wooden_pickaxe", 1))
	p.selected_slot = 0
	Mc.events.on(&"item_broke", _on_item_broke)
	var stone := Mc.blocks.state(&"minecraft:stone")
	for i in 30:
		var pos := Vector3i(i % 8, 0, 8 + int(i / 8.0))  # 玩家 (8,0.1,8) 前方地带（z ≥ 8）
		Mc.world.edit(pos, stone, &"generation")
		Mc.world._flush_edits()
		var h := McRayHit.new()
		h.hit_kind = &"block"
		h.block_pos = pos
		h.block = Mc.world.get_block(pos)
		h.normal = Vector3(0, 1, 0)
		h.position = Vector3(pos) + Vector3(0.5, 1.0, 0.5)
		p._break_block(h)
		Mc.world._flush_edits()
		await FX.push_ticks(self, 1)  # 耐久随 edit 进下一 tick 结算（W4-05 口径）
	assert_eq(_broke_n, 0, "挖 30 未碎")
	assert_eq(int(p.inventory.get_slot(0).data.get("damage", 0)), 30, "挖掘路径 damage == 30")
	for i in 28:
		await _reset_fight(zs)
		_charge(10000)
		var dealt := p.attack()
		assert_gt(dealt, 0.0, "第 %d 击（dealt %f）" % [i + 1, dealt])
		if dealt <= 0.0:
			break
		await FX.push_ticks(self, 13)
	assert_eq(_broke_n, 0, "58 用（30 挖 + 28 打）未碎")
	assert_eq(int(p.inventory.get_slot(0).data.get("damage", 0)), 58, "跨路径累计 damage == 58")
	await _reset_fight(zs)
	_charge(10000)
	p.attack()  # 第 29 击 = 第 59 用
	assert_eq(_broke_n, 1, "第 59 用 item_broke 1 次")
	assert_true(p.inventory.get_slot(0).is_empty(), "栈空")


# ⑦ 掉落 + XP：僵尸 ×300（玩家杀）→ 腐肉 count 0 概率 1/3（count 0 不出实体）→ 掉落实体 ≈ 200（±20）、
# 稀有合计 ≈ 2.5%；非玩家杀 → 无 XP；玩家杀 → mc:xp_orb {value 5}
func test_drops_xp() -> void:
	var loot_n := 0
	var rare_n := 0
	var orbs: Array = []
	for i in 300:
		var e := Mc.entities.spawn(&"minecraft:zombie", Vector3(8.0, 0.1, 6.5))
		if e == null:
			continue
		e.data["hurt_by"] = p
		e.damage(20.0, {"kind": &"attack", "attacker": p})
		Mc.entities._forget(e)
		e.free()
		for it in Mc.entities.all():
			if it.def.id == &"mc:item":
				loot_n += 1
				var s: Dictionary = it.data.get("stack", {})
				if String(s.get("item_id", "")) in ["minecraft:iron_ingot", "minecraft:carrot",
						"minecraft:potato"]:
					rare_n += 1
				Mc.entities._forget(it)
				it.free()
			elif it.def.id == &"mc:xp_orb":
				orbs.append(int(it.data.get("value", 0)))
				Mc.entities._forget(it)
				it.free()
	assert_between(loot_n, 180, 220, "腐肉掉落实体 ≈ 200（count 0 的 1/3 不出实体）实测 %d" % loot_n)
	assert_between(rare_n, 3, 12, "稀有合计约 2.5 pct（300 × 0.025 = 7.5）实测 %d" % rare_n)
	assert_gt(orbs.size(), 0, "玩家杀 → XP 球")
	if orbs.size() > 0:
		assert_eq(orbs[0], 5, "僵尸 XP = 5")
	# 非玩家杀：hurt_by 缺 → xp_reward 门不通过 → 无 XP 球
	var e2 := Mc.entities.spawn(&"minecraft:zombie", Vector3(8.0, 0.1, 6.5))
	if e2 != null:
		e2.damage(20.0, {"kind": &"attack"})  # 无 attacker → hurt_by 不写
		var orbs2 := Mc.entities.all().filter(func(x: McEntity) -> bool:
			return x.def.id == &"mc:xp_orb")
		assert_eq(orbs2.size(), 0, "非玩家杀 → 无 XP 球")
		Mc.entities._forget(e2)
		e2.free()
		for it3 in Mc.entities.all():
			if it3.def.id == &"mc:item":
				Mc.entities._forget(it3)
				it3.free()


# ⑧ 事件载荷：entity_hurt [McEntity, float, Dictionary]；entity_died [McEntity, StringName]；hurt_by 立即更新
func test_event_payloads() -> void:
	var zs := _zombie()
	if zs == null:
		return
	Mc.events.on(&"entity_hurt", _on_hurt)
	Mc.events.on(&"entity_died", _on_died)
	zs.damage(3.0, {"kind": &"attack", "attacker": p})
	assert_eq(_hurt_pay.size(), 1, "entity_hurt 1 次")
	if _hurt_pay.size() == 1:
		assert_eq(_hurt_pay[0][0], zs, "载荷[0] = 受伤实体")
		assert_almost_eq(float(_hurt_pay[0][1]), 3.0, 0.001, "载荷[1] = 伤害量")
		assert_true(_hurt_pay[0][2] is Dictionary, "载荷[2] = source Dictionary")
	assert_eq(zs.data.get("hurt_by"), p, "hurt_by 在 entity_hurt 后立即更新")
	zs.damage(20.0, {"kind": &"attack", "attacker": p})
	assert_eq(_died_pay.size(), 1, "entity_died 1 次")
	if _died_pay.size() == 1:
		assert_eq(_died_pay[0][0], zs, "died 载荷[0] = 实体")
		assert_true(_died_pay[0][1] is StringName, "died 载荷[1] = cause StringName")


# ⑨ 零包：unload 后 McEntity.damage(5, {}) 原样扣血 + entity_hurt 仍发（事件是机制）+ 无击退；
# attack 无目标 → 0
func test_zero_pack() -> void:
	Mc.packs.unload(&"vanilla")  # 零包：rule 无钩子 → 全缺省（invuln 0 / 击退 0 / 空 0 伤）
	var def := McEntityDef.new()
	def.id = &"test:dummy"
	def.max_health = 20.0
	def.kind = &"mob"
	var e := McEntity.new()
	e.def = def
	e.position = Vector3(8.0, 0.1, 6.5)
	add_child(e)
	_hurt3_n = 0
	Mc.events.on(&"entity_hurt", _on_hurt3)
	e.damage(5.0, {})
	assert_almost_eq(float(e.health), 15.0, 0.001, "零包无钩子 → 原样扣血 20 → 15")
	assert_eq(_hurt3_n, 1, "entity_hurt 事件仍发（事件是机制）")
	assert_eq(e._v, Vector3.ZERO, "无 attacker → 无击退")
	e.free()
	assert_eq(p.attack(), 0.0, "零包空手 attack（无目标）→ 0")
