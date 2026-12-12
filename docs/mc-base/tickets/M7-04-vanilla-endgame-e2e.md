# M7-04 VanillaPack 下界/末地方块与终局端到端闭环（M7 收口）

## 目标
为 VanillaPack 追加下界/末地核心方块（图集独立第四波次保证既有 82 块格位零漂移），在 `vanilla_pack.gd` 挂接 `nether_terrain` / `end_terrain` 生成器与 `mc:advancements` 存档片段，并跑通 M7 端到端闭环验收。

## 契约

1. **下界/末地方块与图集追加（`bake-vanilla-blocks.mjs` / `bake-block-atlas.mjs`）**：
   - 在 `BLOCK_SUBSET` 末尾追加 8 块（总计 90 块，检查 `raw/textures/block/` 贴图存在、图集总槽数 ≤ 256，独立波次保证既有 82 块零漂移！）：
     - `netherrack`、`soul_sand`、`glowstone`（`light_emission: 15`）、`nether_bricks`、`quartz_ore`、`end_stone`、`end_portal_frame`（`hardness: -1`）、`dragon_egg`（`light_emission: 1`）。
   - 跑 `--verify`、`texture-prune`（删 0 张）、`bridge-parity`（5/5）。

2. **VanillaPack 接线（修改 `godot/packs/vanilla/vanilla_pack.gd`，纯公开 API，T2/T8 零容忍）**：
   - 在 `_setup()` 注册 `_GenNether` 与 `_GenEnd` 两个维度生成器（各自内建 `world.current_layer()` 门控，不干扰 `&"overworld"` 的 `plains` 与 `overworld` 档！）。

3. **端到端终验测试（新建 `godot/tests/unit/test_m7_endgame_e2e.gd`，零注释，`_WorldReset.reset_all(self, true)` 隔离，加入 `SHARED_USER_DIR`）**：
   - 串通完整 M7 终局链路：
     1. 8 个下界/末地方块已注册且 `glowstone` 发光 15、`end_portal_frame` 不可破；
     2. 主世界建 4×5 黑曜石框 → `PortalEngine.detect_nether_frame` 通过 → 8:1 映射切换至 `&"nether"` → 生成真实 `netherrack` + 熔岩海 + 基岩顶底；
     3. 切换至 `&"the_end"` → 生成 `end_stone` 主岛与黑曜石柱 → 驱动 `ElytraBosses` 摧毁水晶、击败末影龙开启返回传送门与龙蛋、校验鞘翅滑翔与烟花加速、校验凋灵建造与二阶段免疫箭；
     4. 驱动 `AdvancementsStats` 记统计解锁进度并通过 `Mc.save.save/load` 完整往返（连同多维度 `mc:layers` 方块隔离恢复！）；
     5. 验证 `PackResolver.resolve` 拓扑与成环拒绝。

## 不要做
- 不修改 `mc_engine/` 任何文件；不运行 Godot / GUT。

## 实测记录（2026-12-13，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 实测：`test_m7_endgame_e2e.gd` **5/5 一次全绿**、`test_m4_overworld_e2e.gd` **4/4 全绿**、`test_dimensions_portals.gd` **4/4 全绿**、`test_t4_trial_pack.gd` 全绿；`bake-vanilla-blocks --verify` / `bake-block-atlas --verify`（90 方块、216/256 槽、既有 82 块图集零漂移）/ `texture-prune`（删 0 张）/ `bridge-parity`（5/5）/ `npm run test:fast`（78/78）/ `npm run lint:gd` 全绿。

