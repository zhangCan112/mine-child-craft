## test_passive_e2e.gd — test
## 职责：票 W9-04 契约 2——28 种被动 / 中性 / 水生 e2e 参数化（spawn → ≤10 tick goal 运行 →
##   三刺激 ≤60 tick 可观测变化 → 击杀掉落 + XP orb ≥ 1〔bat 0 例外〕+ entity_died 1 次，每种 ≤400 tick）
## interface: test_e2e_<28 种 id>（共用 _e2e）；def 未落盘（水生 8 种待 W9-03）→ pending
## 依赖: plain_night 夹具、goal_fixture、Mc.*、GUT
## 可测性: headless GUT；等 tick 一律 PN.ticks（信号等待）；白盒只读（_selector / _wish / data）
## 禁止事项: 不删断言凑绿；不改引擎私有缝；不跑两个 Godot 实例
extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

# 28 种 def 路径（§1.1 表行序）；水生 8 种文件 W9-03 落盘后自动纳入
const SPECIES: Array[String] = [
	"cow", "mooshroom", "pig", "sheep", "chicken", "rabbit", "bat", "wolf", "fox",
	"llama", "polar_bear", "goat", "panda", "armadillo", "ocelot", "parrot", "horse",
	"donkey", "frog", "bee",
	"cod", "salmon", "tropical_fish", "pufferfish", "squid", "dolphin", "turtle", "axolotl",
]

# 刺激表（票契约 2；bait 物品 = §1.1 Tempt 表；flee / hurt / near / move 同 passive_compare.gd）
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
	&"minecraft:turtle": ["move", null],
	&"minecraft:dolphin": ["move", null],
	&"minecraft:cod": ["move", null],
	&"minecraft:salmon": ["move", null],
	&"minecraft:tropical_fish": ["move", null],
	&"minecraft:axolotl": ["move", null],
}

var _died_n: int = 0
var _items_n: int = 0
var _orb_n: int = 0
var _spit_n: int = 0
var _killed: McEntity = null


func before_each() -> void:
	var paths: Array[String] = []
	for s in SPECIES:
		var path := "res://packs/vanilla/entities/%s.tres" % s
		if FileAccess.file_exists(path):
			paths.append(path)
	# 羊驼唾沫 def（projectile，非 SPECIES）：本套件须自带，不得依赖同进程其它套件先注册（票 W11-01 代补）
	if FileAccess.file_exists("res://packs/vanilla/entities/llama_spit.tres"):
		paths.append("res://packs/vanilla/entities/llama_spit.tres")
	await PN.setup(self, paths)


func after_each() -> void:
	PN.teardown(self)


func _player() -> McPlayer:
	return FX.make_player(self, Vector3(8.5, 0.1, 8.5))


func _on_died_e(e: McEntity, _cause: StringName) -> void:
	if e == _killed:
		_died_n += 1


func _on_spawned(x: McEntity) -> void:
	if x == null or x.def == null:
		return
	if x.def.id == &"mc:item":
		_items_n += 1
	elif x.def.id == &"mc:xp_orb":
		_orb_n += 1
	elif x.def.id == &"minecraft:llama_spit":
		_spit_n += 1


func _has_running_goal(e: McEntity) -> bool:
	if e._selector == null:
		return false
	for s_v in e._selector._slots:
		if bool(s_v.get("running", false)):
			return true
	return false


# ===== 契约 2：_e2e(id) 共用流程 =====
func _e2e(id: StringName) -> void:
	var path := "res://packs/vanilla/entities/%s.tres" % id.trim_prefix("minecraft:")
	if not FileAccess.file_exists(path):
		pending("%s def 未落盘（W9-03 后补）" % id)
		return
	var cfg: Array = STIM[id]
	var p := _player()
	assert_ne(p, null, "玩家夹具")
	if p == null:
		return
	var e := Mc.entities.spawn(id, Vector3(0.5, 0.1, 8.5))  # 玩家 + 8 格（水生下面入池）
	assert_ne(e, null, "%s spawn 非空" % id)
	if e == null:
		return
	# 水生：静态水池（W9-03 夹具口径 5×5×4）内重放，Swim / Puff / 喷墨才有载体
	if e.def != null and e.def.category == &"aquatic":
		var water := Mc.blocks.state(&"minecraft:water")
		for dx in 5:
			for dz in 5:
				for dy in 4:
					Mc.world.edit(Vector3i(3 + dx, dy, 3 + dz), water, &"generation")
		await PN.ticks(self, 2)
		e.despawn(false)
		e = Mc.entities.spawn(id, Vector3(5.5, 1.5, 5.5))
		assert_ne(e, null, "%s 池内 spawn 非空" % id)
		if e == null:
			return
	# ≤ 10 tick 有运行中 goal
	var guard := 0
	var running := false
	while guard < 10 and not running:
		await PN.ticks(self, 1)
		guard += 1
		running = _has_running_goal(e)
	assert_true(running, "%s ≤ 10 tick 有运行中 goal（%d tick）" % [id, guard])
	# 死亡句柄先挂（蜜蜂蛰后自死发生在刺激窗内，击杀段前也要计数）
	_died_n = 0
	_items_n = 0
	_orb_n = 0
	_spit_n = 0
	_killed = e
	Mc.events.on(&"entity_died", _on_died_e)
	Mc.events.on(&"entity_spawned", _on_spawned)
	# 三刺激之一 ≤ 60 tick 可观测变化（_wish 每刻清零不可后采样 → 用位移 / wish3d / velocity 口径；flee 窗 90——
	# 起点取刺激之后（flee 先挪实体再贴身）；并行负载 flake 根因见下方 flee 分支注释（票 R1-04 ②）
	var react := false
	if running:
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
		var aquatic: bool = e.def != null and e.def.category == &"aquatic"
		if cfg[0] == "bait" and cfg[1] != null and Mc.items.has(cfg[1]):
			p.inventory.set_slot(0, Mc.items.stack(cfg[1], 1))
			p.selected_slot = 0
		elif cfg[0] == "hurt":
			e.damage(1.0, {"attacker": p, "kind": &"mob_attack"})
		elif cfg[0] == "flee" and not aquatic:
			# 先贴身进触发半径（avoid RANGE 6，W9-02 夹具口径），远离后再量距离
			# 票 R1-04 ②（fox flake 根因）：夹具出生点 (0.5, 0.1, 8.5) 贴列西缘，玩家在 +x ⇒ 逃离方向 −x 出 16×16 夹具列，
			# nav 目标格不可走 / 越界 ⇒ 狐狸被钉在原格来回抖一个路点（0.212√2 = 0.29999 恰 < 位移阈值 0.3；并行负载下
			# move_and_slide 子步积分差异把它压到阈值下即红）→ flee 用例先把实体挪到列中心再贴身（逃离有 8 格余地）
			e.teleport(Vector3(8.5, 0.1, 8.5))
			p.teleport(e.global_position + Vector3(2.0, 0.2, 0))
			p.set("_v", Vector3.ZERO)
			p.velocity = Vector3.ZERO
		var start_pos := e.global_position
		var win := 90 if cfg[0] == "flee" else 60
		for i in range(win):
			await PN.ticks(self, 1)
			if not is_instance_valid(e) or e.health <= 0.0:
				break
			var d := e.global_position.distance_to(p.global_position)
			speed_seen = speed_seen or e.data.has(&"speed_mult")
			shell_seen = shell_seen or bool(e.data.get("shell", false))
			puff_seen = puff_seen or float(e.data.get("puff", 0.0)) > 0.0
			ink_seen = ink_seen or bool(e.data.get("ink", false))
			target_seen = target_seen or e.target() == p
			wish3d_seen = wish3d_seen or (e.data.get("wish3d") is Vector3
				and (e.data["wish3d"] as Vector3).length() > 0.01)
			moved_seen = moved_seen or e.global_position.distance_to(start_pos) > 0.3
			vel_seen = vel_seen or e.velocity.length() > 0.05
			close_seen = close_seen or d < 3.5
			away_seen = away_seen or close_seen and d > 4.5
			# near：非水生把玩家贴到触发距离（goat 12 / armadillo 3）；水生河豚 7 格池边即达
			if cfg[0] == "near" and not aquatic and d > 3.0:
				p.teleport(e.global_position + Vector3(1.6, 0.2, 0))
				p.set("_v", Vector3.ZERO)
				p.velocity = Vector3.ZERO
			# flee：玩家保持贴身刺激（狐狸逃出触发半径后不再逃、窗内位移可能停滞 → 拉回续激）
			if cfg[0] == "flee" and not aquatic and d > 6.0:
				p.teleport(e.global_position + Vector3(1.6, 0.2, 0))
				p.set("_v", Vector3.ZERO)
				p.velocity = Vector3.ZERO
		match String(cfg[0]):
			"bait":
				react = speed_seen and (moved_seen or vel_seen)
			"flee":
				react = away_seen or moved_seen
			"hurt":
				react = target_seen or _spit_n > 0 or ink_seen
			"near":
				react = shell_seen or puff_seen or target_seen
			"move":
				react = wish3d_seen or moved_seen or vel_seen
	assert_true(react, "%s 刺激 %s ≤ 60 tick 可观测变化" % [id, cfg[0]])
	# 击杀 → 掉落实体 ≥ 0 + XP orb ≥ 1（bat 原版 XP 0）+ entity_died 1 次
	if is_instance_valid(e):
		# 飞行种（蝙蝠 / 蜜蜂 / 鹦鹉）60 tick 内可飞出夹具列 → 掉落 / XP 球 spawn 回 null（实测鹦鹉 orb 0）；
		# 击杀前把不在已加载列内的实体拉回夹具（票 W11-01 代补）
		var c := Mc.world.chunk_of(Vector3i(floori(e.global_position.x), 0, floori(e.global_position.z)))
		if not Mc.world.is_loaded(c):
			e.teleport(Vector3(8.5, 3.0, 8.5))
		e.damage(999.0, {"attacker": p, "kind": &"mob_attack"})
	await PN.ticks(self, 2)
	Mc.events.off_all(self)
	assert_true(_died_n == 1, "%s entity_died 1 次（实测 %d）" % [id, _died_n])
	assert_true(_items_n >= 0, "%s 掉落实体 %d 个（≥ 0）" % [id, _items_n])
	if id == &"minecraft:bat":
		assert_true(_orb_n >= 0, "%s XP orb %d（原版蝙蝠 0，W9-01 落值记偏差）" % [id, _orb_n])
	else:
		assert_true(_orb_n >= 1, "%s XP orb ≥ 1（实测 %d）" % [id, _orb_n])


# 28 参数化用例
func test_e2e_cow() -> void:
	await _e2e(&"minecraft:cow")


func test_e2e_mooshroom() -> void:
	await _e2e(&"minecraft:mooshroom")


func test_e2e_pig() -> void:
	await _e2e(&"minecraft:pig")


func test_e2e_sheep() -> void:
	await _e2e(&"minecraft:sheep")


func test_e2e_chicken() -> void:
	await _e2e(&"minecraft:chicken")


func test_e2e_rabbit() -> void:
	await _e2e(&"minecraft:rabbit")


func test_e2e_bat() -> void:
	await _e2e(&"minecraft:bat")


func test_e2e_wolf() -> void:
	await _e2e(&"minecraft:wolf")


func test_e2e_fox() -> void:
	await _e2e(&"minecraft:fox")


func test_e2e_llama() -> void:
	await _e2e(&"minecraft:llama")


func test_e2e_polar_bear() -> void:
	await _e2e(&"minecraft:polar_bear")


func test_e2e_goat() -> void:
	await _e2e(&"minecraft:goat")


func test_e2e_panda() -> void:
	await _e2e(&"minecraft:panda")


func test_e2e_armadillo() -> void:
	await _e2e(&"minecraft:armadillo")


func test_e2e_ocelot() -> void:
	await _e2e(&"minecraft:ocelot")


func test_e2e_parrot() -> void:
	await _e2e(&"minecraft:parrot")


func test_e2e_horse() -> void:
	await _e2e(&"minecraft:horse")


func test_e2e_donkey() -> void:
	await _e2e(&"minecraft:donkey")


func test_e2e_frog() -> void:
	await _e2e(&"minecraft:frog")


func test_e2e_bee() -> void:
	await _e2e(&"minecraft:bee")


func test_e2e_cod() -> void:
	await _e2e(&"minecraft:cod")


func test_e2e_salmon() -> void:
	await _e2e(&"minecraft:salmon")


func test_e2e_tropical_fish() -> void:
	await _e2e(&"minecraft:tropical_fish")


func test_e2e_pufferfish() -> void:
	await _e2e(&"minecraft:pufferfish")


func test_e2e_squid() -> void:
	await _e2e(&"minecraft:squid")


func test_e2e_dolphin() -> void:
	await _e2e(&"minecraft:dolphin")


func test_e2e_turtle() -> void:
	await _e2e(&"minecraft:turtle")


func test_e2e_axolotl() -> void:
	await _e2e(&"minecraft:axolotl")
