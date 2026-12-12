# M6-01 红石强弱充能传播引擎与 10 类核心元件

## 目标
实现数据驱动的 Java 1.21.4 红石信号传播引擎（强充能/弱充能区分、0–15 衰减、BFS 稳定收敛）与 10 类核心红石元件（粉、红石块、拉杆、按钮、压力板、火把反相、中继器延迟与锁存、比较器比较/作差/容器测满、侦测器脉冲、红石灯），零公开 API 扩容，零包静默。

## 契约

1. **红石引擎模块（新建 `godot/mc_engine/internal/redstone_engine.gd`，无 `class_name`，零 T8 seam）**：
   - 全走公开 `Mc.world.get_block` / `edit` / `get_container` / `get_block_data` / `set_block_data` 与 `_Rule.value`；元件角色按 `rule("redstone_tags")`（字典：角色名 → tag 名或方块 id，无硬编码原版方块 id！）识别；零包 `redstone_max_power <= 0` 时所有查询返回 `0`。
   - **信号读取纯接口**：
     - `static func strong_power_from(pos: Vector3i, dir: Vector3i) -> int`：格 `pos` 沿 `dir` 进入 `pos + dir` 的强充能 `0..max_p`（红石块 `max_p`、开启拉杆/按钮/压力板 `max_p`、点亮红石火把 `max_p`、中继器沿 `facing` 输出 `max_p`、比较器沿 `facing` 输出 `output_power`、侦测器脉冲沿 `facing` 输出 `max_p`）。
     - `static func weak_power_at(pos: Vector3i) -> int`：格 `pos` 受到的最高充能（直接强充能 + 实心邻块传递的强充能 + 相邻红石粉的 `power`）。
     - `static func is_powered(pos: Vector3i) -> bool`：`weak_power_at(pos) > 0`。
   - **网络传播与元件评估**：
     - `static func propagate_wire(origin: Vector3i) -> Array[Vector3i]`：两段 BFS（收集连通红石粉网络 → 以各粉格外部强输入及直接相邻电源为种子按最大优先松弛 `next = cur - 1` 至 0），将新 `power` 写入 `Mc.world.set_block_data`（若方块有 `power` 属性亦同步），返回变化坐标列表。
     - `static func evaluate_torch(pos: Vector3i) -> bool`：检查附着块是否被充能 → 反相 `lit = not powered` 并写回 `block_data`，返回状态是否翻转。
     - `static func evaluate_repeater(pos: Vector3i) -> Dictionary`：输入取反 `facing` 侧信号；左右两侧若有充能中继器/比较器指向本格则 `locked = true`（保持旧输出）；否则返回 `{"powered": bool, "locked": bool, "delay_ticks": delay * redstone_repeater_unit}` 并更新 `block_data`。
     - `static func comparator_container_signal(inv: McInventory) -> int`：空容器返回 `0`，非空按 Java 公式 `floor(1 + 14 * sum(count/max_stack) / inv.size)` 返回 `1..15`（T3 `14` 写成 `15 - 1`！）。
     - `static func evaluate_comparator(pos: Vector3i) -> int`：背向输入 `rear`（后方容器满度优先，否则后方红石信号）、侧向 `side = maxi(left, right)`；`compare` 模式 `rear if rear >= side else 0`，`subtract` 模式 `maxi(rear - side, 0)`；写入 `block_data["output_power"]` 并返回。
     - `static func trigger_observer(pos: Vector3i) -> Dictionary`：记录侦测器输出 `1` 刻脉冲并返回 `{"powered": true, "pulse_ticks": 1}`。
     - `static func update_lamp(pos: Vector3i) -> bool`：按 `is_powered(pos)` 更新红石灯 `lit` 状态，返回当前是否点亮。

2. **代码与门禁铁律**：
   - 零注释（T9）、T1 零新增公开成员、T8 零新 seam、T3 引擎仅用 `global_allow` 字面量（`14` 写 `15 - 1`）、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_redstone_engine.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **0–15 衰减与强弱充能区分**：16 格长红石粉连红石块 → 第 1 格 `15`、第 15 格 `1`、第 16 格 `0`；强充能实心块可驱动对侧红石粉，弱充能实心块可激活对侧红石灯但**不**驱动对侧红石粉。
2. **火把反相**：附着块未充能时火把亮输出 15，附着块被充能后火把熄灭输出 0。
3. **中继器延时与锁存**：`delay=1..4` 给出 `2/4/6/8` 刻延时并将衰减信号重放大回 15；侧面被充能中继器锁存后输入变化输出锁定不变。
4. **比较器比较/作差/测满**：空箱 0、半满箱 ~8、全满箱 15；比较模式 `rear 10 < side 12 → 0`，作差模式 `12 - 5 = 7`。
5. **侦测器脉冲与零包静默**：侦测器输出 1 刻脉冲；零包 `redstone_max_power == 0` 时全接口静默返回 0。

## 不要做
- 不修改 `mc_world.gd`、`piston_engine.gd`、`automation_rails.gd`、`packs/vanilla/*`；不运行 Godot / GUT。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 实测：`test_redstone_engine.gd` **6/6 一次全绿**；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

