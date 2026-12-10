# R2-10 看不到动物：被动刷怪被轮转切片稀释 + 缺少地形生成时的动物（PO 试玩反馈）
> 依赖：G-01 / G-02 已合入 · 预估 0.5–1 d · 实现者 spawn-a（glm-5.3-flash）· 上游：PO「我目前好像一个动物都没看到」· 基准 Minecraft Java 1.21.4

## 根因（lead 已读源码确认，2026-12-09）
1. **R2-03 轮转切片误伤慢节拍类别**：`spawn_engine.gd` `tick()` ≈ :78–88——每刻只扫 `k = max(25, ⌈cand/12⌉)` 个候选区块（性能优化，对每刻都刷的 hostile 正确）。但 passive / ambient 的节拍是 `spawn_passive_interval = 400` tick（20 s）：**只有节拍那一刻才扫一次，而那一刻也只扫 k 个** ⇒ 相比 R2-03 之前（节拍刻全量扫 ~289 列），单次节拍的尝试数降到 1/7–1/12，动物密度同比下降一个数量级。注释「单列刷怪期望频率降为 1/N」对 hostile 成立（每刻都补回来），对 20 s 一次的类别不成立。测试没抓到：`test_spawning_passive` 等直接连调 `_spawn_tick` 上千次。
2. **缺少地形生成时的动物**：原版被动生物主要来自区块生成（1.18+：每个新生成区块按概率生成一小群 `creature` 类生物，权重取群系 spawners；周期性刷新只是补充）。本引擎只在 `spawn_engine.tick` 做周期性刷新，`streamer` 生成新区块时不产动物 ⇒ 新探明的区域永远空。

## 契约
### ① 慢节拍类别不切片
- `tick()`：hostile 维持轮转切片不变；**passive / ambient 在节拍刻全量扫描全部候选**（每 400 tick 一次全扫 ≈ R2-03 之前单刻成本，摊到每刻可忽略——给出实测：R=10 站立，节拍刻 `_spawn_tick` 耗时与非节拍刻耗时）。实现上不要复制 `tick()`；在候选遍历处按类别决定扫描上限（`k_full = cn`）。
- 注释同步改正（说明切片只对每刻类别成立）。

### ② 地形生成时的被动生物群（对齐原版）
- VanillaPack `rules.json` 新增：`spawn_gen_passive_chance`（新区块生成动物群的概率；原版 1.18+ 区块生成 `creature` 的口径查 jar / 既有研究文档给值，写明来源与置信度；零包缺省 0 = 不刷，T3）、`spawn_gen_group_min` / `spawn_gen_group_max`（群规模，取原版区间；零包 0）。
- `spawn_engine` 新增内部入口（下划线方法或静态函数，不增公开成员）：`on_column_generated(world, col, c, rng)`——掷概率 → 在该列随机格找可站格（复用 `_pick_y`）→ 用 `spawn_table_passive` 权重选 def → **仍过 `can_spawn` 钩子**（草方块等条件不绕过）→ 复用 `_spawn_group` 成群。
- 调用点：`streamer._gen_commit` 在列**新生成**路径（非读档恢复的列、非 LOADING 入表路径）调用一次；R2-06b 的 `pri` 逻辑不动。列生成时世界可能尚无玩家（进场期）——群以出生点 / 列中心为参照落位，不依赖玩家；实体在 `world_started` 前生成的处理沿用现有实体入树流程（先查 `Mc.entities.spawn` 是否要求玩家存在，若要求则改为把待生成群入队，`world_started` 后统一落——写明你选了哪种及原因）。
- 确定性：rng 取世界种子派生（同 seed 同动物分布），与现有 `spawn` rng 口径一致。
- 存档：这些动物走既有实体存档片段（`meta.entities`），读档回来的列不再触发生成（只在新生成路径调用）。

### ③ 测试
- `tests/unit/test_spawning_passive.gd`：① `test_passive_beat_scans_all_candidates`——R=4 起世界，节拍刻调用 `tick` 后，统计被尝试的候选数 = 全部候选（用探针替身 / 计数钩子；修复前只扫 k 个，必红）；② `test_gen_spawn_group_on_new_column`——新生成若干列（如 40 列，概率调到 1 的 rule 覆盖）→ 每列恰好一群、群规模在区间内、全部站在草方块上、`can_spawn` 钩子被调用；③ `test_gen_spawn_zero_rule_no_animals`——零包（概率 0）不刷；④ `test_gen_spawn_not_on_restored_column`——同一列读档恢复路径不触发（直接调 `_gen_commit` 的 LOADING 分支）。
- 现有 `test_spawning_{ring,cap,passive}.gdd`（以实际文件名为准）全部保持绿；`test_streaming` / `test_save` 不受影响。

### ④ 实测（Godot 窗口内）
- 探针（复用 `perf_probe` 或 `look_probe` 的起法，必要时加一个极小的只读计数探针）：seed 1、R=8，进场后 0 s / 30 s / 60 s 各统计一次玩家 48 格内被动生物数量与种类；对照修复前（`git stash` 或隔离工作树）同口径数字，写进工单。目标：进场 30 s 内可见 ≥ 3 只动物（原版观感），60 s 内 ≥ 8。
- 性能：`perf_probe` 站立 + 走动 60 s，节拍刻的刷怪 tick 耗时、超预算帧比例（走动基线 0.2%）不升。

### ⑤ 文档
- `docs/godot-reset/decisions-log.md` 追加决策（编号顺延，当前最新 A-10，下一位实现者可能用 A-11——用 **A-12**）：慢节拍类别不切片；地形生成动物群的口径与数值来源。
- `docs/mc-base/mc-canonical-behaviors-3-entities.md` 若有「被动生物生成」条目，补一句现状与偏差。

## 验收
1. 新增 4 例修复前必红、修复后绿；`GUT_SELECT=test_spawning_passive,test_spawning_ring,test_spawning_cap,test_streaming,test_save,test_hostile_e2e` 全绿。
2. `npm run lint:gd` 零命中；`npm run test:fast` 63/63（T3：新 rule 键在零包缺省表登记，数值只住 VanillaPack）。
3. 实测数字写进工单：进场 30 s / 60 s 动物数量（修前 / 修后）。

## 不要做
- 不改 hostile 的切片逻辑、不改 `spawn_max_dist` 等既有 rule 数值、不改 `can_spawn` 钩子语义。
- 不做 aquatic / ambient 的地形生成（蝙蝠在洞穴、水生在水下地形——平原无洞穴，记偏差）。
- 不动 `model_builder.gd` / `mc_entity.gd` 的模型加载路径（G-03 另有人在改）、`chunk_mesher.gd` / `streamer._mesh_*`（R2-09 另有人在改）；`streamer.gd` 只允许在 `_gen_commit` 新生成分支加一处调用。
- 不 git 提交；不删 `.scratch` 已跟踪文件；不动 addons/。
- **两段式**：第一阶段只写代码与用例，不跑 Godot，写完 `send_message` 报 lead「已写完，申请 Godot 窗口」并停下。PO 的编辑器（pid 32308）与 PO 正在玩的游戏（pid 17832）**绝对不要动**；禁止 `Get-Process Godot* | Stop-Process`；同一时刻只允许一个 GUT 实例；跑完只按 pid 结束自己起的进程。
- 改文件只用 edit/write 工具；LF / 无 BOM / 结尾换行；`godot/project.godot` 若被改动，`git checkout` 还原并报告。
- 每次 `read` ≤ 200 行。文档禁用黑话：守门（改「质量门禁」）、装具（改「夹具」）、对拍（改「比对」）、不落（改「不回填」）、钉死（改「锁定」）、护栏（改「保护」）、转绿（改「修复通过」）、在飞、欠账、立票、拆票、断言红、代改、红因。

## 偏差登记（实现者 spawn-b，第一阶段）
- **地形生成路径不受类别上限约束**（lead 裁决 1，对齐原版区块生成不做上限检查）：`on_column_generated` 的 ctx（首只 + 群内逐只）带 `from_generation: true`，VanillaPack `can_spawn` 在该标志为真时跳过上限门，草方块门等照旧；周期性刷新的 ctx 不带此键，`test_passive_cap` 口径不变。连带后果：动物数超过 `mob_cap.passive` 后周期性被动刷新在该世界不再发生（与原版「周期性刷新只是补充」一致）。密度估算：每列期望 0.1 × 4 = 0.4 只，R=8（数据环 441 列）进场约 177 只，R=9 测试夹具约 210 只——性能影响待 perf_probe 实测。
- **批量桥路径**（lead 裁决 2）：桥的 commit 不在 `_do_gen` 早退时发生，而是稍后异步调 `_gen_commit(c, col)`（`mesh_gen_bridge.gd` 三处，含自检的 3×3 列）。因此未在早退分支加调用，改为 `_gen_commit` 缺省 `generated = true`，读档恢复与 LOADING 入表两处显式传 false；桥文件未改。用例以替身执行器（返回 HANDLED 并按桥口径调 `_gen_commit`）覆盖。
- **读档恢复路径无独立用例**（lead 裁决 3）：`_restore_column` 需要真实槽存档；代码上它与 LOADING 入表走同一 `generated = false` 分支（`streamer._do_gen` 处有注释）。
- 概率 0.1 的置信度为中高（wiki + 既有复核记录，未从 jar 字节码确认）；群规模 4–4 未区分马 2–6 / 驴 1–3。

## 根因追加（lead 核实，优先级最高）
3. **原版包清单漏了实体登记**：`packs/vanilla/manifest.json` 的 `data` 没有 `entities` ⇒ 真实游戏里从未登记任何原版生物 def（敌对也没有），测试全靠夹具手登。这才是「看不到动物」的首要原因，上面两条是它之上的第二层。修法：清单加 `"entities": "entities/**/*.tres"`（47 def，全 `minecraft:`，无命名空间冲突）。

## 测试隔离落地（全量 GUT 605 例，清单后 22 红 → 修后见末节）
- **重复 id ×18 例**（spawning_passive / cap / ring）：泄漏源是 `spawn_fixture.setup()` 在载包前预登 zombie / sheep / arrow，零包用例不载包 ⇒ 带 owner 的登记留到下个用例载包时相撞。修：夹具不再预登；`test_zero_pack` 自己登记；`goal_fixture.rollback_defs()` 在 teardown 回滚。三套真实断言 19/19 通过。
- **夹具世界变慢**：半径 9 的夹具世界每例起手带约 200 只动物跑 AI，刷怪三套慢约一倍（passive 473 s、ring + cap 760 s，基线 228 / 405），把并行 worker 拖过 700 s 超时。修：`SF.start_world` 缺省用 rule 句柄关掉地形生成动物（这些用例验的是周期性刷新）；修后 175 / 206 / 236 s。
- **卸包回滚 ×1 例**（`test_passive_farm::test_zero_pack_xp`）：清单登记后真卸包会回滚 def 并清掉其实体。修：不卸包，rule 句柄把 `passive_xp` 覆盖成空表。
- **载包帧变重导致的相位错位 ×1 例**（`test_combat::test_crit`）：抬升后「固定等 2 物理帧」依赖起手帧相位。修：先对齐到玩家自身刻相位（`_f == 1`）再抬升、等 1 帧；业务断言不动。
- **共用随机数发生器 ×1 例**（`test_day_one_loop::test_03_craft_2x2`，木棍 9 ≠ 8）：VanillaPack 的掉落与敌对刷怪的亮度抽签共用 `_loot_rng()`；全部敌对 def 登记后抽签次数变了，清树叶的随机掉落多 1 根木棍（trace：tick 498 掉木棍、tick 877 骷髅白天烧死）。修：按增量断言「背包木棍增量 − 期间拾取 = 8」。
- **确认测量（隔离工作树，headless）**：载包墙钟首次 276.7 → 566.3 ms，卸后重载 66 → 87 ms，def 2 → 49；起世界后前 240 物理帧最重 21.8 ms（空闲节拍约 20.7 ms），预热队列起点为空 ⇒ 不是 G-03 预热的问题，是载包那一帧。

## 实测记录（实现者 spawn-b，2026-12-09；Godot 4.7.2 桌面 / headless，同机同时段）
- **动物数量**（`godot/tools/animal_probe.{gd,tscn}`，seed 1、R=8、slot −1、headless）：修前（隔离工作树 HEAD）0 / 30 / 60 s = **0 / 0 / 0**；修后玩家 48 格内 **17 / 17 / 17**（羊 4、牛 4、鸡 4、驴 4、猪 1），全场被动 21 / 63 / 83，60 s 敌对 70（上限）、冻结 96。目标 30 s ≥ 3、60 s ≥ 8：达成。
- **性能**（`tools/perf_probe.tscn` 走动 60 s、seed 1、R=8、`--slot=-1`、1280×720 桌面；原始 JSON `godot/test-results/r210/`）：

| 组 | 超预算帧（>16.7 ms） | >33.3 ms | >50 ms | 每物理帧 p50 / p95 | 刻前 p50 / max（ms） |
|---|---|---|---|---|---|
| 今日 HEAD 基线 | 66（**0.30%**） | 0 | 0 | 0.12 / 1.75 | 1.45 / 2.41 |
| R2-06b 历史基线 | 50（0.20%） | 0 | 0 | 0.10 / 1.66 | 1.38 / 2.22 |
| 门开、无动物（对照） | 531（8.2%） | 93 | 66 | 0.75 / 5.20 | 1.71 / 3.68 |
| **门开、有动物（当前主树）** | 1062（**25.0%**） | 110 | 60 | 2.58 / 17.61 | 1.96 / 13.97 |
| 门关、有动物（对照） | 1172（**50.6%**） | 457 | 289 | 4.68 / 50.72 | 1.78 / 6.96 |

  模拟范围门把超预算帧减半（50.6% → 25.0%，>50 ms 帧 289 → 60），但**验收「不高于基线 0.2%」未达**。超预算帧归因（门开有动物）：刻前（时钟 / 刷怪 / 玩家）432、prelight 184、mesh 164、gen 138、HUD 39、其它 105。「无动物」组的 8.2% 与动物无关，来自清单登记后的其它开销或同期未提交改动，未拆分。
- **读档**（临时探针，存档 → 重进，seed 7、R=3、槽 1、headless，各 3 次）：修前 4.61 s ×3 稳定；修后 5.96 / 6.61 / 7.00 s，且每读一次实体多 10（见遗留 ③）。
- **载包**：首次 +290 ms、重载每次 +21 ms；`play.gd:32–33` 先载包后建加载页 ⇒ 这 0.29 s 停顿在加载页出现之前（PO 会看到起手一次短停顿）。

## 真实游戏行为变化（供 PO 知悉；数值未自行调整，调不调由 PO 定）
- **修前**：真实游戏里没有任何原版生物——白天没动物，夜里也没有敌对（清单没登记，刷怪引擎选不出 def）。
- **修后白天**：进场即有动物，48 格内约 17 只、全场 60 s 内约 83 只（羊 / 猪 / 鸡 / 牛 / 马 / 驴）；新生成的区块约 10% 带一群 4 只，不受 10 只上限封顶；80 格外的动物原地不动。
- **修后夜里**：僵尸 / 骷髅 / 苦力怕 / 蜘蛛（另加 `spawn_table_extra` 的女巫 / 史莱姆 / 幻翼 / 嘎枝低权重），24–128 格、上限 70，白天会烧的会烧掉并掉落物。
- **对 6 岁儿童玩家**：夜里首次会出现主动逼近的敌对生物，其中**苦力怕会炸毁孩子搭的建造**，僵尸 / 骷髅 / 蜘蛛会追打；动物数量级是以前的「零」到几十只，孩子会看到成群的牛羊鸡。另有两处体验变化：进游戏起手多约 0.3 s 停顿（加载页出现之前）、读档比以前慢约 1.4–2.4 s。
- **性能**：桌面 R=8 走动时约每 4 帧有 1 帧超预算（修前约每 300 帧有 1 帧）。iPad 上会更明显。要回到基线需要降密度 / 恢复某种上限 / 缩小模拟范围，或降低单只动物的每帧开销——都是数值或性能立项，由 PO 与 lead 决定。

## 遗留（lead 接手或待裁决）
1. **`test_water_swim::test_water_jump_not_ground_jump`——清单后新红，待修（lead 接手）**。R2-12 复核：在 `65cf9f48` 干净工作树上单跑同样红，是负载敏感的脆弱用例（见 R2-12 ④），仍未修。失败原文：`[0.0216] expected to equal [0.012] +/- [0.005]`（基线绿）。已查到：水中竖直序列 `vy = (vy + 0.04) × 0.8 − 0.02` 在**刻末帧**（`_f == 2` 的 `post_tick`）写回；有 jump 首刻 0.012、第二刻 0.0216，无 jump −0.02、−0.004。实测帧序（在玩家 `_f == 1` 时按下 `mc_jump`，随后逐物理帧读）：`f=-1 vy=-0.0200 | f=0 vy=-0.0200 | f=1 vy=-0.0200 | f=-1 vy=-0.0040`——按下后**连续两个刻末都没看到 jump**，即这两个 tick 里 `Mc.input.is_pressed(&"jump")` 为假；我按「玩家自身 `_f` 相位」对齐的模型不成立，未继续往 `McInput` 的采样节拍追。该用例现已还原为基线写法（单进程 / 两套件配置下绿，全量并行下红）。同文件 `test_underwater_visual_toggle` 报 `Mc.world._env` 为 Nil 的脚本错误，纯基线在小配置下同样红，是既有顺序依赖，不在本票修。
2. **`test_day_one_loop::test_12_save_reload`——清单后新红，待查**。**转 R2-12 ④**（读档变慢的主因「实体跨会话累加」已在 R2-12 ① 修掉，用例本身的全量结果见 R2-12）。两次形态：`time_of_day 延续 Δ 857 / 918 / 964 > 800`（读档预算，测试口径，不放宽）；一次 `放料回读槽 1 = oak_planks ×2（期望 ×1）`。基线 3 次绿。独立探针显示读档确实变慢（见上），修法由 lead 定。
3. **读档后被动每会话 +10**：~~读档回来的被动在未加载列里挂起、不计入 `count_in`，周期性刷新按上限 10 又补满~~（R2-12 实测推翻此假设：`count_in` 本来就数全部存活实体）⇒ 实际根因是 `end_world` 不清实体，上一会话的 mob 留在树里，新世界再生成一遍。**已修，转 R2-12 ①**（实体清场挂 `world_ended`；修后 10 → 10 → 10 → 10）。mob 不入存档这一事实登记在 `mc-canonical-behaviors-3-entities.md` §3，由 lead 另开票。
4. **性能未达验收**：见实测表。**转 R2-12 ③**（剖析表与前两项优化已做，走动超预算帧 29.6% → 24.9%，仍未达 ≤ 3%，等 lead 裁决）。相关数值（`spawn_gen_passive_chance`、群规模、`mob_cap.passive`、`entity_tick_range`）都是 PO 口径，未自行调。
5. **刻边 / 阈值敏感用例（未动，登记；成因未定）**：`test_inventory_rules::test_drop_one`（`[38] expected between [39] and [40]`）、`test_item_entity::test_gravity_and_friction`（`落地 tick 23 vs 25（±1）`）、`test_passive_farm::test_panic_hurt`（`40 tick 位移 ≥ 6 格（0.62 → 6.44）`）。**转 R2-12 ④**。基线（HEAD、HEAD + 他人改动）同配置稳定通过；清单后在 4 个 worker 并行的全量里各红过，四套件单进程配置下三次复跑结果为「两次通过、一次 `test_drop_one` 与 `test_panic_hurt` 失败」⇒ 不是单纯的并行负载问题，可能与载包帧变重后的相位 / 随机序列变化有关，未定位。
6. **共享随机数发生器**：VanillaPack 的掉落与敌对刷怪亮度抽签共用 `_loot_rng()`，刷怪活跃度会改变掉落序列。本次只在测试侧按增量断言规避，未拆开。
