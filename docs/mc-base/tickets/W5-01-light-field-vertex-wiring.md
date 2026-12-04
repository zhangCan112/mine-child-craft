# W5-01 光照场（天光几何值）+ 顶点烘光接线（邻格采样）
> 依赖：W4-05 合入（`mc_world.gd` getter-only 口径）· 预估 1.5 d · 上游：m1-w5-plan §1.1（天光 / 顶点烘光段）· spec §2.2 M1-04 行 · §8.3 光照行（S-23）· V#48 · API §3.1（`get_sky_light`）· §5 顶点契约 · 对应验收 B1 · 写域 = A 线

## 目标
修掉"地形全黑"（`test-results/hud/hud_play.png`：mesher 取**本格**光照，而高度图以下天光为 0）：① 新 `internal/light_engine.gd` 替代 W1 占位 `sky_light.gd`——天光几何值按 `light_opacity` 自顶向下衰减（水 / 树叶 −1，V#48），仍为纵向直灌；② `chunk_mesher.emit()` 改**邻格采样**，`streamer` 构建光照边界数组——顶点 `COLOR.r / g` = 面朝向邻格的光照；③ `edit` 后天光列重算 job + 变化区段推 mesh（方块光 BFS 归 W5-02，本票 `block_apply` 只做"全 0"占位）。

## 契约
1. `internal/light_engine.gd`（全 static、无 class_name、模块头含「## 可测性:」）：`const MAX_LEVEL := 15` · `static pal_opacity(sec) -> PackedByteArray`（调色板索引 0 = 空气 → 0；其余查 `Mc.blocks.get_def(id).light_opacity`，未注册 → 15）· `static sky_apply(col) -> void`（逐非空区段、逐列 x/z、ly 15→0：`op ≥ 15 → lvl = 0`，否则 `lvl = max(0, lvl − op)`，**先更新再写** `sec.sky[i] = lvl`；区段为 null 时 lvl 不变）· `static sky_recolumn(world, col, lx, lz) -> Dictionary`（重算单列跨 24 区段，返回有变化的 `{sy: true}`）· `static block_apply(_world, c) -> Dictionary`（**本票占位**：该列非空区段 `block_light` 全 0，返回 `{}`；W5-02 换 BFS）· `static relight(world, c, cols: Array) -> Dictionary`（对 cols 内各列 `sky_recolumn` + `block_apply`，合并返回变化区段集合）。
2. 删 `internal/sky_light.gd`（含 `.uid`）；`streamer._gen_commit` 改调 `LightEngine.sky_apply(col)`。
3. `streamer._light_job(cx, cz)`：前置 `col.state ≥ LIT && _neighbors_generated(c)`，不满足 → 重推自身一次（第二次仍不满足 → 放弃，`_push_mesh_jobs` 兜底）；读并清 `Mc.world._light_cols[c]`（本列待重算的局部 (lx, lz) 集合）→ `changed = LightEngine.relight(...)` → 每个 sy：`sec.dirty_mesh = true`、列 ≥ MESHED 则 `_queue_mesh(c, sy)`。
4. `mc_world._mark_dirty_and_queue` 末尾：`_light_cols[c][Vector2i(lx, lz)] = true` + `_scheduler.push(_LANE_EDIT, "light:%d,%d" % [c.x, c.y], _streamer._light_job.bind(c.x, c.y))`（调度器按键去重 ⇒ 同区块多次 edit 合一 job、列集合累加）；`_begin/_end` 清空 `_light_cols`。
5. `chunk_mesher.gd`：`emit(recs, vox, pal_tint, pal_cell, sky, block, sky_border, block_border)`——面 f 的邻格 `(x,y,z)+法线`：在区段内 → `sky[i + off]`（`off = nx + 16*(nz + 16*ny)`）；越界 → `*_border[f·256 + u + 16·v]`（(u, v)：±X = z, y；±Y = x, z；±Z = x, y，与 `scan` 的 `border` 布局同）；`build(...)` 同步加两参；`tools/bench_meshing.gd` / `tools/bridge_fixture.gd` 调用处补参。
6. `streamer._build_light_border(c, sy) -> Array[2]`：4 水平邻列同区段 + 本列上下区段；邻区段空 → 天光按 heightmap 口径（`wy ≥ heightmap` 15 / 0）、方块光 0；世界顶以上天光 15、底以下 0；`_mesh_request` 加 `"sky_border"` / `"block_border"`。
7. `tests/unit/helpers/reference_mesher.gd` 同步邻格采样（边界面取传入 border，缺省 0）；`public/VERTEX_CONTRACT.md`：面光照一句改为"COLOR.r / g = 面朝向**邻格**的方块光 / 几何天光"+ 变更记录行。
8. T3：`light_engine.gd` 只用全局允许字面；`streamer.gd` 需 `256` 时登记 `file_allow`；引擎不写树叶 / 水的 opacity（来自 def）。

## 验收
1. `--import` 零错误；`npm test` 全绿（T1 M 177 / D 54 不变、T2、T3、module-header 含新文件；`node --test test/mc-engine/bridge-parity.test.js` 绿——scan 不变）。
2. `GUT(unit/test_light_engine.gd)`（`plain_blocks` 夹具 + 自建列）：① 纯空气列全 15；② 顶层草方块：本体 0、上方 15；③ 两层树叶：14 / 13、其下空气 13；④ 三层水 14 / 13 / 12、水下沙 0；⑤ 石头封顶下方全 0；⑥ `sky_recolumn` 挖掉树叶 → 下方回 15、变化集合 = {该区段}；⑦ 未注册 id 视作不透明。
3. `GUT(unit/test_chunk_mesher_contract.gd)`：顶面 COLOR.g = 上格 sky/15（夹具 y≥5 为 15 → 顶层块顶面 g = 1.0）；侧面取侧格；边界面取 `sky_border`（构造与内部不同的值验证）；`test_reference_equality / determinism / winding / uv_cells / water_decor / border_faces` 回归绿。
4. `GUT(unit/test_light_edit.gd)`：列 READY 后 `edit` 挖掉树叶 → ≤ 2 物理帧内该区段重新网格（view `sync_section` 计数）且 `get_sky_light(下方格) == 15`；同区块连续 5 次 edit 不同列 → 1 个 job、5 列都重算（白盒 `_light_cols`）；`GUT(unit/test_streaming.gd)` 回归绿。
5. `DESK(hud_shot.gd -- --scene=play)` → `hud_play.png`：脚本内像素断言画面下半（地面带）平均亮度 > 0.15（改前 ≈ 0），目检天空 / 地面可分辨。
6. 票尾 `## 实测记录`：用例数、亮度改前 / 改后、fixture 是否重生成、偏差。

## 不要做
- 不做方块光 BFS / `lit` / `sky_factor` 写入 / 有效天光 / `do_daylight_cycle`（W5-02）；不做横向天光、定向不透明度、日月星空（M2）。
- 不改 `scan()` 与桥协议（JS 不动）；不动 `mc_player.gd` / `mc_clock.gd`；不改 `get_sky_light` 语义（有效值归 W5-02）。

## 提示
- 空区段不分配光照数组：朝上 / 朝下的面若采到空区段 → 由 `sky_border` 给 heightmap 口径值；`get_sky_light` 空区段路径现状保留。
- 光照 job 在调度器 `_process` 跑、mesh job 亦然：测试统一 `await` ≥ 2 个 `physics_frame` + 1 个 `process_frame` 再断言。
- 自建列参照 `test_chunk_column.gd`（`Mc.world._put_column` + `GENERATED`）；要走重建路径须先把列推到 READY（`_push_mesh_jobs`）。
- `pal_opacity` 每次重算开销小（调色板 ≤ 255），别缓存跨 tick。
- `hud_shot.gd` 已有读回图像工具（W4-01）：亮度 = RGB 均值；容差同 W4-01 口径。

## 实测记录
（2026-12-04 续做，impl-w5-01b；上一位实现者半成品基础上收尾）

- 用例数（全量 GUT，修复 held_item 悬挂订阅后）：Scripts 43 / Tests 257 / Passing 255 / Failing 2（当时仅剩 test_held_item 自身 parse 错误，修复后复跑见下）；本票三文件：test_light_engine 8/8、test_chunk_mesher_contract 9/9（含新 test_neighbor_light / test_border_light）、test_light_edit 2/2、test_streaming 9/9、test_held_item 2/2（隔离复跑）。
- 亮度改前 / 改后：改前 hud_play.png 画面下半平均亮度 **0.0408**（地形全黑，仅天空灰）；改后 **0.8172**（> 0.15 断言过，HUD_SHOT_OK，天空 / 地面可分辨，AO 层次可见）。截图 `godot/test-results/hud/hud_play.png`。
- 全黑根因有两个：① mesher 本格采样（本票契约 5 修复，探针实证地表区段 build 输出 gmax=1.0 / gmean=1.0）；② `chunk_material.gdshader` 未声明 `render_mode unshaded`——无场景灯时 ALBEDO 被 PBR 零光照吞掉（补 unshaded 一行 + 注释；光照全在顶点色语义本就不该吃场景灯）。
- 悬挂订阅修复：`held_item.gd` 记 `_edit_sub` 并 `_exit_tree` 退订（Mc.clock / Mc.input 同步断开）——每个 start_world 泄漏一条 block_edited 死 handler，后续用例 emit 时触发引擎错 `slot >= slot_max` → GUT "Unexpected Errors" 连坐 11 个脚本；修复后全量 11 → 2 → 0。
- fixture：`bridge_fixture.bin` 已由前任按 sky_border/block_border 各 6×256 扩档重生成；`--import` 修 BOM（前任留下的 probe_*.tscn 带 BOM 致 Parse Error，去 BOM 后 `--import` 零错误 exit 0）后零错误。
- 时序（验收 4）：挖树叶后 `_wait_frames(2)` 内下方天光回 15 且区段顶点数变化（test_dig_leaf 绿）；5 次 edit → `_light_cols` 恰 1 键 5 列、调度器同键 1 job、结算后清空（test_five_edits_one_job 绿）。
- 偏差：临时探针 `tools/probe_light_tmp.gd/.tscn`、`tools/probe_play_tmp.gd/.tscn`（前任调试用）已删；`probe_*.tscn` 的 BOM 即 `--import` 报错来源。`node --test test/mc-engine/*.test.js` 39 tests / 37 pass / 1 skip（bridge-parity 绿）；`npm test` 终跑结果见下方追加记录。
- `npm test` 终跑（held_item 退订 + shader unshaded 落盘后）：**tests 3441 / pass 3439 / fail 0 / skip 2，exit 0 全绿**（含 GUT 全量、T1–T4 门禁、bridge-parity、boot 冒烟）。
