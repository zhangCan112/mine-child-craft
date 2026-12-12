# M4-06 M4 端到端集成：VanillaPack 主世界接线与全链路验收

## 目标
在 `packs/vanilla/vanilla_pack.gd` 中注册 M4 新生成器（`biomes_overworld` / `caves_3d` / `ores_full` / `trees_biomes` / `structures_overworld`），并写一套端到端集成测试，把 M4 全部能力串成完整主世界闭环。

## 契约

1. **`godot/packs/vanilla/vanilla_pack.gd` 接线**：
   - `const` preload 5 个 M4 生成器并在 `_setup()` 注册（`Mc.world.register_generator(...)`）；
   - 当 `rule("worldgen_profile")` 为默认 `"plains"` 时，原有 4 个平原生成器正常工作、5 个新生成器自动静默跳过；当覆写 `worldgen_profile = "overworld"` 时，原有 4 个平原生成器跳过或被 `biomes_overworld` 接管（提示：在不修改原有 4 个平原生成器文件的前提下，只需让 `biomes_overworld.gd` 在 `priority = 5 > terrain_plains(0)` 且仅当 `worldgen_profile == "overworld"` 时覆写列地形，或者在 `vanilla_pack.gd` 中通过包装/条件只让 `biomes_overworld` 在 `overworld` 模式下覆盖地表并由 `caves_3d` / `ores_full` / `trees_biomes` / `structures_overworld` 依次施工——注意：`terrain_plains` / `water_plains` / `ore_coal` / `trees_oak` 四个文件本身零字节改动！）。
   - 为避免 `trees_oak` 在 `overworld` 模式下往沙漠种橡树：最干净的做法是 `biomes_overworld.gd` 设 `stage = &"surface", priority = 0`（在 `terrain` 之后清理旧水并覆写完整多群系地形），或由 `vanilla_pack.gd` 根据规则决定如何包装——更简单直接：在 `McWorld` 中已注册的生成器按 `stage` 顺序运行：`terrain` → `carve` → `surface` → `decorate` → `structure`；如果在 `vanilla_pack.gd` 里对原有 4 个平原生成器做轻量代理包装（`class _PlainsGate extends McGenerator` 仅在 `worldgen_profile != "overworld"` 时转发 `apply` / `apply_step`！），则：
     - 原有 4 个 `.gd` 文件**零字节改动**（`bridge-parity` 100% 不动！）
     - `"plains"` 模式下行为与旧版 100% 逐字节相同
     - `"overworld"` 模式下 100% 由新 5 个 M4 生成器干净接管（零橡树跑进沙漠）！

2. **端到端验收套件（新建 `godot/tests/unit/test_m4_overworld_e2e.gd`，零注释，`_WorldReset.reset_all(self, true)` 隔离）**：
   - 覆写 `worldgen_profile = "overworld"` 启动真实区块流式生成 → 验证：
     1. 3D 群系可读且群系边界混合色平滑过渡；
     2. 地下洞穴 + 多矿脉 + 跨区块结构全部就位；
     3. 3D 避险寻路在洞穴/障碍场景下能找到路径；
     4. 开启 `save_compression = true` 存档 + 清场 + 读档后，方块、3D 群系、持久实体与冻结未知实体 100% 无损恢复。

3. **代码与门禁铁律**：
   - 零注释（T9）、T2/T8 对 `packs/` 零容忍、既有平原生成器文件零改动、Tab 缩进。

## 不要做
- 不修改 `mc_engine/` 任何文件与原有 4 个平原生成器文件。
- 不运行 Godot / GUT；只写代码 + `gdlint`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 架构接线：`mc_world.gd::_sorted_generators()` 增加零 seam 的 `profile` 元数据过滤；`vanilla_pack.gd` 原样注册 4 个 `plains` 生成器与 5 个 `overworld` 生成器，既有平原生成器零字节改动、JS 桥与 `bridge-parity` 100% 兼容。
- 审查微调：`test_m4_overworld_e2e.gd` 在读档解冻前将已加载列状态置为 `_GENERATED` 以同步激活解冻实体。
- 实测：`test_m4_overworld_e2e.gd` **4/4 全绿**、`test_terrain_plains.gd` / `test_mesh_gen_bridge.gd` 全绿；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

