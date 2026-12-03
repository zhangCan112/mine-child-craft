# W0 计划：McEngine 工程骨架与基础设施

> 日期 2026-12-03 · 作者 架构师（5.4）· 实现者 glm-5.3-flash · 依据 spec-v0.1 §10.1 W0 行 / §9.3 / §11、engine-api-v0.1 §0 / §1 / §6、existing-solutions-research §2 / §3、godot-facts-verification 8 条结论
> **目标**：一周内让 McEngine 有"可运行的空壳 + 会变红的门禁"：Godot 4.7.2 工程落 `godot/`（与旧 `js/` 并存、互不引用）；GUT headless 跑通并被 `npm test` 包装；T1–T4 质量门禁可执行且红自证过；原版 jar / minecraft-data 资产可拉可读（只拷贝不解析语义）；最小 TrialPack（1 方块 + 1 配方）经公开 API 加载 / 卸载；SP-1 桌面 headless 代理基准 ≥ 180 区段/s；Web 导出链路冒烟；Wyvernbox 可加载。
> **验收总览**：§0 共 12 条，全部可机械判定，仅 A11 浏览器手开、A10 iPad 正式判定标注"实机"。

## 0. W0 验收清单（可机械判定）
| # | 验收项 | 判定命令 → 期望 | 票 |
|---|---|---|---|
| A1 | 工程可开可跑 | `godot --headless --path godot --quit` → exit 0，日志零 `ERROR` / `SCRIPT ERROR` | 01 |
| A2 | GUT headless 跑通 | `node --test test/mc-engine/godot-headless.test.js` → pass；`godot/test-results/junit.xml` tests ≥ 1、failures = 0 | 01 |
| A3 | 质量门禁纳入 npm test | `npm test` 全绿；`GODOT_BIN` 指向不存在路径 → 该用例 skip 不红 | 01/02 |
| A4 | T1 登记表复算 | N = 28 ≤ 32、M = 176 ≤ 180、D = 53 ≤ 56；`api_registry.json` 与 API §0 Markdown 表逐行同步 | 02 |
| A5 | T2 禁内部引用 | `packs/**`、`tests/gate/**` 零命中；往 `packs/trial` 塞一行 `PhysicsServer3D` → 红，还原后绿 | 02/05 |
| A6 | T3 零包无数值 | `mc_engine/**` 字面量全在白名单；塞 `var j := 0.42` → 红并提示 `jump_velocity 应经 rule`，还原后绿 | 02 |
| A7 | jar 可解可读 | `node godot/tools/import-vanilla.mjs --verify` → exit 0；计数 1097 / 3289 / 1385 / 1732 / 1370 / 1237 / 562；zh_cn sha1 一致 | 03 |
| A8 | minecraft-data 到位 | `node godot/tools/fetch-minecraft-data.mjs --verify` → 12/12 sha1 一致 exit 0 | 04 |
| A9 | TrialPack T4 绿 | 结构测试 pass + GUT `test_t4_trial_pack.gd`：load → has → match → unload 回滚 → 再 load | 05 |
| A10 | SP-1 代理基准 | `bench_meshing.gd` 桌面 headless `sections_per_s ≥ 180`；iPad 实测留 W1（实机）；步高事实落档 | 06 |
| A11 | Web 导出冒烟 | `pwsh godot/tools/export-web.ps1` → exit 0，四个产物存在、体积写入 web-smoke.md；浏览器打开一次（实机，截图） | 07 |
| A12 | Wyvernbox 可加载 | `check_addon_loads.gd` → 全部 `.gd` load 非 null、日志零 `SCRIPT ERROR`；S-15 改绑要点写入 smoke.md | 08 |
> 本机已核事实（2026-12-03）：Godot 控制台版存在；`E:\mc-assets\1.21.4\client-1.21.4.jar` 28,335,587 B；`tar.exe` = bsdtar 3.8.9（可读 zip）；GUT `v9.7.1` tag、gdUnit4 `v6.2.0` tag、unpkg `minecraft-data@3.117.0` 三个 URL 经 `curl.exe -k -L` 均返回 200；Node v24.13.0。

## 1. 工程骨架
### 1.1 目录树（`res://` = `godot/`；每个目录一句"放什么 / 谁可引用"）
```
E:\my-craft-demo-godot-reset\
├─ package.json                       scripts 不改：node --test 自动发现 test/**/*.test.js
├─ test/mc-engine/*.test.js           Node 侧质量门禁（T1/T2/T3/T4-结构/模块头）+ godot-headless 包装；风格照 test/conventions.test.js
└─ godot/                             Godot 4.7.2 工程
   ├─ project.godot · export_presets.cfg · .gutconfig.json · api_registry.json
   ├─ app/main.tscn + main.gd         第三层宿主 = 零包启动壳（W0 只打印版本与 McPacks.list()）；app 只许引用 public/ 与 packs/
   ├─ mc_engine/public/               class_name Mc*（28 类，一文件一类 mc_<snake>.gd）+ hud/*_base.tscn + VERTEX_CONTRACT.md —— packs/app/tests/gate 唯一可引用目录
   ├─ mc_engine/internal/             无 class_name、只靠 preload（极少数 _Mc 前缀）；区块存储 / 网格化 / 光照 BFS / 流体 / 序列化 / 帧预算 —— 只有 public/ 与 tests/unit 可 preload
   ├─ packs/vanilla/                  第 0 号包：manifest.json（W1 起有 data 才建）+ raw/（导入器产物，.gdignore）+ raw-manifest.json（提交）
   ├─ packs/trial/                    最小试验包（1 方块 + 1 配方）—— 只许引用 public/
   ├─ addons/gut/                     GUT 9.7.1（v9.7.1 tag）；addons/wyvernbox/（W0-08）—— 第三方原样，不改
   ├─ tests/gate/                     T1–T7 黑盒门禁 test_t*.gd（extends GutTest）—— 只许引用 public/，受 T2 全表
   ├─ tests/unit/                     引擎白盒单测 test_<module>.gd —— 可 preload internal/，不受 T2 内部引用禁令
   └─ tools/                          import-vanilla.mjs · fetch-minecraft-data.mjs · t2-patterns.json · t2-allow.json · t3_numbers.json · vendor.json · bench_meshing.gd · facts_character_body.gd · check_addon_loads.gd · export-web.ps1
```
### 1.2 project.godot 关键设置（只列 W0 真正需要的；其余以 `;` 注释留位，不写空节）
| 键 | 值 | 理由 |
|---|---|---|
| `rendering/renderer/rendering_method`（+ `.mobile`） | `"gl_compatibility"` | Web 固定 Compatibility（WebGL2） |
| `display/window/stretch/mode` · `aspect` · `scale_mode` | `"canvas_items"` · `"expand"` · `"integer"` | P-04；事实 #8：4.7 默认 canvas_items+expand，`integer` 须显式 |
| `display/window/size/viewport_width/height` | 1280 / 720 | 占位，SP-6 定稿 |
| `rendering/textures/canvas_textures/default_texture_filter` | 0（Nearest） | HUD 像素不插值 |
| `physics/common/physics_ticks_per_second` · `max_physics_steps_per_frame` | 60 · 8 | 原生 60 Hz；McClock 由 3 个物理帧 = 1 tick 派生 20 Hz；事实 #7 掉帧慢放不跳帧 |
| `input/mc_*` | 13 个动作初版：forward W · back S · left A · right D · jump Space · sneak Shift · sprint Ctrl · attack 左键 · use 右键 · inventory E · drop Q · pause Esc · debug F3（physical_keycode） | McInput 据此建语义层；Bedrock 触屏映射 W1-18 |
| `autoload` | W0 只 4 个：`McBlocks → McItems → McRecipes → McPacks`（注册表先于 McPacks，_setup 才有处登记） | 完整 14 个目标序以注释写在节首：McEvents → McHooks → McClock → McBlocks → McItems → McRecipes → McEntities → McWorld → McSave → McHUD → McAudio → McInput → McPacks → McGame |
| `editor_plugins/enabled` | `res://addons/gut/plugin.cfg` | 编辑器面板；headless 不依赖 |
| `editor/export/convert_text_resources_to_binary` | true | F10b 默认开，规格 §5.3 要求显式写出 |
### 1.3 .gitignore 追加（仓库根）
`godot/.godot/`（导入缓存 + global_script_class_cache）· `godot/test-results/` · `godot/.cache/`（下载 / 解压缓存）· `godot/export/` · `godot/*.zip` · `godot/packs/vanilla/raw/`（导入器产物，jar + 清单可重建）。`*.import` 文件**提交**。`raw/.gdignore` 让 Godot 文件系统跳过（只有 bake 产物才进 `res://`）。
### 1.4 模块头注释契约（conventions §1.7 五要素的 GDScript 版；`##` 文档注释 = 编辑器可见的类说明；质量门禁 = `test/mc-engine/module-header.test.js`）
```gdscript
## 模块名 — 层（public | internal | pack | app | test | tool）
## 职责：一句话（藏住什么；调用方只需知道什么）
## interface: 公开成员一行清单（方法 / 信号 / 属性）；internal 写 preload 契约
## 依赖: 文件与符号、加载序（autoload 序 / preload 序）
## 可测性: 零 Node·零 SceneTree·有单测 | 需 autoload/场景，GUT 夹具见 tests/unit/<x>
```
规则：每个 `.gd` 前 6 行必须含这 5 个标签行（标签精确匹配 `模块名|职责|interface|依赖|可测性`）；叙事 ≤ 15 行；注释中文；Godot 4.7 语法——typed（`var x: int`、`Array[StringName]`）、`StringName` 字面量 `&"ns:id"`、`@export var`、tab 缩进；`class_name McXxx` ↔ 文件 `mc_xxx.gd`（T1 / 模块头质量门禁执法）。

## 2. 测试基础设施
### 2.1 GUT 安装（票 W0-01；装后跑通为准，不过则 fallback gdUnit4）
- 来源：`curl.exe -k -L -o godot/.cache/gut-9.7.1.zip https://github.com/bitwes/Gut/archive/refs/tags/v9.7.1.zip`（已探测 200，≈ 1.1 MB ≈ 20 s）→ `tar.exe -xf` → 把 `Gut-9.7.1/addons/gut/` 原样复制到 `godot/addons/gut/`；`godot/tools/vendor.json` 记 `{name, tag, url, sha1, dest}`。
- 兼容口径（事实 9a）：README 对照表 9.7.1（godot_4_7 分支）→ 4.7.x，**4.7.2 未显式列出**。不过（解析错 / `gut_cmdln.gd` 崩 / 一跑就退出无报告）→ 依次试：① `refs/heads/godot_4_7.zip`（已探测 200）；② **gdUnit4 v6.2.0**（`https://github.com/MikeSchulze/gdUnit4/archive/refs/tags/v6.2.0.zip`，470 KB；命令行 `addons/gdUnit4/bin/GdUnitCmdTool.gd`，报告落 `res://reports`）。两者都不过 = 阻塞，当天上报，不带病继续。
- 退出码口径（装后实测，写入票尾"实测记录"）：`test_passes` 期望 exit 0；`test_fails` 期望 ≠ 0。若 GUT 退出码不反映失败 → 包装以 junit XML 的 failures / errors 为准（§2.2 已按此设计）。
### 2.2 headless 运行命令与 Node 包装
```
set GODOT=E:\godot\4.7.2-stable\Godot_v4.7.2-stable_win64_console.exe
%GODOT% --headless --path godot --import                     :: 首次 / 新增或改名 class_name 后必跑（重建 .godot/global_script_class_cache.cfg）
%GODOT% --headless --path godot -s res://addons/gut/gut_cmdln.gd -gdir=res://tests -ginclude_subdirs -gexit -gjunit_xml_file=res://test-results/junit.xml
```
`test/mc-engine/godot-headless.test.js`（`node --test` 自动发现，`npm test` 即跑）：① `GODOT_BIN` 环境变量 → 否则默认路径 → 都无则 `t.skip('GODOT_BIN 缺失')`；② `godot/.godot/global_script_class_cache.cfg` 缺失或早于 `godot/**/*.gd` 最新 mtime → 先跑 `--import`；③ `spawn(godot, args, {stdio: 'inherit', timeout: 180_000, cwd: 仓库根})`（实时可见；**不解析 stdout**）；④ 判定：exit ≠ 0 → fail；否则解析 `godot/test-results/junit.xml` 的 `tests / failures / errors / skipped`，failures + errors > 0 → fail 并打印用例名；⑤ 写 `godot/test-results/summary.json`。机器判定只认"退出码 + junit"。
### 2.3 静态质量门禁（Node 侧 `test/mc-engine/`，纯 `node:fs`，零依赖；GUT 侧黑盒真反射 / 真运行）
| 票 | 文件 | 做什么 | 红 → |
|---|---|---|---|
| 02 | t1-api-registry.test.js | 读 `godot/api_registry.json`：N / M / D 求和 ≤ 32 / 180 / 56；逐行比对 `engine-api-v0.1.md` §0 Markdown 表（名 / 形态 / 数）；`mc_engine/**` 每个 `class_name Mc*` 必在登记表；已实现文件按规则计数 ≤ 登记数（方法 = 非 `_` 前缀 `func`（含 static）；信号 = `signal`；属性 = `var` / `@export var` 各计 1，`const` 不计）；公开签名出现 `_Mc[A-Z]` | 预算超 / 表漂移 / 未登记类 / 超数 |
| 02 | t2-internal-refs.test.js | 扫 `godot/packs/**/*.{gd,tres,tscn}` + `godot/tests/{gate,integration}/**/*.gd`（黑盒）；先剥注释（`#…`、`"""…"""`）；正则表 `godot/tools/t2-patterns.json` = API §6 T2 全表，词边界（`(?<![A-Za-z_])Input\.`，`McInput.register_action` 合法）；3D 节点 tripwire 只扫 `.gd` 且跳过 `/hud/`；`tests/unit/`（白盒）只禁 `class_name Mc` + 墙钟；行尾 `# t2:allow <理由>` 豁免且理由须登记在 `tools/t2-allow.json` | 任一命中 |
| 02 | t3-zero-pack-numbers.test.js | 扫 `godot/mc_engine/**/*.gd` 数字字面量（剥注释后 `(?<![\w.])(\d+\.\d+\|\d+)(?![\w.])`）；**白名单** = `godot/tools/t3_numbers.json` 的 `global_allow`（结构常量：0 1 -1 2 3 4 6 8 15 16 20 60 255 1000 0.5 1.0）∪ `file_allow[文件][字面量] = 理由`；行尾 `# t3:allow <理由>` 临时豁免（≤ 1 周，须登记）；`known_gameplay` 表（0.42 跳跃 · 4.5 触及 · 0.08 / 0.98 重力 · 24000 昼夜 · 6000 消失 · 1600 煤 · 0.4 击退 · 0.75 合并 · 59 / 131 / 250 / 1561 耐久 · 1.6 攻速 · 0.23 僵尸速 · 35 索敌 · 4.317 步速 · 1.62 眼高 · 1.8 身高 · 14 火把 · 70 上限 · 23.5 致死 …）命中即红并打印对应 `rule` 名 | 白名单外数值 |
| 02/05 | t4-trialpack-structure.test.js | `godot/packs/trial/` 结构：manifest 必含 `id / api / data`；`.tres` 的 `ext_resource` 只许 `res://mc_engine/public/`；`.tres` 的 `id / result_id / input / place_block` 必带 `命名空间:`（P-18）；T2 对 trial 零命中；目录缺失 → skip | 任一失败 |
| 02 | module-header.test.js | 每个 `godot/{mc_engine,packs,tests,app}/**/*.gd` 前 6 行含五标签；`class_name McXxx` ↔ `mc_xxx.gd` | 缺头 / 名不符 |
| 02 | gdlint.test.js | `gdlint godot/mc_engine godot/packs godot/tests`（gdtoolkit）；未安装 → skip 并提示 `pip install gdtoolkit` | lint 红 |
GUT 侧（`godot/tests/gate/`，黑盒）：`test_t1_api_registry.gd`（`load(path)` + `get_script_method_list / signal_list / property_list` 计数比对 JSON）、`test_t3_zero_pack.gd`（启动零包：`McPacks.list()` 空）、`test_t4_trial_pack.gd`（W0-05）。T5 静态 = T2 墙钟子集；T6 重入 / T7 热重载需引擎行为 → W1+。

## 3. 数据与资产
### 3.1 `godot/api_registry.json`（T1 机器可读登记表；与 API §0 表同源，变更须同步两处并记 API §9）
```json
{ "version": "0.1.1", "budget": { "classes": 32, "members": 180, "fields": 56 },
  "classes": [
    { "name": "McGame",    "kind": "autoload", "path": "res://mc_engine/public/mc_game.gd",    "members": 6,  "fields": [] },
    { "name": "McBlockDef","kind": "data",     "path": "res://mc_engine/public/mc_block_def.gd","members": 0,
      "fields": ["id","properties","tags","hardness","blast_resistance","light_opacity","light_emission","light_emission_lit",
                 "is_fluid","is_replaceable","support","hitbox","render_kind","visual","variants","tint","inventory_size","screen","sound_group"] } ] }
```
kind ∈ autoload · node · base · data · value；members = 方法 + 信号 + 运行时属性；fields 仅 data 类（`@export var`，名精确）。28 条计数见票 W0-02 表。W0 只要求"M ≤ 登记数"（登记是上限），W1 起逐类补齐。
### 3.2 资产拉取与导入（产物全部可离线重建；`raw/` gitignore、清单提交、`.gdignore` 隔离）
| 来源 | 本机 / URL | 产物（`godot/packs/vanilla/`） | 票 |
|---|---|---|---|
| client.jar 1.21.4（sha1 `a7e5a6024bfd3cd614625aa05629adf760020304`；本机 `E:\mc-assets\1.21.4\client-1.21.4.jar`，可用 `MC_JAR` 覆盖） | `tar.exe -xf <jar> -C godot/.cache/jar assets/minecraft/{blockstates,models,items,lang/en_us.json,textures/block,textures/item} data/minecraft/{recipe,loot_table,tags}`（条目数已核：1097 / 3289 / 1385 / 2 / 1732 / 1370 / 1237 / 562） | `raw/blockstates` · `raw/models/{block,item}` · `raw/items` · `raw/textures/{block,item}` · `raw/recipe` · `raw/loot_table/{blocks,entities,chests}` · `raw/tags` · `raw/lang/{en_us,zh_cn}.json`；`raw-manifest.json`（jar sha1、每目录 count / bytes / 聚合 sha1） | 03 |
| zh_cn.json（资产索引 19；sha1 = URL 路径去前缀 `a8/`） | `curl.exe -k -L -C - https://resources.download.minecraft.net/a8/a89aca01fd0955d28441b062821040acb7233902` | `raw/lang/zh_cn.json`（≈ 573 KB，sha1 校验） | 03 |
| minecraft-data 3.117.0 | `https://unpkg.com/minecraft-data@3.117.0/minecraft-data/data/pc/1.21.4/{blocks,items,recipes,foods,entities,blockCollisionShapes,enchantments,effects,materials,particles,tints,biomes}.json`（已探测 200） | `raw/minecraft-data/*.json`（12 文件 ≈ 3.3 MB）；`raw-manifest.json` 追加 `minecraft-data` 段（逐文件 sha1） | 04 |
| GUT 9.7.1 / gdUnit4 / Wyvernbox | §2.1 / 票 08 | `godot/addons/`；`godot/tools/vendor.json` | 01 / 08 |
导入器骨架 `godot/tools/import-vanilla.mjs`（Node ≥ 20，零依赖，`spawnSync` 调 `tar.exe` / `curl.exe`，stdio inherit）：`--check` 校验 jar sha1 → 解压选定条目到 `.cache/jar/` → **原样拷贝**到 `raw/`（不解析语义、不改名，1.21 单数目录名 `recipe/` `loot_table/` 保留）→ 写 `raw-manifest.json`；`--verify` 只重算清单比对；缺 jar 报 `MC_JAR` 提示。jar 27 MB 不进仓库。`raw/.gdignore` 让 Godot 跳过——bake 成 `.tres` / 打包表（S-17）才是 W1 的事。
### 3.3 TrialPack（W0 版 = 1 方块 + 1 配方；W1 起随 M1 增长，W11 全量 = API §6 T4）
```
godot/packs/trial/
├─ manifest.json            {"id":"trial","version":"0.1.0","api":"0.1","priority":0,"depends":[],"entry":"trial_pack.gd",
│                            "data":{"blocks":"blocks/**/*.tres","recipes":"recipes/**/*.tres"}}
├─ trial_pack.gd            extends McPack；_setup 留空（纯数据包 + 入口样板）；类名不以 Mc 开头
├─ blocks/trial_block.tres  McBlockDef  id=&"trial:test_block" hardness=1.5 render_kind=&"cube"
└─ recipes/trial_block.tres McRecipe    kind=&"CRAFT_SHAPED" pattern=["WW","WW"] key={W:"minecraft:oak_planks"} result_id=&"trial:test_block" result_count=1
```
键 `minecraft:oak_planks` 在 W0 只是字符串（vanilla 未加载也能注册；`match` 不校验物品存在）。

## 4. Spike 可执行化
| SP | W0 落地 | 判据 | 设备 |
|---|---|---|---|
| **SP-1 吞吐** | `godot/tools/bench_meshing.gd`（`extends SceneTree`，`-s` 运行，参数走 `OS.get_cmdline_user_args()`）：生成 N=180 个 16³ 区段（`FastNoiseLite` 高度图 + 随机洞穴 + 每 8 区段 1 个光源，seed 固定）→ 天光直灌（高度图）+ 单通道方块光 BFS → 面剔除 + 顶点光照 / AO → `ArrayMesh.add_surface_from_arrays`；`Time.get_ticks_usec` 分段计时（tools/ 不受 T2 / T5 墙钟禁令）；末行打印 JSON `{"sections":180,"light_ms":..,"mesh_ms":..,"upload_ms":..,"sections_per_s":..}` | **桌面 headless 代理：`sections_per_s ≥ 180`**（≤ 5.5 ms / 区段，给 SP-1 的"4 ms 分片 + 生成→可见 ≤ 6 帧"留余量）；不达标 exit 1。基准内网格器 = 一次性参考实现，W1 正式网格器须重跑同脚本并 ≥ 此数 | 桌面 headless（代理）；iPad Safari + 桌面 Chrome 正式判定 = W1（实机） |
| 步高事实核查（spec §1.3 ② / W0 行） | `godot/tools/facts_character_body.gd`：打印 `CharacterBody3D.get_property_list()` 中名含 step / snap / slide / margin 的键与默认值；无 `step_height` 即落档"无原生步高，自写 0.6 经 rule" | 输出落 `.scratch/mc-engine/character-body-facts.txt`；含 `step_height` 或 `NO_STEP_PROPERTY` 二者之一 | 桌面 headless |
| 插件可加载（SP-1 子项） | Wyvernbox headless 加载零脚本错误（票 08）；Inventory Example / Voxly-Core W0 不拉 | 日志零 `SCRIPT ERROR` | 桌面 headless |
| SP-2 / 3 / 4 / 5 / 6 | **需要实机**（iPad Safari 2048×1536 / 桌面 Chrome），W0 不做、W1 排期；SP-3 可选加分：桌面 headless `JSON.parse_string` 读 `raw/` 全量作粗估（不进 W0 验收） | spec §11 原判据 | 实机 |
> 代理判据的诚实口径：桌面 headless 比 iPad Safari 快若干倍且无 WebGL 上传成本，**≥ 180 只是"值得继续"的下限**，不是 SP-1 通过；SP-1 正式判定只能在 W1 实机做。

## 5. 工单清单（票文件 `docs/mc-base/tickets/W0-0N-*.md`；每票 ≤ 90 行；预估按 flash 净工时）
| 票 | 名称 | 依赖 | 契约（文件 / 类 / 函数 / 设置） | 验收（命令 → 期望） | 预估 |
|---|---|---|---|---|---|
| [W0-01](tickets/W0-01-skeleton-gut-headless.md) | 骨架 + GUT 跑通 + headless 包装 | — | `godot/` 目录树（§1.1）；`project.godot`（§1.2 全部键 + 13 输入 + 4 autoload）；根 `.gitignore` 追加（§1.3）；`app/main.{tscn,gd}`；4 个 autoload 空壳 `mc_blocks / mc_items / mc_recipes / mc_packs.gd`；`addons/gut/`；`.gutconfig.json`；`tools/vendor.json`；`tests/unit/test_smoke.gd`；`test/mc-engine/godot-headless.test.js` | A1 + A2 + A3；退出码与 `class_name`+autoload 同名两项实测写入票尾 | 1.0 d |
| [W0-02](tickets/W0-02-static-gates-registry.md) | T1 / T2 / T3 / T4-结构 静态质量门禁 + api_registry.json | 01 | `godot/api_registry.json`（28 条）；`tools/t2-patterns.json` `t2-allow.json` `t3_numbers.json`；`test/mc-engine/{t1,t2,t3,t4-structure,module-header,gdlint}.test.js`；`tests/gate/test_t1_api_registry.gd` `test_t3_zero_pack.gd` | `npm test` 绿；红自证 4 例（登记表 177 / trial 塞 `PhysicsServer3D` / mc_engine 塞 `0.42` / 删模块头）各红后还原 | 1.5 d |
| [W0-03](tickets/W0-03-vanilla-importer.md) | jar 解包导入器骨架 | 01（仅目录） | `tools/import-vanilla.mjs`（默认 / `--check` / `--verify`）；`packs/vanilla/raw/**` + `raw/.gdignore` + `raw-manifest.json`；`test/mc-engine/vanilla-raw.test.js` | A7；`npm test` 中 vanilla-raw pass（raw 缺失 → skip） | 1.0 d |
| [W0-04](tickets/W0-04-minecraft-data.md) | minecraft-data 拉取与放置 | 03（沿用清单写法） | `tools/fetch-minecraft-data.mjs`（默认 / `--verify`，curl `-C -` 续传、重试 3 次）；`raw/minecraft-data/` 12 文件；`raw-manifest.json` 追加段 | A8；总大小 3.0–3.6 MB | 0.5 d |
| [W0-05](tickets/W0-05-trialpack-t4.md) | TrialPack（1 方块 + 1 配方）+ T4 | 01、02 | `public/`：`mc_packs.gd`（load / unload / has / list / pack_loaded / pack_unloaded）· `mc_pack.gd`（id / dir / _setup / _teardown）· `mc_block_def.gd`（19 字段）· `mc_item_def.gd`（8）· `mc_recipe.gd`（10）· `mc_stack.gd`（6）· `mc_block_state.gd`（6）· `mc_blocks.gd`（register / get_def / has / state / in_tag / register_tag）· `mc_items.gd`（同形 + stack）· `mc_recipes.gd`（register / match 有序平移 + 镜像 / smelt_result · fuel_ticks 占位）；`packs/trial/`（§3.3）；`tests/gate/test_t4_trial_pack.gd` | A9：`node --test test/mc-engine/godot-headless.test.js` T4 用例全过；`t4-trialpack-structure` pass；T1 / T2 仍绿 | 1.5 d |
| [W0-06](tickets/W0-06-sp1-bench-step-height.md) | SP-1 基准脚本 + 步高事实 | 01 | `tools/bench_meshing.gd`；`tools/facts_character_body.gd`；`.scratch/mc-engine/bench-sp1.md` | A10：`--sections=180` exit 0 且 `sections_per_s ≥ 180`；facts 输出二选一关键词 | 1.0 d |
| [W0-07](tickets/W0-07-web-export-smoke.md) | Web 导出 preset + 冒烟 | 01 | `godot/export_presets.cfg`（Web：`thread_support=false`、`extensions_support=false`、`export_filter=all_resources`、PWA 关）；`tools/export-web.ps1`；`.scratch/mc-engine/web-smoke.md` | A11：exit 0；`godot/export/web/{index.html,index.js,index.wasm,index.pck}` 存在；体积写入；浏览器手开截图（实机） | 0.5 d |
| [W0-08](tickets/W0-08-wyvernbox-load.md) | Wyvernbox 拉取与可加载（试改一天只到"能加载"） | 01 | `addons/wyvernbox/`（zip 内 addons/wyvernbox 原样）；`tools/vendor.json` 追加；`tools/check_addon_loads.gd`；`.scratch/mc-engine/wyvernbox-smoke.md` | A12；smoke.md 写明 S-15 改绑要点、阻塞、体积 | 0.5 d |
并行性：03 / 04 / 08 与 02 / 05 / 06 / 07 互不依赖，可两路并行；01 是全局前置。合计 ≈ 7.5 d。

## 6. 给 flash 实现者的统一纪律（每票通用，票内"提示"只补充本票特有事实）
1. **先读票尾 `## 实测记录` 再动手**（若有）；完成后在票文件末尾追加 / 更新该节：命令、输出摘要、偏差、未决，≤ 15 行。票内其余文字不改。
2. **只做票内契约**：不提前实现 W1+ 成员；`public/` 新增成员先改 `godot/api_registry.json`（否则 T1 红）。不碰 `js/`、旧 `test/*.test.js`、`package.json`、`docs/mc-base/*.md` 设计文档（偏差写实测记录，架构师处置）。
3. **路径与工具**：仓库根 `E:\my-craft-demo-godot-reset`；Godot = `E:\godot\4.7.2-stable\Godot_v4.7.2-stable_win64_console.exe`；GitHub 只能 `curl.exe -k -L`（≈ 60 KB/s；禁 web_fetch、禁 git clone）；解压用 `tar.exe`（bsdtar 3.8.9 可读 zip）；`.mjs` 内路径用 `path.join`，传给 Godot 的参数用正斜杠；`res://` = `godot/`。
4. **headless 三坑**：① 新增 / 改名 `class_name` 后必须 `--import`（否则 `Identifier not found`）；② `class_name McX` 与同名 autoload 在 4.7.2 是否可用由 W0-01 实测——报错则 autoload 脚本去 `class_name`，T1 以登记表 `path` 为锚；③ GUT 退出码语义由 W0-01 实测，包装以 junit.xml 为准。
5. **GDScript 4.7**：typed 代码；`&"ns:id"`；`signal changed` / `changed.emit()`；`.tres` 头 `[gd_resource type="Resource" script_class="McX" load_steps=2 format=3]` + `[ext_resource type="Script" path="res://mc_engine/public/mc_x.gd" id="1"]`；热循环用 `PackedInt32Array` / `PackedByteArray`；tab 缩进；注释中文。
6. **测试夹具**：GUT `extends GutTest` + `func test_*` + `add_child_autofree(node)` + `after_each` 回滚全局状态；Node `'use strict'` + `node:test` / `node:assert`，风格照 `test/conventions.test.js`；红自证必须区分"夹具炸 ≠ 断言失败"（conventions §7.4）。
7. **Windows 提交纪律**（conventions §7.3）：日志用 write / edit 直写，**禁 `| Out-File`**；提交消息避免 `~` `#` em-dash，多语句拆多个 `-m`；中文核对用 read 直读。
8. **不做的事**：不发布不分发资产（jar / minecraft-data 产物只留本机，`raw/` 不进仓库）；不改第三方 addon 源码；不装 GDExtension / C# / Thread（Web 不可用）；不手写 `.godot/` 下任何文件。
