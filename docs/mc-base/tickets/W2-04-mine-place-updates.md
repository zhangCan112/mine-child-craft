# W2-04 挖掘 / 放置 / 邻居更新 / 附着掉落
> 依赖：W2-03、W2-01、W2-02、W2-05（掉落入口）· 预估 1.5 d · 上游：m1-w1-plan §1.3 / §1.9、engine-api §3.1 edit / fill / §3.10 事件 / §3.11 钩子（break_ticks / block_drops / xp_reward / can_edit）、spec §2.2 M1-05 / §8.3 / §9.1 挖掘行、B1 §2–§3、mc-canonical-verification V#2 / #4 / #6 / #8 · 对应验收 A11

## 目标
引擎机制：`Mc.world.edit` 完整结算（can_edit → 立即写格 → 下一 tick：邻居 PP 更新队列 + 附着 1 刻掉落 + 事件）、按 tick 步进的挖掘进度（换目标清零、瞬破阈值、裂纹 10 阶、破坏后 6 tick 冷却）、`use` 放置校验链（触距 → 可替换 → 不与实体重叠 → 支撑 → 钩子）。原版公式全部在 VanillaPack：`break_ticks`（工具速度 / 水下 / 空中 / 疲劳 / canHarvest）、`block_drops`（精简掉落表 + 工具等级）、`xp_reward`。§9.1 挖掘行逐 tick 相等是硬判据。

## 契约
1. `Mc.world.edit(pos, state, cause)` 完整结算（替换 W1-03 / W1-06 的写穿版）：`in_world` 且列 ≥ GENERATED，否则 false；`kind = cause`（player_break / player_place / entity / fluid / explosion / generation / pack）→ `can_edit` 钩子（缺省 true）为假 → false；**立即写格**（`get_block` 立刻可见；`cause != generation` → `modified = true`）→ 标脏 + 推 `LANE_EDIT`（已有）→ `cause != generation` 时入结算队列 `_pending_edits.append({pos, old, new, cause})`（下一 tick 处理：发 `block_edited`；`cause == player_break` 加发 `block_broken`；`block_updates.enqueue_neighbors(pos)`）。`fill` 对每格走同一入口（generation 走快速路径）。事件回调里再 `edit` 安全（T6）。
2. `godot/mc_engine/internal/block_updates.gd`（`extends RefCounted`，持 world）：`enqueue_neighbors(pos)`：按 **西 → 东 → 北 → 南 → 下 → 上** 推 6 邻（去重集）；`process_tick()`：逐 pos：`state = get_block`，`def.support`：`floor` → 下方格 `def.hitbox == &"full" && !is_fluid`；`ceiling` → 上方同；都不满足 → `Mc.clock.schedule(1, func(): Mc.world.edit(pos, AIR, &"entity"))`（破坏结算同 player_break 的掉落路径，cause = entity）；W2 火把只做地面支撑（`support = floor`），壁挂 M2；流体入队 = 无（静水）。
3. `godot/mc_engine/internal/mining_controller.gd`（`extends RefCounted`）：`target: Vector3i · progress: float · cooldown: int · crack_stage: int`；`step(hit: McRayHit, held: bool, tool: McStack, ctx: Dictionary, hooks) -> Dictionary{broke, crack_stage}`：`!held` 或 `hit.hit_kind != block` → 清零；换目标 → 清零；`cooldown > 0` → 减一返回；`total = break_ticks 钩子(state, tool, ctx)`（缺省 `hardness × 20`，−1 = 不可破，0 = 瞬破）；`progress += 1 / max(1, total)`；`crack_stage = clamp(floor(progress × rule("crack_stages")), 0, stages − 1)`；`progress ≥ 1` → `broke`、`cooldown = rule("block_break_cooldown_ticks")`、清零。`ctx = {is_underwater: bool, is_on_ground: bool, haste: 0, mining_fatigue: 0}`（水下判定 W2 = 眼位格 `is_fluid`）。
4. `godot/mc_engine/internal/crack_overlay.gd`（`extends MeshInstance3D`）：`BoxMesh 1.002³` + ShaderMaterial（uniform `crack_stage: int`、`stages: int`、`crack_tex: sampler2D`；程序化 10 格裂纹图 `ImageTexture`：阈值随格号递增的噪声点）；玩家持一个，`progress > 0` 时贴到目标格、`visible = crack_stage > 0`；换目标 / 破坏即隐藏。jar `destroy_stage_*` 贴图 = W3 渲染票替换。
5. 破坏结算（`McPlayer` 收到 `broke`）：`tool = inventory.get_slot(selected_slot)` → `Mc.world.edit(pos, AIR, &"player_break")` → 结算时（同一 tick）：`drops = block_drops 钩子(old, tool, cause)` → 每个 `McStack` spawn `mc:item` 于 `cell_center(pos)`，`data = {stack}`, 初速 = `_world.rng` 的 `(±0.1, 0.2, ±0.1)`（经 W2-05 的 `Mc.entities.spawn`）；`xp = xp_reward 钩子({block: pos, state: old}, {tool})` > 0 → spawn `mc:xp_orb` `data = {value: xp}`；`drops` 非空且 `tool.def().durability > 0` → `data.damage + 1` → `item_damaged`，`≥ durability` → 栈清空 + `item_broke`（R-12）。
6. 放置（`McPlayer` tick 内 `Mc.input.just_pressed(&"use")`）：`hit = look_target()`；`hit.hit_kind ∉ {block, fluid}` → 无；`place = hit.block_pos + hit.normal`（`normal == ZERO` → 无）；取 `stack = inventory.get_slot(selected_slot)`，`place_block` 空 → 无；`state = Mc.blocks.state(place_block, 朝向属性)`：def 有 `facing` → 玩家 yaw 反向的四向；有 `axis` → `|n.y| > 0 ? y : (|n.x| > 0 ? x : z)`；校验链：① 触距（DDA 已限 4.5 球，再查 `hit.position.distance_to(eye_pos) ≤ reach_block`）② 目标格 `is_air() || def.is_replaceable` ③ `Mc.entities.overlap(cell_center(place), 0.87, LAYER_ENTITY | LAYER_PLAYER)` 中任一实体（排除 kind item / xp_orb）的 AABB（`def.hitbox` × 位置）与 `[place, place+1]` 相交 → 失败 ④ 支撑：`state.def().support == floor` → 下方实心 ⑤ `can_edit(&"player_place", …)`；通过 → `edit(place, state, &"player_place")` 为真 → 栈 `count − 1`（为 0 清槽）。
7. VanillaPack（`packs/vanilla/vanilla_pack.gd` 追加 + `packs/vanilla/loot/blocks.json`，文件头 `_source` 列每个方块的 jar `loot_table/blocks/<name>.json` 路径）：`break_ticks(state, tool, ctx)`：`h = state.def().hardness`；`h < 0 → −1`、`h == 0 → 0`；`best = def.tags 含 mineable/<tool.type>`；`speed = best ? tool.speed : 1`；`canHarvest = !needs_* 或 tool.tier ≥ 需求`（needs_wood 0 / stone 1 / iron 2 / diamond 3）；`!canHarvest && best → speed = 1`；`speed × (1 + 0.2 × haste)`；`is_underwater → / 5`；`!is_on_ground → / 5`；`× pow(0.3, min(fatigue, 4))`；`speed ≥ 30 × h → 0`；`ticks = ceil(1 / (speed / h / (canHarvest ? 30 : 100)))`。`block_drops(state, tool, cause)`：查 `loot/blocks.json`（`{drops: [{item, min, max, chance, fortune}], requires_tool: {type, tier}, silk_touch?: item, xp: [min, max]}`）：`requires_tool` 不满足 → `[]`；`cause == explosion` → 每项按 `rule("explosion_drop_chance", 1.0)` 抽签；表缺 → `[自身物品]`；包内 `_rng: RandomNumberGenerator` 懒播种自 `Mc.world.seed`。`xp_reward(source, ctx)`：`{block, state}` 分支读表的 `xp` 区间掷随机；其余 0。`can_edit` → true。

## 验收
1. `--import` 零错误；`npm test` 全绿（T2 对 `packs/vanilla/**` 零命中：钩子 handler 纯、无 `edit`；T6 子集）。
2. `GUT(res://tests/unit/test_mining.gd)`（加载 vanilla 包；夹具造平地 + 目标方块，玩家 `_face` 对准，`Input.action_press(&"mc_attack")`，逐 tick 读 `mining_controller.progress`）：徒手泥土 **15 tick** 破坏、徒手石 150 tick 且 `block_drops` 为空、钻镐石头 **6 tick**、钻镐黑曜石 **188 tick**、木镐石头 15 tick、火把 0 tick（瞬破）、`speed ≥ 30 × hardness` 瞬破（钻镐泥土 `8 ≥ 15`? 否 → 验证不瞬破；钻镐沙 `8 ≥ 15`? 否；用钻镐挖 `hardness 0.25`? 无此方块 → 改为夹具注册 `hardness 0.25` 测试方块 → 0 tick）；换目标清零；松开清零；裂纹 `crack_stage` 单调 0→9 且首 tick 为 0；破坏后 6 tick 冷却（连续挖两块泥土 = 15 + 6 + 15）；水下（眼位格水）/ 空中（离地）各 ÷5（徒手泥土 75 tick）；瞬破阈值：夹具注册 `hardness 0.25` 测试方块，钻镐 `8 ≥ 7.5` → 0 tick，徒手 `1 < 7.5` → 非 0；木镐（durability 59）挖石 15 次后 `data.damage == 15` 且每次 `item_damaged` 事件（耗尽碎裂 = W2-05 接 `item_broke`）。
3. `GUT(res://tests/unit/test_place.gd)`：触距外（5.0）→ 无变化；目标格为石 → 无；目标格为水（replaceable）→ 成功覆盖；玩家站在目标格 → 失败；`mc:item` 实体在目标格 → 成功（排除）；火把放在空中（下方为空）→ 失败；熔炉 `facing` = 玩家反向；原木 `axis` 随命中面；成功 → `block_edited` 载荷 `[pos, old, new, &"player_place"]` 且栈 −1。
4. `GUT(res://tests/unit/test_block_updates.gd)`：拆火把下方方块 → 当 tick `block_edited`、下一 tick PP 处理 → 再 1 tick 火把变 AIR 且场景多一个 `mc:item`（`data.stack.item_id == &"minecraft:torch"`）；花 / 树苗同；石头被拆 → 邻居无变化；`block_edited` handler 内 `edit` 同格 100 次 → 无递归、计数 100、无崩（T6）。
5. 掉落分布：`GUT(res://tests/unit/test_block_drops.gd)`：vanilla 包下对橡树叶 `block_drops` 调 10⁴ 次：树苗 5% / 木棍 2% / 苹果 0.5%（各 ±2%）；砂砾燧石 10% ±2%；煤矿 → 煤 ×1 且 `xp_reward ∈ [0, 2]`；徒手煤矿 → 无掉落；钻镐钻矿 → 钻石 + xp 3–7。
6. 票尾 `## 实测记录`：§9.1 挖掘行实测表、放置链各分支、掉落分布数字。

## 不要做
- 不做 PP / NC 完整语义 / 红石 / 耕地 / 流体入队（M2–3）；不做壁挂火把 / 楼梯朝向；不做粒子 / 音效；不做创造模式瞬破（`game_mode` 只记录）。
- 不在引擎写工具速度 / canHarvest / 疲劳倍率 / 掉落表（全在包）；不在钩子 handler 里 `edit` / `await`；不用全局 `randf`（包内 `_rng`）。
- 不改 `McWorld` 成员数；不给内部文件加 `class_name`。

## 提示
- `break_ticks` 每 tick 重算（ctx 会变：跳起 → 空中 ÷5），进度 = Σ 1/total；total 变化时进度不重算，只影响后续每 tick 增量——与原版一致。
- 验证公式：徒手泥土 1/(1/0.5/30) = 15；钻镐石 1/(8/1.5/30) = 5.625 → 6；钻镐黑曜石 1/(8/50/30) = 187.5 → 188；徒手石 1/(1/1.5/100) = 150。
- 事件在结算 tick 发，`block_broken` 的 player 参数 = `Mc.game.player`（cause 为 player_break 时）。
- `Mc.entities.overlap` 的球半径 0.87 = √3/2（T3 登记 0.87）覆盖整格；AABB 相交用 `AABB.intersects`。
- 两路并行：本票在 B 线，改 `mc_world.gd`（A 线 W1-06 已收口）需 lead 合并；日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（完成后填：挖掘行实测表；放置链分支；掉落分布；偏差；≤ 15 行）
