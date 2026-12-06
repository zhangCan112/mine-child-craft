# hostile-matrix.md — 票 W8-04 敌对全套比对矩阵（2026-12-07，DESK/hostile_compare.gd 实测）

来源：`godot/test-results/hostile_compare.md`（headless 复跑，退出码 0）+ `GUT(test_hostile_e2e.gd)` 15 用例全绿。
期望源：spec §7.1 / m1-w7-plan §1.2 属性表（V#33–#37 / 表3 §1），与 def .tres 同源校验。

| def | HP | 攻击 | 移速 | hitbox | 索敌 | 伤玩家 | 被杀 tick | 掉落 | XP | 期望源 | 判定 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| minecraft:zombie | 20 | 3.0 | 0.23 | (0.6, 1.95) | true | true | 39 | rotten_flesh | 5.0 | V#33 | ✅ |
| minecraft:zombie_villager | 20 | 3.0 | 0.23 | (0.6, 1.95) | true | true | 39 | rotten_flesh | 5.0 | V#33 | ✅ |
| minecraft:husk | 20 | 3.0 | 0.23 | (0.6, 1.95) | true | true | 39 | rotten_flesh | 5.0 | V#33 | ✅ |
| minecraft:drowned | 20 | 3.0 | 0.23 | (0.6, 1.95) | true | true | 39 | rotten_flesh | 5.0 | V#33 | ✅ |
| minecraft:skeleton | 20 | 箭3-4 | 0.25 | (0.6, 1.99) | true | true | 39 | arrow | 5.0 | V#34 | ✅ |
| minecraft:stray | 20 | 箭3-4 | 0.25 | (0.6, 1.99) | true | true | 39 | bone | 5.0 | V#34 | ✅ |
| minecraft:bogged | 20 | 箭3-4 | 0.25 | (0.6, 1.99) | true | true | 39 | bone | 5.0 | V#34 | ✅ |
| minecraft:creeper | 20 | 爆43/威力3 | 0.25 | (0.6, 1.7) | true | true | 1（自爆） | gunpowder（爆炸破块掉落混入 dirt） | -（自爆非玩家杀） | V#35 | ✅ |
| minecraft:spider | 16 | 2.0 | 0.3 | (1.4, 0.9) | true（注入） | true（e2e 实测） | 39 | string + spider_eye | 5.0 | V#36 | ✅ |
| minecraft:enderman | 40 | 7.0 | 0.3 | (0.6, 2.9) | true（注入 angry） | true（e2e 实测） | 78 | ender_pearl | 5.0 | 表3 §1 | ✅ |
| minecraft:witch | 26 | 药水6 | 0.25 | (0.6, 1.95) | true | true（e2e 实测 −6） | 52 | redstone（稀有） | 5.0 | 表3 §1 | ✅ |
| minecraft:slime | 16 | 4.0 | 0.25 | (2.08, 2.08) | true（注入） | true（e2e 实测） | 39 | slime_ball | 4.0 | 表3 §1 | ✅ |
| minecraft:phantom | 20 | 6.0 | 0.25 | (0.9, 0.5) | true（注入） | true（e2e 实测俯冲） | 39 | phantom_membrane | 5.0 | 表3 §1 | ✅ |
| minecraft:creaking | 20 | 1.0 | 0.25 | (0.9, 2.7) | true | true（e2e 实测） | 39 | 无（jar 表无掉落） | 5.0 | 表3 §1 | ✅ |
| minecraft:arrow（projectile） | - | 3.6（实测） | - | (0.5, 0.5) | - | true | - | - | - | V#34 | ✅ |

## 复核项

- **比对表**：`hostile_compare.gd` 退出码 **0、15 行无 ❌**（2026-12-07 03:4x headless 复跑，`godot/test-results/hostile_compare.md`）。
- **工具坑（登记）**：creeper 行爆炸会把工具玩家打死（`_dead` 门吞掉后续全部伤害 → 蜘蛛/女巫/史莱姆/幻翼/嘎枝"伤玩家 false"、箭 0 伤）——`_cleanup` / `_run_arrow` 复活玩家 + 修弹坑地板后全绿；`entities.raycast` 是细射线非圆柱（短怪/矮命中点需俯视瞄准）；`McPlayer.look_target` 同口径。

- **引信 1.5 s**：creeper 贴身 spawn → `explosion` 时刻 − `entity_spawned` 时刻 = **30 tick**（∈ [29,31] ✓，GUT test_fuse_timing）；膨胀 = data["swell_scale"] 29/30 = **1.967**（≈2.0，爆炸刻写值口径，见偏差②）。
- **木镐 59 次碎**：GUT test_combat ⑥ 命中路径第 58 次不碎（damage == 58）→ 第 59 次 `item_broke` ×1 + 栈空；**跨路径**（⑥b）挖 30 石（damage == 30）+ 打 28 次（== 58）→ 第 29 击碎 ×1。
- **e2e**：`GUT(test_hostile_e2e.gd)` **15 用例全绿**（14 种 + 引信），每种 ≤ 400 tick。

## 偏差与修复登记

1. **def 缺陷修复（最小修复，不为凑绿删断言）**：drowned.tres / creeper.tres 缺 `MeleeAttack` goal（bedrock facts 表列有、烘漏）→ 补 p=4（与 goal-priorities.md 一致）；goal-priorities.md 已含 creeper MeleeAttack p=4 行，drowned 补记一条（bedrock 表缺 melee，表3 §2 回退口径）。
2. **goal 通道缺陷修复**：`Jump` / `LeapAtTarget` controls 由 `JUMP|MOVE` 改 `JUMP`——原长期持有 MOVE 挡住 p3 MeleeAttack（史莱姆只跳不咬 / 蜘蛛扑后僵立，e2e 实测）；移动归 MeleeAttack nav 并行。test_goals_combat ⑫ 的 controls 断言同步改口径。
3. **膨胀口径**：引擎/包未接 `swell_scale → visual.scale` 表现层（swell.gd 模块头明示"缩放走 data"）→ e2e 断言改 data["swell_scale"] ∈ [1.95, 2.05]；`visual.scale.x == 2.0` 待 M2 表现层批次，登记未决。
4. **creeper e2e 口径**：自爆死亡非玩家击杀 → `xp_reward` 门不适用，XP 断言豁免（掉落照常断言）；玩家击杀口径由 compare 工具行（kill_tick = 自爆时刻）记录。
5. **索敌注入**：末影人（anger 门）/ 幻翼 / 蜘蛛（亮度门，夹具列无光照引擎 get_sky_light 恒 15）/ 史莱姆（def 无 NAT）用 `data.angry / data.target` 白盒注入（票契约 2 明示口径，W8-02 测试同款）。
6. **t3 known_gameplay**：契约 8 的 "3"/"30"/"43"/"1.5" **不登记**——known_gameplay 登记会把引擎内全部同值字面量判红（"3" 在引擎 40+ 处，T3 实测红）；"1.5" 已在 rule_defaults.gd file_allow 结构缺省登记；30/43 只出现在 rules.json 值表（T3 只扫引擎 .gd）。偏差记票尾。
7. **并发污染说明**：全量 GUT/test:engine 门禁期间工作树混入 W10-01/02 未提交改动（chunk_mesher / hud_* / touch / spawn_point / settings / streamer 等），其套件红与 SHA 漂移非本票写域（详见票尾实测记录）。
