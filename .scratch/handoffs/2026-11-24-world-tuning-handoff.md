# 交接文:world-tuning 需求线 → 工程线(2026-11-24,analyst-manager)

> 接力焦点:**执行 T-W0,然后按票图推进机制线**。本文件是唯一交接权威;工程线不读会话历史,只读本文件 + 票图 + spec。

## 0. 一句话状态

PO 已两批全确认(spec 4/4、票图+交棒 2/2),票图 v1.1 共 **14 张票**落盘待施工;**零提交**——一切随 T-W0 批入 main;T-W0 本身就是开 worktree 的闸。

## 1. 工件路标(全部已落盘,均为未跟踪文件,随 T-W0 入册)

| 工件 | 路径 | 说明 |
|---|---|---|
| 票图(施工权威) | `docs/world-tuning-tickets.md` | v1.1,14 票;头块→解票须知 8 条→守门口径→tracer-bullet 纪律→总览+edges 图→逐票 |
| spec(验收合同,已定稿) | `docs/world-tuning-spec.md` | §0–§12;整体验收 §3.1(归属 T-W7);设计稿路标 §6;票图骨架 §9.1;数值锚名 §5.7 |
| 需求边界权威 | `.scratch/world-tuning/interview.md` | P1–P17、U-a~U-k、备忘一~三、勘误补遗 |
| 研究件四份 | `.scratch/world-tuning/` | performance-scaling(§5.5 实测对账)/voxel-conventions/lod-revival/mc-alignment-research |
| 审计原件(源路径,**仅 T-W0 归位时用一次**) | `.opencode/power-luna/audit/2026-11-23-world-tuning-deepening-audit.md` | 归位为 `docs/world-tuning-deepening-audit.md`;归位后一切引用只用 docs 路径,**票面/spec 禁引原路径**(守门测试对死链即红) |
| U9 骨架(设计线在盘件) | `docs/design/world-tuning-demo-ratio-visual-spec.md` | 正文待补;§9.7 留给需求线誊抄 |

## 2. 首步:T-W0(主 checkout 执行,不开 worktree)

票面为准(`docs/world-tuning-tickets.md` T-W0),要点:
1. 审计报告按上表源路径归位 `docs/world-tuning-deepening-audit.md`(文件头加生命周期行);
2. 同批入册:spec、tickets、取舍原则 ADR 落笔(编号落笔前 docs/adr/ 目录实查,不撞号)、docs/README.md 索引行(§9.3 建议)、`.scratch/world-tuning/` 需求线六件(interview/optimization-candidates/performance-scaling/voxel-conventions/lod-revival/mc-alignment-research)**原位 git add,不升格不改名**;
3. **逐文件显式 `git add`,严禁 `git add -A` / `git add .`**——工作区有非本线未提交改动(`.opencode/agents/` 八文件、`tools/`、`.scratch/town-design/` 一件),严禁卷入;
4. 验收:`git show --stat` 只含显式名单内文件;`npm test` 全绿(含守门 13/13);文件 LF/无 BOM/收尾换行;
5. 合入后开 world-tuning worktree,按 `docs/worktree-pitfalls.md` 纪律:第一步全量建图谱(`build_or_update_graph_tool({repo_root:"<worktree 绝对路径>", full_rebuild:true})`),npm 依赖独立安装,**严禁 junction 借主仓库 node_modules**。

## 3. T-W0 之后(机制线并行,全部已拍板需求)

- **T-W1**(边缘几何权威+修 BUG-1)/ **T-W1b**(玩家数值对齐 MC,实现子边)/ **T-W1c**(外扩·居中+分带最小生成+尺寸档开发开关,默认 M=1)——blocking 关系见票图 edges 图(T-W1→T-W1c 是拆票坐实的边:内容偏移 o 单一权威)。
- 每票完成后游戏可跑、验收可见(tracer-bullet 纪律,票图「tracer-bullet 纪律」节)。
- **红线**(解票须知 5):拍板前产线默认不变(M=1/K=1/无远处简化);T14 三钉(test/world-rings.test.js)在 T-W5 前一个不动;玩家数值只改已裁四项(步速 4.317/疾跑 5.612/碰撞宽 0.6/modelScale 0.9375),**偏离三项维持现仓值是 PO 裁定,定案不是遗漏**。

## 4. 外部前置(设计线,不归工程线)

- **U9 定稿在 main = T-W2 硬闸**(骨架不算,判据 spec §6);W1-1→T-W1b 复验子边;W1-3→T-W2b 设计子边;W1-2→T-W2c 设计子边。设计线正在补 U9 正文与 W1 三稿(重对表 spec 定稿态后出稿)。
- 设计稿定稿入 main 后,**由需求线把票面规格节誊抄进对应票**(票图解票须知 2;U9 骨架 §9.7 即为此设),誊抄未落票不开工——工程线到这一步时向需求线(relay 群 world-tuning 的 analyst-manager)要誊抄完成信号,不要自行判定。
- 拍板线 T-W3~T-W6 全部 blocked by T-W2d 的 PO 拍板(D1/D2/D3),不得预先实施。

## 5. 沟通与异常

- 协调群:relay group `world-tuning`(工程线开工后自开 line 入群,名字自起;需求线 analyst-manager 与 scrum-master 在群)。
- 需求变更/设计异议:退回需求线(经群或直发 analyst-manager),不现场改 spec/票。
- PO 拍板(D1/D2/D3)由需求线组织,工程线在 T-W2d 完成实机量测后经群通知需求线。

## 6. 陷阱速查(拆票会话亲历,详情见其交接素材要点)

- 改票面/spec 先读确切行再编辑(折行位置与记忆不一致);
- 自检脚本必须打印匹配计数(「0 条不合格」可能是「0 条匹配」假通过);
- 宣布「票面有错」前先读源码(两次凭推断判错均被推翻);
- 性能/内存数字必带口径(开发机 vs iPad5、实测 vs 内插、MiB vs MB);iPad5 真机零实测,开发机数字只排触线顺序。

## 7. 验收基线(交接时点)

`npm test` 2601 过/0 败/1 跳过(T7 门控);`npm run lint` 零错误;两份文档零死链;票面 49 个节号引用零失效。复验脚本(只读,OS temp,短期有效):`%TEMP%\opencode\wt-ticket-check.js`、`wt-ref-check.js`。
