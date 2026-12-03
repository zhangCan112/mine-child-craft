## vanilla_pack.gd — pack
## 职责：VanillaPack 入口；_setup 注册 rule 表（计划 §1.10 原版值，来源 rules/rules.json）；
##   break_ticks / block_drops / can_edit / xp_reward 留待票 W2-04 追加
## interface: 无公开成员（仅覆写 McPack._setup / _teardown，不写 class_name）
## 依赖: res://mc_engine/public/mc_pack.gd（extends McPack）、Mc.hooks（set_hook/reset/get_hook）
## 可测性: headless GUT godot/tests/unit/test_vanilla_pack.gd（加载 → rule 生效 → unload 回缺省）
extends McPack

# rule 钩子句柄；-1 = 未注册
var _rule_handle: int = -1


func _setup() -> void:
	# JSON 资源（S-17）：.json 经 ResourceLoader.load 得 JSON，data 即 Dictionary
	var res: Variant = load("res://packs/vanilla/rules/rules.json")
	if not (res is JSON):
		push_error("vanilla: rules.json 加载失败或非 JSON 资源")
		return
	var rules: Dictionary = (res as JSON).data
	_rule_handle = Mc.hooks.set_hook(&"rule", func(name: StringName, default: Variant) -> Variant:
		var k := String(name)
		if rules.has(k):
			return rules[k]
		push_warning("vanilla: 未知 rule " + k)
		return default)


func _teardown() -> void:
	if _rule_handle > 0:
		Mc.hooks.reset(_rule_handle)
		_rule_handle = -1
