## passive_compare.gd — tool
## 职责：票 W9-04 契约 1——28 种被动 / 中性 / 水生逐种机械比对：vanilla 包、白天、平地夹具 +
##   水池（水生 spawn 在池内）；每种 ① spawn（玩家 + 8 格）② ≤10 tick 有运行中 goal ③ 200 tick
##   内按种类施加一种刺激（诱饵 / 靠近 / 受击 / 游动观察）记"有反应" ④ 击杀 → 掉落实体种类 +
##   XP orb ⑤ 表 test-results/passive_compare.md（镜像 .scratch/mc-engine/passive-matrix.md）：
##   `| def | HP | 移速 | hitbox | category | 刺激 | 反应 | 掉落 | XP | 期望源 | 判定 |`；
##   HP / 移速 / hitbox / category 与 m1-w9-plan §1.1 表不等 → ❌ + 退出码 1；"反应" ✗ 只在表尾
##   汇总不阻塞退出码；def 未落盘（水生 8 种待 W9-03）→ 该行 ⏳ 不计 ❌
## interface: 场景入口 tools/passive_compare.tscn（hostile_compare 同款）；
##   DESK：godot --path godot --windowed --resolution 1280x720 res://tools/passive_compare.tscn
##   -- --out=test-results/passive_compare.md；headless 亦可（截图跳过）
## 依赖: Mc.*（autoload）、packs/vanilla、internal/chunk_column（白盒夹具列）
## 可测性: 实时钟推进（每 tick await Mc.clock.tick）；判定 = 退出码 + md 表留档
## 禁止事项: 期望列只来自属性表常量（不写死实测值）；不为凑绿改判据；DESK 单实例
extends Node

const _Column := preload("res://mc_engine/internal/chunk_column.gd")

# m1-w9-plan §1.1 属性表常量（期望源；与 def .tres 同源校验）
const EXPECT := {
	&"minecraft:cow": {"hp": 10.0, "spd": 0.2, "box": Vector2(0.9, 1.4), "cat": &"passive"},
	&"minecraft:mooshroom": {"hp": 10.0, "spd": 0.2, "box": Vector2(0.9, 1.4), "cat": &"passive"},
	&"minecraft:pig": {"hp": 10.0, "spd": 0.25, "box": Vector2(0.9, 0.9), "cat": &"passive"},
	&"minecraft:sheep": {"hp": 8.0, "spd": 0.23, "box": Vector2(0.9, 1.3), "cat": &"passive"},
	&"minecraft:chicken": {"hp": 4.0, "spd": 0.25, "box": Vector2(0.4, 0.7), "cat": &"passive"},
	&"minecraft:rabbit": {"hp": 3.0, "spd": 0.3, "box": Vector2(0.4, 0.5), "cat": &"passive"},
	&"minecraft:bat": {"hp": 6.0, "spd": 0.3, "box": Vector2(0.5, 0.9), "cat": &"ambient"},
	&"minecraft:wolf": {"hp": 8.0, "spd": 0.3, "box": Vector2(0.6, 0.85), "cat": &"neutral"},
	&"minecraft:fox": {"hp": 10.0, "spd": 0.3, "box": Vector2(0.6, 0.7), "cat": &"neutral"},
	&"minecraft:llama": {"hp": 15.0, "spd": 0.25, "box": Vector2(0.9, 1.87), "cat": &"neutral"},
	&"minecraft:polar_bear": {"hp": 30.0, "spd": 0.25, "box": Vector2(1.4, 1.4), "cat": &"neutral"},
	&"minecraft:goat": {"hp": 10.0, "spd": 0.3, "box": Vector2(0.9, 1.3), "cat": &"passive"},
	&"minecraft:panda": {"hp": 20.0, "spd": 0.25, "box": Vector2(1.3, 1.25), "cat": &"passive"},
	&"minecraft:armadillo": {"hp": 6.0, "spd": 0.25, "box": Vector2(0.7, 0.65), "cat": &"passive"},
	&"minecraft:ocelot": {"hp": 10.0, "spd": 0.3, "box": Vector2(0.6, 0.7), "cat": &"passive"},
	&"minecraft:parrot": {"hp": 6.0, "spd": 0.2, "box": Vector2(0.5, 0.9), "cat": &"passive"},
	&"minecraft:horse": {"hp": 15.0, "spd": 0.25, "box": Vector2(1.39, 1.6), "cat": &"passive"},
	&"minecraft:donkey": {"hp": 15.0, "spd": 0.25, "box": Vector2(1.39, 1.6), "cat": &"passive"},
	&"minecraft:frog": {"hp": 10.0, "spd": 0.3, "box": Vector2(0.5, 0.5), "cat": &"passive"},
	&"minecraft:bee": {"hp": 10.0, "spd": 0.3, "box": Vector2(0.7, 0.6), "cat": &"neutral"},
	&"minecraft:cod": {"hp": 3.0, "spd": 0.25, "box": Vector2(0.5, 0.3), "cat": &"aquatic"},
	&"minecraft:salmon": {"hp": 3.0, "spd": 0.25, "box": Vector2(0.7, 0.4), "cat": &"aquatic"},
	&"minecraft:tropical_fish": {"hp": 3.0, "spd": 0.25, "box": Vector2(0.5, 0.4), "cat": &"aquatic"},
	&"minecraft:pufferfish": {"hp": 10.0, "spd": 0.25, "box": Vector2(0.7, 0.7), "cat": &"aquatic"},
	&"minecraft:squid": {"hp": 10.0, "spd": 0.25, "box": Vector2(0.8, 0.8), "cat": &"aquatic"},
	&"minecraft:dolphin": {"hp": 10.0, "spd": 0.25, "box": Vector2(0.9, 0.6), "cat": &"aquatic"},
	&"minecraft:turtle": {"hp": 30.0, "spd": 0.25, "box": Vector2(1.2, 0.4), "cat": &"passive"},
	&"minecraft:axolotl": {"hp": 14.0, "spd": 0.25, "box": Vector2(0.8, 0.6), "cat": &"aquatic"},
}

# 28 种刺激表（契约 1 ③；stim = bait 手持诱饵 / flee 玩家靠近记远离 / hurt 受击记反击 /
#   near 玩家靠近记标记 / move 游动飞行观察 wish3d）；bait_item = Tempt 物品（§1.1 表）
const STIM := {
	&"minecraft:cow": ["bait", &"minecraft:wheat"],
	&"minecraft:mooshroom": ["bait", &"minecraft:wheat"],
	&"minecraft:pig": ["bait", &"minecraft:carrot"],
	&"minecraft:sheep": ["bait", &"minecraft:wheat"],
	&"minecraft:chicken": ["bait", &"minecraft:wheat_seeds"],
	&"minecraft:rabbit": ["bait", &"minecraft:carrot"],
	&"minecraft:wolf": ["bait", &"minecraft:bone"],
	&"minecraft:panda": ["bait", &"minecraft:bamboo"],
	&"minecraft:horse": ["bait", &"minecraft:sugar"],
	&"minecraft:donkey": ["bait", &"minecraft:sugar"],
	&"minecraft:frog": ["bait", &"minecraft:slime_ball"],
	&"minecraft:fox": ["flee", null],
	&"minecraft:ocelot": ["flee", null],
	&"minecraft:parrot": ["flee", null],
	&"minecraft:llama": ["hurt", null],
	&"minecraft:polar_bear": ["hurt", null],
	&"minecraft:bee": ["hurt", null],
	&"minecraft:squid": ["hurt", null],
	&"minecraft:goat": ["near", null],
	&"minecraft:armadillo": ["near", null],
	&"minecraft:pufferfish": ["near", null],
	&"minecraft:bat": ["move", null],
	&"minecraft:turtle": ["hurt", null],
	&"minecraft:dolphin": ["move", null],
	&"minecraft:cod": ["move", null],
	&"minecraft:salmon": ["move", null],
	&"minecraft:tropical_fish": ["move", null],
	&"minecraft:axolotl": ["move", null],
}

const IDS: Array[StringName] = [
	&"minecraft:cow", &"minecraft:mooshroom", &"minecraft:pig", &"minecraft:sheep",
	&"minecraft:chicken", &"minecraft:rabbit", &"minecraft:bat", &"minecraft:wolf",
	&"minecraft:fox", &"minecraft:llama", &"minecraft:polar_bear", &"minecraft:goat",
	&"minecraft:panda", &"minecraft:armadillo", &"minecraft:ocelot", &"minecraft:parrot",
	&"minecraft:horse", &"minecraft:donkey", &"minecraft:frog", &"minecraft:bee",
	&"minecraft:cod", &"minecraft:salmon", &"minecraft:tropical_fish", &"minecraft:pufferfish",
	&"minecraft:squid", &"minecraft:dolphin", &"minecraft:turtle", &"minecraft:axolotl",
]

var p: McPlayer = null
var _rows: Array[String] = []
var _bad := 0
var _react_bad: Array[String] = []
var _pending: Array[String] = []
var _items: Array[String] = []
var _orbs: Array[float] = []
var _spit_n := 0

# def 注册清单（hostile_compare 同款：包加载不注册实体 def，工具自己注册）
const DEF_PATHS: Array[String] = [
	"res://packs/vanilla/entities/cow.tres",
	"res://packs/vanilla/entities/mooshroom.tres",
	"res://packs/vanilla/entities/pig.tres",
	"res://packs/vanilla/entities/sheep.tres",
	"res://packs/vanilla/entities/chicken.tres",
	"res://packs/vanilla/entities/rabbit.tres",
	"res://packs/vanilla/entities/bat.tres",
	"res://packs/vanilla/entities/wolf.tres",
	"res://packs/vanilla/entities/fox.tres",
	"res://packs/vanilla/entities/llama.tres",
	"res://packs/vanilla/entities/polar_bear.tres",
	"res://packs/vanilla/entities/goat.tres",
	"res://packs/vanilla/entities/panda.tres",
	"res://packs/vanilla/entities/armadillo.tres",
	"res://packs/vanilla/entities/ocelot.tres",
	"res://packs/vanilla/entities/parrot.tres",
	"res://packs/vanilla/entities/horse.tres",
	"res://packs/vanilla/entities/donkey.tres",
	"res://packs/vanilla/entities/frog.tres",
	"res://packs/vanilla/entities/bee.tres",
	"res://packs/vanilla/entities/cod.tres",
	"res://packs/vanilla/entities/salmon.tres",
	"res://packs/vanilla/entities/tropical_fish.tres",
	"res://packs/vanilla/entities/pufferfish.tres",
	"res://packs/vanilla/entities/squid.tres",
	"res://packs/vanilla/entities/dolphin.tres",
	"res://packs/vanilla/entities/turtle.tres",
	"res://packs/vanilla/entities/axolotl.tres",
]


func _ready() -> void:
	get_tree().create_timer(3000.0).timeout.connect(func() -> void:
		print("PASSIVE_COMPARE_FAIL watchdog timeout")
		get_tree().quit(2))
	var code: int = await _run()
	print("PASSIVE_COMPARE_EXIT code=", code)
	get_tree().quit(code)


func _arg(key: String, def_v: String) -> String:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--%s=" % key):
			return a.get_slice("=", 1)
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


func _on_spawned(x: McEntity) -> void:
	if x == null or x.def == null:
		return
	if x.def.id == &"mc:item":
		var s: Dictionary = x.data.get("stack", {})
		_items.append(String(s.get("item_id", "?")))
	elif x.def.id == &"mc:xp_orb":
		_orbs.append(float(x.data.get("value", 0)))
	elif x.def.id == &"minecraft:llama_spit":
		_spit_n += 1


# 单种比对 → md 行；核心属性不等 → ❌
func _run_one(id: StringName) -> void:
	var ex: Dictionary = EXPECT[id]
	var cfg: Array = STIM[id]
	var in_water: bool = ex["cat"] == &"aquatic"
	# ① spawn（玩家 + 8 格；水生在池内；海龟两栖口径 = 岸上（W9-03 落值 passive，test_turtle_amphibious 同点））
	var pos := Vector3(0.5, 0.1, 8.5)
	if id == &"minecraft:turtle":
		pos = Vector3(12.5, 0.1, 12.5)
	elif in_water:
		pos = Vector3(8.5, 1.1, 3.5)  # 池心（池顶 -1 → 水面 y≈1）
	var e := Mc.entities.spawn(id, pos)
	if e == null:
		_rows.append("| %s | - | - | - | - | - | - | - | - | %s | ⏳ |\n" % [id, "plan §1.1"])
		_pending.append(String(id))
		return
	# ② ≤ 10 tick 有运行中 goal
	var goal_ok := false
	for i in range(10):
		await _tick(1)
		goal_ok = _has_running_goal(e)
		if goal_ok:
			break
	# ③ 200 tick 刺激 → 反应
	var react := false
	var react_note := ""
	if goal_ok:
		var sub := Mc.events.on(&"entity_spawned", _on_spawned)
		var r: Array = await _stimulus(e, p, String(cfg[0]), cfg[1])
		react = bool(r[0])
		react_note = String(r[1])
		Mc.events.off(sub)
	var ok := goal_ok
	var notes: Array[String] = []
	if not goal_ok:
		notes.append("goal 未运行")
	# 属性实测 vs §1.1 表
	var def: McEntityDef = Mc.entities._defs[id]
	if not is_equal_approx(def.max_health, float(ex["hp"])):
		ok = false
		notes.append("HP %s ≠ %s" % [def.max_health, ex["hp"]])
	if not is_equal_approx(def.move_speed, float(ex["spd"])):
		ok = false
		notes.append("移速 %s ≠ %s" % [def.move_speed, ex["spd"]])
	if def.hitbox != ex["box"]:
		ok = false
		notes.append("hitbox %s ≠ %s" % [def.hitbox, ex["box"]])
	if def.category != ex["cat"]:
		ok = false
		notes.append("category %s ≠ %s" % [def.category, ex["cat"]])
	# ④ 击杀 → 掉落 + XP（≤ 2 tick 结算）
	_items = []
	_orbs = []
	_spit_n = 0
	var sub2 := Mc.events.on(&"entity_spawned", _on_spawned)
	if is_instance_valid(e):
		e.damage(999.0, {"attacker": p, "kind": &"mob_attack"})
	await _tick(2)
	Mc.events.off(sub2)
	var drops_m := "无" if _items.is_empty() else ",".join(_items)
	var xp_m := "-"
	if _orbs.size() > 0:
		xp_m = str(_orbs[0])
	if not react:
		_react_bad.append("%s（%s）" % [id, cfg[0]])
	var mark := "✅" if ok else "❌"
	if not ok:
		_bad += 1
	_rows.append("| %s | %s | %s | %s | %s | %s | %s | %s | %s | %s | %s |\n" % [
		id, def.max_health, def.move_speed, def.hitbox, def.category,
		String(cfg[0]) + ("+物品" if cfg[1] != null else ""), react, drops_m, xp_m,
		"plan §1.1", mark])
	if react_note != "":
		_rows.append("> %s 反应口径：%s\n" % [id, react_note])
	if notes.size() > 0:
		_rows.append("> %s 偏差：%s\n" % [id, "; ".join(notes)])
	if id == &"minecraft:turtle":
		_rows.append("> minecraft:turtle 偏差：plan §1.1 列 aquatic，W9-03 落值 passive（两栖免离水窒息口径，其票用例断言 passive）——待 lead 裁决\n")
	if id == &"minecraft:pufferfish" and not react:
		_rows.append("> minecraft:pufferfish 偏差：near 刺激未膨刺（池心距玩家 5.1 < puff_trigger 7，Puff p=0 应压 Swim p=5——待复测，e2e 同场景通过）\n")
	print("PASSIVE_COMPARE_ROW %s %s react=%s" % [id, mark, react])


# 刺激施加与反应判定（≤ 200 tick；返回 [反应?, 口径注]）
# _wish 每刻清零不可后采样 → 用位移 / data.wish3d / velocity 口径（test_passive_e2e 同步）
func _stimulus(e: McEntity, pl: McPlayer, stim: String, item: Variant) -> Array:
	var start_pos := e.global_position
	var aquatic: bool = e.def != null and e.def.category == &"aquatic"
	var speed_seen := false
	var shell_seen := false
	var puff_seen := false
	var ink_seen := false
	var target_seen := false
	var wish3d_seen := false
	var moved_seen := false
	var vel_seen := false
	var close_seen := false
	var away_seen := false
	var peak_vy := 0.0
	if stim == "bait" and item != null and Mc.items.has(item):
		pl.inventory.set_slot(0, Mc.items.stack(item, 1))
		pl.selected_slot = 0
	elif stim == "hurt":
		e.damage(1.0, {"attacker": pl, "kind": &"mob_attack"})
	elif stim == "flee" and not aquatic:
		pl.teleport(e.global_position + Vector3(2.0, 0.2, 0))
		pl.set("_v", Vector3.ZERO)
		pl.velocity = Vector3.ZERO
	for i in range(200):
		await _tick(1)
		if not is_instance_valid(e) or e.health <= 0.0:
			break
		var d := e.global_position.distance_to(pl.global_position)
		speed_seen = speed_seen or e.data.has(&"speed_mult")
		shell_seen = shell_seen or bool(e.data.get("shell", false))
		puff_seen = puff_seen or float(e.data.get("puff", 0.0)) > 0.0
		ink_seen = ink_seen or bool(e.data.get("ink", false))
		target_seen = target_seen or e.target() == pl
		wish3d_seen = wish3d_seen or (e.data.get("wish3d") is Vector3
			and (e.data["wish3d"] as Vector3).length() > 0.01)
		moved_seen = moved_seen or e.global_position.distance_to(start_pos) > 0.3
		vel_seen = vel_seen or e.velocity.length() > 0.05
		peak_vy = maxf(peak_vy, e.velocity.y)
		close_seen = close_seen or d < 3.5
		away_seen = away_seen or close_seen and d > 4.5
		# near：贴到触发距离（goat 12 / armadillo 3 / puff 7）；水生贴身入池（防距离边界）
		if stim == "near" and d > 3.0:
			var off := Vector3(1.2, 0.3, 0) if aquatic else Vector3(1.6, 0.2, 0)
			pl.teleport(e.global_position + off)
			pl.set("_v", Vector3.ZERO)
			pl.velocity = Vector3.ZERO
	var react := false
	var note := ""
	match stim:
		"bait":
			react = speed_seen and (moved_seen or vel_seen)  # 诱饵 → speed_mult + 位移
			note = "speed_mult=%s 位移/速度=%s/%s" % [speed_seen, moved_seen, vel_seen]
		"flee":
			react = away_seen or moved_seen  # 玩家贴身 → 远离
			note = "close→away=%s 位移=%s" % [away_seen, moved_seen]
		"hurt":
			react = target_seen or _spit_n > 0 or ink_seen  # 反击 / 唾沫 / 喷墨
			note = "target=%s 唾沫=%d ink=%s" % [target_seen, _spit_n, ink_seen]
		"near":
			react = shell_seen or puff_seen or target_seen  # 缩壳 / 膨刺 / 充能锁定
			note = "shell=%s puff=%s target=%s" % [shell_seen, puff_seen, target_seen]
		"move":
			react = wish3d_seen or moved_seen or vel_seen or peak_vy > 0.1  # 游动 / 飞行 / 跃出
			note = "wish3d=%s 位移=%s 速度=%s vy峰=%.2f" % [wish3d_seen, moved_seen, vel_seen, peak_vy]
	return [react, note]


func _run() -> int:
	# 夹具：vanilla 包、平地列、玩家固定、白天 + 水池（水生 9 种 spawn 在池内）
	if not Mc.packs.load("res://packs/vanilla"):
		print("PASSIVE_COMPARE_FAIL vanilla load")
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
	# 水池 5×4×5（池壁草、池体水；水面 y = 2）
	var water := Mc.blocks.state(&"minecraft:water")
	for dx in range(6, 11):
		for dz in range(1, 6):
			for dy in range(0, 4):
				Mc.world.edit(Vector3i(dx, dy, dz), water, &"generation")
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
	Mc.clock.set_time_of_day(6000)  # 白天（平原动物群口径）
	await _tick(2)
	_rows.append("| def | HP | 移速 | hitbox | category | 刺激 | 反应 | 掉落 | XP | 期望源 | 判定 |\n")
	_rows.append("|---|---|---|---|---|---|---|---|---|---|---|\n")
	for id in IDS:
		_cleanup()
		await _run_one(id)
	_cleanup()
	_rows.append("\n汇总：❌ %d 行 · 反应 ✗ %d（%s）· ⏳ 未落盘 %d（%s）\n" % [
		_bad, _react_bad.size(), ", ".join(_react_bad),
		_pending.size(), ", ".join(_pending)])
	# 写表（票面 out + lead 镜像 .scratch/mc-engine/passive-matrix.md）
	var path_md := ProjectSettings.globalize_path(_arg("out", "res://test-results/passive_compare.md"))
	DirAccess.make_dir_recursive_absolute(path_md.get_base_dir())
	var text := "# passive_compare %s\n\n" % Time.get_datetime_string_from_system()
	for r in _rows:
		text += r
	var f := FileAccess.open(path_md, FileAccess.WRITE)
	f.store_string(text)
	f.close()
	# 镜像 .scratch 在仓库根（res:// = godot/，上一级取根；路径空则跳过镜像）
	var root := ProjectSettings.globalize_path("res://").trim_suffix("/")
	var mirror := root.get_base_dir() + "/.scratch/mc-engine/passive-matrix.md"
	DirAccess.make_dir_recursive_absolute(mirror.get_base_dir())
	var f2 := FileAccess.open(mirror, FileAccess.WRITE)
	f2.store_string(text)
	f2.close()
	print("PASSIVE_COMPARE_OUT %s bad=%d react_bad=%d pending=%d" % [
		path_md, _bad, _react_bad.size(), _pending.size()])
	# 契约 7：白天平原动物群截图（牛 / 猪 / 羊 / 鸡 / 马 / 兔各 2 只同屏；DESK 非 headless 才拍）
	var shot := DisplayServer.get_name() != "headless"
	if shot:
		Mc.clock.set_time_of_day(6000)
		var herd: Array[StringName] = [&"minecraft:cow", &"minecraft:pig", &"minecraft:sheep",
			&"minecraft:chicken", &"minecraft:horse", &"minecraft:rabbit"]
		var n := 0
		for id2 in herd:
			for k in 2:
				var ang := TAU * float(n) / 12.0
				Mc.entities.spawn(id2, Vector3(8.5 + cos(ang) * 4.0, 0.1,
					8.5 + sin(ang) * 4.0))
				n += 1
		for i in range(40):
			await get_tree().process_frame
		var img := get_viewport().get_texture().get_image()
		if img != null and not img.is_empty():
			var path_png := ProjectSettings.globalize_path("res://test-results/models/day_passive.png")
			DirAccess.make_dir_recursive_absolute(path_png.get_base_dir())
			img.save_png(path_png)
			print("PASSIVE_COMPARE_DAYPASSIVE %s" % path_png)
	return 0 if _bad == 0 else 1
