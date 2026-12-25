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

职责：邻居更新队列（PP 子集：被编辑格 + 6 邻回调 + 附着支撑检查 + 重力入口留位）——破坏/放置后下一 tick

  处理，附着失败 1 刻计划刻延迟后破坏为掉落物（票 W2-04 契约 2）。每笔结算的编辑入队七条记录：被编辑的那一格

  自己（只在落位的方块与原先不同种时——新放、换种、被活塞移入；只改状态的编辑不通知自己）加六邻。

  `neighbor_update_limit` 是每刻派发上限：超出的记录留到后面的刻接着派发，不丢弃；

  每刻先派发新入队的记录，剩余预算给积压（按先到先发）

interface: enqueue_neighbors(pos, from_state, limit, include_self) · process_tick() · clear()

依赖: Mc（clock/entities/hooks/world）、world_topology（掉落结算归 internal/break_settlement，票 W4-05）

可测性: headless GUT tests/unit/test_block_updates.gd（tick 推进 = await 3 物理帧）

禁止事项: 不做 PP/NC 完整语义 / 红石 / 耕地 / 流体入队（M2–3）；不给本文件加 class_name；

  不在钩子 handler 内 edit/await；支撑判定与放置链同口径（hitbox full 且非流体）


### `godot/mc_engine/internal/break_settlement.gd`

break_settlement.gd — internal

职责：破坏结算（票 W4-05 契约 1）：settle = block_drops 钩子 → spawn mc:item → xp_reward 钩子 → spawn mc:xp_orb；apply_durability = 原 McPlayer._break_block 耐久段（R-12）：玩家挖掉非天然即碎的方块就扣 1 耐久并积累一次 `mine` 疲劳，不看有没有掉落（玻璃、工具等级不够照扣）；天然即碎（硬度不大于 0）的方块不扣耐久、仍积累疲劳；`creative_break(world)` 认带刻戳的创造标记，命中时整体跳过。由 McWorld.edit() 的 tick 结算（_flush_edits）按 cause 调用，调用方不再"先 edit 再调 _settle_drops"

interface: settle(world, pos, old, tool, cause) -> Array[McStack] · apply_durability(player, tool, old, from_hit := false, creative := false) · creative_break(world) -> bool

依赖: Mc（hooks/entities）、world_topology、McStack / McItemDef（引擎值类型）

可测性: headless GUT tests/unit/test_mining.gd（白盒直调 settle）；时序经 _flush_edits 下 tick 同拍验证

禁止事项: 不加 class_name（internal 口径）；全 static；钩子 handler 纯读（spawn 在本文件统一做）


### `godot/mc_engine/internal/chunk_codec.gd`

chunk_codec.gd — internal

职责：单列区块 ↔ JSON 字典编码（票 W1-07）：只编码非空区段，调色板只存到最大被引用索引 + 1

interface: encode(col, col_entities) -> Dictionary · decode(dict) -> ChunkColumn（静态；decode 同时把列文件里内嵌的实体清单记到 col.file_ents）

依赖: internal/{chunk_column,section,world_topology}、Mc.blocks（state 归一化）

可测性: 纯静态 + Mc 门面；GUT tests/unit/test_save.gd round-trip

禁止事项: 不给本文件加 class_name；不做压缩 / 二进制容器（后续票）；不存光照（decode 重算）


### `godot/mc_engine/internal/chunk_column.gd`

chunk_column.gd — internal

职责：单列区块（24 个惰性区段 + 状态机 + 脏标记），world 的 Dictionary 值类型

interface: cx / cz / sections / state / dirty / modified / save_dirty / file_ents / heightmap / get_block / set_block / section_at / ensure_section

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

interface: bind(player)（继承 hud_resident.gd：`_build` 里建视口与订阅、`_wire` 先接缺省的两路信号再按设置决定是否把手挂到相机下；无 class_name）

依赖: internal/{rule_defaults, settings}、Mc（clock / input / events / items）、McPlayer

可测性: headless GUT tests/unit/test_held_item.gd；桌面 hud_shot.gd --scene=held

禁止事项: 无 _process（只订 Mc.clock.tick）；位置 / 旋转 / FOV 常量全在 held_item_base.tscn

详情：空手 Arm / 方块 BlockCube（icon 贴材质）/ 物品 ItemSprite；非方块物品按 `def.tool.type` 与 `handheld` tag 选持握锚点
（Hand 持 HoldFlat / HoldTool / HoldBow / HoldCrossbow / HoldShield，位姿常量全在 held_item_base.tscn）：
剑 / 斧 / 镐 / 锹 / 锄 / 三叉戟 / 剪刀 / 木棍共用前上方斜握并放大 2 倍（原版 handheld 第一人称 scale 0.68 ≈ 0.352 × 1.93；
锚点位置让握柄从拳头顶进入拳头、柄尾停在手臂轮廓内——只绕中心放大则柄尾会从袖侧露出），
弩按原版放大右持且横持朝前（非平贴屏幕，弩身随透视指向前方准星），盾按原版放大、食物 / 材料 / 盔甲保持平面；
弓按原版放大右持且弓面侧立朝前（非平贴屏幕，拉弓箭头随透视指向前方准星）：
放松态 HoldBow 用 bow.png，蓄力时按
`player._use_charge_ticks / rule bow_draw_ticks` 在 HoldBow 与满弓 HoldBowDraw 间插值，并按 rule
`bow_pull_ratios` 切 `bow_pull_textures`（bow_pulling_0/1/2）；副手槽（槽 40）保留数据与 HUD 图标，
不渲染第一人称左手模型；desktop 皮肤 ArmSkin 只生成右臂 UV 网格；
attack 与放置成功（block_edited

cause == player_place）→ swing（rule hand_swing_ticks，sin 弧线，暂停即停）；按住 attack 挥完即续挥（R3-01 loop）；

ProjectSettings mc/hud/held_split_viewport = false → Hand 挂玩家相机子节点（穿墙，计划 §3 R2）


### `godot/mc_engine/internal/hud_layout.gd`

hud_layout.gd — internal

职责：Java 桌面 HUD 几何常量唯一真源（规格 §6.1）+ GUI scale / 画布尺寸纯函数；票 W10-02 加 Bedrock 触屏几何

  （规格 §6.2 S-24 固定安全边距 / §6.1 触控最小 48 px：安全区、放大快捷栏、心 / 腿 / 气泡 / 经验行、5 控件矩形）

interface: 常量 GUI_MIN / SCALE_MANUAL_MAX / SLOT_PITCH / ICON_OFFSET / BEDROCK_SAFE / TOUCH_* · static gui_scale / canvas_size / hotbar_rect / selection_rect / slot_rect / icon_rect / heart_rect / food_rect / air_rect / xp_rect / xp_label_pos / item_name_rect / crosshair_rect / panel_rect / safe_rect / in_safe / touch_button_size / touch_hotbar_rect / touch_selection_rect / touch_slot_rect / touch_icon_rect / touch_heart_rect / touch_food_rect / touch_air_rect / touch_xp_rect / touch_xp_label_pos / touch_item_name_rect / touch_button_rect / touch_action_bar_origin / absorption_pip_rect / touch_absorption_pip_rect（无 class_name）

依赖: 无（纯函数）

可测性: headless GUT tests/unit/test_hud_layout.gd（s 向量 10 组 + c=426×240 矩形）+ test_hud_touch_skin.gd（5 控件 ⊆ 安全区）

禁止事项: 只做几何；不读 Mc / 不碰节点；其他 .gd 不得私写 §6.1 尺寸字面量（经本表引用）

详情：自动 = 最大整数 k 使 W/k ≥ 320 且 H/k ≥ 240；手选 1–4 不满足回自动（原版 calculateScale）


### `godot/mc_engine/internal/hud_text.gd`

hud_text.gd — internal

职责：HUD 显示名解析——item_id → 物品 / 方块显示名（plan §1.7）：place_block 非空走

  block.minecraft.<path>，否则 item.minecraft.<path>；TranslationServer 缺键回键

  2026-12-24：首选键查不到（TranslationServer 回键或空串）时回退到另一前缀——小麦种子 / 红石粉 / 线（放置的方块叫 wheat / redstone_wire / tripwire，译名只在 item 键下）与海草（译名在 block 键下）不再显示原始译键；两个前缀都查不到才回键

interface: static item_name(item_id) -> String（无 class_name）

依赖: Mc（items / get_def）、TranslationServer

可测性: headless GUT tests/unit/test_hud_components.gd（⑥）与 W4-04 zh 用例；2026-12-24 补 tests/unit/test_vanilla_lang.gd（前缀回退与全部注册道具显示名扫掠）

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

  结果格由非空变空（取走 1 次）→ 每个非空合成格 −1 + recipe_crafted 事件 + 重新 match（票 W3-04 契约 7）；

  扣料与补结果格延后一帧（_consume.call_deferred）——取走发生在 Inventory.remove_item 的信号链里，同步补货会在

  同一条链里再触发 remove / add、打乱视图节点表；代价是取走的那一帧结果格为空，同帧的第二次点击由

  hud_screen.gd 的移除守卫兜住（见该节详情）

  2026-12-22：unbind 发现结算还排着队（_consume_queued）就先同步 _consume 再退料；_consume 开头「没排队就返回」，保证只结算一次

  2026-12-24：结果格记「未付数量」_owed，数量一降就排结算（_on_result_changed）——部分取走也扣料；结算后余量留在结果格（已付料，取走不再扣），取空后补下一次预览；unbind 返回放不下的已付料余量（由 hud_screen.unbind 丢在玩家脚下）；右键拆半不是入口（结果格不可放回，整组一起拿走）；结算看结果格终态（4a1c345c）——仍有整组预览（背包满时 Shift 转移失败、插件把整组放回）就不扣料，不足整组才结算
  2026-12-24（道具体检第二批）：容器返还——合成前按 `rule("craft_container_items")` 记下合成格里用掉要留容器的物品（`_containers_of`），`_consume` / `craft_all`（Shift 转）/ `craft_one_to_player` 消耗材料后按合成次数往玩家背包返还容器（`_return_containers`；vanilla 蜂蜜瓶 → 玻璃瓶、三种桶 → 空桶），放不下的经 `_spill` 生成 `mc:item` 丢在玩家脚边（`thrown = false`）；零包或表里没有的物品不返还

interface: setup(craft_inv, width, result_inv, player_inventory) · unbind() -> McStack（无 class_name，仅 preload）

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

  半 ⇔ health == 2i+1（i = 0 最左，行 y = 高−39）；订 player.stats_changed，零轮询。2026-12-23（待修清单 R12）起心格内另画吸收护盾金托条：10 个 ColorRect，金色 9×2 落在心格下段 (0,5)（矩形由 hud_layout 的 absorption_pip_rect 给），护盾按半心计，格 i 盖满画 9 宽、恰半画 4 宽左对齐、否则藏；护盾值经 `_player.get("_absorption")` 读，不占公开面

interface: bind(player) · tex_container / tex_full / tex_half（@export，皮肤覆盖点）（无 class_name）

依赖: internal/hud_layout、McPlayer

可测性: headless GUT tests/unit/test_hud_components.gd（② 17 → 8 满 1 半 / 20 → 10 满 / 0 → 10 底图）

禁止事项: 无 _process / _physics_process；不写贴图路径；不做盔甲 / 效果行（M4）


### `godot/mc_engine/internal/hud/hud_hotbar.gd`

hud_hotbar.gd — internal

职责：常驻组件 `hotbar`——底图 182×22 底贴屏底 + 9 槽（图标 = McItemDef.icon、右下计数 > 1 才显示）+ 选中框 24×23 随 selected_slot；

  订 player.inventory.changed 与 stats_changed，零轮询；票 W10-02：touch_layout 真走 Bedrock 几何（槽 32 / 选中框 36 / 底贴安全区）+ 槽 gui_input 点按 = hotbar_N just（经 `_on_slot_gui_input(ev, i)` 转调——`bind` 的实参排在信号实参之后）；触屏拖出快捷栏丢弃时终点先加回格子偏移再比面板矩形，沿栏横滑不算拖出（2026-12-22）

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

职责：库存基场景骨架脚本——bind(model) 建镜像桥 + pull、unbind() 光标栈回包 / 合成临时库存回收 / 断桥（票 W3-01 契约 4）。2026-12-22：unbind 只退合成格 `_craft`，结果格 `_result` 是预览，不再当物品发给玩家；触屏长按在按下时把收事件的控件（格子视图，没有就是视图本身）的局部坐标转成全局坐标再查格子，拖动判定用同一变换（存变换值，不存控件引用），提示位置用屏内坐标。2026-12-24：unbind 接住 `hud_crafting.unbind()` 返回的、背包放不下的已付料余量，交给 `_drop_at_player(leftover, false)` 丢在玩家脚下；`_format_tooltip` 的药水效果名改走已有译键 `item.minecraft.<药水 id>.effect.<效果>`；附魔名同日第二批改走 `enchantment.minecraft.<附魔 id>`（静态助手 `_enchant_name`，译键查不到或 TranslationServer 回键就回退原 id），语言烘焙把这一前缀收进 zh_cn.po

interface: screen_id · bind(model: McPlayer | McInventory | null) · unbind()（无 class_name）

依赖: inv_mirror / inv_bridge / inv_bridge_grid、Mc（entities / items）、McPlayer / McInventory / McStack

可测性: headless GUT tests/unit/test_inv_bridge.gd + 基场景实例化用例

禁止事项: 不做开屏 / 屏幕栈 / 输入阻断（W3-03）、合成结果（W3-04）、贴图（W4-01）

详情（票 W10-03）：触屏分支——槽长按 ≥ hold_ticks 刻静止 = tooltip（触屏偏移 16,−16）+ 拆半（_grab_stack ceil 半组），

  位移超 tap_dist 判拖拽（addon 鼠标模拟接管）取消触发；松开收 tooltip

详情：移除守卫（_on_stack_removed）——Wyvernbox 移除栈时只 queue_free 格子节点，销毁前它仍在树里、仍会被

  命中测试选中，而节点手里的 stack 已不在库存（结果格是单件库存，再点一次即 items[0] 越界）。故视图一发

  item_stack_removed，就把 ItemViews 下已排入销毁队列的节点置 MOUSE_FILTER_IGNORE，当帧起退出命中测试

  （按下落到下层格子，无动作）。新挂桥的视图必须进 _connect_tooltips 的路径表（含 _extra_view_paths），否则没有守卫。

  回归：test_menu_click_regression.gd test_06（真实 HUD 视口同帧连点）+ test_crafting_screen.gd

  test_removed_stack_view_*（守卫机制）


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


### `godot/mc_engine/internal/nav_scan.gd`

nav_scan.gd — internal

职责：寻路的列扫描，与具体实体无关（从 nav_grid.gd 分出）：绑定时记下世界的列字典（bind_world）；把方块状态按 `nav_hazard_tags` 归成五类标记（实心、可穿过、危险、流体、可穿过且能站）；`scan(hh, aquatic, org_chunk, base_y)` 把一块 48×48 的窗口扫成「每格的地面高度、脚下那格的标记、危险格的高度区间」，再做孤岛剔除与权重（非水生生物站进流体、四邻有危险格），结果连同「当时哪些列已加载」的快照按 [原点区块, 底 y, 头高, 水生] 进程内共享。所有随世界内容失效的缓存（区段调色板的标记、按格标记、高度图快路径的判定、扫描结果）和危险规则的代数都归这里；方块编辑、列卸载、换世界分别经 `invalidate_cell` / `invalidate_column` / `invalidate_all` / `bind_world` 作废。

interface（全部静态，无 class_name）: `bind_world(w, cols)` / `columns_for_world()` / `column_loaded(c)` / `scan(hh, aquatic, org_chunk, base_y) -> Dictionary`（garr / no_g / walk_n / loaded / wt）/ `sync_hazard() -> int` / `invalidate_cell(pos)` / `invalidate_column(cx, cz)` / `invalidate_all()` / `edit_stamp()` / `bump_edit_stamp()` / `reset_caches()`

依赖: Mc（world：is_loaded / get_block）、nav_3d（hazard_ctx / state_lethal / state_supports / COST_WATER / COST_HAZARD_ADJ / bind_world / note_world_change）、rule_defaults、world_topology

可测性: headless GUT（tests/unit/test_nav_cache.gd 直接查缓存与作废、test_nav_doors_canopy_hazard.gd 直接调扫描）

禁止事项: 无 class_name（T2）；不持有实体、不建 A* 表、不写 _wish（那是 nav_grid 的事）；不反向引用 nav_grid


### `godot/mc_engine/internal/nav_grid.gd`

nav_grid.gd — internal

职责：每个会寻路的实体一个的寻路代理（票 W7-02 契约 5）：登记实例、替全体实例听「区块就绪 / 方块编辑」并标脏；`nav_to` 时向 nav_scan 要当前窗口的网格（已有的网格靠「原点区块、底 y、脏标记、九个列的加载状态」四项核对后复用），由网格派生 AStarGrid2D 与「可走集 / 站立高」两本字典（随扫描结果共用）；先试 nav_3d，规则关着或找不到路再走 2D 回落；

  2D 回落：可走格 = 脚下实心 + 头上 ceil(hitbox.y) 格 light_opacity < 15；步进上 > +1 记跳、下 < −3 不可达；每 tick 取下一路点写 _wish

interface: nav_to / stop_nav / progress / ahead_cells / dispose（每实体一实例，挂 McEntity._nav；非公开面）

依赖: nav_scan（scan / column_loaded / columns_for_world / sync_hazard / reset_caches）、nav_3d（pack_opts / find_path_packed）、world_topology（floor_pos / chunk_of）、McEntity、Mc（world：chunk_ready；events：block_edited）

可测性: headless GUT（tests/unit/test_goal_selector.gd ⑦ 平地 / 高墙 / stop_nav、test_nav_cache.gd）

禁止事项: 无 class_name（T2）；不用 NavigationServer3D / NavigationAgent3D（API §7 必须经封装）；M1 不爬墙、flyer 不网格寻路（W _wish 直写）；不自己缓存世界内容——缓存一律归 nav_scan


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

禁止事项: 不给本文件加 class_name；调色板溢出只 push_error 一次并拒绝写入（`index_of` 返回 -1、`set_cell` 返回 false，格内原状态不变，`McWorld.edit` 跟着返回假）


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

职责：流式加载/卸载 + 脏区块重建队列（票 W1-06）：gen → 天光 → 网格 → 碰撞 → 挂树，按帧预算切片（票 R2-03：进网格前光照独立 light job，不在 gen job 内）；票 R2-10：列新生成时带地形生成动物群（_gen_commit generated 分支，调 internal/spawn_engine.on_column_generated）；票 R2-13：gen / 提交里的 sky_apply / 横向天光改为可续 job（到切片预算在自然边界让出，loading 档不切）。2026-12-25（待修清单 B1）起编辑触发的光照任务 `_light_job` 不再有「重试一次」：列已卸载时清两张世界光照表，列未就绪时请求留着等，由 `_gen_commit_after_sky` 扇出里的 `_rearm_light` 在就绪时重新排队；见文末同日一节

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

职责：McAudio 服务（Mc.audio，恰 6 成员，票 W4-03 契约 4）——记表 / 播放 / BGM / 语音 / 分总线音量，全部转调 `internal/audio_pool.gd`；`_ready` 时补齐缺失总线、按设置键回放四路音量、挂上事件连线（`internal/audio_events.gd`）；`set_volume(bus, linear)` 按名解析总线（大小写不敏感，未知名回落 Master）并乘 `rule` 键 `audio_bus_base` 的数值基线；包装卸期 `_begin_pack` / `_end_pack` / `_rollback` 供 `Mc.packs` 记音轨归属与回滚；`world_started` 时按世界种子重播随机序列并预热短音效

interface: register_sounds / play / set_music / stop_music / play_voice -> Signal / set_volume

依赖: `internal/audio_pool.gd`、`internal/audio_events.gd`、`internal/settings.gd`（四路音量设置键）、`internal/rule_defaults.gd`；AudioServer（补总线 / 总线 dB / 静音）；总线布局 `godot/default_bus_layout.tres`（Master / music / sfx / voice）由 `project.godot` 的 `[audio] buses/default_bus_layout` 挂载

可测性: headless GUT tests/unit/test_audio_system.gd（总线布局装载与项目挂载 / 分总线隔离 / 基线倍率 / 设置键驱动）、tests/unit/test_audio_world.gd（vanilla 真实曲库集成）、tests/unit/test_pause_settings.gd（⑤ 音量 → 总线 dB / 静音）。整体设计见 [audio-system](audio-system.md)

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

可测性: headless GUT（tests/unit/test_entities_raycast.gd、test_goal_selector.gd 经 Mc.entities.spawn；test_passive_aquatic.gd 水中积分 / 离水窒息 W9-03）；2026-12-24 补 tests/unit/test_item_drop_visual.gd（十字方块掉落物图标与守卫四例）

禁止事项: 不做刷怪 / 燃烧 / 消失（W7-05）；ballistic 积分 + 溅射归本文件

  票 R2-10（lead 裁决）：实体模拟范围门——rule entity_tick_range 外的 mob 冻结（_out_of_sim_range / _frozen；数值只经 rule，零包 0 = 不设限；不动 mc_entities.gd）；

  票 D1（2026-12-18）：冻结只跳过 AI 与物理，不跳过远距消失——_frozen 且 def.despawns 的 mob 每刻仍调 _tick_despawn()，超出 rule despawn_far_dist 即移除；闲置计数只在未冻结时累计；

  _tick_projectile（票 W8-02 契约 6：命中效果 = 数据驱动 data.damage / data.splash_radius，零包无 def 不触发；票 D8 2026-12-23：扫掠扫到 data.owner 自己不算命中，从 owner 表面内侧把剩余线段再扫一遍）；

  item / xp_orb 的数值（重力/阻力/延迟/合并/消失）全经 _Rule，引擎零原版数字；

  goal-selector / NavGrid 类型名不出现在 public 面（内部 preloads）；目标传递走 data["target"]（引擎保留键，零新成员）

  2026-12-24：掉落物外观——`def.kind == item` 时先查图集格；`render_kind = cross` 的方块（火把、树苗、花）没有 side 图集格，取不到格就改走物品图标精灵（与非方块物品同一条路径、始终面向相机），其余方块仍是图集方块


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

  death 屏随 player_died / player_respawned 事件开 / 关（票 W6-02；`player_died` 时栈内已有别的屏且死亡屏未开，先弹空整个屏幕栈再开死亡屏，重生后不留容器屏，只动屏幕栈、提示条与聊天记录不清——2026-12-23）；票 W10-02：set_skin 运行期热重建常驻（屏幕栈不动）+ 按 skin.touch 切 McInput 触控模式 + 挂内部组件 touch_controls + 开局按 is_touch 自动选皮（消 vanilla_pack 反射）；成员数 5 不变

  v0.1.17：`open()` 给界面内全部 `BaseButton` 接 `pressed → Mc.audio.play(&"ui.click")`；开屏后才创建的按钮经场景树 `node_added` 补接（只在屏幕栈非空且新节点是按钮时向上找它所属的界面）；常驻触控按键不经过 `open()`，不响；成员数仍 5

interface: register_skin(skin) / set_skin(id) / open(screen, blocks_input) / close(screen) / toast(text, seconds)

依赖: Mc（input / game / clock / packs / items / audio）、internal/hud/{hud_root,mc_bare/*}、public/hud/touch_controls_base.tscn、McHudSkin

可测性: headless GUT tests/unit/test_container.gd（零包 T3 + 开屏阻断）+ test_hud_touch_skin.gd（热重建 / 自动选皮 / 控件几何）；重建细节见 _rebuild_residents 注释（R7：只动 _residents）

禁止事项: 公开成员恒 5（T1）；不做组件实装 / 缩放（W4-01）/ 暂停设置页（W4-03）；不建第二个 GrabbedItemStackView；皮肤 id 常量 = API §3.8 已点名 id（零包 _skins 只有 mc_bare 不受影响）


### `godot/mc_engine/public/mc_input.gd`

mc_input.gd — public

职责：McInput 输入门面（Mc.input，8 成员）——语义动作 → InputMap mc_*、本 tick 视角增量、移动向量、最近输入设备触控标记、滚轮累计（票 W2-03 契约 1 / W3-02 契约 2）；

  票 W10-02：触控手势 → 同一组动作（私有状态机：左半屏摇杆 / D-pad → move_vector、右半屏拖 → look_delta、点按 → use just、长按 → attack 连挖、前推双击 → sprint、控件回调 _touch_set / _touch_dpad；成员数不变）

  2026-12-22：屏阻断期间按下的动作记进 `_screen_press`，松开再按之前 `is_pressed` / `just_pressed` 都返回 false（关屏那次点击不带入世界）；公开成员数不变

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

职责：McPlayer（23 成员：10 var + 10 func + 3 signal，engine-api §3.3）——MC 每刻阻力序列驱动 CharacterBody3D、自写三段 test_move 步高、潜行逐轴边缘钳位、站/潜碰撞箱切换、坠落 ceil(d−3) 伤害、两射线 look_target（票 W2-03）；快捷栏 1–9 / 滚轮 / Q 丢弃 + 库存随存档 round-trip（票 W3-02）；生存数值在线：饥饿/饱和/疲劳三值五步结算 + exhaustion 钩子累加点 + 疾跑门槛（票 W5-04）；进食状态机（按住 use 32 tick、取消不返还、减速禁疾跑；use 按下沿先给方块与实体交互，交互消费掉的这次按压不再开吃）+ feed 增量语义 + 溺水结算（票 W6-01）

死亡闭环：_dead 门 + death_penalty 掉落/XP + request_respawn 复活 + creative 不受伤（W6-02）；死亡当刻下车并清空拉弓进度，创造模式 `_hurt_stack` 直接返回（工具不磨损）；静态水 + swim 疲劳（W6-03）；按下沿锁存 + 实体射线排除方块层（W6-04）；近战实装（W8-03）：attack() 冷却 f² + 暴击 + 疾跑击退加成 + 疲劳 attack + 工具命中扣 data.damage，damage() 无敌帧补差不重置计时（V#24），切换快捷栏重置 _last_attack_tick；票 R3-02 C2：可从 mc_player.tscn 实例化（_ready 场景子节点优先，缺则补建，与 McPlayer.new() 结果一致）

  2026-12-24：进食门禁——饥饿未满、创造模式或物品在 `rule("always_edible_items")` 里都能开吃（vanilla 金苹果、蜂蜜瓶）；吃完栈空时生存模式把 `rule("food_container_items")` 表里的容器放进原格（蘑菇煲 → 碗、蜂蜜瓶 → 玻璃瓶），栈未空时容器进背包、放不下丢脚边，创造模式不消耗也不给容器；受击护甲磨损跳过 `rule("elytra_item")` 指定的物品（鞘翅只因滑翔损耗——同日第二批起 `_glide_tick` 每 `rule("elytra_glide_wear_ticks")` 刻对胸甲位扣 `rule("elytra_glide_wear")` 点，走 `_hurt_stack`；`_glider_usable` 是 `_can_glide` 与扣耐久共用的判定：耐久只剩 1 点后不再损耗、也不能再起滑）。同日第二批另两处：`_eat_tick` 的进食刻数先查 `rule("eat_ticks_items")`（物品 id → 刻数），查不到才用 `eat_ticks`（vanilla 蜂蜜瓶 40 刻）；`_try_use` 在 use_item 钩子没消费、放块之前先调 `_equip_held`——物品 `tool.type == "armor"` 时按 `tool.slot`（helmet / chestplate / leggings / boots）找盔甲格，格空才穿一件，穿上了本次右键到此为止，格已占照旧往下走放块

interface: health/hunger/air/saturation/exhaustion/xp_level/xp_points/selected_slot/inventory/pose · damage/heal/feed/add_xp/look_target/attack/teleport/eye_pos/knockback/request_respawn · died/respawned/stats_changed

依赖: Mc（world/entities/hooks）、internal/{rule_defaults, player_motor, ray_merge, combat, break_settlement}、McInventory / McRayHit

可测性: headless GUT tests/unit/test_player_physics.gd + test_day_one_loop.gd + test_combat.gd（W8-03）+ test_player_touch_tap.gd（票 R2-07 ① 非首帧按下沿锁存消费）；2026-12-24 补 tests/unit/test_food_eat.gd（进食规则五例）与 tests/unit/test_elytra_and_bosses.gd::test_elytra_does_not_wear_from_damage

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

  2026-12-24：`fuel_ticks` 的 FUEL 输入接受 `#标签`（与 `smelt_result` 同口径：先比物品 id，再按 `Mc.items.in_tag` 查标签成员，命中第一条即返）；vanilla 燃料表补到 41 条（13 条按标签），云杉木板、各类原木、木门、木台阶、羊毛、烈焰棒、竹子等可作熔炉燃料

interface: register / match / smelt_result / fuel_ticks（engine-api §3.2；smelt/fuel W5–6）

依赖: Mc（门面）、McRecipe / McStack、Mc.items.in_tag、McPacks._loading_id（登记归属）

可测性: 零 SceneTree；GUT tests/unit/test_recipes_match.gd；2026-12-24 补 tests/unit/test_recipe_sweep.gd（全量配方自匹配、熔炼与燃料标签成员逐成员可解析）


### `godot/mc_engine/public/mc_save.gd`

mc_save.gd — public

职责：McSave 服务（Mc.save）存档 9 成员（engine-api §3.7）：save → Signal（可 await）、load/has/delete/list、

  读档恢复 meta.entities（McEntities._load_list，W1-07 空位）+ 暂存 meta.player、world_started 后写回玩家（票 W6-04 端到端暴露：此前只写不读，读档后满状态空包）；票 R2-07 ②：片段登记归属包（McPacks._registries 协议，卸包回滚；成员数 9 不变）；2026-12-23：整存只写脏列与内嵌实体清单变了的列、卸载把列文件里的内嵌实体原样写回（2026-12-25 起改为现算，见文末「待修清单 D18」一节）、读档时未注册的片段原样留到下一次整存（见文末同日增量一节）

interface: persistence_reliable · save/load/has/delete/list · export_file/import_file（W3–4 stub）· register_fragment

依赖: Mc（world/clock/events/game/entities）、internal/{one_shot,save_format,chunk_codec,chunk_column}

可测性: headless GUT tests/unit/test_save.gd（round-trip / 挂起恢复 / 坏元数据 / fragment）+ tests/unit/test_day_one_loop.gd ⑫

禁止事项: 本文件外引擎文件禁 FileAccess / DirAccess / user://；只存 modified 列（R-09），整存只重写其中上一次落盘后又改动过的（`save_dirty`）与列文件里内嵌实体清单变了的列；不存墙钟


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

依赖: Mc（AIR 归属）、McBlockState / McRayHit、internal/{world_topology,section,chunk_column,one_shot,block_updates,break_settlement,placeholder_atlas,nav_scan（缓存作废通知）}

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

可测性: headless GUT（tests/unit/test_goals_target.gd ⑭；攻击者已释放的读点见 tests/unit/test_w1_shared_goals.gd）

禁止事项: 不自己订阅事件（hurt_by 由 VanillaPack 订阅 entity_hurt 写入，接线 W8）；stop 清 data["target"]；从 `data` 取出的 `hurt_by` / `owner` 可能是已释放的实例，先 `is_instance_valid` 再 `is`——对已释放的实例做 `is` 每次评估报一条引擎错误（2026-12-21，包侧各 goal 与引擎里同类的读点一并改成这个顺序，见决策日志同日一节）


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

职责：附魔台屏幕（`screen_id = &"enchanting"`）——继承 `hud_screen.gd`，统计周围书架数（0–15，走 `enchant_bookshelf_tag`），驱动 `enchant_engine.gd` 3 档附魔预览、青金石槽过滤（走 `enchant_lapis_item`）与扣级执行；关屏安全回包。2026-12-24（道具体检第二批）：报价按钮上的附魔名改走 `hud_screen._enchant_name`（译键 `enchantment.minecraft.<id>`，查不到回退原 id）；等级仍写成阿拉伯数字（「锋利 3」），不是罗马数字。

### `godot/mc_engine/internal/hud/hud_anvil.gd`

职责：铁砧屏幕（`screen_id = &"anvil"`）——继承 `hud_screen.gd`，驱动 `anvil_grindstone.gd` 双槽合并/附魔书转移/修复/改名预览、经验消耗与一键锻造（合并附魔：同级升一级、不同级取高者，合并之后再钳到 `max_level`，两件满级合并停在满级）；关屏退回输入槽不退预览输出槽。

### `godot/mc_engine/internal/hud/hud_grindstone.gd`

职责：砂轮屏幕（`screen_id = &"grindstone"`）——继承 `hud_screen.gd`，驱动 `anvil_grindstone.gd` 祛魔与双件合修并经 `McPlayer.add_xp` 返还经验。取走产出后的延迟结算带 `_settle_queued` 标志：unbind 先同步结算再退料，结算只做一次（2026-12-22，与铁砧同一做法）。

### `godot/mc_engine/internal/hud/hud_brewing.gd`

职责：酿造台屏幕（`screen_id = &"brewing"`）——继承 `hud_screen.gd`，桥接 5 槽持久容器（3 瓶 + 原料 + 燃料），订 `Mc.clock.tick`（零帧回调）读 `Mc.world.get_block_data` 同步酿造进度与燃料条。

---

## 增量模块说明（2026-12-14：音频与背景音乐系统）

设计取舍、事件词表与素材管线见 [audio-system](audio-system.md)。

### `godot/mc_engine/internal/audio_pool.gd`

职责：声音池与 BGM 导演，`McAudio` 六个成员的全部实现载体（`PROCESS_MODE_ALWAYS`，暂停时音乐与 UI 音不断）。① 事件表：按包登记 `{事件: AudioStream 或 Array}` 并记归属，支持包装卸回滚；未登记的三段式事件 `a.b.c` 回落 `a.generic.c`。② 播放：2D / 3D 双池，同时发声上限走 `rule` 键 `audio_max_polyphony_touch` / `audio_max_polyphony_desktop`，满员抢最久未用的声部；每条流起播前复位音量 / 音高 / 总线（修掉 3D 声部复用时音量被上次事件残留的问题）；冷却 = 前缀表 `audio_cooldowns`（最长前缀匹配）+ 按「事件 @ 空间格」去重；增益 = 前缀表 `audio_gain`（钳 0–1）；音高抖动 `audio_pitch_jitter`；3D 按 `audio_3d_unit_size` / `audio_3d_max_distance` 与听者距离裁剪。③ BGM 导演：取 `music.<情绪>` 歌单（`_playlist_for` 把单流归一成歌单），洗牌袋不连播、16 首历史环避免短期重复，首曲延迟与曲间留白走 `rule` 键并经 `Mc.clock.schedule` 排程（零墙钟），双播放器交叉淡化，语音播放时闪避。④ 循环通道（雨声，运行时把 ogg / wav 标成循环）、语音槽（`play_voice` 返回的 Signal 发一次 `played` / `failed`）、短音效预热、按世界种子重播随机序列。

interface: 由 `McAudio` 转调的 `_register` / `_begin_pack` / `_end_pack` / `_rollback` / `_play` / `_set_music` / `_stop_music` / `_play_voice` / `_start_loop` / `_stop_loop` / `_prewarm_short_sounds` / `_reseed`，以及 `audio_events.gd` 取用的 `_randf` / `_randi_range`（无 `class_name`）

依赖: `internal/rule_defaults.gd`、AudioServer / Tween；时间一律经 `Mc.clock`。

### `godot/mc_engine/internal/audio_events.gd`

职责：引擎自带的事件 → 声音连线。订阅 `block_broken`（`dig.<材质>`）、`block_edited`（`player_place` → `place.<材质>`；带 `open` 属性的方块翻转 → `open.<材质>` / `close.<材质>`）、`explosion`、`entity_hurt`（受击方 `entity.<主体>.hurt`，玩家出手命中另播 `entity.player.attack[_crit]`）、`entity_died`、`item_picked_up`、`item_broke`、`player_died`、`weather_changed` / `layer_changed`（主世界且非晴天 → 雨声循环，离开主世界停）、`phase_changed`、`world_ended`。环境音导演订 `Mc.clock.tick`：每 `audio_ambient_scan_ticks` 扫一次，半径 `audio_ambient_radius` 内的 mob 首扫只登记下次发声刻（实体 meta `audio_next`，区间 `audio_ambient_min_ticks` … `audio_ambient_max_ticks`），到点播 `entity.<主体>.ambient`（幼体音高 `audio_baby_pitch`）；晴天白天的主世界按 `audio_birds_chance` 播 `ambience.birds`。

interface: `attach(pool)` / `detach()` / `_on_tick(n)`（无 `class_name`）

依赖: `internal/rule_defaults.gd`、`internal/weather.gd`（只读 `current`）、`Mc.events` / `Mc.clock` / `Mc.entities.overlap`。

### `godot/mc_engine/internal/player_audio.gd`

职责：`McPlayer` 侧的音频触发点集合，只做节奏判定与转调 `Mc.audio.play`，自己不持节点。脚步按累计水平位移每 `audio_step_distance` 一声（`step.<脚下材质>`）、水中每 `audio_swim_distance` 一声划水、入水时下落高度 ≥ `audio_splash_fall` 播水花、持续挖掘每 `audio_dig_hit_ticks` 播 `hit.<材质>`（`internal/mining_controller.gd` 回传已过 / 总刻数）、进食按 `audio_eat_bite_ticks` 分口咬嚼（饮品走 `entity.generic.drink` 且吃完不打嗝）、拉弓 / 放箭、盾挡、受击、升级，以及开屏 `ui.<screen>.open`（界面离树时补 `ui.<screen>.close`）。

interface: `stepped` / `swam` / `enter_water` / `mine` / `eat_bite` / `eat_done` / `bow_draw` / `bow_shoot` / `shield_block` / `hurt` / `levelup` / `screen_open`（无 `class_name`；仅 `mc_player.gd` 调用）

依赖: `internal/rule_defaults.gd`、`Mc.audio`。

### `godot/packs/vanilla/music_director.gd`

职责：VanillaPack 的 BGM 情绪决策。`mood_for(layer, night, danger)`：下界 → `nether`，非主世界 → `night`，危险中 → `battle`，否则按昼夜 `night` / `day`；`is_night` 按日相表的 `night_start` … `sunrise_start` 判夜。`vanilla_pack.gd` 订阅 `world_started` / `world_ended` / `phase_changed` / `layer_changed` 后调 `Mc.audio.set_music`（情绪未变不重设，避免重头播），玩家被非被动类别的 mob（`def.category != &"passive"`）打中后 `_DANGER_TICKS`（200 刻）内进 `battle`、到期回落。`music.calm` 歌单已配但导演暂不选它，留给后续玩法态。

interface: static `is_night(tod, phases)` · static `mood_for(layer, night, danger)`

依赖: 只经公开 `Mc.audio` / `Mc.events` / `Mc.hooks`（T4 口径）。

## 增量模块说明（2026-12-15：多群系视觉 / 图集 512 / 地表花草 / 天气与选中框）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日一节；顶点属性与着色器细节见 `godot/mc_engine/public/VERTEX_CONTRACT.md`。

### `godot/mc_engine/internal/biome_blend.gd`

职责：群系色的查询与混合。`for_window_cells(world, c, sy, r, visit)` 枚举区块 `c` 的 4×4 群系格向外扩 `r` 格所得窗口里的每一格，逐格调公开的 `Mc.world.get_biome`（取该区段自下而上的第三段，与原先直接读列数组时的下标同值），空群系跳过；`window_color(...)` 在此之上按 `rule` 键 `biome_colors` 的一个通道求平均，没有该通道的群系不计入分母。`sample_color / biome_color / section_tint_color` 是逐位置的旧入口，保留给已有调用方。

interface: static `for_window_cells` / `window_color` / `sample_color` / `biome_color` / `section_tint_color`（无 `class_name`）

依赖: `internal/rule_defaults.gd`、`internal/world_topology.gd`；只经公开的 `Mc.world.get_biome`，不新增 T8 seam。

### `godot/mc_engine/internal/chunk_view.gd`（区段着色查找表）

职责：在原有区块视图之上维护一张全局的「区段 → 草 / 叶 / 水色」查找表贴图（64×256 RGBA8，4096 槽，键与散列式见 VERTEX_CONTRACT）。`sync_section` 提交区段网格时把网格结果里的 `biome_tint` 写进本区段的槽；表内容只在这时改，`lut_flush` 每帧最多上传一次。着色器按区段原点自己查表，所以每个区段一份色不需要重建网格，也不需要按区段拆材质。半透明材质（水 / 冰 / 玻璃）是进程内单例，`McWorld` 每刻延迟调一次 `sync_translucent` 从方块材质同步共享参数，每次取用它（`_translucent_material()`）也同步一次——它跨套件、跨世界存活，只靠每刻同步的话，包重新装载后到下一刻之间取用会拿到上一份参数（全量 GUT 里 `test_atlas_animations` 因此依赖执行顺序，现由 `test_translucent_material_resyncs_on_take` 覆盖）。

interface: static `lut_texture` / `lut_ensure` / `lut_key` / `lut_slot` / `lut_slot_of` / `lut_entries` / `lut_write` / `lut_lookup` / `lut_count` / `lut_image` / `lut_flush` / `lut_clear` / `sync_translucent`（无 `class_name`）

依赖: `Mc.world.block_material` 的 `biome_lut` 参数。

### `godot/mc_engine/internal/streamer.gd`（每区段着色）

职责：`_section_biome_tint(c, sy)` 为每个待网格化的区段算一份着色：窗口 = 该区块 4×4 群系格向外扩 `biome_blend_radius`（钳 0–4）格，经 `biome_blend.for_window_cells` 枚举，草 / 叶 / 水三个通道各自对有该通道的群系求平均；`biome_colors` 为空表时返回空字典（不着色）。只有网格里带草 / 叶 / 水着色顶点的区段才挂 `biome_tint`（顶点色 alpha 在 0 到 0.5 之间，即着色器会查表的这三类面；流送器 `_has_tint` 判定，调色板里没有这三类着色方块的区段连群系色都不算，`_tint_possible` 判定），提交时由 `chunk_view.sync_section` 写进查找表。纯石头的洞穴这类区段不占查找表槽：视距 12（暂停菜单滑条上限）实测有可见面的区段约 5700 个，多过 4096 槽，其中含着色顶点的只有约 860 个。天空色用同一个窗口函数（见 `mc_world.gd`）。

依赖: `internal/biome_blend.gd`、`internal/rule_defaults.gd`。

### `godot/mc_engine/public/mc_world.gd`（天空色跟群系）

职责：白天天色 = `biome_blend.window_color(self, 相机所在区块, 区段, &"sky", sky_day_color)`，结果按「相机所在区块 + 区段」缓存，跨区块或跨区段时重算；`_update_sky_color` 用它与 `sky_night_color` 按日相插值，同时写背景色、雾色和天空球的 `day_color`。`biome_colors` 无 `sky` 通道或为空表时回落 `sky_day_color`。公开成员无变化。

### `godot/mc_engine/internal/chunk_mesher.gd`（cross 坐标修正）

职责：修正 cross 类方块的格坐标解码——体素序 `x + 16·(z + 16·y)`，此前把 y、z 读反，cross 方块被画在 `(x, z, y)`。新用例 `test_chunk_mesher_contract.gd::test_cross_kind_geometry_asymmetric_cell` 用非对称格 (3, 8, 11) 覆盖这个缺陷；bridge fixture 已重生成。

### `godot/mc_engine/internal/weather.gd`

职责：降水类型按群系——`precip_kind_at(pos)` 查相机所在位置的群系，再查 `rule` 键 `biome_precipitation`（`rain` / `snow` / `none`，缺省 `rain`），雪原下雪、沙漠与热带草原无降水；雨与雪各自读 `rain_fall_speed / rain_gravity` 与 `snow_fall_speed / snow_gravity`，粒子寿命 = 穿过 `precip_fall_height` 的下落时间（匀加速公式；高度 ≤ 0 按 16 格），下落时间 ≤ 0（零包缺省全 0）时不显示降水，也不把寿命写成 0。雨丝 1/32 × 3/4 格淡蓝半透明，雪花是小方片、纯白、带 8° 散布。降水节点跟随相机。相机所在柱体透天时用盒形发射；被遮住（树下、屋内）时改用逐列发射点：半径内每个已加载的列，从相机高度往上扫一段，没有遮挡的列各出一个点（x、z 带 ±0.25 格、y 带 ±1 格的确定性抖动），写进 `emission_point_texture`，`emission_shape` 设为 `EMISSION_SHAPE_POINTS`，`emission_shape_scale` 取 `(2 × rain_radius, 2, 2 × rain_radius)`、`emission_shape_offset` 取 `(-rain_radius, -1, -rain_radius)`，贴图颜色 = 相对节点的偏移除以 scale 再加 0.5。这样写是因为引擎点状发射的局部位置等于贴图颜色乘 `emission_shape_scale` 再加 `emission_shape_offset`（v4.7.2 实测，没有居中那一步）。一个露天列都没有时（深洞、密闭房间）不显示。逐列查询按列缓存，`block_edited` 只清被编辑的那一列。`_strike_at` 之后 `_ignite`：按 `lightning_fire_chance` 在落点格放 `lightning_fire_block`（需 gamerule `doFireTick`，落点须为空气或可替换方块）。`precip_kind_now()` 与 `_camera_pos()` 是静态函数，音频的雨声循环据此决定是否播放。

interface: `tick` / `reset` / `attach_rain` / `snapshot` / `restore` / `force_state` / `precip_kind`；static `precip_kind_at` / `precip_kind_now` / `sky_mult` / `_camera_pos` / `_fall_time`；static var `current`（无 `class_name`）

依赖: `internal/rule_defaults.gd`、`internal/gamerules.gd`、`internal/world_topology.gd`；只经公开的 `Mc.world.get_biome`。

### `godot/mc_engine/internal/block_outline.gd`

职责：选中框按方块的实际形状画。cross 类（花草、火把等）画内缩 1/8、高 3/4 的小盒；`hitbox == "none"` 不画；其余取 `block_shapes.boxes_for(state)` 的每个子盒（半砖、楼梯、栅栏、门、活板门、梯子、仙人掌、箱子等，随方块状态变），没有子盒时整格；全部子盒的棱合成一个线框网格，几何不变时不重建。`outline_width ≤ 0`、玩家死亡或不存在、游戏暂停、或 HUD 屏幕栈非空时隐藏。

interface: `clear` / `_on_tick(n)`（无 `class_name`）

依赖: `internal/block_shapes.gd`、`internal/rule_defaults.gd`；订阅内部事件 `mc:hud_screens`（见 `mc_hud.gd`），不读 HUD 私有字段。

### `godot/mc_engine/public/mc_hud.gd`（屏幕栈通知）

职责：`open` / `close` / `_close_screen_id` / `_close_all` 四处改动屏幕栈之后发一次内部事件 `mc:hud_screens`，载荷为栈深。名字带 `mc:` 前缀，不在 `McEvents.EVENTS` 公开名表里，供引擎内部模块得知「有没有界面开着」；公开成员仍为 5 个。

### `godot/packs/vanilla/gen/flora_surface.gd`

职责：地表花草生成器（`stage = decorate`，优先级 30，排在树之后；只在 `worldgen_profile == "overworld"` 时工作）。每格先看地表高度（海平面以下不放）与群系，再查群系表：草的概率随一张低频噪声在 0–2 倍间起伏，花只在噪声值超过 0.2 的花簇里按权重抽一种，枯木只长在沙 / 泥土类地表。已定义的 9 种花草全部到场：7 种花（平原 = 蒲公英、虞美人、雏菊、矢车菊、绒球葱；森林与白桦林 = 虞美人、蒲公英、铃兰、绒球葱；丛林 = 蒲公英；沼泽 = 兰花），加短草与枯木。雪原、针叶林、蘑菇岛与苍白花园无花（前两者与苍白花园有草），热带草原有草与少量枯木，沙漠只有枯木。随机种子取 `hash([world.seed, 区块坐标, 脚本路径])`，与地形噪声独立；按 4 行一片分步执行，沿用生成器的分片协议。

interface: `apply` / `apply_step`；static `table_for(biome)`（无 `class_name`）

依赖: `packs/vanilla/gen/biomes_overworld.gd` 的 `chunk_heights`；只经公开的 `Mc.world.get_biome / get_block / edit`、`Mc.blocks`、`Mc.hooks`。

### `godot/packs/vanilla/vanilla_pack.gd`（动画贴图）

职责：`_setup_atlas` 读图集 JSON 的 `_meta.anim`，把每个动画条映射到一组着色器 uniform（water_still / lava_still / fire_0 → `*_anim` + `*_frame`），并订 `Mc.clock.tick` 按 `frametime` 推进帧号；卸包时断开订阅并清零 uniform。

### `godot/tools/bake-block-atlas.mjs` · `godot/tools/bake-biome-colors.mjs`

职责：前者把图集从 256×256 扩到 512×512（32×32 格），并把水 / 岩浆 / 火焰的逐帧贴图全量排进图集，`_meta.anim` 记每个动画条的首帧格、帧数、每行帧数与每帧刻数；`--verify` 逐字节比对。后者从 client-1.21.4.jar 的群系定义里多取 `effects.sky_color` 写进 `biome_colors.json`（缺省 `0x78A7FF`）；`--verify` 同样逐字节比对。

## 增量模块说明（2026-12-15：原版 NBT 结构模板引擎 / 村庄 / 雪屋 / 前哨站 / 废弃传送门）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日一节。要点：预建结构在离线烘焙阶段从 client-1.21.4.jar 的 `.nbt` 模板转成一份 JSON 文档；运行期引擎只做一件事——把一份模板按固定原点、给定旋转与镜像盖进世界，并按区块裁剪。拼图怎么拼、雪屋三层怎么叠、地基填多深、门口走道铺多长，全在 vanilla 包里，数值走 `rule` 键 `structure_templates` / `structure_spacing`。

### `godot/mc_engine/internal/structure_engine.gd`

职责：结构模板印章底座，静态函数集合，零内容（不认得任何原版方块 id 与玩法数值）。

- **坐标换算**：`to_world(local, size, rot, mirror)` 与 `to_local(placed, …)` 互为逆映射；先镜像后旋转，`rot` 1 = 俯视顺时针 90°（北→东），奇数旋转时放置尺寸的 x、z 互换（`placed_size`）。`rot_props` 同步改写方块状态：`facing` 每步北→东→南→西，镜像 x 东西互换、镜像 z 南北互换，奇数旋转 `axis` x↔z；`rot_dir` 对拼图接口的朝向向量做同样变换。`placed_box` 把模板空间的盒换算到世界。
- **网格起点**：`grid_start` / `nearby_starts` / `clip_box` 给出按 seed 确定的结构网格与区块裁剪，包里的同名函数与之逐值相等。
- **入口 `run(world, chunk_pos, requests)`**：一批请求按「贴地件优先 → 层数 → 原点 x、z、y → 名字」排序后逐个写入。模板是内联字典（`template: {…}`）或 `template: 名字` + `source: res://…json` 的文档键（`doc` 缓存文档，`compile` 把 base64 的 `cells` 解成字节数组并缓存；空 `source` 直接返回空）。模板格式 = `size [x,y,z]` + `palette [{id, props?, data?, loot?}]` + `cells`（x 最快、其后 z、最后 y；0 = 未列出，n 指向 `palette[n-1]`，`id` 为空串 = 显式空气）+ 可选 `entities`。
- **请求字段**：`origin`（世界坐标的固定原点）、`rot` 0–3、`mirror`（`""` / `x` / `z` / `xz`）、`layer`（缺省 0）、`ground`、`clear`、`pad`、`skip`、`skip_cells`、`place_air`（缺省 true）、`loot`（战利品表映射）、`entities`。
- **区块裁剪**：每个请求只处理「本区块 ∩（放置盒 ∪ 清空盒 ∪ 垫路盒）」，所以同一批请求发给任何相邻区块都只写各自那一列，拼起来等于整体；生成期写邻区块会被 `McWorld.edit` 拒绝并计入 `_gen_warned`，用例据此断言为零。
- **写格规则**：未列出格保留原方块；显式空气替换；调色板 `data` 写进块数据；`loot` 经 `Mc.clock.schedule(1, …)` 下一刻调 `_fill_loot`（种子 = hash(seed, 坐标)，逐槽确定；池按 `chance`、`rolls`、`weight`、`min / max` 抽，未注册物品跳过，非容器位置与未加载区块不动）。**层**：同一批里高层件的格压过低层件，高层没列出的格保留低层；地基类的改写（填充 / 清空 / 垫路）不得动同层或更高层已写的格，层 −1 留下的空格可以被填——前哨站底板与塔基就是这个口径。层与软 / 硬格的记录只在同一批内有效，所以一座结构的全部请求必须同批发出（生成器每次 `stamps` 返回整份计划）。
- **落地 `ground.mode = floor`**：`height(wx, wz)` 返回地表方块 y。有 y=0 实心格的列（`thin = false` 时是全部列）从 `max(y_t + 1, origin.y − depth)` 填到 `origin.y − 1`（`fill`；默认不覆盖已有实心块，`overwrite = true` 才覆盖）；列里有任何列出格且地表高于基座时，从 `origin.y + clear_from` 清到地表（`clear_from = 1` 保留地表那一格）。
- **贴地 `ground.mode = drape`**：每列以 `height(x, z) + offset` 为底，写下的格记为「软格」，刚体件的地基填充可以盖过软格；`skip`（世界 xz 盒）内的列整列不写，街道用它绕开房屋。
- **`clear`**（模板空间盒 → 空气）、**`pad`**（`box` + `block` + `fill` + `depth` + `headroom`：盒顶面 y 为路面，向下填到地表，向上清 `headroom − 1` 格；盒可以伸出模板之外，典型是门口走道）、**`skip_cells`**（模板空间六元盒，盖住的格不写，典型是底板只留轮廓）。盒可写 `[x0, y0, z0, x1, y1, z1]`，也可写 `[Vector3i, Vector3i]`。
- **实体**：模板 `entities` 与请求 `entities` 的 `pos` 是模板局部坐标，换算后只入队所在区块；`on_column_generated(world, c)` 在该列生成完毕后把队列一次性刷成实体，每列只刷一次。已刷过的列由 `spawned_snapshot` / `spawned_restore` 存取（存档片段 `mc:structure_spawns`）。贴地件的实体 y 取所在列地表，`skip` 盒内的实体丢弃。

interface: static `reset` / `doc` / `template` / `compile` / `placed_size` / `to_world` / `to_local` / `rot_dir` / `rot_props` / `placed_box` / `grid_start` / `nearby_starts` / `clip_box` / `run` / `on_column_generated` / `spawned_snapshot` / `spawned_restore`（无 `class_name`）

依赖: 只经公开的 `Mc.world.edit / get_block / get_container / set_block_data / chunk_of / is_loaded / seed`、`Mc.blocks`、`Mc.items`、`Mc.entities.spawn`、`Mc.clock.schedule`；不直接读 `rule`，数值由包在请求里给齐。

### `godot/mc_engine/public/mc_world.gd`（stamps 协议）

职责：`_gen_run` 对每个生成器先问 `has_method("stamps")`，有就调 `stamps(chunk_pos, world, rng) -> Array` 交给结构引擎执行，再照常走 `apply_step` / `apply`。这是鸭子类型的可选协议，与 `apply_step` 同级，`McGenerator` 的公开成员不变。另登记存档片段 `mc:structure_spawns`，`_begin` / `_end` 时调 `_StructureEngine.reset()`。

### `godot/mc_engine/internal/streamer.gd`

职责：`_gen_commit_after_sky` 在刷怪引擎之后调 `_StructureEngine.on_column_generated(_world, c)`——结构实体等该列天光算完再出现，与自然刷怪同一时点。

### `godot/mc_engine/internal/block_shapes.gd` · `block_updates.gd`

职责：`_shape_entry` 额外读 `attach` 与 `axis` 属性（写法 `hit:value`），壁挂火把、梯子、原木、栅栏门等随状态变形；`_check_support` 的锚点改为「完整碰撞箱或 path 形状」，不带 `facing` 的壁挂件以四个水平邻格中任一为锚。

### `godot/packs/vanilla/gen/structure_planner.gd`

职责：把结构类别与网格起点变成一批印章请求（`plan(kind, seed, sc, cfg, height)`，按 `seed | kind | 网格单元` 缓存）。

- **拼图装配（村庄 / 前哨站）**：从 `start_pool` 取首件放在网格起点附近，沿每件的 `jigsaws` 逐层挂接，最多 `depth` 层。挂接规则是 `source.target == target.target`；对齐旋转 `r = (源外向下标 + 2 − 目标 front 下标) mod 4`，`joint = rollable` 时随机；接合点 = 源 jigsaw 世界坐标 + 源外向，子件原点 = 接合点 − 旋转后的目标 jigsaw 局部坐标；贴地源（`terrain_matching`）的接合点 y 取地表 + 源局部 y。候选拒绝条件：放置盒离村庄中心超过 `max_distance`；非中空的刚体件不得与已有刚体盒（带入口的件向外扩 `entrance_length`）相交、不得与已占格重合、放置盒内地形起伏（每 4 格采样）大于 `max_relief`；贴地件不得与任何已有盒或格重合。`pool_chance` 按池抽稀（村民、猫、铁傀儡等）；整村可按 `mirror_chance` 沿 x 镜像。
- **层**：中空件（实心格 < 列出格 × `hollow_ratio`，如动物圈、田垄）层 −1，其余刚体件层 0。雪屋的顶层在层 0、井段逐段 +1、地下室最高，地下室因此最后写。
- **请求**：刚体件带 `ground`（floor；`fill`、`foundation_depth` 取自 `structure_templates`）、`pad`（门口走道）与 `skip_cells`（前哨站底板）；贴地件带 `ground`（drape；`offset` = 模板 y=0 有实心格取 0，否则 1）与 `skip`（刚体件的 xz 盒）。首件 `clear_from = 1`。
- **门口走道**：按模板 `doors`（`pos` + 外向 `out`，烘焙时由门方块算出）。门外一格铺台阶（y = 门 y − 1）；门内走道列里该高度不是实心格的铺走道（y = max(门 y − 2, −1)）；从第一格模板外列起铺到 `entrance_length`。模板没有门时退回按名字含 `entrance` 的拼图接口铺。
- **雪屋**：顶层原点 y = 地表（`clear_from = 1`，地板替换地表）。活板门在顶层局部 (3,0,5)，井段的梯子柱在段内 (1,0,1)，地下室的梯子柱在室内 (3,·,7)；各件原点按「活板门与梯子柱对齐」在放置空间里逐件换算——两个尺寸不同的盒各自旋转后相减，不能先把偏移算好再旋转。入口清空盒 `[3,1,−3, 3,2,−1]`。
- **前哨站**：底板原点 y = 放置盒内最低地表（`skip_cells` 只留轮廓），瞭望塔在最低地表 +1，其余件贴地。
- **废弃传送门**：单件居中，原点 y = 最低地表（`clear_from = 1`，`fill` 填底）。
- **`box_template(key, pieces)`**：把盒 / 单格清单（沙漠神殿与废弃矿井仍用它）栅格化成同一套模板格式。每个类别只留最近一份，且包围盒最小角相同才复用——同一进程里不同网格单元的结构各有各的原点，不能按类别名复用。

interface: static `plan` / `box_template`（无 `class_name`）

依赖: `packs/vanilla/gen/biomes_overworld.gd` 的 `height_at` / `biome_at`；不引用 `mc_engine/internal`（T2），旋转 / 镜像在包内另写一份同口径的 `_rot`。

### `godot/packs/vanilla/gen/structures_overworld.gd`

职责：单个 `McGenerator`（`stage = structure`，优先级 10），`apply` 为空，全部经 `stamps` 发出。`worldgen_profile == overworld` 才工作；按 `structure_spacing` 表逐类枚举 `reach` 内的网格单元（村庄与前哨站 3、其余 1），每格调规划器；沙漠神殿与废弃矿井仍用盒清单转模板。地形高度取 `biomes_overworld.height_at`，建筑因此贴着真实地表。村庄中心所在区块写块数据 `village_spawn` 并发事件 `vanilla:village_house`（各一次）。战利品表由 `_pool` 把紧凑四元组转成引擎的池格式。

### `godot/tools/nbt.mjs` · `bake-vanilla-structures.mjs` · `bake-vanilla-blocks.mjs`

职责：`nbt.mjs` 读 NBT（未压缩或 gzip 容器，13 种标签）。`bake-vanilla-structures.mjs` 从 client-1.21.4.jar 的 `data/minecraft/structure`、`worldgen/template_pool`、`worldgen/structure`、`loot_table/chests` 烘出 `packs/vanilla/structures/vanilla_structures.json`（112 模板 / 329 拼图接口 / 32 实体 / 17 池 / 4 结构 / 7 战利品表，约 314 KB；`--verify` 逐字节比对）：调色板保留方块状态，`cells` 以 base64 字节数组存放，每件另记 `jigsaws`（pos / front / target / pool / joint）、`doors`（由门方块与其朝向算出位置与外向）、`entities`、`listed` / `solid` 格数；`list_pool_element` 展平成一层；梯子的 `facing` 翻成「背对所附墙」的引擎口径。`bake-vanilla-blocks.mjs` 的结构方块清单扩到 174 种 / 269 物品（去皮原木、玻璃板、壁挂火把、土径、圆石楼梯、床、讲台等），贴图进 512 图集。

### 测试资产

`test_structure_engine.gd`（19 例，合成模板 + 自建方块包，不需要 vanilla）：往返与双射、属性改写、放置盒、16 种朝向逐格对照、跨四区块三种顺序与四份孤立切片拼合、未列出 / 显式空气 / `place_air`、floor 地基各选项、垫路、贴地与 `skip`、软格、层、`skip_cells`、清空盒扩裁剪、实体入队与一次性刷出、战利品、块数据与非法请求。`test_structures_village.gd`（7 例，vanilla）：计划确定、房屋落地与门洞畅通、区块顺序无关、村庄事件一次、三处地标计划、四种旋转的雪屋梯子井、地标生成零越界警告。`test_structures_cross_chunk.gd`（12 例）：网格起点、裁剪盒、包内同口径、盒模板栅格化与「原点变了必须重建」、沙漠神殿 / 废弃矿井跨四区块（含基座下砂岩地基逐块对照）、顺序与孤立切片、三个不同起点的矿井各落各位、跳过条件、战利品确定。

## 增量模块说明（2026-12-15：生存闭环——状态效果 / 附魔 / 药水 / 农田与床 / 双格方块与状态贴图）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「生存闭环补全」一节。公开面零新增：没有新的公开成员、钩子或事件，新数值全部是 `rule` 键（`engine-api-v0.1.md` v0.1.20 行）。

### `godot/mc_engine/internal/status_effects.gd` · `night_vision.gd`

职责：把效果列表折成一张修饰表 `mods` 交给宿主消费。`invisible`（bool）、`night_vision`（bool）与 `absorption`（护盾上限，来自 `status_effects` 表的 `shield_per_level`，封顶 `absorption_max`）现在直接住在 `mods` 里；`_mark` 不再把它们写进宿主的 `data`（玩家没有 `data`，旧实现等于丢弃）。`invisible(effects)` 与 `shield_for(id, amplifier)` 给没有修饰表的调用方用。`night_vision.gd`（新）在效果开关时把区块材质的 `night_vision` uniform 置 1 / 0，两份区块着色器把它混进光照；世界重开时复位。

### `godot/mc_engine/public/mc_player.gd` · `mc_entity.gd`（效果消费链）

职责：`_effects_tick()` 从生存刻里拆出来，创造模式照常运行（药水因此可以喝、夜视生效）；`_eat_tick` 把带 `data.effects`（或 `mc:drinkable` 标签）的栈当饮品，满饥饿也能喝，喝完按 `potion_container_item` 返还容器。`damage()`：先过游戏规则开关（`do_fall_damage` / `do_fire_damage` / `do_drowning_damage` 关掉时，对应伤害种类直接返回 false；`McEntity.damage` 同），再抗性覆盖除虚空与饥饿以外的全部伤害类型、减免封顶 80%；吸收护盾先于生命扣减，余量 `_absorption` 随存档走；摔落缓冲按 EPF 再乘一次；`fall` 不吃护甲值也不磨损护甲（`equipment_combat.gd` 的 `_NO_ARMOR`），带 attacker 的受击按 `knockback` 规则击退。`attack()` 吃亡灵杀手 / 火焰附加 / 击退，`_fire_bow` 吃力量 / 无限（`enchant_infinity_needs_arrow` 为真时背包无箭射不出，Java 口径），弹药与投射物读弓的物品定义：`tool.ammo_tag` 是弹药物品标签（`_find_arrow_slot` 按它在背包前段找弹药），`tool.projectile` 是射出的实体 id；缺 `projectile` 的弓静默不射，引擎里不写任何原版 id（vanilla 的弓在 `items/vanilla_items.json` 与烘焙表 `tools/bake-vanilla-blocks.mjs` 里登记 `minecraft:arrows` / `minecraft:arrow`），`add_xp` 先修修补补，工具磨损前先过 `EnchantEngine.roll_durability`（耐久）。怪物侧对称：`damage()` 走同一套抗性 / 吸收，`_integrate` 吃 `jump_add`，`can_see` 对隐身目标把距离压到 `invisibility_see_range`，隐身实体的模型隐藏；喷溅药水命中的伤害取载荷 `damage`（回落 `potion_damage`），时长按 `potion_splash_falloff` 随距离衰减，投掷者自己也在范围内。

### `godot/mc_engine/internal/farming_bed.gd` · `random_tick.gd`

职责：`random_tick.tick` 每次采样在 `random_tick` 钩子之后调 `_farm`：带 `moisture` 属性的方块走 `step_farmland`（四格内有水则保湿 +1，否则 −1，降到 0 且上方为空时变回 `farmland_revert_block`），带 `age` 属性的走 `step_crop`（光照不低于 `crop_light_min`、概率 `crop_growth_chance`、脚下湿润概率翻倍）。作物龄以方块态为唯一真相，块数据里的 `age` 只服务没有 `age` 属性的纯数据作物（上限 `crop_data_age_max`）。`is_bed(state)` 按 `bed_tag` 认床；`try_sleep` 先把床位绑成个人重生点（块数据 `spawn_override` + 玩家 meta `bed_pos`），再按「夜晚或雷暴」与「8 格内无敌对生物」放行：时间归零、发 `mc:set_weather` 晴天、发 `player_slept`；被拒的原因经 `bed_sleep_denied_<reason>` 取提示文案。`respawn_pos_for` 在床还在时给床上那一格，否则回落世界出生点。骨粉：`use_bonemeal(stack, pos)` 只认 rule `bonemeal_item`（零包缺省空串 = 没有骨粉物品）声明的物品，对带 `age` 的方块调 `apply_bonemeal` 一次推进 2–5 龄（封顶），由 `McPlayer._try_use` 在 `use_item` 钩子之前调用并消耗一件；随机数按世界种子、格子与刻数现取，不占世界随机流。

### `godot/mc_engine/internal/block_updates.gd` · `public/mc_blocks.gd`（放置与支撑）

职责：`twin_offset(def, state)` 是「另一半在哪」的唯一口径——`half` 取值 `lower / upper` 竖向叠放（上格 = 下格 + 1），`foot / head` 沿 `facing` 横向排（头 = 脚 + 朝向）；`facing_dir(state)` 把 `facing` 换成方向向量，`facing_of(normal)` 反过来。`stacked_on_twin` 让上半格以下半格为支撑，不再要求自己脚下有实心块。`mc_player._try_place` 据此一次放两格（第二格也要可替换、无实体阻挡、横向时各自要有支撑），`mc_world._twin_of` 用同一偏移把另一半以 `pack` 原因移除（不结算掉落）。带 `foot / head` 的方块朝向取玩家视线（床头朝远处），其余带 `facing` 的取视线反向（熔炉、楼梯正面朝玩家），`side_facing` 支撑的取点击面法线。`McBlocks._normalize` 改为一律存定义允许表里的规范值：此前 `&"north"` 这类 `StringName` 字面量原样进状态，下游所有 `is String` 判断（锚点、半砖类型、形状旋转）全部落空。

### `godot/mc_engine/internal/chunk_mesher.gd` · `custom_mesher.gd`（状态贴图）

职责：`face_cells(def_id, cross, atlas_map, grid, state)` 按方块状态取六面格位：`front` 槽落在 `facing` 面（原先恒在北面；`FRONT_FACE` 表），`axis x / z` 的端面贴图挪到对应两端、上下两面改用侧面贴图；图集条目可带 `states` 表（键「属性=值」，多条件逗号分隔），`state_override` 取全部命中且条件最多的一条覆盖槽位。`streamer` 两处与 `custom_mesher._emit_boxes` 都传入调色板里的状态，所以同一方块的不同状态（点燃的熔炉、不同龄的小麦、门的上下半）各有各的贴图。

### `godot/mc_engine/internal/brewing_engine.gd` · `hud/hud_brewing.gd`

职责：`accepts_fuel(stack)` 只认 `brewing_fuel_item`（零包缺省空串 = 没有燃料物品）；酿造屏的燃料槽经 `inv_bridge` 的 `accept` 回调过滤。修饰配方（`modifier` 非空的行）对同一瓶药水只生效一次：生效后把修饰名记进物品数据 `brewed`，再匹配时跳过已记过的修饰；`extend` 与 `amplify` 互相排斥（2026-12-24，原版口径：延长过的不能再强化、强化过的不能再延长），材料与燃料都不消耗；标记随物品数据进存档，旧存档的药水没有这一项，按未修饰处理。

### `godot/packs/vanilla/`（包侧）

职责：`vanilla_pack.gd` 的 `break_ticks` 吃效率（`enchant_efficiency_base`）、`block_drops` 吃精准采集 / 时运（战利品条目可带 `fortune` 与 `age_min / age_max`）、`can_edit` 按 `crop_soils` 限定作物只能种在指定土上、随机刻过滤表补 `age / moisture`。`m5_survival.gd`：`_till`（锄头 + `tillable_blocks` → 耕地，水源四格内满湿）、`_fill_bottle`（只对水位 8 的水源）、`_throw_splash`（生成 `splash_potion` 实体并带效果载荷）、`_wear_tool`（耐久附魔；玩家 meta `game_mode` 为 `creative` 时不磨损，`m3_behaviors.gd` 的打火石磨损同判）；旧的 `_grow_crop` 与 `_sleep` 删除。`goals/rule_util.gd` 的 `damage_bonus(e)` 给近战目标加力量 / 虚弱。`m3_behaviors.gd` 的 `_toggle_door` 同时翻门的上下半。数据：4 把锄头、`splash_potion` 物品、`oak_door` 补 `half: [lower, upper]`，结构烘焙保留门的上下两格，图集 `STATE_FACES` 表烘出熔炉 / 高炉 / 烟熏炉点燃、红石灯点亮、干耕地、小麦 0–7 龄、门上下半、床头枕头。

### 测试资产

`test_survival_effects_enchants.gd`（18 例）：吸收、抗性（魔法吃 / 饥饿不吃 / 封顶）、创造模式效果与夜视 uniform、隐身探测距离、怪物的抗性 / 吸收 / 力量 / 虚弱 / 跳跃提升、喷溅衰减（含投掷者）、11 种附魔的实际效果、喝药水返还瓶子、喷溅药水不可喝、装水、投掷、燃料槽过滤。`test_farming_placement.gd`（16 例）：锄地、播种土限、骨粉、随机刻农田、过滤掩码、实时循环精确计数、缺土作物脱落、床两格 / 拆除 / 睡眠 / 重生、半砖、楼梯、梯子与壁装火把、门两格与开关、图集状态贴图。`test_chunk_mesher_contract.gd` +1（`face_cells` 随状态）；`test_stations_hud_e2e.gd` +1（酿造台屏燃料槽的桥接过滤：拒收煤 / 烈焰棒 / 水瓶，只收烈焰粉，瓶槽不受影响）。

## 增量模块说明（2026-12-16：红石刻循环 / 多维度穿梭 / 鞘翅与 Boss / 袭击 / 进度自动计数）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「红石 / 多维度 / 终局接线」一节。公开面零新增：没有新的公开成员、钩子或事件（`McWorld.switch_layer / current_layer` 是既有成员，此前没有完整的运行期链路），新数值全部是 `rule` 键（`engine-api-v0.1.md` v0.1.21 行）。本次新增 32 个键：红石 10（`redstone_updates_per_tick` / `redstone_observer_delay_ticks` / `redstone_observer_pulse_ticks` / `redstone_pistons` / `redstone_piston_head` / `piston_immovable_blocks` / `redstone_containers` / `redstone_rails` / `minecart_push_speed` / `minecart_off_rail_gravity`）、传送门 13（`portal_frame_tags` / `portal_block` / `portal_frame_block` / `portal_igniter_item` / `portal_links` / `portal_stay_ticks` / `portal_cooldown_ticks` / `portal_search_radius` / `end_portal_frame_tag` / `end_portal_block` / `end_portal_layer` / `end_entry` / `advancement_layer_stats`）、鞘翅与 Boss 4（`elytra_item` / `elytra_boost_item` / `elytra_max_sink` / `bosses`）、袭击 5（`raid_bad_omen_effect` / `raid_bad_omen_ticks` / `raid_trigger_radius` / `raid_step_ticks` / `raid_captain_chance`）。既有表新增子键：`layer_defs` 每层的 `profile / has_sky / ambient_light / fixed_sky_factor / sky_color`、`redstone_tags.detector`、`status_effects` 的 `minecraft:bad_omen`、`advancements` 的 `kill_wither`、`translucent_alpha` 的 `nether_portal`。四个刻循环模块都是 `McWorld` 持有的内部实例（与 `block_updates` 同一形态），公开类成员数不变。

### `godot/mc_engine/internal/layer_defs.gd`

职责：层定义读取器，静态函数集合，零内容。根层固定为 `overworld`；其余层的定义取自 `rule` 键 `layer_defs`（每层一张表：`profile` 生成剖面、`has_sky` 有无天光、`ambient_light` 环境光下限、`fixed_sky_factor` 固定天光系数、`sky_color` 天色 `[r, g, b]`）。根层与没有定义的层一律沿用 `worldgen_profile` 与「有天光」的旧口径，所以测试里把 `worldgen_profile` 覆盖成 `plains` 的做法不受影响。

interface: static `defs` / `def` / `root` / `has_sky` / `ambient` / `fixed_sky` / `profile` / `sky_color`（无 `class_name`）

### `godot/mc_engine/public/mc_world.gd`（层切换全链路）

职责：`switch_layer(id)` 现在是一条完整的链路。① 当前层的列、容器、块数据、出生点存进 `_layers[prev]`（在途生成的列不入快照，切回来时按生成器重生成）；② 所有 `ready_at` 等待者失败，清导航缓存 / 待结算编辑 / 方块更新队列 / 红石·Boss·袭击·酿造·流体·光照缓存；③ 换入目标层快照（没有就空世界）；④ `_refresh_layer_env()` 按 `layer_defs` 刷新天光系数、`ambient_light` uniform、天色与天空球可见性（无天光的层只剩方块光）；⑤ 流式器 `relayer()`（帧调度器在跑时推迟到帧末）；⑥ 发 `layer_changed [prev, id]`；⑦ 按 `advancement_layer_stats` 记自定义统计（进下界 → `enter_nether`）。生成器按层选：`_sorted_generators()` 只保留 meta `profile` 等于 `_layer_profile()` 的生成器，下界与末地因此各自出自己的地形。

- **刻序**（`_on_tick`）：方块更新 → 传送门 → 红石 → Boss → 袭击 → 酿造 → 流体 → 随机刻 → 结算编辑。每笔结算后的编辑唤醒传送门 / 红石 / Boss（`_flush_edits`），列就绪时红石扫描该列（`_on_chunk_ready`）。
- **进度**：`_begin` 绑定自动计数（`_AdvStats.bind_events()`），`_end` 解绑；存档片段 `mc:layers` 存非活跃层快照（含容器）。

### `godot/mc_engine/internal/streamer.gd`

职责：`relayer()` = 旧层视图整体退场、新层已恢复的列重建视图、再按玩家位置重新定心。顺序：`teardown()`（等网格任务、释放全部区段视图、清版本与待办表）→ 清帧调度队列 → 取消桥接任务 → 重建（已生成的列走 `_gen_commit`，更往后的列退回 `_LIT` 再走 `_gen_commit_after_sky`，天光与实体刷出照常）→ 保住视距 → `recenter`。`teardown` / `_drain_mesh_tasks` 可重入。

### `godot/mc_engine/public/mc_entities.gd`（实体按层隔离）

职责：实体生成时打标签 `data["mc:layer"]`（引擎键，零内容）。`layer_changed` 时：不属于新层的实体先让骑在上面的玩家下车，导出成存档条目进 `_layer_stash[层]`，再不带掉落地移除；等待生成的队列里外层条目同样停放进栈；新层的栈一旦有条目就经 `_load_list` 原样刷回。存档片段 `mc:layer_entities {layers: {层名: [条目…]}}` 随存档走。实体数据里的 `Vector3` 存档往返为 `{"__v3__": [x, y, z]}`（Boss 状态里的轨道圆心与水晶位置因此不丢）。

### `godot/mc_engine/public/mc_save.gd` · `internal/save_format.gd`（区块文件按层命名）

职责：根层列文件仍是 `c_<cx>_<cz>.json`（旧存档原样可读），其他层是 `c_<层名>.<cx>_<cz>.json`（`parse_chunk_name` 反解）。元数据顶层记 `layer` = 存档时的活跃层；读档先 `_begin`、再 `switch_layer` 到那一层，只载入该层的列文件，其他层的列在被访问时经 `_restore_column(cx, cz, layer)` 惰性恢复；列卸载写盘时带上所在层（`_on_unload`）。

### `godot/mc_engine/internal/portal_engine.gd` · `portal_runtime.gd`（传送门）

职责：`portal_engine.gd` 仍是零内容的静态求值器（框架识别、下界坐标换算、末地门就绪判定、`travel`）；框架方块的认定从写死的 id 改为 `rule` 键 `portal_frame_tags`（`frame_tags` / `is_frame_state`）。`portal_runtime.gd`（新）是驱动它的刻循环，实例 `Mc.world._portal`。

- **点火**：`try_ignite(player, hit)`——手持 `portal_igniter_item`、点击面贴着带框架标签的方块、相邻格可替换 → `detect_nether_frame` 沿两个轴向各试一次 → 命中则把内部填成 `portal_block`（带 `axis`）。`mc_player._try_use` 在 `use_block` 钩子之前调用它，成功后扣 1 点耐久。
- **完整性**：每次结算的编辑唤醒该格与六邻；传送门格沿轴向或上下必须挨着传送门或框架，否则以 `pack` 原因移除——拆掉一块框架，整扇门级联消失；角上的框架方块不参与判定，缺了不影响。
- **末地门**：带 `end_portal_frame_tag` 的方块被改写时，枚举它可能所属的 3×3 中心；`is_end_portal_ready`（12 个框架格都带 `eye`）成立就把内部 3×3 填成 `end_portal_block`。末影之眼对框架方块的使用在包里（见下）。
- **穿梭**：玩家脚或头站在传送门格内累计 `portal_stay_ticks` 刻（末地门立即）→ `_travel_nether`：目标层取自 `portal_links`，落点 = `map_nether_pos`（`nether_coord_scale`）→ `switch_layer` → `stream_around` → 等 `ready_at`（至多 1000 帧；序号守卫，期间再切层则作废）→ `portal_search_radius` 内按列调色板全高扫描最近的传送门格（找不到就 `_build_portal`：贴地起 4 宽 × 5 高的 `portal_frame_block` 框架加门块，两侧补落脚台与净空）→ 传送 → 冷却 `portal_cooldown_ticks`。末地门：非末地层 → `end_portal_layer` 的 `end_entry`（贴地）；末地层 → 根层出生点。

interface: static `try_ignite` / `fill_nether` / `fill_end` / `portal_id` / `end_portal_id`；实例 `wake` / `wake_around` / `process_tick` / `clear` / `in_cooldown` / `is_busy` / `stay_ticks`（无 `class_name`）

依赖: 只经公开的 `Mc.world.edit / get_block / is_loaded / switch_layer / stream_around / ready_at / spawn_point`、`Mc.blocks`、`McPlayer.teleport`；列内扫描读 `_column_at` 的调色板（与 `structure_engine` 同一内部口径）。

### `godot/mc_engine/internal/block_shapes.gd` · `custom_mesher.gd` · `nav_3d.gd`（贴片 `decal:`）

职责：碰撞箱取值新增前缀 `decal:<形状>`：按 `block_shapes` 出子盒、可选中可射线命中，但不进碰撞体（`custom_mesher.sub_collision_boxes` 跳过）、寻路当空格。`shape_key(def)` 剥前缀，其余形状逻辑不变。铁轨、红石线、拉杆、按钮、两种传送门、活塞头都是贴片。

### `godot/mc_engine/internal/redstone_runtime.gd`（红石刻循环）

职责：`redstone_engine` / `piston_engine` / `automation_rails` 三个模块此前只有静态求值器、没有任何调用方；运行期按刻驱动它们，实例 `Mc.world._redstone`，零内容（方块全靠 `redstone_tags` 的角色与 `redstone_pistons` / `redstone_containers` / `redstone_rails` 的角色表认，数值全走 `rule`）。

- **唤醒**：方块更新每处理一格就 `wake` 该格；每笔结算的编辑也唤醒该格；列就绪时按区段调色板扫描角色方块（`scan_column`；切层后 `rescan_loaded` 排队、每刻 2 列）。脏格队列不设容量上限，唤醒一条不丢；每刻结算 `redstone_updates_per_tick` 个，其余顺延到下一刻。
- **求值分派**（`_eval`）：红石线 → 整张连通网络一次算完（`propagate_wire`），功率变了的格再唤醒六邻，信号因此逐格传播；火把 / 中继器 → 纯函数 `torch_target` / `repeater_target` 给出目标态，与当前不同才起计时器（火把 `redstone_torch_delay`、中继器按自身 `delay`），到点写块数据与状态属性（`lit` / `powered` / `locked`）；比较器 → `evaluate_comparator` 的输出直接写 `powered`；红石灯 → `update_lamp` 写 `lit`；按钮 → 带电期间起 `redstone_button_ticks` 计时器，到点自动弹起；活塞 → 本体或头部格带电即伸（`Piston.extend` + 放 `redstone_piston_head` + 状态 `extended`），断电收回（粘性按 `piston_engine` 的规则回拉）；实心导体 → 把信号转给相邻的非导体，以及隔着一层导体的非导体（被强充能的方块能点亮斜对角的器件）；每个求值过的格子都把变化通知面对它的侦测器。
- **分类缓存与登记表**：方块分类（角色 / 活塞 / 容器 / 铁轨 / 实心导体 / 无关）按定义缓存，四张规则表里任一张换了对象就整表重算。相关格（器件、电源、活塞、容器、铁轨）按区段登记成一张表，列就绪扫描与每次求值时维护，实心方块与空气不登记。导体的转发与侦测器的通知只查这张表：相邻的登记格直接唤醒，隔一格的登记格要当中隔着实心导体才唤醒。成片普通方块的批量编辑（铺地、爆炸、树倒）因此只花每格一次查表的代价——首版对每个被唤醒的实心格扫 6×6 邻域、每次查隔离又逐个角色读规则表，铺 256 块地板后的那一帧要 65 ms，帧追赶到下一帧多挤进一次时钟 tick。
- **计时器**：未到点的计时存在该格方块数据的保留键 `mc:tick` 里（`[{at, kind, on}]`，`at` 是 `Mc.clock.tick_count` 的绝对刻；火把 / 中继器 / 按钮 / 侦测器开 / 侦测器关），随存档片段 `mc:block_data` 与层快照走，方块数据搬到别的格子时跟着走。运行期只留一张「格子 → 最早到点刻」的索引：每刻查索引，到点才去读那一格的方块数据。所在列未加载时到点的计时留着不消耗，列就绪后补上。中继器被侧向锁定时取消计时。
- **侦测器**：每个侦测器记住被监视格的签名（`hash([def_id, props])`），签名变了才起 `redstone_observer_delay_ticks` 计时器，到点 `trigger_observer` 并输出 `redstone_observer_pulse_ticks` 刻的脉冲。没有这份签名时，侦测器会被自己断电的那一下再次触发，永远脉冲下去。
- **活动件**（每刻全部走一遍，不设切片）：压力板 = 格内有实体或玩家即 `powered`；漏斗在冷却期内（方块数据 `next_tick` 晚于当前刻）直接跳过，其余每刻交给 `tick_hopper`（内部按 `hopper_cooldown_ticks` 节流，带电即锁）；发射器 / 投掷器在上升沿调一次 `fire_dispenser`（随机数按 `hash([seed, "mc:redstone"])` 播种）；充能铁轨的 `powered` 跟随供电；探测铁轨在有矿车驶过时 `powered`（`_tick_carts`）。
- **矿车**：静态 `push_cart(cart, dir)` 把推力对齐到所在铁轨的轴向，以 `minecart_push_speed` 写进 `ride_drive`；`rail_info(state)` 给出 `{kind, axis, powered}`。

interface: 实例 `wake` / `wake_around` / `on_chunk_ready` / `scan_column` / `rescan_loaded` / `restore_ticks` / `process_tick` / `clear` / `dirty_count` / `active_count` / `timer_count`；static `push_cart` / `rail_kind_of` / `rail_info` / `facing_dir`（无 `class_name`）

### `godot/mc_engine/internal/block_updates.gd` · `redstone_engine.gd` · `piston_engine.gd`

职责：`attach_redstone(runtime)` 把运行期挂在方块更新上，`process_tick` 每格先做支撑检查再唤醒红石。`redstone_engine.gd` 新增两个纯函数 `torch_target` / `repeater_target`（`evaluate_torch` / `evaluate_repeater` 改为先调它们再写入，语义不变），`strong_power_from` 认探测铁轨的 `detector` 角色；`piston_engine.gd` 的不可推方块表改读 `piston_immovable_blocks`。

### `godot/mc_engine/public/mc_entity.gd` · `mc_player.gd` · `internal/mount_breed.gd`（矿车）

职责：`physics_kind` 新增取值 `rail`。`_integrate_rail`：先吃掉 `ride_drive` 冲量；脚下是铁轨就交给 `automation_rails.step_minecart`（沿轴向约束速度、充能轨加速、`rail_max_speed` 限速），不是铁轨就按 `minecart_off_rail_gravity` 下落、着地摩擦；时钟刻里 `rail` 与带 `mc:drive` 的实体没有 goal 也积分。右键矿车 = `push_cart`（`use_entity` 钩子之后）；骑乘走既有 `mount`，`mount_breed.drive_vehicle` 的车辆种类多一种 `rail`（推力取 `minecart_push_speed`）。

### `godot/mc_engine/internal/boss_runtime.gd`（鞘翅与 Boss）· `elytra_bosses.gd`

职责：`elytra_bosses.gd` 的龙与凋灵状态机是字典，此前没有任何实体承载它；运行期按 `rule` 键 `bosses`（`dragon` / `wither` 两张子表）把它们接到真实实体上，实例 `Mc.world._bosses`。

- **鞘翅**（`mc_player`）：胸甲位是 `elytra_item` 且空中下落即滑翔——`Motor.post_tick` 之后 `step_glide`（吃俯仰角与朝向、`elytra_glide_drag` / `elytra_lift_factor`），下沉封顶 `elytra_max_sink`，滑翔期间不积摔落；`_rules()` 把空气阻力 / 空中加速置为中性。手持 `elytra_boost_item` 右键沿视线 `apply_firework_boost` 并消耗一个（`_try_use` 最前）。
- **认领**：懒绑定 `entity_spawned` / `entity_died` / `layer_changed`；id 等于子表 `def` 的实体被认领，状态存进 `ent.data["boss"]`（随存档走），并打 `mc:drive`（无 goal 也按 `wish3d` 积分）。
- **末影龙**：在子表 `layer` 层里等 `spawn_delay` 刻、入口列已载入后，在 `crystal_ring`（`count` 根柱、`radius`、`center`）各柱顶生成水晶实体，再在入口上空 `orbit_height` 生成龙；未载入的柱位每 20 刻补刷。每刻：镜像生命 → 收集活水晶（`crystal` id、轨道半径两倍内）→ `step_dragon`（盘旋 / 俯冲 / 栖停三阶段各 60 刻轮转，有存活水晶就回血）→ 回血量写回实体 → 目标点写进 `wish3d`（盘旋 = 绕圆心 `orbit_radius` × `orbit_height` 的圆、每刻 `angle_step` 弧度；俯冲 = 玩家位置；栖停 = 圆心上方 `perch_height` 悬停）；俯冲阶段在 `attack_range` 内每 `attack_cooldown` 刻造成 `attack_damage` 并击退。水晶死亡 → `destroy_crystal` → 绑定水晶的爆发伤害以 `{"kind": "magic", "pierce": true}` 打到龙上；龙死亡 → 落点地面铺 3×3 `exit_block`、外圈 `portal_block`、中央基座、上方 `egg_block`（2026-12-23 票 D4：死亡列没有地面时，出口门改建在龙状态字典 `center` 所在的战斗中心列，与龙死在哪无关是原版口径；那一列也没有地面或未加载时仍不建），并记自定义统计 `stat`（→ 进度 `free_the_end`）。2026-12-18 修复 D2 后：出口门、龙蛋与统计只在首次击败时结算，首次击败时置「已击败」标志（引擎内部存档片段 `mc:bosses`），之后这个存档里 `_ensure_dragon` 直接返回，不再生成龙与水晶（见文末增量说明）。
- **凋灵**：`on_edit` 发现放了 `skull_block`，对 2 个轴向 × 3 个头位反推基座，`detect_wither_pattern`（`soul_blocks` 的 T 形）命中则清掉 7 格并在中央生成凋灵（`persistent` + `mc:drive`）。每刻：`step_wither` → 回血量写回 → 充能期（`invuln_ticks`）打 `mc:damage_immune` → `spawn_boom` 时 `Mc.world.explode(…, spawn_power)` → 悬停在玩家上方 `hover_height`、保持 `keep_dist` 距离，冷却到了发射 `skull` 投射物（`skull_damage`、`skull_speed`、重力 0，附 `skull_effect` × `skull_effect_ticks`）；半血以下 `armored`，打 `mc:projectile_immune`。死亡记统计 `stat`（→ `kill_wither`）。
- **通用伤害标志**（`mc_entity.damage`）：`data["mc:damage_immune"]` 直接免伤；`data["mc:projectile_immune"]` 挡带 `projectile` 的伤害来源；`source.pierce` 绕过无敌帧的补差门槛（记账照旧）；投射物的 `data.gravity` 覆盖缺省重力。

interface: 实例 `clear` / `dragon_count` / `wither_count` / `on_edit` / `process_tick`（无 `class_name`）

### `godot/mc_engine/internal/raid_runtime.gd`（袭击触发）· `villager_raid.gd`

职责：`villager_raid.gd` 的 `start_raid` / `step_raid` 此前没有调用方。运行期实例 `Mc.world._raid`：玩家带 `raid_bad_omen_effect` 且 `raid_trigger_radius` 内有村民（`nearest_villager`，新静态函数；`is_villager` 是「村民 / 僵尸村民」的唯一口径）→ 以该村民所在格为中心 `start_raid(center, 等级 + 1)` 并移除凶兆；袭击进行中每 `raid_step_ticks` 刻调一次 `step_raid`（波次、刷怪、胜负由它判），结束即丢弃状态。袭击刷出的怪物带 `data.raider`（包据此把它排除在队长之外）。每只袭击者落在圆环落点那一列的地表上（2026-12-23 票 D7：从世界顶层往下找第一个非空气方块，生成在它上方一格）；该列没有方块或未加载时仍用原圆环位置。袭击刷怪是事件刷怪，按设计不走 `can_spawn` 钩子：原版袭击者生成时不看光照、不占怪物上限，而 vanilla 包的 `can_spawn` 是自然刷怪规则；代价是第三方的包目前没有办法否决袭击刷怪。

interface: 实例 `clear` / `active` / `wave` / `raider_count` / `process_tick`；`villager_raid.gd` 新增 static `is_villager` / `nearest_villager`（均无 `class_name`）

### `godot/mc_engine/internal/advancements_stats.gd`（自动计数）

职责：`bind_events()` 订阅 `block_broken` / `entity_died` / `recipe_crafted`，处理器调 `record_stat` 并触发进度评估；`mc_world._begin` 绑定、`_end` 解绑（片段 `mc:advancements` 早已登记，只是从未接线）。`entity_died` 把 `data.hurt_by` 是玩家的那一位记为统计主体；`recipe_crafted` 载荷没有玩家，记本地玩家。层切换与 Boss 击杀的自定义统计走 `_record(category, key, delta, player)`。

### `godot/packs/vanilla/`（包侧）

职责：`m6_redstone.gd` 从「只翻拉杆」扩成：拉杆开关（状态属性 + 块数据 `powered`）、按钮按下（标签 `minecraft:redstone_button`）、矿车物品对铁轨使用即生成 `minecraft:minecart` 实体。新文件 `m7_endgame.gd`：末影之眼对末地传送门框架使用（`eye` 置真并消耗）、自然生成的掠夺者按 `raid_captain_chance` 成为队长（`data.captain`）、队长被玩家杀死给 `raid_bad_omen_effect`；三个入口由 `vanilla_pack.gd` 的 `use_block` / `use_item` / 实体生成 / 实体死亡链路串接。数据：方块 174 → 186（下界传送门、末地传送门、灵魂土、红石线、中继器、比较器、侦测器、石按钮、石压力板、激活铁轨、活塞头、凋灵骷髅头），物品 274 → 300，配方 246，实体 55 → 60（矿车、末影龙、末影水晶、凋灵、凋灵头颅，含 Bedrock 几何 / 动画与 jar 贴图），铁轨 / 拉杆 / 两种传送门改为 `custom` + `decal:` 贴片模型，图集 350 → 437 槽。

### `godot/tools/bake-vanilla-blocks.mjs` · `bake-block-atlas.mjs` · `bake-entity-models.mjs` · `extract-entity-textures.mjs`

职责：方块清单扩到 186 种 / 300 物品（红石器件、铁轨、传送门方块、末影之眼、鞘翅、烟花火箭、末影水晶、凋灵骷髅头等）。凋灵骷髅头没有原版方块贴图——`bake-block-atlas.mjs` 从生物贴图 `entity/skeleton/wither_skeleton.png` 裁头部面放大合成 4 格与物品图标（`jarTexture()` 按需从 jar 抽到 `godot/.cache/jar`）；图集的 `LATE_BLOCKS / LATE_ANIMS` 放置组、红石线 0–15 功率合成格、转向后的中继器 / 比较器 / 铁轨顶面、末地门星空格、下界传送门动画条都出自这里。`bake-entity-models.mjs` 的别名表与后处理补上末影龙（模型上移 38、眼睛自发光）、末影水晶（隐藏底座）、凋灵（模型缩放 2）、矿车（上移 7）；`extract-entity-textures.mjs` 从 jar 抽 `entity/enderdragon`、`entity/end_crystal`、`entity/wither`、`entity/minecart` 贴图。

### 测试资产

`test_dimension_layers.gd`（16 例）：层剖面选生成器、无天光层的环境、容器 / 实体按层隔离与存读档、区块文件按层命名、在途生成列不入快照、切层时等待者失败、流式器重建视图、端到端穿梭。`test_dimensions_portals.gd` 4 → 8 例：打火石点火与贴片无碰撞、拆框架级联消失、末影之眼填门、走进传送门 → 下界 → 自动建回程门 → 存档 → 读档 → 走回原门、末地门 → 末地 → 回出生点。`test_redstone_live.gd`（14 例）：拉杆点灯（直连与隔导体）、火把反相延迟、中继器延时与侧向锁定、红石线网络、按钮自动弹起、压力板、侦测器脉冲、活塞推拉、漏斗进箱与带电锁、发射器上升沿、充能轨 / 探测轨 / 矿车、列就绪扫描与切层清空。`test_boss_fight_live.gd`（10 例）：无鞘翅自由落体、滑翔封顶下沉与免摔伤、烟花推进、水晶回血与绑定水晶爆发、俯冲近战、龙死亡铺出口门 + 龙蛋 + 解锁 `free_the_end`、凋灵召唤 / 充能无敌 / 引爆、头颅与护甲、死亡解锁 `kill_wither`、进末地刷龙并过存读档。`test_raid_live.gd`（4 例）：无凶兆时不动作、杀队长得凶兆、村民旁触发三波与英雄效果、凶兆等级加怪。`test_advancements_live.gd`（3 例）：实时世界挖方块 / 合成 / 击杀按序解锁、无世界不绑定、解绑与存读档恢复。

## 增量模块说明（2026-12-16：HUD 完备化 / 村民交易与创造目录 / 寻路修复 / Web 端收口）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「HUD 完备化 / 寻路修复 / Web 端收口」一节。公开面零新增：没有新的公开成员、钩子或事件，皮肤须继承的引擎基场景 26 → 35，新数值全部是 `rule` 键（`engine-api-v0.1.md` v0.1.22 行）。本次新增 7 个键：HUD 与镜头 6（`hud_hurt_flash_ticks` / `camera_fov` / `sprint_fov_add` / `fov_lerp` / `chat_log_ticks` / `chat_history_max`）、开门 1（`door_opener_entities`）；既有表 `status_effects` 每项新增子键 `color: [r, g, b]`。HUD 脚本仍然零帧回调：常驻组件靠玩家信号（`stats_changed` / `inventory.changed` / `respawned`）加 `Mc.clock.tick` 刷新。

### `godot/mc_engine/public/mc_hud.gd`（常驻组件 9 → 16 · 聊天日志层）

职责：`_resident_ids` 新增 7 个常驻组件 `armor` / `offhand` / `attack` / `effects` / `durability` / `bossbar` / `feedback`，与既有组件同一套解析顺序（皮肤 `scenes[id]` → 引擎 `public/hud/<id>_base.tscn` → 文字基场景），`bind(player)` 后进 HUD 子视口。① `open()` 的皮肤替换把入参上已绑好的 `_model` 与 `_screen_pos` 转到皮肤实例并重新 `bind`——包用基场景开一个已绑模型的屏（村民交易），皮肤只改样式时绑定不丢。② `inventory` 动作在创造模式下开 `creative` 目录屏（`_creative()` 读玩家 meta `game_mode`）；栈顶是 `inventory` 或 `creative` 时同样是关闭。③ `toast()` 与聊天日志层统一用 `_label_font()`（取 `item_name` 组件 `Name` 标签的字体，皮肤给它配了 CJK 回落），多条提示按行堆叠。④ 聊天屏的 `log_closed` 信号 → `_show_chat_log()`：提交命令关屏后最近几行留在 `hud_chat_overlay` 里，过 `chat_log_ticks` 刻再淡出；日志层随 `_close_all()` 一起清掉。

### `godot/mc_engine/internal/hud/hud_resident.gd`（常驻组件的基类）

职责：把「常驻组件」这个角色要守的契约收在一处，`McHUD._resident_ids` 里的十六个常驻组件全部继承它（七个新组件，加九个早于基类、随后迁上来的组件）。契约是四个钩子：`_build()` 建子节点，`_wire(player)` 订阅玩家信号（缺省是 `inventory.changed` 与 `stats_changed` 都接到 `_refresh`），`_layout()` 摆位置，`_refresh()` 重算显示。基类自己做的：`_ready()` 里把 `mouse_filter` 设成不接收鼠标、订阅视口 `size_changed`（之后依次调 `_build` / `_layout` / `_refresh`），`bind(player)` 里存 `_player`、空玩家直接返回、否则 `_wire` 后立刻 `_refresh`。组件不需要玩家信号或不走缺省接法时覆盖 `_wire`（Boss 条不订阅、按血量快照比较；反馈层订阅 `respawned` 与自己的 `_on_stats`；攻击冷却条把 `_refresh` 定义成 `_on_tick(0)`；经验条、生命、饥饿、氧气只听 `stats_changed`；物品名把两路信号接到自己的 `_check`；准星与调试信息什么都不订阅；手持物在缺省接线之后按设置决定是否把手挂到相机下）。基类还给出两样每个组件都要的东西：导出量 `touch_layout`（触屏皮肤置真）与 `_canvas()`（当前虚拟画布尺寸），以及静态工厂 `_layer(贴图, 纯色)`（有贴图给 `TextureRect`，没有给 `ColorRect`，都不接收鼠标）和 `_tint(颜色)`。`hud_layout` 的预加载只在基类声明一次。

interface: `bind(player)`；子类实现 `_build` / `_wire` / `_layout` / `_refresh`，可用 `touch_layout`、`_player`、`_canvas()`、`_layer()`、`_tint()`、`_Layout`（无 `class_name`）

### `godot/mc_engine/internal/hud/hud_armor.gd` · `hud_offhand.gd` · `hud_attack.gd` · `hud_effects.gd` · `hud_durability.gd` · `hud_bossbar.gd` · `hud_feedback.gd`（七个常驻组件）

职责：都继承 `hud_resident.gd`，零帧回调，各自只写 `_build`（建自己的子节点）与显示逻辑；导出的贴图槽位由皮肤填，没填时用纯色矩形。

### 九个早于基类的常驻组件：`hud_xp.gd` · `hud_health.gd` · `hud_hunger.gd` · `hud_air.gd` · `hud_hotbar.gd` · `hud_item_name.gd` · `hud_crosshair.gd` · `hud_debug.gd` · `held_item.gd`

职责：迁到基类上之后，每个文件只剩自己的事——建子节点（`_build`）、摆位置（`_layout`）、算显示（`_refresh`）和各家的信号接法（`_wire`）；`mouse_filter`、视口重排的订阅、`_player`、`bind()` 的骨架与 `hud_layout` 的预加载都只在基类留一份（九个文件合计 598 → 513 行）。基类的 `_ready` 顺序是「建 → 摆 → 刷」，场景里已有的子节点（经验条的 `Bg` / `Fg` / `Level`、物品名的 `Name`、调试信息的 `Info`）经 `@onready` 取，进 `_build` 时已经就绪。显示上的结果与迁移前一致，只有一处顺手修掉：经验条的进度宽度原先只在数据变化时重算，窗口缩放后要等下一次经验变化才跟上，现在 `_layout` 也按记住的比例摆。`held_item.gd` 的根节点是 `SubViewportContainer`，同样走基类的 `_ready`；调试信息在不可见时 `_refresh` 直接返回，绑定玩家时不会去读世界。

- **盔甲条** `hud_armor`：`_EquipCombat.armor_stats(inventory)["defense"]` 折成 10 格（每格 2 点，半格用半图标；导出 `tex_container / tex_full / tex_half`），`stats_changed` 时刷新。防御值没变就不重画，格子位置只随视口变化。
- **副手槽** `hud_offhand`：`McPlayer._OFFHAND` 那一格的只读图标加数量（导出 `tex_frame`）。
- **攻击冷却条** `hud_attack`：准星下方的细条，每刻按「距上次攻击的刻数 ÷ 周期」取比例（与 `_Combat.cooldown_mult` 同一条曲线：`u = (刻数 + bias) ÷ 周期`，比例 = `clamp(min + u² × span)`；周期 = 20 ÷ 攻击速度，速度取手持物品的 `tool.attack_speed`，否则 `hand_attack_speed`），蓄满即隐藏。手持物品没换就不重查物品定义；`attack_cooldown` 表没换对象就不重新取 `min / bias / span`；比例与可见性没变就不写控件。
- **状态效果** `hud_effects`：`get_effects()` 按 id 排序，每个效果一枚徽章（底框 + 按效果 id 的图标 + 右下角的等级罗马数字）。图标取皮肤填的导出表 `icons`（效果 id → `Texture2D`；键按 `StringName` 与 `String` 各查一次）：查到就画图标、不叠色块，查不到回落成色块，颜色取 `status_effects.<id>.color`，没有登记的效果按 id 散列从回退色板取色——引擎不认得任何效果 id，图标是包的内容，零包下照样是色块。剩余时长画成自上而下的暗色遮罩（每个效果记住本次出现过的最长时长作分母）；桌面皮肤在徽章左侧列出名字与剩余时间（`hud_text.effect_name`），触屏皮肤按画布宽度折成多行。刷新按需（性能）：`stats_changed` 时效果集合没变就沿用上次的顺序，徽章的身份（图标 / 色块 / 等级）只在 id、等级或 `status_effects` 表换了对象时重写，显示数量没变就只重排时间轮、不重排布局；每刻只核对登记在 60 格时间轮上的徽章——文字按秒变（每 20 刻一次）、遮罩按整像素变（原版同样按像素行画计时条），两者的下一次变化时刻直接算出来登记，其余刻一次比较即返回；名字译文、秒数字符串与颜色按 id 缓存（译文随 `NOTIFICATION_TRANSLATION_CHANGED` 失效），布局写入先与上次比对。徽章的等级与文字标签用 `Label.new()` 加上原型节点的 `LabelSettings`（`Label.duplicate()` 每枚约 43 µs，新建约 6 µs）。
- **工具耐久条** `hud_durability`：快捷栏每一格底部的细条，比例 = 1 − damage ÷ max_damage，只在物品受损时显示。2026-12-24：改订 `item_damaged` 事件（按玩家过滤，离树时退订），磨损后条宽当刻跟随。同日第二批（待修清单 F20）：9 格全画——每格一条黑色底轨加一条彩色填充，色带由比例定（`bar_color`：满绿到空红，HSV 色相 = 比例 ÷ 3）；画法收成静态助手 `damaged_data` / `ratio_data` / `bar_color` / `bar_size` / `style_bar`，背包与容器屏的格子视图 `item_stack_view_mc` 复用同一套。
- **Boss / 袭击血条** `hud_bossbar`：离玩家最近、id 在 `rule` 键 `bosses` 各子表 `def` 里的活实体优先，显示名字与 `health ÷ max_health`（`max_health_of` 先看实体数据里的 `max_health`）；没有 Boss 而有带 `data.raider` 的活实体时改显示袭击，条的比例 = 剩余数量 ÷ 本轮出现过的最大数量。已释放或已排队释放的实体跳过。候选追踪（性能）：`Mc.entities` 有子节点进出时才重扫全表，只记住 Boss 与带 `data.raider` 的实体；每刻把候选实体的血量与上次选取时的血量快照比较，全部没变就返回，有变化才重新选取与重算；同时记着两个以上 Boss 时因为要按距离选最近的，才每刻重算。标题只在换人或换模式时重算（名字译文缓存，随翻译变化失效），血条长度只在比例变化时写。
- **受伤 / 着火 / 冻伤反馈** `hud_feedback`：三层全屏色块（不接收鼠标）。`stats_changed` 里生命值比上次低 → 红闪 `hud_hurt_flash_ticks` 刻，透明度随剩余刻数衰减；`_fire_ticks > 0` 时橙色覆盖；`_snow_ticks > 0` 时蓝色覆盖，透明度随 `_snow_ticks ÷ freeze_ticks` 加深；`respawned` 重置基线。着火刻数、冻伤刻数、剩余红闪刻数、红闪时长规则与玩家对象都没变就不重算（性能），`freeze_ticks` 只在冻伤时读。

interface: 各组件 `bind(player)`；`hud_effects` 导出 `icons`（效果 id → `Texture2D`），static `format_ticks` / `level_roman`；`hud_durability` static `damaged` / `ratio_of`；`hud_bossbar` static `boss_ids` / `max_health_of` / `is_raider`（均无 `class_name`）

### `godot/mc_engine/internal/hud_layout.gd`

职责：新增矩形函数。桌面：`armor_rect`（心行上方一行 10 格）、`offhand_rect` / `offhand_icon_rect`（快捷栏左侧）、`attack_rect`（准星下方）、`effects_rect` / `effects_text_rect`（右上角一列，徽章靠右、文字在其左）、`durability_rect`（选中格底部）、`bossbar_rect` / `bossbar_text_rect`（顶部居中）、`chat_log_rect`（快捷栏上方，8 行）、`full_rect`。触屏（`touch_` 前缀）：两列触控按键之间、Boss 条以下是一块 `touch_gap` 空档，自上而下依次是副手槽（`touch_offhand_rect`，水平居中）、盔甲条（`touch_armor_rect`，每行 5 格折成两行）、状态效果（`touch_effects_rect`，列数与行数按空档的宽高折算：`touch_effects_cols` / `touch_effects_rows` / `touch_effects_top`）；耐久条 `touch_durability_rect` 在触屏快捷栏选中格底部，Boss 条 `touch_bossbar_rect` 在心行上方。

### `godot/mc_engine/public/mc_player.gd`（冲刺视野角）

职责：`_physics_process` 里的 `_update_camera()` 末尾调 `_update_fov()`。基准视野角取 `rule` 键 `camera_fov`（≤ 0 时沿用相机当前值），冲刺时目标值加上 `sprint_fov_add`，每物理帧按 `fov_lerp` 向目标值插值。另：游戏模式变化与读档时把模式名镜像到实体 meta `game_mode`，HUD 据此判断创造模式（`_game_mode` 是私有变量，HUD 不读它）。

### `godot/mc_engine/internal/hud/hud_trade.gd`（村民交易屏）

职责：基场景 `public/hud/trade_base.tscn`（`screen_id = trade`），`bind(model)` 的 model 是村民实体，沿用 `hud_screen` 的背包 / 快捷栏视图与拖拽。职业取实体数据 `profession`（流浪商人按实体 id 认），等级取 `data.level`（钳在 1–5）；报价来自 `villager_raid.trades_for(职业, 等级)`——交易表仍在包里，引擎只经这条既有内部函数读。每条报价一个按钮（`OfferProto` 复制），文字「支付物 ×n → 产出 ×n（已用次数 / 上限）」，用完的报价置灰；点按 → `villager_raid.execute_trade`，结果文案写进 `Status`。报价按钮只增不减、原地改文字与可用态（不在自己的 `pressed` 回调里释放自己）。2026-12-23（待修清单 R18）起标题行右段加等级条：基场景 `LevelBarBg` / `LevelBarFg` 两个 TextureRect（引擎不绑贴图，皮肤绑经验条两张贴图并给偏移，桌面标题框收窄到 (8,1)-(118,18)），前景宽 = 底宽 × `villager_raid.level_progress(村民)`，即当前等级已攒经验占下一级门槛的比例，5 级恒 1.0；随 `_refresh_offers()` 一起更新，零新信号。

interface: `profession` / `level` / `offers` / `trade_index`（无 `class_name`）

### `godot/mc_engine/internal/hud/hud_creative.gd`（创造模式物品目录屏）

职责：基场景 `public/hud/creative_base.tscn`（`screen_id = creative`），`bind` 的 model 是玩家。目录 = 带隐式标签 `mc:all_items` 的全部物品（`McItems.register` 每注册一件物品就把它加进这个标签），按 id 字典序排列（先转成 `String` 再排序：`Array[StringName].sort()` 不按字典序），整张目录缓存、标签成员数变化时重建；`Filter` 输入框按 id 或显示名过滤（显示名走 `hud_text.item_name`，中文可搜）。桌面 9 列 × 4 行、每格 18 px；触屏 5 列 × 1 行、每格 48 px（2026-12-24 道具体检第二批起，原 5 × 2——皮肤 `packs/vanilla/hud/bedrock_touch/creative.tscn` 补上搜索框、页码与 Main / Hotbar 两行后放不下两行目录；触屏标题只写页码，不带「创造模式物品目录」）。点一格 = 往背包加一组（`max_stack`），放不下时提示「背包已满」。`Prev` / `Next` 翻页，标题带页码。格子按钮建满一页后复用（性能）：翻页与过滤只改图标、提示与可用态，多出来的格子隐藏，不在每次重建时释放再复制。

interface: `page_size` / `page_count` / `catalog` / `page_items` / `turn_page` / `set_filter` / `give`（无 `class_name`）

### `godot/mc_engine/internal/hud/hud_screen.gd` · `hud_text.gd` · `public/mc_items.gd`

职责：`hud_screen.gd` 把绑定模型存进成员变量 `_model`（供 `McHUD.open()` 的皮肤替换转发）；`hud_text.gd` 新增 static `effect_name` / `entity_name`（翻译键 `effect.<id>` / `entity.<id>`，烘焙工具 `bake-vanilla-lang.mjs` 的 `KEY_EXTRA_RE` 同步放进这两类键）；`mc_items.gd` 的 `register` 给每件物品登记隐式标签 `mc:all_items`。另：`hud_screen.gd` 的触屏长按（槽上按住 ≥ `hold_ticks` 刻 → tooltip 加拆半）此前是 HUD 层里唯一的帧回调（每帧轮询 `Mc.clock.tick_count`，条件却只在刻边界变化）；现在按下时订阅 `Mc.clock.tick`，到刻即触发，触发、松开或关屏后下一刻自行退订——HUD 层从此零帧回调，没有例外名单。

### `godot/mc_engine/internal/chat_history.gd` · `hud/hud_chat.gd` · `hud/hud_chat_overlay.gd`（聊天日志与历史）

职责：`chat_history.gd` 是静态的进程内历史：命令行结果（`{text, ok}`）与输入历史各一张表，上限都是 `chat_history_max`，连续重复的输入不重复记。`hud_chat.gd`：开屏时把历史回放进 `Log`（至多 20 行），新行字体与字号取自输入框（皮肤给输入框配了 CJK 回落，中文结果因此能显示）；输入框里 ↑ / ↓ 翻输入历史（翻回底部恢复未提交的草稿）；提交后先 `log_closed.emit()` 再关屏，`McHUD` 收到信号挂一层 `hud_chat_overlay`——只接收鼠标穿透的 8 行日志，停留 `chat_log_ticks` 刻后在 20 刻内淡出并自毁，世界结束时立即收起。

### `godot/mc_engine/internal/hud/hud_anvil.gd`（产出拾取的竞态）

职责：产出格被拿走的瞬间（`_on_output_changed`）先立 `_pending` 标记，再同步付经验（`_pay_cost` → `_XpUtil.spend_levels`），最后才延迟结算输入格的消耗。`_pending` 期间 `_refresh_preview` 不再重填产出格、`apply_anvil` 不再受理——此前延迟结算的空档里预览会把产出再填一次，被拿走即复制；`spend_levels` 的返回值此前也被忽略，经验不够照样出货，现在付不起就把产出放回产出格（从鼠标上抓着的那一份或背包里取回）并放弃结算。

### `godot/mc_engine/internal/hud/hud_enchanting.gd`（附魔词条不重摇）

职责：词条种子里混入的随机数不再每次绑定都取当前刻数，而是存进附魔台那一格的方块数据 `enchant_nonce`：第一次打开按「世界种子 + 方块坐标」散列得到并写回（随存档走），以后打开原样读出；每选一次词条再前进一代（`_next_nonce([旧值, 词条序号 + 1])`）并写回。重开界面不再重摇三条词条。

### `godot/mc_engine/internal/hud/hud_title.gd` · `godot/app/play.gd`（先出主菜单）

职责：`hud_title.gd` 新增信号 `start_requested(opts)`——开始游戏的三个入口（继续存档 / 新建世界）统一走 `_request_start`，有人订阅就发信号，没有订阅照旧直接 `Mc.game.start_world(opts)`。`app/play.gd` 的 `_ready()` 不再直接进世界，改为 `_open_title()`（vanilla 包未载入时先载入），订阅 `start_requested` → `_enter(opts)`；`world_started` / `world_ended` 的既有流程不变。Web 导入：`_on_import_file` 调 `Mc.save.import_file()` 后不按返回值下结论，等内部事件 `mc:import_finished [ok, slot]` 再刷新存档列表并提示（`bind` 时订阅、`unbind` 时退订）。

### `godot/mc_engine/public/mc_save.gd` · `internal/save_web_import.gd`（Web 文件选择器导入）

职责：`import_file()` 在 Web 上改走 `_open_web_picker()`，其余平台仍取 `user://mc/imports/` 里最新的 ZIP。`save_web_import.gd`：`open_picker()` 往页面挂一个隐藏的 `<input type="file" accept=".zip,application/zip">`（同一份节点复用，`onchange` 只挂一次），点开系统文件选择器；文件读成字节后经 `JavaScriptBridge.create_callback` 建的回调以「文件名 + base64」回到 GDScript（`_on_picked` 对两个 JS 实参做类型守卫，非字符串按空串处理）。`mc_save._on_web_import_bytes` → `_import_zip_bytes(file_name, bytes)`：base64 解码 → 写到 `user://mc/imports/<安全文件名>.zip` → `save_archive.import_zip`，失败即删掉临时文件；完成后发 `mc:import_finished [ok, slot]`。`_safe_zip_name` 只取文件名部分，去掉开头的点，字母数字与 `_ - .` 之外的字符一律换成 `_`，至多 60 字符。

interface: `save_web_import` 实例 `open_picker`（无 `class_name`）；`mc_save` 新增私有 `_import_zip_bytes` / `_safe_zip_name`，公开成员数不变

### `godot/mc_engine/internal/nav_scan.gd`（2D 回落的树冠与危险）

职责：`nav_to` 的 2D 回落（`nav_3d_enabled` 为假或 3D 找不到路时）此前有两个缺陷，现修在同一套列扫描里（扫描与缓存住 `nav_scan.gd`，寻路代理 `nav_grid.gd` 只取结果）。

- **未改区块的树冠**：`_scan_fast` 对 `modified == false` 的列走高度图快路径，原来只要高度图 `hm` 落在扫描带内就当地面——树冠、花草顶都成了可走格。现在快路径只信 `_hm_ok` 的判定：`hm` 下方那格实心且不危险，并且站位到头顶的 `hh` 格全部可穿过、不危险、不是可攀附的支撑物；任何一条不成立就落到逐格扫描 `_scan_column_y`。高度图不能单独信：活塞与结构模板以 `generation` 原因做的编辑既不置 `modified` 也不更新高度图，所以头顶一格也必须查调色板。扫描开销（性能）：高度图快路径的三次调色板查询合成一次 `_hm_ok`（区段内的调色板数组只取一次），`_scan_column_y` 同样按区段缓存调色板数组——48×48 格的一次扫描少掉约三分之一的调色板查询。
- **危险**：调色板逐态标记 `_F_BLOCK` / `_F_PASS` / `_F_LETHAL`（危险与支撑两问经 `_Nav3D.state_lethal` / `state_supports` 取自 `rule` 键 `nav_hazard_tags`，与 3D 同一张表）/ `_F_FLUID` / `_F_SOLID`（可穿过的支撑物，如梯子）。`_scan_column_y` 遇到脚下是危险格或站位空间里有危险格就记下它的高度区间（`_hz_note`）并继续往下找；整列找不到安全地面时 `_note_hz` 仍把危险区间留在 `hz_hi / hz_lo` 里。
- **权重**（`_weights`）：每格权重 1；非水生生物站在流体上 +`COST_WATER`（4）；四邻里有危险格的高度区间与本格的站位空间相交 +`COST_HAZARD_ADJ`（8，`_near_lethal`）。`_ensure_astar` 把无地面的格设成实心、权重写进 `set_point_weight_scale`——有绕行路线时绕行，没有路线时才肯多付代价。
- **孤岛剔除**（`_prune_unreachable`）：四邻里没有任何一格的地面高度落在 `[g − 3, g + 1]` 内的格不算可走——树干顶、柱子顶这类够不着也下不来的格此前会把直线拦断。
- **规则表换了就重算**：`sync_hazard` 记住上次用的 `nav_hazard_tags` 对象，测试或包换了整张表时清掉调色板标记缓存、地面缓存、格子缓存与高度图判定缓存，并让危险代数前进一；寻路代理每次刷新先比代数，发现变了就重建自己的网格。
- **扫描与热路径开销（性能）**：高度图快路径的判定结果按「区块 × 实体高度」缓存（`_hm_ok_cache`，随格子缓存一起失效）；一次扫描没记到任何危险格时 `_weights` 不再逐格调 `_near_lethal`。已有网格的 `nav_to` 上，`_loaded_state_same` 按建表时记下的格子直接查列（不再逐格调 `column_loaded`），`nav_to` 把算好的起点格交给 `_try_nav_3d`；选项打包成一个 `Vector4i`（`_Nav3D.pack_opts`）直接调 `_Nav3D.find_path_packed`，不在两段之间来回传 `Dictionary`。列的加载状态每刻仍逐格核对：用例里会直接从 `Mc.world._columns` 删列再寻路，必须重建。对 `nav_3d` 只走它的接口（架构）：`sync_hazard` 经 `_Nav3D.hazard_ctx(hz)` 取危险规则的上下文，`_state_flags` 经 `_Nav3D.state_lethal` / `state_supports` 问「这个方块状态是否致命、能否作支撑」，寻路走 `pack_opts` + `find_path_packed`——`nav_scan` 不构造 `nav_3d` 的搜索上下文，也不读它的内部标志位。

### `godot/mc_engine/internal/nav_3d.gd`（过期掩码 · 结果缓存）

职责：`_collect_neighbors` 原来在遍历四邻之后才读 `c.last_mask` 判断「自己这格能不能向上爬」，而 `_cell_bits` 访问别的区段时会改写 `last_mask`——跨区段的攀爬格因此用的是邻居的掩码，向上一步被漏掉。现在进入函数时先调一次自己的 `_cell_bits` 并把 `own_mask` 存下来（`climb_at` / `_headroom` 的判断不变）。

结果缓存（性能）：`find_path` 的结果按「起点 + 终点 + 打包成 `Vector4i` 的选项」记住至多 16 条，查询先于搜索上下文的创建——同一查询第二次不再搜索（实体周期性重算同一条路、多个实体奔向同一格时命中）。任何方块编辑、列的增删、区块就绪，或 `nav_hazard_tags` / `climbable_tags` 两张规则表换了对象，整张缓存即清空。命中时返回缓存数组的浅拷贝（调用方可以 `pop_front`，缓存自己那一份不受影响），路点字典设为只读并与缓存共享——**路点按只读使用**，`nav_grid` 只读它们，2D 回落路径的字典是自己建的。真正的未命中（新查询）仍是一次完整 A*，开销与此前相同。

interface: `find_path(from, to, opts)`（选项是 `Dictionary`，测试与工具用）；给 `nav_grid` 的是同一件事的免字典形态——`pack_opts(height, climb, doors, aquatic, budget)` 打包选项、`find_path_packed(from, to, opt)` 寻路；危险规则的查询口是 `hazard_ctx(hz)`、`state_lethal(st, ctx)`、`state_supports(st, ctx)`；世界侧的失效口是 `bind_world(w, cols)` 与 `note_world_change()`；常量 `NODE_BUDGET` / `NODE_CAP` / `COST_WATER` / `COST_HAZARD_ADJ`（均无 `class_name`）

### `godot/mc_engine/internal/door_opener.gd` · `public/mc_entity.gd`（村民与僵尸开门）

职责：开门是一件独立的事，从实体类里拿出来做成 `door_opener.gd`（架构；此前是 `McEntity` 里的 13 个字段加 7 个函数，混在两千行里）。接口只有两个：`setup()` 与 `tick()`。`McEntity._ready()` 先问 `setup()`——按实体 id 查 `rule` 键 `door_opener_entities`，命中才置 `data.can_open_doors`、订阅区块就绪（让 `nav_scan` 的编辑戳递增）并返回真，实体这才把开门器留在 `_door_opener` 上；不在名单上的实体根本没有开门器，每刻只付一次空值判断。`tick()`（每刻驱动移动前调用）只对有移动意图的实体检查面前 1–2 格与路径上下两个路点所在格，距离在 `_DOOR_REACH`（1.5 格）内的关门方块（`hitbox == "door"` 且 `open` 为假）以 `pack` 原因改成 `open = true`，另一半门经 `_BlockUpdates.twin_offset` 一并打开。检查结果带缓存（性能）：站位格、朝向、路径前两个路点格与世界编辑戳（`nav_scan.edit_stamp`）都没变、且没有原本够不着的候选格进入开门距离，就直接返回；候选格用固定数组收集，不再每刻分配。VanillaPack 的值：村民、僵尸、僵尸村民。

interface: `new(entity)`、`setup() -> bool`、`tick()`（无 `class_name`）；`McEntity` 只留一个私有字段 `_door_opener`

### `godot/mc_engine/internal/mesh_gen_bridge.gd`（overworld 下的生成自检）

职责：JS 桥的 `gen` 只会复刻旧平原生成器（`terrain_plains` / `water_plains` / `ore_coal` / `trees_oak` 四件套），`encode_gen_input` 也把这四件套的噪声、基岩、煤矿、橡树位置写死。世界的生成器换成 `overworld` 剖面（群系、结构、地表花草、其他矿）之后，首次 `gen` 请求的自检注定不符：同步生成 9 个真实区块来比对、`parity_ok` 永远为假、每次开世界都告警一次。现在 `static gen_applicable(gens)` 先判适用性——已登记生成器的脚本路径恰好等于四件套才适用；不适用时跳过生成自检（不生成那 9 个区块、不计回落、不告警），`stats.gen_applicable = false`、`_dead.gen = true`、`parity_ok` 只看网格自检，请求的那一列改由 GDScript 生成后经 `_gen_commit` 入世界。`tools/pages/bench_web.gd` 的性能页同步按 `gen_applicable` 解释 `gen_ok`。网格（`mesh`）自检照常。

interface: static `gen_applicable`；`stats` 新增键 `gen_applicable`（无 `class_name`）

### `godot/mc_engine/internal/boss_runtime.gd`

职责：`_alive()` 等处先判 `is_instance_valid` 再做 `is` / 取成员——被移除（已释放）的 Boss 实例此前会让 `x is McEntity` 这类判断每刻报一次引擎错误。

### `godot/packs/vanilla/`（包侧）

职责：`m5_survival.gd` 对村民 / 流浪商人右键改为 `open_trade_screen(player, entity)`（基场景实例化 + `bind(entity)` + `Mc.hud.open(inst, true)`，皮肤经 `McHUD.open()` 的替换规则接管）；旧的 `try_trade_entity` 及其助手删除。皮肤：`hud/java_desktop` 与 `hud/bedrock_touch` 各新增 9 个场景（7 个常驻组件 + `trade` / `creative`），`skin.tres` 的 `scenes` 表同步登记；两套皮肤的 `effects.tscn` 经导出表 `icons` 把 `status_effects` 登记的每个效果 id 都指到自己的图标（39 项，同一张表两套皮肤各一份）；触屏的交易 / 目录屏按钮 ≥ 48 px 且落在 `BEDROCK_SAFE` 内。贴图：`gui/sprites/hud/` 的盔甲图标三张、攻击冷却条两张、副手槽底图、效果底框，`gui/sprites/boss_bar/` 的紫 / 红两条各两张，`gui/sprites/effect/` 的状态效果图标 39 张（原版 18×18，按效果 id 命名），全部 `detect_3d/compress_to=0`。数据：`rules.json` 新增 7 个键的落值，`status_effects` 各项补 `color`。

### `godot/tools/import-vanilla.mjs` · `bake-vanilla-lang.mjs` · `pages/bench_web.gd` · `perf_task_modules.gd` · `perf_compare.mjs` · `t3_numbers.json`

职责：`import-vanilla.mjs` 的映射表加一行——原版 jar 的 `assets/minecraft/textures/mob_effect`（39 张，期望数 `want: 39`）取进 `raw/textures/mob_effect`，再拷到包内 `textures/gui/sprites/effect`，`packs/vanilla/raw-manifest.json` 同步登记这一目录（数量 / 字节数 / sha1），`test/mc-engine/vanilla-raw.test.js` 的期望表加同一条。语言烘焙的额外键正则 `KEY_EXTRA_RE` 放进 `effect.` 与 `entity.` 两类（效果名与实体名的中文），`KEY_EXTRA_RE` 变动后烘焙链重跑；性能页 `bench_web.gd` 在 `gen_applicable = false` 时不再把 `gen_ok = false` 当失败；T3 数值登记补本次 HUD 模块的结构常量（`hud_layout` 12 / 29、`hud_armor` 10、`hud_trade` 5、`hud_creative` 9 / 5 / 18 / 48）。`perf_task_modules.gd`（场景 `perf_task_modules.tscn`）是本次改动的热路径基准，不是门禁：起一个 seed 1 的小视距世界，对七个常驻组件、开门检查、2D / 3D 寻路（含结果缓存的命中、重复与未命中）、屏幕开合逐项计时（每项取 5 轮里最快的一轮），输出 `PERF\t<用例>\t<次数>\t<每次纳秒>` 并写 `res://test-results/perf_task_modules<tag>.json`；`diag_` 前缀的用例是分解诊断（单个函数的耗时），`*_pre` 是用例前置钩子自身的开销，对比时从对应用例里扣掉。复跑：`Godot --headless --path godot res://tools/perf_task_modules.tscn -- --tag=<名>`（`--scale=` 缩放次数，`--case=a,b` 只跑子串命中的用例）。对比：同一台机器上分别用改动前、改动后的代码各跑一次（`--tag=before` / `--tag=after`），`node godot/tools/perf_compare.mjs before after` 列出逐项的前后耗时与倍数、过 100 / 10 / 2 倍的项数与几何平均（`diag_` 用例不计入）。

### 测试资产

`test_hud_status_bars.gd`（13 例）：两套皮肤都能解析全部常驻组件、盔甲条全 / 半 / 空、副手槽图标与数量、攻击冷却条蓄满、效果徽章的名字与淡出、两套皮肤下每个登记的效果都画自己的图标（`status_effects` 表里的每个 id 在 `icons` 里都有一张 `Texture2D`，徽章按容量分批加效果后逐枚核对画的是自己的图标、不叠色块；皮肤没配图标的效果仍有徽章，回落成色块）、效果刷新只改有变化的徽章（同一集合再刷新图标与颜色不变、同 id 升等级只改那一枚的等级、移除后余下的徽章换到新位置）、耐久条跟随选中工具、Boss 条与袭击条、Boss 条跟随血量变化而不重扫（掉血与回血后比例跟随、袭击者倒下与回血后计数跟随）、受伤红闪 / 着火 / 冻伤覆盖、冲刺视野角、触屏几何与触控按键不重叠。`test_hud_trade_creative.gd`（5 例）：交易屏列出报价并成交、包经 `use_entity` 打开皮肤交易屏且绑定不丢、创造目录翻页 / 过滤 / 给物品、创造目录（含过滤后）按 id 字典序、交易屏与目录屏的触屏布局在安全区内。`test_hud_chat_history.gd`（7 例）：提交后日志仍可见且历史留存、输入历史上下翻、日志层淡出并自毁、铁砧产出拾取只结算一次并付经验、付不起时收回产出、附魔词条重开不变、主菜单导入等 Web 结果。`test_nav_doors_canopy_hazard.gd`（16 例）：树冠列解析到树叶下的地面、矮树冠是障碍且路径绕行、高度图快路径只信实心顶、岩浆墙封路直到搭桥、绕岩浆带、仙人掌格不踩、有绕行时避开岩浆邻格、水代价只对陆生生物、危险规则表换掉后标记刷新、跨区段的攀爬步进、开门标志来自规则、开门需要标志与距离、村民 / 僵尸开门穿过、骷髅不开门、开门缓存在路径变长后重建不越界。`test_bridge_selfcheck.gd`（6 例，夹具 `fixtures/fake_mesh_bridge.gd` 用 GDScript 引用顶替 JS）：四件套才适用、适用时自检通过并提交、多一个生成器即跳过生成自检、网格自检不符只关网格、不适用且网格不符时请求的列仍由 GDScript 生成、装卸假桥前后世界流式器原样还原。`test_save_archive.gd` 新增 7 例（Web 字节导入往返、坏数据拒收、字节数组送达后发 `mc:import_finished`、桌面不走选择器、安全文件名、JS 源码标记、JS 实参类型守卫）。`test_play_scene.gd` 新增 `test_play_scene_title_first`（进场景先出主菜单）。`test_nav_3d_hazard.gd` 新增 `test_find_path_repeat_copy_and_memo_invalidation`（重复查询返回独立的完整副本、路点字典只读、方块改动与规则表变化后缓存失效）。既有用例随行为更新见 decisions-log 同日一节。

## 增量模块说明（2026-12-16：模块架构提升）

范围：上一节（HUD 完备化 / 寻路修复 / Web 端收口）与同日性能优化改动过的模块，分两轮做：第一轮把常驻组件的契约收进基类、开门器独立、给寻路两侧的被调面起名字、去掉 HUD 零帧回调的唯一例外；第二轮把九个早于基类的常驻组件迁上去，并把 `nav_grid.gd` 的列扫描拆成 `nav_scan.gd`。公开面零变化：没有新的公开成员、事件、钩子或 `rule` 键。分析、取舍与没做的事见 [decisions-log](../godot-reset/decisions-log.md) 同日「模块架构提升」一节。

### 先量后改：清点结论

用脚本对这批模块清点了三件事：体量（行数 / 函数数 / 变量声明数）、超过 35 行的函数、伸手进别的对象私有成员的次数（`对象._成员`）。按价值排序的发现：

1. 七个常驻组件各自重写同一套接线（`mouse_filter`、视口 `size_changed`、`bind()` 的「存玩家 → 订阅信号 → 刷新」、触屏与桌面的矩形分叉、贴图或纯色的图层工厂）：`bind` 与 `_ready` 各 7 处，`_layer` 工厂 3 份，另有 6 处内联构造图层。契约散在七个文件里，改一条规则要改七处。
2. 开门逻辑嵌在 `McEntity`（2075 行）里：1 个静态量、12 个字段、7 个函数，和实体的移动、视觉、战斗代码混在一起。
3. `nav_grid` 伸手进 `nav_3d` 的私有实现：构造 `_Ctx`、调 `_prep_ctx` / `_state_bits`、读 `_F_LETHAL` / `_F_SUPPORT`——两边之间的接口没有名字。
4. HUD「零帧回调」的规则有一条例外：`hud_screen.gd` 的 `_process` 轮询触屏长按。规则带例外名单，就等于规则要靠人记。
5. 结构用例 `test_hud_components::test_no_process_methods` 写死了 7 个旧组件 id，七个新组件与基类不在扫描范围里。
6. `nav_grid.gd`（981 行、55 个函数）同时装着四件事：世界的列绑定与随内容失效的缓存、纯列扫描算法、每个实体的网格、路径跟随；`mc_world.gd` 为此直接预加载它，只为调四个绑定与作废函数。
7. 九个早于基类的常驻组件仍是旧写法：`mouse_filter`、视口重排的订阅、`_player`、`bind()` 骨架各 9 份，`hud_layout` 的预加载 7 份——同一目录下两代写法并存，新组件照哪一代写全凭印象。

### 改法

| 模块 | 改法 | 效果 |
|---|---|---|
| `hud_resident.gd`（新）与七个常驻组件 | 契约收进基类：`_build` / `_wire` / `_layout` / `_refresh` 四个钩子，缺省的信号接线，`touch_layout`、`_canvas()`、`_layer()`、`_tint()` | 七个文件里的 `bind` / `_ready` / `size_changed` / 自身 `mouse_filter` 归零；合计 1009 → 939 行（含基类）；`hud_layout` 的预加载 7 → 1 |
| `door_opener.gd`（新）与 `mc_entity.gd` | 开门器做成对象：`setup() -> bool`、`tick()`；实体只在 `setup()` 返回真时才留下它 | `McEntity` 2075 → 1964 行、函数 101 → 94、变量声明 478 → 448；不在名单上的实体每刻只付一次空值判断（此前每刻都要进函数查标志） |
| `nav_3d.gd` 与 `nav_grid.gd` | 给 `nav_3d` 的被调面起名字：`hazard_ctx` / `state_lethal` / `state_supports` / `pack_opts` / `find_path_packed` | `nav_grid` 对 `nav_3d` 私有成员的访问 5 个名字 → 0 |
| 九个早于基类的常驻组件 | 迁到 `hud_resident.gd` 上，各家的信号接法写进 `_wire` | 九个文件里的 `mouse_filter` / `size_changed` 订阅 / `_player` / `bind` 骨架 / `hud_layout` 预加载归零；合计 598 → 513 行；`McHUD._resident_ids` 的十六个组件全部继承基类（有用例守着） |
| `nav_scan.gd`（新）与 `nav_grid.gd` | 列扫描连同它独占的状态搬进 `nav_scan.gd`：世界的列绑定、方块状态归类、48×48 扫描、孤岛剔除与权重、所有随内容失效的缓存；`nav_grid.gd` 只留每个实体的寻路代理（实例登记、监听、复用核对、A* 表、路径跟随），向 `nav_scan` 要网格；调用方各认各的入口（`mc_world` / `door_opener` / `environment_damage` 找 `nav_scan`，`mc_entity` 建的是 `nav_grid`） | `nav_grid.gd` 981 → 374 行、55 → 24 个函数，最长函数 78 → 48 行；`nav_scan.gd` 615 行、30 个函数；搬动的 44 个函数与拆分前逐字一致（只差改名）；删掉 3 个无人调用的私有函数 |
| `hud_screen.gd` | 长按改订阅 `Mc.clock.tick`，到刻触发后自行退订 | HUD 层帧回调 1 → 0，`module-structure` 的例外名单清空 |
| `test_hud_components.gd` | `test_no_process_methods` 改为枚举 `internal/hud/hud_*.gd` 全部脚本 | 扫描 7 → 32 个脚本，新组件自动进规则 |

### 评估过、没有做的

- `_scan_fast`（121 行）仍是这批模块里最长的函数：高度图快路径与逐格路径共用十来个局部量，再往下拆要把这些局部量打包传参，读起来更费劲——没有拆。
- `mc_hud.gd` 的 toast 与聊天日志层是两套并行的临时层管理。抽成一个模块要改 T1 冻结的 `toast()` 在用例里的接法（`test_container` 读 `Mc.hud._toasts`），收益小于改动面。
- 用例与工具仍直接读寻路的私有成员（`_cell_cache`、`_ground_cache`、`_scan_fast`）：这批模块没有公开面可测，只把调用点改到新的归属上，没有顺手改写。
- 已有网格的快速路径上多出两次跨脚本的静态调用（取危险代数、取列字典），每次寻路约多 0.1–0.3 µs。把两个检查揉成一个函数能省回一半，但接口会变得说不清楚，按原样保留。

### 测试资产

`test_hud_components::test_no_process_methods` 改为枚举目录（断言扫到的脚本数 > 20）。`test_nav_doors_canopy_hazard::test_open_doors_ahead_needs_flag_and_range` 改经开门器的接口驱动（`v._door_opener.tick()`），并断言不在名单上的实体没有开门器（`c._door_opener == null`）；新增 `test_door_opener_cache_survives_path_growth`（路径从 1 个节点长到 2 个以上时开门缓存重建、不越界，旧代码上复现越界报错）。`module-structure.test.js` 的 `HUD_PROCESS_ALLOW` 清空（该测试自带「例外名单不得陈旧」的断言）。第二轮新增 `test_hud_components::test_every_resident_script_extends_the_resident_base`（`_resident_ids` 的每个基场景脚本都继承 `hud_resident.gd`）与 `test_nav_cache` 两例（同窗口同高度的两个实体共用一份扫描结果、A* 表随结果共用；危险规则表换人后代数前进、扫描备忘作废、下一次 `nav_to` 重建）。`test_pause_settings.gd` 的 `_reset_settings` 补删 `user://mc/settings.cfg`：`test_4_skin` 把皮肤选成 `mc_bare` 后这份配置留在沙盒里，下一个进程启动时不再自动选皮肤，紧随其后的 `test_menu_click_regression::test_03` 因此失败（按「暂停设置 → 菜单点击」的顺序确定性复现）。

## 增量模块说明（2026-12-18：存档可靠性——原子写 / 先列后 meta / 失败不静默 / 坏档拒开）

病因、取舍与验证见 [decisions-log](../godot-reset/decisions-log.md) 同日「存档可靠性」一节。公开面零新增：没有新的公开成员、钩子或公开事件；新能力走一个内部脚本、两个 `mc:` 前缀的内部事件与 4 个 `rule` 键（`engine-api-v0.1.md` v0.1.23 行）。既有公开成员里口径变了的几个：`McSave.save / load / has / list`、`McGame.start_world / end_world`（签名不变，见 API §3 与 §3.7）。

### `godot/mc_engine/internal/save_format.gd`（原子写）

职责：存档布局与 JSON 读写唯一真源，这次把「写」改成两步。`write_json(path, dict)` 先写 `path + ".tmp"`，`store_string` + `flush` 之后查 `get_error()`，出错就删掉临时文件返回 false；没有错再用 `DirAccess.rename_absolute` 把临时文件换名成目标文件，换名失败保留临时文件并返回 false。目标文件从此不会被截断重写：进程在写的途中被杀，盘上要么是完整的旧文件，要么是完整的新文件，最坏多出一份完整的临时文件。`read_json(path)` 在主文件缺失或解析失败时回退读同名 `.tmp`——Godot 4.7.2 在 Windows 上的换名是「先删目标再改名」，被杀在这一瞬就只剩临时文件。`committed_files(dir)` 给出目录里「算数」的文件名：只剩临时文件的按主文件名报出来，读的时候由 `read_json` 回退。`has_committed(path)`（主文件或其临时文件在）与 `slot_occupied(slot)`（槽目录里有文件）回答「这里有没有存档数据」。

interface: 在原有 `slot_dir / meta_path / chunk_path / write_json / read_json / remove_slot` 之外新增 static `tmp_path / has_committed / slot_occupied / committed_files`（无 `class_name`）

### `godot/mc_engine/public/mc_save.gd`（提交顺序与失败口径）

职责：`_do_save` 改成先写全部改动列、全部成功才写 meta——meta 是提交点。2026-12-23 起只重写上一次落盘后又改动过的列与内嵌实体清单变了的列，没脏的列文件不动（见文末同日增量一节；2026-12-25 起目标槽换成别的槽时写全部已修改列，绑槽的世界并把自己槽里的列文件复制过去，见文末待修清单 D19 一节）。任一文件写失败：不写 meta、不清该列的 `save_dirty`、不发 `save_saved`，`save()` 的 Signal 发 false；成功才发 `save_saved`。成功与失败都先解冻流式器与调度器，再等一帧发 Signal。`_on_unload` 改返回 bool：写失败返回 false（调用方据此保留该列），没有槽号或不需要写时返回 true。`has(slot)` 的口径从「meta 文件在」扩成「槽里有存档数据」：meta 或其临时文件在，或槽目录里有文件。`list()` 不再跳过读不出 meta 的槽，改成列出来并带 `damaged: true`（版本是否受支持按迁移链的口径判，报出来的 `version` 仍是盘上的值）；`load()` 的列文件清单改走 `committed_files`，只剩临时文件的列也能读回来；`_restore_column`（流式器把卸载过的列按需读回的入口）同样先问 `has_committed`，这类列读回来之后也不会在下次卸载再加载时变回生成器的原样。

### `godot/mc_engine/internal/save_status.gd`（新）

职责：存档失败与坏档被拒这两件事对外的出口，纯静态。`save_failed(kind, slot)` 发内部事件 `mc:save_failed [slot, kind]`（kind ∈ `save` 整存 / `unload` 列卸载），再弹一条 toast；同一个 `save_retry_ticks` 内只弹一条（按 `Mc.clock.tick_count` 计，差值取绝对值，读档把时钟拨回去也不会把提示压掉）。`enter_failed(slot)` 记下被拒的槽，`take_enter_failed()` 由标题屏取走（一次性）。三句文案与重试间隔都读 `rule` 键，缺省空串时用英文。`reset()` 清空三份静态状态，供用例隔离。

interface: static `save_failed / enter_failed / take_enter_failed / enter_failed_text / damaged_label / retry_ticks / reset`（无 `class_name`）

依赖: `rule_defaults`（`save_retry_ticks` 与三句文案）、Mc（events / hud / clock）

可测性: headless GUT（`tests/unit/test_save.gd` 经 `mc:save_failed` 事件与 `Mc.hud._toasts` 间接覆盖，`test_hud_title.gd` 经标题屏提示覆盖）

禁止事项: 不给本文件加 class_name；不碰 `FileAccess` / `DirAccess`（写盘只归 `save_format`）；计时只用 `Mc.clock`

### `godot/mc_engine/public/mc_game.gd` · `public/mc_hud.gd`（开局拒入与退出不拆）

职责：`_do_start` 里 `Mc.save.load()` 返回 false 时不再往下走：恢复进入前的槽号绑定（之前没有世界就是 -1）、记下被拒的槽、等一帧后 `shot.fail()`。等一帧有两个原因：`start_world()` 先返回 Signal、调用方随后才 await，同步发出去没人接；也不能用 `call_deferred`——`_do_start` 一返回，OneShot 就没有引用者，延迟调用拿到的是空对象。`_do_end` 改成：先发内部事件 `mc:hud_close_all`，保存，失败就 `shot.ok(false)` 返回，成功才 `Mc.hud._on_world_ended()` 与拆世界。`mc:hud_close_all` 由 `McHUD` 在 `_ready` 里订阅到 `_close_all`：只关屏幕（光标上的物品与合成格里的物品因此先退还进背包，存进去的背包是完整的）并解除输入阻断，不拆常驻组件、不清玩家引用——所以保存失败时 HUD 原样还在。

### `godot/mc_engine/internal/streamer.gd`（卸载写失败保留列）

职责：`_do_unload` 收到 `_on_unload` 的 false 就回来，列、视图、在途网格一概不动（版本号也不抬，否则在途网格结果会被丢弃而没有补建）；记 `_unload_hold[c] = 当前刻 + save_retry_ticks`。`_process` 推卸载任务前先问 `_on_hold(c, now)`，退避期内跳过这一列。卸载成功或列已不在时清掉记录，`teardown()` 一并清空。

### `godot/mc_engine/internal/save_archive.gd`

职责：`next_free_slot()` 跳过槽目录里有文件的槽号（此前只认 meta），「新建世界」不会再选中一个从来没完整存过盘的世界留下的目录。

### `godot/mc_engine/internal/hud/hud_title.gd` · `godot/app/play.gd`（坏档可见、被拒有提示）

职责：标题屏的列表把坏档也列出来，行文字是 `save_damaged_label`；选中坏档即显示 `save_enter_failed_message`，Play 禁用，Delete / Export 照常可用。`bind()` 与每次刷新时取 `take_enter_failed()`，有被拒的槽就显示同一句提示。没有订阅 `start_requested` 的引擎直连路径拆成 `_request_start`（分发）与 `_start_here`（本屏开局）：开局期间五个按钮全部禁用，成功才关自己，失败则刷新并提示；有订阅者时行为不变（由订阅方关屏）。`app/play.gd` 的 `_enter` 在加载结束后发现玩家不在树里就重开标题屏——app 层不引用 `mc_engine/internal/`，只看公开状态 `Mc.game.player`，被拒的提示由新标题屏 `bind()` 时取走。2026-12-23（待修清单 F3）起删除存档要二次确认：按 Delete 只进确认态（Play / New / Delete / Export / Import 隐藏，基场景的 `BtnConfirmYes` / `BtnConfirmNo` 显示，Notice 行红字警示），只有按「确认删掉」才调 `Mc.save.delete`；按「先不删」、ui_cancel、重选存档、unbind 或 5 秒超时都退回主菜单且存档不动，超时用 `create_timer` 加代数计数，旧一轮的定时器不生效。

### 测试资产

`test_save.gd` 新增 6 例：坏 meta 的槽拒绝开局（`start_world` 返回 false、不发 `world_started`、不绑槽号、meta 与列文件逐字节不变、列表标 damaged）；保存写失败时 `end_world(true)` 返回 false 且世界、HUD、内存里的列都在（解除故障后再退出成功，改动已存）；卸载写失败时列保留、退避期内不重试、解除后卸载成功、走回来改动仍在；`write_json` 的目标文件从不以写模式打开、临时文件写不进时旧文件不动；只有 meta 写不进时返回 false、不发 `save_saved`、旧 meta 原样可读；meta 与列只剩临时文件时仍算有存档、能读回来、也能按需恢复。`test_save_archive.gd` 新增 1 例（只有列文件、没有 meta 的槽目录不被 `next_free_slot` 选中，`has` 为真、`list` 标 damaged；空目录的槽仍可复用）。`test_hud_title.gd` 新增 1 例（坏档进列表、选中即提示、Play 禁用、引擎直连开局失败后留在屏上提示）。`test_play_scene.gd` 新增 1 例（play 场景进入坏档后回到标题屏并提示，原文件未被改写）。故障注入的写法：在 `user://mc/slot<N>` 这个路径上放一个普通文件（槽目录建不出来，其下所有写入失败）；在 `<文件>.tmp` 上建一个目录（只让这一个文件写不进）。GUT 把测试期间的 `push_error` 算作意外错误，触发写失败的用例用 `assert_push_error` 断言预期的报错。T3 数值登记补两条：`rule_defaults.gd` 的 200（`save_retry_ticks` 缺省）、`save_status.gd` 的 5.0（失败提示的停留秒数）。

## 增量模块说明（2026-12-18：挂起实体入档——读档后没去的区块里的实体再存档不丢）

病因、做法与验证见 [decisions-log](../godot-reset/decisions-log.md) 同日「挂起实体入档」一节。公开面零新增：没有新的公开成员、钩子、事件或 `rule` 键，存档格式不变；改动只在 `McEntities` 的三个内部函数与一个新增的私有函数（`engine-api-v0.1.md` v0.1.24 行）。

### `godot/mc_engine/public/mc_entities.gd`（挂起条目随存档走）

职责：读档时实体条目所在的列不在内存，`_restore_entry` 把它放进 `_pending[列坐标]`，等列加载后由 `_physics_process` 刷出。此前 `_save_list()` 只导出在场的实体（`_list`）与定义缺失的冻结条目（`_frozen_unknown`），挂起表里的条目不入档：「存档退出 → 读档 → 不去那个区块 → 再存档」之后，持久生物、村民、驯服的宠物与远处的掉落物从存档里消失。现在 `_save_list()` 在这两类之后追加挂起表里属于当前层的条目（按 `data["mc:layer"]` 判层，没有标签的是根层）。追加进去的条目与在场实体走同一条分流（`mc_save._split_entities`，按位置判）：列在内存且已改动 → 写进列文件；列不在内存或未改动 → 进 meta 的 `entities` 清单。`_restore_entry` 建挂起条目时带上来源条目的 `regen` 标记，所以可重生成的生物类在未加载的列里照样被分流丢弃，不会与地形重生成叠加翻倍。切层与世界结束时挂起表的归属没有改：切层时 `_park_foreign_pending` 把外层条目转进 `_layer_stash`（经存档片段 `mc:layer_entities` 入档，当前层的条目留在挂起表里），`_clear_all` 在世界结束时清空 `_pending`。

挂起表只存存档形态：`_restore_entry` 进 `_pending` 的条目，`data` 是读档解析出来的原始字典，不经 `_restore_data`；还原挪到生成实体的前一步——私有函数 `_spawn_data(entry)`（`_restore_data` + `stack.item_id` 转 `StringName`），已加载区块直接生成与 `_physics_process` 刷出两条路径都调它。这样 `_pending` 与 `_frozen_unknown`、`_layer_stash` 一样是存档形态，两个导出点（`_save_list()` 写 meta 的 `entities` 清单；切层时 `_park_foreign_pending` 转进层暂存、再经 `mc:layer_entities` 片段入档）都不必各自归一。此前挂起条目带的是还原后的运行期形态：`Vector3` 再存档时被 JSON 写成 `"(x, y, z)"` 字符串，再读档后字段变成字符串（vanilla 的 goal 会往 `data` 里写 `wish3d`、`look_at`、`swell_vec`，Boss 状态里也有 `Vector3`）。刷出路径原先就会再调一次 `_restore_data`，对已还原的数据幂等，所以它本来就是按原始形态写的；现在两条生成路径各还原一次。

### 测试资产

`test_dimension_layers.gd` 新增 6 例：读档后不去那个区块直接再存档、重新读档实体仍在，区块加载后村民仍是持久、狼仍是驯服、掉落物数量不变（`test_pending_entities_survive_resave_without_visiting`）；挂起条目里可重生成的类不入档、持久类入档（`test_pending_regen_entries_keep_regen_rule`）；切层后挂起表清空、外层条目转进层暂存、不进当前层的存档清单而在 `mc:layer_entities` 片段里、切回后回到挂起表（`test_layer_switch_keeps_pending_ownership`）；世界结束清空挂起表（`test_world_end_clears_pending`）；`data` 里带 `Vector3` / `Vector3i`（嵌套在字典与数组里）和掉落物 `stack.data` 里的 `Vector3`，经「读档 → 挂起 → 再存档 → 再读档 → 加载区块」后盘上仍是 `{"__v3__": […]}` / `{"__v3i__": […]}` 形态、实体上仍是原类型（`test_pending_entries_resave_vector_data_in_file_form`）；挂起条目在切层时转存层暂存、再经 `mc:layer_entities` 片段存读档，同样保持存档形态（`test_parked_pending_entries_keep_file_form`）。`test_high_risk_bugfix.gd` 新增 1 例端到端（`test_pending_entities_survive_save_quit_reload_and_resave`）：`start_world` 开局 → 视距外生成村民、驯服狼与掉落物 → `end_world(true)` 存档退出 → `start_world` 读档（留在出生点）→ 不去那个区块 `end_world(true)` → 再读档，三个实体仍在挂起表里 → 走到那个区块后出现，状态不变。

## 增量模块说明（2026-12-18：重生落点——非根层死亡回根层出生点，有床跨层回床）

病因、做法与验证见 [decisions-log](../godot-reset/decisions-log.md) 同日「重生落点」一节。公开面零新增：没有新的公开成员、钩子、事件或 `rule` 键；改动是 `internal/farming_bed.gd` 的两个新 static（内部模块，不计 API）、`McPlayer` 的一个私有函数与几处守卫、`McGame` 对既有事件 `player_respawned` 的一次订阅（`engine-api-v0.1.md` v0.1.25 行）。玩家存档多一个可选键 `bed_layer`。

### `godot/mc_engine/internal/farming_bed.gd`（重生落在哪一层、床还在不在）

职责：`respawn_layer_for(player)` 回答重生落在哪一层——玩家带着床位所在层（meta `bed_layer`）就回那一层，否则是根层（`layer_defs.root()`）。`has_respawn_bed(player)` 回答床还在不在：有 meta `bed_pos`，床位那一格的方块数据带 `spawn_override` / `bed_spawn`，并且（那一列没加载，或那格不是空气）。方块数据按层各存一份，所以要先切到床的层再问——在下界问主世界的床，得到的永远是「不在」。`respawn_pos_for(player)` 的口径不变（床还在给床边那一格，否则 `Mc.world.spawn_point`），内部改成委托这两个函数；直接调它的既有断言（`test_farming_placement.gd` 2 处、`test_farming_bed_block_data.gd` 3 处）不变。`_bind_spawn` 睡床时多记一条 meta `bed_layer = Mc.world.current_layer()`。

interface: static `is_bed / use_bed / is_hydrated / step_farmland / step_crop / apply_bonemeal / try_sleep / respawn_layer_for / has_respawn_bed / respawn_pos_for / set_sign_lines / get_sign_lines`（无 `class_name`；新增 `respawn_layer_for / has_respawn_bed`。M5 时的 `tune_note_block` 已在 2026-12-21 删除：音符盒调音改由红石运行期按 `note_block_pitch` 做，见同日一节）

依赖: `rule_defaults`（`bed_tag` 与被拒文案）、`weather`、`layer_defs`（根层 id）、Mc（world）

可测性: headless GUT（`tests/unit/test_death_respawn.gd` 经 `McPlayer.request_respawn` 覆盖；`test_farming_placement.gd`、`test_farming_bed_block_data.gd` 直接调 `respawn_pos_for`）

禁止事项: 不给本文件加 class_name；层号只读玩家 meta，不自己缓存；床在不在只看方块数据与那一格方块

### `godot/mc_engine/public/mc_player.gd`（先定层再定点，等到就绪再放开）

职责：`request_respawn` 原先只问 `respawn_pos_for` 然后 `teleport`，从不切层——在下界或末地死亡而没有床时，重生落在「主世界出生点的坐标」上，落进当前层的岩层或虚空，反复死亡。现在先走私有函数 `_respawn_target()`：床的层不是当前层就切过去；床还在，回床边；床不在而当前不是根层，切回根层；返回 `Mc.world.spawn_point`。切层之后不能立刻放开：`switch_layer` 会让流式器拆掉全部区块视图（网格与碰撞一起没）并把换回来的列降回待点亮、重新排队，而这时列还在内存里，`is_loaded` 仍是真。所以 `_respawn_hold` 在「这次重生切了层」「上一次重生还在等」「目标列没加载」三者任一成立时置真；`_await_respawn_ready` 先让出一帧再 `await Mc.world.ready_at(target)`，前后各复核一次等待号 `_respawn_wait_id` 与自身是否仍有效，才解除冻结。让帧的原因：`switch_layer` 有两条分支——在调度器作业之外调用时流式器当场重建；在调度器作业之内调用时（`_FrameScheduler.is_running()`）把 `relayer` 延迟到本帧末尾，换回来的列在此之前还带着切走时的 READY，`ready_at` 会当场返回「就绪」。等待号在每次 `request_respawn` 与 `world_ended` 时递增：等待期间再死一次（重生点换了也一样）或世界结束，旧的等待都不会再去动 `_respawn_hold`；`_on_world_ended` 同时直接清掉冻结，玩家不会停在冻结态。`_save_dict` / `_load_dict` 多带一个可选键 `bed_layer`（旧档没有它时按床在根层处理；没有床位的存档把残留的 `bed_layer` meta 清掉）。

interface: 无变化（`request_respawn` 签名不变，口径见 API §3.3）

### `godot/mc_engine/public/mc_game.gd`（重生后立即重定流式中心）

职责：订阅既有的 `player_respawned` 事件，重生一返回就清掉 `_has_last_chunk` 并以玩家新位置 `stream_around`（守卫条件与 `_on_follow_tick` 相同：视距大于 0、世界在、出生点已定、玩家有效）。此前流式中心要等下一次时钟刻的跟随才挪过去；切层那一下流式器是按切换那一刻的玩家位置（还在死亡点）重定的。只用公开成员，不新增 T8 登记的内部访问。

### 测试资产

`test_death_respawn.gd` 新增 11 例，既有 7 例的断言一条没改。六例走真实开局（`start_world` 视距 2），其中五例跨层：在下界死亡、没有床 → 回根层出生点（死亡点离出生点 48 格，先断言流式中心在死亡点、死亡点与出生点不同区块）；在末地死亡、没有床 → 回根层出生点；床在主世界、死在下界 → 回主世界的床边；床在下界但已拆掉、死在末地 → 回根层出生点；重生请求在调度器作业里发出（走 `switch_layer` 的延迟分支）→ 仍等到目标区块真正就绪。同层的一例：床在下界、死在下界 → 留在下界的床边，目标区块本就绪所以不冻结。四例守卫：等待期间再死一次、目标没换，冻结保持到就绪后解除，最终存活（修复前就通过）；世界结束时解除冻结，新世界里照常重生（修复前就通过）；等待期间再死一次、重生点换到另一区块，旧目标就绪不得提前解除对新目标的冻结；再死一次时目标列已加载但未就绪（有列、没网格与碰撞），仍冻结到就绪。一例存档往返：`bed_layer` 经 `_save_dict` → JSON → `_load_dict` 回来仍是下界，旧档（只有 `bed_pos`）读进来不带 `bed_layer`。

跨层用例的公共助手 `_respawn_settled` 多断言两件事：切层的重生一返回就处于冻结（同层且目标区块本就绪的不冻结）；冻结解除的那一刻目标列的状态 ≥ READY——时序守卫直接按状态断言，不靠「40 帧后没掉下去」间接体现。它可以用一个 Callable 代替直接的 `request_respawn()`，调度器作业那一例由此把重生请求排进调度器。布景注意点（夹具时序，不是产品缺陷）：`edit` 放下的方块要等所在列到 `_MESHED` 才有碰撞（`_queue_mesh` 对状态更低的列直接返回），所以 `_bind_bed` 先 `await Mc.world.ready_at` 再搭密闭小屋、等网格重建排空后才睡床；下界敞开的结构会被岩浆灌进来，小屋必须是封闭的。两条守卫用例用 `_simple_world` 夹具（没有流式器），靠 `_put_ready_column`（放一个状态为 READY 的列并 `_notify_ready`）手动推进列的就绪。

## 增量模块说明（2026-12-18：死亡后不吸回掉落物——已死亡未重生的玩家不拾取）

病因、做法与验证见 [decisions-log](../godot-reset/decisions-log.md) 同日「死亡后不吸回掉落物」一节。公开面零新增：没有新的公开成员、钩子、事件或 `rule` 键，改动只有 `McEntity._try_pickup` 里的一处判断（`engine-api-v0.1.md` v0.1.26 行）。

### `godot/mc_engine/public/mc_entity.gd`（拾取只对存活的玩家生效）

职责：物品与经验球的自动拾取只有一个执行点 `_try_pickup`——活动中的 `_tick_item_orb` 与静置的 `_tick_item_rest` 都先问 `_item_pickup_near(cfg)`，再调它，`add_xp` 与 `inventory.add` 只在这里发生。`cfg["player"]` 来自静态的 `_item_rules()`（按刻缓存的配置），只看 `Mc.game.player` 在不在。现在 `_try_pickup` 取到玩家节点后，`p is McPlayer` 且 `health <= 0` 就返回：已死亡未重生的玩家不拾取任何掉落物与经验球，经验不回账。守卫放在执行处而不是缓存里，因为缓存在一刻之内不变：玩家在同一刻里被怪物打死时，晚于它处理的经验球仍会拿着旧的「玩家可拾取」配置。`health` 是公开只读属性，与 `portal_runtime`、`boss_runtime`、`raid_runtime`、`villager_raid`、`block_outline` 判「玩家死了」的口径一致。`ppos`、休眠、合并、物品物理与 `_pickup_delay` 的计时都不变；重生后 `health` 回到 20，下一刻起照旧。

interface: 无变化

### 测试资产

`test_death_respawn.gd` 新增 3 例，既有用例的断言一条没改，三例都走 `start_world` 真实开局、玩家就是 `Mc.game.player`。`test_dead_player_picks_up_nothing_until_respawn`：带 5 件物品、3 级经验，在出生点 6 格外搭的石台上死亡，推进 20 刻——仍死亡、背包仍空、等级与点数仍为 0、`item_picked_up` 一次没发、5 件物品与 1 个 21 点的经验球都还在死亡位置 4 格内；重生在出生点再过 5 刻仍不拾取；走近死亡位置后 5 刻内全部拾取、经验回到 2 级余 5 点。`test_keep_inventory_death_keeps_items_and_drops_nothing`（守卫）：`keep_inventory` 为真时死亡不掉物品，背包在死亡期间与重生后原样保留。`test_player_killed_mid_tick_picks_up_nothing_later_in_same_tick`：先放一个远处物品（它先处理，把这一刻的配置按「玩家存活」建好），再挂一个只触发一次的 `Mc.clock.tick` 回调在下一刻打死玩家，最后在脚边放一个经验球（它晚一步处理）——同一刻里经验球没被吸回，再过一刻仍没回账，重生后站在原处照常拾取。

新增助手：`_wait_ticks(n)`（先等到刻边界再推进 n 刻）、`_drops()`（当前层的掉落物与经验球）、`_box_settled(a, b)`（一块区域涉及的区块网格都已排空）。布景注意点（夹具时序，不是产品缺陷）：在出生点旁直接传送会踩到地形（实测掉到 18 点生命），所以用 `Mc.world.fill` 搭 5×5 石台并清空上方 4 格、等网格重建排空后再把玩家放上去。

## 增量模块说明（2026-12-18：冻结的生物仍判远距消失——超出 despawn_far_dist 的自然生物照常消失）

病因、做法、验证与性能对比见 [decisions-log](../godot-reset/decisions-log.md) 同日「冻结的生物仍判远距消失」一节。公开面零新增：没有新的公开成员、钩子、事件或 `rule` 键，玩法数值一个没改，改动只有 `McEntity._on_clock_tick` 的冻结分支与 `_tick_despawn` 里各两行（`engine-api-v0.1.md` v0.1.27 行）。

### `godot/mc_engine/public/mc_entity.gd`（冻结只跳过 AI 与物理，不跳过远距消失）

职责：`_on_clock_tick` 每刻先按「超出 rule entity_tick_range 或所在区块待定」定 `_frozen`，冻结的 mob 不跑 goal、不积分、不 `move_and_slide`（票 R2-10 的模拟范围门）。此前冻结分支直接返回，而 `_tick_despawn()` 只在 `_tick_mob()` 里调：vanilla 的 `despawn_far_dist`（128）比 `entity_tick_range`（80）远，冻结的生物永远走不到远距消失；刷怪环 24–128 格，它们在 `mc_entities.gd::spawn` 里照常给类别计数加一，远处的越积越多，把 `mob_cap` 占满。现在冻结分支对 `def.despawns` 的 mob 仍调 `_tick_despawn()`，而 `_tick_despawn()` 在远距判定（超出 `despawn_far_dist` 即 `despawn(false)`，经 `_forget` 给类别计数减一）之后多一句 `if _frozen: return`：冻结的生物只做远距这一步，闲置计数既不累计也不清零，白天燃烧、状态效果、溺水等仍在 `_tick_mob()` 里、只有未冻结才结算。`despawn_far_dist` 为 0（零包缺省）时 `_tick_despawn()` 第一句就返回，什么都不消失。未冻结的生物走的那条路逐字未变，既有用例直接调 `_tick_mob()` 的写法（`test_spawning_cap::test_despawn`、`test_spawning_ring::test_zero_pack`）照旧成立。

interface: 无变化

### 测试资产

`test_spawning_cap.gd` 新增 5 例，既有 5 例的断言一条没改。五例都走真实时钟（`Mc.clock.tick` → `_on_clock_tick`），不直接调 `_tick_mob()`，用助手 `_ticks(n)`（等到 `Mc.clock.tick_count` 前进 n）推进。`test_frozen_far_hostile_despawns_on_clock_tick`：在玩家近处放一只僵尸再传到 140 格外（超出模拟范围、也超出远距消失线），冻结后的头两刻内被移除，敌对类别计数从 1 回落到 0。`test_far_frozen_hostiles_do_not_hold_spawn_cap`：夜晚把敌对上限（rule `mob_cap`，70）用 140 格外的僵尸占满，真实时钟推进后 128 格外不再有敌对怪，近处重新刷出敌对怪。三条守卫（修复前后都通过）：80–128 格带内的冻结僵尸在闲置规则调到 20 刻、必中时 80 刻后仍在、闲置计数不累计，同一世界里 32 格外的未冻结僵尸按闲置规则消失；`despawns` 为假的敌对怪（`test:creeper`）冻结在 140 格外仍在、仍是冻结状态；`despawn_far_dist` 推成 0 时冻结在远处的僵尸仍在、仍是冻结状态。

布景注意点（夹具时序，不是产品缺陷）：`spawn_fixture.gd` 的规则覆盖要推在 `start_world` 之后——推在之前会被载包时装上的 vanilla 规则表盖掉（`despawn_far_dist` 读回 128，自然刷怪也关不住）。挂在 `Mc.events` 上的 lambda 若不引用 `self`，`off_all(self)` 摘不到它，所以用完显式 `off`，并且只捕获坐标快照、不捕获玩家节点。

## 增量模块说明（2026-12-18：末影龙每个存档只被击败一次——击败后不再重生，标志随存档走）

病因、做法与验证见 [decisions-log](../godot-reset/decisions-log.md) 同日「末影龙每个存档只被击败一次」一节。公开面零新增：没有新的公开成员、钩子、事件或 `rule` 键，改动是 `boss_runtime.gd` 的一个标志与三个内部方法、`mc_world.gd` 的两处调用与一行片段登记（`engine-api-v0.1.md` v0.1.28 行）；另加 1 个引擎内部存档片段 `mc:bosses`，不在公开名表内。

### `godot/mc_engine/internal/boss_runtime.gd`（已击败标志：切层不清、世界重置才清、随存档走）

职责：`process_tick` 每刻调 `_ensure_dragon`，此前只看「当前没有活龙」「在 `layer` 层」「进层刻数 ≥ `spawn_delay`」「入口列已载入」，龙一死下一刻就重新生成龙和 10 颗水晶。现在运行时多一个 `_dragon_defeated`：`_ensure_dragon` 见它为真直接返回；龙死亡（`_on_died`）时只在它还是假的那一刻置真、建出口门、记统计 `stat`，之后再死的龙不重复结算。标志的生命周期分三层：`clear()`（世界开始、切层、世界结束都会调）只丢掉活体句柄、冷却与进层刻数，不动标志——切层会调 `clear()`，玩家打死龙、离开末地再回来时标志必须还在；`reset()`（新增，`mc_world._begin` 与 `_end` 调）在 `clear()` 之上把标志清零，新世界从「未击败」开始；`snapshot()` / `restore()`（新增）是存档片段 `mc:bosses` 的两端，数据是 `{"dragon_defeated": bool}`，`restore` 只认布尔值，旧档没有这个片段时不会被调用、标志保持假。

interface: 无变化

### `godot/mc_engine/public/mc_world.gd`（两处调用与一行登记）

`_begin` 与 `_end` 里对 Boss 运行时的调用从 `clear()` 改成 `reset()`，`switch_layer` 里的仍是 `clear()`；`_register_weather_fragment` 多登记一行 `Mc.save.register_fragment(&"mc:bosses", _bosses.snapshot, _bosses.restore)`，与天气、游戏规则、进度统计等引擎片段同一处、同一时机（世界开始前）。`Mc.save.load` 先调 `Mc.world._begin`（标志清零）再回调各片段的 `on_load`（标志恢复），顺序天然成立。

### 测试资产

`test_boss_fight_live.gd` 新增 3 例，既有 10 例的断言一条没改。`test_dragon_defeat_is_final_across_ticks_layer_switch_and_save_load`（真实开局：seed 5、视距 2，切到末地等龙与水晶落位后击杀）：推进「`spawn_delay` + 60」刻后龙数为 0、场上没有龙、水晶数不超过击杀时；离开末地再回来再推进同样的刻数，龙数仍为 0；存档后 `meta.json` 的片段 `mc:bosses` 里 `dragon_defeated` 为真；读档回末地再推进同样的刻数，龙数仍为 0、水晶没有被补满、击龙统计始终是 1。`test_undefeated_dragon_still_spawns_after_save_load`（回归，修复前后都通过）：还没进过末地就存档、读档，再切到末地，龙照常生成、水晶照常落位、没有击龙统计。`test_dragon_defeat_settles_once_and_flag_round_trips_through_save_fragment`（手动世界、手动推刻）：首次击杀后出口基岩 10、末地门 8、龙蛋 1、统计 1；手动再放一条龙杀掉，四样都不再增加；`switch_layer` 之后标志仍为真，`Mc.world._end()` 之后为假，`Mc.save.load` 之后又为真。

布景注意点（夹具时序，不是产品缺陷）：真实开局里把玩家的 `process_mode` 关掉，免得龙在俯冲阶段把站桩的玩家打死；等龙与水晶落位沿用既有的 `_wait_until`。

---

归档文件数：122（+6 增量记录；音频增量 4 条、群系视觉 / 天气 / 选中框增量 11 条、结构模板增量 8 条见上三节）。生成脚本：`tools/r304/_r304_archive_headers.js`。

## 增量模块说明（2026-12-18：活塞移动走 `moved` 原因——结算通知、方块数据归属与粘性活塞短脉冲）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「活塞移动：被推入相邻区块的方块随存档保留」一节。公开面零新增：没有新的公开成员、事件或钩子（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56）；`McWorld.edit()` 的 `cause` 取值集合多一个 `moved`，API 侧见 [engine-api](engine-api-v0.1.md) v0.1.29 行。新增 1 个 `rule` 键 `piston_move_ticks`（vanilla 2，零包 0）。

### `godot/mc_engine/public/mc_world.gd`（结算：方块数据的擦除按格子看最终状态）

职责：`_flush_edits` 擦方块数据的规则从「逐笔看新旧方块是否不同」改成「同一批里每格只判一次、看这一格结算后的最终状态」：最终是空气就擦；否则最初的老方块与最终方块不同、并且这一批里没有 `moved` 写入落在这格，才擦。被活塞移动的方块带着数据落到新位置（`moved` 写入，紧接着写回数据），不会再被同一批里更早的那笔「收活塞头」（`pack`，活塞头变空气）擦掉。其余结算步骤不变：`moved` 与 `pack` 同路（发 `block_edited`、通知六邻、唤醒红石 / 传送门 / Boss / 酿造 / 流体），只是不走掉落、`block_broken`、耐久那三段（那三段仍只属于 player_break / entity / explosion）。`edit()` 本身没改：`generation` 之外的任何原因都会置 `modified` / `save_dirty`、标脏、入待结算队列；`generation` 从此只在生成期使用。

interface: 无变化（`_flush_edits` 内部）。

依赖: 不变。

可测性: headless GUT `tests/unit/test_piston_engine.gd`（`test_moved_blocks_emit_events_and_neighbor_updates_without_drops`、`test_pull_keeps_block_data_when_head_removal_settles_first`、`test_moved_block_crossing_section_marks_mesh_and_queues_light`、`test_push_into_next_chunk_marks_modified_and_survives_save_load`）。

禁止事项: 不给任何原因加「免通知」的分支——需要「不结算掉落但要通知」的语义时用 `moved`，不要再借用 `generation`；擦除规则只认最终状态与本批的 `moved` 落点，不按写入先后猜。

### `godot/mc_engine/internal/piston_engine.gd`（移动统一走 `moved`）

职责：`_execute` 里落位与腾空两种写入一律用 `moved`；源格的数据在腾空时当场清掉（数据跟着方块走）。删除了「延迟两拍把数据补写回去」的 `_rescue_later` / `_rescue`（它们存在只是因为旧结算会把回拉的数据擦掉），也删除了活塞头格上无人读取的 `head: true` 标记（统一走正常结算后，腾空那一笔本来就会把这一格的数据擦掉，留着只会让用例去断言一个不存在的约定）。`retract` 的 `short_pulse` 参数此前没有任何调用方传入，现在由红石运行期按 `piston_move_ticks` 判定后传入。

interface: 不变（`extend` / `retract` / `resolve_push` 签名未动）。

依赖: 不变。

可测性: `tests/unit/test_piston_engine.gd` 既有 11 例 + 新增 4 例；其中 4 处原先断言 `head` 标记的断言改为断言活塞头格无数据。

### `godot/mc_engine/internal/redstone_runtime.gd`（粘性活塞短脉冲）

职责：`_extend` 记下每根活塞伸出的那一刻（内存表 `_extend_tick`，`clear()` 与方块被移除时清）；`_retract` 时若「收回被求值的时刻减去伸出的时刻」不超过 `rule("piston_move_ticks")`，按短脉冲处理——粘性活塞收回但不回拉，方块留在前方（原版的吐块）。本引擎的唤醒固定晚一刻（拉杆的改态在刻末结算时才唤醒邻居、下一刻才求值），所以用「不超过」而不是「小于」：拉杆通电约一刻就断电时，收回落在伸出后第 1–2 刻，都算伸出过程中。零包下该键为 0，判定恒假，行为与此前相同。

interface: 内部 `_piston` / `_extend` / `_retract` 多一个 `now` 参数（无 class_name，不出现在公开面）。

可测性: `tests/unit/test_redstone_live.gd::test_sticky_piston_one_tick_pulse_leaves_block_in_front`（真实刻循环：伸出当刻断电则方块留在前方；同布景多带电几刻则回拉；收回后再通电，活塞头只伸进空出的那一格）。

### 测试资产

`test_piston_engine.gd` 11 → 15 例：新增跨区块推入加存读档往返、`moved` 事件与邻居更新、跨区段的网格脏标记与光照入队（调度器 / 流式器用测试替身）、回拉数据保留。该脚本从此读写共享存档目录的 23 号槽，已登记进 `test/mc-engine/godot-headless.test.js` 的 `SHARED_USER_DIR`。`test_redstone_live.gd` 14 → 17 例：新增短脉冲吐块、被推到悬空处的沙下落、真实刻循环上的回拉数据保留与 `moved` 事件。沙下落用例推两格（石头在前、沙在后），让沙不与活塞头相邻——只推一格时，放活塞头的那笔 `pack` 编辑会顺带通知到沙，暴露不出旧缺陷。

## 增量模块说明（2026-12-18：红石反应方——门 / 活板门 / 栅栏门受红石驱动、TNT 红石引爆、钩子 `redstone_activate`）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「红石反应方」一节。公开面：没有新的公开成员与事件（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56）；新增 1 个钩子 `redstone_activate` 与 2 个 `rule` 键 `redstone_reactors`（反应方表）、`redstone_nonconductors`（非导体表），API 侧见 [engine-api](engine-api-v0.1.md) v0.1.30 行。vanilla 落值：`redstone_reactors` 登记 `#minecraft:wooden_doors` / `#minecraft:wooden_trapdoors` / `#minecraft:fence_gates` → `open` 跟随带电与否，`minecraft:tnt` → 只问钩子；`redstone_nonconductors` 只登记 TNT。两个键的零包缺省都是空表。

### `godot/mc_engine/internal/redstone_engine.gd`（反应方表与非导体表）

职责：两张新规则表的读取与匹配收在这里——「一个方块在红石里算什么」的静态事实都归本文件，运行期只做调度。`reactor_spec(def)` 查反应方表 `redstone_reactors`：先按方块 id、再按 `#标签` 找，值不是字典的条目当作没有；`_nonconductor(def)` 查非导体表 `redstone_nonconductors`（方块 id 或 `#标签` 的数组）。`_solid_def`（实心导体的判定）多一条：非导体表里的方块即使满块、不透明也不是导体——不把相邻的强充能传给另一侧，运行期也不再把信号转给相邻的器件；它自己仍可被相邻电源或带电方块激活（`_charged` 里「相邻实心导体带电」那一段照旧会看到它旁边带电的方块）。

interface: 新增 static `reactor_spec(def) -> Dictionary`（无 `class_name`，不出现在公开面）；其余不变。

依赖: 不变（`rule_defaults`）。

可测性: headless GUT `tests/unit/test_redstone_live.gd`（`test_tnt_is_activated_but_does_not_conduct`、`test_nonconductor_table_stops_conduction_by_tag_and_by_id`）。

禁止事项: 反应方与导电是两件正交的事——不要把「登记了反应方就不导电」写进 `_solid_def`：原版音符盒导电，将来又走 `redstone_activate` 钩子，会被这条绑定挡住。不导电一律登记 `redstone_nonconductors`。

### `godot/mc_engine/internal/redstone_runtime.gd`（反应方求值）

职责：求值分派多一类「反应方」。`_classify` 在元件角色、活塞、容器、铁轨之后、实心导体之前查反应方表，命中的格子登记进相关格表（导体的转发会唤醒它）。`_reactor`：算这一格的强度（`weak_power_at`；上下两格或沿朝向两格的成对方块取两格里较大的那个），与内存表 `_react_power` 里上一次记下的强度比「带电 / 不带电」是否翻转。不翻转就什么都不做——`follow` 只在沿上写属性，带电期间被手动关上的门不会自己弹开。翻转才先调钩子 `redstone_activate(pos, state, power, prev)`，返回真即结束；否则按表处理：`follow` 把属性置为是否带电，`toggle` 只在上升沿把属性翻转，成对方块两格一起写（`pack` 原因）。沿的记忆按格子存，并记着当时的方块 id：同一格换成了别的方块，对它来说就是新的上升沿（带电的电源旁放上 TNT 会立刻被激活）；格子变成空气或不再是反应方时清掉，`clear()` 整表清。分类缓存的令牌从四张规则表增到六张（角色、活塞、容器、铁轨、反应方、非导体，任一张换了对象就整表重算），`_enabled()` 把反应方表也算进去。零包下反应方表是空表：没有方块被分类为反应方，钩子从不被调用。

interface: 内部 `_reactor`（无 `class_name`）；`clear()` 多清一张表。其余不变。

依赖: `internal/block_updates.gd` 的 static `twin_offset`（成对方块的另一格在哪，与玩家放置、拆半边同一口径）。

可测性: `tests/unit/test_redstone_live.gd` 新增的反应方用例（见下「测试资产」）。

禁止事项: 不要在沿之外写属性（带电期间每刻去改，手动关上的门会被弹开）；不要把沿的记忆存成不带方块 id 的裸强度（同一格换方块后会漏掉一次上升沿）；不要把「哪些方块要跟踪」另立一张引擎内的名单——登记表就是 `redstone_reactors`。

### `godot/packs/vanilla/m3_behaviors.gd` · `vanilla_pack.gd`（TNT 点燃收成一段、栅栏门右键）

职责：TNT 的点燃抽成 `_prime_tnt(pos)`：以 `pack` 原因把方块换成空气，成功后生成带引信的 TNT 实体（引信读 `rule("tnt_fuse_ticks")`，载荷带 `block_id`）。打火石那条分支与新的钩子处理函数 `on_redstone_activate(pos, state, power, prev_power, prev)` 都调它；后者先链回前一个赢家，只对上升沿上的 TNT 返回真。换空气那一笔被拒（例如 `can_edit` 不放行）时不再生成实体，打火石那条分支也不扣耐久。`on_use_block` 里翻转 `open` 的分支从活板门扩大到栅栏门。`vanilla_pack.gd` 的 `_setup` 注册 `redstone_activate`（链回前赢家），句柄 `_m3_activate_handle` 随 `_teardown` 撤回。

interface: 无变化（包内脚本的 static 函数；对外只有钩子 `redstone_activate`，见 engine-api §3.11）。

可测性: `test_redstone_live.gd::test_lever_primes_tnt_then_fuse_counts_down_to_explosion`、`test_fence_gate_toggles_by_hand`；打火石路径的既有用例 `test_vanilla_m3_sandbox.gd::test_flint_ignites_tnt_explodes`。

禁止事项: 不在包里另写一份点燃代码——红石与打火石共用 `_prime_tnt`；不在引擎里写死 TNT 的 id（引擎只认反应方表）。

### 测试资产

`test_redstone_live.gd` 17 → 29 例，新增 12 例全部走真实刻循环（`Mc.clock._tick()` 推进，不直调引擎函数）：

- `test_lever_through_wire_opens_and_closes_door_trapdoor_and_gate`：拉杆 → 红石线 → 门（上下两格）、活板门、栅栏门一起开，断电一起关。
- `test_facing_and_half_matrix_opens_and_closes_each_kind`：20 个布景——门 8（四个朝向 × 供电落在下半格或上半格）、活板门 8（四个朝向 × `half` 在上或在下）、栅栏门 4（四个朝向）；红石块放上即开、拆掉即关。
- `test_repeater_delay_holds_door_open_then_lets_it_close`：拉杆 → 档位 4 的中继器 → 门；断电后中继器保持输出 8 刻，门跟着多开 8 刻，中继器翻转后最迟下一刻关上（实测第 9 刻翻转、第 10 刻关门）。
- `test_door_closed_by_hand_while_powered_stays_closed_until_repowered`：带电时手动关门，门保持关着；断电再通电才重开。
- `test_fence_gate_toggles_by_hand`：栅栏门右键开、再右键关。
- `test_lever_primes_tnt_then_fuse_counts_down_to_explosion`：拉杆 → TNT 变成带引信的实体，引信 4 刻（规则覆写），倒计时结束发一次 `explosion` 事件、炸掉 2 格外的石头、9 格外的石头幸存。
- `test_redstone_activate_hook_is_asked_first_and_true_means_handled`：钩子收到的四个实参（位置、状态、强度 15 / 0、上一次强度 0 / 15）；返回假时查表改属性，返回真时引擎不动方块。
- `test_reactors_stay_silent_unregistered_and_table_applies_when_hook_declines`：反应方表为空时活板门与 TNT 都不动；登记后钩子不处理，`follow` 照表写属性，只登记给钩子的方块保持原样。
- `test_toggle_mode_flips_only_on_rising_edge`：`toggle` 只在上升沿翻转。
- `test_reactor_edge_memory_is_per_block_kind`：带电的 TNT 被换成活板门，活板门按新的上升沿打开。
- `test_tnt_is_activated_but_does_not_conduct`：TNT 自身被激活、隔壁不带电。
- `test_nonconductor_table_stops_conduction_by_tag_and_by_id`：非导体表按标签、按 id 两种写法都让石块停止导电，表撤回后恢复。

`test_t4_trial_pack.gd` 13 → 14 例：`test_all_hook_signatures` 多登记 `redstone_activate` 并断言四个实参的类型；新增 `test_redstone_activate_hook_fires_on_real_power_edge`（载入 vanilla，用链回的记录钩子包住 vanilla 的处理函数：拉杆给 TNT 供电，钩子恰被调一次，四个实参与 engine-api §3.11 一致）。`test_t3_zero_pack.gd` 的零包缺省表多 `redstone_reactors` / `redstone_nonconductors` 两个空表。

## 增量模块说明（2026-12-18：红石计时随存档走、更新队列不丢弃、被编辑的那一格自查）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「红石计时与更新队列」一节。公开面：没有新的公开成员与事件（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56），没有新的钩子与 `rule` 键，存档格式号（2）与各片段版本不变。变了三处既有口径，API 侧见 [engine-api](engine-api-v0.1.md) v0.1.31 行：方块数据里 `mc:` 开头的键是引擎保留键（现在只有 `mc:tick`）；`neighbor_update` 钩子在「落位的方块与原先不同种」时也发给被编辑的那一格自己；`neighbor_update_limit` 与 `redstone_updates_per_tick` 都是每刻预算，超出的留到下一刻。时钟的计划刻与流体的排程没有并进来（仍只在内存里），理由见同一节日志。

### `godot/mc_engine/internal/redstone_runtime.gd`（计时落方块数据；脏队列与活动件不设上限）

职责：计时器从内存字典改成该格方块数据里的保留键 `mc:tick`（`[{at, kind, on}]`，`at` 是 `Mc.clock.tick_count` 的绝对刻）。它是唯一的一份：起计时、取消计时、到点触发都对着这一格的方块数据字典读写（`_arm` / `_cancel` / `_has_timer` 因此多带一个 `data` 实参，用的是求值开头已经取到的那份拷贝，不多读一次）。运行期只留一张索引 `_due`（格子 → 该格最早的到点刻）：每刻查索引，到点才去读那一格的方块数据、拆出到点的条目再触发。三条让索引与方块数据保持一致的规则：每次写计时都顺手重记索引；求值一格时按它当前的方块数据重记（带着计时的数据落到新格子——活塞搬方块、包整格写数据——被唤醒后就被索引到）；格子变成空气时抹掉索引。

脏格队列去掉了 1000 的容量上限（原来满了就丢新唤醒），唤醒一条不丢；每刻结算 `redstone_updates_per_tick` 个，其余顺延。结算循环从「逐个出队」改成「游标 + 整段切除」，语义不变——求值过程中新追加的唤醒，预算还够时当刻继续结算。

活动件去掉了每刻 64 格的固定切片：压力板、漏斗、铁轨每刻全部走一遍，数量多了不降频。漏斗多一步省力的前置判断：冷却期内（方块数据 `next_tick` 晚于当前刻）直接跳过，不进 `tick_hopper`（它每个空闲刻都会做一次实体查询）。

所在列未加载的格子被唤醒时求值直接返回，不再当成空气处理：原来会把这一格从活动表、侦测器签名表、沿记忆里抹掉，面对它的侦测器还会因为「签名变成 0」误发一次脉冲。到点的计时遇到所在列未加载时也留着不消耗（读档后的加载阶段列还没就绪，这时吃掉计时，侦测器又会卡在已输出）。

interface: 新增实例方法 `restore_ticks(block_data)`（`McWorld` 在读档片段与切层后调，按整张方块数据重建索引）；`clear()` 多清一张索引表；`timer_count()` 的口径从「计时条数」变成「有待触发计时的格子数」（每格至多一条）。`_arm` / `_cancel` / `_has_timer` 的签名变了，只在文件内部使用。

依赖: `internal/automation_rails.gd` 的 static `hopper_cooling`（漏斗冷却判定的唯一出处）。

可测性: headless GUT `tests/unit/test_redstone_live.gd`，见下「测试资产」。

禁止事项: 不要另开一份内存计时表与 `mc:tick` 并存——两份就要对账；索引只是索引，写计时一律走 `_write_ticks`。不要给脏队列或活动件再加固定上限：超预算的正确做法是顺延，丢唤醒和降频都会让电路悄悄出错。到点的计时不要在列未加载时消耗。

### `godot/mc_engine/internal/block_updates.gd`（超限补发、被编辑的那一格自查）

职责: 每笔结算的编辑入队七条记录——被编辑的那一格自己（只在落位的方块与原先不同种时）加六邻，自己那条排在最前。`enqueue_neighbors` 多一个 `include_self` 实参；入队动作抽成 `_push`：先在 `_queued` 里登记来源（已经排着的同一对「格子 + 来源」不重复入队），队列未满进 `_queue`，满了进 `_deferred`。`process_tick` 每刻的派发总量不超过 `neighbor_update_limit`：先派发 `_queue` 里新入队的，剩余的名额从 `_deferred` 按先到先发取——新入队的永远排在积压前面，积压在没有新记录的那些刻里以整份上限排空。新增 `clear()`，世界开始、结束、切层与性能工具统一调它，不再从外面直接清 `_queue` / `_queued`。

interface: `enqueue_neighbors(pos, from_state, limit, include_self)` · `process_tick()` · `clear()`。

禁止事项: 不要在队列满时丢弃或只登记来源不补发——TNT 一批炸掉约 170 格以上时，后半批周围的火把、花草、沙就收不到更新。也不要让积压排在新记录前面：大批量填充之后积压要排几十刻，玩家此刻拆掉的那一格要等积压排完才得到通知。

### `godot/mc_engine/public/mc_world.gd`（结算与恢复的接线）

职责: `_flush_edits` 逐格判「落位的方块与原先是否同种」（同一批里每格只判一次，用的是结算后的最终状态），把结果作为 `include_self` 传给邻居更新入队；方块数据的擦除规则用的也是这个判断，没有改。`_block_data_load`（片段 `mc:block_data` 的读档回调）结尾与 `switch_layer` 换好方块数据之后各调一次 `_redstone.restore_ticks`。三处直接清邻居队列的代码换成 `_block_updates.clear()`。

### `godot/mc_engine/internal/automation_rails.gd`（漏斗冷却判定）

职责: `tick_hopper` 里「冷却期内不动」那一句抽成 static `hopper_cooling(data, tick_n)`，红石刻循环在调用 `tick_hopper` 之前先用同一句判断跳过冷却期内的漏斗。`tick_hopper` 的行为没有变。

### 测试资产

`test_redstone_live.gd` 29 → 41 例，新增 12 例全部走真实刻循环；存读档的 7 例读写共享存档目录的 24 号槽（该脚本此前已登记 `SHARED_USER_DIR`）：

- `test_torch_timer_resumes_after_save_and_load` / `test_repeater_timer_resumes_after_save_and_load` / `test_button_timer_resumes_after_save_and_load`：计时中存档 → 结束世界 → 读档 → 剩余刻数不变，按时到点（火把剩 2 刻、档位 4 的中继器剩 8 刻、按钮剩 19 刻），到点后条目清掉。火把那条摆在 6 列世界的最后一列，读档后只重新扫描第 1 列：计时不靠重扫也按时到点。
- `test_observer_mid_pulse_finishes_after_save_and_load`：脉冲中存档，读档后 2 刻按时归零，之后不再停在已输出；`test_observer_pending_pulse_fires_on_time_after_save_and_load`：已侦测、延迟未到时存档，读档后第 2 刻按时输出。
- `test_pending_timer_waits_for_its_column_to_load`：读档后列未就绪的 4 刻里越过到点刻，计时留在方块数据里，列就绪后的第一刻补上。
- `test_pending_timer_survives_layer_switch`：切到下界再切回，计时还在、按时到点（重扫每刻 2 列，第 2 刻时还没排到火把所在的第 6 列）。
- `test_save_without_pending_ticks_loads_and_converges_by_rescan`：把写盘 meta 里的 `mc:tick` 抹掉（旧引擎的写法），存档照常读出，没有挂起的计时，重扫后按新延迟收敛；格式号仍是 2、片段版本仍是 1。
- `test_timer_follows_block_data_to_a_new_cell`：带着计时的方块数据落到另一格，唤醒后被索引，按原到点刻触发。
- `test_dirty_queue_keeps_every_wake_beyond_old_cap`：一次唤醒 1200 格，一条不丢，每刻按 `redstone_updates_per_tick` 结算并登记，溢出结转。
- `test_many_hoppers_run_at_full_speed_every_tick`：150 个漏斗各对准一个箱子，第 1 刻各推 1 件，之后每 8 刻各推一件，冷却期内不提前。
- `test_many_pressure_plates_respond_in_the_same_tick`：150 块压力板上同时出现实体（静态 `McEntity`），一刻内全部按下。

`test_block_updates.gd` 4 → 6 例：`test_sand_placed_in_air_falls_on_next_tick`（运行期在空中放沙，下一刻变成下落实体）、`test_big_batch_break_notifies_every_detached_torch`（192 根互不相邻的火把在同一刻失去支撑，更新的条数超过 `neighbor_update_limit`，8 刻内全部脱落）。

`test_random_tick_neighbors.gd` 8 → 10 例，两条既有用例按新口径改写：`test_neighbor_update_hook_after_edit`（6 → 7 次回调，多的一次给被编辑的那一格自己）、`test_neighbor_update_limit_defers_rest_to_next_ticks`（原 `test_neighbor_update_limit_caps_dispatch`：上限 3 不再意味着丢弃，7 条分 3 刻派完、每刻至多 3 条、不重复）；新增 `test_same_block_edit_notifies_neighbors_only`（同种方块只改状态时不通知自己）与 `test_fresh_updates_go_before_the_backlog`（上限 3：第一批的 7 条还剩 4 条在积压里时，第二批 7 条新入队——第二批先派发，积压排在它后面；手工 `_tick()` 推进，不受真实时钟对齐影响）。

`test_farming_placement.gd` 改 2 例的期望值算法，断言强度不变：`test_realtime_random_tick_grows_crops` 与 `test_realtime_random_tick_dries_farmland` 原来按「等了 6 刻」写死 18 次采样，而 `_ticks()` 在循环退出后还要等一帧，重负载下这一帧里会再走 1–2 刻，实测因此多出 3–6 次；改成按「实际经过的刻数 × 每刻采样数」算期望（另断言至少走了 6 刻）。这两条此前就会偶发，本次让大批量填充后的几十刻变重，把它放大了。

## 增量模块说明（2026-12-18：红石线形状与斜坡连接、火把烧毁、准连通性、红石矿石受触碰点亮）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「红石电学语义对齐原版」一节。公开面：没有新的公开成员与事件（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56；T8 基线不动），没有新的钩子；新增 5 个 `rule` 键 `redstone_wire_connect`、`redstone_qc`、`redstone_torch_burnout`、`redstone_touch_lit`、`redstone_touch_lit_ticks`，`block_shapes` 的条目多一种分段写法，API 侧见 [engine-api](engine-api-v0.1.md) v0.1.32 行。vanilla 落值：连接表 `all_sides` = wire / block / lever / button / plate / torch / detector / signal，`axial` = repeater / comparator，`facing` = observer；`redstone_qc` = piston / dispenser / dropper；烧毁窗口 60 刻、8 次、160 刻后重试；受触碰点亮登记 `#minecraft:redstone_ores`，点亮 1365 刻后熄灭。五个键的零包缺省都是空表或 0：零包下线没有可连的角色、没有准连通性、火把不烧毁、没有受触碰点亮的方块。数值与口径的出处见 [facts/redstone-vanilla-1.21.4](facts/redstone-vanilla-1.21.4.md) 的 FG8、FG9、FP8、FP10、FT1–FT5、FT7、FT9、FT13、FT14、FO1、FO2。

### `godot/mc_engine/internal/redstone_engine.gd`（红石线的形状、连接与指向）

职责：形状的纯计算与按连接走电的静态求值都在这里，运行期只做调度。一个线角色算不算「带形状的线」，看它的定义有没有 `north / south / east / west` 四个属性（`_wire_has_shape`）；没有的线保持旧的六邻语义（测试包自己登记的线）。

- `wire_shape(pos)` 逐方向算 `side / up / none`：同高度那一格是连接表里的角色就 `side`（`all_sides` 的角色四边都连，`axial` 要在它的轴上，`facing` 要在它输出面的反方向；机关不在表里，线不连向机关）；否则本格上方不是导体、斜上方是线就 `up`；否则斜下方是线、且斜下方那根线的上方（也就是同高度的那一格）不是导体就 `side`；都不成立是 `none`。恰好一个连接时把对面也置 `side`（单一连接连成直线）；零连接时，显式存着四个 `none` 的点保持不动，否则给十字。
- `reshape_wire(pos)` 把算出的形状写回方块（只写有变化的方向，`pack` 原因），返回是否写了。`McWorld.edit` 当场改世界里的方块、结算留到刻末，所以调用之后立刻读到的就是新形状。
- 连接表的查询结果按方块 id 缓存（`_ck_cache`，表的实例换了就整表重算）。
- 取值表的第一位是缺省值、不进方块状态：vanilla 把 `side` 放在第一位，刚放下还没算形状的线读出来四边都是 `side`，也就是十字；右键切出的点显式存着四个 `none`。
- 按连接走电：`_wire_peers(pos, st)` 给出一根线的对端——`side` 连同高度那一格，那一格不是线就连斜下方那格；`up` 连斜上方那格。`_collect_network` 只收「对端也连回自己」的线，所以十字交叉的两条线互不导通。`propagate_wire` 从高处的线走向低处的线时，要求高处那根线坐在导体上。
- 指向：`_wire_feeds(st, wire_pos, target)`——线给它脚下那一格供电（任何形状都给），给 `side / up` 方向上的那一格供电，别的不给，线上方那一格也不给。`_base_power`、`_input_from`（中继器与比较器的后输入）、`_side_input`（比较器的侧输入）都先问它。`_side_input` 只认线、中继器、比较器与红石块。
- 准连通性：`qc_powered(pos, role)`，角色在 `redstone_qc` 里时返回上方那一格是否带电。
- 受触碰点亮：`touch_lit_block(def)`，方块带 `lit` 属性，且 id 或它的 `#标签` 在 `redstone_touch_lit` 里。

interface: 新增 static `wire_shape`、`reshape_wire`、`wire_points_to`、`qc_powered`、`touch_lit_block`（都没有 `class_name`，不出现在公开面；`wire_points_to` 目前只有测试在调）。`_input_from` 与 `_rear_signal` 多一个 `reader` 实参，只有文件内部使用。

依赖: 不变（`rule_defaults`、`world_topology`）。

可测性: headless GUT `tests/unit/test_redstone_engine.gd`，形状、连接、指向、准连通性的静态用例见「测试资产」。

禁止事项: 不要在引擎里写死哪些方块可连，那是 `redstone_wire_connect` 的值。不要让线给线上方那一格供电（原版如此，压在带电线上的灯不亮）。比较器的侧输入不要放开给拉杆、火把这类电源。

### `godot/mc_engine/internal/redstone_runtime.gd`（形状重算、准连通性、火把烧毁、中继器锁定、受触碰点亮）

职责（形状）：重算有三条触发，最后都落到 `reshape_wire`。① 结算时 `on_edit`：落位的是新放的线（方块种类变了）就当场算形状，放下的那一刻读到的就是对的，不会先闪一下十字；同种方块只改状态（右键切点、功率变化）不重算，点才留得住。② 每刻开头 `_recompute_shapes`：上一刻有编辑的格子与被清空的格子各排一个锚点，把每个锚点周围 14 格（自己、脚下、四邻各自的同层、下、上）里的线重算一遍，锚点之间重复的格子只查一次——斜上方的线放上或拆掉、低处线的上方放了导体，都从这里传到低处那根线。③ 求值 `_wire` 时先对整个网络逐格重算，然后才传播功率。

职责（唤醒）：唤醒多带一个「这次是因为方块更新」的标记。`block_updates` 派发邻居更新时调 `wake_updated`（就是 `wake` 再记一笔 `_updated`），求值时把标记取走交给火把。

职责（准连通性，立即型）：`_piston` 与 `_container` 算「带电」时并入 `qc_powered`。元件类（线、火把、中继器、比较器、灯、按钮、压力板、侦测器）每次求值之后 `_fan_out`，线网络里功率变了的每一格也 `_fan_out`：对曼哈顿距离两格以内的活塞、发射器、投掷器补一次唤醒，上方那一格的电源翻转时两格外的活塞当刻就能重算。唤醒只是让它重算一遍，结果仍由「上方那一格带不带电」决定。更新型（要等到方块更新才动作的 BUD）不做。

职责（火把烧毁）：每次由亮变灭把时刻记进内存表 `_torch_offs`；窗口 `window_ticks` 内的次数达到 `turnoffs` 就是烧毁，排一条 `torch_restart` 计时（方块数据的保留键 `mc:tick`，随存档走）。`_torch_blocked` 的三条：窗口内次数仍达标，忽略一切改态；窗口已过但还挂着 `torch_restart`，仍然忽略，除非这次唤醒来自方块更新——那就取消重试、清掉计数、按当前输入重算；`torch_restart` 到点时清掉计数再重算，附着块不带电才重亮。熄灭计数只在内存，读档后窗口当作已经过去，靠重试计时挡住。

职责（中继器）：被侧向锁定时不再取消挂起的计时；到点时仍被锁定就忽略这一次（`_repeater_apply` 开头返回），解锁之后按输入重排。计时条目带上「到点要变成亮还是灭」（`_entry_on`）：到点点亮时输入已经回落，仍然点亮，并在一个延迟之后再排一次熄灭——短正脉冲被拉长到中继器的延迟，不再被吞掉。

职责（受触碰点亮）：`touch_lit(pos, state)`（static，`McPlayer` 调）对登记的方块排一笔 `lit = true`。分类多一类 `touch`：求值时亮着又没有熄灭计时，就排 `touch_unlit`（`redstone_touch_lit_ticks` 刻）；已经不亮了却还挂着计时就取消。`_tick_touch` 每刻看站在地上的实体与玩家，脚下那一格（或自己所在的那一格）是 `touch` 类、并且与上一次记下的不是同一格时才点亮——站着不动不会反复点亮；投射物（`physics_kind = ballistic`）跳过。`scan_column` 只把亮着的 `touch` 格当成要跟踪的格子。`_enabled()` 把 `redstone_touch_lit` 也算进去，分类缓存的令牌多两张表（准连通性角色、受触碰表）。

interface: 新增实例方法 `on_edit(pos, old_st, new_st)`、`wake_updated(pos)` 与 static `touch_lit(pos, state)`（都没有 `class_name`）。`_repeater_apply`、`_torch_apply`、`_fire` 多带 `now` 与目标态，只在文件内部使用。`clear()` 多清四张表（形状锚点、更新标记、熄灭计数、踩格记录）。

依赖: `internal/block_updates.gd` 在派发邻居更新处调 `wake_updated`；`public/mc_world.gd` 在结算处调 `on_edit`；`public/mc_player.gd` 在使用与开始挖方块两处调 `touch_lit`。

可测性: `tests/unit/test_redstone_live.gd`，见「测试资产」。

禁止事项: 形状重算只唤醒线自己——不要在重算时顺手唤醒邻居，功率变了的格子才唤醒四周（事实表 FT4）。不要在锁定时取消中继器的计时。熄灭计数只在内存里留一份，随存档走的只有重试计时。烧毁的火把在没有方块更新、重试也没到点时必须保持熄灭，哪怕被带动着重算。

### `godot/mc_engine/internal/block_shapes.gd` · `custom_mesher.gd`（`block_shapes` 的分段写法）

职责：`block_shapes` 的条目可以写成 `{boxes, parts}`。`boxes_for` 遇到字典条目取它的 `boxes`，碰撞与射线不变。新增 `parts_for(state)`：按顺序挑出 `when` 成立的段，`cond_match` 是条件语法——`{属性: 值}`、`{属性: [值…]}`、`any: [条件…]`、`all: [条件…]`、`not: 条件`，可以嵌套；`has_parts(def)` 给别的模块问「这个方块有没有段」。`custom_mesher._emit_boxes` 先看有没有成立的段：有就走 `_emit_parts`，每段出一个盒子——某一维厚度为 0 的平段只出两个大面，竖直的段只出两侧面；`box` 不足 6 个数的段被跳过。贴图槽取图集映射里的 `tex`（状态贴图 `states` 可以按功率覆盖它），`uv` 是贴图内的子矩形 `[u0, v0, u1, v1]`，`rot` 取 90 / 180 / 270，是贴图平面内的旋转。不剔邻面、不产生 AO；光照与普通自定义盒体同一套取法（平的大面取外侧那一格的光）。

interface: `block_shapes` 新增 static `has_parts(def)`、`parts_for(state)`、`cond_match(cond, state)`（无 `class_name`）。`custom_mesher` 的新函数都是私有 static。

依赖: 不变。

可测性: `tests/unit/test_nonfull_geometry.gd::test_wire_parts_follow_shape_and_power`、`test_shape_parts_condition_grammar`。

禁止事项: 不要给线的 1296 个状态各烘一份几何——状态数进了区段调色板会撞上 256 态的上限（清单 E13）；分段只存属性，几何在网格化时现拼。

### 接线（`internal/block_updates.gd` · `public/mc_world.gd` · `public/mc_player.gd`）

`internal/block_updates.gd`：`process_tick` 派发邻居更新时把 `wake` 换成 `wake_updated`。`public/mc_world.gd`：`_flush_edits` 在 `wake` 之后多调一行 `_redstone.on_edit(e.pos, e.old, e.new)`。`public/mc_player.gd`：`_try_use` 在容器开屏之后、床 / 传送门点火 / `use_block` 钩子之前，对瞄准的方块调 `touch_lit`（潜行时不调）；`_gameplay_tick` 里对方块挥动手臂（开始挖）时也调。

### `godot/packs/vanilla/`（包侧）与 `godot/tools/`（烘焙）

`m6_redstone.gd` 的 `on_use_block` 多一条：红石线的四边全是 `none`（点）或全是 `side`（十字）时右键切换成另一种，其它形状不消费。`rules/rules.json` 新增 5 个键与各自的 `_source_*` 出处，`block_shapes.wire` 改成分段写法：薄板碰撞盒不变，9 段几何——点、4 条平臂（离地 0.25/16 的面片）、4 条上爬臂（贴着格子内侧、竖直的面片）；平臂只取半张线贴图（北、西两臂取上半，南、东两臂取下半），上爬臂用整张。`blocks/vanilla_blocks.json`：`redstone_wire` 加四向属性（取值表 `side / none / up`），`redstone_ore` 加 `lit` 属性并把 `light_emission_lit` 设成 9。图集里线的贴图从 16 槽换成 48 槽（点、两种线形各 16 级功率），总数 437 → 469。

`tools/bake-vanilla-blocks.mjs`：`PROPERTIES` 加上述两组，`BLOCK_OVERRIDES` 给红石矿石 `light_emission_lit: 9`。`tools/bake-block-atlas.mjs`：`wireCells` 从只烘点改成烘点与两种线形，`STATE_FACES` 的线按功率带 `dot / line0 / line1` 三个段贴图槽（槽位名白名单只对 `redstone_wire` 放开这三个）。`tools/t3_numbers.json` 给 `custom_mesher.gd` 登记贴图旋转角 90 / 180 / 270 三个结构常量。重跑方块烘焙会整表重写 `bake-manifest.json`，语言、声音、结构三个烘焙工具登记的 5 条指纹要跟着补回去（烘焙顺序见 [audio-system](audio-system.md)）。

### 测试资产

`test_redstone_live.gd` 41 → 60 例，新增 19 例全部走真实刻循环：

- `test_wire_lines_crossing_over_a_block_do_not_conduct`：两条线在一格石块上下交叉，互不导通。
- `test_wire_climbs_one_block_slope_and_conductor_above_cuts_it`：电沿斜坡爬上一格；低处线上方放石块后连接被切断，换成玻璃恢复。
- `test_wire_power_goes_down_only_from_a_conductive_support`：坐在玻璃上的线不把电向下传，支撑换成石块后可以。
- `test_wire_right_click_toggles_cross_and_dot_powers_only_below`：右键在十字与点之间切换；点只给脚下的方块供电。
- `test_wire_powers_only_what_it_points_at_or_sits_on`：线只点亮它指向的灯与被它盖住的灯；旁边有一组四周没有任何带电方块的布景——脚下压着灯的线把灯点亮，顶上压着灯的线不点亮灯。
- `test_fast_torch_oscillator_burns_out_then_recovers_and_burns_again`：快速振荡器 100 刻内烧毁，熄灭约 160 刻后重亮，再振荡约 8 次又烧毁。
- `test_torch_in_a_slow_circuit_never_burns_out`：慢电路里的火把不烧毁。
- `test_torch_burnout_state_survives_save_and_load`：烧毁中存档、读档，火把仍熄灭，重亮计时的到点刻原样恢复，到点重亮。
- `test_burned_out_torch_relights_on_a_block_update_once_the_window_has_passed`：窗口内的方块更新不重亮；窗口过后被带动着重算也不重亮、重试计时还在；窗口过后的方块更新重亮。
- `test_piston_dispenser_and_dropper_answer_quasi_connectivity`：活塞、发射器、投掷器在上方两格的拉杆拉开时动作。
- `test_repeater_locked_mid_delay_keeps_pending_tick_and_fires_on_time_after_unlock`、`test_repeater_tick_falling_inside_lock_is_ignored_then_rescheduled_on_unlock`、`test_repeater_lengthens_a_pulse_shorter_than_its_delay`：中继器锁定的三种时序与短脉冲拉长。
- `test_comparator_side_input_comes_only_from_transmission_or_redstone_block`：比较器侧输入只认线、中继器、比较器与红石块。
- `test_observer_waits_two_ticks_then_pulses_for_two_ticks`：侦测器延迟 2 刻、脉冲 2 刻，按刻断言。
- `test_vanilla_redstone_rule_values_match_java_1_21_4`：规则表里的红石数值与事实表逐项比对。
- `test_redstone_ore_lights_when_touched_then_fades_and_observer_sees_it`：红石矿石被踩上、被使用、被挥臂时点亮，到时熄灭，面向它的侦测器各发一次脉冲；站着不动不重复点亮。
- `test_wire_takes_its_shape_the_moment_it_is_placed`：先等夹具留下的更新处理完，放下的那一刻读到的还是十字，编辑结算后形状已经算好。
- `test_wire_shape_follows_a_diagonal_neighbour_placed_or_removed`：斜上方（坐在玻璃上）的线放上、拆掉，低处线的上爬臂跟着出现、消失。

`test_redstone_engine.gd` 6 → 13 例：形状的静态用例（十字、点、直线、拐角、沿轴、单面、上爬、切断）、网络只沿连接走、只给脚下与指向的格供电、准连通性、容器满度公式的事实表例子、没有四向属性的线保持旧语义、零包静默。`test_nonfull_geometry.gd` 18 → 20 例：线段的几何随形状与功率变化、条件语法。`test_t3_zero_pack.gd` 的零包缺省表多 5 个键。node 侧新增 `test/mc-engine/vanilla-atlas.test.js` 3 例（48 槽不重叠且对齐网格、方块定义、`block_shapes.wire` 的 9 段），已登记进 `test:fast` 与 `test:ci`。

## 增量模块说明（2026-12-19：漏斗 / 发射器 / 投掷器数据驱动——容器路由表与发射器行为表）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「漏斗 / 发射器 / 投掷器数据驱动」一节。公开面：没有新的公开成员与事件（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56；T8 基线不动），没有新的钩子；新增 2 个 `rule` 键 `hopper_routing`（容器路由表）与 `dispenser_behaviors`（发射器行为表），API 侧见 [engine-api](engine-api-v0.1.md) v0.1.33 行。vanilla 落值：熔炉、高炉与烟熏炉的路由（顶面进原料格、侧面只进燃料格且只收燃料、下面的漏斗只抽产物格）；发射器行为表 8 行（箭、喷溅药水、空桶、打火石、水桶、岩浆桶、矿车、TNT）。两个键的零包缺省都是空表：零包下漏斗照旧通用转移，发射器只按投掷器方式弹出。口径出处见 [facts/redstone-vanilla-1.21.4](facts/redstone-vanilla-1.21.4.md) 的 FC1、FC2、FC8、FC11、FC12。

### `godot/mc_engine/internal/automation_rails.gd`（容器路由与发射器行为表）

职责：漏斗、发射器、投掷器、矿车铁轨的静态求值器，由 `redstone_runtime` 的刻循环驱动。文件里不再有任何原版 id——哪些容器按面与格位收放、哪些物品在发射器里有特殊行为，全在两张 `rule` 表里。

- 路由（`hopper_routing`）：`_route_for(pos)` 按容器的方块 id 或 `#标签` 找到条目。往里放走 `_insert`：条目有 `insert` 才查面（`_face_of`：推进方向朝下 = 容器的顶面 `top`，朝上 = 底面 `bottom`，水平 = 侧面 `side`）；面没列出来就不放；列出来的规格由 `_as_groups` 归一成「几组格位 + 可选的物品过滤」，`_place_routed` 按顺序试到第一组放得进的。`_items_allow` 认三种写法：物品 id、`#标签`（`Mc.items.in_tag`）、`@fuel`（`Mc.recipes.fuel_ticks` 大于 0）。`_place_in_slots` 先并进同物的格、再找空格，并受物品堆叠上限约束。往外抽走 `_extract_slots`：条目的 `extract` 给出可抽的格位，没有就任意格可抽。漏斗推、漏斗从上方容器抽、投掷器与没有登记行为的发射器往容器里转，都走这两个入口；没有条目的容器照旧 `add` 通用转移。
- 行为表（`dispenser_behaviors`）：`_run_behaviors` 按顺序找第一条 `match` 命中的行（物品 id 或 `#标签`），把它的 `actions`（或单个 `action`）依次交给 `_run_action`；动作成立就返回，不成立接着试下一个动作、下一行。七种动作各一个私有函数：`launch_projectile`、`place_block`、`prime_block`、`spawn_primed`、`spawn_entity`、`place_fluid`、`take_fluid`。表里的数值参数写的都是 rule 键名（`speed` / `damage` / `fuse`），由 `_Rule.value` 取值——键不在 `rule_defaults` 里会报错。未知的动作名 `push_warning` 后跳过这一行。
- 缺省：行为表没有接住（表里没有这件物品、动作都不成立）就走 `_transfer_or_throw`——面前有容器就按路由转进去，面取它面向的那一面（朝下顶的是容器的顶面，朝上是底面，水平是侧面），被拒收返回「未触发」且物品留在格里；没有容器就朝面向的方向弹出。投掷器不读行为表，直接走这一条。
- 漏斗的时序没有动：未充能且不在冷却中时，先推后抽（FC1、FC2），同一个周期里推与抽各至多 1 件；满漏斗先推走 1 件、腾出空位后再抽进 1 件。

interface: 不变——static `hopper_cooling`、`tick_hopper`、`fire_dispenser`、`step_minecart`；新增的函数都是私有 static。

依赖: `internal/rule_defaults.gd`（两张表）；公开面的 `Mc.world.get_container / edit / fluid_level`、`Mc.items.in_tag / get_def`、`Mc.recipes.fuel_ticks`、`Mc.blocks`、`Mc.entities.spawn`。

可测性: headless GUT `tests/unit/test_automation_rails.gd`（自带测试包，两张表由用例经 `rule` 钩子给）、`tests/unit/test_vanilla_m6_e2e.gd`（vanilla 的表与实体）、`tests/unit/test_redstone_live.gd`（真实刻循环），见「测试资产」；node 侧 `test/mc-engine/redstone-zero-content.test.js` 静态扫七个红石文件里的原版 id（含一条自证：字符串里的 id 必须被扫到、注释不算）。

禁止事项: 不要在这个文件里写原版 id，也不要为某一件物品加分支——新行为是在包的 `dispenser_behaviors` 里加一行；动作词表不够用时加一个通用动作，不要加只对一件物品成立的动作。行为表里的数值参数只写 rule 键名。不要改动「表里没有的物品」的缺省：派单口径是按投掷器方式丢出；发射器不往容器里转是清单 E16 的事，另做。`@fuel` 是「有燃料配方」，不是一张物品标签。

### `godot/packs/vanilla/`（包侧）

`rules/rules.json` 新增 `hopper_routing`（熔炉、高炉、烟熏炉各一条：`insert` 的 `top` = `[0]`、`side` = `{slots: [1], items: ["@fuel"]}`，`extract` = `[2]`）与 `dispenser_behaviors`（8 行，见上）及各自的 `_source_*` 出处。包里的脚本没有改。

### 测试资产

`test_automation_rails.gd` 6 → 22 例。原来那条按物品分支的发射器用例（`test_dispenser_arrow_flint_and_buckets`）拆成按动作的用例，两张表都由用例自己给：

- 漏斗时序三条：`test_hopper_pull_push_cooldown_and_lock`（既有，没有改）、`test_hopper_pushes_before_it_pulls_so_a_full_hopper_keeps_flowing`（五格都叠满的漏斗先推 1 件、腾出空位后同一周期再抽 1 件，周期末仍是满的）、`test_hopper_moves_one_item_through_per_cycle_after_the_first_pull`（第一个周期只抽 1 件，之后每个周期恰有 1 件从上箱转到下箱、漏斗存量不变，冷却内零传输）。
- 路由五条：`test_hopper_routing_sends_items_by_face_and_filter`（顶面进原料格；燃料格空着时侧面也不放燃料以外的物品；逐槽试到能放的那一件；并进燃料格里已有的煤；燃料格叠到上限不再放；下方的漏斗只抽产物格）、`test_hopper_routing_rejects_unlisted_face_and_leaves_unrouted_containers_generic`（没登记的面不放；没有条目的容器照旧通用转移）、`test_hopper_routing_matches_blocks_by_tag_and_tries_groups_in_order`（`#标签` 作键；没有登记的面不放；几组格位按顺序试；只抽 `extract` 列出的格，别的格不动）、`test_dropper_inserts_through_the_side_routing_and_stays_when_rejected`（投掷器按侧面路由转进熔炉类容器；不是燃料的物品与燃料格叠满这两种拒收都不触发，物品留下、也不弹出）、`test_dropper_inserts_through_the_face_it_points_at`（上方的投掷器朝下按容器的顶面收——燃料也从顶面落进原料格；下方的投掷器朝上顶的是没有登记的底面，燃料与矿石都转不进去）。
- 发射器行为表八条，七种动作各有成立与不成立两种情形：`test_dispenser_behavior_table_launch_projectile`（速度、伤害区间、`rules`、`carry`）、`test_dispenser_behavior_table_place_block_wears_tool_and_needs_support`（没有支撑不放火并按投掷器方式丢出；扣耐久；耐久用完工具消失）、`test_dispenser_behavior_table_prime_block_then_place_block`（面前是可引爆的方块就点燃，否则同一行的下一个动作放火）、`test_dispenser_behavior_table_spawn_primed`、`test_dispenser_behavior_table_place_fluid`（留下空容器；面前不是空气则丢出）、`test_dispenser_behavior_table_take_fluid`（流体源被收走、装满的容器放进空格；面前没有流体源或是流动的水则丢出）、`test_dispenser_behavior_table_spawn_entity_needs_tag`（面前是带标签的方块才生成）。
- 表的语义两条：`test_dispenser_first_matching_row_wins_and_unknown_action_is_skipped`（未知动作名跳过、下一条匹配的行生效、命中之后不再往下执行）、`test_dispenser_without_registered_behavior_acts_like_a_dropper`（表里没有的物品与空表都按投掷器方式处理）。
- `test_dropper_ignores_the_behavior_table`：表里登记了引爆与发射的物品，投掷器照常把它们弹出。`test_zero_pack_silent` 补了零包下没有两张表时的行为（漏斗照常推、侧面也照常推、发射器弹出掉落物）。

`test_vanilla_m6_e2e.gd` 6 → 10 例，读 vanilla 自己的表与实体：`test_hopper_routes_into_vanilla_furnace_by_face`（燃料格空着时侧面也不放燃料以外的物品）、`test_vanilla_dispenser_primes_tnt_lights_fire_and_scoops_fluid`（TNT、打火石、空桶、喷溅药水）、`test_vanilla_dispenser_places_minecart_only_on_rails`、`test_vanilla_dispenser_and_hopper_tables_match_java_1_21_4`（两张表的结构逐项比对）。

`test_redstone_live.gd` 60 → 62 例，走真实刻循环：`test_dispenser_reads_the_behavior_table_on_a_rising_edge`（上升沿把 TNT 物品换成点燃的 TNT 实体，引信在走）、`test_hopper_feeds_a_furnace_by_face_on_real_ticks`（上面的漏斗把矿石送进原料格、侧面的漏斗把煤送进燃料格，土进不去）。

`test_t3_zero_pack.gd` 的零包缺省表多 2 个键。node 侧新增 `test/mc-engine/redstone-zero-content.test.js` 2 例，登记进 `test:fast` 与 `test:ci`。

## 增量模块说明（2026-12-20：铁轨形状 / 矿车变体）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「铁轨形状 / 矿车变体」一节。公开面：没有新的公开成员与事件（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56；T8 基线不动），没有新的钩子；新增 12 个 `rule` 键（§3.11 铁轨与矿车段：`powered_rail_chain`、`detector_rail_hold_ticks`、`redstone_minecarts`、`entity_containers`、`minecart_damage_scale`、`minecart_break_threshold`、`minecart_drag`、`furnace_minecart_fuel_ticks`、`furnace_minecart_fuel_max`、`furnace_minecart_speed`、`hopper_minecart_rate`、`tnt_minecart_fuse_ticks`），`block_shapes` 的分段多一种 `slope` 斜面段，API 侧见 [engine-api](engine-api-v0.1.md) v0.1.34 行。vanilla 落值：连锁 8 段、探测保持 20 刻、五种矿车的种类表、运输矿车 27 格开 chest 屏、漏斗矿车 5 格、伤害累计 10 与阈值 40、箱子 / 漏斗矿车的动量保留 `{keep: 0.98, per_level: 0.001}`、动力矿车 3600 刻燃料 / 上限 32767 / 每刻 0.2 格、漏斗矿车每刻 1 件、TNT 矿车引信 80 刻。所有键的零包缺省都是 0 或空表：零包下不连锁、探测轨不保持、轨道实体只当普通矿车、没有容器、伤害走血量、动力与漏斗矿车不工作、TNT 矿车点不燃。口径出处见 [facts/redstone-vanilla-1.21.4](facts/redstone-vanilla-1.21.4.md) 的 FR1、FR2、FR6–FR15。

### `godot/mc_engine/internal/rail_shapes.gd`（新）

职责：铁轨形状的纯函数表。`ends_of(shape)` / `ascent_of(shape)` / `is_curve(shape)` / `axis_of(shape)` 把形状名拆成两端与上行方向——形状名就是原版 blockstate 的名字，弯道没有单一轴向，`axis_of` 给零向量。`connections(pos, rail_at)` 问四个水平邻格：同层有轨记 `flat`，否则上一层有轨记 `up`，再否则下一层有轨记 `down`；不看邻格是不是实心方块（原版 `RailState.hasRail` 也只看这三层，贴着台阶铺轨才能成坡）。`desired_shape(pos, current, curves, rail_at)` 按原版 `RailState.place()` 的次序给出想要的形状：没有邻轨保持原状；两条轴都有邻轨时，普通轨成弯道（`curves = true`，弯道名取南、东在前的方向：有南取南否则取北，有东取东否则取西——两向拐角、三向、四向都由此得出，四向总是弯向南到东），充能 / 探测 / 激活轨保持当前形状的轴、没有单一轴向时按西、东、南、北取一个；剩下同一条轴上的一或两个邻轨决定直线或斜坡——某一端上一层有轨就朝那一端上行，两端都高时偏好西、东、南、北。`connected_cells(pos, shape)` 给形状连到的两格（斜坡的高端在上一层）；`climb_at(pos, cell, asc)` 给车在斜坡格内从 0 到 1 的高度比例。

interface: 全部 static，文件无 `class_name`。`rail_at` 是 Callable，由调用方注入「这一格是不是铁轨」的判法——运行期是 `redstone_runtime._rail_at`，用例里给 lambda。

依赖: 无（不读 `Mc.world`）。

可测性: `tests/unit/test_automation_rails.gd::test_rail_shape_names_and_geometry`、`test_rail_shape_follows_neighbors`（四种拐角、三向、四向、四个方向的斜坡、直线铁轨不成弯道、当前轴优先）。

禁止事项: 不要在这里读世界——形状规则是纯逻辑，世界查询由调用方注入，这样形状规则可以用 lambda 逐条核对。不要另造一套形状名。

### `godot/mc_engine/internal/automation_rails.gd`（铁轨积分与矿车种类）

职责：`step_minecart(pos, vel, kind, shape, powered, opts = {})` 取代了按 `axis` 的旧签名，返回 `{vel, detector_signal, on_rail, asc, axis}`。直轨把速度约束到轴向；斜坡保持水平速度并在 `asc` 里报上行方向（坡度不改变速度——引擎没有沿坡的重力分量）；弯道交给 `_curve_step`：取速度朝向与两条腿点积最大的那条腿作为去向——车正朝着某条腿走就顺着它走（从弯道背面进入的直行穿过），从一条腿进来时过了格心才把这一刻剩余的位移转到另一条腿，越过的前半段仍沿原方向，速度大小不变。`opts` 的键：`start`（静止时的起动方向）、`push`（推力向量：与速度反向就相加，同向取两者的大者）、`furnace` / `facing`（动力矿车：速度直接取它，不受断电充能轨制动）、`drag`（箱子 / 漏斗矿车的动量保留）。充能轨带电时按 `rail_boost_accel` 加速、钳到 `rail_max_speed`，速度不到 boost 的一半算静止、按 `start` 起动（`start` 在轨道轴上的符号决定方向，不在轴上取正向）；断电时每刻 ×0.5，降到 `_STOP_EPS` 归零。探测轨给 15。零包（`rail_max_speed` 或 `rail_boost_accel` 为 0）原样返回速度、`on_rail = false`。
矿车的种类与容器：`cart_kind(def)` 查 `redstone_minecarts`；`container_spec_of(def)` / `container_spec(cart)` 查 `entity_containers`；`cart_container(cart)` 第一次用时在 `data["container"]` 建 `McInventory`；`cart_drag(cart)` 按 `minecart_drag` 与比较器满度给保留比例（普通、动力、TNT 矿车给 1）；`cart_tick(cart, cell)` 每刻调一次——累计伤害减 1、着火（`_fire`）即点燃、再按种类分派：漏斗矿车 `_hopper_cart_tick` 每刻从上方容器抽 `hopper_minecart_rate` 件、上方没有容器就捡拾轨道上格内的掉落物，`enabled = false` 时不做；动力矿车 `_furnace_cart_tick` 燃料减 1，有速度时给前方 1 格内别的轨道实体写 `ride_drive`；TNT 矿车 `_tnt_cart_tick` 引信减 1，到 0 走 `cart_explode`（`no_loot` 后以 `tnt_power` 爆炸）。`ignite_cart` 只对 TNT 矿车写引信，已点燃不重置。

interface: static `step_minecart` 的第 4 个实参从 `axis: Vector3` 改成 `shape: StringName`，多一个 `opts`；新增 static `cart_kind`、`container_spec_of`、`container_spec`、`cart_container`、`cart_drag`、`cart_tick`、`ignite_cart`、`cart_explode`。文件无 `class_name`，不计公开预算。

依赖: `internal/rail_shapes.gd`、`internal/redstone_engine.gd`（比较器满度）；公开面的 `Mc.world.get_container`、`Mc.entities.all / overlap`、`Mc.world.explode`。

可测性: `tests/unit/test_automation_rails.gd`（自带测试包与 `physics_kind = rail` 的测试实体，种类表与容器表由用例经 `rule` 钩子给）、`tests/unit/test_minecarts.gd`（vanilla 的表与实体）、`tests/unit/test_redstone_live.gd`（真实刻循环），见「测试资产」。

禁止事项: 不要在这个文件里出现原版 id（`redstone-zero-content.test.js` 扫七个红石文件）；按种类分派只认 `redstone_minecarts` 的 kind 值，新种类先加表值再加分派；数值一律走 rule；弯道的去向由速度朝向决定，不要按「进入方向」另记状态。

### `godot/mc_engine/internal/redstone_runtime.gd`（铁轨形状、连锁、探测保持、激活轨）

职责: `on_edit` 对三种编辑把这一格排进形状重算：换成空气、换成红石线、方块种类变了（只改属性的编辑不排）。`_recompute_shapes` 多算一组 `rail_cells`（锚点、锚点上下、四邻各三层），`_reshaped_rail` 对带 `shape` 且登记在 `redstone_rails` 的方块调 `desired_shape`，形状变了就写一笔 `pack` 原因的编辑并唤醒这一格。`rail_info(st, pos = null)` 返回 `{kind, shape, axis, powered, start}`；`cart_cell(pos)` 给矿车所在的铁轨格（车在斜坡上方那一格时取下一格）；`_cart_start` 按原版次序（西、东、北、南，后者覆盖）找两端里的不透明方块，给背离它的方向。`_rail` 对充能轨与激活轨：直接带电，或沿形状两端相连的同种铁轨走到一个直接带电的源头——`_chain_active` 从两端的格出发，`_chain_from` 每侧最多走 `powered_rail_chain` 格，斜坡的高端连到上一层。`_tick_carts(now)`：每辆车先 `cart_tick`，车没被炸掉再按所在格处理——激活轨 `_activator_cart`（带电：弹出骑手、停用漏斗矿车、点燃 TNT 矿车；断电：恢复漏斗矿车）、探测轨记进 `live`；末尾 `_detectors_tick`：探测轨首次带电记下「下次复查刻 = now + hold」，车在格上时不改这个刻，到点还有车就续一期、没有才断电——所以信号时长总是 hold 的整数倍。`push_cart` 用 `cart_cell`；弯道不再把推力硬扭到某一轴。

interface: static `rail_info` 多一个可选实参 `pos`，返回多 `shape` / `start`；新增 static `cart_cell` 与私有 static `_shape_of`；其余新函数私有。

依赖: `internal/rail_shapes.gd`；`public/mc_world.gd` 在结算处调 `on_edit`；`public/mc_entity.gd` 与 `public/mc_world.gd` 调 `cart_cell`。

可测性: `tests/unit/test_redstone_live.gd`（形状自动配置、连锁、穿斜坡连锁、背离方块起动、探测保持、激活轨），见「测试资产」。

禁止事项: 形状重算只改形状属性，不要顺手改 `powered`。`_chain_from` 只认直接带电的源头（`is_powered`），不要把已点亮的同种铁轨当源头，否则连锁没有尽头。探测轨的保持时间不随车停在格上而延长。读方块属性一律经 `_shape_of`——`get_prop("shape")` 对没有这个属性的方块给 null。从实体 `data` 取出的对象引用可能是已经释放的实例（骑手被释放后记录还留着）：先 `is_instance_valid` 再 `is`，对已释放的实例直接做 `is` 会报脚本错误；`mc_entities._data_to_save`、`automation_rails.cart_container`、包侧 `_mount_cart` 与 `_cart_drops` 同一条规则。

### 接线（`public/mc_entity.gd` · `mc_player.gd` · `mc_world.gd` · `mc_entities.gd`）

`mc_entity.gd`：`_integrate_rail` 组 `opts`（`ride_drive` 当 `push`，有燃料的动力矿车给 `furnace / facing`，箱子 / 漏斗矿车给 `drag`，带电充能轨给 `start`），调新的 `step_minecart`；斜坡格把格、上行方向、轨道面高度记进 `_rail_ride` 并关掉方块碰撞，`_rail_follow` 在 `move_and_slide` 之后把高度贴到坡面（平轨仍由碰撞决定高度）并让模型随坡度倾斜；按运动方向转车头。`damage()` 对 `physics_kind = rail` 且两个伤害 rule 都非 0 的实体走 `_hurt_cart`：累计 `伤害 × minecart_damage_scale`，不超过 `minecart_break_threshold` 只闪红，超过即毁；TNT 矿车在运动中或着火时被毁直接爆。`mc_player.gd`：`_try_use` 在 `use_entity` 钩子之后先试 `_open_cart_container`（`entity_containers` 的 `screen`），方块与实体的开屏统一走 `_open_screen_at`；`_place_props` 给带 `shape`（取值表里有 `north_south`）的方块按视线取 `east_west / north_south`。`mc_world.gd`：`get_container` 在该格没有容器方块时走 `_entity_container`（碰撞查询半径 0.5 + `cart_cell` 相等）。`mc_entities.gd`：`_data_to_save` / `_restore_val` 认 `McInventory`，编码成 `{"__inv__": […]}`。

### `godot/mc_engine/internal/custom_mesher.gd`（斜面段）

段带 `slope: [x, y, z]`（只有 `±1` 的一个水平分量）时只出上下两面，四角的高度按 `box` 的 y0 → y1 沿该方向线性过渡（`_slope_of` / `_climb_of`），贴图按贴地平面取；碰撞盒仍取条目的 `boxes`。

### `godot/packs/vanilla/`（包侧）与 `godot/tools/`（烘焙）

`blocks/vanilla_blocks.json`：rail 的 `axis` 换成 `shape`（10 个取值，首位 `north_south` 即引擎省略的缺省），powered / detector / activator rail 的 `shape` 只有 6 个直线与斜坡值。`rules/rules.json`：12 个键与各自的 `_source_*`；`block_shapes.rail` 改成分段写法（薄板碰撞盒不变；平段离地 1/16，四个 `ascending_*` 段从 1/16 起坡到 1 又 1/16，与原版斜坡模型的 1/16 → 17/16 一致）；`dispenser_behaviors` 多 4 行（四种矿车只在铁轨上生成）。`m5_survival.gd`：`on_use_entity` 对 `physics_kind = rail` 的实体走 `_use_cart`——容器车返回 false 交给引擎开屏，动力车吃 `furnace_minecart_fuel` 标签的物品并记下玩家面对的方向，TNT 车吃打火石，只有 plain 种类入座，其它情况返回 false（引擎退到推车）。`m6_redstone.gd`：`on_use_item` 按 `redstone_minecarts` 表认五种矿车物品。`vanilla_pack.gd`：`_on_entity_drops` 对表内矿车给自身 1 件加容器内容物（原版没有矿车的战利品表，掉落走代码）。四个新实体 `entities/*_minecart.tres`（`physics_kind = rail`、`hitbox = 0.98 × 0.7`）。物品 300 → 304、配方 246 → 250（四种矿车的无序合成）、实体 60 → 64、图集 469 → 473 槽（弯道贴图转 3 次得另外三个朝向）。
烘焙：`tools/bake-vanilla-blocks.mjs`（`RAIL_SHAPES` / `RAIL_STRAIGHT` / `MINECART_ITEMS`）、`tools/bake-block-atlas.mjs`（`RAIL_STATES` 按 `shape=` 取槽，`ROT_TURNS` 加 `rail_corner`）、`tools/minecart-geo.mjs`（新：Bedrock 矿车几何里四块绕自身中心旋转的板展开成轴对齐盒——长轴转到 z、底板 y 2..4、壁到 12；`CART_VARIANTS` 给货物立方；`cargoLayout` 给贴图右半的货物面槽位）、`tools/bake-entity-models.mjs` 与 `tools/extract-entity-textures.mjs`（四种变体的模型、动画别名与 128×32 的合成贴图：矿车贴图 + 从方块贴图重采样的货物面）。`models/minecart.tscn` 随重烘修正：旧场景的四壁按骨骼枢轴旋转，位置错开互相重叠；`model_builder` 对缺 pivot 的立方体用骨骼枢轴，这次没有改它（鸡的身体、末影水晶的底座同类，枢轴恰在轴上不受影响），只在烘焙工具里展开。重跑方块烘焙会整表重写 `bake-manifest.json`，语言、声音、结构三个烘焙工具登记的 5 条指纹要跟着补回去（这次补回了，逐条核对与磁盘一致）。

### 测试资产

`test_automation_rails.gd` 22 → 30 例。旧用例 `test_minecart_powered_brake_detector_and_curve` 改签名并更名 `..._and_straight`；新增：`test_minecart_curve_turns_at_cell_center`（到格心前不拐、越过格心那一刻按比例分位移、从背面穿过、拐过去之后不拐回来、四种弯道、钳速）、`test_minecart_slope_keeps_speed_and_brakes`（上坡下坡速度不变、坡度上的充能轨照常加速、断电制动、动力矿车不减速）、`test_minecart_start_direction_away_from_block`、`test_rail_shape_names_and_geometry`、`test_rail_shape_follows_neighbors`、`test_minecart_kinds_containers_and_drag_from_rules`（种类、容器按需建、空车 0.995 满车 0.98）、`test_minecart_hopper_tnt_furnace_ticks`（漏斗矿车每刻抽 1 件与启停、伤害衰减、点燃不重置、引信倒数到 0 车消失、动力矿车耗燃料并推前方的车）、`test_zero_pack_minecarts_silent`；`test_zero_pack_silent` 补斜坡与弯道的零包断言。

`test_minecarts.gd`（新，10 例，vanilla 表与实体）：`test_placing_rail_takes_shape_from_look_direction`（四种铁轨放下时按视线取 east_west / north_south）、`test_four_cart_variants_are_registered_with_recipes`、`test_use_empty_cart_rides_forward_and_sneak_dismounts`（按 mc_forward 走、松开后靠惯性、潜行下车；骑手记录已经失效的车仍能坐）、`test_right_click_chest_cart_opens_screen_and_get_container_finds_it`、`test_cart_container_and_kind_data_survive_save_and_load`（容器按 `__inv__` 往返、燃料刻数、方向、启停状态；实体数据里留着已释放的引用时存档照常、引用不进存档）、`test_hopper_cart_picks_up_drops_and_pulls_from_chest_above`、`test_activator_rail_disables_and_reenables_hopper_cart`、`test_furnace_cart_takes_fuel_runs_and_pushes_another_cart`、`test_tnt_cart_ignites_by_flint_or_fire_and_explodes_after_fuse`（引信恰 80 刻、着火也点燃、爆炸不掉落；玩家离爆点 9 格，不在实体伤害半径 8 格内）、`test_minecart_damage_accumulates_and_breaks_with_drops`（3 点累计 30、每刻减 1、恰好 40 不毁、5 点一击即毁并掉自身与内容物）。

`test_redstone_live.gd` 62 → 67 例：`test_rails_take_shape_from_neighbors`（平地连铺成直线、拐角成弯道、拆掉一段变回直线、贴着台阶成坡、台阶上那段是平的、直线铁轨不成弯道）、`test_minecart_turns_at_curve_and_climbs_slope`（弯道换向、斜坡爬一格、再从坡顶下回来）、`test_powered_rail_chain_lights_both_sides`（源头两侧各 8 段、第 9 段起不亮、`powered_rail_chain = 0` 时只有源头亮、连锁穿过斜坡）、`test_powered_rail_starts_still_cart_away_from_block`、`test_activator_rail_ejects_rider_and_ignites_tnt_cart`（骑手已被释放时弹出只清掉记录）；旧用例 `test_powered_rail_follows_power_and_minecart_boosts_and_trips_detector` 补探测保持（驶离后仍带电、自首次带电起 20 刻断电），`test_minecart_item_places_cart_and_use_pushes` 更名 `..._and_use_rides`（右键空矿车是入座不是推车）。用例里的运行期铺轨走 `pack` 原因的编辑（`_lay` / `_swap`）并等形状重算收敛（改完先走一刻再等队列空）。写这类用例的三条经验：红石块埋在石地板里会经地板导电点亮两侧各两格的铁轨，要隔离源头就把源头两侧的地板换成玻璃（挖空会让铁轨失去支撑、被方块更新拆掉）；`push_cart` 逆着运动方向推只抵消惯性，要反向得推两把；精确计刻用 `Mc.clock._tick()`，`FX.push_ticks` 数的是物理帧。

`test_nonfull_geometry.gd` 20 → 21 例：`test_rail_parts_follow_shape_flat_corner_and_slope`（平轨离地 1/16、弯道与斜坡各取自己的贴图槽、四个方向的斜面两端高度、碰撞盒仍是薄板）。`test_mount_breed_tame.gd` 6 → 7 例：`test_use_entity_mounts_rail_kinds_without_taming`（矿车入座不需要驯服、不在种类表里的轨道实体包侧不放行、要鞍的马门槛不变）。`test_t3_zero_pack.gd` 的零包缺省表多 12 个键。`test/mc-engine/godot-headless.test.js` 登记 `test_minecarts.gd`（权重 2，走共用存档目录的 worker 0）。

## 增量模块说明（2026-12-21：红石输入与输出元件）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「红石输入与输出元件」一节。公开面：没有新的公开成员与事件（`godot/api_registry.json` 零改动，T1 实测 M 195 / N 28 / D 56；T8 基线不动），没有新的钩子；新增 10 个 `rule` 键（§3.11 红石输入与输出元件段），`redstone_button_ticks` 另接受表，`redstone_tags` 多角色 `signal`，`redstone_reactors` 多模式 `sound`，`block_shapes` 条目键多两种后缀；API 侧见 [engine-api](engine-api-v0.1.md) v0.1.35 行。vanilla 落值：木按钮 30 刻、其余 20 刻；箭只按木按钮；石板认生物与玩家，木板与测重板另认掉落物、投射物与矿车；轻质板除数 1、重质板 10；避雷针 8 刻且只强充能附着块；矿石点亮不发信号；会开门的实体只认木质门；13 种乐器、25 级音高。口径出处见 [facts/redstone-vanilla-1.21.4](facts/redstone-vanilla-1.21.4.md) 的 FP2–FP5、FP18、FM12、FO1–FO2。

### `godot/mc_engine/internal/redstone_engine.gd`（自带电源的方块、压力板信号强度）

职责: 新增 `_source_power(pos)`——相邻自带电源的方块（`redstone_tags` 的 `signal` 角色，或登记在 `redstone_touch_signal` 的方块）给的弱充能，读它们的方块数据 `power`。`_own_strong` 按 `redstone_signal_strong` 决定强充能的方向：`attach` 只给它 `facing` 的反面那一格（它附着的那块），`down` 只给下方，没登记的六向都给。`_base_power` 分两种读者：非导体元件（灯、门、中继器这类）直接拿 `_source_power`；实心导体不拿——导体只有被强充能才导电，挨着电源不算。`_charged` 对实心方块再把 `_source_power` 加回去（它作为机关仍被激活），`_wire_seed` 与 `_input_from` 各自加这一路（线与中继器读到旁边的电源）。`strong_power_from` 对压力板：方块数据里有 `power` 就按它给，没有才按 `powered` 标志给 15。

interface: 全部私有 static。

依赖: 无新增。

可测性: `tests/unit/test_redstone_io.gd::test_lightning_rod_emits_eight_ticks_of_fifteen_and_powers_only_its_support`（贴着的灯与线、背对它的中继器、相邻的音符盒、隔着一块石头的灯不亮）、`test_weighted_plates_scale_signal_with_entity_count`（相邻的线拿到 3、15、1）。

禁止事项: 不要把 `_source_power` 加回 `_base_power` 对实心导体的那条路——那会让挨着避雷针的石块把电传到更远的灯。自带电源的方块不要同时登记成 `redstone_tags` 的元件角色（已登记为元件的方块不按反应方处理）。

### `godot/mc_engine/internal/redstone_runtime.gd`（按钮、压力板、发声反应方、避雷针）

职责: 按钮——`_button_ticks(st)` 查 `redstone_button_ticks`（整数或表）；`_tick_projectiles(now)` 每刻找还没按过、钉住且记了 `hit_cell` 的投射物，`_press_button` 按下它钉着的那枚表内按钮；`_button_apply` 到点时若还有箭钉着就再续一轮时长。压力板——`_plate` 每刻按 `_sensor_spec(def)` 给的层掩码做一次 1 × 1/4 × 1 的形状查询（`_sensed_count`，按刚体去重；矿车只在列了 `minecart` 层时才算），`_sensed_strength` 查 `redstone_weighted_plates` 把实体数折成信号，写 `power` 属性与方块数据，变了就唤醒六邻。发声反应方——`_reactor` 的 `sound` 分支置 `prop`、上升沿 `_play_sound`；`_eval` 把它记进活动表，`_sound_watch` 每刻比对 `key` 的值，变了就发声并 `_notice_observers`；`on_edit` 在这一格变成空气或换成别的方块时清掉这份比对用的记忆（`_sound_memo`），否则同格再放一个新音符盒会凭上一块的记忆发一声；`use_sound(pos, state)` 是右键调音的唯一入口，`_tune_sound` 把 `key` 加一对 `count` 取模、存方块数据、发声、通知侦测器。`_play_sound` 按正下方方块查乐器表、按 `pitch` 表算播放速率，调 `Mc.audio.play`；`_sig` 多带声音键，所以调音对侦测器可见。避雷针——`_init` 订阅 `lightning_struck`，`_on_lightning(cell)` 看 `cell` 与它的正下方，登记在 `redstone_lightning_rod` 的方块由 `_rod_strike` 置 `power` 15、`powered` 真，并用 `mc:tick` 里的 `rod_off` 计时在 `ticks` 刻后 `_rod_off`；销毁时 `Mc.events.off_all(self)` 退订。受触碰点亮方块的信号——`_touch_tick` 末尾 `_touch_signal`：登记在 `redstone_touch_signal` 的方块点亮期间 `power` 15，熄灭 0。

interface: 新增 static `use_sound`，其余私有。`static var _inst` 是运行期自指的弱引用，给 static 入口找实例用（`frame_scheduler.gd` 是同一写法的强引用；运行期是 RefCounted，世界重置后旧实例要能释放，所以必须弱引用）。

依赖: `Mc.events`（订阅 `lightning_struck`）、`Mc.audio.play`、`PhysicsDirectSpaceState3D.intersect_shape`（经 `Mc.entities` 所在的场景树取）；`public/mc_player.gd` 调 `use_sound`。

可测性: `tests/unit/test_redstone_io.gd` 的按钮、箭、压力板、矿车、测重板、音符盒、侦测器、避雷针、矿石各组用例，见「测试资产」。

禁止事项: 这个文件不得出现原版 id。`PhysicsShapeQueryParameters3D` 没有 `result_offset`，一次 `intersect_shape` 最多回 `McEntities.OVERLAP_MAX`（32）条——够用（信号封顶 15），不要分页。发声反应方的三个 rule 键名来自包的表，查值用 `Rule.read`，不要用缺键就报错的 `Rule.value`。

### 接线（`public/mc_player.gd` · `mc_entity.gd` · `block_shapes.gd` · `block_updates.gd` · `nav_3d.gd` · `door_opener.gd`）

`mc_player.gd`：`_try_use` 在 `use_block` 钩子没消费时调 `_RedstoneRuntime.use_sound`；`_points_along_look` 对 `half = lower / upper` 的方块也取视线方向；`_place_props` 给带 `hinge` 的方块调 `_door_hinge`——先看紧邻同种门的把手（`_door_mate`，把手正对着它就取相反的铰链），再比左右两侧相邻实心面的多少（`_solid_face`，算上下两格），平局按点击点相对格心的偏移；对 `side_facing` 且 `facing` 取值含 up / down 的方块，点顶面或底面时取 up / down（避雷针）。`mc_entity.gd`：`_projectile_hit` 钉住时写 `data.hit_cell`，取命中点沿飞行方向前进千分之一格所在的那一格——命中点在面上，往前一点才是被击中的方块。`block_shapes.gd`：`boxes_for` 先找 `键:<facing>` 的预画条目，有就不再按 `facing` 旋转；`_shape_entry` 在 `:open` / `:closed` 之后再看 `:<hinge>`。`block_updates.gd`：`facing_anchor` 的表加 up / down，并容忍 `StringName`。`nav_3d.gd`：`_Ctx.door_set` 由 `door_opener_blocks` 来，关着的门只有表内的（表为空时任何门）才标成可通行的门，其余是墙。`door_opener.gd`：`_open_cell` 多问一句 `_openable`。

### `godot/packs/vanilla/`（包侧）与 `godot/tools/`（烘焙）

`m3_behaviors.gd`：右键开关从三个 id 常量改成三个原版标签（`wooden_doors` / `wooden_trapdoors` / `fence_gates`），铁门与铁活板门不在标签里，手动打不开。`m5_survival.gd`：删掉 M5 时期（提交 9a9bbc1c）留下的一条休眠分支——右键 `minecraft:note_block` 时 `_tune_note` 把方块数据 `note` 加一对 25 取模，并用 `set_block_data(pos, {"note": n})` 整份替换方块数据；音符盒没有登记时它从不执行，这次一登记它就抢在引擎前消费了右键，让按 `note_block_pitch` 工作的引擎调音够不着。引擎侧同时删掉同一提交留下、包从未调用过的 `internal/farming_bed.gd::tune_note_block`（`_NOTE_COUNT` 写死 25）；`test_farming_bed_block_data.gd` 的存读档用例改为直接用 `get_block_data` / `set_block_data` 摆数据，用例意图（方块数据随存档往返、破坏后清空）不变。`rules/rules.json`：10 个新键与各自的 `_source_*`；`redstone_button_ticks` 从 20 改成表；`redstone_tags` 加 `signal`；`redstone_reactors` 加铁门、铁活板门（follow）与音符盒（sound）；`redstone_touch_signal` 留空（原版点亮的矿石不发信号）；`block_shapes` 加 `door:open:right`、`rod` 与六个 `rod:<facing>`（原版模型是细针加顶帽，条目取两者合并范围的一个盒子：截面 0.25 × 0.25、沿 `facing` 长 1.0）。音符盒乐器表 `note_block_instruments` 的键只能是烘焙实际产出的直接标签：原版的 `logs` 与 `all_signs` 是嵌套标签，烘焙不展开，所以逐个木种登记 `<木种>_logs`、告示牌登记四个直接子标签（`standing_signs` / `wall_signs` / `ceiling_hanging_signs` / `wall_hanging_signs`）；嘎枝之心在 Java 是底鼓。方块 186 → 227（七种木质里缺的按钮 / 压力板 / 门 / 活板门 / 栅栏门、铁门、铁活板门、两种测重板、音符盒、避雷针、四种木板）、物品 304 → 345、配方 250 → 287、图集 473 → 500 槽、声音事件 247 → 260。语言文件没有变化（新方块的名字此前已经在表里）。
烘焙：`tools/bake-vanilla-blocks.mjs`（`DOOR_WOODS` / `NEW_PLANKS` / `IO_BLOCKS`，`oak_door` 加 `hinge`）、`tools/bake-vanilla-recipes.mjs`（新配方照抄原版）、`tools/bake-block-atlas.mjs`（`DOOR_WOODS` 等常量要放在 `FACES` 之前——顶部常量有初始化次序）、`tools/bake-vanilla-sounds.mjs`（`NOTE_INSTRUMENTS` / `buildNote`：13 件音符盒样本纯 Node 合成，各按自己的八度定基频）。跑声音烘焙要 ffmpeg：本机装的是 ffmpeg-static 6.1.1，它会把 22 个无关的音频（雨、雷、BGM、CC0）重新编码成不同的字节——这些已还原成 HEAD 的版本，只收 `sounds.json`、`CREDITS.md` 与 `synth/notes/`。方块烘焙会整表重写 `bake-manifest.json`，之后按语言、声音、结构的次序各跑一遍烘焙，指纹就都登记回来了（逐条核对与磁盘一致）。

### 测试资产

`test_redstone_io.gd`（新，21 例，全部走真实刻循环）：`test_every_wood_species_has_button_plate_door_trapdoor_gate_and_recipes`（七种木质的按钮 / 压力板 / 门 / 活板门 / 栅栏门都有方块、物品与配方）、`test_iron_door_iron_trapdoor_weighted_plates_note_block_and_rod_are_registered`、`test_wooden_buttons_hold_ten_ticks_longer_than_stone`、`test_stuck_arrow_holds_a_wooden_button_down_but_never_a_stone_one`（箭在期间过了 30 刻仍按下，箭消失后下一次到点弹起）、`test_item_entities_press_wooden_and_weighted_plates_but_not_stone`、`test_minecarts_press_wooden_and_weighted_plates_but_never_stone_ones`、`test_weighted_plates_scale_signal_with_entity_count`（3 / 15 / 16 个实体、相邻的线、实体离开后回落）、`test_iron_door_and_iron_trapdoor_only_answer_redstone`、`test_other_species_doors_trapdoors_and_gates_follow_redstone_and_hand`、`test_door_faces_where_the_player_looks_and_hinges_on_the_clicked_half`、`test_door_hinge_forms_double_doors_and_prefers_the_walled_side`、`test_note_block_plays_once_per_rising_edge_and_follows_pitch_and_instrument`、`test_observer_sees_note_block_pitch_changes`、`test_note_pitch_survives_save_and_load`（存盘、结束世界、读档后音高还是 3，再调一次到 4）、`test_fresh_note_block_does_not_play_where_a_tuned_one_was_removed`（调过音的音符盒拆掉后在同格再放一个，不发声；新块从 0 调到 1）、`test_sound_reactor_replaced_by_another_kind_does_not_play_on_arrival`（用 `push_rules` 把玻璃临时登记成第二种发声反应方，同格直接替换调过音的音符盒，不发声，换回来也不发声）、`test_note_block_plays_when_its_pitch_is_written_to_block_data`（直接写方块数据把音高改成 7：发一声低音鼓、速率 2^((7 − 12) ÷ 12)、面向它的侦测器发脉冲、写回同样的值不再发声）、`test_note_block_instruments_follow_vanilla_for_logs_signs_and_stone_family`（原木 / 去皮木块 / 苍白橡木原木与墙上的告示牌 → 贝斯，石压力板 / 砂岩 / 下界砖 / 岩浆块 / 嘎枝之心 → 底鼓；按 wiki 乐器表逐块对照后补的）、`test_lightning_rod_box_spans_the_whole_block_along_its_facing`（六个朝向的盒子都是截面 0.25 × 0.25、沿 `facing` 长 1.0；五个不朝上的条目初稿只有 0.625 长，对照 jar 里的模型更正）、`test_lightning_rod_emits_eight_ticks_of_fifteen_and_powers_only_its_support`、`test_lit_redstone_ore_emits_no_power_until_a_pack_registers_it`。

`test_farming_bed_block_data.gd`：存读档用例不再借 `tune_note_block` 摆音高，改为直接写读方块数据（3 例数不变）。

`test_nav_doors_canopy_hazard.gd` 16 → 18 例：`test_villager_opens_spruce_door_but_an_iron_door_is_a_wall_to_him`（开门器开云杉门、不开铁门；村民的路径经过云杉门，另一个村民宁绕开着的云杉门也不穿铁门）、`test_closed_iron_door_leaves_no_path_when_it_is_the_only_way`（铁门是唯一的路时 nav 失败、`nav_finished(false)`）。`test_farming_placement.gd` 的门用例改断言朝向为玩家视线方向。`test_redstone_live.gd` 的按钮时长断言改成查表；`test_powered_rail_starts_still_cart_away_from_block` 的「越走越快」阈值从 7.9 改成 7.9 − 0.001（原阈值恰好压在标称值上，多套件同跑时得 7.89999866，差的是浮点累积噪声；它要抓的行为差异至少是一刻加速 0.06 的量级）。`test_m7_endgame_e2e.gd` 的图集方块数断言 186 → 227（多出的 41 块按类写进断言的分项）。`test_t3_zero_pack.gd` 零包缺省表多 10 个键。`test/mc-engine/godot-headless.test.js` 登记 `test_redstone_io.gd`（权重 9，走共用存档目录的 worker 0）。

写这类用例的几条经验：(1) `_settle()` 之后要再 `_wait_quiet()`——区块就绪后的扫描会往红石队列里排进几百格石地板，动作之后三四刻内目标格可能还没重评；(2) 沙盒用例留下的玩家节点带着 Camera3D，会一直是视口的当前相机，音频池按它做距离剔除（32 格），后面用例里远处的 3D 发声整段被丢——`after_each` 要 `p.free()`；(3) `despawn` 是 `queue_free`，要让出一帧物理帧实体才算离场；(4) 红石线不能放在避雷针正上方（脚下不是实心方块，会被支撑检查拆掉）；(5) 新脚本要先跑一次 `--import` 才有 `.uid`，文件名必须是 `test_` 前缀；(6) 侦测器看的是 `obs - facing` 那一格、朝 `facing` 输出，摆场景时别摆反。

## 增量模块说明（2026-12-21：感应类元件与比较器测量）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「感应类元件与比较器测量」一节。公开面：没有新的公开成员与钩子（`godot/api_registry.json` 多一条 `changes_wp11` 注记，T1 实测 M 195 / N 28 / D 56；T8 基线不动）；新增公开事件 `vibration`（engine-api §3.10）；新增 11 个 `rule` 键（engine-api §3.11 感应类元件与振动段），`redstone_tags` 的角色值可以是数组，`redstone_signal_strong` 多 `none` / `wire` 两个取值，`redstone_reactors` 的 `toggle` 模式多 `power_prop`；API 侧见 [engine-api](engine-api-v0.1.md) v0.1.36 行。vanilla 落值：标靶 8 刻、箭与三叉戟 20 刻；tripwire 回路最多 40 格、10 刻复查、10 刻脉冲；阳光探测器每 20 刻更新，晴 / 雨 / 雷三张曲线；幽匿感测体普通款 8 格、激活 30 刻、冷却 10 刻，校准款 16 格、10 / 10 刻；讲台 2 刻脉冲；振动频率表 21 个动作（引擎发 19 个、包报 2 个）；羊毛与地毯挡振动，潜行玩家频率 1–3 的动作不出声。口径出处见 [facts/redstone-vanilla-1.21.4](facts/redstone-vanilla-1.21.4.md) 的 FP12–FP19、FS2、FT18、FM14。

### `godot/mc_engine/internal/vibrations.gd`（新，振动派发）

职责: 订阅 `block_broken` / `block_edited` / `entity_hurt` / `entity_died` / `explosion` / `lightning_struck`，把它们折成动作名；static `emit(pos, kind, who, subject)` 是唯一出口：查 `vibration_frequencies` 取频率，`_quiet` 过两道筛（潜行玩家做 `vibration_sneak_quiet` 里的频率；方块动作所在的那一格、走路与落地时脚下那一格是 `vibration_occluders` 里的方块），通过后 `Mc.events.emit(&"vibration", [pos, freq, who])`。同种方块只改状态的编辑按属性变化折成四个动作：`open` 变了是 `block_open` / `block_close`，`powered` 或 `extended` 变了是 `block_activate` / `block_deactivate`。破坏方块时那一格已经是空气，所以 `_on_block_broken` 把被破坏方块的旧状态当 `subject` 传进去——羊毛被破坏后那一格不再是羊毛，不传的话它就会振动（Minecraft Wiki「Vibration」页：Sculk sensors are not able to detect the placing and breaking of wool）。容器界面的开关不在这里发：开着的界面在 HUD 手里，由红石运行期的 `_apply_viewers` 发（见下）。

interface: 一个 static `emit(pos: Vector3i, kind: StringName, who: Node3D = null, subject: McBlockState = null) -> void`，其余私有。没有 `class_name`。

依赖: `Mc.events`、`rule_defaults`、`redstone_engine._listed`、`world_topology`。

可测性: `tests/unit/test_redstone_sensors.gd::test_vibration_event_is_emitted_by_engine_actions`（放置 13、破坏 12、放与破坏羊毛都不发、走路 1、潜行走路不发、拉杆 10 / 9、频率表清空后一次也不发）。

禁止事项: 这个文件不得出现原版 id（`test/mc-engine/redstone-zero-content.test.js` 把它列进了清单）。包不能引用它（T2 / T8）：包侧的动作（讲台放书与翻页的 `block_change`、TNT 点燃的 `prime_fuse`）由包自己查频率表后直接发 `vibration` 事件，所以不经过 `_quiet` 的两道筛。

### `godot/mc_engine/internal/redstone_engine.gd`（可测方块、标靶的导电口径）

职责: `_rear_signal` 读比较器背后那一格的顺序：带库存的按容器满度；`redstone_measurable` 登记的按 `_measured`（`prop` 读属性——整数当强度、布尔真 = 15；`key` 读方块数据的键；`kind: page` 走 `lectern_signal`——只有一页 15，否则 ⌊1 + (页 − 1) ÷ (总页 − 1) × 14⌋，没有书 0）；实心方块已带电输出 15，否则 `_through_measure` 再往同一方向看一格（`far = rcell − facing`，那一格不是实心方块才读）。`_role_is` 与 `_is_signal` 走 `_raw_matches`，角色值可以是数组；`_is_signal` 按角色表缓存。`_own_strong` 认 `redstone_signal_strong` 的 `none` 与 `wire`：都不给任何方向强充能。`_conducts_target(def)` 认 `wire` 取值的满块（标靶）：它自己 `power` 为 0 而被别的红石供电时（`_fed_power`：强充能，或指向它的带电线），`_base_power` 把它当成带电的导体——激活相邻机关、不给线。`_source_power(pos, mp, wires = false)` 默认跳过 `wire` 取值的电源（标靶被击中时不给线），`_wire_seed` 传 `wires = true`。

interface: 全部私有 static。

依赖: 无新增。

可测性: `test_comparator_reads_measurable_blocks_and_reads_through_a_solid_block`（蜂箱 5 → 2、隔着一个石块读箱子 1 → 2、炼药锅 2、末地传送门框架 15）、`test_lectern_reports_its_page_and_pulses_two_ticks_when_turned`、`test_target_emits_by_hit_distance_and_holds_twenty_ticks_for_arrows`、`test_target_powered_by_other_redstone_feeds_mechanisms_but_not_dust`。

禁止事项: 比较器 `facing` 是输出方向，背后那一格是 `pos − facing`，隔块读是再往同一方向走一格；初稿写反了，用例在「隔着一个石块读箱子」上变红才发现。`_measured` 先于 `_through_measure`：中间那格自己登记在 `redstone_measurable` 里时读它自己。

### `godot/mc_engine/internal/redstone_runtime.gd`（五类感应元件与振动接收）

职责: `_classify` 多五类——`daylight`、`viewer`、`target`、`tripwire`、`sculk`，tripwire 钩另算 `hook`；`_validate_kinds` / `_enabled` 与 `_recompute_shapes` 同步。阳光探测器——`_daylight(pos, st, now)` 在刻数是 `update_ticks` 整倍数时 `_update_daylight`；`_daylight_power` 非倒置按 `curve` 指向的折线表取当前天气、当前时刻的表值，再按 ⌊表值 × 天光 ÷ 15⌋ 折算（天光 = `get_sky_light` ÷ `_world._cached_sky_factor()`），倒置 = 15 − 天光；static `use_toggle(pos, state) -> _invert` 翻转 `inverted_prop` 并立即更新。陷阱箱——HUD 每次开屏或关屏后经 static `set_viewers(entries)` 推来 `[格, 屏名]`：`_apply_viewers` 先对新开与新关的容器格发 `container_open` / `container_close` 振动（所有带界面的方块），再对 `redstone_viewers` 里的方块按打开人数写 `power`（`_viewer`），变了就 `wake_around` 并 `_notice_observers`；两份记忆分开——`_opened` 给振动，`_viewers` 给信号。标靶——static `projectile_strike(cell, at, who)` 先发 `projectile_land` 振动，再 `_target_hit`：`_target_strength` 按命中面上两轴里较大的到中心的偏移 d 给 max(1, ⌈15 × (1 − 2d)⌉)，`power` 属性与数据写入，计时种类 `target_off`，`long` 里的投射物用 `long_ticks`；`_target_watch` 每次求值时看「被别的红石供电」有没有变，变了才唤醒周围（否则相邻的灯不会被更新），自己 `power` 大于 0 时不看供电（否则它输出的 15 经指向它的线绕回来把自己点亮）。tripwire——`_tripwire(pos, st, now)` 每刻用 `boxes_for` 的盒子做 `intersect_shape`（实体、玩家、掉落物、投射物四层），碰到就 `_set_wire_power` 置 `powered` 并排 `tripwire` 计时；`_trip_recheck` 到点再看一次，没有实体就断电，所以激活时长是 `recheck_ticks` 的整倍数；`_hook` 看回路里的线有没有带电；`_trip_circuit` 从钩子沿 `facing` 走过 `wire` 直到另一个钩子；`_reshape_tripwire` 在放下或邻居变化后重算线的四向属性与钩子、线的 `attached`；`_trip_broken(pos, old_st, tool)` 在线被破坏时给两端的钩子 `_hook_pulse`（`pulse_ticks`），手持工具是剪刀时不脉冲；`_wake_hooks_of` 让线的变化到达钩子。幽匿感测体——`_init` 订阅 `vibration` → `_on_vibration`：对活动表里每个 `inactive` 的传感器判距离（不超过 `range`）、校准款的频率过滤（`filter` 为真时读 `facing` 那一侧的输入 s：s 大于 0 且 s 不等于频率就跳过）、遮挡（`_occluded`：`VolumeDDA` 从传感器中心走到振动源中心，路上有 `vibration_occluders` 里的方块即挡），通过的记进 `_vib_in`（到达刻 = 当前刻 + ⌊距离⌋，强度 = max(1, 15 − ⌊15 ÷ range × 距离⌋)）；`_tick_vibrations` 每刻把到期的交给 `_sculk_on`（写 `power` 与方块数据 `frequency`，`sculk_sensor_phase` 依次走 active → cooldown → inactive，计时种类 `sculk_off` / `sculk_cool`）。右键脉冲——static `use_pulse(pos, state) -> _use_pulse` 按 `redstone_use_pulses` 写 `power` 15 与 `prop`，计时种类 `use_off`。反应方——`_reactor` 的 `toggle` 分支先按供电写 `power_prop`（铜灯的 `powered`），再在上升沿翻转 `prop`。比较器——`_comparator` 输出变了就 `wake_around`（原来只在 0 与 15 之间翻转时唤醒，读到 1–14 的变化时后级的线不更新）。`on_edit(pos, old, new, tool = null)` 多收手持工具；`_fire` 多六种计时（`target_off` / `hook_off` / `tripwire` / `sculk_off` / `sculk_cool` / `use_off`，都随存档走）；`_play_sound` 多发 `note_block_play` 振动。

interface: 新增四个 static 入口 `projectile_strike`、`set_viewers`、`use_pulse`、`use_toggle`（都在 internal 文件里，不计预算），其余私有。

依赖: `Mc.events`（`vibration`）、`PhysicsDirectSpaceState3D.intersect_shape`、`VolumeDDA.traverse`、`Mc.weather.current`、`McWorld._cached_sky_factor()`、`Mc.items`（查手持工具的种类）。

可测性: `tests/unit/test_redstone_sensors.gd` 13 例，见「测试资产」。

禁止事项: 这个文件不得出现原版 id。信号在途的刻数是 ⌊距离⌋，用 `Mc.clock.tick_count` 算，不要用物理帧。标靶的 `power` 与「被供电」是两回事：前者是它自己发出来的，后者是别的红石给它的，混在一起会自激。

### 接线（`public/mc_player.gd` · `mc_entity.gd` · `mc_hud.gd` · `mc_world.gd` · `player_audio.gd`）

`mc_player.gd`：`_try_use` 在 `use_block` 钩子没消费时先试 `use_toggle`，再试 `use_sound`；`touch_lit` 之后、床与传送门之前先试 `use_pulse`（讲台翻页由包的钩子做，脉冲由引擎补上）。落地时发 `hit_ground`（带自己，潜行时被滤掉）；`mount` / `dismount` 发 `entity_mount` / `entity_dismount`。`mc_entity.gd`：`_projectile_hit` 先把被击中的那一格算出来（`cell`），调 `projectile_strike(cell, pos, self)`，再写 `hit_cell`；`launch` 射出投射物时报 `projectile_shoot`（`who` 取实体数据里的 `owner`——先 `is_instance_valid` 再 `is`，owner 可能是已释放的实例，`test_ai_combat_regression` 有一条用例专门留着已释放的 owner）；掉落物下落时记 `_fall_vy`，落地那一刻 `hit_ground`。`mc_hud.gd`：`_open_screen` 把界面 → 格子记进 `_screen_cells`（要在 `open()` 之前记，皮肤替换后把记录搬到真正打开的那个节点上）；`_emit_screens` 据此组 `[格, 屏名]` 调 `RedstoneRuntime.set_viewers`，并清掉已经不在栈里的界面。`mc_world.gd`：结算编辑时把手持工具一并交给 `on_edit`。`player_audio.gd`：`stepped` 多收 `who`，每一步发 `step`——不传玩家的话潜行静音永远不生效。

### `godot/packs/vanilla/`（包侧）与 `godot/tools/`（烘焙）

`m6_redstone.gd`：讲台 `_use_lectern`——手持书与笔或成书且讲台没有书：写方块数据 `book` / `page` / `pages`（成书的页数取物品数据 `pages`，缺省 1）、属性 `has_book` 置真、手里的书减一、报 `block_change` 振动；讲台有书：右键翻页（最后一页翻回第一页），报 `block_change`。包不能引用引擎的 `vibrations.gd`，所以 `_vibrate` 自己查 `rule("vibration_frequencies")` 后直接发 `vibration` 事件。`m3_behaviors.gd`：`_prime_tnt` 报 `prime_fuse`。`rules/rules.json`：11 个新键与各自的 `_source_*`；`redstone_tags.signal` 改成八个方块的数组；`redstone_signal_strong` 加标靶 `wire`、阳光探测器 `none`、陷阱箱与两种幽匿感测体 `down`、tripwire 钩 `attach`；`redstone_reactors` 加铜灯（`toggle`，`power_prop: powered`）；`redstone_nonconductors` 加铜灯；`block_shapes` 加 `daylight`（高 0.375）、`sensor`（底座加两片按 `sculk_sensor_phase` 挑的触须）、`sensor_calibrated`（底座加按 `facing` 挑的条纹面）、`tripwire_hook`（按 `facing` 预画的板、柄、钩三段）、`tripwire`（按四向连接挑的线段）。

烘焙：`tools/bake-vanilla-blocks.mjs`（`SENSOR_BLOCKS` / `SENSOR_ITEMS`：标靶、阳光探测器、陷阱箱、铜灯、两种幽匿感测体、tripwire 钩、tripwire、铜块与紫水晶碎片、书与笔、成书；`PROPERTIES` 给 `water_cauldron` 加 `level`、讲台加 `has_book` / `powered`；`BLOCK_OVERRIDES` 定各自的碰撞盒——原版数据里 tripwire 钩与 tripwire 的碰撞形状是空的（与按钮、拉杆一样），没有可抄的；`ITEM_OVERRIDES` 让线放下成 tripwire；`SOUND_OVERRIDE`），`tools/bake-vanilla-recipes.mjs`（8 条新配方：标靶、阳光探测器、陷阱箱、铜块、铜灯、校准幽匿感测体、tripwire 钩、书与笔；普通幽匿感测体原版只能精准采集），`tools/bake-block-atlas.mjs`（新块排在末尾，旧槽位不动：500 → 536；陷阱箱的开屏图标取 `trapped.png` 合成）。方块 227 → 236、物品 345 → 356、配方 287 → 295。重跑方块烘焙会把 `bake-manifest.json` 整表重写，语言 / 声音 / 结构的 5 条指纹按磁盘内容补回（与前几票同一回事）。

### 测试资产

`test_redstone_sensors.gd`（新，13 例，全部走真实刻循环）：`test_sensor_blocks_items_and_recipes_are_registered`（八种新方块各带物品、紫水晶碎片 / 书与笔 / 成书三种物品、七条配方都在包里；陷阱箱 27 格开 chest 屏；铜灯点亮发光 15、幽匿感测体发光 1；钩子的碰撞盒贴附着块；阳光探测器高 3/8）、`test_target_emits_by_hit_distance_and_holds_twenty_ticks_for_arrows`（正中 15、箭 20 刻、贴着的线拿到 15、相邻的灯不亮、侦测器发脉冲；偏离 0.4 格 → 3；喷溅药水 8 刻归零）、`test_target_powered_by_other_redstone_feeds_mechanisms_but_not_dust`、`test_copper_bulb_toggles_on_each_rising_edge_and_reads_fifteen_when_lit`、`test_comparator_reads_measurable_blocks_and_reads_through_a_solid_block`、`test_lectern_reports_its_page_and_pulses_two_ticks_when_turned`（六组页码折算、翻页 2 刻脉冲、手持成书放上）、`test_daylight_detector_follows_time_weather_and_sky_and_inverts_on_use`（只在 20 的整倍数更新、正午 15、午夜 0、时刻 22800 晴 2、雨 12、雷 10、盖住后下降、右键倒置、没有曲线表输出 0）、`test_trapped_chest_powers_while_a_player_has_it_open`、`test_tripwire_hooks_power_while_an_entity_touches_the_line`（回路识别、钩子 15 且只强充能附着块、实体离开后 10 刻的整倍数断电、剪刀剪断不触发、破坏时 10 刻脉冲）、`test_sculk_sensor_hears_block_placement_with_distance_strength_and_cooldown`（3 格远 3 刻后到、距离 3 → 10、激活 30 刻、冷却 10 刻、激活期间的另一次振动被忽略、比较器读频率 13）、`test_sculk_sensor_range_strength_and_wool_occlusion`（8 格外收不到、8 格远下限 1、羊毛遮挡）、`test_calibrated_sculk_sensor_filters_by_its_input_side`（输入侧 15 时频率 13 被滤掉、频率 15 通过、激活 10 刻、断电后任何频率都收）、`test_vibration_event_is_emitted_by_engine_actions`。

`test_t3_zero_pack.gd` 零包缺省表多 11 个键。`test_t4_trial_pack.gd::test_event_payload_types` 多一行 `vibration`（T4 要求 `EVENTS` 里每个事件都有一行类型化断言，新事件漏了就会在全量里变红）。`test_m7_endgame_e2e.gd` 的图集方块数断言 227 → 236（多出的 9 块写进分项）。`test_atlas_animations.gd` 的图集余量断言 500 → 400（按设计多了 36 槽，余 488）。`test/mc-engine/godot-headless.test.js` 登记 `test_redstone_sensors.gd`（权重 8；它不动共用存档目录，所以不在 `SHARED_USER_DIR` 里）。`test/mc-engine/t1-api-registry.test.js` 的事件名表加 `vibration`。`test/mc-engine/redstone-zero-content.test.js` 的文件清单加 `vibrations.gd`。

写这类用例的几条经验：(1) 比较器读哪一格：引擎里 `facing` 是输出方向，背后那一格是 `pos − facing`——在 z = 9 读 z = 8 的方块要写 `facing: south`；(2) 拉杆 → 方块 → 比较器 → 线是三跳，动作之后至少过 4 刻再断言；(3) 阳光探测器要真实天光：`_begin()` 之后按 `test_light_incremental` 的做法重算高度图并跑一遍 `sky_apply` / `sky_spread`；(4) 箭与药水要在已加载的区块里生成（z 用 6.5，不是 63.5），命中直接调 `_projectile_hit`；模拟实体离开用 `collision_layer = 0`——改 `global_position` 不等物理帧不生效；(5) 校准款的用例里，拉杆断电自身的振动（频率 9）会先激活传感器，要等它 26 刻冷却完再摆下一次振动；(6) 陷阱箱开局第一次结算会写 `power` 0，断言「还没有数据」要用 0 而不是 −1；(7) 箭与药水的配方要按 9 格网格写。


## 增量模块说明（2026-12-21：红石线收口验收——带电记忆与保持期随存档走、容器变化唤醒比较器、侦测器不看活塞动作）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「红石线收口验收」一节。公开面：没有新的公开成员、钩子、事件与 `rule` 键（`godot/api_registry.json` 多一条 `changes_wp13` 注记，T1 实测 M 195 / N 28 / D 56；T8 基线不动）；方块数据的保留键多 `mc:fed` 与 `mc:triggered`，`mc:tick` 多一种计时 `detector_off`（API 侧见 [engine-api](engine-api-v0.1.md) v0.1.37 行）。逐元件的现状与仍有差异的取舍见 [redstone-completeness-plan](redstone-completeness-plan.md) §10。

### `godot/mc_engine/internal/redstone_runtime.gd`（带电记忆、探测轨保持期、活塞动作静默）

职责: 反应方——`_reactor` 判沿用的「上一次供电」先看内存 `_react_power`，没有就读方块数据 `mc:fed`，再没有按 0（新放下的方块）；每次判定后 `_store_fed` 把当前供电写回（值没变不写），双格方块的另一半也写一份。`scan_column` 扫到反应方时 `_seed_memo`：内存里没有记忆就按 `mc:fed` 补，旧档没有这个键就按扫描那一刻的供电补（线上的电此时还没传开，所以旧档里由线供电的反应方仍可能在读档后多触发一次，旧档只有这一次）。发射器 / 投掷器——`_container` 的 `was` 先看内存 `_was_powered`，没有就读 `mc:triggered`，再没有就取当前供电（新放下的与旧档里的发射器都不会在第一步误触发）；变了才写回。探测铁轨——`_detectors_tick` 对车在格上的探测轨：没带电就置 `powered`（数据与属性都写）、`wake_around`、排 `detector_off` 计时（`detector_rail_hold_ticks`）；已带电的只在计时快到点（`_due ≤ now + 1`）时续一期，所以车停在上面时每 20 刻写一次数据。`_run_timers` 先于 `_tick_carts`，`_detector_off` 用上一刻的 `_cart_live` 判格上还有没有车：有就续一期，没有就断电。`_rail` 对探测轨调 `_detector_watch`：带电、没有计时、格上没车（旧档读出来的，或车被清掉的）就排一期，到点断电。内存字典 `_detectors` 删除。活塞动作——`wake_moved(pos)` 是 `wake` 加 `_quiet[pos] = true`；`_extend` / `_retract` 在放、收活塞头之前给那一格打同样的标记。`_eval` 收尾统一走 `_after_eval(pos, now)`：有标记就 `_notice_observers(pos, now, silent = true)`，只刷新面向这一格的侦测器的 `_seen` 记忆、不排脉冲；标记用掉即删。空气格（`st == null`）那条路也走它。

interface: 新增 `wake_moved`（internal 文件里的入口，不计预算）；`_notice_observers` 多一个带缺省值的参数 `silent`；`_detectors_tick` / `_detector_off` / `_detector_watch` / `_hold_ticks` / `_store_fed` / `_seed_memo` / `_after_eval` 私有。

依赖: 无新增。

可测性: `tests/unit/test_redstone_live.gd` 的 `test_powered_dispenser_does_not_fire_again_after_save_and_load`、`test_powered_dispenser_in_an_old_save_without_mc_triggered_does_not_fire_on_load`、`test_detector_rail_hold_ends_on_time_after_save_and_load`、`test_container_change_updates_the_comparator_behind_it`、`test_piston_motion_does_not_trip_an_observer`、`test_piston_head_in_the_watched_cell_does_not_trip_an_observer`；`tests/unit/test_redstone_io.gd` 的 `test_powered_note_block_does_not_play_again_after_save_and_load`、`test_powered_note_block_in_an_old_save_without_mc_fed_does_not_play_on_load`。

禁止事项: `_notice_observers` 对每一次求值都调（`_QUIET` 只管 `_fan_out`），侦测器看得见所有格的变化；要让它看不见某一类变化，只能在求值收尾处按标记静默，并且静默时仍要刷新它的记忆——不刷新的话，被活塞推进来、又被外力拿走的方块不会再触发它。侦测器的延迟 2 刻加上编辑在刻末结算，一次改动之后要到第 4 刻才看得到输出，采样窗口至少 6 刻；本票第一次改坏验证有两处因为窗口只有 4 刻被漏成绿的。新放的方块没有 `mc:fed` / `mc:triggered`：反应方按 0 起算（放在带电的位置上会触发一次），发射器按当前供电起算（不会误触发）。

### `godot/mc_engine/public/mc_world.gd`（容器变化唤醒、活塞移动的编辑原因）

职责: `_watch_container(pos, inv)` 给容器库存的 `changed` 信号接一个回调，库存一变就 `_redstone.wake(pos)`——这一格（箱子、漏斗这类被当成导体的方块）求值时 `_relay` 把两格内的已登记格子带动重算，背后的比较器（含隔着一个实心方块的）由此更新。`get_container` 新建库存与 `_containers_decode` 读档重建库存两处都接。先前试过 `wake_around`（一次 7 格）：150 个漏斗同时存取时脏格数超过 `redstone_updates_per_tick`（256），`test_many_hoppers_run_at_full_speed_every_tick` 变红；只唤醒自己这一格就够。`_flush_edits` 里 cause 是 `moved` 的编辑走 `wake_moved`，其余照旧 `wake`。

interface: `_watch_container` 私有。

依赖: `McInventory.changed`。

可测性: `tests/unit/test_redstone_live.gd::test_container_change_updates_the_comparator_behind_it`（放一组 → 1、隔着石头也更新、拿走 → 0）。

禁止事项: 不要在这里 `wake_around`：漏斗每次转运都改两边的库存，150 个漏斗同刻工作时每刻多出几百个脏格，会把红石的每刻结算预算挤占成降频。

### `godot/mc_engine/internal/block_updates.gd`（同种叠放）

职责: `stacked_same(pos, def, world)`——`support = floor` 且正下方是同一种方块即算有支撑；`_supported` 在门与床的上下半之后查它。清单 R2 由此修掉：竹子第二节起此前被判「无支撑」，邻格一变就脱落。

interface: 新增 static `stacked_same`，internal。

依赖: 无新增。

可测性: `tests/unit/test_block_updates.gd::test_bamboo_stacks_on_bamboo_and_falls_when_its_soil_goes`（旁边两格都变了、两节竹子都在；泥土没了两节一起掉、掉落物合并成一栈）。

禁止事项: 放置路径（`public/mc_player.gd::_place_supported`）没有改，把竹子放在竹子上仍然被拒；仙人掌「两侧不能有实心方块」的原版规则也没有做。

### `godot/mc_engine/public/mc_entities.gd`（卸包释放模型模板）

职责: `_rollback` 从 `_visual_cache` 移除某种实体的模板节点之前先 `free()`（先 `is_instance_valid` 再 `is`）；此前只移除不释放，每次卸包漏一个 `visual` 节点和它的三个子节点，端到端用例每个用例后的 Orphans 计数里看得到（48 个）。修后同批 17 个套件 0 个 orphan。

### 测试资产

`tests/unit/test_redstone_world_e2e.gd`（新，9 例，登记进 `test/mc-engine/godot-headless.test.js` 的 `SHARED_USER_DIR`，权重 90）：真实开局的生存世界（`Mc.game.start_world`，seed 20261221、视距 2、存档槽 26），出生点旁铺一块离地两格的石台，方块由玩家经 `_try_place` 放下、拉杆 / 按钮 / 骨粉经 `_try_use`，每个装置在运行中 `Mc.save.save` → `Mc.game.end_world(false)` → `start_world(save_slot)`，读档后继续运行。九例：`test_survival_can_craft_every_redstone_part_used_by_the_devices`、`test_lever_button_and_plate_doors_with_lamps_survive_save_quit_and_reload`、`test_piston_door_and_sticky_pull_survive_save_quit_and_reload`、`test_repeater_chain_and_comparator_lock_survive_save_quit_and_reload`、`test_observer_bamboo_farm_feeds_hopper_and_chest_across_save_quit_and_reload`、`test_dispenser_fires_once_per_rising_edge_and_not_again_after_reload`、`test_minecart_station_detector_rail_powers_boost_rail_across_save_quit_and_reload`、`test_note_block_doorbell_rings_once_per_press_across_save_quit_and_reload`、`test_tnt_fuse_keeps_counting_after_save_quit_and_reload`。各例的布景与存档时机见计划 §10。

`tests/unit/test_redstone_live.gd` 67 → 73 例、`tests/unit/test_redstone_io.gd` 21 → 23 例、`tests/unit/test_block_updates.gd` 6 → 7 例（新增的用例见上）。`test_redstone_io.gd::test_fresh_note_block_does_not_play_where_a_tuned_one_was_removed` 的一处断言由「新放的音符盒方块数据为空」改成「没有 `note` 键」：引擎现在会在音符盒的数据里存 `mc:fed`，被测的行为（不凭上一块的记忆发声）没有变。

写这类用例的几条经验：(1) 读档的加载期间世界在走（清单 E26）：要断言读档瞬间的状态，就把存档、退出、读档期间的物理帧率降到 1 Hz，`start_world` 返回后先断言再快进；本证实测这段只走 1–4 刻，10 Hz 时走 6–7 刻。(2) 时钟每 3 个物理帧一刻，实体的速度是「每刻位移 × 20」换算成每秒，只在 60 物理帧下成立（CAP-34）：240 物理帧下矿车每刻只走四分之一的路程，20 刻的保持期盖不住加速段；要看实体运动就回到 60。(3) 随机刻是概率：农场用 1920 物理帧快进等竹子长高（期望两千刻左右），上限 9000 刻；断言用相对值（读档前的件数记下来，读档后要求多于它），不要写死「读档后正好 1 件」——存档前后多走的那几刻里农场可能又收一节。(4) 压力板靠物理查询：玩家传送上去、读档落回，都要等物理帧重算，门会先关后开，断言要等板重新按下。(5) 面向小麦的侦测器在播种那一下就会触发活塞（原版亦然），骨粉农场做不成；竹子是包里唯一会往上长的作物，侦测器对着将要长出的第三节那一格，活塞也对着那一格，掉落物穿过没有碰撞的竹子落到平台上，漏斗嵌在平台里。(6) 引擎里侦测器的 `facing` 是输出方向，它看的是 `pos − facing` 那一格；用例里要「看 z = 8」就把侦测器放在 z = 9、`facing: south`。(7) 比较器读容器的满度是 ⌊1 + 14 × 各格满度之和 ÷ 格数⌋：27 格的箱子里 6 组石头是 4、8 组是 5，密码锁的三个数按这个算。(8) 玩家放置的朝向（E17 仍在）：活塞、发射器、漏斗、中继器、比较器、侦测器的 `facing` 是视线的反向，门与视线同向，贴墙按钮背对着被点击的面；要让活塞朝东就朝西看。(9) 存档前射出去的箭不随存档走（清单 D12），发射器用例里读档后场上的箭从 0 起算，判断「有没有误触发」看库存数。(10) `after_each` 先 `await Mc.game.end_world(false)` 再 `reset_all(self, true)`：直接硬重置真实开局的世界的那个版本，17 个套件同进程跑时崩过一次（堆损坏，0xC0000374），之后十几次没有复现。

## 增量模块说明（2026-12-21：死亡屏死因提示）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「死亡屏死因提示」一节。公开面：无新增公开成员、事件与 `rule` 键（`godot/api_registry.json` 只多一条 `changes_death_message` 注记，T1 实测 M 195 / N 28 / D 56；T8 基线不动）；新增 1 个不计预算的钩子 `death_message` 与玩家 meta `death_cause`，API 侧见 [engine-api](engine-api-v0.1.md) v0.1.38 行。

### `godot/mc_engine/public/mc_player.gd`（死因快照）

职责: `damage` 的致死分支把致死一击的 `source` 交给私有 `_die(source)`，`_death_cause_of(source)` 折成快照写进玩家 meta `death_cause`（`kind` = source.kind；`attacker_id` = 有效 `McEntity` 攻击者的 `def.id`，玩家 / 非实体 / 已释放为空串；`projectile` = 布尔），写在 `died` 与 `player_died` 派发之前；`request_respawn` 开头摘掉该 meta。快照只存 id 不存节点引用，攻击者在死亡后紧接着 despawn 也不影响死因。

interface: 无新增公开成员；`_die` / `_death_cause_of` 私有。

依赖: `McEntity.def.id`（无新增 import）。

可测性: `tests/unit/test_death_respawn.gd::test_death_screen_shows_cause_and_clears_on_respawn`（先受一次非致命摔伤，再被僵尸近战打死：meta 与 `Cause` 行都是后一击的僵尸；重生后 meta 清除）。

禁止事项: 不要在 `player_died` 事件载荷里加死因参数（既有订阅者只收 1 个参数）；不要再存一份 `McEntity` / `McPlayer` 引用；引擎不解释 `kind` 的中文含义，也不出现实体译名。

### `godot/mc_engine/internal/hud/hud_death.gd` 与 `godot/mc_engine/public/hud/death_base.tscn`（死因行）

职责: 基场景在 `Title` 与 `Score` 之间新增 `Cause` Label，`_ready` 先清空并隐藏；`bind(player)` 调 `_apply_cause`：读玩家 meta `death_cause`（没有则空字典），取 `Mc.hooks.get_hook(&"death_message")` 调 `(player, cause)`，返回非空串才显示并填入文本；`unbind` 清空隐藏。两套皮肤只改 `Cause` 的位置与字体：桌面用 `font_text` 12px 的 `ls_cause`，标题 `-86..-54`、死因 `-50..-34`、分数 `-30..-8`、重生钮 `-4..27`、退出钮 `31..62`；触屏标题 `-95..-72`、死因 `-70..-54`、分数 `-52..-29`、重生钮 `-28..20`、退出钮 `21..69`（按钮 48px 高，整块在 `BEDROCK_SAFE` 内）。`Cause` 宽度桌面 ±140、触屏 ±120，居中。各 Label 的矩形高度按实际字体行盒留足（桌面分数 22、按钮 31；触屏标题与分数 23），否则 Label / Button 的最小高度会把自身撑高压到下一件。

interface: 无新增公开成员；`bind` / `unbind` 口径不变。

依赖: `Mc.hooks.get_hook(&"death_message")`（公开面）；不引用任何 `death.message.*` 文本键。

可测性: `tests/unit/test_vanilla_hud.gd::test_death_cause_layout_orders_title_cause_score_buttons`（两套皮肤节点顺序、矩形互不相交、触屏安全区）与 `test_death_respawn.gd::test_death_screen_shows_cause_and_clears_on_respawn`（`Cause` 文本）。

禁止事项: 引擎不得写死任何死因文案或实体译名（零包无此钩子时死因行保持隐藏）；不要把死因行挪到按钮后面或压住标题 / 分数；`hud_death.gd` 仍不挂皮肤脚本、不轮询。

### `godot/packs/vanilla/vanilla_pack.gd` 与 `godot/tools/bake-vanilla-lang.mjs`（包侧）

职责: `_setup` 注册 `death_message` 钩子，`_teardown` 重置句柄。`_on_death_message(player, cause)` 在 cause 为空时返回空串；否则按 `kind` 分派：`fall` 高处摔落、`drowning` / `drown` 淹死、`starvation` / `starve` 饿死、`lava` 岩浆、`on_fire` / `fire` 烧死、`in_wall` / `suffocation` 闷死、`void` 虚空、`cactus` 仙人掌、`freeze` 冻死、`lightning` 闪电、`magic` 魔法、`explosion` 按攻击者给「被 X 炸死了」（creeper 等实体译名；TNT / TNT 矿车专句；无攻击者「你被炸死了」）、`attack` / `mob_attack` 按攻击者给「被 X 杀死了」或投射物「被 X 射死了」（羊驼唾沫、女巫药水、蜜蜂蜇、河豚刺、山羊撞有专句；无攻击者「你被杀死了」/「你被射死了」）、未登记 kind 兜底「你倒下了」。实体译名查 `TranslationServer.translate("entity." + id.replace(":", "."))`，查不到时退回无名字的通用句。所有文案键 `death.message.*` 加在 `bake-vanilla-lang.mjs` 的 `EXTRA_ZH`（含带 `%s` 的模板），重烘 `packs/vanilla/lang/zh_cn.po` 与 `bake-manifest.json` 的 sha1。

interface: 无公开 API 变化；钩子签名 `(player, cause: Dictionary) -> String` 见 engine-api §3.11。

依赖: `Mc.hooks`、Godot `TranslationServer`；不引用 `mc_engine/internal/`（T2 / T8）。

可测性: `tests/unit/test_death_respawn.gd::test_death_message_table_is_second_person`（25 组 kind / 攻击者 / 投射物 → 文案，含空 cause 与卸包后钩子撤回）、`tests/unit/test_vanilla_hud.gd::test_hud_translation_keys_localized`（全部 `death.message.*` 键有译文）。

禁止事项: 文案不要写回引擎；`death.message.explosion.mob` 用实体译名拼「炸死了」时 TNT 不能走模板（`entity.minecraft.tnt` 叫「被激活的TNT」，会拼出「你被被激活的TNT炸死了」），所以 TNT 有独立键；`death.message.potion` / `spit` 同理避免不通顺的动词。

### 测试资产

`tests/unit/test_death_respawn.gd` 新增 `test_death_screen_shows_cause_and_clears_on_respawn` 与 `test_death_message_table_is_second_person`；`tests/unit/test_vanilla_hud.gd` 的 `_PAUSE_KEYS` 扩入 24 个 `death.message.*` 键，`test_menu_big_title_rects_fit_line_height` 的 death 列表加入 `Cause`，新增 `test_death_cause_layout_orders_title_cause_score_buttons`；`tests/gate/test_t4_trial_pack.gd::test_all_hook_signatures` 钩子数 13 → 14，补 `death_message(player, cause) -> String` 与 `cause` 三键类型断言。

## 增量模块说明（2026-12-23：待修清单 world 区——时钟归零、`tick` 事件、成对方块结算、传送等待、开局与 `ready_at` 的生命周期）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「待修清单 world 区收尾」一节。公开面无新增（T1 实测 M 195 / N 28 / D 56，T8 基线不动，不新增公开成员、事件、钩子与 `rule` 键）；既有成员的口径变化见 [engine-api](engine-api-v0.1.md) §3.3 `teleport`、§3.6 时钟、§3.1 `ready_at`、§3 `start_world` / `end_world` 与 §3.10 `tick` 行的同日注记。

### `godot/mc_engine/public/mc_clock.gd` 与 `public/mc_game.gd`（新局归零与计划刻清理）

职责: `McGame._do_start` 的新局分支在 `Mc.world._begin` 之前把 `Mc.clock.tick_count` 与 `time_of_day` 写回 0；读档分支不动，`McSave.load` 照旧在 `_begin` 之后写回存档里的时刻。`McClock._init` 订阅 `world_ended`，收到即清空 `_scheduled`。`McClock._tick` 发完 `tick` 信号后向事件总线发同源的 `tick` 事件 `[tick_count]`。

interface: 无新增公开成员；`tick` 事件早已在 `McEvents.EVENTS` 名表，载荷 `[n: int]` 不变。

依赖: `Mc.events`（`McClock` 在加载序里排在 `McEvents` 之后，`_init` 里可直接订阅）；`Mc.save` 读档的次序是先 `_begin` 后写时刻，不要调换。

可测性: `tests/unit/test_clock.gd::test_new_world_starts_at_default_time`（第二局从默认起始时刻开始、不继承上一局的午夜）与 `test_schedule_does_not_carry_into_next_world`（世界结束后上一局的计划刻不再触发）；读档恢复时刻沿用 `tests/unit/test_save.gd::test_save_roundtrip` 的「tick_count 恢复」断言；`tests/unit/test_events_hooks.gd::test_tick_event_follows_clock`（每刻一次、载荷等于当刻 `tick_count`）。

禁止事项: 不要把归零放进 `McWorld._begin`（读档也走它，而且单元测试大量直接调 `_begin` 并预设时刻）；不要再给时钟加第二张排程表；`tick` 事件的订阅者每刻都会被调用，重的活改用计划刻分片。

### `godot/mc_engine/public/mc_game.gd`（被打断的开局）

职责: 新增内部计数 `_start_run`，`start_world` 与 `_do_end`（保存成功之后）各加一。`_do_start(opts, shot, run)` 在每个 `await` 之后调 `_abandon_stale_start(run, shot)`，计数已变就 `shot.fail()` 并返回；`_wait_area_ready(center, radius, run)` 每等一帧查一次，开局作废时返回 false。开局被 `end_world` 或另一次 `start_world` 打断时，被打断的那次以 `done(false)` 收场，不再发第二次 `world_started`，也不会在下一局把出生区备齐时接着跑完。

interface: `start_world` / `end_world` 的 Signal 形状不变。

依赖: `McWorld.ready_at` 在世界结束后直接失败（见下一节），挂在 `ready_at` 上的开局协程一定会醒。

可测性: `tests/unit/test_game_start.gd::test_start_interrupted_late_by_end_world_fails`（开局后 12 帧打断）与 `test_start_interrupted_early_by_end_world_fails`（开局后 2 帧打断）；`test_second_start_without_end_fails_the_first`（连调两次 `start_world`、中间不 `end_world`，前一次以失败收场）。

禁止事项: 作废只认计数，不要比较 `_current_slot` 或世界种子；`_do_end` 的计数必须在保存成功之后才加，保存失败时世界照旧、进行中的开局继续。

### `godot/mc_engine/public/mc_world.gd`（`ready_at` 与成对方块的结算）

职责: `ready_at` 多一个前置判断：世界未开始或已结束（内部布尔 `_live`，`_begin` 置真、`_end` 开头置假）时不再登记等待，经 `_fail_ready.call_deferred(shot)` 直接 `done(false)`；`_put_column` 也置真（有列即活跃世界，直接放列的测试夹具照旧能等）。`_begin` 接手新世界时把表里残留的等待方延后以失败收场，不再静默清掉。`_flush_edits` 在第一遍扫描里找出同一批结算中成对出现的 `half` 方块（门、床、高植物）：两半都在、原因都是会掉落的（`player_break` / `entity` / `explosion`）时，把其中一半标成 `group` + `twin`——有一半是玩家砍的就保玩家那半，否则保先入队的那半；被标的一半不掉落、不扩组、不再追另一半。`block_edited` 两半照发。

interface: `ready_at` 的 Signal 形状不变；`block_drops` 钩子对同一次结算里的一对门只问一次。

依赖: `_BlockUpdates.twin_offset` 给出另一半的偏移；标记只改本批结算的字典，不写世界状态。

可测性: `tests/unit/test_spawn_point.gd::test_ready_at_retry_during_world_end_fails_fast`；`tests/unit/test_block_group.gd::test_explosion_twin_halves_drop_once` 与 `test_player_break_one_half_drops_once_and_removes_other`（只砍一半：掉一件、另一半跟着移除）；`tests/unit/test_basement_world.gd::test_home_interrupted_by_world_end_leaves_no_pending_wait` 保持通过。

禁止事项: 失败必须延后发（调用方拿到 Signal 才开始等，同步发会丢）；不要在 `_end` 的失败循环里再登记等待。

### `godot/mc_engine/public/mc_player.gd` 与 `internal/portal_runtime.gd`（传送的等待保护）

职责: `McPlayer.teleport` 复用重生的等待保护：落点区块没加载就置 `_respawn_hold` 并走 `_await_respawn_ready`，区块就绪再放开；`request_respawn` 不再自己算一遍，只补「切过层」这一个条件后交给 `teleport`。传送门在 `switch_layer` 成功后立刻把玩家 `teleport` 到目的点，等目的区块生成的那段时间玩家冻结在目的点，而不是留在旧坐标的已切走层里往下掉；抵达时再 `teleport` 进门内。

interface: `teleport(pos)` 签名不变，行为向 §3.3 已写的「内部 await ready_at，期间免物理」对齐；`/tp` 与传送门抵达都经这一个入口。

依赖: 流式加载（`Mc.game` 按玩家所在区块跟随）负责把落点区块变 READY；没有流式加载的测试世界里往未加载区块传送会一直冻结，测试要先放好列或走 `start_world`。

可测性: `tests/unit/test_commands_gamerules.gd::test_tp_to_unloaded_chunk_waits_for_ground`；`tests/unit/test_dimensions_portals.gd::test_portal_travel_holds_player_until_destination_ready`。

禁止事项: 不要给 `/tp`、传送门各写一套等待；实体那一半（`McEntity.teleport`）2026-12-24 起同样等区块，见下方同日条目。

### 测试资产

`tests/unit/test_clock.gd` 新增 2 例、`test_events_hooks.gd` 1 例、`test_block_group.gd` 2 例、`test_commands_gamerules.gd` 1 例、`test_dimensions_portals.gd` 1 例、`test_spawn_point.gd` 1 例、`test_game_start.gd` 2 例。传送门那条用例不要调高调度预算：预算高时目的区块几帧就生成完，不修也看不出下坠。

## 增量模块说明（2026-12-23：待修清单 save 区——卸载保留内嵌实体、未注册片段保留、调色板溢出拒绝写入、整存只写要写的列）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「待修清单 save 区收尾」一节。公开面无新增（不新增公开成员、事件、钩子与 `rule` 键；`godot/api_registry.json` 零改动）；既有成员的口径变化见 [engine-api](engine-api-v0.1.md) §3.7 `save()` 与 §3.1 `edit()` 的同日注记。存档格式与主版本号不变，旧档照常可读。

### `godot/mc_engine/public/mc_save.gd`（整存写哪些列、卸载时实体去哪、未注册片段）

职责: 整存（`_do_save`）不再重写全部 `modified` 列，只写两类：上一次落盘后又改动过的列（`save_dirty`），以及列文件里内嵌着实体、而这份清单和当前实体对不上的列。`_split_entities` 先按位置把存档清单分到各改动列，再逐列定是否重写，返回 `write`（本次要写的列）、`by_chunk`（随列文件内嵌的实体）与 `loose`（进 meta `entities` 的实体）：要写的列带着当前实体一起写；不写的列，实体已经原样在它的列文件里就不重复写，否则进 `loose`。没改动过的列照旧不写；`McWorld.set_biome` 改到已改动列的群系时也标 `save_dirty`（此前靠每次重写全部改动列才存得进去）。卸载（`_on_unload`）与整存走同一个编码入口 `_Codec.encode(col, col.file_ents)`：把这列文件里现有的内嵌实体清单原样写回去，一次原子写入，盘上的实体状态与上次整存一致。（2026-12-25 起内嵌清单改为现算，见文末「待修清单 D18」一节。同日起换目标整存——目标槽不是落盘状态所在的槽——不再只写这两类，内存里的已修改列全部重写，世界绑了槽时并把自己槽目录里的列文件复制到目标槽；写回同一个目标时照旧，见文末「待修清单 D19」一节。）读档（`load`）把 meta 里的 `fragments` 原样挂到世界 meta `loaded_frags`，整存时已注册片段照常调 `on_save`，没有注册的片段按原版本、原数据写回。

interface: 无新增公开成员；`save` / `load` 的签名与 Signal 形状不变。`_split_entities` 的返回多一个 `write` 键，`by_chunk` 只含本次要写的列。

依赖: `internal/chunk_column.gd` 的 `file_ents`（列文件里内嵌的实体清单）；`McWorld._begin` / `_end` 摘掉世界 meta `loaded_frags`。

可测性: `tests/unit/test_save.gd::test_resave_leaves_clean_column_files_untouched`（列文件里放记号，再整存两次记号还在）、`test_edited_column_lands_in_next_save`、`test_entity_leaving_clean_column_does_not_come_back`、`test_unload_keeps_embedded_entities_across_crash`、`test_unregistered_fragment_survives_resave`、`test_biome_change_lands_in_next_save`；`test_save_v2_migration_chunks` 与 `test_save_archive` 照旧。

禁止事项: 不要只看 `save_dirty` 就跳过列——内嵌实体会留在旧文件里，读档时复活或重复，不写的列的实体也会从存档里消失；不要在卸载时把当前实体写回列文件（meta 里可能已有同一份，会重复）；实体清单的比较走 `JSON.stringify`，别把运行期对象（`Vector3`）直接塞进清单。

### `godot/mc_engine/internal/chunk_column.gd` · `internal/chunk_codec.gd`（`file_ents` 与拒绝写入）

职责: 列多一个内部字段 `file_ents`：这列的存档文件里内嵌的实体清单，没有文件或没有内嵌实体时为空。`chunk_codec.decode` 从列文件取；`_do_save` 写列成功后记下；卸载时原样写回。`set_block` 改为返回 bool：区段拒绝写入时返回 false，且不回收区段。

interface: `file_ents`（内部字段，不出现在 public/ 签名）；`set_block` 返回 bool。

依赖: `section.gd` 的 `set_cell` 返回值。

可测性: `tests/unit/test_chunk_column.gd::test_edit_palette_full_keeps_block_and_fails`。

禁止事项: 不给这两个文件加 class_name；不改列文件的字节布局。

### `godot/mc_engine/internal/section.gd` · `public/mc_world.gd`（调色板溢出）

职责: 区段调色板写满 256 态后，`index_of` 对新状态返回 -1（仍只 `push_error` 一次），`set_cell` 保持原格子不变并返回 false；`McWorld.edit` 把失败传给调用方（返回 false，不标 `modified` / `save_dirty`、不入结算队列、不发事件），生成期那条与 `_fill_gen` 同样处理，`_fill_gen` 跳过该区段、不计入返回格数。

interface: `edit` / `fill` 签名不变；`edit` 多一种返回 false 的情形。

依赖: 无新增。

可测性: `tests/unit/test_section.gd::test_palette_overflow`（溢出格保持原方块、已有状态照常写入）。

禁止事项: 不要在溢出时写回索引 0；`_fill_gen` 拿不到索引时不要把 -1 写进 `ids`。

### `godot/app/play.gd`（关窗口先存档）

职责: 点窗口的关闭按钮时，世界进行中就先存档再退出。`enter()` 一开始把 `get_tree().auto_accept_quit` 设为 false 接管关窗；`_notification` 收到 `NOTIFICATION_WM_CLOSE_REQUEST` 调 `request_close()`：有玩家就先解除暂停，再 `await Mc.game.end_world(true)`，最后按 `quit_after_close` 退出。`world_ended`、进世界失败回到标题、场景卸载（`_exit_tree`）三处把关窗权交还缺省；建造模式活跃时 `request_close()` 直接返回，交给 `basement_flow`。

interface: `enter` 签名不变；场景脚本上多了 `quit_after_close`（缺省 true，用例把它关掉以免测试进程退出）与 `request_close()`，都不是 `class_name` 公开成员，不进 API 预算。

依赖: `Mc.game.end_world(save)` / `is_paused` / `resume`；`basement_flow.is_active`。

可测性: `tests/unit/test_play_scene.gd::test_window_close_saves_and_ends_world`、`test_window_close_saves_while_paused`；`tests/unit/test_basement_entry.gd::test_window_close_saves_normal_world_after_basement`。

禁止事项: 不要把接管挪回只在 `_ready` 里设一次——建造模式结束时会把它设回 true，之后开的普通世界就不再接管；`_exit_tree` 里的 `end_world(false)` 不要改成存档，走到它时要么世界已结束，要么是开局失败，没有东西可存。

### `godot/mc_engine/public/mc_entity.gd`（实体传送等区块就绪）

职责: `McEntity.teleport(pos)` 落点区块已加载（`McWorld.is_loaded`）时照旧立即到位；没加载时实体留在原地，往 `McWorld.ready_at(pos)` 挂一个一次性连接，区块就绪后落位。等待期间再调一次 `teleport`，旧的等待作废（按自增的 `_tp_wait_id` 认最新一次）；实体释放时连接随之消失；列被卸下或世界结束时 `ready_at` 发 false，等待作废，不重试。

interface: `teleport(pos)` 签名不变；落位逻辑拆到私有的 `_tp_land`。没有新的公开成员、事件或 `rule` 键。

依赖: 流式加载跟着玩家走，没有「请求加载某个区块」的公开入口；远处的落点要等玩家走近（或视距变大）才会就绪。

可测性: `tests/unit/test_spawn_point.gd::test_entity_teleport_waits_for_unloaded_chunk`、`test_entity_teleport_wait_cancelled_by_new_teleport`、`test_entity_teleport_wait_dies_with_entity`（后两条用 `Mc.game.set_view_radius` 扩大视距让远处区块就绪）。

禁止事项: 用连接而不是实体自己的协程去等 `ready_at`（连接挂在实体上，实体释放后不再触发；用例 `test_entity_teleport_wait_dies_with_entity` 实测无引擎错误）；不要给失败的等待加重试循环（世界结束后 `ready_at` 立刻返回 false，会空转）。

### `godot/mc_engine/public/mc_hooks.gd`（退出时放下回调表的静态引用）

职责: 进程退出时不再访问违例。`_ready()` 把回调表 `_entries` 交给三个内部脚本的静态变量保管（`rule_defaults._hook_entries`、`random_tick._rt_entries`、`spawn_engine._hook_entries`，它们只读这张表的长度来判断快表还有没有效）。回调表里只要有匿名函数，退出时它就被静态变量攥到脚本语言收尾才销毁，引擎在那一刻销毁匿名函数会访问违例（0xC0000005）。现在 `_exit_tree()` 先清空回调表与快表，再让三个静态变量改指空表，匿名函数在场景树还在时就销毁。

interface: 无新增成员；`_exit_tree()` 是生命周期回调。

依赖: 三个内部脚本的 `bind_entries` / `clear_fast_table` / `clear_filter` / `set_vanilla_fast`。

可测性: `test/mc-engine/exit-clean.test.js` 跑 `godot/tools/exit_probe.tscn`（登记一个匿名函数钩子、载入 vanilla、开世界后退出），断言退出码为 0 且引擎没有泄漏报告。

禁止事项: 不要把匿名函数放进任何会在进程退出后还活着的存储里（脚本的静态变量、引擎单例上的回调登记）；本机 Godot 4.7.2 headless 实测：普通方法、静态函数与 `bind` 出来的回调留到退出时销毁不崩，匿名函数会。钩子模块离树时清空回调表是有意的：测试里不要把它摘下树再挂回去。

### `godot/mc_engine/public/mc_entities.gd`（退出时释放模型模板）

职责: 预热建好的模型模板节点存在 `_visual_cache` 里，节点不计引用，卸包时 `_rollback` 会释放它们，进程退出时却没有人释放，引擎在退出时会报告若干实例与资源没释放。`_exit_tree()` 把缓存里的节点逐个 `free()` 再清空，与 `_rollback` 同一写法（先 `is_instance_valid` 再 `is`）。

interface: 无新增成员。

可测性: 同上，由 `test/mc-engine/exit-clean.test.js` 的「没有泄漏报告」断言守住。

禁止事项: 不要只 `_visual_cache.clear()`；那样模板节点会成为孤儿。

### `godot/mc_engine/internal/hud/item_stack_view_mc.gd`（触屏图标随格放大）

职责: `item_stack_view_mc.tscn` 改用的引擎子类（`extends "res://addons/wyvernbox/view_extra/item_stack_view.gd"`）。`update_stack(new_stack, unit_size, show_background)` 先走父类，再把 `%Texture` 的缩放乘上「格宽 ÷ 桌面格 18」（`unit_size.x / hud_layout.SLOT_PITCH`）；桌面格 18 px 缩放恒为 1，像素输出不变，触屏 28 / 32 px 格图标按 1.56 / 1.78 放大。

interface: `update_stack(new_stack, unit_size, show_background = true)`，签名同父类；无 `class_name`。

依赖: `godot/mc_engine/internal/hud_layout.gd`（`SLOT_PITCH = 18`）。

可测性: `tests/unit/test_item_display.gd::test_stack_view_icon_scales_with_cell_size`、`test_touch_inventory_item_view_scales_icon`。

禁止事项: 不要改父类的 `unit_size` 或 `Control.size` 去放大图标（槽宽由视图定）；缩放只乘在图标 `Sprite2D` 上，`show_background` 与空栈提前返回的分支照旧。

### 测试资产

`tests/unit/test_recipe_sweep.gd`（首批 4 例，第二批加 2 例，vanilla；下列条数为第二批后的现值）：每条有形配方（189 条）按自己的材料在 3×3、镜像、2×2 与标签成员逐个替换下都命中自己；每条无形配方（72 条）按顺序、逆序、贴角与标签成员替换都命中自己；每条熔炼配方的输入与每个燃料标签成员逐个可解析（煤可燃、石头不可燃）；配方产物数量在 1 到堆叠上限之间。`tests/unit/test_brewing_use_path.gd`（3 例）：玻璃瓶对满格水源走真实 use 路径装到水瓶（对岩浆不产瓶、空瓶不扣）、酿出的带 `splash` 标记的 `minecraft:potion` 右键投出 1 个喷溅实体并带效果载荷、不进入饮用进度也不返还空瓶。`tests/unit/test_item_display.gd`（首批 6 例，第二批加附魔译名 2 例后 8 例）：耐久条订阅 `item_damaged` 后条宽跟随磨损新比例（别的玩家事件不刷新、离树退订）、栈视图图标按格宽 / 18 缩放（18 / 28 / 32）、触屏背包热栏 28 格图标缩放、药水提示框走已有译文（未知 id 原样显示不露译键）。`tests/unit/test_item_drop_visual.gd`（4 例）：十字渲染方块（火把 / 树苗 / 菊 / 小麦种子等）掉落物是物品图标精灵且没有方块网格；立方体方块与非立方有 side 的方块仍是图集方块；非方块掉落物仍是图标精灵。

`tests/unit/test_vanilla_pack.gd` 新增 5 例（食物表四条新食物与两条修正、20 把工具的攻击伤害与攻速、幽灵羊毛移除与注册物品数（首批时 355 件，第二批注册 23 件后断言 378 件）、全部图标已加载且高 ≤ 16）；`test_recipes_match.gd` 新增 `test_fuel_by_tag_and_item`；`test_crafting_screen.gd` 新增 4 例（部分取走扣料、已付余量免费、关屏交出余量、右键拆半整组拿走）；`test_vanilla_lang.gd` 新增 2 例（前缀回退、全部注册道具显示名扫掠）；`test_food_eat.gd` 新增 5 例（创造模式进食不消耗、蜂蜜瓶满饥饿也能喝并给玻璃瓶、蘑菇煲留碗、普通食物满饥饿拒绝、创造模式蘑菇煲不给碗）；`test_elytra_and_bosses.gd` 新增 `test_elytra_does_not_wear_from_damage`；`test_block_drops.gd` 曾随 66940c59 新增的掉落等级闸门用例已随 e79cdf92 撤回（待修清单 E29，与零惩罚口径冲突）；`test/mc-engine/godot-headless.test.js` 的 `BASELINE_SEC` 登记四个新脚本权重 5 / 5 / 6 / 5 s。

`godot/tools/exit_probe.tscn` 与 `test/mc-engine/exit-clean.test.js`（全量 `npm test` 自动发现；起一个 headless Godot，约 7 秒；`GODOT_BIN` 缺失时跳过）：退出码为 0 且输出里没有 `leaked at exit` / `still in use at exit` 一类的报告。`tests/unit/test_status_effects_brewing.gd::test_brewing_modifier_extend_amplify_splash` 按新规格重写（断言 12 条变 32（GUT 计数；原来那条按代码数是 13） 条）。

`tests/unit/test_play_scene.gd` 新增 2 例（正常与暂停状态下关窗口都存档）；`tests/unit/test_basement_entry.gd` 新增 1 例（玩过建造模式再开普通世界仍接管关窗）；`tests/unit/test_spawn_point.gd` 新增 3 例（没加载时等待并在就绪后到位、新传送作废旧等待、实体释放后等待随之消失）。

`tests/unit/test_save.gd` 新增 6 例（卸载后崩溃实体仍在、未注册片段保留、没脏的列文件不动、存档后的改动落盘、存档后的群系改动落盘、实体离开后不复活）；`test_chunk_column.gd` 1 例；`test_section.gd` 的 `test_palette_overflow` 按新契约改写两条断言并补三条。

## 增量模块说明（2026-12-24：道具体检第二批——右键穿甲 / 滑翔损耗 / 蜂蜜瓶 40 刻 / 耐久条全格 / 触屏创造目录 / 附魔译名 / 容器返还 / 工具磨损 / 材料注册与死配方 / 剪哞菇）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「道具体检第二批」一节。公开面无新增（T1 实测 M 195 / N 28 / D 56，T8 基线不动，不新增公开成员、钩子与事件；`godot/api_registry.json` 零改动）；新增 4 个 `rule` 键（`eat_ticks_items`、`elytra_glide_wear_ticks`、`elytra_glide_wear`、`craft_container_items`），既有成员的口径变化见 [engine-api](engine-api-v0.1.md) §3.11 `rule` 行、`use_item` 钩子行与 §9 的 v0.1.43 行。逐条现状见待修清单 C26 / C27 / C28 / C29 / D14 / F19 / F20 / F21 与 CAP-15 / CAP-19 / CAP-21。

### `godot/mc_engine/public/mc_player.gd`（右键穿甲 · 滑翔损耗 · 蜂蜜瓶 40 刻）

职责: 三处都只走规则表，引擎不出原版 id。① `_try_use` 在 use_item 钩子没消费之后、放块之前调 `_equip_held`：物品定义 `tool.type == "armor"` 时按 `tool.slot` 在常量 `_ARMOR_SLOTS`（helmet / chestplate / leggings / boots）里的序号找盔甲格，格空才穿一件、手持栈减一，穿上即本次右键结束；格已占或不是盔甲就照旧往下走放块。② `_glide_tick` 滑翔期间累计 `_glide_wear_ticks`，每满 `rule("elytra_glide_wear_ticks")` 刻对胸甲位 `_hurt_stack` 扣 `rule("elytra_glide_wear")` 点；`_glider_usable`（胸甲位是 `rule("elytra_item")` 指定的物品，且 damage < 耐久上限 − 1）同时供 `_can_glide` 与扣耐久用，所以只剩 1 点时既不能再起滑、也不会再扣。③ `_eat_tick` 开吃时的刻数取 `_eat_ticks_for`：`rule("eat_ticks_items")` 里有该物品用它的值，否则 `rule("eat_ticks")`。

interface: 无新成员（`_equip_held` / `_glider_usable` / `_eat_ticks_for` 是私有函数）。

依赖: `internal/rule_defaults.gd`（`Rule.read` / `Rule.value`）、`Mc.items.get_def`（`tool` 表与耐久上限）、既有事件 `item_damaged`。

可测性: `tests/unit/test_equipment_combat.gd::test_right_click_equips_armor_into_empty_slot`、`test_right_click_armor_keeps_hand_when_slot_taken_or_not_armor`；`tests/unit/test_elytra_and_bosses.gd::test_glide_wears_elytra_once_per_second`、`test_glide_wear_stops_at_one_durability_left`、`test_one_durability_elytra_cannot_glide`；端到端 `tests/unit/test_boss_fight_live.gd` 两例（每秒 1 点、只剩 1 点停滑）；`tests/unit/test_food_eat.gd::test_honey_bottle_takes_40_ticks`。

禁止事项: 不要加「格已占就换装」（原版只在格空时穿，换装走背包屏）；`elytra_glide_wear_ticks` 为 0 表示滑翔不损耗，不要退化成每刻扣；`_glider_usable` 的门槛是「damage < 耐久上限 − 1」，写成「< 耐久上限」就还能带着最后 1 点滑。

### `godot/mc_engine/internal/hud/hud_durability.gd` · `internal/hud/item_stack_view_mc.gd`（耐久条画在所有受损道具上）

职责: `hud_durability` 建快捷栏 9 组「黑底轨 + 彩条」（`_tracks` / `_bars` / `_ratios`），受损才显示，`item_damaged` 到达时刷新；颜色 `bar_color(ratio)` = HSV（色相 = 比例 ÷ 3），满绿到空红。画法收成五个静态助手 `damaged_data(item_id, data)` / `ratio_data` / `bar_color` / `bar_size(full, ratio, snap)` / `style_bar(track, fill, rect, ratio, snap, scale)`，格子视图复用同一套。`item_stack_view_mc.update_stack` 在父类画完后按 `extra_properties.mc_data.damage` 给这一格画黑底 + 彩条，几何按格宽 ÷ 18 缩放并取整（`snap`），桌面 18 px 像素输出不变，触屏格随格宽变宽。

interface: 无新成员（internal 脚本上的静态函数，无 `class_name`）。

依赖: `internal/hud_layout.gd`（`durability_rect` / `touch_durability_rect` 与 `_ICON`、`_DUR_INSET`、`_BAR_H` 等几何常量）。

可测性: `tests/unit/test_durability_bar.gd`（7 例：未选中格也画、`item_damaged` 当刻刷新、色带绿 → 黄 → 红、格子的条按比例定色与宽、随格宽缩放、背包屏各区与容器屏两侧都画）；实拍 `.scratch/mc-engine/hud-shots/hud_inventory_durability.png`、`hud_touch_inventory_durability.png`。

禁止事项: 快捷栏层不要回到只读 `selected_slot`；格子视图只认自己那一栈，不要去绑玩家；`style_bar` 的 `scale` 只乘条的几何，不要改父类的 `unit_size` 或 `Control.size`。

### `godot/mc_engine/internal/hud/hud_creative.gd` · `godot/packs/vanilla/hud/bedrock_touch/creative.tscn`（触屏创造目录）

职责: 触屏目录每页 5 × 1（`_TOUCH_ROWS` 2 → 1）。皮肤场景重排为 顶栏 48（上一页 / 下一页 / 页码 / 快移 / 关闭）+ 目录行 48 + Main 54 + Hotbar 18，搜索框放在 Main 行右侧，全部落在安全区内、互不重叠；`_rebuild` 在触屏下标题只写「页码 / 总页数」。取舍：每页 10 → 5 件（378 件约 76 页），换来搜索、页码、背包两行与快移同时可见。

interface: 无新成员；`page_size` / `page_count` / `page_items` / `set_filter` / `turn_page` 口径不变，触屏取值变为 5。

可测性: `tests/unit/test_hud_touch_creative.gd`（4 例：搜索框 / 页码 / Main / Hotbar 可见且在安全区内、搜索过滤目录、翻页钮翻页、Hotbar 行显示并切选中格）；`tests/unit/test_hud_trade_creative.gd` 的触屏页大小断言 10 → 5；实拍 `.scratch/mc-engine/hud-shots/hud_touch_creative.png`（安全区带内整块改写 0 块）。

禁止事项: 别在皮肤场景里只把节点设回可见而不改矩形——基场景的矩形（9 × 3 的背包行按 28 px 格）在 272 × 168 的触屏面板里放不下、还压在翻页钮上；改布局要连 `hud_shot --scene=touch_creative --skin=bedrock_touch` 一起跑。

### `godot/mc_engine/internal/hud/hud_screen.gd` · `internal/hud/hud_enchanting.gd` · `godot/tools/bake-vanilla-lang.mjs`（附魔译名）

职责: `hud_screen._enchant_name(id)` 取译键 `enchantment.minecraft.<路径>`，TranslationServer 回键或给空串就回退原 id；`_format_tooltip` 的附魔行与 `hud_enchanting._refresh_offers` 的报价预览都走它。语言烘焙的 `KEY_RE` 多收 `enchantment.minecraft.` 前缀，zh_cn.po 多 44 键（共 3778 键）。

可测性: `tests/unit/test_item_display.gd::test_enchant_tooltip_shows_translated_name`、`test_enchant_tooltip_falls_back_to_raw_unknown_id`；`tests/unit/test_stations_hud_e2e.gd::test_03b_enchanting_offers_show_translated_names`。

禁止事项: 不要在 HUD 脚本里写附魔的中文名（引擎零内容，译名只走 TranslationServer，缺键回退原 id）；等级仍是阿拉伯数字，要改罗马数字得提示框与附魔台两处一起改。

### `godot/mc_engine/internal/hud/hud_crafting.gd` · `godot/packs/vanilla/vanilla_pack.gd`（合成与熔炉的容器返还）

职责: 合成侧见上文 `hud_crafting.gd` 条目的同日注记（三条产出路径按 `rule("craft_container_items")` 返还容器，放不下丢脚边）。熔炉侧在包里：`vanilla_pack.gd::_tick_furnace` 消耗燃料那一件时，燃料物品在 `rule("craft_container_items")` 表里就把对应容器放回燃料格（vanilla：岩浆桶 → 空桶）。

可测性: `tests/unit/test_crafting_screen.gd` 新增 3 例（取走糖留玻璃瓶、Shift 转蜂蜜块每次返还 4 个玻璃瓶、背包放不下丢脚边）；`tests/unit/test_furnace.gd::test_lava_bucket_fuel_leaves_empty_bucket`。

禁止事项: 容器返还只认规则表，不要在引擎里写「蜂蜜瓶 → 玻璃瓶」这类原版对应；返还进玩家背包走 `_player_inventory.add`（能堆叠、自己找空格），不要直接 `set_slot` 到某个格子。

### `godot/packs/vanilla/tool_wear.gd`（新）· `m3_behaviors.gd` · `m5_survival.gd` · `m8_ecology.gd` · `vanilla_pack.gd`（工具磨损收成一份）

职责: `static func wear(player, tool, n := 1)` 是包里唯一一份磨损实现：创造模式不掉、耐久 ≤ 0 的物品不掉、耐久附魔照掷（`_unbroken`，种子 = 物品 id + 当前 damage + 刻数）；扣完把新 damage 写回手持格并按引擎 `_hurt_stack` 的载荷发 `item_damaged(player, 快照, damage)`；扣到上限清空手持格并发 `item_broke(player, item_id)`。调用方：打火石生火与点 TNT（m3）、剪羊 / 剪哞菇 / 刷犰狳 / 锄地 / 点燃 TNT 矿车（m5）、剪蜂巢（m8）、点燃苦力怕（vanilla_pack）；m3、m5 原有的两份 `_wear_tool` 删掉。

interface: 无公开成员（`extends RefCounted`，无 `class_name`，包内 `preload` 取用）。

可测性: `tests/unit/test_tool_wear.gd`（7 例：剪羊扣耐久并发事件、剪哞菇扣耐久、剪刀用尽碎裂、刷犰狳扣耐久并在 0 时碎、点燃苦力怕扣打火石、创造模式不掉、剪哞菇按变体掉蘑菇）；`tests/unit/test_vanilla_m3_sandbox.gd` 两例（生火发 `item_damaged`、打火石第 64 次碎）。

禁止事项: 不要在包里再写第二份磨损——新工具一律调 `_Wear.wear`；`wear` 只动 `player.selected_slot`，调用时工具必须拿在主手；不要用 `tool.data` 原地改（镜像里的格子拿的是快照）。

### `godot/packs/vanilla/m5_survival.gd`（剪哞菇按变体掉蘑菇）

职责: 剪哞菇分支按实体数据 `variant` 掉 5 个红或棕蘑菇（`variant == "brown"` 掉棕蘑菇，其余掉红蘑菇）。原先固定掉没注册的红蘑菇，被 `_drop_item` 的注册守卫拦下，表现为什么都不掉。

可测性: `tests/unit/test_tool_wear.gd::test_shearing_mooshroom_drops_mushrooms_by_variant`。

禁止事项: 掉落物 id 必须是已注册物品（`_drop_item` 对未注册 id 静默丢弃）；新掉落要先确认 `Mc.items.has`。

### `godot/tools/bake-vanilla-blocks.mjs` · `bake-vanilla-recipes.mjs` · `bake-block-atlas.mjs`（注册 23 件材料，死配方不进产物）

职责: blocks 烘焙新增 `AUDIT_BLOCKS`（13 块：骨块、绿宝石块、青金石块、三种羊毛、三种粗金属块、红 / 棕蘑菇、白 / 黄染色玻璃）与 `AUDIT_ITEMS`（10 件：红砖、黏土、铁粒、金粒、下界砖与五种染料；黏土块原先只有方块没有物品），物品 355 → 378、方块 236 → 249。蘑菇进 `CROSS_FLOOR`（十字渲染、没有碰撞箱、要长在方块上），新羊毛进 `minecraft:wool` 标签与 wool 音效，染色玻璃走 glass 音效并透光，金属块走 metal 音效。recipes 烘焙在收完配方后加一道过滤：直引物品未注册、或标签里没有任何已注册成员的配方不进产物（本次 26 条），原因逐条追加进 `.scratch/mc-engine/recipes-skipped.md`。atlas 烘焙加 `AUDIT_BLOCKS` 一批，排在最后一波之后，既有格位不动（249 块 / 545 槽）。

可测性: `tests/unit/test_recipe_sweep.gd::test_no_recipe_needs_an_unregistered_ingredient`（修复前红：52 条死配方）、`test_items_that_had_no_live_recipe_now_have_one`；`tests/unit/test_vanilla_pack.gd::test_item_audit_batch_two_blocks_and_items_registered`；`tests/unit/test_m7_endgame_e2e.gd` 图集映射 249 块；blocks / recipes / atlas / lang 四个烘焙 `--verify`。

禁止事项: 新方块要同时进方块子集与物品清单，并在图集里有格，否则图标是空贴图；死配方过滤只认「材料是否注册」，不做可达性分析——纸、磨制安山岩、闪烁的西瓜片、嘎枝之心四件的唯一配方因材料没注册被挡在外面，生存里只能从结构拿（待修清单 C29）；`recipes-skipped.md` 是追加制，看最新一段。

### `godot/tools/hud_shot.gd`（截图工具）

职责: 新增 `creative` / `touch_creative` 两个场景；屏幕类场景的背包多放三把受损镐（铁镐 damage 1 / 150、石镐 damage 124），耐久条一眼可比；背景图改在开屏后把屏藏起来再抓；安全区带断言改成按 12 × 12 像素块统计，一块里 ≥ 60% 像素既不等于背景、也不等于背景压暗 50% 才算被改写——屏幕自带的 50% 黑色背幕不再误报；`--bg=<png>` 可另存背景图。四张实拍与断言输出登记在 `.scratch/mc-engine/hud-shots.md`。

禁止事项: 安全区断言不能回到逐像素比对（背幕会把整条带判成改写）；截图只在桌面 Godot 下跑，headless 抓不到图。

### 测试资产

`tests/unit/test_durability_bar.gd`（新，7 例）、`tests/unit/test_hud_touch_creative.gd`（新，4 例）、`tests/unit/test_tool_wear.gd`（新，7 例）。既有套件新增：`test_equipment_combat.gd` 2 例（右键穿甲）；`test_elytra_and_bosses.gd` 3 例与 `test_boss_fight_live.gd` 2 例（滑翔损耗）；`test_food_eat.gd` 1 例（蜂蜜瓶 40 刻）；`test_crafting_screen.gd` 3 例（容器返还）；`test_furnace.gd` 1 例（岩浆桶留空桶）；`test_item_display.gd` 2 例与 `test_stations_hud_e2e.gd` 1 例（附魔译名）；`test_recipe_sweep.gd` 2 例（无死配方、原无活配方的物品现在有）；`test_vanilla_pack.gd` 1 例与一批注册 / 放置 / 渲染 / 透光 / 音效断言；`test_vanilla_m3_sandbox.gd` 2 例（生火磨损与碎裂）；`test_hud_trade_creative.gd` 的触屏页大小断言 10 → 5；`test_m7_endgame_e2e.gd` 图集映射 236 → 249。`tests/unit/test_food_eat.gd::test_creative_food_eats_without_consuming`（第一批新写）的观察方式加固（acfbb76d，待修清单 TG-24）：创造模式吃完的下一刻立刻重新开吃，用例原先经 `_ticks(1)` 在渲染帧之后才读 `_eat_left`，主线程被抢占时一个渲染帧里补跑 4 步以上就读不到「进度归零」那一帧；改成每个物理步开头读一次，断言没动。写等待类用例时按这条来：要观察只持续一帧的状态，就在 `physics_frame` 上逐帧采样，不要在 `_ticks(n)` 之后隔着 `process_frame` 读。`test/mc-engine/godot-headless.test.js` 的 `BASELINE_SEC` 登记三个新脚本权重 3 / 5 / 1 s。

## 增量模块说明（2026-12-25：负载敏感用例加固第三阶段——可再生生物的出生列、物品合并格子表、测试等待口径）

### `godot/mc_engine/public/mc_save.gd` · `mc_entities.gd` · `internal/spawn_engine.gd`（可再生生物只在出生列会随档恢复时保留；不重写的列不重复写内嵌实体）

职责: 地形生成的被动动物群（`kind = mob`、不 `despawns`、没驯服也没标 `persistent`）在存档里按「可再生」处理：读档时它们所在的列如果重新生成就整群重来，所以整存时只保留会随列文件恢复的那些，其余丢弃，免得重复。判据原先取「它此刻站在哪一列」。羊会走动、会啃草（`grass_block → dirt`，cause `pack`，所在的列因此变成已修改）：一只离开出生列的羊站在别的已修改列里就被写进存档，而它的出生列没改过、读档时整群按种子照旧生成，于是多出一批（`test_spawning_passive::test_gen_passive_not_growing_across_reload` 在进程内压载下三次重进被动数 159 → 159 → 161，多出来的恰是存档前站在已修改列里的那 2 只；无压载下镜像同一流程是 159 → 159 → 159）。现在判「它的出生列会不会随档恢复」：`spawn_engine._spawn_group` 在生成期给每只写 `data["mc:gen_home"] = [cx, cz]`；`McEntities._entry_of` 把它抄到存档条目的 `gen_home`；`McSave._split_entities(list, cols, slot, layer)` 只在出生列在内存里且已修改、或不在内存里但有列文件（`_Format.has_committed`）时保留可再生条目，否则丢弃。出生列没改过 = 读档时整群重新生成，条目必须丢；出生列改过 = 那一列从文件恢复、不再生成，条目必须留（丢了就再也不会有）。没记 `gen_home` 的旧条目沿用旧规则（按所在的列判）。`_do_save` 把当前槽号与层传给 `_split_entities`，不在内存里的出生列按层查列文件。同一函数里还修了一处翻倍：整存时没被重写的已修改列（既不脏、内嵌实体清单也与列文件里的相同），原先把列里的实体一律转进全局清单，可列文件里那份还在，下次读档实体翻倍——停着不动的矿车、生物同理，不只可再生生物（`test_gen_passive_not_growing_across_reload` 在四个 worker 并行的全量里红「首次 159，实测 163」，探针无压载复现：第 3 次重进时出生列 (-1,1) 的那个群从 4 只变成 8 只）。现在写回世界自己的槽时，只有列文件里本来没有内嵌实体（`file_ents` 为空）时才转全局清单；存到别的槽或世界没绑槽时维持旧行为（那一槽里未必有这一列的文件；2026-12-25 起绑槽世界换槽整存时列文件随整存复制到目标槽，内嵌实体不再转全局清单，世界没绑槽且连续存同一个槽时照旧，见文末待修清单 D19 一节）。

interface: 无公开成员变更。实体 `data` 多一个引擎保留键 `mc:gen_home`（§3.4 的保留键口径，包不要写它）；存档条目多一个可选键 `gen_home`，旧档没有它时按旧规则处理；存档格式号与片段版本不变。

可测性: `tests/unit/test_spawning_passive.gd` 新增两例（`test_gen_passive_in_other_modified_column_not_duplicated`：把一只羊传送到放过石头的邻列，存档重进后被动数不增加，修复前红「160 期望 159」；`test_gen_passive_home_modified_column_keeps_herd`：出生列放过石头，重进后这群原样保留）；`tests/unit/test_save.gd::test_regen_entity_follows_home_column_state` 白盒覆盖 `_split_entities` 的五种情形（出生列在内存且没改过 → 丢弃、改过 → 保留、不在内存且没有列文件 → 丢弃、不在内存但有列文件 → 保留、没记出生列的旧条目按所在的列判）；`tests/unit/test_save.gd::test_unwritten_column_keeps_embedded_entries_out_of_loose` 白盒覆盖整存不重写列的情形（列文件已有同一条 → 不进全局清单、不重写；列文件没有内嵌实体 → 转全局清单不丢；内嵌实体变了 → 重写列文件；存到别的槽、世界没绑槽 → 照旧进全局清单；2026-12-25 起这后两条断言标为增量口径，换目标时列重写、实体随列内嵌，见文末待修清单 D19 一节），修复前红在第一条。

禁止事项: 不要回到「按所在的列判可再生」；`_split_entities` 的 `slot` / `layer` 要与 `_do_save` 正在写的槽和层一致，否则卸载过的出生列会被当成「没存过」而误丢。不要把没被重写的列里的实体再写进全局清单：没被重写就意味着列文件里已有同一条。

### `godot/mc_engine/public/mc_entity.gd` · `mc_entities.gd`（物品合并格子表：清场时清掉、合并前先验实例有效）

职责: 掉落物合并用的静态格子表 `McEntity._item_grid` 按当前刻重建。`McEntities._clear_all` 原先不清它；存档重进后 `Mc.clock.tick_count` 倒回，`_try_merge` 命中上一份世界的格子表（`_item_grid_tick` 恰好相等），把已释放的实体节点赋给 `McEntity` 类型的变量，报「Trying to assign invalid previously freed instance」（`test_day_one_loop::test_12_save_reload` 无压载偶发红）。现在 `_clear_all` 一并清 `_item_grid` / `_item_grid_tick`；`_try_merge` 先判 `is_instance_valid` 再赋给类型变量。

interface: 无公开成员变更。

可测性: `tests/unit/test_item_entity.gd::test_merge_tolerates_freed_grid_entry`（修复前红：Unexpected Errors「Trying to assign invalid previously freed instance」；修复后 15/15，进程内压载 150ms 下 15/15）。

禁止事项: 给 `McEntity` 类型变量赋值前先验实例有效；静态缓存（`_item_grid` 这类）要在 `_clear_all` 里一起清。

### `godot/mc_engine/internal/audio_pool.gd`（离树时停掉全部播放器并等音频线程收尾）

职责: 音频池原先没有离树收尾，播放器靠节点析构去停。进程在世界还开着、背景音乐正在播时退出，Godot 会偶发报告退出泄漏，对象都是 BGM 的 OGG 播放对象（`AudioStreamPlaybackOggVorbis`、`OggPacketSequencePlayback`、`OggPacketSequence`、`AudioStreamOggVorbis`）。用同一个退出探针做对照实验（2026-12-25）：不停直接退出 3 次里 3 次泄漏；只等 60 毫秒不停 3 / 6；停了立刻退出 1 / 6；只在离树时停、不等 3 / 6；停了再等 10 帧 0 / 6；不播音乐 0 / 6。数据说明 `stop()` 之后音频线程还要再混约两拍才放开播放对象，拆树前不留这段时间就漏（这一句对机制的表述是推断）。现在 `_exit_tree` 先杀掉 BGM 渐隐、淡出与循环音的补间，停掉池下全部 `AudioStreamPlayer` / `AudioStreamPlayer3D` 并把流置空，再等混频计时（`AudioServer.get_time_since_last_mix`）回落两次，最多轮询 20 次、每次 8 毫秒。

interface: 无公开成员变更。池节点只在进程退出时随 `Mc.audio` 离树，这段等待只发生在退出路径上，上限 160 毫秒。等待用迭代次数封顶、用音频服务自己的混频计时判断，不读墙钟；轮询次数与间隔都是 T3 白名单里已有的数。

可测性: `tests/unit/test_audio.gd::test_pool_leaving_tree_stops_every_player`（新建音频池、两个播放器发声、把池移出场景树：都停了且不再引用音频流；修复前红）。退出本身的证据来自没有改动的 `tools/exit_probe.tscn`：无压载 20 次、60 个忙循环压载 5 次都没有泄漏报告，`test/mc-engine/exit-clean.test.js` 单跑 5 次全过。

禁止事项: 不要调用 `AudioServer.get_mix_count()`，4.7.2 没有这个方法，写了会让整个脚本解析失败、音频池变成空引用；不要用墙钟给这段等待封顶。

### 测试资产：等待口径（第三阶段负载敏感用例加固）

`tests/unit/fixtures/goal_fixture.gd` 的三件工具（ad1745d8）：`FX.ticks(node, n)` 等到 `Mc.clock.tick_count` 前进 n 刻、在计完第 n 刻那步之后的步首恢复；`FX.steps(node, n)` 恰好再走 n 个物理步；`FX.Hog` 是渲染帧内忙等的进程内压载夹具（一帧补跑多步，不用开一堆忙循环）。两条实测事实：时钟 1 刻 = 3 个物理步（`McClock.PHYSICS_FRAMES_PER_TICK`），玩家的玩法刻也是 3 步一循环、相位各自独立；`Input.action_press` 的「刚按下」只在调用之后开始的第一个物理步可见一次，在步首、步内、空闲帧调用都一样，引擎用 `_just_latched` 接住任意对齐，而 `Input.parse_input_event` 走缓冲，下一次帧首才派发。按这套口径加固的用例（断言都没放宽）：

- `test_audio_world.gd`（20020118）：清场改成遍历 `Mc.entities.all()`；换水后先等碰撞体跟上再数划水声。
- `test_spawn_point.gd`：`_wait_near` 原先数 1800 个物理帧，而流式加载按渲染帧推进，主线程被抢占时一个渲染帧补跑多步，1800 个物理帧只剩约 225 个渲染帧，远端区块还没就绪就超时（无压载下也要 1680–1682 个渲染帧才就绪）。改成「传送一到位就返回；到位前等到流式加载空闲（调度队列空且没有进行中的网格任务，连续 6 个渲染帧）即返回，兜底 18000 个渲染帧」。
- `test_light_incremental.gd`：`test_incremental_add_matches_recompute` 的计时各取 5 次最小再比，门槛不变；`_wait_drain` 改成连续 3 个不同的刻都满足「调度队列空、待处理编辑空、时钟计划空、邻居更新队列与延后队列空」才返回（原先数渲染帧、连续 6 帧空闲即可，同一帧内会重复计数，火把被悬空检查拆掉的前后各算一次空闲）。
- `test_day_one_loop.gd`：整套件用 `can_spawn` 包装钩子拒刷敌对生物（首日循环不考战斗；夜里地表天光 4，火把照不到的地方会刷僵尸 / 骷髅 / 苦力怕，⑨ 要站桩 22000 刻——进程内压载 60ms 下抓到过一次玩家在 ⑩ 开头已经死亡、被推离场地中心半格）。`_until` / `_hold_until` / `_press` 带每刻回调；② 砍树与 ⑤ 挖石按住攻击期间每刻重新瞄准（玩家被撞开、准星跳格会让挖掘进度清零）；`_stand_spot_for` 找不到等高站位时在 ±3 格、上下 2 格里找验证过的站位，找不到就跳过那棵树（原先盲传送到树基东侧、不验证，压载下红在「站位 … 落地」）；新增 `_clear_cell` 与 `_place_on`——每次尝试先清掉贴着场地中心的生物，玩家偏离中心超过 0.15 格就传送回去，再清目标格（向外扩 0.25）里的实体（活着的 `despawn(false)`、死亡动画期间的尸体直接 `_remove()`，投射物与掉落物一并清），等准星命中支撑格顶面且目标格没有实体挡着再按使用，按住期间每刻重瞄，最多试 3 次；④ 工作台、⑥ 熔炉、⑦ 火把三处放块走它；⑩ 的水池列（其实是 ⑤ 挖出的 14 格深竖井）先把井底到井口的非物品实体清掉。170 秒看门狗没动：进程内压载 150ms 下墙钟 249.5 秒（加固前）与 247.9 秒（最终代码）都没有触发（实测：触发时会打印一行并以 3 退出，日志里没有），它不会把慢机器变成强退；「它按 process 时间计时、每帧的 delta 被钳在最大物理步数 × 步长」是对机制的推断。
- `test_play_scene.gd`：`smoke_six` 的等待全部改 `FX.ticks`；②③ 开工前在落点 6 格内找一块 3×3 平地（脚下整块实心、头顶两格空气），传送到格中心，清掉全部非被动生物与 8 格内的生物；`_tap_action` 每发一个事件跨一个渲染帧再等一个物理帧。

写等待类用例时按这批来：要「走满 n 刻」用 `FX.ticks`，不要用「n × 3 个物理帧 + 一个渲染帧」；要「等到某件事发生」按 `Mc.clock.tick_count` 设上限；发输入事件后要跨帧再断言；放块、开屏前确认目标格没有实体（包括死亡动画期间的尸体和地上的掉落物，它们都挡准星）、准星落在目标上；清实体要同时清活着的和 `despawn()` 管不了的尸体。

## 增量模块说明（2026-12-25：待修清单 D18——列卸载后实体归列文件）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「列卸载后实体归列文件」一节。公开面无新增（不新增公开成员、事件、钩子与 `rule` 键；`godot/api_registry.json` 零改动）；既有机制的口径变化见 [engine-api](engine-api-v0.1.md) §3.7 的同日注记与 §9 的 v0.1.45 行。存档格式与主版本号不变，旧档照常可读。

### `godot/mc_engine/public/mc_save.gd`（`_parked`：已卸载列文件里的内嵌实体清单）

职责: 每个持久实体在盘上只有一个主人：它所在列的文件，或 meta 的全局清单。改动列卸载时（`_on_unload`），内嵌的实体清单按当前清单现算：`_column_entries` 从 `Mc.entities._save_list()` 里取出落在这一列、并通过可再生门禁（`_home_column_saved`）的条目，与整存是同一条规则；卸载前已经离开或消失的实体不再被写回去。写盘成功后把这份清单登进 `_parked`（形状 `{层: {列坐标: 条目数组}}`），列没改过而删列文件时抹掉该列的登记。整存时 `_split_entities` 写回世界自己的槽，遇到列不在内存的条目先查 `_parked_left(layer)` 给出的「这一列的列文件里每种 `id` 还有几条没配对」，有就配掉一条并跳过，没有才进全局清单；存到别的槽或世界没绑槽时不查登记，维持旧行为（2026-12-25 起启用条件改成「世界绑了槽」：绑槽世界换槽整存时列文件先复制到目标槽，登记照样要查，内嵌实体不转全局清单；世界没绑槽时照旧不查，见文末待修清单 D19 一节）。`_restore_column` 抹掉该列的登记，列回到内存后走内存里的规则（`_embedded_changed`）。跨类的私有访问只有 `_entity_list` 与 `_columns` 两处，整存与卸载共用。

依赖: `public/mc_entities.gd` 的 `_save_list()`（活的持久实体、`_frozen_unknown` 与当前层的挂起条目）；`internal/chunk_column.gd` 的 `file_ents`。

禁止事项: 不要在 `world_started` 里清 `_parked`。读档开局在它之前就会卸载视距外的列并登记，在那里清空这些实体照样翻倍；清空只在 `load()` 入口与 `world_ended`。不要给登记的匹配加位置。列卸载后生物未必冻结（`_frozen` 只看模拟距离与列是否在生成中），按位置配不上的条目会回到旧行为、读档翻倍；匹配只按「列 + `id`」做多重集计数。

## 增量模块说明（2026-12-25：待修清单 B1——列卸载或未就绪之后光照请求不再丢失）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「列卸载或未就绪之后的光照请求」一节。公开面无新增（不新增公开成员、事件、钩子与 `rule` 键；`godot/api_registry.json` 零改动），没有新的数字字面量（T3 不动），`engine-api` 没有描述过这条内部队列，不改。

### `godot/mc_engine/internal/streamer.gd` · `godot/mc_engine/public/mc_world.gd`（光照请求与光照任务一一对应）

职责: 编辑改变了不透明度或发光时，`McWorld._mark_dirty_and_queue` 把这一格记进 `_light_cols[c]`（要重算天光的格柱）并把 `_light_block[c]` 置真，而且只在 `_light_block` 里原本没有这一列时才向编辑车道推一个 `light:c` 任务；所以 `_light_block.has(c)` 同时表示「这一列有光照请求」，请求只由一个 `light:c` 任务结算。修复前 `_light_job` 的两条放弃路径不停在这个不变量上：列已卸载时只清 `_light_cols`，列未就绪时两张表都留着却没有任务，「重试一次」又是空操作（调度器先弹出任务、调完才抹键，任务里同键再推被去重拦掉）。此后这一列每次编辑都看到 `_light_block` 里已有自己，再也不推任务，光照停在旧值，直到切换维度或退出世界。现在的口径：`_light_block` 里有某一列 ⇔ 这一列有一个已排队的 `light:c` 任务，或者请求正在等这一列就绪。`_light_job` 三条出口——列已卸载（`col == null`）→ 两张表项一起清；列未就绪（`state < _LIT`，或 4 个邻居没有全部生成）→ 什么都不动，请求留着等；就绪 → 取走两张表项，`LightEngine.relight` 结算，变化区段标脏重网格。重新排队挂在 `_gen_commit_after_sky` 上：列点亮后原本就对 `[c, c±x, c±z]` 扇出 `_push_mesh_jobs`，现在同一处再调 `_rearm_light(cand)`——这一列的 `_light_block` 里有请求、调度器 `_queued` 里没有 `light:c` 这个键、且此刻已就绪，就推任务。两个就绪条件只会在这一列或它的 4 个邻居被点亮时变真，所以同一个扇出足够。`McWorld._drop_column` 丢弃列时清掉这一列的两张光照表项（流式加载的卸载、用例与 perf 探针直调都走它）；还排着没跑的 `light:c` 任务之后跑到时见到列已不在，清表返回。`_light_retried` 与「重试一次」删除。

依赖: `internal/frame_scheduler.gd` 的两条语义——`push` 按键去重；任务运行期间它的键还在 `_queued` 里，任务返回、不再续跑时才抹掉。所以任务里用同一个键重试是推不进去的，挂起的请求只能由别处重新推；`_rearm_light` 读 `_sched._queued` 来分辨「已排队」与「在等」。

可测性: `tests/unit/test_light_edit.gd` 新增 3 例，都先冻结调度器（预算 0）、按需手动跑一轮 `_process`，断言不依赖帧数。`test_light_updates_resume_after_column_unloaded_before_light_job`：编辑后光照任务跑之前卸载这一列，任务见到列已不在时两张表一起清；重载后再挖地表格，天光 15（修复前红在 318 行「光照表项清干净」、330 行「天光得 0 期望 15」）。`test_light_request_waits_until_column_ready_then_applies`：邻居未生成时编辑，任务跑过一次后请求留在表里、不重复排队；邻居点亮后重新排队并补做，石块格天光 0，等待期间的第二次编辑一并结算；之后的编辑照常排队（修复前红在 358 行「重新排队」、362 行「天光得 15 期望 0」）。`test_waiting_light_request_is_forgotten_when_column_unloads`：等待中的请求在列卸载时清掉，之后邻居点亮也不再排队，重载后的编辑照常（修复前红在 389 行「卸载时清掉等待中的光照表项」、398 行「天光得 15 期望 0」）。

禁止事项: 不要让任何路径停在「表里有请求、调度器里没有任务、也没有在等就绪」的状态：比如在 `_light_job` 里用同一个键重试，单独 `cancel` 或 `clear` 掉 `light:` 任务而不清世界表，或者绕过 `_drop_column` 直接从 `_columns` 里删列。`_light_block` 的清与留只发生在 `_light_job`、`_drop_column` 与世界的整表清空（`_begin` / `_end` / `switch_layer`）三处；`switch_layer` 先清表再调 `relayer`（它会清空调度器，再对每一列重新提交，扇出里的 `_rearm_light` 把仍有表项的列重新排上），这个先后不要调换。

## 增量模块说明（2026-12-25：待修清单 D19——换槽或换保存目标时的整存）

决策与取舍见 [decisions-log](../godot-reset/decisions-log.md) 同日「换槽整存」一节。公开面无新增（不新增公开成员、事件、钩子与 `rule` 键；`godot/api_registry.json` 零改动）；既有机制的口径变化见 [engine-api](engine-api-v0.1.md) §3.7 的同日注记与 §9 的 v0.1.46 行。存档格式与主版本号不变，旧档照常可读。

### `godot/mc_engine/public/mc_save.gd`（`_last_target` / `_same_target` / `_mirror_slot`：换目标的整存）

职责: 整存先看目标槽是不是这个世界落盘状态所在的槽（`_same_target(s, cur)`）。世界绑了槽（`Mc.game._current_slot >= 0`）时落盘状态永远在自己的槽：`_on_unload` 与 `_restore_column` 都只认它，卸载只往那里写；没绑槽时是本局上一次成功整存的目标槽，记在 `_last_target`（整存成功才置为本次的槽，`world_started` 与 `world_ended` 复位为 -1，没有就是 -1）。是，走原来的增量逻辑，`_split_entities` 的 `full` 为假，写列判定、没被重写的已修改列的内嵌实体去留、`_parked` 查登记都一字不变。不是（换目标），`full` 为真：绑槽世界先 `_mirror_slot(cur, s)` 把自己槽目录里的列文件复制到目标槽，再由 `_split_entities` 把内存里每个已修改列都放进 `write`，实体随列内嵌，「没被重写的已修改列」那段循环不触发；`_parked` 的启用条件是「世界绑了槽」，已卸载列文件里内嵌的实体已经随复制到了目标槽的列文件里，配掉一条并跳过，不进全局清单。`_mirror_slot` 遍历自己槽目录里的已提交文件，`parse_chunk_name` 认得出的才算列文件（含其它层的 `c_<层>.X_Z.json`，meta 不算），逐个复制、覆盖目标槽里的同名文件；源目录不存在直接返回真。复制走 `_copy_committed` → `_copy_atomic`：`FileAccess` 读整份，写到目标槽的 `.tmp`，再 `rename` 改名（与 `write_json` 同一做法）；源里只有 `.tmp` 没有 `.json` 的列复制成目标槽的 `.tmp`，不升成正式文件。任一文件复制失败：打一条 `push_error`，`_mirror_slot` 返回假，`_do_save` 置 `ok = false`，后面的列照写、meta 不写、不发 `save_saved`，走既有的 `save_failed(&"save", s)`。存到别的槽后 `_current_slot` 不变，世界仍绑原来的槽。

依赖: `Mc.game._current_slot`（经 `_current_slot()`）；`internal/save_format.gd` 的 `slot_dir` / `committed_files` / `parse_chunk_name` / `tmp_path`；`_parked_left`（待修清单 D18 的登记）；`Mc.world._columns`（经 `_columns()`）。

禁止事项: 不要把 `_last_target` 用在绑槽世界上。卸载只往自己的槽写，两次存到同一个别的槽之间，已修改的列可能被改过后卸载、落进了自己的槽；按「上一次存的就是这个槽」走增量，目标槽里那一列就停在旧版本。不要把 `_mirror_slot` 挪到实体分组之后：`_home_column_saved` 查的是目标槽里有没有出生列的列文件，复制先做，这个查询才看得到已卸载的出生列。不要给没绑槽的世界加复制：没绑槽时 `_parked` 不记账，把旧槽的列文件复制过来，文件里内嵌的实体与全局清单里的那一份读档翻倍。增量模式的分支不要动：写回同一个目标时只写该写的列，`test_same_target_resave_writes_only_dirty_columns` 守着。复制原语用 `FileAccess` 读写，不要换成 `DirAccess.copy_absolute`：与 `write_json` 同一风格，打开失败时静默，由调用方决定打哪条日志。不要顺手清目标槽里多出来的旧列文件：那是既有行为，属于「存到别的槽」的语义，待 PO 拍板。
