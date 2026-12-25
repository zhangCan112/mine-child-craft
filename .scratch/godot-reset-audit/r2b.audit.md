# R2b 审计报告 · 音频与 TTS / UI 外壳与过场 / 像素图标工坊

> 审计员：aud-platform · 2026-12-02 · 对象：`docs/godot-reset/requirements/r2b-audio-tts-ui-shell-icons.md`
> 结果：抽查 25 条（✅20 / ⚠️4 / ❌1）· 修正 13 处 · 新增 2 条（§7 Q9/Q10，无新 FR）· §6 移动 1 条 · 调级 0 条

## 1. 抽查表

| ID | 结论 | 核对说明（来源均亲自打开） |
|---|---|---|
| FR-004 | ⚠️ | 上限 `js/audio.js:123` `IS_TOUCH ? 8 : 12` ✅；但"仪式音（升级/胜利）豁免冷却"只对了一半：`js/audio-registry.js` win/gate_unlock/praise_jingle coolMs=0，**升级 level(:51)/gem(:52) 仍 60ms**——已修正并立 Q9 |
| FR-005 | ✅ | `js/audio-core.js:19-28` AUDIO_MIX music .30/.25 · sfx .9/.8 · master .8；`audio.js:326-330` 引擎触屏 g0/gk 减半 |
| FR-009 / Q1 | ✅ | `audio-core.js:34-38` SCHED 现值 `menuDelay [800,2000]` / `afterTrack [4000,10000]` / `afterMood [1500,4000]`，注释 :31-32 明记 2026-10-27 由 5~30s/60~180s/15~45s 缩短；GLOSSARY.md:88 确仍写旧值；**spec §63 也已同步新值** → 代码+spec 一致，GLOSSARY 单方过期。**现行需求口径=缩短后区间**（用户反馈驱动，且 spec 为权威文档） |
| FR-010 | ⚠️ | none 不止专注营：`js/mode-registry.js:25-32` focus/math/robot/showroom 四模式 mood='none'，spec §69 "专注/数学/体验馆=none"——已修正 |
| FR-012 | ✅ | `audio-core.js:184-192` musicBusTarget：`target > duck ? target*volMul : min(baseGain*volMul, target)` 只降不升；duck .08/.25s/.8s |
| FR-013 / Q7 | ✅ | `js/speech.js` 全读：`typeof speechSynthesis !== 'undefined' ? speechSynthesis : null`(:85-86)；`:48` synthesis 缺席 speak 直接返回；`:73` try/catch 吞异常；`:36` zh-CN→zh→null 三级挑声；**零降级、无文字兜底触发链**——已补入 FR-013 备注与 Q7 |
| FR-014/015 | ✅ | `js/audio-vol-ui.js:30-46` 两滑杆 0..1、muted 类、localStorage 直存"不进 SyncDB" |
| FR-016 | ✅ | `audio.js:31-106` 常驻 pointerdown/touchstart/keydown；'interrupted' 同 suspended 走 resume；visibilitychange 回前台 resume |
| FR-017 | ✅ | `audio.js:297-334` 基频 120+q*130 → 120~250Hz；q≤0 → lv=0 零速无声（2026-10-23 用户实测注释） |
| FR-018 | ⚠️ | ADR 0003 ✅ CC0 红线/≤25MB/loudnorm I=−21 TP=−2；但 §2 "107 m4a ≈8.63MB" 混了两个快照：ADR 写 103 文件≈8.63MB，实测 `assets/audio` 107 m4a ≈**9.1MB**——已修正 |
| FR-019 | ✅ | GLOSSARY「声音清单注册表」:84-85 字面量扫描+CREDITS 双向覆盖；spec Testing Decisions |
| FR-020 | ✅ | `docs/menu-ui-design.md §2.2` 悬停 650ms TTS、移出取消；§5 悬停不做音效 |
| FR-024~028 | ✅ | `js/mode-kit.js:1886-1963` mkMode：applyChrome(1888-1895) 不还原、KeyB→uiPause(1917)、onVoidFall→mkLastSpawn(1935-1938)、onPageHide(1946)、HUD 100ms 节流+内容比对(1951-1959) |
| FR-029 | ✅ | `mode-kit.js:498-517` mkPanelShell：遮罩/头部/✕/Esc/开合只 show-hide/refresh 只重画内容 |
| FR-030/031 | ✅ | U6 稿 §2.4 表 ENTRY E1–E4、§2.3 表 SKIN/TILE/COPY（13 飘块、31%–68% 留空、clamp(64px,17vh,120px)、对比度全 ≥4.5:1）；`transition-page-core.js:21-63` 三表一致 |
| FR-032 | ⚠️ | MOTION 数值全对，但"揭幕全程 ≤1s"是典型值（闸 250+格片 750，U6 :321）；闸达 600ms 硬上限时最坏 ≈1.35s——已加注 |
| FR-033~037 | ✅ | U6 §2.2 R4/R5/R6、§2.7 输入/减弱动效/层级(35/20/30/40/45/60)/声音行、验收 A7–A11 |
| FR-038/039/041 | ✅ | `js/button-icons.js:2-24` D13 版权口径；`mc-button-icons-research.md §4` 总纲六条、§1 暖黄选中框有意偏离；`pixel-pipeline-design.md §2` 理由 2 "同题材不同画是故意的" |
| Q5 | ✅ | U6 §2.6/§5.3：X1/X2 不纳入，"PO 2026-11-27 选只套回家按钮" |
| Q6 | ❌ | 引文错字：原文"正在铺方块，**稍等**一下哦"，文件写成"稍**有**一下哦"——已修正 |
| §9 Core 清单 | ❌→✅ | §9 把 FR-011 列入 Core，但 §1 标 Important——已从 §9 Core 行移除，现 29 条与 §1 完全一致 |

## 2. 遗漏与补充清单

| 落点 | 补充内容 | 来源 |
|---|---|---|
| FR-013 备注 | 旧实现零降级（缺席早返回/异常吞掉/无中文声仅设 lang） | `js/speech.js:36,48,73` |
| FR-022 备注 + Q10（新） | 开机画面「正在铺方块，马上就好…」与过渡页"句末无马上就好"（PO 问五）两套口径并存 | `menu-ui-design.md §1`、U6 §0.2/§2.3 |
| FR-041 备注 | 像素管线"底座化"裁决**不做**是旧底座 LOC 成本裁决、不随迁；随迁原则=分地有据/同题材不同画/不二画 | `pixel-pipeline-design.md §2/§6`、GLOSSARY:224 |
| §5 性能预算 | U6 硬约束：建场同步切与 loadScene seam 不变（A3/A4）、160² 零退化（A10） | U6 §4 验收 |
| §7 Q9（新） | "仪式音豁免冷却"口径与清单数据不一致 | `js/audio-registry.js:37,51-53,59,75` |

**必须覆盖清单核对**：GLOSSARY 六词条（AudioMixer/SpeechKit/声音清单注册表/音频核心/像素图标工坊/按钮像素图标工坊）均有落点 ✅；game-audio-spec 总线(FR-005)/双端增益(FR-005)/情绪(FR-010)/解锁(FR-016)/合成回退(FR-002)/儿童响度(FR-006/007) ✅；pixel-pipeline 底座化不做 → §8 + FR-041 备注 ✅；U6 E1–E4(FR-030)/A1–A12(FR-030~036 + §5) ✅；mkMode chrome/HUD(FR-024~028) ✅；menu-ui 音量 UI(FR-014)/页脚(FR-021 品牌框 + §3 家长信息压低) ✅。

## 3. §6 移动清单

| 条目 | 方向 | 理由 |
|---|---|---|
| "BGM 调度及其**现行区间值**" | 左→右（区间值部分） | 2026-10-27 用户反馈钉死的是"短留白"**方向**（需求）；0.8–2s/4–10s/1.5–4s 是调参解，已在 §2 保留现值 |
| "≤5s 转场红线" | 左列措辞收窄 | ≤5s 是 160² 旧口径（Q4 已记），改写为"转场总时长红线（现 ≤5s，待重定）"，不把过时数值钉成真需求 |

## 4. 优先级改动

无调级。Core 29/44（66%）偏高但无"明显失当"。边界项供综合者复核：FR-027 关页兜底存档（实为存档域需求，落在 mkMode 钩子）、FR-029 面板族骨架、FR-040 物品图标统一出口——三者都可降 Important，但"丢档/面板不一致/图源二份"对孩子体验都是硬伤，保留 Core。
**§9 一致性已修**：移除误纳入的 FR-011。

## 5. 未解决问题

- **Q7 TTS 降级是 Core 级缺口**：旧底座 speechSynthesis 缺席即全哑且无兜底，与"零文字依赖"使命矛盾；Godot Web 无内建 TTS 桥。建议 PO 把"TTS 不可用时的显式降级"立为新 FR（本次按"不发明需求"只写进 Q7）。
- Q9 仪式音冷却口径、Q10 加载期文案两套——均为旧底座内部不一致，需 PO 定统一口径。
- GLOSSARY「音频核心」SCHED 旧值过期——报 domain 线。
- `assets/audio` 实测 107 文件 9.1MB 与 ADR 快照不同步——ADR 是历史决策记录，不必改，但综合者取"≤25MB 预算"即可，不绑现值。

## 6. 给综合者的提示

1. **BGM 口径定论**：现行需求=缩短后区间（代码+spec 一致，GLOSSARY 单方过期）。综合时勿被 GLOSSARY 旧值带偏；具体数值可重标定，"留白但不久等"是需求本体。
2. **TTS 选型是架构决策**（Q7）：Godot Web 只有 JS 桥接 speechSynthesis / 预录音频两条现实路径；若走预录，素材纪律（CC0/溯源/≤25MB）与 R2b FR-018 同口径，体积预算需重估。
3. **与 R2a 的重叠**：FR-026 "触屏有暂停控件（R2a 域动作面）" 边界清晰；FR-043 触屏按钮图标注入 与 R2a FR-019 同一需求两面，建议 R2b 为主落点。
4. **与存档域重叠**：FR-027 pagehide 兜底存档钩子本质是存档需求，建议综合者归存档域并在 UI 外壳域保留交叉引用。
5. **过渡页数值可信**：MOTION/WT_LOAD 三槽值与 `transition-page-core.js` 逐字一致；iPad 实测值未回填（Q4），新底座按"快慢自适应"行为口径随迁，不绑 ms。
