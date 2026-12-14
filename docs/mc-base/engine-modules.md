# 引擎模块一览（原模块头归档）

> 来源：票 R3-04（PO 第 4 步「注释禁令」）。2026-12-10 清除代码内注释**之前**，把全部脚本的模块头原样归档于此。
> 内容是归档时点的快照：职责 / interface / 依赖 / 可测性 / 禁止事项，按文件原样摘录，未改写。
> **权威性**：公开 API 的权威是 `engine-api-v0.1.md`；本文是内部模块设计意图的索引，冲突以源码与 API 文档为准。
> **约束已机器化**：原「禁止事项」里的结构约定（class_name / 墙钟 / HUD 帧回调）由 `test/mc-engine/module-structure.test.js` 强制；
> 数值（T3）、内部引用（T2）、下划线缝（T8）、公开成员预算（T1）各由同名门禁强制。本文余下的是**意图与取舍**。


## 应用入口（app）

### `godot/app/js_proto.gd`

js_proto.gd — app

职责：W1-02 JS 桥原型 —— 16³ 面剔除掩码热循环，GDScript 与 eval 全链路分段计时

interface: static run(sections: int, warmup: int) -> Dictionary（headless 可调，不碰场景）

依赖: Godot 原生（Marshalls / JavaScriptBridge / Time / RandomNumberGenerator），不依赖 mc_engine

可测性: tools/js_bridge_proto.gd（-s headless）与 app/js_proto.tscn（Web ?scene=proto）两侧同调 run


### `godot/app/loading.gd`

loading.gd — app

职责：W2-06 临时 loading 页 —— 全屏纯色 + "加载中…" + 进度条；订阅 Mc.world.chunk_ready，对切比雪夫 ≤ ready_radius 的列计数到 (2r+1)² → 发 finished、隐藏；进场时长写 user://bench/entry.json。票 R2-06：计数半径改用进场就绪圈内圈 ready_radius（与 start_world 同口径，缺省 mini(2, radius)）；entry_s 自此为「内圈就绪」口径（与 2026-12-04 的 8.6 s「R 全就绪」不可直接比）；全量 R 仍在后台加载。

interface: start(world_done: Signal, radius: int, ready_radius := -1) · signal finished（临时组件，M1-17 替换）；票 R3-03 C5：本页是 play.tscn 常驻子节点（复用，start 复位计数并摘旧订阅）

依赖: Mc 门面（world.chunk_ready / spawn_point；只用公开 API）

可测性: Web 实机经 tools/pages/bench_web 页；进场秒数由 bench JSON 记录，桌面不挂载

禁止事项: 不做皮肤 / 动画 / 进度百分比细节；不判预算（判定在 tools/pages/bench_web）


### `godot/app/main.gd`

main.gd — app

职责：零包启动壳，W0 只打印版本与包清单

interface: _ready()（打印 boot 行）

依赖: autoload Mc（门面，见 mc_engine/public/mc.gd）

可测性: 需 autoload/场景，headless --quit 验证 boot 行


### `godot/app/play.gd`

play.gd — app

职责：W4-06 可玩入口 —— 载 vanilla 包（生成器随包注册，票 W4-05 契约 ⑤）→ loading 页 → start_world({seed 1, save_slot 1}) → HUD / 指针锁定由 McGame 钩 HUD 世界起钩（见 mc_hud）；world_ended 后 Enter 重进 / Esc 退出；票 R3-03 C5/C6：加载页与结束提示是 play.tscn 子节点；本场景即 main_scene（F5 进游戏）

interface: _enter()（公开场景入口：起世界；world_ended 后 ui_accept 复用）· _exit_tree 清理

依赖: Mc 门面、app/loading、packs/vanilla（仅公开 API：T8 对 app/ 零容忍）

可测性: headless GUT tests/unit/test_play_scene.gd；桌面 godot --path godot res://app/play.tscn

禁止事项: 不碰引擎内部 seam（T8）；不改 HUD 组件 / 屏幕契约；不做 title 屏 / 槽选择


## 引擎内部（mc_engine/internal）

### `godot/mc_engine/internal/block_updates.gd`

block_updates.gd — internal

职责：邻居更新队列（PP 子集：6 邻回调 + 附着支撑检查 + 重力入口留位）——破坏/放置后下一 tick

  处理，附着失败 1 刻计划刻延迟后破坏为掉落物（票 W2-04 契约 2）

interface: enqueue_neighbors(pos) · process_tick()

依赖: Mc（clock/entities/hooks/world）、world_topology（掉落结算归 internal/break_settlement，票 W4-05）

可测性: headless GUT tests/unit/test_block_updates.gd（tick 推进 = await 3 物理帧）

禁止事项: 不做 PP/NC 完整语义 / 红石 / 耕地 / 流体入队（M2–3）；不给本文件加 class_name；

  不在钩子 handler 内 edit/await；支撑判定与放置链同口径（hitbox full 且非流体）


### `godot/mc_engine/internal/break_settlement.gd`

break_settlement.gd — internal

职责：破坏结算（票 W4-05 契约 1）：settle = block_drops 钩子 → spawn mc:item → xp_reward 钩子 → spawn mc:xp_orb；apply_durability = 原 McPlayer._break_block 耐久段（R-12）。由 McWorld.edit() 的 tick 结算（_flush_edits）按 cause 调用，调用方不再"先 edit 再调 _settle_drops"

interface: settle(world, pos, old, tool, cause) -> Array[McStack] · apply_durability(player, tool, drops, from_hit := false)

依赖: Mc（hooks/entities）、world_topology、McStack / McItemDef（引擎值类型）

可测性: headless GUT tests/unit/test_mining.gd（白盒直调 settle）；时序经 _flush_edits 下 tick 同拍验证

禁止事项: 不加 class_name（internal 口径）；全 static；钩子 handler 纯读（spawn 在本文件统一做）


### `godot/mc_engine/internal/chunk_codec.gd`

chunk_codec.gd — internal

职责：单列区块 ↔ JSON 字典编码（票 W1-07）：只编码非空区段，调色板只存到最大被引用索引 + 1

interface: encode(col) -> Dictionary · decode(dict) -> ChunkColumn（静态）

依赖: internal/{chunk_column,section,world_topology}、Mc.blocks（state 归一化）

可测性: 纯静态 + Mc 门面；GUT tests/unit/test_save.gd round-trip

禁止事项: 不给本文件加 class_name；不做压缩 / 二进制容器（后续票）；不存光照（decode 重算）


### `godot/mc_engine/internal/chunk_column.gd`

chunk_column.gd — internal

职责：单列区块（24 个惰性区段 + 状态机 + 脏标记），world 的 Dictionary 值类型

interface: cx / cz / sections / state / dirty / modified / heightmap / get_block / set_block / section_at / ensure_section

依赖: Section（internal）、WorldTopology（internal）、McBlockState

可测性: 可脱离 SceneTree 单测（tests/unit/test_chunk_column.gd）

禁止事项: 不给本文件加 class_name；不在 public/ 签名出现本类型


### `godot/mc_engine/internal/chunk_mesher.gd`

chunk_mesher.gd — internal

职责：16³ 区段网格器 scan/emit 两段拆分（票 W2-07）：scan() 纯整数面记录、emit() 浮点格式化单处；build() = emit(scan(...))，输出与拆分前逐顶点相等（W0-06 参考网格器 cross·n < 0）；

      票 R2-02：UV 取向（侧面 v 翻转 / +X·−Z u 翻转 = 观察者视角贴图正立不镜像）+ 图集格数 opts.atlas_grid（512 图集 = 32）+ face_cells()：def 面槽 → 图集格查表（无映射回退占位 hash 格）；票 R2-04：pal_opaque / border 三态（2 = 分层实心：本格与邻格同为 2 时不剔面 —— Java 精致树叶叶|叶六面全画），AO 钳位 mini(·,1)，JS 桥 scan 同口径（parity 锁）。票 R2-08：群系着色落顶点色 —— opts.tint_face（每 def 六面着色类 0 无 / 1 grass / 2 foliage / 3 water）；COLOR.a 改为**着色类 / 8**（0 = 不着色；色值住 shader uniform tint_colors[类号]——Godot 顶点色按 8 位落 mesh，24 位 RGB 编码实测被量化破坏，故走回退预案），零新通道；opts.fluid → 流体侧面格内 V 取 [1/9, 1]、顶底面全格；两项缺省 → 与旧口径逐字节相同；颜色 / 帧数不住引擎（T3）。票 R2-09：opts.fluid_border（区块边界邻格同种流体 1 bit 表，streamer 给）→ emit 丢弃水|水 的边界侧面记录，scan 不变。票 R2-11：scan 的 18³ 填充数组 12 条棱清 0（两张边界面写不到、原留 fill(1) 被 AO 角采样读成幻影实心 → 区段顶层边缘格顶面沿区块边界发暗）；JS 桥 scan 镜像同口径（parity 锁）；只改 AO、不改面数。

interface: static scan(vox, pal_opaque, pal_solid, border) -> PackedInt32Array · static emit(recs, vox, pal_tint, pal_cell, sky, block, sky_border, block_border, pal_cross = [], opts = {}) -> {"solid": Array, "decor": Array, "faces": int} · static build(vox, pal_opaque, pal_solid, pal_tint, pal_cell, sky, block, border, sky_border, block_border, pal_cross = [], opts = {}) -> {"solid": Array, "decor": Array, "faces": int} · static face_cells(def_id, cross, atlas_map, grid) -> PackedInt32Array(6)

依赖：无（仅 Godot 原生 Packed*Array / Color / Vector3 / Mesh 常量）。

可测性：纯函数、无场景依赖；tests/unit/test_chunk_mesher_contract.gd + tools/bridge_fixture.gd + tools/bench_meshing.gd。


### `godot/mc_engine/internal/chunk_view.gd`

chunk_view.gd — internal

职责：单列渲染/碰撞视图——按区段挂 MeshInstance3D（solid/decor 双 surface）+ StaticBody3D 碰撞（票 W1-06 契约 4）；票 G-02：区段节点带可见距离裁剪 visibility_range_end

interface: setup(cx, cz, radius = 0) · sync_section(sy, result, world_y, radius = -1) · clear_section(sy)（票 R2-04：区段挖空回收）· free() 释放全部子节点

  （票 G-02：radius = 视距半径 R，由 streamer 用自有 _radius 显式传入——setup 记到列、sync_section 可当场覆盖，-1 = 用 setup 的值）

依赖: Mc（block_material）、McEntities（LAYER_BLOCK）、internal/world_topology（区段边长）、internal/collision_builder（票 R2-12 乙：result 带区段实心位图 → 碰撞盒）、Godot ArrayMesh / BoxShape3D / ConcavePolygonShape3D（回落）

可测性: headless GUT test_streaming 白盒读子节点 / 顶点数 / 碰撞形状类型（票 R2-12 乙）

禁止事项: 不给本文件加 class_name；空 solid 不建碰撞（create_trimesh_shape 报错）；取不到区段实心位图时回落三角网格


### `godot/mc_engine/internal/collision_builder.gd`

collision_builder.gd — internal

职责: 区段碰撞盒构建（票 R2-12 乙）——16³ 实心位图 → 贪心合并的长方体列表（纯函数：不读 Mc 门面、不碰节点）；取代每区段一个三角网格：Godot 自带物理对「胶囊 / 射线 对 三角网格」的窄相逐面扫描（实测每区段约 1200–2900 面，一次 move_and_slide 约 75 µs），盒子是凸体，窄相按盒数走

interface: static solid_bitmap(ids, pal_solid) · static merge(solid)（内部，无 class_name）

依赖: 无（入参全是字节数组；实心判据由调用方按网格 solid 流同口径备好 pal_solid）

可测性: headless GUT tests/unit/test_collision_builder.gd（体积和 / 两两不重叠 / 逐格覆盖 / 全空 / 位图）

禁止事项: 不改位图；盒坐标一律整数格（局部，y 自区段底向上）；不设盒数上限（分布先看数据，由票面决定是否回落）


### `godot/mc_engine/internal/combat.gd`

combat.gd — internal

职责：战斗纯函数（票 W8-03 契约 1）：冷却倍率 f² / 暴击判定 / 击退向量 / 近战触达——全 static、无状态，数值全来自调用方传入的 rule 表（引擎零原版数字，T3）

interface: cooldown_mult(t, T, table) -> float · is_crit(on_floor, vy, mult, sprint, in_water, table) -> bool · knockback_vec(dir, rule_table, sprint_bonus) -> Vector3 · melee_reach(a_hitbox, b_hitbox, pad) -> float

依赖: 无（纯算术；Vector3 / Vector2 值类型）

可测性: headless GUT tests/unit/test_combat.gd（冷却曲线逐 tick / 暴击门 / 击退分量）

禁止事项: 不写任何原版战斗数值（0.2 / 0.5 / 0.8 / 0.4 / 0.9 / 1.5 全在 rule 表）；不读 Mc 门面；

  不 await、不发射事件（结算顺序由 McPlayer.attack / McEntity.damage 编排）


### `godot/mc_engine/internal/crack_overlay.gd`

crack_overlay.gd — internal

职责：破坏裂纹覆盖层（票 W2-04 契约 4；R3-01 top_level 世界锚定）——1.002³ 盒 + 裂纹着色器 + 程序化 10 格噪声图；

  玩家持一个，进度 > 0 贴目标格（世界系，玩家移动不带走），visible = crack_stage > 0；换目标 / 破坏即隐藏

interface: update_overlay(pos, stage) · hide_overlay()

依赖: rule_defaults（crack_stages）；crack_overlay.gdshader（res 同目录）

可测性: headless GUT（test_mining.gd 经 McPlayer 白盒断言 visible / crack_stage）

禁止事项: 不做粒子 / 音效；jar destroy_stage_* 贴图替换 = W3 渲染票；不给本文件加 class_name


### `godot/mc_engine/internal/explosion.gd`

explosion.gd — internal

职责：爆炸结算（票 W8-02 契约 2，spec §7.4 S-26）——方块破坏 / 实体伤害 / 击退 / explosion 事件；细节见下方注释

interface: static explode(world, center: Vector3, power: float, source: Node) -> void（mc_world.explode 转发）

依赖: Mc（events / entities）、internal/{rule_defaults, section}、McBlockState / McBlockDef

可测性: headless GUT tests/unit/test_hostile_others.gd（edit 造石墙 / 黑曜石 / 基岩对照）

禁止事项: 不加 class_name（internal 口径）；全 static；不 await；不用物理射线（world.raycast DDA）；

  所有数值经 rule，仅 0.3（射线衰减步长 / 抗性系数，spec §7.4 结构常量）入 t3 file_allow


### `godot/mc_engine/internal/frame_scheduler.gd`

frame_scheduler.gd — internal

职责：帧调度器——两档预算、EDIT/STREAM 双车道、同 key 去重、stats（W2-06 基准唯一数据源）；STREAM 车道可选优先级 pri（小者先出，同 pri FIFO；票 R2-06b）；票 R2-13：可续 job（返回下一段 Callable → 回同车道队首，到切片预算让出；loading 档不切片）

interface: push(lane, key, job, pri := 0) · cancel(key) · set_budget_usec(u) · pending() · remaining_usec()（内部，票 W2-07）· budget_usec / record / stats（车道常量 _LANE_EDIT/_LANE_STREAM 下划线：T2 禁 public/packs 引用非下划线常量）· trace（票 R2-03 剖析钩子）· static peak_job_usec / peak_frame_usec（F3 只读）· static should_yield() / slice_usec()（票 R2-13）

依赖: Time.get_ticks_usec（墙钟只许出现在本文件，plan §1.4）、ProjectSettings 预算键（frame_budget_usec / loading_budget_usec / job_slice_usec）

可测性: headless GUT tests/unit/test_frame_scheduler.gd（含 STREAM 优先级序 / 缺省 0 = 最高优先级，票 R2-06b；可续 job 4 例，票 R2-13）


### `godot/mc_engine/internal/goal_selector.gd`

goal_selector.gd — internal

职责：goal-selector（票 W7-02 契约 2）：单列表、每 2 tick 按 _seq 奇偶错峰决策、标志互斥、优先级抢占（同优先级永不互替）、

  目标锁（controls = 0 的 goal 同刻最多运行一个，优先级 ≤ 运行中目标才替换）、运行中 goal 每刻 tick（决策刻也 tick）

interface: add / remove / size / tick（每实体一实例，挂 McEntity._selector；非公开面，public/ 不出现本类型名）

依赖: Mc（门面：clock.tick_count）、McEntity（_seq / tick 回调）、McGoal

可测性: headless GUT（tests/unit/test_goal_selector.gd 白盒经 obj.get("_slots") 读槽）

禁止事项: 无 class_name（T2）；决策序锁死 = ① can_continue → ②②③ 决策（启动 / 目标锁 / 抢占）→ ④ tick；

  抢占条件 = priority 严格更小 + 标志有交集 + can_start 真，priority == 永不抢占


### `godot/mc_engine/internal/held_item.gd`

held_item.gd — internal

职责：常驻组件 `held_item`（第一人称手持物 + 挥手，票 W4-03 契约 1）——三态显示 + 挥手弧线

interface: bind(player)（无 class_name）

依赖: internal/{rule_defaults, settings}、Mc（clock / input / events / items）、McPlayer

可测性: headless GUT tests/unit/test_held_item.gd；桌面 hud_shot.gd --scene=held

禁止事项: 无 _process（只订 Mc.clock.tick）；位置 / 旋转 / FOV 常量全在 held_item_base.tscn

详情：空手 Arm / 方块 BlockCube（icon 贴材质）/ 物品 ItemSprite；attack 与放置成功（block_edited

cause == player_place）→ swing（rule hand_swing_ticks，sin 弧线，暂停即停）；按住 attack 挥完即续挥（R3-01 loop）；

ProjectSettings mc/hud/held_split_viewport = false → Hand 挂玩家相机子节点（穿墙，计划 §3 R2）


### `godot/mc_engine/internal/hud_layout.gd`

hud_layout.gd — internal

职责：Java 桌面 HUD 几何常量唯一真源（规格 §6.1）+ GUI scale / 画布尺寸纯函数；票 W10-02 加 Bedrock 触屏几何

  （规格 §6.2 S-24 固定安全边距 / §6.1 触控最小 48 px：安全区、放大快捷栏、心 / 腿 / 气泡 / 经验行、5 控件矩形）

interface: 常量 GUI_MIN / SCALE_MANUAL_MAX / SLOT_PITCH / ICON_OFFSET / BEDROCK_SAFE / TOUCH_* · static gui_scale / canvas_size / hotbar_rect / selection_rect / slot_rect / icon_rect / heart_rect / food_rect / air_rect / xp_rect / xp_label_pos / item_name_rect / crosshair_rect / panel_rect / safe_rect / in_safe / touch_button_size / touch_hotbar_rect / touch_selection_rect / touch_slot_rect / touch_icon_rect / touch_heart_rect / touch_food_rect / touch_air_rect / touch_xp_rect / touch_xp_label_pos / touch_item_name_rect / touch_button_rect / touch_action_bar_origin（无 class_name）

依赖: 无（纯函数）

可测性: headless GUT tests/unit/test_hud_layout.gd（s 向量 10 组 + c=426×240 矩形）+ test_hud_touch_skin.gd（5 控件 ⊆ 安全区）

禁止事项: 只做几何；不读 Mc / 不碰节点；其他 .gd 不得私写 §6.1 尺寸字面量（经本表引用）

详情：自动 = 最大整数 k 使 W/k ≥ 320 且 H/k ≥ 240；手选 1–4 不满足回自动（原版 calculateScale）


### `godot/mc_engine/internal/hud_text.gd`

hud_text.gd — internal

职责：HUD 显示名解析——item_id → 物品 / 方块显示名（plan §1.7）：place_block 非空走

  block.minecraft.<path>，否则 item.minecraft.<path>；TranslationServer 缺键回键

interface: static item_name(item_id) -> String（无 class_name）

依赖: Mc（items / get_def）、TranslationServer

可测性: headless GUT tests/unit/test_hud_components.gd（⑥）与 W4-04 zh 用例

禁止事项: 不缓存（会话级解析）；不写原版 id / 贴图路径；不做字体 / 排版（W4-04）


### `godot/mc_engine/internal/hud/hud_air.gd`

hud_air.gd — internal

职责：常驻组件 `air`——仅 air < rule("air_max_ticks") 时显示，泡数 = ceili(air × 10 / max)

  （i = 0 最右，与腿同 x、心上一行 y = 高−49）；订 player.stats_changed，零轮询

interface: bind(player) · tex_bubble（@export，皮肤覆盖点）（无 class_name）

依赖: internal/{hud_layout, rule_defaults}、McPlayer

可测性: headless GUT tests/unit/test_hud_components.gd（④ air_max 300、air 150 → 5 泡 / 300 → 隐藏）

禁止事项: 无 _process / _physics_process；不写贴图路径；泡上限 10 经 rule 折算不写死原版值


### `godot/mc_engine/internal/hud/hud_crafting.gd`

hud_crafting.gd — internal

职责：两屏共用的合成消耗逻辑——合成格 changed → Mc.recipes.match（get_slot 快照）重算结果格；

  结果格由非空变空（取走 1 次）→ 每个非空合成格 −1 + recipe_crafted 事件 + 重新 match（票 W3-04 契约 7）

interface: setup(craft_inv, width, result_inv, player_inventory) · unbind()（无 class_name，仅 preload）

依赖: McInventory / McStack / Mc.recipes / Mc.items / Mc.events

可测性: headless GUT tests/unit/test_crafting_screen.gd

禁止事项: match 只吃 get_slot 快照（不传桥内 ItemStack）；_busy 守卫防 changed 回环；

  回包（合成格 → 背包）由 hud_screen.gd 做，本文件不碰


### `godot/mc_engine/internal/hud/hud_crosshair.gd`

hud_crosshair.gd — internal

职责：常驻组件 `crosshair`——15×15 居中（HudLayout.crosshair_rect）；基场景无贴图自绘白十字，

  皮肤场景覆盖 texture 属性换原版贴图；bind(player) 签名对齐组件契约（无状态，不订阅信号）

interface: bind(player) · texture（@export，皮肤覆盖点）（无 class_name）

依赖: internal/hud_layout、get_viewport（子视口画布）

可测性: headless GUT tests/unit/test_hud_components.gd（⑦ 静态断言无 _process）

禁止事项: 无 _process / _physics_process；不轮询；不写贴图路径（贴图在皮肤场景）


### `godot/mc_engine/internal/hud/hud_death.gd`

hud_death.gd — internal

职责：死亡屏基场景脚本（screen_id = death，票 W6-02 契约 2）——红底半透明遮罩 + 标题（缺省文本住场景）+ 得分行

  （player.xp_level，订 stats_changed）+ 两按钮：Respawn → player.request_respawn()、Quit → 保存并退出

interface: screen_id · bind(player) / unbind()（无 class_name；McHUD 订阅 player_died 开屏、player_respawned 关屏）

依赖: Mc（game 公开面 resume / end_world；hud / events 由 McHUD 持）、McPlayer（只读 xp_level / request_respawn）

可测性: headless GUT tests/unit/test_death_respawn.gd（按钮 pressed 直发）；hud_shot 桌面截图

禁止事项: 不做死亡消息 / 死因文本（W11 后）；不碰暂停 / title 屏；不挂皮肤脚本（皮肤场景只覆盖外观）


### `godot/mc_engine/internal/hud/hud_debug.gd`

hud_debug.gd — internal

职责：常驻组件 `debug`（F3 调试屏，票 W4-03 契约 3）——左上 Label 白字 + 阴影，行高 9 GUI px；

每 Mc.clock.tick 刷新（版本 / XYZ / Block / Chunk / Facing / Light / FPS + frame p95 + max job ms（票 R2-03）/ Tick）

interface: bind(player)（无 class_name）；默认隐藏，显隐由 McHUD._on_action（debug 动作取反）

依赖: internal/world_topology、internal/frame_scheduler（static 峰值 / p95，只读）、Mc（clock / version / world / game）、Engine（FPS）

可测性: headless GUT tests/unit/test_pause_settings.gd（⑦）；桌面 hud_shot.gd --scene=f3

禁止事项: 无 _process / _physics_process（只订 tick）；不用 Time 墙钟（T5）；

  Engine.get_frames_per_second() 非墙钟 API（票面提示）；文本英文键面（W4-04 只翻 HUD 名称）


### `godot/mc_engine/internal/hud/hud_furnace.gd`

hud_furnace.gd — internal

职责：熔炉基场景脚本（screen_id = furnace）：bind 建三槽桥 + 订阅 furnace_progress（W5-03）驱动焰 / 箭；

  unbind 关屏光标栈回包 + 桥全退订（继承 hud_screen.unbind 主体）

interface: screen_id · _screen_pos（McHUD._open_screen 写入）· bind(model) · unbind() · _player_inv（白盒断言口）

依赖: hud_screen（extends，W10-01 D7 抽共用段）、inv_bridge、McInventory / McStack、Mc.events

可测性: headless GUT tests/unit/test_furnace.gd（W10-01 验收 1）+ tests/unit/test_day_one_loop.gd ⑥

  W10-01 D7：容器屏额外桥接玩家背包（Main 9×3 / Hotbar 9×1，复用 hud_screen.bind_player_views）+

  Shift 目标过滤（燃料 → Fuel、可烧 → Input、否则 → Main / Hotbar；来源 Input / Fuel / Output → 回 Main）

禁止事项: 不做烧炼逻辑 / 常驻组件；不改 hud_screen.gd 的玩家屏路径


### `godot/mc_engine/internal/hud/hud_health.gd`

hud_health.gd — internal

职责：常驻组件 `health`——快捷栏上左半 10 心三态（满 / 半 / 底图）：满 ⇔ health ≥ 2(i+1)、

  半 ⇔ health == 2i+1（i = 0 最左，行 y = 高−39）；订 player.stats_changed，零轮询

interface: bind(player) · tex_container / tex_full / tex_half（@export，皮肤覆盖点）（无 class_name）

依赖: internal/hud_layout、McPlayer

可测性: headless GUT tests/unit/test_hud_components.gd（② 17 → 8 满 1 半 / 20 → 10 满 / 0 → 10 底图）

禁止事项: 无 _process / _physics_process；不写贴图路径；不做盔甲 / 效果行（M4）


### `godot/mc_engine/internal/hud/hud_hotbar.gd`

hud_hotbar.gd — internal

职责：常驻组件 `hotbar`——底图 182×22 底贴屏底 + 9 槽（图标 = McItemDef.icon、右下计数 > 1 才显示）+ 选中框 24×23 随 selected_slot；

  订 player.inventory.changed 与 stats_changed，零轮询；票 W10-02：touch_layout 真走 Bedrock 几何（槽 32 / 选中框 36 / 底贴安全区）+ 槽 gui_input 点按 = hotbar_N just

interface: bind(player) · tex_panel / tex_selection / touch_layout（@export，皮肤覆盖点）（无 class_name）

依赖: internal/hud_layout、Mc（items / input）、McPlayer / McInventory、皮肤场景 CountProto 标签样式

可测性: headless GUT tests/unit/test_hud_components.gd（① 9 槽 / 图标 / 计数 / 选中跟随）+ test_hud_touch_skin.gd（槽 32 px / 热区注册）

禁止事项: 无 _process / _physics_process；不写贴图路径 / 原版 id（贴图在皮肤场景）

详情（票 W10-03）：槽触控拖出快捷栏（位移 > TOUCH_BUTTON 且终点在栏外）= 整组丢弃（drop just + sprint 一拍，§6.3）


### `godot/mc_engine/internal/hud/hud_hunger.gd`

hud_hunger.gd — internal

职责：常驻组件 `hunger`——快捷栏上右半 10 腿三态（满 / 半 / 底图），右起（i = 0 最右，x = 宽/2+91−9−8i、

  y = 高−39）；判据与 health 同构；订 player.stats_changed，零轮询

interface: bind(player) · tex_container / tex_full / tex_half（@export，皮肤覆盖点）（无 class_name）

依赖: internal/hud_layout、McPlayer

可测性: headless GUT tests/unit/test_hud_components.gd（③ 15 → 7 满 1 半、第 0 颗最右满）

禁止事项: 无 _process / _physics_process；不写贴图路径；不做饱和度视觉（W5–6）


### `godot/mc_engine/internal/hud/hud_item_name.gd`

hud_item_name.gd — internal

职责：常驻组件 `item_name`——选中格 id 变 → HudText.item_name(id) 显示，hold / fade ticks 后线性淡出

interface: bind(player)（无 class_name）

依赖: internal/{hud_layout, hud_text, rule_defaults}、Mc（clock）、McPlayer / McInventory

可测性: headless GUT tests/unit/test_hud_components.gd（⑥ 切槽显示 / 40 tick 后 fade / 50 tick 后 0）

禁止事项: 无 _process / _physics_process；不写原版 id；文本样式（字体）归 W4-04

详情：居中 Label（底 = hotbar.y − 2）；计时只订 Mc.clock.tick，零轮询


### `godot/mc_engine/internal/hud/hud_pause.gd`

hud_pause.gd — internal

职责：屏幕 `pause`（暂停菜单 + 设置页，票 W4-03 契约 2）——面板 A 三按钮（回到游戏 / 设置 /

保存并退出），面板 B 五键（GUI scale / 分辨率 / 音量 / 可视距离 / 皮肤 + 完成）；设置即时生效并持久化

interface: screen_id · bind(null)（无 class_name）；按钮回调 _on_*（用例直调）

依赖: internal/settings、Mc（game / hud / audio / world）、DisplayServer / AudioServer（总线读不写）

可测性: headless GUT tests/unit/test_pause_settings.gd；桌面 hud_shot.gd --scene=pause / settings

禁止事项: 不做 title / death 屏（M1-01 / W11）；不做语言 / FOV / 灵敏度 / 按键设置；

  不占组件 id（面板 A / B 都在本屏内）；文本一律 tr() 键（W4-04 接中文）

详情：根 process_mode = ALWAYS（树暂停时按钮仍可用）；ESC（mc_pause）在设置面板 = 完成、

  暂停面板 = 回到游戏；保存并退出经 Mc.game._save_and_quit（await 句柄不可挂本屏——关屏即被释放）

  票 W10-03：TouchClassic（Bedrock pause 皮肤场景新增 CheckButton + tscn 连线；桌面基场景无此

  节点 → get_node_or_null 跳过）——开 = 经典点按（tap = attack，McInput._classic_tap 读 Settings）


### `godot/mc_engine/internal/hud/hud_root.gd`

hud_root.gd — internal

职责：HUD 根树 CanvasLayer(10) → SubViewportContainer → SubViewport（透明底 + NEAREST）+ GUI scale

interface: viewport（子视口；无 class_name）

依赖: addons/wyvernbox_prefabs/grabbed_item_stack_view.tscn（全树唯一 assert）、

  internal/{hud_layout, settings}、DisplayServer

可测性: headless 可建（无渲染不报错）；经 tests/unit/test_hud_components.gd 覆盖

禁止事项: 不隐藏 HUD 层；不建第二个 grabbed 实例；根视口不动（3D 全分辨率）

详情（票 W4-01 契约 3）：r = 根画布整数缩放、s = HudLayout.gui_scale（自动 = 最大 k 使 ≥320×240，

手选 1–4 不满足回自动）；s/r 为整数 → stretch + stretch_shrink，否则 stretch = false + 容器

scale = s/r、子视口 size = floor(W/s)×floor(H/s)；常驻 GrabbedItemStackView 建一次；

_layout 随根视口尺寸与设置变更重算


### `godot/mc_engine/internal/hud/hud_screen.gd`

hud_screen.gd — internal

职责：库存基场景骨架脚本——bind(model) 建镜像桥 + pull、unbind() 光标栈回包 / 合成临时库存回收 / 断桥（票 W3-01 契约 4）

interface: screen_id · bind(model: McPlayer | McInventory | null) · unbind()（无 class_name）

依赖: inv_mirror / inv_bridge / inv_bridge_grid、Mc（entities / items）、McPlayer / McInventory / McStack

可测性: headless GUT tests/unit/test_inv_bridge.gd + 基场景实例化用例

禁止事项: 不做开屏 / 屏幕栈 / 输入阻断（W3-03）、合成结果（W3-04）、贴图（W4-01）

详情（票 W10-03）：触屏分支——槽长按 ≥ hold_ticks 刻静止 = tooltip（触屏偏移 16,−16）+ 拆半（_grab_stack ceil 半组），

  位移超 tap_dist 判拖拽（addon 鼠标模拟接管）取消触发；松开收 tooltip


### `godot/mc_engine/internal/hud/hud_xp.gd`

hud_xp.gd — internal

职责：常驻组件 `xp`——经验条 182×5 比例 = xp_points / curve[xp_level]（空 / 越界 = 0）+ 等级数字

interface: bind(player) · tex_background / tex_progress（@export，皮肤覆盖点）（无 class_name）

依赖: internal/{hud_layout, rule_defaults}、McPlayer、基场景节点 Bg / Fg / Level

可测性: headless GUT tests/unit/test_hud_components.gd（⑤ level 3 points 4 → 比例 4/13、数字 "3"）

禁止事项: 无 _process / _physics_process；不写贴图路径 / 原版曲线值

详情：条 y = 高−32；等级数字条上方居中（绿 + 阴影，LabelSettings 在基场景）；订 stats_changed


### `godot/mc_engine/internal/hud/inv_bridge_grid.gd`

inv_bridge_grid.gd — internal

职责：二维镜像桥——Wyvernbox GridInventory 子类，语义同 inv_bridge.gd（主格 9×3 / 合成 2×2、3×3 用；票 W3-01 契约 3）

interface: setup(src, offset, cols, rows) · unbind()（无 class_name，仅 preload）

依赖: inv_mirror.gd、McInventory、addons/wyvernbox/inventories/grid_inventory.gd

可测性: headless GUT tests/unit/test_inv_bridge.gd

禁止事项: 同 inv_bridge.gd（_busy 守卫防回环）


### `godot/mc_engine/internal/hud/inv_bridge.gd`

inv_bridge.gd — internal

职责：一维镜像桥——Wyvernbox Inventory 子类，开屏期间把自身变化 push 回 McInventory、外部变化 pull 进来（票 W3-01 契约 3）

interface: setup(src, offset, size) · unbind()（无 class_name，仅 preload；快捷栏 9 / 熔炉 3 / 结果 1 用）

依赖: inv_mirror.gd、McInventory、addons/wyvernbox/inventories/inventory.gd

可测性: headless GUT tests/unit/test_inv_bridge.gd

禁止事项: 不自发写盘（autosave 由视图关）；_busy 守卫防 changed 回环


### `godot/mc_engine/internal/hud/inv_mirror.gd`

inv_mirror.gd — internal

职责：McInventory（真值）⇄ Wyvernbox Inventory（镜像）纯函数——pull 建镜像 / push 回写 / stack_of 换算（票 W3-01 契约 3）

interface: pull(inv, src, offset, cols) · push(inv, src, offset) · stack_of(item_stack)（全 static，无 class_name）

依赖: Mc（门面）、McStack / McInventory、Wyvernbox ItemStack / ItemType、item_type_cache.gd

可测性: headless GUT tests/unit/test_inv_bridge.gd

禁止事项: 不持有状态；不改 src（只读 pull，写只发生在 push）


### `godot/mc_engine/internal/hud/item_type_cache.gd`

item_type_cache.gd — internal

职责：item_id → Wyvernbox ItemType 会话级缓存（镜像桥建栈用；票 W3-01 契约 3）

interface: shared() · type_for(item_id) · clear()（静态单例，无 class_name）

依赖: Mc（门面）、McItems / McItemDef、Wyvernbox ItemType

可测性: headless GUT tests/unit/test_inv_bridge.gd

禁止事项: 缓存只增不清（clear 由 HUD 会话收尾调）；不注册全局名


### `godot/mc_engine/internal/hud/mc_bare/label_base.gd`

label_base.gd — internal

职责：mc_bare 通用标签屏（零包回落）——bind(model) 把 screen_id 写进黑底 Label（票 W3-03 契约 7）

interface: screen_id · bind(model) · unbind()（无 class_name）

依赖: 无（Control 自绘，无贴图 / 无原版 id——T3）

可测性: headless 实例化（tests/unit/test_container.gd 零包用例）

禁止事项: 不含贴图路径 / 数值字面量；不做布局 / 组件


### `godot/mc_engine/internal/hud/touch/touch_controls.gd`

touch_controls.gd — internal

职责：内部组件 `touch_controls`（票 W10-02 契约 3；皮肤 touch 真时由 McHUD 挂 HUD 子视口）——Bedrock 触屏常驻控件：D-pad 4 向（位掩码 → McInput 私有 _touch_dpad）/

  跳跃 / 潜行（切换钮，sneak 翻转）/ 物品栏 / 暂停 + 动作栏（register_action touch_button 真且无专属钮的动作，竖排）→ McInput 私有 _touch_set；按钮 = TextureButton（STOP 吃触摸）+ Panel 占位底 + Label 符号

interface: bind(player)（无 class_name）· @export rect_dpad / rect_jump / rect_sneak / rect_inv / rect_pause / action_bar_origin / button_size

依赖: internal/hud_layout、Mc（input）、基场景节点 Dpad/{Up,Down,Left,Right} · Jump · Sneak · Inv · Pause · ActionBar

可测性: headless GUT tests/unit/test_hud_touch_skin.gd（5 控件 ≥ 48×48 ⊆ 安全区 / 热区注册 / D-pad → move_vector）

禁止事项：无 _process；不写贴图路径（皮肤场景覆盖样式）；不碰玩家状态（只走动作名，双端同一套语义）

详情：_layout 把 5 + 动作栏矩形注册到 Mc.input._touch_rects（画布 GUI px；世界层手势跳过控件区——headless

  is_input_handled 不可靠）；_exit_tree 清注册。潜行 = 切换钮（触屏无 Shift 保持）：按下翻转 _touch_held[sneak] + 视觉按下态。

  引擎 internal → McInput 私有回调经 _inp() 取门面服务（单点内部缝）


### `godot/mc_engine/internal/light_engine.gd`

light_engine.gd — internal

职责：光照引擎（票 W5-01/02）：天光几何值纵向直灌（light_opacity 自顶向下衰减）+ 编辑后天光列重算 +

      方块光整区块重算（3×3 邻区块发光格种子、每格 −1 BFS、只写中心区块、桶队列）

interface: static MAX_LEVEL / pal_opacity(sec) / emission(state) / opacity(state) / sky_apply(col) / sky_recolumn(world, col, lx, lz) / block_apply(world, c)（边距剪枝）/ sky_spread(world, c)（横向传播，R2-02）/ sky_spread_new(world, c) + sky_spread_step(world, st, allow_yield)（可续版，R2-13）/ relight(world, c, cols, need_block := true)

依赖: internal/{chunk_column,world_topology,frame_scheduler（可续 sky_spread 问切片预算）}（结构常量）、Mc.blocks（light_opacity 查询，未注册回 15）

可测性: 纯静态函数、可脱离 SceneTree 单测（tests/unit/test_light_engine.gd、test_block_light.gd 自建列直测；R2-13 可续等价例在 test_light_engine）

禁止事项: 无 class_name；不做定向不透明度 / 减光反向传播 / 增量去重 / Light3D（M2）；横向天光仅 sky_spread（R2-03 整列 BFS 归 M2）


### `godot/mc_engine/internal/mesh_gen_bridge.gd`

mesh_gen_bridge.gd — internal

职责：W2-07 Web 专属 JS 批量桥（生成 + 网格化）——噪声高度图 / rng 决策由 Godot 原生产出，桥上只过整数；

      scan 纯整数可被 JS 同构执行、emit 浮点留 GDScript；三层逐字节差分锁（Node / Web 自检 + 抽检 / 回落）。票 R2-08：emit / build 的 opts 透传 tint_face / tint_colors / fluid（群系着色 / 水面 UV 段；桥协议不变）。

interface: setup(world) · exec(kind, req)（streamer 执行器接缝；接管成功返回 Streamer.HANDLED）· cancel_column(cx, cz) · enabled / stats / breakdown（白盒）· JS_SRC / encode_gen_input / decode_gen_output / col_sections_canonical（static，比对共用）

依赖: internal/{chunk_mesher,streamer,chunk_column,section}、packs/vanilla/gen/{plains_noise,trees_oak}（票面裁定：决策原生产出）、Mc.blocks（角色 → 方块状态）、JavaScriptBridge（Web 专属）

可测性: headless GUT tests/unit/test_mesh_gen_bridge.gd（假桥回环 / 线格式）+ test/mc-engine/bridge-parity.test.js（Node vm 跑 JS_SRC 对 fixture）+ Web tools/pages/bridge_check 实跑

禁止事项: 桥上不过浮点；不在 JS 实现噪声 / PCG32 / rng；桌面（OS.has_feature("web") 为假）恒 enabled=false


### `godot/mc_engine/internal/mining_controller.gd`

mining_controller.gd — internal

职责：按 tick 步进的挖掘进度机制（票 W2-04 契约 3）——换目标/松开清零、冷却、裂纹；

  total 由 break_ticks 钩子供（缺省 hardness × 20，−1 不可破、0 瞬破），公式全在包（T3）

interface: target / progress / cooldown / crack_stage · step(hit, held, tool, ctx, hooks) -> Dictionary

依赖: McRayHit / McStack、rule_defaults（crack_stages / block_break_cooldown_ticks）

可测性: 纯机制可直接单测（tests/unit/test_mining.gd）；ctx 见 engine-api §3.11 键表

禁止事项: 不算工具速度 / canHarvest / 疲劳倍率（全在包）；不 edit / 不 spawn（结算归 world / player）；

  不给本文件加 class_name；不用全局 randf


### `godot/mc_engine/internal/model_builder.gd`

model_builder.gd — internal

职责：票 W7-03 契约 1——geo / anim 精简 JSON 运行时懒建模型（bone Node3D + 每 cube 一 surface ArrayMesh + AnimationPlayer 采样轨道 + 人形摆腿参数化；walk 空动画兜底）

interface: static build(id, geo, anim, texture) -> Node3D · static load_json(path) -> Dictionary · static apply_swing(root, phase, amp) -> void

依赖: 无引擎内依赖（纯 Node3D / SurfaceTool / AnimationPlayer 构造）；调用方 mc_entity.gd（懒建 + Mc.entities 缓存，票 W7-03 契约 2）

可测性: headless GUT tests/unit/test_model_bake.gd（FileAccess 读 vanilla 包 models/ JSON，不跑导入）；

        R1-02 姿势锁 test_molang_pose_lock——烘好的动画轨道姿势 vs 采样 JSON 值（容差 1e-3）；

        设 BAKE_LEGACY_DIR 环境变量指旧产物目录可复现红绿对照（R1-02 契约 6）

禁止事项: 无 class_name；不做 Molang（W9）、不做顶点光 / COLOR（W9）、不做 animation_controllers 状态机（按名直播）；不用 RenderingServer / mesh_create（API §7 禁）；不烘 .tscn（懒建 + 缓存）


### `godot/mc_engine/internal/nav_grid.gd`

nav_grid.gd — internal

职责：nav_to 寻路包装（票 W7-02 契约 5）：AStarGrid2D 2D 平面近似——网格 = 实体区块 ±1（48×48）懒建 + 脏标记（chunk_ready / block_edited / 列加载状态惰性核对）；票 R2-12：列扫描结果按 [原点, 底 y, 头高] 进程内共享 + 按格缓存，列就绪只对「建表时未加载」的列作废；

  可走格 = 脚下实心 + 头上 ceil(hitbox.y) 格 light_opacity < 15；步进上 > +1 记跳、下 < −3 不可达；每 tick 取下一路点写 _wish

interface: nav_to / stop_nav / progress / dispose（每实体一实例，挂 McEntity._nav；非公开面）

依赖: Mc（world：get_block / chunk_ready；events：block_edited）、world_topology（floor_pos / chunk_of）、McEntity

可测性: headless GUT（tests/unit/test_goal_selector.gd ⑦ 平地 / 高墙 / stop_nav）

禁止事项: 无 class_name（T2）；不用 NavigationServer3D / NavigationAgent3D（API §7 必须经封装）；M1 不爬墙、flyer 不网格寻路（W _wish 直写）


### `godot/mc_engine/internal/one_shot.gd`

one_shot.gd — internal

职责：一次性 Signal 封装（save / ready_at / start_world 的返回形态）

interface: signal done(ok) / ok() / fail()

依赖: 无

可测性: 可脱离 SceneTree 单测；await shot.done

禁止事项: 只许触发一次的语义由调用方保证，本类不重复加锁


### `godot/mc_engine/internal/placeholder_atlas.gd`

placeholder_atlas.gd — internal

职责：程序化占位图集 —— 256×256、16×16 格，每格按格号纯色；零包 / TrialPack / 包卸载后的材质缺省（票 R2-02：

      McWorld._ensure_atlas 在 atlas 缝为空时写入；真实贴图由包经 block_material.set_shader_parameter(&"atlas") 注入）。

interface: static make() -> ImageTexture

依赖：无（仅 Godot 原生 Image / ImageTexture / Color / Rect2i）。

可测性：纯函数；GUT 冒烟断言尺寸与格式。


### `godot/mc_engine/internal/player_motor.gd`

player_motor.gd — internal

职责：MC 每刻阻力序列纯函数（票 W2-03 契约 4）——按跳、tick 末阻力积分、相机系 wish → 世界系；水中分支（票 W6-03 契约 1：水上浮 / 阻力 / 撞顶清零，pre_move 水中不触发地面跳）

interface: static pre_move(v, input, rules, on_floor, jump_cooldown_left) -> Vector3 · static post_tick(v, input, rules, on_floor) -> Vector3 · static horizontal(wish, yaw) -> Vector3

依赖: 无（纯静态函数；全部数值经 rules 传入——引擎零原版数字，T3）

可测性: 纯函数可脱离 SceneTree 迭代验证（跳高 = Σ v_k；tests/unit/test_player_physics.gd）

禁止事项: 不读节点、不写全局状态、不含玩法数值字面量


### `godot/mc_engine/internal/ray_merge.gd`

ray_merge.gd — internal

职责：方块 4.5 球 + 实体 3.0 圆柱两射线取近纯函数（McPlayer.look_target 的算法，W2-03 接入）

interface: static merge(block_hit: McRayHit, entity_hit: McRayHit, reach_block: float, reach_entity: float, from: Vector3) -> McRayHit

依赖: McRayHit（public 值类型）

可测性: 纯函数，直接构造 McRayHit 断言（tests/unit/test_ray_merge.gd）

禁止事项: 公开签名不出现本类型名；合并不改 hit_kind 来源标记


### `godot/mc_engine/internal/rule_defaults.gd`

rule_defaults.gd — internal

职责：rule 数值读取的唯一封装——零包结构缺省表（非原版数，原版数值由 VanillaPack 注入）+ rule 钩子赢家查询；票 G-02：天空昼夜两色（sky_day_color / sky_night_color）

interface: const _DEFAULTS（下划线：T2 禁 public/packs 引用非下划线常量）· static value(name) -> Variant · static read(name, default) -> Variant

  （偏差：票面 static get 与 Object.get 签名冲突，Godot 4.7 Parse Error，改 read）

依赖: Mc.hooks（&"rule" 钩子赢家；引擎内只许经本文件读数值）

可测性: 纯静态；GUT tests/unit/test_events_hooks.gd


### `godot/mc_engine/internal/save_format.gd`

save_format.gd — internal

职责：存档布局与 JSON 读写唯一真源（票 W1-07）：slot 目录 / meta / 列文件路径 + 读写 + 删槽

interface: FORMAT · slot_dir / meta_path / chunk_path · write_json / read_json · remove_slot

依赖: 无（仅 FileAccess / DirAccess；本文件与 chunk_codec 是引擎唯二允许 IO 的存档文件）

可测性: 纯静态，可脱离 SceneTree 单测（tests/unit/test_save.gd 间接覆盖）

禁止事项: 不给本文件加 class_name；不存墙钟时间戳（只存 tick_count）


### `godot/mc_engine/internal/section.gd`

section.gd — internal

职责：16x16x16 区段存储（调色板 + 索引 + 光照），全空气可回收到 null

interface: sy / pal / ids / sky / block_light / dirty_mesh / index_of / get / set / is_empty / hash_bytes / AIR

依赖: McBlockState（public 值类型）

可测性: 可脱离 SceneTree 单测（tests/unit/test_section.gd）

禁止事项: 不给本文件加 class_name；调色板溢出只 push_error 一次并写回索引 0


### `godot/mc_engine/internal/settings.gd`

settings.gd — internal

职责：用户设置读写（user://mc/settings.cfg，ConfigFile）——gui_scale / view_distance / volume_master /

interface: static load / save / gui_scale / view_distance / volume_master / skin / resolution / touch_classic_tap / set_key（static 单例，无 class_name；W4-03 设置页经 set_key 写）

  set_key（static 单例，无 class_name；W4-03 设置页经 set_key 写）

依赖: 无（ConfigFile；McHUD._ready 调 Settings.load()）

可测性: headless 可读写 user://；tests/unit/test_hud_components.gd 夹具清理 settings.cfg

禁止事项: 不做设置 UI（W4-03）；不阻塞主线程；未知键忽略

详情：gui_scale 0 = 自动（1–4）；view_distance 0 = 缺省；resolution "" = 未改


### `godot/mc_engine/internal/spawn_engine.gd`

spawn_engine.gd — internal

职责：刷怪引擎机制（票 W7-05 契约 2）：候选区块 → 随机点 → 环带 → 权重选 def → can_spawn → 成群；票 R2-10：慢节拍类别节拍刻全量扫描 + 列新生成时的被动生物群

interface: static tick(world, player, rng)（McGame._spawn_tick 每刻调）· static on_column_generated(world, col, c, rng = null)（internal：streamer._gen_commit 列新生成分支调）；无 class_name

依赖: Mc（hooks/entities）、rule_defaults；白盒 world 列数据（mc_game T8 恰在上限，经局部转交记票尾）

可测性: headless GUT tests/unit/test_spawning_{ring,cap,passive}.gd（_spawn_tick 直连 / tick 白盒，纯函数无 await）

禁止事项: 钩子假即结束本区块本刻（一次一 def）；上限不在引擎判（category_count 塞 ctx）；不在钩子 edit/await/spawn；

  地形生成动物群只走列新生成分支（读档恢复 / LOADING 入表不调，避免与存档实体重复）；数值只经 rule；

  零包 rule 缺省 0 ⇒ 环带空 ⇒ 天然不刷（双保险）；16/8/2 = 结构常量（T3 global_allow）


### `godot/mc_engine/internal/streamer.gd`

streamer.gd — internal

职责：流式加载/卸载 + 脏区块重建队列（票 W1-06）：gen → 天光 → 网格 → 碰撞 → 挂树，按帧预算切片（票 R2-03：进网格前光照独立 light job，不在 gen job 内）；票 R2-10：列新生成时带地形生成动物群（_gen_commit generated 分支，调 internal/spawn_engine.on_column_generated）；票 R2-13：gen / 提交里的 sky_apply / 横向天光改为可续 job（到切片预算在自然边界让出，loading 档不切）

interface: attach(world, scheduler) · recenter(pos, radius) · _do_gen / _mesh_job / _light_job / _prelight_job / _block_light_job / _do_unload / teardown · _views / _ready_frames

依赖: Mc.world（列数据/生成器）、internal/{frame_scheduler,light_engine,chunk_view,chunk_mesher,chunk_column,world_topology}

可测性: headless GUT tests/unit/test_streaming.gd（白盒读 _views / _ready_frames / stats；票 R2-13 可续生成等价例）

禁止事项: 本文件外不读 Time.get_ticks_usec；不在 job 中途打断（打断点只在本文件 / 被调引擎函数的自然边界，经 should_yield）；不用 call_deferred 绕调度器


### `godot/mc_engine/internal/volume_dda.gd`

volume_dda.gd — internal

职责：体素 DDA 射线纯函数（Amanatides–Woo；P-20 显式例外，可脱离 SceneTree 单测）

interface: static traverse(blocks: Callable, from: Vector3, dir: Vector3, max_dist: float, hit_fluids: bool) -> Dictionary

依赖: McBlockState（public 值类型）、world_topology（floor_pos）

可测性: Dictionary 夹具 + blocks 回调（tests/unit/test_volume_dda.gd）

禁止事项: 不用 PhysicsServer 做方块射线；hitbox none 的非流体 W2 按满块处理（偏差记票尾，M2 形状精确）


### `godot/mc_engine/internal/world_topology.gd`

world_topology.gd — internal

职责：区块坐标换算的唯一真源（纯静态函数、零依赖、无 class_name）

interface: chunk_of / in_chunk / chunk_origin / section_of / in_section / in_world / floor_pos / cell_center

依赖: 无（仅 Godot 内建数学）

可测性: 纯函数，可脱离 SceneTree 单测（tests/unit/test_world_topology.gd）

禁止事项: 禁止在此读 Mc、禁止时间与随机；公开面只经 Mc.world.chunk_of 暴露


## 引擎公开面（mc_engine/public）

### `godot/mc_engine/public/mc_audio.gd`

mc_audio.gd — public

职责：McAudio 服务（Mc.audio，恰 6 成员，票 W4-03 契约 4）——记表 / stub / set_volume 实装

interface: register_sounds / play / set_music / stop_music / play_voice -> Signal / set_volume

依赖: AudioServer（仅本文件，T2 口径）、internal/one_shot、internal/settings（启动回放音量）

可测性: headless GUT tests/unit/test_pause_settings.gd（⑤ 音量 → 总线 dB / 静音）

禁止事项: 不做音效实装（P-06，M2）；不加公开成员（T1 登记 6）；play 只记表不发声

详情：set_volume(bus) 缺 → 回退 Master；linear 钳 0–1，≤ 0 → mute；_ready 回放持久化音量


### `godot/mc_engine/public/mc_block_def.gd`

mc_block_def.gd — public

职责：方块定义数据载体（纯声明值，零行为），包经 .tres 提供引擎消费

interface: 20 个 @export 字段（engine-api §3.13 fields 全集，名与类型精确；票 R2-04 +cull_self）

依赖: 无（extends Resource）

可测性: 零 Node·零 SceneTree；经 packs/trial .tres 与 tests/gate/test_t4 加载验证


### `godot/mc_engine/public/mc_block_state.gd`

mc_block_state.gd — public

职责：方块状态值类型（值语义；props 只存与缺省不同的属性；缺省回落 def.properties 首值）；票 W4-05 契约 ④：工厂（McBlocks.state / with）盖 _def 引用，def() 只读盖好的数据——热路径不再每次查注册表；未盖戳状态经 _peek_def 静默查（未注册回 null 无 push_error）

interface: def_id/props · def() / get_prop() / with() / is_air()

依赖: Mc.blocks（McBlocks 供 def / _peek_def / _normalize 归一化——经 Mc 门面，非纯函数；autoload 口径已废 A-01）

可测性: 零 Node·零 SceneTree·需 Mc 门面；GUT 经注册表间接验证


### `godot/mc_engine/public/mc_blocks.gd`

mc_blocks.gd — public

职责：方块注册表（Mc.blocks）；仅包 _setup 期可注册，卸载按包整批回滚

interface: register / get_def / has / state / in_tag / register_tag（engine-api §3.2）

依赖: Mc（门面）、McBlockDef / McBlockState、McPacks._loading_id（登记归属 + session 守卫）

可测性: 零 SceneTree；GUT 黑盒经 tests/gate/test_t4 验证


### `godot/mc_engine/public/mc_clock.gd`

mc_clock.gd — public

职责：McClock 固定刻服务（Mc.clock）——每 3 物理帧 1 刻（20 Hz）、计划刻、数据驱动昼夜曲线 / 相位（票 W1-04）

interface: tick_count / time_of_day · sky_light_factor / schedule / cancel / set_time_of_day · signal tick / phase_changed · Mc.events phase_changed 派发 [phase, time]（票 W10-01 D9）

  （W4-05 A-03 修订后口径：T1 对属性只计一次、忽略 @ 访问器 ⇒ getter-only 不再超预算；本类 tick_count / time_of_day 仍为公开 var——写入口 = _tick / set_time_of_day / 存档恢复）

依赖: Mc.hooks（经 internal/rule_defaults.gd 读 _Rule；引擎零昼夜数值字面量）

可测性: headless GUT tests/unit/test_clock.gd（await get_tree().physics_frame）


### `godot/mc_engine/public/mc_entities.gd`

mc_entities.gd — public

职责：实体服务（Mc.entities）：def 注册、spawn / 清单、原生实体射线与球形重叠、内置 mc:item / mc:xp_orb、进场期模型预热写入懒建缓存（票 G-03，自驱）

interface: register / spawn / all / count_in / raycast / overlap · _save_list / _load_list（W1-07 meta 接线） · _clear_all（世界结束清场，R2-12 ①，内部） · _prewarm_model_ids / _prewarm_drive / _prewarm_step（G-03，内部） · enum LAYER_{BLOCK=1, ENTITY=2, PLAYER=4, ITEM=8, PROJECTILE=16, TRIGGER=32}

依赖: Mc（门面）、McEntity / McEntityDef / McRayHit、world_topology（floor_pos / chunk_of）、internal/model_builder.gd

可测性: headless GUT（tests/unit/test_entities_raycast.gd、tests/unit/test_model_prewarm.gd）

禁止事项: 包内 PhysicsDirectSpaceState3D 只许出现在本文件；不做刷怪条件判定（can_spawn 钩子归后续票）；不做 goal / 刷怪（W7–8）


### `godot/mc_engine/public/mc_entity_def.gd`

mc_entity_def.gd — public

职责：实体定义数据载体（纯声明值，@export 字段按 engine-api §3.13 顺序与名；W7-02 加 spawn_group → 14 字段）

interface: id / kind / physics_kind / category / max_health / move_speed / follow_range / hitbox / goals / visual / loot / burns_in_daylight / despawns / spawn_group

依赖: 无（extends Resource）

可测性: 零 Node·零 SceneTree；GUT 直接构造断言（tests/unit/test_entities_raycast.gd）

禁止事项: kind ∈ mob/item/xp_orb/projectile/falling_block/tnt；physics_kind ∈ character/flyer/ballistic/static；

  goals = [{goal: McGoal 子资源（模板，spawn 时按脚本复制）, priority: int 小者先}]（票 W7-02 契约 6）；

  spawn_group = 群体大小 min–max（Vector2i，零包缺省 (1,1) 非原版数）


### `godot/mc_engine/public/mc_entity.gd`

mc_entity.gd — public

职责：实体节点骨架（McEntity extends CharacterBody3D；20 成员 = 4 var + 13 func + 3 signal，engine-api §3.4）

战斗结算（票 W8-03）：damage() = damage_amount 钩子 + 无敌帧补差不重置（V#24）+ entity_hurt [entity, amount, source] 3 元 + 自动击退（source.knockback 优先）+ 致死 _die（died → entity_died → entity_drops / xp_reward 掉落链）；knockback 叠加 _v（与玩家同口径）

interface: def / health / rng / data · damage / heal / despawn / knockback / teleport / launch / nav_to / stop_nav / can_see / play_anim / add_goal / remove_goal / target · died / hurt / nav_finished

依赖: Mc（门面）、McEntityDef / McRayHit、McEntities（LAYER_* 与清单）；internal：rule_defaults / goal_selector / nav_grid（W7-02）

可测性: headless GUT（tests/unit/test_entities_raycast.gd、test_goal_selector.gd 经 Mc.entities.spawn；test_passive_aquatic.gd 水中积分 / 离水窒息 W9-03）

禁止事项: 不做刷怪 / 燃烧 / 消失（W7-05）；ballistic 积分 + 溅射归本文件

  票 R2-10（lead 裁决）：实体模拟范围门——rule entity_tick_range 外的 mob 冻结（_out_of_sim_range / _frozen；数值只经 rule，零包 0 = 不设限；不动 mc_entities.gd）；

  _tick_projectile（票 W8-02 契约 6：命中效果 = 数据驱动 data.damage / data.splash_radius，零包无 def 不触发）；

  item / xp_orb 的数值（重力/阻力/延迟/合并/消失）全经 _Rule，引擎零原版数字；

  goal-selector / NavGrid 类型名不出现在 public 面（内部 preloads）；目标传递走 data["target"]（引擎保留键，零新成员）


### `godot/mc_engine/public/mc_events.gd`

mc_events.gd — public

职责：McEvents 事件总线服务（Mc.events）——订阅 / 派发，快照派发、递归限深、失效 handler 不中断（票 W1-04）

interface: on(event, handler) -> int · once · off(id) · off_all(owner) · emit(event, args)

依赖: 无（纯总线）；引擎事件载荷契约见 engine-api §3.10

可测性: headless GUT tests/unit/test_events_hooks.gd


### `godot/mc_engine/public/mc_game.gd`

mc_game.gd — public

职责：McGame 服务（Mc.game）：世界生命周期 start_world / end_world + 暂停 pause / resume / is_paused + player（票 W1-06）；

读档恢复出生点跳过 _find_spawn + game_mode 落地 + 跟随流式（玩家跨区块推 stream_around，票 W6-02）+ 就绪后派发 world_started [seed, slot]（票 W6-04 端到端暴露：此前无派发点）+ 进场两阶段（票 R2-06：opts.ready_radius 内圈 READY 即进场，缺省 mini(2, R)，其余后台补齐）

interface: start_world(opts) -> Signal · end_world(save := true) -> Signal · pause / resume / is_paused · set_view_radius(radius) · var player（getter-only，W2-03 前恒 null）

依赖: Mc（world/clock/save）、internal/{one_shot,frame_scheduler,streamer,chunk_column,world_topology}、McPlayer（占位）

可测性: headless GUT tests/unit/test_streaming.gd（start_world await / pause 停 tick / end_world 清场）+ test_game_start.gd（票 R2-06 进场内圈）

禁止事项: 本文件只做世界生命周期编排；player 由 W2-03 生成，本票恒 null；公开成员恒 7 个（T1 登记；票 G-02 加 set_view_radius，M 179 → 180，lead 授权）

  McGame.process_mode = ALWAYS；时钟 / 调度器 / 区块节点 = PAUSABLE（pause 停 tick 与流式）


### `godot/mc_engine/public/mc_generator.gd`

mc_generator.gd — public

职责：地形生成器基类（McGenerator）：stage / priority / apply 三成员，子类覆写 apply

interface: stage / priority / apply(chunk_pos, world, rng)

依赖: 无（引用 McWorld 类型仅作签名；引擎侧唯一注册缝 = McWorld.register_generator）

可测性: headless GUT（tests/unit/test_terrain_plains.gd 经子类验证）

禁止事项: 子类只许写 chunk_pos 本列，经 world.fill / edit(cause = generation)；引擎不写噪声参数与方块 id


### `godot/mc_engine/public/mc_goal.gd`

mc_goal.gd — public

职责：行为基类（票 W7-02 契约 1）：第三层继承它写 AI；def.goals 里的子资源是模板，spawn 时按脚本复制（§1.1）

interface: var controls · can_start / can_continue / start / stop / tick（6 成员，登记表 #10）· const MOVE / LOOK / JUMP / TARGET 位标志

依赖: 无（McEntity 仅作签名类型）

可测性: headless GUT（tests/unit/test_goal_selector.gd 的 FakeGoal 记录 start / stop / tick 计数）

禁止事项: goal 内不改 velocity / position / move_and_slide（用 nav_to / launch / teleport，API §3.4 不可做）；不读 delta、不 await；

  索敌类 goal 不声明标志（controls = 0 即目标 goal，与移动 goal 并行）· start 内经 e.data["target"] 写目标（引擎保留键）

  goal 无状态跨实体共享：不要在子类存实体引用（tick(e) 每刻传入）


### `godot/mc_engine/public/mc_hooks.gd`

mc_hooks.gd — public

职责：McHooks 策略钩子 / 规则点服务（Mc.hooks）——每钩子唯一赢家，priority 小者优先（票 W1-04）

interface: set_hook(hook, handler, priority) -> int · reset(handle) · get_hook(hook) -> Callable

  （偏差：API §3.11 字面名 set/get 与 Object 原生方法冲突，Godot 4.7 Parse Error，改 set_hook/get_hook）

依赖: 无（纯登记表）；rule 数值读取走 internal/rule_defaults.gd

可测性: headless GUT tests/unit/test_events_hooks.gd


### `godot/mc_engine/public/mc_hud_skin.gd`

mc_hud_skin.gd — public

职责：HUD 皮肤数据载体（纯声明值，零行为）——皮肤 id + 屏幕 / 常驻场景表 + 触控标记（engine-api §3.8）

interface: 3 个 @export 字段（id / scenes / touch）

依赖: 无（extends Resource）

可测性: 零 Node·零 SceneTree；mc_bare/skin.tres 与 T1 反射验证

禁止事项: 不挂脚本行为；场景表值 = PackedScene 或资源路径 String；不含玩法数值


### `godot/mc_engine/public/mc_hud.gd`

mc_hud.gd — public

职责：McHUD 服务（Mc.hud，恰 5 成员）——皮肤登记 / 切换（随包回滚，票 W11-01 G2）、屏幕栈开 / 关、toast、内部 _open_screen / 屏幕栈与输入阻断 / 指针锁定 / mc_bare 回落 / 世界起止钩（票 W3-03，plan §1.9）；

  death 屏随 player_died / player_respawned 事件开 / 关（票 W6-02）；票 W10-02：set_skin 运行期热重建常驻（屏幕栈不动）+ 按 skin.touch 切 McInput 触控模式 + 挂内部组件 touch_controls + 开局按 is_touch 自动选皮（消 vanilla_pack 反射）；成员数 5 不变

interface: register_skin(skin) / set_skin(id) / open(screen, blocks_input) / close(screen) / toast(text, seconds)

依赖: Mc（input / game / clock / packs / items）、internal/hud/{hud_root,mc_bare/*}、public/hud/touch_controls_base.tscn、McHudSkin

可测性: headless GUT tests/unit/test_container.gd（零包 T3 + 开屏阻断）+ test_hud_touch_skin.gd（热重建 / 自动选皮 / 控件几何）；重建细节见 _rebuild_residents 注释（R7：只动 _residents）

禁止事项: 公开成员恒 5（T1）；不做组件实装 / 缩放（W4-01）/ 暂停设置页（W4-03）；不建第二个 GrabbedItemStackView；皮肤 id 常量 = API §3.8 已点名 id（零包 _skins 只有 mc_bare 不受影响）


### `godot/mc_engine/public/mc_input.gd`

mc_input.gd — public

职责：McInput 输入门面（Mc.input，8 成员）——语义动作 → InputMap mc_*、本 tick 视角增量、移动向量、最近输入设备触控标记、滚轮累计（票 W2-03 契约 1 / W3-02 契约 2）；

  票 W10-02：触控手势 → 同一组动作（私有状态机：左半屏摇杆 / D-pad → move_vector、右半屏拖 → look_delta、点按 → use just、长按 → attack 连挖、前推双击 → sprint、控件回调 _touch_set / _touch_dpad；成员数不变）

interface: var is_touch · register_action / is_pressed / just_pressed / look_delta / move_vector · signal action_pressed / action_released（内部：_take_wheel / _set_blocked，W3-02；_set_touch_mode / _touch_set / _touch_tap / _touch_dpad / _touch_rects，W10-02）

依赖: InputMap / Input 单例、internal/{rule_defaults, hud_layout, settings}、Mc（门面持有本服务；不反向引用）

可测性: headless GUT tests/unit/test_mc_input.gd（Input.action_press / parse_input_event / _inject_look 白盒）+ test_hud_touch_input.gd（触摸注入 → 动作断言 11 例）

禁止事项: 不做指针锁定 / 不做自定义布局 / 不做多点手势（第二指忽略）；不写 InputMap 于注册期之外；不含玩法数值（手势阈值全经 rule）

详情（票 W10-02 契约 1）：手势计时 = 自计 tick（每 3 物理帧，_ticks）；数值 tap_ticks / hold_ticks / tap_dist /

  double_tap_ticks / touch_look_sens / touch_classic_tap 全经 rule（零包 0 ⇒ 手势整体关闭；rule ≤ 0 门防"≥ 0 恒真"）；

  事件坐标经 _touch_viewport 父容器逆变换到 HUD 画布 GUI px；控件 rect 由 touch_controls / hotbar 注册到 _touch_rects

  （headless is_input_handled 不可靠 ⇒ 落在控件内的按下不入手势）；_touch_once 帧计数每物理帧 −1（just 保险 2 帧）；

  emulate_mouse_from_touch 生成的鼠标事件（device = DEVICE_ID_EMULATION）不切 is_touch、不入手势


### `godot/mc_engine/public/mc_inventory.gd`

mc_inventory.gd — public

职责：库存纯值类（玩家背包 / 箱子 / 熔炉 / 合成格同一模型；W2-03 的 McPlayer.inventory 类型前置；W3-02 加存档快照 _to_array / _from_array）

interface: size · get_slot / set_slot / add / remove / count_of · signal changed

依赖: Mc（门面）、McStack / McItemDef（堆叠上限）

可测性: 零 Node·零 SceneTree（tests/unit/test_entities_raycast.gd 直测）

禁止事项: 任何写都发 changed；空槽 = McStack 空栈（is_empty()）；越界只 push_error 忽略，不抛错


### `godot/mc_engine/public/mc_item_def.gd`

mc_item_def.gd — public

职责：物品定义数据载体（纯声明值，零行为），包经 .tres 提供引擎消费

interface: 9 个 @export 字段（engine-api §3.13 fields 全集，名与类型精确；icon = W3-04 HUD 图标）

依赖: 无（extends Resource）

可测性: 零 Node·零 SceneTree；经注册表与 tests/gate/test_t4 间接验证


### `godot/mc_engine/public/mc_items.gd`

mc_items.gd — public

职责：物品注册表（Mc.items）；仅包 _setup 期可注册，卸载按包整批回滚

interface: register / get_def / has / in_tag / register_tag / stack（engine-api §3.2）

依赖: Mc（门面）、McItemDef / McStack、McPacks._loading_id（登记归属 + session 守卫）

可测性: 零 SceneTree；GUT 黑盒经 tests/gate/test_t4 验证


### `godot/mc_engine/public/mc_pack.gd`

mc_pack.gd — public

职责：内容包入口基类；包脚本继承它，_setup 期的一切注册自动归属本包

interface: id / dir 属性 · _setup() / _teardown()（空实现，供覆写）

依赖: 无（extends RefCounted）；由 McPacks.load 实例化并赋 id / dir

可测性: 零 Node·零 SceneTree；经 packs/trial 与 tests/gate/test_t4 验证


### `godot/mc_engine/public/mc_packs.gd`

mc_packs.gd — public

职责：内容包管理器（Mc.packs）；读 manifest → 校验 → 自动登记 data glob（blocks/items/recipes/tags/entities）→ 入口 _setup → 可整包卸载回滚（实体 def / 皮肤随包，票 W11-01 G1/G2）

interface: load / unload / has / list · signal pack_loaded / pack_unloaded（engine-api §3.12）

依赖: Mc（门面：blocks/items/recipes/entities/hud/world）、McPack 基类、FileAccess / DirAccess / JSON

可测性: 零 SceneTree；GUT 黑盒 tests/gate/test_t4 全链验证

契约（S7）：W0 只有单包 load(dir)，多包顺序由调用方按「depends 拓扑序 → priority 升序 → id」排好再逐个

  load（§3.12）；W1 补 load_all() 接管排序。unload 实际序 = _teardown → 回滚（比 API 文字序更合理：

  teardown 时注册表仍完整），以实现为准。


### `godot/mc_engine/public/mc_player.gd`

mc_player.gd — public

职责：McPlayer（23 成员：10 var + 10 func + 3 signal，engine-api §3.3）——MC 每刻阻力序列驱动 CharacterBody3D、自写三段 test_move 步高、潜行逐轴边缘钳位、站/潜碰撞箱切换、坠落 ceil(d−3) 伤害、两射线 look_target（票 W2-03）；快捷栏 1–9 / 滚轮 / Q 丢弃 + 库存随存档 round-trip（票 W3-02）；生存数值在线：饥饿/饱和/疲劳三值五步结算 + exhaustion 钩子累加点 + 疾跑门槛（票 W5-04）；进食状态机（按住 use 32 tick、取消不返还、减速禁疾跑）+ feed 增量语义 + 溺水结算（票 W6-01）

死亡闭环：_dead 门 + death_penalty 掉落/XP + request_respawn 复活 + creative 不受伤（W6-02）；静态水 + swim 疲劳（W6-03）；按下沿锁存 + 实体射线排除方块层（W6-04）；近战实装（W8-03）：attack() 冷却 f² + 暴击 + 疾跑击退加成 + 疲劳 attack + 工具命中扣 data.damage，damage() 无敌帧补差不重置计时（V#24），切换快捷栏重置 _last_attack_tick；票 R3-02 C2：可从 mc_player.tscn 实例化（_ready 场景子节点优先，缺则补建，与 McPlayer.new() 结果一致）

interface: health/hunger/air/saturation/exhaustion/xp_level/xp_points/selected_slot/inventory/pose · damage/heal/feed/add_xp/look_target/attack/teleport/eye_pos/knockback/request_respawn · died/respawned/stats_changed

依赖: Mc（world/entities/hooks）、internal/{rule_defaults, player_motor, ray_merge, combat, break_settlement}、McInventory / McRayHit

可测性: headless GUT tests/unit/test_player_physics.gd + test_day_one_loop.gd + test_combat.gd（W8-03）+ test_player_touch_tap.gd（票 R2-07 ① 非首帧按下沿锁存消费）

禁止事项: 引擎零原版数字（全经 rule，T3）；不做挖掘/放置（W2-04）、游泳/匍匐（W5–6）；不靠 is_on_wall()（帧末失真，facts）；不读 delta 计时；不用墙钟（T5）


### `godot/mc_engine/public/mc_ray_hit.gd`

mc_ray_hit.gd — public

职责：射线命中结果值类型（engine-api §3.10）

interface: position / normal / block_pos / block / entity / is_fluid / hit_kind

依赖: McBlockState

可测性: 纯值类型，GUT 直接构造断言

禁止事项: 不携带引擎内部类型；缺省命中即 hit_kind = &"none"


### `godot/mc_engine/public/mc_recipe.gd`

mc_recipe.gd — public

职责：配方定义数据载体（纯数据，零脚本；kind 四值，见 engine-api §4.2 / §3.13）

interface: 10 个 @export 字段（engine-api §3.13 fields 全集，名与类型精确）

依赖: 无（extends Resource）

可测性: 零 Node·零 SceneTree；经 packs/trial .tres 与 McRecipes.match 验证


### `godot/mc_engine/public/mc_recipes.gd`

mc_recipes.gd — public

职责：配方注册表（Mc.recipes）；CRAFT_SHAPED（平移 + 水平镜像 + # 标签键）/ CRAFT_SHAPELESS

  （多重集回溯）/ SMELT / FUEL；候选序 shaped 先、各按注册序（票 W3-04 契约 1）

interface: register / match / smelt_result / fuel_ticks（engine-api §3.2；smelt/fuel W5–6）

依赖: Mc（门面）、McRecipe / McStack、Mc.items.in_tag、McPacks._loading_id（登记归属）

可测性: 零 SceneTree；GUT tests/unit/test_recipes_match.gd


### `godot/mc_engine/public/mc_save.gd`

mc_save.gd — public

职责：McSave 服务（Mc.save）存档 9 成员（engine-api §3.7）：save → Signal（可 await）、load/has/delete/list、

  读档恢复 meta.entities（McEntities._load_list，W1-07 空位）+ 暂存 meta.player、world_started 后写回玩家（票 W6-04 端到端暴露：此前只写不读，读档后满状态空包）；票 R2-07 ②：片段登记归属包（McPacks._registries 协议，卸包回滚；成员数 9 不变）

interface: persistence_reliable · save/load/has/delete/list · export_file/import_file（W3–4 stub）· register_fragment

依赖: Mc（world/clock/events/game/entities）、internal/{one_shot,save_format,chunk_codec,chunk_column}

可测性: headless GUT tests/unit/test_save.gd（round-trip / 挂起恢复 / 坏元数据 / fragment）+ tests/unit/test_day_one_loop.gd ⑫

禁止事项: 本文件外引擎文件禁 FileAccess / DirAccess / user://；只存 modified 列（R-09）；不存墙钟


### `godot/mc_engine/public/mc_stack.gd`

mc_stack.gd — public

职责：物品栈值类型（值语义：with_* 返回新对象；data 保留键 damage 引擎解释）；票 W4-05 契约 ④：工厂（McItems.stack）创建时盖 _max_stack，值方法只读盖好的数据——值类型不再依赖服务定位器（包卸载后盖好的上限不变；未盖戳 McStack.new() 回落缺省 64）

interface: item_id/count/data · is_empty() / can_merge() / with_count()

依赖: 无（纯值；_max_stack 由 Mc.items.stack 工厂盖戳——工厂是唯一认识注册表的地方）

可测性: 零 Node·零 SceneTree；GUT tests/unit/test_stack_stamp.gd 盖戳 / 卸包对照

禁止事项: 不查 Mc 门面（值类型零服务定位器，T7 语义）；上限只来自工厂盖戳或缺省 64


### `godot/mc_engine/public/mc_world.gd`

mc_world.gd — public

职责：McWorld 服务（Mc.world）：区块数据门面 + 坐标换算 + 编辑入口（engine-api §3.1 十八成员，W8-02 加 explode）；fluid_level 静态水口径 + 引擎持有 WorldEnvironment（票 W6-03 水下视觉切换；票 G-02：环境实例化 + 天空色随昼夜 + 距离雾随视距；票 R3-03 C4：WorldEnv 取 mc_world.tscn 子场景，缺则 new）

interface: seed / spawn_point / block_material / get_block / edit / fill / explode / get_container / get_block_light / get_sky_light / fluid_level / raycast / is_loaded / chunk_of / stream_around / ready_at / register_generator / chunk_ready

依赖: Mc（AIR 归属）、McBlockState / McRayHit、internal/{world_topology,section,chunk_column,one_shot,block_updates,break_settlement,placeholder_atlas,nav_grid（缓存作废通知）}

可测性: headless GUT（tests/unit/test_chunk_column.gd 走 Mc.world 路径）

禁止事项: 不在公开签名出现 Section / ChunkColumn 类型名；生成 / 光照 / 流式各归其票


### `godot/mc_engine/public/mc.gd`

mc.gd — public 门面（唯一 autoload）

职责：按加载序创建并持有全部引擎服务，对应用暴露统一入口 Mc；票 R3-03 C4：World 从 mc_world.tscn 实例化（含 WorldEnv 子场景），加载序不变

interface: 属性 blocks/items/recipes/packs（W1+ 扩充）；version() -> String

依赖: 各服务类（McBlocks/McItems/McRecipes/McPacks）；Godot 4.7.2 不允许 class_name 与同名 autoload 并存，故本文件无 class_name

可测性: 需 autoload 场景，headless GUT 验证 boot 行（tests/gate/test_t3_zero_pack）

禁止事项: 禁止在本文件写玩法逻辑；禁止应用绕过 Mc 直接访问服务类；禁止把服务注册成独立 autoload


## 内容包（packs）

### `godot/packs/trial/goals/orbit.gd`

orbit.gd — pack

职责：TrialPack 自定义移动 goal Orbit（票 W11-01 契约 1）：绕玩家半径 radius 格轨道行进——每刻按 data["orbit_phase"]

  推进方位角（每刻 TAU × step）并 nav_to 轨道点；data["orbit_ticks"] 每刻 +1（轨道刻数，T4 白盒计数）

interface: class_name Orbit（extends McGoal；controls = MOVE）· @export radius / step

依赖: McGoal / McEntity / Mc.game.player

可测性: headless GUT tests/gate/test_t4_trial_pack.gd ①（orbit_ticks 每刻递增；卸包冻结不增）

禁止事项: 只用 nav_to / stop_nav / data（API §3.4）；不读 e._xxx（T8）；不用墙钟


### `godot/packs/trial/goals/pellet.gd`

pellet.gd — pack

职责：TrialPack 目标类 goal Pellet（票 W11-01 契约 1，controls = 0）：锁定玩家为 target，每 cooldown 刻从口位（实体头顶 muzzle_height

  + 朝向 muzzle_fwd）spawn trial:pellet 并 launch(玩家 − 实体 归一 × speed)；ballistic 积分 / 扫掠命中归引擎，首刻冷却 0 即发射

interface: class_name Pellet（extends McGoal；controls = 0）· @export projectile / cooldown / speed / damage

依赖: McGoal / McEntity / Mc.game.player / Mc.entities

可测性: headless GUT tests/gate/test_t4_trial_pack.gd ①②（entity_spawned 计数；初速方向 ≈ 玩家 − 实体）

禁止事项: 只用 spawn / launch / data；不自判命中（T2 对 3D 节点只做 tripwire，包不自写物理）


### `godot/packs/trial/trial_pack.gd`

trial_pack.gd — pack

职责：TrialPack 入口（数据包 + use_block 钩子：trial:test_block 右键消费不放置，票 W3-03 契约 10）；

  票 W11-01：1 rule 覆盖（trial_speed → 2.0，其余键链回此前赢家）+ 1 皮肤（trial:bare，卸包由 Mc.hud._rollback 摘除）

interface: 无公开成员（仅覆写 McPack._setup / _teardown，不写 class_name）

依赖: res://mc_engine/public/mc_pack.gd（extends McPack）、Mc（hooks / hud）

可测性: 零 SceneTree；经 tests/gate/test_t4_trial_pack 加载验证

禁止事项: 不写引擎容器 id / 数值；teardown 须 reset 钩子；不依赖 vanilla 包 / 资源 / goal


### `godot/packs/vanilla/gen/ore_coal.gd`

ore_coal.gd — pack

职责：VanillaPack 煤矿团生成器（stage decorate）：随机游走小团，只替换当前为石头的格

interface: apply(chunk_pos, world, rng)

依赖: Mc（world/blocks）、plains_noise.gd、McGenerator 基类

可测性: tests/unit/test_terrain_plains.gd

禁止事项: rng 只用传入 rng 且消费顺序固定（团数 → 中心 → 团长 → 逐步游走）


### `godot/packs/vanilla/gen/plains_noise.gd`

plains_noise.gd — pack

职责：VanillaPack 平原噪声高度图纯函数（T3：海平面等地形参数全在本文件，引擎零字面量）

interface: height_at(seed, wx, wz) -> int / SEA_LEVEL

依赖: Godot 原生 FastNoiseLite（按 seed 缓存实例）

可测性: tests/unit/test_terrain_plains.gd 经生成器间接验证

禁止事项: 只许世界坐标 get_noise_2d 采样，禁 get_image_2d；噪声实例按 seed 缓存


### `godot/packs/vanilla/gen/terrain_plains.gd`

terrain_plains.gd — pack

职责：VanillaPack 平原地形生成器（stage terrain）：基岩 / 石 / 表土分层；票 R2-13：实现可选的 apply_step（按 x 行推进，rng 调用顺序与 apply 相同）

interface: apply(chunk_pos, world, rng) · apply_step(chunk_pos, world, rng, state) -> bool（真 = 没做完；state 为本生成器自有状态）

依赖: Mc（world/blocks）、plains_noise.gd、McGenerator 基类

可测性: tests/unit/test_terrain_plains.gd（同 seed 一致性 + 分片等价）

禁止事项: 只写本列；rng 只用传入 rng；方块 id 经 Mc.blocks.state 取，不写死实例


### `godot/packs/vanilla/gen/trees_oak.gd`

trees_oak.gd — pack

职责：VanillaPack 平原橡树生成器（stage decorate）：跨界契约——±1 邻域确定性计算、只写本列

interface: tree_positions_for(seed, cx, cz) -> Array / apply(chunk_pos, world, rng)

依赖: Mc（world/blocks）、plains_noise.gd、McGenerator 基类

可测性: tests/unit/test_terrain_plains.gd（边界树冠 / 顺序无关）

禁止事项: 树干 lx,lz ≤ 14 保证特征只跨 ±1 邻域（14+2=16 恰入右列；票面 [2,13] 无法满足验收③ lx≥14，偏差记录在票尾）；叶写前查 is_air；rng 派生只经 (seed, cx, cz, 本脚本路径)


### `godot/packs/vanilla/gen/water_plains.gd`

water_plains.gd — pack

职责：VanillaPack 平原静水生成器（stage surface）：h < 63 的列填到海平面（源方块直接填）

interface: apply(chunk_pos, world, rng)

依赖: Mc（world/blocks）、plains_noise.gd、McGenerator 基类

可测性: tests/unit/test_terrain_plains.gd

禁止事项: 不做流体流动；只写本列；level 用缺省（源）


### `godot/packs/vanilla/goals/avoid.gd`

avoid.gd — pack

职责：Avoid goal（票 W7-04 契约 1 #9 / W9-01 契约 2 补 player 分支）：@export mob_tag（def.id 或

  category 匹配）实体 ≤ 6 格 → 远离；mob_tag == &"player" → 躲玩家（_player() 同 tempt 写法）

interface: class_name Avoid（extends McGoal；controls = MOVE）

依赖: McGoal / McEntity / Mc.entities.all()、rule_util（follow_speed_mult）

可测性: headless GUT（tests/unit/test_goals_move.gd ⑦：替身实体 6 格内 can_start 真、远离方向断言）

禁止事项: 只用 nav_to / stop_nav / data；扫描用 Mc.entities.all() 每决策刻一次（tick 缓存）


### `godot/packs/vanilla/goals/breed.gd`

breed.gd — pack

职责：Breed goal stub（票 W9-01 契约 2）：can_start 恒 false——只为 bedrock片段有落点

  （behavior.breed → Breed 映射），真实繁殖 M3 接（进入恋爱模式 / 喂食 / 幼崽）

interface: class_name Breed（extends McGoal；controls = MOVE 占位不运行）

依赖: McGoal

可测性: headless GUT（test_passive_farm.gd ①：can_start 恒假断言）

禁止事项: M1 不实现繁殖 / 剪毛 / 下蛋（票「不要做」）；不写 data


### `godot/packs/vanilla/goals/climb.gd`

climb.gd — pack

职责：Climb goal（票 W7-04 契约 1 #18）：恒 false 的 stub——爬墙 M3，蜘蛛 M1 按地面走（偏差记 facts/goal-priorities.md）

interface: class_name Climb（extends McGoal；controls = JUMP）

依赖: McGoal

可测性: headless GUT（tests/unit/test_goals_move.gd ⑮：can_start 恒 false）

禁止事项: 无行为（no-op stub，不写任何状态）


### `godot/packs/vanilla/goals/float.gd`

float.gd — pack

职责：Float goal（票 W7-04 契约 1 #11）脚格 is_fluid → data["wish_y"] = 1.0；W9-01 契约 8 slow_fall 变体（鸡）：

  can_start = not is_on_floor → start 写 data["slow_fall"] = rule("chicken_slow_fall")（引擎 _integrate 消费）

interface: class_name FloatGoal（extends McGoal；controls = JUMP；bedrock 名 float → 注册表键 Float）

依赖: McGoal / McEntity / Mc.world.get_block、rule_util（chicken_slow_fall）

可测性: headless GUT（test_goals_move.gd ⑧：脚格流体 → data.wish_y == 1.0；test_passive_farm.gd ⑤）

禁止事项: 只写 data["wish_y"] / data["slow_fall"]；不写 _wish / _jump_req


### `godot/packs/vanilla/goals/fly.gd`

fly.gd — pack

职责：Fly goal（票 W7-04 契约 1 #12 / W8-02 契约 8）环绕 / 俯冲 / 拉高三态（幻翼）；W9-01 契约 2 wander_mode

  （蝙蝠）：每 rule("wander_interval") tick 取随机球内点写 data["wish3d"]（归一），高度钳 [地面+2, 地面+8]

interface: class_name Fly（extends McGoal；controls = MOVE）

依赖: McGoal / McEntity（target / rng）、rule_util、Mc.world.get_block

可测性: headless GUT（test_goals_move.gd ⑨、test_hostile_others.gd ⑧；test_passive_farm.gd ⑥）

禁止事项: 只用 data / play_anim；不做网格寻路（flyer 不 nav_to）；随机只用 e.rng


### `godot/packs/vanilla/goals/hurt_by_target.gd`

hurt_by_target.gd — pack

职责：HurtByTarget goal（票 W7-04 契约 1 #20b，目标类）：data.hurt_by 非空且存活 → start 写 target()；目标死 → can_continue false

interface: class_name HurtByTarget（extends McGoal；controls = 0 + is_target_goal = true；优先级 1 抢 Nearest 2）

依赖: McGoal / McEntity（data）

可测性: headless GUT（tests/unit/test_goals_target.gd ⑭）

禁止事项: 不自己订阅事件（hurt_by 由 VanillaPack 订阅 entity_hurt 写入，接线 W8）；stop 清 data["target"]


### `godot/packs/vanilla/goals/jump.gd`

jump.gd — pack

职责：Jump goal（票 W8-02 契约 7，史莱姆）：在地面且冷却 0 → 朝目标跳一格，细节见下方注释

interface: class_name Jump（extends McGoal；controls = JUMP）

依赖: McGoal / McEntity（launch）、rule_util（slime_jump_interval / slime_jump_velocity / slime_jump_speed）

可测性: headless GUT（tests/unit/test_hostile_others.gd ⑦）

禁止事项: 只用 launch / data；冷却记 data[&"jump_cd"] 每 tick 递减；随机只用 e.rng


### `godot/packs/vanilla/goals/leap_at_target.gd`

leap_at_target.gd — pack

职责：LeapAtTarget goal（票 W7-04 契约 1 #19）：目标 ≤ rule("spider_leap_dist") 且冷却到且 is_on_floor →

  launch(朝目标水平 + up × rule("leap_vertical") × 20)，data.leap_cd = cooldown

interface: class_name LeapAtTarget（extends McGoal；controls = JUMP）

依赖: McGoal / McEntity（launch）、rule_util（spider_leap_dist / leap_vertical；spider_leap_cooldown W8-02 落值）

可测性: headless GUT（tests/unit/test_goals_combat.gd ⑫：launch 后 velocity.y > 0 且水平朝目标；leap_cd == 40）

禁止事项: 只用 launch / data；冷却记 data[&"leap_cd"] 每 tick 递减


### `godot/packs/vanilla/goals/look_at_player.gd`

look_at_player.gd — pack

职责：LookAtPlayer goal（票 W7-04 契约 1 #7）：玩家 ≤ rule("look_distance") → data["look_at"] = 玩家眼位

  （引擎 _integrate 每刻读 data.look_at 做 look_at、每刻清；goal 不写 position / _look_target）

interface: class_name LookAtPlayer（extends McGoal；controls = LOOK）

依赖: McGoal / McEntity / Mc.game.player、rule_util（look_distance）

可测性: headless GUT（tests/unit/test_goals_look.gd ⑥：8 格写、16 格不写、不写 _wish）

禁止事项: 只写 data["look_at"]；MOVE 位未声明 → 与移动 goal 并行不冲突


### `godot/packs/vanilla/goals/melee_attack.gd`

melee_attack.gd — pack

职责：MeleeAttack goal（票 W7-04 契约 1 #1）：目标可见且在 follow_range 内 → nav_to 追击；

  距 ≤ 近战触达且冷却到 → damage(rule("mob_attack")[id])，冷却 = 20 / rule("mob_attack_speed")[id]

interface: class_name MeleeAttack（extends McGoal；controls = MOVE | LOOK）

依赖: McGoal / McEntity、rule_util（mob_attack / mob_attack_speed / melee_reach_pad / follow_speed_mult）

可测性: headless GUT（tests/unit/test_goals_combat.gd ①：到达 + 玩家 20 → 17、40 格外 can_start false）

禁止事项: 只用 nav_to / damage(target) / data；冷却记 data[&"cd_melee_attack"] 每 tick 递减；随机不用全局 randi


### `godot/packs/vanilla/goals/nearest_attackable_target.gd`

nearest_attackable_target.gd — pack

职责：NearestAttackableTarget goal（票 W7-04 契约 1 #20a，目标类）：玩家存活 ≤ follow_range + 可见；

  requires_darkness 真 → can_see 改查有效天光 ≤ rule("spider_hostile_sky_light")（蜘蛛 V#36 亮度门控）

interface: class_name NearestAttackableTarget（extends McGoal；controls = 0 + is_target_goal = true）

依赖: McGoal / McEntity / Mc.game.player / Mc.world.get_sky_light、rule_util

可测性: headless GUT（tests/unit/test_goals_target.gd ⑬）

禁止事项: 不声明移动标志（与移动 goal 并行）；stop 清 data["target"]


### `godot/packs/vanilla/goals/panic.gd`

panic.gd — pack

职责：Panic goal（票 W7-04 契约 1 #3 / W9-01 契约 2）trigger = hurt（data.hurt_by 现状）或 player_near

  （玩家 ≤ rule("avoid_dist") 且 can_see）；远离刺激源；速度 × avoid_speed_mult / panic_speed_mult；W9-03 契约 4 ink 变体（鱿鱼）：data.ink = squid_ink_ticks 倒计时、速度 × squid_flee_mult、wish3d 直线逃离不寻路

interface: class_name Panic（extends McGoal；controls = MOVE）

依赖: McGoal / McEntity、rule_util（panic_speed_mult / avoid_dist / avoid_speed_mult / squid_ink_ticks / squid_flee_mult）

可测性: headless GUT（test_goals_move.gd ③；test_passive_farm.gd ③④；test_passive_aquatic.gd ⑤）

禁止事项: 只用 nav_to / stop_nav / data；hurt_by 由 VanillaPack entity_hurt 订阅写入（W8 接线）


### `godot/packs/vanilla/goals/prey_hunt.gd`

prey_hunt.gd — pack

职责：PreyHunt goal（票 W9-01 契约 2，目标类 controls = 0）：prey 表内最近实体 ≤ follow_range → data["target"]（MeleeAttack 共用）；night_only → 天光因子 sky/sky_light_max < night_factor_max 才索敌（fox_night_only 覆盖）

interface: class_name PreyHunt（extends McGoal；controls = 0 + is_target_goal = true；W7-02 偏差 2 口径）

依赖: McGoal / McEntity / Mc.entities.overlap / Mc.world.get_sky_light、rule_util

可测性: headless GUT（test_passive_farm.gd ⑧：夜锁鸡 ≤ 20 tick、白天不猎）

禁止事项: 不自己追击（追击归 MeleeAttack）；随机不用全局 randi；stop 清 data["target"]


### `godot/packs/vanilla/goals/puff.gd`

puff.gd — pack

职责：Puff goal（票 W9-03 契约 3，河豚膨刺）：玩家 ≤ rule("puff_trigger_dist") → data.puff 每 tick +1/puff_ticks 至 1；visual 根（节点名 visual）scale = 1 + 0.5 × puff；puff ≥ 0.5 时 overlap(pos, hitbox.x × 0.75) 含玩家 → damage(puff_damage, attack)；玩家 > trigger × 1.5 → puff 递减到 0 后 stop

interface: class_name Puff（extends McGoal；controls = MOVE——原地膨刺，压住 Swim）

依赖: McGoal / McEntity、Mc.entities.overlap、rule_util、Mc.game.player

可测性: headless GUT（tests/unit/test_passive_aquatic.gd ④）

禁止事项: 不读引擎私有缝（visual 经 get_node_or_null("visual")，ModelBuilder 根节点名）；随机不用全局


### `godot/packs/vanilla/goals/ram.gd`

ram.gd — pack

职责：Ram goal（票 W9-02 契约 2 实装）：目标 ≤ ram_charge_dist 且可见且 cd==0 → 充能 ram_charge_ticks →

  launch(水平 × ram_speed_mult × move_speed × 20 + up 0.2)；overlap 0.9 含目标 → damage(ram_damage) → 冷却

interface: class_name Ram（extends McGoal；controls = MOVE）

依赖: McGoal / McEntity、Mc.entities.overlap、rule_util

可测性: headless GUT（test_goals_combat ⑦、test_passive_big ④）

禁止事项: 只用 launch / damage(目标) / data / overlap；冷却记 data[&"cd_ram"] 每 tick 递减；目标键 = data["target"]


### `godot/packs/vanilla/goals/random_look_around.gd`

random_look_around.gd — pack

职责：RandomLookAround goal（票 W7-04 契约 1 #8）：概率启动（e.rng）→ 随机 data["look_at"]（结构常量距离）

interface: class_name RandomLookAround（extends McGoal；controls = LOOK）

依赖: McGoal / McEntity（rng）

可测性: headless GUT（tests/unit/test_goals_look.gd：启动后 data.look_at 非零）

禁止事项: 随机只用 e.rng；只写 data["look_at"]


### `godot/packs/vanilla/goals/random_stroll.gd`

random_stroll.gd — pack

职责：RandomStroll goal（票 W7-04 契约 1 #5/#6）：概率 1 / rule("wander_interval")（e.rng，确定性）→

  随机点 rule("wander_dist") 内 nav_to，nav_finished 即 stop_nav（_wish 清零）

interface: class_name RandomStroll（extends McGoal；controls = MOVE）

依赖: McGoal / McEntity（rng / nav_finished）、rule_util（wander_interval / wander_dist）

可测性: headless GUT（tests/unit/test_goals_move.gd ⑤：同种子两次 spawn start 时刻相同；nav_finished 后 _wish = 0）

禁止事项: 随机只用 e.rng；不用 Timer / await / 全局 randi；每实例状态（_moving）随 spawn 复制不串


### `godot/packs/vanilla/goals/ranged_attack.gd`

ranged_attack.gd — pack

职责：RangedAttack goal（票 W8-01 契约 5/6）：d < keep → nav 远离；d ∈ (keep, keep + hold_pad] → stop_nav 站桩；d > keep + hold_pad → nav_to(目标)；冷却到 → 眼位 spawn projectile + launch(眼→目标眼位 × speed)，伤害 = randf_range(arrow_damage) 发射时定（V#34；M1 不按速度缩放，记偏差）；d < skeleton_melee_dist → 近战 mob_attack[id]（20 tick 冷却，bedrock 骷髅无近战 goal 的 M1 折衷）

interface: class_name RangedAttack（extends McGoal；controls = MOVE | LOOK）

依赖: McGoal / McEntity / Mc.entities、rule_util

可测性: headless GUT（tests/unit/test_goals_combat.gd ②、test_hostile_families.gd ③④⑤⑥）

禁止事项: 只用 nav_to / launch / damage / data；不做直射命中判定（扫掠归引擎 _tick_projectile）；

  箭伤不在物理帧算（发射时定）；eye_ratio 是 @export 数据缺省不写魔数；冷却记 data[&"cd_ranged_attack"]


### `godot/packs/vanilla/goals/restrict_sun.gd`

restrict_sun.gd — pack

职责：RestrictSun goal（票 W7-04 契约 1 #20c）：恒 false 的 stub——找阴影 M3（僵尸族 / 骷髅族白天避光，

  bedrock flee_sun 未映射本票 goal 行为；偏差记 facts/goal-priorities.md）

interface: class_name RestrictSun（extends McGoal；controls = MOVE）

依赖: McGoal

可测性: headless GUT（tests/unit/test_goals_move.gd ⑮：can_start 恒 false）

禁止事项: 无行为（no-op stub，不写任何状态）


### `godot/packs/vanilla/goals/rule_util.gd`

rule_util.gd — pack

职责：goal 库共用 rule 读取（票 W7-04 契约 2）：经 Mc.hooks 的 rule 钩子查 VanillaPack rules.json；

  零包 / 键未落 → 回 @export 数据缺省（packs/ 不受 T3 扫，缺省为数据值；W8 票键落值后即走 rule）

interface: value / number / entry（静态）

依赖: Mc.hooks（rule 钩子，VanillaPack _setup 注册）

可测性: headless GUT（tests/unit/test_goals_*.gd 经 goal 行为间接覆盖）

禁止事项: 不缓存（每刻读钩子，包可热换）；不改引擎 rule_defaults.gd（引擎写域）


### `godot/packs/vanilla/goals/shell_up.gd`

shell_up.gd — pack

职责：ShellUp goal（票 W9-02 契约 1，犰狳缩壳）：hurt_by 新一次 或 玩家 ≤ shell_trigger_dist →

  data["shell"] = true 至 shell_ticks（stop_nav + idle；减伤走 damage_amount，visual.scale 不动）

interface: class_name ShellUp（extends McGoal；controls = MOVE）

依赖: McGoal / McEntity / Mc.game.player、rule_util

可测性: headless GUT（test_passive_big ⑥）

禁止事项: 只用 stop_nav / play_anim / data；不写 visual.scale；随机不用全局 randf


### `godot/packs/vanilla/goals/split.gd`

split.gd — pack

职责：Split goal（票 W7-04 契约 1 #15）：data.size > 1 且 health <= 0（entity_died 由 VanillaPack 回调 spawn 2–4 只

  size/2，W8-02 接线）；goal 只做 can_start 检查，无 tick

interface: class_name Split（extends McGoal；controls = 0，is_target_goal = false——非目标 goal，选择器目标锁不适用）

依赖: McGoal / McEntity（health / data）

可测性: headless GUT（tests/unit/test_goals_combat.gd：size > 1 + health 0 → can_start 真；size 1 → false）

禁止事项: 不 spawn（回调归 VanillaPack）；无 tick


### `godot/packs/vanilla/goals/swell.gd`

swell.gd — pack

职责：Swell goal（票 W7-04 契约 1 #16 / W8-02 契约 3）：引信可逆 + 满格爆炸，细节见下方注释

interface: class_name Swell（extends McGoal；controls = MOVE）

依赖: McGoal / McEntity、rule_util（creeper_* / swell_flash_period）

可测性: headless GUT（tests/unit/test_hostile_others.gd ②③、test_goals_combat ⑪）

禁止事项: 不写 visual.scale / 材质（走 data）；explode 后 despawn(true)（掉落 cause=explosion 归 W8-03 链）；不用 Timer / await


### `godot/packs/vanilla/goals/swim.gd`

swim.gd — pack

职责：Swim goal（票 W9-03 契约 2/5 重写，水生通用）：can_start 恒真常驻（引擎按 category aquatic 自动切水中积分，goal 不判水）；tick = 有 data.target → wish3d 朝目标 ｜ 玩家 ≤ avoid_dist → 远离 ｜ 每 wander_interval 取球内随机目标（钳 [池底+0.5, 水面−1.0]、须在流体，折半重取；离水 = 挣扎方向）；leap 海豚贴水面 launch + 持续上冲；bottom 美西螈 wish_y 负 = 水底行走；amphibious 两栖变体（W11-02 海龟裁决，plan §1.1）每 tick 归零 data._dry ⇒ 离水免窒息（goal tick 在 _tick_mob 前，mc_entity.gd:152→165 顺序锁）

interface: class_name Swim（extends McGoal；controls = MOVE）

依赖: McGoal / McEntity（target / rng / launch）、rule_util、Mc.world.get_block

可测性: headless GUT（tests/unit/test_goals_move.gd ⑦ 朝目标；test_passive_aquatic.gd ②⑥⑧⑨）

禁止事项: 只写 data["wish3d"] / ["wish_y"] / ["look_at"] / ["cd_leap"]；不做网格寻路；随机只用 e.rng


### `godot/packs/vanilla/goals/teleport.gd`

teleport.gd — pack

职责：Teleport goal（票 W7-04 契约 1 #14 / W8-02 契约 5）：冷却 + 夜晚门控 + 近身瞬移，细节见下方注释

interface: class_name Teleport（extends McGoal；controls = MOVE）

依赖: McGoal / McEntity / Mc.clock、rule_util（range/cooldown 键名经 @export 换：末影人 enderman_teleport_*、嘎枝 creaking_teleport_*）

可测性: headless GUT（tests/unit/test_hostile_others.gd ⑤⑨、test_goals_combat ⑩）

禁止事项: 只用 teleport / data；随机只用 e.rng；night 判定只读 Mc.clock.sky_light_factor()；不做 Molang


### `godot/packs/vanilla/goals/tempt.gd`

tempt.gd — pack

职责：Tempt goal（票 W7-04 契约 1 #4 / W9-01 契约 2 扩参）：玩家手持 @export items 任一 → nav_to 玩家；

  距玩家 > rule("tempt_stop_dist") 才 nav_to（目标格节流），否则 stop_nav + nav_finished(true)（一次）

interface: class_name Tempt（extends McGoal；controls = MOVE；W9-01：item → items 数组，item 字段保留兼容）

依赖: McGoal / McEntity / Mc.game.player / 玩家 inventory.selected_slot、rule_util（follow_speed_mult / tempt_stop_dist）

可测性: headless GUT（tests/unit/test_goals_move.gd ④：手持 wheat → nav_to；空手 → can_start false；

  test_passive_farm.gd ②：距 2.0 内 stop_nav）

禁止事项: 不做驯服（狼 Tempt(bone) 只是跟随）；只用 nav_to / stop_nav / data


### `godot/packs/vanilla/goals/wander.gd`

wander.gd — pack

职责：Wander goal（票 W7-04 契约 1 #5）：漫游（RandomStroll 的短距变体，语义别名保留注册表映射；bedrock 无独立 behavior）

interface: class_name Wander（extends RandomStroll；controls = MOVE）

依赖: RandomStroll 全部

可测性: headless GUT（tests/unit/test_goals_move.gd ⑤ 同口径抽查一例）

禁止事项: 不新增随机源；缺省距离减半（数据缺省）


### `godot/packs/vanilla/goals/water_avoiding_random_stroll.gd`

water_avoiding_random_stroll.gd — pack

职责：WaterAvoidingRandomStroll goal（票 W7-04 契约 1 #10）：同 RandomStroll，但随机点落格须非流体（重试 4 次）

interface: class_name WaterAvoidingRandomStroll（extends RandomStroll；controls = MOVE）

依赖: RandomStroll、Mc.world.get_block（流体判定，只读）

可测性: headless GUT（tests/unit/test_goals_move.gd：水池夹具 → 选中点非流体）

禁止事项: 随机只用 e.rng；流体判定只读（不 edit）


### `godot/packs/vanilla/vanilla_pack.gd`

vanilla_pack.gd — pack

职责：VanillaPack 入口；_setup 注册 rule 表（rules/rules.json）与钩子：break_ticks / block_drops / xp_reward / can_edit（W2-04）+ 熔炉状态机（W5-03）+ exhaustion / death_penalty（W5-04）+ entity_hurt → hurt_by（W7-04）+ damage_amount / entity_drops / xp_reward 实体分支（W8-03：loot/entities 烘焙表 + mob_xp）+ 方块贴图图集经 block_material 材质缝注入（R2-02）+ 水面动画帧与群系着色色表经同一材质缝注入（R2-08）

interface: 无公开成员（仅覆写 McPack._setup / _teardown，不写 class_name）

依赖: res://mc_engine/public/mc_pack.gd（extends McPack）、Mc.hooks / Mc.blocks / Mc.items / Mc.world

可测性: headless GUT godot/tests/unit/test_vanilla_pack.gd 与 test_mining / test_survival

禁止事项: 钩子 handler 纯且快、不 edit / 不 await / 不 spawn（T2/T6）；随机只用包内 _rng（禁全局 randf）；

  常数只在本文件与 loot/blocks.json（包数据，不受 T3 扫）


---

## 增量模块说明（2026-12-14：菜单修复 / 功能站闭环 / Pad 触屏 / AI 调速底座）

### `godot/mc_engine/internal/ai_tuning.gd`

职责：引擎级 AI 行动速度与反应/决策节拍倍率合成（方案 A：1.0 = 原引擎速度刻度；VanillaPack 默认 `ai_move_speed_scale = 0.5` 对齐原版 MC 步速，`ai_reaction_scale = 1.0`）。一手物理推导依据（Mojang Java 源码 `MoveControl.java:97` + `Mob.java:439-441` + `LivingEntity.java:2694` + `Entity.java:1775-1785`）：生物前向输入 `zza = speed`（非玩家 `1.0`），普通方块摩擦 0.6 下 `a = 0.98·s²`、地面阻尼 `0.546`，稳态速度 `v = 43.172·s²` 格/秒；僵尸 `s = 0.23` 原版 `2.284` 格/秒 ÷ 线性 `4.6` = `0.4965 ≈ 0.5`。

interface: static `move_scale(e, g_speed, g_move, overrides)` · static `reaction_scale(e, g_speed, g_react, overrides)` · static `eval_interval(e, base)`（无 `class_name`）

依赖：`internal/rule_defaults.gd`（`ai_speed_scale` / `ai_move_speed_scale` / `ai_reaction_scale` / `ai_entity_overrides`）与实体 `data` 保留键（同三键，乘积叠加）。

### `godot/mc_engine/internal/xp_util.gd`

职责：按 `xp_level_curve` 换算并经公开 `McPlayer.add_xp(-total)` 扣除等级（供附魔台与铁砧使用，零新增公开 API 成员、零 T8 seam）。

interface: static `level_cost(level)` · static `spend_levels(player, levels) -> bool`

### `godot/mc_engine/internal/brewing_runtime.gd`

职责：活跃酿造台（`def.screen == &"brewing"` 且 `inventory_size >= 5`）按刻推进运行时——挂在 `McWorld` 时钟刻回调中调 `brewing_engine.step`，状态持久化至 `McWorld.set_block_data`，每轮完成后刷新容器信号。

interface: `is_brewing` / `on_edit` / `watch` / `unwatch` / `wake` / `tick` / `clear`

### `godot/mc_engine/internal/hud/hud_enchanting.gd`

职责：附魔台屏幕（`screen_id = &"enchanting"`）——继承 `hud_screen.gd`，统计周围书架数（0–15，走 `enchant_bookshelf_tag`），驱动 `enchant_engine.gd` 3 档附魔预览、青金石槽过滤（走 `enchant_lapis_item`）与扣级执行；关屏安全回包。

### `godot/mc_engine/internal/hud/hud_anvil.gd`

职责：铁砧屏幕（`screen_id = &"anvil"`）——继承 `hud_screen.gd`，驱动 `anvil_grindstone.gd` 双槽合并/附魔书转移/修复/改名预览、经验消耗与一键锻造；关屏退回输入槽不退预览输出槽。

### `godot/mc_engine/internal/hud/hud_grindstone.gd`

职责：砂轮屏幕（`screen_id = &"grindstone"`）——继承 `hud_screen.gd`，驱动 `anvil_grindstone.gd` 祛魔与双件合修并经 `McPlayer.add_xp` 返还经验。

### `godot/mc_engine/internal/hud/hud_brewing.gd`

职责：酿造台屏幕（`screen_id = &"brewing"`）——继承 `hud_screen.gd`，桥接 5 槽持久容器（3 瓶 + 原料 + 燃料），订 `Mc.clock.tick`（零帧回调）读 `Mc.world.get_block_data` 同步酿造进度与燃料条。

---

归档文件数：122（+6 增量记录）。生成脚本：`tools/r304/_r304_archive_headers.js`。
