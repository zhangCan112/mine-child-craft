class_name CatBehavior
extends McGoal

const TAME_TEX := "res://packs/vanilla/textures/entity/cat/tabby_tame_red.png"

func _init() -> void:
	controls = McGoal.TARGET

func can_start(e: McEntity) -> bool:
	return bool(e.data.get("tamed", false)) \
		and String(e.data.get("texture_path", "")) != TAME_TEX

func can_continue(_e: McEntity) -> bool:
	return false

func start(e: McEntity) -> void:
	e.data["texture_path"] = TAME_TEX
