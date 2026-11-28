# T-H02 红阶段报告 · 引擎疾跑政策缝 + 动作米表（voxel.js）

> 红方施工工（tdd 线）· 2026-11-29 · worktree：`1631a8\hunger-system`
> 票面：tickets.md T-H02 · 行为权威：spec §3.5/§5.3 · 正典：research §5 · 只碰 `test/voxel.test.js`

## 1. 红测清单（19 条新增，全在 test/voxel.test.js T-H02 段）

**红（17 条，全部 ReferenceError——`__v` 惰性桥接的干净 API 缺失红，T-G02 先例）**

| # | 测试 | 钉住的语义 | 依据 |
|---|---|---|---|
| 1 | 疾跑政策拒绝（false → 回落行走速度） | 引擎在疾跑企图点问政策；拒绝≠疾跑 | spec §5.3 判定式 |
| 2 | 疾跑政策放行（true → 保持 sprint） | 判定式真分支 | spec §5.3 |
| 3 | 触屏同口径（touchSprint 经同一政策门） | 缺省放行 + 注入拒绝回落，同载切换 | spec §3.5 |
| 4 | 疾跑中政策翻拒立即中断 + 恢复自动续跑 | 下一帧回落（迟一帧即超容差） | research §5 / spec §3.5 |
| 5 | cleanup 复位：setSprintPolicy(null) 复位恒许 | 模式层唯一写面，置 null 复位 | spec §5.3 |
| 6 | 政策抛异常容错：帧不炸 + 按拒绝计 | **fail-closed 钉死**（见 §4 裁决点） | 派单覆盖面「异常容错（不炸）」 |
| 7 | flyMode 分支不受政策影响 | 飞行恒 sprint 速度（建造语义零波及） | 票面验收 / spec §3.5 |
| 8 | 滑翔分支不受政策影响 + 滑翔帧零米表 | 展翼照常、水平=GLIDE.speed | D11 / spec §5.3 |
| 9 | 米表读即清（四计数形状 + 读两次第二次全零） | takePlayerMeters 契约 | 票面要求 3 |
| 10 | 行走帧零疾跑米 | 行走零耗竭，米表只认疾跑生效帧 | D11 / spec §4.2 |
| 11 | 疾跑顶墙进账=实际位移非速度意图账 | 采样点=碰撞后实际水平位移 | spec §5.3 疾跑米定义 |
| 12 | 普跳入 jumps / 疾跑跳入 sprintJumps，两桶互斥 | 起跳时刻疾跑态；消费侧免双计 | spec §4.2 分开口径 |
| 13 | autoJump 起跳计入 jumps（+autoJump 关零对照） | 不可见起跳不漏账 | 票面要求 3 / spec §4.2 |
| 14 | swim 态位移入 swimM；蹚水不入 | 泳/蹚分界照 physics 既有 wade 判据 | 票面要求 3 / spec §4.2 |
| 15 | 飞行与滑翔零累计 | flyMode/滑翔分支不进账 | D11 / spec §5.3 |
| 16 | 米表确定性（双装载逐位一致 + 帧切片无关） | 60×(1/60) ≡ 10×0.1 同位移同米数 | spec §9-9 |
| 17 | 静止帧零累计 | 读数只由 physics 位移驱动（暂停零进账） | 派单覆盖面 |

**绿（2 条，红阶段即绿，作回归锚/守门）**

- `疾跑政策缺省恒真`：无政策时疾跑=PLAYER.sprint、行走=PLAYER.speed——缺省行为逐字等价的显式锚（既有 48 条断言零改动全绿是主回归证据，此条补「疾跑速度」此前无直测的空白）。
- `装配守门：voxel.js 零玩法词`：源码 grep `/hunger/i、饥饿、耗竭、饱和、exhaust、saturat、HungerCore、eatPolicy` 全零命中（hunger-core.test 装配守门同款）——绿方实现缝时引玩法词即红（spec §9-2）。

## 2. 红因分类（引用 run-green.js `[red-cause]` 段，日志 `.scratch/t-h02-red.log`）

```
error_class_counts: {"ReferenceError":17}
verdict: 装具炸嫌疑(TypeError/ReferenceError)
```

**裁决表述**：机械分类的「装具炸嫌疑」在此是**预期红形**，非装具 bug——`__v` 桥接对
`setSprintPolicy`/`takePlayerMeters` 用惰性 getter（test/voxel.test.js T-G02 注释先例：
「红阶段引擎未实现，访问即得干净的 API 缺失红(ReferenceError)，绿阶段返回真函数」）。
17 条红全数命中该形，零 AssertionError。

**红自证过程中抓到并修掉的装具错（1 处）**：首跑出现 1 条 AssertionError「前置: 确被墙
挡住」——顶墙测试的地板只铺到 x=44，墙在 x=46，玩家先走出地板边缘坠落、从墙下绕过。
已修（地板延伸到墙下）。此为红方自证对装具的自检职责，属测试文件内修正，非改断言迁就。

## 3. 装具改动（test/voxel.test.js，既有断言零改动）

- `__v` 桥接扩两张惰性 getter 面：`setSprintPolicy` / `takePlayerMeters`（票面要求 5）。
- `touchSprint` 由值拷贝属性升级为 getter/setter 装具桥（onGround 同款形态）——否则测试
  写 `v.touchSprint=true` 进不了 physics 的词法名，触屏口径测不了。既有测试零使用、零波及。
- 新增本地装具：`runway`（平直跑道）、`fillLongPool`（长泳池）、`readMeters`（vm 域产物
  JSON 往返摊平进宿主域再断言——conventions §7.1 铁律 1/4；米表对象若直 deepStrictEqual
  会吃跨域原型假红）。

## 4. 给绿方的实现提示

1. **缝形照 spec §5.3 判定式逐字落**：`wantSprint = (keys['ShiftLeft']||keys['ShiftRight']||
   touchSprint) && (sprintPolicy ? sprintPolicy() : true)`；`spd0 = wantSprint ? PLAYER.sprint :
   PLAYER.speed`（js/voxel.js:310 现行行原地改）。flyMode 分支（:294-300）与滑翔分支零改动。
2. **sprintPolicy / 米表累计器是顶层 let**（可能被写面的绑定按 conventions §2.1 用 let；
   玩家段头注释白名单扩登记：新绑定写面=physics 自身 + setSprintPolicy 意图入口——票面要求 4）。
3. **异常容错 fail-closed**：判定式外包 try/catch，政策抛异常按拒绝计（测试 #6 钉死）。
   理由：门语义「低饥饿必须停」，答不出=未获授权走保守侧。绿方若判 fail-open 更当，须经
   派令方裁决改测试，不得偷改。
4. **米表采样点=碰撞结算后的实际水平位移**（帧末按 `pos` 增量进账，或轴向移动结算处取
   实走步长；墙挡帧进账 0——测试 #11）。疾跑米只在 wantSprint 真帧进账；swim 态帧进
   swimM（wade 判据复用 physics 既有 `wade` 局部量，蹚水不进）；起跳两处计一次：
   `Space+onGround` 起跳与 autoJump 触发（:493-496），起跳时刻 wantSprint 真→sprintJumps
   否则 jumps（两桶互斥，测试 #12）；flyMode 帧与 gliding 帧零进账（测试 #8/#15）。
   建议在 flyMode 分支外的移动结算段统一按帧进账，分支内不插桩。
5. **takePlayerMeters() 读即清**：返回 `{sprintM, swimM, jumps, sprintJumps}` 四键（形状
   被测试钉死，勿加 walkM——行走零耗竭无此桶）。
6. **vm 垫片不须引擎配合**：voxel.js 无 CJS 导出守卫，测试全走 `__v` 桥接（已扩列）。
7. **回归闸门**：既有 48 条全绿（本报告红跑 50 pass 已含）+ 四共享 physics 消费方
   （adventure/tank/arena/robot 等）npm test 全量；lint 零错。

## 5. 票外发现（如实登记，不扩票）

- **全量 npm test（t-h02-red-full 日志）**：2662 测 / 2644 绿 / 17 败——败项全数本票 17 红，
  其余全仓零波及（含并发线 T-H01 hunger-core 全绿）。[red-cause] 段的 `TypeError:3` 系
  通过测试**名称**含「TypeError」字样（mixBuckets/mode-registry 防御性测试名）被机械
  计数误收，非真实失败——失败清单（✖ 17 条）为本票红，别无他项。
- 并发线 T-H01 的 `test/hunger-core.test.js` 已在位（红），`js/hunger-core.js` 尚未落盘
  （其绿方施工中）——与本票无交联，全量 npm test 若见 hunger-core 相关红属该线进行中。
- 现行 test/voxel.test.js 原无任何疾跑速度直测（仅 fly/滑翔速度有断言）——本红补的
  「缺省恒真」锚同时填补了该回归空白。
- 未 git 提交（纪律遵守）；工作区未跟踪文件含并发线工件，未触碰。

## 6. 红测争议裁定记录（T-H02 绿方打回 2 条，2026-11-29 复验裁定）

绿方以实证打回 2 条红测，经复验**两条均成立，裁定为装具/前置缺陷**（红期 ReferenceError
先炸、未暴露到语义面），按绿方建议最小修，钉住的断言语义不变：

| # | 打回点 | 复验结论 | 修复 |
|---|---|---|---|
| 1 | 触屏同口径量测轴（原 :847） | **成立**——`touchMove.y=-1` 在 yaw=0 走 −z（physics 缝上游共享数学 `dz=-cosY·mf`），测试却量 `pos.x`，位移恒 0 且玩家坠出跑道 z 边 | 改 `touchMove.x=1`（+x 与 KeyD 同轴）；断言不变（缺省放行≈sprint / 拒绝回落≈speed） |
| 2 | 滑翔落地预算（原 :1071） | **成立**——`GLIDE.sink=-0.7`（T-G08 调参现行，源注释载旧值 −3.0/−1.2）；20→11 落 9 格需 ~771 帧，600 手数预算注定超时 | 预算改 `sinkFrames(9)` 派生（glide-anchors.js 锚，×2 余量，与既有滑翔测同款）；断言不变（落地后滑翔分支零米表） |

修复后 `test/voxel.test.js` 单文件全绿（exit 0，67/67——本票 17 红+2 锚全绿，既有 48 零
改动），`npx eslint test/voxel.test.js` 零错。教训登记：红期惰性桥接的 ReferenceError 先炸
会遮住装具前置错误——装具探针（量测轴/帧数预算）应按现行参数派生，勿按记忆旧值写死。
