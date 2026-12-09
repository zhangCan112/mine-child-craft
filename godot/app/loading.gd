## loading.gd — app
## 职责：W2-06 临时 loading 页 —— 全屏纯色 + "加载中…" + 进度条；订阅 Mc.world.chunk_ready，对切比雪夫 ≤ ready_radius 的列计数到 (2r+1)² → 发 finished、隐藏；进场时长写 user://bench/entry.json。票 R2-06：计数半径改用进场就绪圈内圈 ready_radius（与 start_world 同口径，缺省 mini(2, radius)）；entry_s 自此为「内圈就绪」口径（与 2026-12-04 的 8.6 s「R 全就绪」不可直接比）；全量 R 仍在后台加载。
## interface: start(world_done: Signal, radius: int, ready_radius := -1) · signal finished（临时组件，M1-17 替换）；票 R3-03 C5：本页是 play.tscn 常驻子节点（复用，start 复位计数并摘旧订阅）
## 依赖: Mc 门面（world.chunk_ready / spawn_point；只用公开 API）
## 可测性: Web 实机经 tools/pages/bench_web 页；进场秒数由 bench JSON 记录，桌面不挂载
## 禁止事项: 不做皮肤 / 动画 / 进度百分比细节；不判预算（判定在 tools/pages/bench_web）
extends Control

signal finished

var _radius := 2  # 进场就绪圈内圈半径（计数口径，票 R2-06）
var _view_radius := 6  # 视距 R（只写 bench 记录用）
var _center := Vector2i.ZERO
var _count := 0
var _t0 := 0


func _ready() -> void:
	var bg := ColorRect.new()
	bg.color = Color(0.08, 0.09, 0.11)
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	var label := Label.new()
	label.text = "加载中…"
	label.set_anchors_preset(Control.PRESET_CENTER)
	add_child(label)
	var bar := ProgressBar.new()
	bar.set_anchors_preset(Control.PRESET_CENTER)
	bar.position += Vector2(-100, 30)
	bar.size = Vector2(200, 12)
	add_child(bar)


# world_done：start_world 的完成信号（本页只等 chunk_ready 到齐，不 await 它也可；订阅在 start 内挂）
# ready_radius < 0 → mini(2, radius)（与 McGame._do_start 缺省同口径）；> radius 钳到 radius
func start(world_done: Signal, radius: int, ready_radius := -1) -> void:
	_view_radius = radius
	_radius = mini(2, radius) if ready_radius < 0 else clampi(ready_radius, 0, radius)
	_count = 0
	_t0 = Time.get_ticks_usec()
	visible = true
	# 票 R3-03 C5：本页改为 play.tscn 常驻子节点（复用）→ 重进前先摘旧订阅，防同一信号重复挂
	if Mc.world.chunk_ready.is_connected(_on_chunk_ready):
		Mc.world.chunk_ready.disconnect(_on_chunk_ready)
	Mc.world.chunk_ready.connect(_on_chunk_ready)
	# 进场结束兜底：start_world 完成（超时放行路径）也放行，避免死等
	world_done.connect(_on_world_done)


func _on_chunk_ready(cx: int, cz: int) -> void:
	var sp: Vector3 = Mc.world.spawn_point
	if sp == Vector3.ZERO:
		return  # 出生点未定（候选搜索期）：等后续信号（数据环列也会发）触发重计
	_center = Vector2i(int(sp.x) >> 4, int(sp.z) >> 4)
	# 每次信号按 READY 重计圈内列数（信号可能早于出生点确定而漏计；
	# is_loaded 只到 GENERATED，READY 口径用 _column_at 白盒判定，同 tools/pages/bench_web._cols_ready）
	var need := (2 * _radius + 1) * (2 * _radius + 1)
	var n := 0
	for dx in range(-_radius, _radius + 1):
		for dz in range(-_radius, _radius + 1):
			var col = Mc.world._column_at(_center + Vector2i(dx, dz))
			if col != null and col.state >= 5:
				n += 1
	_count = n
	if _count >= need:
		_finish()


func _on_world_done(_ok: bool) -> void:
	# spawn 区就绪但信号口径未满（理论不发生）：以 spawn 圈重算
	if _count < (2 * _radius + 1) * (2 * _radius + 1):
		_count = (2 * _radius + 1) * (2 * _radius + 1)
	_finish()


func _finish() -> void:
	if not Mc.world.chunk_ready.is_connected(_on_chunk_ready):
		return
	Mc.world.chunk_ready.disconnect(_on_chunk_ready)
	var entry_s := float(Time.get_ticks_usec() - _t0) / 1000000.0
	var dir := "user://bench"
	DirAccess.make_dir_recursive_absolute(dir)
	var f := FileAccess.open(dir + "/entry.json", FileAccess.WRITE)
	if f != null:
		f.store_string("{\"entry_s\":%.3f,\"radius\":%d,\"ready_radius\":%d}" % [entry_s, _view_radius, _radius])
		f.close()
	visible = false
	finished.emit()
