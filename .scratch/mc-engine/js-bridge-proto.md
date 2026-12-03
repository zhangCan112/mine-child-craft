# W1-02 JS 桥原型实测（只出数字，不下结论）

机器：Intel(R) Core(TM) Ultra 7 265K（20 线程），Windows，Godot 4.7.2-stable (official)，Chrome 158.0.8127.89。
热循环：16³ 区段 6 邻面剔除掩码（+X −X +Y −Y +Z −Z，邻格为空气才置位，出界视为实心）；180 区段均值、预热 10；同一批 4096 字节（seed=7，50% 实心）复用。

## ① 原始数字

gd_desktop（headless，`%GODOT% --headless --path godot -s res://tools/js_bridge_proto.gd -- --sections=180 --warmup=10`，exit 0）：

```
{"gd_desktop_ms":0.532,"js_web_ms":0.000,"encode_ms":0.000,"eval_ms":0.000,"decode_ms":0.000,"faces_check":false,"cpu":"Intel(R) Core(TM) Ultra 7 265K","godot":"4.7.2-stable (official)"}
JS_BRIDGE_UNAVAILABLE
```

Chrome 桌面两次（`node godot/tools/serve-web.mjs` + `node godot/tools/js_bridge_cdp_run.mjs --runs=2`，console 读数，faces_check = true 两次）：

```
{"gd_web_ms":0.756,"js_web_ms":0.463,"encode_ms":0.016,"eval_ms":0.408,"decode_ms":0.039,"faces_check":true,"cpu":"","godot":"4.7.2-stable (official)"}
{"gd_web_ms":0.750,"js_web_ms":0.463,"encode_ms":0.016,"eval_ms":0.408,"decode_ms":0.039,"faces_check":true,"cpu":"","godot":"4.7.2-stable (official)"}
```

（`cpu` 空串：Web 导出里 `OS.get_processor_name()` 不可用，如实留空。）
截图：`.scratch/mc-engine/js-bridge-proto-web.png`（页面顶部 JSON 行可见）。
Node 上界（`node godot/tools/js_bridge_node_bench.mjs`，node v24.13.0，同一循环）：`js_node_ms_per_section = 0.036`，faces = 5694。

标注：①②为实机实测；Node 数字为 JS 热循环上界（无桥开销）；桥开销模型为推算（见③）。

## ② 分段拆解（Web，均值/区段）

gd_web 0.753 · js_web 0.463 = encode 0.016 + eval 0.408 + decode 0.039。瓶颈在 eval 整段字符串搬运（约 6.3 KB JS 源/次），GDScript 侧 Marshalls 编解码合计 < 0.06 ms 可忽略。Web 的 GDScript 循环比桌面慢约 1.4×（wasm 解释 GDScript）。

## ③ 桥开销模型（推算，非实测）

每次 `JavaScriptBridge.eval` 往返固定搬运：输入 b64 5464 B + JS 模板约 800 B + 输出 b64 5462 B ≈ **11.7 KB（latin1 口径；若按 JS 字符串 UTF-16 过桥 ×2 ≈ 23.5 KB）**。以实测 eval_ms 0.408 ms / 11.7 KB ≈ 28.6 µs/KB 的有效搬运率（含 marshal + 编译热循环本身）；量不到的桥本体开销已含在 eval_ms 内，无法单列——这是模型的诚实边界。

## ④ iPad 代理推算（§2.1 口径，N_sec = 2，只替换 mesh_ms 一项）

进场世界工作其余项（gen/light/coll）W1-05/06 未落地，本表只给 169 列 × 2 区段的网格项贡献；`entry_s_ipad(mesh only) = 169 × 2 × mesh_ms × C / 1000`：

| 项 | mesh_ms | C=5 | C=8 | 备注 |
|---|---|---|---|---|
| gd_desktop（本循环，headless） | 0.532 ms | 0.90 s | 1.44 s | W1-01 正式网格器数字未出，此为同循环参照 |
| gd_web（Chrome 内 GDScript） | 0.753 ms | 1.27 s | 2.04 s | |
| js_bridge（Web 全链路） | 0.463 ms | 0.78 s | 1.25 s | 含 encode/eval/decode 全部桥开销 |

（W1-01 的 `entry_s_ipad(gd_desktop)` 未出，待并列；W2-06 用实测 N_sec 替换。）

## ⑤ 结论栏

数字已备，裁决见架构师（A-02）。

## ⑥ Web 实测步骤（复现）

1. `powershell godot/tools/export-web.ps1`（exit 0，产物在 `godot/export/web/`）
2. `node godot/tools/serve-web.mjs`（仅本机 8090，带 COOP/COEP 头）
3. 自动：`node godot/tools/js_bridge_cdp_run.mjs "http://127.0.0.1:8090/index.html?scene=proto" .scratch/mc-engine/js-bridge-proto-web.png --runs=2`（headless Chrome + CDP 读 console）
   手工等价：Chrome 打开同 URL，页面顶部与 DevTools Console 各有同一行 JSON。
