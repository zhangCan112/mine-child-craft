# MC 正典行为表 3：实体、模型、AI 与战斗（Java Edition 1.21.x）

> **复核**：2026-12-03 按 mc-canonical-verification.md 回写 13 条修正（见该报告修正汇总）；⚠️ 仍待核 3 条保留原置信标注。
> 来源基准：Minecraft Wiki `minecraft.wiki`（镜像 `minecraft.wiki.fandom.com`）。
> 置信度标注：未标注 = 已打开页面核对（高置信）；「中置信」= 仅搜索摘要，未打开页面。
> 模型几何：Java 侧模型多为代码定义，**几何以 Bedrock 资源包 JSON（models/entity/*.geo.json）为可导入来源**。
> 每条：数值/规则 | 来源 URL | 备注。

## 1. 怪物与生物清单（主世界，第一天会遇到）

敌对生物（表格内伤害按难度：简单/普通/困难）：

| 实体 | 生命 | 攻击力 | 移速(格/tick) | 碰撞箱(宽×高, 格) | 掉落表 | 行为一句话 |
|---|---|---|---|---|---|---|
| 僵尸 Zombie | 20 | 2.5 / 3 / 4（Java 部分数据源给困难 4.5，待核） | 0.23（中置信） | 0.6×1.95 | 腐肉 0–2（掉落概率 2⁄3）、稀有：铁锭/胡萝卜/马铃薯（约 0.83%） | 追玩家近战；白天着火燃烧 |
| 骷髅 Skeleton | 20 | 箭：简单 **2–4** / 普通 **3–4** / 困难 **4–5**（Java 值，随距离/蓄力；原 1–4 / 2–4 / 3–5 为 Bedrock 值）〔复核修正 2026-12-03，来源：minewiki.pl 镜像 Skeleton 信息框 L20–34〕 | 0.25（中置信） | 0.6×1.99 | 骨 0–2、箭 0–2；所持弓 8.5%（抢夺+1%/级） | 与玩家保持距离射箭，绕圈走位 |
| 苦力怕 Creeper | 20 | 爆炸：近身普通最高 43（简单 22/困难 64；高压×2） | 0.25（中置信） | 0.6×1.7（BE 1.8） | 火药 0–2；被骷髅射杀掉唱片 | 潜近玩家 1.5 秒引信后爆炸，威力 3 |
| 蜘蛛 Spider | 16 | 2 / 2 / 3 | 0.3（中置信） | 1.4×0.9 | 线 0–2、蜘蛛眼 0–1（需玩家击杀） | 亮度 ≤11 主动攻击、可爬墙；亮则中立 |
| 末影人 Enderman | 40 | 普通单次 7（简单 4.5 / 困难 10.5，中置信） | 0.3（中置信） | 0.6×2.9 | 末影珍珠 0–1（抢夺最高 +1） | 中立；被直视（视线到头部）后激怒、瞬移 |
| 蝙蝠 Bat | 6 | — | 飞行（待补） | 0.5×0.9 | 无 | 纯氛围生物，倒挂休息，无掉落 |

被动生物：

| 实体 | 生命 | 移速 | 碰撞箱 | 掉落表 | 行为一句话 |
|---|---|---|---|---|---|
| 牛 Cow | 10 | 0.2（中置信） | 0.9×1.4 | 生牛肉 1–3、皮革 0–2；着火→牛排 | 吃小麦跟随、可繁殖 |
| 猪 Pig | 10 | 0.25（中置信） | 0.9×0.9 | 生猪排 1–3；着火→熟猪排 | 吃胡萝卜/马铃薯/甜菜根跟随 |
| 羊 Sheep | 8 | 0.23（中置信） | 0.9×1.3 | 羊毛 1（有毛时）、生羊肉 1–2；剪毛得 1–3 羊毛 | 吃草恢复羊毛；小麦繁殖 |
| 鸡 Chicken | 4 | 0.25（中置信） | 0.4×0.7 | 生鸡肉 1、羽毛 0–2；着火→熟鸡肉；下蛋（5–10 分钟 1 个） | 下落后缓慢滑翔；种子繁殖 |

非生物实体（只列名）：掉落物 Item、经验球 XP Orb、TNT、落沙/落砾 FallingBlock、船 Boat、矿车 Minecart。

> 生命/伤害/碰撞箱/掉落来源：[Zombie](https://ja.minecraft.wiki/w/Zombie)、[Creeper（Wayback 镜像）](http://web.archive.org/web/20250301020425/https://minecraft.wiki/w/Creeper)、[Skeleton（fandom 中文 diff）](https://minecraft.fandom.com/zh/wiki/%E9%AA%B7%E9%AB%85?diff=823749&oldid=554726)、[Spider（fandom 波兰镜像）](https://minewiki.pl/index.php?title=Paj%C4%85k)、Sheep（fandom 中文 diff）、Cow/Pugtools、Bat（mcmod.cn）——均为搜索摘要，**全部中置信**（直接抓取 minecraft.wiki 全部失败）。

### 实现要点（给 Godot 实现者）
- 用 `CharacterBody3D` + 圆柱/胶囊碰撞体近似碰撞箱；蜘蛛用扁盒体（1.4×0.9）。
- 数值集中放 `entity-stats.gd` 一张表（生命/攻击/移速/掉落），别散在场景里。
- 骷髅伤害是箭伤害，由箭速度与命中距离决定，与近战分离。
- 蝙蝠无掉落可先不做掉落路径；鸡的"下蛋"可降级为装饰。


## 2. AI 架构（goal-selector）

机制（Java 反编译/Yarn javadoc 层面，Wiki 无独立 `/wiki/AI` 页，以下以 Fabric javadoc + 社区技术文档为准）：

- 每只 Mob 有两个选择器：`goalSelector`（日常行为）与 `targetSelector`（索敌）。
- Goal 注册时带整型优先级，**数值越小越优先**；优先级只用于"抢占运行中的目标"，不影响 tick 顺序。
- 每个 Goal 声明一组互斥标志（Control：MOVE / LOOK / JUMP / TARGET）；同标志目标不能同时运行，运行中目标只能被**优先级更小**且标志冲突的同控目标 `canStart()==true` 时替换；同优先级不可互相替换。
- Goal 生命周期：`canUse()`（能否开始）/ `canContinueToUse()`（能否继续）/ `tick()`（每刻执行）/ `start()` / `stop()`；部分 Goal（如 RandomStroll）对 `canUse` 做概率随机以避免抖动。
- 决策节拍：目标选择器并非每刻全量评估，新目标启动评估按计数器错开（`curRate` 递增、按优先级间隔取样，社区共识约每 1–2 tick 扫一部分），运行中目标每刻 `tick()`（中置信，以 Fabric javadoc `GoalSelector` 描述为准）。
- 新版实体（村民、猪灵等）改用 Brain（感知→活动→行为），主世界基础怪仍是 Goal（高置信，来源 [mcbbs 聊聊生物和 AI](https://mcbbs.10961096.xyz/post/1285618#1)）。

来源：[Yarn GoalSelector javadoc 1.21.5](https://maven.fabricmc.net/docs/yarn-1.21.5+build.1/net/minecraft/entity/ai/goal/GoalSelector.html)（已打开搜索摘要，页面内容完整引出，高置信）、[SmartBrainLib wiki: How do Goal Selectors Work](https://github.com/Tslat/SmartBrainLib/wiki/How-do-Goal-Selectors-Work)、[variedmc Entity Goal System](https://docs.variedmc.cc/en/modpack/kubejs/1.20.1/Introduction/Entity/Goal.md)。

各怪目标清单（优先级 | Goal，来自老版反编译 + 社区共识，1.21 细节**待补**；羊为被动模板示例）：

| 实体 | goalSelector | targetSelector |
|---|---|---|
| 通用怪模板 | 0 FloatGoal；1–2 melee/ranged 攻击；2 附近玩家 <8 格快走（僵尸/苦力怕为旧数据）；3 RandomStroll；4 LookAtPlayer(8格)；4 RandomLookAround | 1 HurtByTarget；2 NearestAttackableTarget(Player)（蜘蛛/末影人有额外条件） |
| 羊 | 0 Float；1 Panic；2 Breed；3 Tempt(小麦)；4 FollowParent；5 EatBlock；6 WaterAvoidingRandomStroll；7 LookAtPlayer；8 RandomLookAround | 无 |
| 骷髅 | 0 Float；2 RangedBowAttack；5 阳光下找阴影 / RandomStroll；LookAtPlayer 等 | HurtByTarget；NearestAttackableTarget(Player) |
| 苦力怕 | 0 Float；1 Swell（2 格内且视野有玩家）；2 逃离被点燃后伤害源；3 RandomStroll；LookAtPlayer | NearestAttackableTarget(Player)（仅活体、非猫/豹猫） |
| 蜘蛛 | 0 Float；2 LeapAtTarget + MeleeAttack；RandomStroll 等 | AttackPlayer（亮度条件门控）；HurtByTarget |
| 被动（牛/猪/鸡） | Float；Panic；Breed；Tempt；FollowParent；Stroll；LookAt；RandomLook | 无 |

### 实现要点（给 Godot 实现者）
- 做一个通用 `Goal` 基类（`can_start()/can_continue()/tick()` + `controls: Array[StringName]`）和一个 `GoalSelector` 容器，直接复刻标志互斥。
- 决策评估放进 `_physics_process` 但按优先级错开计数器，别每帧全量评估。
- 用状态机映射优先级结果：wander / chase / attack / flee / panic。
- 索敌用球形 + 视线 raycast（16 格），每 10 tick 更新一次即可。


## 3. 刷怪规则（Spawning）

| 数值/规则 | 值 | 来源 | 备注 |
|---|---|---|---|
| 敌对生成光照 | 主世界敌对需方块光照 0；天空光以 `天空光/32` 概率压制，最终光照须 ≤ 随机数(0–7)（即最高 ≤7 量级，1.18+ 实质要求方块光 0） | [wikily.gg mob-spawning](https://wikily.gg/minecraft/charts/mob-spawning)（镜像 Minecraft Wiki） | 1.18 后地下实际要求方块光 0，地表夜晚靠天光衰减 |
| 与玩家距离 | 生成点距玩家 24–128 格；128 格外区块不尝试生成 | 同上 | 刷怪笼豁免 24 格 |
| 生物上限（每类别） | cap × 范围内区块数 / 289；单人基准：敌对 70、被动 10、环境(蝙蝠) 15、水生 5 | [minecraft.wiki/w/Spawning § Spawn cycle](https://minecraft.wiki/w/Spawning)（中置信） | 已命名/驯服生物不计入 |
| 尝试频率 | 每刻每区块每类别试 1 个随机位置；动物每 400 tick（20 秒）才试一次 | 同上（wikily 镜像，中置信） | — |
| 群体大小 | 敌对一次最多 3 群，每群 1–4 只（僵尸 4、蜘蛛 4、骷髅 4）；同群个体水平相距 ≤5 格 | [Zombie](https://ja.minecraft.wiki/w/Zombie)、Spider（同上镜像） | 骷髅蜘蛛等附特殊条件（蜘蛛需 3×3×1.5 空间，末影人需 3 格高） |
| 被动生成 | 新区块约 10% 概率带动物群（成群最高 4 只，生成于最高不透明方块、上方两格透明）；已探索区块草地生成需**亮度 ≥9 且草方块** | [Spawn § Animal spawning](https://minecraft.wiki/w/Spawn)（经 [gaming.stackexchange 引用](https://gaming.stackexchange.com/revisions/4e850295-83e7-43d7-a947-8ef792ba8c6c/view-source)，中置信） | 蘑菇岛/深暗之域除外。**现状（票 R2-10，2026-12-09）**：真实游戏此前从未登记任何原版生物 def（清单漏 `entities`），现已补；新区块按 `spawn_gen_passive_chance` 0.1 成群 4 只且不受 10 只类别上限封顶；周期性刷新要求草方块、不要求亮度 ≥9；马 / 驴的群规模未按原版 2–6 / 1–3 区分；动物在玩家 `entity_tick_range`（80 格）外不 tick（原版为方形模拟区域，缺省 12 区块）；水生 / 环境生物没有地形生成 |
| 消失 | 距最近玩家 >128 格立即移除；32–128 格间随机消失（30 秒无玩家靠近后每刻 1/800）；动物不消失 | wikily 镜像（中置信） | — |
| 白天燃烧 | 僵尸/骷髅/僵尸马/溺尸（水下不烧）：天光 12+ 且无遮阳方块（头盔可挡骷髅）时着火；苦力怕/蜘蛛/末影人不烧 | [Zombie](https://ja.minecraft.wiki/w/Zombie)（中置信） | 亡灵额外属性：对治疗药水受伤、受伤害药水治疗、被伤害 "undead" 类 |
| 难度对伤害 | 同一怪三档固定伤害（见 §1 表），非统一倍率；和平难度敌对生物不生成且移除 | [Zombie](https://ja.minecraft.wiki/w/Zombie)、wikily mob-spawning | 部分机制（如饥饿致死）只在困难档生效 |

### 实现要点（给 Godot 实现者）
- 刷怪循环独立于渲染：每秒扫一遍玩家周围 24–128 环带的黑暗位置，按上限表投点。
- 亮度阈值做成常量：敌对 `block_light==0`（简化为光照 ≤7 亦可，注明简化）。
- 白天燃烧用"太阳角度 + 方块上方是否透光"判定，火焰只做伤害不做真实火焰方块。
- 生物上限按类别计数器实现，与玩家距离挂钩的消失定时器单独跑。
- **当前实现的事实（票 R2-12 登记，2026-12-09）：mob 不持久化**。`McEntities._save_list` 只收掉落物与经验球；世界结束时实体全部清场（`world_ended`）。重进后，未被玩家改动的列由地形生成按种子确定性重建动物群；被玩家改动过的列读档时不重建，这些列里的动物重进后消失（不增长，只是少）。与原版的差距：原版 mob 随区块存档。对齐需要 mob 入档，难点是实体的 `data` 里存着节点引用（`hurt_by` / `target` / `owner`），要按实体 id 序列化；另开票处理。


## 4. 战斗（攻击冷却 / 击退 / 暴击 / 无敌帧）

伪代码口径：`T = 20 / attackSpeed`（tick）。

| 数值/规则 | 值 | 来源 | 备注 |
|---|---|---|---|
| 攻击冷却时间 | `T = 20 / attackSpeed`：空手 attackSpeed 4 → 5 tick（0.25s）；剑 1.6 → 12.5 tick（0.625s）；斧 1（ 木0.8→石0.9→铁1→钻1→金1）→ 20 tick；镐 **1.2**（16.7 tick）/锹 **1.0**（20 tick）/锄 木/石/金 1.0（铁+ 4.0）〔复核修正 2026-12-03，来源：wikily.gg 工具表 + Prima 攻速表，原 2/2/1 无依据〕 | [Damage § Attack cooldown（fandom 镜像）](https://minecraft.fandom.com/wiki/Damage#Attack_cooldown)（经 Spigot 引帖完整引出公式，高置信公式） | BE 无冷却 |
| 伤害随充能比例 | `mult = 0.2 + ((t + 0.5) / T)^2 * 0.8`，clamp 0–1（t=自上次攻击/切换物品的 tick 数） | 同上（高置信公式） | 未充满最低打 20% |
| 满充能门槛 | 暴击、横扫、冲刺击退均需充能 > 0.9 | [wikily Combat](https://wikily.gg/minecraft/combat)（中置信） | — |
| 基础击退 | 受击实体水平初速约 0.4 格/tick 方向沿攻击者视线，垂直 +0.4（近似，社区反编译值 0.4/0.4，中置信） | [Damage § Knockback（fandom）](https://minecraft.fandom.com/wiki/Damage#Knockback)（中置信） | 击退后目标进入 10 tick 击退冷却 |
| 冲刺击退加成 | 疾跑中近战命中：水平击退大幅加成（约 +0.5，且优先级高于普通击退），需充能 >0.9 | 同上（中置信） | 击退附魔 I/II：水平 +105%/+190% |
| 暴击 | 下落中且充能 >0.9 → 伤害 ×1.5（附魔加成不参与乘算）；攀爬/水中/骑乘/疾跑/失明禁用；目标须为活体 | [wikily Critical hit](https://wikily.gg/minecraft/combat/critical-hit)（中置信） | 粒子为星形 |
| 无敌帧（受击后伤害免疫） | 受伤后 `invulnerable_time = 10 tick（0.5 s）`；期间再次受伤：取两次原始伤害差值，>0 才补差伤但**不重置计时**（只更新 lastHurt），≤0 完全免疫；无效攻击不扣武器耐久〔复核修正 2026-12-03，来源：minewiki.pl 镜像 Damage § Immunity〕 | [Damage（fandom 中文完整引出）](https://minecraft.fandom.com/zh/wiki/%E4%BC%A4%E5%AE%B3)（高置信） | 受击变红即此状态 |
| 盾牌 | （只列名）盾牌格挡：举盾时格挡正面近战/箭，冷却 25 tick。 | [minecraft.wiki/w/Shield](https://minecraft.wiki/w/Shield)（中置信） | 不展开 |
| 怪物对玩家伤害 | 见 §1 表：僵尸 2.5/3/4、蜘蛛 2/2/3、末影人普通 7、苦力怕爆炸按距离衰减 | 同 §1 | 爆炸伤害 `max = 威力×(1−距离/威力×2)×暴露系数` 近似，见 [Explosion](https://minecraft.wiki/w/Explosion) |

### 实现要点（给 Godot 实现者）
- 冷却表做成 `attack_speed` 属性，伤害倍率按上面公式逐帧算，UI 进度条读充能值。
- 无敌帧用"比较新旧原始伤害取差值"实现，不是简单免疫开关，否则连续快攻会过强。
- 击退写在受害者侧：`velocity += dir*0.4 + up*0.4`，疾跑命中加成、击退附魔是攻击者侧修饰。
- 暴击判定只需要：`on_floor==false and falling and charge>0.9 and not sprinting`。


## 5. 模型与动画约定

**几何声明**：Java 侧实体模型为代码硬编码（ModelPart 尺寸），Wiki 无逐部件数值页；**以下几何以 Bedrock 资源包 JSON（`models/entity/*.geo.json`，格式 1.12.0+）为可导入来源**，坐标为模型像素（1 px = 1/16 格）。置信度：部件尺寸为经典玩家模型既定值（高置信共识），Bedrock JSON 具体条目中置信。

### 玩家/人形（僵尸、骷髅同骨架）

| 部件 | 尺寸(px, W×H×D) | 锚点 | 备注 |
|---|---|---|---|
| 头 Head | 8×8×8 | 颈部（-8,0,0 上方） | 眼高 ≈1.62 格 |
| 身体 Body | 8×12×4 | 髋部 | — |
| 左/右臂 Arm | 4×12×4 | 肩（僵尸/骷髅双臂前举 90°） | 玩家臂 4 宽，Steve |
| 左/右腿 Leg | 4×12×4 | 髋两侧 | — |
| 总高 | 32 px ≈ 1.875 格（瘦模型 1.8） | — | 与碰撞箱 0.6×1.8/1.95 对应 |

### 常见怪部件

| 实体 | 部件要点 |
|---|---|
| 苦力怕 | 头 8×8×8 + 身 8×12×4 + 4 条短腿 4×6×4（前后左右各一，高 6 px）；无臂 |
| 僵尸 | 同玩家骨架（4 px 臂），双臂前举 |
| 骷髅 | 同玩家骨架但臂/腿改 2 px 宽（细臂细腿），持弓 |
| 蜘蛛 | 头 8×8×8 + 身段（胸 **10×8×10**（1.19+ body0）+ 腹 **10×10×10**（body1）+ 颈 6×6×6）+ 8 条腿（**16×2×2**，右腿 16 px 段、左腿 16 px 段，分 4 对 3 段式）；整体 1.4×0.9 格〔复核修正 2026-12-03，来源：ModelSpider 1.7 源码（javatips.net），原 6×12×10/12×10×12 无依据；M1 可只用碰撞箱 1.4×0.9〕 |
| 牛 | 身 12×18×10，头 8×8×6 带 4×3 角，4 腿 4×12×4 |

来源：Bedrock 资源包 `models/entity/`（[minecraft.wiki/w/Model](https://minecraft.wiki/w/Model) § Bedrock model format，中置信；数值为社区/资源包 JSON 通行值，中置信）。

### 原版动画清单（时长/姿势，中置信——动画数据在模型类代码与资源包动画 JSON 中，Wiki 无完整表）

| 动画 | 时长/方式 | 姿势要点 |
|---|---|---|
| 行走 | 速度驱动，`limb_swing` 按移距累计 | 四肢绕 X 轴正弦摆动（臂腿反相），幅度随速度 |
| 疾跑 | 同行走，幅度/频率更大 | 身体前倾约 30°，头随视角 |
| 攻击（挥臂） | 6 tick（0.3 s）固定回摆 | 单臂绕 X 轴向后拉起再甩下 |
| 受伤 | 5 tick 变红闪烁 | 模型整体染红（`hurt_time`），无位移 |
| 死亡 | 20 tick 内绕 Z 轴旋转 90° 倒下 + 缩小消失 | 倒地后 10 tick 开始透明化，随后出烟雾粒子 |
| 待机 | 头部随机环视（LookAt/RandomLook 目标驱动） | 头绕 Y 轴缓动；苦力怕引信时膨胀 1.5×→2× 白闪 |
| 蜘蛛腿 | 恒定相位摆动 | 8 腿按对交替翻转 |

### 实现要点（给 Godot 实现者）
- 直接用 BoxMesh 拼部件：`MeshInstance3D(8/16 尺寸)` 挂在 Bone/Node3D 锚点上，纹理用每面 UV 的材质或干脆纯色。
- 走路摆动是纯 sin 摆腿，`swing = sin(phase) * amp * speed_factor`，别做骨骼动画文件。
- 死亡动画：`rotate_z(90°) + scale 渐隐` 20 tick；受伤红色用材质 `modulate`/`shader` 闪 5 tick。
- 苦力怕引信：scale 1→2 白色闪烁 30 tick，爆炸半径 3 格。
