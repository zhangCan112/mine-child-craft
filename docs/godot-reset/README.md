# Godot 重置 — 需求基线与架构提案（v0.1）

> **状态**：⚠️ **v0.1 草案，非最终版**。PO（产品负责人）明确：这里提炼的只是"现有需求"，新项目的整体需求后面还会修改与优化；架构只是基于现有需求的一次思考。**日期**：2026-12-03 · **来源基准**：main `4fa622d`（worktree 基线）+ 增量 `499ac2b`（R13 附录，锚点待 PO 拍板）
> **定位**：重置不是换底层 SDK，而是基于 Godot 4.7.2 新底座**完全重建**。本目录是重置的起点：先把旧游戏"真正要做什么"说清楚（需求基线），再想新底座下架构长什么样（架构提案）。旧代码只在"它验证过的工程红线"上有参考价值。
> **读者顺序**：PO → 基线 §7（拍板清单）→ 架构 §0 一页纸 + §10；实现者 → 基线全文 → 架构全文 → 事实核查表；需要某条需求的细节与行号 → 沿 `rN-FR-id` 回溯到 `requirements/` 领域文件。

## 1. 文件地图

| 文件 | 角色 | 一句话 |
|---|---|---|
| [requirements-baseline.md](requirements-baseline.md) | **入口 · 需求基线 v0.1**（509 行） | 产品级总纲：使命校准 / 设计哲学 / 模式与系统目录 / 横切需求 PR 97 条 / 非功能 NFR 20 条 / "需求 vs 实现偶然"总表 / **PO 拍板清单 🔴8 🟡20 🟢12** / 追溯矩阵 |
| [architecture-proposal.md](architecture-proposal.md) | **架构提案 v0.1.1**（662 行，已过一轮对抗审查） | 四层单向依赖 + 4 个 Autoload；15 条 ADR 风格决策（世界数据 / 网格化与帧预算 / 光照 / 物理 / 确定性 / 模式框架 / 注册表 / 存档 / UI / 输入 / 音频 TTS / 性能预算 / 测试 / 构建导出 / dev 能力）；4 条场景走查；需求→架构映射矩阵；11 个 Spike；§10 待 PO 拍板（基线 🔴8 + 架构分叉 A1–A11） |
| [godot-facts-verification.md](godot-facts-verification.md) | Godot 4.7.2 事实核查 | 架构依赖的 10 组 43 条 Web / 单线程 / Compatibility / GDScript 事实，附官方 URL 与置信度（38 ✅ / 5 ⚠️） |
| [requirements/](requirements/) r1–r13 | 15 份领域提炼文件（共 737 FR：Core 492 / Important 216 / Nice 28） | 每份 = 领域一句话 / FR 表（来源到行号）/ 规则数值 / 反馈观感 / 持久化 / 非功能 / **需求 vs 实现偶然判别** / 开放问题 / 覆盖清单（诚实标注）/ 给基线的摘要 |
| requirements/[_BRIEF.md](requirements/_BRIEF.md) · [_TEMPLATE.md](requirements/_TEMPLATE.md) | 提炼者口径与输出模板 | 下节"提炼原则"的全文 |

领域文件索引：[r1 产品总纲](requirements/r1-product-and-cross-cutting.md) · [r2a 输入/触控/相机/性能](requirements/r2a-input-touch-camera-performance.md) · [r2b 音频/TTS/UI 壳/图标](requirements/r2b-audio-tts-ui-shell-icons.md) · [r3 专注训练营](requirements/r3-focus-camp.md) · [r4 数学冒险岛](requirements/r4-math-island.md) · [r5 怪物指挥官](requirements/r5-robot-commander.md) · [r6 冒险壳/地图/维度](requirements/r6-adventure-shell-maps-dims.md) · [r7 生存与物品](requirements/r7-adventure-survival-items.md) · [r8a 方块/液体/门窗/细件](requirements/r8a-adventure-blocks-fluids-doors.md) · [r8b 篝火/滑翔/光照/特效](requirements/r8b-adventure-campfire-glider-light.md) · [r9 怪物/战斗/生物](requirements/r9-mobs-combat.md) · [r10 城镇](requirements/r10-town.md) · [r11a 竞技场/坦克](requirements/r11a-arena-tank.md) · [r11b 建造/体验馆/dev](requirements/r11b-build-showroom-dev.md) · [r12 体素世界底座](requirements/r12-world-engine-capabilities.md) · [r13 main 增量·森林重规划](requirements/r13-delta-forest-rework.md)

### 过程工件（工作简报与审查报告，供复盘）

| 位置 | 内容 |
|---|---|
| [_baseline-brief.md](_baseline-brief.md) · [_architecture-brief.md](_architecture-brief.md) · [_facts-brief.md](_facts-brief.md) · [_review-brief.md](_review-brief.md) · [_audit-brief.md](_audit-brief.md) · [_synth-parts-brief.md](_synth-parts-brief.md) | 各阶段 agent 的工作简报（口径、读取预算、输出结构） |
| `../../.scratch/godot-reset-audit/*.audit.md` | 15 份领域文件的审计报告（来源抽查 / 覆盖 / 判别 / 修正清单） |
| `../../.scratch/godot-reset-synth/modes-part.md` · `world-part.md` | 两个分区综合中间件（r3–r13 的压缩件，基线的直接上游） |
| `../../.scratch/godot-reset-review/architecture-review.md` | 架构提案 v0.1 的对抗审查（🔴5 / 🟡15 → v0.1.1 修订记录见提案文末） |

## 2. 提炼原则（所有领域文件与基线共同遵守）

1. **口诀**："换一个引擎它还成立吗？" 成立 → 需求；不成立 → 实现偶然（§6 右列，不束缚新底座）；拿不准 → 开放问题。
2. **不发明需求**：每条 FR 必须有来源（设计稿章节 / 文件:行号 / GLOSSARY 词条）；找不到来源的猜测只能进 §7。
3. **不删需求**：综合只做归纳与索引；领域文件的 Important / Nice 不必全部上浮，但 Core 必须在基线有落点。
4. **来源优先级**：活权威（`-design.md` / GLOSSARY / ADR）> 历史 spec（数值最全）> 代码头注释（`====` 五要素 + 分段注释）> 函数体（仅文档含糊时）> 测试标题。
5. **MISSION / GLOSSARY 与代码不一致时**，以已核实的代码 + 设计拍板为准，差异登记在 §7 / §9（例：每日预算 20→25 分钟；"五维"vs 六维；触屏"out of scope"vs 已成一等能力）。
6. **优先级**：Core = 没有它这个领域不成立；Important = 明显影响体验但可分阶段；Nice = 打磨件。
7. **数字是现状标定**（可重调），规则的**形状**才是需求。

## 3. 置信度与已知局限（请读者知悉）

| 档 | 文件 | 依据 |
|---|---|---|
| A 较高 | r1 · r3 · r8b · r12 | glm-5.4 提炼 + 审计抽查（r12 为 lead 收尾抽查 6/6，§6 判别未复核） |
| B 中高 | r2a · r2b · r4 · r5 · r6 · r7 · r8a · r9 · r11a · r11b | flash 提炼 + glm-5.4 全审抽查（r9 的审计报告为补写，逐条结论不可追溯） |
| C 中等 | r10 | flash 提炼，lead 轻审 6 项（全表抽查 / §6 判别未做） |
| D 附录 | r13 | flash 提炼，**未审计**；只以"增量覆盖"方式进入基线 |

- **基线锚点**：15 份中 14 份只对 `4fa622d` 成立；main 已前滚 169 笔（森林重规划），由 r13 作增量附录，锚点待 PO 拍板（基线 §7 🔴3）。
- **ADR 重号**：旧仓库 0012 / 0013 / 0017 / 0018 各有两份文件，引用一律带文件名。
- **过程透明**：本轮子代理多次因运行时中断（根因判断为读取过量导致上下文溢出）而重发；受影响的审计以"lead 收尾抽查 + 文件头审计修订行"方式兜底，已在各文件头与审计报告如实标注。

## 4. 下一步（建议，非决定）

1. **PO 拍板**：基线 §7 的 🔴 八项（输入设备矩阵 / 远处简化 LOD 二选一 / 基线锚点 / TTS 零降级缺口 / `?dev=1` 三套口径 / "竞技场不受影响"范围 / file:// 直开替代 / 无服务端进度找回）→ 架构 §10 的架构分叉（A1–A11）→ 🟡 中"死亡血 5"等触及零惩罚红线的项。
2. **Spike 先行**（架构 §8）：S1 GDScript 网格化吞吐（iPad Safari）、S3 Web 存档持久性、S4 TTS 手势内首播、S7/S12 烘图体积与解压、S8 WASM 峰值内存——任一不过即触发对应退路。
3. 拍板后：立 ADR（`docs/adr/`，编号续 0031 起）→ 写重置 spec / 票据 → 垂直切片（Web 导出壳 + 一个模式打通全链路）。
4. PO 修改需求时：直接改基线对应条目并在 §9 记变更；架构按各决策标注的"变更灵敏度"（硬约束驱动 / 需求一变就改）评估影响。

## 5. 变更记录

- **v0.1（2026-12-03）**：首版。15 份领域提炼（r1 / r3 / r8b / r12 由 glm-5.4 提炼，其余 glm-5.3-flash）→ 审计修正 → 两份分区中间件 → 需求基线 → Godot 事实核查（43 条）→ 架构提案 v0.1 → 对抗审查（🔴5 / 🟡15）→ 架构提案 v0.1.1。
