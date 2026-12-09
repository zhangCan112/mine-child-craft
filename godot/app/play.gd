## play.gd — app
## 职责：W4-06 可玩入口 —— 载 vanilla 包（生成器随包注册，票 W4-05 契约 ⑤）→ loading 页 → start_world({seed 1, save_slot 1}) → HUD / 指针锁定由 McGame 钩 HUD 世界起钩（见 mc_hud）；world_ended 后 Enter 重进 / Esc 退出
## interface: _enter()（公开场景入口：起世界；world_ended 后 ui_accept 复用）· _exit_tree 清理
## 依赖: Mc 门面、app/loading、packs/vanilla（仅公开 API：T8 对 app/ 零容忍）
## 可测性: headless GUT tests/unit/test_play_scene.gd；桌面 godot --path godot res://app/play.tscn
## 禁止事项: 不碰引擎内部 seam（T8）；不改 HUD 组件 / 屏幕契约；不做 title 屏 / 槽选择
extends Node

var _ev_id := -1  # world_ended 订阅 id（_exit_tree off）
var _ended := false  # world_ended 已收到（Enter 重进 / Esc 退出窗口）
var _entering := false  # _enter 重入守卫（loading 期间禁重复起世界）


func _ready() -> void:
	# HUD 语义动作登记（公开 API；绑定已在 project.godot 的 mc_*，空绑定数组不重复登记事件）——
	# McInput 只对已登记动作发 action_pressed，未登记则 HUD 收不到 E / ESC / F3
	for act in [&"inventory", &"pause", &"debug"]:
		var empty: Array[InputEvent] = []
		Mc.input.register_action(act, empty)
	_ev_id = Mc.events.on(&"world_ended", _on_world_ended)
	_enter()


# 起世界（世界未起时才有效）：①loading 页（先画一帧） ②vanilla 包（生成器随包 _setup 注册） ③start_world(seed 1, slot 1) ④HUD / 指针
# 锁定 / E·ESC 由 McGame → HUD 世界起钩接手，本场景成功后什么都不做
func _enter() -> void:
	if _entering or (Mc.game.player != null and is_instance_valid(Mc.game.player)):
		return
	_entering = true
	_clear_ended_ui()
	# 票 R2-12 ②：先出加载页并画出至少一帧，再载包（首次约 0.3–0.6 s，此前发生在加载页出现前 ⇒ PO 见一次无提示停顿）
	var loading: Control = load("res://app/loading.tscn").instantiate()
	add_child(loading)
	await get_tree().process_frame
	if not is_inside_tree():
		return  # 等待期间场景已拆（_exit_tree）
	if not Mc.packs.has(&"vanilla"):
		Mc.packs.load("res://packs/vanilla")  # 生成器随包 _setup 注册（卸载随包回滚）
	var radius := int(ProjectSettings.get_setting("mc/world/view_radius_chunks", 6))
	var sig: Signal = Mc.game.start_world({"seed": 1, "save_slot": 1})
	# 票 R2-06：加载页按进场就绪圈内圈计数（缺省 mini(2, radius)，与 start_world 同口径）；全量 R 后台补齐
	loading.start(sig, radius)
	await loading.finished
	_entering = false


func _on_world_ended() -> void:
	_ended = true
	var label := Label.new()
	label.name = "EndedLabel"
	label.text = "World saved and quit — Enter to re-enter / Esc to exit"
	label.set_anchors_preset(Control.PRESET_CENTER)
	add_child(label)


func _clear_ended_ui() -> void:
	_ended = false
	var label := get_node_or_null("EndedLabel")
	if label != null:
		label.queue_free()


func _unhandled_input(event: InputEvent) -> void:
	if not _ended:
		return
	if event.is_action_pressed(&"ui_accept"):
		_enter()
	elif event.is_action_pressed(&"ui_cancel"):
		get_tree().quit()


func _exit_tree() -> void:
	if _ev_id >= 0:
		Mc.events.off(_ev_id)
	# 世界仍在 → 不落盘直接拆（保存并退出走 HUD 暂停页的 end_world(true)）
	if Mc.game.player != null and is_instance_valid(Mc.game.player):
		Mc.game.end_world(false)
