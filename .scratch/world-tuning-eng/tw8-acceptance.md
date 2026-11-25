# T-W8 验收记录(tdd-engineer 主, 红方主人)

票: docs/world-tuning-tickets.md T-W8「自动跳误触发修复: 出门顿跳(X26)与同源误触发」。
分支 tw8(基点 94af268 = feat/world-tuning tip)。产线落点: js/voxel.js physics 自动跳条件(原 :493-494 及其注释块 :489-492)。
本记录按步更新断点; 瞬态运行日志(.scratch/tw8-*.log、out-*.txt、tw8-k1-diff.mjs)不入册(conventions §7.7 第三类), 数字录于本记录。

## 断点表(续跑用, 按步更新)

| 时间 | 状态 |
|---|---|
| 红前 | 图谱已建(worktree 全量); 票面初版+诊断报告+回归草稿已读; 分支核 tw8 @ 94af268 现场净。 |
| 红 | 四条测试并入 test/voxel.test.js 自动跳段; run-green.js 红态自证 exit 1、AssertionError=3(断言红, 非装具炸); log=.scratch/tw8-red.log(不入册)。 |
| 基线探针 | signal exit 10(RED 8/8)→ out-tw8-base-signal.txt; k1 A1 exit 0 runs=6480 过5411/未过1069 → out-tw8-base-k1-A1.txt; k1 F1 exit 0 runs=2592 过2190/未过402 → out-tw8-base-k1-F1.txt。均 X9_OUT 落盘, 未覆盖诊断岗 out-base-*。 |
| 红态提交 | b87babf「world-tuning T-W8 红态: 自动跳误触发回归并入 voxel.test.js」(仅 test/voxel.test.js)。 |
| 放行 | 经理独立复核通过(复跑红: 52 项 / 49 过 / 3 败, AssertionError=3 无装具炸; k1 基线与诊断逐项一致), 放行派绿。派令含限流纪律(撞频率型=落断点后暂停; 撞 5 小时上限=直接停)。 |
| 绿已派 | implement-engineer 新起 ses_df00785e3ffe4U206wAKcAGBzs(前台阻塞派发); 绿方未撞限流, 一次完工回执。 |
| 绿回执核 | diff 仅 js/voxel.js +14−2(E 语义逐字: 受阻复核 STUCK_RECHECK_STEP=0.05 + 沿受阻轴探固定 0.45 不再除 len + 注释改写); test/ 零改动; 绿方自跑 voxel 52/52、全量 2700/2699 过/0 败/1 跳过、signal exit 0。 |
| 本岗独立复跑 | voxel 52 项 / 52 过 / 0 败(tw8-green-voxel.log); lint 暴露 1 错=test/voxel.test.js:416 超长行(红态 b87babf 既有, 本岗产物该修就修): 守卫断言与 const b drive 行拆行, 语义零变, lint 归零。 |
| 提交① | e59f56d「world-tuning T-W8: 自动跳误触发修复 出门顿跳X26旧号X9与同源两类」(js/voxel.js + test/voxel.test.js; 逐文件显式 add; 无 BOM / LF / 收尾换行核过)。 |
| 变异自证 | 三处各跑 node --test test/voxel.test.js 后 git checkout 还原: M1 去受阻复核→门洞条回红(AssertionError=1, log tw8-mut1-noRecheck.log); M2 探测方向改回输入方向(=诊断 G)→门洞+墙端回红、轻推仍绿(tw8-mut2-inputDir.log); M3 探测距离写回除 len→轻推条回红(tw8-mut3-divLen.log)。三处均承重, 对应关系=诊断根因 c / b / a。 |
| 信号复跑(不带 X9_FIX) | signal exit 0, VERDICT controls=OK, X9 misfire runs=0/8 GREEN(含桌面 autoJump=off 120 次过门 0 起跳、票外两类轻推 12 档/墙端 0-85° 全零)。climb exit 0 两行各 105/105(CLIMB-OPENSKY / CLIMB-CEILING, 各 "runs with 2+ jumps=0 | none missed")。 |
| k1 对拍 | 修复后 A1 过5415/未过1065(exit 0)、F1 过2190/未过402(exit 0)→ out-tw8-fix-k1-*.txt。逐格对拍(.scratch/tw8-k1-diff.mjs, 不入册): A1 rows=360 过了→没过=**0** / 没过→过了=4 / 都过但帧不同=39 / 全同格 5372(4 处 N2P 全部= slidein/slideinM × walk(m.30) × 对齐前, 即诊断指认基线贴墙连跳拖慢过门的那批); F1 = 0/0/0 零差异。与诊断预期 0/4/39、0/0/0 逐项一致。 |
| 全量门禁 | npm test: 2700 项 / 2699 过 / 0 败 / 1 跳过(T7_PERF 门控, 既有口径)/ exit 0, 231.7s; npm run lint: exit 0(eslint+stylelint+htmlhint)。对最终提交态(e59f56d, 变异已还原)跑。 |
| 工件入库 | 提交②: 诊断报告、x9-probe.mjs、fix-patch.cjs、fix-preload.cjs、回归草稿、本记录, 逐文件显式 add; out-*.txt 与瞬态日志一律不 add。 |
| 票级评审 | reviewer 两轴通过、综合通过、无必修; 应修 2 项(诊断报告 §3.1 away 档位补全 + M6 西向测试缺口), 备注 4 项(.scratch 免 lint 为已登记出入; M5 上界无守卫低优先级; 派令 M2 措辞; 实现零问题)。回执 tw8-review.md(未跟踪不提交, 属评审岗工件)。 |
| 追令施工(测试) | 补西向守卫测试(面西 KeyA 直撞 2 格高墙, 守 Math.sign(dx) dx<0 半边): 修复态 53/53 绿; 亲手注入 M6(sign(dx)→1)恰该条必红、其余 52 全绿, 已还原(log tw8-mut6-signDX.log 不入册)。提交③ 9fb3809。 |
| 追令施工(文档) | 诊断报告补全 4 处(§3.1 表 away 出门向现仓列补「≥ 9° 进不了门」、进门向三列各补「≥ 10° / ≥ 13°」档、L105 改逐方向逐档、§8 第 5 条同步), 数字逐格核过原始输出 out-baseline-fine.txt away 行(对齐 L12-17 / 对齐前 L42-47 / 现仓 L72-77); L4 本机 worktree 绝对路径脱敏为 worktree 名(对照 conventions §7 提交卫生: 非判据强制, 机器路径入库无跨会话价值, 该去就去)。提交④ 6d8e046。 |
| 追令收尾 | 西向守卫首条断言行超长(123>120)拆行修 lint(断言语义零变; M6 注入记录见上, 拆行不改语义故不重注), 提交⑤ 8b7214b。最终态: voxel 53/53 exit 0, lint exit 0。本票链至 8b7214b, 待经理并线。 |

## 红测试清单(已并入 test/voxel.test.js 自动跳段, 既有四条自动跳测试不动)

1. `physics: autoJump 出门顿跳回归(X26, 旧号 X9)——肩擦门框斜穿 2 格高门洞, 全程不起跳、脚底不抬高`
2. `physics: autoJump 前探距离不随摇杆推幅变大——轻推(推幅 0.2)直撞 2 格高墙不跳`
3. `physics: autoJump 墙端误跳回归——贴 3 格高墙斜走向墙的自由端, 不起跳`
4. `physics: autoJump 仍能爬 1 格台阶(阳性守卫)——轻推 0.2 / 斜 45° 推幅 0.6 / 头顶 3 格净空`

装具: 仓库既有 loadVoxel(vm 依序载 config.js + voxel.js)加 drive 助手(直写 touchMove/touchSprint,
= input.js joyMove 输出面; 起跳信号 vel.y === PLAYER.jump)。断言语义与诊断草稿逐条同。

## 红态输出尾部(run-green.js, [red-cause] 机械分类段)

- exit_code: 1; error_class_counts: {"AssertionError":3}; verdict: 断言红(AssertionError=3)
- 败 1 门洞: jumps=2 maxY=12.351; 败 2 轻推撞墙: jumps=6(连跳复现); 败 3 墙端: jumps=1(且 end.x−hx>47 通过, 证明走到端点才跳)
- 过: 守卫 4 + 既有全部。

## 转绿轨迹

| 测试 | 红态(b87babf) | 绿态(e59f56d) |
|---|---|---|
| 1 门洞 | 红 jumps=2 | 绿 |
| 2 轻推撞墙 | 红 jumps=6 | 绿 |
| 3 墙端 | 红 jumps=1 | 绿 |
| 4 阳性守卫 | 绿 | 绿 |
| 既有 48 条 | 绿 | 绿 |

## 变异自证逐处(诊断岗点名三处; 各变异后还原再跑下一处)

| 变异 | 回红测试 | 对应根因 |
|---|---|---|
| M1 去掉受阻复核 | 门洞(仅此一条) | (c) X 先于 Z 结算的残影受阻 |
| M2 探测方向改回输入方向 | 门洞+墙端(轻推仍绿) | (b) 沿输入方向探测盒伸出门墙层/探不到墙端 (=诊断 G 变体行为) |
| M3 探测距离写回除 len | 轻推撞墙 | (a) 双重归一 0.45/推幅 |

## 产线改动面(提交 e59f56d)

- js/voxel.js 唯一改动(+12−2): 自动跳条件改为「受阻复核(帧末位置沿输入方向挪 STUCK_RECHECK_STEP=0.05 仍撞) + 净空探测只朝受阻轴探固定 0.45(hitX→Math.sign(dx), hitZ→Math.sign(dz), 不再除 len)」; 上方注释块同步改写(残影受阻/双重归一/贴框横滑三因写明)。
- test/voxel.test.js: +4 条(上清单), 守卫两条超长行拆行修 lint, 断言语义零变。
- 硬边界自查: 未动偏离四参数 / PLAYER 表 / input.js / stepMove 结算顺序 / 未加冷却帧 / 桌面端(自动跳关)由 signal 桌面对照(120 次 0 起跳)与全量测试背书。
- 与诊断 E 草图的偏离(绿方回执申报, 本岗核可): 0.05 提取为命名常量(派令要求); 注释由行内改为块注(语义逐字保留); 数值与语义零偏离。未采用 F(自身列净空, 票级评审定), 未做内角归一(未测, 见下)。

## 未测项与待验项(不标已验)

- **iPad 真机观感归 PO 复验(T-W2d 走查)**; 票收口待 PO 确认「出门顿跳已消失」, 本岗不宣布收口。
- **内角两轴同阻探测盒对角伸 0.64(比旧式略严)诊断岗未测: 判断=不补探针**——E 的内存实验已全绿(signal 8/8、20,088 次全量扫描、climb 105/105×2、k1 对拍、既有单测), 票面验收无此项; 经理已将其列进票级评审清单, 是否补探针由评审定。
- 键盘斜按(len=√2)探测距离 0.318→0.45 属预期(诊断提醒 3), 未单独测。
- 票面「过门帧数不同 43 处」按经理更正口径执行: 实为 0/4/39(没过变过了 4 + 都过帧不同 39, 合计差异 43); 本岗对拍实测 0/4/39 逐项一致。
- T-W2 线绿方同机跑测试的计时类偶发红: 本轮全量 0 败, 未遇。

## 票级评审应修对账(2026-11-25 追令)

- **M6(评审: `Math.sign(dx)` 硬编码 1 杀不死任何测试)→ 已补守卫**: 新增测试 `physics: autoJump 探测方向守卫——西向(dx<0)受阻不得朝 +x 探净空, 2 格高墙前不起跳`(面西 KeyA 直撞, 断言 jumps=0 / 不穿墙 / 不抬高)。注入 M6 亲测: 恰该条回红(AssertionError, 其余 52 全绿)→ 符号语义负半边有守卫; 注入后 `git checkout` 还原。真实代码 53/53 绿。
- **M5(评审: `STUCK_RECHECK_STEP` 0.05→0.4 杀不死任何测试)→ 裁定不补上界守卫, 取舍如下**: ① 下界方向有守卫(评审 M4: 0.05→0 杀 23+29 两条攀爬测试); ② 上界致死场景须构造「复核一步跨进可容身窄隙」几何(内角/窄隙族), 不在票面范围, 诊断实验也未覆盖——补守卫等于把未经验证的场景写成规格, 风险大于缺口; ③ M5 的后果方向是「误不跳」(可用性)而非「误跳」(本票要修的混淆源), 且 PO 手玩窗/iPad 复验覆盖实际走法。来由注释已写明两条约束(>ε 1e-4、<最窄可站立间隙 0.4 余量), 若日后 iPad 实测发现内角漏跳再立票。
- **诊断报告补全(应修 1)→ 完成**: §3.1 表 away 两行按方向与数值档补齐(出门向对齐 ≥6°/对齐前与现仓 ≥9°; 进门向对齐 ≥10°/对齐前与现仓 ≥13°, 现仓出门向原缺「≥ 9°」); L105 说明与 §8 第 5 条同步改逐档; 数字逐格核对 `out-baseline-fine.txt` away 行后落笔, 未引评审转述。设计线可据此订正组织者版走法说明。
- **备注 1(诊断报告 L4 本机路径)→ 已脱敏**: 对照 conventions §7 提交卫生, 判据只拦局域网地址/真实存档路径(本路径两者皆非); 但机器特定绝对路径入库无跨会话价值, 改写为 worktree 名 `world-tuning-x9`, 保留工件溯源。

## 提交链(本票)

1. b87babf 红态: 自动跳误触发回归并入 voxel.test.js(仅测试)
2. e59f56d 修复: 自动跳误触发修复 出门顿跳X26旧号X9与同源两类(js/voxel.js + test/voxel.test.js)
3. 64f7914 工件入库: 诊断报告 + 探针脚本 + 回归草稿 + 本记录
4. 9fb3809 评审应修(测试): 西向探测方向守卫(M6 缺口)
5. 6d8e046 评审应修(文档): 诊断报告 away 档位补全 + L4 脱敏 + 本记录对账
6. 8b7214b 收尾: 西向守卫断言拆行修 lint(语义零变)

并线(feat/world-tuning)不在本岗, 归经理调度; 收口 = PO 复验确认后由需求线翻票。
