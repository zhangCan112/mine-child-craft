## mc_audio.gd — public
## 职责：McAudio 服务（Mc.audio，恰 6 成员，票 W4-03 契约 4）——记表 / stub / set_volume 实装
## interface: register_sounds / play / set_music / stop_music / play_voice -> Signal / set_volume
## 依赖: AudioServer（仅本文件，T2 口径）、internal/one_shot、internal/settings（启动回放音量）
## 可测性: headless GUT tests/unit/test_pause_settings.gd（⑤ 音量 → 总线 dB / 静音）
## 禁止事项: 不做音效实装（P-06，M2）；不加公开成员（T1 登记 6）；play 只记表不发声
## 详情：set_volume(bus) 缺 → 回退 Master；linear 钳 0–1，≤ 0 → mute；_ready 回放持久化音量
class_name McAudio
extends Node

const _OneShot := preload("res://mc_engine/internal/one_shot.gd")

# 声音事件表：event → 资源路径数组（只记表，M2 实装播放）
var _sounds: Dictionary = {}


func _ready() -> void:
	# 设置已由 McHUD._ready（先于本服务）加载 → 回放持久化音量（票 W4-03 契约 5）
	set_volume(&"master", _Settings_volume())


# settings.gd 为 internal 静态单例，经 preload 别名读（T2：public 禁引用 internal 非下划线常量，
# 静态方法调用不受限）——薄封装便于单测断言
func _Settings_volume() -> float:
	return (load("res://mc_engine/internal/settings.gd") as GDScript).volume_master()


func register_sounds(map: Dictionary) -> void:
	for k: Variant in map:
		_sounds[k] = map[k]


# stub（P-06，M2）：查表计数，不发声；at / pitch 仅为 API §3.9 签名占位
func play(event: StringName, at := Vector3.INF, pitch := 1.0) -> void:
	_sounds.get(event)


func set_music(_mood: StringName) -> void:
	pass  # stub（M2）


func stop_music(_fade := 1.0) -> void:
	pass  # stub（M2）


# stub：M1 语音未实装 → 返回立即发 false（"failed"）的一次性信号（票 W4-03 契约 4）
func play_voice(_line_id: StringName) -> Signal:
	var shot := _OneShot.new()
	shot.fail()
	return shot.done


# 实装：bus 缺 → 回退 Master；linear 钳 0–1 → bus_volume_db；≤ 0 → mute
func set_volume(bus: StringName, linear: float) -> void:
	var idx := AudioServer.get_bus_index(String(bus))
	if idx < 0:
		idx = AudioServer.get_bus_index("Master")
	if idx < 0:
		return
	var v := clampf(linear, 0.0, 1.0)
	AudioServer.set_bus_volume_db(idx, linear_to_db(v))
	AudioServer.set_bus_mute(idx, v <= 0.0)  # t3:allow 0.0 = 静音阈值（API §3.9 set_volume 语义）
