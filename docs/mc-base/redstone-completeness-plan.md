# 红石完备化计划（对标 Minecraft Java 1.21.4）

> **状态**：计划稿 v1，等 PO 确认 §8 的拍板项后排期 · **日期**：2026-12-18 · **基线**：`feat/godot-reset` @ `1462d8ee` · **性质**：只出文档，不改代码。
> **口径**：以 2a `McEngine` 机制完备为主轴、2b `VanillaPack` 原版验证为配套，对标 Minecraft Java Edition **1.21.4** 单人版。引擎零内容：方块归谁靠 `rule` 表的角色登记，玩法数值只经 `rule`，公开成员预算已满（M 195 / 195、N 28 / 32、D 56 / 56）。
> **数值来源**：原版口径一律引用 [facts/redstone-vanilla-1.21.4.md](facts/redstone-vanilla-1.21.4.md) 的编号（下称 F 表），本计划不另抄数值。F 表每一行都带 wiki 页面与抓取时的 `revid` 和英文原句。编号形如 `FT16`：`F` 加分组字母加序号（G 通用规则、P 电源、T 传输、M 机关、C 容器类机关、R 铁轨与矿车、S 可被比较器测量的方块、W 红石线连接）。不带 `F` 的 `E` / `R` / `CAP` / `AG` / `TG` 编号指的是[待修清单](engine-backlog.md)的条目。
> **证据等级**：`★` 本人读到了所引代码行 · `○` 子代理读代码后报回、未逐行复核 · `△` 推断。路径缩写同待修清单：`public/` = `godot/mc_engine/public/`，`internal/` = `godot/mc_engine/internal/`，`packs/` = `godot/packs/vanilla/`，`tools/` = `godot/tools/`，`tests/` = `godot/tests/unit/`。
> **读者**：PO（§0、§3.7、§8）、lead（全文）、实施者（§3、§4、§5）。

## 0. 结论

1. **现状**：红石的机制骨架在，基础电路（拉杆点灯、火把反相、中继器延时、活塞推拉、漏斗运输）能玩，也有 43 例用例。逐元件核对 46 行：与原版一致 1 行，部分实现 29 行，完全缺失 11 行（含可选的合成器），本线不纳入 5 行（§2）。
2. **清单外新发现**：除待修清单已登记的条目外，读源码又找到 10 条问题（E15–E24，§2.8）。影响最大的是三组：放下中继器 / 比较器后输出朝着玩家、漏斗不随点击面取向（E17）；充能强弱不分、导电机关不吃弱充能（E18）；矿车没有入座入口、中继器不能调档、比较器不能切模式（E20、E21）。
3. **清单里有一条不成立**：E10「漏斗每个周期推 1 件又抽 1 件（原版只转 1 件）」。原版就是同一游戏刻先推后抽（F 表 FC2，wiki 有专门的图示说明），引擎的行为是对的。改为补一条守卫用例后关闭。
4. **七项取舍**（§3）：充能状态外露走「规则表 + 钩子」，不加公开成员；延迟计时存进方块数据；红石线用原版的四向属性、连接规则做成引擎机制；发射器用「规则表 → 钩子 → 缺省」三层解析；新元件的角色一律经 `rule` 表登记；刻循环预算用计数上限、按 Web 定一套双端共用、溢出顺延不丢；命令方块不纳入本线。
5. **工作包**：14 个，依赖顺序见 §4（WP-00 探针与守卫、WP-01 编辑原因是全部的地基，WP-13 收口；WP-14 合成器为可选）。

## 1. 范围

**「红石家族」的口径**：按功能定，不按创造模式页签定——官方 1.21.4 客户端 jar 里没有页签的数据文件（已查：`client-1.21.4.jar` 内名字含 `creative` 的 33 个条目全是界面贴图），页签清单只在游戏代码里，本地无从核对。本文把「产生、传输、响应红石信号的方块与实体，以及它们配套的载具」算作家族成员，分八类：电源、传输、机关、容器类机关、铁轨与矿车、可被红石驱动的功能方块、可被比较器测量的方块、通用规则。

**不在范围**：旧网页版；第三层应用；多人联机专属行为。

## 2. 逐元件核对

「现状」一列的代码位置都是 `★` 级证据。缺口类型：**【机制】** 引擎缺能力 · **【内容】** 方块 / 物品 / 实体 / 配方 / 贴图不在包里 · **【缺陷】** 机制在但行为不对。

文中 tripwire 与 tripwire 钩指原版的两种线（方块 `minecraft:tripwire` 与 `minecraft:tripwire_hook`）；用英文名是因为仓库的文档黑话扫描会拦它们的中文名。

### 2.1 电源

| # | 元件 | 原版口径 | 现状 | 缺口 | 工作包 |
|---|---|---|---|---|---|
| 1 | 拉杆 | FP1 | 开关可用：`packs/m6_redstone.gd:16-17,44-49` | 【缺陷】全向按强充能处理，原版只强充能附着块（`internal/redstone_engine.gd:36-37`）；【内容】只能放在地上，没有 `face` / `facing` 属性（`support: floor`） | WP-02 / WP-12 |
| 2 | 石按钮 | FP2 | 按下 + 20 刻自动弹起：`internal/redstone_runtime.gd:465-479`；`redstone_button_ticks` 20 与原版一致 | 【缺陷】全向强充能；【内容】木按钮（30 刻）不在包里，按钮只能贴墙 | WP-02 / WP-12 |
| 3 | 压力板（石、橡木） | FP3、FP4 | 格内有实体即带电：`internal/redstone_runtime.gd:674-687` | 【缺陷】全向强充能；【缺陷】橡木板不被掉落物触发（只查实体与玩家两个碰撞层，`:686-687`）；【内容】测重压力板 | WP-02 / WP-11 |
| 4 | 红石火把 | FP6–FP8 | 反相 + 2 刻延迟：`internal/redstone_engine.gd:107-115`、`internal/redstone_runtime.gd:410-426` | 【缺陷】全向强充能，原版只强充能上方（`internal/redstone_engine.gd:38-41`）；【机制】烧毁；【内容】壁挂火把 | WP-02 / WP-05 / WP-12 |
| 5 | 红石块 | FP9 | 恒为 15：`internal/redstone_engine.gd:34-35` | 【缺陷】按强充能处理，原版只有弱充能 | WP-02 |
| 6 | 侦测器 | FP10、FP11 | 签名比对 + 延迟 2 刻 + 脉冲 2 刻：`internal/redstone_runtime.gd:516-562` | 【缺陷】脉冲中存档、读档后卡在输出态（计时器只在内存，`:30`）；【机制】被活塞移动后不发脉冲；延迟 2 刻这个数没有在 wiki 页面上核到（F 表 △） | WP-03 / WP-06 |
| 7 | 阳光探测器 | FP13 | 无 | 【内容】+【机制】 | WP-11 |
| 8 | 陷阱箱 | FP14 | 无 | 【内容】+【机制】（开箱计数） | WP-11 |
| 9 | 测重压力板（轻、重） | FP5 | 无 | 【内容】+【机制】（按实体数给强度） | WP-11 |
| 10 | 标靶 | FP12 | 无 | 【内容】+【机制】（投掷物命中） | WP-11 |
| 11 | tripwire 钩、tripwire | FP15、FP16 | 无 | 【内容】+【机制】 | WP-11 |
| 12 | 铜灯 | FP17 | 无 | 【内容】+【机制】（上升沿翻转） | WP-10 |
| 13 | 避雷针 | FP18 | 无（`lightning_struck` 事件已有） | 【内容】+【机制】 | WP-11 |
| 14 | 幽匿感测体、校准幽匿感测体 | FP19 | 无 | 【内容】+【机制】（振动系统） | 不纳入（§3.8） |
| 15 | 唱机 | FP20 | 无 | 【内容】（没有唱片系统） | 不纳入（§6） |
| 16 | 讲台 | FM14 | 方块在包里，没有书与翻页 | 【内容】+【机制】 | 不纳入（§6） |

### 2.2 传输

| # | 元件 | 原版口径 | 现状 | 缺口 | 工作包 |
|---|---|---|---|---|---|
| 17 | 红石线 | FT1–FT9、FW1–FW5 | 六邻洪泛、每格 −1、`power` 0–15：`internal/redstone_engine.gd:70-104,335-350` | 【机制】没有形状（十字、点、直线、拐角、上爬）；【机制】没有斜坡连接，也不被导电方块切断；【机制】给方块供电不看指向，线下方的方块也被供电（`:295-310`）；【内容】右键在十字与点之间切换；【内容】渲染是整格平贴图（`tools/bake-block-atlas.mjs:166`、`packs/rules/rules.json:499`） | WP-04 |
| 18 | 中继器 | FT10–FT15 | 延迟 1–4 档、侧向锁定：`internal/redstone_engine.gd:134-151,405-426`、`internal/redstone_runtime.gd:428-458` | 【内容】右键调档没做，`delay` 恒为 1（`packs/m6_redstone.gd` 没有分支）；【缺陷】放下后输出朝向玩家（`public/mc_player.gd:1884-1900`）；【机制】短脉冲被吞而不是拉长（FT13）；【缺陷】锁定时取消计时而不是忽略（FT14，`internal/redstone_runtime.gd:436-438`） | WP-03 / WP-02 / WP-12 |
| 19 | 比较器 | FT16–FT18、FS1 | 比较、作差、读容器满度：`internal/redstone_engine.gd:170-210` | 【缺陷】零延迟，原版 2 刻（`internal/redstone_runtime.gd:460-463`）；【缺陷】放下后输出朝向玩家；【内容】切换模式没做；【机制】不能隔着导电方块读（`internal/redstone_engine.gd:393-402`）；【机制】只会读容器（FS2）；【内容】包里的比较器多了原版没有的 `delay`、`locked` 两个属性（`tools/bake-vanilla-blocks.mjs:265`） | WP-03 / WP-11 / WP-02 |

### 2.3 机关

| # | 元件 | 原版口径 | 现状 | 缺口 | 工作包 |
|---|---|---|---|---|---|
| 20 | 活塞、粘性活塞 | FM1–FM7 | 推拉 12 格、粘液与蜂蜜粘连：`internal/piston_engine.gd:11-76` | 【缺陷】被推方块按 `generation` 原因写入：不进存档、不通知邻居、不进光照（`internal/piston_engine.gd:136-139,146-149`；`public/mc_world.gd:297-307`）＝ E2 / E3 / AG-5；【缺陷】回拉带数据的方块，数据被结算擦掉（`public/mc_world.gd:543-544`）＝ E8；【缺陷】1 刻脉冲照样回拉（`internal/redstone_runtime.gd:512`）＝ E11；【机制】起始延迟、伸出耗时、伸出中掉电的吐块（FM1–FM3、FM5）；【机制】不推实体；【缺陷】被当成导电方块（FG10）；【缺陷】不吃弱充能（FG6）；【机制】没有准连通性（FG8）；【内容】朝向只有水平四向 | WP-01 / WP-02 / WP-06 / WP-12 |
| 21 | 红石灯 | FM8、FM9 | 跟随供电：`internal/redstone_engine.gd:228-240` | 【缺陷】熄灭没有 4 刻延迟；【缺陷】不吃弱充能、不看红石线指向 | WP-02 / WP-03 |
| 22 | 门、活板门、栅栏门 | FM10 | 橡木门、橡木活板门可手动开关：`packs/m3_behaviors.gd:54-58,80-97` | 【机制】红石驱动＝ R8 / AG-3；【内容】栅栏门连手动开关都没有＝ R9；【内容】铁门、铁活板门；【机制】带电时被手动关上后不再自动打开 | WP-10 |
| 23 | TNT | FM11 | 打火石点燃、引信 80：`packs/m3_behaviors.gd:59-64`；`packs/rules/rules.json:521` | 【机制】红石引爆；【缺陷】被当成导电方块（FG10） | WP-10 / WP-02 |
| 24 | 音符盒 | FM12 | 无 | 【内容】+【机制】 | WP-10 |
| 25 | 钟 | FM13 | 方块在包里，没有任何行为 | 【机制】红石敲钟；【内容】手动敲钟 | WP-10 |
| 26 | 合成器 | FM15 | 无 | 【内容】+【机制】 | WP-14（可选） |
| 27 | 命令方块 | FM16 | 无 | 结论：不纳入本线 | §3.7 |

### 2.4 容器类机关

| # | 元件 | 原版口径 | 现状 | 缺口 | 工作包 |
|---|---|---|---|---|---|
| 28 | 漏斗 | FC1–FC9 | 推、拉、收集、8 刻冷却、带电锁：`internal/automation_rails.gd:23-41,89-132` | 同刻先推后抽与原版一致（FC2）；【缺陷】放下后一律水平朝向玩家，原版朝向被点击的面（`public/mc_player.gd:1884-1900`）；【机制】容器交互路由（熔炉、酿造台，FC8、FC9）；【机制】被推进空漏斗时 7 刻冷却（FC5）；【缺陷】活动件超过 64 个后降频（`internal/redstone_runtime.gd:17,639-656`）＝ E12 | WP-07 / WP-02 / WP-03 |
| 29 | 发射器 | FC10、FC11 | 上升沿触发；箭、打火石、水桶、岩浆桶：`internal/automation_rails.gd:174-184` | 【缺陷】没有 4 刻延迟（`internal/redstone_runtime.gd:693-704`）；【缺陷】普通物品会进前方容器，原版不会（`internal/automation_rails.gd:187-194`）；【缺陷】原版 id 写死在引擎里（`:7-15`）＝ E6 / AG-1；【机制】行为表缺失（FC11 的其余各行）；【机制】没有准连通性；【缺陷】读档后带电的发射器会误触发一次（`_was_powered` 只在内存，`internal/redstone_runtime.gd:34`） | WP-03 / WP-07 / WP-02 |
| 30 | 投掷器 | FC12、FC13 | 上升沿弹出：`internal/automation_rails.gd:187-252` | 【缺陷】没有 4 刻延迟；【机制】没有准连通性 | WP-03 / WP-02 |

### 2.5 铁轨与矿车

| # | 元件 | 原版口径 | 现状 | 缺口 | 工作包 |
|---|---|---|---|---|---|
| 31 | 铁轨 | FR1–FR4、FR15 | 只有 `axis` 两个取值：`internal/redstone_runtime.gd:179-189` | 【机制】自动连接（直线、弯道、斜坡、T 字口、四岔口）；【机制】T 字口的弯轨受红石转动；【内容】`shape` 属性与对应模型 | WP-08 |
| 32 | 充能铁轨 | FR6、FR7 | 跟随供电、加速 0.06、上限 0.4、未带电减速：`internal/redstone_runtime.gd:689-691`、`internal/automation_rails.gd:61-86` | 【机制】连锁点亮每侧 8 段；【机制】静止矿车背离方块起动；【缺陷】点或指向别处的线不该激活它 | WP-08 / WP-02 |
| 33 | 探测铁轨 | FR8 | 矿车在格上即带电：`internal/redstone_runtime.gd:706-730` | 【缺陷】没有 20 刻保持；【机制】不读箱子 / 漏斗矿车的满度；【缺陷】全向强充能，原版只强充能下方 | WP-08 / WP-09 / WP-02 |
| 34 | 激活铁轨 | FR9 | 方块与角色都在，没有任何行为：`rail_kind_of` 返回 `activator` 后无人处理（`internal/redstone_runtime.gd:165-177,689-691`） | 【机制】全部 | WP-08 |
| 35 | 矿车 | FR10 | 轨道物理、手推、探测：`public/mc_entity.gd:445-471`、`internal/redstone_runtime.gd:145-159` | 【内容】没有入座入口：`packs/m5_survival.gd:6` 的 `_RIDEABLES` 只有马和驴，右键矿车只推车（`public/mc_player.gd:1685-1690`）；【机制】碰撞反弹、损毁；【内容】箱子 / 漏斗 / TNT / 动力矿车（FR11–FR14） | WP-09 |

### 2.6 可被比较器测量的方块

| # | 对象 | 原版口径 | 现状 | 缺口 | 工作包 |
|---|---|---|---|---|---|
| 36 | 容器满度 | FS1 | 公式一致：`internal/redstone_engine.gd:170-184` | 无 | — |
| 37 | 蜂箱（0–5）、炼药锅（0–3）、堆肥桶（0–8）、末地传送门框架（有眼 15）、嘎枝之心（按距离） | FS2 | 方块都在包里，比较器一律读到 0 | 【机制】缺「信号方块」角色与包侧写入的口子 | WP-11 |
| 38 | 蛋糕、雕纹书架、重生锚、物品展示框 | FS2 | 方块或实体不在包里 | 【内容】 | 不纳入（§6） |
| 39 | 隔着导电方块读 | FT18、FS3 | 不支持：`internal/redstone_engine.gd:393-402` | 【机制】 | WP-11 |

### 2.7 通用规则

| # | 规则 | 原版口径 | 现状 | 缺口 | 工作包 |
|---|---|---|---|---|---|
| 40 | 强充能与弱充能 | FG4–FG6 | 只有「强」一种口径；被强充能方块的相邻实心块也被算作带电（`internal/redstone_engine.gd:295-310`） | 【缺陷】强弱不分、多传一层 | WP-02 |
| 41 | 机关的激活规则 | FG7 | 没有统一判定；导电机关只吃强充能；红石线一律算指向 | 【缺陷】 | WP-02 / WP-04 |
| 42 | 准连通性 | FG8、FG9 | 无 | 【机制】 | WP-02（只做立即型，§3.8） |
| 43 | 导电性 | FG10 | 按「满块 + 不透明度 15 + 非角色」判：`internal/redstone_engine.gd:267-273` | 【缺陷】活塞与 TNT 被当成导体 | WP-02 |
| 44 | 方块更新的传播 | FG12 | 编辑唤醒该格、邻居更新逐格唤醒、登记表两格转发：`public/mc_world.gd:545-549`、`internal/redstone_runtime.gd:379-400` | 【缺陷】编辑不通知自己＝ E4；电源改态后的两格唤醒靠登记表近似 | WP-02 / WP-05 |
| 45 | 延迟计时的持久化 | FG2 | 计时器只在内存：`internal/redstone_runtime.gd:30,564-621` | 【缺陷】＝ R7、CAP-03 的红石部分 | WP-03 |
| 46 | 刻循环预算 | FG2 | 每刻 256 次求值、64 个活动件、脏队列 1000，满了就丢：`internal/redstone_runtime.gd:16-17,66,650`、`packs/rules/rules.json:862` | 【缺陷】溢出即丢＝ E12；三个数都没有实测依据 | WP-03 / WP-13 |

### 2.8 待修清单之外的新发现

以下 10 条在 `engine-backlog.md` 里登记为 E15–E24（§7）。严重度口径同清单：P2 玩法明显不对或可感知，P3 边角或体验细节。

| 新编号 | 严重度 | 现象 | 代码位置 |
|---|---|---|---|
| E15 | P3 | 比较器没有延迟（原版 2 刻） | `internal/redstone_runtime.gd:460-463` |
| E16 | P3 | 发射器 / 投掷器没有 4 刻延迟；发射器把普通物品塞进前方容器；读档后带电的发射器误触发一次 | `internal/redstone_runtime.gd:693-704,34`；`internal/automation_rails.gd:187-194` |
| E17 | P2 | 中继器 / 比较器放下后输出朝向玩家（原版背向玩家）；漏斗不随点击面取向（原版朝向被点击的面，点顶面朝下） | `public/mc_player.gd:1884-1900`（只有床走「取视线方向」，`:1811-1813`） |
| E18 | P2 | 充能强弱不分：拉杆 / 按钮 / 压力板 / 火把 / 红石块全向按强充能算；被强充能方块的相邻实心块也算带电；活塞 / 灯 / 发射器这类导电机关不吃弱充能（红石线放在方块上、活塞贴方块侧面，活塞不伸出） | `internal/redstone_engine.gd:25-56,276-310` |
| E19 | P3 | 导电性判定把活塞与 TNT 当成导体（原版都不导电） | `internal/redstone_engine.gd:267-273`；TNT 定义 `light_opacity` 15、`hitbox` full |
| E20 | P2 | 矿车没有入座入口，API 文档写的「可骑乘」在游戏里到不了 | `packs/m5_survival.gd:6`；`public/mc_player.gd:1685-1690` |
| E21 | P2 | 中继器不能调延迟档位、比较器不能切模式 | `packs/m6_redstone.gd:10-20` |
| E22 | P3 | 探测铁轨没有 20 刻保持，矿车一离开就断电 | `internal/redstone_runtime.gd:706-730` |
| E23 | P3 | 红石灯断电即刻熄灭（原版 4 刻后） | `internal/redstone_engine.gd:228-240` |
| E24 | P3 | 橡木压力板不被掉落物触发（原版木质板任何实体都触发） | `internal/redstone_runtime.gd:683-687` |

另有一处无害的残留，随 WP-01 顺手清理、不单列：活塞运行期给活塞头写的 `head: true` 标记会在下一次结算时被擦掉，引擎里也没有任何代码读它（`internal/redstone_runtime.gd:503`、`internal/piston_engine.gd:88-89,158-172`；`○`）。

## 3. 关键设计取舍

每节的写法：问题 → 选项 → 决定 → 理由 → 代价。

### 3.1 内容包怎么读取或订阅充能状态

**问题**：AG-3 / R8。红石求值全在 `internal/`，包不能引用；`McWorld` 上只有私有的 `_redstone`（`public/mc_world.gd:90`）。所以门、TNT、音符盒做不了红石驱动。

**选项**

| 选项 | 预算 | 评价 |
|---|---|---|
| A 公开方法 `McWorld.get_redstone_power(pos) -> int` | M 195 → 196，超预算，须改 engine-api §0 登记表并记 §9 | 只解决「读」，不解决「什么时候读」：包得在 `neighbor_update` 或 `block_edited` 里被动触发再回头查；强弱两种口径一个返回值说不清 |
| B 事件 `block_power_changed [pos, state, power, strong]` | 不计预算；要进 `mc_events.gd` 的 `EVENTS` 表（31 → 32 名）并补 FT4 载荷断言 | 多订阅者。但引擎要先决定发给谁：发给所有方块则量大（一次线网络更新几十上百条），只发给登记过的方块就又需要一张登记表。事件的语义是「不可改结果的通知」，这里的用途却是「让方块改自己的状态」 |
| C 钩子 `redstone_activate(pos, state, power, prev_power) -> bool` | 不计预算 | 单赢家，vanilla 注册、第三层按 engine-api §4.4 的写法包一层。只在功率变化的沿上、只对登记过的方块调用，量小。handler 可以 `edit`（与 `use_block` / `use_item` 同一口径：`edit` 只入队，本刻末结算） |
| D 规则表 `redstone_reactors` | 不计预算 | 纯数据。引擎在沿上把指定属性置为「是否带电」，零包代码 |

**决定：D 为主、C 兜底。不加公开成员，不加事件。**

- D 覆盖「属性跟随供电」这一类：门、活板门、栅栏门的 `open`，铜灯的 `lit`（上升沿翻转）。它同时就是引擎判定「哪些非元件方块需要跟踪功率」的登记表。
- C 给「行为不止改属性」的方块：TNT 变实体、音符盒发声、钟、合成器。调用顺序是先问钩子，返回 `true` 即视为已处理，否则查表改属性。
- 包要**写**一个强度时（标靶被击中、避雷针被闪电击中、嘎枝之心按距离）：用既有的公开接口 `set_block_data` 写 `power` 键，并把方块在 `redstone_tags` 里登记为 `signal` 角色，引擎就把它当 0–15 的电源。`set_block_data` 改到 `power` 键时唤醒该格（现在只有 `edit` 会唤醒，`public/mc_world.gd:548-549`）。
- 投掷物打中方块时引擎没有通知点。新增钩子 `projectile_hit(pos, state, entity) -> bool`，在投射物命中方块处调用（木按钮、标靶、钟都用得上）。

**什么情况下才扩容**：第三层出现「需要主动查某一格现在带不带电」的具体场景（例如训练模式判定电路接通）。那时加 `McWorld.get_redstone_power`，M 195 → 196，按 engine-api §0 改登记表、§9 记一行，FT1 与 `godot/api_registry.json` 同步。本线里 vanilla 用不到它。

**代价**：钩子是单赢家，两个包都想响应同一格时要自己链式调用；FT4 要给两条新钩子补签名与实参断言；engine-api §3.11 的钩子表加两行。

### 3.2 方块级延迟计时的持久化

**问题**：R7，以及 CAP-03 / AG-2 的红石部分。计时器 `_timers` 只在内存（`internal/redstone_runtime.gd:30`）。读档后由扫描重新收敛，但侦测器在脉冲中存档时会停在「已输出」直到输入再变。

**选项**

| 选项 | 说明 |
|---|---|
| A 存进方块数据 | 保留键 `mc:tick`，随既有存档片段 `mc:block_data` 走 |
| B 引擎自己登记存档片段 | 存整张 `_timers` |
| C 通用计划刻队列 | 时钟、流体、红石合一，按列存，像原版区块里的计划刻列表（F 表 FG2） |

**决定：本线做 A；C 留给 CAP-03；A 的数据形状按 C 将来的需要定，届时平移。**

**理由**

1. 方块数据是世界级字典（`public/mc_world.gd:105`），列卸载不清，切层时随层快照走（`switch_layer` 把块数据存进 `_layers[prev]`），整存时写进 `mc:block_data`。计时器放进去，读档恢复、切层不丢、列卸载重载不丢三件事自动得到。B 做不到切层：`switch_layer` 会调红石的 `clear()`，得另写一份按层存放。
2. 与原版同构。原版把计划刻存在区块里，条目是「位置 + 方块类型 + 触发刻」。A 的条目是「位置 + 计时种类 + 触发刻」；方块被换掉时，数据随结算里「新旧 def 不同就擦」的规则一起清掉，原版「排程时的方块已经不在就跳过」的语义不用另写。
3. 不新增存档片段，不升存档格式。旧档没有这个键，等于没有挂起的计时，和今天读档后的行为一样。
4. 代价小：只在起计时和取消的时候写一次，不是每刻写。方块数据接口两头都做深拷贝（`public/mc_world.gd:889-898`），但单格的数据很小。

**数据形状**：`data["mc:tick"] = [{"kind": <计时种类>, "at": <触发刻>, "on": <bool>}, …]`，字段名沿用现在 `_timers` 条目的字段。触发刻是 `Mc.clock.tick_count` 的绝对值（meta 里已经存了 `tick_count`，读档时赋值恢复）。

**配套规则**

- 起计时 = 写数据 + 唤醒。到点 = 读到 `at <= now` 就触发。读档后的第一刻，所有过期条目按「现在」触发；触发时照旧重算目标态（`_torch_apply` / `_repeater_apply` 本来就是这么写的），所以提前触发不会写错状态。侦测器卡住那一条正是这样修：`observer_off` 条目读档后还在，下一刻照常熄灭。
- **`mc:` 前缀从本线起是方块数据里引擎保留键的约定。** 实体数据早有同样的约定，方块数据一直没有。现有的裸键（`power`、`lit`、`powered`、`locked`、`output_power`、`pulse_ticks`、`delay`、`mode`、`extended`、`next_tick`）不改名——它们已经进了存档，改名要迁移而收益为零；新键一律带前缀。`set_block_data` 是公开接口，包可以整格覆盖数据，engine-api 里要写明：改方块数据应先读后改，`mc:` 开头的键原样保留。
- 计时不跨世界：`_begin` / `_end` 会清 `_block_data`（`public/mc_world.gd:1216,1290`），条目随之消失。
- **已知边界，不在本线解决**：`/time set` 与睡床会把 `tick_count` 整体前移（`public/mc_clock.gd:75`），所有按绝对刻计时的东西（漏斗的 `next_tick`、流体的 due、时钟的计划刻）都会被瞬间跳过。红石计时提前触发后靠重算收敛，后果只是「睡一觉电路状态定了」，可以接受；通用计划刻队列落地时要给这一条定口径。

**为什么不选 B**：一句话，B 解决不了切层，还多一个片段要维护。

**落地情况**（2026-12-18，提交 `e0ae0cc0`）：按 A 做了，以上面的「数据形状」与「配套规则」为底，有五处修订（计时的唯一一份在方块数据、索引另留；列未加载时到点的计时留着；未加载的格子被唤醒时不当成空气；恢复索引不靠重扫；格式与迁移链不动），详见 §4.5 的状态与决策日志同日「红石计时与更新队列」一节。

### 3.3 红石线形状与斜坡连接的数据模型

**事实基础**：F 表 FT1–FT5、FT9、FW1–FW5；本地 `raw/blockstates/redstone_wire.json` 与 `raw/models/block/redstone_dust_*.json`。

**决定**

1. **状态**：`minecraft:redstone_wire` 加四个属性 `north`、`south`、`east`、`west`，取值 `none`、`side`、`up`，与原版方块状态同名同值；`power` 0–15 不变。十字就是四边都是 `side`，点就是四边都是 `none`，不另加「点」属性。
2. **连接的计算是引擎机制，连向谁是 `rule` 表**：新键 `redstone_wire_connect`，三栏——`all_sides`（四边都连的角色：电源、信号方块、探测铁轨）、`axial`（只沿它的轴连：中继器、比较器）、`facing`（只连它面向的那一面：侦测器）。引擎只知道「这个角色全向连、沿轴连或只连一面」。机关一律不连（FT3）。
3. **每个方向的判定**是纯函数，输入是这一格四周、上方、四个斜上与四个斜下的方块状态：
   - 同高度的邻格可连 → `side`。
   - 否则，本格上方不是导电方块（没被切断），并且斜上方是红石线 → `up`。
   - 否则，斜下方是红石线，并且斜下方那根线的上方（也就是同高度的那个邻格）不是导电方块 → `side`，连向低一格的线。
   - 否则 `none`。
   - 四边里恰好只有一个方向的连接时，把对面也置为 `side`（原版「单一相邻元件连成直线」，FT2）。
   - 重算的触发：这一格、四邻、上方、四个斜上、四个斜下的方块状态有任何变化。重算后只唤醒红石线自己，不唤醒邻居，除非功率变了（FT4）。
4. **供电走连接，不再六邻洪泛**：线网络的邻接是每根线按自己的四个连接属性找到对端（`side` 连到同高度，`up` 连到斜上方）。线往外供电：脚下的方块（任何形状都给，点只给脚下——FW4 与 FT2 合起来就是这一句）；`side` 连接指向的那一格，弱充能（FT7）；指向的机关（FG7 第 ④ 条）；被线盖在下面的机关。电向下传要求上方那根线坐在导电方块上（FT5）。
5. **右键在十字与点之间切换**放在包里：`packs/m6_redstone.gd` 的 `on_use_block` 加一个分支。这是「使用」语义，归 `use_block` 钩子，引擎不写。
6. **渲染的数据模型**：`block_shapes` 的条目增加「分段」写法——一个形状可以是若干段，每段带自己的出现条件和贴图槽：`{"parts": [{"when": {"north": "side|up"}, "box": […], "face": "arm0"}, …]}`。引擎按当前状态挑出成立的段，拼成一个网格。红石线用 9 段（1 个点、4 条平臂、4 条上爬臂），几何照 `redstone_dust_*.json`（平臂 16×8×0，离地 0.25/16；上爬臂 16×16×0，贴在离边 0.25/16 处）。贴图：点 1 张 × 16 级功率，平臂 2 张 × 16 级，上爬臂复用平臂贴图，共 48 槽（图集还剩 587 槽）。

**为什么属性是内容、规则是机制**：属性名来自原版数据，由包声明；「什么样的邻居算可连」是规则；哪些角色可连是数值，进 `rule` 表。引擎里不出现任何原版 id。

**为什么不把 1296 个状态逐一枚举**：四个属性各 3 值，再乘 16 级功率是 1296 个状态。区段的调色板满 256 态后会把新状态静默写成空气（清单 E13）。分段写法只存属性，几何在网格化时现拼，状态数不涨。

**与放置**：红石线能放在哪些方块上（FT1）本线不动，`support` 仍是 `floor`。

### 3.4 发射器行为表

**事实基础**：F 表 FC10–FC13。原版 1.21.4 的发射器行为是代码里的一张大分支（wiki 行为表 30 余行）；1.21.11 之后的快照才改成数据驱动。

**决定：三层解析，顺序固定，都在引擎里。**

1. **规则表 `dispenser_behaviors`**（有序数组）。每行是 `{"match": <物品 id 或 #标签>, "action": <引擎动作名>, …参数}`。引擎实现的动作词表（零内容，参数全是 id 或 `rule` 键名）：

   | 动作 | 参数 | 覆盖的原版行为 |
   |---|---|---|
   | `launch_projectile` | `entity`、`speed`、`damage` | 箭、药水、雪球、蛋 |
   | `place_block` | `block`（缺省取物品的 `place_block`）、`support`、`wear` | 潜影盒、粉雪、打火石放火 |
   | `prime_block` | `block`、`entity`、`fuse` | 打火石或烈焰粉点 TNT |
   | `spawn_entity` | `entity`、`data`、`on_tag` | 矿车（面前是铁轨才生成，否则掉落） |
   | `place_fluid` | `fluid`、`leaves` | 水桶、岩浆桶 |
   | `take_fluid` | `fluids`、`gives` | 空桶舀流体 |
   | `drop` | — | 其余 |

2. **钩子 `dispense_item(pos, dir, stack) -> bool`**：表里没有的动作归包——骨粉、剪刀、玻璃瓶、蜜脾、荧石、水瓶、马铠 / 鞍 / 地毯 / 箱子、头颅、穿盔甲。handler 自己扣物品、写耐久，返回 `true`。
3. **缺省**：投掷器是面前有容器就转进去、否则弹出；发射器是弹出，**不进容器**（FC10）。

**vanilla 的表（1.21.4，按包里现有内容标 ✓，△ 表示依赖不在包里的内容）**

| 物品 | 动作 | 可做 |
|---|---|---|
| `#minecraft:arrows` | `launch_projectile` → `minecraft:arrow` | ✓（已有，改成表） |
| `minecraft:flint_and_steel` | `prime_block`（面前是 TNT）→ `place_block` 火（须有支撑，扣耐久） | ✓（已有，改成表） |
| 水桶、岩浆桶 | `place_fluid` | ✓（已有，改成表） |
| 空桶 | `take_fluid` | ✓ |
| TNT | `prime_block` → 点燃的 TNT，引信 `tnt_fuse_ticks` | ✓ |
| 矿车及其变体 | `spawn_entity`，`on_tag: #minecraft:rails` | ✓（变体随 WP-09） |
| 溅射 / 滞留药水、雪球、蛋 | `launch_projectile` | ✓ |
| 骨粉 | 钩子（包里已有骨粉逻辑） | ✓ |
| 剪刀、玻璃瓶、马铠 / 鞍 / 地毯 / 箱子 | 钩子 | ✓ |
| 潜影盒、盔甲架、船、刷怪蛋、烟花、烈焰粉 | — | △ 对应方块或实体不在包里 |
| 蜜脾、荧石、水瓶、头颅与南瓜 | — | △ 铜块、重生锚、泥、傀儡召唤不在本线 |

**引擎里现有的 9 个原版 id 字面量**（`internal/automation_rails.gd:7-15`）全部迁到表里。这是 AG-1 在红石部分的了结。

**时序一起修**（归 WP-03）：上升沿 → 等 4 刻 → 弹出时才选格（FC10、FC12）。

### 3.5 新元件的角色怎么经 rule 表登记

**原则**：一个方块是什么角色，由包在 `rule` 表里说；角色怎么行为，由引擎实现；行为里的数值全走 `rule`。这是现状的延续——`redstone_engine.gd` 的分派本来就是按 `redstone_tags` 的角色来的（`:247-264`），只是角色不够用。

**现有的保留**：`redstone_tags` 的 11 个角色（wire、block、lever、button、plate、torch、repeater、comparator、observer、lamp、detector），以及四张分表 `redstone_pistons`、`redstone_piston_head`、`redstone_containers`、`redstone_rails`。

**新增的角色与它们的表**

| 角色 | 键 | 语义 |
|---|---|---|
| 信号方块 | `redstone_tags.signal` + `redstone_signal_strong` | 强度电源：输出 = 方块数据的 `power`（0–15），谁都可以用公开接口写。强充能的方向在 `redstone_signal_strong` 里给（陷阱箱向下、避雷针与tripwire 钩向附着块） |
| 反应方 | `redstone_reactors` | id 或标签 → `{prop, mode}`。`follow` = 在沿上把属性置为带电与否；`toggle` = 上升沿翻转；`hook` = 只问钩子 `redstone_activate`，引擎不改方块（落地时加，TNT 用） |
| 被引爆方 | `redstone_primers` | id → `{entity, fuse}`。上升沿把方块换成实体（TNT）。**未采用**（2026-12-18）：TNT 改走反应方表的 `hook` 模式，由 vanilla 的钩子处理函数调用与打火石共用的点燃代码，引擎不必认识 TNT 实体与引信键；取舍见 decisions-log 同日「红石反应方」一节 |
| 传感器 | `redstone_sensors` | id 或标签 → `{layers, recheck_ticks}`。压力板、测重板、tripwire共用一个「实体在场」机制 |
| 测重板 | `redstone_weighted_plates` | id → `divisor`。强度 = 实体数 ÷ `divisor` 向上取整，封顶 15 |
| 可测方块 | `redstone_measurable` | id → `{key}` 或 `{prop}`。比较器读方块数据的某个键，或某个布尔属性（真 = 15） |
| 非导体 | `redstone_nonconductors` | id 或标签的数组。修 FG10 的判定，不改方块定义（`McBlockDef` 的字段预算已满） |
| 漏斗路由 | `hopper_routing` | 容器 id → 各面允许进的格与过滤条件（熔炉、酿造台） |
| 矿车种类 | `redstone_minecarts`、`entity_containers` | 实体 id → 种类与参数；带容器的矿车由 `entity_containers` 给格数 |

**为什么不新设一张大表取代 `redstone_tags`**：既有角色与分表已有数据与用例在用，合并的收益只是好看，代价是全部夹具重写。新增角色各用一张小表，键名带 `redstone_` 前缀。

**纪律**：每个新键都要同时进 `internal/rule_defaults.gd` 的 `_DEFAULTS`（带零包缺省，通常是 0 或空表）和 `packs/rules/rules.json`（带 `_source_*` 出处，指向 F 表编号）。两处没有一致性测试（`○`，两个子代理分别核过），只靠 `Rule.value` 的报错兜底，所以每个工作包的测试清单里都有一条「零包缺省」用例。

### 3.6 Web 端的刻循环性能预算

**事实**

- 时钟每 3 个物理帧一刻，红石排在方块更新、传送门之后（`public/mc_world.gd:325-340`）。
- 帧调度器的走动档预算 `mc/world/frame_budget_usec` 是每帧 4000 µs，Web 不另设值；视距缺省 Web 6。
- 红石刻循环现在只有三个计数上限：每刻 256 次求值（`packs/rules/rules.json:862`）、每刻 64 个活动件、脏队列 1000（`internal/redstone_runtime.gd:16-17`）；满了就丢（`:66`）。三个数都没有实测依据。
- 红石改态的大头多半不在求值而在重建：红石线、中继器、比较器、拉杆、按钮、铁轨都是 `custom` 渲染，每次改态要重建所在区段的自定义网格；含 `custom` 方块的区段不走异步（`internal/streamer.gd:321`，清单 B3）。

**决定**

1. **预算口径**：红石刻循环单刻耗时的 p95 不超过一个走动档帧预算（4000 µs），在验收设备（iPad Safari，决策日志 2026-12-03 ①）上量。取 4000 µs 的来由：和流式作业用同一把尺子；刻每三帧一次，平摊到每帧约 1.3 ms，占 60 帧预算的 8%。
2. **限流用计数，不用墙钟**。玩法代码里禁用墙钟（模块结构门禁）；而且计数上限在同一份 `rules.json` 下双端一致，同一张电路在 iPad 和桌面上行为相同，符合「双端同一套玩法语义」。时间只在工具（探针）里量。
3. **上限的数值为 Web 定一套，双端共用**。iPad 是慢的那一端，桌面直接受益。不引入按平台的系数。
4. **溢出顺延，不丢**（修 E12）。脏格队列与活动件改成「每刻最多处理 N 个，其余留到下一刻」。优先级：到点的计时器 > 脏格求值 > 活动件（轮转）。顺延的量进 F3 调试屏一行。
5. **初始数值是占位，由 WP-00 的实测回填**：`redstone_updates_per_tick` 256 → 128，`redstone_active_per_tick` 64（从常量改成 `rule` 键），`redstone_dirty_cap` 1000（同上，只作防失控的硬上限），新增 `redstone_edits_per_tick` 128。回填公式：每刻最坏耗时 = 求值单价 × N₁ + 活动件单价 × N₂ + 编辑单价（含区段重建）× N₃ ≤ 4000 µs，单价由探针给出。
6. **探针场景**，桌面 headless 与 Web 的 `bench_web` 用同一套布景：256 格红石线阶梯加时钟；64 路漏斗管线；64 扇活塞门；压力板阵列。每个场景报每刻耗时的 p50、p95、max 与顺延量。
7. **区段重建单列**：如果实测发现单次 `custom` 区段重建本身就接近 4000 µs，红石线的改态要合并——同一区段一帧内多次改态只重建一次（现在按区段脏标记，理论上已经如此，要用探针确认）。

**落地修订**（2026-12-18，提交 `e0ae0cc0`）：第 4 条的「每刻最多处理 N 个，其余留到下一刻」已做，但脏格队列不再设硬上限（`redstone_dirty_cap` 没有加）；活动件不设每刻上限（`redstone_active_per_tick` 没有加），改成每刻全部结算、漏斗冷却期内跳过。理由：顺延之后「上限」不再是丢弃点，再留一个键只会让包把它调低成降频。`redstone_updates_per_tick`（现值 256）与 `redstone_edits_per_tick`（未加）的数值回填仍归 WP-13。

**不做的事**：不给红石开线程（Web 单线程）；不做红石组件的视距外冻结（原版没有，而且会改变电路行为）。

### 3.7 命令方块是否纳入本线

**结论：不纳入。**

**理由**

1. 它不是红石问题，是命令系统问题。引擎只有 12 条命令加自定义命令，没有选择器、目标、权限（清单 CAP-05）；游戏模式只有生存与创造，没有冒险与旁观（CAP-13）。原版命令方块的价值全在用选择器对玩家和实体批量执行命令，没有这些，它只是一个「红石一触发就执行一条命令」的盒子。
2. 准入是一整套：只能由创造模式的操作员放置和破坏，界面要开作弊才打得开，权限等级 2，须 `command_blocks_work` 为真（F 表 FM16）。引擎没有「操作员 / 作弊」的概念。
3. 性能：循环型每刻执行命令，命令耗时不封顶，与 §3.6 的预算直接冲突；命令里改方块会绕过每刻编辑上限。
4. 产品面：这是给 6 岁孩子的注意力训练游戏，命令方块是地图作者的工具。第三层真要做脚本化的关卡逻辑，用 §3.1 留下的 `redstone_activate` 钩子就能写一个自己的「触发方块」，不需要引擎认识命令方块。

**留下的接缝**：`redstone_activate` 钩子（任何包都能实现「红石触发就执行一段逻辑」）；`signal` 角色（成功计数 → 强度）；计时持久化（延迟设置）。

**重启条件**（三条都满足时另立一条线）：CAP-05 与 CAP-13 已落地；有第三层的具体需求；命令执行有了单刻预算。

### 3.8 其余取舍（一屏看完）

| 取舍 | 决定 | 理由 |
|---|---|---|
| 活塞移动方块的编辑原因 | 新增 cause `moved`：不结算掉落、不发 `block_broken`、不扣耐久，其余与 `pack` 相同。`generation` 回到「只在生成期」一种含义 | 清单 AG-5 说的「一个原因两种语义」是 E2 / E3 / E8 的共同根因。不新增原因的话，就得让 `generation` 有时通知有时不通知，更糟 |
| 活塞计时模型 | 起始延迟固定 1 刻，伸出 2 刻；伸出期间掉电 = 方块已到位但不回拉（吐块）。不模拟半刻，不做「移动中的方块」实体 | 原版的起始延迟是 0 或 1 刻，取决于它是在哪一阶段被充能的（FM2）；引擎的求值在一个确定的阶段，取 1 作确定性近似。吐块只依赖「伸出完成前有没有掉电」，瞬时到位加一个「伸出中」状态就够复现 |
| 准连通性 | 只做立即型：上方那一格「会被激活」即激活，在求值时直接算，不要求额外的方块更新。更新型（BUD 开关）不做，写进已知偏差 | 立即型与更新型的区别依赖方块更新传播的精确时序（FG9），我们的唤醒是近似，做不准的宁可不做 |
| 幽匿感测体 | 不纳入 | 振动系统要给玩家、生物、方块、投射物的几十种动作各定频率并全局派发，还牵涉幽匿尖啸体与监守者（都不在包里）。`signal` 角色留给它 |
| 合成器 | 可选工作包 WP-14 | 依赖 WP-07 与 WP-10，做不做由 PO 定 |
| 中继器 / 比较器的 `facing` 语义 | 不改。引擎里 `facing` = 输出方向，与原版方块状态（= 输入方向）相反，贴图旋转已按引擎的语义烘（`tools/bake-block-atlas.mjs:137-138`） | 改语义要动数据、贴图与全部用例，而两者只差一个约定 |
| 放置朝向（修 E17） | 新增两个引擎保留标签：`mc:faces_look`（放下时 `facing` 取视线方向）与 `mc:faces_clicked`（取被点击面的反方向，向上时取 `down`）。`_place_props` 按标签分支 | 中继器 / 比较器背向玩家、漏斗朝向被点击的面，都是「这类方块怎么放」的数据，不该按 id 写进引擎 |
| 带容器的矿车怎么被访问 | 复用 `McWorld.get_container(pos)`：该格没有容器方块、但有带容器的实体时，返回那个实体的库存。不新增公开成员 | 投掷器、漏斗、探测铁轨上的比较器都按位置找容器，这样它们不用改；HUD 开屏也能直接 `bind`。代价是 §3.1 的文档要改一句，记进 engine-api |

## 4. 工作包（按依赖排序）

### 4.1 总表

| 包 | 名称 | 性质 | 前置 | 了结的清单编号 |
|---|---|---|---|---|
| WP-00 | 基线、探针与守卫 | 无行为变化 | — | E10（关闭）、TG-17 的起点 |
| WP-01 | 编辑原因 `moved` 与方块数据归属（**已落地**，提交 `e5ce045a`） | 地基 | — | E2、E3、E8、AG-5、R3（活塞部分）、TG-04；E11 的最小实现 |
| WP-02 | 充能模型：强弱分离、激活规则、准连通性（**第 7 条已落地**，另落了第 4 条的非导体表、先只登记 TNT，提交 `cd4a780e`） | 机制 | WP-01 | E17、E18、E19（TNT 一半已修）、AG-3（根因，已修）、CAP-10（准连通性） |
| WP-03 | 计时持久化与延迟对齐（**计时持久化与顺延已落地**：第 1 条、第 5 条的顺延部分，提交 `e0ae0cc0`） | 机制 | WP-01 | R7（已修）、E12（顺延已修，上限数值归 WP-13）、E15、E16、E25、CAP-03 / AG-2（红石部分已修） |
| WP-04 | 红石线形状与连接 | 机制 + 渲染 | WP-02、WP-03 | CAP-10（形状、斜坡） |
| WP-05 | 火把烧毁与更新传播（**第 3 条「编辑通知自己」已落地**，提交 `e0ae0cc0`） | 机制 | WP-03、WP-04 | CAP-10（烧毁）、E4（已修） |
| WP-06 | 活塞语义 | 机制 | WP-01、WP-02、WP-03 | 活塞时序的其余部分（E11 的最小实现已随 WP-01 落地） |
| WP-07 | 漏斗、发射器、投掷器 | 机制 | WP-02、WP-03 | E6、AG-1（红石部分）、CAP-11（行为表部分） |
| WP-08 | 铁轨 | 机制 + 内容 | WP-02、WP-03 | CAP-37 |
| WP-09 | 矿车 | 机制 + 内容 | WP-08 | E20、CAP-38 |
| WP-10 | 可被红石驱动的功能方块（**门 / 活板门 / 栅栏门与 TNT 的红石引爆已落地**，提交 `cd4a780e`） | 机制 + 内容 | WP-02、WP-03 | R8、R9（已修）、CAP-36（TNT 部分已修） |
| WP-11 | 可测方块与可变强度电源 | 机制 + 内容 | WP-02、WP-04 | #37、#39、CAP-35 |
| WP-12 | 内容补全与放置规则 | 内容 | WP-02、WP-10、WP-11 | #1、#2、#4、#18、#19、#20 的内容项 |
| WP-13 | Web 预算落地与验收 | 收口 | WP-00 与以上全部 | E12、WEB 条目相关部分 |
| WP-14 | 合成器（可选） | 机制 + 内容 | WP-07、WP-10、WP-11 | #26 |

依赖关系：WP-00 与 WP-01 可以并行；WP-02 之后 WP-03、WP-06、WP-07、WP-08、WP-10 可以并行；WP-04 之后 WP-05、WP-11；WP-08 之后 WP-09；WP-12 跟在各机制包之后分批做；WP-13 最后。

**每个包共同的收尾**：`npm run test:fast`、`npm run lint:gd`、`npm test` 全绿；新增的数值字面量进 `godot/tools/t3_numbers.json` 的理由，或改成 `rule` 键；新的内部文件若以参数形式访问 `world._成员`，须上报 lead 批 FT8 白名单条目（`tools/t8-baseline.json`，总数上限 37），不得自加；自写代码零注释。

### 4.2 WP-00 基线、探针与守卫

- **目标**：不改任何行为，给后面的包立基线。出红石压力探针在桌面与 Web 上的单价；给「现在就是对的」口径补守卫用例，防止重构时改坏；F3 加一行红石计数。
- **涉及文件**：新增 `tools/redstone_probe.gd` 与对应 `.tscn`（仿 `tools/entity_probe`）；`tools/pages/bench_web.gd`（加 `--scene=redstone`）；`internal/hud/hud_debug.gd`（加一行）；`internal/redstone_runtime.gd`（暴露只读的顺延计数）；`tests/test_redstone_live.gd`（追加）。
- **做法**：四个探针场景见 §3.6 第 6 条。守卫用例把 F 表里引擎已经一致的口径各锁一条：漏斗同刻先推后抽（FC2）、石按钮 20 刻（FP2）、线每格 −1（FT6）、火把 2 刻（FP6）、中继器 2 / 4 / 6 / 8 刻（FT11）、推 12 拒 13（FM1、FM7）、粘液与蜂蜜不互粘（FM6）、TNT 引信 80（FM11）、充能轨加速 0.06 上限 0.4（FR7）、容器满度公式用 wiki 的例子「300 件 / 9 格 → 8」（FS1）。
- **验收口径**：探针在桌面与 Web 各出一份报告（每刻耗时的 p50、p95、max，顺延量）；守卫 10 例全绿；既有红石 43 例的断言一条没改；零包下探针不报错。
- **测试清单**：守卫 10 例（上列）；探针自身的冒烟 1 例（headless 跑完四场景、字段齐全）。
- **rule 键**：无。

### 4.3 WP-01 编辑原因 `moved` 与方块数据归属

**状态：已落地（2026-12-18，提交 `e5ce045a`）。** 清单里的 E2、E3、E8、E11、R3、AG-5、TG-04 已改为「已修」。有三点与本节初稿不同，以决策日志同日「活塞移动」一节为准：① E11 的最小实现随本包落地——运行期按 `rule("piston_move_ticks")` 判定「伸出完成前掉电」，粘性活塞收回但不回拉；WP-06 余下的时序部分不变。② 擦方块数据的规则写成「同一批里每格只判一次、看结算后的最终状态」，比初稿那句多考虑了同一格在同一批里被写两次的情形（粘性活塞回拉时，运行期先移除活塞头、再把方块拉进同一格）。③ 顺手删掉了活塞头格上无人读取的 `head` 标记，既有用例里 4 处断言它的地方改为断言该格无数据。

- **目标**：把「方块被活塞移动」从 `generation` 的语义里分出来；修 E2、E3 与 E8 的根因。
- **涉及文件**：`public/mc_world.gd`（`edit` 的门槛 `:297`、结算的擦除规则 `:543-544`）；`internal/piston_engine.gd`（`:136-139`、`:146-149`、删 `_rescue_later` / `_rescue`）；`docs/mc-base/engine-api-v0.1.md`（§3.1 cause 列表、§3.10 `block_edited` 行）；`tests/test_piston_engine.gd`、`tests/gate/test_t4_trial_pack.gd`。
- **做法**：
  1. 新 cause `moved`：`edit()` 里与 `pack` 同路（置 `modified`、标脏、入待结算队列）；结算时不走掉落、`block_broken`、耐久那三段，其余照常发 `block_edited`、通知邻居、唤醒红石 / 传送门 / Boss / 酿造 / 流体。
  2. `piston_engine._execute` 的 `generation` 改 `moved`。延迟两拍补写数据的 `_rescue` 整段删除。
  3. 结算的擦除规则改成：新状态是空气就擦；否则新旧 def 不同且 cause 不是 `moved` 才擦。这样「先 `edit` 到位、再 `set_block_data` 写回数据」的现有顺序不用改，数据也不会被下一次结算擦掉。
  4. `mc:` 保留键的约定写进 engine-api §3.1 的 `get_block_data` 行；`head: true` 残留删掉。
  5. 文档改对：engine-api §3.10 现在把 `generation` 列在 `block_edited` 的 cause 里，而代码从不为它发事件。
- **验收口径**：活塞把方块推进相邻区块，走远让区块卸载，再读档，方块还在；被推到空中的沙会下落；被推走的方块留下的空位光照会更新；粘性活塞回拉一个带数据的方块（告示牌、调过档的中继器），数据还在；`block_edited` 以 `moved` 发出，且没有掉落物；`generation` 的行为一字未变。
- **测试清单**：`test_piston_engine.gd` 现有 11 例改走运行期路径（放活塞、供电、推刻），不再直调引擎函数；新增跨区块推入 + 卸载 + 存读档、邻居更新、光照更新、数据保留、事件载荷各 1 例；FT4 的事件 cause 类型断言更新；`test_chunk_column.gd::test_modified_not_on_generation` 保持通过（守 `generation`）。
- **rule 键**：无。

### 4.4 WP-02 充能模型：强弱分离、激活规则、准连通性

**状态：部分落地（2026-12-18，提交 `cd4a780e`）——第 7 条「反应方与钩子」已做，第 4 条的非导体表先落了 TNT 一条。** 与本节初稿不同的地方，以决策日志同日「红石反应方」一节为准：① 反应方多一种 `hook` 模式（只问钩子 `redstone_activate`，引擎不改方块），TNT 走它而不是 WP-10 的 `redstone_primers`；② 成对方块（上下两格、沿朝向两格）按一个整体算，沿的记忆按格子存并记着当时的方块 id；③ `redstone_nonconductors` 的键是方块 id 或 `#标签` 的数组，vanilla 目前只登记 TNT，活塞仍导电；④ 反应方的「激活」沿用现有的弱充能口径，等本包第 2 条的 `is_activated` 落地后一并切换。其余各条未动。

- **目标**：一个函数回答「这一格是否被激活」，强弱分开，导体表数据化，准连通性（立即型）。
- **涉及文件**：`internal/redstone_engine.gd`（`strong_power_from` `:25-56`、`_charged` `:276-292`、`_base_power` `:295-310`、`_wire_seed` `:320-332`、`_input_from` `:378-390`、`_rear_signal` `:393-402`、`_solid_def` `:267-273`）；`internal/redstone_runtime.gd`（`_eval` 分派、`_piston` `:481-492`、`_container` `:693-704`）；`public/mc_player.gd`（`_place_props` `:1884-1900`）；`tools/bake-vanilla-blocks.mjs`（`EXTRA_TAGS`）；`packs/rules/rules.json`；`docs/mc-base/engine-api-v0.1.md`（§3.11 新钩子 `redstone_activate`、`projectile_hit`）。
- **做法**：
  1. 强充能按角色给方向：拉杆、按钮只向附着块；压力板只向下；火把只向上；红石块没有强充能；中继器、比较器、侦测器只向 `facing`；信号方块查 `redstone_signal_strong`。新增 `weak_power_from(pos, dir)`，全向。
  2. 新增 `is_activated(pos) -> bool`，按 FG7 的四条写；所有机关角色（活塞、灯、发射器、投掷器、漏斗锁、充能轨与激活轨、反应方）都只问它。活塞额外不吃正前方的电源（FG7 的例外）。
  3. `_base_power` 删掉「相邻实心块被强充能就算带电」那一句。线、中继器、比较器的取电改到强弱两个函数上：线被相邻电源或强充能方块供电（FT5）；中继器、比较器读背后方块的强或弱。
  4. 导体判定加一条 `redstone_nonconductors`。
  5. 准连通性：`redstone_qc` 里的角色（活塞、发射器、投掷器）在自己没被激活时再算一次上方那一格。
  6. 红石线的指向先留一个查询函数 `wire_points_to(wire_pos, target_pos)`，本包里返回「相邻即指向」（保持现状），WP-04 换成真实现。
  7. 反应方与钩子：`_eval` 里新增「反应方」一类，在沿上先调 `redstone_activate`，再查 `redstone_reactors`。`follow` 只在沿上写属性，带电期间不动（这样带电时被手动关上的门不会自己弹开，FM10）。
  8. 放置朝向：`_place_props` 按 `mc:faces_look` / `mc:faces_clicked` 分支；vanilla 给中继器、比较器打前者，漏斗打后者。
  9. `projectile_hit` 钩子接到投射物命中方块的那一处。
- **验收口径**（每条对应 F 表一句）：拉杆贴在方块侧面，方块另一侧的红石线不亮，同一侧的活塞伸出（FP1、FG5）；火把旁边的方块不带电，火把上方的方块带电（FP7）；红石线放在方块上、活塞贴着方块侧面，活塞伸出（FG6）；强充能不穿两层（FG5）；红石块旁边的线亮，它隔一个方块的线不亮（FP9）；活塞与 TNT 不导电（FG10）；活塞上方那一格有电源时活塞伸出，哪怕上方是空气（FG8）；中继器放下后箭头背向玩家，输入来自玩家这一侧（FT10、FT16）；漏斗朝向被点击的面，点顶面朝下（FC6）；拉杆驱动门、压力板驱动栅栏门、红石引爆 TNT 三条端到端。
- **测试清单**：`test_redstone_engine.gd` 的强弱用例重写（6 例 → 约 16 例）；`test_redstone_live.gd` 追加准连通性 3 例、放置朝向 3 例、弱充能 3 例、非导体 2 例、反应方 3 例；`test_vanilla_m6_e2e.gd` 追加「中继器由玩家放下」1 例；FT4 追加两条钩子的签名与实参断言；零包缺省 1 例。
- **rule 键**：`redstone_nonconductors`、`redstone_qc`、`redstone_reactors`、`redstone_signal_strong`、`redstone_tags.signal`。

### 4.5 WP-03 计时持久化与延迟对齐

**状态：部分落地（2026-12-18，提交 `e0ae0cc0`）——第 1 条「计时落方块数据」与第 5 条里「溢出顺延」的部分已做。** 与本节初稿不同的地方，以决策日志同日「红石计时与更新队列」一节为准：① 方块数据是计时的唯一一份，运行期只留「格子 → 最早到点刻」的索引，不另留内存计时表；② 所在列未加载时到点的计时留着不消耗，列就绪后补上；所在列未加载的格子被唤醒时求值直接返回，不再当成空气；③ 没有新增 `redstone_active_per_tick` / `redstone_dirty_cap`：脏格队列不再有容量上限、只受 `redstone_updates_per_tick` 约束，活动件每刻全部结算（漏斗冷却期内跳过）——顺延之后上限不再是丢弃点，再留键只会让包把它调低成降频；④ 读档后与切层后由 `McWorld` 调 `redstone_runtime.restore_ticks` 重建索引，不等重扫排到那一列；⑤ 存档格式号与片段版本都没动，旧档没有 `mc:tick` 等于没有挂起的计时，迁移链没有动。第 2、3、4、6 条（新计时种类、发射器上一刻带电入档、中继器锁定语义、按钮时长表）与 `redstone_edits_per_tick` 未动。

- **目标**：计时器落方块数据；比较器、发射器、投掷器、红石灯的延迟对齐原版；溢出顺延不丢。
- **涉及文件**：`internal/redstone_runtime.gd`（`_timers` 及 `_arm` / `_cancel` / `_has_timer` / `_run_timers` / `_fire` `:564-621`，`_drain_dirty` `:305-315`，`_tick_active` `:639-656`，`_comparator` `:460-463`，`_container` `:693-704`，`_repeater` `:428-442`）；`public/mc_world.gd`（`set_block_data` 唤醒红石 `:894-898`）；`internal/rule_defaults.gd`、`packs/rules/rules.json`；`docs/mc-base/engine-api-v0.1.md`（`mc:` 保留键）。
- **做法**：
  1. 计时的增删查改到方块数据的 `mc:tick`；`scan_column` 扫到带计时的格子时唤醒。
  2. 新增计时种类：`comparator`（2 刻）、`dispense`（4 刻）、`lamp_off`（4 刻）。比较器改成立沿排程；发射器 / 投掷器上升沿后排程，到点才选格、才判定「面前是容器且收得下」（FC12）。
  3. 发射器 / 投掷器的「上一刻带电」写进方块数据。
  4. 中继器：锁定时不取消已排的计时，只是不触发（FT14）；到点时若目标态与起点相同而输入已经回到原态，按 FT13 拉长脉冲。
  5. 三个上限改成 `rule` 键，溢出顺延；新增每刻编辑上限；F3 加一行。
  6. 按钮时长从单值改成表（石 20、木 30）。
- **验收口径**：比较器上升沿 2 刻后才有输出（FT16）；拉下拉杆 4 刻后发射器弹出，持续带电不重复，读档后不弹出（FC10）；灯断电 4 刻后熄灭（FM8）；侦测器脉冲中存档、读档，下一刻熄灭；火把翻转中存档、读档，到点翻转；切层再切回，挂起的计时还在；中继器被锁定期间挂起的计时在解锁后继续；256 个漏斗同时工作，顺延量在 F3 上可见且每刻都在推进。
- **测试清单**：`test_redstone_live.gd` 追加约 12 例（上列各一条）；`test_save.gd` 1 例、`test_dimension_layers.gd` 1 例（计时随存档与切层）；`test_automation_rails.gd` 追加 4 刻延迟 2 例；零包缺省 1 例。
- **rule 键**：`redstone_comparator_delay_ticks`、`redstone_dispense_delay_ticks`、`redstone_lamp_off_ticks`、`redstone_button_ticks`（改表）、`redstone_updates_per_tick`、`redstone_active_per_tick`、`redstone_dirty_cap`、`redstone_edits_per_tick`。

### 4.6 WP-04 红石线形状与连接

- **目标**：红石线有形状，供电走连接，渲染照原版的分段模型。
- **涉及文件**：`internal/redstone_engine.gd`（网络 `:70-104`、`:335-350`，取电 `:320-332`）；`internal/redstone_runtime.gd`（`_wire` `:402-408`、唤醒范围）；`internal/block_updates.gd`（自身与斜向的唤醒）；`internal/block_shapes.gd`、`internal/custom_mesher.gd`（分段）；`tools/bake-vanilla-blocks.mjs`（`PROPERTIES` `:263`）；`tools/bake-block-atlas.mjs`（`:166` 与 48 槽贴图）；`packs/rules/rules.json`（`block_shapes.wire`、`redstone_wire_connect`）；`packs/m6_redstone.gd`（右键）；`tests/test_redstone_engine.gd`、`tests/test_redstone_live.gd`、`tests/test_nonfull_geometry.gd`。
- **做法**：§3.3 的六条。WP-02 留下的 `wire_points_to` 换成按连接属性的实现；机关激活规则的第 ④ 条从此生效。
- **验收口径**：孤立的一根线是十字，右键后是点，点只给脚下的方块供电（FT2、FW4）；线旁放一个拉杆，线连成指向拉杆的直线（FT2）；线在台阶上自动上爬，下方那根线的上方放一个导电方块后连接被切断（FT1、FT5）；电只能从坐在导电方块上的高线传到低线，玻璃上的不行（FT5）；指向别处的带电线不激活旁边的活塞（FG7）；拐角显示点加两臂；功率只变贴图不变几何。
- **测试清单**：`test_redstone_engine.gd` 追加形状与连接约 12 例；`test_redstone_live.gd` 追加右键切换、斜坡断开、指向激活 3 例；`test_nonfull_geometry.gd` 追加分段形状的几何断言 2 例；贴图断言 1 例（48 槽在图集内）。
- **rule 键**：`redstone_wire_connect`。
- **门禁注意**：不碰 `internal/chunk_mesher.gd` 与 `packs/gen/*.gd`，`bridge-parity` 不受影响（分段走 `custom_mesher`）。

### 4.7 WP-05 火把烧毁与更新传播

**状态：部分落地（2026-12-18，提交 `e0ae0cc0`）——只有第 3 条「编辑通知自己」已做（E4）。** 落位的方块与原先不同种时（新放、换种、被活塞移入），被编辑的那一格自己也收到 `neighbor_update`（`from_pos == pos`）；只改状态的编辑不通知自己——第一版对每笔编辑都发，结果悬空摆着的拉杆一扳动就被当作悬空附着物拆掉，原版也是「状态变化只通知邻居，放下新方块才走自己的放置逻辑」。第 1、2 条未动。

- **目标**：火把烧毁；电源改态后的两格唤醒；编辑通知自己。
- **涉及文件**：`internal/redstone_runtime.gd`（`_torch` `:410-426`、`_relay` `:379-400`）；`internal/block_updates.gd`（`:60-77`）；`internal/particle_engine.gd`（烟）；`packs/rules/rules.json`。
- **做法**：
  1. 每只火把在内存里记最近 60 刻内的熄灭时刻；超过 8 次即烧毁：熄灭、冒烟、忽略改态，直到窗口内少于 8 次；160 刻后尝试重新点亮；收到方块更新也重新点亮（FP8）。计数只在内存，不持久化。
  2. 电源角色（拉杆、按钮、压力板、火把、侦测器、信号方块、探测铁轨）改态时，唤醒曼哈顿距离两格内的登记格（FG12）。
  3. 编辑结算时除了通知六邻，也通知被编辑的那一格自己（修 E4：沙放在空中会掉，红石线被邻居改变后会重算）。
- **验收口径**：两只火把做的快速振荡器会烧毁并停下，过一会儿自行恢复；正常电路里的火把不烧毁；沙子放在空中下一刻变成下落实体；两格外、中间隔着空气的活塞能在电源翻转时动作（立即型准连通性成立的前提）。
- **测试清单**：`test_redstone_live.gd` 追加烧毁、恢复、不误烧 3 例；`test_block_updates.gd` 追加自身通知 1 例；E4 的复现用例 1 例（沙放空中）。
- **rule 键**：`redstone_torch_burnout`。

### 4.8 WP-06 活塞语义

- **目标**：起始延迟与伸出耗时、伸出中掉电的吐块、推实体、不可推表对齐、被移动的侦测器发脉冲。
- **涉及文件**：`internal/piston_engine.gd`；`internal/redstone_runtime.gd`（`_piston` `:481-514`）；`internal/piston_engine.gd::_is_immovable` `:177-189`；`tools/bake-vanilla-blocks.mjs`（`EXTRA_TAGS` 合成 `minecraft:immovable`）；`packs/rules/rules.json`；`tests/test_piston_engine.gd`、`tests/test_redstone_live.gd`。
- **做法**：
  1. 活塞加状态：收起 → 起始延迟 → 伸出中 → 已伸出 → 起始延迟 → 收回中 → 收起。方块在「起始延迟」结束的那一刻一次性到位（沿用 WP-01 的 `moved`）；「伸出中」持续 2 刻；在「伸出中」掉电则直接进入收回、不回拉（FM3、FM5）。粘性活塞只在「已伸出」状态下掉电才回拉。
  2. 推实体：伸出时对路径做一次球形重叠查询，把碰到的实体沿推动方向挪出去（只用公开的 `teleport` / `knockback`）。
  3. 不可推表：包里在原版不可推的方块（黑曜石、基岩、各类容器、已伸出的活塞、末地传送门框架等）经 `EXTRA_TAGS` 合成 `minecraft:immovable` 标签——这个标签在 `piston_immovable_tags` 里被引用，却不在任何方块上（`○`）。
  4. 侦测器被 `moved` 原因移动后发一次脉冲（FP11）。
  5. 删除运行期不传 `short_pulse` 的旧路径（E11 由第 1 条覆盖）。
- **验收口径**：拉杆拉下后活塞下一刻才动（FM2）；1 刻脉冲下粘性活塞把方块推出去不拉回（FM5）；持续供电下正常回拉（FM4）；路径上的僵尸与掉落物被推开；13 格不动、不可推方块挡住时整列不动、粘液块旁边被挡时活塞不伸出（FM6、FM7）；用例全部走「放活塞、供电、推刻」的运行期路径（TG-04）。
- **测试清单**：`test_piston_engine.gd` 追加时序 4 例、实体 1 例、侦测器 1 例；`test_redstone_live.gd` 追加吐块 1 例、1 刻时钟驱动的活塞门 1 例。
- **rule 键**：`piston_start_delay_ticks`、`piston_move_ticks`。

### 4.9 WP-07 漏斗、发射器、投掷器

- **目标**：发射器行为表与钩子；引擎里不再有原版 id；漏斗的容器交互路由与 7 刻冷却；发射器不进容器。
- **涉及文件**：`internal/automation_rails.gd`（`:7-15`、`:23-41`、`:44-58`、`:174-194`）；`internal/redstone_runtime.gd`（`_container` `:693-704`）；`packs/vanilla_pack.gd`（注册 `dispense_item`）；`packs/rules/rules.json`；`docs/mc-base/engine-api-v0.1.md`（§3.11）。
- **做法**：§3.4 的三层。另加：`hopper_routing`（熔炉：顶面进原料格、侧面只进燃料、下方抽产物格；酿造台同 FC9）；物品被别的漏斗推进空漏斗时冷却 7 刻（FC5）；收集判定改成「漏斗格内或正上方一格内的掉落物」（FC4）；漏斗的每刻检查不再受活动件切片影响（优先级见 §3.6）。
- **验收口径**：拉杆 → 发射器装箭 → 4 刻后射出；发射器对准箱子装石头 → 石头弹出来而不是进箱子（FC10）；投掷器对准箱子 → 进箱子，箱子满了不触发（FC12）；漏斗对准熔炉顶面放矿石进原料格、对准侧面放煤进燃料格、对准侧面放矿石不进去（FC8）；漏斗对着漏斗推空漏斗，后者 7 刻后转出（FC5）；`internal/` 里不再有 `minecraft:arrow`、`minecraft:flint_and_steel` 等字面量；零包下 `dispenser_behaviors` 为空、发射器只弹落。
- **测试清单**：`test_automation_rails.gd` 追加行为表 6 例、钩子 1 例、路由 4 例、7 刻冷却 1 例；FT4 追加 `dispense_item` 钩子断言；零包缺省 1 例。
- **rule 键**：`dispenser_behaviors`、`hopper_routing`、`hopper_push_cooldown_ticks`。

### 4.10 WP-08 铁轨

- **目标**：铁轨有 `shape`（直线、弯道、斜坡），放置与邻居变化时自动配置；充能轨连锁点亮；探测轨 20 刻保持并读矿车；激活轨有行为。
- **涉及文件**：`internal/redstone_runtime.gd`（`rail_info` `:179-189`、`_rail` `:689-691`、`_tick_carts` `:706-730`）；`internal/automation_rails.gd`（`step_minecart` `:61-86`）；`public/mc_entity.gd`（`_integrate_rail` `:445-471`）；`tools/bake-vanilla-blocks.mjs`（`PROPERTIES` `:273-274`）；`tools/bake-block-atlas.mjs`（`ROT_TURNS` `:491`）；`packs/rules/rules.json`。
- **做法**：
  1. 铁轨的属性从 `axis` 换成原版的 `shape`（FR15）；充能 / 探测 / 激活铁轨只取直线与四个斜坡。
  2. 自动配置是引擎机制，按 FR1、FR2 的优先级写；放铁轨或邻居变化时重算。
  3. 矿车沿 `shape` 行进：弯道转向，斜坡上下一格。
  4. 充能轨、激活轨的带电沿相连的同种铁轨传播，每侧最多 8 段（FR6、FR9）；充能轨的激活走 `is_activated`，点或指向别处的线不再激活它；静止矿车朝背离面前不透明方块的方向起动（FR7）。
  5. 探测轨带电后每 20 刻复查一次（FR8）；比较器经探测轨读矿车内容（依赖 WP-09）。
  6. 激活轨：活动时把骑手 eject、禁用漏斗矿车、点燃 TNT 矿车（后两条依赖 WP-09）。
- **验收口径**：在平地上连铺铁轨得到直线，拐角自动成弯道，贴着台阶铺自动成斜坡；矿车过弯道转向、上斜坡爬一格；一段 17 节的充能轨在中间供电时全部点亮；矿车压过探测轨后信号至少持续 20 刻；矿车驶过激活的激活轨时骑手下车。
- **测试清单**：`test_automation_rails.gd` 追加弯道、斜坡、连锁、起动 4 例；`test_redstone_live.gd` 追加探测轨保持、激活轨 eject 2 例；`test_nonfull_geometry.gd` 追加 `shape` 贴图断言 1 例。
- **rule 键**：`powered_rail_chain`、`detector_rail_hold_ticks`。

### 4.11 WP-09 矿车

- **目标**：矿车能坐；按种类的阻力与损毁；箱子、漏斗、TNT、动力四种矿车。
- **涉及文件**：`packs/m5_survival.gd`（`_RIDEABLES` `:6`、`use_entity` 分支 `:49-52`）；`public/mc_player.gd`（`:1685-1690`、骑乘驱动）；`public/mc_entity.gd`（`:320`、`:445-471`）；`internal/mount_breed.gd`（`:119-128`）；`internal/automation_rails.gd`；`public/mc_world.gd`（`get_container` `:719`）；`public/mc_entities.gd`（存读档）；`packs/entities/*.tres`（四个新实体）、`packs/items` 与配方（随烘焙）；`docs/mc-base/engine-api-v0.1.md`（`get_container` 一句、`physics_kind` 一行）。
- **做法**：
  1. 入座：`use_entity` 对 `physics_kind == rail` 的实体放行，不需要驯服；骑乘时按前进推车（FR10）；下沿照既有 `dismount`。
  2. 阻力按种类走 `rule`（箱子矿车按载重的动量公式 FR11）；损毁改成伤害累计制（FR10）。
  3. 带容器的矿车：`entity_containers` 给格数，库存随实体数据存读档；`get_container(pos)` 在该格没有容器方块时返回矿车的库存（§3.8）。
  4. 漏斗矿车每刻从上方拉 1 件并捡拾掉落物，经激活轨启停（FR12）；TNT 矿车经激活轨 4 秒后爆炸（FR13）；动力矿车吃煤 / 木炭，4 格每秒，能推别的矿车（FR14）。
- **验收口径**：右键空矿车坐进去，按前进能走，潜行下车；矿车驶过激活的激活轨时乘客下车；右键箱子矿车开 27 格界面，存读档后东西还在；漏斗矿车经过掉落物时把它收进来；矿车被 5 点以上伤害一击打碎并掉落。
- **测试清单**：新增 `tests/test_minecarts.gd`（入座、驱动、下车、四种变体各 1–2 例、存读档 2 例、损毁 1 例）；`test_mount_breed_tame.gd` 追加 1 例（马与驴的驯服门槛不变）。
- **rule 键**：`redstone_minecarts`、`entity_containers`、`minecart_damage_scale`、`minecart_break_threshold`、`minecart_drag`、`furnace_minecart_fuel_ticks`、`furnace_minecart_speed`、`hopper_minecart_rate`、`tnt_minecart_fuse_ticks`。

### 4.12 WP-10 可被红石驱动的功能方块

**状态：部分落地（2026-12-18，提交 `cd4a780e`）——第 1、2 条与第 3 条的红石引爆已做。** 与本节初稿不同的地方，以决策日志同日「红石反应方」一节为准：① `redstone_reactors` 登记的是包里实际的标签 `#minecraft:wooden_doors` / `#minecraft:wooden_trapdoors` / `#minecraft:fence_gates`（包里没有 `#doors` / `#trapdoors` 这两个标签）；② 第 3 条的做法改为钩子：TNT 在反应方表里登记 `hook` 模式，由 vanilla 的 `redstone_activate` 处理函数调用与打火石共用的点燃代码，不另设 `redstone_primers`；被爆炸引爆的 10–30 刻随机引信未做；③ 铁门、铁活板门（第 2 条后半）与第 4、5 条（铜灯、音符盒、钟）未动。带电时手动关门、断电再通电才重开（FM10）已随第 1 条成立。

- **目标**：门、活板门、栅栏门受红石驱动；栅栏门能手动开关；TNT 被红石引爆；音符盒、钟、铜灯成套。
- **涉及文件**：`packs/m3_behaviors.gd`（`:54-58`、`:80-97`）；`packs/vanilla_pack.gd`（注册 `redstone_activate`）；`packs/rules/rules.json`（`redstone_reactors`、`redstone_primers`）；`tools/bake-vanilla-blocks.mjs`（新方块）；`packs/sounds/sounds.json`；`tests/test_redstone_live.gd`、`tests/test_vanilla_m6_e2e.gd`。
- **做法**：
  1. `redstone_reactors` 登记 `#minecraft:doors`、`#minecraft:trapdoors`、`#minecraft:fence_gates` → `open`；`follow` 只在沿上写，带电期间不动（FM10）。
  2. 栅栏门的手动开关补进 `on_use_block`（R9）；铁门、铁活板门不接手动开关。
  3. `redstone_primers` 登记 TNT：上升沿换成点燃的 TNT 实体，引信 `tnt_fuse_ticks`（FM11）。被爆炸引爆时的 10–30 列随机引信一并做。
  4. 铜灯：`redstone_reactors` 里 `mode: toggle`，`lit` 控光（FP17）。氧化不做。
  5. 音符盒、钟：方块、物品、配方、贴图随烘焙进包；行为走 `redstone_activate` 钩子，发声经 `Mc.audio.play`。音符盒的音高与乐器表进 `rule`。
- **验收口径**：拉杆 → 门、活板门、栅栏门开合；带电时手动关门，门保持关着，断电再通电才重开（FM10）；红石信号 → TNT 变成点燃的 TNT（FM11）；铜灯每来一个上升沿翻转一次；音符盒上升沿发声、持续带电不重复；钟收到信号响一次（FM13）。
- **测试清单**：`test_redstone_live.gd` 追加门 / 活板门 / 栅栏门各 1 例、手动关门 1 例、TNT 1 例、铜灯 1 例、音符盒 1 例、钟 1 例；`test_vanilla_m6_e2e.gd` 追加方块与配方登记 1 例；`tests/gate/test_t4_trial_pack.gd` 追加 `redstone_activate` 断言。
- **rule 键**：`redstone_primers`、`note_block_instruments`、`note_block_pitch`。

### 4.13 WP-11 可测方块与可变强度电源

- **目标**：`signal` 角色落地；比较器能读容器以外的方块、能隔着导电方块读；阳光探测器、陷阱箱、测重压力板、标靶、tripwire、避雷针成套。
- **涉及文件**：`internal/redstone_engine.gd`（`_rear_signal` `:393-402`、新增 `signal` 角色与可测读取）；`internal/redstone_runtime.gd`（传感器机制、信号方块改 `power` 时的唤醒）；`public/mc_world.gd`（`set_block_data` 唤醒、开屏计数）；`public/mc_hud.gd`（开屏 / 关屏通知）；`packs/m6_redstone.gd`（标靶、tripwire、阳光探测器的使用）；`tools/bake-vanilla-blocks.mjs`；`packs/rules/rules.json`。
- **做法**：
  1. `signal` 角色：`strong_power_from` 与 `weak_power_from` 读方块数据的 `power`；`set_block_data` 改到 `power` 时唤醒。
  2. 可测：比较器背后那一格按 `redstone_measurable` 读（蜂箱的蜂蜜量、堆肥桶与炼药锅的层级、末地传送门框架的 `eye`、铜灯的 `lit`）；中间隔一个导电方块时多看一格（FT18）。嘎枝之心按距离的公式走 `redstone_activate` 之外的另一个口子：包直接写 `power`。
  3. 传感器：`redstone_sensors` 统一「实体在场」机制，触发体是 1 格 × 1/4 格高的盒（FP3），石板只认生物与玩家、木质与测重板加掉落物层（FP4），tripwire每 10 刻复查（FP16）。测重板按 `divisor` 给强度（FP5）。
  4. 阳光探测器：每 20 刻按 `daylight_detector_curve` 更新一次 `power`（FP13）；右键切倒置模式，倒置输出 = 15 − 内部天光。
  5. 陷阱箱：带 `redstone_viewers` 标签的容器，开屏计数写进 `power`，强度 = 正在打开的玩家数（FP14）。
  6. 标靶：`projectile_hit` 钩子里按命中点到方块中心的距离给 1–15，持续 8 刻，箭与三叉戟 20 刻（FP12）。
  7. tripwire与tripwire 钩：tripwire被踩到时两端钩子带电，钩子只强充能附着块（FP15）；tripwire被破坏时钩子发 10 刻脉冲。
  8. 避雷针：引擎在 `lightning_struck` 事件里查该格是不是 `redstone_lightning_rod` 里的方块，是就给 8 刻的 15（FP18）。
- **验收口径**：比较器隔着一个石块读出箱子的满度；蜂箱满蜜时比较器输出 5；阳光下阳光探测器输出随时刻变化，上面盖一块方块后下降，地狱里为 0；一个人打开陷阱箱输出 1；轻质测重板上放 3 个掉落物输出 3，重质输出 1；箭射中标靶，比较器输出在 1–15 之间，8 刻后归零；生物走过tripwire，两端钩子带电；避雷针被闪电击中后 8 刻内带电。
- **测试清单**：`test_redstone_engine.gd` 追加信号方块、可测、隔块读 4 例；`test_redstone_live.gd` 追加上列场景 7 例；`test_w8_ecology_blocks.gd` 追加蜂箱可测 1 例；`test_sky_weather.gd` 追加避雷针 1 例。
- **rule 键**：`redstone_measurable`、`redstone_sensors`、`redstone_weighted_plates`、`daylight_detector_curve`、`redstone_viewers`、`redstone_target`、`redstone_lightning_rod`。

### 4.14 WP-12 内容补全与放置规则

- **目标**：把机制包需要的内容补齐，分三批，每批可独立合入。
- **涉及文件**：`tools/bake-vanilla-blocks.mjs`（`BLOCK_SUBSET` `:55-77`、`PROPERTIES`、`BLOCK_OVERRIDES`、`EXTRA_TAGS`、`SOUND_OVERRIDE`）；`tools/bake-block-atlas.mjs`（`FACES`、`STATE_FACES`、放置组）；`tools/bake-vanilla-recipes.mjs`（结果物品登记后配方自动进）；`packs/rules/rules.json`（`block_shapes`）；`test/mc-engine/vanilla-raw.test.js`、`texture-prune.test.js`。
- **第一批（WP-02 之后）**：中继器 / 比较器的右键交互（调档、切模式，`packs/m6_redstone.gd`）；去掉比较器多余的 `delay`、`locked` 属性；拉杆的 `face` / `facing`（可贴墙、贴天花板）；按钮的 `face`（可放地上、天花板）；壁挂红石火把；活塞与发射器的上下朝向。
- **第二批（WP-10、WP-11 之后）**：木按钮与木压力板（包里已有七种木板：橡木、白桦、云杉、丛林、金合欢、深色橡木、苍白橡木）；测重压力板两种；铁门、铁活板门；七种木质的门、活板门、栅栏门；音符盒、钟的物品与配方；标靶、tripwire 钩、线、阳光探测器、陷阱箱、避雷针、铜灯。
- **第三批（WP-08、WP-09 之后）**：四种矿车的物品与配方；铁轨弯道与斜坡的贴图。
- **约束**（`○`，内容管线子代理报回）：图集 512²、32×32 共 1024 槽，已用 437，剩 587，本线估计新增 150–200 槽；每个新方块要过碰撞形状表、声音组、`raw/textures/block/` 里要有 16 像素宽的贴图；新物品的图标路径要被精确引用，否则 `texture-prune` 报红；`raw/` 增删文件会动 `vanilla-raw.test.js` 钉住的文件数；烘焙顺序是方块 → 配方 → 语言 → 声音 → 结构。
- **验收口径**：每批之后 `import-vanilla --verify` 只报既有的 `raw/textures/entity/chest` 数量漂移；`test_vanilla_m6_e2e.gd` 的方块数断言更新；创造目录里新物品的显示名是中文；生存里能从原版配方合成每一个新物品。
- **测试清单**：每批追加方块登记与配方登记 1 例；中继器调档 1 例、比较器切模式 1 例、拉杆贴墙 1 例、按钮放地上 1 例、活塞朝上 1 例。
- **rule 键**：`block_shapes` 新条目；`redstone_button_ticks`（木 30）。

### 4.15 WP-13 Web 预算落地与验收

- **目标**：用实测单价回填 §3.6 的四个上限；在 iPad 上验收。
- **涉及文件**：`packs/rules/rules.json`；`tools/pages/bench_web.gd`；`docs/mc-base/engine-api-v0.1.md`（`rule` 键表补四个键）。
- **做法**：跑 WP-00 的四场景，桌面与 Web 各三轮取中位数；按 §3.6 第 5 条的公式回填；若单次 `custom` 区段重建接近预算，给红石线的改态加合并（§3.6 第 7 条）。
- **验收口径**：iPad Safari 上四场景每刻耗时 p95 ≤ 4000 µs；顺延量在 256 格阶梯场景里为 0，在超载场景里可见且每刻递减；同一张时钟电路在桌面与 iPad 上周期相同。
- **测试清单**：静态用例 1 例（四个键都在 `_DEFAULTS` 与 `rules.json` 里）；探针报告留档到 `docs/mc-base/`。
- **rule 键**：回填 `redstone_updates_per_tick`、`redstone_active_per_tick`、`redstone_dirty_cap`、`redstone_edits_per_tick`。

### 4.16 WP-14 合成器（可选）

- **目标**：九格容器、格的启用 / 禁用、红石上升沿合成并弹出。
- **前置**：WP-07、WP-10、WP-11。
- **做法**：`entity_containers` 之外另给「合成器格」的禁用标记（方块数据 `mc:slots`）；`redstone_activate` 钩子里调既有的配方匹配（`Mc.recipes.match(grid, 3)`）并从前方弹出或转进容器；不受准连通性影响（FM15）；比较器输出 = 禁用或有物品的格数；漏斗与投掷器按 FC9 的规则交互。
- **验收口径**：放好原料、给一个脉冲、产物从前方弹出；禁用三格后只认对应形状的配方；漏斗从下面取走的是原料。
- **测试清单**：新增 `tests/test_crafter.gd` 4 例。
- **rule 键**：`crafter_delay_ticks`（数值待取，F 表 △）。

## 5. rule 键总表

「值」一列里带「占位」的是性能上限，由 WP-13 实测回填；其余值的来源是 F 表编号。每个键在 `internal/rule_defaults.gd` 的零包缺省为 0 或空表。

| 键 | vanilla 值 | 来源 | 工作包 |
|---|---|---|---|
| `redstone_nonconductors` | 活塞、粘性活塞、TNT（已落 TNT 一条，提交 `cd4a780e`） | FG10 | WP-02 |
| `redstone_qc` | `["piston", "dispenser", "dropper"]`（角色名） | FG8 | WP-02 |
| `redstone_reactors` | 门 / 活板门 / 栅栏门 → `open`（`follow`，已落，提交 `cd4a780e`）；TNT → `hook`（已落）；铜灯 → `lit`（`toggle`） | FM10、FM11、FP17 | WP-02、WP-10 |
| `redstone_signal_strong` | 陷阱箱 → 向下；避雷针、tripwire 钩 → 向附着块 | FP14、FP18、FP15 | WP-02、WP-11 |
| `redstone_primers` | 未采用：TNT 走 `redstone_reactors` 的 `hook` 模式（提交 `cd4a780e`） | FM11 | WP-10 |
| `redstone_comparator_delay_ticks` | 2 | FT16 | WP-03 |
| `redstone_dispense_delay_ticks` | 4 | FC10、FC12 | WP-03 |
| `redstone_lamp_off_ticks` | 4 | FM8 | WP-03 |
| `redstone_button_ticks` | 石按钮 20，木按钮 30（改表） | FP2 | WP-03、WP-12 |
| `redstone_updates_per_tick` | 现值 256：每刻结算预算，超出顺延（2026-12-18 起队列不再另有容量上限，提交 `e0ae0cc0`）；128 仍是待实测的占位 | — | WP-13 |
| `redstone_active_per_tick` | 未采用（2026-12-18，提交 `e0ae0cc0`）：活动件每刻全部结算，不设每刻上限 | — | — |
| `redstone_dirty_cap` | 未采用（2026-12-18，提交 `e0ae0cc0`）：脏格队列不设容量上限，只受 `redstone_updates_per_tick` 约束 | — | — |
| `redstone_edits_per_tick` | 128（占位） | — | WP-03、WP-13 |
| `redstone_wire_connect` | 全向：电源与信号角色；沿轴：中继器、比较器；一面：侦测器 | FW1 | WP-04 |
| `redstone_torch_burnout` | 窗口 60 刻、8 次、160 刻后重试 | FP8 | WP-05 |
| `piston_start_delay_ticks` | 1（原版 0 或 1，取 1） | FM2 | WP-06 |
| `piston_move_ticks` | 2 | FM1、FM3 | WP-06 |
| `dispenser_behaviors` | §3.4 的表 | FC11 | WP-07 |
| `hopper_routing` | 熔炉、酿造台各面 | FC8、FC9 | WP-07 |
| `hopper_push_cooldown_ticks` | 7 | FC5 | WP-07 |
| `powered_rail_chain` | 8 | FR6、FR9 | WP-08 |
| `detector_rail_hold_ticks` | 20 | FR8 | WP-08 |
| `redstone_minecarts`、`entity_containers` | 箱子 27 格、漏斗 5 格 | FR11、FR12 | WP-09 |
| `minecart_damage_scale`、`minecart_break_threshold` | 10、40 | FR10 | WP-09 |
| `furnace_minecart_fuel_ticks`、`furnace_minecart_speed` | 3600、0.2 格每刻 | FR14 | WP-09 |
| `tnt_minecart_fuse_ticks` | 80 | FR13 | WP-09 |
| `redstone_measurable` | 蜂箱、堆肥桶、炼药锅、末地传送门框架、铜灯 | FS2 | WP-11 |
| `redstone_sensors`、`redstone_weighted_plates` | 石板两层；木质与测重板加掉落物；tripwire 10 刻复查；除数 1 与 10 | FP3、FP4、FP5、FP16 | WP-11 |
| `daylight_detector_curve` | 天光 15 时各时刻的输出表（照 wiki 表抄） | FP13 | WP-11 |
| `redstone_target` | 8 刻；箭与三叉戟 20 刻 | FP12 | WP-11 |
| `redstone_lightning_rod` | 8 刻 | FP18 | WP-11 |

## 6. 不纳入本线的项

| 项 | 为什么不纳入 | 重启条件 |
|---|---|---|
| 命令方块 | §3.7 | §3.7 末 |
| 幽匿感测体、校准幽匿感测体 | 需要振动系统（几十种事件的频率、全局派发、羊毛遮挡），并牵涉幽匿尖啸体与监守者 | 决定做振动系统时，它是第一个用户 |
| 唱机（作电源）、讲台（翻页脉冲） | 依赖唱片系统、成书与翻页界面 | 各自的内容线 |
| 蛋糕、雕纹书架、重生锚、物品展示框的可测 | 方块或实体不在包里 | 各自的内容线 |
| 更新型准连通性（BUD 开关） | 依赖方块更新传播的精确时序 | 没有明确需求就不做 |
| 铜灯与避雷针的氧化、上蜡 | 氧化是随机刻机制（清单 CAP-08 的邻居） | 铜氧化立项时一起做 |
| 双箱联动、潜影盒、矿车容器的 HUD 细节 | 清单 CAP-11 | 容器线 |
| 合成器是否做 | WP-14 可选 | PO 定 |

## 7. 与待修清单的对应

待修清单里的红石条目已改成指向本计划的工作包（`engine-backlog.md`，2026-12-18）。其中 WP-01 已于同日落地（提交 `e5ce045a`），它了结的 7 条（E2、E3、E8、E11、R3、AG-5、TG-04）在清单里已改为「已修」并补了证据。WP-02 的第 7 条（反应方与钩子）与 WP-10 的门 / 活板门 / 栅栏门 / TNT 部分也于同日落地（提交 `cd4a780e`）：R8、R9、AG-3 已改为「已修」，E19 修了 TNT 一半，CAP-36 修了 TNT 部分。WP-03 的计时持久化与顺延部分、WP-05 的第 3 条也于同日落地（提交 `e0ae0cc0`）：R7、E12、E5、E4 已改为「已修」，CAP-03 / AG-2 的红石部分已修，TG-17 的计时往返用例已补。对应关系：

| 清单编号 | 去向 |
|---|---|
| E2、E3、E8、AG-5 | WP-01 |
| E6、AG-1 的 `automation_rails.gd` 部分、CAP-11 的行为表部分 | WP-07 |
| E10 | 不成立，WP-00 补守卫用例后关闭 |
| E11 | 已随 WP-01 落地（最小实现，提交 `e5ce045a`）；完整的活塞时序仍归 WP-06 |
| TG-04 | 已随 WP-01 补上（提交 `e5ce045a`） |
| E12 | 已修（提交 `e0ae0cc0`）：顺延与全量结算；上限数值的实测仍归 WP-13 |
| R7、CAP-03 / AG-2 的红石部分 | 已修（提交 `e0ae0cc0`）；时钟与流体部分仍待修 |
| R8、AG-3 | 已修（提交 `cd4a780e`）：WP-02 第 7 条给出通道，WP-10 接上门与 TNT |
| R9 | 已修（提交 `cd4a780e`） |
| CAP-10 | WP-02（准连通性）、WP-04（形状、斜坡）、WP-05（烧毁） |
| E4 | 已修（提交 `e0ae0cc0`）：WP-05 第 3 条 |
| E15–E24（新登记） | 见各包 |
| CAP-35–CAP-39（新登记） | WP-11、WP-10、WP-08、WP-09、WP-06 |

## 8. 待 PO 拍板与待核事项

**拍板**

1. 本线是否全做，还是先做 WP-00 到 WP-07（基础电路正确）再评估后半段。
2. WP-14 合成器做不做。
3. 准连通性只做立即型、幽匿感测体不纳入、命令方块不纳入——三个「不做」是否认可。
4. `get_container(pos)` 对带容器矿车的扩展口径（§3.8 末行）是否接受。
5. 内容补全的范围：七种木质的按钮 / 压力板 / 门全补，还是只补橡木。

**待核**（F 表 §10，实施到对应包时在正版 1.21.4 里实测或查反编译）

- 侦测器从检测到输出的延迟量。
- 压力板激活后的复查周期。
- 阳光探测器在天光低于 15 时的折算。
- 合成器从激活到出件的延迟。
- 未充能的充能轨每刻的速度倍率。

## 9. 本计划的验证记录

- **源码**：§2 的每一条现状都读到了所引的行。红石核心四个文件（`redstone_engine.gd` 519 行、`redstone_runtime.gd` 736 行、`piston_engine.gd` 218 行、`automation_rails.gd` 277 行）通读；`mc_world.gd` 的 `edit` 与结算、`mc_player.gd` 的放置与使用、`m3_behaviors.gd`、`m6_redstone.gd` 读过相关段。编辑链路与内容管线两块外围由子代理核查后报回，本文引用处标 `○`。
- **原版口径**：56 个 wiki 页面经 API 取原始 wikitext，逐页扫过 History 段里 1.21.5 之后的条目；事实表的来源清单引用其中 47 个，逐页记 `revid`。红石线与铁轨的方块状态和模型直接读本地 `raw/`；「页签不是数据文件」核对过官方 1.21.4 客户端 jar。
- **被这次核对推翻的两处直觉**，记在这里防止再犯：石按钮是 20 刻、木按钮 30 刻（不是 10 / 15）；活塞伸出与收回各 2 游戏刻（不是 1.5）。
- **没有做的**：没有跑任何测试（本计划不改代码）；探针场景里的耗时数字要等 WP-00；§8 的五个待核数值没有在 wiki 页面上找到。
