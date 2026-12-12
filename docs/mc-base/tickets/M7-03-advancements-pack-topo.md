# M7-03 进度与统计持久化引擎 + 多包拓扑依赖解析加载器

## 目标
补齐两个系统级能力：① 事件驱动的进度与统计引擎（自动统计挖块/杀怪/合成/行走，条件达标解锁进度并发 `advancement_earned`，经 `Mc.save` 片段持久化）；② 多包拓扑依赖解析器（Kahn 拓扑序 + priority 升序 + 成环/缺依赖整体拒绝），并接入 `McPacks` 支持多包批量安全加载。

## 契约

1. **进度与统计引擎（新建 `godot/mc_engine/internal/advancements_stats.gd`，无 `class_name`，零 T8 seam）**：
   - `static func record_stat(category: StringName, key: StringName, delta: int = 1) -> int`：累加统计量（如 `mined` / `killed` / `crafted` / `custom`），自动评估 `Rule.value(&"advancements")` 中所有尚未解锁的条目！
   - `static func get_stat(category: StringName, key: StringName) -> int`
   - `static func has_advancement(id: StringName) -> bool` / `static func earned_list() -> Array[StringName]`
   - `static func grant(id: StringName, player = null) -> bool`：若尚未解锁且满足前置父进度（`parent` 字段若非空须已解锁，否则按需放行或强制前置），记为已解锁并发出 `Mc.events.emit(&"advancement_earned", [player, id])`！
   - `static func bind_events() -> Array[int]` / `static func unbind_events(subs: Array[int]) -> void`：订阅 `block_broken`（记 `mined`）、`entity_died`（记 `killed`）、`recipe_crafted`（记 `crafted`），全部严格匹配事件载荷元数！
   - `static func snapshot() -> Dictionary` / `static func restore(data: Dictionary, _version: int = 1) -> bool` / `static func reset() -> void`（兼容 `Mc.save.register_fragment` 双参签名！）。

2. **多包拓扑依赖解析器（新建 `godot/mc_engine/internal/pack_resolver.gd`，无 `class_name`，零 T8 seam）**：
   - `static func resolve(manifests: Array[Dictionary]) -> Dictionary`：
     - 输入 manifest 列表（每项含 `id`、`depends: Array`、`priority: int`、`dir: String`）；
     - 校验：重复 id / 依赖缺失 / 依赖成环 → 返回 `{"ok": false, "order": [], "error": String}`（绝不返回半加载序！）；
     - 合法图采用 Kahn 拓扑排序，同零入度候选队列按 `(priority 升序, id 字典序)` 稳定择优（vanilla `-1000` 永远居首）；
     - 返回 `{"ok": true, "order": Array[Dictionary], "error": ""}`。
   - **接入 `godot/mc_engine/public/mc_packs.gd`（T1 保持公开成员数 6 不变！）**：
     - 新增内部方法 `func _load_batch(pack_dirs: Array[String]) -> bool`：读全部 manifest → 调用 `_PackResolver.resolve(manifests)` → 任一失败整批回滚返回 `false`，全部成功按拓扑序依次 `load(dir)`（遇到中途失败自动逆序 `unload` 已加载包，保证原子性无半加载态！）。

3. **代码与门禁铁律**：
   - 零注释（T9）、T1 严格保持 `McPacks` 6 成员不变、T8 零新 seam、T3 引擎仅用 `global_allow` 字面量、Tab 缩进。

## 验收

新建 `godot/tests/unit/test_advancements_pack_topo.gd`（零注释，`_WorldReset.reset_all(self, true)` 隔离，加入 `SHARED_USER_DIR`）：
1. **统计与进度自动解锁**：绑定事件后发出 `block_broken`（`oak_log`）→ 统计 `mined/minecraft:oak_log == 1` 且自动解锁 `"mine_wood"` 并发出 `advancement_earned`；重复事件不重复解锁；满足前置后解锁子进度；`snapshot`/`restore` 经存档无损往返。
2. **多包拓扑解析**：4 个带 `depends` 与 `priority` 的包（vanilla `-1000` → base `0` → addon_a `10` / addon_b `5`）→ 严格输出 `[vanilla, base, addon_b, addon_a]`；缺失依赖拒绝；A↔B 成环拒绝；重复 id 拒绝。
3. **零包静默**：零包 `advancements == {}` 时记统计不崩溃不误解锁。

## 不要做
- 不修改 `mc_world.gd`、`mc_player.gd`、`mc_entity.gd`、`packs/vanilla/*`；不运行 Godot / GUT。

## 实测记录（2026-12-13，施工 glm-5.3-flash#high / 审查与验收 glm-5.4）

- 审查修复：`mc_packs.gd::_load_batch` 改为 `self.load(dir)` 避免命中全局内置 `ResourceLoader.load()`；`test_advancements_pack_topo.gd` 使用 `assert_push_error_count` 校验拒绝报错并登记入 `SHARED_USER_DIR`。
- 实测：`test_advancements_pack_topo.gd` **7/7 全绿**；`npm run test:fast` 78/78、`npm run lint:gd` 零告警。

