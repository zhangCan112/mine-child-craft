# McEngine 待修复清单（engine-backlog）

> **状态**：待修登记簿，2026-12-17 建立。只记 Godot 版引擎（`godot/mc_engine/`）；仓库根下的旧网页版不在范围内。
> **来源**：2026-12-17 引擎全面核查，原件在 `.scratch/mc-engine/engine-audit-2026-12-17.md`（基线 `feat/godot-reset` @ `045a21c3`）。本清单把原件里除六条最重要问题以外的全部发现逐条登记；原件保持不动，以后以本清单为准跟踪。
> **编号**：沿用原件——A 世界 / 存档 / 维度，B 渲染 / 光照 / 音频，C 玩家 / 生存，D 实体 / AI，E 方块 / 流体 / 红石，F HUD / 输入，R 登记过仍未修。原件里没有编号的类别在本文首次编号：CAP 未实现或半实现的能力，AG 架构与门禁缺口，WEB Web 导出端，TG 测试覆盖缺口。原件里没有编号的 3 条按所属序列续号并标「补号」：R34、R35、B10。注意区分：这里的 A1–A8、D6–D9 是缺陷编号，与 M1 报告里手玩场景的 A1–A8、偏差的 D6–D9 不是一回事；R1–R35 不带连字符，带连字符的 R2-13、R3-05 是历史工单号；质量门禁的 T1–T10 与 G1–G3 是门禁名，不是本清单编号，所以测试缺口用 TG、架构缺口用 AG。
> **严重度**：P1 丢档或卡死；P2 玩法明显不对或可感知；P3 边角、低概率、体验细节。能力、架构、Web、测试四类按对玩法的影响套用同一口径。R 项的严重度是本次登记时定的，原件没有逐条定级。
> **证据等级**：★ 已核（核查时本人读到所引代码行，路径成立）· ○ 代理核（子代理读代码得出，未逐条复核）· △ 推测（触发条件靠推断）。全部是静态阅读结论，修之前先各写一条会失败的用例复现。
> **路径缩写**：`public/` = `godot/mc_engine/public/`，`internal/` = `godot/mc_engine/internal/`，`packs/` = `godot/packs/vanilla/`，「日志 N 行」= `docs/godot-reset/decisions-log.md`。
> **红石条目**：2026-12-18 起，红石相关条目的跟踪以 [redstone-completeness-plan](redstone-completeness-plan.md) 的工作包为准；本清单只留指针与状态。原版口径与数值出处见 [facts/redstone-vanilla-1.21.4](facts/redstone-vanilla-1.21.4.md)。
> **维护约定**：修完一条把状态改成「已修（提交号）」并补证据，不删行；新发现按所属序列续号。文档规范：LF、无 BOM、收尾换行。

## 1. 六条最重要问题（单独处理）

这六条（存档不可靠一条含 A3、A8 两个编号）不在这里写修法，各自单开处理。与它们直接相关的能力项（CAP-01）和测试缺口（TG-01、TG-02、TG-03、TG-10、TG-11）在各自表里只做指向。

| 编号 | 严重度 | 问题 | 状态 |
|---|---|---|---|
| A3 | P1 | 存档不可靠：非原子写，写失败静默 | 已修（2026-12-18，提交 a6ea1ce6）。证据：`internal/save_format.gd` 两步写、`public/mc_save.gd` 先列后 meta、`internal/save_status.gd`、`public/mc_game.gd::_do_end`；用例 `test_save.gd` 新增 6 例、`test_save_archive.gd` 新增 1 例；日志见 decisions-log 同日「存档可靠性」一节 |
| A8 | P1 | 存档不可靠：坏 meta 被当成新世界并覆盖旧档 | 已修（2026-12-18，提交 a6ea1ce6）。证据：`public/mc_game.gd::_do_start` 读不出即拒开并恢复原槽号绑定、`McSave.has / list` 新口径、`internal/hud/hud_title.gd` 列出坏档并提示；用例 `test_save.gd::test_corrupt_meta_slot_refuses_to_start`、`test_hud_title.gd::test_corrupt_slot_shows_notice`、`test_play_scene.gd::test_play_scene_corrupt_slot_returns_to_title` |
| A1 | P1 | 读档后远处实体丢失 | 已修（2026-12-18，提交 6859fbbe）。证据：`public/mc_entities.gd::_save_list` 追加当前层的挂起条目、`_restore_entry` 建挂起条目时保留 `regen` 标记且 `data` 存存档形态（还原挪到私有函数 `_spawn_data`，切层转存那条路一并修好）；用例 `test_dimension_layers.gd` 新增 6 例（`test_pending_entities_survive_resave_without_visiting` 等）、`test_high_risk_bugfix.gd` 新增 1 例（`test_pending_entities_survive_save_quit_reload_and_resave`，端到端）；日志见 decisions-log 同日「挂起实体入档」一节 |
| A2 | P1 | 下界 / 末地死亡重生循环 | 已修（2026-12-18，提交 1010c765）。证据：`public/mc_player.gd::request_respawn` 先经私有函数 `_respawn_target` 定层再定点（有床切到床所在层回床；无床且不在根层就切回根层出生点），切层后冻结到目标区块就绪；`internal/farming_bed.gd` 新增 static `respawn_layer_for / has_respawn_bed`，睡床时记 meta `bed_layer` 并随存档；`public/mc_game.gd` 订阅 `player_respawned`，重生后立即重定流式中心；用例 `test_death_respawn.gd` 新增 11 例（`test_respawn_from_nether_without_bed_goes_to_root_spawn`、`test_respawn_from_end_without_bed_goes_to_root_spawn` 等）；日志见 decisions-log 同日「重生落点」一节 |
| C1 | P1 | 死亡后吸回掉落物 | 已修（2026-12-18，提交 0356dd6c）。证据：`public/mc_entity.gd::_try_pickup` 在执行拾取处判玩家生死（`McPlayer.health <= 0` 即返回），已死亡未重生时不拾取掉落物与经验球、经验不回账，重生后照旧；死亡惩罚与 `keepInventory` 的读法没动；用例 `test_death_respawn.gd::test_dead_player_picks_up_nothing_until_respawn`（真实开局，死亡 → 推进 20 刻 → 背包仍空、等级仍 0、掉落物与经验球仍在 → 重生后走近才拾取）与守卫用例 `test_keep_inventory_death_keeps_items_and_drops_nothing`、同一刻用例 `test_player_killed_mid_tick_picks_up_nothing_later_in_same_tick`；日志见 decisions-log 同日「死亡后不吸回掉落物」一节 |
| D1 | P1 | 远处敌对怪永不消失 | 已修（2026-12-18，提交 aed07ecd）。证据：`public/mc_entity.gd::_on_clock_tick` 的冻结分支对 `def.despawns` 的 mob 仍调 `_tick_despawn()`，`_tick_despawn()` 在远距判定之后 `if _frozen: return`——冻结只跳过 AI 与物理，不跳过远距消失，闲置不累计；类别计数经 `_forget()` 回落；刷怪环、上限、消失距离等数值零改动；用例 `test_spawning_cap.gd` 新增 5 例（都走真实时钟，不直接调 `_tick_mob()`）：核心复现 `test_frozen_far_hostile_despawns_on_clock_tick`、上限回归 `test_far_frozen_hostiles_do_not_hold_spawn_cap`、三条守卫；日志见 decisions-log 同日「冻结的生物仍判远距消失」一节 |
| D2 | P1 | 末影龙死后重生 | 已修（2026-12-18，提交 9370650e）。证据：`internal/boss_runtime.gd` 加「已击败」标志 `_dragon_defeated`——`_ensure_dragon` 见它即返回，龙死亡时只在首次击败建出口门、龙蛋与统计 `kill_ender_dragon`；标志随存档片段 `mc:bosses {"dragon_defeated": bool}` 走，`clear()`（切层也调）不动它、新增 `reset()`（`mc_world._begin` / `_end` 调）才清；公开面零新增（T1 / T8 不动）；用例 `test_boss_fight_live.gd` 新增 3 例：核心复现 `test_dragon_defeat_is_final_across_ticks_layer_switch_and_save_load`、回归 `test_undefeated_dragon_still_spawns_after_save_load`、单元 `test_dragon_defeat_settles_once_and_flag_round_trips_through_save_fragment`；日志见 decisions-log 同日「末影龙每个存档只被击败一次」一节 |

## 2. 新发现的缺陷

### 2.1 P2

| 编号 | 严重度 | 现象 | 根因 | 代码位置 | 等级 | 状态 |
|---|---|---|---|---|---|---|
| A4 | P2 | 列卸载时重写的列文件不带内嵌实体，meta 没同步；崩溃窗口内实体丢 | 卸载落盘与整存走的是两个不同的编码入口，卸载不传实体列表 | `public/mc_save.gd:252`（卸载 `encode(col)`）、`:323`（整存 `encode(col, col_ents)`） | ★ | 待修 |
| A7 | P2 | 包暂时缺失或被卸载后，它的存档片段被永久抹掉 | 读档时未注册的片段被跳过且不保留，保存只重建已注册的片段 | `public/mc_save.gd:78-88, 295-299` | ★ | 待修 |
| A9 | P2 | 同一进程里开新世界，继承上一局的时刻（可能一开就是夜晚）；上一局没跑完的排程会在下一局触发 | 时钟只增不减，`tick_count` 只在读档时赋值；排程表在世界结束时不清 | `public/mc_clock.gd:87-94, 49-66`；`public/mc_save.gd:76` | ★ | 待修 |
| A10 | P2 | 关窗口不存档，丢掉上次自动保存（间隔 6000 刻 = 5 分钟）之后的进度 | 退出只调 `end_world(false)`；引擎与 app 都没有关窗请求的处理 | `godot/app/play.gd:87-95`；`packs/rules/rules.json:49` | ★ | 待修 |
| A5 | P2 | 网格线程池满时，调度器在同一帧里反复重入同一个 job 直到让步条件成立，白耗主线程、拖慢同车道的其它作业 | 续体被放回队首后立即再取；每次重入都重做请求与版本号。与日志 554 行「下一帧重试」的说法不符 | `internal/frame_scheduler.gd:107-140`；`internal/streamer.gd:349-357` | ★ | 待修 |
| E2 | P2 | 活塞把方块推进相邻区块后，目标列不算「已改动」，走远卸载或存读档后方块消失 | 目标格是空气时编辑原因用 `generation`，而 `generation` 不置 `modified`（见 R3、AG-5） | `internal/piston_engine.gd:134-139`；`public/mc_world.gd:295-305`；`public/mc_save.gd:250-257, 319-320` | ★ | 已修（2026-12-18，提交 e5ce045a）。证据：活塞移动改走新的编辑原因 `moved`，与 `pack` 同路置 `modified` / `save_dirty`（`public/mc_world.gd::edit`、`internal/piston_engine.gd::_execute`）；用例 `godot/tests/unit/test_piston_engine.gd::test_push_into_next_chunk_marks_modified_and_survives_save_load`（推入相邻区块 → 目标列标记为已改动 → 存档 → 结束世界 → 读档 → 方块与方块数据都在；修复前这条用例读出空气）；日志见 decisions-log 同日「活塞移动：被推入相邻区块的方块随存档保留」一节 |
| E3 | P2 | 被推的方块不发 `block_edited`、不触发邻居更新、不进光照队列（沙被推到空中不会掉下来）；跨区段时目标区段不重建网格 | 同 E2，`generation` 整段跳过通知；与 engine-api 236 行的口径不符 | `public/mc_world.gd:295-305`；`docs/mc-base/engine-api-v0.1.md:236` | ★（跨区段不重建为推断） | 已修（2026-12-18，提交 e5ce045a）。证据：同一处改动——被推的方块照常发 `block_edited`（cause = `moved`）、入邻居更新队列、进光照队列、把目标区段标脏（`public/mc_world.gd::_flush_edits`、`_mark_dirty_and_queue`）；用例 `godot/tests/unit/test_piston_engine.gd::test_moved_blocks_emit_events_and_neighbor_updates_without_drops`、`test_moved_block_crossing_section_marks_mesh_and_queues_light`（跨区段：目标区段与来源区段都标脏，光照队列里有这一列，光照重算后高度图更新）、`godot/tests/unit/test_redstone_live.gd::test_pushed_sand_over_edge_falls`（真实刻循环：被推到悬空处的沙下落）；日志见 decisions-log 同日「活塞移动：被推入相邻区块的方块随存档保留」一节 |
| E4 | P2 | 玩家把沙 / 砾石放在空中不会掉下来，直到邻格有变化 | 编辑只通知六邻，不通知自己；重力只挂在邻居更新钩子上 | `public/mc_world.gd:543`；`packs/m3_behaviors.gd:30-48` | ★ | 已修（2026-12-18，提交 e0ae0cc0）。证据：`internal/block_updates.gd::enqueue_neighbors` 多一个 `include_self`，`public/mc_world.gd::_flush_edits` 逐格判「落位的方块与原先是否同种」，不同种（新放、换种、被活塞移入）时被编辑的那一格自己也入队（`from_pos == pos`），只改状态的编辑不通知自己；`neighbor_update` 钩子的口径见 engine-api v0.1.31 §3.11；用例 `godot/tests/unit/test_block_updates.gd::test_sand_placed_in_air_falls_on_next_tick`（修复前沙停在空中）、`godot/tests/unit/test_random_tick_neighbors.gd::test_neighbor_update_hook_after_edit`（6 → 7 次回调）与 `test_same_block_edit_notifies_neighbors_only`；生成期（`generation` 原因）写入不经结算，世界里凭空生成的悬空方块仍要等旁边有编辑才自查；日志见 decisions-log 同日「红石计时与更新队列」一节 |
| E5 | P2 | 大批量破坏（TNT 一批超过约 170 格）后，后半批格子周围的火把、花草、沙收不到更新 | 邻居更新队列满 1024 条后直接丢弃且不补发 | `internal/block_updates.gd:33-58`；`packs/rules/rules.json`（`neighbor_update_limit`） | ★ 机制 / △ 触发 | 已修（2026-12-18，提交 e0ae0cc0）。证据：`neighbor_update_limit`（vanilla 1024）从队列容量改成每刻派发上限——`internal/block_updates.gd::_push` 在队列满时把记录放进 `_deferred`，`process_tick` 每刻先派发新入队的、再用剩余名额按先到先发补发；用例 `godot/tests/unit/test_block_updates.gd::test_big_batch_break_notifies_every_detached_torch`（192 根互不相邻的火把同一刻失去支撑、更新条数超过上限，8 刻内全部脱落；修复前后半批火把悬空不掉）、`godot/tests/unit/test_random_tick_neighbors.gd::test_neighbor_update_limit_defers_rest_to_next_ticks`（原 `test_neighbor_update_limit_caps_dispatch` 按新口径改写）与 `test_fresh_updates_go_before_the_backlog`（积压不排在新记录前面）；队列没有硬上限，持续超载时只延后不丢；日志见 decisions-log 同日「红石计时与更新队列」一节 |
| C2 | P2 | 骑乘中死亡再重生，被坐骑每帧吸回，且潜行下不了马 | 重生只置空 `_vehicle`，不清坐骑的 `rider`；坐骑每物理帧把骑手拉回 | `public/mc_player.gd:1289`；`public/mc_entity.gd:764-766` | ★ | 待修 |
| C3 | P2 | 饥饿未满、手持食物时右键箱子 / 工作台 / 门，一律开始进食，无法交互 | 进食判定不看瞄准目标就开吃；进食进度把 `use` 吞掉 | `public/mc_player.gd:1508-1523, 1449-1455` | ★ | 待修 |
| C4 | P2 | 铁砧把两件满级合并会超出上限（锋利 5 + 5 → 6） | 钳过上限后又 +1，没再钳 | `internal/anvil_grindstone.gd:86-90` | ★ | 待修 |
| C5 | P2 | 萤石 / 红石可以对同一瓶药水无限重复投放：速度 III 以上、时长按倍数叠乘 | 修饰不改 `data.potion`，`base: "*"` 恒再匹配 | `internal/brewing_engine.gd:69-74, 95-102`；`packs/rules/rules.json`（`brewing_recipes`） | ★ 关键段 / ○ 规则表 | 待修 |
| C6 | P2 | 创造模式仍耗耐久：传送门点火（引擎）；打火石、锄地（包） | `_hurt_stack` 没有模式判断；包里的耐久实现同样不判 | `public/mc_player.gd:1186-1204, 1669-1671`；`packs/m3_behaviors.gd:233-249`、`packs/m5_survival.gd:269-282`（包侧） | ★（引擎侧） | 待修 |
| C7 | P2 | 主背包 36 格满时合成，产物凭空消失 | `room_for` 把盔甲、副手空位算作空间，`add` 只进前 36 格 | `internal/container_ops.gd:61-78`；`internal/hud/hud_crafting.gd:120-131` | ○ | 待修 |
| C8 | P2 | `keepInventory` 为真时物品保留，但经验等级照清 | 包的死亡惩罚钩子恒返回 `xp: 1.0` | `packs/vanilla_pack.gd:826`；`public/mc_player.gd:975-980` | ★ | 待修。C1 修复后（2026-12-18）这个经验球不再当刻被吸回，留在死亡地点、走回去才能拾回，本条描述从此字面成立 |
| C9 | P2 | 怪物打玩家没有击退（打怪物有） | `McPlayer.damage()` 全程没有击退逻辑 | `public/mc_player.gd:879-935` | ★ | 待修 |
| C10 | P2 | 摔落伤害被护甲值减免，并磨损全套护甲 | 绕过表里没有 `fall`，照常走护甲公式 | `internal/equipment_combat.gd:7, 36-43`；`public/mc_player.gd:902-911` | ★ | 待修 |
| C11 | P2 | 拉弓中死亡，`keepInventory` 下重生即射出一箭 | 死亡与重生都不清 `_use_charge_ticks` | `public/mc_player.gd:948-956, 1264-1293, 1591-1599` | ★ 条件性 | 待修 |
| A11 | P2 | `/tp` 到未加载区块：无碰撞下坠直至虚空伤害；传送门穿梭同样没有等待保护 | 裸 `teleport`，没有像重生那样的等待保护（日志 552 行只修了重生一条路） | `internal/command_engine.gd:176`；`internal/portal_runtime.gd:259-267` | ○ | 待修 |
| B1 | P2 | 某区块重载后挖放不再更新光照 | 光照 job 在列已卸载时返回，只清一张表不清另一张，重试一次即丢弃 | `internal/streamer.gd:750-760`；`public/mc_world.gd:1136-1147` | ○ | 待修 |
| B2 | P2 | 高视距下部分区段群系着色回退默认色 | 查找表 4096 槽，写满时静默失败 | `internal/chunk_view.gd:11, 97-99, 233` | ○ 机制 / △ 触发 | 待修 |
| B3 | P2 | 含半砖 / 楼梯 / 墙的区段每次编辑都在主线程同步重建 | 有 custom 方块即禁用异步；逐格重查面贴图、每盒每面取两次光、不剔邻面 | `internal/streamer.gd:321`；`internal/custom_mesher.gd:206-213` | ○ | 待修 |
| F1 | P2 | 拿走合成或砂轮的产出后同一帧关屏，材料全退、产出到手 | 延迟结算没在 `unbind` 兜底（铁砧已兜底） | `internal/hud/hud_screen.gd:131-143`；`internal/hud/hud_crafting.gd:77-80`；`internal/hud/hud_grindstone.gd:89-103` | ○ | 待修 |
| F2 | P2 | 触屏沿快捷栏横滑 1.5 格以上即整组丢弃并冲刺半秒 | 拿槽的局部坐标去比快捷栏矩形，判据恒假，只剩距离条件 | `internal/hud/hud_hotbar.gd:66-76` | ○ | 待修 |
| F3 | P2 | 删除存档没有二次确认 | 标题屏直接调删除 | `internal/hud/hud_title.gd:129-135` | ○ | 待修 |
| F4 | P2 | 触屏长按提示与拆半取不到格子 | 把控件局部坐标当全局坐标用 | `internal/hud/hud_screen.gd:529-535, 573-574` | ○ | 待修 |
| D4 | P2 | 龙死在虚空上方时不生成出口门，无法离开末地 | 找不到地面直接返回 | `internal/boss_runtime.gd:394-398, 474-485` | ○ | 待修 |
| D5 | P2 | 拴绳关系读档即丢（拴绳也不退）；骑乘关系不入档 | 存档时对象一律写 null | `public/mc_entities.gd:431-451, 453-478` | ○ | 待修 |
| D6 | P2 | 生物不会自动上半砖 / 楼梯，会卡住（玩家会） | 裸 `move_and_slide()`，没有台阶处理 | `public/mc_entity.gd:758-763`；对照 `public/mc_player.gd:775-797` | ○ | 待修 |
| D7 | P2 | 袭击刷怪绕过 `can_spawn` 钩子，落点不校验，可能刷在山体里或空中 | 直接调 `spawn`，只查区块已加载 | `internal/villager_raid.gd:168, 174-177`；`public/mc_entities.gd:146` | ○ | 待修 |
| D8 | P2 | 箭矢的射线不排除射手自己；朝下或贴脸射时有自伤风险 | 射线查询没有排除 owner | `public/mc_entities.gd:180`；`public/mc_entity.gd:1001-1008` | △ | 待修 |
| E17 | P2 | 中继器 / 比较器放下后输出朝着玩家（原版背向玩家）；漏斗不随点击的面取向，一律水平朝向玩家（原版朝向被点击的面，点顶面朝下） | 放置规则对所有带 `facing` 的方块一律取视线反向，只有床（`half` 含 `foot`）取视线方向；漏斗没有按点击面取向的分支 | `public/mc_player.gd:1884-1900`、`:1811-1813` | ★ | 纳入计划：WP-02（[redstone-completeness-plan](redstone-completeness-plan.md) §4.4），2026-12-18 |
| E18 | P2 | 充能强弱不分：拉杆 / 按钮 / 压力板 / 火把 / 红石块对四周都按强充能算；被强充能方块的相邻实心块也算带电；活塞 / 红石灯 / 发射器这类导电机关不吃弱充能——红石线放在方块上、活塞贴着方块侧面时活塞不伸出 | `strong_power_from` 对电源不分方向一律返回满功率；`_base_power` 多算一层；`_charged` 对实心方块只看强充能 | `internal/redstone_engine.gd:25-56,276-310` | ★ | 纳入计划：WP-02（[redstone-completeness-plan](redstone-completeness-plan.md) §4.4），2026-12-18。其中「红石线给方块供电不看指向」这一半已修（2026-12-18，提交 `8974855a`）：线只给它指向的格与脚下那一格供电（事实表 FG4、FT7），用例 `godot/tests/unit/test_redstone_live.gd::test_wire_powers_only_what_it_points_at_or_sits_on`；强弱不分、多传一层、导电机关不吃弱充能仍待修 |
| E20 | P2 | 矿车没有入座入口，API 文档写的「可骑乘」在游戏里到不了；右键矿车只会推车 | `_RIDEABLES` 只有马和驴，`use_entity` 对矿车返回假，`_try_use` 随即走 `push_cart` | `packs/m5_survival.gd:6`；`public/mc_player.gd:1685-1690` | ★ | 纳入计划：WP-09（[redstone-completeness-plan](redstone-completeness-plan.md) §4.11），2026-12-18 |
| E21 | P2 | 中继器不能调延迟档位（恒为 1 档），比较器不能切比较 / 作差模式 | 包的 `use_block` 只处理拉杆、按钮与矿车 | `packs/m6_redstone.gd:10-20` | ★ | 纳入计划：WP-12（[redstone-completeness-plan](redstone-completeness-plan.md) §4.14），2026-12-18 |

### 2.2 P3

| 编号 | 严重度 | 现象 | 根因 | 代码位置 | 等级 | 状态 |
|---|---|---|---|---|---|---|
| A6 | P3 | 每次自动保存全量重编码已改动列；读档后视距外列以每帧 4 个逐个回写 | `save_dirty` 只写不读 | `public/mc_world.gd:297`；`public/mc_save.gd:255, 326` | ○ | 待修 |
| A12 | P3 | 流式杂项：编辑车道没有份额上限可饿死流式车道；取消在途生成后列滞留在加载中；`_mesh_ver` 只增不清；回程门按字符串比较取最新 ZIP | 四处各自的原因：车道无份额上限；取消后未复位列状态；卸载时每列写 24 项且只在 teardown 清；比较前未归一格式 | `internal/frame_scheduler.gd:103-112`；`internal/streamer.gd:125-134, 187-191, 861-862`；`public/mc_save.gd:175` | ○ / △（饿死一条为推测） | 待修 |
| A13 | P3 | 卸包不查反向依赖；结构生成登记表没有维度键；区段解压失败静默置空气；失效订阅不自动清理 | 卸包只看本包；登记表是静态表、键里没有层；解压失败的回退路径不报错；订阅表不清理已释放的 handler | `public/mc_packs.gd:77-91`；`internal/structure_engine.gd:17-19, 201-209`；`internal/chunk_codec.gd:65-73`；`public/mc_events.gd:85-97` | ○ | 待修 |
| E6 | P3 | 引擎里的发射器行为写死原版 id，不可扩展 | 常量表加硬编码分支 | `internal/automation_rails.gd:7-15, 174-184` | ★ | 纳入计划：WP-07（[redstone-completeness-plan](redstone-completeness-plan.md) §4.9），2026-12-18 |
| E8 | P3 | 粘性活塞回拉带数据的方块，数据在结算时被清 | 结算末尾按「旧 ≠ 新」清块数据，晚于同刻的写入 | `public/mc_world.gd:541-542`；`internal/redstone_runtime.gd:511-512`；`internal/piston_engine.gd:139-142` | ○ | 已修（2026-12-18，提交 e5ce045a）。证据：结算擦方块数据改为按格子看最终状态——本批有 `moved` 写入落在这格就不擦（`public/mc_world.gd::_flush_edits`）；活塞引擎腾空源格时当场清源格数据，延迟两拍补写数据的 `_rescue_later` / `_rescue` 删除；用例 `godot/tests/unit/test_piston_engine.gd::test_pull_keeps_block_data_when_head_removal_settles_first`、`godot/tests/unit/test_redstone_live.gd::test_sticky_pull_keeps_block_data_on_real_tick_path`（修复前回拉当刻数据被擦成空字典）；日志见 decisions-log 同日「活塞移动：被推入相邻区块的方块随存档保留」一节 |
| E9 | P3 | 同一次爆炸炸掉门或床的两半，可能掉两件 | 逐条结算，后一半结算时另一半已是空气 | `public/mc_world.gd:512-516, 576-577` | ○ | 待修 |
| E10 | P3 | 漏斗每个周期推 1 件又抽 1 件（原版只转 1 件） | 推与抽无条件各执行一次 | `internal/automation_rails.gd:36-37` | ○ | 复核不成立（2026-12-18）：原版就是同一游戏刻先推后抽（[facts/redstone-vanilla-1.21.4](facts/redstone-vanilla-1.21.4.md) 的 FC2），引擎行为正确；WP-00 补一条守卫用例后关闭 |
| E11 | P3 | 粘性活塞 1 刻脉冲照样回拉，不吐块 | 运行期不传 `short_pulse` | `internal/redstone_runtime.gd:512`；`internal/piston_engine.gd:104-105` | ○ | 已修（2026-12-18，提交 e5ce045a）。证据：`internal/redstone_runtime.gd::_retract` 按 `rule("piston_move_ticks")`（vanilla 2，零包 0）判定短脉冲，传给 `Piston.retract` 的 `short_pulse`——粘性活塞收回但不回拉；用例 `godot/tests/unit/test_redstone_live.gd::test_sticky_piston_one_tick_pulse_leaves_block_in_front`（含同布景多带电几刻则回拉的对照；修复前短脉冲后石块被拉回）；数值出处 `facts/redstone-vanilla-1.21.4.md` 的 FM1、FM5；日志见 decisions-log 同日「活塞移动：被推入相邻区块的方块随存档保留」一节 |
| E12 | P3 | 活动件超过 64 个后漏斗、压力板降频；脏队列满后新唤醒直接丢 | 固定切片与封顶 | `internal/redstone_runtime.gd:17, 66, 639-656` | ○ | 已修（2026-12-18，提交 e0ae0cc0）。证据：`internal/redstone_runtime.gd::wake` 去掉 1000 的容量上限（原来满了丢新唤醒），脏格队列只受每刻预算 `redstone_updates_per_tick`（vanilla 256）约束、超出顺延；`_tick_active` 去掉每刻 64 格的固定切片，压力板、漏斗、铁轨每刻全部结算，漏斗冷却期内经 `internal/automation_rails.gd::hopper_cooling` 直接跳过。没有新增 `redstone_active_per_tick` / `redstone_dirty_cap`：顺延之后上限不再是丢弃点。上限数值的实测回填仍归 WP-13。用例 `godot/tests/unit/test_redstone_live.gd::test_dirty_queue_keeps_every_wake_beyond_old_cap`（一次唤醒 1200 格一条不丢、每刻按预算结算；修复前只收下 1000 格）、`test_many_hoppers_run_at_full_speed_every_tick`（150 个漏斗第 1 刻各推 1 件、之后每 8 刻一件；修复前第 1 刻只有 64 个推）、`test_many_pressure_plates_respond_in_the_same_tick`（150 块压力板一刻内全部按下；修复前 64 块）；日志见 decisions-log 同日「红石计时与更新队列」一节 |
| E13 | P3 | 区段调色板满 256 态后，新状态静默写成空气，`edit` 仍返回成功 | 溢出时写回空气，调用方不知道 | `internal/section.gd:53-55` | ○ | 待修 |
| E14 | P3 | 无掉落的方块（玻璃、错工具）不耗耐久与疲劳 | 以有掉落为前提 | `internal/break_settlement.gd:66-67` | ○ | 待修 |
| B4 | P3 | 树叶 / 水柱顶上再放一个不透明方块，下方逐格变暗 | 回填搜索一律按不透明度衰减，缺「沿直射列」规则 | `internal/light_engine.gd:147, 1375` | ○ | 待修 |
| B5 | P3 | custom 盒体 −X 面贴图旋转 180° | 翻转表与立方体网格器相反 | `internal/custom_mesher.gd:25-26`；`internal/chunk_mesher.gd:12-13` | ○ | 待修 |
| B6 | P3 | 雷暴时地面变暗，天空穹顶与云不变 | 穹顶的日照系数只看时钟，没乘天气系数 | `internal/sky_rig.gd:77`；`public/mc_world.gd:313` | ○ | 待修 |
| B7 | P3 | `VERTEX_CONTRACT.md` 与代码漂移（边界未加载的填充值、片元光、动画组） | 文档没有随代码更新 | `public/VERTEX_CONTRACT.md:38, 51, 56`；`internal/streamer.gd:965-966` | ○ | 待修 |
| B8 | P3 | 粒子每物理帧全量遍历 512 槽；换包后破坏粒子颜色缓存不失效；粒子不受光照 | 遍历不看活跃标记；缓存没有随包失效；粒子材质不带光照 | `internal/particle_engine.gd:109-111, 208-213` | ○ | 待修 |
| B9 | P3 | 树下、屋内看不到外面的雨 | 相机上方任一非空气格即关闭整个发射器 | `internal/weather.gd:130, 217-227` | ○ | 待修 |
| B10（补号） | P3 | 树叶残留：树叶仍被算作 AO 遮挡格；玻璃不在「叶间不剔面」集合里，相邻面被剔，玻璃后会露出空洞 | 「大部分已修」那一项（见 §8）的两个残留 | `internal/chunk_mesher.gd:52, 257`；`godot/tools/bake-vanilla-blocks.mjs:281-284` | ○ | 待修 |
| C12 | P3 | 弓在引擎里写死 `minecraft:arrows` 与 `minecraft:arrow` | 引擎里出现原版 id（见 AG-1） | `public/mc_player.gd:1607, 1632` | ★ | 待修 |
| C13 | P3 | 包里声明了 `fallDamage` / `drowningDamage` / `fireDamage`，设了无效；引擎读的 `doFireTick` 包里没声明 | gamerule 映射表缺项 | `packs/rules/rules.json:543-560`；`internal/weather.gd:290` | ○ | 待修 |
| C14 | P3 | 玩家存档缺：骑乘、拉弓进度、进食进度、无敌帧、上次攻击刻、视角模式、死亡次数 | 存读档字典没有这些字段 | `public/mc_player.gd:1306-1330` | ○ | 待修 |
| F5 | P3 | 点遮罩关屏的那次按下会朝准星攻击或挖一下 | 关屏时没有释放动作 | `internal/hud/hud_screen.gd:441-449`；`public/mc_hud.gd:236-244` | ○ | 待修 |
| F6 | P3 | 运行期换皮后，方向键、跳跃、快捷栏热区消失，直到视口尺寸变化 | 旧常驻组件到帧末才擦同名热区键，晚于新组件注册 | `public/mc_hud.gd:415-427`；`internal/hud/touch/touch_controls.gd:54-59, 150-155`；`internal/hud/hud_hotbar.gd:41-44, 103` | ○ | 待修 |
| F7 | P3 | 开屏期间的滚轮累计不清，关屏后快捷栏跳选 | 阻断期间仍累加滚轮 | `public/mc_input.gd:120-123, 347-355` | ○ | 待修 |
| F8 | P3 | 死亡时开着的容器屏，重生后仍开着 | 死亡时只关死亡层 | `public/mc_hud.gd:61-65` | ○ | 待修 |
| F9 | P3 | 引擎界面硬编码中文，绕过 TranslationServer；提示框不换行不贴边；改名框无长度上限 | 文案不走翻译；提示与改名框没有相应处理 | `internal/hud/hud_screen.gd:269-297, 366-378`；`internal/hud/hud_trade.gd:6-17`；`public/hud/anvil_base.tscn:40-45` | ○ | 待修 |
| F10 | P3 | 交易次数是村民级单一计数，不是逐条报价 | 计数存在村民数据里，报价表不各带计数 | `internal/villager_raid.gd:33-35, 59-60` | ○ | 待修 |
| F11 | P3 | 失焦不自动暂停、不重捕鼠标；手柄零支持 | 没有相关处理 | 全引擎无相关处理 | ○ | 待修 |
| D9 | P3 | 幼体只缩模型不缩碰撞箱；生物血量与掉落物存活时间不入档（未加载区块里的掉落物永不过期，跨存档累积；A1 修后挂起的掉落物也随存档走，这一条更明显）；幼年期与繁殖冷却共用同一个计时 | 碰撞体不随幼体缩放；存档字典不含血量与存活时间；两段计时共用一个字段 | `public/mc_entity.gd:601-624, 1545-1550`；`public/mc_entities.gd:412-416`；`internal/mount_breed.gd:80` | ○ | 待修 |
| D10 | P3 | `arrow_stuck_ticks` 是死键；卡在墙里的箭，方块被挖后仍悬在原处、也拾取不了；`ai_reaction_scale` 设 0 时 AI 决策永不执行且没有告警 | 规则无人读；卡墙箭没有随方块变化的处理；调速为 0 时没有兜底 | `internal/rule_defaults.gd:141`；`public/mc_entity.gd:986-991`；`internal/ai_tuning.gd:67-71` | ○ | 待修 |
| D11 | P3 | 引擎里还有一批数值绕过规则表写死：袭击的经验 / 英雄时长、水晶爆发伤害 10、凋灵无敌 220 刻、载具按 id 是否含 `horse` / `boat` 判定、掉落物虚空余量 64 | 数值写成常量，没有走规则表 | `internal/villager_raid.gd:6-8, 197-198`；`internal/elytra_bosses.gd:5-7`；`internal/mount_breed.gd:129-133`；`public/mc_entity.gd:40` | ○ | 待修 |
| E15 | P3 | 比较器没有延迟，输入一变输出立刻变（原版 2 刻） | `_comparator` 直接调 `evaluate_comparator` 写结果，没有排程 | `internal/redstone_runtime.gd:460-463` | ★ | 纳入计划：WP-03（[redstone-completeness-plan](redstone-completeness-plan.md) §4.5），2026-12-18 |
| E16 | P3 | 发射器 / 投掷器被触发后立刻出件（原版等 4 刻）；发射器对准容器时普通物品进了容器（原版只弹出）；读档后正带电的发射器会误触发一次 | 上升沿里直接调 `fire_dispenser`；`_transfer_or_throw` 对发射器与投掷器不加区分；「上一刻带电」的标记只在内存 | `internal/redstone_runtime.gd:693-704,34`；`internal/automation_rails.gd:187-194` | ★ | 纳入计划：WP-03（[redstone-completeness-plan](redstone-completeness-plan.md) §4.5），2026-12-18、纳入计划：WP-07（[redstone-completeness-plan](redstone-completeness-plan.md) §4.9），2026-12-18。WP-03 的计时持久化部分已落地（2026-12-18，提交 e0ae0cc0），本条的三件事（发射器延迟、行为表、读档后误触发一次）仍待修 |
| E19 | P3 | 活塞与 TNT 被当成导电方块（原版都不导电），红石信号能经它们传过去 | 导电性按「满块 + 不透明度 15 + 非角色」判，没有逐方块的例外表 | `internal/redstone_engine.gd:267-273` | ★ | 已修（2026-12-18，提交 cd4a780e），TNT 这一半。新增 `rule("redstone_nonconductors")`（方块 id 或 `#标签` 的数组，vanilla 只登记 TNT），`internal/redstone_engine.gd::_solid_def` 对表里的方块返回假，TNT 登记为反应方后运行期也不再替邻居转发唤醒；用例 `godot/tests/unit/test_redstone_live.gd::test_tnt_is_activated_but_does_not_conduct`、`test_nonconductor_table_stops_conduction_by_tag_and_by_id`（关掉判定时恰好这两条失败）。活塞这一半仍待修（WP-02）；日志见 decisions-log 同日「红石反应方」一节 |
| E22 | P3 | 探测铁轨没有 20 刻保持，矿车一离开就断电（原版信号持续时长总是 20 刻的整数倍） | `_tick_carts` 每刻按矿车在不在格上直接置位与复位 | `internal/redstone_runtime.gd:706-730` | ★ | 纳入计划：WP-08（[redstone-completeness-plan](redstone-completeness-plan.md) §4.10），2026-12-18 |
| E23 | P3 | 红石灯断电即刻熄灭（原版 4 刻后） | `update_lamp` 直接按当前供电写 `lit` | `internal/redstone_engine.gd:228-240` | ★ | 纳入计划：WP-03（[redstone-completeness-plan](redstone-completeness-plan.md) §4.5），2026-12-18 |
| E24 | P3 | 橡木压力板不被掉落物触发（原版木质板任何实体都触发） | `_occupied` 只查实体与玩家两个碰撞层 | `internal/redstone_runtime.gd:683-687` | ★ | 纳入计划：WP-11（[redstone-completeness-plan](redstone-completeness-plan.md) §4.13），2026-12-18 |
| E25 | P3 | 中继器被侧向锁定时挂起的计时被取消（原版是忽略、解锁后继续）；短正脉冲被吞掉而不是拉长到中继器的延迟 | 已修（见状态）。修复前：锁定分支调 `_cancel`；到点时重算目标态，输入已回落的脉冲直接作废 | `internal/redstone_runtime.gd:436-438,444-458` | ★ | 已修（2026-12-18，提交 `8974855a`）。证据：`internal/redstone_runtime.gd::_repeater` 的锁定分支不再取消计时；`_repeater_apply` 到点时仍被锁定就返回，解锁后按输入重排；计时条目带上目标态（`_entry_on`），到点点亮时输入已回落仍点亮并在一个延迟后再排熄灭（事实表 FT13）；用例 `godot/tests/unit/test_redstone_live.gd::test_repeater_locked_mid_delay_keeps_pending_tick_and_fires_on_time_after_unlock`、`test_repeater_tick_falling_inside_lock_is_ignored_then_rescheduled_on_unlock`、`test_repeater_lengthens_a_pulse_shorter_than_its_delay`；数值出处事实表 FT13、FT14；日志见 decisions-log 同日「红石电学语义对齐原版」一节 |

## 3. 登记过、仍未修的项（R）

| 编号 | 严重度 | 登记项 | 现状与根因 | 代码位置 | 登记位置 | 等级 | 状态 |
|---|---|---|---|---|---|---|---|
| R1 | P2 | 远处方块发黑：已提交网格的烘焙光照与当前光照不一致 | 未修。网格化只要求四邻「已生成」，边界光直接读邻列天光；调度器按环距从小到大跑，内环网格恒早于外环预光照；预光照完成后只推自己这一列，已提交的邻列不重推 | `internal/streamer.gd:262-272, 308-312`；`internal/frame_scheduler.gd:114-119` | 日志 545 行旁支② | ★ 关键两处 / ○ 其余 | 待修 |
| R2 | P2 | 上半截竹子 / 仙人掌被判「无支撑」，邻格一变就脱落 | 未修，影响比登记的大。`anchored_state` 只认 `full` / `path`（及上半砖、上半楼梯）当支撑，没有「同种可叠放」口径；竹子随机刻生长本身就是一次邻居更新 | `internal/block_updates.gd:102-104, 117-132`；`packs/m8_ecology.gd:174` | 日志 502 行 | ★ | 待修 |
| R3 | P2 | `generation` 原因的编辑不置 `modified`、不更新高度图 | 未修。寻路已绕开，但活塞推入正好用了这条路径（见 E2、E3、AG-5） | `public/mc_world.gd:295-305` | 日志 463 行① | ★ | 已修（2026-12-18，提交 e5ce045a），活塞这一半。活塞推入不再走 `generation`（改走 `moved`），被推的方块进光照队列，高度图随光照重算更新。`generation` 自身的口径没有动，也不需要动：它只在生成期使用，生成结束时整列重算高度图，生成的列不进存档。证据同 E2、E3。 |
| R4 | P2 | `_on_touch_gui` 接到 `gui_input` 时缺一个参数 | 未修。同一个 bind 回调接到两个信号上，行号从 221 漂到 224 | `internal/hud/hud_screen.gd:224-228` | 日志 545 行旁支④ | ★ | 待修 |
| R5 | P3 | 传送门只认玩家脚 / 头；回程门找不到就按 4×5 新建 | 未修 | `internal/portal_runtime.gd:149-157, 381-406` | 日志 442 行⑦ | ○ | 待修 |
| R6 | P3 | 袭击进度不进存档；队长无旗帜；HUD 袭击条没接波次表 | 未修。袭击状态只在内存；队长只写了一个数据标记；袭击条按「同时存活峰值」画 | `internal/raid_runtime.gd:9, 16-18`；`public/mc_world.gd:199-208`；`internal/hud/hud_bossbar.gd:158-160`；`packs/m7_endgame.gd:16` | 日志 442 行⑤、465 行 | ○ | 待修 |
| R7 | P3 | 红石计时器与电路延迟不进存档 | 已修（见状态）。修复前：计时器只在内存，读档后靠重扫收敛；侦测器在脉冲中存档，读档后会停在「已输出」直到输入再变 | `internal/redstone_runtime.gd:30, 366-367, 564-570` | 日志 442 行⑥ | ○ | 已修（2026-12-18，提交 e0ae0cc0）。证据：计时器从内存字典改成方块数据的保留键 `mc:tick`（`[{at, kind, on}]`，`at` 是 `Mc.clock.tick_count` 的绝对刻），随存档片段 `mc:block_data` 与层快照走；`public/mc_world.gd` 在 `_block_data_load` 与 `switch_layer` 后调 `redstone_runtime.restore_ticks` 重建索引；所在列未加载时到点的计时留着不消耗。存档格式号（2）与片段版本不变，旧档没有这个键等于没有挂起的计时，照常读出，`save_migration` 迁移链没有动；`mc:` 前缀从此是方块数据里引擎保留键的约定（engine-api v0.1.31 §3.1）。用例 `godot/tests/unit/test_redstone_live.gd` 新增 9 例：`test_torch_timer_resumes_after_save_and_load`、`test_repeater_timer_resumes_after_save_and_load`、`test_button_timer_resumes_after_save_and_load`、`test_observer_mid_pulse_finishes_after_save_and_load`（脉冲中存档，读档后 2 刻归零——修复前停在已输出）、`test_observer_pending_pulse_fires_on_time_after_save_and_load`、`test_pending_timer_waits_for_its_column_to_load`、`test_save_without_pending_ticks_loads_and_converges_by_rescan`、`test_pending_timer_survives_layer_switch`、`test_timer_follows_block_data_to_a_new_cell`。发射器的「上一刻带电」仍只在内存（E16）；日志见 decisions-log 同日「红石计时与更新队列」一节 |
| R8 | P3 | 红石不驱动门 / 活板门 / 栅栏门 / TNT / 音符盒 | 未修。根因是引擎能力缺口：求值器全在 internal，包读不到充能状态（见 AG-3） | `packs/m6_redstone.gd:16-20`；`packs/rules/rules.json`（`redstone_tags`） | 日志 442 行⑥ | ○ | 已修（2026-12-18，提交 cd4a780e）。证据：引擎新增反应方表 `rule("redstone_reactors")` 与钩子 `redstone_activate`（engine-api v0.1.30 §3.11），内容包不必读引擎内部就能对充能状态变化作出反应；vanilla 据此让橡木门、活板门、栅栏门在上升沿打开、下降沿关闭，TNT 被红石激活时换成带引信的实体（`packs/vanilla/rules/rules.json` 的 `redstone_reactors`、`packs/vanilla/m3_behaviors.gd::on_redstone_activate`）；用例 `godot/tests/unit/test_redstone_live.gd::test_lever_through_wire_opens_and_closes_door_trapdoor_and_gate`、`test_repeater_delay_holds_door_open_then_lets_it_close`、`test_lever_primes_tnt_then_fuse_counts_down_to_explosion` 等，全部走真实刻循环（实现前该套件第一批 9 条新用例全部失败，各自失败在预期的断言上）；音符盒仍不在包里（CAP-36）；日志见 decisions-log 同日「红石反应方」一节 |
| R9 | P2 | 栅栏门开关未做 | 未修。只有门与活板门两个分支 | `packs/m3_behaviors.gd:54-58` | 日志 405 行⑤ | ○ | 已修（2026-12-18，提交 cd4a780e）。证据：`packs/vanilla/m3_behaviors.gd::on_use_block` 里翻转 `open` 的分支从活板门扩大到栅栏门；用例 `godot/tests/unit/test_redstone_live.gd::test_fence_gate_toggles_by_hand`（修复前右键不被消费）；红石驱动见 R8；日志见 decisions-log 同日「红石反应方」一节 |
| R10 | P3 | 门没有铰链侧 | 未修。全仓 `hinge` 零命中 | `packs/blocks/vanilla_blocks.json`（`oak_door` 的属性表） | 日志 422 行② | ○ | 待修 |
| R11 | P3 | 骨粉仍由包按 +1 龄推进 | 未修。引擎的 2–5 步进只有测试在调 | `packs/m5_survival.gd:347`；`internal/farming_bed.gd:101` | 日志 422 行③ | ○ | 待修 |
| R12 | P3 | HUD 不画吸收之心 | 未修。生命条只读血量 | `internal/hud/hud_health.gd:28-35` | 日志 422 行④ | ○ | 待修 |
| R13 | P3 | 力量 / 虚弱留在包里 | 部分。玩家侧已进引擎，怪物侧仍逐个攻击点手写（见 AG-4） | `public/mc_player.gd:1100`；`packs/goals/rule_util.gd:67` | 日志 414 行 | ○ | 待修 |
| R14 | P3 | 鞘翅无展开姿态；烟花只有推进一种用途；末影水晶物品无使用方式；凋灵骷髅头生存无来源 | 未修 | `public/mc_player.gd:440-447, 461-473`；`packs/items/vanilla_items.json:2843-2849` | 日志 442 行①④ | ○ | 待修 |
| R15 | P3 | 开门只开 `oak_door`；实体不会随手关门；2D 寻路的危险只看四邻 | 未修 | `internal/door_opener.gd:120`；`internal/nav_scan.gd:539-549`；`internal/nav_3d.gd:451` | 日志 465 行③ | ○ | 待修 |
| R16 | P3 | 聊天历史不进存档、无自动补全 | 未修。历史是进程内静态表；输入框只处理上下键 | `internal/chat_history.gd:5-6`；`internal/hud/hud_chat.gd:55-65` | 日志 465 行② | ○ | 待修 |
| R17 | P3 | 副手槽不能换手；效果徽章无结束闪烁；触屏皮肤不列效果名字与时长 | 部分。物品栏屏内副手槽可拖入，但没有换手动作 | `public/mc_player.gd:1426-1427`；`internal/hud/hud_effects.gd:137, 288-324`；`internal/hud/hud_offhand.gd:23-28` | 日志 465 行① | ○ | 待修 |
| R18 | P3 | 村民交易屏没有等级进度 | 未修。只在标题写等级 | `internal/hud/hud_trade.gd:103-107` | 日志 465 行① | ○ | 待修 |
| R19 | P3 | 群系混合按区段取平均，边界是台阶 | 未修。有逐位置采样函数但只被区段中心调用；着色器按区段键精确匹配 | `internal/streamer.gd:579`；`internal/biome_blend.gd:6, 43`；`internal/chunk_material.gdshader:53, 61` | 日志 385 行③ | ○ | 待修 |
| R20 | P2 | 进程收尾以 0xC0000005 退出，原因未定位 | 未修、未定位。候选（推测）：静态实例不清、静态钩子表持有 Callable、静态材质 | `internal/frame_scheduler.gd:77`；`internal/chunk_view.gd:19-24` | 日志 545 行旁支③、556 行 | ○（候选 △） | 待修 |
| R21 | P3 | 入口加载阶段约 24 ms 的生成 job 峰值 | 未修。loading 档切片为 0，只有步间让出 | `internal/frame_scheduler.gd:82-85`；`public/mc_world.gd:1409-1411` | 日志 556 行 | ○ | 待修 |
| R22 | P3 | 音频：变体共用原型音；响度未逐文件归一；未经人耳试听；`calm` 未接导演；`ambience.village` 与 `entity.generic.splash` 无触发器 | 全部未修。引擎没有「变体 → 原型」别名机制，音频池只有精确匹配与通用回退 | `packs/sounds/sounds.json`；`packs/music_director.gd:11-18`；`internal/audio_pool.gd:131-139` | `docs/mc-base/audio-system.md` 154–162 行 | ○ | 待修 |
| R23 | P3 | Boss 没有专属音效 | 未修。受击、死亡走通用音，不是无声 | `packs/sounds/sounds.json` | 日志 442 行④ | ○ | 待修 |
| R24 | P3 | 只有中文翻译表 | 未修 | `packs/lang/`（仅 `zh_cn.po`） | 日志 364 行 | ○ | 待修 |
| R25 | P3 | 沙漠神殿与废弃矿井仍是盒清单；村庄只在平原生成；拼图深度未对照原版 | 未修（内容层）。引擎没有拼图装配器，装配在包里（见 CAP-28） | `packs/gen/structure_planner.gd:425-436`；`packs/rules/rules.json`（`structure_templates`） | 日志 405 行①②③ | ○ | 待修 |
| R26 | P3 | 卸包时「def 缺失冻结」未实装 | 部分。读档冻结已有；卸包仍直接 despawn；「指向已卸载包的计划刻被取消」没有归属机制（见 AG-2） | `public/mc_entities.gd:87-97, 138-140, 519-522`；`public/mc_clock.gd:49-66` | `docs/mc-base/engine-api-v0.1.md` 293 / 399 行 | ○ | 待修 |
| R27 | P3 | 负载敏感用例五条：`test_held_item::test_swing`、`test_day_one_loop::test_10_drown`、`test_w2_land_mobs::test_panda_gene_and_retaliation`、`test_play_scene::test_play_scene_smoke_six`、`test_use_climb_crawl_slip::test_use_item_release_charge_and_slot_cancel`（2026-12-18 补） | 未加固，仍是既有的间歇性失败项。本轮全量一次通过，没有复现。2026-12-18 修 C1 时五轮全量里又红了两轮：第 3 轮是熊猫那条（`实测 brown`），第 4 轮是 `test_audio_world::test_attack_hit_sounds`（`attempts=3 mob_hp=10.0 dead=false`），都单独复跑通过、未改动。其中熊猫那条的病因已查明，是概率不是负载：`packs/vanilla/mob_variants.gd::_roll_rng` 以 `hash([实体 id, 实例 id, 当前 tick])` 掷骰，`PANDA_BROWN_ODDS` = 16，1/16 给出 `brown`，而 `test_w2_land_mobs.gd:358` 只认六种性格；修法是与 `test_w6_equipment_textures_lightning.gd:313` 同口径（接受 `brown`），或断言前把基因固定成六性格之一。其余三条仍未锁定根因。2026-12-18 红石电学语义对齐（CAP-10，提交 8974855a）的第一轮全量里，`test_swing`（110 行得 5 期望 6，签名同前）与新登记的 `test_use_item_release_charge_and_slot_cancel`（176 行「切格中断 → 不触发释放」得 1 期望 0）各失败一次，第二轮全量通过，两条都未改动。后者的病因已查明，是用例自己的竞态：`_ticks(n)` 数的是物理帧（`n × 3` 帧加一个渲染帧）而不是时钟刻，负载高时一个渲染帧之后要补跑 4 个以上物理步，「切格」到「松开」之间跨了 2 刻——第 1 刻把蓄力清零并记住新格，第 2 刻又在新格上蓄了 1 刻，松开就触发释放；被断言的 `public/mc_player.gd::_charge_tick` 没有改。单独复跑 3 轮全过；20 个逻辑核上开 60 个忙循环、只跑该套件，3 轮里复现 1 轮。同一负载下 `test_held_item::test_swing_loop_while_held` 也失败过一次（得 4 期望 5），同属数物理帧的竞态。修法方向：切格与松开放在同一刻内完成（不隔着按物理帧数的等待），或改按 `Mc.clock.tick_count` 等刻再断言 | `godot/tests/unit/test_held_item.gd`、`test_day_one_loop.gd`、`test_w2_land_mobs.gd`、`test_play_scene.gd`、`test_use_climb_crawl_slip.gd` | 日志 385 行④、545 行旁支①；同日「红石电学语义对齐原版」一节验证⑥ | —（前四条未复核；第五条 ★，`_charge_tick`、用例的 `_ticks` 与 `McClock` 已读） | 待修 |
| R28 | P3 | `import-vanilla --verify` 报 `raw/textures/entity/chest` 数量漂移（磁盘 7 张、清单 10 张） | 本次没有核对 | `godot/tools/import-vanilla.mjs`；`packs/raw-manifest.json` | 日志 422 行⑤ | —（未核对） | 待修 |
| R29 | P3 | 末影龙：栖停是悬停在圆心上方；没有龙息、碰撞推击、阶段性落地；出口门固定在落点 | 未修 | `internal/boss_runtime.gd:216, 225-233, 347` | 日志 442 行② | ○ | 待修 |
| R30 | P3 | 末影水晶死亡不产生爆炸；凋灵头颅只直线飞行、没有蓝色头颅、不破坏方块 | 未修 | `internal/boss_runtime.gd:313-318, 357-373`；`public/mc_entity.gd:1065-1067` | 日志 442 行③ | ○ | 待修 |
| R31 | P3 | 非玩家实体不穿梭传送门 | 未修。实体脚本全文没有传送门检测，运行期只收玩家 | `public/mc_entity.gd`；`internal/portal_runtime.gd:237-269` | 日志 442 行⑦ | ○ | 待修 |
| R32 | P2 | 实体入档规则 | 部分。regen 门控在；但存档时 `leashed_to`（存的是玩家对象）与 `rider` 被丢弃，读档后重连的分支永远走不到（同 D5） | `public/mc_entities.gd:68-71, 431-451`；`public/mc_save.gd:355-357` | 日志 340 行 | ○ | 待修 |
| R33 | P2 | Molang 动画保真：文档记「跳过率 26.5%」 | 与现状不符：烘焙清单实测 1146 条轨里跳过 791 条（69%）。不支持的主要是 `pre_animation` 变量与未登记的 query（690 轨）、结构成员、复合表达式；另有名字大小写不归一（见 CAP-33） | `godot/tools/molang/lexer.mjs:30-32`；`packs/models/BAKE_MANIFEST.json` | `docs/mc-base/m1-report.md` 79 行、`docs/mc-base/facts/molang-census.md` | ○ | 待修 |
| R34（补号） | P3 | M1 的 A1–A8 机械比对器 `day_one_compare.gd` | 未做，仓库里没有这个文件。原件把它放在「登记过、其实已经修了」表里，但那一行写的是未做，这里按未修登记 | 仓库无此文件；人工清单在 `docs/mc-base/po-playtest-checklist.md` | `docs/mc-base/m1-report.md` 70 行⑨ | —（未复核） | 待修 |
| R35（补号） | P3 | G3 静态检查：gdlint 已落地，热循环类型化未做 | 部分未做 | `godot/.gdlintrc` | `docs/mc-base/m1-report.md` 68 行 | —（未复核） | 待修 |

## 4. 未实现或半实现的引擎能力（CAP）

| 编号 | 域 | 严重度 | 能力 | 现状与根因 | 代码位置 | 等级 | 状态 |
|---|---|---|---|---|---|---|---|
| CAP-01 | 存档 | P1 | 原子写、带成败位的保存事件、坏档拒开 | 已修（同 A3 + A8）：写盘先写临时文件再换名；成败经 `save()` / `end_world()` 的 Signal 返回，失败另有内部事件 `mc:save_failed [slot, kind]`；读不出的存档拒绝开局、原文件不动 | `internal/save_format.gd`；`internal/save_status.gd`；`public/mc_save.gd`；`public/mc_game.gd` | ★ | 已修（2026-12-18，提交 a6ea1ce6） |
| CAP-02 | 存档 | P2 | 关窗保存 | 缺失 | 见 A10 | ★ | 待修 |
| CAP-03 | 存档 | P2 | 通用计划刻队列 | 缺失。时钟、流体、红石三套互不相通；红石计时已存进方块数据（见状态），漏斗冷却本来就在方块数据里，时钟与流体仍不进存档 | `public/mc_clock.gd:15`；`internal/fluid_engine.gd:17-22`；`internal/redstone_runtime.gd:30`；`internal/automation_rails.gd:39-40` | ○（时钟部分 ★） | 红石部分已修（2026-12-18，提交 e0ae0cc0）：火把 / 中继器 / 按钮 / 侦测器的计时存进方块数据的保留键 `mc:tick`，随存档与切层走，读档后按剩余刻数继续（证据见 R7）；数据形状按通用计划刻队列将来的需要定（位置 + 种类 + 触发刻）；2026-12-18 起计时种类多了火把烧毁后的重试（`torch_restart`）与受触碰方块的熄灭（`touch_unlit`），中继器的条目另带目标态（提交 `8974855a`）。时钟与流体仍各管各的、仍不进存档，通用队列待修 |
| CAP-04 | 维度 | P3 | 带维度的行为属性、事件载荷带层 | 缺失。`LayerDefs` 只读 5 个视觉 / 生成字段；包里按坐标键的状态会跨层撞在一起（熔炉） | `internal/layer_defs.gd:23-50`；`public/mc_world.gd:510`；`packs/vanilla_pack.gd:65` | ○ | 待修 |
| CAP-05 | 命令 | P3 | 选择器、目标、权限、命令方块 | 缺失，只有 12 条加 custom | `internal/command_engine.gd:60-85` | ○ | 待修 |
| CAP-06 | 方块 | P2 | 含水；可燃性；`requires_tool` / 工具等级（现靠包标签）；滑度；推动反应；按状态的硬度与发光 | 字段缺失，`variants` 全空 | `public/mc_block_def.gd:4-25` | ○ | 待修 |
| CAP-07 | 方块 | P3 | 对未加载的邻居补发更新 | 缺失，直接返回 | `internal/block_updates.gd:210-211` | ○ | 待修 |
| CAP-08 | 随机刻 | P3 | 火传播与熄灭、树叶衰减、冰雪融化、菌丝蔓延、降水成冰雪 | 没有机制落点。现有落点只有草、树苗、竹、海龟蛋、作物、耕地；降水只给种类、不改方块 | `internal/random_tick.gd:133, 157-166`；`packs/vanilla_pack.gd:153-157`；`internal/weather.gd:182` | ○ | 待修 |
| CAP-09 | 流体 | P3 | 读档续流（队列只在内存）；岩浆分层；岩浆横向入水成石；悬空源格仍横向扩散 | 部分 | `internal/fluid_engine.gd:283-285, 397-407` | ○ | 待修 |
| CAP-10 | 红石 | P3 | 红石线形状语义（十字交叉不导通、斜坡连接）；火把烧毁；准连通性 | 已修（见状态）。修复前：六邻洪泛，振荡器永动 | `internal/redstone_engine.gd:295-310, 340`；`internal/redstone_runtime.gd:410-415, 485` | ○ | 已修（2026-12-18，提交 `8974855a`）。证据：红石线带四个方向属性 `north / south / east / west`（取 `side / none / up`）后按形状工作——形状由 `internal/redstone_engine.gd::wire_shape` 算（连向哪些角色由 `rule("redstone_wire_connect")` 给），网络只沿「两端互连」走（`_collect_network`），电只传到线指向的格与线脚下那一格（`_wire_feeds`），能连一格高的斜坡、被导电方块切断；火把烧毁读 `rule("redstone_torch_burnout")`（vanilla 60 刻 / 8 次 / 160 刻后重试），重试计时存方块数据随存档走（`internal/redstone_runtime.gd::_torch_blocked`、`_torch_apply`、`_torch_restart`）；准连通性读 `rule("redstone_qc")`（vanilla 活塞 / 发射器 / 投掷器），只做立即型（`internal/redstone_engine.gd::qc_powered`，运行期 `_piston` / `_container` 并入、`_fan_out` 补唤醒）。用例 `godot/tests/unit/test_redstone_live.gd::test_wire_lines_crossing_over_a_block_do_not_conduct`、`test_wire_climbs_one_block_slope_and_conductor_above_cuts_it`、`test_fast_torch_oscillator_burns_out_then_recovers_and_burns_again`、`test_torch_burnout_state_survives_save_and_load`、`test_piston_dispenser_and_dropper_answer_quasi_connectivity`，`godot/tests/unit/test_redstone_engine.gd` 的形状、连接、指向、准连通性 7 条静态用例（实现前这批新用例全部失败）；数值出处 `facts/redstone-vanilla-1.21.4.md` 的 FG8、FG9、FP8、FT1–FT5、FT7；日志见 decisions-log 同日「红石电学语义对齐原版」一节。没做的：更新型准连通性（BUD）、烧毁的冒烟粒子（CAP-41） |
| CAP-11 | 容器 | P3 | 双箱联动、潜影盒、矿车容器、发射器行为表 | 缺失。一格一箱，发射器行为写死 | `public/mc_world.gd:717-729`；`internal/automation_rails.gd:174-184` | ○ | 部分纳入计划：发射器行为表走 WP-07、矿车容器走 WP-09；双箱联动与潜影盒仍待修 |
| CAP-12 | 爆炸 | P3 | 「只伤实体」「起火」模式；水吸收射线；半径随威力 | 缺失。半径固定 8、步长 0.5，弹坑远大于原版 | `internal/explosion.gd:6, 9, 10, 26` | ○ | 待修 |
| CAP-13 | 玩家 | P3 | 冒险模式、旁观模式 | 缺失，只有生存与创造 | `internal/command_engine.gd:94-100`；`public/mc_player.gd:227` | ○ | 待修 |
| CAP-14 | 玩家 | P3 | 换手（F）；自动跳跃 | 缺失。动作表里没有换手 | `public/mc_player.gd:1426-1427` | ○ | 待修 |
| CAP-15 | 生存 | P2 | 食物效果（腐肉 / 河豚 / 蜘蛛眼中毒、金苹果）；饮用时长 | 缺失。`food` 只有饱和与营养两个值，18 个钩子里没有进食相关钩子；饮用与进食共用同一个时长 | `public/mc_item_def.gd:6`；`public/mc_player.gd:1530` | ○ | 待修 |
| CAP-16 | 战斗 | P3 | 弩、钓竿、重锤零行为；三叉戟只有近战；盾牌没有冷却与破盾 | 部分 | `packs/items/vanilla_items.json:1504`；`public/mc_player.gd:951, 1288` | ○ | 待修 |
| CAP-17 | 附魔 | P3 | 只有保护、摔落缓冲、力量、无限被读到；火焰、爆炸、弹射物保护、火矢、冲击、荆棘、水下呼吸无行为 | 部分 | `internal/equipment_combat.gd:27-29`；`public/mc_player.gd:1622-1630` | ★ | 待修 |
| CAP-18 | 死亡 | P3 | 死亡原因 | 缺失。`player_died` 只带玩家，死亡屏没有死因 | `public/mc_player.gd:954-955`；`internal/hud/hud_death.gd:9-15` | ★ | 待修 |
| CAP-19 | 物品 | P2 | 公开的「消耗手持物耐久」接口 | 缺失。包里有三份各自实现的耐久逻辑，行为不一致 | 见 C6 | ○ | 待修 |
| CAP-20 | 经验 | P3 | 经验球合并 | 缺失。合并只对掉落物生效，刷怪塔实体数会膨胀 | `public/mc_entity.gd:966-967` | ★ | 待修 |
| CAP-21 | 配方 | P2 | `crafting_special_*`、切石、锻造台、营火、高炉、烟熏炉；结果带 data；容器返还；燃料用标签 | 缺失。只有 4 类 | `public/mc_recipes.gd:21-24, 119`；`internal/hud/hud_crafting.gd:45, 85-93` | ○ | 待修 |
| CAP-22 | 渲染 | P3 | 水面 14/15 高度、坡面与流向；群系逐顶点插值；custom 几何的 AO / 邻面剔除 / 异步；区段棱角采样邻区段；手持方块六面贴图 | 缺失或部分。水面是满格；手持方块六面都用物品图标 | `internal/chunk_mesher.gd:219-224, 398-423`；`internal/custom_mesher.gd:214`；`internal/held_item.gd:89-93` | ○ | 待修 |
| CAP-23 | 渲染 | P3 | 定向不透明度 | 机制在，包里没启用（`opacity_partial` 为空表） | `internal/light_engine.gd:50-53`；`packs/rules/rules.json:384` | ○ | 待修 |
| CAP-24 | HUD | P3 | 触屏动作栏、聊天入口 | 机制在，零内容：没有任何动作带 `touch_button` | `public/mc_input.gd:69-78` | ○ | 待修 |
| CAP-25 | HUD | P3 | 聊天 | 只是命令台：没有纯文本消息、补全、持久化；纯文本会被当命令报「未知命令」 | `internal/hud/hud_chat.gd:48-53`；`internal/command_engine.gd:19-20, 85` | ○ | 待修 |
| CAP-26 | HUD | P3 | 调试屏只有 8 行且无底色；创造目录没有分类页签与滚轮翻页 | 部分 | `internal/hud/hud_debug.gd:39-48`；`internal/hud/hud_creative.gd:7-12, 140-143` | ○ | 待修 |
| CAP-27 | 设置 | P3 | 语言、按键映射、触屏灵敏度、全屏、视场角；分辨率只写不回读 | 缺失。现在只有 9 个键 | `internal/settings.gd:10-20`；`internal/hud/hud_pause.gd:74, 137` | ○ | 待修 |
| CAP-28 | 结构 | P3 | 拼图装配器 | 引擎没有，包里自写，别的包复用不了 | `packs/gen/structure_planner.gd:425-436` | ○ | 待修 |
| CAP-29 | 实体 / AI | P3 | 实体乘实体（蜘蛛骑士那种「坐骑自主行动」） | 部分。只有玩家一个乘客、无偏移；被骑时坐骑自己的 AI 跳过 | `public/mc_entity.gd:302, 764-766`；`public/mc_player.gd:1238` | ★ | 待修 |
| CAP-30 | 实体 / AI | P3 | 跨物种繁殖（骡子） | 缺失，种类不同直接返回 | `internal/mount_breed.gd:67` | ○ | 待修 |
| CAP-31 | 实体 / AI | P2 | 寻路对「门」的认知 | 部分。3D 寻路只认门与梯子，开着的栅栏门 / 活板门不可走；2D 回落把任何非空 hitbox 都当墙，连开着的门也算 | `internal/nav_3d.gd:159-171`；`internal/nav_scan.gd:178-185, 479-481` | ○ | 待修 |
| CAP-32 | 实体 / AI | P2 | 生物自动上台阶 | 缺失，只有玩家有 | 见 D6 | ○ | 待修 |
| CAP-33 | 动画 | P2 | Molang：`pre_animation` 变量、未登记的 query、结构成员、复合表达式、`lerprotate`、名字大小写 | 缺失。运行期没有求值器，动画全靠离线预采样，跳过的轨保持绑定姿态 | `godot/tools/molang/lexer.mjs:30-32`；`godot/tools/molang/parser.mjs:123`；`packs/models/BAKE_MANIFEST.json` | ○ | 待修 |
| CAP-34 | 帧率 | P3 | 与物理帧率解耦 | 隐患。时钟写死每刻 3 个物理帧，速度统一乘 20，只在 60 物理帧下成立；AI 没有 tick 预算，只靠距离门 | `public/mc_clock.gd:8`；`internal/ai_tuning.gd` | ○（时钟常量 ★） | 待修 |
| CAP-35 | 红石 | P2 | 可变强度的电源：阳光探测器、陷阱箱、测重压力板、标靶、tripwire与tripwire 钩、避雷针 | 缺失。引擎没有「强度由数据给出的电源」这一类角色，比较器也只会读容器；包里对应方块多数不在 | `internal/redstone_engine.gd:25-56`；`packs/blocks/vanilla_blocks.json` | ★ | 纳入计划：WP-11（[redstone-completeness-plan](redstone-completeness-plan.md) §4.13），2026-12-18 |
| CAP-36 | 红石 | P2 | 可被红石驱动的功能方块：TNT 引爆、音符盒、钟、铜灯、铁门与铁活板门 | 缺失。TNT 的红石引爆已修（见状态）；音符盒、铜灯、铁门不在包里；钟只有方块没有行为（门与栅栏门见 R8、R9） | `packs/m3_behaviors.gd:59-64`；`packs/blocks/vanilla_blocks.json` | ★ | 部分已修（2026-12-18，提交 cd4a780e）：TNT 的红石引爆已做，证据见 R8；音符盒、钟、铜灯、铁门与铁活板门仍缺，归 WP-10（[redstone-completeness-plan](redstone-completeness-plan.md) §4.12） |
| CAP-37 | 红石 | P2 | 铁轨形状：弯道、斜坡、放置时自动连接；T 字口受红石转动；激活铁轨的行为 | 缺失。铁轨只有 `axis` 两个取值；`rail_kind_of` 认得激活铁轨，但没有任何代码处理它 | `internal/redstone_runtime.gd:165-189`；`tools/bake-vanilla-blocks.mjs:273-274` | ★ | 纳入计划：WP-08（[redstone-completeness-plan](redstone-completeness-plan.md) §4.10），2026-12-18 |
| CAP-38 | 红石 | P3 | 矿车变体：箱子、漏斗、TNT、动力矿车 | 缺失。只有普通矿车一种实体；带容器的实体没有库存机制 | `packs/entities/minecart.tres`；`public/mc_world.gd:719` | ★ | 纳入计划：WP-09（[redstone-completeness-plan](redstone-completeness-plan.md) §4.11），2026-12-18 |
| CAP-39 | 红石 | P3 | 活塞时序：起始延迟、伸出耗时、伸出中掉电的吐块、推动实体 | 缺失。活塞瞬时到位，路径上的实体不受影响 | `internal/redstone_runtime.gd:481-514`；`internal/piston_engine.gd:78-112` | ★ | 纳入计划：WP-06（[redstone-completeness-plan](redstone-completeness-plan.md) §4.8），2026-12-18 |
| CAP-40 | 红石 | P3 | 幽匿感测体与振动系统 | 缺失。引擎没有振动事件与频率表，包里也没有幽匿方块 | 全引擎无相关代码 | ○ | 不纳入红石线（[redstone-completeness-plan](redstone-completeness-plan.md) §3.8、§6），待振动系统立项 |
| CAP-41 | 红石 | P3 | 红石矿石点亮的例外与粒子；火把烧毁的冒烟粒子 | 部分。2026-12-18 起红石矿石受触碰点亮（`lit` 属性、光 9、`redstone_touch_lit_ticks` 刻后熄灭，提交 `8974855a`）；原版的例外只做了投射物——潜行的玩家、潜影贝、末影龙踩上也会点亮；点亮时与再次交互时的粒子没有做；包里没有深板岩红石矿石。火把烧毁不冒烟 | `internal/redstone_runtime.gd`（`_tick_touch`）；`packs/rules/rules.json`（`redstone_touch_lit`）；`internal/particle_engine.gd` | ★ | 待修 |

## 5. 架构与门禁缺口（AG）

| 编号 | 严重度 | 缺口 | 现状与根因 | 代码位置 | 等级 | 状态 |
|---|---|---|---|---|---|---|
| AG-1 | P2 | 引擎零内容失守，且没有门禁 | 引擎里有 25 处 `minecraft:` 字面量，分布在 7 个文件；T3 只扫数字字面量，字符串 id 拦不住；另有一批数值虽在 T3 白名单里，但绕过了规则表（见 D11）。后果：第三层内容包想用自己的箭、闪电或群系名，得借 `minecraft:` 命名空间才能工作 | `internal/automation_rails.gd:7-15`（9 个）、`internal/mesh_gen_bridge.gd:280`（9 个）、`public/mc_player.gd:1607, 1632`、`internal/weather.gd:271`、`internal/spawn_engine.gd:7`、`internal/villager_raid.gd:7`、`internal/hud/hud_trade.gd:7`；`test/mc-engine/t3-zero-pack-numbers.test.js` | ★ | 部分纳入计划：`internal/automation_rails.gd` 的 9 处随 WP-07 迁进规则表；其余文件与零内容门禁（TG-09）仍待修 |
| AG-2 | P2 | 没有通用计划刻队列 | 时钟、流体、红石各自维护延迟，只有时钟那套支持取消；红石那套已随存档（同 CAP-03），时钟与流体仍不随存档 | `public/mc_clock.gd:15, 49-66`；`internal/fluid_engine.gd:17-18`；`internal/redstone_runtime.gd:30` | ○（时钟部分 ★） | 红石部分已修（2026-12-18，提交 e0ae0cc0）：见 CAP-03；通用队列仍待修 |
| AG-3 | P2 | 包读不到红石充能状态 | 红石求值全在 internal，包不能引用，所以门、TNT、音符盒做不了红石驱动（同 R8） | `public/mc_world.gd:90, 152, 326, 546`（只有私有的 `_redstone`） | ○ | 已修（2026-12-18，提交 cd4a780e）。证据：不加公开成员——`rule("redstone_reactors")`（方块 id 或 `#标签` → `{prop, mode}`）登记哪些方块要跟踪充能，沿上先问钩子 `redstone_activate(pos, state, power, prev_power)`、再按表改属性（`internal/redstone_engine.gd::reactor_spec`、`internal/redstone_runtime.gd::_reactor`）；engine-api v0.1.30 §3.11 的钩子表与 `rule` 段；用例 `godot/tests/gate/test_t4_trial_pack.gd::test_redstone_activate_hook_fires_on_real_power_edge`（四个实参走真实供电沿）、`godot/tests/unit/test_redstone_live.gd::test_redstone_activate_hook_is_asked_first_and_true_means_handled`；零包缺省空表（`godot/tests/gate/test_t3_zero_pack.gd`）；`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56。计划 §3.1 的「什么情况下才扩容」不变；日志见 decisions-log 同日「红石反应方」一节 |
| AG-4 | P3 | 引擎缺怪物攻击的统一伤害管线 | 玩家近战伤害在引擎，怪物近战在各 goal 里各自算，力量 / 虚弱、抢夺这类修饰只能逐处手写（同 R13） | `packs/goals/melee_attack.gd`；`packs/goals/rule_util.gd:67`；`public/mc_player.gd:1100` | ○ | 待修 |
| AG-5 | P2 | `generation` 一个原因承担了两种语义 | 「不结算掉落」和「不通知任何人」被绑在一起，活塞一用就出问题（E2、E3、R3） | `public/mc_world.gd:295-305`；`internal/piston_engine.gd:134-139` | ★ | 已修（2026-12-18，提交 e5ce045a）。证据：新增编辑原因 `moved` 承担「不结算掉落但要通知」，`generation` 只在生成期使用，两者不再共用一个原因；engine-api v0.1.29 的 §3.1 与 §3.10 的 cause 清单同步改对（§3.10 此前把 `generation` 列在会发 `block_edited` 的 cause 里，代码从不为它发）；用例同 E2、E3、E8；日志见 decisions-log 同日「活塞移动：被推入相邻区块的方块随存档保留」一节 |
| AG-6 | P3 | 规则表死键 | `bee_sting_damage`、`bee_die_on_sting`、`layer_defs.*.coord_scale / ultrawarm` 引擎与包都不读 | `packs/rules/rules.json:261-262, 870-872`；`internal/rule_defaults.gd` | ○ | 待修 |
| AG-7 | P3 | `npm run lint` 在 HEAD 上是红的，且这个检出里没有开发依赖、跑不了 | 用仓库的 `eslint.config.mjs` 实跑 `eslint .`：595 条错误 + 6 条警告，分布在 19 个文件（`test/mc-engine/**` 17 个文件 342 条，以 `indent`、`max-len`、`brace-style` 为主；`tools/a1a8-compare.mjs` 253 条；`godot/export/web/index.js` 6 条警告）。`package.json` 只装开发期 lint 工具，仓库里没有 `node_modules`，decisions-log 里近几节的验证都没有它的记录；AGENTS.md 把这套硬规则的适用范围限定在旧网页版的 `js/` `css/` `index.html`，而配置里的 `test/**/*.js`、`tools/**/*.mjs` 两块把 Godot 版的测试与工具也扫了进去。修 C1 时在包装器新增的 14 行按该配置有 5 条 `indent`（沿用同文件既有写法），未改。怎么收口由 PO 定：把这两块的范围收窄到旧网页版的文件，或立一条只减不增的棘轮后整体清一遍 | `eslint.config.mjs`（`test/**/*.js`、`tools/**/*.mjs` 两块）；`test/mc-engine/godot-headless.test.js` | ★（仓库外临时装 ESLint 10 实测） | 待修 |

## 6. Godot 版 Web 导出端（WEB）

只涉及 Godot 版自己的浏览器导出（iPad），只看桌面版可以跳过这一节。

| 编号 | 严重度 | 条目 | 现状与根因 | 代码位置 | 等级 | 状态 |
|---|---|---|---|---|---|---|
| WEB-1 | P3 | JS 生成桥在默认 `overworld` 剖面下不再参与生成，只剩网格 | 桥只会复刻旧的平原四件套，群系 / 结构没有搬进 JS | `internal/mesh_gen_bridge.gd:280-286, 599-612` | ○ | 待修 |
| WEB-2 | P3 | 浏览器导入存档只认 `.zip`，整份文件经 base64 过桥，内存约翻倍，没有分块 | 整份读成字节后一次性过桥 | `internal/save_web_import.gd:11, 28-34` | ○ | 待修 |
| WEB-3 | P3 | 安全区 API 没实现，皮肤用设计常量留白；导出页没有 `viewport-fit=cover` | 文档记为设计决定，是否要做需决策 | `internal/hud/hud_layout.gd:26`；`godot/export/web/index.html:5`；`docs/mc-base/engine-api-v0.1.md` 413 行 | ○ | 待修 |
| WEB-4 | P3 | Web 软键盘关着，iPad 上聊天、改名、目录搜索可能无法输入 | 导出预设里实验性虚拟键盘未开 | `godot/export_presets.cfg:20` | △ | 待修 |

## 7. 测试覆盖缺口（TG）

只列会漏掉上面缺陷的缺口。关联到第 1 节六条的，建议随对应问题的单独处理一起补用例。

| 编号 | 严重度 | 缺口 | 根因（现有用例为什么漏） | 关联 | 证据位置 | 等级 | 状态 |
|---|---|---|---|---|---|---|---|
| TG-01 | P3 | 实体保存：没有「读档后没去的区块里的实体，再存档还在」的用例；没有骑乘中死亡再重生 | 现有用例没有「存档 → 读档 → 再存档」的往返；骑乘与死亡分属两套件，没有交叉用例 | A1（已修）、C2 | `godot/tests/unit/test_death_respawn.gd`、`test_mount_breed_tame.gd` | ○ | 部分补上（2026-12-18）：「存档 → 读档 → 不去那个区块 → 再存档 → 再读档」的往返已有用例（`test_dimension_layers.gd` 6 例、`test_high_risk_bugfix.gd` 1 例，见 A1）；骑乘中死亡再重生（C2）仍没有用例 |
| TG-02 | P3 | 存档：写盘失败 / 磁盘满、坏 meta 时开世界、新世界时钟归零、未注册片段往返，全部没有用例 | 这些分支没有被任何用例触发：写盘失败要注入故障，坏 meta 要构造文件，时钟归零要在同一进程里连开两个世界 | A3 + A8（单独处理）、A7、A9 | `godot/tests/unit/test_save.gd:191-228`（坏列用例只断言不崩）、`test_save_archive.gd`、`test_save_v2_migration_chunks.gd` | ○ | 部分补上（2026-12-18）：写盘失败（整存、列卸载、只有 meta 写不进）与坏 meta 开世界已有用例（`test_save.gd` 6 例、`test_save_archive.gd` 1 例、`test_hud_title.gd` 1 例、`test_play_scene.gd` 1 例，故障注入写法见 engine-modules 同日一节）；新世界时钟归零（A9）与未注册片段往返（A7）仍没有用例 |
| TG-03 | P3 | 死亡：只在 `damage()` 后同步断言，没有「死亡 → 推进 20 帧 → 背包仍空、等级仍 0」 | 用例在 `damage()` 之后立即断言，没有推进帧去观察实体的拾取 tick | C1（已修） | `godot/tests/unit/test_death_respawn.gd` | ○ | 补上（2026-12-18）：`test_dead_player_picks_up_nothing_until_respawn` 以真实开局的 `Mc.game.player` 死亡后推进 20 刻，断言背包仍空、等级与点数仍为 0、没有一次拾取、掉落物与经验球仍在死亡位置，重生后走近才拾取（见 C1） |
| TG-04 | P3 | 活塞：11 例全部直调引擎函数、布景走 `generation`，没有运行期路径和跨区块推入加存读档 | 用例直调引擎函数，布景走 `generation`，没有经过运行期的放头 / 收头路径，也没有存读档 | E2、E8 | `godot/tests/unit/test_piston_engine.gd` | ○ | 已修（2026-12-18，提交 e5ce045a）。证据：`godot/tests/unit/test_piston_engine.gd` 11 → 15 例，新增 4 例走结算路径（`_flush_edits`），含跨区块推入加存读档往返；`godot/tests/unit/test_redstone_live.gd` 14 → 17 例，新增 3 例走真实刻循环的放头 / 收头（短脉冲吐块、沙下落、回拉数据保留与 `moved` 事件）。既有 11 例仍直调引擎函数——它们测的是推拉解析本身，保留作单元用例。`godot/tests/unit/test_piston_engine.gd` 登记进 `test/mc-engine/godot-headless.test.js` 的 `SHARED_USER_DIR`（读写 23 号槽）。 |
| TG-05 | P3 | 支撑：没有同种叠放用例；竹子生长用例在随机刻后不推进刻 | 没有同种叠放的布景；竹子用例在随机刻之后不推进刻，支撑检查还没跑就断言了 | R2 | `godot/tests/unit/test_w8_ecology_blocks.gd:226-227` | ○ | 待修 |
| TG-06 | P3 | 触屏：用例都直调三参数的处理函数或喂全局坐标，真实信号链与局部坐标路径没测到；点按用例的夹具每帧调 `_touch_frame()` | 用例直调三参数的处理函数或喂全局坐标，没有走真实的输入信号；点按用例的夹具每帧调 `_touch_frame()`，与生产路径不一致 | R4、F4 | `godot/tests/unit/test_hud_touch_screens.gd:177, 188`、`test_pad_touch_hud_e2e.gd:149`、`test_player_touch_tap.gd:44-46` | ○ | 待修 |
| TG-07 | P3 | 光照：没有「邻列预光照完成后已提交网格的边界光」用例；跨区块光照变化只断言不偏亮，偏暗仅打印 | 只验几何重建，没有验边界光的数值；偏暗只打印不断言 | R1 | `godot/tests/unit/test_streaming.gd:148-152`、`test_light_incremental.gd:307-308` | ○ | 待修 |
| TG-08 | P3 | 铁砧只测 2+2 与 3+1，没有 5+5；酿造只酿一次 | 只测了 2+2 与 3+1，没有上限附近的组合；酿造只酿一次，重复投放的路径没走到 | C4、C5 | `godot/tests/unit/test_enchant_anvil_grindstone.gd`、`test_status_effects_brewing.gd` | ○ | 待修 |
| TG-09 | P3 | 引擎零内容没有任何门禁 | 门禁只扫数字字面量，字符串 id 没有人写过检查 | AG-1 | `test/mc-engine/`（没有零内容检查） | ★ | 待修 |
| TG-10 | P3 | 远距消失：直接调 `_tick_mob()`，绕过了冻结门，真实的 tick 路径没覆盖 | 用例直接调 `_tick_mob()`，绕过了 `_frozen` 门 | D1（单独处理） | `godot/tests/unit/test_spawning_cap.gd:68-70` | ○ | 待修 |
| TG-11 | P3 | 龙死后重生：只在主世界层断言龙数为 0 | 只在主世界层断言龙数为 0，没有在末地层推进刻 | D2（单独处理） | `godot/tests/unit/test_boss_fight_live.gd:261-262` | ○ | 待修 |
| TG-12 | P3 | 存档往返：拴绳、骑乘、血量、掉落物存活时间都没有往返用例 | 只测了 `_is_persistent` 的布尔值，没有做数据往返 | D5、D9、R32 | `godot/tests/unit/test_high_risk_bugfix.gd:252-260` | ○ | 待修 |
| TG-13 | P3 | 投射物：只直调命中函数，没有射手排除、朝下射、卡墙后挖方块 | 只直调命中函数，没有经过射线的真实路径 | D8 | `godot/tests/unit/test_w1_engine_ai_base.gd:281-312` | ○ | 待修 |
| TG-14 | P3 | Molang：跳过率没有质量门禁，烘焙清单漂移不会报红 | 烘焙工具的 `--verify` 不比对跳过率，清单漂移不会报错 | R33、CAP-33 | `godot/tools/molang/`；`packs/models/BAKE_MANIFEST.json` | ○ | 待修 |
| TG-15 | P3 | 测试调度：`test_tree_fall_visual` / `test_tree_fell_plants` / `test_tree_fell_species` 没有登记基准耗时权重（全量日志里的 `WARN 未知权重 3 项`） | 三个套件是后来新增的，没有登记进 `BASELINE_SEC` | — | `test/mc-engine/godot-headless.test.js`（`BASELINE_SEC`） | ★（日志所见） | 已修（2026-12-18，提交 0356dd6c）：三条权重登记为 8 / 5 / 4 s（取自全量 junit 的套件耗时），全量日志不再报 `WARN 未知权重` |
| TG-16 | P2 | 测试调度：三个会删光共享存档槽的脚本没登记进 `SHARED_USER_DIR`，在别的 worker 里与 worker 0 的存档用例跨进程互踩 | `test_tree_fall_visual` / `test_tree_fell_plants` / `test_tree_fell_species` 每个用例前后调 `_WorldReset.reset_all(self, true)`（删光 `user://mc/` 下全部槽目录），而四个 GUT worker 共用同一个 `user://` 沙盒；没登记就被分到 worker 1–3，worker 0 的 `test_pause_settings::test_6_save_and_quit`、`test_play_scene::test_play_scene_title_play_resumes_selected_slot` 因此间歇性失败（「存档已写 slot 1」「saved_tick 保持最新」） | 修 C1 期间连续两轮全量撞上 | `test/mc-engine/godot-headless.test.js`（`SHARED_USER_DIR`） | ★（受控复现） | 已修（2026-12-18，提交 0356dd6c）：三个脚本登记进 `SHARED_USER_DIR`；包装器新增静态守卫用例「GUT 分桶守卫」，未登记的脚本报红并列名。修复后的第 3、4、5 轮全量里存档用例再没失败过。代价：worker 0 因此成为最长的一桶（34 个脚本、约 532 s，其余 365–491 s），全量墙钟多出约 38 s；三个脚本本身的清库方式没动。日志见 decisions-log 同日「死亡后不吸回掉落物」一节 |
| TG-17 | P3 | 红石：没有「由玩家放下中继器 / 比较器 / 漏斗」的朝向用例；没有按刻数断言比较器 / 发射器 / 投掷器延迟的用例；没有计时器随存档与切层往返的用例 | 现有用例都用 `edit` 直接摆方块，不走放置路径；延迟只测了火把与中继器；计时器随存档与切层的往返用例已补（见状态） | E15–E17、E21、R7 | `godot/tests/unit/test_redstone_live.gd`、`test_redstone_engine.gd` | ★ | 纳入计划：WP-00（[redstone-completeness-plan](redstone-completeness-plan.md) §4.2），2026-12-18 起各包自带。部分补上（2026-12-18，提交 e0ae0cc0）：计时器随存档与切层往返的用例已有（`godot/tests/unit/test_redstone_live.gd`：火把 / 中继器 / 按钮 / 侦测器的存读档、列未就绪、没有 `mc:tick` 的旧档、切层往返、数据带着计时换格，共 8 例，见 R7）；玩家放置朝向与比较器 / 发射器 / 投掷器按刻断言的用例仍缺。再补（2026-12-18，提交 `8974855a`）：烧毁状态存读档往返（`test_torch_burnout_state_survives_save_and_load`）、侦测器延迟与脉宽按刻断言（`test_observer_waits_two_ticks_then_pulses_for_two_ticks`）、中继器锁定期间计时的三条按刻用例；玩家放置朝向与比较器 / 发射器 / 投掷器延迟的按刻用例仍缺 |

## 8. 已过期登记备查（实际已修，但文档里仍写着未修）

| 登记项 | 登记位置 | 实际情况 | 证据 | 后继 |
|---|---|---|---|---|
| 树叶按不透明立方体网格化 | 日志 385 行② | 大部分已修：7 种树叶叶间不剔面 | `godot/tools/bake-vanilla-blocks.mjs:281-284`；`internal/chunk_mesher.gd:257` | 残留登记为 B10 |
| 红石灯没有电力模拟 | 日志 422 行① | 已修 | `internal/redstone_runtime.gd:360-361`；`godot/tests/unit/test_redstone_live.gd:97-116, 177-198` | — |
| T8 别名式 seam 盲区 4 处 | `docs/mc-base/m1-report.md` 68 行 | 已修 | `test/mc-engine/t8-internal-seam.test.js:54-88` | `docs/mc-base/engine-api-v0.1.md` 400 行的文案待更新 |
| G3 静态检查未实装 | `docs/mc-base/m1-report.md` 68 行 | gdlint 已落地；热循环类型化未做 | `godot/.gdlintrc` | 未做部分登记为 R35 |
| M1 的 A1–A8 机械比对器 `day_one_compare.gd` | `docs/mc-base/m1-report.md` 70 行⑨ | 没有修：仓库里没有这个文件 | — | 不是过期项，已改登记为 R34 |
| 生物体检报告「剩余 13 项边界」 | `docs/mc-base/mob-audit-report.md` 480–484 行 | 多数已过期：村民、猫、拴绳、水桶、雷击转化、海龟蛋、竹、蜂巢已在 W6–W9 落地（同文 §10.1） | 仍是引擎缺口的只有「实体乘实体」与「跨物种繁殖」 | 两项登记为 CAP-29、CAP-30 |
| Breed / Climb / RestrictSun 三个 goal 是 stub | `docs/mc-base/engine-modules.md` 1624 / 1641 / 1901 行 | 已修 | `packs/goals/breed.gd:49-120`、`climb.gd:11-24`、`restrict_sun.gd:57-72` | `docs/mc-base/engine-modules.md` 三处文案待更新 |

另有一条复核后不成立、未登记：「触屏一次点按触发 2–3 次 use」。子代理的前提是点按脉冲每 3 个物理帧才减 1，但 `public/mc_input.gd:376` 的 `_touch_frame()` 每个物理帧都执行，脉冲只持续 2 个物理帧，按实际时序一次点按只触发一次（未实跑）。
