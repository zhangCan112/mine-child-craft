# M3-02 VanillaPack M3 原版方块、物品与沙盒交互闭环

## 目标
以纯公开 API（T2 / T8 零容忍）在 VanillaPack 中接入 M3 全套引擎能力，形成端到端可玩的原版沙盒验证闭环：新增非满块与功能方块/物品数据、图集烘焙同步、随机刻（草蔓延/退化 + 树苗生长）、邻居更新（沙/砾石重力下落）、方块与物品交互（门/活板门开关、打火石点燃 TNT 与生火、空桶/水桶/岩浆桶舀取与倾倒）。

## 契约

1. **方块与物品数据扩充（`godot/tools/bake-vanilla-blocks.mjs` → `packs/vanilla/blocks/vanilla_blocks.json`、`packs/vanilla/items/vanilla_items.json`、`packs/vanilla/bake-manifest.json`、图集同步）**：
   - 在 `BLOCK_SUBSET` 末尾**追加**（严禁重排既有方块顺序，避免图集既有格号漂移）：
     - `oak_slab`（`render_kind: "custom"`, `hitbox: "slab"`, `properties: {"type": ["bottom", "top", "double"]}`, `light_opacity: 0`）
     - `oak_stairs`（`render_kind: "custom"`, `hitbox: "stairs"`, `properties: {"facing": ["north", "south", "west", "east"], "half": ["bottom", "top"]}`, `light_opacity: 0`）
     - `oak_fence`（`render_kind: "custom"`, `hitbox: "fence"`, `light_opacity: 0`）
     - `oak_door`（`render_kind: "custom"`, `hitbox: "door"`, `properties: {"facing": ["north", "south", "west", "east"], "open": [false, true]}`, `support: "floor"`, `light_opacity: 0`）
     - `oak_trapdoor`（`render_kind: "custom"`, `hitbox: "trapdoor"`, `properties: {"facing": ["north", "south", "west", "east"], "half": ["bottom", "top"], "open": [false, true]}`, `light_opacity: 0`）
     - `ladder`（`render_kind: "custom"`, `hitbox: "ladder"`, `properties: {"facing": ["north", "south", "west", "east"]}`, `support: "side_facing"`, `tags` 含 `minecraft:climbable`, `light_opacity: 0`）
     - `fire`（`render_kind: "cross"`, `hitbox: "none"`, `is_replaceable: true`, `support: "floor"`, `light_emission: 15`, `light_opacity: 0`, `tags` 含 `minecraft:fire`）
     - `cactus`（`render_kind: "box"`, `hitbox: "cactus"`, `support: "floor"`, `light_opacity: 0`, `tags` 含 `minecraft:cactus`）
     - `powder_snow`（`render_kind: "cube"`, `hitbox: "none"`, `light_opacity: 0`, `tags` 含 `minecraft:powder_snow`）
   - 在 `ITEM_EXTRA` 末尾追加对应可放方块物品与功能工具：`oak_slab`、`oak_stairs`、`oak_fence`、`oak_door`、`oak_trapdoor`、`ladder`、`sand`、`tnt`、`glass`、`ice`、`cactus`、`powder_snow`、`flint_and_steel`（耐久 64）、`bucket`（max_stack 16）、`water_bucket`（max_stack 1）、`lava_bucket`（max_stack 1）。
   - 同时补注册 `falling_block`（`mc:falling_block` 或 `minecraft:falling_block`）与 `tnt`（`minecraft:tnt`）两个 `McEntityDef`（或走 `packs/vanilla/entities/` 登记）。
   - 跑 `node godot/tools/bake-vanilla-blocks.mjs` 与 `node godot/tools/bake-block-atlas.mjs`（若贴图清单变更）及 `--verify`，确保 `bridge-parity` 与 `texture-prune` 全绿！

2. **原版 M3 行为模块（新建 `godot/packs/vanilla/m3_behaviors.gd`，挂接于 `packs/vanilla/vanilla_pack.gd`）**：
   - 全部通过公开 API（`Mc.world` / `Mc.blocks` / `Mc.items` / `Mc.entities` / `Mc.hooks`），T2 / T8 零容忍！
   - **`random_tick(pos, state)`**：
     - `minecraft:grass_block`：若上方满块阻光（有效天光 + 方块光 ≤ `rule("grass_decay_max_light")` 且上方不透明）→ 退化为 `minecraft:dirt`；否则若亮度 ≥ `rule("grass_spread_min_light")` → 在周围 `[-1..1, -1..3, -1..1]` 随机挑 1 个 `minecraft:dirt`（且其上方通光）蔓延为 `minecraft:grass_block`。
     - `minecraft:oak_sapling`：若亮度 ≥ `rule("grass_spread_min_light")` 且按 `rule("sapling_grow_chance")` 命中 → 在原地生成一棵 4–6 格高的小橡树（原木 + 树叶，不覆盖非空气实心格）。
   - **`neighbor_update(pos, state, _from_pos, _from_state)`**：
     - 若 `state.def()` 的 tag 命中 `rule("gravity_block_tags")`（如 `sand` / `gravel`）且下方格为空气或可替换（含流体）→ `Mc.world.edit(pos, McBlockState.new(), &"entity")` 并在 `Vector3(pos) + Vector3(0.5, 0.05, 0.5)` 生成 `minecraft:falling_block` 实体（携带 `block_id` / `props`）。
   - **`use_block(pos, state, player, tool)`**：
     - 若 `state.def_id == &"minecraft:oak_door"` 或 `&"minecraft:oak_trapdoor"`：翻转 `open` 属性并写回 `Mc.world.edit(pos, state.with({"open": not open}), &"pack")`，返回 `true`。
     - 若 `state.def_id == &"minecraft:tnt"` 且手持 `minecraft:flint_and_steel`：将 TNT 方块变为空气并在原地生成 `minecraft:tnt` 点燃实体（引信 `rule("tnt_fuse_ticks")`），返回 `true`。
   - **`use_item(player, stack, hit)`**：
     - `minecraft:flint_and_steel` 命中方块面且相邻格为空气、其下有实心支撑 → 放置 `minecraft:fire`，返回 `true`。
     - `minecraft:bucket` 命中流体源头（`Mc.world.raycast(..., true)` `fluid_level == 8`）→ 将该格置空气并将空桶换为 `water_bucket` / `lava_bucket`，返回 `true`。
     - `minecraft:water_bucket` / `minecraft:lava_bucket` 命中方块相邻格空气/可替换 → 放置 `minecraft:water` / `minecraft:lava` 源头并将桶换回 `minecraft:bucket`（creative 不消耗），返回 `true`。
   - `vanilla_pack.gd::_teardown()` 务必成对 `Mc.hooks.reset(...)` 释放本票新增的全部钩子句柄！

3. **代码与门禁铁律**：
   - 零注释（T9）、T2 / T8 对 `packs/` 零容忍（严禁引用 `res://mc_engine/internal/` 或任何 `._xxx`）、Tab 缩进、`bake-manifest.json` sha1 同步。

## 验收

新建 `godot/tests/unit/test_vanilla_m3_sandbox.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **数据完整性**：加载 `vanilla` 包后 `oak_slab` / `oak_stairs` / `oak_fence` / `oak_door` / `oak_trapdoor` / `ladder` / `fire` / `cactus` / `powder_snow` 与 `flint_and_steel` / `bucket` / `water_bucket` / `lava_bucket` 全部注册；`test_t4_trial_pack` 与 `bridge-parity` 全绿。
2. **门开关交互**：右键 `oak_door` 与 `oak_trapdoor` 翻转 `open` 属性，关闭阻挡射线、打开穿透射线。
3. **沙子重力下落**：挖掉 `minecraft:sand` 下方支撑块 → `neighbor_update` 触发生成 `falling_block` 实体并落至新地面还原为 `minecraft:sand`。
4. **打火石点 TNT 与生火**：手持 `flint_and_steel` 右键 `tnt` → 方块消失并生成点燃 TNT 实体最终引爆；右键石头顶面 → 放上 `minecraft:fire`。
5. **桶舀水与倒水**：手持 `water_bucket` 右键地面 → 放水源并变 `bucket`；手持 `bucket` 右键水源 → 舀回 `water_bucket` 且水源变空气。
6. **随机刻草蔓延与退化**：被石块盖住的 `grass_block` 收到 `random_tick` 退化为 `dirt`；露天高光 `grass_block` 旁 `dirt` 收到多次 `random_tick` 蔓延成 `grass_block`。

## 不要做
- 不修改 `mc_engine/` 任何文件（全部引擎能力由 Wave 1 与 M3-04/05 提供）。
- 不运行 Godot / GUT；只写代码 + `bake` + `npm run test:fast` + `npm run lint:gd`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查修复：`m3_behaviors.gd` 中落沙失支与点燃 TNT 擦除原方块改用 `cause = &"pack"`（避免 `cause = &"entity"` 触发多余掉落物复制）；`test_vanilla_m3_sandbox.gd` 为落沙用例补碰撞地板、修正岩浆倾倒目标格坐标 `(8, 1, 4)`、修正草蔓延用例保留源草顶格空气并推进多刻采样；运行 `godot --import` 为新增 14 张图标生成 `.import`。
- 实测：`test_vanilla_m3_sandbox.gd` **8/8 全绿**；`bake-vanilla-blocks --verify` / `bake-block-atlas --verify`（既有 47 块格号零漂移）/ `texture-prune`（删 0 张）/ `bridge-parity`（5/5）/ `npm run test:fast`（78/78）/ `npm run lint:gd` 全绿。

