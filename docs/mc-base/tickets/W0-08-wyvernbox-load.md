# W0-08 Wyvernbox 拉取与可加载（试改一天，只到"能加载"）
> 依赖：W0-01 · 预估 0.5 d（+ 架构师 / W3 前的 1 天试改另排）· 上游：m1-w0-plan.md §5、existing-solutions-research §1.3 / §3 S7、spec-v0.1 §4 HUD 行（S-15："可加载"≠"可改皮肤"）· 对应验收 A12

## 目标
把 Wyvernbox（MIT，纯 GDScript，资产库 1919，v1.3.14）拉进 `godot/addons/wyvernbox/`，用 headless 脚本证明在 4.7.2 下**全部脚本可编译加载、零脚本错误**，并把"它如何建模库存 / 哪里要改绑到 `McInventory`"的事实写进冒烟记录。不做改皮肤、不做改绑、不启用编辑器插件。

## 契约
1. 拉取（`curl.exe -k -L --fail -o godot/.cache/wyvernbox.zip <URL>`，URL 按序探测，取第一个 HTTP 200）：
   - ① `https://github.com/don-tnowe/godot-wyvernbox-inventory/archive/refs/tags/v1.3.14.zip`
   - ② `https://github.com/don-tnowe/godot-wyvernbox-inventory/archive/refs/tags/1.3.14.zip`
   - ③ `https://github.com/don-tnowe/godot-wyvernbox-inventory/archive/refs/heads/main.zip`（其次 `master.zip`）
   - ④ `https://godotengine.org/asset-library/api/asset/1919/download`（资产库直链，内容 = 作者上传的包）
   探测命令：`curl.exe -k -L -s -o NUL -w "%{http_code}" --max-time 40 <URL>`；记录命中的 URL 与 zip 字节数。
2. 安装：`tar.exe -xf godot/.cache/wyvernbox.zip -C godot/.cache`；把解压根目录（预期 `godot-wyvernbox-inventory-1.3.14/`，以实际为准）下的 `addons/wyvernbox/` **原样**复制到 `godot/addons/wyvernbox/`（含其 LICENSE / README；不含 demo / .github / .gitignore）；若 zip 根直接就是 `addons/wyvernbox/`（资产库包），同样只复制该目录。
3. `godot/tools/vendor.json` 追加：`"wyvernbox": {"tag": "<命中标签或 main@日期>", "url": "<命中 URL>", "sha1": "<zip sha1>", "dest": "godot/addons/wyvernbox", "license": "MIT", "asset_library_id": 1919, "files": <.gd 数>, "bytes": <目录总字节>}`。
4. `godot/tools/check_addon_loads.gd`（`extends SceneTree`，五要素头）：用户参数 `-- <res://目录>`（默认 `res://addons/wyvernbox`）；`DirAccess` 递归收集 `*.gd`（跳过以 `.` 开头目录）；先对每个脚本 `load(path)`：null → 记失败；非 null → `var err: Script = s.reload()`，`err != OK` → 记失败（`reload` 会把解析 / 编译错误打到日志）；全部跑完打印 `LOADED <n> FAILED <m>` 与每个失败路径；`quit(0 若 m == 0 否则 1)`。
5. `.scratch/mc-engine/wyvernbox-smoke.md`（write 直写）：① 来源（URL / 标签 / zip sha1 / 字节）；② 目录事实：`.gd` 文件数、总字节、`class_name` 清单（`Select-String -Path godot/addons/wyvernbox -Pattern '^class_name'` 去重）及每个的行数；③ 加载结果：`LOADED / FAILED` 行 + 日志中 `SCRIPT ERROR` / `Parse Error` 条数（期望 0）；④ **S-15 改绑要点（只写事实，不写设计）**：库存模型类（Wyvernbox 自带的 inventory 类）与 `McInventory`（`RefCounted` 槽位数组 + `changed` 信号）的形状差异三条、网格控件到库存模型的引用点（grep 结果）、拖拽是否用 Control 原生 `_get_drag_data / _can_drop_data / _drop_data`、是否有 `FileAccess` 自动存档 / 编辑器专用代码；⑤ 阻塞与未决。

## 验收
1. `Test-Path godot/addons/wyvernbox/plugin.cfg` 或目录内存在 ≥ 20 个 `.gd`；`git status --short` 显示 `godot/addons/wyvernbox/` 为新增（**提交**，MIT 保留 LICENSE）。
2. `E:\godot\4.7.2-stable\Godot_v4.7.2-stable_win64_console.exe --headless --path godot --import` → exit 0（把 wyvernbox 的 `class_name` 写进类缓存，否则下一步会假失败）。
3. `... --headless --path godot --log-file godot/test-results/addon-check.log -s res://tools/check_addon_loads.gd -- res://addons/wyvernbox` → 末尾 `LOADED N FAILED 0`，exit 0；`Select-String -Path godot/test-results/addon-check.log -Pattern 'SCRIPT ERROR|Parse Error'` → 零命中。
4. 反向自证：对 `-- res://addons/gut` 跑同一脚本（GUT 含 `@tool` 编辑器脚本），记录 `LOADED / FAILED`，不要求 0 失败但必须诚实写入冒烟记录（GUT 的 cmdln 用例已在 W0-01 证明可用，此步只校准脚本本身）。
5. `npm test` 全绿（T2 不扫 addons；模块头质量门禁不扫 addons）；`project.godot` 的 `editor_plugins` 仍只有 gut。
6. `.scratch/mc-engine/wyvernbox-smoke.md` 五段齐全；票尾 `## 实测记录`：命中 URL、下载耗时、`LOADED / FAILED`、GUT 对照结果。

## 不要做
- 不改 `addons/wyvernbox/` 内任何文件（改皮肤 / 改绑是 W3 前的 1 天试改票，由架构师另开）；不启用其编辑器插件；不把 demo 场景复制进来。
- 不做 Inventory Example / Voxly-Core / Beehave（不在 W0）；不拉 gdUnit4（除非 W0-01 已判定 fallback）。
- 不在 `packs/` 或 `mc_engine/` 里写任何引用 wyvernbox 的代码（T2 没扫 addons 是因为它是第三方，不是许可）。

## 提示
- GitHub 本机只能 `curl.exe -k -L`（≈ 60 KB/s）；tag 命名不确定，所以按 ①→④ 探测，第一个 200 即用；zip 根目录名以 `tar.exe -tf godot/.cache/wyvernbox.zip | Select-Object -First 3` 看实际为准。
- `Script.reload()` 对有 `@tool` 的脚本不会执行工具代码（只编译），安全；但它依赖类缓存——**必须先 `--import`**，新引入的 `class_name` 才可见。
- Godot 的脚本错误走 stderr，headless 下看不见就会被漏掉，所以用 `--log-file <绝对路径>` 落盘再 `Select-String`；pwsh 里不要用 `2>` 重定向到文件再读（编码不稳）。
- Wyvernbox README 自述支持 Godot 4.x，但 4.7.2 兼容未实证（S-15 / SP-1 子项）——本票就是那次实证；失败也是结论，如实写，不修源码硬过。
- Windows：日志 / md 用 write 或 `[IO.File]::WriteAllText` 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（2026-12-03 完成）
- 命中 URL：按序探测 ①`tags/v1.3.14.zip` 404、②`tags/1.3.14.zip` 404、③`heads/main.zip` 404、③备`heads/master.zip` **200**、④资产库 `asset/1919/download` 404 → 用 master 快照（zip 内文件时间 2026-01-28，仓库无 v1.3.14 tag）；vendor.json 记 `master@2026-12-03`，sha1 `F2F53F278CB64111EEBC99E68BBB2E761AAF8C26`，zip 260661 字节，下载耗时 7.2 s。
- 安装：`godot/addons/wyvernbox/` 38 个 .gd、248730 字节，含 LICENSE.md；无 plugin.cfg（验收 1 走 ≥20 .gd 分支，38 ✅；`git status --short` 显示 `?? godot/addons/wyvernbox/`）。
- 验收 2：`--import` exit 0，wyvernbox class_name 全部进类缓存。
- 验收 3：`check_addon_loads.gd -- res://addons/wyvernbox` → **LOADED 37 FAILED 1，exit 1**（未达 FAILED 0）。唯一失败 `editor/inspector_plugin_item_type.gd`：4.7.2 将"match 无 default 分支 → 非所有路径有返回值"从 warning 升为 Parse Error（项目无 gdscript warning 配置，引擎级行为）。按"不修源码、失败也是结论"未改：运行时 37 个脚本全绿，仅编辑器 inspector 脚本红。日志 `SCRIPT ERROR|Parse Error` 命中 3 行（同一错误 load+reload 各报一次）。
- 验收 4（GUT 对照）：`-- res://addons/gut` → LOADED 79 FAILED 7，7 个失败全是 reload ERR_LOCKED（"Cannot reload script while instances exist"，@tool 脚本 load 时自实例化；`load()` 本身全成功）——证明脚本 reload 步骤对自实例化脚本会假失败，作校准基准写入冒烟记录。
- 验收 5：`npm test` → tests 3429 / pass 3424 / fail **2**（同一用例计两次）：`规范(§1.13) 现仓 docs/ 全扫绿`——命中 `docs/mc-base/tickets/W0-01-skeleton-gut-headless.md:103` 黑话「断言失败」，为 W0-01 存量文件、本票未触碰，与 W0-08 改动无关（T2/头门禁不扫 addons）；`project.godot` `editor_plugins.enabled` 仍只有 `res://addons/gut/plugin.cfg`。
- 验收 6：`.scratch/mc-engine/wyvernbox-smoke.md` 五段齐全（来源 / 目录事实 / 加载结果 / S-15 改绑要点 / 阻塞与未决）；`godot/tools/vendor.json` 已追加 wyvernbox 条目；`godot/tools/check_addon_loads.gd` 新增。
- 未决：A12 差 1 个编辑器脚本（修复点一行：`_parse_property` 的 match 补 `default: return false`），留给 W3 试改票决定。未 git 提交。
