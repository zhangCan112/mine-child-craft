# 滑翔翼特性完工复盘 · 环境改动候选清单（env-steward · 2026-11-16）

> 派单：scrum-master 收口复盘令（滑翔翼特性全程，2026-11-15~11-16）。
> 方法：按指针包读三层粮仓 → 每条摩擦问「仓库里的什么让这事发生」→ 折成按严重度
> 排序的环境改动候选。**只提议不动手**：每条带证据指针 + 因果假设 + 提议 + 风险
> （含误伤面与撤法），经 scrum-master 转 analyst-manager/PO 挑选后才落地。
>
> **候选 9 条**（R1–R3 高 · R4–R6 中 · R7–R9 中低/低）+ 正面确认 3 项（不立候选）。
> 最高严重度：高（R1 装具桩、R2 口径清零、R3 输出管道——均系统性且复发）。

## 输入核对（粮仓指针 → 实读结果）

| 指针 | 实读 | 备注 |
|---|---|---|
| feedback/2026-11-16-glider-engmgr-retro.md | 全文 52 行 | 摩擦主档：M1–M6 + E1–E7 + 流程面沉淀 |
| .scratch/glider/receipts/merge-bug-diagnosis-receipt.md | 全文 | 跨线桥接污染根因链 + glideHygiene 修复 |
| .scratch/glider/receipts/closure-{sweep-receipt,review-two-axis,closeout-main}.md | 全文 | 收口三件：微扫 10 处 / 两轴聚合 / 并版回执 |
| .scratch/glider/retro.md | 全文 | 访谈停摆条目 1（唯一条目） |
| T-G01~T-G08 回执 + 门禁日志 | T-G07/T-G08 精读，其余抽查 | 散点①证据在 T-G07-receipt.md:53 |
| feedback/ 其余 6 份（11-14~11-16 四窗） | 全文 | 复发度判定（R1/R2/R3 的跨窗证据） |
| git log 11-14 起 40 条 | 已核 | 散点④锁定 `3f6a96d update` |
| docs/conventions.md §7.3 / test/conventions.test.js | 现状核 | 防提已落地项；守门落点确认 :135 先例 |
| docs/worktree-pitfalls.md | 现状核 | 无 session_move 异步条/登记核验条（R6 证据） |

结构核验（源码直读，图谱口径外的实据）：glideHygiene 挂点
test/adventure-mode.test.js:476/:502；test/ 内 `globalThis.X =` 写入 **100+ 处**
（R1 误伤面数据）；`function stubThree` 现存 **5 份**（R9：E1 记 3 份后 villager 线
再加 2 份）。retro-inbox/ 在 .opencode/power-luna/ 下不存在（本层粮仓本期无投条
可读，如实记，不据此立候选）。

---

## R1【高】测试装具 globalThis 桩无「铺撤配对」机械约束——单侧绿、合并红，两天三例

**症状与证据**
- 三例同族：①GP04 期 camera 桩（globalThis.camera）老段残留污染新段，级联 2 红
  （feedback/2026-11-16-glider-engmgr-retro.md §一 M6，freshInit 统一复位后自愈）；
  ②po-accept-fix 并版 3 红：poArm() 永久装 globalThis.MobLookKit/town-npc ×案卷③
  懒解析缺参即抛（feedback/2026-11-16-po-accept-fix-batch-retro.md 症状 1）；
  ③glider 并版 2 红：`T-G04 死亡重生`残留 eng 域 gliding 态 × 尾块
  `:5767 globalThis.isGliding` 桥接铺后不撤 → advGlideOn() 恒真
  （receipts/merge-bug-diagnosis-receipt.md §2–§4；修复 glideHygiene()，
  test/adventure-mode.test.js:476–502 源码已核）。
- 共性形态：**两侧单独全绿、同进程全量跑序首次相遇才红**——单票施工与逐票评审
  都看不见，只能靠合并前全量门禁兜底（两例都被兜住，但各花一条 bug-doctor 诊断链）。

**因果假设**：test/ 对 globalThis 的写入无任何机械约束——铺桩与撤桩配对、
「永久装具」报备，全靠装具作者各自自觉；vm 桥接件（引擎绑定直通 globalThis）
天然「铺后不撤」。仓库无扫描守门（test/conventions.test.js 现有 13 条守门不含
装具面），判断题从未变过确定性检查。

**提议**（按成本升序）
1. 守门测试一条（落 test/conventions.test.js，:135 扫描式先例同款）：扫 test/*.js
   中位于测试体内（首个 `test(` 之后）的 `globalThis.X =` 写入点，断言每处要么
   登记进该文件复位出口（freshInit/glideHygiene 族）的覆盖清单，要么行尾带
   「永久装具」报备注释——**验收判据：新增一个不配对不报备的测试内写入点，
   守门红**。po-accept retro 症状 1 建议 3 的具体化，现已有两例沉淀可钉规则。
2. conventions §7 增「装具桩铺撤配对」条款三行：测试体内写 globalThis 必配
   复位出口或报备注释；vm 桥接件同规；跨线并版必跑合并态全量（既有惯例文字化）。
3. 合并涉测试文件时的备忘命令（po-accept 建议 2 原样保留）：
   `git grep -n "globalThis\." test/ | sort` 人工扫装具面。

**风险**：test/ globalThis 写入 100+ 处，**守门必须收窄到「测试体内」**——文件
头装具铺设区（如 adventure-mode.test.js:22–377）是按文件级永久装设计的，全量
扫描会满屏红。落地时先跑一遍清点豁免面（merge-bug-diagnosis-receipt.md §6 已
记 base 体六处 camera/CameraRig 挂载多数无清理——需逐条判定报备或收敛）。
撤法：删守门断言 + §7 三行回退。

## R2【高】口径变更无「旧口径全树清零」验收项——三批才净 + spec 版本残留外溢

**症状与证据**
- 「四槽→五槽」残留分三批扫出：T-G06（armor-overlay 2 处）→ 票外第三处 → 收口
  评审标准轴一次揪 10 处（closure-sweep-receipt.md 全清单：GLOSSARY/mode-kit
  同文件分裂 :21 四槽 vs :43 五槽/css/test/button-icons）；mode-kit 同文件口径
  分裂无人察觉（feedback/2026-11-16-glider-engmgr-retro.md §一 M2）。
- 同族文档面：spec §4.1/§4.2 v1.1 措辞 + §6「收翼 folded」半句，靠规格轴评审
  兜出、转需求线在办批顺平（closure-review-two-axis.md 规格轴建议①；散点③
  ——多版本迁移无清单机制）。
- 先例：wave1 债 5（feedback/2026-11-14-town-villagers-wave1-retro.md）已落地
  「守门测试改源→正文回写」立票规约，但只罩守门测试改源一类，口径变更类未罩。

**因果假设**：口径变更票的验收块只验「新口径落位」，不验「旧口径清零」；旧口径
散布注释/GLOSSARY/spec/test 注释多面，逐票评审各扫各票所有权面，跨票跨文档残留
只能靠收口整体评审兜底——兜底有效但时点最晚（本批两次），spec 残留已出到
用户可见文档面。

**提议**
1. 立票规约补一条（波次一 .scratch/town-design/tickets/README.md §6 同源模板，
   需求线/经理侧生效）：凡口径变更票（槽数/键数/命名改替/spec 版本迁升），验收
   标准自动追加「`git grep 旧口径` 全树零命中（含注释/GLOSSARY/spec/docs）；
   正语义残留逐条判定留痕」——closure-sweep-receipt.md §3 已示范判定法
   （三类正语义：几何描述/他域同名/相对位置），照抄进模板附例。
2. spec 版本迁升票另加「上一版口径清单核对」小节：v(N-1)→vN 时列被替换措辞
   清单，逐条勾销（散点③的机制化）。
3. 可选强化：GLOSSARY/注释守门纳入已知被替换口径词的负向断言（M2 建议②；
   词形须足够特异，见风险）。

**风险**：负向断言选词不当会误伤正语义（「四槽」在城镇 HUD L1-L4、盔甲 2×2
相对位置语义是正用——closure-sweep §3 判定记录可证）；模板追加项略增票面
成本。撤法：模板删行 + 断言删条。

## R3【高】PowerShell 输出管道不可信族四窗五例——§7.3 只堵一半

**症状与证据（按窗）**
- 11-14 wave1 债 4：GBK 管道乱码、Out-File 混合编码日志报废 → 落地 §7.3
  （feedback/2026-11-14-town-villagers-wave1-retro.md）。
- 11-15 east-boundary #1：`>` 重定向落盘 UTF-16——§7.3 只点名管道未点名重定向，
  「纪律字面合规地踩了它」；补丁建议至今未落地（**conventions.md:296 现状可证：
  仅「禁 `| Out-File` 管道」一句**）。
- 11-16 po-accept 环境债再确认（管道/Select-String 吞输出）+ glider M4：npm test
  汇总块行首非 ASCII 标记 Select-String 抓不到、lint 错误列表截断、两份 .scratch
  日志被 git 判二进制（GBK 管道产物，closure-review-two-axis.md 簿记观察）。
- 正面实证：本批 receipts 大量 `> 文件 2>&1` 落盘日志（T-G03-full-test.log 等）
  可读可查——native 命令重定向落盘在本机可用。

**因果假设**：§7.3 按症状逐个堵（先管道、后重定向、再 node 汇总解析），每来一个
新变体踩一次；缺一条按**根因**分的统一规则——PS 5.x GBK 代码页下，凡输出经
PowerShell 对象管道即转码、凡经格式化即污染。规则缺位的代价不只是麻烦：
**证据报废**（判二进制的日志、抓不到的汇总行）直接侵蚀门禁留痕纪律。

**提议**（一处合流改写，别再打补丁）
1. §7.3 改为按输出源分型的统一规则：取证输出一律**一次性落盘文件、read/grep
   消费文件**，禁一切中途管道/Select-String 交互解析；native 命令（node/npm/git）
   用 `命令 > 文件 2>&1`（本批实证可用），cmdlet 格式化输出（diff/对象管道）
   一律工具直写（write/edit）——east-boundary 的 `>` 禁令并入此处，按源分型
   而非一刀切。
2. 顺带 M4 建议②小票：测试汇总行加 ASCII 前缀（`# tests N` / `# pass N`），
   让脚本解析不依赖 CJK 标记。落点在测试装具打印面，需过一次全量回归。

**风险**：低。配方需在本机验证一遍再写死（本批日志已实证 native 侧；cmdlet 侧
沿 east-boundary 案例）；汇总行改动触装具面需回归。撤法：文字回退 + 前缀行回退。

## R4【中】子代理等用户输入停摆——推送不唤醒，发现责任落 PO

**症状与证据**：.scratch/glider/retro.md 条目 1——business-analyst 第二轮 grill
发问后以「等 PO 作答」结束回合（subagent completed），PO 已答但推送不唤醒任何
会话，访谈停摆到 PO 主动质询才发现。当时修复：唤醒令 + 「凡需 PO 输入一律
阻塞式 ask_user」。**三个待裁问句在案未决**（升格通用纪律？manager 侧等待态
可观测？发现责任收回线内？）。

**因果假设**：编制与派令模板里无「需用户输入=必须阻塞 ask_user、禁结束回合等
推送」的显式规则；子代理把 relay 面板当推送通道符合作业直觉但与唤醒机制不符
（结束回合后无唤醒源）。机制面（推送唤醒）非仓库可控，可改的只有纪律面。

**提议**：①派令模板（scrum-master 侧）凡涉用户访谈/提问的子代理派令固定附一句
「用户输入一律 ask_user 阻塞拿答，禁结束回合等推送」；②business-analyst 等
用户面岗位编制加同款一行；③「等待态可观测」列候访谈项不急落地（投入产出比
待 scrum 裁）。此条属 C 组流程纪律，落地权在 scrum-master，env-steward 只提议。

**风险**：极低（纯纪律文字）。撤法：删行。

## R5【中】派令 git 指针无时效自核——合并基线误判风险，两窗两次靠人肉抓住

**症状与证据**：①po-accept retro 症状 3——SM 报 main 82b22b6，实况 3f6a96d/31
文件，报数时点早于 main 推进；②glider 合并窗——准并令后发现 main 又前进
（villager-wave2 收口落版），立即补发通报令按新 tip 重新侦察（交接 Key
decisions「合并基线补丁通报」）。git log 可证 main 当日 09:19 仍在前进
（3f6a96d/0c731c2），合并 13:50 落——窗口内基线漂移是常态不是意外。

**因果假设**：派令携带的 git 指针无生成时点、消费方无进场自核动作，基线新鲜度
全靠个人警觉；本窗两例都被「先自核再动」惯例接住（零事故），但惯例未成文，
下一次新会话不带这段记忆。

**提议**：①派令含 git 指针时固定附 `git rev-parse HEAD` 原样输出 + 生成时点
（scrum-master 派令模板一行）；②进场检查单（票面纪律/worktree-pitfalls 旁）
加一条「指针自核：进场 rev-parse + diff 面实数，与派令不符先报后动」。

**风险**：低。撤法：删行。

## R6【中】worktree 删除编排两坑未回流事故手册——半删失败态危险且知识停在会话缓存

**症状与证据**（交接 gotchas，scrum 收口会话一手经验）
- session_move 异步生效（「下个安全边界」）：与 worktree_remove 同块连调致删除
  失败，失败态=git 登记已删、目录残留部分文件；workaround=改名试探
  （Rename-Item 成功=无 CWD 锁）→ junction 终检（node_modules LinkType）→
  Remove-Item -Recurse -Force。
- `git worktree list` 与磁盘脱节：12 个僵尸登记（目录早已不存在，Test-Path 全
  false），先审计再删除避免重复劳动（villager-wave2 已顺手清理，本线未重复动手）。
- 现状核验：docs/worktree-pitfalls.md 只有 :47（创建后 move）/:61（删后 move 回）
  两条 session_move 相关，**无异步生效条、无删后登记核验条**。

**因果假设**：worktree-pitfalls 是事故手册（事后沉淀），但没有「收口会话新坑
当场回流本册」的机制——新形态知识停在会话缓存里，会话封箱即失，下个开 worktree
的会话要重踩。

**提议**：worktree-pitfalls.md 补三条：①session_move 异步生效（不可与
worktree_remove 同块；半删失败处置序照上）；②删后核验（git worktree list 对照
磁盘，僵尸登记 `git worktree prune`；任何基线操作前重侦察——与交接 gotchas
「世界会在会话中途变」同源）；③维护条款一行「收口会话踩到 worktree 新坑，
退场前回流本册」。

**风险**：低（文档补条）。处置序细节建议落地时与 scrum 收口会话核对一遍
（**待访谈：scrum-master 滑翔翼收口会话——改名试探/junction 终检的具体命令
序**，env-steward 拿不到该 sessionID，由 scrum 安排）。撤法：删条。

## R7【中低】偶发时序红无处置规程 + 首跑证据未保全

**症状与证据**：T-G07-receipt.md:53——改值后第一次全量一次 ERR_ASSERTION，
同代码状态连跑 4 遍全数命中基线 2196/2195/0/1，未复现、未定位到具体测试名，
**「首跑输出未留全」**；engmgr retro M3 同案（散点①）。处置本身正确（连跑判稳、
不判需求因果），但靠工程线自觉，未成文。

**因果假设**：仓库无「偶发红处置规程」；且偶发红的第一次输出（唯一含差异信息
的样本）因「未复现」被弃——若将来真 flaky 混进门禁，既无规程判定、又无历史
样本可蹲点。装具内帧步/定时混合的时序敏感面无登记清单（M3 已列审计候选挂起）。

**提议**：①conventions §7 或票面纪律模板加三行规程：全量偶发红 → 同状态连跑
≥3 遍；仍红开诊断票；**偶发红的首跑完整输出落 .scratch 留证**（证据保全）。
②可选：package.json 加 `test:rep`（npm test 连跑 3 遍）把连跑变一条命令。
③时序审计小票维持 M3 的挂起结论，列候选不催。

**风险**：低；连跑×3（~177s×3）只在偶发红时用，不进常规门禁。撤法：删条款/删脚本。

## R8【低】提交消息无语义下限——`update` 直提 main

**症状与证据**：git log `3f6a96d 11-16 09:19 update`（main 直提，散点④）；
po-accept 环境债记「中文长多 -m 触发 shell 扫描器 invalid-structure，再用短英文
单条绕过」——绕过压力助推短消息，而 §7.3 提交纪律只管拆条/特殊字符，不管语义。
含糊消息直接侵蚀他线合并基线侦察（本窗 main 频繁前进，消息是唯一线索之一）。

**因果假设**：扫描器拒长中文（环境约束）→ 施工被挤向短英文 → 无语义下限约束时
短到 "update"。缺一行下限规则。

**提议**：§7.3 提交纪律补一句：提交消息至少含一个语义单元（票号/文件域/
一句话改了什么），禁裸 update/fix/sync；因扫描器绕道短英文时语义下限不降。

**风险**：低。撤法：删句。

## R9【低】环境债杂项（工程线后续票，不阻塞）

- **stubThree 五份**（源码核验：avatar.test.js:18 / paper-doll:21 / mob-look:247 /
  town-npc:59 / town-npc-idle:158）——E1 记 3 份时已触 §1.10「≥3 处」升格阈值，
  villager 线又加 2 份，**每过一批多一份，抽 test/helpers/three-stub.js 小票的
  收益在涨**（§7.2 单源令扩围需过 §1.10 判据——现已远超）。
- **fake-dom 快照副本**（.scratch/glider/helpers/fake-dom.js，4934B 字节级复制）：
  加快照头注（来源+日期），防工厂演进后无源可考（E2）。
- **瞬态文件纪律**（M5）：reviewer/tdd 岗纪律加「临时文件落 .scratch 或用完即删，
  返回前 git status 自查」——本批零残留事故，一行纪律防复发。

**风险**：低。撤法：各票独立可回退。

---

## 正面确认（保持项，不立候选）

1. **worktree 独立 npm install**（散点⑤）：票面纪律（glider-tickets.md §票面
   纪律 3）+ AGENTS.md + worktree-pitfalls 三处口径一致，本批零 junction 事故——
   知识已固化且有效，无需新改动。
2. **合并安全序 + 合并前全量门禁**：main 在门禁全绿前零接触；两次跨线装具污染
   均被「合并涉测试文件必跑合并态全量」惯例抓住（po-accept retro 症状 1 流程
   评价「惯例有效，保持」；closeout-main.md 门禁三关）——R1 把它文字化，机制
   本身保持。
3. **共树并行纪律**（文件面正交判定 + 全量门禁错峰 + 簿记显式点名文件）：八票
   零争用事故，工程线自用沉淀已录主档 §三，不重复立条。

## 回执

- 落盘：.opencode/power-luna/retro/2026-11-16-glider-closeout-env-retro.md（本件）
- 候选：9 条（高 3 / 中 3 / 中低 3）· 最高严重度：高（R1/R2/R3）
- 待访谈 1 项：R6 处置序细节（scrum-master 滑翔翼收口会话）
- 选中/打回由 scrum-master 带 sessionID 追令回本岗续会落地；不选即搁置，零落地
  风险。
