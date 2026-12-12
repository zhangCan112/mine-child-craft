# M5-05 载具骑乘（船/马驾驶）与动物繁殖驯服

## 目标
基于预置的 `McPlayer.mount(vehicle)` / `dismount()` / `vehicle` 公开 API，实装：① 载具骑乘驾驶物理（船水上高速滑行、马陆地高速+蓄力跳跃、下车安全落位）；② 动物繁殖（双亲喂食进入恋爱期 → 产出幼年实体 `data["baby"] = true` + 冷却）与驯服（狼/猫喂食驯服 → 归属主 `owner`、跟随与右键坐下切换）。

## 契约

1. **骑乘与繁殖驯服模块（新建 `godot/mc_engine/internal/mount_breed.gd`，无 `class_name`，零 T8 seam）**：
   - **载具驱动**：
     - `static func drive_vehicle(player: McPlayer, vehicle: Node3D, move_vec: Vector2, jump: bool, in_water: bool) -> Vector3`：
       - 按载具类别（`vehicle is McEntity` 读 `def.id` / `data["vehicle_kind"]`：`boat` 水上读 `rule("vehicle_boat_speed")`，`horse` 陆地读 `rule("vehicle_horse_speed")`）计算本刻水平速度向量与跳跃初速（零包速度 0 返回 `Vector3.ZERO`）；
       - 同步把乘客同步到 `vehicle.global_position + Vector3(0, seat_y, 0)`；下车 `dismount()` 置于安全侧位。
   - **动物繁殖**：
     - `static func feed_breed(entity: McEntity, food_id: StringName, tick_n: int) -> bool`：
       - 检查 `not bool(entity.data.get("baby", false))` 且冷却结束（`tick_n >= int(entity.data.get("breed_cd_until", 0))`）且 `food_id` 命中该物种繁殖食物表（`rule("breed_foods")`）；
       - 置 `entity.data["love_until"] = tick_n + int(Rule.value(&"breed_love_ticks"))` 并返回 `true`。
     - `static func try_mate(a: McEntity, b: McEntity, tick_n: int) -> McEntity`：
       - 若同种、均在恋爱期内且距离 ≤ 4 格：双方清恋爱期并置冷却 `tick_n + int(Rule.value(&"breed_cooldown_ticks"))`，在两体中点经 `Mc.entities.spawn(a.def.id, mid, {"baby": true, "baby_until": tick_n + ...})` 产幼仔并返回！
   - **驯服与坐下**：
     - `static func try_tame(entity: McEntity, player: McPlayer, item_id: StringName, rng: RandomNumberGenerator) -> bool`：校验 `rule("tame_foods")` 匹配，掷驯服概率成功后写 `entity.data["tamed"] = true`、`entity.data["owner"] = player.get_instance_id()`、`entity.data["sitting"] = false`、`entity.data["persistent"] = true`；
     - `static func toggle_sit(entity: McEntity, player: McPlayer) -> bool`：已驯服且归属该玩家时翻转 `entity.data["sitting"]` 并返回 `true`。

2. **代码与门禁铁律**：
   - 零注释（T9）、T1 零额外公开成员、T8 零新 seam、T3 引擎仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_mount_breed_tame.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **上下车与载具驾驶**：`p.mount(horse)` → `p.vehicle == horse`；`drive_vehicle` 驱动马陆地移动与船水上加速；`p.dismount()` → `p.vehicle == null`。
2. **动物繁殖**：两只牛喂小麦 → `love_until > tick` → `try_mate` 产出 `baby == true` 的小牛且双亲进入冷却（冷却期内不可再喂）。
3. **驯服与坐下**：狼喂骨头驯服 → `tamed == true` 且 `persistent == true`；`toggle_sit` 切换 `sitting`；非主人调用拒绝返回 `false`。
4. **零包静默**：零包下 `breed_foods == {}` / `vehicle_boat_speed == 0` 全部安全返回无报错。

## 不要做
- 不修改 `mc_player.gd`、`mc_entity.gd`、`mc_world.gd`、`packs/vanilla/*`。
- 不运行 Godot / GUT；只写代码 + `gdlint`。

## 实测记录（2026-12-12，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 实测：`test_mount_breed_tame.gd` **6/6 一次全绿**；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

