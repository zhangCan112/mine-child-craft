# VERTEX_CONTRACT（W1-01 · W5-01）

`internal/chunk_mesher.gd` `static build(vox, pal_opaque, pal_solid, pal_tint, pal_cell, sky, block, border, sky_border, block_border) -> {"solid", "decor", "faces"}` 的顶点契约。

## 变更记录

- W5-01：COLOR.r / g 改为**面朝向邻格**的方块光 / 几何天光（本格 → 邻格采样）；新增 `sky_border / block_border` 入参（各 6 张 256，布局同 `border`）供越界邻格采样；`scan()` 与桥协议不变（JS 只做 scan）。
- R2-02：`emit / build` 末尾新增可选 `opts = {atlas_grid}`（每行格数，缺省 16 = 256px；512 图集传 32）；UV 取向修正（见 TEX_UV）；新增 `static face_cells(def_id, cross, atlas_map, grid)`：按 def 面槽（top / side / bottom / cross）查图集映射 JSON（`packs/*/textures/atlas/block_atlas.json`，经 `Mc.world.block_material` 的 meta `atlas_map` / `atlas_grid` 注入）得 6 格，无映射回退占位 hash 格；shader 新增 `tint_color`（COLOR.a > 0.5 的格乘色）与 `alpha_scissor`（贴图 alpha 裁切，树叶 / 玻璃 / 花草有孔）。`scan()` 与桥协议不变。

- R2-08：`COLOR.a` 语义由 tint 标志改为着色类 / 8（见下表）；`emit / build` 的 `opts` 新增 `tint_face`（每 def `PackedInt32Array(6)` 着色类，面序同 pal_cell）、`fluid`（`PackedByteArray`，1 = 流体：侧面格内 V 取 [1/9, 1]，顶底面全格）；两项缺省 → 输出与旧口径逐字节相同。色值不进顶点：shader uniform `tint_colors[8]` + `tint_count`（包给）。shader 删 `tint_color` uniform，新增 `water_anim: vec4`（首帧格 u / v、格边长、帧布局列数；边长 0 = 无水动画）与 `water_frame: float`（当前帧 = 第 k 帧，帧格 = 首帧格 + (k % cols, ⌊k/cols⌋)，片元 UV 落首帧格内时偏移到帧格）。来源：streamer 经 `Mc.world.block_material` 的 meta `tint_face`（包注入）与 `_pal_table(sec, "fluid")`。`scan()` 与桥协议不变（tint / UV 全在 GDScript emit）。

| 属性 | 类型 | 语义与范围 |
|---|---|---|
| POSITION | Vector3 | 区段局部坐标，分量 ∈ [0,16]（整数角点，区段原点见下） |
| NORMAL | Vector3 | 6 常量之一（±X/±Y/±Z 轴向单位向量） |
| COLOR.r | float | 面朝向邻格的方块光 block/15 ∈ [0,1] |
| COLOR.g | float | 面朝向邻格的几何天光 sky/15 ∈ [0,1]（邻格越界 → `sky_border / block_border[f·256 + u + 16·v]`） |
| COLOR.b | float | AO ∈ [-0.2,1] = 1 − 0.2 × s，s = 2 × 三邻固体数（与 W0-06 参考网格器逐顶点相等所要求的口径；参考实现把三邻计数重复累加一次，故最暗 = −0.2） |
| COLOR.a | float | 票 R2-08 起：**着色类 / 8**（0 不着色、1/8 grass、2/8 foliage、3/8 water；shader 解码 kind = floor(a·8 + 0.5)，乘 `tint_colors[kind]`，kind ≥ tint_count 不着色）。取值 = 该 def 该面的着色类（`opts.tint_face` 0 / 1 / 2 / 3）；类 0 → a = 0。Godot 把顶点色按 8 位落 mesh（RGBA8）：k/8 → round(32k/255)，floor(·8+0.5) 仍精确还原，故**不得**在 a 里编码高于 ~3 位的量（24 位 RGB 编码实测被量化破坏）。着色表缺省时回退旧口径 pal_tint[idx] ∈ {0,1}（1 → kind 8 ≥ tint_count → 不着色） |
| TEX_UV | Vector2 | 图集归一化坐标 = (格起点像素 + 0.5 + frac × 15) / (atlas_grid × 16)；frac 为角点在面 u/v 轴上的 0/1（票 R2-02 取向：侧面 v 翻转、+X / −Z 面 u 翻转 → 贴图对观察者正立不镜像；±Y 面不翻） |
| TANGENT 等 | — | 不输出（ARRAY_MAX 长数组其余槽为 null） |

## 图集与面序

- 图集（atlas_grid × atlas_grid）格 ×16px，缺省 16×16 格 = 256×256；格号 cell = 格行 × atlas_grid + 格列；UV 格起点像素 = (格列 × 16, 格行 × 16)。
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

## shader 承诺（internal/chunk_material.gdshader）

- uniform：`atlas: sampler2D`、`sky_factor: float`（0–1）、`alpha_scissor: float`（R2-02，缺省 0.5）、`tint_colors: vec4[8]` + `tint_count: int`（R2-08，缺省 0 = 不着色）、`water_anim: vec4`（R2-08，缺省 0 = 无水动画）、`water_frame: float`（R2-08，缺省 0）。`tint_color`（R2-02）已于 R2-08 删除。
- 片元最终光：`light = max(COLOR.r, COLOR.g * sky_factor) * COLOR.b`；`ALBEDO = texture(atlas, uv).rgb × tint_colors[kind]（kind = floor(COLOR.a·8 + 0.5)，0 < kind < tint_count 时）× light`；uv = 落水首帧格内的片元偏移到当前帧格，否则 = UV；`ALPHA = tex.a` + 裁切。

## 区段原点（世界坐标）

`(cx*16, sy*16 − 64, cz*16)`；顶点为区段局部 0..16，由 MeshInstance3D 平移落位。
