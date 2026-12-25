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

## ⑤ W1-01 引擎网格器三次实测（--impl=both --sections=180 --seed=1，exit 0）

```
ratio=3.767  reference_per_s=54.431  engine_per_s=205.040  engine_light_ms=338.661  engine_mesh_ms=495.761  engine_upload_ms=38.577  verts_equal=true
ratio=3.825  reference_per_s=54.198  engine_per_s=207.332  engine_light_ms=337.665  engine_mesh_ms=487.407  engine_upload_ms=38.278  verts_equal=true
ratio=3.780  reference_per_s=54.380  engine_per_s=205.565  engine_light_ms=336.699  engine_mesh_ms=495.812  engine_upload_ms=38.261  verts_equal=true
```

--impl=reference 口径核对：54.724（∈ 45–60，未漂移）。引擎分段（/180 区段）：light ≈ 1.875 ms、mesh ≈ 2.754 ms、upload ≈ 0.214 ms；基准 756 面/区段、4538.7 顶点/区段。

## ⑥ 代理推算（A-02-补，按计划 §2.1；N_sec=2，gen / coll 留待 W1-05 / W1-06 回填）

- 已知部分 `ms_col = light + N_sec × mesh = 1.875 + 2 × 2.754 ≈ 7.39 ms`（未含 gen / coll）。
- ① 进场（169 列网格部分）：`169 × 7.39 ≈ 1249 ms` 桌面工作 → `entry_s_ipad ≈ 6.2 s（C=5）/ 10.0 s（C=8）`。C=8 已贴 10 s 上限，gen / coll 一旦非零即超 → **① C=5 过、C=8 贴线不过**。
- ② 走动脚下圈（9 列）：`9 × 7.39 × C → 332 ms（C=5）/ 532 ms（C=8）`，均 > 200 ms 上限 → **② 不过**（按"每列 ≤ 4.4 ms（C=5）"判据，仅网格已知部分 7.39 ms 已超）。
- 三值结论：**NOT_OK**（C=5 在②仍不过 → 触发计划 §4 R1 裁决：W1-02 JS 桥 / GDExtension，数字已备）。缓解注：基准区段偏密（756 面 vs 真实 300–600，约 ×0.5–0.8 工作量），真实负载下 C=5 ② 落 166–266 ms 区间、仍在边缘；待 W2-06 实测替换后重判。
