# villager-wave3 收口复盘 · 环境改动候选清单（env-steward · 2026-11-17）

> 派单：scrum-master 信号门触发（两次公共 main 红 + 一次坏档 + 一次 stranded rider +
> 一次配额中断恢复 + 三起共用 checkout 冲突 + 两次部分门直落 main + rider 落点事故 +
> lint 卫生债 + PS 编码坑）。
> 粮仓：vw3/t13/t14 三份工程 retro（.opencode/power-luna/feedback/）· 东带 retro 12/13
> （git 4236a67/88ad74d）· 本波事件摘要（scrum-vw3 提供，relay 原文不可读）· git 考古实测。
> 性质：**只提议不动手**。每条 = 证据指针 + 因果问句回答（仓库里的什么让摩擦发生）+
> 提议（成本升序）+ 风险（误伤面与撤法）。用户挑中才经 scrum 转需求线/工程线落地。

## 实测基线（2026-11-17，worktree @81c2806 + 主仓 E:\my-craft-demo 同 tip）

- `.github/workflows/ci.yml` 在库：`npm ci` + `npm test` + `npm run lint`，push main / PR 触发——**这就是全量门**。
- 本地 main 领先 origin/main **326 个 commit**（origin/main = `eb29c51`）——CI 自此再未覆盖本仓任何提交。
- 主仓 `.git/hooks` 与本 worktree hooks 目录均空（无 pre-commit / pre-push；AGENTS.md「主仓 hook 驱动图谱增量」的记载与现实不符，见候选 6）。
- `package.json`：`test` = `node --test` 单命令全量；`lint` 三关串联；无 husky 类依赖。
- `eslint.config.mjs` ignores = `['node_modules/', 'lib/', 'data/', '.pinpoint/']`——不含 `.scratch/`。
- 主仓树净但有两处未跟踪滞留：`.opencode/power-luna/retro/`（含 2026-11-16-glider-closeout-env-retro.md）、`tools/`（桌面快捷方式脚本）。
- conventions §7.1–7.7 全部为纪律登记型条款，无「落 main 先门」条款；东带「no-commit 先门后提交」后规只存在于东带 retro 文件与派令模板，未升格 conventions。

---

## 候选 1（P0）「门」执法化——把「任何落 main 先全量门」从自觉变机械面

**证据**：
- `1a050a1`（PO 直落雪球票）commit message 亲笔「门全绿(adventure-mode 251, 守门+boot 23, lint 三件套零错)」——跑的是**单测文件级子集**并冠名「门全绿」，未跑全量 `npm test`，漏 showroom 钉 → 红 tip，`04cf934` hotfix 收尾。
- `7966484`（23:12:38）坏档直落 main → `9e86c3b`（23:24:53）自愈，公共红窗 12 分 15 秒（东带自账门红到修复约 4 分钟）：EOF 截断型语法坏档，`node --check` 秒级可拦。
- ci.yml:4-8（触发面）+ origin/main..main = 326（从未接电）+ hooks 空（无本地拦截）——**全量门检查存在但整条链断电**。
- 东带 retro 13（`88ad74d`）：「先提交后验把未验态发布到公共主干」自账；vw3 retro ⑤⑥ 同判。

**因果**：仓库里没有任何机械面阻止「未过全量门的 commit 落 main」——CI 只在 push 时触发而工作流从不 push（326 落后实证），hook 不存在，conventions 无条款，唯一防线是各线自觉。且「门」一词无唯一权威定义：全量门（npm test）与部分门（单文件 node --test）在派令/通报语境共享同名，`1a050a1` 的「门全绿」自证了这个词义漂移如何直接产出红 main。

**提议（成本升序）**：
1. **分层 hook**：主仓 gitdir 部署 pre-commit——branch==main 时先跑 `node --check`（变更 .js，秒级，专拦 7966484 型语法坏档）；全量 `npm test + npm run lint` 挪到**收线/合并**面（pre-merge 或合并预检脚本），不挂日常 commit（2321 测等不起，挂了必被 `--no-verify` 绕过，分层即防绕）。
2. **合并预检脚本化**：认领合并窗口后机械跑「三查 + 全量门 + node --check」（vw3 retro ⑤「合并预检三件套」的代码化；三查见候选 2）。
3. **CI 接电评估**：要么恢复 push 纪律（每次收线 push，CI 成为第二道事后网），要么显式登记「CI 为远端展示面、本地工作流不依赖」防后人误判——二择归用户。
4. 词义钉死：派令/通报语境禁用裸「门」，一律写「全量门（npm test）」或「部分门（列清单）」。

**风险**：hook 在 Windows 无先例（本项目零 hook 部署经验，sh/PS 解释器坑需趟）；多 worktree 各自 gitdir 要么逐个装要么 `core.hooksPath` 全局统一（后者动主仓配置，撤法=清空 hooksPath 配置）；`--no-verify` 永远可绕——hook 是护栏不是墙，词义纪律（提议 4）补人文面。撤法整体：删 hook 文件即回到现状，零残留。

## 候选 2（P1）main checkout 地理根治——簿记场/施工场分离 + 占窗可见性

**证据**：
- vw3 retro ⑥：三起冲突同根源——①7966484 在 main checkout 手裁冲突产出坏档 ②`6370ae5`（22:15:47）rider 错落已收口旧分支 t-test-t14-sky-seam-pin ③DLG-01 FF 被 6 个 tracked 未提交文件横住（PO 授权 stash 解局，权宜反证结构病）。
- 派令模板三条款（施工在各自 worktree / 合并窗口经 scrum 认领 / 合并前护栏）已采纳——但 `1a050a1` 证明 **PO 直落不经派令模板**，`6370ae5` 证明需求线随车件同样不经。

**因果**：`E:\my-craft-demo` 单 checkout 同时承担三个角色（多线合并簿记场 + PO 直落施工场 + 需求线 rider 落点），git 结构对「checkout 正被谁占用」零可见性——仓状态在两条命令之间即可突变（本波 tip-gate 被外来脏态污染、HEAD 三度易手）。派令模板只约束被派令方，占用频率最高的两方（PO、需求线随车）恰在模板覆盖外。

**提议（成本升序）**：
1. **占窗标记文件**：main checkout 根下 `.scratch/main-window`（或等价）惯例——开窗写「驻线 + 开窗时刻」，毕即删；过期语义（超时即视为无主，可接管）。比 relay 占窗声明优势在**盘上可见**：不依赖 relay 在线（本波 relay 迟到弹回实证），任何线 checkout 前一条 `Test-Path` 即知。
2. **合并前护栏脚本化**：候选 1 提议 2 的三查即此（branch==main && HEAD==预期 && tracked-clean，违者 ABORT）——vw3 retro ⑥ 条款③的代码化。
3. **PO 直落走专属 worktree**：给 PO 会话配一个固定 worktree，主仓 checkout 收缩为纯簿记场（结构根治）。**待访谈：PO**——PO 直落的操作动因（为何在主仓施工、能否接受 worktree）只有 PO 本人可答，建议 scrum 安排。

**风险**：标记文件忘清变滞留债（与候选 7 同型）——以「带时间戳 + 过期可接管」语义对冲；脚本护栏对 PO 无强制力（提议 3 才是根治但动 PO 工作习惯）；撤法=删惯例文件与脚本，零残留。

## 候选 3（P1.5）跨线窗口通报制——门红/坏档窗口的盘上留痕

**证据**：
- `7966484..9e86c3b` 时序：vw3 线二分扫描撞进窗口瞬时态 → 误推定「东带未跑 gates」→ 修复令下达 → 东带拦令（4 分钟前已自愈）——**盲落 = 双重闭合二次坏 main**（scrum 事件摘要 + vw3 retro ⑤）。
- 东带 retro 13（`88ad74d`）：「本次未主动通报, 靠他线自察才对齐——欠账」自认。

**因果**：窗口区间信息（何时红、何时愈）只存在于事发线的会话里，**盘上零痕迹**——并行线只能快照扫描，而快照撞瞬时态 = 假病灶。缺一个任何线下结论前都能机械查到的「红窗登记处」。

**提议（成本升序）**：
1. **纪律版**：门红 fix-forward 通报必须带窗口区间（`红起 commit..愈点 commit`），relay 广播 + 盘上留痕双通道；东带 retro 13 建议②的扩展（它只提了主动通报，未提盘上）。
2. **机械版**：与候选 1 分层 hook 联动——commit 到 main 且 node --check 红时自动写 `.scratch/red-window-<sha>`（时点 + 文件 + 修复指针位）；修复合并时更新。判坏档/判缺位前的「re-scan main 现 tip」纪律（vw3 retro ⑤ 教训）就有了机械锚点：先查红窗登记，再 re-scan。
3. 该纪律升格 conventions §7（与候选 1 词义钉死同票走）。

**风险**：登记文件自身变成新的未跟踪滞留（同候选 7 病型）——归入 §7.7 瞬态口径（不 add、定期自清）；机械版依赖候选 1 hook 先落地（有前置）；撤法=停写即回到 relay-only 现状。

## 候选 4（P2）派令时效三件套升格——快照自带过期语义

**证据**：
- t14 retro ①：派令基座 `d42c32a` 发出时 main 已是 `e97b235`——据实改基 + 报备 + 补批多一轮往返；本波护栏基座 tip（HEAD==88ad74d）同样 expired（scrum 事件摘要）。
- t14 retro ②：票面裸行号 `adventure-mode.test.js:4815/:4827` 随 T-NPC-13 并段漂至 `:4862/:4874`，reviewer 被迫静态重建红面。
- vw3 retro ④：「4 处」实为 3 处，多手转述计数未考古；测试计数 2294→2321 漂移、rebase 重铸致中间 sha 反复更换（scrum 事件摘要）。

**因果**：派令是**时点快照**，main 是**流动的**——仓库无任何机制让快照字段（基座 sha/行号/计数）自带过期语义，落后了不失效、漂移了不报错。「开工现核」已入派令模板，但「核什么、怎么核」无固定形态，每次靠当事岗现场发挥。

**提议（成本升序）**：
1. 派令模板固化**基座自指三件套**：基座值 + `git rev-parse main` 核实命令 + 立令时刻（t14 retro ① 建议，落成模板固定行而非每次临时想起来）。
2. 立票规约**钉锚双锚**：文件 + 测试题名/断言值为主锚，行号只作立令日史料显式标注；翻钉类票钉清单立票时对照文本全文枚举（t14 retro ② 建议升格）。
3. 计数类断言标配「立令日口径，施工前考古为准」一句（vw3 retro ④ 建议①）。

**风险**：模板条款膨胀（每字段都加核实面变啰嗦）——只对基座/行号/计数三类高危字段加，其余不加；撤法=模板改回，零基建残留。

## 候选 5（P2.5）.scratch 的 lint 面与 git 面解耦

**证据**：
- vw3 retro ⑦：DLG-01 重铸 tip lint 3 errors 全来自诊断瞬态件（PS 重定向 UTF-16 坏档 blob ×2 + 顶层 return 脚本 ×1），延误合并。
- eslint.config.mjs ignores 现状不含 .scratch；conventions §7.7:340-341 把「eslint 不豁免 .scratch」与「gen js 禁入仓库」并记（town 线裁决在案）。

**因果**：§7.7 把两个守门面焊在一起——**git 面**（入册与否，add 决定）与 **lint 面**（工作目录卫生）本可独立；瞬态诊断件不入册、不进交付树，却被 lint 扫出合并延误；而「gen js 禁入册」的真实执法面在 git add 纪律，lint 扫不扫 .scratch 对它无增益。

**提议**：eslint ignores 增 `.scratch/**` 一行 + §7.7 补一句「gen js 禁入册执法面在 git add 纪律，与 lint 面解耦」——归规约线裁量，**须先复核 town 线裁决原意**（若当时有意用 lint 盯 .scratch 卫生，则此条作废改走「瞬态件写 lint-clean」个人纪律版）。

**风险**：与在案裁决字面冲突（见上，复核前置对冲）；豁免后 .scratch 坏代码无人盯（可接受：不入册即不进交付树，守门面在 test/ 与 js/）；撤法=ignores 删一行。

## 候选 6（P3）AGENTS.md 图谱章节条件化——按会话工具可用性分流

**证据**：
- AGENTS.md「MCP 工具：code-review-graph」章节无条件指示「先用图谱工具收窄范围再读源码」+ worktree 全量建图谱纪律。
- scrum-vw3 会话工具目录已摘除该 namespace（scrum 事件摘要/交接记载），本波全线退 glob/grep/shell 考古——steering 指示的流程不可执行。
- 对照：本会话（env-steward）该工具**可用**——图谱可用性随会话配置漂移，不是仓库常量。

**因果**：AGENTS.md 的指针不带分支条件——它假设图谱永远在，而实际可用性由会话级配置决定；读到该章却无工具的会话只能自行摸索降级路径，白耗导航成本。

**提议**：图谱章节头加一行条件指针：「会话工具目录无 code-review-graph 时本节整体跳过，退 glob/grep/read 直读」（writing-for-agents 纪律：pointer 列出分支触发条件）。同章「主仓 hook 驱动图谱增量」一句与主仓 hooks 空目录的现状矛盾，顺手校正（实际增量机制若在别处，改指真实位置）。

**风险**：几乎为零——纯增条件行；撤法=删行。

## 候选 7（P3.5）.opencode/power-luna 与 tools/ 的追踪口径登记

**证据**：
- 主仓 git status 两处未跟踪滞留：`.opencode/power-luna/retro/2026-11-16-glider-closeout-env-retro.md`（上波 env retro 落盘后未入册）与 `tools/`（PO 桌面快捷方式脚本）。
- t13 retro ④：receipts/ 未跟踪时 worktree glob 不到，险些误判「数据丢失」——同型病已发作过一次；§7.7 只裁了 .scratch 口径，.opencode/ 不在其覆盖面。

**因果**：`.opencode/power-luna/` 子目录追踪口径无规约——feedback/ 被收口入库、retro/ 滞留未跟踪，同目录树两种命运；下一个在 worktree 里找 retro 粮仓的岗会重演 t13 ④ 误诊。本报告自身即面临同一落点抉择（实证该缺口的持续性）。

**提议**：①§7.7 扩一句或新条：`.opencode/power-luna/` 下 retro/ 与 feedback/ 同口径——跨会话协调工件一律入册（本报告 + glider 存量一并收口），或显式豁免并注明；②`tools/` 归 PO 裁决去留（PO 资产，只提请不代裁）；③本报告落盘 worktree 规约位待 scrum 决定入册路径（不入册则成第二个 glider）。

**风险**：无（登记型）；唯一成本是收口 commit 的簿记。

## 候选 8（P4·微）Windows 取证卫生一条——blob 中文提取禁 PS 管道

**证据**：vw3 retro ⑧（本波第二次中招，PS 5.1 `>` 默认 UTF-16LE）；**本次复盘取证再度两连中**——`git show 4236a67/88ad74d` 中文 diff 与 conventions.md 章节标题在 PS 输出均乱码（GBK 控制台），靠 read 工具直读绕开。

**因果**：§7.3 已禁 `| Out-File`，但 `git show <sha>` 直看/`Select-String` 管道这类**只读型** PS 用法不在禁令面——而 GBK 控制台对只读输出同样乱码，逼每个新会话重新撞一次墙。

**提议**：§7.3 补一句「git blob/commit 中文内容提取与核对，一律 node `execFileSync` 或 read 工具直读文件，禁 PS 管道与重定向中间层」——归规约线，一句话成本。

**风险**：无。

---

## 本期确认与交接

- **已销号不重列**（粮仓已载）：8080 神话勘误（conventions/AGENTS.md 现存记载均已只涉 server.js 手测，实测确认已落地）；T11 间歇债（test-only 票已在队）；配额中断恢复 SOP（t13 ③ 已验证零返工）；cmd 假 0（vw3 ③ 已裁 §7.3 覆盖）。relay 线生命周期（迟到弹回/交叉报文）为外部设施行为，仓库层无解，仅记观察——热事件单字令用法建议维持。
- **待访谈**：PO（候选 2 提议 3 前置——PO 直落的工作动因与 worktree 接受度）。访谈安排归 scrum-master。
- **协同关系**：候选 1 与 2 共享「合并预检脚本」载体（一门两用）；候选 3 机械版前置依赖候选 1 hook；候选 5 前置依赖 town 线裁决复核。落地排序若全选：1→2→3→4→（5/6/7/8 任意）。
- 候选计数：**8 条**（P0 ×1 / P1 ×1 / P1.5 ×1 / P2 ×1 / P2.5 ×1 / P3 ×1 / P3.5 ×1 / P4 ×1），最高严重度 **P0（门执法化）**。
