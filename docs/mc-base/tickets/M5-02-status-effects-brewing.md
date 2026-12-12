# M5-02 状态效果引擎（16+ 原版效果）与酿造台机制

## 目标
实装完整的状态效果引擎（驱动 `McPlayer` 与 `McEntity` 的 `add_effect` / `remove_effect` / `get_effects`）与原版酿造台炼药机制（燃料烈焰粉 + 材料 + 水瓶/粗制药水 → 效果药水、红石延长、萤石强化、火药转喷溅）。

## 契约

1. **状态效果引擎（填充 `godot/mc_engine/internal/status_effects.gd`，无 `class_name`，零 T8 seam）**：
   - 数据结构：宿主维护私有字典 `effects: Dictionary`（`id: StringName -> {"id": id, "duration": int, "amplifier": int}`）。
   - `static func add(store: Dictionary, id: StringName, duration: int, amplifier: int = 0) -> void`：同效果取更高 `amplifier` 或更长 `duration`；`duration <= 0` 移除。
   - `static func remove(store: Dictionary, id: StringName) -> void` / `static func clear(store: Dictionary) -> void` / `static func list(store: Dictionary) -> Array[Dictionary]` / `static func level_of(store: Dictionary, id: StringName) -> int`（无返回 `0`，有返回 `amplifier + 1`）。
   - `static func tick_host(store: Dictionary, host: Node, tick_n: int, is_player: bool) -> Dictionary`：
     - 读 `Rule.value(&"status_effects")`（零包 `{}` 静默不产副作用，仅递减 `duration` 并在归 0 时移除）；
     - 完整支持 16+ 原版效果周期结算与修饰计算（修饰结果返回 `{"speed_mult": float, "damage_mult": float, "damage_add": float, "damage_taken_mult": float, "mining_mult": float, "jump_add": float, "fire_immune": bool, "water_breathing": bool, "slow_fall": bool}`）：
       1. `speed`（移速 +20%×级）· 2. `slowness`（−15%×级）· 3. `haste`（挖掘 +20%×级）· 4. `mining_fatigue`（挖掘减速）· 5. `strength`（近战 +3×级）· 6. `weakness`（近战 −4×级）· 7. `instant_health`（立即回血）· 8. `instant_damage`（立即扣血）· 9. `jump_boost`（跳跃初速加成）· 10. `regeneration`（周期回血）· 11. `resistance`（减伤 20%×级，封顶 80%）· 12. `fire_resistance`（免疫火/岩浆）· 13. `water_breathing`（水下不耗氧）· 14. `invisibility`（标记隐身）· 15. `night_vision`（标记夜视）· 16. `poison`（周期扣血至最低 1 HP 不致命）· 17. `wither`（周期扣血可致命）· 18. `hunger`（加快疲劳）· 19. `slow_falling`（缓降免坠落伤）· 20. `absorption`（护盾吸收）。
     - 周期伤害/回血走公开 `host.damage(...)` / `host.heal(...)`（零 T8 seam！）。

2. **生物侧接入（修改 `godot/mc_engine/public/mc_entity.gd`）**：
   - 预置已给 `McEntity` 加上 `add_effect` / `remove_effect` / `get_effects` 与 `_effects: Dictionary`；本票在 `_tick_mob()` 中调用 `_StatusEffects.tick_host(_effects, self, Mc.clock.tick_count, false)`，并将 `speed_mult` / `fire_immune` / `slow_fall` 修饰接入 `_speed_mult()` 与 `_env_tick_mob()`（`fire_resistance` 免疫岩浆与火伤！）。

3. **酿造台机制（新建 `godot/mc_engine/internal/brewing_engine.gd`，无 `class_name`，零 T8 seam）**：
   - 纯函数 + 容器推进器，5 格 `McInventory` 契约：`0..2` 三个药水瓶槽、`3` 材料槽、`4` 燃料槽（烈焰粉提供 20 次充能）；
   - `static func can_brew(inv: McInventory) -> bool`：查 `Rule.value(&"brewing_recipes")`（列表 `[{"base": id/potion, "ingredient": id, "result": potion_id}]`），检查材料槽非空且 0..2 中至少一瓶匹配配方；
   - `static func step(inv: McInventory, state: Dictionary) -> Dictionary`：燃料不足时消耗 1 燃料充能 20；有配方且有充能时推进 `brew_ticks`（默认 `rule("brew_ticks")` 原版 400）；走满时消耗 1 材料与 1 点燃料，把 0..2 中所有匹配瓶替换为产物（写入 `stack.data["potion"]` / `stack.data["effects"]`）。

4. **代码与门禁铁律**：
   - 零注释（T9）、T1 严格保持 `McEntity` 公开成员数 23 不增、T8 零新 seam、T3 引擎仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_status_effects_brewing.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **效果叠加与过期**：`add_effect(&"minecraft:speed", 5, 0)` → 升级 `amplifier = 1` 覆盖低级 → 推进 6 刻后自动过期清空；`remove_effect` 即时清除。
2. **周期效果与免疫**：`regeneration` 周期回血；`poison` 扣血且停在 1.0 HP 不致死；`wither` 扣血可致死；`fire_resistance` 站在岩浆中不掉血；`speed` / `slowness` / `strength` / `resistance` 修饰值正确；零包静默不扣血。
3. **酿造台全链路**：5 格容器放入 3 瓶 `water` + 地狱疣 + 燃料 → `can_brew` 真 → 推进 `brew_ticks` 消耗 1 材料与 1 点燃料，3 瓶全转 `awkward`；再加糖酿成 `swiftness`；再加红石延长时长、加萤石升等级。

## 不要做
- 不修改 `mc_player.gd`、`mc_world.gd`、`combat.gd`、`packs/vanilla/*`。
- 不运行 Godot / GUT；只写代码 + `gdlint`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查修正：`test_status_effects_brewing.gd` 补齐 `autofree` 变量显式类型标注、改 `add_child_autofree` 入树测实体并设 2 份烈焰粉验证未二次点火。
- 实测：`test_status_effects_brewing.gd` **16/16 全绿**、`test_falling_tnt_entity_env.gd` 全绿；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

