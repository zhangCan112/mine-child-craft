# M5-03 附魔系统、铁砧（修复/合并/重命名）与砂轮（祛魔返经验）

## 目标
基于零公开 API 扩容的 `McStack.data["enchants"]` 契约，实装三套原版装备成长机制：① 附魔台算法（书架加成 0–15、三档等级成本、互斥检查、确定性掷附魔）；② 铁砧（同类物品修复、附魔书/双件附魔合并、重命名与累积惩罚 `prior_work_cost`）；③ 砂轮（双件耐久合并 + 祛魔返还 XP）。

## 契约

1. **附魔引擎（新建 `godot/mc_engine/internal/enchant_engine.gd`，无 `class_name`，零 T8 seam）**：
   - 附魔存储格式：`stack.data["enchants"] = {"sharpness": 3, "unbreaking": 2}`（全部规则表来自 `Rule.value(&"enchant_defs")`：每项含 `max_level`、`weight`、`applies_to`（工具/武器/护甲/弓类别数组）、`conflicts`（互斥列表））。
   - `static func level_of(stack: McStack, ench: StringName) -> int`
   - `static func can_apply(stack: McStack, ench: StringName) -> bool`：检查物品类别匹配且不与已有附魔互斥（如 `silk_touch` ↔ `fortune`、`sharpness` ↔ `smite`、`mending` ↔ `infinity`）。
   - `static func offers(stack: McStack, bookshelves: int, seed_v: int) -> Array[Dictionary]`：返回 3 档（低/中/高）附魔预览 `[{"cost": int, "lapis": int, "enchants": Dictionary}]`，书架数钳 `0..15`，高书架提供更高等级与多附魔（零包 `enchant_defs == {}` 返回空）。
   - `static func apply_offer(player: McPlayer, stack: McStack, offer: Dictionary) -> McStack`：检查玩家 `xp_level >= cost`（扣除 `lapis` 档级经验），返回带 `data["enchants"]` 的新 `McStack`。
   - `static func should_consume_durability(stack: McStack, rng: RandomNumberGenerator) -> bool`：`unbreaking` 等级 `L` 时消耗耐久概率 `1 / (L + 1)`。

2. **铁砧与砂轮引擎（新建 `godot/mc_engine/internal/anvil_grindstone.gd`，无 `class_name`，零 T8 seam）**：
   - `static func anvil_preview(left: McStack, right: McStack, new_name: String = "") -> Dictionary`：
     - 支持 4 种操作：① 仅重命名（写入 `data["custom_name"]`，成本 `anvil_rename_cost`）；② 同类装备修复合并耐久（+12% 额外耐久上限）；③ 附魔书（`right.data.has("stored_enchants")`）或同类带魔装备合并（同级升一级至 `max_level`，高者赢，互斥忽略）；④ 组合以上操作并累计 `prior_work_cost`（`2^n - 1`），超过 `rule("anvil_max_cost")`（原版 40）标记 `"too_expensive": true`。
     - 返回 `{"ok": bool, "result": McStack, "cost": int, "too_expensive": bool}`。
   - `static func anvil_apply(player: McPlayer, left: McStack, right: McStack, new_name: String = "") -> Dictionary`：校验 `player.xp_level >= cost` 并扣级返回结果栈。
   - `static func grindstone_preview(a: McStack, b: McStack) -> Dictionary`：
     - 单件带魔物品 → 移除全部非诅咒附魔并按附魔等级之和计算返还 `xp_reward: int`；
     - 两件同类带耐久物品 → 合并剩余耐久（+5% 上限）并清除非诅咒附魔、返还 XP。
     - 返回 `{"ok": bool, "result": McStack, "xp": int}`。

3. **代码与门禁铁律**：
   - 零注释（T9）、T1 零公开成员增员、T8 零新 seam、T3 引擎仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_enchant_anvil_grindstone.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **附魔台 3 档与互斥**：15 个书架提供高于 0 书架的附魔成本与等级；`can_apply` 拒绝 `silk_touch` + `fortune` 与 `sharpness` + `smite` 互斥组合；`apply_offer` 正确扣级并写入 `data["enchants"]`；`unbreaking 3` 下耐久消耗率显著低于白板。
2. **铁砧合并/修复/重命名/超限**：两把 `sharpness 2` 合并出 `sharpness 3` 并合并耐久；重命名写 `custom_name`；附魔书转移附魔到目标武器；成本超 `anvil_max_cost` 返回 `too_expensive = true`。
3. **砂轮祛魔与耐久合并**：带附魔受损武器经砂轮清除附魔并返还 `xp > 0`；两件同类受损工具合并恢复耐久。
4. **零包静默**：零包下 `offers` 返回 `[]`，不报错。

## 不要做
- 不修改 `mc_player.gd`、`mc_entity.gd`、`mc_world.gd`、`packs/vanilla/*`。
- 不运行 Godot / GUT；只写代码 + `gdlint`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查修正：`test_enchant_anvil_grindstone.gd:217/223` 对齐无损伤同附魔剑升级成本 3 级口径（`cost_levels == 3`）。
- 实测：`test_enchant_anvil_grindstone.gd` **11/11 全绿**；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

