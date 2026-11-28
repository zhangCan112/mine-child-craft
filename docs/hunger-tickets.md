# 饥饿系统 · 票据（hunger-tickets）

> 生命周期：**施工期工件**——本地任务图（issue tracker 未配置，仓库先例
> [campfire-tickets.md](campfire-tickets.md) 同款）；状态随票据推进更新，
> frontier = 无未完成依赖的票。行为权威完工后归 [GLOSSARY.md](../GLOSSARY.md)。
> Spec（验收合同，**已完工收口**）：[hunger-spec.md](hunger-spec.md)（下称 **spec**；头部含收口注记）。
> 数值权威：[docs/mc-hunger-research.md](mc-hunger-research.md)（下称 **research**）。
> 代码缝指针：`.scratch/hunger/recon-codebase.md`（勘察报告，引用行号
> 已于 2026-11-29 逐条抽验源码）。
> 拍板权威：scrum-master 代行 PO 九项决策（spec §0.1）+ spec 代行裁定（spec §0.2，
> 派令方可逐条否决）。
> 集成分支：本 worktree（`C:\Users\user\.local\share\opencode\worktree\1631a8\hunger-system`）；
> 全部工作在本 worktree 内完成，提交/合并基线由派令方在开工追令中指定。
>
> **收口状态（2026-11-29 T-H06 落）**：六票 + 加票 T-H05b 全 ☑（见下表终态）；
> 终跑 `npm test` 2727 测 0 fail + `npm run lint` 三件套零错（终审修复票后复跑 2733 测
> 0 fail 口径同绿）；词汇与不可逆决策
> 落册 GLOSSARY 四词条（饥饿核心/疾跑政策缝/饥饿条心条/营养语义）+
> [adr/0029](adr/0029-food-nutrition-semantics.md) + [adr/0030](adr/0030-sprint-policy-seam-and-player-meters.md)；
> UI 定稿 [design/hunger-ui-spec.md](design/hunger-ui-spec.md)（待裁决节已改记裁决终值）。

## 解票须知（每张票开工前必读，违者票退回）

1. **核 blocking edges**：以每票头行 blocked-by 为准（总览表 + spec §10 对照，无漂移）；
   前置票未并入不开工——不造假依赖，也不藏真依赖。
2. **UI 票（T-H05）**：blocking edge「设计输入落盘 `.scratch/hunger/ui-hud-spec.md`」
   （ui-designer 产出）**未满足前不开工**；观感细节一律照抄设计稿对应节，不自行设计、
   不臆写观感；观感与机制冲突时经派令方路由，不现场改稿。
3. **数值微调不判需求变更**（spec §4.1 注）：节拍秒数 / 耗竭速率 / HUNGER 表数值 /
   音效波形 / 提醒句式等实现期可调；**规则形状钉死**（三值模型 / 结算序 / 4.0 阈值语义 /
   简单难度下限 / 长按进食形状 / 缝形 / 体验馆政策关闭）——形状改动判需求变更，回 PO。
4. **红先行纪律**：T-H01/T-H02/T-H03/T-H04 由 **tdd 线起步**（红测先落、绿方施工、
   红测引用 spec 节号与 conventions §7.1 vm 装载规约）。**改既有测试断言必须先红**且
   引 spec 背书（items-core.test 的 food 数值断言、advEatPolicy 断言随 P4 语义变更改写
   ——这是「spec 行为变更改口径」，不是改测试迁就实现；绿后偷改即违规，spec §9-8）。
5. **术语防撞**：本特性新文件/新词一律 `hunger-*` / `HungerCore` 前缀；js/camp-core.js /
   camp-kit.js = 训练营机制（CampCore/CampKit），与本特性零关系，不混称。
6. **纪律三件**（campfire-tickets 同款，工作目录换本 worktree）：①工作目录=本 worktree，
   不动主仓库；②开工第一步全量建代码图谱——execute 工具内
   `build_or_update_graph_tool({ repo_root: "<本 worktree 绝对路径>", full_rebuild: true })`
   （repo_root 显式传，省略会探到主仓库图谱）；③npm 依赖独立安装
   （`npm install --ignore-scripts --strict-ssl=false`），**严禁 junction 借主仓库
   node_modules**（[docs/worktree-pitfalls.md](worktree-pitfalls.md) 压线条款）；
   收尾必跑 `npm test` 全绿 + `npm run lint` 零错误。
7. **测试装具**：假 DOM 一律 require `test/helpers/fake-dom.js` 的 mkEl（conventions §7.2，
   守门测试执法）；vm 装载三铁律 + JSON 往返宿主侧执行（§7.1）；红因分类引用
   `.scratch/run-green.js` 的 `[red-cause]` 段，不手写红因（§7.4）。

## 守门测试口径（全工单统一声明）

- **文件计数双向**：新增 js 一枚（`js/hunger-core.js`）须同步 index.html script 行
  （spec §5.5 位置）——不同步行 boot 冒烟探不到；`-core` 必配同名单测
  `test/hunger-core.test.js`（conventions 守门即红）。
- **音频扫描**：`eat_bite` / `eat_done` 字面量由 test/audio-registry.test.js 扫描罩住
  （含 advSfx 包装路由）——**登记（T-H04）先于调用字面量落盘**，否则守门红。
- **items 数值断言**：test/items-core.test.js 既有 food 断言（apple 4 / bread 8 /
  rotten 2 / 金苹果 30+full / 农场链八件数值表）随 T-H04 按 spec §4.3 改写——红先行
  + spec 背书（解票须知 4）。
- **GLOSSARY 计数**：词条 T-H06 落盘时同步一览计数（conventions 双向对齐断言）；
  词条名一经 js/test 头注释具名引用即冻结（conventions §1.8）。
- **mode-registry 零改动**：饥饿只挂探险，注册表与三重命名断言不动。
- **文档零死链**：票面引用的 docs 文件均已落盘；本票文件（spec/research/recon）在
  .scratch/hunger/ 已在位。
- **验收一律以 `npm test` 全绿为准**，不以本清单穷举为准——清单外守门红同票同步改，
  不另开票。

## tracer-bullet 纪律

每票完成后**游戏可跑、验收可见**（`node server.js` 手工可验），不留半成品断层：
T-H01 后核心数学全绿（单测可见，无消费方）；T-H02 后引擎缝就位（单测可见，游戏内零
行为变化——缝未消费是有意设计，注记在案）；T-H03 后完整饥饿回路肉眼可见（掉条→失疾跑
→饿伤 10HP 停→死亡重置→存档往返，临时 HUD 文本行全程读数）；T-H04 后吃得像 MC
（长按/饱腹/金苹果/腐肉）；T-H05 后正式饥饿条替换临时行；T-H06 收口全量回归。

## 任务图总览

| 票 | 标题 | 依赖（blocked-by） | 状态 |
|----|------|------|------|
| T-H01 | hunger-core 纯核心 + HUNGER 参数表 + 同名红测 | — | ☑ 已并入（c1047c7 红转绿；4802597 施工件入库） |
| T-H02 | 引擎缝：疾跑政策缝 + 动作米表（voxel.js） | T-H01 | ☑ 已并入（655f4d2 红测 + f4c15a8 绿定） |
| T-H03 | 探险接线：三值账本 + tick + 回血饿伤 + 门控装配 + 存档四点 + 临时 HUD 行 | T-H01, T-H02 | ☑ 已并入（9a1c0fe 红测 + bbdc9ce 绿定） |
| T-H04 | 食物语义改写 + 进食长按交互 + 音效（金苹果/腐肉/饱腹） | T-H03 | ☑ 已并入（红测卫生 6d01809 + 4be2124 联合绿定） |
| T-H05 | HUD 饥饿条（视觉票，设计输入：ui-designer） | T-H03 + UI 稿落盘 | ☑ 已并入（UI 稿落盘在先 + 3d42e44 红测 + 4be2124 联合绿定） |
| T-H05b | 心条图标化与镜像排版（PO 裁定加票，UI 稿 §2 A 案伴生） | T-H05 + PO 裁定 U1 | ☑ 已并入（7b75671 红转绿） |
| T-H06 | 文档收尾：GLOSSARY 词条 + ADR 0029/0030 + 登记与全量回归 | T-H01, T-H02, T-H03, T-H04, T-H05 | ☑ 已并入（GLOSSARY 四词条 + ADR 0029/0030 + docs 登记三处 + 终跑 2727 测 0 fail 全绿；终审修复票后复跑 2733 测 0 fail。验收锚人工走查豁免为 PO 试玩后置：合并依据=机检闸门全绿（单测/守门/boot 冒烟/lint），PO（用户）试玩反馈走后续小票） |

blocking edges 图（与 spec §10 一致，无漂移）：

```text
T-H01 ──→ T-H02 ──→ T-H03 ──→ T-H04 ──┐
  │                    │               ├─→ T-H06
  └────────────────────┤──→ T-H05 ─────┘
                       └(T-H05 另需 UI 稿落盘)
```

状态图例：☐ 待领取 / ◐ 进行中（附分支名）/ ☑ 已并入（附提交序号）。

---

## 票件详情

### T-H01 · hunger-core 纯核心 + HUNGER 参数表 + 同名红测

**blocked-by**：—
**红先行**：✅ 本票由 **tdd 线起步**（红测先落，绿方施工；红测引用 spec §3/§4/§5.1 与
conventions §7.1）。

**背景**：饥饿系统的全部数学（三值结算 / 节拍 / 进食政策）收进一枚应用层纯核心，
照 campfire-fx-core / fluid-core 先例：零 THREE · 零 DOM · 零墙钟 · 随机注入。本票零
消费方（探险接线在 T-H03），完成后游戏行为零变化——单测即验收面。

**上下文指针**：
- spec §3.1–§3.6（行为规则）、§4.1–§4.3（数值表）、§5.1（interface 草案）、§5.2（表位置）。
- 形状模板：js/fluid-core.js（头注释五要素范本）、js/campfire-fx-core.js（应用层纯核心先例）、
  js/daylight-core.js（常量表+纯函数形态）、js/adventure-core.js:3000-3008
  （advCampfireBurnStep 节拍数学）。
- config 表位置：js/config.js:146-153 CAMPFIRE 之后、:157 TANK 之前（「键先行」口径注释
  见 CAMPFIRE 表头 :144）。
- index.html script 行位置：js/campfire-fx-core.js（:401）之后、js/place-kit.js（:402）/
  js/modes/adventure.js（:403）之前。

**要求**：
1. 新建 `js/hunger-core.js`：`"use strict"` 首行 + `====` 五要素头注释（模块名
   HungerCore—应用层·纯核心）+ CJS 导出守卫；interface 按 spec §5.1（形状可微调、
   语义不得减：mkState / reset / accrue / settle / tick / canSprint / eatPolicy / norm）。
2. 参数全注入（不直读 config）；rnd 注入（缺省回落 Math.random）；
   tick 吐纯数据意图 `{regen, fast, starve}`，HP 结算归模式层。
3. `js/config.js` 增 `HUNGER` 表（spec §4.1 全键，行尾中文注释引 research 节号；
   CAMPFIRE 键先例同款注释「本票无消费者，先行落位防漂移」）。
4. index.html 增 script 行（位置见上）；boot 冒烟自动覆盖。
5. 新建 `test/hunger-core.test.js`（同名单测，conventions 守门即红）。

**验收判据**：
- [ ] 单测覆盖 spec §3 各块「验收判据」的全部核心数学项：4.0 边界 / 减 4 保溢出 /
      sat 优先与 ≤ hunger 钳 / 三值域钳 / mkState 与 reset / 各速率换算（40m 疾跑=4.0
      → 半格）/ 回血两节拍与门槛 / 饿伤下限（ctx.hp）/ canSprint / eatPolicy 五分支
      （正常 / 饱腹拒 / heal 例外 / sick 掷骰注入 rnd / bypassFull）/ norm 钳域。
- [ ] `npm test` 全绿（新文件零消费方，既有 102 件零波及）；`npm run lint` 零错误。
- [ ] boot 冒烟覆盖新 script 行（文件计数双向）。

**回归闸门**：npm test + lint 全绿即收（本票不触任何消费方）。

---

### T-H02 · 引擎缝：疾跑政策缝 + 动作米表（voxel.js）

**blocked-by**：T-H01（物理上无依赖，排后开工保回归树干净——并行需派令方确认，spec §10 注）
**红先行**：✅ 本票由 **tdd 线起步**（test/voxel.test.js 新断言先红——引擎未实现时经
`__v` 惰性 getter 桥接得 ReferenceError 干净红，setGliderEquipped 先例见该文件 :28-31 注释）。

**背景**：低饥饿禁疾跑是本特性**唯一必须动引擎的点**（physics 全模式共享，引擎不知玩法
红线，conventions §1.6）。开两个中性缝：布尔政策函数注入（疾跑许可）+ 动作计量读数
（米表）；缺省行为与现行**逐字等价**——其余模式零波及由回归证明。游戏内本票零可感
变化（缝未消费），单测即验收面。

**上下文指针**：
- spec §3.5 / §5.3（缝定义与判定式）；recon §6（引擎现状与风险注记）。
- js/voxel.js:310（疾跑判定行）、:294-300（flyMode 分支——**不动**）、:196-213
  （玩家段可写白名单头注释——扩登记）、:241-252（setFly/setGliderEquipped 意图入口先例）。
- test/voxel.test.js:14-40（vm 垫片与 `__v` 桥接形态——新面照此扩列）。
- test/adventure-mode.test.js（harness 铺玩家状态桩——T-H03 将补镜像桩，本票不动它）。

**要求**：
1. `js/voxel.js`：顶层 `let sprintPolicy = null` + `setSprintPolicy(fn|null)` 意图入口
   （模式层唯一写面，setGliderEquipped 同款纪律注释）。
2. physics 疾跑判定改为 spec §5.3 判定式（wantSprint = 键/摇杆 && 政策）；flyMode 与
   滑翔分支零改动。
3. `js/voxel.js` 动作米表：physics 内累计 `sprintM / swimM / jumps / sprintJumps`
   （引擎中性词，零玩法字样；autoJump 起跳计入 jumps；swim 态位移计入 swimM、蹚水不计；
   疾跑米=wantSprint 为真帧的实际水平位移）+ `takePlayerMeters()` 清零式读数
   （读即清，返回 `{sprintM, swimM, jumps, sprintJumps}`）。
4. 玩家段头注释白名单扩登记（新绑定写面=physics 自身 + setSprintPolicy 意图入口）。
5. test/voxel.test.js 增断言（红先行）+ `__v` 桥接面扩 `setSprintPolicy` /
   `takePlayerMeters`。

**验收判据**：
- [ ] 单测：政策 null / true / false 三态下速度切换（false → PLAYER.speed）；政策返回
      false 中断进行中疾跑（下一帧速度回落）；米表累计与清零式读数（读两次第二次为零）；
      flyMode 分支不受政策影响。
- [ ] **缺省行为逐字等价**：test/voxel.test.js 既有全部断言零改动全绿（回归证据）。
- [ ] `npm test` 全绿（含 boot 冒烟与各模式测试——引擎共享面回归）；lint 零错误。

**回归闸门**：npm test 全量（重点 test/voxel.test.js、test/adventure-mode.test.js、
test/tank-mode / arena / math / robot 系——共享 physics 的全部消费方）+ lint。

---

### T-H03 · 探险接线：三值账本 + tick + 回血饿伤 + 门控装配 + 存档四点 + 临时 HUD 行

**blocked-by**：T-H01, T-H02
**红先行**：✅ 本票由 **tdd 线起步**（test/adventure-mode.test.js 行为断言先红：长跑掉条 /
失疾跑 / 饿伤 10HP 停 / 死亡重置 / 存档往返 / 体验馆关闭——红测引用 spec §3/§6）。

**背景**：把 T-H01 的核心与 T-H02 的缝接进探险壳：三值账本（ADV.player 扩展）、
update 喂 tick、耗竭入账（米表 + 事件点）、回血/饿伤结算、疾跑门控装配、存档四点、
死亡/重生重置、体验馆政策关闭、临时 HUD 文本行。完成后**完整饥饿回路肉眼可见**
（tracer 主体票）。

**上下文指针**：
- spec §3.1–§3.5 / §3.8（行为）、§4.2（采样点表）、§5.4（接线清单）、§6（存档）、§9 红线。
- 账本：js/modes/adventure.js:106-109（ADV.player，hp 镜像账本容器）；
  :125（advSessionResets 会话复位注册表——低饥饿提醒旗标登记处）。
- update 喂点：js/modes/adventure.js:5786-5801（环境伤事件结算段——饥饿 tick 插其后）、
  :5821-5822（advBubbles/advArmorBar——HUD 喂点邻位）。
- 事件采样点：:1192 advHitPlayer（受击 +0.1）；:1089 advMelee onHit（近战命中 +0.1）；
  PlaceKit 破坏结算成功处（recon §2/§9——破坏耗竭挂消费侧，级联方块不计，spec §4.2/D8）。
- 死亡两路径：:1808-1839 advPlayerDied（inPlace / home 均重置三值）；死亡口径
  reset=20/5/0（research §1）。
- 存档四点：:247-261 defaults（hp:null 先例）、:265-281 encode、:282-300 decode、
  :351-381 payload（hp 键 :367 同式）。
- 政策缝：:570-581 advProfileDefault / advProfile；js/modes/showroom.js:64-87
  showroomProfile 换装处（增 hunger:false）。
- 读档灌账：:5628-5629（hp 灌账邻位——三值同位灌入）。
- HUD 文本行：:5421-5456 advHudLines（生命行 :5438/:5448 邻位插 `🍗 饥饿: N / 20`；
  镇内分支 :5435 不进——安静模式口径照抄生命行待遇）。
- 治愈/伤害先例：advEnvHurt :1132-1147（饿伤走此，mute 路径——烫伤 :5800 先例同款）；
  回血双账本直写先例 :4089-4090 / :1833 / :1853。

**要求**：
1. ADV.player 扩 `hunger / sat / exh` 三值 + 会话节拍累加器 state（HungerCore.mkState，
   init 换装；档只存三值，节拍累加器不进档）。
2. `advHungerTick(dt)`：takePlayerMeters → accrue（含事件点入账）→ tick →
   回血意图（双账本 + maxHp 钳）/ 饿伤意图（HP >10 才调 advEnvHurt(1, null, {mute:true})）；
   插点见指针。维度不门禁（nether/den/town 照跑）；profile.hunger=false 整段跳过。
3. 门控装配：init 注册 `setSprintPolicy(() => canSprint(账本))`（T-H04 再扩 !advEating），
   cleanup 置 null；体验馆不注册。
4. 存档四点：payload / defaults（null）/ encode（typeof 三问 + 量化：hunger 取整、
   sat/exh 千分位）/ decode（钳域 + 老档缺键 20/5/0）；init 灌账；死亡/回家 flush 现行
   时机自动覆盖（零新增落盘点）。
5. advPlayerDied 两路径 + resetFighter 邻位：HungerCore.reset（20/5/0）。
6. 政策缝：advProfileDefault 增 `hunger: true`（新行为锚点更新，spec §9-10）；
   showroomProfile 增 `hunger: false`；体验馆篡改 payload 不加饥饿键。
7. 临时 HUD 文本行（advHudLines 非镇分支）；T-H05 换正式条后移除（票面注记）。
8. 低饥饿首次 ≤6 会话级一次性提醒（TTS+toast，句式实现期定——D14；旗标登记
   advSessionResets）。
9. test/adventure-mode.test.js 行为断言（红先行；harness 需补 setSprintPolicy /
   takePlayerMeters 镜像桩——自铺玩家状态桩先例，docs/player-state-seam-design.md 指针）。

**验收判据**：
- [ ] 单测：疾跑 40m 掉半格（米表消费链全通）；hunger ≤6 疾跑失效（门控装配）；
      hunger 0 + hp>10 每拍 1HP、hp=10 停；hunger ≥18 回血 + exh 6.0 入账；
      死亡两路径重置 20/5/0；存档往返三值原样、老档缺键 20/5/0、坏值钳域；
      profile.hunger=false 零 tick 零门控。
- [ ] 走查（node server.js）：疾跑一段肉眼掉条 → 掉到 6 疾跑消失 → 饿到 0 血掉到
      10 停住 → 死亡重置满条 → 关页重进条子原位（存档往返）。
      **已知过渡态**：本票未改食物语义，进食仍走旧瞬发直接回 HP（不回饥饿）——
      「吃回条」回路归 T-H04 验收；本票饿到 0 后若需回升，走死亡重置路径收口。
- [ ] 体验馆走查：无掉条、无门控、HUD 无饥饿行。
- [ ] `npm test` 全绿 + lint 零错误。

**回归闸门**：npm test 全量（含 boot / 各模式）；走查含建造模式抽验（疾跑正常——
引擎缝缺省恒真）。

---

### T-H04 · 食物语义改写 + 进食长按交互 + 音效（金苹果/腐肉/饱腹）

**blocked-by**：T-H03
**红先行**：✅ 本票由 **tdd 线起步**（test/items-core.test.js 数值断言按 spec §4.3 改写
先红——旧口径断言改新口径是 P4 语义变更的合法红，须在提交说明引 spec §0.1-P4/§4.3
背书；test/adventure-mode.test.js 进食行为断言先红）。

**背景**：`ITEMS.food` 字段语义从「直接回血」改写为 MC 营养模型（P4——不可逆决策，
ADR 0029 归 T-H06 落册）；进食交互从瞬发点击改长按 1.6 秒；金苹果/腐肉特殊口径与
音效接线。完成后「吃得像 MC」。

**上下文指针**：
- spec §3.6（进食交互）、§4.3（食物营养表与字段口径）、§0.2-D5/D6/D9（裁定）、
  §9-3（full 旗标退役）、§9-7（音频登记先于调用）。
- js/items-core.js:87-100（食物段：apple/bread/golden_apple + 肉类八件）、:24
  （条目形状注释——字段口径同步改写）、:53（rotten_flesh 现注释「儿童版无饥饿
  debuff」须随语义改写）。
- js/adventure-core.js:2386-2395（advEatPolicy——**退役删除**，语义宿主迁
  hunger-core.eatPolicy；先检查全仓引用与既有断言）。
- js/modes/adventure.js:4078-4097（advTryEat——改造为长按状态机入口）、:5881/:5892
  （左右键吃触发点——recon §2）、:3614-3623（advMouseHeld 按住轨道）、:5943-5944
  （onHold 缝）；触屏按住驱动：js/mode-kit.js mkHoldMine（onHold 起止+fire 注入先例，
  recon §3）。
- js/audio-registry.js:40-85（SFX_KINDS——两枚新 kind 落位；命名 `eat_bite`/`eat_done`，
  合成定义实现期定，campfire 双音效 :83-84 先例）。
- 进食优先级既有事实：吃优先于挖掘蓄力（左键）与雪球/使用/放置（右键）；滑翔守卫
  !advGlideOn()（R1-18）保留。
- 相邻消费面（改语义不改行为的事实核对）：js/focus-levels.js:260-264、
  js/math-levels.js 奖池——只发物品 id 不读 food 值，零改动；item-hint-registry
  键集守门不受字段改动影响（GLOSSARY「物品提示」）。

**要求**：
1. **items-core 数值表改写**（spec §4.3 逐行）：12 食物 food/sat 对；golden_apple
   `food:4, sat:9.6, heal:10`（full 旗标删除）；rotten_flesh `food:4, sat:0.8,
   sick:0.8`；字段注释改写（food=饥饿恢复、sat=饱和恢复、heal=一次性直回+饱腹例外、
   sick=恶心概率）。注：腐肉 food 2→4（对齐正典）、金苹果 food 30→4（语义域换轨）。
2. **advEatPolicy 退役**：js/adventure-core.js 的 advEatPolicy 删除，调用点改
   HungerCore.eatPolicy；死亡/满血相关既有断言同步改口径（红先行+spec 背书）。
3. **长按进食状态机**（adventure.js）：手持食物按下（桌面左/右键两路、触屏按住——
   mkHoldMine 同款起止驱动缝分派）→ 进度 1.6 秒（复用挖掘进度环观感形态）→
   完成：remove(advInv, slot, 1) + advSyncHotbar + 三值入账（eatPolicy 结果）+
   金苹果 heal 直回双账本 + 腐肉 sick 掷骰（rnd 注入）；取消条件：松开 / 换槽 /
   开面板 / 滑翔 / 死亡（零消耗）；饱腹拒吃（恒算 attempt 不进蓄力，toast 沿用
   「现在饱饱的，还不饿哦！」）；heal 食物例外可吃；体验馆 bypassFull 豁免。
4. **疾跑暂停**：setSprintPolicy 政策体扩 `&& !advEating`。
5. **音效**：SFX_KINDS 先登记 `eat_bite`（进食中每口 ~0.4s）/ `eat_done`（完成）→
   字面量后落（advSfx 路由——扫描面已罩）；话术/toast 沿用现有通道（文案按
   spec §3.6）。
6. 每口节拍与咀嚼话术的会话级状态（进食中标志/每口计）随状态机自持。

**验收判据**：
- [ ] 单测（items-core）：12 食物 food/sat 数值表逐条（spec §4.3）；golden_apple
      heal 与无 full；rotten_flesh sick。
- [ ] 单测（adventure-mode）：长按 1.6s 完成、中途松开零消耗；饱腹拒吃不扣件；
      金苹果满条可吃 + heal 双账本；腐肉 sick 概率两分支（注入 rnd）；进食中疾跑
      暂停（门控政策断言）；体验馆 bypassFull。
- [ ] 守门：audio-registry.test 扫描覆盖 eat_bite/eat_done（登记先于调用，序可证）。
- [ ] 走查：长按面包吃完回条；满条拒吃；金苹果救命场景（heal 生效）；吃腐肉偶发
      掉条加速（sick 触发时可见）。
- [ ] `npm test` 全绿 + lint 零错误。

**回归闸门**：npm test 全量（含 items/adventure-core/adventure-mode/audio-registry
全链）；走查抽验训练营发奖链（apple/bread 入包正常——零行为变化核对）。

---

### T-H05 · HUD 饥饿条（视觉票）

**blocked-by**：T-H03 + **设计输入落盘**：`.scratch/hunger/ui-hud-spec.md`
（ui-designer 产出；未落盘前本票不开工）
**红先行**：契约红可选（mkHungerBar 假 doc 单测——mkArmorBar 先例 test 采用同形态；
观感细节不直测）。

**背景**：正式饥饿条替换 T-H03 临时文本行。**视觉与挂点唯一权威 = UI 稿**
（`.scratch/hunger/ui-hud-spec.md`）；本票票面只锁行为面与接线缝，观感一律照抄
UI 稿对应节，不自行设计（解票须知 2）。

**上下文指针**：
- spec §3.7（行为面：半格粒度 10 格、sat≤0 周期抖动、恒显、喂点、临时行退役）、
  §0.2-D17。
- HUD 件家族先例：js/mode-kit.js:1466-1504（mkBubbleBar——DOM 十格条 + update(frac)
  + dispose + TTS 提醒形态）；:1516-1563（mkArmorBar——签名节流 + 假 doc 可测 +
  opts 缝）；css/style.css:153-175（.bubblebar 段——新 .hungerbar 段落位参考）、
  :144-150（安静档淡档先例——镇内档位从 UI 稿）。
- 喂点：js/modes/adventure.js:5821-5822 邻位（T-H03 已留 HUD 喂点位）；
  init 建 / cleanup 收（advBubbles 同款生命周期）。

**要求**：
1. `mkHungerBar(opts)`（位置按 UI 稿裁定：js/mode-kit.js 家族或独立文件——若 UI 稿
   另有结构裁定从其稿；全模式加载按需使用零影响的 mode-kit 家族现状注记）：
   update(hunger, sat)——10 格半格渲染、sat≤0 抖动态（class 切换）、dispose；
   doc/mount/visible 缝（mkBubbleBar 同款）。
2. css 新段（.hungerbar 族，kebab-case 类名；style.css 按端拆分惯例——落哪端从
   UI 稿）；镇内安静档档位从 UI 稿。
3. 探险接线：init 建 / update 每帧喂（喂点指针位）/ cleanup dispose；
   profile.hunger=false 不挂条（体验馆）。
4. **临时 HUD 文本行退役**（T-H03 的 🍗 行删除；UI 稿另有裁定保留除外——从其稿）。
5. 图标资源：鸡腿/像素图标是否入 ITEM_PIX/button-icons 从 UI 稿（若涉像素画工时，
   派令方另派 asset 线，本票只接缝）。

**验收判据**：
- [ ] 契约单测（假 doc 注入 mkEl——conventions §7.2）：19/20 渲染九格半（半格态断言）；
      sat=0 抖动态 class；dispose 收口。
- [ ] 走查：半格步进全程正确；饱和归零条抖；满值恒显；镇内档位照 UI 稿；
      临时文本行已移除。
- [ ] `npm test` 全绿 + lint 零错误（含 stylelint——css 新段零错）。

**回归闸门**：npm test + lint 全量；走查覆盖探险全场景（昼/夜/镇/下界——条恒显口径）。

---

### T-H05b · 心条图标化与镜像排版（PO 裁定加票，收口补录）

**blocked-by**：T-H05 + PO 裁定 U1（UI 稿 §9.2-U1 终选 A 案授权）
**红先行**：✅（心条行为契约红测，7b75671 红转绿）

**背景**：PO 裁定 UI 稿 §2 终选 **A 案（成对改造）**——生命显示随饥饿条一起图标化
（❤️ 文本行退役、15 心像素条，与鸡腿条成对镜像排版）。此内容超出 T-H05 票名授权面
（UI 稿 §9.2-U1/U2 预案），PO 拍板拆加票实施。原 tickets.md 无此票，票面以派单为准，
本节为 T-H06 收口补录。

**要求（派单要点）**：mkHeartsBar（mode-kit，15 心/每心 2HP/hpCeil 向上取整/右端先空/
hp≤4 根类 hp-low 剧烈抖动）；heart_half 新键落按钮工坊（HEART_HALF_ART 照 UI 稿 §4.5）；
pairbar 镜像行容器（心左鸡腿右，css .pairbar 族）；❤️ 生命文本行两处退役；镇内安静档
.pairbar 淡档；喂点取实体账（advGetPEnt().hp）；体验馆心条在 hunger 门控外照常装配。

**验收判据**（终态）：心条契约单测全绿（含 hp≤4 抖动、镜像排空矩阵）；❤️ 行退场；
体验馆心条照常；`npm test` 全绿 + lint 零错。—— 7b75671 并入收口。

---

### T-H06 · 文档收尾：GLOSSARY 词条 + ADR 0029/0030 + 登记与全量回归

**blocked-by**：T-H01, T-H02, T-H03, T-H04, T-H05（全部）

**背景**：词汇与不可逆决策落册、文档登记、全量回归终跑。ADR 编号纪律：docs/adr/ 现存
最大号 0028 且有撞号乱账（0012/0013/0017/0018 各双号；0023–0027 空号**不用**——取最大
号之上单调递增）；**ADR 只在确有不可逆决策时立**，本特性两枚（spec §9-3 背书）。

**上下文指针**：
- spec §2（术语表——词条底稿）、§9 红线、§7 差异登记表（ADR 论据源）、§10。
- GLOSSARY 收词判据与格式纪律：conventions §1.8（词条 ≤~800 字符、interface 紧凑清单、
  _Avoid_、计数双向对齐断言 test/conventions.test.js:307+）。
- ADR 体例：docs/adr/ 现存件（Considered Options + Consequences；0004/0017 形态参考）。
- 文档地图：docs/README.md（索引页登记）。

**要求**：
1. **GLOSSARY 词条**（大分块区；数量与一览双向对齐）：
   - 饥饿核心（HungerCore）：应用层纯核心——三值状态机/节拍/进食政策，interface 紧凑
     清单（mkState/reset/accrue/settle/tick/canSprint/eatPolicy/norm），_Avoid_：
     把节拍/结算散写回模式层、core 直读 config。
   - 饥饿三值（hunger/sat/exh）：定义 + 档键 + 上限不变式（sat ≤ hunger）+ 结算序，
     _Avoid_：foodLevel/foodSaturationLevel 全名族、把 ITEMS.food 字段误读为当前饥饿值。
   - 疾跑政策缝（setSprintPolicy）：voxel.js 意图入口，缺省恒许，模式层唯一写面，
     _Avoid_：引擎裸读玩法状态、模式层直写 sprintPolicy 绑定。
   - 动作米表（takePlayerMeters）：清零式读数四计数，引擎中性计量，_Avoid_：在引擎里
     出现「饥饿/耗竭」玩法词、第二份位移采样。
2. **ADR 0029**（`0029-food-nutrition-semantics.md`）：ITEMS.food 字段语义从「直接回血」
   改写为 MC 营养模型（food+sat 双字段；full 旗标退役；金苹果 heal/腐肉 sick 简化口径；
   体验馆进食口径）。Considered Options：双字段并存（food 保留回血 + 新 nutrition）vs
   语义改写；Consequences：波及面（items-core/adventure-core/adventure 断言改口径）、
   正典对齐收益、不可逆性论证（数据契约改写 + 存量文档口径）。
3. **ADR 0030**（`0030-sprint-policy-seam-and-player-meters.md`）：voxel.js 引擎层新增
   注入缝（setSprintPolicy + takePlayerMeters）——玩家状态缝扩面与「引擎零玩法词」
   分层论证（updraft read/solidOf 注入先例、setGliderEquipped 意图入口先例）；同步
   更新 docs/player-state-seam-design.md（新绑定登记）。
4. docs/README.md 文档地图登记（本特性工件位置：.scratch/hunger/ 施工件 + ADR 两枚；
   完工后 spec/tickets 头部加生命周期行「已完工——权威后继 GLOSSARY/ADR」并按
   conventions §1.11 / §7.7 收口入库——是否升格 docs/ 由派令方裁）。
5. **全量回归终跑**：npm test + npm run lint + node server.js 走查 spec §1 验收锚全链
   （掉条→失疾跑→饿伤 10HP 停→长按进食回条回血→存档往返→死亡重置）+
   spec §8 零波及清单（建造/竞技场/训练营/坦克抽验）。

**验收判据**：
- [ ] GLOSSARY 计数双向对齐断言绿（conventions 守门）；词条格式过 §1.8 纪律
      （≤~800 字符、_Avoid_ 非空）。
- [ ] ADR 0029/0030 落册（编号 0029/0030——最大号 0028 之上；撞号乱账不触碰）。
- [ ] docs/README.md 登记无死链（conventions 文档指针零死链断言绿）。
- [ ] `npm test` 全绿 + `npm run lint` 零错误 + 验收锚走查记录（回执附）。

**回归闸门**：全量三件套 + 走查记录；票面状态表与 frontier 更新收口。

---

## 收尾口径（全票统一）

- 每票收口：npm test 全绿 + lint 零错 + 票面状态更新（☐→◐→☑ 附提交序号）+
  回执给派令方（红因引 `[red-cause]` 段）。
- Windows 纪律：commit 多 `-m` 拆条、消息避 `~` `#` em-dash、日志工具直写禁管道
  （conventions §7.3）。
- .scratch 工件追踪：tickets/spec/receipts 属跨会话协调件——**收口 commit 入库**，
  不留未跟踪窗口（conventions §7.7）。
