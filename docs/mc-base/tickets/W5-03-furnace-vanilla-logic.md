# W5-03 熔炉 VanillaPack 逻辑（燃料 / 进度 / XP / `lit`）+ 熔炉屏火焰 / 箭头
> 依赖：W3-03（容器 3 槽）、W3-04（smelting 71 条已烘焙）、W4-05 合入（`mc_player.gd` **1 行**改动开工首日先合）· 预估 1.5 d · 上游：m1-w5-plan §1.2 / §1.6 · spec §2.2 M1-10 行 · §3.2 R12 · §9.1 合成与熔炉行 · B2 §6 · V#27/#28 · API §3.2（`smelt_result / fuel_ticks`）/ §3.10 / §3.12 / §4.5 · P-21 · 对应验收 B3 · 写域 = B 线

## 目标
熔炉"烧得动"：VanillaPack 入口脚本实现燃料 / 进度 / 经验 / `lit` 翻转状态机（自续计划刻 + `block_edited` / 容器 `changed` / `chunk_ready` / `world_*` 唤醒 + 存档片段 `vanilla:furnaces`），对**任何** `screen == furnace` 容器生效（TrialPack `trial:oven` 零脚本）；`Mc.recipes.smelt_result / fuel_ticks` 实装 + 烘焙 FUEL 表与 jar `experience`；熔炉屏火焰 / 箭头由引擎事件 `furnace_progress` 驱动（HUD 零轮询）。

## 契约
1. `public/mc_recipes.gd`：`smelt_result(input_id) -> McRecipe`（注册序首个 `SMELT && input == id`，无 → null；**返回类型 McStack → McRecipe**，拿 `cook_ticks / xp / result_id / result_count`；`api_registry.json` 同步）；`fuel_ticks(item_id) -> int`（首个 `FUEL` 的 `burn_ticks`，无 → 0）。`register`：SMELT 校验 `cook_ticks > 0`；**FUEL 校验 `input` 非空且 `burn_ticks > 0`（`result_id` 可空）**；两者皆按注册序、不缓存。
2. 烘焙：新 `tools/vanilla_fuel_table.json`（源 V#28，jar 无 fuel 表 V#139：coal / charcoal 1600、coal_block 16000、lava_bucket 20000、oak_planks / oak_log / crafting_table 300、stick / oak_sapling 100）；`bake-vanilla-recipes.mjs`：`xp` 改读 jar `experience`（现为占位 0）+ 末尾追加 FUEL 条目（`{kind: "FUEL", input, burn_ticks}`）；`--verify` 四计数和 1370 不变、另打印 `fuel 10`。
3. `vanilla_pack.gd` 熔炉段（T2：handler 纯快；禁新增 `Mc.xxx._` 调用）：字段 `_furnaces: Dictionary[pos → {burn_left, burn_max, cook, xp}]`、`_scheduled: Dictionary[pos → id]`、`_watched: Dictionary[pos → McInventory]`。`_setup` 末：`Mc.events.on(&"block_edited" / &"world_started" / &"world_ended", …)`、`Mc.world.chunk_ready.connect(_on_chunk_ready)`、`Mc.save.register_fragment(&"vanilla:furnaces", _furnaces_save, _furnaces_load)`（**须在世界开始前**）；`_teardown`：取消全部计划刻、断开 `chunk_ready`、清 `_watched`（events 由 `off_all` 回收）。
4. 唤醒源：`_on_block_edited(pos, old, new, cause)`——`new.def().screen == &"furnace"` → `_watch(pos)`（`get_container` 非 null 且未订阅 → `changed.connect(_on_container_changed.bind(pos))`）+ `_wake(pos)`；`old` 是熔炉而 `new` 非 → `_unwatch` + `_cancel` + `int(floor(xp)) ≥ 1` 则 `Mc.entities.spawn(&"mc:xp_orb", pos 中心, {value})` + `_furnaces.erase(pos)`；容器 `changed` → `_wake`；`chunk_ready(cx, cz)` → 唤醒该区块熔炉；`world_started` → 唤醒全部已存状态；`world_ended` → 清空。`_wake(pos)`：无计划刻且活跃〔容器存在 且（`burn_left > 0` 或 可开始）〕→ `_scheduled[pos] = Mc.clock.schedule(1, _tick_furnace.bind(pos))`。
5. `_tick_furnace(pos)`（计划 §1.2 七步）：首行 `_scheduled.erase(pos)`；容器 null → return（状态保留）；② `burn_left > 0 → −= 1`；③ 点火：`burn_left ≤ 0` 且 可烧〔`recipe = smelt_result(输入)` 非空 且 输出空 / 同 id 可叠〕且 `fuel_ticks(燃料) > 0` → `burn_left = burn_max = fuel_ticks`、燃料 −1；④ `burn_left > 0` 且 可烧 → `cook += 1`，`≥ recipe.cook_ticks` → 输出 +1、输入 −1、`xp += recipe.xp`、`cook = 0`；输入空 / 输出满 → `cook` **保留**、火焰照烧；⑤ `lit` 应然态（`burn_left > 0`）≠ `get_prop(&"lit")` → `Mc.world.edit(pos, cur.with({"lit": b}), &"pack")`；⑥ `Mc.events.emit(&"furnace_progress", [pos, burn_left / max(burn_max, 1), cook / max(recipe.cook_ticks, 1)])`；⑦ 仍活跃 → 再排。栈改动一律 `set_slot`（值语义：`with_count`）。
6. `public/mc_events.gd` `EVENTS` 加 `&"furnace_progress"`（载荷 `[pos: Vector3i, burn: float, cook: float]`，比例 0–1）。
7. HUD：`public/mc_hud.gd` `_open_screen(id, model, pos := Vector3i.ZERO)`（实例有 `_screen_pos` 则写入）；`mc_player.gd` `_try_use` ② 步传 `hit.block_pos`（**本票对 `mc_player.gd` 的唯一改动**）；`internal/hud/hud_furnace.gd`：`bind` 订阅 `furnace_progress`、pos 相等 → `Flame.ratio = burn`、`Arrow.ratio = cook`，`unbind` 退订；`public/hud/furnace_base.tscn` 加 `Flame`（`TextureProgressBar`，`fill_mode = BOTTOM_TO_TOP`，`@export var tex_flame`）与 `Arrow`（`LEFT_TO_RIGHT`，`@export var tex_arrow`），无贴图时 `StyleBoxFlat` 矩形；`packs/vanilla/hud/java_desktop/furnace.tscn` 继承基场景、贴图 = `gui/container/furnace.png` 的 `AtlasTexture`（区域由 facts 实测）。
8. TrialPack：若 `packs/trial` 无 SMELT 配方则加 `recipes/bake.tres`（`input = minecraft:oak_log`、`result_id = trial:baked`、`cook_ticks = 40`、`xp = 0.5`），`trial:baked` 物品 def 零脚本。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1 M 177 不变——返回类型不计；T2 vanilla 零命中；T3）。
2. `node godot/tools/bake-vanilla-recipes.mjs --verify`：exit 0、四计数和 1370、`fuel 10`；`vanilla_recipes.json` 熟猪排 / 牛排 `xp 0.35`、铁矿石 `0.7`、FUEL 10 条。
3. `GUT(unit/test_furnace.gd)`（夹具：`load(vanilla)` **先于** `start_world`；平地 `edit(furnace)`；`get_container(pos).set_slot` 放料；推进 tick 用 `physics_frame` 循环）：① 煤 + 8 原木：第 200 tick 出第 1 件木炭 … 第 1600 tick 第 8 件，之后 `burn_left` 归 0、`lit` 翻回 false、计划刻停；② 木板 + 2 原木：第 1 件成、第 2 件 `cook == 100` 停、燃料尽；③ 烧炼中取走输入：`cook` 保留、`burn_left` 继续 −1、放回后从原值续烧；④ 输出格满 64：停、火焰照烧；⑤ 点火后 1 tick 内 `get_prop("lit") == true` 且收到 `block_edited(cause = pack)`；⑥ 铁矿石 ×3 → `xp ≈ 2.1`，`edit(air, player_break)` → 1 个 `mc:xp_orb`、`value == 2`；⑦ `furnace_progress` 载荷类型化，burn / cook ∈ [0,1]；⑧ 空闲熔炉无计划刻（`Mc.clock._scheduled` 不增）。
4. 存档：`cook 120 / burn_left 900` 时 `await Mc.save.save(1)` → `end_world(false)` → `Mc.save.load(1)` + 列就绪 → `world_started` 后状态同值、再 80 tick 出第 1 件。
5. 卸载：`unload("vanilla")` → 无该包计划刻、`edit(furnace)` 不翻转；`load` 后按片段重排（T7 口径）。
6. T4：`GUT(gate/test_t4_trial_pack.gd)` 新段——`trial:oven` 放原料 + 煤 → 40 tick 出 1 件、收到 `furnace_progress`、`res://mc_engine/` 零改动（`git diff --stat`）。
7. HUD：`GUT(unit/test_container.gd)` ④ 回归 + 新用例：开熔炉屏后 emit `(pos, 0.5, 0.25)` → `Flame.ratio == 0.5`、`Arrow.ratio == 0.25`，别 pos 不影响，关屏后 emit 无错；`DESK(hud_shot.gd -- --scene=furnace)` 截图火焰 / 箭头可见。
8. 与 W5-02 联测（合入后补跑）：点火后 ≤ 2 帧 `get_block_light(熔炉格) == 13`、熄灭回 0。
9. 票尾 `## 实测记录`：facts 三块 UV、用例数、T4 段、偏差。

## 不要做
- 不做高炉 / 烟熏炉 / 营火 / 岩浆桶空桶返还（M2）；不做 `lit` 贴图变体烘焙（variants 渲染 M2）；不做 XP 随机拆分多球（原版 `getRewardedXp` 随机分球，M1 取整 1 球）；不在引擎写任何熔炉数值 / id。
- 不改 `hud_crafting` / `inv_bridge`；不动 `addons/**`；不动 `mc_player.gd` 其它行。

## 提示
- 首步 `tools/facts_furnace_gui.gd`（headless 可跑：`Image.load_from_file` + 像素扫描）：打印 `furnace.png` 中 x ∈ [176, 256] 非透明连通块包围盒 → 火焰 / 箭头两块 UV；背景轮廓位置（火焰 (56,17) 14×14、箭头 (79,34) 22×15 GUI px，中置信）以实测为准。
- `register_fragment` 世界开始后 `push_error`：夹具顺序 = `load(vanilla)` → `start_world`；`after_each` 先 `end_world(false)` 再 `unload`。
- 计划刻单飞：`_tick_furnace` 首行 erase，末尾按条件再排；`lit` 翻转触发的 `block_edited(cause = pack)` 会再 `_wake`——已有 id 则不重排（幂等）。
- `smelt_result()` 可能为 null：先判再取 `cook_ticks`；空栈先 `is_empty()`；`set_slot` 写新栈（值语义，别原地改 `count`）。
- `furnace_progress` 每熔炉每刻 1 次（活跃时），handler 只做两次赋值（< 0.5 ms）。
- 原版经验存方块内、**破坏时**掉（取产物不掉）：B2 §6 "取出时"按此理解，记实测。

## 实测记录
- 上位中断续做完成：包侧熔炉状态机（唤醒源 / 七步 tick / 存档片段）、`smelt_result/fuel_ticks`、FUEL 表 10 条、`furnace_progress`、HUD 火焰/箭头均已落盘；本次修 **跨测试干扰根因** + 补验收实测。
- **跨测试干扰根因（已修）**：GUT "Unexpected Errors" 非共享时钟未复位，而是 `bool(null)` 抛 "Invalid call. Nonexistent 'bool' constructor"——`test_lit_flip_pack_edit` 的 `block_edited` lambda 订阅未退订，泄漏到后续 `test_xp_accumulate_and_orb_on_break` 的破坏 edit（`McBlockState.new()` 无 lit 属性 → `get_prop` 回 null）。修法：`_subs` 记订阅 id，`_boot`/`after_each` 双点 `Mc.events.off(id)`；lambda 先判 `get_prop(&"lit") != null` 再 `bool()`（test_furnace.gd）。实测 `gselect=test_furnace` 由 9/10 → **10/10 全绿**。
- 验收 1：`--import` 零错误（godot-headless.test.js 内置重建缓存，exit 0）；`npm test` **exit 0 全绿**（node 层 3439 pass / 2 skip / 0 fail；GUT 全量 441 s 通过，含 test_furnace 10 用例、T1/T3/T8 全绿）。
- 验收 2：`bake-vanilla-recipes.mjs --verify` exit 0，`{shaped:655, shapeless:277, smelting:71, skipped:367}` 和 **1370**、`fuel 10`；铁矿石系 `xp 0.7`（含熟猪排/牛排 0.35 同表）、FUEL 10 条在 `vanilla_recipes.json`。偏差：`rules.json` sha1 过期（W5-04 并行追加饥饿键所致），bake-manifest.json 该条目按现状刷新（仅 sha 记录，非数值）。
- 验收 3（test_furnace.gd ①–⑧）：煤+8 原木 200 tick/件 ×8、燃尽 lit 翻回 false、计划刻停 ✓；cook 保留（≈100 实测窗）✓；取走输入续烧 ✓；输出满 64 火焰照烧 ✓；lit 翻转 cause=pack ✓；铁×3 xp≈2.1、破坏掉 1 球 value=2 ✓；`furnace_progress` 载荷 `[Vector3i, float, float]` ∈[0,1] 每 tick 1 次 ✓；空闲炉零计划刻 ✓。
- 验收 4/5：存档 round-trip（burn 900 / max 1600 / cook 120 → load 后同值、再 80 tick 出货）✓；unload 无计划刻、`smelt_result/fuel_ticks` 回滚、再 load 恢复 ✓。偏差：夹具无 `start_world`，用夹具列 + 手动派发 `world_started`（register_fragment 守卫须世界前，记票尾）。
- 验收 6：T4 trial 段随全量 GUT 绿；`res://mc_engine/` 引擎零包数值（T3 扫描绿，node 全量含 t3-zero-pack-numbers pass）。
- 验收 7：HUD 新用例随 `test_container.gd` 在全量 GUT 绿（emit (pos,0.5,0.25) → Flame/Arrow ratio、别 pos 不影响、关屏 emit 无错）；DESK 截图未跑（无显示环境，headless 站点）。
- 验收 8（W5-02 联测）：光照侧 `sky_light.gd` 正被 W5-01 删除/重构在途，本票未合入联测，留待合并后补跑。
- 期间观测（非本票，已由并行路自愈）：`held_item.gd:39` 曾有双语句同行 parse error 导致 held_item/mining/place/inventory_screen 全量红、单跑绿——套件红 ≠ 单测逻辑错，收尾时该文件已被 W5-01/W5-04 路修复，最终 `npm test` 全绿为证。
