# MC 正典行为表 · 2/2 生存与物品（Java Edition 1.21.x）

> **复核**：2026-12-03 按 mc-canonical-verification.md 回写 13 条修正（见该报告修正汇总）；⚠️ 仍待核 3 条保留原置信标注。
> B2 · 来源 Minecraft Wiki（minecraft.wiki.fandom.com）。公式为伪代码。
> 置信标注：仅看搜索摘要未打开正文的条目标「中置信」。

## 1. 生命与伤害
| 数值/规则 | 值 | 来源 URL + 章节 | 备注 |
|---|---|---|---|
| 最大生命 | 20 HP（10 心） | https://minecraft.wiki/w/Player · "Health and hunger meters" | Bedrock 同 |
| 自然回复条件 | 饥饿 ≥ 18（×9）时每 4 s 回 1 HP | https://minecraft.wiki/w/Healing · "Natural regeneration" | 每次 +6 疲劳；gamerule naturalRegeneration 可关 |
| 饱和加速回复（JE 特有） | 饥饿 = 20 且有剩余饱和时，每 0.5 s 回 1 HP | https://minecraft.wiki/w/Player · "Health and hunger meters" | Bedrock 无此机制（饱和加速回复） |
| 饥饿伤害（饥饿=0） | 普通：扣至 1 HP 为止；简单：10 HP；困难：扣到 0（死亡） | https://minecraft.wiki/w/Hunger · "Starvation"（中置信） | 简单难度不致死 |
| 窒息 | 每秒 1 HP（卡头时持续扣） | https://minecraft.wiki/w/Damage · "Suffocation"（中置信） | |
| 岩浆/火 | 岩浆每 0.5 s **4 HP**（剩余燃烧时间设 300 tick，每刻在岩浆中重置）；着火每秒 1 HP〔复核修正 2026-12-03，来源：minewiki.pl 镜像 Lava L81，与 B1 §4.8 统一〕 | https://minecraft.wiki/w/Lava · "Lava and fire damage" | 坠落伤害见第 1 张表（world）；高（已复核） |
| 虚空 | 每秒 4 HP，在 y<世界底不可豁免 | https://minecraft.wiki/w/The_Void · "Void damage"（中置信） | |
| 死亡掉落 | 死亡时背包物品全掉（keepInventory 除外），本体消失 | https://minecraft.wiki/w/Death · "Death message / drops"（中置信） | 经验掉落按等级公式（第 6 节） |
| 重生 | 在床/重生锚/世界出生点重生，满血满饥饿（20/20） | https://minecraft.wiki/w/Player · "Respawning"（中置信） | 床爆炸仅 Bedrock/下界；重生锚 Bedrock 机制 |

**实现要点（给 Godot 实现者）**
- HP 用整数 20 起步；回复计时器 4 s（饥饿≥18）/ 0.5 s（满饥饿+有饱和，JE 规则）二选一切换。
- 疲劳是隐藏 float：回复血量也计疲劳（+6/HP），防"白吃回血"。
- 死亡→生成掉落物实体清单→清背包→按重生点重置 HP/饥饿/饱和=20/20/5。

## 2. 饥饿 / 饱和 / 疲劳

三值模型：`hunger`（可见 0–20）、`saturation`（隐藏，上限=当前 hunger）、`exhaustion`（隐藏累加器）。

| 数值/规则 | 值 | 来源 URL + 章节 | 备注 |
|---|---|---|---|
| 饥饿上限 / 初始 | 20；出生时饱和度初始 5 | https://minecraft.wiki/w/Hunger · "Hunger and saturation" | saturation ≤ hunger |
| 疲劳结算 | `if exhaustion >= 4: exhaustion -= 4; saturation 先扣 1，saturation=0 时 hunger 扣 1` | https://minecraft.wiki/w/Hunger · "Exhaustion level increase" | |
| 疾跑 | +0.1 / 米 | https://minecraft.wiki/w/Hunger · "Exhaustion level increase" | |
| 跳跃 | +0.05；疾跑跳 +0.2 | https://minecraft.wiki/w/Hunger · "Exhaustion level increase" | |
| 普通走路 | 0 | https://minecraft.wiki/w/Hunger · "Exhaustion level increase" | |
| 挖掘方块 | +0.005（有掉落物）；破坏无掉落 0 | https://minecraft.wiki/w/Hunger · "Exhaustion level increase" | |
| 攻击实体 | +0.1 | https://minecraft.wiki/w/Hunger · "Exhaustion level increase" | |
| 游泳 | +0.01 / 米 | https://minecraft.wiki/w/Hunger · "Exhaustion level increase" | |
| 回 1 HP 自然回复 | +6.0 | https://minecraft.wiki/w/Healing · "Natural regeneration" | |
| 进食 | **+0（进食不增加疲劳；wiki 疲劳表无此项，疑与饥饿效果 0.005/tick 混淆）**〔复核修正 2026-12-03，来源：minewiki.pl 镜像 Hunger § Exhaustion〕 | https://minecraft.wiki/w/Hunger · "Exhaustion level increase" | 高（已复核） |
| 饥饿=0 效果 | 无法疾跑；普通难度最终扣血至 1 HP | https://minecraft.wiki/w/Hunger · "Starvation"（中置信） | 饥饿≤6 无法疾跑 |

**实现要点（给 Godot 实现者）**
- 只需三个 float + 一段结算函数；饱和"先扣"顺序写死：exhaustion≥4 → 扣 saturation → 再扣 hunger。
- 饱和度上限动态钳制 `saturation = min(saturation, hunger)`。
- 疾跑按"移动距离×0.1"累加而非按时间。

## 3. 食物表

| 食物 | 饥饿 | 饱和度 | 进食时长 | 来源 URL + 章节 | 备注 |
|---|---|---|---|---|---|
| 通用 | — | — | 1.61 s（32 tick） | https://minecraft.wiki/w/Food · "Usage / Eating" | 进食期间大幅减速 |
| 苹果 | 4 | 2.4 | | https://minecraft.wiki/w/Apple · "Food"（中置信） | 橡树树叶 0.5% 掉落 |
| 面包 | 5 | 6.0 | | https://minecraft.wiki/w/Bread · "Food"（中置信） | 3 小麦合成 |
| 烤马铃薯 | 5 | 6.0 | | https://minecraft.wiki/w/Baked_Potato · "Food"（中置信） | |
| 熟猪排 / 牛排 | 8 | 12.8 | | https://minecraft.wiki/w/Cooked_Porkchop · "Food"（中置信） | 第一天肉链路核心 |
| 熟鸡 | 6 | 7.2 | | https://minecraft.wiki/w/Cooked_Chicken · "Food"（中置信） | |
| 生猪排 / 生牛 | 3 | 1.8 | | https://minecraft.wiki/w/Raw_Beef · "Food"（中置信） | 生鸡 2/1.2 |
| 腐肉 | 4 | 0.8 | | https://minecraft.wiki/w/Rotten_Flesh · "Food"（中置信） | 80% 饥饿效果 |
| 金胡萝卜 | 6 | 14.4 | | https://minecraft.wiki/w/Golden_Carrot · "Food"（中置信） | 饱和比最高 |

进食规则：按住使用键 1.61 s 完成吃；中途松手/切换物品即取消且不返还；进食时移动速度骤降。

**实现要点（给 Godot 实现者）**
- 食物表用 JSON：`{hunger, saturation}`，饱和结算按第 2 节公式。
- 吃 = 按住右键 32 tick 计时 + 移速乘 **0.2**（使用物品期间不能起疾跑）〔复核修正 2026-12-03，来源：代码 LocalPlayer.aiStep 使用物品时输入 ×0.2（社区源码共识，报告 §2 第 13 条）〕，任何输入变更取消。
- 第一个游戏日推荐投放：苹果（树叶）+ 面包（小麦）+ 熟肉（熔炉）三条链路。

## 4. 物品栏与 UI 布局

| 数值/规则 | 值 | 来源 URL + 章节 | 备注 |
|---|---|---|---|
| 玩家物品栏 | 27 主格 + 9 快捷栏 = 36 格 | https://minecraft.wiki/w/Inventory · "Survival inventory"（中置信） | 另有 4 盔甲 + 1 副手 |
| 堆叠上限 | 常规 64；工具/武器/盔甲 1；雪球/蛋/画/标志 16 | https://minecraft.wiki/w/Stacking · "Stackable items"（中置信） | |
| 右键持物拖动 | 按住右键平均分配到多个格子 | https://minecraft.wiki/w/Inventory · "Item distribution"（中置信） | |
| 双击 | 集中同类物品（最多一整组） | https://minecraft.wiki/w/Inventory · "Item distribution"（中置信） | |
| 拿在手上右键格子 | 放 1 个 | https://minecraft.wiki/w/Inventory · "Item distribution"（中置信） | |
| Shift+点击 | 快速转移到另一容器/背包区 | https://minecraft.wiki/w/Inventory · "Item distribution"（中置信） | |
| Q / 点击格子外 | 丢弃 1 个；Ctrl+Q 丢整组 | https://minecraft.wiki/w/Drop_(game_mechanic)（中置信） | 掉落物有拾取延迟 |
| 合成 UI：背包 | 2×2 合成格 + 合成结果格 | https://minecraft.wiki/w/Crafting · "Crafting GUI"（中置信） | 2×2 放不下 3×3 配方 |
| 合成 UI：工作台 | 3×3 合成格 + 结果格 | https://minecraft.wiki/w/Crafting_Table · "Usage"（中置信） | |
| 熔炉 UI | 3 槽：输入（上）/ 燃料（下）/ 输出（右）+ 火焰进度 + 箭头进度 | https://minecraft.wiki/w/Furnace · "Interface"（中置信） | |
| 箱子 UI | 27 格 | https://minecraft.wiki/w/Chest · "Interface"（中置信） | 大箱 54 格 |

**实现要点（给 Godot 实现者）**
- 统一"槽位"模型：数组 + 每格 `{id, count, durability}`；背包/箱子/熔炉/合成格共用一套拖拽逻辑。
- 丢弃 = 生成有 0.5 s 拾取延迟的掉落物实体（沿视线初速）。
- shift 转移按"先塞快捷栏→再塞主格"或反向规则，与目标容器相反方向。

## 5. 合成（规则 + 第一天配方清单）

**匹配规则**：
- 有序（shaped）：在网格内整体平移匹配，形状须逐格一致；**支持镜像**（水平翻转）也算匹配。来源 https://minecraft.wiki/w/Crafting · "Recipe book / shaped recipes"（中置信）
- 无序（shapeless）：材料种类与数量相同即可，位置任意。来源同上（中置信）
- 每次合成从结果格取走即消耗对应材料一份；材料格不满 3×3 时只能匹配能缩进网格的形状。来源同上（中置信）

**"第一天"核心配方清单**（表格；`P`=任意木板，`S`=木棍，`C`=圆石，`I`=铁，`W`=小麦，`K`=煤/木炭）：

| 配方 | 图案（3×3 字符画） | 产物 | 有序? |
|---|---|---|---|
| 原木→木板 | 无序：1 原木 | 4 木板 | 无序 |
| 木棍 | P / P（竖 2） | 4 木棍 | 有序 |
| 工作台 | `PP` / `PP`（2×2 板） | 1 工作台 | 有序 |
| 木镐 | `PPP` / `.S.` / `.S.` | 1 木镐 | 有序 |
| 石镐 | `CCC` / `.S.` / `.S.` | 1 石镐 | 有序 |
| 木斧 | `PP` / `PS` / `.S` | 1 木斧 | 有序(镜像可) |
| 石斧 | `CC` / `CS` / `.S` | 1 石斧 | 有序(镜像可) |
| 木锹 | `P` / `S` / `S` | 1 木锹 | 有序 |
| 石锹 | `C` / `S` / `S` | 1 石锹 | 有序 |
| 木剑 | `P` / `P` / `S` | 1 木剑 | 有序 |
| 石剑 | `C` / `C` / `S` | 1 石剑 | 有序 |
| 熔炉 | `CCC` / `.C.` / `CCC` | 1 熔炉 | 有序 |
| 火把 | `K` / `S`（竖） | 4 火把 | 有序 |
| 箱子 | `CCC` / `C.C` / `CCC` | 1 箱子 | 有序 |
| 面包 | `WWW`（横 3） | 1 面包 | 有序 |
| 挖沙→燧石→打火石：`I.C`→ | 铁+燧石对角 | 1 打火石 | 无序 |

（原版 Java 1.21 配方总数约 400+，随版本变动，需以 misode/mc-meta 数据为准。中置信：https://minecraft.wiki/w/Recipe · "Statistics"）

**实现要点（给 Godot 实现者）**
- 配方 JSON 模板：`{type:"shaped", pattern:["PPP",".S.",".S."], key:{...}, result:{id,count}}`，直接吃 misode/mc-meta 格式。
- 匹配实现：把 3×3 内容按有内容的包围盒裁剪 → 与配方 pattern 正/镜像两方向比对。
- 无序配方只需 multiset 比较。第一天配方可硬编码一张小表。

## 6. 熔炉（烧炼 / 燃料 / 经验）

| 数值/规则 | 值 | 来源 URL + 章节 | 备注 |
|---|---|---|---|
| 烧炼时长 | 200 tick（10 s）/ 物品 | https://minecraft.wiki/w/Smelting · "Usage"（中置信） | 高炉 100t、烟熏炉 100t（仅食物） |
| 煤 / 木炭 | 1600 tick（8 个物品） | https://minecraft.wiki/w/Smelting · "Fuel"（中置信） | |
| 煤炭块 | 16000 tick（80 个） | https://minecraft.wiki/w/Smelting · "Fuel"（中置信） | |
| 岩浆桶 | 20000 tick（100 个） | https://minecraft.wiki/w/Smelting · "Fuel"（中置信） | 桶返还 |
| 木板 / 栅栏等木制品 | 300 tick（1.5 个） | https://minecraft.wiki/w/Smelting · "Fuel"（中置信） | |
| 木棍 / 树苗 | 100 tick（0.5 个） | https://minecraft.wiki/w/Smelting · "Fuel"（中置信） | |
| 燃料消耗逻辑 | 点火瞬间整件燃料入炉计时；输出满/输入空则暂停计时（保留剩余燃料时间） | https://minecraft.wiki/w/Smelting · "Fuel"（中置信） | 火焰 gauge 表示剩余 |
| 经验 | 每烧炼成功累积，取出时掉落（一般 0.1~1.0/件，矿石类 0.7 等） | https://minecraft.wiki/w/Experience · "Smelting"（中置信） | 累计存于方块内 |

**实现要点（给 Godot 实现者）**
- 熔炉状态：`{input, fuel, output, burn_left, cook_progress}`，tick 驱动。
- `burn_left>0` 才推进 `cook_progress`；到 200 转移产物（同类合并，满则停）。
- 经验按"方块累计 XP"存进熔炉实体，取出时一次性爆掉落物。

## 7. 工具与盔甲

**材质阶表**（https://minecraft.wiki/w/Tiers · "Tiers"，来自镜像页面正文，已核对表格）：

| 阶 | 采掘等级 | 耐久 | 挖速倍率 | 附加伤害 | 附魔能力 |
|---|---|---|---|---|---|
| 木 | 0 | 59 | 2 | +0 | 15 |
| 石 | 1 | 131 | 4 | +1 | 5 |
| 铁 | 2 | 250 | 6 | +2 | 14 |
| 钻石 | 3 | 1561 | 8 | +3 | 10 |
| 下界合金 | 4 | 2031 | 9 | +4 | 15 |
| 金 | 0 | 32 | 12 | +0 | 22 |

**剑伤害（Java，含基础 1 攻击）**：木 4、石 5、铁 6、金 4、钻 7、合金 8；剑攻速 1.6（冷却 0.625 s）。来源 https://minecraft.wiki/w/Sword · "Usage / Damage"（中置信）。攻击冷却：`冷却秒=1/攻速`；未满冷却按 `f^2` 比例结算伤害（f=已冷却比例），满溢最多 200%（约 2× 冷却后）。来源 https://minecraft.wiki/w/Damage#Attack_cooldown（中置信）

**盔甲**（https://minecraft.wiki/w/Armor · "Armor points / Toughness"；https://minecraft.wiki/w/Armor#Damage_reduction）：

| 材质 | 头 | 胸 | 腿 | 靴 | 全套甲点 | 韧性/件 |
|---|---|---|---|---|---|---|
| 皮革 | 1 | 3 | 2 | 1 | 7 | 0 |
| 金 | 2 | 5 | 3 | 1 | 11 | 0 |
| 链 | 2 | 5 | 4 | 1 | 12 | 0 |
| 铁 | 2 | 6 | 5 | 2 | 15 | 0 |
| 钻石 | 3 | 8 | 6 | 3 | 20 | 2 |
| 下界合金 | 3 | 8 | 6 | 3 | 20 | 3 |

**减伤公式（伪代码）**：
```
armor_pts = clamp(全套甲点, 0, 20)
def_reduce = max(armor_pts/5, armor_pts - damage/(2 + toughness/4))   # 受到伤害越大防御越低
reduced = damage * (1 - min(20, def_reduce)/25)                      # 上限 80% 免伤
```

**实现要点（给 Godot 实现者）**
- 阶表/甲表放两张 JSON；攻击伤害=基础 1+阶附加+武器类型加成。
- 攻击冷却用 `f^2` 曲线：`damage *= f*f`（f≤1），连点惩罚自动生效。
- 减伤公式在客户端演示固定按"普通难度、无附魔"实现即可。

## 8. 掉落（第一天链路）

| 方块 | 掉落 | 概率/数量 | 来源 URL + 章节 | 备注 |
|---|---|---|---|---|
| 原木 | 自身 | 1（徒手可采） | https://minecraft.wiki/w/Log · "Obtaining"（中置信） | 无工具要求 |
| 石头 | 圆石 | 1（需镐） | https://minecraft.wiki/w/Stone · "Obtaining"（中置信） | |
| 煤矿石 | 煤 | 1（木镐+） | https://minecraft.wiki/w/Coal_Ore · "Obtaining"（中置信） | 时运按倍数 |
| 铁矿石 | 生铁 | 1（石镐+） | https://minecraft.wiki/w/Iron_Ore · "Obtaining"（中置信） | 精准采集掉自身 |
| 铜矿石 | 粗铜 | 2–5（石镐+） | https://minecraft.wiki/w/Copper_Ore · "Obtaining"（中置信） | |
| 青金石矿石 | 青金石 | 4–9（石镐+） | https://minecraft.wiki/w/Lapis_Lazuli_Ore · "Obtaining"（中置信） | |
| 砂砾 | 燧石 | 10% 概率（否则掉自身）；时运 I/II/III = **14.29%（1/7）/25%/100%**〔复核修正 2026-12-03，来源：jar `data/minecraft/loot_table/blocks/gravel.json` chances [.1, .14285715, .25, 1.0]〕 | https://minecraft.wiki/w/Gravel · "Obtaining" | 精准采集掉砂砾；高（已复核） |
| 橡树树叶 | 树苗 5%、木棍 2%（1–2）、苹果 0.5%（橡树） | 无工具（剪刀/精准采集掉树叶自身） | https://minecraft.wiki/w/Leaves · "Drops"；https://minecraft.wiki/w/Oak_Leaves · "Breaking"（中置信） | 深色橡树苹果 0.5%、丛林 0%；火把催熟不再（自然消散才掉） |
| 小麦 | 小麦 1 + 种子 0–3（成熟 1–3 种子另计） | 成熟才掉小麦 | https://minecraft.wiki/w/Wheat · "Drops"（中置信） | |
| 草丛 | 小麦种子 | 12.5%（自然草丛） | https://minecraft.wiki/w/Wheat_Seeds · "Obtaining"（中置信） | 锄头催熟 |
| 生物基线 | 掉落按各自 loot table | — | https://minecraft.wiki/w/Drop · "Loot table"（中置信） | 掉落物 5 分钟消失 |

**实现要点（给 Godot 实现者）**
- 每个方块挂一张 mini loot table：`[{item, chance, count:[min,max], requires_tool, tool_level}]`。
- "requires_tool 未满足 → 零掉落"（石/矿类）；树叶类走概率表且可叠加多产物。
- 燧石、树叶的"掉落 ≠ 自身"分支要在破坏代码里先掷 loot 再生成实体。
