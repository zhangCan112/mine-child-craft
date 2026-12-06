# D2-impl 派令 — 地标·出生·路径·水面 落地（design-lead → asset-artist，2026-12-02；**等 D3 收口后才派**）

> 工作地：worktree `C:\Users\user\.local\share\opencode\worktree\1631a8\forest-redesign`，分支 `feat/forest-redesign`。开工先读 `AGENTS.md` 硬规则、`docs/conventions.md` §1、`GLOSSARY.md`。
> 规格权威：`docs/design/world-forest-redesign-rework-spec-landmarks.md`（下称 D2 稿，521 行）——**只按它施工，不另设计**。总索引 `docs/design/world-forest-redesign-rework-spec.md`。
> 前序：D1 林相地形 + D1 续作（松叶接线）、D3 巢穴迁移 均已入库（见 `git log`）；A1 水贴图三格 81~83 已在集（`0fa93cf`）；A3 松叶格 84 / A4 草沿加厚 已在集（见 `git log`）。

## 1 范围（D2 稿 §9.1 落点表逐行）

| D2 稿 | 做 | 裁决 / 边界 |
|---|---|---|
| §2.1 风车 | 帆板 2×4 直写 20 格、肋改原木、清树走 K 表（`layer:'newland'`） | 叶片静态（P-1 parked） |
| §2.2 望塔 | 嵌平基座环 / 圆石台 / 隅石 / 窗洞 / 门框 / 门楣灯棚 | 垛口 / 护沿 / 角柱 / 火把不碰 |
| §2.3 两坑头 | 头架 v2 / 枕木轨床 / 翻倒灯柱 | — |
| §2.4 山洞口 | 小丘 + 门架 + 矮栅栏；删那条 `SceneKit.fill`；补掏两格 | 隧道净空原样 |
| §2.5 湖岸 / 南池 | 栈桥抬 y25、灯柱、撤两小柱六片叶、垂柳 W1/W2；新增南池组码头 + W3 | — |
| §3 出生 | `ADV_SPAWN` → (218.5, 25, 233.5) 面北；三到达口自动一致 | 硬编码 221.5/236.5 的测试改引常量 |
| §4.1 小径 | 脊线 + 点肩（`cobble: spine \|\| (x+z)%2===0`），两处写者同改 | PO 缺省 A 案 |
| §4.2 踩出的道 | 1 宽脊 + 每 3 格一点（`dirt: spine \|\| 长轴%3===0`） | — |
| §4.3 灯柱 | `ADV_LAMPS` 9 → 17；`[62,13]` → `[64,13]` | — |
| §5 水面 | **缺省 (a) 不透明接线格 82 W-B**：`layout.tiles[B_WATER] = T_WATER_DEEP` 一行 + `mesh-core.js` 流体分支显式路由（≈12 行、零材质改、一行回退）；岩浆 `S` 不动；`atlasMat` / `BLOCKS[B_WATER]` / `prefab-kit` 不改 | 唯一引擎触点——通用路由，不违「引擎不知玩法」；跨模式回归（竞技场 / 下界 / 镇 / 机器人关水色统一蓝）已如实进 PO 问题 ④ |
| §7.2 保留区 15 行 | `ADV_FOREST_KEEPOUT` 追加 D2 段，`layer:'newland'`（`advKeepoutHit(x,z,scope,layer)` 已落地 `733e8ff`） | **「核区 37 棵逐棵不动」必须保持绿**——红 = K 挂接没走 layer，退回 |

## 2 会红的测试（D2 稿 §9.2 逐行 + 本票补充）

- **来自 D3 落地的两处接口（必读）**：① D3 回执 Q-6：黑巢旧址 (186,232) 回自然地面后，**西径 K 段 x∈[165,185] 地表 −1（363 格高度变化）**——你改踩出的道 / 小径皮与灯柱位时按新地表复核，`paths-build` 的「三处新旧同 y 比对」已被 D3 改成「按各世界自身地表顶」，沿用该口径；② K-09 新巢（R1 外沿、内环 W 环 8 路段旁，终址见 D3 续作提交）的**丘足印与路床零重叠**是迁位前提——你**不改路网（`ADV_ROADS` 零改动）**，若你的路径语言改动（脊线 / 点肩判据）会让某格路床落进 K-09 足印，停下回报而不是挪巢。

- **差分断言纪律**：Node v24.13 `assert.deepStrictEqual(大数组, [], msg)` 失败路径吃光整机内存（D1 续作票已把差分测试改成 `strictEqual(x.length, 0, msg)`——你新写 / 改写的差分断言一律用 length 口径，禁用 `deepStrictEqual(x, [])` 对可能上千元素的数组；SNAP_160 前滚时尤其注意）。
- **SNAP_160 七场景整组前滚是预期红**（出生 / 望塔 / 山洞 / 家内小径落在 160² 开发档——三份定稿只有 D2 动开发档）：按 D2 稿坐标重定快照，并在回执里逐场景写明「改了哪些格、为什么」。
- 改断言：`adventure-core.test.js`（ADV_SPAWN / 小丘 r3 / 望塔环墙 / 小径奇偶）· `adventure-paths-core.test.js`（「直段奇格零写」→「脊线列全写、非脊线列奇格零写」；dirt 判据；`ADV_LAMPS` 长度）· `adventure-mode.test.js` / `adventure-maps-core.test.js`（改引常量）· `texture-atlas.test.js`（`B_WATER → 82`；count 按 A3/A4 后的值）· `mesh-core.test.js` / `voxel.test.js`（流体分支：注入真实 `ATLAS_LAYOUT` 时水面 G → A 通道；无布局仍 G；岩浆仍 S；**补三条不变断言**：同流体剔面 / 8/9 水面高 / 沙邻剔侧面）。
- 前滚差分：`adventure-home-build` / `adventure-k-core` / `adventure-paths-build`（路床差分 + 灯柱 9→17 + K 表行数）；loot 差分基线零变化（三只箱坐标不动）。
- 480² 差分在 **D3 重定后的世界**上再重定：照专用锚推进法——六文件（grove-rail / home / k-landmarks / paths / underground-dress / mine）现锚 `*_BASE_D3 = 82b55c4` + grove-build `T16_BASE_D3` 零变化锁，你的改动会**预期红** → 处置只是把锚常量推进到你的提交（改名 `*_BASE_D2` 或加注释），判据不动；仍锚原 `T1x_BASE` 的 160² 钉 / 四矿递减 / E-6 / 东径 / 通廊 / 37 橡 / 环带计数里，**会被你合法改动的只有 SNAP_160 七场景 + 家内小径相关**，其余红了 = 写进未申报世界面，先停下核对。
- §9.3 施工自检六条做成断言或探针读数进回执（出生点净空 + 相机实距 ≈3.2、四窗洞背后空气、山洞口净空有顶、栈桥下面数零增、水面全在图集通道 / glass 零水面 / 岩浆仍 S / 面数与接线前相等）。

## 3 纪律

- **禁跑全量 `npm test`**（design-lead 收口统一跑）。只跑文件级，一次一个重型 480² 文件。
- `npm run lint` 三关零错误后才提交；叙事段 ≤15 行（k-core / paths-core 注释增长时下沉 GLOSSARY 与就地短注）；注释中文。
- 提交拆分：① 地标配方五处（风车 / 望塔 / 两坑 / 山洞口 / 湖岸南池）；② 出生 + 路径语言 + 灯柱 + 保留区 15 行；③ 水面接线；④ SNAP_160 前滚 + 480² 重定。每段独立可回滚；逐路径 `git add`，不 add `.scratch/`、`.opencode/agents/*`。
- 截图不做（design-lead 用 `.scratch/world-forest-redesign/d2/poses-d2.json` 与 `poses-accept.json` 复拍）。

## 4 回执

commit 链 · §9.1 逐行状态表 · 文件级测试读数 · lint 读数 · SNAP_160 前滚逐场景说明 · 480² 重定足迹申报 · §9.3 六条读数 · 水 (a) 跨模式回归实测（竞技场 / 下界 / 镇 / 机器人关各一句）· 缺口或打回（规格做不到就打回，不降规格硬交）。
