# R7 · 探险模式 II：生存与物品系统 — 需求提炼（草稿 v0.1）

> **状态**：从旧项目（main `4fa622d`）提炼的**现有需求基线**，不是新项目的最终需求——PO 后续会修改与优化。
> **提炼日期**：2026-12-02 · **提炼人**：req-r7-adv-items · **领域编号**：R7
> **审计修订**：aud-r7，2026-12-02——抽查 27 条 FR（✅25/⚠️2/❌0）+ 重点核实 6 项（❌1：item-model-overhaul 实已于 7b6c5d5 合入 main，Q1/§9 订正），修正 12 处，新增 0 条，移动 0 条（§6），调级 6 条（028/033/034/045/051/056 Core→Important，Core 46→40/58）。
> **口径**：见 [../README.md](../README.md) §提炼原则；模板见 [_TEMPLATE.md](_TEMPLATE.md)。

## 0. 领域一句话

为探险模式提供完整的"生存—物品"闭环：孩子通过挖掘/击杀/采集获得物品，装进可扩容的背包，用摆放台按图案合成、用熔炉烧炼，穿盔甲扛伤害、吃东西管饥饿、种田养畜采资源（资源还能缓慢自愈），一切物品与数值都有 MC 正典锚点并按"零惩罚、加倍宽容"儿童折算。服务探险模式（体验馆同缝开放）；旧项目里这是覆盖 10+ 模块、全表 83 条配方、~130 注册物品的最大玩法子系统。

## 1. 玩家可见行为需求（FR）

### 1a. 物品与背包（容量/堆叠/整理/丢弃/大宝箱/共享背包接口）

| ID | 需求陈述（玩家行为层面，可验证） | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R7-FR-001 | 孩子获得的每件物品都进入统一背包：基础 27 槽（9 快捷栏直显 + 18 主格）；可堆叠物 64/堆、工具/盔甲等不可堆叠件各占一格且带耐久 | Core | `docs/item-crafting-design.md §2/D10`；GLOSSARY「背包核心」 | 堆叠两档 64/1（MC 的 16 档不移植） |
| R7-FR-002 | 背包支持一次性扩容：合成「大背包」（2 线+6 皮革）使用后 +6 主格至 33；已顶格再使用礼貌拒绝且不消耗；扩容状态随存档形状自然持久 | Important | `docs/bag-and-drop-design.md §2`；ADR 0002 | 一次性门禁：未扩容时配方才可见 |
| R7-FR-003 | 点选搬运：背包格/摆放格/炉槽/箱槽之间点一下整摞移动，同物并堆、异种对调，无拖拽；耐久件搬运不重铸满耐久 | Core | `crafting-grid-design.md §5`；`bag-and-drop-design.md §1.2`；GLOSSARY「背包核心」moveSlot | 6 岁零拖拽拍板② |
| R7-FR-004 | 一键整理：面板「🧹」同项合并排序 | Important | `item-crafting-design.md D10` | |
| R7-FR-005 | 丢弃：面板开「🗑 丢弃」态（钮点亮+背包格红边），点格=整摞朝面朝方向抛在地上；扔出后**站着不动不会吸回手里**（玩家离开过拾取圈才解锁拾取） | Important | `bag-and-drop-design.md §1` | 整摞语义（无单件丢弃）；防秒吸 holdFar 是成败点 |
| R7-FR-006 | 丢弃件与满包余量件地上存留 10 分钟；退场景/重进/退出模式时地上未捡回的丢弃件**原样收回背包**（装不下的留地上）——物品永不蒸发 | Core | `bag-and-drop-design.md §1.3` | 零损失红线；掉落物不持久化=「离开时自动捡回」 |
| R7-FR-007 | 掉落物实体：落地弹跳一次→贴地浮动→2.5 格内真空吸附飞向玩家→0.6 格收集；挖落/怪落件 3 分钟到期静默消失；背包满=拒收停在地上稍后再试 | Core | `item-crafting-design.md D6`；GLOSSARY「掉落物实体库」 | 收集回调 (itemId, n, dur?) 耐久随件原样带回 |
| R7-FR-008 | 大宝箱：8 木板合成、放置后走近 4 格打开；**全局唯一账户**（所有箱子同一份存储）；挖掉箱子内容保留不丢 | Core | ADR 0007；GLOSSARY「大宝箱」 | 存档键 adventure_chest_save |
| R7-FR-009 | 大宝箱两轨容量：材料阶梯 9→18（8 圆石）→27（4 铁锭）+ 每放一个箱子 +9 格不设上限；挖箱即缩，超容存量留档不丢不可见、容量回来自然可见 | Important | ADR 0007；GLOSSARY「大宝箱」；`js/adventure-core.js:4101-4126`（ADV_CHEST_TIERS/advChestCapacity） | 现存箱数从世界账本现算、不持久化 |
| R7-FR-010 | 共享背包接口：`inventory_save` 是全游戏唯一背包存档键，跨模式共享（专注训练营产出→探险消费），未来消费方必须经此壳不得自开键 | Core | ADR 0002；GLOSSARY「背包壳」 | |
| R7-FR-011 | 面板结构（背包面板）：三页签 背包(18 主格+9 快捷镜像)｜装备(仅装备缝提供)｜造物(摆放台+配方卡)；每次打开落背包页；起手跨页保留（背包页起手→造物页入格） | Important | `equipment-design.md §9.1` | |

### 1b. 合成（配方书/摆放台/两步制/隐藏配方）

| ID | 需求陈述 | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R7-FR-012 | 孩子打开背包面板即见配方书卡片（产物大图标+材料小图×数量+站点徽标），**加配方=加一行纯数据，不改代码**；配方全表 83 条随版本增长 | Core | `item-crafting-design.md D3/D8`；`craft-core.test.js`「83 条」；GLOSSARY「合成核心」 | 数据表驱动是需求 |
| R7-FR-013 | MC 本家摆放玩法：背包面板自带 2×2 随身摆放格（hand 级配方）；走近工作台 4 格解锁 3×3 摆放台（table 级）；材料按配方图案摆入，摆对产出槽亮起、点产出槽合成 | Core | `crafting-grid-design.md §1/§2` | 图案认知训练贴合注意力训练使命 |
| R7-FR-014 | 配方匹配全正典：图案可在格内平移、水平镜像自动重试、无序配方多重集恰好相等、候选材料（煤/木炭）任选；图案外多余物品不匹配 | Core | `crafting-grid-design.md §4`；GLOSSARY「合成核心」matchGrid | |
| R7-FR-015 | 点配方卡=一键把背包材料自动摆进格子（缺的空着）；重复点卡=再备一套（连做备料）；关面板格内材料退回背包、放不下转掉落物 | Core | `crafting-grid-design.md §2 拍板③/§5` | BE 口径，非 JE 预览轮换 |
| R7-FR-016 | 防误合两步制：摆错图案不产出（确认钮退役）；点卡一键摆入；产出槽单击合成一发、长按 0.4s 连做 0.3s/发 | Core | `crafting-grid-design.md §2/§5` | |
| R7-FR-017 | 配方卡排序与灰显：刚做过且仍可造→置顶、可制造→次档、缺料→沉尾；灰卡（缺料/站点未解锁）可点、读提示+「现在还做不了哦」 | Important | `crafting-grid-design.md §5.1`；GLOSSARY「物品提示」 | |
| R7-FR-018 | 工具/可耗损物不进摆放格（UI 拒绝+「工具不用放进格子哦」）；工具永不被重铸满耐久（宝箱取物/丢弃捡回同一红线） | Core | `crafting-grid-design.md §4`；`bag-and-drop-design.md §1.1` | |
| R7-FR-019 | 隐藏配方记账解锁：面包=首收小麦、骨粉=首杀骷髅、弓=首杀蜘蛛；解锁本身是教学时刻（音+TTS+toast 一次播报）；大背包配方以「未扩容」为解锁门 | Important | `farm-and-recipe-design.md D2`；`bag-and-drop-design.md §2.2` | 体验馆全开 |
| R7-FR-020 | 站点解锁是 MC 式放置：工作台/熔炉必须放置进世界且走近 4 格才解锁高级配方/烧炼；**隔墙不算数**（站点到人眼间有实心不透明方块即不解锁，玻璃/开门可透过） | Core | `item-crafting-design.md D8`（拍板④）；「走近 4 格」LOS 修复 2026-10-28 | |

### 1c. 熔炉（烧炼/燃料/产物）

| ID | 需求陈述 | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R7-FR-021 | 熔炉三槽烧炼：可烧物（矿石→锭、圆石→石头、沙→玻璃、原木→木炭、生肉→熟肉等）按固定时长逐件产出；烧炼中可关面板走人 | Core | `item-crafting-design.md D8`；`furnace-design.md §4.6` | |
| R7-FR-022 | **每炉独立 + 炉态随世界档持久化**：多个熔炉各烧各的互不串扰；重进世界**继续烧**；挖掉/TNT 掀掉熔炉=三笔内容全额退包（满包余量转掉落物）；退出模式只存不退料 | Core | `furnace-design.md §1`（拍板①） | 旧「退出全额退料」已退役 |
| R7-FR-023 | 燃料按件计费不预扣不空烧：断火暂停不倒退；燃料热值照搬 MC（煤/木炭 8 件、木质 1.5、木棍 0.5、树苗 0.5、烈焰棒 12）；自动放料走最省燃料序 | Core | `furnace-design.md §5`；GLOSSARY「合成核心」FUEL | |
| R7-FR-024 | 手动放料双轨：面板常驻背包区，点背包格整摞路由（可烧→料槽、燃料→燃料槽、两性物优先当料烧；异种=整摞对调、不可入炉原样放回 dim 灰显）；产物即点即收，开关面板自动收取 | Core | `furnace-design.md` 交互优化注记 | 路由在 FurnaceKit，两模式零分叉 |
| R7-FR-025 | 点燃观感：燃烧中的炉顶有世界火焰（脉动 Sprite）+ 面板火焰燃料余量条（当前这件燃料还剩几分之几）；无料有热不算烧 | Important | `furnace-design.md §2`（拍板③） | 不换方块 id（防存档膨胀） |
| R7-FR-026 | 铁粒闭环：1 铁锭→9 铁粒（正典），9 铁粒→1 铁锭回炉（台级），灯笼=8 铁粒+火把 | Important | `crafting-grid-design.md §2 拍板⑤`；`farm-and-recipe-design.md D1` | |

### 1d. 饥饿与营养（三值/耗竭/回血饿伤/疾跑门槛/食物营养表）

| ID | 需求陈述 | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R7-FR-027 | MC 三值饥饿模型：饥饿值 0–20（HUD 半格粒度）+ 隐藏饱和度（恒≤饥饿）+ 耗竭度；动作产生耗竭，≥4.0 即刻结算：先扣饱和、sat 尽改扣饥饿（减 4 保溢出）；初始/重生/死亡重置 20/5/0 | Core | `hunger-spec.md §3.1/§4.1`；GLOSSARY「饥饿核心」 | |
| R7-FR-028 | 耗竭来源：疾跑 0.1/米、游泳 0.01/米、跳跃 0.05/次、疾跑跳 0.2/次、近战命中 0.1、受击（过甲后）0.1、破坏方块 0.005/格、自然回血 6.0/HP；**行走/潜行/滑翔/飞行/环境伤/投掷物命中零耗竭** | Important | `hunger-spec.md §4.2`；`js/config.js:266-272` HUNGER 表 | 耗竭来源的"有/无"归 FR-027 模型 Core；具体速率是数值口径（§2） |
| R7-FR-029 | 回血归饥饿：hunger≥18 每 4s +1HP；hunger 满（20）且 sat>0 时快速回血每 0.5s +1HP 耗 sat−1.5；普通食物吃完不再直接回 HP（食物回饥饿、饥饿回血） | Core | `hunger-spec.md §3.3`；ADR 0029 | maxHp=30，与饥饿域独立刻度 |
| R7-FR-030 | 饿伤（简单难度）：hunger=0 每 4s −1HP，**HP≤10 停止**（饿不死）；饿伤无视盔甲；首次 hunger≤6 会话级一次性温和提醒 | Core | `hunger-spec.md §3.4` | |
| R7-FR-031 | 疾跑门槛：hunger≥7 才能疾跑，≤6 立即失去（进行中即断）、回到 7 自动恢复；进食期间疾跑暂停；其余模式不受影响 | Core | `hunger-spec.md §3.5`；ADR 0030 | |
| R7-FR-032 | 进食交互：手持食物按住 1.6 秒完成（桌面左右键/触屏按住同口径）；期间可移动；松开/换槽/开面板/滑翔中/死亡→取消零消耗；饱腹（20）拒吃（带 heal 的食物例外随时可吃）；触屏轻点不再立即进食 | Core | `hunger-spec.md §3.6`；GLOSSARY「营养语义」 | |
| R7-FR-033 | 食物营养语义：`food`=饥饿恢复点数、`sat`=饱和恢复点数、金苹果附加一次性直回 10HP、腐肉按概率折算一次性耗竭；12 种食物数值对齐 MC 正典（生肉回得少、熟肉回得多） | Important | ADR 0029；`hunger-spec.md §4.3`；GLOSSARY「营养语义」 | 语义换轨（food≠回血）归 FR-029 Core；营养表数值归 §2 |
| R7-FR-034 | HUD 饥饿条+心条：10 格鸡腿条（每点=半格，与心条镜像朝屏幕中线排空）；sat≤0 整条 ±1px 抖动（饱和唯一可见信号）；hunger≤6 亮度脉冲；恒显不隐藏；暂停即冻结 | Important | `hunger-spec.md §3.7`；GLOSSARY「饥饿条心条」；`docs/design/hunger-ui-spec.md` | 饥饿"可见"归 FR-035 Core 范围；抖动/脉冲是观感细节 |
| R7-FR-035 | 范围与政策：饥饿只挂探险（维度不门禁，下界/副本/小镇照常）；体验馆 hunger 政策关闭+饱腹豁免；其余模式物理行为逐字不变 | Core | `hunger-spec.md §3.8`；ADR 0030 | |

### 1e. 装备与盔甲（六材质/工具阶/耐久磨损/纸娃娃）

| ID | 需求陈述 | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R7-FR-036 | 盔甲六材质×四件套=24 件（皮革/锁链/铁/金/钻石/下界合金；海龟壳不做）；锁链甲可用铁粒按正典图案合成；下界合金装备唯一来路=钻石件+合金锭台级升级（不做锻造台） | Core | `equipment-design.md §0 D1/D4/D5` | |
| R7-FR-037 | 工具全六阶：镐/斧/剑/锹 × 木/石/铁/钻/金/下界合金；金=快而脆教学对比（speed 12、dur 80）；下界合金 tier5；锄不物品化（空手=锄两步正典） | Core | `equipment-design.md §0 D2/D3、§3`；`item-crafting-design.md D9` | |
| R7-FR-038 | 正典减伤公式逐字照搬 + 击退抗性（下界合金 0.1/件）；探险受击三链（近战/自爆/骷髅箭）收口单一漏斗：先折伤、后磨损 | Core | `equipment-design.md §0 D7/D10、§6` | 环境伤害（溺水/岩浆）不减伤 |
| R7-FR-039 | 耐久磨损：工具破坏方块/命中−1、盔甲战斗命中−1/件；归零消失+TTS 安抚（「镐子累了！我们再做一个更棒的！」零惩罚）；工具耐久≈MC×2 宽容；<25% 语音提醒一次 | Core | `item-crafting-design.md D4/D9`；`equipment-design.md D9` | |
| R7-FR-040 | 穿脱交互：手持盔甲件点背包格=一键穿上（旧件带耐久回包、满包拒绝不消耗）；HUD 装备条五槽点槽=脱下；装备页纸娃娃 3D 定格预览（不旋转、worn 变化按需重画一帧）+四槽+盔甲点合计 | Core | `equipment-design.md §5/§9.3/§9.5`；GLOSSARY「纸娃娃预览」「穿戴几何 overlay」 | |
| R7-FR-041 | 造型还原：盔甲图标/手持薄片/穿戴层三路观感按正典语言像素自绘（穿戴层与图标两套色板不混用）；盔甲 overlay=面具前脸+甲袖+护腿+靴，进镇/装备页与玩家身上同一几何权威 | Important | `equipment-design.md §4/§9.4`；GLOSSARY「穿戴几何 overlay」 | |
| R7-FR-042 | 装备态归探险档：穿戴五槽随探险存档持久；死亡不掉装备（零惩罚）；建造/竞技场不接入 | Core | `equipment-design.md D11、§7` | |

### 1f. 滑翔翼物品面（装备槽/配方/触发取消契约引用 R8）

| ID | 需求陈述 | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R7-FR-043 | 滑翔翼是装备栏专属第五槽（与盔甲四件互不排斥、全身可同穿）；无消耗永久使用——任何代码路径不得扣减其耐久，「翼坏了」不存在，装备页该槽永不渲染耐久条 | Core | ADR 0013；GLOSSARY「滑翔翼」；ADR 0012 红线；`js/items-core.js:238`（pts 0/dur 1 占位）；`js/equipment-core.js:29` EQUIP_SLOTS | **与 R8b-FR-020 同事实**——综合时以 R8b 为权威，本行只保物品注册面 |
| R7-FR-044 | 获取仅合成：工作台级 3×3，金锭×4+线×2+皮革×2，镜像对称图案（正摆与镜像皆中）；零新材料引入；首次合成推进任务链尾小庆祝 | Core | ADR 0015；GLOSSARY「合成核心」；`js/craft-core.js:264-265` | 「中期可得重要过绝对负重」原则；配方条目归本域 RECIPES 全表（FR-012），行为面同 R8b-FR-020 |
| R7-FR-045 | 「已装备」的可见信号=HUD 装备条第五槽+装备页槽位像素图标+ItemHint 话术；背上翼**只在滑翔时可见**（装备未滑翔/纸娃娃/任意非滑翔态零翼）——这是对零惩罚哲学的显式例外 | Important | `docs/design/glider-ui-spec.md §3/§4/§6`；ADR 0014 | 滑翔行为触发/取消契约、**无翼高坠伤害（≈3 格内无伤、之后每格 1 血）**、翼可见时机均归 R8（R8b-FR-027/031/032），本域只交付物品/装备/话术面 |

### 1g. 提示与教学（item hint）

| ID | 需求陈述 | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R7-FR-046 | 「点到什么读什么」：快捷栏点选/数字键/滚轮、背包/熔炉/宝箱面板格子点击、灰配方卡点击——全部出文字气泡（3.2s 淡出）+ TTS 语音（名字+'，'+一句儿童说明） | Core | `item-hint-design.md §3`；GLOSSARY「物品提示」 | 主通道语音、文字辅助（零文字依赖使命） |
| R7-FR-047 | 话术口径：说明 ≤16 字口径（质量门禁用例实际上限 24 字）只讲"是什么/干什么用"，不念数值；工具按阶位×品类成句（镐讲能挖到什么）；**物品全覆盖质量门禁**——ITEMS 每键必有提示，新增物品忘写即测试红 | Core | `item-hint-design.md §4/§6`；`test/item-hint-registry.test.js:28-35` | 名字唯一权威在 ITEMS/BLOCKS，话术表只补说明；设计稿 :61 写 ≤16、:88 与测试执法 ≤24，审计核出 |
| R7-FR-048 | 安静面：拾取自动换槽、模式进场初始选中、一键整理不播报（防刷屏）；不做 hover 提示；气泡与 toast 两条通道互不抢占 | Important | `item-hint-design.md §3/§7` | |

### 1h. 农场/牧场/生态恢复

| ID | 需求陈述 | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R7-FR-049 | 农田锄头两步正典：空手点草地/泥土→耕地，手持种子播种→麦苗 4 阶段 20s/阶生长；骨粉使用=确定性 +1 阶段；成熟收割得小麦+种子；播种/生长/催熟/锄地全部记账、重放即重建 | Core | `farm-and-recipe-design.md D3`；`item-crafting-design.md D7` | 锄头非物品、耕地不需水、收割手撕即可（有意差异） |
| R7-FR-050 | 牧场：草原确定性散布 2 群 10 只被动动物（牛/羊/猪/鸡）；不反击不索敌，受击逃窜、玩家贴近让开；击杀走「收获」口径（不算击杀任务）；手持剪刀右键=剪毛不伤羊（1~3 团羊毛，隔一个游戏日长回，剪过的羊死亡不掉羊毛） | Core | `furnace-design.md §4`；GLOSSARY「牧场」 | 不重生——恢复走繁育通道（保护动物的隐性教育） |
| R7-FR-051 | 动物掉落接熟食链：牛→生牛肉+皮革、猪→生猪排、鸡→生鸡肉+羽毛、羊→羊毛+生羊肉；四种生肉可烧成熟肉；羊毛=可放置方块；皮革/羽毛登记为收集品不硬造出口 | Important | `furnace-design.md §4.5/4.6`；`farm-and-recipe-design.md D4`；`js/mob-registry.js:217` MOB_DROPS | 掉落表数据驱动归 FR-057 Core；本行是具体映射 |
| R7-FR-052 | 生态恢复三通道（绝不动玩家建筑）：①树位分钟级自主恢复（home 图橡树位凋零后 180±60s 长回，占位预检拒绝式——被建筑挡住重挂再试）；②矿位跨天回填（建场期白名单+开采日期账，只回填空气位，被占销账=玩家改建永久优先）；③牧场自动繁育（同种成年邻近+5min 冷却+上限 16 双闸门；幼崽半体型、当次 10 分钟长大、**长大前免伤**） | Core | `eco-recovery-design.md §0–§3/§5`；ADR 0006 | 树/矿自主再生是对正典的刻意扩展（儿童零枯竭），安全语义照抄正典两层不变量 |

### 1i. 挖掘硬度与掉落表

| ID | 需求陈述 | 优先级 | 来源 | 备注 |
|---|---|---|---|---|
| R7-FR-053 | 挖掘按住蓄力：进度环+手持物挥动+方块抖动；中途换目标/松手进度清零（换工具不清进度）；到点碎块特效+掉落 | Core | `item-crafting-design.md D4`；`mining-hardness-design.md D4` | |
| R7-FR-054 | JE 正交硬度口径：工具**品类对**即吃速度乘数（等级不看）；只有"品类对且等级够"才决定 ×1.5/×5 系数与掉落；徒手泥土 0.75s/原木 3s；木镐挖铁矿 breakTime 纯函数值 7.5s/drops:false（`craft-core.js:614-627`）——**玩家实际看到的是 FR-055 的"挖不动"**，7.5s 只是公式正交性的证明值 | Core | `mining-hardness-design.md D1/附录A`；`js/craft-core.js:598-627` | 修正「挖什么都要好久」根因 |
| R7-FR-055 | tier 不足=挖不动就是真挖不动：蓄力不起进度、方块原地不动、TTS「需要更硬的镐子哦」（2026-11-04 用户票，原「只碎不掉」废止）；徒手挖石 7.5s 不掉=「先做镐」教学锚点保留 | Core | GLOSSARY「合成核心」breakTime；`item-crafting-design.md §3.4` | |
| R7-FR-056 | 儿童裁剪：耗时封顶 8s、下限 0.15s；悬空/水下减速不建模；剑对一切方块无加成；玻璃徒手掉自身 | Important | `mining-hardness-design.md D4/附录B`；`js/craft-core.js:621` | 钳值是数值口径（§2）；"tier 不足真挖不动"归 FR-055 Core |
| R7-FR-057 | 掉落表数据驱动：方块 drop 三元组 [itemId, 保底, 概率]、怪掉 [保底, 50%+1, rare 独立掷]；引用的物品 id ⊆ ITEMS（防改表漏注册质量门禁）；树叶剪刀专属掉落（剪树叶得树叶方块） | Core | `item-crafting-design.md §3.3/3.4`；GLOSSARY「掉落物实体库」；`mining-hardness-design.md D2` | MC 66%×0-2→保底 1（空手零挫败） |
| R7-FR-058 | TNT 可回收：短按点燃（现状行为）、按住 ≥0.25s 蓄力挖走掉 TNT 物品；爆炸掉落率 70%（MC 30% 儿童加倍）、爆炸不伤玩家 | Important | `mining-hardness-design.md D3`；GLOSSARY「探险模式」 | |

## 2. 规则与数值（需要保留的设计口径）

**饥饿（数值权威=docs/mc-hunger-research.md，落点=hunger-spec §4）**
- 三值初始/重生 20/5/0；结算阈值 4.0（减 4 保溢出）；回血门槛 ≥18、节拍 4s、每 HP 耗竭 6.0；快速回血 0.5s/−1.5 sat；饿伤 4s/1HP、下限 HP10；疾跑门槛 7（>6）；进食 1.6s；腐肉 sick 0.8→exh+3.0；金苹果 heal 10。sat/exh 存档千分位量化、旧档缺键回落 20/5/0。
- 食物营养表（food/sat，正典）：苹果 4/2.4 · 面包 5/6 · 金苹果 4/9.6+heal · 腐肉 4/0.8+sick0.8 · 生牛/猪 3/1.8 · 生鸡/羊 2/1.2 · 牛排/熟猪排 8/12.8 · 熟鸡 6/7.2 · 熟羊 6/9.6（hunger-spec §4.3；旧值面包 8→5/6、金苹果 30+full→4/9.6/heal 是 ADR 0029 语义换轨）。

**盔甲/工具（数值权威=docs/mc-equipment-research.md，落点=equipment-design §3）**
- 盔甲 pts（头/胸/腿/靴）：皮 1/3/2/1（计 7）· 链 2/5/4/1（12）· 铁 2/6/5/2（15）· 金 2/5/3/1（11）· 钻 3/8/6/3（20，韧 2）· 下界 3/8/6/3（20，韧 3，kb0.1）；dur≈正典×2（皮帽 110…下界靴 962）。
- 工具：耐久 木120/石260/铁500/钻1500（≈MC×2）· 金 80/下界 2000；speed 木2/石4/铁6/钻8/金12/下界9；tier 手0/木1/石2/铁3/钻4/下界5；剑 dmg 木7…钻13、金7/下界15；空手 3。
- 减伤公式与击退抗性照 minecraft.wiki 正典逐字（equipment-design D7/D10）。

**硬度/挖掘（权威=docs/minecraft-mining-hardness-research.md，落点=mining-hardness-design）**
- t = hard × (canHarvest?1.5:5)/speedMult，钳 [0.15, 8]s；代表性值：泥土 0.5/原木 2.0/石 1.5/铁矿 3.0/树叶 0.2；矿石掉落门槛 煤→木镐、铁→石镐、金钻→铁镐、远古残骸→钻镐。
- 燃料：煤/木炭 8 件、木质 1.5、棍 0.5、树苗 0.5、烈焰棒 12；烧炼 2.5s/件（MC 10s 儿童缩短）。

**掉落/采集/生态**
- 树叶概率：树苗 12%/苹果 4%/木棍 8%（MC ×2~8）；草丛种子 50%；TNT 爆炸掉落 70%；矿物四深度带（煤 y12-20→钻 y0-5，确定性矿脉）；小麦 4 阶×20s、成熟收 1 小麦+1~2 种子。
- 生态：树 180±60s 回、重试 90s；繁育冷却 300s、上限 16、幼崽 0.55 体型、600s 长大；矿位当日不回填（跨天）。

**背包/宝箱/丢弃**
- 背包 27/33（+6 一次性）；大宝箱材料阶梯 9/18/27+每箱 9 不封顶；挖落 3min/丢弃 10min 存留；拾取 0.6 收集/2.5 吸附；快满提醒阈值=容量−3。

## 3. 反馈与观感需求

- 过程性表扬话术（合成「木板做好啦！你真会想办法！」夸努力不夸聪明）；工具坏=安抚不惩罚；动物击杀观感用「收获」不用「击杀」（`item-crafting-design.md D4/D8`、`furnace-design.md §4.5`）。
- 零文字依赖：物品认知走 TTS 语音+图标气泡；HUD 条 img+空 alt 零文字、无数值 N/20 文本；页面签/分类页签全部图标式（`item-hint-design.md §1`、GLOSSARY「饥饿条心条」）。
- 全量像素自绘观感：物品图标=16×16 字符画像素工坊（emoji 仅占位/兜底）；方块贴图=程序生成图集；版权口径=风格参考 MC、贴图图标全自绘不内嵌官方素材（`item-crafting-design.md D13`）。
- 手持/穿戴四路观感一致：物品栏图标↔手持薄片同 art 键天然一致；方块手持带真实六面贴图（不是纯色砖）；第一人称手=裸臂+手持物，手永不插墙（`docs/design/item-model-overhaul-spec.md §0/§1`——**该专项已合并 main（7b6c5d5，2026-11-30）**，四路径口径在基线内；GLOSSARY「第一人称手持视图」）。
- 收集反馈：掉落物收集 TTS 计数 3s 合并播报防刷屏；背包满 toast；进食 eat_bite/eat_done 音效（`item-crafting-design.md D6`、`hunger-spec.md §3.6`）。
- 触屏适配：使用动作专用键随手持物自动出现/消失（边沿重声明）；丢弃/锄地/穿戴等动作均有触屏专用键；触控目标尺寸按 6 岁口径（GLOSSARY「使用动作注册表」）。

## 4. 持久化与进度

- 四份存档：`inventory_save`（唯一共享背包，slots 长度即容量 27/33，损坏回落空包）、`adventure_world_save`（edits+炉 Map+livestock+oreRegen+golems 等桶）、`adventure_quest_save`、`adventure_chest_save`（{size=材料基础格, slots}）（ADR 0002/0006/0007、`furnace-design.md §1.2`）。
- 装备/饥饿/宝箱键 decode 全部归一兜底：老档缺键→空穿戴/20-5-0/空账户，坏件逐条丢弃宁缺不脑补（equipment §7、hunger-spec §6、ADR 0007）。
- 生态账本前向兼容承诺（ADR 0006 不可逆点）：livestock 桶 {dead, bred, sheared} 多代档形收敛归一；oreRegen 坏值忽略。
- 落盘时机复用现行（5s 节流/死亡/回家/pagehide），不新增账本；体验馆 dev store 全内存零键字面量。

## 5. 非功能需求

- **注册表唯一权威红线**：ITEMS/RECIPES/SMELTS/FUEL/ITEM_HINTS/ITEM_USES/EQUIP_SLOTS/MOB_DROPS/BLOCKS 各有自己的单一权威文件；加物品/配方/方块=加一行纯数据；配方的"数据表驱动、加配方不改代码"是需求本身。质量门禁用例交叉引用（掉落表⊆ITEMS、提示全键覆盖、使用档稀疏表⊆ITEMS）。
- **分层红线**：引擎层纯核心（物品/背包/合成/装备/饥饿）零 THREE 零 DOM、有同名单测；儿童话术/政策归应用层；引擎不知玩法（voxel.js 只有疾跑政策缝+动作米表两个中性缝，ADR 0030）。
- **确定性**：矿脉/树位/牧场清单/散布全部种子化（同 seed 同终态）；饥饿核心零墙钟零裸随机（dt/rnd 注入）；恢复/生长写入走幂等足迹记账，重放序=建场→改动→恢复。
- **性能**：配方卡长列表滚动不卡（iPad 口径）、纸娃娃预览不占持续帧、灰卡不逐卡栅格化——**需求是这三个结果**；旧底座手段（DOM 签名复用不重建 / content-visibility / 零 rAF 定格+惰性建渲染器+unmount 释放 / 灰版图标）属实现偶然（§6 右列，`crafting-grid-design.md §5.1`）。
- **儿童安全/零惩罚边界**：死亡不掉装备不掉背包、饥饿饿不死（HP10 停）、物品永不蒸发、幼崽免伤、满包只拒收不惩罚；唯一显式例外=无翼高坠伤害（ADR 0014，PO 记录在案）。

## 6. 「需求」vs「实现偶然」判别

| 真需求（应随迁到新底座） | 旧底座带来的实现偶然（不应束缚新底座） |
|---|---|
| 配方是数据表驱动，**加配方不改代码**；每配方有正典图案、站点归属、候选材料 | RECIPES 条目字段名（`out/shape/rows/any` 的 JS 形状）、`shapeCost` 派生计费的实现方式 |
| 配方匹配语义：平移+水平镜像+无序多重集+候选任选（换引擎仍成立） | matchGrid 的"每行逆序重试"算法实现、RECIPES 数组序兜底匹配序 |
| 面板三页签/摆放台/灰卡反馈、点到什么读什么（语音+气泡） | mode-kit 的 DOM 卡片签名复用（cardCache {el,sig}）、CSS 类名 `.mkp-*`、content-visibility 值 |
| 背包 27/33、堆叠 64/1、大宝箱全局账户两轨容量（玩家可感知） | 「容量即 slots.length 无第二套代码路径」的实现约定、inventory_save 存档 JSON 形状 |
| 三值饥饿模型/耗竭表/疾跑门槛/HP10 停、正典减伤公式、JE 正交硬度公式（数值规则） | `sprintPolicy`/`takePlayerMeters` 这两个缝的命名、hunger-core 八入口 interface、千分位量化实现 |
| 熔炉每炉独立+持久化+断火暂停不倒退、2.5s/件、燃料按件计费 | 炉态五元组 {input,fuel,out,heat,prog} 形状、Map+posKey 键法、`advSmeltStep` 纯函数拆法 |
| 工具≈MC×2 耐久、归零消失+安抚、剑握持正典观感、穿戴层/图标双色板分离 | mkToolDef/mkArmorDef 工厂、held-item 顶层零表依赖纪律、RZ=前倾角+45° 调参方法论 |
| 滑翔翼第五槽/永不磨损/金4线2革2配方/翼只在滑翔时可见 | `setGliderEquipped` 意图入口名、`glider` 三处同名的 JS 键约定 |
| 生态恢复「位置账本+拒绝式预检」两不变量、幼崽免伤、矿位跨天回填 | 计时 Map 不持久化重进重建、`advTreeSpots`/`advOreSpot` 函数名、场景键拼串格式 |
| 掉落掷骰语义（保底+50%+rare、0.6/2.5 拾取）在引擎侧单份 | drops.js 的 Sprite/canvas 渲染实现、iconOf 全局名解析（typeof 守卫） |

## 7. 开放问题 / 模糊点（给 PO）

| # | 问题 | 现状证据 | 建议 PO 决定的事 |
|---|---|---|---|
| Q1 | 道具建模专项（item-model-overhaul）**已合并 main**：`7b6c5d5 2026-11-30 22:31`（PO 拍板免走查直合，parents 5ebaef0+9f1541a，是基线 4fa622d 的祖先；分支名 `item-model-overhaul` 已删）。七票成果（P1 薄片兜底 art 化 49 件/thin·pane 路由/烈焰棒棒档/灯笼专形/P2 手持方块六面吃图集/玻璃半透/TNT art 立方/床贴图化）**在基线内**。遗留：spec 头部「不 merge 回 main」（`docs/design/item-model-overhaul-spec.md:3`）与 notes 行 5/76 为合并前口径，**文档过期** | `git log --all --grep=item-model-overhaul`；`git merge-base --is-ancestor 7b6c5d5 4fa622d`；`docs/design/item-model-overhaul-spec.md:3` | 四路径口径（§3 行 143）应作为需求基线随迁；是否修 spec/notes 过期头由 PO 定（本仓不动） |
| Q2 | 配方总数口径漂移：GLOSSARY「合成核心」写 77 条，craft-core 头注释与测试写 83 条（随身 13+工作台级 70） | GLOSSARY.md:216 vs craft-core.js 头注释/craft-core.test.js | 以代码实测 83 为准，GLOSSARY 待修订 |
| Q3 | 生肉四件与熟羊肉的 sat 值正典核验注记在 hunger-spec 已宣布"推导值即正典值、追票退役"，但 GLOSSARY「营养语义」仍写"待补取证" | hunger-spec §4.3 核验注记 vs GLOSSARY.md:334 | 文档口径二选一（数值本身一致） |
| Q4 | 滑翔翼视觉/音效/相机仍有咨询性未决项（音效建议、相机意见 U-01 未裁决）；滑翔行为触发/取消契约在 R8 域 | glider-ui-spec §7/§9 | 新底座是否采纳音效/相机建议 |
| Q5 | 掉落物/丢弃不持久化（退场自动收回）与 MC「重进还在」的差异是刻意拍板，但丢弃件装不下转普通掉落后按 10min 到期会真消失——边缘不一致 | bag-and-drop-design §1.3 | 退场时装不下的丢弃件是否也该给更长豁免 |
| Q6 | 剪刀速度/耐久是工程推定值（speed5/dur500 vs MC 15/238），mining-hardness-design 明示"改数值无收益"但数值本身非正典 | mining-hardness-design D2 | 接受推定值或回正典 |
| Q7 | 生态恢复"矿位当日不回填（跨天）"依赖日期账本——跨天判定以真实日历为准；新底座若离线/改时钟的口径未定 | eco-recovery-design §3 | 「今日」定义与作弊时钟容忍度 |
| Q8 | 隐藏配方集已从 3 条（bread/bone_meal/bow）扩展到含 bag_upgrade 门禁、campfire 公开登记在案（测试源码扫描质量门禁）；隐藏集合是否随新内容继续增长无原则性口径 | craft-core.test.js「篝火配方公开登记在案」；farm-and-recipe D2 | PO 定"什么该隐藏、什么该常显"原则 |

## 8. 覆盖清单（诚实标注）

| 来源 | 读取程度 | 说明 |
|---|---|---|
| `docs/item-crafting-design.md` | 全文 | 一期物品/合成权威 |
| `docs/crafting-grid-design.md` | 全文 | 九宫格摆放权威 |
| `docs/furnace-design.md` | 全文 | 多炉/点燃/金苹果/牧场权威 |
| `docs/farm-and-recipe-design.md` | 全文 | 农田/解锁/配方补链权威 |
| `docs/bag-and-drop-design.md` | 全文 | 丢弃/扩容权威 |
| `docs/equipment-design.md`（39KB） | 全文（两段读） | 含 §9 三页签/纸娃娃/overlay 三轮改版全文 |
| `docs/item-hint-design.md` | 全文 | |
| `docs/eco-recovery-design.md` | 全文 | |
| `docs/mining-hardness-design.md` | 全文 | |
| `docs/hunger-spec.md`（41KB） | 结构+关键节 | §0 PO 摘要行未逐字读；§1–§10 全读 |
| `docs/item-crafting-plan.md` / `docs/furnace-plan.md` | 仅头部 | 已完工历史工件，权威在后继设计稿 |
| `docs/mc-hunger-research.md` | 仅结构（章节头） | 结论已被 hunger-spec 逐节引用消化 |
| `docs/mc-equipment-research.md` | 仅结构 | 数值表经 equipment-design §3 转载核对 |
| `docs/mc-mob-drops-research.md` | 仅头部 | 代位升格底座，正典值经 furnace-design/mob-registry 注释消化 |
| `docs/minecraft-mining-hardness-research.md` | 仅头部 | 公式/数值经 mining-hardness-design 转载 |
| `docs/minecraft-eco-recovery-research.md` | 仅头部+TL;DR | 三层不变量经 eco-recovery-design §0 转载 |
| `docs/design/hunger-ui-spec.md` | 仅结构（章节头） | 行为面经 hunger-spec §3.7+GLOSSARY「饥饿条心条」覆盖 |
| `docs/design/glider-ui-spec.md` | 仅结构（章节头） | 定稿结论经 GLOSSARY「滑翔翼」+ADR 0014/0015 覆盖 |
| `docs/design/item-model-overhaul-spec.md` | 头部+§0/§1 | 四路径口径与 P1/P2 诊断；**头部「不 merge 回 main」(:3) 已过期**——专项于 7b6c5d5 合入 main（见 Q1） |
| `docs/first-person-hand-design.md` | 仅结构（章节头） | 行为经 GLOSSARY「第一人称手持视图」覆盖 |
| `held-sprite-tuning-playbook.md` | 仅头部 | 调参方法论，属实现偶然 |
| `item-model-overhaul-notes.md` | 头部+诊断节 | P1/P2 问题清单 |
| ADR 0002/0006/0007/0013/0014/0015/0029/0030 | 全文（批量读） | 注：文件为 GBK 乱码读出，内容可辨、个别字符噪声 |
| GLOSSARY.md（231KB） | 按词条定位局部读 | 已读：背包核心/背包壳/装备核心/穿戴几何 overlay/纸娃娃预览/合成核心/掉落物实体库/物品核心/物品提示/使用动作注册表/手持物注册表/饥饿核心/疾跑政策缝/饥饿条心条/营养语义/玩家状态/熔炉装配 kit/大宝箱/牧场/生态恢复/放置链 kit/配对方块/第一人称手持视图/滑翔翼/探险模式/像素图标工坊 |
| `js/items-core.js` 等 15 个 js | 提炼时头注释（前 16 行）；审计补读 items-core :35-42/:179-238、craft-core :226-265/:598-627、hunger-core :43-67、equipment-core :29、drops :10-12/:79-80 | 分段注释仅 drops/backpack/place-kit 经词条间接覆盖；审计核出的数值锚已回填到各 FR 来源列 |
| `js/config.js` | grep 未命中 ITEMS/RECIPES；审计补读 :236-275、:439-442、:742-743 | **事实修正**：ITEMS 表在 `js/items-core.js:33`、RECIPES 在 `js/craft-core.js:55`；config.js 存 BLOCKS(:361)/MOB 参数**与 HUNGER 饥饿参数表(:248-273)**；方块硬度/门槛经审计抽查（煤 tier1·铁 tier2·金钻 tier3·远古 tier4） |
| test/item*/craft*/hunger*/equipment*/inventory*/drops*（8 文件） | 全部 test() 标题 | 未读测试体 |
| `js/modes/adventure.js` / `js/adventure-core.js` | 提炼时跳过；审计补读 adventure-core :3071、:4101-4126、:4194 | 大宝箱政策（ADV_CHEST_TIERS/advChestCapacity）、活畜上限 16、背包快满缓冲 3 在 adventure-core 直证；adventure.js 仍经 GLOSSARY 词条交叉覆盖 |

## 9. 给基线的摘要（≤15 行）

- **Core 需求清单**：`R7-FR-001/003/006/007/008/010` 统一背包+点选搬运+物品永不蒸发+掉落实体+大宝箱全局账户+共享存档键 · `012/013/014/015/016/018/020` 数据表驱动配方+正典摆放台+两步制+工具不入格+站点 LOS 解锁 · `021–024` 熔炉独立持久烧炼+燃料按件+双轨放料 · `027/029/030/031/032/035` MC 三值饥饿模型+回血归饥饿+饿伤 HP10 停+疾跑门槛 7+1.6s 进食+只挂探险 · `036–040/042` 六材质盔甲+六阶工具+正典减伤+耐久磨损+一键穿脱纸娃娃+装备归探险档 · `043/044` 滑翔翼第五槽永不磨损+金4线2革2配方（行为面同 R8b-FR-020）· `046/047` 点到什么读什么提示（全键质量门禁）· `049/050/052` 农田两步+牧场收获剪毛+生态三通道恢复 · `053/054/055/057` JE 正交硬度+tier 真挖不动+数据驱动掉落表。
- **最关键的 3 个数值口径**：三值饥饿 20/5/0、阈值 4.0、疾跑门槛 7、饿伤 HP≤10 停；工具耐久≈MC×2、盔甲 pts 正典逐字、减伤公式逐字照搬；breakTime=hard×(canHarvest?1.5:5)/speed 钳 [0.15,8]、tier 不足=挖不动。
- **本领域最大的 1 个开放问题**：~~item-model-overhaul 分支未合并回 main~~（审计订正：**已合入 7b6c5d5**，四路径口径在基线内，只剩 spec/notes 过期头待 PO 定——Q1）；其次是配方总数 77 vs 83 的文档漂移（Q2）与提示字数 16 vs 24 的设计稿/测试漂移（FR-047）。
