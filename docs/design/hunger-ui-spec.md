# 饥饿系统 · HUD 饥饿条视觉规格（饥饿条 · 心形生命条伴生 · 像素图标三态 · 状态动效 · 多端）

> 文档状态：**视觉设计定稿 · 已终选并施工收口（T-H05/T-H05b 落地，T-H06 落注）**——§9.2 终选
> 裁定为 **A 案（成对改造）**，本文即 T-H05/T-H05b 施工唯一视觉权威；与 `.scratch/hunger/spec.md`
> （下称 **hunger-spec**，落盘版 docs/hunger-spec.md）冲突处一律以 spec 为准。
> 产出：2026-11-29 · 角色：ui-designer（饥饿特性 · HUD 区全责）
> 产出范围：**纯设计文档**（不改 js/css/html；机制行为面归 hunger-spec §3.7，本稿只锁观感与挂点契约）
> 依据链：派单（scrum-master）→ hunger-spec（§3.7 HUD 行为面 / D17 恒显 / D10 体验馆 / §5.4 喂点）
> → recon-codebase §4（HUD 缝勘察）→ docs/mc-hunger-research.md §8（MC 正典呈现，下称 research §8）
> → 本稿 §0 现状核源码（行号为当前 HEAD 快照）。
> 体例基准：docs/design/glider-ui-spec.md · docs/design/campfire-visual-spec.md（§ 骨架对齐）。
> 术语：与 GLOSSARY.md 一致——像素图标工坊（js/icons.js）· 按钮像素图标工坊（js/button-icons.js）·
> 模式面板 kit（ModeKit）· 饥饿值/饱和度/耗竭度（hunger-spec §2）。
>
> **施工终态注记（T-H06 落，三处 PO 裁定已回填正文）**：
> ① **排空方向=左端先空**（满格靠右堆积·半格贴满格左，与心条互为镜像朝屏幕中线）——research
> §8.1 取证收口后修正，原稿 §5.1「从左起填充/右→左」写法作废（§5.1/§7.3/§9.1-2 已回填）；
> ② **低饥饿脉冲=≤6**（lowAt 注入 HUNGER.sprintMin=7，hunger<7 ⇔ ≤6 亮；h=7 无脉冲——原稿
> §7.3 清单第 3 行笔误已按此裁定回填）；
> ③ **心条 hp≤4 剧烈抖动**（根类 hp-low + heart-shake，research §8.1「≤4HP violently」；派单
> 增补段，原稿心条零动效口径随之修订——§5.3 末/§7.1/§9.2 已回填）；
> ④ **D9 进食进度可视已落地（终审修复票）**：快捷栏上方 `.eat-progress` 细进度条
> （advEatFraction 驱动，仅进食中可见、取消/完成即隐）——原稿 §5.5-1「进度语义归准星蓄力环
> （D9 复用挖掘环）」口径作废（§5.5/§10 已回填）；
> ⑤ **窄屏 @media (max-width: 559px) 照抄块已落** css/style.css（实值一字不差；stylelint
> 前缀记法偏离经 conventions §6 #12 行内豁免登记在案——§6/§10 注记）。
> 施工终形：mkHungerBar/mkHeartsBar 已按本稿落 js/mode-kit.js（7b75671 并入）；契约矩阵见 §7.3
> 回填后清单。

---

## 0. 现状事实（设计所依，逐条源码已核）

| # | 事实 | 证据 |
|---|---|---|
| F1 | 探险 HUD 是 **DOM 文本行**（非 canvas/像素条）：`<div id="hud">`，fixed top:10px left:12px，12px monospace 白字黑影；触屏 11px / max-width 46vw | index.html:32 · css/style.css:1063-1073 · css/touch.css:349-352 |
| F2 | 生命显示=文本行 `❤️ 生命: N / 30`（maxHp=30），advHudLines 两个返回数组各一处；镇内安静模式只留横幅行（无生命行） | js/modes/adventure.js:5438 · 5448 · 5435 |
| F3 | 溺气泡条 `ModeKit.mkBubbleBar`：DOM 十泡 `span.bub`、`update(frac)` 整数化 10 格、气满整条隐藏、剩 3 泡 TTS、`dispose()`；CSS `.bubblebar` fixed left:50% bottom:96px 居中、泡 20×20 pixelated、`.off`=opacity 0.18 熄灭非消失 | js/mode-kit.js:1466-1504 · css/style.css:153-175 |
| F4 | 装备条 `ModeKit.mkArmorBar`：DOM 槽 + **签名节流 update**（签名不变不重画）+ `doc/mount` 注入（Node 假 doc 先例）+ `root` 断言出口；CSS `.armorbar` 黑底半透明 rgb(0 0 0 / 35%) 圆角 8 槽 54×54 img 40×40 pixelated | js/mode-kit.js:1516-1563 · css/style.css:74-111 |
| F5 | HUD 条挂载/喂点先例位：init 建 `advBubbles`（L5549）/`advArmorBar`（L5554）、cleanup 收口；每帧喂 `advBubbles.update`/`advArmorBar.update`（L5821-5822） | js/modes/adventure.js:5549 · 5554 · 5821-5822 |
| F6 | 图标两座分地：**像素图标工坊** js/icons.js（ITEM_PIX 物品字符画 16×16→64×64 dataURL，itemIcon/iconOf 统一出口）；**按钮像素图标工坊** js/button-icons.js（BTN_PIX chrome/HUD 图标，btnIcon/btnImg）——chrome 图标不入 ITEM_PIX（GLOSSARY 双向 _Avoid_）；工坊间委托不二画（bubble/heart/sun/moon 均住 BTN_PIX） | GLOSSARY「像素图标工坊」「按钮像素图标工坊」· js/button-icons.js:840-877 |
| F7 | 鸡腿字符画已存在：`DRUMSTICK_ART`（icons.js:1002-1019，肉块左上+骨柄右下），cooked_chicken 色板 m #d8a050 / l #e8c078 / d #a87830 / w #ece4d4 / b #d8ccb8；心形 chrome 图 `HEART_ART`（button-icons.js:503-520，R #ff1313 / W #ffc8c8 / D #bb1313，无描边平涂语言） | js/icons.js:1002-1019,1361 · js/button-icons.js:503-520,862 |
| F8 | 加载序：icons.js / button-icons.js（index.html:411-412）在 mode-kit.js（:333）/ adventure.js（:403）**之后**——HUD 件对工坊一律**调用期防御式解析**（`typeof btnIcon === 'function' ? … : ''`，mkBubbleBar/mkArmorBar 同款） | index.html:333,403,411-412 |
| F9 | 低核档=**IS_LOWCORE_TOUCH**（触屏且 hardwareConcurrency ≤2；iPad 5 代=标定机，docs/ipad5-performance-research.md），消费先例 campfire-fx-core lowcore opts 注入降档 | js/config.js:34-43 · js/campfire-fx-core.js:89-145 · js/modes/adventure.js:1023 |
| F10 | 镇内安静档 CSS 族：`body.adv-dim-town` → hotbar/bubblebar opacity 0.35（180ms ease-out），会话开 `.town-dialog-open` → 0 | css/style.css:135-150 |

## 1. 目标与验收锚

**验收锚（具象画面）**：孩子疾跑翻山，鸡腿条从 10 格慢慢掉到 3 格——再按疾跑跑不动了（走路照常），
条子轻微发亮提醒「没力气啦」；停下长按啃个面包，吃完整条「啵」地弹一下、格子涨回来，又能跑了；
饿到 0，血慢慢掉到一半就停（饿不死）；吃口面包血又回来。**全程零文字，只看图标就读懂。**

- MC 保真面：10 格鸡腿条、每 1 点=半格（hunger 0-20 映射）、饱和归零抖动、恒显（research §8 +
  hunger-spec D17）。
- 本项目适配面：与生命显示成对出现（§2 两案）、低饥饿可感知增补、镇内档位、触屏/低核分档。
- 零行为改写：本稿不触碰 tick/入账/门控/存档——只定义 HUD 观感、DOM/CSS 类名、图标接线与喂点契约。

## 2. 布局两案与推荐

> hunger-spec §7 差异表 #22 已登记「本项目无像素血条 HUD 参照系，归 UI 稿」——本节即行使该授权。
> MC 正典读法（research §8）：生命条（心）与饥饿条（鸡腿）**快捷栏上方左右镜像成对**。

| | **A 案 · 成对改造（推荐）** | **B 案 · 仅加饥饿条** |
|---|---|---|
| 生命显示 | 文本行 `❤️ 生命: N/30` 升级为 **15 心像素条**（心左） | 维持文本行原样（零改动） |
| 饥饿条 | 10 鸡腿像素条（心右），同排快捷栏上方 | 10 鸡腿像素条，居中挂快捷栏上方 |
| 镜像读法 | ✅ MC 正典构图完整成立（心左/鸡腿右，行宽对齐快捷栏） | ⚠️ 不成立——鸡腿条单独成行，与左上角文本行无空间配对 |
| 零文字 | ✅ 生命+饥饿双双图标化（6 岁最高频读数全去文字） | ⚠️ 生命仍是文本 |
| 改动面 | mode-kit 新两件 + style.css + advHudLines 移除 ❤️ 行两处（L5438/5448）+ 装配段 | mode-kit 新一件 + style.css + 移除 🍗 临时行 |
| 票面 | 超出「HUD 饥饿条」票名 → 建议拆 **T-H05（饥饿条）+ T-H05b（心条伴生，同稿 §4.5/§7）** 或 T-H05 扩名，派令方裁 | 与票名严丝合缝 |
| 风险 | 生命显示改观感（非本特性授权面，见 §9-U1/U2） | 镜像构图缺席；将来做心条时同一槽位二次施工 |

**推荐 A 案**，理由四条：
1. **使命保真**：本特性立项即「和我的世界一样」——心/鸡腿左右镜像正是 MC HUD 的身份构图；
   B 案把鸡腿条放进居中条族，读作「多了一条信息」，不是「MC 的饥饿」。
2. **零文字净收益**：生命是比饥饿更高频的读数（受伤即看）；A 案一次把两样都图标化，B 案留着
   全 HUD 最大的文本残留。
3. **一次锚定成本**：镜像挂点（快捷栏上方行）A 案一次成型；B 案先挂居中、将来补心条必二次搬家。
4. **数学干净**：15 心 × 2HP 保留 MC 每心语义（半心=1HP），30/2=15 整除无余数；与饥饿半格粒度
   同构（每点=半格），孩子的读法只有一套。

**两案分歧点一句话**：分歧不在饥饿条本体（两案的鸡腿条规格完全一致），而在**生命显示是否随之图标化**
——这步超出 hunger-spec §3.7 的授权面（它只授权饥饿 HUD），故 A 案需派令方拍板（§9-U1/U2）。
以下 §3-§8 以 **A 案为定稿正文**；B 案差异只在 §3.6（布局变体），其余章节两案通用。
**（终选记录：PO 已裁 A 案并拆 T-H05b 实施，B 案 §3.6 转历史存档不再施工——见 §9.2-U1 终值。）**

## 3. 布局规格【A 案定稿】

### 3.1 行容器与 DOM 结构

镜像行=新容器 `.pairbar`，**心条组（左）+ 饥饿条组（右）**，两端对齐撑满快捷栏宽度——MC 正典
构图（research §8「above the hotbar, opposite of the health bar」）。容器由**模式装配层**拼装
（条件本体只管 `mount` 注入，mkArmorBar 先例），装配代码见 §7.2。

```html
<!-- 模式层装配产出，挂 document.body（advBubbles 同款挂法） -->
<div class="pairbar">
  <div class="healthbar">
    <img class="heart-cell" alt="">   × 15（mkHeartsBar 造）
  </div>
  <div class="hungerbar">
    <img class="hunger-cell" alt="">  × 10（mkHungerBar 造）
  </div>
</div>
```

- 单元格一律 `img` + 空 alt（装饰性；HUD 零文字红线）+ `image-rendering: pixelated`。
- 两根条**纯显示件**：无按钮、无点击意图（与 armorbar 点槽脱下不同），容器 `pointer-events:none`
  ——不抢触屏摇杆/跳跃热区。

### 3.2 CSS 实值（style.css 新段，照抄块；建议插 `.bubblebar` 段之后同族相邻）

```css
/* 饥饿/心形 HUD 条(hunger T-H05, .scratch/hunger/ui-hud-spec.md §3): 快捷栏上方
   镜像行 — MC 正典构图(心左/鸡腿右), 容器宽=快捷栏(9×54+8×6+2×6=546px) */
.pairbar {
  position: fixed;
  bottom: 96px;
  left: 50%;
  transform: translateX(-50%);
  width: min(546px, 94vw);
  display: flex;
  justify-content: space-between;
  align-items: center;
  z-index: 16; /* 与快捷栏同层(hotbar 16), 高于触控层(14) */
  pointer-events: none; /* 纯显示件: 不抢摇杆/跳跃热区 */
}

.healthbar,
.hungerbar {
  display: flex;
  gap: 3px;
}

.healthbar img,
.hungerbar img {
  width: 18px;
  height: 18px;
  image-rendering: pixelated; /* iconOf 家族口径 */
}

.healthbar img.off,
.hungerbar img.off {
  opacity: 0.18; /* 熄灭非消失——气泡条 .off 同语言, 孩子读得出余量刻度 */
}
```

### 3.3 几何账（全部实数，改任何一处须重排本表）

| 量 | 值 | 算式 |
|---|---|---|
| 容器宽 | 546px（=快捷栏外宽，镜像行与快捷栏两缘对齐） | 9×54 + 8×6 + 2×6 |
| 心条组宽 | 312px | 15×18 + 14×3 |
| 饥饿条组宽 | 207px | 10×18 + 9×3 |
| 中缝 | 27px（space-between 自动） | 546 − 312 − 207 |
| 行 bottom | 96px（承接气泡条原位） | 气泡条原值 style.css:156 |
| 行高 | 18px；顶缘距屏底 114px | — |
| 距快捷栏顶缘 | 12px | 快捷栏顶缘=18+6+54+6=84px |
| 气泡条新 bottom | **124px**（上移一档，见 3.4） | 96 + 18 + 10 间隙 |

### 3.4 气泡条让行（一行改值）

`.pairbar` 占用 bottom:96px 行（气泡条原位）——溺水时两行同屏必须分层，气泡条上移：

```css
/* 溺气泡条(hunger T-H05 让位): 快捷栏上方 96px 行让给心/饥饿镜像行, 上移一档 */
.bubblebar {
  bottom: 124px;
}
```

（原 `bottom: 96px` 改值，css/style.css:156；`.bubblebar` 其余属性零改动。MC 层序同构：
气泡行在生命/饥饿行上方。）

### 3.5 镇内安静档与体验馆

- **镇内**（D17：饥饿镇内照常运作，恒显不因安静模式停摆；档位口径=气泡条同族）：

```css
body.adv-dim-town .pairbar {
  opacity: 0.35;
  transition: opacity 0.18s ease-out;
}

body.adv-dim-town.town-dialog-open .pairbar {
  opacity: 0;
}
```

- **体验馆**（hunger-spec D10：hunger 政策关闭时 tick/门控/**HUD** 全跳）：`advProfile.hunger === false`
  → **饥饿条不装配**（不建、不喂、不留 DOM）；心条与饥饿无关，**照常装配**。行内只剩心条时
  space-between 单子元素=左对齐，观感成立（MC 无饥饿条的构图反转，登记 §9.1-7）。

### 3.6 B 案布局变体（仅加饥饿条；若派令方选 B，本小节替换 §3.1-§3.4）

- 无镜像行、无 `.pairbar`、心条/心条 CSS/HEART 半格 art（§4.5）全不施工。
- 饥饿条独立居中挂快捷栏上方（气泡条同族行；仍需 §3.4 让行改值 124px）：

```css
/* B 案(仅饥饿条): 居中单条, 气泡条同族行 */
.hungerbar--solo {
  position: fixed;
  bottom: 96px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 3px;
  z-index: 16;
  pointer-events: none;
}
```

（根类名用 `.hungerbar--solo` 修饰类与 A 案区分；格样式 `.hunger-cell`、动效、图标、契约两案全同。）
❤️ 文本行原样保留；仅移除 T-H03 的 `🍗 饥饿: N / 20` 临时行（hunger-spec §3.7 授权内）。

## 4. 图标规格（三态：满 / 半 / 熄）

### 4.1 工坊归属与接线（写实）

- **地界**：HUD chrome 图标归**按钮像素图标工坊** `BTN_PIX`（bubble/heart/sun/moon 同族；
  GLOSSARY 红线「chrome 图标不入 ITEM_PIX」）。
- **满格态零新画——委托不二画**：满鸡腿 = `iconOf('cooked_chicken')`（像素图标工坊统一出口，
  DRUMSTICK_ART + cooked 色板现成）。收益：HUD 鸡腿与孩子手里吃的熟鸡肉**同一张图**——
  「吃鸡肉→条子涨」认知闭环，且与 MC 满鸡腿观感同形（research §8）。防御式调用期解析
  （F8 加载序，mkArmorBar `typeof iconOf === 'function'` 同款）。
- **半格态新画一键**：`BTN_PIX.hunger_half`（字符画 §4.3）。
- **熄灭态零新画**：满格图 + CSS `.off`（opacity 0.18，气泡条语言 §3.2）——不画第三张。
- **接线点**：js/button-icons.js `BTN_PIX` 表加两行（A 案加三行，含 §4.5 `heart_half`）；键名
  `hunger_half` / `heart_half`（BTN_PIX 现有键=小写单词，无前缀惯例）。守门
  test/button-icons.test.js 扫 `btnImg('…')` 字面量 ⊆ 键集——mkHungerBar 内以
  `btnIcon('hunger_half')` 调用期取用（mkBubbleBar `btnIcon('bubble')` 同形），键已注册即无风险。

### 4.2 满格态（委托，无 art 正文）

- 图源：`iconOf('cooked_chicken')` → 64×64 dataURL，显示 18×18 pixelated。
- 观感：熟鸡腿——肉块焦褐（左上）、骨柄白（右下），黑底 HUD 上轮廓清晰（HEART/BUBBLE 同为
  无描边平涂语言，不加描边）。

### 4.3 半格态 `HUNGER_HALF_ART`（16 行×16 列，逐字照抄）

**派生规则**（实现可改为加载期从 `DRUMSTICK_ART` 派生，断言按本 art 字面）：以 icons.js
`DRUMSTICK_ART` 为形源，**第 8 列竖切**——左半（列 0-7）保留原色，右半（列 8-15）原字符换
大写孪生槽=同色 rgba α0.18 熄影（气泡条 .off 同权重，读作「这格的右半已经没了」）。
**半格=左半上色**：鸡腿肉身在左上，左半上色保住肉块主体，「吃掉一半」一眼可读（方向取舍登记 §9.1-3）。

```js
/* 饥饿条半格(hunger T-H05, ui-hud-spec §4.3): DRUMSTICK_ART 第 8 列竖切——
   左半原色(肉身侧), 右半大写孪生槽=rgba α0.18 熄影(气泡条 .off 同权重) */
const HUNGER_HALF_ART = [
  '................',
  '................',
  '....llll........',
  '...lmmmmL.......',
  '..lmmmmmML......',
  '..lmmmmmML......',
  '..ldmmmmML......',
  '...ldmmmL.......',
  '....ldwl........',
  '.....ww.........',
  '.....ww.........',
  '......ww........',
  '......ww........',
  '.......wB.......',
  '................',
  '................',
];
```

色板（8 色 ≤16；基色与 ITEM_PIX.cooked_chicken **逐字同源**防漂移）：

```js
hunger_half: {art: HUNGER_HALF_ART, map: {
  m: '#d8a050', l: '#e8c078', d: '#a87830', w: '#ece4d4', b: '#d8ccb8',
  M: 'rgba(216,160,80,0.18)', L: 'rgba(232,192,120,0.18)', B: 'rgba(216,204,184,0.18)',
}},
```

### 4.4 熄灭态（零新画）

- 渲染 = 满格 dataURL + 类 `off`（opacity 0.18）。三态亮度阶梯 **1 / 0.5 效果（半格左半全亮）/
  0.18**，黑底上三档肉眼可辨（走查项 §8-2）。

### 4.5 A 案伴生：心形半格 `HEART_HALF_ART`（逐字照抄）

满心=委托 `btnIcon('heart')`（HEART_ART 现成，零新画）；熄灭=满心 + `.off`；半心新画一键
（派生规则同 §4.3：HEART_ART 第 8 列竖切，左半原色右半熄影；心形左半=左瓣+中谷，读作半心）：

```js
/* 心条半格(A 案伴生, ui-hud-spec §4.5): HEART_ART 第 8 列竖切——左半原色, 右半熄影 */
const HEART_HALF_ART = [
  '................',
  '................',
  '................',
  '..RRRR..rrrr....',
  '.RWRRRRRrrrre...',
  '.RRRRRRRrrrre...',
  '.RRRRRRRrrree...',
  '..RRRRRRrrre....',
  '...RRRRRrre.....',
  '....RRRRee......',
  '.....RRD........',
  '......R.........',
  '................',
  '................',
  '................',
  '................',
];

heart_half: {art: HEART_HALF_ART, map: {
  R: '#ff1313', W: '#ffc8c8', D: '#bb1313',
  r: 'rgba(255,19,19,0.18)', e: 'rgba(187,19,19,0.18)',
}},
```

（5 色 ≤16；基色与 BTN_PIX.heart 逐字同源。命名注意：新件名 `mkHeartsBar`（屏幕 HUD 心形条），
与 `CombatKit.mkHpBar`（世界内头顶血条 Sprite）是两件——语义/层/挂点全不同，勿混装。）

### 4.6 可辨性判据（走查硬判据）

1. 三态同框可辨：18px 下满格（全亮）/半格（左亮右熄影）/熄灭（整体 0.18）三档亮度阶梯清晰。
2. 半格边界读向正确：孩子读作「这一格吃掉一半」，不是「少了一格」（验收走查 §8-2）。
3. HUD 鸡腿与快捷栏熟鸡肉图标同形同色（委托同一 dataURL，零两份画）。

## 5. 状态与动效

> 动效预算总口径（儿童观感友好不过度）：全条**至多 1 个循环动画**（抖动 xor 脉冲，§5.6）+
**至多 1 个一次性动画**（pop）；幅度 ≤1px 位移 / ≤1.3 亮度 / ≤1.08 缩放；**零闪烁、零变色、
零粒子**——条子「在提醒」，不是「世界在崩」。

### 5.1 半格映射（ hunger-spec §3.7 行为面的渲染契约）

`update(hunger, sat)`：hunger ∈ [0,20] 整数（喂方钳域，core 已保证）；满格**靠右堆积**、
空位**左端先空**，`full = floor(hunger/2)`，`half = hunger % 2`（边界格=满格左侧贴半格图，
§4.3 半格图）：

| hunger | 20 | 19 | 18 | 7 | 6 | 1 | 0 |
|---|---|---|---|---|---|---|---|
| 渲染（左→右列格序） | 10 满 | 1 半 + 9 满 | 9 满 | 6 熄 + 1 半 + 3 满 | 7 熄 + 3 满 | 9 熄 + 1 半 | 10 熄 |

- **签名节流**（mkArmorBar 先例）：签名=`hunger + '|' + (sat>0) + '|' + low`，签名不变零 DOM 写
  ——每帧喂点零成本，只有数值跨档才重画（半格步进=跨档，天然逐格）。
- 排空方向=**左端先空**（满格靠右·半格贴满格左，与心条互为镜像朝屏幕中线排空）——research
  §8.1 取证收口后的施工口径（PO 裁定修正，原稿「从左起填充/右→左」作废；契约矩阵
  19=`hfffffffff` · 7=`xxxxxxhfff` · 1=`xxxxxxxxxh`，h=半/f=满/x=熄）。

### 5.2 饱和归零抖动（MC 正典信号，research §8）

- 触发：`sat ≤ 0` → 根类 `sat-empty`；`sat > 0` 即摘（喂点每帧重判，无自有计时器）。
- 形态：**整条 ±1px 横向平移**，0.5s 循环（整条同动，不做逐格错相——10 格各抖=噪声，儿童降噪）：

```css
/* 饱和归零抖动(ui-hud-spec §5.2, MC 正典信号): 整条 ±1px 平移 — 条在提醒不是世界在崩 */
.hungerbar.sat-empty {
  animation: hunger-jitter 0.5s linear infinite;
}

@keyframes hunger-jitter {
  0%, 100% {
    transform: translateX(0);
  }

  25% {
    transform: translateX(-1px);
  }

  75% {
    transform: translateX(1px);
  }
}
```

- 与 ≤6 脉冲并存时合并声明（§5.6）；pop 短暂覆盖（§5.6 注）。

### 5.3 低饥饿亮度脉冲（≤6，疾跑门槛下）

- 触发：`hunger < lowAt`（lowAt=**HUNGER.sprintMin=7 注入**，模式层从 config 喂入——kit 不直读
  config；`h < 7` ⇔ 正典 ≤6 失疾跑）→ 根类 `hunger-low`。
- 形态：**亮度脉冲 1↔1.3**，1.2s ease-in-out 循环（棕色鸡腿读作「变暖发亮」，非红闪不惊吓）：

```css
/* 低饥饿亮度脉冲(ui-hud-spec §5.3, ≤6 失疾跑): MC 正典无此信号, 儿童适配增补(§9.1-4) */
.hungerbar.hunger-low {
  animation: hunger-low-pulse 1.2s ease-in-out infinite;
}

@keyframes hunger-low-pulse {
  0%, 100% {
    filter: brightness(1);
  }

  50% {
    filter: brightness(1.3);
  }
}
```

- 语义分工：抖动（sat 空）说「储备垫没了」，脉冲（≤6）说「要没力气跑步了」——两信号不同属性
  （位移 vs 亮度），同屏并存不混淆；首次 ≤6 的 TTS+toast 一次性提醒（hunger-spec D14）是语音
  通道，与本脉冲互补零冲突。
- 心条动效（T-H05b 派单增补，PO 裁定回填——原稿「心条零动效」口径随之修订）：`hpCeil ≤ 4`
  → 根类 `hp-low` 挂 `heart-shake` 剧烈抖动（research §8.1「≤4HP violently」正典信号；低核档
  同规则降频）；hp>4 摘除，与饥饿条 sat-empty/hunger-low 互不串（类面各归其主，css 扫描守门）。

### 5.4 进食完成弹跳（一次性）

- 触发：进食**完成结算**（hunger 实涨）→ kit `pop()` 加根类 `pop`，240ms 后摘类（setTimeout，
  时长参数可注入供契约测试）；**取消/拒吃不 pop**（饱腹拒吃、松手取消零观感）。
- 形态：scale 1→1.08 + 上浮 3px→回落，240ms ease-out 播一次（≤300ms 红线）：

```css
/* 进食完成弹跳(ui-hud-spec §5.4): 240ms 一次, kit pop() 加类/定时摘类 */
.hungerbar.pop {
  animation: hunger-pop 0.24s ease-out;
}

@keyframes hunger-pop {
  0% {
    transform: scale(1);
  }

  40% {
    transform: scale(1.08) translateY(-3px);
  }

  100% {
    transform: scale(1);
  }
}
```

- 掉格（自然耗竭）零动画：半格步进本身就是可读反馈；饿伤（hunger 0 掉血）观感归受击三件
  （hunger-spec D14 mute 口径），条子零额外响应。

### 5.5 明确不做清单

1. 进食**过程中**饥饿条本体零响应——进度可视走快捷栏上方细进度条（D9 终审修复票落地形态，
   见 §10；原稿「进度语义归准星蓄力环（D9 复用挖掘环）」口径作废），条子通道仍单防混淆。
2. 不做 MC「饥饿状态效果染绿鸡腿」（research §8）——本项目无状态效果系统（hunger-spec 差异 #6）。
3. 不做气满藏条同款「满值隐藏」——D17 恒显是 spec 拍板（与气泡条有意不同）。
4. 不逐格错相抖动、不做数值文本（`N/20`）、不加工具提示/标签——零文字红线。
5. 心条除 hp-low 剧烈抖动外不挂循环动画（§5.3 末——T-H05b 派单增补后的修订口径：抖动是
   低血正典信号非装饰；pop 弹跳仍是饥饿条专属语义）。

### 5.6 多类并挂协调（写实）

CSS 单元素 `animation` 属性后定义者胜——三类并存的合并声明（照抄）：

```css
/* 抖动+脉冲并存: 两条循环动画逗号合并(ui-hud-spec §5.6) */
.hungerbar.sat-empty.hunger-low {
  animation:
    hunger-jitter 0.5s linear infinite,
    hunger-low-pulse 1.2s ease-in-out infinite;
}
```

pop 与循环类同挂时 pop（后定义）胜出 240ms——**弹跳期间抖动/脉冲暂停一瞬**，观感无碍，登记即定。
低核降档覆盖见 §6。

## 6. 多端与性能分档

| 端 | 口径 |
|---|---|
| 桌面 | §3-§5 全量：18px 格、动效全开。 |
| 触屏（iPad 常规档） | 同桌面（条是 fixed DOM，`pointer-events:none` 不占热区；touch.css 的 #hud 11px 缩排与本条无关）。触屏目标读距近，18px 在 iPad 视距可辨（走查 §8-10）。 |
| **低核档（IS_LOWCORE_TOUCH，iPad 5 代标定机）** | 动效**降频不降形**：抖动 0.5s→1s、脉冲 1.2s→2.4s（周期 ×2，campfire lowMul 同款哲学）、pop 240→180ms。实现=根类 `lowcore`（模式层从 `IS_LOWCORE_TOUCH` 注入，campfire-fx-core lowcore opts 先例），CSS 覆盖段照抄： |

```css
/* 低核档降档(ui-hud-spec §6): 周期×2/pop 缩短 — 形不变只降频 */
.hungerbar.lowcore.sat-empty {
  animation-duration: 1s;
}

.hungerbar.lowcore.hunger-low {
  animation-duration: 2.4s;
}

.hungerbar.lowcore.pop {
  animation-duration: 0.18s;
}
```

- 成本论证：条=25 张静态 img（A 案），唯二动效是 transform/filter（合成器友好，无逐帧 JS、无
  layout/paint 重排），DOM 写全部被签名节流拦住——低核档实测量级远低于一格 voxel remesh；降档
  是纪律性保险而非性能必需。
- 窄屏（<560px 视口，iPad 竖屏以下）双条纵向堆叠居中，防横向溢出（**已落地**：2026-11-29
  终审修复票照抄入库 style.css，实值一字不差；standard 预设 context 记法与照抄块前缀记法
  冲突，行内豁免经 conventions §6 #12 登记在案，别处媒体查询仍守 context 记法）：

```css
/* 窄屏(ui-hud-spec §6): <560px 双条纵堆居中 */
@media (max-width: 559px) {
  .pairbar {
    flex-direction: column;
    gap: 6px;
    width: auto;
  }
}
```

- 零文字与可读性：全部 img `alt=""`；❤️/🍗 文本行移除后生命/饥饿读数无屏幕朗读文本——本项目
  无读屏基建（现状 #hud 本就视觉件），登记 §9.2 注记，不新立 a11y 机制。

## 7. 实现接线清单（T-H05 照抄面；接口形状可微调，**类名/CSS 实值/art/键名是硬契约**）

### 7.1 mode-kit 新件 interface（草案，bubblebar/armorbar 家族同构）

```text
mkHungerBar(opts{doc?, mount?, lowAt?=7, lowcore?=false})
  → {update(hunger, sat), pop(ms?=240), dispose(), root}
  · DOM: div.hungerbar > img.hunger-cell ×10（alt=""）
  · 图源: full=iconOf('cooked_chicken') · half=btnIcon('hunger_half') · off=full+.off 类
    （均 typeof 防御式调用期解析——icons/button-icons 加载序在后, F8）
  · update: 签名节流（hunger|sat>0|low 三元签名, §5.1）; 根类 toggle sat-empty / hunger-low
    （low = hunger < lowAt; lowAt 由模式层注入 HUNGER.sprintMin, kit 缺省 7 仅为 Node 容错）
  · pop: 加 pop 类 + setTimeout 摘类（ms 可注入）
mkHeartsBar(opts{doc?, mount?, lowcore?=false})        【A 案伴生；施工终形=T-H05b 派单增补】
  → {update(hp, maxHp), dispose(), root}——无 pop（进食弹跳是饥饿条语义）
  · DOM: div.healthbar > img.heart-cell ×15; 映射=每心 2HP/半心 1HP（hpCeil=Math.ceil(hp);
    full=floor(hpCeil/2), half=hpCeil%2, 钳 15 格; 签名=hpCeil; 1HP 向上取整）
  · 排空=满心靠左堆积·半心贴满心右·右端先空（research §8.1, 与饥饿条左端先空互为镜像）
  · 状态面: hpCeil≤4 → 根类 hp-low（剧烈抖动 heart-shake, 边界含; 喂点每帧重判零自有计时器）;
    lowcore 构造即挂（降频不降形）
  · 图源: full=btnIcon('heart') · half=btnIcon('heart_half') · off=full+.off
```

### 7.2 adventure.js 装配/喂点/收口（行号=当前 HEAD 快照）

- **装配**（init，advBubbles L5549 / advArmorBar L5554 邻位）：

```js
/* 心/饥饿镜像行(ui-hud-spec §3.1): 模式层拼容器, 条件注入 mount */
advVitalRow = document.createElement('div');
advVitalRow.className = 'pairbar';
document.body.appendChild(advVitalRow);
advHeartsBar = mkHeartsBar({mount: advVitalRow,
  lowcore: typeof IS_LOWCORE_TOUCH !== 'undefined' && !!IS_LOWCORE_TOUCH});
if (advProfile.hunger !== false) { /* D10: 体验馆 HUD 整段跳过 */
  advHungerBar = mkHungerBar({mount: advVitalRow, lowAt: HUNGER.sprintMin,
    lowcore: typeof IS_LOWCORE_TOUCH !== 'undefined' && !!IS_LOWCORE_TOUCH});
}
```

- **喂点**（update，advBubbles.update / advArmorBar.update L5821-5822 正邻位——hunger-spec §3.7
  指定的先例位）：

```js
advHeartsBar.update(advGetPEnt().hp, ADV.player.maxHp);
if (advHungerBar) advHungerBar.update(ADV.player.hunger, ADV.player.sat);
```

- **pop 接线**：进食完成结算处（T-H04 的完成分支）`if (advHungerBar) advHungerBar.pop();`
  ——归属哪张票见 §9-U3。
- **收口**（cleanup，advBubbles/advArmorBar dispose 邻位）：两件 `dispose()` + `advVitalRow.remove()`。
- **文本行移除**：
  - `🍗 饥饿: N / 20` 临时行（T-H03 所加，advHudLines 生命行邻位）→ T-H05 移除
    （hunger-spec §3.7「UI 稿另有裁定除外」——**本稿裁定：移除，正式条取代**）。
  - A 案另移除 `❤️ 生命` 行两处（adventure.js:5438 · 5448）——授权见 §9-U2。
- **测试接线**：test/mode-kit.test.js 加 mkHungerBar/mkHeartsBar 契约段（mkArmorBar L1621 先例，
  假 doc 注入 test/helpers/fake-dom.js mkEl）；test/adventure-mode.test.js L434-435 同位补两件
  globalThis 桥接；showroom-mode.test.js L307 同位（体验馆断言无 hungerbar DOM）。
- **文档连锁（T-H06）**：GLOSSARY ModeKit interface 行补两件名；mode-kit 头注释 interface 段同步。

### 7.3 契约测试清单（hunger-spec §3.7 验收判据的测试面展开）

- [ ] update(20,5) → 10 满、无 off、无 sat-empty/hunger-low 类
- [ ] update(19,1) → 1 半 + 9 满（半格居最左=左端先空，src=half 图；矩阵 `hfffffffff`）
- [ ] update(7,1) → 6 熄 + 1 半 + 3 满（矩阵 `xxxxxxhfff`）、无 hunger-low（h=7 不亮——PO 裁定
      终值：hunger<lowAt(7) 才亮，本行修正原稿「update(7,0)→+hunger-low」笔误）
- [ ] update(6,0) → 7 熄 + 3 满 + hunger-low；update(7,·) 回 → hunger-low 摘除
- [ ] update(0,0) → 10 off + sat-empty
- [ ] sat 回正（update(6,0.5)）→ sat-empty 摘除
- [ ] 签名节流：同值连喂两帧 → 第二帧零 DOM 写（字符串化 innerHTML 前后相等）
- [ ] pop() → pop 类在；dispose 后 root 离树；lowAt 注入生效（lowAt=9 时 h=8 已亮）
- [ ] hearts：update(30,30)→15 满；update(29)→14 满+1 半（半心居满心右）；update(0)→15 off；
      update(1)→1 半居最左（矩阵 `hxxxxxxxxxxxxxxx`）；update(4)→hp-low 在、update(5)→hp-low 摘
      （边界含 4）

## 8. 验收走查清单（node server.js 实机，hunger-spec §8 手工走查的 HUD 面）

- [ ] 满条 10 整鸡腿**恒显**（D17：不随满值隐藏；与气泡条行为对照可见差异）
- [ ] 疾跑 40 米掉半格（research §2 换算）；掉条全程**半格步进**无跳格
- [ ] sat 归零 → 整条 ±1px 抖动；吃回 sat>0 → 抖动立停
- [ ] 掉到 6（3 整格）→ 条子发亮脉冲**与疾跑失效同帧**；吃回 7 → 脉冲熄、疾跑恢复
- [ ] 长按面包 1.6s 完成 → 整条弹跳一次、格子涨回；半途松手 → 零弹跳零涨格
- [ ] 满条拒吃 → 零弹跳（toast 照走）；金苹果满条照吃 → 弹跳照走
- [ ] 镇内：双条 0.35 淡档、会话开全隐、出镇恢复；镇内饥饿照常掉条（D17）
- [ ] 溺水时：气泡条出现在镜像行**上方**（124px 档），两行不叠
- [ ] 体验馆（?dev）：无鸡腿条、心条照常（A 案）；其余模式零 HUD 变化
- [ ] 死亡重生 → 满条 20/5/0；关页重进条位原样（存档往返）
- [ ] 触屏：摇杆推满/跳跃键可点不受条影响（pointer-events:none）
- [ ] 低核档（?touch=1 + 限核或实测 iPad5）：抖动/脉冲节奏肉眼变缓、形不变
- [ ] boot 冒烟 + mode-kit/adventure/showroom 契约与回归全绿；npm run lint 零错误

## 9. 差异登记与待裁决

### 9.1 与 MC 差异登记（conventions §1.12 口径；机制面差异归 hunger-spec §7，此处只登记观感面）

| # | 差异项 | MC 正典 | 本稿口径 | 依据 |
|---|---|---|---|---|
| 1 | 心条数量 | 10 心 / 20HP | 15 心 / 30HP（每心 2HP、半心 1HP 语义保留） | maxHp=30 事实底座（hunger-spec §3.3） |
| 2 | 条内排空方向 | wiki §8 未记载；§8.1 取证后钉「左端先空」 | 满格靠右·半格贴满格左·左端先空（与心条互为镜像朝屏幕中线） | research §8.1 取证收口（T-H05 施工 PO 修正，原稿「右→左」写法作废） |
| 3 | 半格贴图方向 | 未取证（§8 只记半格粒度） | 左半上色（肉身侧） | 适配：DRUMSTICK_ART 肉在左上 |
| 4 | 低饥饿 ≤6 视觉 | 无（机制性失疾跑而已） | 亮度脉冲增补 | D14 同族儿童可感知性补强 |
| 5 | 抖动形态 | 周期抖动（逐格与否未记载） | 整条 ±1px、0.5s | 儿童降噪（≤1px 不过度） |
| 6 | 恒显 | 常驻 | 同（D17） | 一致，无差异 |
| 7 | 体验馆构图 | 创造模式无饥饿条 | 心条左对齐独行 | D10 政策关（§3.5） |

### 9.2 裁决终值（2026-11-29 PO 裁定回填——原「待裁决」表已全部裁毕，本表为终态记录）

| # | 待裁决（原稿） | **裁决终值** |
|---|---|---|
| U1 | **A/B 终选**（A 案含生命显示图标化，超出 hunger-spec §3.7 授权面） | **A 案采纳**——生命显示随饥饿条图标化；拆 **T-H05（饥饿条）+ T-H05b（心条伴生）** 双票实施（7b75671 并入收口） |
| U2 | 若 A：`❤️ 生命` 行移除两处的授权 | **授权成立**——❤️ 行两处已随 T-H05b 退役（`❤️ 生命: …` advHudLines 删除，临时 🍗 行随 T-H05 退役），spec 头部收口注记一并登记 |
| U3 | `pop()` 调用行归属（接口 T-H05 / 调用点 T-H04 领地） | **按本岗建议落定**——T-H04 落 `advOnEatVisual` 注册缝（完成恰发一次），T-H05 消费 `pop()`；两票联合绿定（4be2124）不互等 |
| U4 | 气泡条 bottom 96→124px 让行（spec 零涉及，本稿代定） | **知会确认**——`.bubblebar` 让行改值已随 T-H05 落地（§3.4 原样实施） |
| U5 | §9.1-2/3 排空方向与半格方向如需 MC 取证背书 | **researcher 补证收口**——research §8.1 追证钉「左端先空」，PO 据此修正原稿排空写法（§5.1/§7.3/§9.1-2 已回填），半格方向维持左半上色 |
| U6 | 心条「每心=2HP」映射与 HP 双账本显示面确认 | **零冲突归档**——喂点取实体账 `advGetPEnt().hp`（T-H05b 施工注记），纯显示面零行为改动 |

### 9.3 非阻塞注记

- 读屏文本缺失注记（§6 末）：不新立 a11y 机制，仅登记现状事实。
- `.hungerbar` 根类在 A/B 两案下 CSS 不同（§3.2 无定位 vs §3.6 `--solo` 修饰类）——施工按所选
  案只落其一，勿两段并存。
- 本稿全部 CSS 建议落 style.css `.bubblebar` 段后同族相邻（§3.2 插位），守门走 stylelint。

## 10. 施工追加落地：进食进度可视（D9 终值形态）+ 窄屏块（终审修复票 · 2026-11-29）

> 终审（final-review 应修 B-2/B-3）修复票落注：D9 进度可见由「归准星蓄力环」改为 PO 裁定的
> **最小视觉形态细进度条**（本稿原 §5.5-1 口径作废，§5.5 已回填）；§6 窄屏照抄块照原稿落库。
> 本节是两笔的落地登记（class 面/驱动/生命周期照稿内规格体例；CSS 实值以 style.css 在库为准）。

### 10.1 进食进度可视（D9 落地形态）

- **class 面（硬契约，红测在册）**：容器 `.eat-progress` + 填充条 `.eat-progress-fill` 两级；
  隐藏态 `.eat-progress.hidden`（`display:none`——票面未登记隐藏类名，红方按家族最简语言钉
  `hidden`，绿方照用）。
- **挂点与观感**：`position:fixed; bottom:158px`（镜像行 96px+54px 上方 8px）同轴居中；宽
  `min(546px, 94vw)` 与 `.pairbar` 对齐；高 6px 细条、深底绿填充；z-index 16 与快捷栏同层；
  `pointer-events:none` 不抢触屏热区（家族口径）。
- **驱动**：`advEatFraction()`（0..1，T-H04 已导出）的**唯一消费端**——update 喂点在
  `advEatTick(dt)` 之后同帧刷填充条宽度 `round(fraction×100)%`；可见性 `hidden` 类同帧
  toggle（仅进食中可见；取消/完成即隐，与宽度读数同帧一致）。未在吃 fraction=0 照刷
  （T-H05 喂点口径）。
- **生命周期**：init 建（初始带 hidden）、cleanup 摘（`advVitalRow` 同款防残幂等，零幽灵）；
  体验馆**不门控**——D10 豁免口径下进食照常可吃，进度条跟进食状态机走、不跟 hunger 政策走
  （装配注记在 js/modes/adventure.js）。
- **守门**：test/adventure-mode.test.js 终审修复红测六条（接线/映射 0→0%·1.6s 中段→50%·
  取消即隐/完成即隐/模式隔离六壳零引用/css 类面剥注释提取在册）。

### 10.2 窄屏块落地注记

- §6 窄屏 `@media (max-width: 559px)` 照抄块已落 css/style.css（块内 `.pairbar` 实值一字不差：
  `flex-direction: column` / `gap: 6px` / `width: auto`）。
- **记法偏离在案**：stylelint standard 预设要 context 记法（`width <= 559px`），照抄块按原稿
  钉前缀记法——行内 `stylelint-disable-line media-feature-range-notation` 豁免，偏离登记
  conventions §6 #12；别处媒体查询仍守 context 记法。
- **守门**：红测剥注释后提取 `@media (max-width: 559px)` 字面 + 块内 `.pairbar` 实值三查
  （注释里抄的块不得到算在册）。
