# Minecraft（Java 版）饥饿系统正典机制取证报告

> **调研说明**
> - 调研日期：2026-11-29。全部机制数值来自第一手权威来源 **Minecraft Wiki**（[minecraft.wiki](https://minecraft.wiki)，Weird Gloop 托管的社区权威 Wiki）的逐页抓取，未使用任何二手博客。
> - 中文镜像 [zh.minecraft.wiki 食物页](https://zh.minecraft.wiki/w/食物) 仅作辅证（食物营养价值公式与分级表、进食时长），凡引用处均已标注「中文镜像辅证」；其数值与英文页逐项交叉吻合。
> - 版本口径：抓取时 wiki 侧栏标注 Java 版最新稳定版为 **26.3**（开发版 26.4-snap-10、即将发布 26.4），基岩版最新 26.66；本文数值均为该口径下的「现行值」。现行 exhaustion 全表自 **Java 1.11（16w32a）** 定型，关键沿革在 §2 标注。
> - 本报告服务于本项目（6 岁儿童注意力训练体素游戏）「和我的世界一样的饥饿系统」的机制取证，**只交事实与数值，不做设计决策，不涉及任何代码改动**。

---

## 1. 三值体系：饥饿值 / 饱和度 / 耗竭度

（来源：[Food § Hunger / § Saturation / § Exhaustion – Minecraft Wiki](https://minecraft.wiki/w/Food)，`Hunger` 页重定向至此）

- **饥饿值（foodLevel）**：范围 **0–20 点**；HUD 以 **10 个鸡腿图标**显示，**每 1 点 = 半个鸡腿图标**（半格粒度），上限 20（§ Hunger）。
- 饥饿值决定三件事：是否自然回血、能否疾跑、是否进入饥饿伤害（§ Hunger）。
- **饱和度（foodSaturationLevel）**：隐藏值，**不以任何条形显示**；当饱和度归零时，饥饿条会**周期性抖动（shake/jitter）**——这是它唯一的可见信号（§ Saturation）。
- **耗竭度（foodExhaustionLevel）**：隐藏计数器，由玩家动作累加，决定饱和度/饥饿的消耗速度（§ Exhaustion、§ Internal variables）。
- **三值互动的精确顺序**（§ Exhaustion 原文口径）：
  - 耗竭度**先扣饱和度、后扣饥饿**（「Exhaustion first reduces saturation, and then reduces hunger」；饥饿值是「第二个被消耗的值」，排在饱和度之后）。
  - **耗竭度达到 4.0 时清零，并扣 1 点（半个鸡腿）饱和度；若饱和度已为 0，则改扣 1 点饥饿值。**（§ Exhaustion）
  - 同页 § Internal variables 的另一表述：「达到至少 4 时，总值减去 4，再从 `foodSaturationLevel` 减 1（若其为 0 则从 `foodLevel` 减 1）」——与「清零」写法的差异仅在单次动作跨过 4.0 时是否保留溢出（如回血一次 +6.0），两处原文均已并置，属信源内部表述差异，不作裁决。
- **饱和度上限规则**：饱和度**永远不超过当前饥饿值**，并随饥饿值同步下降；「在低饥饿时吃高饱和度食物会浪费饱和度」（§ Saturation）。
- **初始/重生值**：世界创建或**重生**时 `foodLevel` = 20、`foodSaturationLevel` = 5（上限恒等于 `foodLevel`）、`foodExhaustionLevel` = 0（§ Internal variables）。
- 和平难度：饥饿值不消耗，始终维持在最大值 20（§ Hunger）。

## 2. 耗竭度触发表（Java 版现行数值）

（来源：[Food § Exhaustion / § Energy-intensive actions – Minecraft Wiki](https://minecraft.wiki/w/Food#Exhaustion)）

现行全表（口径：抓取时反映 Java 26.3；自 1.11/16w32a 定型）：

| 动作 | 耗竭度增量 | 单位 |
| --- | --- | --- |
| 游泳 | 0.01 | 每米 |
| 疾跑 | 0.1 | 每米 |
| 跳跃 | 0.05 | 每次跳跃 |
| 疾跑中跳跃 | 0.2 | 每次跳跃 |
| 攻击实体（命中） | 0.1 | 每次命中 |
| 受到可被盔甲防护的伤害 | 0.1 | 每次独立受击 |
| 破坏方块 | 0.005 | 每方块 |
| 饥饿（状态效果） | 0.005 × 等级 | 每 tick |
| 自然回血（需 🍗×9 即饥饿 ≥18，且 gamerule `naturalRegeneration` = true） | 6.0 | 每回复 1HP |
| 生鸡肉/腐肉/尸壳攻击带来的饥饿效果（完整 30 秒 Hunger I，0.1/秒） | 3.0 | 全程 |
| 河豚的饥饿效果（完整 15 秒 Hunger III，0.3/秒） | 4.5 | 全程 |
| 持附魔「突刺（Lunge）」的长矛攻击 | 4.0 × 等级 | 每次突刺（无论是否命中） |
| 被推动（水流除外——水流计入游泳） | 无（表内标「-」） | — |
| 重生 | **无消耗条目**；文档化为重置值（饥饿 20 / 饱和 5 / 耗竭 0，见 §1） | — |

数值沿革（[Food § History](https://minecraft.wiki/w/Food#History)）：

- **1.11（16w32a）全表调降定型**：游泳 0.015→0.01/m、破坏方块 0.025→0.005、跳跃 0.2→0.05、疾跑跳 0.8→0.2、攻击与受伤 0.3→0.1、饥饿效果 0.5/s→0.1/s；**潜行与行走从此不再产生耗竭**；回血耗竭由 4.0/半心升至 **6.0/半心**。
- 疾跑跳跃的三段历史：1.3.1（12w18a）0.8→0.2；1.7.2（13w36a）0.2→0.8；1.11（16w32a）回到 0.2。
- 1.6.1（13w23a）起，自然回血才开始累积耗竭。

换算附记（由上表算术推导，非 wiki 原文）：纯疾跑 0.1/m → 每 40 米累积 4.0 耗竭 → **饱和度归零后每 40 米（约 7 秒）掉半格饥饿**；此数在 [Sprinting § Usage](https://minecraft.wiki/w/Sprinting#Usage) 有直接原文佐证。

## 3. 生命恢复规则

（来源：[Food § Natural regeneration / § Saturation boost / § Internal variables](https://minecraft.wiki/w/Food#Natural_regeneration)）

- **普通自然回血**：饥饿值 **≥18（🍗×9）** 或**饱和度非零**时，每 **4 秒（80 ticks）** 回复 **1HP**；先消耗饱和度、耗尽后消耗饥饿值；饥饿值降到 **17 及以下**时自然回血停止。（§ Natural regeneration；注意：同段先写「或饱和度非零」、后写「≤17 停止」，两句原文并置，内部口径存在张力，如实抄录不作裁决，见 §10）
- **快速回血（饱和度充沛时，Java 版限定）**：饥饿条**满格（20）**时激活——
  - § Saturation boost 口径：每 **0.5 秒（10 ticks）** 回 1HP、**消耗 1.5 点饱和度**；
  - § Internal variables 口径：满 20 时每 10 ticks 恢复 **（1/6 HP × 当前饱和度）**、上限 1HP。
  - 两段分别从「回复量」与「消耗量」描述同一机制；饱和度机制本体双版共有，**此快速回血仅 Java 版有**。
- **回血的耗竭代价**：自然回血每回复 1HP 加 6.0 耗竭（§2 表），且需 gamerule `naturalRegeneration` 为 true。
- 门槛由来：Beta 1.8 引入饥饿时即为「饥饿槽 90% 以上才回血」（= 18/20，[Food § History](https://minecraft.wiki/w/Food#History)）。
- 相关事实：饱和度（状态效果）每等级每 tick 恢复 1 饥饿 + 2 饱和（Java 版限定，仅蓝花/蒲公英谜之炖菜可获得）（§ Saturation effect）。
- 战斗实验支线（非正式版，仅备查）：Combat Test 5/6 曾试验「>7 即回血、进食时长 2 秒、任意饥饿可疾跑」等，均未进主线（[Food § Java Edition Combat Tests](https://minecraft.wiki/w/Food#Java_Edition_Combat_Tests)）。

## 4. 饥饿伤害（starvation）与难度分档

（来源：[Food § Starvation](https://minecraft.wiki/w/Food#Starvation)、[Difficulty § Peaceful/Easy/Normal/Hard](https://minecraft.wiki/w/Difficulty)）

- 饥饿值到 **0** 时开始受饥饿伤害：**每 4 秒（80 ticks）掉 1HP（半颗心）**。
- 饥饿伤害**无视盔甲与盔甲韧性、保护附魔、抗性效果**（抗性自 1.7.2/13w36a 起不再减免）。
- 难度分档的停止下限：

| 难度 | 饥饿伤害停止点 |
| --- | --- |
| 简单 Easy | 生命 **10HP（5 颗心）** 或以下时停止 |
| 普通 Normal | 生命 **1HP（半颗心）** 或以下时停止 |
| 困难 Hard | **无下限，可直接饿死** |

- **和平模式**：饥饿条**永不消耗**（维持 20）；若因切难度导致低于上限会**快速回复**；生命也随时间**快速回复**（仍可能被瞬间高伤害打死）（[Difficulty § Peaceful](https://minecraft.wiki/w/Difficulty#Peaceful)）。
- 困难页对 Hard 的原文措辞：「饥饿条消耗更快，耗尽后不仅造成伤害还会杀死玩家」（[Difficulty § Hard](https://minecraft.wiki/w/Difficulty#Hard)）。
- wiki 页脚引用的历史信源：jeb_ 2011-09-06 推文「简单掉到 5 心、普通 0.5 心、困难杀死」（Food 页参考 [2]）。

## 5. 疾跑门槛

（来源：[Food § Sprinting](https://minecraft.wiki/w/Food#Sprinting)、[Sprinting § Activating / § Usage](https://minecraft.wiki/w/Sprinting#Activating)）

- 饥饿值 **≤6（3 个整鸡腿）** 时**无法疾跑 / 失去疾跑**，直到饥饿值回到 **≥7**。
- 疾跑进行中饥饿掉到 6 及以下会**立即中断疾跑**（Sprinting § Usage）。
- 失明（Blindness）效果期间同样不能疾跑（Sprinting § Activating）。
- 疾跑性能：约 **5.612 m/s**（比行走 4.317 m/s 快约 30%）；疾跑跳跃平均 **7.127 m/s**；疾跑时视野轻微扩大（Sprinting § Usage）。
- 疾跑消耗：0.1 耗竭/米（§2）；饱和度归零后，饥饿以「每 40 米或 7 秒半格」的速度下降（Sprinting § Usage 原文）。

## 6. 进食交互

（来源：[Food § Eating / § Consumption time / § Eating while at full hunger / § Sounds](https://minecraft.wiki/w/Food#Eating)）

- **交互方式**：快捷栏选中食物后**按住使用键**进食；进食期间疾跑暂停（Java 1.14.2 起，[Sprinting § History](https://minecraft.wiki/w/Sprinting#History)）。
- **进食时长**：默认 **32 游戏刻 = 1.6 秒**；例外：干海带 16 刻（0.8 秒）、蜂蜜瓶 40 刻（2 秒）；蛋糕是方块，须放置后使用（§ Consumption time）。中文镜像同口径（「绝大多数食物的食用时长是 32 游戏刻（1.6 秒）」，[zh 食物 § 机制](https://zh.minecraft.wiki/w/食物)，辅证）。
  - ⚠ 口径说明：派单所写「1.61 秒」在当前英文与中文 wiki **均未查到**（两页全文均写 32 刻/1.6 秒）；32 刻精确等于 1.6 秒。按「未查到」如实登记（见 §10），数值以 32 刻为准。
- **进食条件**：生存模式下**饥饿满（20）时不能进食**，例外（任何时候都能吃）：紫颂果、金苹果、附魔金苹果、蜂蜜瓶、谜之炖菜（药水/水瓶/奶桶同理）；创造模式与基岩版和平难度下任何食物随时可吃（§ Eating while at full hunger）。中文镜像辅证补充：基岩版苹果满饥饿时也可吃（zh 食物 § 机制）。
- **音效（Java 版，§ Sounds）**：

| 时机 | 音效 ID | 音量 | 音调 | 衰减距离 |
| --- | --- | --- | --- | --- |
| 进食过程中（每口） | `entity.generic.eat` | 0.5 / 1.0 / 1.5 随机 | 0.8–1.2 | 16 |
| 进食完成（同事件另一档） | `entity.generic.eat` | 1.0 | 0.6–1.4 | 16 |
| 进食完成（饱嗝） | `entity.player.burp` | 0.5 | 0.9–1.0 | 16 |

  - 基岩版对应 ID：`random.eat`（0.5–1.1 / 0.8–1.2）、`random.burp`（0.5 / 0.9–1.0）。
  - 字幕键：`subtitles.entity.generic.eat`、`subtitles.entity.player.burp`；页面预告 26.4 起字幕文案改为「Something eats」。
  - 进食音效自 Java 1.0.0-RC1 引入（History）。
- **进食动画要点**：Java 版**第一人称**有进食动画（手持食物朝嘴边反复动作；1.8/14w30a 起「位置略高、偏左」调整，MC-273056）；**第三人称进食动画仅基岩版有**（Java 版对应缺陷 MC-77962，官方按「Invalid」关闭，即 Java 第三人称看不到进食动画）。进食动画自 Beta 1.8 引入（History）。

## 7. 常见食物数值表

（来源：[Food § Food hunger values / § Food saturation values](https://minecraft.wiki/w/Food#Food_hunger_values)；「营养价值」系数来自中文镜像 [zh 食物 § 营养价值](https://zh.minecraft.wiki/w/食物)，辅证）

| 食物 | 饥饿值恢复 | 饱和度恢复 | 营养价值（系数） | 备注 |
| --- | --- | --- | --- | --- |
| 面包 | 5 | 6 | 0.6 | |
| 苹果 | 4 | 2.4 | 0.3 | |
| 金苹果 | 4 | 9.6 | 1.2 | 附带生命恢复 II 5 秒 + 伤害吸收 I 2 分钟 |
| 熟猪排 | 8 | 12.8 | 0.8 | |
| 牛排（熟牛排） | 8 | 12.8 | 0.8 | |
| 熟鸡肉 | 6 | 7.2 | 0.6 | |
| 胡萝卜 | 3 | 3.6 | 0.6 | |
| 烤马铃薯 | 5 | 6 | 0.6 | |
| 西瓜片 | 2 | 1.2 | 0.3 | |
| 曲奇 | 2 | 0.4 | 0.1 | |
| 生猪排 | 3 | 1.8 | 0.3 | 2026-11-29 追票逐页核验（§7.1） |
| 生牛肉 | 3 | 1.8 | 0.3 | 同上 |
| 生鸡肉 | 2 | 1.2 | 0.3 | 同上 |
| 生羊肉 | 2 | 1.2 | 0.3 | 同上；官方名 mutton（羊排仅 NZ 别名） |
| 熟羊肉 | 6 | 9.6 | 0.8 | 同上 |

### 7.1 生熟肉饱和度追票核验（2026-11-29）

- 五项经 Food 页原表 + 条目页信息框 + 条目页正文三层交叉核对，公式（饥饿 × 系数 × 2）复核全部吻合，无出入。
- 唯一异常：Raw_Porkchop 页正文写「0.6 saturation」，与同页信息框及 Food 页 **1.8** 矛盾（0.6 = 系数×2 的单页编辑瑕疵）——**一律取 1.8**。
- 来源：https://minecraft.wiki/w/Raw_Porkchop 、https://minecraft.wiki/w/Raw_Beef 、https://minecraft.wiki/w/Raw_Chicken 、https://minecraft.wiki/w/Raw_Mutton 、https://minecraft.wiki/w/Cooked_Mutton 。

- **饱和度叠加公式**：「游戏没有直接定义食物的饱和度，而是先定义了食物的营养价值；**饱和度 = 饥饿值 × 营养价值 × 2**」（zh 食物 § 机制，中文镜像辅证；与英文页数值全部吻合，如面包 5×0.6×2=6、金苹果 4×1.2×2=9.6、曲奇 2×0.1×2=0.4）。
- 营养价值分级（zh 镜像 § 营养价值表，Java 版）：超自然 1.2（金苹果/附魔金苹果/金胡萝卜）、好 0.8（牛排/熟猪排/熟羊肉/熟鲑鱼）、普通 0.6（面包/胡萝卜/熟鸡肉/烤马铃薯等）、低 0.3（苹果/西瓜片等）、差 0.1（曲奇/蛋糕/蜂蜜瓶等）。
- **最大饱和度规则**：饱和度**不能超过当前饥饿值**；低饥饿时吃高饱和度食物会浪费饱和度，wiki 明言「趁饥饿值还高时吃在数学上更划算」（Food § Saturation）。
- 参照值（同表）：金胡萝卜 6/14.4（最高饱和度食物）、兔肉煲 10/12、腐肉 4/0.8（80% 概率附带 Hunger I 30 秒）。
- 附记：zh 镜像表另有「有效品质 = 饥饿值恢复 + 饱和度增加」一列（面包 11、熟猪排 20.8），可作为食物总收益的参考口径（zh 食物 § 食物列表注 1，辅证）。

## 8. HUD 呈现

（来源：[Food § Hunger / § Saturation](https://minecraft.wiki/w/Food#Hunger)）

- **位置**：饥饿条显示在**快捷栏上方、右侧**，与生命条**左右相对（镜像布局）**（原文：「displays above the hotbar on the right side, opposite of the health bar」）。
- **图标**：10 个鸡腿图标，**每点 = 半个图标**（半格渲染），最大 20。
- **低饥饿/状态效果的视觉反馈**（文档化的全部条目）：
  - 饱和度归零时，饥饿条**周期性抖动**（saturation = 0 的唯一可视化信号）；
  - 饥饿（状态效果）会把鸡腿图标**染成绿色**（中毒鸡腿图标，来源：尸壳攻击、河豚/腐肉/生鸡肉）；
  - 饥饿 ≤6 时疾跑失效（机制性预警，见 §5），饥饿条本身不变色、不额外变形。
- Java 1.11 起乘船/乘矿车时饥饿条同样可见（History）。

### 8.1 排空方向与半格规则（2026-11-29 追票核验）

（来源：[Health](https://minecraft.wiki/w/Health)、[Food § Hunger](https://minecraft.wiki/w/Food#Hunger)、[Heads-up display](https://minecraft.wiki/w/Heads-up_display)；方向证据取自两页图标序列写法与「opposite of the health bar」镜像陈述，页面无逐字散文直述，如实注明）

- **心条**：扣血**右端先空**，满心靠左堆积；半心居满心**右侧**（处排空端、朝屏幕中线）。
- **鸡腿条**：**左端先空**（空位在左、满鸡腿靠右）；半鸡腿居满鸡腿**左侧**——与心条互为镜像、双双朝屏幕中线排空。
- **半格规则**：每整图标 2 点、半图标 1 点；生命条按 1HP 向上取整渲染（不足整心以半心表达）。
- **抖动**：生命 ≤4HP（2 心）剧烈抖动（Health 页原文「begins to shake violently」）；饥饿条抖动 = 饱和度归零的唯一可视化信号（Food 页）。
- 满 20 与 ≥18 **无视觉差异**（仅图标数量与回血门槛，无高亮/变色）。

## 9. 儿童适配参考（仅列 MC 事实，不做取舍）

- **和平模式**：饥饿**永不消耗**且低于上限会快速回复；生命随时间快速回复；敌对生物不清场但全部无害化（仅末影龙保留攻击动作、无伤害）；TNT 不造成直接伤害；基岩版任何食物随时可吃，Java 版满饥饿时仅金苹果等例外可吃（[Difficulty § Peaceful](https://minecraft.wiki/w/Difficulty#Peaceful)）。
- **简单难度**：饥饿照常消耗，但饿到 0 也**只掉到 10HP（5 颗心）为止**；敌对生物伤害约为普通难度的 min(D, 0.5D+1)（常见敌对生物约 1–2HP）；洞穴蜘蛛/蜜蜂不施加中毒；僵尸不破门、不转化村民（[Difficulty § Easy](https://minecraft.wiki/w/Difficulty#Easy)）。
- **普通难度**：饥饿伤害停在 **1HP（半颗心）**，不会饿死。
- **困难难度**：可饿死；wiki 措辞「饥饿条消耗更快」。
- **机制自带的可感知信号**（事实层面）：饥饿 ≤6 失去疾跑；饱和度 0 时饥饿条抖动；≥18（90% 满条）才自然回血；饥饿伤害无视盔甲（无法用装备抵消）；进食需按住 1.6 秒（干海带 0.8 秒）。
- 各食物数值见 §7；饥饿/回血/伤害节奏见 §1–§4。

## 10. 未查到 / 口径冲突清单（红线自查）

- **「进食 1.61 秒」**：当前 en/zh wiki 均无此写法（均为 32 游戏刻 / 1.6 秒）——**未查到**（已查：Food 页全文、zh 食物页全文）。
- **「重生 exhaustion 消耗」**：耗竭触发表无重生条目；文档化的是重置值（饥饿 20 / 饱和 5 / 耗竭 0）——**未查到消耗值**（已查：§ Energy-intensive actions 表、§ Internal variables）。
- **回血条件**：「≥18 或饱和度非零」与同段「≤17 停止回血」两处原文并置，**信源内部口径张力**，不作裁决（§3）。
- **exhaustion 4.0 的两种原文表述**（「清零」vs「减 4」，§1），差异仅影响单次跨过 4.0 的溢出处理。
- 快速回血的「回复量」（内变量节）与「消耗量」（饱和度节）两种口径并列呈现（§3），未合并成单一公式。

## 11. 来源清单

### 11.1 Minecraft Wiki（minecraft.wiki，2026-11-29 抓取；页面侧栏口径：Java 最新 26.3 / 基岩 26.66）

| 主题 | URL |
| --- | --- |
| 食物总页（`Hunger` 重定向至此；刻度、回血、疾跑门槛、饥饿伤害、耗竭表、内部变量、音效、History） | https://minecraft.wiki/w/Food 、https://minecraft.wiki/w/Hunger |
| 难度（和平/简单/普通/困难各自的饥饿行为） | https://minecraft.wiki/w/Difficulty |
| 疾跑（门槛、速度、消耗、History） | https://minecraft.wiki/w/Sprinting |
| 生命/心条（图标序列、低血 ≤4HP 剧烈抖动）与 HUD 布局 | https://minecraft.wiki/w/Health 、https://minecraft.wiki/w/Heads-up_display |

### 11.2 中文镜像（辅证，2026-11-29 抓取）

| 主题 | URL |
| --- | --- |
| 食物（营养价值公式与分级表、进食时长、和平难度进食细则） | https://zh.minecraft.wiki/w/食物 |

> **数据核验提示**：文中全部机制数值逐条取自上述页面 2026-11-29 抓取内容；中文镜像仅用于营养价值公式/分级辅证，其数值与英文页逐项交叉吻合（面包 5/6、金苹果 4/9.6、曲奇 2/0.4 等）。标注「换算/附记」的条目为据原文数值的推导，非 wiki 原文；未查到与口径冲突项如实列于 §10，无任何编造数值。
