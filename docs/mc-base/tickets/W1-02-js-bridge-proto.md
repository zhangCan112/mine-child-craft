# W1-02 JS 桥原型（Web 端 typed-array 热循环吞吐）
> 依赖：— · 预估 1.0 d · 上游：m1-w1-plan §2.1 / §2.3、decisions-log A-02 / A-02-补 · 对应验收 A2 · **只出数字，不下终局结论**

## 目标
在 Web 导出里量出"GDScript → JS 桥 → JS 热循环 → 回 GDScript"的全链路吞吐，与同一循环的 GDScript 版（桌面 headless 与 Chrome 内）并排，按 §2.1 口径给 iPad 代理推算；结论由架构师据 A-02 裁决（是否启用 JS 桥 / GDExtension）。

## 契约
1. 热循环定义（三处完全相同）：输入 `ids: PackedByteArray(4096)`（0 = 空气，1 = 实心，索引 `i = x + 16*(z + 16*y)`，出界视为实心）；输出 `mask: PackedByteArray(4096)`，每格 6 位可见面掩码（位序 +X −X +Y −Y +Z −Z：邻格为空气才置位）；返回 `faces: int`（置位总数）。
2. `godot/app/js_proto.gd`（`extends Node`，层 = app；逻辑写成 `static func run(sections: int, warmup: int) -> Dictionary`，不碰场景即可在 headless 调）：体素 = `RandomNumberGenerator(seed = 7)` 50% 实心，180 区段复用同一批 bytes；分段计时 `Time.get_ticks_usec`（app/ 不受 T5；仍禁止进 `mc_engine/`）：`gd_ms`（GDScript 循环）· `encode_ms`（`Marshalls.raw_to_base64`）· `eval_ms`（`JavaScriptBridge.eval` 整段 JS：`atob` → `Uint8Array` → 同一循环 → 结果 `Uint8Array` → `btoa`）· `decode_ms`（`base64_to_raw`）；`js_ms = encode + eval + decode`；可选 `callback_ms`（`JavaScriptBridge.create_callback` 回调往返）。输出单行 JSON：`{"gd_desktop_ms":..,"gd_web_ms":..,"js_web_ms":..,"encode_ms":..,"eval_ms":..,"decode_ms":..,"faces_check":true/false,"cpu":..,"godot":..}`（`faces_check` = JS 结果与 GDScript 结果逐字节相同）。
3. `godot/tools/js_bridge_proto.gd`（`extends SceneTree`，`-s` 运行）：参数 `--sections=180 --warmup=10`；跑 GDScript 循环并打印 JSON；`JavaScriptBridge.eval` 在桌面返回 null → 追加打印 `JS_BRIDGE_UNAVAILABLE`，`quit(0)`。
4. Web 入口：`godot/app/main.gd` 加一个分支——启动时 `OS.has_feature("web")` 且 `location.search` 含 `scene=proto`（经 `JavaScriptBridge.eval`）→ 实例化 `res://app/js_proto.tscn`（`js_proto.gd` + 一个 `Label`/`RichTextLabel` 显示 JSON）；W0 的零包打印逻辑不动。导出复用 W0-07 的 `pwsh godot/tools/export-web.ps1`（**脚本保留 BOM**，不改）；产物在 `godot/export/web/`，用 `godot/tools/serve-web.mjs`（新文件，零依赖静态服务，端口 8090，仅本机）打开 `http://127.0.0.1:8090/index.html?scene=proto`。
5. `.scratch/mc-engine/js-bridge-proto.md`（write 直写）：① 两次 Chrome 运行的 JSON 行 + `gd_desktop_ms`；② 环境（Chrome 版本、CPU、Godot）；③ 代理推算表：以 `gd_web_ms` / `js_web_ms` 替换 §2.1 的 `mesh_ms`（`N_sec = 2`），给 `entry_s_ipad(gd_web)`、`entry_s_ipad(js_bridge)`（C=5 / C=8），与 W1-01 的 `entry_s_ipad(gd_desktop)` 并列；④ 结论栏固定写："数字已备，裁决见架构师（A-02）"。

## 验收
1. `%GODOT% --headless --path godot -s res://tools/js_bridge_proto.gd -- --sections=180 --warmup=10` → 末行合法 JSON（`gd_desktop_ms` > 0）+ 一行 `JS_BRIDGE_UNAVAILABLE`，exit 0。
2. `node --check godot/tools/serve-web.mjs` exit 0；`pwsh godot/tools/export-web.ps1` exit 0（产物四件存在）。
3. Chrome 实机（桌面）：页面显示 JSON 且 DevTools 控制台有同一行；`faces_check = true`；两次运行数字落档（实机项，截图一张进 `.scratch/mc-engine/`）。
4. `npm test` 全绿（app/ 的五要素头；T2 扫 `app/`? 不扫——但 `app/js_proto.gd` 仍不得引用 `mc_engine/internal/`）。
5. 票尾 `## 实测记录`：三组 ms、`faces_check`、是否能在本机跑 Chrome。

## 不要做
- 不下"用 / 不用 JS 桥"的结论；不把桥接代码放进 `mc_engine/`；不改 `export-web.ps1` 与 `export_presets.cfg`（主场景切换走 `?scene=`）。
- 不测 iPad（末周）；不做多线程 / Worker（Web 单线程）；不接真实网格数据（固定 50% 实心即可）。
- 不为好看调 `sections` / `warmup`；数字如实，哪怕 JS 桥更慢。

## 提示
- JS 侧字符串用模板拼成一行，`eval` 的 `use_global_execution_context = true`；`atob` 结果用 `charCodeAt` 写入 `Uint8Array`；返回值只回 base64 字符串（不要回 JS Array，Godot 会逐元素转 Variant 极慢）。
- `Marshalls.raw_to_base64` / `base64_to_raw` 是 C++ 侧，快；预计瓶颈在 GDScript↔JS 字符串拷贝，分段计时就是为了把它单列。
- `JavaScriptBridge.eval` 在非 Web 平台返回 null 且不报错——用它判断可用性，不要 `OS.has_feature` 以外的探测。
- `-s` 脚本结尾必须 `quit()`；日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
- 能在本机跑 Chrome：能（headless=new + CDP 自动读 console，Chrome 158.0.8127.89，CPU Ultra 7 265K）；两次实跑 `faces_check=true`，截图 `.scratch/mc-engine/js-bridge-proto-web.png`。
- 数字（180 区段均值）：gd_desktop 0.532 ms · gd_web 0.750/0.756 ms · js_web 0.463 ms（encode 0.016 + eval 0.408 + decode 0.039）；Node 上界 0.036 ms；桥开销模型：每次 eval 往返 ≈ 11.7 KB（latin1）/ 23.5 KB（UTF-16 ×2）。详见 `.scratch/mc-engine/js-bridge-proto.md`。
- 验收 1：headless 末行合法 JSON（gd_desktop_ms=0.532 > 0）+ `JS_BRIDGE_UNAVAILABLE`，exit 0，通过。
- 验收 2：`node --check serve-web.mjs` exit 0；`powershell export-web.ps1` exit 0（index.html/js/wasm/pck 四件非 0 字节；wasm 37.68 MB / pck 0.22 MB），通过。注：本机无 `pwsh`，用 Windows `powershell` 调用，脚本未改。
- 验收 3：完成（自动两次 + 截图落档）。
- 验收 4：`npm test` 本票范围（模块头 js_proto.gd / T2 / gdlint / serve-web 语法）全绿；全量红 3 项全部来自 W1-01 在途文件（`chunk_mesher.gd` 缺「## 可测性」头与 T3 白名单 15.0、其契约测试缺头 + GUT 全量红）——A 线写域，本票不碰，待 W1-01 收口。
- 验收 5：本节 + scratch 落档，完成。
- 偏差/坑：① Web 里 `OS.get_processor_name()` 返回空串（JSON cpu 字段留空，如实）；② `?scene=proto` 分支经 `JavaScriptBridge.eval("window.location.search")` 判定，桌面照常走 `-s` 脚本；③ `callback_ms` 未做（契约标注"可选"，往返时延已被 eval_ms 全链路覆盖）；④ Godot 自身 `print()` 在 Web 也进 console，同 JSON 行出现两次，取数时去重。
