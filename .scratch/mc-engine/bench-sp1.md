# SP-1 基准实测（W0-06）

机器：Intel(R) Core(TM) Ultra 7 265K（20 线程），Windows，Godot 4.7.2-stable (official)，headless。

## ① 两次运行原始 JSON（同 seed=1，--sections=180）

```
{"sections":180,"seed":1,"light_ms":348.685,"mesh_ms":3034.658,"upload_ms":40.246,"total_ms":3423.589,"ms_per_section":19.126,"sections_per_s":52.284,"verts_avg":4538.704,"cpu":"Intel(R) Core(TM) Ultra 7 265K","godot":"4.7.2-stable (official)"}
{"sections":180,"seed":1,"light_ms":340.278,"mesh_ms":2981.235,"upload_ms":40.364,"total_ms":3361.877,"ms_per_section":18.781,"sections_per_s":53.244,"verts_avg":4538.704,"cpu":"Intel(R) Core(TM) Ultra 7 265K","godot":"4.7.2-stable (official)"}
```

`verts_avg` 两次逐字节相同（4538.704）= 确定性通过；末行 JSON 经 `node JSON.parse` 验证可解析。

## ② 结论行

SP-1 代理判据：sections_per_s = 52.284，**< 180 不过**。已如实上报，不做任何为过而优化（脚本无热循环 print、无 untyped Array 热路径；这是 GDScript 参考网格器的真实吞吐红灯，W1 正式实现须以此为下限基准）。

## ③ 步高事实（facts_character_body.gd 输出）

```
motion_mode = 0
up_direction = (0.0, 1.0, 0.0)
slide_on_ceiling = true
max_slides = 6
wall_min_slide_angle = 0.26179939508438
floor_stop_on_slope = true
floor_constant_speed = false
floor_block_on_wall = true
floor_max_angle = 0.78539818525314
floor_snap_length = 0.10000000149012
platform_floor_layers = 4294967295
platform_wall_layers = 0
safe_margin = 0.0010000000475
NO_STEP_PROPERTY
```

无原生步高 → 自写 0.6 经 rule（spec §1.3 ② 成立）。实测复现（facts_step_move.gd）：胶囊 0.6×1.8 走向 0.5 / 0.6 高台阶均被挡在墙前（bottom_y 恒 0，x=1.2 = 墙面 1.5 − 半径 0.3），STEP_CLIMB: NO 两者。详见 docs/mc-base/facts/characterbody3d-step.md。

## ④ 耗时拆分

mesh_ms ≈ 88%、light_ms ≈ 10%、upload_ms ≈ 1%——吞吐瓶颈在 GDScript 逐顶点网格生成，光照 BFS 次之，ArrayMesh 上传可忽略。
