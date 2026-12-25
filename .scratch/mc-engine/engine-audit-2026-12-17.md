# MC 引擎层全面核查（Godot 版 · 2026-12-17）

> 对象：Godot 版引擎 `godot/mc_engine/`（2a McEngine），以及原版包里暴露出来的引擎能力缺口。仓库根下的旧网页版（`js/` `css/` `index.html` `server.js`）不在范围内，一行未读。
> 基线：分支 `feat/godot-reset`，HEAD `045a21c3`，核查时工作树干净。
> 方法：先收文档里登记过的「留待 / 旁支 / 已知限制」（决策日志、m1-report、audio-system、engine-api），再按 6 个域做只读代码审计，登记项逐条回代码核对现状。全部是静态阅读结论，除 §1 的门禁外没有实跑复现。
> 路径缩写：`public/` = `godot/mc_engine/public/`，`internal/` = `godot/mc_engine/internal/`，`packs/` = `godot/packs/vanilla/`，「日志 N 行」= `docs/godot-reset/decisions-log.md`。
> 证据等级：★ 已核（本人读到所引代码行，路径成立）· ○ 代理核（子代理读代码得出，我抽核了同域其它条目但没逐条复核）· △ 推测（触发条件靠推断，需实跑）。

## 0. 一页结论

最该先处理的六件事。

丢进度或卡死（对孩子手里的存档最危险）：

1. **存档不可靠**（A3 + A8，★）：写盘是原地截断重写、meta 先于列文件、失败只打日志；meta 损坏时点「进入」会被当成新世界并覆盖旧档。一次断电或崩溃在存档途中，就可能丢整个世界。
2. **读档后视距外的持久实体，下次保存时消失**（A1，★）：读档时未加载区块里的实体进 `_pending`，而保存只写 `_list`。村子 NPC、留在远处的宠物和掉落物，隔一次「读档再存档」就没了。
3. **在下界 / 末地没床死亡，会在本层按主世界出生坐标重生**（A2，★）：落点在岩里或虚空里，死了再重生回原地，循环。
4. **死亡后尸体把经验球立刻吸回、0.5 秒后吸回全部掉落物**（C1，★）：死亡惩罚形同虚设。

核心玩法失效：

5. **80 格外的敌对怪被冻结后永不消失**（D1，★）：远距消失线（128 格）比模拟范围（80 格）还远，永远够不着。刷怪环是 24–128 格，按面积粗算约六成新怪一出生就是冻结状态，却照算进 70 只的上限，远处的怪越积越多，挤占近处的刷怪名额。
6. **末影龙打死下一刻满血重生并补满水晶**（D2，★）：没有「已击败」的持久标志。

另有三条贯穿性的结构问题：引擎里写死了 25 处原版 id 且没有门禁（§5）；没有通用的计划刻队列，时钟、流体、红石三套各管各的且都不进存档（§5）；文档里登记的「留待」共 30 多条仍然有效（§2）。

## 1. 门禁现状

| 项 | 结果 |
|---|---|
| `npm run test:fast` | 88 / 88 通过 |
| `npm run lint:gd` | 0 错误 |
| `npm run test:engine`（含全量 GUT） | 77 / 77 通过，0 失败，退出码 0；全量 GUT 约 496 秒，一次通过。日志里 4 条负载敏感用例本轮都没有复现 |
| 测试调度的提示 | `WARN 未知权重 3 项`：`test_tree_fall_visual` / `test_tree_fell_plants` / `test_tree_fell_species` 没有登记基准耗时，按缺省权重分桶（小问题，登记进 `BASELINE_SEC` 即可） |
| 跑完之后 | `git status` 仍为干净，测试没有改动任何被跟踪的文件 |

门禁全绿说明的是「已写出来的用例都过」，与 §3 的缺陷不矛盾：那些路径大多没有用例（见 §7）。

## 2. 登记过、仍未修的项（逐条回代码核对）

| # | 登记项 | 登记位置 | 现状与证据 | 等级 |
|---|---|---|---|---|
| R1 | 远处方块发黑：已提交网格的烘焙光照与当前光照不一致 | 日志 545 行旁支② | 未修。根因已定位：网格化只要求四邻「已生成」，边界光直接读邻列天光；调度器按环距从小到大跑，内环网格恒早于外环预光照，烘到的是只有直射天光的值；预光照完成后只推自己这一列，已提交的邻列不重推（`internal/streamer.gd:262-272, 308-312`；`internal/frame_scheduler.gd:114-119`） | ★ 关键两处 / ○ 其余 |
| R2 | 上半截竹子 / 仙人掌被判「无支撑」，邻格一变就脱落 | 日志 502 行 | 未修，影响比登记的大。`anchored_state` 只认 `full` / `path`（及上半砖、上半楼梯）当支撑，没有「同种可叠放」口径（`internal/block_updates.gd:117-132`）；竹子随机刻生长本身就是一次邻居更新，所以长一节就可能把上面整列震掉 | ★ |
| R3 | `generation` 原因的编辑不置 `modified`、不更新高度图 | 日志 463 行① | 未修。`public/mc_world.gd:295-305`。寻路已绕开，但活塞推入正好用了这条路径，见 E2 / E3 | ★ |
| R4 | `_on_touch_gui` 接到 `gui_input` 时缺一个参数 | 日志 545 行旁支④ | 未修。`internal/hud/hud_screen.gd:224-228` 仍把同一个 bind 回调接到两个信号上，行号从 221 漂到 224 | ★ |
| R5 | 传送门只认玩家脚 / 头；回程门找不到就按 4×5 新建 | 日志 442 行⑦ | 未修。`internal/portal_runtime.gd:149-157, 381-406` | ○ |
| R6 | 袭击进度不进存档；队长无旗帜；HUD 袭击条没接波次表 | 日志 442 行⑤、465 行 | 未修。`internal/raid_runtime.gd:9`；`public/mc_world.gd:199-208` 的片段表里没有 raid | ○ |
| R7 | 红石计时器与电路延迟不进存档 | 日志 442 行⑥ | 未修。`internal/redstone_runtime.gd:30, 564-570`。补：侦测器在脉冲中存档，读档后会停在「已输出」直到输入再变（`:366-367`） | ○ |
| R8 | 红石不驱动门 / 活板门 / 栅栏门 / TNT / 音符盒 | 日志 442 行⑥ | 未修。根因是引擎能力缺口：求值器全在 internal，包读不到充能状态（`public/` 下搜 `powered` 只命中 `mc_world.gd` 的私有 `_redstone`） | ○ |
| R9 | 栅栏门开关未做 | 日志 405 行⑤ | 未修。`packs/m3_behaviors.gd:54-58` 只有门与活板门两个分支 | ○ |
| R10 | 门没有铰链侧 | 日志 422 行② | 未修。全仓 `hinge` 零命中 | ○ |
| R11 | 骨粉仍由包按 +1 龄推进 | 日志 422 行③ | 未修。`internal/farming_bed.gd:101` 的 2–5 步进只有测试在调 | ○ |
| R12 | HUD 不画吸收之心 | 日志 422 行④ | 未修。`internal/hud/hud_health.gd:28-35` 只读 `health` | ○ |
| R13 | 力量 / 虚弱留在包里 | 日志 414 行 | 部分。玩家侧已进引擎（`public/mc_player.gd:1100`），怪物侧仍是 `packs/goals/rule_util.gd:67` 逐个攻击点手写 | ○ |
| R14 | 鞘翅无展开姿态；烟花只有推进一种用途；末影水晶物品无使用方式；凋灵骷髅头生存无来源 | 日志 442 行①④ | 未修。`public/mc_player.gd:440-447, 461-473` | ○ |
| R15 | 开门只开 `oak_door`；实体不会随手关门；2D 寻路的危险只看四邻 | 日志 465 行③ | 未修。`internal/door_opener.gd` | ○ |
| R16 | 聊天历史不进存档、无自动补全 | 日志 465 行② | 未修。`internal/chat_history.gd:5-6` 是静态表；`internal/hud/hud_chat.gd:55-65` 只处理上下键 | ○ |
| R17 | 副手槽不能换手；效果徽章无结束闪烁；触屏皮肤不列效果名字与时长 | 日志 465 行① | 部分。物品栏屏内副手槽可拖入，但没有换手动作（`public/mc_player.gd:1426-1427` 的动作表里没有）；`internal/hud/hud_effects.gd:137` | ○ |
| R18 | 村民交易屏没有等级进度 | 日志 465 行① | 未修。`internal/hud/hud_trade.gd:103-107` 只在标题写 `Lv` | ○ |
| R19 | 群系混合按区段取平均，边界是台阶 | 日志 385 行③ | 未修。`internal/streamer.gd:579`；`internal/biome_blend.gd:6` 有逐位置采样但只被区段中心调用 | ○ |
| R20 | 进程收尾以 0xC0000005 退出，原因未定位 | 日志 545 行旁支③、556 行 | 未修、未定位。候选（推测）：`internal/frame_scheduler.gd:77` 的静态实例不清、三处静态钩子表持有 Callable、`internal/chunk_view.gd:19-24` 的静态材质 | ○ |
| R21 | 入口加载阶段约 24 ms 的生成 job 峰值 | 日志 556 行 | 未修。`internal/frame_scheduler.gd:82-85` loading 档切片为 0 | ○ |
| R22 | 音频：变体共用原型音；响度未逐文件归一；未经人耳试听；`calm` 未接导演；`ambience.village` 与 `entity.generic.splash` 无触发器 | audio-system.md 154–162 行 | 全部未修。`packs/sounds/sounds.json`；`packs/music_director.gd:11-18` | ○ |
| R23 | Boss 没有专属音效 | 日志 442 行④ | 未修。受击、死亡走通用音，不是无声 | ○ |
| R24 | 只有中文翻译表 | 日志 364 行 | 未修。`packs/lang/` 仅 `zh_cn.po` | ○ |
| R25 | 沙漠神殿与废弃矿井仍是盒清单；村庄只在平原生成；拼图深度未对照原版 | 日志 405 行①②③ | 未修。引擎没有拼图装配器，装配在 `packs/gen/structure_planner.gd:425-436` | ○ |
| R26 | 卸包时「def 缺失冻结」未实装 | engine-api 293 / 399 行 | 部分。读档冻结已有（`public/mc_entities.gd:87-97, 519-522`）；卸包仍直接 despawn（`:138-140`）；「指向已卸载包的计划刻被取消」没有归属机制（`public/mc_clock.gd:49-66`） | ○ |
| R27 | 负载敏感用例（`test_held_item::test_swing`、`test_day_one_loop::test_10_drown`、`test_w2_land_mobs::test_panda_gene_and_retaliation`、`test_play_scene::test_play_scene_smoke_six`） | 日志 385 行④、545 行旁支① | 未加固，仍是既有的间歇性失败项。本轮全量一次通过，没有复现（§1） | — |
| R28 | `import-vanilla --verify` 报 `raw/textures/entity/chest` 数量漂移（磁盘 7 张、清单 10 张） | 日志 422 行⑤ | 本次没有核对 | — |
| R29 | 末影龙：栖停是悬停在圆心上方；没有龙息、碰撞推击、阶段性落地；出口门固定在落点 | 日志 442 行② | 未修。`internal/boss_runtime.gd:216, 225-233, 347` | ○ |
| R30 | 末影水晶死亡不产生爆炸；凋灵头颅只直线飞行、没有蓝色头颅、不破坏方块 | 日志 442 行③ | 未修。`internal/boss_runtime.gd:357-373, 313-318`；`public/mc_entity.gd:1065-1067` | ○ |
| R31 | 非玩家实体不穿梭传送门 | 日志 442 行⑦ | 未修。`public/mc_entity.gd` 全文没有传送门检测；`internal/portal_runtime.gd:237-269` 只收玩家 | ○ |
| R32 | 实体入档规则 | 日志 340 行 | 部分。regen 门控在；但存档时 `leashed_to`（存的是玩家对象）与 `rider` 被丢弃，读档后重连的分支永远走不到（`public/mc_entities.gd:68-71, 431-451`） | ○ |
| R33 | Molang 动画保真：文档记「跳过率 26.5%」 | m1-report 79 行、`docs/mc-base/facts/molang-census.md` | 与现状不符：烘焙清单实测 1146 条轨里跳过 791 条（69%）。不支持的主要是 `pre_animation` 变量与未登记的 query（690 轨）、结构成员、复合表达式；另有名字大小写不归一，`Math.sin / cos` 14 轨被跳过 | ○ |

### 登记过、其实已经修了（文档过期）

| 登记项 | 登记位置 | 实际情况 |
|---|---|---|
| 树叶按不透明立方体网格化 | 日志 385 行② | 大部分已修：7 种树叶叶间不剔面（`godot/tools/bake-vanilla-blocks.mjs:281-284`、`internal/chunk_mesher.gd:257`）。残留：树叶仍被算作 AO 遮挡格（`:52`）；玻璃不在该集合里，相邻面被剔，玻璃后会露出空洞 |
| 红石灯没有电力模拟 | 日志 422 行① | 已修。`internal/redstone_runtime.gd:360-361` |
| T8 别名式 seam 盲区 4 处 | m1-report 68 行 | 已修。`test/mc-engine/t8-internal-seam.test.js:54-88`；engine-api 400 行的文案过期 |
| G3 静态检查未实装 | m1-report 68 行 | gdlint 已落地，热循环类型化未做 |
| M1 的 A1–A8 机械比对器 `day_one_compare.gd` | m1-report 70 行⑨ | 仍未落，仓库里不存在这个文件 |
| 生物体检报告「剩余 13 项边界」 | mob-audit-report 480–484 行 | 多数已过期：村民、猫、拴绳、水桶、雷击转化、海龟蛋、竹、蜂巢已在 W6–W9 落地（同文 §10.1）。仍是引擎缺口的只有「实体乘实体」与「跨物种繁殖」 |
| Breed / Climb / RestrictSun 三个 goal 是 stub | engine-modules.md 1624 / 1641 / 1901 行 | 已修，文档过期：`packs/goals/breed.gd:49-120`、`climb.gd:11-24`、`restrict_sun.gd:57-72` |

## 3. 新发现的缺陷

严重度口径：P1 丢档或卡死；P2 玩法明显不对或可感知；P3 边角、低概率、体验细节。

### P1

| ID | 现象 | 根因与证据 | 等级 |
|---|---|---|---|
| A3 | 存档不是原子写入；中断会留下「新 meta + 旧列」；写失败只打日志，界面与调用方都不知道 | `internal/save_format.gd:47-53` 原地截断写，没有临时文件加重命名；`public/mc_save.gd:313-328` meta 先写、列后写；`public/mc_game.gd:246-247` `end_world(true)` 不看结果照常拆世界；卸载落盘失败仍把列丢掉（`mc_save.gd:250-255`） | ★ |
| A8 | meta 损坏或版本不支持时，点「进入」会直接开一个新世界，下次自动保存覆盖旧档 | `public/mc_game.gd:85-91` 只看文件在不在，`load()` 的返回值没人读；`public/mc_save.gd:38-42` 返回 false 后流程照常往下走 | ★ |
| A1 | 读档后视距外的持久实体与掉落物，下次保存时消失 | `public/mc_entities.gd:114-120` 未加载列的实体进 `_pending`；`:395-405` `_save_list()` 只写 `_list` 与冻结表。典型路径：把驯服的宠物留在远处 → 存档退出 → 读档继续在远处玩 → 再存档 | ★ |
| A2 | 在下界 / 末地没有床就死亡，重生点仍是主世界出生坐标，但人在当前层 | `public/mc_world.gd:790-793` 首次进层不重置出生点；`internal/farming_bed.gd:132-140` 直接返回它；`public/mc_player.gd:1264-1271` 重生不切层 | ★ |
| C1 | 死亡后未点重生期间，经验球当刻被吸回，掉落物 10 刻后被吸回 | `public/mc_player.gd:948-978` 死亡时清 `_eat_left` 等但不清拾取；`public/mc_entity.gd:1231-1257` 拾取只认 `Mc.game.player` 的位置，不看玩家 `_dead`；经验球拾取延迟为 0（`:222`） | ★ |
| D1 | 80 格外的敌对怪被冻结后永不消失；冻结的怪照算进刷怪上限，远处的怪越积越多，挤占近处的刷怪名额 | `public/mc_entity.gd:330-332` 冻结时在 `_tick_mob()` 之前就返回，而 `_tick_despawn()` 只在 `_tick_mob()` 里调（`:1538-1539`）；规则 `entity_tick_range` 80 小于 `despawn_far_dist` 128（`packs/rules/rules.json:133, 309`），远距消失永远够不着；刷怪环 24–128 格（`:112-113`）；计数在生成时加（`public/mc_entities.gd:166`） | ★ |
| D2 | 末影龙被打死后下一刻满血重生，并补满 10 颗水晶 | `internal/boss_runtime.gd:81` 每刻调 `_ensure_dragon`，`:414-422` 只看「当前没有龙」与进层刻数；`:338-351` 死亡时只建出口门、记统计，没有「已击败」的持久标志 | ★ |

### P2

| ID | 现象 | 根因与证据 | 等级 |
|---|---|---|---|
| A4 | 列卸载时重写的列文件不带内嵌实体，meta 没同步；崩溃窗口内实体丢 | `public/mc_save.gd:252` 卸载走 `encode(col)`，整存走 `encode(col, col_ents)`（`:323`） | ★ |
| A7 | 包暂时缺失或被卸载后，它的存档片段被永久抹掉 | `public/mc_save.gd:78-88` 读档跳过未注册片段，`:295-299` 保存只重建已注册的 | ★ |
| A9 | 同一进程里开新世界，继承上一局的时刻（可能一开就是夜晚）；上一局没跑完的排程会在下一局触发 | `public/mc_clock.gd:87-94` 只增不减，`tick_count` 唯一赋值点在 `public/mc_save.gd:76`；`_scheduled` 全仓没有 clear | ★ |
| A10 | 关窗口不存档，丢掉上次自动保存（间隔 6000 刻 = 5 分钟）之后的进度 | `godot/app/play.gd:87-95` 退出只调 `end_world(false)`；引擎与 app 都没有关窗请求的处理 | ★ |
| A5 | 网格线程池满时，调度器在同一帧里反复重入同一个 job 直到让步条件成立，白耗主线程、拖慢同车道的其它作业 | `internal/frame_scheduler.gd:107-140` 续体被 `push_front` 后立即再取；`internal/streamer.gd:349-357` 每次重入都重做 `_mesh_request` 与 `_bump_ver`。与日志 554 行「下一帧重试」的说法不符 | ★ |
| E2 | 活塞把方块推进相邻区块后，目标列不算「已改动」，走远卸载或存读档后方块消失 | `internal/piston_engine.gd:134-139` 目标格是空气时用 `generation`；`public/mc_save.gd:250-257, 319-320` 未改动的列不写 | ★ |
| E3 | 被推的方块不发 `block_edited`、不触发邻居更新、不进光照队列（沙被推到空中不落）；跨区段时目标区段不重建网格 | 同上，`public/mc_world.gd:295-305` 对 `generation` 整段跳过。engine-api 236 行写的是 generation 也进事件 | ★（跨区段不重建为推断） |
| E4 | 玩家把沙 / 砾石放在空中不会下落，直到邻格有变化 | `public/mc_world.gd:543` 编辑只通知六邻，不通知自己；重力只挂在邻居更新钩子上（`packs/m3_behaviors.gd:30-48`） | ★ |
| E5 | 大批量破坏（TNT 一批超过约 170 格）后，后半批格子周围的火把、花草、沙收不到更新 | `internal/block_updates.gd:33-58` 队列满 1024 条直接丢弃且不补发 | ★ 机制 / △ 触发 |
| C2 | 骑乘中死亡再重生，被坐骑每帧吸回，且潜行下不了马 | `public/mc_player.gd:1289` 重生只置 `_vehicle = null`，不清坐骑的 `rider`；`public/mc_entity.gd:764-766` 坐骑每物理帧把骑手拉回 | ★ |
| C3 | 饥饿未满、手持食物时右键箱子 / 工作台 / 门，一律开始进食，无法交互 | `public/mc_player.gd:1508-1523` 不看瞄准目标就开吃；`:1449-1455` 进食进度把 `use` 吞掉 | ★ |
| C4 | 铁砧把两件满级合并会超出上限（锋利 5 + 5 → 6） | `internal/anvil_grindstone.gd:86-90` 钳过上限后又 +1，没再钳 | ★ |
| C5 | 萤石 / 红石可以对同一瓶药水无限重复投放：速度 III 以上、时长按倍数叠乘 | `internal/brewing_engine.gd:69-74, 95-102` 修饰不改 `data.potion`，`base: "*"` 恒再匹配 | ★ 关键段 / ○ 规则表 |
| C6 | 创造模式仍耗耐久：传送门点火（引擎）；打火石、锄地（包） | `public/mc_player.gd:1186-1204` `_hurt_stack` 没有模式判断，`:1669-1671` 调用它 | ★ |
| C7 | 主背包 36 格满时合成，产物凭空消失 | `internal/container_ops.gd:68-78` `room_for` 把盔甲、副手空位算作空间，`add` 只进前 36 格 | ○ |
| C8 | `keepInventory` 为真时物品保留，但经验等级照清 | `packs/vanilla_pack.gd:826` 钩子恒返回 `xp: 1.0` | ★ |
| C9 | 怪物打玩家没有击退（打怪物有） | `public/mc_player.gd:879-935` `damage()` 全程没有击退逻辑 | ★ |
| C10 | 摔落伤害被护甲值减免，并磨损全套护甲 | `internal/equipment_combat.gd:7` 绕过表里没有 `fall`，`:36-43` 照常走护甲公式 | ★ |
| C11 | 铁砧、附魔台以外的同帧竞态：拉弓中死亡，`keepInventory` 下重生即射出一箭 | `public/mc_player.gd:948-956, 1264-1293` 都不清 `_use_charge_ticks` | ★ 条件性 |
| A11 | `/tp` 到未加载区块：无碰撞下坠直至虚空伤害（与日志 552 行重生窒息同根因，那条只修了重生一条路） | `internal/command_engine.gd:176` 裸 `teleport`；传送门穿梭同样没有等待保护（`internal/portal_runtime.gd:259-267`） | ○ |
| B1 | 某区块重载后挖放不再更新光照 | 光照 job 在列已卸载时返回，只清一张表不清另一张，重试一次即丢弃（`internal/streamer.gd:750-760`；`public/mc_world.gd:1136-1147`） | ○ |
| B2 | 高视距下部分区段群系着色回退默认色 | 查找表 4096 槽，写满时静默失败（`internal/chunk_view.gd:11, 97-99, 233`） | ○ 机制 / △ 触发 |
| B3 | 含半砖 / 楼梯 / 墙的区段每次编辑都在主线程同步重建 | 有 custom 方块即禁用异步；逐格重查面贴图、每盒每面取两次光、不剔邻面（`internal/streamer.gd:321`；`internal/custom_mesher.gd:206-213`） | ○ |
| F1 | 拿走合成或砂轮的产出后同一帧关屏，材料全退、产出到手 | 延迟结算没在 `unbind` 兜底（`internal/hud/hud_screen.gd:131-143`；`internal/hud/hud_crafting.gd:77-80`；`internal/hud/hud_grindstone.gd:89-103`）。铁砧已兜底 | ○ |
| F2 | 触屏沿快捷栏横滑 1.5 格以上即整组丢弃并冲刺半秒 | `internal/hud/hud_hotbar.gd:66-76` 拿槽的局部坐标去比快捷栏矩形，判据恒假，只剩距离条件 | ○ |
| F3 | 删除存档没有二次确认 | `internal/hud/hud_title.gd:129-135` | ○ |
| F4 | 触屏长按提示与拆半取不到格子 | `internal/hud/hud_screen.gd:573-574, 529-535` 把控件局部坐标当全局坐标用 | ○ |
| D4 | 龙死在虚空上方时不生成出口门，无法离开末地 | `internal/boss_runtime.gd:394-398, 474-485` 找不到地面直接返回 | ○ |
| D5 | 拴绳关系读档即丢（拴绳也不退）；骑乘关系不入档 | `public/mc_entities.gd:431-451, 453-478` 存档时对象一律写 null | ○ |
| D6 | 生物不会自动上半砖 / 楼梯，会卡住（玩家会） | `public/mc_entity.gd:758-763` 裸 `move_and_slide()`；玩家侧有台阶处理（`public/mc_player.gd:775-797`） | ○ |
| D7 | 袭击刷怪绕过 `can_spawn` 钩子，落点不校验，可能刷在山体里或空中 | `internal/villager_raid.gd:168, 174-177`；`public/mc_entities.gd:146` | ○ |
| D8 | 箭矢的射线不排除射手自己；朝下或贴脸射时有自伤风险 | `public/mc_entities.gd:180`；`public/mc_entity.gd:1001-1008` | △ |

### P3

| ID | 现象 | 证据 | 等级 |
|---|---|---|---|
| A6 | 每次自动保存全量重编码已改动列；读档后视距外列以每帧 4 个逐个回写 | `save_dirty` 只写不读（`public/mc_world.gd:297`；`public/mc_save.gd:255, 326`） | ○ |
| A12 | 流式杂项：编辑车道没有份额上限可饿死流式车道；取消在途生成后列滞留在加载中；`_mesh_ver` 只增不清；回程门按字符串比较取最新 ZIP | `internal/frame_scheduler.gd:103-112`；`internal/streamer.gd:125-134, 187-191, 861-862`；`public/mc_save.gd:175` | ○ / △ |
| A13 | 卸包不查反向依赖；结构生成登记表没有维度键；区段解压失败静默置空气；失效订阅不自动清理 | `public/mc_packs.gd:77-91`；`internal/structure_engine.gd:17-19, 201-209`；`internal/chunk_codec.gd:65-73`；`public/mc_events.gd:85-97` | ○ |
| E6 | 引擎里的发射器行为写死原版 id，不可扩展 | `internal/automation_rails.gd:7-15, 174-184` | ★ |
| E8 | 粘性活塞回拉带数据的方块，数据在结算时被清 | `public/mc_world.gd:541-542`；`internal/redstone_runtime.gd:511-512` | ○ |
| E9 | 同一次爆炸炸掉门或床的两半，可能掉两件 | `public/mc_world.gd:512-516, 576-577` | ○ |
| E10 | 漏斗每个周期推 1 件又抽 1 件（原版只转 1 件） | `internal/automation_rails.gd:36-37` | ○ |
| E11 | 粘性活塞 1 刻脉冲照样回拉，不吐块 | `internal/redstone_runtime.gd:512`；`internal/piston_engine.gd:104-105` | ○ |
| E12 | 活动件超过 64 个后漏斗、压力板降频；脏队列满后新唤醒直接丢 | `internal/redstone_runtime.gd:17, 66, 639-656` | ○ |
| E13 | 区段调色板满 256 态后，新状态静默写成空气，`edit` 仍返回成功 | `internal/section.gd:53-55` | ○ |
| E14 | 无掉落的方块（玻璃、错工具）不耗耐久与疲劳 | `internal/break_settlement.gd:66-67` | ○ |
| B4 | 树叶 / 水柱顶上再放一个不透明方块，下方逐格变暗 | `internal/light_engine.gd:1375` 对 `:147` | ○ |
| B5 | custom 盒体 −X 面贴图旋转 180° | `internal/custom_mesher.gd:25-26` 对 `internal/chunk_mesher.gd:12-13` | ○ |
| B6 | 雷暴时地面变暗，天空穹顶与云不变 | `internal/sky_rig.gd:77`；`public/mc_world.gd:313` | ○ |
| B7 | `VERTEX_CONTRACT.md` 与代码漂移（边界未加载的填充值、片元光、动画组） | `public/VERTEX_CONTRACT.md:38, 51, 56` | ○ |
| B8 | 粒子每物理帧全量遍历 512 槽；换包后破坏粒子颜色缓存不失效；粒子不受光照 | `internal/particle_engine.gd:109-111, 208-213` | ○ |
| B9 | 树下、屋内看不到外面的雨 | `internal/weather.gd:130, 217-227` | ○ |
| C12 | 弓在引擎里写死 `minecraft:arrows` 与 `minecraft:arrow` | `public/mc_player.gd:1607, 1632` | ★ |
| C13 | 包里声明了 `fallDamage` / `drowningDamage` / `fireDamage`，设了无效；引擎读的 `doFireTick` 包里没声明 | `packs/rules/rules.json:543-560`；`internal/weather.gd:290` 是唯一读点 | ○ |
| C14 | 玩家存档缺：骑乘、拉弓进度、进食进度、无敌帧、上次攻击刻、视角模式、死亡次数 | `public/mc_player.gd:1306-1330` | ○ |
| F5 | 点遮罩关屏的那次按下会朝准星攻击或挖一下 | `internal/hud/hud_screen.gd:441-449`；`public/mc_hud.gd:236-244` | ○ |
| F6 | 运行期换皮后，方向键、跳跃、快捷栏热区消失，直到视口尺寸变化 | `public/mc_hud.gd:415-427`；`internal/hud/touch/touch_controls.gd:54-59, 150-155` | ○ |
| F7 | 开屏期间的滚轮累计不清，关屏后快捷栏跳选 | `public/mc_input.gd:120-123, 347-355` | ○ |
| F8 | 死亡时开着的容器屏，重生后仍开着 | `public/mc_hud.gd:61-65` | ○ |
| F9 | 引擎界面硬编码中文，绕过 TranslationServer；提示框不换行不贴边；改名框无长度上限 | `internal/hud/hud_screen.gd:269-297, 366-378`；`internal/hud/hud_trade.gd:6-17` | ○ |
| F10 | 交易次数是村民级单一计数，不是逐条报价 | `internal/villager_raid.gd:33-35, 59-60` | ○ |
| F11 | 失焦不自动暂停、不重捕鼠标；手柄零支持 | 全引擎无相关处理 | ○ |
| D9 | 幼体只缩模型不缩碰撞箱；生物血量与掉落物存活时间不入档（未加载区块里的掉落物永不过期，跨存档累积）；幼年期与繁殖冷却共用同一个计时 | `public/mc_entity.gd:1545-1550` 对 `:601-624`；`public/mc_entities.gd:412-416`；`internal/mount_breed.gd:80` | ○ |
| D10 | `arrow_stuck_ticks` 是死键；卡在墙里的箭，方块被挖后不落地也拾取不了；`ai_reaction_scale` 设 0 时 AI 决策永不执行且没有告警 | `internal/rule_defaults.gd:141`；`public/mc_entity.gd:986-991`；`internal/ai_tuning.gd:67-71` | ○ |
| D11 | 引擎里还有一批数值绕过规则表写死：袭击的经验 / 英雄时长、水晶爆发伤害 10、凋灵无敌 220 刻、载具按 id 是否含 `horse` / `boat` 判定、掉落物虚空余量 64 | `internal/villager_raid.gd:6-8, 197-198`；`internal/elytra_bosses.gd:5-7`；`internal/mount_breed.gd:129-133`；`public/mc_entity.gd:40` | ○ |

### 核对后不成立的

- 「触屏一次点按触发 2–3 次 use」：子代理的前提是点按脉冲每 3 个物理帧才减 1，但 `public/mc_input.gd:376` 的 `_touch_frame()` 在帧判断之外，每个物理帧都执行，脉冲只持续 2 个物理帧。按实际时序推演，一次点按只触发一次。未实跑，但静态上不成立，未列入缺陷。

## 4. 引擎未实现或半实现的能力

| 域 | 能力 | 现状 | 证据 |
|---|---|---|---|
| 存档 | 原子写、带成败位的保存事件、坏档拒开 | 缺失 | 见 A3 / A8 |
| 存档 | 关窗保存 | 缺失 | 见 A10 |
| 存档 | 通用计划刻队列 | 缺失。时钟、流体、红石三套互不相通，都不进存档；只有漏斗冷却存进了方块数据 | `public/mc_clock.gd:15`；`internal/fluid_engine.gd:17-22`；`internal/redstone_runtime.gd:30` |
| 维度 | 带维度的行为属性、事件载荷带层 | 缺失。`LayerDefs` 只读 5 个视觉 / 生成字段；包里按坐标键的状态会跨层撞在一起（熔炉） | `internal/layer_defs.gd:23-50`；`public/mc_world.gd:510` |
| 命令 | 选择器、目标、权限、命令方块 | 缺失，只有 12 条加 custom | `internal/command_engine.gd:60-85` |
| 方块 | 含水；可燃性；`requires_tool` / 工具等级（现靠包标签）；滑度；推动反应；按状态的硬度与发光 | 字段缺失，`variants` 全空 | `public/mc_block_def.gd:4-25` |
| 方块 | 对未加载的邻居补发更新 | 缺失，直接返回 | `internal/block_updates.gd:210-211` |
| 随机刻 | 火传播与熄灭、树叶衰减、冰雪融化、菌丝蔓延、降水成冰雪 | 没有机制落点。现有落点只有草、树苗、竹、海龟蛋、作物、耕地 | `internal/random_tick.gd:133, 157-166`；`packs/vanilla_pack.gd:153-157` |
| 流体 | 读档续流（队列只在内存）；岩浆分层；岩浆横向入水成石；悬空源格仍横向扩散 | 部分 | `internal/fluid_engine.gd:283-285, 397-407` |
| 红石 | 红石线形状语义（十字交叉不导通、斜坡连接）；火把烧毁；准连通性 | 缺失。六邻洪泛，振荡器永动 | `internal/redstone_engine.gd:295-310, 340`；`internal/redstone_runtime.gd:410-415` |
| 容器 | 双箱联动、潜影盒、矿车容器、发射器行为表 | 缺失。一格一箱，发射器行为写死 | `public/mc_world.gd:717-729`；`internal/automation_rails.gd:174-184` |
| 爆炸 | 「只伤实体」「起火」模式；水吸收射线；半径随威力 | 缺失。半径固定 8、步长 0.5，弹坑远大于原版 | `internal/explosion.gd:6, 10, 26` |
| 玩家 | 冒险模式、旁观模式 | 缺失，只有生存与创造 | `internal/command_engine.gd:94-100`；`public/mc_player.gd:227` |
| 玩家 | 换手（F）；自动跳跃 | 缺失 | `public/mc_player.gd:1426-1427` |
| 生存 | 食物效果（腐肉 / 河豚 / 蜘蛛眼中毒、金苹果）；饮用时长 | 缺失。`food` 只有饱和与营养两个值，17 个钩子里没有进食相关钩子 | `public/mc_item_def.gd:6`；`public/mc_player.gd:1530` |
| 战斗 | 弩、钓竿、重锤零行为；三叉戟只有近战；盾牌没有冷却与破盾 | 部分 | `packs/items/vanilla_items.json:1504`；`public/mc_player.gd:951, 1288` |
| 附魔 | 只有保护、摔落缓冲、力量、无限被读到；火焰、爆炸、弹射物保护、火矢、冲击、荆棘、水下呼吸无行为 | 部分 | `internal/equipment_combat.gd:27-29`；`public/mc_player.gd:1622-1630` |
| 死亡 | 死亡原因 | 缺失。`player_died` 只带玩家，死亡屏没有死因 | `public/mc_player.gd:954-955` |
| 物品 | 公开的「消耗手持物耐久」接口 | 缺失。包里有三份各自实现的耐久逻辑，行为不一致 | 见 C6 |
| 经验 | 经验球合并 | 缺失。合并只对掉落物生效，刷怪塔实体数会膨胀 | `public/mc_entity.gd:966-967` |
| 配方 | `crafting_special_*`、切石、锻造台、营火、高炉、烟熏炉；结果带 data；容器返还；燃料用标签 | 缺失。只有 4 类 | `public/mc_recipes.gd:21-24, 119`；`internal/hud/hud_crafting.gd:45, 85-93` |
| 渲染 | 水面 14/15 高度、坡面与流向；群系逐顶点插值；custom 几何的 AO / 邻面剔除 / 异步；区段棱角采样邻区段；手持方块六面贴图 | 缺失或部分 | `internal/chunk_mesher.gd:219-224, 398-423`；`internal/custom_mesher.gd:214`；`internal/held_item.gd:89-93` |
| 渲染 | 定向不透明度 | 机制在，包里没启用（`opacity_partial` 为空表） | `internal/light_engine.gd:50-53`；`packs/rules/rules.json:384` |
| HUD | 触屏动作栏、聊天入口 | 机制在，零内容：没有任何动作带 `touch_button` | `public/mc_input.gd:69-78` |
| HUD | 聊天 | 只是命令台：没有纯文本消息、补全、持久化；纯文本会被当命令报「未知命令」 | `internal/hud/hud_chat.gd:48-53`；`internal/command_engine.gd:19-20, 85` |
| HUD | 调试屏只有 8 行且无底色；创造目录没有分类页签与滚轮翻页 | 部分 | `internal/hud/hud_debug.gd:39-48`；`internal/hud/hud_creative.gd:7-12, 140-143` |
| 设置 | 语言、按键映射、触屏灵敏度、全屏、视场角；分辨率只写不回读 | 缺失。现在只有 9 个键 | `internal/settings.gd:10-20` |
| 结构 | 拼图装配器 | 引擎没有，包里自写，别的包复用不了 | `packs/gen/structure_planner.gd:425` |
| 实体 / AI | 实体乘实体（蜘蛛骑士那种「坐骑自主行动」） | 部分。只有玩家一个乘客、无偏移；被骑时坐骑自己的 AI 跳过 | `public/mc_entity.gd:764-766, 302`；`public/mc_player.gd:1238` |
| 实体 / AI | 跨物种繁殖（骡子） | 缺失，种类不同直接返回 | `internal/mount_breed.gd:67` |
| 实体 / AI | 寻路对「门」的认知 | 部分。3D 寻路只认门与梯子，开着的栅栏门 / 活板门不可走；2D 回落把任何非空 hitbox 都当墙，连开着的门也算 | `internal/nav_3d.gd:159-171`；`internal/nav_scan.gd:178-185, 479-481` |
| 实体 / AI | 生物自动上台阶 | 缺失，只有玩家有 | 见 D6 |
| 动画 | Molang：`pre_animation` 变量、未登记的 query、结构成员、复合表达式、`lerprotate`、名字大小写 | 缺失。运行期没有求值器，动画全靠离线预采样，跳过的轨保持绑定姿态 | `godot/tools/molang/lexer.mjs:30-32`；`packs/models/BAKE_MANIFEST.json` |
| 帧率 | 与物理帧率解耦 | 隐患。时钟写死每刻 3 个物理帧，速度统一乘 20，只在 60 物理帧下成立；AI 没有 tick 预算，只靠距离门 | `public/mc_clock.gd:8` |

## 5. 架构与门禁缺口

1. **引擎零内容失守，且没有门禁**（★）。AGENTS.md 写的是引擎里不出现原版方块 id 与玩法数值，实际引擎里有 25 处 `minecraft:` 字面量，分布在 7 个文件：`internal/automation_rails.gd:7-15`（9 个）、`internal/mesh_gen_bridge.gd:280`（正典表 9 个）、`public/mc_player.gd:1607, 1632`（箭）、`internal/weather.gd:271`（闪电）、`internal/spawn_engine.gd:7`（平原）、`internal/villager_raid.gd:7`、`internal/hud/hud_trade.gd:7`。T3 只扫数字字面量，字符串 id 拦不住；另有一批数值虽在 T3 白名单里，但绕过了规则表（见 D11）。后果：第三层内容包想用自己的箭、闪电或群系名，得借 `minecraft:` 命名空间才能工作。
2. **没有通用计划刻队列**：时钟、流体、红石各自维护延迟，只有时钟那套支持取消，三套都不随存档。
3. **包读不到红石充能状态**：红石求值全在 internal，包不能引用，所以门、TNT、音符盒做不了红石驱动。
4. **引擎缺怪物攻击的统一伤害管线**：玩家近战伤害在引擎，怪物近战在各 goal 里各自算，力量 / 虚弱、抢夺这类修饰只能逐处手写。
5. **`generation` 一个原因承担了两种语义**：「不结算掉落」和「不通知任何人」被绑在一起，活塞一用就出问题（E2 / E3）。
6. **规则表死键**：`bee_sting_damage`、`bee_die_on_sting`、`layer_defs.*.coord_scale / ultrawarm` 引擎与包都不读（○）。

## 6. Godot 版 Web 导出端（iPad）

这一节只涉及 Godot 版自己的浏览器导出，只看桌面版可以跳过。

- JS 生成桥只会复刻旧的平原四件套，默认 `overworld` 剖面下不再参与生成，只剩网格（`internal/mesh_gen_bridge.gd:599-612`）。
- 浏览器导入存档只认 `.zip`，整份文件经 base64 过桥，内存约翻倍，没有分块（`internal/save_web_import.gd:11, 28-34`）。
- 安全区 API 没实现，皮肤用设计常量留白；`godot/export/web/index.html:5` 没有 `viewport-fit=cover`（按设计的现状）。
- Web 软键盘关着（`godot/export_presets.cfg:20`），iPad 上聊天、改名、目录搜索可能无法输入（推测）。

## 7. 测试覆盖缺口（只列会漏掉上面缺陷的）

- 实体保存：没有「读档后没去的区块里的实体，再存档还在」的用例（A1）；没有骑乘中死亡再重生（C2）。
- 存档：写盘失败 / 磁盘满、坏 meta 时开世界、新世界时钟归零、未注册片段往返，全部零引用。
- 死亡：`test_death_respawn` 只在 `damage()` 后同步断言，没有「死亡 → 推进 20 帧 → 背包仍空、等级仍 0」（C1）。
- 活塞：11 例全部直调引擎函数、布景走 `generation`，没有运行期路径和跨区块推入加存读档（E2）。
- 支撑：没有同种叠放用例；竹子生长用例在随机刻后不推进刻（R2）。
- 触屏：用例都直调三参数的处理函数或喂全局坐标，真实信号链与局部坐标路径没测到（R4、F4）；点按用例的夹具每帧调 `_touch_frame()`。
- 光照：没有「邻列预光照完成后已提交网格的边界光」用例；跨区块光照变化只断言不偏亮，偏暗仅打印（R1）。
- 铁砧只测 2+2 与 3+1，没有 5+5（C4）；酿造只酿一次（C5）。
- 引擎零内容没有任何门禁（§5.1）。
- 远距消失：`test_spawning_cap` 直接调 `_tick_mob()`，绕过了冻结门，真实的 tick 路径没覆盖（D1）。
- 龙死后重生：`test_boss_fight_live` 只在主世界层断言龙数为 0（D2）。
- 存档往返：拴绳、骑乘、血量、掉落物存活时间都没有往返用例（D5 / D9）。
- 投射物：只直调命中函数，没有射手排除、朝下射、卡墙后挖方块（D8）。
- Molang：跳过率没有质量门禁，烘焙清单漂移不会报红。

## 8. 内容覆盖数字（原版包，仅供参考）

方块 186 · 物品 300（食物 25 / 工具 38 / 可放置 162）· 配方 246（有序 148 / 无序 52 / 烧炼 36 / 燃料 10）· 实体定义 60（生物 53 / 投射物 5 / 下落方块 1 / TNT 1）· 结构 4（平原村庄、前哨站、雪屋、废弃传送门）· 规则键 509 · goal 脚本 48 · 生成器脚本 15。这是内容层的规模，不算引擎缺陷，列出只为给「离原版还差多少」一个量级。
