# R1-03 GUT 顺序依赖 8 处根因与隔离
> 依赖：R1-06 先合（同文件 `spawn_engine.gd`）· 预估 1.5 d · **棘手项（lead 派 5.4：共享状态定位 + 正反两序反证）** · 上游：m1-5-plan §1.2 · W11-01 票尾第 13 条 · `world_reset.gd` · `godot-headless.test.js` 注释 L49–51 · 对应验收 ②
> 写域：`godot/tests/**/*.gd` · `godot/tests/unit/helpers/world_reset.gd` · 引擎共享状态复位（**只许纯复位、无行为变化**，改哪行登记票尾）· `godot-headless.test.js` 仅临时分桶（R1-04 定稿）

## 目标
W11-01 按实测权重重分桶后暴露的 8 处同进程顺序依赖红，逐处走「最小复现 → 共享状态 → 隔离 → 正反两序反证」，根治后按实测重分桶全量绿，为 R1-04 铺路。

## 契约
1. **8 处清单**（W11-01 票尾第 13 条；R1-03 先复现再定性）：① `test_passive_day_spawn`（passive_day_spawn / passive_cap）② `test_passive_aquatic::cod_swim_range` ③ `test_goal_selector::nav_flat` ④ `test_hud_*::item_name_hold_fade` ⑤ `test_goals_move::avoid` ⑥ `hud_touch_screens` 拖出丢弃 ⑦⑧ 实测补全（W11-01 写「共 8 红」，上述点名 6 组——先跑实测重分桶把 8 个用例名**逐条**列出，缺的补齐）。
2. **方法学（每处必填表，入票尾）**：`用例 | 复现序（A→B 红，B→A ?） | 共享状态（文件:成员） | 机制一句话 | 隔离落点 | 反证（两序绿）`。
3. **复现工具** `godot/tools/gut_pair.gd`（或 `GUT_SELECT=a.b,c.d` 两套件同进程）：`--pair a.gd b.gd` 与 `--pair b.gd a.gd` 各跑一次，输出红/绿矩阵；不占全量窗口（单进程 ≤ 60 s）。
4. **共享状态候选清单**（按序排查）：`McEntities._defs`（def 登记，W11-01 第 12 条已见 `llama_spit` 同病）/ `_spawn_rng` 与 `_visual_cache` / `McHooks` 单赢家（rule / can_spawn 赢家残留）/ `Settings.skin` + `user://mc/settings.cfg` / 存档槽 `user://mc/slot*` / autoload `static var`（`rg 'static var' godot/mc_engine`）/ `InputMap` `mc_*` 动作 / `ProjectSettings` 帧预算（`world_reset` 已复位）/ `Mc.game.player` 残留（已复位）/ `McClock` 时间 / 天空光缓存。
5. **隔离落点优先级**：① 套件 `before_each` 自带夹具（登记 def / 包 / rule / 实体）——**首选**；② `world_reset.reset()` 补清场项（带注释写明根因用例）；③ 引擎侧复位函数（如 `McEntities.reset_rng(seed)`）——须 lead 知会，纯复位不改玩法。
6. **全量验证**：按实测权重临时重分桶（本地改 `BASELINE_SEC`，不提交）→ `npm run test:gut` 全量绿 ≥ 1 遍；再对 8 处逐对正反两序跑绿。

## 验收
1. 8 处根因表齐（每处有「共享状态 文件:成员」与「反证两序绿」）。
2. 实测重分桶下 `test:gut` 全量 ≥ 1 遍绿（GUT 531 例 0 失败 70 套件）；原分桶亦绿（无回归）。
3. 新增/改动的夹具不依赖其它套件先注册（`GUT_SELECT=单套件` 每个涉事套件单独跑绿）。
4. `npm run test:fast` 绿；T1 / T3 / T8 基线不动（若引擎加公开复位成员 ⇒ M 179→180 须 lead 批，与 R1-06 合并审批）。
5. 票尾 `## 实测记录`：8 处表、改引擎的行号清单、全量秒数、偏差。

## 不要做
- 不改断言阈值 / 不删用例 / 不 skip 换绿。
- 不改玩法数值（`_DEFAULTS` / rule / 存档格式）。
- 不在本票定稿分桶权重表（R1-04）；不提交临时 `BASELINE_SEC`。
- 不碰 `test_turtle_amphibious` / `test_e2e_fox` 两处非顺序依赖红（W11-01 第 13 条，归 W11-02）。

## 提示
- 复现命令：`$env:GUT_SELECT='passive_day_spawn'; npm run test:gut`（test-speed.md §四）；两套件逗号并列。
- 常见机制：A 套件 `load("vanilla")` 后未 unload ⇒ B 套件以为「未加载」或反之；A 套件注册钩子后 B 的 `get_hook(&"rule")` 拿到 A 的赢家；A 改 `Settings` 未复原。
- 隔离写法样例：`before_each` 里 `Mc.packs.load("res://packs/vanilla")` + `after_each` 里 `world_reset.reset(self)`。
- 先跑 `rg -n "static var" godot/mc_engine godot/tests` 列出进程级状态，再逐处对照。

## 实测记录
**阶段一（静态根因分析，未跑 Godot——R1-02b 独占窗口；前实现者中断后续做，落盘未提交）**。共享状态均指同进程 autoload 级；「隔离」全部落在测试侧（`world_reset.reset_all` / 夹具），**引擎零改动**。

| # | 用例 | 共享状态（文件:成员） | 机制 | 隔离落点 | 反证 |
| --- | --- | --- | --- | --- | --- |
| ①② | spawning `passive_day_spawn` / `passive_cap` | `mc_world.gd:_generators/_gen_owner`（owner 空，不随包回滚） | `test_terrain_plains::test_generation_fast_path` 的 GenProbe 泄漏 ⇒ 后续每个生成列多一块石头，ground≠grass_block，被动刷怪全拒 | `test_terrain_plains`：探针走 `gen_probe` 登记窗 + after_each `_rollback`；`reset_all` 清 `_generators/_gen_owner` | 待窗口 |
| ③ | `passive_aquatic::cod_swim_range` | `mc_clock.gd` 昼夜（autoload，`plain_night` 留 18000） | 零包 `set_time_of_day(0)` 无效 ⇒ 后续套件夜里开局，刷怪引擎往夹具世界刷敌对 | `plain_night.teardown` 卸包前回 `NOON`；`reset_all` 卸包前回 `NOON`；涉事套件 before_all 自带 NOON | 待窗口 |
| ④ | `goal_selector::nav_flat` | `Engine.physics_ticks_per_second`（`test_clock` 提到 240 不还原） | 改 move_and_slide 积分步长 | `test_clock.after_all` 回 60；`reset_all` 复位 | 待窗口 |
| ⑤ | `hud_*::item_name_hold_fade` | `mc_hooks.gd:_entries`（泄漏 rule 钩子，捕获失效前任赢家）+ `settings.gd:_values`（skin） | 引擎读 rule 回退结构缺省 ⇒ hold 40 变 10；选皮依赖上游 Settings | `reset_all` 清整表 + Settings 回缺省不置脏；`test_hud_components.before_all` 显式 `set_skin(java_desktop)`（零包下 `set_skin(java_desktop)` 必落 mc_bare，故「skin 回 java_desktop」= 套件自带给夹具，非 reset_all 职责） | 待窗口 |
| ⑥ | `goals_move::avoid` | 同 ④ + 泄漏 rule 钩子 | 同上 | `test_goals_move.after_each` → `reset_all` | 待窗口 |
| ⑦ | `hud_touch_screens` 拖出丢弃 | 昼夜（同 ③）+ `mc_entities.gd:_visual_cache/_pending` + `mc_input.gd` 触控态 | 夜里 `Mc.entities.all().size()` 漂移 | before_all `NOON`；after_all `reset_all`（实体缓存 / `_clear_touch` / `_blocked`） | 待窗口 |
| ⑧ | 实测补全（W11-01 的 turtle_amphibious 归 W11-02） | — | 乱序两遍跑出即补 | — | 待窗口 |
| 附 | def 登记顺序依赖 | `mc_entities.gd:_defs/_def_owner` | `goal_fixture` static `_defs_done` 门在卸包回滚后永久失效 ⇒ spawn 得 null | `register_defs` 按 `_defs` 实况补登（走 `_loading_id` 登记窗，owner `test:goal_fixture`）；`reset_all` 摘除该 owner 的 def，防撞 vanilla「重复 id」 | 待窗口 |

- `reset_all()` 清单：`NOON`（卸包前）→ `reset()`（关屏 / 释放 `Mc.game.player` / 流式器 / `_end()` / 卸包 / 清实体 / mc_* 动作 / 可选删槽）→ 钩子表清空 → `Mc.events.off_all(test)` + 失效订阅 → Settings 回缺省 → tps 60 → 生成器表清空 → 实体缓存 / 挂起表 / `_test_player` + 夹具 def 摘除 → 触控态 / 指针。
- 接入：原 `reset(` 的 11 套件（streaming / survival / food_eat / drown / block_updates / light_edit / save / water_swim / clock / day_one_loop / death_respawn）统一改 `reset_all(`；另 `test_hud_touch_input` / `test_hud_touch_skin` after_all 加 `reset_all`。`plain_night.teardown` 已含 ⇒ 全部 hostile / passive_e2e 套件覆盖。
- `godot-headless.test.js`：`GUT_SHUFFLE=<seed>` → mulberry32 脚本级乱序 + 轮询分桶（SHARED_USER_DIR 仍 worker 0），种子入 summary.json；`package.json` 加 `test:gut:shuffle`（日期 seed +1/+2 两遍）。
- 自检：`npm run lint:gd` Success；`npm run test:fast` 62/62 绿（T1 / T3 / T8 基线不动）。

**阶段二（Godot 窗口 2026-12-07 20:40–22:50；乱序 seed 2026128 / 2026129 = `npm run test:gut:shuffle` 两遍）**
- 包装器「卡死」定性：非挂死——乱序轮询分桶把存档组（≈400 s）+ `test_spawning`（604 s）全塞进 worker 0，1200 s 超时 SIGKILL，两遍 × 20 min 看似无进展。修 `godot-headless.test.js`：① worker 跑前删自己的旧 `.junit_worker_N.xml`（被杀 worker 曾沿用上次绿文件）；② 乱序模式超时 ×2（2400 s）；③ 新增 `GUT_SELECT=a,b` 逗号 pair 模式（GUT 9.7 `-gselect` 不认逗号 → 唯一子串解析 + `-gconfig` 同进程按序）。
- pass 1 seed=2026128（1288 s，539 例 / 70 套件）：红 2 套件 = `passive_aquatic` ②⑤ + `passive_e2e::test_e2e_fox`（flake，归 W11-02）。
- pass 2 seed=2026129（802 s）：红 5 套件 = `hud_touch_screens` 拖出丢弃 ×3、`held_item` 每 tick −1、`spawning` passive_day_spawn / passive_cap / 预放羊 ×3（`McEntities.spawn：未注册 minecraft:sheep`）、`goals_move::avoid`。
- **新定位并修复：`cod_swim_range` / `squid_ink` 真因 = `mc_entity.gd:90` rng 种子 hash([`mc_world._seed`, def.id, `mc_entities._seq`])**，两者皆进程级（`_seq` 随前序 spawn 次数、`_seed` 由 start_world / 读档套件写入不回滚）。实测 `goals_combat→passive_aquatic` 红 3（y 0.0007、落地 174/200、位移比），反序绿；`goals_target→passive_aquatic` 红 2。隔离：`test_passive_aquatic.before_each` 固定 `_seq = 0` + `_set_seed(0)`，`test_squid_ink` 固定 `_seq = 5`（干净进程口径 squid 5 / 鳕鱼 6）；`reset_all` 加 `_set_seed(0)`。反证：`goals_combat→aquatic` / `goals_target→aquatic` / `aquatic→goals_combat` / `play_scene→aquatic` / `save→aquatic` / 单跑 全绿（aquatic 在 pass 2 乱序中未再红）。
- **未解决（lead 45 min 收口令；已定位到层）**：⑧ `test_spawning` 在 `item_entity` / `hostile_e2e` 之后 vanilla 实体 def 缺失（sheep 未注册 ⇒ 被动 0；疑 `mc_entities._defs/_def_owner` 回滚口径，待 pair `item_entity,spawning`）；⑨ `goals_move::avoid` 同 worker 紧随 spawning 的 Unexpected Errors；⑩ `hud_touch_screens` 拖出丢弃在 `furnace` / `day_one_loop` 之后（多 1 个丢弃实体：疑 `mc_input` / `mc_hud` 丢物路径残留）；⑪ `held_item` 每 tick −1（worker 2，前序待列）。
- 原分桶全量：**538 / 539 绿**（890 s；唯一红 `test_e2e_fox` = W11-01 已知并行 flake，归 W11-02）⇒ 无回归。
- **⑧–⑪ 后续（票 R1-04）**：四处均已定位并隔离，根因表与反证见 `R1-04-rebucket-shuffle-gate.md` 票尾（⑧ = vanilla manifest 无 `data.entities`，sheep 靠前序夹具空 owner 直登；⑨ = 替身威胁 RandomStroll 随 `_seq` 种子；⑩ = 点按落帧相位（刻首帧才消费）；⑪ = 尾帧窗跨多刻的负载卡顿）。
