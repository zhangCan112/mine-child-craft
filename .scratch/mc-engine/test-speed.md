# npm test 耗时调研与分层脚本（W6-测试提速）

## 一、耗时构成（2026-12-05 实测，与其他 agent 的 Godot/npm test 并发跑，数值偏保守）

| 层 | 命令 | 墙钟 | 用例数 | 占比（按全量 ≈9min） |
| --- | --- | --- | --- | --- |
| legacy 旧网页版 Node 测试 | `node --test test/*.test.js` | **301s** | 3392（skip 1） | ~55% |
| mc-engine Node 测试（不含 godot-headless） | 10 个文件 | **0.2s** | 38（skip 1） | ~0% |
| godot-headless（GUT 全量） | `godot-headless.test.js` 包装 | **546s 墙钟**（与另一路 Godot 并发；junit 汇总用例时间 532s，独占估 240–300s） | 300（48 套件） | ~45% |
| `npm test`（= legacy + engine 全部） | `node --test` | ≈540–560s | ≈3730 | 100% |

结论：慢 = legacy（~5 分钟，node --test 并行 worker 摊薄后仍占半）+ GUT（独占估 4–5 分钟，本机与 W6-03 并发时 9 分钟）。mc-engine 纯 Node 层几乎免费（0.2s）。

## 二、GUT 最慢 10 脚本（junit.xml 按 suite time，受并发影响绝对值偏高，排序可信）

| 脚本 | time(s) | 用例 | 根因猜测 |
| --- | --- | --- | --- |
| test_furnace.gd | 170.5 | 11 | 多轮 `await physics_frame` 等冶炼刻（熔炼/燃料耗时按真实 tick 推进，未提速） |
| test_streaming.gd | 122.6 | 9 | `for f in range(900)` 逐帧轮询等区块流式就绪（L126），32 区块流式加载 |
| test_death_respawn.gd | 59.5 | 6 | `for i in range(1000)` 死亡计时轮询 + 240 帧重生等待 |
| test_player_physics.gd | 46.5 | 18 | 200/120 帧物理模拟段（跳跃/落水/移动），每帧真实 tick |
| test_save.gd | 30.2 | 5 | `for guard in range(3600)` 兜底轮询上限（等待自动存档） |
| test_block_light.gd | 22.8 | 8 | 光照传播后 `await physics_frame` 刷新验证 |
| test_play_scene.gd | 12.8 | 1 | 场景装配 + 12 帧循环 |
| test_mesh_gen_bridge.gd | 12.5 | 4 | 生成网格桥接（区块生成） |
| test_food_eat.gd | 11.2 | 8 | 饥饿 tick 推进轮询 |
| test_clock.gd | 8.3 | 9 | 昼夜时钟（已用 FAST_TPS 提速，是正面样板） |

共性根因：①等游戏 tick/物理帧的轮询用真实 60tps 推进，熔炼/昼夜/存活类动辄数百 tick；②流式加载用逐帧 `await process_frame` 最多 900 帧；③兜底 `range(3600)` 保护等满。

## 三、legacy 中本次重置仍有效的门禁（改 docs/代码时需要）

**保留有效（规范/文档质量门禁，与旧 JS 行为无关）**：`conventions.test.js` 全部 —— 文件命名与 ==== 头契约、文本卫生（LF/无 BOM）、docs 零死链、§1.13 黑话三证（_Avoid_ 自证 / fixture 三证 / docs 全扫描）、GLOSSARY 词条对齐、fake-dom 工厂唯一来源、加载序依赖断言、模式注册三重命名质量门禁。`glossary-guard` helper 同理。
**本次重置无直接意义（纯旧 JS 行为/像素级回归）**：town-*、demo-*、demo-lod-*、demo-ratio-*、campfire-*、avatar*、speech、pad-frame 等约 130 个行为测试文件——它们测的是被 Godot 重置替换的旧实现，仅在 classic 版仍要可跑时保留。

## 四、已落地（package.json + godot-headless.test.js）

- `npm test` 不变 = 全量（收尾必跑语义不变）。
- `test:legacy` = `node --test test/*.test.js`（旧 Node 测试，~5min）。
- `test:engine` = `node --test "test/mc-engine/*.test.js"`（含 godot-headless）。
- `test:fast` = mc-engine Node 10 文件显式列出（不含 headless，**0.2s 秒级**）。
- `test:gut` = 只跑 `godot-headless.test.js`。
- `GUT_SELECT=<模式名>` 环境变量透传 `-gselect=`（如 `$env:GUT_SELECT='furnace'; npm run test:gut`）；设置时跳过"套件数≥脚本数"质量门禁（子集合理应不过全量质量门禁）。

## 五、GUT 提速方案（提出，未实施；按优先级）

1. **引擎提速等 tick 类**：GUT 启动时设 `Engine.physics_ticks_per_second`（如 60→480）+ `Engine.time_scale` 适配。test_clock.gd 已有 FAST_TPS 先例。收益：熔炼/昼夜/饥饿/存活类（furnace 170s、clock、survival、food）≈总时长 −50% 以上。注意：测真实间隔的断言要用 Engine 时间而非墙钟。
2. **流式用例缩规模**：test_streaming 32 区块 → 8 区块、900 帧轮询上限 → 事件驱动（等 `chunks_loaded` 信号而非逐帧轮询）。收益 ~120s。
3. **兜底轮询收紧**：save/death_respawn 的 `range(3600)/range(1000)` 改为信号等待 + 短超时，超时即红（现状是等满才判）。收益 ~60–80s。
4. **共享世界夹具**：按套件复用同一世界/地形实例（terrain 生成是大头），用 GUT before_all 建一次、各用例只改必要方块。收益中等，改动面大，放最后。
5. **CI 分层**：`test:fast` 秒级可每次保存跑；`test:gut` 仅提交前跑。整体目标：全量 9min → legacy 不动 + GUT ≤2min。
