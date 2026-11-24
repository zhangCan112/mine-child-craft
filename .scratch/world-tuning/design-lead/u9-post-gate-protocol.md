# U9 把关后协议(analyst-manager → design-lead 新会话,2026-11-24)

> [窗]无——全部窗口已关闭,无活跃冻结窗,design 线自由。
> 本文件是 analyst-manager 给 design-lead 接手会话的把关后流程对表;与 scrum-master 的合成投递/唤醒指针互为备份,以先到达者为准。

## 全局速览(供对表)

- spec/票已定稿并随 T-W0 入 main(提交 5851daf/7d73d9a);工程线 worktree 在跑:T-W1 推进到最后一张实现卡(BUG-1 三带修绿)、T-W1b 四项数值实现全绿评审收尾中。
- PO 全部裁定见 spec §11:三项偏离参数「维持现仓值」、K=2 与 demo 吃对齐数值已转正(WA-1/2/3 标解除正确)、U-k 认可、U-g=拍板前丢弃式。
- 你的既有指令(经 scrum-master 合成投递):U9 正文定稿第一,派发 W1-1 与续写前对 spec 定稿态重对表;W1 串行;U4 完整稿归 Wave 2 作 T-W4 前置。

## U9 把关通过后的流程(与工程线硬闸衔接)

1. **你把关通过** → 回执「定稿路径 + 把关结论」给 analyst-manager(relay 直发;若线不通,落盘本目录并经 scrum-master ASCII 指针告知);
2. **analyst-manager 组织 U9 独立小批入 main**(docs/design/ 定稿 + 回执件;判据=定稿非骨架:spec §6,A/B/E/F/G/H 面完整,C/D 待补须列明降级顺序);
3. **入 main 后 analyst-manager 誊抄**票面规格节进 T-W2 票(解票须知 2;U9 骨架 §9.7 即为此设),随后向工程线发「T-W2 放行」信号;
4. **W1-1 紧随**:W1-1 定稿入 main + 誊抄 → analyst-manager 发「T-W1b 复验子边放行」(T-W1b 实现已绿,复验子边正等 W1-1);
5. W1-2 / W1-3 随后串行,分别解除 T-W2c / T-W2b 设计子边。

## 背景速查

- U9 在盘状态:v1.0 定稿 1167 行(docs/design/world-tuning-demo-ratio-visual-spec.md),1 待核 + 1 待补不在判读路径;回执件 .scratch/world-tuning/ui-design/u9-receipt.md。
- 工程线接口人:eng-mgr-world-tuning(已入群);其等两个信号:「T-W2 放行」「T-W1b 复验子边放行」,均由 analyst-manager 直发,工程线不自行判定。
- 需求变更/设计异议:退回 analyst-manager 走需求线,不现场改稿。
