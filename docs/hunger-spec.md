# 饥饿系统 · 可施工规格（hunger-spec）

> 生命周期：**施工期工件**（to-spec 产出）——拆票与验收的合同；行为权威完工后归
> [GLOSSARY.md](../GLOSSARY.md) 与后继设计稿。
> 依据链：scrum-master 代行 PO 九项决策（2026-11-29 派单，拍板权威，见 §0.1）→
> [docs/mc-hunger-research.md](mc-hunger-research.md)（MC 正典机制与数值唯一权威，下称
> **research**）→ `.scratch/hunger/recon-codebase.md`（代码缝勘察指针，引用处已逐条
> 抽验源码，2026-11-29）→ 本 spec。
> PO 不在场、明令不访谈：本 spec 全部开放问题由本岗按「代行裁定」自行拍板并登记（§0.2），
> 定稿确认归派令方把关。
> 状态：**已完工收口（2026-11-29 T-H06 落注）**。数值口径锁 research 2026-11-29 抓取版（Java 26.3 现行值）。
>
> **收口注记**：六票 + 加票 T-H05b 全部绿定并入，票据终态见
> [hunger-tickets.md](hunger-tickets.md)——T-H01 纯核心（c1047c7）· T-H02 引擎缝（f4c15a8）·
> T-H03 探险接线（bbdc9ce）· T-H04 食物语义 + T-H05 饥饿条联合绿定（4be2124）· T-H05b 心条
> 伴生（7b75671，PO 裁定加票）。§0.2 全部代行裁定（D1–D22，D18–D22 为终审收口补登终值）
> 施工期照案执行，即为**终值**；施工中 PO 追加裁定三处已回填
> [design/hunger-ui-spec.md](design/hunger-ui-spec.md)：饥饿条排空=左端先空（research §8.1
> 口径）、低饥饿脉冲=≤6（lowAt 注入 HUNGER.sprintMin）、心条 hp≤4 剧烈抖动。**终审修复票
> 两笔已落**：D9 进食进度可见（快捷栏上方 `.eat-progress` 细进度条，advEatFraction 驱动——
> UI 稿 §10 落地注记）+ UI 稿 §6 窄屏 @media 照抄块（stylelint 记法偏离经 conventions §6
> #12 登记）；文档面同步（缝设计文档扩面登记 / 本表 D18–D22 补登 / §4.3 † 核验刷新）随
> 终审修复 F2 文档票落。**验收锚人工走查豁免为 PO 试玩后置**：合并依据=机检闸门全绿
> （单测/守门/boot 冒烟/lint），PO（用户）试玩反馈走后续小票。最终闸门：`npm test`
> 2733 测 0 fail + `npm run lint` 三件套零错（2026-11-29 终审修复票复跑口径）。
> 词汇与不可逆决策已落册：GLOSSARY 四词条
> （饥饿核心/疾跑政策缝/饥饿条心条/营养语义）+ [adr/0029](adr/0029-food-nutrition-semantics.md)
> （食物营养语义）+ [adr/0030](adr/0030-sprint-policy-seam-and-player-meters.md)（引擎疾跑政策缝）。

---

## PO 摘要（≤30 行）

- 做什么：探险模式接入 Minecraft Java 正典三值饥饿系统——**饥饿值 0–20 + 饱和度 + 耗竭度（≥4.0
  结算）**；食物改「回饥饿」语义，饥饿驱动自然回血 / 简单难度饿伤 / 疾跑门槛；三值随探险世界档存档。
- 范围：**只挂探险模式**；建造 / 竞技场 / 训练营 / 坦克零行为变化；体验馆（dev）按 PlaceKit 进食先例
  不接入（advProfile 政策缝关闭），注册表零改动。
- 保真：MC Java 正典数值照搬（research 为唯一数值权威）；满饥饿快速回血**做**（0.5 秒 /1HP、
  耗 1.5 饱和）；疾跑门槛饥饿 >6；进食长按 1.6 秒、饱腹禁食（金苹果例外）。
- 难度：**简单难度饿伤**——饥饿 0 时每 4 秒 1HP、下限停 10HP、不饿死人；和平 / 普通 / 困难档不做。
- 食物：`ITEMS.food` 字段语义改写为 MC 营养模型（food+sat 两字段），12 种现有食物逐一对齐
  research 数值表；金苹果保留特殊（简化直回 HP）；腐肉带简化负面（概率加耗竭）；进食后不再直接回 HP。
- 疾跑门控：voxel.js physics 是引擎层、不知玩法——开**注入缝**（政策函数 + 动作米表），
  饥饿系统在装配层注册；引擎零硬编码玩法词。
- 存档：hunger/sat/exh 三键照 hp 键四点先例进探险世界档 payload；旧档缺键回落 20/5/0；重生重置三值。
- HUD：饥饿条**行为面**（半格粒度、饱和归零抖动）本 spec 定；视觉与挂点由 ui-designer 出规格
  （`.scratch/hunger/ui-hud-spec.md`，T-H05 的 blocking edge）。
- 拆票：T-H01～T-H06 六张（红先行票由 tdd 线起步）；文档收尾（GLOSSARY 词条 + ADR 0029/0030）最后。

---

## 0. 决策登记

### 0.1 PO 代行拍板（scrum-master，已定——本 spec 的上位依据，不重开）

| # | 决策 |
|---|---|
| P1 | 只挂探险模式；其余模式零行为变化；体验馆不接入（饥饿属探险专属系统，与进食同族） |
| P2 | MC Java 三值模型照搬；耗竭触发表用 research 数值；回血 ≥18 每 4 秒 1HP；满饥饿快速回血做（0.5s/1HP 耗 1.5 饱和）；疾跑门槛 >6；进食长按 1.6 秒、饱腹禁食；音效按 audio-registry 惯例 |
| P3 | 简单难度饿伤语义（每 4 秒 1HP、下限停 10HP、不饿死人）；和平模式不做 |
| P4 | `ITEMS.food` 语义改写为 MC 营养模型；现有食物对齐 research 数值表；金苹果保留特殊（简化口径 spec 裁定）；腐肉简化版负面；进食后不再直接回 HP |
| P5 | 疾跑门控走引擎注入缝（updraft read/solidOf 注入纪律与滑翔绑定先例）；引擎零玩法词 |
| P6 | 三值进探险世界档 payload（hp 键四点先例）；旧档缺键回落 20/5/0；重生按 MC 口径重置 |
| P7 | HUD 视觉归 ui-designer；行为面（低饥饿抖动、半格渲染）spec 定；HUD 视觉票单独一张 |
| P8 | 拆票 4–7 张、T-H01 起、自足、blocking edges 如实；红先行票注明 tdd 线起步；文档收尾票最后 |
| P9 | spec 体例对齐 campfire-spec；PO 摘要 ≤30 行置顶 |

### 0.2 spec 代行裁定（本岗裁定——真歧义处按决策优先级自行拍板，理由注记；派令方可逐条否决）

| # | 裁定 | 理由 |
|---|---|---|
| D1 | 耗竭 ≥4.0 结算取「**减 4 保溢出**」口径（research §1 两表述并置：清零 vs 减 4） | §Internal variables 表述数学连续（单次动作跨过 4.0 如回血 +6.0 不丢账）；信源冲突取更精确口径，差异表登记 |
| D2 | 普通自然回血判据取「**饥饿 ≥18**」单判据（不取同页并置的「或饱和度非零」） | 与「降到 17 停止」互补自洽；「饱和非零也回血」口径更激进且与 §10 登记的信源张力冲突，不取 |
| D3 | 快速回血**做**：饥饿=20 且饱和>0 → 每 0.5s +1HP、饱和 −1.5，**不加耗竭**（饱和直接消耗即代价） | P2 授权二选一；PO 派单给的数值组即 research §3 Saturation boost 口径；吃饱→快速回血是 MC 反馈回路核心，砍掉则「吃饱和」无体感 |
| D4 | 生肉四件与熟羊肉的 sat 值为**公式推导值**（food 沿现行 items 表值；sat = food × 档位系数 × 2，生肉取低档 0.3、熟羊肉取好档 0.8，系数均出自 research §7 分级表） | research §7 表无此五行直接数值（红线禁凭记忆写数）；用 research 自带公式与档位推导，标记待补正典取证，修正不判需求变更 |
| D5 | 金苹果简化口径：food 4 / sat 9.6（正典）+ **heal 10 一次性直回 HP**（设计值，实现期可调）；带 heal 字段的食物兼作饱腹例外（任何时候可吃）；伤害吸收不移植 | MC 生命恢复 II 5 秒 + 吸收 I 2 分钟需状态效果系统，本项目无；一次性直回保住「紧急救命果」身份且零新机制；正典 5 秒再生总量无调研数值，10 为简化设计值 |
| D6 | 腐肉简化口径：food 4 / sat 0.8（正典）+ **sick 0.8 概率**命中后一次性 exh += 3.0 | 正典为 80% 概率 30 秒 Hunger I 状态效果（全程耗竭总量 3.0，research §2 表同行）；无状态效果系统，折算为一次性入账；掷骰经注入 rnd（缺省 Math.random，单测注固定种子） |
| D7 | 耗竭「受击」采样=advHitPlayer 战斗漏斗（过甲）每次 +0.1；**环境伤（溺水/岩浆/烫伤/摔落/饿伤自身）与投掷物命中不计** | 正典判据「可被盔甲防护的伤害」——与本仓库两漏斗（战斗过甲 / 环境直扣）天然对齐；投掷物命中正典页未细分，取近战口径，差异表登记 |
| D8 | 破坏耗竭按**玩家直接破坏的目标格**计（每格 0.005）；级联 / 倒树连带方块不计 | MC 按玩家破坏动作计；级联是引擎结算非玩家动作 |
| D9 | 进食交互：长按 1.6 秒 + 进度可见（复用挖掘进度环观感形态）；取消条件=松开/换槽/开面板/滑翔/死亡；**触屏轻点不再立即进食**（按住才吃，MC 移动端口径）；进食期间疾跑暂停（MC 1.14.2+，经同一门控缝） | P2 只定了时长；进度可见是 6 岁可用性底线；触屏与桌面统一按住语义防双口径 |
| D10 | 体验馆：饥饿系统整体经 `advProfile.hunger: false` 关闭（tick/入账/门控/HUD 全跳）；进食**饱腹豁免**（随时可吃，吃了回三值无后续循环） | P1 不接入的最小缝实现（U2 政策缝正路）；饱腹豁免类比 MC 创造口径，保 dev 道具测试可用 |
| D11 | 滑翔 / 飞行态零耗竭 | 正典无此形态（1.11 后行走/潜行零耗竭的外推）；疾跑米表只在疾跑速度生效帧累计，滑翔走 GLIDE.speed、飞行走 flyMode 分支，天然不进账 |
| D12 | sat / exh 入档**千分位量化**（`Math.round(x*1000)/1000`）；hunger 整数入档 | 浮点入档零漂裁定：量化误差 ≤0.0005 ≪ 最小增量 0.005；「整数入档」红线针对整数域键，浮点域取量化 |
| D13 | 档键与字段统一短名 **hunger / sat / exh**（零映射；GLOSSARY 词条钉全名对照：饥饿值/饱和度/耗竭度） | hp 两字符先例；全名（foodSaturationLevel 族）与 ITEMS.food 字段撞词，短名消歧 |
| D14 | 饿伤走 mute 路径（零 TTS；受击观感三件照走——ADR 0014 同族口径）；**首次饥饿 ≤6** 会话级一次性温和提醒（TTS+toast） | 每 4 秒一播 TTS 刷屏；失去疾跑是 6 岁可感知信号但不可读，一次性提醒补可理解性 |
| D15 | 死亡/重生重置三值（20/5/0）；**回家、睡觉不重置** | 重置口径 research §1（重生=20/5/0）；回家/睡觉正典无重置语义，死亡兜底已满足零惩罚底线 |
| D16 | hunger-core 层归属=**应用层纯核心**（campfire-fx-core 先例），非引擎层 | 饥饿是玩法政策非引擎机制；引擎层只贡献中性米表与政策缝（§5.3） |
| D17 | HUD 恒显（非气泡条「满值隐藏」口径）；镇内档位归 UI 稿 | MC 口径常驻（与血条对称）；饥饿在镇内照常运作，视觉档位是观感决定 |
| D18 | 进食取消清单**不含受击**——受伤不打断进食；主动攻击（左键挥击）才重置进食 | MC Controls 正典口径（攻击是主动输入打断使用，受击非玩家输入）；施工期照案执行即为终值——代行裁定 |
| D19 | **按住自动续吃**：进食完成后按住不放自动续吃下一件（手持无食物即停） | BE（基岩版）进食行为近似——代行裁定；长按语义的自然延伸，儿童免连点 |
| D20 | **饱嗝第三声不做**：MC 完成后的饱嗝音（entity.player.burp，research §6）不落第三枚，`eat_done` 完成音兼作饱嗝 | 音效按 audio-registry 惯例恰两枚（eat_bite/eat_done，差异表 #16 burp 并入）——代行裁定 |
| D21 | **进度读数器已导出**：`advEatFraction()`（0..1）随 T-H04 实现并导出，终审修复票后由 update 喂点每帧消费 | 进度可见的数据面先落（终审 B-2 前唯一在册残余）；消费面终值见 D22——代行裁定 |
| D22 | **D9 进度可视已落地（终值形态）**：快捷栏上方细进度条 `.eat-progress`（填充条宽度=advEatFraction×100%，仅进食中可见，取消/完成即隐）——非 D9 原文「复用挖掘蓄力进度环观感形态」 | 终审修复票（B-2）PO 裁定最小视觉形态落地——代行裁定；落地注记归 [design/hunger-ui-spec.md](design/hunger-ui-spec.md) §10 |

---

## 1. 目标与验收锚

**验收锚（具象画面，置顶）**：孩子在家图醒来，饥饿条 20 格满格；一路疾跑翻过两座山，条子慢慢掉到
只剩 3 整格——再按疾跑跑不动了（走路照常）；停下啃一个面包，长按一秒多「咔嚓咔嚓」吃完，条子
回上来又能跑了；一路没吃的饿到 0，血掉到 10 就不再掉（饿不死）；吃口面包血又慢慢回来。关页面
重进，条子停在上次的位置。

**整体验收口径**：§3 各行为块验收判据全过 + `npm test` 全绿（含规范守门与 boot 冒烟）+
`npm run lint` 零错误 + `node server.js` 手工走查验收锚。

## 2. 术语

| 术语 | 定义（正典口径，research §1） | interface/职责 |
|---|---|---|
| 饥饿值（hunger） | 0–20 整数；HUD 半格粒度（10 格条，每点=半格）；决定自然回血 / 疾跑 / 饿伤 | 三值之首；档键 `hunger` |
| 饱和度（sat） | 隐藏浮点值，**恒 ≤ 饥饿值**且随饥饿下降；归零时饥饿条周期抖动是其唯一可见信号 | 先于饥饿被耗竭消耗；档键 `sat` |
| 耗竭度（exh） | 0–4 浮点计数器；玩家动作累加；≥4.0 即刻结算：−4（保溢出）→ sat>0 则 sat−1，否则 hunger−1 | 动作→饥饿的唯一换算通道；档键 `exh` |
| 饥饿核心（HungerCore） | js/hunger-core.js，应用层纯核心：三值状态机 + 节拍器 + 进食政策 | 见 §5.1 |
| 疾跑政策缝（setSprintPolicy） | voxel.js 意图入口：注册「能否疾跑」布尔政策函数，缺省 null=恒许 | 见 §5.3；引擎不知饥饿 |
| 动作米表（takePlayerMeters） | voxel.js 清零式读数：sprintM/swimM/jumps/sprintJumps 四计数 | 见 §5.3；引擎中性计量 |
| HUNGER 参数表 | config.js 常量表：节拍/门槛/耗竭速率/饿伤下限等全参数 | 见 §4.1 |

_GLOSSARY 词条在 T-H06 收尾落盘（判据：跨模块/新词/缝名均满足 §1.8）。_

## 3. 行为规则

> 每块含行为定义 + 验收判据；数值一律见 §4（research 为唯一权威）。涉及 UI 观感处只给行为
> 验收，视觉细节以 ui-designer 稿（`.scratch/hunger/ui-hud-spec.md`）为准。

### 3.1 三值模型与结算顺序

- 三值互动顺序（research §1 原文口径）：**耗竭先扣饱和度、后扣饥饿**；exh ≥4.0 即刻结算
  （每次入账后检查）：exh −4（保溢出，D1）→ sat>0 则 sat−1，否则 hunger−1 → 钳 sat ≤ hunger。
- 饱和度上限规则：**sat 恒 ≤ hunger**；结算扣饥饿、进食入账后均须重新钳制。
- 初始 / 重生 / 新档：**hunger 20 / sat 5 / exh 0**（research §1）。
- 数值域：hunger ∈ [0,20] 整数；sat ∈ [0,20] 浮点；exh ∈ [0,4) 浮点（入档/读档钳域）。

**验收判据**
- [ ] 单测：exh 4.0 阈值边界（恰 4.0 结算）、减 4 保溢出（+6.0 一次入账 → 结算一次余 2.0）、
      sat 优先于 hunger、sat ≤ hunger 钳制、三值域钳制。
- [ ] 单测：mkState 缺省 20/5/0；reset 回 20/5/0（节拍累加器同步清零）。

### 3.2 耗竭入账（动作采样）

耗竭速率表见 §4.2。采样点分两族：

- **引擎米表**（每帧由探险 update 消费 `takePlayerMeters()` 清零式读数）：疾跑米、游泳米、
  跳跃次数、疾跑跳跃次数。行走 / 潜行 / 蹚水 / 滑翔 / 飞行零耗竭（D11）。
- **模式事件点**（直接调用入账）：近战命中（advMelee onHit 回调）；玩家受击
  （advHitPlayer 战斗漏斗，过甲口径 D7）；玩家直接破坏方块（破坏结算成功处，每格一次，D8）。
- 环境伤（溺水 / 岩浆 / 烫伤 / 摔落 / 饿伤自身）与投掷物命中**不产生耗竭**（D7）。
- 自然回血的耗竭代价（6.0/HP）由 3.3 的节拍结算在核心内部入账。

**验收判据**
- [ ] 单测：各动作速率换算（0.1/m × 40m = 4.0 → 掉半格，research §2 换算附记对表）。
- [ ] 走查：纯走路不动条；疾跑一段可见掉条。

### 3.3 自然回血与快速回血

- **自然回血**：hunger ≥18（D2 单判据）时每 4 秒 +1HP；每次回复 exh += 6.0（research §2）。
- **快速回血**（D3）：hunger=20 且 sat>0 时每 0.5 秒 +1HP、sat −1.5，不加耗竭；
  两条件任一失效即回落普通节拍。
- HP 结算：回血意图由核心吐出（纯数据），模式层写 HP **双账本**（`e.hp` 与 `ADV.player.hp`
  同写、maxHp 钳制——现行进食/死亡同款惯例）；本项目 maxHp=30（非 MC 的 20），饥饿域与
  HP 域为两套独立刻度，门槛不换算。
- 节拍数学：秒域累计器（`advCampfireBurnStep` 同款：acc+=dt，每满拍出 1、余量回账，
  大 dt 循环追平不丢拍）；**零墙钟**（dt 由 update 注入，暂停不喂即冻结）。

**验收判据**
- [ ] 单测：hunger 17 不回血 / 18 回血（4s 拍）；回血 1HP 后 exh +6.0；hunger 20 且 sat>0
      走 0.5s 拍且 sat −1.5；sat 归零回落 4s 拍；回血意图含钳 maxHp 语义输入。
- [ ] 走查：受伤后吃满饱和，血以可见速度回。

### 3.4 饥饿伤害（简单难度，P3）

- hunger=0 时每 4 秒 −1HP；**HP ≤10 停止**（绝对值 10；简单难度口径，research §4）。
- 通道：`advEnvHurt(HUNGER.starveHp, null, {mute: true})`——原值直扣不经甲（正典：饿伤无视
  盔甲，两口径天然对齐）；mute=零 TTS，受击观感三件（音/闪红/震屏）照走（D14）。
- 下限判定先于扣血（HP ≤10 的拍跳过结算，不产生 0 伤害观感噪声）。
- **首次 hunger ≤6**（失去疾跑阈值）会话级一次性温和提醒（TTS+toast，句式随票面），旗标登记
  `advSessionResets` 归零。

**验收判据**
- [ ] 单测：hunger 0 且 hp>10 每 4s 吐 1HP 饿伤意图；hp=10 时不吐；hunger 回升即停。
- [ ] 走查：饿到 0 → 血掉到 10 停住；吃面包 → 血回升。

### 3.5 疾跑门槛与门控

- **hunger >6（即 ≥7）才能疾跑；≤6 失去，进行中立即中断**（每帧重判自然生效，research §5）；
  回到 ≥7 自动恢复。
- 进食期间疾跑暂停（D9，MC 1.14.2+ 口径）——同一政策函数内判定。
- 门控经 §5.3 引擎缝：政策函数由探险装配层注册（`hunger >6 && !advEating`），cleanup 置 null
  复位恒许；触屏摇杆推满同口径；**flyMode 分支与滑翔不受门控**（飞行恒 sprint 速度是现行
  建造语义；滑翔不享受疾跑）。
- 其余模式零影响（缝缺省恒真=现行行为逐字等价）。

**验收判据**
- [ ] 单测（voxel.test）：政策 null/true/false 三态速度切换；缺省恒真（既有断言全绿即回归）。
- [ ] 走查：条子掉到 6 时疾跑即刻消失；吃回 7 以上恢复。

### 3.6 进食交互（P2/P4）

- **触发**：手持食物按下（桌面左 / 右键两路、触屏按住）→ 起步进食进度 **1.6 秒**（research §6）；
  期间可移动、疾跑暂停；**松开 / 切换手持槽位 / 开面板 / 滑翔中 / 死亡 → 取消（零消耗）**；
  滑翔中不可进食（现行 R1-18 守卫保留）。触屏**轻点不再立即进食**（D9）。
- **进度可见**：复用挖掘蓄力进度环观感形态（视觉细节可由 UI 稿接管）。
- **完成结算**：扣 1 件食物 → hunger += food（钳 20）→ sat = min(sat + 食物 sat, hunger)
  （上限规则）→ 金苹果附加 heal 一次性直回 HP（双账本）→ 腐肉附加 sick 概率 → exh += 3.0
  （D6，rnd 注入）→ 音效 + 话术 + toast。
- **饱腹禁食**：hunger=20 拒吃（恒算 attempt、不进蓄力——现行满血拒吃同口径；toast 文案
  「现在饱饱的，还不饿哦！」沿用）；**带 heal 字段的食物例外**（金苹果任何时候可吃，research §6）。
- **音效**（P2）：`eat_bite`（进食中每口，节拍 ~0.4 秒为设计值）+ `eat_done`（完成）两枚新
  SFX kind；**登记先于调用字面量落盘**（audio-registry.test 扫描守门）。
- **文案**：toast「😋 吃掉 X，饥饿 +N」；金苹果保留「生命 +N」口径；advSpeak 咀嚼话术沿用。
- **普通食物进食后不再直接回 HP**（P4：食物回饥饿，饥饿回血）。

**验收判据**
- [ ] 单测（hunger-core eatPolicy）：正常食物入账与 sat 钳制；饱腹拒吃（canEat=false）；
      heal 食物饱腹例外；腐肉 sick 概率（注入 rnd 断言两分支）；体验馆 bypassFull 豁免。
- [ ] 单测（adventure-mode）：长按时长、取消零消耗、完成扣件、金苹果直回双账本。
- [ ] 走查：长按面包 1.6 秒完成、半途松手不扣件；满条拒吃；金苹果满条照吃且回血。

### 3.7 HUD 行为面（P7）

- **半格粒度**：10 格条，每 1 点饥饿 = 半格（research §1/§8）；渲染形态（像素图标格 / DOM
  格子）从 UI 稿。
- **饱和归零抖动**：sat ≤0 时饥饿条周期性抖动（节拍实现期可调）——饱和度的唯一可见信号。
- **恒显**（D17）：满值不隐藏（MC 口径，与气泡条「气满藏条」有意不同）；镇内视觉档位归
  UI 稿（饥饿在镇内照常运作，不因安静模式停摆）。
- 喂点：`advBubbles.update` / `advArmorBar.update` 邻位（HUD 条逐帧喂先例位，
  adventure.js:5821-5822）。
- T-H03 先落**临时 HUD 文本行**（`🍗 饥饿: N / 20`，advHudLines 生命行邻位）保 tracer 可见；
  T-H05 正式条落成后移除（UI 稿另有裁定除外）。

**验收判据**
- [ ] 单测（契约，假 doc 注入 mkArmorBar 先例）：半格渲染（奇数值半格态）；sat=0 抖动态；
      dispose 收口。
- [ ] 走查：19/20 显示九格半；掉条全程半格步进；归零后条抖。

### 3.8 模式范围与体验馆（P1）

- **只挂探险**：饥饿 tick / 入账 / 门控 / HUD 全部在 adventure 模式装配（update 喂序插点见
  §5.4）；mode-registry 零改动。
- **维度不门禁**：下界 / 副本 / 城镇照常运作（饿与回血不分场景；MC 同口径）。
- **暂停冻结**：主循环游玩段大门（main.js:383 `locked || touchPlaying`）不喂 dt 即整段冻结
  ——与 fluids / 昼夜同口径。
- **体验馆**（D10）：`advProfileDefault` 增 `hunger: true`（新现行行为锚点）；
  showroom dev 政策（js/modes/showroom.js:64 showroomProfile）增 `hunger: false`——
  tick / 入账 / 门控 / HUD 整段跳过；进食饱腹豁免（bypassFull）；三值无后续循环。
  dev 篡改 payload **不加饥饿键**（decode 缺省兜底 20/5/0，armor null 先例同款）。
- **其余模式零波及**：voxel 缝缺省恒真；config 新表无消费方即零行为；boot 冒烟 + 各模式
  既有测试全绿为证。

**验收判据**
- [ ] 单测：profile hunger=false 时 tick 零意图、门控不注册；showroom 进食 bypassFull。
- [ ] 回归：建造 / 竞技场 / 训练营 / 坦克模式测试与 boot 冒烟全绿（零行为变化的机器证据）。

## 4. 数值表

### 4.1 HUNGER 参数表（config.js，插 CAMPFIRE 之后 TANK 之前——CAMPFIRE「键先行」先例）

| 键 | 值 | 含义 | 来源 |
|---|---|---|---|
| max | 20 | 饥饿值上限 | research §1 |
| initHunger | 20 | 初始 / 重生饥饿 | research §1 |
| initSat | 5 | 初始 / 重生饱和 | research §1 |
| initExh | 0 | 初始 / 重生耗竭 | research §1 |
| exhMax | 4.0 | 耗竭结算阈值（减 4 保溢出） | research §1（D1 口径） |
| regenMin | 18 | 自然回血饥饿门槛 | research §3（D2 单判据） |
| regenBeatS | 4 | 自然回血节拍（秒） | research §3 |
| regenHp | 1 | 自然回血每拍 HP | research §3 |
| regenExh | 6.0 | 自然回血每 HP 耗竭 | research §2 表 |
| fastBeatS | 0.5 | 快速回血节拍（秒） | research §3（D3） |
| fastSatCost | 1.5 | 快速回血每 HP 饱和消耗 | research §3（D3） |
| starveBeatS | 4 | 饿伤节拍（秒） | research §4 |
| starveHp | 1 | 饿伤每拍 HP | research §4 |
| starveFloorHp | 10 | 饿伤停止下限（简单难度） | research §4（P3） |
| sprintMin | 7 | 疾跑门槛（hunger ≥ 此值；= >6） | research §5 |
| eatS | 1.6 | 进食长按时长（秒） | research §6 |
| sickExh | 3.0 | 腐肉恶心折算耗竭总量 | research §2 表（D6） |
| runExh | 0.1 | 疾跑每米 | research §2 表 |
| swimExh | 0.01 | 游泳每米 | research §2 表 |
| jumpExh | 0.05 | 每次跳跃 | research §2 表 |
| sprintJumpExh | 0.2 | 疾跑中每次跳跃 | research §2 表 |
| attackExh | 0.1 | 每次近战命中 | research §2 表 |
| hurtExh | 0.1 | 每次受击（过甲） | research §2 表（D7 口径） |
| breakExh | 0.005 | 每格玩家破坏 | research §2 表 |

> 数值实现期可调不判需求变更；**规则形状**（三值模型 / 结算序 / 阈值语义 / 节拍制 /
> 简单难度下限 / 长按形状）钉死，形状改动判需求变更回 PO。
> 金苹果 heal=10 与腐肉 sick 概率 0.8 在 ITEMS 行内（§4.3），heal 为简化设计值（D5）、
> sick 概率为正典值（research §7 参照值行）。

### 4.2 耗竭触发表（动作 × 采样点）

| 动作 | 耗竭 | 采样点 | 备注 |
|---|---|---|---|
| 疾跑 | 0.1/米 | 引擎米表 sprintM | 疾跑速度生效帧的实际水平位移 |
| 游泳 | 0.01/米 | 引擎米表 swimM | swim 态位移；蹚水（贴地浅水）不计 |
| 跳跃 | 0.05/次 | 引擎米表 jumps | Space 边沿与 autoJump 各计一次 |
| 疾跑中跳跃 | 0.2/次 | 引擎米表 sprintJumps | 起跳时刻疾跑态 |
| 近战命中 | 0.1/次 | advMelee onHit 回调（adventure.js:1089） | 投掷物命中不计（D7） |
| 受击（过甲） | 0.1/次 | advHitPlayer（adventure.js:1192） | 环境伤漏斗不计（D7） |
| 破坏方块 | 0.005/格 | 破坏结算成功处 | 级联连带方块不计（D8） |
| 自然回血 | 6.0/HP | 核心节拍内部 | 3.3 |
| 摔落 / 溺水 / 岩浆 / 烫伤 / 饿伤 | 0 | — | 正典「不可被盔甲防护」分界（D7） |
| 行走 / 潜行 / 滑翔 / 飞行 | 0 | — | 正典 1.11+ 与 D11 外推 |

### 4.3 食物营养表（ITEMS 行改造——food 语义=饥饿恢复点数，新增 sat 字段）

| 物品 | food | sat | 特殊字段 | 来源 |
|---|---|---|---|---|
| apple 苹果 | 4 | 2.4 | — | research §7 正典 |
| bread 面包 | 5 | 6 | — | research §7 正典 |
| golden_apple 金苹果 | 4 | 9.6 | heal: 10（一次性直回 HP；兼饱腹例外） | §7 正典 + heal 设计值（D5） |
| rotten_flesh 腐肉 | 4 | 0.8 | sick: 0.8（概率 → +HUNGER.sickExh） | §7 参照值行 + D6 |
| raw_beef 生牛肉 | 3 | 1.8 | — | research §7 正典（§7.1 逐页核验） |
| raw_porkchop 生猪排 | 3 | 1.8 | — | research §7 正典（§7.1 逐页核验） |
| raw_chicken 生鸡肉 | 2 | 1.2 | — | research §7 正典（§7.1 逐页核验） |
| raw_mutton 生羊肉 | 2 | 1.2 | — | research §7 正典（§7.1 逐页核验） |
| cooked_beef 牛排 | 8 | 12.8 | — | research §7 正典 |
| cooked_porkchop 熟猪排 | 8 | 12.8 | — | research §7 正典 |
| cooked_chicken 熟鸡肉 | 6 | 7.2 | — | research §7 正典 |
| cooked_mutton 熟羊肉 | 6 | 9.6 | — | research §7 正典（§7.1 逐页核验） |

核验注记（2026-11-29 追票，research §7.1）：D4 曾按公式推导（sat = food × 档位系数 × 2，生肉取
低档 0.3、熟羊肉取好档 0.8——food 沿现行 items 表值「生不如熟」档位保留）并标†「待补取证」；
追票已按 Food 页原表 + 条目页信息框 + 条目页正文三层交叉核对，五行 sat 值与叠加公式复核全部
吻合——**推导值即正典值，†「待补取证」标记退役**。唯一页面瑕疵：Raw_Porkchop 页正文「0.6」
与同页信息框/Food 页 1.8 矛盾，一律取 1.8（research §7.1 口径）。数值差异修正不判需求变更
（数值微调口径）。

- **字段口径**：`food` = 饥饿恢复点数（正数；`full` 旗标退役删除——「吃了回满血」语义废止）；
  `sat` = 饱和度恢复点数；`heal` = 一次性直回 HP（存在即享饱腹例外，现仅金苹果）；
  `sick` = 腐肉恶心概率。
- 进食入账公式：hunger' = min(20, hunger + food)；sat' = min(sat + 食物 sat, hunger')。

## 5. 缝与装配

### 5.1 hunger-core 纯核心（js/hunger-core.js，T-H01）

- 层：**应用层纯核心**（D16，campfire-fx-core 先例）——零 THREE · 零 DOM · 零墙钟（dt 注入）·
  随机注入（rnd，缺省回落 Math.random——RandCore mkRand 同款缺省口径）；`-core` 契约：
  必配同名单测 + strict 首行 + `====` 五要素头注释 + CJS 导出守卫。
- interface（草案，实现可微调形状、不得减语义）：

```text
HungerCore = {
  mkState()            → {hunger:20, sat:5, exh:0, regenAcc:0, fastAcc:0, starveAcc:0}
  reset(st)            → 三值与节拍累加器回 20/5/0（重生口径）
  accrue(st, acts, H)  → 耗竭入账（acts={sprintM,swimM,jumps,sprintJumps,attacks,hurts,breaks,extra}；
                          入账后内部跑 settle 循环；纯函数）
  settle(st, H)        → exh≥H.exhMax 循环：exh−4（保溢出）→ sat>0? sat−1 : hunger−1 → 钳 sat≤hunger
  tick(st, dt, H, ctx{hp,maxHp})
                       → {regen, fast, starve} 纯数据意图（HP 结算归模式层；回血耗竭在内部入账；
                          饿伤下限用 ctx.hp 判定）
  canSprint(st)        → st.hunger >= H.sprintMin
  eatPolicy(st, item, opts{rnd, bypassFull})
                       → {canEat, hunger, sat, heal, sickExh}（饱腹禁食/heal 例外/sick 掷骰）
  norm(v, lo, hi)      → 档归一钳域（decode 用；hunger 取整、sat/exh 千分位）
}
```

- 参数全注入（fluid-core 纪律：core 不直读 config）；模式层从 `HUNGER` 表读值喂入。

### 5.2 config HUNGER 表（T-H01，键先行）

§4.1 全表一次落位（CAMPFIRE L146-153 先例——本票仅部分键有消费者，其余先行落位防漂移；
数值注释引 research 节号）。

### 5.3 voxel.js 引擎缝（T-H02）

- **疾跑政策缝**：顶层 `let sprintPolicy = null` + 意图入口 `setSprintPolicy(fn|null)`
  （setGliderEquipped 同款：模式层唯一写面，cleanup 置 null 复位）。physics 疾跑判定
  （js/voxel.js:310）改：

```text
wantSprint = (keys['ShiftLeft']||keys['ShiftRight']||touchSprint) && (sprintPolicy ? sprintPolicy() : true)
spd0 = wantSprint ? PLAYER.sprint : PLAYER.speed
```

- **动作米表**：physics 内累计 `sprintM / swimM / jumps / sprintJumps`（引擎中性计量词，
  零玩法字样）；`takePlayerMeters()` 清零式读数（读即清，模式每帧消费）。
  flyMode 分支（L294-300）与滑翔分支不累计（D11）；autoJump 起跳计入 jumps。
- 玩家段头注释可写白名单（js/voxel.js:196-213）扩登记：新绑定写面=physics 自身 +
  setSprintPolicy 意图入口；玩家状态缝设计文档（docs/player-state-seam-design.md）
  同步更新归 T-H06。
- 缺省恒真 = 其余模式物理行为逐字等价；test/voxel.test.js vm 垫片（let 桥接 getter 先例）
  增 `setSprintPolicy` / `takePlayerMeters` 桥接面。

### 5.4 探险接线（T-H03/T-H04，js/modes/adventure.js）

- **账本**：`ADV.player` 扩三值（hunger/sat/exh——hp 镜像账本同容器）+ 会话节拍累加器
  state 对象（HungerCore.mkState；init 换装、不进档——档只存三值）。
- **update 喂点**：`advHungerTick(dt)`（消费米表→accrue→tick→结算意图）插在环境伤事件
  结算段之后、advBubbles.update 之前（adventure.js:5801-5821 之间——「扣血走 advEnvHurt」
  同拍同观感）；HUD 条喂点插 advBubbles/advArmorBar 邻位（L5821-5822）。
- **门控装配**：init 注册 `setSprintPolicy(() => HungerCore.canSprint(账本) && !advEating)`
  （T-H04 扩 eating 判定），cleanup 置 null。
- **耗竭事件点**：takePlayerMeters（update 内）；advHitPlayer 受击；advMelee onHit 命中
  （adventure.js:1089）；破坏结算成功处（PlaceKit breakBlock 消费侧）。
- **死亡重置**：advPlayerDied 两路径（inPlace L1811-1818 / home L1820-1839）均 reset
  三值 + beat 累加器。
- **政策缝**：`advProfileDefault`（adventure.js:570）增 `hunger: true`；
  showroomProfile（js/modes/showroom.js:64）增 `hunger: false`。
- **进食状态机**（T-H04）：按住起步 / 进度 / 取消 / 完成（advTryEat 改造 + 进度驱动
  advEatTick；桌面 advMouseHeld 按住轨道 adventure.js:3614、触屏 mkHoldMine 起止驱动缝）。

### 5.5 装载序与文件账

- index.html 新增 `<script src="js/hunger-core.js" defer>`——**先于 js/modes/adventure.js**
  （建议紧随 js/campfire-fx-core.js，index.html:401 邻域；-core 家族相邻、消费方在后）；
  boot 冒烟自动覆盖（新文件不同步行即探不到——文件计数双向守门）。
- 新文件仅 1 枚（js/hunger-core.js）；js/mode-kit.js 若加 mkHungerBar（T-H05，
  bubblebar/armorbar 家族——全模式加载按需使用零影响）；其余全为既有文件改行。
- GLOSSARY 计数测试随 T-H06 落词条同步。

## 6. 存档（P6）

- **三键**：`hunger`（整数 0–20）/ `sat`（千分位量化）/ `exh`（千分位量化，D12）。
- **四点先例**（hp 键同式，js/modes/adventure.js）：
  1. payload（L361-375）：增 `hunger: ADV.player.hunger, sat: …, exh: …`；
  2. defaults（L247-261）：`hunger: null, sat: null, exh: null`（无档路径 decode 归一——
     两条路径都成立纪律）；
  3. encode（L265-281）：typeof number 三问 + 量化（hunger 取整、sat/exh 千分位），否则 null；
  4. decode（L282-300）：typeof number + 钳域（hunger [0,20] 取整；sat [0,20] 且 ≤ hunger；
     exh [0,4)）→ **老档缺键回落 20/5/0**（hp:null 兜底同款）。
- init 读档：hp 灌账同位（adventure.js:5628-5629 邻域）三值灌 ADV.player + mkState 节拍清零。
- **重生 / 新档**：reset 20/5/0（§3.1）；死亡即时 flush 现行口径顺带覆盖三值。
- **体验馆**：篡改 payload（showroomWorldPayload，js/showroom-core.js:408-421）**不加键**
  （decode 缺省兜底，armor:null 先例；campfires:[] 同位注释可对照）。
- **落盘时机**：复用现行（5s 节流 tick / 死亡 / 回家 / pagehide——零新增）。
- **建造模式零波及**：payload 分叉是刻意设计（build 档只 scene+edits，GLOSSARY「世界改动日志」）。

**验收判据**
- [ ] 单测：存档往返（三值原样回）、老档缺键 20/5/0、坏值钳域、sat ≤ hunger 不变式、
      量化往返误差 ≤0.0005。
- [ ] 走查：掉一半条关页重进原样；死亡后重进满条。

## 7. 与 MC 差异登记表（附录 B，conventions §1.12 移植伴生机制清单）

> 伴生机制清点（§1.12 纪律）：饱和度 ✅移植 · 耗竭 ✅移植 · 自然回血 ✅移植 · 饿伤 ✅移植
> （简单档）。下表为已登记差异：

| # | 差异项 | MC 正典 | 本项目口径 | 依据 |
|---|---|---|---|---|
| 1 | 难度档 | 四档（和平/简单/普通/困难） | 固定简单档饿伤；其余档不做 | P3 |
| 2 | 和平模式 | 饥饿不耗、恒 20 | 不做（无难度切换面） | P3 |
| 3 | 满饥饿快速回血口径 | 两处 wiki 口径并置（§3/§10 张力） | Saturation boost 口径（0.5s/1HP/−1.5sat，不加耗竭） | D3（PO 派单数值组） |
| 4 | 普通回血判据 | 「≥18 或饱和非零」与「≤17 停」并置 | ≥18 单判据 | D2 |
| 5 | 耗竭结算表述 | 「清零」vs「减 4」两表述 | 减 4 保溢出 | D1 |
| 6 | 饥饿（状态效果）系统 | Hunger I/III 等持续效果 | 无状态效果系统；腐肉折算一次性 +3.0 耗竭 | D6 |
| 7 | 金苹果效果 | 生命恢复 II 5s + 伤害吸收 I 2min | heal 10 一次性直回；吸收不移植 | D5 |
| 8 | 生肉数值 | 生牛肉/猪排 3/1.8、生鸡/羊 2/1.2 | 同值——research §7.1 追票逐页核验为正典（D4 推导口径退役） | D4 + research §7.1 |
| 9 | 熟羊肉数值 | 6/9.6 | 同值——research §7.1 追票逐页核验为正典（D4 推导口径退役） | D4 + research §7.1 |
| 10 | 投掷物命中耗竭 | 页面未细分 | 不计（近战口径） | D7 |
| 11 | 级联连带方块 | 无对应（无级联机制） | 不计入破坏耗竭 | D8 |
| 12 | 滑翔 / 飞行耗竭 | 无此形态 | 零耗竭 | D11 |
| 13 | 饱腹例外食物清单 | 紫颂果/金苹果/附魔金苹果/蜂蜜瓶/谜之炖菜 | 仅金苹果（库内唯一例外食物） | 事实底座 |
| 14 | 特例进食时长 | 干海带 0.8s/蜂蜜瓶 2s/蛋糕方块 | 无此食物，不做 | 事实底座 |
| 15 | 进食动画 | 第一人称手持朝嘴动画 | 不做（观感，UI 稿若要另立票） | 范围裁剪 |
| 16 | 进食音效 | entity.generic.eat（每口）+ burp | eat_bite/eat_done 两枚合成（每口节拍 0.4s 为设计值） | P2 简化 |
| 17 | maxHp | 20 | 30（既有）；饥饿域独立刻度不换算 | 事实底座 |
| 18 | gamerule naturalRegeneration | 可关 | 恒开 | 范围裁剪 |
| 19 | 存档数值精度 | 全精度浮点 | sat/exh 千分位量化 | D12 |
| 20 | 回家 / 睡觉 | 无回家机制；睡觉不重置 | 同（不重置；死亡重置兜底） | D15 |
| 21 | 体验馆 | 创造模式随时可吃 | hunger 政策关闭 + 饱腹豁免（类比创造） | P1/D10 |
| 22 | HUD 位置/图标 | 快捷栏上方右侧与血条镜像 | 归 UI 稿（本项目无像素血条 HUD 参照系） | P7 |

## 8. 验收

- [ ] §3.1–§3.8 各块验收判据全过（单测 + 走查）。
- [ ] `npm test` 全绿（含 test/conventions.test.js 规范守门、boot 冒烟、audio-registry 扫描、
      各模式回归）；`npm run lint` 零错误。
- [ ] `node server.js` 手工走查 §1 验收锚全链（掉条→失疾跑→饿伤 10HP 停→进食回条回血→
      存档往返→死亡重置）。
- [ ] 零波及验证：建造 / 竞技场 / 训练营 / 坦克 / 数学岛行为无变化（既有测试 + 抽查走查）。
- [ ] T-H06 收尾：GLOSSARY 词条 + ADR 0029/0030 落册 + 文档登记 + 全量回归终跑。

## 9. 红线登记

1. **数值唯一权威** = research；spec §4 是唯一数值落点；实现不得凭记忆引入新数值
   （推导值必须带 † 标记与规则）。
2. **引擎零玩法词**：voxel.js 缝的命名与语义均为引擎语汇（疾跑政策 / 动作计量）；
   引擎不知道饥饿 / 进食 / 任何玩法。
3. **食物字段语义改写是已拍板的不可逆决策**（P4）→ ADR 0029（T-H06 落册）；
   `full` 旗标退役删除，不留双语义过渡。
4. **波及面**：除 js/hunger-core.js（新）、js/modes/adventure.js、js/modes/showroom.js
   （政策一行）、js/adventure-core.js（advEatPolicy 退役）、js/items-core.js、js/voxel.js（缝）、
   js/config.js、js/audio-registry.js、js/mode-kit.js（HUD 件）、css/style.css（HUD 样式）、
   index.html（script 行）与 test/ 对应件外**零改动**；mode-registry 零改动。
5. **暂停冻结**：饥饿 tick 不喂即停（fluids / 昼夜同口径，不开墙钟）。
6. **饱和度上限不变式**：sat ≤ hunger 恒成立（结算 / 进食 / 读档三处钳）。
7. **音频登记先于调用**：eat_bite/eat_done 先入 SFX_KINDS 再落字面量（守门扫描序，
   campfire-tickets 守门口径同款）。
8. **测试改源须 spec 背书红先行**：items-core.test 旧 food 断言 / advEatPolicy 断言随语义
   变更改写，先红后绿；不得绿后偷改（tdd 线纪律）。
9. **确定性**：hunger-core 零墙钟零裸随机（dt/rnd 注入）；同输入序同输出。
10. **体验馆口径经政策缝**：不做第二实现（U2 正路；advProfileDefault 是还原锚点，
    更新值=新现行行为的锚点更新）。

## 10. 拆票路标（与 tickets.md 对照，无漂移）

| 票 | 标题 | blocked-by | 红先行 |
|---|---|---|---|
| T-H01 | hunger-core 纯核心 + HUNGER 参数表 + 同名红测 | — | ✅ tdd |
| T-H02 | 引擎缝：疾跑政策缝 + 动作米表（voxel.js） | T-H01* | ✅ tdd |
| T-H03 | 探险接线：三值账本 + tick + 回血饿伤 + 门控 + 存档 + 临时 HUD 行 | T-H01, T-H02 | ✅ tdd |
| T-H04 | 食物语义 + 进食长按交互 + 音效（金苹果/腐肉/饱腹） | T-H03 | ✅ tdd |
| T-H05 | HUD 饥饿条（视觉票，设计输入 ui-designer） | T-H03 + UI 稿落盘 | 契约红可选 |
| T-H06 | 文档收尾：GLOSSARY + ADR 0029/0030 + 全量回归 | T-H01–T-H05 | — |

\* T-H02 物理上不依赖 T-H01（纯引擎缝、互不引用），但排在其后开工（先有核心红测基线再动
共享引擎文件，回归树更干净）；如需并行，经派令方确认后解除此边。
