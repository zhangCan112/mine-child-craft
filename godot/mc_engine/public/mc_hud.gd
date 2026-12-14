class_name McHUD
extends Node

const _HudRoot := preload("res://mc_engine/internal/hud/hud_root.gd")
const _LabelBase := preload("res://mc_engine/internal/hud/mc_bare/label_base.tscn")
const _Settings := preload("res://mc_engine/internal/settings.gd")
const _Theme := preload("res://mc_engine/internal/hud/hud_theme.tres")

const _TOUCH_SKIN := &"bedrock_touch"
const _DESKTOP_SKIN := &"java_desktop"

var _skins: Dictionary = {}

var _skin_owner: Dictionary = {}
var _loading_id: StringName = &""
var _current_skin: StringName = &"mc_bare"

var _stack: Array[Control] = []

var _residents: Dictionary = {}
var _root: CanvasLayer = null
var _viewport: SubViewport = null
var _blocked: bool = false
var _player = null

var _s: int = 1

var _resident_ids: Array = [
	&"crosshair", &"hotbar", &"xp", &"health", &"hunger", &"air", &"item_name",
	&"held_item", &"debug",
]

var _toasts: Array = []

var _water_overlay: Control = null
var _water_shown: bool = false

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_Settings.load()
	var skin := load("res://mc_engine/internal/hud/mc_bare/skin.tres") as McHudSkin
	_skins[skin.id] = skin
	_current_skin = skin.id
	if _Settings.skin() != "" and _skins.has(StringName(_Settings.skin())):
		set_skin(StringName(_Settings.skin()))
	_ensure_root()
	_connect_input.call_deferred()
	Mc.clock.tick.connect(_on_tick)
	Mc.events.on(&"player_died", _on_player_died)
	Mc.events.on(&"player_respawned", _on_player_respawned)

func _on_player_died(player) -> void:
	_open_screen(&"death", player)

func _on_player_respawned(_player) -> void:
	_close_screen_id(&"death")

func _connect_input() -> void:
	if Mc.input != null and not Mc.input.action_pressed.is_connected(_on_action):
		Mc.input.action_pressed.connect(_on_action)

func register_skin(skin: McHudSkin) -> void:
	if Mc.packs != null and Mc.packs._loading_id == &"":
		push_error("McHUD.register_skin：仅包 _setup 期可调用（%s 被忽略）" % skin.id)
		return
	if skin == null or skin.id == &"":
		push_error("McHUD.register_skin：skin 为空或 id 为空，忽略")
		return
	_skins[skin.id] = skin
	_skin_owner[skin.id] = _loading_id
	if _Settings.skin() == String(skin.id):
		set_skin(skin.id)

func _skin_ids() -> Array:
	return _skins.keys()

func set_skin(id: StringName) -> void:
	if not _skins.has(id):
		id = &"mc_bare"
	_current_skin = id
	if Mc.input != null:
		var skin: McHudSkin = _skins.get(id)
		_ensure_root()
		Mc.input._set_touch_mode(skin != null and skin.touch, _viewport)
	if _player != null and is_instance_valid(_player):
		_rebuild_residents()

func open(screen: Control, blocks_input := true) -> Control:
	if screen == null:
		return null
	var sid := _screen_id_of(screen)
	if sid != &"" and _dup_screen_id_of(sid):
		if screen.get_parent() == null:
			screen.queue_free()
		return null
	if screen.get_parent() == null:
		if sid != &"":
			var packed := _resolve_scene(sid)
			if packed != null and packed != _LabelBase \
					and packed.resource_path != "" \
					and packed.resource_path != screen.scene_file_path:
				var skinned: Control = packed.instantiate()
				if "screen_id" in skinned:
					skinned.set("screen_id", sid)
				screen.queue_free()
				screen = skinned
		_ensure_root()
		if screen.theme == null:
			screen.theme = _Theme
		_viewport.add_child(screen)
	if not _stack.has(screen):
		_stack.append(screen)
	if blocks_input and not _blocked:
		_blocked = true
		_set_input_blocked(true)
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		for act in InputMap.get_actions():
			if String(act).begins_with("mc_"):
				Input.action_release(act)
	return screen

func close(screen: Control) -> void:
	if screen == null or not _stack.has(screen):
		return
	var closed_pause := false
	while not _stack.is_empty():
		var top: Control = _stack.pop_back()
		if _screen_id_of(top) == &"pause":
			closed_pause = true
		if top.has_method("unbind"):
			top.unbind()
		top.queue_free()
		if top == screen:
			break
	if _stack.is_empty():
		if (closed_pause or (Mc.game != null and Mc.game.is_paused())) and Mc.game != null:
			Mc.game.resume()
		_release_block()

func _screen_id_of(s: Control) -> StringName:
	if "screen_id" in s:
		return s.get("screen_id")
	return &""

func _dup_screen_id_of(id: StringName) -> bool:
	if id == &"":
		return false
	for s: Control in _stack:
		if _screen_id_of(s) == id:
			return true
	return false

func _close_screen_id(id: StringName) -> void:
	var depth := -1
	for i in range(_stack.size() - 1, -1, -1):
		var s: Control = _stack[i]
		if _screen_id_of(s) == id:
			depth = i
			break
	if depth < 0:
		return
	var closed_pause := false
	while _stack.size() > depth:
		var top: Control = _stack.pop_back()
		if _screen_id_of(top) == &"pause":
			closed_pause = true
		if top.has_method("unbind"):
			top.unbind()
		top.queue_free()
	if _stack.is_empty():
		if (closed_pause or (Mc.game != null and Mc.game.is_paused())) and Mc.game != null:
			Mc.game.resume()
		_release_block()

func _release_block() -> void:
	if not _blocked:
		return
	_blocked = false
	_set_input_blocked(false)
	if Mc.game != null and Mc.game.player != null:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	else:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func _set_input_blocked(b: bool) -> void:
	if Mc.input != null:
		Mc.input._set_blocked(b)

func toast(text: String, seconds := 2.0) -> void:
	_ensure_root()
	var label := Label.new()
	label.text = text
	_viewport.add_child(label)
	_toasts.append({"node": label, "left": int(seconds * 20)})

func _begin_pack(id: StringName) -> void:
	_loading_id = id

func _end_pack() -> void:
	_loading_id = &""

func _rollback(id: StringName) -> void:
	var lost := false
	for sid_v in _skin_owner.keys():
		if _skin_owner[sid_v] != id:
			continue
		var sid: StringName = sid_v
		_skins.erase(sid)
		_skin_owner.erase(sid)
		if sid == _current_skin:
			lost = true
	if lost:
		set_skin(&"mc_bare")

func _ensure_root() -> void:
	if _root != null and is_instance_valid(_root):
		return
	_root = _HudRoot.new()
	_root.name = "HudRoot"
	add_child(_root)
	_viewport = _root.viewport
	_water_overlay = _root.viewport.get_node_or_null("WaterOverlay")

func _open_screen(id: StringName, model, pos := Vector3i.ZERO) -> Control:
	if _dup_screen_id_of(id):
		return null
	var packed := _resolve_scene(id)
	if packed == null:
		push_error("McHUD._open_screen：屏幕场景缺失（%s）" % id)
		return null
	var node: Control = packed.instantiate()
	if "screen_id" in node:
		node.set("screen_id", id)
	if "_screen_pos" in node:
		node.set("_screen_pos", pos)
	node.theme = _Theme
	_ensure_root()
	_viewport.add_child(node)
	if node.has_method("bind"):
		node.bind(model)
	open(node, true)
	return node

func _resolve_scene(id: StringName) -> PackedScene:
	var skin: McHudSkin = _skins.get(_current_skin)
	if skin != null and skin.scenes.has(id):
		var v: Variant = skin.scenes[id]
		if v is PackedScene:
			return v
		if v is String and ResourceLoader.exists(v):
			return load(v) as PackedScene
	var base := "res://mc_engine/public/hud/%s_base.tscn" % String(id)
	if ResourceLoader.exists(base):
		return load(base) as PackedScene
	return _LabelBase

func _on_action(action: StringName) -> void:
	if Mc.game == null or Mc.game.player == null:
		return
	if action == &"inventory":
		if not _stack.is_empty():
			var top: Control = _stack.back()
			if _screen_id_of(top) == &"inventory":
				_close_screen_id(&"inventory")
			return
		_open_screen(&"inventory", Mc.game.player)
	elif action == &"pause":
		if not _stack.is_empty():
			var top: Control = _stack.back()
			var tid := _screen_id_of(top)
			if tid == &"death" or tid == &"title":
				return
			if top.has_method("handle_pause_action"):
				top.call("handle_pause_action")
			else:
				close(top)
		else:
			Mc.game.pause()
			_open_screen(&"pause", null)
	elif action == &"debug":
		var d: Control = _residents.get(&"debug")
		if d != null and is_instance_valid(d):
			d.visible = not d.visible
	elif action == &"chat":
		if _stack.is_empty():
			_open_screen(&"chat", Mc.game.player)

func _on_world_started() -> void:
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	_player = Mc.game.player
	_ensure_root()
	_auto_select_skin()
	_build_residents()

func _auto_select_skin() -> void:
	if _Settings.skin() != "" or _current_skin != &"mc_bare":
		return
	var want := _DESKTOP_SKIN
	if Mc.input != null and Mc.input.is_touch:
		want = _TOUCH_SKIN
	if _skins.has(want):
		set_skin(want)

func _build_residents() -> void:
	var skin: McHudSkin = _skins.get(_current_skin)
	for id_v: Variant in _resident_ids:
		var id: StringName = id_v
		if _residents.has(id):
			continue
		var packed := _resolve_scene(id)
		if packed == null:
			continue
		var node: Control = packed.instantiate()
		if id == &"held_item":
			_root.add_child(node)
			_root.move_child(node, 0)
		else:
			_viewport.add_child(node)
		if node.has_method("bind"):
			node.bind(_player)
		_residents[id] = node
	if skin == null or not skin.touch or _residents.has(&"touch_controls"):
		return
	var packed_tc := _resolve_scene(&"touch_controls")
	if packed_tc == null or packed_tc == _LabelBase:
		return
	var tc: Control = packed_tc.instantiate()
	_viewport.add_child(tc)
	if tc.has_method("bind"):
		tc.bind(_player)
	_residents[&"touch_controls"] = tc

func _rebuild_residents() -> void:
	for id_v: Variant in _residents.keys():
		var node: Control = _residents[id_v]
		if not is_instance_valid(node):
			continue
		var hand: Variant = node.get("_hand")
		if hand is Node and is_instance_valid(hand) and hand.get_parent() != node.get_node_or_null("Viewport"):
			(hand as Node).queue_free()
		node.name = String(node.name) + "_old"
		node.queue_free()
	_residents.clear()
	_build_residents()
	_raise_stack()

func _raise_stack() -> void:
	if _viewport == null or not is_instance_valid(_viewport):
		return
	for s: Control in _stack:
		if is_instance_valid(s) and s.get_parent() == _viewport:
			_viewport.move_child(s, -1)

func _on_world_ended() -> void:
	_close_all()
	for id_v: Variant in _residents.keys():
		var node: Control = _residents[id_v]
		if is_instance_valid(node):
			node.queue_free()
	_residents.clear()
	_player = null
	_water_shown = false
	if _water_overlay != null and is_instance_valid(_water_overlay):
		_water_overlay.visible = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func _close_all() -> void:
	while not _stack.is_empty():
		var top: Control = _stack.pop_back()
		if is_instance_valid(top):
			if top.has_method("unbind"):
				top.unbind()
			top.queue_free()
	if Mc.game != null and Mc.game.is_paused():
		Mc.game.resume()
	_release_block()
	for t in _toasts:
		var node: Control = t.get("node")
		if node != null and is_instance_valid(node):
			node.queue_free()
	_toasts.clear()

func _on_tick(_n: int) -> void:
	_update_water_overlay()
	if _toasts.is_empty():
		return
	var alive: Array = []
	for t: Dictionary in _toasts:
		t["left"] = int(t["left"]) - 1
		var node: Control = t["node"]
		if int(t["left"]) > 0 and is_instance_valid(node):
			alive.append(t)
		elif is_instance_valid(node):
			node.queue_free()
	_toasts = alive

func _update_water_overlay() -> void:
	if _water_overlay == null or not is_instance_valid(_water_overlay):
		return
	var b := false
	if Mc.game != null and Mc.game.player != null:
		b = bool(Mc.game.player.get("_head_in_water"))
	if b == _water_overlay.visible:
		_water_shown = b
		return
	_water_shown = b
	_water_overlay.visible = b
