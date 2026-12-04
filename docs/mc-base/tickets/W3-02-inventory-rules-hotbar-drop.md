# W3-02 36 格规则：快捷栏 1–9 / 滚轮 / Q / Ctrl+Q / 库存存档
> 依赖：— · 预估 1.0 d · 上游：m1-w3-plan §1.9（输入阻断接口）、spec-v0.1 §2.2 M1-08、§6.1 快捷栏行（1–9 / 滚轮）、§6.3（丢弃 Q）、B2 §4（丢弃 1 / 整组）、API §3.3（`inventory` / `selected_slot`）、§3.9（`hotbar_1…9` / `drop`）、W2-05 契约 1（drop 动作未落地部分）· 对应验收 A2 · 写域 = B 线

## 目标
玩家侧 36 格规则补齐（W2-05 坑③ 留下的部分）：数字键 1–9 与滚轮切换选中格、Q 丢 1 个 / Ctrl+Q 丢整组（`thrown` 实体，拾取延迟 40）、库存随存档 round-trip、HUD 需要的三条节拍 `rule` 键；顺手落 `McInput._set_blocked`（W3-03 只调用）与 Wyvernbox 依赖的两个空绑定动作。

## 契约
1. `godot/project.godot` `[input]`（**本计划只许本票改此文件**）：加 `mc_hotbar_1` … `mc_hotbar_9`（`physical_keycode` = KEY_1 … KEY_9，即 49 … 57；格式照既有 `mc_drop` 多行写法）；加空绑定 `inventory_more={ "deadzone": 0.2, "events": [] }`、`inventory_less={ "deadzone": 0.2, "events": [] }`（同格式；Wyvernbox `Input.is_action_pressed(&"inventory_more")` 对不存在动作每次点击报错；W3-01 依赖）。
2. `McInput`（8 成员不变）：内部 `_wheel: int`、`_blocked: bool`；`_input` 收到 `InputEventMouseButton` 且 `button_index ∈ {MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN}` 且 `pressed` → `_wheel += 1`（上 = 前一格）/ `-= 1`；`_take_wheel() -> int`（返回并清零）；`_set_blocked(b: bool)`；`is_pressed / just_pressed` 在 `_blocked` 时回 `false`，`move_vector / look_delta` 回零（W3-03 开屏时调用）。
3. `McPlayer._gameplay_tick`（23 成员不变）开头处理 `Mc.input`：① `_take_wheel()` ≠ 0 → `selected_slot = wrapi(selected_slot + w, 0, 9)`；② `hotbar_1…9` 任一 `just_pressed` → `selected_slot = k - 1`；③ `drop` `just_pressed` → `_drop_selected(all := Mc.input.is_pressed(&"sprint"))`：选中栈空 → 返回；`n = count if all else 1`；`Mc.entities.spawn(&"mc:item", eye_pos() + look × 0.3, {stack: stack.with_count(n) 的字典, thrown: true})`（初速 / 拾取延迟由实体按 `item_throw_speed` / `pickup_delay_thrown_ticks` 处理，W2-05）；`inventory.set_slot(selected_slot, stack.with_count(count - n))`。选中格变化 → `stats_changed.emit(self)`（HUD 绑此，不轮询）。
4. 存档：`McInventory`（7 成员不变）加上划线 `_to_array() -> Array`（逐槽 `[String(id), count, data]`，空栈 = `[]`）/ `_from_array(a) -> void`（长度 ≠ size → `push_error` 忽略；成功后 `changed.emit()`）；`McPlayer._save_dict()` 加 `"inventory"`，`_load_dict` 恢复后 `stats_changed.emit(self)`。
5. rules：`packs/vanilla/rules/rules.json` 加 `"item_name_hold_ticks": 40, "item_name_fade_ticks": 10, "hand_swing_ticks": 6, "air_max_ticks": 300`（原版：物品名 ≈2 s 后 ≈0.5 s 淡出；挥手 6 tick；气息 300 tick，V#47）；`internal/rule_defaults.gd` 对应零包缺省取**非原版值**（`10 / 2 / 4 / 20`，理由"零包结构缺省"）；改后跑 `node godot/tools/bake-vanilla-blocks.mjs` 只为重刷 `bake-manifest.json`（`git status` 须只显示 rules.json + bake-manifest.json 变化，blocks / items 两表逐字节不变）。
6. T3 登记：`godot/tools/t3_numbers.json` `file_allow["res://mc_engine/public/mc_player.gd"]["9"] = "快捷栏格数（结构）"`。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1：McInput 8 / McPlayer 23 / McInventory 7 不变；T3 绿；`node godot/tools/bake-vanilla-blocks.mjs --verify` exit 0）。
2. `GUT(res://tests/unit/test_inventory_rules.gd)`（夹具照 `test_player_physics.gd`：平地 + 玩家 + `physics_rules`；`Input.action_press` 后跑 3 物理帧 + 1 `process_frame` 推进 1 tick）：① `mc_hotbar_5` → `selected_slot == 4`；`Mc.input._input(wheel_down)` 两次 → 下一 tick `== 6`；槽 8 向下 → 0；槽 0 向上 → 8；② 选中格 `oak_planks ×10`，`mc_drop` 一帧 → 槽 9 个、场景多 1 个 `mc:item`（`data.stack.count == 1`、`thrown == true`、`_pickup_delay == rule("pickup_delay_thrown_ticks") == 40`，白盒）；`mc_drop` + `mc_sprint` 同按 → 槽空、实体 count 9；③ 空手 `mc_drop` → 无实体、无报错；④ 存档：放 3 栈（含 `data {"damage": 3}` 的 `wooden_pickaxe`）→ `await Mc.save.save(1)` → `end_world(false)` → `Mc.save.load(1)` + 起世界 → 36 格逐项相等（id / count / data）；⑤ `stats_changed`：切槽发出 ≥ 1 次；静止 10 tick 不发。
3. 阻断：`Mc.input._set_blocked(true)` 时按住 `mc_attack` → `is_pressed(&"attack") == false`、`move_vector() == Vector2.ZERO`；解除后恢复。
4. rule：vanilla 下 `rule("item_name_hold_ticks") == 40`、`rule("air_max_ticks") == 300`；零包（T3 夹具）分别 `== 10 / 20`。
5. 票尾 `## 实测记录`：各 tick 实测、存档 round-trip 结果、`git status` 清单。

## 不要做
- 不做 HUD 显示（W4-01）、屏幕内槽位操作（W3-01 / W4-02）、丢弃动画 / 名字提示；不改 McInput / McPlayer / McInventory 成员数；不把 40 / 10 / 6 / 300 写进引擎（经 rule）；不改 `mc:item` 实体行为（W2-05 已定）。
- 不做 Shift+Q / 其它修饰键；不改 `packs/vanilla/{blocks,items}`；不碰 `addons/**`、A 线文件。

## 提示
- `wrapi(v, 0, 9)` 环绕；动作名 = `mc_` + 语义名（`McInput._action_name`）；`Mc.game.player` 已落地，直接用（W2-05 坑③的反射读法作废）。
- 实体 `thrown` / `_pickup_delay` 字段名以 `mc_entity.gd` 实装为准（先 grep `thrown`）；eye / look 取法照 `look_target()`。
- 滚轮事件构造：`var ev := InputEventMouseButton.new(); ev.button_index = MOUSE_BUTTON_WHEEL_DOWN; ev.pressed = true` 后直接调 `Mc.input._input(ev)`（白盒）。
- `bake-vanilla-blocks.mjs` 会重写两表——跑完用 `git diff --stat` 确认只有 rules / 清单变化；若有第三件变化即停、上报。
- 回执成员变量接（计划 §4.6）；`after_each`：`Input.action_release` 全部、删 `user://mc/slot*`、`end_world(false)`。

## 实测记录
- 改动：project.godot（mc_hotbar_1…9 + 空绑定 inventory_more/less）、mc_input.gd（_wheel/_take_wheel/_set_blocked + 阻断回空）、mc_player.gd（_hotbar_tick/_drop_selected/_HOTBAR_N + _save/_load_dict inventory）、mc_inventory.gd（_to_array/_from_array）、rule_defaults.gd（10/2/4/20）、rules.json（40/10/6/300）、bake-manifest.json 重刷、t3_numbers.json（rule_defaults"10"、mc_player"9"/"0.3"）、新增 tests/unit/test_inventory_rules.gd。
- `--import` exit 0，无 SCRIPT ERROR/Parse Error。
- GUT(-gtest test_inventory_rules.gd)：8/8 通过；全量 163 tests / 20750 asserts，除 test_inv_bridge.gd 9 红（W3-01 A 线并行文件"load_state in Nil"等，非本票写域）外全绿。
- ① hotbar_5→selected 4；下滚×2 4→6；槽 8 下滚→0；槽 0 上滚→8。② Q 丢 1：槽剩 9、实体 1（count 1、thrown true、_pickup_delay 39–40，同 tick 末已被 clock 减 1）；Ctrl+Q 槽空、实体合计 10。③ 空手 Q 无实体无报错。⑤ 切槽 stats_changed ≥1、静止 10 tick 0 次。
- 阻断：_set_blocked(true) → attack 假 / move_vector 零 / look_delta 零，解除恢复。
- rule：vanilla 40/10/6/300；零包 10/2/4/20；inventory_more/less 动作存在。
- ④ 存档：save(1) 时 Mc.game.player 临时挂载测试玩家（生产侧 player 恢复调用在 W3-03+），36 格 id/count/data 逐项相等、wooden_pickaxe damage==3、selected_slot==3 round-trip。
- 坑：bake 重跑会把 vanilla_items.json 重排并抹掉 HEAD 的 6 个补数物品（gravel/oak_sapling/wheat_seeds/raw_copper/lapis_lazuli/redstone，HEAD 文件还带 BOM）→ 已 checkout 恢复两表逐字节不变，按工具同款指纹逻辑重刷 manifest，`--verify` exit 0。
- 契约 6 的 key 票面写 res://…；T3 按 godot/ 相对路径匹配 → 登记在既有 godot/mc_engine/public/mc_player.gd 条目（"9"/"0.3"）+ rule_defaults.gd 加"10"。
- git status 本票面 = 上列 9 件；mesh_gen_bridge / vendor.json / internal/hud/ / test_inv_bridge.gd 等为并行 W2-07b / W3-01 文件，未触碰。
