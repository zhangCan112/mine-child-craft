# W2-07b Web 两口径实跑记录（2026-12-04）

- 装具：`godot/tools/export-web.ps1` exit 0（wasm 37.68 MB / pck 0.49 MB，export_presets.cfg 未改）
  → `node godot/tools/serve-web.mjs`（127.0.0.1:8090）
  → CDP 驱动（headless Chrome，`?scene=bridge&bridge=on|off`，各 2 次；JSON 截图 bridge-on-1/off-1.png）。
- 驱动说明：`js_bridge_cdp_run.mjs` 的 spawn 起 Chrome 在本机立即退出（exit 13，node spawn 子进程被收），
  改用 Start-Process 起 Chrome + `.scratch/mc-engine/dbg-cdp2.js` 连接式驱动（等价口径：console 捕 gd_web_ms 行 + 截图）。

## bridge=on（两次）

| 项 | run1 | run2 |
| --- | --- | --- |
| entry_s（169 列 chunk_ready） | 8.714 | 8.609 |
| foot_circle_s（东移 3 列脚下 9 列） | 0.000 | 0.000 |
| walk_over_budget | 0 | 0 |
| parity_ok / gen_ok / mesh_ok | true / true / true | true / true / true |
| fallbacks（mesh/gen/slow） | 0 / 0 / 0 | 0 / 0 / 0 |
| batches / sections / n_mean / n_max | 773 / 1735 / 2.2 / 13 | 794 / 1735 / 2.2 / 13 |
| c_ema_usec / last_batch_usec | 1543 / 4505 | 1487 / 2260 |
| gd_web_ms（GDScript mesh 参照 µs/区段） | 6.299 | 4.914 |
| js_web_ms（桥每区段全链 ms） | 2.438 | 2.387 |

## bridge=off（两次）

| 项 | run1 | run2 |
| --- | --- | --- |
| enabled | false | false |
| entry_s | 17.295 | 16.442 |
| foot_circle_s | 0.000 | 0.000 |
| walk_over_budget | 0 | 0 |
| batches / sections | 0 / 0 | 0 / 0 |
| gd_web_ms | 6.149 | 4.732 |

- 结论材料：on 口径 entry_s 8.6~8.7 s（≤ 10 s 目标内）；off 口径 16.4~17.3 s；桥全链 ≈ 2.4 ms/区段
  ≈ GDScript 参照（4.7~6.3 ms）的 0.4~0.5 倍；两口径 fallbacks 全 0，parity_ok 真。
- foot_circle_s = 0：东移目标圈在 view_radius=6 已加载列内，脚下 9 列瞬即可达（装具口径如此，非异常）。
- 实跑前修的两处桥装具缺陷（W2-07 遗留、首次 Web 实跑暴露）：
  ① `mesh_gen_bridge._flush` 用 kind "mesh" 当 JS 函数名，JS 侧实为 `scan` → 每批 mesh 全部 eval 回落；
  ② bridge_check 页零包启动壳未注册 vanilla 包 → gen 自检两侧均空块比对虽真但 blocks 未注册致回落。
