# ADR 0023 · 内容偏移 o 的单一权威与消费纪律

日期:2026-11-24 · 状态:已采纳(world-tuning T-W1 W1-08 收口入册; 决策原文 .scratch/world-tuning-eng/arch-tw1-tw1c.md §7 X1 表行; 权威本体不立 ADR 的裁定 docs/world-tuning-spec.md §4.6 #1——边界外移可逆, 本件只立 o 的权威与消费纪律)

## Context

T-W1 把边缘几何从写死 160 坐标解成随世界尺寸派生(尺寸旋钮 NCX/NCZ 在 js/config.js): 场景内容仍按 160 基准内容坐标书写, 非默认档靠「外扩·居中」平移落位——平移量 o(内容偏移)从散落在各判据里各算各的 `WORLD_W−160` 收口为单一权威 js/adventure-core.js `advContentOffset`(装载期一次求值 `ADV_O`)。o 本身是纯派生量, 但消费它的三条规则(见 Decision)一旦被 T-W3 迁移按其发布, 再改规则就会让已迁移的档二次错位(docs/world-tuning-spec.md §2.5 ADR 行与 §4.6 #3 同款论证); T-W2b/T-W2c 的 demo 锚点也建在它上面——规则面不可逆, 够立档判据(取舍原则先例 docs/adr/0022-expansion-tradeoff-principles.md 同款不可逆性论证)。

## Decision

三条(蓝本 §7 X1 决策列照录):

1. **o 只由 advContentOffset 定义、不落盘**: 全仓 `WORLD_W−160`/`WORLD_D−160` 只许此一处(grep 验收); o 永远是派生量, 进存档即违规(T-W3 约束 C1, 蓝本 §2/§9)——尺寸档本身是真源。
2. **离边距离恒定、沿边位置 = 内容坐标 + o**: 带几何深度轴一律以「离外缘格数 d」登记(重锚不变), 沿边轴以内容坐标登记(重锚 +o)——160 基准表 ADV_EDGE_BASE 的两轴口径。
3. **沿边周期与散列函数的自变量是内容坐标**: 带建场散列吃局部坐标(advEdgeFrame 的 a/r 经 org 注入 js/scene-kit.js 树家族), 尺寸放大不改变散布相位。

## Considered Options

- **单立 o 纪律 ADR(采纳, 蓝本 §7 X1)**: 规则面不可逆(见 Context), 且它是 T-W3 迁移规则与 T-W2b/T-W2c demo 锚点的共同前提——错过 T-W1 合入窗, 后续每张票都在无契约的 o 上施工。
- **连边缘几何权威本体一起立(否决, docs/world-tuning-spec.md §4.6 #1 已裁)**: 权威本体可逆(表常量改动有同源变异测试网兜底), 立了反而锁死调参手; 只立 o 的权威与消费纪律。
- **不立, 只留代码注释(否决)**: 消费纪律散在注释里无裁法出处——T-W3 迁移发布后改规则 = 已迁移档二次错位, 不可逆面够立档判据。

## Consequences

- **o 不落盘是硬约束**: 存档永远只存世界尺寸与内容坐标, o 在装载期由 `advContentOffset(WORLD_W, WORLD_D)` 现算(js/adventure-core.js ADV_O 注记)——换尺寸档重进即重锚, 老档零迁移。
- **新带建场件/判据的书写纪律**: 深度轴写 d(离外缘格数)、沿边轴写内容坐标、散列吃内容坐标; 违规即被同源 grep/变异测试网拦截(T-W1 验收口径)。
- **不可逆性论证**: T-W3 迁移按此规则发布后, 改「离边距离恒定」「沿边位置 = 内容坐标 + o」「散列自变量是内容坐标」任一条, 都会让已迁移的档二次错位; T-W2b/T-W2c 的 demo 锚点建在其上, 反转 = 锚点全迁。规则文本可改, 改的是已发布迁移档的对齐前提, 满足「不可逆」立档判据(对照 docs/world-tuning-spec.md §4.6 #4 的不立反例——可逐项回退的玩家数值裁定)。
- **交叉指针**: js/adventure-core.js advContentOffset(o 单一权威)/ADV_EDGE_BASE(两轴口径)/advEdgeGeom(派生消费) · js/scene-kit.js 树家族 org 参数(散列吃内容坐标的执行面) · .scratch/world-tuning-eng/arch-tw1-tw1c.md §7 X1(决策原文)/§2·§9(T-W3 约束 C1) · docs/world-tuning-spec.md §4.6 #1(边缘几何权威本体不立的裁定)/§2.5(迁移规则与二次错位论证) · docs/adr/0022-expansion-tradeoff-principles.md(取舍原则先例) · GLOSSARY『边缘几何权威』词条(链路速查)。

订正（2026-11-26，随 ADR 0026 落笔）：Consequences 第一条「存档永远只存世界尺寸与内容坐标……老档零迁移」只对生成物成立（带 / 边缘几何 / 建场件换档重锚）；存档坐标键记的是世界坐标，换档须迁移，见 docs/adr/0026-save-migration-strategy-a.md。「只存世界尺寸」自 0026 起落实为档内 `layout {w, d}`。
