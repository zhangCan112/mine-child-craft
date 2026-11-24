# T-W1 验收记录(红方主 · 2026-11-24)

票: docs/world-tuning-tickets.md T-W1(边缘几何权威与内容偏移 o)。分支 tw1, 施工卡 W1-00..W1-08。
本文件是票面证据的分支内落盘; 日志与探针脚本不入库(仓外留痕)。
引用纪律(解票须知 6): 一律「文件 + 函数名 / 锚名」, 不写裸行号。引用审计唯一来源: docs/world-tuning-deepening-audit.md。
性能口径: 全部数字为开发机(Intel Core Ultra 7 265K / Node v24 / Windows)同机同日实测, iPad 5 零实测。

## 1. 红线: 160² 默认档逐值零变化

- test/adventure-core.test.js 七场景快照锁(worldCells sha256, 七场景=家园/沙漠/雪原/沼泽/小镇/下界/副本): `npm test` 全量 0 fail,
  146 条全绿(含 T7 钉测族与 T-SEAM 系)。快照锁覆盖七场景建场逐字节, 即所有产线卡(W1-01..W1-07)在默认档 160 基准下建场字节级零漂移。
- 自证有牙: 快照翻转一格必变(装具内置), NCX=15 哈希必异于锁值(W1-00 落)。

## 2. 同源 grep(票面「字面量副本清零」)

- 守门测试: test/edge-geometry.test.js 的「W1-07 同源 grep」测试(绿)。10 个 pattern 扫 js/ 产线文本,
  非豁免命中 0 处(W1-07 前为 3 处: adventure-core.js advEdgeFrame 两处 WORLD_D 字面量、adventure-maps-core.js 门值注释清单——均已清零)。
- 允许面(蓝本 §2.7): ①权威区(adventure-core.js 内 ADV_EDGE_BASE 声明至 ADV_EDGE_GEOM 求值); ②adventure-core.js advEdgeCorner 系
  四角 post-pass 函数体(W1-06 裁决: advEdgeCornerNW 两轴深度恒等免改, 内容深度字面量属带建场局部字面量)。
  现存唯一豁免面命中: advEdgeCornerNW 函数体内的北深内容字面量一处。判据函数族(advEdgeProtectedAt/advEdgeHintAt/advEdgeTransitDirAt 等)
  不在豁免面, 保持 g 派生(W1-02 锁定)。

## 3. 越界写哨兵

- 机制: test/helpers/sized-world.js 的检查版 setBlockRaw 为**记账不拦截**(保留回卷
  语义, 越界写进账本不抛出), 零越界结论由显式 `oob()` 断言承担——账本非空即测试红。
- 零命中证据: test/edge-geometry.test.js 的「W1-07 全矩阵」六测试(160²/240²/480² × 全锁/强制全开)各自对两侧世界断言 `oob()` 为空, 全绿。
- 320² 档: 带等价与角区测试本身不查 `oob()`; 320² 的零越界结论由
  test/adventure-core.test.js 的 B1/B2 全图建场断言承担(全尺寸建场走完整管线, 越界
  坐标写不进世界即失配)。

## 4. T7 复核(T7_PERF=1, 同机同日, 对照架构文档 §1.4 参考读数)

协议与钉测一致: vm 独立 context 装载, 预热 2 次, 全量/禁带各 5 次取中位; 独立进程 3 轮:

| 轮 | 带建场增量倍率 ratio | 全量中位 medFull |
|----|----------------------|------------------|
| 1  | 0.701                | 651.7 ms         |
| 2  | 0.808                | 671.8 ms         |
| 3  | 0.793                | 682.0 ms         |

- 改前对照(架构文档 §1.4, 同机同日): ratio 0.783 / 0.776 / 0.797 / 0.786, medFull 670.7 / 667.7 / 660.7 / 677.0 ms。
- 登记基线 0.807 / 655.2 ms; 判定线 0.93 / 1500 ms(test/adventure-core.test.js T7 性能钉测)。
- 判断: 先复核基线——本轮读数与改前同分布(ratio 均值约 0.77 vs 0.785; medFull 均值约 668 vs 669), 无回归; 全部在线内; 不调阈值。
- 附带: T-W1 的带帧化与权威表派生无可测开销(第 1 轮 ratio 0.701 低于改前全部轮次, 属正常抖动区间)。
- 钉测本体 `T7_PERF=1 node --test test/adventure-core.test.js`: 146/146 全绿。

## 5. 东门镇界联动

- 钉测腿(全绿, 均在 146 条内): 门墩钉测「东带门墩门槛石化(G1b)」; T-SEAM-02 系(east 带式触发线主径/恒开/近前引导/门口开间建场几何);
  T8 触发线钳制钉测; T7 转正 P2(东栅栏/栈桩/告示牌保护)。
- `git diff` 不含 town-* 任何文件(town 系与进镇缝零改动, 逐卡核对)。
- 手玩腿: **待验**——需人在浏览器走查: 东门进小镇、四向越线传送、回程落点安全性(agent 不可执行; `node server.js` 本地 8080)。

## 6. 记录项(不修)

- 东向主路 46 格缺口为现网既有状态, 默认档保留, 不在本票修复范围(票面验收记录项, 需求线裁定); 非默认档补接主路归 T-W1c。

## 7. 裁决留痕(施工期红方裁定, 详见各卡提交消息与测试段头注)

- W1-06: cornerDeltaPair 装具改两阶段分类(big 侧全量收集后按象限逆映射); SE 精确同构撤销——南带饰件层
  rand(a,r) 相位随内容偏移平移, 角楔输入切片跨尺寸本质不同, 四象限统一阳性对照+象限并集零漏(原理归 T-W1c)。
- W1-07: 门系重绑结构线(东门系贴栅栏线, 北/南/西门贴带内缘)——变异基准表常量即三者同移; 160² 逐值同旧 d 锚。
- W1-08: 注释/文档收口(零行为, 剥注释逐字节比对自证); GLOSSARY 增「边缘几何权威」词条与派生口径改写(160² 现值留括注);
  ADR 0023(内容偏移 o 的单一权威与消费纪律)落笔, 编号实查 docs/adr 无撞号; maps-core 依赖句/接口行与
  scene-kit.js 接口行实查为先前卡已落地, no-op 不重做; 横幅补 ADV_TOWN_GATE_OPEN_Z/ADV_TOWN_WALL_ZONE/advEdgeCornerFrame
  等实缺符号; ADV_EDGE_BASE 非消费字段(gate.d/padD/signD)记账入表头注。
