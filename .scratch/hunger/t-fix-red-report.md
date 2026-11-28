# 终审修复票 · 红阶段报告（D9 进度可见 B-2 + 窄屏 @media B-3）

> 红方施工工 · 2026-11-29 · worktree：`1631a8\hunger-system`（分支 hunger-system，基线 2727 测 0 fail）
> 票面：scrum-master 派单（终审 `.scratch/hunger/final-review.md` 应修#1/#3 合并一张修复票）
> 只碰测试文件（test/adventure-mode.test.js 追加一段 +139 行），零 js/css/html 改动，未 git 提交。

## 0. 状态

- 红测落点：`test/adventure-mode.test.js` 文件尾「终审修复」段，6 测 = **5 红 + 1 红阶段即绿锚**。
- 自证日志：`.scratch/t-fix-red.log`（run-green.js 定向跑本文件，UTF-8 工具直写）。
- 状态：**红已自证，待绿方施工**。
- 自证摘要：`tests 330 | pass 325 | fail 5`——本文件既有 325 测全绿零回归；
  模式隔离锚即绿；5 红全数 AssertionError 干净断言红，零装具炸。

## 1. 红测清单（6 测 = 5 红 + 1 锚）

### 红（5 条，全部首断言即红——每测先行存在性守卫，装具零炸）

| # | 测试名前缀 | 钉住的语义 | 红因（首断言信息） | 依据 |
|---|---|---|---|---|
| 1 | t-fix(B-2) 接线 | init 建 DOM：容器 .eat-progress + 填充条 .eat-progress-fill 挂 docBody 子树（pairbar/HUD 区挂点不锁死）；cleanup 后零残留 | 「进度条容器出现…红期缺席即红」 | 终审 B-2 + PO 视觉形态裁定 |
| 2 | t-fix(B-2) 行为映射 | update 喂点每帧刷：未在吃 width=0% + hidden 在；进食 0.8s（=eatS 1.6s 中段）width=50% + hidden 摘；松开取消→hidden 回归 + 零消耗旁证 | 「前置: 进度条在位」 | 票面三检查点 0→0% / 中段→~50% / 取消→隐藏类 |
| 3 | t-fix(B-2) 完成即隐 | 长按 33 帧（1.65s≥eatS）完成结算→隐藏类挂回；**单件面包**驱动（完成即空槽，PO「按住自动续吃」裁定自然不续，观感断言不被续段污染） | 「前置: 进度条在位」 | 票面「完成→隐藏类」+ T-H04 完成状态机 |
| 4 | t-fix(B-2) css 类面 | style.css 含 .eat-progress / .eat-progress-fill / .eat-progress.hidden 三选择器（剥注释后 ruleOf 提取） | 「style.css 缺 .eat-progress 规则块」 | PO class 面 + T-H05 装配守门先例 |
| 5 | t-fix(B-3) 窄屏块 | style.css 含 `@media (max-width: 559px)`，块内 .pairbar 规则带 flex-direction: column / gap: 6px / width: auto（照抄实值三查） | 「style.css 缺 @media (max-width: 559px) 块」 | ui-hud-spec §6 照抄块 + 终审 B-3 |

### 红阶段即绿（1 条守门锚）

- `t-fix(B-2) 模式隔离`：build/arena/focus/math/robot/tank-range 六壳源码
  `/eat-progress|advEatProgress|mkEatProgress/gi` 零命中（照 T-H05/T-H05b 锚体例；
  零引用⇒六页面永不建进度条 DOM，防绿期把视觉件散进别家壳）。

## 2. 红因分类（run-green.js `[red-cause]` 段，机械生成）

```
定向(t-fix-red.log): error_class_counts: {"AssertionError":5}
verdict: 断言红(AssertionError=5)——5 红全数干净断言红，零装具炸
failed_tests: 上表 #1~#5（首断言行号 9424/9437/9468/9498/9506）
```

- 全文件 330 测：325 绿（含既有全部测试与本票锚），5 红=本票全部新增红测。零票外污染。

## 3. 裁决记录（本岗裁定，登记备查）

1. **隐藏类名钉 `hidden`**：票面只说「隐藏类」未登记名，红方按家族最简语言注册
   `hidden`（挂 .eat-progress 容器；css 态选择器 `.eat-progress.hidden`）。全仓无
   `.hidden` 选择器与 classList 'hidden' 用法，零撞名（已扫描）。绿方照用勿另立名；
   PO 若改名=红测一字翻（测试 #2/#3/#4 三处类名）。
2. **宽度读数容忍两种写法**：断言走 `Math.round(parseFloat(fill.style.width))` 钉映射值
   不钉字符串格式——`'50%'`（mode-kit 填充家族 Math.round(r*100)+'%' 先例）与未取整
   写法都收；50% 检查点由票面worked example（0.8/1.6）独立给出，非照抄实现。
3. **提取防污染口径**：css 类面两测先剥块注释再 ruleOf/取块（T-H05 ruleOf 同形 +
   T-H05b 绿方备注的「注释内嵌规则块污染朴素提取」教训）——注释里抄的媒体块或
   选择器不得到算在册；@media 块体用花括号计数截取，块内再 ruleOf('.pairbar')。
4. **挂点不锁死**：容器经 `findClass(docBody, 'eat-progress')` 子树可达即算合格
   （pairbar 内或 doc.body 直挂均收）——票面「挂 pairbar/HUD 区」是区间不是唯一点，
   定位实值归 css（T-H05「类名契约不量像素」同口径）。

## 4. 给绿方的接线提示（票面 + 源码探明）

- **缝名**：`advEatFraction()`（adventure.js :4241，已导出 :6290，0..1；未在吃=0）——
  全仓零消费即本票红根；驱动状态 `advEating/advEatT`（:4225-4226），取消收口
  `advEatCancel()`（:4234，取消清单五源+饱腹拒+完成结算全走它）。
- **DOM**：容器 `div.eat-progress`（初始带 `hidden` 类）+ 子件 `div.eat-progress-fill`；
  mkEl 口径（假 DOM 装具唯一工厂）；建议挂法 advVitalRow 同款 `document.body.appendChild`
  或挂 pairbar 内，css 定位「快捷栏上方」（定位实值绿方自定，红测不量像素）。
- **喂点**：update 内 `advEatTick(dt)`（:6090）之后、HUD 喂点邻位（:6095-6099 区），
  每帧 `fill.style.width = Math.round(advEatFraction()*100)+'%'` + 容器 hidden 类
  `classList.toggle('hidden', !advEating)` 同帧读数即净。
- **收口**：cleanup 三件 dispose 邻位（:5944-5958 区）摘 DOM 置 null；init 重进防残
  幂等（:5773-5774 先行收旧件同款）。
- **体验馆注记（票外发现，不构成本票红测）**：D10 政策关（hunger:false）若照 T-H05
  「不建不喂不留」口径门控装配，属绿方实现纪律——本票票面未点名体验馆锚，红测未钉；
  若需要补锚请走加票。
- **css**：`.eat-progress` / `.eat-progress-fill` / `.eat-progress.hidden{display:none}`
  三块 + §6 照抄 @media 块（4 行：.pairbar{flex-direction:column;gap:6px;width:auto}）；
  提取口径已剥注释，注释里不得出现真实规则块（防伪造在册——红测会揭穿）。
