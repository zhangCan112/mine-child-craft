# W9-01 被动 goal 补齐 + 农场族 6 + 蝙蝠 + 狼·狐（9 种）
> 依赖：W8-03（掉落链 / `entity_hurt` → `hurt_by`）· 预估 2.5 d · 上游：m1-w9-plan §1.1 / §1.2 / §1.8（被动段 A）/ §2 W9-01 行 · spec §7.1 行 5–7 · §7.2 · API §3.4（goal 通道 `data.wish3d / wish_y / speed_mult / look_at`）· 对应验收 E1a · 写域 = A 线（`mc_entity.gd` 只许鸡缓降 ≤ 5 行）

## 目标
把 W7-04 goal 库扩成被动可用（Tempt 多物品 / Panic 双触发 / Avoid 躲玩家 / Swim / Fly 实装 / 新 `PreyHunt` + `Breed` stub），落农场族 6（牛 / 蘑菇牛 / 猪 / 羊 / 鸡 / 兔）+ 蝙蝠 + 狼·狐 9 种：def / 模型 / 掉落 / goal 片段 / rule，每种 `spawn` 后对诱饵 / 受击 / 玩家靠近至少一种刺激有可断言反应；狼群同仇、狐狸夜间猎食。

## 契约
1. **首步核实**（不跑 Godot）：`godot/packs/vanilla/items/vanilla_items.json` 是否登记 `wheat carrot potato beetroot wheat_seeds bone`——缺则补 def（数据：`icon` 从 `.cache/jar/assets/minecraft/textures/item/<id>.png` 抽到 `packs/vanilla/textures/item/`，`stack_max 64`，无 `food` / `place_block`）；只补这 6 个（其余诱饵 W9-02 按需）。
2. **goal 扩参**（`packs/vanilla/goals/*.gd`，接口只加 `@export` 不改既有字段名）：
   - `tempt.gd`：`@export var items: Array[StringName] = []`（新；`item` 字段保留但烘焙片段写 `items`）；`can_start` = 任一匹配玩家手持；`tick` 距玩家 > `rule("tempt_stop_dist")` 才 `nav_to`，否则 `stop_nav`；`stop_dist` 读 rule。
   - `panic.gd`：`@export var trigger: StringName = &"hurt"`（`hurt` = 现状；`player_near` = 玩家 ≤ `rule("avoid_dist")` 且 `can_see`）；`tick` 方向 = 远离刺激源；速度 × `avoid_speed_mult`（player_near）或 `panic_speed_mult`（hurt）。
   - `avoid.gd`：`avoid_kind == &"player"` 分支（`_player()` 同 tempt 写法）；`avoid_kind` 为实体 id 时按 `def.id` 匹配（现有）。
   - `fly.gd`：实装 = 每 `wander_interval` tick 取 `e.global_position + 随机球内点(半径 wander_dist)` 写 `data["wish3d"]`（归一）；蝙蝠目标高度钳到 `[地面 + 2, 地面 + 8]`（读 `Mc.world.get_block` 向下找实心，M1 平原 = heightmap）。
   - `prey_hunt.gd`（新，`class_name PreyHunt extends McGoal`，`controls = 0` 目标类）：`@export var prey: Array[StringName]`、`@export var night_only := false`；`can_start`：`night_only` 时 `sky_factor < rule("night_factor_max")`（W8-02 键复用，`Mc.world.get_sky_light` 有效天光 / 15）；`Mc.entities.overlap(e.pos, follow_range)` 过滤 `def.id ∈ prey` → 最近者写 `e.data["target"]`；`is_target_goal` 语义按 W7-02 偏差 2（`controls == 0`）。
   - `breed.gd`（新，stub）：`can_start` 恒 `false`；`@export var breed_item: StringName`；模块头注明 M3 接。
   - `melee_attack.gd`：`@export var die_on_hit := false`（本票不用，W9-02 蜜蜂用；一并落，避免 W9-02 再碰此文件）。
   - `ranged_attack.gd`：`@export var projectile: StringName = &"minecraft:arrow"`（同上，W9-02 羊驼用）。
3. **behavior_map 补齐**（`goals/goal_registry.json`）：`tempt → Tempt`、`panic → Panic`、`breed → Breed`、`look_at_target → LookAtPlayer`（若 bedrock 用此名）；其余被动 behavior（`player_rideable / scalable / knockback_resistance / sense_sitter / preferred_path / …`）不映射 → `unmapped` 列。`tools/bake-vanilla-goals.mjs`：`HOSTILES` 常量改 `--ids` 参数（缺省仍 14 敌对；`--all` = 42）；输出 `fragments/<id>.json` 时 `Tempt` 条目写 `items`（物品表由票内 `TEMPT_ITEMS` 常量注入 bake 脚本——**这是数据不是 goal 逻辑**，与 §1.1 表一致）。
4. **模型**：`tools/bake-entity-models.mjs` `GEO_ALIAS` 加 `mooshroom: {file: 'cow.v2.geo.json', identifier: 'geometry.cow'}`（贴图 mooshroom）；`cow / rabbit / ocelot` 取 `v2`（identifier 核 `geometry.<id>.v2`?——以 `parseGeo` 能解析为准，记 `BAKE_MANIFEST.geo_file`）；`donkey` 不在本票；`--ids=cow,mooshroom,pig,sheep,chicken,rabbit,bat,wolf,fox` 烘 `models/{geo,anim}/` + `*.tscn`（`extract-entity-textures.mjs` 抽 9 张 Java 贴图）。
5. **def**（`entities/*.tres` 9 个；HP / 移速 / hitbox / physics / category 照计划 §1.1 表；`goals` = 烘焙片段渲染〔`tools/apply-goal-fragments.mjs`〕+ 手工补 `PreyHunt(fox)`、`Panic(player_near, rabbit)`、`Avoid(player)` 不在本票（兔用 Panic）；`burns_in_daylight = false`；`spawn_group`：牛 / 猪 / 羊 (2,3)、鸡 (2,3)、兔 (2,3)、狼 (1–3)、蝙蝠 (2)、狐狸 (2)——原版 ⚠ 中置信，`facts/goal-priorities.md` 记）。
6. **掉落 / XP**：`tools/bake-entity-loot.mjs --ids=…` 烘 9 表（牛 `beef 1–3 + leather 0–2`、蘑菇牛同 + 煮熟标志、猪 `porkchop 1–3`、羊 `mutton 1–2 + wool 1`、鸡 `chicken 1 + feather 0–2`、兔 `rabbit 0–1 + hide 0–1 + rabbit_foot 0–1(10%)`、蝙蝠无、狼无（原版无掉落）、狐狸无；以 jar 为准）；`rules.json` 被动段 A：`tempt_stop_dist 2.0 / avoid_dist 10 / avoid_speed_mult 1.5 / wolf_pack_radius 16 / fox_night_only true / chicken_slow_fall 0.6 / passive_xp`（9 种 1–3，蝙蝠 0）；`mob_attack` +`wolf 4 / fox 2`。
7. **VanillaPack 狼群同仇**（`vanilla_pack.gd` `entity_hurt` 段旁 +1 分支）：受害者 `def.id == wolf` 且 `attacker` 为 McPlayer / McEntity → `Mc.entities.overlap(e.pos, wolf_pack_radius)` 内同 def 实体写 `data.hurt_by = attacker`（不递归：只在 `entity_hurt` 一次事件内广播，被广播者不再广播——用 `source.get("_pack_broadcast")` 标记？**否**：广播直接写 `data["hurt_by"]`，不经 `damage` ⇒ 不发 `entity_hurt` ⇒ 天然不递归）。
8. **鸡缓降**（`mc_entity.gd` `_integrate` character 分支，≤ 5 行）：`data.has("slow_fall")` 且 `_v.y < 0` → `_v.y *= float(data["slow_fall"])`；`chicken.tres` 的 goals 加 `Float`？否——鸡 def `goals` 片段外用 `data.slow_fall = rule("chicken_slow_fall")` 由 `ChickenFall`？**最简**：`_integrate` 对 `def.id == &"minecraft:chicken"` 不特判（引擎不认 id）；改为 **`Float` goal 加 `@export var slow_fall := false`**：`start` 写 `data["slow_fall"] = rule(...)`，`can_start` = `not is_on_floor() and _v.y < 0`？——goal 读不到 `_v`（T8）⇒ `can_start` = `not e.is_on_floor()`（`is_on_floor` 是 `CharacterBody3D` 公开）；鸡 goals 片段加 `Float(slow_fall=true)` p=0 常驻。**登记 rule 键 `chicken_slow_fall`**。

## 验收
1. `GUT(unit/test_passive_farm.gd)`（夹具：vanilla 包 + 平地 + 玩家固定 + `WorldReset`）：① 9 def 字段逐一 = 计划 §1.1 表（HP / 移速 / hitbox / physics / category）；② 牛：玩家 `inventory.set_slot(0, wheat)` → ≤ 10 tick `data.speed_mult == 1.0` 且 `_wish` 非零朝玩家、距 2.0 内 `stop_nav`（`nav_finished(true)`）；换空手 → `speed_mult` 键消失；猪 carrot 同；③ Panic(hurt)：`damage(1, {attacker: 玩家})` → `speed_mult == 1.5`、40 tick 后距玩家 ≥ 8 格；④ 兔：玩家 teleport 到 8 格 → ≤ 10 tick Panic(player_near) 运行 + `Jump` 一次 `velocity.y > 0`；⑤ 鸡：`teleport` 到 10 格高 → 落地时 `health` 不变（`ceil(10−3)` 应为 7 伤 ⇒ 0）；⑥ 蝙蝠：flyer 100 tick `is_on_floor()` 假、`wish3d` 每 ≤ 121 tick 变化；⑦ 狼 4 只相距 ≤ 8 格：打 1 只 → 其余 3 只 ≤ 2 tick `target() == 玩家`、≤ 25 tick 玩家 `health −4`；⑧ 狐狸 + 鸡：`set_time_of_day(18000)` → ≤ 20 tick 狐狸 `target() == 鸡`、≤ 60 tick 鸡 `entity_died`；白天（6000）100 tick 不猎；⑨ 掉落：杀牛 ×100 → 生牛肉 1–3 + 皮革 0–2 分布 ±5%、`mc:xp_orb` value ∈ [1,3]；蝙蝠 0 掉落 0 XP；零包杀牛 XP 0（`passive_xp` 空表）。
2. `NODE(bake-entity-models.mjs --ids=cow,mooshroom,pig,sheep,chicken,rabbit,bat,wolf,fox)` → 9 件 bone ≥ 1、`BAKE_MANIFEST.geo_file` 记别名；`NODE(bake-vanilla-goals.mjs --ids=…)` → 9 片段、`unmapped` 汇总写入 `facts/goal-priorities.md`。
3. `npm test` 全绿：T1 M 179 / N 28 / D 55；T2 vanilla 零命中（goal 不调 `e._`）；T3 零包（Tempt `items` 空 → `can_start` 假；9 新 rule 键缺省非原版）；T8 不升。
4. 票尾 `## 实测记录`：9 种 goal 运行实测（刺激 → 反应 tick 数）、bedrock 优先级与表3 §2 差异条数、`skipped_molang` 占比、偏差。

## 不要做
- 不做繁殖 / 剪毛 / 下蛋 / 驯服（`Breed` 只 stub；`FollowOwner / Sit` 不建）；不做鸡下蛋动画、兔窝、蘑菇牛剪蘑菇。
- 不改 `mc_entity.gd` 鸡缓降以外的任何行（`_integrate` 水中分支归 W9-03）；不加公开成员；不改 `goal_selector.gd`。
- 不手抄优先级；不写 Molang；不把 `wolf` 的 `Tempt(bone)` 做成驯服。
- 不用 `Timer` / `await` / 全局 `randi`。

## 提示
- `Float` 判"空中"用 `e.is_on_floor()`（公开）；`data["slow_fall"]` 由 `_integrate` 消费后**不清**（常驻 goal 每刻重写即可）。
- 狼群广播在 `vanilla_pack.gd`：现有 `entity_hurt` 订阅写 `data.hurt_by`（W7-04 最终段 ④）——在同回调内加 `if e.def.id == &"minecraft:wolf":` 段，`Mc.entities.overlap(e.global_position, float(Rule…))`；pack 内读 rule 走 `rule_util.gd` `_RU.number(&"wolf_pack_radius", 0)`。
- `PreyHunt` 夜判：`Mc.world.get_sky_light(e.global_position + Vector3.UP)` 返回有效天光（W5-02 已乘系数）→ `float(l) / 15.0 < night_factor_max`；15.0 = 结构常量（满级天光）需 `file_allow` 或走 `rule("sky_light_max", 15)`——**用后者**（新键 `sky_light_max 15`，零包 0 ⇒ `night_only` 永假，T3 安全）。
- 测试诱饵：`p.inventory.set_slot(0, Mc.items.stack(&"minecraft:wheat", 3))` 后 `p.selected_slot = 0`；`stats_changed` 由引擎发。
- 模型多版本：先 `ls .cache/bedrock-samples/resource_pack/models/entity/{cow,rabbit}*.geo.json`，`parseGeo(json, identifier)` 对 `geometry.cow` / `geometry.cow.v2` 各试一次取 bone 数多者。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
（实现者填：9 种刺激 → 反应 tick 表、优先级差异、skipped_molang、偏差、未决，≤ 15 行）
