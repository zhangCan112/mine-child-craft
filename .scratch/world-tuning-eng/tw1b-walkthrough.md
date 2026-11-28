# T-W1b 回归走查记录(实现子边)

票:T-W1b 玩家数值对齐《我的世界》(实现子边)。
口径:**开发机源码数值推导,非真机体感**——iPad 5 真机与 PO 体感复验归复验子边(W1-1 落盘后另行开工),本文不冒充真机结论。
基线:分支 `tw1b`,红测试提交时的 `feat/world-tuning` tip(54e52dd);改前值 = 现仓 config.js(PLAYER.speed 5.0 / sprint 8.5),改后值 = spec §5.5.1 对齐值(WT-PLAYER-SPEED 4.317 / WT-PLAYER-SPRINT 5.612)。
怪物表口径:只读核对 js/mob-registry.js,不改(票面要求 4 红线)。

## ① 夜间逃跑余量(玩家 vs 最快地面怪)

最快地面怪(非 fly,js/mob-registry.js 全表实查):苦力怕 `creeper` speed 3.1(js/mob-registry.js:136);
次高 3.0 档共六名:骷髅蜘蛛骑士 / 凋灵骷髅蜘蛛骑士 / 蜘蛛 / 洞穴蜘蛛 / 末影人 / 嘎枝(js/mob-registry.js 全表程序实查:非 fly 且 speed===3, :66 / :70 / :73 / :75 / :106 / :138)。飞行怪最快末影龙 4.4、凋灵 3.8、幻翼 3.5、恼鬼 3.4、恶魂 3.2(spec §2.4.5 同口径)。

| 口径 | 改前(5.0 / 8.5) | 改后(4.317 / 5.612) | 变化 |
|---|---|---|---|
| 步行 − 苦力怕 | 5.0 − 3.1 = **1.9 格/秒**(比值 1.61) | 4.317 − 3.1 = **1.22 格/秒**(比值 1.39) | 余量收窄 0.68 格/秒(约 −36%) |
| 疾跑 − 苦力怕 | 8.5 − 3.1 = **5.4 格/秒**(比值 2.74) | 5.612 − 3.1 = **2.51 格/秒**(比值 1.81) | 余量收窄 2.89 格/秒(约 −53%) |

读数:改后步行 4.317 仍快于全部地面怪(最快苦力怕 3.1);飞行怪中除末影龙 4.4 外(幻翼 3.5、恼鬼 3.4、恶魂 3.2、凋灵 3.8)均慢于步行,与 spec §2.4.5 口径一致。对齐后玩家与怪物的相对速度更贴 MC 设计(spec §2.4.5 判「不随动、不改怪物表」)。夜间逃跑体感收窄是 PO 已知悉的对齐代价(P16 风险提示),复验子边承接真机确认。

## ② 滑翔赶路(GLIDE.speed = 5.0 不在四项内,不动)

规则形状:ADR 0016 滑翔水平操控 = yaw 同源速度、不享受疾跑——本票只算数,规则不变(js/config.js:83 注释同口径)。

| 口径 | 改前 | 改后 | 变化 |
|---|---|---|---|
| 滑翔 / 步行 | 5.0 / 5.0 = **1.00**(滑翔与步行持平) | 5.0 / 4.317 = **1.158**(快于步行 +15.8%) | 滑翔从「= 步行」变为「略快于步行」 |
| 滑翔 / 疾跑 | 5.0 / 8.5 = **0.59**(慢 41%) | 5.0 / 5.612 = **0.89**(慢 10.9%) | 与疾跑差距大幅收窄 |

读数:滑翔的赶路相对地位上升(+16% 快于步行、−11% 慢于疾跑,spec §2.4.5 同口径),「滑翔赶路比走路划算」的临界场景增多。ADR 0016 规则形状未动,数值属实现期可调(spec §2.4.5「知悉即可」),真机体感归复验子边。

## ③ 追击时怪物是否另有加速系数(源码核实,spec 未核项)

**结论:无「追击状态」加速系数。** 怪物实际移动速度 = 怪表 `cfg.speed` × 至多一个乘数 `m.speedMult`,该乘数的唯一注入源是**巢穴副本波次强化**(逐实例、副本机制),与是否追击无关;追击与闲逛共用同一速度取值(除牧群/铁傀儡的**降速**档)。

证据链(文件:行,main 基线 54e52dd 同值):

- 巢穴怪/夜怪统一移动决策段:js/modes/adventure.js:1543 `const speed = (m.cfg.speed || 2) * (m.speedMult || 1);`(注释:波次强化走逐实例乘数,cfg 是共享表禁改);夜怪与巢穴怪共用此段(js/modes/adventure.js:1537-1538 家锚注释:夜怪 = 出生环点)。
- `speedMult` 唯一注入源 = 巢穴波次强化:js/modes/adventure.js:2878 `if (mult && mult.spdMult) m.speedMult = mult.spdMult;` 与 :2932(存档恢复),数值源 js/adventure-dims-core.js:272 `spdMult = Math.min(1 + ADV_DEN.WAVE_SPD_STEP * (n - 1), ADV_DEN.WAVE_SPD_MAX)`——随巢穴波次 n 递增的副本机制,非追击触发。夜间野怪不经此路径,speedMult 缺省 1。
- 铁傀儡 chase(追击)模式无乘数:js/adventure-core.js:2667-2669(mode: 'chase' 无 speedMult 字段);return 归位才有 0.6×(js/adventure-core.js:2675)——降速侧。
- 牧群怪闲逛 0.5×(ADV_HERD_AMBLE_MULT,js/adventure-core.js:2175,消费 js/modes/adventure.js:1724);恐惧逃窜走 advHerdStep 返回的 st.speed(js/modes/adventure.js:1707-1712)——均非追击加速。
- 索敌 = 实走距离搜索(Mobs.walkDist,js/modes/adventure.js:1545-1553),追击半径 ADV_NEST_AGGRO_R;无追击段独立加速逻辑(git grep "speedMult|spdMult" js/ 全量实查,注入点仅上述三处)。

推论:玩家改速后与怪的相对速度直接收窄(见①),**没有**「怪追击时加速补偿」兜底;夜间逃跑余量即上表数值。

## 引用 PLAYER 的测试文件留痕(票面源码挂靠点:以实查为准并在本票留痕)

改前 7 文件(`git grep -l "PLAYER\." -- test/`,基点 54e52dd):adventure-core / adventure-mode / combat-kit / held-item / math-build-world / updraft-core / voxel;
本票新增 `test/player-alignment.test.js`,现共 **8** 文件(改后实查,2026-11-24)。

## 红测试与自证

- 红测试文件:test/player-alignment.test.js(7 用例:四项值 + MC 比值档 + 偏离三项维持钉 + deployHeight 自洽锚钉)。
- 红自证:.scratch/run-green.js 机械分类(red-cause 段,conventions §7.4)= `{"AssertionError":5}`,verdict 断言红;2 条维持钉绿(证明夹具取改前实跑值正确)。红态日志留档 C:\Users\user\AppData\Local\Temp\opencode\tw1b-red-run.log(瞬态日志不入库,conventions §7.7)。
