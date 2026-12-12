# M2-05 粒子引擎、方块瞄准黑框与原版裂纹贴图

## 目标
补齐三项表现层底座（零公开 API 扩容）：① 轻量粒子引擎（破坏碎屑 / 暴击 / 火焰 / 水花 / 爆炸 / 药水 / 经验 / 传送门等事件驱动的粒子，Web Compatibility 友好）；② 方块瞄准黑框（Block Outline，随 `look_target` 贴合目标方块碰撞盒）；③ 用原版 `destroy_stage_0..9` 贴图替换程序化噪声裂纹。

## 契约

1. **粒子引擎（新建 `internal/particle_engine.gd`，无 `class_name`，由 `McWorld` 持有）**：
   - 渲染：`MultiMesh`（`MultiMeshInstance3D` + `QuadMesh` + billboard 材质 `internal/particle_material.gdshader`，实例颜色 = 粒子色，`custom_data` 存 alpha），**上限** `rule("particle_max")`（VanillaPack 值 512；零包缺省 0 ⇒ 引擎不建 MultiMesh、完全静默）；固定容量环形缓冲，无逐帧分配。
   - 更新：每物理帧位置积分（重力 / 阻力 / 寿命以 **tick** 为单位存于 `PackedFloat32Array`/`PackedInt32Array` SoA 缓冲），只在有活跃粒子时更新 `MultiMesh`（无粒子时 `visible = false`、零成本）；**帧回调**：`particle_engine.gd` 在 `mc_engine/internal/` 非 HUD 目录，允许 `_physics_process`（引擎零墙钟约束不受影响：积分用固定 `delta`，寿命用 `Mc.clock.tick_count`）。
   - 发射接口（内部，供事件订阅调用）：`emit_burst(kind: StringName, pos: Vector3, count: int, color: Color, speed: float, life_ticks: int, gravity: float) -> void`。
   - 粒子定义表经 `rule("particles")`（VanillaPack `rules.json` 提供：`block_break {count 20, speed 0.2, life 12, gravity 0.06, size 0.1}`、`crit {count 8, ...}`、`flame {count 2/tick, life 12, gravity -0.01, color [255,150,50]}`、`smoke`、`splash`、`explosion {count 40, smoke 20}`、`potion`、`xp {count 5, color [200,255,100]}`、`portal`、`heart`、`angry`；缺项则该事件不发射）。
   - 事件订阅（全部公开 `Mc.events.on`，T10 签名精确）：`block_broken [pos, state, player]` → `block_break`（颜色取自方块图集对应格平均色，缓存）；`explosion [center, power]` → `explosion` + `smoke`；`entity_hurt [entity, amount, source]` → `source.crit` 为真时 `crit`；`entity_died [entity, cause]` → `poof` 烟；`item_picked_up [player, stack]` → `xp` 样式小粒子；`block_edited` cause `fluid` → `splash`（限频）；实体 `data.burning` 的火焰粒子：每 `rule("flame_interval_ticks")` 刻对燃烧中实体发 `flame`（`particle_engine.gd` 订阅 `tick` 事件遍历 `Mc.entities.all()`，仅 `data.burning == true` 者）。
   - 事件名 `particle_spawn` **不新增**（粒子是纯表现、不可改结果、且无订阅方需求 —— 避免为无消费者加事件；若 M3 音效/粒子联动需要再加）。

2. **方块瞄准黑框（`internal/block_outline.gd`，无 `class_name`，已挂为 `McWorld` 子节点 `BlockOutline`）**：
   - 订阅 `Mc.clock.tick`，每刻读取公开 API `Mc.game.player.look_target()`（玩家为空或死亡时隐藏）；`top_level = true` 世界锚定。
   - 当 `hit.hit_kind == &"block"` 时显示：按目标方块 `def` 画黑色线框盒（`render_kind == &"box"` 用箱体缩进尺寸 1/16 与高 15/16；`cross` 画整格框；`hitbox == "none"` 且非 `cross` 不画；流体目标不画）；非 block 或 `rule("outline_width") <= 0` 时隐藏。
   - 材质：`StandardMaterial3D`（`shading_mode = SHADING_MODE_UNSHADED`、`albedo_color` 近黑），几何用 `ArrayMesh` + `Mesh.PRIMITIVE_LINES` 12 条棱（无 z-fighting、零新 T8 seam，零修改 `mc_player.gd`/`mc_world.gd`）。

3. **原版裂纹贴图（`internal/crack_overlay.gd` + `crack_overlay.gdshader`）**：
   - 新建烘焙脚本 `godot/tools/bake-destroy-stages.mjs`（复用 `bake-block-atlas.mjs` 的 `decodePng/encodePng` 逻辑：可把这两个函数抽到 `godot/tools/lib/png.mjs` 供两脚本共用——注意 `bake-block-atlas.mjs` 属 M2-01 写域已收口，本票可改但须保持其输出逐字节不变并跑 `--verify`）：把 `packs/vanilla/raw/textures/block/destroy_stage_{0..9}.png` 横向拼成一张 `packs/vanilla/textures/atlas/destroy_stages.png`（160×16）+ `destroy_stages.json`（`{"frames": 10, "size": [160,16]}`）。
   - `crack_overlay.gdshader` 改为采样该图集第 `crack_stage` 帧（UV.x 偏移 `stage / frames`），保留 `depth_draw_never, cull_disabled`；`crack_overlay.gd` 优先加载 `res://packs/vanilla/textures/atlas/destroy_stages.png`（引擎不得硬编码原版路径 —— **T3 / 零内容原则**：引擎零原版资源路径 ⇒ 改为：VanillaPack 在 `_setup()` 里 `load` 贴图后经 **`Mc.world.block_material` 同款的材质缝**？裂纹材质在玩家节点上，VanillaPack 拿不到 ⇒ 采用 **`rule` 通道**：`rules.json` 新增 `crack_texture_path: "res://packs/vanilla/textures/atlas/destroy_stages.png"` 与 `crack_texture_frames: 10`，`crack_overlay.gd` 经 `Rule.value(&"crack_texture_path")` 取路径 `load`；零包该键缺省 `""` ⇒ 回落现有程序化噪声（零包行为完全不变）。T2 禁 packs 写 `res://` 路径？T2 禁的是 `mc_engine/internal/` 路径与禁词，packs 自身资源路径合法）。
   - 修改 `rules.json` 后运行 `node godot/tools/bake-vanilla-blocks.mjs` 同步 `bake-manifest.json`；`prune-vanilla-textures.mjs` 的 `texture-prune.test.js` 要求「可删贴图 0 张」⇒ 新增的 `destroy_stages.png` 必须被源码/JSON 引用（`rules.json` 中字符串引用 `textures/atlas/destroy_stages.png` 会被 `RES_RE`/png 正则匹配到 ⇒ 满足）；`textures/block/` 下若新拷入 `destroy_stage_*.png` 则须被引用，否则 prune 报红 ⇒ **不要**把单帧图拷进 `textures/block/`，直接从 `raw/` 读（`raw/` 不在 prune 扫描范围且被 `.gdignore` 忽略）。

4. **代码与门禁铁律**：
   - 零注释（T9，含 `.gdshader` 与 `.mjs`）；T1 零增员（`McPlayer` 23 成员不变；`McWorld` 18 成员不变；所有新增 `_` 前缀）；T8 零新 seam（`mc_player.gd` seam 计数 2 不增；`mc_world.gd` 不新增 `Mc.<svc>._xxx` / `.get("_x")`；`internal/particle_engine.gd` / `block_outline.gd` 零 `Mc.<svc>._xxx`、零 `world._xxx` / `player._xxx` 参数式访问 —— 粒子引擎只调用 `Mc.events.on` / `Mc.entities.all()` / `Mc.world.block_material.get_meta(...)`? `block_material` 是公开属性 ✓；`block_outline.gd` 由 `mc_player.gd` 传入 `McRayHit`（公开类型）与 `Mc.world.get_block`）。
   - T3：`mc_engine/` 只用 `global_allow` 字面量；粒子/线框数值全经 `Rule.value`。
   - HUD 目录零帧回调（本票不改 HUD）；`particle_engine.gd` 可用 `_physics_process`（不在 HUD 目录）；`block_outline.gd` 不用帧回调（由玩家每刻驱动）。
   - GDScript Tab 缩进；`bridge-parity`：不改 `chunk_mesher.gd` / `gen/*.gd` ⇒ fixture 不需重生成。

## 验收

新建 `godot/tests/unit/test_particles_outline.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **粒子发射与寿命**：`emit_burst` 后活跃粒子数 = count；推进 `life_ticks` 后归零；MultiMesh `visible` 随之切换；超过 `particle_max` 时不崩溃且活跃数 ≤ 上限。
2. **事件驱动**：`block_broken` 事件 → 活跃粒子增加（vanilla 包下）；`explosion` → 活跃粒子增加；零包下所有事件均不发射（`particles` rule 为空）。
3. **火焰粒子**：`data.burning == true` 的实体在 `flame_interval_ticks` 刻后产生 `flame` 粒子；未燃烧实体不产生。
4. **瞄准黑框**：玩家面向石头 → `Outline.visible == true` 且线框顶点包围盒 = 目标格单位盒；面向空气 → 不可见；面向 `render_kind box` 方块 → 包围盒按箱体缩进；面向实体 → 不可见。
5. **裂纹贴图**：vanilla 包下 `crack_overlay` 材质 `crack_tex` 为图集贴图、`stages == 10`、`crack_stage` 驱动 UV 偏移；零包下回落程序化噪声且 `visible` 语义不变（`test_mining` 既有断言全绿）。
6. **烘焙脚本**：`node godot/tools/bake-destroy-stages.mjs --verify` 通过；`texture-prune.test.js`「删除文件总数 0」；`npm run test:fast` 78/78（含 `bridge-parity`）。
7. **既有套件**：`test_mining`、`test_held_item`、`test_chest_look`、`test_player_touch_tap` 全绿。

## 不要做
- 不改 `mc_world.gd`、`mc_player.gd`、`mc_player.tscn`（`Particles` 与 `BlockOutline` 已由前置预置挂到 `McWorld` 下，本票直接填充 `internal/particle_engine.gd` 与 `internal/block_outline.gd` 实现，并与 M2-02 / M2-03 / M2-06b 保持严格写域互斥）。
- 不改 `light_engine.gd`、`mc_entity.gd`、`mc_clock.gd`、`rule_defaults.gd`（其他票写域）。
- 不做粒子贴图动画帧（M3 资产票）；粒子用纯色方块。
- 不运行 Godot / GUT；只写代码 + `gdlint` + Node 静态门禁。

## 提示
- `crack_overlay.gd` 现有 `_build_noise()` 零包回落逻辑必须保留。
- `mc_player.tscn` 已有 `Crack` 子节点；新增 `Outline` 子节点同款挂法；`mc_player.gd::_ready()` 用 `get_node_or_null(^"Outline")` 取，缺则补建（与 Crack 同款写法），保持「`McPlayer.new()` 与场景实例化结果一致」的 R3-02 契约。
- `test_mining.gd` 断言 `crack.visible / crack_stage`，不要改变这两个可观测量的语义。
- MultiMesh 在 headless 下不渲染但 API 可用；用例只断言活跃计数与 `visible`/`instance_count`。

## 实测记录（2026-12-12，施工 glm-5.3-flash / 审查与验收 glm-5.4）

- 审查与实测修复 6 处：`particle_engine.gd` 改连 `Mc.clock.tick` 信号并补 `_exit_tree` 清理；`particle_material.gdshader` 修正保留缩放的标准 Billboard 矩阵；`crack_overlay.gd::_init` 显式初始化 `frames = 0` 修复零包 `int(null)` 报错；`test_particles_outline.gd` 改 `surface_get_arrays(0)` 并以非禁用实体的水平视线测遮挡。
- 实测：`test_particles_outline.gd` **9/9 全绿**、`test_mining.gd` / `test_chest_look.gd` 全绿；`bake-destroy-stages.mjs --verify` / `bake-vanilla-blocks.mjs --verify` / `prune-vanilla-textures --dry-run`（删除 0 张）全过；`npm run test:fast` 78/78、`npm run lint:gd` 零错误。

