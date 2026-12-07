# R1-04 重分桶 + 权重表 + 乱序门禁
> 依赖：R1-03（8 处已隔离）· 预估 1.0 d · 实现者 glm-5.3-flash · 上游：m1-5-plan §1.2 · W11-01 票尾第 13 条 · `godot-headless.test.js` L28–52 / L64–86 · `.scratch/mc-engine/test-speed.md` §六 · 对应验收 ②
> 写域：`test/mc-engine/godot-headless.test.js` · `package.json`（`test:gut:shuffle`）· `docs/mc-base/engine-api-v0.1.md` §6（v0.1.9 行一次同步）

## 目标
把 R1-03 实测的 70 套件秒数写进 `BASELINE_SEC` 权重表，按权重重分桶；目标 4 worker 最长 ≤ 480 s、全量墙钟 ≤ 480 s（现 ≈ 960 s）；加「重分桶不红」的乱序门禁（随机打乱两遍全绿才许提交分桶变更）。

## 契约
1. **权重表**：`BASELINE_SEC` 覆盖 `godot/tests/**/*.gd` **全部 70 套件**（文件名 → 秒，来源 = R1-03 全量 junit suite time，四舍五入整数；表尾注释写采集日期与 commit）；`partition()` 对缺表项 `?? 1` 保留并打印 `WARN 未知权重 N 项`（新套件提醒补表）。
2. **分桶**：`SHARED_USER_DIR` 维持（R1-03 若证明 `test_spawning` 不动 `user://` 则移出，记票尾）；贪心均衡不变；打印每 worker 预估 / 实测秒数。
3. **超时**：`TIMEOUT_MS` 从 1200 s 回收到 `max(600, 最长 worker 预估 × 1.5)` 向上取百；仍防挂死。
4. **乱序门禁** `test:gut:shuffle`：`GUT_SHUFFLE=<seed>` → 包装器对脚本列表 `shuffle(seed)` 后**不按权重**、轮询分桶（每脚本随机 worker），只做**脚本级乱序**（GUT 9.7 无用例级乱序，不做）；连跑两遍（seed = 日期 + 1 / + 2）全绿才通过；种子打印进 summary。
5. **门禁规则**：`partition` 或 `BASELINE_SEC` 变更的提交须附 `test:gut:shuffle` 两遍绿 + `test:gut` 连续两次全绿（票尾记录四组秒数）；`test:fast` 不含 shuffle（太慢）。
6. **文档**：`engine-api-v0.1.md` §6 加 v0.1.9 行（权重表 / shuffle 门禁 / gdlint 配置〔R1-05〕/ `alias_seams` v3〔R1-06〕一次同步，三票若未合则本票只写自己一行）。

## 验收
1. `BASELINE_SEC` 键数 = 72（票 R1-04 ③ 拆分后；`node -e` 数表 + 列目录对账，零 WARN）。
2. `npm run test:gut` 连续两次全绿，墙钟 ≤ 480 s（超则记偏差：哪个 worker 卡、多少秒）；summary.json 每 worker 秒数齐全。
3. `npm run test:gut:shuffle` 两遍全绿（种子打印）。
4. `npm run test:fast` 绿；`godot-headless.test.js` 头注释更新（L28–30 超时 / 权重说明）。
5. 票尾 `## 实测记录`：权重表来源 commit、4 worker 预估 vs 实测、四组墙钟、偏差。

## 不要做
- 不改任何 `.gd`（本票纯 Node 包装器）；不动 `SHARED_USER_DIR` 除非 R1-03 票尾明确许可。
- 不做用例级乱序、不并行 > 4 worker（20 逻辑核 / 存档组约束）。
- 不降 TIMEOUT 到 600 以下（test_spawning 单套件实测 604 s）。
- 不删质量门禁（套件数对账 / 解析错误行扫描 / junit 合并判定）。

## 提示
- 权重采集：`test-results/summary.json` 与 `.junit_worker_*.xml` 的 `<testsuite time=`；R1-03 全量跑完即有。
- shuffle 实现：`const seed = Number(process.env.GUT_SHUFFLE || 0); if (seed) { mulberry32(seed) 洗 scripts; groups[i % 4].push }`，SHARED_USER_DIR 仍强制 worker 0。
- 贪心均衡后若 worker 0 仍 > 480 s，看 `test_spawning`（604 s）归属——它决定上限；必要时 R1-03 票尾的移出许可是唯一出口。
- 提交消息避免 `~` `#` em-dash。

## 实测记录
**阶段一（⑧–⑪ 根因，2026-12-07 22:40–；pair 模式复现）**
- ⑧ `spawning`「未注册 minecraft:sheep」：**根因 = vanilla `manifest.json` 无 `data.entities`**（W11-01 G1「实体 def 随包登记」只接了 trial 包）⇒ vanilla 47 个实体 def 从不随包登记，只被前序套件夹具（`plain_night.setup` / `test_hostile_others` 等）以**空 owner 直登且永不回滚**；原分桶里 spawning 紧随 e2e 套件所以「碰巧有」，前序是 `item_entity` / `hostile_e2e`（其 def 清单无 sheep）即红。隔离：`goal_fixture.register_paths()`（DEF_OWNER 归属，reset_all 可摘）+ `test_spawning.before_each` 自带 sheep.tres。反证：`item_entity→spawning` 的 passive 3 例修复通过。
- ⑧ 附带 `spawning::test_burn`「天光 11 < 12 不烧」：实体 rng 种子含进程级 `Mc.entities._seq`（同 R1-03 aquatic 根因），前序 spawn 次数改僵尸随机轨迹 → 40 tick 内走出树荫。隔离：`test_spawning.before_each` `_seq = 0`；`reset_all` 加 `_seq = 0`。
- ⑨ `goals_move::avoid`「远离威胁」：探针矩阵 = 单跑 / 任意前置探针（含 NOON / `_seq=37`）均红 ⇒ 非 spawning 专属。根因 = 替身威胁自带默认 `RandomStroll`（本文件 `wander_interval` 覆盖 ⇒ 1/4 决策刻起步），走否 / 方向随实体 rng 种子（含进程级 `_seq`）——原分桶下前序碰巧给「不走」的种子。隔离：威胁 `set_physics_process(false)`（只当坐标用）。反证：单跑 / 探针→goals_move 绿。
- ⑩ `hud_touch_screens` 拖出丢弃 0 个：探针矩阵 = 前置空转 k 个物理帧，**k mod 3 == 0 红、其余绿** ⇒ 根因 = 帧相位：`Mc.input._touch_tap(&"drop")` 只在 2 物理帧内可见，玩家仅刻首帧消费（非首帧锁存要求消费时仍按住，点按不满足，`mc_player.gd:729`）⇒ 点按落帧相位（Mc.input 帧计数 vs 玩家 `_f` 周期，随 start_world 时刻即前序帧数变）决定丢不丢。`furnace→` / `day_one_loop→` 两对本次均绿（R1-03 pass 2 的前序非此二者）。隔离：test_06 拖拽前 `while p._f != -1: await physics_frame` 对齐刻首帧。反证：k=0/3/6 + 单跑全绿。**引擎侧残留**：点按落非首帧即丢（触控真实使用也受影响，归 W11-02）。
- ⑪ `held_item::test_swing`「每 tick −1」得 3 / 4：`_t` 按 `Mc.clock.tick` 递减，`_ticks(1)` 尾部 `+1 物理帧 + process 帧` 在 headless 一次迭代多步物理帧时跨 >1 刻（并行负载卡顿），非顺序依赖（w904 单跑亦见 4）。隔离：按实际经过刻数断言 `_t == t0 − Δtick_count`（断言语义不变）。
- ⑫（重分桶首跑新红）`test_mc_input::test_register_and_is_pressed`「just_pressed 同帧真」：`inventory_screen→mc_input` 复现、单跑绿。根因 = GUT 续跑上下文：前一脚本末次 `await physics_frame` ⇒ 本用例在物理帧回调里起跑（`Engine.is_in_physics_frame()` 真），Godot `Input.is_action_just_pressed` 按物理帧口径判假（pressed 真）。隔离：用例首行 `await process_frame` 落回 process 上下文。反证：两序绿。
- 改动面：引擎零改动；`.gd` 仅测试侧（`goal_fixture` / `world_reset` / `test_spawning` / `test_goals_move` / `test_held_item` / `test_hud_touch_screens` / `test_mc_input` / `test_combat` / `test_play_scene`）。`npm run lint:gd` Success；`npm run test:fast` 62/62（T1 / T3 / T8 基线不动）。
- ⑬ `test_combat::test_hotbar_reset`「换格后 mult 0.208」得 0.272：setter 记 `_last_attack_tick = tick_count` 后 `_reset_fight` 等 1 物理帧，该帧恰跨刻边界则 t=1——是否跨边界取决于用例体恢复点的 3 帧相位（`passive_e2e → combat` 实测红）。隔离：走 setter 前先对齐刻边界。
- ⑭ `test_pause_settings`「0 → 缺省（桌面 10）」得 3 / `day_one_loop` 天光 12：`test_play_scene` 写 `ProjectSettings mc/world/view_radius_chunks = 3` 不还原（进程级）。隔离：`after_all` `ProjectSettings.clear` + `reset_all` 同清。
- **未解决 ⑮ `test_play_scene` 紧随 `test_inventory_rules`**（复现 `GUT_SELECT=inventory_rules,play_scene`；乱序 seed 2026130 w0 同红）：② 挖不动 / ③ 放不下 / ④ ESC 不关屏。**已定位层**：非输入层——attack 按下后物理帧内 `Input.is_action_just_pressed` / `Mc.input.just_pressed` 均真，`_touch_mode` / `_blocked` / 皮肤 / 暂停 / 动作保持态全干净；卡在挖掘 / 使用 / 关屏的业务路径（疑 `can_edit` / `break_ticks` 钩子或 HUD 栈，待逐项打印）。`reset_all` 进场前调用会让 play 场景起不出玩家（勿用）。归 W11-02。
- **⑮ 已解（2026-12-08 01:10，pair `inventory_rules,play_scene` 探针）**：根因 = `test_inventory_rules::test_save_inventory_roundtrip` 直接 `Mc.save.load(1)`（不经 start_world）⇒ `mc_save.gd:_loaded_player` 暂存 meta.player，**只有下一次 `world_started`（`McSave._on_world_started`）才写回并清** ⇒ 泄漏到 play 场景：新玩家被 `_load_dict` 传送回夹具坐标 (2, 0.5, 0.5)（区块 (0,0) 已加载故不回退出生点）+ 背包覆盖（槽 0 = 64 木板）。玩家埋在地表下石头里（探针 pos y 0.5 → 挖掘 DDA 命不中脚下格 = ②；背包 64 = ③）→ 坠入虚空 y −60 死亡 → 死亡屏入栈（探针 stack=[death]）= ④ ESC 关不掉。非输入层、非钩子（前序定位结论一致：输入层全真）。隔离：`test_inventory_rules.after_each` + `world_reset.reset()` 清 `Mc.save._loaded_player = null`。反证：`inventory_rules→play_scene` / `play_scene→inventory_rules` / `save→play_scene` / 单跑 全绿。引擎零改动（生产路径 load 必随 world_started；直接 load 属测试白盒口径）。
- 其余偶发：`test_hostile_others::test_enderman`「直视 → angry」在全量 w0 `test_save` 之后红 2 次（origA / test:engine；pair 不复现）→ 已按 ⑨ 同类隔离（直视段停威胁物理积分）；Godot 核心错误 `Condition "slot >= slot_max"`（`object.h:912 get_instance`，R1-03 各全量日志均 1 次；落进用例内即 GUT「Unexpected Errors」，shuffle pass 1 落 `block_light::test_save_roundtrip` 的 `Mc.save.load`）；`test_e2e_fox` 在 `passive_e2e` 首位 / 紧随 `passive_farm` 时红（并行负载 flake，根因与隔离见下 ②）。
- **② fox flake 已解（2026-12-08 01:20，负载复现：`.scratch/fox-load-repro.ps1` = 目标套件 + 3 个占位 Godot 并行；pair / 单跑不复现 ⇒ 非种子 / 相位 / 夹具残留，是并行负载）**：探针（每 15 刻）= 狐狸在 (0.5, 8.5) ↔ (0.712, 8.712) 来回抖一个路点、hp 10、Avoid 运行中、位移 0.212×√2 = **0.29999 恰 < 阈值 0.3**。根因 = 夹具出生点贴 16×16 列西缘、玩家放 +x ⇒ 逃离方向 −x 出列，nav 目标越界 / 不可走（`nav_grid._near_walkable` 半径 2 内无格）⇒ 实体钉在原格逐刻换向抖动；断言 `moved > 0.3` 踩浮点刀锋，负载下 `move_and_slide` 子步积分差把它压到阈值下即红（原票「Avoid 错峰起步晚」的猜测不成立：错峰 = `(tick_count + _seq) % 2` 只差 1 刻）。隔离：`_e2e` flee 分支先把实体挪到列中心 (8.5, 0.1, 8.5) 再贴身（逃离有 8 格余地），`start_pos` 改为刺激之后取。反证：负载 ×1（3 占位，原修法同口径红）+ 单跑 均绿。**引擎侧残留**：贴列缘实体的逃离目标不可达时原地抖动（视觉瑕疵，归 W11-02）。
- **③ test_spawning 拆分**：junit 分项显示 632 s ≠ 「2000 tick 纯 CPU 循环」——14 用例各带 `_start_world`（半径 9 = 361 列生成 + 网格）≈ 32 s 基线，合计 ≈ 450 s；tick 循环只占 ≈ 180 s。拆 3 套件（公共夹具 `fixtures/spawn_fixture.gd`，静态函数）：`test_spawning_ring`（零包 / 夜刷 / 火把 / 白天 / 抽签，201 s）· `test_spawning_cap`（上限回补 / 成群 / 消失 / ctx / 白天燃烧，204 s）· `test_spawning_passive`（被动 4 例，228 s）；断言逐字不变。等待类（test_burn 的 push_ticks 共 124 刻 ≈ 4 s）本就不占墙钟，无需改信号 / 高 tps 口径。权重表 70 → 72 键。
- **⑯（拆分后重分桶首跑新红，w1）`test_hud_touch_skin::test_switch_while_screen_open`「切皮肤后栈不变」得 4 / 「关屏」得 3**：pair `goals_combat,hud_touch_skin` 复现（探针 stack_pre = 3 张 `death` 屏），单跑绿。根因 = `test_goals_combat` 的替身玩家在本套件内被打死（苦力怕爆炸 / 末影人近战）⇒ 引擎对 `player_died` 开死亡屏入 `mc_hud._stack`（W6-02 口径，HUD 世界起没起都开），该套件 `after_each` 手写清场不关屏 ⇒ 3 张 death 屏跨套件泄漏；HUD 世界未起时 `_on_world_ended` 也不清它。隔离：`test_goals_combat.after_each` 末尾 `reset_all`（关屏 / 解阻断）；`test_hud_touch_skin.before_all` 开局前自带 `_close_all`。反证：`goals_combat→hud_touch_skin` / 反序 / 两套件各自单跑 全绿。
- **⑰ Godot 核心错误 `Condition "slot >= slot_max"`（object.h:912 get_instance）落进用例 = GUT「Unexpected Errors」**（shuffle pass 1 w0：`block_light::test_save_roundtrip` / `inventory_rules::test_save_inventory_roundtrip`）：回溯 = `mc_save.gd:81`（load 的 `(cb_v as Callable).is_valid()`）。根因 = `test_save::test_fragment` 的 on_save / on_load lambda 捕获测试脚本，注册进 autoload `Mc.save._fragments` 后常驻；脚本释放 ⇒ 悬空 Callable，之后任何套件 save（_do_save 遍历 _fragments）/ load 触发核心错误（是否打印取决于 ObjectDB 槽位回收，故偶发）。隔离：`test_save.after_each` 摘除 `test:frag`（套件自理）。反证：`save→block_light` / `save→inventory_rules` / 单跑 全绿无核心错误。**引擎侧残留**：`register_fragment` 无注销面、悬空句柄靠 is_valid 兜底（归 W11-02）。
- **⑱ `test_death_respawn::test_death_drops_xp_screen`「掉 5 个 mc:item」得 6**（同 pass）：pair `play_scene,death_respawn` 口径。根因 = `Mc.game.end_world` 不清实体，play_scene ② 挖出的掉落物留到下一套件；原分桶下后随 test_save（reset_all）碰巧不红。隔离：`test_play_scene.after_each` 末尾 `world_reset.reset(self)`。反证：`play_scene→death_respawn` / 反序 / 各自单跑 全绿。
- **验证（2026-12-08 01:45–02:25，⑮ ② ③ ⑯ 后）**：`test:gut` 拆分后两遍绿 = 434 s / 434 s（w0 425 / w1 434 / w2 425 / w3 411；539 例 72 套件）；`test:gut:shuffle` seed 2026129 红 3（= ⑰ ×2 + ⑱，w0）、seed 2026130 绿（437 s）；`test:engine` 连续两次绿 = 435 s / 435 s。
- **拆分后实测（2026-12-08 01:30，首跑）**：分桶预估 w0 425 / w1 425 / w2 424 / w3 424 s，实测 425.2 / 433.7 / 424.5 / 410.6 s，**墙钟 434 s**（≤ 480 ✓；拆分前 624 s）；539 例 72 套件，唯一红 = ⑯（已隔离）。
- **实测（2026-12-08，拆分前）**：权重表 70 键（`node -e` 数表 = 70，零 WARN）；原分桶预估 w0 355 / w1 632 / w2 355 / w3 355 s，实测 352.7 / 623.8 / 346.9 / 353.5 s，**全量 539/0/70 墙钟 624 s**（origB 绿；origA 629 s 红 = ⑬ enderman 1 例 + fox，均已处置或归档）。乱序（脚本级乱序 + 权重均衡）：seed 2026129 = 1278 s 内 pass 1 红（⑭ ×2 + 核心错误 1 + fox），seed 2026130 pass 2 红（⑮ + ⑭ + fox）。worker 超时 1000 s。
- `test:engine`（2026-12-08 00:52，含上述全部隔离）：42/43，唯一红 = GUT 内 enderman（w0 `test_save` 之后）+ fox；随后 enderman 直视段加「停物理积分」隔离（pair `test_save,hostile_others` 绿，全量未复验）。`test:gut:shuffle` 两遍未全绿（⑮ + fox），**不得据此提交分桶变更**。
- **阶段二收口（2026-12-08 03:00，⑮–⑱ 全部落盘后终态）**：`npm run test:gut:shuffle` **两遍全绿** = seed 2026129 绿 + seed 2026130 绿（合计 873 s，≈ 437 s/遍，539 例 72 套件）；`test:gut` 终态绿 = 436 s（w0 425.4 / w1 435.1 / w2 424.4 / w3 411.4；拆分后累计三遍绿 434 / 434 / 436 s，≤ 480 ✓）；`test:engine` 连续两次绿 = 435 / 435 s（跑在 ⑰⑱ 两处测试侧清场补丁之前；补丁后由 shuffle 两遍 + test:gut 覆盖同一 GUT 全量）。`npm run lint:gd` Success；`npm run test:fast` 绿；引擎代码零改动（仅 `spawn_engine.gd` 头注释改套件名）；不碰 addons/；未 git 提交。单套件最长 = `test_spawning_passive` 228 s（预估）/ ≈ 228 s（实测 w1 含它）≤ 250 ✓。
- **偏差（更新）**：≤ 480 s 目标**已达成**（拆分 + 重分桶）；原「test_spawning 632 s 不可达」偏差作废（真因是每用例 32 s 的 start_world，非 tick 循环）。遗留归 W11-02：⑩ 点按落非首帧即丢；② 贴列缘实体逃离目标不可达原地抖动；⑰ `register_fragment` 无注销面（悬空 Callable 触发 Godot 核心错误）。
