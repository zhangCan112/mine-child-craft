extends GutTest

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Enchant := preload("res://mc_engine/internal/enchant_engine.gd")
const _Anvil := preload("res://mc_engine/internal/anvil_grindstone.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const _FULL_DEFS := {
	"sharpness": {"max_level": 5, "weight": 10, "applies_to": ["sword", "axe"], "conflicts": ["smite"]},
	"smite": {"max_level": 5, "weight": 5, "applies_to": ["sword", "axe"], "conflicts": ["sharpness"]},
	"knockback": {"max_level": 2, "weight": 5, "applies_to": ["sword"], "conflicts": []},
	"fire_aspect": {"max_level": 2, "weight": 2, "applies_to": ["sword"], "conflicts": []},
	"looting": {"max_level": 3, "weight": 2, "applies_to": ["sword"], "conflicts": []},
	"efficiency": {"max_level": 5, "weight": 10, "applies_to": ["pickaxe", "axe", "shovel"], "conflicts": []},
	"silk_touch": {"max_level": 1, "weight": 1, "applies_to": ["pickaxe", "axe", "shovel"], "conflicts": ["fortune"]},
	"fortune": {"max_level": 3, "weight": 2, "applies_to": ["pickaxe", "axe", "shovel"], "conflicts": ["silk_touch"]},
	"unbreaking": {"max_level": 3, "weight": 5,
		"applies_to": ["sword", "pickaxe", "axe", "shovel", "bow", "armor", "shield"], "conflicts": []},
	"mending": {"max_level": 1, "weight": 2,
		"applies_to": ["sword", "pickaxe", "axe", "shovel", "bow", "armor", "shield"], "conflicts": ["infinity"]},
	"infinity": {"max_level": 1, "weight": 1, "applies_to": ["bow"], "conflicts": ["mending"]},
}

const _SOLO_DEFS := {
	"sharpness": {"max_level": 5, "weight": 10, "applies_to": ["sword"], "conflicts": []},
}

const _COST_RULES := {"enchant_cost_base": 1, "anvil_rename_cost": 1, "anvil_max_cost": 40}

var _pl: McPlayer = null
var _rule_handle: int = -1

func before_each() -> void:
	_WorldReset.reset_all(self)
	assert_true(Mc.packs.load("res://packs/vanilla"), "vanilla 载入")
	_pl = McPlayer.new()
	_pl.set("_xp_level", 30)

func after_each() -> void:
	if _rule_handle >= 0:
		Mc.hooks.reset(_rule_handle)
		_rule_handle = -1
	if _pl != null:
		_pl.free()
		_pl = null
	_WorldReset.reset_all(self)

func _use_defs(defs: Dictionary) -> void:
	if _rule_handle >= 0:
		Mc.hooks.reset(_rule_handle)
		_rule_handle = -1
	var rules := _COST_RULES.duplicate()
	rules["enchant_defs"] = defs
	_rule_handle = Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		if rules.has(String(name)):
			return rules[String(name)]
		return d)

func test_vanilla_rules_feed_engine() -> void:
	assert_eq(int(_Rule.value(&"enchant_cost_base")), 1, "vanilla 成本基数 1")
	assert_eq(int(_Rule.value(&"anvil_rename_cost")), 1, "vanilla 重命名成本 1")
	assert_eq(int(_Rule.value(&"anvil_max_cost")), 40, "vanilla 铁砧上限 40")
	var table := _Enchant.defs()
	assert_true(table.has(&"sharpness"), "vanilla enchant_defs 含 sharpness")
	assert_eq(int((table[&"sharpness"] as Dictionary).get("max_level", 0)), 5, "sharpness 上限 5 级")
	assert_false(_Enchant.is_curse(table, &"sharpness"), "vanilla 无诅咒附魔条目 → 非诅咒")

func test_level_of_and_can_apply() -> void:
	_use_defs(_FULL_DEFS)
	var sword := Mc.items.stack(&"minecraft:wooden_sword", 1, {"enchants": {"sharpness": 2}})
	assert_eq(_Enchant.level_of(sword, &"sharpness"), 2, "level_of 读出已附魔级")
	assert_eq(_Enchant.level_of(sword, &"looting"), 0, "未附魔 → 0")
	assert_true(_Enchant.can_apply(sword, &"knockback"), "同类别且无互斥可附")
	assert_false(_Enchant.can_apply(sword, &"smite"), "sharpness 与 smite 互斥拒绝")
	assert_false(_Enchant.can_apply(sword, &"efficiency"), "剑不收镐类附魔")
	var pick := Mc.items.stack(&"minecraft:wooden_pickaxe", 1, {"enchants": {"silk_touch": 1}})
	assert_false(_Enchant.can_apply(pick, &"fortune"), "silk_touch 与 fortune 互斥拒绝")
	assert_true(_Enchant.can_apply(pick, &"efficiency"), "镐同类别可附")
	var stick := Mc.items.stack(&"minecraft:stick", 1)
	assert_false(_Enchant.can_apply(stick, &"sharpness"), "无类别物品不可附")
	assert_eq(_Enchant.category_of(stick), "", "stick 无 tool.type → 空类别")

func test_offers_three_slots_and_bookshelf_scaling() -> void:
	_use_defs(_FULL_DEFS)
	var sword := Mc.items.stack(&"minecraft:wooden_sword", 1)
	var low := _Enchant.offers(sword, 0, 4242)
	var high := _Enchant.offers(sword, 15, 4242)
	assert_eq(low.size(), 3, "低书架也给满三档预览")
	assert_eq(high.size(), 3, "15 书架三档预览")
	for i in 3:
		assert_gt(int(high[i]["cost"]), int(low[i]["cost"]), "档 %d：15 书架成本更高" % i)
		assert_eq(int(low[i]["lapis"]), i + 1, "档 %d 青金石 = 档位 + 1" % i)
	assert_eq(int((low[0]["enchants"] as Dictionary).size()), 1, "低档单附魔")
	assert_eq(int((high[2]["enchants"] as Dictionary).size()), 2, "15 书架高档双附魔")
	for i in 3:
		assert_eq(int((low[i]["enchants"] as Dictionary).size()), 1, "0 书架档 %d 无双附魔" % i)
	var again := _Enchant.offers(sword, 15, 4242)
	for i in 3:
		assert_eq(int(again[i]["cost"]), int(high[i]["cost"]), "同种子档 %d 成本一致" % i)
		assert_eq(again[i]["enchants"], high[i]["enchants"], "同种子档 %d 附魔一致" % i)
	assert_eq(int(high[2]["lapis"]), 3, "高档青金石 = 3")
	assert_gt(int(high[2]["cost"]), 0, "预览成本为正（可作扣级门）")

func test_offers_levels_scale_with_bookshelves() -> void:
	_use_defs(_SOLO_DEFS)
	var sword := Mc.items.stack(&"minecraft:wooden_sword", 1)
	var low := _Enchant.offers(sword, 0, 77)
	var high := _Enchant.offers(sword, 15, 77)
	for i in 3:
		var le: Dictionary = low[i]["enchants"]
		var he: Dictionary = high[i]["enchants"]
		for k_v: Variant in le.keys():
			assert_eq(int(le[k_v]), 1 + i, "0 书架档 %d 附魔级 = %d" % [i, 1 + i])
		for k_v: Variant in he.keys():
			assert_gt(int(he[k_v]), int(le.get(k_v, 0)), "15 书架档 %d 附魔级更高" % i)
	assert_eq(int((high[2]["enchants"] as Dictionary).get("sharpness", 0)), 5, "高档钳到 max_level 5")

func test_apply_offer_checks_level_and_writes_enchants() -> void:
	_use_defs(_FULL_DEFS)
	var sword := Mc.items.stack(&"minecraft:wooden_sword", 1)
	var offer := {"cost": 5, "lapis": 1, "enchants": {"sharpness": 3}}
	_pl.set("_xp_level", 30)
	var res := _Enchant.apply_offer(_pl, sword, offer)
	assert_true(bool(res["ok"]), "30 级付得起 5 级 → ok")
	var out: McStack = res["result"]
	assert_eq(int((out.data.get("enchants", {}) as Dictionary).get("sharpness", 0)), 3,
		"结果栈写入 data.enchants")
	assert_eq(int(res["cost_levels"]), 5, "返回 cost_levels 供调用方扣级")
	assert_eq(_pl.xp_level, 30, "引擎不越权写玩家经验（无公开扣级 API，T8）")
	_pl.set("_xp_level", 2)
	var denied := _Enchant.apply_offer(_pl, sword, offer)
	assert_false(bool(denied["ok"]), "2 级付不起 5 级 → 拒绝")
	assert_eq(int(denied["cost_levels"]), 5, "拒绝时仍报成本")
	assert_null(denied["result"], "拒绝不产结果栈")
	var conflict := _Enchant.apply_offer(_pl, sword,
		{"cost": 1, "lapis": 1, "enchants": {"sharpness": 1, "smite": 1}})
	var cout: McStack = conflict["result"]
	assert_eq(int((cout.data.get("enchants", {}) as Dictionary).size()), 1,
		"互斥组合只收无冲突一方")
	assert_false(bool(_Enchant.apply_offer(_pl, sword, {})["ok"]), "空 offer 拒绝")

func test_unbreaking_lowers_durability_consumption() -> void:
	var plain := Mc.items.stack(&"minecraft:wooden_sword", 1)
	var enchanted := Mc.items.stack(&"minecraft:wooden_sword", 1,
		{"enchants": {"unbreaking": 3}})
	var rng_a := RandomNumberGenerator.new()
	rng_a.seed = 2026
	var consume_plain := 0
	var consume_ench := 0
	for i in 200:
		if _Enchant.should_consume_durability(plain, rng_a):
			consume_plain += 1
		if _Enchant.should_consume_durability(enchanted, rng_a):
			consume_ench += 1
	assert_eq(consume_plain, 200, "白板 200 次全消耗")
	assert_gt(consume_ench, 0, "unbreaking 3 仍有消耗样本（概率 1/(L+1)）")
	assert_lt(consume_ench, 100, "消耗率约 25% 显著低于白板（样本区间）")

func test_anvil_merge_repairs_durability_and_levels() -> void:
	_use_defs(_FULL_DEFS)
	var left := Mc.items.stack(&"minecraft:wooden_sword", 1,
		{"enchants": {"sharpness": 2}, "damage": 40})
	var right := Mc.items.stack(&"minecraft:wooden_sword", 1,
		{"enchants": {"sharpness": 2}, "damage": 30})
	var pre := _Anvil.anvil_preview(left, right)
	assert_true(bool(pre["ok"]), "双剑合并可用")
	assert_eq(int(pre["cost"]), 5, "成本 = 升级 3 + 修复 2（无先工惩罚）")
	assert_false(bool(pre["too_expensive"]), "成本 5 未超上限")
	var out: McStack = pre["result"]
	assert_eq(int((out.data.get("enchants", {}) as Dictionary).get("sharpness", 0)), 3,
		"同级合并升一级 → sharpness 3")
	assert_eq(int(out.data.get("damage", 0)), 4, "剩余耐久 19+29+7 → damage 4")
	assert_eq(int(out.data.get("prior_work_cost", 0)), 1, "先工计数落 1")
	assert_eq(int(left.data.get("damage", 0)), 40, "预览不改左栈")
	assert_eq(int(right.data.get("damage", 0)), 30, "预览不改右栈")
	var up := _Anvil.anvil_preview(
		Mc.items.stack(&"minecraft:wooden_sword", 1, {"enchants": {"sharpness": 3}}),
		Mc.items.stack(&"minecraft:wooden_sword", 1, {"enchants": {"sharpness": 1}}))
	assert_eq(int(((up["result"] as McStack).data.get("enchants", {}) as Dictionary)
		.get("sharpness", 0)), 3, "不同级取高者不降级")

func test_anvil_merge_at_max_level_stays_capped() -> void:
	_use_defs(_FULL_DEFS)
	var left := Mc.items.stack(&"minecraft:wooden_sword", 1, {"enchants": {"sharpness": 5}})
	var right := Mc.items.stack(&"minecraft:wooden_sword", 1, {"enchants": {"sharpness": 5}})
	var pre := _Anvil.anvil_preview(left, right)
	assert_true(bool(pre["ok"]), "两件满级合并可用")
	assert_eq(int(((pre["result"] as McStack).data.get("enchants", {}) as Dictionary)
		.get("sharpness", 0)), 5, "同级且已满级 → 停在上限 5，不升到 6")
	assert_eq(int(pre["cost"]), 5, "成本按结果级 5 算")
	var book := _Anvil.anvil_preview(left,
		Mc.items.stack(&"minecraft:stick", 1, {"stored_enchants": {"sharpness": 5}}))
	assert_eq(int(((book["result"] as McStack).data.get("enchants", {}) as Dictionary)
		.get("sharpness", 0)), 5, "附魔书同理：满级 + 满级停在 5")

func test_anvil_rename_and_book_transfer() -> void:
	_use_defs(_FULL_DEFS)
	var sword := Mc.items.stack(&"minecraft:wooden_sword", 1)
	var pre := _Anvil.anvil_preview(sword, null, "真理之剑")
	assert_true(bool(pre["ok"]), "仅重命名可用")
	assert_eq(int(pre["cost"]), 1, "重命名成本 = anvil_rename_cost")
	assert_eq(String((pre["result"] as McStack).data.get("custom_name", "")), "真理之剑",
		"写入 data.custom_name")
	var book := Mc.items.stack(&"minecraft:stick", 1, {"stored_enchants": {"sharpness": 4}})
	var pre2 := _Anvil.anvil_preview(sword, book)
	assert_true(bool(pre2["ok"]), "附魔书转移可用")
	assert_eq(int(pre2["cost"]), 4, "书成本 = 附魔级 4 × 基数 1")
	var out2: McStack = pre2["result"]
	assert_eq(int((out2.data.get("enchants", {}) as Dictionary).get("sharpness", 0)), 4,
		"书附魔转移到目标武器")
	var wrong := _Anvil.anvil_preview(sword,
		Mc.items.stack(&"minecraft:stick", 1, {"stored_enchants": {"efficiency": 3}}))
	assert_false(bool(wrong["ok"]), "剑拒收镐类附魔书")
	var noop := _Anvil.anvil_preview(sword, null)
	assert_false(bool(noop["ok"]), "无名无右栈 → 无操作拒绝")

func test_anvil_too_expensive_and_apply_gate() -> void:
	_use_defs(_FULL_DEFS)
	var left := Mc.items.stack(&"minecraft:wooden_sword", 1,
		{"enchants": {"sharpness": 2}, "prior_work_cost": 6})
	var right := Mc.items.stack(&"minecraft:wooden_sword", 1, {"enchants": {"sharpness": 2}})
	var pre := _Anvil.anvil_preview(left, right)
	assert_eq(int(pre["cost"]), 66, "升级 3 + 先工惩罚 63（2^6 - 1）")
	assert_true(bool(pre["too_expensive"]), "超 anvil_max_cost → too_expensive")
	assert_false(bool(pre["ok"]), "超限不可执行")
	_pl.set("_xp_level", 30)
	var ok_res := _Anvil.anvil_apply(_pl,
		Mc.items.stack(&"minecraft:wooden_sword", 1, {"enchants": {"sharpness": 2}}),
		Mc.items.stack(&"minecraft:wooden_sword", 1, {"enchants": {"sharpness": 2}}))
	assert_true(bool(ok_res["ok"]), "30 级可付合并成本")
	assert_eq(int(ok_res["cost_levels"]), 3, "apply 返回级数 3")
	_pl.set("_xp_level", 2)
	var poor := _Anvil.anvil_apply(_pl,
		Mc.items.stack(&"minecraft:wooden_sword", 1, {"enchants": {"sharpness": 2}}),
		Mc.items.stack(&"minecraft:wooden_sword", 1, {"enchants": {"sharpness": 2}}))
	assert_false(bool(poor["ok"]), "2 级付不起 3 级")
	assert_eq(int(poor["cost_levels"]), 3, "拒绝时仍报级数")
	assert_null(poor["result"], "拒绝不产结果栈")

func test_grindstone_disenchant_and_pair_merge() -> void:
	_use_defs(_FULL_DEFS)
	var sword := Mc.items.stack(&"minecraft:wooden_sword", 1,
		{"enchants": {"sharpness": 3, "unbreaking": 2}, "damage": 10})
	var pre := _Anvil.grindstone_preview(sword, null)
	assert_true(bool(pre["ok"]), "单件祛魔可用")
	assert_eq(int(pre["xp"]), 5, "返还 XP = 附魔级之和 3+2")
	var out: McStack = pre["result"]
	assert_false(out.data.has("enchants"), "非诅咒附魔清除")
	assert_eq(int(out.data.get("damage", 0)), 10, "单件耐久不变")
	var pick_a := Mc.items.stack(&"minecraft:wooden_pickaxe", 1,
		{"enchants": {"efficiency": 3}, "damage": 40})
	var pick_b := Mc.items.stack(&"minecraft:wooden_pickaxe", 1,
		{"enchants": {"unbreaking": 2}, "damage": 30})
	var pair := _Anvil.grindstone_preview(pick_a, pick_b)
	assert_true(bool(pair["ok"]), "双镐合并可用")
	assert_eq(int(pair["xp"]), 5, "双件附魔级之和 3+2")
	assert_eq(int((pair["result"] as McStack).data.get("damage", 0)), 9,
		"剩余耐久 19+29+2 → damage 9")
	var blank := _Anvil.grindstone_preview(Mc.items.stack(&"minecraft:wooden_sword", 1), null)
	assert_false(bool(blank["ok"]), "白板单件无操作拒绝")

func test_zero_pack_silent() -> void:
	_WorldReset.reset_all(self)
	assert_eq(_Enchant.defs().size(), 0, "零包 defs 空")
	var sword := Mc.items.stack(&"minecraft:wooden_sword", 1)
	assert_eq(_Enchant.offers(sword, 15, 1).size(), 0, "零包 offers 返回空数组")
	assert_false(_Enchant.can_apply(sword, &"sharpness"), "零包不可附魔")
	assert_false(bool(_Anvil.anvil_preview(sword, null, "x")["ok"]), "零包铁砧静默拒绝")
	assert_false(bool(_Anvil.grindstone_preview(sword, null)["ok"]), "零包砂轮静默拒绝")
