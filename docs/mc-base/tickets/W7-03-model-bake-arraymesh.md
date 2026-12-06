# W7-03 模型直烘 ArrayMesh + AnimationPlayer + 三件试点（玩家 / 僵尸 / 苦力怕）
> 依赖：W7-01（精简 geo / anim JSON 已烘）· 预估 1.5 d · **棘手项（lead 派 5.4：坐标镜像 / UV 盒式布局实测）** · 上游：m1-w7-plan §1.3 · spec §7.4 步 1/3/4 · API §3.4 `visual` 挂载点 / `play_anim` / §8 风险行 · 表3 §5 · V#51/#52 · P-10 · 对应验收 C2

## 目标
把 `packs/vanilla/models/geo/<id>.json` + `anim/<id>.json` 在**运行时懒建**为 Godot 场景：每 bone 一个 `Node3D`（pivot / 初始 rotation）、每 cube 一个 `ArrayMesh`（8 顶点 6 面、UV、NORMAL）、动画采样帧进 `AnimationPlayer`；人形行走摆腿运行时参数化；`hurt` 红闪 / `death` 倒地。三件试点截图 + headless 几何断言。

## 契约
1. **`godot/mc_engine/internal/model_builder.gd`**（新，无 class_name，全 static）：`build(id: StringName, geo: Dictionary, anim: Dictionary, texture: Texture2D) -> Node3D`：
   - **坐标换算**（W7-03 首步用 zombie 头实测后钉死，写进文件头注释）：Godot 局部 = `(gx, gy, gz)`，`gy = origin.y / 16`（脚底为 0）；`gx` 候选 = `origin.x / 16` 或 `−(origin.x + size.x) / 16`（镜像）；`gz` 同理；cube 中心 = origin + size/2 后换算；pivot = `pivot / 16`。**实测法**：zombie 头 `origin [-4,24,-4] size [8,8,8]` 对称 ⇒ 用 `leftArm`（`origin [-8,12,-2] size [4,12,4]`）判别：换算后应在 Godot 的 **−X**（角色面朝 −Z 时的左手边）。
   - **ArrayMesh**：`SurfaceTool`（`PRIMITIVE_TRIANGLES`），每面 4 顶点 + 6 索引；`NORMAL` 面法线；`UV` 按盒式 / per-face 表 `[u,v,w,h]` 除以 `texture: [w,h]` 归一化；Bedrock 面 = north(−Z) / east(+X) / south(+Z) / west(−X) / up(+Y) / down(−Y)，UV 的 v 轴**向下**（贴图坐标 = 顶部为 v=0，与 Godot 一致）；`mirror_uv` 真 → 水平翻转 UV；`inflate` 外扩 `inflate/16`。材质 = 一个 `StandardMaterial3D`（`albedo_texture`、`texture_filter = NEAREST`、`cull_mode = DISABLED`〔双面，省一半顶点〕、透明贴图 `transparency = ALPHA_SCISSOR`）；`vertex_color_use_as_albedo = true`（为 W9 顶点光预留）。
   - **骨架**：按 `bones[]` 建 `Node3D`（名 = bone 名），`parent` 非空挂到父 bone 下，否则挂根；`transform.origin = pivot`（父相对：自身 pivot − 父 pivot）、`rotation_degrees = rotation`；`neverRender` 跳过 cube。根 `Node3D` 名 `visual`，原点 = 脚底中心，面朝 −Z。
   - **AnimationPlayer**：对 `anim.animations` 每条建 `Animation`（`length`、`loop_mode = LOOP_LINEAR/PAGES` 按 `loop`）；每 bone 的 `rot / pos / scale` 轨道 → `TYPE_ROTATION_3D / TYPE_POSITION_3D / TYPE_SCALE_3D`（路径 = 根相对 bone 路径；值：rot 度 → 弧度四元数绕 pivot；pos 像素 / 16 相对 pivot）；`AnimationLibrary` 挂 `AnimationPlayer`。
   - **人形摆腿**（`walk` 无采样轨道或 Molang 被跳过时启用）：`build` 给根加 meta `humanoid = true`（bone 名含 `leftLeg` 与 `rightArm`），`McEntity` 每刻按水平位移累 `data._swing += dist × rule("limb_swing_per_block")`，`model_builder.apply_swing(root, phase, amp)`：`leftLeg.rotation.x = sin(phase) × amp`、`rightLeg = −sin`、`leftArm = −sin × 0.8`、`rightArm = sin × 0.8`（人形参数化，表3 §5"行走 swing 由速度驱动"；幅度 `amp` 经 rule `limb_swing_amp`，零包 0 ⇒ 不摆）。
2. **缓存**：`Mc.entities._visual_cache: Dictionary`（id → 构建好的 `Node3D` 模板）；`spawn` 时 `def.visual` 非空且为 `models/<id>.tscn` 占位（W7-01 产出：根 `Node3D` + meta `geo_json = "res://packs/vanilla/models/geo/<id>.json"` / `anim_json` / `texture`）→ `model_builder` 首次构建后缓存、之后 `duplicate()`；`def.visual` 为真 glTF / 其他 `.tscn` 时原样 `instantiate()`（API 原口径不变）。零包 `visual == null` 走纯逻辑实体。
3. **`mc_entity.gd`**：`_build_visual` 对 `kind == mob` 加上述分支；`play_anim(name)`：`visual` 根有 `AnimationPlayer` → `play(name)`（无该动画 → 忽略）；`hurt` = 材质 `albedo_color` 乘红 `Color(1, 0.5, 0.5)` 持续 `rule("hurt_flash_ticks")`（5）后复原（表3 §5；表现层，经 rule 以过 T3）；`death` = `died` 后 **不立刻 `queue_free`**：20 tick（`rule("death_anim_ticks")`）内 `visual.rotate_z` → 90°、`albedo_color.a` 渐隐后 `despawn(false)`（掉落已在 `died` 时结算，W8-03）；`_process(delta)` 内只做表现插值（`delta` 不计玩法）。
4. **`_tick_mob` 摆腿**：`data._swing` 累加（白盒），`apply_swing` 每刻。
5. **截图** `godot/tools/model_shot.gd`（DESK）：`--ids zombie,creeper,player --out test-results/models/`：每件相机 45° 俯视 2.5 格、`NEAREST` 过滤、1280×720 png。
6. **rule 键**（本票 3，入 `_DEFAULTS` 零包缺省 0 ⇒ 零包不摆不闪不倒）：`limb_swing_amp`（0.6 弧度）、`limb_swing_per_block`（2π / 1.2 格）、`hurt_flash_ticks`（5）、`death_anim_ticks`（20）。

## 验收
1. `npm test`：T1 不变（M 178 本票零增）；T2 `packs/**` 零命中；T3 绿（`model_builder.gd` 内 `/16` 为结构常量登记 `file_allow`，`0.8` 臂摆比登记；无原版数字）。
2. `GUT(unit/test_model_bake.gd)`（读 vanilla 包 `models/`，不跑导入）：
   ① zombie：根下 6 个 bone `Node3D`、`head.position ≈ Vector3(0, 1.5, 0)`、`body.position ≈ (0, 0.75, 0)`（pivot 24/16、12/16）；`leftArm.position.x < 0`（镜像规则实测结论锁死）。
   ② 头 cube `MeshInstance3D.mesh` 为 `ArrayMesh`，surface 0 顶点数 24（6 面 × 4）、AABB = `(−0.25, 1.5, −0.25)–(0.25, 2.0, 0.25)`；UV 面 0 四角 = 盒式 `[0,0,8,8] / 64` 归一化值（手算表）。
   ③ creeper：6 bone（head / body / leg0–3）、leg AABB 高 0.375（6 px）、无臂。
   ④ `AnimationPlayer` 存在；`has_animation("walk")`（人形走参数化时 `walk` 可为空 Animation，`play` 不报错）；`play_anim(&"walk")` 后推进 10 tick，`leftLeg.rotation.x` 按 `sin` 变化且 `rightLeg.rotation.x == −leftLeg.rotation.x`。
   ⑤ `play_anim(&"hurt")` → 材质 `albedo_color.r == 1 且 g < 1`，5 tick 后复原。
   ⑥ `damage` 致死 → 实体 20 tick 后才 `queue_free`（`is_instance_valid` 19 tick 内为真、21 tick 后为假），期间 `visual.rotation.z` 从 0 增至 ≈ 90°。
   ⑦ 零包：`limb_swing_amp == 0` ⇒ 摆腿不动；`hurt` 不闪（`hurt_flash_ticks == 0`）；`death` 立刻 despawn。
   ⑧ 缓存：同 id spawn 两只 → `_visual_cache` 1 份、两只的 visual 根 `get_instance_id()` 不同。
3. `DESK(model_shot.gd -- --ids zombie,creeper,player)` → `test-results/models/{zombie,creeper,player}.png` 三图，目视：贴图不镜像、脸朝相机、无穿插（PO 并排对照，非机械）。
4. 票尾 `## 实测记录`：镜像规则结论（候选 ①/②/③/④ 哪个对）、UV 角点表、AABB 实测、截图路径。

## 不要做
- 不烘 ArrayMesh 进 `.tscn`（二进制不可手写、iPad 冷启动分摊 ⇒ 运行时懒建 + 缓存）；不做顶点光 / `COLOR`（W9）；不做 `animation_controllers` 状态机（按名直播）。
- 不实现 Molang（W9）；不改 W7-01 的精简 JSON 格式（要改先回 W7-01 补票）。
- 不用 `RenderingServer.*` / `mesh_create`（API §7 禁）；不在 `public/` 出现 `model_builder` 名。
- 不加公开成员（`play_anim` 已有；`hurt / death` 表现由 `damage` / `died` 驱动）。

## 提示
- `SurfaceTool.set_normal / set_uv / add_vertex`，六面顶点序统一逆时针（法线朝外），索引 `[0,1,2, 0,2,3]`；`commit(existing)` 合并到同一 `ArrayMesh` 多 surface（每 cube 一 surface，便于 AABB 断言）。
- Bedrock 的 `rotation` 为**度**，绕 pivot；Godot `rotation_degrees` 顺序 = YXZ 欧拉（bedrock 默认顺序 XYZ——M1 人形动画只绕 X，差异可忽略，记偏差）。
- 玩家几何在 `mobs.json` 的 `geometry.humanoid`（W7-01 已处理）；贴图 `entity/steve.png` 64×64。
- 测试不依赖 Godot 导入：`models/*.json` 用 `FileAccess` 在测试里读（`res://` 下文件随导出打包，无需导入）；`test_model_bake.gd` 的夹具用 `Mc.packs.load("res://packs/vanilla")` 前先 `plain_blocks.register()`。
- 命令缩写见计划 §2；截图只许 DESK 单实例（lead 放行）；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
（实现者填：镜像结论、UV 表、AABB、截图路径、偏差，≤ 15 行）
- 镜像结论：候选 ② `gx = −(origin.x + size.x)/16`（pivot 同式 `gx = −pivot.x/16`）成立——leftArm（bedrock origin.x=+4）换算后 x = −5/16 ∈ Godot −X，实测锁定并写进 model_builder.gd 头注释。
- UV 盒式表（box [u,v,w,h,d]→面序 north/east/south/west/up/down）：north=[u+d,v+d,w,h] · east=[u,v+d,d,h] · south=[u+d+w+d,v+d,w,h] · west=[u+d+w,v+d,d,h] · up=[u+d,v,w,d] · down=[u+d+w,v,w,d]；v 轴向下与 Godot 一致。zombie 头 north 四角实测 = (0.125,0.125)/(0.125,0.25)/(0.25,0.25)/(0.25,0.125)（贴图 64×64）。
- AABB 实测（zombie，根空间）：头 cube (−0.25,1.5,−0.25)–(0.25,2.0,0.25)（顶点 bone 相对 pivot，骨链 body y=1.5）；creeper leg0 高 0.375 ✓；每 cube 一 surface、surface 0 = 24 顶点 + 36 索引。
- 截图：`godot/test-results/models/{zombie,creeper,player}.png`（DESK 经 `res://tools/model_shot.tscn` 入口，1280×720；PO 目视：贴图不镜像、脸朝相机、无穿插）。
- 偏差 1：票面验收 ①"head.position≈(0,1.5,0)、body≈(0,0.75,0)"与 W7-01 实际数据不符——zombie body pivot 实为 24 px（非 12）且 head 与 body 同 pivot ⇒ 契约口径（父相对 pivot 差）实测 body=(0,1.5,0)、head=(0,0,0)、leftArm.x=−5/16<0 ✓；bone 层级嵌套（head/arms/legs 挂 body 下），"根下 6 bone"按全树 6 bone 断言。
- 偏差 2：Java 贴图实际尺寸 ≠ bedrock texturewidth/height（zombie.png 实为 64×64，geo 记 64×32）⇒ UV 归一化以 `texture.get_size()` 为准（geo 字段只作缺省），否则 v ×2 采样进透明区被 ALPHA_SCISSOR 裁掉（四肢消失，白模对照定位）。
- 偏差 3：`Quaternion(Vector3)` 4.7.2 无此构造（Parse Error）→ `Quaternion.from_euler(...)`；PackedScene 运行期 pack 的 metadata 经包注册复制会丢/且 tscn 的 `metadata/*` 在根节点而非场景资源 ⇒ 占位场景按票格式落盘 `models/{zombie,creeper,player}.tscn`（文本，含 metadata/geo_json / anim_json / texture），运行时 instantiate 根节点读 meta。
- 偏差 4：DESK 的 `-s res://tools/model_shot.gd` 直跑不可行（编译期无 autoload，hud_shot 同款）→ `--path godot res://tools/model_shot.tscn -- --ids=...`；相机改置 −Z 侧（模型面朝 −Z，脸朝相机）。
- skipped_molang（BAKE_MANIFEST）：zombie 10 / creeper 10 / player 36，合计 56 条表达式被跳过，占全部轨道表达式（56 跳过 + player 13 条常量采样轨道）≈ 81%；被跳轨道不出现在 anim JSON，`walk` 由引擎空动画兜底 + 人形摆腿运行时参数化（实测 play_anim("walk") 后位移驱动 sin 摆动、左右反相 ✓）。
