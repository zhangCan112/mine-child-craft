extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

func after_each() -> void:
	Mc.world._end()
	Mc.world._columns.clear()
	_WorldReset.reset(self)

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
	Mc.world._env_day.background_color = live

func test_play_scene_children() -> void:
	var ps: PackedScene = load("res://app/play.tscn")
	var play := ps.instantiate()
	add_child_autofree(play)
	var loading := play.get_node(^"Loading") as Control
	var label := play.get_node(^"EndedLabel") as Label
	assert_not_null(loading, "play.tscn 含 Loading")
	assert_not_null(label, "play.tscn 含 EndedLabel")
	assert_true(loading.scene_file_path == "res://app/loading.tscn", "Loading 是 app/loading.tscn 的 instance")
	var txt := FileAccess.get_file_as_string("res://app/play.tscn")
	var seg := txt.substr(txt.find('[node name="Loading"'))
	assert_true(seg.contains("visible = false"), "play.tscn 的 Loading 声明 visible = false")
	assert_false(label.visible, "EndedLabel 初始隐藏（世界未结束）")
	assert_eq(play._loading, loading, "play._loading 绑定场景节点")
	assert_eq(play._ended_label, label, "play._ended_label 绑定场景节点")

func test_main_scene_is_play() -> void:
	assert_eq(str(ProjectSettings.get_setting("application/run/main_scene")),
		"res://app/play.tscn", "F5 启动即进游戏")
	assert_true(ResourceLoader.exists("res://app/play.tscn"), "play.tscn 存在")
