# W0-07 Web 导出 preset + 冒烟
> 依赖：W0-01 · 预估 0.5 d · 上游：m1-w0-plan.md §5、`.scratch/godot-smoke/{project.godot,export_presets.cfg}`（已验证 exit 0，wasm 37.7 MB）、godot-facts-verification 8 条结论（#1 单线程、#8 设置键）· 对应验收 A11

## 目标
让 `godot/` 工程能用一条 PowerShell 命令 headless 导出单线程 Web（Compatibility）构建，产物落 `godot/export/web/`（gitignore），体积与退出码写进冒烟记录；浏览器手开一次（实机）确认启动画面。沿用冒烟工程已验证的最小 preset，不引入线程 / 扩展 / PWA。

## 契约
1. `godot/export_presets.cfg`（整文件；键名照抄，Godot 4.7 缺省项由引擎补齐）：
```ini
[preset.0]

name="Web"
platform="Web"
runnable=true
export_filter="all_resources"
exclude_filter="tests/*, tools/*, addons/gut/*"
export_path="export/web/index.html"

[preset.0.options]

custom_template/debug=""
custom_template/release=""
variant/thread_support=false
variant/extensions_support=false
html/export_icon=true
html/canvas_resize_policy=2
html/focus_canvas_on_start=true
html/experimental_virtual_keyboard=false
progressive_web_app/enabled=false
```
   - `thread_support=false` / `extensions_support=false`：Web 单线程硬边界（事实 #1），不要 COOP / COEP 头；`canvas_resize_policy=2`（Project）；PWA 关（版本目录击穿缓存留给发布期，事实 7d）。
   - `project.godot` 已含 `editor/export/convert_text_resources_to_binary=true`（W0-01）；不要在 preset 里再改。
2. `godot/tools/export-web.ps1`：
   - `$ErrorActionPreference = 'Stop'`；仓库根 = `Split-Path (Split-Path $PSScriptRoot)`；Godot = `$env:GODOT_BIN`，空则 `E:\godot\4.7.2-stable\Godot_v4.7.2-stable_win64_console.exe`；不存在 → 写错误 exit 2。
   - 目标 `$out = <仓库根>\godot\export\web`：`New-Item -ItemType Directory -Force`，删除旧 `index.*`。
   - 步骤：① `& $godot --headless --path <仓库根>\godot --import`（重建类缓存，避免导出时 `Identifier not found`）；② `& $godot --headless --path <仓库根>\godot --export-release Web <out 的正斜杠绝对路径>/index.html`，捕获 `$LASTEXITCODE`；两步 stdout / stderr 原样透传（便于看 `ERROR` 行）。
   - 产物检查：`index.html` `index.js` `index.wasm` `index.pck` 四个都存在且 > 0 字节，否则 exit 3。
   - 导出日志若含 `ERROR` 行（`Select-String -Pattern 'ERROR|SCRIPT ERROR'`）→ 打印并 exit 4（警告 `WARNING` 允许，记录条数）。
   - 写 `.scratch/mc-engine/web-smoke.md`（`Set-Content -Encoding utf8` 或 `[IO.File]::WriteAllText`，**禁 `| Out-File`**）：日期、Godot 版本、两步退出码、四文件字节数（MB 两位小数）、pck 内是否含 `tests/`（`Select-String -Path index.pck -Pattern 'res://tests/' -Quiet`，期望 False）、浏览器手开清单（待人工勾选）。
   - 末行打印 JSON `{"ok":true,"wasm_mb":..,"pck_mb":..,"exit":0}`。
3. 浏览器手开（实机，PO / 架构师执行，flash 不做）：仓库根 `node server.js`（先探 8080 占用，占用则 `node server.js 8090`，conventions §7.3）→ Chrome 打开 `http://localhost:8080/godot/export/web/index.html` → 看到黑底启动画面（W0 主场景只打印一行，画面为空属正常）→ DevTools Console 零 `ERROR`（`application/wasm` 内容类型警告可忽略：server.js 对未知扩展回 `application/octet-stream`，Godot shell 会回退到非流式实例化）→ 截图存 `.scratch/mc-engine/web-smoke.png`，并在 web-smoke.md 勾选。

## 验收
1. `pwsh -NoProfile -File godot/tools/export-web.ps1` → exit 0；末行 JSON；`godot/export/web/` 四文件存在；`index.wasm` 落在 30–45 MB（冒烟工程实测 37.7 MB），`index.pck` < 2 MB（W0 无资产）。
2. `.scratch/mc-engine/web-smoke.md` 存在且含四文件体积、退出码、`tests/` 排除结论。
3. 二次运行幂等：再跑一次 → 仍 exit 0，旧文件被覆盖无残留。
4. 失败路径：`$env:GODOT_BIN='C:\nope.exe'` → exit 2 并有中文提示；`Remove-Item Env:GODOT_BIN`。
5. `npm test` 全绿（本票不改测试；`git status --short` 不出现 `godot/export/`）。
6. 票尾 `## 实测记录`：导出耗时、模板是否已装（`%APPDATA%\Godot\export_templates\4.7.2.stable\` 是否存在）、WARNING 条数与内容摘要、浏览器手开是否已做（未做写"待实机"）。

## 不要做
- 不开 `thread_support` / `extensions_support` / PWA；不加自定义 HTML shell；不改 `canvas_resize_policy` 以外的 `html/*`；不做 Windows / macOS preset（后续票）。
- 不把 `godot/export/` 提交进仓库（已 gitignore）；不把 wasm / pck 复制到别处；不改 `server.js`——**唯一例外**：浏览器手开确认因 `server.js` 缺 `.wasm` / `.pck` MIME 而无法加载时，允许在 `server.js` 的 `MIME` 表加两行（`.wasm': 'application/wasm'`, `.pck': 'application/octet-stream'`），并在实测记录写明；拿不准就不改、上报。
- 不在 headless 里验证画面（headless 无渲染，"看到画面"只能实机）。

## 提示
- 导出模板：冒烟工程已成功导出过，说明本机模板已装；若报 `No export template found`，在实测记录写明并 exit 3，不要去下载模板（37 MB × 60 KB/s 由架构师决定）。
- `--export-release Web <path>` 的 path 若为相对路径，相对的是 `--path` 指的工程目录；本票统一传绝对路径并把 `\` 换 `/`，避免歧义。
- `exclude_filter` 用逗号 + 空格分隔、相对 `res://`、支持 `*` 通配；排除 `addons/gut/*` 后编辑器插件在运行时本就不加载，Web 构建不受影响。
- `--import` 与 `--export-release` 各是一次独立进程，都要 `--headless`；第二步可能因为 `.godot/` 刚重建而多花 5–10 s。
- PowerShell：`& $godot ...` 后立即读 `$LASTEXITCODE`；`Set-Content -Encoding utf8` 在 pwsh 7 写无 BOM UTF-8，Windows PowerShell 5.1 会带 BOM——若 web-smoke.md 被 Node 测试读取，用 `[IO.File]::WriteAllText($p, $s, [Text.UTF8Encoding]::new($false))`。
- 提交消息避免 `~` `#` em-dash；多语句拆多个 `-m`。

## 实测记录
- 日期：2026-12-03；机器：Windows 11，仅 Windows PowerShell 5.1（无 pwsh 7）
- 导出模板：已装（`%APPDATA%\Godot\export_templates\4.7.2.stable\` 存在，导出直接成功）
- 命令：`powershell -NoProfile -ExecutionPolicy Bypass -File godot\tools\export-web.ps1`（内部两步：`--headless --import` → exit 0；`--headless --export-release Web <abs>/index.html` → exit 0）
- 验收 1：脚本 exit 0，末行 `{"ok":true,"wasm_mb":37.68,"pck_mb":0.19,"exit":0}`；四产物均在 `godot/export/web/`：
  - index.html 5,438 B（0.01 MB）· index.js 279,815 B（0.27 MB）· index.wasm 39,514,754 B（37.68 MB，落在 30–45 MB）· index.pck 201,056 B（0.19 MB，< 2 MB）
- 验收 2：`.scratch/mc-engine/web-smoke.md` 已生成，含四文件字节数/MB、两步退出码、`pck 含 res://tests/ = False`（tests/ 排除生效）
- 验收 3：二次运行幂等 exit 0（两次各约 5.5 s），旧 index.* 先删后产，无残留
- 验收 4：`$env:GODOT_BIN='C:\nope.exe'` → stderr 中文提示「错误: Godot 可执行文件不存在: C:\nope.exe …」且 exit 2；已 `Remove-Item Env:GODOT_BIN`
- 验收 5：`npm test` 3429 tests，仅 1 个失败且为存量红——`test/conventions.test.js` §1.13 黑话扫描命中的是 W0-02/03/04/05/08 各票 docs 文本，与 W0-07 文件无关（本票不改测试）；`git status --short` 无 `godot/export/` 条目
- 验收 6：WARNING 条数 0（两步日志无 WARNING 行）；浏览器手开：待实机（清单已写进 web-smoke.md 待勾选）
- 坑（3 个，均已落进脚本/预设）：
  1. Godot 4.7 读 preset 要求 `include_filter` 键显式存在（缺省不给默认值，`--import` 即报 `Couldn't find section "preset.0" key "include_filter"`），在契约键清单外补了 `include_filter=""`。
  2. 本机无 pwsh 7，Windows PowerShell 5.1 把无 BOM UTF-8 当 ANSI 解析，脚本内中文字符串直接语法错——`export-web.ps1` 带 BOM 落盘（偏离"无 BOM"纪律一处，因验收 4 要求中文提示且 5.1 必需 BOM）；记录文件仍用 `[IO.File]::WriteAllText` 写无 BOM。
  3. `$ErrorActionPreference='Stop'` 下 `Write-Error` 抛异常吃掉后续 `exit 2/3/4`（实测 exit 变 1）——三条失败路径改用 `[Console]::Error.WriteLine` + 显式 exit。
