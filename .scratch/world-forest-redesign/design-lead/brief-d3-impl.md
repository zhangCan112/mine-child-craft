# D3-impl 派令 — 怪物·巢穴·副本·叙事 落地（design-lead → asset-artist，2026-12-02；**等 D1 续作收口后才派**）

> 工作地：worktree `C:\Users\user\.local\share\opencode\worktree\1631a8\forest-redesign`，分支 `feat/forest-redesign`。开工先读 `AGENTS.md` 硬规则、`docs/conventions.md` §1、`GLOSSARY.md`。
> 规格权威：`docs/design/world-forest-redesign-rework-spec-mobs.md`（下称 D3 稿）全文 708 行——**本票只按它施工，不另设计**。总索引 `docs/design/world-forest-redesign-rework-spec.md`。
> 前序：D1 林相地形已落地（`733e8ff` / `9922820` + D1 续作提交，见 `git log`）；A2 两只新怪已入谱（`5576883` / `3d43ec9`）。

## 1 范围（D3 稿 §10.1 十二行逐行；P1/P2 件只登记不建）

| §10.1 # | 做 | 不做 / 边界 |
|---|---|---|
| 1 `ADV_NEST_RELOC480` | 新常量 + `advOnlyProdTier` 装载期加到 `ADV_NESTS[0..3].x/z`；派生面零改 | 行键零新增；160/240/320 逐字节不变 |
| 2 三表同量 | 真宝箱 `K-09-C1` · 交叉登记 `K-09` 圆 · `advBuildK09` 内容坐标——**走 (a)**：三处各读 `ADV_NEST_RELOC480[0]` | 不许手抄增量字面量（单一来源） |
| 3 前庭两套布局 | `K4_LAYOUT_DEV`（现表冻结）/ `K4_LAYOUT_480`（§1.4 偏移表）按档选表 | — |
| 4 K-09 标记升级 | §5.2 ★ 件（翻倒灯柱 / 路边路标石）盐 9141 | 480-only |
| 5 K-10 / K-11 路边件 | **只迁注册坐标 + 登保留区，不建内容**（P1 票建） | — |
| 6 地盘标记生成器 | 新纯核心 `js/adventure-territory-core.js`（`advTerrRing` / `advTerrHit` / 一米件位表）+ **同名单测**；消费落 `adventure-k-core.js` K 五处 | 模块头五要素 + 单测（conventions 门） |
| 7 保留区 | `ADV_FOREST_KEEPOUT` 追加 D3 稿 §7 的 24 行（`layer` 缺省 `'all'`，24 条均在核心域外） | K-19 保留区 r14（design-lead 裁决，不动 G-S5 簇） |
| 8 新怪入谱 | **已由 A2 完成**——本票只核 `ARENA_POWER` 两行在 `js/arena-core.js:80`（规格写的 `js/modes/arena.js` 是勘误，design-lead 另行订正） | 不重做 |
| 9 K-09 `kinds` | `['sleepy_zombie','sleepy_zombie','zombie']`，**两档同换**（Q-1 取「开发档也换」） | — |
| 10 K-11 `kinds` | P1——本票不动 | — |
| 11 存档处置 | `ADV_EDIT_SCRAP` 两行遗弃矩形（旧址 (186,232) 清成纯草地——PO 待表态 ② 缺省「纯草地」）+ 载入埋住回落（Q-3 先查既有判据，有则复用） | — |
| 12 注释与文档 | `ADV_ERUPT.WANDER_R` 注释改涌出锚口径；`docs/den-nest-design.md` §2.1 加 480 档指针；`GLOSSARY.md` 补「困困僵尸 / 荆棘仔 / 地盘标记环 / 保留区」 | GLOSSARY 词条归本票 |

## 2 裁决（design-lead 已定，不再问）

- 黑巢 (186,232) d=36 → **(66,262) 西野南麓 d=156**：只动 `ADV_NESTS[3]` 一行（经 RELOC480）；副本维度内部 / 门机制 / 涌出配额零触碰。
- 地面巢 R0 ≤40 零巢零副本；首险三级（夜课 → 第一个有名字的巢 → 第一次打不过）——**J1~J7 首险判断做成测试**（D3 稿 §3），不许只写注释。
- 新怪两只（困困僵尸 / 荆棘仔）已在 `MOB_TYPES`；第 3 只不做。
- K-19 保留区收 r14、不动 G-S5 簇；G-S5 簇不改。
- **D3 全部 480-only**：`SNAP_160` 七场景 + `SNAP_160_EXT` **不许红**（红 = 漏了档位门）。
- 480² 差分在 **D1 续作后的新世界**上再重定一次——**重定法照 D1 续作 `5692d14` 的专用锚口径，不整文件换锚**：D1 续作在六个差分文件（grove-rail / home / k-landmarks / paths / underground-dress / mine）各加了专用锚 `*_BASE_D1 = d10a3f1` 与「480² 对锚差分为空」零变化锁；你的迁巢会让这六处**预期红**——处置 = 把这六处锚常量推进到你的巢穴迁移提交（改名 `*_BASE_D3` 或保留名加注释「D3 推进」），**判据不动**；160² 差分钉 / 四矿严格递减 / 建场③ 耗时 / E-6 / 东径 / 通廊 / 37 橡逐棵 / 环带计数这些仍锚原 `T1x_BASE` 的钉**一律不许红**（红 = 你写进了未申报的世界面，先停下核对足迹）。D3 的牙 = 旧址零残留 + 新址件数 + 保留区让树计数（§10.2 的 480 钉）。
- 足迹申报表格式照 D1 续作回执（文件 / 测试名 / 重定前差分格数 / 重定后 / 一行原因）。

## 3 会红的测试（D3 稿 §10.2 逐行 + 本票补充）

- **差分断言纪律**：Node v24.13 `assert.deepStrictEqual(大数组, [], msg)` 失败路径吃光整机内存（D1 续作票已把差分测试改成 `strictEqual(x.length, 0, msg)`——你新写 / 改写的差分断言一律用 length 口径，禁用 `deepStrictEqual(x, [])` 对可能上千元素的数组）。**顺手活**：`docs/conventions.md` §7.10 已登记纪律；你触碰的测试文件（`adventure-mode` 12 / `adventure-core` 8 / `adventure-nether` 3 / `adventure-dims-core` 1 / `adventure-den` 2 / `adventure-k-core` 1 / `adventure-forecourt-build` 2 / `adventure-loot-build` 1 / `mob-look-d3` 1 等期望值为 `[]` 的 `deepStrictEqual`）一并改 `strictEqual(x.length, 0, msg)`——精确清单用 `node E:\my-craft-demo\.scratch\world-forest-redesign\design-lead\audit\scan-empty-assert.cjs <worktree 根>` 跑（不带排除参数），归零是本票收口条件之一。
- 改断言：`mob-registry.test.js`（若 A2 已改则核读数 50 / 45 / 49）；T5「普通巢距小屋单调递增」若跑 480 档 → 只数普通巢。
- 加 480 钉：`ADV_NESTS[3]` 世界 (66,262) · 守卫锚 (69,270) · 锚到西径 band 0 南缘 ≥30 · `ADV_FLATS` 黑巢行圆心 = (66,262) · 新前庭件数（翻倒灯柱 2 / 弹坑 4 / 茧 2 / 路标石 3 / 家向石 3）· 旧址零残留（x∈[181,191] × z∈[227,237] × y≥25 无黑曜石 / 圆石 / 苔石）· RELOC480 在 240/320 档不生效 · 首险 J1~J7。
- 整批重定：480² 差分六处专用锚推进（grove-rail / home / k-landmarks / paths / underground-dress / mine 的 `*_BASE_D1` → `*_BASE_D3`，见 §2）；`underground-build` / `forecourt` / `k-core` / `loot-build` 若因前庭 / K-09 迁位而红，按同法各加专用锚。
- `conventions.test.js`：新文件五要素 + 同名单测 + 黑话门 + 死链门（**会扫未跟踪文件**——入库前必过）。

## 4 纪律

- **禁跑全量 `npm test`**（design-lead 收口统一跑；本机 20 路并行打穿过 commit 三次）。只跑文件级：`node --test test/<file>.test.js`，一次一个重型 480² 文件。
- `npm run lint` 三关零错误后才许提交；注释中文；一文件一模块；`-core` 配同名单测。
- 提交拆分：① RELOC480 + 三表同量 + 480 钉；② 前庭两套布局 + K-09 标记；③ 保留区 24 行 + territory-core + 单测；④ kinds 换池 + 存档处置 + 注释 / GLOSSARY；⑤ 480² 整批重定。每段独立可回滚；逐路径 `git add`，不 add `.scratch/`、`.opencode/agents/*`。
- 截图不做（design-lead 用 `D3 稿 §5.4` / `§12.2` 机位复拍）。

## 5 回执

commit 链（hash + 一行）· §10.1 十二行逐行状态表 · 文件级测试读数（每文件 pass/total）· lint 读数 · 480² 重定足迹申报（格式照 D1 续作回执）· 会红测试处置表（改断言 / 加钉 / 重定）· Q-2 / Q-3 的工程判断与依据 · 缺口或打回（规格做不到就打回，不降规格硬交）。
