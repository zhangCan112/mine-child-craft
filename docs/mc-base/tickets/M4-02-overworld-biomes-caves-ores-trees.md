# M4-02 多群系地形、3D 洞穴、全矿脉与全树种生成器

## 目标
在不触碰既有 4 个平原生成器（保持 `bridge-parity` 零漂移）的前提下，为 VanillaPack 补齐宏观主世界生成管线：① 12 种主世界群系地形与 `set_biome` 写入；② 3D 噪声洞穴雕刻与深层岩浆湖；③ 8 种原版矿脉完整高度分布；④ 多树种（桦/云杉/丛林/金合欢/深色橡）与对应原木/树叶/深板岩/红沙方块数据与图集追加。

## 契约

1. **方块与图集追加（`bake-vanilla-blocks.mjs` / `bake-block-atlas.mjs`）**：
   - 在 `BLOCK_SUBSET` 末尾追加（严禁重排既有 56 块，保持既有图集格号零漂移！）：
     - `deepslate`、`red_sand`、`podzol`、`birch_log`、`birch_leaves`、`spruce_log`、`spruce_leaves`、`jungle_log`、`jungle_leaves`、`acacia_log`、`acacia_leaves`、`dark_oak_log`、`dark_oak_leaves`（共 13 块，叶子全部 `cull_self: false` + `tint: true`！）。
   - 对应 `bake-block-atlas.mjs` 追加贴图映射，执行 `--verify`、确保 `texture-prune.test.js` 删 0 张、`bridge-parity.test.js` 5/5 全绿。

2. **四套主世界生成器（新建于 `godot/packs/vanilla/gen/`，纯公开 API，T2/T8 零容忍）**：
   - 全部继承 `McGenerator`，通过 `Mc.hooks.get_hook(&"rule").call(&"worldgen_profile", "plains") == "overworld"` 门控（`plains` 模式立即返回零开销；`overworld` 模式激活！）：
   - `biomes_overworld.gd`（`stage = &"terrain"`, `priority = 5`）：
     - 基于确定性 `(seed, wx, wz)` 温度/湿度/大陆性 `FastNoiseLite` 划分 12 种群系（`plains`, `forest`, `birch_forest`, `desert`, `taiga`, `snowy_plains`, `savanna`, `jungle`, `swamp`, `ocean`, `river`, `beach`），按 4×4 网格调用 `world.set_biome(pos, biome)` 写入 3D 群系，并生成对应高度曲线、基岩、深板岩（`y < 0`）、石头、地表层（沙/红沙/灰化土/草/雪）与海平面水体。
   - `caves_3d.gd`（`stage = &"carve"`, `priority = 10`）：
     - 读 `rule("cave_config")`，对 `y ∈ [-54 .. surface - 4]` 用 3D 奶酪噪声 + 双 3D 意面隧道噪声雕刻洞穴空气，`y <= -54` 洞底填 `minecraft:lava`。
   - `ores_full.gd`（`stage = &"decorate"`, `priority = 10`）：
     - 读 `rule("ore_veins")`（coal / copper / iron / gold / lapis / redstone / diamond / emerald 的高度区间、每区块尝试次数与团簇尺寸），确定性仅替换 `stone` / `deepslate` 生成矿脉。
   - `trees_biomes.gd`（`stage = &"decorate"`, `priority = 25`）：
     - 按本区块地表 `world.get_biome` 确定性跨 ±1 区块邻域计算树位（遵守 R-09 只写本区块），按群系种植对应树种（橡/桦/云杉/丛林/金合欢/深色橡，沙漠种仙人掌）。

3. **代码与门禁铁律**：
   - 零注释（T9）、T2/T8 对 `packs/` 零容忍、既有 4 个平原生成器零改动、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_overworld_biomes_caves.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **多群系覆盖与确定性**：`worldgen_profile = "overworld"` 下采样足够广的区块范围 → 至少出现 ≥ 5 种不同群系（含沙漠/森林/海洋或雪原等），同 `seed` 两次生成逐格逐群系完全一致。
2. **3D 洞穴雕刻与深层岩浆**：地下区域（`y ∈ [-54 .. 40]`）存在连片洞穴空气腔体，且 `y = -55` 洞底有岩浆、地表以上不受破坏。
3. **全矿脉高度分布**：多个区块生成后检测到深层（`y < 0`）存在 `diamond_ore` / `deepslate`、中层存在 `iron_ore` / `copper_ore` / `coal_ore`。
4. **多树种按群系生成**：对应群系生成 `birch_log` / `spruce_log` 等不同原木与树叶，跨区块边界树冠无切断。
5. **默认 `plains` 零回归**：默认 `worldgen_profile == "plains"` 时 `bridge-parity` 与 `test_terrain_plains` 零漂移。

## 不要做
- 不修改 `terrain_plains.gd`、`water_plains.gd`、`ore_coal.gd`、`trees_oak.gd`、`mc_engine/` 任何文件。
- 不运行 Godot / GUT；只写代码 + `bake` + `gdlint`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查修正：`test_overworld_biomes_caves.gd:357` 补齐 `var leaf_id: StringName = StringName(String(spec["leaf"]))`。
- 实测：`test_overworld_biomes_caves.gd` **7/7 全绿**；`bake-vanilla-blocks --verify` / `bake-block-atlas --verify`（69 方块、grid 16、188/256 槽）/ `texture-prune`（删 0 张）/ `bridge-parity`（5/5）/ `npm run test:fast`（78/78）/ `npm run lint:gd` 全绿。

