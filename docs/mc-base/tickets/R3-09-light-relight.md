# R3-09 挖掘后新露出的面发黑：编辑后光照不补扩散

## 现象（PO 反馈）

挖方块时，新露出的方块面有时是黑的，要多挖几块才恢复。

## 复现与根因（lead 探针，2026-12-11）

探针做法：造场景 → 用「从零重算」的光照做基准 → 走玩家编辑路径（`Mc.world.edit`，`player_break` / `player_place`）→ 等调度排空 → 逐格比对天光 / 块光。

| 场景 | 结果 |
| --- | --- |
| S1 露天横向隧道（洞口天光 15） | 偏暗 0 |
| S2 露天竖井 | 偏暗 0 |
| S3 露天采坑 | 偏暗 0 |
| S4 封闭石屋内挖墙 | 偏暗 21（挖出的格天光 0，基准 9–14） |
| S5 区块边界石体内扩室 | 偏暗 14 |
| S6 屋棚下下挖 | 偏暗 6 |
| S7 屋棚下横向隧道 | 偏暗 31 |
| S8 地表加盖石板（放置） | 偏暗 10 |
| S9 发光方块照明的屋内挖墙 | 偏暗 20（块光 0，基准 12–14） |

S1–S3 正常的原因：洞口格天光恰为 15。

根因两条，都在 `mc_engine/internal/light_engine.gd`：

1. `sky_spread_step` 的传播起点（`_sky_spread_seed_col`）只收天光 15 的格。传播途中 `_sky_of(q) >= next` 会剪枝，所以亮度 1–14 的已有光不会再往外传。编辑后 `sky_recolumn` 只重算被编辑那一竖列，新挖出的格旁边如果只有 14 以下的光，就永远停在 0。挖穿到天光 15 的竖列时才被顺带修好，对应 PO 说的「多挖几块才恢复」。放置方块时同一列被压暗后，侧向的光也补不进来（S8）。
2. `block_apply`（方块光整列重算）只在发光量变化时才排（`_mark_dirty_and_queue` 的 `em_changed`）。普通方块的透明度变化不重算方块光，火把旁边挖出的格块光停在 0（S9）。

## 修复设计

1. `relight` 里 `sky_spread` 的起点补充一类：被重算竖列（`cols`）中每个非不透明格的四个侧向邻格，只要天光 ≥ 2，就按它当前的天光入桶。
2. `_sky_write` 允许「相等」：相等时不写、不计入变更，但继续向外传播。只跳过严格更亮的格。
3. `_mark_dirty_and_queue`：透明度变化时也置 `_light_block[c] = true`，让 `block_apply` 跟着重跑。

## 验收

- 回归用例进 `tests/unit/test_light_edit.gd`：屋棚下下挖、封闭屋内挖墙、发光方块旁挖墙，断言挖出的格与从零重算一致（天光、块光）。
- 既有 `test_light_engine`、`test_light_edit`、`test_streaming` 全过。
- `npm run test:fast`、`npm run lint:gd` 过；全量 `npm test` 只剩三条已登记旧红例。

## 实施结果（2026-12-11，代码代理 glm-5.3-flash，lead 复核）

- `light_engine.gd`：`sky_spread` / `sky_spread_new` 加可选 `cols`；新增 `_seed_cols`（被重算竖列的非不透明格，其四个侧向邻格天光 ≥ 2 即按当前亮度入桶，去重）；`_sky_write` 改返回 0 跳过 / 1 已写入 / 2 相等未写，相等时继续传播但不计入变更。
- `mc_world.gd`：透明度变化时也置 `_light_block[c]`，方块光跟着重算。
- 回归用例并入 `test_light_edit.gd`：屋棚下下挖、封闭石屋内挖墙、发光方块旁挖墙，修复前 3 条失败，修复后通过。既有 `test_dig_leaf` 的等待由 2 帧改为等调度排空。
- 连带修订两条旧用例的造景或等待（引擎与玩法规则未动）：
  - `test_spawning_cap::test_burn`：原先头顶只放 1×1 叶柱就期望天光 11，那是缺侧向补扩散造成的假象（1×1 叶柱下按原版规则应为 14）。改为单区块内 11×11×4 层树冠，先断言天光 < 12，再断言不烧、不扣血。
  - `test_play_scene::test_play_scene_smoke_six`：光照任务变重后，旧的一帧等待内输入放置与兜底放置重复触发；改为挖完等调度排空、每次放置后等 2 tick。
- 门禁：`test:fast` 78/78、`lint:gd` 零问题；全量 GUT 失败项为 `test_inventory_rules::test_drop_one`、`test_item_entity::test_gravity_and_friction`（已登记旧红例）、`test_day_one_loop::test_10_drown`（已记录的瞬时现象）、`test_passive_farm::test_panic_hurt`（牛受惊 40 tick 位移 5.82 < 6，与光照无关的时序边缘，单独复跑未再现，未改断言）。文档术语检查在本分支为存量红，命中的均为此前已提交文档。

## 已知限制（未修）

放置方块跨区块边界时，两侧的光照任务有先后：先跑的一侧会从另一侧尚未压暗的边界旧值补光，使本侧边界附近偏亮（偏亮方向保守，只影响放置、不影响挖掘）。根治方向是同一批多区块合并重算，待 PO 决定是否排期。
