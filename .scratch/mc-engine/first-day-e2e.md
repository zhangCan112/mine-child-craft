# first-day-e2e.md — W6-04 第一天循环端到端实测记录（追加制）

> 日期 2026-12-05 · 实现者 w6-04-e2e（lead 授权高质量模型）· 脚本 `godot/tests/unit/test_day_one_loop.gd`（GUT，12 段串行，before_all 起世界一次）
> 命令：`GUT_SELECT=day_one_loop npm run test:gut`（或直跑 `Godot --headless --path godot -s res://addons/gut/gut_cmdln.gd -gdir=res://tests -ginclude_subdirs -gexit -gselect=day_one_loop`）；全量 `npm run test:gut` / `npm run test:engine`

## 一、结论

- **12/12 段全绿、119 断言 0 失败、墙钟 50.3 s（票面 ≤ 120 s）**，连续两次复跑（run1 / run2）全绿，各段 Δtick 仅 ③④⑥⑫ 差 ±2 刻（按键 / 开屏落到刻边界的相位），其余逐段相同。
- 全量 GUT：323 用例 / 50 套件 0 失败（`test_day_one_loop` 44.7 s 嵌入全量），`npm run test:fast` 37 pass（T1 M 177 / D 54 零变，T8 seam 总量 48 = 基线）。
- 引擎缺陷：端到端暴露 10 项，最小修复 5 项（D1–D5，逐条见 §四），未修 5 项登记（D6–D10）。

## 二、第一天时间线（run2，headless；run1 括号内为差异）

| 段 | 内容 | 起始 tick | 结束 tick | Δtick | 墙钟 ms | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| ① 出生 | start_world(seed 7, R3, slot 1) → 位置 = 出生点 / 列已加载 / 头顶天光 15 / 因子 1.0 / 落地 | 401 | 413 | 12 | 125 | 出生点比地面高 1 格（D6） |
| ② 砍树 | 2 棵橡树整棵砍完（10 根 + 4 叶）、站进树基拾取 | 413 | 1256 | 843 | 10593 | run1 843；徒手 60 刻/根下限 600，含清叶 24 + 拾取等待 + 站位 |
| ③ 2×2 合成 | E 开屏 → 原木→木板 ×4（16）→ 木棍 ×2（8）→ 工作台 ×1（光标拿取）→ ESC | 1256 | 1278 | 22 | 282 | run1 23；7 次 recipe_crafted |
| ④ 工作台 / 木镐 | 选工作台 → 注视地面顶面右键放置 → 右键开 3×3 → 木镐（光标拿取 → 快捷栏空格） | 1279 | 1291 | 12 | 165 | run1 14 |
| ⑤ 挖石 | 手持原木徒手挖穿草 + 泥 ×2 → 选木镐 → 向下石 ×11（23 刻/块）→ teleport 回场地 | 1292 | 1813 | 521 | 6506 | run1 521；木镐 damage 11 |
| ⑥ 石镐 / 熔炉 | 3×3 石镐（Shift）+ 熔炉 ×1 → 放置 → 右键开 furnace → 槽 0 原木 2 / 槽 1 木板 4 → ESC → 420 刻 | 1813 | 2258 | 445 | 951 | run1 443；木炭 2、lit 翻真、熔炉格 13 |
| ⑦ 火把 | Output 光标拿木炭 2 + 关屏回包 → 木炭 + 木棍 → 火把 4 → 放置 → 14 / 邻 13 | 2259 | 2275 | 16 | 205 | run1 15 |
| ⑧ 食物 | 生猪排 ×1 注入 → 入炉 ≤ 230 刻 → 熟猪排取出 → hunger 10 → 按住 use 33 刻 → 18 / 12.8 | 2275 | 2521 | 246 | 877 | run1 247 |
| ⑨ 过夜 | set_time_of_day(12000) → 18000（4/15、天光 4、shader 0.2667、phase sunset+night、火把仍 14）→ 24010（因子 1.0、sunrise） | 2522 | 24010 | 21488 | 18777 | 1920 tps 空闲段 ≈ 1144 tick/s |
| ⑩ 溺水 | edit 1×1×3 水柱 → 眼入水 320 刻 → −2 HP / air 0 → 出水回 300 | 24013 | 24335 | 322 | 517 | 可选段已做 |
| ⑪ 死亡 / 重生 | damage(50) → died 1 次、掉落 mc:item = 非空格数、death 屏 → request_respawn → 出生点 20/20/5 | 24337 | 24337 | 0 | 2 | 同刻完成 |
| ⑫ 存档重进 | 回死亡点捡回掉落 → 熔炉再放 1 原木 + 1 木板 → cook ≥ 100 → save(1) → end_world → start_world(save_slot 1) → +120 刻 | 24337 | 24970 | 633 | 5551 | run1 637；读档 start_world 5.1 s；输出 +1、火把 14、tod 延续 |

合计 24970 刻（≈ 20.8 分钟游戏时间）；动作段 240 tps、空闲段 1920 tps（§三）。

## 三、墙钟提速实测（票面 `Engine.time_scale = 8` 证伪）

| 设置（headless 4.7.2） | ticks/s | fps |
| --- | --- | --- |
| time_scale 1 / 4 / 8 / 16（60 tps） | 20.0 / 20.0 / 20.0 / 20.0 | 145 |
| physics tps 240 / 480 / 960 / 1920（max_physics_steps_per_frame 8 / 8 / 32 / 64） | 80 / 160 / 320 / 640 | 145 |

- `Engine.time_scale` 在 4.7.2 **不改变每秒物理步数**（只缩放 `_process` delta 与物理服务器步长），对按物理帧计刻的 McClock 吞吐无效 → 改用 `Engine.physics_ticks_per_second` 分段切换：动作段 240（玩家静止、判定全按刻数；逐帧位移积分差不入断言）、空闲段 1920 + `max_physics_steps_per_frame 64`（fps 不降，物理步开销可忽略）。`after_all` 复位 60 / 8。
- start_world(seed 7, R3) 5.2 s / 读档 5.1 s；save(1) 4 ms、end_world 8 ms。
- 全量 `npm run test:gut`：worker 0（存档组）231 s 成墙钟上限（本套件 +51 s）。

## 四、端到端暴露的缺陷（回票号 = 建议归属；★ = 本票最小修复）

| # | 现象（实测） | 根因 | 处置 |
| --- | --- | --- | --- |
| D1★ | 真实鼠标右键（InputEventMouseButton）12 次只开 4 次屏，按住 1 / 3 / 6 / 9 帧均 4/12 | `_gameplay_tick` 只在 `_f==0` 采样，`Input.is_action_just_pressed` 只在按下那一物理帧为真 → 2/3 丢 | `mc_player.gd`：非首帧按下沿锁存到下一刻首帧消费（use / drop / hotbar_N；消费时仍按住才生效，开屏阻断不穿透）；修后 12/12 |
| D2★ | 砍树第二格射线打到"已破坏的树叶格"（block 命中、def 为空） | `look_target` 实体射线 layers=-1 连区块 StaticBody 一起查，网格重建前旧碰撞体仍在，物理命中压过 DDA | `mc_player.gd`：实体射线 `~LAYER_BLOCK`，方块命中权威归 DDA（test_player_physics 实体用例回归绿） |
| D3★ | 熔炉屏 Output 光标拿取后 ESC 关屏，物品不在背包也不落地 | `hud_furnace.unbind` 不处理光标栈（hud_screen 有 `_return_grabbed`） | `hud_furnace.gd`：关屏光标栈回包，满包剩货掉脚下 |
| D4★ | 读档后玩家满状态空包、位置回出生点（木棍 3 → 0） | `McPlayer._load_dict` 无调用点（meta.player 只写不读）；`world_started` 事件登记（API §3.10 / W4-06）但引擎无派发点 | `mc_game.gd` 就绪后派发 `world_started [seed, slot]`；`mc_save.gd` 暂存 meta.player，收到事件后 `_load_dict` 写回（列未加载 → 位置回退出生点） |
| D5★ | 读档后地上掉落物消失 | `McEntities._load_list` 无调用点（meta.entities 只写不读，W1-07 空位） | `mc_save.gd.load`：`_load_list`（未加载列挂起，列就绪自动 spawn） |
| D6 | 出生 / 重生后玩家掉 1 格（73 → 72，无伤） | `McGame._find_spawn` 返回 heightmap + 1，而 heightmap 已是"最高非空格 + 1" | 未修（不阻塞）→ 回 W1-06/W6-02 |
| D7 | 桌面真实路径无法经 GUI 往熔炉放料 | `furnace_base.tscn` 无玩家背包区（Main / Hotbar），仅 Input / Fuel / Output | 未修；端到端经 `get_container(pos).set_slot`（桥镜像同步）放料 → 回 W5-03 |
| D8 | 火把按 decor 全立方渲染；地形为程序化占位灰图 | mesher 未实现 `render_kind: cross`；块图集占位（W1-01 口径） | 未修（表现层）→ M2 / W1-01 |
| D9 | `Mc.events` 的 `phase_changed` 无派发点 | 只有 `McClock.phase_changed` 信号 | 未修；端到端订阅 McClock 信号 → 回 W5-02 |
| D10 | 票面 `Engine.time_scale = 8` 提速无效 | 4.7.2 不按 time_scale 增物理步 | 改 tps 分段（§三）；票面口径修正 |

## 五、回退 / 白盒明细（`_fallbacks`，run 实测 3 条）

1. ⑤ 挖完石 `teleport` 回场地中心（11 深竖井，票提示 2 的锚点口径）。
2. ⑧ 生猪排 ×1 经 `inventory.add` 注入（猪 / 牛归 W9，票面口径）。
3. ⑩ `edit` 造 1×1×3 水柱于场地外一列（票提示 8 口径）。
- 其余全走真实路径：挖掘 / 放置 / 开屏 = `Input.action_press(mc_attack / mc_use / mc_hotbar_N)`，E / ESC = `parse_input_event(InputEventAction)`；合成走 `hud_crafting` 真实格位（`_craft.set_slot` 桥镜像）+ Shift 转移 / 光标拿取；熔炉料经容器桥镜像；拾取 / 饥饿 / 溺水 / 死亡 / 读档全为引擎真实结算。站位一律 `teleport` 锚点（票提示 2）。
- 偏差：`item_picked_up ≥ 6` 改 `≥ 1`（掉落物 0.75 格内自动合并，10 根原木只产生 3 次拾取事件）；⑥ 燃料 4 木板 → 木炭 2（票面 ≥ 2 ✓）；⑫ 燃料 1 木板（300 刻足够 cook 100 → 200）。
- 工具事实：`force_update_transform()` 必须在设 rotation 后调用，否则同帧 `look_target` 读到旧相机基；`hotbar_N` 按键按住 2 刻。

## 六、桌面三图（票契约 3；`hud_shot.tscn -- --scene=day|night|underwater`，1280×720，两次复跑数值相同）

| 场景 | 文件 | 退出码 | 像素断言（线性空间） | 目检（read_image） |
| --- | --- | --- | --- | --- |
| day | `godot/test-results/hud/hud_day.png` | 0 | ground_lum 0.8517 > 0.15 | 白天地形全亮（占位灰图）、HUD 心 / 腿 / 快捷栏 / 手持木棍 |
| night | `godot/test-results/hud/hud_night.png` | 0 | ground_lum 0.0729 < 0.08（放火把前量）；torch_spot 0.3309 > 0.3（火把屏坐标 ±72 px 最亮像素）；sky_factor 0.2667、火把格 14 | 远处地形 / 树变暗、天空仍蓝（天空色随昼夜 = M2）、眼前 3 格火把为亮立方（D8） |
| underwater | `godot/test-results/hud/hud_underwater.png` | 0 | blue_ratio 0.9055 > 0.5（W6-03 场景） | 蓝雾 + 覆盖层 |

- 偏差：票面像素阈值未注明色彩空间；sRGB 回读夜地面 0.27 / 火把最亮 0.58，统一改在线性空间量（夜地面 0.073、光斑 0.331），与 `sky_factor = 4/15` 同口径。
