# W11-02 A1–A8 比对脚本 + PO 并排手玩清单 + M1 收尾报告
> 依赖：W11-01 / W9-04 / W10-03（M1 全部票合入）· 预估 1.5 d · 上游：m1-w9-plan §2 W11-02 行 / §3 R11 · spec §9.1 数值比对清单 / §9.2 并排手玩脚本 A1–A8 / §9.3 质量门禁 / §10.1 W11 验收列"PO 并排手玩全过；P-11 M1 末" · API §6 · 对应验收 E9 · 写域 = D 线收口（只加测试 / 工具 / 文档；**发现缺陷回票修，不在本票打补丁**）

## 目标
把 M1 收成三条可交付：① `tools/day_one_compare.gd`——A1–A6 / A8 的 **headless 机械版**（复用 W6-04 夹具），输出与 spec §9.2"记录"列同列的比对表；② `docs/mc-base/m1-signoff-checklist.md`——PO 在 iPad 正版（Bedrock）与本版本各做一遍的**并排手玩清单**（A1–A8 每行期望值 / 本版值 / 签字；M1-16 28 种 `spawn` 指令；M1-18 两皮肤切换；实机两项：进场 ≤10 s、每帧 ≤4 ms）；③ `docs/mc-base/m1-report.md`——M1 19 系统逐条票号 / 证据 / 偏差 / 未决。顺带补核 W8-04（敌对比对表若空则跑 `hostile_compare.gd` 补入）。

## 契约
1. **`godot/tools/day_one_compare.gd`**（DESK / headless 皆可，`--out test-results/a1_a8_compare.md`；复用 `tests/unit/test_day_one_loop.gd` 的夹具段〔`_find_block / _face / _press / _ticks` 抽到 `tests/unit/helpers/day_one.gd` 若尚未抽〕，`physics_ticks_per_second` 分段提速口径同 W6-04）：
   | 行 | 动作 | 记录（本版值列） | 期望（spec §9.2） |
   |---|---|---|---|
   | A1 | 出生 → 徒手砍橡树 1 棵 → 木板 → 工作台 → 木镐 | 砍树秒数（首击 → 原木掉落 tick / 20）、原木数、木板 / 工作台 / 木镐 tick | 原木 3 s/根（徒手 60 tick）；合成即时 |
   | A2 | 挖石 10 块 → 石镐 / 石剑 / 熔炉 | 秒数（木镐石头 15 tick/块 → 10 块 ≈ 7.5 s + 合成） | 同 |
   | A3 | 放熔炉 → 木板烧原木 → 木炭 → 火把 | 烧炼 tick / 件 | 200 tick = 10 s |
   | A4 | 杀猪 / 牛（`spawn` 猪 + 玩家 `attack` ×N）→ 烤肉 → 吃 | 进食 tick、饥饿 / 饱和变化 | 32 tick = 1.61 s；熟猪排 +8 饥饿 / 12.8 饱和 |
   | A5 | 夜晚三怪各 1 只：击杀 / 被击杀 | 伤害数字、击退手感（格 / 刻）、引信 tick | 僵尸 3、骷髅箭 3–4、引信 30 tick |
   | A6 | 跳 4 / 23 / 24 格；水中憋气 | HP 序列、气泡数 | 23 格剩 1 HP、23.5 致死、气泡 10 |
   | A7 | HUD 两皮肤各走 §6.1 元素 | **PO 实机**（本脚本只出两皮肤截图矩阵） | 像素级并排（iPad） |
   | A8 | 走出 / 走回区块；保存退出重进 | 加载帧数、存档字段相等 | 无闪、一致 |
   退出码：任一行"本版值"与期望不等 → 1；A7 行标 `PO`。截图矩阵：`hud_shot.tscn --skin={java_desktop,bedrock_touch} --scene={basic,inventory,crafting,furnace,pause,settings,held,day,night,underwater}` → `test-results/a7/<skin>_<scene>.png`（20 图）。
2. **`docs/mc-base/m1-signoff-checklist.md`**（≤ 150 行）：① 使用说明（设备：iPad Bedrock 正版 + 本版 Web 导出；数值以 Java 为准、手感以 Bedrock 为准；每行 PO 填两列 + 签字 / 日期 / iPad 型号 / 系统版本）；② A1–A8 表（行 = spec §9.2 八行，列 = 期望值〔spec 引用〕/ 正版 Bedrock 实测 / 本版实测 / 一致? / 备注）；③ 实机性能两项表：进场 ≤ 10 s（从点图标到 HUD 可操作，秒表 ×3 取中位）、每帧 ≤ 4 ms（F3 FPS ≥ 250 于 6 区块半径 / 或 `terrain_stats.gd` 输出；iPad 型号 / 浏览器 Safari 版本）；④ M1-16 28 种 `spawn` 目视清单（表：id / 群系可见性〔★ 平原 8 种 / 其余 M3〕/ 刺激一列 / 预期反应 / PO ✓）；⑤ M1-18 两皮肤切换步骤（设置 → 皮肤 → 切换后开物品栏 / 熔炉 / 暂停各看一次；触控 6 项：走 / 转 / 长按挖 / 点按放 / 跳跃钮 / 潜行钮 + 拖出快捷栏丢弃 + 长按 tooltip）；⑥ 签字行。
3. **`docs/mc-base/m1-report.md`**（≤ 200 行）：① 概览（M1 = 第一天生存循环 19 系统，W0–W11，12 周）；② 19 系统表：`M1-01…19` 每行 = 票号〔W1-01…W11-02〕/ 实现者 / 验收证据路径〔票文件 `## 实测记录` + `test-results/*.md` + 截图〕/ 偏差汇总〔票尾"偏差"条目摘录，≤ 3 条/系统〕/ 未决（→ M2+）；③ 门禁快照（`npm test` 末次数：用例数 / pass / skip；T1 M 179 / N 28 / D 55；T8 seam 总量；rule 键 139）；④ 性能快照（`terrain_stats` / `bench_*` 末次数字；iPad 实机 = 清单引用）；⑤ 资产体积（`packs/vanilla/` 大小、`models/` 数、首载估算 vs §5.2 ≤ 26 MB）；⑥ 已知限制与 M2 接力清单（粒子 / 音效 / 流动水 / 洞穴 / 群系 / 猫 / 繁殖 …）；⑦ PO 拍板待办（猫 M3、`spawn_table_extra` 儿童化权重、Bedrock 贴图提供）。
4. **W8-04 补核**：`test-results/hostile_compare.md` 不存在或票尾 `## 实测记录` 为空 → 本票 `DESK(hostile_compare.gd)` 跑一次补表（工具若不存在则按 W8-04 契约 1 补写——**记"代 W8-04 补"**，不改敌对行为）；`engine-api-v0.1.md` §9 v0.1.7 行核验（缺则 W11-01 已补）。
5. **变更记录**：`engine-api-v0.1.md` §9 若 W11-01 已加 v0.1.8 行则本票不动；`spec-v0.1.md` §13 变更记录 +1 行（"M1 收口：W9–11 票尾链接 + m1-report"）。

## 验收
1. `DESK(day_one_compare.gd -- --out test-results/a1_a8_compare.md)` → 退出码 0；表 8 行：A1 原木 3 s ±0.1 / 木镐链通；A2 10 块 ≈ 7.5 s ±0.5；A3 200 tick ±0；A4 32 tick ±0、饥饿 10 → 18、饱和 ≈ 12.8；A5 僵尸 3 / 箭 ∈ [3,4] / 引信 30 ±1 / 击退 0.4 格/刻；A6 4 格 0 伤 / 23 格剩 1 / 23.5 致死 / 气泡 10；A8 走出 17 格无闪（`chunk_ready` 计数）+ 存档 round-trip 字段相等（复用 `test_save` 断言函数）；A7 行 `PO`。
2. `test-results/a7/*.png` 20 图存在 + read_image 抽检 4 图（两皮肤 basic + inventory）。
3. `m1-signoff-checklist.md`：A1–A8 表 8 行每行有期望值列（引 spec §9.2 / 表编号）+ 空两列 + 签字行；实机性能表 2 行；28 种表 28 行（★ 标记 8 种：牛 / 猪 / 羊 / 鸡 / 兔 / 马 / 驴 / 蜜蜂——spec §7.1 ★）；触控检查项 ≥ 8 条。
4. `m1-report.md`：19 行系统表每行有票号与 ≥ 1 个证据路径（文件存在：`Test-Path`）；门禁 / 性能 / 体积快照有数字；M2 接力清单 ≥ 10 项。
5. 全量 `npm test` **连续两次全绿**（M1 末门禁；T1 M 179 / N 28 / D 55；T4 全量；T8 ≤ 基线）；`spec-v0.1.md` §13 +1 行。
6. 票尾 `## 实测记录`：A1–A8 本版值表、两次 `npm test` 数字、W8-04 补核结论、文档三件路径、偏差、未决。

## 不要做
- 不做 PO 手玩（清单交付 PO；A7 实机数字留空由 PO 填）；不做 iPad 实机导出 / 部署（`export-web.ps1` 跑一次只验体积，不装到 iPad）。
- 不改引擎 / 包行为（比对不等 → 定位票号 → 回票修 → 重跑；本票只加测试 / 工具 / 文档）。
- 不做 A1–A8 之外的 §9.1 行（光照 / 掉落分布 / 存档已在各周票机械比对；本票只引路径）；不做 M2 规划正文（只在报告"接力清单"列项）。
- 不跑两个 Godot 实例；不改数据凑绿。

## 提示
- 夹具抽取：`test_day_one_loop.gd` 的 `_find_block / _face / _press / _hold / _ticks / _take_result` 若为成员函数则**复制到 `tests/unit/helpers/day_one.gd`（static）**，`day_one_compare.gd` 与 `test_day_one_loop.gd` 共用——改 `test_day_one_loop.gd` 只许"引用 helper"不改断言（12/12 仍绿）。
- 杀猪 A4：`Mc.entities.spawn(&"minecraft:pig", pos)` + 玩家 `_face` + 按住 `mc_attack` 直至 `entity_died` → `mc:item` 猪排拾取 → 放熔炉（W10-01 后走真实屏）→ 200 tick → 吃（W6-01 口径）。
- 跳 23 格：`teleport` 到 y+23 平台（`edit` 造柱）→ 松手落地 → `health`；23.5 用 y+23.5（半格平台 = 上方放楼梯?——W6-02 / `test_player_physics` 已有 `fall` 用例，复用其夹具）。
- 报告证据路径用相对仓库根（`godot/test-results/...`）；`Test-Path` 逐个核存在后再写。
- 体积快照：`Get-ChildItem -Recurse godot/packs/vanilla | Measure-Object Length -Sum`（MB，1 位小数）；首载估算 = `models/*.json` + `textures/entity` 合计（导出 Web 后以 `build/web/*.pck` 实测为准，若 `export-web.ps1` 可跑则记）。
- 命令缩写见计划 §2；日志 write 直写；提交消息避免 `~` `#` em-dash。

## 实测记录
（实现者填：A1–A8 本版值表、两次 npm test 数字、W8-04 补核、20 图路径、三文档路径、体积、偏差、未决，≤ 15 行）
