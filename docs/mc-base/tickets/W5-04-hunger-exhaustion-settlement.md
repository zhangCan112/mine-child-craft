# W5-04 饥饿 / 饱和 / 疲劳三值结算 + `exhaustion` 钩子 + rule 键全表 + T3
> 依赖：W4-05 合入（getter-only backing 字段 `_health / _saturation / _exhaustion / _air`；`hunger` 普通 var）、W5-03 合入（`vanilla_pack.gd` 熔炉段先合）· 预估 1.5 d · 上游：m1-w5-plan §1.3 / §1.6 · spec §2.2 M1-11 行 · §1.2 判据 · §9.1 生存行 · B2 §1–§2 · V#16–#20/#24 · API §3.3 / §3.11 / §6 T3 · R-02 · 对应验收 B4 · 写域 = C 线

## 目标
生存数值在线：引擎 `McPlayer._survival_tick` 五步结算（**顺序锁死、数值全经 rule、累加经 `exhaustion` 钩子**——引擎零原版数）；VanillaPack 注册 `exhaustion` / `death_penalty` 两钩子 + 本票 11 条 rule；`invulnerable_ticks` 字面改键；`_DEFAULTS` 26 键一次加齐（零包缺省皆非原版数）；零包 T3 断言扩展；API 文档六处一次性同步（§1.6）。

## 契约
1. `mc_player.gd` 生存段：
   - `_survival_tick()`：`_gameplay_tick()` 开头每刻调用（`_dead` 门归 W6-02）。**单一计时器 `_food_timer`**（原版 FoodData 语义，分支优先级 = 快回 > 普通回 > 饥饿伤害 > 清零）：② `T = exhaustion_threshold`，`T > 0` 时 `while _exhaustion >= T：_exhaustion −= T；_saturation > 0 ? _saturation = max(0, _saturation − 1) : hunger = max(0, hunger − 1)`；③ `natural_regeneration && _health < max`：`hunger == 20 && _saturation > 0` → `regen_fast_ticks > 0` 才计时（≤ 0 跳过快回），`≥ regen_fast_ticks` → `f = min(_saturation, regen_fast_cap)`、`heal(f / cap)`、`_exhaust(&"regen", f / cap)`、`_saturation −= f`、计时清零；否则 `hunger ≥ regen_hunger_min` → `≥ regen_ticks` → `heal(1)`、`_exhaust(&"regen", 1)`、清零；④ `hunger == 0` → `≥ starve_damage_interval_ticks` → `_health > starve_min_health` 时 `damage(1, {kind: &"starvation"})`、清零；⑤ 其余分支计时清零；末尾 `_saturation = min(_saturation, hunger)`；有变化才 `stats_changed`。
   - `_exhaust(action: StringName, amount := 1.0)`：`cb = Mc.hooks.get_hook(&"exhaustion")`，有效 → `_exhaustion += float(cb.call(amount, action, self))`。调用点：起跳成功（`_sprint ? &"sprint_jump" : &"jump"`）；疾跑位移（tick 末 `_sprint && wish ≠ 0` → `&"sprint"` × 本刻水平位移米，`_prev_xz`）；`damage()` 实际受伤 → `&"damage:" + String(source.kind)`；回复 → `&"regen"`；破坏有掉落的方块 → `&"mine"`（`internal/break_settlement.gd` 在 `apply_durability` 后加 `player._exhaust(&"mine")`，W4-05 合入后的一行）。`attack` / `swim` 调用点归 W7 / W6-03。
   - 疾跑门槛：`_pre_move` 中 `_sprint = sprint 按下 && hunger > int(Rule.value(&"sprint_hunger_min"))`。
   - `damage()`：`_invuln = int(Rule.value(&"invulnerable_ticks"))`（替代 `Rule.read(…, 10)`；删 `t3_numbers.json` 中 `mc_player.gd` 的 `10` 条目）。
2. `internal/rule_defaults.gd` `_DEFAULTS` **一次加齐 26 键**（本票 11 + W6-01 4 + W6-02 4 + W6-03 6 + W5-02 1），缺省 = 计划 §1.3 表"零包"列（`exhaustion: {}`、`exhaustion_threshold: 0`、`natural_regeneration: false`、`invulnerable_ticks: 0` …）；新字面登记 `file_allow`。
3. `rules.json` 加本票 11 键原版值（`exhaustion` 表 14 项 / 4.0 / true / 18 / 80 / 10 / 6.0 / 80 / 1 / 6 / 10），键序按 §1.3 表；其余 14 键由 W6 各票加。
4. `vanilla_pack.gd` 钩子段（置于熔炉段之后）：`_exhaust_handle = Mc.hooks.set_hook(&"exhaustion", _on_exhaustion)`（`table = Mc.hooks.get_hook(&"rule").call(&"exhaustion", {})`，`float(table.get(String(action), 0.0)) * amount`）；`_death_handle = Mc.hooks.set_hook(&"death_penalty", func(_p): return {"drop_inventory": not bool(_rule(&"keep_inventory", false)), "xp": 1.0})`（引擎流程 W6-02）；`_teardown` reset 两句柄。
5. 文档（一次性、逐字）：`engine-api-v0.1.md` ① §3.2 `smelt_result(input_id) -> McRecipe`（null = 无）② §3.3 `feed` 句加"增量"③ §3.6 "计划刻随之冻结并随存档保存"→"计划刻随之冻结、**不随存档**；包按自身存档片段在 `world_started` 后重排"④ §3.10 表加 `furnace_progress [pos: Vector3i, burn: float, cook: float]` 行⑤ §3.11 `rule` 行列出 26 键（计划 §1.3 表）⑥ §9 加 v0.1.5 行（2026-12-04；M 177 / N 28 / D 54 不变）；`api_registry.json`：`version "0.1.5"` + `smelt_result` 返回类型串，成员数不变。
6. `tests/gate/test_t3_zero_pack.gd` 加：26 键 `rule(name, "x")` 回缺省；`damage(5)` 后立即再 `damage(5)` 回 true（零包无敌帧 0）；`hunger = 3` 按疾跑键仍疾跑（门槛 0）；`_survival_tick` 跑 1000 tick 饥饿 / 饱和 / 疲劳 / 生命不变、`stats_changed` 0 次。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1 M 177 / D 54；T2；T3 含新键；T8 不增；module-header）。
2. `GUT(unit/test_survival.gd)`（夹具：`load(vanilla)` **先于** `start_world`；玩家入已就绪列；`Input.action_press("mc_sprint"/"mc_move_forward")` 驱动；注入用 `damage / heal` 或白盒 `obj.set("_saturation", 0)`）：① 疾跑累计 40 m → `_exhaustion` 达 4 → 饱和 5 → 4、疲劳 −4；② 饱和 0、疲劳 3.95 时挖 1 块（有掉落）→ 饥饿 −1；③ 饥饿 18、血 10 → 80 tick 回 1 HP、疲劳 +6；④ 饥饿 20、饱和 6、血 10 → 10 tick 回 1 HP、饱和 0、疲劳 +6，之后转普通 80 tick；⑤ 饥饿 0、血 10 → 每 80 tick −1 至 1 HP 停；⑥ 饥饿 6 按疾跑 → `_sprint == false`，饥饿 7 → true；⑦ 无敌帧：`damage(3)` 后 5 tick 内 `damage(3)` 回 false、`damage(5)` 回 true 且 `_health == 12`（补差 2），10 tick 后 `damage(3)` 回 true；⑧ 跳一次 +0.05、疾跑跳 +0.2；⑨ `damage(fall)` 不加疲劳、`damage(attack)` +0.1；⑩ 静止 100 tick `stats_changed` 0 次、四值不变。
3. `GUT(gate/test_t3_zero_pack.gd)` 全绿；`GUT(unit/test_player_physics.gd / test_hud_components.gd / test_mining.gd)` 回归绿。
4. 文档：§1.6 六处 `grep` 命中；`api_registry.json` version 0.1.5；`node --test test/mc-engine/t1-api-registry.test.js` 绿。
5. 票尾 `## 实测记录`：用例数、`_DEFAULTS` 新键数、文档六处打钩、偏差。

## 不要做
- 不做进食 / 溺水（W6-01）、死亡流程（W6-02）、游泳（W6-03）、`attack` 疲劳调用点（W7）；不做饥饿效果 / 饱和衰减（状态效果 M4）；不做难度缩放（`damage_amount` 钩子本周不注册）。
- 不把 `max_health / max_hunger = 20` 数据化（结构字面，M2 再议）；不加公开成员；不改 `attack()` / `motor`。

## 提示
- `Rule.value` 对未知名 `push_error`：先加 `_DEFAULTS` 再写读点；`exhaustion_threshold / regen_ticks / regen_fast_ticks / starve_damage_interval_ticks` 为 0 ⇒ 对应分支跳过；`regen_fast_cap` 零包缺省 **1.0**（作除数，勿为 0）。
- `_exhaustion` 是 float：`>=` 比较、`while` 结算（一刻可跨多个阈值）。
- 疾跑位移 = tick 末 `global_position` 水平差（`_prev_xz`），别用 `wish × 常量`。
- backing 字段口径（W4-05）：写入点全写 `_health / _saturation / _exhaustion / _air`；`hunger` 直接赋值；测试注入同口径。
- 分支互斥靠 `if / elif`：快回成立时不再判普通回与饥饿伤害（原版 FoodData 语义）。
- `break_settlement.gd` 只加一行 `player._exhaust(&"mine")`（drops 非空时），其余不动。

## 实测记录
- 2026-12-04（续做完成，impl-w5-04b）：
- `_DEFAULTS` 新增 26 键（本票 11 + W6-01 4 + W6-02 4 + W6-03 6 + W5-02 1；零包缺省皆非原版数，`regen_fast_cap` 缺省 1.0 作除数）；VanillaPack `rules.json` 本票 11 键原版值（exhaustion 表 14 项 / 4.0 / true / 18 / 80 / 10 / 6.0 / 80 / 1 / 6 / 10）；`t3_numbers.json` 删 `mc_player.gd` 的 `10` 字面登记、`t2-allow.json` 登新字面。
- 用例：`GUT(unit/test_survival.gd)` **10/10 绿**（单跑 junit：tests=10 failures=0；①–⑩ 全过，含疾跑 40 m 饱和 5→4、挖块跨阈值饥饿 −1、普回 80t/快回 10t + regen 疲劳 6、饿至 1 HP 停、疾跑门槛 6/7、无敌帧补差、跳 0.05/疾跑跳 0.2、fall 0/attack 0.1、静止百刻 0 事件）。`GUT(gate/test_t3_zero_pack.gd)` 5 用例全绿（26 键零包缺省、无敌帧 0 连伤、门槛 0、千刻四值不变）。回归：`test_player_physics.gd` 18/18、`test_hud_components.gd` 7/7 绿；`test_mining.gd` 2 红 = W5-03 在途 `test_furnace.gd` 污染（见下）。
- 文档六处 ✓：§3.2 `smelt_result -> McRecipe` / §3.3 `feed` 增量 / §3.6 计划刻不随存档 / §3.10 `furnace_progress` / §3.11 rule 26 键 / §9 v0.1.5 行；`api_registry.json` version "0.1.5"；`node --test test/mc-engine/t1-api-registry.test.js` 绿（M 177 / N 28 / D 54）。
- `node --test`：除 `godot-headless.test.js` 外 37 绿；T8 棘轮 49 = 基线 49 不升；`--import` 零错误。
- 偏差/在途红：全量 GUT 红（furnace/held_item/inventory_screen/light_edit/mining/place/streaming/survival 各 1–2 用例）全部溯源到 **W5-01/W5-03 在途文件**：`test_furnace.gd:177` lambda `bool(Vector3i)` 报"Nonexistent 'bool' constructor"（经 mc_clock 全局 tick 派发，GUT Unexpected Errors 监视把错误记到当时在跑的用例头上 → 跨套件污染），且该文件/`held_item.gd` 在实测时正被 W5-03 同步编辑出现 Parse Error。本票写域内文件单跑均绿，`npm test` 红项不在本票范围（只报告，不改）。
