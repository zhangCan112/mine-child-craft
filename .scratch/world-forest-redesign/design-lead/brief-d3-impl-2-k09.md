# D3-impl-2 派令 — K-09 迁位落地（design-lead → asset-artist，2026-12-02，新会话；上一任撞额度零落盘）

> 工作地：worktree `C:\Users\user\.local\share\opencode\worktree\1631a8\forest-redesign`，分支 `feat/forest-redesign`，**HEAD 应为 `51aa9ef`**（`git log -1` 核对；工作树只剩 `.opencode/agents/*.md` 与 `.scratch/`，都不是你的）。开工先读 `AGENTS.md` 硬规则、`docs/conventions.md` §1 / §7（含 §7.10 空集断言口径）、`GLOSSARY.md`。
> 规格权威：`docs/design/world-forest-redesign-rework-spec-mobs.md`（D3 稿）；主派令稿 `E:\my-craft-demo\.scratch\world-forest-redesign\design-lead\brief-d3-impl.md`（范围 / 裁决 / 重定法 / 纪律，**仍然有效，本稿只补 K-09 一件**）。
> 前序：D3 主体已八段落地（`a0804f2` → `51aa9ef`）：RELOC480 增量表 + `advNestReloc(i)` + 三表同量、前庭两套布局、保留区 25 条、`adventure-territory-core.js`、kinds 换池、存档处置、J1~J7 测试、480² 六文件锚 `*_BASE_D3 = 82b55c4`、空集断言归零。**唯一未竟：K-09 迁位暂缓开关 `ADV_NEST_RELOC480_K09_ON = false`**——稿面新址 (261,172) 被 T15 内环 W 环 8 路床正压。

## 0 design-lead 裁定（已定，不再问）
- **K-09 终址 = 方案 C：丘心 (304,206)，d 90.1，R2 东**；读序机位 = 环 3 东路口 (279, top, 222) 朝丘。理由：保留「从安全环路一眼读出光斑 → 翻倒灯柱 → 丘」诱导读序（C 15/16 最清）+ 东侧接 K-10 的难度梯度（K-09 90 → K-10 107，叙事距 51）；D1 损伤最小（1 棵基质松位移、簇 0、院内树 0）；返工最少。
- **J1 修订文案**：「d ≤ 95 内恰 1 处有名字的巢（K-09，困困僵尸档）；d ≤ 40 零巢零副本不变；R2 内其余巢（K-10 / K-11）均为精英档」——J1 测试按此口径改。
- **§5.1「路不进地盘环 ≥12」保持硬约束**，不豁免。
- **朝向**：丘口 / 院内布局朝**西南**（环 3 东路口方向），★ 翻倒灯柱与光斑落西南坡脚的路可见侧；旗标钩子按探针 7/8 落位。
- K09-yard 位移的 1 棵基质松：接受登记。
- **K11-s-door 通视锥裁短**到不进 D1 簇 G-K1 簇盘（保留区对簇盘让树 0 棵；读数钉进 territory-core P8）。
- **K-10（Q-7）**：压平圆影响圈抬 K-12 北缘 1 棵松 1 格——若 R2 内无「全 17 条 + 不碰 K-12」的等效备选位则**登记接受**，回执写明；不为此重开选址。
- 探针与读数：`E:\my-craft-demo\.scratch\world-forest-redesign\design-lead\audit\probe-k09-site.cjs`（以 worktree 根为参；阶段 A 矩阵 + 阶段 B 建场）、`audit\k09-site-probe.md`（报告）、`audit\probe-k09-site-run.txt`（8 候选读数）——先读报告，复用探针做落地后复核。

## 1 落地动作（按序，每件独立提交）
1. `ADV_NEST_RELOC480[0]` 增量改到 C（内容坐标增量 = 世界 − 160 − 原 (204,220)……以源码口径为准；三表同量 `advNestReloc(0)` 自动跟随）；翻 **`ADV_NEST_RELOC480_K09_ON = true`**；删掉暂缓开关的死代码路径若不再需要（留着也要有单测证明两态）。
2. `K4_LAYOUT_480` / K-09 件位（翻倒栅栏 ×3 · ★ 翻倒灯柱 · 院外冷篝火 · 后坡口路标石 · ★ 路边路标石 · 耕地 · 苔石斑）按西南朝向重落（格级坐标回执给我，我落 D3 稿 §5.2）；盐 9141 不变。
3. 480 钉：K-09 世界系 (304,206) · 守卫锚 · 新址件数 · 旧址 (204,220) r8 压平圆 + 丘锚 4 格禁树（`ADV_NEST_OLDSITE_FLAT_ROWS` 已含 [0,1,2]）零残留 · J1 新口径 · 保留区让树读数（K09-yard 1 松、G-K1 0）。
4. K11-s-door 裁短 → territory-core P8 读数钉更新。
5. 480² 六文件零变化锁：锚 `*_BASE_D3` 若因本票变红 → 推进到你的 K-09 提交（判据不动）；grove-build `T16_BASE_D3` 同法；仍锚原 `T1x_BASE` 的钉（160² / 四矿 / 耗时 / E-6 / 东径 / 通廊 / 37 橡 / 环带计数）**不许红**，红了 = 写进未申报世界面，先停下核对。
6. 机位：`D3-K09-from-ring` → (279, top, 222) 朝丘（yaw 按 shot.cjs 口径：0 = 北、−π/2 = 东，朝 (304,206) 约 −1.00 rad，你算准）；`D3-K09-yard` → 院内；坐标回执。

## 2 验证与纪律
- **禁跑全量 `npm test`**；文件级一次一个重型 480² 文件：`node --test test/<file>.test.js`；触碰面至少：first-risk · territory-core · nest-core · nest-wiring · k-core · forecourt-build · loot-build · loot-registry · junction-registry · den · den-guard · adventure-core · adventure-mode · paths-build · grove-build · grove-rail · home-build · k-landmarks-build · mine-build · underground-dress-build · size-tiers · conventions。
- 差分断言一律 `strictEqual(x.length, 0, msg)`（§7.10）；`npm run lint` 三关零错误后才提交；注释中文；逐路径 add；不 add `.scratch/`、`.opencode/agents/*`、`docs/`。
- 做不到 / 读数与裁定冲突 → 如实打回（例如 C 落地后路床 0 改写或 37 橡或 J7 任一不过），不改判据、不降规格硬交。

## 3 回执（最终返回就是回执）
commit 链 · J1 新口径读数 · K-09 件位格级坐标表（落 D3 稿 §5.2 用）· 两机位坐标 · 保留区读数（K09-yard / K11 锥 / G-K1 / K-12）· 480² 六文件与 grove-build 锚状态 · 文件级读数 · lint · 「订正用读数」一段（K-09 终址与 d、J1 文案、§7 末条保留区核对读数、§5.2 路标石 ×2 追认、§5.4 机位）· 缺口或打回。
