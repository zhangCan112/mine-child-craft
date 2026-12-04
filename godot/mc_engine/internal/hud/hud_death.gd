## hud_death.gd — internal
## 职责：死亡屏基场景脚本（screen_id = death，票 W6-02 契约 2）——红底半透明遮罩 + 标题（缺省文本住场景）+ 得分行
##   （player.xp_level，订 stats_changed）+ 两按钮：Respawn → player.request_respawn()、Quit → 保存并退出
## interface: screen_id · bind(player) / unbind()（无 class_name；McHUD 订阅 player_died 开屏、player_respawned 关屏）
## 依赖: Mc（game 公开面 resume / end_world；hud / events 由 McHUD 持）、McPlayer（只读 xp_level / request_respawn）
## 可测性: headless GUT tests/unit/test_death_respawn.gd（按钮 pressed 直发）；hud_shot 桌面截图
## 禁止事项: 不做死亡消息 / 死因文本（W11 后）；不碰暂停 / title 屏；不挂皮肤脚本（皮肤场景只覆盖外观）
extends Control

var screen_id: StringName = &"death"
var _player = null
var _score_prefix: String = "Score:"  # 场景缺省文本（票 W6-02 契约 2：缺省文本住场景）

@onready var _lbl_score: Label = $Score


func _ready() -> void:
	# 缺省文本住场景；包提供 death.title / death.respawn / death.quit / death.score 翻译键时覆盖
	_apply_text($Title, "death.title")
	_apply_text($BtnRespawn, "death.respawn")
	_apply_text($BtnQuit, "death.quit")
	_score_prefix = _tr_or("death.score", _lbl_score.text)
	$BtnRespawn.pressed.connect(_on_respawn)
	$BtnQuit.pressed.connect(_on_quit)


func _tr_or(key: String, fallback: String) -> String:
	var s := tr(key)
	return s if s != key else fallback


func _apply_text(lbl: Node, key: String) -> void:
	lbl.text = _tr_or(key, lbl.text)


# McHUD._open_screen 以 bind(model) 建屏；model = 玩家（death 屏唯一来源）
func bind(player) -> void:
	_player = player
	if _player != null:
		_player.stats_changed.connect(_on_stats)
		_on_stats(_player)


func unbind() -> void:
	if _player != null and is_instance_valid(_player) \
			and _player.stats_changed.is_connected(_on_stats):
		_player.stats_changed.disconnect(_on_stats)
	_player = null


func _on_stats(_pl) -> void:
	if _player != null and is_instance_valid(_player):
		_lbl_score.text = _score_prefix + " " + str(_player.xp_level)


func _on_respawn() -> void:
	if _player != null and is_instance_valid(_player):
		_player.request_respawn()


# 保存并退出：只走 Mc.game 公开面（resume → end_world(true)）——end_world 内部已把 _do_end 延后挂到 Mc.game，
# 本屏随后被关屏释放也不影响存档协程；不 await（await 句柄不可挂关屏即释放的屏上）
func _on_quit() -> void:
	Mc.game.resume()
	Mc.game.end_world(true)
