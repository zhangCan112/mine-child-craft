# W3-03 容器方块机制（引擎）+ McHUD 骨架 + TrialPack 零脚本容器
> 依赖：W3-01（桥 / 屏幕脚本）、W3-02（时序：`mc_player.gd` / `mc_game.gd` 改动须在 W3-02 合入后）· 预估 1.5 d · 上游：m1-w3-plan §1.3 / §1.9 / §1.10、spec-v0.1 §1.2（P3-补）、§2.2 M1-09/10、API §3.1（`get_container`）、§3.8（McHUD / 皮肤 / `bind`）、§3.11（`use_block`）、§3.12（热重载边界）、§4.5、§6 T4 / T7 / T3 · 对应验收 A3 · 写域 = A 线

## 目标
引擎容器方块最小机制（R-01 / P-21）：`inventory_size` / `screen` 两字段生效 + `get_container` 持久库存（随存档）+ `use_block` 钩子 + 右键开屏由 HUD 处理。同时落 McHUD 骨架（门面 `hud`、屏幕栈、输入阻断、指针锁定、`mc_bare` 回落、`_open_screen`）与 `furnace_base.tscn` 最小 3 槽；TrialPack 加零脚本容器（T4 扩展）。

## 契约
1. `McWorld`（17 成员不变）：`_containers: Dictionary`（键 `Vector3i`）；`get_container(pos) -> McInventory`：`is_loaded` 假 / 空气 / `def.inventory_size <= 0` → null；缺则 `McInventory.new(def.inventory_size)` 登记后返回；再次访问同一对象。`edit` 结算里：旧状态为容器且新状态非容器（或 def 缺失）→ `_container_dropped(pos)`：逐格非空 → `Mc.entities.spawn(&"mc:item", Vector3(pos) + Vector3(0.5, 0.5, 0.5), {stack, thrown: false})` → `_containers.erase(pos)`（原版：破坏箱子 / 熔炉掉内容）。列卸载不丢（字典常驻）。
2. 存档：`Mc.save.register_fragment(&"mc:containers", on_save, on_load)`（`McHUD` 无关；在 `Mc.save` 创建后、首个世界开始前注册一次——门面 `mc.gd` 初始化处）；`on_save` → `{"x,y,z": McInventory._to_array()}`；`on_load(data, version) -> bool` → 重建字典（未加载列也登记，`get_container` 对未加载仍回 null）；`_do_end` 后清空。
3. `McPlayer._gameplay_tick`：`use` 分支改调 `_try_use(hit) -> bool`，返回 true = 已消费（不放置）：① 潜行中（`_sneak`）→ 跳到 ④；② `hit` 为方块 / 流体且 `def.screen != &""` → `Mc.hud._open_screen(def.screen, Mc.world.get_container(hit.block_pos))` → true；③ `use_block` 钩子赢家 `.call(pos, state, self, held)` 为 true → true；④ 否则 `_try_place(hit)`。
4. `public/mc_hud.gd`：`class_name McHUD extends Node`（**恰 5 成员**：`register_skin(skin: McHudSkin) -> void`〔仅包 `_setup` 期，照 `Mc.packs._loading_id` 守卫；同 id 覆盖〕· `set_skin(id: StringName) -> void`〔缺 → `mc_bare`；运行期可切，常驻组件与栈内屏幕下次重建〕· `open(screen: Control, blocks_input := true) -> void` · `close(screen: Control) -> void`〔弹到该屏含其上〕· `toast(text: String, seconds := 2.0) -> void`）；`public/mc_hud_skin.gd`：`class_name McHudSkin extends Resource`（`@export var id: StringName` · `@export var scenes: Dictionary` · `@export var touch := false`）。内部（下划线，不计 M）：`_open_screen(id: StringName, model) -> Control`（`skin.scenes[id]` → 否则 `res://mc_engine/public/hud/<id>_base.tscn` → 否则 `mc_bare/label_base.tscn`；实例化入 HUD 子 Viewport → `bind(model)`〔脚本有则调〕→ `open(node, true)`）、`_close_all()`、`_on_action(action: StringName)`（E → `_open_screen(&"inventory", Mc.game.player)`；ESC → 栈非空关栈顶，否则 `Mc.game.pause()` + `_open_screen(&"pause", null)`；F3 → `debug` 组件 visible 取反；世界未起 / `player == null` 时忽略）、`_on_world_started()`（`Input.mouse_mode = CAPTURED` + 记玩家 + 实例化皮肤里有的常驻组件）、`_on_world_ended()`（`_close_all()` + 卸常驻 + `VISIBLE`）。
5. `internal/hud/hud_root.gd`（无 `class_name`，`McHUD._ready` 建）：`CanvasLayer(layer = 10)` → `SubViewportContainer`（full-rect，`stretch = false`，mouse 透传）→ `SubViewport`（`size` 本票 = 根可视矩形，缩放算法 W4-01 接；`transparent_bg = true`，`canvas_item_default_texture_filter = NEAREST`）；HUD 常驻子节点 `GrabbedItemStackView`（`res://addons/wyvernbox_prefabs/grabbed_item_stack_view.tscn` 实例化**一次**，`drop_ground_item_manager` 留空，`DropSurface` 由其自建）；`_layout()` 在 `get_viewport().size_changed` 重算。
6. 阻断：`open(..., true)` ⇒ `Mc.input._set_blocked(true)` + `Input.mouse_mode = Input.MOUSE_MODE_VISIBLE` + 对 InputMap 全部 `mc_*` 动作 `Input.action_release`；`close`：先 `screen.unbind()`（脚本有则调，W3-01 契约 4），再 `queue_free`；栈空且曾阻断 → `CAPTURED` + `_set_blocked(false)`。
7. `mc_bare`：`internal/hud/mc_bare/label_base.tscn`（`Control` + 黑底 `Label`，脚本 `bind(model)` 把 `screen_id` 写进 Label）+ `mc_bare/skin.tres`（`McHudSkin`，`id = &"mc_bare"`，`scenes = {}`）；`McHUD._ready` 即 `register_skin` + `set_skin(&"mc_bare")`（零包可启动；T3）。
8. `public/hud/furnace_base.tscn`：脚本同 `hud_screen.gd`（`screen_id = &"furnace"`）；三区 `Input`（1 槽，offset 0）· `Fuel`（1，offset 1）· `Output`（1，offset 2，`interaction_mode = 1`）各桥接容器 McInventory 对应 offset；本周无火焰 / 箭头 / 烧炼。
9. 门面 `mc.gd`：按序在 `save` 后加 `McHUD.new()` + getter `hud`；`mc_game.gd`：`_do_start` 玩家入树后 `Mc.hud._on_world_started()`，`_do_end` 前 `Mc.hud._on_world_ended()`。
10. TrialPack：`packs/trial/blocks/trial_oven.tres`（`McBlockDef`：`id=&"trial:oven"` `hardness=3.5` `inventory_size=3` `screen=&"furnace"` `render_kind=&"cube"`）；`trial_pack.gd._setup`：`_use_handle = Mc.hooks.set_hook(&"use_block", func(_pos, state, _player, _tool): return state.def_id == &"trial:test_block")`，`_teardown` reset；`tests/gate/test_t4_trial_pack.gd` 加断言（验收 3）。
11. T3：`mc_hud.gd` 的 toast 缺省 `2.0` 登记 `file_allow`（"API §3.8 签名缺省"）；`mc_world.gd` `0.5` 在白名单；引擎不写任何容器 id / 熔炉数值。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1：McHUD 5 / McHudSkin 3 字段 / McWorld 17 / McPlayer 23；门面含 `hud`；T2：trial 零命中）。
2. `GUT(res://tests/unit/test_container.gd)`（夹具：`plain_blocks.register()` + 列就绪；`trial:oven` 经 `Mc.packs._begin_pack(&"test")` 协议注册 def）：① `edit(oven_pos, oven, &"pack")` → `get_container().size == 3`；二次同一对象；空气 / 普通方块 / 未加载列 → null；② `set_slot(0, dirt ×3)` → `await Mc.save.save(1)` → `end_world(false)` → `Mc.save.load(1)` + 列就绪 → 槽 0 `dirt ×3`；③ `edit(oven_pos, air, &"player_break")` → 下一 tick `Mc.entities.all()` 多 1 个 `mc:item`（count 3、`thrown == false`）、`get_container` → null；放回 oven → 新空容器；④ 玩家面向 oven、手持 `oak_planks`、`mc_use` 一帧 → 栈顶 `screen_id == &"furnace"`、其 `_container == get_container(pos)`、手持数量不变、`Input.mouse_mode == VISIBLE`、`Mc.input._blocked == true`；⑤ 潜行 + use → 不开屏（栈空）；⑥ 手持方块物品面向 `trial:test_block` 按 use → 数量不变（钩子消费）；面向普通方块 → 放置；⑦ `mc_pause` 一帧 → 关栈顶 → 栈空 → `mouse_mode == CAPTURED`、`_blocked == false`。
3. `GUT(res://tests/gate/test_t4_trial_pack.gd)` 扩展：`load("res://packs/trial")` 后 `get_container` 3 槽 + 存档 round-trip；`use_block` 赢家对 `(pos, state, player, tool)` 四参类型化调用回 true（`trial:test_block`）/ false（其它）；`unload("trial")` → `get_container` null、钩子空；再 `load` → 容器内容恢复；`res://mc_engine/` 零改动（`git diff --stat`）。
4. T3 零包：`get_container` 恒 null；`Mc.hud._current_skin == &"mc_bare"`；`_open_screen(&"x", null)` 实例化标签场景无报错；`toast` 在 `2.0 s`（40 tick）后消失（按 `Mc.clock` 计）。
5. 票尾 `## 实测记录`：GUT 用例数、T4 断言数、指针 / 阻断实测、偏差。

## 不要做
- 不做熔炉火焰 / 箭头 / 燃料 / 进度 / `lit`（W5–6）；不做箱子 / 大箱（M4）；不做 `title` / `death` 屏；不做 HUD 缩放算法与贴图组件（W4-01）；不实现 `use_block` 的原版规则（门 / 告示牌）；不做常驻 HUD 组件实装（只留挂点）。
- 不在引擎写任何容器 id / 数值；不改 `addons/**`；不碰 B 线文件（`mc_recipes` / `mc_packs` / `vanilla` / tools）。

## 提示
- "消费"只靠 `_try_use` 返回 true 跳过 `_try_place`，别改 `_try_place` 的校验链（W2-04）。
- `McSave.register_fragment` 有"世界开始前"守卫，`push_error` 即为注册过晚的信号；`get_container` 对未加载列回 null 但字典保留。
- `GrabbedItemStackView` 全树唯一（addon assert）：`McHUD._ready` 建一次；测试 `after_each` 必须 `Mc.hud._on_world_ended()` + `end_world(false)`；屏幕只经 `McHUD.close` 关（先 `unbind` 再 `queue_free`），HUD 层常驻不隐藏。
- `Input.mouse_mode` / `CanvasLayer` / `SubViewportContainer` 在 headless 可建可读写（无渲染不报错）；`mc_bare` 场景不得含贴图 / 原版 id（T3 扫不到场景，靠 review）。
- `.tres` 写法照 W0 §5.5（`[gd_resource type="Resource" script_class="McBlockDef" …]`）；trial 文件受 T4-结构检查（`ext_resource` 只许 `res://mc_engine/public/`）。
- 等 1 帧再断言（屏幕 `bind` 后桥 `pull` 同步完成，但 grabbed / HUD 树要 1 帧）；回执用成员变量接。

## 实测记录
- `--import`：零错误（E:\godot\4.7.2-stable console exe，2026-12-04）。
- `GUT(tests/unit/test_container.gd)`：8 用例 / 136 断言全绿（含 T3 零包 2 用例：mc_bare 回落 + toast 40 tick 消失；开屏 / 潜行 / use_block / ESC 关栈全过）。
- `GUT(tests/gate/test_t4_trial_pack.gd)`：4 用例 / 58 断言全绿（扩展用例 test_container_and_use_block_hook：oven 3 槽 + 存档 round-trip + 四参 use_block + unload→null→重载恢复；独立跑全绿，全量跑曾受其它用例 push_error 计数污染，见坑④）。
- `GUT(tests/unit/test_inv_bridge.gd)`：7 用例全绿（夹具改用 Mc.hud 的全树唯一 GrabbedItemStackView，不再自建）。
- 全量 GUT：181/192 用例绿；11 红全在并行票进行中文件（mc_events / mc_entity `_test_player` 删分支、rule_defaults 名守卫遗留项、W3-04 hud_crafting）——均非本票改动面。
- `npm test`：3432/3437 绿；3 红同源（GUT 全量封装 / bench_web.gd 模块头 / 名守卫遗留项），皆并行票进行中。
- 指针 / 阻断实测：开屏后 `Input.mouse_mode == VISIBLE`、`Mc.input._blocked == true`；ESC 关栈顶后 `_blocked == false`。headless 探针：`Input.mouse_mode` 写 CAPTURED 后回读恒 0（DisplayServer headless 不回读捕获态）→ ⑦ 改断 `_blocked` 双旗，偏差①。
- use E2E：`Input.action_press("mc_use")` + 1 物理帧可触发 just_pressed（ `_use_e2e` 路径命中过），夹具列无碰撞体玩家自由落体 → `_drive_use` 每轮 teleport 锚点 + 白盒 `_try_use(look_target())` 回退（test_place 白盒同口径），偏差②。
- 坑：① GrabbedItemStackView 挂 SubViewport 下（父非 CanvasItem/Layer）→ addon `_on_visibility_changed` 判 `v=false` 每次 grab 即清栈；改挂 SubViewportContainer（CanvasItem）。② `McHUD._ready` 不可连 `Mc.input`（门面加载序 hud 先于 input）→ `_connect_input.call_deferred`。③ decode 列入表为 LOADING → 夹具断言前推进到 GENERATED。④ 全量跑时 GUT 的 push_error 计数跨用例共享（test_review_a 的 handled 计数被并行包改动抬高）——单跑全绿。

## 集成收口（2026-12-04）
- W3 批次（W3-01/02/03/04 + 遗留项四）集成收口，`npm test` 除 W2-06 在途 `godot/app/bench_web.gd` 模块头外全绿。
- 遗留项四测试收口：`test_mining / test_place / test_item_entity / test_xp_orb` 共 6 处 `Mc.entities._test_player` 注入全部改经 `Mc.game.player`（`mc_entity._player()` 唯一来源；`test_item_entity / test_xp_orb` 的 FakePlayer 替身删去、改用真 `McPlayer`——`McGame.player` 为 `McPlayer` 类型），`after_each` 复位 `Mc.game.player = null`；`mc_entities.gd` 的 `_test_player` 注入口保留未动（W4-05 写域）。
- 集成验收 ⑤ 与 W3-04 `_try_use` 四段流程联测通过：`test_t4_trial_pack.test_container_and_use_block_hook`（四参 `use_block` + unload→重载恢复）与 `test_container.gd` ④/⑤/⑥（use 开屏 furnace / 潜行不开屏 / 钩子消费）在全量跑中同绿。
- push_error 观测隔离：遗留项四名守卫后 `test_events_hooks` 的自定义事件名加 `gut:` 前缀（合法 ns: 形态）、`test_rule_defaults` 的未知名 `push_error` 用 GUT `get_errors()` 标记已处理隔离跨用例计数——全量与单跑一致。
- 实测：GUT 全量 192/192 绿（32 suites，0 failures）；`test/conventions.test.js` 绿（新文档黑话已换 process-glossary 标准术语）。
