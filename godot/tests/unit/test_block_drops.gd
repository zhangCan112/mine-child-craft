## test_block_drops.gd — test
## 职责：W2-04 掉落分布用例（票验收 5）——橡树叶 10⁴：树苗 5% / 木棍 2% / 苹果 0.5%（±2pp）；
##   砂砾燧石 10% ±2%；煤矿木镐 → 煤 + xp[0,2]、徒手无；钻镐钻矿 → 钻石 + xp[3,7]
## interface: test_*（GUT）；直调 block_drops / xp_reward 钩子（纯函数，不 spawn）
## 依赖: Mc 门面、vanilla 包（loot/blocks.json）、GUT
## 可测性: headless GUT（godot-headless.test.js 包装）
extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const VANILLA := "res://packs/vanilla"
const N := 10000

var _state: Dictionary = {}


func before_each() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)


func after_each() -> void:
	Mc.events.off_all(self)
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")


func _st(id: StringName) -> McBlockState:
	return Mc.blocks.state(id)


func _tool(id: StringName) -> McStack:
	var s := McStack.new()
	s.item_id = id
	s.count = 1
	return s


# 直调 block_drops 钩子 n 次，按 item_id 计次数 / 计总数
func _sample(id: StringName, tool: McStack, n: int) -> Dictionary:
	var cb := Mc.hooks.get_hook(&"block_drops")
	assert_true(cb.is_valid(), "block_drops 钩子已注册")
	var counts: Dictionary = {}
	var totals: Dictionary = {}
	for i in range(n):
		for d_v in cb.call(_st(id), tool, &"player_break"):
			var d: McStack = d_v
			counts[d.item_id] = int(counts.get(d.item_id, 0)) + 1
			totals[d.item_id] = int(totals.get(d.item_id, 0)) + d.count
	return {"counts": counts, "totals": totals}


func _pct(res: Dictionary, id: StringName) -> float:
	return 100.0 * float(int((res["counts"] as Dictionary).get(id, 0))) / float(N)


# ① 橡树叶 10⁴：树苗 5% / 木棍 2% / 苹果 0.5%（各 ±2pp）
func test_oak_leaves_distribution() -> void:
	var res := _sample(&"minecraft:oak_leaves", McStack.new(), N)
	assert_almost_eq(_pct(res, &"minecraft:oak_sapling"), 5.0, 2.0, "树苗 5% ±2pp")
	assert_almost_eq(_pct(res, &"minecraft:stick"), 2.0, 2.0, "木棍 2% ±2pp")
	assert_almost_eq(_pct(res, &"minecraft:apple"), 0.5, 2.0, "苹果 0.5% ±2pp")
	# 木棍每次 1-2 根：总数 ≥ 次数
	assert_true(int((res["totals"] as Dictionary).get(&"minecraft:stick", 0))
		>= int((res["counts"] as Dictionary).get(&"minecraft:stick", 0)), "木棍 1-2 根")


# ② 砂砾：燧石 10% ±2pp（互斥池），其余砂砾
func test_gravel_flint() -> void:
	var res := _sample(&"minecraft:gravel", McStack.new(), N)
	assert_almost_eq(_pct(res, &"minecraft:flint"), 10.0, 2.0, "燧石 10% ±2pp")
	# 互斥：燧石 + 砂砾 ≈ 100%
	var total := _pct(res, &"minecraft:flint") + _pct(res, &"minecraft:gravel")
	assert_almost_eq(total, 100.0, 2.0, "燧石/砂砾互斥合计 100%")


# ③ 煤矿：木镐 → 煤 ×1 且 xp ∈ [0,2]；徒手 → 无掉落
func test_coal_ore() -> void:
	var res := _sample(&"minecraft:coal_ore", _tool(&"minecraft:wooden_pickaxe"), 500)
	assert_eq(int((res["counts"] as Dictionary).get(&"minecraft:coal", 0)), 500, "煤 ×1 / 次")
	var totals: Dictionary = res["totals"]
	assert_eq(int(totals.get(&"minecraft:coal", 0)), 500, "每次恰 1 根煤")
	var hand := _sample(&"minecraft:coal_ore", McStack.new(), 100)
	assert_true((hand["counts"] as Dictionary).is_empty(), "徒手煤矿 → 无掉落")
	var xcb := Mc.hooks.get_hook(&"xp_reward")
	for i in range(200):
		var xp := int(xcb.call({"block": Vector3i.ZERO, "state": _st(&"minecraft:coal_ore")}, {}))
		assert_true(xp >= 0 and xp <= 2, "煤矿 xp ∈ [0,2]")
	# 铁镐（tier1）也满足 coal（needs 无 → tier 0 即可）
	var iron := _sample(&"minecraft:coal_ore", _tool(&"minecraft:iron_pickaxe"), 50)
	assert_eq(int((iron["counts"] as Dictionary).get(&"minecraft:coal", 0)), 50, "铁镐挖煤同样掉落")


# ④ 钻矿：钻镐 → 钻石 + xp ∈ [3,7]；石镐（tier1 < 2）→ 无掉落
func test_diamond_ore() -> void:
	var res := _sample(&"minecraft:diamond_ore", _tool(&"minecraft:diamond_pickaxe"), 500)
	assert_eq(int((res["counts"] as Dictionary).get(&"minecraft:diamond", 0)), 500, "钻镐 → 钻石")
	var stone_res := _sample(&"minecraft:diamond_ore", _tool(&"minecraft:stone_pickaxe"), 100)
	assert_true((stone_res["counts"] as Dictionary).is_empty(), "石镐 tier 1 < 需求 2 → 无掉落")
	var xcb := Mc.hooks.get_hook(&"xp_reward")
	for i in range(200):
		var xp := int(xcb.call({"block": Vector3i.ZERO, "state": _st(&"minecraft:diamond_ore")}, {}))
		assert_true(xp >= 3 and xp <= 7, "钻矿 xp ∈ [3,7]")


# ⑤ 表缺 → [自身物品]；石需镐（木镐 → 圆石）
func test_self_fallback_and_stone() -> void:
	var cb := Mc.hooks.get_hook(&"block_drops")
	var dirt: Array = cb.call(_st(&"minecraft:dirt"), McStack.new(), &"player_break")
	assert_eq(dirt.size(), 1, "表缺 → 自身物品")
	assert_eq((dirt[0] as McStack).item_id, &"minecraft:dirt", "泥土掉泥土")
	var stone := _sample(&"minecraft:stone", _tool(&"minecraft:wooden_pickaxe"), 200)
	assert_eq(int((stone["counts"] as Dictionary).get(&"minecraft:cobblestone", 0)), 200,
		"木镐挖石 → 圆石")
	var hand_stone := _sample(&"minecraft:stone", McStack.new(), 50)
	assert_true((hand_stone["counts"] as Dictionary).is_empty(), "徒手挖石 → 无掉落")
	# 未注册物品的自维护方块 → 空（引擎 _default_drops 同口径）
	var none: Array = cb.call(_st(&"minecraft:bedrock"), _tool(&"minecraft:diamond_pickaxe"), &"player_break")
	assert_true(none.is_empty(), "基岩无掉落")
