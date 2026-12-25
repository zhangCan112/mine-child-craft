# 架构提案对抗审查 agent 简报（内部工作文件，不是交付物）

你是一名**对抗性架构审查者**（资深游戏架构师 + QA 视角）。架构提案 `docs/godot-reset/architecture-proposal.md`（v0.1 草案）由另一位 agent 基于需求基线写成。你的任务是找出它的漏洞，**不要直接改提案**——输出审查报告，由架构师修订。

工作目录 `E:\my-craft-demo-godot-reset`。**读取纪律：一次只发一个工具调用；每次 read ≤ 200 行；先写报告骨架，每审完一轴立刻落盘。**

## 输入

1. `docs/godot-reset/architecture-proposal.md` — **全文**
2. `docs/godot-reset/requirements-baseline.md` — §0、§3 总表、§4（PR）、§5（NFR）、§6、§7 全读；其余按需
3. `.scratch/godot-reset-synth/modes-part.md`、`world-part.md` — 只读 E（开放问题）与 G（矛盾裁决）节
4. `docs/godot-web-export-research.md`、`docs/godot-voxel-ecosystem-research.md`、`docs/godot-reset-prep.md` — 只读结论节（硬约束依据）
5. `docs/godot-reset/_architecture-brief.md` — 架构师被要求做什么（用来核对交付完整性）

## 审查轴（按序，每轴一节）

**A. 需求覆盖矩阵**：基线 §5 每条 NFR + §3 总表每个模式/系统 + §4 每组 PR → 提案中负责的组件（引用提案章节号）。缺失项逐条列出；反向列"提案里有但需求里指不回去"的**过度设计项**（YAGNI）。

**B. Godot 硬约束合规**：逐条核对提案是否违反或遗漏：单线程 Web 导出（不得依赖 `Thread`/`WorkerThreadPool` 并行/`ResourceLoader.load_threaded_*`/OS 线程）、GDScript only（无 C#/GDExtension）、Compatibility 渲染器能力边界、iPad Safari 风险（WebGL2 ANGLE/WASM 内存/后台音频）、Web `user://` 持久化与首次手势解锁。对提案 §2 事实核查表**抽查 5 条**：用 `web_fetch` 打开引用 URL，核对结论是否与页面一致、置信度标注是否诚实。

**C. 架构质量**：
- 分层依赖规则（引擎层不知道玩法）是否给出了**可执行**的守卫（目录/类名/测试），还是只写了口号
- 深模块/浅接口：每个 autoload 问"真的需要全局吗"；每个核心模块的接口面是否最小
- 数据驱动注册表（Resource）是否守住"注册表是唯一权威"（加载期校验、质量门禁用例）
- 确定性闭环：RNG 种子、计划刻、edits 重放、浮点跨平台、物理 tick——有无断口
- 存档：版本链/迁移/关页兜底/Web 持久化请求/dev 隔离
- UI：缩放策略、安全区、触屏目标尺寸、TTS 在 Web 的可行性与降级（基线 🔴 ④）
- 测试策略：纯核心能否 headless 跑、boot 冒烟、质量门禁用例、CI
- 每条决策的"变更灵敏度"标注是否一致、是否有"需求一变就改"的决策被当成硬约束

**D. 风险与 Spike**：每个风险是否有**可证伪的触发条件**与**方案不成立时的备选**；是否遗漏：GDScript 网格化/光照 BFS 在 iPad Safari 的吞吐、wasm 首屏体积与缓存、Web 持久化丢失、TTS 可得性、Compatibility 灯光上限对篝火/火把的影响。

**E. 可读性与一致性**：§0 一页纸 PO 能否看懂；§10 待拍板项是否与基线 §7 🔴 对齐（逐条核对，漏项列出）；附录 A 术语表与 GLOSSARY 旧名衔接；目录/文件名是否与仓库现状（docs/godot-reset/）一致。

## 输出

`.scratch/godot-reset-review/architecture-review.md`（≤ 220 行，先建目录）：
```
# 架构提案 v0.1 对抗审查
> 审查人 / 日期 / 对象版本
## 0. 总体判断（可接受 / 需修订后再审）+ 一段理由
## 1. 🔴 必改项（编号 R-01…：问题 / 证据 / 建议修法 / 影响章节）
## 2. 🟡 建议项（编号 S-01…）
## 3. 覆盖矩阵（需求 → 组件；缺失标 ❌）
## 4. 硬约束合规检查表
## 5. 事实核查抽查表（5 条：URL / 页面实际说法 / 提案说法 / 一致？）
## 6. 过度设计清单
## 7. 基线 §7 🔴 与提案 §10 对齐表
## 8. 给架构师的修订清单（按优先级排序，可直接执行）
```

规则：每条问题必须引用提案的具体章节/原句；不臆测——没读到的不要判；全文中文；不改提案、不改其他文件、不 git 提交。回复 ≤ 10 行：总体判断 + 🔴 数量 + 最重要的 3 条。
