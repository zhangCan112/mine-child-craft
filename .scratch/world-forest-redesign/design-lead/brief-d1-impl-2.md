# D1-impl-2 派令 — D1 林相·地形 续作收口（design-lead → asset-artist，2026-12-02，新会话）

> 工作地：worktree `C:\Users\user\.local\share\opencode\worktree\1631a8\forest-redesign`，分支 `feat/forest-redesign`。开工先读 `AGENTS.md` 硬规则、`docs/conventions.md` §1 / §7、`GLOSSARY.md`。
> 规格权威：`docs/design/world-forest-redesign-rework-spec-forest.md`（D1 定稿，**已含勘误 ⑪ 松叶**：§5 预算行 / §6.1 #9 / §7 ⑪，入库 `72f724b`）。
> 提交链（`git log`）：`733e8ff` 落点 1+2 → `9922820` 落点 3（grove-build 重定基线）→ `00e3828` **A3 松叶格 `T_PINE_LEAVES` = 84（只供格不接线，count 85）** → `72f724b` 设计订正。**A4 草沿加厚**（同 asset-artist 会话）在你开工后几分钟内落提交「改造 A4 草沿加厚」——它只碰 `js/texture-atlas.js` 的 `T_GRASS_SIDE` 画师与 `test/texture-atlas.test.js`。
> 上一任 D1 会话撞 5 小时上限退出，代码已提交干净；其过程件 `.scratch/world-forest-redesign/d1-impl/`（探针 / 文件级测试输出 / 修补脚本）**只读参考，不入库**。
> 实拍验收（design-lead，`E:\my-craft-demo\.scratch\world-forest-redesign\design-lead\audit\shots\after-d1\` 37 帧）：D1 §4.1 九条可见变化 **八条指得出**；唯一指不出的是「黑松出现」——松橡同皮，本票接线修。

## 0 本票五件事（按序）

0. **差分断言防爆**（先做，否则你一跑差分测试整机就被吃光——见 §1）；
1. **建场耗时回到 ≤1.5×**（现 1.8~1.9×，真回归，六枚测试红）；
2. **真红名单逐条处置**（§3 表：改断言 / 重定基线 / 诊断）；
3. **松叶接线**（勘误 ⑪；等 A4 提交落地后再动 `texture-atlas.js`）；
4. **480² 整批重定基线 + 探针收尾 + 回执**。

## 1 步骤 0：差分断言防爆（design-lead 已定位根因，照做即可）

**Node v24.13 的 `assert.deepStrictEqual(大数组, [], msg)` 失败路径会吃光内存**：139,555 元素的 `[[x,y,z],…]` 对 `[]` 断言，12 秒涨到 90 GB commit 后 `RangeError: Array buffer allocation failed`（design-lead 用 `dsa.js` 单独复现：31 GB / 12 s 被看门狗杀）。本仓库所有「480² 差分 ⊆ 足迹」类测试在 D1 落地后差分 = 182,221 格、足迹外 ≈139,555 格，于是每跑一次就把整机 commit 打穿，连带打死同机其他 node / Chrome 进程——**这就是本项目连日来所有「OOM 并行」「整文件 :1:1 崩」「无头 Chrome 僵死」的唯一根因**（与并发无关：design-lead 串行单跑也炸）。
- 处置：本票触碰的差分测试里，把 `assert.deepStrictEqual(out, [], msg)` / `(diff, [], msg)` / `(bad, [], msg)` 改成 **`assert.strictEqual(out.length, 0, msg)`**（消息里本来就带 `out.slice(0, 8)` 样本与总数，语义零损失）。至少覆盖：`adventure-paths-build` :257 / :288 / :685 · `adventure-grove-build` :350 / :358 / :367 · `adventure-grove-rail` :402 · `adventure-home-build` :310 / :459 · 以及 `k-landmarks` / `mine` / `forecourt` / `underground(-dress)` 里的同款差分断言（grep `deepStrictEqual(` + `, []`）。
- 全仓同模式 76 处（`grep -n "deepStrictEqual(.*\[\]" test/`）其余归工程线统一处置，本票不扩面；回执里列出你改了哪些文件 / 行。
- **改完才许跑任何差分测试**；跑时一次一个文件。

## 2 建场耗时（真回归，必须修）

六枚测试：`adventure-forecourt-build:274` · `adventure-k-core:445` · `adventure-loot-build:214` · `adventure-mine-build:235` · `adventure-underground-dress-build:335` · `T-FOR-17 F5` / `T-FOR-18`（耗时部分）。**串行干净读数**：old 1.57~1.76 s / new 3.02~3.16 s = **1.8~1.9×**，判据 ≤1.5×（D1 §5「建场耗时 ≤1.5× 基线；不翻倍」= iPad 5 红线一半）。
- 隔离测法：`node --expose-gc .scratch/world-forest-redesign/d1-impl/probe-leak.js 480 5`（同 vm 连建 5 次取中位；现读数 **2907 ms**，五次无逐次增长——已排除泄漏 / 累积态）。
- 分段读数（`probe-time.js`，含插桩开销）：`advPlantNewlandTrees` 1504 ms 是大头，`advBaseTerrain` 896、`advPlantTrees` 743、`advScatterTufts` 275、`advScatterFlowers` 218、`advBuildEdgeBands` 180、`advBuildGroves` 173。
- 目标：隔离单建 **≤ 2.4 s**（old 1.6 s × 1.5）。手段方向（任选，几何零变）：环带 / 林带 / 方位按列缓存成视图（`advFlats` 缓存同款先例）、路床通廊先做轴表包围盒早退、`advKeepoutHit` 按 scope 早退、草丛 / 花散布复用同一张列缓存。**优化前后 480² 世界 sha256 必须相等**（`sized-world.hash()`），写进提交信息。做不到 ≤1.5× 就按 D1 §5 让步梯第 ① 级回报，不许改判据。

## 3 真红名单与处置（design-lead 全量 `--test-concurrency=4` 3760 测 / 22 红 + 13 个重型文件串行单独复跑）

### 3.1 改断言（设计变更覆盖，按 D1 定稿）
| 测试 | 现象 | 处置 |
|---|---|---|
| `adventure-paths-build` `:594 T-FOR-15 E-6: 轴线通廊(x∈[304,468) \|z−234.5\|≤8)零树干` | 红名单 323,230 · 328,228 · 344,230 · 372,240 … 全在 band 1（\|dz\| 4~8）、x≥323（R2） | D1 §8 ① **缺省 A 密林**：R2~R3 只保 band 0（±3）无树干。改断言：R0~R1 段 ±8 零树干不变；R2~R3 段（x ≥ 306）band 0 零树干 + 中心 ±2 净空两格（地表 +1 / +2 为空气，走路不被树叶挡头） |
| 同文件 `:622 E-6: 让树 16 处不复存 + 全为新地树 + 核区 37 棵逐棵不动` 与 `480 核区窗树层旧树格零缺失` | 旧橡叶格 (192,27,255,7) (226,27,184,7) … 在新世界不是 7 | D1 §4.1 R0→R1 ①「白桦出现：橡 100% → 橡 70 / 桦 30」——同格改种桦（98/99）或松（5/`B_PINE_LEAVES`），旧 7 格自然消失。改断言：「树格」口径放宽为任一树方块（5 / 7 / 98 / 99 / `B_PINE_LEAVES`）；**核区 37 棵橡树逐棵（干 + 叶）逐格相等**单独成钉（探针已证 37/37 相等）——这枚钉必须绿，绿不了 = 核区树被误伤，回报 |
| `size-tiers` `:696 W4-02 近圈橡树局部密度在核区 ±20% 内`（读数 2.356 = 近账 139/15917 vs 核账 37） | 近圈槽 0.0044 → R1 0.010 是设计 | D1 §6.2：改为「分环带计数 ±15%」或读 `ADV_FOREST.rings` 按 320² 实际覆盖加权期望 |
| 同文件 `:1827 / :1874 W1c-10 西门沿边五态账` {ping 3, di1 7, di2 18→13, mai 21→26} | 西门沿边 ±24 窗内地形统计变 | 先**归因**：列出落在这些窗内的 D1 地形件（§3.3 十六圆）与 `base`，证明 di2 → mai 的 5 格 = 该件渐变带抬升；证得出 → 重定基线并在头注写明；证不出 → 回报（可能是地形件圆溢出） |
| `adventure-grove-build` `:162 / :180` · `adventure-mine-build` `:274 / :297` | `count 84` 断言现红 | A3 已把 count 推到 85：四处改 85，文案「84=A3 松叶」 |

### 3.2 诊断后定（design-lead 没替你下结论）
| 测试 | 现象 | 要回答的问题 |
|---|---|---|
| `adventure-paths-build` `:665 东径零变化: 床行 z∈[234,235] x∈[253,479] 逐字节同旧` | 3 格变了：309,24,234 · 372,25,235 · 385,25,234 | 是地形件 `base` 抬了路床高度（哪一件？D1 §3.5 说地形件不压路床——若压了是落点错，修圆心），还是草丛 / 树种进了 band 0（修排除）？ |
| 同文件 `:689 四径/外环 band0 通廊: 高于地表 1 格只许家具或让树清空` | 北径 215,26,78=7 · 215,27,78=7 · 215,26,145=7 …（树叶） | 215 离北径轴几格？若在 band 0 → 排除函数漏了树叶 / 轴表口径不一致（修）；若是 band 1 树冠探进 band 0 → 与 E-6 同口径改断言（中心 ±2 净空两格必须空） |

### 3.3 整批重定基线（480² 差分，**在松叶接线 + 耗时优化之后一次做**）
`adventure-grove-rail`（:359，差分恰 36 格 → 现 163841）· `adventure-home-build`（建场① 480²）· `adventure-k-landmarks-build` · `adventure-paths-build`（T-FOR-15 ①③）· `adventure-underground-build` / `-dress-build` · `adventure-mine-build` · `adventure-forecourt-build`（T-FOR-17）· `adventure-k-core` / `adventure-loot-build`（T-FOR-13 / 14 / 18 的 ①③）。
口径 = 主稿 §7.1 #17「由本批设计变更覆盖」+ `9922820` 在 grove-build 里的做法：旧源码基线（各文件的 `T1x_BASE` 提交）推进到本票提交，差分归零；每处在头注登记「本票重定：D1 林相 + 地形 + 松叶，足迹 = 全图（密度全域变；差分体量 182,221 格 = 树 101,836 / 草丛花 ~38k / 地形件 ~41k / 矿石域随地形转移 ~10k）」。回执附**足迹申报表**（文件 / 测试名 / 重定前差分格数 / 重定后 0 / 一行原因）——D3 / D2 续作要照抄这张表的格式。
参考：design-lead 的差分体量探针 `.scratch/world-forest-redesign/d1-impl/probe-diffsize.js`（按 旧id→新id 对计数，可复用）。

### 3.4 已剔除（不用管）
`adventure-maps-core` · `demo-lod-replay` · `demo-ratio-fine-parts` · `demo-ratio-layout-core` · `adventure-underground-build` · `adventure-core` —— 全量里的整文件崩全是 §1 爆炸的连带，**单独跑全绿**（design-lead 已复跑核实）。

## 4 松叶接线（A4 提交后；`git log --oneline -3` 见「改造 A4 草沿加厚」再动 `texture-atlas.js`）

A3 落地数据：`T_PINE_LEAVES = 84`，底色 **[38,96,54] `#266036`**，深斑 **[26,72,39] `#1A4827`**（T_LEAVES 底 / 斑同变换：HSL L×0.75 · H+12°），可辨性 vs 橡 60.69 / vs 桦 142.85。

落点照 D1 定稿 §6.1 #9：

| 文件 | 做什么 |
|---|---|
| `js/config.js` | 新方块 `B_PINE_LEAVES`（id 取 ≥101 的下一空号；照 `B_BIRCH_LEAVES` = 99 先例：`all: [0.149, 0.376, 0.212]`（= #266036）、`hard 0.2` · `tool 'shears'` · `tier 0` · 掉落表同 99 · `shearDrop` · `need: {id: 5, dist: 4}`）；号段测试同批转 |
| `js/texture-atlas.js` | `layout.tiles[B_PINE_LEAVES] = T_PINE_LEAVES` 一行（紧挨 `[B_BIRCH_LEAVES]` 行；**只加这一行**，画师 / count 不动） |
| `js/scene-kit.js` | `pine(x, baseY, z, salt, org, ids)` 第 6 参 ids 注入，照 `tree()` 先例（缺省 5 / 7 **逐字节不变**；`pineSnowy` 路径不传 → 覆雪松零变化）；模块头 `pine` 行同步 |
| `js/adventure-core.js` | 三处 pine 调用传 `{log: 5, leaf: B_PINE_LEAVES}`（基质分派 `advForestSpecies === 'pine'` 处 · 簇 `pine` 配额处 · 巨松皮：`advGroveGiant` 的 `skin[1]` 在 `g.quota.giantPine` 时取 `B_PINE_LEAVES`） |
| 测试 | `test/scene-kit.test.js` 加一例（pine 传 ids 落 `B_PINE_LEAVES`，不传逐字节同旧）；`adventure-grove-build` / `adventure-mine-build` count → 85（§3.1 末行）；`config` / `blocks-fields` 号段相关测试同批；`texture-atlas.test.js` 的「不接线」钉（A3 加的：`Object.values(layout.tiles)` 不含 84）→ 改成「接线恰一格 = `B_PINE_LEAVES`」 |

验收仍是实拍机位 `D1-R2-north-path`（design-lead 复拍，你不用拍）。

## 5 自检探针收尾（不入库）
`.scratch/world-forest-redesign/d1-impl/probe-d1.js`：③「四径轴线 ±3 / 外环 ±2 零树干」期望改「零树干，**豁免核心 37 橡树**（通廊内 4 干 + band1 16 棵坐标全在核心矩形 = 受保护橡树）」；加一项「R2~R3 段 band 0 零树干（同 E-6 新口径）」。重跑后把 `probe-out.txt` 的关键读数抄进回执（树总数 / 分带 / 分方位 / 邻对高差 / 37 橡树 / 建场耗时中位）。

## 6 纪律
- **禁跑全量 `npm test`**（design-lead 收口统一跑）。文件级一次一个重型 480² 文件：`node --test test/<file>.test.js`；**§1 防爆改完前不跑差分测试**。
- `npm run lint` 三关零错误后才提交；注释中文；叙事段 ≤15 行。
- 提交拆分：① 差分断言防爆；② 建场耗时优化（hash 相等证明进提交信息）；③ 改断言（E-6 ×2 / W4-02 / W1c-10 归因后重定 / count 85）；④ 诊断两条的修或改断言；⑤ 松叶接线 + scene-kit 钉；⑥ 480² 整批重定。每段独立可回滚；逐路径 `git add`；不 add `.scratch/`、`.opencode/agents/*`、`docs/`。
- 不碰 D3 / D2 的面：`ADV_NESTS` / K4 / `advBuildK09` / `ADV_SPAWN` / `advBuildPath` 路床判据 / `ADV_LAMPS` / 地标配方 / `mesh-core.js` / `layout.tiles[B_WATER]` / `T_GRASS_SIDE` 画师。
- 并发：A4 会话只碰 `texture-atlas.js` 的 `T_GRASS_SIDE` 画师与 `texture-atlas.test.js`——**它提交前你不要动这两个文件**。

## 7 回执（最终返回就是回执）
commit 链（hash + 一行）· §0 五件事状态 · §1 防爆改动清单 · 建场耗时：优化前 / 后隔离中位 ms 与比值、hash 相等证明 · 真红名单处置表（测试 / 处置 / 读数）· W1c-10 归因与两条诊断的结论 · 480² 足迹申报表 · 探针读数 · 文件级测试读数（每文件 pass/total）· lint 读数 · 缺口或打回（做不到就打回，不降规格硬交）。
