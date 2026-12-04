# W4-02 物品栏 / 工作台屏幕（Wyvernbox 改皮肤）
> 依赖：W3-03（`_open_screen` / E 键）、W3-04（`crafting_base` / 合成消耗）、W4-01（皮肤资源 / 贴图）· 预估 1.5 d · 上游：m1-w3-plan §1.1 / §1.4、spec-v0.1 §6.1（物品栏 / 工作台 / tooltip 行）、§6.3（鼠标点击拖拽）、B2 §4（拆半 / 单放 / 双击 / Shift / 点外丢弃）、API §3.8（皮肤继承 / `bind`）· 对应验收 A6 · 写域 = A 线

## 目标
用 Wyvernbox 皮肤化出 Java 版物品栏屏（2×2 合成 + 结果 + 盔甲 4 槽占位 + 27 + 9）与工作台屏（3×3 + 结果 + 27 + 9）：拆半 / 单放 / 双击归并 / Shift 转移 / 点外丢弃 / 关屏回包全部落 `McInventory`；E 键开屏、ESC 关屏；vanilla 皮肤贴图 `container/inventory.png` / `container/crafting_table.png` + MC 配色 tooltip。

## 契约
1. `inventory_base.tscn` 完整化（基场景仍无贴图；面板 176×166 居中、槽距 18、图标偏移 1）：子节点树序 = Shift 目标序：`Panel` · `Title`(Label "crafting"，Java 版"合成"标签) · `Craft`(2×2) · `Result` · `Armor`(4 个只读占位格：普通 `Panel` 18×18，非 InventoryView；M4 实装) · `Main`(9×3) · `Hotbar`(9×1)；`Craft` / `Result` / `Armor` 不设 `CAN_QUICK_TRANSFER_HERE`。
2. `crafting_base.tscn` 完整化：`Craft`(3×3) → `Result` → `Main` → `Hotbar`；`Title` "crafting"。
3. `hud_screen.gd` 扩展：
   - 点外丢弃：`grabbed.input_on_empty.connect(_on_drop_outside)`：`event` 为 `InputEventMouseButton` 且 `pressed`：左 → 整组、右 → 1 个 → `_drop_at_player(栈, true)`；置 `grabbed.item_input_cancelled = true`；右键后 `grabbed.add_items_to_stack(-1)`（为 0 → `update_stack(null)`）。
   - 关屏序不变（W3-01 契约 4），由 `McHUD.close` 保证先 `unbind` 再 `queue_free`。
   - tooltip：基场景自绘 `public/hud/tooltip_base.tscn`（`PanelContainer`：底 `#100010`、边框 `#5000FF` / `#28007F`、`Label` = `HudText.item_name`，跟随指针偏移 (12, −12)；常量在场景）；每个 `ItemStackView` 的 `mouse_entered / mouse_exited` → 显示 / 隐藏（经 `InventoryView.item_stack_selected`? 用 `ItemStackView.mouse_entered` 信号连接）。
   - `McHUD._on_action`：`inventory` 动作 → `_open_screen(&"inventory", Mc.game.player)`（W3-03 已有）；ESC 关栈顶（已有）。
4. vanilla 皮肤：`packs/vanilla/hud/java_desktop/inventory.tscn`（继承 `inventory_base.tscn`：`Panel` 贴 `res://packs/vanilla/textures/gui/container/inventory.png`，各 InventoryView `show_backgrounds = false`、`cell_size = (18, 18)`、`position` 对齐贴图槽位——见提示坐标，以 read_image 目检校正；`skin.tres` 的 `scenes` 加 `inventory` / `crafting`）；`crafting.tscn`（继承 `crafting_base.tscn`，贴 `container/crafting_table.png`）；`tooltip.tscn`（继承 `tooltip_base.tscn`，只改字体 / 颜色）。皮肤场景**不挂脚本、不引用 addons**。
5. `hud_shot.gd` 加 `--scene=inventory` / `--scene=crafting`（开对应屏 + 光标持一组物品 + tooltip 可见）。

## 验收
1. `GUT(res://tests/unit/test_inventory_screen.gd)`（加载 vanilla；grabbed 实例；夹具世界 + 玩家）：① `Input.action_press(&"mc_inventory")` 一帧 → `Mc.hud._screen_stack.size() == 1`、栈顶 `screen_id == &"inventory"`、`InventoryView.get_instances().size() == 4`；`mc_pause` 一帧 → 栈空、`mouse_mode == CAPTURED`。② `Hotbar._grab_stack(3, 12)` → 槽 3 空、`grabbed_stack.count == 12`；`Main.try_place_stackv(grabbed_stack, (0, 0))` → 槽 9 = 12、光标空。③ 右键拆半：槽 20 `stick ×5` → `Main._grab_stack(index, ceili(5 / 2.0))` → 光标 3、槽 20 剩 2；光标右键放 1 到空槽 10（`Main._grab_stack`? 用 `try_place_stackv(duplicate_with_count(1), (1, 1))`）→ 槽 10 `stick ×1`、光标 2。④ 合并 / 交换：光标 `stick ×2` 放槽 20 → 4、光标空；`oak_planks ×64` 槽 + 光标 1 → 光标剩 1；光标 `apple` 放 `stick` 槽 → 互换。⑤ 双击归并：光标空、`Main` 与 `Hotbar` 各有 `stick` → `grabbed.gather_same(Main.inventory)` → 光标 = 全部 stick（≤ 64）。⑥ Shift：槽 20 `stick ×5` → `Main` 视图 `_quick_transfer_anywhere(view, null, false)`（白盒）→ 快捷栏首个空槽得到 5；工作台屏里 Shift `Craft` 格 → 回 `Main` / `Hotbar`。⑦ 点外丢弃：光标 `apple ×3` → `_on_drop_outside(左键)` → 场景多 1 个 `mc:item`（count 3、`thrown == true`）、`grabbed_stack == null`；右键 → count 1、光标剩 2。⑧ 关屏回包：光标 `stick ×7` + 合成格 `oak_planks ×2` 时 ESC → 回包、`grabbed_stack == null`、无实体；满包 → 实体。⑨ 工作台：世界放 `crafting_table`（vanilla def）→ 面向 `mc_use` → 栈顶 `crafting`、`Craft` 桥 3×3；`skin.tres` 的 `inventory` / `crafting` 场景被用（栈顶场景脚本路径 = `hud_screen.gd`、根为皮肤场景实例）。
2. T2：`packs/vanilla/hud/**` 零命中；`Select-String -Path godot/packs/vanilla/hud/java_desktop/*.tscn -Pattern '\[ext_resource type="Script"'` 零命中。
3. `DESK(hud_shot.gd -- --scene=inventory)` / `--scene=crafting` → exit 0；`godot/test-results/hud/hud_inventory.png` / `hud_crafting.png`：read_image 目检面板贴图、槽位对齐（图标落在槽框内）、选中格高亮、tooltip；像素断言：面板矩形（居中 176×166·s）内 ≥ 60 % 像素 ≠ 背景。
4. `npm test` 全绿；票尾 `## 实测记录`：槽位坐标实测 vs 提示值偏差表、截图路径。

## 不要做
- 不做箱子 / 熔炉屏完整版（M4 / W5–6）；不做 Shift 连续合成；不自绘光标 / 不改 addon 拖拽；不做配方书；不做盔甲槽逻辑；不做 Bedrock 全屏背包；不做拖拽中的分配动画（addon 自带 `QuickTransferAnimation`，默认关）。
- 不在皮肤挂脚本；不引用 addons；不改 `mc_hud.gd` 成员数；不碰 B 线文件。

## 提示
- vanilla 槽位坐标（Java 176×166，中置信，**以贴图目检校正**）：物品栏 = 盔甲 (8, 8 / 26 / 44 / 62) · 合成 2×2 起点 (88, 26) 步 18 · 结果 (148, 26) · 主格 (8, 84) 9×3 步 18 · 快捷栏 (8, 142)；工作台 = 3×3 起点 (30, 17) 步 18 · 结果 (124, 35) · 主格 / 快捷栏同上。贴图 `res://packs/vanilla/textures/gui/container/{inventory,crafting_table}.png` 为 256×256 画布，面板在左上 176×166。
- Wyvernbox：`InventoryView.cell_size` 决定格大小；`show_backgrounds = false` 关自带格底；`grab_attempted(stack, success)` 可测点击成败；`gather_same(inventory)` 公开；`_quick_transfer_anywhere` 私有（白盒）；`InventoryView._view_nodes[i].stack` 是当前格栈。
- `GrabbedItemStackView._on_visibility_changed` 在隐藏时 `drop_on_ground`（assert）——HUD 层常驻不隐藏，屏幕只经 `McHUD.close` 关。
- `hud_shot.gd` 开屏后等 2 帧再抓；光标持物用 `grabbed.grab(ItemStack.new(...))`；tooltip 用 `hud_screen._show_tooltip(stack, pos)`（白盒）。

## 实测记录
（待填）
