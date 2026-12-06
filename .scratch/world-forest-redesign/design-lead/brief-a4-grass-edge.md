# A4 追令 — 草侧贴图 T_GRASS_SIDE（格 1）草沿加厚（design-lead → asset-artist，接 A3 同会话追令）

> 工作地同 A3。规格出处：D2 定稿 `docs/design/world-forest-redesign-rework-spec-landmarks.md` §6 B1（原文：顶 3 行草皮 → **5 行**，第 6 行「牙齿」概率 0.45 → 0.7）。PO 问题 ③ 缺省「做」，施工按缺省走；PO 若选「不做」由 design-lead 回滚本提交。

## 交付面（只碰两文件 + 预览）

| # | 文件 | 做什么 |
|---|---|---|
| 1 | `js/texture-atlas.js` :218 `PAINTERS[T_GRASS_SIDE]` | `for (let y=0; y<3; y++)` → `y<5`（顶 5 行草皮，带噪口径不变 `v = 1 ± 0.08`）；牙齿行 `setP(px, x, 3, …)` → `setP(px, x, 5, …)`，概率 `rng() < 0.45` → `< 0.7`。注释「顶 3 行草皮」→「顶 5 行草皮（D2 §6 B1 草沿加厚，审查 #11 台阶泥疤缓解）」。**零新格**（count 不变）。 |
| 2 | `test/texture-atlas.test.js` | 既有 T_GRASS_SIDE 像素钉若有「顶 3 行 / 第 4 行牙齿」断言 → 改 5 行 / 第 6 行；加一例：第 0~4 行全为草绿（R<G 且 G≥150）、第 5 行草绿像素数 8~14（16 列 × 0.7 期望 11.2，±3 容差按实际盐落钉）、第 6 行起零草绿；两次画相等。 |
| 3 | 预览 | 8× 放大并排：改前（`git show HEAD:js/texture-atlas.js` 画师口径手绘或直接截 before 图）· 改后 → `E:\my-craft-demo\.scratch\world-forest-redesign\design-lead\assets\grass-side-before-after.png`。 |

## 纪律（同 A3）

只跑 `node --test test/texture-atlas.test.js` + `npx eslint` 两文件；禁全量；逐路径 add；独立提交「改造 A4 草沿加厚: T_GRASS_SIDE 顶 3→5 行 + 牙齿 0.45→0.7（D2 §6 B1, PO ③ 缺省做）」；回执：hash · 牙齿实测数 · 测试 / lint 读数 · 预览图路径。
