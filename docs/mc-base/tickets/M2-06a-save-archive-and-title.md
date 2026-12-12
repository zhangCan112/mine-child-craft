# M2-06a 存档 ZIP 导入导出 + 主菜单 `title` 基场景

## 目标
补齐存档系统与主流程缺失的两个核心底座能力：
1. 基于 Godot 原生 `ZIPPacker` / `ZIPReader` 实现 `internal/save_archive.gd`，落地 `McSave.export_file()` 与 `McSave.import_file()`（取代原 stub），实现槽位存档安全打包导出与无覆盖导入为新槽（含路径穿越防护与格式版本校验）；
2. 实现主菜单 / 世界选择基场景 `public/hud/title_base.tscn` + `internal/hud/hud_title.gd`（组件 id = `&"title"`，API §3.8 已预留），让桌面与 Web 玩家可查看多存档槽、新建世界（种子 / 模式）、进入、删除、导出与导入存档。

## 契约

1. **ZIP 存档工具 `godot/mc_engine/internal/save_archive.gd`（新建，无 `class_name`）**：
   - 纯静态工具类（`extends RefCounted`），仅依赖 `internal/save_format.gd` 与 Godot 原生 `ZIPPacker` / `ZIPReader` / `FileAccess` / `DirAccess` / `JSON`。
   - 提供静态接口：
     - `static func export_slot(slot: int, dest_zip: String) -> bool`：
       - 检查 `SaveFormat.meta_path(slot)` 存在；
       - 确保 `dest_zip` 所在目录存在；
       - 用 `ZIPPacker` 打开 `dest_zip`，将 `SaveFormat.slot_dir(slot)` 下全部 `.json` 文件（`meta.json` 与 `c_*.json`，按文件名排序以保证确定性）以纯文件名（不含绝对路径）写入 ZIP；
       - 成功关闭返回 `true`，任一步失败返回 `false`。
     - `static func export_slot_bytes(slot: int) -> PackedByteArray`：
       - 导出到临时文件 `"user://mc/_tmp_export.zip"` → 读回 `PackedByteArray` → 删除临时文件 → 返回字节数组（失败返回空 `PackedByteArray`）。
     - `static func next_free_slot() -> int`：
       - 从 `1` 开始找首个不存在 `SaveFormat.meta_path(n)` 的槽位号并返回。
     - `static func import_zip(zip_path: String) -> int`：
       - 用 `ZIPReader` 打开 `zip_path`，校验文件列表：
         - 严禁任何条目含 `".."`、`"/"`、`"\\"` 或 `":"`（防路径穿越）；
         - 仅接受 `"meta.json"` 与满足 `name.begins_with("c_") and name.ends_with(".json")` 的文件；
         - 必须包含 `"meta.json"`，解析后必须为 `Dictionary` 且 `int(meta.get("format", 0)) == SaveFormat._FORMAT`；
       - 调用 `next_free_slot()` 分配**全新未占用槽号**（绝不覆盖已有槽），创建目录并逐个写出文件，返回新槽号；校验或写盘任一步失败则清理新建目录并返回 `-1`。
     - `static func import_bytes(bytes: PackedByteArray) -> int`：
       - 空字节返回 `-1`；写入 `"user://mc/_tmp_import.zip"` → 调 `import_zip` → 删除临时文件 → 返回新槽号。

2. **`McSave.export_file()` 与 `McSave.import_file()` 落地（`godot/mc_engine/public/mc_save.gd`）**：
   - 严格保持 `McSave` 现有 **9 个公开成员** 与既有签名不变（T1）；不增加 T8 seam（`mc_save.gd` 现有 `counts` 为 11，绝不可超过 11！）。
   - 内部新增 `_export_dir() -> String`（`"user://mc/exports/"`）与 `_import_dir() -> String`（`"user://mc/imports/"`）、`_last_export_path: String = ""`（`_` 开头不计入 T1）。
   - `export_file() -> bool`：
     - 确定要导出的槽：优先 `_current_slot()`（若 `>= 0` 且 `has(slot)`），否则取 `list()` 首项的 `slot`；若无任何有效槽返回 `false`；
     - 文件名：`"%sslot%d_%d.zip" % [_export_dir(), slot, Mc.clock.tick_count]`；
     - 调 `_Archive.export_slot(slot, dest)`；失败返回 `false`；记录 `_last_export_path = dest`；
     - 若 `OS.has_feature("web")`：读回字节并调 `JavaScriptBridge.download_buffer(bytes, "mc_slot%d.zip" % slot, "application/zip")`；
     - 返回 `true`。
   - `import_file() -> bool`：
     - 优先扫描 `_import_dir()` 中按字典序最新的 `.zip` 文件；若 `_import_dir()` 无文件，回退检查 `_last_export_path`（存在时作为导入源，便于桌面一键备份克隆和无对话框测试）；
     - 若无任何可导入 `.zip` 返回 `false`；
     - 调 `_Archive.import_zip(src)`；返回 `new_slot >= 0`（导入成功后将新槽号记入 `_last_imported_slot: int` 供测试与 UI 查询）。

3. **主菜单 / 世界选择基场景 `title_base.tscn` + `hud_title.gd`**：
   - 新建 `godot/mc_engine/internal/hud/hud_title.gd`（无 `class_name`；**严禁 `_process` / `_physics_process`**——`module-structure.test.js` 强执法！）：
     - `extends Control`
     - `var screen_id: StringName = &"title"`
     - `func bind(_model = null) -> void`：刷新世界列表（调 `Mc.save.list()`）与按钮状态；若 `not Mc.save.persistence_reliable` 显示导出提醒文本。
     - `func unbind() -> void`：清空临时状态。
     - 面板功能与回调（按钮与函数可直接供 GUT 单元调用）：
       - 槽位列表 `SlotList: ItemList`（展示 `slot`、`label`、`saved_tick`；支持选中项 `_selected_slot: int`）；
       - 按钮 `BtnPlay`（`_on_play_selected()`）：若选中有效槽则关自身并调 `Mc.game.start_world({"save_slot": _selected_slot})`；
       - 按钮 `BtnNew`（`_on_new_world()`）：切到新建世界子面板 `PanelNew`（含 `SeedEdit: LineEdit`、`ModeSelect: OptionButton` 选项 `survival` / `creative`、`BtnCreate`、`BtnCancel`）；点击 `BtnCreate`（`_on_create_world()`）用 `_Archive.next_free_slot()` 分配新槽，解析种子（空则用 `1`），关闭 `title` 并调 `Mc.game.start_world({"seed": seed_val, "save_slot": new_slot, "game_mode": mode})`；
       - 按钮 `BtnDelete`（`_on_delete_selected()`）：删选定槽 `Mc.save.delete(_selected_slot)` 并刷新列表；
       - 按钮 `BtnExport`（`_on_export_selected()`）：若选中有效槽则将选中槽导出（调 `_Archive.export_slot` 或 `Mc.save.export_file()`，并 `Mc.hud.toast(...)` 提示结果）；
       - 按钮 `BtnImport`（`_on_import_file()`）：调 `Mc.save.import_file()`，刷新列表并 `Mc.hud.toast(...)` 提示结果。
     - **零新增 T8 seam**：`hud_title.gd` 只调用公开 API `Mc.save.*`、`Mc.game.start_world`、`Mc.hud.close`、`Mc.hud.toast`，绝不写 `Mc.<svc>._xxx`！
   - 新建 `godot/mc_engine/public/hud/title_base.tscn`：
     - 参照 `pause_base.tscn` 布局风格（适配 `320×240` 虚拟画布，`anchor_right=1.0, anchor_bottom=1.0`，`process_mode = 3`）；
     - 节点树包含 `Shade`、`PanelMain`（`Title`、`Notice`、`SlotList`、`BtnPlay`、`BtnNew`、`BtnDelete`、`BtnExport`、`BtnImport`）与 `PanelNew`（默认 `visible = false`，含 `SeedEdit`、`ModeSelect`、`BtnCreate`、`BtnCancel`），挂接 `res://mc_engine/internal/hud/hud_title.gd`。

4. **代码与门禁铁律**：
   - **零注释**（T9）：新建和修改的所有 `.gd` 文件严禁任何 `#` 注释（除 `# gdlint…`）。
   - **T3 零数值**：`mc_engine/` 内只使用 `global_allow` 字面量（`0, 1, -1, 2, 3, 4, 6, 8, 15, 16, 20, 60, 255, 1000, 0.5, 1.0`），严禁修改 `t3_numbers.json`（UI 像素偏移全放 `.tscn` 内，不在 `.gd` 写非白名单数字！）。
   - **T1 / T8**：`McSave` 成员数恒 9；`mc_save.gd` 的 T8 `counts` 恒 ≤ 11；`hud_title.gd` 零 T8 命中；`hud_title.gd` 零 `_process/_physics_process`。
   - **GDScript Tab 缩进**，通过 `gdlint`。

## 验收

1. 新建 `godot/tests/unit/test_save_archive.gd`（零注释，`after_each` 清理 `user://mc/` 临时目录与 `_WorldReset.reset_all(self)`）：
   - **ZIP 打包与导入 round-trip**：先写好 slot 1（含 `meta.json` + 至少 1 个 `c_0_0.json`）→ `SaveArchive.export_slot(1, zip_path)` 返回 `true` 且文件存在 → `SaveArchive.import_zip(zip_path)` 返回新槽号 `2`（绝不覆盖 slot 1）→ 校验 slot 2 的 `meta.json` 和 `c_0_0.json` 内容与 slot 1 一致；
   - **字节级导出/导入**：`export_slot_bytes(1)` 非空 → `import_bytes(bytes)` 返回新槽号 `3`；
   - **路径穿越与坏包拒绝**：用 `ZIPPacker` 构造含 `"../evil.json"` 的 zip、缺 `meta.json` 的 zip、`format = 999` 的 zip，断言 `import_zip` 全部返回 `-1` 且不污染 `user://mc/` 槽目录；
   - **`McSave.export_file()` + `McSave.import_file()` 端到端**：有槽时 `export_file()` 返回 `true` 且生成 zip；随后 `import_file()` 返回 `true` 且 `Mc.save.list().size()` 增加 1（导入为新槽）；无任何槽时 `export_file()` 返回 `false`。
2. 新建 `godot/tests/unit/test_hud_title.gd`（零注释）：
   - 实例化 `res://mc_engine/public/hud/title_base.tscn`，调用 `bind(null)`，验证槽列表与 `Mc.save.list()` 同步；
   - 测试新建面板切换（`_on_new_world()` → `PanelNew.visible == true`）、删除选中槽（`_on_delete_selected()` → 槽消失且列表刷新）、导出与导入按钮回调工作正常且不报错；
   - 确认 `hud_title.gd` 不含 `_process` / `_physics_process`。

## 不要做
- 不修改 `app/play.gd` / `app/play.tscn`（保持现有 F5 直接进游戏与 `test_play_scene.gd` 行为不变；主菜单接入应用入口留待 M2 收口单独评审）。
- 不修改 `mc_world.gd`、`mc_hud.gd`、`mc_audio.gd`、`mc_packs.gd`、`rule_defaults.gd`、`t3_numbers.json`（Wave 1 写域互斥）。
- 不运行 Godot / GUT（由 lead 统一分配 Godot 运行窗口）；只写代码与跑 `gdlint`。

## 提示
- `test_save.gd` 依赖 `SaveFormat._FORMAT == 1` 和 `user://mc/slot<N>/` 布局，不要改现有存档格式与目录结构。
- `mc_save.gd` 当前已有 11 处 `Mc.<svc>._xxx`（正好压住 T8 基线 11），在 `mc_save.gd` 新增代码时严禁再引入任何 `Mc.<svc>._xxx` 调用（用公开 `Mc.clock.tick_count`、`_current_slot()`、`list()`、`has()` 即可）。
- `title_base.tscn` 里的 `Button`、`ItemList`、`LineEdit`、`OptionButton` 控件布局全部写在 `.tscn` 的 `offset_*` 属性里，`.gd` 脚本只做逻辑，天然零 T3 数字问题。
- 仅写代码与跑 `gdlint`，不要运行 Godot。

## 实测记录（2026-12-12，施工 glm-5.3-flash / 审查与验收 glm-5.4）

- 审查修正 5 处：`save_archive.gd::_validated/_dump` 补写出 `meta.json` 且修 `FileAccess.store_buffer` 布尔返回值判定；`hud_title.gd` 选槽解锁按钮、按真选中槽导出、种子 `"0"` 精确判 `is_valid_int`；`mc_save.gd` Web 分支去重打包并补三级导入源回退。
- 实测：`test_save_archive.gd` **4/4 全绿**、`test_hud_title.gd` **6/6 全绿**、`test_save.gd` 6/6 全绿；`npm run test:fast` 78/78、`npm run lint:gd` 零错误；T1 M 180 / T8 48 不动。

