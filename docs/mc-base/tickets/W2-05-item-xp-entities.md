# W2-05 掉落物与经验球实体（kind = item / xp_orb；拾取延迟 / 合并 / 消失经 rule）
> 依赖：W2-02（McEntity / 内置 def / McInventory）、W2-01（物品表 + rule）、W1-07（实体持久化）、W2-04（破坏 → 掉落入口）· 预估 1.5 d · 上游：m1-w1-plan §1.9 / §1.10、engine-api §3.3 add_xp / inventory / §3.4 kind、§3.10 item_picked_up、§3.11 xp_level_curve、spec §2.2 M1-08 / §9.1 掉落物行、B1 §7.1–7.5、V#15 组"掉落物未复核先按值" · 对应验收 A12

## 目标
`McEntity` 对 `kind = item` 与 `kind = xp_orb` 的完整行为：按 tick 的重力 / 阻力 / 地面摩擦（数值经 rule）、拾取延迟 10 / 40、合并 0.75、消失 6000（区块卸载暂停计时）、拾取入 `McPlayer.inventory`（36 格，先叠后空格、满包留原地）、丢弃 Q、经验球 → `add_xp`（曲线经 rule）；实体随存档；占位 visual。破坏 → 掉落的入口由 W2-04 接好，本票只验实体自身。

## 契约
1. `McPlayer.inventory`：`McInventory.new(36)`（0–8 快捷栏，9–35 主格）；`selected_slot` 0–8；`drop` 动作（`just_pressed(&"drop")`）：选中栈 −1 → `Mc.entities.spawn(&"mc:item", eye_pos + look × 0.3, {stack, thrown: true})`，初速 `look × rule("item_throw_speed") × 20`（格/秒），`pickup_delay = rule("pickup_delay_thrown_ticks")`。
2. `McEntity`（W2-02 文件上改，成员数不变）：`_ready` 对 kind item / xp_orb：`BoxShape3D` 边长 `s = rule("item_hitbox" / "xp_orb_hitbox", def.hitbox.x)`（W1-01 的 `rule_defaults` 缺省 0.5），`collision_layer = LAYER_ITEM`、`mask = LAYER_BLOCK`；内部 `_age: int · _pickup_delay: int · _v: Vector3`（格/刻）；`data = {stack: {item_id, count, data}}` 或 `{value: int}`。占位 visual：item → `MeshInstance3D + BoxMesh(s)`，材质 `Mc.world.block_material`，有 `place_block` 则 UV 取该方块图集格、否则按 `hash(item_id)` 取缺省格；xp_orb → 边长 s 的黄绿色 `StandardMaterial3D` 小方块；缓慢自转（表现层，`_process`）。
3. 刻行为（`_physics_process` 三帧计数同玩家：首帧按 `_v × 20` 写速度 → `move_and_slide`；末帧阻力）：`_v.y = (_v.y − rule("item_gravity")) × rule("item_drag")`；水平 `_v.xz = (_v.xz) × (is_on_floor() ? rule("item_ground_friction") : rule("item_drag"))`（W2 无输入加速）；`is_on_ceiling()` → `_v.y = min(_v.y, 0)`。每 tick：`Mc.world.is_loaded(floor_pos(position))` 为假 → 不计 `_age`（卸载暂停）；否则 `_age += 1`、`_pickup_delay = max(0, _pickup_delay − 1)`；`_age ≥ rule("item_despawn_ticks")`（> 0）→ `despawn(false)`。
4. 合并（kind item，每 tick）：`near = Mc.entities.overlap(position, rule("item_merge_dist"), LAYER_ITEM)`，对每个同类 `can_merge(other.stack)`（同 id、同 data、count 和 ≤ max_stack）且 `distance ≤ item_merge_dist` 者：并入 `data.stack`（count 相加，`_age = min(两 age)`，`_pickup_delay = min`），对方 `despawn(false)`；一次 tick 只并一个。
5. 拾取（kind item，每 tick，`_pickup_delay == 0`）：`p = Mc.game.player` 非空且 `position` 到玩家胶囊（`def.hitbox` 站姿）的水平 / 垂直距离 ≤ `rule("item_pickup_range")` → `left = p.inventory.add(stack_from(data))` → `left == 0` → `Mc.events.emit(&"item_picked_up", [p, snapshot])` + `despawn(false)`；`left > 0` → `data.stack.count = left`、`_pickup_delay = 10`（`rule("pickup_delay_ticks")` 防抖）。xp_orb：同距离判定 → `p.add_xp(data.value)` → `despawn(false)`。
6. `Mc.entities._save_list() -> Array`（`[{id, pos: [x, y, z], data}]`，只收 kind item / xp_orb；mob W7+）与 `_load_list(list)`（世界 `_begin` 后、列 GENERATED 时按 `spawn` 恢复；未加载列的实体挂起到列就绪）。`Mc.save` 的 meta `entities` 字段接通（W1-07 留的空位）。
7. `add_xp(points)`（W2-03 文件上改）：`xp_points += points`；`curve = rule("xp_level_curve", [])`；`while xp_level < curve.size() && xp_points >= curve[xp_level]: xp_points −= curve[xp_level]; xp_level += 1`（空曲线不升级）；`stats_changed`。`rules.json` 的 `xp_level_curve` 前 32 项 = 原版（2ℓ+7 ≤ 16；5ℓ−38 ≤ 31；9ℓ−158 之后）。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1 不变：McEntity 19 / McPlayer 23；T2 vanilla 零命中；T3 全白——item 相关数值全在 rule）。
2. `GUT(res://tests/unit/test_item_entity.gd)`（加载 vanilla 包；夹具平地；玩家 `McPlayer.new()` 加入场景）：① 自然掉落（`thrown` 缺省）第 9 tick 拾取不动、第 10 tick 入包且 `item_picked_up` 载荷类型正确；② 丢弃（`thrown = true`）第 39 tick 不拾、第 40 tick 拾；③ 两堆 `minecraft:stick ×32` 相距 0.75 → 下一 tick 合并为一堆 ×64，0.76 → 不合；不同 id 不合；④ 6000 tick 消失（加速：直接置 `_age = 5999` 再跑 2 tick）；把实体所在列卸载（`stream_around` 走远）后 `_age` 不增（白盒读）；⑤ 满包：36 格全填 `minecraft:dirt ×64` 后掉落 `×5` → 实体留在原地、`_pickup_delay = 10`；⑥ 重力：从 y = 10 落到地面用时与 `v = (v − 0.04) × 0.98` 序列一致（±1 tick），落地后水平速度每 tick ×0.91；⑦ `drop` 动作：`Input.action_press(&"mc_drop")` 一次 → 选中栈 −1、生成实体、初速方向 = look。
3. `GUT(res://tests/unit/test_xp_orb.gd)`：spawn `mc:xp_orb {value: 7}` 于玩家脚下 → 下一 tick `xp_level == 1, xp_points == 0`；`{value: 9}` → level 2；`{value: 30}` → level 4（7+9+13+… 核对：7, 9, 13 → 29 → level 3 余 1）；零包曲线空 → 不升级。
4. 存档：① 存档 round-trip：丢 3 个实体 + 1 经验球 → `save` → `end_world` → `load` → 同位置同 `data` 的实体各一；② 列未加载的实体在 `load` 后不出现，`stream_around` 到位后出现。
5. 票尾 `## 实测记录`：各 tick 数实测、合并 / 消失 / 满包结果、存档实体数。

## 不要做
- 不做经验球吸引 / 分裂 / 多球分配（M2）；不做掉落物渲染堆叠数（1/2–16/17–32…，W3 渲染）；不做生物掉落（`entity_drops` 钩子 W7）；不做物品旋转以外的动画。
- 不在引擎写 10 / 40 / 0.75 / 6000 / 0.04 / 0.98 / 0.91 任何原版数字（全经 rule，`rule_defaults` 缺省非原版）；不用全局 `randf`。
- 不改 `McEntity` / `McPlayer` 成员数；不在 `public/` 出现内部类型名。

## 提示
- 实体 tick 与玩家 tick 同口径（3 物理帧 = 1 tick）；拾取判定每 tick 一次即可，不必每帧。
- `overlap` 用层掩码 `McEntities.LAYER_ITEM`；合并时自身也在结果里，跳过 `other == self`。
- 持久化 `data` 里的 `McStack` 转字典 `{item_id, count, data}`（StringName → String，加载时还原）。
- 测试加速：直接改 `_age`（白盒）而非真跑 6000 tick。
- 两路并行：改 `mc_entity.gd` / `mc_entities.gd`（B 线自有）；`mc_player.gd`（A 线 W2-03 已收口）加 `inventory` 拾取与 `add_xp` 实装需 lead 合并；日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（2026-12-03 · B 线 W2-05 实装）
1. 验收1：--import 经 godot-headless.test.js 自动重建零错误；npm test GUT 全量 19 脚本 96/98 绿（仅 test_streaming 2 例红 = A 线 W1-06 并行未收口）；T1 绿（M 177/180，McEntity 19 成员未变、新增全 `_` 私有）；T3 绿（引擎零原版数值，全经 rule）；T2 零命中。
2. 用例：test_item_entity.gd 8 用例 + test_xp_orb.gd 2 用例，共 10 用例 / 58 断言全绿（先经 tests/tmp205 隔离目录验证，正式跑 tests/unit 全量绿）。
3. 拾取：自然掉落第 9 tick 不拾、第 10 tick 入包且 `item_picked_up` 载荷 [Node3D 玩家, data 快照字典] ✓；thrown 第 39 不拾、第 40 拾 ✓（结算序 = 先减 `_pickup_delay` 再判 0）。
4. 合并：0.75 下一 tick 并 ×64（`_age`/`_pickup_delay` 取 min，despawn 幂等防同 tick 双并）✓；0.76 不合 ✓；异 id 不合 ✓。
5. 消失：`_age=5999` 再 2 tick 消失 ✓；列卸载（`_columns.erase` 白盒模拟，stream_around 当时为 stub）`_age` 暂停、恢复续计 ✓。
6. 满包：36×64 后掉 5 → 实体留原地、count 5、`_pickup_delay=10` ✓。
7. 重力：y=10 落地实测 24 tick vs `v=(v−0.04)×0.98` 序列 24–25（±1 内）✓；落地后 `_v.x` 每 tick ×0.91 ✓。
8. 经验球（替身 add_xp 按契约 7，W2-03 实装同口径）：7→L1 余 0；9→L2 余 0；30→L4 余 6（vanilla 曲线 7,9,11,13 连续拾取；票面括号"7,9,13→29"与其曲线不一致，按 rules.json 实测）；零包空曲线不升级 ✓。
9. 存档：`_save_list` 3 item + 1 xp_orb → 清场 → `_load_list` 同位置同 data 各一 ✓；未加载列挂起不出现、列就绪后下一物理帧恢复 ✓；Mc.save meta 接线**未做**（mc_save.gd 尚不存在，W1-07 留待合并）。
10. 坑①：`await physics_frame` 在该帧节点处理**前**发出，tick 推进须 `3n 帧 + process_frame` 收尾，否则每次调用漂 1 帧；坑②：并行合并曾覆盖本票 `_ready` 的延迟/visual 初始化分支，已补回（合并者注意保留）。
11. 坑③：`Mc.game.player`（W2-03 未落地）经反射 `Mc.get("game")` 读取，测试用 `Mc.entities._test_player` 注入替身；契约 1 的 drop 动作与契约 7 的 `McPlayer.add_xp/inventory` 归 mc_player.gd，本票未动 A 线文件。
12. 偏差：占位 visual 用 StandardMaterial3D + chunk 材质同一 atlas 纹理的 uv1 变换取格（BoxMesh UV 走不了 chunk shader 的像素 UV 约定）；xp_orb 无拾取延迟（票验收③要求下一 tick 即拾）。
