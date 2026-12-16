extends RefCounted

const _Settings := preload("res://mc_engine/internal/settings.gd")
const _GameRules := preload("res://mc_engine/internal/gamerules.gd")
const _AdvStats := preload("res://mc_engine/internal/advancements_stats.gd")

const DEFAULT_TPS: int = 60
const NOON := 6000

const SETTINGS_DEFAULTS := {
	"gui_scale": 0,
	"view_distance": 0,
	"volume_master": 1.0,
	"volume_music": 1.0,
	"volume_sfx": 1.0,
	"volume_voice": 1.0,
	"skin": "",
	"resolution": "",
	"touch_classic_tap": false,
}

static func reset(test: Node, remove_slots := false) -> void:
	if test != null and test.is_inside_tree():
		test.get_tree().paused = false
	if Mc.hud != null:
		Mc.hud._close_all()
		Mc.hud._on_world_ended()
	if Mc.game != null:
		var p = Mc.game.player
		if p != null and is_instance_valid(p):
			p.free()
		Mc.game.player = null
		Mc.game._radius = 0
		Mc.game._has_last_chunk = false
		Mc.game._loaded_from_slot = false
		Mc.game._current_slot = -1
		if Mc.game._streamer != null:
			Mc.game._streamer.teardown()
		if Mc.game._scheduler != null:
			Mc.game._scheduler.set_budget_usec(
				int(ProjectSettings.get_setting("mc/world/frame_budget_usec", 4000)))
			Mc.game._scheduler.clear()
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		if is_instance_valid(e):
			e.free()
	Mc.world._end()
	if Mc.save != null:
		Mc.save._loaded_player = null
	if Mc.packs != null:
		for id in Mc.packs.list():
			Mc.packs.unload(id)
	for act in InputMap.get_actions():
		if String(act).begins_with("mc_"):
			Input.action_release(act)
	if remove_slots:
		remove_save_slots()

static func reset_all(test: Node, remove_slots := false) -> void:
	if Mc.clock != null:
		Mc.clock.set_time_of_day(NOON)
	reset(test, remove_slots)
	if Mc.hooks != null:
		Mc.hooks._entries.clear()
	if Mc.events != null:
		if test != null:
			Mc.events.off_all(test)
		for event in Mc.events._subs.keys():
			var arr: Array = Mc.events._subs[event]
			for i in range(arr.size() - 1, -1, -1):
				if not (arr[i].handler as Callable).is_valid():
					arr.remove_at(i)
	var st: RefCounted = _Settings.shared()
	if st != null:
		st.set("_values", SETTINGS_DEFAULTS.duplicate())
		st.set("_dirty", false)
	Engine.physics_ticks_per_second = DEFAULT_TPS
	if ProjectSettings.has_setting("mc/world/view_radius_chunks"):
		ProjectSettings.clear("mc/world/view_radius_chunks")
	if Mc.world != null:
		Mc.world._generators.clear()
		Mc.world._gen_owner.clear()
		Mc.world._set_seed(0)
	if Mc.entities != null:
		Mc.entities._visual_cache.clear()
		Mc.entities._pending.clear()
		Mc.entities._layer_stash.clear()
		Mc.entities._test_player = null
		Mc.entities._seq = 0
		for did_v in Mc.entities._def_owner.keys():
			if Mc.entities._def_owner[did_v] == &"test:goal_fixture":
				Mc.entities._def_owner.erase(did_v)
				Mc.entities._defs.erase(did_v)
	if Mc.input != null:
		Mc.input._clear_touch()
		Mc.input._blocked = false
	_GameRules.reset()
	_AdvStats.reset()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

static func remove_save_slots() -> void:
	var dir := "user://mc/"
	if not DirAccess.dir_exists_absolute(dir):
		return
	for d: String in DirAccess.get_directories_at(dir):
		for f: String in DirAccess.get_files_at(dir + d):
			DirAccess.remove_absolute(dir + d + "/" + f)
		DirAccess.remove_absolute(dir + d)
