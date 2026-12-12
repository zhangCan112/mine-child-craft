# M6-04 VanillaPack 红石方块/物品数据、交互接线与 M6 端到端闭环

## 目标
为 VanillaPack 补齐红石核心方块数据（图集追加零重排既有 69 块）、纯公开 API 交互接线 `m6_redstone.gd`，并用端到端集成测试串通 M6 全部机械自动化能力（红石电路 + 活塞粘连 + 漏斗/发射器 + 矿车铁轨）。

## 契约

1. **方块与图集追加（`bake-vanilla-blocks.mjs` / `bake-block-atlas.mjs`）**：
   - 在 `BLOCK_SUBSET` 末尾追加红石核心块（检查 `raw/textures/block/` 实际贴图存在，复用既有图集策略保证既有 69 块零重排、总槽数 ≤ 256）：
     - `redstone_block`（tag `minecraft:redstone_block`）
     - `redstone_lamp`（props `lit: [false, true]`, `light_emission_lit: 15`, tag `minecraft:redstone_lamp`）
     - `lever`（`render_kind: "cross"`, `hitbox: "none"`, `support: "floor"`, props `powered: [false, true]`, tag `minecraft:redstone_lever`）
     - `piston`（props `facing`, `extended: [false, true]`, tag `minecraft:piston`）
     - `sticky_piston`（props `facing`, `extended: [false, true]`, tag `minecraft:sticky_piston`）
     - `slime_block`、`honey_block`（tag `minecraft:slime_blocks`）
     - `hopper`（`inventory_size: 5`, props `facing`, tag `minecraft:hopper`）
     - `dispenser`（`inventory_size: 9`, props `facing`, tag `minecraft:dispenser`）
     - `dropper`（`inventory_size: 9`, props `facing`, tag `minecraft:dropper`）
     - `rail`、`powered_rail`、`detector_rail`（`render_kind: "cross"`, `hitbox: "none"`, `support: "floor"`, tag `minecraft:rails`）
   - 跑 `--verify`、确认 `texture-prune.test.js` 删 0 张、`bridge-parity.test.js` 5/5 全绿。

2. **VanillaPack 交互接线（新建 `godot/packs/vanilla/m6_redstone.gd`，接入 `vanilla_pack.gd`，T2/T8 零容忍）**：
   - 链式扩展 `use_block`：右键 `minecraft:lever` 翻转 `powered` 属性与 `block_data["powered"]`（消耗本次使用）；`_teardown()` 成对 `reset`。

3. **端到端验收（新建 `godot/tests/unit/test_vanilla_m6_e2e.gd`，零注释，`_WorldReset.reset_all` 隔离）**：
   - 加载 `vanilla` 包：
     1. 全部 M6 方块注册齐全；右键 `minecraft:lever` 翻转 `powered`；
     2. `RedstoneEngine` 驱动拉杆 → 强充能 → 点亮 `minecraft:redstone_lamp`；
     3. `PistonEngine` 用 `minecraft:sticky_piston` + `minecraft:slime_block` 推动并拉回石块（且不粘 `minecraft:honey_block`）；
     4. `AutomationRails` 驱动 `minecraft:hopper` 将箱中物品转运进 `minecraft:dispenser`，再由发射器倒水/射箭；矿车沿 `powered_rail` 加速制动。

## 不要做
- 不修改 `mc_engine/` 任何文件；不运行 Godot / GUT。

## 实测记录（2026-12-13，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 实测：`test_vanilla_m6_e2e.gd` **6/6 一次全绿**、`test_villager_raid_m5_e2e.gd` / `test_t4_trial_pack.gd` 全绿；`bake-vanilla-blocks --verify` / `bake-block-atlas --verify`（82 方块、207/256 槽、既有 69 块图集格位漂移 0）/ `texture-prune`（删 0 张）/ `bridge-parity`（5/5）/ `npm run test:fast`（78/78）/ `npm run lint:gd` 全绿。

