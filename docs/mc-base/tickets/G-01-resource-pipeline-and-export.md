# G-01 资源管线与导出规范化（Godot 规范审查 · 第一批）
> 依赖：无 · 预估 0.5 d · 实现者 resource-pipeline-a（glm-5.3-flash）· 上游：PO「新里程：基于 godot-ai 做规范 review 与优化」· 审查记录：`docs/godot-reset/godot-conventions-audit.md`

## 背景事实（lead 已实测，2026-12-09）
- `godot/` 下资源 2425 个（.tscn/.tres/.gdshader/.png，不含 addons/raw），**2103 个没有任何引用**（按 res:// 路径与文件名在全部 gd/tscn/tres/json/gdshader/js/mjs 里检索）。绝大多数是 `packs/vanilla/textures/` 下从原版 jar 整包拷入的贴图：`block/` 1029、`item/` 593、`gui/sprites/**` 数百。
- 运行时真正用到的：`textures/atlas/block_atlas.png`（1）、`textures/entity/**`（≈45，gd 里显式路径）、`textures/gui/container/*.png`（3）+ `textures/gui/sprites/hud/**`（≈13）、`textures/item/<id>.png` 与 `textures/block/<name>.png`（**动态**：`bake-vanilla-blocks.mjs` 把 `def.icon = res://packs/vanilla/textures/{item|block}/<name>.png` 写进 `packs/vanilla/blocks/*.json` / items 表，运行时按 id 拼；`tests/unit/test_vanilla_pack.gd:194` 用 `load()` 断言图标可加载）。
- Godot 对全部 2251 张 png 生成了 `.import` 与 `.godot/imported/*.ctex`（4.8 MB / 4694 文件），`export_filter="all_resources"` 会把它们全部打进 Web 包。
- 贴图导入参数：`block_atlas.png.import` 是 `compress/mode=0`（无损）、`mipmaps/generate=false`、`detect_3d/compress_to=0`（显式关闭）；**其余全部是 `detect_3d/compress_to=1`（Detect 3D）**。此前只在命令行跑不触发；PO 现在用编辑器运行游戏 → 实体贴图首次用于 3D 时编辑器会自动改成显存压缩 + 生成 mipmap（像素风变糊；Web/Compatibility 下还涉及 ETC2/ASTC 支持开关）。
- Web 导出预设 `exclude_filter` 是接入 godot-ai 之前写的：未排除 `addons/godot_ai/*`（插件 339 文件；其 `export/mcp_export_plugin.gd` 只在导出时摘掉 `_mcp_game_helper` autoload，并明确建议在预设里排除整个插件目录），也未排除 `tools/` 下的调试探针（perf_probe / hud_shot / look_probe / *_compare / facts_* / bench_* / bridge_fixture / model_shot / atlas_probe / terrain_stats / js_bridge_proto / check_addon_loads）。`tools/pages/*`（bench_web / bridge_check）是 Web 实机验收页，**必须保留**。上次导出产物 `index.pck` = 3.48 MB（2026-12-04，接入插件前）。

## 契约
### ① 新脚本 `godot/tools/prune-vanilla-textures.mjs`（纯 Node，无依赖）
1. 引用集来源（全部文本源）：`godot/mc_engine/**`、`godot/packs/**`（排除 `packs/vanilla/raw/`）、`godot/app/**`、`godot/tools/**`、`godot/tests/**`、`godot/addons/wyvernbox*/**`（排除 `addons/godot_ai`、`addons/gut`）中的 `.gd .tscn .tres .json .gdshader .js .mjs .cfg`。
2. **目录级保留**：任何字符串字面量里出现形如 `textures/<sub>/<...>/<dir>/%` 的路径模板（按 `%` 截断的目录），该目录下全部文件视为被引用。实现：正则 `res://packs/[a-z]+/textures/([A-Za-z0-9_/]+)/` 出现处，若该路径后紧跟 `%`、`"` 之前的最后一段是目录且原句含格式化占位（`%s`、`%d`、`${`），把该目录整体加入引用。先把检出的模板目录打印出来再动手。
3. 删除范围：仅 `godot/packs/vanilla/textures/**` 下（**不含 `atlas/`**）同时满足「png 未被引用」的 `x.png`、`x.png.import`、`x.png.mcmeta`。`.uid` 若存在同名也删。**其它目录一律不动。**
4. 对保留下来的每个 `*.png.import`：把 `detect_3d/compress_to=` 行写成 `0`、`mipmaps/generate=false`、`compress/mode=0`（无损）——全部是像素风；不改其它参数。
5. `--dry-run`（默认）：只打印统计（各类删除数、保留数、模板目录清单、被改写的 import 数）与删除清单（前 50 条）；`--apply` 才落盘。幂等：第二次运行 0 改动。
6. 头注释五要素 + 用法；LF / 无 BOM / 结尾换行。package.json 加脚本 `"prune:textures": "node godot/tools/prune-vanilla-textures.mjs --dry-run"` 与 `"prune:textures:apply"`；`import-vanilla.mjs` 头注释加一句「整包拷入后运行 npm run prune:textures:apply」。

### ② 导出预设 `godot/export_presets.cfg`
- `exclude_filter` 改为（逗号分隔，保持原有条目）追加：`addons/godot_ai/*`、`tools/*.mjs`（已有）、`tools/*.gd`、`tools/*.tscn`、`tools/*.uid`、`tools/molang*`、`tools/vendor.json`、`docs/*`、`*.md`，并且**必须**把 `tools/pages/` 从排除里保住：Godot 的 exclude_filter 不支持否定，所以不要用 `tools/*` 整体排除——逐个列出 `tools/` 顶层文件模式（见「背景事实」清单），`tools/pages/*` 不列。`.mjs` 类工具永远不该进包。
- 只改 `[preset.0]` 的 `exclude_filter` 一行；其它键不动。

### ③ 验证
1. `npm run prune:textures`（dry-run）输出贴进工单；确认模板目录清单覆盖 `textures/item` 与 `textures/block` 之外没有误伤（这两个目录因动态拼接会整目录保留——**这是预期**，它们内部未引用的文件靠 JSON 引用集判断：item 图标须被 items 表引用、block 图标须被 blocks 表引用才算保留）。
2. `--apply` 后：`npm run test:fast` 63/63；GUT `GUT_SELECT=test_vanilla_pack,test_hud_components,test_hud_touch_skin,test_biome_tint_mesher`（图标 load、HUD 皮肤贴图都在）全绿。
3. 用编辑器 MCP 让 Godot 重导入被改写参数的贴图：`filesystem_manage(op="reimport", paths=[...])`（分批 ≤ 200 条），或 `filesystem_manage(op="scan")` 后确认无 ERROR。
4. 导出：`powershell -File godot/tools/export-web.ps1`（编辑器开着也可以导；若因编辑器占用失败，报 lead）。记录新 `index.pck` 大小，对比 3.48 MB；用 `godot --headless --path godot --dump-extension-api` 不需要——**改为**检查包内清单：若导出日志不含 ERROR 且 pck 变小即通过。把大小写进工单。
5. `git status` 里 `.import` 的大批改动与删除是预期；`godot/project.godot` 若被改，`git checkout` 还原并报告。

## 不要做
- 不动 `packs/vanilla/textures/atlas/`、`packs/vanilla/raw/`、addons、引擎代码、测试代码。
- 不给 `textures/block` 整目录加 `.gdignore`（blocks 表的 `def.icon` 在运行时加载它）。
- 不 git 提交；不删 `.scratch` 已跟踪文件；禁止 `Get-Process Godot* | Stop-Process`（编辑器 pid 32308 是 PO 的，绝对不要动）；同一时刻只允许一个 GUT 实例。
- 文件保存：LF、无 BOM、结尾换行；**只用 edit/write 工具改文件，不用 shell 写文件**（lead 前一天因 shell 写文件清空过测试文件）。
- 每次 `read` ≤ 200 行。文档禁用黑话：守门（改「质量门禁」）、装具（改「夹具」）、对拍（改「比对」）、不落（改「不回填」）、钉死（改「锁定」）、护栏（改「保护」）、转绿（改「修复通过」）、在飞、欠账、立票、拆票、断言红、代改、红因。

## 实测记录（resource-pipeline-a，2026-12-09）

### raw 比对结论（lead 裁决 A 加强版）
- `packs/vanilla/raw/textures/block/`：1039 png + 49 mcmeta，与 `packs/vanilla/textures/block/` 逐文件 sha1 全部一致（唯一差异是 res:// 侧多出 Godot 的 `.import` 旁文件）。
- 因此把图集烘焙输入改指 raw：`bake-block-atlas.mjs` 的 `BLOCK_TEX` → `packs/vanilla/raw/textures/block`（头注释「输入」行、缺文件报错文案同步改）。管线变为 jar → raw（原料，.gdignore + gitignore）→ bake → res:// 只放运行时产物。

### 图集哈希前后（改指 raw 后重烘，三文件逐一 sha1 一致）
| 文件 | 前 = 后 |
| --- | --- |
| block_atlas.png（14252 B） | 683cc1b39bc67dc2fb1880fa57d1691b0e4a0141 |
| block_atlas.json（10148 B） | f9f284e7e6615ff84012f28773bf73abf40c190c |
| block_tints.json（705 B） | 405663859c4de0b8f711b38b0b71bb55606983ca |
- `node godot/tools/bake-block-atlas.mjs --verify` → verify OK，exit 0。

### 契约 ① prune（`node godot/tools/prune-vanilla-textures.mjs --apply`）
```
[prune] 文本源: 9643 个；引用集: 115 条；模板目录: 2 个
[prune] 模板目录清单（检出 %s/${ 占位的目录）:
  textures/block（按 JSON 引用集逐文件判断）  <- tools/bake-vanilla-blocks.mjs:192
  textures/item（按 JSON 引用集逐文件判断）  <- tools/bake-vanilla-blocks.mjs:198, tests/unit/test_vanilla_pack.gd:194
[prune] 范围内 png: 2232；保留 114；删除 png 2118
[prune] 保留分布: block=9, entity/**=45, gui/container=3, gui/sprites/container/furnace=2, gui/sprites/hud/**=12, item=45
[prune] 删除文件总数: 4324（.png=2118, .png.import=2118, .mcmeta=88）
[prune] import 参数改写: 114 个
```
- 模板目录只检出 item 与 block，没有误伤。第二次 `--apply`：删除 0、改写 0（幂等）。
- 改写后经编辑器 MCP `filesystem_manage(op="scan")` + `reimport`（114 条，一批）全部 import_status=true、0 error；复核 115 个 `.png.import` 三个参数全部到位。

### 契约 ② 导出预设
- `[preset.0].exclude_filter` 新增：`addons/godot_ai/*`、`tools/*.gd`、`tools/*.tscn`、`tools/*.uid`、`tools/molang*`、`tools/vendor.json`、`docs/*`、`*.md`，并逐个列出 `tools/` 顶层探针（atlas_probe / hostile_compare / look_probe / model_shot / passive_compare / perf_probe 等）；`tools/pages/` 未列入。其它键未动。

### 契约 ③ 验证
- GUT `GUT_SELECT=test_vanilla_pack,test_hud_components,test_hud_touch_skin,test_biome_tint_mesher`：全绿（22.4 s，pass 1 / fail 0）。
- `npm run test:fast`：62/63。唯一失败 `t1-api-registry.test.js:79`「[autoload] 应恰 1 项，实际 2 项」——`project.godot` 里已有 `_mcp_game_helper`（godot_ai 插件注册的 autoload），该文件相对 HEAD 无 diff，属接入插件前的测试预期未更新，与本票改动无关；`project.godot` 未被本票改动，无需还原。
- 导出 `powershell -File godot/tools/export-web.ps1`：exit 0，日志无 ERROR，编辑器开着也能导。
- **新 `index.pck` = 6.12 MB（6,419,276 B，1287 个文件）**，对比基线 3.48 MB 变大。解析 pck 目录核对：`addons/godot_ai` 0 个文件、`tools/` 0 个文件、`packs/vanilla/textures/**` 仅 117 个文件 0.03 MB——两项排除与贴图裁剪都已生效。变大来自基线（12-04）之后新增、与本票无关的内容：`packs/vanilla/` 2.92 MB（`models/anim/*.json` 如 axolotl 0.87 MB、armadillo 0.32 MB、player 0.27 MB，recipes 0.21 MB，zh_cn.po 0.18 MB）、`.godot/imported` 1.96 MB、**`test-results/` ≈ 0.3 MB**（`godot/test-results/` 未跟踪且被 gitignore 的截图/探针输出，被 `all_resources` 打进包）。
- 待后续处理（未在本票范围）：`godot/test-results/` 建议加 `.gdignore` 或加入 exclude_filter；`models/anim/*.json` 体积可另行评估。

### 与工单不一致处
1. 工单 ③.1 说 item/block「整目录保留」，括注又说「内部按 JSON 引用集判断」——按后者实现（两目录逐文件按 items/blocks 表引用判断），其它模板目录才整目录保留。
2. 工单预期 pck 变小；实测变大，原因见上（基线之后新增的动画 JSON 与 test-results），排除项本身均已生效。
3. 按 lead 裁决额外改了 `bake-block-atlas.mjs`（输入改指 raw/），工单「只动列出的文件」因此多出这一个文件。
