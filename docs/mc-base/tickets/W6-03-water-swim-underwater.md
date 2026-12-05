# W6-03 静态水：游泳物理分支 + `swim` 姿态 + `fluid_level` + 水下视觉
> 依赖：W6-02（`mc_player.gd` 串行）· 预估 1.5 d · 上游：m1-w5-plan §1.5 / §1.3（`water_*` / `player_hitbox_swim` 键）· spec §2.2 M1-06 / M1-07 行 · §3.2 R6 · §8.3 流体行 · B1 §4.7–4.8 · V#11/#14 · API §3.1（`fluid_level`）/ §3.3（`pose`）/ §7（`WorldEnvironment` 引擎持有）· 对应验收 B7 · 写域 = C 线

## 目标
可游泳、淹不摔：① `player_motor` 水中分支（纯函数，系数全经 rule）；② `_in_water / _head_in_water` 判定与 `pose = swim` 放行（碰撞箱 0.6×0.6、眼高 0.4）；③ `_fall` 入水清零；④ `fluid_level` 实装；⑤ 水中位移疲劳 `swim`；⑥ 水下视觉（引擎持有 `WorldEnvironment` + HUD `water_overlay`）。核实结论：W2-03 无任何游泳分支，本票为新写。

## 契约
1. `internal/player_motor.gd`：`post_tick(v, input, rules, on_floor)` 读 `input.in_water`；水中分支：`vy = (vy + (input.jump ? rules.water_swim_up : 0)) × rules.water_drag − rules.water_gravity`（撞顶 `hit_ceiling` 仍清零）；水平 `drag = input.sprint ? rules.water_sprint_drag : rules.water_drag`，`vh = vh × drag + wish × rules.water_accel`；`pre_move`：`input.in_water` 真 → 不触发地面跳（早退）。`McPlayer._rules()` 加 5 键、`_input_dict()` 加 `"in_water"`。
2. `mc_player.gd`：每刻首帧 `_update_fluid_state()`：`_head_in_water = _is_fluid(floori(eye_pos()))`（W6-01 的 `_head_in_water()` 改读字段）、`_in_water = _head_in_water || _is_fluid(floori(global_position + Vector3(0, 0.1, 0)))`（`_is_fluid(p)`：`get_block(p).def()` 非 null 且 `is_fluid`）；`_post_frame`：`_in_water → _fall = 0`；疲劳：`_in_water` 时 tick 末位移 → `_exhaust(&"swim", 米数)`（替代疾跑分支），陆地照旧。
3. `pose`：setter 放行 `&"swim"`（`crawl` 仍拒）；`_pre_move` 姿态决策：`_in_water && (_sprint || _sneak)` → `pose = &"swim"`；`!_in_water` 且当前 `swim` → `pose = _sneak ? &"sneak" : &"stand"`（stand 顶头检测照旧）；`_apply_pose()` 选 `_swim_cap`（`_make_capsule(&"player_hitbox_swim")`，`_ready` 建）；`eye_height_swim` 已在表。
4. `mc_world.fluid_level(pos)`：`get_block(pos).def()` 非 null 且 `is_fluid` → 8（M1 静态水全为源），否则 −1。
5. 水下视觉（表现）：`mc_world._begin` 挂 `WorldEnvironment`（`_chunk_root` 同级，`environment = preload("res://mc_engine/internal/env/day.tres")`）；内部 `_set_underwater(b: bool)`：`environment = b ? underwater.tres : day.tres` + `Mc.hud._set_water_overlay(b)`；玩家在 `_head_in_water` 变化时调一次。`internal/hud/water_overlay.tscn`（`ColorRect` full-rect、`mouse_filter = IGNORE`、颜色住场景）；`hud_root.gd` 建一次置于 HUD 子 Viewport 第 0 子节点。
6. `rules.json` 加 6 键：`water_drag 0.8`、`water_sprint_drag 0.9`、`water_gravity 0.02`、`water_accel 0.02`、`water_swim_up 0.04`、`player_hitbox_swim [0.6, 0.6]`（R6 / V#14；`_DEFAULTS` 已加齐）。
7. `raycast(hit_fluids = true)`（W2-02 DDA）与水 decor 面（W1-01）不动；`_mine_ctx.is_underwater` 复用 `_head_in_water`。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1 / T2 / T3：motor 零字面）。
2. `GUT(unit/test_water_swim.gd)` 纯函数段（脱离 SceneTree，rules 表直接给原版值）：① 按 jump：`vy` 序列 0 → 0.012 → … 稳态 ≈ 0.06 格/刻上浮（±0.005）；松手稳态 ≈ −0.1 格/刻下沉；② 水平滑输入稳态 = 0.08 格/刻（陆地 0.2159）；③ 垂直撞顶 `vy > 0 → 0`；④ 零包缺省（`water_drag 1.0 / 其余 0`）水中 `vy` 恒 0。
3. 场景段（夹具：`edit` 造 5×5×5 水池，岸上 / 水中 `teleport`）：⑤ 脚格入水 + 疾跑键 → 1 刻内 `pose == &"swim"`、`_shape.shape.height ≈ 0.6`、`eye_pos().y − global_position.y ≈ 0.4`；`teleport` 到岸 → `pose == &"stand"`；⑥ 从 10 格高落入水池 → `_health` 不变；⑦ 水中按 jump 不触发地面跳（水面处不沉）；⑧ `fluid_level(水格) == 8`、空气 / 石 −1；⑨ 水中移动 10 m → `_exhaustion ≈ 0.1`（`swim` 0.01/m）；⑩ 眼格入水 → `Mc.hud._water_overlay.visible` 真、`Mc.world._env.environment == underwater.tres`；出水复原。
4. 回归：`GUT(unit/test_player_physics.gd / test_drown.gd / test_mining.gd / test_survival.gd)` 绿。
5. `DESK(hud_shot.gd -- --scene=underwater)` → `hud_underwater.png`：画面蓝色占比 > 50%（像素断言）+ 目检。
6. 票尾 `## 实测记录`：稳态实测值、用例数、偏差。

## 不要做
- 不做流动水 / 源头 / 岩浆（M2）；不做 `crawl` / 梯子 / 滑翔；不做游泳动画、水面贴图 / 波纹、水面高度（满格水）；不做实体游泳（W7）。
- 不改 `volume_dda.gd` / `chunk_mesher.gd`；不加公开成员（`_in_water` 等皆内部字段）。

## 提示
- 稳态推导（写测试期望）：按 jump 不动点 `v* = (up × drag − g) / (1 − drag)` = 0.06；松手 `v* = −g / (1 − drag)` = −0.1；水平 `v* = accel × drag / (1 − drag)` = 0.08。
- 水中判定每刻首帧一次（`get_block` O(1)），别在物理帧重复；`eye_pos()` 用 `_pose_applied` 眼高。
- `CapsuleShape3D.height` 须 ≥ 直径：0.6 恰可；若 Godot 报错改 0.61 并记实测（登记 T3）。
- `pose` setter 放行 `swim` 只写 `_pose`，形状应用仍在物理帧 `_reconcile_pose`（W4-05 口径）。
- `WorldEnvironment` 在 headless 可建可赋值（无渲染不报错）；颜色住 `.tres` / `.tscn`（不在 T3 扫描面）。
- overlay 置于 HUD 子 Viewport 第 0 子节点（最底、不挡鼠标）；`_set_water_overlay` 只是 `visible` 切换。

## 实测记录
- 验收 1：`--import` 零错误；GUT 全量 49 scripts / 311 tests / 29497 asserts 全绿（T1 M 177 / N 28 / D 54 不变；T3 motor 零字面：唯一新字面 `0.0` 经 t3:allow + file_allow 登记 player_motor.gd）。
- 验收 2 纯函数段：① 水中按 jump 首刻 vy = 0.012、60 tick 稳态 0.0600（±0.005 达标）；松手稳态 −0.1000；② 偏差：票提示式 `accel×drag/(1−drag) = 0.08` 与契约式 `vh = vh×drag + wish×accel` 的不动点 `accel/(1−drag) = 0.1` 矛盾（W2-03 头注同款摩擦序问题）→ 按契约式实装，实测稳态 0.1000 格/刻（陆地 0.2159 参照不变）；③ 撞顶 vy>0 → 0 ✓；④ 零包缺省 40 tick vy 恒 0 ✓。
- 验收 3 场景段：⑤ 脚格入水 + 疾跑键 1 刻内 pose=swim、胶囊高 0.6（`_make_capsule` 补 Array→Vector2 归一：vanilla rules.json 数组原样返回，原实现必回落零包缺省 1.0）、眼高 0.4；teleport 岸上 → stand ✓；⑥ 10 格落水 _fall 入水清零 → _health 20 不变 ✓；⑦ 水中 jump 首刻 vy = 0.012（非 0.42 地面跳）✓；⑧ fluid_level 水 8 / 空气·石 −1 ✓；⑨ 白盒直推 _post_frame 10 m → exhaustion 0.1（swim 0.01/m）✓；⑩ 眼格入水 → `Mc.world._env.environment == underwater.tres` + `Mc.hud._water_overlay.visible` 真，出水复原 ✓。
- 验收 5：`DESK(hud_shot.tscn -- --scene=underwater)` → `godot/test-results/hud/hud_underwater.png`，blue_ratio = 0.9055 > 50%（b > r 且 b > g 判蓝）+ 目检蓝雾 + 色覆盖 ✓。
- 偏差（契约 5，T8 棘轮约束）：`_set_underwater` 的「玩家变化时调一次」改为 mc_world._on_tick / mc_hud._on_tick 各自轮询 `Mc.game.player` 的 `_head_in_water` 字段、变化才切换——mc_player.gd（基线 2）/ mc_world.gd（基线 0）/ mc_hud.gd（基线 3）均无 seam 余量，不得穿 `Mc.<facade>._`。
- 偏差：`test_drown` ⑤ 传送后补 `_update_fluid_state()`（`_mine_ctx` 改读字段后需刷新；①–④ 经 `_survival_tick` 顶部刷新不受影响）。
- 未决（非本票写域）：`test_inventory_rules.test_hotbar_key_and_wheel` 在全量 GUT 偶发红（本轮 npm test / test:engine 各命中一次；独立复跑与另两轮全量均绿）。插桩定位根因：树中残留一名叫 "Player" 的 McPlayer（y ≈ −28348 持续坠落，来自更早某 start_world 用例未清的 Mc.game.player），其 `_hotbar_tick` 先行 `_take_wheel` 偷走滚轮事件（slot=4、`Mc.input._wheel`=0、find_children 计到 2 个 McPlayer 实证）。建议后续票把该泄漏源接入 world_reset 或让 wheel 归 Mc.input 每 tick 清算。
- 收口门禁：`node --test test/mc-engine/*.test.js` 37/37 绿（T1 M 177 / N 28 / D 54 零变；T8 seam 总量 48 = 基线 48 未增；T3 绿）；`npm run test:engine` 唯一红项即上述偶发滚轮用例，其余全绿。
