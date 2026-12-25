# 存档可靠性修复方案（A3 + A8，2026-12-17）

> 对应核查报告 `.scratch/mc-engine/engine-audit-2026-12-17.md` 的 A3（写盘非原子、meta 先写、失败静默）与 A8（坏 meta 槽按新世界启动并覆盖）。路径缩写同报告：`public/` = `godot/mc_engine/public/`，`internal/` = `godot/mc_engine/internal/`。

## 病因（读代码确认）

- `internal/save_format.gd:47-53` `write_json`：`FileAccess.open(path, WRITE)` 原地截断后写，进程中途被杀留下半截文件。
- `public/mc_save.gd:313-328` `_do_save`：先写 meta 再写列。中断 = 新 meta + 旧列。列写失败与 meta 写失败都只 `push_error`，`save_saved` 照发，`save_dirty` 照清。
- `public/mc_game.gd:243-262` `_do_end`：`await Mc.save.save()` 的返回值没人看，失败照常拆世界；且第一步就是 `Mc.hud._on_world_ended()`（关全部屏幕并释放常驻 HUD），所以保存必须排在它之后才不会在失败时丢 HUD。
- `internal/streamer.gd:859-878` `_do_unload`：调 `_on_unload` 后无条件 `_drop_column`，写失败也丢列。
- `public/mc_game.gd:85-91` `_do_start`：`loaded` 只看文件在不在，`load()` 返回 false 后照常往下走，`_current_slot` 仍指向坏档，自动保存会覆盖。
- 标题屏 `internal/hud/hud_title.gd`：`Mc.save.list()` 跳过读不出 meta 的槽，坏档在标题屏上不可见。

## 门禁约束（已核对）

- T1：`EVENTS` 名表与 API §3.10 同源，不得增删；内部事件名须带 `:`（`mc_events.gd:45`）。公开类不得新增非下划线成员。
- T3：`mc_engine` 内数字字面量须在 `godot/tools/t3_numbers.json` 的 `global_allow`（0 1 -1 2 3 4 6 8 15 16 20 60 255 1000 0.5 1.0）或 `file_allow`。新缺省值 `200`（`save_retry_ticks`）要登记进 `rule_defaults.gd` 的 file_allow。
- T8：`SEAM_RE = /Mc\.[a-z]+\._[a-z]/`，`mc_game.gd` 11/11、`mc_save.gd` 11/11 已满，不得新增 `Mc.x._y`；别名式同样只减不增。跨模块新能力走内部脚本 + 内部事件。
- GUT：子集 `$env:GUT_SELECT='test_save'; npm run test:gut`；结果在 `godot/test-results/junit.xml`。会动存档槽的套件都在 `SHARED_USER_DIR`（`test_save` / `test_hud_title` / `test_play_scene` 都在）。

## 做法

1. **原子写**（`save_format.gd`）：`write_json` = 写 `path + ".tmp"` → 查 `get_error()` → `DirAccess.rename_absolute` 替换；改名失败保留临时文件并返回 false。`read_json`：主文件缺失或解析失败时回退读临时文件（Windows 的 rename 是先删后改，有窗口），读到即认。新增 `has_committed(path)`、`tmp_path(path)`。
2. **提交顺序**（`mc_save.gd::_do_save`）：先写全部改动列，全部成功才写 meta（meta = 提交点）；任一失败则不写 meta、不清该列的 `save_dirty`、不发 `save_saved`。中断结果 = 旧 meta + 新列，旧档可读。
3. **失败不静默**：
   - 新内部脚本 `internal/save_status.gd`（静态）：`save_failed(kind, slot)` 发内部事件 `mc:save_failed [slot, kind]` 并按 `save_retry_ticks` 节流弹 `Mc.hud.toast`；`enter_failed(slot)` 记下待提示的槽、发 `mc:enter_failed [slot]`；`take_enter_failed()` 给标题屏取；文案取 rule 键，缺省英文回落。
   - `_do_end`：先发内部事件 `mc:hud_close_all`（HUD 订阅后 `_close_all()`，只关屏幕、退还光标物品，不拆常驻组件）→ 保存 → 失败则 `shot.ok(false)` 直接返回（世界、HUD、内存列全留）→ 成功才 `_on_world_ended()` 与拆世界。
   - `_on_unload` 改返回 bool；失败返回 false，`streamer._do_unload` 收到 false 就不 `_drop_column`，并用 `save_retry_ticks` 做重试退避（`_unload_hold[c] = tick + retry`）。
4. **坏档拒开**：`_do_start` 里 `load()` 为 false → `_current_slot = -1`、`_loaded_from_slot = false`、`_SaveStatus.enter_failed(slot)`、延迟 `shot.fail()` 返回（不能同步发，否则调用方还没开始 await）。`has()` 改用 `has_committed`。
5. **标题屏**（`hud_title.gd`）：`bind()` 取 `take_enter_failed()` 显示；列表补上「有目录但读不出 meta」的坏档（文案 `save_damaged_label`），选中即显示提示；无订阅者的引擎路径改为「开局成功才关自己」，失败留在屏上提示，开局期间禁用按钮。
6. **入口**（`godot/app/play.gd`）：加载结束后 `Mc.game.player` 仍为空 → 重开标题屏。
7. **rule 键**（`rule_defaults.gd` + `packs/vanilla/rules/rules.json`）：`save_failed_message`、`save_enter_failed_message`、`save_damaged_label`（缺省空串 = 英文回落）、`save_retry_ticks`（缺省与原版包都 200）。

## 用例（先红后绿）

- `test_save.gd`：`test_write_json_is_atomic`、`test_failed_save_keeps_previous_meta_readable`、`test_corrupt_meta_slot_refuses_to_start`、`test_end_world_keeps_world_when_save_fails`、`test_unload_keeps_column_when_write_fails`、`test_orphan_tmp_recovers_save`。
- `test_hud_title.gd`：`test_corrupt_slot_shows_notice`。
- `test_play_scene.gd`：`test_play_scene_corrupt_slot_returns_to_title`。
- 写盘失败注入：在槽目录路径上放一个同名普通文件（目录建不出来，其下所有写入都失败）；只让 meta 失败：在 `tmp_path(meta)` 上建一个目录。

## 收尾

`npm run test:fast`、`npm run lint:gd`、`npm run test:engine` 全绿；`docs/godot-reset/decisions-log.md` 记病因 / 做法 / 验证；`docs/mc-base/engine-api-v0.1.md` 加 v0.1.23 变更行；`docs/mc-base/engine-modules.md` 补 `save_status.gd` 条目。
