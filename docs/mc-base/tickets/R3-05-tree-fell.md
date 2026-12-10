# R3-05 整体性物件·树：砍一节树干整棵倒（做法一 · 结构识别）
> 依赖：169b5934（R3-04 已合入）· 预估 1 d · 设计 / 审查 lead · 编码 glm-5.3-flash · 上游：PO 五步之第 ⑤ 步；五个设计点 PO 已于 2026-12-10 逐项确认

## 背景
树仍是方块，引擎不知道「树」。目标：砍任意一节树干 → 整棵消失、掉落照常；加整体倒下动画（表现层）；机制要能推广到家具 / 房屋。

## PO 已确认的五个设计点（2026-12-10）
1. 归属记录 = **按需重算 + 钩子**：不登记表、不进存档。包在被砍时用 seed 确定性重算成员，再逐格核对当前方块。
2. 掉落 = **逐格照常**：每个成员格各自走 `block_drops` 钩子（工具判定、原版概率、爆炸 1/6 规则都不变）。
3. 触发 = **破坏任意一节树干**（玩家挖 / 爆炸 / 其它外力）；直接挖树叶不倒。
4. 倒下动画第一版 = **背向玩家倒 · 盒体近似**：整棵作为一体绕树根倒向玩家的反向，渐隐后移除，无碰撞。
5. 公开面：引擎加 1 个钩子 + 1 个事件。**实测钩子行与事件名不计入行为成员预算**（`t1-api-registry.test.js` 只数公开类成员并断言 M === 180；先例：`explosion` 事件、`rule` 键均「不计 M」）——预算 180 不动。

## 读代码得到的事实（设计依据）
- `trees_oak.gd` 的 `tree_positions_for(seed, cx, cz)` 是纯函数（不读世界）；一棵树最多跨 3×3 区块，邻域每个区块生成时都会重算它。所以任意时刻都能由 (seed, 区块坐标) 重算出一棵树的全部成员格。
- 存档读回的列经 `Mc.world._put_column` 直接装入、不重跑生成器（`mc_save.gd` `_restore_column`）。「生成期登记」方案在这里会漏树（玩家在一个区块里放过一个方块 → 该区块存盘 → 读回后其中的树没有登记）。按需重算没有这个洞。
- 破坏结算只有一处：`mc_world.gd` `_flush_edits`（掉落 / 耐久 / 疲劳 / `block_broken`）。成员格挂在这里，掉落链零改动即「照常」。

## 契约

### A. 引擎（`res://mc_engine/`，零内容词：不出现 log / leaves / tree）
1. 新钩子 **`break_group`**，签名 `(pos: Vector3i, state: McBlockState, cause: StringName) -> Array[Vector3i]`，引擎缺省 `[]`（零包行为与现在逐字节一致）。语义：「这一格正被破坏时，还有哪些格属于同一物件」。handler 须纯且快，不得 `edit`。
2. 新事件 **`block_group_broken`**，载荷 `[origin: Vector3i, members: Array[Vector3i], cause: StringName]`，加入 `McEvents.EVENTS` 名表。
3. 结算顺序（`_flush_edits`，每个待结算条目）：
   - 照旧发 `block_edited`；cause ∈ player_break / entity / explosion 时照旧 `settle` 掉落。
   - player_break 且**不是成员格**时才 `apply_durability`（耐久 −1、疲劳 mine 一次）并发 `block_broken`。**整棵只扣一次耐久、一次疲劳、一次 `block_broken`**。
   - 条目不是成员格、cause ∈ player_break / entity / explosion 时咨询 `break_group`：
     - 返回值不是数组 → 忽略；成员逐个过滤：须为 `Vector3i`、不等于 origin、在世界高内、所在列已加载、当前非空气；不合格的丢弃。
     - 过滤后为空 → 什么都不做（**不发事件**）。
     - 否则先发 `block_group_broken`（此时成员格还在），再对每个成员 `edit(pos, 空气, 同 cause)`，并把这些条目标记为成员格、工具沿用 origin 条目的工具。
   - 成员格条目在下一 tick 结算：掉落照常，不再咨询钩子（无链式扩散），不发 `block_broken`，不扣耐久。
   - `fill`（cause pack）、`generation`、流体不参与。
4. 爆炸：`explode` 先完成全部球内 edit，成员扩散在随后的 `_flush_edits` 进行——不改变爆炸射线的既有结果。
5. T8：`public/` 内不得新增 `Mc.xxx._yyy` 形式的内部引用（用 `self.edit` / 既有公开面）。

### B. 原版包（`res://packs/vanilla/`，只经公开 API，T2）
1. `gen/trees_oak.gd`：把「一棵树的成员格」抽成一个静态函数（输入 `tree_positions_for` 的一条记录，输出原木格 + 树叶格的绝对坐标），`_place_tree` 改为遍历它来放方块——**放置结果逐字节不变**（单测 + bridge fixture 比对证明）。改后重生成 fixture（命令见「验收」）。
2. 新脚本（包内，无 `class_name`）：`group_for(pos, state) -> Array[Vector3i]`：
   - 被破坏格不是原木（按方块 id / 标签判，值住包）→ `[]`。
   - 对被砍格所在区块的 3×3 邻域逐个 `tree_positions_for(Mc.world.seed, cx, cz)`；某棵树的原木格含被砍格 → 该树即目标。
   - 目标树的成员里只保留**当前仍是该树原木或该树树叶**的格（`Mc.world.get_block`）；其余（已空、被替换成别的方块）不返回。
   - 邻居另一棵树的格子永远不在返回值里。
3. `vanilla_pack.gd`：`_setup` 注册 `break_group` → 上述函数；`_teardown` / 卸包 `reset` 句柄（与既有钩子同口径）。
4. 倒下动画（表现层，只订 `block_group_broken`）：
   - 一个游离的 `Node3D` 支点放在 origin 所在树干列的最底部成员格底面中心；成员格各画一个 1×1×1 盒（建议 `MultiMeshInstance3D`，原木棕色、树叶绿色），全部作为支点的子级。
   - 倒向 = origin 水平方向远离玩家（`Mc.game.player` 为空或与 origin 水平重合 → +X）；绕「竖直轴 × 倒向」这条轴从 0 转到 90°，加速（ease in）。
   - 时长 = `rule("tree_fall_seconds")`（新键，住 `rules/rules.json`，值 0.8，带 `_source*` 来源说明）；末段渐隐；结束后节点自毁。
   - 无碰撞、不影响任何玩法状态；`Tween` / 墙钟只许出现在这里（表现）。
   - 卸包 / `world_ended` 时清掉在飞的动画节点。
5. 零行为变化保证：不装钩子（零包、TrialPack）时世界行为与 169b5934 相同。

## 用例（先红后绿；headless 能断的都断，渲染效果由 PO 亲手看）
引擎级（不依赖原版包，测试里自己注册钩子）：
- 砍一格 → 钩子返回的成员全部变空气；`block_edited` 每格一次、cause 相同。
- 每个成员格各调一次 `block_drops`，工具 = 玩家当时手持；`mc:item` 实体数 = 结算出的栈数。
- 耐久只 −1、`block_broken` 只 1 次、疲劳 mine 只 1 次。
- `block_group_broken` 载荷 = [origin, 过滤后的成员, cause]，且发出时成员格尚未变空气。
- 过滤：空气格 / 未加载列 / 非 Vector3i / 等于 origin 的成员被丢弃；全被丢弃 → 不发事件。
- 成员格不再触发钩子（返回自身的钩子不会死循环）。
- cause = explosion 时成员掉落走爆炸口径；cause = pack 时不咨询钩子。
- 无钩子 → 与旧行为一致（只少被砍的那一格）。

原版包级（真生成世界）：
- 砍任意一节树干（含树干中段、顶节）→ 该树原木与树叶全部空气；掉落实体里有 oak_log 且数量 = 原木格数；树叶掉落逐格经过 `block_drops`。
- 相邻 / 树冠相连的另一棵树完整无损。
- 跨区块的树（根在 A、树叶在 B）：两区块都清干净。
- 该列经 `_put_column` 装入（模拟读档，不跑生成器）→ 照常整棵倒。
- 玩家挖一格树叶 → 只少那一格。
- 爆炸炸到树干 → 整棵倒，掉落按爆炸口径。
- 事先挖空一片树叶 / 替换一格成员为别的方块 → 那些格不产生掉落，别的方块不被移除。
- 动画：事件后出现 1 个动画节点、盒数 = 成员数；`tree_fall_seconds` + 余量后节点已释放；倒向 = 玩家反向（断支点旋转轴或初始朝向）。
- `trees_oak.gd` 重构前后：同 seed 若干列生成结果逐字节相同。

## 验收
1. `npm run test:fast` 全绿（含 T1 M = 180 不变、T2、T3、T8、T9 零注释、T10 事件签名表含新事件）。
2. `npm run lint:gd` 零命中。
3. GUT 子集：新套件全绿；`bridge-parity`「9 区块 canonical SHA 逐区段相同」在 fixture 重生成后通过。
4. 全量 `npm test`：除三条已登记的顺序 / 负载敏感旧例外全绿，不放宽断言。
5. **PO 亲手验证**（headless 无法替代）：长按砍任一节橡树干 → 整棵背向自己倒下、原木与树苗掉一地；挖树叶不倒；相邻的树不受影响。

## 不要做
- 不做登记表、不写存档片段、不动 `mc_save.gd`。
- 不在引擎里出现任何原版方块 id / 数值；不改 `break_settlement.gd` 的掉落口径。
- 不加公开方法 / 属性 / 类（预算三栏都不动）。
- 自写代码零注释（T9）；改文件只用 edit / write；不 `git stash`；不结束非自己启动的进程；两个 Godot 实例不同时跑 GUT。
- 第 ① 步的手工验证与三条旧红例不在本票内。

## 实测记录（2026-12-10）

### 门禁
- `npm run test:fast` **78/78**（T1 M = 180 不变；`EVENTS` 名表比对与 T4 用例补了新事件名）；`npm run lint:gd` 零命中。
- bridge fixture 重生成（`{"bytes":1088937,"chunks":9,"sections":16}`）；`test_tree_fell::test_refactored_generation_byte_identical` 以逐字节复制的重构前 `_place_tree` 作参考生成器，同 seed 5 列列 SHA256 逐列相同。
- 新套件：`test_block_group` **10/10**（引擎级）、`test_tree_fell` **12/12**（原版包级）；`test_t4_trial_pack` 13/13（钩子 11 → 12，事件载荷用例 +1）。
- 全量 `npm test`：与基线相同，只剩三条已登记的顺序 / 负载敏感旧例（`test_inventory_rules::test_drop_one`、`test_item_entity::test_gravity_and_friction`、`test_water_swim::test_water_jump_not_ground_jump`），无新增失败，未放宽任何断言。

### lead 审查改动
- **引擎成员标记方式**：编码版按「事件之后新增的待结算条目」标记成员格，事件订阅者若在回调里 `edit` 会被误标（不掉耐久、不触发钩子）。改为按坐标精确匹配成员。
- **倒向基准**：动画倒向原用格角坐标，玩家不在树干同一列时方向有偏差；改用格心。
- **动画节点清单泄漏**（真实缺陷，`test_day_one_loop` 第 ⑫ 段卸包时报 `Trying to cast a freed object`）：节点播完自毁后仍留在 `_fall_nodes`，卸包清理对已释放对象做类型转换报错，且每砍一棵树多一条残留。新增与清理时先剔除已销毁条目。

### 既有用例受行为变化影响的三处（均已确认是口径过严，不是产品缺陷）
在改动前的提交 `169b5934` 开临时 worktree 对照：`test_day_one_loop` 12/12 全绿，故以下三条确由本票引起，不能按旧例放过。
- 第 ② 段「亲手破坏原木 ≥ 6」：砍一节整棵倒，亲手破坏数 1–2，到手原木仍 ≥ 6（该断言通过）。进度口径改为 ≥ 1。
- 第 ④ 段「木棍恰好 −2」：树叶按原版概率掉木棍，玩家在合成期间顺路拾取。改为扣除期间拾取数（与同文件第 602 行既有写法一致）。
- 第 ⑫ 段「燃料格恰好 1 块」：断言隐含假设燃料格为空；拾取耗时变化后上一段燃料还剩 1 块，叠加为 2。改为放之前读原有数量，期望 = 原有 + 放入。

### 测试自身写错的四处（首跑即暴露）
`test_block_group` 一处括号少写；`test_tree_fell` 邻树用例两棵树标签写反、并假设树的每个树叶格都已放下（实际只在生成时为空气才放，否则那格不属于该树）、盒数用例把已被挖掉的 origin 格也计入。均已改正；邻树用例断言改为「破坏前确属该树的格才要求清空，其余格不动」。

### 待 PO 亲手验证（headless 无法替代）
长按砍任一节橡树干 → 整棵背向自己倒下、原木与树苗掉一地；挖树叶不倒；相邻的树不受影响。动画现为盒体近似，观感由 PO 定是否精修。
