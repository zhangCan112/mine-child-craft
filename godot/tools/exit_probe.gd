extends Node

func _ready() -> void:
	Mc.hooks.set_hook(&"exit_probe", func(value: Variant) -> Variant:
		return value)
	Mc.packs.load("res://packs/vanilla")
	var ok: bool = await Mc.game.start_world({"seed": 1, "view_radius": 2, "ready_radius": 2})
	if not ok:
		get_tree().quit(3)
		return
	for i in range(40):
		await get_tree().process_frame
	get_tree().quit()
