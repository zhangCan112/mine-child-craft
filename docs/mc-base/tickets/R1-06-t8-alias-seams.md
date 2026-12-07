# R1-06 T8 别名式 seam 4 处
> 依赖：无（先于 R1-03 合）· 预估 0.5 d · 实现者 glm-5.3-flash · 上游：m1-5-plan §1.4 · W11-01 票尾第 5 条「别名式在引擎树 4 处未棘轮」· `test/mc-engine/t8-internal-seam.test.js` ALIAS_RE · `tools/t8-baseline.json` · 对应验收 ④
> 写域：`godot/mc_engine/internal/spawn_engine.gd` · `godot/mc_engine/public/mc_entity.gd` · `tools/t8-baseline.json` · `test/mc-engine/t8-internal-seam.test.js` · `godot/api_registry.json`（仅在 lead 批准新增公开成员时）

## 目标
引擎树 4 处「别名式私有缝」（`var ents := Mc.entities; ents._y`）逐处改掉或登记白名单带理由；T8 把别名式棘轮从 packs 扩到引擎树（基线 v3 `alias_seams`），packs 零容忍不变。

## 契约
1. **4 处实测**（2026-12-07 `ALIAS_RE` 扫 `godot/mc_engine/**/*.gd`）：`internal/spawn_engine.gd:134,135`（`ents._defs.has(id)` / `ents._defs[id]`，`ents := Mc.entities`）· `public/mc_entity.gd:848,857`（`ents._visual_cache.get / [def.id] =`，同文件 `McEntity` 跨类访问 `McEntities` 私有字典）。
2. **处置（按优先）**：
   - `spawn_engine.gd`：改用公开查询。若 `McEntities` 已有 `get_def(id) -> McEntityDef`（`rg "func get_def" godot/mc_engine/public/mc_entities.gd`）⇒ `if id != &"" and ents.get_def(id) != null and ents.get_def(id).category == category`（两次调用可提局部 `var def := ents.get_def(id)`）；**没有** ⇒ 新增公开 `get_def(id: StringName) -> McEntityDef`（M 179 → 180，须 lead 批；`api_registry.json` + `t1-api-registry.test.js` expected + `engine-api-v0.1.md` §3 同步），或退路 = 登记 v3 白名单。
   - `mc_entity.gd` 两处：`_visual_cache` 属 `McEntities`，`McEntity` 为其内部实现类（同模块 `public/`）——可提为 `McEntities._visual_template(id) -> Node3D`（私有函数，由 `mc_entity` 以 `Mc.entities._visual_template` 调用 ⇒ 命中 `SEAM_RE` 走 `counts` 棘轮 = **红**，不可）⇒ 要么公开 `visual_template(id)`（同上 M+1），要么登记白名单理由「同类内缓存，公开化会暴露模板 Node 生命周期」。
3. **T8 扩面**（`t8-internal-seam.test.js`）：新 `test('T8 别名式棘轮：mc_engine/app 命中 ⊆ alias_seams，总数只减不增')`——对 `mc_engine` + `app` 两树跑 `scanSeam().alias`；命中须在 `baseline.alias_seams[rel].members`（成员名逐个）且 `≤ hits`；登记无命中 = 过期须删；基线 `format: 3` + `regex.alias` 同源断言；红自证 +1（内联夹具 `var x := Mc.entities; x._defs.has(1)` 未登记 ⇒ 必红）。
4. **基线 v3**（`tools/t8-baseline.json`）：`format: 3`；`alias_seams: { "godot/mc_engine/internal/spawn_engine.gd": {hits: 2, members: ["_defs"], reason: "…"}, "godot/mc_engine/public/mc_entity.gd": {hits: 2, members: ["_visual_cache"], reason: "…"} }`——**仅当 2 保留**；改掉的不登记；`alias_seams_total` = 实测。
5. **packs 零容忍不变**：`T8 packs 零容忍` 用例不动，仍三规则零命中。

## 验收
1. `node --test test/mc-engine/t8-internal-seam.test.js` 全绿（+1 用例）；`T8: alias 总量 ≤ 基线` 打印；红自证 5 类 → 6 类。
2. 引擎树别名 4 处：改掉 N 处 + 登记 (4−N) 处，票尾逐行写处置与理由。
3. `npm run test:fast` 绿；若新增公开成员：T1 M 180 / `api_registry.json` / 文档 §0 §3 §9 同步且 lead 已批（票尾写批准人）。
4. `GUT(unit/test_spawning.gd)` **不在本票跑**（不占 Godot 窗口）；改动为纯等价替换，由 R1-03 全量覆盖——票尾注明「待 R1-03 全量验证」。
5. 票尾 `## 实测记录`：4 处处置表、基线 v3 diff 摘要、偏差。

## 不要做
- 不动 packs；不放宽 `SEAM_RE` / `REFL_RE` / `PARAM_RE`；不改 `counts` 48 / `param_seams` 37。
- 不新增白名单条目超出上述 2 文件 4 处；不改 `t2-patterns.json`。
- 不改 `_visual_cache` / `_defs` 的语义与生命周期。
- 不运行 Godot（纯 Node 门禁 + 源码等价替换）。

## 提示
- `ALIAS_RE = /(?:var|const)\s+(\w+)\s*(?::=|=)\s*Mc\.[a-z]+\b/g`，命中 `new RegExp('\\b' + alias + '\\._[a-z]…')`——改掉别名后须 `rg "ents\._" godot/mc_engine` 复核零命中。
- `spawn_engine.gd:134` 上下文：加权抽 id 后校验 def 存在与类别；`get_def` 返回 null 即「不存在」，语义等价于 `_defs.has`。
- 基线 JSON 含中文 `comment`（UTF-8，LF，无 BOM——conventions 文本卫生门禁）；用 `write` 工具整文件写，勿用 PowerShell 重定向。
- 提交消息避免 `~` `#` em-dash。

## 实测记录
（实现者填：4 处处置表、基线 v3 diff、lead 批准（若有）、偏差，≤ 15 行）
- 处置表（2026-12-07，lead 裁决零新公开成员，M 保持 179 ⇒ 4 处全登记，N=0 改 / 4 登记）：
	1. `internal/spawn_engine.gd:134 ents._defs.has(id)` → 登记（`McEntities` 无 `get_def`，实测 rg 零命中）
	2. `internal/spawn_engine.gd:135 ents._defs[id]` → 登记（同上）
	3. `public/mc_entity.gd:848 ents._visual_cache.get(def.id)` → 登记（公开化暴露模板 Node 生命周期）
	4. `public/mc_entity.gd:857 ents._visual_cache[def.id] =` → 登记（同上）
- 基线 v3 diff：`format 2→3`；新增 `alias_seams`（2 文件，members `_defs`/`_visual_cache`，hits 2+2）+ `alias_seams_total: 4`；comment 补 v3 历史；`counts` 48 / `param_seams` 37 / `reflect_counts` 不动。
- 测试：新用例「T8 别名式棘轮」+ 基线 format 断言 2→3；红自证 6 类（+别名白名单外）。实测打印 `T8: alias 总量 4（基线 4，文件 2）`；「塞坏例即红」已自证（mc_items.gd 临时插 `var zz := Mc.entities; zz._defs` ⇒ 新用例红 2 处问题，已还原复核绿）。
- 偏差 1：实扫两树 alias 命中 5 处非 4——第 5 处 `break_settlement.gd:35 e._v` 为 ALIAS_RE 对已登记 param_seams 缝（接收者 e + 成员 _v）的复捕；处置 = 测试内归 param 棘轮不重复计（`aliasCoveredByParam`），该文件不在本票写域未改源。
- 偏差 2：`npm run test:fast` 41/42 绿，唯一红 `gdlint` 为全库既有失败（block_updates / chunk_mesher 等未触碰文件，gdlint 4.5.0），归 R1-05 工单，本票无关。
- T8 全套件 7/7 绿；GUT 未跑（按票）；改动为登记 + 门禁，源码零改动 ⇒ 「待 R1-03 全量验证」无运行时风险面。
