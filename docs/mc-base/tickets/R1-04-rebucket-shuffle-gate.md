# R1-04 重分桶 + 权重表 + 乱序门禁
> 依赖：R1-03（8 处已隔离）· 预估 1.0 d · 实现者 glm-5.3-flash · 上游：m1-5-plan §1.2 · W11-01 票尾第 13 条 · `godot-headless.test.js` L28–52 / L64–86 · `.scratch/mc-engine/test-speed.md` §六 · 对应验收 ②
> 写域：`test/mc-engine/godot-headless.test.js` · `package.json`（`test:gut:shuffle`）· `docs/mc-base/engine-api-v0.1.md` §6（v0.1.9 行一次同步）

## 目标
把 R1-03 实测的 70 套件秒数写进 `BASELINE_SEC` 权重表，按权重重分桶；目标 4 worker 最长 ≤ 480 s、全量墙钟 ≤ 480 s（现 ≈ 960 s）；加「重分桶不红」的乱序门禁（随机打乱两遍全绿才许提交分桶变更）。

## 契约
1. **权重表**：`BASELINE_SEC` 覆盖 `godot/tests/**/*.gd` **全部 70 套件**（文件名 → 秒，来源 = R1-03 全量 junit suite time，四舍五入整数；表尾注释写采集日期与 commit）；`partition()` 对缺表项 `?? 1` 保留并打印 `WARN 未知权重 N 项`（新套件提醒补表）。
2. **分桶**：`SHARED_USER_DIR` 维持（R1-03 若证明 `test_spawning` 不动 `user://` 则移出，记票尾）；贪心均衡不变；打印每 worker 预估 / 实测秒数。
3. **超时**：`TIMEOUT_MS` 从 1200 s 回收到 `max(600, 最长 worker 预估 × 1.5)` 向上取百；仍防挂死。
4. **乱序门禁** `test:gut:shuffle`：`GUT_SHUFFLE=<seed>` → 包装器对脚本列表 `shuffle(seed)` 后**不按权重**、轮询分桶（每脚本随机 worker），只做**脚本级乱序**（GUT 9.7 无用例级乱序，不做）；连跑两遍（seed = 日期 + 1 / + 2）全绿才通过；种子打印进 summary。
5. **门禁规则**：`partition` 或 `BASELINE_SEC` 变更的提交须附 `test:gut:shuffle` 两遍绿 + `test:gut` 连续两次全绿（票尾记录四组秒数）；`test:fast` 不含 shuffle（太慢）。
6. **文档**：`engine-api-v0.1.md` §6 加 v0.1.9 行（权重表 / shuffle 门禁 / gdlint 配置〔R1-05〕/ `alias_seams` v3〔R1-06〕一次同步，三票若未合则本票只写自己一行）。

## 验收
1. `BASELINE_SEC` 键数 = 70（`node -e` 数表 + 列目录对账，零 WARN）。
2. `npm run test:gut` 连续两次全绿，墙钟 ≤ 480 s（超则记偏差：哪个 worker 卡、多少秒）；summary.json 每 worker 秒数齐全。
3. `npm run test:gut:shuffle` 两遍全绿（种子打印）。
4. `npm run test:fast` 绿；`godot-headless.test.js` 头注释更新（L28–30 超时 / 权重说明）。
5. 票尾 `## 实测记录`：权重表来源 commit、4 worker 预估 vs 实测、四组墙钟、偏差。

## 不要做
- 不改任何 `.gd`（本票纯 Node 包装器）；不动 `SHARED_USER_DIR` 除非 R1-03 票尾明确许可。
- 不做用例级乱序、不并行 > 4 worker（20 逻辑核 / 存档组约束）。
- 不降 TIMEOUT 到 600 以下（test_spawning 单套件实测 604 s）。
- 不删质量门禁（套件数对账 / 解析错误行扫描 / junit 合并判定）。

## 提示
- 权重采集：`test-results/summary.json` 与 `.junit_worker_*.xml` 的 `<testsuite time=`；R1-03 全量跑完即有。
- shuffle 实现：`const seed = Number(process.env.GUT_SHUFFLE || 0); if (seed) { mulberry32(seed) 洗 scripts; groups[i % 4].push }`，SHARED_USER_DIR 仍强制 worker 0。
- 贪心均衡后若 worker 0 仍 > 480 s，看 `test_spawning`（604 s）归属——它决定上限；必要时 R1-03 票尾的移出许可是唯一出口。
- 提交消息避免 `~` `#` em-dash。

## 实测记录
（实现者填：权重表 commit、预估 vs 实测、四组墙钟、偏差，≤ 15 行）
