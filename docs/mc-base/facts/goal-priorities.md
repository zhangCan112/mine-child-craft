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

# ===== W9-01 被动段（bake --ids）=====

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

## llama
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- HurtByTarget p=1（bedrock hurt_by_target）| 表3 §2 对照 1 | 一致
- NearestAttackableTarget p=2（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 一致
- Panic p=4（bedrock panic）| 表3 §2 对照 — | 一致
- Tempt p=6（bedrock tempt）| 表3 §2 对照 — | 一致
- RandomStroll p=7（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 4
- LookAtPlayer p=8（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 4
- RandomLookAround p=9（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 5
- unmapped: run_around_like_crazy p=1（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: mount_pathing p=1（无 BEHAVIOR_MAP 项，W8 票决定落法）

## polar_bear
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- Panic p=1（bedrock panic）| 表3 §2 对照 — | 一致
- HurtByTarget p=2（bedrock hurt_by_target）| 表3 §2 对照 1 | 偏差 1
- RandomStroll p=5（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 2
- LookAtPlayer p=6（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 2
- RandomLookAround p=7（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 3

## goat
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- Panic p=1（bedrock panic）| 表3 §2 对照 — | 一致
- Tempt p=4（bedrock tempt）| 表3 §2 对照 — | 一致
- NearestAttackableTarget p=6（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 偏差 4
- RandomStroll p=9（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 6
- LookAtPlayer p=10（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 6
- RandomLookAround p=11（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 7
- unmapped: jump_to_block p=8（无 BEHAVIOR_MAP 项，W8 票决定落法）

## panda
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- HurtByTarget p=1（bedrock hurt_by_target）| 表3 §2 对照 1 | 一致
- Panic p=1（bedrock panic）| 表3 §2 对照 — | 一致
- Breed p=3（bedrock breed）| 表3 §2 对照 — | 一致
- Tempt p=4（bedrock tempt）| 表3 §2 对照 — | 一致
- LookAtPlayer p=8（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 4
- RandomLookAround p=9（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 5
- RandomStroll p=14（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 11
- unmapped: random_sitting p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: snacking p=2（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: mount_pathing p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）

## armadillo
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- Panic p=1（bedrock panic）| 表3 §2 对照 — | 一致

## ocelot
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- NearestAttackableTarget p=1（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 偏差 -1
- Panic p=1（bedrock panic）| 表3 §2 对照 — | 一致
- LeapAtTarget p=3（bedrock leap_at_target）| 表3 §2 对照 — | 一致
- RandomStroll p=8（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 5
- LookAtPlayer p=9（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 5
- unmapped: mount_pathing p=1（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: ocelotattack p=4（无 BEHAVIOR_MAP 项，W8 票决定落法）

## parrot
- Float p=1（bedrock float）| 表3 §2 对照 0 | 偏差 1
- Panic p=1（bedrock panic）| 表3 §2 对照 — | 一致

## horse
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- Panic p=3（bedrock panic）| 表3 §2 对照 — | 一致
- Tempt p=5（bedrock tempt）| 表3 §2 对照 — | 一致
- RandomStroll p=6（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 3
- LookAtPlayer p=7（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 3
- RandomLookAround p=8（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 4

## donkey
- Float p=0（bedrock float）| 表3 §2 对照 0 | 一致
- Panic p=1（bedrock panic）| 表3 §2 对照 — | 一致
- Tempt p=5（bedrock tempt）| 表3 §2 对照 — | 一致
- RandomStroll p=6（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 3
- LookAtPlayer p=7（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 3
- RandomLookAround p=8（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 4

## frog
- Panic p=1（bedrock panic）| 表3 §2 对照 — | 一致
- Breed p=4（bedrock breed）| 表3 §2 对照 — | 一致
- Tempt p=5（bedrock tempt）| 表3 §2 对照 — | 一致
- NearestAttackableTarget p=8（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 偏差 6
- RandomStroll p=11（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 8
- LookAtPlayer p=12（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 8
- unmapped: croak p=9（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: eat_mob p=7（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: jump_to_block p=10（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: move_to_land p=6（无 BEHAVIOR_MAP 项，W8 票决定落法）

## bee
- Tempt p=5（bedrock tempt）| 表3 §2 对照 — | 一致
- Float p=19（bedrock float）| 表3 §2 对照 0 | 偏差 19
- unmapped: move_towards_home_restriction p=9（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: random_hover p=12（无 BEHAVIOR_MAP 项，W8 票决定落法）

## cod
- entity.json 缺失（R11：bedrock main 无该实体，记偏差）

## salmon
- Avoid p=1（bedrock avoid_mob_type）| 表3 §2 对照 — | 一致
- Swim p=3（bedrock random_swim）| 表3 §2 对照 — | 一致
- Swim p=4（bedrock swim_wander）| 表3 §2 对照 — | 一致
- unmapped: swim_idle p=5（无 BEHAVIOR_MAP 项，W8 票决定落法）

## tropical_fish
- entity.json 缺失（R11：bedrock main 无该实体，记偏差）

## pufferfish
- Avoid p=1（bedrock avoid_mob_type）| 表3 §2 对照 — | 一致
- Swim p=3（bedrock random_swim）| 表3 §2 对照 — | 一致
- Swim p=5（bedrock swim_wander）| 表3 §2 对照 — | 一致

## squid
- Panic p=2（bedrock squid_flee）| 表3 §2 对照 — | 一致
- unmapped: squid_dive p=2（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: squid_idle p=2（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: squid_move_away_from_ground p=1（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: squid_out_of_water p=2（无 BEHAVIOR_MAP 项，W8 票决定落法）

## dolphin
- HurtByTarget p=1（bedrock hurt_by_target）| 表3 §2 对照 1 | 一致
- Avoid p=2（bedrock avoid_mob_type）| 表3 §2 对照 — | 一致
- Swim p=5（bedrock random_swim）| 表3 §2 对照 — | 一致
- RandomLookAround p=7（bedrock random_look_around）| 表3 §2 对照 4 | 偏差 3
- unmapped: swim_up_for_breath p=1（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: swim_with_entity p=4（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: random_breach p=6（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: find_underwater_treasure p=2（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: move_to_water p=1（无 BEHAVIOR_MAP 项，W8 票决定落法）

## turtle
- Panic p=0（bedrock panic）| 表3 §2 对照 — | 一致
- HurtByTarget p=1（bedrock hurt_by_target）| 表3 §2 对照 1 | 一致
- Tempt p=3（bedrock tempt）| 表3 §2 对照 — | 一致
- Swim p=7（bedrock random_swim）| 表3 §2 对照 — | 一致
- LookAtPlayer p=8（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 4
- unmapped: move_to_water p=4（无 BEHAVIOR_MAP 项，W8 票决定落法）

## axolotl
- Tempt p=2（bedrock tempt）| 表3 §2 对照 — | 一致
- NearestAttackableTarget p=3（bedrock nearest_attackable_target）| 表3 §2 对照 2 | 偏差 1
- MeleeAttack p=4（bedrock melee_box_attack）| 表3 §2 对照 — | 一致
- Swim p=8（bedrock random_swim）| 表3 §2 对照 — | 一致
- RandomStroll p=9（bedrock random_stroll）| 表3 §2 对照 3 | 偏差 6
- LookAtPlayer p=10（bedrock look_at_player）| 表3 §2 对照 4 | 偏差 6
- unmapped: play_dead p=0（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: move_to_water p=6（无 BEHAVIOR_MAP 项，W8 票决定落法）
- unmapped: swim_idle p=7（无 BEHAVIOR_MAP 项，W8 票决定落法）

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
- llama: run_around_like_crazy p=1
- llama: mount_pathing p=1
- goat: jump_to_block p=8
- panda: random_sitting p=5
- panda: snacking p=2
- panda: mount_pathing p=5
- ocelot: mount_pathing p=1
- ocelot: ocelotattack p=4
- frog: croak p=9
- frog: eat_mob p=7
- frog: jump_to_block p=10
- frog: move_to_land p=6
- bee: move_towards_home_restriction p=9
- bee: random_hover p=12
- cod: <entity.json 缺失>
- salmon: swim_idle p=5
- tropical_fish: <entity.json 缺失>
- squid: squid_dive p=2
- squid: squid_idle p=2
- squid: squid_move_away_from_ground p=1
- squid: squid_out_of_water p=2
- dolphin: swim_up_for_breath p=1
- dolphin: swim_with_entity p=4
- dolphin: random_breach p=6
- dolphin: find_underwater_treasure p=2
- dolphin: move_to_water p=1
- turtle: move_to_water p=4
- axolotl: play_dead p=0
- axolotl: move_to_water p=6
- axolotl: swim_idle p=7
