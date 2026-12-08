# R2-06b 流式车道按环距取任务（近到远交错生成 / 预光照 / 网格化）
> 承接 R2-06（进场两阶段）· 实现者 entry-b · lead 裁决方案 · 状态：已完成（2026-12-08），未提交

## 目标
桌面缺省 R=8 的进场（内圈就绪）从 10.31 s 压到尽量低，目标 ≤ 4 s。

## 现状事实（R2-06 实测）
R2-06 之后返回前仍是：整个 R+1 数据环 361 列全部生成（4.68 s）+ 整个 R 环 289 列全部预光照（3.92 s），之后才轮到内圈网格化（1.46 s）。原因：STREAM 车道纯 FIFO，`recenter` 先把全部 gen job 入队，预光照 / 网格化在各列 gen commit 时被推到队尾——加载按阶段成批推进。

## 方案（lead 裁决）
1. `internal/frame_scheduler.gd`：`push(lane, key, job, pri := 0)` 新增可选优先级；STREAM 车道取任务改为「pri 最小者先出，同 pri 保持 FIFO」，线性扫描（队列长几百），不引入堆。**pri = 0 = 「未标优先级 = 最高优先级」**：0 恒为最小值，所以队首 pri 0 时直接 `pop_front` 不扫描，与全扫描结果一致；缺省 pri 的所有既有调用方行为逐字节不变；玩家编辑触发的重网格（STREAM、不带 pri）排在远处环生成之前。EDIT 车道（前插 / 卸载）不动；`cancel` / `clear` / 同键去重语义不变（同键已在队则不重复、不更新 pri）。
2. `internal/streamer.gd`：`recenter` 推 gen 时 `pri =` 环距 r（= 列到中心的切比雪夫距离）；`_push_mesh_jobs` 推预光照 / 网格化时带该列同一 pri（按 `_center` 计算）。卸载与其余 push 不带 pri。重定中心后已在队的旧 pri 不重算（接受）。在 R2-08 的透传新增行之上改，未动它们。
3. 不改预算数值、不改 `_ring` 顺序逻辑、不改 `_build_border` / `_mesh_commit`。前置依赖保证安全：`_push_mesh_jobs` 要求本列 ≥ LIT 且 4 水平邻列 GENERATED；边框 / 光照边框只读 4 邻列、列缺失有既有保护；`sky_spread` 对角缺列跳过。

## 测试
- `tests/unit/test_frame_scheduler.gd` +3：pri 升序且同 pri FIFO；缺省 pri 与旧 FIFO 一致 + 同键重推不更新 pri 不执行 + EDIT 不受影响 + 队列项缺省 pri = 0；**pri 0 = 最高优先级**（队里已有 pri 3 / 5 时后 push 的缺省项下一次先出；队首 pri 0 快路径与全扫描一致）。
- `tests/unit/test_game_start.gd` +1 `test_gen_is_near_to_far`：R=6、内圈 2，返回时切比雪夫 ≤ 2 全 READY 且 r = 4..6 至少 1 列 state < GENERATED（生成也按近到远截断），外圈仍在后台推。按设计推演返回时环 4 及以外全部未生成，断言稳定；未出现「数据环须整环生成才能网格化内圈」的情况。
- 结果：`GUT_SELECT=test_frame_scheduler,test_game_start,test_streaming,test_save,test_death_respawn,test_play_scene` 全绿（test_frame_scheduler 8 例、test_game_start 7 例，后者套件 14.0 s → 11.2 s）；`npm run lint:gd` 零命中；`npm run test:fast` 63/63（lead 归一 `chunk_mesher.gd` 行尾后重生成 bridge fixture 即恢复，与本票无关）。

## 实测记录
同 R2-06 口径：Godot 4.7.2 桌面、1280×720、`godot/tools/perf_probe.tscn`、seed 1、`--slot=-1`（新世界，不碰存档）、`--warmup=0 --seconds=60`，主工作树（含 R2-07 / R2-08 改动）。原始 JSON：`godot/test-results/r206-entry/perf_probe_{stand__b_d8,stand__b_r6,walk__b_walk_d8}.json`。

| 口径 | R | 进场 wall | 进场帧 | 进场时已生成列 | 进场期 生成 / 预光照 / 网格化（次数 · 耗时） | 进场后 60 s 内 > 16.7 ms 帧 |
|---|---|---|---|---|---|---|
| R2-06 后 桌面缺省（改前） | 8 | 10.31 s | 676 | 361 | 361 · 4.68 s / 289 · 3.92 s / 224 · 1.46 s | 4（站立） |
| **R2-06b 桌面缺省** | 8 | **2.50 s** | 155 | 48 | 48 · 0.62 s / 25 · 0.31 s / 224 · 1.49 s | 21（站立，0.0%）/ 50（走动，**0.2%**） |
| R2-06b `--radius=6` | 6 | 2.47 s | 152 | 48 | 48 · 0.62 s / 25 · 0.30 s / 224 · 1.47 s | 11（站立，0.0%） |
| R2-06 改前（R=10 全就绪） | 10 | 40.12 s | 2500 | 529 | 529 · 6.88 s / 441 · 6.00 s / 3957 · 26.23 s | 0 |

结论：
1. 目标 ≤ 4 s 达到：缺省进场 **10.31 s → 2.50 s**；两票合计 **40.1 s → 2.5 s**。返回前只生成 48 列（内圈 ≤ 2 的 25 列 + 其 4 邻列所在的环 3 的 23 列）、预光照 25 列，证明生成 / 预光照已按近到远截断。
2. 剩余 2.5 s 里 1.49 s 是内圈网格化本身（224 个区段 ≈ 6.6 ms/个），生成 0.62 s、预光照 0.31 s；再降须动网格化单段耗时或加大 loading 档预算（本票不改预算）。
3. 进场后 60 s 走动超预算帧 0.2%（50 帧：mesh 32 / prelight 16 / 引擎 2；R2-03 基线 3.0%，未升）；> 33.3 ms 为 0。
4. 进场时长不再随 R 增长（R=6 与 R=8 都是 2.5 s），远处区块在进场后逐个出现。

## 不要做 / 未做
未 git 提交；未改预算、`_ring`、`chunk_mesher.gd`、`chunk_material.gdshader`、`mc_player.gd`、`mc_save.gd`、实体文件、addons/；`project.godot` 未入库（跑 Godot 后确认干净）。
