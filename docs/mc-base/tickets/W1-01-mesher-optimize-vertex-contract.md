# W1-01 网格器优化重测 + 顶点契约
> 依赖：— · 预估 1.5 d · 上游：m1-w1-plan §2.1 / §2.2、§1.1 区段布局、decisions-log A-02 / A-02-补、W0-06 实测（参考实现 52–55 区段/s）· 对应验收 A1

## 目标
把 W0-06 的一次性参考网格器升级为引擎正式网格器 `internal/chunk_mesher.gd`，在同一基准（`bench_meshing.gd`，同体素 / 同光照输入）上做到 **ratio ≥ 2.0**（目标 3.0+，180 区段/s 口径已作废）；两次运行输出逐字节相同，且与参考实现逐顶点相等；写出 `public/VERTEX_CONTRACT.md` 与方块材质；按计划 §2.1 给出 iPad 代理推算与三值结论。

## 契约
1. `godot/mc_engine/internal/chunk_mesher.gd`（无 class_name，`extends RefCounted`，五要素头，层 = internal）：
   - `static func build(vox: PackedByteArray, pal_opaque: PackedByteArray, pal_solid: PackedByteArray, pal_tint: PackedByteArray, pal_cell: Array, sky: PackedByteArray, block: PackedByteArray, border: Array) -> Dictionary` → `{"solid": Array, "decor": Array, "faces": int}`（两个 `Array` 皆 `Mesh.ARRAY_MAX` 长）。`vox[i]` = 调色板索引（`i = x + 16 * (z + 16 * y)`，与 bench 同式）；`pal_*[idx]` = 调色板派生字节表（1/0）；`pal_cell[idx]` = `PackedInt32Array[6]` 图集格（面序 +X −X +Y −Y +Z −Z，−1 = 缺省格）；`sky / block` = 0–15；`border` = 6 张 `PackedByteArray(256)`（邻区段在该面的实心性，出界 / 未加载 = 1；面序同上，索引 `u + 16 * v`）。
   - 面剔除：邻格 `opaque = 1` → 不发面。**solid / decor 两套数组**：`pal_solid = 1` 进 solid（碰撞源），流体 / cross 进 decor；水面只发邻居为空气的面（W1 满格）。
   - 顶点：POSITION 区段局部 0..16；NORMAL 常量；COLOR = (block/15, sky/15, ao, tint)（ao = 1 − 0.2 × 三邻固体数；tint 来自 `pal_tint`）；UV = `(cell_px + 0.5 + frac × (cell − 1)) / atlas_px`（`atlas_px = 256`、`cell = 16` 写成 `const`，T3 按 §5.5 登记）；索引 0,1,2 / 0,2,3，**从外侧看顺时针**（Godot 正面）。
   - 性能手段（必做）：16³ 先拷进 18³ 填充 `PackedByteArray`（边界取 `border`），内层零函数调用、零堆对象；面表 = 平铺 `PackedInt32Array`（每面 4 角 × 3 分量 + 法线 3）；顶点数组按面数 × 4 `resize` 后下标写；`/15` 用 16 项查表。
2. `godot/tools/bench_meshing.gd` 加 `--impl=reference|engine|both`（默认 both）：both = 同进程先生成体素与光照（现有函数不动），分别喂参考 `_build_arrays` 与引擎 `build`（测试内把 vox 映射为调色板索引 + 派生表：STONE / GRASS opaque + solid，AIR 0；`border` 全 1）；末行 JSON 追加 `reference_per_s, engine_per_s, ratio, engine_light_ms, engine_mesh_ms, engine_upload_ms, verts_equal`；`sections_per_s` = engine 值（回归监控）；退出码 `ratio ≥ 2.0 → 0 / 否则 1 / 参数错 2`。
3. `godot/mc_engine/public/VERTEX_CONTRACT.md`（≤ 60 行）：顶点属性表（POSITION / NORMAL / COLOR 四通道语义与范围 / UV 图集像素坐标 + ½ 内缩 / 无 TANGENT）、索引绕序（顺时针正面）、面序与 `border` 约定、solid vs decor 两 surface、shader 承诺 uniform `atlas: sampler2D` / `sky_factor: float`、最终光 `max(r, g × sky_factor) × b`、区段原点 `(cx*16, sy*16 − 64, cz*16)`。
4. `godot/mc_engine/internal/chunk_material.gdshader` + `internal/chunk_material.tres`（ShaderMaterial）+ `internal/placeholder_atlas.gd`（`static make() -> ImageTexture`：256×256、16×16 格、按格号程序化纯色）：片元 `light = max(COLOR.r, COLOR.g * sky_factor) * COLOR.b; ALBEDO = texture(atlas, UV).rgb * light`。本票**不创建 `mc_world.gd`**；材质由 W1-03 挂到 `McWorld.block_material`。
5. `godot/tests/unit/test_chunk_mesher_contract.gd`（白盒）+ `tests/unit/helpers/reference_mesher.gd`（从 bench 搬来的参考实现，只读）：固定夹具（含边界格 / 水面 / 草）→ ① 每三角形 `(v1−v0).cross(v2−v0).dot(n) < 0`；② 与参考实现按顶点集合排序后 SHA-256 相等、索引多重集相等；③ COLOR 四通道范围；④ UV ∈ [0,1] 且落在对应格；⑤ 两次 build 的 5 个数组 SHA-256 相同。
6. `.scratch/mc-engine/bench-sp1.md` 追加"代理推算（A-02-补）"段：按计划 §2.1 公式代入 engine 分段 ms（`N_sec = 2`；gen / coll 留空由 W1-05 / W1-06 回填），给 `entry_s_ipad`（C=5 / C=8）、`foot_circle_ms_ipad`、三值结论。

## 验收
1. `%GODOT% --headless --path godot -s res://tools/bench_meshing.gd -- --impl=both --sections=180 --seed=1` → 末行合法 JSON、`ratio ≥ 2.0`、exit 0；`--impl=reference` 的 `reference_per_s` 落在 45–60（口径未漂移）。
2. 同命令再跑一次 → `verts_equal = true`；契约用例 ⑤ 的两次 SHA 相同。
3. `%GODOT% --headless --path godot -s res://addons/gut/gut_cmdln.gd -gtest=res://tests/unit/test_chunk_mesher_contract.gd -gexit` → junit failures = 0。
4. `npm test` 全绿（T1 计数不变；`placeholder_atlas.gd` 的 256 登记 `file_allow`）。
5. `bench-sp1.md` 新段齐全；票尾 `## 实测记录`：三次 ratio、分段 ms 占比、三值结论。

## 不要做
- 不做贪婪合并（M1-03"按需"；且会破坏逐顶点相等判据）；不接真实贴图；不把 mesher 挂进场景（W1-06）；不改参考实现逻辑（只允许原样搬进 tests/unit/helpers）。
- 不为过线改体素 / 光照生成、减面数、跳过 AO；热循环不 `print`；不据数字改 spec / API；`mc_engine/` 内不写 `Time.get_ticks_usec`（基准只在 tools/ 与 tests/）。

## 提示
- 先量化再优化：引擎实现同样拆 light / mesh / upload 计时；预计热点 = `_is_solid` 调用 ×6/格、`FACES` 常量表取分量、`append` 重分配。
- 18³ 填充索引：`padded[(x + 1) + 18 * ((z + 1) + 18 * (y + 1))]`；边界 = `border[f][u + 16 * v]`；6 个面的 u/v 轴向写进 VERTEX_CONTRACT，W1-06 的 `border` 构造必须同约定。
- Godot 4 `ArrayMesh.add_surface_from_arrays` headless 可用；`PackedColorArray` 写 `Color(...)` 是值类型非堆分配；内层不要出现通用 `Array`。
- typed 坑：untyped 常量表取分量不能 `:=`（W0-06）；`PackedInt32Array` 下标返回 int。
- 绕序：Godot 文档口径"正面 = 顺时针"，契约测试按 `cross·n < 0`；W2-06 目视不对再翻 1↔2 并改契约。
- Windows：日志 write 直写，禁 `| Out-File`；提交消息避免 `~` `#` em-dash。

## 实测记录
- 验收 1：`--impl=both --sections=180 --seed=1` 三次 → ratio 3.767 / 3.825 / 3.780（均 ≥ 2.0，目标 3.0+ 达成），exit 0；末行 JSON 经 node JSON.parse 校验合法。`--impl=reference` → reference_per_s = 54.724（∈ 45–60，口径未漂移）。
- 引擎分段（/180 区段）：light ≈ 1.875 ms（16%）、mesh ≈ 2.747 ms（约 80%）、upload ≈ 0.213 ms（4%）；verts_avg = 4538.704 与参考完全一致；sections_per_s（=engine）205.0 / 207.3 / 205.6。
- 验收 2：两次运行 verts_equal = true（180 区段逐顶点 + 索引多重集全等）；契约用例 ⑤ 两次 10 个数组 SHA-256 相同。
- 验收 3：GUT test_chunk_mesher_contract → junit failures = 0，tests = 13 全过（绕序 cross·n<0、参考逐顶点 SHA、COLOR 范围、UV 落格+½ 内缩、两次逐字节、水 decor 10 面、border 边界面）。
- 验收 4：`node --test test/mc-engine/*.test.js` 28 过 0 红（gdlint 1 skip：不在 PATH）；`npm test` 3429 过 0 红 2 skip；T1 计数不变；T3 白名单：chunk_mesher.gd 登记 18/256/0.2/5/26，placeholder_atlas.gd 登记 256（t3_numbers.json file_allow）。
- 验收 5：bench-sp1.md 追加"代理推算（A-02-补）"段：entry_s_ipad ≈ 6.2 s（C=5）/ 10.0 s（C=8，贴线，gen/coll 未含）；foot_circle ≈ 332 ms（C=5）/ 532 ms（C=8），② 超标；三值结论 **NOT_OK**（按 §4 R1 触发裁决；基准 756 面/区段偏密，真实 300–600 面约 ×0.5–0.8 工作量后 C=5 落边缘，待 W2-06 实测重判）。
- 偏差 1：AO 公式——票文写"ao = 1 − 0.2 × 三邻固体数"，但 W0-06 参考实现 `_ao_solids` 的 a 循环把同一组三邻检查重复累加一次（s = 2 × 三邻数，最暗 −0.2）。为满足"逐顶点相等"硬判据，引擎按参考口径实现（1 − 0.2 × s，s = 2c）；VERTEX_CONTRACT.md 已按真实口径记载。票文公式与参考实现不一致，请架构师处置（改参考实现则 verts_equal 判据随之重测）。
- 偏差 2：bench 的 verts_equal / 契约 ② 的"逐顶点相等"按（位置 | 法线 | 颜色）逐分量 + 索引多重集对比；UV 不入对比（参考实现 UV 恒 fposmod 整数 = 0，与图集契约不同口径，属 W0-06 已知占位）。绕序按契约取 Godot 正面（顺时针，cross·n < 0），引擎索引 (0,3,2)/(0,2,1) 与参考 (0,1,2)/(0,2,3) 为同一多重集。
- 坑：面表平铺常量一处角点 cu/cv 笔误（−X 面 u=z v=y 写反）与 border 平面交叠棱/角格漏填（pad 预填 1 = 越界实心修复）均被逐顶点对比抓出；GDScript untyped 常量取分量禁 `:=`（测试 face_cells）与 HashingContext 是 finish() 不是 end() 再验证。
