# redstone-vanilla-1.21.4.md — 红石家族原版口径事实表（Java 1.21.4）

> **用途**：[红石完备化计划](../redstone-completeness-plan.md)里每一个玩法数值与行为口径的唯一落值来源。计划只引用本文的编号（F 表），不另抄数值。
> **编号规则**：形如 `FT16`——`F` 加分组字母加序号。分组：G 通用规则、P 电源、T 传输、M 机关、C 容器类机关、R 铁轨与矿车、S 可被比较器测量的方块、W 红石线连接、O 矿石（不产生红石信号、只是状态能被侦测器看到的方块）。带上 `F` 是为了不和待修清单的编号（E、R、CAP、AG、TG）或严重度标签（P2 / P3）混淆；本文里不出现待修清单的编号。
> **来源**：Minecraft Wiki 官方站（`minecraft.wiki`），2026-12-18 经 `api.php?action=parse&prop=wikitext` 取原始 wikitext，逐页记 `revid`（见 §10）。只取 **Java Edition** 口径，标 `(be)` 的句子一律不采。
> **名称**：原版的两种线（方块 `minecraft:tripwire` 与 `minecraft:tripwire_hook`）在本文里写英文名 tripwire 与 tripwire 钩——仓库的文档黑话扫描会拦它们的中文名，新文档一律用英文名。
> **版本注意**：wiki 是活页面，描述的是最新版本。已逐页扫过 History 段里 1.21.5 之后的条目（§10 末），与本文引用口径相关的改动为零（2026-12-18 晚补抓的 Redstone Ore 与 Redstone components 两页同样扫过）；1.21.5 之后才加入的内容（铜傀儡、鹦鹉螺、硫磺立方体、铜箱歌单、命令方块新设置、发射器数据驱动化）不属于 1.21.4，本文不收。
> **本地一手数据**：`godot/packs/vanilla/raw/` 下的 1.21.4 client.jar 数据（blockstates、models、tags、recipe）在相关条目里直接引用。
> **核对状态**：`✅` 原文核到数值；`△` 原文只给了定性说法、没有数值，落值前要另核；`○` 本文未覆盖。引擎现有值是否一致写在最后一列（`引擎值` 取自 `godot/packs/vanilla/rules/rules.json` 与源码常量）。

## 1. 通用规则（G）

| # | 事实 | 原文摘句（页 · revid） | 状态 | 引擎现状 |
|---|---|---|---|---|
| FG1 | 游戏刻 = 1/20 秒；红石刻 = 2 游戏刻，只是社区叫法，引擎里没有这个硬编码单位 | "There is no 'redstone tick' hard-coded unit in the game's engine." · Chunk tick · 3946003 | ✅ | 一致（20 Hz 时钟） |
| FG2 | Java 每游戏刻最多执行 65,536 个计划刻；计划刻分 block tick 与 fluid tick，先按优先级再按排程顺序；中继器 / 比较器 / 红石火把的计划刻有 −3…−1 的优先级，其余方块为 0 | "the maximum number of scheduled ticks per game tick is 65,536" · Chunk tick · 3946003 | ✅ | 无通用计划刻队列（时钟 / 流体 / 红石三套） |
| FG3 | 信号强度是 1–15 的整数；强度不影响机关的行为（活塞伸出的长度与速度、灯的亮度都与强度无关） | "A redstone signal has a 'signal strength', which is an integer between 1 and 15." · Mechanics/Redstone · 3942076 | ✅ | 一致（`redstone_max_power` 15） |
| FG4 | 导电方块被充能的三种来源：指向它或放在它上面的带电红石线；指向它的带电中继器 / 比较器；能给方块充能的电源 | "A block can be powered by: powered redstone dust pointing into, or lying on top of a block; a powered redstone repeater, or redstone comparator pointing into a block; a redstone power component that is capable of powering a block" · Mechanics/Redstone · 3942076 | ✅ | 2026-12-18 起红石线按指向供电：它指向的格，加上它脚下那一格（`internal/redstone_engine.gd` 的 `_wire_feeds`） |
| FG5 | 强充能方块：能给相邻红石线（含方块上面与下面的线）供电，并激活相邻机关、给背向它的中继器 / 比较器供电；被电源、带电中继器或带电比较器充能即为强充能 | "A block becomes strongly powered by being powered by a redstone power component, a powered redstone repeater, or a powered redstone comparator." · Mechanics/Redstone · 3942076 | ✅ | 强充能只来自电源 / 中继器 / 比较器，一致；但被强充能方块的**相邻实心块**也被当作带电（多传一层） |
| FG6 | 弱充能方块：不能给相邻红石线供电，但**仍然**激活相邻机关、给背向它的中继器 / 比较器供电；只被红石线充能即为弱充能 | "A block that is weakly powered cannot power adjacent redstone dust, but can still activate adjacent redstone mechanisms, and power redstone repeaters and redstone comparators facing away from the block." · Mechanics/Redstone · 3942076 | ✅ | 导电机关（活塞 / 灯 / 发射器等）不吃弱充能（`_charged` 对实心方块只看 `_base_power`） |
| FG7 | 机关被激活的四条规则：① 相邻的带电电源（含上下）——例外：火把不激活它附着的一方，活塞不被正前方的电源激活；② 相邻的带电导电方块（强或弱皆可，含上下）；③ 指向它的带电比较器或中继器；④ 指向它的带电红石线，或放在它上面的带电红石线（**不包括**它下面的线）；不指向它的相邻红石线不激活 | "a mechanism component is not activated by adjacent powered redstone dust that is not configured to point at it." · Tutorial:Quasi-connectivity · 3883941 | ✅ | 仍没有统一的「是否被激活」判定；第 ④ 条已落实（2026-12-18 起：指向它的线、它上面的线才算，指向别处的相邻线不算）；强弱不分见 FG5、FG6 |
| FG8 | 准连通性（QC）只属于发射器、投掷器、活塞：能激活其上方那一格的东西都能激活它，哪怕上方是空气或非导电方块；合成器不受 QC 影响 | "Despite a functional similarity to dispensers and droppers, crafters are not affected by quasi-connectivity." · Tutorial:Quasi-connectivity · 3883941 | ✅ | 2026-12-18 起已实现（只做立即型）：`rule("redstone_qc")` 里的角色〔vanilla 登记 piston、dispenser、dropper〕在上方那一格带电时也被激活，上方是空气或非导体也一样；漏斗、反应方不在表里 |
| FG9 | QC 分两种：立即型（信号源能更新到两格外的活塞）与更新型（活塞要等到附近有方块更新才动作，BUD 开关的原理）；红石元件只把更新发给曼哈顿距离两格以内的方块 | "redstone components only update other blocks a maximum of two spaces away (by taxicab distance)" · Tutorial:Quasi-connectivity · 3883941 | ✅ | 只做立即型：元件改态后对曼哈顿距离两格以内的活塞、发射器、投掷器直接唤醒（`internal/redstone_runtime.gd` 的 `_fan_out`）；更新型（BUD 开关）不做，是已知偏差 |
| FG10 | 不导电的整块方块：红石块、侦测器、活塞、TNT；漏斗、楼梯、半砖、玻璃、墙、栅栏不导电 | "Blocks of redstone, observers, and pistons are full solid blocks made of materials with the solid-blocking property, but are non-conductive." · Mechanics/Redstone · 3942076；"Walls, fences, glass, slabs, hoppers, and stairs are non-conductive" · Redstone Torch · 3931211；"TNT is a non-conductive (transparent) block and cannot be powered." · TNT · 3942635 | ✅ | 导电性按「满块 + 不透明度 15 + 非角色 − 非导体表」判：TNT 已登记为非导体，活塞仍被当成导体 |
| FG11 | 会主动让红石线连向自己的特殊方块：标靶、唱机 | "Target blocks, pistons(bedrock only), bells(bedrock only) and jukeboxes are unique in that they connect to adjacent redstone dust." · Mechanics/Redstone · 3942076 | ✅ | 无连接概念 |
| FG12 | 方块更新的传播距离：电源与铁轨类为曼哈顿距离两格；按钮 / 压力板 / 拉杆等附着类还会更新其附着块的相邻格；比较器另可被两格内容器的变化更新 | "The following redstone components produce block updates up to two blocks away by taxicab distance" · Mechanics/Redstone · 3942076 | ✅ | 唤醒 = 结算编辑唤醒该格 + 邻居更新逐格唤醒 + 登记表转发（两格，需中间隔实心导体）；2026-12-18 起线、火把、中继器、比较器等元件改态后另对两格内的活塞与容器直接唤醒（准连通性的立即型，FG9） |

## 2. 电源（P）

| # | 事实 | 原文摘句（页 · revid） | 状态 | 引擎现状 |
|---|---|---|---|---|
| FP1 | 拉杆：可贴在完整不透明方块的顶 / 侧 / 底；激活时给相邻红石线 15、给背向它的中继器 / 比较器 15、**只强充能它的附着块**、激活相邻机关 | "strongly powers its attachment block to power level 15 (only if the attachment block is a full solid opaque block)" · Lever · 3941448 | ✅ | 拉杆全向按强充能处理（`redstone_engine.gd:36-37`）；只能放地上 |
| FP2 | 石按钮持续 20 游戏刻（1 秒），木按钮 30 游戏刻（1.5 秒）；按钮只强充能附着块 | "A stone button stays on for 20 ticks (1 second), while a wooden button stays on for 30 ticks (1.5 seconds)." · Button · 3810413 | ✅ | 石按钮 20 一致（`redstone_button_ticks` 20）；无木按钮；全向强充能 |
| FP3 | 压力板：实体碰撞箱与板的 1/4 格高空间相交即激活；激活后**定期**复查是否还有实体；给相邻方块弱充能、**只强充能下方的方块** | "While active, a pressure plate provides weak power to its direct neighbors and strong power to the block below itself." · Pressure Plate · 3901929 | ✅ / `△` 复查周期无数值 | 全向强充能；触发体为半径 0.5 的球；只认生物与玩家层 |
| FP4 | 石压力板不能被矿车触发（但能被矿车里的乘客触发）；木质 / 测重板可被绝大多数实体触发（含物品、箭、经验球） | "a stone pressure plate cannot be activated by a minecart, but it can be activated by the minecart's passenger" · Pressure Plate · 3901929；"Light weighted pressure plates can be activated by most entities (including players, mobs, items, arrows, experience orbs, fishing bobs, etc.)" · Weighted Pressure Plate (Light) · 3944100 | ✅ | 橡木压力板不被掉落物触发 |
| FP5 | 轻型测重压力板：信号 = 板上实体数（封顶 15，15 个及以上都是 15）；重型：信号 = 实体数 ÷ 10 向上取整（1–10 个 → 1，141 个及以上 → 15）；都数实体不数物品个数 | "emit a redstone signal strength that is equal to 1/10 of the amount of entities on top of them (rounded up to the nearest integer), up to a maximum power level of 15" · Weighted Pressure Plate (Heavy) · 3839266 | ✅ | 无此方块 |
| FP6 | 红石火把：附着块带电即熄灭（贴在侧面时看后面、放在顶上时看下面）；任何强度 1–15 的输入都输出 0，输入 0 输出 15；改变状态要 2 游戏刻；不响应部分 2 刻脉冲 | "A redstone torch takes 2 game ticks (0.1 seconds barring lag) to change state." · Redstone Torch · 3931211 | ✅ | 一致（`redstone_torch_delay` 2） |
| FP7 | 点亮的红石火把**只强充能它上方的方块**，对其它相邻方块（除附着的一方）都是弱充能；只能贴在方块顶面或侧面，不能贴底面 | "A lit redstone torch strongly powers the block above itself and weakly powers its other direct neighbor blocks, excluding the one it is attached to." · Redstone Torch · 3931211 | ✅ | 全向按强充能；只有落地火把 |
| FP8 | 火把烧毁：60 游戏刻内被迫熄灭超过 8 次即烧毁——冒烟并熄灭，此后忽略一切改态直到最近 60 刻内的改态次数少于 8；Java 下可能在 160 刻后尝试重新点亮；收到方块更新会重新点亮 | "A redstone torch experiences 'burn-out' when it is forced to turn off more than eight times in 60 game ticks (3 seconds)." · Redstone Torch · 3931211 | ✅ | 2026-12-18 起已实现：`rule("redstone_torch_burnout")` = 窗口 60 刻 / 8 次 / 160 刻后重试。窗口内的熄灭时刻只在内存；重试计时随存档走（方块数据 `mc:tick`，种类 `torch_restart`）。烧毁后忽略改态，到点重亮，窗口已过时收到方块更新也重亮。原版「是否排 160 刻后的重试」取决于造成烧毁的更新链（MC-120938），这里一律排。冒烟粒子未做 |
| FP9 | 红石块：对相邻方块只提供**弱**充能 15；不需要支撑、可被活塞推动；Java 下可作比较器的侧输入 | "Blocks of redstone provide weak power to their direct neighbors at signal strength 15." · Block of Redstone · 3846676 | ✅ | 全向按强充能 |
| FP10 | 侦测器：检测它面向的那一格的形状更新（方块状态变化、放置、破坏），延迟 2 游戏刻后发出 15 强度、持续 2 游戏刻的脉冲；不导电；不切断红石线 | "An observer has a delay of 2 game ticks (0.1 seconds), then emits a redstone signal for 2 ticks." · Redstone components · 3945764；"the observer emits a redstone pulse of strong power at signal strength 15 for 2 game ticks" · Observer · 3939955 | ✅（Redstone components 页 Effect 段另有一句写 "a 1tick pulse"，与同页 Activation 段和 Observer 页的 2 刻矛盾，取 2） | 延迟 2、脉冲 2，一致（`redstone_observer_delay_ticks` / `redstone_observer_pulse_ticks` 2；`godot/tests/unit/test_redstone_live.gd::test_observer_waits_two_ticks_then_pulses_for_two_ticks` 按刻断言） |
| FP11 | 侦测器被活塞移动后也会发一次脉冲（未激活时按常规延迟输出；正在输出时被移动则改为熄灭） | "Observers also emit a pulse after getting moved by pistons" · Observer · 3939955 | ✅ | 未实现 |
| FP12 | 标靶：被大多数投掷物击中后发 8 游戏刻的脉冲，箭与三叉戟为 20 游戏刻；强度 1–15，越靠近方块中心越强；被击中时改 `power` 状态（侦测器可测）；是电源也是导体，会吸引红石线连向自己 | "When struck by most projectiles, the target emits redstone power for 8 game ticks. Arrows and tridents instead cause the target to emit power for 20 game ticks" · Target · 3926187 | ✅ | 无此方块 |
| FP13 | 阳光探测器：高 3/8 格，Java 下不能被活塞推动；使用可切换倒置模式；输出与时刻、天气、天光暴露、内部天光有关，每 20 游戏刻更新一次（游戏时间被 20 整除时）；向六个方向发弱充能；非倒置模式在地狱与末地恒为 0；倒置模式输出 = 15 − 内部天光；天光 15 时各时刻的输出见该页表格 | "The output signal of daylight detectors is updated once every second" · Daylight Detector · 3944798 | ✅ / `△` 天光低于 15 时的折算公式该页未给 | 无此方块 |
| FP14 | 陷阱箱：27 格（大箱 54）；被玩家打开时激活，强度 = 同时打开的玩家数（封顶 15）；给背向它的中继器 15；**只强充能它下方**的方块；不给背向它的比较器供电，但比较器能读它的满度 | "strongly powers any full solid opaque block beneath the trapped chest to a power level equal to the number of players or copper golems accessing the trapped chest" · Trapped Chest · 3933519 | ✅ | 无此方块（铜傀儡一句为 1.21.5 之后内容，不计） |
| FP15 | tripwire 钩：须与一根 1–40 格的tripwire直线和另一个面对它的tripwire 钩组成回路；实体与tripwire相交即激活；tripwire被破坏时钩子发 5 红石刻（10 游戏刻）脉冲（剪刀破坏除外）；激活时**只强充能附着块** | "A tripwire hook also activates for 5 redstone ticks (0.5 seconds, barring lag) when any of its tripwires are destroyed, except when shears are used to destroy the tripwire." · Tripwire Hook · 3810426 | ✅ | 无此方块 |
| FP16 | tripwire本身不产生红石信号；激活后给自己排一个 10 游戏刻后的计划刻复查是否仍有实体 | "the activated tripwire schedules a block tick at its own position to be processed 10 game ticks later" · Tripwire · 3908741 | ✅ | 无此方块 |
| FP17 | 铜灯：不导电；被红石信号上升沿翻转 `lit`，`powered` 跟随供电；比较器读它：亮 = 15、灭 = 0 | "Upon receiving a redstone signal (rising edge), the bulb toggles its lit state" · Mechanics/Redstone · 3942076；"emits a signal strength of 15 if the bulb is lit, regardless of oxidation" · Copper Bulb · 3921871 | ✅ | 无此方块 |
| FP18 | 避雷针：被闪电击中时发出 8 游戏刻、强度 15 的脉冲，并强充能它附着的方块；Java 下重定向半径 128 格内的闪电（须是该列最高方块） | "A lightning rod emits a redstone pulse, and strongly powers the block it's attached to, at level 15 for 8 game ticks (0.4 seconds) when struck by lightning." · Lightning Rod · 3938810 | ✅ | 无此方块 |
| FP19 | 幽匿感测体：8 格球形范围内检测振动，振动信号每刻传 1 格，到达后激活 30 游戏刻，之后有 10 游戏刻冷却；强度 = max(1, 15 − floor(15 / 检测半径 × 距离))；校准幽匿感测体半径 16、激活 10 刻、冷却 10 刻，可按频率过滤 | "the sensor is activated for 30 game ticks" · Sculk Sensor · 3942132；"is activated for 10 game ticks after detecting a vibration instead of 30 game ticks" · Calibrated Sculk Sensor · 3942129 | ✅ | 无此方块、无振动系统 |
| FP20 | 唱机：播放唱片时发 15 强度信号，曲目结束或取出唱片即断；会锁住相邻漏斗；比较器按唱片种类输出 1–15，唱片留在里面就持续输出 | "A redstone signal of strength 15 is emitted while music from a disc is playing" · Jukebox · 3937000 | ✅ | 无此方块 |

## 3. 传输（T）

| # | 事实 | 原文摘句（页 · revid） | 状态 | 引擎现状 |
|---|---|---|---|---|
| FT1 | 红石线可放在导电方块、萤石、倒半砖、玻璃、倒楼梯、漏斗上；自动连向相邻的电源与传输元件的连接点，也连向高一格或低一格的相邻红石线——**除非下方那根线的上方有导电方块** | "Redstone wire also configures itself to point toward adjacent redstone wire one block higher or lower – unless there is a conductive block above the lower redstone wire." · Redstone Dust · 3939978 | ✅ | 2026-12-18 起按连接走，不再六邻洪泛：四向属性 `north / south / east / west`，斜坡连接与导电方块切断都已实现；连向哪些角色由 `rule("redstone_wire_connect")` 给 |
| FT2 | 只有一个相邻元件时连成指向它、同时指向反方向的直线；两个以上按需连成直线 / 拐角 / 十字；没有任何相邻元件时是一字形十字，可向四个方向供电；右键可切换成点，**点不给任何相邻的东西供电，只给脚下的方块供电** | "When there are no adjacent components, a single redstone wire configures itself into a plus sign, which can provide power in all four directions. By right-clicking, it can be changed into a dot, which does not provide power to any of the four directions." · Redstone Dust · 3939978 | ✅ | 2026-12-18 起已实现：十字 / 点 / 直线 / 拐角 / 上爬；右键在十字与点之间切换（包里 `use_block`）；点只给脚下的方块供电 |
| FT3 | 红石线不会自动连向机关（Java 例外只有活塞的背面与侧面，且仅基岩版） | "Redstone wire does not automatically configure itself to point toward mechanism components" · Redstone Dust · 3939978 | ✅ | 已实现：连接表 `redstone_wire_connect` 里没有机关，线不连向机关 |
| FT4 | 红石线重新配置后不会把这次变化通知周围的元件，除非同时改变了功率或别的元件带来一次更新（这是方块更新检测器的原理） | "When redstone wire is reconfigured after placement, it does not update other redstone components around it of the change unless that reconfiguration also includes a change in power level" · Redstone Dust · 3939978 | ✅ | 已实现（2026-12-18）：形状重算只唤醒线自己；功率变了的格子才唤醒四周 |
| FT5 | 红石线的供电来源：相邻的电源或强充能方块；中继器 / 比较器的输出；相邻的红石线（可高一格或低一格）。被低一格的线供电，或被坐在导电方块上的高一格的线供电；非导电方块不能把电向下传；两根线之间那一格必须是空气或非导电方块，导电方块会切断连接 | "A non-conductive block cannot pass power downward." "The block 'between' the two dust blocks must be air or non-conductive. A conductive block there 'cuts' the connection" · Redstone Dust · 3939978 | ✅ | 2026-12-18 起已实现：电从高处的线传到低处的线，要求高处那根线坐在导电方块上；两线之间那一格是导体时连接被切断 |
| FT6 | 红石线功率 0–15，每经过一格线降 1，最多传 15 格 | "Power level drops by 1 for every block of redstone wire it crosses." · Redstone Dust · 3939978 | ✅ | 一致（BFS 减 1） |
| FT7 | 放在导电方块上面、或指向导电方块的带电红石线给该方块**弱**充能；非导电方块不能被充能 | "Powered redstone wire on top of, or pointing at, a conductive block provides weak power to the block." · Redstone Dust · 3939978 | ✅ | 2026-12-18 起已实现：线脚下那一格（任何形状）与它指向的格被供电，指向别处的侧面不供电；强弱仍不分（FG5、FG6） |
| FT8 | 红石线被活塞推即被毁（掉落物），粘性活塞拉不动它 | "Redstone dust is destroyed when a piston tries to push it. It can't be pulled by sticky pistons." · Redstone Dust · 3939978 | ✅ | 按「有支撑即被毁」处理，一致 |
| FT9 | 原版红石线的方块状态是四个方向属性 `north / south / east / west`，取值 `none / side / up`，另加 `power` 0–15；渲染是 multipart：点 + 四条臂 + 四条上爬臂 | 本地 `raw/blockstates/redstone_wire.json`（multipart 9 段，模型 `redstone_dust_dot / side0 / side1 / side_alt0 / side_alt1 / up`） | ✅ | 2026-12-18 起与原版同名同值：四个方向属性取 `side / none / up`，`side` 是缺省值（刚放下还没算出形状的线就是十字），点显式存四个 `none`；渲染分 9 段（点 + 4 条平臂 + 4 条上爬臂），图集 48 槽 |
| FT10 | 中继器只从背面输入、从正面输出；可被背面的电源、带电红石线、指向它的带电中继器 / 比较器、带电导电方块（含导电机关）供电；给正面的红石线、背向它的中继器 / 比较器、任何导电方块供电，并激活它面向的机关 | "A redstone repeater transmits signals only from its back to its front" · Redstone Repeater · 3936788 | ✅ | 基本一致 |
| FT11 | 中继器初始延迟 2 游戏刻，每次使用加 2 刻，到 8 后回到 2 | "When initially placed, a redstone repeater has a delay of 2 game ticks." "Each use increases the repeater's delay by two ticks, to a maximum of eight, then reverting back to two ticks." · Redstone Repeater · 3936788 | ✅ | 延迟 1–4 档 × 2 一致；没有调档交互（恒为 1 档） |
| FT12 | 中继器把任何强度的输入还原成 15；被中继器充能的导电方块是强充能 | "A redstone repeater can 'repeat' a redstone signal, boosting it back up to power level 15." · Redstone Repeater · 3936788 | ✅ | 一致 |
| FT13 | 延迟 4–8 刻的中继器会把更短的正脉冲拉长到自己的延迟，并吞掉更短的负脉冲；Java 下 2 刻档也会拉长 0 刻与 1 刻脉冲 | "A repeater set to a delay of four to eight ticks increases the length of any shorter on-pulse to match the length of the repeater's delay, and suppresses any shorter off-pulse." · Redstone Repeater · 3936788 | ✅ | 2026-12-18 已修：到点点亮时输入已经回落，仍点亮并在一个延迟后排熄灭（短正脉冲被拉长到延迟，不再被吞掉） |
| FT14 | 中继器的计划刻规则：收到更新且输入带电 → 排一个点亮的计划刻；同一时刻只能排一个，已排时再排被忽略；到点时若已不带电则改排熄灭；被锁定的中继器忽略一切更新与计划刻 | "only one tick can be scheduled at a time, and any attempt to schedule a tick while one already exists is completely ignored. A locked repeater completely ignores all block updates and scheduled ticks." · Redstone Repeater · 3936788 | ✅ | 2026-12-18 已修：锁定时不取消已排的计时，到点时若仍被锁定则忽略这一次，解锁后按输入重排 |
| FT15 | 中继器可被指向它侧面的带电中继器或带电比较器锁定；锁定时输出不变 | "A redstone repeater can be 'locked' by another powered redstone repeater facing its side." · Redstone Repeater · 3936788 | ✅ | 一致 |
| FT16 | 比较器放置时背向玩家；信号从后输入、两侧输入、前输出；侧输入只接受强加在其侧面的信号，Java 下紧邻的红石块也算；任何变化都要 2 游戏刻才传到输出 | "It takes 2 game ticks for signals to move through a redstone comparator, either from the rear or from the sides." · Redstone Comparator · 3943647；"The side inputs must receive a signal from a transmission component (redstone dust, redstone repeater, redstone comparator), or a block of redstone. Other power components cannot power the side inputs." · Redstone components · 3945764 | ✅ | 比较器零延迟；放置后输出朝向玩家；侧输入已修（2026-12-18）：只认线 / 中继器 / 比较器 / 红石块，拉杆、火把这类电源不再算侧输入 |
| FT17 | 无侧输入时输出 = 后输入强度；比较模式：任一侧输入大于后输入则输出 0，否则输出后输入；作差模式：max(后 − max(左, 右), 0) | "output = max(rear − max(left, right), 0)" · Redstone Comparator · 3943647 | ✅ | 一致；没有切换模式的交互 |
| FT18 | 比较器可读它后面的方块，中间可隔一个导电块；中间那格若已被充到 15，输出恒为 15 | "The comparator may be separated from the measured block by a comparator-conducting block." · Redstone Comparator · 3943647 | ✅ | 不支持隔块读 |

## 4. 机关（M）

| # | 事实 | 原文摘句（页 · revid） | 状态 | 引擎现状 |
|---|---|---|---|---|
| FM1 | 活塞放置时朝向玩家；被充能后经起始延迟开始伸出，伸出耗时 2 游戏刻；最多推 12 格；路径上的实体会被推走，推不动的实体会被方块压入（实体眼高被压入时会窒息） | "The extension takes 2 game ticks to finish. When it extends, it pushes at most 12 blocks." · Piston · 3940777 | ✅ | 推 12 一致（`piston_push_limit` 12）；瞬时完成、不推实体 |
| FM2 | 活塞的起始延迟（Java）：0 或 1 游戏刻，取决于它是在哪一阶段被充能的；活塞推红石块去激活下一根活塞的链里，相邻两次动作相隔 3 刻 | "0 ticks if powered during the scheduled tick, random tick or block event phase; 1 tick if powered during the entity or block entity phase, or during player input handling." · Piston · 3940777 | ✅ | 无起始延迟 |
| FM3 | 活塞失去供电后经起始延迟开始收回，收回也耗时 2 游戏刻；伸出过程中掉电会中止伸出并开始收回，被推的第一块立即到位、其余继续走完 | "Like the extension, the retraction starts after a start delay and takes 2 game ticks to finish." · Piston · 3940777 | ✅ | 瞬时 |
| FM4 | 粘性活塞收回时只拉贴着活塞头的方块以及经粘液 / 蜂蜜粘在它上面的方块，不拉伸出时推过的其它方块；活塞头前方实体不被直接拉 | "A sticky piston pulls when it is unpowered." "but not any of the other blocks it may have pushed when it extended." · Sticky Piston · 3946208 | ✅ | 一致 |
| FM5 | 「吐块」：粘性活塞在伸出过程结束前掉电，被它推的方块不会被拉回（第一块直接到位，其余继续走完）；只对本次伸出确实推动过的方块成立 | "This behavior is intended and is referred to as 'block dropping' or sometimes 'block spitting'." · Sticky Piston · 3946208 | ✅ | 伸出耗时内掉电即吐块（`piston_move_ticks` 2）；活塞本身仍是瞬时到位 |
| FM6 | 粘液块与蜂蜜块被活塞移动时会带上相邻（不含斜向）的可移动方块；不能移动或会被活塞破坏的方块不粘；相邻方块被不可移动方块挡住时粘液块自己也不能动（活塞不伸出）；粘液与蜂蜜互不粘连；粘性是单向的：不被普通活塞拉，相邻的非粘方块被推时它不跟着动；12 格上限照常适用 | "Slime and honey blocks do not stick to each other." "Slime and honey blocks' stickiness is unilateral." · Piston · 3940777 | ✅ | 一致 |
| FM7 | 活塞不能推：不可推表里的方块、推进虚空或建筑上限之上、一次超过 12 格（Java 另有世界边界）；条件不满足则活塞不伸出 | "Pistons cannot push: ... Blocks into the void or above the build limit. ... More than 12 blocks at once." · Piston · 3940777 | ✅ | 基本一致；不可推表是 `piston_immovable_blocks` / 标签 + 库存方块 + 硬度 −1 + 已伸出的活塞 |
| FM8 | 红石灯被激活即刻点亮，Java 下断电后要 4 刻才熄灭；亮时方块光 15；它是不透明导电方块 | "A redstone lamp activates instantly, but takes 4 ticks (0.2 seconds) to turn off" · Redstone Lamp · 3939979 | ✅ | 点亮熄灭都是即时 |
| FM9 | 红石灯的激活方式：相邻电源（附着在它上面的火把除外，含上下）、相邻带电方块（强或弱，含上下）、指向它的中继器 / 比较器、指向它或在它上面的红石线或无方向的十字；指向别处的相邻红石线不激活 | "a redstone lamp is not activated by adjacent powered redstone dust that is configured to point away from it." · Redstone Lamp · 3939979 | ✅ | 不区分指向 |
| FM10 | 活板门、栅栏门：被激活立即打开、断电立即关闭；活板门每次改态占 1 游戏刻；已被激活的木质活板门 / 栅栏门仍可被玩家手动关上，并且要等断电再重新激活才会重新打开；栅栏门可被活塞推动 | "An activated wooden or copper trapdoor can still be closed by a player, and does not re-open until it receives a new activation signal" · Trapdoor · 3874242；"Fence gates can be moved by pistons." · Fence Gate · 3920437 | ✅ | 2026-12-18 起受红石控制：门 / 活板门 / 栅栏门在沿上开关（`redstone_reactors`），带电时手动关上后不自己弹开；栅栏门可手动开关。未做：活板门改态占 1 游戏刻 |
| FM11 | TNT：被红石信号激活时变成已点燃的 TNT 实体，引信 80 游戏刻；被爆炸引爆时引信为 10–30 刻的随机值；实体初始位置偏移 [+0.5, 0, +0.5]，初速向上 0.2 格每刻加随机水平 0.02；爆炸威力 4；TNT 不导电，被红石激活时不会经红石引爆相邻的 TNT | "If activated by fire or a redstone signal, or summoned by commands, primed TNT explodes after 80 game ticks (4 seconds)." · TNT · 3942635 | ✅ | 引信 80 一致（`tnt_fuse_ticks` 80）；打火石与红石都能点燃（钩子 `redstone_activate`）；TNT 不导电（`redstone_nonconductors`）。未做：被爆炸引爆的 10–30 刻随机引信 |
| FM12 | 音符盒导电；被红石充能、被使用、乐器 / 音高变化都会让面向它的侦测器发脉冲；声音传 48 格 | "Note blocks conduct redstone power" "An observer facing a note block will trigger whenever the note block is used, powered by redstone, or its instrument/pitch changes." · Note Block · 3942863 | ✅ | 无此方块 |
| FM13 | 钟：Java 下收到红石信号响一次；有 `powered` 状态，侦测器能测到它上电与断电；钟是透明方块、不能被充能；被活塞推即毁 | "bells ring one time upon receiving a redstone signal" "Bells are transparent blocks and cannot be powered." · Bell · 3948794 | ✅ | 有方块，无任何行为 |
| FM14 | 讲台：放着书并翻页时发 2 游戏刻、满强度的脉冲；比较器输出 = floor(1 + ((当前页 − 1) ÷ (总页数 − 1)) × 14) | "Lecterns holding a book emit a full-strength redstone pulse that is 2 game ticks long when a page is turned." · Lectern · 3925918 | ✅ | 有方块，无书与翻页 |
| FM15 | 合成器：九格 3×3；空格可禁用；收到红石信号后排一个计划刻，用九格里的原料合成并从前方弹出一件产物，前方是容器则转进去；不受 QC 影响；比较器输出 = 被禁用或有物品的格数（0–9）；Java 下不能被活塞推动；漏斗从下方取的是原料不是产物 | "unlike dispensers and droppers, crafters aren't affected by quasi-connectivity." "A crafter with every slot being disabled or containing an item (of any stack size) outputs a signal strength of nine through a comparator." · Crafter · 3933513 | ✅ / `△` 激活到出件的延迟原文为分数模板，未取到数值 | 无此方块 |
| FM16 | 命令方块：被相邻电源、带电方块、指向它的中继器 / 比较器、指向它或在它上面或无方向的红石线激活；只能由创造模式的操作员放置与破坏；界面要在开启作弊的世界里才打得开；权限等级 2；须游戏规则 `command_blocks_work` 为真；脉冲型执行一次，连锁型被触发且带电时执行，循环型带电时每刻执行一次；成功计数可被比较器读 | "Command blocks can only be placed or broken by an operator player in Creative mode." · Command Block · 3950285 | ✅ | 无此方块 |

## 5. 漏斗 / 发射器 / 投掷器（C）

| # | 事实 | 原文摘句（页 · revid） | 状态 | 引擎现状 |
|---|---|---|---|---|
| FC1 | 漏斗既不带电也不在冷却中时做三件事：把自己的一件物品推进它面向的容器；从上方容器拉一件进来；收集上方空间里的掉落物。顺序是**先尝试推，再看上方是不是容器** | "While a hopper is neither powered by a redstone signal nor in cooldown, it operates with three functions" · Hopper · 3933525 | ✅ | 一致 |
| FC2 | **推与拉在同一游戏刻内处理，推在拉之前**；之后进入 8 游戏刻冷却（每秒 2.5 件） | "Item pushes and pulls are processed in the same game tick, but pushes are processed before pulls." "After pulling and/or pushing items, a hopper enters an 8 game tick (0.4 seconds, barring lag) cooldown period" · Hopper · 3933525 | ✅ | 一致（`hopper_cooldown_ticks` 8；同一周期推 1 件又拉 1 件是原版行为） |
| FC3 | 收到红石信号时三种功能全停；解锁不影响冷却时间；被锁的漏斗仍可被投掷器、合成器和其它漏斗塞入物品，也可被下方漏斗抽走 | "When a hopper receives a redstone signal, all three of its functions stop" · Hopper · 3933525 | ✅ | 带电即锁，一致 |
| FC4 | 漏斗通常每个游戏刻检查一次上方掉落物；收集到物品（或一组）后进入 8 刻冷却 | "Hoppers usually check for dropped items every game tick" · Hopper · 3933525 | ✅ | 一致；2026-12-18 起活动件每刻全部结算，数量多了不降频 |
| FC5 | Java 下，物品被别的漏斗推进一个**空**漏斗时，该漏斗的冷却只有 7 游戏刻；推进非空漏斗不触发冷却 | "the cooldown of that hopper lasts 7 game ticks (0.35 seconds, barring lag) instead" · Hopper · 3933525 | ✅ | 未实现（一律 8） |
| FC6 | 放置漏斗时对准哪个面，输出就朝向那个方块；不会自动取向，放置后不再改变 | "Hoppers do not orient themselves automatically." "A hopper does not change direction after placement" · Hopper · 3933525 | ✅ | 放置后一律水平朝向玩家 |
| FC7 | Java 下漏斗不能被活塞推动 | "hoppers cannot be moved by pistons" · Hopper · 3933525 | ✅ | 一致（有库存的方块不可推） |
| FC8 | 漏斗与熔炉（同一段的标题还列了高炉与烟熏炉，同一套规则）：指向顶面只进原料格（任何物品都进）；指向侧面只进燃料格，且只进燃料；在熔炉下面抽产物格，以及烧完岩浆桶剩下的空桶 | "Furnace, blast furnace, smoker" "A working hopper pointing into the top of a furnace deposits only into the ingredient slot." "A hopper below a furnace pulls everything from the output slot and empty buckets from the fuel slot left over from using lava buckets as fuel." · Hopper · 3933525 | ✅ | 2026-12-19 起已实现：熔炉、高炉与烟熏炉登记在 `rule("hopper_routing")`——顶面进原料格（任何物品都进）、侧面只进燃料格且只收有燃料配方的物品、下面的漏斗只抽产物格。空桶那半句现在用不上：包里的烧炼整件消耗燃料，岩浆桶烧完不留空桶；`extract` 也只支持格位，不支持「某格里只抽某种物品」 |
| FC9 | 漏斗与其它容器的特殊交互：酿造台（顶面只进原料格、侧面只进烈焰粉与瓶子、下面抽三个药水格）、大箱按一个容器处理、 composters、合成器、潜影盒之间不互塞、末影箱完全不可交互、矿车箱子 / 矿车漏斗 | "Hoppers cannot interact with ender chests in any way." · Hopper · 3933525 | ✅ | 2026-12-19 起有容器路由表（`hopper_routing`，见 FC8），但只登记了熔炉、高炉与烟熏炉；酿造台等其余容器仍是通用转移，大箱、末影箱、矿车容器的交互没有做 |
| FC10 | 发射器被激活后等 4 游戏刻再弹出一件；只在上升沿触发；弹出时才选格，所以等待期间可以增减物品；**发射器不能把物品推进另一个容器**；激活后 4 刻内的再次输入被忽略 | "A dispenser has a 4 game tick (0.2 seconds, barring lag) delay between activation and a response. During this interval, additional inputs are ignored." "Unlike a dropper, a dispenser cannot push items inside another container." · Dispenser · 3948907 | ✅ | 即时触发（4 刻延迟未做）；没有登记行为的物品仍会转进面前的容器（派单口径是「按投掷器方式丢出」，所以这一半没有改） |
| FC11 | 发射器的特殊行为（Java 1.21.4，见计划 §3.4 的行为表）：盔甲 / 鞘翅穿到面前的实体身上；盔甲架、船、矿车按条件放置成实体；箭 / 药水 / 雪球 / 蛋 / 烟花 / 风弹射出；骨粉给面前的方块催熟；空桶舀面前的流体源；烈焰粉发射火球；打火石点火或点燃 TNT / 营火；桶倒出流体并留下空桶；头颅与南瓜搭傀儡 / 凋灵；潜影盒放置成方块；刷怪蛋生成生物；TNT 变成点燃的 TNT；剪刀剪羊毛 / 采蜜；玻璃瓶装水或蜜；马铠 / 鞍 / 地毯 / 箱子上到对应生物；荧石给重生锚充能；蜜脾给铜块上蜡；水瓶把泥土变泥；刷子刷犰狳；其余物品直接掉落 | "The table below describes items with special dispensing behavior." · Dispenser · 3948907（行为表 101–206 行；历史段 382–445 行） | ✅ | 2026-12-19 起行为表驱动：`rule("dispenser_behaviors")`，vanilla 登记 8 行（`#minecraft:arrows`、喷溅药水、空桶舀流体源、打火石点燃 TNT 或放火、水桶 / 岩浆桶、矿车只在铁轨上、TNT），引擎只执行七种通用动作、不含原版 id。其余各行仍缺：骨粉、剪刀、玻璃瓶、马铠 / 鞍 / 地毯 / 箱子、头颅与南瓜、荧石、蜜脾、水瓶、刷子没有承接的动作；盔甲、雪球、蛋、末影珍珠、烟花、烈焰粉、船、盔甲架、刷怪蛋、潜影盒在包里没有对应实体或方块 |
| FC12 | 投掷器被激活后等 4 游戏刻弹出一件，只在上升沿；多个格有物品时随机选一格（弹出时才选）；面向容器时转进去，容器满了或拒收则**不触发**；否则朝面向的方向弹出；带耐久的物品被发射器使用时会掉耐久 | "If the facing container is full or rejects the item, the dropper does not activate." · Dropper · 3947873 | ✅ | 即时触发；容器满时仍消耗触发（靠上升沿）；2026-12-19 起被容器拒收时物品留在格里、也不弹出（路由表对投掷器同样生效） |
| FC13 | 发射器 / 投掷器可被 QC 激活，但只在收到两格内的方块更新时 | "A dropper activates if one of the methods above would activate a mechanism component in the block above the dropper ... but only when the dropper receives a block update" · Dropper · 3947873 | ✅ | 2026-12-18 起已实现，但只做立即型：上方那一格带电就激活，不等方块更新（`rule("redstone_qc")`，FG9） |

## 6. 铁轨与矿车（R）

| # | 事实 | 原文摘句（页 · revid） | 状态 | 引擎现状 |
|---|---|---|---|---|
| FR1 | 铺设的铁轨按周围铁轨自动配置成直轨或弯轨：Java 下周围没有铁轨（或贴着既有线路）时朝向玩家面对的方向；接在线路末端就顺着延伸；两侧有轨就连成直线或弯道；可接高一格或低一格的铁轨（斜坡）；T 字路口铺成弯道；四岔路口中间那格总是弯向南到东 | "java the new rail orients itself in the direction the player is facing" · Rail · 3873646 | ✅ | 只有 `axis` 两个取值，无弯道与斜坡 |
| FR2 | 已有铁轨会被相邻新放的铁轨重新定向甚至变成斜坡；斜坡方向优先级：西、东、南、北 | "A rail 'prefers', in order: west, east, south, and north." · Rail · 3873646 | ✅ | 无 |
| FR3 | T 字路口的弯轨可以用红石信号转动；红石更新时铁轨会回到它最偏好的可用状态 | "A curved rail at a T-junction can be rotated by applying redstone power." · Rail · 3873646 | ✅ | 无 |
| FR4 | 矿车速度规则：东南规则（四岔路口从东西进入时按东南规则转向）、下坡规则（非弯道岔口一律走下坡）、矿车经弯道时斜穿 | "At non-curve rail junctions, minecarts always travel downhill if they can, ignoring the south-east rule." · Rail · 3873646 | ✅ | 无岔口 |
| FR5 | 从静止加速到满速，大多数矿车需要 7 段充能铁轨；之后每 3 段要补一段充能轨（空车与 TNT 矿车）；载人 112 段后交替 38 / 26；箱子 / 漏斗矿车 85 段后 20、29……；无人满速可爬 10 格 | "To accelerate from a standstill to full speed, most minecarts need seven powered rails" · Rail · 3873646 | ✅ | 每刻 0.06 加速、上限 0.4，量级一致；没有按矿车种类区分的阻力 |
| FR6 | 充能铁轨的激活方式：相邻电源、相邻带电方块（强或弱）、指向它的中继器 / 比较器、指向它的红石线（**点或指向别处的线不激活**）；激活的充能轨会点亮与它相连的相邻充能轨，从源头起每侧最多 8 段（共 17 段） | "An activated powered rail also activates any adjacent powered rails it is connected to, up to eight away from the original activation source." · Powered Rail · 3876763 | ✅ | 只看自己这一格是否带电，无连锁 |
| FR7 | 激活的充能轨：矿车速度大于 0.01 时每刻按 (x × 0.06 ÷ 速度) / (z × 0.06 ÷ 速度) 加速；静止的矿车朝背离它面向的不透明方块的方向起动；未激活的充能轨快速减速，通常一格内停住（下坡也停）；任一轴最高 8 格每秒 | "its x velocity is increased by (xspeed * 0.06 / speed)" · Powered Rail · 3876763 | ✅ | 一致（`rail_boost_accel` 0.06、`rail_max_speed` 0.4）；缺「静止矿车背离方块起动」 |
| FR8 | 探测铁轨：任何矿车包围盒的任何部分碰到它即带电；带电后每 20 游戏刻检查一次还有没有矿车，没有才断电，所以信号持续时长总是 20 刻的整数倍；给相邻红石线 15、激活背向它的中继器、比较器按箱子 / 漏斗矿车的满度输出、强充能下方支撑块（须导电）、激活相邻机关（含充能轨）；比较器可隔着不透明方块读矿车里的东西 | "Every 20 game ticks after becoming powered, it checks for presence of minecarts and depowers if none are in contact with it." · Detector Rail · 3944900 | ✅ | 矿车一离开即断电；不读矿车内容 |
| FR9 | 激活铁轨：激活方式同充能轨，同样连锁每侧 8 段；通断即时；激活时：矿车抖动并把生物（含玩家） eject 出来、命令方块矿车每 4 刻执行一次、禁用漏斗矿车、点燃 TNT 矿车（4 秒后爆炸，威力与速度相关）；未激活时重新启用漏斗矿车 | "An activated activator rail also activates any adjacent activator rails it is connected to, up to eight away from the original activation source." · Activator Rail · 3850565 | ✅ | 方块与角色都在，没有任何行为 |
| FR10 | 矿车：按使用键乘坐，乘坐时按前进可以约 8 格每秒慢慢推；离开轨道后一两格内迅速停下；每轴限速恰为 8 格每秒；生物撞上会被收进车里；不是生物、没有血量，是伤害累计制：每 1 点伤害累计 10，每刻减 1，超过 40 即毁并掉落 | "Minecarts have a predefined speed limit of exactly 8 blocks per second per axis of travel." "For every 1 of damage that would be dealt, instead 10 damage is added. Then, whenever the damage is greater than 0, it gets reduced by 1 each game tick. When the damage is greater than 40, the minecart is destroyed" · Minecart · 3931396 | ✅ | 没有入座入口；伤害走普通生物血量（`max_health` 6） |
| FR11 | 箱子矿车：27 格；动量保留比例 = 0.98 + 0.001 × (15 − 比较器信号)；水中再乘 0.95；可与漏斗、投掷器交互；在探测铁轨上时比较器按满度输出 | "the formula for the percentage of momentum kept is 0.98 + 0.001 * (15 - container_redstone_signal)" · Minecart with Chest · 3884996 | ✅ | 无此实体 |
| FR12 | 漏斗矿车：Java 下每游戏刻从上方容器拉 1 件（每秒 20 件，普通漏斗的 8 倍）；也捡轨道上的掉落物；不往外推，但轨道下方的漏斗可以抽走它的物品；经过激活的激活铁轨被禁用，经过未激活的被启用 | "at a speed of one item every game tick in (20 items per second), eight times as fast as a normal hopper" · Minecart with Hopper · 3885001 | ✅ | 无此实体 |
| FR13 | TNT 矿车：驶过激活的激活铁轨、运动中被毁、被火烧毁、被爆炸毁、被火球击中都会引爆；激活铁轨触发的引信与 TNT 方块相同（80 刻），其它原因为 0–1.95 秒随机；爆炸基础威力 4，另加最高 1.5 倍速度的随机加成 | "The delay is … for an activator rail, like the TNT block."（原文此处是数值模板，数值取 TNT 页的 80）· Minecart with TNT · 3934760 | ✅ | 无此实体 |
| FR14 | 动力矿车：只能用煤或木炭，每加一次燃料 +3600 刻（180 秒），上限 32767 刻；速度 4 格每秒；有燃料时上坡、过未激活充能轨、推拉别的矿车都不减速；可带动最多四节；别的矿车推不动它 | "minecarts with furnaces cover 240m per minute (4 m/s, slightly slower than walking speed)" · Minecart with Furnace · 3884992 | ✅ | 无此实体 |
| FR15 | 原版铁轨的方块状态是 `shape`：`north_south / east_west / ascending_east / ascending_west / ascending_north / ascending_south / south_east / south_west / north_west / north_east` | 本地 `raw/blockstates/rail.json`（10 个变体） | ✅ | 只有 `axis`（z / x） |

## 7. 可被比较器测量的方块（S）

| # | 事实 | 原文摘句（页 · revid） | 状态 | 引擎现状 |
|---|---|---|---|---|
| FS1 | 容器空则输出 0；否则强度 = floor(1 + (各格满度之和 ÷ 格数) × 14)，格满度 = 格内物品数 ÷ 该物品最大堆叠 | "signal strength = floor(1 + ((sum of all slots' fullnesses) ÷ (number of slots in container)) × 14)" · Redstone Comparator · 3943647 | ✅ | 一致（`comparator_container_signal`） |
| FS2 | 蜂箱 / 蜂巢 = 蜂蜜量（0–5）；蛋糕每片 2、整块 14；炼药锅 0 / 1 / 2 / 3（岩浆恒为 3）；雕纹书架 1–6（最后操作的格）；堆肥桶 0–8；铜灯亮 15 灭 0；命令方块 = 成功计数；合成器 = 禁用或有物品的格数；幽匿感测体按振动频率；末地传送门框架有眼 15 否则 0；物品展示框 1–8（旋转角）；唱机按唱片种类；讲台 = floor(1 + ((页 − 1) ÷ (总页 − 1)) × 14)；重生锚 0 / 3 / 7 / 11 / 15；活跃的嘎枝之心 = 15 − floor(距离 ÷ 32 × 15) | "Some non-container blocks can also be measured by a redstone comparator:" · Redstone Comparator · 3943647（287–357 行） | ✅ | 只会读容器 |
| FS3 | 大箱按一个容器读；比较器可隔着导电方块读容器；读不到被导电方块或猫挡住而打不开的箱子（输出 0） | "Redstone comparators now treat large chests as a single container." · Redstone Comparator · 3943647（13w02b） | ✅ | 无大箱；不支持隔块读 |

## 8. 红石线连接规则（W，供计划 §3.3 引用）

| # | 事实 | 原文摘句（页 · revid） | 状态 |
|---|---|---|---|
| FW1 | 红石线连向相邻的电源与传输元件的连接点；不连向机关 | 见 FT1、FT3 | ✅ |
| FW2 | 高一格或低一格的相邻红石线也连，除非下方那根线的上方有导电方块（被切断） | 见 FT1、FT5 | ✅ |
| FW3 | 单一相邻元件 → 指向它并指向反方向；多个 → 直线 / 拐角 / 十字；无 → 十字，可右键切成点 | 见 FT2 | ✅ |
| FW4 | 十字给四个方向供电；点不给相邻任何东西供电，只给脚下的方块供电 | "A redstone dot does not power anything adjacent to it, but powers the block under it." · Redstone Dust · 3939978 | ✅ |
| FW5 | 红石线永远朝它指向的方向供电，即使指向的方向上没有可以受电的东西 | "While redstone wire always provides power to the directions it points into, it can still point into directions in which it cannot give power." · Redstone Dust · 3939978 | ✅ |

## 9. 红石矿石（O）

红石矿石不产生红石信号，只是方块状态会变、能被侦测器看到，所以单列一组。

| # | 事实 | 原文摘句（页 · revid） | 状态 | 引擎现状 |
|---|---|---|---|---|
| FO1 | 红石矿石与深板岩红石矿石有 `lit` 状态：亮度 9，冒红色粒子；玩家对它按破坏或使用、或实体碰到它的顶面时立刻进入；例外有潜行的玩家、投射物、潜影贝、末影龙 | "Lit redstone ore is a block state of redstone ore or deepslate redstone ore. It produces the light level of 9" "Redstone ore enters this state instantly when a player interacts with it by pressing either the break or the use control, or when an entity touches it on the top side. There are some exceptions, including sneaking players, projectiles, shulkers, and the ender dragon." · Redstone Ore · 3931330 | ✅ | 2026-12-18 起已实现：`lit` 属性加 `light_emission_lit` 9，`rule("redstone_touch_lit")` 登记 `#minecraft:redstone_ores`；玩家对它使用或攻击、实体踩上顶面时点亮。例外只做了投射物（潜行的玩家、潜影贝、末影龙没有做）；粒子没有做；包里没有深板岩红石矿石 |
| FO2 | 点亮持续到这块矿石收到一次随机刻（平均 68.27 秒）；点亮不产生红石信号，但方块状态的变化能被面向它的侦测器检测到；之后再交互，每次多发一簇粒子 | "This effect continues until the redstone ore block receives a random tick (averaging 68.27 seconds). This effect does not actually produce redstone power, but the block changes can be detected with an observer." "Subsequent interactions on a redstone ore block causes it to emit an extra burst of particles per interaction." · Redstone Ore · 3931330 | ✅ | 2026-12-18 起已实现：没有给矿石挂随机刻，改用固定时长 `rule("redstone_touch_lit_ticks")` = 1365 刻（68.27 秒 × 20，即随机刻间隔的平均值 4096 ÷ 3）；面向它的侦测器能看到亮与灭；多交互多发的粒子没有做 |

## 10. 来源清单（页名 · 抓取时的 revid）

Mechanics/Redstone · 3942076 · Chunk tick · 3946003 · Tutorial:Quasi-connectivity · 3883941 · Redstone Dust · 3939978 · Redstone Torch · 3931211 · Redstone Repeater · 3936788 · Redstone Comparator · 3943647 · Observer · 3939955 · Piston · 3940777 · Sticky Piston · 3946208 · Slime Block · 3929609 · Honey Block · 3934301 · Hopper · 3933525 · Dispenser · 3948907 · Dropper · 3947873 · Rail · 3873646 · Powered Rail · 3876763 · Detector Rail · 3944900 · Activator Rail · 3850565 · Minecart · 3931396 · Minecart with Chest · 3884996 · Minecart with Hopper · 3885001 · Minecart with TNT · 3934760 · Minecart with Furnace · 3884992 · Lever · 3941448 · Button · 3810413 · Pressure Plate · 3901929 · Weighted Pressure Plate (Light) · 3944100 · Weighted Pressure Plate (Heavy) · 3839266 · Block of Redstone · 3846676 · Redstone Lamp · 3939979 · Target · 3926187 · Tripwire Hook · 3810426 · Tripwire · 3908741 · Daylight Detector · 3944798 · Trapped Chest · 3933519 · Copper Bulb · 3921871 · Sculk Sensor · 3942132 · Calibrated Sculk Sensor · 3942129 · Lightning Rod · 3938810 · Note Block · 3942863 · Bell · 3948794 · Jukebox · 3937000 · Lectern · 3925918 · Crafter · 3933513 · TNT · 3942635 · Command Block · 3950285 · Redstone components · 3945764 · Redstone Ore · 3931330

**1.21.5 之后、出现在这些页面的改动（已逐条看过，都不影响上表口径）**：TNT——1.21.5 起命令生成的 TNT 引信缺省值为 80、新增 `tntExplodes` / `tntExplodesUnderwater` 等游戏规则，TNT 矿车在 `tntExplodes` 关闭时不再爆炸；避雷针——1.21.9 起会氧化、可上蜡；发射器——1.21.11 起可给鹦鹉螺上鞍与盔甲，26.4 快照起行为改为数据驱动（`minecraft:dispense_behavior` 注册表）；命令方块——1.21.9 / 1.21.11 的设置项变化；红石矿石——1.21.5 之后 Java 段只有 26.2 的硫磺立方体一条，与点亮无关（后两页为 2026-12-18 晚补抓，Redstone components 页没有历史段）。其余页面 1.21.5 之后的条目都落在基岩版段落。

## 11. 明确没有核到的数值

| 项 | 情况 | 落值前的做法 |
|---|---|---|
| 压力板激活后的复查周期 | 页面只说 "periodically checks"，没有数字 | 同上 |
| 阳光探测器在天光低于 15 时的折算 | 页面只给了天光 15 的表，并说输出与内部天光有关 | 同上；天光 15 的表本身照抄页面 |
| 合成器从激活到出件的延迟 | 原文是分数模板，抽取脚本没取到数值 | 合成器是可选工作包，届时再取 |
| 未充能充能轨每刻的速度倍率 | 页面只说 "reduces the speed ... usually stopping it within one block's distance" | 引擎现值每刻 ×0.5 先沿用 |
