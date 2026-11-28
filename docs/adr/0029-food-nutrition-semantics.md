# ADR 0029 · 食物营养语义:ITEMS.food 从「直接回血」改写为 MC 营养模型

日期:2026-11-29 · 状态:已采纳(scrum-master 代行 PO 拍板 P4, hunger-spec §0.1;施工期 T-H04 落地, T-H06 落册)

## Context

饥饿系统立项(正典取证 docs/mc-hunger-research.md)前, ITEMS 食物条目的 `food`
字段语义是「吃了直接回 HP」: 点击瞬发进食、apple food=4 回 4 血、bread food=8
回 8 血、golden_apple food=30+full 旗标回满血。饥饿系统引入 MC 三值模型
(饥饿值/饱和度/耗竭度)后,「食物回饥饿、饥饿回血」成为正典反馈回路的根:
食物不再直接回 HP, `food` 字段的原语义与新体系直接冲突——一个字段装不下
两种语义。

拍板 P4: `ITEMS.food` 语义改写为 MC 营养模型(food+sat 双字段, 12 种现有食物
逐一对齐 research §7 数值表);进食后不再直接回 HP。这是**数据契约改写**:
字段含义换轨后, 旧口径的读档数据、存量文档(GLOSSARY「物品核心」「探险模式」
词条与 items-core 行内注释)、既有测试断言(items-core.test food 数值表、
adventure-core advEatPolicy 断言)全部随之换口径,不可逆。

## Considered Options

- **A. 语义改写(采纳)**: `food` 原地换语义=饥饿恢复点数, 新增 `sat`=饱和度
  恢复点数; `full` 旗标退役删除, 不留双语义过渡。金苹果简化口径 food 4 /
  sat 9.6 / heal 10(一次性直回 HP, heal 字段存在即兼饱腹例外——正典生命
  恢复 II+伤害吸收需状态效果系统, 本项目无, 折算一次性直回保「紧急救命果」
  身份);腐肉简化口径 food 4 / sat 0.8 / sick 0.8(正典 80% 概率 Hunger I
  全程耗竭 3.0, 无状态效果系统折算为命中一次 exh+3.0 一次性入账)。
- **B. 双字段并存(否决)**: `food` 保留回血语义、新增 `nutrition` 字段装新
  语义——两套进食语义并存, 每个消费点都要二选一, 「吃了到底回什么」读代码
  与读档都歧义;勘察报告已预警此路波及所有持食物路径(训练营奖励/数学奖池/
  掉落表), 并存让波及面翻倍而不消除。
- **C. 维持现状, 食物不接入饥饿(否决)**: 「吃得像 MC」是特性核心验收锚
  (长按啃面包回条子), 砍掉则饥饿条只出不进, 孩子饿死循环无解。

## Consequences

- **字段口径(唯一权威 js/items-core.js 食物段行内注释)**: `food`=饥饿恢复
  点数; `sat`=饱和度恢复点数; `heal`=一次性直回 HP(存在即享饱腹例外, 现仅
  金苹果); `sick`=腐肉恶心概率。进食入账公式: hunger'=min(20, hunger+food)、
  sat'=min(sat+食物sat, hunger')(上限不变式)。
- **数值换轨两处**: 面包 food 8(旧回血 8)→5/sat 6(正典);金苹果 food 30+full
  →4/sat 9.6/heal 10——语义域换轨非数值微调。生肉四件与熟羊肉 sat 为公式
  推导值(sat=food×档位系数×2, hunger-spec D4, 待补正典取证, 修正不判需求
  变更)。
- **波及面(施工证据 T-H04)**: items-core 数值表逐行改写;adventure-core
  advEatPolicy(旧瞬发进食政策)退役删除, 语义宿主迁 hunger-core.eatPolicy;
  items-core.test 与 adventure-mode.test 旧口径断言改写(spec 背书红先行);
  进食交互从瞬发点击改长按 1.6 秒(hunger-spec D9)。
- **零波及面**: focus/math 训练营奖励链只发物品 id 不读 food 值, 零改动;
  item-hint-registry 键集守门不受字段改动影响(未新增物品)。
- **不可逆性**: 字段语义换轨后, 老代码路径(瞬发回血)整体退役, 无双语义
  过渡期;存量档不迁移——档里从未存过 food 字段(食物在背包槽内, 槽形只有
  id/n/dur), 故零读档迁移成本;文档口径以本 ADR 落册时间为界。
- GLOSSARY 词条「营养语义(ITEMS Nutrition)」是本决策的词汇落点;进食长按
  状态机与音效登记(eat_bite/eat_done 先于调用)见 hunger-spec §3.6。
