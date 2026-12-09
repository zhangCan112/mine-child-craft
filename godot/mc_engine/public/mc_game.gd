## mc_game.gd — public
## 职责：McGame 服务（Mc.game）：世界生命周期 start_world / end_world + 暂停 pause / resume / is_paused + player（票 W1-06）；
## 读档恢复出生点跳过 _find_spawn + game_mode 落地 + 跟随流式（玩家跨区块推 stream_around，票 W6-02）+ 就绪后派发 world_started [seed, slot]（票 W6-04 端到端暴露：此前无派发点）+ 进场两阶段（票 R2-06：opts.ready_radius 内圈 READY 即进场，缺省 mini(2, R)，其余后台补齐）
## interface: start_world(opts) -> Signal · end_world(save := true) -> Signal · pause / resume / is_paused · set_view_radius(radius) · var player（getter-only，W2-03 前恒 null）
## 依赖: Mc（world/clock/save）、internal/{one_shot,frame_scheduler,streamer,chunk_column,world_topology}、McPlayer（占位）
## 可测性: headless GUT tests/unit/test_streaming.gd（start_world await / pause 停 tick / end_world 清场）+ test_game_start.gd（票 R2-06 进场内圈）
## 禁止事项: 本文件只做世界生命周期编排；player 由 W2-03 生成，本票恒 null；公开成员恒 7 个（T1 登记；票 G-02 加 set_view_radius，M 179 → 180，lead 授权）
##   McGame.process_mode = ALWAYS；时钟 / 调度器 / 区块节点 = PAUSABLE（pause 停 tick 与流式）
class_name McGame
extends Node

const _OneShot := preload("res://mc_engine/internal/one_shot.gd")
const _FrameScheduler := preload("res://mc_engine/internal/frame_scheduler.gd")
const _Streamer := preload("res://mc_engine/internal/streamer.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")
const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _SpawnEngine := preload("res://mc_engine/internal/spawn_engine.gd")
const _PlayerScene := preload("res://mc_engine/public/mc_player.tscn")  # 票 R3-02 C2

var _scheduler = null  # frame_scheduler（PAUSABLE）
var _streamer = null  # streamer（PAUSABLE）
var _walk_budget: int = 0  # 切档前记录的走动档预算
# 票 W1-07：start_world({save_slot}) 记下当前槽（下划线内部成员，不占 T1 预算）
var _current_slot: int = -1
# 票 W6-02：游戏模式（start_world opts.game_mode，缺省 survival）→ _spawn_player 写入玩家
var _game_mode: StringName = &"survival"
# 票 W6-02：读档路径标志（真 = spawn_point 已由 Mc.save.load 恢复，跳过 _find_spawn）
var _loaded_from_slot: bool = false
# 票 W6-02：跟随流式（_do_start 记半径；玩家跨区块才推 stream_around）
var _radius: int = 0
var _last_chunk: Vector2i = Vector2i.ZERO
var _has_last_chunk: bool = false
# 票 R2-06：进场就绪圈内圈半径（start_world opts.ready_radius，缺省 mini(2, R)，钳到 R）——
# _do_start 只等出生点切比雪夫 ≤ _ready_radius 的列 READY，其余由近到远后台补齐（下划线内部成员，不占 T1 预算）
var _ready_radius: int = 0
# 票 W7-05：刷怪 rng（seed = hash([world.seed, &"spawn"])，确定性；_do_start 每世界重播种）
var _spawn_rng: RandomNumberGenerator = null

# getter-only：W2-03 起 start_world 生成 McPlayer；end_world 释放（公开只读语义靠约定维护——getter 会多计 @x_getter 超 T1，同 McClock 口径）
var player: McPlayer = null


# 票 W6-02 契约 4：跟随流式——玩家跨区块才推 stream_around（_dead 时不推，重生后恢复；
# spawn_point == ZERO = 世界未就绪 / 已被手动 _end（测试清场口径）→ 不跟随）
func _on_follow_tick(_n: int) -> void:
	if _radius <= 0 or Mc.world == null or Mc.world.spawn_point == Vector3.ZERO \
			or player == null or not is_instance_valid(player) or player._dead:
		return
	var c: Vector2i = _Topology.chunk_of(_Topology.floor_pos(player.global_position))
	if _has_last_chunk and c == _last_chunk:
		return
	_last_chunk = c
	_has_last_chunk = true
	Mc.world.stream_around(player.global_position, _radius)


func _init() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	# 票 W1-07：自动存档 tick 检查放 _on_tick 订阅（不在 _process）
	Mc.clock.tick.connect(_on_autosave_tick)
	# 票 W6-02：跟随流式 tick（玩家跨区块才推 stream_around）
	Mc.clock.tick.connect(_on_follow_tick)
	# 票 W7-05：刷怪 tick（每刻一次；引擎机制 internal/spawn_engine，条件在 VanillaPack can_spawn 钩子）
	Mc.clock.tick.connect(_spawn_tick)


# opts = {seed: int, save_slot: int = -1, game_mode: StringName = &"survival", view_radius: int = -1,
#          ready_radius: int = -1（-1 → mini(2, view_radius)；> view_radius 钳到 view_radius——票 R2-06 进场两阶段）}
func start_world(opts: Dictionary = {}) -> Signal:
	var shot := _OneShot.new()
	_do_start(opts, shot)
	return shot.done


func end_world(save := true) -> Signal:
	var shot := _OneShot.new()
	# _do_end 同步完成时 Signal 需晚于调用方 await 连接 → 延后一拍
	_do_end.call_deferred(save, shot)
	return shot.done


func pause() -> void:
	get_tree().paused = true


func resume() -> void:
	get_tree().paused = false


func is_paused() -> bool:
	return get_tree().paused


# 票 W4-03 契约 2：保存并退出（暂停菜单）——resume 后 await end_world(true)；
# 协程句柄挂本服务（暂停屏关屏即释放，await 不能挂屏上）
func _save_and_quit() -> void:
	resume()
	await end_world(true)


func _do_start(opts: Dictionary, shot) -> void:
	var s: int = int(opts.get("seed", 0))
	var slot: int = int(opts.get("save_slot", -1))
	var radius: int = int(opts.get("view_radius", -1))
	if radius < 0:
		radius = _default_radius()
	# 契约 2（R-03）：load 不得早于调度器启动 → 先 _ensure_scheduler 再 load；
	# 无槽存档 / has 假 → 走原 _begin(seed) 空世界路径
	# 票 R2-06 契约 1：进场判据 = 出生点周围内圈（切比雪夫 ≤ ready_radius）全 READY，不再等整个 R；
	# 2 = 进场就绪圈内圈半径，原版出生区口径（结构缺省，非玩法数值）
	var ready_radius: int = int(opts.get("ready_radius", -1))
	if ready_radius < 0:
		ready_radius = mini(2, radius)
	_ready_radius = clampi(ready_radius, 0, radius)
	_current_slot = slot
	_ensure_scheduler()
	var loaded := slot >= 0 and Mc.save != null and Mc.save.has(slot)
	_loaded_from_slot = loaded
	# 票 W6-02 契约 3：opts.game_mode 落地（缺省 survival）
	_game_mode = StringName(String(opts.get("game_mode", &"survival")))
	if loaded:
		Mc.save.load(slot)
	else:
		Mc.world._begin(s)
	_walk_budget = _scheduler.budget_usec
	_scheduler.set_budget_usec(_scheduler.loading_budget_usec)
	_radius = radius
	# 票 W7-05：每世界重播种刷怪 rng（确定性：同 seed 同刷怪序列）
	_ensure_spawn_rng().seed = hash([Mc.world.seed, &"spawn"])
	if loaded:
		# 票 W6-02 契约 3：读档路径出生点 = Mc.world.spawn_point（load 已恢复），跳过 _find_spawn
		Mc.world.stream_around(Mc.world.spawn_point, radius)
		await Mc.world.ready_at(Mc.world.spawn_point)
	else:
		# 出生点：候选点起螺旋找 h ≥ 63 的陆地列；全水则东移 96 格重试 ≤ 8 次，兜底 (0.5, 80, 0.5)
		var cand := Vector3(0.5, 0, 0.5)
		var found := false
		for attempt in range(8):
			Mc.world.stream_around(cand, radius)
			await Mc.world.ready_at(cand)
			var p := _find_spawn(cand, radius)
			if p != Vector3.ZERO:
				Mc.world._set_spawn_point(p)
				found = true
				# R-01：出生点可偏离 cand（≤ R−1）→ 以出生点重定心，否则出生点周围 R 列
				# 只是数据环（LIT 永不网格化）→ _wait_area_ready 死等
				Mc.world.stream_around(Mc.world.spawn_point, radius)
				break
			cand.x += 96  # t3:allow 96 = 全水候选点东移步长（票 W1-06 契约）
		if not found:
			Mc.world._set_spawn_point(Vector3(0.5, 80, 0.5))  # t3:allow 80 = 全水兜底出生 y（票 W1-06 契约）
			Mc.world.stream_around(Mc.world.spawn_point, radius)
			await Mc.world.ready_at(Mc.world.spawn_point)
	await Mc.world.ready_at(Mc.world.spawn_point)
	# 票 R2-06：只等内圈（新建 / 读档两条路径汇合于此）；外圈仍由 stream_around(spawn, R) 的队列按近到远后台补齐
	await _wait_area_ready(Mc.world.spawn_point, _ready_radius)
	_spawn_player()
	# 票 W3-03 契约 9：玩家入树 → HUD 指针捕获 + 记玩家 + 常驻组件
	Mc.hud._on_world_started()
	# API §3.10：world_started [seed, slot] —— start_world 就绪后同步派发（W4-06 登记但此前无派发点；
	# 票 W6-04 端到端暴露：包按片段重排计划刻 / McSave 写回玩家字段都挂在此事件）
	Mc.events.emit(&"world_started", [Mc.world.seed, _current_slot])
	# 出生内圈就绪 → 切回走动档（契约 4：不加进场后加速档）→ done(true)
	_scheduler.set_budget_usec(_walk_budget)
	shot.ok()


# 票 W2-03 契约 6：出生点就绪后生成 McPlayer，挂在 Mc.world._chunk_root 同级（即 Mc.world 下）
# 票 R3-02 C2（B+）：玩家从场景实例化（mc_player.tscn：体节 + Collision + Camera + Crack）
func _spawn_player() -> void:
	if player != null and is_instance_valid(player):
		player.teleport(Mc.world.spawn_point)
		return
	player = _PlayerScene.instantiate() as McPlayer
	player._game_mode = _game_mode  # 票 W6-02：creative 不受伤不饥饿（mc_player.gd 读）
	player.name = "Player"
	Mc.world.add_child(player)
	player.global_position = Mc.world.spawn_point


# 票 G-02：运行期改视距（设置页用）。钳 ≥ 1（上限由设置页 SpinBox 约束，引擎不设上限）→ 写 _radius（跟随流式此后用新值，
# 否则玩家下一次跨区块即被推回开局视距）→ 以玩家当前位置（无玩家 = 出生点）重定加载区。无世界（spawn_point ZERO）时只记值
func set_view_radius(radius: int) -> void:
	_radius = maxi(radius, 1)
	if Mc.world == null or Mc.world.spawn_point == Vector3.ZERO:
		return
	var pos: Vector3 = Mc.world.spawn_point
	if player != null and is_instance_valid(player):
		pos = player.global_position
	Mc.world.stream_around(pos, _radius)


# view_radius < 0 → 先读设置键 view_distance（> 0 用之，票 W4-03 契约 5）→ ProjectSettings →
# 缺省按 OS：web 6 / 桌面 8（A-02-补 / P-12；任务 1：原 10 → 8，见 decisions-log A-08）
func _default_radius() -> int:
	var cfg_setting: int = _Settings_view_distance()
	if cfg_setting > 0:
		return cfg_setting
	var cfg: int = int(ProjectSettings.get_setting("mc/world/view_radius_chunks", -1))
	if cfg >= 0:
		return cfg
	return 6 if OS.has_feature("web") else 8  # t3:allow 8 = 桌面缺省视距半径（结构缺省，非玩法数；任务 1 由 10 改 8）


# settings.gd internal 静态读取薄封装（public 引 internal 只经静态方法，T2 口径）
func _Settings_view_distance() -> int:
	return (load("res://mc_engine/internal/settings.gd") as GDScript).view_distance()


# 在已 GENERATED 列的 heightmap 上按螺旋找最近 h ≥ 63 且地表非水的列
# R-01：候选限切比雪夫 ≤ R−1——其 R 邻域全落在 cand 的 R+1 数据环内，必被网格化
func _find_spawn(cand: Vector3, radius: int) -> Vector3:
	var cc := _Topology.chunk_of(_Topology.floor_pos(cand))
	for r in range(radius):
		for cell: Vector2i in _ring(r):
			var c := Vector2i(cc.x + cell.x, cc.y + cell.y)
			var col = Mc.world._column_at(c)
			if col == null or col.state < _Column._GENERATED:
				continue
			var h: int = col.heightmap[8 + 16 * 8]
			if h < 63:  # t3:allow 63 = 海平面结构判据（票 W1-06 契约）
				continue
			var wx: int = (c.x << 4) + 8
			var wz: int = (c.y << 4) + 8
			var st := Mc.world.get_block(Vector3i(wx, h - 1, wz))
			if Mc.blocks.get_def(st.def_id).is_fluid:
				continue
			# 票 W10-01 D6：出生 y = heightmap 顶格（脚底坐标；McPlayer 原点在脚底、
			# W6-02 口径 spawn_point 即脚底位置 ⇒ 与地表齐平，不再 +1 高 1 格；GUT 实测恰 h 即落地）
			return Vector3(wx + 0.5, h, wz + 0.5)
	return Vector3.ZERO


func _ring(r: int) -> Array:
	var out: Array = []
	if r == 0:
		out.append(Vector2i.ZERO)
		return out
	for dx in range(-r, r + 1):
		for dz in range(-r, r + 1):
			if maxi(absi(dx), absi(dz)) == r:
				out.append(Vector2i(dx, dz))
	return out


# 等出生点周围切比雪夫 ≤ radius 全部 READY（逐帧检查）；上限 3600 帧防挂（超时放行并告警）
# 票 R2-06：radius = 进场就绪圈内圈 _ready_radius（不再传整个视距 R）
func _wait_area_ready(center: Vector3, radius: int) -> void:
	var cc := _Topology.chunk_of(_Topology.floor_pos(center))
	for guard in range(3600):  # t3:allow 3600 = start_world 就绪等待帧上界（结构缺省）
		var all := true
		for dx in range(-radius, radius + 1):
			for dz in range(-radius, radius + 1):
				var col = Mc.world._column_at(Vector2i(cc.x + dx, cc.y + dz))
				if col == null or col.state < _Column._READY:
					all = false
					break
			if not all:
				break
		if all:
			return
		await get_tree().process_frame
	push_warning("McGame：出生区 3600 帧未全 READY，超时放行（中心 %s）" % cc)


# 调度器 / 流式器惰性创建（PAUSABLE：pause 时 tick 与流式全停）
func _ensure_scheduler() -> void:
	if _scheduler != null:
		return
	_scheduler = _FrameScheduler.new()
	_scheduler.name = "FrameScheduler"
	_scheduler.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(_scheduler)
	_streamer = _Streamer.new()
	_streamer.name = "Streamer"
	_streamer.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(_streamer)
	_streamer.attach(Mc.world, _scheduler)
	Mc.world._scheduler = _scheduler
	Mc.world._streamer = _streamer


# 票 W1-07：自动存档——每 tick 检查 rule("autosave_interval_ticks")（0 = 关）到期 save(current_slot)
func _on_autosave_tick(n: int) -> void:
	if _current_slot < 0 or Mc.save == null or Mc.world._columns.is_empty():
		return
	var interval := int(_Rule.value(&"autosave_interval_ticks"))
	if interval <= 0 or n % interval != 0:
		return
	Mc.save.save(_current_slot)


# 票 W7-05：刷怪每刻入口（契约 2；tick_count % 1 == 0）。引擎机制在 internal/spawn_engine.gd：
# 零包 rule 缺省 0 ⇒ 环带为空 ⇒ 早退；无玩家 / 未开局（_radius 0：测试夹具直注 player 不算开局，
# 同 world_reset 口径）同样零开销——否则夹具世界里会按残留 rule 真刷怪，污染其它套件
func _spawn_tick(_n: int) -> void:
	if _radius <= 0 or player == null or not is_instance_valid(player):
		return
	_SpawnEngine.tick(Mc.world, player, _ensure_spawn_rng())


# 刷怪 rng 懒建（同 seed 同序列）：start_game 每世界重播种；测试夹具直接注入 player 未开局时按需补建
func _ensure_spawn_rng() -> RandomNumberGenerator:
	if _spawn_rng == null:
		_spawn_rng = RandomNumberGenerator.new()
		_spawn_rng.seed = hash([Mc.world.seed, &"spawn"])
	return _spawn_rng


func _do_end(save: bool, shot) -> void:
	# 票 W3-03 契约 9：世界结束前 HUD 清屏 / 卸常驻 / 指针回可见
	if Mc.hud != null:
		Mc.hud._on_world_ended()
	# 契约 1（R-03）：必须 await save 完成后再 teardown / 清列——存档协程未读完列就清 = 丢档
	if save and Mc.save != null and _current_slot >= 0:
		await Mc.save.save(_current_slot)
	_current_slot = -1
	_loaded_from_slot = false  # 票 W6-02：读档标志清位（下次无槽 start_world 走新世界路径）
	_has_last_chunk = false  # 票 W6-02：跟随流式状态清位
	_radius = 0  # 票 W6-02：跟随流式停（防跨世界残留半径在无世界 tick 里推 stream_around）
	_ready_radius = 0  # 票 R2-06：进场就绪圈半径清位
	if player != null and is_instance_valid(player):
		player.free()
	player = null
	if _streamer != null:
		_streamer.teardown()
	if _scheduler != null:
		_scheduler.clear()
	Mc.world._end()
	Mc.events.emit(&"world_ended", [])  # 票 W4-06：存档已写、HUD 已回空之后派发（API §3.10）
	shot.ok()
