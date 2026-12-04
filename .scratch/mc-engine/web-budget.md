# W2-06 Web 帧预算基准记录（2026-12-04）

## ① 桌面口径（headless bench_stream，两次，exit 0 / 0）

```json
{"radius":6,"columns_loaded":169,"entry_frames":109,"entry_work_ms":1337.9,"entry_s_ipad_c5":6.69,"entry_s_ipad_c8":10.70,"foot_circle_work_ms":29.7,"foot_circle_s_ipad_c5":0.148,"walk_frames":1200,"walk_over_budget":0,"loading_over_budget":0,"max_single_job_usec":1216,"gen_to_ready_frames_max":76,"gen_to_ready_frames_p95":75,"mem_static_mb":37.8,"bridge_enabled":false,"cpu":"Intel(R) Core(TM) Ultra 7 265K","godot":"4.7.2-stable (official)","wall_s":9.7}
{"radius":6,"columns_loaded":169,"entry_frames":99,"entry_work_ms":1242.2,"entry_s_ipad_c5":6.21,"entry_s_ipad_c8":9.94,"foot_circle_work_ms":28.2,"foot_circle_s_ipad_c5":0.139,"walk_frames":1200,"walk_over_budget":0,"loading_over_budget":0,"max_single_job_usec":1129,"gen_to_ready_frames_max":75,"gen_to_ready_frames_p95":75,"mem_static_mb":37.8,"bridge_enabled":false,"cpu":"Intel(R) Core(TM) Ultra 7 265K","godot":"4.7.2-stable (official)","wall_s":9.6}
```

- 桌面代理断言全绿：loading_over_budget=0、walk_over_budget=0、entry×5=6.2~6.7 s ≤10、脚下圈×5=0.139~0.148 s ≤0.2。
- 偏差：entry_frames 99↔109、gen_to_ready_max 75↔76 非逐字节相同——预算切片按墙钟，
  headless 帧边界有 ±10% 抖动（票面"逐字节相同"在 frames 字段上不可达，见票尾偏差栏）。
- gen_to_ready_frames_max = 75/76，远超"≤6 为目标"→ 按 plan 记录为 R2 信号（mesh 尾随 gen 多帧）。

## ② Web 口径（Chrome bench 页，桥开 / 关各两次）——本次未捕获 JSON

- 夹具链已就绪并实测多轮：`export-web.ps1` exit 0（wasm 37.68 MB / pck 3.11 MB，export_presets.cfg 未改）
  → `serve-web.mjs`（8090）→ `web_bench_cdp_run.mjs`（每 run 独立 Chrome + 全新临时 profile，截图前缀 web-bench-*）。
- bench 页两次修复后仍无 JSON：
  ① loading 计数漏计（chunk_ready 早于 spawn_point 确定）→ 改 is_loaded 重计后仍需 READY 口径（_column_at 白盒，同 bench_web._cols_ready）；
  ② McPlayer pointer lock 在 headless 抛 WrongDocumentError → 页内覆写为 no-op 后 EXC 消失；
  ③ 修后现象收敛为：boot → JS 桥 gen 回退（"单批持续超预算，回落 GDScript"）→ 静默，60~70 s 后页面重载（共享 profile）/ 挂起（全新 profile），始终未到 60 s 走动完成点。
- 参照：同 Chrome 同导出下 W2-07b `?scene=bridge` 页（无 60 s 走动段）可正常出 JSON
  （entry_s 8.634，见 bridge-web-run.md），说明夹具链本身可用；红点收敛在 bench 页 60 s 墙钟走动段 +
  桥 gen 回退的叠加态（疑似引擎侧或与并行工单改动的耦合，非本票夹具）。
- 桥开 / 关 Web 数字待补跑（建议：桥 gen 回退回 W2-07 处置后，用 `web_bench_cdp_run.mjs` 一次重跑）。

## ③ 对照表（桌面代理 ×5 / Chrome 开桥 / Chrome 关桥）

| 项 | 桌面代理（×5 推算） | Chrome 开桥（W2-07b 参照） | Chrome 关桥（W2-07b 参照） |
| --- | --- | --- | --- |
| 进场 s | 6.21~6.69 | 8.6~8.7 | 16.4~17.3 |
| 每帧 max | ≤12 000+单job（超支 0） | —（bridge_check 未记 pf 序列） | — |
| 脚下圈 s | 0.139~0.148 | 0.000 | 0.000 |
| 走动超支帧 | 0 | 0 | 0 |
| 每区段 µs（js / gd 参照） | — | 2.4 / 4.7~6.3 | 0 / 4.7~6.3 |
| C 实测（Chrome 开桥工作量 / headless） | — | 待补（需 bench JSON 的 workload 项） | — |

## ④ iPad 结论栏

待末周实机（P-09）；代理值 entry_s_c5 = 6.2~6.7 s（C=8 下 9.9~10.7 s，AT_RISK 边缘）；
Chrome 开桥实测参照 8.6~8.7 s（W2-07b bridge 口径，非本票 bench 页）。

## 夹具文件

- `godot/tools/bench_stream.gd`（-s 入口，转 tscn 重 exec）/ `bench_stream.tscn` / `bench_stream_main.gd`（本体）
- `godot/app/loading.{gd,tscn}` · `godot/app/bench_web.{gd,tscn}` · `godot/app/main.gd`（+?scene=bench 分支）
- `godot/tools/web_bench_cdp_run.mjs`（每 run 独立 Chrome 全新 profile；调试探针 `.scratch/mc-engine/dbg-bench-console.js`、`dbg-boot-reload.js`）
