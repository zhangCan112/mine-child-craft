# T-W2 验收记录(红方主 · 2026-11-25)

票: docs/world-tuning-tickets.md T-W2(原型 demo 母票: 宿主 + 汇合)。分支 tw2, 施工卡 W2-00..W2-07。
本文件是票面证据的分支内落盘与红方主断点; 日志与探针脚本不入库(仓外留痕)。
引用纪律(解票须知 6): 一律「文件 + 函数名 / 锚名」, 不写裸行号。
蓝本: .scratch/world-tuning-eng/arch-tw2-demo-host.md(v1 完稿 2026-11-25)。

## 0. 开工基线

- 分支 tw2 @ c2f92ec(= 集成分支 feat/world-tuning tip, 含 W1c-00/W1c-01 预并), 工作区干净。
- 硬闸自检: U9 定稿 **v1.0.2 @ 66a2614** 已在 main(docs/design/world-tuning-demo-ratio-visual-spec.md,
  提交消息「U9 独立小批: demo 视觉定稿 v1.0.2 入 main」; A/B/E/F/G/H 各面完整落盘, 实读核对)。
- W1c-01 在基线上实核: js/sync.js 有 `WT_DEV_SYNC` / `WT_DEV_STORE`(§11.2 开工判据), js/config.js 有
  `WT_SIZES` / `WT_SIZE` / `PHASE1_CENTER`。
- 基线哈希留痕(W2-00 起): 见 §W2-00。

## W2-00 基线锁与守门面

提交: f683200。

- 新 test/demo-entry.test.js(Z1–Z5 五条源文本级零变化锁, 绿→绿无红; 每条断言带「合成坏例必被拦」的有牙自证,
  自证红因 assert.AssertionError): Z1 装载序零 demo 文件(按文件名判) · Z2 demo 顶层名全前缀 + 主线零引用
  (名单从 demo 源文件自动派生) · Z3 主线零 demo 路径字面量(唯一豁免 js/config.js 的 WT_DEMO_SRC 定义行,
  含豁免不生效的自证) · Z4 既有 css 零 demo 类名零 #demo id · Z5 demo 源文本键扫(零存储 API 名含注释,
  体验馆同款口径)。W2-00 时 demo 文件尚不存在, Z2/Z5 真源断言空转、自证有牙 — 文件一落盘即真拦。
- test/conventions.test.js 玩家六绑定守门扫描面扩 js/demo- 前缀(判据 rules 正则一字不动, 只动 filter 行;
  头注释同步)。本票唯一一处改规范守门测试。
- 基线哈希留痕(开工时): test/world-rings.test.js sha256 前 16 = 3b7e01258f173dd2; index.html = 2f8963c5c10dce64;
  js/main.js = a551c298ff69106d; js/config.js = 72ca81bcc430f43e; js/sync.js = 8bcd32819a675355。
- **裁定留痕(Z4 豁免表)**: 既有 css 实存一处 demo- 前缀类名命中 — css/focus.css 的 .f-flanker-row.demo-ok
  (flanker 训练营「演示通过」语义, 先于本票存在)。蓝本 §6.2 Z4 取证未收录此既有命中, 按现状修正: Z4 判据加
  精确名单豁免表 CSS_CLASS_EXEMPT = ['demo-ok'], 其余 demo- 前缀类名照拦; 自证哨兵断言豁免表有且只有该名
  (清空会误伤既有代码, 扩滥会放走 demo 类名)。依据: 该类名属 focus 训练营 flanker 游戏, 与本票 demo 宿主
  家族无涉; 本票不碰 focus.css(零改动清单内)。
- 测试: npm test 全量 2701 tests / 2700 pass / 0 fail / 1 skip(T7 门控, 既有); npm run lint 零错误。
- 红绿形态: 本卡是零变化锁(绿→绿), 无红 — 有牙性由每条断言的合成坏例自证承担(9 处 throws + 3 处 doesNotThrow)。

## W2-01 契约纯核心

提交: (本卡)。

- 新 js/demo-host-core.js(-core: DEMO_SLOTS / DemoTiers.mk 的 register/get/tiers/current/plan / DemoUrl 五入口)
  与 js/demo-record-registry.js(-registry: 三张表列头 + demoToCsvRow + demoToCsv), 均纯逻辑零 THREE 零 DOM,
  文件尾 CommonJS 导出守卫。
- 红基线: test/demo-host-core.test.js + test/demo-record-registry.test.js 写好后先行实跑 — 0 pass / 2 fail,
  红因 = require 抛 MODULE_NOT_FOUND, **装具炸, 非断言红**(规范 §7.4 口径如实标)。
- 转绿: 32 tests / 32 pass(plan 三型逐 reason、register 校验九条、G10 归一、fixedTiers、DemoUrl I5 幂等与
  exitHref 语义、三表列数列序文案、CSV 转义与 BOM)。
- 变异自证五处, 每处还原前必红且红因 AssertionError: ① exitHref 的 wt* 过滤收窄成只删 wtDemo → exitHref
  测试红; ② plan 跨子项判型改只看协议 → 跨子项与空壳首进两条红; ③ register 的 baseline 校验删除 → 校验
  测试红; ④ demoToCsvRow 引号翻倍删除 → 转义测试红; ⑤ 归一的 fixedTiers 分支无视 → fixedTiers 测试红。
- **守门有效性的意外实证**(本卡两处手滑被自家锁当场拦下, 未带病提交): ① demoSplitQuery/demoJoinQuery
  顶层名首写漏了 demo 前缀, Z2(主线零引用 demo 顶层名 / 前缀规则)在全量跑时红; ② 两个新 js 文件头注释
  的 ==== 框线只写了 4 个等号, conventions 横幅断言(判据 = 连续 ≥5 等号)红 — 均已按契约改正。
- 接缝内裁定(蓝本契约主形态不变, 逐条列报): ① register 增可选第三参 fixedTiers(item.fixedTiers 的转记位,
  蓝 §3.3 fixedTiers 属 item 而 plan 在纯核心, 经登记簿带入是最短路径; 两参主形态照旧可用); ② plan 的 reload
  next 清除 wtPose/wtState(它们由宿主在重载前重写, 不清除会残留上一次的值); ③ 空壳(wtItem 缺省)点任何接入槽
  判 reload(没有已进场子项, 即时切换无从谈起; WA-D4); ④ busy 判定先于 unknown-tier(切换进行中任何请求都不动,
  I7); ⑤ DemoUrl 全程字符串级操作不做 encode/decode 往返(未知参数字节保真, I5)。
- 测试: npm test 全量 2733 tests / 2732 pass / 0 fail / 1 skip(T7 门控); npm run lint 零错误。

## 票尾留痕

(待填——硬闸自检的 U9 版本与提交号、删除边、转正边; 经理裁定: 不写进票面, 票清后由经理落 main)
