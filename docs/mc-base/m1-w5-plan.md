# W5–W6 计划

> 日期 2026-12-04 · 作者 架构师（5.4）· 实现者 glm-5.3-flash · 依据 spec-v0.1 §2.2（M1-04/06/10/11/12 行）· §3.1–3.2（R1/R6/R8/R9/R10/R12 行 + 复核值）· §8.3 · §9.1（生存 / 熔炼 / 光照 / 水行）· §10.1 W5–6 行；mc-canonical-behaviors-2 §1–§3/§6 + -1 §4–§6 + verification V#15–#20/#25–#28/#47–#50；engine-api v0.1.4 §3.1/§3.3/§3.6/§3.10–§3.12/§4.5/§6；m1-w3-plan §4 + W3-03/W3-04/W4-05 票尾实测；decisions-log P-06/P-07/P-17/P-21
> **目标**：两周内补齐 M1 第一天循环的后半段——世界**看得见**（光照场 + 顶点烘光 + 昼夜系数；现状 `test-results/hud/hud_play.png` 地形全黑：mesher 取本格光照，而高度图以下天光为 0）、熔炉**烧得动**（VanillaPack 状态机：燃料 / 进度 / 经验 / `lit`）、生存**在线**（饥饿三值结算 + 死亡掉落 + 世界出生点重生 + 经验）、**吃得上**（按住 32 tick）、**淹得死**（静态水游泳 + 溺水）。公开 API **成员零新增**（M 177 / N 28 / D 54 不变）；签名级修正 1 处（`smelt_result` 返回 `McRecipe`，§1.6）、引擎事件 +1（`furnace_progress`）、`rule` 键 +26（§1.3 表）。
> **验收总览**（全部本机 headless 可判定；B = 本计划编号）：B1 白天可见 + 夜晚变暗 · B2 火把 14 BFS / 熔炉 `lit` 13 / 拆火把归零 · B3 烧炼 200 tick/件、煤 8 件、木板 1.5 件、XP 累积与取出、`lit` 翻转、存档 round-trip、T4 零脚本 oven · B4 疲劳结算顺序逐 tick、回血 80/10 tick、饥饿 0 扣至 1、疾跑门槛、T3 零包无数值 · B5 进食 32 tick / 取消不返还 / 食物值 6 条、溺水 300 tick → 2 HP/s · B6 死亡掉落 / 重生 20/20/5 / 出生点随存档 / 经验曲线 · B7 水中 ×0.8 阻力 / 上浮 / `swim` 姿态 / 水下视觉 · B8 第一天循环端到端脚本

## 0. 依赖图与并行面（写域不相交）
```
A 线  W5-01 光照场 + 顶点烘光接线 ─→ W5-02 火把方块光 + 发光数据 + 昼夜系数 ──────────────┐
B 线  W5-03 熔炉 VanillaPack 逻辑 + 熔炉屏（与 A 并行；"lit → 13" 断言等 W5-02 合入后补跑）───┤
C 线  W4-05 合入 ─→ W5-04 饥饿结算 + rule 全表 + T3 ─→ W6-01 食物 / 进食 / 溺水 ─→ W6-02 死亡 / 重生 ─→ W6-03 静态水 ─┴→ W6-04 集成验收
```
- 边的实质：**W5-01** 先把"全黑"修掉（邻格采样 + 过滤块衰减天光），W5-02 在同一套 `light_engine.gd` / `streamer.gd` 上加方块光与昼夜接线（同文件 ⇒ 串行）；**W5-03** 只碰包 / 注册表 / 熔炉屏，与 A 零交集，唯 `mc_player.gd` 的 `_try_use` 要多传一个 `pos`（**1 行，开工第 1 天先合**，C 线此后才动 `mc_player.gd`）；**C 线全在 `mc_player.gd` / `player_motor.gd` 上**（生存 tick → 进食 → 死亡 → 游泳）只能串行，且必须等 **W4-05 的 getter-only backing 字段**落地（`_health / _air / _saturation / _exhaustion / _xp_level / _xp_points / _inventory / _pose`，`hunger` 保持普通 var）；**W6-04** 收口。
- 写域：**A =** `internal/{light_engine(新),sky_light(删),streamer,chunk_mesher}.gd` + `public/{mc_world,mc_clock}.gd`（只动光照读路径 / `sky_factor` 写入 / `time_of_day` 推进门）+ `public/VERTEX_CONTRACT.md` + `tests/unit/test_{light_engine,chunk_mesher_contract,streaming,clock}.gd` + `tests/unit/helpers/reference_mesher.gd` + `tools/{bridge_fixture,bench_meshing}.gd` + `godot/tools/t3_numbers.json`（加自己的 file 条目）+ `packs/vanilla/rules/rules.json`（只加 `do_daylight_cycle`）；**B =** `packs/vanilla/{vanilla_pack.gd,recipes/vanilla_recipes.json}` + `tools/{bake-vanilla-recipes,vanilla_fuel_table(新)}.json/.mjs` + `public/{mc_recipes,mc_events,mc_hud}.gd` + `public/hud/furnace_base.tscn` + `internal/hud/hud_furnace.gd` + `packs/vanilla/hud/java_desktop/furnace.tscn` + `mc_player.gd`（仅 `_try_use` 1 行）+ `tests/unit/test_furnace.gd` + `tests/gate/test_t4_trial_pack.gd`（oven 烧炼段）；**C =** `public/{mc_player,mc_game,mc_save}.gd` + `internal/{player_motor,rule_defaults,hud/hud_death,hud/hud_root,hud/water_overlay}.gd` + `public/hud/death_base.tscn` + `internal/env/{day,underwater}.tres` + `tools/bake-vanilla-blocks.mjs`（食物 4 条 + 图标）+ `packs/vanilla/{items/vanilla_items.json,rules/rules.json,vanilla_pack.gd(钩子段),hud/java_desktop/death.tscn}` + `tests/unit/test_{survival,food_eat,death_respawn,water_swim,day_one_loop}.gd` + `tests/gate/test_t3_zero_pack.gd` + `docs/mc-base/engine-api-v0.1.md`（W5-04 一次性同步，§1.6）。
- **共享文件**（每票只加自己的行、按位置插入、不重排，lead 合并）：`rules.json`（A 的 W5-02 加 `do_daylight_cycle`；C 的 W5-04 / W6-01 / W6-02 / W6-03 各加自己的键，键序按 §1.3 表）；`vanilla_pack.gd`（B 的 W5-03 先合〔熔炉段〕，C 的 W5-04 再加〔钩子段：`exhaustion` / `death_penalty`〕，W6-01 / W6-02 只改 handler 内部）；`mc_player.gd`（W5-03 1 行 → W5-04 → W6-01 → W6-02 → W6-03 严格串行）；`t3_numbers.json`（各票只加自己的 `file_allow[文件]`）；`engine-api-v0.1.md`（W5-04 一次改齐：§3.2 / §3.6 / §3.10 / §3.11 / §9）。
- 并行度：A 1.5 + 1.5 = 3 d · B 1.5 d · C 1.5 + 1.0 + 1.0 + 1.5 = 5 d · W6-04 1.0 d；关键路径 = W4-05 → W5-04 → W6-01 → W6-02 → W6-03 → W6-04 = **6 d**（+ W4-05 等待）；A / B 在第 1–3 天并行，第 4 天起只剩 C 线。

## 1. 关键契约决定

### 1.1 光照场：数据结构、"整区块重算"口径与顶点烘光接线
- **数据结构不变**：`ChunkColumn.heightmap(256)` + 每非空区段 `Section.sky / block_light: PackedByteArray(4096)`，存**几何值** 0–15，时间系数不入场（spec §8.3 S-23）。新建 `internal/light_engine.gd`（全 static、无 class_name）接管并**删除** `sky_light.gd`（W1 占位：高度图以上 15 / 以下 0、方块光恒 0）。
- **天光几何值（M1 = 纵向直灌 + 过滤块衰减，V#48）**：逐列自顶向下 `lvl = 15`；每格 `op = def.light_opacity`：`op ≥ 15 → lvl = 0`，否则 `lvl = max(0, lvl − op)`（水 / 树叶 opacity 1 各 −1，已在 def）；写入该格 `sky`。空区段不写：读路径按 heightmap 回 15 / 0（现状口径保留）。横向 −1 / 定向不透明度 = **M2**（spec §2.2 M1-04 行只写"天光直灌（高度图）"，§8.3 的"横向 −1"与 §9.1 M1 行不一致 ⇒ 按 M1 行执行并登记偏差）。
- **方块光（W5-02）** `LightEngine.block_apply(world, c)` = **整区块重算**：种子 = 3×3 邻区块内全部发光格（`lit` 真 → `light_emission_lit`（≥ 0 时），否则 `light_emission`；`MAX_LEVEL = 15`，传播半径 = `MAX_LEVEL − 1`）；BFS 6 邻、`next = lvl − max(1, op)`、`op ≥ 15` 的格不进入；**只写中心区块**的 `block_light`（邻区块各自算各自的）；无种子 → 该区块全 0。触发 ① 列首次进网格（`_push_mesh_jobs`，每列一次 —— 覆盖存档恢复的火把：光照数组不入存档）；② `edit()` 结算后推 `light:cx,cz` job（`_LANE_EDIT`，调度器按键去重）：编辑格距某边 < 半径 ⇒ 相邻区块一并推；job = 重算该列天光（仅编辑列）+ `block_apply` + 光照有变化的区段标脏 `_queue_mesh`。job 跑完前 `get_block_light / get_sky_light` 为旧值（测试等 ≥ 2 物理帧）。
- **顶点烘光接线（W5-01，修全黑）**：`chunk_mesher.emit()` 改**邻格采样**——面 f 的光 = 面朝向邻格的 `(sky, block)`；邻格在本区段内取数组偏移，越界取**新增入参** `sky_border / block_border`（各 6×256，布局同 `border`：`f·256 + u + 16·v`）；`streamer._mesh_request` 从 4 水平邻列同区段 + 本列上下区段构建（邻区段空：天光 = heightmap 口径、方块光 0；世界顶以上 15、底以下 0）。`scan()` 与桥协议**不变**（JS 只做 scan，`emit` 两条路径都是 GDScript）；`tests/unit/helpers/reference_mesher.gd` 同步改口径，W1-01 等价测试继续有效；`VERTEX_CONTRACT.md` 补一句"COLOR.r / g = 面朝向邻格的光照"。
- **昼夜（W5-02）**：`Mc.world._on_tick` 每刻取 `Mc.clock.sky_light_factor()`，变化才 `block_material.set_shader_parameter("sky_factor", f)`（headless 可写）；`get_sky_light(pos)` 改为**有效天光** `clampi(roundi(geom × factor), 0, 15)`（偏差登记：spec §8.3 写 floor，但 `15 × 4/15` 双精度下取整得 3；几何值只经 `get_sky_light` 暴露 ⇒ W7 刷怪 / 燃烧判定直接用有效值）。`do_daylight_cycle`（P-07）：`Mc.clock._tick` 仅当 `day_ticks > 0 && rule("do_daylight_cycle", true)` 才同步 `time_of_day`（缺省 true 保旧夹具；零包 `day_ticks = 0` 本就不循环）。

### 1.2 熔炉状态机归 VanillaPack 的精确接法（P-21 / API §4.5：对任何 `screen == furnace` 容器生效）
- **数据**：VanillaPack 入口脚本内 `_furnaces: Dictionary[Vector3i → {burn_left, burn_max, cook, xp}]`（状态放包自己的对象，API §3.11"不缓存跨 tick 可变状态"的例外口径 = 包节点字段）；库存 = 引擎容器 `Mc.world.get_container(pos)`（槽 0 输入 / 1 燃料 / 2 输出，W3-03 已落）；`lit` = 方块属性 → **经 `Mc.world.edit(pos, state.with({"lit": b}), &"pack")` 翻转**（唯一写入口：自动标脏重建、`cause = pack`、W5-02 据发光变化重算方块光 13）。进度**不进方块属性、不进 McInventory**（7 成员值类型不放包数据）。
- **节拍**：每个活跃熔炉一条**自续计划刻** `Mc.clock.schedule(1, _tick_furnace.bind(pos))`（`_scheduled[pos] = id` 防重排；不活跃即停 ⇒ 零熔炉零开销）。`_tick_furnace(pos)` 顺序：① 列未加载 / `get_container` 为 null → 停排，状态保留；② `burn_left > 0 → burn_left −= 1`；③ **点火**：`burn_left ≤ 0` 且 可烧〔输入 `smelt_result` 非空 且 输出空或同 id 可叠〕且 燃料 `fuel_ticks > 0` → 整件燃料入炉 `burn_left = burn_max = fuel_ticks`，燃料 −1（V#28：点火瞬间整件消耗）；④ `burn_left > 0` 且 可烧 → `cook += 1`；`cook ≥ recipe.cook_ticks` → 输出 +1、输入 −1、`xp += recipe.xp`、`cook = 0`；输入空 / 输出满 → `cook` **保留**、火焰照烧；⑤ `lit` 应然态 ≠ 当前 → `edit` 翻转；⑥ `Mc.events.emit(&"furnace_progress", [pos, burn_ratio, cook_ratio])`（比例 0–1，`burn_max / cook_ticks` 为 0 时 0）；⑦ 仍活跃 → 再排 1 刻。
- **唤醒源**：`block_edited`（新状态 `def.screen == &"furnace"` → 取容器、首次则订阅其 `changed`、唤醒；旧状态是熔炉而新状态非 → 退订 / `cancel` / `round(xp) ≥ 1` 则 `Mc.entities.spawn(&"mc:xp_orb", pos, {value})`〔原版：经验存方块内、破坏时掉〕/ 删状态；`cause == pack` 的 `lit` 翻转只做幂等唤醒）；容器 `changed`（放 / 取）→ 唤醒；`Mc.world.chunk_ready(cx, cz)`（公开信号）→ 唤醒该区块熔炉；`world_started` → 唤醒全部已存状态（读档后）；`world_ended` → 清空 + 取消全部。
- **存档**：`Mc.save.register_fragment(&"vanilla:furnaces", on_save, on_load)`（`{"x,y,z": [burn_left, burn_max, cook, xp]}`），须在 `_setup` 期注册（世界开始后 `push_error`）。
- **HUD**：`furnace_progress` 定为**引擎事件**（P2：HUD 组件只收"状态→显示"事件；零包无人发 ⇒ 火焰 / 箭头恒 0）。`McHUD._open_screen(id, model, pos := Vector3i.ZERO)` 内部加参，`McPlayer._try_use` 传 `hit.block_pos`；`hud_furnace.gd` `bind` 时订阅、按 pos 过滤、`unbind` 退订。基场景加 `Flame` / `Arrow` 两个 `TextureProgressBar`（`@export` 贴图由皮肤给 `gui/container/furnace.png` 的 `AtlasTexture`；`mc_bare` 无贴图只画矩形）。
- **燃料 / 烧炼数据**：jar 无 fuel 表（V#139）→ `tools/vanilla_fuel_table.json`（V#28 值：煤 / 木炭 1600、煤块 16000、岩浆桶 20000、木板 / 原木 / 工作台 300、木棍 / 树苗 100、木台阶 150）烘成 FUEL 条目；`bake-vanilla-recipes.mjs` 的 `xp` 改读 jar `experience`（现为占位 0：熟猪排 / 牛排 0.35、铁矿 0.7）。

### 1.3 饥饿三值结算：引擎顺序与 rule 键全表（R-02 / API §3.3）
- **引擎机制**（`McPlayer._survival_tick`，每刻，顺序锁死；全部数值经 `Rule`，累加经钩子）：① **累加**——引擎在事件点调 `exhaustion` 钩子 `(amount, action, player)`：`amount` = 1（事件型）/ 本刻水平位移米数（`sprint` / `swim`）/ 回复 HP 数（`regen`），`action` ∈ `sprint · jump · sprint_jump · mine · attack · swim · regen · damage:<kind>`（受伤按 `source.kind` 拼接——V#16：仅 attack / lava / in_fire / cactus / sting / explosion / dry_out 计 0.1，fall / drown / starve 为 0），返回值累加进 `_exhaustion`（零包缺省 0）；② **结算** `while _exhaustion ≥ exhaustion_threshold：_exhaustion −= threshold；_saturation > 0 ? _saturation −= 1 : hunger −= 1`；③ **回复**：`natural_regeneration` 且 `health < max`——`hunger ≥ regen_hunger_min` → 计时 `regen_ticks` 到 → `heal(1)` + `regen` 疲劳；`hunger == 20 且 _saturation > 0` → 计时 `regen_fast_ticks`（≤ 0 跳过快回）到 → `f = min(_saturation, regen_fast_cap)`，`heal(f / cap)`、疲劳 `+= f`、`_saturation −= f`（V#19 代码口径，取代 B2"每 0.5 s 回 1"的化简）；④ **饥饿伤害**：`hunger == 0` → 计时 `starve_damage_interval_ticks` → `health > starve_min_health` 才 `damage(1, {kind: starvation})`；⑤ **钳位** `_saturation = min(_saturation, hunger)`。有变化才发 `stats_changed`。
- **门槛与无敌帧**：`_sprint = sprint 按下 && hunger > sprint_hunger_min`；`invulnerable_ticks` 从 `Rule.read(…, 10)` 字面改为 `_DEFAULTS` 键（零包 0 = 无无敌帧）。
- **累加点归属**：`jump / sprint_jump`（W5-04，`pre_move` 起跳时）、`sprint`（W5-04，疾跑位移）、`mine`（W5-04，`block_broken` 且掉落非空，在 `break_settlement` 回调处）、`damage:<kind>`（W5-04，`damage()` 实际受伤时）、`regen`（W5-04）、`swim`（W6-03）、`attack`（W7，本周只登记表项）。
- **rule 键全表**（26 新键 + 既有 `air_max_ticks / xp_level_curve / daylight_curve / day_ticks`；零包缺省一律非原版数；★ = API §3.3 / §3.11 已点名，☆ = 本计划新登记）：

| 键 | 原版值（源） | 零包缺省 | 读点 | 票 |
|---|---|---|---|---|
| ★`exhaustion` | 表 14 项：sprint 0.1 / jump 0.05 / sprint_jump 0.2 / mine 0.005 / attack 0.1 / swim 0.01 / regen 6.0 / `damage:*` 0.1×7（V#16） | `{}` | VanillaPack `exhaustion` 钩子 | W5-04 |
| ★`exhaustion_threshold` | 4.0（V#18） | 0 | 引擎结算 | W5-04 |
| ★`natural_regeneration` | true（P-07） | false | 引擎 | W5-04 |
| ☆`regen_hunger_min` | 18（V#19） | 0 | 引擎 | W5-04 |
| ☆`regen_ticks` | 80（4 s，V#19） | 0 | 引擎 | W5-04 |
| ☆`regen_fast_ticks` | 10（0.5 s，V#19） | 0 | 引擎 | W5-04 |
| ☆`regen_fast_cap` | 6.0（V#19） | 1.0（除数，勿为 0） | 引擎 | W5-04 |
| ☆`starve_damage_interval_ticks` | 80（V#20） | 0 | 引擎 | W5-04 |
| ☆`starve_min_health` | 1（普通难度，V#20） | 0 | 引擎 | W5-04 |
| ☆`sprint_hunger_min` | 6（饥饿 ≤ 6 不能疾跑，V#20） | 0 | 引擎 | W5-04 |
| ★`invulnerable_ticks` | 10（V#24；原引擎字面） | 0 | 引擎 | W5-04 |
| ★`eat_ticks` | 32（V#25） | 0 | 引擎 | W6-01 |
| ☆`eat_slow_mult` | 0.2（V#25） | 1.0 | 引擎 | W6-01 |
| ☆`drown_damage_ticks` | 20（V#47 每 2 HP/s） | 0 | 引擎 | W6-01 |
| ☆`drown_damage` | 2.0（V#47） | 0 | 引擎 | W6-01 |
| ☆`death_xp_per_level` | 7（死亡掉 XP = min(7×等级, 100)，⚠ 待核 V§3） | 0 | 引擎 ×`death_penalty.xp` | W6-02 |
| ☆`death_xp_cap` | 100（同上） | 0 | 引擎 | W6-02 |
| ☆`respawn_saturation` | 5.0（R9） | 0 | 引擎 | W6-02 |
| ☆`keep_inventory` | false（P-07） | — | VanillaPack `death_penalty` 钩子 | W6-02 |
| ☆`water_drag` | 0.8（R6 游泳 ×0.8 / 刻） | 1.0 | 引擎 motor | W6-03 |
| ☆`water_sprint_drag` | 0.9 | 1.0 | 引擎 motor | W6-03 |
| ☆`water_gravity` | 0.02 | 0 | 引擎 motor | W6-03 |
| ☆`water_accel` | 0.02 | 0 | 引擎 motor | W6-03 |
| ☆`water_swim_up` | 0.04 | 0 | 引擎 motor | W6-03 |
| ☆`player_hitbox_swim` | [0.6, 0.6]（V#14） | [0.5, 1.0] | 引擎 | W6-03 |
| ★`do_daylight_cycle` | true（P-07） | true（`day_ticks` 0 不循环） | 引擎 McClock | W5-02 |

- 预算：API §3.11 `rule` 行登记 26 键（6 ★ 已有名 + 20 ☆ 新名），`rule_defaults.gd._DEFAULTS` 同步 26 键（T3 整表登记）；公开成员零增。

### 1.4 死亡 → 掉落 → 重生流程与 `world_spawn` 存档
- **死亡**：`damage()` 使 `_health ≤ 0` → `_dead = true`（此后 `damage` 回 false、`_physics_process` 早退、玩法 tick 停）→ `died` + `player_died` 事件 → 引擎调 **`death_penalty` 钩子** `(player) -> {drop_inventory: bool, xp: float}`（引擎缺省 `{true, 1.0}`；VanillaPack：`drop_inventory = !rule("keep_inventory")`）→ `drop_inventory` 真：背包逐非空格 `Mc.entities.spawn(&"mc:item", 玩家位置 + (0, 1, 0), {stack, thrown: false})` 后清空 36 格；XP：`v = roundi(min(xp_level × death_xp_per_level, death_xp_cap) × penalty.xp)`，`v ≥ 1` → spawn `mc:xp_orb {value: v}`，等级 / 点数归 0 → `Mc.hud._open_screen(&"death", player)`（阻断输入、指针可见）。
- **重生** `request_respawn()`：`_dead = false` → 传送 `Mc.world.spawn_point` → `_health = max`、`hunger = 20`、`_saturation = respawn_saturation`、`_air = air_max_ticks`、`_fall / _v / velocity` 清零 → 关 `death` 屏 → `respawned` + `player_respawned`。死亡期间 `Mc.game` 仍跟随玩家位置流式（重生点若已卸载 ⇒ `teleport` 后由跟随流式重新拉起，`_prev_valid = false` 防坠落结算）。
- **世界出生点**：新世界 `_find_spawn` 结果即出生点并已写 meta（现状）；**`Mc.save.load` 恢复 `spawn_point`**（现状只写不读），`_do_start` 读档路径跳过 `_find_spawn`（`_loaded_from_slot` 标志）。`world_spawn` 口径 = `Mc.world.spawn_point`（床 M4 才改写）；玩家出生 = 出生点，重生同点。
- **`game_mode`**（API §3.1 opts 已声明、现状被忽略）：`Mc.game._game_mode`（缺省 `survival`）→ `creative`：`damage` 回 false、生存 tick 跳过、死亡不掉落（根本不死）。
- **经验等级**：`add_xp` 已按 `rule("xp_level_curve")[level]` 升级；本周只核对曲线表（`rules.json` 第 31 项起与公式 `9n−158` 不符：表 125 vs 公式 121，⚠ V§3 待核）并由 HUD `xp` 组件显示等级数字（W4-01 已有）。

### 1.5 静态水：游泳物理分支与溺水气泡 UI
- **核实结论**：W2-03 `player_motor.gd` **无任何游泳分支**（`post_tick` 只有地面 / 空气两档；`pose = swim` 被 setter 拒绝；`_fall` 入水不清零；`fluid_level` 恒 −1）⇒ 游泳物理是本周新写，不是接线。
- **判定**（引擎，每刻首帧）：`_in_water` = 脚格或眼格 `def.is_fluid`；`_head_in_water` = 眼格。`fluid_level(pos)`：`is_fluid` → 8（M1 静态水全为源），否则 −1。
- **游泳物理分支**（`player_motor.post_tick` 加 `in_water` 入参，纯函数）：`vy = (vy + (jump ? water_swim_up : 0)) × water_drag − water_gravity`；水平 `vh = vh × (sprint ? water_sprint_drag : water_drag) + wish × water_accel`；地面跳不触发（`pre_move` 在水中跳过）；`_fall` 清零；`_sprint` 在水中仍受饥饿门槛。
- **`swim` 姿态**：进入 = `in_water && (sprint || sneak)`（原版冲刺游 / 潜游），离开水回 `stand / sneak`；碰撞箱 `player_hitbox_swim`、眼高 `eye_height_swim`（0.4 已在表）；setter 不再拒绝 `swim`（`crawl` 仍拒绝）；疲劳 `swim` × 水中位移。
- **溺水结算**（W6-01，引擎 tick，**不依赖游泳物理**，眼格判水即可）：`_head_in_water` → `_air −= 1`（> 0 时）；`_air == 0` → 每 `drown_damage_ticks` `damage(drown_damage, {kind: drowning})`；非水下 → `_air = air_max_ticks`（出水即回满，API §3.3）。气泡 UI = W4-01 `air` 组件（已有：`ceil(air×10/max)`，仅 air < max 时显示）—— 本计划只补 tick 驱动、`stats_changed` 与断言。
- **水下视觉**（表现，引擎持有 `WorldEnvironment`，API §7）：`Mc.world._begin` 挂 `WorldEnvironment`（`internal/env/day.tres`：背景色无雾 / `underwater.tres`：蓝雾 + 背景色，颜色住 `.tres` 避 T3）+ HUD 子 Viewport 最底层 `water_overlay`（`ColorRect`，`internal/hud/water_overlay.tscn`）；`_head_in_water` 变化时切换。日月 / 天空色随昼夜 = M2。

### 1.6 API 面与文档同步（W5-04 一次性；M 177 / N 28 / D 54 零变）
- `Mc.recipes.smelt_result(input_id) -> McRecipe`（null = 无）：原口径 `-> McStack` 拿不到 `cook_ticks / xp`，与 API §4.5 "读 `smelt_result().cook_ticks`" 自相矛盾 → 改返回配方（现无调用方，`fuel_ticks` 不变）；API §3.2 签名 + §9 加 v0.1.5 行；`api_registry.json` 若登记返回类型串则改之。
- 引擎事件 `furnace_progress [pos: Vector3i, burn: float, cook: float]` 入 API §3.10 表 + `McEvents.EVENTS` + T4 载荷类型断言（+1 名，不计 M）。
- rule 键 26 个入 API §3.11 `rule` 行（"数值表"列逐名列出）；`_DEFAULTS` 同步；`invulnerable_ticks` 字面改键。
- API §3.6 计划刻口径修正："不随存档；包按自身片段在 `world_started` 后重排"（VanillaPack 熔炉即此；引擎级计划刻持久化不做）。
- `McPlayer.feed(hunger, saturation)` 语义定为**增量**（`hunger = min(20, +h)`、`_saturation = min(hunger, _saturation + s)`），API §3.3 "钳上限 · 进食完成时调用"补"增量"二字。

## 2. 工单清单
> 票文件 `docs/mc-base/tickets/W5-0N-*.md` / `W6-0N-*.md`（五节固定：目标 / 契约 / 验收 / 不要做 / 提示 + `## 实测记录`）。命令缩写：`GUT(f)` = `%GODOT% --headless --path godot -s res://addons/gut/gut_cmdln.gd -gtest=res://tests/<f> -gexit`；`DESK(s)` = `%GODOT% --path godot --windowed --resolution 1280x720 -s res://tools/<s> --exit`（**非 headless**，截图用）；`%GODOT%` = `E:\godot\4.7.2-stable\Godot_v4.7.2-stable_win64_console.exe`（W3 计划笔误为 `4.7.2\`）；全量门禁 = `npm test`。**公开 API 成员零新增**；签名修正 1、事件 +1、rule +26。

| 票 | 名称 | 依赖 | 契约要点（文件 / 类 / 方法 / 设置） | 验收（命令 → 期望） | 预估 | API |
|---|---|---|---|---|---|---|
| [W5-01](tickets/W5-01-light-field-vertex-wiring.md) | 光照场（天光几何值）+ 顶点烘光接线 | W4-05 合入 | `internal/light_engine.gd`（新，`sky_apply(col)` 自顶向下按 `light_opacity` 衰减）替代并删 `sky_light.gd`；`chunk_mesher.emit` 邻格采样 + 新入参 `sky_border / block_border`；`streamer._mesh_request / _build_light_border`；`reference_mesher.gd` 同口径；`VERTEX_CONTRACT.md`；`_edit` 后 `light:cx,cz` job（本票只做列天光重算 + 变化区段推 mesh） | B1：`GUT(unit/test_light_engine.gd)`：树叶下 14 / 水下逐层 −1 / 不透明下 0 / 空区段 heightmap 口径；`GUT(unit/test_chunk_mesher_contract.gd)`：顶面 COLOR.g = 上格 sky、侧面 = 侧格、边界面取 border、参考网格器等价；`GUT(unit/test_streaming.gd)` 回归 + 挖穿树叶后下方区段重建；`DESK(hud_shot.gd -- --scene=play)` → `hud_play.png` 地面像素亮度 > 0（修全黑）；T1 / T2 / T3 绿 | 1.5 d | 0 |
| [W5-02](tickets/W5-02-block-light-daynight.md) | 火把方块光 BFS + 发光数据 + 昼夜系数 | W5-01 | `light_engine.block_apply(world, c)`（3×3 种子、只写中心、整区块重算）+ `_relight_chunk` job（天光列 + 方块光 + 标脏）；`_push_mesh_jobs` 首次网格前每列一次；编辑近边界连带邻区块；`lit` → `light_emission_lit`；`get_sky_light` 有效值；`Mc.world._on_tick` 写 `sky_factor`；`Mc.clock` `do_daylight_cycle` 门 | B2：`GUT(unit/test_block_light.gd)`：火把 14、邻格 13、墙后 0、隔水 −1、拆火把归零、区块边界两侧都有光；`lit` 翻转 → `get_block_light(熔炉格) == 13`；`get_sky_light` 正午 15 / 夜 4（`set_time_of_day`）；`block_material.get_shader_parameter("sky_factor")` 随刻变化；`do_daylight_cycle=false` 时 `time_of_day` 冻结；T3 绿 | 1.5 d | +1 rule 键 |
| [W5-03](tickets/W5-03-furnace-vanilla-logic.md) | 熔炉 VanillaPack 逻辑 + 熔炉屏火焰 / 箭头 | W3-03 / W3-04 / W4-05；`_try_use` 1 行先合 | `Mc.recipes.smelt_result → McRecipe` + `fuel_ticks` 实装；烘焙：FUEL 表 + `experience → xp`；`vanilla_pack.gd` 熔炉段（`_furnaces`、自续计划刻、`block_edited` / `changed` / `chunk_ready` / `world_*` 唤醒、片段 `vanilla:furnaces`、XP 掉落、`lit` 翻转、`furnace_progress` 事件）；`McEvents.EVENTS` +1；`McHUD._open_screen(…, pos)`；`hud_furnace.gd` 火焰 / 箭头 + `furnace_base.tscn` + vanilla `furnace.tscn` 贴图 | B3：`GUT(unit/test_furnace.gd)`：煤 + 8 原木 → 200 tick/件 ×8 后煤尽；木板烧 1 件半（300 tick）；输入取走火焰照烧 `cook` 保留；输出满停；`lit` 翻转经 `block_edited(cause=pack)`；XP 累积 0.7 × 件数、破坏掉 `mc:xp_orb`；存档 round-trip（burn / cook / xp）；`unload → load` 状态回放；T4 `trial:oven` 零脚本烧 1 件；`furnace_progress` 载荷类型化；`hud_furnace` 比例更新；`node tools/bake-vanilla-recipes.mjs --verify` 计数 1370 + FUEL 10 | 1.5 d | 签名修正 1 · 事件 +1 |
| [W5-04](tickets/W5-04-hunger-exhaustion-settlement.md) | 饥饿 / 饱和 / 疲劳三值结算 + `exhaustion` 钩子 + rule 全表 + T3 | W4-05、W5-03 合入 | `McPlayer._survival_tick`（五步顺序）+ `_exhaust(action, amount)` + 累加点（跳 / 疾跑 / 挖 / 受伤 / 回血）+ 疾跑门槛 + `invulnerable_ticks` 改键；`rule_defaults._DEFAULTS` +26 键；`rules.json` +25 键；`vanilla_pack.gd` 钩子段（`exhaustion` / `death_penalty`）；`engine-api-v0.1.md` 五处 + `api_registry.json` 核对 | B4：`GUT(unit/test_survival.gd)`：疾跑 40 m → 疲劳 4 → 饱和先扣；饱和 0 → 饥饿 −1；饥饿 18 受伤 → 80 tick 回 1 + 疲劳 6；满饥饿有饱和 → 10 tick 回 1、饱和 −6；饥饿 0 → 每 80 tick −1 至 1 HP 停；饥饿 6 不能疾跑；无敌帧 10 tick 补差；T3 零包：静止 / 疾跑 1000 tick 疲劳饥饿生命不变、`rule` 新键回缺省；`npm test` 全绿（T1 M 177） | 1.5 d | +11 rule 键 |
| [W6-01](tickets/W6-01-food-eating-drowning.md) | 食物与进食 + 溺水结算 | W5-04 | `_eat` 状态机（按住 `use` 32 tick、松手 / 换格 / 开屏 / 受伤 / 死亡取消不返还）；`feed` 增量语义；水中 `eat_slow_mult` 减速与禁疾跑；`_air` 溺水 tick；烘焙食物 4 条（生 / 熟猪排、牛排）+ 图标 + `exhaustion` 不加；rule 4 键 | B5：`GUT(unit/test_food_eat.gd)`：苹果 4/2.4、面包 5/6、熟猪排 / 牛排 8/12.8、生猪排 / 生牛 3/1.8（`Mc.items.get_def().food`）；饥饿 10 吃苹果 → 32 tick 后 14 / 饱和 +2.4、栈 −1；第 20 tick 松手 → 无变化无扣除；饥饿 20 不开吃；进食中位移 ×0.2；眼格入水 300 tick 后每 20 tick −2 HP、出水回满、气泡数 = ceil(air/30)；T3 绿 | 1.0 d | +4 rule 键 |
| [W6-02](tickets/W6-02-death-drops-respawn-xp.md) | 死亡 / 掉落 / 世界出生点重生 + `death` 屏 + game_mode + 跟随流式 | W6-01 | `_dead` 门；`death_penalty` 钩子流程（掉落 / XP / 清空）；`public/hud/death_base.tscn` + `internal/hud/hud_death.gd`（得分 / 重生 / 保存并退出）；`request_respawn` 全量复位；`Mc.save.load` 恢复 `spawn_point` + `_do_start` 跳过查找；`Mc.game._game_mode`；`Mc.game` 每刻 `chunk_of(player)` 变化 → `stream_around`；`xp_level_curve` 31+ 段核对；rule 4 键 | B6：`GUT(unit/test_death_respawn.gd)`：致命伤 → `died` / `player_died`、36 格非空 → 掉 36 `mc:item`、XP orb = min(7×等级,100)、`death` 屏栈顶、再 `damage` 无效；`request_respawn` → 出生点、20 / 20 / 5、屏关、`respawned`；`keep_inventory` 包覆盖 → 不掉；存档 round-trip 出生点与等级；creative 不受伤；走出 17 格新区块加载；T3 绿 | 1.0 d | +4 rule 键 |
| [W6-03](tickets/W6-03-water-swim-underwater.md) | 静态水游泳物理 + `swim` 姿态 + `fluid_level` + 水下视觉 | W6-02 | `player_motor` 水中分支（纯函数）；`_in_water / _head_in_water` 判定；`pose = swim` 放行 + 进入 / 退出；`_fall` 清零；`fluid_level` 实装；`exhaustion swim`；`WorldEnvironment`（`env/day.tres` / `underwater.tres`）+ `hud_root` `water_overlay`；rule 6 键 | B7：`GUT(unit/test_water_swim.gd)`：`post_tick` 水中 vy 序列（0.04 → 0.8 → −0.02 稳态 ≈ 0.06 格/刻上浮）、水平稳态速度 = 陆地 ×0.8/0.98 量级、`_fall` 入水清零；脚格入水 + 疾跑 → `pose == swim`、眼高 0.4、碰撞箱 0.6×0.6；出水回 stand；`fluid_level(水) == 8`；从 10 格落入水不扣血；`Mc.hud._water_overlay.visible` 随眼格切换；`DESK(hud_shot.gd -- --scene=underwater)` 截图；T3 绿 | 1.5 d | +6 rule 键 |
| [W6-04](tickets/W6-04-day-one-loop-integration.md) | M1 中期集成验收：第一天循环端到端 | W5-01…W6-03 | `tests/unit/test_day_one_loop.gd`（或 `tools/day_one_loop.gd`）：seed 固定、vanilla 包、`Engine.time_scale` 加速；脚本化：砍树 → 木板 → 工作台 → 木镐 → 石 → 熔炉 → 烧原木 → 木炭 → 火把 → 烤肉 → 吃 → 过夜 → 死亡重生 → 存档重进；`.scratch/mc-engine/day-one-loop.md` 记录 | B8：`GUT(unit/test_day_one_loop.gd)` 全段断言（背包链、熔炉 200 tick、火把光 14、`sky_factor` 夜 4/15、饥饿 / 饱和变化、重生 20/20/5、读档后熔炉继续烧）；`npm test` 全绿含 T1 M 177 / D 54；DESK `play` 截图白天 / 夜晚 / 水下三图 | 1.0 d | 0 |
- 合计 ≈ 9.5 d（A 3.0 · B 1.5 · C 5.0 · 集成 1.0）；rule 键 11 + 1 + 4 + 4 + 6 = 26；引擎事件 +1（`furnace_progress`）；签名修正 1（`smelt_result`）。

## 3. 风险
| # | 风险 | 触发信号（可观测） | 处置 |
|---|---|---|---|
| R1 | 光照 job 与网格 job 时序错位：mesh 读了旧光照 / `light:` job 在列状态 < LIT 时跑 / 存档恢复列永远不重算 | 截图火把周围黑、`get_block_light` 停在 0、test_block_light 偶发红 | `_relight_chunk` 前置 `col.state ≥ LIT && 邻列 GENERATED`（不满足 → 退回重排）；job 先于同键 mesh job 推（`_LANE_EDIT` 前插 + 推 mesh 在 job 内）；每列 `block_lit_done` 标志只在首次 `_push_mesh_jobs` 置位；测试统一等 ≥ 2 物理帧再断言 |
| R2 | `emit` 邻格采样改动波及 W1-01 等价测试 / W2-07 桥夹具 / bench | `test_chunk_mesher_contract` 红、`bridge-parity` 红 | `scan()` 不动（桥只做 scan）；参考网格器同口径改；fixture 只在 golden 含 COLOR 时重生成（`tools/bridge_fixture.tscn`）并记实测；不改数据凑过 |
| R3 | 熔炉计划刻在列卸载 / 卸包 / 读档时悬空或重复（双排 → 双倍速） | 烧炼 100 tick 完成、`cancel` 无效、卸包后仍 emit | `_scheduled[pos]` 单飞 + `pack_unloaded` 时引擎按包取消计划刻（API §3.12 现状）；列未加载即停排；`world_ended` 全清；T7 用例：卸包后 0 计划刻、再装按片段重排 |
| R4 | `smelt_result` 返回类型改动破坏 T1 / `api_registry.json` 类型串；`furnace_progress` 事件名被名守卫拒 | T1 红、`_check_name` push_error | `EVENTS` 加名 + `api_registry.json` 只改返回类型串（成员数不变）；文档同步清单 §1.6 逐条打钩 |
| R5 | 零包 T3 冒红：新 `_DEFAULTS` 键 / 引擎字面（`1.0`、`4`、`0.1` 等）/ 水中系数 | `npm test` t3 红、`test_t3_zero_pack` 红 | 新键全走 `Rule`；字面量只许 `global_allow` 内；必须的结构数（如 `1e-4` 浮点防呆断言）登记 `file_allow`；`rules.json` / `packs/**` 不受扫 |
| R6 | C 线串行 + W4-05 未合 ⇒ 关键路径 6 d 无缓冲 | W4-05 第 2 天仍未合 | W5-04 可在 W4-05 分支上开工（backing 字段名以 W4-05 票面为准）；仍滑 ⇒ W6-03 的"水下视觉"降为只做 overlay（环境雾 M2），省 0.5 d |
| R7 | 跟随流式缺失使"走出 17 格"与重生后区块未加载（现状 `stream_around` 只在开局调用） | `test_death_respawn` 重生后 `is_loaded` 假 | W6-02 契约含跟随流式（`chunk_of` 变化才推）；重生点未就绪时 `teleport` 已置 `_prev_valid=false`，并 `await ready_at` 再复位 |
| R8 | 溺水 / 游泳测试依赖真实水体（海平面 63 以下）：夹具列地形不可控 | 用例随 seed 抖动 | 夹具用 `Mc.world.edit` 造 3×3×3 水池（`is_fluid` 的 `minecraft:water` 经 `plain_blocks` 注册）而非依赖生成器 |
| R9 | 死亡 XP 公式（7×等级 / 上限 100）与 XP 曲线 31+ 段数值无 jar 源（V§3 待核） | wiki 复核与表不符 | 全经 rule，改 `rules.json` 即可；票内先复核再定值，不在引擎写死 |
| R10 | 熔炉 HUD UV 凭记忆写错 | 火焰 / 箭头贴图错位 | W5-03 首步 `tools/facts_furnace_gui.gd` 扫 `furnace.png` 非透明区得三块区域，按实测写 AtlasTexture |

## 4. 给 flash 的纪律（沿用 W3–W4，每票"提示"只补本票特有事实）
1. **门面写法（A-01）**：只经 `Mc.xxx.method`；服务间只经门面；禁 `get_node("/root/…")`；不新增 autoload、不新增 service。
2. **公开 var 口径（W4-05 后）**：`McPlayer.health / air / saturation / exhaustion / xp_level / xp_points / inventory` 为 getter-only，引擎内写入点一律写 backing 字段 `_health` 等；`hunger` 普通 var；`pose` 校验 setter（本计划放行 `swim`，`crawl` 仍拒）；测试注入走公开方法（`damage / heal / add_xp / feed`）或白盒 `obj.set("_health", 17)`；**不加 getter/setter、不加公开成员**（M 177 / 180，仅 3 余量且本周不用）。
3. **T1**：本周 M / N / D 零变；`smelt_result` 只改返回类型；`EVENTS` 为 const 不计；下划线方法禁出现在 `public/` 签名；**T8 棘轮**（W4-05 新门）：`res://packs/**`、`app/**` 不得新增 `Mc.xxx._` 调用（VanillaPack 熔炉只用公开 API；确需内部缝 = 上报，不加）。
4. **T3 零数值**：引擎 `.gd` 字面量只在 `global_allow`；玩法数值一律 `Rule.value`（新键先入 `_DEFAULTS`，缺省非原版数）；原版值只住 `packs/vanilla/rules/rules.json`；`Rule.value` 对未知名 `push_error` ⇒ 新键漏登 `_DEFAULTS` 会直接报错（别用 `read` 绕）。
5. **T2**：`packs/**` 不碰 `Input.` / `move_and_slide` / `.velocity =` / 3D 节点 `.position =` / `FileAccess` / 墙钟；皮肤 `.tscn` 不挂脚本、`ext_resource` 只指向 `res://mc_engine/public/hud/*_base.tscn` 与本包贴图；计划刻只经 `Mc.clock.schedule`，禁 `Timer` / `create_timer`。
6. **测试隔离**：夹具 `plain_blocks.register()` + `Mc.packs.load("res://packs/vanilla")` 须在 `start_world` 之前（`register_fragment` 世界开始后注册即 `push_error`）；`after_each` 清全局：`Mc.hud._close_all()` + `_on_world_ended()`、`Mc.packs.unload` 全部、`Mc.hooks` 全 reset、`Input.action_release` 全部 `mc_*`、`Mc.game.end_world(false)`、删 `user://mc/slot*`；GUT 的 `push_error` 计数跨用例共享 ⇒ 预期报错用 `get_errors()` 标记已处理；回执 / 计数用成员变量接 lambda。
7. **帧序与异步**：推进 n tick = `3n` 个物理帧 + 1 个 `process_frame` 收尾；`edit` 后的光照 / 掉落 / 事件都在下一 tick 或调度器 job 结算 ⇒ 断言前等 ≥ 2 物理帧；`await ready_at` 再定位玩家。
8. **模块头**：前 6 行 `##` 五要素 + **`## 可测性:`**（头门禁扫）；新文件 `light_engine.gd` / `hud_death.gd` / 测试文件都带头；`internal/` 文件不加 `class_name`。
9. **范围与收尾**：只做票内契约；`.scratch/` 已跟踪文件不删只追加；日志 / md 用 write / edit 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash；票尾 `## 实测记录` ≤ 15 行（命令、输出摘要、偏差、未决）；每票收口 `npm test` 全绿 + 票面验收逐条打钩。
10. **数据不改数凑过**：烘焙值以 jar / minecraft-data / 复核表为准（`experience` 读 jar，燃料表标源 V#28）；与票面期望不符先记实测再上报，不改引擎、不改数据凑绿。
11. **等 tick 用例必须用信号等待工具，不得裸轮询物理帧**（W6 测试提速票）：等 tick / 区块就绪 / 事件一律用信号或条件+短超时等待工具（`await Mc.world.ready_at`、`world_reset` 等 helpers 的"等信号或超时"函数）；`for i in range(N): await physics_frame` 式裸轮询只许作保护上限，不得当主等待（tps 提速后裸轮询既慢又引入边界竞态）。
12. **gdlint 零命中**（R1-05）：`gdlint mc_engine packs tests app tools`（cwd `godot/`，规则集 `godot/.gdlintrc`）exit 0、零命中；`.gd` 改动后 `npm run lint:gd` 必须仍绿；与命名 / 顺序 / 行宽现状冲突的规则只进 `.gdlintrc` 的 `disable` 登记，不反向改代码凑绿。
