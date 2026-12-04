# W4-06 可玩入口：`app/play.tscn`（桌面 + Web 两口径）
> 依赖：W3-03（指针锁定 / 开屏）、W4-01（HUD 基础件）、W4-02（物品栏 / 工作台屏）、W4-03（暂停 / 设置 / 保存并退出）；**建议排在 W4-05 之后**（生成器归包、bench 页已迁 tools）· 预估 0.75 d · 上游：spec-v0.1 §2.2 M1-08 / M1-17、API §3.3 `start_world` / `end_world`、§3.8、§3.10、m1-w3-plan §1.9 · 对应验收 A10 · 写域 = `app/play.{tscn,gd}` · `app/main.gd`（1 分支）· `public/mc_game.gd`（1 行事件）· `public/mc_events.gd`（名表 +1，若名守卫票已合入）· `tools/hud_shot.gd`（`--scene=play`）· `tests/unit/test_play_scene.gd` · `.scratch/mc-engine/play-smoke.md`

## 目标
给 PO 一个双击就能玩的版本：加载 VanillaPack → loading 页 → `start_world` → 指针锁定 + HUD；能走、能跳、能挖、能放、E 开物品栏拖拽、ESC 暂停 / 设置、保存并退出后一键重进。桌面 `godot --path godot res://app/play.tscn`，Web `index.html?scene=play`。入口脚本**只经公开接口**（W4-05 的 T8 对 `app/` 零容忍）。

## 契约
1. **引擎补一个事件**（API 缺口，1 行）：`McGame._do_end` 末尾（存档已写、HUD 已回空之后）`Mc.events.emit(&"world_ended", [])`；`McEvents` 的引擎事件名表加 `world_ended`（名守卫票已合入时）；载荷 `[]`，API §3.10 表加行 "`world_ended` · `[]` · `end_world` 完成后"（架构师落笔）。
2. **`godot/app/play.tscn` + `play.gd`**（五要素头；`extends Node`；只引用 `res://mc_engine/public/`、`res://packs/vanilla/`、`res://app/loading.tscn`）：
   - `_ready()` → `_enter()`：① `Mc.packs.has(&"vanilla")` 为假则 `Mc.packs.load("res://packs/vanilla")`（W4-05 ⑤ 后生成器随包注册；**若本票先于 W4-05 执行**：照 `bench_web.gd` 手动按序注册 4 个 `gen/*.gd`，W4-05 合入时删除）；② 挂 `loading` 页，`var sig = Mc.game.start_world({"seed": 1, "save_slot": 1})`，`loading.start(sig, radius)`（radius = ProjectSettings 键 `mc/world/view_radius_chunks`，缺省 6），`await loading.finished`；③ 成功后什么都不做——HUD 常驻组件、指针锁定、E / ESC 处理全由 `McGame` → `Mc.hud._on_world_started()` 钩起（W3-03 / W4-01 / W4-03）；④ `Mc.events.on(&"world_ended", _on_world_ended)`（在 ② 之前订阅）：显示居中 `Label`"世界已保存并退出 — Enter 重新进入 / Esc 退出程序"（文本英文键名占位，W4-04 后可中文）；`ui_accept` → `_enter()`；`ui_cancel` → `get_tree().quit()`；⑤ `_exit_tree()`：`Mc.events.off(id)`、若世界仍在则 `await Mc.game.end_world(false)`。
   - `save_slot = 1` ⇒ 有存档则继续（`start_world` 内 `Mc.save.load`），否则新世界 seed 1；可视距离走设置页（W4-03）。
3. **Web 入口**：`app/main.gd` 加分支 `scene=play` → `add_child(load("res://app/play.tscn").instantiate())`（桌面缺省仍是零包壳，T3 / A1 口径不变）。
4. **截图**：`tools/hud_shot.gd` 加 `--scene=play`：实例化 `play.tscn` → 等到 `Mc.game.player != null`（上限 1800 帧）→ 再等 20 帧 → `godot/test-results/hud/hud_play.png`；像素断言同 `basic`（快捷栏 / 血 / 饥区域）。
5. **headless 冒烟** `tests/unit/test_play_scene.gd`（`extends GutTest`；`add_child_autofree(load("res://app/play.tscn").instantiate())`；等玩家就绪用 `process_frame` 循环上限 1800 帧，仅测试内允许）：① 走：`Input.action_press(&"mc_forward")` 推进 30 tick（3 物理 + 1 process 口径）→ 水平位移 ≥ 2.0 格；② 挖：白盒 `player.get("_camera").rotation.x = -PI / 2` 朝下，按住 `mc_attack` 直到脚下格变空气（上限 60 tick）→ 下一 tick 场景多 1 个 `mc:item`；③ 放：`inventory.add(Mc.items.stack(&"minecraft:oak_planks", 5))`、镜头回平视、`mc_use` 一帧 → 准星前方目标格非空气、手持 −1；④ 开物品栏：`mc_inventory` 一帧 → `Mc.hud._screen_stack` 栈顶 `screen_id == &"inventory"`；`mc_pause` 一帧 → 栈空、`mouse_mode == CAPTURED`；⑤ HUD 在树：`Mc.hud` 常驻 `hotbar` / `health` / `hunger` 非 null 且 visible（白盒）；⑥ `await Mc.game.end_world(true)` → `world_ended` 回执（成员变量）且 `Mc.save.has(1)`；再 `_enter()` → 玩家重新就绪。
6. **实机记录** `.scratch/mc-engine/play-smoke.md`（write 直写）：桌面清单 + Web 清单各一张表（走 / 跳 / 挖 / 放 / E 开物品栏拖拽 / ESC 暂停 → 设置改 GUI scale → 回到游戏 / 保存并退出 → Enter 重进），每项"过 / 不过 + 一句证据"，附截图路径与 Web 进场墙钟。

## 验收
1. `npm test` 全绿（T8 对 `app/` 零命中；T1：`McGame` 6 / `McEvents` 5 不变）；`GUT(res://tests/unit/test_play_scene.gd)` 六项全过。
2. 桌面：`%GODOT% --path godot res://app/play.tscn` → loading 页 → 进入世界，鼠标锁定、HUD 可见；清单 9 项全"过"（实机，记 play-smoke.md）；`DESK(hud_shot.gd -- --scene=play)` → exit 0 + `hud_play.png`。
3. Web：`pwsh godot/tools/export-web.ps1` exit 0 → `node godot/tools/serve-web.mjs` → 桌面 Chrome 打开 `index.html?scene=play` → 同清单全"过" + 截图；进场墙钟记录（不下 SP 结论）。
4. `Select-String -Path godot/app/play.gd -Pattern 'Mc\.[a-z]+\._|mc_engine/internal'` 零命中。
5. 票尾 `## 实测记录`：headless 六项实测值（位移 / tick 数）、桌面 / Web 清单结论、进场墙钟、偏差。

## 不要做
- 不做 `title` 屏 / 存档槽选择（M1-01 / W11）；不做新世界 seed 选择 UI（固定 seed 1）；不做触屏入口（Bedrock 皮肤 W9–10）；不改 HUD 组件与屏幕契约（缺什么记实测，不开新契约）。
- 不在 `app/` 引用 `mc_engine/internal/` 或任何下划线成员（T8）；不复制 bench 页的逻辑；不动 `addons/**`；不改 `api_registry.json`（`world_ended` 是事件名不是成员）。

## 提示
- `start_world` 可 await 且 `save_slot ≥ 0` 时自动读档（`mc_game.gd:61-71`）；`end_world(true)` 写回同槽；`_current_slot = -1` 后 autosave 停。
- loading 页接口：`loading.start(sig: Signal, radius: int)` + `await loading.finished`（照 `bench_web.gd:32-37`）。
- 指针锁定在 headless 下可读写（`Input.mouse_mode`），但真鼠标手感只能实机验；headless 冒烟只验"状态机对"。
- 挖掘用例朝下看时注意玩家站在方块上：目标 = 脚下格，`look_target()` 的 DDA 从眼位向下 4.5 格必中；挖掉脚下后玩家会下落 1 格，断言用"原脚下格变空气"而非位移。
- Web 实机前先 `--import`；导出产物在 `godot/export/web/`（gitignore）；`serve-web.mjs` 端口见脚本输出；进场墙钟取 loading 页显示的 `entry_s`（若有）或秒表。
- 回执用成员变量接；`after_each`：`Input.action_release` 全部、`Mc.events.off(id)`、`end_world(false)`、删 `user://mc/slot1`。

## 实测记录
- headless 六项（`GUT(tests/unit/test_play_scene.gd)` 隔离跑 2026-12-04，32 断言全过 12.97 s）：①走 mc_forward 30 tick 位移 6.000 格（≥2.0）②挖 18 tick 脚下格空气 + mc:item 掉落 +1 ③放 oak_planks 5→4 目标格非空气 ④E→栈顶 inventory；ESC→栈空+阻断解除 ⑤hotbar/health/hunger 常驻在树且 visible ⑥world_ended 回执 + save.has(1) + 重进玩家就绪。
- 偏差①：headless `Input.mouse_mode` 恒读 VISIBLE(0)（DisplayServer 不持指针态）→ ④捕获断言仅非 headless 跑；ticket 提示"headless 可读写"与 4.7.2 实测不符。
- 偏差②（引擎缺口，app 侧补）：`McInput._input` 只对 `register_action` 登记过的语义动作发 action_pressed，生产无人登记 → HUD 收不到 E/ESC。play.gd `_ready` 经公开 API `register_action(&"inventory"/&"pause"/&"debug", [])` 补登记（绑定已在 project.godot）。
- 偏差③：W4-05 未合入 → play.gd 照 bench_web 手动注册 4 gen（票内分支）；W4-05 合入后删。
- 桌面 `hud_shot --scene=play`：heart/food=1.0，hotbar=0.2310 红——同帧 `--scene=basic` hotbar=0.002 也红（像素探针：底图整区未绘制，img==bg==黑）→ 并行 W4-03/04 中间态回归（hotbar 底图丢失），非本票场景问题；待上游修复后复跑。
- W4-03 held_item 手持方块/手臂盖快捷栏右段 → 抓帧期间隐藏 held_item（截图不含手持物，偏差已注释）。
- Web：export-web.ps1 exit 0（wasm 37.68 MB / pck 3.41 MB）→ serve-web.mjs:8090 → CDP `?scene=play` 截图 `.scratch/mc-engine/hud-shots/play_web.png`（navigate 后 60 s 截，世界+HUD 在）。进场墙钟精确值未取（entry.json 在 IDB，CDP 不可达），上界 60 s。
- Web 目检：held_item 分视口左上白块（R2 风险信号，W4-03 域待查）；hotbar 底图同样缺失（同上游回归）。
- `Select-String play.gd 'Mc\.[a-z]+\._|mc_engine/internal'` = 0 命中；`npm test`：T1 / T2 / gdlint 绿（T1 事件名表同步 t1-api-registry.test.js expected +world_started/world_ended）；红项全部在 W4-03 并行中间态文件——T3 5 处（hud_debug/hud_pause/mc_audio）+ module-header 2 处（held_item/mc_audio 缺「## 可测性:」）+ basic 截图 hotbar 回归，均非本票写域；本票文件（play/main/test_play_scene/hud_shot）零违规。
- GUT 全量：并行机器争用下 node 看门狗 600 s 两次超时 / 直接跑被外层超时终止（进行至 test_held_item）；本票用例隔离跑全过（32 断言），早前全量跑 36 文件仅本票已修项红。
