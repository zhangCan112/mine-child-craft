# R2-05 HUD 消失：测试把占位皮肤写进玩家真实设置（PO 试玩反馈）
> 依赖：无 · 预估 0.5 d · 实现者 lead · 上游：PO 试玩反馈「HUD 现在没了」· 对应验收 ①②

## 目标
① PO 第三轮试玩重启后快捷栏 / 血量 / 饥饿 / 经验条全部不见（准星与手持手臂仍在）。② 根治「测试与游戏共用 user://」——同一问题还会删玩家的真实 1 号存档槽。

## 根因（已实证，2026-12-08）
1. 症状分界 = 是否依赖原版皮肤场景：`held_item` 挂 `hud_root` 根、准星有基场景回落，二者可见；其余常驻组件走 `mc_bare` 占位（空白）。
2. `McHUD._auto_select_skin` 契约：设置键 `skin` 非空 = 用户已选 → 跳过自动选皮。玩家真实 `%APPDATA%/Godot/app_userdata/McEngine/mc/settings.cfg`（最后写入 14:17:00 = 提交前跑 `test:engine` 的时刻）里是 `skin="mc_bare"`；游戏 14:20:48 启动读入 → 全程占位皮肤。
3. 污染源 = `tests/unit/test_hud_touch_screens.gd` 的 `after_all` 写 `settings.cfg`（GUT 子进程与游戏同一 `config/name` ⇒ 同一 user://）。同一轮测试还改写了真实 `mc/slot1/meta.json`（16:30:49 复现）。
4. **反例记录**：运行期在 GUT 预运行钩子里改 `application/config/use_custom_user_dir` **不生效**（沙箱目录未建、真实目录仍被写），已弃用该方案。

## 契约
1. **沙箱口径**：`godot-headless.test.js` 给全部 GUT 子进程（并行 worker / pair / 单套件 `-gselect`）注入环境 `APPDATA = godot/test-results/userdata/AppData` 与 `MC_USER_SANDBOX = 同值`。Windows 上 Godot 的数据根取自 `%APPDATA%` ⇒ user:// = `<沙箱>/Godot/app_userdata/McEngine`，从进程第一行起隔离（autoload 期 `Settings.load()` 也读不到玩家设置）。
2. **守门**：`tests/gate/test_user_dir_sandbox.gd`——`MC_USER_SANDBOX` 非空且 `OS.get_user_data_dir()` 以其为前缀；裸跑 GUT（未注入）必红，提示正在使用真实用户目录。
3. 玩家侧修复 = 从真实 `settings.cfg` 删 `skin` 键后重启游戏（已做，HUD 恢复，截图 `.scratch/po-hud-fixed.png`）。

## 验收
1. `GUT_SELECT=test_user_dir_sandbox` 绿；沙箱目录出现、真实 `mc/` 逐文件哈希不变。
2. `GUT_SELECT=test_hud_touch_screens`（8/8）后 `settings.cfg` 只出现在沙箱、内容 `skin=""`；真实 `mc/` 哈希不变。
3. `npm run test:fast` 绿；`npm run test:engine` 全量见实测记录。

## 不要做
- 不改 `settings.gd` 语义（`skin` 非空 = 用户已选是正确契约）；不动 addons/；不给测试加「还原真实文件」的补丁（隔离优于事后还原）。
- **操作纪律**：重启游戏只杀游戏 pid，**禁止 `Get-Process Godot* | Stop-Process`**（2026-12-08 该命令误杀了 4 个在跑的 GUT worker，表现为四 worker 同时 exit −1、0 用例）。

## 实测记录
- 验收 1：`GUT_SELECT=test_user_dir_sandbox` 绿（1/1）；沙箱目录 `godot/test-results/userdata/AppData/Godot/app_userdata/McEngine` 出现；真实 `mc/` 逐文件哈希不变。
- 验收 2：`GUT_SELECT=test_hud_touch_screens` 8/8；`settings.cfg` 只出现在沙箱且 `skin=""`；真实 `mc/` 哈希不变。
- 全量 `npm run test:engine`（2026-12-08 16:37–16:44）：555 用例 / 73 套件，GUT 侧日志确认临时目录 = 沙箱路径；worker 0/2/3 exit 0，worker 1 exit 1——唯一失败 `test_food_eat::test_apple_32_ticks`（「31 tick 无变化」，line 101）。该套件单跑 2 次均 8/8 绿 ⇒ 同 worker 脚本顺序下的偶发（刻相位类，该套件 M1.5 已有同类历史），**非沙箱引入**（沙箱只改路径，不改刻相位）。待查项：用 `npm run test:gut:shuffle` 复现该顺序后单独立项，不并入本票。
