extends Node

const _FRAMES := 600
var _n: int = 0
var _motions: int = 0
var _seen: int = 0
var _yaw0: float = 0.0
var _pitch0: float = 0.0
var _started: bool = false

func _ready() -> void:
	print("[probe] headless=%s touchscreen=%s mouse_mode=%d" % [
		DisplayServer.get_name() == "headless", DisplayServer.is_touchscreen_available(), Input.mouse_mode])
	if not Mc.packs.has(&"vanilla"):
		Mc.packs.load("res://packs/vanilla")
	var done: Signal = Mc.game.start_world({"seed": 1, "save_slot": -1})
	var ok: bool = await done
	_started = true
	var p: McPlayer = Mc.game.player
	_yaw0 = p.rotation.y
	_pitch0 = p._camera.rotation.x
	print("[probe] world_started ok=%s mouse_mode=%d is_touch=%s touch_mode=%s blocked=%s yaw0=%.4f pitch0=%.4f" % [
		ok, Input.mouse_mode, Mc.input.is_touch, Mc.input._touch_mode, Mc.input._blocked, _yaw0, _pitch0])

func _input(event: InputEvent) -> void:
	if not (event is InputEventMouseMotion):
		return
	_motions += 1
	var p: McPlayer = Mc.game.player if _started else null
	if _motions <= 12 or _motions % 50 == 0:
		print("[probe] motion#%d rel=%s vel=%s dev=%d look_delta=%s _look=%s blocked=%s in_proc_input=%s handled=%s yaw=%.4f pitch=%.4f mouse_mode=%d" % [
			_motions, str(event.relative), str(event.velocity), event.device, str(Mc.input.look_delta()),
			str(Mc.input._look), Mc.input._blocked, Mc.input.is_processing_input(), get_viewport().is_input_handled(),
			p.rotation.y if p != null else 0.0, p._camera.rotation.x if p != null else 0.0, Input.mouse_mode])

func _physics_process(_delta: float) -> void:
	if not _started:
		return
	_n += 1
	var p: McPlayer = Mc.game.player
	if _n <= 6 or _n % 60 == 0:
		print("[probe] frame=%d input_frames=%d player_f=%d look_delta=%s yaw_delta=%.5f pitch_delta=%.5f blocked=%s" % [
			_n, Mc.input._frames, p._f, str(Mc.input.look_delta()), p.rotation.y - _yaw0,
			p._camera.rotation.x - _pitch0, Mc.input._blocked])
	if Mc.input._look != Vector2.ZERO:
		_seen += 1
		if _seen <= 6:
			print("[probe] physics-after-motion#%d frame=%d _look=%s player_f=%d yaw_delta=%.5f" % [
				_seen, _n, str(Mc.input._look), p._f, p.rotation.y - _yaw0])
	if _n >= _FRAMES:
		print("[probe] END motions=%d physics_frames_with_look=%d yaw_delta=%.5f pitch_delta=%.5f" % [
			_motions, _seen, p.rotation.y - _yaw0, p._camera.rotation.x - _pitch0])
		Mc.game.end_world(false)
		await get_tree().process_frame
		get_tree().quit()
