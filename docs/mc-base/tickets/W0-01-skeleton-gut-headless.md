# W0-01 骨架 + GUT 跑通 + headless 包装
> 依赖：无 · 预估 1.0 d · 上游：m1-w0-plan.md §1 / §2.1 / §2.2 · 对应验收 A1 A2 A3

## 目标
建 `godot/` 工程骨架（目录、project.godot、.gitignore、零包启动壳、4 个 autoload 空壳），装 GUT 9.7.1 并 headless 跑通一个用例，写 Node 包装让 `npm test` 能调 Godot。两项事实由本票实测落档：GUT 退出码是否反映失败；`class_name McX` 与同名 autoload 在 4.7.2 是否可用。

## 契约
1. 目录（空目录放 `.gdkeep`）：`godot/{app,mc_engine/public,mc_engine/internal,packs/vanilla,packs/trial,tests/gate,tests/unit,tools}`；`godot/addons/gut/`（第三方）。
2. `godot/project.godot`（精确到键；顺序如下；`;` 注释可保留）：
```
config_version=5
[application]
config/name="McEngine"
config/features=PackedStringArray("4.7")
run/main_scene="res://app/main.tscn"
[autoload]
; 完整目标序（W1+ 逐个加）：McEvents→McHooks→McClock→McBlocks→McItems→McRecipes→McEntities→McWorld→McSave→McHUD→McAudio→McInput→McPacks→McGame
McBlocks="*res://mc_engine/public/mc_blocks.gd"
McItems="*res://mc_engine/public/mc_items.gd"
McRecipes="*res://mc_engine/public/mc_recipes.gd"
McPacks="*res://mc_engine/public/mc_packs.gd"
[display]
window/size/viewport_width=1280
window/size/viewport_height=720
window/stretch/mode="canvas_items"
window/stretch/aspect="expand"
window/stretch/scale_mode="integer"
[editor]
export/convert_text_resources_to_binary=true
[editor_plugins]
enabled=PackedStringArray("res://addons/gut/plugin.cfg")
[input]
; 13 个动作，键名 mc_<action>；键盘模板（physical_keycode 改码值）：
mc_forward={
"deadzone": 0.2,
"events": [Object(InputEventKey,"resource_local_to_scene":false,"resource_name":"","device":-1,"window_id":0,"alt_pressed":false,"shift_pressed":false,"ctrl_pressed":false,"meta_pressed":false,"pressed":false,"keycode":0,"physical_keycode":87,"key_label":0,"unicode":0,"location":0,"echo":false,"script":null)
]
}
; 鼠标模板（button_index 1=左 2=右）：
; Object(InputEventMouseButton,"resource_local_to_scene":false,"resource_name":"","device":-1,"window_id":0,"alt_pressed":false,"shift_pressed":false,"ctrl_pressed":false,"meta_pressed":false,"button_mask":0,"position":Vector2(0, 0),"global_position":Vector2(0, 0),"factor":1.0,"button_index":1,"canceled":false,"pressed":false,"double_click":false,"script":null)
[physics]
common/physics_ticks_per_second=60
common/max_physics_steps_per_frame=8
[rendering]
renderer/rendering_method="gl_compatibility"
renderer/rendering_method.mobile="gl_compatibility"
textures/canvas_textures/default_texture_filter=0
```
   动作表：mc_forward 87(W) · mc_back 83 · mc_left 65 · mc_right 68 · mc_jump 32(Space) · mc_sneak 4194325(Shift) · mc_sprint 4194326(Ctrl) · mc_attack 左键 · mc_use 右键 · mc_inventory 69(E) · mc_drop 81(Q) · mc_pause 4194305(Esc) · mc_debug 4194334(F3)。
3. 仓库根 `.gitignore` 追加（带 `# Godot/McEngine W0` 注释）：`godot/.godot/` `godot/test-results/` `godot/.cache/` `godot/export/` `godot/*.zip` `godot/packs/vanilla/raw/`。
4. `godot/app/main.gd`（五要素头，见 plan §1.4）`extends Node`，`_ready()` 打印 `McEngine W0 boot ok; packs=`, `McPacks.list()`；`godot/app/main.tscn`：`[gd_scene load_steps=2 format=3]` + `[ext_resource type="Script" path="res://app/main.gd" id="1"]` + `[node name="Main" type="Node"]` + `script = ExtResource("1")`。
5. autoload 空壳 `godot/mc_engine/public/mc_{blocks,items,recipes,packs}.gd`：五要素头 + `class_name McXxx` + `extends Node`；仅 `mc_packs.gd` 给 `func list() -> Array[StringName]: return [] as Array[StringName]`（其余成员 W0-05 实现，头注释 interface 行写"契约见 engine-api §3.2 / §3.12"）。
6. GUT：`curl.exe -k -L --fail -o godot/.cache/gut-9.7.1.zip https://github.com/bitwes/Gut/archive/refs/tags/v9.7.1.zip` → `tar.exe -xf godot/.cache/gut-9.7.1.zip -C godot/.cache` → 复制 `godot/.cache/Gut-9.7.1/addons/gut` → `godot/addons/gut`（整目录，含 plugin.cfg / gut_cmdln.gd / gui / images）；写 `godot/tools/vendor.json`：`{"gut":{"tag":"v9.7.1","url":"<上述>","sha1":"<zip sha1>","dest":"godot/addons/gut","license":"MIT"}}`。
7. `godot/.gutconfig.json`：`{"dirs":["res://tests"],"include_subdirs":true,"prefix":"test_","suffix":".gd","log_level":1}`；`godot/tests/unit/test_smoke.gd`：`extends GutTest` + `func test_passes() -> void: assert_true(true, "GUT 在 4.7.2 跑通")`（带五要素头）。
8. `test/mc-engine/godot-headless.test.js`（`'use strict'`，`node:test` / `node:assert` / `node:child_process` / `node:fs` / `node:path`，头注释照 test/conventions.test.js）：
```js
const GODOT = process.env.GODOT_BIN || 'E:\\godot\\4.7.2-stable\\Godot_v4.7.2-stable_win64_console.exe';
const GODOT_DIR = path.join(ROOT, 'godot');   const XML = path.join(GODOT_DIR, 'test-results', 'junit.xml');
// skip 条件：!fs.existsSync(GODOT) → t.skip('GODOT_BIN 缺失')
// ① cache = GODOT_DIR/.godot/global_script_class_cache.cfg 不存在或 mtime < 最新 godot/**/*.gd → 先 spawnSync(godot, ['--headless','--path',GODOT_DIR,'--import'], {stdio:'inherit'})
// 2) spawnSync(godot, ['--headless','--path',GODOT_DIR,'-s','res://addons/gut/gut_cmdln.gd','-gdir=res://tests','-ginclude_subdirs','-gexit',`-gjunit_xml_file=${XML}`], {stdio:'inherit', timeout:180000})
// ③ status !== 0 → assert.fail(`godot exit ${status}`)；④ 读 XML 统计 <testcase <failure <error <skipped 个数，failures+errors>0 → assert.fail 并打印用例名
// ⑤ 写 GODOT_DIR/test-results/summary.json {tests,failures,errors,skipped,exit_code,date}
```

## 验收（按序，全部在本机执行）
1. `Test-Path godot/addons/gut/gut_cmdln.gd` → True；`Select-String -Path godot/addons/gut/plugin.cfg -Pattern version` → 含 9.7.1。
2. `E:\godot\4.7.2-stable\Godot_v4.7.2-stable_win64_console.exe --headless --path godot --import` → exit 0；再 `... --headless --path godot --quit` → exit 0，输出含 `McEngine W0 boot ok; packs=[]`，`Select-String 'ERROR'` 零命中（A1）。
3. `node --test test/mc-engine/godot-headless.test.js` → `# pass 1`；`godot/test-results/junit.xml` 存在且 tests ≥ 1 failures = 0（A2）。
4. `$env:GODOT_BIN='C:\nope.exe'; node --test test/mc-engine/godot-headless.test.js` → `# skipped 1`，exit 0；`Remove-Item Env:GODOT_BIN`（A3）。
5. 退出码实测：临时加 `godot/tests/unit/test_red.gd`（`assert_true(false)`）→ 跑 3 的命令必须 fail；记录是"exit ≠ 0"还是"靠 junit 判红"；删掉该文件后再次 pass。
6. 同名 autoload 实测：若 2 / 3 的日志出现 `hides an autoload` / `non-static` / `Identifier "McPacks" not found` → 删除 4 个空壳里的 `class_name` 行（登记表以 path 为锚），复跑 2–5 绿，并记录。
7. `npm test` 全绿（旧测试不受影响）；`git status --short` 不出现 `.godot/`、`.cache/`、`test-results/`。
8. 票尾 `## 实测记录`：GUT 版本、退出码口径、同名 autoload 结论、`--import` 是否必要、GUT 全程秒数。

## 不要做
- 不实现任何注册 / 配方逻辑（W0-05）；不建 vanilla manifest；不拉 jar / minecraft-data；不写 T1–T4 测试文件（W0-02）。
- 不手写或提交 `.godot/` 下任何文件；不用 gdUnit4（除非 GUT 按提示顺序两路都不过）；不改 `package.json`。
- 不给 autoload 加 `@tool`；不用空格缩进。

## 提示
- GUT 9.7.1 对照表最高列 4.7.1，4.7.2 未显式列出（事实 9a）。不过的顺序：① 换 `https://github.com/bitwes/Gut/archive/refs/heads/godot_4_7.zip`；② gdUnit4 v6.2.0 `https://github.com/MikeSchulze/gdUnit4/archive/refs/tags/v6.2.0.zip`（命令行 `addons/gdUnit4/bin/GdUnitCmdTool.gd`，报告 `res://reports`）。两路都不过 = 当天上报，不带病继续。
- zip 根目录名以实际解压为准（预期 `Gut-9.7.1/`）；`tar.exe` = bsdtar 3.8.9 可直接解 zip；`curl.exe` 必须带 `.exe`（PowerShell 的 `curl` 是 Invoke-WebRequest 别名）、`-k` 跳过证书、`-L` 跟随重定向；GitHub ≈ 60 KB/s，1.1 MB 约 20 s。
- headless 坑：新增 / 改名 `class_name` 后不跑 `--import` 会 `Identifier not found`——包装里已按 mtime 自动处理；`.gutconfig.json` 会被 GUT 自动读取，CLI 参数优先。GUT 用法：测试文件 `test_*.gd`、`extends GutTest`、每 `test_` 方法独立运行、不需要场景；`-gexit` 跑完退出；`-gjunit_xml_file` 给绝对路径最稳。
- Windows：日志用 write / edit 直写，禁 `| Out-File`（GBK 混编）；提交消息避免 `~` `#` em-dash；`res://` = `godot/`。
- GDScript 4.7：tab 缩进、typed、`&"x"` StringName 字面量、`Array[StringName]` 返回要 `as Array[StringName]` 或 `var a: Array[StringName] = []`。

## 实测记录
- GUT 版本：9.7.1（tag zip，sha1 `685C78DEA5A6106A9AC011E0F96169F645943C7A`），在 4.7.2 headless 一次跑通，未走 fallback ①②。
- 退出码口径：**exit ≠ 0 反映失败**。加 `test_red.gd`（assert_true(false)）→ `node --test …godot-headless.test.js` 报 `godot exit 1` 判红；删后复跑 `# pass 1` exit 0。junit 判定保留为双保险。
- 同名 autoload：**class_name McX + 同名 autoload 在 4.7.2 不可用**。`--import` 即报 `Class "McBlocks" hides an autoload singleton.` ×4（附连坐 `Cannot call non-static function "list()" on the class "McPacks"`）；已删 4 个空壳的 `class_name` 行，复跑 `--import`/`--quit`/GUT 全绿。
- `--import` 是否必要：必要（新增 class_name / 首跑建 `global_script_class_cache.cfg`）；包装已按 mtime 自动触发。本票删 class_name 后缓存失效方向不触发该坑。
- GUT 全程秒数：headless 全程 ≈ 2.6 s（import+quit 合计）；GUT 单跑 ≈ 0.5 s；Node 包装一轮 ≈ 1.2 s。
- 坑 1：`-gjunit_xml_file` 目标目录不存在 → GUT 报 `[GUT ERROR] Could not create export file` 但 **exit 仍 0**（又一理由以 junit 为准）；包装已先 mkdir `godot/test-results/`。
- 坑 2（非本票引入）：验收 7 `npm test` 3400 pass / 1 fail / 1 skip，唯一红 = `conventions.test.js` §1.13 黑话质量门禁扫 `docs/mc-base/`（m1-w0-plan.md 与 W0-02/06/08 票文件命中"质量门禁/夹具"等，豁免快照不含新文件）。本票未新增/改 docs；按纪律不碰 docs 与旧测试，留架构师处置。`git status --short` 无 `.godot/`、`.cache/`、`test-results/` 泄漏（check-ignore 三路径均命中）。

**W0-01b 门面改造（2026-12-03）**
- lead 裁决改单一门面 autoload：Godot 4.7.2 不允许 class_name McX 与同名 autoload 并存（见上"同名 autoload"条）。
- 改动点：4 个空壳恢复 class_name（McBlocks/McItems/McRecipes/McPacks，均不再注册 autoload，保留 packs 的 list()）；新增 godot/mc_engine/public/mc.gd（无 class_name，extends Node，五要素头；按序 new/add_child：blocks→items→recipes→packs，属性同名暴露；ersion() 返回 "0.1.2"；_exit_tree() 按创建序数组逆序 queue_free；其余 10 个服务仅留"W1+ 逐个加"注释）；project.godot [autoload] 仅剩一行 Mc="*res://mc_engine/public/mc.gd"；main.gd 打印改 Mc.packs.list() + Mc.version()。
- 复跑结果：--import exit 0，无 hides an autoload；--quit exit 0，输出 McEngine W0 boot ok; packs=[] api=0.1.2，Select-String 'ERROR' 零命中；
ode --test test/mc-engine/godot-headless.test.js pass 1。
-
pm test：仅 §1.13 黑话门禁红（docs/mc-base/m1-w0-plan.md:147「断言失败」，豁免快照不含新文件；本票未改 docs，按纪律只报告）。
- Mc.version() = "0.1.2"。
