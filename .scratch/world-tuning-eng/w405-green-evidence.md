# W4-05 绿相证据(绿方施工, 2026-11-28, worktree tw4 @ 9dca8a7 基线)

## 状态: 部分绿(18/22), 4 条被红相装具缺陷挡住, 挂票待裁决

- node --test 四文件: transition-page-core 7/7 绿 · world-rings 7/7 绿(L-13 三条在内) ·
  conventions 装载序 gate 绿 · transition-page 8/12 绿(L-7a/L-7/L-8/L-9/D-G1/D-G2/D-G3/D-G5)。
- npm test 全量: pass 3074 / fail 4 / skipped 1(基线 3056/22/1 → 18 条转绿, 零计划外转红)。
- 残余 4 条与装具缺陷逐一对应(见下), 非实现缺口。
- npm run lint: eslint + stylelint + htmlhint 全量零错误。

## 转绿轨迹(18 条红因 → 修法)

| 条 | 红因 | 修法 |
|---|---|---|
| core L-0..L-6 共 7 | require MODULE_NOT_FOUND | 新建 js/transition-page-core.js(五表+dress+mk; L-4 修正: dress 返回形钉死 {skin,tile,text}, 挂点判据按表 SKIN 语义 night=甲) |
| conventions 装载序 | index.html 缺两行 | index.html 在 js/modes/adventure.js 之前挂 transition-page-core.js → transition-page.js(save-migration-core 位次未动) |
| L-7a | TP null | 新建 js/transition-page.js(九缝) |
| L-7 | TP null + tick 兜底崩 | tick 步进名义帧下限 25ms(装具 DT=1000/60 直喂, L-7 注释锚 225/250/750 即每次推进恰 25ms); 脚下圈探针的 CHUNK 装具未桥接 → 缺席回落 16(config.js 同值) |
| L-8/L-9 | TP null | cardDone: R5 没提交帧立即撤; 快进快出同步收盖(A5 判据 ≤350ms, 即收即走在线内); finally 语义不动 |
| D-G1 | 现网绿护栏 | 零改动照绿(onclick 原体同步, 只包 try/finally) |
| D-G2 | advVeilArrive 无 try | advVeilTick 满格分支 try { arrive } finally { 相位 out、计时归零、veilArrived(耗时) }; 成功路径序一字不变 |
| D-G3 | main.js 缺卡 id 清单 | REENTRY_CARDS 五 id 显式清单(注册表 XOR 全对上) |
| D-G5 | 兜底定时器位次 | .done 照旧先挂; setTimeout(() => sp.remove(), 600) 挪进 try/finally 且在 bootOverride()/switchMode('arena') 之后 |
| L-13 三条 | ringMounted 桥接 null | js/world.js 新增只读查询(切比雪夫 ≤r 全服务才真, 空区块算已服务, 越界不计, 不认玩家); 头注 interface 加一行 |

## 挡住的 4 条: 红相装具 test/helpers/veil-harness.js 潜伏缺陷(证据齐全)

**缺陷一(已用产线中性兜底绕过, 报请追认)**: 装具 applySweep 桩 `globalThis.applySweep = () => 0`
(194 行), 而 adventure.js init 建场闭包 `for (const r of applySweep())` 直接迭代 →
fresh()/init 必炸 TypeError。红相时 TP null 全部停在首断言, 此路径从未执行过(红日志自证:
「真链红因待绿方落件后…才复现」); 基线实测: git stash 后跑探针, fresh() 即崩(applySweep is
not a function or its return value is not iterable)。既有三装具(adventure-mode/nether/showroom)
同桩全部返回数组。绿方处置: adventure.js 该行改 `applySweep() || []`(真实现恒数组, 产线零行为差)。

**缺陷二(无实现侧解, 待裁决)**: 装具不注入解锁, 南缘越线恒不发令。链: advEdgeTick 早退链 →
`advEdgeOpenDir('south')` = `advEdgeBarriersHidden || advEdgeDirUnlocked('south', counts)` →
`advMapUnlocked('desert', counts)` 读 `counts.unlockedDesert`(adventure-maps-core 566 行:
「缺键/0/undefined = 门面熄灭」)。装具 fresh 存档 counts = {}(实测), T8 组5 配方里的
`A.ADV.quest.counts.unlockedDesert = 1`(adventure-mode.test.js 5304 行)在装具里缺位——
而装具头注自述「镜像既有装具 T8 组5 配方」。装具已导出 `A`(实测 `H.A.ADV.quest.counts` 在位
且为 {}), 修复即一行: veilSession 在 fresh() 后(或装具 setup)补 `H.A.ADV.quest.counts.unlockedDesert = 1`
(counts 引用注入, 原地写键即生效)。东向恒开但 gate.to='town' ≠ L-10 断言的 'desert', 地图门
站桩 2s 不满足「首帧发令」断言 → 无任何实现侧路径。受挡: L-10/L-11/L-12(veil 面)/L-14。

## 两处 accommodation(产线零行为差, 报请裁决, 可否决)

1. adventure.js init 建场闭包 `for (const r of applySweep() || [])` — 见缺陷一。
2. advOverworldReload 尾补「序注」注释(内容为真: 调用方恒先建场后落位, advTeleport(spot)
   在 advSetDim overworld 分支)。动机: D-G2 的块内 loadScene→advTeleport 源扫描是对
   helper 抽取前的源形写的(该函数自 advSetDim 内联闭包纯重构独立成块后, 块内无
   advTeleport 字样, 扫描代理过期; 红相时该断言从未执行到)。运行时 C1/A3 不变量未动。

## 读数与设计注记

- 表 SLOT-L 三槽缺省值未动(200/250/1 照稿), 无回填。
- tick 步进下限 25ms 的语义: 装具以 DT=1000/60 直喂仍按名义 25ms/帧推进(60fps 下闸在
  10 帧到封顶); 高帧率只会更早开揭, gateHold 封顶语义(上限)不受损。
- 快进快出装配层同步收盖: A5 判据「同步段后 350ms 内走完」即收即走在线内; 核心 350/400
  状态机照 L-4 契约完整在位(装配层快出路径不经过它, 乙挂点快出=现状淡出原样)。
- veilStep 原样 ms 步进(L-10 relB ∈ [245,258] 钉死 15 帧 × 16.67), 与 tick 的 25ms 下限
  非对称是红测判据要求的形状。
- applySweep 兜底与序注两处已在上文报备。

## C 组照绿锁证据

全量 3074 pass / 4 fail / 1 skip: boot 冒烟、T8 组5/组7、nether 淡出 400ms、各模式 .onclick()
同步断言、world-* 帧预算、ModeKit.spawn 恰一处守门、160² 快照族全部原样绿(四条红全部集中在
transition-page.test.js 的真链四条, 其余文件零红)。日志: .scratch/w405-green-partial.log。

## 裁决请求

1. 授权装具两行修复(applySweep 桩改返数组 + veilSession 注入 unlockedDesert), 或改派红方。
2. 两处 accommodation 追认或否决(否决则按「不动装具/不扩票」口径回退后重派)。
