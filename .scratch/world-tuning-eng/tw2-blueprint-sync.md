# 蓝本同步清单（T-W2 architect → engineer-manager，2026-11-25）

对象：`.scratch/world-tuning-eng/arch-tw2-demo-host.md`（集成分支 `afa2c66` 版，1068 行）。
实现原文取自 tw2 分支（读到时 tip `c537040`；W2-02 提交 `cb32e5f`）与 `tw2-acceptance.md` 的「W2-02 对账」节。
行号是 `afa2c66` 版的行号，仅供定位；替换请按「原句」精确匹配。

## 一、逐处裁决

| # | 偏离 / 裁定 | 裁决 | 依据（文件 + 锚） |
|---|---|---|---|
| 1 | `WT_DEMO_SRC` 清单化、按清单序注入、`initDone` 重入守卫 | **接受**——这是蓝本的设计缺陷被施工纠正 | `js/demo-host.js` 顶层第一句就是 `const demoTiersRegistry = DemoTiers.mk();`，在入口脚本的装载期消费 `js/demo-host-core.js` 的全局名。经典脚本共享词法环境，装载序即依赖序；纯核心与记录表又不能进 index.html（红线）。蓝本 §2.3 原稿只注入入口一个脚本，真跑会 ReferenceError。探针 E2 段没暴露，是因为它的宿主是个不消费核心名的桩 |
| 2 | 响亮失败「报红 ＋ 退回正常启动」 | **接受**，附一条遗留提醒（不阻塞，建议 W2-03 顺手修） | 退回后与无参数启动逐字相同，比留一个没有模式的空页安全。实现：`demoBoot` 里 `WT_DEV_SYNC !== true` 时挂 `#demoBlocked`，再 `switchMode('arena')` ＋ `showPage('main')`。**遗留**：这个分支在注入样式表之前就 `return`，而 `#demoBlocked` 的样式规则住在 `css/demo-host.css`——正常启动后主菜单遮罩（`#overlay`，z 20）盖在最上，这条无样式的提示多半看不见（推断，未实机；vm 测试只断言节点存在） |
| 3 | `test/helpers/fake-dom.js` 的 `mkEl` 补 `childNodes` 只读访问器 | **接受** | docs/conventions.md §7.2「面收敛一处改处处改」。与 `children` 同源同视图（本仓节点全是元素节点）；`js/button-icons.js` 的既有遍历消费 `childNodes` |
| 4a | 即时型当前档的会话内覆盖面（`demoInstantTier`） | **接受** | 即时型不重载、不改 URL，蓝本没说清「切换后当前档从哪读」。实现把判档与渲染统一到一个参数面（`demoEffectiveParams`：入口参数叠会话内覆盖），`plan` 吃到的也是它，所以 `from` 与失败回滚的 `from` 都是真实档；之后若有重载型切换，这份覆盖随参数写进 URL |
| 4b | 判档缺省回落基线（G10） | **接受** | 与蓝本 §3.5 重载型时序第 2 步「其它已接入槽按 `fixedTiers` 或各自基线归一」同一语义；主变量槽 URL 无值时也停基线 |
| 4c | 装具补 canvas 桩（`getContext` / `toDataURL`）与 `document.querySelector(All)` 空结果面 | **接受** | 全链既有代码的消费面（`js/world.js` 的天体纹理、button-icons 的初始化路径）；只在 `test/helpers/demo-boot.js` 里 |
| 4d | Z 系 css 扫描面收窄为「既有 css」 | **接受** | 与蓝本 Z4「既有 css」原意一致。实现口径 = `css/` 下文件名不以 `demo-` 开头的全部文件；demo 家族样式只住 `css/demo-*.css`，由宿主启动注入 |
| 4e | Z4 对 `demo-ok` 精确豁免并以哨兵钉死 | **接受** | `css/focus.css` 的 flanker 类名 `.f-flanker-row.demo-ok`（「演示通过」语义）先于本票存在，蓝本取证时漏收。`test/demo-entry.test.js` 的 `CSS_CLASS_EXEMPT = ['demo-ok']`，哨兵断言它有且只有这一项 |

`initDone` **入 §3.9 冻结表**：它是主线侧新增的顶层 `let`，按「§3.9 冻结表之外的主线侧全局名不新增」的今后约束，必须入表；同时进 §2.4 删除边、§5.3、附录 B。

## 二、替换清单（逐处：位置 / 原句 / 新句）

### R0 文首「修订记录」追加一条

位置：现有修订记录段（L16）之后，新增一个 blockquote 段。

```text
> **修订记录（2026-11-25 第二批，经理按 architect 的同步清单代改；起因 = T-W2 主在 W2-00 … W2-02 施工中落的偏离，CP-1 已接受）**：① **装载清单化**——`WT_DEMO_SRC` 由单一路径改为逗号分隔清单 `'js/demo-host-core.js,js/demo-record-registry.js,js/demo-host.js'`，`js/main.js` 文件尾的装载器改为按清单序注入（每个 `async = false`，`onload` 只挂末项，每个 `onerror` 都退回 `init()`），并新增 `initDone` 重入守卫。这是蓝本的一处**设计缺陷**被施工纠正：入口脚本顶层就消费纯核心的全局名（`DemoTiers.mk()`），经典脚本装载序即依赖序，而纯核心与记录表不在 index.html（红线）；原稿只注入入口一个脚本，真跑会 ReferenceError。探针 E2 段没暴露，是因为它的宿主是个不消费核心名的桩。② **响亮失败语义补全**：判定面异常时「报红 ＋ 退回正常启动」——原稿只写「拒绝进入」，不退回会落一个没有模式的空页。③ 装具补面：`test/helpers/fake-dom.js` 的 `mkEl` 新增 `childNodes` 只读访问器；带参引导装具补 canvas 桩与 `querySelector(All)` 空结果面。④ 接缝内裁定入文：即时型当前档的会话内覆盖面、判档缺省回落基线、Z 系 css 扫描面收窄为「既有 css」、Z4 对 css/focus.css 既有类名 `demo-ok` 的精确豁免与哨兵。⑤ **蓝本卡表补漏**：书签「当前站高亮」的样式规则（`.demo-bm-cur`，U9 §7.5 G3）原先没有任何卡认领——W2-04 落了类切换（`9ea99ff`），样式规则没有卡做；经理 2026-11-25 裁定 T-W2 补一张小卡（W2-05 之后、W2-06 之前），卡表增补 W2-05b 一行，并同步 W2-04 / W2-06 / W2-07 三行、§5.1 的 G3 行与 CP-2（编号是工作号，以 T-W2 主所定为准）。据此代改：§0.1、§1.7、§2.1、§2.3–§2.5、§2.8、§3.1、§3.2、§3.5、§3.9、§4.2、§5.3、§5.7、§6.2–§6.5、§7、§11.1、§11.2、§11.4、附录 B。实现原文取自 tw2 分支（读到时 tip `c537040`）。
```

### R1 §0.1 第 1 行（L26，片段替换）

原句片段：
```text
`js/config.js` 加两个常量、`js/main.js` 加一个替代启动钩子与一个装载器；
```
新句片段：
```text
`js/config.js` 加两个常量（`WT_DEMO_SRC` 是逗号分隔的装载清单）、`js/main.js` 加一个替代启动钩子、一个重入守卫与一个按清单序注入的装载器；
```

### R2 §1.7 E2 行（L152，整行）

原句：
```text
| E2 | 启动缝原型，`WT_DEMO_SRC = 'js/demo-host.js'` | 装载完成前 `MODES.cur` 仍是 null（竞技场没建）；恰注入一个 script；onload 后 `init` 被调且走了 `bootOverride`；预算账本照建 |
```
新句：
```text
| E2 | 启动缝原型，`WT_DEMO_SRC = 'js/demo-host.js'`（宿主是不消费纯核心名的桩） | 装载完成前 `MODES.cur` 仍是 null（竞技场没建）；恰注入一个 script；onload 后 `init` 被调且走了 `bootOverride`；预算账本照建。施工时清单扩为三项、装载器改为按清单序注入（修订记录第二批 ①）；本行读数仍是单脚本原型的 |
```

### R3 §2.1 手法 B 行（L167，片段替换）

原句片段：
```text
先异步装载宿主入口脚本
```
新句片段：
```text
先按清单序异步装载宿主脚本（纯核心 → 记录表清单 → 入口）
```

### R4 §2.3 config.js 代码块（L184–L197，整块）

原块：
```js
/* ---------- demo 宿主入口 (T-W2, 开发专属; 票面 T-W2 要求 2) ----------
   ?wtDemo=1 才进原型 demo 宿主; 无参数 = false, 路径零变化。读法同 DEV / WT_SIZE。
   WT_DEMO_SRC 非空时 main.js 先异步装载宿主入口脚本再启动; demo 专属文件不在 index.html。
   WT_DEMO 同时是 js/sync.js 隔离判定 (WT_DEV_SYNC) 的一个析取项——必须先于它求值。 */
const WT_DEMO = (()=>{
  try {
    return /(?:^|[?&])wtDemo=1(?:[&#]|$)/.test((typeof location !== 'undefined' && location.search) || '');
  } catch (e) {
    return false;
  }
})();
const WT_DEMO_SRC = WT_DEMO ? 'js/demo-host.js' : '';
```
新块（照实现原文）：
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

### R5 §2.3 main.js 小节（L205 与 L207–L228，整块）

原句（L205）：
```text
**js/main.js**——四处。
```
新句：
```text
**js/main.js**——五处：两个顶层 `let`、`init()` 开头的重入守卫两行、`init()` 里那两行启动语句进 `else`、文件尾换成按清单序注入的装载器。下面按落位依次给出（照实现原文）。
```

原块（L207–L228）：
```js
/* 「启动」小节 */
let bootOverride = null; /* 替代启动钩子(开发专属入口用): 非空时 init() 不进竞技场背景与主菜单, 交它接管; 缺省 null = 路径与从前逐字相同 */

function init() {
  /* …其余不动… */
  if (bootOverride) bootOverride(); else { switchMode('arena'); showPage('main'); } /* 缺省: 后台加载竞技场作为主菜单背景 */
  /* …其余不动… */
}

/* 文件尾: 原来的 init(); 换成下面这段 */
if (WT_DEMO_SRC) {
  const s = document.createElement('script');
  s.src = WT_DEMO_SRC;
  s.async = false;
  s.onload = () => init();
  s.onerror = () => init(); /* 宿主入口装载失败 → 退回正常启动, 游戏照常可玩 */
  document.head.appendChild(s);
} else {
  init();
}
```
新块：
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

### R6 §2.3 等价性段（L230，整段）

原句：
```text
无参数路径的等价性：`WT_DEMO_SRC` 是空串，所以同步 `init()`；`bootOverride` 是 null，所以进竞技场与主菜单——那两行语句原样待在 `else` 分支里。这份改法在 vm 里跑过（§1.7 的 E 段）。
```
新句：
```text
无参数路径的等价性：`WT_DEMO_SRC` 是空串，所以同步 `init()`；`bootOverride` 是 null，所以进竞技场与主菜单——那两行语句原样待在 `else` 分支里；`initDone` 守卫零影响（`init()` 本就只调一次，CP-1 时经理独立核过）。单脚本原型在 vm 里跑过（§1.7 的 E 段），清单化后的形态由 `test/demo-host.test.js` 的 T1、T2 覆盖。带参数路径上，清单里**每个**脚本的 `onerror` 都退回 `init()`、末项的 `onload` 也调 `init()`，守卫保证只启动一次。**清单序即依赖序**：往清单里加文件只能加在入口之前；入口必须保持末项（装载器只给末项挂 `onload`）。
```

### R7 §2.4 删除边（L246，片段替换）

原句片段：
```text
`bootOverride` / 装载器 / `dprAdaptFrozen`）
```
新句片段：
```text
`bootOverride` / `initDone` / 装载器 / `dprAdaptFrozen`）
```

### R8 §2.5 时序表（L252–L255，四行整行替换；表后新增一行说明）

第 1 步，原句：
```text
| 1 | index.html 的 defer 脚本依序执行。`js/config.js` 读到 `wtDemo=1`，得 `WT_DEMO = true`、`WT_DEMO_SRC = 'js/demo-host.js'`；`js/sync.js` 判 `WT_DEV_SYNC = true`，此后所有存档槽都落在内存表 | `WT_DEMO` · `WT_DEV_SYNC` |
```
新句：
```text
| 1 | index.html 的 defer 脚本依序执行。`js/config.js` 读到 `wtDemo=1`，得 `WT_DEMO = true`、`WT_DEMO_SRC` = 三项装载清单（纯核心 → 记录表清单 → 入口）；`js/sync.js` 判 `WT_DEV_SYNC = true`，此后所有存档槽都落在内存表 | `WT_DEMO` · `WT_DEV_SYNC` |
```

第 2 步，原句：
```text
| 2 | `js/main.js` 的顶层接线照常（输入路由、pagehide 兜底、指针锁回调、错误条、心跳）；文件尾不直接 `init()`，注入宿主入口脚本。加载屏继续显示 | main.js 文件尾的装载器 |
```
新句：
```text
| 2 | `js/main.js` 的顶层接线照常（输入路由、pagehide 兜底、指针锁回调、错误条、心跳）；文件尾不直接 `init()`，按清单序注入三个宿主脚本（每个 `async = false`，`onload` 只挂末项，每个都挂 `onerror`）。加载屏继续显示 | main.js 文件尾的装载器 |
```

第 3 步，原句：
```text
| 3 | `js/demo-host.js` 装载并执行：顶层只做定义，外加一句 `bootOverride = demoBoot` | `demo-host.js` 顶层 |
```
新句：
```text
| 3 | `js/demo-host-core.js`、`js/demo-record-registry.js`、`js/demo-host.js` 依序装载并执行：前两件只做定义；入口顶层建登记簿单例（`DemoTiers.mk()`，所以核心必须先到）、其余只做定义，外加一句 `bootOverride = demoBoot` | 清单序 · `demo-host.js` 顶层 |
```

第 4 步，原句：
```text
| 4 | onload → `init()`：加载屏退场、PerfKit、`buildMenu()`、预算账本（走内存）→ `bootOverride()` 即 `demoBoot`：注入 `css/demo-host.css` 与子项装载清单 → 建 chrome DOM → `MODES.cur = DemoMode` → `DemoMode.init()`（`applyChrome`、`Input.setActions([])`、进空壳场）→ `AudioMixer.setMood('none')` | `demoBoot` |
```
新句：
```text
| 4 | 末项 onload → `init()`（先过 `initDone` 守卫）：加载屏退场、PerfKit、`buildMenu()`、预算账本（走内存）→ `bootOverride()` 即 `demoBoot`：先核 `WT_DEV_SYNC`（异常则挂一条提示并退回正常启动，见 §4.2）→ 注入 `css/demo-host.css` → 建 chrome DOM → `MODES.cur = DemoMode` → `DemoMode.init()`（`applyChrome`、`Input.setActions([])`、进空壳场）→ `AudioMixer.setMood('none')` → 按需注入子项脚本 | `demoBoot` |
```

表后新增一行（插在第 4 步与第 5 步之间，编号顺延）：
```text
| 4′ | 任一清单脚本的 `onerror` → `init()` → 正常启动（此时 `bootOverride` 没就位）；`initDone` 保证与末项 `onload` 不重复启动 | `initDone` |
```

### R9 §2.8 第一条（L284，整条）

原句：
```text
- `css/demo-host.css` 由 `demoBoot` 往 `document.head` 注入一个 `<link>`。index.html 不引用它，既有 css 也不含任何 `demo-` 类名——两条都由守门测试钉住（§6.4）。
```
新句：
```text
- `css/demo-host.css` 由 `demoBoot` 往 `document.head` 注入一个 `<link>`。index.html 不引用它，既有 css 也不含任何 `demo-` 类名——例外只有 css/focus.css 里先于本票存在的 flanker 类名 `demo-ok`（精确豁免，见 §6.2 的 Z4）。两条都由守门测试钉住（§6.5）。
```
（顺手修一个旧指针：CSS 守门在 §6.5，不在 §6.4。）

### R10 §3.1 末段（L307，片段替换）

原句片段：
```text
`js/main.js` 的 `bootOverride` 与 `dprAdaptFrozen`。
```
新句片段：
```text
`js/main.js` 的 `bootOverride`、`initDone` 与 `dprAdaptFrozen`。
```

### R11 §3.2 `readTier` 行（L317，整行）

原句：
```text
  readTier(): tierId | null,               // 可选。装载期如何得知当前档；缺省 = 读该槽的入口参数。null = 不在清单
```
新句：
```text
  readTier(): tierId | null,               // 可选。当前档的另一个真源（子项自带档位状态时才给）；缺省 = 读该槽的入口参数，叠上宿主会话内的即时型覆盖（§3.5）。null = 不在清单
```

### R12 §3.5 即时型段（L360，整段）

原句：
```text
**即时型**：不重载，视口整体换成目标档，相机位姿与人物站位不变。宿主负责的事只有三件——切换期间仿真冻结、超过 1 秒才出「切换中…」、失败回滚。
```
新句：
```text
**即时型**：不重载，视口整体换成目标档，相机位姿与人物站位不变。宿主负责的事只有三件——切换期间仿真冻结、超过 1 秒才出「切换中…」、失败回滚。即时型不改 URL，所以切换后的当前档由宿主在**会话内**跟踪（槽 → 档的覆盖面）；判档与渲染统一走「入口参数叠会话内覆盖」这一个参数面，`plan` 吃到的也是它。之后若发生重载型切换，这份覆盖随参数一并写进 URL。URL 没给值的已接入槽停在基线档（G10）——渲染与 `requestTier` 同一语义，保证即时型的 `from` 与失败回滚的 `from` 都是真实档而不是空串。
```

### R13 §3.9 冻结表（L426 整行替换；L428 之后新增一行）

原句（L426）：
```text
| `WT_DEMO_SRC` | js/config.js | 宿主入口脚本路径：`WT_DEMO ? 'js/demo-host.js' : ''` |
```
新句：
```text
| `WT_DEMO_SRC` | js/config.js | 宿主脚本装载清单（逗号分隔，序 = 依赖序，末项 = 入口）：`WT_DEMO ? 'js/demo-host-core.js,js/demo-record-registry.js,js/demo-host.js' : ''`。清单语义仍收在单一常量内（参数读取单一出口不变） |
```

新增行（插在 `bootOverride` 行之后）：
```text
| `initDone` | js/main.js | `init()` 的重入守卫。`let`，缺省 `false`；清单里每个脚本的 `onerror` 都退回 `init()`、末项 `onload` 也调 `init()`，守卫保证只启动一次。无参数路径零影响 |
```

### R14 §4.2 响亮失败段（L471，整段）

原句：
```text
宿主侧另有一道「响亮失败」：`demoBoot` 开头核 `WT_DEV_SYNC === true`，不成立就**拒绝进入**——状态行报红、不建 chrome、不进任何子项。它挡不住装载期已经发出的 `/id`（`SyncDB.init()` 在 `js/sync.js` 装载期就跑，宿主脚本到的时候早发完了），所以它不是防线，只是让「判定行被人改坏」在第一屏就可见。真正的防线是 §4.6 的两会话钉测。
```
新句：
```text
宿主侧另有一道「响亮失败」：`demoBoot` 开头核 `WT_DEV_SYNC === true`，不成立就**拒绝进入并退回正常启动**——页面挂一条提示 `#demoBlocked`、不建 chrome、不进任何子项，然后走 `switchMode('arena')` ＋ `showPage('main')`，与无参数启动相同（不退回会落一个没有模式的空页）。它挡不住装载期已经发出的 `/id`（`SyncDB.init()` 在 `js/sync.js` 装载期就跑，宿主脚本到的时候早发完了），所以它不是防线，只是给「判定行被人改坏」留一条痕迹。真正的防线是 §4.6 的两会话钉测。**遗留一处（建议 W2-03 顺手修）**：失败分支在注入样式表之前就返回，而 `#demoBlocked` 的样式规则住在 `css/demo-host.css`——正常启动后主菜单遮罩盖在最上，这条提示在真机上多半看不见（推断，未实机；vm 测试只断言节点存在）。修法二选一：把样式表注入提到判定核之前，或给提示条写内联样式；并补一条断言。
```

### R15 §5.3 动既有模块清单（L619、L621 整行替换；L623 之后新增一行）

原句（L619）：
```text
| `js/config.js` | 新增 `WT_DEMO`、`WT_DEMO_SRC` | W2-02 | 入口旗标的单一出口（`DEV` 先例）；`js/sync.js` 在装载期就要读它 | 求值为 `false` 与空串，无副作用 |
```
新句：
```text
| `js/config.js` | 新增 `WT_DEMO`、`WT_DEMO_SRC`（后者是逗号分隔的装载清单） | W2-02 | 入口旗标的单一出口（`DEV` 先例）；`js/sync.js` 在装载期就要读它 | 求值为 `false` 与空串，无副作用 |
```

原句（L621）：
```text
| `js/main.js` | 新增 `bootOverride`；`init()` 里的两行启动语句进 `else` 分支；文件尾换成装载器 | W2-02 | 唯一能在自己调 `init()` 之前插入异步装载的位置（§2.1） | 同步 `init()`，那两行原样执行 |
```
新句：
```text
| `js/main.js` | 新增 `bootOverride` 与 `initDone`；`init()` 开头两行重入守卫、里面的两行启动语句进 `else` 分支；文件尾换成按清单序注入的装载器 | W2-02 | 唯一能在自己调 `init()` 之前插入异步装载的位置（§2.1）；清单里每个脚本失败都要退回 `init()`，所以要有重入守卫 | 同步 `init()`，那两行原样执行；守卫零影响 |
```

新增行（插在 `test/conventions.test.js` 行之后）：
```text
| `test/helpers/fake-dom.js` | `mkEl` 新增 `childNodes` 只读访问器（与 `children` 同源同视图） | W2-02 | 装具缺面按 MDN 补（docs/conventions.md §7.2、§7.5）；`js/button-icons.js` 的既有遍历消费 `childNodes`。面收敛在单一来源，不在测试里另造 | 不是运行时文件；无参数路径无关 |
```

### R16 §5.7 R3 行（风险面扩大，整行替换；若经理认为不必可跳过）

原句：
```text
| R3 | 样式表与子项脚本是运行期注入的：到达前的无样式空档；Safari 对动态 `<script async=false>` 是否保序 | 推断 | W2-02 | 无 | iPad 实机看进入的瞬间有没有无样式的档位条闪现 |
```
新句：
```text
| R3 | 样式表与宿主的三个脚本、子项脚本都是运行期注入的：到达前的无样式空档；旧 Safari 对动态 `<script async=false>` 是否保序——清单化之后，宿主自身的「纯核心先于入口」也押在这条上 | 推断 | W2-02 | 无（vm 里是按清单序手动执行，证不了保序） | iPad 实机看宿主能否正常进入、进入的瞬间有没有无样式的档位条闪现 |
```

### R17 §6.2 Z4 行（L716，整行）

原句：
```text
| Z4 | CSS 隔离 | index.html 零引用 `css/demo-host.css`；既有 css（`css/style.css`、`css/touch.css`）零 `demo-` 类名、零 `#demo` id | 合成一条含 `.demo-row` 的 css 必红 |
```
新句：
```text
| Z4 | CSS 隔离 | index.html 零引用 `css/demo-host.css`；**既有 css**（`css/` 下文件名不以 `demo-` 开头的全部文件——demo 家族样式只住 `css/demo-*.css`，由宿主启动注入）零 `demo-` 类名、零 `#demo` id。**精确豁免一个名**：css/focus.css 的 flanker 类名 `demo-ok`（「演示通过」语义，先于本票存在，与本票无关） | 合成一条含 `.demo-row` 的 css 必红；豁免名单内的 `demo-ok` 不红；**哨兵**钉死豁免表有且只有 `demo-ok`（表被清空会误伤既有代码，被扩滥会放走 demo 类名） |
```

### R18 §6.3 T1、T2 行（L725、L726，片段替换）

T1 原句片段：
```text
注入恰一个 `<script>`、`src = js/demo-host.js`、`async = false`；此刻 `MODES.cur` 是 null（竞技场没建）。
```
T1 新句片段：
```text
注入恰三个 `<script>`，`src` 序 = 清单序（纯核心 → 记录表清单 → 入口），每个 `async = false`，`onload` 只挂末项、每个都挂 `onerror`；此刻 `MODES.cur` 是 null（竞技场没建）。
```
T1 原句片段（行尾）：
```text
**真断言红**：注入数 0 ≠ 1 |
```
T1 新句片段（行尾）：
```text
**真断言红**：注入数 0 ≠ 3 |
```

T2 原句片段：
```text
装具代浏览器执行 `js/demo-host.js` 后 `typeof bootOverride === 'function'`；
```
T2 新句片段：
```text
装具代浏览器按清单序执行三个脚本后 `typeof bootOverride === 'function'`；
```
T2 原句片段（行中）：
```text
另起一个上下文触发 `onerror` → `init()` 被调、`MODES.cur.id === 'arena'`（退回正常启动）
```
T2 新句片段：
```text
另起一个上下文触发任一清单项的 `onerror` → `init()` 被调且只跑一次（`initDone`）、`MODES.cur.id === 'arena'`（退回正常启动）；判定面异常（如删掉判定行的析取项）→ `#demoBlocked` 出现、`switchMode('arena')` 被调、`MODES.cur.id === 'arena'`、零 chrome（响亮失败退回，§4.2）
```

### R19 §6.4 装具（L743 片段；表内新增一行；L757 整条）

原句片段（L743）：
```text
带参引导要多给四样，每一样都是实踩过的坑：
```
新句片段：
```text
带参引导要多给几样，每一样都是实踩过的坑：
```

表内新增一行（接在「`setInterval` 等定时器桩成空转」那行之后）：
```text
| canvas 桩（`getContext` / `toDataURL`）与 `document.querySelector(All)` 的空结果面 | `js/world.js` 的天体纹理走 `canvas.getContext('2d')`、世界纹理打包要读回数据；button-icons 等模块在初始化路径消费 `querySelector(All)`——都是全链既有代码的消费面 |
```

原句（L757）：
```text
- 「脚本什么时候到」由测试显式推进：装到 `js/main.js` → 看注入记录 → 执行 `js/demo-host.js` → 触发 `onload`。浏览器里的异步到达在 vm 里是一句调用。
```
新句：
```text
- 「脚本什么时候到」由测试显式推进：装到 `js/main.js` → 看注入记录（恰三条，序 = 清单序）→ 依序执行三个脚本 → 触发末项的 `onload`。浏览器里的异步到达与保序在 vm 里是几句调用，证不了保序（§5.7 的 R3）。
```

### R20 §6.5 第二条（L762，整条）

原句：
```text
- index.html 零引用、既有 css 零 `demo-` 类名——§6.2 的 Z3、Z4。
```
新句：
```text
- index.html 零引用、既有 css 零 `demo-` 类名（精确豁免 `demo-ok`）——§6.2 的 Z3、Z4。
```

### R21 §7 W2-02 行（L799，片段替换）

原句片段：
```text
`js/main.js`（`bootOverride` ＋ 装载器）
```
新句片段：
```text
`js/main.js`（`bootOverride` ＋ `initDone` ＋ 按清单序注入的装载器）
```

### R22 §11.1 入口缝（L983 整条替换；其后新增两条）

原句：
```text
- **`js/main.js` 三处别写错位**：`bootOverride` 是顶层 `let`（会被 `js/demo-host.js` 写）；`init()` 里只动那两行、进 `else`；文件尾装载器的 **`onerror` 必须退回 `init()`**——漏了就是宿主脚本 404 时页面停在加载屏，连正常游戏也进不去。
```
新句：
```text
- **`js/main.js` 别写错位**：`bootOverride` 与 `initDone` 都是顶层 `let`（前者会被 `js/demo-host.js` 写）；`init()` 开头是重入守卫两行，里面只动那两行、进 `else`；文件尾装载器**按清单序注入、`onload` 只挂末项、每个 `onerror` 都退回 `init()`**——漏了 `onerror` 就是宿主脚本 404 时页面停在加载屏，连正常游戏也进不去。
```
新增两条（接在其后）：
```text
- **清单序即依赖序**：`WT_DEMO_SRC` 里入口必须保持末项（装载器只给末项挂 `onload`）。新增宿主文件只能插在入口之前，而且它不能依赖排在后面的文件。
- **清单中段失败是个静默边角**：纯核心或记录表清单 404 而入口装到了，宿主照常进入——记录表缺席要到 W2-05 的 CSV 导出才暴露。W2-05 施工时在导出处核 `typeof DEMO_RECORD_COLUMNS !== 'undefined'`，缺席就让面板里的导出按钮不可点，别让它抛 ReferenceError。
```

### R23 §11.2（L994，片段替换）

原句片段：
```text
只是让「判定行被改坏」在第一屏就可见（响亮失败）。
```
新句片段：
```text
只是给「判定行被改坏」留一条痕迹并退回正常启动（响亮失败，§4.2）——提示条目前多半不可见，见 §4.2 的遗留一处。
```

### R24 §11.4 测试纪律（新增一条，接在「别去改 test/boot.test.js 的 sandbox」那条之后）

```text
- **既有 css 里有一个先于本票的 `demo-` 类名**：css/focus.css 的 flanker `demo-ok`。Z4 对它精确豁免并以哨兵钉死——别把豁免表当垃圾桶，demo 自己的类名也别再起 `demo-ok`。改 `CSS_CLASS_EXEMPT` 要连哨兵断言一起改。
```

### R25 附录 B（L1056 整行替换；L1058 之后新增一行）

原句（L1056）：
```text
| `WT_DEMO_SRC` | js/config.js | 读：js/main.js 文件尾。主线里唯一合法的 demo 路径字面量 | §2.3、§6.2 |
```
新句：
```text
| `WT_DEMO_SRC` | js/config.js | 读：js/main.js 文件尾（按逗号拆成装载清单）。主线里唯一合法的 demo 路径字面量（三个路径在同一行） | §2.3、§6.2 |
```
新增行（接在 `bootOverride` 行之后）：
```text
| `initDone` | js/main.js（`let`） | 写：只有 `init()` 自己（开头置 `true`） | §2.3 |
```

## 三、arch-tw1-tw1c.md（T-W1 / T-W1c 线）三处事实勘误

**核实结果**：经理说的属实。仓外探针借 `test/helpers/sized-world.js` 的 vm 装具在集成分支 `afa2c66` 的源码上实跑 160²（无参数路径）：

| 读数 | 值 |
|---|---|
| `ADV_TREES`（上限，js/adventure-core.js） | 56 |
| `advTreeSpots().length` | **38** |
| 取上限之前的候选数 | **38**（候选池不足上限，不是放置失败） |
| 未被 `advTreeBlocked` 挡住的格数 | 7735 |

`advTreeBlocked` 的注释仍写着「首跑观测 56 棵有 33 棵落带内」——那是加边界带排除之前的观测，不是现网读数。口径：开发机 Node v24 行为口径实跑，不是性能口径。「约 1.9 万合格格」我**没有复核**（它说的是新区的合格格，不是 160² 的）。

**A-1（L640，片段替换）**

原句片段：
```text
**结果 = 160² 的 56 棵逐棵平移 o。**
```
新句片段：
```text
**结果 = 160² 的 38 棵逐棵平移 o**（`ADV_TREES` 的上限是 56；现网 160² 的候选池只有 38 个，不足上限，不是放置失败——2026-11-25 实跑 `advTreeSpots().length` = 38、取上限前的候选数 = 38）。
```

**A-2（L665，整行）**

原句：
```text
  tree:   {near: 0.003, far: 0.0008}, // 新区橡树落位概率(每格; 样例值 ≈ 现网 56 棵 / 约 1.9 万合格格)
```
新句：
```text
  tree:   {near: 0.003, far: 0.0008}, // 新区橡树落位概率(每格; 样例值——原按上限 56 棵折算; 现网 160² 实有 38 棵、合格格 7735(2026-11-25 实跑), 按「38 棵 / 约 1.9 万新区合格格」折算是 0.002: 取 0.003 还是 0.002 不在这处勘误内, 由 T-W1c 主确认)
```

**A-3（L644，片段替换，可选）**

原句片段：
```text
只把散列换成内容坐标，前 56 名照样换人。
```
新句片段：
```text
只把散列换成内容坐标，取前 `ADV_TREES`（56）名照样换人——现网核区实有 38 棵，上限下还有 18 个空名额，新候选一补进来就会换人。
```

## 四、续令增补（2026-11-25）：蓝本 §7 卡表补漏——书签「当前站高亮」的样式规则

背景：W2-04（`9ea99ff`）落了书签条的 DOM 与点击行为（点书签把 `.demo-bm-cur` 迁到它身上），但 `.demo-bm-cur` 的样式规则没有任何卡认领；`css/demo-host.css` 里现在只有档位条的 `.demo-seg-cur`（tw2 @ `86b1cb4` 实读）。W2-04 的验收对账（`3287b20`）把它报成票内缺口。经理 2026-11-25 裁定：T-W2 补一张小卡，排在 W2-05 之后、W2-06 之前，编号由 T-W2 主定。下面按工作号 **W2-05b** 写；T-W2 主若定了别的编号，把本节里的 `W2-05b` 整体替换即可。

蓝本工作文件仍是 `afa2c66` 版（全文 `initDone` 出现 0 次，R0–R25 尚未代改），下面的行号与原句都按它核过。五个原句片段各应只命中一次，脚本代改时请断言命中数恰为 1。

### R26 §7 卡表插入一整行（W2-05 之后、W2-06 之前）

插入位置：以 `| **W2-05 两轮制与量测面** |` 开头的那一行（L802）之后、W2-06 行之前。插入整行：

```text
| **W2-05b 书签当前站高亮的样式（补漏）** | 补 `.demo-bm-cur` 的样式规则。W2-04 落了类切换（点书签把 `.demo-bm-cur` 迁到它身上），但「当前站高亮」的样式原先没有任何卡认领——`css/demo-host.css` 里只有档位条的 `.demo-seg-cur`，书签换了类看不出变化。U9 §7.5 G3「横排、当前站高亮」是 T-W2a 八枚书签可读的前提。编号是工作号，以 T-W2 主所定为准 | `css/demo-host.css` · `test/demo-host-chrome.test.js` 扩一条 | 红 → 绿（先断言 `.demo-bm-cur` 规则存在、取值与档位条选中段同一值族；解析器解析不出即 `assert.fail(AssertionError)`，不静默回退） | W2-03、W2-04 |
```

### R27 §7 卡表 W2-04 行（L801，片段替换）

原句片段：
```text
书签条（当前站高亮、点按就位）
```
新句片段：
```text
书签条（当前站高亮的类切换、点按就位；样式规则归 W2-05b）
```

### R28 §7 卡表 W2-06 行（L803，依赖格，片段替换）

原句片段：
```text
W2-03（量测轮部分另需 W2-05）
```
新句片段：
```text
W2-03（量测轮部分另需 W2-05；书签当前站高亮的样式另需 W2-05b）
```

### R29 §7 卡表 W2-07 行（L804，依赖格，片段替换）

原句片段（该行的行尾）：
```text
| W2-04、W2-05、W2-06 |
```
新句片段：
```text
| W2-04、W2-05、W2-05b、W2-06 |
```

### R30 §7 检查点建议（L815，整行替换）

原句：
```text
- **CP-2，W2-05 之后**：功能面齐，放人去做 W2-06 之前过一遍；重点核两轮制开关与建场时长读数在触屏上的呈现。
```
新句：
```text
- **CP-2，W2-05b 之后**：功能面齐，放人去做 W2-06 之前过一遍；重点核两轮制开关与建场时长读数在触屏上的呈现、书签当前站高亮在两端都看得见（拿自测提供方的两枚书签点上验）。
```

### R31 §5.1 U9 定稿逐条对表（L559），G3 行的行尾，片段替换

原句片段：
```text
就位机制归子项（`bookmarks[].apply`） | 新 DOM ＋ CSS |
```
新句片段：
```text
就位机制归子项（`bookmarks[].apply`） | 新 DOM ＋ CSS（DOM 与类切换归 W2-04；`.demo-bm-cur` 的样式规则归 W2-05b） |
```

## 五、顺带核出的三处「实现与蓝本的出入」（归 T-W2，不是蓝本替换；供经理定夺）

复核 tw2 @ `86b1cb4` 的 `js/demo-host.js` 时看到的。三处都不是蓝本写错，是实现还缺一步；T-W2a 的子项已设计成不依赖它们，但蓝本把它们写成了宿主的职责。

| # | 蓝本怎么写 | 实现现状（锚） | 影响 |
|---|---|---|---|
| G1 | §3.5 重载型时序第 4 步：`enter` 之后宿主调 `provider.restoreState(token)` | 全文件只有 `captureState` 一处调用（L319–321）；`restoreState` 没有调用点，W2-04 落的五件事里也没有它 | 带子项令牌的重载往返。T-W2a 改为在 `enter` 末尾按 URL 令牌自恢复，`restoreState` 做成幂等 |
| G2 | §3.3：子项的 `update(dt)` 可选，「转发给模式 update」 | `DemoMode.update()`（L596–600）只做「锁定即收面板」，不转发 | 想用 `item.update` 的子项收不到调用。T-W2a 改为自跑 `requestAnimationFrame` |
| G3 | §3.5 即时型：「宿主负责……切换期间仿真冻结」 | W2-04 落的是桌面放锁（异步 `apply` 发起时 `document.exitPointerLock()`，L308）；触屏（`touchPlaying`）上没有冻结，`demoBusy` 只挡 `plan` | iPad 五代上切换途中推摇杆，人物会在新档里走动，「构图不变」会断。建议并入 W2-05 或补漏小卡 |
