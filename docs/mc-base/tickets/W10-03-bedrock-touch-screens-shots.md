# W10-03 Bedrock 屏幕皮肤（物品栏 / 工作台 / 熔炉 / 暂停 / 设置 / death）+ 截图 + 拖出丢弃
> 依赖：W10-02（皮肤机制 / `touch_controls` / `_touch_mode`）、W10-01（`furnace_base` 含玩家背包区）· 预估 2.0 d · 上游：m1-w9-plan §1.4 安全区与热区 / §2 W10-03 行 / §3 R9 · spec §6.1 物品栏 / 工作台 / 熔炉 / 暂停行（Bedrock 列"全屏"）+ §6.3 菜单操作"点按 / 长按拖拽"+ 丢弃"拖出快捷栏" · API §3.8（皮肤继承基场景、拖拽 / 右键 / 双击 / Shift 逻辑在基场景脚本）· 对应验收 E5 · 写域 = C 线（`bedrock_touch/*.tscn` 屏幕 6 + `hud_screen.gd` tooltip 触控分支 ≤ 10 行 + `hud_hotbar.gd` 拖出丢弃 ≤ 10 行 + `hud_shot.gd`）

## 目标
Bedrock 皮肤的信息清单与 Java **完全等价**（spec L2-1"只差布局与输入，不差信息"）：全屏物品栏 / 工作台 / 熔炉（含玩家背包区）、暂停 + 设置页（按钮 ≥ 48 px）、death 屏；触屏交互语义：点按拾放、长按显示 tooltip、长按拖拽、**拖出快捷栏 = 丢弃**；8 张截图 + 安全区像素断言；`touch_classic_tap` 开关入设置页。

## 契约
1. **全屏屏幕布局**（`packs/vanilla/hud/bedrock_touch/{inventory,crafting,furnace}.tscn`，继承对应 `*_base.tscn`，不挂脚本）：面板 = 安全区 `Rect2(24, 24, 272, 168)`（`BEDROCK_SAFE`，`hud_layout`）；槽 32 px（`TOUCH_SLOT`），`InventoryView.cell_size = (32, 32)`、`show_backgrounds = true`（Bedrock 有格底）或纯色 `StyleBoxFlat` 槽底；图标居中（核 addon `ItemStackView` 是否随 `cell_size` 放大——若固定 16 px 则接受"小图标居中"，记偏差 R9）；分区：**物品栏** = 2×2 合成 + 结果（顶部左，`Craft` 起点 (32, 32) 步 32）+ 盔甲 4 槽占位（不放大，M4）+ `Main` 9×3（27 格 = 288 宽 > 272 ⇒ **三行 9 列 × 32 = 288 超安全区 272**——裁决：`Main` 与 `Hotbar` 用 **9×3 槽 28 px**（252 宽）或分页；**取 28 px**（`TOUCH_SLOT_MAIN := 28`，新增 `hud_layout` 常量）⇒ `Main` 起点 (34, 84) 步 28、`Hotbar` (34, 176) 步 28；**工作台** = 3×3 步 32（96 宽，起点 (32, 32)）+ 结果 (136, 64) + `Main` / `Hotbar` 同物品栏；**熔炉** = `Input / Fuel / Output` 步 32（起点 (40, 40) 竖排）+ `Flame / Arrow` 居中 + `Main` / `Hotbar` 同；标题 Label 顶部居中 y 28。所有节点 rect ⊆ 安全区（断言 `hud_layout.in_safe`）。
2. **暂停 / 设置 / death**：`pause.tscn`（继承 `pause_base`：三按钮 `custom_minimum_size = (240, 48)` 行距 56 居中、面板全屏；设置面板 `GuiScale / Resolution / Volume / ViewDist / Skin` 各控件高 ≥ 40、**+`TouchClassic` CheckButton**〔`hud_pause.gd` 加 `_on_touch_classic_toggled` ≤ 12 行 → `Settings.set_key("touch_classic_tap", b)` + `Mc.input._reload_touch_rules()`?——`touch_classic_tap` 是 rule 键，由 `rules.json` 落 false ⇒ 设置项写 `Settings`、`McInput` 读 `Settings.touch_classic_tap() or rule(...)`——**简化**：`McInput` 判 `bool(_Settings.touch_classic_tap())`（引擎 internal 可读 Settings）+ rule 作缺省；`hud_pause.gd` 在 `internal/` 合法〕）；`death.tscn`（继承 `death_base`：按钮 240×48、标题放大）；`tooltip.tscn`（继承 `tooltip_base`：字号 +4、偏移 (16, −16)）。
3. **触屏交互语义**（基场景脚本加触控分支，引擎 `internal/`）：
   - `hud_screen.gd` tooltip：现状 `mouse_entered` 显示——触屏 = 槽 `gui_input` 收 `InputEventScreenTouch.pressed` 起 `hold_ticks`（rule）计时，到则 `_show_tooltip(stack, 槽中心 + 偏移)`，松开隐藏（≤ 10 行；`emulate_mouse_from_touch` 已让触摸产生 mouse enter，但长按语义需显式计时）。
   - **拖出快捷栏 = 丢弃**（spec §6.3）：`hud_hotbar.gd`（常驻快捷栏，W10-02 已加 `gui_input`）：槽 `ScreenTouch.pressed` 起若 `ScreenDrag` 位移 > `TOUCH_BUTTON`（48 px）且终点在 hotbar rect 外 → `Mc.input._touch_once(&"drop")` + `_touch_held[&"sprint"]` 一帧（整组丢弃语义 = W3-02 `drop + sprint`）——**只在非屏幕栈打开时**（`_touch_mode` 且 `Mc.hud._stack.is_empty()` 白盒？`hud_hotbar` 是 internal 可读 `Mc.hud._stack`——T8 引擎内允许但基线；改用 `Mc.input.is_pressed(&"drop")` 阻断时恒假的特性：屏幕打开时输入已阻断 ⇒ 不必判栈）；拖拽期间槽图标跟指（addon `GrabbedItemStackView` 走鼠标模拟，触屏长按拖进屏幕内的拖放由 addon 处理）。
   - 点按拾放 / 长按拖拽：addon 经 `emulate_mouse_from_touch` 把触摸转鼠标 ⇒ 单指点 = 左键、长按 = 按住左键拖（W4-02 拖拽逻辑自动生效）；右键语义（拆半 / 单放）触屏 = **长按槽 ≥ hold_ticks 且未位移** → `_grab_stack(index, ceil)`（≤ 8 行，`hud_screen.gd` 槽 `gui_input`）；记偏差"Bedrock 原版 = 长按拆半"一致。
4. **`skin.tres`** `scenes` +`inventory crafting furnace pause death tooltip`（6）→ 共 15 条目。
5. **`hud_shot.gd`**：`--skin=bedrock_touch --scene={touch_basic, touch_inventory, touch_crafting, touch_furnace, touch_pause, touch_settings, touch_death, touch_day}`（复用既有 scene 逻辑 + skin 参数；`touch_furnace` 含熔炉方块的输入 / 燃料 / 输出 + 玩家背包；`touch_settings` 打开设置面板）；像素断言：① 安全区外 HUD 像素 = 0；② 槽区非背景 ≥ 60%；③ 按钮区 ≥ 90%；④ 两皮肤同 scene 的 `InventoryView` 数相等。
6. **两皮肤信息等价用例**：`GUT(unit/test_hud_touch_screens.gd)` 列出 18 组件 id 对两皮肤逐一 `scene_file_path` / 根类型 / `InventoryView` 数 / `_mirror` 槽索引映射，差异只在文件路径与 rect。

## 验收
1. `GUT(unit/test_hud_touch_screens.gd)`（vanilla + 真实世界 + `_set_touch_mode(true)`）：① 开 `inventory` → 根 `scene_file_path` 含 `bedrock_touch/`、`InventoryView.get_instances()` 4（Craft 2×2 / Result / Main / Hotbar；盔甲占位 Panel 不算）、`cell_size`：Craft (32,32)、Main / Hotbar (28,28)、面板 rect == 安全区、`_mirror` 槽 0 ↔ `Main[0]`；② `crafting` 3×3 (32,32) + Result + Main + Hotbar；③ `furnace`：Input / Fuel / Output (32,32) + Main + Hotbar（W10-01 基场景）、Shift 点 Main 煤 → Fuel；④ 暂停钮（`touch_controls` `_on_pause`) → 栈顶 `pause`、三按钮 `size.y >= 48`、`_on_open_settings` → 五控件 + `TouchClassic` 可见；`TouchClassic.toggled(true)` → `settings.cfg` `touch_classic_tap=true` 且 `Mc.input` 点按 = `attack`（联动 W10-02 ⑦）；⑤ 长按槽 9 tick 静止 → tooltip `visible` 且文本 = `HudText.item_name`；⑥ 拖出快捷栏：槽 0 `apple×3`，`ScreenTouch(槽中心)` → `ScreenDrag` 位移 60 → 松开 → 场景 `mc:item` count 3 `thrown` 真、槽 0 空；⑦ 长按槽拆半：槽 20 `stick×5` 长按 9 tick → 光标 3、槽 20 剩 2；⑧ 两皮肤等价：切 `java_desktop` 后同屏 `InventoryView` 数 / `_mirror` 映射逐一相等、`screen_id` 相等；⑨ 全部 6 屏 + 常驻 rect ⊆ 安全区（`hud_layout.in_safe`）。
2. `DESK(hud_shot.tscn -- --skin=bedrock_touch --scene=<8 个>)` → 8 个 exit 0 + `godot/test-results/hud/touch_*.png`；read_image 目检：全屏面板、槽 28/32 px、按钮 ≥ 48、无准星、D-pad / 跳跃 / 潜行 / 暂停钮在屏、心 / 腿在快捷栏上方、tooltip（inventory 图光标持物）；安全区像素断言 8/8 过。
3. `npm test` 全绿：T1 M 179（`hud_pause.gd` / `hud_screen.gd` / `hud_hotbar.gd` 内部）；T2 `bedrock_touch/**` 零命中、无 Script 资源、`ext_resource` 只指 `res://mc_engine/public/hud/*_base.tscn` + 本包；T3（`TOUCH_SLOT_MAIN 28` 入 `file_allow`）；T8 不升；既有 `test_inventory_screen` 9 / `test_pause_settings` 7 / `test_hud_components` 7 零回归（桌面路径）。

## 不要做
- 不做自定义布局编辑 / 分页物品栏 / 搜索；不做 Bedrock 贴图绘制（纯色 + 符号占位）；不做配方书；不做箱子屏（M4）；不做手机横竖屏切换重排（固定横屏 320×240 画布）。
- 不在皮肤场景挂脚本；不改 `hud_screen.gd` 屏幕语义（只加触控分支 ≤ 30 行合计）；不动 `addons/**`；不改 `mc_hud.gd` / `mc_input.gd`（W10-02 定型；`TouchClassic` 读 Settings 由 W10-02 预留 `_Settings` 读法——若未预留则本票加 1 行）。
- 不把 Java 皮肤改成全屏（Java 面板 176×166 不动）。

## 提示
- 28 px vs 32 px：`InventoryView.cell_size` 每视图独立设；`_mirror` 索引按 `_view_nodes[i]` 与格尺寸无关（W4-02 实测）。
- 场景覆盖写法（W4-01 提示）：`[node name="Main" parent="." index="5"]` + `cell_size = Vector2(28, 28)` + `position = Vector2i(34, 84)`；节点名 / 树序必须与基场景一致（Shift 目标序靠树序）。
- 拖出丢弃的触摸注入：`InputEventScreenDrag.relative` 累加；`hud_shot` 用 `--scene=touch_inventory` 时先 `inventory.add` 3 种物品。
- `TouchClassic` CheckButton 文本键 `options.touchClassicTap`——`vanilla/lang/zh_cn.json` 缺键 ⇒ 回键本身（W4-04 口径），本票补 `lang/{en_us,zh_cn}.json` 各 1 行（数据）。
- 等价用例的 18 id 清单直接取 `McHUD._resident_ids` + 屏幕集 `inventory crafting furnace pause death`（`chest / title / debug / armor` 两皮肤皆基场景 / 无，跳过）。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
（实现者填：6 屏 rect / 槽实测、两皮肤等价表、拖出丢弃 / 拆半 / tooltip 实测、8 截图路径 + 安全区像素、偏差（图标不放大等）、未决，≤ 15 行）
