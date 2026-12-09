# R3-02 B+ 归正（一）：实体场景真化 + 玩家场景（自检报告 C1 / C2）
> 依赖：自检报告 `docs/godot-reset/resource-scene-audit.md`（C1–C6 落点）· 预估 1 d · 实现者 lead · 上游：PO 第 3 步最终确认「有形态的东西用场景，编辑器能打开任意怪物看模型与脚本」
> C3（世界根骨架进主场景）/ C4（环境场景）/ C6（main scene 改编辑器启动）另立 R3-03。

## 设计（lead 裁决，PO 口径内）

1. **全实体场景（43 个 mob）**：`packs/vanilla/models/<id>.tscn` 从「1 节点薄壳 + metadata」升级为**真场景**——根 = `CharacterBody3D` 挂 `mc_entity.gd`（McEntity），子节点：
   - `Collision`（CollisionShape3D，形状按 def.hitbox 烘成 CapsuleShape3D，位置同 `_build_collision` 口径 y = h/2）；
   - `Visual`（model_builder 现建模型树**整体烘进场景**，含 AnimationPlayer 与动画资源；metadata geo_json / anim_json / texture 保留在 Visual 节点上作原料溯源）。
   - **路径不动**：def `.tres` 的 `visual` 仍指向 `models/<id>.tscn`（47 个 def 零改动）；文件位置沿用 models/（语义偏差记票尾：文件叫 models、内容是实体场景）。
2. **判别**：`PackedScene` 根类型 `Node3D` = 外观场景（占位薄壳 / arrow 真外观，走现路径）；根类型 `CharacterBody3D` = 全实体场景 → `McEntities.spawn` 改 `def.visual.instantiate()`，def / data / seq / position 照旧在入树前写。item / xp_orb / projectile 保持代码建（item 无固定外观可烘）。
3. **`McEntity._ready` 现路径不动**（形状已存在即跳过 `_build_collision`，已有 `_find_shape` 判空）；`_build_visual` 新增最前分支：有名为 `Visual` 的子节点 → 直接采用（duplicate 语义由 instantiate 自带）→ 跳过 probe / 模板缓存。`_instance_materials` / `_collect_mats` 照跑（sub_resource 跨实例共享，红闪不改模板必须复制）。
4. **烘焙工具**：`godot/tools/bake_entity_scenes.{gd,tscn}`（headless 场景工具，tools/ 不进导出也不进 T8 扫描域）：载 vanilla → 遍历 mob def → `_ModelBuilder.build` 现建 visual → 组根 + Collision + Visual → `ResourceSaver.save` 覆盖 `models/<id>.tscn`。重烘幂等（同名覆盖）。geo / anim JSON 仍是唯一原料，改 JSON 后重烘一次。
5. **玩家场景**：新增 `mc_engine/public/mc_player.tscn`——根 `CharacterBody3D` 挂 `mc_player.gd`，子节点 `Collision`（CollisionShape3D，形状资源仍由 `_ready` 按姿态规则建——姿态三胶囊是数据不是形态）、`Camera`（Camera3D）、`Crack`（crack_overlay.gd 的实例）。`_ready` 改用场景节点（@onready 口径），不再 new；`mc_game._spawn_player` 改 instantiate。**MC 的 `McPlayer.new()` 语义保留**（测试大量直用）——`_init` 里不建子节点，`_ready` 兼容「无场景子节点 → 现场补建」双路径（代码路径 = 现状，场景路径 = B+），二者结果一致并用例锁定。
6. **预热（G-03）**：全场景化后 mob 的 `_visual_cache` / `_prewarm_model_ids` 预热不再服务 mob spawn（模板只剩 duplicate 语义已由场景承担）——**预热机制保留不拆**（item / 占位 def 与「非占位外观场景」仍用），`_prewarm_model_ids` 对全场景 def 跳过（instantiate 即得，无需模板）；预热 4 例锁定的口径在票内复核。
7. **不动**：方块 / 配方 / 规则数据（T3）、JSON 模型原料、goal 数据驱动（mob 仍单脚本，不给 43 个怪写 43 份脚本——行为在 def.goals）、chunk / 网格 / 光照算法（R3-03 另议）、`Mc.*` 公开面（T1 预算已满，本票零新增公开成员）。

## 验收

1. 编辑器打开 `models/zombie.tscn`：可见根（McEntity 脚本）+ Collision + Visual（真模型节点树，可选中每一块骨骼 mesh）；godot-ai 场景工具能读节点树。
2. GUT：新增 `test_entity_scenes`（43 个 mob def 的场景存在、根类型 / 脚本 / 子节点断言、instantiate 后 `_ready` 走完 `_visual` 指向 Visual、形状尺寸 == def.hitbox 推算）；既有套件（`test_entities_raycast` / `test_passive_e2e` / `test_hostile_e2e` / `test_model_prewarm` / `test_model_bake` / `test_player_physics` / `test_play_scene` 等）全绿。
3. 实机（godot-ai）：spawn zombie → 运行时树节点名与场景一致；行为回归（追人 / 燃烧 / 掉落）由 e2e 套件覆盖 + PO 试玩。
4. `npm run test:fast`（65/65）、`npm run lint:gd` 零命中、T8 基线不升（新缝须报 lead）。
5. 前后数字：43 个场景文件行数 / 节点数（前 5 行 1 节点 → 后 ≈ N 行 M 节点，列样例）；spawn 路径前后帧耗（entry_probe 口径参考，不单独立票）。

## 不要做

- 不改 `Mc.*` 公开成员与 engine-api 文档已登记语义；不动 addons/；不 git stash；改文件只用 edit / write 工具。
- 不把 item / xp_orb / projectile 改成场景（item 外观随物品动态，无固定形态可烘）。
- 文档黑话禁用表同前；每次 read ≤ 200 行。

## 实测记录（2026-12-10 凌晨，Godot 4.7.2 headless）

### C1 实体场景真化
- 烘焙工具 `godot/tools/bake_entity_scenes.{gd,tscn}`：`--headless --path godot res://tools/bake_entity_scenes.tscn [--only=a,b]`。一次烘 **44 个**（43 种 + slime 三分型），幂等（已烘跳过，重跑零改动）。踩坑两处：`PackedScene.pack()` 只收 `owner == 根` 的节点，树外建的节点须显式指 owner（否则只存下根、子节点全丢）；保存后须 `root.free()`（否则退出报资源泄漏、退出码非 0）。
- 前后数字（zombie 为例）：**5 行 / 1 节点 → 279 行 / 16 节点**（根 CharacterBody3D 挂 mc_entity.gd + Collision 胶囊 + Visual：body/head/四肢骨骼树 10 节点 + 6 段 Animation + AnimationPlayer）。44 个文件由 5–9 行升到数十至数百行。
- 运行时接线：`McEntities.spawn` 以 `PackedScene.get_state().get_node_type(0) == "CharacterBody3D"` 判别全实体场景 → instantiate；否则原路径不变。`McEntity._build_visual` 最前分支：有 `Visual` 子节点 → 直接采用（材质仍逐实例复制，红闪不改模板）。**47 个 def `.tres` 零改动**（`visual` 路径不变）。
- 实机探针（headless 场景，零脚本错误）：spawn zombie → 根 CharacterBody3D、子节点 `[Collision, Visual]`、`_visual` 指向场景 Visual、胶囊半径 0.3、AnimationPlayer 在、6 个 goal 已接、**`_visual_cache` 为 0**（不再走懒建缓存，符合预期）。

### C2 玩家场景
- 新增 `mc_engine/public/mc_player.tscn`（根挂 mc_player.gd + Collision + Camera + Crack）；`mc_game._spawn_player` 改 instantiate；`_ready` 场景子节点优先、缺则补建（`McPlayer.new()` 代码路径保留，测试大量直用，结果一致）。实机探针：子节点 `[Collision, Camera, Crack]` 全部正确绑定，`crack.top_level=true`（R3-01 修复在场景路径下仍生效）。

### 用例与门禁
- 新增 `test_entity_scenes`（5 例）：44 def 全为全实体场景 / 子节点与胶囊尺寸 / Visual == 运行时现建（一级子节点逐名相同）/ spawn 走场景路径 / item 仍代码建。
- 改 `test_model_prewarm`：vanilla 已无占位 def ⇒ 预热名单改用内存占位夹具（原 4 例口径保留，仅换入口）；改 `test_model_bake`：`_placeholder` 从「load vanilla models 文件」改为内存自建薄壳——**该套件专测 model_builder 懒建路径，不应随 C1 漂移**（原注释担心的「pack 丢 metadata」未复现）。
- 门禁：`lint:gd` 零命中；`test:fast` 65/65；GUT 8 套件 62 例 0 失败（entity_scenes 5 / prewarm 4 / model_bake 16 / player_physics 18 / play_scene 1 / game_start 7 / held_item 3 / mining 8）；另跑 e2e / combat / goals / day_one_loop 等 15 套件 154 例，行为套件全绿。

### 事故记录（lead）
- 清理失控的 headless 进程时用了 `Get-Process | Where Name -like '*Godot*'` 模糊匹配，**误杀 PO 的编辑器（pid 32308）与 godot-ai MCP 进程**——违反交接文档 §2 / §6 的明令（游戏窗口 38236 未受影响）。教训：清理只按**自己启动的 pid** 结束；本票剩余实机验证改用 headless 场景探针完成，不依赖编辑器。编辑器需 PO 重启后 godot-ai 桥接才恢复。
