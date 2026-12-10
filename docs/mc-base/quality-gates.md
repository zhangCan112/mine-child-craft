# 质量门禁一览（原头注释归档）

> 来源：票 R3-04（PO 第 4 步「注释禁令」）。2026-12-10 清除 `test/mc-engine/*.js` 头注释**之前**，把每个门禁 / helper 的头部规则说明原样归档于此。
> **权威性**：各门禁的契约口径以 `engine-api-v0.1.md` §6（T1–T10 表）为准；本文是各文件头部说明的快照索引，冲突以源码与 API 文档为准。
> **规则由代码强制**：门禁本体是测试代码本身（红自证在内）；本文只保留「为什么这样设计」的意图。


## `test/mc-engine/bridge-parity.test.js`

```
W2-07 — JS 批量桥 Node 对拍锁（票 docs/mc-base/tickets/W2-07-js-batch-adapter.md 验收 2）
```

```
sky/block/tint/cells
```

```
W5-01：emit 邻格采样光照边界 sky_border/block_border
```


## `test/mc-engine/gdlint.test.js`

```
gdlint 门禁（票 W0-02 / R1-05）：gdlint（gdtoolkit）不在 PATH → skip；
```


## `test/mc-engine/godot-headless.test.js`

```
Godot headless + GUT 运行包装 — node --test（W6 测试提速票：套件级并行）
```

```
票 R2-05：GUT 子进程的 user: 沙箱——Windows 上 Godot 的数据根取自 %APPDATA%，子进程环境改指
```

```
godot/test-results/userdata/AppData ⇒ user: = <沙箱>/Godot/app_userdata/McEngine，从进程第一行起隔离
```

```
（运行期改 ProjectSettings 重定向无效，实测 2026-12-08； autoload 期的 Settings.load 也读不到玩家真实设置）。
```

```
根因 = 测试把 skin=mc_bare 存进玩家真实 settings.cfg + 删真实 slot1 存档。三条启动路径都带；
```

```
MC_USER_SANDBOX 供 tests/gate/test_user_dir_sandbox.gd 断言（漏带则红）
```

```
20 逻辑核 / 每进程约单核占用；存档组固定 worker 0
```

```
缺省（pair / 单进程 -gselect 调试口径）；并行 worker 超时 = timeoutMsFor(load)：
```

```
max(600, 最长 worker 预估 × 1.5) 向上取百（票 R1-04 §3：权重表全覆盖后按预估收放，600 s 下限 = 单套件最长 ≈ streaming 139 s 量级的防挂死兜底）
```


## `test/mc-engine/helpers/no-comments.js`

```
R3-04 注释禁令检查器（PO 第 4 步；docs/mc-base/tickets/R3-04-no-comments.md）
```


## `test/mc-engine/helpers/scan-gd.js`

```
scan-gd.js — T1/T2/T3 静态门禁共用装具（零依赖）
```

```
返回 [{no, code, text, comment}]：
```

```
code    = 该行去掉字符串与注释后的代码（标识符规则扫这个）
```

```
text    = 该行去掉注释、保留字符串字面量（含引号）的文本（字符串型规则扫这个）
```

```
comment = 注释正文
```


## `test/mc-engine/helpers/strip-js.js`

```
JS 词法级注释剥离（R3-04）：正确区分  与 /* 注释、'…"…`…` 字符串、/regex/ 字面量。
```

```
上一个有效 token（用于正则判定；行首重置为 null）
```

```
>0 = 在 ${…} 内
```


## `test/mc-engine/minecraft-data.test.js`

```
==== minecraft-data.test.js ====
```

```
名称: minecraft-data
```

```
职责: 校验 W0-04 拉取的 minecraft-data 12 个 JSON 的完整性与关键内容
```

```
用法: node --test test/mc-engine/minecraft-data.test.js
```

```
边界: 目录不存在时整组 skip; 只做结构/关键键断言, 不做深度内容校验
```

```
实现: fs 读取 + JSON.parse; 数组型数据按 name 字段查找
```

```
数组型数据按 name 查找(1.21.4 的 blocks/items/foods/entities 均为对象数组)
```


## `test/mc-engine/module-structure.test.js`

```
R3-04 结构约定门禁（替代原 module-header.test.js 的「五要素」检查；docs/mc-base/tickets/R3-04-no-comments.md）
```

```
纯函数：吃 {rel, code, base} 条目（rel = 仓库根相对路径，用于判目录与例外表）。
```


## `test/mc-engine/no-comments-self.test.js`

```
R3-04 注释禁令 — 检查器自测（docs/mc-base/tickets/R3-04-no-comments.md）
```


## `test/mc-engine/no-comments.test.js`

```
R3-04 注释禁令 — 存量扫描门禁（PO 第 4 步；docs/mc-base/tickets/R3-04-no-comments.md）
```

```
分批扩大（每批一个提交；本表即「已清零」的唯一真源）——R3-04 完成时全量
```

```
尚未清零的范围（清完一批就挪进 SCOPES）：仅做统计不判红，数字写进 R3-04 工单
```


## `test/mc-engine/strip-js-self.test.js`

```
R3-04 JS 注释剥离词法器自测（helpers/strip-js.js）：正则字面量里的  与 /* 不是注释、
```

```
`…` 在 tail 之后才闭合 ⇒ ` tail` 属于模板内容，必须保留；第二行的  c 才是真注释
```

```
嵌套模板后的真注释也要剥（配对正确才不会把它吞进模板）
```


## `test/mc-engine/t1-api-registry.test.js`

```
T1 — API 面登记表门禁（票 W0-02 / API §6 T1）
```

```
① 预算：N ≤ classes；M = Σ members + 门面 version() 1；D ≤ fields
```

```
S10 口径：totals.members = 全量 API 成员（28 类 members 和 + 门面 version() 1 个 = 178）
```


## `test/mc-engine/t2-internal-refs.test.js`

```
T2 — 内部引用禁令（票 W0-02 / API §6 T2）
```

```
文件 → 本轮扫描实际放行过的 code 文本（基线过期检查用）
```

```
登记键 = 原始行去尾注释后 trim（与 tools/_r304_strip_t2.js 写入 t2-allow.json 时同口径；
```

```
不能用 r.code——它剥掉了字符串字面量，preload("res:…") 对不上）
```


## `test/mc-engine/t3-zero-pack-numbers.test.js`

```
T3 — 零包无数值（票 W0-02 / API §6 T3 R-02）
```

```
S8：覆盖十六进制 0x… 与科学计数法 42e-2（词法 tripwire 固有边界：算术组合/字符串 to_float 不在拦截范围）
```


## `test/mc-engine/t4-trialpack-structure.test.js`

```
T4-结构 — TrialPack 目录结构（票 W0-02 / plan §2.3；票 W11-01 契约 6 扩面）
```

```
ext_resource 判定（rel = 仓库相对路径，type / p = 资源类型与路径）→ 违规说明或 null
```

```
单文件 ext_resource 扫描：返回问题串数组
```


## `test/mc-engine/t8-internal-seam.test.js`

```
T8 — 下划线第二接口棘轮门禁（票 W4-05 契约 7 / arch-review-w3 欠账一；W11-01 正则扩面，基线格式 v2；R1-06 升 v3 引擎树别名棘轮）
```

```
直接 seam：Mc.<模块>._私员（扫 code = 剥注释与字符串）
```

```
反射绕门：Mc.<…>[.player].get/set("_x") 与已登记接收者（world|player|…|inp）的反射形态（扫 text = 留字符串剥注释）
```

```
参数式：接收者.成员（扫 code）
```

```
别名式：var/const x := Mc.<svc>（之后 x._y 即 seam）
```

```
单文件扫描：返回 {seam: [{no, hit}], refl: [{no, hit, member}], param: [{no, hit, member}], alias: [{no, hit}]}
```


## `test/mc-engine/texture-prune.test.js`

```
死贴图门禁（自检报告 A6 / docs/godot-reset/resource-scene-audit.md）：
```


## `test/mc-engine/vanilla-raw.test.js`

```
vanilla raw 产物校验 — node --test
```

```
W3-04：HUD 贴图源
```

```
W3-04：字体源
```


---

归档文件数：18。生成脚本：`tools/r304/_r304_archive_gates.js`。

## 附：清注释工具的设计（`test/mc-engine/helpers/strip-js.js` 与 `tools/r304/`）

这些脚本自身也遵守注释禁令（它们在已清零范围内），设计意图记在这里：

- **JS 词法级剥离**（`strip-js.js`）：`//` 与 `/* */` 是注释，但 `'…'` / `"…"` / `` `…` `` 字符串与 `/regex/` 字面量里的不是。正则判定 = 「前一个有效 token 是否为表达式位置」（行首 / 运算符 / `( [ { , ; : =` / `return typeof new …` 之后 → `/` 是正则；标识符 / `) ]` / 字面量之后 → 除号）。模板字符串用显式栈跟踪 `` ` `` 与 `${}` 嵌套（栈元素 `tpl` / `expr`，各自带裸花括号计数）。返回 `{text, tokens, comments}`；行首缩进保留（ASI 对缩进敏感）；跨行块注释为被吞的换行补空行（行数守恒 ⇒ 行号不漂）。stripper 与 checker（`no-comments.js` 的 `scanJs`）委托同一套词法。自测 `strip-js-self.test.js`。
- **GDScript 剥离**（`_r304_strip_comments.js`）：只认 `#`，三引号块内的 `#` 不算；指令行（`gdlint` / `t2:allow` / `t3:allow`）保留；空行收敛（文件头 / 块首 / 块内空行去，顶层单空行分隔）。
- **安全网**（所有 stripper 共用，交接文档 §6「脚本批量替换曾 7 次清空文件」）：写前对每个文件校验——结果非空；GDScript 走 `processGd` 的 code 序列逐项相同，gdshader 走 GLSL token 序列，JS 走 token 序列 + `node --check`。任一不满足**整批拒绝、零写入**。本轮它实际拦下 3 次（shader 校验口径、正则误判、缩进 bug 之前的那版）。
- **一次性脚本放 `tools/r304/`**：`node --test` 默认会把 `test/` 下任何 `.js` 当测试执行（连 `test/helpers/` 旧版 helper 也被跑），迁移脚本放那里会被当测试触发副作用。
- **归档脚本**：`_r304_archive_headers.js`（引擎模块头 → `engine-modules.md`）、`_r304_archive_gates.js`（门禁头 → 本文），在清除**之前**把设计意图原样搬进 docs。
