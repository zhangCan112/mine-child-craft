# T-W2 架构设计：原型 demo 宿主 + 汇合

> 状态：**v1 · 完稿（2026-11-25）**——第一批（2026-11-24）落 §0 / §3 / §7 / §9，第二批补齐 §1 / §2 / §4 / §5 / §6 / §8 / §10 / §11 与附录 A、B；
> 九条退回项已于 2026-11-24 全部裁定，正式口径落 §9。
> 基线：取证时集成分支 `feat/world-tuning` @ `fba57ed`；续写时 tip 为 `7c39756`——相对 `fba57ed` 只动了票面一件（T-W2 实现注与验收项边界清单括注，实查 `git diff --stat`），
> js / css / index.html / server.js 零变化，§1 的读数仍对得上。票面 T-W2 / T-W2a 两节引自 `7c39756`；U9 定稿 v1.0.2 @ `66a2614`（票面「设计规格节」所记）。
> T-W1c 票分支 `tw1c` @ `5d3caaa`，只读已提交内容；W1c-00 = `032cec5`、W1c-01 = `4b99f11`。
> 权威件：票面 = docs/ 目录下 `world-tuning-tickets.md`（T-W2 / T-W2a / T-W2b / T-W2c / T-W2d 节）；
> U9 = docs/design/ 目录下 `world-tuning-demo-ratio-visual-spec.md` 定稿 v1.0.2；spec = docs/ 目录下 `world-tuning-spec.md`。
> 引用纪律：全文「文件 + 锚名」，不写裸行号。**§0–§11 的节号与主题映射日后修订保持不变**（先例：T-W1 蓝本的节号已被入库工件按名引用）。
> 口径：本文没有性能 / 内存实测数。几何数一律是**纸面几何（CSS 像素）**，非实机。vm 探针是开发机 Node v24 的行为口径实跑，不是性能口径。
> **iPad 5 零实测**。标【实证】的条目有实读或实跑支撑；标【推断】的没有。
> 取证方式：全程只读两个 worktree；未建代码图谱（集成 worktree 是只读目录，建图谱会往里写文件）。探针脚本在仓外
> `C:\Users\user\AppData\Local\Temp\opencode\`，不入库。
>
> **修订记录（2026-11-25，经理按 architect 的核对结论代改；§0–§11 的节号与主题映射不变）**：设计线质疑 §5.2 第 3 行「普通键 944，余 36」。architect 实读 css/touch.css 与 js/input.js 后裁决成立——动作条是纵向 flex、未设 `align-items`，键贴容器左缘，容器宽度随最宽的键定，「普通键 944」只在动作条没有主动作键时成立；右界 918 与三行零重叠的结论不变。据此代改：§5.2 几何表第 3 行并新增一条说明、§6.6 断言面两条（动作条统一取一个容器矩形，最坏情形含主动作键）、§1.2 V2 行、附录 A 复跑要点、§11.3、§9 退回项④与裁定清单④。**三条状态注记（对应原句未改，以本注为准）**：① W1c-01（`4b99f11`）与其注释修正（`d270f98`）已在集成分支，§0.3 第 1 行「在它落地之前，T-W2 只能做到 W2-01」已过时；② §0.3 第 3 行所令的补证已完成——§4.3 的读数（全链装载下隔离开时登记 3 键，无消费方、零真实写入）已由 T-W1c 主的第二版探针与预审 reviewer 的两个独立探针复现，`js/sync.js` 的 slot 注释已改准，判据不变；③ 文首基线一句之后 `js/config.js` / `js/sync.js` 因 W1c-01 预并而变（内容即 §1.6 所记），其余 js / css / index.html / server.js 仍零变化；U9 现为 v1.0.3（main `79de36f`，集成分支自 `362363e` 带入）——只动两处（表 SLOT `DEMO_ENTRY` 回填为 `?wtDemo=1`、§7.7 第 3 行右界 934 → 918），本文 §5.1 / §5.2 的对表与实算值不受影响。
>
> **修订记录（2026-11-25 第二批，经理按 architect 的同步清单代改；起因 = T-W2 主在 W2-00 … W2-02 施工中落的偏离，CP-1 已接受）**：① **装载清单化**——`WT_DEMO_SRC` 由单一路径改为逗号分隔清单 `'js/demo-host-core.js,js/demo-record-registry.js,js/demo-host.js'`，`js/main.js` 文件尾的装载器改为按清单序注入（每个 `async = false`，`onload` 只挂末项，每个 `onerror` 都退回 `init()`），并新增 `initDone` 重入守卫。这是蓝本的一处**设计缺陷**被施工纠正：入口脚本顶层就消费纯核心的全局名（`DemoTiers.mk()`），经典脚本装载序即依赖序，而纯核心与记录表不在 index.html（红线）；原稿只注入入口一个脚本，真跑会 ReferenceError。探针 E2 段没暴露，是因为它的宿主是个不消费核心名的桩。② **响亮失败语义补全**：判定面异常时「报红 ＋ 退回正常启动」——原稿只写「拒绝进入」，不退回会落一个没有模式的空页。③ 装具补面：`test/helpers/fake-dom.js` 的 `mkEl` 新增 `childNodes` 只读访问器；带参引导装具补 canvas 桩与 `querySelector(All)` 空结果面。④ 接缝内裁定入文：即时型当前档的会话内覆盖面、判档缺省回落基线、Z 系 css 扫描面收窄为「既有 css」、Z4 对 css/focus.css 既有类名 `demo-ok` 的精确豁免与哨兵。⑤ **蓝本卡表补漏**：书签「当前站高亮」的样式规则（`.demo-bm-cur`，U9 §7.5 G3）原先没有任何卡认领——W2-04 落了类切换（`9ea99ff`），样式规则没有卡做；经理 2026-11-25 裁定 T-W2 补一张小卡（W2-05 之后、W2-06 之前），卡表增补 W2-05b 一行，并同步 W2-04 / W2-06 / W2-07 三行、§5.1 的 G3 行与 CP-2（编号是工作号，以 T-W2 主所定为准）。据此代改：§0.1、§1.7、§2.1、§2.3–§2.5、§2.8、§3.1、§3.2、§3.5、§3.9、§4.2、§5.3、§5.7、§6.2–§6.5、§7、§11.1、§11.2、§11.4、附录 B。实现原文取自 tw2 分支（读到时 tip `c537040`）。

---

## 0. 一页结论

### 0.1 十问十答

| # | 问题 | 一句话结论 |
|---|---|---|
| 1 | 模块与装载 | **否决独立入口页**（体验馆设计 Q7 已否决过同款：重复主循环基建、boot 冒烟不守 script 序）；取「入口参数 `?wtDemo=1` ＋ 既有启动文件里的惰性装载缝」——`js/config.js` 加两个常量（`WT_DEMO_SRC` 是逗号分隔的装载清单）、`js/main.js` 加一个替代启动钩子、一个重入守卫与一个按清单序注入的装载器；宿主是**访客模式**（不进 `MODES` 映射、`js/mode-registry.js` 零改动、`loadScene` 链零改动、index.html 零 diff）；demo 文件全在 `js/demo-*.js` 与 `css/demo-host.css`。【实证：缝的原型在 vm 里跑通】 |
| 2 | 契约定形 | 三件套：`DemoHost.mountItem(item)` 挂子项、`item.provider` 是档位提供方契约、纯核心 `DemoTiers.plan()` 把一次点按判成 `none / instant / reload` 三型之一；未接入的槽是登记簿里的空位（整槽「未接入」、不可点）；重载型的状态载体是 URL，不落任何存储。【设计，待施工证】 |
| 3 | 存档隔离 | 取**内存隔离**（复用 T-W1c 的 `WT_DEV_STORE`），判定面并成一行 `WT_DEV_SYNC = WT_SIZE !== 160 \|\| WT_DEMO`；否决只读沙盒（旧档是 160² 坐标，载进放大图正是红线所指的错位）；证明 = 两会话逐字节钉测 ＋ demo 源文本键扫 ＋ 服务端镜像文件哈希的手玩核对。【实证：T-W1c 缝在 vm 里核对过，探针 D 段】 |
| 4 | chrome 落位 | 三行全是运行期注入的 DOM ＋ `css/demo-host.css`，逐条对 U9 §7.7；`score: 'none'` 走 `mkMode` 的 `chrome`；动既有模块只有三处入口缝（`js/config.js` / `js/sync.js` / `js/main.js`）加 `js/main.js` 的 DPR 冻结闸一行；桌面 = 指针锁走动、Esc 放出鼠标操作档位条，触屏 = 体验馆同款 `touchPlaying`。【几何实证；输入姿态是推断，未实机】 |
| 5 | 测试策略 | 绿 → 绿的零变化锁：装载序零 demo、主线零引用 demo 顶层名、boot 冒烟、T14 三钉、全量单测；先红后绿：两会话隔离、带参进得去、槽由占位变分段、两型切换、三行几何零重叠；行为红必须是 AssertionError，新接口缺席的红如实标「装具炸」。【设计】 |
| 6 | 卡序 | 8 卡 W2-00 … W2-07；**子弹 = W2-02（原子卡）**：入口 ＋ 隔离 ＋ 最小档位条 ＋ 自测提供方；W2-02 之前 W1c-01 必须已在基线上。首卡 W2-00，检查点两处（W2-02 后、W2-05 后）。【设计】 |
| 7 | T-W2a 是否另需架构 | **需要**：档三细格世界放不进全局体素平面、即时型三世界并存与整体替换、自由观察机位没有引擎入口、PLAYER 覆盖层、细件网格化不得动 mesh-core——五件都不是「照票施工」能吸收的。开工问题清单十条见 §8.2。【判断】 |
| 8 | 退回项 | 9 条（§9）：读法 2 条、U9 内部 3 条、归属 2 条、验收口径 2 条。**2026-11-24 已全部裁定，读法 9 / 9 成立**，正式口径落 §9；其中 ① 的口径已写进票面验收项。 |
| 9 | ADR | 建议**一件**：「开发态会话的入口与存档隔离」；拟号 0025（目录实查最大号 0023；0024 为 T-W1c 预留、尚未落盘）。契约名、chrome 版式、DPR 冻结闸、目录落位四件明示不立（§10.3）。 |
| 10 | 派主陷阱 | 见 §11，六组：入口缝 / 隔离 / chrome 与输入 / 测试纪律 / 人腿与留痕 / 合并与分支。 |

### 0.2 取舍一览

| # | 取舍 | 一句话理由 |
|---|---|---|
| 1 | 入口 = index.html 上的 URL 参数，不另开入口页 | 体验馆设计 Q7 的否决理由至今成立；票面与 U9 都写「带入口参数才进」 |
| 2 | 装载缝落在 `js/main.js`（组合根），旗标落在 `js/config.js`（参数读取单一出口） | 只有 main.js 能在自己调 `init()` 之前插入异步装载；先例 `?dev=1` 就是 config.js 旗标 ＋ main.js 消费 |
| 3 | 宿主是访客模式：`MODES.cur` 直落，不进 `MODES` 映射与注册表 | 进注册表就要 index.html 加卡加页（三重命名约定）；进 `MODES` 映射会红 boot 冒烟的键集等价断言 |
| 4 | 重载型状态载体 = URL，宿主零存储读写 | 隔离证明退化成「源文本键扫」；URL 可收藏转发，记录表能引它复现；关标签页即清 |
| 5 | 存档隔离 = 内存表，一个判定面 | T-W1c 已为非默认尺寸立了同款；再立第二套就是经理要避免的「两套」 |
| 6 | 跨子项切换一律重载 | ①②③ 的世界彼此不相容（样例场 / 大图 / 原型），同页拆除再建在 iPad 5 上是内存与残留风险 |
| 7 | 单一主变量（G10）由纯核心在 URL 归一时强制，并提供 `fixedTiers` 声明位 | 缺省行为就是 U9 原文；`fixedTiers` 已裁定 ③ 追认——T-W2c 可声明 `{size: '320'}`（§9 ③） |
| 8 | 轮次与 PerfKit 常驻是两个独立开关 | U9 §7.11 要求判读轮能读 PerfKit 的 dpr，绑定成一个开关就做不到 |
| 9 | 桌面保留指针锁走动，Esc = 光标态 | 光标态下相机天然冻结（表 CV-2），且零改动 `js/input.js`；自由光标 ＋ 拖动看视角需要引擎新入口 |
| 10 | demo 面板不寄生在 `#overlay` 里 | `#overlay` 是全屏 38%–80% 的渐变遮罩，隔着它比三档等于给画面加了一层混淆项 |
| 11 | 自测提供方两处：测试文件内联（永久）＋ 临时脚本（`&wtSelftest=1` 才装，末卡删） | 撤除后仍可证；且不带该参数进入时三槽确实是「未接入」，与验收原文一致 |
| 12 | 记录表列头 = 纯数据单一来源 ＋ CSV 模板导出 | ②③「直接沿用」需要一份机器可取的列序；T-W2d 在 iPad 上填表要有现成模板 |

### 0.3 需经理处理的事项（2026-11-24 已全部处置）

| # | 事项 | 处置 | 落处 |
|---|---|---|---|
| 1 | **W1c-01 要先在 T-W2 的基线上**——票面原写 T-W2 不依赖 T-W1c，但「并成一个判定面」要求 T-W2 改的那一行建立在 W1c-01 之上 | 已裁：W1c-00 ＋ W1c-01 经评审预并进集成分支（经理在独立副本预审）；票面已加「实现注」。**在它落地之前，T-W2 只能做到 W2-01** | §4.4、§4.5 |
| 2 | **iPad 5 局域网走通是人腿**（验收「iPad 5 本机经局域网打开 demo 入口走通一次」） | 已裁：由经理报 scrum-master 安排；留痕落 `.scratch/world-tuning-eng/tw2-acceptance.md`，只写日期与访问方式，不写局域网地址 | §11.5 |
| 3 | **`SYNC_KEYS` 在隔离开时仍有 3 个直调键**（本线探针的副产物，非本票范围） | 已令 T-W1c 主在全链装载下补证，**两边对上才采信**；证据写实见 §4.3。修法两种，本设计不替它裁 | §4.3 |
| 4 | **demo 文件落位** | 已裁：平铺 `js/demo-*.js`，不开子目录、不改 docs/conventions.md §1.1 目录宪法 | §2.4 |
| 5 | **九条退回项** | 已裁 9 / 9，正式口径见 §9 | §9 |

---

## 1. 基线与现状证据（实读 / 实跑）

来源标记：**【读】** = 实读源码或文档；**【跑】** = 仓外探针在开发机 Node v24 实跑（行为口径，不是性能口径）。全部用「文件 + 锚名」指位，不写行号。

### 1.1 装载与启动链

| # | 事实 | 来源 |
|---|---|---|
| L1 | index.html 共 164 个 `<script src>`（`lib/` 之外），全部是经典 `defer` 脚本；`js/config.js` 排第 2，`js/main.js` 排最后 | 【跑】探针解析 ＋【读】index.html |
| L2 | `js/main.js` 文件尾同步调 `init()`。`init()` 的次序：加载屏退场 → `DEV` 时给 body 加 `dev-on` → `PerfKit.init()` → `buildMenu()` → `Avatar.setItem` → `SyncDB.ready.then(setupBudgets)` → `switchMode('arena')` → `showPage('main')` → resize 监听 → `requestAnimationFrame(loop)` | 【读】js/main.js 的 `init` |
| L3 | `switchMode(id)` 末尾查 `ModeRegistry.all.find((m) => m.id === id).mood`——对未注册的 id 调它是 TypeError。`buildMenu()` 对注册表每一行取卡并写 `onclick`——注册表每一行必须在 index.html 有卡 | 【读】js/main.js 的 `switchMode` 与 `buildMenu` |
| L4 | `MODES` 是模式注册表的「仅存合法影子」；boot 冒烟断言 `MODES` 键集等于注册表 id 集、每键 `init` 可调 | 【读】GLOSSARY「模式注册表」· test/boot.test.js「MODES 影子清单」 |
| L5 | `mkMode(cfg)` 的 `init()`：先 `applyChrome()`——`#score` 的 display 取 `cfg.chrome.score`、缺省 `'none'`，快捷栏仅 `chrome.hotbar === 'flex'` 时显示；再 `Input.setActions(cfg.touch || null)`；`onHighlight` / `onMenu` / `buildMenu` / `onPageHide` 白名单透传；`onKey` 里 `KeyB` 默认 `uiPause()`；没有 `cfg.hud` 就清空 `#hud` | 【读】js/mode-kit.js 的 `mkMode` |
| L6 | `Input.setActions(list)`：`!list || !IS_TOUCH` 时把整个 `#touchUI` 藏掉——摇杆、跳跃、⏸📷 一并消失 | 【读】js/input.js 的 `Input.setActions` |
| L7 | 桌面：画布 `click` 在未锁时 `requestLock()`；画布的 `pointerdown` 对 `pointerType === 'mouse'` 且非触屏环境的指针直接 return。触屏：⏸ → `uiPause()` → `touchPlaying = false` 并回调 `Input.onLockChange(false)` | 【读】js/input.js 的 `requestLock` / `uiPause` 与画布 `pointerdown` 监听 |
| L8 | `onLockChanged(l)`：先把 `overlay.style.display` 置为 `'none'` 或 `'flex'`；解锁时模式有 `onMenu` 就交它，否则 `showPage(curModeId() || 'main')` | 【读】js/main.js 的 `onLockChanged` |
| L9 | `loadScene(buildFn)`：清场 → 建 → 流体激活 → 光场全量 → `rebuildAll()`（渐进铺满，`pumpRemesh` 每帧出队） | 【读】js/world.js 的 `loadScene` · GLOSSARY「场景装填」 |
| L10 | eslint 的 `scanModuleGlobals` 递归遍历 js/（对目录递归），把全仓顶层声明登记成全局名 | 【读】eslint.config.mjs |

### 1.2 画面与输入的占位

| # | 事实 | 来源 |
|---|---|---|
| V1 | `#overlay`：`position: fixed; inset: 0`，背景是全屏渐变遮罩（顶部 38% → 62% 处 58% → 底部 80%），`z-index: 20` | 【读】css/style.css 的 `#overlay` |
| V2 | 触控件（css/touch.css）：`#touchUI` 铺满视口、`z-index: 14`，自身 `pointer-events: none` 而子件 `auto`；⏸ `right 14 / top 14 / 52px`；📷 `right 76`；小键区 `#touchTop` `right 14 / top 76`、**纵向一列**（`flex-direction: column`）、键 46px、间距 8px；动作条 `#touchActs` `right 18 / top 118 / bottom 180`、纵向 flex 且未设 `align-items`、无 `left` / `width`（宽度随最宽的键定）、键 62px、主动作键 `.main` 88px；跳跃 `right 26 / bottom 96 / 64px`；摇杆区 40vw × 62vh | 【读】css/touch.css |
| V3 | `#hud` 在左上（`top 10 / left 12`）；`#score` 顶部居中（`top 10 / left 50%`）；`#hotbar` 底部居中；`#fade` z 15、`#hotbar` z 16；三条全宽错误条 `#netDead` z 60、`#glLostBar` z 9998、`#runtimeErr` z 9999 | 【读】css/style.css · js/main.js 的错误条 |
| V4 | PerfKit：`?perf=1` 才常驻；HUD `position: fixed; bottom: 0; left: 0; z-index: 9997; pointer-events: none`；1Hz；读数没有内存项；击杀代理用 sessionStorage 心跳（键 `perfBeat` / `perfKills` / `perfClean`，经别名 `ss`） | 【读】js/perf-kit.js |
| V5 | DPR 初值在 js/world.js（`renderer.setPixelRatio(Math.min(devicePixelRatio, IS_LOWCORE_TOUCH ? LOWCORE_DPR_MAX : 2))`）；自适应的施加点在 js/main.js 的 `adaptDpr()`（桌面早退 → LPM 早退 → `QualityCore.step` → `setPixelRatio`）；js/quality-core.js 是纯决策核心，不碰 renderer | 【读】js/world.js · js/main.js · js/quality-core.js · GLOSSARY「画质核心」 |
| V6 | `CameraRig` 只有 `apply / cycle / mount / aim / holdAim`，是「玩家视角的唯一入口」，没有自由机位覆盖口 | 【读】js/camera-rig.js 头注释 · GLOSSARY「相机装置」 |
| V7 | 玩家状态的意图入口：`ModeKit.spawn(x, y, z, {yaw, pitch})`（同时落朝向与俯仰，并记住出生点）、`setFly`。六绑定可写白名单的唯一权威在 js/voxel.js 玩家段头注释；守门只扫 `js/modes/` | 【读】js/mode-kit.js 的 `kitSpawn` · GLOSSARY「玩家状态」· test/conventions.test.js |

### 1.3 存储与网络触点（全量盘点）

盘点方法：js/ 下全部文件去注释后正则扫 `localStorage.*` / `sessionStorage.*` / `indexedDB` / `document.cookie` / `fetch(`。别名写法首扫会漏（PerfKit 的 `ss`），经实读补入。

| 文件 | 触点 | 性质 |
|---|---|---|
| js/sync.js | localStorage 读 / 写 / 删；`fetch('/id')`、`fetch('/progress…')` 的 GET 与 POST | **唯一的存档面。** `SyncDB.init()` 把服务端镜像的每一个键写进 localStorage；`get / set / remove` 直写 localStorage；`slot()` 创建即 `registerSyncKeys`；`push()` POST 整份 cache |
| js/audio-vol-ui.js | localStorage 读 1 / 写 1 | 音量偏好，设备级，有意不进 `SyncDB` |
| js/perf-kit.js | sessionStorage 心跳 3 键 | PerfKit 遥测，`?perf=1` 才有 |
| js/main.js | `fetch('/ping')` | 心跳，只读 |
| js/audio.js | `fetch` × 2 | 音频资源 |

- server.js：`listen(PORT, '0.0.0.0')`，默认端口 8080（命令行首参可改）；静态文件 `Cache-Control: no-store` ＋ ETag；数据落 `data/devices.json`、`data/progress-<id>.json`、`data/play-extra.json`；启动时在控制台打印局域网访问地址。【读】server.js
- `SYNC_KEYS` 的全部消费点只有一处：js/sync.js 的 `SyncDB.init()` 里「老玩家本地有进度而服务端还没有 → 补传」那个循环。【读】

### 1.4 旁路宿主先例

| 先例 | 内容 | 对本设计的意义 |
|---|---|---|
| docs/ 目录下 `dev-mode-design.md` 的 D1 | `DEV` 旗标收口 js/config.js，「参数读取单一出口」，main.js 只消费 | 入口旗标落 config.js 的依据 |
| 同件 D2 | dev 预算全开，但**存档照常写**（拍板 2026-10-28） | `?dev=1` 不是隔离，宿主不得依赖 `DEV` |
| docs/ 目录下 `showroom-design.md` 的 D1 | 三候选：A 选定（卡带 `dev` 类 ＋ CSS 默认藏 ＋ `body.dev-on` 解锁）；B 否决（main.js 运行时藏）；**C 独立 lab.html 否决**——理由是「重复主循环基建、boot 冒烟不守 script 序」 | 独立入口页这个手法已被否决过一次 |
| js/modes/showroom.js | `mkMode({id: 'showroom', chrome: {score: 'none', hotbar: 'flex'}, …})`；`init` 里 `touchPlaying = true`、`overlay.style.display = 'none'`；`onMenu` 里按需再把 overlay 藏回去 | 访客式直进与 `onMenu` 接管的原型 |
| test/showroom-mode.test.js、test/showroom-core.test.js | 「数据隔离键扫——源文本零存储 API 名 / 零存档键字面量（含注释）」 | demo 键扫的同款口径 |
| test/boot.test.js | 按 index.html 真实顺序在共享 vm 装载（`lib/` 除外）；sandbox 的 `location` 只有 `protocol`，`document` 是全放行桩，localStorage 是内存真件 | 带参引导装具的蓝本 |

### 1.5 守门测试的扫描面

| 守门 | 扫什么 | 对 demo 的含义 |
|---|---|---|
| test/conventions.test.js：命名 / 头注释 / `-core`·`-registry` 配同名单测 / 文本卫生 | 递归遍历 js/ ＋ server.js；同名测试按 basename 找 `test/<name>.test.js` | 平铺的 `js/demo-host-core.js`、`js/demo-record-registry.js` 各配一件同名测试即可 |
| test/conventions.test.js：文档指针零死链 | js / test / docs / learning-records 与根文件；**不扫 `.scratch/`** | demo 文件的注释里只要出现 `docs/…md`，就必须指向已落盘文件 |
| test/conventions.test.js：玩家六绑定 | 只扫 `js/modes/` | 要覆盖 demo 文件得扩一个文件名前缀（W2-00） |
| test/conventions.test.js：假 DOM 工厂 | test/ 里不许定义 `fakeEl` / `mkEl` / `mkFakeEl` | 假元素一律取 test/helpers/fake-dom.js 的 `mkEl` |
| test/boot.test.js | 无参数全链装载、`MODES` 键集、`switchMode` 全 id、竞技场冒烟 | 无参数路径的主锁；本票不改它 |
| test/mode-registry.test.js | index.html 的卡 / 页 / script 次序；main.js 的 `MODES` 行；`dev` 三层派生 | 本票不改 index.html，自然全绿 |
| test/world-rings.test.js | T14 三钉 | 本票不碰 |

### 1.6 T-W1c 已提交内容的实况（`git show 4b99f11`，另核 `4b99f11..5d3caaa`）

- `4b99f11` 触及：`js/config.js`、`js/sync.js`、`test/helpers/sized-world.js`、`test/size-tiers.test.js`、`.scratch/world-tuning-eng/` 下的 T-W1c 验收记录。
- `js/config.js`：`WT_SIZES`、`WT_SIZE`（正则解析 ＋ `typeof location` 守卫 ＋ try/catch，缺省与非法回 160）、`NCX / NCZ` 改派生、`PHASE1_CENTER`。
- `js/sync.js`：`const WT_DEV_SYNC = WT_SIZE !== 160;`、`const WT_DEV_STORE = Object.create(null);`，六个方法各加一个分支（`init` 旁路、`get / set / remove` 分流、`slot` 不注册、`push` 空转）。
- `4b99f11..5d3caaa` 的两个后续提交（`6cd1876`、`5d3caaa`）触及 adventure-core / scene-kit / prefab-kit 及其测试，**没有再碰这两个文件**。

### 1.7 探针读数（`wt2-arch-probe.js`，MATCH 36/36）

| 段 | 条件 | 读数 |
|---|---|---|
| A | 集成 HEAD，无参数 | `MODES.cur = arena`；`/id` 与 `/progress` 各被请求；镜像键回填进 localStorage；`SYNC_KEYS = 11` |
| B | 集成 HEAD，`?wtDemo=1` | 与 A 全同——**带参数的现状就是没有 demo** |
| C | 换入 tw1c 的 config.js ＋ sync.js，无参数 | `WT_DEV_SYNC = false`；发 `/id` 与 `/progress`；镜像键写进 localStorage；`SYNC_KEYS = 11` |
| D | 同上，`?wtSize=320` | `WT_DEV_SYNC = true`、`WT_SIZE = 320`；**零网络存档面**；**localStorage 零键**；`SyncDB.set` 的写入落在 `WT_DEV_STORE` 且没进 localStorage（阳性对照）；`ready` 立即 resolve；`push` 空转。FINDING：`SYNC_KEYS` 仍登记 3 个键（§4.3） |
| D2 | 同上，`?wtDemo=1` | `WT_DEV_SYNC = false` 且发 `/id`——tw1c 的判定面还没有 demo 位，**这就是并轨的必要性证据** |
| E1 | 启动缝原型，`WT_DEMO_SRC` 为空 | 同步 `init`；没注入 script；真存档路径与 A 全同 |
| E2 | 启动缝原型，`WT_DEMO_SRC = 'js/demo-host.js'`（宿主是不消费纯核心名的桩） | 装载完成前 `MODES.cur` 仍是 null（竞技场没建）；恰注入一个 script；onload 后 `init` 被调且走了 `bootOverride`；预算账本照建。施工时清单扩为三项、装载器改为按清单序注入（修订记录第二批 ①）；本行读数仍是单脚本原型的 |
| E3 | 同上，onerror | `init` 被调、进竞技场（退回正常启动） |
| G | 三行 × 触控件纸面几何（iPad 1024×768、桌面 1920×1080） | 四行均与 ⏸📷、小键区、动作条、跳跃、摇杆区、PerfKit HUD、快捷栏零相交；`#score` 与第 1 行几何上必然相交，另论（§5.2） |

探针自身出过三次错，都在探针侧修、没有动断言口径：`document.createElement` 对所有标签都返回记录对象（破坏了 canvas 桩）；同一个 script 元素被记了两次；小键区按横排估算。第三条曾让我误报「3 枚小键即压书签条」，对 css/touch.css 实读后撤回。

---

## 2. 问题一：模块与装载

### 2.1 四种手法取舍

| 手法 | 是什么 | 结论 | 理由 |
|---|---|---|---|
| A 独立入口页 | 新开一个 HTML，复制 index.html 的 DOM 与脚本清单，再追加 demo 脚本 | **否决** | ① 体验馆设计的 Q7 已否决过同款；② 第二份脚本清单（164 条）和整份菜单 DOM 必漂移，boot 冒烟只守 index.html；③ 并没有消解「接管启动」——main.js 照旧进竞技场与主菜单；④ 与票面、U9 的「带入口参数才进」不符 |
| B 入口参数 ＋ 既有启动文件里的惰性装载缝 | index.html 上的 `?wtDemo=1`；main.js 文件尾不直接 `init()`，先按清单序异步装载宿主脚本（纯核心 → 记录表清单 → 入口） | **选定** | index.html 零 diff；无参数路径只多一次对空串的判断；加载屏天然盖住异步装载；竞技场根本不建；宿主在 `init()` 之前就位，`init()` 的全部接线原样复用 |
| C 服务端改写 HTML | server.js 在请求带参数时往 HTML 里注入 script 标签 | 否决 | 只在「文件 diff 为零」的读法下才需要（§2.2） |
| D 启动后接管 | 让游戏照常启动，宿主脚本事后装载并拆掉竞技场背景 | 否决 | 白建一次竞技场（iPad 5 上的时间与内存，未实测）；要么运行期往注册表 push 行，要么复制一份 `switchMode` 的清场序列；启动到接管之间的闪现窗口要另盖 |

### 2.2 「文件 diff 为零」读法下的替代方案与代价

退回项 ① 若被读成「所有默认路径文件零 diff」，B 就不成立，只剩 C。代价：
- server.js 要按参数改写 HTML，在 `js/main.js` 那个标签之前插入宿主标签。这仍然绕不开「main.js 会进竞技场与主菜单」——宿主标签在 main.js 之前执行，想接管启动只能运行期替换别的对象的方法，或者仍做启动后接管。
- demo 入口在 `file://` 直开形态下不可达；带参引导没法用「解析 index.html」来守，要另立服务端测试。
- 运行时实际装载序与 index.html 不再是同一份东西，「index.html 装载序」那类守门断言失去意义。

**已裁定 ①（2026-11-24）**：按行为 diff 为零施工，文件 diff 的边界清单就是三处入口缝——票面验收项已带括注（原文见 §9）。本节留作「若当时读成文件 diff 为零」的代价记录。

### 2.3 入口缝的施工级改法（主线侧的全部改动）

**js/config.js**——两个常量，放在 `DEV` 旗标之后。**不要**放进尺寸开关那段注释块：T-W1c 的收口卡会改写那段注释（§4.5）。

```js
/* ---------- demo 宿主入口 (T-W2, 开发专属; 票面 T-W2 要求 2) ----------
   ?wtDemo=1 才进原型 demo 宿主; 无参数 = false, 路径零变化。读法同 DEV / WT_SIZE。
   WT_DEMO_SRC 非空时 main.js 按清单序异步装载宿主脚本再启动(装载期求值,
   逗号分隔; 末项 = 宿主入口, onload/onerror 挂它, 前两项是主体依赖的
   纯核心与记录表清单, 必须先于入口求值: 经典脚本共享词法环境, 装载序即
   依赖序; demo 专属文件不在 index.html)。WT_DEMO 同时是 js/sync.js 隔离
   判定 (WT_DEV_SYNC) 的一个析取项——必须先于它求值。 */
const WT_DEMO = (()=>{
  try {
    return /(?:^|[?&])wtDemo=1(?:[&#]|$)/.test((typeof location !== 'undefined' && location.search) || '');
  } catch (e) {
    return false;
  }
})();
const WT_DEMO_SRC = WT_DEMO ? 'js/demo-host-core.js,js/demo-record-registry.js,js/demo-host.js' : '';
```

**js/sync.js**——只改判定行，头注释补一句。

```js
const WT_DEV_SYNC = WT_SIZE !== 160 || WT_DEMO; /* 非默认尺寸, 或开发专属入口(demo 宿主) */
```

**js/main.js**——五处：两个顶层 `let`、`init()` 开头的重入守卫两行、`init()` 里那两行启动语句进 `else`、文件尾换成按清单序注入的装载器。下面按落位依次给出（照实现原文）。

```js
/* 「替代启动钩子」(开发专属入口用, T-W2): 非空时 init() 不进竞技场背景与
   主菜单, 交它接管 — 写面唯一合法者是 demo 宿主入口脚本(经 main.js 文件尾
   的装载器 onload 之前的顶层赋值); 缺省 null = 路径与从前逐字相同
   (共享词法环境跨文件写, conventions §2.1 用 let) */
let bootOverride = null;
let initDone = false; /* init 重入守卫: demo 清单的每个脚本失败都要退回 init,
   而成功路径末项 onload 只该跑一次 — 无参数路径本就只调一次, 守卫零影响 */

function init() {
  if (initDone) return;
  initDone = true;
  /* …其余不动… */
  /* 缺省: 后台加载竞技场作为主菜单背景(这两行是原有启动语句, 进 else 只换位置不换行为;
     demo 会话由 bootOverride 接管, 不走这里) */
  if (bootOverride) {
    bootOverride();
  } else {
    switchMode('arena');
    showPage('main');
  }
  /* …其余不动… */
}

/* ---------- 文件尾启动(T-W2 装载缝) ---------- */
if (WT_DEMO_SRC) {
  const demoList = WT_DEMO_SRC.split(',');
  const demoLast = demoList[demoList.length - 1];
  for (const src of demoList) {
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    if (src === demoLast) {
      /* 全部就绪才 init — 此时入口顶层已把 bootOverride 赋好(装载序即依赖序);
         前两项的成功不触发 init(否则会在 bootOverride 就位前走正常启动) */
      s.onload = () => init();
    }
    s.onerror = () => init(); /* 任一装载失败 → 退回正常启动, 游戏照常可玩 */
    document.head.appendChild(s);
  }
} else {
  init();
}
```

无参数路径的等价性：`WT_DEMO_SRC` 是空串，所以同步 `init()`；`bootOverride` 是 null，所以进竞技场与主菜单——那两行语句原样待在 `else` 分支里；`initDone` 守卫零影响（`init()` 本就只调一次，CP-1 时经理独立核过）。单脚本原型在 vm 里跑过（§1.7 的 E 段），清单化后的形态由 `test/demo-host.test.js` 的 T1、T2 覆盖。带参数路径上，清单里**每个**脚本的 `onerror` 都退回 `init()`、末项的 `onload` 也调 `init()`，守卫保证只启动一次。**清单序即依赖序**：往清单里加文件只能加在入口之前；入口必须保持末项（装载器只给末项挂 `onload`）。

### 2.4 文件清单与命名（平铺）

经理裁定走平铺，照办。如实补一句：子目录其实可行——eslint 的全局扫描与守门测试都递归遍历 js/，同名测试按 basename 配对（L10、§1.5），所以经理列的两个不确定性实查都不成立；但平铺同样没有硬障碍，而且零规范改动。

| 文件 | 后缀语义 | 职责 | 去向 |
|---|---|---|---|
| `js/demo-host-core.js` | `-core`（纯逻辑，零 THREE · 零 DOM） | `DEMO_SLOTS`、`DemoTiers`（登记簿 ＋ `plan`）、`DemoUrl` | 拍板后随宿主清理或转正 |
| `js/demo-record-registry.js` | `-registry`（清单唯一权威，纯数据） | 走查记录表 / 量测记录表 PERF / 拍板记录表的列头与 `demoToCsvRow` | 同上；T-W2d 用到收口 |
| `js/demo-host.js` | 无后缀（THREE / DOM 装配） | `DemoHost`、`DemoMode`、启动接管、chrome 装配、子项装载清单 | 同上 |
| `js/demo-selftest-item.js` | 无后缀 | 临时自测子项，仅 `wtSelftest=1` 时装载 | **W2-07 删除** |
| `css/demo-host.css` | — | 三行与面板的样式 | 随宿主 |
| `test/demo-*.test.js` 六件 | 镜像命名 | §6 | 随宿主 |
| `test/helpers/demo-boot.js` | 无后缀（测试装具；先例 `test/helpers/sized-world.js`） | 带参全链引导装具（§6.4） | 随宿主 |

**删除边**（票面要求 10）：`js/demo-*.js`、`css/demo-host.css`、`test/demo-*.test.js`、`test/helpers/demo-boot.js`，加主线三处入口缝（`WT_DEMO` / `WT_DEMO_SRC`、判定行里的 `|| WT_DEMO`、`bootOverride` / `initDone` / 装载器 / `dprAdaptFrozen`），加守门测试里扩的那个文件名前缀。识别靠文件名前缀，所以 **demo 文件一律以 `demo-` 开头**。后续子票的文件第二段用子项名（`demo-ratio-…` / `demo-size-…` / `demo-lod-…`），各自的删除边就能按前缀单独执行。

### 2.5 访客模式的启动时序

| 步 | 发生什么 | 锚 |
|---|---|---|
| 1 | index.html 的 defer 脚本依序执行。`js/config.js` 读到 `wtDemo=1`，得 `WT_DEMO = true`、`WT_DEMO_SRC` = 三项装载清单（纯核心 → 记录表清单 → 入口）；`js/sync.js` 判 `WT_DEV_SYNC = true`，此后所有存档槽都落在内存表 | `WT_DEMO` · `WT_DEV_SYNC` |
| 2 | `js/main.js` 的顶层接线照常（输入路由、pagehide 兜底、指针锁回调、错误条、心跳）；文件尾不直接 `init()`，按清单序注入三个宿主脚本（每个 `async = false`，`onload` 只挂末项，每个都挂 `onerror`）。加载屏继续显示 | main.js 文件尾的装载器 |
| 3 | `js/demo-host-core.js`、`js/demo-record-registry.js`、`js/demo-host.js` 依序装载并执行：前两件只做定义；入口顶层建登记簿单例（`DemoTiers.mk()`，所以核心必须先到）、其余只做定义，外加一句 `bootOverride = demoBoot` | 清单序 · `demo-host.js` 顶层 |
| 4 | 末项 onload → `init()`（先过 `initDone` 守卫）：加载屏退场、PerfKit、`buildMenu()`、预算账本（走内存）→ `bootOverride()` 即 `demoBoot`：先核 `WT_DEV_SYNC`（异常则挂一条提示并退回正常启动，见 §4.2）→ 注入 `css/demo-host.css` → 建 chrome DOM → `MODES.cur = DemoMode` → `DemoMode.init()`（`applyChrome`、`Input.setActions([])`、进空壳场）→ `AudioMixer.setMood('none')` → 按需注入子项脚本 | `demoBoot` |
| 4′ | 任一清单脚本的 `onerror` → `init()` → 正常启动（此时 `bootOverride` 没就位）；`initDone` 保证与末项 `onload` 不重复启动 | `initDone` |
| 5 | 子项脚本陆续装载，各自顶层调 `DemoHost.mountItem(...)`；对应的槽原位变分段；`wtItem` 命中的那个立即 `enter` | `DemoHost.mountItem` |
| 6 | 主循环照常：`MODES.cur.update` 等钩子落进 `DemoMode` | main.js 的 `loop` |
| 7 | 退出：`DemoHost.exit()` → `location.replace(DemoUrl.exitHref(location.href))` → 正常启动 | — |

第 4 步里宿主先建空壳场，命中子项的脚本稍后才到，于是会再建一次场。空壳场只有几个区块；这次重复在 iPad 5 上的代价是**推断量级**（未实测），通常落在加载屏 0.45 秒的淡出期间（推断，W2-06 核）。

### 2.6 两种输入姿态

| 端 | 走动 | 操作档位条与书签 | 机制 |
|---|---|---|---|
| 触屏（iPad 5） | 摇杆、跳跃键、画布拖动看视角——与游戏一致 | 随时可点 | 进场即 `touchPlaying = true`（体验馆同款）；`touch: []` 让 `#touchUI` 显示但没有动作条与小键区；⏸ 开面板 |
| 桌面 | 点画布 → 指针锁 → WASD ＋ 鼠标视角——与游戏一致 | 按 Esc 放出鼠标（**光标态**）后点按；Tab 在档位条 → 书签条之间走焦点；`[` `]` 在任意状态下切上一档 / 下一档 | 光标态下既没锁也没 `touchPlaying`：仿真天然冻结、相机天然冻结（表 CV-2）；点画布回到锁内 |

为什么不做成「自由光标 ＋ 鼠标拖动看视角」：触屏手势对鼠标指针直接 return（L7），要让它认鼠标就得动 js/input.js 或改 `IS_TOUCH` 的语义。指针锁则是探险 / 建造 / 竞技场的既有先例。MISSION 的「无键盘 / 指针锁定」约束针对 6 岁用户的训练营；体验馆不接指针锁是因为它没有菜单页可点。**这一条是推断**：docs/conventions.md §6 只为 math-build-world 登记过指针锁偏离，demo 要不要登记由评审确认（§5.7）。

`[` `]` 在桌面锁内同样可用（keydown 只看 `locked || touchPlaying`）。即时型 `apply` 若是同步的，单任务内完成，物理插不进来；若是异步的，宿主先放锁（`document.exitPointerLock()`，不弹面板），切完停在光标态。

**暂停面板**：桌面按 Esc 或 B、触屏按 ⏸，都经 `onLockChanged(false)` 落到 `DemoMode.onMenu()`。它第一件事是把 `#overlay` 藏回去（体验馆同款——`#overlay` 是全屏遮罩，V1），然后开宿主自己的面板。面板里有：继续（`requestLock()`）、轮次开关、PerfKit 常驻开关、导出记录表模板、退出 demo。恢复走动时面板收起（`DemoMode.update` 第一次被调时）。

### 2.7 `loadScene` 链与 `js/mode-registry.js`：不动的结论

- **`js/mode-registry.js` 零改动。** 宿主不是游玩模式：进注册表就要 index.html 加卡加页加 script（三重命名约定），而验收要求 index.html 默认装载序不含任何 demo 文件。也不在运行期往 `MODE_REGISTRY` push 行——`buildMenu()` 在 `init()` 里已经跑过，所以不会当场炸，但那是在运行期改写「唯一权威」。
- **`MODES` 映射不加键**——boot 冒烟断言键集等于注册表 id 集（L4）。宿主直接给 `MODES.cur` 赋值（启动时没有上一个模式）；`Input.route` 读的只是 `.cur`。
- **`loadScene` 链零改动。** 宿主与子项都经 `loadScene(buildFn)` 建场，和任何模式一样。
- **`switchMode` 不用于进 demo**（L3）。demo 会话里也没有路径能走到游玩模式：主菜单不显示，`onMenu` 被接管。

### 2.8 CSS 的装载

- `css/demo-host.css` 由 `demoBoot` 往 `document.head` 注入一个 `<link>`。index.html 不引用它，既有 css 也不含任何 `demo-` 类名——例外只有 css/focus.css 里先于本票存在的 flanker 类名 `demo-ok`（精确豁免，见 §6.2 的 Z4）。两条都由守门测试钉住（§6.5）。
- 注入发生在 `init()` 之内，chrome DOM 建在它之后。样式表到达前的空档落在加载屏的淡出期间（推断；W2-06 核有没有无样式闪现）。
- lint 命令扫 `css/**/*.css`，它照常受 Stylelint。

---

## 3. 问题二：契约定形

本节是三个子票都要消费的接口，**名字与签名在此冻结**（T-W2a / T-W2b / T-W2c 的内部实现不在本节）。用词沿用 U9：档位条、档位（代码里叫 `tier`，
以免与「画质档」混）、槽（代码里叫 `slot`，以免与「存档槽 SaveSlot」混）、档位提供方、子项、机位书签。

### 3.1 两层接口一览

| 接法 | 入口 | 在哪一层 | 干什么 |
|---|---|---|---|
| 把一个子项挂进来 | `DemoHost.mountItem(item)` | 宿主装配（`js/demo-host.js`） | 登记 ＋ 让对应槽从「未接入」变成分段控件 ＋ 若它是当前主变量则立即进场 |
| 注册一个档位提供方 | `item.provider`（随 `mountItem` 一并注册）；或单挂 `DemoHost.registerProvider(slotId, provider)` | 同上 | 只接槽、不带场（自测用；正式子项一律走 `mountItem`） |
| 发起一次切换 | `DemoHost.requestTier(slotId, tierId)` | 同上 | 档位条的点按与 `[` `]` 快捷键都走这里；内部调纯核心 `plan` 再执行 |
| 切换决策 | `DemoTiers` 的 `plan(slotId, tierId, state)` | 纯核心（`js/demo-host-core.js`） | 把一次请求判成 `none / instant / reload`，并算出重载后的目标 URL 状态 |
| 入口参数编解码 | `DemoUrl` | 同上 | `get / with / parse / serialize / exitHref`，全纯函数 |
| 记录表列头 | `DEMO_RECORD_COLUMNS` 等 | 纯数据（`js/demo-record-registry.js`） | 走查记录表、量测记录表 PERF、拍板记录表的列头与列序 |

依赖方向**单向**：`js/demo-*.js` 可以读主线；主线永不出现 `js/demo-*.js` 里的任何顶层名。主线对 demo 的全部认知是三个入口缝：
`js/config.js` 的 `WT_DEMO` / `WT_DEMO_SRC`、`js/sync.js` 判定行里的 `WT_DEMO`、`js/main.js` 的 `bootOverride`、`initDone` 与 `dprAdaptFrozen`。

### 3.2 档位提供方（provider）

```js
{
  tiers: [{id: 'now', label: '现状'}, …],  // 分段清单；段序 = 左 → 右 = 「上一档 / 下一档」的序；至少 1 段
  baseline: 'now',                         // 基线档；必属 tiers。非主变量时槽停在这里（G10）
  protocol: 'instant' | 'reload',          // 切换协议两型
  apply(tierId): void | Promise,           // 让子项处于 tierId 档；幂等（见 3.5 即时型 / 重载型两条时序）
  readTier(): tierId | null,               // 可选。当前档的另一个真源（子项自带档位状态时才给）；缺省 = 读该槽的入口参数，叠上宿主会话内的即时型覆盖（§3.5）。null = 不在清单
  note(tierId): string,                    // 可选。「当前档一句话」（第 2 行）的文案
  captureState(): string | null,           // 可选。重载型：跨重载要带走的子项私有状态（如自由机位）；缺省 null
  restoreState(s): void,                   // 可选。与上成对；有 captureState 就必须有它
}
```

校验（`register` 时逐项，不合法即抛 `Error`，消息以 `[demo-host]` 开头）：`tiers` 非空且 `id` 唯一且匹配 `^[a-z0-9][a-z0-9._-]*$`（入口参数安全）；
`baseline` 属于 `tiers`；`protocol` 是两型之一；`apply` 是函数；`captureState` / `restoreState` 成对。

### 3.3 子项（item）

```js
{
  slot: 'size' | 'ratio' | 'lod',          // 它占的槽；一个子项占一个槽，同槽重复挂即抛错
  title: '① 方块比例',                      // 走查记录表「子项」列的文案（U9 §8.5）
  provider: {...},                          // 见 3.2
  enter(ctx): void | Promise,               // 进场：建自己的场。ctx = {tier: 当前档 id}；返回的 Promise 完成后宿主才解冻
  exit(): void,                             // 卸载。本票没有「同页跨子项」（那是重载），它只服务于卸载与自测
  update(dt): void,                         // 可选。转发给模式 update
  bookmarks: [{id, label, look, apply()}],  // 机位书签（G3）：apply = 观察机位与人物站位一起就位；机制归子项
  columns: {read1: '…', read2: '…'},        // 走查记录表「专用读数 ① / ②」两列的列头文案（U9 §8.5）
  fixedTiers: {size: '320'},                // 可选。本子项做主变量时，其它已接入槽的固定档；缺省 = 各槽基线（G10 原文）
}
```

`mountItem` 的时序无关性：宿主尚未启动时调用 = 只登记；宿主已启动且 `wtItem` 正是它 = 立即 `enter`。两种顺序都必须成立（浏览器里是前者，vm 测试里两种都会出现）。

### 3.4 「未接入」占位

槽在登记簿里没有提供方时即「未接入」：整槽显示文案**「未接入」**，虚线框、灰字、`disabled`、不响应点按，也不参与 `[` `]`。
提供方注册的那一刻，该槽原位换成分段控件（当前档高亮）——这是运行期的一等转换，不是刷新后才有。

### 3.5 切换协议两型（`plan` 的三种结果）

`plan(slotId, tierId, state)` 是纯函数，不读时钟、不碰 DOM，永不抛错：

| 结果 | 条件 | 宿主做什么 |
|---|---|---|
| `{kind: 'none', reason}` | `unconnected`（槽未接入）/ `unknown-tier`（档不在清单）/ `same`（已是该档）/ `busy`（切换进行中） | 不动 |
| `{kind: 'instant', from, to}` | 该子项是当前主变量，且提供方是即时型 | 冻结仿真 → `apply(to)` → 完成后解冻；高亮与第 2 行随 `to` 更新 |
| `{kind: 'reload', next}` | 提供方是重载型；**或**点的槽属于另一个子项（跨子项，不论它自己是什么型） | 携带状态重载（见下） |

**即时型**：不重载，视口整体换成目标档，相机位姿与人物站位不变。宿主负责的事只有三件——切换期间仿真冻结、超过 1 秒才出「切换中…」、失败回滚。即时型不改 URL，所以切换后的当前档由宿主在**会话内**跟踪（槽 → 档的覆盖面）；判档与渲染统一走「入口参数叠会话内覆盖」这一个参数面，`plan` 吃到的也是它。之后若发生重载型切换，这份覆盖随参数一并写进 URL。URL 没给值的已接入槽停在基线档（G10）——渲染与 `requestTier` 同一语义，保证即时型的 `from` 与失败回滚的 `from` 都是真实档而不是空串。
子项负责内容原位替换。「构图不变、无残影」是子项的验收，宿主只保证不给它添乱。

**重载型**：带着所选档重载。时序：
1. 发起时：宿主读人物站位（`pos` / `yaw` / `pitch`，只读），调 `provider.captureState()` 取子项令牌；
2. 写 URL：该槽参数 = 目标档；`wtItem` = 该子项；`wtPose` = 站位；`wtState` = 令牌；其它**已接入**槽按 `fixedTiers` 或各自基线归一；
   未接入槽的参数与一切未知参数原样保留；
3. `location.replace(url)`；
4. 重载后：宿主启动 → 子项挂载 → `enter` → 宿主经 `ModeKit.spawn` 恢复站位（越界则不恢复，停在子项默认位）→ `provider.restoreState(token)` → 解冻。

URL 是重载型状态的**唯一**载体。宿主不写 localStorage、sessionStorage，也不写任何文件。

### 3.6 URL 方案（一套参数容纳三件事）

```
index.html?wtDemo=1[&wtItem=<slot>][&wtRound=judge|perf][&wtSize=<n>][&wtRatio=<tier>][&wtLod=<tier>][&wtPose=<x,y,z,yaw,pitch>][&wtState=<token>][&perf=1][…]
```

| 参数 | 归属 | 含义 |
|---|---|---|
| `wtDemo=1` | T-W2 | demo 入口。值只认 `1`；解析用正则，不用 `URLSearchParams`（vm 上下文没有这个全局） |
| `wtSize` | **T-W1c** | 尺寸档。就是 `?wtSize=` 本身，T-W2 的宿主不解释、只往返；T-W2b 的提供方往这里写档 |
| `wtRatio` / `wtLod` | T-W2 | 比例槽 / 远处简化槽的当前档 |
| `wtItem` | T-W2 | 当前主变量（取值 = 槽 id）。缺省 = 空壳，不进任何子项 |
| `wtRound` | T-W2 | 轮次：`judge`（缺省，判读轮）/ `perf`（量测轮） |
| `wtPose` / `wtState` | T-W2 | 重载型携带的站位 / 子项令牌（§3.5） |
| `perf=1` | 既有 | PerfKit 常驻。与 `wtRound` 相互独立（§0.2 第 8 行） |
| `dev` / `touch` / 其它 | 既有或外来 | 宿主原样往返，不解释 |

三件事如何共存：**进不进 demo** 看 `wtDemo`；**图多大** 看 `wtSize`（谁写都行——T-W2b 的提供方，或 T-W2c 的进入链接）；**开不开远处简化** 看 `wtLod`。
彼此不编码进同一个值，谁缺席谁取缺省。退出 demo（`DemoHost.exit()`）去掉全部 `wt*` 参数，其余保留——尤其是 `wtSize`，不带走就会让孩子路径跑在非默认尺寸上。

### 3.7 不变量

| # | 不变量 | 谁保证 |
|---|---|---|
| I1 | 槽序与槽名固定：尺寸 / 比例 / 远处简化；一槽至多一个提供方 | `DEMO_SLOTS` 常量 ＋ `register` 拒重复 |
| I2 | 未接入的槽不可点、不参与切换；接入是运行期原位转换 | 宿主装配 |
| I3 | `plan` 是纯函数：同一（登记簿，state，请求）恒得同一决策 | 纯核心 |
| I4 | 单一主变量（G10）：任一时刻至多一个槽在做对比；跨子项后其它已接入槽回到 `fixedTiers` 或基线 | `plan` 在算 `next` 时归一 |
| I5 | 入口参数往返不丢：`serialize(parse(s))` 归一后幂等，未知参数字节不变 | `DemoUrl` |
| I6 | 切换前后观察机位与人物站位不变（G2）：即时型靠冻结 ＋ 子项原位替换；重载型靠 `wtPose` ＋ `wtState` | 宿主 ＋ 子项 |
| I7 | `apply` 幂等；切换进行中再次请求得到 `busy` | 纯核心 ＋ 宿主 |
| I8 | 提供方的任何异常不使宿主失效：`apply` 抛错或 reject → 状态行显示「切换失败」，高亮回到切换前，尝试 `apply(from)` 复原，不重试 | 宿主装配 |
| I9 | 依赖方向单向：主线零 `js/demo-*.js` 顶层名 | 守门测试 |
| I10 | demo 源文本零存储 API 名、零存档网络面（`localStorage` / `sessionStorage` / `indexedDB` / `document.cookie` / `fetch(`），含注释 | 键扫测试（体验馆同款口径） |
| I11 | 触屏下 `touchPlaying ≡ 想走动 ∧ ¬切换中`（单一 setter，宿主内只有一处写它） | 宿主装配 |
| I12 | demo 文件零直写玩家六绑定：传送走 `ModeKit.spawn` | 守门面扩到 `js/demo-*.js` |

### 3.8 自测提供方的用法

验收要求「用自测提供方验证『注册 → 可切 → 按协议切换』跑通后撤除」。自测提供方因此有两处，缺一不可：

- **测试文件内联的（永久）**：`test/demo-host.test.js` 里定义最小提供方，经真实的宿主装配走完 注册 → 槽由占位变分段 → 即时型切换（断言 `apply` 的实参与高亮）→
  重载型切换（断言 `location.replace` 收到的 URL；桩住它，不真重载）→ 模拟重载（用该 URL 新开一个 vm 上下文）→ 断言落到所选档、站位恢复。
  **撤除之后它是唯一还在作证的东西。**
- **浏览器里的临时脚本（要删）**：`js/demo-selftest-item.js`，在比例槽挂一个即时型提供方、在远处简化槽挂一个重载型提供方、带两枚假书签。
  只在 URL 另带 `wtSelftest=1` 时才装载——所以不带该参数进入时三槽确实都是「未接入」，与验收原文逐字一致；带上它才能在 iPad 上手验。重载型的自测放在远处简化槽而不放在尺寸槽，
  是为了不碰 `wtSize`（本票不验收任何真实档位生效）。末卡 W2-07 删文件与那一行装载清单。

### 3.9 契约名冻结

| 名字 | 落位 | 含义 |
|---|---|---|
| `wtDemo` | 入口参数 | demo 入口，值恒 `1` |
| `WT_DEMO` | js/config.js | 入口旗标（防御式读取，`DEV` 同款）；无参数为 `false` |
| `WT_DEMO_SRC` | js/config.js | 宿主脚本装载清单（逗号分隔，序 = 依赖序，末项 = 入口）：`WT_DEMO ? 'js/demo-host-core.js,js/demo-record-registry.js,js/demo-host.js' : ''`。清单语义仍收在单一常量内（参数读取单一出口不变） |
| `WT_DEV_SYNC` / `WT_DEV_STORE` | js/sync.js | 隔离判定 / 内存存档表。T-W1c 立；本票只改判定行（§4） |
| `bootOverride` | js/main.js | 替代启动钩子。`let`，缺省 `null` = 竞技场背景 ＋ 主菜单，路径与从前逐字相同 |
| `initDone` | js/main.js | `init()` 的重入守卫。`let`，缺省 `false`；清单里每个脚本的 `onerror` 都退回 `init()`、末项 `onload` 也调 `init()`，守卫保证只启动一次。无参数路径零影响 |
| `dprAdaptFrozen` | js/main.js | DPR 自适应冻结闸。`let`，缺省 `false` |
| `wtItem` `wtRound` `wtRatio` `wtLod` `wtPose` `wtState` `wtSelftest` | 入口参数 | §3.6；`wtSelftest` 是临时的，见 §3.8，W2-07 删 |
| `DEMO_SLOTS` | js/demo-host-core.js | 三槽家族常量 `{id, label, param}` |
| `DemoTiers` | 同上 | `mk()` → `register(slotId, provider)` / `get` / `tiers` / `current` / `plan` |
| `DemoUrl` | 同上 | `get` / `with` / `parse` / `serialize` / `exitHref` |
| `DEMO_RECORD_COLUMNS` `DEMO_PERF_COLUMNS` `DEMO_DECISION_COLUMNS` | js/demo-record-registry.js | 三张表的列头；`demoToCsvRow` |
| `DemoHost` | js/demo-host.js | `mountItem` / `registerProvider` / `requestTier` / `setRound` / `setPerfHud` / `exit` / `state` |
| `DemoMode` | 同上 | 宿主的模式壳：`mkMode({id: 'demo', chrome: {score: 'none'}, touch: [], …})` |
| `#demoChrome` 及 `demo-*` 类 | 运行期 DOM ＋ css/demo-host.css | 行 `.demo-row`；槽 `.demo-slot[data-slot]`；段 `button.demo-seg[data-tier]`；书签 `button.demo-bm[data-bm]`；挂载点 `.demo-aux`；`#demoCaption` `#demoStatus` `#demoPanel` |

命名依据：类名 kebab-case 与 id camelCase 是 docs/conventions.md §6 的既定偏离；`-core` / `-registry` 后缀各配同名单测；T-W2 **不增 GLOSSARY 词条**
（spec §9.4 明言流程术语不收；宿主是丢弃式）。
**顶层名前缀规则**：demo 文件的每个顶层声明都以 `demo` 开头（不分大小写）——`DemoHost`、`demoBoot`、`DEMO_SLOTS`、`demoToCsvRow`。经典脚本共享词法环境，顶层名撞了就是装载期 SyntaxError（demo 会话当场起不来），前缀就是命名空间；eslint 的重名检查在装载前也会报。自测脚本用一次立即调用包住，不留顶层名。这条规则由 `test/demo-entry.test.js` 执法（§6.2 的 Z2）。

---

## 4. 问题三：存档隔离与 T-W1c 并轨

### 4.1 为什么是内存隔离

| 候选 | 是什么 | 结论 | 理由 |
|---|---|---|---|
| 只读沙盒 | 把真实档的副本载进内存给 demo 读 | **否决** | 真实档是 160² 坐标系下的 edits（`"x,y,z"` 键）。demo ② 跑在放大的图上，载入旧档正是红线点名的错位（票面要求 6、spec §2.6.1）；迁移（T-W3）要等拍板之后才有。demo ① 根本没有存档（spec §4.1：合成 / 背包 / 掉落 / 存档一律不做）。「读得到自己的进度」对三项对比都没有用 |
| 前缀键命名空间 | 在 localStorage 里用 `demo:` 一类前缀另存一套 | 否决 | 会在 PO / 孩子的设备上留下持久数据，要另写清理；仍然在写真实存储区；而且 T-W1c 已经为非默认尺寸选了内存表，再立一套就是「两套」 |
| 内存表 | 复用 T-W1c 的 `WT_DEV_STORE`：起初为空、永不落盘 | **选定** | 它就是「独立的存档命名空间」的极限形态；一个判定面覆盖全部存档槽；零 localStorage 读写、零 `/id` `/progress`，证明于是退化成源文本键扫 |

代价：demo 会话每次重载都从默认档起，上一档里挖放的方块不会带到下一档。对受控对比这反而是想要的。

### 4.2 判定面并轨

改动就是 §2.3 的那一行。含义：
- T-W1c 立的六个分支与 `WT_DEV_STORE` 一个字不动；T-W2 不另立第二张表，不包 `SyncDB`。
- `?wtDemo=1` 单独出现、`?wtSize=320` 单独出现、两者同时出现，三种情形走同一个隔离。
- 探针 D2 段是并轨前的红：`?wtDemo=1` 下 `WT_DEV_SYNC = false` 且发 `/id`。

demo 会话里仍然会发生、但**不属于**存档触点的三件事（如实列出，免得被当成漏网）：
- `js/main.js` 的 `/ping` 心跳（只读，判断服务器还在不在）。
- `js/audio-vol-ui.js` 在装载期读一次音量偏好。读不改变字节；音量面板在主菜单里，demo 会话够不着，所以不会写。
- PerfKit 的 sessionStorage 心跳（只在 `perf=1` 时）。

这三件在退回项 ⑨ 的口径下不计入「真实存档」。

宿主侧另有一道「响亮失败」：`demoBoot` 开头核 `WT_DEV_SYNC === true`，不成立就**拒绝进入并退回正常启动**——页面挂一条提示 `#demoBlocked`、不建 chrome、不进任何子项，然后走 `switchMode('arena')` ＋ `showPage('main')`，与无参数启动相同（不退回会落一个没有模式的空页）。它挡不住装载期已经发出的 `/id`（`SyncDB.init()` 在 `js/sync.js` 装载期就跑，宿主脚本到的时候早发完了），所以它不是防线，只是给「判定行被人改坏」留一条痕迹。真正的防线是 §4.6 的两会话钉测。**遗留一处（建议 W2-03 顺手修）**：失败分支在注入样式表之前就返回，而 `#demoBlocked` 的样式规则住在 `css/demo-host.css`——正常启动后主菜单遮罩盖在最上，这条提示在真机上多半看不见（推断，未实机；vm 测试只断言节点存在）。修法二选一：把样式表注入提到判定核之前，或给提示条写内联样式；并补一条断言。

### 4.3 `SYNC_KEYS` 的三个直调注册键（证据写实）

**调用点**——都在模块顶层，不在任何函数里；都只以 `typeof registerSyncKeys === 'function'` 作守卫，不看 `WT_DEV_SYNC`：

| 文件 | 语句 | 登记的键 |
|---|---|---|
| `js/daily-budget.js`，模块顶层 | `if (typeof registerSyncKeys === 'function') registerSyncKeys(BUDGET_SAVE_KEY, PLAY_EXTRA_KEY);` | `daily_budget_save`、`play_extra_save` |
| `js/camp-rotation-core.js`，模块顶层、`CAMP_ROTATION_SAVE_KEY` 定义之后 | `if (typeof registerSyncKeys === 'function') { registerSyncKeys(CAMP_ROTATION_SAVE_KEY); }` | `camp_rotation_save` |

**隔离开时的实测输出**（探针 D 段：全链装载 164 个脚本，`?wtSize=320`，tw1c `5d3caaa` 的 config.js ＋ sync.js）：`JSON.stringify(SYNC_KEYS)` 得 `["daily_budget_save","play_extra_save","camp_rotation_save"]`。对照无参数全链是 11 个键（A、C 段）：经 `slot` 创建的 8 个在隔离开时确实不注册了，剩下这 3 个是直调面。

**为什么 T-W1c 主报的是 0**：它的装具 `test/helpers/sized-world.js` 的装载清单是 24 个文件的子集，里面没有 `js/daily-budget.js` 与 `js/camp-rotation-core.js`（也没有 `js/main.js` 与 `js/modes/adventure.js`）。在那条装载链上，开发档的 `SYNC_KEYS.length` 就是 0。它的测试 `test/size-tiers.test.js` 的 I10 断的是「`build_world_save` 不在册」「探针槽不在册」，没有断长度为 0，所以测试本身与我的读数不冲突，出入只在回报的那句话上。两条链都没错，是口径不同：**全链装载下隔离开时是 3，不是 0。**

**这 3 个键有没有消费方**：`SYNC_KEYS` 全仓只有一个消费点——`js/sync.js` 的 `SyncDB.init()` 里「老玩家本地有进度而服务端还没有 → 补传」那个循环。隔离开时 `init()` 在第一个分支就返回，走不到它。所以这 3 个键是无消费方的死数据，功能无害。

**对 T-W2 隔离方案的影响**：
- demo 档下它们同样会被登记（`?wtDemo=1` 也是全链装载）。不需要处理，T-W2 不动这两个文件。
- 不要拿 `SYNC_KEYS.length === 0` 当隔离判据。T-W2 的钉测用的判据是：零 `/id` 零 `/progress` 请求、localStorage 的键集与键值逐字节不变、写入落在 `WT_DEV_STORE`。
- 那句注释的出入已由经理记入 T-W1c 的票级评审清单。修法有两种（给两个直调点加 `!WT_DEV_SYNC` 守卫，或改注释说明只对 `slot` 键成立），本设计不替它裁。

### 4.4 W2 各卡对 W1c-01 的依赖面

| 符号 | 谁立的 | T-W2 在哪引用 | 方式 |
|---|---|---|---|
| `WT_DEV_SYNC` | T-W1c，`js/sync.js` | W2-02：`demoBoot` 的响亮失败核（读）；W2-02 的隔离钉测（读，断言为 `true`） | 只读。它的**定义行**在 W2-02 被加一个析取项 |
| `WT_DEV_STORE` | T-W1c，`js/sync.js` | W2-02 的隔离钉测：阳性对照，看写入确实发生且落在这张表里 | 只读。定义与六个分支不动 |
| `WT_SIZE` / `WT_SIZES` / `PHASE1_CENTER` / `NCX` / `NCZ` | T-W1c，`js/config.js` | **T-W2 的产品代码零引用。** 宿主把 `wtSize` 当不认识的外来参数原样往返；自测的重载型放在远处简化槽，不写 `wtSize` | 不引用。T-W2b 才消费 `WT_SIZE` |
| `test/helpers/sized-world.js`、`test/size-tiers.test.js` | T-W1c | T-W2 不用——它是 adventure-core 的尺寸装具，不是全链引导 | 不引用。T-W2 自带带参全链引导装具 |

依赖面只有一张表里的两个符号，都是只读，外加对 `js/sync.js` 判定行的一次编辑。

**预并之前 T-W2 能做到哪一张卡**：W2-00 与 W2-01。它们与 W1c-00 / W1c-01 零交集：

| 维度 | W2-00 / W2-01 触及 | W1c-00 / W1c-01 触及（§1.6） | 交集 |
|---|---|---|---|
| 文件 | 新 `test/demo-entry.test.js`、`test/demo-host-core.test.js`、`test/demo-record-registry.test.js`；`test/conventions.test.js` 扩一个前缀；新 `js/demo-host-core.js`、`js/demo-record-registry.js` | `js/config.js`、`js/sync.js`、`test/helpers/sized-world.js`、`test/size-tiers.test.js`、`.scratch/world-tuning-eng/` 下的 T-W1c 验收记录 | **空** |
| 符号 | 不引用任何 `WT_*` | — | 空 |

验证方法四道，任一不过就不算零交集：
1. **文件级**：`git diff --stat <T-W2 分支基点>..<W2-01 的提交> -- js/config.js js/sync.js test/helpers/sized-world.js test/size-tiers.test.js` 输出为空。
2. **符号级**：`git grep -n -E "WT_SIZE|WT_SIZES|WT_DEV_SYNC|WT_DEV_STORE|PHASE1_CENTER" -- js/demo-*.js test/demo-*.test.js` 在 W2-01 的提交上输出为空。W2-02 之后同一命令只允许出现 `WT_DEV_SYNC` 与 `WT_DEV_STORE`。
3. **行为级**：W2-01 的提交在两种基线上各跑一次 `npm test` 都全绿——预并前的集成 tip、预并后的集成 tip。
4. **探针级**（可选，样板即 §1.7 的 D2 段）：在 W2-01 的提交上带 `?wtDemo=1` 做全链装载，读数仍是「与无参数同」。

W2-02 起必须有 W1c-01：没有 `WT_DEV_SYNC` 可改，就得把 W1c-01 的 sync 半边重写一遍，预并一来必冲突。

### 4.5 合并次序与冲突规避

**次序**（经理已裁）：
1. T-W1c 的 W1c-00 ＋ W1c-01（`032cec5`、`4b99f11`）经针对性两轴评审后 cherry-pick 预并进集成分支（子集预并，先例是 T-W1b 的实现子边）。
2. T-W2 票分支自预并后的集成 tip 切出或合入；W2-02 落那一行判定与两个常量。
3. T-W1c 余下的卡整票并入。

**T-W1c 之后还会不会改这两个文件**——依据 T-W1c 蓝本 §5 的触及文件表：
- `js/sync.js`：W1c-02a 到 W1c-09 **没有任何一张卡**列了它；`4b99f11..5d3caaa` 的实查也是空。此后只可能被 T-W1c 的评审修复触及。
- `js/config.js`：只有 **W1c-09 收口**会再碰，内容是「尺寸旋钮注释改写（开关用法 ＋ 默认档零变化）」，改的是 `NCX / NCZ` 那段注释，不是代码。
- W1c-09 另有一条走查与本票相关：「`?wtSize` 不出现在任何儿童可见入口」。`?wtDemo=1` 同理不在任何可见入口，到时顺手一并走查。

**规避规则**：
- T-W2 的两个常量放在 `DEV` 旗标之后（§2.3），不进尺寸开关的注释块——与 W1c-09 的注释改写不在同一片区域，正常情况下不相交。
- T-W2 对 `js/sync.js` 只碰判定行。T-W1c 的评审修复若改六个分支或相邻注释，hunk 不重叠就自动合并；若恰好贴着判定行冲突，解法固定：**取 T-W1c 的版本，把 `|| WT_DEMO` 析取项加回去**。一行，机械。
- T-W1c 的 `test/size-tiers.test.js` 的 I10 只看 `wtSize=320` 下的事实；T-W2 的析取项不改变 `WT_SIZE !== 160` 这一半，I10 不受影响。反向亦然：T-W2 的两会话钉测只看 `wtDemo=1`，不碰 `wtSize`。
- 谁先完工谁先并。若 T-W1c 整票先于 T-W2 完工并入，T-W2 分支合集成分支 tip 之后再落 W2-02，上面三条照样适用。

### 4.6 证明「进入 / 退出 demo 前后真实存档键逐字节不变」的三种形态

| 形态 | 在哪 | 做什么 | 有牙自证 |
|---|---|---|---|
| **两会话逐字节钉测** | `test/demo-host-isolation.test.js`（W2-02） | 同一个内存 localStorage 对象贯穿两个 vm 会话。会话一：无参数，全链装载，等 `SyncDB.ready`，记下此刻的键集与每个键的值（夹具先预置哨兵键）。会话二：换一个 vm 上下文，`location.search = '?wtDemo=1'`，带同一个 localStorage 对象与录制型 `fetch`，全链装载 → 触发宿主 onload → 进 demo → 挂内联自测子项 → 做一次即时型切换、算一次重载型 URL（不真重载）→ 触发 pagehide（`DemoMode.onPageHide` 与 `SyncDB.push`）。断言：键集相同、每个键的值逐字节相同；`fetch` 调用清单里零 `/id` 零 `/progress`；写入落在 `WT_DEV_STORE`（阳性对照） | 把 `js/sync.js` 源串里判定行的析取项删掉再装一遍：同样的操作会让键值变化、会让 `/id` 被请求——证明断言不是空转 |
| **键扫** | `test/demo-entry.test.js`（W2-00 起扫，随文件增加） | `js/demo-*.js` 源文本（含注释）零 `localStorage` / `sessionStorage` / `indexedDB` / `document.cookie` / `fetch(` | 对一段合成的含 `localStorage` 的源串必红 |
| **手玩核对** | W2-06（iPad 5 走通）与桌面手玩 | 同一台开发机、同一个服务进程下，走查前后各取一次 `data/devices.json` 与 `data/progress-<id>.json` 的哈希并比对；桌面浏览器另用开发者工具直接看 localStorage 前后一致 | 走查前先在正常会话里玩一小会儿，确认镜像文件存在且会变——不然比对的是空集 |

「逐字节」的口径：localStorage 的值是字符串，比对的是排序后的「(键, 值)」对列表。服务端镜像那一半由第三种形态覆盖。

---

## 5. 问题四：chrome 落位

三行全是运行期注入的 DOM，样式全在 `css/demo-host.css`；既有 css 一个字不动。下面按 U9 的条逐条对到代码落点，类型一栏区分「新 DOM / CSS」与「动既有模块」。

### 5.1 U9 定稿逐条对表

| U9 条 | 要求（摘） | 落点 | 类型 |
|---|---|---|---|
| §7.5 G1 档位条 | 顶部居中一行；槽序 = 尺寸 / 比例 / 远处简化；每槽一个分段控件；未接入的槽整槽「未接入」（虚线框、灰字、不可点）；当前档高亮；点分段 = 发起切换协议 | 槽序与槽名是 `js/demo-host-core.js` 的 `DEMO_SLOTS`；`js/demo-host.js` 按序渲染 `.demo-row.demo-tiers`，每槽一个 `.demo-slot[data-slot]`，段是 `button.demo-seg[data-tier]`，占位态加 `.demo-slot-off` 并 `disabled`，当前档加 `.demo-seg-cur`；点按走 `DemoHost.requestTier` | 新 DOM ＋ CSS |
| §7.5 G2 切换协议 | 两型；无论哪型，切换前后观察机位与人物站位不变；重载型由宿主记住并恢复 | `DemoTiers.plan` 判型；重载型靠 `wtPose` ＋ `wtState`（§3.5） | 逻辑，不在 css |
| §7.5 G3 机位书签条 | 横排、当前站高亮；点书签观察机位与人物站位一起就位 | `.demo-row.demo-bookmarks` 内 `button.demo-bm[data-bm]`，当前站加 `.demo-bm-cur`；就位机制归子项（`bookmarks[].apply`） | 新 DOM ＋ CSS（DOM 与类切换归 W2-04；`.demo-bm-cur` 的样式规则归 W2-05b） |
| §7.5 G4 走查记录表列头 | 列头与列序见 §8.5；「专用读数 ① / ②」两列是各子项的扩展位 | `js/demo-record-registry.js`；两列的列头取自 `item.columns`；导出在面板里（§5.5） | 纯数据 |
| §7.5 G5 参数槽与工作假设写法 | 〔槽:槽名〕指向表 SLOT，〔WA-n〕指向表 WA；demo 自定的量用 `DEMO_` 前缀 | 宿主自己的槽全部 `DEMO_` 前缀，清单在 `js/demo-host.js` 头注释（见本节末）；工作假设由 T-W2 验收记录列出，请设计线并入表 WA | 写法约定 |
| §7.5 G6 两轮制 | 判读轮锁 DPR、量测轮解锁自适应并常驻 PerfKit；宿主提供开关 | `DemoHost.setRound` ＋ `js/main.js` 的 `dprAdaptFrozen`；PerfKit 常驻是另一个开关（§5.4） | 新 DOM ＋ 动 main.js 一行 |
| §7.5 G7 双端与安全区 | 顶部居中带三行，两端同构；`score: 'none'`；沿用既有触控件固定边距 | 三行锚顶部水平居中；`DemoMode` 的 `chrome: {score: 'none'}`；不引入 `env(safe-area-inset-*)` | CSS ＋ 既有 `mkMode` |
| §7.5 G8 PerfKit 共存 | 不占左下角 PerfKit HUD 区 | 三行与面板都不落左下角；量测读数另置（§5.5） | CSS |
| §7.5 G9 入口与存档 | 开发专属入口；独立存档命名空间 | §2、§4 | — |
| §7.5 G10 单一主变量 | 同一时刻只有一个子项在做对比，其余槽停在基线档 | `plan` 归一；子项可用 `fixedTiers` 声明其它槽的固定档（已裁定 ③） | 逻辑 |
| §7.7 版式 | 三行；第 1 行 52px、第 2 行 22px 行高、第 3 行 46px（8 枚 × 92px ＋ 间距 8px）；第 4 行缩略条 | 三行尺寸是 `css/demo-host.css` 的常量；第 4 行归 T-W2a（已裁定 ⑥）——宿主只在第 3 行下方留一个空容器 `.demo-aux`，不渲染、不调度，子项往里挂 | 新 CSS |
| §7.7 控件视觉语言 | 底 `rgb(0 0 0 / 32%)`、边框 2px `rgb(255 255 255 / 35%)`、圆角 12px、字色 `#fff`；字号 16px（档位条）/ 15px（一句话与书签）；选中态底 `rgb(124 252 0 / 35%)` ＋ 2px 实线绿边；按下态整钮下沉 1px；占位态 2px 虚线框 `rgb(255 255 255 / 22%)`、字 `rgb(255 255 255 / 55%)` | `css/demo-host.css`。这些值与 css/touch.css 里小键区按钮的常态 / 按下态同源（V2） | 新 CSS |
| §7.7 触控目标 | 最小 46×46；档位条 52px 高；件间距 ≥ 8px | CSS 常量；DOM 测试断言按钮的尺寸声明不低于下限 | 新 CSS |
| §7.7 桌面 | 同一三行居中；不碰左上 HUD 文字与装备条、左下 PerfKit、顶部居中的 `#score` | demo 没有配置 `hud`，`#hud` 被 `mkMode` 清空；没有装备条；`#score` 不显示 | 既有 `mkMode` |
| §7.7 键盘与焦点 | 不用鼠标能走遍档位条与书签条；DOM 焦点序 档位条 → 书签条；快捷键 `[` `]` | 所有可操作件都是 `<button>`，DOM 序即焦点序；第 4 行的开关若做，挂在 `.demo-aux` 里自然排在书签条之后；`[` `]` 由 `DemoMode.onKey` 处理，作用于当前主变量的槽 | 新 DOM |
| §7.7 安全区 | 不为本稿引入 env 适配 | 同 G7 | — |
| §7.7 宽高比 | 三行始终顶部水平居中；行内超宽时该行横向滚动，不换行、不缩字 | 每行 `max-width: min(预算宽, 100vw − 2 × 让位)`、`overflow-x: auto`、`white-space: nowrap` | 新 CSS |
| §7.8 表 PERF | 列头；量测轮每档走同一脚本；内存只能用 kills / ctxLost 代理 | 列头在 `js/demo-record-registry.js`；建场时长读数与内存提示由宿主提供（§5.5） | 纯数据 ＋ 新 DOM |
| §8.5 走查记录表 | 16 列，列序即行序；专用读数两列的家族扩展 | `DEMO_RECORD_COLUMNS`；②③ 两列的口径归各自设计稿 | 纯数据 |
| §9.1 / §9.2 写法 | 槽名三族；工作假设带锚名 | 同 G5 | 写法约定 |
| §7.11 验收判据 | 宿主相关的九条 | 逐条的验证方式见 §5.8 | — |

层级：`js/demo-host-core.js` 与 `js/demo-record-registry.js` 是应用层的纯逻辑（零 THREE · 零 DOM）；`js/demo-host.js` 是应用层的装配，依赖引擎与服务层的既有全局名；**引擎层没有任何一处知道 demo**。

**宿主自己的槽**（G5 写法；`DEMO_` 前缀；除 `DEMO_ENTRY` 外都不在 U9 表 SLOT 里，由设计线决定并不并入表）：

| 槽名 | 含义 | 取值 | 出处 |
|---|---|---|---|
| `DEMO_ENTRY` | 入口参数与宿主文件落位 | `?wtDemo=1`；`js/demo-host.js`（入口）等，见 §2.4 | U9 表 SLOT 已有此行，「归实现线」——回填归谁写由经理指定 |
| `DEMO_SLOTS` | 三槽的 id / 名称 / 参数名 | 尺寸 / 比例 / 远处简化 | U9 §7.5 G1 |
| `DEMO_ROWS` | 三行几何 | U9 §7.7 的表 | 同上 |
| `DEMO_ROUND` | 轮次参数 | `wtRound`：`judge`（缺省）/ `perf` | 已裁定 ⑤ |
| `DEMO_SWITCH_LABEL_MS` | 「切换中…」的出现阈值 | 1000（U9 §7.4：切换耗时超过 1 秒才出） | 同上 |

**宿主的工作假设**（工程线为成稿所设，请设计线过目）：
- WA-D1 桌面输入姿态 = 指针锁走动、Esc 放出鼠标操作档位条（§2.6）。
- WA-D2 轮次与 PerfKit 常驻都是重载型开关。
- WA-D3 跨子项切换一律重载。
- WA-D4 `wtItem` 缺省 = 空壳，不自动进任何子项。

### 5.2 三行的几何（纸面几何，CSS 像素；非实机）

行矩形取 U9 §7.7 的表，控件矩形取 css/touch.css 的实值。

| 行 | 纵向 | 宽度预算 | iPad 1024 宽下的横向 | 右侧最近的控件与余量 |
|---|---|---|---|---|
| 第 1 行 档位条 | y 14..66 | ≤ 744 | x 140..884 | 📷 左缘 896，余 12 |
| 第 2 行 一句话 | y 72..94 | ≤ 600 | x 212..812 | 小键区左缘 964，余 152 |
| 第 3 行 书签条 | y 100..146 | 8 × 92 ＋ 7 × 8 = 792 | x 116..908 | 动作条容器左缘 918（含主动作键时宽 88px），余 10；小键区 964，余 56 |
| 第 4 行 缩略条（上限，归 T-W2a） | y 152..238 | ≤ 314 | x 355..669 | — |

- ⏸📷 占 y 14..66，与第 1 行同带，靠横向分离。摇杆区上缘在 y ≈ 292（768 − 62% × 768），距第 3 行下缘 146。PerfKit HUD 与快捷栏在底部。
- `#score`（`top 10`、水平居中）与第 1 行在几何上必然相交。U9 的处置不是挪位，是宿主 chrome 取 `score: 'none'` 让它不显示（要求 11）。所以对 `#score` 这是**显示态**约束，由 DOM 断言守（进入 demo 后它的 display 为 `none`），不进几何相交集。
- 小键区是纵向一列，横向只占 46px（V2）。所以它对小键的个数不敏感：三个、四个也一样只占 x 964..1010。
- 动作条 `#touchActs` 是纵向 flex、未设 `align-items`；容器 `position: absolute; right: 18px`，没有 `left` / `width`，宽度随最宽的键定。所以普通键（62px）贴容器**左缘**：动作条里有主动作键（`.main`，88px）时容器占 x 918..1006，普通键落在 918..980；没有主动作键时容器才缩到 x 944..1006。「普通键 944」只在后一种情形成立，按它算余量会偏松；右界 918 不受影响。demo 会话的动作条是空的（`touch: []`，§2.6），几何锁按最坏情形取容器矩形 x 918..1006、y 118..588。【纸面推演，未实机】
- 窄视口（宽小于约 912，例如 iPad 竖屏的 768）：792 宽的书签条会够到小键区，由「行内超宽横向滚动」兜住。本票没有书签，这条只是把规则写进 CSS。
- 浏览器工具栏只占视口高度，三行贴顶，不受影响（推断，W2-06 核）。

### 5.3 动既有模块清单（每一处）

| 文件 | 改动 | 卡 | 理由 | 无参数路径 |
|---|---|---|---|---|
| `js/config.js` | 新增 `WT_DEMO`、`WT_DEMO_SRC`（后者是逗号分隔的装载清单） | W2-02 | 入口旗标的单一出口（`DEV` 先例）；`js/sync.js` 在装载期就要读它 | 求值为 `false` 与空串，无副作用 |
| `js/sync.js` | 判定行加一个析取项；头注释补一句 | W2-02 | 并入单一判定面（§4.2） | `WT_SIZE !== 160 \|\| false`，与原式等价 |
| `js/main.js` | 新增 `bootOverride` 与 `initDone`；`init()` 开头两行重入守卫、里面的两行启动语句进 `else` 分支；文件尾换成按清单序注入的装载器 | W2-02 | 唯一能在自己调 `init()` 之前插入异步装载的位置（§2.1）；清单里每个脚本失败都要退回 `init()`，所以要有重入守卫 | 同步 `init()`，那两行原样执行；守卫零影响 |
| `js/main.js` | 新增 `dprAdaptFrozen`；`adaptDpr()` 加一行早退 | W2-05 | DPR 自适应的施加点在这里，不在 js/quality-core.js（V5） | 缺省 `false` |
| `test/conventions.test.js` | 玩家六绑定守门的扫描面加一个文件名前缀 | W2-00 | demo 文件不在 `js/modes/`；规则同源，不另抄一份正则 | 既有断言面不变 |
| `test/helpers/fake-dom.js` | `mkEl` 新增 `childNodes` 只读访问器（与 `children` 同源同视图） | W2-02 | 装具缺面按 MDN 补（docs/conventions.md §7.2、§7.5）；`js/button-icons.js` 的既有遍历消费 `childNodes`。面收敛在单一来源，不在测试里另造 | 不是运行时文件；无参数路径无关 |
| 票面 T-W2 节票尾 | 硬闸自检留痕、删除边 | W2-07 | 验收要求 | — |

**零改动**：index.html、css/style.css、css/touch.css、`js/mode-registry.js`、`js/world.js`、`js/input.js`、`js/mode-kit.js`、`js/perf-kit.js`、`js/quality-core.js`、`js/camera-rig.js`、server.js、test/boot.test.js、test/world-rings.test.js。

票面挂靠点把 `js/perf-kit.js`、`js/quality-core.js`、css/touch.css、server.js 列为「只读核对」，与上表一致。需要经理知会需求线的一处出入：要求 7 的「判读轮锁 DPR」要动的是 `js/main.js` 的施加点，不是票面列的 `js/quality-core.js`——后者是纯决策核心，本来就不碰 renderer。

### 5.4 轮次与 PerfKit（两个独立开关；已裁定 ⑤）

| 开关 | 入口参数 | 落点 | 效果 |
|---|---|---|---|
| 轮次 | `wtRound`，缺省 `judge` | `DemoHost.setRound('judge' \| 'perf')`，重载生效 | `judge`：`dprAdaptFrozen = true`，DPR 钉在初值（iPad 5 低核档即 1.5——初值式见 V5），状态行显示锁定值；`perf`：`dprAdaptFrozen = false`，自适应照常 |
| PerfKit 常驻 | `perf=1`，既有参数 | `DemoHost.setPerfHud(true \| false)`，重载生效 | `js/perf-kit.js` 在装载期读这个参数，所以只能重载；宿主不改它 |

两者独立。判读轮 ＋ `perf=1` 是合法组合，用来核 U9 §7.11 的「判读轮 DPR 三档同值（PerfKit 的 dpr 读数）」。

`dprAdaptFrozen` 的施工：`adaptDpr()` 里、LPM 早退之后加一行 `if (dprAdaptFrozen) return;`。轮次是重载型切换，每次都是新页面，所以不需要在解锁时复位 `quality` 那个状态对象。

### 5.5 量测读数与记录表模板

- **建场时长**（U9 §7.4「切换耗时计入量测轮的建场时长」、§9.5「量测埋点」）：宿主计时两件——进场（`enter` 发起到完成）、每次切档（`requestTier` 发起到解冻）。量测轮显示在状态行右侧的读数条：`建场 X.XX s · 切档 X.XX s · DPR x.xx`。PerfKit 已有的读数（fps / dpr / calls / tris / geo / tex / LPM / ctxLost / kills）不重复显示，免得出现两份数。
- **计时口径**：`performance.now()` 的墙钟差，包含 `enter` 或 `apply` 返回的 Promise 的等待时长。渐进铺满的尾巴不计，除非子项自己在那两个 Promise 里等 `fillQueue` 排空（归子票）。
- **内存**：PerfKit 没有内存读数。量测轮的读数条固定带一句「内存以 kills / ctxLost 为代理，终判是全程未被系统杀进程」（U9 §7.8）。
- **记录表模板**（已裁定 ⑧）：面板里「导出记录表模板」生成一份 CSV（UTF-8 带 BOM，表格软件能直接打开），三段——
  - 走查记录表：表头 = `DEMO_RECORD_COLUMNS`；紧跟一行预填，由当前状态填日期、轮次、DPR、子项、档位，机型·端与系统·浏览器留给人填；「专用读数 ①②」两列的列头写成「专用读数①（子项给的列头）」，没挂子项就留空。
  - 量测记录表 PERF：表头 = `DEMO_PERF_COLUMNS`；预填同类列，并填入已测得的建场时长。
  - 拍板记录表：表头 = `DEMO_DECISION_COLUMNS`。
  - 下载在浏览器里做（Blob ＋ 临时的 `<a download>`），不写任何存储。

### 5.6 暂停面板

- **位置**：底部居中，占用的是快捷栏的位置（demo 不显示快捷栏）。避开顶部的三行与左下角的 PerfKit HUD。触屏上面板打开时仿真是暂停的，所以它压到摇杆区的一角不构成功能问题；⏸📷 在顶部，照常可点。
- **内容**：标题行（宿主名 ＋ 当前主变量）；继续；轮次（判读 / 量测）；PerfKit 常驻（开 / 关）；导出记录表模板；退出 demo。每项一个 `<button>`，焦点序即 DOM 序。
- **开**：`DemoMode.onMenu`，第一件事是把 `#overlay` 藏回去（它是全屏遮罩，V1）。**关**：「继续」（`requestLock()`），或恢复走动时自动收起。
- 桌面光标态下面板开着时三行照常可点——这是桌面操作档位条的主路径。

### 5.7 已知风险与承接

| # | 风险 | 性质 | 承接卡 | 自动腿能兜住的 | 只能人腿的 |
|---|---|---|---|---|---|
| R1 | 桌面「Esc = 光标态」依赖浏览器的指针锁退出与 `pointerlockchange` 的时序；Chrome / Edge / Safari 桌面是否一致，未实机 | 推断 | W2-03 | vm 里直接调 `Input.onLockChange(false / true)`，断言 `#overlay` 被藏回、面板开合、`MODES.cur` 不变 | 桌面浏览器真实按 Esc、点画布、按 B 各走一遍（施工 agent 在开发机上能做） |
| R2 | 触屏上点 chrome 会不会串进画布手势（`#touchUI` 铺满视口但自身 `pointer-events: none`，chrome 在它上方） | 推断 | W2-03 | 无，需要真实指针事件 | iPad 实机点档位条、书签、⏸、📷 各若干次，看视角有没有被带动 |
| R3 | 样式表与宿主的三个脚本、子项脚本都是运行期注入的：到达前的无样式空档；旧 Safari 对动态 `<script async=false>` 是否保序——清单化之后，宿主自身的「纯核心先于入口」也押在这条上 | 推断 | W2-02 | 无（vm 里是按清单序手动执行，证不了保序） | iPad 实机看宿主能否正常进入、进入的瞬间有没有无样式的档位条闪现 |
| R4 | demo 的桌面指针锁要不要在 docs/conventions.md §6 登记偏离 | 待评审确认 | 评审 | — | — |
| R5 | 三条全宽错误条（`#netDead`、`#glLostBar`、`#runtimeErr`，z 更高）出现时会盖住三行 | 已知，不处理 | — | — | — |
| R6 | 「切换中…」的 1 秒阈值要到真实子项（T-W2a 起）才可能触发 | 不在本票验收 | — | — | — |
| R7 | 进 demo 时先建空壳场、再建子项场的那一次重复，在 iPad 5 上的代价 | 推断量级 | W2-02 | 无 | iPad 实机看进入耗时是否可接受；正式量测归 T-W2d |

### 5.8 §7.11 宿主相关验收条的验证方式

| U9 §7.11 的条 | 自动 | 人腿 |
|---|---|---|
| 档位条三槽可见，槽序 = 尺寸 / 比例 / 远处简化；未接入的槽显示「未接入」占位且不可点 | DOM 测试 | iPad 实机看一眼（W2-06） |
| 第 2 行「当前档一句话」随档切换；档一显示限定语 | 宿主：内联自测提供方的 `note` 随切换变。档一限定语的文案归 T-W2a | T-W2a |
| 书签条 8 枚；点书签后机位与人物站位一起就位 | 宿主：两枚自测书签，断言 `apply` 被调、当前站高亮。8 枚与真实就位归 T-W2a | T-W2a |
| iPad 五代（1024×768）：三行与 ⏸📷、小键区、动作条、摇杆、跳跃、快捷栏、PerfKit HUD 零重叠 | 几何锁（§5.2） | iPad 实机核对（W2-06） |
| demo 内 `#score` 不显示；iPad 与桌面各核一次 | DOM 断言 | W2-06 两端各看一眼 |
| iPad 五代实机逐书签核第 1–3 行不压判读物件 | — | T-W2a；宿主只保证几何 |
| 桌面：不用鼠标可走遍档位条与书签条 | 焦点序断言：所有可操作件都是 `<button>`，DOM 序 = 档位条 → 书签条 | 桌面手玩（W2-06） |
| 左下角 PerfKit HUD 区未被占用；`?perf=1` 读数可见 | 几何锁 | iPad 实机（W2-06） |
| 表 PERF 可按列填满（T-W2d 使用） | `js/demo-record-registry.js` 的同名测试：列数、列序、CSV 行 | T-W2d |

---

## 6. 问题五：测试策略

一句话：**主线没被碰坏**靠零变化锁（绿 → 绿），**demo 真的能用**靠先红后绿（红 → 绿）。两类分开写、分开报红因。自动腿证不了的东西（iPad 5 实机、桌面真实的指针锁、触屏真实的指针事件）不硬造防线，如实列为人腿（§5.7）。

### 6.1 两类测试

| 类 | 回答什么问题 | 形态 | 文件 |
|---|---|---|---|
| 零变化锁 | 无参数路径有没有被本票碰坏 | 绿 → 绿：改前绿、改后仍绿；新加的每条断言都带「合成坏例必被拦」的自证 | 既有三件（不改）＋ `test/demo-entry.test.js`（新） |
| 先红后绿 | 带参数是不是真的进得去、隔得开、切得动 | 红 → 绿：每条行为断言在改前必须红 | `test/demo-host-core.test.js`、`test/demo-record-registry.test.js`、`test/demo-host.test.js`、`test/demo-host-isolation.test.js`、`test/demo-host-chrome.test.js` |

### 6.2 零变化锁（绿 → 绿）

**既有的主锁，本票不改**：

| 守门 | 锁住什么 |
|---|---|
| test/boot.test.js | 无参数全链冒烟、`MODES` 键集、`switchMode` 全 id。入口缝动的是 `init()` 的启动段与文件尾，这一件是它最直接的行为锁 |
| test/mode-registry.test.js | index.html 的卡 / 页 / script 次序、main.js 的 `MODES` 行 |
| test/world-rings.test.js | T14 三钉 |
| test/conventions.test.js 与 `npm run lint` | 规范守门，新文件自动进扫描面（§1.5）。本票只扩一处扫描面（玩家六绑定，W2-00） |

**新增 `test/demo-entry.test.js`（W2-00）**——五条断言，全是源文本级，不需要 vm：

| # | 断言 | 判据 | 有牙自证（同一个断言函数喂合成坏例） |
|---|---|---|---|
| Z1 | index.html 默认装载序不含任何 demo 文件 | 解析 `<script src>` 清单，文件名以 `demo-` 开头的条目数 = 0。按**文件名**判、不按目录——平铺与子目录两种落位都拦 | 合成一份在 `js/main.js` 之前插了 `<script src="js/demo-host.js" defer>` 的 HTML，同一个解析函数报出恰 1 条 |
| Z2 | 主线零引用 demo 顶层名 | 两句话：① demo 文件的每个顶层声明以 `demo` 开头（§3.9 的前缀规则）；② 这些名字在主线源文本里按整词零命中。主线 = index.html、`js/` 下文件名不以 `demo-` 开头的全部文件、css、server.js。名单从 demo 源文件**自动派生**，不手抄 | 合成一份含 `DemoHost` 的主线源串，断言函数必红 |
| Z3 | 主线零 demo 路径引用 | 主线源文本里形如 `…demo-….js` / `…demo-….css` 的路径字面量，除 `js/config.js` 的 `WT_DEMO_SRC` 定义行外为零。W2-02 之前连那一行也没有，所以是全零 | 合成一份含 `js/demo-host.js` 字面量的源串必红 |
| Z4 | CSS 隔离 | index.html 零引用 `css/demo-host.css`；**既有 css**（`css/` 下文件名不以 `demo-` 开头的全部文件——demo 家族样式只住 `css/demo-*.css`，由宿主启动注入）零 `demo-` 类名、零 `#demo` id。**精确豁免一个名**：css/focus.css 的 flanker 类名 `demo-ok`（「演示通过」语义，先于本票存在，与本票无关） | 合成一条含 `.demo-row` 的 css 必红；豁免名单内的 `demo-ok` 不红；**哨兵**钉死豁免表有且只有 `demo-ok`（表被清空会误伤既有代码，被扩滥会放走 demo 类名） |
| Z5 | 键扫（不变量 I10） | `js/demo-*.js` 源文本（含注释）零 `localStorage` / `sessionStorage` / `indexedDB` / `document.cookie` / `fetch(`。体验馆同款口径 | 对一段含 `localStorage` 的合成源串必红 |

W2-00 时 demo 文件还不存在：Z2 的名单为空、Z5 的文件集为空，两条断言空转，但自证子测试照样证明断言函数有牙——文件一出现就开始真拦。

### 6.3 先红后绿（红 → 绿）

| # | 测什么 | 断言（改后为真） | 文件 | 卡 | 改前的红因 |
|---|---|---|---|---|---|
| T1 | 进入 | `?wtDemo=1` 装到 `js/main.js`：注入恰三个 `<script>`，`src` 序 = 清单序（纯核心 → 记录表清单 → 入口），每个 `async = false`，`onload` 只挂末项、每个都挂 `onerror`；此刻 `MODES.cur` 是 null（竞技场没建）。**对照组**（同装具、无参数）：零注入、`init()` 同步跑完、`MODES.cur.id === 'arena'` | `test/demo-host.test.js` | W2-02 | **真断言红**：注入数 0 ≠ 3 |
| T2 | 接管与退回 | 装具代浏览器按清单序执行三个脚本后 `typeof bootOverride === 'function'`；触发 `onload` → `init()` → `MODES.cur.id === 'demo'`；`switchMode` 零调用（竞技场不是「建了再被盖掉」）；`#overlay` 与 `#score` 的 display 为 `none`；`Input.setActions` 收到 `[]`。另起一个上下文触发任一清单项的 `onerror` → `init()` 被调且只跑一次（`initDone`）、`MODES.cur.id === 'arena'`（退回正常启动）；判定面异常（如删掉判定行的析取项）→ `#demoBlocked` 出现、`switchMode('arena')` 被调、`MODES.cur.id === 'arena'`、零 chrome（响亮失败退回，§4.2） | 同上 | W2-02 | 装具炸（文件还不存在），如实标 |
| T3 | 隔离 | 两会话逐字节钉测（§4.6 第一形态） | `test/demo-host-isolation.test.js` | W2-02 | **真断言红**：第一条断言不依赖宿主（装载到 `js/main.js` 就看 fetch 记录），改前 `/id` 被请求 |
| T4 | 三槽占位 | `#demoChrome` 下 `[data-slot]` 恰 3 个、序 = `size, ratio, lod`；每槽文案含「未接入」、按钮全部 `disabled`、带 `.demo-slot-off` | `test/demo-host.test.js` | W2-02 | 先 `assert.ok(root)` → AssertionError |
| T5 | 注册可切 | 内联自测提供方经真实装配：`registerProvider` 后该槽段数 = `tiers.length`、不再 disabled（I2）；即时型 `requestTier` → `apply` 的实参序列、`.demo-seg-cur` 跟着走、第 2 行文案变；重载型 → `location.replace` 收到的 URL 解析回 `wtItem` / `wtLod` / `wtPose`，未知参数字节不变（I5）；拿该 URL 新开一个 vm → 落到所选档、站位恢复（I6）；`apply` 抛错 → 状态行「切换失败」、高亮回滚（I8）；切换中再请求 → `busy`（I7）；`exit()` → URL 零 `wt*`（含 `wtSize`）、其余参数原样 | 同上 | W2-02，W2-04 加厚 | 先 `assert.equal(typeof DemoHost, 'object')` → AssertionError |
| T6 | 几何 | 三行矩形 × 触控件矩形两两不相交，两个视口（1024×768、1920×1080）；`#score` 的 display 为 `none`；层级序 `#touchUI` 14 < demo 18 < `#overlay` 20；所有可操作件都是 `<button>` 且 DOM 序 = 档位条 → 书签条 | `test/demo-host-chrome.test.js` | W2-03 | 先断言 css 文件读得到 → AssertionError |
| T7 | 轮次 | 缺省与 `wtRound=judge`：`dprAdaptFrozen === true`；`wtRound=perf`：`false`；无参数：`false`（零变化）；面板切轮次 → `location.replace` 的 URL 带 `wtRound=perf`、其余参数不变；PerfKit 开关同理带 `perf=1` | `test/demo-host.test.js` | W2-05 | 先 `typeof dprAdaptFrozen`（守成）→ AssertionError |

**红因纪律**（docs/conventions.md §7.4「红基线红因分类留痕」）：

- 装具炸（TypeError / ReferenceError / MODULE_NOT_FOUND）**不等于**断言红（AssertionError）。新接口缺席时的红只能是装具炸——如实标，不冒充「见过行为红」。
- 行为断言一律写成真断言红：操作前先 `assert.ok(node, …)` 或 `assert.equal(typeof X, …)`，于是节点不存在 / 接口缺席都落成 AssertionError。
- 回执引用 `.scratch/run-green.js` 日志尾的 `[red-cause]` 分类段，不手写红因。
- **绿之后做变异自证**——改一处分支必红，且红因必须是 AssertionError。纯核心每条分支一处；装配至少四处：删掉 `js/sync.js` 判定行的析取项（T3 必红）、把 `init()` 的两行启动语句移出 `else`（T2 的「`switchMode` 零调用」必红）、`WT_DEMO` 恒 `false`（T1 必红）、`plan` 的跨子项判型改成只看协议（T5 必红）。
- 证不了的面如实标：vm 里没有真实指针事件、真实样式计算、真实脚本到达时序（§5.7 的 R1–R3）。

### 6.4 带参全链引导装具（`test/helpers/demo-boot.js`，W2-02 立）

蓝本是 test/boot.test.js：按 index.html 真实顺序在共享 vm 里装载（`lib/` 除外）。带参引导要多给几样，每一样都是实踩过的坑：

| 多给什么 | 为什么 |
|---|---|
| `location.search` 按用例给；`href` 可读可设；`replace` 是**录制型**（记下 URL，不真跳转） | 重载型的全部可观察行为就是那一次 `replace` 的实参 |
| `document.createElement`：对 `script` 与 `link` 返回可触发的 mkEl（记 `src` / `href`，测试手动调 `onload` / `onerror`）；其余标签一律回落 mkEl；`getElementById` 按 id 记忆、稳定返回同一个 mkEl | 探针侧踩过：对所有标签都返回记录对象会破坏 canvas 桩；同一个 script 元素被记了两次 |
| `fetch` 录制型：`/id` 回固定测试设备 id、`/progress…` 回空进度、`/ping` 回正常 | 会话一（无参数）要能走到 `SyncDB.ready`，否则没有「前」可比 |
| `setInterval` 等定时器桩成空转；sandbox 没有 `AbortController` 时 fetch 桩不依赖它 | 全链装载留有 10 秒心跳定时器，Node 进程尾会因此抛未捕获异常 |
| canvas 桩（`getContext` / `toDataURL`）与 `document.querySelector(All)` 的空结果面 | `js/world.js` 的天体纹理走 `canvas.getContext('2d')`、世界纹理打包要读回数据；button-icons 等模块在初始化路径消费 `querySelector(All)`——都是全链既有代码的消费面 |

另外四条：

- localStorage 由调用方传入内存对象——隔离钉测把**同一个对象**交给两个 vm。
- 假元素一律取 test/helpers/fake-dom.js 的 `mkEl`（docs/conventions.md §7.2）；helper 里不定义任何元素工厂，函数名也避开守门的 `fakeEl` / `mkEl` / `mkFakeEl`。建节点只用 createElement / appendChild / textContent / classList / setAttribute——fake-dom 的 `innerHTML` 赋值只清不建。
- vm 域产物先 JSON 往返摊平再 `deepStrictEqual`（§7.1 第 1 条）。装配文件一律在 vm 里装载，所以 THREE / document 的桩挂 vm ctx 即可；纯核心两件在宿主域 `require`（文件尾带 `module.exports` 守卫，仓内 `-core` 的既有做法），零 THREE · 零 DOM，不需要桩。
- 「脚本什么时候到」由测试显式推进：装到 `js/main.js` → 看注入记录（恰三条，序 = 清单序）→ 依序执行三个脚本 → 触发末项的 `onload`。浏览器里的异步到达与保序在 vm 里是几句调用，证不了保序（§5.7 的 R3）。

### 6.5 CSS 的守门

- `css/demo-host.css` **只**由 `demoBoot` 注入：vm 里断言 `createElement('link')` 恰一次、`rel = stylesheet`、`href = css/demo-host.css`、挂在 head；无参数会话零 `link` 注入。
- index.html 零引用、既有 css 零 `demo-` 类名（精确豁免 `demo-ok`）——§6.2 的 Z3、Z4。

### 6.6 几何锁怎么读数

- 两张矩形表都从 css 源文本**解析**得到，不手抄：`css/demo-host.css` 的三行尺寸、css/touch.css 的控件位置（V2 那组实值）。解析器认不出哪个声明就直接红，**不许静默回退到硬编码表**——否则改了 css 测试照样绿，锁就没牙。
- 断言面：两个视口；三行 × {⏸, 📷, 小键区, 动作条容器, 跳跃, 摇杆区, PerfKit HUD, 快捷栏} 两两不相交（探针 G 段的算法搬进测试；动作条只取一个容器矩形，最坏情形含主动作键，见 §5.2）；`#score` 另按显示态断言（§5.2）；层级序 14 < 18 < 20。
- demo 会话里动作条零键、小键区不显示（`touch: []`），几何锁仍按最坏情形（动作条含主动作键）把它们算进去——将来子项若挂了动作键，锁不用改。
- 证不了的面：真实渲染出来的盒（字体宽度、滚动条、Safari 的百分比高度）只有人腿能看（W2-06）。

### 6.7 纯核心的单测（W2-01）

- `test/demo-host-core.test.js`：`plan` 三型的每个 `reason` 一条；G10 归一；`fixedTiers`；`DemoUrl` 的 `serialize(parse(s))` 幂等、未知参数字节不变（I5）、`exitHref` 去掉全部 `wt*`（含 `wtSize`）而保留其余；`register` 的每条校验各一条（抛 `[demo-host]` 开头的 `Error`）。
- `test/demo-record-registry.test.js`：三张表的列数与列序（走查记录表 16 列）；`demoToCsvRow` 的转义（逗号、引号、换行）；整份 CSV 以 BOM 开头。
- 这两件先于 W2-02 落地，所以 T5 里「URL 解析回状态」的断言直接复用 `DemoUrl.parse`，不另写一套解析。

### 6.8 验收项对表

| 票面 T-W2 验收项 | 自动 | 人腿 |
|---|---|---|
| 硬闸自检留痕（U9 定稿的版本 / 提交号记入票尾） | — | W2-07 票尾 |
| 无入口参数：boot 全链冒烟与全量单测不变；默认装载序不含 demo 文件；T14 三钉；主线默认路径 diff 为零（行为口径，边界清单三处入口缝） | 既有三件 ＋ Z1–Z4；CP-1 用 `git diff --stat` 核边界清单 | 无参数打开游戏与改前无差（W2-06） |
| 带入口参数：进入 demo 空壳、三槽「未接入」；自测提供方「注册 → 可切 → 按协议切换」跑通后撤除 | T1、T2、T4、T5；撤除 = W2-07 前后同一批断言都绿 | 进一次看三槽（W2-06） |
| 存档隔离：真实存档键逐字节不变（单测或手玩可验） | T3 ＋ Z5 ＋ 变异自证 | 镜像文件哈希前后各一次（W2-06） |
| 家族约定件按 U9 定稿落位，iPad 5 与桌面双端可用、不与既有触控件和 PerfKit HUD 重叠 | T6 ＋ `test/demo-record-registry.test.js` | 两端各走一遍（W2-06） |
| iPad 5 本机经局域网打开 demo 入口走通一次（留痕：日期与访问方式） | — | **只能人腿**（W2-06，§11.5） |
| `npm test` 全绿 ＋ `npm run lint` 零错误 | 每张卡的收口 | — |

---

## 7. 问题六：tracer-bullet 卡序

子弹 = **「带参数进得去、看得见三槽占位、注册一个自测提供方能切」**，整条落在 W2-02 一张原子卡里。其后的卡都是在这条子弹上加厚，没有哪一张需要先铺路才能见到效果。

| 卡 | 目标 | 触及文件 | 红绿形态 | 依赖 |
|---|---|---|---|---|
| **W2-00 基线锁与守门面** | 先把本票承诺「不变」的东西锁住：装载序零 demo、主线零引用 `js/demo-*.js` 顶层名、玩家六绑定守门面扩到 `js/demo-*.js`；T14 与 index.html 的基线哈希记入验收记录 | 新 `test/demo-entry.test.js`；`test/conventions.test.js`（既有六绑定断言的扫描面加一个文件名前缀 `demo-`，判据不动） | 绿 → 绿（零变化锁；内嵌「合成一份含 demo 路径的清单必被拦」的有牙自证） | — |
| **W2-01 契约纯核心** | `DemoTiers`（登记簿 ＋ `plan` 三型 ＋ G10 归一）、`DemoUrl`、三张表的列头清单；全部纯逻辑，不进浏览器 | 新 `js/demo-host-core.js`、`js/demo-record-registry.js` 及同名 `test/*.test.js` | 红 → 绿。新接口缺席的红因是 `require` 抛 MODULE_NOT_FOUND，属**装具炸**；转绿后每条行为断言用变异自证（改一处分支必红），那些红是 AssertionError | W2-00 |
| **W2-02 子弹（原子卡）** | `?wtDemo=1` → 装载宿主 → 接管启动 → 空壳场 ＋ 档位条三槽「未接入」→ 隔离生效 → 挂自测提供方 → 槽变分段 → 即时型原地切、重载型带档重载 → 退出回游戏 | `js/config.js`（`WT_DEMO` `WT_DEMO_SRC`）· `js/sync.js`（判定行）· `js/main.js`（`bootOverride` ＋ `initDone` ＋ 按清单序注入的装载器）· 新 `js/demo-host.js`、`js/demo-selftest-item.js`（临时）、`css/demo-host.css`（最小）· 新 `test/demo-host.test.js`、`test/demo-host-isolation.test.js` | 红 → 绿。行为红可写成**真断言红**：带参后 `/id` 仍被请求、未注入脚本、`MODES.cur` 仍是 `arena` | W2-01 ＋ **W1c-01 在基线上** |
| **W2-03 chrome 落位** | 三行按 U9 §7.7（尺寸、视觉语言、占位态、按下态）；桌面与触屏两种输入姿态；暂停面板；DOM 焦点序；`[` `]`；`score: 'none'`；三行几何零重叠锁 | `css/demo-host.css` · `js/demo-host.js` · 新 `test/demo-host-chrome.test.js` | 红 → 绿（先断言节点存在再操作，保持 AssertionError） | W2-02 |
| **W2-04 切换协议完备** | 书签条（当前站高亮的类切换、点按就位；样式规则归 W2-05b）；即时型的冻结 / 「切换中…」/ 失败回滚；重载型的 `wtPose` 往返与越界不恢复；跨子项重载；G10 归一 | `js/demo-host.js` · 必要时 `js/demo-host-core.js` · `test/demo-host.test.js` 扩 | 红 → 绿（AssertionError） | W2-02 |
| **W2-05 两轮制与量测面** | 轮次开关（重载型）↔ DPR 冻结闸；PerfKit 常驻开关；量测轮显示建场时长（进场与每次切档）；左下 HUD 区零占用；记录表 CSV 模板导出 | `js/main.js`（`dprAdaptFrozen` 与 `adaptDpr` 里一行早退）· `js/demo-host.js` · `css/demo-host.css` · 测试扩 | 红 → 绿 | W2-03、W2-04 |
| **W2-05b 书签当前站高亮的样式（补漏）** | 补 `.demo-bm-cur` 的样式规则。W2-04 落了类切换（点书签把 `.demo-bm-cur` 迁到它身上），但「当前站高亮」的样式原先没有任何卡认领——`css/demo-host.css` 里只有档位条的 `.demo-seg-cur`，书签换了类看不出变化。U9 §7.5 G3「横排、当前站高亮」是 T-W2a 八枚书签可读的前提。编号是工作号，以 T-W2 主所定为准 | `css/demo-host.css` · `test/demo-host-chrome.test.js` 扩一条 | 红 → 绿（先断言 `.demo-bm-cur` 规则存在、取值与档位条选中段同一值族；解析器解析不出即 `assert.fail(AssertionError)`，不静默回退） | W2-03、W2-04 |
| **W2-06 双端手玩与 iPad 5 走通（人腿）** | 桌面与 iPad 5 各走一遍：进入、三行可见、不压触控件、⏸ 面板、退出后存档键逐字节不变（镜像文件哈希核对） | 无代码。留痕：`.scratch/world-tuning-eng/tw2-acceptance.md` 的「iPad 5 走通」节（日期与访问方式，不写局域网地址）；执行人由经理报 scrum-master 安排，施工 agent 不代写「已验」（§11.5） | 手玩项，不阻塞 W2-07 之外的卡 | W2-03（量测轮部分另需 W2-05；书签当前站高亮的样式另需 W2-05b） |
| **W2-07 撤除与收口（原子卡）** | 删自测脚本与装载清单那一行；回到三槽「未接入」；票尾留痕（硬闸自检的 U9 版本与提交号、删除边）；全量 test ＋ lint | 删 `js/demo-selftest-item.js`；`js/demo-host.js` 清单一行；票面 T-W2 节票尾 | 绿 → 绿（同一批断言在撤除前后都绿） | W2-04、W2-05、W2-05b、W2-06 |

**原子卡**：W2-02（入口与隔离不可分。入口先落、隔离后落，中间哪怕一个提交，带参数进一次就是把服务端镜像写进 localStorage——与 W1c-01 同款原子理由）；
W2-07（删文件与清清单行不可分，留半行就是页面装载错）。

**首卡建议**：W2-00 → W2-01 → W2-02。W2-00 与 W2-01 不需要 W1c-01，现在就能开；W2-02 开工前核 §0.3 第 1 条是否已落地。

**检查点建议**：
- **CP-1，W2-02 之后**（最重要）：经理独立跑 `node --test test/demo-host.test.js test/demo-host-isolation.test.js`，并在浏览器开 `?wtDemo=1` 与 `?wtDemo=1&wtSelftest=1` 各看一次；
  同时核三件事——`git diff --stat` 里 index.html、`js/mode-registry.js`、`js/world.js`、`css/style.css`、`css/touch.css`、`test/world-rings.test.js` 均为空；
  `js/main.js` / `js/config.js` / `js/sync.js` 的 diff 只落在 §2.3 列出的行；无参数打开游戏与改前无差。
- **CP-2，W2-05b 之后**：功能面齐，放人去做 W2-06 之前过一遍；重点核两轮制开关与建场时长读数在触屏上的呈现、书签当前站高亮在两端都看得见（拿自测提供方的两枚书签点上验）。

---

## 8. 问题七：T-W2a 是否需要单独一轮架构

**结论：需要。** 宿主这一轮定住的是「怎么进、怎么隔离、怎么切」；demo ① 自己的世界、机位、人物覆盖层、细件与缩略条，每一件都要在引擎层找入口，而引擎层现在没有这些入口——五件都不是「照票施工」能吸收的。本节只立问题，不给答案；答案归 T-W2a 的架构轮。

### 8.1 为什么宿主这轮吸收不了

| # | 硬骨头 | 卡在哪（锚） |
|---|---|---|
| 1 | 档三的细格世界放不进全局体素平面 | 样例世界档一是 36 区块、档三是 144 细格区块（U9 §4.1 体量段；144 × 256 = 192² 细格）。细格是半格步长；默认 160² 的全局体素平面按整数格坐标与区块键组织，192 居中摆就有一侧落到负坐标【推断，T-W2a 架构轮实读 js/world.js 核】 |
| 2 | 即时型切换要把「视口整体换成目标档」 | 宿主只负责冻结仿真、等 `apply` 的 Promise（§3.5）。三档的世界怎么并存或怎么重建，U9 §7.4 明写是【实现自由度】，验收只看「构图不变、无残影」 |
| 3 | 自由观察机位没有引擎入口 | `CameraRig` 只有 apply / cycle / mount / aim / holdAim，是「玩家视角的唯一入口」（V6）。书签 S0–S7 的机位带非人物站位的俯仰（如 S0 俯仰 +5°，U9 v1.0.2 订正记录） |
| 4 | PLAYER 覆盖层 | 票面 T-W2a 要求 3：「人物参数 ×K 的 demo 专用覆盖」，走参数表覆盖层、不从 demo 文件直写玩家六绑定。挂靠点把落位写成 `js/config.js`——那是主线文件 |
| 5 | 细件网格化 | 票面挂靠点：js/mesh-core.js「只读参照，不改」、js/texture-atlas.js「只读参照」。要求 6：需要新方块 id 号段 / 图集格就得停票回报 |

### 8.2 T-W2a 架构轮的十问

| # | 问题 | 已知约束（锚） | 候选（供起谈，不是结论）与要答的点 |
|---|---|---|---|
| Q1 | 档三细格世界与全局体素平面的关系 | U9 §6.2 档三重做规则：同一张布局表、同一米制尺寸，只是格子减半；整块 → 2×2×2 细格 | (a) 子项私有一张平面（demo 自己的体素存储，不经 `js/world.js` 的 edits 面）；(b) 局部缩放（样例整体缩放进现有平面，世界坐标不再是 1:1）。要答：负坐标与半格步长谁收；渐进铺满与 `rebuildAll` 还用不用 |
| Q2 | 即时型切换的世界替换手法 | 宿主：冻结 → `apply` → 解冻；「切换中…」阈值 1 秒；切换耗时计入量测轮建场时长（U9 §7.4、§7.8） | (a) 三档网格并存、切可见性（内存 ×3，iPad 5 风险）；(b) 清场 ＋ `loadScene` 重建（建场时长与残影）；(c) 单场原位改写（只改差异区块，触发局部 remesh）。要答：残影从哪来、怎么证没有 |
| Q3 | 观察机位怎么给 | G3：点书签，观察机位与人物站位一起就位；I12：零直写六绑定；V6 | (a) 引擎加一个覆盖机位口（动 js/camera-rig.js，过引擎层评审）；(b) 子项在运行期包住 `CameraRig.apply`（不改文件，但改写了「唯一入口」的行为，偏离要登记）；(c) 不动相机、用 `ModeKit.spawn` 把人物传到机位并落 yaw / pitch（零引擎改动；但机位被限制在人物能站的地方——俯瞰、穿墙做不到） |
| Q4 | PLAYER 覆盖层 | 票面要求 3、要求 6；守门口径；U9 §6.1 只锁观感与验收 | 要答四件：覆盖层落在哪（见 §8.4）；注入时机（进场 / 切到档三 / 重载恢复）；还原时机（切回档一档二 / 退出 / 跨子项）；三档同页时怎么做到「人物物理尺寸不变、方块减半」而不碰六绑定 |
| Q5 | 细件网格化与号段 | js/mesh-core.js 只读不改；细件侧面取母方块贴图的比例窗（U9 §5.3）；要求 6「非改主线不可 → 停票回报」 | 要答：细件的几何在 mesh-core 之外怎么产出顶点（子项自带网格化）；要不要新方块 id 号段；图集能否零新格；若不能，停票的触发点在哪 |
| Q6 | 受控变量表逐行归属 | 表 CV（U9 §7.1）：各行「怎么保证恒定」是可核的验收点 | 逐行标三类之一：宿主已有（如 CV-2 切换后构图不变——宿主的冻结 ＋ 站位恢复）/ 引擎已有 / 需新入口。这张标完的表直接就是 T-W2a 的任务清单 |
| Q7 | 亚格件落位与树冠圆化的数据来源 | U9 §6.2 第 2 条：亚格现状件（十字片花草、玻璃板、门、薄块）按米原样保留、落到细格网格；U9 §6.5：树冠圆化且包围盒不变 | 要答：亚格件在细格网格里的锚点规则；「圆化」的造型数据是程序化生成还是手工表；三档布局等价（CV-1）怎么靠同一张布局表保证 |
| Q8 | P2 / P3 的调度与开关状态 | U9 §7.4：P2 在 iPad 五代缺省收起、桌面缺省展开，展开后「松手后更新」；P3 仅桌面可选、iPad 不提供；iPad 上 P2 收起时帧率与 P1 持平。§7.7 第 4 行的尺寸上限 | 宿主只给挂载点 `.demo-aux`（已裁定 ⑥）。要答：缩略图用第二个相机 / 第二个 renderer 还是同 renderer 多视口；「松手」由谁判定；开关状态进不进 URL（`wt*` 参数归 §3 冻结，新增要先对表） |
| Q9 | 测试策略 | 三档同一张布局表（CV-1）；图集零新格；细件几何 | 要答：布局等价怎么机器核（同一张表派生三档，比对派生结果）；细件网格的顶点快照；哪些只能 iPad 人腿 |
| Q10 | 契约对表 | §3 冻结的 `provider` / `item` / `plan` | 逐条对：`apply` 同步还是 Promise（决定宿主放不放指针锁，§2.6）；`enter` 何时 resolve（渐进铺满的尾巴算不算在建场时长里）；书签与自由走动怎么并存（书签就位后人物能不能走、走了之后当前站还算不算）；`captureState` / `restoreState` 存什么 |

### 8.3 宿主这轮已经替 T-W2a 定掉的（不必重开）

- 入口、隔离、重载型状态载体（URL）、跨子项一律重载（WA-D3）。
- 比例槽的参数名 `wtRatio`、槽 id `ratio`、提供方与子项的形状（§3.2、§3.3）。
- 三行 chrome 的几何、视觉语言、`#score` 不显示、`.demo-aux` 挂载点（§5）。
- 两轮制与 PerfKit 常驻两个独立开关（§5.4）。

T-W2b / T-W2c 同理只消费 §3 的契约；它们的内部不在本设计。

### 8.4 给经理的一条预告（T-W2a 的，不在本票九条退回项里）

T-W2a 的验收写「主线默认路径 diff 为零」，没有括注——与本票退回项 ① 是同一个歧义；而它的挂靠点又把 `js/config.js` 写成「PLAYER 覆盖层的落位」。若覆盖层真落进 `js/config.js`，T-W2a 的验收项需要与 T-W2 同款的边界清单括注。建议 T-W2a 架构立票时一并请需求线补，别等施工卡在「改不改 config.js」上。

---

## 9. 问题八：退回项

需求层面的东西一律以 U9 定稿与票面为准；以下是它们互相矛盾、缺失或无法施工的地方，单列给经理转需求线，**本设计不自行裁定**。每条附本设计的读法——
**九条已于 2026-11-24 全部裁定，读法 9 / 9 成立**，正式口径落在表后的「裁定清单」。表内各列保留提出时的原样，作溯源用。

| # | 事项 | 现状 | 读法（**已裁定**，2026-11-24） | 当时请需求线裁的点 |
|---|---|---|---|---|
| ① | **「主线默认路径 diff 为零」是文件 diff 还是行为 diff** | T-W2 验收写「主线默认路径 diff 为零」，挂靠点又把 index.html 写成「默认装载序不改」。带入口参数才进 demo，而 index.html 不能加 script，就必然要改某个既有启动文件 | 读作**行为 diff 为零**：无参数路径逐字节同行为；文件 diff 限于三处入口缝（`js/config.js` / `js/sync.js` / `js/main.js`）；index.html、既有 css、其余 js 一律零 diff | 确认读法。若要的是文件 diff 为零，只能走服务端改写 HTML，代价见 §2.2 |
| ② | **存档隔离的软件形态** | spec §2.6.1 与票面写「独立的存档命名空间**或**只读沙盒」，U9 G9 写「独立存档命名空间」；T-W1c 已为非默认尺寸立了内存隔离 | 内存表 = 起初为空、永不落盘的独立命名空间；只读沙盒不做（§4.1） | 确认「内存空命名空间」满足原文 |
| ③ | **G10 与 demo ③ 的固定前提冲突** | U9 G10：「其余槽停在基线档」。票面 T-W2c：「只在 320² / 480² 上呈现——160² 上任何环都放不下」。尺寸对 demo ③ 是固定前提而不是变量，按 G10 原文它得停在 160²，demo ③ 就不成立 | `plan` 缺省按 G10 原文归一；子项可用 `fixedTiers` 声明其它槽的固定档（T-W2c 可声明 `{size: '320'}`），届时尺寸槽显示该档而非基线 | G10 对「固定前提」怎么读；`fixedTiers` 这个口子开不开 |
| ④ | **U9 §7.7 第 3 行没列顶部小键区，但数值无碍；另一处右界差 10px** | 实读 css/touch.css：小键区是**纵向**一列（`flex-direction: column`），占 x 964..1010，与书签条右缘 908 不相交；动作条容器左缘在有主动作键（`.main`，88px）时是 918、没有时是 944（容器宽度随最宽的键定），U9 记「右界 x = 934」 | 几何锁按 css 实值算，不引 U9 的 934 | 建议订正 §7.7 第 3 行「右界」为 918 并注明是主动作键 |
| ⑤ | **轮次与 PerfKit 常驻是否绑定** | U9 §8.1 两轮制表把 PerfKit 写在轮次行里（读起来像绑定）；§7.11 又要求「判读轮 DPR 三档同值（PerfKit 的 dpr 读数）」，即判读轮要能开 PerfKit | 两个独立开关（§5.4） | 确认独立 |
| ⑥ | **P2 / P3 归宿主还是归 demo ①** | U9 §9.7 把 §7.7（含第 4 行缩略条）列进宿主的规格指针；§7.6 与 §9.3 的 U5 又把缩略条列在 demo ① 专用件里 | 归 T-W2a；宿主只保证第 3 行下方的空间不被占用 | 确认归属 |
| ⑦ | **重载后「同一站位」是世界坐标还是内容相对位置** | U9 G2 只说「观察机位与人物站位不变」。demo ② 换尺寸后内容整体平移 o，同一世界坐标不是同一处内容 | 宿主缺省按世界坐标恢复；T-W2b 的提供方可用 `captureState` / `restoreState` 改成内容相对 | 归 W1-3 / T-W2b 定；请在其稿里写明 |
| ⑧ | **记录表列头的软件形态** | 票面要求宿主「装」走查记录表列头，没说什么形态 | 纯数据单一来源 ＋ CSV 模板导出（§5.5） | 确认是否需求线所期；T-W2d 是否直接消费 |
| ⑨ | **「真实存档键」的口径** | 验收写「真实存档键逐字节不变」，没定义范围。仓内不经过 `SyncDB` 的存储触点有两处：音量偏好（`js/audio-vol-ui.js` 直写 localStorage）与 PerfKit 的 sessionStorage 心跳（`?perf=1` 才有） | 「真实存档」= 经 `SyncDB` 读写的全部键 ＋ 服务端 `/progress` 镜像；音量偏好与 PerfKit 心跳不计（T-W1c 同款） | 确认口径 |

**裁定清单**（2026-11-24，需求线裁定；9 / 9 成立）：

| # | 正式口径 | 落处 |
|---|---|---|
| ① | 行为 diff 为零 ＋ 文件 diff 限 `js/config.js`、`js/sync.js`、`js/main.js` 三处入口缝。采纳并正式化，已写进 T-W2 票面的验收项（边界清单括注，原文见下） | §2.2、§5.3、§6.8 |
| ② | 内存空命名空间。追认——比「独立命名空间」更强，真实存档零触达。票面措辞不改，验收照「真实存档键逐字节不变」 | §4.1 |
| ③ | G10 归一 ＋ `fixedTiers` 声明位。追认 | §3.3、§3.5 |
| ④ | U9 §7.7 勘误（934 → 918 并注明）。已回填（v1.0.3，并注『普通键按容器右缘折算是 944，不比 918 更靠左』）；普通键的实际落位见 §5.2 | §5.2 |
| ⑤ | 轮次与 PerfKit 两个独立开关。追认 | §5.4 |
| ⑥ | 缩略条归 T-W2a；**宿主只按 U9 §7.5 家族约定供挂载点**——即 §5.1 的空容器 `.demo-aux`，比表内原读法多一句 | §5.1 |
| ⑦ | 重载站位取世界坐标，T-W2b 可用 `captureState` / `restoreState` 覆盖；若 T-W2b 最终语义偏离朴素预期，列入 T-W2b 走查告知项 | §3.5 |
| ⑧ | 纯数据单一来源 ＋ CSV 模板导出。追认 | §5.5 |
| ⑨ | 「真实存档键」= 经 `SyncDB` 的全部键 ＋ 服务端镜像；音量偏好与 PerfKit 心跳不计。追认 | §4.2、§4.6 |

票面验收项的原文（集成分支 `7c39756`，docs/ 目录下 `world-tuning-tickets.md` 的 T-W2 节「验收标准」）：

> 主线默认路径 diff 为零（行为口径：零可见、零行为变化；文件 diff 的边界清单 = js/config.js、js/sync.js、js/main.js 三处入口缝——2026-11-24 需求线裁定，措辞由工程线代拟）。

同一次并入的还有 T-W2「背景」末尾的「实现注」（摘）：宿主存档隔离判定面与 T-W1c「开关+存档隔离」卡并轨——实现基线含 T-W1c 前两卡（经评审先行并入集成分支）；其余 T-W1c 内容不阻塞本票。§4.4、§4.5 的合并次序与此一致。

**仍开着的一件**（不属于九条，要人写回）：U9 表 SLOT 的 `DEMO_ENTRY` 行写「归实现线」「回填时点：宿主实现期」。本票不改 U9，取值（`?wtDemo=1`、宿主文件落位）由谁写回 U9，
请经理指定（建议设计线代写，随 T-W2 收口）。

**T-W2a 的一条预告**见 §8.4：它的验收项有同款歧义（「主线默认路径 diff 为零」无括注），挂靠点又把 `js/config.js` 写成 PLAYER 覆盖层的落位。

---

## 10. 问题九：ADR

**结论：建议立一件——「开发态会话的入口与存档隔离」，拟号 0025。**

目录实查（2026-11-25）：docs/adr/ 在集成分支与 tw1c 分支的现有最大号是 0023，主 checkout 到 0022；0024 是 T-W1c 的预留号，目录里还没有文件。目录里有重号先例（0012 / 0013 / 0017 / 0018 各两件），所以落笔时以**不与已落盘文件撞号**为准，别只看预留表。

### 10.1 为什么够立档判据

判据出处：docs/conventions.md §1.11「文档三段式 + ADR」。本件的不可逆面是**规则面**，与 docs/adr/0023-content-offset-single-authority.md 的论证同款（规则不可逆、本体可调）：

- 一旦第一个「开发态入口 ＋ 存档隔离」的判定面发布（T-W1c 的 `?wtSize`，加上本票并进来的 `?wtDemo`），后面每个开发态入口都会长在它上面——T-W2b 的尺寸档，以及此后的任何开发态入口。
- 反转的代价：改成第二套隔离或独立入口页，等于已发布的入口参数、URL 形态、隔离钉测全部回迁；而「并成一个判定面」正是经理明确要的（不立两套）。
- 只读沙盒、前缀键这些**形态**选择是可逆的（改一处分支），所以本件只锁规则，不锁实现细节。

### 10.2 拟文要点

体例照 docs/adr/0023：`# ADR 0025 · 标题`、日期与状态行、Context / Decision / Considered Options / Consequences 四段、末尾交叉指针。文件名拟 `0025-dev-session-entry-and-save-isolation.md`。

**Context**

- 三项对比 demo 要给 PO 用；不得出现在儿童可见入口；不得读写真实存档——旧档是 160² 坐标，载进放大的图正是票面点名的错位（spec §2.6.1）。
- T-W1c 已为非默认尺寸立了内存隔离（`WT_DEV_SYNC` / `WT_DEV_STORE`）。先例两条：docs/ 目录下 `dev-mode-design.md` 的 D2——`?dev=1` 预算全开但存档照常写，**不是隔离**；`showroom-design.md` 的 D1-C——独立入口页已否决。

**Decision**（六条）

1. 开发态会话一律由 URL 参数进入，不另开入口页；入口旗标收口 `js/config.js`（参数读取单一出口）。
2. 存档隔离只有一个判定面：`WT_DEV_SYNC = WT_SIZE !== 160 || WT_DEMO`。新的开发态入口**只许往这个析取式加项**，不许另立第二张表、第二套判定。
3. 隔离形态 = 内存空命名空间（起初为空、永不落盘；已裁定 ②）。不是只读沙盒，不是前缀键。
4. 隔离的证明口径固定三条：两会话逐字节钉测（判据 = 零 `/id` 零 `/progress` ＋ localStorage 逐字节 ＋ 写入落 `WT_DEV_STORE`；**不以 `SYNC_KEYS.length === 0` 为判据**）＋ 源文本键扫 ＋ 服务端镜像文件哈希的手玩核对。「真实存档键」= 经 `SyncDB` 的全部键 ＋ 服务端镜像；音量偏好与 PerfKit 心跳不计（已裁定 ⑨）。
5. 接管启动的唯一口子 = `js/main.js` 的 `bootOverride`。旁路宿主经它接管，不进 `MODES` 映射、不进注册表、不另开入口页。
6. 丢弃式：demo 文件以 `demo-` 文件名前缀识别；拍板后整族删除或按正式票重做，不留半截；主线留下的只有三处入口缝。

**Considered Options**

- 独立入口页（否决：showroom-design D1-C 的理由至今成立）
- 服务端按参数改写 HTML（否决：只在「文件 diff 为零」的读法下才需要；需求线已裁定行为口径）
- 启动后接管（否决：白建一次竞技场，闪现窗要另盖）
- 只读沙盒（否决：旧档坐标系与放大图不相容）
- 前缀键命名空间（否决：在 PO / 孩子的设备上留持久数据）
- 不立 ADR、只留代码注释（否决：判定面会被下一个开发态入口复制成第二套）

**Consequences**

- 无参数路径多一次对空串的判断；行为零变化，文件 diff 限三处入口缝（已裁定 ①）。
- 开发态会话每次重载都从默认档起，上一档的改动不带到下一档。
- `SYNC_KEYS` 在隔离开时仍有 3 个直调键——无害，不作案据（§4.3）。
- 后来者的义务三条：往析取式加项；把自己的入口参数加进两会话钉测；不写任何持久存储。

### 10.3 明示不立的四件

| 件 | 为什么不立 |
|---|---|
| 契约名（`DemoHost` / `provider` / `item` / `plan` 三型） | 宿主是丢弃式，拍板后随宿主清理或转正；转正时按正式票立 |
| chrome 版式（三行几何、视觉语言、`.demo-aux` 挂载点） | U9 定稿是唯一视觉权威，自带版本号与提交号；设计文档不重复进 ADR |
| DPR 冻结闸（`dprAdaptFrozen`） | 一行早退，可逐项回退 |
| 目录落位（平铺 `js/demo-*.js`） | 经理裁定，可逆；子目录实查也可行（§2.4） |

指针锁偏离（§5.7 的 R4）若评审认定要登记，登记位是 docs/conventions.md §6，不是 ADR。

### 10.4 与 T-W1c 那件的分工，以及何时落笔

- 0024 归 T-W1c（预留）。落笔前核 0024 的范围：两件不重复叙述，互相交叉指针——哪一件先落笔，后落的只写增量。
- 落笔时点：建议随 W2-02（原子卡）同一提交或紧随其后。判定面那一行进了集成分支，规则就生效了，ADR 不该晚于规则。
- 文档指针零死链（§1.5）：ADR 里引用的每个文件都要已落盘；若 docs/README.md 的 ADR 索引逐件列出，同步加一行（落笔时看一眼）。

---

## 11. 问题十：派主陷阱

给经理写派令用。每条都是「照票施工会踩、踩了不一定报」的地方，按六组列；组标题后括号是承接卡与依据节。

### 11.1 入口缝（W2-02；§2.3）

- **`js/config.js` 只加两个常量**，放 `DEV` 旗标之后，不进尺寸开关那段注释块——T-W1c 的收口卡 W1c-09 要改写那段注释，贴着就是合并冲突。
- `WT_DEMO` 的正则要同时认「开头或 `?` / `&` 之后」与「结尾或 `&` / `#` 之前」，值只认 `1`；读取包 `typeof location` 守卫与 try/catch（`WT_SIZE` 同款）。**别用 `URLSearchParams`**——vm 上下文里没有这个全局，boot 冒烟会炸。
- **`WT_DEMO` 必须先于 `js/sync.js` 求值。** `js/config.js` 排第 2、`js/sync.js` 在后，装载序天然满足；别把常量挪去别的文件。`js/sync.js` 的 `WT_DEV_SYNC` 是装载期求值的 `const`，`WT_DEMO` 若还没初始化，整条启动链就炸在装载期——无参数路径一起炸。
- **`js/main.js` 别写错位**：`bootOverride` 与 `initDone` 都是顶层 `let`（前者会被 `js/demo-host.js` 写）；`init()` 开头是重入守卫两行，里面只动那两行、进 `else`；文件尾装载器**按清单序注入、`onload` 只挂末项、每个 `onerror` 都退回 `init()`**——漏了 `onerror` 就是宿主脚本 404 时页面停在加载屏，连正常游戏也进不去。
- **清单序即依赖序**：`WT_DEMO_SRC` 里入口必须保持末项（装载器只给末项挂 `onload`）。新增宿主文件只能插在入口之前，而且它不能依赖排在后面的文件。
- **清单中段失败是个静默边角**：纯核心或记录表清单 404 而入口装到了，宿主照常进入——记录表缺席要到 W2-05 的 CSV 导出才暴露。W2-05 施工时在导出处核 `typeof DEMO_RECORD_COLUMNS !== 'undefined'`，缺席就让面板里的导出按钮不可点，别让它抛 ReferenceError。
- 动态注入的 `<script>` 要 `async = false`（宿主先于子项执行）。`onload` / `onerror` 用属性赋值——这是 HTMLScriptElement 的标准事件处理属性；写之前按 docs/conventions.md §7.5 对照 MDN 面核一遍。装具的 mkEl 有没有 `addEventListener` 面，落笔时看 test/helpers/fake-dom.js 头注释的工厂面清单。
- **退出 URL 必须去掉全部 `wt*` 参数**，`wtSize` 也在内。它归 T-W1c，但退出 demo 时同样得带走——不带走，下一次从同一个地址打开就是跑在非默认尺寸上的孩子路径。其余参数原样保留。
- `mountItem` 的两种顺序都得成立（§3.3）：浏览器里宿主先启动、子项后到；vm 里两种顺序都会出现。

### 11.2 隔离（W2-02；§4）

- **W2-02 开工前先核 W1c-01 在不在基线上**——看 `js/sync.js` 里有没有 `WT_DEV_SYNC`。不在就停票回报：自己把 sync 半边重写一遍，预并一来必冲突。
- `js/sync.js` **只改判定行那一个析取项**（加 `|| WT_DEMO`），头注释补一句。六个分支、`WT_DEV_STORE` 的定义、`init` 的旁路，一个字不动。
- 合并冲突的固定解法：取 T-W1c 的版本，把 `|| WT_DEMO` 加回去。一行，机械。
- **`?dev=1` 不是隔离**（dev 预算全开，存档照常写）。宿主代码里不许出现 `DEV` 判断。
- **`SyncDB.init()` 在 `js/sync.js` 装载期就发 `/id`**，宿主脚本到的时候早发完了。所以 `demoBoot` 开头那道 `WT_DEV_SYNC` 核对不是防线，只是给「判定行被改坏」留一条痕迹并退回正常启动（响亮失败，§4.2）——提示条目前多半不可见，见 §4.2 的遗留一处。别让施工 agent 以为「宿主里再拦一次」就安全——真正守着的是两会话钉测。
- 隔离钉测的判据三条：零 `/id` 零 `/progress`、localStorage 逐字节、写入落 `WT_DEV_STORE`。**不拿 `SYNC_KEYS.length === 0` 当判据**（全链装载下隔离开时是 3，§4.3）。
- `WT_DEV_STORE` 会话即弃：demo 会话每次重载都从默认档起，上一档挖放的方块不带到下一档。设计如此，不是 bug，别去「修」。
- 「真实存档键」的口径（已裁定 ⑨）：经 `SyncDB` 的全部键 ＋ 服务端镜像；音量偏好与 PerfKit 心跳不计。

### 11.3 chrome 与输入（W2-03 … W2-05；§2.6、§5）

- **`#overlay` 是全屏渐变遮罩、z 20**，面板不可寄生在它里面。`DemoMode.onMenu` 第一件事是把它藏回去（体验馆同款）——漏了就是每次 Esc 整屏蒙一层。
- 宿主 chrome 的 z-index 取 18：高于 `#touchUI` 14、`#fade` 15、`#hotbar` 16，低于 `#overlay` 20。
- **`Input.setActions(null)` 会把整个 `#touchUI` 藏掉**（摇杆、跳跃、⏸📷 一起消失）。触屏要保留它们，所以 `DemoMode` 的 `touch` 给 `[]`，不是 `null`、不是省略。
- **`touchPlaying` 是单一 setter**（不变量 I11）：宿主内只有一处写它。「切换中冻结」走它，不另造暂停旗标——否则恢复走动时两处状态打架。
- 桌面输入姿态是指针锁（§2.6），是**推断、未实机**（R1）。派令里要求施工 agent 在开发机的桌面浏览器上真实走一遍 Esc / 点画布 / B——vm 过了不算完。
- 宿主建 DOM 只用 `createElement` / `appendChild` / `textContent` / `classList` / `setAttribute`。**别用 `innerHTML` 拼字符串**——装具的 `innerHTML` 只清不建，测试里看不出来，真机才炸（docs/conventions.md §7.5）。生产代码不读装具私有小平面（`.attrs` 之类）。
- 所有可操作件都是 `<button type="button">`，焦点序 = DOM 序（U9 §7.7）。**估既有触控件的几何前先读 css/touch.css**：小键区是纵向一列（本线探针按横排估过，误报一次，已撤回）；动作条也是纵向 flex，键贴容器**左缘**、容器宽度随最宽的键定——「普通键在 944」只在动作条没有主动作键时成立。
- 文案逐字：槽名「尺寸」「比例」「远处简化」，占位「未接入」，状态「切换中…」「切换失败」。别自己改写。
- `score: 'none'` 走 `mkMode` 的 `chrome` 字段。**不要**往 css 里写 `#score { display: none }`——那是主线 css，本票零改动。
- 轮次与 PerfKit 是两个独立开关（已裁定 ⑤）。别把 `perf=1` 的读取逻辑抄进宿主——`js/perf-kit.js` 在装载期自己读。
- `dprAdaptFrozen` 的早退加在 `adaptDpr()` 的 LPM 早退之后（V5）。**不是** `js/quality-core.js`——票面挂靠点列的是它，但它是纯决策核心、不碰 renderer。

### 11.4 测试纪律（W2-00 … W2-05；§6）

- **红因分类**（docs/conventions.md §7.4）：新接口缺席 = 装具炸，如实写；行为断言必须先 `assert.ok` 再操作。回执引 `[red-cause]` 段，不手写。
- 假 DOM 只用 `mkEl`（docs/conventions.md §7.2）；vm 产物先 JSON 往返摊平（§7.1 第 1 条）；test/ 里不许新定义元素工厂，helper 的函数名避开 `fakeEl` / `mkEl` / `mkFakeEl`。
- **别去改 test/boot.test.js 的 sandbox 来迁就 demo 测试**——它是无参数路径的主锁，本票零改动。带参引导另立 `test/helpers/demo-boot.js`。
- **既有 css 里有一个先于本票的 `demo-` 类名**：css/focus.css 的 flanker `demo-ok`。Z4 对它精确豁免并以哨兵钉死——别把豁免表当垃圾桶，demo 自己的类名也别再起 `demo-ok`。改 `CSS_CLASS_EXEMPT` 要连哨兵断言一起改。
- 带参引导装具的四个坑（§6.4）：`createElement` 只对 `script` / `link` 返回记录对象、同一个 script 别记两次、心跳定时器要桩掉、fetch 桩别依赖 `AbortController`。
- **键扫连注释一起扫**：demo 文件里连注释都不许出现 `localStorage` 这几个词。想说明「宿主不写存储」，写「不写任何持久存储」。
- 几何锁的两张矩形表从 css 文本解析，解析不出就红（§6.6）。
- 变异自证在绿之后做，红因必须是 AssertionError（§6.3）。

### 11.5 人腿与留痕（W2-06、W2-07；§4.6、§5.7）

- **iPad 5 走通是人腿。** 施工 agent 没有真机，不许写「已验」。执行人由经理报 scrum-master 安排，派令里写明是谁、留痕写到哪。
- 留痕落 `.scratch/world-tuning-eng/tw2-acceptance.md` 的「iPad 5 走通」节：日期与访问方式（开发机 `node server.js <端口>`，iPad 浏览器打开局域网地址），**不写局域网地址**（票面要求 8）。命名先例：同目录的 tw1-acceptance.md。
- 起服务先探 8080 占用，占用就 `node server.js <port>` 换口（docs/conventions.md §7.3；多分区同机冲突）。防火墙放行、同网段自核并留痕。
- **镜像哈希核对**：同一台开发机、同一个服务进程，走查前后各取一次 `data/devices.json` 与 `data/progress-<id>.json` 的哈希。走查前先在正常会话里玩一小会儿，确认镜像文件存在且会变——不然比对的是空集。
- **W2-07 是原子卡**：删 `js/demo-selftest-item.js` 与 `js/demo-host.js` 装载清单里那一行，**同一个提交**。留半行就是页面装载错。撤除前后同一批断言都绿。
- 票尾留痕三件：硬闸自检的 U9 版本与提交号（v1.0.2 @ `66a2614`——票面「设计规格节」所记，落笔时再核一次）、删除边、转正边。
- 浏览器里的自测脚本只在 W2-02 … W2-06 期间存在。W2-07 之后 `?wtDemo=1&wtSelftest=1` 应当与不带 `wtSelftest` 完全一样——三槽都是「未接入」。

### 11.6 合并与分支（全程；§4.4、§4.5）

- **W2-00 与 W2-01 现在就能开**（不需要 W1c-01）；W2-02 起必须有 W1c-01 在基线上。
- T-W2 票分支开工前先并一次当值集成分支 tip。教训见 docs/conventions.md §7.7：工件在未入库的窗口期，别的 checkout 读不到，容易误判。
- **提交纪律**（docs/conventions.md §7.3）：提交消息避免 `~` `#` em-dash（扫描器拒）；多语句用多个 `-m`；日志落盘用工具直写，禁 `| Out-File` 管道（GBK 代码页会把中文写成混合编码）。
- **删除边按文件名前缀 `demo-` 识别**（§2.4）。后续子票的文件沿用平铺：`js/demo-ratio-…`、`js/demo-size-…`、`js/demo-lod-…`。**别开子目录**——本票的 Z2、Z5、玩家六绑定守门的扩展面都按 `js/demo-*.js` 这一层匹配写：进了子目录，Z2 与 Z5 扫不到（守门落空），Z3 会把子目录里的文件当成主线（误报）。

---

## 附录 A　探针的可复现说明

- **位置与口径**：`C:\Users\user\AppData\Local\Temp\opencode\wt2-arch-probe.js`，仓外、不入库。读数是开发机 Node v24 的**行为口径**实跑，不是性能口径。全部读数见 §1.7。
- **基线**：取证时集成分支 `fba57ed`；T-W1c 取 `5d3caaa`（config.js / sync.js 自 `4b99f11` 起未再变，§1.6）。续写时集成 tip 已到 `7c39756`，相对 `fba57ed` 只动了票面一件（实查 `git diff --stat`），js / css / index.html / server.js 零变化——§1 的读数仍对得上当前基线。
- **装法**：按 index.html 的 `<script src>` 顺序在共享 vm 里逐件执行（`lib/` 除外，THREE 用桩）；sandbox 另给 `location.search`、录制型 `fetch`（`/id` 回测试设备 id）、内存 localStorage、录制型 `createElement('script')`。换入 T-W1c 的 config.js 与 sync.js 时只读已提交内容——两个 worktree 都不 checkout、不建图谱。
- **复跑要点**（探针自身出过的三处错，§1.7 末）：`createElement` 只对 `script` 返回记录对象，其余标签回落全放行桩；同一个 script 元素别记两次；心跳定时器要桩掉。另有一处建模不严（不改结论）：动作条普通键按「贴容器右缘」取矩形、主动作键纵向按 `top: 118` 起算——按 §5.2 修正后的容器矩形（x 918..1006、y 118..H − 180）复算，三行与其零相交的结论不变。
- **第二批续写时的增量实查（2026-11-25，全部只读）**：docs/adr/ 目录清单（集成分支、tw1c 分支、主 checkout 三处）；票面 `fba57ed..7c39756` 的 diff（T-W2 实现注与验收项括注，§9 引的是原文）；票面 T-W2a 节全文；U9 定稿里表 CV、P1–P3、第 4 行尺寸、档三体量与重做规则、键盘与焦点各处的上下文窗口；docs/conventions.md §7 全节。
- **探针与测试的关系**：探针证的是「设计成立」，§6 的测试证的是「施工做对了」。探针的装法是 `test/helpers/demo-boot.js` 的原型，但探针本身不进仓库。

## 附录 B　符号索引

| 符号 | 定义处 | 谁读 / 谁写 | 详见 |
|---|---|---|---|
| `WT_DEMO` | js/config.js | 读：js/sync.js 的判定行、js/main.js 文件尾的装载器 | §2.3、§3.9 |
| `WT_DEMO_SRC` | js/config.js | 读：js/main.js 文件尾（按逗号拆成装载清单）。主线里唯一合法的 demo 路径字面量（三个路径在同一行） | §2.3、§6.2 |
| `WT_DEV_SYNC` / `WT_DEV_STORE` | js/sync.js（T-W1c 立） | 读：`demoBoot` 的响亮失败核、隔离钉测。本票只给前者加一个析取项 | §4 |
| `bootOverride` | js/main.js（`let`） | 写：`js/demo-host.js` 顶层，一次 | §2.3 |
| `initDone` | js/main.js（`let`） | 写：只有 `init()` 自己（开头置 `true`） | §2.3 |
| `dprAdaptFrozen` | js/main.js（`let`） | 写：`DemoHost.setRound` | §5.4 |
| `wtDemo` `wtItem` `wtRound` `wtRatio` `wtLod` `wtPose` `wtState` `wtSelftest` | 入口参数 | 读：`DemoUrl`；写：`DemoUrl.with`。`wtSelftest` 是临时的，W2-07 删 | §3.6、§3.8 |
| `DemoTiers`（`mk` / `register` / `plan` …） | js/demo-host-core.js | 用：`js/demo-host.js` | §3.2–§3.5 |
| `DemoUrl` | js/demo-host-core.js | 用：`js/demo-host.js` | §3.6 |
| `DEMO_SLOTS` | js/demo-host-core.js | 用：chrome 渲染 | §5.1 |
| `DEMO_RECORD_COLUMNS` `DEMO_PERF_COLUMNS` `DEMO_DECISION_COLUMNS` `demoToCsvRow` | js/demo-record-registry.js | 用：面板的 CSV 模板导出；T-W2d 消费列头 | §5.5 |
| `DemoHost` | js/demo-host.js | 用：子项（`mountItem` / `requestTier`） | §3.1 |
| `DemoMode` | js/demo-host.js | 用：main.js 经 `MODES.cur` 调它的模式钩子 | §2.5 |
| `demoBoot` | js/demo-host.js | 赋给 `bootOverride`；`init()` 里被调 | §2.5 |
| `#demoChrome` `#demoCaption` `#demoStatus` `#demoPanel` `.demo-*` | 运行期 DOM ＋ css/demo-host.css | — | §3.9、§5 |
