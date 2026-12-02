# r8a 审计报告 · 方块生命周期与级联、液体、门窗、细件、TNT

审计员：aud-mechanics · 2026-12-02 · 对象：`docs/godot-reset/requirements/r8a-adventure-blocks-fluids-doors.md`
抽查 18 条（✅15 / ⚠️2 / ❌1）· 修正 6 处 · 新增 1 条（Q1-注归属裁决）· §6 移动 1 条 · 调级 0 条

## 1. 抽查表

| ID | 结论 | 说明（来源核实） |
|---|---|---|
| FR-001/003 树倒/叶落 | ✅ | block-lifecycle P1/P15/P4、D1 `need:{id:5,dist:4}`；cascade-core:15/150 taxicab 实现；config.js:767 `need: {id: 5, dist: 4}` |
| FR-002 接地判定 | ✅ | cascade-core:133「y=0 兜底或脚下实心非组件成员」；block-lifecycle 速查表 :145–149 |
| FR-004 薄块脱落/wall 旗标 | ✅ | cascade-core:7–11/209–238；config.js:466 火把 `wall: true` |
| FR-005/006 沙沉/放置触发面 | ✅ | cascade-core:22「放置仅 fall 旗标」、:285 cascadePlace；config.js:768 `fall: true` |
| FR-007 身份原则 | ✅ | cascade-core:20–21 头注逐字；block-lifecycle P2 |
| FR-008 世界卫生清扫 | ✅ | block-lifecycle D9 :234–259（不动点/逐块记 edits/78.6 万格/advRescanSaplings 之前）；cascade-core:28 cascadeSweep |
| FR-009 级联记账 | ✅ | adventure-core.js:3565–3570 逐字（移动两格/quest 旗标 TNT 链传 false） |
| FR-011/012 液体流动/消退 | ✅ | liquid-design D4.2/D5；config.js:209–212 FLUIDS 直抄（水 ticks 5/maxEmpty 7/slope 4；岩浆 ticks 30/dropOff 2/maxEmpty 6/slope 2） |
| FR-013 无限水 | ✅ | liquid-design D4.5 :105；config regen:true/false |
| FR-014 混合表 | ✅ | liquid-design D4.4 :94–101（黑曜石 31/圆石 4/石头） |
| FR-015/016 冲毁/界外 | ✅ | fluid-core.js:42–57（thin∧¬solid 入 flow/wash；solid thin 不入）、:29 界外不可流入 |
| FR-017 液体物理 | ✅ | liquid-design D9 :144–151；config FLUID pushSpeed 1.39/airMaxS 15/drownDps 2/lavaDps 4/lavaTickS 0.5 |
| FR-019–021 门/窗/双门 | ✅ | door-window-design :10（配方 3 扇/16 板）、:104–108（四向+目标态）、:102–103（门洞拒关/怪物不查）、:51–55（硬度 3.0/0.3）、:165（3/16） |
| FR-022–025 配对破坏 | ✅ | paired-block-core.js 全文 87 行：:28–45 门三补发口径、:54–71 床正典形+身份门、:77–83 行表小箱先大箱 |
| FR-026–029 细件 | ✅ | config.js:680–718（83–97、facing 0–3、叠整块 85/88 无 shape）；cascade-core:48–53 topFlat；ADR 0028 D1–D3 |
| FR-030/031 TNT | ❌→已修 | 原 FR-030/031 与 R8b FR-060–063 **完全重复**（引信/半径/掉落率/怪物伤害两处各写一遍）；裁决归 R8b，r8a FR-030 改为「级联/配对第三移除点」跨域事实，FR-031 改指针条 |
| §2 级联旗标行号 | ⚠️ | 原写 config.js:756-768，实为 **:766-768** 三行 Object.assign（±20 内，已精确化） |
| §6 ADR 0004 定性 | ⚠️ | 标题「附两条需求侧承诺」但正文列三条（计数不一致）；第三条「非流体 lv 恒 0」实为不变量级需求却未升格——已修正标题与定性，并把它从右栏「实现偶然」移到左栏 |
| Q1 功能包数 | ❌→已修 | mechanism-research §8 :361–373 实为 **10 个功能包**（P0×2/P1×3/P2×3/P3×2），原写 7 |
| Q1 红石从未落地 | ✅ | `js/` 全目录 grep「redstone\|红石」仅 1 命中：mob-registry.js:270 女巫掉落注释「红石/糖未注册」；config.js:385 旧 B_SWITCH/B_PLATE 死键已清偿 |

## 2. 重点核实结论

**ADR 0004「水位不编进方块 id 段」定性（读全文 34 行）**：原定性「实现选择为主 + 两条需求侧约束」方向正确但不够准。修正为：
- 「并行数组 vs 扩 id 段」= **实现选择**（依据全是旧底座事实：Uint8Array 单 id、无元数据层、40+ 处判等审计成本），不随迁。
- ADR 保护的三条 = **需求**：①液体身份恒一（身份原则级，ADR :18「id 语义不稀释」）；②水位是可持久化格状态（持久化级，ADR :31–32）；③**「非流体格 lv 恒 0」是不变量级需求**（ADR :33 进 world-integrity）——它不是「写纪律」而是液体/非液体格判别的唯一合法性判据，新底座无论存储形态都必须有等价守卫。原文件把它放在 §6 右栏「实现偶然」的 lv=0 写纪律里，属误判，已移到左栏。
- ADR :34 不可逆点（存档格式承诺）= 需求侧质量属性，但对新底座只在承诺读旧档时生效（旧档迁移本身是 R8b Q10 开放问题）。

**液体数值**：水 5 ticks/7 格、岩浆 30 ticks/3 格 ✅——config.js:209–212 `water:{ticks:5,maxEmpty:7}` / `lava:{ticks:30,dropOff:2,maxEmpty:6}`（岩浆 3 格 = 8/dropOff 2 = 4 档但 maxEmpty 6 封顶 → 实际 3 格）。
**树倒 taxicab 4** ✅——cascade-core:15 头注、:150 `Math.abs(dx)+Math.abs(dy)+Math.abs(dz) > need.dist`、config.js:767。
**红石从未落地** ✅——见抽查表。

## 3. 遗漏与补充

- 新增 §7「Q1-注」TNT 归属裁决行（非 FR，是给综合者的边界说明）。
- FR-027 备注补 ADR 0028 D3 Consequences 跨域事实：滑翔离地列探改读真盒面，保住乘流「离地即展」豁免对半砖矮坎一致性（原提炼未记，属细件×滑翔交互面）。
- §2 TNT 数值行缩为「级联/配对消费面会用到的三值」，其余指向 R8b §2。

## 4. §6 移动清单

| 条目 | 方向 | 理由 |
|---|---|---|
| 「非流体格 lv 恒 0」不变量 | 右→左 | ADR 0004 Consequences 明文进 world-integrity 测试；是液体格合法性判据（工程需求），不是 Uint8Array 0 值语义的实现副产品。右栏保留「守卫落点（扫描 vs 写入断言）」为实现偶然 |

## 5. 优先级改动

无。§9 Core 清单原列「FR-026–029」但 FR-029 是 Important，已改为「FR-026–028」并加注 FR-029 不在 Core——这是 §9 与 §1 对齐，不是调级。

## 6. 一致性修复

- §9 Core 清单与 §1 Core 行**完全一致**（27 条）：001–007、009、011–017、019–020、022–023、025–028、030、032–034。
- FR ID 001–035 连续无重复，35 行均 5 列。
- §6 表 :100 原 `plan→null|{cells,drops}` 内未转义 `|` 导致断列，改写为中文「或」。
- §0 一句话、§2 旗标行、§8 覆盖清单同步更新。

## 7. 未解决问题

- Q4：格内细件视觉权威 U1 定稿与探针证据在 `.scratch/`，产线只有 ADR 0028 摘要——新底座拿不到 px 级定稿，需 PO 决定是否升格为正式 docs。
- Q5：细件上线后篝火/门额等实心半格件的重验清单（KEEP-D）未正式化。
- ADR 0028 D1「结构即 id」在 Godot 下可改为「id+状态」等价表达，但**旧档是否迁移**（R8b Q10）决定「零迁移」承诺是否仍需守——两域综合者需一并裁。

## 8. 给综合者的提示

1. **TNT 归属**：TNT 完整口径（点燃二分/引信 1.5s/半径 3.5/掉落 70%/怪物 30→12/幼崽免伤/不伤玩家/特效）**只在 R8b §1d FR-060–067 一处**。R8a FR-030 只保留「爆炸是级联与配对方的第三个移除点」（adventure.js:5304–5314 同一 `advExplodeSink.edit` 入口两域共读），FR-031 是指针条。合并时勿在两处各改一半。
2. **液体/细件存储表示**：ADR 0004 与 ADR 0028 D1 的「并行数组 / 结构即 id」在 Godot 下都可为「id+状态」，但需同时守住：液体身份恒一、lv 合法性不变量、细件形态可从存档唯一重建。建议与 R8b Q10（存档兼容）合并裁决。
3. **边界**：本域不含镇域（夜灯件清单、镇保护判据归 R6/R7）；光照归 R8b（FR-035 只锁「门开合改变挡光性」事实）；滑翔归 R8b（FR-027 备注记细件×滑翔交互一处）。
4. 旧仓维护项（非新项目需求，供记录）：GLOSSARY 无 r8a 相关滞后；mechanism-research §8 功能包数 10。
