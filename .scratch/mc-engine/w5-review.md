# McEngine W5 代码审查（HEAD `ddbbf5ab`，2026-12-05，静态审查）

> 范围：`internal/{light_engine,chunk_mesher,break_settlement,rule_defaults,held_item,hud/hud_furnace}.gd` · `public/{mc_player,mc_world,mc_clock,mc_recipes,mc_events,mc_hud,mc_stack,mc_block_state}.gd` · `packs/vanilla/{vanilla_pack.gd,rules/rules.json}`（仓库内无 `furnace*.gd`，熔炉逻辑全在 `vanilla_pack.gd`）· 8 个单测。依据：API v0.1.5 §1/§3.1/3.3/3.6/3.10/3.11 · m1-w5-plan §1 · decisions-log P1/P3/A-03 修订/A-02-终局 · arch-review-w3 四项遗留项。
> 纪律：只读静态审查，未运行 Godot / npm test（另一路独占实例）。行号以 HEAD 为准。

## 0 总体判断

**HEAD 已合入；R1 须作 W6-02 合入前的 hotfix，R2/R3 随下一票收口。** W5 四票契约落地质量高：26 rule 键名 / 原版值 / 零包缺省逐项对上 API §3.11 与计划 §1.3（`_DEFAULTS` 26 键全登记，`rules.json` 16 键 = 已实现票全集）；`EVENTS` 21 名与 §3.10 去重后一致、`furnace_progress` 载荷 `[Vector3i, float, float]` 两端类型化；getter-only 七属性 + 校验 setter 无回退；`McStack/McBlockState` 工厂盖戳落地；T8 字面命中在审文件与 `t8-baseline.json` 逐一相等、packs 零命中；核心 15 文件零墙钟零全局随机；BFS 桶队列高→低 + 首写即最大值 ⇒ 结果与弹出序无关，edit 结算 / 计划刻 `(due, seq)` / 生成器三级排序均确定。
- 🔴 ×3：熔炉列卸载后全会话哑火（真实玩法路径必现、用例零覆盖）；`can_edit` 实参与 §3.11 不符（§4.4 示例因此失真，当前唯一 handler 恒 true 故无运行期症状）；`test_furnace._ticks` 无保护。
- 性能：`block_apply` 整区块重算 33 ms = 帧预算 8×，近火把簇一次 edit 推 ≤5 个同类 job——W6-04 前必须排期；饥饿结算 < 0.1 ms/刻可接受；熔炉每刻双线性扫配方可一行索引修掉。
- 测试：断言普遍真实，W4-05 记录的两处挂死 / 泄漏根因已修并有用例锁定；但 `test_survival/food_eat/drown/block_updates` 四文件 `after_each` 不 `_end()`、`_current_slot`/槽文件不复位、`_toasts` 跨会话——顺序依赖型污染源仍在，"全量偶发红"未彻底封死。
> 工作区已有未提交 W6-02 改动（`mc_player.gd` +77 / `mc_hud.gd` +22 / `rules.json` +9）；本文行号全部按 HEAD `ddbbf5ab` 锚定（`git show HEAD:` 逐锚核验过）。

## 1 🔴 必改

**R1 · `vanilla_pack.gd:396–399` · `_tick_furnace` 列卸载早退不复位 `_ticking` → 全会话熔炉永久哑火**
- 证据：`:396 _ticking = true` → `:398 if inv == null: return`（无 `_ticking = false`）；`_furnace_wake:355 if _ticking or _scheduled.has(pos): return`；`_teardown` / `_on_furnace_world_ended` 均不复位 `_ticking`。
- 后果：任一活跃熔炉所在列卸载（玩家带燃烧熔炉走开——流式常态）后，`_ticking` 恒 true，`chunk_ready / world_started / changed / block_edited` 四个唤醒源全部早退；同会话新世界所有熔炉也死。直接违反计划 §1.2 ①"停排，状态保留"与 B3"unload → load 状态回放"、R3。
- 修法：① 处 `inv == null` 分支先 `_ticking = false` 再 return（或把复位放进 `_scheduled.erase(pos)` 同一的防御：早退统一走 `_furnace_stop(pos)`）；`_on_furnace_world_ended` / `_teardown` 补 `_ticking = false`；test_furnace 加"列卸载 → 重载后继续烧 + 第二台熔炉仍可唤醒"用例。

**R2 · `mc_world.gd:116` · `can_edit` 钩子实参 `(cause, pos, old, block)` 与 API §3.11 `(kind, pos, state, player)` 不符**
- 证据：`cb.call(cause, pos, old, block)` —— 第 3 位传**旧**状态，第 4 位传 `McBlockState` 而非 player。§4.4 走查示例 `func(kind, _pos, state, _player): return state.def_id != "minecraft:tnt" if kind == "player_place"` 在此实现下检查的是**被替换的旧方块**（通常是空气）→ 示例逻辑失效、儿童包"禁放 TNT"静默不生效；T4 对第 4 参做类型化断言时若写 `player: McPlayer` 即崩。
- 修法：`cb.call(cause, pos, block if cause == &"player_place" else old, Mc.game.player)`（或两态都传 `(old, new)` 并升 §3.11 签名）；T4 补"place 时 state 为新方块 + player 为 McPlayer|null"断言。（W2-04 既有，但文件在审查范围且 §4.4 示例因此失真）

**R3 · `test_furnace.gd:92–97` · `_ticks` 等待环无帧数保护 + 熔炉"列卸载"路径零覆盖**
- 证据：`while Mc.clock.tick_count < target: await physics_frame`（最长 `_ticks(1408)` ≈ 4224 帧）；同仓 `test_block_updates.gd:57` 已有 1800 帧保护（W4-05 挂死修复范式），两处口径不一。`test_unload_no_schedule_then_reload` 测的是 `Mc.packs.unload`，`_tick_furnace:398` 的 `inv == null` 分支在 8 个文件中从未执行——R1 因此漏网。
- 后果：时钟停摆（pause / `_dead` 门 / process_mode 变更）即 GUT 挂死；R1 修后无回归锁。
- 修法：`_ticks` 加 `guard` + `assert_lt`；新增用例：燃烧中 `_drop_column(c)` → 等 tick → `_scheduled` 无该炉 / `_ticking == false` → 重放列 + `chunk_ready` → 续烧出件；同会话第二台炉仍可唤醒。

## 2 🟡 建议

**契约 / 门禁**
- `vanilla_pack.gd:74` `Mc.hud.get("_current_skin")`：包经反射读引擎私有成员绕 T8（W4-01 既有）。根因 = `Mc.hud` 无公开"当前皮肤"查询（API §3.8 又说引擎按 `is_touch` 自动选皮肤）→ 要么引擎自动选、要么 M 预算有 3 余量加 `current_skin()`；T8 正则应补扫 `Mc\.[a-z]+\.get\("_` / `\.set\("_`。
- T8 盲区：`light_engine.gd:103/129/148/232` `world._column_at`、`break_settlement.gd:16/35` `world._ensure_rng()/_rng`、`e._v`、`held_item.gd:68` `player.get("_camera")`——经参数访问私有成员不计入 `Mc\.xxx\._` 棘轮；建议 T8 加"internal/ 内对 public/ 对象的 `\._[a-z]` 成员访问"白名单清单（显式登记哪些是认可的内部缝）。
- `mc_world.gd:356` `is_loaded(c: Vector2i)` 实现收区块坐标，API §3.1 写 `is_loaded(pos: Vector3i)`——文档口径错（`chunk_of` 就在旁边）。
- `mc_clock.gd:4` / `mc_block_state.gd:4–5` 头注释仍是 A-03 旧口径（"getter-only 超预算"/"需 Mc 门面非纯函数"），与 W4-05 后事实相反。
- `mc_player.gd:140–157` 玩家 `_gameplay_tick` 由自身 `_f` 帧计数驱动，与 `Mc.clock.tick_count` 是两套计数（相位随生成帧偏 0–2 帧）；W1-07 已把实体刻对齐 McClock，玩家未对齐。W6-02 `_dead` 门 / 跨系统同刻排序前建议改订 `Mc.clock.tick`。

**熔炉（W5-03）**
- `vanilla_pack.gd:307/314–315` `changed.connect(_on_furnace_container_changed.bind(pos))` 却用**未 bind** 的 `_on_furnace_container_changed` 做 `is_connected/disconnect` → Callable 不等、永远断不开（死退订；靠 `get_container` 回 null 早退掩盖）。修法：`_watched[pos] = {inv, cb}` 存 bound Callable 再断。
- `vanilla_pack.gd:345–350` `_on_furnace_world_ended` 清 `_watched` 但不逐个 `disconnect`——容器若被测试 / HUD 持引用则悬挂连接跨会话。
- `vanilla_pack.gd:271–275` `_loot_rng()` 懒播种后跨世界不复位（`_teardown` 才清）→ 第二个世界的掉落 / 经验随机仍用首世界 seed；`world_started` 时 `_rng = null`。
- `vanilla_pack.gd:387–388` 输出满判定用 `stack(result, out.count + 1)` 试叠 +1，但出货 `+result_count`——`result_count > 1` 且接近 64 时 `with_count` 钳位静默丢件；按 `+result_count` 判。
- `mc_recipes.gd:108–127` `smelt_result / fuel_ticks` 每次线性扫 ~1370 配方；`_tick_furnace` 每刻调 `_furnace_recipe` 两次（各 1 扫 + 1 次 `Mc.items.stack()` 分配）。建议 `_end_pack` 建 `input → McRecipe` 索引（`#tag` 输入单列小表），`_furnace_recipe` 用 `out._max_stack` 判叠免分配。

**光照 / 网格**
- `light_engine.gd:173–218` 边距区 BFS 无"够不到中心区块"剪枝：邻列（含对角）种子距中心 > lvl 仍扩满整球；`_op_of` 每邻格一次 Dictionary[Vector3i] 查 + 两次 PackedByteArray 索引。加"到中心区块盒的切比雪夫距离 ≥ lvl ⇒ 不入桶"一行即可砍掉大半边距工作量。
- `mc_world.gd:437–457` 任何 edit 都推 `light:` + 最多 4 个 `light:nc:` job，各一次整区块 `block_apply`，无"emission / light_opacity 新旧相同 ⇒ 只重算天光列"的短路（转 torch 朝向、放 cross 植物、同不透明度换方块都白算）。
- `mc_world.gd:610` `_recompute_heightmap` 只在生成期跑；`get_sky_light` 对空区段走 `pos.y >= heightmap` 回落——玩家悬空建筑下方空区段读 15（非空区段因 `lvl` 跨区段传递是对的）。`sky_recolumn` 末尾顺带写回 `heightmap[lx,lz]`。
- `chunk_mesher.gd:185–204` cross 型（火把/花）也走邻格采样 → 火把面取 13 而非自身 14（MC 对非满块取本格光）；`:170` `cell / CELL_PX` 整除。
- `light_engine.gd:149` 用 `_SECTION`（16）当区块宽常量；`sky_recolumn` 的 `world` 入参未用。

**玩家 / 值类型 / HUD**
- `mc_player.gd:370–381` `_rules()` 每 tick 构建两次 9 键字典（18 次 `Rule.value`）；`:469/:544` `eye_pos/_eye_height` 每次 String 拼接构造 StringName；`:771` `_hotbar_tick` 每 tick 9 次 `"hotbar_" + str(k)` → 建议 `const` 预建 StringName 表 + rule 缓存（钩子变更时失效）。
- `break_settlement.gd:67/73` `McStack.new()` 绕过工厂 → 快照未盖戳（工具 max_stack=1 的快照 `can_merge` 按 64）；应 `tool.with_count(tool.count)`。`:15` 返回 `Array` 非 `Array[McStack]`（头注释写的是后者）。
- `mc_hud.gd:35/247–258` `_toasts` 不随 `_on_world_ended` 清空——toast 标签跨会话 / 跨用例残留。
- `held_item.gd:129–133` `Mc.hud._viewport/_s` ×3（T8 计数内）；`hud_furnace.gd:89–90` `ratio = burn/cook` 未钳位而回落 Fill 却 `clampf`；`:87–88` `$Flame/$Arrow` 无 `has_node` 守卫。

## 3 性能评估

| 项 | 证据 | 评估 / 处置 |
|---|---|---|
| `block_apply` 10 火把 33 ms | 票尾实测（`test_block_apply_cost` 只 print）；`light_engine.gd:128–219` 整区块重算、边距区无剪枝、`_op_of` 每邻格一次 Dictionary[Vector3i] 查 | **超预算 8×**（A-02-补 ② ≤ 4 ms/帧）。job 粒度 = 整区块，调度器只在 job 间查预算（`frame_scheduler.gd:84`）⇒ 单帧尖峰 = 整个 job。近火把簇放/拆一格推 `light:` + ≤4 `light:nc:`（`mc_world.gd:441–457`）⇒ 最坏 ~165 ms 排进 LANE_EDIT、连续数帧掉帧。处置：① 边距剪枝（到中心区块盒切比雪夫距离 ≥ lvl 不入桶）；② `relight` 按区段切片成 ≤24 个 job；③ emission / light_opacity 新旧相同 ⇒ 跳过邻区块 job；④ 用例加上限断言 |
| 每列首网格前重算 | `_push_mesh_jobs` 每列一次 `block_apply`；无种子快路径仍是 9 列 × 24 段逐调色板槽 `emission()`（每槽 `def()`+`get_prop`） | 169 列进场估 +0.2–0.5 s（无火把；有树 / 村庄更多）。并入 W2-06 进场基准量测；per-section 调色板表在 `_op_of` 与种子扫描间复用 |
| 饥饿结算每刻 | `_survival_tick` 8–12 次 `Rule.value` 链（`_DEFAULTS.has/get` + 钩子解析 + lambda + dict）；`_rules()` ×2 = 18 次；`eye_pos` 每次 String 拼接 StringName | ≈ 50–80 µs/刻（< 0.5% 刻预算）—— 可接受。廉价优化：rule 缓存（`Mc.hooks.reset` 时失效）、`const` StringName 表 |
| 熔炉每刻 | `_tick_furnace` 调 `_furnace_recipe` ×2 → `smelt_result` 线性扫 ~1370 配方 + `Mc.items.stack()` 试叠分配 | ≈ 0.2–0.4 ms/炉/刻；10 炉 ≈ 2–4 ms/刻（12–24% 刻预算）。`_end_pack` 建 `input→McRecipe` 索引 + 用 `out._max_stack` 免分配 ⇒ 降两个量级 |
| `_flush_edits` | 每 edit 一次 `settle`（种子 RNG + spawn）+ 6 邻入队 | 100 edit/刻 ≈ 1–2 ms（T6 用例在保护内跑完）；可接受 |
| COW / 分配 | 网格器 Packed*Array 预分配下标写；`with_count/with` 返回新对象仅在变更点；`_furnace_recipe` 每刻 1–2 次栈分配是唯一热路径分配 | 良好 |

## 4 测试可信度评估

- **断言真实性：高。** 8 文件全部对精确值断言（光照 14/13/9/1/0、32 tick 边界、xp 2.1、`[Vector3i,float,float]` 类型化 lambda、`_light_cols`/`_scheduler._queues` 白盒去重）；无占位断言；偏差（"墙后 0"→封闭腔、3.95→3.999、cook ±1、位移 ±10%）均在注释登记。
- **等待环保护：不全面。** 有保护：`test_block_updates._ticks:57`（1800 帧）+ 其三处条件环（600 帧）、`test_light_edit._wait_until:55`（600 帧）。**无保护**：`test_furnace._ticks:92–97`（≈4224 帧，时钟停摆即挂死——W4-05 挂死同类）。固定帧 `_ticks(n)`（survival / food_eat / drown / block_light）有界、无挂死风险，但与 job 相位耦合（`block_light` 已把预算调到 10 s 解耦墙钟 ✓）。→ R3。
- **跨用例污染源：未清零。** ① `test_survival / test_food_eat / test_drown / test_block_updates` 的 `after_each` 只 `_columns.clear()` 不 `Mc.world._end()`：`test_survival.test_mine_crosses_threshold` 与 `test_block_updates` 经 `edit(player_break)` 写入 `_light_cols[(0,0)]`，无调度器永不排空，靠字母序后面的 `test_light_edit._start_world:39` 自己 `_end()` 兜底——文件集 / 执行序一变即红；② `test_block_light.test_save_roundtrip:232` 置 `Mc.game._current_slot = 1` 不复位、`user://mc/slot1` 不删（其 `after_each` 无 `_remove_slot`，`test_furnace` 有）；③ `Mc.hud._toasts` 不随 `_on_world_ended` 清空；④ `test_light_engine.before_each:24` 以 `has(stone)` 跳过注册——上游泄漏同名 def 时静默改用泄漏源的 opacity（今日数值相同故绿）。建议抽 `tests/unit/helpers/world_reset.gd`（`_close_all` + `end_world(false)` + `_end()` + 卸包 + 清实体 + 删槽 + 释放 `mc_*` + `_current_slot = -1`）八文件共用。
- **覆盖缺口：** 熔炉"列卸载 → 重载续烧"零覆盖（卸包 ≠ 列卸载）→ R1 漏网；`test_block_light.test_save_roundtrip:238–243` 手工置 `col.state` / `block_lit_done = false` 后**直调** `block_apply`，`_push_mesh_jobs` 首网格触发接线未被测到（删掉那行调用用例仍绿）；`test_block_apply_cost:269` 仅断言 `> 0`；`test_light_edit.test_dig_leaf:103–112` 以 seed 1..12 循环启动世界猎取树叶样本（每轮 9 列 × 24 段 × 4096 格扫描；R8 已点名"夹具不可控"）——应以 `edit` 造叶夹具。
- **"全量偶发红"根因是否彻底：部分。** W4-05 记录的两处（handler 重订阅指数膨胀 `test_block_updates:147–151`、lambda 订阅泄漏 `test_furnace:24`）已修并有用例锁定；上列 ①②③ 仍是顺序依赖型污染源，未封死。另 `test_survival:211–213` 为规避"首刻 `_air` 20→300 必发 `stats_changed`"而预置满气——引擎疣（`_air` 初值应取 `rule(air_max_ticks)`）被测试迁就，真机出生首刻 HUD 多一次刷新。

## 5 修订清单

| # | 落点（HEAD 行号） | 修订 | 级 |
|---|---|---|---|
| 1 | `vanilla_pack.gd:398–399` | `inv == null` 分支先 `_ticking = false`；`_on_furnace_world_ended:345` / `_teardown:85` 补复位 | ✅ 🔴 R1（W6-02 收口 2026-12-05；`test_furnace.test_column_unload_then_reload_resumes` 锁定：列卸载 → 停排 / `_ticking` 复位 / 状态保留 → 重载 + `chunk_ready` 续烧出件；同会话第二台炉可唤醒） |
| 2 | `mc_world.gd:116` | `can_edit` 实参改 `(cause, pos, kind == player_place ? block : old, Mc.game.player)`；T4 补"place 时 state = 新方块、player 为 McPlayer\|null"断言；§3.11 签名随定稿 | ✅ 🔴 R2（`cb.call(cause, pos, block if cause == &"player_place" else old, Mc.game.player if Mc.game != null else null)`；`test_t4_trial_pack.test_can_edit_hook_args` 四参语义断言；API §3.11 `can_edit` 行写明 state 语义 + `player: McPlayer\|null`，§9 v0.1.6） |
| 3 | `test_furnace.gd:92–97` + 新用例 | `_ticks` 加 1800 帧/百刻保护 + `assert_lt`；加"列卸载 → 停排 → 重载续烧 / 第二台炉可唤醒"用例 | ✅ 🔴 R3（`_ticks` 保护 = 3n + 120 帧 + `assert_lt`；新用例 `test_column_unload_then_reload_resumes`） |
| 4 | `test_survival / food_eat / drown / block_updates` `after_each` | 统一 `Mc.world._end()`；`test_block_light.after_each` 补 `_current_slot = -1` + 删槽；抽 `helpers/world_reset.gd` | ✅ 🟡（抽 `tests/unit/helpers/world_reset.gd`：关屏解阻断 + 释放 `Mc.game.player` + 停跟随流式 + 复位 `_current_slot` + 流式器 / 调度器清空 + `_end()` + 卸包 + 清实体 + 释放 `mc_*` + 删槽；应用于 survival / food_eat / drown / block_updates / streaming / light_edit / death_respawn；block_light 补 `_current_slot = -1` + 删槽。实测根因：test_streaming / light_edit 绕过 end_world 留残留玩家 → 坠落致死开 death 屏阻断输入） |
| 5 | `docs/mc-base/engine-api-v0.1.md` | §1:47 公开属性口径改 A-03 修订（getter-only + 校验 setter）；§9 补 A-03 修订行；§3.10 删重复 `furnace_progress`（:226）；§3.1 `is_loaded(c: Vector2i)` | ✅ 🟡（四处全改 + §9 v0.1.6 修订行；顺带 §3.1 `ready_at(pos: Vector3)`、`stream_around` 注明跟随流式） |
| 6 | `mc_clock.gd:4` · `mc_block_state.gd:4–5` 头注释 | 删旧 A-03 口径（"getter-only 超预算"/"需 Mc 门面非纯函数"） | ✅ 🟡（改为 W4-05 A-03 修订口径 / 经 Mc 门面） |
| 7 | `t8-internal-seam.test.js` / `t8-baseline.json` | 正则补 `Mc\.[a-z]+\.get\("_` / `.set\("_`（packs 零容忍）；`vanilla_pack.gd:74` 改引擎自动选皮或 M 预算内加 `current_skin()`；internal→public 参数式私有访问（`world._column_at` 等）登记白名单。旁证：`mc_save.gd` 静态字面 12 行 vs 基线 11，请 lead 跑 T8 复核（本次禁跑） | 🟡 ⬜ 未做（范围外，留下一票）。**旁证已复核**：flash 半成品在 mc_save / mc_player / mc_hud / hud_death 四文件共新增 5 处 seam → T8 红 4 文件；按棘轮只减不增处置：出生点改随 `Mc.world._begin(seed, spawn)` 置位（mc_save 11 不增）、death 屏开 / 关改走 `player_died` / `player_respawned` 事件（mc_player 2 不增）、解除阻断三处合流 `_release_block()`（mc_hud 4 → 3）、`hud_death` Quit 走公开 `Mc.game.end_world(true)`（0）；基线 49 → 48 下压 |
| 8 | `test_block_light.gd:238–243, 269` | 存档用例走真实路径（load → `await ready_at` → 断言 14，不手调 `block_apply`）；耗时用例加上限断言 | 🟡 ⬜ 未做（本票只补 after_each `_current_slot` 复位 + 删槽；真实路径改造留下一票） |
| 9 | `test_light_edit.gd:103–112` | 以 `edit` 造树叶夹具替代 seed 猎取 | 🟡 ⬜ 未做（范围外） |
| 10 | `mc_player.gd:72–73` + `test_survival:211–213` | `_air` 初值取 `rule(air_max_ticks)`（`world_started` 或 `_ready`），删测试迁就 | 🟡 ⬜ 未做（范围外） |
| 11 | `mc_recipes.gd:108–127` / `vanilla_pack.gd:379–390` | `_end_pack` 建 SMELT/FUEL `input` 索引；输出满按 `+result_count` 判、免分配 | ✅ 🟡（`_smelt_cache` / `_fuel_cache` 按 input_id 记忆查询结果，register / `_begin_pack` / `_rollback` 清空——熔炉每刻热路径不再线性扫 1370 配方；输出满改按 `+result_count` 判叠；另修 `_watched` 死退订（存 bound Callable）、`world_ended` / `_teardown` 逐容器 disconnect、`_rng` 随 `world_started` 重播种） |
| 12 | `light_engine.gd:173–218` / `mc_world.gd:437–457` | 边距剪枝 + 区段切片 job + emission/opacity 短路；`sky_recolumn` 写回 heightmap | ✅ 🟡 部分：边距剪枝（`_edge_dist`：种子 / 扩展格距中心区块盒切比雪夫距离 ≥ 等级不入桶）✅；emission / opacity 短路 ✅（`_mark_dirty_and_queue` 按 `LightEngine.opacity / emission` 新旧判：opacity 同 → 不登记天光列，emission 同 → 不登记 `_light_block`、不推 `light:nc:` job，两者皆同 → 不推任何 light job；`relight(…, need_block)`）。⬜ 区段切片 job 与 `sky_recolumn` 写回 heightmap 未做（切片涉 streamer job 粒度与 R1 时序风险，留 W6-04 前排期） |
| 13 | `mc_player.gd:370–381, 469, 544, 771` | rule 缓存 + `const` StringName 表（`eye_height_*`、`hotbar_1…9`） | 🟡 ⬜ 未做（范围外） |
| 14 | `break_settlement.gd:15, 67` | 返回 `Array[McStack]`；快照用 `tool.with_count(tool.count)` 保留盖戳 | 🟡 ⬜ 未做（范围外） |
| 15 | `mc_hud.gd:221–229` / `hud_furnace.gd:87–90` / `chunk_mesher.gd:170, 185–204` | `_on_world_ended` 清 `_toasts`；`$Flame/$Arrow` 加 `has_node` + `ratio` 钳位；`cell / CELL_PX` 改 `int(cell / float(CELL_PX))`；cross 型取本格光（可选） | ✅ 🟡 部分：`_close_all`（`_on_world_ended` 调）释放 toast 标签 + 清队列 ✅；`hud_furnace` `get_node_or_null` 守卫 + `ratio` 钳位 ✅；⬜ `CELL_PX` 整除写法与 cross 取本格光未做（可选） |
