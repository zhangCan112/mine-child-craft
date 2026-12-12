# M2 实施计划：感官、动态流体、完整光照与基础闭环

> 日期：2026-12-12 · 架构师 / 审查：GLM-5.4 · 实现：GLM-5.3-Flash · 基线 commit：`3149befb`（API `v0.1.13`，`N=28/32 M=180/180 D=56/56`）
> 原则：M2 全程 **0 公开 API 成员扩容**（T1 `M=180, D=56` 不变）；**0 新增 T8 seam**；自写代码**零注释**（T9）；引擎**零原版数值**（T3）；遵循两段式协调（子代理写代码 + 静态自检，lead 审查并串行占 Godot 运行窗口跑 GUT + 全量门禁 + 提交）。

## 0. 波次与写域互斥图

```
Wave 1（三票并行，写域零交集）：
  M2-01  动态流体核心引擎 + 岩浆方块与交互     ──► internal/fluid_engine.gd, public/mc_world.gd, internal/rule_defaults.gd, packs/vanilla/{rules,blocks,vanilla_pack}, tools/bake-vanilla-blocks.mjs, bake-block-atlas.mjs, tests/unit/test_fluid_engine.gd
  M2-04  McAudio 音效与音乐引擎完整实装        ──► public/mc_audio.gd, internal/audio_pool.gd, internal/audio_events.gd, public/mc_packs.gd, tests/unit/test_audio.gd
  M2-06a 存档 ZIP 导入导出 + 主菜单 title 基场景 ──► public/mc_save.gd, internal/save_archive.gd, internal/hud/hud_title.gd, public/hud/title_base.tscn, tests/unit/test_save_archive.gd, test_hud_title.gd

Wave 2（Wave 1 合入并通过全量门禁后并行，写域互斥）：
  M2-02  完整体素光照（定向不透明 + 增量 BFS + 实体采体素光） ──► internal/light_engine.gd, internal/model_builder.gd, public/mc_entity.gd, tests/unit/test_light_incremental.gd
  M2-03  完整天空与天气系统（日月相 / 星云 / 雨雪雷暴 / 闪电） ──► internal/sky_weather.gd, public/mc_world.gd, public/mc_world_env.tscn, public/mc_events.gd, tests/unit/test_sky_weather.gd
  M2-05  粒子引擎 + 方块瞄准黑框 + 原版裂纹贴图               ──► internal/particle_engine.gd, internal/block_outline.gd, internal/crack_overlay.gd, tests/unit/test_particles_outline.gd
  M2-06b 创造飞行/瞬破/不耗 + F5 第三人称相机与玩家模型 + 流体推力/岩浆伤 ──► public/mc_player.gd, internal/player_motor.gd, tests/unit/test_creative_camera.gd
```

> 注：Wave 2 中 M2-03 与 M2-05 均需挂载节点到 `McWorld`，由 lead 串行或将挂载点明确分开（M2-05 的 `block_outline` 挂 `McPlayer`、`particle_engine` 订阅事件自挂 `McWorld` 时先合 M2-03 再合 M2-05）。

## 1. M2 关键架构契约

### 1.1 动态流体（M2-01）
- **状态表示**：`minecraft:water` 与 `minecraft:lava` 声明 `properties: { "level": [8, 7, 6, 5, 4, 3, 2, 1, 0] }`，首值 `8` 为源头（不传 `props` 仍为源头且 `props == {}`，与既有静水生成和 `bridge-parity` 100% 兼容）。`McWorld.fluid_level(pos)` 返回实格 `level`（非流体 `-1`；未设 `level` 属性的流体回 `8`）。
- **数据驱动（T3）**：零包 `fluid_rules` 为 `{}` ⇒ 流体引擎静默不跑。VanillaPack `rules.json` 提供 `fluid_rules`：
  - `minecraft:water`：`tick_rate: 5`, `max_spread: 7`, `infinite_source: true`, `min_sources: 2`
  - `minecraft:lava`：`tick_rate: 30`, `max_spread: 3`, `infinite_source: false`, `min_sources: 0`
  - `fluid_interactions`：水与岩浆相遇判定——水接触岩浆源 → `minecraft:obsidian`；水接触流动岩浆 → `minecraft:cobblestone`；岩浆自上落入水 → `minecraft:stone`。
- **扩散规则**：
  - 仅在 `edit`（非 `generation`）改动方块或其 6 邻居含流体时入队，按对应 `tick_rate` 延迟结算；
  - 优先向下流（进入下方空气/可替换非流体格变为下落流，水平继续可铺满 `max_spread` 衰减）；
  - 水平扩散：若下方为空气或同种流体则只下流；若下方支撑，则向最短落差方向（BFS ≤ 4 格查落差）优先扩散，`next_level = level - 1`（源 `8` → 邻格 `max_spread`，流动格每次 `-1`，至 `0` 止，但为了兼容 `0..7` 8 级口径：源=`8`，水旁=`7..1`，岩浆旁=`6,4,2` 或按步长 `drop_per_block`：`water=1`、`lava=2`！——核查：用 `level` 8=源，水每格 `-1` 得 `7,6,5,4,3,2,1` 恰 7 格；岩浆每格 `-2` 得 `6,4,2` 恰 3 格！这样 `0..7` 全落在 `[1,7]` 区间内，语义极其清晰！）；
  - 无限水源：非源水格（或空气旁）水平四邻存在 ≥ 2 个同种源头（`level == 8`）且下方为实心方块或同种源头时，升级为 `level = 8` 源头；
  - 断源消退：非源流体格若不再被上方同种流体或水平更高等级同种流体供给，则按 `tick_rate` 逐级衰减直至空气；
  - 流体可冲毁 `is_replaceable`（非流体）及 `support != &"none"` 的附着方块（经 `edit(..., &"fluid")` 走正常掉落/更新链）。
- **零 T8 seam**：`fluid_engine.gd` 挂在 `McWorld._fluid_engine`；`fluid_engine.gd` 内部只调用公开 `Mc.world.get_block` / `Mc.world.edit` / `Mc.world.is_loaded` / `Mc.world.chunk_of` / `Mc.world.fluid_level` / `Mc.blocks.state`，不碰 `world._xxx`！

### 1.2 音效与音乐引擎（M2-04）
- **零公开 API 扩容**：`McAudio` 保持 6 成员（`register_sounds / play / set_music / stop_music / play_voice / set_volume`）。
- **复音池（`internal/audio_pool.gd`）**：
  - 维护固定数量 `AudioStreamPlayer`（2D UI/全局）与 `AudioStreamPlayer3D`（有限坐标 3D 定位）节点池；复音上限读 `Rule.read(&"audio_max_polyphony_touch", 8)` / `Rule.read(&"audio_max_polyphony_desktop", 16)`（零包回 8/16，均为 `global_allow` 数值，零新增 `t3_numbers.json`）；
  - 同类事件冷却窗口按 `Mc.clock.tick_count` 计算（默认 `Rule.read(&"audio_cooldown_ticks", 2)`，严禁墙钟 `Time.get_ticks_*`！）；
  - `register_sounds(map)` 支持 `{event: AudioStream}` 与 `{event: Array[AudioStream]}`（多变体随机轮播，确定性/轻量随机）；支持 `McPacks` 生命周期 `_begin_pack / _end_pack / _rollback` 随包卸载回滚；
  - `set_music(mood)` 查已注册 `music.<mood>` 音轨并管理双轨 BGM 切换，`stop_music(fade)` 停播；
  - `play_voice(line_id)` 若已注册对应 `AudioStream` 则播放并在完成时 `shot.ok("played")`（同步/信号安全），未注册或空流发 `shot.ok("failed")`（按 API §3.9 契约 Signal 发 `"played"` / `"failed"`！注意现有 `OneShot` `done(ok)` 传 Variant，确保 `play_voice` 返回的 Signal 发出 `"played"` / `"failed"`，并兼容 headless 无声卡环境）；
  - Web 短音效预热：提供内部 `_prewarm_short_sounds()`（首手势调用，静音播放 ≤ 1 s 短流）。
- **事件自动音效派发（`internal/audio_events.gd`）**：
  - 订阅 `Mc.events` 公开事件：`block_broken`（播 `dig.<sound_group>`）、`block_edited`（`cause == &"player_place"` 播 `place.<sound_group>`）、`explosion`（播 `entity.generic.explode`）、`entity_hurt`（播 `entity.generic.hurt`）、`entity_died`（播 `entity.generic.death`）、`item_picked_up`（播 `entity.item.pickup`）、`item_broke`（播 `entity.item.break`）、`player_died`（播 `entity.player.death`）；
  - 全部通过 `Mc.audio.play(...)` 公开接口派发，零 T8 seam；所有订阅 handler 签名严格匹配 T10 arity！
- **包清单自动加载音效（`mc_packs.gd`）**：
  - 把 `Mc.audio` 加入 `_registries()`（支持卸载自动回滚）；
  - 若 `manifest.json` 含 `"sounds": "sounds/sounds.json"`，解析 JSON `{ event_name: "res_rel_path" | ["path1", ...] }` 自动 `ResourceLoader.load` 并调 `Mc.audio.register_sounds`（无 `"sounds"` 字段的现有 vanilla/trial 包完全不受影响）。

### 1.3 存档 ZIP 导入导出与主菜单 `title`（M2-06a）
- **ZIP 打包模块（`internal/save_archive.gd`）**：
  - 使用 Godot 原生 `ZIPPacker` / `ZIPReader`（P1 原生优先）；
  - `static export_slot(slot: int, dest_zip: String) -> bool`：校验 slot 有 `meta.json`，把 `user://mc/slot<N>/` 内全部 `.json`（`meta.json` + `c_*.json`）写入 ZIP；
  - `static export_slot_bytes(slot: int) -> PackedByteArray`：打包到临时 zip 并读回字节（供 Web `JavaScriptBridge.download_buffer` 使用）；
  - `static import_zip(zip_path: String) -> int` / `static import_bytes(bytes: PackedByteArray) -> int`：解包校验内含合法 `meta.json` 且 `format == SaveFormat._FORMAT`（防路径穿越 `..`），自动分配**首个未使用的新槽位**（绝不覆盖已有槽），写入 `user://mc/slot<new>/`，返回新槽号（失败返回 `-1`）；
  - `McSave.export_file() -> bool`：导出当前槽（若无当前槽则取 `list()` 首槽）到 `user://mc/exports/slot<n>_<tick>.zip`（Web 端额外调 `JavaScriptBridge.download_buffer`），有槽导出成功返回 `true`，无槽返回 `false`；
  - `McSave.import_file() -> bool`：扫描 `user://mc/imports/*.zip`（取最新文件）或最新导出的 zip 导入为新槽并消费，返回是否成功（同时供 HUD 与单测直接调用 `SaveArchive`）。
- **主菜单基场景（`public/hud/title_base.tscn` + `internal/hud/hud_title.gd`）**：
  - `screen_id = &"title"`，零 `_process` / `_physics_process`（HUD 结构约束）；
  - 提供：世界列表（读 `Mc.save.list()` 显示槽号/名称/tick）、新建世界（输入种子 + 选择 survival/creative + 分配空槽 → `Mc.game.start_world`）、进入所选槽、删除所选槽（`Mc.save.delete` + 刷新列表）、导出所选槽（`Mc.save.export_file`）、导入存档（`Mc.save.import_file` + 刷新列表）；
  - 全部通过公开 API 操作（`Mc.save`、`Mc.game`、`Mc.hud`），零 T8 seam；支持皮肤继承覆写外观。

## 2. Wave 1 工单清单

| 票 | 标题 | 派 | Godot | 写域（严格互斥） |
|---|---|---|---|---|
| [M2-01](tickets/M2-01-fluid-engine.md) | 动态流体核心引擎与岩浆交互 | flash | 仅 lead | `internal/fluid_engine.gd`, `public/mc_world.gd`, `internal/rule_defaults.gd`, `packs/vanilla/{rules/rules.json,blocks/vanilla_blocks.json,vanilla_pack.gd,bake-manifest.json,textures/atlas/*}`, `tools/bake-vanilla-blocks.mjs`, `tools/bake-block-atlas.mjs`, `tests/unit/test_fluid_engine.gd` |
| [M2-04](tickets/M2-04-audio-engine.md) | `McAudio` 音效与音乐引擎实装 + 自动事件派发 | flash | 仅 lead | `public/mc_audio.gd`, `internal/audio_pool.gd`, `internal/audio_events.gd`, `public/mc_packs.gd`, `tests/unit/test_audio.gd` |
| [M2-06a](tickets/M2-06a-save-archive-and-title.md) | 存档 ZIP 导入导出 + 主菜单 `title` 基场景 | flash | 仅 lead | `public/mc_save.gd`, `internal/save_archive.gd`, `internal/hud/hud_title.gd`, `public/hud/title_base.tscn`, `tests/unit/test_save_archive.gd`, `tests/unit/test_hud_title.gd` |

## 3. 铁律检查表（每票审查必核）

1. **零注释（T9）**：`godot/{app,mc_engine,packs,tests,tools}` 与 `test/mc-engine` 严禁任何注释行/行尾注释（除 `# gdlint…` / `// eslint-disable…`）。
2. **零 API 扩容（T1）**：`N=28, M=180, D=56` 严格不变；`public/*.gd` 新增函数/属性必须 `_` 开头。
3. **零新内部缝（T8）**：不新增 `Mc.<svc>._xxx`、反射 `.get("_x")`、对 `world|player|hud|entities|e|target|inp` 的 `._xxx` 或别名缝。
4. **零玩法数值硬编码（T3）**：引擎侧只允许 `t3_numbers.json` 的 `global_allow` 字面量（`0, 1, -1, 2, 3, 4, 6, 8, 15, 16, 20, 60, 255, 1000, 0.5, 1.0`），其余数值一律经 `Rule.value` / `Rule.read` 读 `rules.json`。
5. **结构约束**：`internal/` 零 `class_name`、引擎零墙钟（计时走 `Mc.clock.tick_count`）、HUD 零 `_process/_physics_process`、GDScript 用 Tab 缩进。
6. **GUT 并发纪律**：子代理不跑 Godot；写完由 lead 审查 → 串行跑单套件 GUT + `npm run test:fast` + `npm run lint:gd` → 合并后跑全量校验。
