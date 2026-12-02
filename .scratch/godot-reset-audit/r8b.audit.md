# r8b 审计报告 · 篝火与热气流、滑翔、光照、爆炸与特效

审计员：aud-mechanics · 2026-12-02 · 对象：`docs/godot-reset/requirements/r8b-adventure-campfire-glider-light.md`
抽查 13 条（✅10 / ⚠️2 / ❌1）· 修正 7 处 · 新增 0 条 · §6 移动 0 条 · 调级 0 条

## 1. 抽查表

| ID | 结论 | 说明（来源核实） |
|---|---|---|
| FR-002/003 放置即燃/四类失败 | ✅ | campfire-spec :153–198（任何实体顶面/四类机械口径/thin:0.5 当不了支承/覆盖例外 PO 追认）；ADR 0018 :30–31 |
| FR-004 可站立半格实体 | ✅ | GLOSSARY:563（thin 0.4375+solid:true/hard 0/两态 drop 同）；config.js:663–664 |
| FR-005 燃尽 300s | ✅ | ADR 0018 :14/:33；config.js:230 `ticks: 6000`；visual-spec §5.6 |
| FR-007/008 浇熄/重燃 | ✅ | GLOSSARY:575（5 格几何/sceneGate/重燃满时长）；ADR 0018 :19–21/:43–44 |
| FR-011/012 气柱/乘流门控 | ✅ | campfire-spec :306–326；ADR 0017 :11–15/:36；updraft-core.js:52–54（Chebyshev ≤r、[源y,源y+h]） |
| FR-013/014 闩锁/摔落联动 | ✅ | campfire-spec :327–333 逐字 |
| FR-016 多火预算 | ✅ | visual-spec §5.9 :857–861（>3 座分档/>40 格只留烟）；spec :455 侧账不设上限（T-C6/T-C13-R6 实测收档） |
| FR-021/022 展翼/缓降 | ✅ | config.js:145–153 GLIDE（deployHeight 2/sink −0.7/speed 5.0/safeFall 3/fallHp 1/fovKick 7/fovTime 0.3）；glider-spec :422–425 |
| FR-027 摔落伤害 | ✅ | config.js:149–150；GLOSSARY:559 无翼高坠段 |
| FR-040 昼夜 | ✅ | mc-daylight-design :75–85（TICKS 24000/NIGHT_A 13000/NIGHT_B 23000/isNight ∈ [13000,23000)） |
| FR-042 挡光规则 | ⚠️ | 代码 light-core.js:11–15 `opaque = 实心∧¬玻璃∧¬薄块∧¬细件` ✅；但设计稿 :142 只写「实心且非玻璃（复用 isOpaque）」——**谓词式漏写 ¬thin∧¬shape**，细件透光是设计稿未载的新事实。FR 本身成立，来源列已含代码行；Q6 已精确化 |
| FR-044/048 光源/灯笼 | ✅ | design :204（火把 14/半径 13）、:285–301（灯笼 300s/半径 6/等效 9/天黑才亮才耗）、:317（铁锭 2+火把 1） |
| FR-060–064 TNT | ✅ | adventure-core.js:3599–3604（ADV_TNT_* 六常量）、:3833–3864（advTntRoll/advTntDmg/advTntTapStep 窗口 0.25）、:3874–3912（advExplodeCells dx→dy→dz/链式 ignite/advTntWave 垂距 ≤3）；adventure.js:5330–5344（源块不掷骰/幼崽免伤 :5339/击退 0.8 :5340/r1=R+1.5 n=14 :5331/无玩家伤害路径）；effects.js:532「爆炸视觉(不伤人)」 |
| Q1 滑翔翼状态 | ❌→已修 | 原判「自相矛盾待 PO 确认」。**审计读 glider-tickets.md:50–57 总览表：T-G01–T-G08 全 ☑ 已并入**（含收尾票 T-G06、两次调参票 T-G07/T-G08，各附提交号）。唯一矛盾源 docs/README.md:54 索引页漏更。裁决：**已完工**，非开放问题 |

## 2. 重点核实结论（现行口径裁决）

| 争议 | GLOSSARY（滞后） | 代码/spec（现行） | 裁决 |
|---|---|---|---|
| 滑翔缓降 | :559「sink −1.2（PO 二次实飞调参）」停在第三拍 | config.js:147 `sink: -0.7`，注记完整 −3.0→−1.5→−1.2→−0.7（T-G07/T-G08）；glider-spec:423 同步 −0.7 | **−0.7** |
| 气柱垂直界 | :132「柱底开柱顶开区间（py>sy 且 py<sy+柱高）」 | updraft-core.js:54 `py < s.y \|\| py > s.y + s.h → continue`（两端含）；头注 :11「两端含」 | **闭区间 [火面, 火面+20]** |
| 滑翔翼完工 | — | glider-tickets 总览 T-G01–T-G08 全 ☑；spec:544 U-01 已回填（路径 B） | **已完工**；README.md:54 为滞后 |
| 光照挡光谓词 | — | light-core.js:11–15 含 ¬thin ∧ ¬shape；design:142 缺 | **按代码头注**：opaque = solid ∧ ¬glass ∧ ¬thin ∧ ¬shape |

ADR 编号撞号（Q5）复核：`docs/adr/` 下 0012×2、0017×2、0018×2 确认存在，Q5 成立。

## 3. 遗漏与补充

无新增 FR（覆盖清单 15 词条 + 5 设计稿 + 7 ADR 均有落点）。§9 摘要末行、§0 一句话同步 Q1 裁决。

## 4. §6 移动清单

无。§6 判别审查通过：左栏「计划刻游戏钟/零墙钟」「增量===全量不变量」「TNT 破坏序确定」均为工程需求非实现偶然，归左栏正确；右栏 `mkSim(env)`/`Uint8Array` 布局/`onBeforeCompile` uniforms/`BufferGeometry` sheet 等均为实现，归右栏正确。仅在 TNT 行补「本文件为 TNT 唯一权威」一句。

## 5. 优先级改动

无。§9 Core 清单 28 条与 §1 Core 行**逐条一致**（002/004/005/007–012/014/020–024/027–029/033/040–044/060–062/068）。

## 6. 一致性修复

- FR ID 58 行无重复；分段编号（001–018 篝火 / 020–035 滑翔 / 040–051 光照 / 060–071 特效）为有意分组，间隙非缺失。
- §6 :201 原 `setWings('hidden'|'spread')` 内未转义 `|` 断列，改为 `\|`。
- 跨域标签纠错：FR-049 与 Q12 原写「归 R8a/镇域」——**R8a 是方块/液体/门窗域，不含镇域**；镇域（ADR 0017-town/0018-town）在本次切分归 R6/R7。已改为「镇域（R8a 不含，见 Q12 注）」。
- §8 覆盖清单新增 glider-tickets.md 读取记录。

## 7. 未解决问题

- Q1 残留：①docs/README.md:54 回修（旧仓维护项）；②`docs/glider-acceptance-report.md` 真机结论区票面注「待 PO 终裁」——是否已终裁未核；③新底座路径 A/B 重议。
- Q2/Q3 GLOSSARY 两处滞后回修属旧仓维护项，新底座直接取 −0.7 / 闭区间。
- Q8：TNT 引信用帧 dt 浮点秒（advFuseTick(dt)）而非计划刻整数账，与篝火体系不一致——新底座是否统一。
- Q10：旧存档是否迁移（campfires 侧账/armor 五键/dayTime）——PO 决定。

## 8. 给综合者的提示

1. **TNT 归属**：TNT 完整口径**以 R8b §1d FR-060–067 为唯一权威**；R8a FR-030 只保留「爆炸是级联/配对第三移除点」跨域事实（同一 `advExplodeSink.edit` 入口两域共读），R8a FR-031 是指针条。合并时勿两处各改一半。
2. **跨域标签纠错**：镇域（夜灯件清单 town-night-ambiance、镇保护判据 ADR 0018-town、镇昼夜解冻 ADR 0017-town）**不归 R8a**，请综合者确认其归属领域文件（R6/R7），R8b 只保留 nightGlow 函数口径。
3. **细件×滑翔交互**（ADR 0028 D3 Consequences）：滑翔离地列探改读真盒面以保住乘流「离地即展」豁免对半砖矮坎的一致性——R8a FR-027 与 R8b FR-021 两处互指，新底座实现滑翔离地判定时须读 shape-core 真盒面而非整格。
4. **ADR 撞号**：引用 ADR 0012/0017/0018 时以文件名为准（0012-glider vs 0012-gate-sign；0017-campfire vs 0017-town；0018-campfire vs 0018-town）。
5. 滑翔翼**已完工**——新底座需求基线可直接把 FR-020–035 当作已验证的现有行为，不必再标「施工中」。
