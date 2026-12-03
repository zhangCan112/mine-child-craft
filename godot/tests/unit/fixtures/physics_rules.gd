## physics_rules.gd — test
## 职责：GUT 夹具：内联注册计划 §1.10 物理键的原版值（票 W2-03 验收 2；数值只作测试基准，非引擎常量）
## interface: RULES · register() -> int（返回 rule 钩子 handle）· unregister(handle)
## 依赖: Mc 门面（hooks.rule 钩子）
## 可测性: tests/unit/test_player_physics.gd 复用
## 禁止事项: 不当引擎数值用；引擎仍零原版数字（全经 rule 供入）
extends RefCounted

# 计划 §1.10 物理行原版值（VanillaPack rules 同源）
const RULES := {
	&"gravity": 0.08,
	&"vertical_drag": 0.98,
	&"jump_velocity": 0.42,
	&"jump_cooldown_ticks": 10,
	&"ground_accel": 0.098,
	&"ground_drag": 0.546,
	&"air_accel": 0.02,
	&"air_drag": 0.91,
	&"sprint_mult": 1.3,
	&"sneak_mult": 0.3,
	&"step_height": 0.6,
	&"reach_block": 4.5,
	&"reach_entity": 3.0,
	&"fall_safe_distance": 3.0,
	&"player_hitbox_stand": Vector2(0.6, 1.8),
	&"player_hitbox_sneak": Vector2(0.6, 1.5),
	&"eye_height_stand": 1.62,
	&"eye_height_sneak": 1.27,
	&"eye_height_swim": 0.4,
}


static func register() -> int:
	return Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		return RULES.get(name, d))


static func unregister(handle: int) -> void:
	Mc.hooks.reset(handle)
