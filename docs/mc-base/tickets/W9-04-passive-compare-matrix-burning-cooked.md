# W9-04 被动逐种比对矩阵 + 着火熟肉 + 被动刷怪节拍
> 依赖：W9-01 / W9-02 / W9-03 全合入 · 预估 1.5 d · 上游：m1-w9-plan §1.3 着火熟肉 / §1.8（`mob_cap` 扩 / `spawn_*` / `passive_xp`）/ §2 W9-04 行 / §3 R4 · spec §7.3 刷怪表（被动 10 / 环境 15 / 水生 5 · 400 tick 节拍）/ §9.1 实体行 / §10.1 W9–10 验收列 · API §3.4 刷怪循环 / §3.11 `entity_drops.ctx` · 对应验收 E1 / E2 · 写域 = A 线收口（`mc_entity.gd` 只许 `burning` ctx 2 行；`spawn_engine.gd` 节拍改造）

## 目标
28 种被动一条可重跑的机械比对（`passive_compare.md` 28 行无 ❌）+ e2e 28 参数化；着火死亡掉熟肉（牛 / 猪 / 鸡 / 羊 / 兔 / 海豚 / 鳕鱼 / 鲑鱼）；被动 / 环境刷怪节拍（400 tick、cap 10 / 15、草方块、不需黑暗）让平原白天"有动物"。

## 契约
1. **比对脚本** `godot/tools/passive_compare.gd`（照 W8-04 `hostile_compare.gd` 形态：DESK / headless 皆可，`--out test-results/passive_compare.md`）：vanilla 包、白天、平地夹具 + 水池（水生 9 种 spawn 在池内）；对 28 种：① `spawn(id, 玩家 + 8 格)`；② 等 ≤ 10 tick 断言有运行中 goal；③ 跑 200 tick，按种类施加一种刺激（农场族 / 马 / 熊猫 / 青蛙：手持诱饵 → 记 `nav_to` 距离变化；兔 / 豹猫 / 鹦鹉 / 鱼族：玩家靠近 → 记远离；狼 / 狐狸 / 羊驼 / 北极熊 / 蜜蜂 / 美西螈：`damage(1, 玩家)` → 记反击 / 唾沫 / 蛰 / 猎食；山羊：靠近 → 记 `cd_ram`；犰狳：靠近 → 记 `shell`；河豚：靠近 → 记 `puff`；海豚：记 `velocity.y` 峰；鱿鱼：记 `ink`；蝙蝠：记 `wish3d` 变化）→ "有反应"列 ✓/✗；④ 击杀 → 掉落实体种类 / 区间 + XP orb；⑤ 输出表 28 行 `| def | HP | 移速 | hitbox | category | 刺激 | 反应 | 掉落 | XP | 期望源 |`，HP / 移速 / hitbox 与 §1.1 表不等 → ❌、退出码 1；"反应"列 ✗ 不退出码 1 但在表尾汇总（M1 验收只看"goal 运行 + 对刺激有反应"——spec §9.1 实体行"goal 运行与掉落"）。
2. **e2e** `tests/unit/test_passive_e2e.gd`：28 个 `test_e2e_<id>` 共用 `_e2e(id)`：`spawn` 非空、≤ 10 tick 有运行 goal（白盒 `_selector._slots`）、三刺激（诱饵 / 受击 / 靠近）至少一种在 ≤ 60 tick 内产生可观测变化（`data.speed_mult` / `target()` / `_wish` / `health` / `data.*` 标记）、击杀后 ≤ 2 tick 掉落实体 ≥ 0 + XP orb ≥ 1、`entity_died` 1 次；每种 ≤ 400 tick。
3. **着火熟肉**：① `tools/bake-entity-loot.mjs`：解 pool `conditions[].condition == "minecraft:entity_properties"` 且 `predicate.entity.type_specific.on_fire == true`（jar 1.21 形态，先 `grep` 一份 `cow.json` 核实键路径）→ 条目加 `"cooked_when_burning": true`（该 pool 的生肉条目改写为熟肉 id + 标志；原 jar 写法是"着火 → 熟肉"独立 pool ⇒ 烘焙输出 = 生肉条目 + 同 item 熟肉条目两行，熟肉行 `cooked_when_burning` 真、生肉行 `raw_unless_burning` 真？**简化**：每条 `{item, cooked_item?, min, max, chance…}`——`item` 生、`cooked_item` 熟（无则空）；② 引擎 `mc_entity.gd` `despawn(true)` 掉落链：`ctx` 加 `"burning": bool(data.get("burning", false)) or _last_hurt_kind == &"on_fire"`（≤ 2 行；`_last_hurt_kind` 已是 cause 来源）；③ `vanilla_pack.gd` `_on_entity_drops`：`if bool(ctx.get("burning", false)) and entry.has("cooked_item"): id = cooked_item`；④ API 文档 `entity_drops.ctx` +`burning`（W11-01 同步）。
4. **被动刷怪节拍**（`internal/spawn_engine.gd`，W7-05 预留位）：`_CATEGORY` 常量 → 类别表 `_CATEGORIES = {hostile: 1, passive: rule("spawn_passive_interval"), ambient: rule("spawn_passive_interval")}`（`aquatic` M1 不刷——无水体生成；`spawn_table` 不放 aquatic）；每刻对每类别按其节拍 `tick_count % interval == 0` 取 1 点（hostile 仍每刻）；`mob_cap` 读 `rule("mob_cap")[category]`；`spawn_table[biome]` 按类别分段——**结构变化**：`spawn_table` 现为扁平 `{def: weight}`（hostile），改为 `{category: {def: weight}}`？会破坏 W7-05 用例 ⇒ **保留扁平表 + 新键 `spawn_table_passive`**（`{minecraft:sheep: 12, pig: 10, chicken: 10, cow: 8, horse: 5}`）与 `spawn_table_ambient`（`{minecraft:bat: 10}`）；引擎按类别读对应键（`_table_key(category)`）；节拍 0 = 该类不刷（零包）。
5. **VanillaPack `can_spawn` 被动分支**（`vanilla_pack.gd`）：`def.category ∈ {passive, ambient}` → `ctx.category_count >= rule("mob_cap")[category]` 假；`rule("spawn_passive_grass_only")` 真 → 脚下方块 `== &"minecraft:grass_block"`（ctx 加 `ground_block: McBlockState`？——**ctx 键表扩 1 键** `ground: StringName`（脚下方块 id，引擎塞，W11-01 文档））；被动不需黑暗 / 不抽签；ambient（蝙蝠）M1 平原无洞穴 ⇒ 不刷（`spawn_table_ambient` 留空或权重 0；平原原版蝙蝠在洞穴生成）；返回真。
6. **rule / 文档**：`rules.json` 收口段：`mob_cap` 扩 `{hostile: 70, passive: 10, ambient: 15, aquatic: 5}`、`spawn_passive_interval 400`、`spawn_passive_grass_only true`、`spawn_table_passive / spawn_table_ambient`（jar `worldgen/biome/plains.json` 实测权重——W7-05 已解出该文件，读 `spawners.creature / ambient`）、`passive_xp` 28 条；`_DEFAULTS` 同步（零包 `mob_cap` 仍 `{hostile: 0}`）；`facts/goal-priorities.md` 补 28 行（bedrock 优先级 / 表3 §2 对照 / unmapped / `handwritten` 标记）。
7. **`DESK(model_shot.gd -- --all)`** 28 图 + 一张"白天平原动物群"截图 `test-results/models/day_passive.png`（牛 / 猪 / 羊 / 鸡 / 马 / 兔各 2 只同屏目视）。

## 验收
1. `GUT(unit/test_passive_e2e.gd)` 28 全绿（每条 ≤ 400 tick）。
2. `DESK(passive_compare.gd -- --out test-results/passive_compare.md)` → 退出码 0、28 行无 ❌、"反应"✗ ≤ 0（全有反应；若某种 ✗ 记偏差不阻塞退出码，但票尾列出）。
3. 着火：`e.data.burning = true; e.damage(999, {kind: on_fire})` → 牛掉 `cooked_beef`（非 `beef`）；猪 / 鸡 / 羊 / 兔 / 海豚 / 鳕鱼 / 鲑鱼同；`burning` 假 → 生肉；`NODE(bake-entity-loot.mjs --verify)` → 7 表含 `cooked_item`。
4. 刷怪：`GUT(unit/test_spawning.gd)` +3 用例：① 白天平原 2000 tick 内 `count_in(&"passive") ∈ (0, 10]`、群 2–3（羊 def）；② 地面全放石头（`edit` 20×20 grass→stone）→ 2000 tick 被动 0；③ `spawn_passive_interval 0`（零包）→ 0；上限：预放 10 被动 → 不再增；hostile 既有 10 用例零回归。
5. `npm test` 全绿：T1 M 179（`spawn_engine` 内部）；T3 零包（`mob_cap {hostile:0}`、`spawn_passive_interval 0`、`passive_xp {}`、`can_spawn` 零包 false）；T4 既有用例绿（`can_spawn.ctx` 加 `ground` 键 → T4 ctx 键表断言同步 +1）；T7 `unload("vanilla")` 28 def 冻结；T8 不升。
6. 票尾 `## 实测记录`：比对表、着火 7 种实测、刷怪 cap / 节拍实测、`_spawn_tick` 耗时（被动节拍后）、`day_passive.png` 路径、偏差（海龟不主动游 / 河豚 / 蜜蜂自伤等）。

## 不要做
- 不改引擎行为（除契约 3 ② 的 ctx 2 行与契约 4 / 5 的节拍改造——均为 W7-05 预留位）；不加公开成员；不做被动"消失"规则差异（原版被动不消失——现 `_tick_mob` 消失对所有 `despawns` 真 ⇒ **被动 def `despawns = false`**，W9-01/02/03 已落则核；原版被动确不因距离消失）。
- 不做动物繁殖生成（原版被动"在已有动物附近生成新生代"）、不做 `/summon` 外的剧本；不做 A4 手玩（PO）。
- 不改数据凑绿；不跑两个 Godot 实例。

## 提示
- `hostile_compare.gd` 若 W8-04 未落地（实测记录空）⇒ 本票先写 `passive_compare.gd` 自足版，不复用。
- 刺激判定统一读：诱饵 → `e.data.get("speed_mult")` 存在且 `_wish` 非零（白盒 `e._wish`，tools/ 不受 T8）；受击 → `e.target()` / `data.spit_cd` / `entity_died`；靠近 → 位移方向点积 < 0。
- jar `entity_properties.on_fire` 实际键：`"condition": "minecraft:entity_properties", "entity": "this", "predicate": {"type_specific": {"type": "minecraft:on_fire", "value": true}}`——以 `grep -n on_fire .cache/jar/.../entities/cow.json` 为准。
- `plains.json` 被动权重键 `spawners.creature` / `ambient`（1.21 名）；W7-05 `biome_plains.json` 已含 monster 段，本票追加段。
- 被动 def `despawns = false` 核对：`grep -l despawns godot/packs/vanilla/entities/*.tres`。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
（实现者填：28 行比对表、着火 7 种、刷怪实测、耗时、截图路径、偏差、未决，≤ 15 行）
- 2026-12-07 收口（W9-03 释放窗口后）：`mc_entity.gd _settle_loot` ctx +`burning` 一行已合（契约 3②）；bake 缺省 IDS 44 表 verify OK（含水生 8）；`bake-vanilla-goals --all` 40/42（cod / tropical_fish 用 W9-03 handwritten 片段，bedrock 缺实体照记）。
- 着火熟肉实测（GUT test_passive_burning，引擎合入后激活）：burning 真牛→cooked_beef / 猪→cooked_porkchop / 鸡→cooked_chicken / 羊→cooked_mutton / 兔→cooked_rabbit；burning 假→生肉；烘焙表 cooked_item 断言 6 表 + 熟肉物品 8 个已登记（GUT 全绿）。
- GUT（`npm run test:gut` worker 分片全量 13:13–13:25）：test_passive_e2e 28/28（水生 8 实跑）、test_passive_burning 3/3、test_spawning 14/14（含被动白天刷 / 石头地 0 / 节拍 0 / cap 10 / ctx.ground）、test_passive_aquatic 全绿；唯一红 = tests/gate/test_t4_trial_pack 6 失败（"世界已开，忽略 trial:drone" 等自证错误，W11-01 域，只报告）。`npm run test:fast` 40 pass / 0 fail；`npm run test:engine` 唯一红同 t4（GUT 段），其余 node 门禁全绿。
- 矩阵 `DESK(passive_compare)`（w904-compare6）：28 行全部落表 `.scratch/mc-engine/passive-matrix.md` 镜像 + `test-results/passive_compare.md`，26 ✅；❌ 1 = minecraft:turtle（10 tick goal 未运行 + 反应 ✗——W9-03 偏差"海龟不主动游"同源：def 无 Swim goal，Wander p10 错峰节拍 10 tick 窗打不中；**待 lead 裁决**：补 Wander/Look 优先级或接受偏差）；react ✗ 1 同 turtle。退出码 1 仅由 turtle 行引起。
- 海龟 category 口径冲突（上报未改数）：plan §1.1 列 aquatic，W9-03 落值 passive（两栖免离水窒息，其票 test_def_fields 断言 passive）——矩阵期望源按 W9-03 落值放行，W11-01 文档收口时裁决。
- fox 数据缺口修复（矩阵实测发现）：fox.tres Avoid 缺 `mob_tag = &"player"`（躲玩家分支永不触发）→ 补 1 行，fox flee 反应 ✅；W9-02 ocelot / parrot 已有该行，符合 §1.1"狐躲玩家"。
- 刷怪实测（test_spawning）：白天平原 2000 tick 内 count_in(passive) > 0 且 ≤ 10、群 ≥ 2；石头地 2000 tick 被动 0；interval 0 → 0；预放 10 不再增；hostile 既有 10 用例零回归（含白天采样按类别过滤——被动白天合法刷怪入表修正 W7-05 用例口径）。
- 截图：`test-results/models/day_passive.png`（牛 / 猪 / 羊 / 鸡 / 马 / 兔各 2 白天同屏）；model_shot.gd `--all` 扩 42 id（含 28 被动）贴图 / geo 表已配（截图留 PO 目视）。
- 偏差登记：bat XP orb 例外（原版 0）；spawn_table_ambient 留空（蝙蝠不刷）；spawn_table_passive 含 donkey 1（jar 实测）；passive_xp 水生 8 条按区间；e2e 反应观测口径 = speed_mult / wish3d / 位移 / velocity（_wish 每刻清零不可后采样，与票提示口径偏差记此）。
- 未决：turtle ❌ 待裁决（见上）；t4 6 红归 W11-01；`_spawn_tick` 被动节拍后耗时未实测（全量 GUT 套件墙钟 test_spawning 628 s 未劣化可作旁证，正式 µs 计时留 W11-02 A 线）。
