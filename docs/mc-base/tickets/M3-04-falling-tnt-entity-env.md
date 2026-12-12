# M3-04 落沙、可点燃 TNT 实体与实体通用环境伤害

## 目标
基于已有 `McEntityDef.kind` 保留值 `&"falling_block"` 与 `&"tnt"`，补齐重力下落方块与可引爆 TNT 物理实体，并将 `environment_damage.gd` 通用环境伤害接入生物（同时补全火方块 / 仙人掌 / 细雪的方块 tag 检测，零包静默）。

## 契约

1. **落沙与 TNT 引擎模块（新建 `godot/mc_engine/internal/falling_tnt.gd`，无 `class_name`）**：
   - 纯静态辅助（零 T8 seam：不接收 `e` / `world` 访问私有成员，全部以位置、速度、字典、规则基础类型出入）：
   - `static func step_falling(pos: Vector3, vel: Vector3, age: int, on_floor: bool, rules: Dictionary) -> Dictionary`：
     - 读 `g := float(rules.get("falling_block_gravity", 0))`、`drag := float(rules.get("falling_block_drag", 1.0))`、`max_t := int(rules.get("falling_block_max_ticks", 0))`；
     - 若 `g <= 0` 返回 `{"action": &"noop", "v": vel}`（零包静默）；
     - 若 `max_t > 0 and age >= max_t` 返回 `{"action": &"drop", "v": Vector3.ZERO}`；
     - 积分 `vel.y = (vel.y - g) * drag`，`vel.x *= drag`，`vel.z *= drag`；
     - 若 `on_floor` 返回 `{"action": &"land", "v": Vector3.ZERO}`，否则 `{"action": &"move", "v": vel}`。
   - `static func step_tnt(vel: Vector3, fuse: int, on_floor: bool, rules: Dictionary) -> Dictionary`：
     - 读 `g := float(rules.get("falling_block_gravity", 0))`、`drag := float(rules.get("falling_block_drag", 1.0))`；
     - `fuse -= 1`；若 `fuse <= 0` 返回 `{"action": &"explode", "fuse": 0, "v": Vector3.ZERO, "power": float(rules.get("tnt_power", 0))}`；
     - 否则积分重力/阻力（落地清零水平与向下速度），返回 `{"action": &"tick", "fuse": fuse, "v": vel}`。

2. **`public/mc_entity.gd` 扩展（T1 零公开成员新增，T8 零新 seam）**：
   - `_ready()`：
     - `def.kind == &"falling_block"` 或 `def.kind == &"tnt"` 时挂 `collision_layer = McEntities.LAYER_ENTITY`、`collision_mask = McEntities.LAYER_BLOCK`、连接 `Mc.clock.tick`、按 `data` 建方块网格可视化（缺则跳过，无报错）。
   - `_on_clock_tick()`：
     - `def.kind == &"falling_block"` → `_tick_falling_block()`：调用 `_FallingTnt.step_falling`，`move` 写 `velocity = _v * 20`；`land` 检查落点格，若空气或 `is_replaceable` 则 `Mc.world.edit(cell, Mc.blocks.state(block_id, props), &"entity")` 并 `despawn(false)`，否则（如落在火把等非满块上）spawn 对应 `mc:item` 掉落物并 `despawn(false)`；`drop` 直接 spawn 掉落物并 `despawn(false)`。
     - `def.kind == &"tnt"` → `_tick_tnt()`：从 `data["fuse"]` 读剩余引信（未设则取 `int(_Rule.value(&"tnt_fuse_ticks"))`），调用 `_FallingTnt.step_tnt`，倒计时归 0 时先 `despawn(false)`（防自伤递归），再调用 `Mc.world.explode(global_position, power, self)`。
   - **实体通用环境伤害**：
     - `_tick_mob()` 内增加 `_env_tick_mob()`：检测脚格岩浆 / `fire_block_tags` 点燃 `data["burning"]` 与 `_fire_ticks`、入水清零、头格满块窒息、虚空 `y < void_min_y`、贴靠 `cactus_block_tags` 仙人掌、站入 `powder_snow_tags` 累计 `_snow_ticks`；调用 `_EnvDmg.evaluate(flags, rules)` 统一按 `interval` 调 `damage(amount, {"kind": kind})`（保留既有白天日光点燃逻辑，且日光点燃与岩浆/火方块共用燃烧扣血通道不重复扣血）。

3. **`internal/environment_damage.gd` 扩展**：
   - 新增纯静态方块 tag 检测辅助 `static func cell_matches_tags(pos: Vector3i, tags_rule: StringName) -> bool`（查 `Rule.value(tags_rule)` + `Mc.world.get_block(pos)` 的 `def.tags`，零 T8 seam），供实体与玩家共用检测火方块、仙人掌、细雪！

4. **代码与门禁铁律**：
   - 零注释（T9）、T1 零公开增员（`McEntity` 成员数 20 不变）、T8 零新 seam、T3 仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_falling_tnt_entity_env.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **落沙落地还原方块**：生成 `falling_block`（`block_id = "minecraft:sand"`）悬空 3 格 → 下落触地后实体消失，落点变为 `minecraft:sand` 方块。
2. **落沙落非满块转掉落物**：落点放置 `minecraft:torch`（非空气且不可替换）→ 落沙触地后不覆盖火把，而是生成 `minecraft:sand` 的 `mc:item` 掉落物。
3. **TNT 引信倒计时爆炸**：生成 `tnt`（`fuse = 5`）→ 推进 6 刻 → 触发 `explosion` 事件、实体销毁、周围石头被炸出坑。
4. **生物通用环境伤害**：僵尸站岩浆每 10 刻扣 4 HP 且点燃；走出后继续燃烧扣血、入水清零；头嵌实心方块每 20 刻窒息扣 1 HP；落入虚空每 10 刻扣 4 HP；接触带 `cactus` tag 方块扣血；站入带 `powder_snow` tag 方块累计至 `freeze_ticks` 冻伤。
5. **零包静默**：零包下 `falling_block_gravity == 0` / `tnt_power == 0` / 环境规则全 0 ⇒ 不下落、不炸、不受环境伤。

## 不要做
- 不修改 `mc_player.gd`、`mc_world.gd`、`packs/vanilla/*`（Wave 2 其他票写域）。
- 不运行 Godot / GUT；只写代码 + `npm run test:fast` + `npm run lint:gd`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查微调：`mc_entity.gd` 中 `_env_wet` 仅判非发光水流体（避免岩浆误判灭火）；`_head_in_solid` 改为 `def.hitbox.y * float(3) / 4`（所有体型严格落于头部格内，避免小型动物脚底误窒息或 2 格生物顶格误窒息）；`_tick_tnt` 仅在 `power > 0` 时调用 `Mc.world.explode`；通过 `ChunkView` 零 seam `_pending_chunks` 冻结尚未完成碰撞网格化的流式区块上的生物（根治世界初载期动物穿地坠入虚空死亡的问题，使 `test_spawning_passive::test_gen_passive_not_growing_across_reload` 10/10 全绿）；`test_falling_tnt_entity_env.gd` 将 `_put_col()` 移至 `Mc.packs.load(VANILLA)` 之后并调整窒息方块格至 `y = 1`。
- 实测：`test_falling_tnt_entity_env.gd` **9/9 全绿**、`test_spawning_passive.gd` **10/10 全绿**、`test_day_one_loop.gd` **12/12 全绿**；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

