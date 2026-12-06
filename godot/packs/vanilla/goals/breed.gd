## breed.gd — pack
## 职责：Breed goal stub（票 W9-01 契约 2）：can_start 恒 false——只为 bedrock片段有落点
##   （behavior.breed → Breed 映射），真实繁殖 M3 接（进入恋爱模式 / 喂食 / 幼崽）
## interface: class_name Breed（extends McGoal；controls = MOVE 占位不运行）
## 依赖: McGoal
## 可测性: headless GUT（test_passive_farm.gd ①：can_start 恒假断言）
## 禁止事项: M1 不实现繁殖 / 剪毛 / 下蛋（票「不要做」）；不写 data
class_name Breed
extends McGoal

@export var breed_item: StringName = &""  # 喂食诱因物品（M3 接；如 minecraft:wheat）
@export var is_target_goal := false


func _init() -> void:
	controls = McGoal.MOVE


func can_start(_e: McEntity) -> bool:
	return false  # stub：M3 接（票 W9-01 契约 2）


func can_continue(_e: McEntity) -> bool:
	return false
