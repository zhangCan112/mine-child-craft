# L3 创造模式 MOD 试水：设计（Web 版「建造模式」的神似版）

> 状态：v0.1 设计稿，2026-12-22（lead 起草；PO 的拍板见 [decisions-log](decisions-log.md) 2026-12-21「第三层定位与首个 MOD 试水」两节）。M0 实测订正与回填 2026-12-22，改动处标「M0 实测」。
> 读者：PO 与实现者。照着本文能施工；每条机制都带 `文件:行号`，核不到的明确标「需运行验证」。
> 口径：**零引擎改动**——`godot/mc_engine/` 与 `godot/packs/vanilla/` 一个字节不动；撞上的缺口只登记在 [engine-backlog](../mc-base/engine-backlog.md)（CAP-42 起），由 PO 试水后批量拍板。
> 文中路径缩写：`public/` = `godot/mc_engine/public/`，`internal/` = `godot/mc_engine/internal/`，`app/` = `godot/app/`，`packs/` = `godot/packs/`。

## 0. 一页摘要

- **是什么**：第一个架在第二层（McEngine + VanillaPack）上的第三层 MOD。孩子一进来就站在一个布置好的地下大厅里，创造模式，自由挖、放、飞；做的东西自动留下；搞乱了一键重来。它是 Web 版「建造模式」的神似版，不是移植。
- **验证什么**：四件事——第三层当 MOD 架在第二层上走不走得通；PO 与 lead 对「神似」的理解在不在一条线上；引擎的扩展点够不够用；从设计到 PO 手玩的迭代有多快（§1）。
- **长什么样**：内容包 `godot/packs/basement/`（世界、规则、存档片段、触屏按钮）+ 启动壳 `godot/app/`（标题屏入口、开局与重置流程、关窗保存、触屏绕行层）。两者只经事件总线通信（§4）。
- **世界**：无限超平坦草地，地下埋一座用结构模板盖出来的大厅（§5）。天花板只有 1 格厚，往上一挖就到地面。
- **三步节奏**：M0 最薄切片（桌面，PO 手玩）→ M1 触屏绕行层与地表点缀（PO 手玩）→ M2 收尾（文档、缺口清单、骨架约定、全量门禁）。每一步都到 PO 手上再走下一步（§11）。
- **最大的取舍**：触屏的「指尖点哪放哪」引擎没有接口。做法是会话期间关掉引擎的触屏手势层，由启动壳接管世界层触摸（§9）。这一层是绕行，引擎补了接口就整文件删除。

## 1. 试水要验证的 4 个假设

| # | 假设 | 怎么算通过 |
|---|---|---|
| H1 | 第三层当 MOD 架在第二层上走得通 | M0、M1 交付时 `git diff --stat godot/mc_engine godot/packs/vanilla` 为空；MOD 只用公开 API、事件、钩子与 `rule` 键；T1–T10 全绿；每一处绕行（§4.4）都有对应的缺口登记（§13） |
| H2 | PO 与 lead 对「神似」的理解在一条线上 | PO 手玩 M0、M1 后对 §2 的 10 条体验目标逐条判「像 / 不像」；「不像」的每一条都能落到具体机制，而不是「整体感觉不对」 |
| H3 | 引擎的扩展点够不够用 | §13 的缺口清单每条都有证据、影响、试水期绕法与建议方案；PO 能据此一次拍板哪些扩容、哪些不扩 |
| H4 | 从设计到 PO 手玩的迭代有多快 | 记下每一步从开工到 PO 手玩的墙钟时长，以及「PO 一轮反馈 → 改完 → 再玩」的轮次，作为以后每个 MOD 的排期基线 |

## 2. 体验目标

「神似」指下面 10 条体验，不是功能清单。PO 手玩时按它判断；每条至少一条 GUT 用例对应（§10）。

1. 一进来就站在一个布置好的地下家里（客厅、卧室、书桌……），不是一片空地。
2. 想要的方块一眼就能拿到，不用合成，用不完。
3. 放一块就是一块，不会按出一串；挖就是立刻挖掉。
4. 不会把自己埋进方块，也挖不穿地板掉下去。
5. 够得到天花板和高处（能飞）。
6. 搞乱了可以一键重来，不用确认，没有惩罚。
7. 做的东西自动留着，关掉再开还在。
8. 四周都能挖，能往外扩建自己的密室。
9. 不用识字也知道手里拿的是什么、按下去会发生什么。
10. 没有怪、没有危险、没有失败。

目标 10 的口径（PO 2026-12-22 裁定）：「没有危险」指没有生物、不会死、没有失败结局，不指拦掉会破坏方块的物品。TNT、岩浆桶、打火石在建造模式里照常可用，孩子可以玩；搞乱了按 R 重来（§7.3）。引擎 API 文档对 `can_edit` 钩子的说明里写着「儿童包：禁放 TNT、禁拆家」，那是早期设想，本 MOD 不采用。

**不在试水内**（以后由跨模式的壳统一做）：每日游玩时限、家长门与加时、模式卡与场景选择页、跨设备同步、进场过渡页。

## 3. 与 Web 版的对照

Web 版的事实来自 `js/modes/build.js`（575 行）与 `docs/godot-reset/requirements/r11b-build-showroom-dev.md`。

| 方面 | Web 版怎么做 | 神似版怎么做 | 形似上刻意不保留 |
|---|---|---|---|
| 地图 | 「巨大地下室」= 地下大厅（内腔 40×32×高 5，石砖壳，8 根立柱、15 盏吊灯，客厅 / 卧室 / 书房 / 厨房餐厅 / 棋盘室）+ 正上方整片草地花园（凉亭、小径、池塘、树、红砖入口小屋）；南北两个阶梯通地表（`build.js:270-397`） | 超平坦草地下埋一座大厅，内腔 40×32×高 5，石砖壳，立柱与荧石顶灯，客厅 / 卧室 / 书房 / 厨房，地面棋盘；北侧大阶梯通地表，南侧另有一道阶梯。地表只铺草地和几棵树，不做花园装饰（§5.4） | 凉亭、池塘、花坛、石景、与入口小屋连着的下行隧道；两处代码瑕疵（隧道口被冰箱卡窄、凉亭灯被顶盖盖掉，`build.js:291-309, 361-365`）不保留 |
| 方块来源 | 底部常驻 27 格调色板，第 1 格铲子；创造量、无背包（`build.js:14-16`） | 引擎自带 9 格快捷栏预填，第 1 格铲子；E 键仍可开全部物品的目录（§6.5） | 27 格常驻调色板；红蓝羊毛等原版没有的彩色方块 |
| 放 / 挖 | 手持感知：拿方块点一次放一块，拿铲子按住每 0.25 秒连挖；桌面左键挖右键放；触屏指尖点哪放哪（`mode-kit.js:161-169, 301-320`） | 桌面走引擎原生链路（左键挖、右键放，创造模式瞬破）。触屏由启动壳接管：点按放、按住连挖、落点跟指尖，选中方块与选中铲子行为不同（§9） | 触屏右缘的「智能主键」大按钮 |
| 飞行 | F 键或触屏 ✈️ 按钮切换；空格升 Shift 降（`build.js:513-520`） | 桌面双击跳跃切换，按住跳跃 / 潜行升降（引擎原生）；触屏由 MOD 的动作栏按钮合成双击跳跃（§9.6） | 提示条里的文字说明 |
| 出生 | 大厅棋盘正中、朝北、步行；每次进场都回出生点，不恢复位置与飞行态（`build.js:405, 418-424`） | 同样：大厅中央、面朝北侧大阶梯、步行；每次进场回出生点（§7.1） | — |
| 重置 | R 键清空当前场景改动并重建，无确认（`build.js:482-489`） | 一键删档重开，无确认；多出几秒重载（§7.3） | 原地瞬时重建 |
| 存档 | 存改动差异，5 秒节流，关页兜底，超 190 KB 提示拒写（`build.js:427-460`） | 引擎存档：只存被改动的列，生成的大厅不入档；最后一次改动后约 5 秒存一次，一直不停手则最长 30 秒存一次，关窗再存一次（§7.4） | 体积上限与「存档太大」提示（没有服务端上限） |
| 环境 | 建造模式无生物（`r11b`）；地下靠灯块照明 | 无生物、永远白天、不下雨，全走钩子与规则（§6） | 昼夜与天气 |
| 提示 | HUD 文字 + toast + 物品气泡 + TTS 读物品名 | 引擎自带 HUD；目标 9（不识字也知道拿的是什么）试水期只做到图标化快捷栏与高亮，语音留待以后 | 文字 HUD、场景卡、TTS |
| 范围外 | 每日 15 分钟预算、家长门、模式卡、云同步 | 不做（§2） | — |

## 4. 架构：内容包 + 启动壳

### 4.1 为什么是两半

- **注册表只在包的 `_setup` 期开放**：方块、物品、皮肤、存档片段、生成器、带触屏按钮的动作，都只有包能登记（`public/mc_packs.gd:55-61` 在 `_setup` 前后开关注册窗口；`public/mc_save.gd:231-236` 对世界开始后的片段登记直接拒绝）。
- **T2 门禁禁包碰原始输入、文件、墙钟与 3D 节点写法**（`godot/tools/t2-patterns.json`），但它不扫 `godot/app/`。触点坐标、合成输入、关窗处理只能在启动壳里。
- **`app/play.tscn` 是 F5 主场景**，被 `godot/tests/unit/test_scene_structure.gd:56-59` 的守卫测试固定；标题屏入口只能加在它之上（§8）。
- **MOD 不能加 autoload**：T1 只许 `Mc` 与 `_mcp_game_helper` 两项（`test/mc-engine/t1-api-registry.test.js:59-70`）。包与壳之间没有共享单例，只走事件总线（§4.4）。

| 能力 | 包里能做 | 只能在壳里做 |
|---|---|---|
| 世界生成、结构模板、规则覆盖、钩子、存档片段、触屏动作栏按钮、自动保存节流、掉出世界回家 | ✓ | — |
| 读触点坐标、合成输入（鼠标移动 / 动作强度 / 跳跃按放）、`Camera3D.project_ray_*` | ✗（T2 `raw_input`） | ✓ |
| 开世界 / 结束世界 / 删档重开这类要 `await` 的流程 | 能调，但不该（包是 `RefCounted`，流程归壳） | ✓ |
| 关窗保存、文件对话框 | ✗（T2 `file_io`） | ✓ |
| 标题屏加按钮 | ✗（标题屏是壳打开的） | ✓ |

### 4.2 内容包 `godot/packs/basement/`

| 文件 | 职责 |
|---|---|
| `manifest.json` | `{"id":"basement","version":"0.1.0","api":"0.1","priority":0,"depends":["vanilla"],"entry":"basement_pack.gd"}`（字段与 `packs/trial/manifest.json` 同形；`api` 取值须在 `McPacks._COMPAT_APIS` 里，`public/mc_packs.gd:7-8`） |
| `basement_pack.gd` | `extends McPack`。`_setup`：取前赢家后包一层 `rule`，装 `can_edit`、`can_spawn` 钩子，注册存档片段与两个生成器，登记两个动作（R 重置 / H 回家的键盘绑定；触屏按钮要到 M1 才打开，见 §9.9），订阅事件；`_teardown`：逐个 `Mc.hooks.reset` + `Mc.events.off_all(self)` + 断开 `Mc.clock.tick`。**M0 实测补**：另订阅 `entity_spawned`，会话期把绕过 `can_spawn` 直接生成的生物立刻 `despawn(false)`（§6.2）。**评审订正**：包不订阅输入信号 `Mc.input.action_pressed`（界面屏开着时它照发），回家的请求由启动壳经 `basement:home` 事件转来（§7.6）；专用槽号由启动壳经 `basement:session_begin` 的载荷下发，包里不写槽号 |
| `gen/flat_grass.gd` | `extends McGenerator`，超平坦地形（§5.2）；按 4 行一步让出，最后一步写群系（M0 实测：群系按 4×4×4 格设 `minecraft:plains`，与 vanilla 同写法） |
| `gen/basement_structure.gd` | `extends McGenerator`，`stamps()` 返回地下室模板请求（§5.3），`apply` 空实现 |
| `layout/hall_layout.gd` | 在内存里拼出模板的 `cells` 与 `palette`（§5.7）；用 `preload` 引用，不声明 `class_name`。`layout/trees.gd` 属 M1 |

命名空间一律 `basement:`（事件名、模板名、片段 id）。包内脚本不得出现 `McXxx.new(`（T2 `facade_new`，`test/mc-engine/t2-internal-refs.test.js:98-111`）——生成器实例用 `preload(...).new()`，方块状态用 `Mc.blocks.state(id, props)`（`public/mc_blocks.gd:43-51`）。包里没有「空气」这个方块定义（`vanilla_blocks.json` 无 air 项），模板里的空气写成调色板项 `{"id": ""}`，由结构引擎自己写空气（§5.4）。

**会话标志 `_active`**：`basement:session_begin` 时置真，`world_ended` 时置假。规则覆盖与钩子只在 `_active` 时生效，包加载着也不影响原版世界（§6.1）。

### 4.3 启动壳 `godot/app/`

| 文件 | 改动 |
|---|---|
| `app/play.gd` | `_open_title()` 拿到标题 Control 后加「建造模式」按钮（§8）；进世界的入口是公开方法 `enter(opts)`，标题屏的 `start_requested` 与流程节点都调它（评审订正）；`_ready()` 里程序化实例化 `BasementFlow` 节点；建造进场时加载遮罩等到 `basement:spawn_settled` 才收（§7.1） |
| `app/basement_flow.gd`（新，`extends Node`） | `begin()`：加载包（失败则不开世界、回标题屏）→ 发 `basement:session_begin`（载荷是专用槽号）→ 置忙碌标志，到 `world_started` 才清；R 与 H 两个按键动作在这里处理，HUD 屏幕栈非空、会话未激活或忙碌时都不响应（评审订正，§7.3、§7.6）；`reset()`：结束世界 → 删专用槽 → 重开，重载期间保持忙碌标志（§7.3）；关窗请求处理（§7.5）；M1 起挂一个触屏绕行层子节点（§9） |
| `app/touch_world_input.gd`（M1，新，`extends Node`） | 触屏世界输入绕行层，单独成文件 |

`app/play.tscn` **不动**（`Loading`、`EndedLabel` 两个节点与主场景设置都有守卫测试固定）。app 下的新文件零下划线缝（T8，`test/mc-engine/t8-internal-seam.test.js:91-115`），不得引用 `res://mc_engine/internal/`（同文件 `:185-194`）。

### 4.4 通信：只经事件总线

- 壳 → 包：`Mc.events.emit(&"basement:session_begin", [])`。自定义事件名必须在 `EVENTS` 名表里或带 `:`（`public/mc_events.gd:44-49`）；`emit` 对名表外的名字先做这道检查（`:70-71`）。
- 包订阅写在 `_setup` 里，`owner` 取 handler 的对象（`mc_events.gd:115`），卸包时 `off_all(self)` 能一次摘干净。
- 事件没有返回值、不能 `await`；要等 `start_world` / `end_world` 的流程一律放壳里。

| 事件 | 载荷 | 谁发 | 用途 |
|---|---|---|---|
| `basement:session_begin` | `[slot: int]` | 壳 | 包置 `_active`、记下专用槽号、记下是不是新档（§7.2）；槽号只在壳里定义（评审订正） |
| `world_started` | `[seed: int, slot: int]` | 引擎（`public/mc_game.gd:144`） | 包传送玩家到出生点、等大厅周围就绪、设正午、预填快捷栏，最后发 `basement:spawn_settled` |
| `world_ended` | `[]` | 引擎（`public/mc_game.gd:284`，在 `Mc.world._end()` 之后） | 包置 `_active = false`、清脏标志 |
| `basement:home` | `[]` | 壳 | 包执行回家（§7.6）；「没有界面屏开着」这一关由壳把住 |
| `basement:spawn_settled` | `[]` | 包 | 壳据此收起加载遮罩（§7.1） |
| `mc:hud_screens` | `[栈深: int]` | 引擎（`public/mc_hud.gd:496-498`，`mc:` 前缀的引擎内部事件，不在 `McEvents.EVENTS` 内） | 壳记下栈深，栈非空时不处理 R 与 H（缺口 CAP-53） |
| `block_edited` | `[pos, old, new, cause]` | 引擎（`public/mc_world.gd:520`） | 自动保存置脏 |
| `Mc.clock.tick`（信号，不是事件） | `(n: int)` | 引擎（`public/mc_clock.gd:93`） | 掉出世界检查、连挖节拍 |

**`tick` 事件没有人发**：`McEvents.EVENTS` 里有 `tick`（`mc_events.gd:12`），但全引擎搜不到 `Mc.events.emit(&"tick", …)`；时钟只发自己的信号 `tick`，`phase_changed` 才桥接到事件总线（`mc_clock.gd:93, 134-136`）。vanilla 自己也是 `Mc.clock.tick.connect(...)`（`packs/vanilla/vanilla_pack.gd:203, 410`）。MOD 照 vanilla 的做法，并在 `_teardown` 里手动断开（Godot 信号不受 `off_all` 管）。登记为 DOC-8。

### 4.5 卸载卫生

- `Mc.packs.unload` 只做三件事：调入口的 `_teardown()`、让登记表类注册回滚、摘翻译（`public/mc_packs.gd:77-91`）。登记表是方块、物品、配方、实体、HUD、世界、存档、音频八项（`:126-127`）——**不含钩子与事件订阅**。
- 所以 `_teardown` 必须：对每个 `set_hook` 返回的句柄 `Mc.hooks.reset(handle)`；`Mc.events.off_all(self)`；断开自己连过的 Godot 信号。TrialPack 就是这么做的（`packs/trial/trial_pack.gd:18-24`）。API 文档 §3.12 写对了（「实测口径……由包 `_teardown` 自行 `reset` / `off_all`」，`engine-api-v0.1.md:289`），但 §3.10（`:232`）、§3.11（`:258`）、§4.4（`:367`）仍写着卸包自动撤回。登记为 DOC-1。
- 生成器与存档片段随包回滚（`public/mc_world.gd:1373-1376` 记归属；`public/mc_save.gd:236` 记片段归属）。`Mc.input.register_action` 加进 `InputMap` 的 `mc_<name>` 动作卸包后是否摘除，代码里没看到回滚（`public/mc_input.gd:69-78`）——需运行验证（R-11）。
- 试水期包**加载后不再卸载**：第一次点「建造模式」时加载，之后常驻。原因见 §6.1 末（规则快表）。

### 4.6 门禁约束一览

| 门禁 | 查什么 | 对本 MOD 的约束 |
|---|---|---|
| T2（`t2-internal-refs.test.js`，规则在 `godot/tools/t2-patterns.json`） | 扫 `godot/packs/**/*.{gd,tres,tscn}`：`Input.`、`_input(`、`_gui_input(`、`FileAccess` / `DirAccess` / `user://` / `JavaScriptBridge`、`Time.get_ticks` / `get_unix_time` / `create_timer` / `Timer.new`、`mc_engine/internal/`、各 `*Server`、`class_name Mc`、`get_node("/root/Mc…")`、`move_and_slide`、`.velocity =`；不在 `/hud/` 下的 `.gd` 另禁 `.position =`、`global_position =`、`.set(`、`set_deferred`、`Area3D` / `StaticBody3D` 等节点名；`.tres` 的 `id` 等字段必须带命名空间；包里禁 `McXxx.new(` | 包里计时只用 `Mc.clock`；移动玩家只用 `teleport`；读 `global_position` 可以、写不行 |
| T8（`t8-internal-seam.test.js:54-70, 91-115, 118-183`） | app 与 packs 零下划线缝、零反射绕门、零别名式；app 不得引用 `res://mc_engine/internal/` | 壳里也不许碰 `Mc.game._xxx` |
| T9（`no-comments.test.js:14-20`） | `godot/{app,mc_engine,packs,tests,tools}` 与 `test/mc-engine` 零注释 | 设计意图写进本文 |
| T1（`t1-api-registry.test.js:59-70`） | autoload 只许 `Mc` 与 `_mcp_game_helper`；引擎公开成员数不超登记 | 不动引擎就不会红；MOD 不能加 autoload |
| 结构约定（`module-structure.test.js:20-22, 42-45`） | 只扫 `godot/mc_engine`；HUD 目录零帧回调，例外表为空 | MOD 自己的 UI 不受查，但守同一口径：订 `Mc.clock.tick`，不写 `_process` |
| gdlint（`npm run lint:gd`） | `mc_engine packs tests app tools` | MOD 代码须过 |

## 5. 世界：超平坦草地 + 固定原点的地下室模板

### 5.1 坐标布局

世界 y 范围 −64 到 319（`internal/world_topology.gd:5-6, 26-27`）。地下室埋在原点附近：

| y | 内容 | 说明 |
|---|---|---|
| 62 | 草方块 | 顶面 63。高度图 = 最高非空气格的上一格（`public/mc_world.gd:1506-1533`），所以整片平地的高度图都是 63 |
| 61 | 地下室天花板（石砖，嵌荧石灯） | 只有 1 格厚，正上方就是草地 |
| 56–60 | 大厅内腔（空气） | 高 5 |
| 55 | 大厅地板（石砖，局部嵌木地板与棋盘） | 玩家站立面 56 |
| 54 | 地板下的垫层（石砖） | 与周围的石头连成一体 |
| 59–61 | 泥土（大厅之外） | |
| 1–58 | 石头（大厅之外） | 孩子往四周挖，挖到的就是石头 |
| 0 | 基岩 | 创造模式连基岩都能挖，靠 `can_edit` 否决（§6.4） |
| −64 到 −1 | −64..−63 基岩，其余石头 | 够不到 |

把草方块放在 y=62 是为了迁就引擎的新世界出生搜索：它从区块 (0,0) 的中心列开始，只接受高度图 ≥ 63 且下方不是流体的列（`public/mc_game.gd:123-139, 180-197`）。平地任何一列都满足，玩家会先落在 (8.5, 63, 8.5)，`world_started` 后再传送进大厅（§7.1）。

### 5.2 地形生成器 `gen/flat_grass.gd`

- `stage = &"terrain"`、`priority = 0`、`set_meta(&"profile", "basement")`。阶段排序见 `public/mc_world.gd:141-147`（terrain 0 → carve 1 → surface 2 → decorate 3 → structure 4），未知阶段排在最后（`:1500-1504`）。
- `apply_step(chunk_pos, world, rng, state) -> bool` 按行让出，写法照 `packs/vanilla/gen/terrain_plains.gd:15-41`：每列自下而上是 −64 到 −63 基岩、−62 到 58 石头、59 到 61 泥土、62 草方块，y=0 那一格换成基岩。生成期 `world.fill(origin, size, state)` 自动裁剪到正在生成的区块（`public/mc_world.gd:631-657`），也可以逐格 `world.edit(pos, state, &"generation")`（生成期只许写当前区块，`:280-285`）。
- 群系写成 `minecraft:plains`（公开，`public/mc_world.gd:263-274`；vanilla 在 `packs/vanilla/gen/biomes_overworld.gd:274` 这么用）。M0 实测订正：按 4×4×4 格设，每列取 `(wx, wz)`、每 16 格高取 4 个高度（`gen/flat_grass.gd:50-56`），与 vanilla 同写法。不设群系时 `get_biome` 返回空串（`:245-261`），草色与天空色的观感留给 PO 手玩（R-6）。
- **为什么不用虚空世界**：虚空没有地表，孩子走不远就掉出去；地平线也难看。超平坦世界里孩子往哪挖都是石头，不会掉出世界（掉出保护只是保险，§6.5）。

### 5.3 剖面切换

- `rule` 链在 `_active` 且当前是根层时把 `worldgen_profile` 换成 `"basement"`。生成器按剖面过滤：带 `profile` 元数据且不等于当前剖面的生成器整批跳过（`public/mc_world.gd:1470-1479`），vanilla 的生成器全部声明了 `profile`（`packs/vanilla/vanilla_pack.gd:180-191`），于是只剩本包的两个。根层剖面就是 `rule("worldgen_profile")`（`internal/layer_defs.gd:35-42`）；`layer_defs` 里查不到的层名回落空字典、天空与环境光取缺省（`:11-29`），所以**不需要**往 `layer_defs` 里加 `basement` 这一项。
- **vanilla 的 `rule` 钩子不是纯查表**：当前层是下界或末地时它直接返回层名（`packs/vanilla/vanilla_pack.gd:106-109`）。本包的包装层必须保留这个分支——只在 `Mc.world == null` 或 `Mc.world.current_layer() == &"overworld"` 时才接管（`current_layer()` 公开，`public/mc_world.gd:793`）。
- 同 seed 两次生成逐字节相同（T4 的跨界契约）：地形与模板都不用噪声，`rng` 不参与。

### 5.4 结构生成器与模板格式（已核）

`gen/basement_structure.gd`：`stage = &"structure"`、`priority = 10`、`profile` 同上；`stamps(chunk_pos, world, rng) -> Array` 返回请求，`apply` 空实现——照 vanilla 的结构生成器（`packs/vanilla/gen/structures_overworld.gd:41-51`）。引擎在生成器开始时先调 `stamps`、把请求交给结构引擎，再调 `apply` / `apply_step`（`public/mc_world.gd:1425-1438`）。

**坑**：`stamps` 在这个生成器**每一次恢复执行时都会再调一遍**（同上，循环体每次都先跑 `stamps`）。生成器用 `apply_step` 让出过，模板就会被反复重盖。所以地形（会让出）与结构（不让出）必须拆成两个生成器，结构生成器的 `apply` 立即返回。

模板与请求的写法（`internal/structure_engine.gd`）：

| 项 | 写法 | 出处 |
|---|---|---|
| 请求 | `{"template": <内联字典>, "name": "basement:hall", "origin": Vector3i, "rot": 0, "mirror": ""}`；可选 `place_air`（缺省真）、`clear`、`pad`、`skip`、`skip_cells`、`layer`、`loot`、`entities`、`ground` | vanilla 的同类请求 `packs/vanilla/gen/structures_overworld.gd:176-184` |
| 模板 | `{"size": [sx, sy, sz], "cells": PackedByteArray（或 base64 字符串）, "palette": [ {…}, … ]}`；`cells.size()` 必须等于 sx·sy·sz | `structure_engine.gd:60-81` |
| 内联 | `template` 的值是字典就直接用，不要求落成 JSON 文件 | `:50-53` |
| 格子下标 | `x + z * sx + y * sx * sz`（x 最快，其次 z，最后 y） | `:403-415, 586-588` |
| 码值 | 0 = 不动；k ≥ 1 取 `palette[k-1]`，且该项必须是字典 | `:589-593` |
| 空气 | 调色板项 `{"id": ""}` → 写空气（`place_air` 为真时） | `:595-598, 335-351` |
| 方块 | 调色板项 `{"id": "minecraft:oak_stairs", "props": {"facing": "north", "half": "bottom"}}`，经 `Mc.blocks.state(id, props)` 规范化；可选 `data`、`loot` | `:359-371, 599-606` |
| 跨区块 | 每个区块只写落在自己范围内的那一列 | `:182-189, 264-266` |
| 写入 | 一律 `world.edit(pos, state, &"generation")` | `:320-333` |
| 多请求的先后 | 先 `drape` 后 `floor`，再按 `layer`、原点 x、z、y、名字排 | `:227-242` |

这是「固定坐标手工区域」（decisions-log 2026-12-03 ②-3）第一次真正落地。vanilla 的模板是离线烘焙的 JSON（`packs/vanilla/structures/`），本 MOD 是第一次由包在运行期给出固定原点的内联模板。

### 5.5 大厅布局规格

内腔 40×32、高 5，石砖壳。坐标是世界坐标，实现时减去模板原点 (−21, 54, −24)，模板 44×10×50。大厅正中是 (0.5, ·, 0.5)，外壳与内腔都按它对称。

**M0 实测订正**（原稿 → 实际）：外壳 x −21..20 与内腔 x −19..20 重叠，没有东墙 → 改为 x −21..22、z −17..18；楼梯 8 级（i = 0..7，y 55+i，第一级的低半格低于大厅地面）→ 7 级（i = 0..6，y 56+i）；南侧阶梯从墙内 z=17 起 → 从墙外 z=19 起；顶灯 12 盏 → 35 盏（12 盏时客厅亮度只有 3，见 R-18）；卧室、厨房、书房的家具避开了立在房间里的柱子（原稿黄床与餐椅被立柱占位）。

| 部位 | 位置 | 做法 |
|---|---|---|
| 外壳 | x −21..22，z −17..18，y 54..61 | 整块石砖 |
| 内腔 | x −19..20，z −15..16，y 56..60 | 空气 |
| 客厅区木地板 | x −18..-7，z −6..6，y 55 | 橡木板嵌在石砖地面里 |
| 棋盘 | x −3..4，z −3..4，y 55 | 8×8，白羊毛与陶瓦交替 |
| 立柱 | (x, z) 取 {−11, 12} × {−8, 0, 8}，y 56..60 | 6 根圆石柱，1×1 |
| 顶灯 | y 61，(x, z) 取 {−18, −12, −6, 0, 6, 12, 18} × {−13, −7, −1, 5, 11} | 35 盏荧石嵌在天花板里（亮度 15）；实测大厅 9 个采样点亮度 7–11 |
| 出生点 | (0.5, 56, 0.5)，`rotation.y = 0` | 站在棋盘正中。`rotation.y = 0` 时视线是 −Z，即北（`public/mc_player.gd:502-504`），正对北侧大阶梯 |
| 北侧大阶梯 | 北墙 z=−17..−16 在 x −1..1、y 56..60 开口；阶梯 i = 0..6 放在 (x −1..1, y 56+i, z −18−i)，`facing` = north（缺省值，不写属性） | 石砖楼梯，每级升 0.5 格，不用跳。楼梯下方到 y 55 填石砖；头顶 y (57+i)..63 清成空气；两侧 x = −2、2 立石砖墙 y 56..61。最后一级在 z=−24，高半顶面 63，与草地齐平 |
| 南侧阶梯 | 南墙 z=17..18 在 x 0..1、y 56..60 开口；阶梯 i = 0..6 放在 (x 0..1, y 56+i, z 19+i)，`facing` = south | 同上，2 格宽；侧墙 x = −1、2；最后一级在 z=25 |
| 客厅（西） | x −18..-7，z −6..6 | 红地毯 x −16..-9、z −4..4；L 形沙发贴西墙：靠背 x=−19、y 57 黄羊毛，坐面 x=−18、y 56 白羊毛，z −3..3；扶手坐面 x −17..-13、z 4，靠背 z 5；茶几 x −14..-13、z −1..1 下半砖；电视柜 x=−8、y 56 木板，屏幕 y 57 煤炭块 |
| 卧室（东北） | x 8..20，z −15..-5 | 红地毯 x 9..13、z −13..-7；两张床：床脚 (16, 56, −12) 红、(16, 56, −6) 黄，床头在 x=15，`facing` 向西；床头柜 (14, 56, z) 木板，上面一支火把；衣柜 x=20、y 56..57、z −14..-6 木板 |
| 书房（西北） | x −18..-8，z −15..-6 | 北墙下书架 x −17..-12、y 56..57；西墙书架 x=−19、z −14..-11、y 56..57；书桌两张 x −16..-15 与 x −13..-12（z=−10，木板），桌前 (−15, 56, −9) 与 (−12, 56, −9) 楼梯椅朝 south，桌上各一支火把；工作台 (−9, 56, −14) |
| 厨房餐厅（东南） | x 8..20，z 6..16 | 南墙下平整石厨台 x 8..18、z=16，嵌熔炉 (10，朝北)、工作台 (13)、箱子 (16)；餐桌 x 15..17、z 10..12 木板，四把楼梯椅：北 (16, 56, 9) 朝 north、南 (16, 56, 13) 朝 south、西 (14, 56, 11) 朝 west、东 (18, 56, 11) 朝 east |

用到的方块与属性都已核对在 `godot/packs/vanilla/blocks/vanilla_blocks.json` 里：`red_bed` / `yellow_bed` / `white_bed` 的属性是 `facing`（north / south / west / east）与 `half`（foot / head）；楼梯类是 `facing` 与 `half`（bottom / top）；`oak_slab` 是 `type`（bottom / top / double）；`torch` 是 `attach`（floor / wall）、亮度 14、需要脚下有支撑；`stone_brick_stairs`、`stone_brick_slab`、`smooth_stone`、`bricks` 都在。原版没有的：混凝土、红蓝羊毛、画、花盆、灯笼。

**楼梯朝向（R-5，M0 实测已自动化通过）**：楼梯的 `facing` 是上行方向，与 Minecraft 的约定一致——从大厅沿北阶梯不跳走到地面、再从地面走回大厅，两条方向都通（`test_north_staircase_walkable_without_jumping`），不需要反过来。L2 的属性取值口径对个别方块与原版相反（待修清单 R36 的侦测器、E17 的中继器），但楼梯不在此列。缺省值（`facing` = north、床的 `half` = foot）不写进属性表，`Mc.blocks.state` 会把等于首值的属性丢掉。

### 5.6 地表（M1）

- **树**：6 到 8 棵橡树散在阶梯口以外的草地上，避开大厅正上方靠近阶梯口的位置。每棵是一个小模板请求：4 到 5 格橡木原木，顶上两三层橡树叶团。树叶不会消失（引擎没做树叶衰减，待修清单 CAP-08）；挖树干整棵倒下由 vanilla 的 `break_group` 钩子按结构识别（`public/mc_world.gd:527-540`），模板盖出来的树同样适用。
- **小径**：从北侧阶梯口往北铺一条圆石小径。
- **入口小屋**：南侧阶梯口上盖一间红砖小屋（5×5×3，木板顶，南墙开门洞）。

### 5.7 产出方式：包内建造脚本

模板由 `layout/hall_layout.gd` 在内存里拼出来：一组助手函数（长方体填充、单格放置、楼梯段、床、树），最后返回 `{"size", "cells", "palette"}`；`stamps()` 第一次被调时建好，缓存进静态变量。

没有选离线烘焙 JSON：多一道构建步骤，改一次布局要重跑工具；格子总数只有几万，GDScript 一次拼完是毫秒级；vanilla 的村庄、掠夺者前哨站也是运行期由 `structure_planner.gd` 的 `box_template` 拼出内联模板（`packs/vanilla/gen/structures_overworld.gd:176`）。

### 5.8 群系、天空与光照

- 大厅全靠方块光：内腔的天光被天花板挡住，顶灯与火把提供亮度。
- 孩子挖穿天花板时天光从洞口灌进来，由光照引擎自己算。
- 永远白天见 §6.2；无群系世界的草色与天空色见 R-6。

## 6. 规则覆盖（全走 `rule` 链与钩子，零引擎改动）

### 6.1 `rule` 链

`_setup` 里先 `Mc.hooks.get_hook(&"rule")` 取当前赢家（vanilla 已先加载），再 `set_hook(&"rule", 包装层, -10)`；包装层只在 `_active` 时改下面几个键，其余一律 `prev.call(name, default)`——照 TrialPack 的写法（`packs/trial/trial_pack.gd:10-15`）与 API §4.4。

| 键 | 会话期的值 | 用途 | 引擎读它的地方 |
|---|---|---|---|
| `worldgen_profile` | `"basement"` | 滤掉 vanilla 生成器（§5.3） | `internal/layer_defs.gd:42` → `public/mc_world.gd:1470-1479` |
| `do_daylight_cycle` | `false` | 时刻不再前进 | `public/mc_clock.gd:77, 90, 135` |
| `do_weather_cycle` | `false` | 天气不再变化 | `internal/weather.gd:88` |
| `tap_ticks` | `0`（M1 起） | 关掉引擎的触屏手势层（§9.2） | `public/mc_input.gd:205-207` |
| `creative_double_jump_ticks` | 开局头两刻 `0`，之后回原值 | 让读档恢复的飞行态落回步行（§7.1） | `public/mc_player.gd:433-438` |

只覆盖引擎已有的键。读未知名的 `rule` 会报错并回缺省（`internal/rule_defaults.gd:490-492`）。

**代价——规则快表失效**：vanilla 把自己的规则表登记成快表（`packs/vanilla/vanilla_pack.gd:113`），`McHooks` 只在当前赢家是 vanilla 自己那个句柄时才启用它，赢家换成包装层就清掉（`public/mc_hooks.gd:149-161`）。包同时包装了 `can_spawn`，刷怪引擎的 vanilla 快路径同理不启用（`public/mc_hooks.gd:174-178`；清单 CAP-50 补记）。此后每一次读规则都走「包装层 → vanilla 的闭包 → 查表」两跳（`internal/rule_defaults.gd:494-506`），而且是**包加载后全程如此，原版世界也一样**。所以包在第一次点「建造模式」时才加载，并把它登记为缺口（CAP-50）与待实测项（R-7）。

### 6.2 无生物、永远白天、不下雨

- **无生物**：`can_spawn` 钩子在 `_active` 时恒返回 `false`，否则链回前赢家。刷怪的四个咨询点都经过它：`internal/spawn_engine.gd:66`（刷怪刻）、`:172`（列生成时的被动生物）、`:249`、`:376`（成组生成）。没有选改 `mob_cap`、`spawn_table` 那一组键——要改的键多，而且漏一个就会漏刷。
- **M0 实测补：`can_spawn` 管不住 vanilla 的流浪商人。** `vanilla_pack._trader_clock`（`packs/vanilla/vanilla_pack.gd:1371-1406`）在开世界后第一个 10 刻边界就直接 `Mc.entities.spawn`，不问钩子（`_trader_next` 初值 0，`:83`）；实测进场 270 刻内大厅里出现了一只 `minecraft:wandering_trader`。补法：包订阅 `entity_spawned`，会话期对类别是生物的实体立刻 `despawn(false)`（`public/mc_entity.gd:1497`）。登记为缺口（§13 末行）。
- **永远白天**：`do_daylight_cycle` 置假之后，在 `world_started` 里调 `Mc.clock.set_time_of_day(6000)`（正午；公开，`public/mc_clock.gd:68-75`，它把 `tick_count` 直接跳到目标时刻）。读档时时刻随存档回来（`public/mc_save.gd:78`），所以每次 `world_started` 都设一次。
- **不下雨**：`do_weather_cycle` 置假，天气引擎每刻直接返回（`internal/weather.gd:88`）。新世界开局是天晴，之后不会再变。
- 这三条不能走游戏规则（`/gamerule`）：游戏规则的覆盖表只映射了五个名字（待修清单 C13），`worldgen_profile`、`tap_ticks` 都不在里面。

### 6.3 进场即创造

`start_world({seed, save_slot, game_mode: "creative"})`（`public/mc_game.gd:98`）。游戏模式随玩家存档（`public/mc_player.gd:1368, 1392-1397`），读档进来自动还是创造。创造模式自带：双击跳飞行、瞬破、放置不消耗、免伤、免饥饿（`mc_player.gd:433-450, 1558-1567, 1838-1840`）。

### 6.4 地板保护

- `can_edit(kind, pos, state, player) -> bool`。除生成期以外的每一次 `edit` 都先问它（`public/mc_world.gd:291-295`），`kind` 就是 `edit` 的 `cause`（`player_break` / `player_place` / `entity` / `fluid` / `explosion` / `pack` / `moved`），`state` 在 `player_place` 时是将放置的新状态、其余是被替换的旧状态（API §3.11 `:272`）。
- 本包的钩子：`_active` 且 `pos.y <= 0` 且 `kind` 是 `player_break` 或 `player_place` → `false`；否则链回前赢家（vanilla 的 `_on_can_edit`）。基岩在 y=0，孩子挖到基岩就挖不动了，和 Web 版「y0 挖不动」同义。
- 为什么必须做：创造模式的瞬破**不看硬度**，基岩也照挖（`public/mc_player.gd:1558-1567` 里没有硬度判断）。挖穿 y=0 就掉出世界。
- 被否决时 `edit` 静默返回假，孩子得不到反馈。M1 可加一条节流的 `Mc.hud.toast`（公开，`public/mc_hud.gd:254`）。

### 6.5 掉出世界回家

包订 `Mc.clock.tick`：玩家有效且 `global_position.y < -40` 时，先 `Mc.world.stream_around(spawn, 半径)`、`await Mc.world.ready_at(spawn)`（公开，`public/mc_world.gd:1107-1113`；半径读 `ProjectSettings.get_setting("mc/world/view_radius_chunks", 6)`，与 `app/play.gd:34` 同一口径），再 `player.teleport(spawn)` 并把 `rotation.y` 归零。

必须等区块：`teleport` 是立即落位，不等区块就绪（`public/mc_player.gd:1234-1241`；待修清单 A11）。孩子飞远了再掉下去时出生点周围的区块可能已卸载，直接传送会没有碰撞地往下掉。超平坦世界里其实掉不出去（§5.2），这一条只是保险。

M0 实测补：等就绪最多重试 4 次。`ready_at` 在那一列被卸载时会以失败结束，所以包里的 `_settle_spawn` 循环「重定心 → 等就绪 → 查已加载」，出生（§7.1）与回家共用这一段。评审订正：等待失败后先让一拍再查会话，会话已结束就返回，不再登记新的等待。`ready_at` 的失败是同步发出的，等待的协程会在 `Mc.world._end()` 的失败循环里就地恢复，紧接着的重试会留下一个没人解的等待（清单 A15；用例 `test_home_interrupted_by_world_end_leaves_no_pending_wait`）。

### 6.6 快捷栏预填

- 只在新档：`_fresh` 为真时，`world_started` 后对 9 格各调一次 `player.inventory.set_slot(i, Mc.items.stack(id, n))`（`public/mc_items.gd:69`、`public/mc_inventory.gd:22-29`；`player.inventory` 是公开属性，`public/mc_player.gd:64`）。
- 9 格清单（id 都已核对在 `vanilla_blocks.json` / `vanilla_items.json` 里，第 1 格是物品不是方块）：

| 格 | id | 数量 | 说明 |
|---|---|---|---|
| 1 | `minecraft:iron_shovel` | 1 | 挖掘入口。M1 起触屏选它时点按也是挖（§9.5）；铲子的识别用 `Mc.items.get_def(id).tool.type == "shovel"` |
| 2 | `minecraft:oak_planks` | 64 | |
| 3 | `minecraft:cobblestone` | 64 | |
| 4 | `minecraft:stone_bricks` | 64 | |
| 5 | `minecraft:glass` | 64 | |
| 6 | `minecraft:glowstone` | 64 | 会发光 |
| 7 | `minecraft:white_wool` | 64 | |
| 8 | `minecraft:yellow_wool` | 64 | 原版只有白、黄两种羊毛 |
| 9 | `minecraft:oak_stairs` | 64 | 楼梯 |

- 其余方块按 E 打开创造目录拿（全部 356 件物品分页，`internal/hud/hud_creative.gd`）。目录里也有 TNT、岩浆桶、打火石，PO 裁定不拦截（§2 目标 10 的口径）。「一眼就能拿到全部方块」在 9 格下只做到一半，自绘调色板登记为缺口 CAP-46。
- 选格后孩子能看到手里拿的是什么：快捷栏图标与手持物由引擎的常驻组件画。目标 9 的语音提示不在试水内。

## 7. 出生、存档、重置、自动保存

### 7.1 出生

- `world_started` 时：`player.teleport(Vector3(0.5, 56, 0.5))`，`player.rotation.y = 0`（面朝北侧大阶梯）。`rotation` 是 `McPlayer` 继承自 `Node3D` 的公开属性，不碰下划线成员。
- 传送前先等就绪（M0 实测订正）。原稿说 `world_started` 时大厅所在列必然已加载，这只对出生在 (8.5, 63, 8.5) 的新档成立（`public/mc_game.gd:140-144`）；读档时引擎先把玩家放回上次存档的位置（`:114-121`），若那里离大厅很远，大厅的列可能没加载，`teleport` 立即落位就会没有碰撞地往下掉。所以包在 `world_started` 里先走 `_settle_spawn`（§6.5）再传送，等的这几帧玩家仍站在读档落点，那里必然已就绪。
- **遮罩等到玩家就位才收（评审订正）**：`app/loading.gd` 在最后一块出生区区块就绪时就隐藏并发 `finished`，早于玩家生成，更早于包的传送。实测（headless、视距 2、逐帧采样）：新档进场时玩家在地表出生点暴露 1 帧；读档位置离大厅 400 格时暴露 45 帧。现在 `loading.start(..., hold = true)` 让遮罩保持可见，`app/play.gd` 等到 `basement:spawn_settled` 再收（最多等 600 帧，会话结束也收）。
- **等大厅周围就绪（评审订正）**：`_settle_spawn` 只等出生点那一列。读档位置离大厅很远时那一列先就绪，周围还是空的：实测玩家进大厅那一刻，5×5 区块只有 1 个就绪，全部就绪在 186 帧之后。所以进场时先传送，再走 `_ready_area()`，对以出生点区块为中心的 5×5（`mini(2, 视距)`）逐列 `ready_at`，然后才发 `basement:spawn_settled`。H 键回家不等这一圈。
- 相机俯仰是私有状态（`_cam_pitch`），只能保持读档带来的值或 0。相机节点可以经 `player.get_node("Camera")` 拿到（`public/mc_player.tscn:11-12`），但那不是文档承诺的接口，不用。
- **每次进场都回出生点、步行**：引擎读档会恢复上次的坐标、朝向与飞行态（`public/mc_game.gd:114-121`、`public/mc_player.gd:1355-1375, 1396`），本 MOD 在 `world_started` 里覆盖掉坐标与朝向。飞行态没有公开的关闭接口；做法是 `world_started` 后头两刻让规则链把 `creative_double_jump_ticks` 报成 0——`_fly_gate` 见到窗口 ≤ 0 就把飞行关掉（`public/mc_player.gd:433-438`），两刻后恢复原值 8。需运行验证（R-8）。

### 7.2 存档

- **专用槽 1001**。理由：`next_free_slot()` 从 1 起递增找空位（`internal/save_archive.gd:24-28`），原版世界占 1、2、3……；1001 离得远，在标题屏列表里也排在最后。
- **存的是什么**：引擎只写被改动过的列和 meta（`public/mc_save.gd:324-335`）。生成出来的大厅与平地不入档，所以档很小；读档时没改过的列由生成器原样重生成——这正是「重置 = 删档重开」成立的原因。
- **片段**：`Mc.save.register_fragment(&"basement:state", on_save, on_load)`（`public/mc_save.gd:231-236`；只能在世界开始前登记，否则被拒绝）。`on_save` 返回 `{"v": 1}`，`on_load` 返回真。它只是给这个槽打上标记，顺带证明 MOD 的存档片段走得通。
- **从原版标题屏也能进这个槽**：标题屏列出全部 `slot*` 目录（`public/mc_save.gd:99-128`），选中 1001 按 Play，引擎会按存档里的游戏模式（创造）读档进来，但包没有激活、剖面是原版的——存档没覆盖到的区块会按原版地形生成。所以 `app/play.gd` 的 `enter(opts)` 开头加一道判断：`opts.save_slot == 1001` 就转去建造流程。
- **槽名**：`Mc.save.list()` 会带出 `label`（`public/mc_save.gd:126`），但引擎里没有任何地方写它，这个槽在标题屏只能显示成「1001  <时刻>」。登记为缺口 CAP-48。
- **已知风险**：包不在场时读档再存档，它的片段会被抹掉（待修清单 A7；`public/mc_save.gd:79-90` 对未登记的片段只告警跳过）。本 MOD 的包加载后不卸载（§4.5），不会触发。

### 7.3 重置 = 删档重开

壳里的流程：`await Mc.game.end_world(false)` → `Mc.save.delete(1001)`（`public/mc_save.gd:96-97`）→ 重新走 `begin()`（§4.3）。因为 `_fresh` 重新为真，快捷栏也回到预填的 9 格。

- **一键、无确认**，只清这一张图。
- **重置期间不响应第二次重置**：从按下 R 到新世界的 `world_started`，流程层一直保持忙碌标志。否则连点 R 会把正在重载的世界结束掉：档被删、新世界却开不出来，落回标题屏（独立评审发现的竞态；用例 `test_basement_entry::test_reset_during_reload_is_ignored`）。
- **代价**：重开要重新生成出生区的区块，期间用 `play.tscn` 自带的 `Loading` 遮住（`app/play.gd` 已有这套用法）。Web 版是原地瞬时重建。M0 实测（headless、视距 2）：从调用重置到玩家重新站好 20–21 刻，约 1.0 秒；重置途中 `play.gd` 不打开标题屏，所以看不到闪动。
- 没有选运行期 `Mc.world.fill` 把大厅重刷一遍：一次上万格编辑都挤在几帧里结算，不如删档干净。
- **绑定**：桌面 R 键；M1 起触屏动作栏多一个按钮。两者都是 `Mc.input.register_action(&"basement_reset", 绑定, 触屏按钮 = true)` 登记的同一个动作（§9.6），处理在壳里，因为它要 `await` 开关世界。
- **入口分流（M0 实测补）**：`app/play.gd` 的 `_enter(opts)` 以 `save_slot == 1001` 识别建造世界——标题屏按钮与「在存档列表里选中 1001 按 Play」两条路都经它；分流后先 `basement_flow.begin()`（加载包、发 `basement:session_begin`）再 `start_world`。重置途中 `play.gd` 的 `_on_world_ended` 不打开标题屏（`is_resetting()` 为真时直接返回），所以看不到标题屏闪一下。按 R 的守卫（评审订正）：只在建造会话中、HUD 屏幕栈为空、且不忙碌时才响应。启动壳订阅引擎内部事件 `mc:hud_screens` 记下栈深。原先的写法是查鼠标是否处于捕获态，并带一条 headless 特判：headless 下守卫不生效，也测不到。`begin()` 起就置忙碌标志，初始加载期间按 R 不生效（实测：加载中按 R，世界再也开不出来；引擎侧见清单 A14）。

### 7.4 自动保存

包里做，全部走公开接口：

1. 订阅 `block_edited`，每收到一次就 `_dirty = true`，并记下这一批改动的第一笔时刻 `_dirty_since` 与最后一笔时刻 `_last_edit`。
2. 包订阅的 `Mc.clock.tick` 里每刻查一次（评审订正）：`_dirty`、没有保存在进行中，并且「距最后一笔 ≥ 100 刻（5 秒）」或「距第一笔 ≥ 600 刻（30 秒）」→ 清 `_dirty`，`Mc.save.save(专用槽)`，`await` 它返回的 Signal 期间不再发起下一次。
3. 不用 `Mc.clock.schedule`：没有排程可撤，`world_ended` 时只清 `_dirty`。

- 事件处理函数里只置标志，不做重活（API §3.10 对 handler 的要求）。
- 引擎自己的自动保存照旧：每 `autosave_interval_ticks`（vanilla 6000 = 5 分钟）一次（`public/mc_game.gd:242-248`），列卸载时也存（待修清单 A6 提到的那条路径）。
- Web 端 `save()` 的 Signal 要等文件系统同步，至少 1 秒（API §3.7）；它是异步的，不挡操作。
- **口径（评审订正）**：PO 拍板的 T-8 是「最后一次改动 5 秒自动保存一次」。M0 初版实现成「一批改动的第一笔起 100 刻」，连续搭建时每 5–6 秒存一次；提交信息与 §3 的表写的却是停手后 5 秒。评审后改成上面的写法，并加 30 秒的上限，免得一直不停手就永远不存。
- **成本实测（headless、本机）**：一次整存在主线程上重写全部已改动列，约每列 2–3 ms。视距 8 的世界里改 100 列后，一次自动保存的帧间隔是 180 ms；视距 2、29 列时 61–67 ms；空转 600 刻没有任何编辑，也就没有保存。改动列数上百之后每次保存是一次可感知的停顿，这是把保存挪到停手之后的原因（引擎侧见清单 A16）。

### 7.5 关窗保存

- 只在建造会话期做，原版路径不变（`app/play.gd:96-97` 仍是 `end_world(false)`）。
- 壳在 `begin()` 时 `get_tree().auto_accept_quit = false`；收到 `NOTIFICATION_WM_CLOSE_REQUEST` 且建造世界在跑：`await Mc.game.end_world(true)`，再 `get_tree().quit()`；会话结束（回到标题屏）时把 `auto_accept_quit` 改回真。
- 这是 Godot 4 的节点通知与 `SceneTree` 属性，仓库里没有先例。M0 实测（headless）：向根窗口广播 `NOTIFICATION_WM_CLOSE_REQUEST`，流程节点收到后以保存方式结束世界，槽 1001 有档，`auto_accept_quit` 复原；真窗口的关闭按钮是否同样把通知送到节点，留给 PO 手玩（R-12）。引擎自己没有关窗保存（待修清单 A10 / CAP-02）。
- Web 端关标签页拿不到可靠回调（同 A10）：靠 §7.4 的 5 秒自动保存把损失压到最后几秒。

### 7.6 回家

M1 的触屏动作栏按钮与桌面 H 键，同一个动作 `basement_home`。按键由启动壳转成事件 `basement:home`，包收到后执行回家（不需要开关世界；评审订正）：`stream_around` + `ready_at` + `teleport` + 朝向归零，与 §6.5 同一段代码。孩子飞远了、或者在自己的密室里迷路，一键回大厅。

**不在主世界时也能回家**：孩子可以从创造目录拿黑曜石造传送门去别的维度。回家前先查 `Mc.world.current_layer()`，不是 `overworld` 就先 `Mc.world.switch_layer(&"overworld")`（公开）再等区块、传送；否则会被传到那个维度的同名坐标上，反复传送像卡死（独立评审发现；用例 `test_basement_world::test_home_returns_from_other_layer`）。§6.5 的掉出检查不分层，同样走这段。等区块就绪 4 次都没成时不传送，留在原地等下一刻再试。

## 8. 入口：在标题屏加一个按钮

### 8.1 现状

- 标题屏是引擎基场景 `public/hud/title_base.tscn`（脚本 `internal/hud/hud_title.gd`），由皮肤继承后排版：桌面 `packs/vanilla/hud/java_desktop/title.tscn`、触屏 `packs/vanilla/hud/bedrock_touch/title.tscn`。画布 320×240，节点以画面中心为锚点。
- 标题屏已经有 survival / creative 选项（`hud_title.gd:38-41, 152-163`），经 `start_requested(opts)` 信号把 `{seed, save_slot, game_mode}` 交给 `app/play.gd` 的 `enter`（`app/play.gd:64-72`）。
- `play.gd` 每次回到标题都重新打开一次（`_open_title()`，`app/play.gd:54-72`）。

### 8.2 布局事实

| 皮肤 | 已占用的竖向区间（相对画面中心） | 底部余量 |
|---|---|---|
| 桌面 | 标题 −118..−86，提示 −84..−72，存档列表 −68..−8，Play −4..16，New 20..40，Delete 44..64，Export 68..88，Import 92..112 | 画面底边在 +120，Import 下面只剩 8 像素，放不下一个 20 像素高的按钮 |
| 触屏 | 标题 −96..−82，提示 −82..−70，存档列表 −70..−36，Play 与 New 并排 −32..16，Delete / Export / Import 三列 22..70 | 70 以下有 50 像素 |

### 8.3 做法

`play.gd._open_title()` 在 `_title` 拿到手、`bind(null)` 之后加按钮，规则与皮肤无关：

1. 读 `PanelMain/BtnImport` 的矩形。它的底边 ≤ 76（下方至少 44 像素）→ 按钮放在它下面，横向与它同宽（触屏皮肤落在这里：约 78..118）。
2. 否则把 `PanelMain/SlotList` 的 `offset_bottom` 收上去 24 像素，按钮放进让出来的那一条（桌面皮肤：列表 −68..−32，按钮 −28..-8，横向 −100..100）。
3. 按钮：`Button.new()`，`name = "BtnBasement"`，文字「建造模式」，字体与字号照抄 `BtnImport` 的 `theme_override_fonts`，锚点 0.5。按下调 `play.enter()`（原稿写的 `_enter_basement()` 在实现里就是同一个入口；评审订正后它是公开方法），带一个「正在进入」的守卫防止连点。
4. 点击音不用自己播：`McHud` 订阅了场景树的 `node_added`，开屏后加进来的 `BaseButton` 也会接上 `ui.click`（`public/mc_hud.gd:54, 166-173`）。
5. `hud_title.gd` 的 `_update_buttons()` 不认识这个按钮，它不会随 `_starting` 变灰——第 3 步的守卫就是为此。

`enter(opts)` 开头加一道判断：`opts.save_slot == 1001` 时转去建造流程（§7.2）。

**M0 实测**：桌面按钮的高度取「字体最小高度」与 20 像素的较大者，放在收上去的存档列表与 Play 之间；触屏按钮（高 40）放在 Import 下方、与它同宽。HUD 画布的宽随窗口比例变（headless 下是 426×240），布局只依赖相对画面中心的偏移，两套皮肤下按钮都在画布内、与既有控件至少隔 2 像素。字体：桌面按钮的 `font_text.tres` 基于 `font_cjk.tres`，「建造模式」四个字都有字形（R-13 自动化通过）。

**进场竞态（M0 实测订正）**：`loading.finished` 可能早于玩家生成——加载条数的是出生区区块就绪，最后一块的 `chunk_ready` 先于 `_do_start` 的收尾。原稿在这一行之后直接查玩家，玩家还不存在就被当成进场失败：原版路径会多开一次标题屏再被 `world_started` 关掉（肉眼难察），建造路径则会误发 `basement:session_end` 把会话掐掉（实测事件顺序 session_begin → session_end → world_started，结果是一座原版世界）。现在先记下 `start_world` 的结果信号，玩家不在就等它发完再判。评审订正：`loading.finished` 之后玩家虽然在了，但还没进大厅，建造进场时遮罩要保持到 `basement:spawn_settled`（§7.1）。

### 8.4 对现有测试的影响

- `godot/tests/unit/test_scene_structure.gd:40-59` 查的是 `play.tscn` 的两个节点与主场景设置，文件不动，不会红。
- `godot/tests/unit/test_play_scene.gd::test_play_scene_title_first`（`:148-174`）断言：启动后栈里只有标题、`screen_id == "title"`、路径含 `java_desktop/title`、`PanelMain/SlotList` 与 `PanelMain/BtnPlay` 存在并能走完进世界流程。加一个兄弟按钮、把列表底边上移 24 像素，都不触犯这些断言。
- 直接实例化标题场景的布局用例（`test_hud_title.gd`、`test_vanilla_hud.gd`）不经过 `play.gd`，不受影响。
- 所以**两个守卫测试都不需要改**，只新增用例（§10）。

### 8.5 已知瑕疵

- 建造专用槽 1001 会出现在原版标题的存档列表里，没法过滤也没法标注（CAP-48）。
- 按钮文字是中文：标题屏字体对中文的字形覆盖需运行验证（R-13）；不行就改成图标或英文。

## 9. 触屏（M1）：启动壳里的绕行层

### 9.1 为什么需要

引擎的放与挖永远走屏幕中心准星：射线原点与方向写死为玩家眼睛位置和视线（`public/mc_player.gd:1080-1090`），`McInput` 不公开触点坐标。触屏上孩子的手指点在右半屏，方块却落在画面正中——这正是 Web 版做「指尖点哪放哪」的原因。引擎没有可以改瞄准点的钩子或接口（CAP-42），触屏也没有飞行入口（CAP-43）。PO 拍板「桌面 + 触屏一次做完」加「零引擎改动」，所以这一层由启动壳自己做。

### 9.2 关掉引擎的触屏手势层

- 引擎的触屏手势（点按、长按、左半屏拖动摇杆、右半屏拖动转视角）由一个开关整体控制：`tap_ticks > 0` 才生效（`public/mc_input.gd:205-207`），`_touch_input` 开头就按它返回（`:231-244`）。会话期规则链把 `tap_ticks` 报成 0，这一层就整层跳过。
- 不受影响的部分：触屏皮肤的方向键（`internal/hud/touch/touch_controls.gd:78-82` → `_touch_dpad`）、跳跃 / 物品栏 / 暂停钮（`:84-87` → `_touch_set`）、潜行切换钮（`:89-94`）、动作栏按钮（`:99-119`）、快捷栏点按。它们走的是按钮信号，不是手势。
- 引擎仍然看得见真实触摸并把 `is_touch` 置真（`public/mc_input.gd:337-343`），触屏皮肤照常生效。

### 9.3 启动壳在哪里接管

- 节点 `app/touch_world_input.gd` 用 `_unhandled_input`。Godot 的事件顺序是各节点的 `_input` → 界面控件 → `_unhandled_input`：被 HUD 按钮消费掉的触摸到不了这里，天然只有「点在世界画面上」的触摸才由它处理。
- 引擎的 `_input` 先看到触摸（置 `is_touch`），手势层关着就不处理、也不标记已消费，事件继续往下走到这里。
- 必须忽略模拟鼠标：项目没有关 `emulate_mouse_from_touch`（`godot/project.godot` 里没有这项设置，Godot 缺省为真），每次触摸还会生成一串 `device == DEVICE_ID_EMULATION` 的鼠标事件。引擎自己也是这么滤的（`public/mc_input.gd:337-350`）。本层只在「最近一次真实输入是触摸」时动作；桌面完全走引擎原生链路，本层不介入。
- HUD 开着屏（背包、暂停）时触摸落在全屏的屏上，到不了 `_unhandled_input`；另加一道 `Mc.game.is_paused()` 守卫。

### 9.4 手势

| 手势 | 行为 |
|---|---|
| 按下后拖动 | 转视角（§9.7） |
| 按下后没怎么动就抬起 | 点按：手里是铲子就挖，是方块就放（§9.5、§9.6） |
| 按住不动超过约 0.25 秒 | 开始连挖，每 0.25 秒一格；之后手指挪动，落点跟着指尖走 |
| 移动 | 用触屏皮肤自带的方向键 |

阈值（判「没怎么动」的像素距离、判长按的刻数）是本层自己的常量，对齐 Web 版：长按要静止满 250 毫秒才算手势，连挖每 250 毫秒一格（`js/mode-kit.js:295-318`）。

### 9.5 点哪放哪

1. 拿当前相机：`get_viewport().get_camera_3d()`（玩家的 `Camera` 节点是 `current`，`public/mc_player.tscn:11-12`）。
2. `origin = cam.project_ray_origin(触点)`、`dir = cam.project_ray_normal(触点)`，`hit = Mc.world.raycast(origin, dir, reach_block)`（公开，`public/mc_world.gd:1082-1094`；`McRayHit` 的字段见 `public/mc_ray_hit.gd`）。
3. 目标格 = `hit.block_pos + hit.normal`。
4. 重做引擎 `_try_place` 里的四项检查（原实现 `public/mc_player.gd:1787-1836`）：手里这件物品的 `place_block` 非空；目标格是空气或可替换；目标格不与玩家碰撞盒相交（碰撞盒取规则 `player_hitbox_stand`，同 `:1919-1923`）；需要脚下支撑的方块（`def.support == &"floor"`）下面有实心方块。距离上限用 `reach_block`。
5. `Mc.world.edit(目标格, Mc.blocks.state(place_block, props), &"player_place")`。

- **白捡的反馈**：音效、粒子、手臂挥动都订阅 `block_broken` / `block_edited`（`internal/audio_events.gd:18-19, 41-42`、`internal/particle_engine.gd:31, 36`、`internal/held_item.gd:37`），原因写对就有。
- **绕过了什么**：半砖合并、门与床的两格放置、按视线定朝向与铰链的 `_place_props`（`:1925` 起）。预填的 9 格里只有楼梯需要 `facing`，按手指射线的水平方向给；带复杂属性的其他方块在触屏上放不了（登记在 CAP-42 的影响里）。楼梯朝向需运行验证（R-15）。
- 放一块就是一块：点按只在抬起那一刻触发一次，没有连发。

### 9.6 按住连挖与手持感知

- 挖 = `Mc.world.edit(hit.block_pos, McBlockState.new(), &"player_break")`（壳里可以直接 `McBlockState.new()`，T2 不扫 app）。节拍每 5 刻一格，对齐 Web 版的 250 毫秒。
- **坑**：引擎自己的创造破坏在 `edit` 之前先往世界 meta 写一个内部标记 `player_break_creative`（`public/mc_player.gd:1781-1785`），结算靠它跳过掉落（`internal/break_settlement.gd:10, 53-60`）。从外面直接 `edit` 没有这个标记，就会按生存结算：掉落物满地、手持的铲子还扣耐久（`public/mc_world.gd:522-545`、`break_settlement.gd:6-46`）。
- **做法（只用公开接口）**：M1 给包再加两个钩子包装层，会话期 `block_drops` 返回空数组、`xp_reward` 返回 0；没有掉落时耐久结算自己就返回了（`break_settlement.gd:62-67`）。整棵树倒下（`public/mc_world.gd:527-540`）与破坏音效（`:545` 发 `block_broken`）照常。
- 没有选写那个内部 meta：键名没有文档，引擎改名就静默失效。
- **手持感知**：选中的格子是铲子（`Mc.items.get_def(id).tool.type == "shovel"`，`tool` 是 `McItemDef` 的公开字段）时，点按也是挖；选中方块时点按是放、按住是挖。

### 9.7 转视角

- 合成一个 `InputEventMouseMotion`，`relative` = 手指位移 × `touch_look_sens`，经 `Input.parse_input_event()` 送进引擎：`McInput._input` 对鼠标移动无条件累加 `_look += event.relative`（`public/mc_input.gd:344-346`），玩家每刻把它乘 `look_sens` 后转成偏航与俯仰（`public/mc_player.gd:423-431`）。
- **副作用**：同一个分支会把 `_is_touch` 置假（`:345`）。运行期读 `is_touch` 的地方：开世界时自动选皮肤（`public/mc_hud.gd:402-409`，只在开局那一刻）、音频同时发声上限（`internal/audio_pool.gd:264`）、暂停页的换肤建议（`internal/hud/hud_pause.gd:93`）、界面屏的触屏分支（`internal/hud/hud_screen.gd:341, 448`）。
- **恢复办法**：每次送完鼠标移动，再补发一个 `index = 1` 的空触摸事件——引擎的触屏分支先置 `_is_touch = true`，再因为 `index != 0` 直接返回（`public/mc_input.gd:337-343, 234-236`）。需运行验证（R-14）。
- 引擎原本的触屏转视角乘的是「逻辑像素/画布 × `touch_look_sens`」（`:268`），本层按同样的量级取系数，手感由 PO 手玩定。

### 9.8 飞行

- 包登记一个触屏动作 `basement_fly`（`Mc.input.register_action(&"basement_fly", [], true)`，第三个参数为真就出现在触屏皮肤的动作栏里；`touch_controls.gd:99-119` 按钮按下与松开各发一次 `action_pressed` / `action_released`）。处理在壳里。
- 壳合成两次跳跃：`Input.action_press(&"mc_jump")`、隔一个物理帧 `Input.action_release`，两次相隔小于 `creative_double_jump_ticks`（8 刻）。触屏模式下 `just_pressed(&"jump")` 查不到触摸脉冲就回落到 `Input.is_action_just_pressed("mc_jump")`（`public/mc_input.gd:88-94`），玩家每刻据此调 `_fly_gate`（`public/mc_player.gd:306-308`），两次就翻转飞行（`:433-450`）。
- 飞行中上升 = 按住跳跃钮，下降 = 潜行切换钮（它是一个开关，按一下持续下降，再按才停）。这比 Web 版「飞行时才出现的下降键」粗一些，先这样，PO 手玩后再定。
- **触屏今天飞不起来**（静态结论，需运行验证 R-16）：跳跃钮只写按住态（`touch_controls.gd:84-87` → `mc_input.gd:152-163`），而飞行判定读的是 `just_pressed`（`mc_player.gd:306`），触屏模式下的 `just_pressed` 只认点按与快捷栏写入的一次性脉冲（`mc_input.gd:165-169, 293-299`）。

### 9.9 动作一览（都经 `Mc.input.register_action`，带触屏按钮）

| 动作 | 桌面绑定 | 触屏按钮 | 谁处理 | 做什么 |
|---|---|---|---|---|
| `basement_reset` | R | M1 起有 | 壳 | 删档重开（§7.3） |
| `basement_home` | H | M1 起有 | 壳转成 `basement:home`，包执行 | 回出生点（§7.6） |
| `basement_fly` | 无 | 有 | 壳 | 合成双击跳跃切换飞行（§9.8） |

`register_action` 文档写「仅 `_setup` 期」，代码里没有强制（`public/mc_input.gd:69-78`）；照文档在包的 `_setup` 里登记。

**评审订正**：M0 登记两个动作时不带触屏按钮（`register_action` 的第三个参数为假）。带上按钮时，触屏皮肤的动作栏会立刻为它们各建一个按钮，没有图标就把动作名当文字（`internal/hud/touch/touch_controls.gd:103-118`）：带触屏的电脑上一进建造模式就能看到 `basement_reset`、`basement_home` 两个按钮，点一下就删档重开。用例 `test_touch_action_bar_has_no_basement_buttons_in_m0`。

### 9.10 这一层是什么、什么时候删

`app/touch_world_input.gd` 是绕行层：它重做了引擎触屏手势层里「落点跟指尖」这一件事，代价是重写放置检查的四个条件、挖掘的掉落豁免、视角注入。引擎补上瞄准点接口（CAP-42）与飞行开关（CAP-43）之后整文件删除，§9.6 的两个钩子包装层一并撤掉。

## 10. 测试计划

### 10.1 设施

- 单测在 `godot/tests/unit/test_*.gd`（现有 168 个脚本，`extends GutTest`），由 `test/mc-engine/godot-headless.test.js` 包装成 `npm run test:gut`，四个 worker 共用一个 `user://` 沙盒。
- **读写存档的脚本必须登记进 `SHARED_USER_DIR`**（`godot-headless.test.js:23-54`），否则静态守卫报红并列名（`:350-359`）。
- 跑子集：`$env:GUT_SELECT='<套件名>'; npm run test:gut; Remove-Item Env:GUT_SELECT`。逗号分隔的每一项须唯一命中一个 `test_*.gd`（`:266-283`）。新套件要登记基准耗时权重 `BASELINE_SEC`（`:56` 起），不登记只告警。
- 加载包、开世界、收尾的现成写法：`godot/tests/unit/test_play_scene.gd:9-37`。重置助手：`godot/tests/unit/helpers/world_reset.gd` 的 `reset` / `reset_all`。
- 规则链覆盖的现成写法：`godot/tests/unit/test_m4_overworld_e2e.gd:217-251` 的 `_chain_rules`。
- GUT 把引擎的 `push_error` 记成失败：用例里别触发它（例如 `Mc.blocks.state(&"")` 会报「未注册」）。
- 收尾前主会话按序跑：`npm run test:fast`、`npm run lint:gd`、定向的 GUT 子集，最后 `npm test` 全量。

### 10.2 体验目标与用例

| 体验目标 | 用例（套件） |
|---|---|
| 1 一进来是布置好的家 | `test_basement_world::test_world_layout_matches_spec`（外壳、内腔、地板、顶灯、四个房间的代表方块、两道阶梯每一级，逐格断言）；`test_spawn_is_walking_at_hall_center`（玩家坐标 = (0.5, 56, 0.5)、`rotation.y = 0`）；`test_basement_entry::test_loading_stays_up_until_the_player_is_in_the_hall`、`test_loading_stays_up_when_the_save_is_far_from_the_hall`（遮罩收起时玩家已在大厅、周围 5×5 区块就绪） |
| 2 方块一眼拿到、用不完 | `test_spawn_is_walking_at_hall_center` 的预填段（新档 9 格逐格、数量）；`test_basement_pack::test_fragment_and_hotbar_defs`（9 个物品都已注册、有图标、放置型物品的方块已注册）；创造模式放置不消耗由引擎既有用例覆盖 |
| 3 放一块是一块、挖立刻掉 | 桌面走引擎原生链路（`test_play_scene` 既有用例覆盖）；`test_creative_cannot_break_bedrock` 的后半段验创造瞬破与地板高度放置；M1：`test_basement_touch` |
| 4 埋不进、挖不穿 | `test_basement_pack::test_can_edit_blocks_below_floor_only_in_session`；`test_basement_world::test_creative_cannot_break_bedrock`（按住攻击 60 刻，y=0 基岩还在） |
| 5 能飞 | 桌面双击跳由引擎既有用例覆盖；触屏飞行按钮 → M1 |
| 6 一键重来 | `test_basement_world::test_prefill_only_on_fresh_slot_and_reset_is_pristine`；`test_basement_entry::test_reset_rebuilds_pristine_world`、`test_r_key_triggers_reset_and_is_ignored_outside_session`、`test_reset_during_reload_is_ignored`（重载窗口里连按 R 不破坏流程）；`test_reset_key_during_initial_load_is_ignored`（初始加载中按 R 不生效） |
| 7 自动留着 | `test_basement_world::test_edits_autosave_and_survive_reload`（停手 100 刻后落盘、连续编辑期间不再保存、无 save_failed、读回改动还在）、`test_autosave_waits_for_a_pause_in_editing`（从最后一笔算起）、`test_autosave_still_saves_during_long_continuous_editing`（一直不停手也在 600 刻内落盘）；`test_basement_entry::test_close_request_saves_and_ends_world` |
| 8 四周能挖 | `test_can_edit_blocks_below_floor_only_in_session`（大厅高度照常可挖可放，只拦 y ≤ 0） |
| 9 不识字也知道拿的是什么 | `test_fragment_and_hotbar_defs`（图标非空、第 1 格是铲子）；`test_basement_entry::test_title_has_basement_button_in_*_skin`（按钮中文字体有字形）、`test_touch_action_bar_has_no_basement_buttons_in_m0`（M0 不露出英文动作名按钮）；语音不在试水内 |
| 10 没有怪、没危险 | `test_basement_pack::test_can_spawn_denies_only_in_session`；`test_spawn_is_walking_at_hall_center`（推进 270 刻无生物、`time_of_day` 恒为 6000、直接 spawn 的牛被立即清掉）；`test_hall_is_lit_enough`；`test_home_returns_from_other_layer`（别的维度也能回家）；`test_basement_entry::test_home_key_is_ignored_while_a_screen_is_open`、`test_reset_key_is_ignored_while_a_screen_is_open`（界面屏开着时按键不生效） |

### 10.3 其余用例

- **包的加载与卸载**（`test_basement_pack`）：加载后 vanilla 的钩子仍在链上；会话外每个被覆盖的键读到 vanilla 的值；`basement:session_begin` 后读到覆盖值；`world_ended` 后恢复；卸包后 `Mc.hooks.get_hook(&"rule")` 回到 vanilla 的句柄、`Mc.events` 里没有本包的订阅、生成器列表里没有本包的。评审补：`test_home_goes_through_the_event_bus_not_the_input_signal`（包只经事件总线收回家请求，不订阅输入信号）。
- **入口**（`test_basement_entry`，登记 `SHARED_USER_DIR`）：标题屏有 `BtnBasement`；桌面与触屏两套皮肤下它都在画布内、不与任何既有控件重叠；点它进的是创造模式、槽 1001、包已加载；在标题屏选中槽 1001 按 Play 也走建造流程；`test_play_scene` 与 `test_scene_structure` 原样通过。
- **触屏**（`test_basement_touch`，M1）：见 §9 各节的验证方法；手势层关闭后引擎不再响应点按（准星处的方块不变）。

## 11. 三步节奏与交付物

| 步 | 做什么 | 交付 | 到 PO 手上时请看 |
|---|---|---|---|
| **M0 最薄切片（桌面）** | 包骨架、两个生成器与大厅模板、规则链与三个钩子、存档片段、标题屏按钮、出生传送、快捷栏预填、自动保存、重置（R 键）、回家（H 键）、掉出保护、关窗保存、用例 | 能玩的桌面版 + `test_basement_pack` / `test_basement_world` / `test_basement_entry` | 进去第一眼像不像一个家；走北阶梯上地面顺不顺；放与挖的手感；按 R 重来、关掉再开还在不在 |
| **M1 触屏与地表** | 触屏绕行层、三个触屏动作按钮、两个掉落豁免钩子、树与小径与入口小屋 | 能玩的触屏版 + `test_basement_touch` | 手指点哪是不是放哪；按住连挖顺不顺；能不能飞起来、降下去 |
| **M2 收尾** | 本文档定稿（实测数字回填）、缺口清单核对、《L3 MOD 骨架约定》（M2 新建，拟名 `l3-mod-conventions.md`，放在 `docs/godot-reset/` 下）、文档不一致项交给引擎线、全量门禁 | 文档 + 全绿的 `npm test` | — |

每一步都先给 PO 手玩，再走下一步。PO 的反馈按 §2 的 10 条逐条记「像 / 不像」与原因，这是 H2 的判据。

**M0 已交付（2026-12-22）**：`test_basement_pack` 8 例、`test_basement_world` 12 例、`test_basement_entry` 8 例（含独立评审后补的两条竞态与跨维度用例）；同日代码评审后为 9、15、14 例（新增用例见 §10.2、§10.3），连同 `test_play_scene`（5）、`test_scene_structure`（4）、`test_hud_title`（7）定向回归全过；`npm run test:fast`、`npm run lint:gd` 全绿；`git diff --stat godot/mc_engine godot/packs/vanilla` 为空。

## 12. 风险与「需运行验证」清单

全部是静态阅读结论，实现时各写一条会失败的用例或做一次实机操作来确认。**M0 状态（2026-12-22，headless）**列在每行末尾；标「留给 PO 手玩」的几项需要真窗口或截图，headless 做不了。

| 编号 | 一句话 | 验证方法 | M0 状态 |
|---|---|---|---|
| R-1 | 两个生成器拆开后，模板不会被让出后的重跑盖掉；模板里的火把、地毯、床在生成后不脱落 | 生成包含大厅的区块，逐格比对布局；推进 40 刻再比对一次 | 已自动化通过（`test_world_layout_matches_spec` 末段） |
| R-2 | 新世界出生搜索落在 (8.5, 63, 8.5) | `start_world` 后断言 `Mc.game.player` 的 y ≈ 63 | 已自动化通过（`Mc.game._find_spawn` 返回 (8.5, 63, 8.5)；玩家随后被传送，所以直接查搜索函数） |
| R-3 | 地板保护对创造模式的瞬破生效 | 按住攻击对准 y=0 的基岩 60 刻，方块还在 | 已自动化通过（`test_creative_cannot_break_bedrock`） |
| R-4 | 5 秒自动保存、引擎 5 分钟自动保存、列卸载保存三者并存不打架 | 连续编辑 30 秒，存档 Signal 每次都发、无 `mc:save_failed` | 已自动化通过：连续编辑 30 秒落盘 4 次，`mc:save_failed` 零次；读回后改动都在 |
| R-5 | 楼梯 `facing` 的取值：上楼时脚先踩到矮的一半 | 走一遍北阶梯，不跳就能上去 | 已自动化通过：`facing` = 上行方向，与 Minecraft 一致；上行到 y=63、再从地面走回大厅 y=56 都通 |
| R-6 | 没有群系数据的世界里草色与天空色正常 | 截图对比 vanilla 平原 | 部分：地形生成器已把群系设成 `minecraft:plains`（用例断言 `get_biome`）；草色与天空色的实际观感留给 PO 手玩 |
| R-7 | 规则快表失效后的性能 | 包加载前后各跑一次 `test_frame_scheduler` / 开世界帧耗时；肉眼可感知就登记 | 机制已自动化（`test_rule_wrapper_disables_vanilla_fast_table`：包装层在位时 `_Rule._fast_on` 为假，卸包后为真）。临时计时代码实测单次 `Rule.value`：vanilla 单独 0.25–0.27 微秒，包装层在位 1.20–1.27 微秒（headless，本机）；因为 T2 白盒禁 `Time.get_ticks`，计时代码没有留成用例，要复现需在 `t2-allow.json` 登记。手感是否可感知留给 PO 手玩 |
| R-8 | 读档恢复的飞行态被两刻的规则窗口落回步行 | 飞行中存档退出，再进来：y 不随时间变化、落地 | 已自动化通过（`test_loaded_flight_state_falls_back_to_walking`） |
| R-9 | `world_started` 时传送到 (0.5, 56, 0.5) 后脚下有碰撞 | 传送后推进 10 刻，y 仍是 56 | 已自动化通过（推进 10 刻 y = 56.0） |
| R-10 | 重置的重载时长 | 实测秒数，回填 §7.3 | headless 实测 20–21 刻 ≈ 1.0 秒（视距 2、20 刻每秒，从调用重置到玩家重新站好）。回填 §7.3 |
| R-11 | `register_action` 登记的 `mc_<name>` 动作在卸包后是否残留 | 卸包后看 `InputMap.has_action("mc_basement_reset")` | 已自动化：残留。卸包后 `mc_basement_reset`、`mc_basement_home` 仍在 `InputMap` 里，`Mc.input._actions` 也仍列着，没有监听者所以无害；再次加载会把同一个按键事件再加一遍。用例把这个现状断言下来，引擎将来改了会报红 |
| R-12 | 关窗请求处理（`auto_accept_quit`）在 Godot 4.7.2 桌面导出下的行为 | 关窗口后重开，改动还在 | headless 已自动化：向根窗口广播 `NOTIFICATION_WM_CLOSE_REQUEST` 后世界以保存方式结束、槽 1001 有档、`auto_accept_quit` 复原、再进来改动还在。真窗口的关闭按钮是否把通知送到节点，留给 PO 手玩 |
| R-13 | 标题屏字体有没有「建造模式」四个字的字形 | 截图 | 已自动化通过：两套皮肤下按钮字体的 `has_char` 对四个字都为真 |
| R-14 | 合成鼠标移动把 `is_touch` 置假后的影响，以及补发空触摸能否恢复 | 触屏会话中注入视角后断言 `Mc.input.is_touch` 为真 | 未做（M1） |
| R-15 | 触屏放置楼梯等带 `facing` 方块的朝向 | 手指点一面墙的侧面放楼梯，看朝向 | 未做（M1） |
| R-16 | 合成双击跳跃能在触屏模式下翻转飞行 | 按飞行按钮后按住跳跃，y 上升 | 未做（M1） |
| R-17 | `is_touch` 的其它运行期消费者（`hud_screen.gd:341, 448`）在绕行层下的表现 | 触屏会话中开背包、开暂停页各一次 | 未做（M1） |
| R-18 | 模板里 y=61 的荧石与石砖混排后，天花板下方的亮度足以看清房间 | 截图；不够就加壁灯 | 已自动化：大厅 9 个采样点方块光 7–11（出生点 10、客厅 8、卧室 7、书房 10、厨房 11、四角 7–11），用例门槛 6。12 盏灯时客厅只有 3，所以加密到 35 盏 |
| R-19 | 加载遮罩收起时玩家已经在大厅，大厅周围也已就绪 | 新档与远档各进一次，逐帧采样遮罩可见性与玩家坐标 | 已自动化通过（修复前：新档暴露 1 帧，远档暴露 45 帧；远档收起时 5×5 区块只有 1 个就绪） |
| R-20 | 界面屏开着时 R 与 H 不生效；初始加载中按 R 不生效 | 开聊天屏后按 H、按 R；加载中按 R | 已自动化通过（修复前：聊天屏里按 H，玩家被传送；headless 下按 R，世界被重置；加载中按 R，世界开不出来） |
| R-21 | 自动保存按「停手后 5 秒、最长 30 秒」 | 两笔相隔 60 刻的改动；加速时钟下连续改动 | 已自动化通过 |
| R-22 | 带触屏的电脑上 M0 不露出触屏按钮 | 触屏皮肤下开世界，看动作栏 | 已自动化通过（修复前动作栏里有 `Act_basement_reset`、`Act_basement_home`） |

另外三条已知风险，不另设验证：Web 端关页丢尾（待修清单 A10）；创造模式下个别路径仍扣耐久（C6）；`teleport` 不等区块（A11，本 MOD 已绕开）。

## 13. 引擎缺口清单（初版）

试水撞上的缺口。每条都登记进 [engine-backlog](../mc-base/engine-backlog.md)，试水结束后由 PO 批量拍板。

| 编号 | 缺口 | 证据 | 对试水的影响 | 试水期绕法 | 建议方案 |
|---|---|---|---|---|---|
| CAP-42 | 瞄准点不能覆盖：放与挖的射线永远从眼睛沿视线发出 | `public/mc_player.gd:1080-1090`（`look_target`）、`:1518`（每刻重算）、`public/mc_input.gd` 不公开触点 | 触屏「点哪放哪」做不了；带属性的方块在触屏上放不了 | 启动壳接管触屏世界输入（§9） | 加一个钩子或公开方法，让第三层给定一条射线去放置 / 破坏，走引擎完整的放置检查与结算 |
| CAP-43 | 没有公开的飞行开关；触屏没有飞行入口 | `_flying` 私有；`public/mc_player.gd:306, 433-450`；`touch_controls.gd:84-87` 只写按住态 | 触屏飞不起来；「进场步行」要靠规则窗口绕 | 合成双击跳跃（§9.8）；两刻规则窗口（§7.1） | 公开 `set_flying` 一类的入口，或让触屏跳跃钮能产生一次性脉冲 |
| CAP-44 | 出生点不能由第三层设置 | `_set_spawn_point` 私有（`public/mc_world.gd:1244-1245`）；新世界出生搜索只认高度图 ≥ 63 的列（`public/mc_game.gd:180-197`） | 草地必须放在 y=62；每次进场靠传送 | `world_started` 后传送 | 公开设置出生点（含重生点）的入口，或让 `start_world` 接受出生坐标 |
| CAP-45 | 没有世界边界 | 全引擎无相关 API | 孩子能一直往外走；掉出世界没有兜底 | 超平坦世界 + 掉出保护（§6.5） | 公开世界边界（可视墙 + 不可编辑带），或按 MOD 声明的固定区域限流式加载 |
| CAP-46 | 快捷栏写死 9 格；创造目录不能裁剪 | `internal/hud_layout.gd:12`（`_SLOT_N := 9`）、`public/mc_player.gd:1480`（`_HOTBAR_N := 9`）；目录 = 标签 `mc:all_items`（`internal/hud/hud_creative.gd:6, 53-57`） | 「一眼拿到全部方块」只做到 9 格 | 预填 9 格 | 快捷栏格数走规则键；目录支持包自定分组或标签过滤 |
| CAP-47 | 新方块的贴图要走离线烘焙的图集，MOD 加不了自己的方块外观 | 方块贴图读材质 meta `atlas_map`（`internal/streamer.gd:951-954`），vanilla 指向离线烘焙的 `textures/atlas/block_atlas.png`（`packs/vanilla/vanilla_pack.gd:348-362`）；原版彩色方块很少（羊毛只有白、黄） | 大厅与调色板配色受限 | 只用现有原版方块 | 给包一条「自带小图集 / 单张贴图」的通道 |
| CAP-48 | 标题屏的存档列表不能按 MOD 过滤或标注 | `McSave.list()` 列出全部 `slot*`（`public/mc_save.gd:99-128`）；`label` 没有任何写入点（`:126`） | 槽 1001 混在原版世界的列表里，显示成「1001  <时刻>」 | 无 | 列表项带来源包与显示名，由皮肤决定显不显示 |
| CAP-49 | 没有公开的「玩家破坏 / 玩家放置」入口 | 破坏与放置绑在每刻的中心准星流程里（`public/mc_player.gd:1498-1544`）；创造破坏靠内部 meta `player_break_creative` 豁免掉落（`:1781-1785`、`internal/break_settlement.gd:10, 53-60`） | 从外面直接 `edit` 会按生存结算掉落与耐久 | 两个钩子包装层（§9.6） | 与 CAP-42 同一个入口：给定射线，由引擎按玩家身份结算 |
| CAP-50 | 链式覆盖 `rule` 会让 vanilla 的规则快表失效，且是全程的 | `public/mc_hooks.gd:149-161`、`internal/rule_defaults.gd:494-506`、`packs/vanilla/vanilla_pack.gd:113` | 包加载后每一次读规则多两跳；M0 实测单次读取 0.25–0.27 微秒 → 1.20–1.27 微秒（headless，本机，见 R-7） | 包延迟到进建造模式时才加载 | 允许包装层登记自己的合并快表；或提供只覆盖少数键的轻量接口 |
| （已有）A10 / CAP-02 | 关窗不保存 | 待修清单原条目 | 桌面关窗丢最后一段进度 | 壳里自己处理关窗请求（§7.5） | — |
| CAP-51（2026-12-22 已登记） | `can_spawn` 钩子管不住内容包的直接生成：vanilla 的流浪商人不问钩子，开世界后第一个 10 刻边界就 `Mc.entities.spawn` | `packs/vanilla/vanilla_pack.gd:83`（`_trader_next` 初值 0）、`:1371-1406`（`_trader_clock`）；对照 `internal/spawn_engine.gd:66, 172, 249, 376` 四个都问钩子的咨询点 | 第三层关不掉生物：进场 270 刻内大厅里出现一只流浪商人 | 订阅 `entity_spawned`，会话期对生物类实体 `despawn(false)`（§6.2） | vanilla 的生物生成都经 `can_spawn`，或引擎提供统一的「实体生成前否决」钩子 |
| CAP-52（2026-12-22 已登记） | `Mc.packs.unload` 不摘 `register_action` 登记的 `InputMap` 动作 | `public/mc_input.gd:69-78`；`public/mc_packs.gd:126-127` 的登记表不含输入 | 卸包后 `mc_basement_*` 残留，再加载会重复加同一个按键事件；无害但不干净（R-11） | 无 | 卸包时按归属摘动作与 `_touch_meta` |
| CAP-53（2026-12-22 已登记） | 没有公开的「屏幕栈是否为空 / 输入是否被挡」查询；输入信号 `Mc.input.action_pressed` 在界面屏开着时照发 | `public/mc_input.gd:360-365`；`public/mc_hud.gd:101-143, 496-498` | 内容包订阅输入信号就会在聊天屏里响应按键（M0 实测：打字打到 H 被传送回家）；按键守卫只能靠鼠标捕获这个副作用 | 启动壳订阅引擎内部事件 `mc:hud_screens` 记栈深 | 公开只读的输入阻断状态 |
| A14 / A15（2026-12-22 已登记） | 开局被 `end_world` 打断后不取消；世界结束后重试的 `ready_at` 留下没人解的等待 | `public/mc_game.gd:82-146, 261-285`；`public/mc_world.gd:1113-1123, 1257, 1321-1325` | 加载中按 R 会把开局搅坏；回家途中世界结束会漏一条协程 | 加载期间保持忙碌标志；等待失败后让一拍再查会话 | 见清单 |
| A16（2026-12-22 已登记） | 整存每次重写全部已改动列，在主线程上同步执行，约每列 2–3 ms | `public/mc_save.gd:324-334` | 改动列数上百后每次保存是一次停顿 | 保存挪到停手之后，并设 30 秒上限 | 只写 `save_dirty` 的列，或者移出主线程 |
| CAP-50 补记 | 链式覆盖 `can_spawn` 同样让刷怪引擎的 vanilla 快路径不启用 | `public/mc_hooks.gd:174-178` | 进过建造模式之后，原版世界的刷怪刻走慢路径，影响未实测 | 无 | 同 CAP-50 |

## 14. 文档与代码不一致

核对中发现的出入，只登记不在试水里改（engine-backlog 新增 §9）。

| 编号 | 文档怎么说 | 代码实际 | 建议改哪边 |
|---|---|---|---|
| DOC-1 | API §3.10（`engine-api-v0.1.md:232`）、§3.11（`:258`）、§4.4（`:367`）：卸包时钩子自动撤回、订阅自动 `off_all`，「不需要写任何清理代码」。同一文档 §3.12（`:289`）却写着实测口径：由包 `_teardown` 自己清 | `Mc.packs.unload` 只回滚八张登记表（`public/mc_packs.gd:77-91, 126-127`），钩子与事件订阅不自动摘 | 把 §3.10、§3.11、§4.4 改成 §3.12 的口径 |
| DOC-2 | API §3.3（`:137`）、§3.4（`:156`）：`teleport` 内部 `await ready_at`，期间免物理 | 立即落位（`public/mc_player.gd:1234-1241`、`public/mc_entity.gd:1521-1527`）；待修清单 A11 已记 | 改文档 |
| DOC-3 | API §8（`:424`）：PO 拍板 P-16「3 槽 + 导出 zip」 | 槽数无上限，`next_free_slot()` 从 1 递增（`internal/save_archive.gd:24-28`） | 由 PO 确认槽位口径后改一边 |
| DOC-4 | API §0（`:10`）：行为成员「M ≤ 180，已用 180」；标题「v0.1.37」（`:1`） | 登记表与 §9 各行都是 M 195（如 `:468`）；状态行是 v0.1.38（`:3`） | 改文档 |
| DOC-5 | API §6 T9 行（`:405`）：HUD 零帧回调「例外 hud_screen」 | 例外表为空（`test/mc-engine/module-structure.test.js:20`） | 改文档 |
| DOC-6 | API §3.9（`:211`）：`register_action`「仅 _setup 期」 | 没有强制（`public/mc_input.gd:69-78`） | 二选一：代码加窗口检查，或文档去掉「仅」 |
| DOC-7 | API §3.10（`:244`）与 `EVENTS` 名表（`public/mc_events.gd:12`）列了 `tick` 事件，「与 `Mc.clock` 同源」 | 全引擎没有 `Mc.events.emit(&"tick", …)`；时钟只发自己的信号并桥接 `phase_changed`（`public/mc_clock.gd:93, 134-136`） | 补上 emit，或从名表与文档里删掉 |
| DOC-8 | 路线图「最终基线指标」（`engine-completeness-roadmap.md:71`）：方块 90、物品 99、`test:fast` 78 项 | 现网方块 236、物品 356、`test:fast` 93 项 | 该行是 M1 收口时的快照，加一句「历史口径」 |
| DOC-9 | API §3.11（272 行）`can_edit` 行：举例「儿童包：禁放 TNT、禁拆家」 | 只是举例，代码不强制；PO 于 2026-12-22 裁定建造模式不拦截 TNT、岩浆桶、打火石 | 删去这个举例（清单 DOC-9） |
