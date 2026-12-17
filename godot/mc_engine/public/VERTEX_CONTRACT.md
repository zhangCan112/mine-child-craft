# VERTEX_CONTRACT（W1-01 · W5-01）

`internal/chunk_mesher.gd` `static build(vox, pal_opaque, pal_solid, pal_tint, pal_cell, sky, block, border, sky_border, block_border) -> {"solid", "decor", "faces"}` 的顶点契约。

## 变更记录

- W5-01：COLOR.r / g 改为**面朝向邻格**的方块光 / 几何天光（本格 → 邻格采样）；新增 `sky_border / block_border` 入参（各 6 张 256，布局同 `border`）供越界邻格采样；`scan()` 与桥协议不变（JS 只做 scan）。
- R2-02：`emit / build` 末尾新增可选 `opts = {atlas_grid}`（每行格数，缺省 16 = 256px；512 图集传 32）；UV 取向修正（见 TEX_UV）；新增 `static face_cells(def_id, cross, atlas_map, grid)`：按 def 面槽（top / side / bottom / cross）查图集映射 JSON（`packs/*/textures/atlas/block_atlas.json`，经 `Mc.world.block_material` 的 meta `atlas_map` / `atlas_grid` 注入）得 6 格，无映射回退占位 hash 格；shader 新增 `tint_color`（COLOR.a > 0.5 的格乘色）与 `alpha_scissor`（贴图 alpha 裁切，树叶 / 玻璃 / 花草有孔）。`scan()` 与桥协议不变。

- R2-08：`COLOR.a` 语义由 tint 标志改为着色类 / 8（见下表）；`emit / build` 的 `opts` 新增 `tint_face`（每 def `PackedInt32Array(6)` 着色类，面序同 pal_cell）、`fluid`（`PackedByteArray`，1 = 流体：侧面格内 V 取 [1/9, 1]，顶底面全格）；两项缺省 → 输出与旧口径逐字节相同。色值不进顶点：shader uniform `tint_colors[8]` + `tint_count`（包给）。shader 删 `tint_color` uniform，新增 `water_anim: vec4`（首帧格 u / v、格边长、帧布局列数；边长 0 = 无水动画）与 `water_frame: float`（当前帧 = 第 k 帧，帧格 = 首帧格 + (k % cols, ⌊k/cols⌋)，片元 UV 落首帧格内时偏移到帧格）。来源：streamer 经 `Mc.world.block_material` 的 meta `tint_face`（包注入）与 `_pal_table(sec, "fluid")`。`scan()` 与桥协议不变（tint / UV 全在 GDScript emit）。

- 2026-12-15（多群系视觉 / 图集 512 / 动画贴图 / 地表花草 / 天气 / 选中框）：① **cross 格坐标解码修正**。体素序是 `x + 16·(z + 16·y)`，此前 cross 循环把商里的 y、z 读反，所有 cross 方块（花草、枯木、树苗、火把、火、轨道）都被画在 `(x, z, y)`——花草悬空、火焰不可见。既有用例用的是对称格 (8,8,8)，看不出交换；新增非对称格用例 `test_cross_kind_geometry_asymmetric_cell`（格 x=3, y=8, z=11），bridge fixture 已重生成。顶点属性与索引绕序不变。② **区段着色查找表**：shader 新增 `biome_lut: sampler2D`，顶点阶段按区段原点算键并探查，草 / 叶 / 水三色经 varying 进片元；`tint_colors[1..3]` 退为查不到时的缺省（见「shader 承诺」）。③ **动画三组对称 uniform**：`lava_anim / lava_frame`、`fire_anim / fire_frame` 与水的同构，三组依次套用、互不干扰。vanilla 图集升到 32×32 格（512×512）。`build()` 签名、`scan()` 与桥协议不变。

- 2026-12-17（AO 计数修正）：`COLOR.b` 的遮挡数改为每个邻格只计一次（见下表 COLOR.b）。此前 W0-06 参考网格器的 `_ao_solids` 沿两条切向轴各循环一遍，把每个遮挡格数了两次，优化版为与它逐顶点相等而沿用，`VERTEX_CONTRACT` 也照实写成「s = 2 × 三邻固体数，最暗 = −0.2」，四档实际是 1 / 0.6 / 0.2 / −0.2。片元光 = max(方块光, 天光 × sky_factor) × COLOR.b：树冠下的树干多数顶点落在 0.2 档（天光 13/15 时片元光 0.17，深色树皮肉眼看是黑），三个遮挡格时 −0.2 被顶点色钳成 0（纯黑）。参考网格器（`tests/unit/helpers/reference_mesher.gd`）与 `tools/bench_meshing.gd` 的 `_ao_solids` 同步改正，bridge fixture 已重生成；`build()` 签名、顶点属性布局、`scan()` 与桥协议不变，只有 COLOR.b 的数值变了（所有内角与贴地的底边整体变亮一档）。AO 计数在 `internal/chunk_mesher.gd`、参考网格器、`tools/bench_meshing.gd` 三处各有一份，改口径必须三处同改。

| 属性 | 类型 | 语义与范围 |
|---|---|---|
| POSITION | Vector3 | 区段局部坐标，分量 ∈ [0,16]（整数角点，区段原点见下） |
| NORMAL | Vector3 | 6 常量之一（±X/±Y/±Z 轴向单位向量） |
| COLOR.r | float | 面朝向邻格的方块光 block/15 ∈ [0,1] |
| COLOR.g | float | 面朝向邻格的几何天光 sky/15 ∈ [0,1]（邻格越界 → `sky_border / block_border[f·256 + u + 16·v]`） |
| COLOR.b | float | AO ∈ [0.4,1] = 1 − 0.2 × s，s = 角点的三邻固体数：面法向邻层里该角点两条边上的邻格与对角邻格，**每格只计一次**（s = 0..3 → 1 / 0.8 / 0.6 / 0.4）；固体判定同 border 口径（邻格 opaque，见下）。Godot 按 8 位落 mesh，负值会被钳成 0，AO 不得为负 |
| COLOR.a | float | 票 R2-08 起：**着色类 / 8**（0 不着色、1/8 grass、2/8 foliage、3/8 water；shader 解码 kind = floor(a·8 + 0.5)，乘 `tint_colors[kind]`，kind ≥ tint_count 不着色）。取值 = 该 def 该面的着色类（`opts.tint_face` 0 / 1 / 2 / 3）；类 0 → a = 0。Godot 把顶点色按 8 位落 mesh（RGBA8）：k/8 → round(32k/255)，floor(·8+0.5) 仍精确还原，故**不得**在 a 里编码高于 ~3 位的量（24 位 RGB 编码实测被量化破坏）。着色表缺省时回退旧口径 pal_tint[idx] ∈ {0,1}（1 → kind 8 ≥ tint_count → 不着色） |
| TEX_UV | Vector2 | 图集归一化坐标 = (格起点像素 + 0.5 + frac × 15) / (atlas_grid × 16)；frac 为角点在面 u/v 轴上的 0/1（票 R2-02 取向：侧面 v 翻转、+X / −Z 面 u 翻转 → 贴图对观察者正立不镜像；±Y 面不翻） |
| TANGENT 等 | — | 不输出（ARRAY_MAX 长数组其余槽为 null） |

## 图集与面序

- 图集（atlas_grid × atlas_grid）格 ×16px，引擎缺省 16×16 格 = 256×256，vanilla 自 2026-12-15 起 32×32 格 = 512×512（`block_atlas.json` 的 `_meta.grid`，容量 1024 槽；水 / 岩浆 / 火焰三条动画条全量落图后共 278 个矩形）；格号 cell = 格行 × atlas_grid + 格列；UV 格起点像素 = (格列 × 16, 格行 × 16)。
- `pal_cell[idx]` = PackedInt32Array(6)，面序 **+X −X +Y −Y +Z −Z**；−1 = 缺省格（按格 0 处理）。来源：streamer `_pal_table(sec, "cell")` 经 `face_cells` 查包注入的图集映射（无包映射 = 占位 hash 格，配占位图集）。
- 面 u/v 轴向（UV 的 frac 与 `border` 的 `u + 16*v` 索引同口径）：
  - ±X：u = +z，v = +y；
  - ±Y：u = +x，v = +z；
  - ±Z：u = +x，v = +y。

## border（邻区段实心性）

`border` = 6 张 `PackedByteArray(256)`（面序同上）；`border[f][u + 16*v] = 1` = 邻格 opaque（剔除面 + AO 计固体），出界 / 未加载一律填 1。W1-06 构造 border 必须用同一 u/v 轴向。

## 剔除与 surface 划分

- 邻格 opaque = 1 → 不发面；索引绕序 0,1,2 / 0,3,2 与 0,2,1 / 0,2,3（即每面 4 角 c0..c3 取 (c0,c3,c2) 与 (c0,c2,c1)），**从外侧看顺时针**（Godot 正面；契约判据 `(v1−v0).cross(v2−v0).dot(n) < 0`）。
- `pal_solid = 1` → solid surface（碰撞源）；流体 / cross → decor surface，且只对邻居为空气的格发面（W1 水为满格）。
- faces = solid + decor 面数之和。

## shader 承诺（internal/chunk_material.gdshader · internal/chunk_translucent.gdshader）

两个着色器的 uniform 与顶点 / 着色逻辑逐行相同，只有末尾的透明处理不同（不透明材质 `ALPHA_SCISSOR_THRESHOLD`；半透明材质 `blend_mix` + `ALPHA × UV2.x`）。半透明材质是另一份 `ShaderMaterial`：`McWorld` 每刻延迟调一次 `chunk_view.sync_translucent`，从方块材质同步共享参数（`atlas / sky_factor / tint_colors / tint_count / biome_lut` 与三组动画）；此外每次取用半透明材质（`chunk_view._translucent_material()`）也同步一次，所以包刚改完参数、下一刻还没到时新建的半透明面不会拿到旧值。包只写方块材质即可两边同时生效。

- uniform：`atlas: sampler2D`、`sky_factor: float`（0–1）、`tint_colors: vec4[8]` + `tint_count: int`（缺省 0 = 不着色）、`biome_lut: sampler2D`（区段着色查找表，见下）、`alpha_scissor: float`（R2-02，缺省 0.5，仅不透明材质）、`translucent_alpha: float`（缺省 1，仅半透明材质）。`tint_color`（R2-02）已于 R2-08 删除。
- 动画 uniform 三组对称：`water_anim / lava_anim / fire_anim: vec4` =（首帧格 u、首帧格 v、格边长、每行帧数）与 `water_frame / lava_frame / fire_frame: float`（缺省全 0）。边长 0 = 该组无动画。片元 UV 落在某组首帧格内时偏移到第 k 帧格：帧格 = 首帧格 + (k mod 每行帧数, ⌊k / 每行帧数⌋) × 边长；三组依次套用，所以水、岩浆、火焰可以同时播放。帧号由包推进：vanilla 读 `block_atlas.json` 的 `_meta.anim`（water_still 32 帧 2 列每 2 刻一帧、lava_still 38 帧 3 列每 2 刻一帧、fire_0 32 帧 2 列每刻一帧），在 `Mc.clock.tick` 上按 `frametime` 写 uniform。
- 区段着色查找表：64×256 RGBA8 贴图，4096 个槽、每槽 4 个连续像素（`tp = 槽 × 4 + 分量`，像素坐标 = (tp mod 64, tp ÷ 64)）。
  - 键 = `((cx & 255) << 16) | ((cz & 255) << 8) | ((区段世界 y >> 4) & 255)`；槽 = `(键 × 2654435761 mod 2^32) >> 20`（GDScript 与 GLSL 同式）。
  - 槽内 0 号像素 RGB = 键的三个字节、A = 255 表示有效；1 号草色、2 号叶色、3 号水色。
  - 顶点阶段只对着色类 1–3 且 `tint_count > 0` 的顶点查表：区段原点取 `MODEL_MATRIX[3] / 16`，从散列槽起向后线性探查，最多 16 槽，遇无效槽即止；键三字节各差 < 0.002 视为命中。命中 → 三色经 `varying v_grass / v_foliage / v_water` 进片元；未命中 → 用 `tint_colors[1..3]`（vanilla 给 plains 色）。表由 `internal/chunk_view.gd` 维护（`lut_write` 在区段网格提交时写入，`lut_flush` 每帧最多一次 `ImageTexture.update`），顶点缓冲与材质参数都不逐帧改动。
- 片元最终光：`light = max(COLOR.r, COLOR.g * sky_factor) * COLOR.b`；`ALBEDO = texture(atlas, uv).rgb × tint × light`，其中 `kind = floor(COLOR.a·8 + 0.5)`：0 < kind < tint_count 时，类 1 / 2 / 3 的 tint = 查表所得草 / 叶 / 水色，其余类 = `tint_colors[kind]`，否则为 1；uv = 三组动画偏移后的 UV；`ALPHA = tex.a` + 裁切（半透明材质 ALPHA 再乘 `UV2.x`，其为 0 时取 `translucent_alpha`）。

## 区段原点（世界坐标）

`(cx*16, sy*16 − 64, cz*16)`；顶点为区段局部 0..16，由 MeshInstance3D 平移落位。
