# ADR 0030 · 引擎疾跑政策缝与动作米表:voxel.js 玩家状态缝的玩法中立扩面

日期:2026-11-29 · 状态:已采纳(scrum-master 代行 PO 拍板 P5, hunger-spec §0.1/§5.3;施工期 T-H02 落地, T-H06 落册)

## Context

低饥饿禁疾跑是饥饿系统**唯一必须动引擎的点**: 疾跑速度判定住在 voxel.js
physics(全游玩模式共享), 而引擎不知道玩法是分层红线(conventions §1.6——
引擎层不知道任何具体玩法)。把 `hunger >6 && !advEating` 硬编码进 physics
即破坏红线;绕开引擎在模式层截胡速度又不可行——速度切换发生在 physics
帧内, 模式层没有合法写面(玩家状态缝白名单纪律, docs/player-state-seam-design.md)。

既有先例: updraft 机制经 `read/solidOf` 全参数注入保持引擎中立(ADR 0017
PO 点名硬约束);滑翔翼绑定走 `setGliderEquipped` 意图入口(模式层唯一写面)。
本决策按同一纪律给 physics 开两个**中性的**注入缝——引擎只提供「询问政策 +
报读计量」的能力, 语义(疾跑许可/耗竭换算)全部归装配层。

## Considered Options

- **A. 双缝注入(采纳)**: ①疾跑政策缝——顶层 `let sprintPolicy = null` +
  `setSprintPolicy(fn)` 意图入口, physics 疾跑企图点改判定式
  `wantSprint = 企图 && (sprintPolicy ? sprintPolicy() : true)`;缺省 null=
  恒许, 与现行行为逐字等价, 其余模式零波及。②动作米表——physics 帧内累计
  `sprintM / swimM / jumps / sprintJumps` 四计数(**引擎中性词, 零玩法字样**),
  `takePlayerMeters()` 清零式读数(读即清, 装配层每帧恰消费一次)。
- **B. 引擎直读玩法状态(否决)**: physics 裸读 hunger/eating——违反引擎
  零玩法词红线, 且把模式私有状态焊进共享引擎, 建造/竞技场/坦克被迫背上
  饥饿概念。
- **C. 模式层轮询速度字段回写(否决)**: 模式层每帧读改玩家速度=绕过玩家
  状态缝白名单直写绑定(守门断言把口的面), 且与 physics 自身速度切换竞争
  同帧写, 时序不可靠。

## Consequences

- **fail-closed 容错口径**: 政策函数抛异常由 physics `try/catch` 捕获按
  **不许计**(wantSprint=false)——装配层政策故障不停物理帧、也不误放疾跑,
  门语义取保守侧;缺省 null=恒许是**装配缺位**的缺省(未接入饥饿的模式),
  与「政策在册但故障」的 fail-closed 是两条口径, 互不覆盖。
- **写面登记**: `sprintPolicy` 与米表四计数的写面=physics 自身(每帧判定/
  进账)+ `setSprintPolicy`/`takePlayerMeters` 两意图入口;voxel.js 玩家段
  头注释白名单已扩登记, docs/player-state-seam-design.md 已同步(扩面登记
  节)——模式层零裸写(现状); 守门断言(conventions.test.js「模式文件零直写
  玩家六绑定」)覆盖原六绑定, 新五绑定暂不在列(白名单登记+评审把口,
  扩列归后继票)。
- **米表语义边界**: swim 态帧位移入 swimM、蹚水(wade)不入;疾跑米=wantSprint
  为真帧的实际水平位移;起跳两处(Space 边沿/autoJump)按起跳时刻疾跑态分桶
  sprintJumps/jumps, 两桶互斥;滑翔与 flyMode 分支不累计(飞行恒 sprint 速度
  是现行建造语义, 不受政策影响)。引擎只给原始计量, 不做玩法换算(0.1/米等
  耗竭速率归 HUNGER 表, 消费在模式层 HungerCore.accrue)。
- **零波及证明**: 缺省恒真=既有全部模式物理行为逐字等价(T-H02 验收闸门:
  voxel/adventure-mode/tank/arena/math/robot 系共享 physics 的全部消费方
  回归全绿);饥饿是本缝第一个消费者, 将来任何「能不能做 X」的玩家门控
  (如疲劳/负重)复用同一政策缝, 不再开第二缝。
- GLOSSARY 词条「疾跑政策缝(setSprintPolicy)」是本决策的词汇落点。
