## trial_pack.gd — pack
## 职责：TrialPack 入口（数据包 + use_block 钩子：trial:test_block 右键消费不放置，票 W3-03 契约 10）；
##   票 W11-01：1 rule 覆盖（trial_speed → 2.0，其余键链回此前赢家）+ 1 皮肤（trial:bare，卸包由 Mc.hud._rollback 摘除）
## interface: 无公开成员（仅覆写 McPack._setup / _teardown，不写 class_name）
## 依赖: res://mc_engine/public/mc_pack.gd（extends McPack）、Mc（hooks / hud）
## 可测性: 零 SceneTree；经 tests/gate/test_t4_trial_pack 加载验证
## 禁止事项: 不写引擎容器 id / 数值；teardown 须 reset 钩子；不依赖 vanilla 包 / 资源 / goal
extends McPack

var _use_handle: int = -1
var _rule_handle: int = -1


func _setup() -> void:
	_use_handle = Mc.hooks.set_hook(&"use_block",
		func(_pos: Vector3i, state: McBlockState, _player: McPlayer, _tool: McStack) -> bool:
			return state != null and state.def_id == &"trial:test_block")
	# 票 W11-01 契约 3：rule 覆盖只改 1 键，其余键链回注册时的赢家（vanilla 的 rule 表）——
	# McHooks 单赢家（priority 小者、同级后注册者赢，API §3.11）⇒ 本包须晚于被覆盖包加载才生效；
	# 先于 vanilla 加载时 vanilla 整表后到覆盖本钩子（原版不受影响，trial_speed 回缺省）
	var prev := Mc.hooks.get_hook(&"rule")
	_rule_handle = Mc.hooks.set_hook(&"rule",
		func(name: StringName, default: Variant) -> Variant:
			if name == &"trial_speed":
				return 2.0
			return prev.call(name, default) if prev.is_valid() else default)
	# 票 W11-01 契约 2：皮肤（只换 hotbar 底图 / health 满心贴图，其余组件回落 mc_bare / 基场景）
	Mc.hud.register_skin(load("res://packs/trial/hud/skin.tres") as McHudSkin)


func _teardown() -> void:
	if _use_handle >= 0:
		Mc.hooks.reset(_use_handle)
		_use_handle = -1
	if _rule_handle >= 0:
		Mc.hooks.reset(_rule_handle)
		_rule_handle = -1
