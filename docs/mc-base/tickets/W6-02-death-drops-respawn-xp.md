# W6-02 死亡 / 掉落 / 世界出生点重生 + `death` 屏 + `game_mode` + 跟随流式 + 经验曲线核对
> 依赖：W6-01 · 预估 1.0 d · 上游：m1-w5-plan §1.4 / §1.3（`death_*` / `respawn_*` / `keep_inventory` 键）· spec §2.2 M1-11 行（死亡掉落 / `request_respawn`）· §3.2 R9 · §6.1 `death` 组件 · B2 §1 · API §3.1（`start_world opts.game_mode` / `spawn_point`）/ §3.3（`request_respawn`）/ §3.11（`death_penalty`）· 对应验收 B6 · 写域 = C 线

## 目标
死亡闭环：致命伤 → `death_penalty` 钩子 → 掉落 / XP 球 / 清空 → `death` 屏 → `request_respawn()` 在世界出生点满状态复活；世界出生点随存档恢复（现状只写不读）；`game_mode` 生效（现状被忽略）；`Mc.game` 跟随玩家流式（现状 `stream_around` 只在开局调用）；XP 曲线 31+ 段核对。

## 契约
1. `mc_player.gd` 死亡段：`var _dead := false`；`damage()` 使 `_health ≤ 0` 时：`_dead = true`、`_eat_left = 0`、`_v = velocity = Vector3.ZERO`、`died.emit(self)` → `Mc.events.emit(&"player_died", [self])` → `_apply_death_penalty()` → `Mc.hud._open_screen(&"death", self)`；`_dead` 时 `damage` 回 false、`_physics_process` 早退（`_f = -1`）、`_gameplay_tick / _survival_tick` 跳过。
   - `_apply_death_penalty()`：`cb = Mc.hooks.get_hook(&"death_penalty")`；`pen = cb.is_valid() ? cb.call(self) : {"drop_inventory": true, "xp": 1.0}`（API §3.11 缺省）；`drop_inventory` 真 → `inventory` 逐非空格 `Mc.entities.spawn(&"mc:item", global_position + Vector3(0, 1, 0), {stack, thrown: false})` 后 `set_slot(i, 空栈)`；`v = roundi(minf(xp_level × death_xp_per_level, death_xp_cap) × float(pen.xp))`，`v ≥ 1` → `spawn(&"mc:xp_orb", 同点, {value: v})`；`_xp_level = _xp_points = 0`；`stats_changed`。
   - `request_respawn()`：`_dead = false` → `teleport(Mc.world.spawn_point)` → `_health = 20`、`hunger = 20`、`_saturation = float(Rule.value(&"respawn_saturation"))`、`_air = int(Rule.value(&"air_max_ticks"))`、`_exhaustion = 0`、`_food_timer = _drown_timer = 0`、`_invuln = 0` → `Mc.hud._close_screen_id(&"death")` → `respawned.emit(self)` + `Mc.events.emit(&"player_respawned", [self])` → `stats_changed`。
2. `public/hud/death_base.tscn` + `internal/hud/hud_death.gd`（`screen_id = &"death"`，`bind(player)` / `unbind()`）：红底半透明遮罩 + 标题（缺省文本住场景）+ 得分行（`player.xp_level`，订 `stats_changed`）+ 两按钮：`Respawn` → `player.request_respawn()`、`Quit` → `Mc.game._save_and_quit()`；`packs/vanilla/hud/java_desktop/death.tscn` 继承基场景（只换字体 / 颜色，不挂脚本）；`public/mc_hud.gd` 内部 `_close_screen_id(id: StringName)`（关栈中该 id 的屏，含其上）。
3. 存档 / 会话：`mc_save.gd` `load()` 末 `Mc.world._set_spawn_point(Vector3(...meta.spawn_point...))`（存在才设）；`mc_game.gd`：读档路径置 `_loaded_from_slot = true` 并**跳过 `_find_spawn`**（出生点 = `Mc.world.spawn_point`，无槽时清标志）；`start_world` 读 `opts.game_mode` → `_game_mode`（缺省 `&"survival"`）→ `_spawn_player` 写入 `player._game_mode`；`creative`：`damage` 回 false、`_survival_tick` 跳过。
4. 跟随流式：`mc_game.gd` 时钟 tick 回调（与 `_on_autosave_tick` 同处）：`player != null && !_dead && chunk_of(player.global_position) != _last_chunk` → 更新 `_last_chunk` + `Mc.world.stream_around(player.global_position, _radius)`（`_do_start` 记 `_radius`）。
5. XP 曲线：`rules.json` `xp_level_curve` 第 31 项起按复核源改值（公式 `9n−158`，n = 31..35 → 121 / 130 / 139 / 148 / 157；其余段按 wiki Experience 表）并在 `_source` 记源（⚠ V§3 待核，票内先复核再改）。
6. `rules.json` 加 4 键：`death_xp_per_level 7`、`death_xp_cap 100`、`respawn_saturation 5.0`、`keep_inventory false`（P-07；`_DEFAULTS` 已加齐）。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1 / T2〔vanilla `death.tscn` 零命中〕/ T3 / T8）。
2. `GUT(unit/test_death_respawn.gd)`（夹具同前；背包放 5 格物品、`add_xp` 到等级 3）：① `damage(50, {kind: fall})` → `died` / `player_died` 各 1 次、`_dead`、HUD 栈顶 `screen_id == &"death"` 且 `_blocked`；再 `damage(5)` 回 false；② `Mc.entities.all()` 多 5 个 `mc:item`（count 对）+ 1 个 `mc:xp_orb`（`value == 21 = min(7×3, 100)`）、背包全空、`xp_level == 0`；③ `request_respawn()` → `global_position == spawn_point`、`_health == 20`、`hunger == 20`、`_saturation == 5`、`_air == 300`、栈空、`_blocked == false`、`respawned` / `player_respawned` 各 1；④ `Respawn` 按钮 `pressed` 同效；⑤ 钩子覆盖 `{drop_inventory: false, xp: 0.0}` → 不掉落、不出 XP 球、等级保留。
3. 出生点存档：`_set_spawn_point(p)` → `save(1)` → `end_world(false)` → `start_world({save_slot: 1})` → `Mc.world.spawn_point == p`；新世界路径照旧（`test_streaming` 回归）。
4. `game_mode`：`start_world({game_mode: &"creative"})` → `damage(50)` 回 false、疾跑 1000 tick 饥饿 / 疲劳不变。
5. 跟随流式：`teleport` 到 +17 格 → 推进数帧 → `Mc.world.is_loaded(新 chunk)` 真；再回原点 → 远区块进入卸载队列（白盒 `_streamer`）。
6. `GUT(unit/test_xp_orb.gd)` 曲线断言：`add_xp(7)` → 等级 1 / 0 点；累计 16 → 等级 2 / 1 点；等级 30 所需 = Σ 前 30 项；`test_hud_components` 等级数字回归。
7. 票尾 `## 实测记录`：用例数、XP 曲线改值前后、偏差。

## 不要做
- 不做床 / 重生锚（M4）、死亡消息 / 死因文本、创世飞行 / 无限物品（creative 只"不受伤不饥饿"）、`title` 屏（W11）、实体死亡通用流程（W7）。
- 不加公开成员；不动 `mc_world` / 光照 / `vanilla_pack.gd`（`death_penalty` 钩子 W5-04 已注册）。

## 提示
- 顺序锁死：`died` → `player_died` → 掉落 / XP → 开 `death` 屏；`_dead` 先置真再发事件（handler 内 `damage` 无效）。
- 掉落点 `+ (0, 1, 0)` 为结构偏移；`thrown: false` → 拾取延迟 10 tick；重生后玩家在出生点，不会秒拾。
- `teleport()` 已置 `_prev_valid = false`；出生区若已卸载，跟随流式 + `await Mc.world.ready_at` 后再复位（夹具同口径）。
- `death` 屏按钮在 headless 可 `emit_signal("pressed")`；`_close_screen_id` 关屏前先 `unbind`。
- XP 曲线改值前后各跑一次 `test_xp_orb`，差异记实测（V§3 待核）。

## 实测记录
（2026-12-05 · 续做：实现者 w6-02-resume，接 flash 01:26 中断的半成品补齐；Godot 4.7.2 headless）
- 命令：`npm test` 连续两次全绿——#1 554 s（3441 用例：3439 pass / 0 fail / 2 skip；GUT 300 用例 / 0 失败 / 48 套件）、#2 553 s（同：3441 / 3439 pass / 0 fail / 2 skip；GUT 300 / 0 / 48）；T1 N=28/32 M=177/180 D=54/56；T2 / T3 / T4 绿；T8 seam 48（基线 49 → 48 棘轮下压：mc_hud 4 → 3；`tools/t8-baseline.json` 仍为未跟踪文件，提交时须 `git add`）。
- 验收 ①②③④⑤：`GUT(unit/test_death_respawn.gd)` 6/6——致命伤 → `died` / `player_died` 各 1、`_dead`、death 屏栈顶 + `_blocked`、再 damage 回 false；掉 5 个 `mc:item` + 1 个 `mc:xp_orb`（value 21 = min(7×3, 100)）、背包空、等级 0；`request_respawn` → 出生点 / 20 / 20 / 5.0 / 300 / 栈空 / `respawned` + `player_respawned` 各 1；`Respawn` 按钮 pressed 同效；钩子覆盖 {drop_inventory: false, xp: 0.0} → 不掉、不出球、等级保留。
- 验收 ③ 存档出生点：`_set_spawn_point(p)` → `save(1)` → `end_world(false)` → `start_world({save_slot: 1})` → `spawn_point == p` ✓（读档路径出生点随 `Mc.world._begin(seed, spawn)` 置位、`_loaded_from_slot` 跳过 `_find_spawn`）；新世界路径 test_streaming 9/9 回归 ✓。
- 验收 ④ game_mode：`start_world({game_mode: &"creative"})` → `damage(50)` 回 false、疾跑 1000 tick 饥饿 / 疲劳 / 生命不变 ✓。
- 验收 ⑤ 跟随流式：teleport +17 格 → 推进帧 → `ready_at` 真、`is_loaded(新 chunk)` 真 ✓（`Mc.game._on_follow_tick` 按玩家 chunk 变化推 `stream_around`）；偏差：17 格 = 1 区块在滞回 R+2 内不触发卸载，卸载断言改用 +112 格（7 区块 > R+2）后回原点 → 远区块已卸 / 入卸载队列（白盒 `_streamer._sched._queued`）✓。
- 验收 ⑥ XP 曲线：原表第 31–39 项 125/134/…/197（= 9n−154）→ 按 minecraft.wiki Experience「从 30 级起 等级的 9 倍减 158」改 121/130/139/148/157/166/175/184/193（源记 `_source_w6_02`）；`test_xp_orb` 3/3：add_xp(7) → 1 级 0 点、累计 16 → 2 级、Σ 前 30 项 = 1395 → 30 级。票面「累计 16 → 2 级 / 1 点」算术不符（7 + 9 = 16 恰 0 点），按公式断言。死亡 XP = min(7×等级, 100)、重生饱和 5 与 minecraft.wiki Player 一致（V§3 已核）。
- 偏差：① death 屏改由 McHUD 订阅 `player_died` / `player_respawned` 事件开 / 关（HUD 只收"状态→显示"事件，P2），`mc_player.gd` 不调 `Mc.hud._open_screen / _close_screen_id`（T8 棘轮 mc_player 基线 2）；屏在 `player_died` 处开、掉落 / XP 其后同帧结算，无可见差异。② `hud_death` Quit 走公开 `Mc.game.resume()` + `end_world(true)`（`_save_and_quit` 私有；hud_death 基线 0）。③ XP 归零只在 `v ≥ 1`（出球）时执行——契约「恒归零」与验收 ⑤「等级保留」冲突，按验收。④ 缺省文本住 `death_base.tscn`（Title / Score / 两按钮），包给 `death.*` 翻译键时覆盖。
- 根因修复（全量偶发红）：test_streaming / test_light_edit 绕过 `end_world` 留残留 `Mc.game.player` 在树——读后续用例按下的输入、坠落致死开 death 屏 → 输入阻断 → test_survival 3 用例红；抽 `tests/unit/helpers/world_reset.gd` 统一清场（W5 审查 §4），streaming / light_edit / survival / food_eat / drown / block_updates / death_respawn 的 after_each 接入，block_light 补 `_current_slot = -1` + 删槽。
