# T-W6a / T-W6b 预热注记 · 格内细件（architect · 2026-11-28）

> **状态：预热注记——不入库、不拍板、不施工。** 派令＝工程线经理「T-W6 派生细件票」预热令（三件：子票结构与判型 /
> 连锁 19 条预读 / 行号口径警示）。正式设计件（含物理方案）另出；本件是它的输入，也是经理判型的依据。
> **基线**：`feat/world-tuning` @ `3322801`（U1 稿行号口径）。成稿时集成 tip 已到 `e3fde10`——并入 main 批(二-r) / (二-t) / (二-s)
> 三笔**纯文档批**；`3322801..e3fde10` 在 js/、test/、index.html、css/、server.js、package.json 上**零差**（`git diff --stat` 核）
> ⇒ 行号口径不变；施工基线应取 `e3fde10` 或其后。
> **派令下达后落地的事实**（本件按新事实对表）：U1 定稿入 main `730bdc0`（硬闸 ✓）；**T-W6a / T-W6b 已立票**
> （main `6088d0b`，docs/world-tuning-tickets.md L1344 / L1371，照 U1 §10.6 誊抄）；GLOSSARY「格内细件」词条已收（连锁 16 销）；
> u1-icons 素材包入 main `90dceeb`（T-W6b 的图标数据依赖 ✓）。
> **口径**：本件零改码、零落库、未跑测试。行号与调用点全部只读核验（read / node / git grep）。标「已核」＝读过源码或脚本数过；
> 标「推演」＝读源码推出、未实跑。性能与帧率零实测。
> **引用写法**：文件 + 锚名（函数 / 常量）在前；括注的行号是 fwt 口径，仅供对稿，漂移即失效。

---

## 0. 一页结论

| 问 | 预热结论（判定，非拍板） | 详见 |
|---|---|---|
| **判型** | **T-W6a 命中 architect 触发面**——建议不直派主：architect 出设计件（含物理方案）→ 过派令方 → 拆红绿卡。**T-W6b 不命中**——直接派主（既有注册表接缝，T-W9 / T-W11 同口径） | §1 |
| **子票与 blocking** | a / b 两分成立、已落票。预判要补三条边：① a 的「第一步」宜显式成**方案段**（过派令方＝施工合同的前置）；② b 的调色板项真依赖＝a 的 **ModeKit.editHit 形状感知**（建造模式不走 PlaceKit）；③ **demo 清理边（T-W6 要求 6）没落进 a / b 票文**，且与 tw5 对 demo-ratio.js 的改动相交 | §2 |
| **票文缺口** | T-W6a / b 照 §10.6 草案誊抄，**缺「要求」「源码挂靠点」两节**，连锁 19 条未逐条落票面——§3.1 的落点列可直接当挂靠清单底稿 | §2.3 |
| **19 条归组** | 根＝连锁 3（状态表示）与连锁 2（碰撞盒表）；独立可先行＝4 / 7；零代码只补测试＝9（但「沙停半格高」对不上，§7-1）；跨票＝15（T-W5）。源码预读另补出 5 处 U1 漏列面 | §3 |
| **物理方案** | 备八个决策点（D1–D8），一条不选。源码证据足以定论的判定有四条：`groundTop` 的整数返回不能动；`collideExtra` 不堪承载；mobs 走列顶模型，栅栏 1.75 对牲畜不会自动生效；步高是**现仓没有的新玩家数值** | §4 |
| **行号口径** | U1 行号抽核 50 余个锚点，全部吻合 fwt @ 3322801（＝e3fde10）。拿 main 对稿错位 3～598 行；tw4 合入后 adventure-core.js 再 +184；tw5 合入后 mesh-core.js +10、world.js +49、config.js +27 | §5 |
| **交叠面** | 碰撞域（voxel.js / mobs.js）与挡光域（light-core.js）对 T-W4 **零代码交叠**；交叠只在 adventure-core.js 建场段（同文件不同段）、四件共同文件的行号漂移、测试定档纪律。mesh-core.js 的真交叠面是 **T-W5** | §6 |

---

## 1. 判型判定

### 1.1 结论

- **T-W6a（格内细件 a）：命中。** 判型建议＝architect 设计件先行；设计件里含「票内第一步」的物理方案；派令方过方案之后才拆红绿卡。
- **T-W6b（格内细件 b）：不命中。** 判型建议＝直接派主。接缝全是既有的：`ITEMS` 注册行、craft-core.js 配方表（门 `:218-219`、
  玻璃板 `:221-222` 先例）、`ITEM_PIX` 字符画表（icons.js `:1272`，素材包已入库）、held-item.js `mkBlockDef`（`:344-395`；
  床的多件装配 `:365-378` 就是手持细件的先例）、`BUILD_PALETTE`（build.js `:13`）。无新领域、无单向门。

### 1.2 T-W6a 命中的四条理由

**R1 新领域第一票——「碰撞体与格一一对应」这条隐式恒等第一次被生产代码打破。**

体素模型（VoxelModel）词条自述「方块世界的数据与规则：存取、碰撞、物理、射线」，现行三条都建立在整数格上（均已核）：

- 碰撞：`collides()` 把人物盒盖到的整数格逐个查 `isSolid`（voxel.js `:261-275`；`isSolid` `:82-86` 只看 `solid !== false`）；
- 落地：`pos.y = floor(ny + 1e-4) + 1`，贴齐整格顶（voxel.js `:457`）；顶头 / 水平贴齐同理（`:470`、`:479-490`）；
- 射线与列顶：`raycastVoxel()` 命中格入口即返（`:155-191`）；`groundTop()` 返回列内最高非空气格的整数 y（`:96-105`）。

U1 的 F1 / F3 是佐证：仓库里所有「非整块」的件（thin 薄块、篝火、门额牌）物理上仍是整格。细件 a 是第一件要求
**渲染形状＝碰撞形状＝可站立面**三合一的东西。它改的是引擎最热两条路径上的不变量（`getBlock`「全游戏最热路径」；`physics`
每帧），消费方横跨玩家物理、怪物、掉落物、射线拾取、相机、坦克、放置守卫。

**R2 动模块边界——要立一条新依赖边与一个新的单一权威。**

「旗标 → 形状」这份知识现在只住在渲染侧：mesh-core.js 的旗标分支与部件表（`pushBedBox` `:95-126`、`CF_PARTS`
`:150-161`、`pushCampfireParts` `:162-205`、`pushTorch` `:255-288`、`pushPane` `:354-446`），唯一消费者是渲染。
细件 a 要求同一份盒表被六类消费方读（调用面已核，详见 §3.1 与 §4-D5）：

| 消费方 | 现状接缝 | 读盒表要什么 |
|---|---|---|
| 渲染 | mesh-core.js `meshChunk` | 盒 + 逐面像素窗 + 朝向 / 连接 |
| 玩家碰撞、射线、落地 | voxel.js `collides` / `physics` / `raycastVoxel` | 盒（含栅栏 1.75 的碰撞高） |
| 怪物、掉落物贴地 | mobs.js `groundUnderAt`、mob-core.js `stepMove`、drops.js | 列碰撞顶高 |
| 放置（两条 adapter） | mode-kit.js `editHit`；place-kit.js `tryPlace` → adventure-core.js `advPlaceCheck` | 盒面 + 顶面高度 |
| 支承判据 | cascade-core.js `isSupport` / `thinSupported` | 「顶面是否齐整格高」 |
| 高亮、手持 | world.js `highlightShape`、held-item.js `mkBlockDef` | 盒 |

无论权威最后落在 config 数据行、新 `-core`，还是 voxel.js，都是在立新边。T-W6 要求 2 把「动模块边界 / 单向门决策先过
architect」写成了规则——那条规则是给 K≠1 路线的，但判据本身与路线无关。

**R3 不可逆决策成簇，且相互咬合。**

- 形状状态的存档表示：落盘后改表示要迁移（T-W3 刚落 ADR 0026 迁移链，T-W4 正在重验存档面）；
- pack / Worker 跨线程契约要不要扩通道（状态不进 id 就得进 pack；先例＝水位通道 `levels`）；
- 步高这个新玩家数值的锚名归属（spec §5.7）。

这三件一旦写进红测就难回头，适合设计先定，不适合红绿循环里边做边定。T-W6 要求 1 的硬性顺序（先定方案过派令方再施工）
本身就是设计先行——把方案段显式分出来，判型自然清楚。

**R4 守门相交面大。** 红方写红前要先有「哪些是计划内转红」的清单，这是设计件该给的。已核的相交面见 §3.3。

### 1.3 反方考虑（如实列）

| 反方理由 | 回应 |
|---|---|
| T-W6 要求 2 只对 K≠1 路线要求架构决策票；(a) 路线的细件票在票面里没提 architect | 要求 2 的判据措辞是「动模块边界 / 单向门决策先过 architect」，是普适判据（R2）。T-W6a 票头状态栏本身写着「判型候 architect 预热产出」 |
| 仓库里已有一批「局部盒」先例（篝火部件表、床扁盒、火把小盒、门 / 玻璃板薄板），都没过 architect | 那些全是**只读渲染形状**，物理仍整格（F1 / F3：篝火 `solid:true` 走整格、床 `solid:false` 不参与）。细件是第一个三合一的件，性质不同（R1） |
| 改动行数不大，直派主也能做 | 风险不在行数，在决策耦合（R3）与不变量变更的回归面（R1：测试侧 `physics(` 107 处、`groundTop` 71 处） |

---

## 2. 子票结构与 blocking 边界预判（对表已落票文）

### 2.1 对表

| 项 | 票文现状（main 6088d0b） | 预读注记 |
|---|---|---|
| 拆分 | a（本体＋真实踩踏＋产线落位）/ b（物品化），a 先 b 后，与 U1 §10.6 草案逐条一致 | **两分成立**。a 偏大：验收走查项 45 条（DB-V1–12 · L1–8 · S1–11 · I1–7 · R1–7）；连锁 19 条里 12 条的施工落 a（1–11、13；3 的路由是「需求线写进 a 的要求」），1 条落 b（12），1 条跨 T-W5（15），3 条归需求线（14 / 16 / 17），2 条不动（18 / 19）。建议 a 内部分「方案段＋施工卡组」，**不建议再立第三张正式票**（票图已落；T-W7 收口按「实际立项者」计数） |
| 外部前置 | 票头只列「U1 定稿入 main（✓ 730bdc0）」 | u1-icons 数据包也已入 main（`90dceeb`），b 的图标数据依赖已满足。**切点未写**：见 §2.3-5 |
| 第一步 | 票头一行「票内第一步：先定真实踩踏物理的方案，过派令方后再施工」 | 落位正确。方案要答的不止碰撞——见 §4 的 D1–D8 |
| 要求 1 五项覆盖 | 碰撞 / 存档 / 掉落在 a，合成 / 背包格位在 b | 预读无缺口。但「存档」在 a 里的真实工作量取决于朝向表示（D1）：结构即 id ⇒ 零存档改动；并行状态面 ⇒ 动账本 / 重放 / 迁移链 |

### 2.2 blocking 边（预判）

```
U1 定稿入 main ──✓──→ [a 方案段：物理方案过派令方] ──→ T-W6a 施工 ──→ T-W6b
                                                         │            ↑ │
                              u1-icons 数据包 ──✓(90dceeb)────────────────┘ │（b 的图标项）
                                                         └── editHit 形状感知 ──→ b 的调色板项
```

三条票文没写出来的边：

1. **a 内部：方案段 → 施工。** 过派令方是施工合同的前置，不是施工的第一张卡。方案没过之前不拆红卡——红测的断言形状取决于
   D1 / D3 / D4 的答案。
2. **a → b：调色板项的真依赖是 ModeKit.editHit 的形状感知。** U1 连锁 1 只点了 mode-kit.js 的 `editHit`（`:198-222`），
   那是建造 / 竞技场用的；产线预置与探险走的是 PlaceKit `tryPlace`（place-kit.js `:271-307`）。**两条放置 adapter 都要在 a 里
   做成形状感知**，否则 b 一加调色板，半砖永远落下半、楼梯没有朝向。
3. **物品 → 方块的落格解析是 a 的活，不是 b 的。** `ITEMS` 的放置型条目只有一个 `block` 数字（items-core.test.js `:6`
   「放置型 block 字段存数字」）。而「上 / 下半砖是同一种物品、放的时候才定」与「楼梯朝向＝人物面朝四向取整」都要求
   **放置时**由「物品 + 命中点 + 面朝」解析出最终方块 id。这个解析属于 a 的「物品最小注册……能放回去」范围。

### 2.3 票文缺口（转需求线；正式派工前补，或由设计件承接）

1. **缺「要求」节。** T-W1～T-W5 每票都有要求清单；T-W6a / b 只有范围 / 规格指针 / 验收标准 / 依赖与边界。「第一步」只以
   票头一行存在。
2. **缺「源码挂靠点」节。** 母票 T-W6 有一段挂靠预览，子票没有。§3.1 的落点列可直接誊。
3. **连锁 19 条没有逐条落票面。** U1 §10.4 自述「本稿不代改」，路由列写了「细件票 a / b / 需求线 / T-W5」，票文里一条都没出现。
4. **demo 清理边无归属。** T-W6 要求 6 与母票验收标准第 5 条（「demo ① 样例场的删除边 / 转正边已执行并留痕」）仍挂在母票；
   a / b 票文只有一句「demo 代码不直接转正」。连带要处置的件：voxel.js 的 `collideExtra` 两行缝（`:258-259`、`:274`，
   demo ① 留在主线的唯一接触面）与它的 4 条单测（test/voxel-collide-extra.test.js）、test/demo-ratio*.test.js 一族。
5. **切点与 rebase 纪律未写。** 票面只说「在 feat/world-tuning 上做」。预读事实见 §6：tw4 基点不含 T-W13；tw5 未并。

---

## 3. 连锁 19 条施工归组预读

### 3.1 归组总表

行号为 fwt @ 3322801，仅供对稿。「计划内转红」＝改了就必红、属预期，须在票内留痕。

| # | 连锁 | 施工域 | 落点（文件 · 锚名） | 依赖 / blocking | 相交守门（已核） |
|---|---|---|---|---|---|
| **3** | 存档朝向与上下 | 状态 · 存档域 | 上 / 下＝结构即 id（裸 id 进 edits 账本，零改动）；朝向、叠成整块＝待定（D1）。若走并行状态面：voxel.js `fluidLv` 面 `:48`、`packChunkData` `:117-149` · mesh-worker.js `:15` / `:29` · world-journal-core.js `fluidCell` `:27`、`replay` `:67` · 5 处 replay 调用（modes/adventure.js `:2654` / `:2715` / `:2794` / `:5602`、modes/build.js `:471`） | **根**（与 2 互为输入）；blocks 2 / 5 / 10 / 13 | world-journal-core.test.js 互锁红线；save-migration-core.test.js（tw4 在改）；blocks-fields.test.js 号段红线——**计划内转红** |
| **2** | 碰撞模型 | voxel · 物理域 | voxel.js `isSolid` `:82-86` · `collides` `:261-275` · `physics` `:277-557`（落地 `:457`、顶头 / 水平贴齐 `:470` / `:479-490`、自动跳 `:504-507`、挤压兜底 `:510-526`、篝火支撑格采样 `:538`、滑翔离地列探 `:351-352`）· `collidesAtPlayer` `:566-571` | **根**。blocked by 3；blocks 1 / 5 / 8 / 11 / 13 与 6（踩得上） | voxel.test.js（`physics(` 55 处、groundTop 11 处）；updraft-core.test.js（`physics(` 48 处）；voxel-collide-extra.test.js 4 条（见 §3.3）；conventions 玩家六绑定守门 |
| **1** | editHit 命中点分数 | 放置域 + 射线 | voxel.js `raycastVoxel` `:155-191`（js 调用 9 处）· **两条放置 adapter**：mode-kit.js `editHit` `:198-222`；place-kit.js `tryPlace` `:271-307` → adventure-core.js `advPlaceCheck` `:2952-2982` | blocked by 2（射线要认盒）；blocks 8（楼梯高低级要分数才分得出）与 b 的调色板项 | voxel.test.js（raycastVoxel 10 处）；place-kit.test.js；conventions 竞技场注入钉 `:178-189`（相邻，不动则不红） |
| **4** | 挡光谓词扩 | 光照域 | light-core.js `mkPolicy` 的 `opaque` `:40-44`，一处 | 独立；与 5 / 8 共用 D6 的身份谓词 | light-core.test.js `:112-141` 登记锁 `{80,81,82}`——细件不挂 `thin` ⇒ **不红**；要**新增**细件透光族登记行；ADR 0021 修订与否归工程线 |
| **5** | 剔面 | 渲染域 | mesh-core.js 实心判词 `:507`（流体）/ `:595`（图集立方体）/ `:626`（TNT）/ `:655`（纯色实心）+ 玻璃变体 `:652`；细件专用 push 函数（新；部件表先例＝`CF_PARTS`，比例窗先例＝`pushBedBox` `:118`） | blocked by 2（同一份盒表）与 3。U1 只点 3 处——`:626` 与 `:652` 漏列；tw5 合入后再 +2 处 | mesh-core.test.js；world-vertexlight.test.js；texture-atlas.test.js 篝火部件对撞段 |
| **13** | 合批 | 渲染域 | mesh-core.js `meshChunk` 的图集通道 `:457-677` · mesh-worker.js `:15`（importScripts）/ `:29` · world.js 主线程兜底 `:567` | 与 5 同卡。细件进图集通道 ⇒ `DB_BATCH`＝0 天然成立。**若盒表落新文件 ⇒ importScripts 扩列；若状态进 pack ⇒ 跨线程契约扩** | mesh-worker.test.js；boot 冒烟；DB-R1 实测 |
| **7** | 高亮框不画 | 渲染域 | world.js `highlightShape` `:944-982`（新分支置 `framed = false`）+ main.js `:432` 消费 | **独立，可最先落**（只读 id 旗标） | 无直接守门；boot 冒烟 |
| **8** | 支承判据 | 级联 · 放置域 | cascade-core.js `isSupport` `:49`、`thinSupported` `:59-66`；adventure-core.js `advPlaceCheck` `:2960` / `:2974`；同构相邻面：`advDoorSiteOk` `:4245`、`advBedSiteOk` `:4306`、`advBedSpot` `:4069`；mesh-core.js `:550` / `:567` / `:571` 与 world.js `:963` 的本地副本 | blocked by 2（「顶面齐整格高」＝盒顶查询）与 1。门 / 床也从格底画起，放在下半砖顶上同样悬空半格——U1 只点名贴地小件，方案段宜带上同口径 | cascade-core.test.js；world-integrity.test.js（thin 依附不变量）；place-kit.test.js |
| **9** | 级联 / 流体 | 级联 · 流体域 | fluid-core.js `mkPolicy` `:48-64`；cascade-core.js `settleFallRun` `:131-145` | **预读：零代码**（两条观感默认已满足，见 D7），只补测试钉；「沙停半格高」对不上（§7-1） | fluid-core.test.js；cascade-core.test.js |
| **10** | 挖掘与掉落 | 数据域 | config.js 的 BLOCKS 行（hard / tool / tier / drop / all 取母方块同值；采集字段段 `:603-623`；计数掉落先例＝雪块 ×4 `:441-442`） | 依赖 3 的「叠成整块」表示 | items-core.test.js `:87`（block 字段号段断言）；drops 测试 |
| **11** | 怪物 / 牲畜 | 应用查询域 | mobs.js `groundUnderAt` `:309-318`、`settle` `:442-450`、`walkDist` `:459+`；mob-core.js `stepMove` `:27-34`；drops.js `:122-132`（**U1 漏列**）；`advHerdClamp` `:2855` 不动 | blocked by 2（D5） | mobs.test.js（groundTop 22 处）；mob-core.test.js；adventure-mode.test.js `:795` |
| **6** | 建场 | 产线建场域 | adventure-core.js `advBuildHut` `:530-545`、`advBuildPen` `:809-826`（踏石 `:825`） | blocked by 5（看得见）与 2（踩得上）；落位从 `ADV_HUT` `:222` / `ADV_PEN` `:278` 派生（见 §6.1-2） | adventure-core.test.js `:76-91`（小屋）、`:298-328`（畜栏——**计划内转红**）、`:330-345`；160² 快照〔槽:DB_SNAPSHOTS〕；showroom-mode.test.js `:1720`；T7 性能钉测 |
| **12** | 物品与合成 | → T-W6b | icons.js `ITEM_PIX` `:1272`；craft-core.js 配方表；held-item.js `mkBlockDef` `:344-395` | a 只做最小注册 | icons 键集断言（键集＝ITEMS）；items-core.test.js |
| **14** | 调色板 / 体验馆 | → T-W6b（列不列归需求线） | modes/build.js `BUILD_PALETTE` `:13`（22 项） | blocked by 1 的 editHit 形状感知 | item-hint-registry.test.js `:45-52`（只扫 1～19；b 加项时**不会红**，见 §7-6） |
| **15** | 远处简化 | T-W5 / LOD 稿 | tw5:js/mesh-core.js `meshChunkLod` 的同式判词 ×2（tw5 行号 `:840`、`:953`） | **跨票边**：tw5 未并（合入闸＝iPad 实测回传） | tw5 的 mesh-core.test.js（+633 行）、lod-policy-core.test.js |
| **16** | GLOSSARY 词条 | — | — | **已销**（main 6088d0b，词条 L440） | 计数守门已过 |
| **17** | U9 稿两处 demo 口径 | 需求线 | — | 随 demo 删除 | — |
| **18** | 存量两件 `solid:true` 薄块 | 不动 | config.js `:583`、`:600-601` | **与 2 咬合**：盒表不登记＝缺省整格 ⇒ 「可站立、踩火起飞」（ADR 0019 前提）零回归；应写成不变量测试 | campfire 测试族 |
| **19** | 栏单向 | 不在本票 | — | 提请需求线知悉 | — |

### 3.2 相互 blocking

```
3 状态表示 ──┬──→ 2 碰撞盒表 ──┬──→ 1 射线 / 放置 ──→ 8 支承 ──→ 6 建场（另依赖 5）
            ├──→ 5 剔面 / 13 合批 ─────────────────────────────→ 6 建场
            └──→ 10 掉落（叠成整块的表示）
            2 ──→ 11 实体贴地           4 / 7 / 9 独立（可最先落）
            1 ──→ T-W6b 的调色板项      u1-icons 数据包 ──✓──→ T-W6b 的图标项
```

预读的施工归组（不是拆卡）：G0 方案段 → G1 状态与登记（BLOCKS 行 + 形状权威 + 4 + 7，全是数据 / 旗标级）→ G2 渲染（5 + 13，
纯 mesh-core，Node 可测，与 G3 无依赖可并行）→ G3 物理与查询（2 + 11 + 18 的保持面）→ G4 放置与落位（1 + 8 + 6 + 9 的测试钉
+ 10）。tracer-bullet 落点＝G4 完成时「小屋有薄檐与东窗、畜栏是透空栅栏，踩得上、挖得掉、能放回去」（票文原句）。

### 3.3 与既有守门测试的相交面

| 守门 | 位置 | 预期 |
|---|---|---|
| 号段红线 | test/blocks-fields.test.js `:92-131`（`:129` 断言 BLOCKS 全部 ≤ 82，注释写明「83+ 是后续号段预留」） | **计划内转红**。83+ 空闲：已核 fwt / tw4 / tw5 / tw9 / tw11 / tw12 六支 config.js 均无 83+ 方块 |
| solid∧thin 登记锁 | test/light-core.test.js `:112-141` | 细件不挂 `thin` ⇒ **不红**；新增一行细件透光族登记锁（「受影响面登记锁，越界扩张必红」的体例） |
| 畜栏结构断言 | test/adventure-core.test.js `:298-328`（周界每格 y25 / y26 都是原木或木板） | **计划内转红**。同文件 `:76-91` 小屋断言（角柱 / 门洞）预期不红 |
| 牲畜留栏 | test/adventure-mode.test.js `:795`；adventure-core.test.js `:330-345` | 钳制不动 ⇒ 预期不红。但「牲畜翻不出」的**真**保障要从 2 高栏换成碰撞顶高（D5），要补新测 |
| 整格规格式对拍 | test/voxel-collide-extra.test.js `:85-100`（全文件 4 条） | 布景只有石头 ⇒ 盒模型下逐点等价，**预期不红**，可留作整块回归锁（推演）。另 3 条钉 `collideExtra` 钩子本体（`:79` / `:102` / `:138`），随 demo 清理边处置 |
| 玩家六绑定 | test/conventions.test.js `:124-152` | 物理改动全在 voxel.js 内 ⇒ 不红；步高逻辑若写到模式层才会红 |
| 主线零 demo-ratio 引用 | test/demo-ratio-entry.test.js `:84-119` | 不从 demo 搬代码就不红（P-3 的机械执法） |
| 账本互锁红线 / 装载序 gate | test/world-journal-core.test.js；test/conventions.test.js | 仅 D1 走并行状态面 / D2 走新文件时相交 |

测试侧体量（脚本扫 test/，fwt）：装载清单里引用 voxel.js 的测试 10 份、mesh-core.js 8 份、config.js 31 份；`groundTop` 在
17 个文件 71 处；`physics(` 在 5 个文件 107 处；`raycastVoxel` 在 7 个文件 22 处。

### 3.4 源码预读补出的漏列面（U1 19 条之外）

1. **探险放置链**：PlaceKit `tryPlace` → `advPlaceCheck`。连锁 1 只点了 `editHit`。
2. **掉落物贴地**：drops.js 自持一份 `groundUnderAt`（`:122-129`）与 `restYAt`（`:130-132`）。连锁 11 只写了怪物 / 牲畜。
3. **实心判词另两处**：mesh-core.js `:626`（TNT 通道）与 `:652`（玻璃通道变体）。连锁 5 只点了 `:507` / `:595` / `:655`。
4. **落点合法性**：adventure-maps-core.js 的落点函数用 `collides` 预判，再以「盖格逐格非空气」终判（`:666-676`）。落点上有
   孩子搭的细件时会挑到细件上一格，再由物理落回砖面——相邻面，a 的回归面里带上（T-W4 W4-04 重验的是同一函数）。
5. **T-W5 的同式判词**：tw5 的 `meshChunkLod` 里另有两份（连锁 15 的落点）。

---

## 4. 踩踏物理方案：框架与判定（不拍板）

验收面＝U1 §6 表 STEP-D 与 DB-S1–S11。方案段要答的是下面八问；每问给候选、代价与仓库先例，**选择留方案段过派令方时定**。
标「判定」的是源码证据足以定论、方案段应直接采纳为约束的条目。

**D1 形状状态有哪些、怎么表示**

状态清单（U1 表 STATE-D）：半砖上 / 下 / 叠成整块；楼梯朝向 4 向（只正置）；栅栏连接四布尔（现算，零存储）。

| 候选 | 做法 | 「7 个方块」 | 存档 / 账本 | pack / Worker | 仓库先例 |
|---|---|---|---|---|---|
| 甲 结构即 id | 楼梯每材质 4 个朝向 id；叠成整块每材质 1 个独立 id（渲染走立方体路径，图集映射到母格） | 保不住（BLOCKS 15 行左右） | 零改动 | 零改动 | 门 4 id / 麦 4 阶段 / 上下半门（config.js「状态即 id」） |
| 乙 id + 并行状态面 | 楼梯 2 个 id，朝向存一张与 worldCells 同布局的状态面 | 保住 | 账本编码扩、5 处 replay 调用点、迁移链 | `packChunkData` 新通道 + mesh-worker.js 消息 | 水位面 `fluidLv` / pack 的 `levels`（ADR 0004） |

- 判定：叠成整块若直接用母方块 id，挖掉掉母方块 ×1，违 WAD-13（掉 2 块半砖）——要有别于母方块，只能是独立 id 或状态位。
- 判定：「7 个方块」是 U1 §3.2 的【设计定稿】句（WAD-10，待需求线过目）；同稿把「变体的数据表示（结构即 id、或 id 加
  状态位）」列为【实现自由度】。两句对楼梯朝向有口径出入，**无论选哪条都要回报 design-lead**。
- 旧档零迁移两条候选都成立（现档无细件）。

**D2 盒表（形状单一权威）落在哪**

- 甲：config.js 的 BLOCKS 行挂数据——零新文件、零装载序改动，Worker 与全部测试装具天然可见。
- 乙：新纯核心 `js/<name>-core.js`（引擎层，零 THREE 零 DOM，配同名单测）。deletion test 过：删掉它，盒逻辑会在至少五个
  消费方复现。代价＝index.html 装载位 + mesh-worker.js importScripts 扩列 + 测试装具装载清单（引用 voxel.js 的 10 份、
  mesh-core.js 的 8 份）+ 装载序 gate + GLOSSARY 词条。
- 丙：进 voxel.js、让 mesh-core 依赖它——列作否决候选：mesh-core 现在零依赖体素模型（世界数据随 pack 传递，Worker 不共享
  世界），反向依赖破坏这条隔离。

**D3 碰撞查询的接口形状**

- 候选甲：`collides(px, py, pz)` 签名不变，内部改「人物 AABB ↔ 盒」相交；另增一个「脚下盒顶」查询供落地贴面。调用方零改。
  外部调用点已核：adventure-maps-core.js `:668`、tank.js `:484`、voxel.js 内 6 处；`collidesAtPlayer` 3 处。
- 候选乙：拆成 `boxCollides` 与 `groundHeightAt` 两个查询。
- 推演（未实测），方案段应逐条做成红测：
  - 落地贴面＝人物盒覆盖范围内的最高盒顶（下半砖 0.5、楼梯两级、栅栏 1.75）。这是 U1 的**不可降级项**。
  - 步高（MC 0.6）：**现仓没有这个玩家数值**（`PLAYER` 表 `:110-129` 无；全仓与 spec 均无「步高」）。属新增玩家数值，
    锚名归属（spec §5.7）请需求线在方案段前后裁；P-8 约束的是已对齐四项与偏离三项，不直接覆盖「新增」，口径上应让
    PO / 需求线知情。平滑步高做不到时走 U1 §6.1 的降级口径。
  - 步高先于自动跳：高差 ≤ 步高的沿直接上，1 格立面照旧走 `:504-507`。
  - 栅栏 1.75 与自动跳：净空探测盒在 `pos.y + 1.05` 之上，栅栏盒顶 1.75 高于它 ⇒ 探测仍撞 ⇒ 不触发自动跳。
    DB-S4「撞栅栏时不触发自动跳」由盒模型自然给出。
  - 窗台（上半砖，盒高 0.5～1）：沿高＝盒顶 1.0 − 脚 0 ＝ 1.0，大于步高 ⇒ 不步上；触屏走自动跳。与 U1 §5.2「多半被
    自动跳送上窗台」的纸面推演一致。
- 判定：存量两件 `solid:true` 薄块（门额牌 / 篝火，连锁 18）在盒表里**不登记**＝缺省整格，踩火起飞零回归；写成不变量测试。
- 判定：`collideExtra` 不堪承载。它是 demo ① 留下的整格范围谓词（入参是含端点的整数格范围，voxel.js `:258-259`、`:274`），
  表达不了盒级相交与可站立面；处置随 demo 清理边走（§2.3-4）。

**D4 射线拾取**

- 现状：`raycastVoxel` 逐格步进，命中格入口即返 `{x, y, z, nx, ny, nz, t}`——`t` 是**格入口面**的距离，不是盒面；细件格的
  空半边也会「命中」。调用 9 处：camera-rig.js `:70`（相机防穿墙）、input.js `:133`、main.js `:427`（准星）、math-world.js
  `:270`、mode-kit.js `:56` / `:246`（连挖）、place-kit.js `:74`、tank-core.js `:164`、voxel.js `:351`（滑翔离地列探）。
- 候选甲：`raycastVoxel` 自身形状感知——9 处调用方零改、全部受益（挖窗台挖到窗台、相机不把栅栏空半边当墙）；返回值增命中点。
- 候选乙：另起一条形状感知射线只给拾取 / 放置——两条射线并存，语义分叉。
- 放置 adapter 的现契约是 `hit = {x, y, z, nx, ny, nz}`（`advPlaceCheck` 注释 `:2940-2942`）。表 PLACE-D 要的「上 / 下半格」
  由命中点在面上的分数位置定；楼梯朝向＝人物面朝四向取整。

**D5 怪物与掉落物的地面查询**

- `groundTop` 的三类消费者（已核 21 处 / 9 文件）：
  - 地形 / 生成 / 出生类，只要整数列顶：adventure-maps-core.js ×5、`packChunkData` 的 yMax（voxel.js `:144`）、world.js `:753`
    落块观感、arena.js ×4、tank-range.js `:274`、adventure.js `:1284`；
  - 实体贴地类，要「碰撞顶高」：mobs.js `groundUnderAt` / `settle` / `walkDist`、mob-core.js `stepMove`、drops.js；
  - 玩家物理：不走 `groundTop`。
- **判定：`groundTop` 的整数返回不能动**（地形生成类调用点只认整数；测试侧 17 个文件 71 处）。新增一个「列碰撞顶高」查询，
  只给实体贴地类用。
- **判定：mobs 不走 `collides`，栅栏 1.75 对牲畜不会自动生效。** `stepMove` 的规则是「前后列顶高差 ≤ 1.05 放行」（mob-core.js
  `:27-34`）。今天的 2 高木板栏是列顶高 2 才拦住；换成 1 格高栅栏，列顶只比草地高 1 ⇒ 牲畜把它当 1 级台阶走上走出。
  STEP-D「牲畜步进 1.05 < 1.75 ⇒ 翻不出」要成立，须让实体贴地查询对栅栏列返回盒顶。`advHerdClamp` 仍是兜底，不动。

**D6 「细件身份」谓词的收口**

- 同式谓词现有多份（已核）：mesh-core.js 实心判词 5 处；支承判据——「solid 且非 thin」在 cascade-core.js 1 处
  （`isSupport`）、adventure-core.js 3 处（`:2960` / `:2974` / `:4069`），另有只判 solid 的 2 处（`advDoorSiteOk` `:4245`、
  `advBedSiteOk` `:4306`）与 mesh-core.js / world.js 的本地副本 4 处；挡光 `opaque` 1 处。
- conventions §1.10 升格判据已满足（清单 ≥ 3 处）。细件 a 是把谓词收成单一权威纯函数（BLOCKS 派生，`mkPolicy` 同款缝制）的
  天然时机——不收口就得在 5～7 处各加一个「且非细件」。
- 语义不是简单的「细件＝非实心」：整块面对细件格要**绘**（檐板上方的屋顶面露着上半）；细件自己的面贴着实心整块才剔。
  demo 的 `boxes` 原语（demo-ratio-mesh-core.js `:112-148`）是这条规则的参考读法，不转正。

**D7 级联与流体的口径（U1 留白项）**

- 已核：流体 policy 只认「空气 + thin 软块」可流入（fluid-core.js `:55-56`）⇒ 细件格不可流入、不可冲毁。「水不冲毁细件」
  零代码成立；「水不漫进细件格」＝默认口径（不做 MC 的含水），建议方案段写明让派令方确认。
- 已核：沙落到支承格的**上一格**（`settleFallRun`）。「沙停在半格高」对不上，见 §7-1。

**D8 方案段的约束面（不可动）**

P-8 玩家数值（跳高 / 重力不动；步高是新增项另行登记）；确定性重放红线（朝向必进存档；栅栏连接现算零存储，与门轴 /
玻璃板同口径）；引擎不知玩法（1.75 与步高是 BLOCKS / PLAYER 数据，不是模式政策）；旧档零迁移；表 KEEP-D 不动；零新图集格；
demo 代码不转正；一文件一模块、`-core` 配同名单测、头注释五要素；GLOSSARY「格内细件」词条已冻结。

方案段的交付形状建议：八问的结论 + 不变量清单（D3 推演逐条）+ 计划内转红清单（§3.3）+ 源码挂靠清单（§3.1）。

---

## 5. 行号口径

### 5.1 核验结果

U1 稿（含不带 `fwt:` 前缀的 `js/…:行`）抽核 50 余个锚点，全部吻合 fwt @ 3322801：voxel.js（`isSolid` 82 · `collideExtra`
258 · `collides` 261 · 重力积分 384 · 落地 457 · 自动跳 504 · 篝火支撑格 538）、mesh-core.js（`pushBedBox` 95 · `CF_PARTS`
150 · `pushCampfireParts` 162 · `pushCross` 213 · `pushTorch` 255 · `pushPane` 354 · 实心判词 507 / 595 / 626 / 655 · 玻璃变体
652）、light-core.js（`mkPolicy` 37 / 谓词 43）、mode-kit.js（`editHit` 198 / 217 / 218）、world.js（`highlightShape` 944）、
main.js（427 / 432）、cascade-core.js（49 / 59）、adventure-core.js（`ADV_GROUND` 146 · `ADV_HUT` 222 · `ADV_PEN` 278 ·
小径南下段 286 · `advBuildHut` 530 · `advBuildPen` 809 / 踏石 825 · `ADV_HERD_PAD` 2853 / `advHerdClamp` 2855）、mobs.js
（`groundUnderAt` 309）、config.js（`PLAYER` 110 · 床 427 · 门 537 · 玻璃板 545 · 门额牌 583 · 篝火 599 · reach 126 · autoJump
128）、icons.js（`ITEM_PIX` 1272）、craft-core.js（门 218 / 玻璃板 221）、held-item.js（`mkBlockDef` 344）、build.js
（`BUILD_PALETTE` 13）。

### 5.2 为什么不能拿 main 对稿（main @ 6088d0b）

| 文件 | fwt 行数 | main 行数 | 锚点漂移（fwt − main） |
|---|---|---|---|
| js/adventure-core.js | 4449 | 3844 | `advBuildHut` +164 · `advBuildPen` +216 · `advHerdClamp` / `advPlaceCheck` +598 |
| js/config.js | 648 | 592 | `PLAYER` +50 · 床 / 篝火 +56 |
| js/voxel.js | 571 | 558 | `collides` +3 · 落地 +3 · 自动跳 +11 · `collidesAtPlayer` +13 |
| js/world.js | 982 | 965 | `highlightShape` +17 |
| js/mode-kit.js | 1738 | 1731 | `editHit` +7 |
| js/main.js | 543 | 497 | `highlightShape` 消费点 +5 |
| js/mesh-core.js | 680 | 678 | 尾段 +1 |

与 U1 件首警示一致：main 没有扩容代码、T-W12、T-W13。

### 5.3 施工时还会再漂（按在飞分支当前 tip 计；两支都在动，合入时以当时 tip 重取）

| 合入 | 文件 | 漂移 | 对 U1 锚点的影响 |
|---|---|---|---|
| tw4 @ 806fc25（T-W4，施工中） | adventure-core.js | +184（W4-03 等插在 `:402` 起） | `advBuildHut` 530 → 714、`advBuildPen` 809 → 993、`advHerdClamp` 2855 → 3039 |
| | main.js | +27（模式卡清单 / 过渡页） | `highlightShape` 消费点 432 → 459 |
| | world.js | +17（头注 +2、`ringMounted` +15，在 `:504` 之后） | `highlightShape` 944 → 约 961 |
| | config.js | +3（尺寸档段） | BLOCKS 行整体 +3 |
| tw5 @ b9fa93b（T-W5，未并） | mesh-core.js | 680 → 1278 行：头部 +10，文件尾追加约 590 行降档网格函数 | 早期锚点 +10（`CF_PARTS` 150 → 160、`pushPane` 354 → 364）；TNT 通道起 +9 |
| | world.js | +49 | `highlightShape` 944 → 993 |
| | config.js | +27 | `PLAYER` 110 → 134 |

⇒ 施工前按**锚名**重定位；新注释与票面要引用时写「文件 + 锚名」（解票须知第 6 条）。

### 5.4 环境注（建议进 retro 候选）

PowerShell 5.1 的 `Get-Content` 默认编码读无 BOM 的 UTF-8 中文文件会**吞换行**：mesh-core.js 默认读出 595 行，
`-Encoding UTF8` 才是 680 行（node 同数）。manager-state 里记的「86 行文件报 48」归因于 `Measure-Object -Line` 不数空行——
可能部分同因，本岗未核。纪律建议：行数与行号核对一律用 node 或 read 工具。

---

## 6. 交叠面注记

### 6.1 T-W4（tw4 @ 806fc25；基点 ba05681，不含 T-W13 的 c523768）

先纠一处派令表述：`advHeightAt` / 分带域在 **js/adventure-core.js**（`:377`、`advNewlandRim` `:338`），不在 world.js；
T-W4 对 world.js 的改动是 `ringMounted` 只读查询（W4-05）。

| 面 | T-W4 改动 | T-W6a 改动 | 交叠判定 |
|---|---|---|---|
| 碰撞域 | voxel.js / mobs.js / mob-core.js / drops.js 零改动 | 连锁 2 / 11 | **零代码交叠** |
| 挡光域 | light-core.js 零改动 | 连锁 4 | **零代码交叠** |
| 渲染、放置、级联 | mesh-core.js / place-kit.js / cascade-core.js 零改动 | 连锁 1 / 5 / 8 / 13 | 零代码交叠（mode-kit.js 只差 T-W13 的 +7，T-W4 不碰） |
| adventure-core.js | +221 / −36：`advNewlandRim`、`advNewlandFoot`、`advHeightAt`（`:338–560` 段）与出口 | `advBuildHut` / `advBuildPen`（`:530–826`）、`advPlaceCheck`（`:2952`） | 同文件、不同段；合并预期机械，行号漂移 +184 |
| config.js | 尺寸档段 +3 | BLOCKS 行 | 同文件、不同段 |
| world.js / main.js | `ringMounted`、模式卡清单 / 过渡页 | `highlightShape` 及其消费点 | 同文件、不同段 |
| 测试侧 | W4-00 钉档：30 个文件 42 处 vm 上下文注入 `wtSize=160`；conventions.test.js +128 | 守门扩列、新测试 | 同文件不同行（装具头 vs 断言体），预期机械 |

三条实质性的交叠——不是代码冲突，是纪律与回归面：

1. **测试定档纪律。** T-W4 把产线默认档切到 480²，并立了「测试上下文显式定尺寸档」约定（tw4 的 conventions.md §7.8，
   守门测试执法）。T-W6a 的新测试要照这条写——小屋 / 畜栏的 160² 回归基线（DB-L7、〔槽:DB_SNAPSHOTS〕）在 480² 默认下
   必须显式钉档。这条约定正文在 tw4，**未并集成**：T-W6a 的切点若不含 tw4，红方写红时读不到。
2. **建场落位的平移纪律。** T-W1 的内容偏移 o 是单一权威（`advContentOffset`，adventure-core.js `:154-157`，注释写明有
   grep 验收）。U1 表 HUT-D / PEN-D 自述是内容坐标，檐板 / 窗 / 窗台须从 `ADV_HUT` / `ADV_PEN` 派生（如窗台＝
   `h.x2 + 1, 25, h.z1 + 3`），不能写绝对字面量——否则 480² 上错位 160 格。
3. **W4-04 落点重验的回归面。** tw4 的门落点重验含「physics 三帧不上溢、落点不穿地」，跑的是真 `physics`。T-W6a 改
   `physics` 后要在并了 tw4 的 tip 上复跑这组护栏。落点都在自然地形上、没有半格面，预期不红（推演）。

tw4 的建场哈希快照族抽核三条，钉的是建造两场景 / 坦克场 / 体验馆账本，不含小屋 / 畜栏——未逐一核全。

### 6.2 T-W5（tw5 @ b9fa93b；施工完成待合入，合入闸＝iPad 实测回传）

T-W5 才是 T-W6a 在 mesh-core.js 上的真交叠面，派令未点名，补注：

- **mesh-core.js**：tw5 在文件头加 10 行、文件尾追加约 590 行（`meshChunkLod` / `lodWallScan` / `lodFormCheck`），并在降档
  网格里**另写了两份实心判词**。T-W6a 的连锁 5 / 13 / 15 都落在同一文件：D6 的谓词收口要连这两份一起收，否则细件格在降档
  网格里被当整块（违 DB-R6「不并成大色块」）。先后：tw5 先并 ⇒ T-W6a 在其上做；T-W6a 先并 ⇒ T-W5 合入时补。
- **demo ① 的去留**：tw5 给 js/demo-ratio.js 加 442 行，把三档网格并存视图（P2 / P3 呈现）挂在 demo ① 宿主上（tw5 行号
  `:640` 起；入口仍是开发专属的 `?wtDemo=1&wtItem=ratio`）。T-W6 要求 6 要删 demo ① 样例场。两者相交：demo ① 的删除边
  要连 T-W5 的这段呈现一起去向一起裁——它随不随 demo 退役、谁先谁后。
- **基点更老**：tw5 的基点 383aac3 不含 T-W12 / T-W13。

### 6.3 号段

fwt、tw4、tw5、tw9、tw11、tw12 六支的 config.js 均无 83+ 方块 id——细件取 83+ 无撞号。

---

## 7. 票外观察（转 design-lead / 需求线；非阻塞，不进本件结论）

1. **「沙停在半砖顶上、半格高」在整数格体素模型下做不到。** U1 §6.2 与 DB-S8 的可观察句如此写；但沙是整块，只能落整数格。
   已核现行为：`settleFallRun` 穿过非支撑格，停在支承格的**上一格**（cascade-core.js `:131-145`）⇒ 沙落在下半砖上一格，
   沙底与砖顶之间留半格空隙。上半砖与楼梯高级没有这个问题。请 design-lead 给一句：读作「落在细件上一格」并改验收句，
   还是另定（如 MC 的落地成掉落物）。
2. **U1 §6.3 防刷物漏洞的理由句，算术与 §7.5 配方不一致。**「1 整块 → 6 半砖 → 叠成 3 整块」；配方是 3 → 6。按 3 → 6，
   叠成整块无论掉 2 半砖还是掉 1 整块都是守恒的。WAD-13 规则本身（MC 同款）无碍。
3. **「7 个方块」与楼梯朝向的表示有口径出入**（见 D1）。
4. **U1 §6.2「贴地小件可放楼梯高级顶上」的观感缺口。** 贴地小件居中画（火把盒在格心 px 7..9、十字片 0.1..0.9），楼梯高级
   只占半格，放上去会跨在高低两级交界上。DB-S8 没测这一项。低优先。
5. **步高 0.6 是现仓没有的玩家数值**（见 D3）。
6. **T-W6b 的守门判据面窄于实况。** item-hint-registry.test.js `:45-52` 只扫 1～19，而 `BUILD_PALETTE` 已含 24 / 25；
   b 加 83+ 号段时这条守门不会红。是否顺手改成「读调色板实况」归 b 施工期裁量（§1.10 口径）。
7. **票文缺口五件**（见 §2.3）。

---

## 8. 本岗未核 / 未做

- 未实跑任何测试；§3.3 的「预期红 / 不红」与 §4 的推演全是读源码得出，方案段要逐条落成红测才算数。
- D1 / D2 / D3 / D4 只列候选，未起原型；设计件阶段按需起 `prototype`。
- U1 行号只抽核 50 余个锚点，非全文 121 处。
- 在飞分支的漂移量按成稿时的 tip 计（tw4 @ 806fc25、tw5 @ b9fa93b）；两支都在动。
- 图谱的 callers 查询在共享词法环境下是裸名匹配口径，调用点数字以 git grep 为准（两者已交叉核过）。
- 核验脚本在 `%TEMP%\opencode\tw6-warmup-*.{cjs,py}`，易失，未入库。
