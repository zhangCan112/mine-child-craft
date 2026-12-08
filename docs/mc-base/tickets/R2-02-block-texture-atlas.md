# R2-02 区块贴图图集：PO 桌面试玩「画面全是白色」根因修复
> 依赖：无（W3-04 import-vanilla 抽取的 `packs/vanilla/textures/block/` 已在库）· 预估 1 d · 实现者 fix-texture-atlas · 上游：PO 试玩反馈 · 对应验收 ①②③④

## 目标
区块网格从占位图集切到原版方块贴图：桌面 `hud_shot --scene=day` 目检草顶绿、泥土棕、树干棕、树叶有孔；零包 / TrialPack 仍走占位图集缺省。

## 契约
1. **烘焙器 ①** `godot/tools/bake-block-atlas.mjs`（Node ≥ 20，零依赖，自带 PNG 编解码：色型 0/2/3/4/6、位深 1/2/4/8/16、非隔行；动画条带取首帧）：读 `blocks/vanilla_blocks.json`（方块序 + render_kind）+ `textures/block/*.png`，按分面表 FACES（缺省 `<name>.png`；grass_block / oak_log / crafting_table / furnace / sandstone / tnt / water / snow_block / bookshelf 显式；变体取第一张）合成 `textures/atlas/block_atlas.png`（≤ 256 槽 = 256×256，否则 512×512；RGBA8、无 mipmap，采样 nearest 由 shader `filter_nearest` 承担）+ `block_atlas.json`：`{"_meta": {size, grid, cell_px, png_sha1, png_bytes, blocks, slots, rects, transparent_pixels}, "<id>": {"top"|"side"|"bottom"|"front"|"cross": [u0,v0,u1,v1]}}`（归一化格矩形，同贴图去重共槽，透明通道保留）。`--verify` = 内存重烘（确定性编码）比对落盘 PNG / JSON sha1 + `_meta.png_sha1`。
2. **引擎 ②**：`chunk_mesher.gd` `emit / build` 末尾可选 `opts = {atlas_grid}`（缺省 16；512 图集 32），UV = (格起点 + ½ + frac×15)/(atlas_grid×16)；新增 `static face_cells(def_id, cross, atlas_map, grid) -> PackedInt32Array(6)`：按面槽（+Y top / −Y bottom / 其余 side；cross 取 cross 槽缺则 side）查映射得 6 格，无映射 id / 槽缺 → 占位 hash 格（与拆分前 cell 派生同口径）。`streamer._pal_table(sec, "cell")` 改经 `face_cells`；映射来自 **`Mc.world.block_material` 既有缝**（零新公开成员）：包 `_setup` 写 `set_shader_parameter(&"atlas", png)` + `set_meta(&"atlas_map", json)` + `set_meta(&"atlas_grid", grid)` + `set_shader_parameter(&"tint_color")`；`_mesh_request` 增 `atlas_grid`（整数，桥 wire 不含）；`mesh_gen_bridge` 两处 emit/build 透传 opts。`McWorld._ensure_atlas()`（`_ready` / `_begin`）：atlas 缝为空 → 写 `placeholder_atlas.make()`（零包 / 卸包回落）。`scan()` 与桥协议不变（parity 锁仍绿；chunk_mesher.gd sha 入 fixture 文件表 → 改后须按 W10-01 先例重生成）。
3. **UV 取向修正**（根因之外的隐藏缺陷，真实贴图才暴露）：Godot UV (0,0) = 图左上，面表 cv=0 在面底 → 原公式把侧面贴图上下颠倒（占位纯色不可见）。现侧面 v 翻转；+X / −Z 面 u 轴与观察者左右相反 → 翻转；±Y 不翻。VERTEX_CONTRACT.md 同步。
4. **着色 ③**：shader 新增 `tint_color: vec4`（缺省白）与 `alpha_scissor: float`（缺省 0.5）：`COLOR.a > 0.5` 的格乘 tint_color（`vanilla_blocks.json` 的 `tint` 字段 → pal_tint → COLOR.a）；贴图 alpha 裁切（树叶 / 玻璃 / 花草有孔；不透明像素不受影响）。VanillaPack 写 `_GRASS_TINT = plains 0x91BD59`（jar colormap 常数；草顶 / 树叶灰度贴图乘色）。**不做 colormap / 群系取色（M2）**。
5. **物品实体**：`mc_entity._atlas_cell` 有映射时取 place_block 方块 side 槽格（网格数读 meta），无 place_block / 无映射 → 不贴图（灰盒，与此前无 atlas 时一致）；无映射表（零包）→ 占位 hash 格。

## 验收
1. `node godot/tools/bake-block-atlas.mjs --verify` 绿。
2. GUT `test_chunk_mesher_contract` 新增 3 用例：`test_face_cells_mapping`（有映射落对应槽格 / 无映射与槽缺回退占位 / cross 槽）、`test_uv_orientation`（侧面正立、±X/±Z 不镜像、+Y 贴图顶 = 北）、`test_uv_atlas_grid`（32 格口径 UV 落格 400；缺省 opts 不同）；`test_vanilla_pack` 新增 `test_block_atlas_seam`（atlas 256×256 注入 / meta 映射含草三槽 / grid 16 / tint 色 / unload 置空摘 meta）。
3. 截图 `hud_shot --scene=day` 目检：草顶绿、泥土棕、树干棕、树叶有孔。
4. `npm run test:fast` + `npm run lint:gd` 绿；窗口后 `npm run test:gut` 全绿。

## 不要做
- 不加公开成员（T1 179 不动）；不碰 addons/；不改 `scan()` / 桥 wire；不做 colormap、变体贴图、`front` 槽朝向（furnace / crafting_table 正面 → M2）；不接 item 贴图图集（物品实体仍用方块 side 近似）；不 git 提交。

## 提示
- 图集 PNG 的 `.import` 手写（lossless、mipmaps off、detect_3d/compress_to=0 防 VRAM 压缩）；`.ctex` 由 Godot `--import` 生成（godot-headless.test.js 在 class cache 落后时自动跑）。
- 面表 `_FACE_DESC` 每面 26 int 不变；UV 翻转只动 cu/cv → frac 的映射，AO / border 轴向不受影响。
- 卸包后 atlas 置 null → 下次 `McWorld._begin` 回落占位图集（世界运行中卸包的窗口期不在本票）。

## 实测记录
- 烘焙（2026-12-08）：45 方块 / 55 槽（115 面槽矩形，54 423 透明像素）；`block_atlas.png` 256×256（grid 16）10 900 B，sha1 `c9f7870883ef292c27ad6750b1d94101ad97d091`；`block_atlas.json` 9 989 B；`--verify` OK。像素探针：草侧 上 [95,159,53] 绿 / 下 [121,85,58] 棕；草顶灰度 [148,148,148]（待 tint）；树叶 256 像素中 84 全透明（有孔）。6× 放大预览 `.scratch/r2-02/atlas_preview.png` 目检 55 槽贴图齐全、朝向正确。
- `npm run lint:gd` Success；`npm run test:fast` 唯一红 = `W2-07 fixture 参考文件 SHA 未漂移`（chunk_mesher.gd 已改，待 Godot 窗口重生成 fixture——W10-01 先例），其余全绿（T3 / T8 / 模块头 / parity scan 逐字节均绿）。
- 第一段（代码就绪、等 Godot 窗口）：GUT 3+1 用例、`hud_shot --scene=day`、fixture 重生成、`test:gut` 全量 → 窗口后补记于此。
- 第二段（2026-12-08 窗口，Godot 4.7.2）：`--import` 生成 `block_atlas.png.ctex`（.import 由 Godot 改写 uid/path）；fixture 重生成 2 次（chunk_mesher 定稿后）；`GUT_SELECT=chunk_mesher_contract,vanilla_pack` 22/22；`hud_shot` day / basic / night 三场景 OK（day ground_lum 0.0936、night 0.0304 + 火把光斑 0.2555）；`npm run test:fast` 62/62 绿；`npm run test:gut` 548 用例 / 72 套件 0 失败（wall 553 s）；`lint:gd` Success。截图 `godot/test-results/hud/hud_day.png`：草顶绿（tint）、泥土 / 草侧棕、树干棕、树叶有孔、水在。
- UV 取向实测校正（GUT 逐顶点 dump）：初版按面表推导的翻转面号有误，最终 **v 翻转 = 四侧面（+X −X +Z −Z）、u 翻转 = +X / −Z**，+Y 不翻（贴图顶 = 北）；判据 = 观察者站面外侧、贴图左 = 其左手侧。`test_uv_orientation` 六面逐顶点锁定。
- hud_shot 日 / 夜判据由 0.15 / 0.3 下调为 0.06 / 0.2：真实贴图后草顶 = 灰度贴图 × plains 草色（线性 ≈ 0.09）；`_capture_ground` 本就隐藏 HUD，与下条缺陷无关。

## 缺陷段（PO 复验「有时候方块透光 / 檐下全黑」）
1. **根因 A（整屏偏暗的元凶）**：HUD `WaterOverlay`（全屏 ColorRect (0.12,0.35,0.65,0.35)）场景缺省可见，而 `mc_hud._update_water_overlay` 只在「与缓存 `_water_shown` 不同」时写 visible → 陆地开局从未入水时覆盖全程可见，3D 整屏被蒙一层水色（线性拟合 out = 0.36·c + 常数）。探针 `tools/atlas_probe.tscn`（起世界后在相机前挂 chunk_material / StandardMaterial 对照 quad 并逐个开关 HUD 子节点）定位：隐藏该覆盖 → 天空由 rgb(82,119,186) 回 (120,166,255)。**修复**：覆盖比对改为与实际 `visible` 比（`mc_hud.gd`）+ 场景 / hud_root 建即隐藏；用例 `test_water_swim.test_overlay_hidden_on_land`（先置可见模拟缺陷态，陆地 2 tick 后必须隐藏）。
2. **根因 B（檐下 / 水边坡面全黑）**：M1 天光只有纵向直灌（W5-01），檐下面邻格天光 0 → light 0。**修复（提前 M1-04 横向传播）**：`light_engine.sky_spread(world, c)` —— 进网格前（`streamer._push_mesh_jobs`，4 邻列已生成）对中心区块跑一次 6 邻 BFS：种子 = 3×3 邻列直灌 15 且 y ∈ [h, hi] 的格（h = 本格高度图，hi = 本格与 4 水平邻格高度图最大值），next = lvl − max(1, op)，只写中心区块非空区段 `sky`（只升不降），边距 Dictionary + 边距剪枝同 `block_apply`；`relight` 后亦跑一次。用例 `test_light_engine.test_sky_spread_overhang`：石檐下首格 14、逐层 14（邻列同层直灌 15）、石本体 0、二次传播幂等。代价：test_streaming 139 → 190 s、test_spawning_ring 201 → 275 s（约 +37%，仍在 700 s worker 超时内；整列 BFS / 增量归 M2，`BASELINE_SEC` 待 lead 决定是否上调）。T8：`world._column_at` 收口为 `_col_of` 单处（light_engine 命中 4 → 1，只减不增）。
3. **排除项**：① alpha_scissor——烘焙器像素探针：不透明贴图（草侧 / 泥土 / 石）alpha 全 255，仅树叶 / 玻璃 / 花草有透明像素，裁切不出孔；② 边界面剔除：`scan` 越界填 1 + `_neighbors_generated` 前置 + 邻列 gen commit 重推，未改、无回归（test_streaming 9/9）；③ 水：静态水取 `water_still` 首帧、alpha 裁切下近似不透明，水侧面只对空气发面（W1 口径），PO 截图中「水在」且边界正确；④ AO/tint：顶点 dump 显示平地顶面 sky 15 / AO 1 占多数（40 667），tint 只乘草 / 叶，不产生天空色。
- 残余偏差：横向天光每格 −1（原版 15 直下不衰减已由直灌覆盖；对角列未加载时该列不参与种子）；世界运行中卸包后 atlas 置空到下次 `_begin` 之间为白（不在本票）；物品实体有 place_block 时取方块 side 槽贴图，纯物品仍灰盒；手持物 / 物品图标仍走各自 icon 贴图路径。
- 偏差 1：W2-01 的 `vanilla_blocks.json` **无** `textures` 字段（def 仅 tint bool）——分面表落在本烘焙器 FACES（包数据，不在 T3 扫描面），未回写方块表（bake-manifest sha 不动）。
- 偏差 2：tint 单色（草 = 叶 = plains 0x91BD59）：COLOR.a 仅 0/1 标记，草 / 叶分色与群系 colormap 记 M2。
- 偏差 3：水取 `water_still` 首帧，alpha 裁切下近似不透明（此前为占位纯色）；动画记 M2。
