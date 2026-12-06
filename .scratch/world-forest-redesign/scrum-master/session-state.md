# SM 会话状态快照 — 主世界森林重规划批次（2026-11-29，压缩前落盘）

> 本文件是 scrum-master 会话的上下文恢复包：压缩后/新会话读此一件 + GLOSSARY 检索即可接续。工具搭建过程已省略，只需知道结论与指针。

## 主任务（进行中）
**主世界（home 维度 480×480）森林场景重规划**——PO 口径：设计师主导、先创意后架构、全程不咨询 PO、要惊喜。
- 现流程：design-lead 主导设计阶段，七步 = 总纲(卡片M)→把关→四分区(并发2)→把关→合稿定稿→终判→交接；进行中，派发底稿 `.scratch/world-forest-redesign/design-lead/brief.md`。
- **定稿后接续路径**：design-lead 会 handoff_to 回 scrum-master（prompt 带三指针：设计稿 docs/design/world-forest-redesign-spec.md +「设计已定稿，进入施工」+ 素材需求清单位置）→ 本岗判型派 architect 出实现拆解 → engineer-manager 排期施工（tdd-engineer 逐票）→ reviewer → 合并收口。**交接注记**：handoff 落的是新 SM 会话；流量锚点链（01:50 班）绑在本会话 ses_ddabad752ffe3iTz7P3kWfmPmj，交接后默认链留本会话续班（本会话=哨兵值守岗），主任务走新会话，两不误；若要迁移由当班 SM 重排 to.session 并改 RUNBOOK §0 消费方。
- 背景交接文（需求全量/现状指针/红线）：`.scratch/handoffs/2026-11-29-forest-redesign-design-phase.md`。

## 变更账本（PO 三条直令，全已登记背书）
`.scratch/world-forest-redesign/scrum-master/changes.md`：C1 难度数值放宽（距离分档+读得出+有上限；硬红线不松）/ C2 黑巢地上怪物重排（丘体/副本内部/巢穴之门不动）/ C3 死亡救援（救护小狗抬回+血5点+饥饿减半；**实现批次须修订 MISSION/GLOSSARY 并立 ADR**；挂点 AdventureProfile.death 'home' 缝）。

## 流量锚点（PO 设立，SM 常设职责）
- 协议与红线已固化：`.opencode/agents/scrum-master.md` §流量锚点纪律 + `.scratch/quota-sentinel/RUNBOOK.md`。
- **当前班（12-01 08:05 核对，值守已不在本会话）**：11-30 01:50 班触发前被改挂（本会话原班 aut_227576c1 撤→aut_2279b7b14 改挂封箱 SM ses_dd8767，该班传输层断档迟到 10:02 补发）；11-30 12:07 TAKEOVER 正式移交 engineer-manager（ses_dd55d8583，森林施工当班）；其后 15:06/20:06/12-01 02:57 各班由在岗会话轮值，log 全程 WAKE-REARM 留痕。12-01 07:58~08:04 有过 6 分钟瞬时 429（非窗口耗尽），恢复由当班线处理并叫醒本会话协办通报。**现值（08:05）**：quota-reset-retry active 08:11:55 → 到点重排 12:58，均在 engineer-manager 名下；本会话退居二线，不再主动排班（同名双班纪律），relay「scrum-master」线可达作通信备份。
- 到点处置：RUNBOOK §3（探针 200 → relay 叫醒全队 → 从刷新的 nextWakeAt 重排下一班；仍 429 → 只排 +10min 一次性重试）。
- 关键件：probe.ps1（探针+页面读一体）/ state.json（resetTime/nextWakeAt/pctUsed）/ browser/edge-default-copy（登录态副本，勿删勿提交）。

## 设计进度同步（11-29 13:29 / 17:00 两轮收，design-lead 群发）
- **设计阶段收官（11-29 深夜 → 11-30 凌晨）**：R3 终判过，**定稿=docs/design/ 六文件**（主稿+四附录+救护过渡 death-rescue-transition-visual-spec.md）；终态字节全量 npm test 3384=3383 pass/0 fail/1 skip+lint 0（design-lead 亲跑一次、本岗落库前独立复核一次，双验证一致）。handoff_to 已发并**已被新 SM 会话接手**——定稿已由新会话落库 **be6723b**（消息含 R-G1~R-G12/P0-P2/E·D·P 转呈口径，比本岗代拟更全；本岗重复 commit 空转无害，施工排期归新会话）。23:00 催办班已撤。**P-1 追认：relay ask_user 已发起、超时未答（PO 夜间离席）**→ 按设计降级案自动生效（静态叶片+顶灯+夜态灯点），P0/P1 不依赖；问询已转本会话回复+账本，PO 回复即裁、无需重开流程。素材清单=主稿 §10.4；工程判型转呈=§11.1~11.3（E-1~E-18/D-1~D-3/P-1~P-5）。把关记录：`.scratch/world-forest-redesign/design-lead/{register,gate-check}.md`。
- **交付物形态（设计线自定，交接后按文件集立票）**：主稿 `docs/design/world-forest-redesign-spec.md`（修订版总纲+「死亡与回家」+八张总表[怪物分布/宝箱落点/资源预算/素材需求/行为面候选/参数占位/红线偏离/存量处置]+施工分期，自足可施工）；四分区稿 K/N/S/U 各 125~165KB 作**附录文件**原样落 `docs/design/`（后缀 -core/-north/-south/-underground，主稿逐节链接，免转抄 540KB）。**docs/README.md「设计权威」索引行设计线不改** → 施工批次微票（与 eslint 豁免同批）。
- **工程判型项预览（随定稿正式转呈，architect 输入）**：① voxel.js land 事件落地不补采流体，1 格深水免摔伤依赖帧率（20fps 失败 ~67%），设计已定水垫 3 格深不依赖修复，修否=工程判（修则全游戏凡 1 格深水落点受益）；② distHome 是 xz 平面距离，巢守可沿竖井追到地表口（A-N-MINE/A-S-MINE/U-09），设计只写后果（止损=回手关门），竖井加否「追不上」口径=工程判；③ R-G9 锁定带屏障背面禁入（含空中）=新行为面（薄规则扩展，P1 随天空层件同批）；④ K 稿自列「需工程裁 10 条」（K-19 的 ADV_NESTS 追加方式与 480-only 条件、望塔储物箱 51→72 内容账、篝火气柱超世界顶 y47 行为等），全文随定稿转呈。
- **新设计口径（第二轮，进主稿）**：R-G10 巢穴难度档=地表与浅层巢取环带档、地下巢取地层档；R-G11 通廊高度约束不适用路径家具（灯柱/路标石/家向石/冷篝火）但落点走廊仍禁高于 1 格件；R-G12 R0~R2 步行可达高台顶须有自动跳不过的护沿，R3 豁免但须登记落差与摔伤点数。
- **两条全项目口径（把关中裁定，改工程估量，合稿写进总纲）**：
  1. 巢守首刷改「**近场首刷 + 远场卸载**」（原「进场即刷到存量」与全局敌对 ≤18 对不上，19 巢位常驻 70~90 只超编）。R-04 改动面多一块：adventure-core 巢位行 + modes/adventure 首刷/卸载；参数初值近场 48 / 远场 64，iPad 5 实机回填。
  2. 敞口竖井防坠：触屏默认开自动跳（`PLAYER.autoJump = IS_TOUCH`），1 格沿拦不住孩子；摔伤走 advEnvHurt 原值直扣、**不经 ADV_DMG_CAP**（(落差−3)×1，满血 30）；井口 ≥2 格高；R0~R1 内默认封井。
- **Lint 潜伏雷**：`eslint .` 不豁免 `.scratch/`，别的会话落盘的脚本会让 `npm run lint` 变红（U 稿实操踩过）。本岗已验证 11-29 13:29 main **全量绿**（哨兵 .cjs 未触发，属潜伏非现役阻塞）。处置分工：合稿前 design-lead 让合稿方跑全量自查（有红先查 .scratch）；**永久修复（eslint ignore `.scratch/` 等）由本岗挂进施工批次首批派单**——见待办节奏。

## 通信
relay 群 `design-sync`：11-30 起被施工线复用（founder 已非本会话），在册两线：**engineer-manager**（森林施工当班，兼哨兵值守）+ **scrum-master**（可达本会话，通信备份）。设计线（design-lead）已闭卷无线。PO 决策通道：P-1 待答（changes.md P-1 节为归档处）。

## 待办节奏（12-01 08:05 更新）
1. ~~等定稿交接~~ 已完成（handoff 新会话承接施工排期，定稿落库 be6723b）；
2. 两条微票（eslint 豁免 `.scratch/`、README 索引行）随交接移交施工线——**12-01 08:1x 已验：未落地**（eslint.config.mjs ignores 无 `.scratch`，README 的 M 全是 menu-ui 线改动），已提醒当班 engineer-manager 对账票图；潜伏雷仍活（夜里全绿纯属各会话 scratch 写得干净）；
3. **锚点值守已移交** engineer-manager（见流量锚点节），本会话不再排班，仅被动协办通报；
4. P-1 风车追认待 PO 回复（changes.md P-1 节归档），答复后记档并按需转告施工线。
