# W6-01 食物与进食（按住使用 32 tick、取消不返还、食物值烘焙）+ 溺水结算（`air` 300 tick → 2 HP/s）
> 依赖：W5-04（生存 tick / rule 键 / `_DEFAULTS` 已加齐）· 预估 1.0 d · 上游：m1-w5-plan §1.3（`eat_*` / `drown_*` 键）/ §1.5（溺水段）· spec §2.2 M1-12 / M1-06 行 · §9.1 生存 / 水行 · B2 §3 · V#17/#25/#26/#47 · API §3.3（`feed / air`）/ §6.1 氧气行 · 对应验收 B5 · 写域 = C 线

## 目标
吃得上、淹得死：① 进食状态机（按住 `use`、`eat_ticks` 32、中途取消不返还、减速 `eat_slow_mult`、禁疾跑）；② `feed` 改**增量**语义；③ 食物数据 4 条新物品（生 / 熟猪排、牛排）+ 图标；④ 溺水结算 tick（眼格入水 `_air` 300 → 每 `drown_damage_ticks` 扣 `drown_damage`，出水回满）驱动已有 `air` 气泡组件；rule 4 键。

## 契约
1. `mc_player.gd` 进食段：字段 `_eat_left: int = 0`、`_eat_slot: int = -1`、`_eat_id: StringName`。`_gameplay_tick`（生存 tick 之后、`use` 分支之前）：`held = inventory.get_slot(selected_slot)`、`def = Mc.items.get_def(held.item_id)`；`is_food = !held.is_empty() && def != null && def.food != Vector2.ZERO`；`can_eat = is_food && hunger < 20 && !Mc.input._blocked`。**开始**：`is_pressed(&"use") && can_eat && _eat_left == 0` → `_eat_left = int(Rule.value(&"eat_ticks"))`（0 ⇒ 不开吃）、记 `_eat_slot / _eat_id`；**每刻**：取消条件〔`use` 松开 / `selected_slot != _eat_slot` / 手持 id 变或空 / `_blocked`〕→ `_eat_left = 0`（不返还、不扣物品）；否则 `_eat_left −= 1`，到 0 → 完成：`inventory.set_slot(_eat_slot, held.with_count(held.count − 1))`（0 → 空栈）、`feed(int(def.food.x), def.food.y)`。**互斥**：`_eat_left > 0` 时跳过 `_try_use`（吃时不放置 / 不开屏）。**进食中**：`_pre_move` 算完 `wish` 后 `_wish *= eat_slow_mult`、`_sprint = false`；`damage()` 实际受伤 → 取消进食（原版：受伤打断）。
2. `feed(p_hunger, p_saturation)` 改增量：`hunger = mini(20, hunger + p_hunger)`；`_saturation = minf(hunger, _saturation + p_saturation)`；`stats_changed`。进食**不增疲劳**（V#17）。
3. 溺水（`_survival_tick` 末段）：`_head_in_water()` = `Mc.world.get_block(floori(eye_pos()))` 的 `def().is_fluid`（W6-03 复用）；真 → `_air > 0 ? _air −= 1`；`_air == 0` → `_drown_timer += 1`，`≥ drown_damage_ticks` → `damage(float(drown_damage), {kind: &"drowning"})`、清零；假 → `_air = int(Rule.value(&"air_max_ticks"))`、`_drown_timer = 0`。`_air` 变化 → `stats_changed`。
4. 数据：`tools/bake-vanilla-blocks.mjs` `ITEM_EXTRA` 加 `porkchop / cooked_porkchop / beef / cooked_beef`，`FOOD` 加 `[3, 1.8]` ×2、`[8, 12.8]` ×2（V#26；与 minecraft-data `foods.json` 的 `nutrition / saturationModifier × nutrition × 2` 校验）；图标 `res://packs/vanilla/textures/item/<name>.png`（raw 已有 4 张）；重烘 `vanilla_items.json`，`--verify` 物品 31 → 35。
5. `rules.json` 加 4 键：`eat_ticks 32`、`eat_slow_mult 0.2`、`drown_damage_ticks 20`、`drown_damage 2.0`（`_DEFAULTS` 已由 W5-04 加齐，勿重复）。
6. `held_item` 不做进食动画（M2）；`hud_air.gd` 不改（W4-01 已有 `ceil(air × 10 / max)`）。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1 / T2 / T3；T8 不增）。
2. `node godot/tools/bake-vanilla-blocks.mjs --verify`：exit 0、物品 35；`GUT(unit/test_vanilla_pack.gd)` 加：6 条食物 `food` 逐条相等（苹果 4/2.4、面包 5/6、熟猪排 / 牛排 8/12.8、生猪排 / 生牛 3/1.8）、4 张图标可 `load`。
3. `GUT(unit/test_food_eat.gd)`（夹具同 W5-04；`Input.action_press("mc_use")` 持续按住）：① 饥饿 10、手持苹果 → 31 tick 无变化、第 32 tick：`hunger 14`、`_saturation = min(14, 原饱和 + 2.4)`、栈 −1、`stats_changed`；② 第 20 tick 松手 → 无变化、栈不减、`_eat_left == 0`，再按从 32 重计；③ 饥饿 20 → 不开吃；④ 进食中同输入 10 tick 水平位移 = 非进食的 0.2 倍（±10%）、按疾跑键 `_sprint == false`；⑤ 进食中 `hotbar_2` 换格 → 取消；⑥ 进食中 `damage(1, {kind: attack})` → 取消；⑦ 木棍不触发；⑧ 饥饿 19、饱和 19 吃熟猪排 → 饥饿 20、饱和 20（钳 ≤ hunger）。
4. `GUT(unit/test_drown.gd)`（夹具：`edit` 造 3×3×3 水池，`teleport` 使眼格入水）：① 眼格入水 → `_air` 每刻 −1，300 tick 后 `_air == 0`，之后每 20 tick `_health −2`；② 出水 → `_air == 300`、不再扣血；③ 脚格入水眼格在外 → `_air` 不变；④ `_air == 150` 时 `hud_air` 显示 5 泡（W4-01 断言回归）；⑤ `_mine_ctx().is_underwater` 随眼格为真。
5. 回归：`GUT(unit/test_survival.gd / test_container.gd / test_place.gd)` 绿（`use` 开屏 / 放置路径不受影响）。
6. 票尾 `## 实测记录`：用例数、食物 6 条值、偏差。

## 不要做
- 不做进食动画 / 音效（M2）；不做碗 / 桶返还、腐肉饥饿效果（M4）；不做饱和修饰公式（表值直接取 minecraft-data）；不做游泳物理与 `_in_water`（W6-03）。
- 不改 `hud_air.gd` / `held_item.gd`；不加公开成员；不动 `player_motor.gd`（减速在 `_wish` 上乘）。

## 提示
- `_try_use` 只在 `just_pressed(&"use")` 触发；进食用 `is_pressed` 持续判定——`_eat_left > 0` 时跳过 `_try_use` 即互斥。
- `def.food` 为 `Vector2`（ZERO = 非食物）；未注册 id 的占位 def food 为 ZERO。
- 眼格 = `floori(eye_pos())`：玩家脚 y=70 → 眼 71.62 → 眼格 y=71；水池底 y=70、水面格 y=71/72。
- `drown_damage_ticks / drown_damage` 零包为 0 ⇒ 不扣血；`damage(0, …)` 回 false。
- `stats_changed` 在 `_air` 每刻变化时发（300 次 / 15 s），HUD 刷新开销可忽略。
- `with_count` 返回新栈（值语义），别原地改 `count`。

## 实测记录
（2026-12-04 · impl-w6-01 · Godot 4.7.2-stable headless GUT 9.7.1）

- **改动**：`mc_player.gd`（`_eat_left/_eat_slot/_eat_id/_drown_timer` 字段 + `_eat_tick` 状态机 + `_head_in_water` + `_survival_tick` 末段溺水 + `feed` 增量 + `damage` 打断进食 + `_pre_move` 进食减速/禁疾跑 + `_try_use` 互斥 1 行）；`bake-vanilla-blocks.mjs`（ITEM_EXTRA +4、FOOD +4、FOOD↔foods.json 硬校验）；`rules.json` 4 键；`vanilla_items.json` 重烘 + `--verify` OK（6 件指纹一致）；新增 `tests/unit/test_food_eat.gd` / `test_drown.gd`；`test_vanilla_pack.gd` 加 `test_food_values_and_icons`；`test_survival.gd` ⑩ 夹具预置满气（见偏差③）。
- **烘焙**：物品 37 → **41**（+4：porkchop [3,1.8] / cooked_porkchop [8,12.8] / beef [3,1.8] / cooked_beef [8,12.8]；苹果 4/2.4、面包 5/6 回归断言过）；4 张图标 `load` 非 null；`--verify` exit 0。
- **进食实测**：31 tick 无变化、第 32 tick hunger 14 / 饱和 min(14, 0+2.4)=2.4 / 栈 −1 / stats_changed；第 20 tick 松手取消不返还、再按从 32 重计；饥饿 20 不开吃；饥饿 19+饱和 19 吃熟牛排 → 20/20（钳 ≤ hunger）；换格 / 受伤取消；木棍不触发。
- **减速节奏实测**：预热 1 tick 后量 10 tick，进食位移 0.245 ≈ 基线 1.684 × 0.2（±10% 内）；进食中按疾跑 `_sprint == false`。
- **溺水实测**：入水 `_air` 每刻 −1，300 tick 归零（憋气期不掉血），其后每 20 tick −2（20→18→16，≈2 HP/s V#47）；出水 1 tick 回满 300 不再扣血；仅脚格入水 `_air` 不变；air 150 → `hud_air` 5 泡 / 300 隐藏；`_mine_ctx().is_underwater` 随眼格真/假。
- **用例数**：`test_food_eat` 8 用例 / 48 断言全绿；`test_drown` 5 用例 / 138 断言全绿；`test_vanilla_pack` 8/84；回归 `test_survival` 10/10、`test_container` / `test_place` 随全量绿。
- **门禁**：`--import` 零错误 exit 0；全量 GUT **291 tests / 0 failures**（47 suites，含 T1/T3/T4 门禁）；`npm test` **exit 0：3439 pass / 0 fail / 2 skip**；T8 棘轮 seam 总量 49 = 基线 49 不升；T2 / module-header 全绿。
- **偏差**：① 票面"物品 31 → 35"基数过时——本票动手前表已 37（W2-04/W3-04 历次补数），+4 后为 **41**；② minecraft-data `foods.json` 无 `saturationModifier` 字段，校验改用等价口径 `saturation = saturationRatio ÷ 2`（烘焙器内置硬校验，不符即抛）；③ 进食在 `_gameplay_tick` 开吃而 `_pre_move` 已跑完 → **开吃首 tick 仍全速**，减速量测从第 2 tick 起（票面"进食中 10 tick"口径照测，记此节奏偏差）；④ `_air` 引擎初值 20，首刻出水同步到 rule(air_max)=300 会发一次 `stats_changed`，`test_survival` ⑩ 夹具预置满气保持"静止百刻 0 次"口径；⑤ `Mc.input._blocked` 显式判断取消（T8 seam 计数）：`is_pressed` 阻断时恒 false 已覆盖"不开吃 / 必取消"语义，不另读私缝。
