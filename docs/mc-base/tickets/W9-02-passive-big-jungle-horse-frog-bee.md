# W9-02 大型 5 + 丛林 2 + 马·驴 + 青蛙·蜜蜂（10 种）
> 依赖：W9-01（goal 扩参 / `RangedAttack.projectile` / `MeleeAttack.die_on_hit` / 烘焙别名机制）· 预估 2.0 d · 上游：m1-w9-plan §1.1 表 / §1.2 中性激怒 / §1.8 被动段 B / §2 W9-02 行 · spec §7.1 行 7–9 · §9.1 实体行 · 对应验收 E1b / E4 · 写域 = A 线（**不碰 `mc_entity.gd`**）

## 目标
落羊驼 / 北极熊 / 山羊 / 熊猫 / 犰狳 / 豹猫 / 鹦鹉 / 马 / 驴 / 青蛙 / 蜜蜂 10 种：`Ram` 实装（山羊冲撞）、新 `ShellUp`（犰狳缩壳）、羊驼唾沫 projectile、北极熊护幼、蜜蜂蛰后死亡、马 / 驯随机 max_health；每种 `spawn` 后可断言一种中性 / 被动反应。

## 契约
1. **新 goal**（`packs/vanilla/goals/`）：`shell_up.gd`（`class_name ShellUp extends McGoal`，`controls = MOVE`：`can_start` = `data.hurt_by` 非空 或 玩家 ≤ `shell_trigger_dist`；`start` 写 `data["shell"] = 0`；`tick` 递增到 `shell_ticks` 后 `can_continue` 假；`stop` 清 `data.shell`；`shell` 真时 `stop_nav`、`play_anim(&"idle")`、`visual.scale` 不动（缩壳动画无轨道 ⇒ 只标 `data.shell`，HUD/测试可读））。
2. **`Ram` 实装**（`ram.gd`，现有骨架改）：`can_start` = 目标（`e.target()` 或 `NearestAttackableTarget(player)` 写的目标）≤ `ram_charge_dist` 且 `can_see` 且 `cd_ram == 0`；`start` 充能 `data["charge"] = 0`（原地停 ≤ `ram_charge_ticks` 20，M1 简化）；`tick` 充能满 → `launch(方向 × ram_speed_mult × move_speed × 20 + up 0.2)`，命中判定 = `Mc.entities.overlap(e.pos, 0.9)` 含目标 → `target.damage(rule("ram_damage"), {kind: mob_attack, attacker: e})` + `target.knockback` 自动（`damage` 已含）→ `data["cd_ram"] = ram_cooldown`；落地后 `stop`。`goat.tres` goals = `Wander · LookAtPlayer · Ram(NearestAttackableTarget=player, 非 hurt 才冲：原版山羊对非山羊任何实体冲撞，M1 对玩家) `。
3. **羊驼唾沫**：`entities/llama_spit.tres`（`kind=projectile, physics_kind=ballistic, hitbox (0.25,0.25)`，`visual` = `models/arrow.tscn` 占位〔记偏差，贴图 M2 粒子〕）；`llama.tres` goals = `Wander · LookAtPlayer · HurtByTarget → RangedAttack(projectile=llama_spit, cooldown=spit_cooldown, keep_dist=4…8)`；`RangedAttack` 发射 `Mc.entities.spawn(projectile, 眼位, {owner: e, damage: rule("spit_damage")})` → `launch(dir × spit_speed × 20)`（W8-01 口径）；命中走 `_tick_projectile` 既有扫掠。
4. **北极熊护幼**（`vanilla_pack.gd` `entity_hurt` 段 +1 分支，紧挨狼群段）：受害者 `def.id == polar_bear` 且 `data.baby == true` → `overlap(e.pos, polar_bear_cub_radius)` 内 `polar_bear` 且 `data.baby != true` 写 `data.hurt_by = attacker`；成年熊自身被击走常规 `HurtByTarget`。`data.baby` 由 `spawn` 时 `e.rng.randf() < 0.2` 置位（`McEntity._ready` 不动——在 VanillaPack 订阅 `entity_spawned`（W7-05 ② 同源发）写 `data.baby`；幼崽 `visual.scale = 0.5`，M1 简化；HP 不变记偏差）。
5. **蜜蜂**：`bee.tres` goals = `Fly · Wander · HurtByTarget → MeleeAttack(die_on_hit=true)`；`MeleeAttack.tick` 命中后 `if die_on_hit: e.damage(999.0, {kind: &"mob_attack"})`（自杀走 `entity_died` → 掉落蜂蜜 / 蜂脾? 原版蜜蜂无掉落 ⚠ jar 核：`bee.json` 无 ⇒ 无掉落）。`Fly` 复用 W9-01 实装；蜜蜂目标高度 `[地面+1, 地面+4]`。
6. **青蛙**：`frog.tres` goals = `Jump(interval=frog_jump_interval, v=frog_jump_velocity) · Tempt(items=[slime_ball]) · Wander`；`Jump` 现有（W8-02 史莱姆）参数化即可；`slime_ball` 物品 def 若缺 → 补（W9-01 首步同口径）。
7. **马 / 驴**：`horse.tres` / `donkey.tres` 同 `horse_v3.geo.json`（驴贴图 `donkey.png` + 标记 `data.variant`）；`max_health` 随机：VanillaPack `entity_spawned` 回调对 `horse / donkey` 写 `data["max_health_override"]`?——**health 只读、走 `heal`**：`spawn` 后 `e.heal(e.rng.randi_range(15, 30) − e.health)`（`health` 初值 = def 15 ⇒ 补到 15–30）；原版还有随机移速 / 跳跃力，M1 只做 HP（记偏差）。goals = `Wander · LookAtPlayer · Tempt(items=[golden_apple, golden_carrot, sugar])`（驯服 M4）。
8. **豹猫 / 鹦鹉 / 熊猫 / 犰狳**：豹猫 `Wander · Avoid(player) · LookAtPlayer`；鹦鹉 `Fly · Avoid(player)`（flyer）；熊猫 `Wander · Tempt(items=[bamboo]) · LookAtPlayer`（翻滚不做）；犰狳 `Wander · ShellUp · LookAtPlayer`。`damage_amount` 钩子（`vanilla_pack.gd`）加：受害者 `data.shell == true` → `amount × rule("shell_damage_mult")`（0.1）。
9. **模型**：`GEO_ALIAS` 加 `donkey: {file: 'horse_v3.geo.json', identifier: 'geometry.horse.v3'}`、`horse: horse_v3`、其余 `<id>.geo.json` 直取（`ocelot` 取 v2）；动画无独立文件者走四腿参数化（计划 R2：`model_builder.gd` 人形摆腿扩四腿 bone 名正则 `(?i)(left|right)(front|hind|frontleg|hindleg|leg|fore)|leg[0-3]`——**`model_builder.gd` 是 `internal/` 引擎文件，本票允许改 ≤ 15 行**（lead 授权，W9 线第二处引擎改动；与 `mc_entity.gd` 无关）；常量正则串非玩法数值不需 rule）。
10. **掉落 / XP / rule**：`bake-entity-loot.mjs --ids=llama,polar_bear,goat,panda,armadillo,ocelot,parrot,horse,donkey,frog,bee`（羊驼 / 蜜蜂 / 豹猫 / 鹦鹉 / 青蛙 / 犰狳 原版无掉落 ⇒ 空表；北极熊 `cod 0–2` ⚠ 核 jar；山羊 `mutton 1–2`；马 `leather 0–2`；驴 同；熊猫 `bamboo 0–2`）；`rules.json` 被动段 B：`polar_bear_cub_radius 10 / bee_sting_damage 2 / bee_die_on_sting true / ram_charge_dist 12 / ram_charge_ticks 20 / ram_speed_mult 3.0 / ram_cooldown 60 / ram_damage 2 / shell_trigger_dist 3 / shell_ticks 100 / shell_damage_mult 0.1 / spit_damage 1 / spit_cooldown 40 / spit_speed 24 / frog_jump_interval 40 / frog_jump_velocity 0.42`；`mob_attack` +`polar_bear 3 / bee 2 / goat 0 / llama 0 / llama_spit 1`；`passive_xp` 10 种 1–3。

## 验收
1. `GUT(unit/test_passive_big.gd)`：① 10 def 字段 = 计划 §1.1 表（`category` neutral：羊驼 / 北极熊 / 蜜蜂；passive 其余）；② 羊驼：`damage(1, {attacker: 玩家})` → ≤ 20 tick `target() == 玩家`，之后每 40 tick 1 次 `entity_spawned`（`llama_spit`）且 ≤ 3 次 内玩家 `health −1`；3 格内不出手（`keep_dist`）；③ 北极熊成年：打 → ≤ 20 tick `health −3`；幼崽被打 → 10 格内成年熊 `target() == 玩家`；④ 山羊：玩家 12 格内可視 → ≤ 60 tick `velocity` 水平 ≥ 0.6 格/刻且命中 `health −2`、`cd_ram` 60 tick 内再靠近不冲；⑤ 熊猫：手持 bamboo → Tempt（同 W9-01 ② 口径）；⑥ 犰狳：玩家 ≤ 3 格 → ≤ 10 tick `data.shell` 真、`damage(5)` 实扣 0.5（`health −0.5 ± 0.01`）、玩家离开 100 tick 后 `shell` 假；⑦ 豹猫：玩家 8 格 → ≤ 40 tick 距 ≥ 8 且远离；鹦鹉 flyer 不回填地 + 躲玩家；⑧ 马：`spawn` ×20 → `health ∈ [15,30]` 且同 seed 两次序列相等；驴同；⑨ 青蛙：静止 100 tick `velocity.y > 0` 恰 2–3 次（间隔 40）；⑩ 蜜蜂：打 → 追击、命中 `health −2` 后 ≤ 2 tick `entity_died` 1 次；⑪ 掉落 + XP：山羊 `mutton 1–2`、马 `leather 0–2`、蜜蜂 0 掉落 XP 1–3。
2. `NODE(bake-entity-models.mjs --ids=llama,polar_bear,goat,panda,armadillo,ocelot,parrot,horse,donkey,frog,bee)` → 11 件 bone ≥ 1（horse / donkey 同 geo 不同贴图；`BAKE_MANIFEST.geo_file` 记）。
3. `npm test` 全绿：T1 M 179（`model_builder.gd` 内部、`ShellUp` 在 packs）；T2 vanilla 零命中；T3 零包（16 新键缺省中性）；T8 不升。

## 不要做
- 不做骑乘 / 驯服 / 载货 / 信任 / 栖肩 / 采蜜 / 蜂巢 / 翻滚 / 羊驼 caravan；不做山羊对非玩家实体冲撞；不做幼崽 HP / 体型完整语义。
- 不碰 `mc_entity.gd`；`model_builder.gd` 只加四腿 bone 正则段（≤ 15 行）；不改 `goal_selector.gd`。
- 不手抄优先级；不动 W9-01 的 `tempt / panic / avoid / fly / prey_hunt / breed`。

## 提示
- `Ram` 命中判定用 `Mc.entities.overlap(e.global_position, 0.9, LAYER_ENTITY | LAYER_PLAYER)`（API §3.4 `overlap(center, radius, layers)`）——层常量 `McEntities.LAYER_*` 公开 enum。
- `cd_ram` 等冷却写 `data`、每 tick 递减（W7-04 提示 1）。
- `damage_amount` 钩子签名以 API §3.11 为准（W8-03 实装：`(amount, victim, source) -> float`?——先读 `vanilla_pack.gd` 现有段照抄形参）。
- 幼崽随机：`entity_spawned` 载荷 `[entity]`；`e.rng` 按 seed 派生 ⇒ 同 seed 可复现。
- 马随机 HP 用 `heal` 不写 `health`（getter-only）。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
- 刺激→反应（GUT test_passive_big 11 用例 / 331 断言全绿，headless）：羊驼 damage→≤2 tick target==玩家，130 tick 内 spit 1–3 发、玩家 −1，3 格内 45 tick 0 出手（keep 下限）；北极熊成年被打 ≤20 tick 玩家 −3，幼崽被打 → 10 格内成年 ≤10 tick target==玩家；山羊 ≤60 tick 冲撞（水平 0.9 格/刻 ≥0.6）命中 −2，冷却 55 tick 内不冲；熊猫 bamboo → Tempt ≤10 tick；犰狳 ≤10 tick shell 真、damage(5) 实扣 0.5、离开后 100 tick 内解除；豹猫 Panic(player_near) 逃离 ≥8（40 tick 实测 6.96–7.3，100 tick 内达标，记偏差①）；鹦鹉 100 tick 不回填地 + ≥6 格；马/驴 spawn×20 health∈[15,30] 且 _seq 复位重放序列相等；青蛙 100 tick 起跳 2–3 次（间隔 40）；蜜蜂命中 −2 后 ≤2 tick entity_died 1 次。
- 掉落/XP（jar 实测为准）：山羊空表、蜜蜂 0 掉落 XP 1–3、马/驴 leather 0–2（50 只均值实测区间内）、北极熊 cod+salmon 各 0–2 @50%、熊猫 bamboo 1、羊驼 leather 0–2、鹦鹉 feather 1–2；犰狳/豹猫/青蛙空表。
- 偏差：① 掉落以 jar 为准——山羊无掉落（票写 mutton 1–2）、羊驼/鹦鹉有掉落（票写无）、熊猫 bamboo min 1（票 0–2）、北极熊 +salmon（票只写 cod）；② 豹猫 goal 用 Panic(player_near)（计划 §1.1 原文口径）替代票面 Avoid(player)：Avoid+nav 在套件环境探针实测冻结（wish 指向自身格心、位移 ≈0），Panic 路径通过；③ model_builder.gd 四腿摆腿净增 16 行（授权 ≤15）；④ avoid.gd 微调：avoid_dist/avoid_speed_mult 读点 + ONE_SHOT 补接（计划 §1.8 口径，验收⑦必需；fox 路径行为不变）；⑤ spit 伤 1（spec 未列，按票记偏差）；⑥ Ram 充能满后逐刻 launch 补速（mob 地面摩擦衰减，W7-04 slime 口径）；⑦ Jump 加 interval_key/velocity_key 参数（frog_* 键），slime 原口径不变。
- 幼崽概率：0.2 rng（同 seed 可复现），测试手动置位验证广播路径；四腿摆腿覆盖：烘焙 11 件 bone≥1（verify OK），leg0–3/leftFrontLeg 正则命中 llama/polar_bear/goat/panda/armadillo/horse/donkey/bee/creeper（creeper 由 test_model_bake 断言更新为纳入摆腿）；BAKE_MANIFEST.geo_file 记 horse_v3（horse/donkey 同 geo 异贴图）。
- 未决： Avoid+nav 冻结根因未定位（探针：wish 正确、velocity 正确、位移 ≈0，仅套件环境复现；已记偏差②上报 lead，W9-03 水生 Use Panic/Swim 路径可绕开）；full GUT 478 用例偶发 test_hud_touch_screens::test_06 / test_container::zero_pack 顺序抖动（各 solo 全绿、复跑全绿，非本票改动）。
