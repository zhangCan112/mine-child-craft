# M5-01 装备战斗进阶（41 格护甲减伤/耐久、盾牌格挡、弓箭蓄力与剑横扫）

## 目标
基于预置的 41 格玩家库存（`36..39` 靴/腿/胸/头、`40` 副手），实装完整的 Java 1.21.4 战斗装备机制：护甲点数 + 韧性减伤公式与受击扣甲耐久、副手/主手盾牌前向扇区格挡、弓箭长按蓄力发射（消费箭矢、按蓄力缩放初速与伤害）、剑满充横扫范围伤。

## 契约

1. **装备战斗纯函数模块（新建 `godot/mc_engine/internal/equipment_combat.gd`，无 `class_name`，零 T8 seam）**：
   - `static func armor_stats(inv: McInventory) -> Dictionary`：扫描槽 `36..39`，从 `Rule.value(&"armor_values")` 累加 `{"defense": float, "toughness": float, "epf": int}`（支持 `stack.data["enchants"]["protection"]` 附魔减伤 EPF，零包全 0）。
   - `static func reduce_damage(amount: float, defense: float, toughness: float, epf: int, kind: StringName) -> float`：
     - 对绕甲伤害（`&"void"`、`&"starvation"`、`&"drowning"`、`&"in_wall"`、`&"magic"`）返回原值；
     - 其余套用 Java 1.21.4 原版护甲公式：`eff = clampf(defense - amount / (2.0 + toughness / 4.0), defense / 5.0, 20.0)`（用白名单数 `4` / `2` / `20`，`defense / 5` 写成 `defense * 0.2`？注意 T3 `0.2` 不在白名单！写成 `defense / float(4 + 1)`！），`after_armor = amount * (1.0 - eff / float(20 + 4 + 1))`（即 `1 - eff / 25`！）；再叠保护附魔 `epf_cap = mini(epf, 20)`，`after_armor * (1.0 - float(epf_cap) / float(20 + 4 + 1))`。
   - `static func is_shield_blocking(look_dir: Vector3, attacker_pos: Vector3, defender_pos: Vector3, blocking: bool) -> bool`：仅当 `blocking` 为真且攻击来向与视线夹角 ≤ `rule("shield_block_arc_deg")`（默认 90° 即点积 ≥ 0）返回 `true`。
   - `static func bow_power(charge_ticks: int) -> float`：读 `draw := float(Rule.value(&"bow_draw_ticks"))`（零包 0 返回 0），`f = clampf(float(charge_ticks) / draw, 0, 1.0)`，`minf((f * f + f * 2) / 3, 1.0)`（Java 1.21.4 标准弓蓄力曲线！）。
   - `static func sweep_targets(attacker: Node3D, primary: Node3D, radius: float) -> Array`：经公开 `Mc.entities.overlap` 筛选主目标周围 `radius` 内除攻击者与主目标外的存活生物。

2. **`godot/mc_engine/internal/combat.gd` 与 `godot/mc_engine/public/mc_player.gd` 接入**：
   - `mc_player.gd::damage(amount, source)`：
     - 若玩家正持盾格挡（主手或副手槽 `40` 为含 `shield` tag 物品且按住 `use` 或 `_shield_blocking`）且来向在前向扇区且伤害类型可格挡 → 抵消伤害、扣盾牌耐久并返回 `false`；
     - 否则应用 `_EquipCombat.reduce_damage` 折减（含护甲 + 保护附魔 + 抗性提升效果），并按受击扣减槽 `36..39` 护甲耐久（`maxi(1, int(amount / 4))`，达 `durability` 即碎发 `item_broke`）。
   - `mc_player.gd::attack()`：
     - 当主手为剑（`tool.type == "sword"`）且满充（`mult > crit_charge_mult`）且非暴击非疾跑在地面且 `sweep_radius > 0` 时，对 `_EquipCombat.sweep_targets` 造成 `1.0 + base * sweep_damage_ratio` 横扫伤害与轻量击退；
     - 支持 `sharpness` 附魔加伤（从 `stack.data["enchants"]["sharpness"]` 读等级，+`0.5 * lvl + 0.5`）。
   - 弓箭蓄力发射 helper `_fire_bow(charge_ticks: int) -> McEntity`：在 `_charge_tick()` 释放时若 `use_item_release` 钩子未消费且主手持弓（`tool.type == "bow"`）且有箭（或 creative）→ 按 `bow_power` 生成投射物并 `launch`（消耗 1 支箭，creative 不耗）。

3. **代码与门禁铁律**：
   - 零注释（T9）、T1 严格保持 `McPlayer` 公开成员数 29 不增、T8 零新 seam、T3 引擎仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_equipment_combat.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **41 格与 `add` 不侵占装备格**：`p.inventory.size == 41`，填满 0–35 后 `add` 返回剩余不写入 36–40；可直接 `set_slot(36..40, ...)` 穿戴护甲与副手。
2. **护甲公式与扣耐久**：穿满铁/钻甲受物理攻击伤害按 Java 公式精确折减且护甲耐久递增；虚空/窒息伤害绕过护甲；零包 `armor_values == {}` 零减伤。
3. **盾牌前向格挡**：副手持盾且面对攻击者格挡 → 伤害为 0 且盾牌耐久 +1；背后受击无法格挡正常掉血。
4. **剑横扫与锋利附魔**：两只相邻僵尸前用满充剑攻击一只 → 主目标受全额伤、邻近第二只受横扫伤；带 `sharpness: 3` 附魔的剑伤害高于白板剑。
5. **弓蓄力曲线**：`bow_power(0) == 0`、`bow_power(10) ≈ 0.583`、`bow_power(20) == 1.0`。

## 不要做
- 不修改 `mc_entity.gd`、`status_effects.gd`、`mc_world.gd`、`packs/vanilla/*`。
- 不运行 Godot / GUT；只写代码 + `gdlint`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查修复：`mc_player.gd::_charge_tick()` 中 `use_item_release` 钩子可能返回 `void(null)`，改用 `res is bool and bool(res)` 防 Godot `bool(null)` 构造报错（`test_use_climb_crawl_slip` 恢复 10/10 全绿）；`test_equipment_combat.gd:184` 修正未举盾 `p.damage` 返回 `true` 断言。
- 实测：`test_equipment_combat.gd` **11/11 全绿**、`test_combat.gd` / `test_use_climb_crawl_slip.gd` / `test_env_damage.gd` 全绿；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

