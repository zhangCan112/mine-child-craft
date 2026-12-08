# R2-04 缺面（草檐背面露天空）与树叶太透：PO 试玩反馈两项
> 依赖：无 · 预估 1 d · 实现者 fix-holes-leaves-a（树叶，额度耗尽中断）→ fix-holes-leaves-b（续做）· 上游：PO 试玩反馈截图 · 对应验收 ①②

## 目标
① 截图里草檐下露出一块天空色矩形（真缺面）：列界处的面被错误剔除。② Java 精致图形树叶叶|叶不剔共享面，此前按实心互剔 → 树冠太透。

## 契约
1. **缺面根因（①）**：`streamer._build_border` 取邻列实心性时取成**远层**（`nx = [15, 0]` / `nz = [15, 0]`：+X 邻列取其 x=15、−X 取 x=0），而面的真实邻格是邻列的**邻接层**（+X 邻列 x=0 / −X 邻列 x=15，±Z 同理，与 `_build_light_border` 的 `lx / lz` 同口径）。后果：列界处剔面依据 = 16 格外的实心性——地形在 16 格内起伏处（台阶 / 檐下 / 挖洞）该画的面被剔 → 看穿世界外壳到天空；反之多画藏面。修复 = 改取邻接层。`scan()` / 桥 wire 不变（border 值由 GDScript 侧产出）。
2. **附带缺陷**：区段被挖空（`set_block` 全空气回收为 null）后 `_mesh_commit` 不同步视图 → 旧 MeshInstance3D + 碰撞残留成幽灵面。新增 `chunk_view.clear_section(sy)`，`_mesh_commit` 在 `section_at(sy) == null` 时调用。
3. **树叶（②）**：`McBlockDef.cull_self: bool`（缺省 true；W11-01 冻结预算内 +1 字段，D 55 → 56，lead 授权）；值住包数据（`vanilla_blocks.json` oak_leaves=false，bake 脚本 `NO_CULL_SELF`）。引擎 `_pal_table("opaque")` / `_section_solid`（→ border）三态：0 透明 · 1 实心 · 2 分层实心；`chunk_mesher.scan`：`nb != 0 and not (op == 2 and nb == 2)` 才剔（叶|叶两侧都画，叶|石互剔，叶对其他方块遮挡 / AO / 光照不变），AO 三邻 `mini(·, 1)` 钳位防 2 溢出 2 bit 字段；solid 仍 0/1（叶走 solid 顶点流）。JS 桥 scan 同口径（镜像）。旧 0/1 夹具输出逐字节不变。
4. **编辑重建范围（排查结论：无缺陷）**：`_mark_dirty_and_queue` 对列界（x/z = 0|15）与区段界（y = 0|15）邻区段均已标脏并推 job（`_dirty_neighbor` → `_queue_mesh`，键去重与首批共存正确）；`_mesh_job` 在 job 运行时才组 request，读到的邻区段 ids 为编辑后值。缺面不来自陈旧重建。

## 验收
1. GUT `test_streaming` 新增 3 用例：`test_dig_hole_faces_across_chunk_border`（沿 x 挖 1×1×2 跨列界 → 邻列背面 + 两侧洞顶 / 洞底 / ±Z 壁面顶点 ≥ 4；`_build_border` 根因锁：+X border 取邻接层空气 = 0、未挖格 = 1；夹具含「远层立柱实心」复现件，修复前必红）、`test_dig_hole_faces_across_section_border`（竖挖跨 sy 20|21 → 洞底面在 sy 20、洞顶面在 sy 21、两侧壁分落两区段）、`test_dig_out_section_clears_view`（独块区段挖空 → 顶点 0、节点释放）。
2. GUT `test_chunk_mesher_contract` 新增 `test_layers_cull_self`（叶|叶 12 面、叶|石互剔 16 面、旧口径对照 10 面）、`test_layers_border_and_ao`（border 2 跨区段叶|叶不剔、border 1 剔、3×3×3 叶块 AO 钳位无溢出）；`test_vanilla_pack` 新增 `test_leaves_cull_self_flag`（包旗标 + `_pal_table` 三态 + `_section_solid`）。
3. JS parity 锁：`bridge-parity` 新增「R2-04 JS scan 三态」与 GUT 同夹具同预期；`mesh_gen_bridge` 自检夹具 border / opaque 含 2 值。
4. `npm run lint:gd` 零命中；`npm run test:fast` 绿（fixture SHA 项待 Godot 窗口重生成，见实测）；窗口后 `npm run test:gut` 全绿 + 桌面挖洞截图目检无天空矩形、树冠不透。

## 不要做
- 不回退前一位实现者的 `cull_self` 工作；不碰 addons/；不 git 提交；不动 R2-03 票文件（frame_scheduler / light_engine / spawn_engine / hud_debug）；`streamer.gd` 仅改 `_build_border` 两行 + `_mesh_commit` 空区段分支（+ 前人的 `_pal_table` 三态）；MC 数值只住 VanillaPack；T8 基线不升。

## 提示
- 三态只进 `pal_opaque` / `border` 字节，不进桥 wire；旧 fixture（全 0/1）输出不变，但 `chunk_mesher.gd` sha 变了 → 须按 W10-01 / R2-02 先例重生成 bridge fixture。
- `_build_border` 修的是"取哪一层"，u/v 轴向（±X u=z v=y / ±Y u=x v=z / ±Z u=x v=y）原本正确、未动。

## 实测记录
- 静态分析（2026-12-08，fix-holes-leaves-b）：逐轴推导 `_build_border` 索引 `sx[nx + 16*(u + 16*v)]`（i = x + 16*(z + 16*y)）得 x = nx[side]，side 0（+X 邻列）取 15 = 远层；`_build_light_border` 同位置 `lx = 0` = 邻接层 → 两表不一致坐实根因。截图症状吻合：天空矩形为单格竖直面（列界处该画面被剔，视线穿世界外壳到天空）。
- `npm run lint:gd`：Success（本票改动后）。
- `npm run test:fast`（不跑 Godot 的第一阶段）：红 = ① `W2-07 fixture 参考文件 SHA 未漂移`（chunk_mesher.gd 已改，待 Godot 窗口跑 `godot --headless --path godot res://tools/bridge_fixture.tscn -- --sections=16 --chunks=9` 重生成）② `t3-zero-pack-numbers` 6 条命中全在 R2-03 票文件（hud_debug 1000.0 / light_engine 2147483648·9 / spawn_engine 12·25），非本票；其余（T1 / T2 / T4 / T8 / 模块头 / parity scan / molang）绿。
- Godot 实测（2026-12-08 第二阶段，Godot 4.7.2，Godot 窗口归本票；PO 试玩实例 pid 30704 未动）：
  - GUT 断言名修正：`test_streaming.gd` 14 处 `assert_ge`（GUT 不存在 → 整套静默丢弃）改 `assert_gte`；面存在性判据改**法线匹配**（原按平面计顶点会被相邻面角点凑数 → 侧壁断言假阳性），夹具墙改 z 6..8（洞格两侧有实心壁）。`test_edit_during_first_mesh_keeps_pending` 因 R2-03 把进网格前光照改成独立 `_prelight_job`（冻结调度器下不跑）而红 → 用例内手动跑 `st._prelight_job` 后再断言（非本票缺陷，最小适配）。
  - `GUT_SELECT=test_streaming,test_chunk_mesher_contract`：12/12 + 15/15，0 失败（test_streaming 158 s）。
  - bridge fixture 重生成（`bridge_fixture.tscn -- --sections=16 --chunks=9`，1 088 937 B）→ parity 锁绿；`npm run test:fast` **63/63**（t3 红项已由 R2-03 自行修平）；`lint:gd` Success。
  - 挖洞截图探针：`hud_shot.gd` 新增 `--scene=hole`（出生列东邻立跨列界墙 + 远层立柱，在 c 列挖 2 高 × 1 宽 × 2 深洞、洞底火把、相机站洞口朝 −X；判据 = 屏心 60×60 天空色像素 = 0；`--legacy=1` 用修前远层 border 重网格作对照，判据反转 = 须见天空）。
    - 修后 `godot/test-results/hud/hud_hole.png`：HUD_SHOT_OK，sky_px=0 —— 洞背面 / 两侧壁 / 顶底全为石头面，无天空。
    - 修前对照 `hud_hole_legacy.png`：sky_px=1997 —— 背面被剔、视线穿世界外壳，**天空色矩形 + 远处地形，与 PO 截图同症状**。
  - 面数诊断（法线匹配，修后）：B 背面 +X 8 顶点、c 洞顶 / 洞底各 6、±Z 侧壁各 12。
