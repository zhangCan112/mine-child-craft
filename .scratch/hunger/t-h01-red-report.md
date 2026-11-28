# T-H01 红阶段报告（tdd 线 · 红方施工）

- 票：T-H01 · hunger-core 纯核心 + HUNGER 参数表 + 同名红测（红先行 ✅）
- 红测文件：`test/hunger-core.test.js`（41 测 / 10 断言组，零 DOM 无需 mkEl）
- 自证日志：`.scratch/t-h01-red.log`（单文件）、`.scratch/t-h01-red-full.log`（全仓隔离）
- 状态：**红已自证，待绿方施工**（本票仅落红测，未实现 js/hunger-core.js、未改 config.js/index.html）

## 1. 红测清单（10 断言组 × 41 测）

| # | 断言组 | 测数 | spec/research 依据 |
|---|---|---|---|
| ① | mkState/reset 基线：缺省 20/5/0 + 三节拍累加器零；reset 同步清零 | 2 | §3.1 / research §1 |
| ② | settle 三值结算：恰 4.0 边界、减 4 保溢出（+6.0 余 2.0 只结算一次）、sat=0 改扣饥饿、连环 8.0 两拍、hunger 触底域钳 + exh∈[0,4) + sat≤hunger 不变式 | 5 | §3.1 验收判据 / research §1 / D1 |
| ③ | accrue 速率换算：40m 疾跑=半格（饱和尽/未尽双态）、七键速率逐条（run/swim/jump/sprintJump/attack/hurt/break）、多动作合并跨阈立即结算、空 acts 零入账（D11） | 4 | §3.2 / research §2 表 |
| ④ | tick 回血双节拍+饿伤：17 不回血（D2 单判据，sat>0 也救不了）、18 回 1 拍 + exh+6.0 内部入账 + sat0 反噬 18→17 自停、连拍先耗饱和（含 8.0 两轮结算）、亚拍余量回账、大 dt 追平不丢拍、快速回血 0.5s/−1.5sat/零耗竭且**替代**普通拍、sat 归零回落 4s 拍、饿伤每 4s 意图、hp≤10 拍跳过且无积债爆发、hunger 回升即停、满血仍吐意图（钳 maxHp 归模式层） | 11 | §3.3/§3.4 / research §3/§4 / D2/D3 |
| ⑤ | canSprint：≥7 可 / ≤6 失 / 恰 7 恢复点 | 1 | §3.5 / research §5 |
| ⑥ | eatPolicy 五分支+：正常入账 sat=min(sat+食物sat,hunger)、钳 20 与浪费钳、饱腹拒吃零消耗、金苹果 heal 10 饱腹例外、腐肉 sick 注入 rnd 两分支（命中 exh+3.0 / 逃过零入账）、bypassFull 豁免、rnd 缺省回落 Math.random 不炸 | 7 | §3.6/§4.3 / D5/D6/D10 / research §6/§7 |
| ⑦ | norm：越界收边域内原样；量化档 hunger 取整 / sat·exh 千分位（D12） | 2 | §5.1 norm 行注释 / D12 |
| ⑧ | 推进语义：16×0.25s ≡ 单次 4s 同终态同拍数（帧量化）、dt=0 零意图零变化（暂停冻结）、同输入序两遍终态+轨迹逐键一致（确定性含掷骰） | 3 | §3.3/§9-5/§9-9 |
| ⑨ | 参数全注入证明：换 H 表换行为（exhMax 8 不结算 / sprintMin 10 / regenBeatS 1）——核心零 config 耦合 | 1 | §5.1 |
| ⑩ | 装配守门：interface 八入口在册、源码 grep 零墙钟零 THREE 零 DOM + Math.random≤1（仅缺省回落位）、孤立 vm 装载零炸、config HUNGER §4.1 全键在册（只断键集不断值——数值实现期可调）、index.html script 行在册且居 campfire-fx-core 之后 adventure 之前 | 5 | §4.1/§5.2/§5.5 |

## 2. 红因分类（照 conventions §7.4，机械段引用）

- `[red-cause]`（.scratch/t-h01-red.log）：`error_class_counts: {"AssertionError": 41}`，
  **verdict: 断言红（AssertionError=41）**——零装具炸。
- 手法：容错装载（缺位=旗标，updraft-core.test.js 先例），js/hunger-core.js 缺位不炸整文件，
  每测经 `coreReady()` 收干净断言红；config 键集与 index.html 序两测同样断言红（表/行未落）。
- 全仓隔离：`node --test` 全量 2643 测 / 2601 绿 / **fail 41（全部来自本新文件）**，
  既有 102 件测试零波及；`npx eslint test/hunger-core.test.js` 零错误。

## 3. 给绿方的实现提示（interface 形状与注入面）

- 模块形状：**平铺命名空间**（照 spec §5.1 草案，fluid-core/daylight-core 同形）——
  `const HungerCore = { mkState, reset, accrue, settle, tick, canSprint, eatPolicy, norm }` +
  strict 首行 + `====` 五要素头注释（模块名 HungerCore—应用层·纯核心）+ CJS 导出守卫。
  不走 mkHunger(opts) 工厂（H 逐调用注入即参数全注入，模式层从 HUNGER 表喂）。
- 注入面：
  - `H` 参数表逐调用注入（键集=测试文件顶部 H 对象=spec §4.1 全 24 键），核心**不 require config**；
  - `accrue(st, acts, H)`：acts={sprintM, swimM, jumps, sprintJumps, attacks, hurts, breaks, extra}，
    入账后内部跑 settle；`extra` 供测试跨阈用；
  - `tick(st, dt, H, ctx{hp, maxHp}) → {regen, fast, starve}` **纯数据拍数意图**（0/1/N 整数），
    HP 折算与写账归模式层；hp 仅饿伤下限判定用（hp≤starveFloorHp 拍跳过且**清账不留债**）；
    ctx.maxHp 核心不消费（模式层钳），参数位保留；
  - `eatPolicy(st, item, opts{rnd, bypassFull, sickExh})`：sick 命中后 exh 入账量经 `opts.sickExh`
    注入（=HUNGER.sickExh，模式层喂）；rnd 缺省回落 Math.random（RandCore 同款）；
    canEat=false 时状态零变化；canEat 时同步落账 st 并回 {canEat, hunger, sat, heal, sickExh}；
  - `norm(v, lo, hi[, step])`：三参=纯钳域；第四参可选量化步长（1=hunger 取整、0.001=千分位，
    D12 `Math.round(x*1000)/1000`）。
- 语义细节（测试已钉死，实现照办即可）：
  - settle 循环：`while (exh ≥ H.exhMax) { exh−=H.exhMax; sat>0 ? sat−1 : hunger−1 }`，
    hunger−1 在 0 处钳停、循环自然终止，全程钳 sat≤hunger；
  - 快速回血**替代**普通拍（hunger=20 且 sat>0 时 regen 意图恒 0）；sat 可被 1.5 扣穿、钳 0；
  - 回血耗竭跨拍连续入账（12s 三拍 sat 15→11 那条测试）；节拍数学 = advCampfireBurnStep 同款
    （acc+=dt、满拍出 1、余量回账、大 dt 循环追平）；
  - tick 意图对象恰 {regen, fast, starve} 三键（有 deepStrictEqual 键面断言）；
  - mkState 返回 {hunger:20, sat:5, exh:0, regenAcc:0, fastAcc:0, starveAcc:0}（键面有断言）。
- config 表：`js/config.js` CAMPFIRE 之后 TANK 之前插 `const HUNGER = {...}`（§4.1 全 24 键 +
  行尾中文注释引 research 节号 + 「本票无消费者，先行落位防漂移」注释）；index.html script 行
  插 `js/campfire-fx-core.js` 之后 `js/place-kit.js` 之前（§5.5）。

## 4. 票外发现（如实登记，不扩票）

- spec §5.1 草案 eatPolicy 签名未含 sick 耗竭量的注入位（3.0 不能写死在核心——参数全注入），
  红测按 `opts.sickExh` 注入钉语义；canSprint 草案箭头只写 (st) 但引用 H.sprintMin，
  红测按 `canSprint(st, H)` 钉注入形。形状微调权在绿方，语义不得减（§5.1）。
- 测试内食物数值用 spec §4.3 正典字面量自持注入，**不读 ITEMS**（items 改写归 T-H04，
  spec §9-8 红线：那是语义变更票的红，不归本文件）。
