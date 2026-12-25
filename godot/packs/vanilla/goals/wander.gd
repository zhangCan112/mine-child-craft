class_name Wander
extends RandomStroll

func _init() -> void:
	super()
	interval = 120
	dist = 5.0
	controls = McGoal.MOVE
