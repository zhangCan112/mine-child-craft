# W0-02 T1 / T2 / T3 / T4-结构 静态质量门禁 + api_registry.json
> 依赖：W0-01 · 预估 1.5 d · 上游：m1-w0-plan.md §2.3 / §3.1 / §1.4 · 对应验收 A4 A5 A6 · 规则源：engine-api-v0.1.md §0 登记表、§6 T1–T3、§5 黑名单

## 目标
把 API 文档里的三条可检验指标变成 `npm test` 会变红的 Node 测试 + 两个 GUT 黑盒用例；建立 T1 机器可读登记表、T2 禁词表、T3 数字白名单机制。本票交付的测试在 W0 只需对"现有文件"绿、对"故意注入的违规"红。

## 契约
1. `godot/api_registry.json`（格式见 plan §3.1；`path` 一律 `res://mc_engine/public/mc_<snake>.gd`，`snake` = 类名去 `Mc` 后每词小写：McBlockDef → mc_block_def）：
| # | 类 | kind | members | fields |
|---|---|---|---|---|
| 1–7 | McGame · McClock · McWorld · McBlocks · McItems · McRecipes · McEntities | autoload | 6 · 8 · 17 · 6 · 6 · 4 · 6 | — |
| 8–13 | McPlayer · McEntity · McGoal · McGenerator · McSave · McHUD | node · node · base · base · autoload · autoload | 23 · 19 · 6 · 3 · 9 · 5 | — |
| 14 | McHudSkin | data | 0 | id scenes touch |
| 15–20 | McAudio · McInput · McEvents · McHooks · McPacks · McPack | autoload ×5 · base | 6 · 8 · 5 · 3 · 6 · 4 | — |
| 21 | McBlockDef | data | 0 | id properties tags hardness blast_resistance light_opacity light_emission light_emission_lit is_fluid is_replaceable support hitbox render_kind visual variants tint inventory_size screen sound_group |
| 22 | McItemDef | data | 0 | id max_stack food tool durability visual tags place_block |
| 23 | McRecipe | data | 0 | kind pattern key ingredients result_id result_count input xp burn_ticks cook_ticks |
| 24 | McEntityDef | data | 0 | id kind physics_kind category max_health move_speed follow_range hitbox goals visual loot burns_in_daylight despawns |
| 25–28 | McStack · McInventory · McBlockState · McRayHit | value | 6 · 7 · 6 · 7 | — |
   合计 classes 28、members 176、fields 53；budget 32 / 180 / 56。
2. `godot/tools/t2-patterns.json`：
```json
{ "full_scan": ["godot/packs/**/*.{gd,tres,tscn}", "godot/tests/gate/**/*.gd", "godot/tests/integration/**/*.gd"],
  "whitebox_scan": ["godot/tests/unit/**/*.gd"],
  "full": { "internal_class": "_Mc[A-Z]", "internal_path": "mc_engine/internal/",
    "servers": "\\b(PhysicsServer3D|PhysicsDirectSpaceState3D|RenderingServer|NavigationServer3D|AudioServer)\\b",
    "file_io": "FileAccess|DirAccess|user://|JavaScriptBridge",
    "wall_clock": "Time\\.get_ticks|get_unix_time|create_timer|Timer\\.new",
    "raw_input": "(?<![A-Za-z_])Input\\.|_input\\(", "physics_body": "move_and_slide|\\.velocity\\s*=",
    "public_class": "class_name Mc",
    "node3d_tripwire": "\\.position\\s*=|global_position\\s*=|\\.set\\(|set_deferred|\\b(Area3D|StaticBody3D|RigidBody3D|CollisionShape3D|CollisionObject3D)\\b" },
  "whitebox": ["public_class", "wall_clock"], "tripwire_skip_path_contains": "/hud/", "tripwire_gd_only": true,
  "ns_prefix_fields": ["id", "result_id", "input", "place_block"], "allow_marker": "# t2:allow" }
```
3. `godot/tools/t2-allow.json`：`{"<相对路径>:<行号无关的行文本哈希或理由>": ...}` 简化为 `{"<相对路径>": {"<理由>": true}}`——行尾 `# t2:allow <理由>` 的理由必须在此登记，否则仍红。W0 初始为空对象。
4. `godot/tools/t3_numbers.json`：
```json
{ "global_allow": ["0", "1", "-1", "2", "3", "4", "6", "8", "15", "16", "20", "60", "255", "1000", "0.5", "1.0"],
  "known_gameplay": { "0.42": "jump_velocity", "4.5": "reach", "0.08": "gravity", "0.98": "drag", "24000": "day_ticks", "6000": "despawn_ticks",
    "1600": "coal_burn_ticks", "0.4": "knockback", "0.75": "pickup_merge_dist", "59": "wood_durability", "131": "stone_durability", "250": "iron_durability",
    "1561": "diamond_durability", "2031": "netherite_durability", "1.6": "attack_speed", "0.23": "zombie_speed", "35": "follow_range", "4.317": "walk_speed",
    "1.62": "eye_height", "1.8": "player_height", "14": "torch_light", "70": "hostile_cap", "23.5": "lethal_fall", "0.05": "exhaustion_jump", "0.005": "exhaustion_mine" },
  "file_allow": {}, "allow_marker": "# t3:allow" }
```
5. Node 测试（`'use strict'`，`node:test`，零依赖，风格照 test/conventions.test.js；扫描器共用一个 `test/mc-engine/helpers/scan-gd.js`：walk / 剥注释（`#…`、`"""…"""`）/ 剥字符串字面量 / 读 JSON）：
   - `t1-api-registry.test.js`：① 求和 ≤ budget；② 解析 `docs/mc-base/engine-api-v0.1.md` §0 表（行正则 `^\|\s*\d+\s*\|\s*Mc\w+\s*\|\s*\w+\s*\|\s*\d+`，一行两类）逐条比对 name / kind / 数；③ `godot/mc_engine/**` 中每个 `class_name Mc\w+` 在登记表且 path 一致；④ 已存在的登记文件计数（非 `_` 前缀 `func`（含 static）+ `signal` + `var`（`@export var` 计 1））≤ members；data 类 `@export var` 名集合 ⊆ fields；⑤ 公开签名（`func` 行与 `var` 行）出现 `_Mc[A-Z]` → 红。
   - `t2-internal-refs.test.js`：按 §2 契约扫描；报错信息含 `文件:行 命中规则 片段`；`ns_prefix_fields`：`.tres` 中 `^(id|result_id|input|place_block) = &"X"` 的 X 必含 `:`；`manifest.json` 的 `id` 为纯命名空间（不含 `:`）。
   - `t3-zero-pack-numbers.test.js`：扫 `godot/mc_engine/**/*.gd`，正则 `(?<![\w.])(\d+\.\d+|\d+)(?![\w.])`；命中 `known_gameplay` → 红并打印 `应经 McHooks.rule("<名>") 由 VanillaPack 供给`；否则不在 global ∪ file_allow → 红并提示登记方式；`# t3:allow` 行跳过但理由未在 `file_allow[file]` 登记 → 红。
   - `t4-trialpack-structure.test.js`：`godot/packs/trial/` 不存在 → `t.skip('TrialPack 未建（W0-05）')`；存在则按 plan §2.3 行校验（manifest 键、ext_resource 前缀、命名空间前缀）并调用 T2 扫描器对该目录零命中。
   - `module-header.test.js`：`godot/{mc_engine,packs,tests,app}/**/*.gd` 前 6 行须匹配 `^## 模块名`、`^## 职责`、`^## interface`、`^## 依赖`、`^## 可测性`（顺序可乱，缺一红）；`class_name (Mc\w+)` ↔ 文件名 `mc_<snake>.gd`。
   - `gdlint.test.js`：`gdlint` 不在 PATH → skip；否则 `spawnSync('gdlint', [四个目录], {stdio:'inherit'})` 非 0 → 红。
6. GUT：`godot/tests/gate/test_t1_api_registry.gd`（`load("res://api_registry.json").data` 读表——不用 FileAccess；对每个 `ResourceLoader.exists(path)` 的类 `load(path)` 后 `get_script_method_list / get_script_signal_list / get_script_property_list` 计数（去 `_` 前缀；属性只计 `usage & PROPERTY_USAGE_SCRIPT_VARIABLE`）≤ members；`args` / `return` 的 `class_name` 匹配 `_Mc[A-Z]` → 红）；`godot/tests/gate/test_t3_zero_pack.gd`（`assert_eq(McPacks.list().size(), 0)`，`assert_false(McPacks.has(&"trial"))`）。两文件带五要素头。

## 验收
1. `node --test test/mc-engine/` → 6 个文件全 pass（t4 可能 skip）。
2. `node --test test/mc-engine/godot-headless.test.js` → T1 / T3 GUT 用例 pass。
3. 红自证（逐条做、逐条还原）：① `api_registry.json` 的 McGame.members 6 → 7：T1 红（表漂移）；② budget.members 180 → 175：T1 红（预算超）；③ 新建 `godot/packs/trial/x.gd` 写 `var s := PhysicsServer3D`（无模块头）：T2 红 + 模块头红；删文件；④ 在任一 `mc_engine/public/*.gd` 加 `var j := 0.42`：T3 红且信息含 `jump_velocity`；改为 `var j := 0.42 # t3:allow 临时试验` → 仍红（未登记）；在 `t3_numbers.json` 的 `file_allow` 登记该文件 `{"0.42": "临时试验"}` → 绿；还原。
4. `npm test` 全绿；`git status --short` 只多出本票文件。
5. 票尾 `## 实测记录`：各测试耗时、gdlint 是否安装及 4.7 语法是否通过、T2 对现有文件的误报与处理。

## 不要做
- 不实现任何 Mc 类（W0-05）；不改 `engine-api-v0.1.md`（发现表与 JSON 冲突 → 写实测记录）；不放宽 API §6 禁词（要加必须先改 API 文档）；不用第三方 npm 包（正则用原生 `RegExp`，lookbehind Node 24 支持）。
- 不把 `tests/unit/` 纳入 T2 内部引用禁令（白盒单测必须能 preload internal/）；不扫 `.json` / `.import` / `.png`。

## 提示
- 词边界是 API §6 的硬要求：`(?<![A-Za-z_])Input\.` 让 `McInput.register_action` 合法、`Input.is_action` 红；`class_name Mc` 在 packs 内红、在 mc_engine/public 合法（T2 不扫 mc_engine）。
- 剥注释顺序：先剥 `"""…"""` 再剥 `#…`（避免注释里的三引号误伤）；剥字符串时保留 `&"..."` 的引号对处理（整体当字符串去掉即可）。
- `get_script_method_list()` 返回含静态方法与 `_init` 等，过滤 `_` 前缀；`get_script_property_list()` 会含 `@export` 与普通 `var`（usage 含 SCRIPT_VARIABLE），不含原生 Node 属性。
- GUT `assert_*` 失败不抛异常、继续执行，依赖前置断言时用 `if not ok: return`。
- Windows：日志 write/edit 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（2026-12-03，impl-w0-02，按 v0.1.2 单一门面口径实现）
1. 六测试全绿：`node --test test/mc-engine/{t1-api-registry,t2-internal-refs,t3-zero-pack-numbers,t4-trialpack-structure,module-header,gdlint}.test.js` → 4 pass / 2 skip，≈ 0.4 s（T4 skip=TrialPack 未建；gdlint skip=未装 gdtoolkit，4.7 语法未 lint，W1 补）。
2. `godot/api_registry.json`：机械导出 API §0（v0.1.2）：N=28/32、M=177/180（176+Mc.version）、D=53/56；与 §0 Markdown 表 28 行逐行同步通过；missing_in_repo=24（mc_packs 含 list/has 桩、blocks/items/recipes 空壳），missing_facade_props=14——按 W0 宽容口径计数不判红，W1+ 补齐后收紧。
3. GUT：`node --test test/mc-engine/godot-headless.test.js` → pass，3 脚本 / 3 用例（smoke + test_t1_api_registry + test_t3_zero_pack）/ 16 断言 0.4 s；GUT 9.7.1 exit 0 反映通过（W0-01 口径维持）。
4. 红自证 4 例全过并还原：① McGame.members 6→7 → T1 红（totals/表漂移）；② budget.members 180→175 → T1 红（M=177 超 175）；③ packs/trial/x.gd 塞 `PhysicsServer3D` → T2 红（`x.gd:1 命中规则 servers`）+ 模块头红 5 条，删后绿；④ mc_blocks 塞 `var j := 0.42` → T3 红（含 `McHooks.rule("jump_velocity")`），加 `# t3:allow 临时试验` 未登记仍红，登记 file_allow 后绿，全还原。
5. T2 误报：无（词边界生效，McInput/McPacks 等公开名未触发；期间修了 scan-gd glob `**/` 展开一处 bug，属夹具修复非误报）。
6. 偏差（架构师处置）：a) `npm test` 唯一红 = conventions §1.13 全扫命中 W0-01 票 103 行黑话「断言失败」（存量文件非本票范围，未代为修改）；b) 为 T3 GUT 门禁在 mc_packs.gd 加 `has()` 空桩（登记内成员，真实现 W0-05）；c) mc.gd 模块头补「可测性」一行（缺标签会被模块头门禁红）；d) 仓库尚无 git 提交（W0-01 文件全部 untracked），验收 4 的 `git status` 口径按"本票新增文件均落在 godot/ 与 test/mc-engine/ 内"记录。
