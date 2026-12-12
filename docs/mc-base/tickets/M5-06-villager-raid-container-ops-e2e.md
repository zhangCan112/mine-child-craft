# M5-06 村民交易、铁傀儡守护与袭击波次、容器操作与 VanillaPack M5 集成

## 目标
补齐 M5 最后一块拼图并完成 VanillaPack 端到端集成：① 村民职业与交易引擎（补货、经验升级、价格折扣）；② 村庄袭击波次调度器与铁傀儡守护判定；③ 容器通用操作（Shift 快速转移、左/右拖拽均分与半取、Shift 批量合成）；④ `packs/vanilla/m5_survival.gd` 将 M5 全部新机制接到 VanillaPack（`use_entity` 喂食/驯服/坐下/上车/交易、`use_block` 床睡眠与音符盒调音、`random_tick` 作物生长）并跑通端到端验收。

## 契约

1. **村民交易与袭击波次（新建 `godot/mc_engine/internal/villager_raid.gd`，无 `class_name`，零 T8 seam）**：
   - `static func trades_for(profession: StringName, level: int) -> Array[Dictionary]`：从 `Rule.value(&"villager_trades")` 取出对应职业与等级的交易列表（每项 `{"buy": [id, count], "sell": [id, count], "max_uses": int, "xp": int}`）。
   - `static func execute_trade(player: McPlayer, villager: McEntity, trade_idx: int) -> Dictionary`：
     - 校验背包有足够 `buy` 物品、未超 `max_uses`（按 `villager.data["trade_uses"]` 记录）、背包有空位放 `sell` → 扣 `buy`、发 `sell`、递增 `uses` 与 `villager.data["trade_xp"]`（达阈值升级解锁更高档交易）；支持 `hero_of_the_village` 状态效果折扣。
   - `static func restock(villager: McEntity) -> void`：清空 `trade_uses`。
   - **袭击状态机**：`static func start_raid(center: Vector3i, bad_omen_level: int) -> Dictionary`、`static func step_raid(raid: Dictionary) -> Dictionary`：按 `Rule.value(&"raid_waves")` 逐波生成敌对劫掠群，全波清空标记 `victory = true` 并给参与者授 `hero_of_the_village` 效果；村庄被毁标记 `defeat = true`。

2. **容器通用操作（新建 `godot/mc_engine/internal/container_ops.gd`，无 `class_name`，零 T8 seam）**：
   - `static func shift_transfer(src: McInventory, slot: int, dst: McInventory) -> int`：把 `src[slot]` 尽量叠入 `dst`（返回转移数量并写回余量）。
   - `static func split_half(inv: McInventory, slot: int) -> McStack`：右键拿走半堆（向上取整 `ceil(count / 2)`，槽中留 `floor(count / 2)`）。
   - `static func drag_distribute(cursor: McStack, inv: McInventory, target_slots: Array[int], right_click: bool = false) -> McStack`：左键把 `cursor` 均分到各目标格、右键每格放 1，返回剩余 `cursor` 栈。
   - `static func shift_craft_all(grid: Array[McStack], width: int, target: McInventory) -> int`：循环匹配 `Mc.recipes.match(grid, width)` 批量合成并放入 `target`，返回合成总次数。

3. **VanillaPack M5 集成（新建 `godot/packs/vanilla/m5_survival.gd`，修改 `godot/packs/vanilla/vanilla_pack.gd`）**：
   - 纯公开 API（T2 / T8 对 `packs/` 零容忍！严禁引用 `internal/` 或 `._xxx`）：
   - 在 `vanilla_pack.gd::_setup()` 注册 `use_entity` 钩子（挂载 `m5_survival.gd`：右键已驯服宠物切换坐下、手持食物喂动物、右键可骑乘生物 `player.mount(entity)`）并扩展 `use_block` / `use_item`（骨粉催熟、床绑定睡眠）；`_teardown()` 成对 `reset`。

4. **代码与门禁铁律**：
   - 零注释（T9）、T2 / T8 对 `packs/` 零容忍、T1 零额外扩容、T3 引擎仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_villager_raid_m5_e2e.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **村民交易与升级补货**：执行交易扣绿宝石/小麦发产物；达 `max_uses` 后拒绝交易；`restock` 恢复；交易经验累计触发升级；持 `hero_of_the_village` 效果价格减免。
2. **袭击波次状态机**：`start_raid` 启动多波袭击 → 清空当前波自动推进下一波 → 全清胜出 `victory == true`。
3. **容器操作**：`shift_transfer` 整堆转移合并、`split_half` 奇数栈 `7 → 拿 4 留 3`、`drag_distribute` 左键 `10` 分 `3` 格得 `3,3,3` 余 `1` / 右键每格 `1`、`shift_craft_all` 4 块原木一次性批量合成 16 木板。
4. **VanillaPack `use_entity` 闭环**：加载 vanilla 包，验证 `use_entity` 钩子已注册并在卸载后干净 `reset`。

## 不要做
- 不修改 `mc_world.gd`、`mc_player.gd`、`mc_entity.gd`、`status_effects.gd`。
- 不运行 Godot / GUT；只写代码 + `gdlint`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查修复：`villager_raid.gd` 中 `_prune_raid` / `_count_villagers` / `_award_hero` 改为先判 `is_instance_valid` 再转型防已释放对象报错；`test_villager_raid_m5_e2e.gd` 改用 `despawn(false)` 清理受管实体避免污染 `Mc.entities._list`。
- 实测：`test_villager_raid_m5_e2e.gd` **7/7 全绿**、`test_vanilla_m3_sandbox.gd` / `test_t4_trial_pack.gd` 全绿；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

