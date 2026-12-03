# W2-02 DDA 方块射线 + 实体射线 + 两射线取近
> 依赖：W1-03（McRayHit 已在）· 预估 1.0 d · 上游：m1-w1-plan §1.6、engine-api §3.1 raycast / §3.4 McEntities（6 成员）/ McEntity（19 成员）/ §3.13 McEntityDef（13 字段）/ McRayHit、spec §1.3 P-20、API §7 性能特征 · 对应验收 A9

## 目标
自写体素 DDA（P1 显式例外，P-20）落为纯函数并接进 `Mc.world.raycast`；`McEntities` 服务与 `McEntity` 节点骨架落地（层分配、原生实体射线 / 球形重叠、内置 `mc:item / mc:xp_orb` def）；`McPlayer.look_target()` 的"方块 4.5 球 + 实体 3.0 圆柱取近"算法在 `internal/ray_merge.gd` 纯函数化（W2-03 接到玩家）。

## 契约
1. `godot/mc_engine/internal/volume_dda.gd`（无 class_name，静态）：`static func traverse(blocks: Callable, from: Vector3, dir: Vector3, max_dist: float, hit_fluids: bool) -> Dictionary`——Amanatides–Woo：`dir` 零向量或 `max_dist ≤ 0` → `{"hit_kind": &"none"}`；起点格 `floor_pos(from)`；`t_delta = 1 / |dir|`、`t_max` 按轴（`dir` 分量为 0 → `INF`）；逐格：`state = blocks.call(pos)` → `is_air()` 跳；`def == null`（未注册 id）按实心处理；流体 → `hit_fluids` 为真命中（`hit_kind = fluid`，`is_fluid = true`）否则跳；`def.hitbox == &"none"` 的非流体 **W2 按满块处理**（记偏差，M2 形状精确）；命中 → `{"hit_kind": &"block", "position": from + dir * t_enter, "normal": -step_axis, "block_pos": pos, "block": state}`；起点格即命中 → `position = from`、`normal = Vector3.ZERO`；`t_enter > max_dist` → none；步数上限 `ceili(max_dist) * 4 + 4`（T3 登记 4 已在 global）。返回字典由 `Mc.world.raycast` 转成 `McRayHit`。
2. `McWorld.raycast(from, dir, max_dist, hit_fluids := false) -> McRayHit`：`traverse(Mc.world.get_block, …)` → 填 `McRayHit`（`entity = null`）。
3. `godot/mc_engine/public/mc_entities.gd`（`class_name McEntities extends Node`，6 成员）：`enum LAYER_{BLOCK = 1, ENTITY = 2, PLAYER = 4, ITEM = 8, PROJECTILE = 16, TRIGGER = 32}`（T3 登记 16 / 32）· `func register(def: McEntityDef) -> void`（仅注册期：世界已开 → `push_error` 忽略；重复 id 同）· `func spawn(id: StringName, pos: Vector3, data: Dictionary = {}) -> McEntity`（未注册 / 区块未加载 → null）· `func all() -> Array[McEntity] · func count_in(category: StringName) -> int` · `func raycast(from: Vector3, dir: Vector3, max_dist: float, layers := -1) -> McRayHit`（`PhysicsRayQueryParameters3D.create(from, from + dir * max_dist, layers)`，`hit_from_inside = false` ⇒ 不打自己；命中 `McEntity` → `entity / hit_kind = entity`；命中 `StaticBody3D` → `block_pos = floor_pos(position − normal * 0.5)`、`block = Mc.world.get_block(block_pos)`、`hit_kind = block`；未命中 → none）· `func overlap(center: Vector3, radius: float, layers := -1) -> Array[McEntity]`（`intersect_shape` 球，32 结果上限）。`_ready` 注册内置 def：`mc:item`（kind item，physics character，category misc，hitbox 零包缺省 (0.5, 0.5)，`visual` null，`despawns false`）与 `mc:xp_orb`（kind xp_orb，同）——原版 0.25 由 W2-05 在 spawn 时经 `rule("item_hitbox")` 覆盖碰撞形状尺寸。
4. `godot/mc_engine/public/mc_entity_def.gd`（`class_name McEntityDef extends Resource`，13 `@export` 字段按 §3.13 顺序与名）；`godot/mc_engine/public/mc_entity.gd`（`class_name McEntity extends CharacterBody3D`，19 成员**全部声明**）：`var def: McEntityDef · var health: float`（getter-only）· `var rng: RandomNumberGenerator · var data: Dictionary` · `func damage(amount, source) -> bool`（`health = max(0, health − amount)`，发 `hurt`，≤ 0 → `died` + `despawn(false)`；`damage_amount` 钩子 W2-03 接）· `func heal(amount)` · `func despawn(drop_loot := false) -> void`（移出 `Mc.entities` 清单 + `queue_free`；`drop_loot` → `entity_drops` 钩子，W2-05）· `func knockback(v) -> void`（`velocity += v`）· `func teleport(pos) · func launch(v)`（W2-05 实装 ballistic；本票只赋 velocity）· `func nav_to / stop_nav / can_see / play_anim / add_goal / remove_goal`（stub：`nav_*` 发 `nav_finished(false)`，`can_see` 用 `Mc.entities.raycast` 距离 ≤ `def.follow_range`，其余 no-op）· `signal died(entity) · signal hurt(entity, amount) · signal nav_finished(reached: bool)`。`_ready`：`collision_layer` 按 kind（item / xp_orb → ITEM，projectile → PROJECTILE，其余 ENTITY），`collision_mask = LAYER_BLOCK`；`CollisionShape3D` = `CapsuleShape3D`（半径 `hitbox.x / 2`，高 `hitbox.y`，中心 `y = hitbox.y / 2`）；`rng.seed = hash([Mc.world.seed, def.id, 序号])`；`physics_kind == flyer` 无重力、`static` 不动（W2-05 补 character / ballistic 积分）。
5. `godot/mc_engine/internal/ray_merge.gd`（静态）：`merge(block_hit: McRayHit, entity_hit: McRayHit, reach_block: float, reach_entity: float, from: Vector3) -> McRayHit`：方块须 `position.distance_to(from) ≤ reach_block`（球）；实体须 `Vector2(dx, dz).length() ≤ reach_entity`（圆柱）；皆空 → none；取近者，`hit_kind` 保留来源。
6. `godot/mc_engine/public/mc_inventory.gd`（`class_name McInventory extends RefCounted`，7 成员，纯值类，W2-03 的 `inventory` 类型前置）：`var size: int`（`_init(size := 36)`，T3 登记 36）· `func get_slot(i) -> McStack · func set_slot(i, stack) -> void`（越界 → `push_error` 忽略）· `func add(stack) -> int`（先叠后空格，返回未放入数）· `func remove(id, n) -> int · func count_of(id) -> int · signal changed`——任何写都发；空槽用 `McStack` 空栈（`is_empty()`）。
7. `mc.gd` 按序在 `recipes` 之后、`world` 之前加 `entities`；`api_registry.json` 不改。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1：McEntities ≤ 6、McEntity ≤ 19、McEntityDef 字段 13、McInventory ≤ 7、门面子集；T3：16 / 32 / 36 登记）。
2. `GUT(res://tests/unit/test_volume_dda.gd)`（Dictionary 夹具 → `blocks` 回调）：±x / ±y / ±z 六向命中格与法线；斜向 (1,1,1)/√3 从 (0.5,0.5,0.5) 在 4.5 格内命中且步数 ≤ 22；全空气 → none；`max_dist = 0` / `dir = 0` → none；负坐标：from (−2.5, 10.5, −3.5) 向 +x 命中 (−1, 10, −3) 法线 (−1,0,0)；起点在固体内 → `normal == ZERO`、`position == from`；流体：`hit_fluids = false` 穿过、`true` 命中 `is_fluid`；`hitbox none` 的火把按满块命中；命中点 `position` 距起点 ≤ `max_dist`。
3. `GUT(res://tests/unit/test_entities_raycast.gd)`：测试造 `StaticBody3D + BoxShape3D`（1³，层 1）→ `raycast` 命中 → `hit_kind == block`、`block_pos` 正确；spawn 内置 `mc:item` 于 (3.5, 0.25, 0.5) → `raycast` 向 +x → `entity.def.id == &"mc:item"`、`hit_kind == entity`；`overlap(center, 1.0)` 含它、半径 0.1 不含；`count_in(&"misc") == 1`；`all().size()` 一致；`despawn()` 后清单为空。`McInventory(4)`：`add(stack(×70))` 返回 6、`count_of == 64`、`changed` 发出、`remove(…, 10)` 返回 10、越界 `set_slot` 不崩。
4. `GUT(res://tests/unit/test_ray_merge.gd)`：方块 4.4 命中 / 4.6 → none；实体水平 2.9 命中 / 3.1 → none、垂直差 5 仍命中（圆柱）；两者皆有 → 取 `position` 距 `from` 近者且 `hit_kind` 正确。
5. 票尾 `## 实测记录`：DDA 步数实测（4.5 格典型 / 最坏）、`intersect_ray` 单次耗时（µs，tests 侧测）。

## 不要做
- 不做形状精确 DDA（非满块按满块，已记）；不用 `PhysicsServer` 做方块射线；不做 goal / 寻路 / 刷怪（W7–8）；不做 item / xp_orb 行为（W2-05）。
- 不在 `public/` 签名出现 `volume_dda / ray_merge` 类型名；包内永远不直接 `PhysicsDirectSpaceState3D`（本票只在 `mc_entities.gd` 内用）。
- 不改 `McRayHit` 字段数（7）。

## 提示
- DDA 实现要点：`step = sign(dir)`、`t_max[i] = ((step > 0 ? floor(p)+1−p : p−floor(p)) / |dir|)`、`t_delta = 1/|dir|`；每步取 `t_max` 最小轴前进，`t_enter = t_max[轴]`（前进前的值）；法线 = `-step[轴]` 在该轴。
- `intersect_ray` 返回 Dictionary 含 `collider / position / normal / rid`；`collider is McEntity` 判实体，`collider is StaticBody3D` 判区块。
- 内置 def 用 `McEntityDef.new()` + 直接赋值，在 `Mc.entities._ready()`（门面加载序 ⑦，早于 world ⑧——`Mc.world` 此时已 `new()` 但未 `_ready`？门面先 `new()` 全部再 `add_child`，`_ready` 按子节点序触发，`entities` 先于 `world`，`_ready` 内不要读 `Mc.world`）。
- `hitbox.y` 为 0 时 `CapsuleShape3D` 报错 → 钳最小 0.1（T3 登记）。
- 日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（完成后填：DDA 步数；intersect_ray 耗时；偏差；≤ 15 行）
- 2026-12-03 实现者 glm-5.3-flash：`godot --headless --import` 零错误；`GUT(三用例文件)` 20/20 绿（全套 -gtest 复跑 67/0 失败）；`node --test test/mc-engine/*.test.js` 28 pass / 1 skip（gdlint 不在 PATH）/ 0 fail；`npm test` 3429 pass / 0 fail（含 boot 冒烟）。T1 预算不动：N 28/32 · M 177/180 · D 53/56（McEntities/McEntity/McEntityDef/McInventory 均按登记数）。
- DDA 步数实测（回调次数）：轴向 4.5 格六向合计 18（均值 3.0，单向最坏 5）；斜向 (1,1,1)/√3 命中 (3,3,3) 用 10，上限 ceili(4.5)×4+4 = 24 ≪ API 64。
- intersect_ray 单次耗时（tests 侧，200 次均值，桌面 headless）：2.1–3.5 µs。
- 偏差 1：契约 `def / health` 只读（getter-only）会多计反射条目致 T1 > 19（同 W1-03 block_material 先例），改普通 var，写仍只走 damage/heal/spawn。
- 偏差 2：hitbox none 非流体 W2 按满块命中（契约既定，M2 形状精确）。
- 偏差 3：负坐标用例票面 from z=-3.5 → floor_pos = -4，命中格为 (-1,10,-4) 而非票面 (-1,10,-3)（票面笔误，floor 禁截断口径下 -3 不可达）；对照 z=-2.5 时命中 (-1,10,-3) 已验。
- 坑：CollisionShape3D 若在实体入树后才挂，同帧物理查询不可见 → McEntity 形状改在入树前 `_build_collision()`（spawn 路径）；测试收尾须 free 而非 queue_free，否则泄漏进下个用例的 overlap。
- 坑：斜向等分界三轴 t_max 数学相等，末步进轴由浮点误差决定 → 法线断言放宽为"任一步进轴取反"。
