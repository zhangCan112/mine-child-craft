# W0 代码审查 A — McEngine 骨架 / 门面 / 注册表 / TrialPack

> 审查者 review-w0-a · 2026-12-03 · 依据 engine-api-v0.1.2（§1 / §3.2 / §3.12 / §3.13）· m1-w0-plan §1/§6 · decisions-log P1/P2/P3/A-01 · 只审不改
> 范围：project.godot · app/main.gd · mc_engine/public/*.gd（11 文件）· packs/trial/*（5 文件）· api_registry.json

## 0 总体判断

**结论：骨架质量高于预期，可进入 W1，但须先修 5 处 🔴（均为小改，合计 < 60 行）。** 公开面 11 个文件与 v0.1.2 的**名称 / 参数 / 返回类型逐条吻合**（28 类中已实现 10 类 + 门面，零多余成员、零内部类型泄漏）；autoload 恰 1 项、`mc.gd` 无 `class_name`、加载序 blocks→items→recipes→packs 符合 §1；五要素头注释 12/12 齐、全 typed、tab 缩进、无墙钟无随机；TrialPack 与 plan §3.3 逐字一致且只经公开 API（`extends McPack`，零内部引用）。
**问题集中在"语义"而非"签名"**：① 门面属性可写、② `version()` 口径错、③ 配方匹配不裁包围盒、④ 导出后数据 glob 静默归零、⑤ 方块状态工厂不校验不归一化——五处都是 API 明文契约，而 T4 现有用例（`["WW","WW"]`、源码运行）恰好绕开，故全绿但带病。另有"服务间经 `_` 私有方法耦合"与"值类型直连全局门面"两条结构性 🟡，W1 加第 3 个注册表前应处置。

## 1 🔴 必改（文件:行 / 问题 / 证据 / 修法）

**R1 `mc.gd:44-45` — `version()` 回 `"0.1.2"`，与 API 版本口径不符**
证据：API §3 "与 manifest `api` 同口径"、§6 T3 "`Mc.version()` 回 `"0.1"`"；`mc_packs.gd:12` `API_VERSION := "0.1"`、trial manifest `"api":"0.1"`。实现者把**文档修订号**当成了 API 版本，T3 落地即红。
修法：`return McPacks.API_VERSION`（单一真源）；文档修订号只留在 `api_registry.json.version`。

**R2 `mc_recipes.gd:57-59` — pattern 未裁自身包围盒，带空边列/行的配方永远匹配不上**
证据：`match()` 只算网格非空包围盒 (box_h, box_w)，却要求 `rows.size()==box_h && rows[0].length()==box_w`，对 pattern 本身不裁。API 自带例子 `[".S.",".S."]`（木棍，§3.13）在 2×2 格摆成 1×2 列 → box_w=1≠3 → `continue`。W1 bake 出的 1.21.4 配方表不保证无填充。
修法：`_rows()` 后按 `.`/空格裁掉全空首尾行与列（≈10 行）再比对；TrialPack 加一条 `[".S.",".S."]` 配方作回归守卫。

**R3 `mc_packs.gd:155` — 导出后 glob 静默归零（`.tres` 变 `.tres.remap`）**
证据：`_collect_tres` 只收 `ends_with(".tres")`；`project.godot:25` 已开 `convert_text_resources_to_binary=true`（plan §1.2 / S-17），导出 PCK 内原路径只剩 `x.tres.remap`，DirAccess 列出后不匹配 → `files` 为空 → `_register_data` 返 true → 包"加载成功"却零数据、零报错。W0 headless 源码运行不触发，**Web 导出产物必触发**。
修法：同时接受 `.tres` / `.tres.remap`，加载前 `trim_suffix(".remap")`（ResourceLoader 自动解析 remap）；跳过 `.` 开头目录（`.gdignore` 对运行期 DirAccess 无效）。

**R4 `mc.gd:12-15` — 门面 4 个属性是普通可写 `var`，违反"只读属性"**
证据：§1 / A-01 加粗"以 snake_case **只读属性**暴露"，§6 T1 "14 个只读属性"。任何包一句 `Mc.blocks = null` 即可废掉引擎，T2 无词可抓。
修法：每属性改 getter-only：`var _blocks: McBlocks` + `var blocks: McBlocks: get: return _blocks`（GDScript 4 惯用，外部赋值即报错）；T1 门面断言加"无 setter"。

**R5 `mc_blocks.gd:50-54` + `mc_block_state.gd:28-34` — 状态工厂不校验、不归一化；头注释宣称的不变量无处执行**
证据：§3.2 "`state()`：非法属性名 / 值 → 推送错误并回落缺省值"；§3.13 "props 只存与缺省不同的属性"；`mc_block_state.gd:2` 自述同句。实现 `s.props = props.duplicate()` 全盘照收，`with()` 只合并不去缺省。后果：`state(id,{facing:"north"})` 与 `state(id)` 的 `props` 不等 → "状态相等 = id + 全部属性相等"在存档 / 去重 / 容器键上必然漂移；`state()` 身为"唯一状态工厂"却对未注册 id 与非法属性名零反馈。
修法：`McBlocks.state()` 查 `def.properties`：未注册 id → push_error 回空气；未知属性名或值不在允许表 → push_error 丢弃该键；等于首值（缺省）的键不写入。`with()` 复用同一归一化。

## 2 🟡 建议

- **S1 `mc_blocks.gd:73-75` / `mc_items.gd:66-68`** `register_tag(append=false)` 的 `arr.clear()+entries.clear()` 把**其他包**的标签归属记录一并抹掉 → 卸载时无法恢复，违反"只回滚该包注册"。修法：tag 已有他包归属时拒 `append=false`（push_error + ignore），或把被清条目存入本包日志供回滚重放。
- **S2 `mc_blocks.gd:13,42` / `mc_items.gd:13,42,80`** `_missing` 占位 def 是**共享可变 Resource**，每次 `get_def` 未命中返回同一实例；`McItems.stack()` 还把 `_missing.max_stack` 当结构缺省——外部改一下占位 def，全局缺省跟着变。修法：未命中返回 `XxxDef.new()`，或 `const DEFAULT_MAX_STACK := 64`；占位 def 注明"视为不可变"。
- **S3 `mc_stack.gd:23` / `mc_block_state.gd:14,20`** 值类型直连 `Mc.items/blocks.get_def()`：① 非"纯函数"——未注册 id 触发 push_error 副作用（W0 TrialPack 的 `minecraft:oak_planks` 正是未注册 id）；② 头注释"零 Node·零 SceneTree 可测"对 `can_merge / def()` 不成立（需 `Mc` autoload）。修法：先 `has()` 再取，未注册回 false / null，或由工厂把 `max_stack` 快照进栈；`with_count()` 补钳位与 `stack()` 一致。
- **S4 `mc_packs.gd:51-53,59-61,63-65,80-82`** 三注册表的 `_begin_pack/_end_pack/_rollback` 手写 ×3 = 12 个调用点；W1 再加 entities / generators / skins / sounds / hooks / events / fragments → 漏写一个 `_end_pack` 就让该注册表永久处于"加载期"，运行期 `register()` 静默放行。修法：`const _REGISTRIES: Array[Node]` + 循环，或抽内部 `_McPackSession`（无 class_name，preload）。
- **S5 `mc_packs.gd:97-104`** `_read_manifest` 对"目录不存在"与"manifest JSON 损坏"同样静默返 `{}` → 损坏的包零诊断。修法：解析失败 `push_error`，仅目录缺失静默。
- **S6 `mc_packs.gd:109-140`** 未知 `kind` 的 `push_warning` 在文件循环**内**（N 文件 N 条）→ 移到循环外；`depends` 非数组未校验。
- **S7 `mc_packs.gd` 全文** manifest `priority` 未读取（§3.12 "depends 拓扑序 → priority 升序 → id；vanilla -1000 永远第 0 个"）——W0 单包 `load()` 由调用方排序可接受，但须在头注释写明契约，W1 补 `load_all()`。另 `unload` 实际序 `_teardown → 回滚`，API 文字序"回滚 → _teardown"：现序更合理（teardown 时注册表仍完整），改文档对齐。
- **S8 `mc_recipes.gd:14-26`** `register` 不校验 pattern 行宽一致 / key 覆盖 / SMELT `cook_ticks>0`；`#tag` 键静默永不匹配（头注释已声明 W0 限制）。修法：注册期 push_error / push_warning，别等 match 时无声失败。
- **S9 `mc_blocks.gd` ↔ `mc_items.gd`** ~90% 重复（注册表 + 标签日志 + 回滚）。W1 McEntities 落地前抽 `internal/registry.gd`（无 class_name，preload；public 签名不得出现其类型名）。
- **S10 `api_registry.json`** ① `totals.members=176` + 门面 1 = 177（API §0 "已用 177"），plan A4 仍写 176 → 同步；② McPack=4 含 `_setup/_teardown`，静态 T1 规则"非 `_` 前缀 func"看不见（静态 2 / 反射 4）→ 加 `"virtuals": [...]` 让两侧同口径；③ `facade.properties` 列 14 个而 W0 只实现 4 个 → 门禁须按"上限"比对而非"恰等于"。
- **S11 文档漂移（非代码）** API §3.2 McItems 行仍列已删的 `ids`（S-18）；plan §1.2 "4 autoloads"、§3.1 kind "autoload" 已被 A-01 取代；plan §1.2 "14 目标序注释写在节首"实际只有一行指针（完整序在 `mc.gd:9-10`，可接受）。
- **S12 TrialPack** 配方产物 `trial:test_block` 无 McItemDef → `Mc.items.stack()` 静默走缺省 64、`get_def` 报错。W1 T4 "1 物品"时加 `items/trial_block.tres`（`place_block = &"trial:test_block"`）。
- **S13 `mc.gd:48-53`** `_exit_tree` 用 `queue_free()` 做"逆序释放"：延迟到帧末、靠队列顺序保序；退出时父节点级联已释放子节点。W1+ 若某服务 `_exit_tree` 需读 `Mc.xxx`，改显式 `remove_child(c); c.free()` 逆序，或注明依赖队列序。
- **S14 T2 缺口** `class_name` 全局可见，包里 `McBlocks.new()` / `McRecipes.register(...)` 可直接用类绕过门面，API 明禁但无 tripwire → 加 `\bMc[A-Z]\w*\.new\(` 扫 `res://packs/**`。

## 3 接口一致性核对表（类 → 登记成员 vs 实际 → ✅/❌）

| 类 / 单元 | 登记（§0 / registry） | 实际（代码） | 判定 |
|---|---|---|---|
| 门面 `Mc`（mc.gd） | 14 属性 + `version()`；无 class_name；autoload 恰 1 | 4 属性（blocks / items / recipes / packs，W0 子集）+ `version()`；无 class_name；`project.godot` 恰 1 项 | ✅ 面 · ❌ 属性可写（R4）· ❌ 版本口径（R1） |
| McBlocks | 6 | register / get_def / has / state / in_tag / register_tag | ✅ 签名 · ❌ `state()` 语义（R5） |
| McItems | 6（§3.2 文字残留 `ids`，S-18 已删） | register / get_def / has / in_tag / register_tag / stack | ✅（`stack` 钳 [0,max] 正确） |
| McRecipes | 4 | register / match / smelt_result / fuel_ticks（后两者 W1-10 占位：空栈 / 0，符合"无 → 空栈 / 0"） | ✅ 签名 · ❌ `match` 不裁包围盒（R2） |
| McPacks | 6 | load / unload / has / list + signal pack_loaded / pack_unloaded | ✅ 签名 · ❌ 导出 glob（R3） |
| McPack | 4（id / dir / _setup / _teardown） | 同；静态 T1 只见 2（S10） | ✅ |
| McBlockDef | 19 字 | 19 个 @export，名 / 类型 / 缺省（15 / −1 / none / cube / stone）逐条同 | ✅ |
| McItemDef | 8 字 | 8 个 @export，缺省 64 / ZERO / {} / 0 / "" 语义同 | ✅ |
| McRecipe | 10 字 | 10 个 @export | ✅ |
| McStack | 6 | item_id / count / data · is_empty / can_merge / with_count | ✅ 签名 · 🟡 can_merge 副作用（S3） |
| McBlockState | 6 | def_id / props · def / get_prop / with / is_air | ✅ 签名 · ❌ 不归一化（R5） |
| project.godot | plan §1.2 全部键 + 13 输入 | 13 动作键码正确（W87 / S83 / A65 / D68 / Space / Shift / Ctrl / LMB / RMB / E / Q / Esc / F3）；canvas_items + expand + integer；60 Hz / 8 步；gl_compatibility ×2；文本资源转二进制 | ✅ |
| TrialPack | plan §3.3 | manifest 逐字同；entry `extends McPack` 无 class_name；2 个 .tres 只引 public/，id 带 `trial:` 前缀 | ✅（S12 产物无物品） |
| api_registry.json | 28 类 / 176+1 / 53 字 | 28 行与 §0 逐行同（求和复核 176 / 53）；已实现 10 类成员数与代码一致；字段名与代码逐一对应 | ✅（S10 口径缝） |

## 4 修订清单

| # | 文件 | 动作 | 对应 |
|---|---|---|---|
| 1 | mc.gd:44-45 | `version()` → `return McPacks.API_VERSION` | R1 ✅ |
| 2 | mc_recipes.gd:104-108 | `_rows()` 后裁全空首尾行/列；TrialPack 加 `[".S.",".S."]` 回归配方 | R2 ✅ |
| 3 | mc_packs.gd:144-159 | `_collect_tres` 接受 `.tres.remap` 并 trim；跳过 `.` 开头目录 | R3 ✅ |
| 4 | mc.gd:12-15 | 4 属性改 getter-only（`var _x` + `var x: T: get: return _x`） | R4 ✅ |
| 5 | mc_blocks.gd:50-54 · mc_block_state.gd:28-34 | `state()` / `with()` 按 `def.properties` 校验 + 去缺省归一化；未注册 id 报错回空气 | R5 ✅ |
| 6 | mc_blocks.gd · mc_items.gd | `append=false` 拒破坏他包归属；`_missing` 改每回新实例或 const | S1 / S2 ✅ |
| 7 | mc_stack.gd · mc_block_state.gd | `has()` 守卫 + 头注释"可测性"改写；`with_count` 钳位 | S3 ✅ |
| 8 | mc_packs.gd | 注册表协议收成数组循环；manifest 解析失败报错；warning 移出循环；头注释写明 priority / 调用方排序契约 | S4–S7 ✅ |
| 9 | mc_recipes.gd | 注册期校验 pattern / key / cook_ticks；`#tag` 注册期 warning | S8 ✅ |
| 10 | api_registry.json · docs | totals 177；McPack 加 `virtuals`；plan A4 / §1.2 / §3.1、API §3.2 McItems 行同步 | S10 部分 ✅（registry 已改；S11 文档漂移属 docs/plan 文件，不在本次修订范围，留 W1 文档同步票） |
| 11 | packs/trial | W1：加 `items/trial_block.tres`（place_block） | S12 不采纳（本条报告自标 W1；等 W1 T4 "1 物品"票一并落地） |
| 12 | mc.gd:48-53 · test t2 | 逆序释放改显式 free 或注明；加 `Mc[A-Z]\w*\.new\(` tripwire | S13 / S14 ✅（S13 改显式 remove_child+free；S14 加进 t2-internal-refs.test.js 独立用例，只扫 packs/**） |

## 修复实测（2026-12-03 fix-w0-a）

- `node --test "test/mc-engine/**/*.test.js"`：29 tests · pass 28 · fail 0 · skip 1（gdlint 不在 PATH）
- `node --test test/mc-engine/godot-headless.test.js`：pass，GUT 4/4 脚本全绿（含新用例 test_review_a_revisions，R1/R2/R3/R5 断言 + 预期 push_error 已标 handled）
- `npm test`：3431 tests · pass 3429 · fail 0 · skip 2（gdlint / Godot 相关 skip 口径不变）
- 配套测试改动：T1 版本口径改断 `return McPacks.API_VERSION`（"0.1"）+ totals.members=177 口径 + 门面 getter-only 断言；T2 加 S14 `McXxx.new(` bypass tripwire（只扫 packs/**）；T3 由 `McItemDef.new().max_stack` 取结构缺省避开字面量 64
- 新增：`godot/tests/fixtures/broken_pack/`（零数据包 fixture，load 必红）、`packs/trial/recipes/trial_stick.tres`（R2 回归）、trial 方块 `properties={facing:[...]}`（R5 回归）
