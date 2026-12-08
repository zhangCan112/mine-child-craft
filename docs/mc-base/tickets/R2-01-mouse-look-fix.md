# R2-01 鼠标视角修复（PO 桌面试玩：鼠标不能转向查看）
> 依赖：无 · 预估 0.3 d · 实现者 fix-mouse-look · 上游：PO 桌面试玩反馈（2026-12-08）· engine-api-v0.1 §McInput `look_delta` · W2-03 契约 1 · W10-02 触控右半屏拖 → `look_delta`
> 写域：`godot/mc_engine/public/mc_player.gd`（新增私有 `_apply_look`）· `godot/mc_engine/public/mc_input.gd`（`look_delta` 读走清零 + `_look_age` 兜底；成员数 8 不变）· `godot/mc_engine/internal/rule_defaults.gd`（+`look_sens`）· `godot/packs/vanilla/rules/rules.json`（+`look_sens` 0.0022）· `godot/tests/unit/test_mc_input.gd`（+3 例）· `godot/tests/unit/test_hud_touch_input.gd`（before_each 排空）· `godot/tools/look_probe.{gd,tscn}`（诊断探针）

## 目标
桌面鼠标移动（`MOUSE_MODE_CAPTURED` 下 `InputEventMouseMotion.relative`）与触屏右半屏拖动都能转动玩家视角：yaw 落身体 `rotation.y`、pitch 落相机 `rotation.x`。

## 契约
1. **根因**：引擎里 `Mc.input.look_delta()` **没有任何消费者**——`mc_player.gd` 全文不含 look / yaw / pitch 代码（桌面与触屏路径同样失效）。排查排除项（桌面实测，见实测记录）：`_input` 不在触控分支（`_touch_mode` 假、`is_touch` 假）、`_blocked` 假、`MOUSE_MODE_CAPTURED`（=2）生效、HUD `SubViewportContainer`（`stretch=false`）不吞 `InputEventMouseMotion`（`_input` 先于 GUI 派发）、`is_touch` 未被误判（`DisplayServer.is_touchscreen_available()` 桌面假、`_auto_select_skin` 走 java_desktop）。
2. **次生根因（潜在）**：原 `McInput._physics_process` 按**自计 tick** 每刻清零 `_look`，而玩家 tick（`_f`）与之相位无关；桌面实测两者恰好同帧且 McInput 先跑——即便有消费者也会"先清后读"吞掉整刻增量。
3. `McInput.look_delta()`（公开成员不变）改为**读走清零**：返回 `_look`（阻断回零）并清零；唯一消费者 = `McPlayer` 每刻首帧（`_pre_move`）。无人取走 ≥ 2 刻（`_LOOK_STALE_TICKS`，菜单 / 无玩家）兜底清零；`_set_blocked(true)` 同步清 `_look`（开屏期间增量不跨屏残留）。
4. `McPlayer._apply_look()`（私有，T1 公开成员 10 var + 10 func + 3 signal 不变）：`d = look_delta() × rule("look_sens")`（rad/px）；`rotation.y -= d.x`（鼠标右移 → 顺时针）；`_camera.rotation.x = clampf(pitch − d.y, −π/2, +π/2)`（鼠标上移 y<0 → 抬头；±π/2 为结构极限非玩法数值）。
5. 新 rule `look_sens`：零包缺省 **0.0**（零包视角不动，T3 口径）；vanilla **0.0022** rad/px（现状标定 `js/input.js:76-79`）。触屏 = 拖动 px × `touch_look_sens`（vanilla 1.0）再 × `look_sens`。
6. `look_delta` 单位口径：px（鼠标 `relative`；触控为拖动 px × `touch_look_sens`），rad 换算只在玩家处经 rule。

## 验收
1. 桌面非 headless 实跑 `res://tools/look_probe.tscn` + PowerShell `SendInput(MOUSEEVENTF_MOVE)` 真实鼠标移动：注入 N 次 (20, −5) px → `yaw_delta = −N × 20 × 0.0022`、`pitch_delta = +N × 5 × 0.0022`（见实测记录：N=11 → −0.484 / +0.121，零丢帧）。
2. GUT `test_mc_input.gd`：桌面口径（`_touch_mode` 假、`is_touch` 假）`Input.parse_input_event(InputEventMouseMotion)` → `look_delta()` = (100, −50)；McPlayer 6 物理帧内 yaw −0.22、pitch +0.11、再读 `look_delta` 回零；俯仰钳 ±π/2；阻断期间不回填 yaw；无人取走 ≥ 2 刻兜底清零。
3. `npm run test:fast` 绿（T1 / T2 / T3 / T8 基线不动：T8 48 / 37 / 4）；`npm run lint:gd` Success；`GUT_SELECT=test_mc_input,test_hud_touch_input,test_inventory_rules,test_play_scene,test_day_one_loop,test_player_physics,test_hud_touch_screens,test_mining,test_combat npm run test:gut` 绿（84/84）。
4. PO 复验：`godot --path godot res://app/play.tscn` 进世界后移动鼠标可环顾、俯仰到 ±90° 停。

## 不要做
- 不加公开成员（`take_look()` 之类公开 API 会动 T1 M 179 → 需 lead 批；私有 `_take_look` 被 `mc_player` 调用会升 T8 seam 基线）。
- 不做灵敏度设置面板 / Y 轴反转（归设置面板领域，requirements Q5）；不改 `touch_look_sens` 原版值。
- 不动 `addons/`；不 git 提交；不碰 `hud_root.gd`（实测不吞事件）。

## 提示
- `_input` 派发序 = 树序（autoload Mc/Input 先于场景节点）；探针在自身 `_input` 里读 `_look` 恒 0 不代表链路断——要在 `_physics_process` 或 McInput 之后再读。
- Godot 捕获模式用 raw input（WM_INPUT）：`SetCursorPos` 不产生 raw，`SendInput(MOVE)` 产生；注入须在 `world_started`（CAPTURED）之后，且窗口前台（`AttachThreadInput` + `SetForegroundWindow`）。
- `godot/tools/look_probe.gd` 600 物理帧自退、`save_slot −1` 不持久化。

## 实测记录（2026-12-08，Windows，Godot 4.7.2-stable 桌面非 headless）
- 修前（`.scratch/look-probe-desktop6.log`）：`world_started ok=true mouse_mode=2 is_touch=false touch_mode=false blocked=false`；SendInput 12 次 (20,−5) → `_input` 收到 rel=(20,−5)、McInput `_look=(20,-5)` 累计（physics-after-motion 14 帧）；`END yaw_delta=0.00000 pitch_delta=0.00000` —— 链路到 `_look` 通、玩家不消费。
- 帧序相位（同日志）：`frame=1 input_frames=0 player_f=0`、`frame=4 input_frames=0 player_f=0` —— McInput 清零帧与玩家首帧同帧且 McInput 先跑。
- 修后（`.scratch/look-probe-desktop-fixed.log`）：同样 11 次有效 (20,−5) → `END yaw_delta=-0.48400 pitch_delta=0.12100`（= 11 × 0.044 / 11 × 0.011，零丢失）。
- GUT：`test_mc_input.gd` 8/8（新增 3 例）；邻接 9 套件 84/84。`test_hud_touch_input.test_classic_tap` 曾红 1 次 = 实现中误把 `_touch_frame()` 挪进 tick 分支（原为每物理帧），已还原。
- `test:fast` 61/62：唯一红 = W2-07 fixture SHA 漂移（`chunk_mesher.gd`，R2-02 并行票在改，非本票写域）；`lint:gd` Success。
