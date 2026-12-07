## world_reset.gd — test
## 职责：GUT 用例清场（W5 审查 §4）：关屏解阻断 + 释放 Mc.game.player + 停流式 + 复位读档槽 + 流式器 / 调度器清空 + _end() + 卸包 + 清实体 + 释放 mc_* 动作 + 删槽；
##   票 R1-03 reset_all()：其上把 autoload 级共享状态归零——钩子表清空、Settings 回缺省（不写盘）、physics_ticks_per_second 回 60、昼夜回正午（须在卸包前）、生成器表 / 实体缓存 / 挂起表 / 实体序号 _seq / 夹具直登 def / McSave 读档暂存玩家 清空、触控态 / 指针复位、事件总线摘测试订阅 + 失效订阅
## interface: static func reset(test: Node, remove_slots := false) · reset_all(test: Node, remove_slots := false) · remove_save_slots()
## 依赖: Mc 门面（hud / game / world / packs / entities / hooks / events / input / clock）、internal/settings.gd（静态单例白盒）、InputMap、ProjectSettings、Engine.physics_ticks_per_second
## 可测性: 全部调 reset / reset_all 的套件 after_each / after_all（streaming / survival / food_eat / drown / block_updates / save / water_swim / light_edit / clock / day_one_loop /
##   death_respawn / spawning / goal_selector / goals_move / hud_components / hud_touch_* / plain_night.teardown）；验证 = R1-03 乱序两遍全绿 + 8 处正反两序 pair 矩阵全绿
## 禁止事项: 只清场不断言；reset() 不动 rule 钩子句柄（夹具自理）——reset_all 才清整表（调用方须在 before_each 自带钩子 / 包 / def 夹具）；
##   生成器夹具回滚由各文件自理；MC 数值不在此出现（6000 = 清场用的正午时刻，非玩法数）
extends RefCounted

const _Settings := preload("res://mc_engine/internal/settings.gd")

const DEFAULT_TPS: int = 60  # project.godot physics/common/physics_ticks_per_second
const NOON := 6000  # 清场用昼夜时刻（test_spawning_cap::test_burn / passive_compare 同口径）
# settings.gd 键 → 缺省（与该文件 _values 逐键相同；新增键时同步）
const SETTINGS_DEFAULTS := {
	"gui_scale": 0,
	"view_distance": 0,
	"volume_master": 1.0,
	"skin": "",
	"resolution": "",
	"touch_classic_tap": false,
}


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
	# 票 R1-04 ⑮：直接调 Mc.save.load（不经 start_world）会把 meta.player 暂存到 _loaded_player，只有下一次
	# world_started（McSave._on_world_started）才写回玩家并清——泄漏到后续起世界的套件 = 新玩家被传送回存档坐标 +
	# 背包被覆盖（test_inventory_rules → test_play_scene：玩家落进石头摔进虚空死亡）→ 清暂存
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


# 全量复位（票 R1-03）：reset() + autoload 级共享状态归零。调用方纪律：before_each / before_all 自带包 / def / 钩子夹具
# （reset_all 会在卸包后清空整张钩子表，不依赖别的套件先注册）。
# 顺序：昼夜回正午（须在卸包前：零包 day_ticks = 0 → set_time_of_day 无效）→ reset() → 钩子表 → Settings → tps → 实体缓存 → 触控 / 指针
static func reset_all(test: Node, remove_slots := false) -> void:
	if Mc.clock != null:
		Mc.clock.set_time_of_day(NOON)
	reset(test, remove_slots)
	# 包已全卸：钩子表非空 = 测试侧泄漏（零包 = 空表）。泄漏的 rule 钩子若捕获已失效的前任赢家 → 引擎读 rule 回退结构缺省
	# （test_hud_components::item_name_hold_fade 的 hold 40 变 10 即此机制）
	if Mc.hooks != null:
		Mc.hooks._entries.clear()
	# 事件总线：摘掉调用方（测试脚本对象，跨用例存活到脚本跑完）的订阅 + 全部 handler 已失效的残留订阅；
	# 引擎 autoload 自身的有效订阅不动（零包世界仍由它们驱动）。漏摘的测试订阅会在后续套件 emit 时改断言计数
	if Mc.events != null:
		if test != null:
			Mc.events.off_all(test)
		for event in Mc.events._subs.keys():
			var arr: Array = Mc.events._subs[event]
			for i in range(arr.size() - 1, -1, -1):
				if not (arr[i].handler as Callable).is_valid():
					arr.remove_at(i)
	# Settings 静态单例（skin / gui_scale / view_distance / touch_classic_tap）：回缺省且不置脏（不写 settings.cfg）
	var st: RefCounted = _Settings.shared()
	if st != null:
		st.set("_values", SETTINGS_DEFAULTS.duplicate())
		st.set("_dirty", false)
	# 物理帧率：test_clock 提到 240 提速，process 级残留会改后续套件的 move_and_slide 积分步长
	Engine.physics_ticks_per_second = DEFAULT_TPS
	# ProjectSettings 视距键（test_play_scene 进场提速写 3）：进程级、不随世界回滚 → 后续套件 _default_radius 读到 3（R1-04）；回「未定义」
	if ProjectSettings.has_setting("mc/world/view_radius_chunks"):
		ProjectSettings.clear("mc/world/view_radius_chunks")
	# 世界生成器：包全卸后 vanilla / gen_fixture 的已随包回滚，剩下的 = owner 空的会话外登记（test_terrain_plains
	# GenProbe 泄漏，R1-03）→ 清空，防后续 start_world 的列被探针改写
	if Mc.world != null:
		Mc.world._generators.clear()
		Mc.world._gen_owner.clear()
		# 世界种子（_seed，start_world / 读档 / 生成器夹具写入）：实体 rng 种子 = hash([world.seed, def.id, seq])（mc_entity.gd:90）——
		# 残留种子改同序号实体的随机轨迹（test_passive_aquatic ②⑤ 的 y 区间 / 位移比随之上漂）→ 回缺省 0
		Mc.world._set_seed(0)
	# 实体懒建模型缓存 / 未加载列挂起表 / 测试注入拾取目标
	if Mc.entities != null:
		Mc.entities._visual_cache.clear()
		Mc.entities._pending.clear()
		Mc.entities._test_player = null
		# 实体序号（rng 种子第三维，mc_entity.gd:90）：前序套件的 spawn 次数改后续实体的随机轨迹（R1-03 aquatic / R1-04 spawning.test_burn）→ 归零
		Mc.entities._seq = 0
		# 直登 def（goal_fixture.register_defs，owner test:goal_fixture）不随包回滚 → 摘除，防后续套件载 vanilla 时撞「重复 id」
		for did_v in Mc.entities._def_owner.keys():
			if Mc.entities._def_owner[did_v] == &"test:goal_fixture":
				Mc.entities._def_owner.erase(did_v)
				Mc.entities._defs.erase(did_v)
	# 触控手势态 / 指针（test_hud_touch_* 残留）
	if Mc.input != null:
		Mc.input._clear_touch()
		Mc.input._blocked = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


# 删 user://mc/slot*（test_save / test_furnace / test_death_respawn 同款口径）
static func remove_save_slots() -> void:
	var dir := "user://mc/"
	if not DirAccess.dir_exists_absolute(dir):
		return
	for d: String in DirAccess.get_directories_at(dir):
		for f: String in DirAccess.get_files_at(dir + d):
			DirAccess.remove_absolute(dir + d + "/" + f)
		DirAccess.remove_absolute(dir + d)
