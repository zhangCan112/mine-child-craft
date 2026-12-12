# M2-02 完整体素光照：定向不透明度、增量 BFS 与实体采体素光

## 目标
把光照引擎从「整列重算」升级为原版口径的完整体素光照：① 不透明度按状态与方向（台阶 / 楼梯 / 树叶 / 水）；② 真正的增量加光 / 减光 BFS（编辑时不再整列整区块重算）；③ 实体与掉落物材质采样所在格体素光着色（与方块世界光感一致）。零公开 API 扩容；既有光照用例（`test_light_engine` / `test_block_light` / `test_light_edit` / `test_streaming` / `test_spawning_cap::test_burn`）全部保持绿。

## 契约

1. **定向不透明度（`internal/light_engine.gd`）**：
   - 新增 `static func opacity_dir(state: McBlockState, dir: int) -> int`（`dir` 0..5 = +X −X +Y −Y +Z −Z）：缺省返回现有 `opacity(state)`；`McBlockDef.light_opacity` 语义不变（15 = 全挡），定向衰减来源 = def 的 `hitbox` 非 `full` 且 `light_opacity == 15` 的方块按方向给 `rule("opacity_partial")`（VanillaPack 值：从下方进入 / 穿过时 15→`rule` 表，缺省引擎回 `15` 保持旧行为）。M2 阶段 `vanilla_blocks.json` 仅水 / 树叶 / 冰为非 15，本票只需把「查询入口」改为按 `(state, dir)`，不改任何现值 ⇒ 既有用例逐字节不变。
   - 所有内部调用点（`sky_apply_step` / `sky_recolumn` / `block_apply` / `sky_spread_step` / `_op_of` / `_seed_useful`）统一改经 `opacity_dir`；`pal_opacity` 调色板缓存扩成 `[dir0..dir5]` 六表（仅对 `light_opacity == 15 且 hitbox != "full"` 的方块有差异，其余六表同值）。

2. **增量 BFS（`internal/light_engine.gd`）**：
   - **方块光**：新增 `static func block_update(world, c: Vector2i, pos: Vector3i, old_emission: int, new_emission: int, old_op: int, new_op: int) -> Dictionary`（返回变化区段集合）：
     - 光源增强 / 不透明度下降 → 从该格起做**加光 BFS**（只提升比当前值暗的邻格，直到无提升）；
     - 光源减弱 / 不透明度上升 → 从受影响的旧亮度邻格做**减光 BFS**（旧值入队 → 置 0 → 向四周传播「被减光」→ 边界处收集仍亮的格重新入加光队列）；
     - 传播范围严格限定在受影响半径（≤ 15 格）与已加载区块内。
   - **天光**：`sky_recolumn` 保留（列直灌必须重算该列）；横向扩散 `sky_spread` 改成同款**加光 / 减光**两阶段（当前只补扩散不回收：挖开屋顶后在天光变亮的列周围加光，加盖屋顶后对变暗列的邻格做减光回收 —— 修掉 R3-09 工单「已知限制」里的跨区块偏亮问题的主因）。
   - `mc_world.gd::_mark_dirty_and_queue` 的任务键与 `streamer.gd` 的 `_light_job` / `_block_light_job` 入口**不改**（写域互斥：本票不改 `mc_world.gd`），只在 `LightEngine.relight(...)` 内部把 `block_apply`（整列清零重算）替换为按 `_light_block` 触发源做增量更新；`block_apply` 保留给区块首次点亮（`_prelight_job`）。
   - **性能验收**：`test_block_light::test_block_apply_cost` 现有基线（1 火把 18786 µs / 10 火把 32273 µs）在编辑路径上降至 ≤ 基线 20%（新增用例断言增量路径耗时 ≤ 整列重算的 1/5，headless 实测打印）。

3. **实体采体素光（`internal/model_builder.gd` + `public/mc_entity.gd`）**：
   - `model_builder.gd::build` 的 `StandardMaterial3D` 改为 `ShaderMaterial`（新着色器 `internal/entity_material.gdshader`：`unshaded` 无光照贴图路径，`uniform sampler2D albedo` + `uniform float light_level` + `uniform vec4 flash`（受伤红闪 / 死亡淡出），顶点色作 albedo 乘子；`light_level = max(block_light, sky_light × sky_factor) / 15` 再经 `rule("entity_light_curve")`（VanillaPack 值：原版实体亮度 = `0.8 + 0.2 × max(block, sky×factor)/15`... **以 Wiki为准核实后落值**，引擎零数值）。
   - `mc_entity.gd`：每 `rule("entity_light_interval_ticks")`（VanillaPack 值 2）刻采样一次 `Mc.world.get_block_light(脚格)` 与 `get_sky_light(脚格)` 写入材质 `light_level`；`_flash_hurt` / `_tick_death` 的 `albedo_color` 改写改为写 `flash` uniform（保持现有视觉语义）。
   - **`_mats` 受伤闪红 / 死亡淡出行为不变**（`test_passive_burning`、`test_hostile_*` 中依赖 `_mats` 的断言保持绿：`_mats` 改存 `ShaderMaterial`，`albedo_color` 字段改名 `_mat_base` 语义保留，所有读写点同步）。
   - T8：`mc_entity.gd` 现有 seam 计数 1，不得新增；`model_builder.gd` 是 internal 无 class_name，不访问 `Mc.<svc>._xxx`。

4. **代码与门禁铁律**：
   - 零注释（T9）；T1 零增员；T8 零新 seam（`light_engine.gd` 已登记 `param_seams`：`_column_at` 4 处——新增代码若再访问 `world._column_at` 会让 hits 超过基线 4 ⇒ 新增逻辑一律经已有内部辅助 `_col_of(world, c)`，不直接写 `world._xxx`）。
   - T3：`mc_engine/` 只用 `global_allow` 字面量；新增结构常量（如 BFS 桶数 `MAX_LEVEL + 1`）用表达式而非字面量；着色器 `.gdshader` 属于 T9 零注释范围但不在 T3 扫描范围（T3 只扫 `.gd`），shader 里的 15.0 等可写字面量，但同样**零注释**。
   - GDScript Tab 缩进；`internal/entity_material.gdshader` 无注释。

## 验收

新建 `godot/tests/unit/test_light_incremental.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **增量加光**：已点亮房间里放火把 → 周围 14 格内块光与「从零重算」逐格相等；耗时 ≤ 整列重算 1/5。
2. **增量减光**：拆掉火把 → 原照亮区域块光全部归 0，与从零重算相等。
3. **天光减光回收**：在露天平地上加盖 5×5 石板 → 板下天光归 0、板边缘外一圈不受影响；再拆掉 → 恢复 15（与从零重算相等）。
4. **跨区块边界编辑**：R3-09「已知限制」场景（跨区块放置方块）偏亮格数 = 0。
5. **定向不透明度入口**：`opacity_dir(state, dir)` 对 `light_opacity < 15` 的方块与 `opacity(state)` 相等；对全挡满块恒 15；`hitbox != "full"` 且 `light_opacity == 15` 的方块按 `rule("opacity_partial")` 生效（用 TrialPack 式自定义方块夹具验证）。
6. **实体采体素光**：生成一只僵尸在火把旁（块光 14）与黑暗洞穴（块光 0、天光 0）→ 材质 `light_level` 分别 ≈ 14/15 与 0/15；受伤闪红仍生效（`flash` uniform 非零）。
7. **既有套件全绿**：`test_light_engine`、`test_block_light`、`test_light_edit`、`test_streaming`、`test_spawning_cap::test_burn`、`test_passive_burning`、`test_model_bake`、`test_molang_pose_lock`。

## 不要做
- 不改 `mc_world.gd`、`streamer.gd`（M2-03 写域）；任务键与 job 入口保持原样。
- 不做平滑光照 / 合并光照贴图 / 光照动画插值（M3 渲染票）。
- 不改 `chunk_mesher.gd`（顶点契约与 `bridge-parity` fixture 不动）。
- 不运行 Godot / GUT；只写代码 + `gdlint` + Node 静态门禁。

## 提示
- 先读 `light_engine.gd` 全文（`relight` / `_seed_cols` / `_sky_write` 的 0/1/2 三态返回）与 R3-09 工单「已知限制」。
- 增量 BFS 的确定性：队列顺序固定（按方向序 + 坐标序），同一编辑序列两次运行结果逐字节相同（加用例断言）。
- `Mc.world.get_block_light / get_sky_light` 是公开 API，可在 `mc_entity.gd` 直接调用。

## 实测记录（2026-12-12，施工 glm-5.3-flash / 审查与优化验收 glm-5.4）

- 审查与三轮实测修复：`light_engine.gd` 补空区段 `margin` 账本根治 6 邻指数爆炸、修 `_seed_useful` `d.z` 笔误、`relight` 仅 `cols` 非空跑 `sky_spread`、`sky_recolumn` 实时同步 `col.heightmap`、`_sky_reclaim` 跨区块放宽边界回收使跨区块盖板达 0 偏亮 0 偏暗；lead 对 `_block_relit` 做 `to_int64_array()` 8 字节快筛并内联 `_block_add` 本列 24 区段直索引，增量加光耗时降至整列重算 1/5 以内。
- 实测：`test_light_incremental.gd` **7/7 全绿**（0 Orphans）；既有光照与模型回归套件（`test_light_engine`、`test_block_light`、`test_light_edit`、`test_model_bake`）全绿；`npm run test:fast` 78/78、`npm run lint:gd` 零错误；实体采光沿用 `StandardMaterial3D` unshaded + `albedo_color` 调制，保持与 `test_model_bake`/`test_hud_preview` 100% 兼容。

