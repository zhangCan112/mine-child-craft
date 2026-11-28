# T-H04 红阶段报告 · 食物语义 + 进食长按 + 音效（tdd 线 · 红方施工）

> 红方施工工 · 2026-11-29 · worktree：`1631a8\hunger-system`
> 票面：tickets.md T-H04 · 行为权威：spec §3.5/§3.6/§4.3/§0.2-D5/D6/D9/D10/§9-3/§9-7 ·
> 数值权威：docs/mc-hunger-research.md §6/§7/§7.1 · 只碰测试文件，零 js/ 改动，未 git 提交。

## 0. 状态

- 红测落点（五件）：`test/items-core.test.js`（4 红）· `test/adventure-core.test.js`（2 红）·
  `test/adventure-mode.test.js`（11 红 + 1 改写兼容锚）· `test/showroom-mode.test.js`（2 红）·
  `test/audio-registry.test.js`（2 红）。
- 自证日志：`.scratch/t-h04-red-final.log`（五文件合跑）、`t-h04-red-final2.log`（三小文件）、
  `t-h04-red-final3.log`（adventure+showroom）。
- 状态：**红已自证，待绿方施工**。零 js/ 触碰（js/mode-kit.js 的 WIP 改动是并发 T-H05 绿方的，见 §5）。

## 1. 红测清单（21 红 + 1 改写兼容锚，全部 AssertionError）

### items-core（4 红，spec §4.3 逐行改写，spec §9-8 背书的 P4 口径变更红）

| # | 测试 | 钉住的语义 | 依据 |
|---|---|---|---|
| 1 | 条目形状扩守门 | 食物条目必带 sat 字段（number ≥0）；`full` 旗标全表禁用（退役不回潮） | spec §4.3/§9-3 |
| 2 | 食物营养表 | apple 4/2.4 · bread 5/**6**（旧 8 退役）· rotten_flesh **4**/0.8 + sick 0.8 | spec §4.3/research §7 |
| 3 | 金苹果改写 | food **4**（旧 30 退役）/ sat 9.6 / heal 10 / 无 full | spec §4.3/D5 |
| 4 | F4 农场链 | 八肉 food/sat 全表（raw 3/1.8·2/1.2†，cooked 8/12.8·6/7.2·6/9.6†） | spec §4.3/D4/research §7/§7.1 |

### adventure-core（2 红，票面要求 2：advEatPolicy 退役）

| # | 测试 | 钉住的语义 | 依据 |
|---|---|---|---|
| 5 | advEatPolicy 退役守卫 | `typeof Core.advEatPolicy === 'undefined'`（语义宿主迁 HungerCore.eatPolicy，不留双语义过渡；旧 full/钳制断言随之移除） | spec §9-3/§9-8 |
| 6 | 腐肉注册表改写 | food 4（旧 2 退役）/ sat 0.8 / sick 0.8 | spec §4.3/D6 |

### adventure-mode（11 红；驱动约定见 §4-1）

| # | 测试 | 钉住的语义 | 依据 |
|---|---|---|---|
| 7 | 食物链（改写） | 按下起步零消耗（轻点不再立即进食）→ 按住 1.55s 不完成 / 1.65s 完成 → hunger+4、sat=min(2+2.4,14)=4.4、HP 双账本不动 → toast「吃掉 苹果」「饥饿 +4」+咔嚓话术 | spec §3.6/D9/§4.3 |
| 8 | 金苹果（改写） | 满饥饿 heal 例外照吃；heal 10 直回双账本（12→22，非旧 full 30）；hunger 钳 20、sat 9.6；toast「生命 +10」 | spec §3.6/D5 |
| 9 | F4 熟食链（改写） | 牛排长按完成 hunger+8/sat 12.8、HP 不动（旧回血 8 退役） | spec §4.3/P4 |
| 10 | 两路同口径 | 右键按住完成（桌面两路）；触屏轻点（按下即松）2s 零消耗——D9 统一按住钉死 | spec §3.6/D9 |
| 11 | 取消四面 | 松开/换槽/开面板/死亡 → 零消耗；取消后进度不接力（0.8+0.8 不假完成，重按满 eatS 才完成） | spec §3.6 |
| 12 | 腐肉 sick | Math.random 注桩两分支：0.9≥0.8 零加账 / 0<0.8 一次性 exh+3.0（HUNGER.sickExh） | spec §4.3/D6 |
| 13 | 进食中疾跑暂停 | 政策体 `canSprint && !eating`：hunger 15 按住进食期 policy()=false，松开即恢复 | spec §3.5/D9 |
| 14 | 音效接线 | 一口以上 eat_bite（节拍数值不钉）+ 恰一次 eat_done | spec §3.6/§9-7 |
| 15 | 视觉事件缝 | `A.advOnEatVisual` 函数在册（注册即发）；完成恰发一次；取消/饱腹拒零事件 | ui-hud-spec §5.4/U3 + PO 裁定 |
| 16 | 存档联动 | 进食后 15/8 经 cleanup→freshInit 往返原样（T-H03 四点 × 进食路径补链） | spec §6 |
| 17 | 破坏采样补票 | **蓄力链整链破坏（place-kit mineTick→kit breakBlock 内直调）后 exh+0.005**——T-H03 绿方遗留漏挂（采样挂在 advBreakBlock 包装，蓄力链不经过）；挂缝归绿方（PlaceKit sink 或 adv 包装收拢），红测只钉行为面 | spec §4.2/D8 + 派令追票 |

### showroom（2 红）

| # | 测试 | 钉住的语义 | 依据 |
|---|---|---|---|
| 18 | 体验馆进食 | 饱腹豁免（hunger 20 照吃，bypassFull）；长按完成；hunger 钳 20/sat 7.4（回三值无后续循环）；HP 不动；不落放置 | spec §3.8/D10 |
| 19 | 体验馆金苹果 | heal 10 直回（12→22，非旧 full 回满）+ 双豁免照吃 | spec §4.3/D5/D10 |

### audio-registry（2 红，守门体例照篝火双音效）

| # | 测试 | 钉住的语义 | 依据 |
|---|---|---|---|
| 20 | 进食双音效登记 | eat_bite/eat_done 在册 + synth 回退（永不哑互锁）+ g/gTouch=1 + eat* 恰两枚 | spec §3.6/§9-7 |
| 21 | 接线白名单 | eat* 调用字面量 ≥2、全在 js/modes/adventure.js、两键齐接线（登记先于调用的后手腿） | 票面守门口径 |

### 改写兼容锚（1 条，改写后新旧实现双绿——行为保全，非红）

- T-G04「滑翔中动作暂停」落地后吃腿：旧断言「轻点立即生效」随 D9 改写为「落地后长按完成扣件」
  （补 hunger 前置注入 + listResult 清场防 AI 扰动 + 诊断 patch 注记）；滑翔中零消耗腿原样保留。
  该腿在本票红期与绿期均绿，红证据由其余 21 红承担。

## 2. 红因分类（run-green.js `[red-cause]` 段，日志 §0）

```
t-h04-red-final.log: error_class_counts: {"AssertionError":26} — 本票 21 红 + 并发 T-H05 红测 5
t-h04-red-final2.log: error_class_counts: {"AssertionError":8}  — 本票 8（items/adv-core/audio）
t-h04-red-final3.log: error_class_counts: {"AssertionError":18,"ReferenceError":1}
                      — 本票 13 + T-H05 4；ReferenceError=mkHungerBar is not defined
                        (adventure.js:5684) 系并发 T-H05 绿方 WIP 瞬态, 非本票红（见 §5-1）
verdict: 断言红(AssertionError)——零装具炸归属本票
```

## 3. 装具改动（红方报备）

- 零新装具。全部驱动走既有面：`onMouse(0/2, hit)`（按下）、`AdventureMode.onHold(true/false)`
  （按住轨道→advMouseHeld）、`AdventureMode.update(dt)`（进度）、`hotbar.select/onKey('Tab')`
  （取消源）、`hungerSeam.policy()`（T-H03 既有政策断言面）。
- 腐肉 sick 掷骰：`Math.random` 注桩（try/finally 还原）——模式层不注入 rnd（核心缺省回落），
  桩到 Math.random 即可测两分支。
- 改写的既有断言共 6 处（T12 食物链 / F3 金苹果 / F4 熟食链 / T-G04 落地腿 /
  adv-core advEatPolicy 两簇 / 体验馆进食·金苹果两测），全部引 spec §0.1-P4/§4.3/§9-8 背书，
  先红后绿纪律成立（红日志为证）。

## 4. 给绿方的实现提示

1. **驱动契约（红测钉死的面）**：按下=onMouse(0/2) 且吞点击（吃优先于挖掘/放置既有事实保留，
   饱腹拒吃恒算 attempt 同吞）；按住=onHold(true/false)→advMouseHeld（桌面 mousedown 保持经
   input.js clearHeldInput 同缝、触屏 mkHoldMine 同缝——票面「起止驱动缝分派」）；进度=update(dt)
   累计 ≥HUNGER.eatS（1.6s）完成；取消源=松开/换槽/开面板/滑翔守卫/死亡，取消即清进度。
2. **完成结算序**：remove(advInv, slot, 1) → advSyncHotbar →
   `HungerCore.eatPolicy(节拍器, ITEMS[id], {sickExh: HUNGER.sickExh})`（体验馆
   `advProfile.hunger===false` 时加 `bypassFull: true`；rnd 缺省回落 Math.random）→
   heal 双账本（e.hp/ADV.player.hp）→ advSfx('eat_done')+advSpeak+advToast →
   `advOnEatVisual` 发事件。三值写回走 T-H03 的 pull/push 镜像（账本是活账本）。
3. **advOnEatVisual 缝（PO 裁定：T-H04 只发事件，T-H05 消费 pop()）**：订阅形
   `A.advOnEatVisual(cb)`，完成结算恰发一次，取消/拒吃不发；T-H05 红方已按此缝名写消费测试
   （其提交 3d42e44 在案），缝名双方已对齐，勿改名。
4. **疾跑暂停**：init 的政策体扩 `&& !advEating`（同一政策函数，spec §3.5）。
5. **音效序**：先 SFX_KINDS 登记（synth 回退、g/gTouch 中性 1），后 advSfx('eat_bite')
   （每口 ~0.4s 节拍）与 advSfx('eat_done') 字面量落 adventure.js——audio-registry 通用扫描 +
   本票白名单测试两面咬合。
6. **破坏采样漏挂**：T-H03 把采样挂在 advBreakBlock 包装（bt.drops 门），而蓄力链在
   place-kit mineTick 内直调 kit breakBlock 不经包装。挂缝二选一（PlaceKit.breakBlock 级
   sink / adv 包装收拢），行为面=任何玩家直接破坏后 exh+0.005（级联不计 D8 已有测试钉死）。
7. **items-core**：food 语义改写 + sat/heal/sick 字段落行 + full 删除 + 字段注释（:24-25/:53）
   同步改写；adventure-core.js advEatPolicy 删除（退役守卫红在等它）。
8. 帧预算注意：红测长按窗 1.65s——hunger≥18/sat>0 的账本态会烧快速回血拍，红测已用
   hunger 10-15/sat 0-2 或 sat=0 隔离；绿方实现无需特判。

## 5. 票外发现（如实登记，不扩票）

1. **共享 worktree 并发施工干扰**：T-H05 线已从红转绿——其提交 3d42e44（T-H05 红测）把本票
   adventure-mode.test.js 的**未提交红测一并扫入**（git status 现该文件零 diff，本票红测内容
   完整在其提交内）；且其 js/mode-kit.js（mkHungerBar）与 js/modes/adventure.js:5684 接线正在
   WIP——本红方追查「T7 TNT 短按点燃」偶发红的过程中证实：该偶发红是其半成品接线造成的瞬态
   （final3 日志的 `ReferenceError: mkHungerBar is not defined` 同源），本票文件现态下 TNT
   稳定通过（连续 4 次复跑为证）。提交归属乱账报派令方裁定，本票不擅动 git。
2. 饱嗝音（research §6 burp）：spec 差异表 #16 已裁「eat_bite/eat_done 两枚简化」，红测钉
   eat* 恰两枚；若 PO 要独立 burp 第三声属需求变更走回 PO。
3. `npx eslint` 五文件零错误（conventions §7.3 级联规则同口径）。

## 6. 待裁决项（不钉，登记交回派令方）

| # | 事项 | 现状 |
|---|---|---|
| 1 | 进食中受伤打断（MC 正典有；spec §3.6 取消清单未列） | 不钉 |
| 2 | 按住连吃（吃完一件继续按住是否自动吃下一件；MC 正典连吃） | spec 未裁，不钉 |
| 3 | 进食进度环的数据缝（spec §3.6 委 UI 稿接管观感） | 只钉时长语义，数据面归绿方复用挖掘环缝（o.ring），不设新断言 |
| 4 | 饱嗝独立 kind（见 §5-2） | spec 已裁两枚，维持 |
