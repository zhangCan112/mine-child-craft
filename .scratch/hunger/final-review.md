# 饥饿特性线 · 收口终审报告（final-review）

> 评审工 · 2026-11-29 · 派单：scrum-master（收口终审）
> 评审范围：`git diff 5595551...hunger-system` 全量 + 文档（11 提交 4802597..e1a4bdd；
> main 已前移至 78371a9，merge-base=5595551 与派单基线一致，`git merge-base` 实证）。
> 评审方式：只评审不施工。通读 spec/tickets/research/UI 稿四文档与全量 diff，
> 亲跑 `npm test`（2727 测：**2726 pass / 0 fail / 1 skip**，skip=T7_PERF 既有性能门）
> 与 `npm run lint`（eslint+stylelint+htmlhint **零错误**），抽查六份红报告与证据日志。
> 双轴：A 规范轴（对 conventions.md）/ B 规格轴（对 hunger-spec/tickets/UI 稿）。
> 严重度：阻断 / 应修 / 可议 / 备忘。

## 总结论

**有条件可合并**：核心数学、行为规则、数值表、缝与装配、存档四点、HUD 契约、模式隔离
全部落地且机器证据充分（2727 测 0 fail 亲证）；**无阻断项**。但存在 **4 项应修**
（1 项行为缺口 + 1 项文档失实 + 1 项 CSS 契约缺块 + 1 项验收记录无法在库核证），
建议合并前处理或由派令方明示豁免；另 2 项可议、2 项备忘。均非数学/回归缺陷，
修复面小（最大约 20 行）。

---

## A 规范轴（对仓库规范）

### A-1 [通过] hunger-core 纯核心纪律（conventions §1.2/§1.6/§1.7）

- **零 THREE·零 DOM·零墙钟·零裸随机**：js/hunger-core.js 全 206 行通读——dt 全注入
  （tick(st,dt,H,ctx)），rnd 注入且 `Math.random` 仅 1 处（L177 缺省回落位，RandCore
  同款口径，spec §5.1 明文允许）；无 Date.now/performance.now/document/window。
  机器证据：test/hunger-core.test.js:488-499「装配面: 零墙钟零引擎零 DOM」源码 grep
  断言 + :501-509 孤立 vm 装载零炸。
- **头注释 ==== 五要素**：js/hunger-core.js:2-39 齐备（模块名/层/职责/interface/依赖/
  可测性声明），conventions.test.js 横幅守门全绿（在 2727 测内）。
- **-core 必配同名单测**：test/hunger-core.test.js 41 测 ✓。
- **参数全注入（不直读 config）**：核心无 config 引用；换表换行为有专测
  （hunger-core.test.js:466-477）。

### A-2 [通过] voxel.js 引擎缝——引擎不知玩法（conventions §1.6，spec §9-2）

- 缝段（js/voxel.js:261-282/315-338/427-428/541-551）命名全为引擎语汇
  （sprintPolicy/takePlayerMeters/sprintM/swimM/jumps/sprintJumps），零 hunger/饥饿/
  食物字样。机器证据：test/voxel.test.js「装配守门: voxel.js 零玩法词」源码 grep 断言
  （hunger/饥饿/耗竭/饱和/exhaust/saturat/HungerCore/eatPolicy 全禁）。
  本人对 voxel.js 全文扫描：唯一「吃」命中是 L404 滑翔注释「不吃重力」（滑翔线既有
  文本，非本特性引入、非进食语义）——误报，在案。
- 顶层新绑定（sprintPolicy/sprintM/swimM/jumps/sprintJumps/setSprintPolicy/
  takePlayerMeters）全仓唯一声明（本人脚本扫描 14 处声明点逐一核对），无共享词法
  环境重名；boot 冒烟全绿佐证。
- 玩家段头注释白名单扩登记（voxel.js:210-215 diff）✓；flyMode/滑翔分支零改动
  （voxel.test.js 两分支专测在）。

### A-3 [通过] 加载序与文件账（conventions §2.1，spec §5.5）

- index.html:402 `js/hunger-core.js` 居 campfire-fx-core 之后、place-kit/adventure 之前；
  机器证据：test/hunger-core.test.js:525-533 顺序断言 + boot 冒烟文件计数双向。
- 新 js 文件恰 1 枚（hunger-core.js）；mode-registry.js 零改动（diff 面实证）；
  mode-kit 家族扩 mkHungerBar/mkHeartsBar（导出面/头注释 interface 同步，mode-kit.js
  头注释 diff 与 :1895-1898 导出行核对）。

### A-4 [通过] let/const 顶层纪律（conventions §2.1）

- voxel.js 新绑定 `let`（physics 帧内写）；adventure.js 新绑定：可变状态
  （advEating/advEatT/advEatSlot/advEatKey/advHungerBar/advHeartsBar/advVitalRow）
  全 `let`，常量（ADV_EAT_BITE_S/advHungerBeat/advEatVisualCbs）全 `const` ✓。

### A-5 [通过] 测试装具纪律（conventions §7.1/§7.2/§7.4）

- 假 DOM 一律 mkEl：mode-kit.test.js mkTagDoc（:1834）透传 `mkEl`；adventure-mode/
  showroom 走既有 fake-dom 装具；无自定义元素工厂（conventions 守门绿佐证）。
- vm 三铁律 + JSON 往返宿主侧：voxel.test.js readMeters（:795-797）
  `JSON.parse(JSON.stringify(...))` 宿主侧摊平 ✓；adventure-mode 存档读档
  `JSON.parse(mem.get(...))` 宿主侧 ✓。
- 红因分类：六份红报告全部引用 run-green.js `[red-cause]` 机械段（AssertionError
  计数 + 失败清单），零手写红因；装具炸≠断言红口径执行到位。
- 跳过/弱断言扫描：新增 10 个测试文件 0 skip / 0 todo / 0 占位断言（本人 grep）；
  全量唯一 skip = adventure-core.test.js:3023 T7 性能门（既有，T7_PERF=1 环境门控，
  与本特性无关）。

### A-6 [应修] ADR 0030 / GLOSSARY 声称的 player-state-seam 文档同步与守门口径失实

- **事实**：docs/player-state-seam-design.md（135 行）零处提及 setSprintPolicy /
  takePlayerMeters / sprintPolicy / 米表 / 疾跑政策（本人全文扫描 6 关键词全 0）；
  git log 该文件最后修改 = becf29a（饥饿线开工之前）。
- **要求出处**：hunger-spec §5.3「玩家状态缝设计文档（docs/player-state-seam-design.md）
  同步更新归 T-H06」；hunger-tickets.md T-H06 要求 3 同文。
- **失实声明两处**：docs/adr/0030:41「voxel.js 玩家段头注释白名单已扩登记,
  docs/player-state-seam-design.md 同步」；GLOSSARY「疾跑政策缝」词条同句。两处均
  声称已同步——未发生。
- **附带失实**：ADR 0030:42 与 GLOSSARY 词条 _Avoid_ 称「模式层零裸写,
  test/conventions.test.js 守门断言把口」——conventions.test.js:137 守门正则为
  `(?<!\.)\b(yaw|pitch|onGround|flyMode|gliding)\s*(?:+=|-=|*=|/=|=)`，**不覆盖**
  sprintPolicy/米表五绑定：模式层直写这些绑定无机器守门（当前行为靠评审与约定）。
- **修复建议**（二选一，≤20 行）：① 补做同步（player-state-seam-design.md 交付清单/
  白名单段登记新绑定与两意图入口）+ conventions 守门正则扩列五绑定；② 或改 ADR 0030
  与 GLOSSARY 措辞，如实写「头注释白名单已扩、seam 设计文档未同步/守门不覆盖新绑定」。
  严重度：应修（文档诚实口径是本仓红线级文化，ADR 是不可逆决策的存证）。

### A-7 [可议] 红绿提交粒度混合（工程纪律）

- 逐笔核对 `git log 5595551..hunger-system`：T-H02（655f4d2 红→f4c15a8 绿）、
  T-H03（9a1c0fe 红→bbdc9ce 绿）为规范的红/绿分离提交；**T-H01**（c1047c7 红测+
  实现同笔，红证据仅 .scratch 日志 t-h01-red*.log）、**T-H04**（红测被并发 T-H05
  红提交 3d42e44 扫入 adventure-mode.test.js；items-core/adventure-core/audio-registry
  红断言落在绿提交 4be2124 内）、**T-H05b**（7b75671 红绿同笔）为混合粒度。
- **缓和证据**：红先行**实质**成立——六份红报告 + 红日志（[red-cause] 断言红分类）
  证明红测先于实现写就并跑红；t-h04-red-report.md §5-1 如实申报「提交归属乱账报
  派令方裁定」；tickets 终态表明写「联合绿定」；仓内 main 历史存在「红转绿」单笔
  先例（41f187f 等）。红测断言未被改弱（弱断言扫描 0 命中；f4c15a8 对 voxel.test.js
  的改动仅为装具/注释修正：touchMove 量测轴、throw 换行、sinkFrames 派生窗——
  逐 hunk 核对，非断言弱化）。
- 结论：实质纪律成立、提交归属不整齐且已申报。登记可议，不判违规。

### A-8 [通过] .scratch 证据链完整性（conventions §7.7）

- `.scratch/hunger/` 六份红报告（t-h01/t-h02/t-h03/t-h04/t-h05/t-h05b）+ spec/
  tickets/recon-codebase/ui-hud-spec 四施工件 + 70+ 份红/绿/全量/lint 日志，随各票
  收口 commit 入库（4802597/4be2124/7b75671 diff stat 实证），无未跟踪窗口。
- 引用卫生：docs/ 权威位（hunger-spec/hunger-tickets/mc-hunger-research/
  design/hunger-ui-spec/adr 0029/0030）均已落盘并在 docs/README.md 登记（diff 实证），
  conventions 文档指针零死链断言绿（在 2727 测内）。

---

## B 规格轴（对票文）

### B-1 [通过] §3 行为规则与 §4 数值表——六关键数值全对（research 唯一权威）

| 数值 | spec/research | 实现 | 证据 |
|---|---|---|---|
| 耗竭结算阈值 4.0（减 4 保溢出 D1） | §1/§3.1 | HUNGER.exhMax=4.0；settle 循环 | js/config.js:172 · js/hunger-core.js:75-85 · 单测 5 条 |
| 疾跑 0.1/米 | §2 表 | HUNGER.runExh=0.1 | config.js:186 · 40m=半格单测 |
| 自然回血 ≥18 每 4s（D2 单判据） | §3 | regenMin=18/regenBeatS=4 | config.js:167-168 · 17 不回血/18 回血单测 |
| 简单难度饿伤下限 10HP | §4 | starveFloorHp=10 | config.js:177 · hp=10 拍跳过+无积债单测 |
| 进食长按 1.6s | §6 | HUNGER.eatS=1.6 | config.js:179 · 长按完成/轻点零消耗单测 |
| 面包 5/6 | §7 表 | bread food:5 sat:6 | js/items-core.js（食物段 diff）· items-core.test 数值表 |

- HUNGER 表 24 键与 spec §4.1 逐键一致（config 键集守门测试 + 本人对照）；
  12 食物 food/sat/heal/sick 与 §4.3 逐行一致（含 D4 推导值†标记与注释）。
- D1–D17 代行裁定逐条核对：D1 保溢出✓ D2 单判据✓ D3 快速回血替代普通拍✓
  D4 推导值†✓ D5 heal10+饱腹例外✓ D6 sick0.8→+3.0✓ D7 受击过甲/环境伤零耗竭✓
  D8 玩家直接破坏/级联不计（T-H04 补票修蓄力链漏挂：place-kit onBreak 钩三路收拢）✓
  D9 长按+触屏统一（轻点不进食）✓（进度可见例外见 B-2）D10 体验馆政策关+bypassFull✓
  D11 滑翔/飞行零米表✓ D12 千分位量化✓ D13 短名三键✓ D14 mute 饿伤+一次性提醒✓
  D15 死亡两路径重置/回家睡觉不重置（advHungerReset 调点仅 advPlayerDied 两处）✓
  D16 应用层纯核心✓ D17 恒显✓。

### B-2 [应修] spec §3.6/D9「进食进度可见」未实现——advEatFraction 零消费

- **票文**：hunger-spec §3.6「**进度可见**：复用挖掘蓄力进度环观感形态」；§0.2-D9
  「进度可见是 6 岁可用性底线」；hunger-tickets T-H04 要求 3「进度 1.6 秒（复用挖掘
  进度环观感形态）」；ui-hud-spec §5.5-1「进度语义归准星蓄力环（D9 复用挖掘环）」。
- **事实**：`advEatFraction()`（js/modes/adventure.js:4241-4243）已定义并导出
  （:6290），但**全仓零消费**（本人扫描：仅定义/注释/导出三处命中）；`advEatTick`
  （:4263-4281）不驱动进度环；挖掘环 `advRingSet`（:5005-5024）唯一接线是
  PlaceKit `ring: advRingSet`（:3911，挖掘蓄力链）。进食 1.6 秒期间**无任何视觉进度**
  （仅 eat_bite 每 ~0.4s 听觉反馈部分缓解）。
- **成因**：t-h04-red-report.md §6-3 明写「不设新断言」——红方未钉、绿方未接，
  双方漏钉（红测覆盖面 vs 票面验收项的唯一实质缺口）。
- **修复建议**：advEatTick 推进段挂 `advRingSet(advEatFraction())`，取消/完成/
  拒吃三路 `advRingSet(-1)`（约 5 行，复用现有环与读数 API，零新 DOM）；或派令方
  明示豁免并回填 spec 口径。严重度：应修（spec 点名的可用性底线；非数学缺陷）。

### B-3 [应修] UI 稿 §6 窄屏 @media 块未落（CSS 实值硬契约）

- ui-hud-spec §6「窄屏（<560px 视口，iPad 竖屏以下）双条纵向堆叠居中」给出
  `@media (max-width: 559px) { .pairbar { flex-direction: column; … } }` 照抄块；
  §7 头注「类名/CSS 实值/art/键名是硬契约」。
- **事实**：css/style.css 无 559px 媒体查询（本人扫描 `includes('559')`=false）。
  影响面：<560px 视口下心条 312px+鸡腿条 207px=519px 不收缩，space-between 溢出
  （主目标设备 iPad≥768px 不受影响；红测 css 类面断言未锁该块，故漏网）。
- **修复建议**：style.css 补 4 行照抄块（或派令方明示手机视口不在目标域并回填 UI 稿）。

### B-4 [应修] T-H06「验收锚走查记录」无在库可证证据

- hunger-tickets T-H06 验收判据末条「`npm test` 全绿 + `npm run lint` 零错误 +
  **验收锚走查记录（回执附）**」；hunger-spec §1/§8 要求 node server.js 手工走查
  验收锚全链（掉条→失疾跑→饿伤 10HP 停→长按进食回条回血→存档往返→死亡重置）
  与零波及清单抽验。
- **事实**：`.scratch/hunger/` 全部为 Node 测试日志与红报告，无任何浏览器走查记录
  （本人对 .scratch/hunger/ 全文件「走查/server.js/手玩/验收锚」扫描，命中均为
  文档引用与测试文件头注释，非执行记录）；spec 收口注记与 tickets 终态也仅声称
  「2727 测 0 fail + lint 零错」，未声称走查完成。
- **判读**：走查记录按票面应「回执附」——回执走派令方信道，本岗无法证伪；但
  T-H06 已标 ☑ 而在库无证。**建议**：派令方核对该回执是否附走查记录；未执行则
  安排 PO/人腿走查后再合（行为面已有 2727 测机器证据，人工走查是最后一道闸）。

### B-5 [通过] §5 缝与装配 / §6 存档四点 / §3.8 模式隔离

- **喂序**：advEatTick→advHungerTick 插环境伤结算段之后、advBubbles.update 之前
  （js/modes/adventure.js:6090-6095 diff，与 spec §5.4 指针位一致）；HUD 喂点
  hearts/hunger 居 advArmorBar.update 邻位（:6097-6100）。
- **漏斗**：饿伤走 `advEnvHurt(HUNGER.starveHp, null, {mute:true})` 原值直扣
  （下限由核心拍跳过保证，模式层零第二下限）；回血双账本 + maxHp 钳
  （:652-658 装配段）；受击采样 advHitPlayer 头部（:1315）；命中采样 advMelee onHit
  （:1205-1207）；破坏采样 PlaceKit onBreak（:3865-3869）。
- **存档四点**：payload（advJournal :392-394）/ defaults 三 null（:250-252）/
  encode typeof 三问+量化（:275-279）/ decode 钳域+sat≤hunger+老档回落 20/5/0
  （:293-306）；init 灌账+节拍清零（:5872-5880）；死亡两路径 reset+flush 顺带覆盖
  （:1941/:1960）。单测覆盖往返/量化/老档/坏值/不变式/累加器不进档（6 测）。
- **清理收口**：cleanup 摘缝 setSprintPolicy(null)（:5936）+ 三件 dispose +
  advVitalRow.remove()（:5950-5958）；init 重进防残幂等（:5769-5786）。
- **模式隔离**（零行为变化证据三面）：① diff 面排除法——js/modes/ 仅 adventure.js
  与 showroom.js（政策一行）改动，build/arena/focus/math/robot/tank-range 及
  mode-registry.js 零改动（diff stat 实证）；② 守门测试——「T-H03/T-H05/T-H05b
  模式隔离」三测扫六壳零 hungerbar/healthbar/pairbar/hunger 引用；③ 全量回归
  2727 测 0 fail（含建造/竞技场/训练营/坦克/数学岛全套既有测试）。体验馆：
  政策关零 tick 零门控零饥饿条 + 心条照常 + bypassFull（showroom-mode.test 五测）。

### B-6 [通过] §7 MC 差异登记表 22 条如实落地（抽验）

抽验 #1 固定简单档（starveFloorHp 唯一下限语义）/ #3 D3 快速回血口径 / #6 腐肉
一次性 +3.0（无状态效果系统折算）/ #7 heal10 直回无吸收 / #13 饱腹例外仅金苹果
（heal 字段即例外，库内唯一）/ #16 双音效 eat_bite/eat_done（burp 并入 eat_done，
audio-registry.test「eat* 恰两枚」断言）/ #19 千分位量化 / #20 回家不重置 /
#21 体验馆 hunger:false+bypassFull / #22 HUD 归 UI 稿（A 案落地）。儿童适配三裁定：
简单难度饿伤 10HP 停✓、体验馆豁免✓、触屏统一长按（轻点不进食）✓——均有专测。

### B-7 [通过] 七票验收判据逐票核对（红测覆盖面）

- T-H01：§3 各块数学全量 41 测（含 §3.1 五判据/速率换算/双节拍/饿伤下限/canSprint/
  eatPolicy 五分支/norm）✓；boot 冒烟 script 行 ✓。
- T-H02：政策三态/立即中断/米表读即清/顶墙实际位移/两桶互斥/autoJump 计入/swim-
  蹚水分桶/飞行滑翔零累计/确定性/零玩法词守门/既有断言零改动（f4c15a8 test 改动
  逐 hunk 核对为装具修正）✓。
- T-H03：19 红 3 锚全绿（账本/tick 链/回血饿伤/门控/存档四点/死亡/提醒/体验馆/
  临时 HUD 行）✓。
- T-H04：两路同口径/取消四面+sick 两分支/音效/视觉缝/存档联动/破坏补票 ✓——
  唯一漏钉=进度可见（B-2）。
- T-H05：契约矩阵全绿（19='hfffffffff'、7='xxxxxxhfff'、h=7 无脉冲=PO 终值、
  lowAt 注入、签名节流、pop、lowcore、css 类面、模式隔离、体验馆零 DOM）✓。
- T-H05b：15 心矩阵/hpCeil 取整/右端先空镜像/hp-low≤4 含边界/互不串/❤️ 退役两处/
  体验馆心条照常 ✓。
- T-H06：GLOSSARY 四词条+双向计数断言（2727 测内绿）/ADR 0029+0030 编号正确
  （0028 之上单调）/docs README 登记零死链/终跑 2727+lint 亲证 ✓——例外：缝文档
  同步缺失（A-6）与走查记录（B-4）。

### B-8 [通过] 代行裁定终值表（spec §0.2 + UI 稿 §9.2）与实现一致

UI 稿 §9.2 六项终值全兑现：U1 A 案双票拆分（7b75671）✓ U2 ❤️ 两处退役✓
U3 pop 缝 T-H04 发（advOnEatVisual 完成恰一次）/T-H05 消费（pop() 一行）✓
U4 气泡条 96→124px 让行（css/style.css:156 diff）✓ U5 左端先空排空方向
（research §8.1 口径，红测矩阵钉死）✓ U6 心条喂实体账 advGetPEnt().hp（:6098）✓。
PO 施工期追加裁定三处（排空方向/低饥饿脉冲≤6/hp≤4 剧烈抖动）均已回填 UI 稿并在
实现落地✓。

### B-9 [可议] 三项进食 PO 口头裁定未回填 spec（连吃/攻击重置/受伤不打断）

- 实现含三处代码注释标注「PO 裁定」的行为：按住吃完自动续吃下一件（BE 行为近似，
  js/modes/adventure.js advEatFinish 尾段）、主动攻击重置进食（:6155 advEatCancel）、
  受伤不打断进食（取消清单无受击项）。三者均合 MC 正典方向且 t-h04-red-report §6
  曾列「待裁决」。
- 缺口：spec §7 差异表 22 条与 §3.6 取消清单未收录这三项裁定（spec 头部「PO 追加
  裁定三处已回填」指的是另外三处视觉裁定）。建议派令方确认后回填 spec/tickets
  一行归档（避免裁定只活在代码注释里）。可议：行为本身无违票，纯登记完备性。

### B-10 [备忘] D14「首次 ≤6」跨沿解读与 spec §4.3 † 标注滞后

- D14 提醒按「跨沿」实现（advHungerPrev≥sprintMin 且现<sprintMin 才响，读档已在
  ≤6 不响）——红测钉死、对「首次」的合理解读（读档即响反而打扰），登记备查。
- spec §4.3 生肉/熟羊肉 sat 仍标「待正典页补取证核对†」，而 research §7.1（同日落盘）
  已三层交叉核验收口——spec 表滞后于自家数值权威，建议下次正当变更时顺手回填。

---

## 亲跑验证记录（不臆测）

| 命令 | 结果 |
|---|---|
| `npm test` | tests 2727 / pass 2726 / **fail 0** / skipped 1（T7_PERF 既有门）/ 254.6s |
| `npm run lint` | eslint ✓ + stylelint ✓ + htmlhint ✓ **零错误** |
| `git merge-base main hunger-system` | 5595551（与派单基线一致） |
| 全局名冲突扫描（14 新绑定） | 每名恰一声明，零碰撞 |
| voxel.js 玩法词扫描 | 零命中（唯一「吃」=既有滑翔注释「不吃重力」） |
| 弱断言/跳过扫描（10 新测试文件） | 0 命中（唯一全量 skip 为既有 T7 性能门） |
| player-state-seam-design.md 关键词扫描 | setSprintPolicy/takePlayerMeters/米表/疾跑政策 全 0（A-6 证据） |
| advEatFraction 消费面扫描 | 全仓零消费（B-2 证据） |
| style.css @media 559 扫描 | 不存在（B-3 证据） |

## 结论与路由建议

- **可合并（有条件）**：阻断 0 / 应修 4 / 可议 2 / 备忘 2。
- 应修四项按优先级：B-2 进食进度环接线（~5 行）→ A-6 缝文档同步或措辞更正
  （≤20 行文档）→ B-3 窄屏 @media 块（4 行 CSS）→ B-4 走查记录核对（派令方动作）。
  前三项均可单票小卡处理；第四项是流程闸门非代码。
- 修复路由归派令方裁定（本岗只评审不施工）。
