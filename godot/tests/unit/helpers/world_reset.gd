## world_reset.gd — test
## 职责：GUT 用例清场（W5 审查 §4「跨用例污染源」封死）：关屏解输入阻断 + 释放 Mc.game.player（仍在树的残留玩家会读 Mc.input、
##   坠落致死开 death 屏——W6-02 实测根因）+ 停跟随流式 + 复位读档槽 + 流式器 / 调度器清空 + _end() + 卸包 + 清实体 + 释放 mc_* 动作 + 删槽
## interface: static func reset(test: Node, remove_slots := false) -> void · static func remove_save_slots() -> void
## 依赖: Mc 门面（hud / game / world / packs / entities）、InputMap、ProjectSettings（帧预算键）
## 可测性: test_streaming / test_survival / test_food_eat / test_drown / test_block_updates / test_block_light / test_death_respawn 的 after_each 调用；全量 GUT 顺序执行全绿即为验证
## 禁止事项: 只清场不断言；不动 rule 钩子句柄（夹具自理，如 physics_rules.unregister）；生成器夹具回滚由各文件自理
extends RefCounted


# 清场顺序：先关屏（解阻断）→ 释放玩家（仍在树的玩家会读 Mc.input 并坠落）→ 停流式 → 清世界 → 卸包 → 清实体 → 释放动作 → 删槽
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
	if Mc.packs != null:
		for id in Mc.packs.list():
			Mc.packs.unload(id)
	for act in InputMap.get_actions():
		if String(act).begins_with("mc_"):
			Input.action_release(act)
	if remove_slots:
		remove_save_slots()


# 删 user://mc/slot*（test_save / test_furnace / test_death_respawn 同款口径）
static func remove_save_slots() -> void:
	var dir := "user://mc/"
	if not DirAccess.dir_exists_absolute(dir):
		return
	for d: String in DirAccess.get_directories_at(dir):
		for f: String in DirAccess.get_files_at(dir + d):
			DirAccess.remove_absolute(dir + d + "/" + f)
		DirAccess.remove_absolute(dir + d)
