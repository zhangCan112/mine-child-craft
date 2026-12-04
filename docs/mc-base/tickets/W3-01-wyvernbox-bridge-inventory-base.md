# W3-01 Wyvernbox 一行修复 + 预制体 + 镜像桥 + inventory 基场景骨架（G1 门）
> 依赖：— · 预估 1.5 d · 上游：m1-w3-plan §1.1 / §1.2 / §3 R1、spec-v0.1 §4 HUD 行（S-15）、engine-api §3.8 / §3.13（McInventory）、W0-08 票尾 + `.scratch/mc-engine/wyvernbox-smoke.md` · 对应验收 A1 · 写域 = A 线（计划 §0）

## 目标
证明"Wyvernbox 可改绑 `McInventory`"（S-15）并落出后续所有屏幕的地基：修 1 行 4.7.2 解析错误、补预制体目录、写镜像桥（`McInventory` 真值 ⇄ Wyvernbox 镜像）与 `inventory_base.tscn` 骨架（`mc_bare` 风格、无贴图）。收口时给出 **G1 门**三项结论（过 / 不过 + 证据）；不过则当天上报、转计划 §3 R1 退路，**不修 addon 第二行**。

## 契约
1. **一行修复**：`godot/addons/wyvernbox/editor/inspector_plugin_item_type.gd` `_parse_property` 的 `match path:` 末尾加分支 `default:` → `return false`（缩进照文件）；`godot/tools/vendor.json` 的 wyvernbox 条目加 `"patch": {"file": "editor/inspector_plugin_item_type.gd", "func": "_parse_property", "why": "4.7.2 match 无 default 分支 → Parse Error"}`。此外**不动** `addons/wyvernbox/**` 任何一行。
2. **预制体**：`godot/.cache/wyvernbox.zip` 在且 sha1 = vendor.json 记录 → `tar.exe -xf` 到 `godot/.cache/wb/`，把 `godot-wyvernbox-inventory-master/addons/wyvernbox_prefabs/` **原样**复制为 `godot/addons/wyvernbox_prefabs/`（含 LICENSE.md；缺它则 `InventoryView` 实例化时 `item_scene` / `selected_item_style` / grabbed 预制体三处硬引用报错）；缓存缺失则按 W0-08 票尾命中 URL 重下并校 sha1；vendor.json 追加 `"prefabs": {"dest": "godot/addons/wyvernbox_prefabs", "files": <n>, "bytes": <n>}`。
3. **镜像桥**（四个文件全部**无 `class_name`**，只被 `preload`；类型名不得出现在 `public/` 签名，T1）——语义见计划 §1.1：
   - `mc_engine/internal/hud/inv_mirror.gd`（`extends RefCounted`，全 `static`）：`pull(inv: Inventory, src: McInventory, offset: int, cols: int) -> void`：`inv.clear()` → 对每格 i ∈ [0, 宽×高) 读 `src.get_slot(offset + i)`，非空则 `ItemStack.new(type, count, {"mc_data": data.duplicate(true)})`、`position_in_inventory = Vector2(i % cols, i / cols)`，经 `inv.try_place_stack(st, x, y)` 放入；`push(inv, src, offset) -> void`：对每格 `inv.get_item_at_position(x, y)` → `McStack`（`Mc.items.stack(id, count, data)`；空 → `McStack.new()`），与 `src.get_slot(offset + i)` 的 id / count / data 任一不同才 `src.set_slot(...)`；`stack_of(item_stack) -> McStack`。
   - `mc_engine/internal/hud/item_type_cache.gd`（`extends RefCounted`；静态单例 `shared()`）：`type_for(item_id) -> ItemType`：缓存命中返回，否则 `ItemType.new()`：`name = String(item_id)`（W4-01 换 `HudText.item_name`）、`max_stack_count = def.max_stack`、`texture = def.icon`（W3-04 起有值）、`in_inventory_width = in_inventory_height = 1`、`default_properties = {}`；`clear()`。
   - `mc_engine/internal/hud/inv_bridge.gd`：`extends "res://addons/wyvernbox/inventories/inventory.gd"`；`setup(src: McInventory, offset: int, size: int)`：`width = size`，连接自身 `item_stack_added / item_stack_changed / item_stack_removed` → `_on_mutated`，`src.changed` → `_on_src_changed`；`_busy` 守卫：`_on_mutated` = 置位 → `InvMirror.push` → 复位；`_on_src_changed` = 非置位才 `InvMirror.pull(self, src, offset, width)`；`unbind()` 断开全部连接。
   - `mc_engine/internal/hud/inv_bridge_grid.gd`：`extends "res://addons/wyvernbox/inventories/grid_inventory.gd"`，同款（`setup(src, offset, cols, rows)`：`width = cols`、`height = rows`）。
4. **基场景骨架** `mc_engine/public/hud/inventory_base.tscn`（根 `Control` 176×166，脚本 = `internal/hud/hud_screen.gd`）：子节点按树序 = Shift 目标序（容器区在前、主格先于快捷栏）：`Panel`(176×166 黑底) · `Title`(Label "inventory") · `Craft`（InventoryView，桥 = 临时 `McInventory(4)`，2×2）· `Result`（InventoryView，`interaction_mode = 1`（CAN_TAKE），桥 = 临时 `McInventory(1)`）· `Main`（InventoryView，桥 = 玩家 `inventory` offset 9 size 27，9×3）· `Hotbar`（InventoryView，offset 0 size 9，9×1）；`cell_size = (18, 18)`；`autosave_file_path` 留空。
   - `hud_screen.gd`（无 `class_name`）：`var screen_id: StringName`、`_player`、`_container`、`_craft: McInventory`；`bind(model) -> void`：McPlayer → 记 `_player`、玩家两区建桥；McInventory → `_container = model`（容器屏，槽区桥接 0..size−1）；null → 合成屏；建桥后 `pull`；`unbind() -> void`：① 光标栈回包——`GrabbedItemStackView.grabbed_stack` 非空 → `_player.inventory.add(InvMirror.stack_of(...))`，剩余 `_drop_at_player(stack, false)`，再 `grabbed.update_stack(null)`；② 合成临时库存逐格 `inventory.add` → 剩余丢弃；③ 桥 `unbind`。`_drop_at_player(stack, thrown)`：`Mc.entities.spawn(&"mc:item", eye_pos() + look × 0.3, {stack: 字典, thrown})`（W2-05 契约 1 口径）。
5. 本票不做：合成结果 / 标题翻译 / 贴图 / E 键开屏 / 屏幕栈 / 输入阻断（W3-03 / W3-04 / W4-01 / W4-02）。

## 验收
1. `%GODOT% --headless --path godot --import` 零错误；`-s res://tools/check_addon_loads.gd -- res://addons/wyvernbox` → 末行 `LOADED 38 FAILED 0`、exit 0；日志 `SCRIPT ERROR|Parse Error` 零命中。
2. `Test-Path godot/addons/wyvernbox_prefabs/{item_stack_view,grabbed_item_stack_view}.tscn` 与 `graphics/selected_cell.tres` 皆 true；`git status --short` 显示 `addons/wyvernbox_prefabs/` 新增 + `inspector_plugin_item_type.gd` 修改（**提交**，MIT 保留 LICENSE）。
3. `GUT(res://tests/unit/test_inv_bridge.gd)`（加载 vanilla；`before_each`：`add_child_autofree(load("res://addons/wyvernbox_prefabs/grabbed_item_stack_view.tscn").instantiate())` + `await process_frame`；玩家 `McPlayer.new()` 入树）：① pull：槽 3 `oak_planks ×12`、槽 20 `stick ×5` → `Hotbar.get_item_at_position(3, 0).count == 12`、`Main.get_item_at_position(2, 1).count == 5`；② push：`Main.try_add_item(ItemStack.new(type(stick), 7))` → 槽 20 `== 12`；`Main.add_items_to_stack(st, -2)` → 10；`Hotbar._grab_stack(3, 12)` → 槽 3 空、`grabbed_stack.count == 12`；`Main.try_place_stackv(grabbed_stack, Vector2(0, 0))` → 槽 9 `oak_planks ×12`、`grabbed_stack == null`；`Main.move_item_to_pos(st, Vector2(5, 2))` → 槽 9 空、槽 32 `== 12`；③ 外部变化：`player.inventory.add(stick ×3)` → 下一帧桥里出现 `count == 3` 的新栈；`inventory.set_slot(32, 空)` → 桥同步消失；④ 光标回包：`Hotbar._grab_stack(3, 12)` 后 `screen.unbind()` → 槽 9 `oak_planks ×12`、`grabbed_stack == null`；满包时回包 → `Mc.entities.all()` 多 1 个 `mc:item`、count = 剩余。
4. 基场景：`load("res://mc_engine/public/hud/inventory_base.tscn").instantiate()` 入树 + `bind(player)` → 零 `SCRIPT ERROR`、`InventoryView.get_instances().size() == 4`；`unbind()` 后 `queue_free` 零错误。
5. `npm test` 全绿（T1：四个桥文件无 `class_name`、`public/` 无内部类型名；T2 不扫 addons）。票尾 `## 实测记录`：**G1 三项各一行**"过 / 不过 + 证据"；不过 → 另起一行"转 R1 退路"并通知 lead。

## 不要做
- 不做贴图 / 皮肤 / 中文 / 合成结果（W3-04 / W4-01 / W4-02）；不做 E 键开屏、屏幕栈、输入阻断、GUI 缩放（W3-03 / W4-01）；不改 `mc_player.gd` / `mc.gd` / `project.godot`。
- 不修 addon 第二行；不把 `InventoryView._gui_input` 改成 Control 原生拖拽；不启用其编辑器插件；不复制 demo / example。
- 不在 `packs/` 引用 wyvernbox（T2 没扫 addons 不是许可）；引擎侧引用只许 `internal/hud/*.gd` 与 `public/hud/*_base.tscn`。

## 提示
- Wyvernbox 事实（smoke ④ + 本计划核对）：`Inventory` 稀疏 items + `Vector2(x, y)`；`try_add_item` 先叠后空格（空格按 (0,0) 起行优先）；`InventoryView._grab_stack(index, count)` 需 `GrabbedItemStackView` 实例在树，否则**静默返回**；`InventoryView.get_instances()` 的顺序 = 场景树序。
- `ItemStack.extra_properties` 参与 `can_stack_with` ⇒ 用 `mc_data` 承载 `McStack.data`（损坏工具不与新品合并，与 `McStack.can_merge` 同义）。
- `@tool` 脚本在 headless 不跑编辑器分支；`InventoryView` 实例化会 `load` 三个 prefabs 资源——先做契约 2 再做契约 4。
- `.tscn` 里 `interaction_mode`（`@export_flags`）写整数位掩码（`1` = CAN_TAKE、`4` = CAN_PLACE、`16` = CAN_QUICK_TRANSFER_HERE）。
- 回执 / 计数用成员变量接（计划 §4.6）；等帧口径见计划 §4.5；`git add` 前核对 `.gitignore` 未忽略 `*.tres` / `*.tscn`。

## 实测记录
- G1① 过：`--import` exit 0、日志 SCRIPT ERROR/Parse Error 零命中；`check_addon_loads.gd -- res://addons/wyvernbox` → `LOADED 38 FAILED 0` exit 0（4.7.2-stable）。
- G1② 过：`GUT(tests/unit/test_inv_bridge.gd)` 7 用例全绿 exit 0（pull / push 五操作 / 外部 changed / 光标回包 / 满包丢弃 / 基场景 / 合成屏），零 SCRIPT ERROR。
- G1③ 过：inventory_base.tscn headless 实例化 + bind(player) → `InventoryView.get_instances()==4`，try_add_item / add_items_to_stack / _grab_stack / try_place_stackv / move_item_to_pos 全落 McInventory（用例②逐条断言），unbind+free 零错误。
- 预制体：zip sha1 `f2f53f2…aaf8c26` 校验符；wyvernbox_prefabs 原样复制 13 文件 / 37593 字节（含 LICENSE.md）；vendor.json 追加 patch + prefabs；未 git 提交（纪律）。
- 全量：`npm test` exit 0（3434 pass / 3436，2 skip = Godot 缺Binary跳过；godot-headless 170 tests / 29 suites 全绿）。
- 偏差：① item_type_cache `default_properties={"mc_data":{}}`（票面 `{}` 与 pull 侧 extras 不等值 → try_add_item 不叠）；② icon 用 `def.get("icon")` 动态取（McItemDef.icon 归 W3-04，本票 API 新增 0）；③ bind 恒建 Craft/Result 临时桥——InventoryView._ready 次帧无条件 `load_state()`，inventory 空即 SCRIPT ERROR；④ 桥加 `pull_now()`（建桥 pull 须 _busy 包裹，否则 pull 中间态触发 push 把未建格回写清空，实测踩坑）；⑤ 测试 grabbed 实例须挂 CanvasItem（`_on_visibility_changed` 读 parent.is_visible_in_tree，挂 Node 下 grab 即被清）。
- 偏差：验收② try_place_stackv 后 addon 不自动清光标（update_stack(null) 属视图层）；验收④ 回包落背包首空格（槽 3）非票面槽 9；`_grab_stack(3)` 的 3 = items 数组 index（非槽位号，测试垫底 3 栈对齐）；project.godot 未动（票面禁改，inventory_more/less 由 W3-02 供）。
- 收口：W2-07b 遗留 conventions docs 黑话 5 处（其票文件）按 process-glossary 术语替换后 `npm test` 全绿（越域一行改动已告知 lead）。
