# R3-04 注释禁令：自写代码零注释 + 门禁（PO 第 4 步）
> 依赖：R3-03 已合入 · 预估 1.5 d · 实现者 lead · 上游：PO 第 4 步最终确认「我们自己写的全部代码不留任何注释；做成独立检查脚本 / 单元测试并纳入质量门禁；废除现有模块头五要素规范；原靠头注释表达的规则一律改成测试或脚本约束；设计意图写进 docs」
> **与第 3 步分开提交**（PO 明令）。

## PO 裁决（2026-12-10，动工前请示）

| 问题 | 裁决 | 影响 |
|---|---|---|
| 范围：实测存量 4.5 万行，其中 Godot 侧 6618、test/ 的 js 14395、**旧网页版 js/ 24408** | **只做 Godot 侧** | 旧网页版 `js/` 与其「==== 五要素」规范（`conventions.test.js` / `town-assembly-core.test.js` 强制）不动 |
| `# t2:allow` / `# t3:allow` 行内登记注释（144 处）是否算「给工具看的指令行」例外 | **不算例外，迁进 JSON** | 两个门禁的放行逻辑重写（见下），代码里一行不留 |

## 范围（最终）

- **清零**：`godot/{mc_engine,packs,app,tests,tools}` 的 `.gd` / `.gdshader` / `.js` / `.mjs`；`test/mc-engine` 的 js 门禁与 helper。
- **唯一例外**：给工具看的指令注释——`# gdlint…`（gdtoolkit）、`// eslint-disable…`（ESLint）。
- **不扫**：`addons/`（第三方）、`.cache` / `.godot` / `test-results` / `node_modules`、旧网页版 `js/` / `server.js` / `test/*.test.js`（根目录旧版测试）。

## 交付

1. **检查器** `test/mc-engine/helpers/no-comments.js`：gd / gdshader / js 三扫描器（字符串内 `#` / `//` 不算、三引号与模板字符串跨行不算、指令行放过）。
2. **自测** `no-comments-self.test.js`（6 例）：内联夹具验证判定边界——各类注释必红、指令行必放过。
3. **存量门禁** `no-comments.test.js`：已清零范围出现注释即红并报 `文件:行号 文本`；待清范围只报数（`SCOPES` 表 = 已清零的唯一真源，清完一批挪一批）。
4. **结构约定门禁** `module-structure.test.js`（**替代** `module-header.test.js`，后者已删）：原模块头「禁止事项」里只写在注释里的结构约定改为机器强制——① class_name↔文件名 ② public 全有 class_name（例外 mc.gd）③ internal 零 class_name ④ 引擎零墙钟（例外表：frame_scheduler 帧预算 / mesh_gen_bridge 桥基准）⑤ HUD 组件零帧回调（例外 hud_screen）；例外表不得积陈旧项；纯内存红自证。
5. **设计意图归档** `docs/mc-base/engine-modules.md`：清注释**之前**把 122 个模块头原样归档（职责 / interface / 依赖 / 可测性 / 禁止事项），标明权威性与「约束已机器化」的对应关系。
6. **T2 / T3 登记迁 JSON**：
   - T3：剥 111 行；门禁改「数值在 `file_allow` 即放行」+ 基线过期检查；清 4 条陈旧登记。
   - T2：剥 33 行；`t2-allow.json` 每文件加 `lines` 段（`{原始行去尾注释文本: 理由}`）；门禁按行**精确匹配**放行（比旧标记更严——旧标记可被抄到别的行）+ 基线过期检查 + 红自证。
7. **门禁接线**：`test:fast` 以 `module-structure` + `no-comments` + `no-comments-self` 替换 `module-header`。
8. **工具** `tools/r304/`：`no-comments-report.js`（基线报告）、`_r304_strip_comments.js`（清注释，带安全网）、`_r304_archive_headers.js`（归档）、两个 T2/T3 迁移脚本、`_r304_t3_equiv.js`（迁移等价性验证）。放 `tools/` 是因为 `node --test` 会把 `test/` 下任何 js 当测试执行。

## 安全网（交接文档 §6：脚本批量替换曾 7 次清空文件）

清注释脚本写前对每个文件校验，任一不满足**整批拒绝**：结果非空；`processGd` 的 **code 序列逐项相同**（剥注释与字符串后）。行号会变（空行收敛），但 code 序列不变 ⇒ 可执行代码零变化。另：`bridge-parity` 门禁对参考文件做 SHA 锁定，清注释后重生成了 fixture，并证明 9 区块 canonical SHA 逐区段相同。

## 实测记录

### 分批进度（每批一个提交；数字来自 `node tools/r304/no-comments-report.js`）

| 批 | 范围 | 清前注释行 | 状态 | 验证 |
|---|---|---|---|---|
| 0 | 检查器 + 自测 + T2/T3 迁 JSON | （144 行登记注释） | ✅ 提交 `95005ec0` | test:fast 67/67；T3 迁移等价性 old 0 / new 0 |
| 1 | 门禁体系 + 归档 + `godot/app`（4 文件） | 56 | ✅ 提交 `3e3095db` | test:fast 76/76 ×3；smoke six 绿 |
| 2 | `godot/mc_engine`（83 文件 = 81 gd + 2 gdshader） | 2305 | ✅ | lint 零命中；test:fast **77/77** ×2（含 fixture SHA + canonical parity）；GUT **16 套件 175 例 0 失败**（玩家物理 / 战斗 / AI / 实体 / 昼夜 / 光照 / 调度器 / play 全链） |
| 3 | `godot/packs`（37 文件） | 647 | ✅ | lint 零命中；test:fast 77/77；bridge_fixture 重生成 + canonical parity 5/5；GUT **15 套件 141 例 0 失败**；顺带修两处存量缺陷（见下） |
| 4 | `godot/tests`（91 文件） | 2388 | ✅ 提交 `7a1b119d` | 全量 GUT 84 套件 / 646 例 / 3 红（全是已登记旧例）；无套件解析失败 |
| 5 | `godot/tools`（28 gd + 32 js/mjs） | 615 + 457 | ✅ | gd：code 序列相同；js：行数守恒 + `node --check` 32/32 + token 序列相同；molang 测试 26/26；`prune:textures` 结果不变 |
| 6 | `test/mc-engine`（17 js 门禁 + helper） | 263 | ✅ | **门禁清完自己照跑**：fast 78/78 ×2 |

**范围全部清零（2026-12-10 13:08）**：`godot/{app,mc_engine,packs,tests,tools}` + `test/mc-engine` 共 **296 文件**、**给人看的注释 0 行**（固定检查器全扫）；`no-comments.test.js` 的 `SCOPES` 已扩到全量、`PENDING` 清空。全量 GUT 84 套件 / 646 例，3 红全是交接文档 §2 与 R2-12 早已登记的顺序 / 负载敏感旧例。

**不扫**（按设计）：`addons/`（第三方）、`.cache` / `.godot` / `test-results` / `node_modules`、`godot/export/`（Godot 导出产物，已 gitignore）、旧网页版 `js/` / `server.js` / `test/*.test.js`（PO 裁决 ①）。

### 清注释前做的设计盘点（这是本步真正的设计工作，不是机械删除）

模块头「禁止事项」63 条分三类：
- **A 已有门禁**（T1 成员预算 / T3 数值 / T2 internal 引用 / T8 下划线缝 / class_name↔文件名）——无损。
- **B 纯结构约定、无机器约束**（12 条 class_name 禁令、26 条「无 _process」、5 条墙钟 / 随机）——**补了 `module-structure.test.js`**。盘点发现两条注释写的是过于绝对的经验法则：`hud_screen.gd` 有 `_process`（库存屏幕基类的合法帧内轮询）、`frame_scheduler` / `mesh_gen_bridge` 用墙钟（性能测量本职）⇒ 规则带精确例外表，例外不得积陈旧项。另发现一条只写在注释里的真实架构约束「墙钟只许出现在 frame_scheduler（plan §1.4）」此前**没有任何测试强制**，现已机器化。
- **C 范围声明**（「不做红石 / 耕地（M2–3）」等 29 条）——是待办说明不是约束，随模块头归档进 `engine-modules.md`。

### 清 packs 批时发现并修复的缺陷（都不是注释清除造成的）

**① R3-02 的回归（我的）**：烘实体场景时把 visual 根从 `visual` 改名 `Visual`，只改了引擎与我写的测试，**漏了 packs 里按旧名字符串查找的两处**——`puff.gd::_scale`（河豚靠近玩家不再膨膨）、`vanilla_pack.gd::_on_entity_spawned`（幼年北极熊不缩小）。两处改新名；`test_passive_aquatic::test_pufferfish_puff` 忠实地抓到了它（11/11 绿）。

**② VanillaPack 存量缺陷（W9-02 起，非我引入）**：`vanilla_pack._on_entity_spawned` 签名写成 `func(payload: Array)`，而 API §3.10 的 `entity_spawned` 载荷是 `[entity: McEntity]`——handler 要 1 个 `Array`，引擎 `callv([e])` 传的是 1 个 `McEntity`，**类型不符 ⇒ GDScript 静默不调用**。该 handler 自 W9-02 写下起**从未执行**：600 次自然 spawn，rng 判定应有 135 只幼年北极熊，实际 0。已在 **R3-02 之前的提交（1f446cbd）上用隔离 worktree 复现同样 0/135**，排除我的回归。修法：签名改为 `func(e: McEntity)`，与同文件 `_on_entity_hurt` / `_on_entity_died` 对齐。修后 600 次：`expected=135 / actual=135 / scaled=135`。

**定位过程（记方法论）**：先以为是 rng 偏移（探针否了：首个 randf 分布正常）→ 以为是 R3-02 回归（旧提交复现否了）→ 在 handler 首行加 print 发现**根本没进入** → 最小复现：同一总线 `tick` 能派发、`entity_spawned` 不能 → 最终发现「handler 参数类型与载荷不符时静默跳过」。教训：**GDScript 的 `Callable.callv` 对类型不匹配不报错、不 warning，直接不调**——事件订阅者签名错误是静默失效。

**③ 新门禁 `test_event_subscriptions`（5 例）**：T4 只断言引擎 emit 的载荷类型，不断言订阅者收得到。两层：arity（`Callable.get_argument_count()` ≥ 载荷个数，遍历 `Mc.events._subs`）+ 行为（真实载荷实弹派发，含「个数对、类型错 ⇒ 静默跳过」的实证用例 + 幼年北极熊出现率）。

### JS 词法器（清 js 批的核心工具，三轮自测迭代）

`test/mc-engine/helpers/strip-js.js`：JS 注释剥离必须做**词法级**——`//` 与 `/* */` 是注释，但 `'…'` / `"…"` / `` `…` `` 字符串与 `/regex/` 字面量里的不是。正则判定用「前一个有效 token 是否为表达式位置」（行首 / 运算符 / `( [ { , ; : =` / 关键字之后 → `/` 是正则；标识符 / `) ]` / 字面量之后 → 除号）；模板字符串用显式栈跟踪 `` ` `` 与 `${}` 嵌套。 stripper 与 checker（`no-comments.js` 的 `scanJs`）**委托同一套词法**，不会出现「剥得对、查错」。自测 `strip-js-self.test.js` 8 例 + `no-comments-self.test.js` 7 例。

三轮自测各抓出一个真 bug：① 正则里的 `//` 被当注释（安全网拒绝整批，零写入）→ 加正则识别；② 跨行块注释行数不守恒（行号会漂）→ 为被吞的换行补空行；③ 嵌套模板 `` `a${`x`}b` `` 提前闭合 → 显式栈。另：第一版把**行首缩进全吞**（`lineStart` 逻辑错），清出的 50 个 js 全部顶格——token / 语法未变所以门禁没拦，但可读性差；修词法器后从 git 还原重清，并加「行首缩进保留」自测。

### 踩坑
- **`git checkout HEAD -- <glob>` 会连带冲掉同文件的未提交改动**：为修复缩进 bug 还原 50 个 js 重清时，`test/mc-engine/*.js` 这个 glob 把我**同轮尚未提交**的改动一并还原了——`no-comments.js` 的委托版 `scanJs`（退回旧的逐行实现 → 对正则里的 `//` 误报 4 处）、`no-comments-self.test.js` 的两个新用例、`no-comments.test.js` 的全量 `SCOPES`。靠「门禁报的误报与 bisect 结果矛盾」→「`stripJs(src)` 0 命中但 `scanJs(src)` 2 命中」→「同一输入两个函数结果不同 ⇒ 加载的不是同一份代码」追出来。**纪律**：还原只按**明确文件清单**（`git ls-files` 先列再 checkout），不用宽 glob；且一批改动提交后再做会触碰同批文件的操作。
- 门禁报的行号可信：本轮几次「以为检查器误报」，最终都是检查器对、我的推理错（`_r304_t3_equiv` 的 global_allow 漏算、handler 签名类型不符、正则字面量）。
- **清注释暴露了一条一直假绿的测试（重要）**：`t1-api-registry` 的「EVENTS 名表 = API §3.10」断言用非贪婪正则 `\[([\s\S]*?)\]` 抓名表，而 `furnace_progress` 行尾注释里写着「载荷 [pos: Vector3i, burn: float, cook: float]」——正则在**注释里的第一个 `]`** 处提前终止，W8-02 登记的 `explosion` 事件**从未被数到**；当时期望表漏更新本该红，却因注释里的括号侥幸通过。注释一清，测试第一次真实数到 22 个名字 → 红。修法：名表比对改用剥注释文本（`processGd().text`，保留 `&"name"` 字面量），期望表补 `explosion`，并加红自证（夹具注释里带方括号 → 剥注释后数全 3 个、原文匹配漏 1 个）。**教训**：靠原文正则匹配源码的门禁，会被注释内容干扰；一律先 `processGd` 再匹配。
- gdshader 不能用 `processGd` 校验（它只认 GDScript 的 `#`）⇒ 清注释脚本对 shader 走独立的 token 序列比对（按 GLSL `//` 与 `/* */` 剥后按空白切 token）。安全网第一次就因这个拒绝了整批（零文件写入）——正确行为。
- 检查器自测先抓出检查器自身两个 bug（GD 指令正则少剥 `#`；JS 模板字符串不跨行）——先写自测的价值。
- `node --test` 默认连 `test/helpers/` 都当测试跑 ⇒ 一次性脚本必须放 `tools/`，否则迁移脚本会被当测试执行。
- 结构门禁的红自证第一版往真实源码树写探针文件，与并发跑的 T3 产生**时序竞争**（偶发红）⇒ 改为纯内存条目、零落盘，连跑 3 次稳定绿。
- T2 匹配键不能用剥字符串的 code（`preload("res://…")` 会变 `preload()`）⇒ 用原始行去尾注释文本。
- 归档脚本一处正则笔误（多打一个 `'`）——报错即改，未产出坏文件。
