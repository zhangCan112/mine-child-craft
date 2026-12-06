# A3 派令 — 松叶贴图格 T_PINE_LEAVES（84）（design-lead → asset-artist，2026-12-02）

> 工作地：worktree `C:\Users\user\.local\share\opencode\worktree\1631a8\forest-redesign`，分支 `feat/forest-redesign`（HEAD 以 `git log` 为准，应含 `9922820`）。
> 开工先读：`AGENTS.md` 硬规则 + `docs/conventions.md` §1（注释中文 / 模块头五要素）+ `GLOSSARY.md` 相关词条。

## 1 为什么要做（C 类规格勘误，design-lead 已裁）

- D1 定稿 `docs/design/world-forest-redesign-rework-spec-forest.md` §4.1「R1→R2 ① 树形：黑松出现 —— 混交 4:3:3（**锥冠深绿，与圆冠一眼分开**）」，验收机位 `D1-R2-north-path`。
- 实拍（`E:\my-craft-demo\.scratch\world-forest-redesign\design-lead\audit\shots\after-d1\A10_north_r2_fp.png`，HEAD 9922820）：R2 混交林里**松与橡一眼分不开**。根因：`js/scene-kit.js:96-114` `pine()` 落 log 5 / leaf 7，与橡树同皮；`pine()` 连 `tree()` 那种 `ids={log,leaf}` 注入口都没有。
- 定稿 §5 预算行写「图集格 0（桦 98/99 与松 7 均已登记在案）」——前提错了：**7 = 通用树叶格 T_LEAVES，不是松**。数据面松已在（探针：R2 基质 193 棵松 / 32%，R3 北 51%），差的是一张皮。
- 勘误 ⑪（design-lead 落 D1 定稿 §7）：图集格 0 → **1**（7/20 → 8/20）；新方块 0 → **1**（`B_PINE_LEAVES`，**归工程票接线，不归本票**）。

## 2 交付面（只碰两文件 + 一张预览图）

| # | 文件 | 做什么 |
|---|---|---|
| 1 | `js/texture-atlas.js` | `const T_PINE_LEAVES = 84;`（紧接 `T_WATER_STILL = 83` 之后，注释写明用途与来源票 A3）+ `PAINTERS[T_PINE_LEAVES]` 画师（规格见 §3）。count 由 `PAINTERS.length` 自动 84 → 85；模块头与 :47 行「最高格号 / 余量」注释同步。**不接 BLOCKS layout**（`layout.tiles[B_PINE_LEAVES]` 映射行随方块定义归工程票——同 A1「只供格不接线」口径）。 |
| 2 | `test/texture-atlas.test.js` | 新格像素钉（见 §4）+ 该文件 **count 84 → 85 全部同步**（现 5 处：:81 / :1043 与 :1058 / :1801 与 :1812 / :1868 / :2225 与 :2227——行号以现文件 grep `84` 为准，一处不漏；断言文案里的「PAINTERS 0~83 连续」改「0~84 连续, 84=A3 松叶」）。 |
| 3 | 预览图 | 8× 放大 PNG 四格并排：`T_LEAVES(9)` · `T_PINE_LEAVES(84)` · 桦叶 `79` · `T_SNOWY_LEAVES(53)`，落 `E:\my-craft-demo\.scratch\world-forest-redesign\design-lead\assets\pine-leaf-candidates.png`；脚本由 `…\design-lead\assets\make-water-candidates-png.cjs` 改出，名 `make-pine-leaf-png.cjs` 同目录（可复现）。**不入库**。 |

## 3 画师规格（尺寸 / 像素基线 / 色板 / 确定性）

- **尺寸**：16×16，单状态（无变体）。
- **像素基线 = T_LEAVES 同构**（`texture-atlas.js:284-288`）：`noiseFill(px, rng, 底色, 0.14)` 强噪叶团 → 10 粒深斑（随机位）→ 9 粒透明孔洞（`setP(...,[0,0,0],0)`，alpha 口径与 T_LEAVES 逐字相同）。孔洞数 / 噪幅 / 斑数三者与 T_LEAVES **相等**，只换色。
- **色板推导式（确定性，不许目测调色）**：以 T_LEAVES 的底色 `[51,128,56]` 与深斑 `[34,96,40]` 为基，同一变换：
  - HSL：**明度 L × 0.75（−25%）、色相 H +12°（绿 → 蓝绿，读「黑松 / 冷」）、饱和度 S 不变**；
  - 回执写出两组 RGB（取整）与 hex，并写出变换前后 HSL 三元组备核。
  - 若 +12° 后出现 R 分量 ≥ G 分量（偏红）即错，回炉；零红色像素（R ≤ 60 且 R < G）。
- **确定性**：画师盐固定（同 T_LEAVES 的 `rng` 口径，零 `Math.random`）；两次 `paintAll()` 该格逐字节相等（钉成测试）。
- **可辨性硬线**：T_PINE_LEAVES vs T_LEAVES 逐像素 RGB 曼哈顿距离**均值 ≥ 30**（A1 水贴图「可辨性」同款口径）；vs 桦叶 79 同样 ≥ 30。
- 版权：自绘（程序化），不搬运任何官方像素；CREDITS 注「派生自 T_LEAVES 画师，A3 自绘」。

## 4 测试（只跑文件级）

- 新 test 块（照 `:2225` 起 A1「count 基线(A1 续)」块的写法）：尺寸 16×16 / 底色 hex ±8 / 深斑色 / 孔洞数 = 9 / 零红 / 两次画相等 / 可辨性两条（vs 9、vs 79）/ 不接线（`layout.tiles` 无 B_PINE_LEAVES 键——键还不存在就断言 `Object.values(layout.tiles)` 不含 84）。
- **只跑** `node --test test/texture-atlas.test.js`；`npx eslint js/texture-atlas.js test/texture-atlas.test.js` 零错误。
- **禁跑全量 `npm test`**（design-lead 收口统一跑——本机 commit 上限已被 20 路并行打穿三次，整文件 :1:1 崩全是噪声）。

## 5 不动的东西（并发边界）

- `test/adventure-grove-build.test.js` / `test/adventure-mine-build.test.js` 的 `count 84` 断言（:162 / :180 与 :297）——归 D1 实现续作票同步，本票不碰（它会红一小会儿，预期内）。
- `js/config.js`（新方块 `B_PINE_LEAVES`）、`js/scene-kit.js`（`pine()` ids 注入）、`js/adventure-core.js`（三处 pine 调用传皮）——工程接线，不归本票。
- 覆雪松 `T_SNOWY_LEAVES(53)` 与 `pineSnowy` 路径一律不动。
- 不 add `.scratch/`、`.opencode/agents/*`（含他线未提交改动）；逐路径 `git add` 两文件。

## 6 回执（最终返回就是回执）

commit hash · 色板 hex（底 / 斑）与 HSL 变换读数 · 预览图路径 · 文件级测试读数（通过 / 总数）· lint 读数 · 可辨性两条实测均值 · 缺口或打回（规格做不到就如实打回，不降规格硬交）。
