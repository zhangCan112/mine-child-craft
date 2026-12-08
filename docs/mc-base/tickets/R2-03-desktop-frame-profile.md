# R2-03 桌面帧剖析与卡顿修复：gen job / 刷怪 tick 切片（走动 30% 超预算帧 → 3%）
> 依赖：无（R2-02 的 `sky_spread` 是本票"gen job 72 ms"的主因之一）· 上游：PO 试玩反馈"走动卡顿" · 实现者：perf-fix · 对应验收 ①②③

## 目标
桌面（Godot 窗口 / vsync / R=10 / 1280×720）走动时不再成片掉帧：超预算帧（> 16.7 ms）≤ 5%、帧间隔 p95 ≤ 20 ms、单 job 目标 ≤ 8 ms（loading 档 12 ms 内）；
站立 0 超预算；F3 调试屏一行看 `fps / frame p95 / max job ms`；给出 R=8 / 6 对照供 PO 决定视距。

## 契约
1. **剖析器** `godot/tools/perf_probe.{gd,tscn}`（只读白盒）：载 vanilla → `start_world({seed 1, slot 1[, view_radius]})` → 预热 1 s 录 N 秒；
   走动 = 玩家 teleport 前进 4.317 m/s；站立 = 不动。采样：帧间隔（process_frame 墙钟差）、`frame_scheduler.trace` 每 job µs
   （gen / prelight / mesh / light / relight / unload / other）、物理相按 tick 连接序分桶（AI / HUD / 刻前）、Godot Performance 监视器；
   末尾离线单件探针（gen / sky_apply / sky_spread / block_apply / mesh_request / mesh_build / spawn 微件 µs，视野外 3×3 列，录制后跑）。
   输出 `godot/test-results/perf_probe_<mode>[_<tag>].json` + 合并 `perf_probe.json` + `.scratch/mc-engine/perf-desktop.md`（§1–§6 自动生成）。
   复跑：`Godot --path godot res://tools/perf_probe.tscn -- --mode=walk --seconds=60 [--radius=8 --tag=r8]` / `--mode=stand --seconds=30`。
   `frame_scheduler` 新增只读剖析面：`trace: Callable`（每 job 完成回调）、static `peak_job_usec / peak_frame_usec / p95_frame_usec / p95_interval_usec`（近 120 帧窗口，每 30 帧重算）。
2. **刷怪 tick 切片**（`spawn_engine.tick`）：类别表总权重每刻每类别只算一次（原每候选区块重算 = 4 次 rule 钩子 + 建表）；
   **轮转切片**：每刻只扫 ⌈候选 / 12⌉ 个候选区块（下限 25 = 小世界 / 夹具整批），游标轮转 ⇒ 任一区块 ≤ 12 刻必被扫一次；
   环带 / cap 池 / 节拍口径不变，单列刷怪期望频率降为 1/12（`_SLICE_N` / `_SLICE_MIN` 登记 t3 file_allow）。
3. **gen 切片**：
   - `sky_spread` **种子预筛**（`light_engine._seed_useful`）：15 级种子只对"某个水平邻格能被它照亮"的格有用，先用 3×3 列区段数组直读判定必要性再入桶；
   - 进网格前光照（R2-02 `sky_spread` + W5-02 `block_apply`）从 gen job 内同步跑**剥离成独立 light job**（`streamer._prelight_job`，LANE_STREAM，键 `light:pre:cx,cz`，
   哨兵 = 既有 `block_lit_done`；完成后回到 `_push_mesh_jobs` 推 mesh）；
   - `relight`（编辑结算）只在 need_block 时跑 `sky_spread`，流式路径每列只在首次进网格前跑一次；
   - 生成期 `McWorld._fill_gen` 内层去函数调用（rel = wy − MIN_Y、sy / ly 位移、区段对象跨格缓存）——原每格 4 次函数调用 + Dictionary 查表占 gen 本体 2/3。
4. **F3**（`hud_debug`）：`FPS: n  frame p95 x ms  max job y ms  job p95 z ms`（全部读 `frame_scheduler` static，hud 自身仍无 _process / 墙钟）。

## 验收
1. 走动 60 s：超预算帧 ≤ 5%、帧间隔 p95 ≤ 20 ms；站立 30 s：0 超预算。
2. 物理相"刻前"（时钟 + 刷怪 + 玩家）p95 ≤ 2 ms。
3. 光照 / 流式 / 刷怪 GUT 用例不红：`test_light_engine` `test_block_light` `test_light_edit` `test_spawning_{ring,cap,passive}` `test_mesh_gen_bridge` `test_terrain_plains`。
4. `npm run test:fast` + `npm run lint:gd` 绿；`npm run test:gut` 全量一次。
5. `perf-desktop.md` §1–§4 走动 / 站立两列齐全。

## 不要做
- 不改默认视距（R=10）；不改帧预算（走动 4 ms / loading 12 ms）；不 git 提交；不碰 addons/；不删 .scratch 已跟踪文件。
- 不把 `_gen_chunk` 搬线程（见缺陷段 3）；不回退并行票 R2-04 的 `chunk_mesher / mc_block_def / vanilla_blocks.json / streamer._build_border / _mesh_commit` 改动。

## 实测记录（2026-12-08，Godot 4.7.2 窗口，RTX 5060 Ti，seed 1 / slot 1）

### 修复前 → 修复后（走动 60 s，R=10）

| 指标 | 修复前（10:51） | ② 刷怪切片 + light job 剥离 | ③ + _fill_gen 内层 | **终态（12:44）** |
|---|---|---|---|---|
| > 16.7 ms 帧 | 927（**30.1%**） | 500（8.6%） | 204（3.1%） | **195（3.0%）** |
| > 33.3 / > 50 ms 帧 | 336 / 321 | 0 / 0 | 0 / 0 | **0 / 0** |
| 帧间隔 p50 / p95 / p99 / max (ms) | 7.93 / **98.82** / 104.05 / 120.12 | 8.20 / 31.51 / 33.76 / 35.61 | 8.20 / 15.56 / 18.25 / 24.36 | **8.15 / 15.66 / 18.37 / 22.21** |
| 有效 fps | 51.3 | 96.8 | 109.3 | **108.6** |
| gen job p50 / p95 / max (ms) | 71.97 / 77.70 / 81.05 | 29.42 / 30.40 / 31.15 | 13.40 / 13.85 / 14.48 | **13.27 / 13.73 / 14.73** |
| 进网格前光照 job（探针桶 `prelight`）p50 / p95 / max (ms) | （含在 gen 内；sky_spread ≈ 35） | 13.76 / 17.62 / 20.50 | 13.85 / 17.69 / 20.64 | **13.77 / 17.82 / 20.70** |
| mesh job p50 / p95 / max (ms) | 5.38 / 11.47 / 12.45 | 5.84 / 11.91 / 12.67 | 5.84 / 12.01 / 12.80 | 5.82 / 11.90 / 12.73 |
| 调度器每帧合计 p50 / p95 / max (ms) | 5.42 / 72.79 / 81.07 | 5.79 / 29.05 / 31.17 | 5.75 / 13.62 / 20.66 | **5.74 / 13.52 / 20.72** |
| 排队积压 pending p50 / p95 / max | 150 / 304 / 366 | 27 / 172 / 189 | 22 / 170 / 189 | **22 / 170 / 189** |
| 刻前（时钟 + 刷怪 + 玩家）p50 / p95 / max (ms) | 11.51 / 11.92 / 18.53 | **1.70 / 2.05 / 2.96** | 1.69 / 1.94 / 2.65 | **1.71 / 1.96 / 2.56** |
| 物理相每帧 p95 / TIME_PHYSICS_PROCESS p95 (ms) | 11.83 / 12.76 | 2.06 / 2.79 | 1.95 / 2.65 | **1.92 / 2.65** |
| TIME_PROCESS p50 / p95 (ms) | 77.08 / 80.66 | 19.27 / 32.60 | 15.29 / 20.08 | **15.3 / 20.1** |
| 进场 wall (s) / 列数 | 60.4 / 552 | 40.4 / 552 | 40.4 / 552 | **40.1 / 552** |
| draw calls p50 / 图元 p50 | 326 / 218 740 | 301 / 232 706 | 302 / 233 354 | 304 / 233 946 |

- 中间态（只修 `sky_spread` 预筛越界、未切片）：超预算 19.0%、p95 51.65 ms、gen 41.4 ms、刻前 8.71 / 9.15 ms —— 证明"每刻只算一次权重"**不够**（9 ms 仍来自 290 列 × ~30 µs 的逐列尝试），轮转切片才降到 2 ms。
- 单件探针（µs）：gen 本体 24 232 → **8 340**；sky_spread 34 791 → **10 206**；sky_apply 4 354（未动）；block_apply 279；mesh_request 3 850；mesh_build 1 791 / p95 5 066。
- 站立 30 s（终态）：3601 帧、120 fps、帧间隔 p50 / p95 / p99 / max = 8.28 / 10.34 / 10.56 / 14.80 ms、**超预算 0**、刻前 1.69 / 1.95 / 2.66 ms、draw 312 / 图元 224 432、TIME_PROCESS p95 20.1 ms（vsync 120 Hz 封顶）。
- 实体数全程 0（白天不刷敌对）：刷怪开销是"纯扫描"口径；有实体后 AI tick 另计（修复前实体 AI tick ≈ 0）。

### R 对照（走动 60 s，终态代码；默认不改）

| 视距 | 列数 | 进场 wall (s) | > 16.7 ms 帧 | 帧间隔 p95 / max (ms) | fps | draw p50 / 图元 p50 |
|---|---|---|---|---|---|---|
| **R=10（默认）** | 552 | **40.1** | **3.0%** | 15.66 / 22.21 | 108.6 | 304 / 233 946 |
| R=8 | 361 | 26.8 | 1.9% | 15.01 / 23.09 | 111.7 | 189 / 111 780 |
| R=6 | 225 | 15.8 | 1.0% | 14.17 / 22.28 | 113.9 | 120 / 70 090 |

- 结论：修复后走动流畅度对 R 不敏感（三者 p95 都在 14–16 ms，差在长尾帧数）；**R 真正的代价是进场时间（40 s → 27 s → 16 s）与图元量（3.3×）**。R=8 进场省 1/3、画面密度减半，若 PO 嫌进场慢可降 R=8；走动卡顿本身已不需要靠降 R 解决。

### Web 推算（未实测，供 web-budget 票校准）
- Web（单线程 wasm，GDScript 解释慢 2–4×，无 JIT）：刻前 2 ms → **4–8 ms/物理帧**（切片 N=12 若不够可降到 6 = 每刻 1/6 列）；单 job gen 13 ms / prelight 14–18 ms / mesh 12 ms → **26–70 ms**，仍会超 16.7 ms 预算 ⇒ Web 需再把 prelight 与 mesh_request 切细或降 R 到 6。
- 帧间隔 p95 15.6 ms 桌面 → Web 估 35–60 ms；进场 40 s → 80–150 s（R=6：30–60 s）。

## 缺陷段
1. **前手 `sky_spread` 预筛越界**（已修）：`hmp` 垫片宽写成 `_SECTION + 2 = 18` 而下标按 3 列 × 16 + 外圈写入（最大 48）→ 每列 `Out of bounds set index 324`，`sky_spread` 整段中断 = 檐下全黑回归。修：垫片 50×50、下标统一 `1 + (dx+1)·16 + lx`。光照 GUT 9 + 8 + 2 全绿后才继续。
2. **perf_probe `--radius` 解析了但没传给 `start_world`**（已修）：R=8 首跑列数仍 529；现 `opts.view_radius = _radius`。
3. **剩余瓶颈（未做，需 lead 决策）**：
   - 单 job 仍超 8 ms 目标：gen 13.2 ms（本体 8.3 + sky_apply 4.4 + commit）、prelight 13.8–20.8 ms（`sky_spread` BFS，不可中断）、mesh p95 11.9 ms（mesh_request 3.8 + build ≤ 5 + commit）。
     走动档预算 4 ms ⇒ 这些 job 每个都独占一帧（超预算归因：prelight ×~130、gen ×~60、mesh ×~10）；要再压 p95 得 (a) `sky_spread` 按种子分批（每帧一批 15 级种子 + 其 BFS）或 (b) gen 搬 `WorkerThreadPool`
     （`_gen_chunk` 写 `_columns` / `_generating` 共享态，生成器经 `world.fill` 回调主线程字典，有数据竞争，需先给生成器一个线程安全的列上下文），(c) mesh_request（调色板 / 边界表）与 build 拆两 job。
   - **进场 40 s**（R=10）：loading 档 12 ms 预算 × 每列 gen 13 + prelight 14 + 8 区段 mesh ≈ 75 ms/列 × 552 列 ≈ 41 s，逐帧全超预算是设计内；但 40 s 进场对 6 岁孩子太长 —— 建议 PO 选 R=8（27 s）并另开"进场分段 / 先近后远网格化"票。
   - 刷怪轮转把单列期望刷怪频率降为 1/12：夜晚 200 tick 内 ≥ 4 只的用例仍过，但 cap 回填变慢；若 PO 觉得夜里怪少，`_SLICE_N` 12 → 6（刻前约 +1 ms）。
   - 站立口径须等流式队清空再录：`--warmup=1` 时进场 40 s 后仍有 ~300 个 gen / prelight 排队，站立会录到 3.4% 超预算（假象）；报告站立列用 `--warmup=40`（队列清空后 = 0%）。剖析器已把 `light:pre` 归独立 `prelight` 桶。
4. `npm run test:fast` 62/63：唯一红 = `W2-07 fixture 参考文件 SHA 未漂移`（`chunk_mesher.gd` 被并行票 R2-04 改动，须由其重生成 `bridge_fixture`，非本票文件）。
5. `npm run test:gut` 全量（wall 409 s）：**71 套件 / 542 用例 / 0 失败**（junit 聚合；4 worker 均在 700 s 内）。node 侧报红 1 条 = "输出含解析错误行 14 条"：
   `tests/unit/test_streaming.gd` 用了不存在的 `assert_ge()`（并行票 R2-04 进行中的编辑，非本票文件）被 GUT 静默丢弃；R2-04 改回 `assert_gt` 后须补跑 `test_streaming`。
   本票定向复跑：`test_light_engine` 9/9、`test_block_light` 8/8、`test_light_edit` 2/2、`test_spawning_ring` 5/5、`test_spawning_cap` 5/5、`test_spawning_passive` 4/4、`test_mesh_gen_bridge` 4/4、`test_terrain_plains` 8/8、`test_clock` 12/12 全绿。
