# M3-01 非满块几何、半透明渲染通道与精确子 AABB 碰撞/DDA

## 目标
在不改动 `chunk_mesher.gd`（保持 `bridge-parity` 零漂移）的前提下，补齐非满块（半砖、楼梯、栅栏、门、活板门、梯子等）的数据驱动形状表、`custom` / `variants` 旋转网格构建、独立半透明渲染通道（水/冰），以及精确子 AABB 物理碰撞与 DDA 射线穿透。

## 契约

1. **形状表模块（新建 `godot/mc_engine/internal/block_shapes.gd`，无 `class_name`）**：
   - `static func boxes_for(state: McBlockState) -> Array[AABB]`：
     - 空气 / `def == null` / `def.is_fluid` / `def.hitbox == "none"` → 返回 `[]`。
     - `def.hitbox == "full"` 且 `def.render_kind != &"box"` → 返回 `[AABB(Vector3.ZERO, Vector3.ONE)]`。
     - 其余查 `Rule.value(&"block_shapes")`（`Dictionary`）：
       - 优先按变体键查找（如 `hitbox + ":" + type`、`hitbox + ":open"` / `hitbox + ":closed"`、`hitbox + ":top"` / `hitbox + ":bottom"`），回落到 `def.hitbox`。
       - 每个形状条目为 `[x0, y0, z0, x1, y1, z1]`（归一化 0..1）数组；转换为 `AABB(Vector3(x0, y0, z0), Vector3(x1 - x0, y1 - y0, z1 - z0))`。
       - 若 `state` 含 `half == "top"` 且未命中显式 `:top` 键，则沿 Y 镜像 `[y0, y1] → [1 - y1, 1 - y0]`。
       - 若 `state` 含 `facing` 属性（默认基准朝向 `"north"`）：`"east"` 顺时针 90° `(x,z)→(1-z,x)`、`"south"` 180° `(x,z)→(1-x,1-z)`、`"west"` 270° `(x,z)→(z,1-x)`（重算 min/max 保持正尺寸）。
   - `static func is_full_cube(state: McBlockState) -> bool`：仅当单盒覆盖 `[0,0,0]..[1,1,1]`（容差 `0.001` 以下或精确相等）时返回 `true`。
   - `static func ray_hit(from_local: Vector3, dir: Vector3, max_t: float, boxes: Array[AABB]) -> Dictionary`：
     - 射线与所有子 AABB 做 Slab 相交测试，返回最近 `t ∈ [0, max_t]` 的 `{"hit": true, "t": t, "normal": n}`；全部未命中返回 `{"hit": false}`。

2. **自定义网格器与半透明着色器（新建 `godot/mc_engine/internal/custom_mesher.gd`、`godot/mc_engine/internal/chunk_translucent.gdshader`）**：
   - `chunk_translucent.gdshader`：`shader_type spatial; render_mode unshaded, blend_mix, depth_draw_opaque, cull_disabled;`；声明与 `chunk_material.gdshader` 同名的 `atlas` / `sky_factor` / `tint_colors[8]` / `tint_count` / `water_anim` / `water_frame` uniform，并加 `uniform float translucent_alpha = 1.0;`（或以顶点色/uniform 控制透明度，**不使用 `ALPHA_SCISSOR_THRESHOLD`**）。
   - `custom_mesher.gd`（无 `class_name`，零 T8 seam）：
     - `static func build_custom(sec, sky_border: Array, block_border: Array, atlas_map: Dictionary, atlas_grid: int) -> Dictionary`：
       - 扫描区段中 `render_kind == &"custom"` 的格子，按以下优先级产网格（顶点契约同 `VERTEX_CONTRACT.md`：`VERTEX / NORMAL / COLOR / UV / INDEX`）：
         1. 若 `def.variants` 中有条目 `{props: Dictionary, scene: PackedScene / String, rot_y?: float}` 且 `props` 全匹配 `state`，加载其 `scene`（或 `def.visual`），遍历 `MeshInstance3D` 子节点，将局部三角变换至格内并按体素光着色输出；
         2. 否则按 `_BlockShapes.boxes_for(state)` 逐子盒输出六面，贴图格号取 `ChunkMesher.face_cells(def.id, false, atlas_map, atlas_grid)`，UV 按子盒在 `[0,1]` 上的起止范围裁切。
       - 返回 `{"solid": arrays, "translucent": arrays}`（若方块 id 在 `Rule.value(&"translucent_alpha")` 中则输出到 `translucent`，否则 `solid`）。
     - `static func split_translucent(sec, decor: Array, solid: Array) -> Dictionary`（或在 `streamer.gd` / `custom_mesher.gd` 中为 `translucent_alpha` 登记的流体/立方方块如 `minecraft:water` / `minecraft:ice` 单独产出 `translucent` 表面，避免水/冰落进 alpha-scissor 表面）：
       - 零包 `translucent_alpha == {}` 时返回空表面，`solid` / `decor` 与既有完全一致。
     - `static func sub_collision_boxes(sec) -> PackedFloat32Array`：收集区段内所有非满块（`not is_full_cube` 且 `boxes_for` 非空）的世界区段局部盒体 `[x+x0, y+y0, z+z0, x+x1, y+y1, z+z1]`。

3. **接线（`internal/streamer.gd`、`internal/chunk_view.gd`、`internal/collision_builder.gd`、`internal/volume_dda.gd`）**：
   - **严禁修改 `internal/chunk_mesher.gd`**（保持 `bridge-parity` 零变动）。
   - `streamer.gd`：
     - `_pal_table` 中 `render_kind == &"custom"` 在 `opaque`/`solid` 置 `0`（不遮挡相邻满块面，不走 `chunk_mesher`）；
     - 若方块 id 在 `Rule.value(&"translucent_alpha")` 字典中：水/冰等半透明块从 `chunk_mesher` 的 `decor`/`solid` 切分或由 `custom_mesher` 生成至 `result["translucent"]`（注意：冰/玻璃仍是碰撞实心，故 `solid_pal` 仍标 `1`，只改渲染通道！）；
     - 调用 `_CustomMesher.build_custom` 合并进 `result["solid"]` 与 `result["translucent"]`，并挂 `result["sub_boxes"] = _CustomMesher.sub_collision_boxes(sec)`。
   - `chunk_view.gd`：
     - 支持 `result.get("translucent")` 作为独立 `MeshInstance3D`（或额外 surface + `surface_set_material`）挂载半透明材质（共享/同步 `Mc.world.block_material` 的 `atlas` / `sky_factor` / `tint_colors` / `water_anim` / `water_frame` 参数）；
     - 碰撞构建：在贪婪合并 `boxes` 之后，追加 `result.get("sub_boxes")` 的精确 `BoxShape3D` 到同一 `StaticBody3D`（即使 `nv_solid == 0` 只要 `sub_boxes.size() > 0` 也建碰撞体！）。
   - `collision_builder.gd`：新增 `static func sub_box_count(sub_boxes: PackedFloat32Array) -> int` 等纯静态辅助，不改变既有 `solid_bitmap` / `merge` 签名与行为。
   - `volume_dda.gd`：
     - 满块与流体路径 100% 不变；
     - 遇到 `hitbox != "full"` 且 `hitbox != "none"` 且非流体方块时，调用 `_BlockShapes.boxes_for(state)` 与 `_BlockShapes.ray_hit(from - Vector3(pos), dir, max_dist, boxes)`；命中即以精确 `from + dir * t` 与 `normal` 返回；未命中（射线穿过空隙）继续步进！
     - 起点所在格本身是非满块时也走同一 `ray_hit`（不误判立即命中空隙）。

4. **代码与门禁铁律**：
   - 零注释（T9）、零公开 API 增员（T1）、零新 T8 seam、T3 引擎仅用 `global_allow` 字面量（`0, 1, -1, 2, 3, 4, 6, 8, 15, 16, 20, 60, 255, 1000, 0.5, 1.0`；注意 `0.0` 不在白名单，改用 `0`）、`internal/` 零 `class_name`、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_nonfull_geometry.gd`（零注释，`_WorldReset.reset_all` 隔离）：
1. **形状表与旋转/翻转**：`slab` 下半 `[0..0.5]`、上半 `[0.5..1]`、`double` 满盒；`stairs` 四朝向 `facing`（`north/east/south/west`）与 `half=top` 各得 2 个不重叠子 AABB 且旋转对称；`door` `open=false` vs `open=true` 盒体切换到侧边；零包 `block_shapes == {}` 时返回空。
2. **自定义网格构建**：区段内放置 `render_kind == &"custom"` 的半砖与楼梯方块，生成非空顶点数组且满足 `VERTEX_CONTRACT` 顶点色范围；带 `variants` 旋转的 `PackedScene` 方块按匹配属性产出变换后顶点。
3. **半透明渲染通道**：配置 `translucent_alpha = {"minecraft:water": 0.72}` 后，含水区段产出独立 `translucent` 表面（使用 `chunk_translucent.gdshader` 且无 alpha-scissor）；零包下无 `translucent` 表面。
4. **精确子 AABB 碰撞**：含下半砖与栅栏的区段在 `ChunkView.sync_section` 后于 `StaticBody3D` 下生成高度 0.5 的半砖 `BoxShape3D` 与窄柱 `BoxShape3D`（无 trimesh 回落）。
5. **精确子 AABB DDA**：水平射线高 `y = 0.75` 射向下半砖（高 0.5）→ 穿透半砖命中后方满块；水平射线高 `y = 0.25` 射向同一下半砖 → 精确命中半砖且法线正确；楼梯缺口同理穿透。

## 不要做
- 不修改 `chunk_mesher.gd`、`mc_world.gd`、`mc_player.gd`、`mc_entity.gd`、`block_updates.gd`、`rule_defaults.gd`、`rules.json`。
- 不运行 Godot / GUT；只写代码 + `npm run test:fast` + `npm run lint:gd`。

## 实测记录（2026-12-12，施工 glm-5.3-flash / 审查与验收 glm-5.4）

- 审查修复 6 处：`volume_dda.gd` 补齐子 AABB 未命中时的穿透继续步进并改用完整 `max_dist` 预算；`chunk_view.gd` 修正半透明子节点 `tmi.position = Vector3.ZERO`（消除双倍 `world_y` 偏移）并补 `sync_translucent` 随 `mc_world._on_tick` 同步 `sky_factor` / `water_frame`；`custom_mesher.gd` 修正 `merge_surface` 基顶点数偏移与 `UV2` 长度对齐、修正 `_emit_boxes` 块光/天光通道互换、修正 `_emit_scene_cell` 根 `MeshInstance3D` 与 `Transform3D` 旋转乘法、修正 `_route` 累加而非覆盖 `trans` 表面；`test_nonfull_geometry.gd` 修正 `_end_pack` 双参及 `before_each` 恢复默认 `_shapes`。
- 实测：`test_nonfull_geometry.gd` **18/18 全绿**、`test_volume_dda.gd` / `test_chunk_mesher_contract.gd` / `test_fluid_engine.gd` / `test_play_scene.gd` 全绿；`chunk_mesher.gd` 零字节改动、`bridge-parity` 全绿、`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

