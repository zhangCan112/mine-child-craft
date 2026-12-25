extends Node

const _Column := preload("res://mc_engine/internal/chunk_column.gd")

const EXPECT := {
	&"minecraft:zombie": {"hp": 20.0, "atk": 3.0, "spd": 0.23, "box": Vector2(0.6, 1.95), "src": "V#33"},
	&"minecraft:zombie_villager": {"hp": 20.0, "atk": 3.0, "spd": 0.23, "box": Vector2(0.6, 1.95), "src": "V#33"},
	&"minecraft:husk": {"hp": 20.0, "atk": 3.0, "spd": 0.23, "box": Vector2(0.6, 1.95), "src": "V#33"},
	&"minecraft:drowned": {"hp": 20.0, "atk": 3.0, "spd": 0.23, "box": Vector2(0.6, 1.95), "src": "V#33"},
	&"minecraft:skeleton": {"hp": 20.0, "atk": 3.5, "spd": 0.25, "box": Vector2(0.6, 1.99), "src": "V#34"},
	&"minecraft:stray": {"hp": 20.0, "atk": 3.5, "spd": 0.25, "box": Vector2(0.6, 1.99), "src": "V#34"},
	&"minecraft:bogged": {"hp": 20.0, "atk": 3.5, "spd": 0.25, "box": Vector2(0.6, 1.99), "src": "V#34"},
	&"minecraft:creeper": {"hp": 20.0, "atk": 43.0, "spd": 0.25, "box": Vector2(0.6, 1.7), "src": "V#35"},
	&"minecraft:spider": {"hp": 16.0, "atk": 2.0, "spd": 0.3, "box": Vector2(1.4, 0.9), "src": "V#36"},
	&"minecraft:enderman": {"hp": 40.0, "atk": 7.0, "spd": 0.3, "box": Vector2(0.6, 2.9), "src": "表3 §1"},
	&"minecraft:witch": {"hp": 26.0, "atk": 6.0, "spd": 0.25, "box": Vector2(0.6, 1.95), "src": "表3 §1"},
	&"minecraft:slime": {"hp": 16.0, "atk": 4.0, "spd": 0.25, "box": Vector2(2.08, 2.08), "src": "表3 §1"},
	&"minecraft:phantom": {"hp": 20.0, "atk": 6.0, "spd": 0.25, "box": Vector2(0.9, 0.5), "src": "表3 §1"},
	&"minecraft:creaking": {"hp": 20.0, "atk": 1.0, "spd": 0.25, "box": Vector2(0.9, 2.7), "src": "表3 §1"},
}

const IDS: Array[StringName] = [
	&"minecraft:zombie", &"minecraft:zombie_villager", &"minecraft:husk", &"minecraft:drowned",
	&"minecraft:skeleton", &"minecraft:stray", &"minecraft:bogged", &"minecraft:creeper",
	&"minecraft:spider", &"minecraft:enderman", &"minecraft:witch", &"minecraft:slime",
	&"minecraft:phantom", &"minecraft:creaking",
]

const DEF_PATHS: Array[String] = [
	"res://packs/vanilla/entities/zombie.tres",
	"res://packs/vanilla/entities/zombie_villager.tres",
	"res://packs/vanilla/entities/husk.tres",
	"res://packs/vanilla/entities/drowned.tres",
	"res://packs/vanilla/entities/skeleton.tres",
	"res://packs/vanilla/entities/stray.tres",
	"res://packs/vanilla/entities/bogged.tres",
	"res://packs/vanilla/entities/creeper.tres",
	"res://packs/vanilla/entities/spider.tres",
	"res://packs/vanilla/entities/enderman.tres",
	"res://packs/vanilla/entities/witch.tres",
	"res://packs/vanilla/entities/slime.tres",
	"res://packs/vanilla/entities/phantom.tres",
	"res://packs/vanilla/entities/creaking.tres",
	"res://packs/vanilla/entities/arrow.tres",
	"res://packs/vanilla/entities/splash_potion.tres",
]

var p: McPlayer = null
var _rows: Array[String] = []
var _bad := 0
var _items: Array[String] = []
var _orbs: Array[float] = []

func _ready() -> void:
	get_tree().create_timer(1500.0).timeout.connect(func() -> void:
		print("HOSTILE_COMPARE_FAIL watchdog timeout")
		get_tree().quit(2))
	var code: int = await _run()
	print("HOSTILE_COMPARE_EXIT code=", code)
	get_tree().quit(code)

func _arg(key: String, def_v: String) -> String:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--%s=" % key):
			return a.get_slice("=", 1)
	return def_v

func _rule(name: StringName, def_v: Variant) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	if cb.is_valid():
		return cb.call(name, def_v)
	return def_v

func _tick(n := 1) -> void:
	for i in range(n):
		await Mc.clock.tick

func _has_running_goal(e: McEntity) -> bool:
	if e._selector == null:
		return false
	for s_v in e._selector._slots:
		if bool(s_v.get("running", false)):
			return true
	return false

func _cleanup() -> void:
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	if p != null:
		p.set("_dead", false)
		p.heal(20.0 - p.health)
		p.set("_v", Vector3.ZERO)
		p.velocity = Vector3.ZERO
		p.rotation = Vector3.ZERO

func _rehome(e: McEntity) -> void:
	var y := 0.1
	if e.def.physics_kind == &"flyer":
		y = 1.4
	e.teleport(p.global_position + Vector3(0, y, -1.0))
	e.set("_v", Vector3.ZERO)
	e.velocity = Vector3.ZERO
	p.rotation = Vector3.ZERO
	var cam: Camera3D = p.get("_camera")
	var eye := p.eye_pos()
	var tgt: Vector3 = e.global_position + Vector3(0, e.def.hitbox.y * 0.5, 0)
	var d := tgt - eye
	if cam != null:
		cam.rotation.x = asin(clampf(d.y / maxf(d.length(), 0.01), -1.0, 1.0))

func _on_spawned(x: McEntity) -> void:
	if x == null or x.def == null:
		return
	if x.def.id == &"mc:item":
		var s: Dictionary = x.data.get("stack", {})
		_items.append(String(s.get("item_id", "?")))
	elif x.def.id == &"mc:xp_orb":
		_orbs.append(float(x.data.get("value", 0)))

func _run_one(id: StringName) -> void:
	var ex: Dictionary = EXPECT[id]
	var def: McEntityDef = Mc.entities._defs[id]
	var ok := true
	var notes: Array[String] = []
	var e := Mc.entities.spawn(id, Vector3(0.5, 0.1, 8.5))
	if e == null:
		_rows.append("| %s | - | - | - | - | - | - | - | spawn 失败 | - | %s | ❌ |\n" % [id, ex["src"]])
		_bad += 1
		return
	if id in [&"minecraft:enderman", &"minecraft:phantom", &"minecraft:spider", &"minecraft:slime"]:
		e.data["angry"] = true
		e.data["target"] = p
	var goal_ok := false
	for i in range(10):
		await _tick(1)
		goal_ok = _has_running_goal(e)
		if goal_ok:
			break
	if not goal_ok:
		ok = false
		notes.append("goal 未运行")
	var locked := false
	var hp0 := p.health
	var hurt_tick := -1
	for i in range(200):
		await _tick(1)
		locked = e.target() == p
		if p.health < hp0:
			hurt_tick = i + 1
			break
		if not is_instance_valid(e) or e.health <= 0.0:
			break
		if p.health <= 8.0:
			p.heal(20.0 - p.health)
	var damaged := hurt_tick > 0
	var hp_m := "%.0f" % def.max_health
	var atk_tab: Dictionary = _rule(&"mob_attack", {})
	var atk_v: Variant = atk_tab.get(id, null)
	var atk_m := str(atk_v)
	if id in [&"minecraft:skeleton", &"minecraft:stray", &"minecraft:bogged"]:
		atk_m = "箭3-4"
	elif id == &"minecraft:witch":
		atk_m = "药水6"
	elif id == &"minecraft:creeper":
		atk_m = "爆43/威力3"
	if atk_v != null and not (id in [&"minecraft:skeleton", &"minecraft:stray",
			&"minecraft:bogged", &"minecraft:witch", &"minecraft:creeper"]):
		if not is_equal_approx(float(atk_v), float(ex["atk"])):
			ok = false
			notes.append("攻击 %s ≠ %s" % [atk_m, ex["atk"]])
	if not is_equal_approx(def.max_health, float(ex["hp"])):
		ok = false
		notes.append("HP %s ≠ %s" % [hp_m, ex["hp"]])
	if not is_equal_approx(def.move_speed, float(ex["spd"])):
		ok = false
		notes.append("移速 %s ≠ %s" % [def.move_speed, ex["spd"]])
	if def.hitbox != ex["box"]:
		ok = false
		notes.append("hitbox %s ≠ %s" % [def.hitbox, ex["box"]])
	var kill_tick := -1
	var t_start := int(Mc.clock.tick_count)
	_items = []
	_orbs = []
	var sub := Mc.events.on(&"entity_spawned", _on_spawned)
	if id != &"minecraft:creeper":
		p.inventory.set_slot(0, Mc.items.stack(&"minecraft:diamond_sword", 1))
		p.selected_slot = 0
		for i in range(30):
			if not is_instance_valid(e) or e.health <= 0.0:
				kill_tick = int(Mc.clock.tick_count) - t_start
				break
			_rehome(e)
			p.set("_last_attack_tick", int(Mc.clock.tick_count) - 10000)
			await get_tree().process_frame
			p.attack()
			if p.health > 0.0 and p.health <= 12.0:
				p.heal(20.0 - p.health)
			await _tick(13)
		if kill_tick < 0:
			ok = false
			notes.append("30 击未杀")
	else:
		for i in range(220):
			if not is_instance_valid(e) or e.health <= 0.0:
				kill_tick = int(Mc.clock.tick_count) - t_start
				break
			await _tick(1)
		if kill_tick < 0:
			ok = false
			notes.append("未爆炸")
	var drops_m := "无" if _items.is_empty() else ",".join(_items)
	var xp_m := "-"
	if _orbs.size() > 0:
		xp_m = str(_orbs[0])
	var mark := "✅" if ok else "❌"
	if not ok:
		_bad += 1
	_rows.append("| %s | %s | %s | %s | %s | %s | %s | %s | %s | %s | %s | %s |\n" % [
		id, hp_m, atk_m, def.move_speed, def.hitbox, locked, damaged, kill_tick, drops_m, xp_m,
		ex["src"], mark])
	if notes.size() > 0:
		_rows.append("> %s 偏差：%s\n" % [id, "; ".join(notes)])
	print("HOSTILE_COMPARE_ROW %s %s" % [id, mark])
	Mc.events.off(sub)

func _run_arrow() -> void:
	var grass2 := Mc.blocks.state(&"minecraft:grass_block")
	Mc.world.fill(Vector3i(0, -1, 0), Vector3i(16, 1, 16), grass2)
	p.set("_v", Vector3.ZERO)
	p.velocity = Vector3.ZERO
	p.teleport(Vector3(8.5, 0.1, 8.5))
	p.set("_invuln", 0)
	p.set("_last_damage", 0.0)
	p.set("_dead", false)
	p.heal(20.0)
	await _tick(2)
	var ad: Array = _rule(&"arrow_damage", [0.0, 0.0])
	var taken := 0.0
	var hit := false
	for dy in [1.2, 1.5, 1.8]:
		if hit:
			break
		var hp0 := p.health
		var a := Mc.entities.spawn(&"minecraft:arrow", Vector3(2.5, dy, 8.5),
				{"damage": randf_range(float(ad[0]), float(ad[1]))})
		if a == null:
			continue
		a.launch(Vector3(1, 0, 0) * 52.0)
		for i in range(30):
			await _tick(1)
			if is_instance_valid(a):
				var dbg = Mc.entities.raycast(a.global_position, Vector3(1, 0, 0), 2.0,
						McEntities.LAYER_BLOCK | McEntities.LAYER_ENTITY | McEntities.LAYER_PLAYER)
				print("ARROWDBG i=%d a=%s stuck=%s dead=%s age=%d php=%s ray_kind=%s ray_is_p=%s inv=%s last=%s" % [
						i, a.global_position, str(a.data.get("stuck", false)),
						str(a.get("_dead")), a.get("_age"), str(p.health),
						str(dbg.hit_kind), str(dbg.entity == p),
						str(p.get("_invuln")), str(p.get("_last_damage"))])
			if p.health < hp0:
				taken = hp0 - p.health
				hit = true
				break
			if not is_instance_valid(a):
				break
	var ok := hit and taken >= 2.9 and taken <= 4.1
	if not ok:
		_bad += 1
	_rows.append("| minecraft:arrow（projectile） | - | %s | - | (0.5, 0.5) | - | %s | - | - | - | V#34 | %s |\n" % [
		"%.1f" % taken, hit, "✅" if ok else "❌"])

func _run() -> int:
	if not Mc.packs.load("res://packs/vanilla"):
		print("HOSTILE_COMPARE_FAIL vanilla load")
		return 1
	for path in DEF_PATHS:
		var def: McEntityDef = load(path)
		if not Mc.entities._defs.has(def.id):
			Mc.entities.register(def)
	var col := _Column.new(0, 0)
	col.state = _Column._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	var grass := Mc.blocks.state(&"minecraft:grass_block")
	Mc.world.fill(Vector3i(0, -1, 0), Vector3i(16, 1, 16), grass)
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(16, 1, 16)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(8, -0.5, 8)
	add_child(body)
	p = McPlayer.new()
	p.position = Vector3(8.5, 0.1, 8.5)
	add_child(p)
	Mc.game.player = p
	Mc.clock.set_time_of_day(18000)
	await _tick(2)
	var crowd_only := _arg("crowd_only", "0") == "1"
	var arrow_only := _arg("arrow_only", "0") == "1"
	if not crowd_only and not arrow_only:
		_rows.append("| def | HP | 攻击 | 移速 | hitbox | 索敌 | 伤玩家 | 被杀 tick | 掉落 | XP | 期望源 | 判定 |\n")
		_rows.append("|---|---|---|---|---|---|---|---|---|---|---|---|\n")
		for id in IDS:
			_cleanup()
			await _run_one(id)
		_cleanup()
		await _run_arrow()
	if arrow_only:
		await _run_arrow()
		print("HOSTILE_COMPARE_OUT arrow_only")
		return 0
	var shot := _arg("crowd", "0") == "1" and DisplayServer.get_name() != "headless"
	if shot:
		Mc.clock.set_time_of_day(18000)
		_cleanup()
		p.set("_invuln", 100000)
		p.set("_last_damage", 999.0)
		var n := 0
		var ring: Array[Vector2] = []
		for i in range(18):
			var ang := TAU * float(i) / 18.0
			ring.append(Vector2(cos(ang), sin(ang)) * 6.0)
		for off in ring:
			var id2: StringName = IDS[n % IDS.size()]
			Mc.entities.spawn(id2, Vector3(8.5 + off.x, 0.1, 8.5 + off.y))
			n += 1
		for i in range(40):
			await get_tree().process_frame
		var img := get_viewport().get_texture().get_image()
		if img != null and not img.is_empty():
			var path := ProjectSettings.globalize_path("res://test-results/models/night_crowd.png")
			DirAccess.make_dir_recursive_absolute(path.get_base_dir())
			img.save_png(path)
			print("HOSTILE_COMPARE_CROWD %s" % path)
	var path_md := ProjectSettings.globalize_path(_arg("out", "res://test-results/hostile_compare.md"))
	DirAccess.make_dir_recursive_absolute(path_md.get_base_dir())
	var f := FileAccess.open(path_md, FileAccess.WRITE)
	f.store_string("# hostile_compare %s\n\n" % Time.get_datetime_string_from_system())
	for r in _rows:
		f.store_string(r)
	f.close()
	print("HOSTILE_COMPARE_OUT %s bad=%d" % [path_md, _bad])
	return 0 if (crowd_only or arrow_only or _bad == 0) else 1
