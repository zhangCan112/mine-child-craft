# W4-04 zh_cn 接入 + HUD 截图验收
> 依赖：W3-04（烘焙器链 / icon）、W4-02（屏幕皮肤 / tooltip）、W4-03（全部组件）· 预估 1.0 d · 上游：m1-w3-plan §1.7、spec-v0.1 §5.1（zh_cn 行）、§6.1（字体 / 阴影 / tooltip）、decisions-log P-13、API §3.8（显示名经 `TranslationServer`）、§3.12（manifest）· 对应验收 A8 · 写域 = B 线（`.scratch` 记录）

## 目标
中文接入（P-13）：`zh_cn.json` → `.po` → `TranslationServer`（物品 / 方块名）；位图 ASCII 字体 + CJK 回落字体进 vanilla 皮肤；全 HUD 截图验收（≥ 8 张）并落 `.scratch/mc-engine/hud-shots.md`（截图索引 + 目检记录 + 像素断言结果）。

## 契约
1. `godot/tools/bake-vanilla-lang.mjs`（零依赖，风格照其它烘焙器）：输入 `raw/lang/zh_cn.json`；输出 `packs/vanilla/lang/zh_cn.po`（UTF-8 无 BOM；头 `msgid ""` / `msgstr ""` / `"Language: zh_CN\n"` / `"Project-Id-Version: vanilla 1.21.4\n"` / `"Content-Type: text/plain; charset=UTF-8\n"` / `"MIME-Version: 1.0\n"`）；只收 `item.minecraft.*` / `block.minecraft.*`；每条 `msgid "<键>"` + `msgstr "<中文>"`（转义 `"` 与 `\`，换行用 `\n`）；`--verify`：重算 sha1 比 `bake-manifest.json`（追加）并打印 `{keys}`，< 1500 → exit 1。
2. `packs/vanilla/manifest.json` 加 `"lang": "lang/*.po"`、`"locale": "zh_CN"`；`mc_packs.gd`：`_collect_data` 支持 `.po`（非 JSON / 非 tres 的第三类）；`load` 末尾对每个 `.po` → `ResourceLoader.load(path)` 得 `Translation` → `TranslationServer.add_translation` 并记录到本包；manifest `locale` 非空且 `ProjectSettings.get_setting("mc/locale", "")` 为空 → `TranslationServer.set_locale(locale)`；`unload` → `remove_translation`。
3. 字体：烘焙器另产 `packs/vanilla/font/mc_ascii.fnt`（BMFont 文本：`info face="mc_ascii" size=8`、`common lineHeight=9`、`page id=0 file="default.png"`、`chars count=95`：`char id=<32+i> x=(i%16)*8 y=floor(i/16)*8 width=6 height=8 xoffset=0 yoffset=0 xadvance=7 page=0 chnl=0`——行列映射**以 read_image 目检 `default.png` 校正**）；Godot 导入 `.fnt` 得 `FontFile`；`packs/vanilla/hud/java_desktop/font_cjk.tres`（`SystemFont`：`font_names = ["Microsoft YaHei", "Noto Sans CJK SC", "PingFang SC"]`，`antialiasing = 0`、`hinting = 0`、`subpixel_positioning = 0`、`font_size` 不设）；`font_main.tres`（`FontVariation`：`base_font = mc_ascii`，`fallbacks` 由 `mc_ascii` 的 `fallbacks = [font_cjk]` 承担——直接在导入后的 `mc_ascii.fnt` 导入设置里加 fallback，或用 `FontVariation`）；vanilla 皮肤所有 `Label`（物品名 / 快捷栏计数 / tooltip / 标题 / 经验等级）`theme_override_fonts/font` 指向它，`LabelSettings`：`font_size = 8`、`shadow_color = Color("#3F3F3F")`、`shadow_offset = Vector2(1, 1)`。
4. `hud_text.gd` / `item_type_cache` 不改（W4-01 已定键序，`ItemType.name` 自动变中文）；`hud_shot.gd` 加 `--scene=zh`（= basic 且选中 `oak_log` 显示物品名；再开物品栏屏并显示 `stick` tooltip）→ `hud_zh_item_name.png` / `hud_inventory_zh.png`；CJK 断言：物品名 `Label` 矩形内非背景像素 ≥ 20 且字形占比 < 60 %（非方框 / 非实心）；tooltip 断言：边框紫 `#5000FF` 与底 `#100010` 像素各 ≥ 1。
5. `.scratch/mc-engine/hud-shots.md`（write 直写，只追加不删）：表 = 场景 | 文件 | 命令 | 断言结果 | 目检结论（对照 spec §6.1：心 / 腿 / 快捷栏 / 经验条 / 物品名 / 面板 / 手持 / 暂停 / 设置 / F3 / 中文）。

## 验收
1. `node godot/tools/bake-vanilla-lang.mjs` → `--verify` exit 0（打印 keys ≥ 1500）；`--import` 两遍后 `Test-Path godot/packs/vanilla/lang/zh_cn.translation` 与 `font/mc_ascii.fnt` 的导入产物为 true。
2. `GUT(res://tests/unit/test_vanilla_lang.gd)`：`Mc.packs.load("res://packs/vanilla")` 后 `TranslationServer.get_locale() == "zh_CN"`、`translate("item.minecraft.stick") == "木棍"`、`"block.minecraft.crafting_table" == "工作台"`、`"block.minecraft.oak_log" == "橡木原木"`、`HudText.item_name(&"minecraft:oak_planks") == "橡木木板"`（`place_block` 路径）、`HudText.item_name(&"minecraft:stick") == "木棍"`；`unload("vanilla")` → `translate("item.minecraft.stick") == "item.minecraft.stick"`；ProjectSettings `mc/locale = "en"` 时 `set_locale` 不被改（`after_each` 清掉）。
3. `DESK` 全套：`basic / inventory / crafting / held / pause / settings / f3 / zh` ≥ 8 张 exit 0；`hud_zh_item_name.png` 物品名 CJK 断言过（文本 = "橡木原木"）；`hud_inventory_zh.png` tooltip "木棍" + 配色断言过。
4. `npm test` 全绿；T1 D 54 / M 177 / N 28；`git status` 无 `raw/` 泄漏、无 `.scratch` 删除；`hud-shots.md` 表 ≥ 8 行。
5. 票尾 `## 实测记录`：keys 数、字体行列映射校正结果、截图清单与断言、未决。

## 不要做
- 不做 en_us / 语言切换 UI；不用 unifont（GPL）；不做等距图标；不改 W4-01–03 的布局 / 契约（偏差只记实测）；不动 `addons/**`。
- 不重烘 blocks / items / recipes（只跑 lang 烘焙器 + 三件 `--verify`）；不把中文写进引擎（名字全经 `TranslationServer`）。

## 提示
- zh_cn.json 键形如 `"item.minecraft.stick": "木棍"`、`"block.minecraft.stone": "石头"`；含 `%s` 之类的格式串不收（只收纯名）；Godot PO 导入器按 `Language` 头定 locale（头写 `zh_CN`，与 manifest `locale` 同写法，免大小写比对坑）；`TranslationServer.translate(key)` 缺键回 key。
- `.fnt` 的 `page file` 与 PNG 同目录；`default.png` 需导入为纹理（全局 Nearest 已设）；`FontFile` 导入设置里的 Fallbacks 可直接指 `font_cjk.tres`（`.import` 文件提交）。
- `SystemFont` 在 headless 不可渲染 → 中文断言只在桌面截图脚本做；`--import` 两遍（首次导入 `.po` / `.fnt`，第二遍确保 `.translation` 与 `.fontdata` 落盘）。
- `bake-manifest.json` 追加 lang 件；`vanilla-raw.test.js` 不涉及。
- 回执成员变量接；`after_each`：`Mc.packs.unload("vanilla")` + `TranslationServer.set_locale("")`。

## 实测记录
（2026-12-04 · 实现 glm-5.3-flash）

- **keys 数**：`node godot/tools/bake-vanilla-lang.mjs` → `{"keys":2797}`（zh_cn.json 全 8803 键，收 `item/block.minecraft.*` 纯名 2797，值含 `%` 的格式串跳过）；`--verify` exit 0（`verify OK: keys=2797, lang/font 2 件 sha1 一致`）≥ 1500 ✓。产物 UTF-8 无 BOM（首字节 109='m'）+ LF。
- **字体行列映射校正（facts）**：`default.png` = jar `textures/font/ascii.png`（128×128，索引色 1bpp，白字透明底，16×16 格 8×8/格）。像素核验（解 PNG 数每格 ink）：正确映射为 **col = code%16、row = ⌊code/16⌋**（char id 即 code 本身）；票面公式 `id=32+i, x=(i%16)*8, y=⌊i/16⌋*8` 会错位 **32/95 格**（如 'A'=code65 实际在 (row4,col1) ink=18，票面算到 (row2,col1) ink=6）。`mc_ascii.fnt` 按校正映射生成（width=6 / xadvance=7 照票面，字形实际 5×7）。
- **坑：`default.png` 不在 W3-04 导入清单里**——jar 的 `assets/minecraft/font/` 只有 7 个 json，字形页在 `textures/font/`（import-vanilla MAP 未收）。已从 jar 手动 `tar -xf` 提取 ascii.png → `packs/vanilla/font/default.png`（810 B），bake-vanilla-lang.mjs 对缺失 exit 1 防呆。建议 W3-04 票尾补记。
- **坑：Godot 4.7 的 `.po` 无导入器产物**——`.po` 是 core 资源加载器（translation_loader_po）直接 `ResourceLoader.load` 得 `Translation`，**不产 `zh_cn.po.import` / `zh_cn.translation`**；验收 1 的 `Test-Path .../lang/zh_cn.translation` 为 **False（偏差，本质等价）**：headless 实测 `load("res://packs/vanilla/lang/zh_cn.po")` → Translation，`translate("item.minecraft.stick") == "木棍"`、unload 后回键。`font/mc_ascii.fnt.import` 与 `font/default.png.import` 产物存在 ✓（`--import` 两遍）。
- **GUT**：`tests/unit/test_vanilla_lang.gd` 单跑 4/4 passed（locale zh_CN / stick 木棍 / crafting_table 工作台 / oak_log 橡木原路 / oak_planks 橡木木板经 place_block 选键 / unload 回键 / `mc/locale="en"` 覆盖时不 set_locale——注：本机 OS locale 即 zh_CN，覆盖用例需先显式 `set_locale("en")`）。**全套 GUT 本轮超时红**：godot-headless 包装 600 s 超时，属 W4-03 并行在改（held_item / pause_settings / play_scene 新测试进套件），非本票引入。
- **截图**：DESK 全套 8 场景 exit 0（basic / inventory / crafting / held / pause / settings / f3 / zh）+ zh 产 2 图共 9 张，断言输出逐条见 `.scratch/mc-engine/hud-shots.md`。CJK 断言口径偏差：物品名 Label 控件矩形（182×18）下沿压 xp 条 / 快捷栏底图，按票面"矩形内非背景像素"比得 0.74–0.78 假阳性；改统计**近白像素（字形本体）**：`橡木原木` white=111 ≥ 20、白像素外接框密度 0.1037 < 0.60 ✓。tooltip 配色：边框 #5000FF=114 px、底 #100010=374 px 各 ≥ 1 ✓。
- **坑：皮肤场景覆写曾冲掉贴图导出**——hotbar.tscn / xp.tscn 原有 `tex_panel/tex_selection/tex_background/tex_progress` ext_resource，加字体覆写时需合并保留（basic 场景 hotbar 逐像素 0.0020 红 → 合并后 1.0000 绿）。实例子节点覆写模式 `[node name="X" parent="." index="n"]` 与 W4-02 既有 `Panel` 覆写同款，运行时生效无需 editable 标记。
- **npm test / node --test**：mc-engine 35 测 31 绿 3 红，红项全部落 W4-03 在改文件（module-header：held_item.gd / mc_audio.gd 缺「## 可测性:」；T3：hud_debug.gd / hud_pause.gd / mc_audio.gd 5 处白名单外数值；GUT 超时）。本票新增/改动文件（bake-vanilla-lang.mjs、mc_packs.gd、manifest.json、font/lang 资产、6 个皮肤 tscn、test_vanilla_lang.gd、hud_shot.gd zh 场景）零违规。
- **未决（移交）**：① W4-03 收尾后重跑全套 GUT / npm test / hud_shot（其 `--out` 传 zh 时第一图路径固定 res://test-results/hud，如需改落 .scratch 由 W4-03 统一）；② `.po` 无导入产物的偏差是否回写验收 1 措辞，由架构师裁定；③ default.png 提取步骤宜回补进 import-vanilla.mjs MAP（本轮未动其文件）。
