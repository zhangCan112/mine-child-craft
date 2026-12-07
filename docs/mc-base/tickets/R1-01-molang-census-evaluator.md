# R1-01 Molang 语法普查 + 子集求值器
> 依赖：无 · 预估 1.0 d · **棘手项（lead 派 5.4：递归下降解析 / 度制三角 / this 前值语义）** · 上游：m1-5-plan §1.1 · m1-w7-plan §3 R1 · W7-01 契约 4 · 对应验收 ①
> 写域：`godot/tools/molang.mjs` · `test/mc-engine/molang.test.js` · `docs/mc-base/facts/molang-census.md`

## 目标
把 bedrock-samples 动画里实际出现的 Molang 语法做**词法普查**定子集，写出离线子集求值器（纯 Node，`import` 可用，不进 `mc_engine`），供 R1-02 的采样器调用。求值器不猜值：子集外语法抛错（调用方计 skipped）。

## 契约
1. **普查**（`facts/molang-census.md`）：扫 `.cache/bedrock-samples/resource_pack/animations/*.animation.json`（先剥 `/* */` 与 `//` 注释再 `JSON.parse`；解析失败文件列表记录）；按 `{query|variable|context}.name`、`math.<fn>`、运算符（`^ %`、比较、逻辑、三元、`;`、`=`、`this`）计数，分「14 敌对 + 人形」与「全部」两列；给出**做 / 不做清单**（与 m1-5-plan §1.1 一致，出入处以本票实测为准并回写计划）。
2. **求值器** `godot/tools/molang.mjs`（文件头 `/* ==== 五要素 ==== */`，JS 版）：
   - `export function evaluate(expr: string, env: Env): number`；`Env = { time: number, length: number|null, vars: Record<string, number>, inputs: Record<string, number>, prev: number|undefined }`。
   - 语法（递归下降，优先级低→高）：赋值 `variable.x = E`（仅整表达式末尾）→ 三元 `? :` → `||` → `&&` → `== !=` → `< > <= >=` → `+ -` → `* / %` → 一元 `-` → `^`（右结合）→ 原子（数字 / 括号 / 变量 / 查询 / 函数调用 / `this`）。
   - 名字解析：`variable.x | v.x` → `env.vars[x] ?? env.inputs[x] ?? 0`；`query.q | q.q` → `anim_time`、`life_time` = `env.time`，`modified_distance_moved` = `env.inputs.__dist ?? 0`；其余 query 抛 `Unsupported`；`context.*` 仅 `is_first_person` = 0。
   - 函数（三角入参**度**）：`sin cos tan asin acos atan atan2 abs ceil floor round sqrt pow exp mod lerp clamp min max`，`math.pi` 常量；反三角输出**度**。
   - `this` = `env.prev`；`undefined` ⇒ 0。
   - 精度：结果四舍五入 1e-4；`NaN/Infinity` 原样返回（调用方判 skipped）。
3. **不进引擎**：`mc_engine/**` 零改动；T1 / T3 / T8 基线不动；`tools/` 不在 T2 扫描域（核对 `t2-patterns.json`）。

## 验收
1. `node --test test/mc-engine/molang.test.js`：≥ 30 例绿——字面量 / 负号 / `^` / 度制 `math.sin(180)=0` / `math.cos(0)=1` / `atan2` / `lerp` / `clamp` / 三元 / 逻辑短接 / 变量赋值 / 未赋值变量 = 0 / 输入表 / `this` 首帧 0 / 不支持语法（`pre_animation`、`math.random`、`loop`、`q.property`、多语句）各红。
2. **118 条表达式回放**：对普查的三文件（zombie / creeper / humanoid）每条表达式用 `env = {time: 0, vars: {}, inputs: {swim_amount:1, attack_time:0, tcos0:0, swelling_scale1:1.5}}` 求值，输出「成功 N / Unsupported M（清单）/ NaN K」入 `facts/molang-census.md`；K 必须 = 0（NaN = 求值器缺陷）。
3. `npm run test:fast` 不红（新测试文件加进 `package.json` 的 `test:fast` 列表）。
4. 票尾 `## 实测记录`：commit、普查计数表摘要、118 回放结果、与计划 §1.1 的出入。

## 不要做
- 不做 `pre_animation` / 循环 / `return` / 多语句 / 随机函数 / 结构体 / 字符串 / 数组。
- 不接 `parse-animation.mjs`（R1-02）；不改 `packs/**` 产物。
- 不在 Godot 里求值（运行时零解释，iPad 预算不动）。
- 不加 class_name / 不动 `addons/`。

## 提示
- 剥注释：`src.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'')`（bedrock 文件含行注释，直接 `JSON.parse` 必失败——本票实测 `parse fail` 于 line 122）。
- 数字可写 `180.0` / `.5` / `1e-3`；标识符大小写敏感；`math.lerp(this, a, b)` 的 `this` 必须在**同一关键帧**求值前由调用方给 `prev`。
- 测试夹具文件名 `molang.test.js` 走 node:test；红例用 `assert.throws(..., /Unsupported/)`。
- 预估拆分：普查 0.3 d · 求值器 0.5 d · 回放 + 文档 0.2 d。

## 实测记录
- 基线 commit `36cf58d5`（未提交，工作树）；bedrock-samples `15701fa`；Node v24.13；本票零 Godot。
- **路径出入**（lead 指令为准）：实现拆为 `godot/tools/molang/{lexer,parser,evaluator,inputs,sampler,census,sample-all}.mjs` + `anim-inputs.json`；票面 `godot/tools/molang.mjs` 保留为同源 re-export 垫片；测试落 `godot/tools/test/molang.test.mjs`（沿 `parse_geo.test.mjs` 先例，root 为 CJS 无 `"type"`）并加入 `package.json` `test:fast`；`test/mc-engine/molang.test.js` 未建。`mc_engine/**` 零改动；`tools/` 不在 `t2-patterns.json` 扫描域（已核）。
- **验收 1** `node --test godot/tools/test/molang.test.mjs` → **tests 20 / pass 20 / fail 0 / skipped 0**（字面量 · `^` 右结合 `-2^2=-4` · `math.sin(180)=0` `math.cos(0)=1` · `atan2(1,1)=45` · lerp/clamp · 三元嵌套 · 短接 · 赋值仅末尾 · 缺省 0 · 输入表 · `this` 首帧 0 · 27 条红例 `pre_animation/loop/return/多语句/math.random/lerprotate/q.property/??/结构体/字符串/!` · 采样器 7 例）。
- **验收 2 普查**：三文件实测 **33 动画 / 129 条表达式**（初查 47 / 118 为估值，已回写 plan §1.1）；敌对 9 文件 + 人形 50 动画 / 212 条；全部 142 文件 / 536 动画 / 2338 条；解析失败 1（`bee.animation.json` 原文非法 JSON）。`pre_animation` 在 `entity/*.entity.json` 而非动画文件（creeper/zombie/player 已核）。
- **回放**：票面 env 成功 99 / Unsupported 30（`target_x_rotation` 14 · `target_y_rotation` 14 · `is_baby` 1 · `??` 1）/ **NaN 0** ✅；输入表 env 成功 128 / Unsupported 1（`??`）/ NaN 0。
- **采样器** `node godot/tools/molang/sample-all.mjs`：动画 33 全量执行通 · 含表达式轨道 64 · skipped 1 → **1.6% ≤ 30%** ✅（唯一 skipped：`humanoid.riding.body` `variable.riding_y_offset ?? 0.0`）；输出 `godot/.cache/molang-samples/{zombie,creeper,humanoid}.json`。
- **验收 3** `npm run test:fast` → tests 62 / pass 62 / fail 0。
- **与 plan §1.1 出入**：query 需输入表登记 `query.<q>` 才可读；`swelling_scale1/2` = 1.4 / 1.1（公式，示例 1.5 为估值）；连续表达式轨 `this` = 绑定姿态 0；`??` 不做。详见 `facts/molang-census.md` §3。
