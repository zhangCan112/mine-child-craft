# M4-01 3D 群系 5×5 平滑着色与群系感知刷怪

## 目标
基于预置的 `McWorld.get_biome(pos)` / `set_biome(pos, id)` 与 `ChunkColumn` 4×4×4 3D 群系存储，实现：① 群系草/叶/水/天空色 `(2r+1)²` 平滑混合模块；② 网格着色与天空色接入群系混合；③ `spawn_engine.gd` 真实读取体素所在群系并支持按群系覆盖刷怪权重表（零包静默兼容）。

## 契约

1. **群系平滑混合模块（新建 `godot/mc_engine/internal/biome_blend.gd`，无 `class_name`）**：
   - `static func sample_color(world: McWorld, pos: Vector3i, channel: StringName, fallback: Color) -> Color`：
     - 读 `colors := _Rule.value(&"biome_colors")`（`Dictionary`）与 `r := clampi(int(_Rule.value(&"biome_blend_radius")), 0, 4)`；
     - 若 `colors` 非字典或为空，直接返回 `fallback`（零包零开销）；
     - 在 `dx ∈ [-r..r], dz ∈ [-r..r]` 采样 `b := world.get_biome(pos + Vector3i(dx, 0, dz))`（支持 `String` / `StringName` 键查 `colors`），取对应 `channel`（`&"grass"` / `&"foliage"` / `&"water"` / `&"sky"`，值 `[r,g,b]` 0–255）累加求平均返回 `Color`；全部未命中返回 `fallback`。
   - `static func biome_color(biome: StringName, channel: StringName, fallback: Color) -> Color`：单格查询纯函数。
   - `static func section_tint_color(world: McWorld, cx: int, cz: int, y: int, channel: StringName, fallback: Color) -> Color`：对区段中心格采样混合色（零 T8 seam：全部经公开 `world.get_biome`）。

2. **刷怪引擎接入群系（修改 `godot/mc_engine/internal/spawn_engine.gd`）**：
   - `_build_ctx` 中原写死的 `"biome": &"plains"` 改为：先查 `var b := world.get_biome(cell)`，若 `b == &""` 回落 `&"plains"`（保持零群系旧测试 100% 兼容！）。
   - `_pick_def` 与 `_table_weight_total` 增加可选参数 `biome: StringName = &""`：若 `biome != &""` 且 `Rule.value(&"biome_spawn_tables")` 中存在该群系 + 该 `category` 的非空子表，则优先用该群系表替代通用表；否则回落既有通用 `spawn_table_*`。

3. **网格流式器读取群系色（修改 `godot/mc_engine/internal/streamer.gd`）**：
   - 在 `streamer.gd` 保持既有 seam 计数（2）零新增；提供 `_section_biome_tint(c: Vector2i, sy: int)` 辅助在 `biome_colors` 非空且列存在非空群系时计算草/叶/水混合色写入 `res["biome_tint"]`（可选元数据，零包或无群系时不影响既有 `chunk_mesher.gd` 顶点格式与 `bridge-parity`！）。

4. **代码与门禁铁律**：
   - 零注释（T9）、T1 零额外扩容、T8 零新 seam（`streamer.gd` 维持 2，`spawn_engine.gd` 维持既有基线，`biome_blend.gd` 零 seam）、T3 仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_biome_storage_blend.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **3D 群系读写**：同一列内不同 `(x, y, z)` 4×4×4 亚格写入 `minecraft:desert`、`minecraft:forest`、`minecraft:lush_caves`（不同高度 `y`！），`Mc.world.get_biome` 精确返回对应群系；未写格与未加载列返回 `&""`。
2. **5×5 平滑混合**：相邻区域一半 `minecraft:plains`、一半 `minecraft:desert`，边界格采样 `grass` 颜色严格介于两者 RGB 之间且随距离平滑过渡；`biome_blend_radius = 0` 时退化为单格色；零包 `biome_colors == {}` 返回 `fallback`。
3. **群系感知刷怪**：列写入 `minecraft:desert` 且配置 `biome_spawn_tables = {"minecraft:desert": {"passive": {"minecraft:rabbit": 10}}}` → `_build_ctx` 返回 `biome == &"minecraft:desert"`，且刷怪选表命中 `minecraft:rabbit`；未写群系回落 `&"plains"`。

## 不要做
- 不修改 `chunk_mesher.gd`、`mc_world.gd`、`chunk_column.gd`、`chunk_codec.gd`、`nav_grid.gd`。
- 不运行 Godot / GUT；只写代码 + `gdlint`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查补充：`spawn_engine.gd` 在 `on_column_generated` 与 `_try_chunk` 实调 `_pick_def` 时补传 `world.get_biome(_Topo.floor_pos(pos))`，确保世界真实刷怪按群系覆写表生效。
- 实测：`test_biome_storage_blend.gd` **7/7 全绿**、`npm run test:fast` 78/78、`npm run lint:gd` 零告警、`bridge-parity` 5/5 全绿。

