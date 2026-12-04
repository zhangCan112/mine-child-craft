# W6-04 M1 中期集成验收：第一天循环端到端 headless 脚本（砍树 → 工作台 → 工具 → 石 → 熔炉 → 烧炼 → 食物 → 过夜）
> 依赖：W5-01…W6-03 全部合入 · 预估 1.0 d · 上游：m1-w5-plan §2 / §3 · spec §0 M1 定义 · §9.1 全表（生存 / 熔炼 / 光照 / 水行）· §9.2 A1–A4 / A6（headless 对应项）· §10.1 W5–6 验收列 · API §4 走查口径（只用公开 API + 引擎白盒）· 对应验收 B8 · 写域 = 集成（单人串行；只加测试 / 工具 / `.scratch` 记录，发现缺陷回票修，**不在本票改引擎逻辑**）

## 目标
一条 headless 脚本把 M1 第一天循环串起来并逐段断言：出生 → 砍树 → 木板 / 木棍 / 工作台 → 木镐 → 挖石 → 熔炉 → 烧原木得木炭 → 火把（方块光 14）→ 烤肉 / 吃（饥饿 / 饱和）→ 过夜（天光 4 / 15、火把仍亮）→ 死亡 / 重生（20/20/5）→ 存档重进（熔炉续烧、火把光恢复）；附桌面三图（白天 / 夜晚 / 水下）。它是 M1 中期的"活体证明"：VanillaPack 只靠公开 API 能完整搭出第一天。

## 契约
1. `tests/unit/test_day_one_loop.gd`（GUT，`Engine.time_scale = 8` 加速，`after_all` 复位 1.0）：`load(vanilla)` → `await Mc.game.start_world({seed: 7, view_radius: 3})` → 固定脚本段，每段断言后继续；`_helper`：`_find_block(id, r)`（出生点 ±r 扫 `get_block`，`is_loaded` 判定）、`_face(pos)`（玩家朝向目标格）、`_press(action, ticks)` / `_hold(action, ticks)`（`Input.action_press` + 帧循环）、`_ticks(n)`（`3n` 物理帧 + 1 `process_frame`）、`_take_result(screen)`（合成结果格取走到背包）。
2. 脚本段（断言数 ≥ 40）：① 出生：`player.global_position == spawn_point`、脚下列 `is_loaded`、`get_sky_light(头上格) == 15`（正午）；② 砍树：`_face(原木)` + 按住 `mc_attack` 循环直至 `count_of(oak_log) ≥ 3`（徒手 60 tick/根，`item_picked_up` ≥ 3）；③ 合成：E 开 `inventory` 屏 → 2×2 放 1 原木取 4 木板（×3 ≥ 12）→ 木板 → 木棍（≥ 4）→ 工作台 ×1（走 `hud_crafting` 真实格位；太脆时回退 `Mc.recipes.match` + `inventory.add`，记实测）；④ 放工作台（选中 + `_face` + `mc_use`）→ 右键开 `crafting` → 3×3 木镐 → 取走到背包 → `has(wooden_pickaxe)`；⑤ 挖石：`_face(石头)` + 选中木镐 + 按住 → `count_of(cobblestone) ≥ 8`（木镐 15–23 tick/块）；⑥ 熔炉：3×3 合成 → 放置 → 右键开 `furnace` → 槽 0 放 2 原木、槽 1 放 4 木板 → 关屏 → `_ticks(420)` → 槽 2 木炭 ≥ 2、`get_prop("lit")` 曾为 true（订 `block_edited` 计数）；⑦ 火把：木炭 + 木棍 → 4 火把 → 放置 → ≤ 2 帧 `get_block_light(火把格) == 14`、邻格 13；⑧ 食物：`inventory.add` 生猪排 ×1（猪 / 牛归 W9，记实测）→ 入炉 200 tick → 熟猪排 → `hunger = 10` → 选中 + 按住 `mc_use` 32 tick → `hunger 18`、`_saturation ≈ 12.8`、栈 −1；⑨ 过夜：`set_time_of_day(12000)` → `_ticks` 到 18000 → `sky_light_factor ≈ 4/15`、地上格 `get_sky_light == 4`、`block_material.get_shader_parameter("sky_factor") ≈ 0.2667`、`phase_changed(night)` 收到、火把格仍 14 → 推进到 24010 → 因子回 1.0；⑩ 溺水（可选段）：`edit` 造 3×3×3 水池、眼入水 320 tick → `_health −2`；⑪ 死亡 / 重生：`damage(50)` → `mc:item` 掉落 ≥ 1、`death` 屏 → `request_respawn()` → 出生点、20 / 20 / 5；⑫ 存档重进：熔炉再放 1 原木 + 木板，`cook` 到 100 时 `await Mc.save.save(1)` → `end_world(true)` → `start_world({save_slot: 1})` → `_ticks(120)` → 输出 +1、火把格 14、`time_of_day` 延续。
3. `tools/hud_shot.gd` 加 `--scene=day/night/underwater` 三场景（夜 = `set_time_of_day(18000)` + 火把；水下 = 眼入水）→ `godot/test-results/hud/hud_{day,night,underwater}.png`；像素断言：白天地面亮度 > 0.15、夜晚地面 < 0.08 且火把光斑处 > 0.3、水下蓝占比 > 50%。
4. `.scratch/mc-engine/day-one-loop.md`（已跟踪则只追加）：各段走真实屏幕 / 白盒回退的明细、tick 吞吐实测（`Engine.time_scale` 8 是否跟上）、缺陷清单（回票号）。

## 验收
1. `GUT(unit/test_day_one_loop.gd)`：全段绿、断言 ≥ 40、总墙钟 ≤ 120 s（headless）。
2. `npm test` 全绿（T1 M 177 / D 54、T2、T3、T4、T7、T8、module-header）；全量 GUT 无新增红。
3. `DESK(hud_shot.gd -- --scene=day / night / underwater)` 三图 exit 0 + 像素断言过；目检记录到 `.scratch`（`read_image`）。
4. `grep` 零命中：`res://mc_engine/` 本票零改动（`git diff --stat` 只含 tests / tools / .scratch / docs）。
5. 票尾 `## 实测记录`：段数 / 断言数 / 墙钟、回退明细、缺陷回票号、三图路径。

## 不要做
- 不在本票修引擎 / 包缺陷：红 → 定位到票 → 回票修 → 重跑（本票只加测试、工具、记录）。
- 不做生物 / 战斗 / 刷怪（W7+）、不做床睡觉跳时（M4）、不做面包（M1 无小麦，S-11）、不做箱子里存物（M4）。
- 不加公开成员；不改 `rules.json` 数值凑绿。

## 提示
- `Engine.time_scale` 只影响墙钟，不改每物理步 delta（物理行为与常速一致）；headless 跟不上（实测 tick 吞吐 < 期望）就降到 4 并记录。
- 瞄准照 `test_mining.gd / test_place.gd` 夹具口径（`rotation.y` 朝目标 + 眼高命中）；夹具列无碰撞体玩家会下坠 → 每轮 `teleport` 锚点或白盒 `_break_block(look_target())` 回退，记实测。
- 合成屏幕：`hud_crafting` 的格位写入用桥 `set_slot`（W3-04 契约），取结果 = 光标拿取或 Shift；回退路径只允许"跳过屏幕"，不允许跳过 `Mc.recipes.match`。
- 水池 / 树 / 石的位置全部由 `_find_block` 找，不写死坐标；seed 7 若无树 / 石换 seed 并记录（不改断言）。
- `item_picked_up` / `block_edited` 用成员变量接计数（lambda 按值捕获，W1-07 坑）。
- 三图脚本复用 W4-01 像素工具；夜晚断言取"火把光斑"需知道火把屏幕位置——用 `camera.unproject` 或固定视角站火把旁。

## 实测记录
（待填）
