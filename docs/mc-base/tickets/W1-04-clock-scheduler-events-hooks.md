# W1-04 McClock 固定刻 + 帧调度器 + 事件总线 / 钩子服务
> 依赖：W1-03 · 预估 1.0 d · 上游：m1-w1-plan §1.3 / §1.4 / §1.5 / §1.9 / §1.10、engine-api §1 加载序 / §3.6 / §3.10 / §3.11、API §6 T6 · 对应验收 A4

## 目标
落下 W1–W2 全部"时间与节拍"基础设施：`McClock`（20 Hz 固定刻、计划刻、数据驱动的昼夜曲线）、`FrameScheduler`（两档预算、双车道、去重、stats——W2-06 基准的唯一数据源）、`McEvents` / `McHooks`（含引擎侧 `rule` 读取封装与零包缺省表）。门面按 API §1 序把 `events / hooks / clock` 插在 `blocks` 之前。

## 契约
1. `godot/mc_engine/public/mc_clock.gd`（`class_name McClock extends Node`，8 成员）：`var tick_count: int · var time_of_day: int`（getter-only；`time_of_day = day_ticks > 0 ? tick_count % day_ticks : tick_count`）· `func sky_light_factor() -> float`（`rule("daylight_curve", [])`：`[[tick, factor], …]` 按 `time_of_day` 环形线性插值；空 → 1.0）· `func schedule(delay_ticks: int, callback: Callable) -> int`（`delay ≤ 0` → 1；返回递增 id；同刻按入队序）· `func cancel(id) -> void` · `func set_time_of_day(t: int) -> void`（`day_ticks > 0` 时把 `tick_count` 前进到下一个 `% day_ticks == t`；已在 t 则不动；`day_ticks = 0` 不动）· `signal tick(n: int)` · `signal phase_changed(phase: StringName)`（`rule("day_phases", {})` 的 `sunset_start / night_start / sunrise_start` 把一天分成 day | sunset | night | sunrise；空 → 恒 `&"day"`，不发信号）。`_physics_process`：每 3 个物理帧 `_tick()`：`tick_count += 1` → 执行到期计划刻（先于 tick 信号）→ `tick.emit` → 相位变化才 `phase_changed.emit`。`process_mode = PROCESS_MODE_PAUSABLE`。
2. `godot/mc_engine/internal/frame_scheduler.gd`（`extends Node`，无 class_name）：`const LANE_EDIT := 0 · LANE_STREAM := 1` · `var budget_usec: int` · `var record: bool = false` · `var stats: Dictionary = {last_usec, max_usec, frames, jobs_done, over_budget_frames, per_frame: PackedInt32Array}` · `func push(lane: int, key: String, job: Callable) -> void`（同 key 在队 → 忽略；EDIT 车道 `push_front`，STREAM 车道 `append`）· `func cancel(key: String) -> void` · `func set_budget_usec(u: int) -> void` · `func pending() -> int`。`_process`：`t0 = Time.get_ticks_usec()` → 先排空 LANE_EDIT 再 LANE_STREAM，每个 job **开始前**检查 `now − t0 < budget_usec`（开始后不打断）→ 帧末写 stats（`record` 为真才追加 `per_frame`）。设置键：`mc/world/frame_budget_usec`（4000）· `mc/world/loading_budget_usec`（12000），`ProjectSettings.get_setting` 读入（无字面量进 .gd）。
3. `godot/mc_engine/public/mc_events.gd`（`class_name McEvents extends Node`，5 成员）：`func on(event: StringName, handler: Callable) -> int · func once(event, handler) -> int · func off(subscription_id: int) -> void · func off_all(owner: Object) -> void · func emit(event: StringName, args: Array = []) -> void`。实现：`Dictionary[StringName → Array[{id, handler, owner, once}]]`，id 全局递增；`emit` 先快照再派发（handler 里 on/off 安全）；同名递归深度 > 4 → `push_error` 并丢弃；handler `is_valid()` 为假 → 记录并继续；`once` 派发后自动移除。
4. `godot/mc_engine/public/mc_hooks.gd`（`class_name McHooks extends Node`，3 成员）：`func set(hook: StringName, handler: Callable, priority := 0) -> int · func reset(handle: int) -> void · func get(hook: StringName) -> Callable`。赢家 = priority 最小者；同级后注册者赢（按注册序号取最大）。`Mc.packs.unload` 的自动撤回 = W3（`McPacks._rollback` 接入 hooks 时再做）。
5. `godot/mc_engine/internal/rule_defaults.gd`（无 class_name，全静态）：`const DEFAULTS: Dictionary`（零包结构缺省，非原版数：gravity 0.5 · vertical_drag 1.0 · jump_velocity 0.0 · jump_cooldown_ticks 2 · ground_accel 0.5 · ground_drag 0.5 · air_accel 0.5 · air_drag 1.0 · sprint_mult 1.0 · sneak_mult 1.0 · step_height 0.5 · reach_block 0.0 · reach_entity 0.0 · fall_safe_distance 3.0 · player_hitbox_stand Vector2(0.5, 2.0) · player_hitbox_sneak Vector2(0.5, 1.5) · eye_height_stand 1.5 · eye_height_sneak 1.0 · eye_height_swim 0.5 · day_ticks 0 · daylight_curve [] · day_phases {} · block_break_cooldown_ticks 2 · crack_stages 4 · pickup_delay_ticks 2 · pickup_delay_thrown_ticks 4 · item_merge_dist 0.0 · item_despawn_ticks 0 · item_pickup_range 1.0 · item_hitbox 0.5 · xp_orb_hitbox 0.5 · item_gravity 0.5 · item_drag 1.0 · item_ground_friction 0.5 · item_throw_speed 0.5 · xp_level_curve [] · autosave_interval_ticks 0）· `static func value(name: StringName) -> Variant`（`get(name, DEFAULTS.get(name, null))`）· `static func get(name: StringName, default: Variant) -> Variant`（取 `rule` 赢家 `.call(name, default)`，无赢家 / 不有效 → default）。引擎内**只许**经本文件读数值。
6. `godot/mc_engine/public/mc.gd`：在 `_blocks` 之前按序插入 `events → hooks → clock`（`new()` + `name` + `add_child` + `_created.append` + getter-only 属性）；头注释"加载序"行改为实际已实现序。
7. `godot/tools/t3_numbers.json`：`file_allow["godot/mc_engine/internal/rule_defaults.gd"]` 登记上表全部数字，理由"零包结构缺省，非原版数（计划 §1.10）"；`mc_clock.gd` 的 3 登记"物理帧/刻"。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1：McClock ≤ 8 / McEvents ≤ 5 / McHooks ≤ 3；门面属性子集仍过；T3 全白）。
2. `GUT(res://tests/unit/test_clock.gd)`：订阅 `tick`，跑 1000 个物理帧 → 恰 333 次（1000 / 3）；`schedule(5)` 在第 5 刻执行、`schedule(0)` 视为 1、`cancel` 不执行；同刻两个按入队序；注册 `rule` 测试表 `{day_ticks: 24000, daylight_curve: [[0,1],[100,1],[200,0.25]], day_phases: {sunset_start: 50, night_start: 100, sunrise_start: 150}}` → `sky_light_factor()` 在 0/50/150/200 = 1/1/0.625/0.25；`phase_changed` 依次 day→sunset→night→sunrise；`set_time_of_day(7)` 后 `time_of_day == 7` 且 `tick_count` 只增；零包（无 rule）`time_of_day == tick_count`、factor 1.0。
3. `GUT(res://tests/unit/test_frame_scheduler.gd)`：`set_budget_usec(1000)`，推 20 个各耗时 ≥ 300 µs 的 job（忙等）跑 10 帧 → 每帧 `last_usec < 1000 + 单 job 超额`、`over_budget_frames` 只在单 job 本身 > 预算时增长；同 key 推两次只执行一次；LANE_EDIT 的 job 先于先入队的 LANE_STREAM 执行；`cancel` 后不执行；`pending()` 归零。
4. `GUT(res://tests/unit/test_events_hooks.gd)`：on/once/off 计数；`off_all(owner)` 只删该 owner；handler 内 emit 同名 5 层 → 第 5 次 `push_error` 且计数为 4；无效 Callable 不中断后续 handler；hooks 三个 handler（priority 0 / -10 / 0）→ `get` 返回 -10 者；同级后注册者赢；`reset` 后回到前者；`Rule.get(&"x", 7)` 零包 = 7、注册 rule 后 = 表值；`Rule.value(&"gravity")` 零包 = 0.5。
5. 票尾 `## 实测记录`：T1 三类计数、三条 GUT pass 数。

## 不要做
- 不做 `Mc.game.pause`（W1-06）；不把 `Time.get_ticks_usec` 写进 `frame_scheduler.gd` 以外的任何引擎文件；不做线程 / `Timer` / `Tween` 驱动玩法。
- 不在引擎写任何昼夜 / 物理原版数字（全部走 `rule_defaults.DEFAULTS`）；hooks 不做责任链；events 不做优先级。
- 不实现 `McPacks.unload` 对 hooks / events 的自动回滚（W3 接入）；不给内部文件加 `class_name`。

## 提示
- GUT 里跑物理帧：`await get_tree().physics_frame`（headless 可用）；忙等 job 用 `var t := Time.get_ticks_usec(); while Time.get_ticks_usec() - t < 300: pass`（tests/ 不受 T5）。
- `Callable.is_valid()` 对已释放对象的 Callable 返回 false；`Callable.get_object()` 可取 owner 做 `off_all`。
- 计划刻存储：`Array[{due: int, seq: int, id: int, cb: Callable}]` 按 due 排序，每刻从头取到期项；`cancel` 线性删（W1 量级足够）。
- 环形插值：曲线首尾按 `day_ticks` 环绕（首点 tick 0、末点 < day_ticks，`time_of_day < 首点` 时用末段回绕）。
- 门面插入只加自己的行；日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（完成后填：T1 计数；GUT pass 数；偏差；≤ 15 行）
- 2026-12-03 · 实现：`public/{mc_clock,mc_events,mc_hooks}.gd` · `internal/{frame_scheduler,rule_defaults}.gd` · 门面 `mc.gd` 按 API §1 序插 events → hooks → clock · 用例 `tests/unit/{test_clock,test_frame_scheduler,test_events_hooks}.gd` · `t3_numbers.json` file_allow（rule_defaults 整表缺省 / frame_scheduler 4000 / 12000 / mc_clock 3）
- `godot --import` 零错误（重跑验证）
- T1 门禁：M=177/180 · N=28/32 · D=53/56；反射计数 McClock 8/8 · McEvents 5/5 · McHooks 3/3（`test_t1_api_registry` 过）
- GUT：`test_clock` 7/7（1000 物理帧恰 333 刻、schedule/cancel/入队序、curve 0/50/150/200 = 1/1/0.625/0.25、回绕段 12100 = 0.625、相位 sunset→night→sunrise→回绕 day、set_time_of_day 只前进、零包缺省）；`test_frame_scheduler` 5/5（预算不破、单 job 超额才计、key 去重、EDIT 先于 STREAM、cancel、pending 归零）；`test_events_hooks` 6/6（on/once/off、off_all 按.owner、递归第 5 层 push_error 丢弃计数 4、失效 Callable 跳过、钩子赢家 priority -10 / 同级后注册、`Rule.value`/`read` 缺省与覆盖）
- T2 / T3 / module-header / T4 门禁过（`node --test test/mc-engine/*`，除 godot-headless 外全绿）
- `npm test` 尚红：仅 GUT 全量被并行 W2-02 的 WIP 用例（entities_raycast / volume_dda / world_raycast / inventory）拖红；W1-04 三个用例文件全绿
- 偏差 1：`McHooks.set/get` 改名 `set_hook` / `get_hook`——Godot 4.7 禁覆写 `Object.set/get`（warning-as-error Parse Error 且签名不匹配为硬错）；API §3.11 字面名不可实现，待架构师改登记
- 偏差 2：`rule_defaults` 静态 `get` 同因改名 `read(name, default)`；`value(name)` 不变
- 偏差 3：`McClock.tick_count / time_of_day` 改公开 var（引擎内 `_tick / set_time_of_day` 维护）——getter-only 属性会生成 `@x_getter` 方法被 T1 计成员，8 预算装不下
- 坑：PackedInt32Array 存 Dictionary 是 COW，`stats.per_frame.append` 须取出追加再写回；GUT `process_frame` 恢复点与 `_process` 的先后差一帧，record 断言要先放掉当前帧
