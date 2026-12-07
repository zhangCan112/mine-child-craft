# M1.5 遗留清还计划
> 日期 2026-12-07 · 作者 架构师（5.4）· 实现者 glm-5.3-flash（棘手项 R1-01 / R1-03 lead 派 5.4）· 基线 commit `36cf58d5`（M1 收口）· 依据：m1-w7-plan §3 R1 · m1-w9-plan R8 · W7-01 / W7-03 / W11-01 票尾 · m1-w5-plan §4 · API v0.1.8 §6 T8
> 规模：6 票（1.0 + 1.5 + 1.5 + 1.0 + 1.5 + 0.5 = 7.0 d）· 对应遗留：m1-report「Molang 保真 / GUT 顺序依赖 / gdtoolkit / T8 别名盲区」四项

## 0 依赖图
```
① Molang   R1-01 ──► R1-02            （纯 Node + 单套件 GUT；可与 ③④ 并行写）
③ gdlint   R1-05                       （纯 Node/pip；零 Godot）
④ T8 别名  R1-06                       （两处改源 + 基线；零 Godot）
② GUT 顺序 R1-03 ──► R1-04             （串行、独占 Godot 窗口最长：R1-03 全量 ≥ 4 遍、R1-04 乱序 2 遍 + 全量 2 遍）
收口顺序建议：R1-01 ∥ R1-05 ∥ R1-06（第 1 天）→ R1-02（第 2–3 天）∥ R1-03（第 2–3 天占 Godot 窗口）→ R1-04（第 4 天）→ 全量 `npm test` 连续两次全绿
```
- **Godot 窗口**（headless 全量一次 ≈ 960 s）：同一时刻只许一票跑全量；R1-02 的 GUT 只跑 `GUT_SELECT=model_bake|molang`（≤ 30 s），不占窗口。
- 写域互斥：R1-02 改 `godot/tools/parse-animation.mjs` + `internal/model_builder.gd` + `packs/vanilla/models/anim/**`；R1-06 改 `internal/spawn_engine.gd` + `public/mc_entity.gd` + `tools/t8-baseline.json`——**与 R1-02 无交集**；R1-03/04 改 `godot/tests/**` + `test/mc-engine/godot-headless.test.js` + `world_reset.gd`，若需改引擎源（共享状态在 autoload）须在票尾登记并通知 lead（可能与 R1-06 的 `spawn_engine.gd` 撞——`_spawn_rng` 复位归 R1-03，`_defs` 别名归 R1-06，同文件**串行**：R1-06 先合）。

## 1 关键契约决定

### 1.1 Molang 子集边界与采样精度（R1-01 / R1-02）
- **子集由普查定**（2026-12-07 对 `.cache/bedrock-samples/resource_pack/animations/{zombie,creeper,humanoid}.animation.json` 实测：**33 条动画 / 129 条表达式**——R1-01 实测修正，初查估 47 / 118；逐项计数见 [facts/molang-census.md](facts/molang-census.md) §2/§4）：`math.sin` 28 · `variable.swim_amount` 18 · `variable.attack_time` 26 · `math.cos` 17 · `query.life_time` 23 · `variable.swelling_scale1` 12 · `variable.tcos0` 4 · `math.lerp` 17 · `query.target_x_rotation` 14 · `math.clamp` 12 · `query.target_y_rotation` 14 · `math.mod` 4 · `math.sqrt` 3 · `math.pow` 1 · 逻辑 `||` 2 · 比较 0 · 三元 8 · `this` 82（lerp 首参 / 减项）。`pre_animation` **在 `entity/*.entity.json`**（非动画文件），零 `;`/`return`/循环。
- **R1-01 实测出入（2026-12-07，已按实测落地）**：① 实现路径 `godot/tools/molang/{lexer,parser,evaluator,inputs,sampler,census,sample-all}.mjs` + 入口垫片 `godot/tools/molang.mjs`，测试 `godot/tools/test/molang.test.mjs`（20 用例 ≈ 130 断言，已入 `test:fast`）；② 非 `anim_time/life_time/modified_distance_moved` 的 query 须经 `anim-inputs.json` 登记为 `query.<q>` 才可读，否则 `Unsupported`（`target_x/y_rotation` = 0 平视、`is_baby/is_sneaking` 按动画覆盖）；③ `??` 空合并（humanoid.riding.body 1 处）不做；④ `swelling_scale1/2` 取 pre_animation 公式 swell_amount=1 ⇒ **1.4 / 1.1**（原示例 1.5 为估值）；⑤ 采样 `this`：关键帧轨 = 同轨前一关键帧（首键 0），连续表达式轨 = 绑定姿态 0；⑥ skipped 实测 1/64 = **1.6%**。
- **做**（求值器 `godot/tools/molang.mjs`，**离线 Node 工具**，不进 `mc_engine`——引擎运行时只读采样帧，零 Molang 解释，T1/T8 预算不动）：
  - 字面量（含负号 / 小数）、`+ - * / %`、括号、一元 `-`、`^`（幂）；
  - 变量读 `variable.x` / `v.x`，查询 `query.q` / `q.q`，`context.q` 只做 `context.is_first_person`（常量 false）；
  - 函数：`math.sin cos tan asin acos atan atan2 abs ceil floor round sqrt pow exp mod lerp clamp min max pi(deg→rad 按值) `——**三角函数入参为度**（bedrock 口径，实测 `math.sin(variable.attack_time * 180.0) * 57.3`）；
  - 比较 `> < >= <= == !=`、逻辑 `&& ||`（短接）、三元 `? :`；`this` = 同轨道前一关键帧求值结果（首帧 = 绑定姿态 0）；
  - 变量赋值 `variable.x = expr;` 仅支持**表达式末尾单赋值**；未赋值变量读 **0**（bedrock 缺省）。
- **不做（清单，写进 BAKE_MANIFEST `molang.unsupported[]`）**：`pre_animation` 脚本块（creeper `swelling_scale1` 的来源——用**输入表**代替）、`loop`/`foreach`/`return`/多语句、`math.die_roll`/`math.random`/`math.hash`、`q.property`/`q.block_state`/`q.get_root_locator_offset`、`q.get_actor` 等实体查询、`context` 除首人称外全部、字符串 / 结构体、数组下标。
- **输入表（外部变量绑定）**：来自 animation_controller / 脚本的变量按动画名给**固定值**写入 `godot/tools/anim-inputs.json`（例：`swimming.swim_amount = 1`、`swelling.swelling_scale1 = 1.5`、`move.tcos0 = 0`），文件头注明来源；未登记输入 = 0 并计入 `skipped_molang`（仍是「不猜值」）。
- **采样精度**：20 Hz（沿用 W7-01），Molang 关键帧按 bedrock 线性插值**时间戳**（含 `"0.5"` 字符串）→ 每帧 `t = k/20` 求 `query.anim_time = t`、`query.life_time = t`（loop 内周期化：`t mod animation_length`，无 `animation_length` ⇒ 1.0 s 周期，bedrock 缺省）；四舍五入 1e-4。
- **skipped 口径**：`skipped_molang / 全部含表达式轨道 ≤ 30%`（基线 56/69 ≈ 81%）。

### 1.2 GUT 隔离纪律与分桶权重表（R1-03 / R1-04）
- **根因方法学**（每处必走，缺一不得写「已修」）：① 最小复现 = 两套件同进程单独跑（`GUT_SELECT=a.b`）确认红；② 找共享状态（候选清单：def 缓存 `Mc.entities._defs` / `_spawn_rng` 种子与状态 / `McHooks` rule 赢家 / `Settings.skin` 与 `user://mc/settings.cfg` / 存档槽 `user://mc/slot*` / GUT 同进程 autoload 的 `static` 变量 / `InputMap` 动作 / `ProjectSettings` 帧预算）；③ 隔离落 `world_reset.gd` 或套件 `after_each`；④ 反证 = 两套件**正反两序**都绿。
- **隔离纪律**：套件 `before_each` 自带全部夹具（登记 def / 包 / rule），不依赖「别的套件先注册」；`world_reset.reset()` 只清场不断言；修的是**测试侧**为主，引擎侧共享状态须复位为**纯函数**（无行为变化）。
- **分桶权重表**（R1-04 落 `godot-headless.test.js` 的 `BASELINE_SEC`，来源 = R1-03 实测 junit suite time，须全量覆盖 **70 套件**，缺省 1 保留）：目标 = 4 worker 最长 ≤ 480 s 且全量墙钟 ≤ 480 s；`SHARED_USER_DIR` 不动（存档 / 设置槽并行互踩是真实约束）。
- **乱序门禁**：`test:gut:shuffle`（Node 包装内 `GUT_SHUFFLE=1` → 脚本列表与套件内用例随机种子打乱跑两遍，种子打印）；两遍全绿才许提交重分桶。

### 1.3 gdlint 规则集（R1-05）
- 安装：`pip install gdtoolkit==4.*`（含 4.x 的 GDScript 4 语法）；网络受限 → 备选 ① 固定 wheel 入 `tools/wheels/`（gitignore 外，体积 ≤ 5 MB）② vendored `godot/.gdlint/` 不做（gdtoolkit 依赖 lark，不可 vendor）。**本票不运行 Godot**，只装 lint。
- 配置 `godot/.gdlintconfig`（gdlint 读 `.gdlintconfig`，`disable` 列表）：与现有口径一致——`class-definitions-order` 保留、`function-definitions-order` 保留、**禁用** `max-return-statements`/`max-returns`（GUT 断言多分支合法）、`tab-characters`/`indentation` 按 gdtoolkit 默认（tab）；`addons/` 通过 `gdlint` 的 `ignore` 路径排除（配置文件 `ignore: ["addons/"]`，gdtoolkit ≥ 4 支持）。
- 命名口径：文件 snake_case、常量 `UPPER_SNAKE`、`_private` 下划线——与 T1 / 模块头门禁一致；冲突时**规则让位于现有门禁**（登记偏差）。
- 接入：`gdlint.test.js` 缺 gdlint 仍 skip（本地），但 **`test:ci`/CI 下 `GDLINT_REQUIRED=1` ⇒ skip 变红**；`test:fast` 包含 gdlint（在 PATH 时）。
- 清零：首次全量命中数写票尾；按目录分批（mc_engine/public → internal → packs → app → tests/tools），**只改格式不改语义**（禁动 `_DEFAULTS` 数值、禁重命名）；每批 `npm run test:fast` 绿。

### 1.4 T8 白名单口径（R1-06）
- 4 处别名式（实测 `ALIAS_RE` 扫引擎树，2026-12-07）：`internal/spawn_engine.gd:134,135`（`ents._defs`，`ents := Mc.entities`）· `public/mc_entity.gd:848,857`（`ents._visual_cache`）。
- 口径：**引擎树内部别名缝 = 改掉优先**（`spawn_engine` 改调 `Mc.entities.get_def(id)` 公开查询——若 API 无此成员，改为直接 `Mc.entities._defs` 命中 `SEAM_RE` 走 `counts` 棘轮 = 同样红 ⇒ 须新增公开成员，M 179 → 180 需 lead 批）；`mc_entity.gd` 两处同文件内 `_visual_cache` 本就属于 `McEntities` 类——`mc_entity.gd` 是 `McEntity`，跨类访问 ⇒ 同上处理或登记。
- **白名单新格式 v3**：`alias_seams: { "<file>": { hits, members, reason } }` 只许登记上述 2 文件 4 处；总数只减不增；引擎树其余 + packs 别名式**零容忍不变**。
- 基线同步：`tools/t8-baseline.json` `format: 3` + `regex.alias` 同源断言；红自证 +1（引擎树别名未登记）。

## 2 工单清单
| 票 | 标题 | 派 | 预估 | Godot | 写域 | 验收摘要 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [R1-01](tickets/R1-01-molang-census-evaluator.md) | Molang 语法普查 + 子集求值器 | **5.4** | 1.0 d | 无 | `godot/tools/molang.mjs` + `test/mc-engine/molang.test.js` | 普查表入 `docs/mc-base/facts/molang-census.md`；求值器 Node 单测 ≥ 30 例（含不支持语法红例）；118 条表达式逐条求值无 NaN |
| [R1-02](tickets/R1-02-anim-sample-pose-lock.md) | 动画离线采样接线 + 姿势比对锁 + skipped ≤30% | flash | 1.5 d | 单套件 | `parse-animation.mjs` · `anim-inputs.json` · `internal/model_builder.gd` · `packs/vanilla/models/{anim,BAKE_MANIFEST}` | skipped ≤ 30%；`GUT(unit/test_model_bake.gd)` 姿势锁 ≥ 6 例；`walk` 有真实轨道时 `apply_swing` 自动不启用 |
| [R1-03](tickets/R1-03-gut-order-root-cause.md) | GUT 顺序依赖 8 处根因与隔离 | **5.4** | 1.5 d | **全量 ≥ 4 遍** | `godot/tests/**` · `helpers/world_reset.gd` · 引擎共享状态复位（登记） | 8 处各有根因行；按实测重分桶后全量绿 1 遍；正反两序绿 |
| [R1-04](tickets/R1-04-rebucket-shuffle-gate.md) | 重分桶 + 权重表 + 乱序门禁 | flash | 1.0 d | 全量 4 遍 | `godot-headless.test.js` · `package.json` | 70 套件权重齐；4 worker ≤ 480 s；shuffle 两遍全绿 |
| [R1-05](tickets/R1-05-gdlint-install-zero.md) | gdlint 落地 + 命中清零 | flash | 1.5 d | 无 | `godot/.gdlintconfig` · `gdlint.test.js` · `package.json` · 全部 `.gd` 格式 | `gdlint` 五目录 exit 0；CI 缺 lint = 红；首次命中数 + 分批表 |
| [R1-06](tickets/R1-06-t8-alias-seams.md) | T8 别名式 seam 4 处 | flash | 0.5 d | 无 | `spawn_engine.gd` · `mc_entity.gd` · `t8-baseline.json` · `t8-internal-seam.test.js` | 引擎树别名 4 处 = 0 或登记 v3；packs 零容忍不变；红自证 +1 |

## 3 风险
| # | 风险 | 信号 | 缓解 |
| --- | --- | --- | --- |
| A | Molang 输入表（swim_amount / swelling_scale1）取固定值 ≠ 运行时真实值 | 姿势「像」但引信缩放不随 fuse 变 | M1.5 只保**关键帧姿势保真**；运行时变量驱动留 W9 Molang 评估（m1-w7-plan R1 原口径），`anim-inputs.json` 预留多档（0 / 0.5 / 1）供插值 |
| B | R1-03 根因在引擎 autoload `static`，改源碰 R1-06 同文件 | 两票 diff 撞 `spawn_engine.gd` | R1-06 先合（0.5 d），R1-03 后开；R1-03 改引擎须票尾登记 + lead 知会 |
| C | 重分桶后 worker 0（存档组）仍 ≥ 480 s | `test_spawning` 604 s 落存档组 | `test_spawning` 不动 `user://` 则移出 `SHARED_USER_DIR`（R1-03 核实并记录）；否则目标放宽到 600 s 并记偏差 |
| D | gdlint 规则与现有代码风格冲突大，清零改动面失控 | 首次命中 > 500 | 分批 + 只改格式；> 500 时禁用争议规则并登记，不硬改 |
| E | pip 网络受限 | `pip install` 超时 | 固定 wheel 路线；仍失败 ⇒ 票尾记「未实装」+ `GDLINT_REQUIRED` 门禁保留，CI 上由有网机器执行 |
| F | T8 改别名需新增公开成员（M 179 → 180） | `api_registry.json` 预算 | lead 批准后才加；否则登记 v3 白名单带理由「同类内访问，公开化收益低」 |

## 4 纪律
1. **一次一个工具调用；read ≤ 180 行；不运行 Godot（架构阶段）**；实现期 Godot 全量只许占窗口的票跑。
2. 每票五节（目标 / 契约 / 验收 / 不要做 / 提示）+ `## 实测记录`（≤ 15 行，实现者填：commit、实测数、偏差）。
3. 不改语义：Molang 只改离线工具 + 产物；gdlint 只改格式；GUT 隔离只清场；T8 只动 4 处别名。
4. 门禁基线只减不增：T1 M 179（R1-06 例外须批）、T8 48 / 37、T3 零包、模块头六要素。
5. 提交前：`npm run test:fast` 绿（含 gdlint 若在 PATH）；R1-02 / R1-03 / R1-04 另跑 `test:engine` 连续两次全绿；票尾先写实测再提交。
6. 不猜值：Molang 未支持语法 / 未登记输入 ⇒ 跳过 + 计数 + 清单，不填 0 冒充。
7. 新约定（gdlint 配置、`GUT_SHUFFLE`、`alias_seams` v3）回写 `engine-api-v0.1.md` §6（v0.1.9 行，R1-04 收口时一次同步）。
