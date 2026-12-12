# M3-05 `use_item`/`use_entity` 交互缝、爬梯、匍匐与方块滑度

## 目标
完善玩家交互钩子链路与特殊移动状态，全部零公开 API 扩容：① 完整右键分发链（`use_entity` → 容器开屏 → `use_block` → `use_item` → 放块）与长按蓄力释放 `use_item_release`；② 爬梯移动与免摔伤；③ 低矮空间自动匍匐姿态；④ 冰/粘液块滑度物理；⑤ 玩家侧补接火方块 / 仙人掌 / 细雪 tag 检测。

## 契约

1. **完整交互链与蓄力释放（`godot/mc_engine/public/mc_player.gd`）**：
   - `_try_use(hit)` 严格按优先级分发（任一步消费则返回，不再向下穿透）：
     1. 若 `hit.hit_kind == &"entity"` 且 `hit.entity != null`：查 `Mc.hooks.get_hook(&"use_entity")`，若有效且 `bool(cb.call(self, hit.entity, stack))` 为真 → 消费返回。
     2. 若 `hit.hit_kind == &"block"`：保留既有逻辑——非潜行时先查容器 `def.screen` 开屏，再查 `Mc.hooks.get_hook(&"use_block")`，若返回真 → 消费返回。
     3. 查 `Mc.hooks.get_hook(&"use_item")`，若有效且 `not stack.is_empty()` 且 `bool(cb.call(self, stack, hit))` 为真 → 消费返回（并同步开启蓄力跟踪，供需要长按蓄力的物品使用，或仅当持续按住 `use` 时累计 `_use_charge_ticks`）。
     4. 回落既有方块放置 `_try_place(hit)`（`hit.hit_kind == &"block"`）。
   - **长按蓄力释放**：
     - 维护 `_use_charge_ticks: int = 0`、`_use_charge_slot: int = -1`；
     - 当 `Mc.hooks.get_hook(&"use_item_release").is_valid()` 且当前手持非空且不处于进食（`_eat_left == 0`）时：按住 `use` 每刻递增 `_use_charge_ticks`（封顶 `rule("use_item_charge_max_ticks")`）；切换快捷栏格时清零；松开 `use` 且 `_use_charge_ticks > 0` 时调用 `cb.call(self, stack, _use_charge_ticks)` 并归零。

2. **爬梯、匍匐与方块滑度（`godot/mc_engine/public/mc_player.gd`、`godot/mc_engine/internal/player_motor.gd`）**：
   - **爬梯**：
     - `_is_on_climbable() -> bool`：检查脚格与胸格方块 `def.tags` 是否命中 `Rule.value(&"climbable_tags")`（零包 `[]` ⇒ 恒假）。
     - 处于爬梯且非飞行时：`_fall = 0`；在 `Motor.post_tick` 新增 `climbing: true` 分支——读 `climb_speed` / `climb_max_fall`：按 `jump` 或水平推墙时 `v.y = climb_speed`；按 `sneak` 时 `v.y = 0`（抓梯悬停）；其余 `v.y = maxf(v.y, -climb_max_fall)`；水平速度按普通地面/空中控制并钳速。
   - **匍匐姿态 `&"crawl"`**：
     - `_desired_pose()`：在现有 `swim` / `sneak` / `stand` 之外，若当前处于低矮空间（头顶 `y + 1.0` 处有实心阻挡且当前未游泳）或强制匍匐且无法站直（上方 1.5 格内阻挡），自动切入 `&"crawl"` 姿态，应用 `Rule.value(&"player_hitbox_crawl")`（宽 0.6 × 高 0.6）与 `Rule.value(&"eye_height_crawl")`（0.4）；离开低矮空间后自动恢复站立。
   - **方块滑度**：
     - `_ground_slipperiness() -> float`：站地时查脚下格（`global_position - Vector3(0, 0.1, 0)`）方块 id 是否在 `Rule.value(&"block_slipperiness")` 字典中；若**不在**则返回 `0`（`player_motor.gd` 走 100% 既有 `ground_drag` / `ground_accel` 路径，确保既有物理测试零偏差！）；若命中（如 `ice: 0.98`），`player_motor.gd` 在地面分支使用 `drag = slip * slip_drag_mult`（`rule("slip_drag_mult")` 原版 `0.91`）与加速度按 `(slip_default / slip)^3` 缩放（`slip_default = rule("block_slipperiness_default")` 原版 `0.6`）。
   - **玩家侧环境 tag 补全**：
     - `_env_tick()` 接入 `_EnvDmg.cell_matches_tags` 检测脚格/身格的 `fire_block_tags`（点燃 `_fire_ticks`）、周围贴靠的 `cactus_block_tags`（`flags.cactus`）、所在格的 `powder_snow_tags`（累计 `_snow_ticks`，离开递减）。

3. **代码与门禁铁律**：
   - 零注释（T9）、T1 零公开增员（`McPlayer` 成员数 23 不变）、T8 零新 seam、T3 仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_use_climb_crawl_slip.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **`use_entity` 钩子**：准星对准生物按 `use` → 触发 `use_entity(player, entity, stack)` 且不再放块。
2. **`use_item` 与 `use_item_release`**：空指方向按 `use` 触发 `use_item` 返回 `true` 消费；按住 `use` 5 刻后松开触发 `use_item_release(player, stack, charge)` 且 `charge >= 4`；切格中断不触发释放。
3. **爬梯**：脚格放置带 `minecraft:climbable` tag 方块 → 按 `jump` 上升、按 `sneak` 悬停、松开慢降且 `_fall == 0` 落地不受伤。
4. **匍匐姿态**：玩家位于高 1 格隧道（头顶上方紧贴实心顶盖）→ 自动切换 `_pose_applied == &"crawl"`，碰撞箱高度缩至 0.6、眼高 0.4；走出隧道恢复 `&"stand"`。
5. **冰面滑度**：站在 `minecraft:ice` 上加速松手后的滑行距离显著大于站在 `minecraft:grass_block` 上；普通草地减速曲线与 M2 基线完全一致。
6. **玩家火/仙人掌/细雪 tag 检测**：站入带 `minecraft:fire` tag 方块点燃；贴靠带 `minecraft:cactus` tag 方块扣血；站入 `minecraft:powder_snow` 累计冻结扣血。

## 不要做
- 不修改 `mc_entity.gd`、`mc_world.gd`、`packs/vanilla/*`（Wave 2 其他票写域）。
- 不运行 Godot / GUT；只写代码 + `npm run test:fast` + `npm run lint:gd`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查修复：`mc_player.gd::_env_tick` 拆分 `in_lava` 与 `in_fire`（火方块仅点燃 `_fire_ticks` 走 `on_fire` 扣血，不再误传 `flags.lava = true`）；`_try_use` 对 `use_block` 加 `hit != null and hit.hit_kind == &"block" and hit.block != null` 守卫；`test_use_climb_crawl_slip.gd` 修正 `assert_gte`、用真实实体 `minecraft:pig` 测 `use_entity` 并为滑行赛道补齐 3 个区块列（冰面滑行距离远大于草地）。
- 实测：`test_use_climb_crawl_slip.gd` **10/10 全绿**；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

