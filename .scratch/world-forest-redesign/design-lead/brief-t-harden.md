# T-HARDEN 派令 — 差分断言防爆全仓扫尾（design-lead → asset-artist，2026-12-02；与 D1 续作并行，**只碰白名单文件**）

> 工作地：worktree `C:\Users\user\.local\share\opencode\worktree\1631a8\forest-redesign`，分支 `feat/forest-redesign`。开工先读 `AGENTS.md` 硬规则、`docs/conventions.md` §7（测试纪律）。**纯测试文件改动，零 js/ 改动。**

## 1 根因（design-lead 已定位并复现）
Node v24.13 的 `assert.deepStrictEqual(大数组, [], msg)` **失败路径吃光整机内存**：139,555 元素的 `[[x,y,z],…]` 对 `[]` 断言，12 s 涨到 90 GB commit 后 `RangeError: Array buffer allocation failed`（复现：`E:\my-craft-demo\.scratch\world-forest-redesign\design-lead\audit\repro-deepstrictexplode.js`）。本仓库 76 处同模式；任何一处将来以大数组失败就会打穿整机。PO 令 C4 下设计线全权自办（SM 已知会：工程线已封箱，勿等）。

## 2 改法（机械等价）
`assert.deepStrictEqual(X, [], msg)` → **`assert.strictEqual(X.length, 0, msg)`**。
- 前提核对：每处确认 `X` 恒为数组（看它的构造：`[]` / `.filter` / `.map` / `[...__oob]` / `w.run(...)` 返回数组等）。若某处 `X` 可能为 `undefined` / `null` / 非数组，改成 `assert.ok(Array.isArray(X) && X.length === 0, msg)` 并在回执里单列。
- 消息字串不动（本就带 `slice(0, 8)` 样本与总数）；若消息没带总数，补 `+ ' 实 ' + X.length`。
- 一行处即改；多行调用保持原缩进。
- 禁改断言语义（不许把「零容忍」改成「≤N」）。

## 3 文件白名单（**只许碰这些**；其余归 D1 续作票，碰了就撞写）
```
test/adventure-den-guard.test.js            (:52)
test/adventure-loot-registry.test.js        (:241)
test/adventure-underground-core.test.js     (:649 :893)
test/button-icons.test.js                   (:228)
test/cascade-core.test.js                   (:426 :448 :501 :517)
test/conventions.test.js                    (:646 :935)
test/demo-entry.test.js                     (:90 :181)
test/demo-lod-mesh-core.test.js             (:438)
test/demo-ratio-entry.test.js               (:57 :99)
test/drops.test.js                          (:400 :415)
test/fluid-core.test.js                     (:384)
test/item-hint-registry.test.js             (:31)
test/light-core.test.js                     (:427)
test/mesh-core.test.js                      (:1139 :1289 :1387 :1510 :1560 :1580 :1602)
test/mode-kit.test.js                       (:2374)
test/place-kit.test.js                      (:1065)
test/shape-core.test.js                     (:379)
test/town-npc-look.test.js                  (:398)
test/updraft-core.test.js                   (:276 :602 :673 :734)
test/voxel.test.js                          (:271 :287 :321 :430 :604 :679 :700 :728 :750 :791 :841 :901 :931 :963 :995)
```
行号是 design-lead grep 时的位置，以现文件为准；每个白名单文件内再 grep `deepStrictEqual(` 全部过一遍，凡期望值是 `[]` 的都改。
**黑名单（别人在改，碰了必撞）**：`adventure-paths-build` / `adventure-grove-build` / `adventure-grove-rail` / `adventure-home-build` / `adventure-k-landmarks-build` / `adventure-mine-build` / `adventure-forecourt-build` / `adventure-underground-build` / `adventure-underground-dress-build` / `adventure-k-core` / `size-tiers` / `adventure-core` / `scene-kit` / `texture-atlas` / `config` 相关测试，以及一切 `js/`、`docs/`、`.opencode/`、`.scratch/`。

## 4 验证与提交
- 每改一个文件跑一次 `node --test test/<file>.test.js`（都是轻量单测，一次一个）；全绿才进下一个；任何一个红了 = 改坏了断言口径，修到绿。
- `npx eslint test/<改动文件>` 零错误；`npm run lint` 三关零错误后提交。
- **禁跑全量 `npm test`**。
- 一个提交：「测试加固: deepStrictEqual(x, []) 大数组失败路径吃光内存(Node 24) → strictEqual(x.length, 0), 22 文件 N 处(design-lead 根因复现 audit/repro-deepstrictexplode.js)」。逐路径 `git add` 白名单文件。
- 另在 `docs/conventions.md` §7 **加一条**纪律（≤3 行）：「空集断言用 `strictEqual(x.length, 0, msg)`；`deepStrictEqual(x, [])` 在 Node 24 对大数组的失败路径会吃光内存（2026-12-02 实测 139k 元素 → 90 GB）」——这是本票唯一允许碰的 docs 文件；改完跑 `node --test test/conventions.test.js`（黑话门 / 死链门）确认绿。
- 回执：commit hash · 改动表（文件 / 处数 / 每文件 pass/total）· `Array.isArray` 兜底的处（若有）· conventions.md 新条原文 · lint 读数。
