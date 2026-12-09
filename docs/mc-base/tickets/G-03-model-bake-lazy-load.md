# G-03 实体模型懒加载卡顿：先实测，再构建期烘焙（Godot 规范审查 · 第三批）
> 依赖：G-01、G-02 已合入 · 预估 1–1.5 d · 实现者 data-bake-a（glm-5.3-flash；二进制资源格式 / ResourceSaver 卡点超过 3 轮即报 lead 升 5.4）· 上游：PO「同意先做实体首次出现卡顿 + 湖面区块边界黑线」· 审查记录：`docs/godot-reset/godot-conventions-audit.md`

## 背景事实（lead 已读源码确认，2026-12-09）
- `godot/mc_engine/internal/model_builder.gd`：`load_json(path)` = `FileAccess.get_file_as_string` + `JSON.parse_string`；`build(id, geo, anim, texture)` 现场建 bone `Node3D` + 每 cube 一个 surface 的 `ArrayMesh` + `AnimationPlayer` 采样轨道。调用方 `mc_entity.gd`「懒建 + `Mc.entities` 缓存」（票 W7-03 契约 2）。
- 数据体量：`packs/vanilla/models/anim/axolotl.json` 888 KB、`armadillo.json` 324 KB、`player.json` 280 KB、`rabbit.json` 169 KB、`fox.json` 132 KB；`models/*.tscn` 44 个、`models/**.tres` 约 44 个（geo 在 .tres？——实现者先确认 geo / anim 各自的来源与格式）。
- 导出包里这些 JSON 原样随包（`index.pck` 3.96 MB，其中 `packs/vanilla/models/anim/` 合计约 1.5 MB 以上）。
- 目标设备包含 iPad Web（wasm 单线程，比桌面慢 2–4 倍）。「主要保证走近之后不卡」（A-02-补）。

## 第一阶段：实测（必须先做，结论决定第二阶段做不做、怎么做）
写一个只读探针（放 `godot/tools/`，命名 `model_load_probe.gd` + `.tscn`，照 `look_probe.gd` / `model_shot.gd` 的头注释风格；跑完把产物写 `godot/test-results/g03/`）：
1. 载 vanilla 包后，对**全部**实体模型逐个测：`load_json(geo)` + `load_json(anim)` 耗时、`ModelBuilder.build(...)` 耗时、三者合计；输出表（id / geo KB / anim KB / parse ms / build ms / total ms）+ 最大值 / 中位数 / 总和。每个模型测 3 次取中位（首次冷读与后两次分开记）。
2. 同一探针测「包加载」总耗时拆分：`Mc.packs.load("res://packs/vanilla")` 的墙钟，以及其中 JSON 解析大致占比（按文件大小加权估算即可，写明是估算）。
3. 把数字换算成 iPad 口径的估计区间（×2–4，注明是推算非实测）。
4. **判定线（lead 定）**：单模型「解析 + 建模」合计 > 8 ms 即视为会造成可见卡顿，必须进第二阶段；包加载 > 300 ms（桌面）须给出优化方案。把实测表与判定 `send_message` 报 lead 后**停下等裁决**，不要自行进第二阶段。

## 第一阶段实测结论与 lead 裁决（2026-12-09）
实测（`godot/test-results/g03/model_load{,_desktop}.{json,md}`，探针 `godot/tools/model_load_probe.{gd,tscn}`）：
- 44 个模型 warm「解析 + 建模」合计 64.3 ms（桌面），**中位 0.99 ms**；超 8 ms 的只有 axolotl 9.60；player 5.63、armadillo 4.43、fox 2.90、rabbit 2.47、frog 2.37。iPad 口径（×2–4，推算）：axolotl 19–38、player 11–23、armadillo 9–18，其余 ≤ 12。
- 卡顿风险集中在 6 个 anim JSON > 100 KB 的模型；首次生成即现场解析。
- 包加载 289–300 ms：实现者估的「7.4 MB 其它数据 JSON 被解析」**不成立**——那是 `packs/vanilla/raw/`（7.85 MB / 8961 文件，有 `.gdignore`，`McPacks` 的 data glob 不读它）。真实被解析的包数据约 2.6 MB（models 2.2 MB 为主），解析约几十毫秒；300 ms 的大头不在 JSON。⇒ **包加载不立项**。

**裁决：不做二进制烘焙，改做「进场期模型预热」**——全部模型加起来才 64 ms，问题只是「第一次刷出时才建」。趁加载页还在，把已登记实体的模型分帧建好并写入现有缓存，首次生成零开销。理由：改动小、不引入新资源格式、TrialPack / 第三方包自动受益、无一致性风险（建模代码不变）。原第二阶段的烘焙方案作废，改写为下文「第二阶段（修订）」。

## 第二阶段（修订）：进场期模型预热
1. `Mc.entities` 新增内部方法 `_prewarm_models()`（下划线，不增公开成员）：遍历已登记实体 def 中带模型场景的条目，按 id 排序（确定性），逐个走与首次生成**同一条**建模范径填充现有视觉缓存（不另写一套构建逻辑；复用 `mc_entity.gd` 懒建处调用的那个函数）。
2. 触发点：`McGame._do_start` 在出生内圈就绪之后、`_spawn_player()` 之前——把每个模型的预热作为一个调度器任务推入（loading 档预算，一模型一任务，保证单帧不超预算；axolotl 桌面 9.6 ms < 12 ms 预算，iPad 更长的单帧落在加载页期间，不可见），然后 `await` 到预热队列清空；等待有上限（复用 3600 帧量级的防挂上限，超时告警放行，不阻塞进场）。玩家模型由此在生成玩家之前就绪。
3. 进场时长影响：给出实测（perf_probe 桌面缺省 R=8：预热前后进场秒数；预期 +0.05–0.1 s 量级）。若实测增加 > 0.5 s，改为只预热 total > 1.5 ms 的模型（名单由探针数据决定并写进注释）。
4. 卸包 / 世界结束：预热填充的缓存走既有缓存生命周期（确认卸包回滚会清掉，不泄漏）。
5. 测试 `tests/unit/test_model_prewarm.gd`（新建）：① `start_world` 返回后，所有带模型的已登记实体 id 都在视觉缓存里；② 首次 `Mc.entities.spawn` 某实体不触发建模（探针计数：替换 / 包裹建模入口或比对缓存命中标记——选不改引擎行为的方式）；③ 预热任务的推入数量 = 带模型的 def 数；④ TrialPack / 无模型 def 不报错。
6. 文档：`decisions-log.md` 追加 **A-11**（懒建 → 进场期预热；实测数字；为何不做二进制烘焙）。`model_load_probe` 保留为工具（头注释写明用途与用法）。

## 第二阶段（原方案，已作废，保留备查）
（以下为构建期烘焙方案原文；仅在日后出现「预热也覆盖不了」的场景——例如运行期动态装包后立刻刷出、且单模型 > 8 ms——时再评估。）
目标：运行时零 JSON 解析、零建模；首次生成某实体只做 `load()` + 实例化。
1. **烘焙脚本**（纯 Node，放 `godot/tools/`；命名与既有 `bake-entity-models.mjs` 的关系先查清——若它已经是「geo/anim → 精简 JSON」的烘焙器，则在其后追加一步，而不是另起炉灶）产出 Godot 二进制资源。候选格式（按优先序，取第一个 Godot 4.7.2 gl_compatibility / Web 可用的）：
   - (a) `PackedScene`（`.tscn` → 导出时转 `.scn`）：bone 节点 + `ArrayMesh` + `AnimationLibrary` 全部离线建好，运行时 `load().instantiate()`。头注释里 W7-03 的「禁止事项：不烘 .tscn」是当时懒建方案的理由（M1 图快），本票经 lead 授权解除，改为烘焙。烘焙需要在 Godot 里跑（Node 建不了 ArrayMesh）⇒ 用 `godot --headless --path godot res://tools/model_bake.tscn`（Godot 脚本做烘焙，Node 只做编排与校验）。
   - (b) 若 (a) 在 Web 导出 / 4.7.2 下有问题：`.tres`/`.res` 的自定义 `Resource`（`class_name McModelBake extends Resource`：`mesh: ArrayMesh`、`anim: AnimationLibrary`、bones 的 `Transform3D` 数组），运行时 `load()` 后按骨骼表实例化。
   - 两条路都必须：产物进 git（二进制 `.res`）或可由脚本一键重建并在 README / 头注释写明命令；`--verify` 模式比对重建产物与在库产物一致。
2. **运行时**：`model_builder.gd` 加载路径改为「有烘焙产物 → `load()` + 实例化；无 → 现有 JSON 懒建回退」（TrialPack 与第三方包没有烘焙产物时仍可用，T4 口径）。缓存语义不变。
3. **一致性锁**：现有 `test_model_bake.gd` 的 16 例（骨骼、头部网格、走路摆动、受伤闪红、死亡动画、姿势锁……）必须对烘焙产物**原样通过**（它们断言的是运行时行为，不是建模过程）。新增 `test_model_bake_binary.gd`：① 每个烘焙产物实例化后 bone 名集合 / mesh surface 数 / 动画名与 JSON 路径一致；② 加载耗时 < 2 ms / 模型（headless 口径，给实测）；③ 无产物时回退路径可用（用一个临时假包或 TrialPack 实体验证）。
4. **HUD / 玩家模型**：`player/wide/steve.png` 与 `player.json` 280 KB 是玩家模型——玩家开局即生成，确认它在 `world_started` 之前完成加载（若烘焙后 `load()` 够快则自然满足，写明实测）。
5. 文档：`decisions-log.md` 追加 **A-11**（懒建 → 构建期烘焙的口径、格式选择理由、实测前后对比）；`docs/mc-base/facts/` 若有相关事实文件同步一句；审查记录 `godot-conventions-audit.md` 的「留到后续的项」由 lead 回填，你只报数字。

## 验收
1. 第一阶段实测表 + 判定结论（无论进不进第二阶段）。
2. 进第二阶段时：GUT `GUT_SELECT=test_model_bake,test_model_bake_binary,test_passive_e2e,test_hostile_families,test_held_item` 绿；`npm run lint:gd` 零命中；`npm run test:fast` 63/63；`bridge fixture` 不受影响（不碰 chunk_mesher）。
3. 探针重跑：单模型「加载 + 实例化」最大值与中位数写进工单，并给出 iPad 口径估计。
4. Web 导出一次：`index.pck` 大小前后对比（JSON 是否已从包里移除或缩小；若烘焙产物比 JSON 更大要如实报告并说明取舍）。

## 不要做
- 不改模型的视觉结果（骨骼变换、UV、动画采样值一律不变——以 `test_model_bake` 16 例为锁）；不做 Molang 新功能。
- 不动 `chunk_mesher.gd` / `streamer.gd` / `mesh_gen_bridge.gd`（R2-09 另有人在改）；不动 addons/；不 git 提交；不删 `.scratch` 已跟踪文件。
- **Godot 窗口按序发放**：你是第一个；跑完或卡住立即 `send_message` 报 lead 并归还。PO 的编辑器进程（pid 32308）与 PO 正在玩的游戏进程（pid 17832）**绝对不要动**；禁止 `Get-Process Godot* | Stop-Process`；同一时刻只允许一个 GUT 实例；跑完只按 pid 结束自己起的进程。
- 改文件只用 edit/write 工具（不用 shell 重定向 / Set-Content / Out-File）；LF / 无 BOM / 结尾换行；`godot/project.godot` 若被你的 Godot 进程改动，只允许出现的差异是预期内的（否则 `git checkout` 还原并报告）。
- 每次 `read` ≤ 200 行。文档禁用黑话：守门（改「质量门禁」）、装具（改「夹具」）、对拍（改「比对」）、不落（改「不回填」）、钉死（改「锁定」）、护栏（改「保护」）、转绿（改「修复通过」）、在飞、欠账、立票、拆票、断言红、代改、红因。

## 实测记录（2026-12-09，实现者 data-bake-b；Godot 4.7.2 桌面）
- **结构（lead 中途裁决改为零耦合）**：先按本票第 2 条做成「`McGame._do_start` 推调度器任务 + await」并把懒建改调 `Mc.entities._template_for`，实测推高 T8 下划线访问基线（`mc_entity.gd` 新 seam、`mc_game.gd` 13 > 11）⇒ 两文件撤回到与 HEAD 一致，改为 **`Mc.entities` 自驱**：世界开始后首个物理帧算名单，之后每物理帧建一个模型写入现有 `_visual_cache`，建完即止；不经调度器、`_do_start` 不加触发点。预热建模与懒建两处并列（注释互指）。
- **GUT** `GUT_SELECT=test_model_prewarm,test_model_bake,test_held_item,test_passive_e2e,test_world_env`：5 套件 **57 例 0 失败**（4 / 16 / 2 / 28 / 7）。新套件 `test_model_prewarm` 4 例：缓存全填 / 首次 spawn 模板同一实例 / 每物理帧 ≤ 1（零包世界 + 3 个内存占位 def；vanilla 世界里刷怪引擎会同帧懒建刷出的实体，不能作此测）/ 零包 + 非占位场景不报错。
- **提示（写给出票人）**：GUT 对**加载失败**的选中脚本静默丢弃，包装器 `-gselect` 路径不红 ⇒ 首轮 5 套件「通过」实为 4 套件（新文件有解析错误）。每次核对 junit 里的套件数与用例数；包装器缺陷 lead 已另立项。
- `npm run lint:gd` Success；`npm run test:fast` **64/64**（T8 seam 48 = 基线）。
- **进场时长（perf_probe 桌面 R=8 缺省、seed 1、`--slot=-1` 新世界）**：改前基线 `perf_probe_stand_g02.json` 2.52 s / 153 帧；本次两次 2.60 s / 163 帧、2.61 s / 164 帧（`perf_probe_stand_g03.json`）。差异 +0.08–0.09 s（约 3%），与基线两次运行间的抖动同量级，且**其中预热成本为零**，原因见下条。原始文件：`godot/test-results/perf_probe_stand_g03.json`。
- **重要发现（lead 已核实，不在本票修）**：`packs/vanilla/manifest.json` 的 `data` 无 `entities` glob ⇒ vanilla 的 47 个实体 def **从不随包登记**，真机 `Mc.entities._defs` 只有内置 mc:item / mc:xp_orb。后果：真机当前没有任何原版生物可刷、`_prewarm_model_ids()` 为空、**预热在真机上空转、进场零影响**。预热机制就绪并有 4 例证明；清单修复与夹具影响由 R2-10 实现者统一处理，补上登记后预热自动生效。
- **player 死数据去除（lead 裁决）**：`models/anim/player.json`（280 KB）无任何运行期消费者（实体 def 零引用、`mc_engine` 零命中；`McPlayer` 不走 ModelBuilder）。处理：`bake-entity-models.mjs` 加排除名单 `EXCLUDE`（含 `player`，注释写明缘由与恢复办法；缺省 `--ids` 去掉 player、`GEO_ALIAS.player` 摘除、显式给 player 退出码 2、烘时从清单摘陈旧记录）；删 `models/player.tscn`、`models/geo/player.json`、`models/anim/player.json`；`steve.png` 保留（仍是贴图回退候选）；`model_shot.gd` 缺省 ids 去掉 player。`BAKE_MANIFEST.json` 的 `baked.player` 陈旧记录**未摘**（90 行手工块编辑未匹配，留给下一次烘时脚本自动清）。
  - 副作用：`test_model_bake::test_lock_humanoid_sneaking_arms`（R1-02 姿势锁 ⑦）的被测物是 player.json 的 `sneaking.v1.0`，现存产物中仅它有该轨道 ⇒ 删除后 2 断言失败，已改为 `pending` 并注明（文件存在则照常断言），**待 lead 决定**换被测模型还是恢复 player.json。
  - `node bake-entity-models.mjs --ids zombie,player` → 退出码 2；`--verify --ids zombie,creeper,cow,axolotl` → ok。
- **探针重跑（对齐 43）**：桌面 `model_load_desktop.{json,md}`：43 模型，warm「解析 + 建模」合计 58.3 ms、中位 1.00、最大 9.83（axolotl，唯一 > 8 ms）；headless `model_load.{json,md}`：合计 61.3 ms、中位 1.00、最大 10.59。包加载 285.8 ms（桌面）。iPad 口径（×2–4，推算）：axolotl 20–39、armadillo 9–17，其余更小。去 player 前为 44 模型 64.3 ms。
- **验收 4（Web 导出 pck 前后）未做**：二进制烘焙已作废，预热不改包内容；pck 的变化只是少了 player 三件（约 285 KB + geo），未导出实测。
