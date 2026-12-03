# W0-05 TrialPack（1 方块 + 1 配方）+ T4
> 依赖：W0-01、W0-02 · 预估 1.5 d · 上游：m1-w0-plan.md §3.3、engine-api-v0.1.md §3.2（注册表）· §3.12（McPacks / McPack）· §3.13（数据类）· §4.2（纯数据配方）· §6 T4 · 对应验收 A9

## 目标
用最小实现让"第三层只靠公开 API 加 1 方块 + 1 配方"成立：`McPacks.load("res://packs/trial")` 自动登记 manifest glob 指向的 `.tres`，`McBlocks.has` / `McRecipes.match` 生效，`unload` 全部回滚，再 `load` 恢复。只实现 T4-W0 用到的成员，其余成员留 TODO（未实现就不写，不占登记数）。

## 契约（全部在 `godot/mc_engine/public/`，一文件一类，五要素头，typed，tab 缩进）
1. `mc_pack.gd`：`class_name McPack extends RefCounted`；`var id: StringName`、`var dir: String`、`func _setup() -> void`、`func _teardown() -> void`（空实现，供覆写）。
2. `mc_packs.gd`（autoload；`class_name` 保留与否按 W0-01 实测）：`signal pack_loaded(id: StringName)` · `signal pack_unloaded(id: StringName)`
   - `func load(pack_dir: String) -> bool`：读 `pack_dir + "/manifest.json"`（`FileAccess.get_file_as_string` + `JSON.parse_string`；引擎内允许 FileAccess，T2 不扫 mc_engine）→ 校验 `api == "0.1"`、`id` 非空、`depends` 全部 `has()`（否则 push_error 返回 false，**无半加载态**）→ 有 `entry` 则 `load(pack_dir + "/" + entry).new()`，设 `id = manifest.id`、`dir = pack_dir` → 对 McBlocks / McItems / McRecipes 调 `_begin_pack(id)` → 按 `data` glob 登记 → `entry._setup()` → `_end_pack()` → 追加 `_order` → `pack_loaded.emit(id)` → true；已加载 → false；任一步失败 → 回滚已登记项并返回 false。
   - glob 语法 W0 只支持 `"<子目录>/**/*.tres"`：取 `**` 前的子目录，`DirAccess` 递归收集 `.tres`，`load()` 后按 kind 分发：`blocks → McBlocks.register`、`items → McItems.register`、`recipes → McRecipes.register`；类型不符 → 失败；`entities` 等未知 kind → push_warning 跳过（W1 接入）。
   - `func unload(id: StringName) -> bool`：`_teardown()` → 三注册表 `_rollback(id)` → 移出 `_order` → `pack_unloaded.emit(id)` → true；不存在 → false。
   - `func has(id: StringName) -> bool` · `func list() -> Array[StringName]`（按加载序）；内部 `var _loading_id: StringName = &""`（`_begin_pack` 置、`_end_pack` 清）。
3. `mc_block_def.gd`：`class_name McBlockDef extends Resource`，19 个 `@export var`（名与类型精确）：`id: StringName = &""`、`properties: Dictionary = {}`、`tags: Array[StringName] = []`、`hardness: float = 0.0`、`blast_resistance: float = 0.0`、`light_opacity: int = 15`、`light_emission: int = 0`、`light_emission_lit: int = -1`、`is_fluid: bool = false`、`is_replaceable: bool = false`、`support: StringName = &"none"`、`hitbox: String = "full"`、`render_kind: StringName = &"cube"`、`visual: PackedScene = null`、`variants: Array[Dictionary] = []`、`tint: bool = false`、`inventory_size: int = 0`、`screen: StringName = &""`、`sound_group: StringName = &"stone"`。
4. `mc_item_def.gd`：`class_name McItemDef extends Resource`，8 个 `@export var`：`id: StringName = &""`、`max_stack: int = 64`、`food: Vector2 = Vector2.ZERO`、`tool: Dictionary = {}`、`durability: int = 0`、`visual: PackedScene = null`、`tags: Array[StringName] = []`、`place_block: StringName = &""`。
5. `mc_recipe.gd`：`class_name McRecipe extends Resource`，10 个 `@export var`：`kind: StringName = &"CRAFT_SHAPED"`、`pattern: PackedStringArray = []`、`key: Dictionary = {}`、`ingredients: Array[StringName] = []`、`result_id: StringName = &""`、`result_count: int = 1`、`input: StringName = &""`、`xp: float = 0.0`、`burn_ticks: int = 0`、`cook_ticks: int = 0`；kind 取值用字面量 `&"CRAFT_SHAPED"` `&"CRAFT_SHAPELESS"` `&"SMELT"` `&"FUEL"`（`const` 不计成员，可加常量）。
6. `mc_stack.gd`：`class_name McStack extends RefCounted`：`var item_id: StringName = &""`、`var count: int = 0`、`var data: Dictionary = {}`、`func is_empty() -> bool`（item_id 空 或 count ≤ 0）、`func can_merge(other: McStack) -> bool`（同 id、同 data、count 之和 ≤ `McItems.get_def(item_id).max_stack`）、`func with_count(n: int) -> McStack`（新对象）。
7. `mc_block_state.gd`：`class_name McBlockState extends RefCounted`：`var def_id: StringName = &""`、`var props: Dictionary = {}`、`func def() -> McBlockDef`（`McBlocks.get_def`）、`func get_prop(name: StringName) -> Variant`（props 优先，否则 `def.properties[name][0]`，未声明 → null）、`func with(props: Dictionary) -> McBlockState`（新对象，浅合并）、`func is_air() -> bool`（def_id 空）。
8. `mc_blocks.gd`（autoload）：`func register(def: McBlockDef) -> void`（`McPacks._loading_id` 为空 → push_error 忽略；重复 id → push_error 忽略；记 `_owner[id] = 包 id`）、`func get_def(id: StringName) -> McBlockDef`（未注册 → push_error 并返回内部占位 `McBlockDef`，id `&"mc:missing"`，不崩）、`func has(id: StringName) -> bool`、`func state(id: StringName, props: Dictionary = {}) -> McBlockState`、`func in_tag(tag: StringName) -> Array[StringName]`、`func register_tag(tag: StringName, ids: Array[StringName], append := true) -> void`；内部 `_begin_pack / _end_pack / _rollback(id)`（回滚 def 与 tag）。
9. `mc_items.gd`（autoload）：与 McBlocks 同形 6 成员（`register / get_def / has / in_tag / register_tag` + `func stack(id: StringName, count := 1, data: Dictionary = {}) -> McStack`，count 钳到 `[0, max_stack]`）。
10. `mc_recipes.gd`（autoload）：`func register(recipe: McRecipe) -> void`（同 `_setup` 期约束）、`func match(grid: Array[McStack], width: int) -> McRecipe`（**W0 只做 CRAFT_SHAPED**：grid 行主序、`height = grid.size() / width`；求非空格包围盒并裁剪；逐格比对 `String(stack.item_id)` 与 `String(key[ch])`；`key` 值以 `#` 开头（标签）→ W0 不匹配；再试水平镜像（每行字符串反转）；首个命中返回，无 → null；宽 ∉ {2, 3} 或尺寸不整 → null）、`func smelt_result(input_id: StringName) -> McStack`（W0：返回空栈，头注释标 "W1-10"）、`func fuel_ticks(item_id: StringName) -> int`（W0：0，"W1-10"）；内部 `_begin_pack / _end_pack / _rollback(id)`。
11. `godot/packs/trial/`（结构见 plan §3.3）：`manifest.json`；`trial_pack.gd` = `extends McPack` + `func _setup() -> void: pass`（带五要素头，不写 `class_name`）；`blocks/trial_block.tres`：
```
[gd_resource type="Resource" script_class="McBlockDef" load_steps=2 format=3]

[ext_resource type="Script" path="res://mc_engine/public/mc_block_def.gd" id="1_def"]

[resource]
script = ExtResource("1_def")
id = &"trial:test_block"
hardness = 1.5
render_kind = &"cube"
```
    `recipes/trial_block.tres` 同形（`script_class="McRecipe"`、`path=".../mc_recipe.gd"`）：`kind = &"CRAFT_SHAPED"`、`pattern = PackedStringArray("WW", "WW")`、`key = {"W": "minecraft:oak_planks"}`（字典可多行）、`result_id = &"trial:test_block"`、`result_count = 1`。
12. `godot/tests/gate/test_t4_trial_pack.gd`：
```gdscript
extends GutTest
const DIR := "res://packs/trial"
func after_each() -> void:
	McPacks.unload(&"trial")
func test_load_registers_block_and_recipe() -> void:
	assert_true(McPacks.load(DIR))
	assert_false(McPacks.load(DIR), "已加载 → false")
	assert_false(McPacks.load("res://packs/__nope__"), "目录不存在 → false")
	assert_eq(McPacks.list(), [&"trial"] as Array[StringName])
	assert_true(McBlocks.has(&"trial:test_block"))
	var def := McBlocks.get_def(&"trial:test_block")
	assert_almost_eq(def.hardness, 1.5, 0.0001)
	assert_eq(def.render_kind, &"cube")
	var w := McItems.stack(&"minecraft:oak_planks")
	var e := McItems.stack(&"minecraft:oak_planks", 0)
	var grid: Array[McStack] = [w, w, w, w]
	var r := McRecipes.match(grid, 2)
	assert_not_null(r, "2x2 木板 → trial:test_block")
	if r != null:
		assert_eq(r.result_id, &"trial:test_block")
	var shifted: Array[McStack] = [e, e, e, e, w, w, e, w, w]
	assert_not_null(McRecipes.match(shifted, 3), "3x3 内整体平移仍匹配")
	var bad: Array[McStack] = [e, e, e, e, w, w, e, w, e]
	assert_null(McRecipes.match(bad, 3), "少一格不匹配")

func test_unload_rolls_back_then_reload() -> void:
	assert_true(McPacks.load(DIR))
	assert_true(McPacks.unload(&"trial"))
	assert_false(McBlocks.has(&"trial:test_block"))
	assert_eq(McPacks.list().size(), 0)
	var w := McItems.stack(&"minecraft:oak_planks")
	var grid: Array[McStack] = [w, w, w, w]
	assert_null(McRecipes.match(grid, 2), "卸载后配方回滚")
	assert_true(McPacks.load(DIR), "再加载")
	assert_true(McBlocks.has(&"trial:test_block"))
```

## 验收
1. `node --test test/mc-engine/godot-headless.test.js` → pass；`godot/test-results/junit.xml` 中 `test_t4_trial_pack` 2 个用例 0 失败，T1 / T3 用例仍绿。
2. `node --test test/mc-engine/` → 全 pass（`t4-trialpack-structure` 从 skip 变 pass；T1 对 10 个新文件计数 ≤ 登记数；T2 对 `packs/trial/**` 零命中；T3 对 `public/*.gd`：`max_stack = 64` 不在 global_allow，须在 `t3_numbers.json.file_allow["res://mc_engine/public/mc_item_def.gd"]` 登记 `{"64": "缺省堆叠上限 = 结构缺省，原版值由 VanillaPack 经 rule / def 覆盖"}`）。
3. 红自证：`trial_block.tres` 的 `hardness = 1.5` 改 `2.0` → 用例 1 红；`trial_pack.gd` 加一行 `var _p := PhysicsServer3D` → T2 红；还原后全绿。
4. `npm test` 全绿；`git status --short` 只多出本票文件。票尾 `## 实测记录`：`class_name` + autoload 同名是否生效、GUT 对 typed Array 参数是否需显式类型、`.tres` 的 `script_class` 是否被 4.7.2 接受。

## 不要做
- 不实现 shapeless / `#tag` 键 / smelt / fuel 的真实匹配（W1-09 / W1-10）；不做依赖拓扑排序（W0 逐包 `load`，顺序由调用者保证；W1 `McGame` 批量加载时再做）；不做热重载边界（T7）；不实现 McHooks / McEvents。不在 `packs/trial/` 写 `class_name`；不让 TrialPack 依赖 vanilla（`depends: []`）；不改 `api_registry.json`（只实现已登记成员）；T4 是黑盒，不写进 `tests/unit/`。

## 提示
- GDScript 4.7：`Array[McStack]` 作参数时调用方传 typed 数组（字面量带 `var grid: Array[McStack] = [...]` 即可）；`assert_eq` 对 `&"x"` 与 `"x"` 可能判不等——测试里统一用 `&"..."`；`assert_eq(typed_array, [&"trial"] as Array[StringName])` 可比。
- `.tres` 里 `Dictionary` 的键写 `"W"` 或 `&"W"` 均可；实现用 `String(key[ch])` 比对，不依赖键类型。
- `get_def` 对未注册 id 会 push_error（不崩）；GUT 默认 `errors_do_not_cause_failure=false`，测试里不要故意触发它。包内 `extends McPack` 合法（T2 禁的是 `class_name Mc`，不是继承）。Windows / 日志 / 提交纪律同 W0-01 提示。

## 实测记录
- 验收 1：`node --test test/mc-engine/godot-headless.test.js` pass；junit.xml `tests=5 failures=0`，`test_t4_trial_pack` 2 用例 0 失败（18/11 断言），T1 / T3 用例仍绿。
- 验收 2：`node --test test/mc-engine/*.test.js` 27 项 26 pass / 0 fail / 1 skip（gdlint 未装 skip）；`t4-trialpack-structure` 由 skip 变 pass；T1 对 10 个新文件计数 ≤ 登记数；T2 对 `packs/trial/**` 零命中；`mc_item_def.gd` 的 64 已按票登记 `t3_numbers.json.file_allow`。
- 验收 3（红自证）：hardness 1.5→2.0 → 仅 `test_load_registers_block_and_recipe` 红（1 failing）；`trial_pack.gd` 塞 `var _p := PhysicsServer3D` → T2 红；还原后全绿。
- 验收 4：`npm test` 3429 项 3426 pass / 1 fail / 2 skip——唯一红 = §1.13 docs 黑话门禁（W0-02/03/04/08 票文件「夹具/代为修改/断言失败」，非本票文件，未改 docs，只报告）；`git status` 无本票外新文件。
- 实测三问：① `class_name` + autoload 同名在 4.7.2 编译期不成立（W0-01 已定 A-01 单一门面，本票 4 个 service 均为 `class_name McX extends Node` 由 `Mc._ready()` 实例化，`--import` exit 0 无 hides）；② GUT 对 typed `Array[McStack]` 参数：调用方 `var grid: Array[McStack] = [...]` 字面量即可，无需显式 as；③ `.tres` 的 `script_class="McBlockDef/McRecipe"` 被 4.7.2 接受（load 正常、类型分发 `is` 判定成立）。
- 偏差 1（A-01 连带）：票面测试与契约的 `McPacks.load` 等写法落地为 `Mc.packs.load`（门面唯一 autoload，服务不再同名 autoload），契约成员与签名不变。
- 偏差 2（门禁计数修正，依 plan §3.1 口径）：T1 两侧（`t1-api-registry.test.js` / `test_t1_api_registry.gd`）原把 data 类 `@export` 字段与 `_` 前缀私有 var 计入 members，与「fields 仅 data 类 / D 单独计数」矛盾——已修正为：data 类 @export 不计 members（fields 另行 ⊆ 校验）、`_` 前缀属性不计（与 Node 侧同口径）。不改登记表。
- 偏差 3：`t3_numbers.json.file_allow` 键为仓库相对路径 `godot/mc_engine/public/mc_item_def.gd`（门禁按 `path.relative(ROOT)` 取键，票面 `res://` 写法按实际键格式落地），理由文本照票。
- 坑：`McPacks.load` 与全局 `load()` 同名——方法内一律走 `ResourceLoader.load`；`stack()` 对未注册 id 静默取结构缺省 max_stack（不走 get_def 的 push_error，避免 GUT 计错误失败），配方 match 同理不校验物品存在。
