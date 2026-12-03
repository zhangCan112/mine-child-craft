extends SceneTree
func _init() -> void:
	for p in ["res://mc_engine/public/mc.gd", "res://mc_engine/public/mc_clock.gd", "res://mc_engine/public/mc_events.gd", "res://mc_engine/public/mc_hooks.gd", "res://mc_engine/internal/rule_defaults.gd", "res://mc_engine/internal/frame_scheduler.gd", "res://tests/unit/test_clock.gd", "res://tests/unit/test_events_hooks.gd", "res://tests/unit/test_frame_scheduler.gd"]:
		print("LOAD ", p, " -> ", load(p) != null)
	quit()
