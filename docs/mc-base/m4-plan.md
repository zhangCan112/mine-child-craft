# M4 实施计划：宏观主世界（多群系、3D 洞穴、跨区块结构、3D 寻路与压缩存档）

> 日期：2026-12-12 · 架构师 / 审查：GLM-5.4 · 实现：GLM-5.3-Flash（`#high`）· 基线 commit：`380776f7`
> API 演进：按路线图 §3 启动 **API v0.2 批 1**（预算 `M: 180 → 195`，本批 +2：`McWorld.get_biome(pos)` / `McWorld.set_biome(pos, id)`，`M = 182`，`N = 28/32`，`D = 56/56`）；向后兼容 `API_VERSION = "0.1"` 包清单。
> 铁律：零新 T8 seam；自写代码零注释（T9）；引擎零玩法数值硬编码（T3）；既有 `chunk_mesher.gd` 与 `packs/vanilla/gen/{terrain_plains,water_plains,ore_coal,trees_oak}.gd` 保持不动，确保 `bridge-parity` 零漂移。

## 0. 波次与写域互斥图

```
预置（lead 先行落盘并验证全绿）：
  API v0.2 批 1：McWorld.get_biome / set_biome + ChunkColumn 4×4×4 3D 群系调色板存储 + api_registry.json / engine-api-v0.1.md / t1-api-registry.test.js 同步
  M4 共享 rule 键：biome_colors / biome_blend_radius / biome_spawn_tables / save_compression / nav_hazard_tags / nav_3d_enabled / worldgen_profile / cave_config / ore_veins / structure_spacing（rule_defaults.gd + rules.json + bake-manifest.json）

Wave 1（三票并行，写域严格互斥）：
  M4-01  3D 群系 5×5 平滑着色与群系感知刷怪       ──► internal/biome_blend.gd, internal/streamer.gd, internal/spawn_engine.gd, tests/unit/test_biome_storage_blend.gd
  M4-04  3D / 分层避险寻路（洞穴多层 + 危险避让）  ──► internal/nav_3d.gd, internal/nav_grid.gd, tests/unit/test_nav_3d_hazard.gd
  M4-05  存档 Deflate 压缩 v2、迁移链、实体分块与冻结 ──► internal/save_migration.gd, internal/chunk_codec.gd, internal/save_format.gd, public/mc_save.gd, public/mc_entities.gd, tests/unit/test_save_v2_migration_chunks.gd

Wave 2（Wave 1 合入并通过验收后并行，写域严格互斥）：
  M4-02  多群系地形、3D 洞穴、全矿脉与全树种生成器  ──► packs/vanilla/gen/{biomes_overworld.gd,caves_3d.gd,ores_full.gd,trees_biomes.gd}, tools/bake-vanilla-blocks.mjs, tools/bake-block-atlas.mjs, packs/vanilla/{blocks,items,bake-manifest.json,textures/atlas/*}, tests/unit/test_overworld_biomes_caves.gd
  M4-03  跨区块大型结构管线（Start→裁剪）+ 首批结构 ──► internal/structure_engine.gd, packs/vanilla/gen/structures_overworld.gd, tests/unit/test_structures_cross_chunk.gd
  M4-06  M4 端到端集成（VanillaPack 接线与全链路验证）──► packs/vanilla/vanilla_pack.gd, tests/unit/test_m4_overworld_e2e.gd
```

## 1. 关键架构契约

1. **3D 群系存储（`ChunkColumn` + `McWorld.get_biome / set_biome`）**：
   - 每列按 4×4×4 体素亚格（单区段 4×4×4 = 64 格 × 24 区段 = 1,536 格）存储 `PackedByteArray` 索引 + `biome_pal: Array[StringName] = [&""]`（惰性分配：零写入零内存开销）；
   - `McWorld.set_biome(pos, id)` 在生成期与运行期均有效（生成期只允许写本生成列）；`McWorld.get_biome(pos)` 未加载或未写时返回 `&""`。
2. **群系 5×5 平滑着色与群系刷怪（M4-01）**：
   - `internal/biome_blend.gd` 提供纯函数按 `rule("biome_blend_radius")` 与 `rule("biome_colors")` 在 `(2r+1)²` 邻域内做草/叶/水/天空色均值混合（零包空表时回落既有着色）；
   - `spawn_engine.gd::_build_ctx` 将原先写死的 `"biome": &"plains"` 替换为优先读 `world.get_biome(cell)`（为空时兼容回落 `&"plains"`），并在 `_pick_def` / `_table_weight_total` 支持 `rule("biome_spawn_tables")` 按群系覆盖刷怪权重表。
3. **3D / 分层避险寻路（M4-04）**：
   - `internal/nav_3d.gd` 基于 `AStar3D`（或轻量 3D 稀疏体素 A*）在 `±16×±8×±16` 局部窗口内支持上下多层洞穴/桥梁/楼梯寻路，识别 `rule("nav_hazard_tags")`（岩浆/火/仙人掌高罚分或禁行）与可开门/梯子通道；
   - `nav_grid.gd` 在 `rule("nav_3d_enabled")` 为真且存在多层可行路径或危险格时自动使用 `nav_3d.gd`，零包或简单平地保持既有 2D 快速路径零回归。
4. **存档 v2 压缩、迁移链、实体分块与缺失 def 冻结（M4-05）**：
   - `save_format.gd` 升级 `_FORMAT = 2`（兼容读 v1！）：支持 `chunk_codec.gd` 在 `rule("save_compression")` 为真时对区段 `ids` 做 Godot 原生 `PackedByteArray.compress(FileAccess.COMPRESSION_DEFLATE)` + Base64（标记 `"codec": "deflate"`），同时持久化列内 3D 群系调色板与按列归属的非玩家实体（`col_entities`）；
   - `internal/save_migration.gd` 实现 `v1 → v2` 顺序迁移链（校验版本、升级旧格式字段且幂等不丢数据）；
   - `mc_entities.gd` 在载入未知 `def.id` 实体时不再丢弃，而是保留在 `_frozen_unknown` 列表中随存档原样写回，待对应包重新加载注册该 `def.id` 后自动解冻激活！
5. **多群系、3D 洞穴、全矿脉与全树种（M4-02）**：
   - 保持既有 4 个平原生成器字节不变（`bridge-parity` 零漂移）；新增 `biomes_overworld.gd`（双频温度/湿度/大陆性噪声划分 12 种主世界群系并写入 `Mc.world.set_biome`）、`caves_3d.gd`（3D 奶酪+意面噪声洞穴雕刻与深层岩浆湖）、`ores_full.gd`（8 种矿脉高度分布，含深板岩层）、`trees_biomes.gd`（桦/云杉/丛林/金合欢/深色橡树种），受 `rule("worldgen_profile") == "overworld"` 门控（默认 `"plains"` 保持既有回归零变动）。
6. **跨区块大型结构管线（M4-03）**：
   - `internal/structure_engine.gd` 实现标准两段式确定性跨区块框架：`find_starts(world_seed, chunk_pos, spacing_cfg)` 在 `±1` 结构网格单元内确定性定位结构起点与包围盒 → `clip_pieces(start, chunk_pos)` 只将落入本区块内的件裁剪应用（严格遵守 R-09 只写本区块不写邻区块，跨边界拼接零裂痕！）；
   - `packs/vanilla/gen/structures_overworld.gd` 基于该管线提供首批 4 类结构（沙漠神殿、村庄木屋、废弃传送门、废矿木梁坑道）。
