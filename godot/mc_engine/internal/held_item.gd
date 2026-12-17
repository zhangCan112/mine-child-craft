extends "res://mc_engine/internal/hud/hud_resident.gd"

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Settings := preload("res://mc_engine/internal/settings.gd")
const _OFFHAND := 20 * 2

var _t: int = 0
var _total: int = 0
var _base_pos: Vector3 = Vector3.ZERO
var _base_rot: Vector3 = Vector3.ZERO
var _edit_sub: int = -1
var _view_sub: int = -1
var _split_cam: bool = false
var _view_hidden: bool = false

@onready var _viewport: SubViewport = $Viewport
@onready var _hand: Node3D = $Viewport/Hand
@onready var _arm: MeshInstance3D = $Viewport/Hand/Arm
@onready var _hold_flat: Node3D = $Viewport/Hand/HoldFlat
@onready var _hold_tool: Node3D = $Viewport/Hand/HoldTool
@onready var _hold_crossbow: Node3D = $Viewport/Hand/HoldCrossbow
@onready var _hold_shield: Node3D = $Viewport/Hand/HoldShield
@onready var _sprite: Sprite3D = $Viewport/Hand/ItemSprite
@onready var _cube: MeshInstance3D = $Viewport/Hand/BlockCube
@onready var _left_hand: Node3D = $Viewport/LeftHand
@onready var _left_hold_flat: Node3D = $Viewport/LeftHand/HoldFlat
@onready var _left_hold_tool: Node3D = $Viewport/LeftHand/HoldTool
@onready var _left_hold_crossbow: Node3D = $Viewport/LeftHand/HoldCrossbow
@onready var _left_hold_shield: Node3D = $Viewport/LeftHand/HoldShield
@onready var _left_sprite: Sprite3D = $Viewport/LeftHand/ItemSprite
@onready var _left_cube: MeshInstance3D = $Viewport/LeftHand/BlockCube

func _build() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_base_pos = _hand.position
	_base_rot = _hand.rotation
	_arm.visible = true
	_sprite.visible = false
	_cube.visible = false
	_left_hand.visible = false
	_left_sprite.visible = false
	_left_cube.visible = false
	Mc.clock.tick.connect(_on_tick)
	Mc.input.action_pressed.connect(_on_action)
	_edit_sub = Mc.events.on(&"block_edited", _on_block_edited)
	_view_sub = Mc.events.on(&"view_changed", _on_view_changed)
	_Settings.shared().changed.connect(_sync_view)
	get_viewport().size_changed.connect(_sync_view)
	_sync_view.call_deferred()

func _exit_tree() -> void:
	Mc.clock.tick.disconnect(_on_tick)
	Mc.input.action_pressed.disconnect(_on_action)
	if _edit_sub >= 0:
		Mc.events.off(_edit_sub)
		_edit_sub = -1
	if _view_sub >= 0:
		Mc.events.off(_view_sub)
		_view_sub = -1

func _wire(player) -> void:
	super(player)
	_apply_split_flag(player)

func _apply_split_flag(player) -> void:
	if ProjectSettings.get_setting("mc/hud/held_split_viewport", true):
		return
	var cam: Variant = player.get("_camera")
	if cam is Camera3D and _hand.get_parent() != cam:
		_hand.reparent(cam)
		if _left_hand.get_parent() != cam:
			_left_hand.reparent(cam)
		_split_cam = true
		visible = false

func _on_view_changed(_who, mode: int) -> void:
	_view_hidden = mode != 0
	_sync_visible()

func _sync_visible() -> void:
	visible = not _split_cam and not _view_hidden

func _stack_def(stack: McStack) -> McItemDef:
	if stack.is_empty() or not Mc.items.has(stack.item_id):
		return null
	return Mc.items.get_def(stack.item_id)

func _refresh(_p: Variant = null) -> void:
	if _player == null:
		return
	var def := _stack_def(_player.inventory.get_slot(_player.selected_slot))
	_arm.visible = true
	_sprite.visible = def != null and def.place_block == &""
	_cube.visible = def != null and def.place_block != &""
	if _sprite.visible:
		_sprite.texture = def.icon
		_sprite.transform = _hold_anchor(def).transform
	if _cube.visible:
		var mesh := _cube.mesh as BoxMesh
		var mat := mesh.material as StandardMaterial3D
		if mat != null:
			mat.albedo_texture = def.icon
	var off_def := _stack_def(_player.inventory.get_slot(_OFFHAND))
	_left_hand.visible = off_def != null
	_left_sprite.visible = off_def != null and off_def.place_block == &""
	_left_cube.visible = off_def != null and off_def.place_block != &""
	if _left_sprite.visible:
		_left_sprite.texture = off_def.icon
		_left_sprite.transform = _hold_left_anchor(off_def).transform
	if _left_cube.visible:
		var lmesh := _left_cube.mesh as BoxMesh
		var lmat := lmesh.material as StandardMaterial3D
		if lmat != null:
			lmat.albedo_texture = off_def.icon

func _is_tool_like(def: McItemDef) -> bool:
	if def.tags.has(&"handheld"):
		return true
	if def.tool.is_empty():
		return false
	match String(def.tool.get("type", "")):
		"sword", "axe", "pickaxe", "shovel", "hoe", "trident", "shears", "bow":
			return true
	return false

func _hold_anchor(def: McItemDef) -> Node3D:
	if def == null:
		return _hold_flat
	if _is_tool_like(def):
		return _hold_tool
	if not def.tool.is_empty():
		match String(def.tool.get("type", "")):
			"crossbow":
				return _hold_crossbow
			"shield":
				return _hold_shield
	return _hold_flat

func _hold_left_anchor(def: McItemDef) -> Node3D:
	if def == null:
		return _left_hold_flat
	if _is_tool_like(def):
		return _left_hold_tool
	if not def.tool.is_empty():
		match String(def.tool.get("type", "")):
			"crossbow":
				return _left_hold_crossbow
			"shield":
				return _left_hold_shield
	return _left_hold_flat

func _on_action(name: StringName) -> void:
	if name == &"attack":
		swing()

func _on_block_edited(_pos: Variant, _old: Variant, _new: Variant, cause: StringName) -> void:
	if cause == &"player_place":
		swing()

func swing() -> void:
	_t = int(_Rule.value(&"hand_swing_ticks"))
	_total = _t
	_apply_swing()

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

func _sync_view() -> void:
	if Mc.hud == null or Mc.hud._viewport == null or _viewport == null:
		return
	_viewport.size = Mc.hud._viewport.size
	var r := maxi(1, int(round(get_viewport().get_final_transform().get_scale().x)))
	var k := float(Mc.hud._s) / float(r)
	scale = Vector2(k, k)
