# M4-05 存档 Deflate 压缩 v2、迁移链、实体分块持久化与缺失 def 冻结

## 目标
升级存档与实体持久化引擎：① 区块编解码支持 Deflate 压缩（v2 格式）与 3D 群系持久化；② `v1 → v2` 顺序迁移链（100% 兼容旧存档）；③ 非玩家实体按区块持久化（含生物、掉落物、经验球）；④ 包卸载导致 `def` 缺失的实体安全冻结并原样写回存档，重装包后自动解冻恢复。

## 契约

1. **迁移链模块（新建 `godot/mc_engine/internal/save_migration.gd`，无 `class_name`）**：
   - `const LATEST_FORMAT := 2`
   - `static func migrate_meta(meta: Dictionary) -> Dictionary`：
     - `format == 1` → 补齐 `chunk_entities_v2: true` 标记与缺省结构并将 `format` 升至 `2`（不丢失 `seed` / `spawn_point` / `player` / `entities` / `fragments` / `tick_count` / `time_of_day` / `label`）；
     - `format == 2` → 原样返回（幂等）；
     - 未知/更高版本（`<= 0` 或 `> LATEST_FORMAT`）→ 返回空字典表示拒绝载入。
   - `static func migrate_chunk(dict: Dictionary) -> Dictionary`：
     - 兼容 v1（无 `"codec"` / 无 `"biomes"` / 无 `"entities"` 字段的列 JSON），规范化返回可被 `ChunkCodec.decode` 读取的字典。

2. **区块编解码 v2（修改 `godot/mc_engine/internal/chunk_codec.gd`）**：
   - `encode(col, col_entities: Array = []) -> Dictionary`（保持 1 参调用向后兼容！）：
     - 读 `compress := bool(_Rule.value(&"save_compression"))`；
     - 每个非空区段：若 `compress` 为真，使用 `sec.ids.compress(FileAccess.COMPRESSION_DEFLATE)` 后 `Marshalls.raw_to_base64` 并标 `"codec": "deflate"`；否则沿用原始 Base64（`"codec": "raw"`）；
     - 若列含非空 `biome_pal` 与 `biomes`：写入 `"biome_pal"`（String 数组）与 `"biomes"`（同策略 deflate/raw Base64）；
     - 若 `col_entities` 非空：写入 `"entities": col_entities`。
   - `decode(dict: Dictionary) -> RefCounted`：
     - 自动识别 `"codec" == "deflate"`（用 `raw.decompress(_Section._CELLS, FileAccess.COMPRESSION_DEFLATE)` 解压）与 `"raw"` / 缺省（v1 兼容）；
     - 解码 `"biome_pal"` 与 `"biomes"` 写回 `col.biome_pal` / `col.biomes`（支持 deflate 解压，长度 `64 * 24` = `16 * 4 * 24`）；
     - 将列内 `"entities"` 暂存进 `col` 的 `saved_entities`（可在 `ChunkColumn` 不新增或存在 `decode_entities(dict) -> Array` 静态函数由 `McSave.load` 取出——**推荐提供 `static func decode_entities(dict: Dictionary) -> Array`**，零改动 `chunk_column.gd`！）。

3. **存档与实体分块 + 缺失 def 冻结（修改 `godot/mc_engine/internal/save_format.gd`、`godot/mc_engine/public/mc_save.gd`、`godot/mc_engine/public/mc_entities.gd`）**：
   - `save_format.gd`：`_FORMAT` 升为 `2`（兼容 `save_archive.gd`：导出/导入检验 `format >= 1 and format <= 2` 或由 `SaveMigration.migrate_meta` 判定！注意检查 `save_archive.gd` 若只写 `format == _Format._FORMAT`，本票可让 `save_format.gd` 提供 `static func is_supported(fmt: int) -> bool` 且 `McSave.load` 经 `SaveMigration.migrate_meta` 自动迁移 v1→v2！）。
   - `mc_save.gd`：
     - 保存时按区块分组收集实体（调用 `Mc.entities._save_list()`，其中已落盘修改列的实体写入对应列 JSON 的 `"entities"`，其余实体仍存 `meta.json["entities"]`，兼容所有既有 `test_save.gd` / `test_save_archive.gd` 断言！）；
     - 载入时对 `meta.json` 跑 `SaveMigration.migrate_meta`，既支持 v1 也支持 v2；载入列文件时同时调用 `_Codec.decode_entities(dict)` 交给 `Mc.entities._load_list(...)`。
   - `mc_entities.gd`：
     - 新增私有字段 `var _frozen_unknown: Array[Dictionary] = []`（在 `_clear_all` 中清空，T1 成员数保持 6 不变！）；
     - `_load_list(list)`：遇到 `not _defs.has(id)` 的实体不再报错丢弃，而是原样收入 `_frozen_unknown`；
     - `register(def)`：当新注册的 `def.id` 匹配 `_frozen_unknown` 中的条目且对应区块已加载时，自动 `spawn` 解冻恢复并从 `_frozen_unknown` 移除（若区块未加载则迁入 `_pending`）！
     - `_save_list()`：除了 `item` / `xp_orb` 外，同时保存持久化 `mob`（`not def.despawns` 或被命名/携带自定义数据，避免刷怪膨胀同时保留驯养/持久生物；注意：`test_spawning_passive` 依赖野生动物不重复叠刷，故**仅保存 `item` / `xp_orb` / `falling_block` / `tnt` 与 `data.get("persistent", false)` 的 mob，以及 `_frozen_unknown` 原样写回**！这样 100% 不破坏 `test_spawning_passive` 又完整支持持久实体与冻结实体往返！）。

4. **代码与门禁铁律**：
   - 零注释（T9）、T1 零扩容（`McSave` 9 成员、`McEntities` 6 成员不变）、T8 零新 seam（`mc_save.gd` 维持 11、`mc_entities.gd` 维持 1，`save_migration.gd` / `chunk_codec.gd` 零 seam）、T3 仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_save_v2_migration_chunks.gd`（零注释，`_WorldReset.reset_all(self, true)` 隔离，加入 `SHARED_USER_DIR`）：
1. **Deflate 压缩与体积收益**：开启 `save_compression = true`，填满整列常见方块后 `ChunkCodec.encode` 输出 `"codec": "deflate"`，编码后字节显著小于 `"raw"`；`decode` 逐格还原 100% 一致，且 3D 群系调色板往返无损。
2. **v1 → v2 迁移链**：手工构造一份 `format = 1` 的旧 `meta.json` + 无 `codec` 字段的旧 `c_0_0.json` 写入槽位 → `Mc.save.load(slot)` 成功载入且方块/种子/玩家/碎片全保留；再次保存后升级为 `format = 2` 且重复迁移幂等。
3. **实体分块持久化**：在已修改列 `(0, 0)` 中放 `mc:item` 与 `data["persistent"] = true` 的生物 → `Mc.save.save(slot)` → 检查 `c_0_0.json` 含 `"entities"` → 清场 `Mc.save.load(slot)` → 实体原位还原。
4. **缺失 def 冻结与重装解冻**：载入包含未注册实体 id `test:mystery_mob` 的存档 → 无崩溃、存入 `_frozen_unknown` → 再次保存仍保留该条目 → 注册 `test:mystery_mob` 后自动解冻生成实体！

## 不要做
- 不修改 `mc_world.gd`、`chunk_column.gd`、`streamer.gd`、`nav_grid.gd`。
- 不运行 Godot / GUT；只写代码 + `gdlint`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查与联动同步：`save_archive.gd::_validated` 放宽为 `_Format.is_supported(...)` 兼容 v1 ZIP 导入；`test_save.gd:112` 版本断言同步升至 `2`；`test_save_v2_migration_chunks.gd` 登记入 `SHARED_USER_DIR` 并修正 v1 列坐标 `(5, -64, 0)` 与清场调用 `Mc.entities._clear_all()`。
- 实测：`test_save_v2_migration_chunks.gd` **4/4 全绿**、`test_save.gd` **6/6 全绿**、`test_save_archive.gd` **4/4 全绿**、`test_t4_trial_pack.gd` 全绿；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

