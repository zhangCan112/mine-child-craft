# T-HARDEN-2 派令 — 空集断言防爆第二批（design-lead → asset-artist，2026-12-02；**等 D1 续作落地后才派**，与 D3 实现并行）

> 工作地：worktree `C:\Users\user\.local\share\opencode\worktree\1631a8\forest-redesign`，分支 `feat/forest-redesign`。开工先读 `AGENTS.md` 硬规则、`docs/conventions.md` **§7.10 空集断言口径**（T-HARDEN 第一批登记的纪律）。纯测试文件改动，零 js/ 改动。

## 1 背景
第一批 `1c25193` 改了 20 文件 82 处；精确解析器（`E:\my-craft-demo\.scratch\world-forest-redesign\design-lead\audit\scan-empty-assert.cjs`，括号配平取第 2 个顶层参数 === `[]`）复核全仓期望值为 `[]` 的 `deepStrictEqual` ≈300 处。本票覆盖**剩余的全部**，除 D3 实现票会改的文件（黑名单，D3 票顺手改）。

## 2 改法（同第一批，机械等价）
`assert.deepStrictEqual(X, [], msg)` → `assert.strictEqual(X.length, 0, msg)`；`X` 恒为数组逐处核（否则 `assert.ok(Array.isArray(X) && X.length === 0, msg)` 单列回执）；消息字串不动；禁改断言语义。**跑一遍解析器拿精确清单**：`node <audit>\scan-empty-assert.cjs <worktree 根> "adventure-mode|adventure-nether|adventure-dims-core|adventure-den\.|adventure-core\.|adventure-k-core|adventure-forecourt|adventure-loot-build|mob-look-d3|mob-registry"`——它输出的就是你的白名单（预期 ≈49 文件 / ≈169 处；以实跑为准）。

## 3 黑名单（D3 实现票在改，碰了必撞）
`adventure-mode` · `adventure-nether` · `adventure-dims-core` · `adventure-den` · `adventure-core` · `adventure-k-core` · `adventure-forecourt-build` · `adventure-loot-build` · `mob-look-d3` · `mob-registry` · 一切 `js/` · `docs/` · `.opencode/` · `.scratch/`。

## 4 验证与提交
- 一次一个文件 `node --test test/<file>.test.js`（都是轻量单测），全绿才进下一个；**禁跑全量**。
- `npm run lint` 三关零错误后提交；一个提交：「测试加固第二批: 空集断言 deepStrictEqual(x, []) → strictEqual(x.length, 0) N 文件 M 处(精确解析器口径, scan-empty-assert.cjs)」；逐路径 add。
- 跑一遍解析器（无排除）把**剩余清单**抄进回执——剩余应只剩黑名单内的 ~31 处（归 D3 票）。

## 5 回执
commit hash · 改动表（文件 / 处数 / 每文件 pass/total）· `Array.isArray` 兜底处 · 解析器剩余清单（应全在黑名单内）· lint 读数 · 缺口或打回。
