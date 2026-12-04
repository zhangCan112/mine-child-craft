# W4-03 手持物与挥手 + 暂停 / 设置页 + F3
> 依赖：W4-01（HUD 组件 / 缩放 / 设置骨架）、W3-03（`_open_screen("pause")`）· 预估 1.5 d · 上游：m1-w3-plan §1.8 / §1.10、spec-v0.1 §2.2 M1-17、§6.1（暂停 / 调试 / 手持物行、按钮 200×20 行距 24、调试行高 9）、API §3.8（`held_item` / `pause` / `debug`）、§3.9（McAudio `set_volume`）、§3.3（`pause` / `resume`）· 对应验收 A7 · 写域 = B 线

## 目标
第一人称手持物 + 挥手（`held_item`，6 tick）、暂停菜单 + 设置页（GUI scale / 分辨率 / 音量 / 可视距离 / 皮肤，不占组件 id）、F3 调试页；McAudio 最小实装（只 `set_volume`）；设置持久化并即时生效。

## 契约
1. `public/hud/held_item_base.tscn` + `internal/held_item.gd`（无 `class_name`，`bind(player)`，无 `_process`）：结构按计划 §1.8（HUD 层内、屏幕之下：`hud_root` 先 `add_child` 持物容器再挂屏幕层）；`Hand` 下 `Arm`（MeshInstance3D 占位 BoxMesh，皮肤换色）/ `ItemSprite`（Sprite3D，nearest，`pixel_size` 与 `Hand` 位置 / 旋转常量在场景）/ `BlockCube`（MeshInstance3D，BoxMesh，`StandardMaterial3D.albedo_texture = icon`）；订 `inventory.changed` / `stats_changed` → `_refresh()`：空 → Arm；`place_block != ""` → BlockCube；否则 ItemSprite；`Mc.input.action_pressed(&"attack")` 与 `Mc.events.on(&"block_edited", …)`（`cause == &"player_place"`）→ `swing()`：`_t = rule("hand_swing_ticks")`；每 `Mc.clock.tick` 减 1，进度 p = 1 − t / T → `Hand` 旋转 / 下探按 sin 曲线（角度常量 file_allow "表现常量"）；`is_paused()` 时不推进（tick 已停）。
2. `public/hud/pause_base.tscn` + `internal/hud/hud_pause.gd`（`bind(null)`）：全屏遮罩（α 在场景）+ 面板 A「暂停」三按钮（200×20，行距 24：回到游戏 / 设置 / 保存并退出）+ 面板 B「设置」：GUI scale（OptionButton：自动 / 1 / 2 / 3 / 4）· 分辨率（1280×720 / 1600×900 / 1920×1080 / 2560×1440）· 音量（HSlider 0–100）· 可视距离（SpinBox 4–12）· 皮肤（OptionButton = `Mc.hud._skin_ids()`）· 「完成」；文本本周英文键名（W4-04 翻译）。行为：回到游戏 → `Mc.game.resume()` + `Mc.hud.close(screen)`；保存并退出 → `resume()` → `await Mc.game.end_world(true)`（HUD 回空由 `_on_world_ended`）；设置即时生效：gui_scale → `Settings.save()` + `hud_root._layout()`；音量 → `Mc.audio.set_volume(&"master", v / 100.0)`；可视距离 → `Settings` + 当前世界 `Mc.world.stream_around(player.pos, n)`；皮肤 → `Mc.hud.set_skin(id)`。
3. `public/hud/debug_base.tscn` + `internal/hud/hud_debug.gd`：左上 `Label`（白字 + 阴影，行高 9 GUI px），每 `Mc.clock.tick` 刷新：`McEngine <Mc.version()>` / `XYZ: x.xx / y.yy / z.zz` / `Block: fx fy fz` / `Chunk: cx cz` / `Facing: north|south|east|west (yaw / pitch)` / `Light: block sky`（`get_block_light` / `get_sky_light` 于眼位） / `FPS: n`（`Engine.get_frames_per_second()`）/ `Tick: n  time_of_day`；默认隐藏；`debug` 动作取反（McHUD `_on_action`，W3-03 已有）。
4. `public/mc_audio.gd`：`class_name McAudio extends Node`（**恰 6 成员**：`register_sounds(map)` 只记表 · `play(event, at := Vector3.INF, pitch := 1.0)` stub · `set_music(mood)` stub · `stop_music(fade := 1.0)` stub · `play_voice(line_id) -> Signal`（返回立即发 `"failed"` 的内部 OneShot 信号）· `set_volume(bus: StringName, linear: float)` 实装：`idx = AudioServer.get_bus_index(String(bus))`（缺 → 回退 Master）→ `set_bus_volume_db(idx, linear_to_db(clampf(linear, 0.0, 1.0)))`、`set_bus_mute(idx, linear <= 0.0)`）；门面 `mc.gd` 加 `audio`（hud 之后、input 之前）。
5. `mc_game.gd`：`_default_radius()` 先读 `Settings.view_distance()`（> 0 用之）；`settings.gd` 加 `volume_master` / `skin` / `resolution` 读写；`McHUD._ready`：`Settings.skin` 非空且已登记 → `set_skin`。
6. 常驻组件集（`_on_world_started`）：皮肤里有的 `crosshair hotbar health hunger air xp item_name held_item debug`（缺 → `mc_bare` 占位 / 跳过）；`held_item` 容器 z 序在屏幕层之下；`hud_shot.gd` 加 `--scene=held`（挥手 t = 3 tick 抓图）/ `pause` / `settings` / `f3`。

## 验收
1. `GUT(res://tests/unit/test_held_item.gd)`：① 选中格空 → `Arm.visible`；`oak_planks`（`place_block`）→ BlockCube 可见且 `albedo_texture == def.icon`；`stick` → ItemSprite；切 `selected_slot` → 立即换；② `Input.action_press(&"mc_attack")` 一帧 → `_t == rule("hand_swing_ticks")`（vanilla 6）；每 tick −1，6 tick 后回 0 且 `Hand.rotation` 回初始；`Mc.game.pause()` 期间不再推进；`block_edited(player_place)` → 新挥手。
2. `GUT(res://tests/unit/test_pause_settings.gd)`：① `mc_pause` 一帧 → `Mc.game.is_paused()`、栈顶 `screen_id == &"pause"`、`mouse_mode == VISIBLE`、10 帧后 `Mc.clock.tick_count` 不变；`hud_pause._on_back_to_game()` → 恢复 + CAPTURED；② `_on_gui_scale_selected(2)` → `settings.cfg` 存在、子 Viewport `size == (640, 360)`；自动 → `(426, 240)`；③ 可视距离 6 → `Mc.game._default_radius() == 6`；0 → 缺省；④ `_on_skin_selected(&"mc_bare")` → `Mc.hud._current_skin == &"mc_bare"`；⑤ 音量 50 → `AudioServer.get_bus_volume_db(0)` ≈ `linear_to_db(0.5)`（±0.1 dB）；0 → `is_bus_mute(0)`；⑥ `_on_save_and_quit()`（await）→ `Mc.game.player == null`、`Mc.save.has(slot)`、常驻组件全卸、`mouse_mode == VISIBLE`；⑦ F3：`mc_debug` 一帧 → `debug` 可见、文本含 "XYZ:" / "FPS:" / "Chunk:"、行数 ≥ 6、栈空且 `_blocked == false`；再按 → 隐藏。
3. `DESK(hud_shot.gd -- --scene=held)` → exit 0（断言：画面右下四分之一区域非背景像素占比 ≥ 5 %）；`--scene=pause` / `settings` / `f3` → exit 0 + PNG，read_image 目检（按钮 200×20 居中 / 设置面板 / 左上文本）。
4. `npm test` 全绿（T1：McAudio 6、门面 14 属性齐；T2：`AudioServer` 只在 `mc_engine/`；T3：`held_item.gd` 角度常量 file_allow）。
5. 票尾 `## 实测记录`：挥手 tick 实测、设置项即时生效实测、截图路径。

## 不要做
- 不做行走 / 疾跑摆动、进食动画、副手；不做音效实装（P-06，M2）；不做 `title` / `death` 屏；不做语言切换 / FOV / 灵敏度 / 按键设置；不做 Bedrock 皮肤切换 UI。
- 不改 W4-01 / W4-02 场景布局与契约（偏差只记实测）；不在皮肤挂脚本；不动 `addons/**`；不改 `mc_hud.gd` 成员数。

## 提示
- 第二个 3D ViewPort（iPad 开销）= 计划 §3 R2：留 ProjectSettings `mc/hud/held_split_viewport`（默认 true）可关，关则 `Hand` 挂到玩家相机子节点（接受穿墙）。
- `Sprite3D.pixel_size = 1/16` 使 16 px 图 ≈ 1 格；`Hand.scale` / 位置 / FOV 70 等常量全放场景；`linear_to_db` 是 Godot 内建；`OptionButton.item_selected(index)`、`HSlider.value_changed(value)`、`SpinBox.value_changed(value)`。
- `DisplayServer.window_set_size` 桌面有效、Web 无效（不报错）；`ConfigFile` 读写 `user://`（禁令只对 packs）。
- `Engine.get_frames_per_second()` 不是墙钟 API（T5 只禁 `Time.get_ticks*`）；`Mc.hud._skin_ids()` 内部方法返回 `_skins.keys()`。
- `after_each`：删 `user://mc/settings.cfg`、`end_world(false)`、`Mc.hud._on_world_ended()`；回执成员变量接。

## 实测记录
- GUT(tests/unit/test_held_item.gd)：2/2 过（三态 / 图标跟随 / attack→6 tick 回位 / 暂停冻结 / player_place 新挥手）。坑①：McInput.action_pressed 只发**已注册**动作，project.godot 预置 mc_* 不在 _actions → 引擎自处理动作生产路径永不触发；已在 mc_input._ready 收编（W3-02 文件补充，偏差记此）。坑②：McEvents.emit 经 callv **展开**载荷 → 订阅方须按 (pos, old, new, cause) 四参签名，不是单 Array 参。
- GUT(tests/unit/test_pause_settings.gd)：7/7 过、38 断言（暂停/恢复、GUI scale 2→(640,360)·自动→(426,240)、可视距离 6→_default_radius==6·0→10、皮肤 mc_bare、音量 50→linear_to_db(0.5)±0.1·0→mute、保存并退出清场 + Mc.save.has(1)、F3 八行含 XYZ/FPS/Chunk）。
- 坑③：ConfigFile.save 不建 user://mc 父目录 → settings.cfg 静默缺失；settings.save 已补 make_dir。坑④：headless 实测 window_get_size / visible_rect 均 (1280,1280)（非 1280×720）→ hud_root._layout headless 回退读项目视口设置（W4-01 文件偏差记此）。坑⑤：暂停期间 tick 停 → 用例不得用「等 tick」推进（原始帧）；headless 下 Input.mouse_mode 不反映 CAPTURED → 用例跳过、桌面路径目检。坑⑥：跑全套前残留 slot 存档 + 上轮 start_world(load 路径) 曾挂起 → 用例 before_all 清 user://mc。
- 偏差：保存并退出 = `Mc.game._save_and_quit()`（内部协程），暂停屏只转调——await 句柄不能挂屏上（关屏即 free，协程永不续）；用例轮询 player==null。held_split_viewport=false 分支已实现（Hand reparent 玩家相机）未单测（headless 无相机收益，记未决）。Arm 皮肤换色未接（McHudSkin 无颜色字段，占位色在 tscn）。
- 设置页五键实测：GUI scale 2/自动 → 子视口 (640,360)/(426,240) + settings.cfg 落盘；音量 50/0 → bus0 dB/mute；可视距离 6 → _default_radius==6；皮肤 → _current_skin==mc_bare；分辨率（DisplayServer.window_set_size）仅桌面有效，headless 未断言。
- 截图（DESK，均 exit 0）：godot/test-results/hud/hud_held.png（右下 1/4 非背景 24.1% ≥5%，挥手中段 BlockCube 目检 ✓）/ hud_pause.png（按钮矩形非背景 99.9%，三按钮 200×20 行距 24 居中 ✓）/ hud_settings.png（99.9%，设置面板 ✓）/ hud_f3.png（左上 1/4 10.6% ≥1%，八行 F3 目检 ✓）。
- 静态门禁：T1 M=177/180（McAudio 6 + 门面 14 属性齐，missing=McGoal）；T2 零命中；T3 全白名单（登记 mc_audio 0.0 / hud_pause 100.0）；模块头五要素过。
- 收口实测：`node --test test/mc-engine/*.test.js` 34/34 过（含 godot-headless 全量 GUT 275 s，未超时）。`npm test` 3434/3435：唯一红 = godot-headless 偶发（test_block_updates test_handler_edit_100_times / torch 当 tick 计数 2≠1——把本票共享文件改动 stash 后基线同样红 → **预存在**，test_block_updates 跨用例遗留订阅计数，归 W4-05 清还；重跑 mc-engine 域 34/34 全绿）。
