# ADR 0024 · 外扩·居中走内容坐标系

日期:2026-11-26 · 状态:已采纳(world-tuning T-W1c W1c-09 收口入册; 决策原文 .scratch/world-tuning-eng/arch-tw1-tw1c.md §7 X2 表行; 布局拍板 interview P4/P8——PO「全部场景跟尺寸旋钮统一扩」+「外扩·居中」, 语义权威 docs/world-tuning-spec.md §2.2.2)

## Context

T-W1c 把扩容落成机制: 冒险系(家园核区/四条边缘带/东向主路/远征三图/下界/副本/小镇)与固定坐标场地(建造两场景/坦克/数学岛/跳一跳/指挥官/体验馆)在 160/240/320/480 四档共存, 十四个场景域都要「跟尺寸旋钮统一扩」。平移量 o 已有单一权威(0023), 但「o 怎么进各场景」当时留了实现自由度(docs/world-tuning-spec.md §2.2.2——「逐个改写字面量」还是「建场入口注入偏移、字面量不动」归工程线定)。T-W1c 施工盘点: 字面改写面数百处, 且每新增一处字面即一个漏改点, 480²/240² 每档重犯; 而表装载期派生 + 执行器帧注入可以让字面零动、平移面收窄到「书写面的缝」。八卡施工(02a→08c附)全部建在缝形态上、跨票锚定成立——规则面不可逆, 够立档判据(0023 同款论证)。

## Decision

四条(蓝本 §7 X2 决策列 + T-W1c 施工定型):

1. **书写面 = 内容坐标(160 基准), 平移只在缝上**: 场景表字面零动, 平移走两类缝——表装载期派生(表字段 +o: ADV_EDGE_BASE/ADV_NEWLAND 家族/SHOWROOM/TANK_RANGE/维度锚点表/TOWN_NPC_ANCHORS 派生表)与执行器帧注入(建场入口帧外设偏移、场内结构字面零动: 建造 bfX/bfZ 帧包裹、坦克 TR_O、数学岛 wwO、指挥官 build org 参、跳一跳 hopPathPlan(p, org)、SceneKit.tree org)。
2. **跨文件原点走恒等式通道**: PHASE1_CENTER − 64 ≡ ADV_O ≡ 图心 − 16(config 钉测背书)——任何文件的原点不引具体档数字; 模块级派生 + typeof 守卫兜零(保 Node require 域同名单测), 兜零同时使 160² 恒等回原值——「默认档零变化」是派生的自然结果, 禁 160² 特判(特判破坏派生自洽, 08b 草海满铺先例)。
3. **判据面同源纪律**: 吃世界坐标的散列/噪声判据一律内容坐标化(advContentRand 散列、heightAt opts.org、PrefabKit.place v.org); 语义面本来就该吃世界坐标的判据(巢避让、保护矩形等)不内容化——逐卡裁定留痕(test/size-tiers.test.js 各卡段与验收记录)。
4. **零变化由快照锁背书**: 160² 七场景 sha256 逐字节(段 A)+ 各卡零变化锁条; 非默认档行为由 I0–I10 不变量矩阵(test/size-tiers.test.js, 蓝本 §4.13)背书。

## Considered Options

- **书写面缝派生(采纳, 蓝本 §7 X2)**: 平移面收窄到缝, 字面零动即零漂移面; 每场景一类缝(表派生或帧注入), 逐卡施工逐卡验收——T-W1c 十四卡即按此序落地。
- **逐个改写坐标字面量(spec §2.2.2 原自由度之一, 否决)**: 施工盘点改写面数百处; 每新增字面即新漏改点, 四档矩阵下失控; 已改字面在后续调参时与偏移算式纠缠(字面不再是 160 基准)。
- **建场循环体内现算偏移(否决)**: 比字面改写更散——偏移算式散进每个循环, 无法单点审计; 帧注入把「现算」收拢到建场入口一处, 场内零感知。

## Consequences

- **新场景件的书写纪律**: 表内容坐标 + 两类缝二选一, 零新尺寸数字字面(含 160² 特判禁令); 违规即被 I0–I10 矩阵拦截(Decision 4)。
- **派生自然结果可推**: 草海满铺(非默认档铺到 WORLD_W−1)、展馆账本平移等价(表平移 ⇒ 仿真 diff 平移)、回家落点贴地恒等回原值——不用特判, 恒等式驱动。
- **同名单测双域纪律**: 产线模块被 Node require 域直调时原点通道兜零(0 = 内容坐标即世界坐标), 同名单测零回归(tank-mode 25/25 先例); vm 装具域走真档(location.search 注入)。
- **交叉指针**: js/config.js PHASE1_CENTER(恒等式钉测) · js/modes/tank-range.js TR_O · js/showroom-core.js SR_O · js/math-build-world.js wwO · js/modes/build.js bfX/bfZ · js/hop-world-core.js hopPathPlan(p, org) · docs/adr/0023-content-offset-single-authority.md(o 单一权威——本件是其消费面在场景域的展开) · docs/adr/0025-dev-session-entry-and-save-isolation.md(dev 会话入口与存档隔离——落 0025 时为本件预留编号并要求互写, 此即互写) · docs/adr/0022-expansion-tradeoff-principles.md(取舍原则先例) · .scratch/world-tuning-eng/arch-tw1-tw1c.md §7 X2(决策原文)/§4.3(缝形态)/§4.7(恒等式) · docs/world-tuning-spec.md §2.2.2(布局语义与实现自由度授权) · GLOSSARY「扩容倍数」「外扩居中」「分带」词条(链路速查)。
