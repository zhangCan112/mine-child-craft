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
1. 原版资源：`assets/minecraft/textures/block/water_still.png`（动画条，帧数以 `.mcmeta` 为准）+ `water_still.png.mcmeta`；着色口径：原版水是 `tintindex` 面乘生物群系水色 × 固定系数，且静止水位高 14/16、贴图 V 取下半——**先读 1.21.4 实际数据再定**，不要凭记忆。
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
-（实现者填写：路线选择理由、截图路径、draw call 前后）
