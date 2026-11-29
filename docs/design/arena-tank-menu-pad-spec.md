# 竞技场 / 坦克出发页 · pad 菜单框架规格（触屏框架页 · 固定操作区 · 单滚动区 · 儿童触控目标）

> 文档状态：**设计定稿 · 待施工**（供 scrum-master 派单 / 实现线照票施工；票内 UI 以本稿为准）
> 产出日期：2026-11-29
> 角色：ui-designer（怪物竞技场配置页 + 坦克演习场出发配置页 · pad 端全责）
> 产出范围：**纯设计文档**（不改 `index.html` / `css/` / `js/` 实现；三案原型与测量工装在 `.scratch/`，不进主线）
> 过程材料：`.scratch/pad-menu-redesign/`——`notes.md`（现状实测表 / 取舍推演 / 施工踩坑）· `prototype.html`
> （三案原型，`?variant=A|B|C&page=arena|tank`，直连真 CSS）· `shots-current/`（现状截图）· `shots-proto/`（定稿截图）
> · `measure.js`+`run-proto.js`+`compare-desktop.js`（无头 Chrome + CDP 测量工装）
> 拍板口径：派令方授权**全程自主、不打扰用户**——风格取向与多方案抉择由本岗按「6 岁儿童最优可用性」
> 拍板，决策与理由逐条登记在 §9，PO 可随时翻案（翻案只动对应条目，不牵动 §3 规格）。
> 依据链：派单（scrum-master，bug：pad 上两菜单上下滑动选不到退出按钮）→ 现状实测（iPad 三视口触屏仿真 +
> 桌面两视口，无头 Chrome/CDP）→ docs/menu-ui-design.md §3（配置页既有口径）→ 本稿 §0 现状事实。
> 体例基准：docs/design/hunger-ui-spec.md · docs/design/glider-ui-spec.md（§ 骨架对齐）。
> 术语：与 GLOSSARY.md 一致——模式面板 kit（ModeKit）· mkMobPicker 选怪按钮组 · 模式注册表（ModeRegistry）·
> 触控手势核心（TouchCore）· 按钮像素图标工坊（js/button-icons.js）· 游玩模式（Play modes）。

---

## 0. 现状事实（设计所依，逐条源码/实测已核；行号为当前 HEAD 快照）

### 0.1 源码事实

| # | 事实 | 证据 |
|---|---|---|
| F1 | `#overlay` 是**滚动容器**：`position: fixed; inset: 0; display: flex; flex-direction: column; justify-content: center; align-items: center; overflow: auto` | css/style.css:443-458 |
| F2 | `.menu-page` 无高度上限、无 overflow；返回钮 `.back-pin` 是 `position: absolute; top: 12px; left: 12px` 钉在**页面**左上角（随页面滚走） | css/style.css:495-513 |
| F3 | 两页的操作行 `.btn-row` 是内容流里的普通块，排在全部内容之后；竞技场返回钮是 `.btn-row` 第 5 子（视觉上被 F2 钉到页首） | index.html:144-150 · 188-191 |
| F4 | 竞技场 `.keys` 是 8 行键位说明/配平说明/怪物图鉴长文 + 1 行安心提示（309px 高，占页高 23%）；坦克页 `.keys` 1 行键位 + 1 行提示 | index.html:151-161 · 192-195 |
| F5 | 三处内滚动：`.mob-btns { max-height: 266px; overflow-y: auto }`、`#tankMobPick { max-height: 36vh; overflow-y: auto }`、`.pk-row { max-height: 38vh; overflow-y: auto }`——iOS 滚动条只在滚动瞬间出现，**无「里面还能滚」的可见线索** | css/style.css:1094-1101 · 1705-1714 · 997-1005 |
| F6 | `.scene-card` 是 content-box（`width: 150/92px` 不含 padding 12/6 + border 6 → 实际外宽 172/110px）；`#tankPick` 不换行（`flex-wrap: nowrap`）把 `.menu-page` 的 min-content 撑到 **1094px** | css/style.css:1654-1663 · 1695-1726 |
| F7 | **JS 不吞滚动**：全 `js/` 无 `touchmove` 监听；仅 `gesturestart/gesturechange`（双指捏合）、`selectstart`、触控键自身 `pointerdown` 调 `preventDefault`——滚动是纯 CSS 行为 | js/input.js:107-122 · 241-266 · 386-411 |
| F8 | 两菜单**不走 `mkPanelShell`**（它只服务合成/熔炉/宝箱三面板，`.mkp-box { max-height: 92vh; overflow: auto }` 顶对齐、无 F1 的居中溢出问题）；两菜单的共同底座只有 `mkMobPicker`（DOM 结构无缺陷，按钮尺寸是 CSS 的事） | js/mode-kit.js:518-666 · 1822-1883 · css/style.css:1824-1836 |
| F9 | id 是 JS 与测试的唯一契约：`test/mode-registry.test.js` 只断言 `id="arenaBackBtn"`/`id="tankBackBtn"`/页面 id **在场**（`html.includes`），不锁父子结构；arena.js / tank-range.js / button-icons.js / main.js 全部按 id 或类名接线 | test/mode-registry.test.js:32-43 · js/modes/arena.js:1291-1331 · js/modes/tank-range.js:71-91,121-159 · js/button-icons.js:1058 · js/main.js:47-56,323-326 |
| F10 | `.scene-card:hover { transform: translateY(-4px) }`、`.mob-btns button:hover`、`.count-row button:hover` **未**包在 `@media (hover: hover)` 里（模式卡包了）——触屏点过的卡会粘住「浮起」态 | css/style.css:1665 · 1126 · 1187（对照 639-656） |
| F11 | 菜单打开时游戏 HUD（`#hud` 文本、`#score` 记分、`#hotbar` 快捷栏、`#touchUI` 摇杆/动作键）在半透明遮罩下**看得见、点不到**（z-index 10/14/16 < #overlay 20）；`requestLock` 触屏分支直接置 `overlay.style.display='none'`，不经 `onLockChanged` | css/style.css:454 · css/touch.css:29 · js/input.js:47-55 · js/main.js:255-262 |

### 0.2 实测事实（无头 Chrome + CDP 触屏仿真；`(pointer: coarse)` 为真；DSF 2）

现状返回钮（`.back-pin`）位置——**scrollTop=0 时** / **滚到底时**：

| 视口 | 页 | 页高 / 视口高 | 返回钮 top（0 / 滚到底） | 返回钮 left | 结论 |
|---|---|---|---|---|---|
| iPad 横屏 1024×768 | 竞技场 | 1324 / 768 | **−266 / −556** | 43 | 任何滚动位置都不可见 |
| iPad 竖屏 768×1024 | 竞技场 | 1396 / 1024 | **−174 / −372** | 24 | 同上 |
| 横屏 1024×690（Safari 带工具栏） | 竞技场 | 1324 / 690 | **−305 / −634** | 43 | 同上 |
| 横屏 1024×768 | 坦克 | 786 / 768 | 3（标题被裁 9px） | **−23** | 勉强可见，左缘被裁 |
| 横屏 1024×690 | 坦克 | 758 / 690 | **−22** | −23 | 大半被裁 |
| 竖屏 768×1024 | 坦克 | 878 / 1024；页宽 **1094 > 768** | 85 | **−151** | 整颗在屏外左侧，横滚也够不到 |
| 桌面 1366×768 | 竞技场 | 879 / 768 | **−44 / −124** | 28 | 桌面小窗同样不可见 |
| 桌面 1920×1080 | 两页 | 不溢出 | 竞技场 112 / 坦克 152（滚不动） | 28 | 正常 |

**根因一句话**：`#overlay` 用 `justify-content: center`（主轴）+ `align-items: center`（横轴）居中一个比视口大的
`.menu-page`，溢出被**对称分到两侧**，而滚动区只包含终点方向（下/右）的溢出——起点方向（上/左）那一半永远在
滚动区之外；返回钮钉在页首左上，正好落在不可达区。竞技场因 1324px 的页高在所有 pad 视口必中；坦克页页高只有
786px，横屏靠 Safari 工具栏吃掉的 ~80px 出事，竖屏则是横向版同一根因（F6）。

现状触控目标（1024×768 实测）：`.mob-btns button` ≈ 62×78、间距 **4px**；`.count-row button` 高 **28px**；
`#tankMobPick .scene-card` 110×93；`#tankPick .scene-card` 172×≈185；`.back-pin` 110×50；游戏内浮动面板
`.pk-cnt-row button` **34×34**、`.pk-btn-row button` 高 45、`.pk-row` 列表 266px 可视 / 1071px 内容（要内滚 4 屏）。

---

## 1. 目标与验收锚

**验收锚（具象画面）**：孩子在 iPad 上（横着拿或竖着拿都一样）打开怪物竞技场或坦克演习场——第一眼就看到左上角
大大的「⬅ 返回」，右下角/底部的「开战」「出发」也一直在；怪物再多，手指上下滑列表就顺顺地滚，滑到头有回弹但
整页纹丝不动，返回和开战**怎么滑都还在**；卡片够大，一戳就中，不会点到旁边的。

- **G1 退出恒可达**：返回钮与主操作钮（开战/出发）在横竖屏、任意滚动位置都完整落在可视区内。
- **G2 内容区可滚动**：长内容（选怪列表）在触屏上可靠滚动，且整页**只有一个竖向滚动区**，不与任何手势冲突。
- **G3 儿童触控目标**：命中区下限 48px，卡片 ≥ 76×81px，间距 ≥ 8px。
- **G4 视觉语言延续**：体素/像素风、MC 质感厚边按钮、深色面板、大按钮少文字；颜色/圆角/投影全部取自既有 token。
- **G5 范围可控**：只动两页 + 它们共用的 CSS 骨架；`mkMobPicker`/`mkPanelShell` 零 JS 改动；不扩散到其他模式。
- **G6 桌面零回归**：桌面端（fine pointer、宽 > 900px）两页渲染**逐像素不变**（除 §6 两处文案）。

---

## 2. 方案对比与拍板

三案同页同数据原型（`.scratch/pad-menu-redesign/prototype.html`），同一套测量工装跑 3 视口 × 2 页：

| | **A 案 · 三明治（选定）** | B 案 · 仅固定底栏 | C 案 · 横屏右轨 |
|---|---|---|---|
| 结构 | 固定顶栏（返回+标题）+ 唯一滚动区 + 固定底栏 | 无顶栏；返回钮并入底栏最左；`.btn-row` sticky 贴底；`#overlay` 整页滚 | 横屏：左侧滚动内容 + 右侧 216px 固定操作竖轨；竖屏回落 A |
| DOM 改动 | 两页包三段 + 返回钮移入顶栏 | 两页包内容段；返回钮留底栏 | 同 A |
| 返回/主操作可视（6 组合） | **6/6 全可视**，滚到底后位置不变 | 6/6 可视 | 竞技场 3/3；**坦克横屏主操作钮溢出轨外（280 > 216）→ 不可视** |
| 滚动区 | 1 个（`.page-body`），`#overlay` 永不滚动 | 1 个（`#overlay` 整页） | 1 个，但内容宽只剩 808px |
| 竞技场滚动量（横屏） | 1631px（2.7 屏） | 1784px | **2319px**（内容变窄，行数变多） |
| 标题 | 常驻顶栏，给孩子「我在哪个菜单」的锚 | 随内容滚走；顶部透出游戏 HUD 文本与标题重叠（F11） | 常驻 |
| 底栏拥挤度 | 4 键（返回在顶栏），设置靠左 / 离开菜单两键靠右 | **5 键**同排 | 竖排 4 键 |
| 结论 | **采用** | 可行的最小改动兜底（若派令方要极简改动可用） | 否决 |

**拍板 A 案**。理由：① 退出与主操作是两条不同的「出口」，分置顶/底符合 iOS「返回在左上」惯例，6 岁孩子找返回
不会找错；② 单滚动区 + 铺满视口的固定页，彻底消灭「页首不可达」这一类问题，而不是只修两页的尺寸；③ 内容宽度
不损失（C 案每行少 1–2 张卡，滚动量多 42%）；④ 顶栏不透明，顺手盖住透出的 HUD 文本。

---

## 3. 布局规格【A 案定稿】

### 3.1 页面骨架（两页同构）

```
横屏 1024×768                                       竖屏 768×1024
┌────────────────────────────────────────────┐      ┌──────────────────────────────┐
│ [⬅ 返回]            怪物竞技场              │ 74px │ [⬅ 返回]      坦克演习场      │ 74px  ← 顶栏 固定
├────────────────────────────────────────────┤      ├──────────────────────────────┤
│     给红方和蓝方各挑一种怪物，然后点「开战」！  │      │ 先挑一辆坦克，再选一种怪物，出发！│
│ ┌ 红方 ────────────────┐ VS ┌ 蓝方 ───────┐ │      │ 🚙 选坦克                    │
│ │ 数量 -100 -10 - 8 + +10 +100 │   │ 数量 …     │ │ 可   │ [迷彩][沙漠][极地][熔岩]▸    │ ← 横向滚动
│ │ 总战力 1360（每只 170）      │   │ 总战力 …   │ │ 滚   │ 👾 选怪物                    │
│ │ [混合][僵尸][尸壳][溺尸]     │   │ [混合]…    │ │ 动   │ [僵][尸壳][溺][骷][流][沼]   │
│ │ 骷髅一家 [骷髅][流浪][沼骸][凋灵]…        │ │      │ [凋骑][流骑][凋灵骑][蜘蛛]…   │
│ │ ▮（向下滚动）             │   │ …          │ │      │ ▮（向下滚动）                │
│ └───────────────────────┘   └────────────┘ │      │ 每辆坦克的速度…               │
├────────────────────────────────────────────┤      ├──────────────────────────────┤
│ [战力配平：开] [清场]      [进入观战] [开 战] │ 86px │        [🚀 出发！]            │ 86px  ← 底栏 固定
└────────────────────────────────────────────┘      └──────────────────────────────┘
```

- 竖屏竞技场：双队**上下堆叠**（红方 → VS 整行 → 蓝方），每队占满内容区宽度；横屏：**左右并排**（对照一目了然）。
- 顶栏/底栏**不透明**（`rgb(12 16 24 / 94%)`），既给按钮稳定底色，也盖住遮罩后面透出的快捷栏/触控键（F11）。
- 内容区仍是半透明遮罩 + 3D 实景门面（沿用 menu-ui-design §0「活的门面」），观感语言不变。

### 3.2 DOM 结构（`index.html`，设备中立——桌面与触屏共用同一份）

规则：**所有 id、`data-*`、既有类名原样保留**（F9 契约）；只做「包三段 + 返回钮搬家 + `.keys` 分层」。
返回钮仍是 `<button class="play back-pin" id="xxxBackBtn">`（按钮像素图标工坊按 id 注入左箭头，不受影响）。

竞技场配置页（替换 index.html:122-162）：

```html
<div class="menu-page pad-frame" id="menuArena">
  <div class="page-top">
    <button class="play back-pin" id="arenaBackBtn">⬅ 返回</button>
    <h1>怪物<span>竞技场</span></h1>
  </div>
  <div class="page-body">
    <p>给红方和蓝方各挑一种怪物，然后点「开战」！</p>
    <div id="panel">
      <!-- 两个 .team-box 与 .vs 原样不动（index.html:126-142 逐字照搬） -->
    </div>
    <div class="keys">
      <div class="keys-help">
        <!-- 原 index.html:152-159（移动/跳跃/挖放/R·B/战力配平/怪物图鉴/特有技能/升级系统/克制关系）逐字照搬；
             <span id="arenaPowerNote"> 必须留在本层内（arena.js fillPowerNote 按 id 填充）；
             行尾原第 159 行末的 <br> 去掉（块级包裹后多余） -->
      </div>
      <span class="safe">你出生在南侧看台顶端，有玻璃护栏，怪物只会互相战斗，不会攻击你</span>
    </div>
  </div>
  <div class="btn-row page-actions">
    <button class="play primary" id="fightBtn">开 战</button>
    <button class="play" id="balBtn">战力配平：开</button>
    <button class="play" id="resumeBtn">进入观战</button>
    <button class="play" id="clearBtn">清场</button>
  </div>
</div>
```

坦克出发配置页（替换 index.html:181-196）：

```html
<div class="menu-page pad-frame" id="menuTank">
  <div class="page-top">
    <button class="play back-pin" id="tankBackBtn">⬅ 返回</button>
    <h1>坦克<span>演习场</span></h1>
  </div>
  <div class="page-body">
    <p>先挑一辆坦克，再选一种怪物，出发！</p>
    <div class="cfg-row-title" id="tankPickTitle">🚙 选坦克</div>
    <div id="tankPick"></div>
    <div class="cfg-row-title" id="mobPickTitle">👾 选怪物</div>
    <div id="tankMobPick"></div>
    <div class="keys">
      <div class="keys-help">
        <b>开车</b>：W 前进 · S 倒车 · A D 转向 &nbsp; <b>开炮</b>：左键 &nbsp; <b>上下车</b>：E &nbsp; <b>换怪物</b>：M &nbsp; <b>菜单</b>：Esc
      </div>
      <span class="safe">每辆坦克的速度、炮弹和爆炸都不一样 · 想换车就点左上角「返回」再挑一辆！</span>
    </div>
  </div>
  <div class="btn-row page-actions">
    <button class="play primary" id="tankGoBtn">🚀 出发！</button>
  </div>
</div>
```

要点：
- `.btn-row` 原地加类 `page-actions`（不新建容器，桌面端 `.btn-row` 规则零改动）。竞技场 `.btn-row` 里的返回钮
  从第 5 子**移走**进 `.page-top`；其余四钮 DOM 顺序不变（触屏端排布靠 CSS `order`，§3.4）。
- `.keys` 拆两层：键位/图鉴 → `.keys-help`；安心提示 `.safe` 留在外层（触屏端只隐藏 `.keys-help`）。
- `htmlhint` 过关即可（缩进沿用 index.html 现状）。

### 3.3 桌面端等价机制（为什么桌面一个像素都不变）

桌面端 `.page-body` 是 `display: contents`——它自己不产生盒子，子项直接成为 `.menu-page`（flex 列）的成员；
再用两条 `order` 把「按钮行」排回「键位说明」之前，渲染顺序 = 改造前：**标题 → 段落 → 面板 → 按钮行 → 键位说明**。
返回钮在桌面端仍是 `#overlay .back-pin { position: absolute; top: 12px; left: 12px }`（规则不动；触屏端才改 static）。

实测（1920×1080，fine pointer；现状页 vs 原型页；各块相对页面顶部的 top）：

| 块 | 竞技场 现状 → 原型 | 坦克 现状 → 原型 |
|---|---|---|
| h1 | 0 → 0 | 0 → 0 |
| 段落 p | 57 → 57 | 57 → 57 |
| 面板（#panel / #tankPick） | 94 → 94（1888×391 同） | 128 → 128（1094×199 同） |
| 怪物区 | 135 → 135（890×270 同） | 368 → 368（1888×298 同） |
| 按钮行 | 501 → 501（497×50 同） | 682 → 682 |
| .keys | 571 → 571 | 752 → 752 |
| 页高 | 879（原型因 .keys 占位文本不同不比） | **800 → 800** |

（宽度上仅返回钮 110→112、标题行 68→75 的差异来自原型用 emoji 代替真像素图标，非设计差异。）

### 3.4 CSS 照抄块 ① —— `css/style.css`（全设备：根因修复 + 三段骨架基座）

**(a) 改既有 `#overlay` 两条声明 + `.menu-page` 加一条**（style.css:443-458 · 495-500）：

```css
#overlay {
  position: fixed;
  inset: 0;
  background: linear-gradient(rgb(10 14 22 / 38%) 0%, rgb(10 14 22 / 58%) 62%, rgb(6 9 14 / 80%) 100%);
  display: flex;
  flex-direction: column;
  align-items: flex-start; /* 原 center: 页面比视口高/宽时溢出对称分到两侧, 起点(上/左)侧在滚动区外永远滚不到
    (竞技场返回钮失踪根因, docs/design/arena-tank-menu-pad-spec.md §0 F1) — 居中改由 .menu-page 的 auto 外边距承担 */
  justify-content: flex-start; /* 同上 */
  color: #fff;
  z-index: 20;
  text-align: center;
  overflow: auto;
  padding: 24px 16px;
}
```

```css
.menu-page {
  display: none;
  flex-direction: column;
  align-items: center;
  position: relative;
  margin: auto; /* 有余量时居中(=原 justify/align center 观感); 溢出时 auto 边距归零、起点对齐, 两端皆可滚达 */
}
```

> `justify-content: safe center` 能表达同一意图，但 Safari 支持版本不确定，本项目面向旧 iPad——`margin: auto` 是全引擎
> 通用写法。这两行是**T0 根因修复**：单靠它，1366×768 桌面竞技场的返回钮（现状 −44px）与竖屏坦克页的左缘就能滚到。

T0 在**真页面只注入这两行**的独立验证（不重排 DOM；返回钮在滚动起点时的 top/left）：

| 视口 | 页 | 注入前 top / left | 注入后 top / left | 滚动范围（注入后） |
|---|---|---|---|---|
| 1024×768 | 竞技场 | −266 / 43 | **24 / 43** | scrollTop 0→580 |
| 768×1024 | 竞技场 | −174 / 24 | **24 / 24** | 0→396 |
| 1024×690 | 竞技场 | −305 / 43 | **24 / 43** | 0→658 |
| 1024×768 | 坦克 | 3 / **−23** | 24 / **24** | scrollTop 0→42 · scrollLeft 0→94 |
| 768×1024 | 坦克 | 85 / **−151** | 85 / **24** | scrollLeft 0→350 |
| 1024×690 | 坦克 | −22 / −23 | 24 / 24 | 0→92 · 0→94 |

主菜单零影响：1920×1080 注入后 `#menuMain` 仍居中（top 222 = (1080−637)/2），桌面 1080p 竞技场返回钮注入前后同为
top 112。触屏主菜单（页高 753 > 可视 744）注入后从「居中裁顶 9px」变为顶对齐——是修复不是回归。

**(b) 新增三段骨架基座**（建议放在 `.back-pin` 规则之后、`.menu-page.page-night` 之前，同族相邻）：

```css
/* ---------- 配置页三段骨架(竞技场/坦克出发页; docs/design/arena-tank-menu-pad-spec.md §3) ----------
   .page-top(返回+标题) / .page-body(可滚动内容) / .page-actions(主操作行=原 .btn-row 加类)。
   桌面端 .page-body 走 display:contents 透传: 子项直接参与 .menu-page 的 flex 列, 两条 order 把
   按钮行排回键位说明之前 — 渲染顺序与改造前一致(标题→段落→面板→按钮行→键位说明), 观感逐像素
   不变(1920×1080 实测各块 top 全等, spec §3.3); 触屏端由 touch.css 的 pad-frame 规则接管成
   「固定顶栏 + 可滚动内容 + 固定底栏」(spec §3.5) */
.page-top,
.page-body {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.page-body {
  display: contents;
}

.menu-page > .page-actions {
  order: 2;
}

.menu-page > .page-body > .keys {
  order: 3;
}
```

### 3.5 CSS 照抄块 ② —— `css/touch.css`（置于既有 `@media (pointer: coarse), (width <= 900px)` 块**末尾**）

```css
  /* ---------- pad 框架页(竞技场/坦克出发配置页; docs/design/arena-tank-menu-pad-spec.md §3) ----------
     铺满视口的 flex 列: 固定顶栏(返回+标题) + 唯一竖向滚动区 .page-body + 固定底栏(主操作)。
     退出/开战/出发永不被内容挤出可视区; 选怪列表去内滚动, 整页只有一个滚动区。
     两栏不透明: 给按钮稳定底色, 也盖住遮罩后透出的快捷栏/触控键 */
  #overlay .menu-page.pad-frame {
    position: fixed;
    inset: 0;
    z-index: 1;
    margin: 0;
    align-items: stretch;
  }

  #overlay .pad-frame .page-top {
    flex: 0 0 auto;
    flex-direction: row;
    gap: 12px;
    padding: 8px 12px;
    padding-top: calc(8px + env(safe-area-inset-top, 0px));
    padding-left: calc(12px + env(safe-area-inset-left, 0px));
    padding-right: calc(12px + env(safe-area-inset-right, 0px));
    background: rgb(12 16 24 / 94%);
    border-bottom: 2px solid rgb(255 255 255 / 18%);
  }

  #overlay .pad-frame .page-top h1 {
    flex: 1 1 auto;
    min-width: 0;
    margin: 0;
    padding-right: 124px; /* 视觉居中补偿: 返回钮 112 + 间距 12 */
    font-size: 24px;
    letter-spacing: 3px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  #overlay .pad-frame .back-pin {
    position: static;
    flex: 0 0 auto;
    min-width: 112px;
    min-height: 56px;
    margin: 0;
  }

  #overlay .pad-frame .page-body {
    display: flex;
    flex: 1 1 auto;
    min-height: 0;
    padding: 8px 12px 12px;
    padding-left: calc(12px + env(safe-area-inset-left, 0px));
    padding-right: calc(12px + env(safe-area-inset-right, 0px));
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  /* 滚动列的子项不参与收缩: 滚动容器类子项(#tankPick)的 min-height:auto 失效, 会被压成一条 */
  #overlay .pad-frame .page-body > * {
    flex-shrink: 0;
  }

  #overlay .pad-frame .page-actions {
    flex: 0 0 auto;
    flex-wrap: wrap;
    justify-content: flex-start;
    margin: 0;
    padding: 10px 16px;
    padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px));
    padding-left: calc(16px + env(safe-area-inset-left, 0px));
    padding-right: calc(16px + env(safe-area-inset-right, 0px));
    background: rgb(12 16 24 / 94%);
    border-top: 2px solid rgb(255 255 255 / 18%);
    box-shadow: 0 -8px 24px rgb(0 0 0 / 35%);
  }

  #overlay .pad-frame .page-actions .play {
    min-height: 56px;
    padding: 10px 20px;
    font-size: 18px;
    border-radius: 12px;
  }

  #overlay .pad-frame .page-actions .primary {
    min-height: 64px;
    padding: 12px 36px;
    font-size: 22px;
    letter-spacing: 4px;
  }

  /* 竞技场底栏排布: 设置/工具靠左, 「离开菜单」的两键靠右(进入观战紧挨开战), 主键最右最大 */
  #overlay .pad-frame .page-actions #balBtn {
    order: 1;
  }

  #overlay .pad-frame .page-actions #clearBtn {
    order: 2;
  }

  #overlay .pad-frame .page-actions #resumeBtn {
    order: 98;
    margin-left: auto;
  }

  #overlay .pad-frame .page-actions #fightBtn {
    order: 99;
  }

  #overlay #menuTank .page-actions {
    justify-content: center;
  }

  #overlay #menuTank .page-actions .primary {
    min-width: 280px;
  }

  /* 触屏 :hover 会粘住(点过的卡一直"浮起"): 框架页内悬停语言归零, 改按压态(MC 按钮下沉观感, 与 #touchActs 同口径) */
  #overlay .pad-frame .page-actions .play:active,
  #overlay .pad-frame .back-pin:active {
    transform: translateY(2px);
  }

  #overlay .pad-frame .mob-btns button:active,
  #overlay .pad-frame .scene-card:active,
  #overlay .pad-frame .count-row button:active {
    transform: translateY(1px);
  }

  #overlay .pad-frame .mob-btns button:hover:not(.active) {
    background: rgb(0 0 0 / 30%);
  }

  #overlay .pad-frame .scene-card:hover {
    transform: none;
  }

  #overlay .pad-frame .scene-card:hover:not(.active) {
    background: rgb(255 255 255 / 8%);
  }

  #overlay .pad-frame .count-row button:hover {
    background: rgb(0 0 0 / 30%);
  }

  /* 键位说明在触屏无意义(没有键盘): 收起, 只留 .safe 安心提示行 */
  #overlay .pad-frame .keys-help {
    display: none;
  }

  #overlay .pad-frame .keys {
    margin-top: 12px;
  }

  /* 竞技场内容: 横屏双队并排(对照一目了然), 数量/战力行提到怪物列表上方(开页即见, 不用滚) */
  #overlay .pad-frame #panel {
    flex-wrap: nowrap;
    width: 100%;
    max-width: none;
    align-items: stretch;
    gap: 10px;
  }

  #overlay .pad-frame .team-box {
    display: flex;
    flex-direction: column;
    flex: 1 1 0;
    min-width: 0;
    padding: 10px;
  }

  #overlay .pad-frame .team-box h3 {
    order: 0;
    font-size: 17px;
  }

  #overlay .pad-frame .count-row {
    order: 1;
    margin-top: 6px;
    flex-wrap: wrap;
    font-size: 15px;
  }

  #overlay .pad-frame .count-row.pw {
    order: 2;
  }

  #overlay .pad-frame .mob-btns {
    order: 3;
    max-height: none;
    overflow: visible;
    gap: 8px;
    margin-top: 8px;
  }

  #overlay .pad-frame .vs {
    width: auto;
    align-self: flex-start;
    margin-top: 14px;
    font-size: 26px;
  }

  #overlay .pad-frame .mob-btns button {
    min-width: 76px;
    padding: 8px 6px 6px;
    gap: 4px;
    font-size: 13px;
    border-radius: 10px;
    text-shadow: 0 1px 2px rgb(0 0 0 / 60%);
  }

  #overlay .pad-frame .mob-btns button img {
    width: 40px;
    height: 40px;
  }

  #overlay .pad-frame .fam-group {
    gap: 8px;
    padding: 6px;
    border-radius: 12px;
  }

  #overlay .pad-frame .fam-head {
    font-size: 12px;
  }

  #overlay .pad-frame .count-row button {
    min-width: 48px;
    height: 48px;
    font-size: 16px;
    border-radius: 10px;
  }

  #overlay .pad-frame .count-row b {
    font-size: 22px;
    min-width: 48px;
  }

  /* 坦克出发页内容: 坦克行横向滚动(行内滚, 页面不再被它撑宽), 怪物网格去内滚动 */
  #overlay .pad-frame #tankPick {
    align-self: stretch;
    width: auto;
    min-width: 0;
    justify-content: flex-start;
    flex-wrap: nowrap;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 4px 6px 8px;
  }

  #overlay .pad-frame #tankPick .scene-card {
    width: 160px;
    padding: 12px 10px;
  }

  #overlay .pad-frame #tankPick .scene-card .big img {
    width: 72px;
    height: 72px;
  }

  #overlay .pad-frame #tankPick .scene-card h2 {
    font-size: 20px;
  }

  #overlay .pad-frame #tankMobPick {
    align-self: stretch;
    width: auto;
    max-height: none;
    overflow: visible;
    gap: 8px;
  }

  #overlay .pad-frame #tankMobPick .scene-card {
    width: 104px;
    padding: 8px 6px;
    border-radius: 12px;
  }

  #overlay .pad-frame #tankMobPick .scene-card .big img {
    width: 48px;
    height: 48px;
  }

  #overlay .pad-frame #tankMobPick .scene-card h2 {
    font-size: 14px;
  }

  #overlay .pad-frame .cfg-row-title {
    margin-top: 10px;
    font-size: 16px;
  }

  /* 竖屏 / 窄横屏(≤700px): 双队上下堆叠, VS 整行 */
  @media (orientation: portrait), (width <= 700px) {
    #overlay .pad-frame #panel {
      flex-wrap: wrap;
    }

    #overlay .pad-frame .team-box {
      flex: 1 1 100%;
    }

    #overlay .pad-frame .vs {
      width: 100%;
      margin-top: 0;
      text-align: center;
    }
  }
```

### 3.6 几何账（全部实数，原型实测 @1024×768 / 768×1024 / 1024×690；改任何一处须重排本表）

| 量 | 值 | 算式 / 来源 |
|---|---|---|
| 顶栏高 | **74px** | 8 + 返回钮 56 + 8 + 下边框 2（安全区另加 `env(safe-area-inset-top)`） |
| 底栏高 | **86px** | 10 + 键 64 + 10 + 上边框 2（另加 `env(safe-area-inset-bottom)`） |
| 返回钮 | 112×56，距屏左/上 12/8 | `min-width 112 / min-height 56` |
| 标题 | 24px 字，3px 字距，屏幕水平居中 | 右内边距 124 = 112 + 12 补偿 |
| 底栏键（竞技场，左→右） | 战力配平 158 · 清场 82 · 进入观战 120 · 开战 138，**全部高 64**（行内 stretch 与主键等高）；18px 字，主键 22px 字 4px 字距 | 实测 @1024 / @768 同排不换行 |
| 底栏键（坦克） | 出发 280×64 居中 | — |
| 内容区可视高 | 608 / 864 / 530 | 视口高 − 74 − 86 |
| 竞技场 `#panel` | 宽 1000（= 视口 − 24），高 1537（横）/ 2389（竖） | 横屏：红 473 + VS 33 + 蓝 473 + 间距 20 |
| 竞技场单队怪物列表高 | 横屏 1382 · 竖屏 1012 | 43 怪 + 混合编队，按族分簇随行流动 |
| 竞技场内容总高（滚动量） | 横屏 1631（+1023）· 竖屏 2483（+1619） | 段落 25 + 面板 + keys 24 + 内边距 |
| 坦克内容总高（滚动量） | 横屏 1098（+490）· 竖屏 1302（+438） | 坦克行 193 + 怪物网格 734/938 |
| 竞技场选怪卡 | **≥76×81**，头像 40×40，名 13px，间距 8 | 长名卡随文字加宽（现状同款行为）；每行 3–6 张（随簇） |
| 坦克怪物卡 | **122×94**，头像 48×48；横屏 7 列 · 竖屏 5 列 | 104 + padding 12 + border 6 |
| 坦克卡 | **186×181**，图标 72×72，名 20px；行高 193 | 160 + 20 + 6；横屏露出 5 张 + 第 6 张切边（滚动线索） |
| 数量钮 | **50×48**，数字 22px；数量行 449×48 不换行 | 6 钮一行在 449px 队框内放得下 |

---

## 4. 触控目标尺寸规格（6 岁儿童手指）

依据：9.7" iPad 132 CSS px/英寸，6 岁儿童指腹 ≈ 9–11mm ≈ **47–58 CSS px**；Apple HIG 下限 44pt。
本稿口径：**下限 48px**（≈9.1mm），可点卡片 **≥76×81**，相邻可点目标**间距 ≥8px**（防连点误触相邻卡）。

| 控件 | 现状（实测） | 定稿 | 依据 |
|---|---|---|---|
| 返回钮 `.back-pin` | 110×50，钉页首（不可达） | **112×56**，固定顶栏左 | 恒可达 + 下限以上 |
| 底栏普通键（战力配平/进入观战/清场） | 高 50，流内 | **高 64**（行内与主键等高），18px 字 | 主操作区 |
| 主键（开战/出发） | 高 50 | **高 64**，22px 字；出发宽 280 | 最重要的一颗最大 |
| 竞技场选怪卡 `.mob-btns button` | ≈62×78，间距 4 | **≥76×81**，头像 40，间距 **8** | 防误触相邻卡 |
| 谱系簇 `.fam-group` / 组头 `.fam-head` | padding 4 / 10px 字 | padding 6，圆角 12 / **12px 字** | 组界更清晰、字可读 |
| 坦克怪物卡 `#tankMobPick .scene-card` | 110×93，头像 40 | **122×94**，头像 48 | — |
| 坦克卡 `#tankPick .scene-card` | 172×≈185，图标 64 | **186×181**，图标 72，名 20px | — |
| 数量钮 `.count-row button` | 高 **28** | **50×48**，16px 字 | 现状远低于 44 下限 |
| 数量数字 `.count-row b` | 18px | 22px，min-width 48 | 读数醒目 |
| 游戏内浮动面板 `.pk-row button`（§7 T2b） | 64×81，头像 40 | **84×90**，头像 48 | 同族同档 |
| 游戏内浮动面板 `.pk-cnt-row button`（§7 T2b） | **34×34** | **48×48** | — |
| 游戏内浮动面板 `.pk-btn-row button`（§7 T2b） | 高 45 | **高 56**，17px 字 | — |

按压反馈（Emil 口径：按下即时可感，不做长动画）：按钮 `:active → translateY(2px)`（与 `#touchActs button:active`
同口径），卡片 `:active → translateY(1px)`；无 `ease-in`、无 `scale(0)`。悬停语言在触屏归零（§3.5 的
`:hover:not(.active)` 一组规则，F10；强制伪状态实测：已选卡 hover 后仍是红/蓝选中底，未选卡 hover 后仍是基色，按下
下沉 1px）。

---

## 5. 滚动与固定操作区策略

1. **单一竖向滚动区**：每页只有 `.page-body` 滚（`flex: 1 1 auto; min-height: 0; overflow-y: auto`）。`.mob-btns`、
   `#tankMobPick` 在触屏档**取消 `max-height` 内滚动**（`max-height: none; overflow: visible`），列表自然高度进内容区——
   孩子只需学会「在这个框里上下滑」一件事；不存在「在怪物小框里滑，滑到头又带动整页」的二段式手感。
2. **固定区不滚**：顶栏/底栏是 `.pad-frame`（`position: fixed; inset: 0` 的 flex 列）的 `flex: 0 0 auto` 成员，与内容区
   是兄弟不是父子——任何滚动位置都在原位。`#overlay` 对这两页不再滚动（它没有流内内容可滚）。
3. **横向只许行内滚**：`#tankPick` 是唯一横向滚动区（`overflow-x: auto; overflow-y: hidden; flex-wrap: nowrap`），
   `justify-content: flex-start`（溢出时左端可达——`center` 是同一根因的横向版）。内容区本体 `overflow-x: hidden`，
   页面 `scrollWidth === innerWidth`（实测三视口全等，无横向溢出）。
4. **滚动列子项 `flex-shrink: 0`**：`#tankPick` 这类滚动容器的 `min-height: auto` 失效，不加会被压成一条（原型实测 30px）。
5. **手势**：`.page-body` **不设** `touch-action`（保持 `auto`，继承 html/body 的 `pan-x pan-y` 口径）；纵向滑 = 内容区滚，
   在坦克行上横向滑 = 行内滚（iOS 对正交嵌套滚动区的方向锁定原生支持）；摇杆区 `#joyZone` 在 `#touchUI`（z 14）之下，
   被遮罩（z 20）挡住不抢手势——现状已如此，不改。
6. **回弹**：`overscroll-behavior: contain`（Safari 16+ 认，旧机忽略）——内容区滑到头的回弹不外溢；body 的
   `overscroll-behavior: none` 口径不变。惯性滚动 iPadOS 13+ 默认开启；若仍需支持 iOS ≤12 再加
   `-webkit-overflow-scrolling: touch`（按 touch.css 既有前缀登记口径加 stylelint 行内豁免）。
7. **开页归顶**：每次 `showPage()` 进入这两页，`.page-body.scrollTop` 置 0（`showPage` 里对目标页的 `.page-body` 补一行
   `scrollTop = 0`，**必做**——Chrome 实测 `display: none → flex` 后内滚动位**保留**（500 → 500），不会自动归顶；
   Safari 不保证，以行为为准不赌引擎）。数量/战力行已提到列表上方（D5），页首就是最常用的位置，归顶对孩子可预期。
8. **桌面不变**：fine pointer 且宽 > 900px 不进触屏媒体块，仍是「整页 `#overlay` 滚 + 返回钮钉左上」，只是 T0 修好后
   顶部/左侧溢出可达（1366×768 桌面竞技场受益）。
9. **键盘/Esc 链零改动**：`uiPause` / `onLockChanged` / `showPage` 逻辑不动；两页的 Esc、B 键、M 键行为同前。

---

## 6. 文案与视觉细节

| 项 | 现状 | 定稿 | 理由 |
|---|---|---|---|
| 竞技场副标题 `<p>` | 我的世界 · 环形竞技场 · 团队 PVP | **给红方和蓝方各挑一种怪物，然后点「开战」！** | 任务导向一句话（与坦克页「先挑一辆坦克，再选一种怪物，出发！」同款），6 岁读得懂；家长向的描述性副语在触屏让位给孩子指令。**两端同改**（桌面也受益，§3.3 等价性表中 p 宽 204→294 即此） |
| 坦克页 `.safe` | …想换车就按 Esc 回来再挑一辆！ | **…想换车就点左上角「返回」再挑一辆！** | 触屏没有 Esc；「返回」两端都在左上角，文案设备中立 |
| 顶栏标题 | 34px 大标题在页首 | **24px**，`怪物<span>竞技场</span>` 绿强调色不变，水平居中 | 顶栏高度有限；标题只做「我在哪」的锚 |
| 顶栏/底栏底色 | — | `rgb(12 16 24 / 94%)` + 2px `rgb(255 255 255 / 18%)` 分隔线；底栏上投 `0 -8px 24px rgb(0 0 0 / 35%)` | 取自模式卡基座（menu-ui-design §2.1 `rgb(15 20 28 / 82%)`）再压暗一档——按钮下要有稳定底色；阴影=「下面还有内容」的滚动线索 |
| 按钮配色 | — | **零新增颜色**：普通键/主键沿用 `#overlay .play` / `.play.primary` 现值（绿 `rgb(124 252 0 / 22%)`·`#9fe8a0` 边） | 视觉语言延续 |
| 选怪卡名 | 12px 白字无影 | 13px + `text-shadow: 0 1px 2px rgb(0 0 0 / 60%)` | 半透明遮罩压在亮天空上时的可读性 |
| `.keys` 键位说明+图鉴 | 两端全显 | **触屏隐藏** `.keys-help`，保留 `.safe` 行 | 没有键盘；309px 长文对孩子是噪声、对布局是 23% 的页高 |
| VS | 整行（触屏）/ 居中 | 横屏：队头同一行、`flex-start`；竖屏：整行 | 并排时首屏就能看到「红 VS 蓝」 |

---

## 7. 涉及文件与改动点清单

| 级 | 文件 | 改动点 | 量 |
|---|---|---|---|
| **T0 必做** 根因修复（全设备） | css/style.css | `#overlay` `justify-content`/`align-items` → `flex-start`；`.menu-page` 加 `margin: auto`（§3.4a） | 3 行 |
| **T1 必做** 三段骨架 | index.html | `#menuArena`、`#menuTank` 包 `.page-top/.page-body/.page-actions`，加 `pad-frame` 类；返回钮移入 `.page-top`；`.keys` 分层 `.keys-help`；两处文案（§3.2 / §6） | 两页重排，id 零变 |
| | css/style.css | 新增骨架基座（§3.4b） | 15 行 |
| | css/touch.css | 新增 pad-frame 块（§3.5），置于 coarse 媒体块末尾 | ≈330 行 |
| | js/main.js | `showPage(id)` 开头补：目标页 `.page-body` 存在则 `scrollTop = 0`（§5.7，内滚动位不自动归零） | 1 行 |
| **T2 必做** 触控目标 | （同 §3.5） | 卡片/数量钮/底栏尺寸与间距 | 已含 |
| **T2b 建议** 同族顺带 | css/touch.css | 坦克游戏内浮动选怪面板 `#mobPicker`：面板加宽封顶 + 按钮档位（下方照抄块）；真页面注入实测：1024×690 面板 512×424→800×542、列表可视 266→359px、部署/关闭 高 45→56、数量钮 34→48，`部署/关闭` 恒在面板底部 | 10 行 |
| | js/modes/tank-range.js | `onMenu()` 补 `togglePicker(false)`：暂停进菜单时收起浮动面板（现状 `.open` 会浮在菜单页之上，z 40 > 20） | 1 行，可选 |
| **T3 建议** 菜单下 HUD 清场 | js/main.js · js/input.js | 菜单可见时 `document.body.classList.add('menu-open')`（`onLockChanged(false)` 与 `requestLock` 触屏分支两处对偶）；CSS 隐藏被遮罩挡住的 `#hud/#score/#hotbar/#touchUI/#crosshair`（下方照抄块） | JS 2 行 + CSS 7 行 |
| 可选 P2 | — | 坦克底栏左侧加「当前选择摘要」芯片（迷彩战车 · 僵尸 ×6），滚下去也看得见选了什么 | 不在本票 |
| **不改** | js/mode-kit.js | `mkMobPicker` / `mkPanelShell` 零改动（F8） | — |

T2b 照抄块（触屏媒体块内）：

```css
  /* 坦克演习场 · 游戏内选怪浮动面板(同族指尖档): 面板加宽 + 高度封顶(列表内滚, 按钮恒在面板底部) */
  #mobPicker {
    width: min(760px, 94vw);
    max-height: calc(100vh - 180px);
  }

  .pk-row {
    flex: 1 1 auto;
    min-height: 0;
    max-height: none;
  }

  .pk-row button {
    min-width: 84px;
    padding: 8px 8px 6px;
    font-size: 14px;
  }

  .pk-row button img {
    width: 48px;
    height: 48px;
  }

  .fam-head {
    font-size: 12px;
  }

  .pk-cnt-row {
    font-size: 15px;
  }

  .pk-cnt-row button {
    min-width: 48px;
    height: 48px;
  }

  .pk-cnt-row b {
    font-size: 22px;
    min-width: 48px;
  }

  .pk-btn-row button {
    min-height: 56px;
    padding: 10px 24px;
    font-size: 17px;
  }
```

T3 照抄块（触屏媒体块内）：

```css
  /* 菜单打开时隐藏被遮罩挡住的游戏 HUD/快捷栏/触控键(看得见点不到=儿童误触陷阱);
     body.menu-open 由 main.js onLockChanged(false) / input.js requestLock 触屏分支对偶维护 */
  body.menu-open #hud,
  body.menu-open #score,
  body.menu-open #hotbar,
  body.menu-open #touchUI,
  body.menu-open #crosshair {
    visibility: hidden;
  }
```

T3 的 JS 两行（【实现自由度】，验收=下表 AC-9）：`onLockChanged(l)` 里 `document.body.classList.toggle('menu-open', !l)`；
`requestLock()` 触屏分支（input.js:51 置 `overlay.style.display='none'` 处）`document.body.classList.remove('menu-open')`。
T3 作用于**全部**菜单页（含主菜单）——主菜单背后的摇杆/快捷栏同样是被遮罩挡住的死控件，隐藏是净收益；若派令方
想限定范围，把选择器改成 `body.menu-open:has(...)` 不可取（旧 Safari 无 `:has`），改为在 `showPage` 里只对
arena/tank 页加类即可。

---

## 8. 验收标准

### 8.1 量化判据（原型实测值即验收基线；实机 iPad 横竖屏各走一遍）

| # | 判据 | 基线值（A 案） |
|---|---|---|
| AC-1 | 返回钮完整可视 | 1024×768 / 768×1024 / 1024×690 × 两页：`.back-pin` 矩形 = top 8..64、left 12..124（112×56），**滚到内容区底部后位置不变** |
| AC-2 | 主操作钮完整可视 | 开战 138×64 底缘距屏底 10；出发 280×64 居中；滚到底后不变 |
| AC-3 | `#overlay` 不滚动 | 两页 `overlay.scrollHeight === clientHeight`、`scrollWidth === innerWidth` |
| AC-4 | 唯一竖向滚动区 | 页内 `overflow-y: auto/scroll` 且内容溢出的元素**只有** `.page-body`；`.mob-btns`/`#tankMobPick` 无内滚 |
| AC-5 | 内容区可滚到底 | `.page-body.scrollHeight`：竞技场 1631（横）/2483（竖），坦克 1098 / 1302；末尾 `.safe` 行可见 |
| AC-6 | 无横向溢出 | `.menu-page.scrollWidth === innerWidth`；坦克行横向溢出只发生在 `#tankPick` 内，第 1 张卡左缘可达 |
| AC-7 | 触控目标 | §4 表「定稿」列逐项 ≥ 基线（卡片 ≥76×81、数量钮 ≥48 高、底栏键 ≥56 高、间距 ≥8） |
| AC-8 | 桌面零回归 | 1920×1080 fine pointer：§3.3 表各块 top 与现状全等；坦克页高 800；返回钮仍在左上 `12,12`；主菜单页观感不变 |
| AC-9 | （若做 T3）菜单打开时 `#hud/#score/#hotbar/#touchUI/#crosshair` 不可见，进入游戏后全部恢复 | `getComputedStyle(el).visibility` |
| AC-10 | 门禁 | `npm test`（含 mode-registry 三重命名守门、boot 冒烟、conventions 守门）与 `npm run lint`（stylelint 零错：range 记法媒体查询、`rgb(r g b / a%)` 现代色函数、一声明一行）全绿 |
| AC-11 | 开页归顶 | 在竞技场页把内容区滑到中部 → 返回主菜单 → 再进竞技场（或 ⏸ 回页）：`.page-body.scrollTop === 0`，第一屏即队头/数量行 |

### 8.2 实机走查单（iPad，横竖屏各一遍；两页各一遍）

1. 从主菜单点卡片进页 / 游戏中按 ⏸ 回页：**第一屏**看到左上「⬅ 返回」、底部「开战」或「出发」，标题在顶栏居中。
2. 在怪物列表上快速上下滑：内容区顺滑滚动，顶栏底栏不动；滑到头有回弹、整页不抖、不触发摇杆/跳跃。
3. 滚到列表最底：返回与主操作仍在原位；末尾安心提示行可见。
4. 坦克页横向滑坦克行：第 1 张（迷彩战车）到第 6 张（张廷彧号）都能滑到并点中；点中高亮为金色边框。
5. 点返回 → 主菜单；点开战/出发 → 进游戏；进游戏后快捷栏/触控键可见可用（T3 回归）。
6. Safari 工具栏收起/展开（页面上下滑时）：两栏始终贴住可视区上下沿。
7. 连点相邻两张怪物卡 10 次：每次只选中点的那张（间距 8px 防误触）。
8. 点过的卡不再「浮起」粘住（悬停归零），按下时下沉 1px。

### 8.3 建议的守门（【UI 建议】，派令方裁是否入票）

- `test/mode-registry.test.js` 扩一条：`.pad-frame` 页的返回钮在 `.page-top` 内、主操作钮在 `.page-actions` 内、
  `.page-body` 存在——防后人把返回钮又搬回流内。
- `test/boot.test.js` 冒烟后断言 `switchMode('arena'/'tank')` + `buildMenu` 不抛（现状已覆盖，提醒别因重排而红）。

---

## 9. 决策记录（本岗拍板，PO 可翻案）

| # | 决策 | 备选与否决理由 |
|---|---|---|
| D1 | **A 案三明治** | B 案可行但标题随滚走、顶部透出 HUD、底栏五键拥挤；C 案内容变窄滚动量 +42% 且坦克主键放不下（§2） |
| D2 | **桌面零回归**（`display: contents` + `order`）而非全端统一框架 | 桌面 ≥1080p 本就不溢出，统一框架是 PO 没要的视觉变更；T0 已顺手修好桌面小窗（1366×768）的返回钮 |
| D3 | **单滚动区**：触屏取消怪物列表内滚动 | 嵌套滚动对 6 岁是二段式手感且无可见线索（F5）；代价是竞技场要滚 2.7 屏——用 D4/D5 把「开页即用」的部分留在首屏抵消 |
| D4 | 竞技场**横屏双队并排**、竖屏堆叠 | 既有触屏规则一律换行堆叠（touch.css:301-314），横屏下两队长列表叠成 ≈2400px；并排只 1631px，且「红 VS 蓝」对照一目了然 |
| D5 | 数量/战力行**上移**到列表上方（CSS `order`，DOM 不动） | 列表变长后，数量钮若留在底部要滚 2 屏才够到；桌面上 `.team-box` 是块级，`order` 不生效、观感不变 |
| D6 | 底栏：设置/工具靠左，**进入观战紧挨开战**靠右，主键最右最大 | 「进入观战」和「开战」都是「离开菜单去战场」，语义相邻；游戏既有口径是右缘=动作（触控动作条在右），主键落右下拇指位 |
| D7 | 返回钮进**顶栏**左（而非并入底栏） | iOS「返回在左上」是孩子最熟的惯例；顶栏同时给标题一个固定锚 |
| D8 | 触屏**隐藏键位说明+图鉴**，保留安心提示 | 没有键盘；309px 长文对孩子是噪声、对布局是 23% 页高；家长在桌面仍可读 |
| D9 | 两处文案改为任务导向/设备中立 | §6；竞技场原副语是家长向描述语，坦克 `.safe` 的「按 Esc」在触屏不成立 |
| D10 | 触控目标**下限 48px、卡片 ≥76×81、间距 8** | 6 岁指腹 ≈47–58 CSS px（132 px/英寸）；现状数量钮 28px、卡间距 4px 是实打实的误触源 |
| D11 | **不动** `mkMobPicker` JS、**不动** `mkPanelShell` | 根因在页面骨架（F1/F2/F6），不在 kit；mkPanelShell 面板有 `max-height: 92vh` 顶对齐，无此问题（F8） |
| D12 | T3 隐藏被遮 HUD 列为**建议项**而非必做 | 不做也不影响可达性（两栏不透明已盖住按钮位）；但「看得见点不到」的摇杆/跳跃键对儿童是误触陷阱，做了净收益 |
| D13 | 根因修复用 `margin: auto`，**不用** `safe center` / `:has()` | 面向旧 iPad Safari，前者支持版本不确定，后者 15.4+ 才有 |
| D14 | 原型**不进主线**、不开分支 | 仓库惯例是过程材料落 `.scratch/`；定稿 CSS 已全部誊入本稿 §3.4/§3.5，原型只是证据，施工收口后可删 |
| D15 | 开页**归顶**（`showPage` 一行 JS）而非保留上次滚动位 | 内滚动位 `display:none` 重显后不会自动归零（Chrome 实测 500→500）；数量/战行已在页首，归顶可预期；保留滚动位要区分「主菜单进页」与「⏸ 回页」两条路，复杂且对孩子无感 |

---

## 10. 风险、边界与未覆盖

- **范围边界**：只改竞技场/坦克两页与其 CSS；建造页、探险页、主菜单**不套框架**（它们不溢出，T0 已保底；将来要套，
  加 `pad-frame` 类 + 包三段即可复用）。
- **mkPanelShell 系面板**（合成/熔炉/宝箱）不在本票：它们整盒 `max-height: 92vh; overflow: auto` 顶对齐，✕ 在盒顶
  滚回去够得到；若将来要「头/✕ 固定、内容滚」可另立票复用本稿骨架思路。
- **`display: contents` 的无障碍读法**：两个包裹层都是无语义 `div`，不涉及 role/焦点，无已知退化；Safari 11.1+ 支持。
- **iOS 版本**：惯性滚动按 iPadOS 13+ 口径；更老机型按 §5.6 加前缀属性。
- **Safari 工具栏**：按最小可视高 690px 验过（1024×690）；`position: fixed` 以可视区为基准，工具栏收展时两栏贴边。
- **手机**（宽 <700px 横屏）不是目标设备，但 §3.5 末尾媒体查询让双队回落堆叠，不至破版。
- **未做实机触屏验证**：本稿几何来自无头 Chrome 触屏仿真（`pointer: coarse` 真、`IS_TOUCH` 真），真 iPad 的滚动手感、
  回弹、Safari 工具栏行为以 §8.2 走查单为准——这是实现线验收的一部分，不是设计缺口。
- **T3 的主菜单副作用**：主菜单背后的摇杆/快捷栏在触屏也会隐藏（D12）；若 PO 不接受，按 §7 末段改为只对两页加类。
