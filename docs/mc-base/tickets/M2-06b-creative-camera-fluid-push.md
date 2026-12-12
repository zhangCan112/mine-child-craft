# M2-06b 创造模式、第三人称、流体推力与环境伤害

## 目标
补齐三组玩家侧机制，全部零公开 API 扩容：① 创造模式完整化（双击空格飞行、瞬破且无掉落、放置与使用不消耗、免环境伤害）；② F5 三视角切换（第一人称 / 背向第三人称 / 正向第三人称）与玩家世界模型；③ 流体对玩家与实体的推力（`flow_vector` 接入）与通用环境伤害（着火、岩浆、窒息、虚空、仙人掌、细雪）及垫脚免坠落伤。

## 契约

1. **游戏模式内部机制（`public/mc_player.gd`、`internal/player_motor.gd`）**：
   - 现有 `_game_mode`（`survival` / `creative`）读取处扩展为 `internal/player_motor.gd` 的纯函数 + `mc_player.gd` 的薄编排：
     - **创造飞行**：`_flying: bool`；`jump` 在 `rule("creative_double_jump_ticks")` 窗口内按下两次切换飞行；飞行中 `jump` 上升、`sneak` 下降、松开悬停；飞行物理走 `Motor.post_tick` 新增分支（输入 `flying: true`：`v.y` 不受重力，用 `rule("creative_fly_speed")` 与 `rule("creative_fly_vertical_speed")` + 阻力 `rule("creative_fly_drag")`），落地不自动退出；飞行中 `_fall = 0`。
     - **瞬破无掉落**：`_game_mode == &"creative"` 时挖掘直接 `edit(pos, AIR, &"player_break")`，VanillaPack 的 `block_drops` 钩子由 `can_harvest` 同款通道判 creative（本票只在引擎侧把 `cause` 保持 `player_break` 并把 `ctx`/tool 标记为 creative：通过 `break_settlement.settle(..., cause)` 新增可选参数 `creative := false`，creative 时不 spawn 掉落与经验）。
     - **不消耗**：创造模式 `_try_place` 成功后不扣栈、`_eat_tick` 不进入、工具耐久不扣（`apply_durability` 增加 creative 短路）。
     - **免环境伤害**：创造模式下 `_post_frame` 的坠落伤害、`_survival_tick` 的溺水/饥饿整段跳过（现有 `damage()` 已对 creative 早退，这里补齐调用点短路）。
   - 所有数值经 `rule`；零包 `rule` 缺省 `creative_fly_speed = 0` ⇒ 飞行不可用（T3 零包无数值不受影响）。

2. **F5 三视角（`public/mc_player.gd` + 新建 `internal/player_camera.gd`，无 `class_name`）**：
   - `Mc.input` 已有 `perspective` 动作；`mc_player.gd::_gameplay_tick` 读 `Mc.input.just_pressed(&"perspective")` 循环切换 `_view_mode`（`0` 第一人称 / `1` 背向第三人称 / `2` 正向第三人称）。
   - `internal/player_camera.gd`：挂在玩家相机上的内部脚本节点（或纯函数类 + `mc_player.gd` 编排），第三人称时把 `Camera3D` 沿视线后移 `rule("third_person_distance")`，用 `PhysicsServer` 不可用（T2 禁）→ 改用玩家自身 `test_move` 或 `Mc.world.raycast`（体素 DDA，公开 API）从眼位向后做遮挡收缩，防穿墙。
   - **玩家世界模型**：`internal/player_model.gd`（无 `class_name`）用 `SurfaceTool` 程序化构建 Steve 比例人形（头 8×8×8 / 身 8×12×4 / 臂 4×12×4 / 腿 4×12×4 像素，1/16 缩放；原版 UV 布局可用 `packs/vanilla/textures/entity/player/walk.png`，若缺失则程序化肤色与衣色占位并 `push_warning` 一次），挂玩家子节点，第一人称隐藏、第三人称显示；行走摆腿复用 `model_builder.apply_swing` 同款参数化（`rule limb_swing_*`）。
   - 第一人称时 `held_item` 组件照常；第三人称时隐藏 `held_item`（`Mc.hud` 内部 `_residents[&"held_item"]` 经公开途径不可达 → 在 `held_item.gd` 内订阅 `Mc.events` 新事件 `view_changed [player, mode: int]`；事件名加入 `McEvents.EVENTS` 并同步 `test_t1_api_registry.test.js` 的 `expected` 列表与 `engine-api-v0.1.md` §3.10）。
   - HUD 结构约束：新内部脚本不得有 `_process/_physics_process`（相机更新放玩家 `_physics_process` 末尾编排，玩家不在 HUD 目录）。

3. **流体推力与环境伤害（`public/mc_player.gd`、`public/mc_entity.gd`）**：
   - 玩家每刻 `pre_move` 前读取所在格：若 `Mc.world.fluid_level(feet) >= 0`，取 `_FluidEngine.flow_vector(feet)`（公开静态函数，M2-01 已落）叠加到 `_v.x/_v.z`（上游推动，岩浆同样适用）。
   - 实体 `mc_entity.gd::_integrate`：非飞行、非 static 的 mob / item / xp_orb 在流体格内同样叠加 `flow_vector`。
   - **通用环境伤害（玩家 + 实体共用纯函数 `internal/environment_damage.gd`，无 `class_name`）**：
     - `static fire_ticks(...) -> int`：实体 `data["burning"]`（已有）驱动的每 `rule("fire_damage_ticks")` 一次 `rule("fire_damage")` 伤害——玩家版新增 `_fire_ticks: int` 状态：站入岩浆或着火方块（`tag minecraft:fire`）时置 `rule("fire_duration_ticks")`，入水清零；每刻递减。
     - 岩浆伤害：`rule("lava_damage_ticks")` / `rule("lava_damage")`；窒息：头格实心且 `hitbox == "full"` 每 `rule("suffocate_damage_ticks")` 一次 `rule("suffocate_damage")`；虚空：`y < rule("void_min_y")` 每 `rule("void_damage_ticks")` 一次 `rule("void_damage")`；仙人掌：贴靠 `tag minecraft:cactus` 方块每 `rule("cactus_damage_ticks")` 一次 `rule("cactus_damage")`；细雪冻结：`in_powder_snow_ticks` 与 `freeze_damage`（`rule("freeze_ticks")` / `rule("freeze_damage")`，方块 tag `minecraft:powder_snow`）。
     - **垫脚免坠落伤**：落地格 tag ∈ {`minecraft:fall_damage_resetting`}（干草块、蜂蜜块等）或流体 → 清零 `_fall`；床/梯/蛛网 tag `minecraft:fall_damage_resetting`-等价集合全部走 tag（T3 零内容词：引擎只查 tag，由 VanillaPack 在 `rules.json` 提供 `fall_damage_reset_tags` 数组更合规 —— 采用 `rule("fall_damage_reset_tags")`）。
   - 所有 tick 与伤害值经 `rule`，VanillaPack `rules.json` 新增：`fire_duration_ticks 300`、`fire_damage_ticks 20`、`fire_damage 1`、`lava_damage_ticks 10`、`lava_damage 4`、`suffocate_damage_ticks 20`、`suffocate_damage 1`、`void_min_y -128`、`void_damage_ticks 10`、`void_damage 4`、`cactus_damage_ticks 10`、`cactus_damage 1`、`freeze_ticks 140`、`freeze_damage 1`、`fall_damage_reset_tags []`（VanillaPack 当前方块子集无干草等 → 先给空数组，机制就位即可被后续方块数据启用）、`creative_fly_speed 0.5`、`creative_fly_vertical_speed 0.3`、`creative_fly_drag 0.8`、`creative_double_jump_ticks 8`、`third_person_distance 4.0`。
   - 修改 `rules.json` 后必须运行 `node godot/tools/bake-vanilla-blocks.mjs` 同步 `bake-manifest.json` sha1。

4. **代码与门禁铁律**：
   - **零注释**（T9）、**T1 零增员**（`McPlayer` 23 成员不变；所有新增 `_` 前缀）、**T8 零新 seam**（`mc_player.gd` 当前 seam 计数 2 不得增加；`mc_entity.gd` 计数 1 不得增加；新内部文件零 `Mc.<svc>._xxx`、零 `player._xxx` / `e._xxx` 参数式访问——**注意**：`internal/environment_damage.gd` 若接收 `player` 参数并访问 `._xxx` 会命中 `param_seams` 棘轮 ⇒ 设计成纯函数：入参全部为基础类型（pos、状态字典、rule 表），由 `mc_player.gd` / `mc_entity.gd` 自己读写私有字段）。
   - **T3 零数值**：`mc_engine/` 只用 `global_allow` 字面量（`0, 1, -1, 2, 3, 4, 6, 8, 15, 16, 20, 60, 255, 1000, 0.5, 1.0`），其余经 `Rule.value/read`。
   - **新增事件**：`view_changed` 需同步 4 处——`mc_events.gd` EVENTS、`test_t1_api_registry.test.js` expected、`engine-api-v0.1.md` §3.10、`tests/gate/test_t4_trial_pack.gd::test_event_payload_types`（若该用例逐名断言全部事件则补一条类型化断言）。
   - GDScript Tab 缩进；HUD 目录零帧回调；引擎零墙钟。

## 验收

新建 `godot/tests/unit/test_creative_camera.gd` 与 `godot/tests/unit/test_env_damage.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **创造飞行**：creative 玩家双击 jump → `_flying` 真；按住 jump 上升、sneak 下降、松开悬停（y 稳定）；落地 `_fall == 0` 不受伤。
2. **创造瞬破无掉落**：creative 挖石头 → 方块立即变空气、场景无 `mc:item`、工具栈数不变。
3. **创造放置不消耗**：creative 放置 64 个木板后栈数仍 64。
4. **F5 三视角循环**：三次 `perspective` → `_view_mode` 依次 1 → 2 → 0；第三人称相机相对玩家后移 ≈ `third_person_distance`；背墙时后移距离收缩不穿墙；玩家模型第一人称隐藏、第三人称可见；`view_changed` 事件载荷 `[player, mode]` 类型正确。
5. **流体推力**：平地水流（M2-01 场景）中站立于流动水格的玩家每刻被推向下游（位移方向与 `flow_vector` 一致）；实体掉落物同样被推动。
6. **环境伤害**：岩浆中每 10 tick 掉 4 HP；头嵌实心方块每 20 tick 掉 1 HP；y < −128 每 10 tick 掉 4 HP；着火状态入水清零；`fall_damage_reset_tags` 含某方块 tag 时从高处落到该方块上不受伤；creative 下以上全部不受伤。
7. **零包静默**：零包下 `rule` 缺省 ⇒ 无飞行、无环境伤害、无推力（`fluid_rules` 为空 ⇒ `flow_vector` 返回零）。

## 不要做
- 不做旁观模式、冒险模式（M3 以后）。
- 不修改 `mc_world.gd`、`fluid_engine.gd`、`light_engine.gd`、`mc_hud.gd`（Wave 2 其他票写域）。
- 不改 Steve 皮肤资产管线（程序化占位即可；原版皮肤贴图接入留资产票）。
- 不运行 Godot / GUT；只写代码 + `gdlint` + Node 静态门禁。

## 提示
- `mc_player.gd` 中 `_game_mode` 已存在且 `damage()` / `_gameplay_tick` 已按 creative 分支，扩展时复用。
- `held_item.gd` 订阅 `view_changed` 时 handler 形参必须恰好 2 个（T10）。
- `_FluidEngine` 常量可在 `mc_player.gd` / `mc_entity.gd` 顶部 `preload("res://mc_engine/internal/fluid_engine.gd")` 取静态函数，不属于 T8 seam。
- 改 `rules.json` 后跑 `node godot/tools/bake-vanilla-blocks.mjs` 再跑 `--verify`。

## 实测记录（2026-12-12，施工 glm-5.3-flash / 审查与验收 glm-5.4）

- 首轮审查与回归修复：
  - 修复 `environment_damage.gd` 燃烧节奏与 `mc_player.gd` 燃烧倒计时及视角俯仰方向（正向第三人称不再反转俯仰）。
  - 修复 `mc_player.gd::_update_body` 在第一人称与静止时提前返回，避免多余 `limb_swing_per_block` 规则查询（保持 `test_entity_tick_range::test_idle_mob_does_not_reapply_swing` 0 次读数）。
  - 修复 `break_settlement.gd::_is_marked_creative` 先查 `world.has_meta(&"player_break_creative")` 再读，消除无 meta 时 Godot `get_meta(..., null)` 引擎报错。
  - `mc_entity.gd` 在 `_integrate()` 与 `_tick_item_orb()` 接入流体推力，保留无 goal 实体不进 `_integrate()` 的既有靶子行为（`test_combat::test_crit` 保持绿）；`test_env_damage.gd` 同步验证 mob 与掉落物 `mc:item` 的下游推力。
- 实测结果：
  - `test_creative_camera.gd`：**11/11 全绿**（6.9 s）
  - `test_env_damage.gd`：**11/11 全绿**（14.6 s）
  - `npm run test:fast`：**78/78 全绿**（T1 `N=28/32 M=180/180 D=56/56`、T8 seam/alias/param_seams 零新增、T9 零注释）
  - `npm run lint:gd`：零告警
  - 全量 `npm run test:gut`：**100 套件 / 780 用例 / 777 通过**，仅余 3 条存量基线旧红（`test_drop_one`、`test_gravity_and_friction`、`test_water_jump_not_ground_jump`），零新增回归。

