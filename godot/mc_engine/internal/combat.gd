## combat.gd — internal
## 职责：战斗纯函数（票 W8-03 契约 1）：冷却倍率 f² / 暴击判定 / 击退向量 / 近战触达——全 static、无状态，数值全来自调用方传入的 rule 表（引擎零原版数字，T3）
## interface: cooldown_mult(t, T, table) -> float · is_crit(on_floor, vy, mult, sprint, in_water, table) -> bool · knockback_vec(dir, rule_table, sprint_bonus) -> Vector3 · melee_reach(a_hitbox, b_hitbox, pad) -> float
## 依赖: 无（纯算术；Vector3 / Vector2 值类型）
## 可测性: headless GUT tests/unit/test_combat.gd（冷却曲线逐 tick / 暴击门 / 击退分量）
## 禁止事项: 不写任何原版战斗数值（0.2 / 0.5 / 0.8 / 0.4 / 0.9 / 1.5 全在 rule 表）；不读 Mc 门面；
##   不 await、不发射事件（结算顺序由 McPlayer.attack / McEntity.damage 编排）
extends RefCounted


# 冷却倍率（V#21）：mult = min + ((t + bias) / T)² × span，clamp [min, 1.0]；
# T <= 0（speed <= 0 或零包缺省）→ 1.0（无冷却缩放）
static func cooldown_mult(t: int, T: float, table: Dictionary) -> float:
	if T <= 0.0:
		return 1.0
	var tmin := float(table.get("min", 1.0))
	var u := clampf((float(t) + float(table.get("bias", 0.0))) / T, 0.0, 1.0)
	return clampf(tmin + u * u * float(table.get("span", 0.0)), tmin, 1.0)


# 暴击门（V#22）：下落中 + 充能 > crit_charge_mult + 非疾跑 + 非水中（M1 无梯 / 骑乘）
static func is_crit(on_floor: bool, vy: float, mult: float, sprint: bool, in_water: bool,
		table: Dictionary) -> bool:
	return not on_floor and vy < 0.0 and mult > float(table.get("crit_charge_mult", 1.1)) \
		and not sprint and not in_water


# 击退向量（V#23）：水平 = dir 水平归一 × (horizontal + sprint_bonus)，垂直 = +UP × vertical（格/刻）
static func knockback_vec(dir: Vector3, rule_table: Dictionary, sprint_bonus: float) -> Vector3:
	var flat := Vector3(dir.x, 0.0, dir.z).normalized()
	return flat * (float(rule_table.get("horizontal", 0.0)) + sprint_bonus) \
		+ Vector3.UP * float(rule_table.get("vertical", 0.0))


# 近战触达（结构近似）：攻击者半宽 + 目标半宽 + pad（rule("melee_reach_pad") 供值）
static func melee_reach(a_hitbox: Vector2, b_hitbox: Vector2, pad: float) -> float:
	return a_hitbox.x * 0.5 + b_hitbox.x * 0.5 + pad
