## mc_hud.gd — public
## 职责：McHUD 服务（Mc.hud，恰 5 成员）——皮肤登记 / 切换（随包回滚，票 W11-01 G2）、屏幕栈开 / 关、toast、内部 _open_screen / 屏幕栈与输入阻断 / 指针锁定 / mc_bare 回落 / 世界起止钩（票 W3-03，plan §1.9）；
##   death 屏随 player_died / player_respawned 事件开 / 关（票 W6-02）；票 W10-02：set_skin 运行期热重建常驻（屏幕栈不动）+ 按 skin.touch 切 McInput 触控模式 + 挂内部组件 touch_controls + 开局按 is_touch 自动选皮（消 vanilla_pack 反射）；成员数 5 不变
## interface: register_skin(skin) / set_skin(id) / open(screen, blocks_input) / close(screen) / toast(text, seconds)
## 依赖: Mc（input / game / clock / packs / items）、internal/hud/{hud_root,mc_bare/*}、public/hud/touch_controls_base.tscn、McHudSkin
## 可测性: headless GUT tests/unit/test_container.gd（零包 T3 + 开屏阻断）+ test_hud_touch_skin.gd（热重建 / 自动选皮 / 控件几何）；重建细节见 _rebuild_residents 注释（R7：只动 _residents）
## 禁止事项: 公开成员恒 5（T1）；不做组件实装 / 缩放（W4-01）/ 暂停设置页（W4-03）；不建第二个 GrabbedItemStackView；皮肤 id 常量 = API §3.8 已点名 id（零包 _skins 只有 mc_bare 不受影响）
class_name McHUD
extends Node

const _HudRoot := preload("res://mc_engine/internal/hud/hud_root.gd")
const _LabelBase := preload("res://mc_engine/internal/hud/mc_bare/label_base.tscn")
const _Settings := preload("res://mc_engine/internal/settings.gd")
# 票 W10-02：两套内置皮肤 id（API §3.8 点名；自动选皮用）与触控控件基场景
const _TOUCH_SKIN := &"bedrock_touch"
const _DESKTOP_SKIN := &"java_desktop"

# 皮肤登记表：id → McHudSkin
var _skins: Dictionary = {}
# 票 W11-01 G2：皮肤归属（皮肤 id → 包 id；McPacks._begin_pack 写 _loading_id，卸包按包回滚）
var _skin_owner: Dictionary = {}
var _loading_id: StringName = &""
var _current_skin: StringName = &"mc_bare"
# 屏幕栈（栈顶 = back）
var _stack: Array[Control] = []
# 常驻组件挂点：id → Control（世界期间存在；实装 W4-01 七组件 + debug 占位，W4-03 补 held/pause/debug）
var _residents: Dictionary = {}
var _root: CanvasLayer = null
var _viewport: SubViewport = null
var _blocked: bool = false
var _player = null
# 当前 GUI scale（hud_root._layout 写回；hud_shot 像素断言经 Mc.hud.get("_s") 取，票 W4-01 提示）
var _s: int = 1
# 常驻组件 id（票 W4-03 契约 6：crosshair…item_name + held_item + debug；场景解析
# 皮肤 → 基场景 → mc_bare 占位回落）；held_item 特例挂 hud_root（z 序在屏幕层之下）
var _resident_ids: Array = [
	&"crosshair", &"hotbar", &"xp", &"health", &"hunger", &"air", &"item_name",
	&"held_item", &"debug",
]
# toast 队列：[{node, left}]（按 Mc.clock 计）
var _toasts: Array = []
# 票 W6-03 契约 5：水下色覆盖（hud_root 建一次置子 Viewport 第 0 子节点；这里只切 visible）
var _water_overlay: Control = null
var _water_shown: bool = false


func _ready() -> void:
	# 用户设置先读（hud_root._layout 经 Settings.gui_scale 取，票 W4-01 契约 7）
	_Settings.load()
	# 零包可启动（契约 7）：先注册 mc_bare 皮肤并设为当前
	var skin := load("res://mc_engine/internal/hud/mc_bare/skin.tres") as McHudSkin
	_skins[skin.id] = skin
	_current_skin = skin.id
	# 票 W4-03 契约 5：持久化皮肤已登记 → 生效（包皮肤晚于 _ready 注册，register_skin 再补检查）
	if _Settings.skin() != "" and _skins.has(StringName(_Settings.skin())):
		set_skin(StringName(_Settings.skin()))
	_ensure_root()
	# Mc.input 在门面加载序中后于 hud 创建（… save → hud → audio → input …）→ 延后一拍接动作信号
	_connect_input.call_deferred()
	Mc.clock.tick.connect(_on_tick)
	# 票 W6-02：death 屏开 / 关走引擎事件（HUD 只收"状态→显示"事件，P2；McPlayer 不必穿 Mc.hud 私有缝——T8 棘轮）
	Mc.events.on(&"player_died", _on_player_died)
	Mc.events.on(&"player_respawned", _on_player_respawned)


# 票 W6-02：致命伤 → 开 death 屏（阻断输入、指针可见；bind(player) 订 stats_changed 显示等级）
func _on_player_died(player) -> void:
	_open_screen(&"death", player)


# 票 W6-02：request_respawn → player_respawned → 关 death 屏（含其上；先 unbind 退订 stats_changed）
func _on_player_respawned(_player) -> void:
	_close_screen_id(&"death")


func _connect_input() -> void:
	if Mc.input != null and not Mc.input.action_pressed.is_connected(_on_action):
		Mc.input.action_pressed.connect(_on_action)


# 皮肤登记：仅包 _setup 期（照 Mc.packs._loading_id 守卫）；同 id 覆盖
func register_skin(skin: McHudSkin) -> void:
	if Mc.packs != null and Mc.packs._loading_id == &"":
		push_error("McHUD.register_skin：仅包 _setup 期可调用（%s 被忽略）" % skin.id)
		return
	if skin == null or skin.id == &"":
		push_error("McHUD.register_skin：skin 为空或 id 为空，忽略")
		return
	_skins[skin.id] = skin
	_skin_owner[skin.id] = _loading_id
	# 票 W4-03 契约 5 补充：持久化皮肤与本包 id 相同 → 即刻生效（_ready 时本包未载入，
	# 仅 _ready 检查会漏 vanilla 等后注册皮肤）
	if _Settings.skin() == String(skin.id):
		set_skin(skin.id)


# 已登记皮肤 id 列表（内部；设置页皮肤下拉项，票 W4-03 提示）
func _skin_ids() -> Array:
	return _skins.keys()


# 切皮肤：缺 → mc_bare；世界已起 → 立即热重建常驻组件（栈内屏幕保持到关闭，下次开屏用新皮肤，票 W10-02）；
# 世界未起只记 _current_skin；按 skin.touch 切 McInput 触控模式（两套语义同一组动作，🔴1）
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


# 开屏入栈；blocks_input = true → 阻断输入 + 指针可见 + 释放全部 mc_* 动作
func open(screen: Control, blocks_input := true) -> void:
	if screen == null:
		return
	if not _stack.has(screen):
		_stack.append(screen)
	if blocks_input and not _blocked:
		_blocked = true
		_set_input_blocked(true)
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		for act in InputMap.get_actions():
			if String(act).begins_with("mc_"):
				Input.action_release(act)


# 关屏：弹到该屏含其上（逐屏 unbind → queue_free）；栈空且曾阻断 → 指针捕获 + 解除阻断
func close(screen: Control) -> void:
	if screen == null or not _stack.has(screen):
		return
	while not _stack.is_empty():
		var top: Control = _stack.pop_back()
		if top.has_method("unbind"):
			top.unbind()
		top.queue_free()
		if top == screen:
			break
	if _stack.is_empty():
		_release_block()


# 关栈中该 id 的屏（含其上；票 W6-02 契约 2）：找到最深匹配 → 逐屏 unbind → queue_free，
# 阻断翻转同 close 口径（先 unbind 再关——death 屏 unbind 退订 stats_changed）
func _close_screen_id(id: StringName) -> void:
	var depth := -1
	for i in range(_stack.size() - 1, -1, -1):
		var s: Control = _stack[i]
		if "screen_id" in s and s.get("screen_id") == id:
			depth = i
			break
	if depth < 0:
		return
	while _stack.size() > depth:
		var top: Control = _stack.pop_back()
		if top.has_method("unbind"):
			top.unbind()
		top.queue_free()
	if _stack.is_empty():
		_release_block()


# 解除输入阻断（曾阻断才动）：指针捕获 + 放行 Mc.input——close / _close_screen_id / _close_all 共用口径
func _release_block() -> void:
	if not _blocked:
		return
	_blocked = false
	_set_input_blocked(false)
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


# 输入阻断合流（open / _release_block 共用一处 seam，T8 口径）
func _set_input_blocked(b: bool) -> void:
	if Mc.input != null:
		Mc.input._set_blocked(b)


# toast：文本标签显示 seconds 秒（按 Mc.clock 计；2.0 为 API §3.8 签名缺省）
func toast(text: String, seconds := 2.0) -> void:  # t3:allow 2.0 = API §3.8 签名缺省（票 W3-03 契约 11）
	_ensure_root()
	var label := Label.new()
	label.text = text
	_viewport.add_child(label)
	_toasts.append({"node": label, "left": int(seconds * 20)})  # t3:allow 20 = 每秒刻数（clock 结构常量）


# ===== 内部（下划线，不计 T1） =====

# ===== McPacks._registries() 协议（票 W11-01 G2：皮肤随包回滚，与 blocks / items / recipes 同一 _begin/_end/_rollback）=====

func _begin_pack(id: StringName) -> void:
	_loading_id = id


func _end_pack() -> void:
	_loading_id = &""


# 卸载回滚：摘除本包注册的皮肤；当前皮肤被摘 → 回落 mc_bare（set_skin 同口径：触控模式 + 常驻热重建）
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


# HUD 根树惰性建（hud_root 建一次；GrabbedItemStackView 全树唯一由其保证）
func _ensure_root() -> void:
	if _root != null and is_instance_valid(_root):
		return
	_root = _HudRoot.new()
	_root.name = "HudRoot"
	add_child(_root)
	_viewport = _root.viewport
	_water_overlay = _root.viewport.get_node_or_null("WaterOverlay")  # 票 W6-03


# 屏幕来源（契约 11）：皮肤 scenes → public/hud/<id>_base.tscn → mc_bare 标签回落；
# 实例化入 HUD 子视口 → 写 screen_id → 写 _screen_pos（W5-03：熔炉屏按 pos 过滤进度事件，
# 实例有该成员才写）→ bind(model) → open(node, true)
func _open_screen(id: StringName, model, pos := Vector3i.ZERO) -> Control:
	var packed := _resolve_scene(id)
	if packed == null:
		push_error("McHUD._open_screen：屏幕场景缺失（%s）" % id)
		return null
	var node: Control = packed.instantiate()
	if "screen_id" in node:
		node.set("screen_id", id)
	if "_screen_pos" in node:
		node.set("_screen_pos", pos)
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


# 引擎自处理动作（plan §1.9）：E 物品栏 / ESC 关栈顶或暂停 / F3 debug 组件取反；
# 世界未起（player == null）时忽略
func _on_action(action: StringName) -> void:
	if Mc.game == null or Mc.game.player == null:
		return
	if action == &"inventory":
		_open_screen(&"inventory", Mc.game.player)
	elif action == &"pause":
		if not _stack.is_empty():
			close(_stack.back())
		else:
			Mc.game.pause()
			_open_screen(&"pause", null)
	elif action == &"debug":
		var d: Control = _residents.get(&"debug")
		if d != null and is_instance_valid(d):
			d.visible = not d.visible


# 世界开始（McGame._do_start 玩家入树后调）：指针捕获 + 记玩家 + 自动选皮（票 W10-02）+ 实例化皮肤常驻组件
func _on_world_started() -> void:
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	_player = Mc.game.player
	_ensure_root()
	_auto_select_skin()
	_build_residents()


# 票 W10-02 契约 2 ②：设置无皮肤 + 当前 mc_bare + 两套内置皮肤已登记 → 按 Mc.input.is_touch 自动选
func _auto_select_skin() -> void:
	if _Settings.skin() != "" or _current_skin != &"mc_bare":
		return
	var want := _DESKTOP_SKIN
	if Mc.input != null and Mc.input.is_touch:
		want = _TOUCH_SKIN
	if _skins.has(want):
		set_skin(want)


# 常驻组件实例化（_resident_ids 缺的建；held_item 挂 hud_root 根并移到最底——z 序在屏幕层之下，票 W4-03 契约 6）
# + skin.touch 真时额外实例化内部组件 touch_controls（场景：皮肤 scenes → public 基场景 → 无则跳过）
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


# 票 W10-02 契约 2 ①：热重建常驻（set_skin 运行期调用）——旧节点改名 + queue_free（同帧重实例化不撞名；
# held_item 分视口关掉时 Hand 挂在玩家相机下、不随容器回收 → 单独释放）→ 重跑组件段；屏幕栈 / 光标栈不动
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


# 世界结束（McGame._do_end 前调）：关全部屏 + 卸常驻 + 指针回可见
func _on_world_ended() -> void:
	_close_all()
	for id_v: Variant in _residents.keys():
		var node: Control = _residents[id_v]
		if is_instance_valid(node):
			node.queue_free()
	_residents.clear()
	_player = null
	_water_shown = false  # 票 W6-03：世界结束覆盖复位（下个世界由轮询重判）
	if _water_overlay != null and is_instance_valid(_water_overlay):
		_water_overlay.visible = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


# 清栈（不逐屏走 close 的阻断翻转，末尾统一解除）
func _close_all() -> void:
	while not _stack.is_empty():
		var top: Control = _stack.pop_back()
		if is_instance_valid(top):
			if top.has_method("unbind"):
				top.unbind()
			top.queue_free()
	_release_block()
	# W5 审查 §2：toast 标签随清栈释放 + 队列清空（原不随 _on_world_ended 清 → 跨会话残留）
	for t in _toasts:
		var node: Control = t.get("node")
		if node != null and is_instance_valid(node):
			node.queue_free()
	_toasts.clear()


# toast 到期回收（按 Mc.clock 计）+ 水下覆盖轮询（票 W6-03：读 player 的 _head_in_water 字段，
# 只在变化时切一次 visible——T8 棘轮口径，不走 Mc.world seam）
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


# 票 W6-03 契约 5：眼格入水 → 覆盖可见；出水复原。变化才写——比对覆盖**实际**可见态而非缓存
#（票 R2-02 缺陷段：场景缺省可见 + 只比缓存 ⇒ 陆地上从未入水时全程蒙一层水色，整屏偏暗）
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
