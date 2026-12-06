## water_avoiding_random_stroll.gd — pack
## 职责：WaterAvoidingRandomStroll goal（票 W7-04 契约 1 #10）：同 RandomStroll，但随机点落格须非流体（重试 4 次）
## interface: class_name WaterAvoidingRandomStroll（extends RandomStroll；controls = MOVE）
## 依赖: RandomStroll、Mc.world.get_block（流体判定，只读）
## 可测性: headless GUT（tests/unit/test_goals_move.gd：水池夹具 → 选中点非流体）
## 禁止事项: 随机只用 e.rng；流体判定只读（不 edit）
class_name WaterAvoidingRandomStroll
extends RandomStroll

const TRIES := 4  # 结构常量：流体点重试次数


# 重写选点：落格（脚下格）为流体 → 换点；全流体 → 退回原点（不动）
func _pick(e: McEntity) -> Vector3:
	var d := _RU.number(&"wander_dist", dist)
	var p := e.global_position
	for i in TRIES:
		var c := Vector3(p.x + e.rng.randf_range(-d, d), p.y, p.z + e.rng.randf_range(-d, d))
		if not _is_fluid(c):
			return c
	return p


func _is_fluid(pos: Vector3) -> bool:
	var cell := Vector3i(floori(pos.x), floori(pos.y), floori(pos.z))
	var st := Mc.world.get_block(cell)
	return st != null and st.def() != null and st.def().is_fluid
