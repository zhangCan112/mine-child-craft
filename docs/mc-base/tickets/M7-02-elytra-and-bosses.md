# M7-02 鞘翅滑翔物理 + 末影龙与凋灵 Boss 状态机

## 目标
实现终局三大高阶机制：① 鞘翅滑翔空气动力学（俯仰转升力、烟花火箭推进、安全着陆免高坠）；② 末影龙 Boss 完整状态机（盘旋 / 俯冲 / 栖息喷息、连接末地水晶每刻回血、摧毁水晶爆发伤害、击杀掉落龙蛋并开启返回传送门）；③ 凋灵 Boss（T 形灵魂沙+3 头颅建造识别、无敌充能引爆、血量 ≤ 50% 切换免疫远程箭矢的二阶段护甲、每刻回血与掉落物）。

## 契约

1. **鞘翅与 Boss 引擎（新建 `godot/mc_engine/internal/elytra_bosses.gd`，无 `class_name`，零 T8 seam）**：
   - **鞘翅滑翔**：
     - `static func step_glide(vel: Vector3, pitch: float, yaw: float, rules: Dictionary) -> Vector3`：
       - 读 `drag := float(rules.get("elytra_glide_drag", 0))`、`lift := float(rules.get("elytra_lift_factor", 0))`（零包 `drag <= 0` 原样返回 `vel`）；
       - 按 Java 1.21.4 空气动力学：低头（`pitch < 0`）把重力势能转为水平前冲加速，抬头（`pitch > 0`）把水平动能转为向上爬升升力，施加空气阻尼 `drag`；返回新速度向量。
     - `static func apply_firework_boost(vel: Vector3, look_dir: Vector3, rules: Dictionary) -> Vector3`：沿 `look_dir` 叠加 `elytra_firework_boost` 推进。
   - **末影龙状态机**：
     - `static func create_dragon(center: Vector3, crystal_positions: Array[Vector3]) -> Dictionary`：初始化 `hp = rule("dragon_max_health")`（200）、`max_hp`、`phase = &"circling"`、`crystals`、`portal_open = false`、`dead = false`。
     - `static func step_dragon(state: Dictionary, target_pos: Vector3) -> Dictionary`：
       - 存活水晶非空时按 `rule("dragon_crystal_heal_per_tick")` 回血（封顶 `max_hp`）；
       - 按阶段计时在 `&"circling"` → `&"strafing"` → `&"perching"` 轮转；
       - `destroy_crystal(state, idx) -> Dictionary`：移除对应水晶，若为当前绑定水晶则对龙造成额外爆发伤；
       - `damage_dragon(state, amount: float) -> Dictionary`：扣血，归 0 置 `dead = true, portal_open = true, egg_pos = center + Vector3(0, 4, 0)`。
   - **凋灵状态机与建造检测**：
     - `static func detect_wither_pattern(base_pos: Vector3i, soul_id: StringName, skull_id: StringName) -> Array[Vector3i]`：检查以 `base_pos` 为底的 4 格 T 形 `soul_id` + 顶 3 格 `skull_id`（沿 X 或 Z 轴），成立返回全部 7 格坐标，否则返回 `[]`。
     - `static func create_wither() -> Dictionary`：初始化 `hp = rule("wither_max_health")`（300）、`max_hp`、`invuln_ticks = 220`（`1000` 内或 `20 * (8 + 3)`）、`armored = false`、`dead = false`。
     - `static func step_wither(state: Dictionary) -> Dictionary`：充能无敌期递减并在归 0 时标记 `spawn_boom = true`；常规期按 `rule("wither_regen_per_tick")` 缓慢回血；血量 `<= max_hp * 0.5` 自动置 `armored = true`。
     - `static func damage_wither(state: Dictionary, amount: float, is_projectile: bool) -> Dictionary`：无敌期全免疫；`armored and is_projectile` 免疫远程箭矢返回 `dealt = 0`；其余正常扣血至死。

2. **代码与门禁铁律**：
   - 零注释（T9）、T1 零额外扩容、T8 零新 seam、T3 引擎仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_elytra_and_bosses.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **鞘翅动力学与烟花**：俯冲 `pitch < 0` 水平速度增大；拉升 `pitch > 0` 竖直速度上升；烟花推进显著加速；零包静默。
2. **末影龙全周期**：有水晶时每刻回血；摧毁绑定水晶掉血；阶段轮转；血量归 0 开启 `portal_open` 并生成龙蛋坐标。
3. **凋灵建造与二阶段**：T 形 4 灵魂沙 + 3 头颅检测返回 7 格、缺 1 头颅返回空；无敌期免疫伤害、充能完爆发 `spawn_boom`；半血以下进入 `armored = true` 免疫投射物箭矢、近战仍可击杀。

## 不要做
- 不修改 `mc_world.gd`、`mc_player.gd`、`mc_entity.gd`、`packs/vanilla/*`；不运行 Godot / GUT。

## 实测记录（2026-12-13，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 实测：`test_elytra_and_bosses.gd` **18/18 一次全绿**；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

