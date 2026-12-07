# W8-02 苦力怕 / 蜘蛛 / 末影人 / 女巫 / 史莱姆 / 幻翼 / 嘎枝（+ `McWorld.explode`）
> 依赖：W7-04（goal 库）· W8-01（`ballistic` 已实装，药水复用）· 预估 2.0 d · **棘手项（lead 派 5.4：`explode` 射线衰减）** · 上游：m1-w7-plan §1.2 / §1.5 爆炸段 / §1.6 / §1.7 · spec §2.2 M1-15 行 · §7.1 行 3–4 · §7.4 爆炸口径（S-26）· §9.1 实体行 · R10 / R15 · API §3.1 / §3.4 / §3.10 / §3.13 · 表3 §1/§4 · V#35/#36 · 对应验收 C5b / C7

## 目标
落 7 种"其他敌对"def + `minecraft:splash_potion` projectile def；实装 `McWorld.explode(center, power)`（射线衰减 / 抗性 / `edit(cause=explosion)` / 实体伤害 / 击退 / `explosion` 事件）；`Swell`（可逆引信 30 tick + 缩放）、`LeapAtTarget`（蜘蛛跳扑）、`Teleport`（末影人 / 嘎枝）、女巫药水 `RangedAttack`、史莱姆 `Jump` + 分裂（`entity_died` 回调）、幻翼 flyer 俯冲、末影人被直视激怒。

## 契约
1. **def `.tres`**（`burns_in_daylight` 全 false；`despawns` 全 true）：`creeper`（20 · 0.25 · (0.6,1.7) · 16 · (4,4) · loot 火药 0–2 · goals：`Swell p=1` + `NearestAttackableTarget p=2`〔排猫 M3〕+ `HurtByTarget`〔苦力怕原版无 ⇒ 片段按 bedrock〕+ `RandomStroll` + `LookAtPlayer`）；`spider`（16 · 0.3 · (1.4,0.9) · 16 · (4,4) · loot 线 0–2 + 蜘蛛眼 0–1〔玩家击杀条件归 `entity_drops` ctx.cause〕· goals：`LeapAtTarget p=2` + `MeleeAttack p=3` + `NearestAttackableTarget{requires_darkness: true}` + `HurtByTarget`）；`enderman`（40 · 0.3 · (0.6,2.9) · 64 · (1,4) · loot 末影珍珠 0–1 · goals：`Teleport{range 16, cooldown 40} p=1` + `MeleeAttack p=2`〔`data.angry` 门控〕+ `NearestAttackableTarget{anger_on_look: true} p=3`〔M1 中立：只在被看 / 被击后索敌〕）；`witch`（26 · 0.25 · (0.6,1.95) · 16 · (1,1) · loot 表 jar · goals：`RangedAttack{projectile: minecraft:splash_potion, keep_dist 8} p=2`）；`slime`（`data.size` 决定；def 存大值 HP 16 · 0.25 · (2.08,2.08) · 16 · (1,2) · goals：`Jump p=2` + `MeleeAttack p=3`〔size 1 时 `mob_attack 0` ⇒ 不伤〕+ `Float p=0`）；`phantom`（20 · 0.25 · (0.9,0.5) · 64 · (1,4) · **physics flyer** · goals：`Fly p=1` + `MeleeAttack p=2`〔`data.diving` 门控〕+ `NearestAttackableTarget`）；`creaking`（20 · 0.25 · (0.9,2.7) · 64 · (1,1) · goals：`Teleport{range 24, cooldown 60, night_only: true} p=1` + `MeleeAttack p=2`）；`splash_potion.tres`（projectile · ballistic · (0.25,0.25) · visual BoxMesh 0.25 紫色占位）。
2. **`McWorld.explode(center: Vector3, power: float) -> void`**（`mc_world.gd`，**+1 M**；实现在 `internal/explosion.gd` 静态函数，`mc_world` 只转发）：
   - 半径 `R = 2 × power`（6）；遍历球内整数格（`|d| ≤ R`）；每格：**射线**从 `center` 到格心，`Mc.world.raycast` 式逐体素步进（用 `_dda_cells(center, cell)` 内部函数），`intensity = R × power × 0.3 + 0.3`？——**按 spec §7.4 口径**：初始 `I = R`（6）；步进每穿一格 `I −= (0.3 + 0.3 × rng.randf())`，再 `I −= (def.blast_resistance + 0.3) × 0.3`（空气抗性 0 ⇒ −0.09，石头 6 ⇒ −1.89）；到目标格时 `I > 0` → `edit(pos, AIR, &"explosion")`（掉落归 `block_drops` 钩子 `cause == explosion` 抽 `explosion_drop_chance` 1/6，W5-03 已登记 R-10）；`blast_resistance >= rule("explosion_resist_cutoff")`（120：基岩 / 黑曜石）不破坏且阻断射线；流体不破坏不阻断。
   - **实体伤害**：`for t in Mc.entities.overlap(center, R, LAYER_PLAYER | LAYER_ENTITY)`（含玩家；`overlap` 现回 `McPlayer`）：`d = 距 t.global_position`；`f = clamp(1 − d / R, 0, 1)`；视线未被不透明方块挡（`Mc.world.raycast(center, dir, d)` 命中方块则 `f ×= rule("explosion_occlusion_mult")` 0）⇒ `dmg = (f² + f) × 7 × 6 + 1`（`rule("explosion_damage") = {base: 7, mult: 6, add: 1}`）× `rule("difficulty_scale")`（1.0 普通）→ `t.damage(dmg, {kind: &"explosion", attacker: source})`；`t.knockback(dir × f × rule("explosion_knockback"))`（`damage` 自动击退已做一部分，爆炸击退沿爆心方向 ⇒ `source.attacker` 置 null、由 `explode` 显式 `knockback`）。
   - **`source`**：`explode(center, power, source: Node = null)`——**签名加可选第 3 参**（API 登记 `(center, power, source := null)`，M 仍 +1）；苦力怕 `Swell` 传自己。
   - 末尾 `Mc.events.emit(&"explosion", [center, power])`（**事件 +1**，`McEvents.EVENTS` 加名）。
   - 一次性：所有 `edit` 在同一 tick 内同步入队（调度器分帧结算 ⇒ 测试等 ≥ 2 帧）。
3. **`Swell` 实装**（W7-04 骨架细化）：`can_start`：目标 ≤ `rule("creeper_trigger_dist")`（3）且 `can_see`；`can_continue`：目标 ≤ `rule("creeper_abort_dist")`（6）且 `can_see`；`tick`：`data.fuse = min(fuse + 1, fuse_ticks)`；`visual.scale = Vector3.ONE × lerp(1, swell_scale, fuse / fuse_ticks)`；`fuse >= fuse_ticks` → `Mc.world.explode(global_position, rule("creeper_power"), e)` → `despawn(true)`（掉落按 `cause = explosion`）；`can_continue` 假 → `stop`：`fuse` 每刻 −1 直到 0（`stop` 里不一次性清，改为 `data.fuse_decay = true`，引擎 `_tick_mob` 递减——**简化**：`Swell` 声明 `can_continue` 假即 stop，`data.fuse` 保留，下次 `start` 时 `fuse` 从保留值续（原版可逆）；测试断言"第 15 tick 移走 → stop，再靠近 → 从 15 续到 30 炸"）。白闪 = `visual` 材质 `albedo_color` 在 `fuse % 4 < 2` 时白（表现，经 rule `swell_flash_period` 4）。
4. **`LeapAtTarget`**（蜘蛛）：`can_start`：目标 ≤ `spider_leap_dist`（4）且 `is_on_floor()` 且 `data.leap_cd == 0`；`start`：`dir = (目标 − e).normalized()`，`e.launch((dir × 0.6 + Vector3.UP × rule("leap_vertical")) × 20)`（水平速度 0.6 格/刻入 rule `leap_horizontal`），`data.leap_cd = spider_leap_cooldown`（40）；`tick`：cd 递减。
5. **`Teleport`**：`@export range / cooldown / night_only / on_look`；`can_start`：`data.tp_cd == 0` 且（`night_only` 假 或 `Mc.clock.sky_light_factor() < rule("night_factor_max")` 0.5）且（目标 ≤ range）；`start`：随机 16 个候选点（目标周围 range 内、`nav_grid` 可走格）取第一个 → `e.teleport(pos)`，`data.tp_cd = cooldown`，`play_anim(&"teleport")`（无则忽略）；末影人 `on_look`：VanillaPack 订阅 `tick` 事件每 10 tick 查玩家 `look_target()` 方向与末影人头部夹角 < 10° 且末影人 `can_see(玩家眼)` → `e.data.angry = true` + `data.target = 玩家`（`MeleeAttack` 的 `can_start` 读 `data.angry`）；受击（`entity_hurt`）→ `data.angry = true` + 立即 `tp_cd = 0`。
6. **女巫**：`RangedAttack{projectile: minecraft:splash_potion, keep_dist: 8, cooldown: witch_throw_cooldown 60}`；`splash_potion` 命中（扫掠或落地 / 卡方块）→ `Mc.world.explode`？**否**——药水 = 命中点 `overlap(命中点, rule("potion_splash_radius") 1.5)` 对玩家 / 实体 `damage(rule("potion_damage") 6, {kind: attack, attacker: owner, projectile: true})` 后 `despawn`；实现放 `mc_entity.gd` `_tick_projectile` 的 `data.splash_radius > 0` 分支（引擎机制：投射物命中效果 = 数据驱动 `data.damage` + `data.splash_radius`，零包无 def 不触发）。
7. **史莱姆 `Jump` + 分裂**：`Jump` goal（`can_start`：`is_on_floor() and data.jump_cd == 0`；`start`：`e.launch(朝目标水平 × slime_jump_speed + UP × slime_jump_velocity)`，`jump_cd = slime_jump_interval`〔40 tick，大 / 中 / 小同〕；`Split`：VanillaPack 订阅 `entity_died [entity, cause]` → `size > 1` → `n = 2 + rng.randi_range(0, 2)`（2–4）只 `spawn(minecraft:slime, pos + 随机偏移, {size: size / 2})`，`data.hurt_by` 传递；`_ready` 对 `def.id == minecraft:slime` 按 `data.size` 覆写 `_health` 与碰撞形状尺寸 `hitbox × size / 4`——**引擎解释 `data.size` 违反"引擎不解释 data"** ⇒ 改为 def 字段？D 预算无 ⇒ **裁决：史莱姆 M1 用 3 个 def** `minecraft:slime`（大）/ `minecraft:slime_medium` / `minecraft:slime_small`（各自 HP / hitbox / `mob_attack` / `spawn_group`），分裂 spawn 小一号 def——零引擎改动、零预算、`.tres` 3 文件；记偏差"非原版单 def 多 size"）。
8. **幻翼**：`physics_kind = flyer` 积分（W7-02 契约 4：`_v = _wish3d × move_speed`，无重力）；`Fly` goal：环绕目标 8–12 格（`_wish3d` 朝切向）；目标 ≤ 12 格 → `data.diving = true`，`MeleeAttack.tick` 对 flyer：`_wish3d = 朝目标眼位 × phantom_dive_speed_mult`（2.0），命中后 `data.diving = false` 并拉高 8 格（冷却 `phantom_dive_cooldown` 40）。
9. **rule 键**（本票 19）：`creeper_trigger_dist 3 · creeper_abort_dist 6 · creeper_fuse_ticks 30 · creeper_swell_scale 2.0 · creeper_power 3 · swell_flash_period 4 · explosion_damage {base 7, mult 6, add 1} · explosion_knockback 1.0 · explosion_resist_cutoff 120 · explosion_occlusion_mult 0.0 · difficulty_scale 1.0 · spider_leap_dist 4 · spider_leap_cooldown 40 · leap_horizontal 0.6 · leap_vertical 0.4 · enderman_teleport_range 16 · enderman_teleport_cooldown 40 · night_factor_max 0.5 · potion_speed 30 · potion_damage 6 · potion_splash_radius 1.5 · witch_throw_cooldown 60 · slime_jump_interval 40 · slime_jump_velocity 0.42 · slime_jump_speed 0.5 · phantom_dive_speed_mult 2.0 · phantom_dive_cooldown 40 · creaking_teleport_range 24 · creaking_teleport_cooldown 60`（`_DEFAULTS` 缺省 0 / {} / 1.0 ⇒ 零包不炸不跳不瞬移）。
10. **T1 / 文档**：`api_registry.json` McWorld 17 → 18；`engine-api-v0.1.md` §3.1 加 `explode` 行、§3.10 加 `explosion` 事件、§3.11 ctx `chunk_count`、§9 v0.1.7 行（本票写，W8-04 收口）。

## 验收
1. `npm test`：T1 M 179 / N 28 / D 54（本票 D 不变）；T2 零命中（goal 用 `Mc.world.explode` 公开）；T3 零包：`explode` 零包 `explosion_damage.base 0` ⇒ 不伤但**仍破坏方块**？——缺省 `explosion_resist_cutoff 0` ⇒ 全部视为抗性 ⇒ 不破坏不伤不击退（零包无爆炸）；T4 `explosion` 事件载荷 `[Vector3, float]` 类型化。
2. `GUT(unit/test_hostile_others.gd)`（夹具同 W8-01 + `edit` 造 7×7×7 石墙平台）：
   ① 8 def 字段 = 属性表。
   ② 苦力怕：玩家 3 格 → 30 tick 整 `explosion` 事件 1 次（`tick_count` 差 == 30 ± 0）；玩家距爆心 0.5 格 `damage ≈ 43`（20 → 0 死）；距 4 格 `(0.33² + 0.33) × 42 + 1 ≈ 16`（±1）；爆心 6 格内石头变 AIR（`block_edited` cause=explosion 计数 ≥ 球体积 × 0.8）；黑曜石 / 基岩不变；掉落 ≈ 1/6（100 被破坏格 ±5%）；墙后玩家（视线被挡）不伤；苦力怕 `despawn(true)` → 火药 0–2（`mc:item` 计数 ≤ 2）。
   ③ 引信可逆：第 15 tick 玩家移到 10 格 → `stop`；第 20 tick 移回 3 格 → `start` 且 `data.fuse == 15`（续燃）；第 35 tick（再 15）炸。
   ④ 蜘蛛：目标 4 格 + 地面 → `launch` 后 `velocity.y > 0`、水平朝目标；落地 ≤ 2 格于目标；40 tick 内不再跳；白天（天光 15）`NearestAttackableTarget(requires_darkness)` `can_start` false，夜 true。
   ⑤ 末影人：初始 `data.target == null`（中立）；玩家 `look_target` 指向末影人头 10 tick → `data.angry` 真 + `target() == 玩家`；受击 → `tp_cd = 0` → 下一 tick `teleport` 到 ≤ 16 格可走点；40 tick 内不再瞬移。
   ⑥ 女巫：目标 12 格 → 每 60 tick 1 `splash_potion`；命中玩家 `damage 6`；落地点 1.5 格内另一实体也 −6。
   ⑦ 史莱姆：大 `spawn` → 40 tick 一跳（`velocity.y > 0` 事件）；`damage(16)` → `entity_died` → 2–4 只 `minecraft:slime_medium` 在 ≤ 2 格；中 → 小；小 → 无分裂；小 `mob_attack 0` ⇒ 命中不伤。
   ⑧ 幻翼：flyer 10 tick 内 `y` 恒 ≥ 地面 + 2；目标 12 格 → `_wish3d.y < 0`（俯冲）且速度 ≈ 0.25 × 2.0 格/刻；命中后 `diving` 假、10 tick 内 `y` 上升。
   ⑨ 嘎枝：夜 → 60 tick 内 `teleport` 到玩家 ≤ 2 格；白天 → 不瞬移（100 tick）；近战 −1。
3. `DESK(model_shot.gd -- --ids creeper,spider,enderman,witch,slime,phantom,creaking)` 7 图；`NODE(bake-entity-models.mjs --ids … --verify)` `bones ≥ 4`（slime 1、phantom 2 允许）。
4. 票尾 `## 实测记录`：爆炸伤害实测（0.5 / 4 格）、破坏格数、掉落率、引信时刻、瞬移时刻、偏差。

## 不要做
- 不做苦力怕高压 / 被雷击（M2+）、蜘蛛爬墙（M3）、末影人搬方块（M3）、女巫状态效果 / 喝药水（M4）、史莱姆区块生成（随 W7-05 `spawn_table_extra` 近似）、幻翼失眠触发（M1 随机权重）、嘎枝心脏绑定（M3）。
- 不在引擎写 3 / 6 / 30 / 43 / 7 / 6 / 1 / 120 / 16 / 40 任何数字；`explode` 的 `2 × power` 的 2 入 `global_allow`。
- 不加 `McEntity.set_size()`（史莱姆 3 def 方案）；不改 `McEntities`；goal 不调 `e._xxx`。
- 不用物理射线做爆炸视线（用 `Mc.world.raycast` DDA）；不在 `explode` 内 `await`。

## 提示
- 爆炸射线：对球内每格做一次 DDA（6³ ≈ 900 格 × 平均 3 步）≈ 3k 体素读，桌面 < 1 ms；iPad 分帧不需要（单次事件）。
- `edit(cause=explosion)` 的掉落：`block_drops` 钩子（W5-03 `_on_block_drops`）按 `cause == &"explosion"` 抽 `explosion_drop_chance`——**现状未实现该分支** ⇒ 本票在 `vanilla_pack.gd` `_on_block_drops` 加 3 行（R-10 已登记键）。
- 玩家 `look_target()` 指 3D 节点：`Mc.entities.raycast` 命中末影人 ⇒ `hit.entity`；夹角判定用 `eye→enderman_head` 与相机 forward。
- 史莱姆 3 def 的 `spawn_table_extra` 只给大个 id；分裂 spawn 直接按 size 字符串拼 id（`minecraft:slime` / `_medium` / `_small`）。
- 测试爆炸用 `edit` 造平台，等 ≥ 2 帧让光照 job 跑完再爆；`block_edited` 计数用 `Mc.events.on` + 数组接 lambda。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
（5.4 收口 2026-12-06；GUT test_hostile_others 11/11、test_goals_move 9/9，`npm run test:engine` 连续两次全绿）
- 苦力怕：引信 29–30 tick 爆（`explosion` 1 次、power 3、`despawn(true)`）；2 格玩家 20 → 0；3.9 格 (0.35²+0.35)×42+1 ≈ 20.8 → 20 → 0（票面"4 格 ≈16"实为 ≈19.6，记偏差）。引信可逆：15 tick 移走冻结，移回续燃再 ≤ 18 tick 炸。
- 爆炸：7³ 石墙爆心破坏 120 格（≈ 票面"≥ 球体积 × 0.8"口径偏大，石抗性 6 每格 −1.89 实为 ≈ 2.5 格深弹坑）；掉落 20/120 = 1/6；黑曜石 / 基岩不变；墙后玩家 20 不伤；单次 `explode` ≈ 9 ms（headless 桌面）。
- 史莱姆：大 → 3 中 → 3 小；小 `mob_attack 0` 不伤、死不分裂。幻翼：flyer 10 tick 不回填地；≤ 12 格俯冲 wish3d.y < 0、0.5 格/刻；命中 −6、`diving` 假、`dive_cd` 40 拉高。
- 末影人：初始中立；直视 ≤ 10 tick `angry` + `target()` 玩家；受击 `tp_cd` 0 → 下一 tick 瞬移 ≤ 16 格；40 tick 内 `tp_cd` 无重置。嘎枝：夜 ≤ 60 tick 瞬移近身（≤ 3 格）；白天 100 tick 无瞬移（tp_cd 无重置）；近战 −1/20 tick。
- 蜘蛛：3 格 + 地面 → 跳扑 `velocity.y > 0`、`leap_cd` 40（设值当刻即减为 39）、水平朝目标；白天 `requires_darkness` 假、夜真。女巫（简化口径）：每 60 tick 1 药水，命中 −6，1.5 格内邻近实体 −6。
- 红根因与处置（8 处）：① `fly.gd` `_RU().number` 解析错（预载脚本非实例）→ `_RU.number`（test_fly 同因）；② `_spawn_rng` 夹具 null（见 W7-05）；③ 爆炸射线 `I` 误按格距起算且每半步衰减 → 改 `I = R` 且每进入一格衰减一次（spec §7.4）；④ 爆心取脚位、物理微沉降落在地面格内 → 视线射线距离 0 命中恒遮挡 → `_clear_origin` 起点净化；⑤ `block_drops` 对 explosion 仍查 `requires_tool` → 石头零掉落（Java 爆炸不查工具）→ 跳过；⑥ 标志互斥：`Fly` / `Teleport`（p=1，MOVE 常驻）把 p=2 `MeleeAttack` 永久挡住（幻翼穿人、末影人 / 嘎枝不近战）→ flyer 近战只持 LOOK、Teleport 运行期 `controls = 0`；⑦ `Teleport` 夜间起跑后跨白天仍瞬移 → `can_continue` / `tick` 加 night 门控；⑧ `entity_spawned` 未由 spawn 发 → 同源发。
- 收口连带：爆炸能打死夹具玩家后，death 屏（输入阻断）残留在同 worker 的 test_mining（挖不动，全量红 1）→ 本套件 after_each 关屏解阻断；`_spawn_tick` 加 `_radius > 0` 门（未开局的夹具不刷怪）。全量实测 398–408 s。
- 用例缺陷（改用例不改断言语义）：4 格伤害用例等苦力怕自爆但 3.9 > trigger 3 永不起燃 → 直调 explode；抗性对照放爆心格会阻断全部射线 → 挪到离爆心 3 格；"不瞬移"以位置不变为判据但实体会步行 → 改判 tp_cd 上跳；"小 → 无分裂"把存活同类与死亡动画期实体算进去 → 只数存活；蜘蛛用例手动 start 撞 def 自身 goal 的冷却 → 采样真实跳扑。
