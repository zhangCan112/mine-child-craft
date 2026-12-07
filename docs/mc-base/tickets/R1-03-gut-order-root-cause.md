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
（实现者填：8 处根因表、引擎改动行、全量秒数、偏差，≤ 15 行）
