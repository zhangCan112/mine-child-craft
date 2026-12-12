# M6-02 活塞 / 粘性活塞 12 格推拉链与粘液/蜂蜜粘连

## 目标
实现完整的 Java 1.21.4 活塞推动与粘性活塞拉回解算引擎：12 格上限、粘液块/蜂蜜块 6 邻粘连（两者互不粘连）、不可推动方块阻断、可替换/附着方块压毁掉落、同步迁移被推格的 `block_data` 与单刻短脉冲吐块机制，零公开 API 扩容，零包静默。

## 契约

1. **活塞引擎模块（新建 `godot/mc_engine/internal/piston_engine.gd`，无 `class_name`，零 T8 seam）**：
   - 全走公开 `Mc.world.get_block` / `edit` / `get_block_data` / `set_block_data` / `is_loaded` / `chunk_of` 与 `_Rule.value`。
   - **推拉结构解析纯函数**：
     - `static func resolve_push(piston_pos: Vector3i, dir: Vector3i, retracting: bool = false) -> Dictionary`：
       - 读 `limit := int(_Rule.value(&"piston_push_limit"))`（零包 `<= 0` 返回 `{"ok": false, "move": [], "destroy": []}`）；
       - 移动方向 `md := -dir if retracting else dir`，起始格 `start := piston_pos + (dir * 2 if retracting else dir)`；
       - 收集推动线与粘连分支：
         - 空气直接停；可替换（`is_replaceable`）或附着块（`support != &"none"`）归入 `destroy` 并停；
         - 不可推动块（`hardness < 0` 如基岩、容器 `inventory_size > 0`、命中 `rule("piston_immovable_tags")` 如黑曜石、已伸出活塞 `block_data["extended"] == true`）→ 整体失败 `ok = false`；
         - 普通块加入 `move` 并沿 `md` 向前推进；
         - 命中 `rule("piston_slime_blocks")`（字典 `{block_id: group_name}` 如 `slime_block: "slime"`, `honey_block: "honey"`）：对其 6 邻扩展粘连——**仅当邻块非活塞本体、可推动、且不是另一个不同组的粘连块（`slime` 与 `honey` 互不粘连！）时加入粘连分支**，并对新加入格沿 `md` 递归检查前方推挤；
         - 任何时刻 `move.size() > limit` → 整体失败 `ok = false`；
       - 按沿 `md` 投影从远到近排序 `move`（保证搬移无覆写冲突），返回 `{"ok": true, "move": Array[Vector3i], "destroy": Array[Vector3i]}`。
   - **执行伸出与收回**：
     - `static func extend(piston_pos: Vector3i, dir: Vector3i, sticky: bool = false) -> Dictionary`：调用 `resolve_push`，若 `ok` 则先以 `&"entity"` 压毁 `destroy` 格，再按远→近顺序搬移每个方块及其 `get_block_data` 到 `pos + dir`（原位写空气），给活塞写 `block_data["extended"] = true`，在 `piston_pos + dir` 写活塞头标记。
     - `static func retract(piston_pos: Vector3i, dir: Vector3i, sticky: bool = false, short_pulse: bool = false) -> Dictionary`：清 `piston_pos + dir` 活塞头并置活塞 `extended = false`；若 `sticky and not short_pulse`，调用 `resolve_push(piston_pos, dir, true)` 拉回 `move` 中各格（含 `block_data` 迁移）；`short_pulse == true` 时仅收回活塞头（吐块留在原地！）。

2. **代码与门禁铁律**：
   - 零注释（T9）、T1 零扩容、T8 零新 seam、T3 仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_piston_engine.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **12 格上限**：一排 12 块石头成功推进 1 格且 `block_data` 随之迁移；13 块石头被拒绝 `ok == false` 原位不动。
2. **不可推动与压毁**：前方有黑曜石/基岩/容器箱子 → 拒绝推动；前方有火把/草 → 压毁后其余石头正常前进。
3. **粘性活塞拉回与吐块**：常规收回把前方石块拉回 1 格；`short_pulse = true` 收回时石块留在原位（吐块）。
4. **粘液块与蜂蜜块粘连**：粘液块带动侧邻普通块整体推拉；粘液块旁的蜂蜜块不被拉动（互不粘连）。
5. **零包静默**：零包 `piston_push_limit == 0` 时拒绝推动且不改世界。

## 不要做
- 不修改 `mc_world.gd`、`redstone_engine.gd`、`automation_rails.gd`、`packs/vanilla/*`；不运行 Godot / GUT。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查修正：`test_piston_engine.gd:140/336` 改为断言 `not get_block_data(HEAD).has("head")`（原方块自有 `{"k": ...}` 未被破坏）。
- 实测：`test_piston_engine.gd` **11/11 全绿**；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

