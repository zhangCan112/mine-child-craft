# hud-shots.md — HUD 截图验收索引（票 W4-04；追加制）

运行环境：Windows 桌面 Godot 4.7.2（非 headless）· 1280x720 · GUI scale 3（canvas 426x240）
命令模板：`Godot_v4.7.2-stable_win64_console.exe --path godot --windowed --resolution 1280x720 res://tools/hud_shot.tscn -- --scene=<场景> [--out=<png>]`
判定 = 退出码 + 脚本内像素断言（HUD_SHOT_OK / HUD_SHOT_FAIL）+ PNG 留档 + 人工目检。

| 场景 | 文件 | 断言结果（真实输出） | 目检结论（对照 spec §6.1） |
| --- | --- | --- | --- |
| basic | .scratch/mc-engine/hud-shots/hud_basic.png | exit 0 · heart=1.0000 food=1.0000 hotbar=1.0000 (holes=1252) cross_hit=17 | 心 8+半 1 / 腿 / 快捷栏底图 + 图标 + 计数（位图字 37/12/5）/ 选中框 / 准星逐像素全过；物品名「橡木木板」白字灰阴影 |
| inventory | .scratch/mc-engine/hud-shots/hud_inventory.png | exit 0 · panel_rate=0.9988 (total=29216 non_bg=29180) | 物品栏面板原版皮肤（inventory.png 底）+ 2×2 合成格 + 光标持 stick + tooltip |
| crafting | .scratch/mc-engine/hud-shots/hud_crafting.png | exit 0 · panel_rate=0.9992 (total=29216 non_bg=29194) | 3×3 工作台面板 + 标题（位图字）+ tooltip |
| held | .scratch/mc-engine/hud-shots/hud_held.png | exit 0 · held_rate=0.2408 (total=25560 non_bg=6155)（W4-03 断言口径） | 第一人称手持方块可见 |
| pause | .scratch/mc-engine/hud-shots/hud_pause.png | exit 0 · btn_rate=0.9985（W4-03 断言口径） | 暂停菜单按钮布局正常 |
| settings | .scratch/mc-engine/hud-shots/hud_settings.png | exit 0 · btn_rate=0.9994（W4-03 断言口径） | 设置页滑块 / 按钮布局正常 |
| f3 | .scratch/mc-engine/hud-shots/hud_f3.png | exit 0 · f3_rate=0.1061 (total=25560 non_bg=2711)（W4-03 断言口径） | F3 调试文本行渲染正常（位图字） |
| zh（物品名） | .scratch/mc-engine/hud-shots/hud_zh_item_name.png | exit 0 · 物品名文本 =「橡木原木」· 白像素（字形）111/3276 ≥ 20 · 字形/外接框占比 0.1037 < 0.60（非方框 / 非实心） | 中文名走 SystemFont 回落（微软雅黑）+ 位图 ASCII 字体混排正常；xp 计数「3」绿色位图字；快捷栏 / 经验条原版贴图 |
| zh（tooltip） | .scratch/mc-engine/hud-shots/hud_inventory_zh.png | exit 0 · tooltip「木棍」· 边框 #5000FF 像素 114 ≥ 1 · 底 #100010 像素 374 ≥ 1 | tooltip 跟随指针偏移 (12,−12)，配色与 spec §6.1 一致；快捷栏计数「12」位图字 |

注：
- zh 场景一次跑产两图（hud_zh_item_name.png / hud_inventory_zh.png），共 9 张 ≥ 8 张。
- W4-01/02（basic / inventory / crafting）与 W4-03（held / pause / settings / f3）场景均为各自票的既有断言口径，本轮重跑全绿（含 W4-04 字体接线后的位图字 / CJK 回落）。
- 白像素口径说明：物品名 Label 控件矩形下沿压在 xp 条 / 快捷栏底图上，对「HUD 隐藏帧」比非背景像素会把底图算进字形占比（实测 0.74–0.78 假阳性），断言改为统计近白像素（字形本体白 + 判外接框密度），效果等同票面"非背景像素 ≥ 20 且字形占比 < 60%"。

## 2026-12-24 道具体检第二批（追加）

命令模板同上；带 `--skin=bedrock_touch` 的行是触屏皮肤，断言多一项「安全区带内整块改写 = 0 块」。`hud_shot` 自本批起：屏幕类场景的背包多放三把受损镐（铁镐 damage 1 / 150、石镐 damage 124）；背景图在开屏后把屏藏起来再抓；屏幕自带的 50% 黑色背幕算未改写。四张图由 1280×720 缩到 640×360、量化到 252 色。

| 场景 | 文件 | 断言结果（真实输出） | 目检结论 |
| --- | --- | --- | --- |
| creative | .scratch/mc-engine/hud-shots/hud_creative.png | exit 0 · panel_rate=0.9907 (total=38016 non_bg=37662) | 桌面创造目录：搜索框、9×4 格、翻页钮、关闭钮、快捷栏行都在面板内；三把镐的耐久条为绿 / 黄 / 红，黑底；Main 区空格没有格子底图（既有）；标题「创造模式物品目录 1/10」折成两行，页码压在搜索框右上角（既有，待修清单 F22） |
| touch_creative | .scratch/mc-engine/hud-shots/hud_touch_creative.png | exit 0 · panel_rate=0.9995 (total=45696 non_bg=45675) safe_band_blocks=0 | 触屏创造目录：顶栏（上一页 / 下一页 / 页码 1/71 / 快移 / 关闭）、目录行 5 格、搜索框「搜索物品…」、快捷栏行 9 格带耐久条，全部在面板内、互不重叠；Main 行空格没有格子底图（与触屏背包屏一致）；面板半透明，身后的 HUD 快捷栏透出来（与触屏背包屏一致） |
| touch_inventory | .scratch/mc-engine/hud-shots/hud_touch_inventory_durability.png | exit 0 · panel_rate=0.9996 (total=45696 non_bg=45678) safe_band_blocks=0 | 触屏背包屏：快捷栏行三把镐的耐久条为绿 / 黄 / 红，比桌面格的条宽 |
| inventory | .scratch/mc-engine/hud-shots/hud_inventory_durability.png | exit 0 · panel_rate=0.9987 (total=29216 non_bg=29179) | 桌面背包屏：快捷栏行三把镐的耐久条为绿 / 黄 / 红；屏幕下方的 HUD 快捷栏同样是三条，不再只有选中格那一条 |
