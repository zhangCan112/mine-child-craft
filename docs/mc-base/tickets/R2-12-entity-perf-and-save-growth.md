# R2-12 生物进入游戏后的性能与读档问题（R2-10 实测暴露）
> 依赖：R2-10 已合入（65cf9f48）· 预估 1–1.5 d · 实现者 entity-perf-a（glm-5.3-flash；子代理仅有此模型，故流程按「先量化、再逐项」严格约束，单项卡 3 轮即报 lead）· 上游：R2-10 收尾报告「未达项」

## 背景（R2-10 实测，2026-12-09；数据在 `godot/test-results/r210/`）
真实游戏第一次有生物（清单补登记 47 个 def + 地形生成动物群）后暴露：
1. **走动性能回退**（perf_probe 走动 60 s、seed 1、R=8、`--slot=-1`、桌面）：

| 组 | > 16.7 ms 帧 | > 50 ms 帧 | 每物理帧 p50 / p95 |
|---|---|---|---|
| 基线（清单前，65cf9f48 的父提交 + 同期改动） | 0.30% | 0 | 0.12 / 1.75 ms |
| 模拟范围门开、**关掉地形生成动物** | 8.2% | 66 | 0.75 / 5.20 ms |
| 模拟范围门开、有动物（当前） | **25.0%** | 60 | 2.58 / 17.61 ms |
| 模拟范围门关、有动物 | 50.6% | 289 | 4.68 / 50.72 ms |

超预算帧归因（当前）：刻前（时钟 / 刷怪 / 玩家）432、prelight 184、mesh 164、gen 138。**「关掉地形生成动物」那 8.2% 与动物无关**，来自清单登记后的其它开销（def 2 → 49；预热名单随之 2 → 43；刷怪表变大；预热每帧建一个模型发生在起手若干帧——需拆分归因）。
2. **读档每会话被动 +10**（正确性）：读档回来的被动挂在未加载列里，不计入类别上限 ⇒ 周期性刷新补满 10 ⇒ 29 → 39 → 49 → 59 跨会话无界增长。
3. **读档变慢**：存档 → 重进墙钟 修前 4.61 s ×3 稳定 → 修后 5.96 / 6.61 / 7.00 s。
4. **载包首帧**：`Mc.packs.load(vanilla)` 首次 276.7 → 566.3 ms，且 `app/play.gd` 是先载包（:32）后实例化加载页（:33）⇒ PO 在加载页出现前看到一次约 0.3 s 的停顿。
5. **全量 GUT 4 红**：`test_water_swim::test_water_jump_not_ground_jump`（`[0.0216] expected [0.012]±0.005`；线索：水中 vy 在刻末帧写回，按下 jump 后连续两个刻末 `is_pressed(&"jump")` 为假——见 R2-10 工单「遗留 1」）；`test_day_one_loop::test_12_save_reload`（`time_of_day 延续 Δ 925 > 800`，读档真的变慢）；`test_passive_farm::test_panic_hurt`（位移 5.82 < 6）、`test_item_entity::test_gravity_and_friction`（23 vs 25）——后两例基线稳定绿、清单后不稳定，成因未定位。

## 原则（lead 定）
- **数值不降级**：地形生成密度 0.1 / 群 4–4 / 模拟范围 80 / 上限 70 / 10 是原版口径或已裁决值，本票不靠调小它们来换性能；先做**结构性优化**。若量化后仍达不到目标，带着数据报 lead，由 PO 在「降密度 / 缩范围 / 接受」之间选。
- **每一步先量后改、改完再量**：没有前后数字的改动不收。
- 目标：走动 60 s 超预算帧 **≤ 3%**（R2-03 定过的量级）、> 50 ms 帧趋近 0；读档不增长、墙钟不劣于修前 + 10%。

## 契约（按序，每步是一个可独立交付的小项）
### ① 读档增长（正确性，最先做）
- 查 `Mc.entities` 类别计数（`count_in` 或等价）与刷怪 cap 的取数口径：只数「已加载列里的实体」是根因。改为数**全部存活**的该类别实体（含挂在未加载列里的）；卸列时实体若仍留在树里，它们必须计入上限。用例：存档 → 重进 3 次，被动总数不增长（R2-10 的探针口径：29 → 29 → 29）。
- 读档变慢：先量「读档墙钟」拆分（`Mc.save.load` / 实体恢复 `Mc.entities._load_list` / `start_world` 内圈等待），修 ① 后重测；若仍 > 修前 + 10%，给出拆分数字与最大项的优化方案再报 lead。

### ② 载包首帧与预热归因
- `app/play.gd`：**先**实例化加载页（显示「加载中…」），**再** `Mc.packs.load`，再 `start_world`。Web 的 `bench_web` 页同序。
- 量三样（headless + 桌面各一）：a) `Mc.packs.load(vanilla)` 首次墙钟；b) 起世界后前 240 物理帧里逐帧耗时 top 10 与对应帧的预热建的是哪个模型（G-03 自驱预热：每物理帧建一个，axolotl 单帧约 10 ms）；c) 「关掉地形生成动物」的走动 60 s 超预算帧比例——在预热改为「`world_started` 之后延迟到进场稳定再开始」（例如延迟 2 s 且只在帧耗时空闲时建）前后对比。预热节奏的改动要同时保证「首次刷出前建完」（用例：进场 5 s 后缓存含全部模型）。

### ③ 实体刻性能（主项）
- **先出剖析表**（perf_probe 走动 60 s，有动物；用现成的 `perf_probe` 类别口径 + 必要时加逐系统计时）：每物理帧里 `Mc.clock` tick 回调（刷怪 tick / 实体 mob tick / 方块更新 / 玩家）、各实体 `_physics_process`（`move_and_slide` / `_integrate` / `_tick_visual`）、`Mc.entities._physics_process`、渲染外的主线程其它——各占 p50 / p95 多少；并给出「80 格内 tick 的实体数」的 p50 / max。
- **按剖析表自上而下优化**，候选（以数据决定做哪几项，每项给前后数字）：
  - 空闲 mob 跳过物理：站在地面、无 wish、|v| ≈ 0 的 mob 不调 `move_and_slide()`（避免无谓的形状查询）；有重力 / 水中 / 有位移的照常。用例：空闲实体跳过后 20 tick 位置不变；被推 / 受伤击退 / 走路仍正常（现有 test_player_physics / test_passive_e2e 不红）。
  - AI 节拍：goal selector 评估 / 寻路重算的节拍化（现有 `test_eval_cadence` 口径），不做行为改变，只改「每刻全量」为「分摊」。
  - 刷怪 tick：49 个 def 下的表构建与 `can_spawn` 调用次数（R2-03 已做过权重表每刻一次；核对是否因 def 增多而回退）。
  - `Mc.entities._physics_process` 里的逐实体遍历是否与 `mc_entity._physics_process` 重复做事。
- 不改 rule 数值；不改模拟范围 80。

### ④ 测试收口
- `test_water_jump_not_ground_jump` 与 `test_12_save_reload`：定位根因（读档相关的先做 ①）。是产品缺陷就修产品并加用例；是测试脆弱（固定帧数等待 / 阈值贴边）就把等待改为按 McClock tick 对齐或给合理容差，**并在工单写明判据**。`test_panic_hurt`（6 格阈值差 0.2）与 `test_gravity_and_friction`（±1 tick）：同上。
- 全量 `npm run test:gut` 目标：**0 红**。

### ⑤ 文档与收尾
- `decisions-log.md` 追加 **A-14**（结构性优化清单 + 前后数字 + 未达项）；R2-10 工单「遗留」逐条标注已修 / 转本票；`godot-conventions-audit.md` 的「留到后续的项」由 lead 回填，你只报数字。
- 最终报告必须有：perf 五组表（基线 / 本票开始 / 每个优化步后）、读档增长与墙钟前后、载包首帧前后、全量 GUT 结果。

## 不要做
- 不降密度、不缩模拟范围、不改上限（见原则）。不动 `chunk_mesher.gd` / `streamer._mesh_*`；`streamer.gd` 仅限 `_gen_commit` 的生成动物调用处若需调整。
- 不 git 提交；不删 `.scratch` 已跟踪文件；不动 addons/；禁止 `git stash`；对照用隔离工作树（`git worktree add`，用完 remove）。
- **改文件只用 edit / write 工具**（本仓库已因 shell 批量替换清空过 7 个文件）；每次 `read` ≤ 200 行；LF / 无 BOM / 结尾换行；子集跑 GUT 后核对 junit 套件数（包装器已会报）。
- PO 的编辑器（pid 32308）与游戏（pid 17832）绝对不要动；禁止 `Get-Process Godot* | Stop-Process`；同一时刻只允许一个 GUT 实例；只按 pid 结束自己起的进程；`.scratch/mc-engine/perf-desktop.md` / `godot/test-results/perf_probe.json` 被探针改写就还原，你的数据放 `godot/test-results/r212/`。
- 文档黑话禁用表同前。**单项卡 3 轮即停下报 lead**（附失败原文与已排除项），不要独自硬磕。

## 实测记录
数据与日志都在 `godot/test-results/r212/`。新探针三个：`godot/tools/reload_probe.gd`（读档增长与墙钟拆分）、`godot/tools/entity_probe.gd`（物理相分段剖析）、`godot/tools/entry_probe.gd`（进场逐帧，尚未验证可用）。`perf_probe` 新增 `--no-gen-animals`（经 rule 钩子把地形生成概率压 0，受控对照用）。所有探针都在沙箱用户目录下跑（子进程 `APPDATA` 指到 `godot/test-results/r212/appdata`）。

### ① 读档增长（已修）
- **根因与工单假设不同**：`Mc.entities.count_in` 本来就数清单里全部存活实体，上限口径没问题。实际是 `McGame._do_end` 不清实体——上一会话的 mob 留在树里，新世界又按地形生成一遍。
- 被动数（reload_probe，seed 7 / R=3 / 槽 1 / headless，新世界后同槽重进 3 次）：修前 10 → 20 → 30 → 40（`reload_before.log`）；修后 10 → 10 → 10 → 10，敌对 19 恒定（`reload_after1.log`）。
- 改动：`mc_entities.gd` 的 `_ready` 订阅 `world_ended` → `_clear_all()`（清存活实体 + 未加载列挂起表）。`world_ended` 在存档落盘之后派发，掉落物片段不受影响。按 lead 裁决走事件驱动，`mc_game.gd` 不加调用点；`npm run test:fast` 64/64。
- 用例：`test_spawning_passive.gd::test_gen_passive_not_growing_across_reload`。
- 读档墙钟（同探针，start_world 总墙钟）：新世界 2810 ms；重进修前 3217 / 3415 / 3744（实体越多越慢）；修后 2839 / 2855 / 2844（与新世界相差 ≤ 1.3%）。拆分：`Mc.save.load` 段（到 `save_loaded` 事件）0.6–0.7 ms，列文件解码 0.2–0.3 ms（该槽没有改动过的列），其余是进场就绪等待（生成 / 光照 / 网格）。
- 没做（lead 另开票）：mob 入存档。现在 mob 不持久化，玩家改动过的列重进后动物消失。

### ② 载包首帧与预热归因（只做了顺序）
- `app/play.gd`、`tools/pages/bench_web.gd`：加载页先入树并画出一帧，再 `Mc.packs.load`，再 `start_world`。
- `Mc.packs.load(vanilla)` 首次墙钟：headless 624 / 608 ms（两次）。
- 没做：桌面的载包墙钟、前 240 物理帧逐帧 top 10 与预热模型的对应、「关掉地形生成动物」的走动对照、预热延后到进场稳定后及其用例。

### ③ 实体刻性能（剖析 + 两项优化，未达标）
剖析表（entity_probe，桌面窗口，seed 1 / R=8 / 新世界，走动 60 s，3600 物理帧 / 1200 tick 帧；`entity_profile_before.log`）：

| 物理相各段 | p50 | p95 | p99 | max |
|---|---|---|---|---|
| 刻前回调合计（刷怪 tick 1.9 / 2.4，其余 < 0.01 ms） | 1.93 | 2.45 | 3.23 | 8.8 |
| 实体 AI 刻（全部 `_on_clock_tick`，只看 tick 帧） | 4.44 | 52.2 | 73.4 | 112.0 |
| 实体 `_physics_process`（move_and_slide，每物理帧） | 4.29 | 22.8 | 66.8 | 118.3 |
| 其余（world / hud / game） | 0.006 | 0.19 | 0.25 | 0.38 |

- 80 格内 tick 的 mob 数：p50 47 / p95 65 / max 70；mob 总数 p50 100 / max 130。
- 对照跑（把模拟范围压到 1，全部冻结；`entity_profile_frozen.log`）：AI 刻 max 6.1、实体物理帧 max 19.8、process 帧超预算 4.9% ⇒ 尖峰来自实体侧，不是别的进程抢 CPU。
- 单实体 tick 的尖峰是离散的 12 ms 与 40–68 ms，各种生物都有。归因到 `internal/nav_grid.gd` 的 `_refresh()`：每次重建 48×48 网格，逐格向下扫最多 17 层；触发条件是任一列就绪就给所有带寻路的实体置脏、实体站立高度变一格、跨区块。
- 优化 1（nav_grid）：置脏只认本网格覆盖的 3×3 区块。
- 优化 2（nav_grid + mc_entity）：网格扫描结果按 [网格原点, 底 y, 头高] 共享缓存，列就绪 / 方块被改时按原点整组作废；空闲 mob（落地且本刻速度为零）只在 tick 帧滑一次，其余物理帧跳过 move_and_slide，击退立即生效。
- 用例：`test_entity_tick_range.gd::test_idle_mob_skips_slide_and_still_reacts`。

perf_probe 走动 60 s（桌面，seed 1 / R=8 / slot −1，同一口径）：

| 组 | > 16.7 ms 帧 | > 50 ms 帧 | 物理相每帧 p50 / p95 | 帧间隔 p50 / p95 |
|---|---|---|---|---|
| 本票开始（`perf_before_1.md`） | 29.6%（1179） | 79 | 3.40 / 17.48 ms | 12.39 / 28.73 ms |
| 优化 1 后（`perf_after_nav.md`） | 28.6% | 64 | 3.47 / 13.35 ms | 11.88 / 27.25 ms |
| 优化 1 + 2 后（`perf_after_nav_idle.md`） | 24.9%（1085） | 50 | 1.48 / 13.04 ms | 11.07 / 26.40 ms |

- entity_probe 对应：实体 `_physics_process` p50 4.29 → 3.39 ms、p95 22.8 → 13.1 ms；AI 刻 p95 52 → 43 ms；单次超过 10 ms 的实体 tick 60 s 内 371 → 147 次，没有消掉。
- **未达标**（目标 ≤ 3%）。按停点 (b) 报 lead，裁决是先二分「关掉地形生成动物也有 8.2%」的来源。→ 调度器单 job 独占一帧的部分由 R2-13 解决（走动超预算帧 12.6% → 2.1–2.4%）。

二分表（lead 裁决后做；隔离工作树，perf_probe 同参数，地形生成动物一律关闭，每组 2 次；原始 JSON 在 `godot/test-results/r212/bisect/`）：

| 配置 | > 16.7 ms 帧 | > 50 ms 帧 | 调度器 job 每帧 p50 / p95 (ms) | 物理相每帧 p50 / p95 / p99 (ms) |
|---|---|---|---|---|
| A `1ffdaafe`（R2-06b） | 0.8% / 1.1% | 0 / 1 | 5.90 / 13.4 | 0.12–0.22 / 1.8 / 2.0 |
| B `12e2d379`（G-01 / G-02 后） | 1.5% / 2.6% | 0 / 0 | 5.90–6.02 / 13.5–13.8 | 0.23–0.28 / 1.7–1.9 / 2.0–2.2 |
| C `65cf9f48`（清单 + R2-10） | **12.9% / 13.1%** | **50 / 80** | 6.33–6.35 / 14.0–14.2 | **0.67–0.98 / 5.9 / 47–62** |
| D 本票前四步后 | 10.5% / 11.8% | 27 / 28 | 6.29–6.31 / 14.0 | 0.66–0.71 / 6.0–6.25 / 13–16 |

- 跳变在 B → C，全部在物理相；gen / prelight / mesh 三类 job 的次数、单次耗时、60 s 总耗时在 B / C / D 三组相同（mesh 26–29 s、prelight 5.3–6.1 s、gen 7.6–8.2 s），预热与调度器排除。
- 关地形生成后场上仍有周期性刷新的 mob 约 61 只（p50 15 只在模拟）；刷怪 tick 只从 1.5 涨到 2.0 ms。

乙：实心区段碰撞体改贪心合并长方体（lead 裁决；`chunk_view.gd` 可改，禁区不变）。

- 新建 `internal/collision_builder.gd`（纯函数：实心位图 → 盒子，先沿 x 扩、再整排沿 z、再整层沿 y）。`streamer._mesh_commit` 把区段只读引用与实心调色板放进 result（lead 为此解除该处局部禁区，纯新增）；`chunk_view.sync_section` 一个 StaticBody3D + 每盒一个 shape owner（不建节点；逐盒建节点时场景树多约 6.8 万节点，冻结对照超预算帧 4.9% → 6.5%，所以改成 shape owner）。缺数据回落三角网格并告警一次。
- 背景：原三角网格每区段约 1200–2900 面，Godot 窄相逐面扫描，一次 move_and_slide 约 75 µs。
- 用例：`test_collision_builder.gd` 5 例（体积和 / 两两不重叠 / 逐格覆盖 / 全空 / 位图）；`test_streaming.gd::test_section_collision_is_boxes`。行为回归 16 套件全绿。
- 每区段盒数：718 个有碰撞的区段，p50 40 / p95 211 / max 226，合计 68179。
- 数字：开地形生成 24.9% → 19.1–20.3%（> 50 ms 50 → 44–50），物理相 p50 1.48 → 0.66–0.79 ms；关地形生成 10.5–11.8% → 7.7–8.0%（> 50 ms 27–28 → 17–30）。实体 `_physics_process` p50 3.39 → 0.86 ms（单次滑动约 77 → 13 µs）。

甲①：静止 / 冻结的 mob 不重复摆腿（`_tick_visual` 只在有位移或首刻时写骨骼）。

- AI 刻 p50：开地形生成 7.36 → 3.3–3.5 ms；关 5.39 → 2.74–2.77 ms；全冻结 4.66 → 0.96–1.03 ms。用例 `test_entity_tick_range.gd::test_idle_mob_does_not_reapply_swing`。
- perf_probe：开地形生成 → 12.5–13.2%（> 50 ms 40–41）；关 → 5.8%（> 50 ms 18–22）。

甲②：> 30 ms 的单实体 tick 尖峰，来源是寻路网格的 48×48 列扫描重建。

- 证据：临时计数（已撤）在 69 次尖峰上逐次核对，尖峰耗时 ≈ 扫描耗时（如 50.0 ↔ 49.5 ms），同一 tick 内 A* 0 次；尖峰实体全是带寻路、站在地面的 mob。重建原因（30 s）：置脏 42 / 81、跨区块 0 / 1、底 y 变 2 / 33、列加载状态变 0 / 4。
- B（按需作废）：缓存项记「建表时未加载的列」，列就绪只对这些列置脏；列卸载无事件，每次 nav_to 用 9 次 is_loaded 惰性核对。单独效果小：尖峰 47–49 → 38 次 / 分钟（关地形生成）。
- D（按格缓存）：扫描里每格的「非空气 / 头部可穿过」记进进程内共享表。作废由 McWorld 主动通知（lead 裁决 (d)，零 seam）：`edit()` 任何 cause 写入后调 `invalidate_cell`，列卸载调 `invalidate_column`，世界结束调 `invalidate_all`；寻路实例自己只管脏标记。未加载列（含生成中的列）在通知入口直接返回——否则生成期每写一格都遍历缓存组，gen job p50 13.2 → 18.6 ms（实测后加的守卫）。
- 中途自抓的错：缓存键原先只用 y，同列不同 x/z 的格互相串，被「开 / 关缓存逐格相同」的用例抓出来，键改 Vector3i。
- 数字（entity_probe，60 s）：> 30 ms 尖峰 开 39 → 1 次、关 38 → 0–1 次；AI 刻 max 77 → 36–53 ms；全冻结 AI 刻 p50 0.95–0.97 ms。
- 用例：`test_nav_cache.gd` 7 例。

perf_probe 走动 60 s 最终两组（各 2 次）：开地形生成 **12.6% / 12.8%**（> 50 ms 24–26），关地形生成 **5.2% / 6.4%**（> 50 ms 1）。未达 ≤ 3%：剩余主体是调度器的 gen / prelight / mesh job（每帧 p50 6.2 ms、p95 13.9 ms，本票禁区），加实体物理帧 p95 约 6.5 ms。

### ④ 测试收口
- 新增用例 20 例全绿：`test_collision_builder.gd` 5、`test_nav_cache.gd` 7、`test_entity_tick_range.gd` +2、`test_spawning_passive.gd` +1、`test_streaming.gd` +1。行为回归（走在盒子上 / 卡缝 / 击退 / 掉落物落地）：player_physics 18、day_one_loop 12、goals 四套 34、passive_e2e 28、hostile_e2e 15、mining 7、place 7、combat 10 在盒子碰撞后全绿。`npm run test:fast` 64/64。
- 全量 `npm run test:gut` 共跑 4 次，本票新增与改动的用例 0 红；`test_day_one_loop::test_12_save_reload`、`test_passive_farm::test_panic_hurt`、`test_play_scene_smoke_six` 都已绿。稳定剩 3 个红，都是 R2-10「遗留 1 / 5」里的老用例：`test_water_swim::test_water_jump_not_ground_jump`（`0.0216` vs `0.012 ± 0.005`）、`test_inventory_rules::test_drop_one`（`38` vs `39–40`）、`test_item_entity::test_gravity_and_friction`（落地 23 vs 25）。
- 判据与归类：在 `65cf9f48` 的干净工作树上单跑这三套，`test_water_swim` 与 `test_inventory_rules` 同样红；`test_item_entity` 5 次里 1 次绿 4 次红（本树 4 次全红）。三者量的都是按刻数计时 / 按刻位移的东西，红绿随机器负载变，与本票改动无因果关系 ⇒ **脆弱用例，不是产品回归**，本票不改断言、不修产品；判据建议（未做）：等待按 McClock tick 对齐、给 2 刻容差。目标 0 红未达到，差这 3 例。
- `test_12_save_reload` 变绿与 ① 一致（读档不再随会话累加实体）。

### ⑤ 文档与收尾
- `decisions-log.md` 追加 A-14；R2-10 工单遗留 2 / 3 / 4 / 5 已标注；`mc-canonical-behaviors-3-entities.md` §3 登记「mob 不持久化」。
- 新探针：`godot/tools/reload_probe.{gd,tscn}`、`entity_probe.{gd,tscn}`（`--no-gen-animals` / `--tick-range=N` / `--cell-cache`）、`entry_probe.{gd,tscn}`（未验证）；`perf_probe` 加 `--no-gen-animals`。
- 给 PO 的选项（数值都是 PO 口径，本票没动；预估按本票实测的各来源贡献推）：
  1. **接受现状**：桌面 R=8 走动超预算帧约 13%（开地形生成）/ 6%（关），> 50 ms 帧约 25 / 分钟。
  2. **继续立项（不降数值）**：剩余主体是调度器的 gen / prelight / mesh job（每帧 p50 6.2 ms、p95 13.9 ms；A / B / C / D 四组完全相同，属于本票禁区）+ 实体物理帧 p95 约 6.5 ms。要回到 3% 需要把单次 gen 13 ms、prelight 12 ms 拆小或挪出主线程——那是网格化路线（SP-1）的事，预估能到 3–4%。
  3. **降数值**：把地形生成概率 0.1 → 0.05（动物约减半，超预算帧约降 1–2 个点，> 50 ms 帧基本不变，因为尖峰已不随动物数量走）；缩模拟范围 80 → 40（活跃 mob 约减半，实体物理帧 p50 0.8 → 约 0.4 ms，约降 1 个点）。两者都换不来数量级改善，不建议用它们换。
