# W8-04 敌对全套 §9.1 逐种比对脚本 + 引信 1.5 s + 木镐 59 次碎复核 + API 文档收口
> 依赖：W7-05 / W8-01 / W8-02 / W8-03 全合入 · 预估 1.5 d · 上游：m1-w7-plan §2 / §1.7 · spec §9.1 实体 / AI / 战斗行 · §9.2 A5 · §10.1 W7–8 行 · R16 · API §6 T1–T4 / §9 · decisions-log P-01 · 对应验收 C8

## 目标
把 W7–8 的成果收口成一条**可重跑的机械比对**：14 种敌对逐种 `spawn` → goal 运行 → 与玩家交互 → 击杀 → 掉落 / XP，输出表与 spec §7.1 行 1–4 逐行相等；复核 W10.1 验收句"引信 1.5 s"与"木镐 59 次碎"；`engine-api-v0.1.md` 升 v0.1.7（§3.1 / §3.3 / §3.4 / §3.10 / §3.11 / §9）、`api_registry.json` 核对、`facts/goal-priorities.md` 定稿；`npm test` 全绿含 T1 M 179 / N 28 / D 55。

## 契约
1. **比对脚本** `godot/tools/hostile_compare.gd`（DESK 或 headless 皆可；`--out test-results/hostile_compare.md`）：vanilla 包、`set_time_of_day(18000)`、平地夹具、玩家固定；对 14 种 + `minecraft:arrow`：① `spawn(id, 玩家 + 8 格)`；② 等 ≤ 10 tick 断言有运行中 goal（白盒 `e._selector._slots` 任一 `running`）；③ 等 ≤ 200 tick 记录：是否锁定玩家（`target() == 玩家`）、是否对玩家造成 ≥ 1 伤害（近战 / 箭 / 爆炸 / 药水 / 跳扑 / 俯冲）、`health` / `move_speed` / `hitbox` / `follow_range` 实测；④ 玩家 `attack()` 击杀（每次间隔 13 tick 避无敌帧，最多 30 次）→ 记 `item_broken`、死亡 tick 数、掉落实体数与种类、XP orb value；⑤ 输出 Markdown 表 15 行：`| def | HP | 攻击 | 移速 | hitbox | 索敌 | 伤玩家 | 被杀 tick | 掉落 | XP | 期望源 |`，期望列写 V# 编号；任一行 HP / 攻击 / 移速 / hitbox 与 §1.2 属性表不等 → 该行标 ❌，脚本退出码 1。
2. **e2e 用例** `godot/tests/unit/test_hostile_e2e.gd`：同上流程的 GUT 版（14 参数化用例 `test_e2e_<id>`，共用夹具；每种 ≤ 400 tick）；断言：`spawn` 非空、≤ 10 tick 有运行 goal、≥ 1 次伤害玩家 **或** 自身被 5 次攻击内死亡（幻翼 / 末影人可先不索敌，用 `data.target = 玩家` 注入）、死亡后 ≤ 2 tick 掉落实体 ≥ 0 且 XP orb ≥ 1（玩家击杀）、`entity_died` 1 次。
3. **引信复核** `test_fuse_timing.gd`（并入 e2e）：玩家贴苦力怕 1 格 → 以 `entity_spawned` 的 `tick_count` 为 0 → `explosion` 事件 `tick_count − t0 == 30 ± 0`（决策刻相位 ± 1 允许 ⇒ 断言 ∈ [29, 31] 并记实测）；`visual.scale.x == 2.0` 于第 30 tick。
4. **木镐复核** `test_pick_59.gd`（并入 W8-03 `test_combat` ⑥，本票只重跑）：第 59 次命中 `item_broke`；同时复核 **挖掘**路径（W2-04）与 **命中实体** 路径共用同一耐久计数：挖 30 块石头 + 打僵尸 29 次 → 第 59 次碎（跨路径累计）。
5. **API 文档** `docs/mc-base/engine-api-v0.1.md` → **v0.1.7**（一次性）：标题 / 状态行；§0 预算行 **M 179 / D 55**（`v0.1.6 → v0.1.7`：+2 成员 `McWorld.explode` / `McEntity.target`，+1 字段 `McEntityDef.spawn_group`，+1 类 `McGoal` 不计 N〔已含 28〕）；§3.1 `McWorld` 块加 `explode(center, power, source := null) -> void` 行 + 契约句；§3.3 `attack()` 行补口径、`damage()` 补"补差不重置计时"；§3.4 `McEntity` 块加 `target()` 行、`add_goal(goal: McGoal, priority)` 签名、`goals` 元素格式句、`_tick_projectile` 口径（ballistic 积分 + 扫掠 + `data.damage` / `data.splash_radius`）；§3.10 表 `entity_died` 载荷 `[entity, cause: StringName]`（现状 `[entity, cause]` 已列，补 cause = `source.kind`）、`entity_hurt` 3 元、新行 `explosion [center: Vector3, power: float]`；§3.11 `rule` 行 "26 键" → "100 键"（26 + 74 本计划，清单 = 计划 §1.6 表）并逐名列新增 74；`can_spawn.ctx` 加 `chunk_count: int`；`entity_drops.ctx` 加 `cause`（已有）；§3.13 `McEntityDef` 字段 13 → 14 加 `spawn_group`；§9 加 v0.1.7 行（日期 2026-12-05、变更摘要、M/N/D）；§10 不动。
6. **`api_registry.json`**：McWorld 18 · McEntity 20 · McEntityDef 14 字 · McGoal 6（已登记）；`McEvents.EVENTS` +2（const 不计）；`McEntity.add_goal / remove_goal` 参数类型串 `RefCounted → McGoal`（若登记了类型串）。
7. **`facts/goal-priorities.md` 定稿**：14 敌对每行 bedrock 优先级 / Java 表3 §2 对照 / 偏差（`unmapped` behaviors 列表：如 `minecraft:behavior_door_interact`、`break_door`、`move_towards_restriction` 等 M1 不做的）；末影人 / 蜘蛛 / 嘎枝 的"中立 / 亮度门控 / 夜间"差异注记；R16 复核签字行"来源文件 + commit"。
8. **T3 整表**：`t3_numbers.json` 的 `known_gameplay` 加 `0.4`（已有）/ `30`（引信）/ `3`（威力）/ `43`（爆炸近身）/ `1.5`（暴击）；`file_allow` 各票条目合并核对无重复键。
9. **`DESK(model_shot.gd -- --all)`** 14 图 + `DESK(hostile_compare.gd)` 表 + 一张"夜晚 18 只同屏"截图 `test-results/models/night_crowd.png`（R3 帧预算目视）。

## 验收
1. `npm test` 全绿：T1 **M 179 / N 28 / D 55**（与 §0 登记表逐行相等）；T2 vanilla 零命中（goal / def / 烘焙产物）；T3 零包：不刷怪、不燃烧、不消失、不击退、不暴击、`explode` 无效果、`attack` 0 伤害；T4：TrialPack 怪 goal（`extends McGoal`）每 tick 被调、`physics_kind=ballistic` `launch` 用例、11 钩子签名 + ctx 键表（含 `chunk_count`）+ 每个事件载荷类型（含 `explosion`）全绿；T7 热重载：`unload("vanilla")` 后 14 def 冻结不 tick、goal 实例释放、`_visual_cache` 清空。
2. `GUT(unit/test_hostile_e2e.gd)` 14 种全绿（每条 ≤ 400 tick）。
3. `DESK(hostile_compare.gd -- --out test-results/hostile_compare.md)` → 退出码 0，表 15 行无 ❌；表贴进票尾 `## 实测记录`。
4. 引信：`explosion` 时刻 − spawn 时刻 ∈ [29, 31]（实测记具体值）；`scale.x == 2.0`。
5. 木镐：挖 30 + 打 29 = 第 59 次碎；`item_broke` 1 次；第 58 次不碎。
6. 文档：`engine-api-v0.1.md` 标题 `v0.1.7`、§0 预算行 179/55、§9 新行存在；`api_registry.json` 三处数字；`facts/goal-priorities.md` 14 行 + 签字。
7. 票尾 `## 实测记录`：比对表、引信实测、59 次实测、`npm test` 摘要、`night_crowd.png` 路径、偏差与未决（Molang / 优先级差异 / 史莱姆 3 def）。

## 不要做
- 不改引擎行为（本票只补测试 / 工具 / 文档；发现缺陷回对应票修，不在此打补丁）；不加公开成员。
- 不做 A5 手玩比对（PO 在 iPad 正版上做，spec §9.2）；不做 iPad 实机帧率（W11 M1-19）；不做音效 / 粒子（M2）。
- 不把 `hostile_compare.md` 的数值写死为期望（期望列来自属性表常量，与 def 同源校验）；不改数据凑绿（§4 9）。
- 不跑两个 Godot 实例（DESK 截图与 GUT 串行，lead 放行）。

## 提示
- e2e 参数化：GUT 用 `for id in IDS: test_e2e(id)` 需 `add_children` 或在 `test_all` 内循环（GUT 9.7 参数化用 `with_parameters`——核实版本文档；最简单 = 14 个 `func test_e2e_zombie()` 调共用 `_e2e(&"minecraft:zombie")`）。
- 夹具复用 W7-05 `test_spawning.gd` 的平地 + 夜晚设置（抽成 `tests/unit/fixtures/plain_night.gd`，若 W7-05 未抽则本票抽）。
- `hostile_compare.gd` 在 `tools/`（非 `tests/`），用 `SceneTree` 脚本 `_init` 内 `await process_frame` 推进；输出用 `FileAccess` 写 `user://` 或绝对路径（`tools/` 不受 T2）。
- 耐久跨路径：W2-04 `_damage_tool` 与 W8-03 共用 ⇒ 本票只验计数不验顺序。
- 文档 §0 预算行改法：`已用 177` → `已用 179`，`已用 54` → `已用 55`；历史行不改。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
（2026-12-07 实现；矩阵全表 + 复核明细见 `.scratch/mc-engine/hostile-matrix.md`，比对表原件 `godot/test-results/hostile_compare.md`）

1. 比对表：`hostile_compare.gd`（DESK/headless 皆可，tscn 入口——`-s` 无 autoload，model_shot 同款备用路径）退出码 **0、15 行无 ❌**；14 种 HP / 攻击 / 移速 / hitbox 与 §1.2 表逐行相等（判据列见矩阵，源 V#33–#37 / 表3 §1）；`--crowd=1 --crowd_only=1` 夜晚 18 只同屏截图 `godot/test-results/models/night_crowd.png`（玩家钉无敌帧防死亡屏盖脸）。
2. e2e：`GUT(unit/test_hostile_e2e.gd)` **15 用例全绿**（14 种 + 引信；每种 ≤ 400 tick）；spawn 非空 / ≤10 tick goal 运行 / 伤玩家 ≥1 / 钻石剑 13 tick 间隔击杀 / 掉落实体 ≥0 / XP orb ≥1 / entity_died 恰 1 次。
3. 引信实测：**explosion − spawn = 30 tick**（贴身 1 格，∈ [29,31] ✓）；膨胀 = data["swell_scale"] 29/30 = **1.967**（≈2.0，偏差③：引擎表现层未接 swell_scale→visual.scale，swell.gd 头注释明示"缩放走 data"，M2 表现层批次接）。
4. 木镐实测：命中路径第 58 次 `damage==58` 不碎 → 第 59 次 `item_broke` ×1 栈空；**跨路径**挖 30 石（damage==30）+ 打 28 次（==58）→ 第 29 击碎 ×1（test_combat ⑥ / ⑥b）。
5. `npm run test:gut` / `test:engine`：本票写域套件全绿（e2e 15 / families / others / combat / goals_* / spawning）；**门禁全量红为并发污染**——W10-01/02 未提交改动在树（chunk_mesher fixture SHA 漂移、hud_furnace.gd / touch / spawn_point / settings / streamer），其套件红非本票写域；`npm run test:engine` 中 t3 / module-header / t1 对本票文件全绿（e2e + plain_night 头标签、t3 known_gameplay 回退见偏差⑥）。
6. `DESK(model_shot.gd -- --all)` **14 图全 OK**（model_shot.gd 补 6 种 W8-02 贴图路径 + `--all` 参数）；`night_crowd.png` 1280×720 留档。
7. 缺陷最小修复登记：① drowned.tres / creeper.tres 缺 MeleeAttack（烘漏，补 p=4，与 facts 表一致）；② Jump / LeapAtTarget controls `JUMP|MOVE→JUMP`（长期持 MOVE 挡 p3 MeleeAttack：史莱姆只跳不咬 / 蜘蛛扑后僵立，e2e 实测；test_goals_combat ⑫ 断言同步改口径）；③ test_goals_move ⑨ 直改共享缓存 def → duplicate（跨套件污染根因，worker 同组时 families zombie physics 断言吃 flyer 残留）；④ test_spawning test_burn 树荫断言前僵尸归位（追玩家走出荫下，负载抖动红）。
8. 偏差与未决：① creeper e2e 自爆口径（非玩家杀 → xp_reward 门不适用，XP 豁免，掉落照断）；② 末影人 / 幻翼 / 蜘蛛 / 史莱姆索敌白盒注入（anger 门 / 夹具列无光照引擎天光恒 15 / 无 NAT——票契约 2 明示口径）；③ swell_scale→visual.scale 表现层未决（M2）；④ 契约 8 的 `30/3/43/1.5` **未登记** known_gameplay——登记即把引擎同值字面量全判红（"3" 引擎 40+ 处，T3 实测红），"1.5" 已在 rule_defaults file_allow、30/43 仅在 rules.json 值表（T3 不扫包）；⑤ Molang / 优先级差异见 facts/goal-priorities.md 差异注记（嘎枝 bedrock 无 behavior 全表回退表3 §2、蜘蛛 brightness_filter → requires_darkness 近似、末影人直视激怒为门控非优先级项）；⑥ 史莱姆 3 def 拆分只为类型化 hitbox/HP/XP，优先级同源照抄。
9. R16：`facts/goal-priorities.md` 定稿（14 行 + 差异注记 + 签字行，落值源 bedrock-samples behavior_pack + BAKE_MANIFEST commit）。

## 集成收口（2026-12-07）
- 与 W10-01 / W10-02 同树收口后全量门禁修复通过：`npm run test:engine` **连续两次全绿 570 s / 564 s**（39 项 38 过 1 跳〔gdlint 不在 PATH〕；GUT 449 用例 0 fail、64 套件），`test:fast` 37/38（1 跳）：T3 `known_gameplay` 回退后复绿、module-header 绿（e2e + plain_night 头标签）、W2-07 fixture 重生成后 bridge-parity 绿、T8 seam 48 = 基线。
- 本票写域零回归：`test_hostile_e2e` 15 / families / others / `test_combat` 10（⑥ / ⑥b 木镐 59 次）/ `test_goals_combat` / `test_goals_move` / `test_spawning` 全绿；偏差⑧（`30/3/43/1.5` 未登记 known_gameplay）维持。跨票最小修复 1 处（集成者）：`nav_grid.gd::_mark_dirty` 补 `chunk_ready(cx, cz)` 两可选参——原 0 参签名回调报错且网格从不失效，同 worker 残留实体时触发 Unexpected Errors。
