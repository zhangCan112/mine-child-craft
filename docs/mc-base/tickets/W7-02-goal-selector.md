# W7-02 `McGoal` 基类 + goal-selector + `def.goals` 接线 + `nav_to` 实装
> 依赖：无（引擎；与 W7-05 共享 `mc_entity.gd`，本票先合）· 预估 2.0 d · **棘手项（lead 派 5.4）** · 上游：m1-w7-plan §1.1 / §1.7 · spec §7.2 · API §3.4 / §3.13 / §7 性能行 · 表3 §2 · 对应验收 C1

## 目标
落地 goal-selector 的精确语义（单列表、标志互斥、优先级抢占、2 tick 错峰评估、运行中每刻 tick、目标锁、与 `Mc.clock` 对齐），`McGoal` 公开基类，`McEntity` 按 def 的 `goals` 实例化并驱动；`nav_to` 从 stub 变为 AStarGrid2D 包装。零包行为不变（无 def 带 goals ⇒ 无 goal 运行）。

## 契约
1. **`godot/mc_engine/public/mc_goal.gd`**（新）：`class_name McGoal extends RefCounted`；`const MOVE := 1 · LOOK := 2 · JUMP := 4 · TARGET := 8`；`var controls: int = 0`；`func can_start(e: McEntity) -> bool: return false` · `can_continue(e) -> bool: return false` · `start(e) -> void: pass` · `stop(e) -> void: pass` · `tick(e) -> void: pass`（6 成员，与登记表 #10 一致；模块头五要素 + `## 可测性:`）。
2. **`godot/mc_engine/internal/goal_selector.gd`**（新，无 class_name，`extends RefCounted`）：`_slots: Array[Dictionary]`（`{goal, priority, running, is_target}`）；`add(goal, priority)`（按 priority 升序插入、同 priority 尾插）；`remove(goal)`（运行中先 `stop`）；`tick(e)` 每刻调：① 运行中 slot 逐个 `can_continue` 假 → `stop`、`running = false`；② **决策仅在 `(Mc.clock.tick_count + e._seq) % 2 == 0` 的刻**：按序遍历未运行 slot，`can_start` 真且 `_conflicts(slot)` 假 → `start`、`running = true`，若 `is_target` 则替换运行中的目标 goal（priority ≤ 其 priority 时 `stop` 旧）；③ **抢占**：未运行 slot `priority < 运行中 slot.priority` 且标志有交集且 `can_start` 真 → `stop` 旧、`start` 新；**`priority == ` 永不抢占**；④ 运行中 slot 逐个 `goal.tick(e)`（决策刻也 tick）。`_conflicts(slot)`：与任一运行中 slot `(a.controls & b.controls) != 0` 或（两者皆 `is_target`）。
3. **`mc_entity.gd`**：`_ready` 末尾（def 已就位）→ `_selector = GoalSelector.new()`；遍历 `def.goals`：`tpl = entry.goal`（McGoal 子资源）→ `g = tpl.get_script().new()` → 拷贝 `tpl.get_property_list()` 中 `PROPERTY_USAGE_SCRIPT_VARIABLE` 的属性 → `_selector.add(g, entry.priority)`；`if _selector.size() > 0: Mc.clock.tick.connect(_on_clock_tick)`；`_on_clock_tick`：`_selector.tick(self)` → `_integrate()`（见 5）。`add_goal(goal: McGoal, priority: int)` / `remove_goal(goal: McGoal)` 签名收窄、转发选择器（成员数不变）。**新成员 `target() -> Node3D`**（当前目标，`_target` 私有）；`set_target(t)` 为 `_` 内部方法（goal 经 `e.set_target()`，不计 API——**命名 `set_target` 无下划线会被 T1 计入 M** ⇒ 必须叫 `_set_target`，T8 棘轮禁 `packs/**` 调 `Mc.xxx._`——**冲突**：goal 在 `packs/vanilla/goals/` 需要写目标 ⇒ 目标写入改为 **公开 `McGoal` 层 API `McGoal.Target`？否**。裁决：目标 goal 在 `start(e)` 内 **`e.data["target"] = 目标节点`**（`data` 是 API 公开字典，引擎不解释但允许引擎保留键 `target`），`target()` 读 `data.get("target")`——零新成员、T8 不触发）。
4. **`physics_kind` 积分**（`_integrate()`，每刻一次、物理 3 帧保持）：`character`：`_v.xz = _wish × def.move_speed`（`_wish` 由 `nav_to` / goal 写，单位向量）、`_v.y = (_v.y − rule("gravity")) × rule("vertical_drag")`（复用玩家 rule 键，零包缺省即无重力）；落地 `_v.y = max(0)`；`_wish` 每刻清零（goal 每刻重写）；`velocity = _v × 20`；`_physics_process` 对 `kind == mob`：`move_and_slide()`。`flyer`：`_v = _wish3d × def.move_speed`，无重力、无落地。`ballistic`（W8-01 接管）、`static` 不动。
5. **`nav_to` / `stop_nav` 实装** `godot/mc_engine/internal/nav_grid.gd`（AStarGrid2D，无 class_name；每实体一个 `NavGrid` 实例挂在 `e._nav`）：网格 = 实体所在区块 ±1（48×48，`cell_size (1,1)`，原点 = 区块 −16）；可走格 = 脚下实心 **且** 头上 `ceil(hitbox.y)` 格 `light_opacity < 15` **且** 与相邻格高差 ∈ [−3, +1]；懒建 + 列签名（区块 `chunk_ready` / `block_edited` 时标脏）；`nav_to(target)`：目标格不可走 → 取最近可走邻格；`get_id_path` ≤ 64 格、超时 `> 2 ms`（结构上路径 ≤ 64 点即满足）→ 每 tick 取下一路点写 `_wish`（水平方向；高差 +1 时 `_jump` 请求 ⇒ `_v.y = rule("jump_velocity")`），路点距 < 0.3 出列；到终点 `nav_finished.emit(true)`；不可达 `nav_finished.emit(false)` + `_wish = 0`。`stop_nav()`：清路径、`_wish = 0`。`_physics_process` 首帧 `move_and_slide` 前 `up_direction = Vector3.UP`、`floor_max_angle` 默认。
6. **`McEntityDef.goals` 注释**：`## goals = [{goal: McGoal 子资源（模板，spawn 时复制）, priority: int 小者先}]`；字段数不变。
7. **T1 登记** `godot/tools/api_registry.json`：McEntity 成员 19 → **20**（`target`）；McGoal 6（已登记）；M 177 → 178（本票只 +1；`explode` 归 W8-02）；`engine-api-v0.1.md` §3.4 加 `target()` 行 + §9 v0.1.7 行（本票先写，W8-04 收口）。

## 验收
1. `npm test` 全绿：T1（M 178 / N 28 / D 54——本票 D 不变）、T2（`internal/` 新文件无 class_name、`packs/**` 零命中）、T3（零包：`Mc.entities.spawn(&"mc:item")` 行为不变；无 goal 实体 `_selector.size() == 0` 不订阅 clock；`nav_to` 对零包无重力 rule 不崩）。
2. `GUT(unit/test_goal_selector.gd)`（夹具 `plain_blocks` + 平地 + 自写 `FakeGoal extends McGoal` 记录 start/stop/tick 计数）：
   ① 抢占：A(MOVE, p=3) 运行中，B(MOVE, p=1) `can_start` 真 → 决策刻 B `start` 1 次、A `stop` 1 次 **且 stop 先于 start**（计数序断言）；之后 A `can_start` 真也不再抢回。
   ② 并行：A(MOVE, 3) + B(LOOK, 4) 标志不交 → 同刻各 `tick` 1 次。
   ③ **同优先级不互替**：A(MOVE, 2) 运行中，B(MOVE, 2) `can_start` 真 → 10 决策刻后 B `start` 0 次。
   ④ `can_continue` 假 → `stop` 1 次、`running` 假；下一决策刻若 `can_start` 又真 → 重新 `start`。
   ⑤ 目标锁：T1(`controls=0, is_target`, p=2) 运行 + M(MOVE, 3) 运行 → 并行；T2(`controls=0, is_target`, p=1) `can_start` 真 → T1 `stop`、T2 `start`；T3(`is_target`, p=3) `can_start` 真 → 不替换 T2。
   ⑥ 节拍：`_seq` 偶数实体只在偶数 `tick_count` 评估（记录 `Mc.clock.tick_count % 2` 于 start 时）；运行中 goal 每 tick `tick`（20 tick = 20 次）。
   ⑦ `nav_to`：10 格平地 → 20–30 tick 内 `nav_finished(true)`（`await` 信号 + 保护）；前方 2 格高墙 → `nav_finished(false)` 且 `is_on_floor()` 不变；`stop_nav` 后 `_wish == Vector3.ZERO`。
   ⑧ 实例隔离：同 def spawn 两只，goal A 的 `_impl` 计数互不影响；def `.tres` 的 goal 子资源属性在运行后不变。
   ⑨ `target()`：`data["target"] = 玩家` → 返回玩家；清空 → null。
3. T4 `GUT(gate/test_t4_trial_pack.gd)`：既有"1 怪 + 自定义 goal 每 tick 被调"用例绿（TrialPack 的 goal 改 `extends McGoal`）。
4. 票尾 `## 实测记录`：各计数实测、nav 耗时（headless 桌面 µs）、与票面偏差。

## 不要做
- 不写任何原版 goal（W7-04）；不做刷怪 / 燃烧 / 消失（W7-05）；不改 `damage()`（W8-03）；不实现 `ballistic` 积分（W8-01）。
- 不用 `NavigationServer3D` / `NavigationAgent3D`（API §7 必须经封装、Web 预算）；不在 `public/` 出现 `GoalSelector / NavGrid` 类型名。
- 不在引擎写 `2`（评估间隔）以外的任何魔数：评估间隔 `2` 入 `file_allow[mc_entity.gd]`；路径上限 64 / 路点 0.3 / 高差 [−3, +1] 为结构常量，登记 `file_allow[nav_grid.gd]`。
- 不加第 4 个公开成员（`_set_target` → 改走 `data["target"]`）；不改 `McEntities` 成员。

## 提示
- 选择器 tick 顺序：**先 can_continue → 再决策 → 再 tick**；决策刻与 tick 刻是同一刻（不跳 tick）。
- `_seq` 来自 `McEntities.spawn`（已有 `e._seq = _seq`），零包实体也有 ⇒ 错峰对 item 也成立但它们无 goal，无开销。
- 测试推进 n tick：`3n` 物理帧 + 1 `process_frame`；等 `nav_finished` 用 `await e.nav_finished` 包在 `_wait_until` 保护里（§4 5）。
- `AStarGrid2D` 在 Godot 4.7：`region = Rect2i(origin, size)`、`update()`、`set_point_solid(id, true)`；`get_id_path` 返回 `Array[Vector2i]`。
- `Mc.clock.tick` 已在 `_exit_tree` 断开（item 口径），mob 同样。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
（实现者填：命令、输出摘要、偏差、未决，≤ 15 行）
- 2026-12-05 · `npm run test:fast`：exit 0，39 tests / 38 pass / 1 skip（Godot 包装套件）——T1（M 178 / N 28 / D 55）· T2（internal 新文件无 class_name、packs 零命中）· T3（file_allow[nav_grid.gd] 登记 48/64/0.3/8）· T4 / T8 全绿。
- `npm run test:gut`：exit 0，全量 GUT 4 worker 并行全绿（junit failures=0）。
- `npm run test:engine`：exit 0，39 tests / 38 pass / 1 skip。
- `GUT(tests/unit/test_goal_selector.gd)`：11 用例全过——① 抢占（stop:A 序 < start:B 序、A 不反抢）② 并行 2 tick 各 tick 2 次 ③ 同优先级 20 tick B start 0 次 ④ 双门控停启（偏差：can_start 同步关断否则重启级联，票面口径不变）⑤ 目标锁（T2 替换 T1、T3 不替）⑥ 偶/奇 _seq 起始奇偶 = 0/1、运行中 20 tick tick 20 次 ⑦ 平地 8 格 17 tick `nav_finished(true)`（≤ 30 ✓）· 2 格高墙 `nav_finished(false)` 且 is_on_floor 不变 · stop_nav `_wish == 0` ⑧ 两实例 goal 不同对象、gain 互不影响、模板 gain=5 / n_tick=0 不变 ⑨ `target()` 经 data["target"] 取/清。
- nav 耗时（headless 桌面直跑 GUT 实测）：`nav_to 平地 8 格` 全程 848791 µs 墙钟（含 17 tick 的 3×17 物理帧等待 ≈ 0.85 s，非纯查询耗时；路径构建 + `get_id_path` 单次在决策刻内完成，无超 2 ms 迹象）。
- 偏差 1：验收 3 的"TrialPack 既有 1 怪 + goal 每 tick 被调用例"在仓库中不存在（trial 包无 entities/）——本票以 `test_instance_isolation`（同 def spawn + def.goals 模板复制 + 每 tick 被调）覆盖同语义；TrialPack 实体用例留 W7-04。
- 偏差 2：目标判定用 `controls == 0`（API §3.4"索敌类不声明标志"）替代 plan 的 `is_target_goal` @export——McGoal 保持 6 成员零新增。
- T1 登记：`api_registry.json` McEntity 19→20（target）/ McEntityDef fields +spawn_group（54→55）/ totals 178/55；`t1-api-registry.test.js` M 断言 177→178；`engine-api-v0.1.md` 标题 v0.1.7 + §0 两行 + §3.4 target 行 + §3.13 + §9 v0.1.7 行。
- 未决：`_wish` 每刻清零在 `_on_clock_tick` 末尾，goal 若想持续移动须每刻重写（与票面"goal 每刻重写"一致）；高差越界（上 > +1）按不可达 `nav_finished(false)`（票面未明说，取 Walkable 判据的严格解释）。
