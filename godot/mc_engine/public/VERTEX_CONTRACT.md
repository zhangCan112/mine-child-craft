# VERTEX_CONTRACT（W1-01 · W5-01）

`internal/chunk_mesher.gd` `static build(vox, pal_opaque, pal_solid, pal_tint, pal_cell, sky, block, border, sky_border, block_border) -> {"solid", "decor", "faces"}` 的顶点契约。

## 变更记录

- W5-01：COLOR.r / g 改为**面朝向邻格**的方块光 / 几何天光（本格 → 邻格采样）；新增 `sky_border / block_border` 入参（各 6 张 256，布局同 `border`）供越界邻格采样；`scan()` 与桥协议不变（JS 只做 scan）。

## 顶点属性（两个 surface 同构）

| 属性 | 类型 | 语义与范围 |
|---|---|---|
| POSITION | Vector3 | 区段局部坐标，分量 ∈ [0,16]（整数角点，区段原点见下） |
| NORMAL | Vector3 | 6 常量之一（±X/±Y/±Z 轴向单位向量） |
| COLOR.r | float | 面朝向邻格的方块光 block/15 ∈ [0,1] |
| COLOR.g | float | 面朝向邻格的几何天光 sky/15 ∈ [0,1]（邻格越界 → `sky_border / block_border[f·256 + u + 16·v]`） |
| COLOR.b | float | AO ∈ [-0.2,1] = 1 − 0.2 × s，s = 2 × 三邻固体数（与 W0-06 参考网格器逐顶点相等所要求的口径；参考实现把三邻计数重复累加一次，故最暗 = −0.2） |
| COLOR.a | float | tint 标记 = pal_tint[idx] ∈ [0,1] |
| TEX_UV | Vector2 | 图集归一化坐标 = (格起点像素 + 0.5 + frac × 15) / 256（½ 像素内缩防渗色）；frac 为角点在面 u/v 轴上的 0/1 |
| TANGENT 等 | — | 不输出（ARRAY_MAX 长数组其余槽为 null） |

## 图集与面序

- 图集 256×256、16×16 格，格号 cell = 格行 × 16 + 格列；UV 格起点像素 = (格列 × 16, 格行 × 16)。
- `pal_cell[idx]` = PackedInt32Array(6)，面序 **+X −X +Y −Y +Z −Z**；−1 = 缺省格（按格 0 处理）。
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

- uniform：`atlas: sampler2D`、`sky_factor: float`（0–1）。
- 片元最终光：`light = max(COLOR.r, COLOR.g * sky_factor) * COLOR.b`；`ALBEDO = texture(atlas, UV).rgb * light`。

## 区段原点（世界坐标）

`(cx*16, sy*16 − 64, cz*16)`；顶点为区段局部 0..16，由 MeshInstance3D 平移落位。
