# 质量门禁一览（原头注释归档）

> 来源：票 R3-04（PO 第 4 步「注释禁令」）。2026-12-10 清除 `test/mc-engine/*.js` 头注释**之前**，把每个门禁 / helper 的头部规则说明原样归档于此。
> **权威性**：各门禁的契约口径以 `engine-api-v0.1.md` §6（T1–T10 表）为准；本文是各文件头部说明的快照索引，冲突以源码与 API 文档为准。
> **规则由代码强制**：门禁本体是测试代码本身（红自证在内）；本文只保留「为什么这样设计」的意图。


## `test/mc-engine/biome-colors.test.js`

2026-12-15 手工追加（该门禁本就零注释，此节是其设计意图，不计入下方归档文件数）：

- **查什么**：`packs/vanilla/rules/rules.json` 的 `biome_colors`（引擎实际消费的值）与烘焙产物 `biome/biome_colors.json`（client-1.21.4.jar 的群系定义 + 色图）逐通道比对，14 群系 × 草 / 叶 / 水 / 天空。着色器、区段查找表与天空色都只读 rules.json，手抄值一旦漂移，画面就与原版数据对不上，而 GUT 用例只验「等于表值」，查不出表本身抄错——天空通道首次核对时就纠正了 6 个手抄值。
- **沼泽草色**：vanilla 的沼泽草色不是一个值，而是按噪声在 5011004（`#4C763C`）与 6975545（`#6A7039`）两色间取舍；引擎没有逐位置噪声，取其一即可，门禁要求落在这一对里，而不是照抄色图原值 `#6AC44E`。其他带 `grass_modifier` 的群系若日后进表，门禁会报「尚无单色取值规则」，提醒先定取值再放行。
- **群系集合**：`gen/biomes_overworld.gd` 的群系常量集合必须等于 `biome_colors` 的键集合——生成得出来的群系都有色，表里也没有生成不出来的群系。`sky_day_color`（空表时的天色回退）须等于 plains 的 `sky`。
- **自证**：末尾一条用例在内存里逐类改坏副本（改值、删通道、越界、沼泽草色照抄色图、群系不在烘焙表、未定义的修饰器），断言每一类都被报出；未改动的副本零问题。
- **不查什么**：不与 jar 重烘比对（jar 路径与 `tar` 因机器而异），那一步留给 `node godot/tools/bake-biome-colors.mjs --verify`。
- **配套工具** `godot/tools/biome_probe.gd`（+ `biome_probe.tscn`）：带窗口的视觉探针。headless 编译不了新 GLSL，所以要开窗口跑。对每个群系传送到一块周围群系单一的区块，搭平台放草方块 / 树叶 / 水，自上而下读像素：天空像素须等于表值；把本区段的查找表项改写成 plains 色后，像素应与 plains 完全相同（不依赖任何颜色空间假设，直接验证「画面上的颜色确实来自区段着色」）；两组动画帧之间的像素差须大于 0（石头对照为 0）。成功时输出一行 `BIOME_PROBE_OK …`，截图落 `godot/test-results/biome_probe/`（已 gitignore）。用法：`Godot --path godot res://tools/biome_probe.tscn -- [--view=3] [--search=40] [--only=a,b]`。


## `test/mc-engine/bridge-parity.test.js`

```
W2-07 — JS 批量桥 Node 比对锁（票 W2-07 验收 2）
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
R3-04 注释禁令检查器（PO 第 4 步；R3-04）
```


## `test/mc-engine/helpers/scan-gd.js`

```
scan-gd.js — T1/T2/T3 静态门禁共用辅助模块（零依赖）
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
R3-04 结构约定门禁（替代原 module-header.test.js 的「五要素」检查；R3-04）
```

```
纯函数：吃 {rel, code, base} 条目（rel = 仓库根相对路径，用于判目录与例外表）。
```


## `test/mc-engine/no-comments-self.test.js`

```
R3-04 注释禁令 — 检查器自测（R3-04）
```


## `test/mc-engine/no-comments.test.js`

```
R3-04 注释禁令 — 存量扫描门禁（PO 第 4 步；R3-04）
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
T8 — 下划线第二接口棘轮门禁（票 W4-05 契约 7 / arch-review-w3 遗留项一；W11-01 正则扩面，基线格式 v2；R1-06 升 v3 引擎树别名棘轮）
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


## `test/mc-engine/vanilla-sounds.test.js`

```
vanilla 音效库门禁（v0.1.17 音频与背景音乐系统；该门禁本就零注释，此节为手工追加的设计意图，不计入下方归档文件数）：
```

```
sounds.json 须为对象且事件数 ≥ 200；事件值 = "sounds/…" 路径或其数组；每个被引用文件存在、带 .import 兄弟文件，类型（AudioStreamWAV / AudioStreamOggVorbis）与扩展名一致、source_file 与路径一致
```

```
sounds/ 下无游离 wav / ogg、无孤儿 .import；方块表的 sound_group ⊆ 15 种材质，且每材质 step / dig / place / hit 四族齐全
```

```
manifest.json 的 sounds 指向 sounds/sounds.json；day / night / calm / battle / nether 五个情绪歌单齐全且曲目均为 ogg
```

```
WAV 源为 PCM16 单声道、采样率 32000 / 44100、零满刻度采样（|采样| ≥ 32767 即红——首版受击音曾因源 AAC 峰值 +0.65 dBFS 被 pcm_s16le 硬削 35 个采样，正样本削波落在 +32767）；末尾一条用构造缓冲区自检检测器对 ±满刻度 / 双声道 / 48 kHz / 非 RIFF 报红
```

```
有意不做：不比对烘焙字节（ogg 内嵌 ffmpeg / libvorbis 版本串、合成 WAV 依赖 Node 版本，跨机不可复现）——逐字节比对只在 tools/bake-vanilla-sounds.mjs --verify 里做
```

## 结构模板引擎的用例（2026-12-15 手工追加的设计说明，不计入下方归档文件数）

三套 GUT 用例分工如下，都登记在 `godot-headless.test.js` 的 `BASELINE_SEC`（`test_structure_engine` 1 s、`test_structures_village` 41 s、`test_structures_cross_chunk` 1 s）：

- `godot/tests/unit/test_structure_engine.gd`：只测引擎底座，用合成模板与自建方块包（`test:structure_engine`），不加载 vanilla。坐标换算用「往返 + 双射 + 手算锚点」三重对照：往返与双射证明映射是置换，锚点（如局部 `(0,1,4)` 在 rot 1 下落到 `(0,1,0)`）保证方向没有转反；16 种朝向的盖章结果逐格等于测试里独立实现的参考摆放。跨区块用同一批请求过三种顺序与四份孤立切片，结果逐格等于整体。其余逐项覆盖请求字段：未列出 / 显式空气 / `place_air`、落地地基的 `depth / thin / clear_from / overwrite`、垫路伸出模板与跨区块边界、贴地的 `offset` 与 `skip`、软格、层、`skip_cells`、清空盒扩大裁剪范围、实体按列入队且每列只刷一次、战利品确定性与池语义、块数据与非法请求不崩。
- `godot/tests/unit/test_structures_village.gd`：加载 vanilla，扫 seed 7 半径 8 个网格单元找村庄 / 雪屋 / 前哨站 / 废弃传送门，规划并生成后断言：计划确定；村庄 20 件以上且含街道件，每件落地层每格下方非空（不悬空）、模板空气格保持空气（不埋地）、门块 / 门上 / 门前走道畅通且相邻列高差不超过 1；区块逆序生成结果逐格相同；村庄事件与中心块数据各一次；雪屋四种旋转下活板门下的梯子连续不少于 6 格直通地下室；地标生成零越界警告。
- `godot/tests/unit/test_structures_cross_chunk.gd`：网格起点 / 裁剪盒 / 包内同口径的纯函数用例；盒模板栅格化（调色板去重、格序、后写覆盖先写）并经引擎旋转盖章，原点变化时必须重建而不是复用上一份；沙漠神殿与废弃矿井跨四区块（沙漠神殿在基座下按真实地形高度补砂岩地基，与按高度函数手算的地基逐块相等）、三种顺序与四份孤立切片；三个不同起点的矿井在同一进程里先后生成时各落各位；跳过条件（profile 非 overworld、起点不在沙漠、缺 `structure_spacing` 键、spacing 不大于 0）；战利品确定。

改 `godot/packs/vanilla/gen/*.gd` 或 `chunk_mesher.gd` 的任何字节都要重生成 bridge fixture（命令见 AGENTS.md），`structures_overworld.gd` 与 `structure_planner.gd` 也在其列；`bake-vanilla-structures.mjs --verify` 逐字节比对模板文档与 jar。


---

归档文件数：18。生成脚本：`tools/r304/_r304_archive_gates.js`。

## 附：清注释工具的设计（`test/mc-engine/helpers/strip-js.js` 与 `tools/r304/`）

这些脚本自身也遵守注释禁令（它们在已清零范围内），设计意图记在这里：

- **JS 词法级剥离**（`strip-js.js`）：`//` 与 `/* */` 是注释，但 `'…'` / `"…"` / `` `…` `` 字符串与 `/regex/` 字面量里的不是。正则判定 = 「前一个有效 token 是否为表达式位置」（行首 / 运算符 / `( [ { , ; : =` / `return typeof new …` 之后 → `/` 是正则；标识符 / `) ]` / 字面量之后 → 除号）。模板字符串用显式栈跟踪 `` ` `` 与 `${}` 嵌套（栈元素 `tpl` / `expr`，各自带裸花括号计数）。返回 `{text, tokens, comments}`；行首缩进保留（ASI 对缩进敏感）；跨行块注释为被吞的换行补空行（行数守恒 ⇒ 行号不漂）。stripper 与 checker（`no-comments.js` 的 `scanJs`）委托同一套词法。自测 `strip-js-self.test.js`。
- **GDScript 剥离**（`_r304_strip_comments.js`）：只认 `#`，三引号块内的 `#` 不算；指令行（`gdlint` / `t2:allow` / `t3:allow`）保留；空行收敛（文件头 / 块首 / 块内空行去，顶层单空行分隔）。
- **安全网**（所有 stripper 共用，交接文档 §6「脚本批量替换曾 7 次清空文件」）：写前对每个文件校验——结果非空；GDScript 走 `processGd` 的 code 序列逐项相同，gdshader 走 GLSL token 序列，JS 走 token 序列 + `node --check`。任一不满足**整批拒绝、零写入**。本轮它实际拦下 3 次（shader 校验口径、正则误判、缩进 bug 之前的那版）。
- **一次性脚本放 `tools/r304/`**：`node --test` 默认会把 `test/` 下任何 `.js` 当测试执行（连 `test/helpers/` 旧版 helper 也被跑），迁移脚本放那里会被当测试触发副作用。
- **归档脚本**：`_r304_archive_headers.js`（引擎模块头 → `engine-modules.md`）、`_r304_archive_gates.js`（门禁头 → 本文），在清除**之前**把设计意图原样搬进 docs。
