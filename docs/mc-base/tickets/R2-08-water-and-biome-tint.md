# R2-08 画面两项：水面贴图 + 草顶生物群系着色（任务 6，M2 画面项）
> 依赖：R2-05（GUT user:// 沙箱）· 预估 1.5 d · 实现者 visuals-a（glm-5.3-flash；着色器/图集烘焙卡住超过 3 轮即停下报 lead 升 5.4）· 上游：PO 指令「先做 1、3、5、6」· 基准 Minecraft Java 1.21.4

## 目标
① 水面现在是纯色，接原版水贴图（静水动画帧）。② 草顶（及高草/树叶等 `tintindex` 面）按生物群系着色，不再是单一绿色。原版素材直接用（`E:\mc-assets\1.21.4\client-1.21.4.jar`，自用不发布）。

## 现状事实（lead 既往结论，动手前复核）
- 区块材质：`godot/mc_engine/internal/chunk_material.gdshader`（tint / alpha_scissor 已有），贴图来自 VanillaPack `textures/atlas/block_atlas.{png,json}`（`godot/tools/bake-block-atlas.mjs` 烘焙，45 方块 / 55 槽 256²）。
- `chunk_mesher.gd` `face_cells()` 查表 UV；顶点带 tint（R2-02 已接）。
- 渲染不是瓶颈（326 draw calls / 22 万图元）；**不得**为这两项显著增加 draw call 或每帧 CPU。

## 契约
### ① 水面贴图
1. 原版资源：`assets/minecraft/textures/block/water_still.png`（16×512 = **32 帧**，`.mcmeta` frametime **2**）+ `water_still.png.mcmeta`；着色口径（1.21.4 实测修正，原「乘固定系数 / V 取下半」为误记）：水是 `tintindex` 面，顶点色 = 群系 `effects.water_color`（`rendertype_translucent.json` ColorModulator = (1,1,1,1)，**无额外固定系数**；缺省 0x3F76E4）；静止水位高 14/16。本项目几何不改（顶面不降高），水格侧面贴图取格内 V ∈ [1/9, 1] 近似水位段、顶面全格——记为偏差。
2. 路线择一并在本票写明理由：(a) 图集加槽位（烘焙脚本重跑，动画靠图集帧图块 + 着色器按时间偏移 UV 行）；(b) 水单独材质（会增 draw call，需说明代价）。**优先 (a)。**
3. 动画时间源 = `Mc.clock`（游戏时间可暂停），不用 `TIME` 直接驱动，暂停时水面不动（原版同）。如成本过高可退一步用 `TIME` 并写明偏差。
4. 水体仍走现有透明/半透排序口径（`chunk_material` alpha 链路），不改 `cull_self`、不改面剔除规则。

### ② 草顶生物群系着色
1. 原版资源：`assets/minecraft/textures/colormap/grass.png`（含灰度化基图与overrides）；查清 1.21.4 的取色方式（温度/湿度 → 索引）与各生物群系 `grass_color` override。
2. 生物群系来源：先查引擎/包里现有的 biome 数据面（`glob` `*biome*`；没有则本票**只做接口与数据落点**，着色先用「按坐标查表」的单群系回退，并把缺口报 lead——**不要在本票新造地形生物群系生成**）。
3. 取色在**网格化期**算进顶点色（现有 tint 顶点通道），不在着色器里逐像素查图——零新增 draw call、零每帧 CPU。
4. 受影响面 = 原版 `tintindex` 标记的面（草顶、高草、树叶、藤蔓、糖蔗等），以 VanillaPack `blocks.json` 现有字段为准；缺字段的补字段（烘焙脚本产出，不手写 JSON）。

### 文档
- `docs/godot-reset/decisions-log.md` 追加决策（编号顺延）：水面贴图路线 + 着色落点（顶点色）。
- `godot/tools/bake-block-atlas.mjs` 用法注释更新；新烘焙产物一并提交说明里列出。

## 验收
1. **目检截图**：`godot/tools/hud_shot.gd` 或 `look_probe` 起场景，站在水边 + 草地上截图两张（修前/修后对照），放 `godot/test-results/`，本票内嵌路径。
2. GUT：网格化用例——草方块顶面顶点色 = 群系草色（夹具群系）、侧面不变、非 tint 面不变；水格 UV 落在图集水槽且 V 取水位段。
3. `npm run lint:gd` 零命中；`npm run test:fast` 绿。
4. **`chunk_mesher.gd` 一旦改动，须按 W10-01 / R2-02 先例重生成 bridge fixture**（`godot --headless --path godot res://tools/bridge_fixture.tscn -- --sections=16 --chunks=9`）并在 `bridge-parity` 补/改用例；JS 侧 `mesh_gen_bridge.gd` 的镜像逻辑同步。
5. 性能不回退：`perf_probe` 站立场景 draw calls 增幅 ≤ 5%，超预算帧比例不升（基线 `.scratch/mc-engine/perf-desktop.md`）。

## 不要做
- 不做草侧叠加层（`grass_block_side_overlay`）、不做全部方块重绘、不引入新的渲染后处理；不碰 `mc_game.gd` / `streamer.gd` / `app/loading.gd`（R2-06）、`mc_player.gd` / `mc_save.gd` / 实体相关（R2-07）、addons/。
- 不 git 提交；不删 `.scratch` 已跟踪文件。
- **同一时刻只允许一个 Godot 实例跑 GUT**：第一阶段只写代码 + 跑纯 Node 脚本（烘焙），不跑 Godot，完成后停下向 lead 报告，等 lead 给窗口再跑。PO 的游戏进程不要动。

## 实测记录
- **路线 = (a) 图集加槽**（decisions-log A-09）：32 帧全烘进 256² 图集，2 列 × 16 行、首帧格 cell0 = 0；槽 55 → 86、grid 16 不变；`_meta.anim.water_still = {cell0 0, frames 32, cols 2, frametime 2}`。帧号由 VanillaPack 在 `Mc.clock.tick` 写 `water_frame`（暂停即停）。draw call 零增量（独立水材质路线必增）。
- **着色落点 = 顶点色**：`COLOR.a` 改**着色类 / 8**（0 不着色 / 1 grass / 2 foliage / 3 water），色值住 shader uniform `tint_colors[8]` + `tint_count`（`VERTEX_CONTRACT.md` 已更新），删 `tint_color` uniform；mesher `emit()` 新增 `opts.tint_face / fluid`，缺省输出与旧口径逐字节相同（GUT 用例核 5 数组逐字节）。**原 24 位 RGB 编码方案实测被否**（见下）。
- **colormap 索引实测定**：首版按 `grass[(1−H)<<8 | (1−T)]` 取 plains 得 `#8ABF57` ≠ 0x91BD59；在 colormap 内反查 0x91BD59 / 0x77AB2F 坐标得 x = 51、y ≈ 173 → 索引为 x = (1−T)·255、y = (1−T·H)·255（**有效湿度 = T·H**，两图同轴）。`bake-biome-colors.mjs` 自检六群系（plains / desert / forest / taiga / snowy_plains / jungle 草 + 叶）全过；plains 草 0x91BD59 与原 `_GRASS_TINT` 常数相等。
- **数据勘误**：`mangrove_swamp` 的 `0x8DB127` 是 **叶色** override、`0x3A7A6A` 是 **水色**（前任调研两者标反）；`swamp` 草色为 GrassColorModifier 噪声调制（非单值），表中记 `grass_modifier`；`grass_block.json` 侧面的 tintindex 0 属 `_overlay` 贴图（本票不做），烘焙跳过 → 仅 +Y 着色。
- **群系来源缺口**：引擎无按坐标的群系数据面 → 本票单群系回退（`_BIOME_ID = plains`）；多群系需「区段 → 群系」数据面，另出票。接口已就绪（`tint_colors` 按区段换色即可）。
- **必要修复（lead 追认在范围内）**：`mesh_gen_bridge.gd` 两处 `Mesher.emit / build` 调用原本只传 `atlas_grid`，Web 路径原会**静默丢着色**（GDScript 桌面路径有色、Web 无色且无报错）；改为 `_mesh_opts(req)` 透传三项 opts（+12/−3 行），JS 桥协议未改。
- 第一阶段（纯 Node）：`bake-block-atlas.mjs` / `bake-biome-colors.mjs` 已跑并落盘；`npm run test:fast` 仅剩「W2-07 fixture 参考文件 SHA 未漂移」一项（预期，待 Godot 窗口重生成 fixture）；`npm run lint:gd` 零命中。
- **第二阶段（Godot 窗口，2026-12-08）结果**：`--headless --import` 无报错；bridge fixture 重生成（16 区段 / 9 区块 ok）；GUT 四套件 `test_biome_tint_mesher` / `test_vanilla_pack` / `test_mesh_gen_bridge` / `test_chunk_mesher_contract` 全过（含手动 emit `Mc.clock.tick` 验证换帧 / unload 后停）；`npm run test:fast` **63/63**；`npm run lint:gd` 零命中；`project.godot` 未改动。
- **截图实测揪出两处真缺陷**（单测全绿但画面不对——所以目检截图这一步不能省）：
  1. **Godot 顶点色按 8 位落 mesh**：已提交网格读回 a = 145/255、63/255，24 位 RGB 编码在 GPU 侧被量化破坏（草顶仍为灰度）→ 按预案切回退方案「`COLOR.a` = 着色类 / 8 + `uniform vec4 tint_colors[8]`」，k/8 经 8 位量化后 floor(a·8+0.5) 精确还原（GUT 用例核类号 1..7）。
  2. **图集帧布局与 shader 不一致**：首版把 32 帧按顺序格烘焙（第 k 帧 = 格 k），shader 却按「2 列 × 16 行」块读 → 帧 2–19 采到泥土 / 石头格、帧 20–31 采到空格（水面呈纯泥色或不可见）。改为第 k 帧格 = cell0 + k%cols + ⌊k/cols⌋·grid，普通贴图填其余空闲格（stone 落格 2）；`--verify` 一致。
  3. 另两处实现期自查修正：`block_tints.json` 原放 `blocks/` 被 McPacks 当方块表加载致包登记失败 → 迁到 `textures/atlas/`；`_face_uv` 的 `fv := (1 - cv) if … else cv` 推断为 int 把水位段 1/9 截成 0 → 显式 float。
- **截图**（`godot/test-results/r208/`，seed 1 / slot −1，出生点旁挖 4×4 一格深水池 + 一格橡树叶）：
  - 修前等效：`before_water_grass.png`（静帧首帧 + 群系着色关闭：草顶灰度、树叶灰、水为灰色静帧）。**注**：此为等效模拟，非 git 回退抓图——改动前代码经旧 `tint_color` uniform 给草顶单一绿色。
  - 修后：`after_water_grass.png` + `after_water_grass_b.png`（同机位隔 40 物理帧：草顶 plains 草色、树叶叶色、水面水色贴图且两帧不同 = 动画生效；帧号 22→29）。
- **截图审查发现（lead）：远处湖面成排暗线 → 只读定位结论**：暗线**不是**水格间接缝——近处 4×4 水池放大 8 倍无任何格间暗线（像素扫描零命中）；暗线只有两条、各沿世界 X / Z 走向直线，按相机位姿反算落在**区块边界**（z≈0 与 x≈16）上，且在「着色关闭 + 静帧」的等效修前图里同位存在（与着色 / 帧偏移 / 图集布局无关）。根因假设 = `scan()` 既有口径：`pad_id` 边界平面恒 0（「边界 id = 0 空气」，chunk_mesher.gd:104-110），非实心格只在邻 id ≠ 0 时才不发面（:154）→ **贴区块边的水格一律朝邻区块发侧面**，哪怕邻区块同是水；该竖直窄面在掠射角下成 2 px 暗带，其光取边界光照（heightmap 口径水下天光 0）→ 近黑。候选修法：(a) scan 对边界平面的非实心格不发侧面（需给 scan 加流体标记入参 → JS 桥 scan 同步 + fixture 重生成，且湖岸恰在区块边界时会缺一面）；(b) 边界 id 改「未知」哨兵、未知不发 decor 面（同上代价）；(c) 不改——工单契约 ①.4 明写「不改面剔除规则」。**待 lead 裁决**；另记：暗线以远湖面整体偏暗（亮度约一半），疑为录制时光照传播未到位（流式时序），与本票无关、未深究。- **draw call（`perf_probe` 站立，slot −1，R=10 与基线同参）**：p50 / p95 / max = **267 / 317 / 317**，基线 312 / 312 / 312（`.scratch/mc-engine/perf-desktop.md`，lead 口头提到的 326 与该文件不符）；超 16.7 ms 帧 0.1%（基线 0.1%）。本票零新增 MeshInstance / 材质（动画与着色全在 shader uniform / 顶点色），draw call 增幅 0。图元 15.9 万 < 基线 22.4 万系 R2-06 进场改动后已加载区块更少，非本票效果。数据：`godot/test-results/r208/perf_probe_stand_r10.json`；基线 md 已 `git checkout` 还原。
