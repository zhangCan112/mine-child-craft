# T-W1b 补丁 · 玩家尺寸改值的测试影响面补全(盘点与改引表记录)

票:T-W1b 实现子边补丁(经理 2026-11-24 追令);分支 `tw1b2`,起点 = `feat/world-tuning` tip `60169d2`(已含 T-W1 全部改动)。
背景:玩家半宽 0.2→0.3(已并入)后,测试侧按字面量写死玩家尺寸的探针窗比真实足印窄。上一轮盘点按 `PLAYER.` 引用面走,字面量探针不在命中内,本补丁补全。
口径(2026-11-24 评审后修正归因):七处落点(T-SEAM-03 east 锚 + 三锚 + T8 三图,共 14 个轴值)小数部位全部 ∈ {.0, .5}——对 .5 落点,0.2 与 0.3 足印窗同为 {n};对 .0 落点,0.2 窗 [n−0.2, n+0.2] 与 0.3 窗 [n−0.3, n+0.3] 的 floor 格集同为 {n−1, n}。**逐轴实算:0.2 足印窗与 0.3 足印窗全部同集,玩家半宽 0.2→0.3 在这些落点上没有造成新的覆盖缺口。** 本补丁的实际功效 = **窗公式修正 + 引表同源**:旧探针的窗公式形状(straddle 上界 floor+1、单格窗)不对称于足印,漏验格与多验格都由公式形状造成,与半宽宽窄无关——T-SEAM-03 的 ±0.2 对称窗公式本就等于 0.2 足印窗,该处改引表后格集不变,纯同源化。

## a. test/ 字面量玩家尺寸盘点(全量 grep + 逐处语义判定)

检索式:`±0.2 / x±0.2 / z±0.2 / 0.4 当整体宽`,叠加语义词「脚箱 / 足印 / 半宽 / 钳制 / 贴墙 / 门洞 / 落点」。

| # | 位置 | 测试名 | 窗形 | 判定 | 处置 |
|---|---|---|---|---|---|
| 1 | test/adventure-mode.test.js T-SEAM-03(原 :5770-5771) | east 锚所落格可站立(建场探针) | 显式 ±0.2 窗,注释自称「探针窗, 非 PLAYER 现值」 | **玩家尺寸用途**(落点脚箱覆盖格验收) | 改引 PLAYER.hx/hz |
| 2 | test/adventure-core.test.js 三锚回家落点安全钉(原 :270-271) | 三锚落点实底草皮 + 脚/头格空气 + 远离触发线 | `[floor(ax), floor(ax)+1] × [floor(az), ceil(az)]` straddle 两格窗 | **玩家尺寸用途**(隐式旧半宽假设:整数落点 0.3 下真实覆盖是 [n−1,n],旧窗漏 n−1) | 改引 PLAYER.hx/hz 枚举 |
| 3 | test/adventure-core.test.js 组 8 回程门落位(原 :3244-3248 stand) | T8 三图回程门落点可站立 | 单格 floor 窗 | **玩家尺寸用途**(落点语义,回程门落点 z=6/153 为整数格点,0.3 下跨两格,旧单格窗漏邻格) | 改引 PLAYER.hx/hz 覆盖格循环 |
| 排除 | test/campfire-fx-core.test.js:59/72/79/86 | 粒子发射器参数 | ±0.2/±0.25 | 粒子散布参数,非玩家尺寸 | 不改 |
| 排除 | test/effects-campfire-sheet.test.js:282-285 | 火苗片轴 | 0.5±0.2 | 格内中缝判定,非玩家尺寸 | 不改 |
| 排除 | test/voxel.test.js 边界/贴墙组 | 世界边缘 / 穿墙 / 台阶 | `v.PLAYER.hx` | **已引表合规**(基点即如此) | 不改 |
| 补录(评审①) | test/place-kit.test.js T-C10 判据3 第⑤类(:817-818 布景注释) | 落点与玩家身体重叠拒放 | 注释字面「体箱 x/z 属 (-0.2,0.2)」 | **玩家尺寸用途(注释面)**:断言与行为不受影响(collidesAtPlayer 引 PLAYER.hx/hz),仅注释写死旧半宽 | 注释改「体窗 = PLAYER.hx/hz 现值」口径 |
| 排除 | test/combat-kit.test.js:27/:93 | mkFighter | speed 5.2 | 装具 stub 注入值(可辨识非现仓值),非尺寸 | 不改 |
| 排除 | js/config.js:167 `hw: 0.95` | — | — | TANK 自有碰撞半宽,非玩家 | 不改 |

0.4 当整体宽的用途:test/ 语义过滤(宽/脚/探针/落点/门/钳/墙/足)零命中。

## b. js/ 硬编码玩家尺寸判定盘点(实现缺口检查)

**结论:零命中,无实现缺口。** 玩家尺寸消费面(碰撞、贴墙、边界夹取、autoJump、combat 实体)全部引 `PLAYER.hx / hz / speed / height`(js/voxel.js 碰撞与边界、js/combat-kit.js mkFighter 等,spec §4.7-6 的 15 文件消费面口径)。语义过滤(碰撞/落点/过门/骑乘/床/船/传送门/贴墙/钳制 × 0.2/0.3/0.4/0.6)命中的非玩家尺寸数:

- js/voxel.js:494 `0.45` = autoJump 台阶探测采样距离;:501-502 `0.25` = substep 步长(PLAYER.substep 同源语义)。
- js/world.js:937-949 `0.21/0.25` = 立式/卧式传送门视觉缩放系数(渲染,非碰撞)。
- js/modes/adventure.js:1547/:1552 `0.4` = 索敌实走距离节流秒;:1581/:1600 `0.4` = 攻击距离余量/击退漏斗参数;余下 0.2/0.4 = 特效时长与粒子半径。
- js/modes/adventure.js:1707-1724 怪物速与玩家改值无耦合;巢穴怪乘数见上票走查(§③)。

## 改引表逐处(改前 / 改后)

1. **T-SEAM-03(adventure-mode.test.js)**
   - 改前:`const xs = [...new Set([Math.floor(a.x - 0.2), Math.floor(a.x + 0.2)])]; const zs = ... a.z ± 0.2 ...`(注释「取样窗 ±0.2(探针窗, 非 PLAYER 现值…)」)
   - 改后:`const xs = [...new Set([Math.floor(a.x - PLAYER.hx), Math.floor(a.x + PLAYER.hx)])]; const zs = ... a.z ± PLAYER.hz ...`(注释改「窗=PLAYER 现值(hx/hz 引 js/config.js 的 PLAYER 表, world-tuning 补丁改引表…)」)
2. **三锚回家落点(adventure-core.test.js)**
   - 改前:`for (const cx of [Math.floor(ax), Math.floor(ax) + 1]) { for (const cz of [Math.floor(az), Math.ceil(az)]) {`
   - 改后:`for (const cx of [...new Set([Math.floor(ax - PLAYER.hx), Math.floor(ax + PLAYER.hx)])]) { for (const cz of [...new Set([Math.floor(az - PLAYER.hz), Math.floor(az + PLAYER.hz)])]) {`
3. **T8 组 8 stand(adventure-core.test.js)**
   - 改前:`const fx = Math.floor(p.x); const fz = Math.floor(p.z);` 单格双断言
   - 改后:覆盖格枚举 `xs × zs` 双循环,断言文案不变(逐格)
4. **钉测新增(player-alignment.test.js 第 8 条)**:源文本守门——T-SEAM-03 引 `PLAYER.hx` 在册、`a.x - 0.2` 零命中、三锚/T8 引表在册、旧 straddle 字面窗零回归。改回字面量即红。

## 红绿结果(逐处,如实在分)

| # | 改后实跑 | 情形判定 |
|---|---|---|
| 1 | T-SEAM-03 east 锚探针 **绿**(node --test adventure-mode.test.js:289 pass / 0 fail) | **绿情形(覆盖面补全)**:east 锚落点 (154.5,75) 为半格点,0.3 窗覆盖格 {154}×{74,75} 与 0.2 窗同集,`advEdgeEastArrivePad` 垫实格恰覆盖——无行为回归 |
| 2 | 三锚 **绿**(node --test adventure-core.test.js:146 tests / 145 pass / 0 fail) | **绿情形**:新窗多验/换验的格(南锚 z125 行、北锚 z25 行、西锚 x33 列)恰好实底草皮 + 净空——无覆盖缺口 |
| 3 | T8 回程门 **绿**(同上文件) | **绿情形**:回程门落点邻格(门内侧垫实域)实底净空——无覆盖缺口 |
| 4 | 钉测 **绿**(player-alignment.test.js 8/8) | 同源守门生效 |

**无「变红」情形,无需走 PO 回退规则或行为修复裁定;js/ b 项零命中,无实现缺口上报。**

## 七处落点重算(评审②,2026-11-24 自算;落点值实取:三锚=测试字面量,T8 三图=advMapArriveAt 公式(px+2.5/cz±2.5,javascript-adventure-maps-core ADV_GATE_FACE)手算,与测试断言(pd.z=6/ps.z=153/pw.x=152)吻合)

| 落点 | 坐标 | 轴 | 0.2 足印窗 floor 集 | 0.3 足印窗 floor 集 | 同集 |
|---|---|---|---|---|---|
| T-SEAM-03 east 锚 | (154.5, 75.0) | x | {154} | {154} | ✓ |
| | | z | {74,75} | {74,75} | ✓ |
| 三锚·南 | (56.5, 126.0) | x | {56} | {56} | ✓ |
| | | z | {125,126} | {125,126} | ✓ |
| 三锚·北 | (60.5, 26.0) | x | {60} | {60} | ✓ |
| | | z | {25,26} | {25,26} | ✓ |
| 三锚·西 | (34.0, 72.5) | x | {33,34} | {33,34} | ✓ |
| | | z | {72} | {72} | ✓ |
| T8 desert | (60.5, 6.0) | x | {60} | {60} | ✓ |
| | | z | {5,6} | {5,6} | ✓ |
| T8 snow | (60.5, 153.0) | x | {60} | {60} | ✓ |
| | | z | {152,153} | {152,153} | ✓ |
| T8 swamp | (152.0, 72.5) | x | {151,152} | {151,152} | ✓ |
| | | z | {72} | {72} | ✓ |

旧探针窗公式 vs 新窗(0.3 足印窗)的逐处差异(归因=公式形状,非半宽):
- T-SEAM-03 ±0.2 对称窗 {154}×{74,75} → 新窗同集,**零格集变化**(纯引表)。
- 三锚 straddle 窗:旧多验 57/61/35 列与 73 行、旧漏验 125/25 行与 33 列 → 新窗一次纠正(多漏并存,皆公式形状所致)。
- T8 单格窗:旧漏验 z−1 行(desert 5 / snow 152)与 x−1 列(swamp 151) → 新窗补齐。

## 验证

- 改后受影响文件单跑:adventure-mode.test.js 289/289 绿;adventure-core.test.js 146 tests / 145 pass / 0 fail;player-alignment.test.js 8/8 绿。
- lint 首跑 4 错误(max-len ×2、curly、block-spacing,均为本补丁新行格式)——当场拆行修复,复跑 exit=0;断言语义零变化。
- `npm test` 全量与 `npm run lint`:见补丁回执(尾部原始输出)。
