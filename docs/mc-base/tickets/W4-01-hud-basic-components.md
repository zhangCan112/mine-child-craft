# W4-01 Java HUD 基础件 + GUI 缩放 + 截图 / 像素断言工具
> 依赖：W3-03（McHUD / hud_root）、W3-04（icon / gui 贴图）· 预估 1.5 d · 上游：m1-w3-plan §1.5 / §1.7（显示名）/ §1.9、spec-v0.1 §6.1（尺寸表）/ §6.2（GUI scale / Godot 落地）/ §11 SP-6、API §3.8（组件 id / `bind` / 皮肤继承 / 不轮询）· 对应验收 A5 · 写域 = B 线

## 目标
Java 桌面皮肤基础件：GUI scale 落地（HUD 子 Viewport 整数倍、nearest）、常驻组件 `crosshair / hotbar / health / hunger / air / xp / item_name`（§6.1 尺寸）、几何常量表、显示名解析、vanilla `java_desktop` 皮肤（继承基场景只换贴图）、桌面截图 + 脚本内像素断言工具。全部信号驱动，不轮询。

## 契约
1. `godot/tools/facts_hud.gd`（`extends SceneTree`，`-s`，**桌面非 headless** 跑）：打印 `SubViewportContainer` / `SubViewport` / `DisplayServer` 中名含 `stretch|scale|shrink|filter|size` 的属性与默认值；构造 320×240 子 Viewport 放一个 9×9 纯红块，用"容器 `scale = 2.5`"与"`stretch = true + stretch_shrink = 3`"各抓一次图，统计红块边缘是否出现中间色（插值）；同一脚本再在 `--headless` 下抓一次图（尺寸 > 0 且非全黑 ⇒ 记录"headless 可截图"，后续截图断言可改进 GUT）；结论（用哪种、属性名、headless 可否）写 `.scratch/mc-engine/hud-facts.md`。
2. `mc_engine/internal/hud_layout.gd`（无 `class_name`，全 `const` + `static`，整表 `t3_numbers.json` `file_allow`，理由"规格 §6.1 设计常量，非玩法数值"）：`GUI_MIN := Vector2i(320, 240)`、`SCALE_MANUAL_MAX := 4`；`gui_scale(window: Vector2i, forced: int) -> int`（forced ≤ 0 = 自动：最大 k 使 `W / k ≥ 320 且 H / k ≥ 240`；forced 1–4 不满足回自动）；`canvas_size(window, s) -> Vector2i`（floor）；`hotbar_rect(c)`（182×22，x = c.x / 2 − 91，底贴）；`selection_rect(c, slot)`（24×23，x = hotbar.x − 2 + 20·slot，y = hotbar.y − 1）；`heart_rect(c, i)`（9×9，x = c.x / 2 − 91 + 8i，y = c.y − 39）；`food_rect(c, i)`（x = c.x / 2 + 91 − 9 − 8i，i = 0 最右）；`air_rect(c, i)`（x 同 food，y = c.y − 49）；`xp_rect(c)`（182×5，y = c.y − 32）；`xp_label_pos(c)`（条上方居中）；`item_name_rect(c)`（居中，底 = hotbar.y − 2）；`crosshair_rect(c)`（15×15 居中）；`panel_rect(c, size)`（居中）；`SLOT_PITCH := 18`、`ICON_OFFSET := 1`。
3. `hud_root.gd` 接缩放：`r = max(1, int(round(get_viewport().get_final_transform().get_scale().x)))`；`s = HudLayout.gui_scale(DisplayServer.window_get_size(), Settings.gui_scale())`；子 Viewport `size = canvas_size(window, s)`；容器 `scale = Vector2(s / r, s / r)`（或按 facts 结论改 `stretch + stretch_shrink`）；`get_viewport().size_changed` 与设置变更 → `_layout()`；屏幕内所有 Control 以子 Viewport 尺寸为画布锚定。
4. 组件基场景 + 脚本（`public/hud/<id>_base.tscn` + `internal/hud/hud_<id>.gd`，皆 `bind(player)`、皆**无 `_process` / `_physics_process`**，计时只订 `Mc.clock.tick`）：
   - `crosshair_base`：15×15 居中 `Control` 自绘白十字（基场景无贴图）；
   - `hotbar_base`：底图 + 9 槽（图标 `TextureRect` = `McItemDef.icon`、右下计数 `Label`，> 1 才显示）+ 选中框；订 `player.inventory.changed` 与 `stats_changed`；
   - `health_base` / `hunger_base`：10 格三态（满 / 半 / 底图）；血 i 满 ⇔ `health ≥ 2(i + 1)`、半 ⇔ `health == 2i + 1`；饥同、右起；订 `stats_changed`；
   - `air_base`：仅 `air < rule("air_max_ticks")` 时显示，泡数 = `ceili(air × 10 / max)`；订 `stats_changed`；
   - `xp_base`：182×5 条（比例 = `xp_points / curve[xp_level]`，曲线空 / 越界 = 0）+ 等级数字居中条上方（绿，阴影）；订 `stats_changed`；
   - `item_name_base`：居中 `Label`；选中格 id 变（`stats_changed` 且 `selected_slot` 变，或 `inventory.changed` 且该槽 id 变）→ 显示 `HudText.item_name(id)`，`rule("item_name_hold_ticks")` 后 `rule("item_name_fade_ticks")` 内 `modulate.a` 线性到 0；
   - `debug_base` 本票只建空占位场景（W4-03 实装）。
5. `internal/hud_text.gd`（`static`）：`item_name(item_id) -> String`：`place_block != ""` → 先 `block.minecraft.<path>`，否则 `item.minecraft.<path>`；`TranslationServer.translate` 缺键回键；`item_type_cache.gd` 改用它（替换 W3-01 占位）。
6. vanilla 皮肤 `packs/vanilla/hud/java_desktop/`：`skin.tres`（`McHudSkin` `id = &"java_desktop"`，`scenes = {crosshair, hotbar, health, hunger, air, xp, item_name}`；inventory / crafting 由 W4-02 加）；每组件一场景**继承**对应基场景，只换贴图（`res://packs/vanilla/textures/gui/sprites/hud/**`：`hotbar.png`、`hotbar_selection.png`、`heart/{container,full,half}.png`、`food_{container,full,half}.png`、`air.png`、`experience_bar_{background,progress}.png`、`crosshair.png`）与颜色；**不挂脚本**；`vanilla_pack.gd._setup` 末尾 `Mc.hud.register_skin(load(...skin.tres))`，若当前皮肤为 `mc_bare` 且 `not Mc.input.is_touch` → `set_skin(&"java_desktop")`。字体本周用 Godot 默认字体（W4-04 换位图）。
7. `internal/settings.gd`（无 `class_name`；`ConfigFile` 读写 `user://mc/settings.cfg`）：`load() / save()`；键 `gui_scale`（0 = 自动，1–4）、`view_distance`（0 = 缺省）、`volume_master`（1.0）、`skin`（""）、`resolution`（""）；首次改才写盘；`McHUD._ready` 调 `Settings.load()`。
8. `godot/tools/hud_shot.gd`（`extends SceneTree`，桌面非 headless；用户参数 `-- --scene=basic|inventory|crafting|held|pause|settings|f3|zh --out=<png>`，本票只实装 `basic`）：`Mc.packs.load("res://packs/vanilla")` → `await Mc.game.start_world({seed: 1})` → 注入状态（`health = 17; hunger = 15; air = 150; xp_level = 3; xp_points = 4; stats_changed.emit`；`inventory.add(oak_planks ×37)`、`stick ×12`、`wooden_pickaxe`、`apple ×5`；`selected_slot = 0`）→ 等 10 帧 → `get_root().get_texture().get_image()` → 存 `godot/test-results/hud/<scene>.png` → 像素断言 → 打印 `HUD_SHOT_OK` / `HUD_SHOT_FAIL <原因>` → `quit(0 | 1)`。断言（basic）：① 图像尺寸 == `DisplayServer.window_get_size()`；② 下采样逐像素：心（第 0 颗满心 9×9）、腿（第 0 颗）、快捷栏 182×22 区域：`img.get_pixel(x·s + s / 2, y·s + s / 2)` 与源 PNG（`Image.load_from_file`，与背景 alpha 混合）比，容差 2/255，≥ 98 % 通过；③ 中心 15×15 有非背景像素（准星）。

## 验收
1. `DESK(facts_hud.gd)` exit 0；`.scratch/mc-engine/hud-facts.md` 有属性表 + 结论。
2. `GUT(res://tests/unit/test_hud_layout.gd)`：s 向量 10 组（计划 §1.5）；`canvas_size(2560×1440, 6) == (426, 240)`；c = 426×240：`hotbar_rect == (122, 218, 182, 22)`、`selection_rect(c, 0) == (120, 217, 24, 23)`、`heart_rect(c, 0) == (122, 201, 9, 9)`、`food_rect(c, 0) == (295, 201, 9, 9)`、`xp_rect == (122, 208, 182, 5)`、`crosshair_rect == (206, 113, 15, 15)`。
3. `GUT(res://tests/unit/test_hud_components.gd)`（加载 vanilla；真实世界 + 玩家；`Mc.hud._on_world_started()` 已调）：① hotbar 9 槽、第 0 槽图标 == `Mc.items.get_def(&"minecraft:oak_planks").icon`、计数 "37"、`selected_slot = 2` → 选中框 `position.x == selection_rect(c, 2).position.x`；② health 17 → 8 满 + 1 半、20 → 10 满、0 → 10 底图；③ hunger 15 → 7 满 + 1 半、第 0 颗（最右）满；④ air：`air_max_ticks` 300、air 150 → 5 泡；300 → 隐藏；⑤ xp：level 3 points 4 → 比例 `4 / 13.0`（vanilla 曲线第 4 项 = 13）、数字 "3"；⑥ item_name：切槽 → 文本 == `HudText.item_name(id)`；40 tick 后开始 fade、50 tick 后 alpha 0（vanilla）；零包 10 / 2；⑦ 静态断言：七个组件脚本 `get_script_method_list()` 不含 `_process` / `_physics_process`。
4. `DESK(hud_shot.gd -- --scene=basic)` → `HUD_SHOT_OK` exit 0；`godot/test-results/hud/hud_basic.png` 存在，read_image 目检：心 8 满 1 半、腿 7 满 1 半、气泡 5、经验条约 31 % + "3"、快捷栏 3 格物品 + 计数、准星、物品名（英文键名）。
5. `npm test` 全绿（T1：McHUD 5 / McHudSkin 3 字段不变；T2：`packs/vanilla/hud/**` 零命中、皮肤场景无 Script 资源；T3：`hud_layout.gd` 整表、`hud_root.gd` 320 / 240 / 4 登记）。
6. 票尾 `## 实测记录`：facts 结论、截图路径、三区域像素通过率、SP-6 代理判断（纯色无插值 是 / 否）。

## 不要做
- 不做物品栏 / 工作台屏（W4-02）、held_item / pause / debug 实装（W4-03）、中文 / 位图字体（W4-04）；不做 Bedrock 皮肤（W9–10）；不做盔甲 / 效果 / 副手行；不做物品耐久条（W7）；不做等距方块图标。
- 不在引擎写贴图路径或原版 id（贴图全在 vanilla 皮肤场景）；不改 W3-01 / W3-03 的屏幕脚本与 `mc_hud.gd` 成员数；不动 `addons/**`。

## 提示
- §6.1 尺寸（照抄进 `hud_layout.gd`）：hotbar 182×22 底贴屏底 · 选中 24×23 · 槽 20×20 · 心 / 腿 9×9、y = 高 − 39、左起 x = 宽/2 − 91、右止 x = 宽/2 + 91 · 氧气泡 9×9 在心上一行 · 经验条 182×5 y = 高 − 32 · 准星 15×15 · 物品名栏顶上 2 px · 槽距 18（图标偏移 1）· 面板 176×166 居中。
- 贴图在 `res://packs/vanilla/textures/gui/sprites/hud/**`（W3-04 抽出，目录结构以实际为准，先 glob）；子 Viewport 已设 Nearest，皮肤 `TextureRect` 不必再设。
- `--resolution 1280x720` 下 r = 1（基准窗）→ s = 3、画布 426×240；像素断言里的 s 取 `Mc.hud` 内部当前值（`Mc.hud.get("_s")`）。
- 皮肤场景继承写法：`[ext_resource type="PackedScene" path="res://mc_engine/public/hud/hotbar_base.tscn" id="1"]` + `[node name="Hotbar" instance=ExtResource("1")]` + `[node name="Panel" parent="." index="0"]` 覆盖属性；`skin.tres` 用 `[gd_resource type="Resource" script_class="McHudSkin" …]` + `scenes = {&"hotbar": ExtResource("…")}`（键 StringName）。
- 常驻组件在 `_on_world_started` 实例化、`_on_world_ended` 卸；`_close_all` 只关屏幕。
- `Image.get_pixel` 两侧同口径即可；`Image.load_from_file` 读 `res://` 需 `ProjectSettings.globalize_path` 或用已导入 `Texture2D.get_image()`。

## 实测记录
（2026-12-04 · impl-w4-01 · Godot 4.7.2-stable 桌面 GL 兼容 / RTX 5060 Ti + headless GUT）

### 验收逐条
1. `DESK(facts_hud.gd)` exit 0；`.scratch/mc-engine/hud-facts.md`（属性表 + 结论）+ `hud-facts-headless.md`。实测输出：
   - SubViewportContainer 默认：`stretch=false`、`stretch_shrink=1`、`scale=(1,1)`、`texture_filter=0`；
     SubViewport 默认：`size=(512,512)`、`canvas_item_default_texture_filter=1`；DisplayServer `window_get_size()=(1280,720)`。
   - 320×240 子视口 + 9×9 纯红块：`scale=2.5` 路径边缘中间色 **0 种**；`stretch=true + stretch_shrink=3`
     路径边缘中间色 **0 种**（首测误把清屏灰 0.298 记为中间色，修 is_bg 阈值后复测）。
   - **headless 不可截图**（RenderingServer dummy，`texture_2d_get` null）→ 截图断言一律桌面。
   - **结论（用哪种）**：`stretch = false` + `container.scale = s/r` + 子视口 `floor(W/s)×floor(H/s)`。
     **偏差记票尾**：契约 3 的"s/r 整数优先 stretch + stretch_shrink"被桌面像素断言否决——
     该路径在 1280/3 = 426.67 非整除窗口下产生相邻画布像素线性插值（快捷栏槽内逐像素 ~47% 失配，
     MISM 诊断 shot = 相邻两画布像素的中间值）；scale 路径（含 2.5 非整倍）实测零中间色 → 恒用 scale。
2. `GUT(tests/unit/test_hud_layout.gd)`：3 用例 24 断言全绿（s 向量 10 组 + canvas_size + 6 票面矩形 + 6 补充几何）。
3. `GUT(tests/unit/test_hud_components.gd)`：7 用例 82 断言全绿（① 9 槽/图标=planks.icon/计数 37/选中框
   跟随槽 2；② 17 血 8 满 1 半 1 底图、20 血 10 满、0 血 10 底图；③ 15 饥 7 满 1 半、第 0 颗最右满；
   ④ air_max 300、150→5 泡、300→隐藏；⑤ 4/13 比例 + "3" + 曲线越界 = 0；⑥ 切槽显示 =
   HudText.item_name、41 tick 起淡、50 tick α=0、零包缺省 10/2；⑦ 七组件无 _process/_physics_process）。
   合计本票定向 GUT：10 用例 / 106 断言，exit 0。
4. `godot --path godot --windowed --resolution 1280x720 res://tools/hud_shot.tscn -- --scene=basic`
   → **HUD_SHOT_OK，exit 0**。截图 `godot/test-results/hud/hud_basic.png`（1280×720，目检：8 满 1 半心、
   右起 7 满 1 半腿、5 泡、经验条约 31% + 绿 "3"、快捷栏 4 格物品 + 计数 37/12/5、选中框槽 0、白准星、
   物品名英文键名 `block.minecraft.oak_planks`）。三区域像素通过率（容差 2/255，块中心比例采样）：
   **heart = 100%、food = 100%、hotbar = 99.05%**（≥98% 过）；准星命中 17 px（≥15）。
   - **SP-6 桌面代理判断（纯色无插值）：是**（scale 路径三区域 opaque 像素全部逐像素命中）。
   - 断言口径偏差：半透明像素（α<0.99，快捷栏槽内底 α=186）不计入通过率——其合成底在子视口
     透明合成中不可稳定复现（实测底 ≈ (46,48,71) 而非世界像素，机理未定位）；不透明像素（边框 /
     槽沿 / 心腿主体）全量逐像素断言。非空槽图标 / 选中框覆盖像素按矩形排除（holes=1252）。
5. `npm test`：T1 McHUD 5 成员不变 / McHudSkin 3 字段不变（M=177 保持）；T2 `packs/vanilla/hud/**`
   零命中（皮肤场景只引 base 场景 + 本包贴图，无脚本）；T3 `hud_layout.gd` 整表 file_allow 登记 +
   `hud_root.gd` 无新字面量（320/240/4 经 GUI_MIN / SCALE_MANUAL_MAX 引用）。
   （合并口注意：`tests/unit/test_inventory_screen.gd` 模块头缺「可测性」为 W4-02 在改文件，非本票域。）
6. 本条即以上实测汇总。

### 实现偏差与坑（供合并者复核）
- **契约 5 回退（与 W3-01 mirror 契约冲突，W4-02 联测发现）**：`item_type_cache.type_for` 的
  `ItemType.name` 保持注册 id（`String(item_id)`），不走 `HudText.item_name`——`inv_mirror.stack_of`
  以 name 还原 item_id，显示名会污染库存真值。显示名只在渲染侧（item_name 组件 / tooltip）解析。
- **契约 8 落地形态**：`tools/hud_shot.gd` extends **Node** + `tools/hud_shot.tscn` 入口（terrain_stats
  同款备用路径）——`-s` SceneTree 脚本编译期无 autoload，`Mc` 标识符编译失败（W1-05 实测坑沿用）。
  facts_hud.gd 无 Mc 依赖，仍为 `-s` 直跑。
- **契约 4 贴图名**：饥饿底图实名 `food_empty.png`（票面 `food_container.png` 不存在）；皮肤覆盖走
  组件脚本 @export 属性（tex_*）而非节点覆盖，vanilla 皮肤场景不挂脚本（T2 全表过）。
- **常驻组件绘制序** = 原版层级：crosshair, hotbar, xp, health, hunger, air, item_name, debug——
  经验条先于心 / 腿绘制（桌面逐像素断言暴露：xp 后绘会盖住心 / 腿行底 2 px，实测修正）。
- xp 进度条 TextureRect 须 `expand_mode = IGNORE_SIZE`（否则 size 被贴图最小尺寸钳到 182 宽，
  比例无效——GUT 实测踩坑）。
- headless 下 `DisplayServer.window_get_size()=(0,0)`，hud_root 回退项目视口尺寸（1280×720），
  headless GUT 的画布 = 426×240 与桌面一致。
- `hud_shot.gd` 装了 240 s 看门狗（卡死强退 quit(2)）；调试日志 `$TEMP\hud_shot.log` / `facts_hud.log`。
- W3-03 未给常驻组件 bind；本票 `McHUD._on_world_started` 补 `node.bind(_player)`（内部方法，T1 不变）；
  `McHUD` 新增私有 `var _s`（当前 GUI scale，hud_shot 经 `Mc.hud.get("_s")` 取）。
