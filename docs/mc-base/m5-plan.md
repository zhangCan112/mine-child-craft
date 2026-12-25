# M5 实施计划：完整生存面（装备战斗、状态效果与酿造、附魔铁砧砂轮、农耕床睡眠、骑乘繁殖、村民袭击与容器操作）

> 日期：2026-12-12 · 架构师 / 审查：GLM-5.4 · 实现：GLM-5.3-Flash（`#high`）· 基线 commit：`ca95a55e`
> API 演进：按路线图 §3 落地 **API v0.2 批 2**（+11 公开行为成员，`M: 182 → 193 / 195`，`N = 28/32`，`D = 56/56`，精准预留 2 槽给 M7 多维度 `switch_layer` / `current_layer`）：
> - `McWorld` +2：`get_block_data(pos: Vector3i) -> Dictionary` / `set_block_data(pos: Vector3i, data: Dictionary) -> void`（20 → 22）
> - `McPlayer` +6：`add_effect` / `remove_effect` / `get_effects` + `mount` / `dismount` / `vehicle`（23 → 29）
> - `McEntity` +3：`add_effect` / `remove_effect` / `get_effects`（20 → 23）
> - 新增事件 `player_slept` `[player: McPlayer, bed_pos: Vector3i]`（0 预算）；玩家 `inventory` 扩展为 41 格（0–8 快捷栏、9–35 主格、36–39 盔甲靴/腿/胸/头、40 副手，`add()` 只填充 0–35 主区并兼容旧 36 格存档）。

## 0. 波次与写域互斥图

```
预置（lead 先行落盘并验证全绿）：
  API v0.2 批 2：mc_world / mc_player / mc_entity / mc_inventory / status_effects 占位 + api_registry / engine-api / t1-api-registry / test_t4_trial_pack / mc_events(player_slept)
  M5 共享 rule 键：armor_values / shield_block_arc_deg / sweep_radius / sweep_damage_ratio / bow_draw_ticks / bow_max_speed / bow_max_damage / status_effects / brewing_recipes / enchant_defs / enchant_cost_base / anvil_rename_cost / anvil_max_cost / crop_growth_chance / bed_sleep_night_start / vehicle_boat_speed / vehicle_horse_speed / breed_cooldown_ticks / breed_love_ticks / villager_trades / raid_waves

Wave 1（三票并行，写域严格互斥）：
  M5-01  装备战斗进阶（41 格护甲/副手减伤与耐久、盾牌格挡、弓箭蓄力、横扫） ──► internal/equipment_combat.gd, internal/combat.gd, public/mc_player.gd, tests/unit/test_equipment_combat.gd
  M5-02  状态效果引擎（16+ 效果周期结算与属性修正）与酿造台机制               ──► internal/status_effects.gd, internal/brewing_engine.gd, public/mc_entity.gd, tests/unit/test_status_effects_brewing.gd
  M5-03  附魔系统、铁砧（修复/合并/重命名）与砂轮（祛魔返经验）                ──► internal/enchant_engine.gd, internal/anvil_grindstone.gd, tests/unit/test_enchant_anvil_grindstone.gd

Wave 2（Wave 1 合入并通过验收后并行，写域严格互斥）：
  M5-04  非库存方块数据应用、农耕系统（耕地/作物/骨粉）与床睡眠个人重生点     ──► internal/farming_bed.gd, tests/unit/test_farming_bed_block_data.gd
  M5-05  载具骑乘（船/马驾驶与上下车）与动物繁殖驯服跟随坐下                  ──► internal/mount_breed.gd, tests/unit/test_mount_breed_tame.gd
  M5-06  村民交易/铁傀儡/袭击波次、容器 Shift/分堆操作与 VanillaPack M5 集成  ──► internal/villager_raid.gd, internal/container_ops.gd, packs/vanilla/m5_survival.gd, packs/vanilla/vanilla_pack.gd, tests/unit/test_villager_raid_m5_e2e.gd
```

## 1. 铁律检查表

1. 零注释（T9）；T1 精确 `M = 193 / 195`（Wave 1/2 不再增公开成员）；T8 零新 seam；T3 引擎仅用 `global_allow` 字面量；`internal/` 零 `class_name`；Tab 缩进；零墙钟；HUD 零帧回调。
