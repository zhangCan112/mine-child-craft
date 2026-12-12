# M4-03 跨区块大型结构管线与首批原版结构

## 目标
实现通用跨区块大型结构管线（`StructureStart → Piece` 确定性裁剪框架，严格遵守 R-09 只写本区块），并在 VanillaPack 中落地首批 4 类原版结构（沙漠神殿、村庄木屋、废弃传送门、废矿坑道）。

## 契约

1. **通用结构裁剪引擎（新建 `godot/mc_engine/internal/structure_engine.gd`，无 `class_name`）**：
   - 纯静态数学与裁剪模块（零 T8 seam，零内容硬编码 T3）：
   - `static func grid_start(world_seed: int, cell: Vector2i, spacing: int, separation: int, salt: int) -> Vector2i`：
     - 在边长为 `spacing` 区块的网格单元 `cell` 内，基于 `hash([world_seed, cell.x, cell.y, salt])` 确定性选取唯一结构起点区块坐标（留白 `spacing - separation`）。
   - `static func nearby_starts(world_seed: int, chunk_pos: Vector2i, spacing: int, separation: int, salt: int, reach: int = 1) -> Array[Vector2i]`：
     - 枚举 `chunk_pos` 周围 `[-reach..reach]²` 网格单元的确定性结构起点列表。
   - `static func clip_box(min_p: Vector3i, max_p: Vector3i, chunk_pos: Vector2i) -> Dictionary`：
     - 将结构件世界包围盒 `[min_p..max_p]` 裁剪到目标区块 `[cx*16..cx*16+15, cz*16..cz*16+15]`，返回 `{"hit": bool, "min": Vector3i, "max": Vector3i}`（无交集 `hit = false`）。

2. **VanillaPack 结构生成器（新建 `godot/packs/vanilla/gen/structures_overworld.gd`，纯公开 API，T2/T8 零容忍）**：
   - 注意：因为 `packs/` 禁止引用 `res://mc_engine/internal/`（T2），`structures_overworld.gd` 自带同口径的局部确定性网格与裁剪辅助（或两套各自自测一致，零 internal 引用！）。
   - `extends McGenerator`，`stage = &"structure"`, `priority = 10`；按 `rule("worldgen_profile") == "overworld"` 与 `rule("structure_spacing")` 门控。
   - 首批 4 类跨区块结构（尺寸 > 8 格，必然跨区块边界测试裁剪拼接！）：
     1. **`desert_pyramid`**（沙漠群系）：21×12×21 砂岩金字塔 + 内部宝室 + 底部中心箱子（放原版战利品）。
     2. **`village_house`**（平原/草原群系）：9×7×9 橡木+圆石小屋 + 门 + 玻璃窗 + 工作台/箱子。
     3. **`ruined_portal`**（任意陆地群系）：黑曜石残框 + 底部岩浆/石砖 + 箱子。
     4. **`mineshaft`**（地下 `y = -16` 附近）：跨区块橡木木梁走廊 + 火把 + 矿车箱子。
   - 严格只对 `world.chunk_of(pos) == chunk_pos` 的格调 `world.edit(pos, state, &"generation")`（绝不越界写邻区块！）。

3. **代码与门禁铁律**：
   - 零注释（T9）、T2/T8 对 `packs/` 零容忍、T3 引擎仅白名单字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_structures_cross_chunk.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **StructureEngine 纯函数**：`grid_start` 确定性且落入 `[cell*spacing .. cell*spacing + spacing - separation - 1]`；`clip_box` 精确裁剪跨 4 区块包围盒且无交集返回 `hit == false`。
2. **跨区块零裂痕拼接**：强制选一个结构起点使 `desert_pyramid`（21×21）或 `village_house` 横跨 2 个或 4 个相邻区块 → 分别独立生成各区块（任意生成顺序！）→ 合并检查结构全部方块完整连续、零缺口、零越界警告！
3. **确定性**：同 `seed` 不同区块生成顺序产出逐格一致的结构方块。

## 不要做
- 不修改 `mc_world.gd`、`vanilla_pack.gd`、`terrain_plains.gd`、`chunk_mesher.gd`。
- 不运行 Godot / GUT；只写代码 + `gdlint`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 实测：`test_structures_cross_chunk.gd` **11/11 一次全绿**（覆盖 `StructureEngine` 确定性网格与裁剪、沙漠神殿 21×12×21 / 村庄小屋 / 废弃传送门 / 废矿跨 4 区块零裂痕拼接、任意生成顺序逐格一致、`_gen_warned` 为空零越界警告及确定性战利品箱）；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

