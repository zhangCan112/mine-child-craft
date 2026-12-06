## rule_util.gd — pack
## 职责：goal 库共用 rule 读取（票 W7-04 契约 2）：经 Mc.hooks 的 rule 钩子查 VanillaPack rules.json；
##   零包 / 键未落 → 回 @export 数据缺省（packs/ 不受 T3 扫，缺省为数据值；W8 票键落值后即走 rule）
## interface: value / number / entry（静态）
## 依赖: Mc.hooks（rule 钩子，VanillaPack _setup 注册）
## 可测性: headless GUT（tests/unit/test_goals_*.gd 经 goal 行为间接覆盖）
## 禁止事项: 不缓存（每刻读钩子，包可热换）；不改引擎 rule_defaults.gd（引擎写域）
extends RefCounted

# 键未落包时 fallback 透传；钩子不存在（零包）→ 同 fallback
static func value(name: StringName, fallback: Variant) -> Variant:
	var cb := Mc.hooks.get_hook(&"rule")
	if not cb.is_valid():
		return fallback
	return cb.call(name, fallback)


static func number(name: StringName, fallback: float) -> float:
	var v: Variant = value(name, fallback)
	return float(v) if v is float or v is int else fallback


# 表键（如 mob_attack[id] / mob_attack_speed[id]）：表缺 / 键缺 → fallback
static func entry(table_name: StringName, key: Variant, fallback: float) -> float:
	var t: Variant = value(table_name, {})
	if t is Dictionary and (t as Dictionary).has(key):
		return float((t as Dictionary)[key])
	return fallback
