# W8-03 战斗基础（攻击冷却 `f²` / 无敌帧差值 / 击退 / 暴击 / 怪伤经 rule）+ 死亡掉落表 + 耐久复核
> 依赖：W7-02（`mc_entity.gd` 与 W7-05 合后开工；只改 `damage()` 函数体 3 行 + `despawn()`）· 预估 1.5 d · 上游：m1-w7-plan §1.5 / §1.6 战斗段 · spec §2.2 M1-13 行 · §3.1 战斗行 · §7.4 战斗段 · §9.1 战斗行 · R13 · API §3.3 `attack` / `damage` / §3.10 `item_damaged` / `item_broke` · §3.11 `damage_amount` / `entity_drops` / `xp_reward` · 表3 §4 · V#21–#24 / V#29 / V#30 · decisions-log R-10 / R-12 · 对应验收 C6

## 目标
`McPlayer.attack()` 从返回 0 变为完整近战：冷却倍率 `mult = min + ((t + bias) / T)² × span`（数值经 rule）、暴击、疾跑击退加成、疲劳 `attack` 累加点、工具命中扣 `data.damage`；`McPlayer.damage` 无敌帧改为**补差不重置计时**（V#24，现状每次命中重置——修正）；`McEntity.damage` 补齐同语义 + `damage_amount` 钩子 + 自动击退；死亡掉落链（`entity_died` → `entity_drops` → `mc:item`；`xp_reward` → `mc:xp_orb`）；VanillaPack `entity_drops` 读 jar 烘的 14 张掉落表。

## 契约
1. **`godot/mc_engine/internal/combat.gd`**（新，无 class_name，全 static 纯函数）：`cooldown_mult(t: int, T: float, table: Dictionary) -> float`：`T <= 0 → 1.0`（零包无冷却）；`u = clamp((t + table.bias) / T, 0, 1)`；`return clampf(table.min + u * u * table.span, table.min, 1.0)`；`is_crit(on_floor, vy, mult, sprint, in_water, table) -> bool`：`not on_floor and vy < 0 and mult > table.crit_charge_mult and not sprint and not in_water`；`knockback_vec(dir: Vector3, rule_table: Dictionary, sprint_bonus: float) -> Vector3`：`Vector3(dir.x, 0, dir.z).normalized() × (horizontal + sprint_bonus) + UP × vertical`；`melee_reach(a_hitbox: Vector2, b_hitbox: Vector2, pad: float) -> float`：`a.x/2 + b.x/2 + pad`。
2. **`McPlayer.attack()`**（`mc_player.gd`，签名不变 `-> float`）：① `hit = look_target()`，`hit.entity == null` → return 0（顺手挥空 = 表现 `hand_swing_ticks`，不进冷却——原版挥空也进冷却 0.25 s？**进**：`_last_attack_tick = tick_count` 置于任何一次 `attack()` 调用，与 Java 一致）；② `tool = 选中栈`；`speed = tool.tool.attack_speed` 非空否则 `rule("hand_attack_speed")`（4）；`T = 20 / speed`（`speed <= 0 → T = 0` 零包无冷却）；`t = Mc.clock.tick_count − _last_attack_tick`；`mult = Combat.cooldown_mult(t, T, rule("attack_cooldown"))`；`_last_attack_tick = tick_count`；③ `base = tool.tool.attack_damage` 非空否则 `rule("hand_attack_damage")`（1）；`crit = Combat.is_crit(is_on_floor(), _v.y, mult, _sprint, _in_water, …)`；`dmg = base × mult × (crit ? rule("crit_multiplier") : 1.0)`；④ `kb = Combat.knockback_vec(眼→命中点方向, rule("knockback"), _sprint and mult > crit_charge_mult ? rule("sprint_knockback_bonus") : 0)`；疾跑命中 → `_sprint = false`；⑤ `dealt = hit.entity.damage(dmg, {kind: &"attack", attacker: self, knockback: kb})`（`source.knockback` 非空时实体用它而非默认击退方向——引擎 `damage` 内：`source.has("knockback")` 优先）；`dealt` 假（无敌帧免疫）→ **不扣耐久**、`return 0`；⑥ 工具：`tool.durability > 0` → `stack.data.damage += 1` → `Mc.events.emit(&"item_damaged", [self, snapshot, damage])`；`damage >= durability` → 清栈 + `item_broke`（W2-04 挖掘已有同款函数 `_damage_tool(ctx)` ⇒ 复用，`ctx = {hit_entity: true}`）；⑦ `_exhaust(&"attack", 1.0)`（W5-04 已留累加点）；⑧ `return dealt ? dmg : 0`（实际施加值取 `damage()` 返回——补差时返回值仍为 `dmg`，API §3.3 "返回实际伤害" ⇒ 改为返回 `min(dmg, 实际扣除)`：`McEntity.damage` 无返回实际扣除量 ⇒ **返回 `dmg`（名义）**，记偏差）。
3. **`McPlayer.damage()` 无敌帧修正**（V#24）：现状 `_invuln = rule(...)` 每次命中重置 → 改为 **仅当 `_invuln == 0`（本次是"新伤"）时置 `rule("invulnerable_ticks")`**；`_invuln > 0` 内：`amount <= _last_damage` → return false；`amount > _last_damage` → `amount −= _last_damage`（补差）、`_last_damage = full`、**`_invuln` 不动**；`_invuln` 每刻 `−= 1`（已有？核实 `_gameplay_tick`——现状无递减 ⇒ 加）。`_exhaust(&"damage:attack")` 仅实际受伤时（已有）。
4. **`McEntity.damage(amount, source) -> bool`**（3 行改 + 补齐）：`_dead` 门 → false；`cb = Mc.hooks.get_hook(&"damage_amount")` 真则 `amount = cb.call(amount, source)`（API §3.11 签名 `(target, amount, source)` ⇒ `cb.call(self, amount, source)`）；无敌帧同 3；`_health = clampf(…, 0, def.max_health)`；`hurt.emit(self, amount)` + `Mc.events.emit(&"entity_hurt", [self, amount, source])`（API §3.10 载荷 3 元）；**自动击退**：`source.attacker` 非空 → `kb = source.get("knockback", Combat.knockback_vec(attacker→self 方向, rule("knockback"), 0))` → `knockback(kb)`（`_v.xz += kb.xz; _v.y = max(_v.y, kb.y)`——现状 `velocity += v` 改为 `_v`，与玩家同口径）；`_health <= 0` → `_die()`：`_dead = true` → `died.emit(self)` → `Mc.events.emit(&"entity_died", [self, source.kind])` → `despawn(true)`；return true。`despawn(true)`：`drops = Mc.hooks.get_hook(&"entity_drops")` 真则 `for s in cb.call(self, {last_attacker: data.hurt_by, looting_level: 0, cause: cause})` → `Mc.entities.spawn(&"mc:item", pos + (0, 0.5, 0), {stack: s.to_dict()})`；`xp = xp_reward 钩子 (self, {attacker: data.hurt_by, tool: null})` > 0 → `spawn(&"mc:xp_orb", pos, {value: xp})`（玩家击杀才有 XP：`data.hurt_by is McPlayer` 门控在 VanillaPack 钩子内）。**死亡动画期（W7-03）**：`died` 后 20 tick 才 `queue_free`——`_die()` 置 `_dead` + 发事件 + 结算掉落，`despawn` 的物理移除延后由 W7-03 的 death 表现回调触发（本票 `despawn(true)` 内 `if visual has death anim: await? 否`——用 `Mc.clock.schedule(death_anim_ticks, queue_free)`，零包 `death_anim_ticks 0` ⇒ 立即）。
5. **VanillaPack**（`vanilla_pack.gd`）：`_on_damage_amount(target, amount, source) -> float`：`amount × rule("difficulty_scale")`（1.0；儿童包覆盖切点）；`_on_entity_drops(e, ctx) -> Array[McStack]`：读 `packs/vanilla/loot/entities/<id>.json`（`tools/bake-entity-loot.mjs` 从 jar `loot_table/entities/*.json` 烘成精简表 `[{item, min, max, chance, requires_player_kill, looting_bonus}]`）；`ctx.looting_level` 加成；`ctx.cause == &"explosion"` 仍掉（原版苦力怕自爆掉火药）；稀有表（僵尸 2.5% 铁锭 / 胡萝卜 / 马铃薯三选一）；蜘蛛眼 `requires_player_kill` ⇒ `ctx.last_attacker is McPlayer` 才掉；`_on_xp_reward(source, ctx)`：source 是实体 ⇒ `rule("mob_xp")[def.id]`（僵尸 5 / 骷髅 5 / 苦力怕 5 / 蜘蛛 5 / 末影人 5 / 女巫 5 / 史莱姆 {4:4, 2:2, 1:1}；幻翼 5 / 嘎枝 5 ⚠ 表3 未列按 5）且 `ctx.attacker is McPlayer`；方块分支不动。
6. **rule 键**（本票 8 + 表）：`knockback {horizontal 0.4, vertical 0.4} · sprint_knockback_bonus 0.5 · crit_charge_mult 0.9 · crit_multiplier 1.5 · hand_attack_speed 4.0 · hand_attack_damage 1.0 · attack_cooldown {min 0.2, bias 0.5, span 0.8} · difficulty_scale 1.0 · mob_xp {14 条} · mob_attack {14 条补全}`（`_DEFAULTS` 缺省 `{horizontal 0, vertical 0}` / 0 / 1.1 / 1.0 / 0 / 0 / `{min 1, bias 0, span 0}` / 1.0 / {} / {}——**`crit_charge_mult` 缺省 1.1 > 1.0 ⇒ 永不暴击**；`attack_cooldown` 缺省 min 1 ⇒ `mult ≡ 1` 无冷却）。
7. **切换快捷栏重置冷却**：`selected_slot` setter（W3-02）→ `_last_attack_tick = Mc.clock.tick_count`（Java"切换物品重置"）；白盒测试经 `obj.set("_selected_slot", i)` 则不触发——测试走公开路径 `Input.action_press(&"mc_hotbar_2")`。
8. **API 文档**（本票写 §3.3，W8-04 收口）：`attack()` 行补"冷却倍率 / 暴击 / 疾跑加成 / 免疫不扣耐久 / 返回名义伤害"；`damage()` 行补"补差不重置计时（V#24）"；`McEntity.damage` 补"`damage_amount` 钩子 + 自动击退 + `entity_hurt` / `entity_died` 事件"；§9 v0.1.7 行追加。

## 验收
1. `npm test`：T1 M 179（本票零增）/ N 28 / D 54；T2 零命中；T3 零包：空手 `attack` 伤害 0（`hand_attack_damage 0`）、`mult ≡ 1`、无击退（`knockback` 0）、无暴击、`McEntity.damage` 零包无钩子原样扣血且 `entity_hurt` 事件仍发（事件是机制）、无敌帧 `invulnerable_ticks 0` ⇒ 无免疫。
2. `GUT(unit/test_combat.gd)`（夹具：vanilla、平地、玩家、僵尸 def spawn 于 1.5 格、`physics_rules` 注册）：
   ① 冷却曲线（空手 T=5）：`attack()` 连打，记录每次 `mult`（白盒读 `_last_mult`）：t=0 → 0.2、t=2 → 0.4、t≥5 → 1.0，逐 tick 相等（±1e-4）；剑（`attack_speed 1.6`，T=12.5）：t=6 → 0.416、t=12 → 1.0。
   ② 切换快捷栏：打一次 → 3 tick 后 `Input.action_press(&"mc_hotbar_2")` → `attack()` → `mult == 0.2`（t 归 0）。
   ③ 无敌帧补差（玩家打僵尸）：第 0 tick 4 伤 → HP 16；第 4 tick 5 伤 → HP 11（补 1）；第 6 tick 5 → 免疫（`_invuln` 自第 0 次起 10，未重置）；第 10 tick 5 → HP 6（10 tick 到期，全额）；第 11 tick（再打）→ `_invuln == 10`（新伤重置）。反向：先 5 后 4 → 第 2 次免疫且**不扣耐久**（`stack.data.damage` 不变）。
   ④ 击退：命中后僵尸 `_v` 水平分量 = 0.4 × dir（`dir` = 眼→命中点水平归一）、`_v.y == 0.4`（格/刻）；疾跑命中 → 水平 0.9、玩家 `_sprint == false`；水中 / 疾跑不暴击。
   ⑤ 暴击：玩家 `_v.y = −0.1`（下落中）+ `mult > 0.9` + 非疾跑 → 伤害 ×1.5（剑 4 → 6，断言 HP 差 = 6 ± 0.01）；`mult = 0.8` 不暴击。
   ⑥ 木镐 59 次：`attack_damage 2` 命中僵尸 59 次（每 13 tick 一次避开无敌帧；僵尸 HP 不够 ⇒ 每 6 次 `heal(20)`）→ 第 58 次后栈仍在且 `data.damage == 58`、第 59 次 `item_broke` 事件 1 次 + 栈空；免疫命中（第 ③ 反向）不计。
   ⑦ 掉落：杀僵尸 300 次（`damage(20)`）→ 腐肉 0 / 1 / 2 各 ≈ 100（±15）、稀有 ≈ 2.5%（7–8 次）；骷髅 → 骨 0–2 + 箭 0–2；蜘蛛被玩家杀 → 蜘蛛眼 0–1，被骷髅箭杀 → 无眼；XP：僵尸 5 → `mc:xp_orb {value 5}`；被骷髅杀的僵尸 → 无 XP（非玩家击杀）。
   ⑧ `entity_died` 载荷 `[McEntity, StringName]`；`entity_hurt` 载荷 `[McEntity, float, Dictionary]`；`hurt_by` 在 `entity_hurt` 后立即更新（`HurtByTarget` 可用）。
   ⑨ 零包：`McEntity.damage(5, {})` → HP −5、`entity_hurt` 发、无击退；`McPlayer.attack()` → 0。
3. 票尾 `## 实测记录`：曲线逐 tick 表、无敌帧 HP 序列、击退分量、59 次耐久、掉落分布、偏差。

## 不要做
- 不做盾牌 / 横扫 / 附魔 / 盔甲减伤（M4）、不做战利品袋 / 抢夺（`looting_level` 恒 0，键留）、不做箭的玩家射击（弓 M1 不做——骷髅射箭归 W8-01）。
- 不加公开成员（`attack` 签名不变；`_last_mult` 白盒）；不改 `McEntities`；不在引擎写 0.2 / 0.5 / 0.8 / 0.4 / 1.5 / 0.9 / 20。
- 不在 `damage()` 内 `await`；不用 `is_on_wall()`（facts：帧末失真）。
- 不把 `mob_attack` 写进 def（预算 1 字段留给 `spawn_group`）。

## 提示
- `Mc.clock.tick_count` 是公开 var（引擎写、包只读）；`_last_attack_tick` 初始化为 `−100` 防首击被冷却。
- 无敌帧测试推进用 `_ticks(n)` 信号等待工具；每次 `attack()` 后 `await` 1 `process_frame` 让 `hurt` 事件结算。
- 耐久扣减复用 W2-04 的 `_damage_tool`（核实签名：`_damage_tool(ctx: Dictionary) -> bool`？若只接挖掘 ctx ⇒ 加 `ctx.hit_entity = true` 分支，不新建函数）。
- 掉落表烘焙：`tar -xf client.jar data/minecraft/loot_table/entities/<id>.json`（已解在 `.cache/jar/`），精简时 `pools[].entries[].functions` 的 `set_count {min, max}` / `looting_enchant` / `random_chance_with_looting` / `fishing_patrol`（忽略）；条件 `killed_by_player` → `requires_player_kill`。
- 测试耐久时 `heal` 走公开方法；僵尸 `max_health 20`。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
（实现者填：曲线表、HP 序列、分量、59 次、掉落分布、偏差，≤ 15 行）

### 最终段（2026-12-06，headless 实跑）
- 命令：`npm run test:gut`（workers 0–3 全量 406 用例）→ 最终 **failures=1→0**；`npm run test:engine` 连续 **2 次全绿**（38 pass / 0 fail / 1 skip，含全量 GUT 门）；`npm run test:fast` 全绿（37 pass）。
- 曲线（手算 = 实测 ±1e-4）：空手 T=5：t=0 → **0.208**（票面 0.2 与公式 0.2+((t+0.5)/5)²×0.8 不自洽，按公式记偏差）、t=2 → 0.4、t=5 → 1.0；剑 T=12.5：t=6 → 0.41632、t=12 → 1.0。
- 无敌帧 HP 序列（canonical 补差口径）：20 →(4)→ 16 →(5,补1)→ **15**（票面 11 与「补 1」自相矛盾，记偏差）→(5 免疫)→ 15 →(到期 5)→ 10 → 新伤计时重置 10；补差 / 免疫均不重置计时；期内更强伤补差不动。
- 击退：水平 0.4、垂直 0.4（实测格/刻）；疾跑满充命中 0.9 且 `_sprint` 清。暴击：剑 4 → **6**（×1.5），mult 0.232 不暴击。
- 木镐 59 次：第 58 次后 `data.damage == 58`、栈在；第 59 次 `item_broke` ×1 + 栈空（每轮钉满充 + 双方归位 + 1 物理帧同步）。
- 掉落：僵尸 ×300 → 腐落实体 202/215/202（count 0 的 1/3 不出实体 ≈200 ✓）、稀有合计 2.5%（铁锭/胡萝卜/马铃薯各摊 0.83%）±；玩家杀 → `mc:xp_orb{value 5}`；非玩家杀 → 无 XP。
- 载荷：`entity_hurt [McEntity, float, Dictionary]`、`entity_died [McEntity, StringName]`、`hurt_by` 在 entity_hurt 后立即更新 ✓；零包 `McEntity.damage(5,{})` 原样扣血 + 事件仍发 + 无击退。
- 偏差登记：① attack 返回名义伤害（契约 2⑧）；② 曲线 t=0 实测 0.208（验收表 0.2 笔误）；③ 无敌帧第二击补 1 → HP 15（票面 11 系把两击全额相加，违补差语义）；④ witch/fuse 跨套件根因 = 上游残留 `world._columns` 致 `McEntities.register`「世界已开」静默拒注册 + witch 用例残留旧玩家吃溅射 / 见证僵尸打死玩家触发 `despawn_far_dist` 远距消失——均修在测试文件（列清空 / 玩家清场 / 摘 victim goal / 引信改 tick_count 差测），引擎零改动。
- 数据新增：`loot/entities/*.json` 16 表（bake-entity-loot.mjs，--verify OK）；vanilla_items.json 补 17 个掉落物品登记。
