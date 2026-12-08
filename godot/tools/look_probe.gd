## look_probe.gd — tools
## 职责：R2-01 鼠标视角诊断探针——桌面非 headless 起 vanilla + start_world（slot −1 不落盘），打印 InputEventMouseMotion → Mc.input.look_delta() → 玩家 yaw / pitch 链路与帧序相位，600 物理帧后自动退出
## interface: 无（独立场景 tools/look_probe.tscn；--quit-after 或 _FRAMES 帧自退）
## 依赖: Mc 门面、packs/vanilla（白盒读 Mc.input._frames / Mc.game.player._f 仅为诊断相位，tools 不在 T8 扫描域）
## 可测性: 桌面实跑 Godot_v4.7.2-stable_win64.exe --path godot res://tools/look_probe.tscn，外部用 SendInput / parse_input_event 注入鼠标移动
## 禁止事项: 不改引擎状态；不落盘；不进 T1 / T2 / T3 扫描域
extends Node

const _FRAMES := 600  # 物理帧上限（60 Hz ≈ 10 s）
var _n: int = 0
var _motions: int = 0
var _seen: int = 0  # 物理帧里 _look 非零的帧数（诊断 McInput 是否真的累计到）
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
