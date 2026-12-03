# W0-06 SP-1 基准脚本 + CharacterBody3D 步高事实
> 依赖：W0-01 · 预估 1.0 d · 上游：m1-w0-plan.md §4、spec-v0.1 §11 SP-1 行 / §1.3 ②、§10.1 W0 行"步高事实核查" · 对应验收 A10

## 目标
把 SP-1"纯 GDScript 网格化 + 光照吞吐"变成可重复运行的桌面 headless 基准：180 个 16³ 区段（天光直灌 + 单通道方块光 BFS → 面剔除 + 顶点光照 / AO → ArrayMesh 上传）分段计时，输出一行 JSON 并按 `sections_per_s ≥ 180` 给退出码。同时用 20 行脚本核实 4.7.2 `CharacterBody3D` 有无原生步高属性。**基准内的网格器是一次性参考实现，不是引擎的 internal 网格器**（W1 正式实现须重跑本脚本并 ≥ 本次数）。

## 契约
1. `godot/tools/bench_meshing.gd`（`extends SceneTree`；五要素头，层 = tool；tab 缩进、typed、热循环只用 `Packed*Array`）：
   - 参数（`OS.get_cmdline_user_args()`）：`--sections=N`（默认 180）、`--seed=S`（默认 1）、`--quiet`（只打末行 JSON）。
   - 区段数据：`PackedByteArray` 4096 格，索引 `i = x + 16 * (z + 16 * y)`；0 = 空气、1 = 石头、2 = 草；地形 = `FastNoiseLite`（`seed = S`，`frequency 0.05`，`noise_type TYPE_SIMPLEX_SMOOTH`）高度 ∈ [4, 12] 以下为石头、顶层为草；洞穴 = `RandomNumberGenerator`（`seed = S * 1000 + n`）对固体格以 8% 概率挖空；每 8 个区段在随机空气格放 1 个光源（值 14）。
   - 光照：天光 = 该列 `y ≥ height(x,z)` 的空气格为 15、否则 0（直灌，无横向）；方块光 = 单通道 BFS：`PackedInt32Array` 4096 个 0 + 一个 `PackedInt32Array` 队列，从光源 14 起向 6 邻扩散 `next = cur - 1`，遇固体或 ≤ 0 停。
   - 网格：对每个固体格、每个面，邻居为空气（出界视为固体 = 剔除）时发 4 顶点 + 6 索引；顶点 `COLOR = (block/15, sky/15, ao, 0)`，AO 用简化三邻法（角点 3 个相邻固体数 s → `ao = 1.0 - 0.2 * s`）；`UV` = (x 或 z, y) 的小数部分（不接贴图，只测吞吐）；法线常量。
   - 上传：`var mesh := ArrayMesh.new(); mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)`（headless 下 RenderingServer 为 dummy，仍计上传成本）。
   - 计时：`Time.get_ticks_usec()` 分别累计 `light_ms`（天光 + BFS）、`mesh_ms`（顶点 / 索引生成）、`upload_ms`；第 1 个区段为预热不计入；统计 `verts_avg`。
   - 末行输出（stdout 最后一行，必须是单行 JSON）：`{"sections":N,"seed":S,"light_ms":..,"mesh_ms":..,"upload_ms":..,"total_ms":..,"ms_per_section":..,"sections_per_s":..,"verts_avg":..,"cpu":"<OS.get_processor_name()>","godot":"<Engine.get_version_info().string>"}`（数值保留 3 位小数）。
   - 退出码：`sections_per_s ≥ 180.0` → `quit(0)`，否则 `quit(1)`；参数非法 → `quit(2)`。
2. `godot/tools/facts_character_body.gd`（`extends SceneTree`）：`var b := CharacterBody3D.new()`；遍历 `b.get_property_list()`，打印名匹配 `step|snap|slide|margin|floor|wall|motion|up_direction` 的 `name = <默认值>`；若存在名含 `step` 的属性 → 额外打印 `STEP_PROPERTY: <name>`，否则打印 `NO_STEP_PROPERTY`；`quit(0)`。
3. `.scratch/mc-engine/bench-sp1.md`（write 直写，UTF-8）：① 两次运行的原始 JSON 行（同 seed）；② 机器（CPU / 核数 / Godot 版本）；③ 结论行：`SP-1 代理判据：sections_per_s = X，≥180 过 / 不过`；若不过，写"已如实上报，不做任何为过而优化"；④ 步高事实：粘贴 `facts_character_body.gd` 输出，并写一句结论（"无原生步高 → 自写 0.6 经 rule（spec §1.3 ② 成立）" 或 "发现属性 X，需架构师重评"）；⑤ 耗时拆分一句话（光照 / 网格 / 上传占比）。

## 验收
1. `E:\godot\4.7.2-stable\Godot_v4.7.2-stable_win64_console.exe --headless --path godot -s res://tools/bench_meshing.gd -- --sections=180 --seed=1` → 末行是合法 JSON（`node -e "JSON.parse(...)"` 可解析）；退出码与 `sections_per_s ≥ 180` 一致。
2. 同命令再跑一次 → `verts_avg` 与 `light_ms + mesh_ms + upload_ms` 的区段数一致（`verts_avg` **逐字节相同** = 确定性；时间可不同）。
3. `-- --sections=10 --quiet` → 10 s 内结束，末行 JSON `sections` = 10。
4. `... -s res://tools/facts_character_body.gd` → 输出含 `STEP_PROPERTY:` 或 `NO_STEP_PROPERTY` 二者之一，且含 `floor_snap_length`、`safe_margin` 行。
5. `.scratch/mc-engine/bench-sp1.md` 存在且含上述五段；`npm test` 仍全绿（tools/ 不受 T2 / T3 扫描，模块头质量门禁不扫 tools/，但两个脚本仍须有五要素头——评审目视）。
6. 票尾 `## 实测记录`：三次 `sections_per_s`、是否触发 `quit(1)`、`facts` 输出摘要。

## 不要做
- 不把基准网格器放进 `mc_engine/internal/`、不写成可复用类（W1 正式实现另起票）；不接贴图 / shader / 材质 / 场景；不做贪婪合并（M1 明确"按需"）。
- 不在 iPad / 浏览器上测（W1 实机）；不为了过线改区段定义、减面数、跳过 BFS；不把 `Time.get_ticks_usec` 写进 `mc_engine/`（T5 墙钟禁令）。
- 不据结果改 spec / API；结论只写进 bench-sp1.md 与实测记录。

## 提示
- `-s` 脚本须 `extends SceneTree`，逻辑放 `func _initialize() -> void`，结尾必须 `quit(code)` 否则进程挂起；用户参数在 `--` 之后，用 `OS.get_cmdline_user_args()` 读（`--sections=180` 形式自己 split）。
- headless 下 `ArrayMesh.add_surface_from_arrays` 可用（dummy 渲染服务器）；`FastNoiseLite` / `RandomNumberGenerator` 的 `seed` 固定即可逐字节复现；`RandomNumberGenerator.randi_range` 与 `randf` 的调用顺序影响结果——两次运行顺序一致就行。
- 性能要点：内层循环不建 Dictionary / 不字符串拼接；顶点数组用 `PackedVector3Array` + `append`；预先 `resize` 估算容量（≈ 面数 × 4）可减少重分配；`PackedByteArray` 读写在 4.x 已是最快路径。
- 若 `sections_per_s` 远低于 180（如 < 60），先确认没有在热循环里 `print`；其次检查是否误用了 `Array`（untyped）；仍低就如实记录——桌面 headless 慢意味着 iPad 更慢，是 SP-1 的真实红灯。
- Godot 4.7 `CharacterBody3D` 已知属性（预期）：`floor_snap_length`（1.0）、`floor_max_angle`（45°）、`floor_block_on_wall`、`slide_on_ceiling`、`wall_min_slide_angle`、`safe_margin`（0.001）、`max_slides`（4）、`motion_mode`、`up_direction`、`platform_*`；若有 `step_height` 类属性属新发现，原样记录即可。
- Windows：日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
（完成后填）

- 环境：Godot_v4.7.2-stable_win64_console.exe --headless，Intel Core Ultra 7 265K（20 线程），Windows。
- 验收 1（180 段）：末行 JSON `{"sections":180,...,"sections_per_s":52.284,"verts_avg":4538.704,...}`，`node JSON.parse` 通过；`sections_per_s = 52.284 < 180` → 触发 `quit(1)`，退出码一致。
- 验收 2（复跑同 seed）：第二次 `sections_per_s = 53.244`（时间可不同），`verts_avg` 两次逐字节相同 = 4538.704，确定性通过。
- 验收 3（--sections=10 --quiet）：0.36 s 结束（< 10 s），末行 JSON `sections = 10`。
- 验收 4（facts）：输出含 `floor_snap_length = 0.10000000149012`、`safe_margin = 0.0010000000475`，末行 `NO_STEP_PROPERTY`（无任何名含 step 的属性）。
- 验收 5：`.scratch/mc-engine/bench-sp1.md` 五段齐；npm test 见下。
- 基准三次 `sections_per_s`：52.284 / 53.244 / 55.153（10 段短跑）。结论：**不过 180 代理判据，已如实上报，未做任何为过而优化**。
- 步高实测（facts_step_move.gd）：胶囊 radius 0.3 / height 1.8 默认属性，velocity (2,0,0) 走 60 帧，0.5 与 0.6 高台阶均 `bottom_y=-0.0000`、x 卡在 1.2（墙 1.5 − 半径 0.3），`STEP_CLIMB: NO` → 4.7.2 无原生自动上台阶，0.6 经须自写；另注意 `floor_snap_length` 默认 0.1（非票面提示的 1.0）、`max_slides` 6（非 4）。详见 docs/mc-base/facts/characterbody3d-step.md。
- 坑：`-s` 脚本报错不自动退出会挂起进程（需手动 kill）；typed GDScript 下从 untyped 常量表（FACES）取分量无法 `:=` 推断，须显式 `var x: int = ...`。
