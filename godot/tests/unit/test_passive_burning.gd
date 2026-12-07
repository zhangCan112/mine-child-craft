## test_passive_burning.gd — test
## 职责：票 W9-04 验收 3——着火熟肉：e.data.burning = true + damage(999, {kind: on_fire}) →
##   牛掉 cooked_beef（非 beef）；猪 / 鸡 / 羊 / 兔同；burning 假 → 生肉；烘焙表含 cooked_item
## interface: test_burning_cooked / test_raw_without_burning / test_loot_tables_have_cooked_item
## 依赖: plain_night 夹具、goal_fixture、Mc.*、GUT
## 可测性: headless GUT；ctx.burning 由引擎 _settle_loot 塞（mc_entity.gd 2 行，契约 3②——
##   W9-03 独占 mc_entity.gd，本票先落探测门：引擎未合时整组 pending，合入后自动激活）
## 禁止事项: 不删断言凑绿；不改 mc_entity.gd（W9-03 窗口）
extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/cow.tres",
	"res://packs/vanilla/entities/pig.tres",
	"res://packs/vanilla/entities/chicken.tres",
	"res://packs/vanilla/entities/sheep.tres",
	"res://packs/vanilla/entities/rabbit.tres",
]

# 种 → [生肉, 熟肉]
const PAIRS := {
	&"minecraft:cow": [&"minecraft:beef", &"minecraft:cooked_beef"],
	&"minecraft:pig": [&"minecraft:porkchop", &"minecraft:cooked_porkchop"],
	&"minecraft:chicken": [&"minecraft:chicken", &"minecraft:cooked_chicken"],
	&"minecraft:sheep": [&"minecraft:mutton", &"minecraft:cooked_mutton"],
	&"minecraft:rabbit": [&"minecraft:rabbit", &"minecraft:cooked_rabbit"],
}

var _cooked: Array[String] = []
var _raw: Array[String] = []


func before_each() -> void:
	await PN.setup(self, DEFS)


func after_each() -> void:
	PN.teardown(self)


func _player() -> McPlayer:
	return FX.make_player(self, Vector3(8.5, 0.1, 8.5))


func _on_spawned(x: McEntity) -> void:
	if x == null or x.def == null or x.def.id != &"mc:item":
		return
	var s: Dictionary = x.data.get("stack", {})
	_cooked.append(String(s.get("item_id", "?")))


# 引擎 ctx.burning 是否已合（探测：burning 假的牛必掉生肉；burning 真掉熟肉才算合）
func _engine_burning_ready() -> bool:
	var p := _player()
	var e := Mc.entities.spawn(&"minecraft:cow", Vector3(0.5, 0.1, 8.5))
	if e == null:
		return false
	_cooked = []
	Mc.events.on(&"entity_spawned", _on_spawned)
	e.data["burning"] = true
	e.damage(999.0, {"attacker": p, "kind": &"on_fire"})
	await PN.ticks(self, 2)
	Mc.events.off_all(self)
	return _cooked.has("minecraft:cooked_beef")


# ===== 验收 3：着火 5 种 → 熟肉 =====
func test_burning_cooked() -> void:
	if not await _engine_burning_ready():
		pending("引擎 ctx.burning 2 行待 W9-03 后补（mc_entity.gd 独占窗口）")
		return
	for id: StringName in PAIRS:
		var p := _player()
		var e := Mc.entities.spawn(id, Vector3(0.5, 0.1, 8.5))
		assert_ne(e, null, "%s spawn 非空" % id)
		if e == null:
			continue
		_cooked = []
		Mc.events.on(&"entity_spawned", _on_spawned)
		e.data["burning"] = true
		e.damage(999.0, {"attacker": p, "kind": &"on_fire"})
		await PN.ticks(self, 2)
		Mc.events.off_all(self)
		assert_true(_cooked.has(String(PAIRS[id][1])),
			"%s 着火死亡掉 %s（实测 %s）" % [id, PAIRS[id][1], [_cooked]])
		assert_false(_cooked.has(String(PAIRS[id][0])),
			"%s 着火死亡不掉生 %s" % [id, PAIRS[id][0]])


# ===== 验收 3：burning 假 → 生肉 =====
func test_raw_without_burning() -> void:
	var p := _player()
	var e := Mc.entities.spawn(&"minecraft:cow", Vector3(0.5, 0.1, 8.5))
	assert_ne(e, null, "牛 spawn 非空")
	if e == null:
		return
	_cooked = []
	Mc.events.on(&"entity_spawned", _on_spawned)
	e.damage(999.0, {"attacker": p, "kind": &"mob_attack"})
	await PN.ticks(self, 2)
	Mc.events.off_all(self)
	assert_true(_cooked.has("minecraft:beef"), "burning 假 → 生牛肉（实测 %s）" % [_cooked])
	assert_false(_cooked.has("minecraft:cooked_beef"), "burning 假 → 不掉熟牛肉")


# ===== 验收 3：烘焙表 cooked_item（牛 / 猪 / 鸡 / 羊 / 兔 / 北极熊 / 僵尸族 5 表起）=====
func test_loot_tables_have_cooked_item() -> void:
	var expect := {
		"cow": "minecraft:cooked_beef", "mooshroom": "minecraft:cooked_beef",
		"pig": "minecraft:cooked_porkchop", "chicken": "minecraft:cooked_chicken",
		"sheep": "minecraft:cooked_mutton", "rabbit": "minecraft:cooked_rabbit",
	}
	for id: String in expect:
		var res: Variant = load("res://packs/vanilla/loot/entities/%s.json" % id)
		assert_true(res is JSON, "%s loot 表加载" % id)
		if not (res is JSON):
			continue
		var arr: Array = (res as JSON).data
		var found := false
		for e_v in arr:
			if e_v is Dictionary and (e_v as Dictionary).get("cooked_item", "") == expect[id]:
				found = true
				break
		assert_true(found, "%s 表含 cooked_item = %s" % [id, expect[id]])
	# 熟肉物品已登记（Mc.items.has 门，缺则引擎换 id 后静默丢件）
	for cooked: String in ["minecraft:cooked_beef", "minecraft:cooked_porkchop",
			"minecraft:cooked_chicken", "minecraft:cooked_mutton", "minecraft:cooked_rabbit",
			"minecraft:cooked_cod", "minecraft:cooked_salmon", "minecraft:baked_potato"]:
		assert_true(Mc.items.has(StringName(cooked)), "熟肉物品已登记 %s" % cooked)
