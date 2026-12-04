# W5-02 火把方块光 BFS（整区块重算）+ `light_emission` 数据 + 昼夜天光系数接线
> 依赖：W5-01 · 预估 1.5 d · 上游：m1-w5-plan §1.1（方块光 / 昼夜段）· spec §2.2 M1-04 行 · §8.3 光照 / 昼夜行 · §9.1 光照 / 昼夜行 · B1 §5.2–5.5 · V#48–#50 · API §3.1（`get_block_light / get_sky_light`）/ §3.6 · P-07 · 对应验收 B2 · 写域 = A 线

## 目标
① `LightEngine.block_apply(world, c)`：3×3 邻区块发光格为种子、每格 −1 BFS、**只写中心区块**（"整区块重算"口径）；② 触发：`edit` 后重算（含熔炉 `lit` 翻转 → 13、拆火把归零、近边界连带邻区块）+ 每列首次进网格前重算（存档恢复的火把）；③ 昼夜：`get_sky_light` 改**有效天光**、`block_material.sky_factor` 每刻写入、`do_daylight_cycle` 门。

## 契约
1. `light_engine.gd`：`static emission(state) -> int`（`state.get_prop(&"lit") == true && def.light_emission_lit >= 0` → `light_emission_lit`，否则 `light_emission`）· `static block_apply(world, c) -> Dictionary`：① 种子——遍历 3×3 邻列（`is_loaded` 才算）每个非空区段，调色板中 `emission > 0` 的索引扫 `sec.ids` 命中格入桶 `(pos, lvl)`；② 中心列非空区段 `block_light.fill(0)`；③ **桶队列**（`MAX_LEVEL + 1` 个桶，lvl 高→低弹出 ⇒ 每格首次写入即最大值）：出队 `(p, lvl)`，`lvl ≤ 1` 跳过；6 邻 `q`：`op = opacity(q)`（≥ 15 跳过），`next = lvl − max(1, op)`；`q` 在中心区块 → `sec.block_light[i] < next` 时写、记 `{sy: true}`、`next > 1` 入桶；不在中心区块（边距区，只在编辑距边界 < 半径时存在）→ `Dictionary[Vector3i → best]`，`best < next` 时写并入桶；④ 返回变化区段集合。`relight` 合并天光列 + `block_apply`。
2. 触发：`streamer._push_mesh_jobs`——列首次进网格前（`ChunkColumn` 新字段 `block_lit_done`）调 `block_apply` 并置位（覆盖存档恢复列）；`mc_world._mark_dirty_and_queue`：本区块登记天光列 + 推 `light:` job；编辑格距某边 < `LightEngine.MAX_LEVEL − 1` → 相邻区块也推 `light:nc` job（无天光列，只跑方块光）。
3. `mc_world.get_sky_light(pos)`：几何值 `geom`（现状口径）→ `clampi(roundi(geom * Mc.clock.sky_light_factor()), 0, 15)`（偏差登记：spec §8.3 写 floor，`15 × 4/15` 双精度下取整得 3，改 round）；`_on_tick`：`f = Mc.clock.sky_light_factor()`，`not is_equal_approx(f, _sky_factor)` → 写 `_sky_factor` + `block_material.set_shader_parameter(&"sky_factor", f)`（`_begin` 初始化一次；headless 可写）。
4. `mc_clock.gd` `_tick`：`day_ticks > 0 && bool(_Rule.read(&"do_daylight_cycle", true))` 才 `_sync_time_of_day`（`tick_count` 照增）；`rule_defaults._DEFAULTS` 加 `&"do_daylight_cycle": true`；`rules.json` 加 `"do_daylight_cycle": true`（P-07）。
5. 数据核对（不改烘焙器）：`vanilla_blocks.json` 火把 `light_emission 14`、熔炉 `light_emission_lit 13`、树叶 / 水 `light_opacity 1`——`GUT(unit/test_vanilla_pack.gd)` 加 3 条断言。
6. T3：BFS 只用 `MAX_LEVEL − 1` / `1`；无新字面；`is_equal_approx` 无字面。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1 / T2 / T3 / module-header）。
2. `GUT(unit/test_block_light.gd)`（`plain_blocks` + 自注册 `test:torch`〔`light_emission 14`〕/ `test:lamp`〔`lit` 属性 + `light_emission_lit 13`〕，平地自建列）：① 火把格 14、6 邻 13、距 5 格 9、距 14 格 1、距 15 格 0；② 一墙之隔 0（绕射侧 12）；③ 隔 1 格水 −2（13 → 12）；④ 拆火把 → ≤ 2 物理帧后全 0；⑤ 区块边界放火把：两侧都正确（邻区块 13）；⑥ 路径放不透明块 → 后方 0；⑦ `lit` 翻转：`edit(lamp, state.with({"lit": true}), &"pack")` → 本格 13、邻 12；翻回 false → 0。
3. 存档恢复：放火把 → `await Mc.save.save(1)` → `end_world(false)` → `Mc.save.load(1)` + 列就绪 → `get_block_light(火把格) == 14`。
4. 昼夜：`GUT(unit/test_clock.gd)` 回归 + 新增：`set_time_of_day(6000)` → 地上格 `get_sky_light == 15`；`set_time_of_day(18000)` → `== 4`；正午 → 午夜推进后 `block_material.get_shader_parameter("sky_factor")` ≈ 0.2667；rule `do_daylight_cycle = false` → 推进 100 tick `time_of_day` 不变、`tick_count` 照增。
5. `GUT(unit/test_streaming.gd / test_light_edit.gd)` 回归绿；DESK `hud_shot.gd` 夜景 + 火把光斑截图（若 `hud_shot` 无 `--tod` 注入则本条记"未做"，不加工具）。
6. 票尾 `## 实测记录`：BFS 用例数、单次 `block_apply` 耗时（1 / 10 火把，`Time.get_ticks_usec` 只许在测试内）、偏差。

## 不要做
- 不做减光反向传播 / 增量去重 / 定向不透明度（M2）；不用 `Light3D`；不做日月 / 天空色。
- 不动 `mc_player.gd`；不改 `daylight_curve`（已在 `rules.json`）；`sky_factor` 只在值变时写，不进 `_process`。

## 提示
- 读邻列用 `Mc.world._column_at(c)` 直取（引擎内部），不走 `get_block`（慢）；opacity 用 `pal_opacity` 表而非逐格查 def。
- 1 火把 ≈ 1.5k 格、10 火把 ≈ 8k 格；边距区字典只在编辑距边界 < 半径时非空。
- `get_sky_light` 在 job 前是旧值：验收统一等 ≥ 2 物理帧 + 1 `process_frame`。
- `ChunkColumn.block_lit_done` 是内部字段（不计 T1）；`_begin/_end` 不需清（列随世界重建）。
- 桶队列用 `Array` of `Array[Vector3i]`，避免 Dictionary 作队列（慢）。

## 实测记录
- 2026-12-04 · 实现 glm-5.3-flash · Godot 4.7.2 headless
- 静态门（node --test test/mc-engine/*，除 godot-headless 外单独跑）：T1 / T2 / T3 / T4 结构 / module-header / gdlint / bridge-parity / minecraft-data / vanilla-raw 全绿（33 pass / 1 skip）；T8 棘轮红 1 处 = `mc_player.gd` 命中 4 > 基线 2（W6-01 并行线在改，非本票写域）
- GUT（tests/unit 全量）：28113/28117 asserts、SCRIPT ERROR 0；仅红 test_inventory_rules ×3 / test_survival ×1（W6-01 / W5-04 并行线文件）。本票：test_block_light 新增 8 用例、test_clock 回归 + 新增 2 用例（有效天光 15/4、sky_factor ≈ 0.2667、do_daylight_cycle 门）、test_light_engine / test_light_edit / test_streaming / test_vanilla_pack（+树叶 opacity 1 断言）全绿
- BFS 实测（验收值全中）：火把格 14、4 水平邻 + 上邻 13、距 5 格 9、距 13 格 1、距 14 格 0；封闭腔 0、墙格 0、墙顶 12；隔水 13→12；拆火把归零；区块西缘火把邻区块贴邻格 13；lamp lit true → 13/邻 12、翻回 → 0；save→load→列就绪重算 → 14
- block_apply 耗时（测试内 Time.get_ticks_usec）：1 火把 16.3 ms（冷缓存首调）、10 火把 33.3 ms；变化区段 1（同一纵向区段）
- 昼夜实测：set_time_of_day(6000) → 地上格 get_sky_light 15；(18000) → 4；sky_factor 材质参数 ≈ 0.2667（4/15）；rule false → 100 tick time_of_day 冻结、tick_count 照增、回 true 恢复
- 截图：DESK hud_shot.gd 无 --tod 注入 → 按票记"未做"，未加工具
- 偏差：① 票面"距 14 格 1、距 15 格 0"按 14−d 口径应为距 13 格 1 / 距 14 格 0；且末档 1 须入桶（契约"next > 1 入桶"改 next ≥ 1，出队 lvl ≤ 1 仍不外传）；② "一墙之隔 0"：开放空气域 BFS 必绕墙顶（实测墙后 10），按封闭腔口径断 0；③ relight 按契约末句合并 block_apply 变化集合
