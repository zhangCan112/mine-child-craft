# T-H05b 红阶段报告 · HUD 心形生命条 + 镜像行（tdd 线 · 红方施工）

> 红方施工工 · 2026-11-29 · worktree：`1631a8\hunger-system`（分支 hunger-system，T-H01～05 已绿定）
> 票面：scrum-master 派单 T-H05b（PO 裁定加票；原 tickets.md 无此票，以派单为准）·
> 行为正典：docs/mc-hunger-research.md §8.1 · 视觉权威：ui-hud-spec §2 A 案成对改造/§3.1/§4.5/§7.1/§7.2
> 只碰测试文件（mode-kit / adventure-mode / showroom-mode / button-icons 四件），零 js/css/html 改动，未 git 提交。

## 0. 状态

- 红测落点：`test/mode-kit.test.js`（mkHeartsBar 契约段 9 测，mkHungerBar :1851 先例形态）+
  `test/button-icons.test.js`（工坊键守门 1 测）+ `test/adventure-mode.test.js`（文件尾 T-H05b
  接线段 5 测 + 装具桥接 1 行）+ `test/showroom-mode.test.js`（体验馆锚 1 测 + 装具桥接 2 处）。
- 自证日志：`.scratch/t-h05b-red.log`（四文件定向）、`.scratch/t-h05b-red2.log`（lint 修正后定向）、
  `.scratch/t-h05b-red-full.log`（全仓 2727 测）。
- 状态：**红已自证，待绿方施工**。

## 1. 红测清单（16 测 = 15 红 + 1 红阶段即绿锚）

### 红（15 条，全部 AssertionError 干净断言红——每测首行 typeof/存在性守卫，装具零炸）

| # | 文件 | 测试 | 钉住的语义 | 依据 |
|---|---|---|---|---|
| 1 | mode-kit | 心条形状 | 根 .healthbar + img.heart-cell ×15（tag=img·alt=""）+ mount 注入 + interface 三件套 update(hp,maxHp)/dispose/root（无 pop） | UI 稿 §3.1/§4.5/§7.1 |
| 2 | mode-kit | 值映射矩阵 | hp 七点矩阵：30 全满 / 29='f'×14+'h'（半心居满心右侧·处排空端）/ 20='f'×10+'x'×5 / **15（半数 HP）='fffffffh'+'x'×7** / 2 / **1='h'+'x'×14（半心居最左）** / 0.5→同 1（**1HP 向上取整**）/ 0 全熄——**满心靠左堆积·扣血右端先空**（与饥饿条左端先空互为镜像） | research §8.1 |
| 3 | mode-kit | 熄灭态 | off=满图+.off 零换图零第三张（气泡条 .off 同语言） | UI 稿 §4.5 |
| 4 | mode-kit | 签名节流 | 签名=hpCeil：29→28.6 同 hpCeil 连喂零 DOM 写（__classOps 观测），28.6→28 跨档才重画 | UI 稿 §7.1（mkHungerBar 先例） |
| 5 | mode-kit | 低血抖动 | hp≤4→根类 **hp-low** 挂上（边界含：4 挂·3.5 取整 4 保持）；>4（5）摘除；与饥饿条互不串（hp-low 不沾 hungerbar / sat-empty·hunger-low 不沾 healthbar，双条同屏类面各归其主） | research §8.1「≤4HP violently」+ 派单抖动面 |
| 6 | mode-kit | 低核档 | lowcore:true→根类 lowcore（降频不降形：hp-low 照挂·矩阵逐字同全量档）；缺省零类 | UI 稿 §6 照 T-H05 口径 |
| 7 | mode-kit | dispose 收口 | root 离树 + 重复 dispose 容错 | advHungerBar 同款 |
| 8 | mode-kit | 防御式解析 | btnIcon 工坊缺位构造+update 零炸、缺省 mount=doc.body、15 格骨架成立 | UI 稿 §7.1（F8 加载序） |
| 9 | mode-kit | css 类面 | style.css 八选择器（.pairbar/.healthbar/.healthbar img/.healthbar img.off/**.healthbar.hp-low/.healthbar.lowcore.hp-low**/body.adv-dim-town .pairbar/body.adv-dim-town.town-dialog-open .pairbar）+ keyframes **heart-shake** 在位；**互不串选择器门**（全 css 扫描：hungerbar 选择器禁 hp-low、healthbar 选择器禁 sat-empty/hunger-low） | UI 稿 §3.2/§3.5/§6 + 派单抖动增补 |
| 10 | button-icons | 心图标键 | BTN_PIX.**heart** 在册（HEART_ART 源画接线断言）+ btnIcon('heart') 非空；BTN_PIX.**heart_half** 新键钉死 + btnIcon 非空 | UI 稿 §4.5（T-H05 hunger_half 键测 :234 同形） |
| 11 | adventure | 接线·镜像行 | init 后 docBody 出现 **pairbar**（挂 doc.body）·**心条组第一子件(左)+饥饿条组第二子件(右)镜像序**·15 心初值全满·hp 变化驱动 update（7→'fffh'+'x'×11；0→全熄+hp-low 端到端） | UI 稿 §3.1/§7.2 |
| 12 | adventure | 低核接线 | IS_LOWCORE_TOUCH=true→healthbar lowcore 类；常规档零类（try/finally 还原不泄漏） | UI 稿 §6/§7.2 |
| 13 | adventure | 退役 | 主世界/下界 advHudLines 零 /❤️/ 且零 /生命/ 行（双分支）；镇内安静模式照旧只留横幅（TIDEA-12 口径不动） | UI 稿 §7.2 A 案移除两处 + §9-U2 |
| 14 | adventure | 收口 | cleanup 后零 healthbar **且零 pairbar** 残留（容器一并收口） | advHungerBar 同款 |
| 15 | showroom | 体验馆锚 | **心条照常装配**（进馆/update/退场三腿 healthbar 在位→不留 DOM）+ **零 hungerbar 保持**（T-H05 锚二本票不得破坏） | UI 稿 §3.5/§8 |

### 红阶段即绿（1 条守门锚，防绿期退化）

- `T-H05b 模式隔离`：build/arena/focus/math/robot/tank-range 六壳源码
  /healthbar|pairbar|mkHeartsBar/i 零命中（mkHeartsBar 住 mode-kit 家族=全模式加载零影响；
  零引用⇒永不建 DOM）。

## 2. 红因分类（run-green.js `[red-cause]` 段，机械生成）

```
定向(t-h05b-red.log / t-h05b-red2.log):  error_class_counts: {"AssertionError":15}
全量(t-h05b-red-full.log):               {"TypeError":3,"AssertionError":15}
verdict: 断言红(AssertionError)——15 红全数干净断言红，零装具炸
```

- 全量分账：2727 测 = **本票 15 红** + 2711 绿（含本票 1 锚）。`TypeError:3` 系**通过测试名称**
  含「TypeError」字样被机械计数误收（T-H02/T-H03/T-H05 报告同款先例），失败清单零 TypeError。
- 定向四文件：505 测 = 490 绿 + 15 红——既有测试零回归（T-H05 全部绿定测试原样通过）。

## 3. 裁决记录（本岗裁决 + 冲突登记）

1. **抖动增补 vs UI 稿「心条零动效」冲突——以派单+research 为准**。派单钉 research §8.1
   「生命 ≤4HP 剧烈抖动（Health 页原文 begins to shake violently）」；ui-hud-spec §5.3 末
   「心条零动效」与 §5.5-5「心条不挂任何循环动画」系该票落盘时无此增补的旧口径。本票红测
   钉 **根类 `hp-low`**（家族 sat-empty/hunger-low 同语言）+ **keyframes `heart-shake`**，
   绿方照用勿另立名；CSS 形态/周期派单未锁（红测只锁类名/选择器在位与互不串）。
2. **体验馆锚解读裁定**：派单「体验馆零 DOM 锚（照 T-H05 锚二）」按 UI 稿 §3.5（「心条与饥饿
   无关，照常装配」）+ §8 走查（「体验馆：无鸡腿条、心条照常」）+ showroom 测试 L2133 自注
   （「心条归 T-H05b 与本票无关」）裁定为：**hungerbar 仍零（T-H05 锚保持）+ healthbar 照常
   装配**。若绿方把心条也塞进 `advProfile.hunger !== false` 门控，红测 #15 即红。
3. **maxHp 探明=30，与 UI 稿无出入**：js/modes/adventure.js:108 `player: {hp: 30, maxHp: 30}`；
   hunger-spec §数值表 #17 同值。15 心 × 2HP 整除无余数，红测全按 15 心矩阵落。
4. **❤️ 退役授权**：UI 稿 §9-U2 待裁项由本票票面明写（「❤️ 文本行退役断言」），红测 #13 即
   行使该授权；镇内安静模式「只留横幅」判据逐字保留（T-H05 改写先例同款纪律）。
5. **hp-low 无阈值注入**：派单未要求（≤4HP 为正典定值非 config），红测只钉 4/5 边界与 3.5
   取整态；绿方如加 lowHpAt 注入缝属自由度，红测不挡。

## 4. 票外发现（如实登记，不扩票）

1. **UI 稿 §0 快照行号已漂移**（T-H03/04/05 落码后 adventure.js 增长）：❤️ 行 5438/5448 →
   **实测 5647（下界/副本分支）/5657（主世界分支）**；喂点 5821-5822 → **6071-6073**；
   装配先例 5549/5554 → **5758（advBubbles）/5763（advArmorBar）/5767-5781（advHungerBar）**；
   cleanup 先例 → **5927/5930/5932-5933**；let 声明先例 → **1275-1282**。绿方以实测行号为准。
2. **喂点账本面**：UI 稿 §7.2 喂 `advGetPEnt().hp`——advGetPEnt 是 CombatKit.mkFighter
   **实体缓存账**（adventure.js:1180-1185，首调后与 ADV.player 各自成账），生产伤害/回血按
   HP 双账本同写惯例两处同更；绿方喂点须取**实体账**，只喂 ADV.player.hp 读不到受击。
3. mode-kit.js 导出面（:1823）与头注释 interface 段、GLOSSARY ModeKit 行均无 mkHeartsBar
   ——绿方三处同步（T-H05 同款文档连锁，归 T-H06 亦可）。
4. button-icons.test.js 全量出口/键集守门自动罩 heart_half 新键（绿方落键即被扫，漏登记即红）。

## 5. 给绿方的实现提示（票面四要素+装配全链）

1. **pairbar 挂点**（adventure.js init，advHungerBar 装配段 L5767-5781 邻位）：模式装配层拼
   容器 `advVitalRow`，`className='pairbar'`，`document.body.appendChild`；**mkHeartsBar
   ({mount: advVitalRow}) 先挂（第一子件=左）**，mkHungerBar({mount: advVitalRow, lowAt:
   HUNGER.sprintMin, lowcore:…}) 后挂（第二子件=右）；**容器与心条必须在 `advProfile.hunger
   !== false` 门控之外**（体验馆心条照常装配，红测 #15 守门）；let 声明 L1275-1282 邻位。
2. **图标键名**：满心=**`heart`**（BTN_PIX 现键 :884，HEART_ART 源画 :503，零二画）；
   半心=**`heart_half`**（**新键**，UI 稿 §4.5 HEART_HALF_ART + 5 色 map **逐字照抄**：
   HEART_ART 第 8 列竖切，r/e=rgba α0.18 熄影）；熄=满图+.off 零第三张。chrome 归按钮工坊，
   不入 ITEM_PIX。调用期 typeof 防御式解析（F8，mkHungerBar :1608 同款）。
3. **mkHeartsBar interface**（mode-kit.js，mkHungerBar :1657 之后家族相邻落位；导出面 :1823
   同步）：`mkHeartsBar(opts{doc?, mount?, lowcore?}) → {update(hp, maxHp), dispose(), root}`
   ——无 pop。DOM `div.healthbar > img.heart-cell ×15`（alt=""）；映射 **hpCeil=Math.ceil(hp);
   full=floor(hpCeil/2); half=hpCeil%2**，i<full→满（**靠左堆积**）、i===full 且 half→半心、
   余格=满图+.off（**右端先空**——恰为 mkHungerBar :1614「右端 full·半贴满左」的镜像反转）；
   根类 `hp-low` = **hpCeil ≤ 4**（与签名同源，hpCeil 即签名）；lowcore 构造即挂；签名节流
   mkHungerBar :1604 同款。
4. **喂点改造面**（update 每帧段，L6071-6073 邻位）：`advHeartsBar.update(advGetPEnt().hp,
   ADV.player.maxHp);`——实体账（§4.2）；hunger 喂点原样保留。
5. **收口**（cleanup，L5927-5933 邻位）：`advHeartsBar.dispose()` + `advVitalRow.remove()`
   （或容器随条 dispose 链收）；init 侧照 advHungerBar「重进防残」先例补幂等 dispose。
6. **❤️ 退役点行号（本票 HEAD 实测）**：adventure.js **L5647**（下界/副本分支数组内）与
   **L5657**（主世界分支数组内）两行 `` `❤️ 生命: …` `` 删除；镇内分支（L5644）本就无生命行，
   不动。行身份比对零 town 字面守门（TIDEA-12）不受扰。
7. **css/style.css**（建议 .hungerbar 段后同族相邻）：`.pairbar`/.healthbar/.healthbar img/
   .healthbar img.off/body.adv-dim-town .pairbar/body.adv-dim-town.town-dialog-open .pairbar
   按 UI 稿 §3.2/§3.5 实值照抄（容器宽 546px/space-between/pointer-events:none/18px 格/
   off 0.18/窄屏纵堆——红测只锁类名在位，实值走 stylelint+走查）；**增补段**（派单抖动，
   不在 UI 稿抄写块内）：`.healthbar.hp-low`+`@keyframes heart-shake`（剧烈抖动）+
   `.healthbar.lowcore.hp-low`（降频）。**互不串红线**：hp-low 不得出现在 .hungerbar 选择器、
   sat-empty/hunger-low 不得出现在 .healthbar 选择器（红测 #9 全 css 扫描门）。
8. **装具零改动**：三处桥接红方已补（adventure-mode.test.js :457、showroom-mode.test.js
   :310+:368 `mkHeartsBar`）；接线测试自装可辨 btnIcon 桩并还原。体验馆分支=容器/心条在
   门控外即自然成立（§3.5 锚）。

## 6. lint 自清

`npx eslint` 四文件（mode-kit/button-icons/adventure-mode/showroom-mode test）**零错误**
（初稿 9 处 max-len/operator-linebreak/indent/unused 已全部修整）。test/ 文本卫生由
conventions 守门全量跑佐证（t-h05b-red-full.log 全仓 2727 测仅本票 15 红）。
