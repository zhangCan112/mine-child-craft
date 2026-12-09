## test_scene_structure.gd — test
## 职责：R3-03 用例——B+ 场景结构锁定：C4 WorldEnvironment 是 mc_world.tscn 的 WorldEnv 子场景（非代码 new）、
##   environment 为实例（非共享模板）；C5 play.tscn 含 Loading（instance）与 EndedLabel 子节点；C6 main_scene == app/play.tscn
## interface: test_*（GUT）
## 依赖: Mc 门面、app/play.tscn、mc_engine/public/{mc_world,mc_world_env}.tscn、packs/vanilla
## 可测性: headless GUT（godot-headless.test.js 包装）；不起完整世界，只验结构 + _ensure_env 行为
## 禁止事项: 不动场景文件；不用墙钟
extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")


func after_each() -> void:
	Mc.world._end()
	Mc.world._columns.clear()
	_WorldReset.reset(self)


# ① C4：mc_world.tscn 含 WorldEnv 子场景（instance mc_world_env.tscn；根 WorldEnvironment，environment 非空）
func test_world_scene_has_env_child() -> void:
	var ps: PackedScene = load("res://mc_engine/public/mc_world.tscn")
	var st := ps.get_state()
	assert_eq(st.get_node_type(0), &"Node", "mc_world 根为 Node（McWorld）")
	var found := false
	for i in range(st.get_node_count()):
		if st.get_node_name(i) == &"WorldEnv":
			found = true
	assert_true(found, "mc_world.tscn 含 WorldEnv 子节点")
	var env_ps: PackedScene = load("res://mc_engine/public/mc_world_env.tscn")
	assert_eq(env_ps.get_state().get_node_type(0), &"WorldEnvironment", "环境场景根类型")
	var env_inst := env_ps.instantiate() as WorldEnvironment
	assert_not_null(env_inst.environment, "环境场景带 environment")
	env_inst.free()


# ② C4：运行时 Mc.world 的 WorldEnv 是场景节点；environment 为实例（改它不污染 day.tres 模板）。
#   _ensure_env 在世界开始时才建（_begin 调）→ 用例内直调一次（白盒，与 _begin 同式）
func test_world_env_is_scene_instance() -> void:
	var env_node := Mc.world.get_node_or_null(^"WorldEnv") as WorldEnvironment
	assert_not_null(env_node, "Mc.world 下有 WorldEnv（来自 mc_world.tscn）")
	Mc.world._ensure_env()
	assert_not_null(Mc.world._env, "_ensure_env 已建")
	assert_eq(Mc.world._env, env_node, "_env 指向场景节点（非 new）")
	var tpl: Environment = load("res://mc_engine/internal/env/day.tres")
	assert_ne(Mc.world._env.environment, tpl, "运行时 environment 是实例")
	assert_ne(Mc.world._env_day, tpl, "_env_day 是 duplicate")
	var before: Color = tpl.background_color
	var live: Color = Mc.world._env_day.background_color
	Mc.world._env_day.background_color = Color(0.1, 0.2, 0.3)
	assert_eq(tpl.background_color, before, "改实例不污染模板 day.tres")
	Mc.world._env_day.background_color = live  # 还原（_env_day 跨世界复用）


# ③ C5：play.tscn 含 Loading（instance loading.tscn）与 EndedLabel，初始均隐藏
func test_play_scene_children() -> void:
	var ps: PackedScene = load("res://app/play.tscn")
	var play := ps.instantiate()
	add_child_autofree(play)
	var loading := play.get_node(^"Loading") as Control
	var label := play.get_node(^"EndedLabel") as Label
	assert_not_null(loading, "play.tscn 含 Loading")
	assert_not_null(label, "play.tscn 含 EndedLabel")
	assert_true(loading.scene_file_path == "res://app/loading.tscn", "Loading 是 app/loading.tscn 的 instance")
	# 场景文件声明初始隐藏（_ready → _enter 会立刻显示并起世界，故不在实例化后断 visible）；
	# 读 .tscn 文本锁定声明值，防有人删掉 visible = false 导致进场前闪一帧空白加载页
	var txt := FileAccess.get_file_as_string("res://app/play.tscn")
	var seg := txt.substr(txt.find('[node name="Loading"'))
	assert_true(seg.contains("visible = false"), "play.tscn 的 Loading 声明 visible = false")
	assert_false(label.visible, "EndedLabel 初始隐藏（世界未结束）")
	assert_eq(play._loading, loading, "play._loading 绑定场景节点")
	assert_eq(play._ended_label, label, "play._ended_label 绑定场景节点")


# ④ C6：从编辑器启动——main_scene 指向可玩入口（非 W0 空壳 main.tscn）
func test_main_scene_is_play() -> void:
	assert_eq(str(ProjectSettings.get_setting("application/run/main_scene")),
		"res://app/play.tscn", "F5 启动即进游戏")
	assert_true(ResourceLoader.exists("res://app/play.tscn"), "play.tscn 存在")
