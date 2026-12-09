## held_item.gd — internal
## 职责：常驻组件 `held_item`（第一人称手持物 + 挥手，票 W4-03 契约 1）——三态显示 + 挥手弧线
## interface: bind(player)（无 class_name）
## 依赖: internal/{rule_defaults, settings}、Mc（clock / input / events / items）、McPlayer
## 可测性: headless GUT tests/unit/test_held_item.gd；桌面 hud_shot.gd --scene=held
## 禁止事项: 无 _process（只订 Mc.clock.tick）；位置 / 旋转 / FOV 常量全在 held_item_base.tscn
## 详情：空手 Arm / 方块 BlockCube（icon 贴材质）/ 物品 ItemSprite；attack 与放置成功（block_edited
## cause == player_place）→ swing（rule hand_swing_ticks，sin 弧线，暂停即停）；按住 attack 挥完即续挥（R3-01 loop）；
## ProjectSettings mc/hud/held_split_viewport = false → Hand 挂玩家相机子节点（穿墙，计划 §3 R2）
extends Control

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")

var _player = null
var _t: int = 0
var _total: int = 0
var _base_pos: Vector3 = Vector3.ZERO
var _base_rot: Vector3 = Vector3.ZERO
var _edit_sub: int = -1  # 票 W5-01：block_edited 订阅 id，_exit_tree 退订（防死后悬挂 handler 污染后续用例）

@onready var _viewport: SubViewport = $Viewport
@onready var _hand: Node3D = $Viewport/Hand
@onready var _arm: MeshInstance3D = $Viewport/Hand/Arm
@onready var _sprite: Sprite3D = $Viewport/Hand/ItemSprite
@onready var _cube: MeshInstance3D = $Viewport/Hand/BlockCube


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_base_pos = _hand.position
	_base_rot = _hand.rotation
	_arm.visible = true
	_sprite.visible = false
	_cube.visible = false
	Mc.clock.tick.connect(_on_tick)
	Mc.input.action_pressed.connect(_on_action)
	_edit_sub = Mc.events.on(&"block_edited", _on_block_edited)
	_Settings.shared().changed.connect(_sync_view)
	get_viewport().size_changed.connect(_sync_view)
	_sync_view.call_deferred()


# 退场对称退订：手持物随世界卸载被 free，残留订阅会在后续会话变成死后悬挂 handler
func _exit_tree() -> void:
	Mc.clock.tick.disconnect(_on_tick)
	Mc.input.action_pressed.disconnect(_on_action)
	if _edit_sub >= 0:
		Mc.events.off(_edit_sub)
		_edit_sub = -1


func bind(player) -> void:
	_player = player
	if player == null:
		return
	_apply_split_flag(player)
	player.inventory.changed.connect(_refresh)
	player.stats_changed.connect(_refresh)
	_refresh()


# R2 退路：held_split_viewport = false → Hand 改挂玩家相机（保留相对变换），关掉分视口容器
func _apply_split_flag(player) -> void:
	if ProjectSettings.get_setting("mc/hud/held_split_viewport", true):
		return
	var cam: Variant = player.get("_camera")
	if cam is Camera3D and _hand.get_parent() != cam:
		_hand.reparent(cam)
		visible = false


# 选中格 → 三态显示（空 → Arm；place_block 非空 → BlockCube；否则 ItemSprite）
func _refresh(_p: Variant = null) -> void:
	if _player == null:
		return
	var st: McStack = _player.inventory.get_slot(_player.selected_slot)
	var def: McItemDef = null
	if not st.is_empty() and Mc.items.has(st.item_id):
		def = Mc.items.get_def(st.item_id)
	_arm.visible = def == null
	_sprite.visible = def != null and def.place_block == &""
	_cube.visible = def != null and def.place_block != &""
	if _sprite.visible:
		_sprite.texture = def.icon
	if _cube.visible:
		var mesh := _cube.mesh as BoxMesh
		var mat := mesh.material as StandardMaterial3D
		if mat != null:
			mat.albedo_texture = def.icon


# 挥手触发（事件驱动，零轮询）：attack 动作按下 / 放置成功（cause == player_place）
func _on_action(name: StringName) -> void:
	if name == &"attack":
		swing()


# McEvents.emit 经 callv 展开载荷（API §3.10：pos / old / new / cause）
func _on_block_edited(_pos: Variant, _old: Variant, _new: Variant, cause: StringName) -> void:
	if cause == &"player_place":
		swing()


func swing() -> void:
	_t = int(_Rule.value(&"hand_swing_ticks"))
	_total = _t
	_apply_swing()


# 每 tick −1；进度 p = 1 − t / T → 弧线（sin(p·π)），暂停期间 tick 已停即自然冻结。
# R3-01 attack swing loop：按住 attack 挥完同 tick 立即续挥（末帧 p=1 与起点 p=0 同为 base 姿态，
# 循环无缝）；空闲（_t 已 0，如按下沿的 signal 挥手已被消费）也按住即起挥；松手 / 开屏阻断即停
func _on_tick(_n: int) -> void:
	if _t <= 0:
		if Mc.input != null and Mc.input.is_pressed(&"attack"):
			swing()
		return
	_t -= 1
	_apply_swing()
	if _t == 0 and Mc.input != null and Mc.input.is_pressed(&"attack"):
		swing()


func _apply_swing() -> void:
	var p := 1.0 - float(_t) / float(maxi(_total, 1))
	var s := sin(p * PI)
	_hand.rotation = Vector3(_base_rot.x - s * 0.5, _base_rot.y, _base_rot.z)
	_hand.position = Vector3(_base_pos.x, _base_pos.y - s * 0.5 * 0.5, _base_pos.z)


# 分视口画布 / 容器缩放与 HUD 主视口同步（hud_root._layout 同款数学）
func _sync_view() -> void:
	if Mc.hud == null or Mc.hud._viewport == null or _viewport == null:
		return
	_viewport.size = Mc.hud._viewport.size
	var r := maxi(1, int(round(get_viewport().get_final_transform().get_scale().x)))
	var k := float(Mc.hud._s) / float(r)
	scale = Vector2(k, k)
