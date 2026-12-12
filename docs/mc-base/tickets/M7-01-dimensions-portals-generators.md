# M7-01 传送门检测与坐标映射 + 下界/末地地形生成器

## 目标
基于预置的 `McWorld.switch_layer(id)` / `current_layer()` 多维度底座，实装：① 下界传送门矩形黑曜石框检测（4×5 至 23×23）与 8:1 坐标映射及末地传送门 12 框激活；② 下界地形生成器（基岩顶底 + 3D 洞窟地狱岩 + 熔岩海 + 下界要塞/萤石簇）；③ 末地地形生成器（中心末地石主岛 + 10 根黑曜石柱 + 外岛环带）。

## 契约

1. **传送门引擎（新建 `godot/mc_engine/internal/portal_engine.gd`，无 `class_name`，零 T8 seam）**：
   - `static func detect_nether_frame(inner_pos: Vector3i, axis: StringName) -> Dictionary`：
     - `axis` 为 `&"x"`（框在 XY 平面）或 `&"z"`（框在 ZY 平面），从 `inner_pos` 向四周扫描连续空气矩形，检查四边全为命中 `piston_immovable_tags` / `&"minecraft:obsidian"` 的边框块且内部宽 `∈ [min_w-2 .. max_s-2]`、高 `∈ [min_h-2 .. max_s-2]`（读 `rule("portal_min_width")` / `portal_min_height` / `portal_max_size`，零包 `<= 0` 返回 `{"ok": false}`）；
     - 返回 `{"ok": bool, "min": Vector3i, "max": Vector3i, "width": int, "height": int, "axis": axis}`。
   - `static func map_nether_pos(pos: Vector3, from_layer: StringName, to_layer: StringName) -> Vector3`：
     - 读 `scale := float(_Rule.value(&"nether_coord_scale"))`（原版 `8.0`，零包 `<= 0` 原样返回）；
     - `overworld → nether`：`x / scale, y, z / scale`；`nether → overworld`：`x * scale, y, z * scale`。
   - `static func is_end_portal_ready(center: Vector3i) -> bool`：
     - 检查 3×3 中心外围 12 格是否均存在且 `block_data["eye"] == true`（或属性 `eye == true`）。
   - `static func travel(player: McPlayer, target_layer: StringName, target_pos: Vector3) -> bool`：
     - 调用 `Mc.world.switch_layer(target_layer)`，成功后 `player.teleport(target_pos)` 并返回 `true`。

2. **下界与末地生成器（新建 `godot/packs/vanilla/gen/nether_terrain.gd`、`godot/packs/vanilla/gen/end_terrain.gd`，纯公开 API，T2/T8 零容忍）**：
   - `nether_terrain.gd`（`extends McGenerator`, `stage = &"terrain"`, `priority = 0`）：仅当 `world.current_layer() == &"nether"` 时执行；生成 `y = 0` 与 `y = 127` 基岩顶底、3D 噪声洞腔（地狱岩或备用石头回落，优先 `Mc.blocks.has(&"minecraft:netherrack")` 兼容未追加前单测！）、`y <= 31` 熔岩海、顶部发光块簇。
   - `end_terrain.gd`（`extends McGenerator`, `stage = &"terrain"`, `priority = 0`）：仅当 `world.current_layer() == &"the_end"` 时执行；在原点半径 48 格生成末地石主岛（优先 `minecraft:end_stone` 回落 `minecraft:sandstone`）、在半径 36 圈上确定性竖起 10 根黑曜石柱，距原点 > 100 格生成外岛浮岛。

3. **代码与门禁铁律**：
   - 零注释（T9）、T1 零额外扩容、T8 零新 seam、T2/T8 对 `packs/` 零容忍、T3 引擎仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_dimensions_portals.gd`（零注释，`_WorldReset.reset_all(self, true)` 隔离，加入 `SHARED_USER_DIR`）：
1. **多维度切换与数据隔离**：主世界放金块 → `switch_layer(&"nether")` 发出 `layer_changed` 且主世界金块不在下界 → 下界放黑曜石 → 切回 `&"overworld"` 金块完好；存档清场重载后两层方块双双恢复！
2. **传送门框与 8:1 映射**：4×5 与 6×7 黑曜石框检测通过、缺 1 边或仅 3×4 拒绝；`overworld (80, 64, -160) ↔ nether (10, 64, -20)` 精确往返；12 眼齐全的末地框激活通过、缺 1 眼返回 `false`。
3. **下界与末地地形生成**：在 `&"nether"` 生成列验证基岩顶底 + 熔岩海 + 3D 洞腔；在 `&"the_end"` 原点列验证主岛浮空地形与黑曜石柱；在 `&"overworld"` 两个生成器零写入。

## 不要做
- 不修改 `mc_world.gd`、`vanilla_pack.gd`、`terrain_plains.gd`；不运行 Godot / GUT。

## 实测记录（2026-12-13，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查修复：`portal_engine.gd:67` 对 `eye_v` 改用 `eye_v is bool and bool(eye_v)` 避免 `bool(null)` 构造报错；`test_dimensions_portals.gd` 替换 `PackedInt32Array.max()` 为循环求最大并给 `McPlayer` 用 `add_child_autofree` 入树，登记入 `SHARED_USER_DIR`。
- 实测：`test_dimensions_portals.gd` **4/4 全绿**；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

