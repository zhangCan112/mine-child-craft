# W0-08 Wyvernbox 冒烟记录（godot 4.7.2 headless）

## ① 来源
- 命中 URL：`https://github.com/don-tnowe/godot-wyvernbox-inventory/archive/refs/heads/master.zip`（探测序 ①④ 均 404：tag `v1.3.14` / `1.3.14` 不存在，main 分支不存在，资产库直链 404；③ master 200）
- 标签口径：`master@2026-12-03`（仓库无 v1.3.14 tag；zip 内文件时间 2026-01-28）
- zip sha1：`F2F53F278CB64111EEBC99E68BBB2E761AAF8C26`；zip 字节：260661；下载耗时 7.2 s
- zip 根目录：`godot-wyvernbox-inventory-master/`（另有 example / wyvernbox_prefabs 顶层目录，按票未复制）
- 安装：仅 `addons/wyvernbox/` 原样复制到 `godot/addons/wyvernbox/`（含 LICENSE.md；无 demo / .github / .gitignore 需剔除）

## ② 目录事实
- `.gd` 文件数：38；目录总字节：248730
- `plugin.cfg`：**无**（该 addon 不含编辑器插件入口文件；editor/plugin.gd 存在但项目未启用。验收 1 走 "≥ 20 个 .gd" 分支：38 ≥ 20 ✅）
- `class_name` 清单（26 个）及行数：
  - ItemStack (item_stack.gd, 274) · ItemType (item_type.gd, 136) · EquipBonus (equip_bonus.gd, 48)
  - InventoryView (inventory_view.gd, 705) · ItemInstantiator (item_instantiator.gd, 165)
  - ItemConversion (crafting/item_conversion.gd, 192) · ItemGenerator (crafting/item_generator.gd, 94) · ItemLike (crafting/item_like.gd, 2) · ItemPattern (crafting/item_pattern.gd, 81) · InventoryVendor (crafting/vendor.gd, 183)
  - ItemGeneratorEquipmentBonus (extension/, 75) · ItemPatternEquipStat (43) · ItemPatternHighlightStack (10) · ItemPatternName (15)
  - GroundItemManager (ground/ground_items_manager.gd, 159) · GroundItemStackView2D (99) · GroundItemStackView3D (120)
  - CurrencyInventory (inventories/currency_inventory.gd, 37) · GridInventory (128) · Inventory (370) · RestrictedInventory (73)
  - GrabbedItemStackView (view_extra/grabbed_item_stack.gd, 351) · ItemStackView (42) · QuickTransferAnimation (110) · InventoryTooltip (249) · InventoryTooltipProperty (37)
- editor/ 专用（无 class_name）：inspector_item_list.gd (376) · inspector_item_list_options.gd (46) · inspector_plugin_item_tables.gd (49) · inspector_plugin_item_type.gd (138) · item_browser.gd (163) · plugin.gd (184) · equip_bonus_view.gd (36) · ground/ground_item_label.gd (17) · extension/tooltip_property_*.gd (7/14/41/100)

## ③ 加载结果
- `--import` 先行：exit 0，wyvernbox 的 class_name 已注册（日志可见 Inventory / GridInventory / ItemStack 等）
- `check_addon_loads.gd -- res://addons/wyvernbox`：**LOADED 37 FAILED 1**，exit **1**
  - 唯一失败：`res://addons/wyvernbox/editor/inspector_plugin_item_type.gd`
  - 失败原因（addon-check.log）：`SCRIPT ERROR: Parse Error: Not all code paths return a value`，位于该文件 `_parse_property` 的 `match path:` —— 三个分支都 `return`，但**无 default 分支**，Godot 4.7.2 把"match 未穷尽 + 并非所有路径有返回值"从旧版 warning 升级为 parse error。项目无任何 gdscript warning 配置，属引擎级行为
  - 日志中 `SCRIPT ERROR|Parse Error` 命中 3 行（同一条错误的 load 报 + reload 报，同一脚本）
- **结论（诚实记录）**：38 个脚本里 37 个可编译加载；1 个编辑器 inspector 脚本在 4.7.2 下有真实 parse error。按票"不改 addons 内文件、失败也是结论"，未修源码硬过。该脚本属编辑器专用（InspectorPlugin），运行时不加载，不阻塞运行时路径；但"全部可加载、零脚本错误"未达成，4.7.2 兼容性实证结果 = 差 1 个编辑器脚本（修复点一行：`match` 补 `default: return false`，留给 W3 试改票）
- 反向自证（`-- res://addons/gut`）：**LOADED 79 FAILED 7**，exit 1。7 个失败全部是 `reload()` 返回 ERR_LOCKED（"Cannot reload script while instances exist"，dynamic_gdscript / gut_fonts / inner_class_registry / lazy_loader / strutils / thing_counter / version_numbers）——`load()` 全部成功，@tool 脚本在 load 时自实例化导致不能 reload。证明脚本本身的 reload 步骤对自实例化脚本会假失败，是校准基准（wyvernbox 那条失败是 parse error，性质不同）

## ④ S-15 改绑要点（只写事实）
- **库存模型类**：`Inventory extends Resource`（非 Node/RefCounted），`@tool`；数据 = `var items := []`（ItemStack 数组，稀疏按物品存）+ `var _cells := []`（占用格）+ `@export var width := 8`（按宽推格数）；子类 GridInventory（二维占位）/ RestrictedInventory（entry_filter 限制）/ CurrencyInventory
- **与 McInventory 形状差异三条**（McInventory 契约见 engine-api-v0.1.md：`extends RefCounted`，`size/get_slot/set_slot/add/remove/count_of` + `signal changed`）：
  1. 基类不同：Inventory 是 `Resource`（可 .tres 序列化、@export 编辑器可见），McInventory 是 `RefCounted` 纯值模型；槽位寻址不同：Inventory 按 `Vector2(x, y)` 位置 + 稀疏 items 数组（`get_item_at_position(x, y)`），McInventory 是固定 size 的槽位数组 `get_slot(i)/set_slot(i)`，无二维坐标概念
  2. 通知口不同：Inventory 发 `item_stack_added / item_stack_changed(stack, delta) / item_stack_removed` 三个携带 ItemStack 的细粒度信号，McInventory 只有一个无参 `changed`
  3. 操作语义不同：Inventory 的 `try_add_item(ItemStack) -> int` 以 ItemStack 为单位（含 ItemPattern entry_filter / 网格占位 / maxcount 叠加逻辑），McInventory 是 `add(McStack) -> int`（先叠后空格）/ `remove(id, n) -> int`（按 id 计数），不接受 pattern 过滤与占位概念
- **网格控件 → 库存模型引用点**（grep）：`inventory_view.gd:41` `@export var inventory : Inventory`（set=_set_inventory），全文件对 `GridInventory` / `Inventory` 的引用集中在 6/40/41/47/69/78 行附近；视图通过连接 Inventory 的三个信号刷新
- **拖拽**：部分用 Control 原生钩子——`inventory_view.gd:845 _can_drop_data` 有；但 `_get_drag_data / _drop_data` 在 inventory_view.gd **没有**（抓取拖拽走自绘 `GrabbedItemStackView` + 鼠标事件，见 view_extra/grabbed_item_stack.gd, 351 行）；editor/inspector_item_list.gd:121/134 用了原生 `_can_drop_data/_drop_data`
- **FileAccess 自动存档**：有。`inventories/inventory.gd:450/465`（save_to_file 类读写）、`ground/ground_items_manager.gd:161/170/174`（地面掉落物持久化）——改绑时要注意别让第三方自发写盘
- **编辑器专用代码**：editor/ 目录 6 个脚本（含 EditorPlugin plugin.gd、2 个 InspectorPlugin、item_browser）+ 多处 `@tool`（inventories 全部、inventory_view、item_type、crafting 全部、view_extra 部分等 24 处）；`--import` 后 class cache 已含全部

## ⑤ 阻塞与未决
- 未决 1：`inspector_plugin_item_type.gd` 4.7.2 parse error（match 无 default 分支导致"非所有路径有返回值"）——验收 A12 "FAILED 0" 差 1，需架构师决定：W3 试改票顺带补 default 分支，或接受 37/38（运行时脚本全绿，仅编辑器脚本红）
- 未决 2：仓库无 v1.3.14 tag，master 快照（文件时间 2026-01-28）≠ 票面预期版本；资产库 asset 1919 直链 404，版本无法按 tag 锁定，vendor.json 记 `master@2026-12-03` + zip sha1 兜底
- 无阻塞：运行时路径（inventories / item_stack / item_type / crafting / ground / view_extra）37/38 可加载，McInventory 改绑评估（W3）可基于本记录开工
