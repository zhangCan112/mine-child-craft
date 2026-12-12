# M2-01 动态流体核心引擎与岩浆交互

## 目标
补齐第二层动态流体机制（水 + 岩浆）：让流体能够按原版节奏向下流动、向最短落差方向水平扩散、满足条件生成无限水源、断源逐级消退、冲毁非实心可替换/附着方块、水与岩浆相遇生成圆石/石头/黑曜石；零包下静默不运行（T3）；保持现有静态水生成、`bridge-parity` 与 T1/T2/T8/T9 全部门禁全绿。

## 契约

1. **方块状态与 `McWorld.fluid_level(pos)`**：
   - 在 `godot/tools/bake-vanilla-blocks.mjs` 中：
     - `BLOCK_SUBSET` 新增 `'lava'`；
     - `PROPERTIES` 给 `water` 与 `lava` 增加 `{level: [8, 7, 6, 5, 4, 3, 2, 1, 0]}`（首值 `8` = 源头，因此缺省 `Mc.blocks.state(&"minecraft:water")` 依然是源且 `props` 为空字典，不破坏已有测试和区块哈希）；
     - `is_fluid: name === 'water' || name === 'lava'`；
     - `light_opacity`: `lava` 返回 `0`（原版透明不挡光且 `emitLight = 15`）；`SOUND_OVERRIDE` 加 `lava: 'stone'`；
   - 在 `godot/tools/bake-block-atlas.mjs` 的 `FACES` 中新增 `lava: {top: 'lava_still', side: 'lava_still', bottom: 'lava_still'}`；
   - 运行 `node godot/tools/bake-vanilla-blocks.mjs` 与 `node godot/tools/bake-block-atlas.mjs`（更新 `vanilla_blocks.json`、`vanilla_items.json`、`bake-manifest.json`、`block_atlas.png`、`block_atlas.json`、`block_tints.json`）。
   - `godot/mc_engine/public/mc_world.gd`：`fluid_level(pos: Vector3i) -> int` 改为：若非流体返回 `-1`；若 `st.get_prop(&"level")` 为 `int` 返回该值，否则回 `8`（兼容未声明 `level` 属性的自定义流体块）。

2. **规则数据通道（T3 零包无数值）**：
   - `godot/mc_engine/internal/rule_defaults.gd` 的 `_DEFAULTS` 新增：
     - `&"fluid_rules": {}`
     - `&"fluid_interactions": []`
     - `&"fluid_push_scale": 0`（使用 `0` 属 `global_allow`，零包零推力）
   - `godot/packs/vanilla/rules/rules.json` 新增对应键（加 `_source_m2_01` 说明）：
     - `"fluid_rules"`:
       ```json
       {
         "minecraft:water": {"tick_rate": 5, "drop": 1, "infinite_source": true, "min_sources": 2, "flow_search": 4},
         "minecraft:lava": {"tick_rate": 30, "drop": 2, "infinite_source": false, "min_sources": 0, "flow_search": 4}
       }
       ```
       （水每格 `drop=1`：`8 → 7,6,5,4,3,2,1` 恰扩散 7 格；岩浆每格 `drop=2`：`8 → 6,4,2` 恰扩散 3 格；`level` 范围恒在 `1..8`，`0` 视为消退变空气）
     - `"fluid_interactions"`:
       ```json
       [
         {"fluid": "minecraft:lava", "touch": "minecraft:water", "when": "source", "result": "minecraft:obsidian"},
         {"fluid": "minecraft:lava", "touch": "minecraft:water", "when": "flowing", "result": "minecraft:cobblestone"},
         {"fluid": "minecraft:water", "touch": "minecraft:lava", "when": "above_is_touch", "result": "minecraft:stone"}
       ]
       ```
     - `"fluid_push_scale": 0.014`

3. **流体模拟引擎 `godot/mc_engine/internal/fluid_engine.gd`（新建，无 `class_name`）**：
   - 由 `McWorld` 持有实例 `_fluid_engine`（在 `_ready()` 实例化，`_begin()` / `_end()` 调用 `_fluid_engine.clear()`）。
   - **严禁新增 T8 seam**：`fluid_engine.gd` 的字段/参数**不得**命名为 `world` 并访问 `._xxx`；只调用公开 API：`Mc.world.get_block`、`Mc.world.edit(..., &"fluid")`、`Mc.world.is_loaded`、`Mc.world.chunk_of`、`Mc.world.fluid_level`、`Mc.blocks.state`、`Mc.blocks.has`、`Mc.clock.tick_count` 及 `Rule.value`。
   - **入队时机**：`McWorld._flush_edits()` 每次结算完非 `generation` 编辑后调用 `_fluid_engine.on_edit(e.pos, e.old, e.new)`——将 `e.pos` 及 6 邻居中满足“本身是已配置流体或与已配置流体相邻”的格按对应流体的 `tick_rate` 排入到期队列（以 `due_tick = Mc.clock.tick_count + tick_rate` 去重调度，避免重复入队和死循环）。
   - **每刻执行**：`McWorld._on_tick(_n)` 在 `_block_updates.process_tick()` 之后、`_flush_edits()` 之前调用 `_fluid_engine.process_tick(Mc.clock.tick_count)`；每次最多结算上限（如每刻限流 64 格防卡顿，注意用 `global_allow` 组合表达如 `16 * 4`，避免新增 `t3_numbers.json` 项！）。
   - **单格更新算法**：
     1. 读 `fluid_rules`；为空则返回（零包静默）。
     2. **交互优先**：检查 `fluid_interactions`——若本格为流体且上方为 `touch` 且命中 `above_is_touch`（如岩浆落水）则置 `result`；若本格为流体且 4 水平邻或上方含 `touch` 且满足 `source`/`flowing`（如水遇岩浆源变黑曜石、水遇流动岩浆变圆石）则置 `result`，结束本格处理。
     3. **计算目标等级**（仅针对非源格 `level < 8`）：
        - 检查水平 4 邻同种源头数 `src_cnt`：若 `infinite_source` 且 `src_cnt >= min_sources` 且下方为实心（`hitbox == "full"` 且非流体）或同种源头（`level == 8`）→ 升级为 `level = 8` 源头；
        - 否则：若上方为同种流体 → 承接下落流 `target = 8 - drop`（或 `7`，取 `maxi(1, 8 - drop)`）；否则取水平 4 邻同种流体最大等级 `max_nb`，`target = max_nb - drop`；
        - 若 `target <= 0` → `Mc.world.edit(pos, McBlockState.new(), &"fluid")`（消退回空气）并返回；
        - 若 `target != cur_level` → 更新为新 `level` 并返回（同时唤醒邻格，待下一周期扩散）。
     4. **对外扩散**（针对存活的流体格，含源 `8` 与流动 `1..7`）：
        - **优先下流**：检查下方 `pos + (0,-1,0)`：若为另一流体的交互对象则按交互转化；若可被流体流入（空气、或 `is_replaceable` 非流体、或 `support != &"none"` 的附着方块）→ 若下方当前非空气则先经 `edit(..., &"entity")` 或直接替换为流体（附着块掉落物由 `edit(below, air, &"entity")` 触发后再置流体，确保火把/花被水冲掉会出掉落物！），然后写入同种流体 `level = maxi(1, 8 - drop)`（保证落地后按原版可再水平铺开）；
        - **何时水平扩散**：仅当本格是源头（`level == 8`）或下方不可流入（支撑面，且非同种流体）且 `cur_level > drop` 时，向水平 4 方向扩散；
        - **最短落差寻向**：在水平 4 方向上用 `flow_search` 步内 BFS 搜索最短到达“下方可下流”格的距离，只向取得最小距离的方向（若全部无落差则 4 方向全扩）写入 `next_level = cur_level - drop`；遇到目标为另一流体触发交互；遇到可冲毁的非满块/可替换块先掉落再覆盖。
   - **水流推力纯函数**（供 M2-06b 接入玩家/实体，本票单测直测）：`static flow_vector(pos: Vector3i) -> Vector3`——根据本格与水平 4 邻同种流体的 `level` 差计算归一化流动方向向量（高 `level` 指向低 `level`；若周围全是源头或非流体返回 `Vector3.ZERO`），乘 `Rule.value(&"fluid_push_scale")` 作为每刻推力。

4. **代码与门禁铁律**：
   - **零注释**（T9）：新建和修改的 `.gd` / `.mjs` 文件内严禁出现任何 `#`（除 `# gdlint…`）或 `//` / `/*`。
   - **T3**：`mc_engine/` 内只使用 `global_allow` 字面量（`0, 1, -1, 2, 3, 4, 6, 8, 15, 16, 20, 60, 255, 1000, 0.5, 1.0`），严禁修改 `t3_numbers.json`，严禁出现 `0.0` / `5` / `7` / `30` / `64` 等未白名单数字（用 `0`、`16 * 4` 或 `Rule.value` 代替）。
   - **T1 / T8**：不增加 `McWorld` 公开成员；不增加任何 T8 seam；`internal/fluid_engine.gd` 严禁 `class_name`。
   - **GDScript Tab 缩进**，通过 `gdlint`。

## 验收

新建 `godot/tests/unit/test_fluid_engine.gd`（零注释，用 `_WorldReset.reset_all(self)` 隔离），覆盖以下场景：
1. **平地水扩散 7 格**：放一格水源在平地石板上，推进 tick（每次 5t × 8 轮），断言距源 1..7 格的 `fluid_level` 依次为 `7, 6, 5, 4, 3, 2, 1`，第 8 格为 `-1`（空气）；且第 4 tick 时尚未扩散（验证 5 tick 节奏）。
2. **平地岩浆扩散 3 格**：放一格岩浆源，推进 tick（每次 30t × 4 轮），断言距源 1..3 格 `fluid_level` 为 `6, 4, 2`，第 4 格为 `-1`；且第 29 tick 时尚未扩散（验证 30 tick 节奏）。
3. **优先向下与最短落差寻向**：在距水源 2 格东侧挖 1 格深坑，放水源后水优先只流向东侧坑口而不向其他三个平坦方向蔓延，并垂直下落入坑。
4. **无限水源**：在 2×2 石槽对角放 2 格水源（下方为实心石），推进 10 tick，断言另外 2 格均升级为 `fluid_level == 8` 源头；挖掉其中 1 源仍保持水池满源。
5. **断源消退**：平地水流铺开后，用石头覆盖水源，推进足够 tick（约 50 tick），断言全部流动水归零消退为空气。
6. **冲毁附着方块**：水源旁放置 `minecraft:torch`，水流扩散后火把被替换为水且世界中生成 `mc:item`（`minecraft:torch`）掉落物。
7. **水与岩浆三态交互**：
   - 水流接触岩浆源 → 生成 `minecraft:obsidian`；
   - 水流接触流动岩浆（`level < 8`）→ 生成 `minecraft:cobblestone`；
   - 岩浆从上方落入水中 → 生成 `minecraft:stone`。
8. **`flow_vector` 流动推力**：源旁流动水格 `flow_vector` 指向远离源的方向，全源水池返回 `Vector3.ZERO`。
9. **零包静默（T3）**：不加载 VanillaPack 时放置流体方块推进 20 tick，不扩散、无报错。

## 不要做
- 不修改 `chunk_mesher.gd`、`mesh_gen_bridge.gd` 或 `packs/vanilla/gen/*.gd`（保持 `bridge-parity` 与静态地形零变化；流体斜面网格归后续渲染票）。
- 不修改 `mc_player.gd`、`mc_entity.gd`、`mc_audio.gd`、`mc_save.gd`、`mc_packs.gd`（Wave 1 写域互斥）。
- 不运行 Godot / GUT（由 lead 统一分配 Godot 窗口）；只做写代码 + Node 烘焙 + `gdlint` 格式自查。

## 提示
- `vanilla_blocks.json` 由 `node godot/tools/bake-vanilla-blocks.mjs` 生成，先改 `bake-vanilla-blocks.mjs` 与 `bake-block-atlas.mjs` 再执行两个烘焙脚本，确保 `bake-manifest.json` 的 sha1 同步更新。
- 修改 `rules.json` 后须再次运行 `node godot/tools/bake-vanilla-blocks.mjs`，否则 `bake-manifest.json` 中 `rules/rules.json` 的 sha1 会漂移。
- 记得确认 `godot/tests/unit/test_fluid_engine.gd` 里每个断言使用 `Mc.packs.load("res://packs/vanilla")` 并在 `after_each()` 中调 `_WorldReset.reset_all(self)`，确保不污染其他测试套件。
- 仅写代码与运行 Node 烘焙脚本及 `gdlint`，不要运行 Godot。

## 实测记录（2026-12-12，施工 glm-5.3-flash / 审查与验收 glm-5.4）

- 审查与首轮实测修正 3 处：`mc_blocks.gd::_from_dict` 增 `"properties"` 分支将 JSON 整值 `float` 归一化为 `int`；`fluid_engine.gd::_down_ok` 补 `(0, -1, 0)` 下方格偏移并补下落水柱防半空横铺；`test_fluid_engine.gd` 改先载包后 put 列。
- 实测：`test_fluid_engine.gd` **11/11 全绿**（覆盖水 7 格/5t、岩浆 3 格/30t、坑口优先寻向、2×2 无限源与回灌、断源消退、冲毁火把掉落、水岩浆黑曜石/圆石/石头三态交互、`flow_vector`、零包静默）；`bake-vanilla-blocks --verify` / `bake-block-atlas --verify` 通过；`npm run test:fast` 78/78、`npm run lint:gd` 零错误；T1 M 180 / D 56 / T8 48 不动。

