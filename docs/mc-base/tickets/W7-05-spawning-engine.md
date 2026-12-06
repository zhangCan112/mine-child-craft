# W7-05 刷怪引擎机制 + VanillaPack 刷怪规则（环带 / 上限 / 亮度 / 节拍经 rule）+ 白天燃烧 + 消失
> 依赖：W7-02（`mc_entity.gd` 先合：本票只加 `_tick_mob` + `_ready` 一行订阅）· 预估 1.5 d · 上游：m1-w7-plan §1.4 / §1.6 刷怪段 · spec §2.2 M1-15 行 · §7.3 全表 · R3/R4/R17 · API §3.4 刷怪段 / §3.11 `can_spawn` + ctx 键表 · 表3 §3 · V#38–#43 · 对应验收 C4

## 目标
引擎每刻在玩家 24–128 格环带内对每个已加载区块取 1 个随机点 → 组 `ctx` → `can_spawn` 钩子 → 按权重选 def → 按 `spawn_group` 成群生成；VanillaPack 的 `can_spawn` 落 Java 1.18+ 规则（方块光 0 且有效天光 ≤ 7 再抽签 ≤ rand(0..7)、上限 70 × 区块数/289）；白天燃烧（有效天光 ≥ 12）与消失（>128 即删 / 32–128 闲置 30 s 后每刻 1/800）为引擎机制，阈值全经 rule。零包不刷不烧不消失。

## 契约
1. **首步：解 jar 生物群系表** `godot/tools/bake-biome-spawners.mjs`：从 `E:\mc-assets\1.21.4\client-1.21.4.jar` 解 `data/minecraft/worldgen/biome/plains.json`（`.cache/jar/` 现未解出此目录，脚本用 `tar -xf … data/minecraft/worldgen/biome/plains.json`）→ `packs/vanilla/spawn/biome_plains.json`：`{monster: {spider: {weight: 100, group: [4,4]}, zombie: {95, [4,4]}, skeleton: {100, [4,4]}, creeper: {100, [4,4]}, enderman: {10, [1,4]}…}, creature: {…}}`（以 jar 实测为准，V#38 核对：僵尸 95 / 蜘蛛 100 / 骷髅 100 / 苦力怕 100 均 4–4、末影人 1–4）；`--verify` 断言四个 4–4 与 V#38 一致。**女巫 / 史莱姆 / 幻翼 / 嘎枝不在 plains**（女巫 = 女巫小屋结构；史莱姆 = 史莱姆区块；幻翼 = 失眠事件；嘎枝 = 苍白花园）⇒ M1 用 `spawn_table_extra` 低权重使其"可见"（spec §2.2"平原自然生成可见，其余经 `spawn` 验证"——取可见口径，S-08 儿童 PO 可调）。
2. **`godot/mc_engine/internal/spawn_engine.gd`**（新，无 class_name；`Mc.game._spawn_tick()` 每刻调，`tick_count % 1 == 0`）：
   - 候选区块 = `Mc.world` 已加载列中 **中心距玩家水平 ≤ `rule("spawn_max_dist")`** 者（M1 单玩家）；对每区块：随机 xz ∈ [0,16)²；y = 从该列 heightmap 向下扫前 **8** 个"可站格"（脚下 `light_opacity == 15` 且其上 `ceil(def.hitbox.y)` 格 `< 15`）取第一个；无 → 跳过。
   - 距玩家球距 `d`：`d < rule("spawn_min_dist") or d >= spawn_max_dist` → 跳过（**区间外不调钩子**，省 iPad 开销）。
   - `category = &"hostile"`（M1 只敌对每刻节拍；passive 400 tick 节拍 W9–10 开）；`ctx = {category_count: Mc.entities.count_in(category), block_light: Mc.world.get_block_light(pos), sky_light: Mc.world.get_sky_light(pos)〔有效值〕, is_surface: pos.y >= heightmap − 2, biome: &"minecraft:plains"}`。
   - **选 def**：`table = rule("spawn_table")[biome]`（权重表）合并 `rule("spawn_table_extra")`；按权重抽一个 def id；`can_spawn(def, pos, ctx)` 假 → 结束本区块本刻（**一次尝试一个 def**，与原版"每刻每区块 1 点"一致）。
   - **成群**：`n = e_rng.randi_range(def.spawn_group.x, def.spawn_group.y)`；同群水平散布 ≤ `rule("spawn_pack_spread")`，逐只重新算 `pos` / `ctx` 并过 `can_spawn`（空间 + 光度逐只）；成功 → `Mc.entities.spawn(def.id, pos, {})`。
   - rng = `Mc.game._spawn_rng`（`seed = hash([world.seed, &"spawn"])`，确定性）。
   - **上限不在引擎判**（`category_count` 塞 ctx 由 VanillaPack 判，API §3.11 口径）。
3. **VanillaPack `can_spawn`**（`vanilla_pack.gd` `_setup` 加 `Mc.hooks.set_hook(&"can_spawn", _on_can_spawn)`；`_teardown` 已自动回滚）：`def.category != &"hostile"` → false（M1）；`cap = rule("mob_cap")[category] × (已加载区块数 / 289)`——区块数经 `ctx.chunk_count`（**ctx 新键**，API §3.11 键表追加 `chunk_count: int`，W8-04 文档同步）→ `int(cap)`；`ctx.category_count >= cap` → false；`ctx.block_light != 0` → false；`ctx.sky_light > rule("spawn_max_sky_light")` → false；`ctx.sky_light > randi_range(0, rule("spawn_sky_roll_max"))` → false（抽签，rng = `_loot_rng()` 同款世界种子 rng）；`not ctx.is_surface` → false（M1 无洞穴）；返回 true。
4. **`mc_entity.gd`**（只加不改）：`_ready` 对 `kind == mob` 且 `def.despawns or def.burns_in_daylight` 订阅 `Mc.clock.tick` → `_tick_mob()`（W7-02 已为有 goal 的实体订阅；合并去重：统一一个 `_on_clock_tick` 内按序调选择器 / 积分 / `_tick_mob`）：
   - **消失**：`def.despawns` 真 → `d = 距最近玩家`；`d > rule("despawn_far_dist")` → `despawn(false)`；`d > rule("despawn_near_dist")` → `data.idle += 1`，否则 `data.idle = 0`；`data.idle >= rule("despawn_idle_ticks")` 且 `rng.randf() < rule("despawn_chance")` → `despawn(false)`。
   - **燃烧**：`def.burns_in_daylight` 真 → `sky = Mc.world.get_sky_light(头顶格)`、`wet = 脚格或身格 is_fluid`；`sky >= rule("daylight_burn_sky_light") and not wet` → `data.burning = true`，每 `rule("fire_damage_ticks")` `damage(rule("fire_damage"), {kind: &"on_fire"})`；否则 `data.burning = false`。表现（火焰 overlay）= M2 粒子，M1 只红闪（`hurt` 信号驱动，W7-03 已有）。
   - 零包：`despawns` 假（def 缺省）⇒ 不订阅；`daylight_burn_sky_light` 缺省 15 ⇒ `sky <= 15` 恒不满足（`>=` 对 15 时 15 ≥ 15 为真——**缺省改 16**，`global_allow` 含 16）。
5. **`rules.json` 刷怪段**（12 键，值见计划 §1.6）：`spawn_min_dist 24 · spawn_max_dist 128 · mob_cap {hostile: 70} · spawn_max_sky_light 7 · spawn_sky_roll_max 7 · spawn_table {minecraft:plains: {minecraft:zombie: 95, minecraft:skeleton: 100, minecraft:creeper: 100, minecraft:spider: 100, minecraft:enderman: 10}} · spawn_table_extra {minecraft:witch: 2, minecraft:slime: 4, minecraft:phantom: 3, minecraft:creaking: 3} · spawn_pack_spread 5 · despawn_far_dist 128 · despawn_near_dist 32 · despawn_idle_ticks 600 · despawn_chance 0.00125 · daylight_burn_sky_light 12 · fire_damage_ticks 20 · fire_damage 1.0`（14 键；`_DEFAULTS` 同步，缺省：0 / 0 / {} / 0 / 0 / {} / {} / 0 / 0 / 0 / 0 / 0.0 / 16 / 0 / 0.0）。
6. **僵尸村民 5%**：`spawn_table` 内直接给 `minecraft:zombie_villager: 5`（≈ 僵尸 95 的 5%，V#33"僵尸的 5%"）——原版是生成后转化，M1 用权重近似，记偏差。

## 验收
1. `npm test`：T1 不变；T3 零包：**1000 tick 不刷怪**（`Mc.entities.all()` 只含夹具放的）、不燃烧（`burns_in_daylight` def 手动置真 + 天光 15 仍不烧，缺省 16）、不消失（`despawns` 置真 + 距玩家 200 格 1000 tick 仍在）。
2. `NODE(bake-biome-spawners.mjs --verify)` → `biome_plains.json` 四个 4–4、末影人 1–4；与 V#38 不符 → 退出码 1 并打印。
3. `GUT(unit/test_spawning.gd)`（夹具：vanilla 包、`plain_blocks`、玩家固定于 (8, h, 8)、`set_time_of_day(18000)` 夜〔有效天光 4〕、半径 9 区块全就绪 `await Mc.world.ready_at`）：
   ① 夜晚地表 200 tick 内 `count_in(&"hostile") >= 4`（一群）。
   ② 玩家 23 格内立火把（`edit` 火把，等光照 job ≥ 2 帧，`get_block_light == 14`）：以火把为圆心 6 格内 1000 tick **无 spawn**（`entity_spawned` 位置断言）。
   ③ `set_time_of_day(6000)` 白天（有效天光 15）→ 清怪后 1000 tick 不刷。
   ④ 抽签：夹具把某 3×3 平台 `sky_light` 固定 7（`edit` 树叶顶棚两层使有效天光 = 7，实测钉死）→ 该平台 1000 次候选通过率 ≈ 8/8 × 1.0 … 实为 `sky 7 ≤ 7` 恒过第一道、第二道 `7 > rand(0..7)` 失败率 7/8 ⇒ 通过 ≈ 1/8 = 12.5%（±3%）。
   ⑤ 上限：预 `spawn` 70 只僵尸 → 1000 tick 不再增；杀 1 只 → 50 tick 内回 70。
   ⑥ 群体：单次成功事件 `entity_spawned` 在同刻 ≤ 4 只且 ≥ 4 只（僵尸 4–4）、两两只距 ≤ 5。
   ⑦ 燃烧：僵尸 def 白天 `set_time_of_day(6000)` → 20 tick 内 `data.burning == true` 且每 20 tick `health −1`；树叶下（有效天光 11）不烧；苦力怕（`burns_in_daylight` 假）白天不烧；脚格水不烧；`set_time_of_day(12542)` 停燃（W5 曲线）。
   ⑧ 消失：僵尸移到距玩家 130 格 → 下一 tick despawn；移到 40 格闲置 → 600 tick 后每刻 1/800，800 tick 内 despawn 概率 ≈ 63%（100 只统计 ±8%）；玩家靠近 → `idle` 归 0。
4. T4 `can_spawn` ctx 键表断言（既有 11 钩子类型化用例）绿 + 新键 `chunk_count` 类型 int。
5. 票尾 `## 实测记录`：通过率实测、 burning 时刻、`biome_plains.json` 实测权重、iPad 代理耗时（每刻 `_spawn_tick` µs）。

## 不要做
- 不做被动 / 环境 / 水生刷怪（W9–10）；不做史莱姆区块 / 失眠触发 / 结构绑定（女巫小屋）；不做刷怪笼。
- 不在引擎写 24 / 128 / 70 / 7 / 12 / 1/800 / 600 任何数字；`spawn_min_dist` 等缺省 0 ⇒ 零包 `d < 0` 假、`d >= 0` 真 ⇒ 区间为空 ⇒ 天然不刷（双保险）。
- 不改 `McEntities` 成员（刷怪循环挂 `McGame._spawn_tick` 私有）；不加 `McEntities.spawn_tick`。
- 不用 `PhysicsDirectSpaceState3D` 做空间检查（可站格用 `Mc.world.get_block`）；不在钩子里 `edit` / `await`。

## 提示
- `get_sky_light` 是**有效值**（W5-02 已乘 `sky_factor`）；夜间 15 × 4/15 = 4 ≤ 7 恒过第一道；白天 15 > 7 恒拒 ⇒ 燃烧与刷怪互斥天然成立。
- 候选点 y 扫描：`Mc.world.heightmap_at(cx, cz, x, z)`（或 `_column_at(c).heightmap[…]` 白盒）；M1 平原 + 树 ⇒ 树下也是候选（天光 ≤ 7 时可刷，原版如此）。
- 测试加速：`Mc.game._spawn_tick()` 可直接调用 n 次替代等 tick（纯函数、无 await）；概率类断言用 ≥ 100 样本。
- `_loot_rng()` 在 `vanilla_pack.gd` 已有（世界种子派生）；抽签用它，不用全局 `randi`。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
（5.4 收口 2026-12-06；GUT test_spawning 10/10，`npm run test:engine` 连续两次全绿）
- `biome_plains.json`（jar 实测）：spider 100 / zombie 95 / zombie_villager 5 / skeleton 100 / creeper 100 / slime 100 / enderman 10 / witch 5；四者 4–4、末影人 1–4 = V#38 一致。
- 环带：首点距玩家 24–128 外不调钩子；群成员散布后实测最小 23.9（首点过环带，成员 ≤5 散布可溢出，原版同样允许）。上限：预放 70 → 1000 tick 不增；杀 1 → 1 tick 回 70。
- 抽签（can_spawn 直测 1000 次）：sky 7 通过 104（10.4%，期望 12.5% ±3 内）；sky 15 通过 0。树叶顶棚无法钉死天光 7（10 层 → 1），故以钩子直测为准（偏差）。
- 白天：票面"不刷"假设过强——spawn 全落在有效天光 ≤ 7 的树荫（spawn 时刻采样 0 次超阈）；`spawn_max_sky_light 0` → 1000 tick 0 次。火把（方块光 14）圆心 6 格内 1000 tick 0 次。
- 燃烧：白天开阔地首 tick `burning`，40 tick 后 hp 18（每 20 tick −1）；树叶 4 层（天光 11）/ 脚格水不烧；`set_time_of_day(12542)` 停燃（sky 12 < 阈）。
- 消失：130 格 → 下一 tick despawn；100 只 40–60 格闲置 1400 tick（600 闲置 + 800 抽签）despawn 60–63%（期望 63% ±8）；玩家靠近 idle 归 0。零包：1000 tick 不刷不烧不消失。
- 耗时（headless 桌面，直调）：`_spawn_tick` ≈ 9.3–10.6 ms/刻（289 区块 × 每刻 1 点、cap 满载）；iPad 代理未测，W10 性能票复核。
- 红根因与处置：① `_spawn_rng` 只在 `start_game` 播种，夹具直注 player 时为 null → 引擎每刻报错（刷怪以外的套件全被殃及）→ `mc_game` 加 `_ensure_spawn_rng()` 懒建；② `entity_spawned` 只由刷怪引擎手发 → 改为 `Mc.entities.spawn` 同源发（API §3.10）；③ test_zero_pack 用 `fill_floor` edit 未注册 grass_block → 夹具拆出 `put_floor_body`。
