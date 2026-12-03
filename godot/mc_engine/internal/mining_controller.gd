## mining_controller.gd — internal
## 职责：按 tick 步进的挖掘进度机制（票 W2-04 契约 3）——换目标/松开清零、冷却、裂纹；
##   total 由 break_ticks 钩子供（缺省 hardness × 20，−1 不可破、0 瞬破），公式全在包（T3）
## interface: target / progress / cooldown / crack_stage · step(hit, held, tool, ctx, hooks) -> Dictionary
## 依赖: McRayHit / McStack、rule_defaults（crack_stages / block_break_cooldown_ticks）
## 可测性: 纯机制可直接单测（tests/unit/test_mining.gd）；ctx 见 engine-api §3.11 键表
## 禁止事项: 不算工具速度 / canHarvest / 疲劳倍率（全在包）；不 edit / 不 spawn（结算归 world / player）；
##   不给本文件加 class_name；不用全局 randf
extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

var target: Vector3i = Vector3i.ZERO
var progress: float = 0
var cooldown: int = 0
var crack_stage: int = 0
var _has_target: bool = false


# 每 tick 一步：held/hit_kind 校验 → 换目标清零 → 冷却 → total（钩子）→ 累计进度 → 裂纹 → 破坏判定
# 返回 {broke: bool, crack_stage: int}
func step(hit: McRayHit, held: bool, tool: McStack, ctx: Dictionary, hooks) -> Dictionary:
	var reset := {"broke": false, "crack_stage": 0}
	if not held or hit == null or hit.hit_kind != &"block":
		_clear()
		return reset
	# 换目标：清零后从本 tick 起对新目标重新累计（首格获取同口径 → 瞬破首 tick 生效）
	if not _has_target or hit.block_pos != target:
		target = hit.block_pos
		_has_target = true
		progress = 0
		crack_stage = 0
	if cooldown > 0:
		cooldown -= 1
		return reset
	var total := _total_ticks(hit.block, tool, ctx, hooks)
	if total < 0:
		# 不可破（基岩等）：进度恒 0
		progress = 0
		crack_stage = 0
		return reset
	progress += 1.0 / maxf(1.0, float(total))
	var stages := _crack_stages()
	crack_stage = clampi(int(floor(progress * float(stages))), 0, stages - 1)
	# is_equal_approx：Σ(1/15) 的浮点累加到 0.9999… 视为完成（第 total 刻破坏）
	if progress >= 1.0 or is_equal_approx(progress, 1.0):
		var broke := {"broke": true, "crack_stage": 0}
		cooldown = int(_Rule.value(&"block_break_cooldown_ticks"))
		progress = 0
		crack_stage = 0
		return broke
	return {"broke": false, "crack_stage": crack_stage}


# 松开 / 目标非法：进度、裂纹、目标全清；冷却保留（破坏间隔与按键无关）
func _clear() -> void:
	_has_target = false
	target = Vector3i.ZERO
	progress = 0
	crack_stage = 0


# total：break_ticks 钩子赢家；无钩子 → 缺省 hardness × 20（零包结构缺省，非原版数）
func _total_ticks(state: McBlockState, tool: McStack, ctx: Dictionary, hooks) -> int:
	if hooks != null:
		var cb: Callable = hooks.get_hook(&"break_ticks")
		if cb.is_valid():
			return int(cb.call(state, tool, ctx))
	var h := 0.0
	if state != null and state.def() != null:
		h = state.def().hardness
	return int(h * 20)  # t3:allow 缺省 total = hardness × 20（API §3.11 缺省列，零包结构缺省）


func _crack_stages() -> int:
	var n := int(_Rule.value(&"crack_stages"))
	return maxi(n, 1)
