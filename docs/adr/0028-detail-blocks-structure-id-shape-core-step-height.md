# ADR 0028 · 格内细件三不可逆点并案：状态结构即 id · 形状核心独立模块 · 步高 0.6

日期：2026-11-28 · 状态：已采纳（world-tuning T-W6a「格内细件 a」设计件过会裁，2026-11-28 工程线经理裁三点并案、需求线追认；方案与读数全文 `.scratch/world-tuning-eng/arch-tw6a-detail-blocks.md` §1–§3 与 §12，探针证据 `.scratch/world-tuning-eng/arch-tw6a-probe-evidence.md`；视觉规格权威 `docs/design/world-tuning-detail-blocks-visual-spec.md` U1 v1.1）

## Context

半格可站立面第一次进引擎。现行世界里碰撞是整格口径（voxel.js `collides` 圈格＋`isSolid`），每格是 `worldCells` 的一个 `Uint8Array` 元素，方块状态一律「状态即 id」（门四 id、上下半门、麦四阶段先例，config.js）。T-W6a 把下半砖／上半砖／楼梯／栅栏接进来，要在三处各做一个选择；三处都有事后难改的面，落笔时点又相同——都在首批含细件的存档落盘之前——故并案一件（ADR 0022 判「不同时点的决策不互相绑架修订节奏」，本三点同一时点、同一张票、同一条依赖链 D1 → D2 → D3）。

外观与判据的权威在 U1 定稿（表 GEO-D／STATE-D／STEP-D 与 DB-S 系列走查项）；本件只定机制，不定外观。设计件经探针取证（基线 feat/world-tuning @ e3fde10，物理与剔面两支自检）与过会，下文读数均出自探针输出。

## Decision

1. **D1 存档表示＝结构即 id**：楼梯朝向四向各一个 id、叠成整块每材质一个独立 id——BLOCKS 15 行落 83–97（基础 7 件＋朝向 +6＋叠成整块 +2）。半砖上／下、楼梯朝向、叠成整块都进存档；栅栏连接现算、零存储。
2. **D2 形状权威＝独立纯模块 `js/shape-core.js`（形状核心 ShapeCore）**：「方块 id → 格内盒」的几何表、七个谓词与两个纯函数收在这一个文件，只依赖 config.js；依赖方向 `config.js → shape-core.js → {voxel.js, mesh-core.js}`。两套盒是它的要害：碰撞盒（`boxesOf`，栅栏＝满格脚印 × 高 1.75）给物理、射线、实体贴地读，视觉部件（`partsOf`，栅栏＝柱＋每连接向两档）给网格化读。`voxel.js` 与 `mesh-core.js`（含 `mesh-worker.js` 的 `importScripts`）各在装载期 `mkPolicy(BLOCKS)` 装配一次。
3. **D3 步高＝新增玩家数值 `PLAYER.stepHeight = 0.6`，步高先于自动跳**：贴地水平受阻时先试步高——净空检查（人物整体抬一个步高后畅通）＋候选脚印内落在 `(pos.y, pos.y + stepHeight]` 的最高盒顶，两条都成立则一帧抬到盒顶，否则照旧受阻、交给自动跳。

## Considered Options

**D1 存档表示**

- **甲 结构即 id（采纳）**：存档、edits 账本、`packChunkData`、Worker 全零改动，旧档零迁移；与 config.js「状态即 id」一以贯之。
- **乙 id＋并行状态面（否决）**：楼梯每材质 1 个 id、朝向存一张状态面——省 6 个 id，代价是账本编码扩、5 处 replay 调用点同改、`packChunkData` 加通道＋Worker 消息，还要动 T-W3 刚落的存档迁移链（ADR 0026，feat/world-tuning 线）。design-lead 的方向性意见同此（朝向 id 化，存档表示零改动）。

**D2 形状权威落位**

- **甲 盒表数字进 BLOCKS 行（否决）**：几何与读它的算法被拆到两处，config.js 是数据表不是算法家。
- **乙 新纯核心（采纳）**：conventions §1.3 三问全是——一个责任（方块 id → 格内盒）／一份 vocabulary（形状核心）／一个 interface（`mkPolicy`＋两个纯函数）。六类消费方（玩家物理、射线、网格化、实体贴地、放置、级联支承）共读同一份盒表；栅栏「碰撞满格 × 1.75、视觉柱＋横档」两套口径只有在这里能一处说清。
- **丙 放进 voxel.js（否决）**：`mesh-core.js` 就得依赖体素模型，破坏「世界数据随 pack 传递」的隔离——形状是 pack 行的派生，不该经体素模型转手（`mesh-worker.js` 已装载 voxel.js，那是为 `hashRand` 取随机源，不是取形状）。

**D3 步高**

- **新增步高 0.6（采纳）**：U1 定稿 WAD-6「走台阶不用跳」与表 STEP-D 的机制前提——下半砖与楼梯低级（都高 0.5）靠它走上去。探针 C 台：走下半砖步高 1 次、单级楼梯 2 次、三级连续 6 次，自动跳 0 次；14 个全整块场景 × 3 帧长合计 8,415 帧次与现码逐位全等。楼梯高级半幅（高 1.0）在窗口外，步高不接管，照旧挡人或自动跳——与整块台阶同款。
- **不做步高（否决）**：半砖与楼梯对电脑端（自动跳关）就是一排矮墙，U1 的 DB-S1／S2／S10 全不成立；触屏端只能靠自动跳，违「走上半砖／楼梯时没有起跳动作」。
- **数值取 0.6**：MC 同款，U1 表 STEP-D 设计定稿；下半砖高 0.5，留 0.1 余量。

## Consequences

**D1 存档表示**

- 旧档零迁移；每加一种朝向态＝加一个 id；`Uint8` 上限 255 对本批无约束（83–97，六支在飞分支重核无占用）。
- 叠成整块是普通整块行（不带 `shape`：渲染走立方体路径、碰撞整格、挡光同整块），只是 `drop` 掉 2 块半砖——对碰撞、射线、光照、剔面零特判。
- **不可逆性**：一旦有含细件的存档落盘，格内 id 的语义就不能再改——改表示＝让已落盘的档二次错位，与 ADR 0026 同一类。
- 守门：blocks-fields.test.js 号段红线转 97；edits 账本 15 个 id 往返（设计件 C11）。

**D2 形状权威落位**

- 新增一条依赖边与一条链序 gate（config.js → shape-core.js → voxel.js → mesh-core.js）；测试装具装载清单约 30 份各加一项，漏加即 ReferenceError、炸得响。
- 身份谓词单一权威由测试守（「细件行与母方块行 `hard`／`tool`／`tier` 逐值相等」）；`-core` 后缀硬性要求照 conventions（零 THREE、零 DOM、加载零副作用、必配同名单测）。它是引擎硬依赖，不给 `typeof` 守卫——缺装应当场炸，不该静默降级。
- **难逆性**：应用侧（mobs.js／drops.js／mode-kit.js／place-kit.js／adventure-core.js／world.js）与两处引擎核心都依赖 `ShapeCore` 的 interface 之后，再挪落位＝十个上下的文件加约 30 份装具同改。栅栏两套盒的口径（design-lead 裁决⑨：碰撞盒＝满格脚印 × 高 1.75，MC 同款）从此一处权威。
- 交叠：tw5 的 `meshChunkLod` 两处同式判词一并换（T-W5 交叠纪律）。

**D3 步高**

- **数值可逐项回退**：config.js `PLAYER` 表一行；复验不过则独立回退，回退＝无步高，走 U1 §6.1 降级口径（触屏自动跳送上／电脑手动跳）。站定贴面（设计件 C6）不随它退。
- **不可逆的是机制与边界口径，不是数值**：①「半格可站立面可步行」成为产线落位（檐板、窗台、畜栏踏石）与 U1 判据 DB-S1／S2／S10 的设计前提，撤机制＝这些件从台阶变障碍；②票面边界 P-8「不改玩家数值」从此读作「管改动不管新增」（spec §5.5 登记行在案），日后「MC 有、本仓无」的数值有了「新增＋登记」的先例口径。
- **与 spec §4.6 #4 的关系**：#4 否决的是「玩家数值全部对齐 MC」整包立 ADR（逐项可回退，不满足不可逆）；本点入册凭的是上两条，不与它冲突。spec §4.6 的 ADR 裁量表尚未列本件（现至 #4），补行随需求线。
- 连带两处既有读数会变（知悉级）：落差读数按实际落点（走下半砖 0.5、三级连续最大 1.5，`floor` 后离 `GLIDE.safeFall = 3` 很远，零伤害）；滑翔离地列探改读真盒面（`pos.y − py`），保住篝火乘流「离地即展」豁免（ADR 0017）对半砖矮坎的一致性。全整块世界读数逐值不变。
- 守门：I-1 金样锁——改 voxel.js 之前对现码取 14 个全整块场景 × 3 帧长的基线，落定后本票任何卡不得改，它是「步高只对细件生效」的保险丝；`PLAYER.stepHeight === 0.6` 参数锚。

**交叉指针**：`.scratch/world-tuning-eng/arch-tw6a-detail-blocks.md` §1（D1）／§2（D2）／§3（D3、不变量 I-1..I-10）／§12（红绿卡 C1–C12）· `.scratch/world-tuning-eng/arch-tw6a-probe-evidence.md`（探针读数）· `docs/design/world-tuning-detail-blocks-visual-spec.md`（U1 v1.1：表 GEO-D／STATE-D／STEP-D、DB-S1–S11）· `docs/world-tuning-spec.md` §5.5（步高登记行）／§4.6（ADR 裁量）· `docs/adr/0022-expansion-tradeoff-principles.md`（单立与并入的判法）· ADR 0026（存档迁移策略 A；feat/world-tuning 线在册，随集成收口回带 main）· `docs/adr/0017-campfire-updraft-glider-exception.md`（乘流豁免）· `docs/adr/0021-campfire-light-opacity-thin-fork.md`（文档级分叉镜像三处的先例，本票挡光谓词 `opaque` 加 `!shape` 沿用）· `docs/conventions.md` §1.3（三问）／§1.11（ADR）。
