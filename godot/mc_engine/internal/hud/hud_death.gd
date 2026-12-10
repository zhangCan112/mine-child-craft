extends Control

var screen_id: StringName = &"death"
var _player = null
var _score_prefix: String = "Score:"

@onready var _lbl_score: Label = $Score

func _ready() -> void:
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

func _on_quit() -> void:
	Mc.game.resume()
	Mc.game.end_world(true)
