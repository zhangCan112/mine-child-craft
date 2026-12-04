# W2-06 Web 导出 + 帧预算基准（169 区块进场计时 + 帧分片耗时序列 + 每帧 ≤ 4 ms 断言 + 脚下圈就绪计时）+ 临时 loading 页
> 依赖：全部（W1-01…W2-05）+ **W2-07**（JS 批量桥；本票以它开 / 关各量一次）· 预估 1.0 d · 上游：m1-w1-plan §1.4 / §1.12 / §2.1 / §2.4、decisions-log **A-02-补（判据 = 体验指标 ①②，180 区块/s 作废）**、A-02-终局 / A-02-终局-补（Web 走批量桥）、spec §9.3 性能质量门禁、W0-07 导出冒烟 · 对应验收 A13

## 目标
用真实管线量出 A-02-补 的两项体验指标（① iPad Safari loading 页 → 可操作 ≤ 10 s；② 走动每帧分片 ≤ 4 ms、脚下圈 ≤ 0.2 s）并留下可重复基准，**分两口径**：**桌面口径**（headless `bench_stream`）模拟 169 列初始加载（+ 数据环），输出每帧分片 µs 序列、进场帧数 / 工作量、脚下圈就绪工作量、生成→可见帧数，断言预算档不破并给 iPad 代理推算；**Web 口径**（Chrome `bench_web`）= 临时 loading 页 + 走动脚本，**W2-07 桥开 / 关各跑两次**，记录真实进场墙钟、每帧序列、脚下圈墙钟，直接对照 ①②（iPad Safari = 末周 P-09，本票只留同一页面）。吞吐数字（区块/s）只作回归监控，不作判据。

## 契约
1. `godot/tools/bench_stream.gd`（`extends SceneTree`，`-s`；若 `-s` 下门面不可用则改 `tools/bench_stream.tscn` 位置参数运行）：参数 `--radius=6 --seed=1 --walk=60`；流程：`Mc.packs.load("res://packs/vanilla")` → `Mc.game._scheduler.record = true`（白盒）→ `t0` → `await Mc.game.start_world({seed, view_radius: radius})` → 记 `entry_frames`（`stats.frames`）、`entry_work_ms`（Σ `per_frame`）、`loading_over_budget`（loading 档 12000 µs 下 `per_frame > 12000 + max_single_job` 的帧数）→ 脚下圈：`stream_around(远点, radius)` 后记录到远点 9 列 READY 的 Σ 工作量 `foot_circle_work_ms` 与帧数 → 走动：切走动档（已是 4000），每 tick 把参考点沿 +x 推进 `4.317 / 20` 格（直接 `stream_around`，不依赖玩家物理）跑 `walk` 秒（headless 下按 tick 计，不按墙钟），记 `walk_frames`、`walk_over_budget`（同口径对 4000）、`max_single_job_usec`、`gen_to_ready_frames`（列从 gen job 执行到 `chunk_ready` 的帧数，白盒计数器，W1-06 已有）的 max / p95、`Performance.get_monitor(MEM_STATIC)` → 末行 JSON：`{"radius","columns_loaded","entry_frames","entry_work_ms","entry_s_ipad_c5","entry_s_ipad_c8","foot_circle_work_ms","foot_circle_s_ipad_c5","walk_frames","walk_over_budget","loading_over_budget","max_single_job_usec","gen_to_ready_frames_max","gen_to_ready_frames_p95","mem_static_mb","bridge_enabled","cpu","godot"}`（`entry_s_ipad = max(entry_work_ms × C / 1000, entry_frames / 60)`，C = 5 / 8；`bridge_enabled` 桌面恒 false，字段与 Web 对齐）。退出码（**桌面代理口径**，A-02-补 ①② 的推算形态）：`loading_over_budget == 0 && walk_over_budget == 0 && entry_work_ms × 5 ≤ 10000 && foot_circle_work_ms × 5 ≤ 200` → 0，否则 1。
2. `godot/app/loading.gd` + `loading.tscn`（§1.12）：`Control` 全屏纯色 + `Label("加载中…")` + `ProgressBar`；`start(world_done: Signal, radius: int)`：显示墙钟秒数（`Time.get_ticks_usec`，app/ 允许）；订阅 `Mc.world.chunk_ready`，对切比雪夫 ≤ radius 的列计数，到 `(2R+1)²` → 发 `finished` 信号、隐藏；进场时长 = `chunk_ready` 到齐 − `start` 调用，写 `user://bench/entry.json`（`FileAccess`，app/ 不受 T2）。只用公开 API（`Mc.world.chunk_ready / stream_around / is_loaded`、`Mc.game.start_world`）。
3. `godot/app/bench_web.gd` + `bench_web.tscn`：`_ready`：`Mc.packs.load(vanilla)` → `loading.start(...)` → `await Mc.game.start_world({seed: 1, view_radius: 6})` → await `loading.finished` → 记进场墙钟 `entry_s`（loading 显示 → 169 列 `chunk_ready` 到齐）；脚下圈：`stream_around(远点, 6)` → 远点 9 列 READY 墙钟 `foot_circle_s`；随后 60 s（墙钟，app/ 允许）每 tick `stream_around(参考点沿 +x 4.317 格/s)`；结束把 `stats.per_frame` 统计（max / p95 / over 预算帧数 → `walk_over_budget` = `per_frame > 4000 + max_single_job` 的帧数）、`entry_s`、`foot_circle_s`、`gen_to_ready`、`bridge_*`（`Mc.world._bridge.stats` 白盒：`enabled / gen_ok / mesh_ok / parity_ok / batches / sections / n_mean / n_max / c_ema_usec / fallbacks`，桥为 null 时全 false / 0）写 `user://bench/web.json` 并 `JavaScriptBridge.eval("console.log(<json>)")`，屏幕 Label 显示同一段 JSON；JSON 含页面内判定的 `pass`（**Web 口径**，开桥）：`parity_ok && fallbacks 全 0 && entry_s ≤ 10 && walk_over_budget == 0 && foot_circle_s ≤ 0.2`。桥开关 = W2-07 的 `?bridge=on|off`（缺省 on，经 `ProjectSettings` 选装；关桥只记基线、不判 pass）。`app/main.gd` 加 `?scene=bench` 分支（与 W1-02 `?scene=proto`、W2-07 `?scene=bridge` 同一开关）。
4. 导出：`pwsh godot/tools/export-web.ps1`（**保留 BOM，不改**）→ `godot/export/web/`；`node godot/tools/serve-web.mjs`（W1-02 已建）→ Chrome 打开 `http://127.0.0.1:8090/index.html?scene=bench&bridge=on`（再跑 `&bridge=off`）。
5. `.scratch/mc-engine/web-budget.md`（write 直写）：① headless JSON 行（两次）；② Chrome JSON 行（**开 / 关各两次**）+ 截图；③ 对照表：桌面代理（×5）vs Chrome 开桥 vs Chrome 关桥（进场 s / 每帧 max·p95 / 脚下圈 s / 每区段 µs / N 分布；附 C 的实测值 = Chrome 关桥工作量 / headless 工作量）；④ iPad 结论栏："待末周实机（P-09），代理值 X s；Chrome 开桥实测 Y s"。

## 验收
1. `%GODOT% --headless --path godot -s res://tools/bench_stream.gd -- --radius=6 --seed=1 --walk=60` → exit 0；末行合法 JSON；`entry_frames` 与 `columns_loaded ≥ 169` 一致；两次运行除 `*_work_ms` / `*_usec` / `mem` 外逐字节相同（确定性回归）。
2. 桌面代理断言（在 JSON 中）：`loading_over_budget == 0`、`walk_over_budget == 0`、`entry_work_ms × 5 ≤ 10000`、`foot_circle_work_ms × 5 ≤ 200`；`bridge_enabled == false`；`gen_to_ready_frames_max` 记录（≤ 6 为目标，超过按计划 R2 处置）。
3. 门禁：`%GODOT% --headless --path godot --import` 零错误且 `--quit` 后 `app/` 五要素头门禁绿；`npm test` 全绿（含 W2-07 的 Node 逐字节锁）。
4. Web 实机（`pwsh godot/tools/export-web.ps1` exit 0，四件产物存在，`export_presets.cfg` 未改）：`?scene=bench&bridge=on` 两次 → JSON `pass == true`（A-02-补 ① `entry_s ≤ 10`、② `walk_over_budget == 0 && foot_circle_s ≤ 0.2`，且 `parity_ok`、`fallbacks` 全 0）；`&bridge=off` 两次 → `bridge_enabled == false`、`entry_s` / 脚下圈记录为关桥基线（不判 pass；若关桥也过线，实测记录写明"桥非必需"供架构师裁决）；同配置两次 JSON 除时间项外逐字节相同；页面显示 JSON、DevTools 控制台同行、`user://bench/web.json` 可下载（IDBFS）——数字与截图落档。
5. 票尾 `## 实测记录`：headless 两次 JSON、Chrome 开 / 关各两次、对照表、C 实测值、是否满足 ①② 的判断依据、桥开关差异（≤ 15 行）。

## 不要做
- 不为过线改半径 / 预算 / 区段定义；不在 headless 伪造 60 fps（按 tick 与工作量如实报告，iPad 秒数只做推算）；不在 iPad 上测（末周）。
- 不改 `export-web.ps1` / `export_presets.cfg` / `project.godot` 主场景；不给 loading 页做皮肤 / 动画 / 进度百分比细节（临时组件，M1-17 替换）；不在 `mc_engine/` 加任何基准代码（只读 `stats`）。
- 不下"SP-1 过 / 不过"结论（只写"代理值 + Chrome 实测 + 待 iPad 实机"）；不为让 Web 过线改桥的 N / 协议 / 预算 / 半径（桥的问题回 W2-07 处置）；不在 W2-07 落地前跑 Web 口径。

## 提示
- headless 下 `_process` 以最快速度迭代，`entry_work_ms` ≈ 墙钟；`entry_frames / 60` 才是 60 fps 设备上的时间下限——两者取大即代理值。
- 走动断言口径：`per_frame ≤ 预算 + max_single_job_usec`（调度器"开始前检查"语义）；`max_single_job_usec` 本身要报告，它是 R2 的信号。
- `stats.per_frame` 在 record 模式下无限增长：走动 60 s × 60 fps ≈ 3600 项，无压力；bench 结束置 `record = false`。
- Chrome 取 IDBFS 文件不便 → JSON 同时 `console.log`，复制即可；`JavaScriptBridge.eval` 字符串用 `JSON.stringify` 结果直接嵌入。
- 两路并行：`app/main.gd` 的 `?scene=` 开关是共享点，按 W1-02 / W2-07 的写法追加分支；日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。
- 两口径不可互乘：桌面 `entry_work_ms × C` 是推算（工作量），Chrome `entry_s` 是实测墙钟（含真实帧率 / vsync）；Web 的"每帧 ≤ 4 ms"用 `stats.per_frame` 对 4000 + 单 job 判（调度器"开始前检查"语义，W2-07 的批量 job 也是单 job）；桥开 / 关两次必须同一导出产物、同一 Chrome、连续跑，差异只归桥。
- `?bridge=` 开关是 W2-07 在 `app/main.gd` 的分支，本票只读不改；`Mc.world._bridge` 为 null（关桥 / 桌面）时 `bridge_*` 全部写 false / 0，不要省字段。

## 实测记录
（2026-12-04；详见 .scratch/mc-engine/web-budget.md）
- 桌面口径两次 exit 0：entry_work_ms 1337.9 / 1242.2（×5 = 6.7 / 6.2 s ≤10）、foot_circle_work_ms 29.7 / 28.2（×5 = 0.148 / 0.139 s ≤0.2）、loading/walk_over_budget 全 0、max_single_job 1216 / 1129 µs、gen_to_ready_max 76 / 75（>6 目标，记 R2 信号）、columns_loaded=169、bridge_enabled=false。CPU Ultra 7 265K，Godot 4.7.2。
- Web 口径：export exit 0（pck 3.11 MB，export_presets.cfg 未改）；桥开 / 关各两次均未捕获 bench JSON（夹具 web_bench_cdp_run.mjs 每 run 独立 Chrome + 全新 profile）。红点：McPlayer pointer lock headless 异常（已页内 no-op）、桥 gen 批回落 GDScript、修后页面在 60 s 走动段前静默 / 约 60 s 重载；W2-07b bridge_check 参照 entry_s on 8.6~8.7 / off 16.4~17.3（bridge-web-run.md）。Web 开 / 关桥数字待桥 gen 回退（回 W2-07 处置）后一次补跑。
- 偏差：① headless 帧边界按墙钟切片，entry_frames 99↔109、gen_to_ready ±1，票面"逐字节相同"对 frames 字段不可达（*_work_ms / mem 正常浮动）；② columns_loaded 口径改为出生圈 READY 数（数据环列随卸载时序浮动，原 `_columns.size()` 695~699 非确定）；③ max_single_job_usec 为观测估计（1-job 帧采样 + 满帧超支取大；执行器接缝不能回非 null 结果，streamer HANDLED 严格比较会炸）。
