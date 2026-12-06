# goal-priorities.md — bedrock 优先级复核表（R16 / 票 W7-04 契约 3）

> 唯一落值源 = bedrock-samples `behavior_pack/entities/<id>.json`（脚本烘、不手抄，R2）；
> 表3 §2（mc-canonical-behaviors-3 §2 通用怪模板）只在 bedrock 缺该 behavior 时作回退（标 `source: yarn-table3`）。

## zombie
- HurtByTarget p=1（bedrock hurt_by_target）| 表3 §2 对照 1 | 一致
- NearestAttackableTarget p=2（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 一致
- MeleeAttack p=4（bedrock melee_box_attack）| 表3 §2 对照 — | 一致
- RandomStroll p=7（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 4
- LookAtPlayer p=8（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 4
- RandomLookAround p=9（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 5
- unmapped: equip_item p=2（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: pickup_items p=6（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: stomp_turtle_egg p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）

## husk
- HurtByTarget p=1（bedrock hurt_by_target）| 表3 §2 对照 1 | 一致
- NearestAttackableTarget p=2（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 一致
- MeleeAttack p=4（bedrock melee_box_attack）| 表3 §2 对照 — | 一致
- RandomStroll p=7（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 4
- LookAtPlayer p=8（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 4
- RandomLookAround p=9（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 5
- unmapped: equip_item p=2（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: pickup_items p=6（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: stomp_turtle_egg p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）

## drowned
- HurtByTarget p=1（bedrock hurt_by_target）| 表3 §2 对照 1 | 一致
- NearestAttackableTarget p=2（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 一致
- RestrictSun p=2（bedrock flee_sun）| 表3 §2 对照 — | 一致
- MeleeAttack p=4（票 W8-04 缺陷修复补落：bedrock 行为表缺 attack 项，表3 §2 回退口径——原 .tres 烘漏致溺尸不咬）| 表3 §2 对照 — | 回退
- RandomStroll p=7（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 4
- LookAtPlayer p=8（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 4
- RandomLookAround p=9（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 5
- unmapped: equip_item p=3（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: pickup_items p=6（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: stomp_turtle_egg p=4（无 BEHAVIOR_MAP 项，W8 票决定落法）

## zombie_villager
- HurtByTarget p=1（bedrock hurt_by_target）| 表3 §2 对照 1 | 一致
- NearestAttackableTarget p=2（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 一致
- MeleeAttack p=6（bedrock melee_box_attack）| 表3 §2 对照 — | 一致
- RandomStroll p=9（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 6
- LookAtPlayer p=10（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 6
- RandomLookAround p=11（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 7
- unmapped: equip_item p=3（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: pickup_items p=8（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: stomp_turtle_egg p=4（无 BEHAVIOR_MAP 项，W8 票决定落法）

## skeleton
- RangedAttack p=0（bedrock ranged_attack）| 表3 §2 对照 — | 一致
- HurtByTarget p=1（bedrock hurt_by_target）| 表3 §2 对照 1 | 一致
- NearestAttackableTarget p=2（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 一致
- RestrictSun p=2（bedrock flee_sun）| 表3 §2 对照 — | 一致
- Avoid p=4（bedrock avoid_mob_type）| 表3 §2 对照 — | 一致
- RandomStroll p=6（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 3
- LookAtPlayer p=7（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 3
- RandomLookAround p=8（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 4
- unmapped: equip_item p=3（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: pickup_items p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）

## stray
- RangedAttack p=0（bedrock ranged_attack）| 表3 §2 对照 — | 一致
- HurtByTarget p=1（bedrock hurt_by_target）| 表3 §2 对照 1 | 一致
- NearestAttackableTarget p=2（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 一致
- RestrictSun p=2（bedrock flee_sun）| 表3 §2 对照 — | 一致
- Avoid p=4（bedrock avoid_mob_type）| 表3 §2 对照 — | 一致
- RandomStroll p=6（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 3
- LookAtPlayer p=7（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 3
- RandomLookAround p=8（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 4
- unmapped: equip_item p=3（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: pickup_items p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）

## bogged
- HurtByTarget p=1（bedrock hurt_by_target）| 表3 §2 对照 1 | 一致
- NearestAttackableTarget p=2（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 一致
- RestrictSun p=2（bedrock flee_sun）| 表3 §2 对照 — | 一致
- Avoid p=4（bedrock avoid_mob_type）| 表3 §2 对照 — | 一致
- RandomStroll p=6（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 3
- LookAtPlayer p=7（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 3
- RandomLookAround p=8（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 4
- unmapped: equip_item p=3（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: pickup_items p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）

## creeper
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- NearestAttackableTarget p=1（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 偏差 -1
- HurtByTarget p=2（bedrock hurt_by_target）| 表3 §2 对照 1 | 偏差 1
- Swell p=2（bedrock swell）| 表3 §2 对照 — | 一致
- Avoid p=3（bedrock avoid_mob_type）| 表3 §2 对照 — | 一致
- MeleeAttack p=4（bedrock melee_attack）| 表3 §2 对照 — | 一致
- RandomStroll p=5（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 2
- LookAtPlayer p=6（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 2
- RandomLookAround p=6（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 2

## spider
- Float p=1（bedrock float）| 表3 §2 对照 0 | 偏差 1
- HurtByTarget p=1（bedrock hurt_by_target）| 表3 §2 对照 1 | 一致
- Avoid p=2（bedrock avoid_mob_type）| 表3 §2 对照 — | 一致
- RandomStroll p=6（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 3
- LookAtPlayer p=7（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 3
- RandomLookAround p=7（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 3
- unmapped: mount_pathing p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）

## enderman
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- HurtByTarget p=3（bedrock hurt_by_target）| 表3 §2 对照 1 | 偏差 2
- NearestAttackableTarget p=5（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 偏差 3
- RandomStroll p=7（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 4
- LookAtPlayer p=8（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 4
- RandomLookAround p=8（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 4
- unmapped: place_block p=10（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: take_block p=11（无 BEHAVIOR_MAP 项，W8 票决定落法）

## witch
- Float p=1（bedrock float）| 表3 §2 对照 0 | 偏差 1
- HurtByTarget p=1（bedrock hurt_by_target）| 表3 §2 对照 1 | 一致
- NearestAttackableTarget p=2（bedrock nearest_prioritized_attackable_target）| 表3 §2 对照 2 | 一致
- RangedAttack p=2（bedrock ranged_attack）| 表3 §2 对照 — | 一致
- RandomStroll p=4（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 1
- LookAtPlayer p=5（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 1
- RandomLookAround p=5（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 1
- unmapped: drink_potion p=1（无 BEHAVIOR_MAP 项，W8 票决定落法）

## slime
- Float p=1（bedrock slime_float）| 表3 §2 对照 0 | 偏差 1
- NearestAttackableTarget p=2（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 一致
- MeleeAttack p=3（bedrock slime_attack）| 表3 §2 对照 — | 一致
- unmapped: slime_keep_on_jumping p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: slime_random_direction p=4（无 BEHAVIOR_MAP 项，W8 票决定落法）

## phantom
- Avoid p=-1（bedrock avoid_mob_type）| 表3 §2 对照 — | 一致
- NearestAttackableTarget p=1（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 偏差 -1
- MeleeAttack p=2（bedrock swoop_attack）| 表3 §2 对照 — | 一致
- Fly p=3（bedrock circle_around_anchor）| 表3 §2 对照 — | 一致

## creaking
- 无 minecraft:behavior.*（1.21.4 新增怪，记偏差）

## unmapped 汇总

- zombie: equip_item p=2
- zombie: pickup_items p=6
- zombie: stomp_turtle_egg p=5
- husk: equip_item p=2
- husk: pickup_items p=6
- husk: stomp_turtle_egg p=5
- drowned: equip_item p=3
- drowned: pickup_items p=6
- drowned: stomp_turtle_egg p=4
- zombie_villager: equip_item p=3
- zombie_villager: pickup_items p=8
- zombie_villager: stomp_turtle_egg p=4
- skeleton: equip_item p=3
- skeleton: pickup_items p=5
- stray: equip_item p=3
- stray: pickup_items p=5
- bogged: equip_item p=3
- bogged: pickup_items p=5
- spider: mount_pathing p=5
- enderman: place_block p=10
- enderman: take_block p=11
- witch: drink_potion p=1
- slime: slime_keep_on_jumping p=5
- slime: slime_random_direction p=4

## 差异注记（票 W8-04 契约 7 定稿）

- **末影人（中立 / 直视激怒）**：bedrock `nearest_attackable_target` 无 Java 的"被直视激怒"门（Java `EnderMan$$checkAnger`）；M1 落法 = `NearestAttackableTarget.can_start` 门控 `data.angry`（玩家视线锥 + can_see 直视 10 tick 置位，受击亦置位）——属行为门控差异，优先级数字照抄 bedrock（p=5），记偏差"Java look-at-player-stays-neutral 机制不在 bedrock 优先级表内"。
- **蜘蛛（亮度 ≤11 敌对）**：bedrock `brightness_filter`（min 0 / max 0.5）挂在 behavior 组上而非独立优先级；M1 落法 = `NearestAttackableTarget.requires_darkness`（`sky_light ≤ rule("spider_hostile_sky_light")` 11，V#36）——同一 p=2 slot 内的门控，不占独立优先级，记偏差"bedrock brightness_filter → M1 requires_darkness 布尔近似"。
- **嘎枝（夜间瞬移近身）**：bedrock `behavior_pack/entities/creaking.entity.json` **无 minecraft:behavior.\***（1.21.4 行为由引擎侧 Creaking 硬编码）；M1 落法 = `Teleport`（夜间 `teleport` 到玩家 ≤ rule("creaking_teleport_range") 24 格内近身）+ `NearestAttackableTarget` / `MeleeAttack` 通用模板（表3 §2 回退，`source: yarn-table3` 口径）——整行无 bedrock 落值，记偏差"bedrock 无 behavior 数据，全表回退表3 §2"。
- **史莱姆 3 def**：bedrock 单 `slime.entity.json`（尺寸 1–4 连续）；M1 拆 3 def（large / medium / small）只为类型化 hitbox / HP / XP——优先级三档同源照抄，非行为差异。

## R16 复核签字（票 W8-04 契约 7）

- 落值源文件：`godot/.cache/bedrock-samples/behavior_pack/entities/{zombie,husk,drowned,zombie_villager,skeleton,stray,bogged,creeper,spider,enderman,witch,slime,phantom,creaking}.entity.json`（commit 记 `packs/vanilla/models/BAKE_MANIFEST.json`）。
- 对照源：mc-canonical-behaviors-3 §2 表3（zombie / skeleton / creeper 三种老版反编译表；其余为通用模板对照，R2 口径）。
- 复核结论：14 种优先级全部脚本烘自 bedrock（`tools/bake-vanilla-goals.mjs`，不手抄）；`NODE(bake-vanilla-goals.mjs --verify)` 通过；冲突仅上列 4 条差异注记，无阻断项。
- 签字：R16 复核通过 · 2026-12-07 · 票 W8-04（实现者）· 复核口径 = spec §7.1 P-01 / R16。

# ===== W9-01 被动段（bake --ids）=====

# goal-priorities.md — bedrock 优先级复核表（R16 / 票 W7-04 契约 3）

> 唯一落值源 = bedrock-samples `behavior_pack/entities/<id>.json`（脚本烘、不手抄，R2）；
> 表3 §2（mc-canonical-behaviors-3 §2 通用怪模板）只在 bedrock 缺该 behavior 时作回退（标 `source: yarn-table3`）。

## cow
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- Panic p=1（bedrock panic）| 表3 §2 对照 — | 一致
- Breed p=3（bedrock breed）| 表3 §2 对照 — | 一致
- Tempt p=4（bedrock tempt）| 表3 §2 对照 — | 一致
- RandomStroll p=6（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 3
- LookAtPlayer p=7（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 3
- RandomLookAround p=9（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 5
- unmapped: mount_pathing p=2（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: follow_parent p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）

## mooshroom
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- Panic p=1（bedrock panic）| 表3 §2 对照 — | 一致
- Breed p=3（bedrock breed）| 表3 §2 对照 — | 一致
- Tempt p=4（bedrock tempt）| 表3 §2 对照 — | 一致
- RandomStroll p=6（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 3
- LookAtPlayer p=7（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 3
- RandomLookAround p=9（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 5
- unmapped: mount_pathing p=2（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: follow_parent p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）

## pig
- Float p=2（bedrock float）| 表3 §2 对照 0 | 偏差 2
- Panic p=3（bedrock panic）| 表3 §2 对照 — | 一致
- Tempt p=5（bedrock tempt）| 表3 §2 对照 — | 一致
- RandomStroll p=7（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 4
- LookAtPlayer p=8（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 4
- RandomLookAround p=9（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 5
- unmapped: mount_pathing p=1（无 BEHAVIOR_MAP 项，W8 票决定落法）

## sheep
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- Panic p=1（bedrock panic）| 表3 §2 对照 — | 一致
- Tempt p=4（bedrock tempt）| 表3 §2 对照 — | 一致
- RandomStroll p=7（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 4
- LookAtPlayer p=8（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 4
- RandomLookAround p=9（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 5
- unmapped: mount_pathing p=2（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: follow_parent p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: eat_block p=6（无 BEHAVIOR_MAP 项，W8 票决定落法）

## chicken
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- Panic p=1（bedrock panic）| 表3 §2 对照 — | 一致
- Tempt p=4（bedrock tempt）| 表3 §2 对照 — | 一致
- RandomStroll p=6（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 3
- LookAtPlayer p=7（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 3
- RandomLookAround p=8（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 4
- unmapped: mount_pathing p=2（无 BEHAVIOR_MAP 项，W8 票决定落法）

## rabbit
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- Panic p=1（bedrock panic）| 表3 §2 对照 — | 一致
- Tempt p=3（bedrock tempt）| 表3 §2 对照 — | 一致
- Avoid p=4（bedrock avoid_mob_type）| 表3 §2 对照 — | 一致
- RandomStroll p=6（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 3
- LookAtPlayer p=11（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 7
- unmapped: raid_garden p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）

## bat
- Fly p=-1（bedrock float_wander）| 表3 §2 对照 — | 一致
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致

## wolf
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- Panic p=2（bedrock panic）| 表3 §2 对照 — | 一致
- HurtByTarget p=3（bedrock hurt_by_target）| 表3 §2 对照 1 | 偏差 2
- LeapAtTarget p=4（bedrock leap_at_target）| 表3 §2 对照 — | 一致
- MeleeAttack p=5（bedrock melee_box_attack）| 表3 §2 对照 — | 一致
- LookAtPlayer p=6（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 2
- RandomStroll p=8（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 5
- unmapped: mount_pathing p=1（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: stay_while_sitting p=3（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: beg p=9（无 BEHAVIOR_MAP 项，W8 票决定落法）

## fox
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- Tempt p=4（bedrock tempt）| 表3 §2 对照 — | 一致
- Avoid p=5（bedrock avoid_mob_type）| 表3 §2 对照 — | 一致
- RandomStroll p=13（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 10
- LookAtPlayer p=14（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 10
- RandomLookAround p=15（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 11
- unmapped: equip_item p=2（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: stalk_and_pounce_on_target p=7（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: pickup_items p=11（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: eat_carried_item p=12（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: random_look_around_and_sit p=12（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: raid_garden p=12（无 BEHAVIOR_MAP 项，W8 票决定落法）

## unmapped 汇总

- cow: mount_pathing p=2
- cow: follow_parent p=5
- mooshroom: mount_pathing p=2
- mooshroom: follow_parent p=5
- pig: mount_pathing p=1
- sheep: mount_pathing p=2
- sheep: follow_parent p=5
- sheep: eat_block p=6
- chicken: mount_pathing p=2
- rabbit: raid_garden p=5
- wolf: mount_pathing p=1
- wolf: stay_while_sitting p=3
- wolf: beg p=9
- fox: equip_item p=2
- fox: stalk_and_pounce_on_target p=7
- fox: pickup_items p=11
- fox: eat_carried_item p=12
- fox: random_look_around_and_sit p=12
- fox: raid_garden p=12
