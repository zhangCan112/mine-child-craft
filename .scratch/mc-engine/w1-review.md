# McEngine W1 代码审查（review-w1 · HEAD 97d4826）

> 范围：internal/{streamer,sky_light,chunk_view,frame_scheduler,rule_defaults} · public/{mc_game,mc_player,mc_world,mc_clock,mc_events,mc_hooks,mc_entity,mc_entities,mc_generator} · packs/vanilla/gen/* · 7 个单测
> 依据：engine-api v0.1.3 §1/§3.1/§3.3/§3.4/§3.6/§3.10–3.12 · m1-w1-plan §1 · decisions-log P1/P3/A-01/A-03/A-02-终局-补
> 轴：A 契约 · B 确定性 · C 封装 · D GDScript · E 测试 · F 性能

## 0 总体判断：**需修后合入**

- 硬伤 4 处（§1）：① `start_world` 在非中心出生（海相 seed）必然挂死；② `_pending_mesh` 裸计数在"网格化窗口内 edit"下提前 READY；③ W1-07 接线两处时序陷阱（`end_world` 不 await save、`load` 早于调度器）；④ 公开类非下划线 const 把 internal 脚本暴露给第三层（T1/T2 均不覆盖）。
- 做得对：墙钟只在 frame_scheduler（grep 全域零 `Time.`；`rng.*` 实例调用无全局 `randf`）；rng 派生 `hash([seed,cx,cz,path])` 固定、消费序固定、SHA/顺序无关用例真断言；VanillaPack 只经 `Mc.world.fill/edit/get_block/chunk_of`（grep 零 `internal/`、零 `_columns/.state/heightmap`）；`end_world` call_deferred→Signal、形状入树前建好、Packed COW 写回三处正确；`test_frame_scheduler` 用真忙等验证"预算 + 单 job"。
- 性能（§3）：gen job 29–37 ms 根因 = `_fill_gen` 逐体素内层（~45%）+ ~2000 次 fill/edit 调用开销（~30%）+ heightmap/天光直灌（~20%）；"按层 fill" 只砍调用开销，单独做仍 > 12 ms 档，须与内层收紧 + 拆光照 job 组合。

## 1 🔴 必改

**R-01 mc_game.gd:71-85 · `start_world` 对非中心出生点无限挂起**
- 问题：`stream_around` 只以 `cand` 为中心；`_find_spawn` 螺旋可返回距 cand ≤ R+1 的列，随后 `_wait_area_ready(spawn, R)` 要求 spawn 周围 R 列全部 READY，但距 cand > R 的列只是数据环（LIT，永不网格化）、> R+1 的列根本没生成 → `while true` 死循环，`start_world` 永不 done。
- 证据：现用例只因 seed=1 的 (0,0) 中心格 h ≥ 63 才通过；任一 (0,0) 为海/低地的 seed 即触发（P-14 "相似地形"口径下必然出现）。
- 修法：`found` 分支内先 `Mc.world.stream_around(Mc.world.spawn_point, radius)` 再 `await ready_at` / `_wait_area_ready`；`_find_spawn` 候选限制在距 cand ≤ R−1。补用例：用 `height_at` 找一个 (0,8,8) 格 h < 63 的 seed，断言 `start_world` ≤ N 帧内 done。

**R-02 streamer.gd:148-155 / 166-170 / 204-211 + mc_world.gd:290-297 · `_pending_mesh` 裸计数可被 edit 路径污染**
- 问题：列处于 MESHED（首批网格未完，`_pending_mesh=3`）时 edit 一个已完成网格的区段 → `_queue_mesh` 推新 key（不在队）→ `_mesh_commit` 走 `state < READY` 分支再 −1 → 计数提前归零 → 提前 READY + `chunk_ready`（其余区段未挂：视觉空洞、loading 页误计、`ready_at` 早放行）。对称地 `_mesh_job:169` 邻列缺失早退不 −1，列滞留 LIT 直到 recenter 自愈。
- 修法：`_pending_mesh: int` → `_pending_secs: Dictionary[sy→true]`；`_push_mesh_jobs` 写集合，`_mesh_commit` 只 `erase(sy)`，集合空才 READY；`_queue_mesh` 对 MESHED 态列只标 `dirty_mesh` 不动集合。补用例：首批网格未完时 edit 已完成区段，断言 `chunk_ready` 发出时集合为空且全部 MeshInstance3D 已挂。

**R-03 mc_game.gd:62-64 / 169-175 · W1-07 接线两处时序陷阱（现为死码，下一票即激活）**
- ① `_do_end`：`Mc.save.save()` 未 await 即 `teardown() + _end()` → 存档协程尚未读完列就被清空 = 丢档；API §3 McGame 明文"true 时先 await save 再卸世界"。修：`await Mc.save.save()`（`_do_end` 变协程，`call_deferred` 照旧）。
- ② `_do_start`：`Mc.save.load(slot)` 早于 `_ensure_scheduler()`；W1-07 若把 modified 列以 GENERATED 态入表，`recenter` 的 `is_loaded` 跳过它们 → 永不 LIT/MESH → `_wait_area_ready` 挂。修：load 的列入表为 LOADING 并走 `_gen_commit`，或 load 后对这些列补 `_push_mesh_jobs`。

**R-04 mc_world.gd:10 · mc_clock.gd:13 · mc_entities.gd:10 · mc_entity.gd:10-11 · 公开类 const 泄漏 internal 脚本**
- 问题：`const WorldTopology / Rule / Topo := preload("res://mc_engine/internal/…")` 无下划线 → 第三层可写 `var T = McWorld.WorldTopology` 绕过 T2 的 `internal/` 字串检查直接拿内部类；T1 反射不计 const 故不报（P3 "第三层禁止引用第二层内部类"有洞）。
- 修法：四处改 `_WorldTopology / _Rule / _Topo`（mc_game.gd 已是 `_` 口径）；T1 加"public/ 脚本常量名须 `_` 前缀"断言。

## 2 🟡 建议

- **S-01 事件载荷** mc_entity.gd:245 `item_picked_up` 发 `data.duplicate(true)`（含 thrown），API §3.10 为 `[player, stack: McStack]`；test_item_entity.gd:106 把 Dictionary 锁进断言，T4 落地必红。改发 `s`（已是快照）并同步用例；`entity_spawned / died / hurt` 尚未桥接到 `Mc.events`（§3.10 "同源"），记入 W2-03/W7 待办。
- **S-02 预算语义** frame_scheduler.gd:84 `over` = "单 job > 预算"而非"帧 > 预算"；test_budget 实测 4×300 µs 帧 = 1200 > 1000 却 `over_budget_frames == 0`。W2-06 `walk_over_budget` 读此计数会漏报累积超支。改名 `oversized_job_frames`，增 `frame_over_budget_frames`（`last > budget_usec`）。
- **S-03 实体刻相位** mc_entity.gd:155-165 用私有 `_frames` 数 3 帧一刻，与 `McClock` 相位差 0–2 帧（随 spawn 帧变）→ `_age / _pickup_delay` 非确定偏移；改订阅 `Mc.clock.tick` 或比较 `tick_count`。test_clock:45-48 的 1000 帧→333 依赖 `physics_frame` 先于 `_physics_process` 发出（第 1000 帧未跑即断言），注释写明。
- **S-04 测试缝** mc_entities.gd:29 `_test_player` 与 mc_entity.gd:256-260 `Mc.get("game").get("player")` 反射：若为避开 McEntity→McGame→streamer→chunk_view→McEntities 的 preload 环，写注释；否则改 typed `Mc.game.player`。W2-03 落地后删 `_test_player`；`test_xp_orb` 的升级断言现测的是 FakePlayer 自带曲线（自证），须改指 `McPlayer.add_xp`。
- **S-05 API 对齐小项** mc_world.gd:61 `edit` 缺省 cause `&""`（API `&"pack"`）；`get_sky_light` 回几何值未乘 `sky_light_factor()`（§3.1 "已乘昼夜系数"；W1 占位可接受，文档标注）；`register_generator` 运行期不执法（已注明）；mc_entity.gd:323 `knockback` 对 item 无效（被 `velocity = _v*20` 覆盖，应 `_v += v/20`）；:140 `_atlas_cell` 用 `def.id`=`mc:item` → 所有物品同一图集格，应用 `data.stack.item_id`；:356 `play_anim(name)` 遮蔽 `Node.name`；:361 `add_goal(goal: RefCounted)` 与 API `McGoal` 不符（过渡可接受）。
- **S-06 §3.5 口径** mc_entity.gd:206 合并走物理 `overlap` 做宽相（已二次距离校验）；位置本就物理驱动可接受，但"掉落结算不经物理引擎"是明文，建议 `Mc.entities.all()` 距离扫描或 decisions-log 登记例外。
- **S-07 微观性能** streamer.gd:77 每帧 `_columns.keys()` 新建 ~500 元素数组、未跨区块也扫 → 去 `.keys()`、recenter 置脏标；mc_world.gd:345 + streamer.gd:115 `_sorted_generators` 每 gen job 排序两次 → 注册时缓存；mc_hooks.gd:39 `get_hook` 线性扫而 `rule()` 每 tick 数十次 → 缓存赢家、set/reset 失效；mc_clock.gd:120 每 tick `sort_custom` → 记 min due 早退；frame_scheduler.gd:34/77 `push_front / pop_front` O(n) → 游标；mc_events.gd:77 `_off` 全事件扫 → id→event 索引；streamer.gd:242-277 `_pal_table`×4 + `_section_solid`×6 每 mesh job 重算 4096 循环 → 区段缓存随 `dirty_mesh` 失效；sky_light.gd:28 `block_light[i]=0` 4096 冗余写/区段；`height_at` 三生成器各 256 次/列 → 列级高度图缓存。
- **S-08 仓库卫生** `godot/tools/debug_w205.gd.uid`、`debug_w205_player.gd.uid` 无源码入库（Godot 导入报 orphan uid）→ 删除。
- **S-09 门面加载序** mc.gd:100-108 `packs` 先于 `world`（API §1 ⑬ 在 input 后）；运行期无影响（`packs.load` 由应用触发）但 §1 是登记契约，T1 门面断言若校序会红 → 调序或文档登记。
- **S-10 测试可信度** (a) test_streaming.gd:109 帧数判据 6→400、:121 900 帧排空——与机器负载耦合（§3 竞态猜测），正确性用例应 `set_budget_usec(10_000_000)` 解耦预算、改断 `jobs_done / pending()==0`；(b) :126 "R+3 不加载"恒真（从未生成），应断 R+2 仍保留；(c) 182k 断言 ≈ 128k 来自 test_terrain_plains.gd:224 陆列 160 个 y 逐格 `assert_ne`——计数是循环产物非覆盖信号，改扫区段调色板是否含 WATER；(d) test_streaming:87 接缝 x=0 以 `heightmap` 比 `height_at`，树冠落到 (0,{3,8,13}) 即误报，seed 相关脆弱，应跳过顶格为 LEAF 的列；(e) test_xp_orb:96 零包用例只测 FakePlayer 的 while 循环；(f) test_item_entity:243 `test_rules_drive_behavior` 只断值未改赢家。
- **S-11 碰撞形状** chunk_view.gd:49 `mesh.create_trimesh_shape()` 取双 surface（solid+decor）→ W2 加十字植物后花草有碰撞；plan §1.1 "碰撞 = 区段 solid 面"，应用 solid-only ArrayMesh 建形状。
- **S-12 heightmap** mc_world.gd:402 全空列 heightmap=0 而非 MIN_Y（`get_sky_light` 对 y<0 回 0）；edit 后不重算（W1 占位可接受，M1-04 接手须知）；`_find_spawn` 可落在树冠顶。
- **S-13 复用状态** mc_world.gd:313 `_begin` 释放 `_chunk_root` 子节点但不清 `streamer._views / _gen_frame`（二次 `start_world` 无 `end_world` 时 `_ready_frames` 取陈旧帧号）；mc_game.gd:66 `_walk_budget` 在未结束的二次 `start_world` 会捕到 loading 档。
- **S-14 其他** ore_coal.gd:32 煤团跨界截断（树走 ±1 邻域，煤没走；M1 无感）；plains_noise.gd:20 static `_noises` 按 seed 永不清；trees_oak.gd:11 `SCRIPT_KEY` 硬编码路径，改名即静默换地形；mc_events.gd:36 `off_all` 留空数组；mc_entity.gd:106 每实体独立 `StandardMaterial3D`（百级掉落物 = 百级 draw call，W3 合并）。

## 3 性能根因与修法评估（gen job 29–37 ms vs 12 ms 档）

**根因分解（按代码路径估算，与实测吻合）**
| 占比 | 路径 | 量级 |
|---|---|---|
| ~45% | `_fill_gen` 逐体素内层（mc_world.gd:111-120） | ~32k 体素/列（石 ~120 + 泥 2 + 草 1 + 基岩 1，×256）× ~0.4 µs（`in_world`+`section_of`+`in_section`+`section_at(sy)` 调用+写下标）≈ 12–15 ms |
| ~30% | 调用开销 | ~2000 次 fill/edit：`_fill_gen` 每次 `pal_idx: Dictionary` 分配 + 三层循环骨架 ≈ 3 µs；`edit` 快速路径（chunk_of+in_chunk+`_warn` 查表+`set_block`→`index_of` 线性扫调色板）≈ 5–6 µs × ~1300 ≈ 7 ms |
| ~10% | `_recompute_heightmap`（mc_world.gd:385-402） | 256 列 × ~5 区段 × 16 次 `section_at`+`ids[i]` ≈ 3 ms |
| ~10% | `SkyLight.apply` | ~5 区段 × 4096 × 2 写（sky + 冗余 block_light=0）≈ 3 ms |
| ~5% | 噪声 ×3 生成器 + rng + 树 9× `tree_positions_for` | ≈ 1–2 ms |

**"按层 fill" 评估**：256 个逐格竖向 `fill` → 每均质层一次 `fill(ox,y,oz,16,n,16)`。平原均质层只有基岩 y=−64 与 −60..min_h−3 的深石（~100/124 层），顶部 ~24 层（石顶/泥/草/水）仍须逐格 → 调用数 ~2000→~900、调用开销 10→4 ms；**体素数不变，内层 12–15 ms 原样保留 → 预计 29–37 → 20–26 ms，仍超 12 ms 档 2 倍**。单独做不够。

**建议组合（McWorld 内部 / VanillaPack 侧，公开 API 零改）**
1. `_fill_gen` 内层：`sec`/`idx` 提到 sy 变化时刷新（竖向 fill 每 16 体素一次）；y 范围一次 `in_world` 钳位；`(x,z)` 列归属判断提到 z 层一次 → 内层 ÷2.5 ≈ 5 ms。
2. `pal_idx` 改 `_gen_chunk` 级缓存（24 槽，`_gen_chunk` 开头清零）→ 零分配，`index_of` 每 (区段,状态) 一次。
3. `edit` 快速路径瘦身：生成期跳过 `_warn_gen_neighbor` 查表；或 terrain 的 1×1 格也走 `fill`（单一代码路径）。
4. 包侧"按层 fill"（terrain_plains.gd 基岩 + 深石批量）——仍只经公开 API。
5. **拆 job**：`_gen_commit` 的 `SkyLight.apply`（可含 heightmap）独立为 `LANE_STREAM` "light:cx,cz"（plan §1.4 本就列"1 列光照"为粒度）→ 优化前即无单 job 破 12 ms，`over_budget_frames` 变诚实，loading 页更平滑。
6. 顺手：`_pal_table / _section_solid` 区段缓存（mesh job 成本，同一预算）。
- 预期 1–5 后 gen ≈ 8–12 ms、light ≈ 3 ms 进 12 ms 档；走动档 4 ms 仍会被视野内偶发 gen 破（gen 发生在 R+1 数据环、屏外，可接受；4 ms 档保护的是 ~1–5 ms 的 mesh/light job）。桌面 169 列进场 ≈ 2 s；Web 走 W2-07 桥（A-02-终局-补）不变。
- **每帧预算是否真被测**：test_frame_scheduler.test_budget 真忙等验证"≤ 预算 + 单 job"，可信；但 test_streaming 全程不断言预算（只数帧），W2-06 `bench_stream` 才断。建议 test_streaming 在 `start_world` 期间 `record=true`，拆 job 后断 `max(per_frame) ≤ 12000 + max_single_job`。

**test_streaming 间歇竞态——根因猜测与修法**
1.（最可能）墙钟耦合的上界：:109 `max_frames ≤ 400`、:121 900 帧排空，取决于 12/4 ms 档内塞下几个 job（headless 无 vsync，CI 负载高则 job/帧减半、帧数 ×2），快机 ~150 帧 → 余量仅 2.6×。修：正确性用例 `set_budget_usec(10_000_000)` 解耦，预算断言交给 test_frame_scheduler / W2-06。
2. `await process_frame` 恢复点在节点 `_process` 之前；依赖 autoload 序（GUT 在 Mc 前或后）决定"等 1 帧"是否已跑一次调度器（test_clock:26-28 已悟出并加余量）。修：帧等待 ≥ 2 帧或改等事件（`chunk_ready`）。
3. `ready_at` 遇卸载列 `fail()` 时 `await` 回 false：:64 有断言，:69 四邻没查 → 列被 drop 时后续断言读陈旧列。修：四邻同样 `assert_true(done)`。

## 4 修订清单（按序）
1. mc_game.gd：R-01 重定心 + R-03 ① `await save` ② load 序 → 补海相 seed 用例。
2. streamer.gd / mc_world.gd：R-02 `_pending_secs` 集合化 → 补"网格窗口内 edit"用例。
3. 四文件 const 改 `_` 前缀（R-04）+ T1 加常量名断言。
4. mc_entity.gd:245 载荷改 `McStack` + test_item_entity:106 同步（S-01）。
5. frame_scheduler.gd 计数拆分（S-02）；删 orphan .uid（S-08）。
6. 性能组合 §3-1..5（可与 W2-07 并行；先做 5 拆 job 即消超预算帧）。
7. S-03 / S-04 / S-10 / S-11 / S-12 记入 W2-03 / W2-06 / M1-04 票面"提示 / 不要做"。
