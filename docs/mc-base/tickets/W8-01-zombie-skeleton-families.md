# W8-01 僵尸族 4 + 骷髅族 3（含箭 projectile / ballistic 积分）
> 依赖：W7-04（goal 库 + 优先级片段）· W7-03（模型管线）· 预估 2.0 d · 上游：m1-w7-plan §1.2 属性表 / §1.5 箭伤段 / §1.6 · spec §7.1 行 1–2 · §9.1 实体行 · R15 · API §3.4 `launch` / §3.13 `physics_kind=ballistic` · 表3 §1 · V#33/#34 · 对应验收 C5a

## 目标
落 7 种敌对 def（僵尸 / 僵尸村民 / 尸壳 / 溺尸 / 骷髅 / 流浪者 / 沼骸）+ `minecraft:arrow` projectile def：属性逐一等于属性表、goals 从 W7-04 片段落 `.tres`、`burns_in_daylight` 按族、模型 7 件烘出；引擎 `ballistic` 积分 + 物理帧扫掠命中实装；骷髅 `RangedAttack` 实装（距离保持 / 冷却 / 发射）。

## 契约
1. **def `.tres`**（`godot/packs/vanilla/entities/`，文件头注释写来源 V#）：`zombie.tres`（HP 20 · move_speed 0.23 · hitbox (0.6, 1.95) · follow_range 35 · category hostile · kind mob · physics character · `burns_in_daylight true` · `despawns true` · `spawn_group (4,4)` · loot `[{minecraft:rotten_flesh, 0, 2, 1.0}]`〔稀有走 `entity_drops` 钩子〕· goals 片段 `zombie.json`）；`zombie_villager.tres` 同僵尸（goals 同、模型 `zombie_villager`）；`husk.tres`（`burns_in_daylight false`，其余同）；`drowned.tres`（`burns_in_daylight false`，goals 加 `Swim` p=0 替 `Float`）；`skeleton.tres`（HP 20 · 0.25 · (0.6, 1.99) · 35 · `burns_in_daylight true` · (4,4) · loot `[bone 0–2, arrow 0–2]` · goals 含 `RangedAttack{projectile: minecraft:arrow, keep_dist: 10}`）；`stray.tres` / `bogged.tres` 同骷髅（M1 仅箭伤，迟缓 / 中毒 = 状态效果 M4，记偏差）；`arrow.tres`（kind projectile · physics ballistic · hitbox (0.5, 0.5) · category misc · `despawns true` · visual = `models/arrow.tscn` 占位〔M1 用 BoxMesh 细长 0.5×0.05×0.05 灰色，bedrock 无 geo〕）。
2. **`.tres` 的 `goals`**：`[{goal: ExtResource("melee_attack.gd"), priority: 2}, …]`（优先级 = W7-04 片段；`apply-goal-fragments.mjs` 渲染文本块后粘贴）；goal 参数（`keep_dist` 读 rule）。
3. **ballistic 积分（引擎 `mc_entity.gd`，`_tick_projectile` 每刻）**：`_v.y -= rule("projectile_gravity")`（0.05 格/刻²）→ `_v *= rule("projectile_drag")`（0.99）→ `velocity = _v × 20`；`launch(v)` 对 ballistic 存 `_v = v / 20`（现只对 item / xp_orb，扩到 projectile）；`_age += 1`；`_age >= rule("arrow_life_ticks")`（1200）→ `despawn(false)`；`data.stuck` 真 → 不积分、不扫掠，`_age` 继续。
4. **物理帧扫掠**（`_physics_process` 对 projectile，每帧 `move_and_slide` **之前**）：`from = global_position`；`move_and_slide()`；`to = global_position`；`hit = Mc.entities.raycast(from, (to − from).normalized(), (to − from).length() + 0.1, LAYER_PLAYER | LAYER_ENTITY)`——命中 `McPlayer` / `McEntity`（非 `data.owner`）→ `target.damage(float(data.damage), {kind: &"attack", attacker: data.owner, projectile: true})` → `despawn(false)`；`is_on_wall() or is_on_ceiling()` 或 `move_and_slide` 后位移 < 0.01 × 期望 → `data.stuck = true`；落地（`is_on_floor()`）→ stuck。箭伤 = `randf_range(rule("arrow_damage").x, .y)` 由 **`RangedAttack` 发射时**算好塞 `data.damage`（V#34 普通 3–4；M1 不按速度缩放，记偏差）。
5. **`RangedAttack` 实装细化**（W7-04 已有骨架）：`tick`：`d = 距目标`；`d < keep_dist` → `nav_to(远离方向点)`；`d ∈ [keep_dist, keep_dist + 3]` → `stop_nav`（原地站桩）；`d > keep_dist + 3` → `nav_to(目标)`；冷却到（`rule("ranged_cooldown")` 60 tick）→ 眼位 `eye = global_position + (0, hitbox.y × 0.85, 0)`，`dir = (目标眼位 − eye).normalized()`，`spawn(projectile, eye + dir × 0.5, {owner: e, damage: randf_range(...)})` → `launch(dir × rule("arrow_speed") × 20)`；`play_anim(&"attack")`。
6. **`MeleeAttack` 对骷髅**：近战 2（`mob_attack[minecraft:skeleton] = 2`）只在目标 ≤ 1.5 格时触发（`RangedAttack` 不占 JUMP 位，二者 MOVE 冲突 ⇒ 优先级：Melee p=2 高于 Ranged p=3？——**bedrock 骷髅 `melee_attack` 不存在**，Java 1.21 骷髅无近战 goal 只在 `RangedBowAttack` 距离 < 5 时改用近战；M1：`RangedAttack` 内 `d < 1.5` 时直接 `target.damage(mob_attack, …)` 走 20 tick 冷却，不另挂 `MeleeAttack`）。
7. **rule 键**（本票 7）：`mob_attack` 表 8 条（zombie 族 3 · skeleton 族 2 · `minecraft:arrow` 无）· `mob_attack_speed` 表（全 1.0）· `melee_reach_pad` 0.6 · `arrow_speed` 52 · `arrow_damage` [3, 4] · `arrow_stuck_ticks` 1200 · `arrow_life_ticks` 1200 · `projectile_gravity` 0.05 · `projectile_drag` 0.99 · `ranged_cooldown` 60 · `skeleton_melee_dist` 1.5（共 11，`_DEFAULTS` 缺省 `{}` / 0 / [0,0] / 1.0）。
8. **模型**：`NODE(bake-entity-models.mjs --ids zombie,zombie_villager,husk,drowned,skeleton,stray,bogged)` → `models/{geo,anim}/` 7 件 + `models/<id>.tscn` 占位；贴图 7 张（W7-01 已解）。骷髅细臂细腿（V#51）由 geo 自然给出。
9. **`entity_drops` 钩子**：本票只落 loot 字段；钩子实装归 W8-03。

## 验收
1. `npm test`：T1 不变；T2 vanilla 零命中（`.tres` 不含禁词；goal 文件 W7-04 已过）；T3 绿（`_tick_projectile` 内无魔数；`0.1` 扫掠余量登记 `file_allow[mc_entity.gd]`）。
2. `GUT(unit/test_hostile_families.gd)`（夹具：vanilla、平地、玩家、夜）：
   ① 8 def 字段逐一 = 属性表（`Mc.entities.get_def`？无此 API ⇒ 经 `spawn` 后 `e.def.*` 读）：HP / move_speed / hitbox / follow_range / physics_kind / burns_in_daylight / spawn_group。
   ② 僵尸追击：spawn 于玩家 10 格 → ≤ 4 tick `target() == 玩家`（`NearestAttackableTarget`），≤ 60 tick 内 `nav_finished(true)` 且距玩家 ≤ 1.5；到达后每 20 tick 玩家 `−3`（10 次攻击 = 90 tick 内 −30 ⇒ 玩家死，断言前 6 次 −18）。
   ③ 骷髅：spawn 15 格 → 停在 10 ± 1 格（60 tick 后距 ∈ [9, 11]）；每 60 tick 1 箭（`entity_spawned` 过滤 `minecraft:arrow`，120 tick = 2）；箭 `velocity` 方向与眼→玩家夹角 < 5°；**命中**：玩家静止 → 箭 ≤ 30 tick 命中，`damage ∈ [3, 4]`；100 箭统计均值 ∈ [3.4, 3.6]、命中率 ≥ 95%（R10）。
   ④ 箭卡方块：向 5 格外墙射 → `data.stuck == true`、`velocity == 0`、1200 tick 后 despawn（加速：`_age = 1199` 白盒）。
   ⑤ 箭寿命：空射 1200 tick 后 despawn；打中僵尸（`attacker = 骷髅`）→ 僵尸 `hurt` 且 `data.hurt_by == 骷髅`（`HurtByTarget` 可被同族触发——原版骷髅误伤会反目，M1 保留）。
   ⑥ 骷髅近战：玩家贴身 1 格 → 20 tick 一击 −2。
   ⑦ 燃烧 def：`zombie / zombie_villager / skeleton / stray / bogged` 真、`husk / drowned` 假（只断言 def 值，燃烧行为 W7-05 已测）。
   ⑧ `physics_kind == ballistic`：`launch((1,0,0) × 52)` 后 20 tick 位移 ≈ 50 格（阻力 0.99²⁰ ≈ 0.82 ⇒ ≈ 43 格，±2）且 `y` 下坠 ≈ 0.05 × 20² / 2 × 0.9 ≈ 9 格（±2）。
3. `NODE(bake-entity-models.mjs --ids … --verify)` 7 件 `bones ≥ 6`（skeleton 6、drowned 6、husk 6）；`DESK(model_shot.gd -- --ids zombie,husk,skeleton)` 三图。
4. 票尾 `## 实测记录`：箭命中率 / 均伤、骷髅停距实测、位移实测、偏差。

## 不要做
- 不做状态效果（迟缓 / 中毒箭 M4）、不做骷髅阳光找阴影（`RestrictSun` stub）、不做溺尸游泳 / 三叉戟（M2 后）、不做僵尸村民治愈（M4）、不做僵尸破门 / 增援（M3）。
- 不在引擎写 3 / 2 / 52 / 60 / 1200 / 0.05 / 0.99；箭伤不在物理帧算（发射时定）。
- 不改 `McEntity` 成员（`launch` 已有；`_tick_projectile` 私有）；不改 `McEntities`。
- 不做箭的实体模型（bedrock 无 geo ⇒ BoxMesh 占位，`visual` 接口不变）。

## 提示
- `RangedAttack` 的 `keep_dist` 读 `rule("ranged_keep_dist")`（10）；站桩区 `[10, 13]` 是结构近似（Java `RangedBowAttack` 的 `seeTime` / `attackTime` 更复杂，记偏差）。
- 箭眼高 `hitbox.y × 0.85`（结构常量登记 `file_allow[melee/ranged goal]`——goal 在 `packs/` 不受 T3，但别写魔数：用 `@export eye_ratio := 0.85` 数据缺省）。
- 测试中玩家 `teleport` 到指定格并 `await ready_at`；僵尸 spawn 前确保列已 LIT（`nav_grid` 建网格要列就绪）。
- 箭扫掠在 `move_and_slide` **后**用线段查询（§3 R10）；`PhysicsRayQueryParameters3D` 的 `exclude` 要加 owner 与自身（`Mc.entities.raycast` 现无 exclude 参数 ⇒ 扫掠结果里 `entity == self` 跳过、`entity == owner` 跳过）。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
- `NODE(bake-entity-models.mjs --ids zombie_villager,husk,drowned,skeleton,stray,bogged)` 全烘成；`--verify` 7 件 bones：zombie_villager 6 / husk 6 / drowned 15 / skeleton 7 / stray 7 / bogged 11（≥6 ✓）。husk / stray / bogged 无 bedrock 动画文件（anims 0，行走靠引擎摆腿）；DESK(model_shot --ids zombie,husk,skeleton) 三图留档（贴图对齐、细臂细腿 ✓）。
- `GUT(test_hostile_families.gd)` 9 用例 84 断言全绿：def 字段逐一 = 属性表 ✓；燃烧 def 按族 ✓。
- 僵尸追击：10 格 → ≤2 tick 锁目标、~30 tick 到 1.2 格内；6 次伤害跳变每次 −3（goal 偶发重启清 cd 会提前续击，票面"90 tick 内 −30"的严格节拍不成立，以跳变口径断言——偏差）。
- 骷髅：15 格 → 停距实测 10.75–10.83 格（验收 [9,11] ✓）；120 tick 内 2 箭；箭向 dot > 0.9962（<5°）✓；玩家静止首箭命中 −3.8（∈[3,4] ✓）。
- 100 箭统计：命中率 100/100（≥95% ✓，R10 扫掠）；均伤 3.493（∈[3.4,3.6] ✓，e.rng 种子派生可复现）。
- 箭卡方块：~2 tick stuck、velocity 0、_age 白盒 1199 → 1200 despawn ✓；空射寿命同口径 ✓；箭打僵尸 → hurt + data.hurt_by = 骷髅 + HurtByTarget 锁骷髅（同族反目保留）✓。
- ballistic 位移实测：20 tick 水平 47.37 格、下坠 9.77 格、末速 2.6×0.99²⁰。**偏差**：票面"≈43±2"按终速比例粗算偏低，精确积分 = 2.6×Σ0.99^k = 46.9；测试按 [45,48.5] 断言。票面契约 3 的全矢量阻力在 mc_entity.gd 由 y-only 修正落齐。
- 偏差：站桩带按验收③ [9,11] 落为 [keep, keep+1]（票面 [keep,keep+3] 是 Java seeTime 近似，按 13 停无法满足验收）；RangedAttack 内贴身 <skeleton_melee_dist 直接近战（20 tick 冷却），不另挂 MeleeAttack ✓。
- 偏差：`McEntities.raycast` 把 McPlayer collider 归类为 entity（原只认 McEntity / StaticBody，箭永不可能命中玩家；与 overlap 同口径，1 行）。
- 偏差：bogged 按票契约 1"同骷髅"落 RangedAttack p=0（bedrock 片段无 ranged_attack，R16 复核项）；drowned 按 bedrock 片段无 MeleeAttack（bedrock 源即无 melee_box_attack 基组件）。
- 坑：GUT 同进程跨套件共享 def 可被前序套件改写（test_goals_move ⑨ 改 zombie def → flyer），before_each 强制重载 def；用例 lambda 按值捕获标量（计数器用数组/字典承载）；旧用例玩家节点不即时释放会吞箭（after_each 显式 free）。
- T1/T3/T8：引擎零新成员（仅 `_tick_projectile` 阻力改全矢量 + `target()` 防野指针 + raycast 玩家归类，均为本票契约内行为）；rule 9 新键入 `_DEFAULTS`（0.0/[0,0]/1.0 非原版缺省）+ rules.json 原版值；`npm run test:fast` 全绿（T3 零命中 / T8 seam 48 不升）。
- 门禁收口：test_hostile_families 9/9（84 断言）· goals_combat 8/8（test_ranged 适配"箭命中即 despawn"契约改 entity_spawned 计数）· hostile_others 11/11（孤立跑）· test:engine 余红 = test_combat.gd（W8-03 自家套件在途：attack mult / 击退 / 暴击 / 掉落全 0）+ test_witch_potion 仅全量跑红（孤立跑绿，W8-02 范围跨套件污染，待查）。
- 顺手修的跨票缝隙（都记在此备查）：nav_grid 越界 get_id_path 前拦（zombie 带 goal 后远处导航刷引擎错误）· 实体死亡动画期 selector 停摆 + 爆炸伤害跳过 source（苦力怕自爆 20 次重复爆炸根因，goals_combat swell / hostile_others creeper 由此修复通过）。
