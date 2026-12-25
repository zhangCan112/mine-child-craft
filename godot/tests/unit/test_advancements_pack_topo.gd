extends GutTest

const VANILLA := "res://packs/vanilla"
const ROOT_DIR := "user://m7_topo"
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _AdvStats := preload("res://mc_engine/internal/advancements_stats.gd")
const _Resolver := preload("res://mc_engine/internal/pack_resolver.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

var _subs: Array[int] = []
var _watch: int = -1

func after_each() -> void:
	if Mc.events != null:
		if _watch > 0:
			Mc.events.off(_watch)
		if _subs.size() > 0:
			_AdvStats.unbind_events(_subs)
	_subs = []
	_watch = -1
	_WorldReset.reset_all(self, true)
	_remove_topo()

func test_stats_and_auto_unlock_with_parent_chain() -> void:
	assert_true(Mc.packs.load(VANILLA))
	var earned: Array = []
	_watch = Mc.events.on(&"advancement_earned", func(_player, id: StringName) -> void:
		earned.append(id))
	_subs = _AdvStats.bind_events()
	assert_false(_AdvStats.grant(&"craft_table"), "前置父进度未解锁 → grant 拒绝")
	var oak := Mc.blocks.state(&"minecraft:oak_log")
	Mc.events.emit(&"block_broken", [Vector3i(1, 2, 3), oak, null])
	assert_eq(_AdvStats.get_stat(&"mined", &"minecraft:oak_log"), 1, "mined/minecraft:oak_log == 1")
	assert_true(_AdvStats.has_advancement(&"mine_wood"), "达标自动解锁 mine_wood")
	assert_eq(earned.size(), 1, "advancement_earned 恰发 1 次")
	Mc.events.emit(&"block_broken", [Vector3i(1, 2, 3), oak, null])
	assert_eq(_AdvStats.get_stat(&"mined", &"minecraft:oak_log"), 2, "重复事件统计继续累加")
	assert_eq(earned.size(), 1, "已解锁不重复发 advancement_earned")
	assert_false(_AdvStats.grant(&"mine_wood"), "重复 grant 返回 false")
	assert_eq(_AdvStats.record_stat(&"crafted", &"minecraft:crafting_table"), 1, "crafted 统计入账")
	assert_true(_AdvStats.has_advancement(&"craft_table"), "满足前置后解锁子进度")
	assert_eq(earned.size(), 2, "子进度解锁发第 2 次 advancement_earned")
	assert_eq(_AdvStats.earned_list(), [&"mine_wood", &"craft_table"] as Array[StringName], "解锁序 = 拓扑前置序")

func test_snapshot_restore_roundtrip() -> void:
	assert_true(Mc.packs.load(VANILLA))
	_AdvStats.record_stat(&"mined", &"minecraft:oak_log")
	_AdvStats.record_stat(&"killed", &"minecraft:zombie", 3)
	var snap := _AdvStats.snapshot()
	_AdvStats.reset()
	assert_eq(_AdvStats.get_stat(&"mined", &"minecraft:oak_log"), 0, "reset 后统计清零")
	assert_eq(_AdvStats.earned_list().size(), 0, "reset 后解锁清空")
	assert_true(_AdvStats.restore(snap, 1), "双参签名 restore 返回 true")
	assert_eq(_AdvStats.get_stat(&"mined", &"minecraft:oak_log"), 1, "mined 统计无损往返")
	assert_eq(_AdvStats.get_stat(&"killed", &"minecraft:zombie"), 3, "killed 计数无损往返")
	assert_true(_AdvStats.has_advancement(&"mine_wood"), "mine_wood 解锁态无损往返")
	assert_true(_AdvStats.has_advancement(&"monster_hunter"), "monster_hunter 解锁态无损往返")
	assert_eq(_AdvStats.earned_list(), [&"mine_wood", &"monster_hunter"] as Array[StringName], "解锁序保持")

func test_pack_topo_resolve_order() -> void:
	var res := _Resolver.resolve(_manifests())
	assert_true(bool(res.get("ok", false)), "合法图解析通过")
	var ids: Array[String] = []
	for m in res.get("order", []):
		ids.append(String((m as Dictionary).get("id", "")))
	assert_eq(ids, ["vanilla", "base", "addon_b", "addon_a"] as Array[String], "严格拓扑序 = priority 升序稳定择优")

func test_pack_topo_rejections() -> void:
	var missing: Array[Dictionary] = [
		{"id": "vanilla", "depends": [], "priority": -1000},
		{"id": "base", "depends": ["ghost"], "priority": 0},
	]
	var r1 := _Resolver.resolve(missing)
	assert_false(bool(r1.get("ok", true)), "缺失依赖拒绝")
	assert_ne(String(r1.get("error", "")), "", "错误信息非空")
	assert_eq((r1.get("order", []) as Array).size(), 0, "失败不回半加载序")
	var cycle: Array[Dictionary] = [
		{"id": "a", "depends": ["b"], "priority": 0},
		{"id": "b", "depends": ["a"], "priority": 0},
	]
	var r2 := _Resolver.resolve(cycle)
	assert_false(bool(r2.get("ok", true)), "A↔B 成环拒绝")
	var dup: Array[Dictionary] = [
		{"id": "x", "depends": [], "priority": 0},
		{"id": "x", "depends": [], "priority": 1},
	]
	var r3 := _Resolver.resolve(dup)
	assert_false(bool(r3.get("ok", true)), "重复 id 拒绝")

func test_load_batch_topology_and_atomicity() -> void:
	assert_true(Mc.packs._load_batch(_pack_dirs()), "整批按拓扑序加载成功")
	assert_eq(Mc.packs.list(), [&"vanilla", &"base", &"addon_b", &"addon_a"] as Array[StringName], "加载序 = 拓扑序")

func test_load_batch_reject_and_rollback() -> void:
	var dirs: Array[String] = [
		_make_pack("vanilla", {"id": "vanilla", "api": "0.1", "depends": [], "priority": -1000}),
		_make_pack("base", {"id": "base", "api": "0.1", "depends": ["ghost"], "priority": 0}),
	]
	assert_false(Mc.packs._load_batch(dirs), "缺失依赖整批拒绝")
	assert_push_error_count(1, "拓扑解析拒绝报错")
	assert_eq(Mc.packs.list().size(), 0, "拒绝时零包入列")
	var dirs2: Array[String] = [
		_make_pack("vanilla", {"id": "vanilla", "api": "0.1", "depends": [], "priority": -1000}),
		_make_pack("base", {"id": "base", "api": "0.2", "depends": ["vanilla"], "priority": 0}),
		_make_pack("bad", {"id": "bad", "api": "9.9", "depends": ["base"], "priority": 9}),
	]
	assert_false(Mc.packs._load_batch(dirs2), "中途失败整批返回 false")
	assert_push_error_count(3, "中途失败与回滚报错")
	assert_eq(Mc.packs.list().size(), 0, "逆序回滚后无半加载态残留")

func test_pack_api_0_2_compatible() -> void:
	var dir_v2 := _make_pack("v2_pack", {"id": "v2_pack", "api": "0.2", "depends": [], "priority": 0})
	assert_true(Mc.packs.load(dir_v2), "api 0.2 包清单兼容加载")
	assert_true(Mc.packs.has(&"v2_pack"), "v2_pack 已在册")
	assert_true(Mc.packs.unload(&"v2_pack"), "v2_pack 正常卸载")
	var dir_bad := _make_pack("v9_pack", {"id": "v9_pack", "api": "9.9", "depends": [], "priority": 0})
	assert_false(Mc.packs.load(dir_bad), "未知 api 9.9 仍拒绝")
	assert_push_error_count(1, "未知 api 报错")

func test_zero_pack_silence() -> void:
	assert_eq(Mc.packs.list().size(), 0, "零包环境")
	assert_eq(_Rule.value(&"advancements"), {}, "零包 advancements == {}")
	_subs = _AdvStats.bind_events()
	assert_eq(_AdvStats.record_stat(&"mined", &"minecraft:oak_log"), 1, "记统计不崩溃")
	assert_eq(_AdvStats.get_stat(&"mined", &"minecraft:oak_log"), 1, "统计可读")
	assert_false(_AdvStats.has_advancement(&"mine_wood"), "零包无进度定义不误解锁")
	assert_eq(_AdvStats.earned_list().size(), 0, "解锁表为空")
	Mc.events.emit(&"block_broken", [Vector3i.ZERO, McBlockState.new(), null])
	assert_eq(_AdvStats.get_stat(&"mined", &""), 0, "空气 state 不记统计")

func _manifests() -> Array[Dictionary]:
	return [
		{"id": "vanilla", "api": "0.1", "depends": [], "priority": -1000, "dir": "res://packs/vanilla"},
		{"id": "base", "api": "0.1", "depends": ["vanilla"], "priority": 0, "dir": "user://base"},
		{"id": "addon_a", "api": "0.1", "depends": ["base"], "priority": 10, "dir": "user://addon_a"},
		{"id": "addon_b", "api": "0.1", "depends": ["base"], "priority": 5, "dir": "user://addon_b"},
	]

func _pack_dirs() -> Array[String]:
	return [
		_make_pack("vanilla", {"id": "vanilla", "api": "0.1", "depends": [], "priority": -1000}),
		_make_pack("base", {"id": "base", "api": "0.1", "depends": ["vanilla"], "priority": 0}),
		_make_pack("addon_a", {"id": "addon_a", "api": "0.1", "depends": ["base"], "priority": 10}),
		_make_pack("addon_b", {"id": "addon_b", "api": "0.1", "depends": ["base"], "priority": 5}),
	]

func _make_pack(name: String, body: Dictionary) -> String:
	var dir := ROOT_DIR + "/" + name
	DirAccess.make_dir_recursive_absolute(dir)
	var f := FileAccess.open(dir + "/manifest.json", FileAccess.WRITE)
	if f == null:
		return ""
	f.store_string(JSON.stringify(body))
	f.close()
	return dir

func _remove_topo() -> void:
	if not DirAccess.dir_exists_absolute(ROOT_DIR):
		return
	for d: String in DirAccess.get_directories_at(ROOT_DIR):
		var sub := ROOT_DIR + "/" + d
		for f: String in DirAccess.get_files_at(sub):
			DirAccess.remove_absolute(sub + "/" + f)
		DirAccess.remove_absolute(sub)
	DirAccess.remove_absolute(ROOT_DIR)
