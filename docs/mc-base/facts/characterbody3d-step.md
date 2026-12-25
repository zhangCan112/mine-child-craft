# 事实核查：CharacterBody3D 自动上台阶（Godot 4.7.2）

- 结论：**Godot 4.7.2 原生 `CharacterBody3D` 没有任何"自动上台阶 / step height"内建机制**。属性表中无任何名含 `step` 的属性（脚本输出 `NO_STEP_PROPERTY`）；实测胶囊走向台阶被完全挡住，0.5 与 0.6 高台阶行为一致（都不上）。
- 含义：MC 0.6 自动上台阶规则必须**自写**（spec §1.3 ② 成立）——典型实现：`move_and_slide()` 后若 `is_on_wall()` 且碰撞法线朝上分量小，用 `test_move` / 直接位移把身体抬到台阶顶再补一次水平 `move_and_slide`，或按 `Platform3D`/`PhysicsServer3D` 的 motion 结果自行分步。

## 属性清单实测（`facts_character_body.gd` 输出，默认值）

```
motion_mode = 0
up_direction = (0.0, 1.0, 0.0)
slide_on_ceiling = true
max_slides = 6
wall_min_slide_angle = 0.26179939508438   (15°)
floor_stop_on_slope = true
floor_constant_speed = false
floor_block_on_wall = true
floor_max_angle = 0.78539818525314        (45°)
floor_snap_length = 0.10000000149012      ← 注意：4.7.2 默认 0.1，不是 1.0
platform_floor_layers = 4294967295
platform_wall_layers = 0
safe_margin = 0.0010000000475
NO_STEP_PROPERTY
```

注意：票面提示里写 `floor_snap_length` 默认 1.0、`max_slides` 4，实测 4.7.2 是 **0.1 与 6**——依赖这两个默认值的代码须显式赋值。

## 复现实测（`facts_step_move.gd`）

场景：headless，StaticBody3D 地面（顶面 y=0）+ 2×H×2 台阶（墙面 x=1.5）；
`CharacterBody3D` + 胶囊 `radius=0.3, height=1.8`（底 y=0），默认属性零改动，
`velocity = (2, 0, 0)`，跑 60 物理帧：

```
step=0.50 bottom_y=-0.0000 x=1.1999 on_floor=true is_on_wall=false  STEP_CLIMB: NO
step=0.60 bottom_y=-0.0000 x=1.2000 on_floor=true is_on_wall=false  STEP_CLIMB: NO
```

胶囊底始终停在 y=0，x 卡在 1.2（= 台阶墙面 1.5 − 胶囊半径 0.3）：两种台阶高度都
被刚性挡住，无任何原生越阶。且 `is_on_wall=false`（帧末速度已清）——检测越阶机会
要靠 `get_last_slide_collision()`，不能只看 `is_on_wall()`（本脚本帧末标志已失真）。

## 复现命令

```
E:\godot\4.7.2-stable\Godot_v4.7.2-stable_win64_console.exe --headless --path godot -s res://tools/facts_character_body.gd
E:\godot\4.7.2-stable\Godot_v4.7.2-stable_win64_console.exe --headless --path godot -s res://tools/facts_step_move.gd -- --step=0.6
```
