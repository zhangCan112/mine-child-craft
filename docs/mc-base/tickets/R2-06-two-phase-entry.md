# R2-06 进场两阶段：出生圈内圈就绪即进场（任务 3）
> 依赖：R2-05（GUT user:// 沙箱）· 预估 1 d · 实现者 entry-two-phase-a（glm-5.3-flash；棘手则升 5.4）· 上游：PO 指令「先做 1、3、5、6」· 体验判据 A-02-补（10 秒内进入页面；走近不卡）

## 目标
桌面 R=8 进场 ≈ 27 s 太长（6 岁孩子等不起）。改为**出生点周围小圈就绪即进场**，其余范围由近到远后台补齐。

## 现状事实（lead 已读源码确认，2026-12-08）
- `mc_game._do_start`：`stream_around(spawn, R)` → `await ready_at(spawn)` → `await _wait_area_ready(spawn, R)` → `_spawn_player()`。`_wait_area_ready` 逐帧查切比雪夫 ≤ R 全部列 `state ≥ READY`——**进场时长 = 整个 R 加载完**，这是主因。
- 加载顺序已是近到远：`streamer._ring(r)`（`max(|dx|,|dz|) == r`）由内环向外推；调度器 STREAM 车道 FIFO。**顺序不用改。**
- 进场期调度器用 `loading_budget_usec`，`world_started` 后切回走动档 `_walk_budget`。
- `app/loading.gd`（Web 进场页）自己数到 `(2R+1)²` 才隐藏；`world_done` 信号到达时兜底放行。
- `_wait_area_ready(center, radius)` 上限 3600 帧防挂。

## 契约
1. **新选项** `start_world({ready_radius})`（缺省 `min(2, view_radius)`；2 = 结构缺省，`t3:allow` 注明「进场就绪圈内圈半径，原版出生区口径」，非玩法数值）。`_do_start` 末段改为 `await _wait_area_ready(spawn, ready_radius)`；`stream_around(spawn, R)` 仍推全量。
2. **`_find_spawn` 不变**（候选限 R−1，依赖 R+1 数据环，与本票无关）。R-01 的「以出生点重定心」保留。
3. **加载页**：`app/loading.gd` 的计数半径改用 `ready_radius`（由调用方传入；调用方读 `Mc.game` 公开的就绪半径或与 `start_world` 同参），全量 R 仍在后台加载。桌面不挂载加载页，行为不变。
4. **进场后预算**：保持现状（`world_started` 即切走动档）。**不要**加「进场后加速档」——那会把卡顿带回走进场后的第一分钟；剩余范围慢一点补齐可接受（远处区块逐个出现是原版也有的表现）。
5. **API 文档**：`docs/mc-base/engine-api-v0.1.md` 的 `start_world` 选项表加 `ready_radius` 一行（版本号按该文档惯例递增）；`docs/godot-reset/decisions-log.md` 追加一条决策（编号顺延）：进场判据从「R 全就绪」改「出生圈内圈就绪」，理由与数据见本票。
6. **测试**
   - `tests/unit/test_game_start.gd`（新建，或并入现有启动相关套件——先查 `tests/unit` 有无 `test_game*.gd` / `test_start*.gd`，有则并入）：① `view_radius: 4` 不传 `ready_radius` → `start_world` 返回时切比雪夫 ≤ 2 全 READY，且此时 **≥ 1 个 r = 3..4 的列尚未 READY**（证明没等全量；夹具须让该断言稳定，必要时冻结调度器控制推进）；② `ready_radius: 1` → 只等 ≤ 1；③ `ready_radius > view_radius` → 钳到 `view_radius`；④ `ready_radius` 缺省值 = `min(2, view_radius)`。
   - 复核默认视距启动的用例：`test_save.gd`（2 处）、`test_death_respawn.gd`（1 处）——若隐含依赖「启动后远处列已 READY」，显式传 `ready_radius` 或改断言，**不得放宽业务断言**。
   - `test_play_scene.gd`（走真实 `play.tscn`）须仍绿。
7. **实测数据**：进场秒数用现成口径量三组（桌面 R=8 缺省、R=10、`ready_radius: 4`），写进本票「实测记录」。工具优先复用 `godot/tools/perf_probe.gd` / `bench_*`（先读其参数说明，别新造探针）；量不到就写明原因。

## 验收
1. 新增/修改的 GUT 用例全绿；`GUT_SELECT=test_save,test_death_respawn,test_play_scene,test_streaming` 绿。
2. 桌面 R=8 进场 ≤ 8 s（原 ≈ 27 s）。
3. `npm run lint:gd` 零命中；`npm run test:fast` 绿（T1 公开成员预算：`McGame` 若新增公开成员，须同步登记 `godot/tools/t1` 登记表并说明；优先用 `_` 前缀内部成员避免动预算）。
4. 文档无黑话（process-glossary 门禁词：守门→质量门禁、装具→夹具、对拍→比对、不落→不回填、钉死→锁定、护栏→保护、转绿→修复通过 等）。

## 不要做
- 不改 `streamer._ring` / 重定中心顺序 / 帧预算数值；不改 `loading_budget_usec`、`_walk_budget`。
- 不碰 addons/；不 git 提交；不删 `.scratch` 已跟踪文件；不动 `hud/*`、`chunk_mesher.gd`、`chunk_material.gdshader`（任务 6 另有人在改）。
- **同一时刻只允许一个 Godot 实例跑 GUT**：第一阶段只写代码、不跑 Godot，完成后停下向 lead 报告，等 lead 给窗口再跑。PO 的游戏进程不要动。
- 每次 `read` ≤ 200 行；不整目录通读。

## 提示
- `_wait_area_ready` 的 3600 帧上限对内圈同样适用（内圈更小，不会更慢）。
- `world_started` 事件在 `_spawn_player()` + `Mc.hud._on_world_started()` 之后派发——顺序不要动（W6-04 依赖）。
- 读档路径（`loaded` 分支）同样走 `_wait_area_ready`，两条路径都要覆盖。

## 实测记录
-（实现者填写）
