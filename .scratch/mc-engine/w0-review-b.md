# McEngine W0 审查 B：测试可信度 / 工具链 / 仓库纪律

> 审查者 review-w0-b · 范围 `test/mc-engine/*` · `godot/tests/**` · `godot/tools/*` · `.gutconfig.json` · `.gitignore` · 依据 plan §2/§4/§6 · API §6 · conventions §7
> 方法：逐文件读源 + 对照票尾实测记录（W0-01/02/03/05/06）+ 字节级 LF/BOM 检查 + `git ls-files` 核生成物；未改代码、未提交。

## 0 总体判断
- 骨架合格，**红自证有真证据**（W0-02 四例 / W0-05 / W0-03 漂移自证均有票尾记录，且区分"夹具修复≠误报"）；但门禁存在 **3 处"写了却不生效"的静默空转**：T2 剥字符串后 `preload("res://mc_engine/internal/…")`、`user://` 在 .gd 中永不被扫；T2 `manifest.id` 检查是死代码；headless 包装不删旧 junit、不 assert `tests≥1`（GUT 对解析失败的测试脚本只 warn 不计失败，退出码仍 0）。
- 工具链：import-vanilla 幂等 / 复算 / 漂移自证可信；fetch-minecraft-data 缓存键不含版本、sha1 是"记录值"非"期望值"；export-web 两步退出码只记录不断言。
- 仓库纪律：`.gitignore` 与 plan §1.3 逐项一致，`git ls-files` 零生成物入库；全仓 LF；唯一 BOM = `export-web.ps1`（合理但**未登记**）；孤儿 `test_red.gd.uid` 入库。
- 上下文（非本范围文件所致，但影响验收口径）：票尾记录 `npm test` 存量 1 红（conventions §1.13 黑话门禁扫 docs/mc-base）、SP-1 基准 52 < 180（A10 未达，已如实上报）。

## 1 🔴 必改
| # | 文件:行 | 问题 | 证据 | 修法 |
|---|---|---|---|---|
| R1 | `helpers/scan-gd.js:49-57` + `t2-internal-refs.test.js:37` | processGd 把字符串内容整段丢弃，T2 只对 `r.code` 匹配 → `internal_path`、`file_io` 中的 `user://` 在 .gd 里**永不命中** | `preload("res://mc_engine/internal/x.gd")` → code=`preload()`；W0-02 红自证只用 `PhysicsServer3D`（标识符），未覆盖字符串型规则 | processGd 增出 `strings`/含字符串文本字段；T2 对字符串型规则（internal_path / user:// / get_node）改扫"剥注释不剥字符串"文本；红自证补 `preload("res://mc_engine/internal/x.gd")` 一例 |
| R2 | `godot/tools/t2-patterns.json` | API §6 T2 全表的 `get_node\(\s*["'](/root/)?Mc`（A-01 绕门面抓单例）**缺失**；plan §2.3 要求"正则表 = API §6 T2 全表" | `full` 仅 9 条，无 get_node | 补 `"facade_bypass": "get_node\\(\\s*[\"'](/root/)?Mc"`（随 R1 改扫字符串） |
| R3 | `t2-internal-refs.test.js:68 vs :80` | `walk(GODOT,['.gd','.tres','.tscn'])` 不收 .json，`scanManifest` 永不执行 = 死代码，却宣称"manifest id 纯命名空间" | :80 `f.endsWith('manifest.json')` 在 `all` 中恒 false | walk 加 `.json` 或单独收集 manifests；T4-结构已查同项，可二选一保留 |
| R4 | `godot-headless.test.js:44-51` | ① 不删旧 junit.xml，Godot/GUT 异常退出但 exit 0 时沿用上次绿文件；② `tests` 只算不 assert（plan A2 要求 tests≥1）。GUT 对解析失败的脚本只 `warn Ignoring script … does not extend GutTest` 并移除，fail_count 不变、退出码 0 → **语法错误的门禁脚本静默消失、npm test 仍绿** | `addons/gut/test_collector.gd:85-86,130-132`；`gui/GutRunner.gd:114-115` 退出码只看 fail_count；`count('error')` 在 GUT junit 中从不出现（恒 0，`junit_xml_export.gd:24-29`） | 跑前 `fs.rmSync(XML,{force:true})`；跑后 assert `tests >= 1` 且 `<testsuite` 数 ≥ `godot/tests/**/test_*.gd` 文件数（脚本级对账，缺一即红）；失败时先打印 junit 再断言 |
| R5 | `godot/tools/check_addon_loads.gd:14-16` | 目录打不开只 printerr 后继续，`files` 空 → `LOADED 0 FAILED 0` → `quit(0)`：**A12 机器判定可被拼错路径骗绿** | `_init` :38-53 无空目录检查 | `CANNOT OPEN DIR` / `files.is_empty()` → `quit(3)` |
| R6 | `t1-api-registry.test.js:50-62` | MD→JSON 单向：JSON 多出的类（不在 API §0 表）永不判红，"逐行同步/同源"只执行一半 | 循环只遍历 `mdRows`，无 `classes \ mdRows` 反查 | 末尾 `deepStrictEqual(classes.map(name).sort(), mdRows.map(name).sort())`（顺带比 idx 顺序） |

## 2 🟡 建议
- **S1 `fetch-minecraft-data.mjs:22`** `ROOT` 用 `URL.pathname` 拼（未解码 `%20`）：仓库路径含空格/中文即写到错目录。改 `fileURLToPath(new URL('..', import.meta.url))`（import-vanilla 已用 `import.meta.dirname`）。
- **S2 `fetch-minecraft-data.mjs:23,32-41`** 缓存键 `name.json` 不含 VERSION，`cacheIsGood` 只验 JSON 可解析 → 升版本后静默复用旧数据；sha1 是记录值非期望值，且 curl `-k`。修法：缓存目录含版本；`tools/mcdata-expected.json` 钉 12 个 sha1，首拉即比。
- **S3 `fetch-minecraft-data.mjs:83`** `section.files[name]` 缺键 → TypeError（夹具炸≠断言失败）；先 `assert`/判空报 `MISSING in manifest`。
- **S4 `import-vanilla.mjs:116,198`** zh_cn 缓存 sha1 不符只 die 不删缓存 → 损坏缓存永不自愈（mismatch 时 `rmSync` 重试一次）；清单 `writeFileSync` 非原子且与 W0-04 共用一文件（写 `.tmp` 后 `renameSync`）；`generated_at` 每跑必变 → 复跑 diff 噪音。
- **S5 文档漂移 `m1-w0-plan.md:104`** zh_cn URL/哈希写成 `a8/9aca01fd…3902`（38 位，少 `a8` 前缀）；实测真值 `a89aca01fd…`（W0-03 实测记录:63；`import-vanilla.mjs:23` 自洽）。请架构师修文档。
- **S6 `export-web.ps1:25-31`** 两步 `$LASTEXITCODE` 只记录不断言（≠0 应 exit 5/6）；:34 grep `ERROR` 未 `-CaseSensitive`、未锚定 `^\s*(SCRIPT )?ERROR:`（warning 里小写 error 假红）；建议 `#requires -Version 7`（`$ErrorActionPreference='Stop'` + 原生 stderr 在 PS 5.1 会提前终止）；头注释登记退出码 0/2/3/4。
- **S7 `t1-api-registry.test.js:127`（门面 :79 同）** 属性正则 `^(?:@export\s+)?(var|signal)` 漏 `@export_range(...) var` / `@onready var` / `var x :=` → 成员少计即假绿；改 `/^(?:@\w+(?:\([^)]*\))?\s+)*(?:var|signal)\s+(\w+)/`。:38 硬编码 `M=177` 与 plan A4 "M=176" 口径不一，且把"登记是上限"变"锁死"；:76 `version()` 正则可跨函数匹配到下一个 `return "…"`；:125 泄漏检查不看续行签名（`mc_recipes.gd:130` 即多行）。
- **S8 T3** NUM_RE 漏科学计数法 `42e-2`、十六进制 `0x2A`；`file_allow` 豁免无期限（plan 说 ≤1 周）：加 `until` 并断言过期即红。白名单可算术组合（`0.5-1.0/15`≈0.433）属词法 tripwire 固有口径，建议在 `t3_numbers.json` 头注明"非对抗性"。
- **S9 `module-header.test.js:30`** 标签用 `includes` 子串匹配（"可测性"行含"依赖"即满足两标签）；首行不校验 `— 层` 取值。改锚定 `^## <tag>\s*[:：—]` + `/^## \S+ — (public|internal|pack|app|test|tool)\b/`。
- **S10 `gdlint.test.js:10`** 未含 `godot/tools`（bench/facts/check 脚本无 lint）；skip 静默属 plan 允许，但 `npm test` 绿 ≠ lint 绿，summary 应计数。
- **S11 GUT** `test_t1_api_registry.gd:64` `assert_true(true)` 空转兜底：全部类 missing 时仍 pass，改 `assert_gt(checked, 0)`；`test_smoke.gd:10` 建议 `assert_true(Engine.get_version_info().hex >= 0x040702)` 让冒烟有实义。
- **S12 `t2:48` / `t4:38`** ns_prefix 只认 `&"…"`：`id = "foo"`（String）或数组/字典值逃逸；放宽为 `=\s*&?"`。T4-结构 ③（:46-57）跳过 tripwire 且无视 `t2:allow`，与 T2 不一致（T2 已覆盖 trial，可直接删 ③）。
- **S13 `bench_meshing.gd:115`** 高度图对每个区段采样同一 (x,z)，180 段地形全同（只有洞穴不同）；`"sections"` 报请求值而 counted=179；`light_ms` 含地形生成。建议 `noise.get_noise_2d(x + n*16, z)`、JSON 同时给 `counted`。
- **S14 `vendor.json`** sha1 大写（与 raw-manifest 小写不一）；wyvernbox 钉 `master@日期`（GitHub 归档 zip 哈希不稳定）→ 不可复拉，钉 commit SHA。
- **S15 仓库纪律** `export-web.ps1` 带 UTF-8 BOM（PS 5.1 读中文所需，合理）但 conventions §6 无登记、且文本卫生质量门禁不覆盖 `godot/**` 与 `test/mc-engine/**`：登记例外 + 质量门禁扩面（allowlist `.ps1`）。孤儿 `godot/tests/unit/test_red.gd.uid`（W0-01 探针残留）删除。`minecraft-data.test.js` 无 `'use strict'`、头注释用 JS 五要素而 import-vanilla 用 GDScript 五要素，统一。
- **S16 `godot-headless.test.js:33,40`** 未设 `cwd`（plan §2.2 要求仓库根）；`-gjunit_xml_file` 传反斜杠绝对路径（plan §6.3 要求正斜杠）；超时/ENOENT 时 `status=null` 只报 "godot exit null" → 附 `r.error?.code` / `r.signal`。

## 3 质量门禁可信度评估
### T1 — 需加固
计数规则（非 `_` 前缀 func/signal/var，data 类 @export 不计 members）与 plan §2.3 一致，GUT 侧反射真比对；W0-02 红自证（members 6→7 / budget 175）为 AssertionError 真红。缺口：MD↔JSON 单向（R6）、注解/推断型变量漏计（S7）、`extends Node` 未查。修 R6 后可升"可信"。
### T2 — 需加固（`internal_path` / `user://` 在 .gd 中现为不可信）
标识符型 7 条规则（servers / Input / 墙钟 / move_and_slide / class_name / `_Mc` / tripwire）逻辑正确，词边界与 `/hud/` 跳过按 plan；.tres/.tscn 原文扫描有效。但字符串型规则在 .gd 全部空转（R1）、get_node 规则缺失（R2）、manifest 死代码（R3）、allow 理由无上限无期限。红自证只走标识符路径，不能证明字符串路径。修 R1–R3 并补红自证前，"内部引用禁令"对 GDScript 的 preload/load 层面形同未启用。
### T3 — 可信（防误用口径）
正则 + 白名单 + known_gameplay 逻辑正确；W0-02 ④ `0.42`→红含 `jump_velocity`、未登记 marker 仍红、登记 file_allow 后绿，证据链完整。拦截可被算术组合 / 科学计数法 / 字符串 `to_float` 绕过属词法 tripwire 固有边界（plan 自述 tripwire），S8 列加固项。
### T4 — 可信（W0 口径）
结构测试（manifest 键 / ext_resource 只许 public / ns 前缀）+ GUT 黑盒 load→has→match→平移→少一格不匹配→unload 回滚→再 load 全是真断言；W0-05 红自证（hardness 1.5→2.0 仅用例 1 红）可信。W1 补：`manifest.api` 值与 `data` 子键、String 型 id（S12）、`git diff --stat mc_engine/` 为空。

## 4 修订清单
1. [✅] R1 scan-gd 保留字符串 → T2 字符串型规则改扫含字符串文本；红自证补 `preload("res://mc_engine/internal/x.gd")`
2. [✅] R2 `t2-patterns.json` 补 `facade_bypass`（get_node）规则
3. [✅] R3 T2 walk 收 `.json`（scanManifest 保留，只查 `godot/packs/<pack>/manifest.json`）
4. [✅] R4 headless 包装：跑前删 junit、assert tests≥1 且 testsuite 数≥test_*.gd 数、失败先打印 junit（另加 SCRIPT ERROR/Parse Error 行判红，红自证已过）
5. [✅] R5 `check_addon_loads`：目录不可开 / 零文件 → 非 0 退出（quit(3)）
6. [✅] R6 T1 补 JSON→MD 反向集合比对（含 idx 1..28 漂移）；属性正则收口（注解/推断型）；泄漏检查含续行
7. [✅] S1/S2/S3 fetch-minecraft-data：`fileURLToPath`、缓存目录含版本、`tools/mcdata-expected.json` 钉 12 个期望 sha1（首拉即比）、verify 缺键先判空
8. [✅] S4 import-vanilla：zh_cn 缓存 sha1 不符删缓存重拉一次（自愈）、清单 `.tmp` + `renameSync` 原子写；`generated_at` 时间戳不采纳（清单语义字段，`--verify` 不比对）
9. [✅] S6 export-web：两步退出码断言（exit 5/6）、`ERROR` 行首锚定 + 大小写敏感、头注释登记退出码 0/2/3/4/5/6；`#requires 7` 不采纳（现环境 PS 5.1 为默认运行时，BOM 即为 5.1 而设）
10. [✅] S7/S9/S12 部分：T1 成员/属性正则收口（注解+推断型）、version 改单一真源断言（与并行 W0-A 源码修订合并）、模块头标签 `^## <tag>[:：]` 精确匹配 + 首行层枚举、ns_prefix 放宽 `&?"`；不采纳：M=177 锁死（口径归架构师）、T4-结构③ 删除（独立更严校验零成本保留）
11. [✅] S15 部分：删 `test_red.gd.uid`、conventions §6 #13 登记 `export-web.ps1` BOM 例外；文本卫生质量门禁扩面不采纳（质量门禁在 test/conventions.test.js，超出本票范围文件）
12. [✅] S5 修 plan §3.2 zh_cn 哈希前缀；S14 部分 vendor.json sha1 小写；wyvernbox 钉 commit SHA 不采纳（需在线确证归档 zip ↔ commit 哈希关系，归资产票）；另：S8 ✅（NUM_RE 补 0x/科学计数法 + t3_numbers 注明非对抗性；`until` 归票流程）、S10 ✅（gdlint 含 godot/tools；skip 计数不采纳）、S11 ✅（GUT 冒烟版本断言 + T1 反射 assert_gt 兜底）、S16 ✅（并入 R4 重写：cwd=仓库根、正斜杠、超时附 error.code）、S13 不采纳（基准方法学归 W1 性能票）

## 修复实测
- `node --test "test/mc-engine/*.test.js"`：29 tests / 28 pass / 1 skip（gdlint 不在 PATH）/ 0 fail。
- `node --test test/mc-engine/godot-headless.test.js`：pass 1（GUT 全量 3.6 s，summary.json 含 suites/expected_scripts）。
- `npm test`：3431 tests / 3429 pass / 0 fail / 2 skip（票尾存量 1 红已消失，全绿）。
- 红自证 R1/R2：夹具 `preload("res://mc_engine/internal/x.gd")` + `get_node("/root/McBlocks")` → internal_path、facade_bypass 各恰 1 命中（常驻自证用例，pass）。
- 红自证 R4：临时 `test_zz_probe_broken.gd`（语法错误）→ godot-headless 红，捕获 `SCRIPT ERROR: Parse Error`（GUT 退出码仍 0，证实静默丢弃）；删探针后复跑绿（探针 .uid 残留已一并删除）。
- 备注：`node --test test/mc-engine/`（目录形式）在 Node 24.13/Windows 被当入口模块执行报 MODULE_NOT_FOUND，用 glob 形式跑通——非本次改动引入，记录在案。
- 协作注意：fix-w0-a 并行修订了 mc_engine 源与本 T1 测试（version 单一真源 / getter-only / totals 口径），已合并消解（propRe 重名冲突改 memberRe），T1 双绿；`export-web.ps1` 经 edit 后 BOM 会被剥掉，已用 pwsh 补回（EF BB BF 已验证），后续再改该文件须同样补 BOM。
