# W2-06 Web 导出 + 帧预算基准（169 区块进场序列 + 每帧 ≤ 4 ms 断言）+ 临时 loading 页
> 依赖：全部（W1-01…W2-05）· 预估 1.0 d · 上游：m1-w1-plan §1.4 / §1.12 / §2.1 / §2.4、decisions-log A-02-补（体验指标）、spec §9.3 性能质量门禁、W0-07 导出冒烟 · 对应验收 A13

## 目标
用真实管线量出 A-02-补 的两项体验指标并留下可重复的基准：headless `bench_stream` 模拟 iPad 6 半径 169 列初始加载（+ 数据环），输出每帧分片 µs 序列、进场帧数 / 工作量、脚下圈、生成→可见帧数，断言预算档不破与代理推算；Web 端 `bench_web` = 临时 loading 页 + 走动脚本，在桌面 Chrome 记录真实进场时长与每帧序列（iPad Safari = 末周）。

## 契约
1. `godot/tools/bench_stream.gd`（`extends SceneTree`，`-s`；若 `-s` 下门面不可用则改 `tools/bench_stream.tscn` 位置参数运行）：参数 `--radius=6 --seed=1 --walk=60`；流程：`Mc.packs.load("res://packs/vanilla")` → `Mc.game._scheduler.record = true`（白盒）→ `t0` → `await Mc.game.start_world({seed, view_radius: radius})` → 记 `entry_frames`（`stats.frames`）、`entry_work_ms`（Σ `per_frame`）、`loading_over_budget`（loading 档 12000 µs 下 `per_frame > 12000 + max_single_job` 的帧数）→ 脚下圈：`stream_around(远点, radius)` 后记录到远点 9 列 READY 的 Σ 工作量 `foot_circle_work_ms` 与帧数 → 走动：切走动档（已是 4000），每 tick 把参考点沿 +x 推进 `4.317 / 20` 格（直接 `stream_around`，不依赖玩家物理）跑 `walk` 秒（headless 下按 tick 计，不按墙钟），记 `walk_frames`、`walk_over_budget`（同口径对 4000）、`max_single_job_usec`、`gen_to_ready_frames`（列从 gen job 执行到 `chunk_ready` 的帧数，白盒计数器，W1-06 已有）的 max / p95、`Performance.get_monitor(MEM_STATIC)` → 末行 JSON：`{"radius","columns_loaded","entry_frames","entry_work_ms","entry_s_ipad_c5","entry_s_ipad_c8","foot_circle_work_ms","foot_circle_s_ipad_c5","walk_frames","walk_over_budget","loading_over_budget","max_single_job_usec","gen_to_ready_frames_max","gen_to_ready_frames_p95","mem_static_mb","cpu","godot"}`（`entry_s_ipad = max(entry_work_ms × C / 1000, entry_frames / 60)`，C = 5 / 8）。退出码：`loading_over_budget == 0 && walk_over_budget == 0 && entry_work_ms × 5 ≤ 10000 && foot_circle_work_ms × 5 ≤ 200` → 0，否则 1。
2. `godot/app/loading.gd` + `loading.tscn`（§1.12）：`Control` 全屏纯色 + `Label("加载中…")` + `ProgressBar`；`start(world_done: Signal, radius: int)`：显示墙钟秒数（`Time.get_ticks_usec`，app/ 允许）；订阅 `Mc.world.chunk_ready`，对切比雪夫 ≤ radius 的列计数，到 `(2R+1)²` → 发 `finished` 信号、隐藏；进场时长 = `chunk_ready` 到齐 − `start` 调用，写 `user://bench/entry.json`（`FileAccess`，app/ 不受 T2）。只用公开 API（`Mc.world.chunk_ready / stream_around / is_loaded`、`Mc.game.start_world`）。
3. `godot/app/bench_web.gd` + `bench_web.tscn`：`_ready`：`Mc.packs.load(vanilla)` → `loading.start(...)` → `await Mc.game.start_world({seed: 1, view_radius: 6})` → await `loading.finished` → 记进场时长；随后 60 s（墙钟，app/ 允许）每 tick `stream_around(参考点沿 +x 4.317 格/s)`；结束把 `stats.per_frame` 统计（max / p95 / over 预算帧数）、进场时长、`gen_to_ready` 写 `user://bench/web.json` 并 `JavaScriptBridge.eval("console.log(<json>)")`，屏幕 Label 显示同一段 JSON。`app/main.gd` 加 `?scene=bench` 分支（与 W1-02 的 `?scene=proto` 同一开关）。
4. 导出：`pwsh godot/tools/export-web.ps1`（**保留 BOM，不改**）→ `godot/export/web/`；`node godot/tools/serve-web.mjs`（W1-02 已建）→ Chrome 打开 `http://127.0.0.1:8090/index.html?scene=bench`。
5. `.scratch/mc-engine/web-budget.md`（write 直写）：① headless JSON 行（两次）；② Chrome JSON 行（两次）+ 截图；③ 对照表：headless 代理 vs Chrome 实测（给出 C 的实测值 = Chrome 工作量 / headless 工作量）；④ iPad 结论栏："待末周实机（P-09），代理值 X s"。

## 验收
1. `%GODOT% --headless --path godot -s res://tools/bench_stream.gd -- --radius=6 --seed=1 --walk=60` → exit 0；末行合法 JSON；`entry_frames` 与 `columns_loaded ≥ 169` 一致；两次运行除 `*_work_ms` / `*_usec` / `mem` 外逐字节相同（确定性回归）。
2. 预算断言（在 JSON 中）：`loading_over_budget == 0`、`walk_over_budget == 0`、`entry_work_ms × 5 ≤ 10000`、`foot_circle_work_ms × 5 ≤ 200`；`gen_to_ready_frames_max` 记录（≤ 6 为目标，超过按计划 R2 处置）。
3. `node --check godot/app/bench_web.gd`? （.gd 不可 check）→ 改为：`%GODOT% --headless --path godot --import` 零错误且 `--quit` 后 `app/` 五要素头门禁绿；`npm test` 全绿。
4. `pwsh godot/tools/export-web.ps1` → exit 0，四件产物存在，`export_presets.cfg` 未改；Chrome 实机：页面显示 JSON、DevTools 控制台同行、`user://bench/web.json` 可下载（IDBFS）——数字与截图落档（实机项）。
5. 票尾 `## 实测记录`：headless 两次 JSON、Chrome 两次、C 实测值、是否满足 ①② 的判断依据。

## 不要做
- 不为过线改半径 / 预算 / 区段定义；不在 headless 伪造 60 fps（按 tick 与工作量如实报告，iPad 秒数只做推算）；不在 iPad 上测（末周）。
- 不改 `export-web.ps1` / `export_presets.cfg` / `project.godot` 主场景；不给 loading 页做皮肤 / 动画 / 进度百分比细节（临时组件，M1-17 替换）；不在 `mc_engine/` 加任何基准代码（只读 `stats`）。
- 不下"SP-1 过 / 不过"结论（只写"代理值 + 待实机"）。

## 提示
- headless 下 `_process` 以最快速度迭代，`entry_work_ms` ≈ 墙钟；`entry_frames / 60` 才是 60 fps 设备上的时间下限——两者取大即代理值。
- 走动断言口径：`per_frame ≤ 预算 + max_single_job_usec`（调度器"开始前检查"语义）；`max_single_job_usec` 本身要报告，它是 R2 的信号。
- `stats.per_frame` 在 record 模式下无限增长：走动 60 s × 60 fps ≈ 3600 项，无压力；bench 结束置 `record = false`。
- Chrome 取 IDBFS 文件不便 → JSON 同时 `console.log`，复制即可；`JavaScriptBridge.eval` 字符串用 `JSON.stringify` 结果直接嵌入。
- 两路并行：`app/main.gd` 的 `?scene=` 开关是共享点，按 W1-02 的写法追加分支；日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（完成后填：headless / Chrome JSON；C 实测；①② 判断；偏差；≤ 15 行）
