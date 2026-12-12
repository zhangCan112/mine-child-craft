# M3 实施计划：非满块几何、通用交互缝与基础沙盒法则

> 日期：2026-12-12 · 架构师 / 审查：GLM-5.4 · 实现：GLM-5.3-Flash · 基线 commit：`48c6244a`（API `v0.1.14`，`N=28/32 M=180/180 D=56/56`）
> 原则：M3 全程 **0 公开 API 成员扩容**（T1 `N=28, M=180, D=56` 不变）；新增 5 个策略钩子 + 2 个公开事件 + 配套 `rule` 键；**0 新增 T8 seam**；自写代码**零注释**（T9）；引擎**零原版数值**（T3）；遵循两段式协调（子代理只写代码 + 静态自检，lead 审查并串行跑 GUT + 全量门禁 + 提交）。

## 0. 波次与写域互斥图

```
预置（lead 先行落盘并验证全绿，消除所有共享文件冲突）：
  事件：chat_command / gamerule_changed（mc_events.gd + t1-api-registry + engine-api-v0.1.md + test_t4_trial_pack）
  钩子声明：random_tick / neighbor_update / use_item / use_item_release / use_entity（engine-api-v0.1.md）
  规则表：M3 全量 rule 键（rule_defaults.gd + packs/vanilla/rules/rules.json + bake-manifest.json）
  引擎挂点：mc_world.gd（_random_tick + _block_updates.enqueue_neighbors 传 from_state + mc:gamerules 存档片段 + mc:set_weather 事件）、
            mc_player.gd（mc:set_gamemode 事件）、mc_hud.gd（chat 动作开屏）、mc_input.gd（F5 / T / '/' 默认绑定）、
            rule_defaults.gd（GameRules.override_for 挂点）、weather.gd（do_weather_cycle 开关）、world_reset.gd（GameRules.reset）

Wave 1（三票并行，写域零交集）：
  M3-01  非满块几何、半透明水/玻璃通道与精确子 AABB 碰撞/DDA ──► internal/block_shapes.gd, internal/custom_mesher.gd, internal/chunk_translucent.gdshader, internal/chunk_view.gd, internal/streamer.gd, internal/collision_builder.gd, internal/volume_dda.gd, tests/unit/test_nonfull_geometry.gd
  M3-03  随机刻引擎与完整邻居更新（含 side_* 附着支撑）      ──► internal/random_tick.gd, internal/block_updates.gd, tests/unit/test_random_tick_neighbors.gd
  M3-06  / 命令引擎、持久化动态 GameRule 与 chat 命令栏 UI   ──► internal/gamerules.gd, internal/command_engine.gd, internal/hud/hud_chat.gd, public/hud/chat_base.tscn, tests/unit/test_commands_gamerules.gd

Wave 2（Wave 1 合入并通过全量门禁后并行，写域零交集）：
  M3-04  落沙 / 可点燃 TNT 实体与实体通用环境伤害            ──► internal/falling_tnt.gd, public/mc_entity.gd, internal/environment_damage.gd, tests/unit/test_falling_tnt_entity_env.gd
  M3-05  use_item(含蓄力)/use_entity + 爬梯/匍匐/方块滑度    ──► public/mc_player.gd, internal/player_motor.gd, tests/unit/test_use_climb_crawl_slip.gd
  M3-02  VanillaPack M3 原版方块/物品/交互与沙盒法则验证闭环 ──► packs/vanilla/{blocks,items,vanilla_pack.gd,m3_behaviors.gd,bake-manifest.json,textures/atlas/*}, tools/bake-vanilla-blocks.mjs, tests/unit/test_vanilla_m3_sandbox.gd
```

> 关键设计约束：M3-01 **不修改 `chunk_mesher.gd`**，非满块与半透明几何在独立 `custom_mesher.gd` 构建，保证既有 `bridge-parity` 与 16 区段参考文件零漂移。

## 1. M3 关键架构契约

### 1.1 非满块几何、半透明渲染与子 AABB 碰撞 / DDA（M3-01）
- **形状表驱动（`internal/block_shapes.gd`）**：
  - 所有非满块（半砖、楼梯、栅栏、门、活板门、梯子、箱子等）的局部子盒体 `[x0, y0, z0, x1, y1, z1]`（归一化 `0..1`）全部来自 `rule("block_shapes")`；支持 `facing`（`north`/`east`/`south`/`west`）绕 Y 轴旋转、`half`（`bottom`/`top`）垂直翻转与 `open` / `type` 变体键查找（按 `hitbox:prop=val,...` 最具体优先回落到 `hitbox`）。
  - 满块（`hitbox == "full"` 且非 `box`）返回单盒 `[AABB(0..1)]`；空气 / 流体 / `hitbox == "none"` 返回空数组；零包 `block_shapes == {}` 时除 `hitbox == "full"` 外返回空数组。
- **自定义与变体网格器（`internal/custom_mesher.gd`）**：
  - 支持两种路径：① 若 `def.variants` 命中（props 子集全匹配）或 `def.visual != null`（`PackedScene`），提取内部 `MeshInstance3D` 表面三角并按 `rot_y` / 节点变换与体素光着色烘焙进区段网格；② 若无 `PackedScene`（纯数据多盒方块），直接按 `BlockShapes.boxes_for(state)` 逐盒生成带裁剪图集 UV 与顶点光（遵循 `VERTEX_CONTRACT.md`）的网格。
  - **半透明通道（`internal/chunk_translucent.gdshader`）**：凡在 `rule("translucent_alpha")` 字典中登记的方块（原版含 `minecraft:water`、`minecraft:ice`），网格面路由到独立 `translucent` 表面，使用 `blend_mix` + 无 `ALPHA_SCISSOR_THRESHOLD` 的半透明着色器，从 `Mc.world.block_material` 同步 `atlas` / `sky_factor` / `tint_colors` / `water_anim` / `water_frame` 参数；零包 `translucent_alpha == {}` 时无半透明表面，与 M2 完全一致。
- **精确子 AABB 碰撞与 DDA**：
  - `collision_builder.gd`：满块仍走 3D 贪婪合并；非满块（有非空 `boxes_for` 且非满盒）输出独立 `sub_boxes: PackedFloat32Array`（每盒 6 float：`x0,y0,z0,x1,y1,z1`），`ChunkView.sync_section` 为其挂精确 `BoxShape3D`。
  - `volume_dda.gd`：满块走原快速步进；遇非满块时对 `BlockShapes.boxes_for(state)` 做局部射线-AABB 相交测试，命中取最近交点与精确法线；若射线穿过空隙（如半砖上半、打开的门、楼梯缺口）则继续穿透至后方方块。

### 1.2 随机刻与完整邻居更新（M3-03）
- **随机刻引擎（`internal/random_tick.gd`）**：
  - 每刻由 `McWorld._on_tick` 传入 `_columns` 与 `_rng`（零 T8 seam），读 `rule("random_tick_speed")`（零包 0 静默，原版 3）与 `rule("random_tick_radius")`（原版 8 区块）。
  - 对玩家周围半径内的已生成列，每个非空区段抽取 `random_tick_speed` 个格索引，非空气即调用 `Mc.hooks.get_hook(&"random_tick").call(pos, state)`。
- **完整邻居更新（`internal/block_updates.gd`）**：
  - `enqueue_neighbors(pos, from_state := null)` 记录来源格与新状态，受 `rule("neighbor_update_limit")` 保护防死循环；
  - `process_tick()` 既做完整附着支撑检查（`floor`、`ceiling`、`side_north/south/east/west`、`side_facing` 按方块 `facing` 属性查对应靠墙格、`attach == "wall"`），又触发 `Mc.hooks.get_hook(&"neighbor_update").call(pos, state, from_pos, from_state)`。

### 1.3 `/` 命令引擎与动态 GameRule（M3-06）
- **动态 GameRule（`internal/gamerules.gd`）**：
  - 基于 `rule("gamerule_defaults")` 与 `rule("gamerule_rule_map")` 管理运行期可改规则；修改后立即生效于 `Rule.read()` 映射键（如 `keepInventory` → `keep_inventory`、`doDaylightCycle` → `do_daylight_cycle`、`doWeatherCycle` → `do_weather_cycle`、`randomTickSpeed` → `random_tick_speed`、`naturalRegeneration` → `natural_regeneration`），发出 `gamerule_changed [name, value]` 事件，并通过 `Mc.save` 片段 `mc:gamerules` 持久化；世界结束自动清零覆盖。
- **命令引擎（`internal/command_engine.gd`）**：
  - 纯函数分发 + 相对坐标 `~` 解析 + 包可扩展命令注册；内置 12 条核心命令（`gamemode`、`tp`、`give`、`time`、`weather`、`gamerule`、`kill`、`clear`、`summon`、`setblock`、`fill`、`seed`），全部走公开 API 与事件总线（`mc:set_gamemode`、`mc:set_weather`），零 T8 seam；每次执行发出 `chat_command [sender, raw, result]`。
- **命令栏 UI（`internal/hud/hud_chat.gd` + `public/hud/chat_base.tscn`）**：
  - `screen_id = &"chat"`，零帧回调（`_process` / `_physics_process`），订阅 `chat_command` 显示最近回执，按 `T` / `/` 打开、回车执行并关闭。

### 1.4 落沙、TNT 与实体通用环境伤害（M3-04）
- **落沙与 TNT（`internal/falling_tnt.gd` + `public/mc_entity.gd`）**：
  - 利用已有 `McEntityDef.kind` 值 `&"falling_block"` 与 `&"tnt"`（`engine-api-v0.1.md` §3.13 已预留）：
  - `falling_block` 携带 `data["block_id"]` / `data["props"]`，按 `falling_block_gravity` / `falling_block_drag` 下落，触地后若落点空气/可替换则回写方块，若落在非满块（火把等）上则转为 `mc:item` 掉落物，超 `falling_block_max_ticks` 同样掉落。
  - `tnt` 携带 `data["fuse"]`（默认 `tnt_fuse_ticks`），受重力小幅弹跳，倒计时归 0 时调用 `Mc.world.explode(global_position, tnt_power, self)` 并销毁；爆炸波及的 TNT 方块由包侧或引擎触发链式点燃（随机 10–30 刻引信）。
- **实体通用环境伤害**：
  - `mc_entity.gd::_tick_mob` 接入 `internal/environment_damage.gd` 纯函数（零 T8 seam）：岩浆点燃与扣血、着火入水清零与周期烧伤、头嵌满块窒息、虚空扣血、仙人掌与细雪冻伤（经 `fire_block_tags` / `cactus_block_tags` / `powder_snow_tags` 查方块 tag，零包静默），同时补全玩家侧火/仙人掌/细雪 tag 检测。

### 1.5 通用交互缝与移动姿态扩展（M3-05）
- **交互缝**：`mc_player.gd::_try_use` 完整链路 = 实体右键 `use_entity` → 容器开屏 `def.screen` → 方块交互 `use_block` → 物品右键 `use_item` → 放置方块；长按 `use` 蓄力计时并在松开时调用 `use_item_release(player, stack, charge_ticks)`。
- **爬梯 / 匍匐 / 滑度**：
  - 脚格或身格命中 `climbable_tags` 时进入爬梯模式（`jump` 或前移按 `climb_speed` 上升，`sneak` 悬停在梯子上，下落速度钳在 `-climb_max_fall` 且 `_fall = 0`）；
  - 头顶 1 格处有实体方块且潜行或空间高度 < 站立高度时自动进入 `&"crawl"` 姿态（切换 `player_hitbox_crawl` 与 `eye_height_crawl`）；
  - 脚下方块命中 `rule("block_slipperiness")` 时在 `player_motor.gd` 按滑度调整地面阻力与加速度（未命中方块的既有物理数值 100% 保持原样）。

### 1.6 VanillaPack M3 沙盒内容闭环（M3-02）
- 扩充 `vanilla_blocks.json` / `vanilla_items.json`：加入橡木楼梯、橡木半砖、橡木栅栏、橡木门、橡木活板门、梯子、火、仙人掌、细雪、打火石、空桶、水桶、岩浆桶，同步图集烘焙与 `bake-manifest.json`。
- `packs/vanilla/m3_behaviors.gd` 挂接全部 M3 钩子：`random_tick`（草方块蔓延/退化 + 橡树苗生长）、`neighbor_update`（沙/砾石失支转 `falling_block` 实体）、`use_block`（门/活板门开关 + 潜行跳过、打火石点 TNT）、`use_item`（空桶舀水/岩浆、水桶/岩浆桶倾倒、打火石生火）、`use_entity`（交互示例）。

## 2. 铁律检查表（每票审查必核）

1. **零注释（T9）**：`godot/{app,mc_engine,packs,tests,tools}` 与 `test/mc-engine` 零注释行/行尾注释（工具指令行除外）。
2. **零 API 扩容（T1）**：`N=28, M=180, D=56` 严格不变；`public/*.gd` 新增函数/变量全部 `_` 前缀。
3. **零新内部缝（T8）**：不新增 `Mc.<svc>._xxx`、反射 `.get/set("_x")`、参数式私有访问或别名式访问。
4. **零玩法数值硬编码（T3）**：引擎侧只用 `global_allow` 字面量（`0, 1, -1, 2, 3, 4, 6, 8, 15, 16, 20, 60, 255, 1000, 0.5, 1.0`，注意 `0.0` 不在白名单中，用 `0` 替代），其余全部经 `Rule.value` / `Rule.read`。
5. **结构约束**：`internal/` 零 `class_name`、引擎零墙钟、HUD 零 `_process/_physics_process`、GDScript 用 Tab 缩进。
6. **GUT 并发纪律**：子代理不跑 Godot；lead 审查后串行跑单套件 GUT + `npm run test:fast` + `npm run lint:gd` → 全量复验后提交。
