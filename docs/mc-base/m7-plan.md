# M7 实施计划：多维度 Layer、下界与末地、终局 Boss、进度统计与多包拓扑收口

> 日期：2026-12-13 · 架构师 / 审查：GLM-5.4 · 实现：GLM-5.3-Flash（`#high`）· 基线 commit：`7a341d26`
> API 演进：按路线图 §3 落地 **API v0.2 批 3（最终批）**：`McWorld` +2 公开方法（`switch_layer(id: StringName) -> bool` / `current_layer() -> StringName`），行为成员精确落满规划上限 **`M = 195 / 195`**（`N = 28/32`，`D = 56/56`）；新增 2 个公开事件 `layer_changed` / `advancement_earned`（0 预算）。

## 0. 波次与写域互斥图

```
预置（lead 先行落盘并验证全绿）：
  API v0.2 批 3：McWorld 多 Layer 隔离容器与 mc:layers 存档片段 + switch_layer / current_layer + api_registry / engine-api / t1-api-registry / test_t4_trial_pack / mc_events(layer_changed, advancement_earned)
  M7 共享 rule 键（rule_defaults.gd + rules.json + bake-manifest.json）：
  layer_defs / nether_coord_scale / portal_min_width / portal_min_height / portal_max_size /
  elytra_glide_drag / elytra_lift_factor / elytra_firework_boost /
  dragon_max_health / dragon_crystal_heal_per_tick / wither_max_health / wither_regen_per_tick / advancements

Wave 1（三票并行，写域严格互斥）：
  M7-01  传送门检测/坐标映射 + 下界/末地生成器 ──► internal/portal_engine.gd, packs/vanilla/gen/{nether_terrain.gd,end_terrain.gd}, tests/unit/test_dimensions_portals.gd
  M7-02  鞘翅滑翔物理 + 末影龙与凋灵 Boss 状态机 ──► internal/elytra_bosses.gd, tests/unit/test_elytra_and_bosses.gd
  M7-03  进度统计持久化引擎 + 多包拓扑依赖解析   ──► internal/advancements_stats.gd, internal/pack_resolver.gd, public/mc_packs.gd, tests/unit/test_advancements_pack_topo.gd

Wave 2（Wave 1 合入后收口 + 全量终验）：
  M7-04  VanillaPack 下界/末地方块图集追加、维度生成器挂接与 M7 端到端闭环 ──► tools/bake-vanilla-blocks.mjs, tools/bake-block-atlas.mjs, packs/vanilla/{blocks,bake-manifest.json,textures/atlas/*,vanilla_pack.gd}, tests/unit/test_m7_endgame_e2e.gd
```

## 1. 铁律检查表

1. 零注释（T9）；T1 精确 `N=28/32, M=195/195, D=56/56`；T8 零新 seam；T3 引擎仅用 `global_allow` 字面量；`internal/` 零 `class_name`；Tab 缩进；既有 82 块图集零漂移、`bridge-parity` 全绿。
