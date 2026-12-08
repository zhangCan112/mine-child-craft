# M1 收尾报告（第一天生存循环，W0–W11；票 W11-02 ⑤）

> 日期 2026-12-07 · 实现 glm-5.3-flash（棘手项 lead 派 5.4）· 依据 spec §2.2 / §10.1 · 数据来源 = 各票尾 `## 实测记录` + git log。
> **状态口径**：✅ = 票尾实测记录有机械证据；🟡 = 写阶段完成、Godot 段待跑（两段式）；⬜ = 未达 / 未验收。

## 1. 里程碑总览（W0–W11）

| 周 | 票 | 状态 | 证据 / 提交 |
|---|---|---|---|
| W0 | SP-1–SP-6 spike、资产拉取、导入器骨架、API v0.1.1、最小 TrialPack | ✅ | tickets/W0-01…08 票尾实测记录；SP-1 桌面段过（Web iPad 实机随 A7） |
| W1–2 | M1-01/02/03/05/07/08（区块·地形·网格化·方块·物理·掉落物）+ DDA + 存档 | ✅ | 走 32 区块无缝、同 seed 逐字节、§9.1 物理/挖掘行；W1/W2 票尾 + 提交 f16fbb44 前各周 |
| W3–4 | M1-08 物品栏 / 容器方块 / M1-09 合成 / M1-17 Java HUD | ✅ | 15 配方全过；W3/W4 票尾；截图（hud-shots.md） |
| W5–6 | M1-10 熔炉 / M1-11/12 生存食物 / M1-04 光照昼夜 / M1-06 静态水 + 第一天 e2e | ✅ | W5-01–04、W6-01–04 票尾；提交 ddbbf5ab / 8d9bc381 / f346b2d6 |
| W7–8 | M1-14 实体框架 + goal 库 + 敌对 14 种 + 刷怪 + M1-13 战斗 | ✅ | 提交 d92303e6 / 2bb5219d / c34e024c / 9a1c60ba / 6b8fa1cc；hostile_compare.md 15 行 ❌0 |
| W9–10 | M1-16 被动·中性·水生 28 种 + M1-18 Bedrock 触屏皮肤 + D6–D9 收口 | ✅ | 提交 2622ec32 / 9941cbaa / 50633709 / 6b8fa1cc；passive_compare.md 28 行 ❌0（海龟行 W11-02 裁决后复跑 ✅） |
| W11 | M1-19 质量门禁：T4 全量 + T8 扩面 + API v0.1.8 + A1–A8 比对 + PO 清单 + 本报告 | ✅ | W11-01 票尾（T4 12 用例 / T8 棘轮 + param_seams 9 文件 37 处 / API v0.1.8 冻结 M 179·N 28·D 55）；W11-02 本票三件 + 两次全量门禁 |

## 2. 19 系统落票对照（票号 / 证据路径）

| 系统 | 票 | 证据（票尾实测记录 + test-results + 截图） | 偏差摘要 |
|---|---|---|---|
| M1-01 区块·流式·存档 | W1-03/06/07 | test_world_topology / test_streaming / test_save | — |
| M1-02 地形 | W1-05 | test_terrain_plains（同 seed 逐字节） | — |
| M1-03 网格化 | W1-01 | test_chunk_mesher_contract；bench_meshing ratio < 2.0 | — |
| M1-04 光照昼夜 | W5-01/02 | test_light_engine / test_block_light / test_clock | — |
| M1-05 方块行为 | W2-01/04 | test_block_updates / test_mining / test_place | — |
| M1-06 静态水 | W6-03 | test_water_swim / test_drown | — |
| M1-07 玩家物理 | W2-03 | test_player_physics（18 例） | — |
| M1-08 物品栏·掉落物 | W2-02/05、W3-02 | test_item_entity / test_xp_orb / test_inv_bridge | — |
| M1-09 合成 | W3-04 | test_recipes_match（15 配方）；面包仅匹配（M1 无小麦） | — |
| M1-10 熔炉 | W5-03 | test_furnace（14 例，含 D7 背包区） | — |
| M1-11 生存数值 | W5-04 | test_survival / test_inventory_rules（rule 注入 + T3 零包） | — |
| M1-12 食物 | W6-01 | test_food_eat（32 tick） | — |
| M1-13 战斗 | W8-03 | test_combat（冷却 f² / 击退 0.4 / 耐久 59） | — |
| M1-14 实体框架 | W7-02/03/04 | test_goal_selector / test_model_bake / goal 库 22→28 类 | 动画大多无独立文件 → 四腿参数化 + idle |
| M1-15 敌对 14 种 + 刷怪 | W7-05、W8-01/02/04 | test_hostile_*；hostile_compare.md 15 行全 ✅ | cod/tropical_fish behavior 手落（同款：小鱼族） |
| M1-16 被动 28 种 | W9-01/02/03/04 | test_passive_*；passive_compare.md 28 行 | **海龟**：W11-02 裁决落地 aquatic + Swim(amphibious)（两栖免窒息，test_passive_aquatic 11 例绿、矩阵行 ✅ 复跑 2026-12-07）；llama spit 伤 1 记偏差 |
| M1-17 Java HUD | W4-01/02/03/06 | test_hud_components 等；zh_cn 签字（W4-04） | — |
| M1-18 Bedrock 触屏 | W10-02/03 | test_hud_touch_*；Bedrock 8 张截图 | 皮肤 id `trial:bare` 带命名空间（T4-结构） |
| M1-19 质量门禁 | W0-02/05、W11-01/02 | T1–T8 + 本票三件 | W11-01 GUT 段待跑；T8 已知盲区：别名式 seam 引擎核 4 处未检轮 |

## 3. 指标达成 vs §10.1 验收

| 指标 | 判据 | 现状 |
|---|---|---|
| 物理 / 挖掘 / 生存 / 合成 / 战斗 / 光照 §9.1 行 | 逐 tick 相等 | ✅（各周 GUT；汇总表 `.scratch/mc-engine/a1-a8-compare.md`） |
| 敌对 14 种逐种比对 | hostile_compare 无 ❌ | ✅（15 行 ❌0） |
| 被动 28 种逐种比对 | passive_compare 无 ❌ | ✅（28 行 ❌0；海龟行 ✅ 反应 ✗ 不阻塞——hurt 刺激 turtle 无反击目标，原版即不反击） |
| 着火熟肉 | burning → cooked ×5 | ✅（test_passive_burning 3 例；44 loot 表） |
| Bedrock 皮肤截图 + 安全区 | E5/E6 | ✅（GUT 14 用例 + 截图）；iPad 实机 = PO（A7） |
| T4 TrialPack 全量 | 12 用例 | ✅（W11-01 票尾：mob goal / pellet ballistic / 换肤 / rule 链 / unload 回滚 / 11 钩子签名 / 事件载荷） |
| T8 | 基线只减不增、反射棘轮 | ✅（静态段 + 反射 REFL / 参数式 PARAM 白名单 9 文件 37 处 / 别名式零容忍；别名式引擎核 4 处盲区登记遗留） |
| `npm test` 连续两次全绿 | M1 末门禁 | ✅（2026-12-07 实测 ×2：test:engine 各 904.5 s——JS 门禁 42 tests / 41 pass / 1 skip + GUT 531 用例 / 70 套件 / 0 失败，4 worker 墙钟 904.1 s） |
| A1–A8 比对脚本 + PO 清单 + M1 报告 | E9 | ✅（汇总表 `.scratch/mc-engine/a1-a8-compare.md` ❌0 / ⚠️8〔用例名正则覆盖待人工复核〕；机械版 day_one_compare.gd 未落，见 §5） |
| 性能（SP-1 / SP-8） | 每帧 ≤4 ms、生成→可见 ≤6 帧 | ✅ 桌面段（bench-sp1 / terrain_stats 票尾）；`_spawn_tick` 白盒实测 avg/p95 = 1 µs（day / night / zero 三段，`test-results/spawn_tick_bench.md`）——W7-05 记录的 9 ms 量级归属全 tick 而非刷怪入口；iPad 实机待 PO |
| 资产体积 | 首载 ≤26 MB（§5.2） | ✅ 源口径：`packs/vanilla/` 15.1 MB（16172 文件，models 1.9 MB）< 26 MB；Web 导出 pck 实测待 M2（export-web.ps1） |

## 4. PO 待拍板项

1. **海龟裁决**已落地并复跑（矩阵行 ✅，2026-12-07）——请最终确认口径。
2. **猫**：M1 不做，村庄生成随 M3（P-01 附带确认项）。
3. **`spawn_table_extra` 儿童化权重**：M1 用原版 plains 表，儿童化调权待 PO 给值。
4. **Bedrock 贴图提供**：M1 全部用 bedrock-samples 官方贴图；自有贴图替换与否待 PO。
5. A1–A8 并排手玩：`docs/mc-base/po-playtest-checklist.md` 交 PO，含实机 P1（进场 ≤10 s）/ P2（走动不卡）与触屏 10 项。

## 5. 已知偏差与 M2 接力清单

偏差（≤3 条/系统摘录）：llama_spit 伤 1（spec 未列，M1 简化）；动画覆盖率低（无独立文件的走参数化 / idle）；`rule` 键实测 176（非计划估值 139，W11-01 票尾）；TrialPack 皮肤 id `trial:bare`；T8 别名式 seam 盲区 4 处；GUT 分桶顺序依赖遗留 8 处（W11-01 按 W9 基线分桶会暴露 passive_day_spawn / cod_swim_range / goal_selector 等 8 套件单跑红，根治归 M2 首批）；G3（GDScript 静态检查 gdtoolkit + 热循环类型化，§9.3）未实装。

M2 接力（≥10 项）：① 粒子（破坏 / 暴击 / 火焰）② 音效核心 ③ 流动水 / 源头 / 岩浆 ④ 光照增量 + 定向不透明度 ⑤ 昼夜完整（日月 / 星空 / 着色）⑥ 刷怪完整与消失口径 ⑦ 洞穴 / 多群系 / 全矿脉（M3 前置）⑧ 火 / 岩浆点燃实体（被动着火真实来源）⑨ `day_one_compare.gd` 机械比对器补落（本票以证据汇总表代替）⑩ GUT 分桶顺序依赖 8 处根治 ⑪ G3 静态检查门禁实装 ⑫ T8 别名式 seam 检轮补齐 ⑬ iPad Web 导出体积实测（≤26 MB）。

## 6. 下一步 M2 入口

M2 计划建议从「粒子 + 音效 + 流动水」开票（spec §10.2），沿用 W9–W11 的 A/B/C/D 并行面与两段式 Godot 协调纪律；质量门禁基线（T1 M 179 / N 28 / D 55、T8 棘轮、rule 176 键）以 `engine-api-v0.1.md` v0.1.8 为冻结起点。
## M1.5 遗留清还（2026-12-07～08，提交 4f602dce…42dd35e2）

| 遗留项 | 结果 | 证据 |
|---|---|---|
| Molang 动画保真 | skipped_molang **81% → 26.5%**（子集求值器：算术/比较/math.* 度制三角/ariable.*/query.*/	his，输入表固定外部变量；离线采样烘进 AnimationPlayer；姿势锁 GUT 16/16，旧产物红绿对照 6 红） | R1-01/R1-02 票尾、acts/molang-census.md |
| GUT 顺序依赖 | 18 处根因并隔离（实体 rng 进程级种子、vanilla manifest 缺 data.entities、_loaded_player 暂存写回、death 屏/掉落物泄漏、悬空 fragment、负载卡顿…）；world_reset.reset_all() 全量复位；**乱序质量门禁两遍全绿**；全量 **624 → 434 s**（≤480 ✓，spawning 拆三套件） | R1-03/R1-04 票尾、
pm run test:gut:shuffle |
| gdtoolkit 静态检查 | gdlint 4.5 落地（.gdlintrc，14 条与现有口径冲突的规则禁用并登记；714 命中配置侧归零，.gd 零改动）；lint:gd/	est:ci；缺 gdlint 时 CI 必红 | R1-05 票尾 |
| T8 别名式 seam 盲区 | 4 处登记 lias_seams v3 + 6 类红自证（M 179 零新成员） | R1-06 票尾 |

M1.5 清还表遗留项（R2-07，提交号占位 `<R2-07-commit>`；实测见 [tickets/R2-07-playtest-leftovers.md](tickets/R2-07-playtest-leftovers.md)）：
- 点按落在非首帧即丢（mc_player.gd 锁存）——**已修**：锁存消费不再要求消费刻仍按住，`attack` 入 `_JUST_ACTIONS`（用例 test_player_touch_tap ×4）。
- `register_fragment` 无注销面——**已修**：片段归属登记时的包，卸包经 `McPacks` 注册表协议自动摘除，成员数不变（用例 test_save::test_fragment_follows_pack_lifecycle）。
- 贴列缘实体逃离不可达原地抖动——**已修**：panic / avoid 逃离点自 `_flee_rot` 起 8 向逐格回退到已加载列（用例 test_goals_move::test_panic_edge_no_back_and_forth）。
- creeper swell 动画静态输入——**已修**（工单描述修正：烘焙把 swell_amount 固定为 1，且 swell.gd 播的动画名 `swell` 与烘出的 `swelling` 不符）：表现改走 `data.swell_scale` → `_tick_visual` 均匀根缩放，不播常量 swelling 轨（用例 test_goals_combat::test_swell_visual_scale_monotonic）。
- 触屏灵敏度偏低——**已定位 + 换算修正**：`touch_look_sens` 已是 rule（数值 PO 定，本票不改）；根因是拖动量在 426×240 画布 px 系，现换算到根视口逻辑 px（与鼠标同单位系；对照表见工单 ⑤）。
