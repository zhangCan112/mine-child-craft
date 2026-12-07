# Molang 语法普查（R1-01 产出）
> 来源目录 `godot/.cache/bedrock-samples/resource_pack/animations/`（commit `15701fa`；先剥块注释与行注释再 `JSON.parse`）。扫描脚本 `godot/tools/molang/census.mjs`；基线 commit `36cf58d5`（工作树未提交）。计数口径：只看 `bones.<bone>.{rotation,position,scale}` 里的字符串值（含关键帧时间戳），`relative_to` 等结构键不算轨道；次数 = 在表达式文本里的出现次数。

## 1 架构师初查（2026-12-07，三文件 zombie / creeper / humanoid）
47 条动画 / 118 条表达式：`math.sin` 36 · `variable.swim_amount` 35 · `variable.attack_time` 30 · `math.cos` 24 · `query.life_time` 22 · `variable.swelling_scale1` 18 · `variable.tcos0` 16 · `math.lerp` 15 · `query.target_x_rotation` 13 · `math.pow` 6 · `query.target_y_rotation` 6 · `math.clamp` 3 · 逻辑 2 · 比较 2 · `this`（lerp 首参）。**零** `pre_animation`、零 `;`/`return`、零循环。
> 本票实测修正：三文件为 **33 动画 / 129 条**（zombie 3 / 23 条 · creeper 2 / 22 条 · humanoid 28 / 84 条），逐项计数见 §4；「零 pre_animation」成立——但 `pre_animation` 脚本其实在 `resource_pack/entity/*.entity.json`（见 §3），是 `swelling_scale1 / leg_rot / tcos0 / riding_y_offset` 的真实来源。

## 2 全量普查表（R1-01 实测，2026-12-07）

| 口径 | 文件 | 动画 | 含 Molang 表达式 | 解析失败 |
| --- | --- | --- | --- | --- |
| 14 敌对（9 文件）+ 人形 | zombie · drowned · skeleton · creeper · spider · enderman · witch · phantom · creaking · humanoid | 50 | 212 | 0 |
| 全部 | `animations/*.json` 142 个 `.animation.json` | 536 | 2338 | 1 |

- 解析失败：`bee.animation.json`（`Expected property name or '}' in JSON at position 5007 (line 166 column 36)`，剥注释后仍为非法 JSON——原文结构损坏，记录不计）。
- 14 敌对里 `zombie_villager / husk` 共用 zombie、`stray / bogged` 共用 skeleton 动画文件；`slime` 无独立 `.animation.json`。
- `pre_animation`：三列均 **0**（动画文件不含该键；脚本位于 entity 文件）。`;` 全部 4、赋值 `=` 全部 2、`return` 0、循环 0——均在人形/敌对之外。

| 名字 / 函数 / 运算符 | 14 敌对 + 人形 | 全部 | 做？ |
| --- | --- | --- | --- |
| `query.life_time` | 25 | 279 | ✅ = time |
| `variable.attack_time` | 42 | 154 | ✅ 输入表（内建） |
| `variable.swim_amount` | 18 | 55 | ✅ 输入表 |
| `query.anim_time` | 22 | 67 | ✅ = time |
| `query.target_x_rotation` / `target_y_rotation` | 16 / 15 | 55 / 62 | ✅ 输入表登记（固定 0） |
| `variable.swelling_scale1/2` | 12 / 6 | 12 / — | ✅ 输入表（creeper pre_animation 公式） |
| `variable.leg_rot` / `tcos0` / `riding_y_offset` | 4 / 4 / 1 | 4 / 30 / — | ✅ 输入表 |
| `variable.is_brandishing_spear` / `is_holding_spyglass` / `is_sneaking`(var) / `is_holding_left/right` | 5 / 2 / 6 / 1+1 | 11 / — / — / — | ✅ 输入表（布尔 = 0） |
| `variable.tp_melee_spear_*`（5 个） | 6+3+3+3+2 | 同 | ✅ 输入表（未持矛 = 0） |
| `variable.leftarmswim_amount` / `rightarmswim_amount` | 5 / 3 | — | ✅ 输入表 |
| `variable.use_item_startup/interval_progress` / `charge_amount` | 3+3 / 2 | 19 | ✅ 输入表（0） |
| `variable.y_head_rotation` / `isholdingitem` | 1 / 1 | — | ⚠️ 三文件外（敌对 drowned/witch 等），未登记 ⇒ skipped |
| `query.modified_distance_moved` | 6 | 109 | ✅ `inputs.__dist`（固定 0） |
| `query.is_sneaking` / `is_baby` | 1 / 1 | 12 / 6 | ✅ 输入表 |
| `math.sin` / `cos` | 49 / 26 | 252 / 306 | ✅ 度制 |
| `math.lerp` / `clamp` / `abs` | 17 / 16 / 16 | 56 / 52 / 38 | ✅ |
| `math.sqrt` / `mod` / `pow` | 5 / 4 / 1 | 20 / 20 / 20 | ✅（mod = 向下取整模） |
| `math.min` | 0 | 3 | ✅（含 max） |
| `math.lerprotate` | 0 | 7 | ❌ 不做 |
| `this` | 140 | 1295 | ✅ env.prev |
| 三元 `?:` | 11 | 130 | ✅ |
| `\|\|` / `&&` | 2 / 0 | 5 / 0 | ✅ 短接 |
| 比较 `< > <= >= == !=` | 0 | 12 / 20 / 3 / 3 / 9 / 1 | ✅ |
| `;` / 赋值 `=` / `return` | 0 / 0 / 0 | 4 / 2 / 0 | ❌ 多语句不做 |
| `^` / `%` / `!` | 0 / 0 / 0 | 0 / 0 / 0 | ✅ 已实现（三列为零出现） |
| `??`（空合并） | 0 | ≥1（humanoid.riding.body） | ❌ 不做（语义未核实，不猜） |
| `query.head_y_rotation` / `model_scale` / `get_root_locator_offset` / `time_stamp` / `frame_alpha` / `standing_scale` / `get_default_bone_pivot` | 0 | 31 / 30 / 28 / 9 / 8 / 12 / 6 | ❌ 不做 |
| `query.get_actor` / `property` / `block_state` / `position_delta` / 字符串实参 | 0 | 有 | ❌ 不做 |
| `context.is_first_person` | 0 | 18 | ✅ = 0；其余 context ❌ |

## 3 做与不做清单（以实测为准；已回写 m1-5-plan §1.1）

**做**（`godot/tools/molang/`：lexer / parser / evaluator / inputs / sampler / census；入口 `godot/tools/molang.mjs` 同源 re-export）：
- 字面量（`180.0` `.5` `1e-3`）、`+ - * / %`、括号、一元 `-`、`^`（右结合，一元负号弱于 `^`：`-2^2 = -4`）；
- `variable.x | v.x`（`vars[x] ?? inputs[x] ?? 0`）、`query.q | q.q`、`context.is_first_person | c.*`（= 0）；`true/false` → 1/0；
- 函数 `sin cos tan asin acos atan atan2 abs ceil floor round sqrt pow exp mod lerp clamp min max` + 常量 `math.pi`；三角入参度、反三角输出度；`lerp(a,b,t)` 三参；
- 比较、`&& ||` 短接、三元；`this = env.prev`（undefined ⇒ 0）；
- 赋值 `variable.x = E` 仅整表达式末尾；结果四舍五入 1e-4，NaN / Infinity 原样返回。
- **查询登记扩展**（与票面「其余 query 抛 Unsupported」的出入）：`query.<q>` 若在输入表登记为 `inputs['query.<q>']` 则取固定值，否则仍抛 Unsupported——这样 `target_x_rotation` 等由输入表显式登记而非求值器硬编码。

**不做**（出现即 `Unsupported`，采样器整轨 skipped 计数）：`pre_animation` 脚本块（位于 `entity/*.entity.json`；其产物 `swelling_scale1/2 · leg_rot · tcos0 · riding_y_offset` 用输入表 `anim-inputs.json` 固定值代替）、`loop/foreach/return/;`/多语句/链式赋值/`+=`、`math.random/die_roll/hash/lerprotate/inverse_lerp/ease_*`、`??`、`!`、字符串 / 结构体 `{}` / 数组下标、`t.*` 临时变量、`q.property/block_state/get_actor/get_root_locator_offset/head_y_rotation/model_scale/...`、`context` 除首人称外全部。

**输入表** `godot/tools/molang/anim-inputs.json`（取值口径）：变量来源三类——① 引擎内建（`attack_time` `swim_amount` `*armswim_amount` `is_brandishing_spear` 等）：缺省 0 + 多档 tiers；② entity `pre_animation` 公式代入（creeper `swelling_scale1 = (clamp(swell_amount)^4*0.4+1)*wobble` → swell_amount=1 时 **1.4**、`swelling_scale2` **1.1**；plan 示例 1.5 为估值，以公式为准；`leg_rot`/`tcos0` 静止 move_speed=0 → 0）；③ 查询固定绑定（`target_x/y_rotation` = 0 平视，`__dist` = 0 静止）。按动画覆盖：`zombie.swimming swim_amount=1`、`creeper.swelling 1.4/1.1`、`humanoid.swimming` 双臂 = 1、`humanoid.sneaking is_sneaking=1`、`zombie.baby_attack_bare_hand is_baby=1`。

**采样口径**（`sampler.mjs`）：20 Hz；`anim_time = life_time = t`；`animation_length` 缺省 1.0 s；loop 省首尾环绕、非 loop 钉末帧；关键帧 `pre/post`：段内 `lerp(k.post, k+1.pre)`，恰在键时刻取 `post`；**`this`**：关键帧轨 = 同轨前一关键帧值（首键 0），连续表达式轨 = 绑定姿态 0（bedrock `this` 为动画前值；与 plan「前一关键帧」口径的出入已记票尾）。

## 4 129 条表达式回放结果（R1-01 实测）
命令 `node --test godot/tools/test/molang.test.mjs`（用例「三文件 129 条表达式回放」）：
- 票面 env `{time:0, vars:{}, inputs:{swim_amount:1, attack_time:0, tcos0:0, swelling_scale1:1.5}}`：**成功 99 / Unsupported 30 / NaN 0**。Unsupported 清单 = 未登记查询 `query.target_x_rotation`（14 条）`query.target_y_rotation`（14 条）`query.is_baby`（1 条）+ `??` 空合并（1 条，humanoid.riding.body）（票面 env 未给这三个查询 → 按契约抛 Unsupported；K = 0 ✅）。
- 输入表 env（`anim-inputs.json` 按动画解析）：**成功 128 / Unsupported 1 / NaN 0**；唯一一条 = `animation.humanoid.riding.body` `body.position` `variable.riding_y_offset ?? 0.0`（空合并不做）。
- 采样器 `node godot/tools/molang/sample-all.mjs`：动画 **33** · 轨道 84 · 含表达式轨道 **64** · skipped **1**（**1.6%** ≤ 30% ✅；基线 56/69 ≈ 81%）；输出 `godot/.cache/molang-samples/{zombie,creeper,humanoid}.json`（gitignored，R1-02 烘 AnimationPlayer 的输入）。

## 5 姿势比对原值表（R1-02 填）
人形 walk `leftLeg.rot.x` ±40°（Java `AnimationZombie.walk` 口径）· 僵尸 `attack_bare_hand` 臂 −90° · 苦力怕 `swelling` scale 1 → 1.4（公式值，见 §3）· `creeper.legs` 左右反相。
