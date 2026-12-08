# R2-07 试玩遗留小缺陷五项（任务 5）
> 依赖：R2-05（GUT user:// 沙箱）· 预估 1 d · 实现者 leftovers-a（glm-5.3-flash；单项卡住超过 3 轮定位即停下报 lead 升 5.4）· 上游：PO 指令「先做 1、3、5、6」· 五项相互独立，按 ①→⑤ 顺序做，每项独立可交付

## 目标
M1.5 期间已定位、已归档未修的五项小缺陷一次清还。每项：定位 → 最小修复 → 用例锁定。

## 五项（事实均为 lead 既往定位结论，动手前先读对应源码复核）

### ① 触屏点按落在非首帧即丢（`mc_player.gd` ≈ :729）
- 现象：点按的攻击/使用锁存只在刻的首帧被消费，点按事件到达时若当前刻已过首帧，要等到下一刻；与 R1-04 ⑩「点按刻首帧消费」的隔离补丁是同一处逻辑。
- 要求：点按在本刻内任意物理帧到达都能被消费一次（且仅一次），不改变长按语义。**先复现**（写一个会在修复前失败的用例），再改。

### ② `Mc.save.register_fragment` 无注销面
- 现象：存档片段登记后没有反注册入口；包卸载后残留悬空 fragment（M1.5 ⑱ 只做了隔离）。
- 要求：补 `unregister_fragment(id)`（或在包卸载回滚里自动摘除本包登记的片段，与 `McHUD` 皮肤归属 `_skin_owner` 同口径——二选一，选后者须说明理由）；公开成员预算 T1：`McSave` N 预算紧，新增公开方法须登记 `t1` 登记表并在本票写明。卸包 → fragment 表不再含该包项；重复注销无副作用。

### ③ 贴区块列缘的实体逃离不可达抖动
- 现象：实体贴列（chunk column）边缘执行「逃离」目标时，目标点落在未加载/不可达侧，导航来回抖动（M1.5 ⑮ fox flake 的根因，当时只挪了夹具列中心）。
- 要求：逃离目标点选取时把目标钳回**当前已加载且可达**的列内（复用 `nav_grid` 现有可达判定，不新造）；用例：实体置列缘、威胁在外侧 → 连续 N 刻位移方向稳定、不出现往返。**若复现后发现根因与上述不符，停下报 lead，不要扩大改动。**

### ④ creeper 膨胀动画静态（`swell_amount = 0`）
- 现象：creeper 引爆前膨胀的模型动画输入恒 0，动画不动。
- 要求：查 vanilla 实体模型 `creeper` 的 molang/动画里 `swell_amount`（或同名变量）由哪个引擎字段供给，接上真实膨胀进度（引爆倒计时比例，数值口径以 VanillaPack 数据为准，不在引擎写死）；用例：creeper 进入 swell 后该输入随刻单调增。参考 `docs/mc-base/facts/molang-census.md`。

### ⑤ 触屏有效灵敏度偏低（`touch_look_sens 1.0 × 0.0022`，约为旧网页版一半）
- 现象：触屏转向灵敏度只有旧网页版的一半，孩子要划两下。
- 要求：**数值由 PO 定**，本票不自行改数——做成 VanillaPack `rules.json` 里一个已有的 rule 键（查 `touch_look_sens` 是否已是 rule；不是则升为 rule，零包缺省保持现值不变，T3 口径），并在「实测记录」里给出 1.0 / 1.5 / 2.0 三档下「划过半屏 = 转多少度」的对照表供 PO 选。同时把旧网页版的实际灵敏度算式查清写进记录（`js/` 下触屏视角代码，先查 GLOSSARY.md 找模块）。

## 验收
1. 每项至少一个修复前必红、修复后绿的 GUT 用例（⑤ 除外：⑤ 要有 rule 读取用例 + 对照表）。
2. 相关套件 `GUT_SELECT=test_player_touch,test_save,test_entities_*,test_hostile_*,test_hud_touch_input` 中涉及者绿（以实际存在的套件名为准，先 `glob` 确认）。
3. `npm run lint:gd` 零命中；`npm run test:fast` 绿；T8 基线不升；MC 数值只住 VanillaPack（T3）。
4. 每项在 `docs/mc-base/m1-report.md` 的 M1.5 清还表（或紧随其后的遗留表）里标「已修 + 提交号占位」。

## 不要做
- 五项之外不顺手重构；不碰 `mc_game.gd` / `streamer.gd` / `app/loading.gd`（R2-06 在改）、`chunk_mesher.gd` / `chunk_material.gdshader` / 方块纹理与着色数据（R2-08 在改）、addons/。
- 不 git 提交；不删 `.scratch` 已跟踪文件；不改 `.gutconfig.json`。
- **同一时刻只允许一个 Godot 实例跑 GUT**：第一阶段只写代码、不跑 Godot，完成后停下向 lead 报告，等 lead 给窗口再跑。PO 的游戏进程不要动；重启游戏禁止 `Get-Process Godot* | Stop-Process`。
- 每次 `read` ≤ 200 行。

## 实测记录
> 实现者 leftovers-b（glm-5.4）。第一阶段只写代码；上机结果见本节末「GUT / 静态检查」（未跑到的项如实标「未跑」）。

### ① 触屏点按落在非首帧即丢
- 复核：整枚丢失而非「等一刻」。`McInput._tap_action` 非经典分支只写 `_touch_once[use]`（2 帧脉冲），从不写 `_touch_held`；`McPlayer._just_pressed` 消费锁存时要求 `Mc.input.is_pressed(action)` 仍真 → 恒假 → 锁存被摘且返回假。攻击侧：经典点按 = `_touch_once[attack]` + `_touch_held[attack]` 2 帧，而 `attack` 不在 `_JUST_ACTIONS`，`held` 只读 `is_pressed` → 脉冲落在刻中即丢（桌面刻中快速点击同样丢，创造模式点一下不破块）。
- 修复（`mc_player.gd`）：`_JUST_ACTIONS` 加 `attack`；锁存消费不再要求仍按住（消费一次即摘）；`held = is_pressed(attack) or _just_pressed(attack)`。长按路径不变（`is_pressed` 仍驱动连挖）。
- 与前任计划的出入：没有读 `Mc.input._blocked`——它是 T8 新 seam（`mc_player.gd` 基线 2 已满，R2-06 实现者跑 test:fast 实测 3 > 2），也无公开查询面（lead 裁决路径 2）。不穿透开屏由入口保证：阻断期 `just_pressed` 恒假、`_touch_input` 早退不写脉冲、`_set_blocked(true)` 清触控态 → 阻断期不会产生锁存。**残余窗口（已报 lead）**：锁存产生后的 2 个物理帧内开屏（≤ 33 ms 内再来一个输入），该枚锁存仍会在下一刻首帧被消费一次；原 HELD 路径靠 `is_pressed` 挡住此窗口，现放开。未做 HELD / PULSE 二分：经典点按 attack 在锁存帧 `is_pressed` 真（2 帧保持）、消费刻已到期，二分后仍会丢。
- 用例：`tests/unit/test_player_touch_tap.gd`（新）`test_tap_use_on_nonfirst_frame_consumed_once`（修复前必红：消费刻 `is_pressed` 假 → 0）、`test_tap_drop_exactly_once`、`test_pulse_blocked_by_screen_not_consumed`（按 lead 改写：阻断期点按不产生脉冲 → 不消费）、`test_desktop_hold_just_pressed_consumed_once`（桌面回归保护）。

### ② `Mc.save.register_fragment` 无注销面
- 选「包卸载回滚自动摘除」：与 `McHud._skin_owner` 同口径，零新增公开成员（McSave 仍 9 成员）。`mc_save.gd` 加 `_loading_id / _frag_owner` + `_begin_pack / _end_pack / _rollback`；`mc_packs.gd` `_registries()` 入列 `Mc.save`。空归属（`mc:containers` 引擎自注册、包外登记）永不回滚。
- 用例：`test_save.gd::test_fragment_follows_pack_lifecycle`（修复前：卸 vanilla 后 `vanilla:furnaces` 仍在册 → 必红）。`after_each` 同步清 `_frag_owner["test:frag"]`。
- 文档：engine-api §3.7 `register_fragment` 行补注；`api_registry.json` McSave 条目加 `note`（成员数不变）。

### ③ 贴列缘逃离抖动
- 复核：`panic._pick_target` / `avoid.tick` 都是 `pos + dir × FLEE_DIST(8)` 无钳制；目标落在未加载列 → `nav_grid` 当实心 → 不可达 → `_on_nav(false)` → `_flee_rot + 1` → 往返。
- 修复（包侧两文件各自实现，不新增包间依赖）：自 `_flee_rot` 起 8 个 45° 方向逐个试，每方向从 FLEE_DIST 起逐格回退到目标格所在列 `Mc.world.is_loaded(Mc.world.chunk_of(cell))`，残余 < FLEE_DIST/2 换向；全周未加载 → 原地（`nav_to` 自身 = 立即到点）。
- 用例：`test_goals_move.gd::test_panic_edge_no_back_and_forth`（单列夹具、实体 (15.5, 8.5) 贴 x 缘、威胁 (13.5, 8.5) 在列内；20 刻采样：到威胁距离不减、相邻刻位移点积 ≥ 0、总位移 > 2 格、不跑出列）。

### ④ creeper 膨胀静态（工单描述修正）
- 事实：(a) 烘焙把 `query.swell_amount` 固定为 1（`godot/tools/molang/anim-inputs.json`；`creeper.json` swelling 轨是常量 scale 1.4/1.1/1.4）；(b) `swell.gd` 播 `play_anim(&"swell")`，烘出的动画名是 `swelling` → 静默忽略；(c) `swell.gd` 已写 `data["swell_scale"]`，`mc_entity.gd::_tick_visual` 不读。所以不是「输入恒 0」，是表现层没接。
- 修复：`_tick_visual` 接 `data.swell_scale`（> 0 → `_visual.scale = ONE × s`；键缺席复位 ONE）；引擎不出现 creeper 字样、不写死数值。`swell.gd` 不播 swelling 轨（常量终态叠加实时缩放会成 2.8×），注释登记。数值口径仍是 VanillaPack rules（`creeper_swell_scale` / `creeper_fuse_ticks`）。**偏差**：均匀根缩放近似原版 x/z 1.4 + y 1.1 + wobble。
- 用例：`test_goals_combat.gd::test_swell_visual_scale_monotonic`（修复前 scale 恒 1 → 必红）；中止后复位 1。`test_model_bake`  swelling 轨 1.4 / 1.1 锁定不动。

### ⑤ 触屏灵敏度
- `touch_look_sens` 已是 rule（`rules.json` 1.0；零包 0.0；读点 `mc_input.gd` `_touch_drag`），数值 PO 定，本票不改。用例：`test_vanilla_pack.gd::test_touch_look_sens_is_rule`。
- 真根因是**单位**：拖动量在 HUD 画布 px 系（426×240），× `touch_look_sens` × `look_sens` 0.0022 rad/px；旧网页版是 0.0045 rad / 屏幕 CSS px（`js/input.js`）。
- 修正（改动小，已做；lead 定单位）：`_touch_drag` 把拖动量换算到**根视口逻辑 px**（私有 `_logical_px_per_canvas()` = HUD 容器缩放，与 `hud_root._layout` 的 s / r 同口径；无 HUD 视口时 1）。不用窗口物理 px——高 DPI 下会随 DPI 变。换算后 `touch_look_sens` 的语义 = 相对鼠标灵敏度的倍率，与设备 / DPI / 窗口大小无关。
- 鼠标单位：`InputEventMouseMotion.relative` 是根视口本地（逻辑）坐标——Godot 派发 `_input` 时事件经 `final_transform.affine_inverse()` 变换（按引擎源码口径，**未上机验证**）；鼠标路径未动。
- 对照表（**代码算式推导，非上机实测**）：划过半屏 = 逻辑半宽 640 px（项目视口 1280×720），转角 = 640 × 档位 × 0.0022 rad；旧行为 = 画布半宽 213 px × 档位 × 0.0022（画布 px 系，随窗口变）；旧网页版 = CSS 半宽 × 0.0045 rad（`js/input.js`）。

| 档位 | 旧行为（1280 窗口） | 修正后 | 旧网页版 1024 宽 | 旧网页版 768 宽 |
|---|---|---|---|---|
| 1.0 | 26.8° | 80.7° | 132.0° | 99.0° |
| 1.5 | 40.3° | 121.0° | — | — |
| 2.0 | 53.7° | 161.3° | — | — |

- **与旧版对齐的建议值（只建议、不改，PO 定）**：新单位系 1.0 → 1.408 rad。对齐旧版 1024 宽（2.304 rad）需 k ≈ 1.6（取 1.6 → 2.253 rad ≈ 129.1°）；对齐旧版 768 宽（1.728 rad）需 k ≈ 1.2（取 1.25 → 1.76 rad ≈ 100.8°）。
- 备注：`test_hud_touch_input::test_look_drag` 期望值改为 `50 × _logical_px_per_canvas()`（测试侧独立算同式）。

### GUT / 静态检查（2026-12-08 上机，Godot 窗口由 lead 排队分配）
- `GUT_SELECT=test_player_touch_tap,test_save,test_hud_touch_input,test_goals_move,test_goals_combat,test_vanilla_pack,test_hud_touch_screens,test_hud_touch_skin,test_mc_input,test_player_physics,test_furnace,test_hostile_e2e,test_hostile_others,test_goal_selector` → `npm run test:gut`：**14 套件 133 例全绿**（4 / 6 / 12 / 10 / 9 / 11 / 8 / 6 / 8 / 18 / 14 / 15 / 11 / 11，failures 全 0）。
- `npm run test:fast`：63 / 63 通过（含 T1 登记表 / T3 数值 / T8 seam 棘轮——`mc_player.gd` seam 维持基线 2，未新增）。`npm run lint:gd`：零命中。
- 首轮两处用例侧问题（已改，非引擎问题）：① `test_goals_move.gd` 用了 GUT 不存在的 `assert_ge` → 整套件解析失败被跳过，改 `assert_true(a >= b)`；② `test_player_touch_tap.gd` 的探针子类覆写 `_gameplay_tick` 漏调 `_hotbar_tick`（drop 永不消费）、`_tap_action()` 自身无阻断守卫（守卫在手势入口 `_touch_input`）→ 改走真实手势入口；桌面用例的 `Input.is_action_just_pressed` 帧沿以真实物理帧计，同一帧内手动连调不翻转 → 每步跨 `physics_frame`。
- `test_player_touch_tap.gd` 不写存档槽、不写设置键（手势 rule 经 `goal_fixture.push_rules` 钩子，用例内 pop 还原）→ 不需进 `SHARED_USER_DIR`。
- 未跑：全量 GUT / shuffle（按 lead 指令只跑上述选择）；修复前必红未做回退对照（①④ 的根因路径已由代码阅读确认：消费刻 `is_pressed` 假 / `_tick_visual` 不读 `swell_scale`）。
