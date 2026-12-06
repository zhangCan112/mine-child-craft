# W7-04 VanillaPack goal 库 20 种（每种单测；优先级从 bedrock `behavior.*` 烘）
> 依赖：W7-02（`McGoal` / 选择器 / `nav_to`）· 预估 2.5 d · 上游：m1-w7-plan §1.1 / §1.6 goal 参数段 · spec §2.2 M1-14 行 · §7.1 · §7.2 · R16 · API §3.4 / §4.1 · 表3 §2 通用模板 · existing-solutions-research §1.7 (d) · 对应验收 C3

## 目标
`packs/vanilla/goals/*.gd` 20 个 `extends McGoal` 的子类（纯数据驱动、零脚本注册——goal 是 `.tres` 子资源），每种带 `@export` 参数，缺省值经 rule；`tools/bake-vanilla-goals.mjs` 从 bedrock-samples `behavior_pack/entities/*.entity.json` 烘出每只敌对的 `goals` 片段与 `docs/mc-base/facts/goal-priorities.md`（R16 复核表）。本票**不改引擎**。

## 契约
1. **20 种 goal 与控制标志**（文件名 = 类名 snake_case，类名不带 `Mc`；`@export var is_target_goal := false` 目标类置真）：

| # | 类 | controls | `can_start` 要点 | `tick` 要点 | 用例（14 敌对） |
|---|---|---|---|---|---|
| 1 | `MeleeAttack` | MOVE+LOOK | `target()` 非空、`can_see`、距 ≤ follow_range | `nav_to(target)`；距 ≤ `melee_reach` 且冷却到 → `target.damage(rule("mob_attack")[e.def.id], {kind: attack, attacker: e})`；冷却 = `20 / rule("mob_attack_speed")[id]` | 僵尸族 4 / 蜘蛛 / 末影人 / 嘎枝 / 史莱姆 / 幻翼 |
| 2 | `RangedAttack` | MOVE+LOOK | 同上 + 距 ∈ [`min_dist`, follow_range] | 距 < `min_dist`（10）→ 远离 `nav_to`；冷却到 → `@export projectile: StringName`（`minecraft:arrow` / `minecraft:splash_potion`）`Mc.entities.spawn` + `launch(dir × speed × 20)`，`data.owner = e` | 骷髅族 3 / 女巫 |
| 3 | `Panic` | MOVE | `data.hurt_by != null` 且存活 | 远离 `hurt_by` 方向 `nav_to`，`speed_mult = rule("panic_speed_mult")` | 僵尸族（被击短暂） |
| 4 | `Tempt` | MOVE | 玩家手持 `@export item` | `nav_to(玩家)` | M1 敌对不用（W9–10 被动）；本票实现 + 单测 |
| 5 | `Wander` / 6 `RandomStroll` | MOVE | 概率 `1 / rule("wander_interval")`（`e.rng`） | 随机点 `rule("wander_dist")` 内 → `nav_to`，`nav_finished` 即停 | 全部 |
| 7 | `LookAtPlayer` | LOOK | 玩家 ≤ `rule("look_distance")` | `_look_target = 玩家眼位`（引擎 `_integrate` 用 `look_at`，goal 不写 position） | 全部 |
| 8 | `RandomLookAround` | LOOK | 概率 | 随机 `_look_target` | 全部 |
| 9 | `Avoid` | MOVE | `@export mob_tag` 实体 ≤ 6 格 | 远离 | M1 敌对不用（猫 M3）；实现 + 单测 |
| 10 | `WaterAvoidingRandomStroll` | MOVE | 同 RandomStroll + 随机点非流体 | 同 | 全部 |
| 11 | `Float` | JUMP | 脚格 `is_fluid` | `_wish.y = +1`（引擎水中阻力走 `water_*` rule） | 全部 |
| 12 | `Fly` | MOVE | `physics_kind == flyer` | 环绕目标 8–12 格 `_wish3d` | 幻翼 |
| 13 | `Swim` | MOVE | 水中 | 朝目标 `_wish3d` | W9–10 水生；实现 + 单测 |
| 14 | `Teleport` | MOVE | 目标 ≤ `@export range` 且冷却到 `data.tp_cd == 0` | `e.teleport(可达随机点 ≤ range)`，`data.tp_cd = @export cooldown` | 末影人（受击 / 被看）/ 嘎枝（夜间） |
| 15 | `Split` | — | `data.size > 1` 且 `e.health <= 0`（由 `entity_died` 事件触发，goal 只做 `can_start` 检查 + VanillaPack 回调 spawn） | 无 tick | 史莱姆 |
| 16 | `Swell` | MOVE | 目标 ≤ `rule("creeper_trigger_dist")` 且 `can_see` | `data.fuse += 1`；`visual.scale = lerp(1, swell_scale, fuse / fuse_ticks)`；`fuse ≥ fuse_ticks` → **`Mc.world.explode(e.global_position, rule("creeper_power"))`**（W8-02 提供；本票调到即报错忽略）+ `e.despawn(true)`；目标丢失 → `fuse −= 1` | 苦力怕 |
| 17 | `Ram` | MOVE | 目标 ≤ 8 格、冷却到 | `launch(朝目标 × speed)`，命中后冷却 | 山羊 W9–10；实现 + 单测 |
| 18 | `Climb` | JUMP | 恒 false（stub，记偏差"爬墙 M3"） | — | 蜘蛛（M1 地面走） |
| 19 | `LeapAtTarget` | JUMP+MOVE | 目标 ≤ `rule("spider_leap_dist")` 且冷却到且 `is_on_floor` | `launch(朝目标 + up × 0.4)`（入 rule `leap_vertical`），`data.leap_cd = cooldown` | 蜘蛛 |
| 20a | `NearestAttackableTarget` | 0（目标） | 玩家存活、≤ follow_range、`can_see`；`@export requires_darkness` 真 → `can_see` 改查 `Mc.world.get_sky_light(e) <= rule("spider_hostile_sky_light")`（11） | 无 tick；`start` → `e.data.target = 玩家`，`stop` → 清 | 全部敌对 |
| 20b | `HurtByTarget` | 0（目标） | `data.hurt_by != null` 且存活 | `start` → `e.data.target = hurt_by`；`can_continue` 目标死 → false | 全部敌对（末影人 `is_anger_triggered` 同） |
| 20c | `RestrictSun` | MOVE | 恒 false（stub，"找阴影 M3"） | — | 僵尸族 / 骷髅族 |

   共 **23 个文件**（20 种 + 3 个目标类拆分；`spec "约 20 种"` 口径内）。VanillaPack 在 `_setup` 订阅 `entity_hurt` 事件：`e.data.hurt_by = source.attacker`（引擎 `hurt` 信号载荷 `(entity, amount)` 无 source ⇒ 改订阅总线 `entity_hurt [entity, amount, source]`，API §3.10 已定义）。
2. **rule 键**（本票 6，入 `_DEFAULTS` 零包缺省不触发）：`wander_interval` 120 · `wander_dist` 10 · `look_distance` 8 · `panic_speed_mult` 1.5 · `follow_speed_mult` 1.0 · `spider_hostile_sky_light` 11 · `leap_vertical` 0.4。goal 内**不写**任何原版数字（10 格距离保持 = `@export min_dist := 10.0` 是**数据缺省**，`packs/` 不受 T3 扫，但 §4 3 要求缺省也读 rule ⇒ `min_dist` 读 `rule("ranged_keep_dist")`，本票加第 7 键）。
3. **烘焙** `godot/tools/bake-vanilla-goals.mjs`：读 `.cache/bedrock-samples/behavior_pack/entities/<id>.entity.json` → `components` / `component_groups` 中 `minecraft:behavior.*`（`priority` 整数）→ 映射表 `BEHAVIOR_MAP`（`melee_attack → MeleeAttack`、`ranged_attack → RangedAttack`、`random_stroll → RandomStroll`、`look_at_player → LookAtPlayer`、`random_look_around → RandomLookAround`、`float → Float`、`hurt_by_target → HurtByTarget`、`nearest_attackable_target → NearestAttackableTarget`、`avoid_mob_type → Avoid`、`swell → Swell`、`leap_at_target → LeapAtTarget`、`teleport → Teleport`…未映射的记 `unmapped`）→ 输出 `packs/vanilla/goals/fragments/<id>.json`：`[{goal: "MeleeAttack", priority: 2, params: {…}}, …]`；合并 `docs/mc-base/facts/goal-priorities.md`：每 def 一行"bedrock 优先级 | 表3 §2 对照 | 偏差"。**表3 §2 的 Java 优先级只在 bedrock 缺该 behavior 时作回退**（回退项标 `source: yarn-table3`）。
4. **`.tres` 片段 → def**：W8-01/02 把 `fragments/<id>.json` 手工落进 `entities/<id>.tres` 的 `goals`（子资源 `ExtResource` 指向 `goals/melee_attack.gd` + `params` 作 `@export`）；本票产出 `tools/apply-goal-fragments.mjs` 把 JSON 片段渲染成 `.tres` 文本块（打印到 stdout，供 W8 票粘贴——**不直接写 `.tres`**，避免与 W8-01 的 def 主体冲突）。
5. **T2 合规**：goal 文件内禁 `move_and_slide` / `.velocity =` / `.position =` / `global_position =`（`can_see(t.global_position)` **读**合法；写 `_wish` / `_look_target` 是 `McEntity` 的 `_` 内部属性——**T2 的 `\.position\s*=` 正则不匹配 `_wish`，但 T8 棘轮禁 `packs/**` 调 `Mc.xxx._`**：goal 调 `e._set_wish()` 会被 T8 拦 ⇒ **裁决：goal 只用 `nav_to / stop_nav / launch / teleport / play_anim / damage(目标) / knockback / data`**，`_wish` / `_look_target` 由 `nav_to` 与 **新公开方法？否**——`LookAtPlayer` 写看向改走 **`e.data["look_at"] = Vector3`**（引擎 `_integrate` 读 `data.look_at` 做 `look_at`，每刻清），`Float` 的上浮走 `data["wish_y"] = 1.0`；零新成员）。

## 验收
1. `npm test`：T1 不变（M 178）；T2 vanilla 零命中（goal 文件尤其）；T3 绿（goal 不在扫描范围，但 `_DEFAULTS` 新键缺省非原版）。
2. `GUT(unit/test_goal_library.gd)`（夹具：vanilla 包、平地、玩家 8 格、每种 goal 单独 `add_goal` 到 `Mc.entities.spawn(&"minecraft:zombie")`——def 由本票先落最小 `entities/zombie.tres`（HP 20 / 0.23 / (0.6,1.95) / goals 空）供测试，W8-01 补全）：
   ① `MeleeAttack`：`data.target = 玩家` → 20 tick 内 `nav_finished(true)` 且玩家 `health 20 → 17`；玩家移到 40 格 → `can_start` false。
   ② `RangedAttack`：目标 15 格 → 实体停在 10 ± 1 格；每 `20 / mob_attack_speed` tick 发 1 箭（`entity_spawned` 计数 2 次 / 60 tick），箭 `data.owner == e`、`velocity` 方向 ≈ 眼→目标。
   ③ `Panic`：`data.hurt_by = 玩家` → `_wish` 方向与玩家→实体同向（远离）；速度 = `move_speed × 1.5`。
   ④ `Tempt`：玩家手持 `minecraft:wheat` → `nav_to(玩家)`；空手 → `can_start` false。
   ⑤ `RandomStroll`：种子相同两次 spawn，100 tick 内 `start` 时刻相同（`e.rng` 确定性）；`nav_finished` 后 `_wish == 0`。
   ⑥ `LookAtPlayer`：玩家 8 格 → `data.look_at == 玩家眼位`；16 格 → 不写；**不写 `_wish`**（MOVE 位未声明 ⇒ 与 Wander 并行不冲突，选择器断言两者同刻 running）。
   ⑦ `Avoid` / `Swim` / `Ram`：各 1 例（替身实体 / `edit` 造水池 / `launch` 计数）。
   ⑧ `Float`：脚格 `is_fluid` → `data.wish_y == 1.0`。
   ⑨ `Fly`：`physics_kind = flyer` def → `_wish3d` 非零且 y 分量 ≠ 0。
   ⑩ `Teleport`：`data.tp_cd = 0` + 目标 ≤ range → `teleport` 后距目标 ≤ range 且 `tp_cd == 40`；冷却内 `can_start` false。
   ⑪ `Swell`：玩家 3 格 → 30 tick 后 `data.fuse == 30` 且 `visual.scale.x == 2.0`（`explode` 未实现时 push_error 一次、实体 `despawn`）；第 15 tick 移走 → `fuse` 递减到 0、`stop`。
   ⑫ `LeapAtTarget`：目标 4 格 + `is_on_floor` → `launch` 后 `velocity.y > 0` 且水平朝目标；`leap_cd == 40`。
   ⑬ `NearestAttackableTarget`：`controls == 0`；`start` → `data.target == 玩家`；`requires_darkness` 真 + 白天天光 15 → `can_start` false、夜 → true。
   ⑭ `HurtByTarget`：`entity_hurt` 事件（attacker = 玩家）→ `data.hurt_by == 玩家` → `start` → `data.target == 玩家`；玩家 `health = 0` → `can_continue` false。
   ⑮ `Climb` / `RestrictSun`：`can_start` 恒 false（stub，断言 + 偏差记录）。
3. `NODE(bake-vanilla-goals.mjs --verify)`：14 敌对各出 `fragments/<id>.json`；`zombie` 片段含 `NearestAttackableTarget p=2`、`HurtByTarget p=1`、`MeleeAttack p=2`、`RandomStroll`、`LookAtPlayer`；`creeper` 含 `Swell`；`skeleton` 含 `RangedAttack`；`unmapped` 列表写进 `facts/goal-priorities.md`。
4. 票尾 `## 实测记录`：20 种用例数、bedrock 优先级与表3 §2 的差异条数、T8 拦截事件（若有）。

## 不要做
- 不改 `mc_engine/**`（`explode` 归 W8-02；`entity_hurt` 事件已定义）；不加公开成员；goal 不调 `e._xxx`（T8）。
- 不手抄优先级（必须从 bedrock 烘）；不写 Molang；不做被动生物 goal 参数（Tempt 物品表 W9–10）。
- 不在本票落 14 种完整 def（只落 `zombie.tres` 最小版供测试，W8-01/02 补全）。
- 不用 `Timer` / `await` / 全局 `randi`（计时用 `data.*_cd` 每 tick 递减）。

## 提示
- goal 冷却统一模式：`start` 里 `e.data[&"cd_<类名>"] = rule(...)`；`tick` 里 `> 0 → −= 1`；`can_start` 查 `== 0`。
- `_wish` / `_look_target` / `_wish3d` 引擎每刻清零（W7-02 契约 4），goal 必须每 tick 重写；`nav_to` 是"设路径"，每 tick 取路点自动写 `_wish`，不必每 tick 调。
- 测试里 `e.data.target = 玩家` 直接注入目标比跑 `NearestAttackableTarget` 快；目标类 goal 单测单独跑。
- `Mc.entities.spawn(&"minecraft:arrow", pos, {owner: e, damage: …})`——arrow def 由 W8-01 落；本票测试先用 `mc:item` 替身断言 `launch` 方向，或本票落最小 `entities/arrow.tres`（kind projectile / ballistic / hitbox 0.5）供 W8-01 补全——**选后者**（W7-02 的 ballistic 分支尚未实装 ⇒ 测试只断言 spawn + `velocity` 方向）。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
（实现者填：用例数、优先级差异、偏差、未决，≤ 15 行）

- 2026-12-05（实现期，W7-03 独占 Godot，未跑 GUT）：`npm run test:fast` 37 pass / 1 skip（gdlint 不在 PATH）/ 0 fail——T1 M 178 不变、T2 vanilla 零命中、T3 绿、T8 基线未上升、模块头全过。
- 落盘：`packs/vanilla/goals/` 22 个 goal 类 + rule_util.gd + goal_registry.json + fragments/14 json；`tools/bake-vanilla-goals.mjs --verify` OK（14/14）；`tools/apply-goal-fragments.mjs` 渲染 stdout OK；`entities/zombie.tres`（HP 20 / 0.23 / (0.6,1.95) / goals 空）+ `arrow.tres`（projectile / ballistic / 0.5）；`rules.json` goal 参数段 10 键；GUT 用例 4 文件（move 9 / combat 8 / look 4 / target 3 = 24 用例）。
- 优先级差异：zombie MeleeAttack bedrock `melee_box_attack` **p=4**（票验收 3 写 p=2 为旧口径，bedrock 唯一落值源 → 落 4，已记 facts/goal-priorities.md）；RandomStroll/Look/RandomLook 与表3 §2 差 +4/+4/+5；`creaking` bedrock main 无 behavior.*（R11，记偏差）；spider bedrock 无 melee/leap（M1 用 class 缺省 + W8-02 对照）。
- 引擎缺口（上报 lead，未改 mc_entity/mc_goal）：① `_integrate` 未读 `data.look_at` / `data.wish_y`，flyer 分支读 `_wish` 不读 `data.wish3d`——goal 按契约 5 裁决只写 data 键，接通需 W7-02 增量；② goal 无速度倍率通道（Panic/Tempt/Stroll 写 `data["speed_mult"]` 待引擎读）；③ `launch` 冲量同刻被 `_integrate` 覆写（⑫⑦ 用例改直调 goal.start 后断言 velocity）；④ `entity_hurt` 事件已登记名表但引擎未发射、vanilla_pack 未订阅 hurt_by（⑭ 用 data 注入，W8 接线）；⑤ `McWorld.explode` 未实装（Swell 走 `has_method` 分支 push_error 一次）。
- 未决：rule 缺省键（wander_interval 等 10 键）只落了 rules.json；`_DEFAULTS`（rule_defaults.gd）属引擎写域未同步——零包走 @export 数据缺省，需 lead 决定归票。
- 待办：lead 通知 Godot 窗口后跑 `npm run test:gut`（test_goals_* 24 用例）与 `npm run test:engine`，结果补记本节。

## 最终段（收口，2026-12-06，lead 授权改 mc_entity 四项；`explode` 留 W8-02）

- 引擎缺口处置（`mc_entity.gd`）：① `data.look_at / wish_y / wish3d` 通道——`_integrate` 读 `wish3d`（flyer）/ `wish_y`（character 水中上浮 `maxf`）、`_apply_look_at` 每刻消费 `look_at` 后清；② `speed_mult` 通道——`_speed_mult()` 进积分（非法值回 1、负值钳 0）；③ `launch` 冲量——mob 走 `_impulse` 缓冲，`_integrate` 合并 `(_v + _impulse) × 20` 后清零，不再被 `_v` 覆写；④ `entity_hurt`——`damage()` 发射 `[entity, amount, source.attacker]`，VanillaPack `_setup` 订阅写 `data.hurt_by`（attacker 非存活 Node3D / 自伤不写）；⑤ `explode` 未动（Swell 走 `has_method` 分支）。
- T3 红项：`mc_entity.gd:182` `0.0` = speed_mult 下界钳、`:192` `0.01` = look_at 退化水平距判据——皆结构常量，登记 `t3_numbers.json` file_allow 并写理由（非玩法数值，不入 rule）。
- `rule_defaults.gd` `_DEFAULTS` 补 W7-04 goal 参数段 10 键（零包缺省 0 / 中性 1，非原版数；goal 实际经 `rule_util` 读钩子）——清票内"未决"。
- 用例：`test_goals_*` 25（move 9 / combat 8 / look 4 / target 4，新增 `test_hurt_event` 走真实事件 + 订阅；Panic 增"水平速度 = move_speed × speed_mult × 20"积分断言；Leap 增"过 `_integrate` 后 `velocity.y > 0`"断言）。
- GUT `test_food_eat` 间歇红定性：**非隔离污染、非 W7-03/04 回归**，是测试自身刻相位缺陷——套件 240 tps 提速下 `McPlayer._f` 每 3 物理帧独立计刻，按帧数（×3）或按 `McClock` 等都与玩家刻差 ±1（表现：31 刻得 14 / 松手未取消 / 基线 0.494 骑 `> 0.5` 阈值）；改 `_ticks` 以玩家刻为准（等 `_f` 离 0 再回 0，240 帧超时保护），阈值按 tps 折算。单跑 6/6 绿。
- 验收：`npm run test:engine` 连续两次全绿——**229.2 s / 229.9 s**（39 项：38 pass / 1 skip = gdlint 不在 PATH；GUT 367 用例 0 失败 56/56 套件；T1 M 178、T2 零命中、T3 绿、T8 = 48 基线不升）。未提交；`addons/` 未动。
