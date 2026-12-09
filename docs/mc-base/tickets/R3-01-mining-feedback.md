# R3-01 挖掘反馈修复：裂纹世界锚定 + attack swing loop + 幻翼移出刷怪表
> 依赖：cd0642d0（R2-13 已合入）· 预估 0.5 d · 实现者 lead · 上游：PO 鼠标实测三项反馈缺失 + 顺手项（幻翼）

## 背景（PO 鼠标实测，2026-12-09）
方块能挖掉，但——①破坏过程无裂纹；②长按手臂只挥一下（应 attack swing loop）；③快速单击无任何反馈（应等同「挖一下」）。顺手把幻翼移出刷怪表（纯数据，模型与行为保留）。

## 复现（lead，godot-ai 实机注入，cd0642d0，证据随本节文字）
- **裂纹**：机制正常——按住挖掘时 `_miner.progress` 推进、`crack_stage` 0→9、`_crack.visible` 真；但覆盖层节点挂在玩家子级，`update_overlay` 写入的却是世界系格心 → 全局位置 = 玩家变换 × 格心。实测玩家在 (5.6, 66, 32.5) 时裂纹全局位置 (14.1, 133.5, 62.0)——渲染在玩家上方 60 多格的空中，永远看不见。headless 用例只断 `visible` / `crack_stage`，不查渲染位置 → 一直假绿。
- **挥手**：`held_item` 只在按下沿（`Mc.input.action_pressed`）挥一次；按住期间无续挥，与「按住连挖」不匹配。
- **快速单击**：同帧注入按下 + 松开实测——挥手触发（`_total` 6）、挖掘推进 1 tick（progress 1/18）——机制存在且工作。PO 的「无任何反馈」主因是裂纹不可见（首击后第 2 击起 crack_stage ≥ 1 本应可见）加上无连续挥动，观感上「点了没反应」。裂纹修复后此三项反馈齐了；最终以 PO 亲手验证为准。

## 契约
1. `crack_overlay.gd`：`_init` 设 `top_level = true`——覆盖层仍是玩家子节点（生命周期不变），但变换不受父级影响，`update_overlay` 的格心即全局位置；玩家移动 / 转身不带走裂纹。`update_overlay` / `hide_overlay` 对外语义不变。
2. `held_item.gd`：`_on_tick` 递减到 0 的同一 tick，若 `Mc.input.is_pressed(&"attack")` 为真 → 立即 `swing()` 续挥。末帧 p=1 与续挥起点 p=0 同为 base 姿态，循环无缝；松手、开屏阻断（is_pressed 阻断期恒假）即停。无新公开成员、无新缝（is_pressed 是既有公开 API）。
3. `rules.json`：`spawn_table_extra` 去掉 `minecraft:phantom`；`mob_attack` / `mob_xp` / 模型 / 目标 / 掉落全保留（不再生成，手动 `/give` 场景外的存档动物不受影响）。

## 用例
- `test_mining::test_crack_overlay_world_anchored`：覆盖层挂位移 + 旋转父节点下，`update_overlay` 后全局位置 == 目标格心（三轴），父节点移动换目标后仍贴格心，`hide_overlay` 后不可见；并锁 `top_level`。修复前必红（位置断言）。
- `test_held_item::test_swing_loop_while_held`：只按不放 → 首挥 T；挥完同 tick 续挥（`_t` 不过 0，循环相位按实过刻数推，R1-04 ⑪ 口径）；松手 → 挥完即停、不再续。修复前必红（挥完 `_t == 0`）。

## 验收
1. `GUT_SELECT=test_mining,test_held_item` 全绿（junit 核对：8 例 / 3 例）。
2. 全量 `npm test`：除已知 2 条顺序敏感旧例（`test_passive_farm::test_panic_hurt`、`test_water_swim::test_water_jump_not_ground_jump`）、1 条偶发（`test_item_entity::test_gravity_and_friction`）与本票实测记录登记的环境敏感相位红（`test_inventory_rules::test_drop_one`，基线同样红）外 0 红；本票新增用例绿。
3. `npm run lint:gd` 零命中；`npm run test:fast` 64/64（T3 / T8 不动：零包缺省未改、无新缝）。
4. 实机复查（godot-ai 注入 + 截图）：修复后裂纹贴在目标格上肉眼可见；按住时手臂连续挥；幻翼不再刷出。第 ①③ 项最终以 PO 亲手验证为准。

## 不要做
- 不动挖掘机制（`mining_controller.gd`）、输入锁存（R2-07 ①）、粒子 / 音效（crack_overlay 禁止事项）。
- 不 git 提交由 lead 统一收口；改文件只用 edit / write 工具；LF / 无 BOM / 结尾换行。

## 实测记录
- 复现证据：见「复现」节（数字为 godot-ai `game_eval` 实读：裂纹全局 y=133.5、快速单击 `progress=1/18`、按住 `crack_stage=9/10`）。裂纹假绿的路径：`test_mining` 只在玩家近似原点 / 只断 visible 的夹具下成立——本票用「位移 + 旋转父节点」夹具补上渲染位置这一层。
- 回退对照未跑（同 R2-07 口径）：修复前必红由代码路径确认——旧代码 `position = 格心`（局部）在父级位移 + 旋转下全局位置必偏离格心；旧 `_on_tick` 无续挥分支，按住时第 6 tick `_t` 归 0。
- 改动清单：`godot/mc_engine/internal/crack_overlay.gd`（+top_level，头注释补锚定说明）、`godot/mc_engine/internal/held_item.gd`（`_on_tick` 续挥 + 头注释）、`godot/packs/vanilla/rules/rules.json`（spawn_table_extra 去 phantom）、`godot/tests/unit/test_mining.gd`（新增 ⑧）、`godot/tests/unit/test_held_item.gd`（新增 ③ + 头注释）。
- 实机复查（godot-ai 注入，桌面）：修后 `crack_global` == 目标格心（如 (8.5, 66.5, 31.5) 对格 (8,66,31)）；冻结树抓帧见裂纹贴在正在挖的方块上（黑裂纹随阶段铺开）；按住时 `held_t` 循环 6→0→6 不停挥；幻翼不再刷（纯数据，未做实机长时段验证，PO 验收为准）。
- 实机发现的第二处缺口（已修）：续挥只「续」进行中的挥手——若 `_t` 已 0 时 attack 才按住（按下沿的 signal 挥手不存在，如直接 `Input.action_press` 或 signal 挥手已被消费），循环不启动 → `_on_tick` 空闲分支补「按住即起挥」。GUT 子集重跑绿（test_mining 8 / test_held_item 3）。
- 门禁：`npm run lint:gd` 零命中；`npm run test:fast` 64/64；GUT 子集 test_mining 8 / test_held_item 3 全绿（单套件与 pair 模式各一遍）；全量 `npm test` 见下。
- **全量 GUT 环境敏感红澄清**：`test_inventory_rules::test_drop_one` 断言 `_pickup_delay ∈ [39, 40]` 实得 38（少 1 刻，断言窗口外）。**R2-12 实测记录早已登记该例为脆弱用例**（同判读：按刻计时的东西随机器负载变，非产品回归）；本票补测：HEAD 与基线 cd0642d0 的**隔离 worktree 各跑全红**（本票三处改动不在此套件的加载路径，排除嫌疑）、清 user:// 沙箱 settings.cfg 无效、**pair 模式（GUT_SELECT=test_mining,test_inventory_rules 同进程）全绿** → 物理帧相位敏感（R1-04 ⑪ 同族）。交接文档 §2 的已知红清单漏了它（只列 2 + 1 偶发）。按 PO 纪律不放宽断言；收口建议照 R1-04 ⑪ 口径按实过刻数推相位。
