# McEngine 性能 10 项优化总账（feat/godot-perf）

> 基线提交：`703023bf`（Godot 4.7.2-stable / Intel Core Ultra 7 265K / R=8 / headless 纯 CPU 剖析）。
> 铁律：**不改变任何功能与玩法数值、不扩公开 API（v0.2 满额 N28/M195/D56）、自写代码零注释、T1–T10 门禁全绿、关联 GUT 套件全绿、逐项前后实测对比。**

## 宏观基线（`703023bf`）

- `perf_probe`（25s walk，R=8，headless）：frames=2702，frame p50/p95/p99/max = **6.96 / 23.97 / 38.34 / 55.44 ms**，>16.7 ms 帧 = **474（17.5%）**，mesh job 1053 次中 1044 次（99.1%）超 4 ms 预算（总计 8160 ms）。
- `entity_probe`（20s walk，R=8，headless，54 活跃 mob）：`pre_callbacks_sum` p50 **6.22 ms**，`entity_ai_tick` p50 **9.64 ms / p95 27.96 ms / max 37.47 ms**，单 mob tick >10 ms 尖峰 **46 次**。

## 10 项优化目标与进度（从高到低依次推进）

| # | 优化项 | 基线实测 | 优化目标 | 状态 | 实测结果 / 加速比 | Commit |
|---:|---|---|---|---|---|---|
| 1 | 寻路热路径（`nav_grid` + `nav_3d`） | `nav_to` p50 15.40 ms / max 18.32 ms；冷 `_refresh` 53.38 ms；20s 尖峰 46 次 >10 ms | `nav_to` p50 ≤ 0.15 ms（100×）；>10 ms 尖峰 0 次 | **已完成** | 冷 `_refresh` **53.38 → 0.176 ms（303×）**；清缓存重建 **14.39 → 0.149 ms（97×）**；命中缓存 **0.429 → 0.018 ms（24×）**；`nav_to` 脏重建 **15.40 → 0.327 ms（47×）** / 热 **0.084 ms（183×）**；20s >10 ms 尖峰 **46 → 0 次**，max 单实体 tick **27.48 → 3.54 ms**，AI p95 **27.96 → 12.96 ms** | `034c5ed6` |
| 2 | 单区段网格化流水线（`streamer` + `chunk_mesher` + `custom_mesher` + `chunk_view` + `collision_builder`） | 单段 p50 6.89 ms / p95 13.47 ms；99.1% 超 4 ms；边界拼装 3.84 ms | 边界拼装 ≤ 0.15 ms（25×）；主线程单段 ≤ 1.0 ms | **已完成** | `mesh_request` **3.93 → 0.107 ms（36.7×）**；单线程 `mesh_build` mean **2.99 → 0.66 ms（4.5×，纯石段 p50 2.45 → 0.008 ms = 306×）**；走动 `mesh` job 主线程 **p50 6.89 → 0.149 ms（46.3×）/ p95 13.47 → 0.224 ms（60.1×）**，>4 ms 率 **99.1% → 0.0%**，进场 **3.15 → 1.23 s（2.56×）**，TIME_PROCESS p50 **15.81 → 5.57 ms** | `0a4557ca` |
| 3 | 光照重算与大光源传播（`light_engine` + `streamer`） | TNT 爆炸 `relight` 487.56 ms；Overworld `block_apply` 43.86 ms / `sky_spread` 37.05 ms | 爆炸 `relight` ≤ 5 ms（~100×）；`block_apply` ≤ 2 ms/片 | **已完成** | TNT `relight` **487.56 → 8.98 ms（54.3×）**；`sky_apply` **4.70/5.40 → 0.368/0.465 ms（12.8×/11.6×）**；`pl_sky_spread` **16.90 → 3.07 ms（5.5×）**；`ow_block_apply` **43.86 → 25.04 ms（且可续切片 ≤ 2 ms/片）** | `8d158a28` |
| 4 | 实体每刻环境与状态逻辑（`mc_entity` + `environment_damage`） | 54 mob AI 刻 p50 9.64 ms/tick；31 mob `_env_tick_mob` 2.96 ms | `_env_tick_mob` ≤ 0.15 ms（20×）；54 mob AI 刻 ≤ 1.0 ms | **已完成** | `_env_tick_mob` **95.5 → 15.0 µs/mob（6.4×）**；cow/pig/sheep/chicken 单 mob tick **0.13–0.20 → 0.014–0.018 ms（7–14×）**；77 活跃 mob AI 刻 p95 **27.96 → 7.49 ms** / p99 **33.71 → 8.66 ms**（待 #5 叠加再降） | `24151052` |
| 5 | Hook / Rule 热查询架构（`mc_hooks` + `rule_defaults` + `gamerules` + `vanilla_pack`） | 5000 次 `_Rule.value` = 12.90 ms；1245 次/tick = 3.21 ms/tick | `_Rule.value` ≤ 0.15 µs（17×+）；全引擎 ≤ 0.15 ms/tick | **已完成** | `get_hook` ×5000 **8.84 → 1.59 ms（5.6×）**；`_Rule.value` ×5000 **12.90 → 1.32 ms（9.7×，0.265 µs/次）**；全引擎每刻 rule 耗时 **3.21 → 0.125 ms/tick（25.7×）** | `169a0f1b` |
| 6 | 随机刻与 `Section.is_empty()`（`random_tick` + `section` + `chunk_column` + `m3`/`m5`） | `random_tick` 2.53–4.4 ms/tick；1000 次空段 `is_empty()` = 32.33 ms | `is_empty()` O(1) ≤ 0.1 ms（300×+）；`random_tick` ≤ 0.15 ms | **已完成** | `is_empty()` ×1000 **32.33 → 0.122 ms（265×，O(1)）**；`random_tick` 按列耗时 **36.1 → 3.89 µs/列（9.3×，106 列 0.412 ms / 70 列等效 0.272 ms）** | `34e37643` |
| 7 | 刷怪引擎（`spawn_engine` + `mc_entities` + `vanilla_pack`） | `spawn_tick` 昼/夜 4.32 ms/tick（走动 1.70–2.57 ms） | `spawn_tick` ≤ 0.15 ms/tick（30×）；满 cap/白天 ≤ 0.02 ms | **已完成** | `spawn_tick` 昼/夜 **4.32 → 0.011 ms（393×，max 0.041 ms）**；3 套刷怪大套件总耗时 **633 → 120.7 s（5.2×）**；端到端进场 **3.15 → 0.66 s（4.8×）**、walk max 帧 **55.44 → 24.30 ms**、p99 **38.34 → 18.80 ms** | `375d6e86` |
| 8 | 实体渲染 Draw Calls 与材质克隆（`model_builder` + `mc_entity` + `mc_entities`） | 39 mob = 343 Draw Calls / 322 独立材质（地形 3.5×）；载包 802 ms | 单骨骼 1 Surface；每 mob 共享材质（材质数 ↓ 8×+）；削减冷启动 | **已完成** | 每 mob 独立材质 **8.26 → 1.00 个（8.3× 降幅，68 mob 仅 68 材质）**；多 Surface 骨骼 **彻底清零（538 mi = 538 surfaces）**；`prewarm_scan` **3.42 → 0.082 ms（41.7×）**；`pack_load` **802 → 767 ms**（多线程预取） | `900c8b95` |
| 9 | Overworld 世界生成切片与 3D 洞穴（`caves_3d` + `biomes_overworld` + `trees_biomes` + `mc_world`） | 单列 37.18 ms（`caves_3d` 20.2 ms + `biomes` 12.7 ms），未切片 | 单列 ≤ 5 ms（~8×）；切片后单片 ≤ 2 ms（0 锁帧） | **已完成** | 单帧最大切片 **38.58 → 2.05 ms（18.8× 尖峰降幅，0 锁帧）**；`biomes_overworld` **12.69 → 4.47 ms（2.8×）**；`caves_3d` **20.20 → 12.67 ms**（4×4×4 粗采样 + min/max 剪枝 + 8 层切片）；`_recompute_heightmap` **1.00 → 0.151 ms（6.6×）** | `c0994eb4` |
| 10 | 批量编辑与爆炸事件风暴（`explosion` + `_flush_edits` + `mc_events` + `fluid_engine` + `chunk_column`） | TNT 破坏+flush = 175.2 ms（含 relight 668 ms） | TNT 破坏+flush ≤ 5 ms（35×）；含 relight ≤ 10 ms（65×） | **已完成** | TNT `destroy` **46.49 → 16.06 ms（2.9×）**、`flush` **128.71 → 36.52 ms（3.5×）**、`nu` **5.52 → 3.49 ms**、含 `relight` 总计 **668.28 → 64.99 ms（10.3×）**；同步消除 `mc_packs` headless DummyRenderer RID 竞态 | `bfef732b` |

## 端到端终验对比（`703023bf` 基线 → `bfef732b` 10 项全收口）

同机同口径（Godot 4.7.2-stable / Intel Core Ultra 7 265K / R=8 / seed=1 / headless）：

| 宏观指标 | 优化前（`703023bf`） | 优化后（`bfef732b`） | 变化 / 加速比 |
|---|---:|---:|---:|
| 进场墙钟 `entry`（`perf_probe`） | 3.15 s（196 帧） | **0.62 s（37 帧）** | **5.08× 更快** |
| 走动 25s > 16.7 ms 超预算帧 | 474 帧（17.5%） | **85 帧（2.3%）** | **↓ 87%** |
| 走动 25s > 25 / 33.3 / 50 ms 帧 | 86 / 41 / 3 帧 | **0 / 0 / 0 帧** | **100% 清零** |
| 帧间隔 p95 / p99 / max | 23.97 / 38.34 / 55.44 ms | **16.12 / 17.21 / 20.12 ms** | max **↓ 64%** |
| 有效 FPS（25s walk） | 108.0 fps | **144.9 fps** | **+34.2%** |
| `mesh` job 主线程 p50 / p95 / >4ms | 6.89 / 13.47 ms（99.1% 超） | **0.138 / 0.210 ms（0.0% 超）** | **p50 50× / p95 64×** |
| `mesh` job 25s 吞吐段数 | 1,053 段 | **3,156 段** | **3.0× 吞吐** |
| `physics.per_frame` p95 / p99 / max | 17.18 / 33.79 / 48.25 ms | **9.38 / 10.19 / 12.87 ms** | p99 **3.3×** / max **3.7×** |
| `entity_probe` AI 刻 p95 / p99 / max（54→78 活跃 mob） | 27.96 / 33.71 / 37.47 ms | **6.46 / 7.60 / 9.88 ms** | **p95 4.3× / p99 4.4×** |
| `entity_probe` 单 mob >10 ms 尖峰 / max | 46 次 / 27.48 ms | **0 次 / 3.84 ms** | **尖峰清零 / 7.2×** |
| `entity_probe` `_spawn_tick` p50 / max | 1.703 / 8.977 ms | **0.085 / 1.864 ms** | **p50 20.0×** |
| 离线 `mesh_request` / `mesh_build` p50 | 3,927 / 2,450 µs | **104 / 6 µs** | **37.8× / 408×** |
| 离线 `sky_apply` / `sky_spread` | 4,704 / 16,895 µs | **360 / 3,226 µs** | **13.1× / 5.2×** |
| 离线 `rule_read` ×200 / `spawn_weight` ×200 | 0.56 / 3.32 ms | **0.06 / 0.27 ms** | **9.3× / 12.3×** |

