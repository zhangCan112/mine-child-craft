## wander.gd — pack
## 职责：Wander goal（票 W7-04 契约 1 #5）：漫游（RandomStroll 的短距变体，语义别名保留注册表映射；bedrock 无独立 behavior）
## interface: class_name Wander（extends RandomStroll；controls = MOVE）
## 依赖: RandomStroll 全部
## 可测性: headless GUT（tests/unit/test_goals_move.gd ⑤ 同口径抽查一例）
## 禁止事项: 不新增随机源；缺省距离减半（数据缺省）
class_name Wander
extends RandomStroll


func _init() -> void:
	super()
	interval = 120
	dist = 5.0
	controls = McGoal.MOVE
