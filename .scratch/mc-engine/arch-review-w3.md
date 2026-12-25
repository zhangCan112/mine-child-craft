# McEngine 架构 review（W3 中段，2026-12-04，架构师 5.4；口径 = codebase-design：模块 / 接口 / 缝 / 适配器 / 深度 / 删除测试）

> 范围：HEAD `0168ca5`（W0–W2 + W3-01/02）+ 工作区 W3-03/04 中途状态。证据全部来自源码 grep / 行数统计（见各条"证据"）。结论先行：**核心模块够深，不需要推倒；有 4 处结构性遗留项会在 W5–W11（实体 / AI / 生物）放大，建议在 W4 收口后用 ≈ 1.5 天"清还"，全部零公开预算。**

## 0. 先说做对的（保持）
| 模块 | 为什么是深模块（小接口、大实现；删除测试成立） |
|---|---|
| `Mc.world.edit(pos, state, cause)` | 一个入口藏住：can_edit 钩子、调色板写、脏标记、PP 队列、附着检查、流体入队、事件、掉落结算、容器掉落；删掉它复杂度会散到每个调用方 |
| `Mc.game.start_world(opts) -> Signal` | 藏住流式、出生点搜索、玩家生成、调度器接线、HUD 钩子；调用方只 await |
| `Mc.recipes.match(grid, width)` · `Mc.hooks.rule(name)` · `Mc.save.register_fragment(id, on_save, on_load)` | 各一个函数藏一整张表 / 一整套算法；VanillaPack 与第三层走同一缝 |
| 纯函数内部缝：`player_motor` / `volume_dda` / `ray_merge` / `chunk_mesher.scan·emit` / `section` / `chunk_column` | 深模块的内部缝给自己的测试用（tests/unit 白盒），符合"接口即测试面"；测试 : 代码 ≈ 5.6k : 7.6k 行 |
| 执行器缝（GDScript 计时 / JS 批量桥 / bench 计时器 = 3 个适配器）、皮肤缝（`mc_bare` / `java_desktop` / `bedrock_touch`）| 两个以上适配器 = 真缝，不是假想缝 |
| `Mc` 门面 + 组合根 | Godot 下务实做法；改成构造注入代价大收益小，不动 |

## 1. 遗留项一：下划线成员成了"第二接口"（优先级最高）
- 证据：`godot/mc_engine/public` 内 `Mc.<模块>._xxx` 跨模块调用 **40 处**；`app/bench_web.gd` / `bridge_check.gd` 另 **14 处**（`Mc.world._scheduler / _streamer / _bridge / _gen_chunk / _column_at`、`streamer._mesh_request`）且 `preload("res://mc_engine/internal/chunk_mesher.gd")`——app 层穿到引擎内部。
- 为什么是问题：接口 = 调用方必须知道的一切。这些下划线成员（a）不进登记表 / 预算，（b）不进 API 文档，（c）T1 / T2 都不扫，（d）各带顺序约束（`Mc.game` 必须先给 `Mc.world._scheduler / _streamer` 赋值才能流式；`Mc.save` 靠 `_streamer.frozen` + `_scheduler.set_process` 冻结；`McPlayer._break_block` 必须"先 `edit` 再 `_settle_drops`"）。接口的真实大小被系统性低估。
- 具体病灶：
  1. **所有权倒置**：`McWorld` 的私有流水线由 `McGame` 创建并注入、由 `McSave` 操纵冻结——三个模块共享一个模块的私有状态，局部性为零。
  2. **测试缝留在生产代码**：`mc_entity.gd:263` 仍优先读 `Mc.entities._test_player`（注释写"W2-03 后删"，未删）；4 个测试文件仍在注入。
  3. **`_settle_drops` 是真接口却叫下划线**：玩家破坏、附着掉落（`block_updates.gd:84`）、测试三处调用，是 `edit()` 之外的第二步协议。
  4. `_from_dict` ×3 由 `McPacks` 调用（McPacks 知道每个注册表的私有构造器）；注册窗口守卫 `_session_active` 在 blocks / items / recipes / hud 各写一遍。
- 处置（零预算）：
  - **T8 内部缝穿越门禁**（Node 静态，30 行，照 T2）：扫 `godot/{mc_engine,app,packs}/**/*.gd` 的 `Mc\.[a-z]+\._[a-z]`，以当前命中数为棘轮上限，只减不增；bench / bridge 页移到 `tools/pages/`（它们是诊断工具，不是第三层样例）。
  - 删 `_test_player`（测试改用真实 `Mc.game.player`）；`_settle_drops` 并入 `edit()` 结算（按 `cause` 决定掉落），调用方失去两步协议；`Mc.world._begin(seed)` 自建 scheduler / streamer / chunk_root，`McGame` 不再注入，`McSave` 经一个 `_set_frozen(on)` + `_modified_columns()`。
  - 时机：删 `_test_player` 可随时（不碰 W3–4 写域）；其余排 W4 收口后的 0.5 d。

## 2. 遗留项二：值类型不是值——`McStack` / `McInventory` / `McBlockState` 依赖服务定位器
- 证据：`mc_stack.gd:24-33`（`can_merge` / 计数钳位查 `Mc.items`）、`mc_inventory.gd:131`（`add` 查 `Mc.items`）、`mc_block_state.gd:15-39`（`def()` / `_normalize` 查 `Mc.blocks`）；三个文件头自己承认"需 autoload，非纯函数"。
- 后果：① 语义随全局状态变（包卸载后 `can_merge` 回落 64）；② 值的单测必须启动整棵 `Mc` 树；③ 热路径每次 `def()` 一次字典查找（网格器 / 挖掘循环）。
- 处置（零预算，W5 前 0.5 d）："工厂即构造器"——`Mc.items.stack()` 创建时把 `max_stack` 盖到栈上（下划线 `_max_stack`），`Mc.blocks.state()` 把 def 引用盖到状态上（`_def`）；值方法只读盖好的数据；工厂是唯一认识注册表的地方（包本就禁 `new` 公开类，S14）。存档 / 加载走工厂即自动恢复。

## 3. 遗留项三：门禁反过来塑造了接口（A-03 的副作用）
- 证据：`McPlayer.health / hunger / air / xp_* / selected_slot / inventory / pose`、`McInput.is_touch` 全是公开普通 `var`，原因写在 `mc_player.gd:30-32` / `mc_input.gd:13-14`：T1 的反射计数把 `@x_getter` 算成员会误红。API 文本写"health 只读，写经 damage / heal"，实际无任何强制；W4-01 截图票自己就在用 `player.health = 17` 注入。
- 为什么是问题：不变量只写在文档里 = 接口成本转嫁给每个调用方和 flash；门禁应当服从设计，而不是设计迁就计数器。
- 处置（零预算，0.5 d，**需 lead 推翻 A-03 的计数口径**）：T1 对属性只计一次——忽略反射里以 `@` 开头的生成访问器；随后把 6–8 个带不变量的属性恢复 getter-only（外部赋值 = 编译错误，`mc.gd` 已是这样做）；测试经 `damage / heal / feed / add_xp` 注入。

## 4. 遗留项四：字符串协议没有拼写保护（rule 名 / 事件名 / 组件 id）
- 证据：`Rule.value(&"reach_block")` 拼错 → `_DEFAULTS.get → null`，无报错（`rule_defaults.gd:56`）；`Mc.events.emit(&"item_picked_up")` 拼错 → 永不触发、无报错（`mc_events.gd:39`）；HUD 组件 id 是裸字符串。T3 查数值、T4 查类型，都不查名字。实现者是最容易拼错的模型。
- 处置（零预算，0.25 d，可立即做、不碰 W3–4 写域）：① `Rule.read`：名字不在 `_DEFAULTS` 且无钩子赢家 → `push_error` 一次（缺省表就是名字登记表；vanilla 的 rule 处理器已对未知名告警）；② `McEvents` 加 `const EVENTS`（引擎 17 个事件名，const 不计 M），无 `ns:` 前缀且不在表 → `push_error`（与 P-18"自定义事件须带包前缀"一致）；③ HUD 组件 id 常量表放 `hud_layout.gd`。

## 5. 明确不改
- `McPlayer` / `McEntity` 继承 `CharacterBody3D`：继承面 ≈ 上千成员是最大的"浅接口"，但 API §6 R-05 已裁决 M2 评估改组合；W3–W4 不动，新代码禁用继承面（T2 tripwire 已有）。
- `McEvents` 薄总线、`rule` 通道、片段式存档、执行器缝、皮肤缝：都是真缝或深通道，保留。
- 测试里为省 tick 直改 `_age` / `_pickup_delay`：可接受；若扩散再做假时钟。
- `McAudio` 等"先登记后实装"的 stub 占预算：API 面即交付物，属既定策略。

## 6. 排序
| 时点 | 项 | 量 |
|---|---|---|
| 现在（不碰 W3–4 写域） | 遗留项四名字守卫；删 `_test_player` | 0.35 d |
| W4 收口后（"清还日"） | T8 棘轮门禁；`_settle_drops` 入 `edit`；T1 计数修正 + getter 复位；值类型盖戳；bench 页迁 `tools/` | 1.0 d |
| W5–W6 空档 | 世界会话所有权归位 | 0.5 d |
| M2（既有） | `CharacterBody3D` 组合化 | 另评 |
