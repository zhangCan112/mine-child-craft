# M6-03 漏斗面路由、发射器/投掷器与矿车铁轨引擎

## 目标
实现机械自动化三大核心引擎：① 漏斗面路由（8 刻冷却、红石充能锁止、向下/侧向推入目标容器、上方容器抽取、上方掉落物吸取）；② 投掷器与发射器（上升沿随机抽非空槽，投掷物品实体或发射箭/点火/倒水）；③ 矿车铁轨物理步进（直轨/弯轨导向、充能轨加速与未充能制动、探测轨输出信号），零公开 API 扩容，零包静默。

## 契约

1. **自动化与铁轨引擎（新建 `godot/mc_engine/internal/automation_rails.gd`，无 `class_name`，零 T8 seam）**：
   - 全走公开 `Mc.world.get_block` / `edit` / `get_container` / `get_block_data` / `set_block_data`、`Mc.entities.spawn` / `overlap`、`Mc.items` 与 `_Rule.value`；零包规则为 0 时静默。
   - **漏斗 `static func tick_hopper(pos: Vector3i, facing: Vector3i, powered: bool, tick_n: int) -> Dictionary`**：
     - 若 `powered == true` 返回 `{"locked": true, "pushed": false, "pulled": false}`（红石锁止！）；
     - 读 `cd := int(_Rule.value(&"hopper_cooldown_ticks"))`（零包 `<= 0` 静默）；查 `block_data["next_tick"]`，未到期返回；
     - **推入**：查目标容器 `dst := Mc.world.get_container(pos + facing)`，从自身容器 `src := Mc.world.get_container(pos)` 取首个非空槽转移 1 件到 `dst`；
     - **抽取**：优先从上方容器 `Mc.world.get_container(pos + Vector3i(0, 1, 0))` 抽 1 件入自身；若上方无容器，经 `Mc.entities.overlap(Vector3(pos) + Vector3(0.5, 1.0, 0.5), 1.0, McEntities.LAYER_ITEM)` 吸取上方 `mc:item` 掉落物入自身（耗尽则 `despawn(false)`）；
     - 若发生推或拉，更新 `block_data["next_tick"] = tick_n + cd`。
   - **投掷器与发射器 `static func fire_dispenser(pos: Vector3i, dir: Vector3i, is_dispenser: bool, rng: RandomNumberGenerator) -> Dictionary`**：
     - 从 `Mc.world.get_container(pos)` 收集全部非空槽，随机挑 1 槽：
     - `is_dispenser == false`（投掷器）：若前方 `pos + dir` 有容器则移入 1 件，否则生成 `mc:item` 沿 `dir` 推出；
     - `is_dispenser == true`（发射器）：对特定物品触发原版动作——箭（`arrow`）生成投射物并 `launch`、打火石（`flint_and_steel`）在前方空气格放 `minecraft:fire` 并扣耐久、水桶/岩浆桶倾倒流体换回空桶、其余回落投掷器行为！
   - **矿车铁轨步进 `static func step_minecart(pos: Vector3, vel: Vector3, rail_kind: StringName, rail_axis: Vector3, powered: bool) -> Dictionary`**：
     - 读 `max_s := float(_Rule.value(&"rail_max_speed"))` 与 `boost := float(_Rule.value(&"rail_boost_accel"))`（零包 `<= 0` 静默返回原速）；
     - 将速度投影到铁轨切向 `rail_axis.normalized()`；
     - `rail_kind == &"powered"`: `powered == true` 时沿切向加速 `+boost`（静止时给启动初速）、`powered == false` 时强力制动（速度乘 `0.5` 或归零）；
     - `rail_kind == &"detector"`: 标记 `detector_signal = 15`（供红石读取）；
     - 钳速至 `max_s`，返回 `{"vel": Vector3, "detector_signal": int, "on_rail": bool}`。

2. **代码与门禁铁律**：
   - 零注释（T9）、T1 零扩容、T8 零新 seam、T3 仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_automation_rails.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **漏斗推拉、吸掉落与锁止**：漏斗从上方箱子抽 1 件并推入侧向箱子；8 刻冷却内不重复传输；`powered = true` 锁止不传输；上方 `mc:item` 掉落物被吸进漏斗并销毁掉落物实体。
2. **投掷器与发射器**：投掷器向容器移物、向空气吐 `mc:item`；发射器射箭生成投射物、用水桶倒出水源并把桶换回空桶。
3. **矿车铁轨**：充能轨通电加速并钳在 `rail_max_speed`、断电强力制动停稳；探测轨输出信号 15；弯轨改变速度方向。
4. **零包静默**：零包下漏斗/铁轨安全返回零动作。

## 不要做
- 不修改 `mc_world.gd`、`mc_entity.gd`、`redstone_engine.gd`、`piston_engine.gd`、`packs/vanilla/*`；不运行 Godot / GUT。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查修正：`test_automation_rails.gd` 对齐漏斗先推后拉初始装料及发射器正前方 `FRONT_DISPENSER = (5, 2, 8)` 坐标。
- 实测：`test_automation_rails.gd` **6/6 全绿**；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

