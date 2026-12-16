extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

var target: Vector3i = Vector3i.ZERO
var progress: float = 0
var cooldown: int = 0
var crack_stage: int = 0
var _has_target: bool = false
var _elapsed: int = 0

func step(hit: McRayHit, held: bool, tool: McStack, ctx: Dictionary, hooks) -> Dictionary:
	var reset := {"broke": false, "crack_stage": 0, "elapsed": 0, "total": 0}
	if not held or hit == null or hit.hit_kind != &"block":
		_clear()
		return reset
	if not _has_target or hit.block_pos != target:
		target = hit.block_pos
		_has_target = true
		progress = 0
		crack_stage = 0
		_elapsed = 0
	if cooldown > 0:
		cooldown -= 1
		return reset
	var total := _total_ticks(hit.block, tool, ctx, hooks)
	if total < 0:
		progress = 0
		crack_stage = 0
		return reset
	_elapsed += 1
	progress += 1.0 / maxf(1.0, float(total))
	var stages := _crack_stages()
	crack_stage = clampi(int(floor(progress * float(stages))), 0, stages - 1)
	if progress >= 1.0 or is_equal_approx(progress, 1.0):
		var broke := {"broke": true, "crack_stage": 0, "elapsed": _elapsed, "total": total}
		cooldown = int(_Rule.value(&"block_break_cooldown_ticks"))
		progress = 0
		crack_stage = 0
		return broke
	return {"broke": false, "crack_stage": crack_stage, "elapsed": _elapsed, "total": total}

func _clear() -> void:
	_has_target = false
	target = Vector3i.ZERO
	progress = 0
	crack_stage = 0
	_elapsed = 0

func _total_ticks(state: McBlockState, tool: McStack, ctx: Dictionary, hooks) -> int:
	if hooks != null:
		var cb: Callable = hooks.get_hook(&"break_ticks")
		if cb.is_valid():
			return int(cb.call(state, tool, ctx))
	var h := 0.0
	if state != null and state.def() != null:
		h = state.def().hardness
	return int(h * 20)

func _crack_stages() -> int:
	var n := int(_Rule.value(&"crack_stages"))
	return maxi(n, 1)
