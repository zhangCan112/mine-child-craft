# M2-03 完整天空与天气系统

## 目标
补齐昼夜与天气表现及机制：① 天空盒（太阳轨迹、8 阶段月相、星空、日出日落着色、飘动云层）；② 天气状态机（晴 / 雨 / 雷暴，随存档）与群系无关的首版雨雪判定（M2 单群系：温度经 `rule` 表）；③ 雨 / 雷暴压暗有效天光（雷暴白天可刷敌对、熄灭亡灵燃烧）；④ 闪电实体与雷击效果。零公开 API 扩容。

## 契约

1. **天空渲染（新建 `internal/sky_rig.gd` + `internal/sky_material.gdshader`，无 `class_name`）**：
   - `mc_world.gd::_ensure_env()` 之后由 `McWorld` 持有 `_sky_rig`（`_begin()` 建、`_end()` 清）：一个大球 `MeshInstance3D`（`size = rule("sky_radius")`，`flags_transparent`/`no_depth`，AABB 巨大保证不被裁剪，挂在相机所在世界原点、每刻跟随相机位置），材质 `ShaderMaterial(sky_material.gdshader)`：`uniform vec3 day_color / night_color / sunset_color`（取自 `rule sky_day_color / sky_night_color / sky_sunset_color`）、`uniform float sun_angle`（弧度）、`uniform float moon_phase`（0..7 整数）、`uniform vec2 star_seed`；片元按方向 y 混合天顶 / 地平线色，太阳为圆盘 + 光晕，月亮为带月相缺口的圆盘（相位用两张偏移圆盘相交近似），星星用哈希散点在夜间因子 > 0 时出现。
   - 云层：另一 `MeshInstance3D`（平面 `size = rule("cloud_radius")`，`y = rule("cloud_height")` = 192），`ShaderMaterial(cloud_material.gdshader)` 用 `rule("cloud_scale")` 网格 + 哈希噪声阈值生成方块云，随 `Mc.clock.tick_count × rule("cloud_speed")` 沿 X 漂移；透明度 `rule("cloud_opacity")`。
   - 太阳角与月相由纯函数 `internal/sky_math.gd`（无 `class_name`）提供：`static sun_angle(time_of_day: int, day_ticks: int) -> float`、`static moon_phase(tick_count: int, day_ticks: int) -> int`（原版 8 相位，周期 8 天；公式以 Wiki 核实：`phase = floor(tick_count / day_ticks) % 8` **加偏移**，偏移值经 `rule("moon_phase_offset")` 由 VanillaPack 落值）、`static daylight_sky_factor(...)`（与 `McClock.sky_light_factor` 同源自洽：直接调用 `Mc.clock.sky_light_factor()`，不重复实现）。
   - 现有 `mc_world.gd` 的纯色背景 + 淏雾逻辑保留为缺省（零包 / 无 rig 时）；有 rig 时 `_env_day.background_color` 仍按昼夜插值（雾色），天空盒覆盖背景。
   - `DirectionalLight3D`：rig 内一盏，方向 = 太阳角，能量 = `rule("sun_light_energy")` × 白天因子（Compatibility 渲染器下方块材质 unshaded，仅影响实体与掉落物的 Standard/Shader 材质——M2-02 实体材质为 unshaded，故本票灯光只作表现备用，不承担玩法光照）。

2. **天气状态机（新建 `internal/weather.gd`，无 `class_name`，由 `McWorld` 持有）**：
   - 状态：`clear / rain / thunder`；每刻推进：`clear → rain` 概率 `rule("weather_rain_chance")`、`rain → clear` 概率 `rule("weather_clear_chance")`、`rain → thunder` 概率 `rule("weather_thunder_chance")`、`thunder → rain` 概率 `rule("weather_thunder_end_chance")`（原版口径：天气时长 0.5–1 个 MC 日，以 per-tick 概率表达；VanillaPack 落值前以 Wiki 核实）；随机源 = 按世界 seed 派生的专用 `RandomNumberGenerator`（确定性、可重放），不用全局随机。
   - **随存档**：`McWorld` 在 `McSave` 的既有容器片段旁新增 `weather` 片段（`mc_world.gd` 内部：`register_fragment(&"mc:weather", ...)` 需在世界开始前注册 ⇒ 改在 `McWorld._ready()` 注册一次；存 `{state, ticks_left}`；零包无天气规则时状态恒 `clear`）。
   - **公开查询**：零公开 API —— 包经 `rule` 读不到动态状态，故提供 **新事件** `weather_changed [state: StringName, thunder: bool]` 与 `rule` 回调查询键 `weather_state`（`rules.json` 的 `rule` 钩子由 VanillaPack 注册；动态值走 `Mc.hooks.get_hook(&"rule")` 包装层？**否**——改为：`McWorld` 在内部把当前天气写进 `Mc.clock` 旁的内部单例 `internal/weather.gd` 的 `static var current`，包侧需要读时经 **事件** 订阅 `weather_changed` 并自行缓存状态；引擎内部（刷怪 / 燃烧 / 天光系数）直接读 `Weather.current`）。
   - **天光压暗**：`rain` 时有效天光系数乘 `rule("rain_sky_darken")`（原版 0.8 → 取整后效果）、`thunder` 乘 `rule("thunder_sky_darken")`（原版 0.5）：落点 = `McClock.sky_light_factor()` 之后在 `McWorld.get_sky_light()` 与材质 `sky_factor` 处统一乘 `Weather.sky_mult()`（`mc_clock.gd` 不改，`mc_world.gd` 是本票写域）。
   - **亡灵熄火**：`mc_entity.gd::_tick_burn` 当前只看 `sky >= threshold`；雷暴时天光被压暗后自动不满足 ⇒ 无需改 `mc_entity.gd`（写域互斥）；补一条用例验证「雷暴白天僵尸不燃烧」。
   - **雨雪判定（首版）**：`rain` 状态下雨的粒子/覆盖只在暴露于天光的格出现（`get_sky_light` 几何天光 15）；本票**不做**温度群系雪判定（M4 群系存储后接入），雪原群系留 M4；雨粒子渲染见下。

3. **雨雪粒子与闪电**：
   - 雨：`internal/weather.gd` 持有 `GPUParticles3D`（或 `MultiMesh` 优先，Web Compatibility 兼容）围绕相机 `rule("rain_radius")` 范围内生成竖直雨线粒子，仅在相机所在格暴露于天空（几何天光 15）时可见；雷暴时同款 + 闪烁。
   - 闪电：`thunder` 状态下每刻 `rule("lightning_chance")` 概率在玩家周围 `rule("lightning_radius")` 内选暴露格，生成实体 `minecraft:lightning`（VanillaPack 新增 def：`kind = mob`? 否——`McEntityDef.kind` 现有枚举 `mob/item/xp_orb/projectile/falling_block/tnt`；闪电用 `kind = projectile, physics_kind = static` + `data.damage` + `data.splash_radius` 复用溅射伤害通道，寿命 `rule("lightning_ticks")`，视觉 = 竖直发光长条 + 闪光 + `Mc.world.explode(center, 0, ...)`? **不爆炸**：闪电只造成 `rule("lightning_damage")` 溅射伤害并点燃（`data.burning = true` 写入目标实体 `data`，实体燃烧机制已有）+ `Mc.audio.play(&"weather.thunder", pos)`；音效资产缺失时静默）。
   - 事件：`lightning_struck [pos: Vector3i]`（加入 `McEvents.EVENTS`，供 VanillaPack 做「苦力怕→高压 / 猪→僵尸猪灵 / 村民→女巫」等转化，M2 仅落事件与钩子点，转化逻辑随对应生物票）。

4. **数据（`packs/vanilla/rules/rules.json`）**：新增 `sky_sunset_color [255, 140, 80, 255]`、`sky_radius 400.0`、`cloud_height 192.0`、`cloud_radius 256.0`、`cloud_scale 12.0`、`cloud_speed 0.001`、`cloud_opacity 0.8`、`sun_light_energy 0.0`、`moon_phase_offset 0`、`weather_rain_chance`、`weather_clear_chance`、`weather_thunder_chance`、`weather_thunder_end_chance`（原版：晴 0.5–1 天、雨 0.5–1 天，以每刻概率 = 1/(时长 tick 中值) 表达，**落值前以 Wiki 核实并写进 `_source_m2_03`**）、`rain_sky_darken 0.8`、`thunder_sky_darken 0.5`、`rain_radius 20.0`、`lightning_chance`、`lightning_radius 32.0`、`lightning_ticks 10.0→ 10`、`lightning_damage 5.0`。
   - 修改 `rules.json` 后运行 `node godot/tools/bake-vanilla-blocks.mjs` 同步 `bake-manifest.json`。
   - `vanilla_blocks.json` 不动；闪电实体 def `packs/vanilla/entities/lightning.tres` 新增（`kind = projectile`、`physics_kind = static`、`hitbox (0.5, 0.5)`、`visual` = 简单发光柱场景或 null）。

5. **代码与门禁铁律**：
   - 零注释（T9，`.gdshader` 同样零注释）；T1 零增员（`McWorld` 18 成员不变；`McClock` 不改）；T8 零新 seam（`mc_world.gd` 现有 `reflect_counts` 1、`counts` 基线内 —— 新增代码**严禁**新增 `Mc.<svc>._xxx` 与 `.get("_x")`；`internal/weather.gd` / `sky_rig.gd` / `sky_math.gd` 零 `Mc.<svc>._xxx`、零 `world._xxx` 参数式访问）。
   - T3：`mc_engine/` 只用 `global_allow` 字面量；天空 / 云 / 天气数值全部经 `Rule.value`。
   - 新事件 `weather_changed` / `lightning_struck` 需同步：`mc_events.gd` EVENTS、`test/mc-engine/t1-api-registry.test.js` expected 列表、`engine-api-v0.1.md` §3.10、`tests/gate/test_t4_trial_pack.gd::test_event_payload_types`。
   - HUD 目录零帧回调；引擎零墙钟（天气与云全部用 `Mc.clock.tick_count`）；GDScript Tab 缩进。

## 验收

新建 `godot/tests/unit/test_sky_weather.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **天空数学**：`sun_angle` 在 `time_of_day` 0 / 6000 / 12000 / 18000 的角度与 Wiki 口径一致（正午最高、午夜最低）；`moon_phase` 8 天循环且第 (offset) 天为满月。
2. **天气状态机**：固定 seed 下 100 天内出现 `rain` 与 `thunder` 至少各一次；`weather_changed` 事件载荷 `[StringName, bool]`；状态随存档 round-trip（存 → 读 → 状态一致）。
3. **天光压暗**：`rain` 时 `get_sky_light` 有效天光 ≤ 晴天 × 0.8；`thunder` ≤ ×0.5；雷暴白天僵尸不燃烧（`burns_in_daylight` 实体 `data.burning` 保持 false）。
4. **闪电**：`thunder` 下推进 tick 在暴露格出现 `minecraft:lightning` 实体，附近实体受 `lightning_damage` 且 `data.burning == true`，`lightning_struck` 事件载荷正确；零包下无闪电。
5. **零包静默**：零包下天气恒 `clear`、天空 rig 不建（或建但全缺省无副作用）、无报错。
6. **既有套件**：`test_clock`、`test_world_env`、`test_spawning_cap::test_burn`、`test_day_one_loop`、`test_game_start`、`test_scene_structure`、`test_streaming` 全绿。

## 不要做
- 不改 `mc_clock.gd`（昼夜曲线与相位不动）、`light_engine.gd`（M2-02 写域）、`mc_player.gd`、`mc_entity.gd`、`chunk_mesher.gd`。
- 不做群系温度雪判定（M4）、不做雷击转化逻辑（随对应生物票）、不做下界 / 末地天空（M7）。
- 不运行 Godot / GUT；只写代码 + `gdlint` + Node 静态门禁。

## 提示
- `mc_world.gd` 现有 `_update_sky_color(f, force)` / `_sync_view_range` / `_ensure_env` 是接入点；`_on_tick` 每刻调用顺序：天光系数 → 天空色 → 水下视觉 → 方块更新 → 流体 → flush；天气推进放在天光系数之前。
- `get_sky_light(pos)` 当前返回 `roundi(sec.sky × f)`；加 `Weather.sky_mult()` 后一并乘。
- 材质 `sky_factor` uniform（`chunk_material.gdshader`）也应乘天气系数：`_block_material.set_shader_parameter(&"sky_factor", f × mult)`。
- headless 下 `GPUParticles3D` 不渲染但不报错；用例只断言状态与事件，不断言粒子可见性。

## 实测记录（2026-12-12，施工 glm-5.3-flash / 审查与验收 glm-5.4）

- 审查与实测修复 5 处：恢复 `mc_world.gd::_apply_camera_far()` 不撑大 `cam.far`（改在 `sky_rig.gd` 按 `cam.far * 0.5` 自适应缩放天空球 + `render_priority = -16`）；`weather.gd::_sync_rain` 补 `emitting` 与相机跟随及暴露格 4 刻缓存；`sky_rig.gd::_uniform_color` 转 `Vector3` 对齐 shader；`weather.gd::_strike_at` 闪电计划刻改捕获 `instance_id` 消除清场后 freed capture 报错；落雷测试改夜间隔离自燃。
- 实测：`test_sky_weather.gd` **11/11 全绿**、`test_world_env.gd` / `test_scene_structure.gd` 全绿；`npm run test:fast` 78/78、`npm run lint:gd` 零错误；T1 M 180 / T8 48 不动。

