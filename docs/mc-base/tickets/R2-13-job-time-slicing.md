# R2-13 调度器任务时间切片：单个 job 不再独占一帧（gen / prelight / mesh）
> 依赖：R2-12 已合入（e5b8b0a9）· 预估 1 d · 实现者 entity-perf-a（续任，掌握全部性能探针与对照口径）· 上游：R2-12 未达项「≤ 3% 的剩余主体是调度器单 job 超预算（R2-03 遗留）」

## 背景（R2-12 实测，数据 `godot/test-results/r212/`）
- 走动 60 s（seed 1 / R=8 / slot −1 / 桌面）：调度器每帧 p50 6.2 ms / p95 13.6 ms；单 job：gen 13.1–13.5 ms（约 600 次 / 60 s）、prelight 12.2–12.7 ms、mesh p50 5.9（p95 更高）。物理相（实体 + 玩家）现在 p50 0.7–1.5 / p95 6–13 ms。二者相加贴着 / 越过 16.7 ms ⇒ 开地形生成 12.6% / 关地形生成 5–6% 的帧超预算。
- 调度器 `internal/frame_scheduler.gd`：job = 一次 `Callable` 调用，原子执行；预算只决定「还开不开下一个 job」，不约束已开始的 job ⇒ 一个 13 ms 的 job 总能独占一帧。
- 加载顺序按环距优先（R2-06b），进场两阶段（R2-06）；这些口径不变。

## 契约
### ① 调度器：支持「可续 job」
- `push(lane, key, job, pri := 0)` 的 job 允许返回一个 `Callable`（下一段）或 `null`（完成）。返回 Callable 时调度器把它**放回同车道队首**（保持 key 与 pri，不重复计入 `_queued`），并在「本帧已用 ≥ 切片预算」时停止继续执行、留到下一帧。
- 切片预算：新增内部常量 / ProjectSettings 项 `mc/world/job_slice_usec`（缺省 = 走动预算的一半；loading 档不变——进场期允许大 job 连跑，行为与现在一致）。job 内部通过 `FrameScheduler.should_yield()`（静态：本帧已用 ≥ 切片预算）决定是否让出。
- 不变量（用例锁定）：同 key 同时刻只有一段在队；`cancel(key)` 能取消「续段」；`pending()` 计数不因续段变化；EDIT 车道（卸载 / 编辑重网格，便宜）不切片；无返回值的旧 job 行为逐字节不变。
- 现有 `test_frame_scheduler.gd` 8 例必须原样通过；新增 4 例（续段回队首且保 pri / 到切片预算让出 / cancel 续段 / 旧 job 不变）。

### ② 三个重 job 改造为分片（每片 ≤ 切片预算，按数据自然边界切）
- **prelight**（`streamer._prelight_job` → `LightEngine.sky_spread` 等）：按 y 区段或按 16 行一批切；每片末 `if FrameScheduler.should_yield(): return 下一片的 Callable`。分片不得改变结果：用例——同列「一次性跑完」与「强制每片让出」产出的天光数组逐字节相同。
- **gen**（`streamer._do_gen` → `_world._gen_chunk`）：按生成器阶段 × y 区段切（`_sorted_generators()` 的每个生成器调用是自然边界；最重的地形填充在其内部按区段切——地形生成器在 `packs/vanilla/gen/terrain_plains.gd`（包代码）与引擎 `_fill_gen` 快速路径（R2-03 内联过）：优先在**引擎侧**把列生成按区段分批驱动，尽量不改包代码；必须改包代码时只加「让出点」，不改生成逻辑）。用例——同 seed「一次性」与「分片」生成的列逐格相同（`test_terrain_plains` 既有同 seed 一致性用例 + 新增 1 例强制分片）。
- **mesh**：p50 已在预算内，只在 p95 超预算的来源明确时处理（先量：mesh job 耗时分布与区段复杂度的关系；若 ≤ 切片预算的占 95% 以上则不动）。
- Web 批量桥路径（`mesh_gen_bridge`）：不在本票改；在工单登记「桥路径的 job 独占问题另议」。

### ③ 验收（全部要数字）
1. perf_probe 走动 60 s（seed 1 / R=8 / slot −1 / 桌面，各 2 次）：开地形生成 / 关地形生成两组的 > 16.7 ms 帧（目标 **≤ 3%**）、> 50 ms 帧、调度器每帧 p50 / p95、单 job 最大耗时（切片后应 ≤ 切片预算 + 一片的粒度）。
2. 进场不受影响：perf_probe 站立进场秒数（桌面缺省 R=8，对照 R2-06b 的 2.50 s；loading 档不切片，允许 ± 10%）。
3. 行为不变：`test_terrain_plains`、`test_light_engine`、`test_block_light`、`test_streaming`、`test_game_start`、`test_day_one_loop`、`test_save` 全绿；新增分片等价用例全绿。
4. 全量 `npm run test:gut`：除 R2-10 遗留的 3 条顺序敏感用例外 0 红（那 3 条不在本票范围）。
5. `npm run lint:gd` 零命中；`npm run test:fast` 64/64（T3：新常量登记；T8 不动基线）。

### ④ 文档
- `decisions-log.md` 追加 **A-15**（可续 job 协议、切片预算、为什么 loading 档不切、前后数字）；`engine-api-v0.1.md` 无 API 变更不动（若加了 ProjectSettings 项，在文档的设置项表里登记）；R2-12 工单「未达」指向本票。

## 不要做
- 不改加载顺序 / 优先级 / 预算数值 / 进场判据；不改生成器与光照的算法和结果；不动 `chunk_mesher.gd` 的算法。
- 不 git 提交；不删 `.scratch` 已跟踪文件；不动 addons/；禁止 `git stash`；对照用隔离工作树。
- 改文件只用 edit / write 工具；每次 `read` ≤ 200 行；LF / 无 BOM / 结尾换行；子集跑 GUT 后核对 junit 套件数。
- PO 的编辑器（pid 32308）与游戏（pid 17832）绝对不要动；禁止 `Get-Process Godot* | Stop-Process`；同一时刻只允许一个 GUT 实例；只按 pid 结束自己起的进程；`.scratch/mc-engine/perf-desktop.md` / `godot/test-results/perf_probe.json` 被探针改写就还原，数据放 `godot/test-results/r213/`。
- **每天 14:00–18:00 休眠**（lead 会通知；届时做完手上一处修改即停）。
- 文档黑话禁用表同前。单项卡 3 轮即停下报 lead。

## 实测记录
数据在 `godot/test-results/r213/`（`perf_baseline_*` 是 R2-12 最终那四次拷过来的切片前基线，`perf_pre_*` 只切 prelight，`perf_gen_*` 再切 gen；`gen_probe.log` 是列生成分项计时）。新探针 `godot/tools/gen_probe.{gd,tscn}`（列生成逐项耗时）。

### ① 调度器：可续 job
- `frame_scheduler.gd`：job 返回 Callable = 下一段 → 放回同车道队首（保 key 与 pri，`_queued` 条目不动），已到切片预算就本帧停；`static should_yield()` 只在 `_process` 内为真；`job_slice_usec`（ProjectSettings `mc/world/job_slice_usec`，缺省 0 = 走动预算的一半 = 2000 µs）；loading 档 `slice_usec()` = 0 不切片。`jobs_done` 只在整段完成时 +1，`trace` 每段回调一次。
- 用例：原 8 例原样通过，新增 4 例（`test_frame_scheduler.gd` 12/12）。
- 切片前单 job 耗时（perf_probe 走动 60 s，开地形生成两次 / 关两次，µs）：gen p50 13553 / 13551 / 13471 / 13572，max 22185 / 22706 / 14822 / 14792；prelight p50 12222 / 12163 / 12167 / 12164，max 19812 / 19579 / 19589 / 19814；mesh p50 6028 / 6000 / 5997 / 6048，p95 11224 / 11187 / 11181 / 11229，max 13200 / 12572 / 13041 / 12933；unload p50 约 230。

### ② prelight 分片
- `light_engine.gd`：`sky_spread` 拆成 `sky_spread_new` + `sky_spread_step(world, st, allow_yield) -> bool`，状态住 `_SkyState`；让出点：种子按 3×3 的 9 个列逐列入桶、BFS 每弹 64 格、每个亮度级结束。原 `sky_spread` 保留为一次性包装。`streamer._prelight_job` 改可续（直接调用时同步跑完）。
- 等价用例：`test_light_engine::test_sky_spread_resumable_equals_oneshot`（强制每个让出点都让，天光数组逐字节相同、变化集合相同）。
- 数字：prelight 段 p50 2460–2468 / p95 3218–3242 / max 4059–4296（n≈2400）；走动超预算帧 开 12.6% / 12.8% → 7.8% / 6.6%，关 5.2% / 6.4% → 3.6% / 3.5%；prelight 60 s 总耗时不变（5.5–6.3 s）。

### ② gen 分片
- 列生成分项（`gen_probe`，12 列，p50 µs）：整体 9197；地形 8180、水 134、煤 42、树 153；重算高度图 953；sky_apply 4524。地形占 89%，必须切进它的循环。
- `mc_world.gd`：`_gen_chunk(cx, cz, yield_cb := Callable(), task := null)` 可续；单元 = 实现了 `apply_step` 的生成器的一步 / 一个整体 `apply` / 重算高度图；`_generating_on` 只在单元执行期间为真。生成器可选协议 `apply_step(chunk_pos, world, rng, state) -> bool`（真 = 没做完），`engine-api-v0.1.md` 生成器表已登记；`terrain_plains.gd` 按行推进（`apply` = 循环调 `apply_step`，rng 顺序不变）。`sky_apply` 拆成 `sky_apply_new` / `sky_apply_step`（按区段）。`streamer` 缺省 gen 路径 = 可续「生成 → sky_apply → 提交后半」；桥 / 读档恢复 / 自定义执行器照旧一次性。
- 用例：`test_terrain_plains::test_sliced_gen_identical`（强制让出，4 列 SHA-256 与高度图逐字节相同）、`test_light_engine::test_sky_apply_resumable_equals_oneshot`（经真调度器分片，天光逐字节相同）。bridge fixture 重生成，parity 过。
- 数字：

| 组 | > 16.7 ms 帧 | > 50 ms 帧 | 调度器每帧 p50 / p95 / max (ms) | gen 段 p50 / p95 / max (µs) | 进场 (s) |
|---|---|---|---|---|---|
| 切片前 · 开 | 12.6% / 12.8% | 24 / 26 | 6.17 / 13.9 / 22.2 | 13550 一整块 | 2.9–3.0 |
| 只切 prelight · 开 | 7.8% / 6.6% | 21 / 22 | 6.0 / 13.6 / 21.4 | 同上 | 3.5 / 2.9 |
| 再切 gen · 开 | **2.4% / 2.1%** | 27 / 32 | **2.89 / 8.5 / 14.4** | 2107–2116 / 2762–2834 / 3366–8686 | 3.01 / 2.90 |
| 切片前 · 关 | 5.2% / 6.4% | 1 / 1 | 6.1 / 13.8 / 19.9 | 13471–13572 | 2.6 |
| 只切 prelight · 关 | 3.6% / 3.5% | 1 / 0 | 5.96 / 13.5 / 17.1 | 同上 | 2.64 / 2.65 |
| 再切 gen · 关 | **0.6% / 0.5%** | 14 / 0 | **2.81 / 8.4 / 14.0** | 2109–2112 / 2762–2781 / 3366–3410 | 2.66 / 2.67 |

- 目标 ≤ 3%：两组都达到。gen 60 s 总耗时 7.5–8.2 s → 6.0–6.2 s；排队积压 pending p50 144 → 201、p95 343 → 370。
- 进场：2.66–3.01 s；同机切片前就是 2.64–2.99 s（R2-06b 的 2.50 s 是另一天的数），loading 档代码路径未动。
- 剩余的 > 50 ms 帧（开 27–32 / 关 0–14）归因全是「physics:pre」20–36 ms 的尖峰（实体侧，R2-12 范畴），不是调度器 job。
- 尖峰帧打点（lead 追加，限时一轮；entity_probe 开地形生成 45 s，单实体 tick > 8 ms 共 65 次，8–28 ms）：100% 伴随一次寻路网格重建（`nav_grid` 的 48×48 列扫描，按格缓存后单次 8–28 ms），距上一次列就绪 0–6 帧，全部是带寻路、站在地面的 mob（creeper / chicken / zombie 为主；鸡 60 s 内 > 10 ms 的 tick 有 36 次）。刷怪 tick p50 2.0 / p95 2.8 / p99 3.5 / max 14–20 ms，不是主源；没发现「每个候选重算类别计数」这类明显浪费（`count_in` 每次尝试扫一遍实体表，已包含在 2 ms 里）。只报数据，修法由 lead 定。临时诊断计数已撤。
- mesh 没动：p50 6 / p95 11 / max 12.5 ms，目标已达成不需要切；要切得动 `_mesh_request`（约 4 ms 的 GDScript 边界表）或 `chunk_mesher.build`，都在禁区。
- 踩坑：续段函数第一版没真正续跑（列卡在 LOADING、队列空转），临时探针抓出后修掉，探针已删。

### ③ 验收
- 行为不变套件：test_terrain_plains 9、test_light_engine 11、test_block_light 8、test_streaming 15、test_game_start 7、test_day_one_loop 12、test_save 6 全绿；T4 trial pack 13、mesh_gen_bridge 4 绿；`npm run test:fast` 64/64。
- 全量 `npm run test:gut`：628 例，2 红，都是 R2-10 遗留的负载敏感老例（`test_passive_farm::test_panic_hurt`、`test_water_swim::test_water_jump_not_ground_jump`）；本票新增与改动的用例 0 红。`npm run lint:gd` 零命中；`npm run test:fast` 64/64（T3 登记了 light_engine 的 64；T8 基线没动，McWorld 的可续生成经 `_gen_chunk` 原缝的 task 参数续跑，零新缝）。
- 中途修掉的一个回归：可续化后 `streamer._do_gen` 被测试直接调用时只交回续段没执行（`test_gen_spawn_group_on_new_column` 红）→ 加 `_settle`：不在调度器 `_process` 内就把续段当场跑完。
