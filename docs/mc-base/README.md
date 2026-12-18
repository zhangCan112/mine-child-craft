# 《我的世界》基础世界（第二层）— 规格与设计 v0.1.1

> **状态**：v0.1.1 草案（已过一轮对抗审查与 21 项拍板），非最终版。**日期**：2026-12-03 · **版本基准**：Minecraft Java Edition **1.21.4**（数值以 Java 为准；HUD 两套皮肤：Java 桌面 + Bedrock 触屏）
> **定位**：三层框架中的**第二层**——基于 Godot 4.7.2 重建一个与真正《我的世界》一样的我的世界（HUD 一样、物理一样、方块与生物一样），同时它是"再造新的我的世界"的引擎：**2a McEngine**（无内容机制层）+ **2b VanillaPack**（原版内容包，第 0 号内容包，与第三层走同一套 API）。第三层（我们的网页版内容）暂不触碰，需求基线已备好在 [../godot-reset/](../godot-reset/README.md)。
> **原则**（PO 拍板，全文见 [../godot-reset/decisions-log.md](../godot-reset/decisions-log.md)）：P1 Godot 原生优先 · P2 表现层可替换 · P3 分层封装、接口即产品 · P3-补 引擎 + 原版内容包 · 能拿现成的就不自己造 · 实施分工：5.4 做架构/计划/设计/审查，5.3-flash 写代码。

## 文件地图

| 文件 | 角色 | 一句话 |
|---|---|---|
| [spec-v0.1.md](spec-v0.1.md) | **规格书 v0.1.1**（入口） | 范围与 M1（19 系统、全套主世界生物、11 周）、正典行为表索引与复核清单、现成方案采纳、数据与资产管线、HUD 设计规格、实体与 AI、世界与物理、验收比对、里程碑、Spike、**PO 拍板记录 P-01～P-21** |
| [engine-api-v0.1.md](engine-api-v0.1.md) | **McEngine 公开 API 面 v0.1.1** | 28 个公开类 / 176 成员（带预算并由质量门禁用例执法）、事件总线、策略钩子（`rule` 等，原版 = 缺省实现）、内容包格式、"加怪/加配方/加皮肤/覆盖规则"四个只用公开 API 的走查、黑名单、可检验指标 |
| [mc-canonical-behaviors-1-world.md](mc-canonical-behaviors-1-world.md) | 正典行为表 1 | 玩家物理 / 挖掘 / 放置 / 流体 / 光照 / 昼夜 / 实体物理基础（含复核修正） |
| [mc-canonical-behaviors-2-survival.md](mc-canonical-behaviors-2-survival.md) | 正典行为表 2 | 生命与伤害 / 饥饿饱和疲劳 / 食物 / 物品栏 UI / 合成（第一天 14 配方）/ 熔炉 / 工具盔甲 / 掉落（含复核修正） |
| [mc-canonical-behaviors-3-entities.md](mc-canonical-behaviors-3-entities.md) | 正典行为表 3 | 实体清单 / goal-selector AI 架构 / 刷怪 / 战斗 / 模型与动画（含复核修正） |
| [mc-canonical-verification.md](mc-canonical-verification.md) | 正典数值复核 | 52 条复核（✅36 / ✏️13 / ⚠️3），修正已回写三张行为表；可用的 Wiki 抓取方式备忘 |
| [existing-solutions-research.md](existing-solutions-research.md) | 现成方案盘点 | Godot 体素框架（无满足 Web 单线程者 → 自写借算法）、Wyvernbox、minecraft-data、client.jar 数据与资产、bedrock-samples 模型/动画、AI 借鉴；拉取计划 |
| [_briefs/](_briefs/) | 调研简报 | 三份调研的口径 |
| [audio-system.md](audio-system.md) | 音频与背景音乐系统 v0.1.17 | 总线与音量、事件词表与触发点、BGM 导演、29 个规则键、素材管线、取舍与已知限制、测试与门禁 |
| [engine-backlog.md](engine-backlog.md) | **引擎待修复清单**（登记簿） | 2026-12-17 引擎全面核查后的待修登记：P2 / P3 缺陷、登记过仍未修的 R 项、未实现或半实现的能力、架构与门禁缺口、测试覆盖缺口、Web 导出端条目；六条最重要问题只登记编号并标「单独处理」；另附已过期登记备查表 |
| [redstone-completeness-plan.md](redstone-completeness-plan.md) | **红石完备化计划**（计划稿 v1，待 PO 确认拍板项） | 对标 Java 1.21.4：逐元件核对 46 行（一致 / 部分 / 缺失 / 不纳入，每行带代码位置与缺口类型）、七项设计取舍（充能状态走规则表加钩子、计时落方块数据、红石线四向属性、发射器行为表、角色登记、Web 刻循环预算、命令方块不纳入）、按依赖排序的 14 个工作包（目标 / 涉及文件 / 验收口径 / 测试清单 / rule 键）；数值只引用 [facts/redstone-vanilla-1.21.4.md](facts/redstone-vanilla-1.21.4.md) |

资产与数据已在本机：`E:\mc-assets\1.21.4\client-1.21.4.jar`（官方 1.21.4 客户端，SHA1 校验通过；贴图 2.12 MB / 3,297 文件，`data/` 含 recipe 1,370 / loot_table 1,015 / tags 562）。审查报告：`.scratch/mc-base-review/spec-api-review.md`。

## 下一步

1. **M1 任务拆解**（5.4）：按 spec §10.1 的 11 周 / 19 系统 + 全套生物表拆分工单，每票带 API 契约与验收；工程骨架与质量门禁用例先立（API 登记表 T1、内部引用禁令 T2、零包无数值 T3）。
2. **实现**（5.3-flash）：逐票"契约 → 实现 → 5.4 review → 质量门禁绿 → 合入"。
3. **Spike 先行**：网格化/光照帧预算（iPad）、HUD 缩放实机、生成器跨界逐字节、动画直烘保真。
4. PO 比对：M1 末在正版 MC 上做 spec §9 的并排手玩比对。

## 变更记录

- **2026-12-18（计划）**：文件地图新增红石完备化计划 [redstone-completeness-plan.md](redstone-completeness-plan.md) 与原版口径事实表 [facts/redstone-vanilla-1.21.4.md](facts/redstone-vanilla-1.21.4.md)；待修复清单的红石条目改为指向计划的工作包，并新登记核对中发现的 E15–E24、CAP-35–CAP-40、TG-17（只出文档，规格与 API 面没有变化，不升版本）。
- **2026-12-17（清单）**：文件地图新增待修复清单 [engine-backlog.md](engine-backlog.md)（引擎全面核查后的登记簿；规格与 API 面没有变化，不升版本）。
- **v0.1.1（2026-12-03）**：对抗审查 🔴12 / 🟡26 全部处置；21 项拍板落档（P-01 主世界全套生物进 M1，周期 6→11 周）。
- **v0.1（2026-12-03）**：首版——三张正典行为表（flash 收集 + 5.4 复核 52 条）、现成方案盘点、规格书、McEngine API 面。
