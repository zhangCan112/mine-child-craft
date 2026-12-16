extends GutTest

const _Layout := preload("res://mc_engine/internal/hud_layout.gd")
const _EquipCombat := preload("res://mc_engine/internal/equipment_combat.gd")
const _HudText := preload("res://mc_engine/internal/hud_text.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const NEW_IDS: Array[StringName] = [
	&"armor", &"offhand", &"attack", &"effects", &"durability", &"bossbar", &"feedback",
]
const ARMOR_FIRST := 16 * 2 + 4
const OFFHAND := 20 * 2

var _player: McPlayer = null

func before_all() -> void:
	_Settings.set_key("skin", "")
	for a: StringName in [&"inventory", &"pause"]:
		if not Mc.input._actions.has(a):
			var empty: Array[InputEvent] = []
			Mc.input.register_action(a, empty)
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	Mc.clock.set_time_of_day(_WorldReset.NOON)
	assert_true(await Mc.game.start_world({"seed": 1, "view_radius": 2}), "start_world")
	await get_tree().process_frame
	_player = Mc.game.player
	assert_not_null(_player, "玩家就绪")

func after_all() -> void:
	await Mc.game.end_world(false)
	Mc.packs.unload(&"vanilla")
	Mc.hud.set_skin(&"mc_bare")
	_Settings.set_key("skin", "")
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_WorldReset.reset_all(self)

func after_each() -> void:
	Mc.hud.set_skin(&"java_desktop")
	Mc.hud._root._layout()

func _res(id: StringName) -> Control:
	var node: Control = Mc.hud._residents.get(id)
	assert_not_null(node, "%s 常驻已建" % id)
	return node

func _stats() -> void:
	_player.stats_changed.emit(_player)

func _ticks(n: int) -> void:
	var target := Mc.clock.tick_count + n
	while Mc.clock.tick_count < target:
		await get_tree().physics_frame
	await get_tree().process_frame

func _set_canvas(sz: Vector2i) -> void:
	Mc.hud._viewport.size = sz
	Mc.hud._root._container.size = Vector2(sz)

func test_new_residents_in_both_skins() -> void:
	for skin: StringName in [&"java_desktop", &"bedrock_touch"]:
		Mc.hud.set_skin(skin)
		for id in NEW_IDS:
			var node := _res(id)
			if node == null:
				continue
			assert_true(node.scene_file_path.begins_with("res://packs/vanilla/hud/%s/" % skin),
				"%s 根 = %s/（实际 %s）" % [id, skin, node.scene_file_path])
		assert_true(_res(&"armor").get("touch_layout") == (skin == &"bedrock_touch"),
			"%s：armor touch_layout 随皮肤" % skin)
		var feedback := _res(&"feedback")
		assert_false(feedback.mouse_filter == Control.MOUSE_FILTER_STOP, "%s：反馈层不拦输入" % skin)

func test_armor_bar_full_half_empty() -> void:
	Mc.hud.set_skin(&"java_desktop")
	var armor := _res(&"armor")
	if armor == null:
		return
	for i in range(4):
		_player.inventory.set_slot(ARMOR_FIRST + i, McStack.new())
	_stats()
	var cells: Array = armor.get("_cells")
	assert_eq(cells.size(), 10, "10 枚盔甲格")
	var full: Texture2D = armor.get("tex_full")
	var half: Texture2D = armor.get("tex_half")
	var empty: Texture2D = armor.get("tex_container")
	assert_not_null(full, "vanilla 满甲贴图")
	assert_not_null(half, "vanilla 半甲贴图")
	assert_not_null(empty, "vanilla 底图")
	assert_eq(_count(cells, full), 0, "无甲 = 0 满")
	_player.inventory.set_slot(ARMOR_FIRST, Mc.items.stack(&"minecraft:iron_helmet", 1))
	_player.inventory.set_slot(ARMOR_FIRST + 1, Mc.items.stack(&"minecraft:leather_chestplate", 1))
	_stats()
	var defense := float(_EquipCombat.armor_stats(_player.inventory)["defense"])
	assert_almost_eq(defense, 5.0, 0.001, "铁头盔 2 + 皮胸甲 3 = 5")
	assert_eq(_count(cells, full), 2, "5 甲 = 2 满")
	assert_eq(_count(cells, half), 1, "5 甲 = 1 半")
	assert_eq(_count(cells, empty), 7, "5 甲 = 7 底图")
	var c: Vector2 = armor.get_viewport().get_visible_rect().size
	assert_eq((cells[0] as Control).position, _Layout.armor_rect(c, 0).position, "盔甲行贴 hud_layout")
	for i in range(4):
		_player.inventory.set_slot(ARMOR_FIRST + i, McStack.new())
	_stats()
	assert_eq(_count(cells, empty), 10, "卸甲 = 10 底图")
	assert_true(armor.visible, "常驻盔甲条始终可见")

func _count(cells: Array, tex: Texture2D) -> int:
	var n := 0
	for cell in cells:
		if (cell as TextureRect).texture == tex:
			n += 1
	return n

func test_offhand_slot_icon_and_count() -> void:
	var offhand := _res(&"offhand")
	if offhand == null:
		return
	_player.inventory.set_slot(OFFHAND, Mc.items.stack(&"minecraft:torch", 3))
	_stats()
	var icon: TextureRect = offhand.get("_icon")
	var count: Label = offhand.get("_count")
	assert_true(icon.texture == Mc.items.get_def(&"minecraft:torch").icon, "副手图标 = 火把 icon")
	assert_eq(count.text, "3", "副手计数 3")
	assert_true(count.visible, "计数 > 1 显示")
	var c: Vector2 = offhand.get_viewport().get_visible_rect().size
	assert_eq(icon.position, _Layout.offhand_icon_rect(c).position, "副手图标贴 hud_layout")
	_player.inventory.set_slot(OFFHAND, Mc.items.stack(&"minecraft:shield", 1))
	_stats()
	assert_true(icon.texture == Mc.items.get_def(&"minecraft:shield").icon, "换盾后图标更新")
	assert_false(count.visible, "单个不显示计数")
	_player.inventory.set_slot(OFFHAND, McStack.new())
	_stats()
	assert_null(icon.texture, "清空副手 → 无图标")
	assert_true(offhand.visible, "副手槽框常驻")

func test_attack_cooldown_bar_recharges() -> void:
	var attack := _res(&"attack")
	if attack == null:
		return
	assert_almost_eq(float(attack.get("_ratio")), 1.0, 0.001, "初始冷却完成")
	assert_false(attack.visible, "冷却完成不显示")
	_player.set("_last_attack_tick", Mc.clock.tick_count)
	_stats()
	var ratio := float(attack.get("_ratio"))
	assert_true(ratio < 1.0 and ratio > 0.0, "攻击后进入冷却（%.2f）" % ratio)
	assert_true(attack.visible, "冷却中显示")
	var fg: Control = attack.get("_fg")
	var bg: Control = attack.get("_bg")
	assert_almost_eq(fg.size.x, bg.size.x * ratio, 0.01, "进度宽 = 底宽 × 比例")
	var c: Vector2 = attack.get_viewport().get_visible_rect().size
	assert_eq(bg.position, _Layout.attack_rect(c).position, "攻击条贴 hud_layout")
	await _ticks(8)
	assert_almost_eq(float(attack.get("_ratio")), 1.0, 0.001, "8 刻后冷却完成")
	assert_false(attack.visible, "冷却完成即隐藏")

func test_effects_icons_names_and_fade() -> void:
	var effects := _res(&"effects")
	if effects == null:
		return
	_player.remove_effect(&"minecraft:speed")
	_stats()
	assert_eq(int(effects.call("_shown")), 0, "无效果 → 0 徽章")
	_player.add_effect(&"minecraft:speed", 200, 1)
	_player.add_effect(&"minecraft:regeneration", 600, 0)
	_stats()
	assert_eq(int(effects.call("_shown")), 2, "2 个效果徽章")
	var badges: Array = effects.get("_badges")
	assert_true((badges[0] as Control).visible and (badges[1] as Control).visible, "前两枚可见")
	var glyphs: Array = effects.get("_glyphs")
	var texts: Array = effects.get("_texts")
	assert_eq((glyphs[1] as Label).text, "II", "速度 II 等级")
	assert_eq((glyphs[0] as Label).text, "", "I 级不显示等级")
	var t0 := (texts[0] as Label).text
	assert_true(t0.begins_with("生命恢复") and t0.ends_with("0:30"), "名称 + 剩余时间（%s）" % t0)
	var c: Vector2 = effects.get_viewport().get_visible_rect().size
	assert_eq((badges[0] as Control).position, _Layout.effects_rect(c, 0).position, "徽章贴 hud_layout")
	var tints: Array = effects.get("_tints")
	assert_false((tints[0] as ColorRect).color == (tints[1] as ColorRect).color, "两效果颜色不同")
	var shades: Array = effects.get("_shades")
	await _ticks(20)
	assert_true((shades[0] as ColorRect).size.y > 0.0, "20 刻后出现剩余时间遮罩")
	_player.remove_effect(&"minecraft:speed")
	_player.remove_effect(&"minecraft:regeneration")
	_stats()
	assert_eq(int(effects.call("_shown")), 0, "移除后徽章隐藏")

func test_effects_draw_icon_per_registered_effect_in_both_skins() -> void:
	var table: Variant = Mc.hooks.get_hook(&"rule").call(&"status_effects", {})
	if not (table is Dictionary):
		assert_true(false, "vanilla 的 status_effects 表缺失")
		return
	var registered: Array = []
	for id_v: Variant in (table as Dictionary).keys():
		registered.append(StringName(String(id_v)))
	var probe := StringName("test:no_icon_effect")
	for skin: StringName in [&"java_desktop", &"bedrock_touch"]:
		Mc.hud.set_skin(skin)
		var effects := _res(&"effects")
		if effects == null:
			continue
		var icons: Dictionary = effects.get("icons")
		for id: StringName in registered:
			assert_true(icons.get(id, icons.get(String(id), null)) is Texture2D, "%s：%s 有图标" % [skin, id])
		assert_false(icons.has(probe), "%s：探针效果没有图标" % skin)
		var cap: int = mini(int(effects.call("_capacity")), (effects.get("_badges") as Array).size())
		assert_gte(cap, 1, "%s：效果徽章容量 ≥ 1" % skin)
		var start := 0
		while start < registered.size():
			for id: StringName in registered:
				_player.remove_effect(id)
			var chunk: Array = registered.slice(start, mini(start + cap, registered.size()))
			for id: StringName in chunk:
				_player.add_effect(id, 600, 0)
			_stats()
			var shown: int = effects.call("_shown")
			var drawn: Array = effects.get("_effects")
			var pics: Array = effects.get("_icons")
			var tints: Array = effects.get("_tints")
			for i in range(mini(shown, drawn.size())):
				var id := StringName(String((drawn[i] as Dictionary).get("id", "")))
				assert_true((pics[i] as TextureRect).visible, "%s：%s 徽章画图标" % [skin, id])
				assert_eq((pics[i] as TextureRect).texture, icons.get(String(id)), "%s：%s 画的是自己的图标" % [skin, id])
				assert_false((tints[i] as ColorRect).visible, "%s：%s 有图标时不叠色块" % [skin, id])
			start += cap
		for id: StringName in registered:
			_player.remove_effect(id)
		_player.add_effect(&"minecraft:speed", 600, 0)
		_player.add_effect(probe, 600, 0)
		_stats()
		var drawn2: Array = effects.get("_effects")
		var pics2: Array = effects.get("_icons")
		var tints2: Array = effects.get("_tints")
		var found := -1
		for i in range(drawn2.size()):
			if String((drawn2[i] as Dictionary).get("id", "")) == String(probe):
				found = i
		assert_gte(found, 0, "%s：无图标的效果也有徽章" % skin)
		if found >= 0:
			assert_false((pics2[found] as TextureRect).visible, "%s：无图标 → 不画图标" % skin)
			assert_true((tints2[found] as ColorRect).visible, "%s：无图标 → 回落染色块" % skin)
		_player.remove_effect(&"minecraft:speed")
		_player.remove_effect(probe)
		_stats()

func test_effects_refresh_updates_only_changed_badges() -> void:
	var effects := _res(&"effects")
	if effects == null:
		return
	_player.add_effect(&"minecraft:speed", 600, 0)
	_player.add_effect(&"minecraft:regeneration", 600, 0)
	_stats()
	var pics: Array = effects.get("_icons")
	var tints: Array = effects.get("_tints")
	var glyphs: Array = effects.get("_glyphs")
	var tex0: Texture2D = (pics[0] as TextureRect).texture
	assert_not_null(tex0, "首枚有图标")
	var col0: Color = (tints[0] as ColorRect).color
	assert_eq((glyphs[0] as Label).text, "", "生命恢复 I 级不显示等级")
	_stats()
	assert_eq(int(effects.call("_shown")), 2, "同样的效果集再刷新仍 2 枚")
	assert_true(is_same((pics[0] as TextureRect).texture, tex0), "再次刷新首枚图标不变")
	assert_eq((tints[0] as ColorRect).color, col0, "再次刷新首枚颜色不变")
	_player.add_effect(&"minecraft:speed", 600, 1)
	_stats()
	assert_eq((glyphs[1] as Label).text, "II", "同 id 提升等级 → 第 2 枚等级更新")
	assert_eq((glyphs[0] as Label).text, "", "第 1 枚等级不变")
	_player.remove_effect(&"minecraft:regeneration")
	_stats()
	assert_eq(int(effects.call("_shown")), 1, "移除后 1 枚")
	assert_eq((glyphs[0] as Label).text, "II", "剩余的速度 II 移到第 1 枚")
	assert_eq((pics[0] as TextureRect).texture, (effects.get("icons") as Dictionary).get(String(&"minecraft:speed")),
		"第 1 枚换成速度图标")
	_player.remove_effect(&"minecraft:speed")
	_stats()
	assert_eq(int(effects.call("_shown")), 0, "清空后 0 枚")

func test_durability_bar_follows_selected_tool() -> void:
	var durability := _res(&"durability")
	if durability == null:
		return
	var pick := Mc.items.stack(&"minecraft:wooden_pickaxe", 1, {"damage": 20})
	_player.inventory.set_slot(0, pick)
	_player.selected_slot = 0
	_stats()
	assert_true(durability.visible, "受损工具显示耐久条")
	var ratio := float(load("res://mc_engine/internal/hud/hud_durability.gd").ratio_of(pick))
	assert_almost_eq(ratio, 1.0 - 20.0 / 59.0, 0.001, "耐久比例 = 1 − 损伤/上限")
	var bar: ColorRect = durability.get("_bar")
	var c: Vector2 = durability.get_viewport().get_visible_rect().size
	var r := _Layout.durability_rect(c, 0)
	assert_almost_eq(bar.size.x, r.size.x * ratio, 0.01, "耐久条宽 = 槽宽 × 比例")
	assert_eq(bar.position, r.position, "耐久条贴 hud_layout")
	_player.inventory.set_slot(0, Mc.items.stack(&"minecraft:torch", 5))
	_stats()
	assert_false(durability.visible, "无耐久物品不显示")
	_player.inventory.set_slot(0, McStack.new())
	_stats()

func test_bossbar_boss_and_raid() -> void:
	var bossbar := _res(&"bossbar")
	if bossbar == null:
		return
	assert_false(bossbar.visible, "无 Boss 无袭击 → 隐藏")
	var boss := Mc.entities.spawn(&"minecraft:wither", Vector3(40.5, 80, 40.5), {"max_health": 100.0})
	assert_not_null(boss, "凋灵生成")
	if boss == null:
		return
	await _ticks(1)
	assert_true(bossbar.visible, "Boss 在场 → 血条显示")
	assert_true(String((bossbar.get_node("Title") as Label).text).contains("凋灵"), "标题含 凋灵")
	assert_almost_eq(float(bossbar.get("_ratio")), 1.0, 0.001, "满血比例 1")
	assert_false(bool(bossbar.get("_raid")), "Boss 模式")
	if boss != null and is_instance_valid(boss):
		boss.despawn()
	await get_tree().process_frame
	var raider := Mc.entities.spawn(&"minecraft:pillager", Vector3(6.5, 80, 6.5), {"raider": true})
	assert_not_null(raider, "袭击者生成")
	await _ticks(1)
	assert_true(bossbar.visible, "袭击者在场 → 血条显示")
	assert_true(bool(bossbar.get("_raid")), "袭击模式")
	assert_true(String((bossbar.get_node("Title") as Label).text).contains("袭击 1/1"), "袭击计数标题")
	if raider != null and is_instance_valid(raider):
		raider.despawn()
	await get_tree().process_frame
	await _ticks(1)
	assert_false(bossbar.visible, "袭击结束 → 隐藏")

func test_bossbar_follows_health_without_rescan() -> void:
	var bossbar := _res(&"bossbar")
	if bossbar == null:
		return
	var title := bossbar.get_node("Title") as Label
	var boss := Mc.entities.spawn(&"minecraft:wither", Vector3(40.5, 80, 40.5), {"max_health": 100.0})
	assert_not_null(boss, "凋灵生成")
	if boss == null:
		return
	await _ticks(1)
	assert_almost_eq(float(bossbar.get("_ratio")), 1.0, 0.001, "满血比例 1")
	boss._health = 40.0
	await _ticks(1)
	assert_almost_eq(float(bossbar.get("_ratio")), 0.4, 0.02, "掉血后血条跟随（无需实体增减）")
	assert_false(bool(bossbar.get("_dirty")), "血量变化不触发重扫")
	boss.heal(60.0)
	await _ticks(1)
	assert_almost_eq(float(bossbar.get("_ratio")), 1.0, 0.001, "回血后血条跟随")
	boss.despawn()
	await get_tree().process_frame
	var r1 := Mc.entities.spawn(&"minecraft:pillager", Vector3(6.5, 80, 6.5), {"raider": true})
	var r2 := Mc.entities.spawn(&"minecraft:pillager", Vector3(8.5, 80, 6.5), {"raider": true})
	assert_not_null(r1, "袭击者 1")
	assert_not_null(r2, "袭击者 2")
	if r1 == null or r2 == null:
		return
	await _ticks(1)
	assert_true(String(title.text).contains("袭击 2/2"), "两名袭击者（实测 %s）" % String(title.text))
	r1._health = 0.0
	await _ticks(1)
	assert_true(String(title.text).contains("袭击 1/2"), "一名倒下 → 计数跟随（实测 %s）" % String(title.text))
	assert_almost_eq(float(bossbar.get("_ratio")), 0.5, 0.001, "袭击比例 1/2")
	r1.heal(20.0)
	await _ticks(1)
	assert_true(String(title.text).contains("袭击 2/2"), "回血 → 计数恢复（实测 %s）" % String(title.text))
	r1.despawn()
	r2.despawn()
	await get_tree().process_frame
	await _ticks(1)
	assert_false(bossbar.visible, "袭击结束 → 隐藏")

func test_feedback_flash_fire_freeze() -> void:
	var feedback := _res(&"feedback")
	if feedback == null:
		return
	var flash: ColorRect = feedback.get("_flash")
	var fire: ColorRect = feedback.get("_fire")
	var freeze: ColorRect = feedback.get("_freeze")
	assert_false(flash.visible, "初始无红闪")
	var hp := _player.health
	assert_true(_player.damage(2.0, {"kind": &"attack"}), "受伤")
	assert_lt(_player.health, hp, "血量下降")
	assert_true(flash.visible, "受伤即红闪")
	assert_gt(flash.color.a, 0.0, "红闪有透明度")
	await _ticks(12)
	assert_false(flash.visible, "红闪按 tick 衰减到隐藏")
	_player.set("_fire_ticks", 5)
	await _ticks(1)
	assert_true(fire.visible, "着火层显示")
	_player.set("_fire_ticks", 0)
	await _ticks(1)
	assert_false(fire.visible, "灭火后隐藏")
	_player.set("_snow_ticks", 70)
	await _ticks(1)
	assert_true(freeze.visible, "冻伤层显示")
	assert_true(freeze.color.a > 0.2 and freeze.color.a <= 0.25, "半程冻伤 ≈ 半透明（%.3f）" % freeze.color.a)
	_player.set("_snow_ticks", 0)
	await _ticks(1)
	assert_false(freeze.visible, "解冻后隐藏")

func test_sprint_fov_feedback() -> void:
	var cam: Camera3D = _player._camera
	for i in range(20):
		_player._update_camera()
	var base := cam.fov
	assert_almost_eq(base, 70.0, 0.01, "vanilla 基础 fov 70")
	_player.set("_sprint", true)
	for i in range(20):
		_player._update_camera()
	assert_almost_eq(cam.fov, 80.0, 0.01, "冲刺 fov +10")
	_player.set("_sprint", false)
	for i in range(20):
		_player._update_camera()
	assert_almost_eq(cam.fov, base, 0.01, "停冲回到基础 fov")

func test_touch_geometry_no_overlap_with_controls() -> void:
	Mc.hud.set_skin(&"bedrock_touch")
	for sz: Vector2i in [Vector2i(320, 240), Vector2i(341, 256), Vector2i(384, 240), Vector2i(426, 240)]:
		_set_canvas(sz)
		await get_tree().process_frame
		var c := Vector2(sz)
		var tag := str(sz)
		var taken: Array[Rect2] = []
		for which: StringName in [&"dpad", &"inv", &"pause", &"jump", &"sneak"]:
			taken.append(_Layout.touch_button_rect(c, which))
		taken.append(_Layout.touch_hotbar_rect(c))
		taken.append(_Layout.touch_xp_rect(c))
		taken.append(_Layout.touch_item_name_rect(c))
		var mine: Array[Rect2] = [_Layout.touch_offhand_rect(c), _Layout.touch_bossbar_rect(c)]
		for i in range(10):
			mine.append(_Layout.touch_armor_rect(c, i))
		for i in range(_Layout.touch_effects_cols(c) * _Layout.touch_effects_rows(c)):
			mine.append(_Layout.touch_effects_rect(c, i))
		for r: Rect2 in mine:
			assert_true(_Layout.in_safe(r, c), "%s 新常驻 ⊆ 安全区（%s）" % [tag, str(r)])
		for a: Rect2 in mine:
			for b: Rect2 in taken:
				assert_false(a.grow(-0.5).intersects(b.grow(-0.5)),
					"%s 新常驻 %s 与触控/底栏 %s 不重叠" % [tag, str(a), str(b)])
		for i in range(mine.size()):
			for j in range(i + 1, mine.size()):
				assert_false(mine[i].grow(-0.5).intersects(mine[j].grow(-0.5)),
					"%s 新常驻互不重叠（%s / %s）" % [tag, str(mine[i]), str(mine[j])])
		var offhand := _res(&"offhand")
		var frame: Control = offhand.get("_frame")
		assert_eq(Rect2(frame.global_position, frame.size), _Layout.touch_offhand_rect(c),
			"%s 副手框实际位置 = hud_layout" % tag)
		var effects := _res(&"effects")
		assert_eq(int(effects.call("_capacity")),
			_Layout.touch_effects_cols(c) * _Layout.touch_effects_rows(c), "%s 徽章容量" % tag)
