# MC 正典数值复核报告（M1 第一天生存循环 + 基础怪）

> 复核对象：`mc-canonical-behaviors-1-world.md`（下称 B1）、`-2-survival.md`（B2）、`-3-entities.md`（B3）。
> 基准版本：Java Edition 1.21.4（本机 jar `client-1.21.4.jar`：id 1.21.4 / world_version 4189 / 协议 769 / 数据包 61 / Java 21 / 构建于 2024-12-03）。
> 来源优先级：**原版 jar 数据文件 > minecraft.wiki 正文（经镜像）> 社区转述**。
> 结论图例：✅ 一致 · ✏️ 修正为 · ⚠️ 仍待核。
> 状态：✅ 复核完成 52 条：**✅ 36 / ✏️ 13 / ⚠️ 3**（⚠️ = #33/#35/#37 主值已核，仅生物移速常量缺可引用源码）

## 1. 复核表

| # | 项目 | 行为表原值（文件 §） | 复核值 | 来源 | 结论 |
|---|---|---|---|---|---|
| **① 挖掘** | | | | | |
| 1 | 工具速度倍率 | 徒手 1/木 2/石 4/铁 6/钻 8/合金 9/金 12（B1 2.2） | 完全一致；剪刀 2（藤蔓/发光地衣 1、羊毛 5、蜘蛛网/树叶 15）、剑 1.5（蜘蛛网 15） | [Breaking 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Breaking) § Tool Speed | ✅ |
| 2 | 破坏公式 | `speed=toolSpeed+(eff²+1)`；急迫 ×(1+0.2L)；头水下/离地各 ÷5；`progress=speed/hardness/(canHarvest?30:100)`；`ticks=ceil(1/progress)`（B1 2.3/2.4） | 一致。补充细节：若工具是最佳工具但 **canHarvest=false（等级不足）→ speedMultiplier 直接取 1**（非工具倍率），再加效率附魔；每破坏一块后固定 0.3 s（6 tick）间隔再开始下一块 | 同上 § Calculation / Instant breaking | ✅ |
| 3 | 挖掘疲劳倍率 | `0.3 / 0.09 / 0.0027 / 0.00081(f≥4)`（B1 2.3） | **`0.3^min(等级,4)` = 0.3 / 0.09 / 0.027 / 0.0081**（wiki：−70%/−91%/−97.3%/−99.19%）。原值后两档少了一个 0 | 同上（"Mining Fatigue decreases it by 70% … 91% … 97.3% … 99.19%"） | ✏️ 修正为 0.3 / 0.09 / 0.027 / 0.0081 |
| 4 | 瞬破阈值 | 单刻进度 ≥ 1（`speed ≥ 30×hardness`）（B1 2.4） | wiki 写 `damage > 1` → 0 tick；代码 `destroyProgress += f; if ≥1.0 破坏`，damage 恰为 1 时两者均为 1 tick，无实际差异 | 同上 § Instant breaking | ✅ |
| 5 | 第一天配方（16 条） | B2 §5 清单 | 1.21.4 jar 逐条核对：木板（无序 `#oak_logs`→4）、木棍（`#/#`→4）、工作台（`##/##`）、木/石镐（`XXX/ # / # `）、木/石斧（`XX/X#/ #`）、木/石锹（`X/#/#`）、木/石剑（`X/X/#`）、熔炉（`###/# #/###` 键 `#stone_crafting_materials`）、火把（**有序** `X/#`，X=煤**或**木炭 → 4）、箱子（`###/# #/###` 木板）、面包（`###` 小麦→1）、打火石（**无序** 铁锭+燧石）全部一致 | jar `data/minecraft/recipe/*.json` | ✅（B2 打火石行的"`I.C` 对角"字符画是旧有序配方残留，建议删除，仅保留"无序"） |
| 6 | 采掘等级（harvest tier） | 石/煤=木(0)；铁/铜/青金石=石(1)；金/红石/钻/绿宝石=铁(2)；黑曜石/远古残骸=钻(3)（B1 2.6） | 一致。`needs_stone_tool`：iron/copper/lapis_ore（+其深板岩变体、铜家族 76 项）；`needs_iron_tool`：diamond/emerald/gold/redstone_ore；`needs_diamond_tool`：obsidian、ancient_debris（+crying_obsidian、netherite_block、respawn_anchor）；coal_ore/stone 仅在 `mineable/pickaxe` 不在任何 needs 标签 → 木级 | jar `data/minecraft/tags/block/needs_*_tool.json`、`mineable/pickaxe.json` | ✅ |
| 7 | 可替换方块清单 | 草、枯灌木、**花**、雪层(1 层)、水/岩浆、火等（B1 3.3） | `minecraft:replaceable` 共 25 项：air/water/lava/fire/soul_fire、short_grass/fern/tall_grass/large_fern/dead_bush、vine、glow_lichen、snow（薄雪层）、seagrass/tall_seagrass、bubble_column、light、resin_clump、structure_void 等。**不含任何花、树苗、火把** | jar `data/minecraft/tags/block/replaceable.json` | ✏️ 删除"花"；补藤蔓/发光地衣/海草/气泡柱 |
| 8 | 第一天掉落表 | 树叶：树苗 5%/木棍 2%(1–2)/苹果 0.5%；沙砾燧石 10%，时运 I/II/III = 16%/25%/100%；煤 1、生铁 1、粗铜 2–5、青金石 4–9；小麦 1 + 种子 0–3；草丛种子 12.5%（B2 §8） | 树叶 ✅（树苗 chances [.05,.0625,.0833,.1]，木棍 [.02,…,1–2 根]，苹果 [.005,…]；剪刀/精准采集则只掉树叶自身，跳过木棍/苹果池）；沙砾燧石 chances **[.1, .14285715, .25, 1.0]** → 时运 I 为 **14.29%（1/7）**，非 16%；矿石/小麦/草丛全部一致（小麦 age=7 才掉小麦，种子 binomial(extra 3, p=4/7)） | jar `data/minecraft/loot_table/blocks/{oak_leaves,gravel,coal_ore,iron_ore,copper_ore,lapis_ore,wheat,short_grass}.json` | ✏️ 时运 I 燧石 16% → 14.29%；其余 ✅ |
| **② 玩家物理** | | | | | |
| 9 | 跳跃/重力/阻力 | 初速 0.42；每刻 `vy=(vy−0.08)×0.98`；跳高 ≈1.25（B1 1.4） | 一致：起跳刻 vy=0.42，之后每刻 −0.08 再 ×0.98；JE 最高 1.2522 格；按住跳跃键最多每 10 tick 跳一次 | [mcpk.wiki Jumping](https://www.mcpk.wiki/wiki/Jumping?direction=next&oldid=975)、[Player 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Player) § Jumping | ✅ |
| 10 | 步行/疾跑/潜行速度 | 4.317 / 5.612 / ≈1.3（0.3×）（B1 1.3） | 一致：4.317 / 5.612（130%）/ **潜行 1.295 m/s（30%）**；机制=加速度 0.098/刻 ÷ (1−地面摩擦 0.546) = 0.2159 格/刻 | [Player 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Player) § Movement 表 | ✅ |
| 11 | 眼高 | 站 1.62；潜行 1.27；游泳/爬行 0.4（B1 1.2） | 一致。注意旧版（≤1.13）潜行眼高 1.54（降 1/8 格），fandom Sneaking 页仍残留该旧文案；1.14+ 为 1.27（降 0.35） | [Player 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Player) L884；[Mineclonia PR#3597](https://codeberg.org/mineclonia/mineclonia/pulls/3597)（"reverted to 1.27"） | ✅ |
| 12 | 触及距离 | 方块 4.5 格（球），实体/攻击 3.0 格（圆柱）；1.20.5+ 属性 `block_interaction_range`/`entity_interaction_range`（B1 1.7） | 一致（镜像为 1.20.4 前口径，4.5/3 数值不变；属性化部分依据 1.20.5 更新记录，中证据） | [Player 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Player) § Reach | ✅ |
| 13 | 自动上台阶 | 0.6 格（B1 1.6） | 一致：最大 step height 0.6b（地毯/台阶/床可直接走上） | [mcpk.wiki Stepping](https://www.mcpk.wiki/wiki/Stepping?diff-type=inline&diff=next&oldid=2142) | ✅ |
| 14 | 碰撞箱 | 站/走 0.6×1.8；潜行 0.6×1.5；游泳/滑翔/匍匐 0.6×0.6（B1 1.1） | 一致（JE 1.14 19w12a 起潜行 1.5；BE 1.65） | [Player 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Player) 信息框/History | ✅ |
| **③ 坠落 / ④ 饥饿** | | | | | |
| 15 | 坠落伤害 | `damage = floor(fallDistance − 3)`；≥23 格满血致死（B1 1.5） | 公式为 **`max(0, ceil(fallDistance − 3))`**（代码 `MathHelper.ceil((distance − 3.0F − jumpBoost减免) × 倍率)`）；且 1.21.4 仍有 MC-130639：落地前一 tick 的位移不计入 fallDistance（1.21.5 修复）→ **满血必死高度 = 23.5 格**（wiki：`致死距离 = 生命 + 3.5`），23 格可能剩 1 HP；水中/梯子/蜘蛛网清零，岩浆每刻减半 | [Damage 镜像 § Fall damage](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Damage)；[1.12 源码 ceil 片段](https://www.spigotmc.org/threads/wasd-controlled-mobs-for-1-12.285846/)；[Hekumok 模组说明（CEIL + 末刻 bug）](https://github.com/Hekumok/FallDamageSettings_Mod) | ✏️ floor→ceil；"23 格"→23.5 格 |
| 16 | 疲劳值表 | 疾跑 0.1/m；跳 0.05；疾跑跳 0.2；挖 0.005；攻击 0.1；游泳 0.01/m；走路 0；受伤 0.1；回复 6.0（B2 §2） | 全部一致。补充：饥饿效果 0.005/tick/等级；"受伤 0.1"仅限被盔甲保护的伤害类型——jar `damage_type` 中 exhaustion=0.1 的只有 mob/player_attack、lava、in_fire、cactus、sting、explosion、dry_out；fall/drown/on_fire（持续燃烧）/starve/wither/magic 为 0 | [Hunger 镜像 § Exhaustion](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Hunger)；jar `data/minecraft/damage_type/*.json` | ✅ |
| 17 | 进食疲劳 | +0.005（多数食物）（B2 §2，中置信） | **进食不增加疲劳**——wiki 疲劳表明示"未列出的动作不增加疲劳"，表中无进食项（疑与"饥饿效果 0.005/tick"混淆） | 同上 | ✏️ 删除该项（进食疲劳 = 0） |
| 18 | 疲劳≥4 结算 | `exhaustion −= 4`；先扣饱和 1，饱和为 0 再扣饥饿 1（B2 §2） | 一致（饱和为 0 时每累计 4 疲劳饥饿 −1；和平难度只扣饱和不扣饥饿） | 同上 § Mechanics | ✅ |
| 19 | 自然回复 | 饥饿 ≥18 每 4 s 回 1 HP（+6 疲劳）；饥饿 =20 且有饱和每 0.5 s 回 1 HP（JE）（B2 §1） | 一致：≥18 → 每 80 tick 1 HP、疲劳 +6；=20+饱和 → 每 10 tick 回 1 HP（每回 1 HP 疲劳 ≈ 回复量，上限 6）；≤17 不回复；需 gamerule naturalRegeneration | 同上 § Effects of hunger | ✅ |
| 20 | 饥饿 0 节奏 | 普通：扣至 1 HP；简单：10 HP；困难：致死（B2 §1）；饥饿≤6 无法疾跑 | 一致：饥饿 0 时**每 4 s（80 tick）1 点伤害**；Easy 停在 10、Normal 停在 1、Hard 不停；护甲/抗性不减免；饥饿 ≤6 不能疾跑 | 同上 | ✅ |
| **⑧ 攻击冷却 / 暴击 / 击退 / 无敌帧** | | | | | |
| 21 | 攻击冷却公式 | `T=20/attackSpeed` tick；`mult=0.2+((t+0.5)/T)²×0.8`；空手 4→5 tick；剑 1.6→12.5 tick；斧 木0.8/石0.9/铁钻合金金 1.0；**镐/锹/锄 2/2/1**（B3 §4） | 公式一致（mult 实际区间 0.2–1.0，t 自上次攻击或切换物品起算）；剑 1.6 ✅；斧 0.8/0.9/1/1/1/1 ✅；**镐 1.2（16.7 tick）、锹 1.0（20 tick）、锄 木/石/金 1.0（铁+ 4.0）** | [Spigot 引 wiki 公式](https://www.spigotmc.org/threads/attack-cooldown.608713/)、[wikily 工具表](https://wikily.gg/minecraft/charts/tools-and-weapons)、[Prima 攻速表](https://primagames.com/eguides/taming-the-wilds-mastering-minecraft-4th-edition/you-can-do-anything-with-a-little-practice/the-intricacies-of-combat) | ✏️ 镐 2→1.2、锹 2→1.0 |
| 22 | 暴击 | 下落中且充能 >0.9 → ×1.5；攀爬/水中/骑乘/疾跑/失明禁用；附魔加成不乘（B3 §4） | 一致。补充：还需不在梯子/藤蔓、无缓降/飘浮、目标为活体（末影龙免疫）；"充能 >0.9"代码口径为**伤害乘数 >0.9**（≈充能 >93.5%） | [Damage 镜像 § Critical hit](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Damage)；[wikily Critical hit](https://wikily.gg/minecraft/combat/critical-hit) | ✅ |
| 23 | 击退 | 水平 ≈0.4 沿视线，垂直 +0.4；疾跑命中 +0.5（B3 §4） | 一致：`knockback(0.4, sin(yaw), −cos(yaw))`——水平 = 原速度/2 − 0.4×方向，垂直 = min(0.4, vy/2+0.4)（在地面时封顶 0.4）；疾跑攻击额外 +0.5 水平并**取消疾跑**；下界合金每件 10% 击退抗性 | [Paper 25w43a diff（含 knockback 0.4F）](https://github.com/PaperMC/Paper/commit/d71ccc420e28958dca3af9d73ec4e5eb42d5bf75)、[Damage 镜像 § Knockback](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Damage) | ✅ |
| 24 | 无敌帧 | 受伤后 10 tick（0.5 s）；期间再受伤取差值，>0 补差并**重置计时**（B3 §4） | 一致：受击变红 0.5 s（代码 `invulnerableTime=20`，判定 `>10`）；期间 ≤ 原伤害免疫、> 原伤害只补差；wiki 明示补差**不重置**无敌计时（只更新 lastHurt）；无效攻击不扣武器耐久、不激怒中立生物 | [Damage 镜像 § Immunity](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Damage) | ✏️ 删除"重置计时" |
| **⑤ 食物 / ⑥ 熔炼** | | | | | |
| 25 | 进食时间与减速 | 1.61 s（32 tick）；进食期间大幅减速（移速 ×0.1~0.2 自定近似）（B2 §3） | 1.61 s ✅（干海带 0.865 s；1.21.2+ 为 `Consumable` 组件 consumeSeconds=1.6）。减速：wiki 仅言"显著减速"；代码 `LocalPlayer.aiStep` 使用物品时输入 ×0.2（社区源码共识，中证据），且使用物品期间不能起疾跑 | [Food 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Food) L32；[MineSharp 注释引 LocalPlayer.canStartSprinting](https://github.com/psu-de/MineSharp/blob/d17887a636fc535db17440ef9da51b4fe36824e0/Components/MineSharp.Physics/PlayerPhysics.cs) | ✅（建议减速倍率定为 0.2，去掉"0.1~0.2"区间） |
| 26 | 食物表（11 条） | 苹果 4/2.4、面包 5/6.0、烤马铃薯 5/6.0、牛排/熟猪排 8/12.8、熟鸡 6/7.2、生牛/生猪排 3/1.8、生鸡 2/1.2、腐肉 4/0.8、金胡萝卜 6/14.4（B2 §3） | 全部一致（饱和 = 饥饿 × 修饰符 × 2：0.3/0.6/0.8/0.6/0.3/0.1/1.2）；食物页给出的"总营养"（饥饿+饱和）6.4/11/11/20.8/13.2/4.8/3.2/4.8/20.4 亦吻合 | 同上 § Food level and saturation | ✅ |
| 27 | 熔炼时长 | 200 tick（10 s）/件；高炉/烟熏炉 100 tick（B2 §6） | 一致；营火 600 tick（30 s，无需燃料） | [Smelting 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Smelting) L28/L40/L46 | ✅ |
| 28 | 燃料值 | 煤/木炭 1600；煤块 16000；岩浆桶 20000（桶返还）；木板 300；木棍/树苗 100（B2 §6） | 一致：岩浆桶 20000（100 件）、煤块 16000（80）、煤/木炭 1600（8）、木板/原木/工作台等 300（1.5）、木台阶 150、木棍/树苗 100（0.5）；另：海带块干块 4000（20）、烈焰棒 2400（12）。燃料在开始燃烧时整件消耗；输入空/输出满时停止加工但火焰继续烧 | 同上 § Fuel 表 | ✅ |
| **⑦ 工具阶表 / 盔甲** | | | | | |
| 29 | 工具材质阶表 | 木 0/59/2/+0/15；石 1/131/4/+1/5；铁 2/250/6/+2/14；钻 3/1561/8/+3/10；合金 4/2031/9/+4/15；金 0/32/12/+0/22（等级/耐久/速度/伤害/附魔力）（B2 §7） | 全部一致。补充：1.21.4 新增**铜阶**：1/190/5/+1/13（铜镐/斧/锹/锄/剑），B2 未列 | [Tiers 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Tiers) § Tiers 表 | ✅（建议补铜阶） |
| 30 | 剑伤害 / 攻速 | 木 4、石 5、铁 6、金 4、钻 7、合金 8；攻速 1.6（0.625 s）（B2 §7） | 一致（含基础 1 攻击）；斧伤 木7/石9/铁9/钻9/合金10（攻速 0.8/0.9/1/1/1） | [Sword 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Sword)、[Prima 攻速表](https://primagames.com/eguides/taming-the-wilds-mastering-minecraft-4th-edition/you-can-do-anything-with-a-little-practice/the-intricacies-of-combat) | ✅ |
| 31 | 盔甲点数（头/胸/腿/靴=全套） | 皮革 1/3/2/1=7；金 2/5/3/1=11；链 2/5/4/1=12；铁 2/6/5/2=15；钻 3/8/6/3=20；合金 3/8/6/3=20；韧性 钻 2/件、合金 3/件（B2 §7） | 全部一致；韧性：钻 +2/件、合金 +3/件 ✅；另 1.21.9 铜甲 2/4/3/1=10 | [Armor 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Armor) § Defense points / Armor toughness | ✅ |
| 32 | 盔甲减伤公式 | `def=max(pts/5, pts−dmg/(2+t/4))`；`reduced=dmg×(1−min(20,def)/25)`（B2 §7） | 一致（wiki 形式 `pts − 4×dmg/(toughness+8)` 与 B2 等价）；每甲点最高 4%，全套上限 80%；护甲不减免坠落/溺水/饥饿/窒息 | 同上 § Damage reduction L1111–1113 | ✅ |
| **⑩ 基础怪与被动生物** | | | | | |
| 33 | 僵尸 | 生命 20；攻 2.5/3/4（困难 4.5 待核）；速度 0.23；0.6×1.95；腐肉 0–2；稀有 ≈0.83%（B3 §1） | 生命/碰撞箱 ✅；**困难 4.5 确认**（非 4）；腐肉 0–2（+抢夺每级 0–1）✅；稀有掉落：玩家击杀时 2.5%（抢夺每级 +1%），铁锭/胡萝卜/马铃薯三选一 → 各 ≈0.83% ✅；速度 0.23（索敌时 +0.05→0.28）为代码常量，本次无可引用页面 ⚠️ | [Zombie 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Zombie) 信息框；jar `loot_table/entities/zombie.json` | ✅（困难改 4.5；速度中证据） |
| 34 | 骷髅 | 生命 20；**箭：简单 1–4 / 普通 2–4 / 困难 3–5**；速度 0.25；0.6×1.99；骨 0–2、箭 0–2、弓 8.5%（B3 §1） | 生命/碰撞箱 ✅；B3 写的是 **Bedrock** 箭伤（1–4/1–4/1–5），**Java 箭伤为 Easy 2–4 / Normal 3–4 / Hard 4–5**（随距离/蓄力），近战 2/2/3；骨 0–2、箭 0–2 ✅（jar）；弓掉落 8.5%+1%/级为代码常量（中证据） | [Skeleton 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Skeleton) 信息框 L20–34；jar `loot_table/entities/skeleton.json` | ✏️ 箭伤改为 2–4 / 3–4 / 4–5 |
| 35 | 苦力怕 | 生命 20；爆炸最高 普通 43（简单 22/困难 64；高压×2）；速度 0.25；0.6×1.7（BE 1.8）；引信 1.5 s；威力 3；火药 0–2（B3 §1） | 全部一致：最大伤害 22/43/64，高压 43.5/85/127.5；距玩家 3 格内停下、嘶嘶+闪白 1.5 s（30 tick）后爆炸，期间需持续视线；火药 0–2（+抢夺）；速度 0.25 为代码常量 ⚠️ | [Creeper 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Creeper) L18–28/L88；jar `loot_table/entities/creeper.json` | ✅ |
| 36 | 蜘蛛 | 生命 16；攻 2/2/3；速度 0.3；1.4×0.9；亮度 ≤11 敌对、≥12 中立；线 0–2、蜘蛛眼 0–1（玩家击杀）（B3 §1） | 全部一致（fandom 信息框含 Speed 0.3） | [Spider 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Spider) L17–27；jar `loot_table/entities/spider.json` | ✅ |
| 37 | 被动生物（牛/猪/羊/鸡） | 牛 10、猪 10、羊 8、鸡 4；速度 0.2/0.25/0.23/0.25；碰撞箱 0.9×1.4 / 0.9×0.9 / 0.9×1.3 / 0.4×0.7；掉落见 B3 §1 | 生命 ✅、掉落 ✅（jar：牛 皮革 0–2 + 生牛 1–3；猪 生猪排 1–3；羊 生羊肉 1–2；鸡 羽毛 0–2 + 生鸡 1；着火或 `#smelts_loot` 武器击杀掉熟食）；速度：fandom 牛信息框写 0.25，代码为 0.2（`createCowAttributes`）——以代码为准，本次无直接引用 ⚠️ | [Cow 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Cow)；jar `loot_table/entities/{cow,pig,sheep,chicken}.json` | ✅（速度中证据） |
| 38 | 刷怪群体大小 | 敌对每群 1–4（僵尸/蜘蛛/骷髅 4）；被动成群最高 4（B3 §3） | jar 生物群系 spawners：plains monster 蜘蛛 100/僵尸 95/骷髅 100/苦力怕 100 均 min–max **4–4**，末影人 1–4，女巫 1；creature 羊 12/猪 10/鸡 10/牛 8 均 **4–4**，马 2–6；`creature_spawn_probability` 未写 → 默认 0.1（约 10% 区块带动物） | jar `worldgen/biome/plains.json` § spawners | ✅ |
| **⑨ 刷怪** | | | | | |
| 39 | 敌对刷怪光照 | 主世界需方块光 0；天光 ≤7 且按 `天光/32`? 概率压制（B1 5.6 / B3 §3） | Java：**方块光 = 0 且 天光 ≤ 7**；再做随机：主世界/末地"生成点光照 ≤ 0–7 的随机数"才生成（1.18+ 规则）；下界方块光 ≤11；和平难度不生成 | [Spawn 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Spawn) L439–442 | ✅（"天光/32" 表述不准，建议改为"方块光 0 且天光 ≤7，再按 ≤rand(0..7) 抽签"） |
| 40 | 刷怪距离 | 24–128 格（B3 §3） | 一致：生成块 24 格球形半径内不得有玩家/世界出生点；仅在"区块中心距某玩家水平 128 格内"的区块尝试 | 同上 L422/L349 | ✅ |
| 41 | 生物上限 | 敌对 70、被动 10、环境 15、水生 5；cap×区块数/289（B3 §3） | 一致：Monster 70 / Creature 10 / Ambient 15 / Axolotls 5 / Underground water 5 / Water creature 5 / Water ambient 20；全局 cap = mobCap × 17×17 内区块数 / 289，另有按玩家 cap | 同上 L354–369 | ✅ |
| 42 | 被动动物生成 | 新区块 ~10% 带动物群（≤4 只）；已探索区草地需光 ≥9 + 草方块（B3 §3） | 一致：光照 ≥9 且上方无遮挡且为草方块时随机选动物；`creature_spawn_probability` 默认 0.1；被动生物每 400 tick 一次生成循环（敌对每 tick） | 同上 L486/L653；jar `plains.json`（字段缺省） | ✅ |
| 43 | 消失与白天燃烧 | >128 格立即消失；32–128 格 30 s 后每刻 1/800；亡灵天光 12+ 直晒燃烧，水/头盔免疫（B3 §3） | 一致：无玩家 32 格内超 30 s 后每刻 1/800（≈2.47%/s）；离玩家 >128 格立即消失；僵尸在太阳高度 ≥15° 且**天光 ≥12**（wiki："≤11 为足够阴影"）时燃烧，水中/头戴盔甲不燃（盔甲会磨损） | 同上 L756–757；[Zombie 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Zombie) L309–312 | ✅ |
| **⑪ 水 / 岩浆** | | | | | |
| 44 | 水扩散与源头生成 | 水平 7 格、每 5 刻一格（4 格/s）、向下无限；源头：水平 ≥2 邻水源且下方为不可流方块 → 新水源（B1 4.2/4.4） | 一致。修正细节：新水源条件是"流动水**水平相邻 ≥2 个水源**，且**下方为实心方块或另一水源**"（不是任意不可流方块）；水源不需要支撑，可悬空 | [Water 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Water) L89/L231–233 | ✅（措辞微调） |
| 45 | 岩浆扩散 | 主世界水平 3 格、每 30 刻；下界 7 格、每 10 刻（B1 4.3，原标低置信） | **一致，可升为高置信**：主世界/末地 3 格、每 30 game tick（1.5 s）；下界 7 格、每 10 tick；岩浆不会由两邻源自动生成（gamerule `lavaSourceConversion` 除外） | [Lava 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Lava) L73/L123 | ✅ |
| 46 | 岩浆 / 火伤害 | B1 4.8：岩浆每 0.5 s **4 点**，着火 15 s；**B2 §1：岩浆每 0.5 s 5 HP** | **4 点（2 心）/0.5 s**，并把剩余燃烧时间设为 300 tick（15 s），每刻在岩浆中重置；接触火/燃烧：每秒 1 点。B1 正确，B2 错 | 同上 L81 | ✏️ B2 岩浆 5→4 HP/0.5 s |
| 47 | 溺水 | 300 tick 后每秒 2 点（B1 4.7）；B1 1.10 写"每秒 1 点" | 气息 15 s（300 tick，10 个气泡=每泡 30 tick）耗尽后**每秒 2 点（1 心）**窒息伤害；水生/亡灵/铁傀儡无气息条；出水/气泡柱立即恢复 | [Water 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Water) L630 | ✏️ B1 1.10 改为"每秒 2 HP（1 心）"，与 4.7 统一 |
| **⑫ 光照 / ⑬ 昼夜 / ⑭ 模型** | | | | | |
| 48 | 光照衰减与发光表 | 每格 −1（曼哈顿）；天光直下不衰、横/上 −1；火把 14、萤石 15、岩浆 15、火 15、熔炉(烧) 13（B1 §5） | 一致：方块光按曼哈顿距离每格 −1；天光 15 垂直穿透明方块不衰，横向/向上 −1；Java 过滤块（水、树叶等）使天光额外 −1；发光：萤石/岩浆/火/南瓜灯/灯笼/点亮红石灯 15，火把 14，燃着熔炉/高炉/烟熏炉 13 | [Light 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Light) L35–48/L94–98 | ✅ |
| 49 | 昼夜刻值 | 24000 tick=20 min；白天 0–12000；**日落 12000–13800；夜 13800–22200；日出 22200–24000**（B1 6.1/6.2） | 24000 ✅、白天 0–12000 ✅（正午 6000）；**日落 12000–13000（50 s）；夜 13000–23000（午夜 18000）；日出 23000–24000**。关键刻：晴天内部天光 12040 开始降、13670 降到 4；22331 开始升、23961 回 15；晴天室外可刷怪 13188–22812；12542 亡灵停止燃烧、23460 开始燃烧 | [Daylight cycle 镜像](https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,Daylight_cycle) § 24-hour day 表 | ✏️ 三段边界改为 12000–13000 / 13000–23000 / 23000–24000 |
| 50 | 夜间天光系数 | "每 10 秒内部天光 −1"，最低 4（B1 6.3） | 最低 4 ✅；速率：晴天 12040→13670 共 1630 刻降 11 级 ≈ **每 7.4 s −1**（非 10 s）；雨天 12010 开始降、最高只到 12 | 同上 L176/L12040 行 | ✏️ "每 10 秒"→"约每 7.4 s"（或直接用刻表插值） |
| 51 | 人形模型部件 | 头 8×8×8；身 8×12×4；臂/腿 4×12×4；总高 32 px（B3 §5） | 一致（Java `HumanoidModel`：头/身/右臂/左臂/右腿/左腿 6 个 ModelPart，B3 写"5 部件"是把左右合并计数）；骷髅臂/腿 2×12×2、僵尸同骨架 ✅；苦力怕 头 8×8×8 + 身 8×12×4 + 4 腿 4×6×4 ✅ | [HumanoidModel 1.21.11 映射](https://mappings.dev/1.21.11/net/minecraft/client/model/HumanoidModel.html)（部件清单）；皮肤 64×64 盒体规范 | ✅ |
| 52 | 蜘蛛模型部件 | 头 8×8×8 + 胸 6×12×10 + 腹 12×10×12 + 8 腿 16 px（B3 §5） | Java 1.7 源码：头 8×8×8、身体 10×8×12、腿 16×2×2；1.19+ 拆为 body0 10×8×10 + body1 10×10×10 + 颈 6×6×6（中证据）。B3 的"胸 6×12×10 / 腹 12×10×12"无依据 | [ModelSpider 1.7 源码](https://www.javatips.net/api/WildAnimalsPlus-1.7.10-master/build/tmp/recompSrc/net/minecraft/client/model/ModelSpider.java) | ✏️ 改为头 8×8×8 / 胸 10×8×10 / 腹 10×10×10 / 腿 16×2×2（M1 可只用碰撞箱 1.4×0.9） |

## 2. 修正汇总（给规格书与行为表作者）

**B1 `mc-canonical-behaviors-1-world.md`**
1. §2.3 挖掘疲劳倍率：`0.0027 / 0.00081` → **`0.027 / 0.0081`**（`0.3^min(等级,4)`）。实现按 `Math.pow(0.3, Math.min(level,4))`。
2. §1.5 坠落伤害：`floor` → **`ceil`**（`max(0, ceil(d − 3))`）；"≥23 格致死" → **23.5 格**（`生命 + 3.5`，1.21.4 末刻位移未计入，MC-130639 于 1.21.5 修复）。
3. §1.10 溺水"每秒 1 点" → **每秒 2 HP（1 心）**，与 §4.7 统一。
4. §3.3 可替换方块：**删除"花"**（jar `replaceable` tag 无任何花）；补藤蔓/发光地衣/海草/气泡柱。
5. §6.2 日夜分界：日落 **12000–13000**、夜 **13000–23000**、日出 **23000–24000**（原 13800/22200 无依据）；可加关键刻 12542（亡灵停燃）/13188（晴天开始刷怪）/13670（天光=4）/22812/23460/23961。
6. §6.3 "每 10 秒 −1" → **约每 7.4 s −1**（12040→13670 降 11 级）；实现建议直接按刻表线性插值。
7. §4.3 岩浆主世界 3 格/30 刻：**由低置信升高置信**（Lava 页原文）；§4.8 岩浆 4 点/0.5 s 正确，保留。
8. §5.6 刷怪光照措辞："天光/32 概率" → "方块光 = 0 且天光 ≤ 7，再做 ≤rand(0..7) 抽签"。
9. §4.4 水源生成："下方为不可流方块" → "下方为实心方块**或另一水源**"。

**B2 `mc-canonical-behaviors-2-survival.md`**
10. §1 岩浆伤害 **5 HP → 4 HP / 0.5 s**（并设燃烧 300 tick）。
11. §2 **删除"进食 +0.005 疲劳"**（wiki 疲劳表无此项；疑与饥饿效果 0.005/tick 混淆）。
12. §8 沙砾燧石时运 I：16% → **14.29%（1/7）**（jar `gravel.json` chances [.1, .14285715, .25, 1.0]）。
13. §3 进食减速"×0.1~0.2" → **定为 ×0.2**（代码 `LocalPlayer.aiStep` 使用物品时输入 ×0.2；使用物品期间不能起疾跑）。
14. §7 阶表**补铜阶**（1.21.4：等级 1 / 耐久 190 / 速度 5 / 伤害 +1 / 附魔力 13）。
15. §5 打火石行：删除"`I.C` 对角"字符画，仅保留"无序 铁锭+燧石"。
16. 其余（疲劳表、回复、饥饿节奏、食物 11 条、熔炼 200 tick、燃料 5 项、阶表、剑伤、甲点、减伤公式、16 条配方）全部一致，可直接升为高置信。

**B3 `mc-canonical-behaviors-3-entities.md`**
17. §4 工具攻速"镐/锹/锄 2/2/1" → **镐 1.2（16.7 tick）、锹 1.0（20 tick）、锄 木/石/金 1.0（铁+ 4.0）**。
18. §4 无敌帧："补差并重置计时" → **补差不重置计时**（只更新 lastHurt）；无效攻击不扣耐久。
19. §1 骷髅箭伤"1–4 / 2–4 / 3–5"为 **Bedrock** 值 → Java **Easy 2–4 / Normal 3–4 / Hard 4–5**。
20. §1 僵尸困难 4.5 **定稿**（去掉"待核"与"4"）。
21. §5 蜘蛛模型："胸 6×12×10 / 腹 12×10×12" → **头 8×8×8 / 胸 10×8×10 / 腹 10×10×10 / 腿 16×2×2**（或仅用碰撞箱 1.4×0.9）。
22. §5 "人形 5 部件" → Java 为 6 个 ModelPart（左右臂/腿分开），几何数值不变。
23. §3 刷怪光照措辞同 B1 第 8 条；其余（上限 70/10/15/5、24–128、群体 4、动物 ≥9、消失 1/800、燃烧 ≥12 天光、苦力怕 22/43/64 + 1.5 s、蜘蛛 2/2/3、暴击 ×1.5、击退 0.4/0.4 + 疾跑 0.5、冷却公式）全部一致。

**给规格书作者（跨表统一）**：岩浆伤害以 B1 的 4 点为准；溺水统一 2 HP/s；食物饱和 = 饥饿 × 修饰 × 2；疲劳倍率与坠落 ceil 是两处会直接影响手感的修正，优先修。


## 3. 仍待核清单

| 项 | 原因 | 建议取值 / 下一步 |
|---|---|---|
| 生物移速常量：僵尸 0.23（索敌 +0.05）、骷髅 0.25、苦力怕 0.25、牛 0.2（fandom 信息框写 0.25）、猪 0.25、羊 0.23、鸡 0.25 | 代码常量（`createXxxAttributes`），本次未能打开可引用源码页（github/raw 不可达） | 先按原值实现；待网络放行后以 Yarn/Paper 源码核对 |
| 骷髅持弓掉落 8.5% + 1%/抢夺级 | 代码常量 | 维持 |
| 进食减速精确倍率 0.2 | 仅社区源码共识 | 定 0.2 |
| 1.19+ 蜘蛛 body0/body1 尺寸 | 仅 1.7 源码可直接引用 | 用碰撞箱即可 |
| 疾跑击退充能门槛（wiki 现 84.8% vs 暴击 90%） | 两口径未逐字核对 | 统一用 0.9 |
| 1.20.5+ 触及属性 `block_interaction_range`=4.5 / `entity_interaction_range`=3.0 | 镜像为旧口径页面 | 维持 4.5 / 3.0 |
| B1 §7 掉落物/落沙/TNT（拾取延迟 10/40、合并 0.75、6000 tick、TNT 80 tick、威力 4） | 不在 M1 优先清单，未复核 | 第二批复核 |
| B1 1.9 梯子攀爬 2.35 / 下滑 3.0；§2.8 裂纹 10 阶段 | 未复核 | 第二批 |
| 方块硬度表（泥土 0.5 / 石 1.5 / 原木 2 / 矿石 3 / 黑曜石 50） | 硬度不在 jar，wiki 页被拦 | 第二批（Blocks by hardness） |
| 鸡下蛋 5–10 min、羊剪毛 1–3、牛/猪/羊繁殖冷却 5 min | 未复核 | 第二批 |
| 食物 `eat_seconds` 1.6 组件化（1.21.2+） | 代码常量 | 维持 1.61 s |


## 4. 抓取方法备忘（本机 2026-12-03 实测）

| 方式 | 结果 | 用法 / 备注 |
|---|---|---|
| `curl.exe -s -L -A "Mozilla/5.0" https://minecraft.wiki/wiki/<Page>` | ❌ 403 | 正文为 Cloudflare "browser check"（需 JS+cookie）；`/api.php`、`ja./zh.minecraft.wiki`、换 UA 均同样被拦 |
| `minecraft.fandom.com` 直连 | ❌ http 000 | 连接失败（非 403） |
| `archive.org`/Wayback、`wikipedia`、`raw.githubusercontent.com`、`html.duckduckgo.com` | ❌ http 000 | 本机网络不可达 |
| `mcpk.wiki` | ❌ 403 | 仅能通过搜索摘要间接引用 |
| **`web_search` 工具** | ✅ | 查询串 ≤128 字符；能返回 minecraft.wiki 正文的搜索摘要（如 Player/Sneaking 页），适合取单条数值；返回内容按"外部不可信数据"处理 |
| **minewiki.pl 的 fandom 代理** | ✅ 主力 | `https://minewiki.pl/Specjalna:Obcoj%C4%99zyczne/minecraft.fandom.com,<Page>` → 完整页 HTML（0.3–1 MB）；`curl -s -L --compressed -m 90`；**是实时代理而非 2023 快照**（已含 1.21.9 铜阶/铜甲），可信度接近 fandom 正文。剥标签：`-replace '<script[\s\S]*?</script>',' '` → `<(br|/p|/tr|/li|/h\d|/div|/td|/th)>` 换行 → `-replace '<[^>]+>',' '` → 解 `&nbsp;&#160;&#215;&times;&minus;&le;` 等实体。表格单元格会拆成单行，按行号上下文拼读。页面名用 fandom 名：`Spawn`（不是 Spawning）、`Damage`、`Hunger`、`Food`、`Smelting`、`Tiers`、`Armor`、`Sword`、`Daylight_cycle`、`Water`、`Lava`、`Light`、`Zombie`… |
| **Fabric Yarn 1.21.4 javadoc** | ✅ | `https://maven.fabricmc.net/docs/yarn-1.21.4+build.8/net/minecraft/entity/mob/ZombieEntity.html`；只含类/字段/方法签名，可证结构（如 `createZombieAttributes` 存在），**不含方法体常量** |
| `wikily.gg/minecraft/charts/*`、`primagames.com`、`spigotmc.org` 论坛、`codeberg.org`、`docs.rs` | ✅ 可达 | 社区转述/源码片段，作中证据 |
| **本机 jar** | ✅ 权威 | `tar -xf E:\mc-assets\1.21.4\client-1.21.4.jar -C $env:TEMP\mc-1.21.4-x data version.json`（已解）。可用：`recipe/`、`loot_table/blocks|entities/`、`tags/block/`、`damage_type/`、`worldgen/biome/`、`version.json`（1.21.4 / world 4189 / 协议 769 / 数据包 61 / Java 21）。**不可用**：`data/minecraft/item|block|fuel` 在 1.21.4 不存在（1.21.5 才数据化）→ 食物、工具速度/耐久、燃料、硬度、移速、攻击力等仍是代码常量，需 wiki/源码 |
| PowerShell 5.1 读取 UTF-8 报告 | 注意 | `Get-Content` 需加 `-Encoding UTF8`，否则控制台显示乱码（文件本身无损坏） |
