# R2a 审计报告 · 输入与触控 / 相机 / 第一人称手持 / 性能分档

> 审计员：aud-platform · 2026-12-02 · 对象：`docs/godot-reset/requirements/r2a-input-touch-camera-performance.md`
> 结果：抽查 24 条（✅23 / ⚠️1 / ❌0）· 修正 8 处 · 新增 0 条 · §6 移动 0 条 · 调级 0 条

## 1. 抽查表

| ID | 结论 | 核对说明（来源均亲自打开） |
|---|---|---|
| FR-001 | ✅ | `js/touch-core.js:21-22` 默认 `holdMs=250 / moveTolPx=12`；`:55` `t - t0 < holdMs` → tap（严格小于，设计稿写 ≤，可忽略） |
| FR-003 | ✅ | `touch-core.js:54-56` 静止松手按 hold 收尾；`js/input.js:184-185` "长按三事件当前无动作, 显式忽略" |
| FR-004 | ✅ | 连挖 250ms/块在 `js/mode-kit.js:293-320` `mkHoldMine`：`if (t < 0.25) return`；设计稿 §3.2/§6 偏离 6 "均匀 250ms/块、无 800ms 首块延迟" |
| FR-008 | ✅ | `js/input.js:269-331` 动态摇杆；`:275` R=66、`:276` JOY_HOME {26,96}、`:313` 第二指不抢杆 |
| FR-012 | ✅ | `js/config.js:132` `autoJump: IS_TOUCH` |
| FR-015 | ✅ | `js/input.js:202-208` pointerType==='mouse' && !IS_TOUCH 才走指针锁路径，否则当手指 |
| FR-016 | ✅ | `js/input.js:109-123` selectstart/gesturestart 拦截；`css/touch.css:9-22` touch-action 降级链 |
| FR-017 | ✅ | `css/touch.css` 实测：主键 88(:156) / 跳跃下降 64(:204) / 动作条 62(:87) / 低频 46(:173) / 顶部 52(:230) / 摇杆钮 58(:64) |
| FR-022 | ✅ | `js/input.js:47-66` requestLock/uiPause 触屏分支：touchPlaying ≡ locked |
| FR-023 | ✅ | `js/input.js:168-182` clearHeldInput + blur + visibilitychange |
| FR-026 | ✅ | `js/camera-rig.js:21-22` 三模式名、默认 mode=1（第三人称背后）；`:83-88` cycle |
| FR-028 | ✅ | `camera-rig.js:66-75` 不透明射线收拢，k=18 收拢/6 放开；玻璃经 isOpaque 不触发 |
| FR-029 | ✅ | `camera-rig.js:97-118` aim：越肩 aimSkip 肩平面推进；头注释"瞄准不得从 camera.position 自行发射" |
| FR-030 | ✅ | `camera-rig.js:120-126` holdAim；`input.js:163-167,193-197` tap 时 setHoldPt 一帧性接管 |
| FR-034 | ⚠️ | "16 工具"忠实于设计稿 §目标，但代码 `js/held-item.js:7-8` 现为镐/斧/剑/锹×六阶 **24 条**（mkToolDef），另有盔甲 24 条、火把/床/灯笼/细件专形；剑有独立 FP_SWORD 例外档（:60-62）——已修正 |
| FR-040 | ✅ | `js/config.js:72-81` IS_LOWCORE_TOUCH / LOWCORE_DPR_MAX=1.5；设计稿 §0 票①/§1 |
| FR-041 | ✅ | `js/quality-core.js:17-25` STEP 0.25/MIN 1/DOWN 45×6/UP 55×60/CD 120/WATCH 60 |
| FR-042 | ✅ | `quality-core.js:28,77-92` LPM 31.5~36ms × 60 帧锁存；设计稿 §4 |
| FR-043 | ✅ | `js/perf-kit.js:69-79` HUD 字段齐全（fps/dpr 低核档/calls/tris/LPM/ctxLost/kills/cores/maxTex） |
| FR-045 | ✅ | `perf-kit.js:39-53` 3s 心跳 + 15s 新鲜无干净旗标 → jetsam 代理计数 |
| FR-049 | ✅ | 设计稿 §6 真机验收：fps 稳 55+（dpr1.5）/ctxLost=0/kills 不增/LPM 5 分钟不降 |
| Q1 | ✅ | `MISSION.md:14` "纯鼠标点选…无键盘/指针锁定"、`:22` "触屏适配 out of scope"——矛盾如实记录 |
| Q3 | ✅ | 设计稿 §7 + GLOSSARY「距离环」:75-77：2026-11-07 退役、"IS_LOWCORE_TOUCH 只剩 DPR 上限一处消费"、iPad 复验归 T10——已补强 |
| Q6 | ✅ | `touch-core.js:7` "hold → 挖掘"旧口径确在；另发现 `camera-rig.js:13` 与 GLOSSARY:168 "长按期间 holdAim" 亦过期（实为 tap 驱动）——已补入 |

## 2. 遗漏与补充清单（均带来源，无新 FR ID）

| 落点 | 补充内容 | 来源 |
|---|---|---|
| §5 性能预算 | "~300MB 页面 footprint"工程目标；"帧预算无独立毫秒口径，以 fps 45/55 阈值+真机稳 55+ 代之"；"距离环环外卸载曾是内存保命手段，已随退役消失" | `ipad5-performance-research.md §0 结论 2、§2.2`；`ipad5-performance-design.md` 全文无帧预算节 |
| §5 可测试性 | 性能观测件"只读复用既有统计、不持影子状态、未启用零副作用"（判据只读旗标=工程需求） | 设计稿 §2 |
| §2 姿态两族 | 补"剑为唯一例外档 FP_SWORD" | `js/held-item.js:60-62` |
| §8 覆盖清单 | 补读「距离环」词条、research §2.2；注明设计稿无"帧预算"节 | — |

**必须覆盖清单核对**：GLOSSARY 六词条（触控手势核心/相机装置/第一人称手持视图/手持物注册表/画质核心/玩家形象）均有 FR 落点 ✅；touch-controls-design 手势语义(§1.1)/目标尺寸(FR-017)/双端统一(§1.3, 来源 §7 桌面回归) ✅；ipad5-design 分档(FR-040)/DPR 上限(FR-040,041)/LPM(FR-042)/帧预算(无专节→§5 已说明) ✅；MISSION 矛盾(Q1) ✅；LOD 退役(Q3) ✅。

## 3. §6 移动清单

无。逐行复核：左列无实现偶然混入；右列"URL 参数协议 / sessionStorage 键名 / hardwareConcurrency 判定 / 紧带判参"确属实现。补了一句"只读旗标是工程需求"到 §5（非 §6 表，避免破坏表结构）。

## 4. 优先级改动

无调级。Core 27/49（55%）。复核边界项：FR-012 Auto-jump、FR-027 越肩、FR-032 触屏准星常显（Important）均可争辩，但不属"明显失当"，保留原判。
**§9 Core 清单与 §1 不一致已修**：原文写 `006~016`、`026~032`，把 6 个 Important（006/007/009/011/014/015）和 2 个 Important（031/032）误纳入 Core；现精确列 `008/010/012/013/016`、`026~030`，27 条与 §1 完全一致。

## 5. 未解决问题

- FR-034 工具条数：设计稿 16 vs 代码 24（六阶）——设计稿过期，建议 domain 线同步；新底座按"工具族全覆盖"口径即可，不绑数字。
- GLOSSARY「相机装置」"触屏长按期间 holdAim" 与 `camera-rig.js:13` 头注释过期（tap 驱动）——已记 Q6，报 domain 线。
- 设计稿无独立"帧预算（ms）"节：若新底座需要硬帧预算（Godot 以 16.6ms/帧为常用口径），须 PO 新立，本次不发明。

## 6. 给综合者的提示

1. **与 MISSION 冲突是全局问题**（Q1）：R2a 整个触屏域建立在"触屏是一等能力"之上，而 MISSION 写触屏 out of scope。综合时应把 Q1 升为基线级前置决策，不只归 R2a。
2. **性能域与世界域边界**：低核档性能手段现只剩 DPR 上限（LOD 已退役）。"全图全细节常驻"是世界/网格域决策，但其内存代价（数十 MB）由本域 ~300MB 预算承担——建议综合者把 Q3 与世界域的"世界规模"开放问题合并。
3. **TTS 解锁/手势归 R2b**：R2a FR-044 GL 丢失提示条用 TTS 安抚，细节归 R2b，边界清晰。
4. **与 R2b 的重叠**：FR-019 触屏按钮图标优先（回落文案）与 R2b FR-043 是同一需求两面，建议综合者只保留一处主落点（建议 R2b 图标侧），R2a 保留引用。
5. 数值口径可信度高：手势 250ms/12px、连挖 250ms/块、DPR 1.5、LPM 31.5~36ms×60 帧均与代码逐字一致。
