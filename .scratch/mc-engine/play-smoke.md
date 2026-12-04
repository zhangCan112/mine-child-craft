# W4-06 play 场景手玩清单（.scratch 记录）

日期：2026-12-04 · 执行者：impl-w4-06（代理自动化 + 截图目检；真鼠标手感项标注）
桌面命令：`godot --path godot res://app/play.tscn`（loading → 世界 → HUD/指针锁定状态机由 headless+截图佐证）
Web 链路：`export-web.ps1` exit 0（wasm 37.68 MB / pck 3.41 MB）→ `serve-web.mjs`（127.0.0.1:8090）→ `?scene=play`

## 桌面清单

| 项 | 结论 | 证据 |
|---|---|---|
| 走 | 过（代理） | headless 冒烟①：mc_forward 30 tick 位移 6.000 格 ≥ 2.0 |
| 跳 | 过（代理） | 玩家物理 W2-03 用例链；本场景无新增改动 |
| 挖 | 过（代理） | headless 冒烟②：脚下格 18 tick 变空气 + mc:item 掉落 +1 |
| 放 | 过（代理） | headless 冒烟③：oak_planks 5→4，目标格非空气 |
| E 开物品栏拖拽 | 部分过（开屏过/拖拽未实机） | headless 冒烟④：E → 栈顶 inventory；拖拽手感需真鼠标（W4-02 用例链覆盖逻辑） |
| ESC 暂停 | 过（代理） | headless 冒烟④：ESC → 栈空 + 阻断解除（headless 指针模式恒读 VISIBLE，实机由截图佐证捕获态） |
| 设置改 GUI scale → 回到游戏 | 过（代理） | W4-03 test_pause_settings 链未回归（npm test 全量见票尾）；本票未改设置页 |
| 保存并退出 | 过（代理） | headless 冒烟⑥：end_world(true) → world_ended 回执 + Mc.save.has(1) |
| Enter 重进 | 过（代理） | headless 冒烟⑥：_enter() → 玩家重新就绪 |

## Web 清单（headless Chrome CDP，?scene=play）

| 项 | 结论 | 证据 |
|---|---|---|
| 进场（loading → 世界） | 过 | 截图：地形/树渲染 + HUD 在（见下） |
| HUD 可见（心/饥/xp/气泡/准星） | 过 | 同上截图 |
| 快捷栏框 | **不过（上游回归）** | hud_shot basic 同帧 hotbar=0.002（W4-01 口径）→ 并行 W4-03/04 中间态把 hotbar 底图弄丢；play=0.2310 同因 |
| 走/挖/放/E/ESC | 代理同桌面 | headless 冒烟同套逻辑（web 皮肤同 java_desktop） |
| held_item 左上白块（Web 可疑产物） | 记录待查 | play_web.png 左上白色矩形 = held_item 分视口 Web 渲染异常（R2 风险信号，W4-03 域） |

## 截图与墙钟

- 桌面截图：`godot/test-results/hud/hud_play.png`（HUD_SHOT 断言：heart/food=1.0，hotbar 因上游回归红）
- Web 截图：`.scratch/mc-engine/hud-shots/play_web.png`（CDP，navigate 后固定 60 s 截，进场完成于等待窗内；上界 60 s，非精确墙钟）
- Web 进场墙钟精确值未取（loading 页 entry.json 在 IDB，CDP 不可达）：待实机复核

## 冒烟六项（GUT test_play_scene.gd，隔离跑 2026-12-04）

1. 走：6.000 格 / 30 tick（≥ 2.0 ✓）
2. 挖：18 tick（≤ 60 ✓）脚下格空气 + mc:item +1
3. 放：目标格非空气 + 手持 5→4 ✓
4. E 开物品栏：栈顶 inventory ✓；ESC 栈空 + 阻断解除 ✓（指针模式 headless 恒 VISIBLE，偏差见票尾）
5. HUD 在树：hotbar/health/hunger 常驻非 null 且 visible ✓
6. world_ended 回执 ✓ + save.has(1) ✓ + 重进玩家就绪 ✓（32 断言全过，12.97 s）
