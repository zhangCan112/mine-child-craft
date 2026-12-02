# 架构提案 agent 简报（内部工作文件，不是交付物）

你是一名**游戏架构师**，任务是基于需求基线与 Godot 4.7.2 新底座，为 my-craft-demo 的完全重置写出架构提案 v0.1：`docs/godot-reset/architecture-proposal.md`。

## 1. 定位（必须写在文件头）

- **v0.1 草案，非最终版**。输入是"现有需求基线 v0.1"（PO 后续会修改需求），所以架构要**为变化留缝**：标明哪些决策是"硬约束驱动、几乎不会变"、哪些是"需求一变就得改"。
- PO 的明确要求：**不是换底层 SDK，而是基于新底座完全重建**。不要把旧架构的模块逐一翻译成 Godot 节点；从需求出发设计，旧项目只在"它验证过的工程红线"上有参考价值（见 §6）。
- 读者：PO（中文）、后续实现者。写给人读。

## 2. 必读输入（**精简读取——上一位综合者因读太多而中断；总阅读控制在 ≈ 150KB**）

1. `docs/godot-reset/requirements-baseline.md`（509 行）— 读 §0、§1、§2、§3 的**总表**（每个模式的段落只在需要时按需看）、§4、§5、§6、§7 **全读**；§8/§9 只扫一眼
2. `docs/godot-reset/godot-facts-verification.md` — **全文**（10 组 Godot 4.7 Web 事实已由调研员核实并附 URL；你的 §2 事实核查表直接引用它，**不要自己再做 web 研究**，除非要补一条它标"未核实"且架构必须的事实）
3. `docs/godot-reset/requirements/r12-world-engine-capabilities.md` — 读 §0、§1 Core 行、§6、§9（世界底座能力——最影响体素引擎设计的一份）
4. `.scratch/godot-reset-synth/modes-part.md`、`world-part.md` — 读 A（模式条目）、B（横切候选）、E（开放问题）、G（边界裁决）四节
5. `docs/godot-reset/requirements/r1-product-and-cross-cutting.md` — 只读 §4 存档架构与 §6
6. `r2a-input-touch-camera-performance.md`、`r2b-audio-tts-ui-shell-icons.md` — 只读 §1 Core 行与 §9
7. Godot 约束调研（已在仓库）：`docs/godot-web-export-research.md`、`docs/godot-voxel-ecosystem-research.md`、`docs/godot-reset-prep.md` — **只读结论节**（grep `^## ` 定位）；冒烟脚手架 `.scratch/godot-smoke/project.godot`、`export_presets.cfg`（全文，小）
8. 词汇工具：先调用 `skill` 工具加载 `codebase-design`（深模块词汇）与 `domain-modeling`（术语/ADR 写法），用它们的词汇写决策。

**读取与写作纪律**：一次只发一个工具调用（不并行批读）；每次 read ≤ 200 行；**先写出全部章节标题的骨架并落盘，每写完一节立刻用 edit 填充**（运行时偶有中断，防丢）。

## 3. 已验证的硬约束（不要推翻，只能在此基础上设计）

| 约束 | 结论 | 来源 |
|---|---|---|
| 引擎 | Godot 4.7.2-stable，GDScript（**C#/.NET 不能导出 Web**） | godot-web-export-research |
| 线程 | Web 导出必须 **单线程**（nothreads）：无 `Thread`、无 `WorkerThreadPool` 真并行、`ResourceLoader.load_threaded_*` 不可用 → 重活必须**主线程分帧** | 同上 |
| 渲染器 | **Compatibility（WebGL2）**：无 Forward+ 专属特性；每网格动态灯数量有限 | 同上 |
| 运行环境 | 浏览器，**iPad Safari 是目标设备**（已知风险：WebGL2 ANGLE bug、WASM 内存、后台音频） | 同上 + ipad5-performance-design |
| 体素方案 | **自研**（GDScript + ArrayMesh/SurfaceTool）；Zylann godot_voxel 的 GDExtension 预编译不含 Web | godot-voxel-ecosystem-research |
| 触控 | Web 导出 `emulate_mouse_from_touch` 默认开 | 同上 |

## 4. Godot 事实（**已由调研员在 `godot-facts-verification.md` 中核实并附 URL**；你的任务是把它们转成架构约束与设计依据，并在 §2 只引用对架构有影响的条目）

架构会依赖这些事实，**不要凭记忆写**：

1. Web 导出的 `user://` 持久化：IndexedDB/IDBFS 行为、何时落盘、是否需要 `navigator.storage.persist()`、配额与清空风险
2. Web 上的 TTS：`DisplayServer.tts_*` 在 Web 平台是否可用、用的是否 Web Speech API、中文语音可用性、iOS 限制
3. 触控与安全区：`InputEventScreenTouch/Drag`、`emulate_*` 设置的取舍、安全区 API（刘海/_HOME 条）、`viewport` 缩放策略（`canvas_items`/`stretch` 模式）与像素画风
4. Compatibility 渲染器的能力边界：每网格灯光上限、支持的特性、对体素场景（顶点色烘焙光照 + 少量动态光）的适用性、WebGL2 下的性能注意点
5. Web 音频：AudioStreamMP3/OggVorbis/WAV 在 Web 单线程下的播放与解码、AudioStreamPlayer 多音/延迟、首次手势解锁
6. GDScript 性能特性：PackedArray 热循环、typed GDScript、ArrayMesh/SurfaceTool 构建吞吐；在**不能 threads、不能 C#、不能 GDExtension** 的前提下，体素网格化/光照 BFS/流体模拟在 iPad Safari 上的可行性边界与备选（如把最热循环改为 JS/WASM 模块经 JavaScriptBridge 桥接——评估其代价）
7. Web 导出体积与首屏：wasm（约 37MB 裸）+ pck、brotli/gzip、加载体验、缓存
8. 确定性：`RandomNumberGenerator` 种子、固定物理 tick（`physics_ticks_per_second`）与插值、浮点跨平台一致性；自写 AABB 碰撞 vs `CharacterBody3D` 的取舍
9. 测试：GUT / gdUnit4 在 `--headless` 下的可用性；纯逻辑 `class_name` 脚本的无场景测试；CI（GitHub Actions 跑 Godot headless）
10. 数据驱动：自定义 `Resource`（`.tres`）作为注册表（方块/物品/配方/怪物/关卡/维度）的实践与编辑器支持；Godot 4.7 中与 Web/性能相关的发行说明要点

## 5. 输出结构（固定，**450–600 行**，表格优先、密度优先；篇幅不够就压缩 §4 每条的"备选"为一行）

```
# Godot 重置架构提案 v0.1
> 状态：v0.1 草案，非最终；输入：需求基线 v0.1；日期 2026-12-02；作者

## 0. 一页纸（给 PO）  — 10 行以内：架构长什么样、最关键的 5 个决策、最大的 3 个风险、需要 PO 拍板的事
## 1. 架构驱动力  — 从需求基线提炼的质量属性场景（性能/确定性/儿童安全/可维护/Web 必须可运行…），每条引用 PR/NFR 编号
## 2. 硬约束与事实核查表  — §3 硬约束 + 引用 `godot-facts-verification.md` 的结论（只列对架构有影响的 ≤ 15 条：结论 / 来源 URL / 置信度 / 验证方式），不要重复整张核查表
## 3. 分层与模块地图  — 引擎层（体素世界/网格化/光照/流体/物理/特效）· 应用层（模式框架/存档/音频/输入/UI 框架/数据注册表）· 模式层（8 模式）· 数据层（Resource 表）；依赖规则（引擎层不知道玩法——延续旧红线）；建议的 project.godot 目录结构；Autoload 清单及理由（每个 autoload 问一句"真的需要全局吗"）
## 4. 核心设计决策（ADR 风格，每条：决策 / 理由 / 备选与为何不选 / 后果 / 变更灵敏度〔硬约束驱动 or 需求一变就改〕）
   4.1 体素世界数据与存储（chunk 尺寸、PackedInt32Array、编辑账本、流体并行水位面、格内细件"结构即 id"）
   4.2 网格化与帧预算（主线程分帧、ArrayMesh/SurfaceTool、剔面、图集 UV、渐进铺满、脏区块收口；LOD 退役的尊重）
   4.3 光照（双通道体素光、增量更新、烘焙顶点光 vs Compatibility 动态灯）
   4.4 物理与碰撞（自写 AABB 步进/射线 vs Godot 物理；滑翔/游泳分支；固定 tick）
   4.5 确定性与重放（整数 LCG、计划刻、edits 重放、同编辑序同终态）
   4.6 模式框架（Mode 基类/生命周期 init–enter–pause–exit–cleanup、注册表、切换清场、gated/dev 元数据）
   4.7 数据驱动注册表（自定义 Resource：BLOCKS/ITEMS/RECIPES/MOBS/LEVELS/DIMS；"注册表是唯一权威"如何在 Godot 里守）
   4.8 存档（user://、版本链与迁移、世界档/任务档/背包档/训练营档、web 持久化请求、pagehide 兜底、dev 会话隔离）
   4.9 UI 框架（Control 树、锚点与安全区、分辨率/缩放策略、触屏目标尺寸、面板栈、HUD 事件驱动、零文字依赖=图标+TTS 的组件化）
   4.10 输入抽象（桌面鼠标/键盘 + 触屏统一到语义动作；准星/按住连挖/主动作键）
   4.11 音频与 TTS（总线、样本+合成回退、BGM 情绪状态机、儿童响度、TTS 在 Web/iOS 的接法）
   4.12 性能预算与分档（iPad5 档、帧预算表、质量档位、观测点/LPM 守卫）
   4.13 测试与规范质量门禁（纯核心无场景测试 + GUT headless、boot 冒烟、注册表质量门禁用例、CI）
   4.14 构建/导出/发布（Web nothreads preset、压缩、缓存、版本号、桌面调试导出）
   4.15 开发期能力（体验馆/dev 模式、调参 demo 家族、诊断 HUD、日志在 Web 上的可见性）
## 5. 关键场景走查  — 4 条端到端序列：①Web 首屏加载→主菜单；②进训练营一关（预算/结算/图章/存档）；③探险进图→挖→合成→熔炉→切图→关页存档；④触屏 iPad 上的按住连挖与面板操作
## 6. 需求 → 架构映射矩阵  — 每条 NFR 与每组 Core FR → 负责的组件；**未覆盖项显式标注**
## 7. 与旧架构的关系  — 延续的红线（如"引擎层不知道玩法""注册表单一权威""确定性重放"）/ 替换（Worker→分帧、localStorage→user://、DOM/CSS→Control）/ 新增
## 8. 风险与 Spike 清单  — 每个：风险/影响/验证方法/触发条件（如"GDScript 网格化在 iPad Safari < X chunk/s 则…"）
## 9. 落地路线建议（非最终）  — 垂直切片顺序（哪条先打通：Web 导出壳+一个模式）与里程碑；标注"建议"而非"决定"
## 10. 待 PO 拍板的决策点  — 从需求基线 §7 🔴 项 + 架构自身的分叉（物理方案/网格化方案/UI 缩放策略…），每条给默认选项
## 附录 A · 术语表（新底座术语，domain-modeling 口径：术语 / 定义 / Avoid 旧名）
## 附录 B · 参考来源（URL 列表）
```

## 6. 设计原则

- **深模块、浅接口**（codebase-design 词汇）：每个模块问"接口能不能更小、实现能不能更深"。
- **数据与算法分家**：方块/物品/配方/关卡是数据表（Resource），规则是算法；不把数字写进算法。
- **延续被验证过的工程红线**：引擎层不知道玩法；注册表是唯一权威；确定性重放；核心纯函数零引擎依赖可 headless 测试；kit/核心分层（核心纯逻辑、kit 装配）。
- **不过度设计**：每个抽象点必须能指回需求基线的某条 PR/NFR/FR；指不回去的删掉或标"预留，当前不需要"。**不要为"将来可能"引入 ECS、通用动画系统、通用任务系统之类的大件**——旧项目 PO 明确否决过"通用动画系统"。
- **标注灵敏度**：每条决策写明它是"硬约束驱动（几乎不变）"还是"需求驱动（PO 一改就变）"，帮 PO 知道哪里改需求最便宜。
- **诚实**：没核实的事实标 ⚠️；Spike 列表写清"什么结果意味着方案不成立"。
- 全文中文，表格优先，决策用 ADR 风格。

## 7. 完成动作

- 用 `write` 一次性写出 `docs/godot-reset/architecture-proposal.md`；不要修改其他文件；不要 git 提交。
- 回复 ≤15 行摘要：决策数、🔴 事实未核实项、Top 风险、需要 PO 拍板的事。
