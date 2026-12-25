# Godot 重置架构提案 v0.1.1

> **状态**：**v0.1.1（2026-12-03，回应对抗审查 R-01～R-05 / S-01～S-15，修订记录见文末）**，草案、非最终版；输入 = 现有需求基线 v0.1（PO 后续会改需求，本文为变化留缝）。**日期** 2026-12-03 · **作者** architect（lead 委派）· **读者** PO（中文）、后续实现者。
> **定位**：PO 明确要求"不是换底层 SDK，而是基于新底座完全重建"——本文从需求出发设计，不把旧模块逐一翻译成 Godot 节点；旧项目只在"它验证过的工程红线"上有参考价值（§7）。
> **词汇**：模块 / 接口 / 实现 / 缝（seam）/ 适配器 / 深模块 按 `codebase-design` 口径；术语按 `domain-modeling` 口径，见附录 A。⚠️ = 事实未核实（附 Spike）；🔴 = 需 PO 拍板（§10）。
> **事实来源**：§2 只引用 [`godot-facts-verification.md`](godot-facts-verification.md)（调研员维护，10 组 43 条；与该文件一致的汇总 = 38 行 ✅、5 行 ⚠️：1e 纠偏项 / 2c 中 / 5d 中 / 7d 部分 / 8c 低，另有若干行的子结论为中置信，见 §2.2 尾注）；本文**未做二次 web 研究**——未核实项一律按"未核实"设计并各给 Spike（§8）。

## 0. 一页纸（给 PO）

| 问题 | 一句话 |
|---|---|
| **架构长什么样** | 一个 Godot 4.7.2 工程，四层单向依赖：**数据层**（Resource 表：方块 / 物品 / 配方 / 怪 / 关卡 / 维度 / 音效 / 话术）→ **引擎层**（"方块世界机器"：体素数据 / 网格化 / 光照 / 流体 / 自写物理 / 游戏钟——不知道任何玩法）→ **应用层**（模式框架 / 存档 / 声音 / 输入 / UI 框架 / 预算账本 / 背包）→ **模式层**（8 个模式各 = 一张 `ModeSpec` 数据行 + 一个场景文件）。4 个 Autoload（`Clock` `Save` `Sound` `Game`，按此序加载；`World` 是 `Game` 的子节点而非全局）。所有重活（建场 / 解压 / 光照 / 网格 / 批量结算）经同一个**帧调度器**在主线程分帧，每帧有硬时间预算（§4.12 预算表）。 |
| **决策 1 · 自写体素引擎** | 不用 Godot 物理、不用体素插件：体素数据 = 3 个覆盖整图的平面字节数组（方块 / 光 / 水位，不切块），碰撞 = 自写方块碰撞盒 + 形状盒，射线 = 自写逐格步进；网格 = 每区块一个 `ArrayMesh`（≤4 个 surface），**顶点烘双通道光 + 无阴影 + ≤2 盏动态灯**（§4.1–4.4）。 |
| **决策 2 · 游戏钟是唯一时间源** | 固定 60 Hz 物理 tick；20 tps 计划刻游戏钟由它整除派生；流体 / 燃尽 / 引信 / 昼夜 / 预算计时全走整数刻；渲染与性能调度读墙钟但**碰不到游戏状态**（质量门禁用例 grep 执法）（§4.5）。 |
| **决策 3 · 480² 产线地图"烘"不"算"** | 建场生成与全量光照在**构建期**跑一次、烘成压缩二进制随 pck 发布；运行时**只做分片解压 + 按运行时同一条编辑管线重放玩家改动**（逐格编辑 + 增量光照，每格 O(邻域)，分帧限速）——**运行时从不全量算光**，"增量累计 = 全量"由 CI 差分比对锁执法（headless 全量算一次比对）。生成器仍是纯核心（headless 可测、CI 烘出哈希锁）；≤96² 小场景运行时现算。原因：GDScript 在 iPad 上算 1100 万格的时间不可接受（§4.1 / §4.3 / §8 S2）。 |
| **决策 4 · 注册表 = Resource 目录** | 每张表是一个 `res://data/<表>/` 目录，一行一个 `.tres`（大表单文件数组）；菜单卡 / 时限成员 / BGM 情绪 / 存档政策全部从 `ModeSpec` 派生；质量门禁用例扫目录（§4.7）。 |
| **决策 5 · Web 优先的双适配器缝** | 凡 Web 与桌面行为不同处都留缝、两个适配器：**网格化**（GDScript ↔ JS 桥热循环）、**TTS**（JS 桥 `speechSynthesis` ↔ 桌面 `DisplayServer.tts_*`）、**存档库**（`localStorage` 桥 ↔ `user://` ↔ 内存）、**世界源**（烘 ↔ 现算）（§4.2 / 4.8 / 4.11）。 |
| **最大风险 1** | GDScript 网格化吞吐在 iPad Safari 未知（官方只有定性无数字）——S1 测**真实区块 16×16×48**；若脚下圈 9 区块 >200 ms 或稳态 <180 区块/s（900 块 / 5 s），则把热循环挪到 JS 适配器（§8 S1，有明确阈值与退路）。 |
| **最大风险 2** | Web 存档持久性：`user://` 在 Web 上"写关闭后下一帧才异步 sync、页面先关就丢最后一段"（事实已核）；但 Safari 对 `localStorage` 的驱逐 / 杀标签页政策也**未核**。v0.1.1 默认改为**双写**（`localStorage` 同步写为主路径 + `user://`/IndexedDB 备份，读序前者优先），与基线 🔴8 的 IndexedDB 默认**不对立**——S3 量出 IDBFS 真实丢档窗口后再二选一；S3 都不过则"进度不丢"只剩导出 / 导入兜底（§4.8 / §8 S3 / §10 A4）。 |
| **最大风险 3** | TTS 在 iPad Safari 经 JS 桥是否稳定（首次须在手势内、声音列表异步到、utterance 可能被回收）——零文字依赖的红线缺口，需新增"无声→文字"降级链（§8 S4）。 |
| **需要 PO 拍板** | §10 的 8 条 🔴（输入设备矩阵 / LOD / 基线锚点 / TTS 降级 / dev 口径 / 回归口径 / file:// / 服务端）+ 11 条架构分叉（物理自写 / 烘焙 / JS 网格适配器 / 存档介质 / 缩放策略 / 帧预算 / 触屏报名时机 / 模块裁剪 / **揭幕改口** / **竖屏热区** / **首载分包**）；每条已给默认选项，不拍板即按默认走。 |
| **对基线 NFR 的三处改口（受 Web 单线程硬约束，须 PO 确认）** | ① NFR-05 "iPad5 必须走可并行主路径" → **主线程分帧 + JS 适配器**（无线程可并行）；② NFR-05 "远景数帧铺满" → **按视距分帧铺满**（脚下圈 ≤200 ms、全铺 ≤5 s）；③ NFR-07 "揭幕不依赖主线程" → **过渡页期间单帧 ≤16 ms 由帧预算表执法**（§4.12 / §10.2 A9）。 |

## 1. 架构驱动力

从基线 §4/§5 提炼的质量属性场景（刺激 → 可度量的响应）。每条标注它驱动的决策（§4 编号）；排在前面的是"改需求也几乎不动"的。

| # | 驱动力 | 质量属性场景（刺激 → 响应） | 来源 | 驱动的决策 |
|---|---|---|---|---|
| D1 | **Web 必须可运行（iPad Safari）** | 单线程 WASM 下进任一模式 → 不白屏、不被 jetsam 杀；首载体积与内存峰值有上界 | NFR-15 · NFR-01 · PR-110 | 4.1 · 4.2 · 4.12 · 4.14 |
| D2 | **内存优先于算力** | 480²×48 世界全细节常驻 → 堆峰值 ≤ 预算（几百 MB 口径）；预算不够按让步顺序①视距→②密度→③K→④M，不走分设备岔路 | NFR-01 · PR-111 · PR-110 | 4.1 · 4.12 |
| D3 | **主线程分帧** | 建场 / 爆炸 / 连挖 / 流体 / 烘图解压 → 任一帧不被顶爆；脚下圈 ≤0.2s 就绪、远景按视距分帧铺满（全铺 ≤5 s）、编辑滞后 ≤2 帧 | NFR-05 · R12-FR-030/031 | 4.2 · 4.12 · 4.15 |
| D4 | **确定性** | 同 seed → 同图；同编辑序 → 同终态；两次建场逐字节；增量光照 ≡ 全量；核心内零墙钟、零 `Math.random` | PR-140 · PR-142 · NFR-09 · R12-FR-011/046 | 4.5 · 4.1 · 4.7 |
| D5 | **引擎层不知道玩法** | 模式想改玩家 / 怪物状态 → 只能走意图入口；引擎只报事件（落地 / 踩火 / 死亡 / 试次 / 击杀）；违规在 CI 红 | PR-143 · NFR-13 · R12-FR-021 | 3 · 4.4 · 4.6 · 4.13 |
| D6 | **注册表唯一权威** | 加一种怪 / 一张地图 / 一个模式 → 只加一行数据，不改代码；漏行 / 死引用当场红 | PR-130 · PR-141 · NFR-12 · NFR-14 | 4.6 · 4.7 · 4.13 |
| D7 | **儿童安全边界** | 到量 → 锁卡隐藏而非置灰；未放行营卡不可见；dev 入口零可见；界外不可写、y0 不可挖；伤害 / 敌对数封顶 | NFR-16 · PR-010 · PR-148 · PR-103 | 4.6 · 4.8 · 4.15 |
| D8 | **进度不丢** | 关页 / 刷新 / 清缓存 → 已结算的关卡与世界改动可找回；读不懂永不崩、永不静默丢 | PR-040~046 · NFR-17 · R12-FR-048~052 | 4.8 |
| D9 | **零文字依赖** | 任何关键话术 → 图标 + 中文 TTS；TTS 不可用 → 仍有可感知的文字 / 图标兜底（新 FR） | PR-066 · R2b-FR-013 · 基线 §7 🔴4 | 4.9 · 4.11 |
| D10 | **双端同一套玩法语义** | 桌面键鼠与触屏 → 同一动作名、同一规则；触屏热区 ≥48 **CSS px**（不随拉伸缩放变小）、失焦清按住 | PR-084 · PR-085 · PR-083 · 基线 §7 🔴1 | 4.10 · 4.9 |
| D11 | **过渡不冻结** | 四类进图入口 → 屏上是动着的过渡页而非定住的旧画面；切图 ≤5s | PR-090~096 · NFR-07 | 4.2 · 4.6 · 4.9 |
| D12 | **永不哑** | 样本缺失 / 离线 → 合成回退；同时发声有上限；首手势解锁；长玩不劣化 | PR-060~069 · R2b-FR-001/002/016 | 4.11 |
| D13 | **可测试性** | 纯核心无场景 headless 直测；boot 冒烟"每个模式都能进、切换不抛"；质量门禁断言 CI 红 | NFR-10 · NFR-11 · R1 §5 | 4.13 · 3 |
| D14 | **全设备零回归** | 任一性能优化的触发条件严格窄于"已出问题的设备" | NFR-04 · R2a-FR-046 | 4.12 |
| D15 | **开发期能力** | PO 要调参 / 看走查 → 有丢弃式 demo 宿主、性能 HUD、Web 上可见的日志 | PR-100~104 · R12-FR-054/055 | 4.15 · 4.14 |
| D16 | **模式切换清场** | 切模式 → 上一场实体 / 载具 / 掉落 / 手持 / 飞行态不渗入；在新模式初始化前完成 | PR-131 · PR-042 | 4.6 |

## 2. 硬约束与事实核查表

### 2.1 已验证的硬约束（不推翻，只在此基础上设计）

| 约束 | 结论 | 来源 | 驱动的决策 |
|---|---|---|---|
| 引擎 / 语言 | Godot 4.7.2-stable，GDScript；C#/.NET 不能导出 Web | [godot-web-export-research §①](../godot-web-export-research.md) | 全文 |
| 线程 | Web 导出必须单线程（`variant/thread_support=false`，官方默认且首选）：无 `Thread`、无 `WorkerThreadPool` 并行、无 `load_threaded` → 重活主线程分帧 | 同上 · 事实 7c ✅ | 4.2 · 4.12 · 4.6 |
| 渲染器 | Compatibility（WebGL2）；无 Forward+ 专属特性 | 同上 · 事实 4b ✅ | 4.3 · 4.2 |
| 运行环境 | 浏览器，iPad Safari 为验收设备（WebGL2 ANGLE bug、WASM 2 GB 更早 OOM、后台音频） | 同上 §⑤ · #70621 / #62377 / #53945 | 4.12 · 4.14 · §8 |
| 体素方案 | 自研（GDScript + `ArrayMesh`）；Zylann/godot_voxel 的 GDExtension 预编译不含 Web | [godot-voxel-ecosystem-research §⑦](../godot-voxel-ecosystem-research.md) | 4.1 · 4.2 |
| 触控 | `emulate_mouse_from_touch` 默认开 | 同上 §⑥ · 事实 3a ✅ | 4.10 |

### 2.2 事实核查（引用 `godot-facts-verification.md`，只列对架构有影响的 15 条；编号 = 该文件行号）

| # | 结论（对架构的影响） | 来源 | 置信 | 架构上的验证 |
|---|---|---|---|---|
| 1a+1b | `user://` 在 Web = Emscripten IDBFS；写入先进 MEMFS，**写关闭后的下一帧才异步 `syncfs`、一次一在途、无完成回调**；页面先关即丢最后一段。`force_fs_sync()` 只置标志仍异步 | [os_web.cpp L74–85](https://github.com/godotengine/godot/blob/4.7-stable/platform/web/os_web.cpp#L74-L85) | 高 | → Web 存档默认走 `localStorage` 同步写（4.8）；S3 |
| 1c+1d | 引擎不调 `navigator.storage.persist()`；官方对持久化**无任何保证**（禁 cookie / 隐身 / iframe 第三方 cookie / 驱逐）；`download_buffer` 官方明说用于存档下载，非手势内可能被拦 | [Exporting for the Web §Limitations](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html#limitations) | 高 | → 首屏 `persist()` + 持久性提示 + 导出 / 导入（4.8） |
| 2a+2b | `DisplayServer.tts_*` **在 Web 已实现**，但封装按 `voice.name` 精确匹配、匹配不到**不设 `utterance.lang`**、无 `voiceschanged` 监听（首屏声音列表常空） | [library_godot_display.js L384–440](https://github.com/godotengine/godot/blob/4.7-stable/platform/web/js/libs/library_godot_display.js#L384-L440) | 高（引擎逻辑）/ 中（"首屏常空"依赖 2c） | → TTS 主通道走 JS 桥自建 utterance，不走引擎封装（4.11） |
| 2c+2d | iOS Safari 首次 `speak()` 须在用户手势内、`getVoices()` 首次常空（社区共识）；`JavaScriptBridge.eval` 同步、Promise 返回 null；异步必须 `create_callback(func)`，**func 恰好一个 `Array` 参数且引用须持有**；`get_interface()` 可直调 `window` 属性 | [JavaScriptBridge 教程](https://docs.godotengine.org/en/stable/tutorials/platform/web/javascript_bridge.html) | 高（桥）/ 中（iOS） | → JS 侧手势内预热 + 500 ms 重试；所有桥接异步点按此写（4.11）；S4 |
| 3a+3b | 默认下触摸**同时**产生 `ScreenTouch` 与模拟 `Mouse` 事件 → 同时监听两者双触发；`get_display_safe_area()` Web 未实现；**默认 HTML shell 无 `viewport-fit=cover`**，canvas 不铺到刘海 / Home 条下 | [ProjectSettings](https://docs.godotengine.org/en/stable/classes/class_projectsettings.html#class-projectsettings-property-input-devices-pointing-emulate-mouse-from-touch) | 高 | → UI 吃模拟鼠标、世界层吃原始触摸 + 处理标记（4.10）；保留默认 shell 即零安全区代码（4.9）；S5 |
| 3c+3d | `stretch/mode`：`canvas_items`（3D 不受影响、2D 有缩放伪影）/ `viewport`（整体先渲染再放大，官方推荐像素风）；`integer` 在窗口小于基准时**裁切** | [ProjectSettings stretch/mode](https://docs.godotengine.org/en/stable/classes/class_projectsettings.html#class-projectsettings-property-display-window-stretch-mode) | 高 | → `canvas_items` + `expand` + 1024×768 + fractional（4.9）；S6 |
| 4a–4c | Compatibility：Omni 8 / Spot 8 每 mesh、全场 32 / 视图，**超限静默丢弃**，阴影多 pass；不支持 SSR / 体积雾 / TAA / FSR2 / 计算 / 贴花 / HDR 输出，支持 Glow / Fog / MSAA 3D；开销"低基础成本、高扩展成本" | [Renderers 对比表](https://docs.godotengine.org/en/stable/tutorials/rendering/renderers.html) | 高 | → 动态灯 ≤2、不开阴影、烘光 + 共享材质 + 合批（4.3 / 4.2） |
| 4d | 颜色 RGBA8 LDR；**深度 24 bit 无 reverse-Z** → 大坐标 z-fighting | [Renderers §Other features](https://docs.godotengine.org/en/stable/tutorials/rendering/renderers.html#other-features) | 高 | → 区块局部原点 + 相机 far ≤256（4.2 / 4.3） |
| 5a | Sample 模式**首播在主线程把整条流解码成立体声 Float32 PCM 常驻**（`createBuffer(2, …)`：**8 B/帧，单声道源不减半**；MP3/Ogg/WAV 内存相同）。`AudioStreamGenerator` 在 Web Sample 模式下是否可用——**事实文件无此条** ⚠️（S9 顺带验，本文不依赖它） | [library_godot_audio.js L1622–1665](https://github.com/godotengine/godot/blob/4.7-stable/platform/web/js/libs/library_godot_audio.js#L1622-L1665) | 高（解码口径）/ ⚠️（Generator 未核） | → 短音效预热；BGM **≤4 首 × ≤60 s** 入内存表（4.11 / 4.12）；S9 |
| 5b+5c+5e | `AudioStreamPolyphonic` 默认 32 复音；引擎在 **canvas 输入回调**里自动 `resume()`（HTML 按钮不算）；Web 延迟 ≈27 ms + 浏览器基线 | [display_server_web.cpp L188](https://github.com/godotengine/godot/blob/4.7-stable/platform/web/display_server_web.cpp#L188-L189) | 高 | → "开始"为 canvas 内 Control；反应时以刺激帧计时（4.11） |
| 6d+6e | 单线程构建下 `WorkerThreadPool` **回落到调用线程同步执行**（官方 voxel demo 的线程建网格在 Web 退化为同步）；typed GDScript / Packed 数组更快但**官方无数字**；JS 桥**非对称**：JS→GD 可 memcpy typed array，**GD→JS 无数组转换**（只能 base64 字符串或让 JS 回拉）；无"热循环移 JS"性能先例 | [worker_thread_pool.cpp L224–238](https://github.com/godotengine/godot/blob/4.7-stable/core/object/worker_thread_pool.cpp#L224-L238) | 高（桥 / 线程）/ 中（无先例） | → 自建 FrameScheduler（4.2）；JS 网格适配器"base64 去、typed array 回"；S1 含桥微基准 |
| 8b+8e | `physics_ticks_per_second` 默认 60、`max_physics_steps_per_frame`=8（掉帧时**慢放**不跳步，最多追 133 ms）；官方原文 **"Physics in Godot … is not deterministic"** | [Physics introduction](https://docs.godotengine.org/en/stable/tutorials/physics/physics_introduction.html) | 高 | → 体素碰撞自写 AABB（4.4）；固定 60 Hz + 游戏刻整除（4.5） |
| 9a+9d · 10a–10c | GUT **9.7.1（godot_4_7 分支）→ 4.7.x**（4.7.2 未显式列出，patch 级推定）；`extends GutTest`、`MyClass.new()` 零场景；gdUnit4 v6.2.x → 4.7.1；CI 用社区 `chickensoft-games/setup-godot@v2`（只装引擎）+ 自接 `--headless -s gut_cmdln.gd`，导出用 `firebelley/godot-export@v8`。自定义 Resource = 官方推荐数据表路径（**inner class 不能当资源类型**、脚本改名断引用）；**导出时 `.tres` 自动序列化为二进制 `.res`**（运行时无文本解析成本），`ResourceSaver.FLAG_COMPRESS` 可再 ZSTD；4.7.2 为 maintenance 版，4.7 新增 GLES3 **按 mesh 选最近相关光**（GH-107234），`wasm64` 仅自编译模板可得，auto-exposure / mipmap bias 在 Compatibility 不可用，新建项目默认 `canvas_items` + `expand` | [GUT 版本表](https://github.com/bitwes/Gut#version-links) · [Resources 教程](https://docs.godotengine.org/en/stable/tutorials/scripting/resources.html) · [4.7.2 release](https://github.com/godotengine/godot/releases/tag/4.7.2-stable) | 高 | → 4.13；4.7 目录即清单 + 烘图用 FLAG_COMPRESS；4.9 默认拉伸即官方新项目默认；S7 验 4.7.2 |
| 7a+7b+7c | 产物 5 类；wasm gzip ≈1/4（冒烟实测裸 37.7 MB）；单线程 = 官方默认、无需 COOP/COEP；Extensions Support 与 Thread Support 同样要 COOP/COEP | [Exporting for the Web §Serving](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html#serving-the-files) | 高 | → 发布目录带版本号、brotli 预压（4.14）；S7 |
| 7d+7e | 非 PWA 只有浏览器 HTTP 缓存（无官方口径）；PWA SW `CACHE_VERSION` = Godot 版本串；`canvas_resize_policy` 三值 | [service-worker.js](https://github.com/godotengine/godot/blob/4.7-stable/misc/dist/html/service-worker.js) | 高 / 中 | → PWA 默认关、版本目录击穿（4.14） |

> **⚠️ 条目（与事实文件一致）**：43 条中 5 行 ⚠️——**1e**（纠偏项：`filesystem/on_save/sync_on_save` 不存在，结论本身高置信）、**2c**（iOS TTS 限制，中）、**5d**（iOS 静音 / 后台，中）、**7d**（非 PWA 缓存头，中）、**8c**（WASM 与桌面浮点一致，低）；另有子结论为中置信的行：1c（MDN `persist` 语义）、2b（设备声音清单）、4d（顶点属性数）、6a（无官方数字）、6b/6e（推断）、9a/9b（4.7.2 未显式列出）。本文处置：8c 用"整数状态进重放、超越函数不进状态"**绕开**（4.5）；2c → S4；5d → S9；7d → 版本目录击穿（4.14）；6a → S1；9a/9b → S7。**事实文件未覆盖、本文新增的待核项**：`AudioStreamGenerator` Web 可用性（S9）、`ProjectSettings.load_resource_pack()` 在 Web 的分包可用性（S7）、`localStorage` 配额计量单位与 `persist()` 覆盖面（S3）、Web canvas 像素是否含 DPR（S6）。简报里的 `filesystem/on_save/sync_on_save` 在 4.7 **不存在**（事实 1e），本文未采用。

## 3. 分层与模块地图

### 3.1 四层与依赖规则

```
modes/  ──▶  app/  ──▶  engine/  ──▶  data/     （data 为叶子：只有 Resource 脚本与 .tres，不依赖任何人）
  │            │           │
 8 个模式    模式框架·存档·声音  方块世界机器      方块/物品/配方/怪/关卡/维度/音效/话术/模式行
            输入·UI·账本     数据·网格·光·流体·物理·钟
```

| 规则 | 执法方式（headless 测试） |
|---|---|
| R1 引擎层不知道玩法：`engine/` 不得 `preload/load/引用` 任何 `app/` `modes/` 的 `class_name`；**不得 `connect` 任何 `app/` `modes/` 对象的 Signal**（引擎只发不收）；不得引用 autoload 名（`Game` `Save` `Sound`）、`"/root/…"` 节点路径字符串、`Engine.get_main_loop()`；模式政策只能经"意图入口"注入 | 质量门禁用例正则扫 `engine/**/*.gd` 的 `preload(` `load(` `class_name` 引用，命中 `res://src/app\|modes` 即红；`.connect(` 的目标类型白名单 = `engine/` `data/`；autoload 名 / `/root/` / `get_main_loop` 字面量命中即红 |
| R2 应用可依赖引擎，反向禁止（同 R1）；模式层只能通过 `app/` 的服务对象碰世界（`Game.world.intent_*`），不得直取 `World.cells` 写 | 同上扫 `app/`；`VoxelWorld` 对外只暴露意图方法 + 只读查询，写方法以 `_` 开头并在核心内校验调用者（测试断言写路径只存在于 `edit()` 入口） |
| R3 数据与算法分家：数值只出现在 `data/*.tres`；`engine/` `app/` 源码中出现玩法数值字面量 → 质量门禁白名单外的红 | 字面量扫描（旧仓惯例随迁），白名单 = 物理常数 / 引擎常数文件 |
| R4 核心 / 装配分层：每个模块 = `*_core.gd`（纯：无 Node、无 SceneTree、无墙钟；`class_name` + 静态函数或 RefCounted）+ `*_kit.gd`（装配：建节点、接 Signal、读输入）。测试只碰 core | 质量门禁：`*_core.gd` 不得 `extends Node`、不得 `get_tree()`、不得 `Time.get_*` |
| R5 单向时间：游戏状态只认 `Clock.tick`；`_process` 的 `delta` 只许用于表现（动画 / 相机 / 粒子 / 帧预算）。墙钟冲突点清单见事实 8d ✅（`delta_smoothing` / `jitter_fix` / 后台暂停都会让 `_process`/`_physics_process` 的 delta 不等于真实时间） | 质量门禁：`Time.get_ticks*` `Time.get_unix_time` `Time.get_datetime*` `OS.get_ticks*` 只许出现在 `clock/` `sched/` `app/ledger/date_provider.gd` `app/save/` |

### 3.2 目录结构（建议）

```
res://
├─ project.godot              # 渲染 gl_compatibility · 物理 60Hz · stretch canvas_items/expand · 4 autoload（序 Clock→Save→Sound→Game）
├─ export_presets.cfg         # Web(nothreads) / Win / macOS 三 preset；dev/* 排除
├─ data/                      # 数据层：一行一 .tres（>50 行的表用单文件数组资源）
│  ├─ blocks/ items/ recipes/ mobs/ looks/            # 世界内容
│  ├─ levels_focus/ levels_math/ levels_robot/        # 关卡表（单文件数组）
│  ├─ dims/ maps/ blueprints/ phrases/ sfx/ icons/ transition/   # 维度 / 地图 / 蓝图 / 话术 / 音效 / 图标 / 过渡文案
│  └─ modes/                  # 8 张 ModeSpec（模式清单唯一权威）
├─ src/
│  ├─ data/                   # Resource 子类定义（BlockDef/ItemDef/ModeSpec…）—— 所有层的叶子依赖
│  ├─ engine/                 # 引擎层（不知道玩法）
│  │  ├─ voxel/ (VoxelWorld·VoxelIndex·CascadeCore·JournalCore)   light/ (LightCore)   fluid/ (FluidCore)
│  │  ├─ mesh/ (MesherCore·MeshBuilderGd/Js·AtlasCore)   physics/ (AabbCore·MobKinematics·MoveCore·RayCore·ShapeCore)
│  │  ├─ gen/ (Terrain/Structure/ForestGen·WorldSource Baked/Live·bake 工具)
│  │  └─ sim/ (Clock·RandCore·UpdraftCore·DayNightCore)  sched/ (FrameScheduler·QualityCore)  fx/ (ParticlesCore·EmissiveGlow)
│  ├─ app/                    # 应用层
│  │  ├─ modes/ (ModeHost·ModeBase·PlayShell·CampShell)   ledger/ (Budget·Rotation·Stamp·Inventory·CampSettle)
│  │  ├─ save/ (SaveSlot·SaveStore×3·SaveMigration·ExportImport)
│  │  ├─ sound/ (AudioBuses·VoiceGateCore·SynthFallback·MusicDirectorCore·SpeechService×3)
│  │  ├─ input/ (InputRouter·GestureCore·TouchControls·CameraRig)
│  │  └─ ui/ (Shell·PanelStack/PanelShell·HudCore·IconWorkshop·TransitionVeil)   phrases/ (PhraseTable·PraiseCore·TextFallback)
│  ├─ modes/                  # 模式层：每模式一目录 <id>/{<id>.tscn, <id>.gd, <id>_core.gd, <id>_kit.gd}
│  │  └─ focus/ math/ robot/ arena/ tank/ build/ adventure/ showroom/
│  └─ scenes/                 # main.tscn(主场景) · boot/ · menu/
├─ dev/                       # 调参 demo 宿主 · 导出排除（export_filter exclude dev/*）
├─ tools/                     # bake_world.gd(烘地图) · subset_font(话术字体子集) · export.gd(版本戳) · guard 扫描脚本
└─ test/                      # GUT：test/engine test/app test/modes test/guards test/boot_smoke
```

### 3.3 模块地图（深模块：小接口、大实现）

| 模块 | 层 | 接口（调用者必须知道的全部） | 藏在里面的实现 | 测试面 |
|---|---|---|---|---|
| **VoxelWorld** | engine/voxel | `get_block(p)` `raycast(origin,dir,filter)` `foot_circle_ready(p)` · **`edit(cells)`→级联清单（唯一编辑入口；`set_block` / `edit_batch` 只是它的单格 / 批量封装）** · Signal `edited(cells)` `settled` | 3 个平面 `PackedByteArray`、`VoxelIndex`、界外语义（空气 / 不可写 / 天光 15）、级联身份旗标、脏区块标脏、账本追加；重放期关级联 / 流体 / 掉落但**光照照常增量** | headless：逐字节快照、级联清单金样、随机 50 步编辑不变量 |
| **LightCore / FluidCore** | engine/light · fluid | `on_edit(cells)`→脏包围盒（**运行时唯一路径**，每格 O(邻域)）· `settle_all()`（**仅** Live 源建场 / CI 差分比对锁，Baked 路径从不调用）· `activate_all()` `schedule(cells)` `tick()`（Clock 驱动，每刻预算 128 格 = 20 tps 下每物理 tick 平摊 ≈43 格） | 双通道 BFS（增量 === 全量，CI 差分比对锁）；计划刻优先队列、并行水位面、混合表、成源规则 | 随机 50 步编辑锁；确定性重放、界外不渗 |
| **Mesher** | engine/mesh | `build_chunk(cx,cz)`→`ArrayMesh`（≤4 surface） | 剔面、四通道、图集 UV、双通道光→顶点、细件部件盒、取向现算；两个适配器 GDScript / JS 桥逐字节差分比对 | 金样网格哈希；两适配器差分比对 |
| **FrameScheduler** | engine/sched | `enqueue(q ∈ {foot, dirty, settle, fill}, job, token)` · `run_budget(usec)`（每帧一次） | 四队列固定优先序（脚下圈 > 脏块 > 结算分片 > 铺满）、`edit_batch` 按 ≤32 格/片切片、清场次号 / 令牌作废、时间片自测 | 无场景：入队顺序 / 作废 / 预算 / **分片结算 ≡ 一次性结算** |
| **AabbPhysics / MobKinematics / RayCore** | engine/physics | `step(state, intents, 1/60)`→事件 `landed(fall)` `stepped_up` `void_fall` `splash` · `MobKinematics.step_slice(tick, slice)`（竞技场怪，按游戏刻轮转）· `raycast(o,d,max,filter)`→{cell, normal, t, point} | 格碰撞、步高 0.6 先于自动跳、子步 ≤0.25、六分支（步 / 飞 / 泳 / 岩浆 / 蹚 / 滑翔 / 乘流）、贴地读形状盒；整数格步进（碰撞只查格实心）；Amanatides-Woo 逐格步进 + 细件盒求交（越格折回基格） | 逐帧轨迹哈希、防穿透、门洞不误跳；**1000 怪 × 1 tick 片耗**；整块格射线自洽回归 |
| **GameClock** | engine/sim | `tick`（只读）· `schedule(ticks, callable)` · `pause()/resume()` | 固定 60Hz 累加 → 20tps 整除、暂停冻结、后台回来不补刻 | 零墙钟质量门禁 |
| **RandCore** | engine/sim | `seed_for(…keys)` `next_u32(rng)` | 单一派生式（基础种子 ⊕ 关 ⊕ 盘 ⊕ 试次）、整数 LCG | 同 seed 同序列 |
| **WorldSource** | engine/gen | `load(spec, sched)`→3 平面（分片、可取消） | `BakedSource`（按 16×16 区块带**分片** `load()` + 解压 `FLAG_COMPRESS` ZSTD `.res`，逐片校验哈希，10b ✅；**不调 `settle_all`**，光场随片烘入）/ `LiveSource`（跑生成器 + 全量光照 `settle_all`） | 烘出哈希 = 发布哈希；160² 七场景逐字节；分片装入 ≡ 整体装入 |
| **UpdraftCore** | engine/sim | `register(source)` `velocity_at(p)` | 气流源注册面（篝火是第一个也是 v0.1.1 唯一的源） | 柱内升速、离地展翼判据 |
| **ModeHost**（`Game`）· **ModeBase** | app/modes | `enter(id, params)` `pause()` `resume()` `exit()` · `current` · `registry` · `world`（只读暴露其子节点 `World`）；模式侧钩子 `init(host)` `enter(params)` `pause/resume` `exit` `cleanup` · `declare_chrome()` | 切换协议：盖幕→旧 `exit`→**统一清场**→新场景实例化→`enter`→揭幕；ModeSpec 派生（卡 / 时限成员 / mood / 存档政策）；模式只填钩子，清场由 host 做（PR-131） | headless 冒烟：每模式进 / 退 / 切不抛；生命周期顺序断言 |
| **SaveStore / SaveSlot** | app/save | `slot(key).read()/write(dict)` · `flush_all()` · `use_store(store)` | 三适配器（`user://` 文件 / JS 桥 `localStorage` / 内存）；`_v` 版本链、迁移幂等可续跑、读不懂保留原字节、超限可感知拒写、layout 对账纯平移 | 坏档回落 / 迁移链 / 关页 flush |
| **Budget / Rotation / Stamps** | app/ledger | `accrue(kind, ticks)` `count_level(kind)` `exhausted(kind)` → Signal `warn` `limit`（每日一次） | 日期惰性翻转（注入 date_provider）、到量只发回调不强制、轮换纯函数、结算原子事务 | 跨午夜、dev 旁路单闸门 |
| **Sound** | app/sound | `sfx(name)` `music(mood)` `speak(phrase_key)` `cancel_speech()` | 发声门（≤8/≤12、抢占最老、同类冷却）、合成回退样本、BGM 稀疏调度、TTS 适配器 + 说话让路（只降不升） | VoiceGateCore 纯测；无声降级链 |
| **InputRouter** | app/input | `action_pressed(name)` `look_delta` `tap_world(screen_pos)` · Signal `focus_lost` | InputMap 语义动作、三手势状态机（≤250ms/12px）、按住连挖、失焦清按住、桌面 / 触屏双适配 | 手势分类表驱动测试 |
| **CameraRig** | app/input | `aim_ray()` · `set_mode(fp/back/front)` | 越肩偏移、防穿墙（走 RayCore）、指尖瞬态接管、第一人称手物独立 Viewport | 瞄准射线与视角解耦断言 |
| **UI 框架** | app/ui | `Shell.show_page(id)` `PanelStack.push/pop` `Hud.set(key,value)` `TransitionVeil.cover/uncover(gate)` | 锚点 + 安全区注入、分档热区（`TouchSize` 以 **CSS px** 定义、换算系数见 4.9）、≤10Hz 节流不变不写、像素工坊、揭幕着色器、**怪血条 `MobHealthBar`（HudCore 子项，惰性重绘）** | HudCore 纯测；图标键 ⊆ 工坊键；血条只在 hp 变化帧重绘 |
| **PhraseTable** | app/phrases | `text(key, vars)` `say(key)` | 话术唯一源（过程性表扬规则）、无声时发 `fallback_text` Signal | 文案逐字金样 |

### 3.4 Autoload 清单（4 个；**加载序 = `Clock` → `Save` → `Sound` → `Game`**，被依赖者先就绪；每个都问过"真的需要全局吗"；`World` `InputRouter` `QualityCore` `Budget` `Inventory` **不是** autoload——`World` 是 `Game` 的子节点，其余随主场景或 `Game` 存在、测试时直接 `new()`，少一个全局就少一个隐式依赖）

| Autoload | 为什么必须全局 | 为什么不做成节点 / 服务对象 |
|---|---|---|
| `Game` | "屏幕上是什么"只能有一个主人：模式切换协议、过渡幕、dev 旗标读取的唯一出口（PR-101）、版本号；模式经 `Game.enter()` / `Game.world.intent_*` 到达切换与世界 | **宿主形态二选一（S-07）：`Game` 是 autoload，不是 Main 场景根**。`main.tscn` 只是 UI 根（`Shell` + 模式容器），`_enter_tree` 时 `Game.bind_root(self)` 登记一次；`World` 节点由 `Game._enter_tree` 创建为子节点、帧调度器挂其 `_process`，对外只经 `Game.world` 只读暴露（附录 A 的 _Avoid_"`World` 全局单例"由此消解） |
| `Save` | 所有账本 / 模式写档经同一处：dev 隔离（PR-047）、关页兜底（PR-042）、版本链只有一处判定面 | 做成服务对象会让"当前用哪个 store"散落；先于 `Game` 加载，故 `Game._enter_tree` 可安全调 `Save.use_store` |
| `Sound` | BGM 跨模式连续淡出、TTS 让路、首手势解锁是跨模式生命周期 | 同上 |
| `Clock` | 引擎（流体 / 燃尽）与应用（熔炉 / 引信 / 预算）都要同一个整数刻；它是零墙钟规则 R5 **白名单 4 处之一**（§3.1），不是"唯一豁免点" | 做成引擎内部对象会让应用层拿不到 tick 或绕过它；最先加载，无人依赖它之前它已就绪 |

### 3.5 引擎层对外契约：意图入口与事件（PR-143 "引擎只报事件"的具体清单）

| 方向 | 名字 | 语义 | 调用方 → 接收方 |
|---|---|---|---|
| 意图 | `intent_teleport(pos)` `intent_spawn(pos)` `intent_set_fly(on)` `intent_set_glider(equipped)` `intent_sprint_policy(fn)` | 传送 / 出生与分支开关（物理外唯一改位通道；切飞行清垂直速）；**落点先经 `SpawnCore.safe_spot(pos)` 校正**——避开索敌圈（怪 24 格内）/ 岩浆 / 封闭格 / 界外，校正不到则原地不动并报事件（NFR-16 落点缓冲） | 模式 → AabbPhysics / SpawnCore |
| 意图 | `edit(cells)`（`set_block(p,id)` = 单格封装、`edit_batch(cells)` = 批量封装） | **唯一编辑入口 `VoxelWorld.edit()`**（级联 / 增量光 / 流体计划 / 账本一步结算；批量按 ≤32 格/片经 FrameScheduler Q3 分帧） | 模式 → VoxelWorld |
| 意图 | `register_updraft(source)` `unregister_updraft(id)` · `protect(cell, policy)` | 气流源注册面（篝火 / 未来风柱 / 喷泉）· 镇域 / 屏障件保护（挖 / 放 / 炸三缝同口径） | 模式 → UpdraftCore / VoxelWorld |
| 事件 | `edited(cells, cascade)` | 一次编辑的结算结果（移除条目 + 移动条目） | VoxelWorld → 模式（掉落 / 记账归模式） |
| 事件 | `landed(fall)` `stepped_up` `void_fall` `splash` `entered_fluid(kind)` | 物理事实，伤害 / 话术归模式 | AabbPhysics → 模式 |
| 事件 | `chunk_ready(cx,cz)` `foot_circle_ready` `fill_progress` | 装场进度（揭幕闸用） | FrameScheduler → ModeHost / TransitionVeil |
| 事件 | `tick(n)` `scheduled(id)` | 游戏刻与计划刻到期 | Clock → 任何订阅者 |
| 事件 | `mob_died(id, cause)` `mob_hit(id, dmg)` | 战斗事实（扣血归模式层） | MobCore → 模式 |
| 事件 | `trial(result{ok, streak, dim, rt})` | 训练试次（引擎不知奖励 / 背包 / 玩法） | FocusCore / PuzzleCore / RobotCore → CampShell |
| 事件 | `budget_warn` `budget_limit` | 到量前 1 分钟 / 到量（每日各至多一次；**不强制**） | BudgetCore → 模式 |

> 模式可经只读查询（`get_block` `raycast` `foot_circle_ready` `velocity_at` `light_at`）读任何世界事实，但**写只能走意图**。质量门禁（可执行口径，不靠词表）：`engine/` 源码里任何 `.connect(` 的目标类型必须 ∈ {`engine/`, `data/`}（即引擎**不订阅**任何 app / modes 对象的 Signal，只发不收）；`modes/` 源码里不得直接给 `VoxelWorld.cells` 或 `AabbPhysics.state` 赋值，也不得调用以 `_` 开头的写方法（R2）。

## 4. 核心设计决策（ADR 风格）

> 每条五要素：**决策** / **理由** / **备选与为何不选** / **后果** / **变更灵敏度**（🔵 硬约束驱动，几乎不变；🟡 需求驱动，PO 一改需求就得改；🟡 项再标"便宜"= 只改数据或一个文件）。

### 4.1 体素世界数据与存储

- **决策**：世界 = **3 个**覆盖整图的平面 `PackedByteArray`（`cells` 方块 id · `light` 高 4 位天光 / 低 4 位方块光 · `level` 流体水位），长度 W×D×48；`VoxelIndex.idx(x,y,z)` 是布局唯一归属（"布局即契约"）。v0.1 预留的第 4 平面 `meta` **删除**（S-12：全无消费者、与"结构即 id / 零额外状态"双矛盾、480² 下占 11 MB = 25%；细件状态一律以 id 表达，确需时再升第 4 平面——布局即契约，现在迁移成本最低）。区块 16×16×48 **只是网格 / 调度 / 烘图分片的粒度**，数据不切块。存档 = 差异账本 `JournalCore`（Dictionary `"x,y,z"→id`，流体 `{id,lv}`，最后写赢）+ `layout{w,d}`；世界 = 基座（§4.1 世界源）+ 按序重放账本。格内细件**结构即 id**：`ShapeCore` 以 id 为键给碰撞盒 / 视觉部件 / 谓词，取向与连接在网格化与物理时现算、零存储。尺寸档白名单 160/240/320/480 由 `WorldSpec{w,d}` 表达，内容偏移 `o=(S−160)/2` 只在 `WorldSource` 缝上注入（数据表永远写 160 基准内容坐标）。
- **理由**：`PackedByteArray` 是 WASM 堆上连续 uint8，索引读取是 GDScript 最快的内存路径；480² 三平面 ≈ 33 MB、160² ≈ 3.7 MB，在 NFR-01 "几百 MB"口径内为网格与 BGM PCM（§4.12 内存表）留足余量；光照 BFS 跨区块，平面数组让索引数学只有一处。
- **备选与为何不选**：`PackedInt32Array`（简报建议）→ 同等信息 4 倍内存，id ≤ 255 已够（90 方块 + 细件 83~97 + 余量），不选；每区块独立数组 → 给 LOD 卸载留缝，但光 BFS / 账本重放 / 界外语义都要跨块拼装，复杂度不抵收益（LOD 的缝放在**网格驻留**而非数据，见 4.2）；Dictionary 存方块 → 1100 万键不可行。
- **后果**：数据**不可按距离卸载**（🟡9 "远处卸载未授权"正好不需要）；内存下界确定，预算不够只能走让步顺序①视距→②密度→③K→④M；高度 48 写进 `WorldSpec` 可配但不扩（R12-FR-006）。
- **灵敏度**：平面数组 + 单一索引归属 🔵；档位表 / 高度 / id 号段 🟡（数据）。

| 档位 W=D | 格数 | 3 平面数据 | 区块数（16²）= 烘图片数 | 常驻网格目标（顶点 16 B） | 用途 |
|---|---|---|---|---|---|
| 160 / 240 / 320 | 1.2 M / 2.8 M / 4.9 M | ≈3.7 / 8.3 / 14.7 MB | 100 / 225 / 400 | ≤12 / 30 / 60 MB | 160² = 回归基线基准快照（自洽哈希）；其余为开发档 / 低端让步候选 |
| 480 | 11,059,200 | ≈33 MB | 900 | ≤150 MB | **产线**（home + 三远征图各一张、一次只驻留一张） |

> 小场景 ≤96²（坦克 96² / 数学岛 32² / 指挥官 / 体验馆 32²）走 Live 源：≤1.3 MB 数据、≤36 区块、≤5 MB 网格。数据不随距离卸载；网格目标值待 S8 实测校正。**烘图加载与解压（R-02）**：每张烘图 = 一个 `BakedMapDef.res`（哈希 + 元数据）+ 按区块带分片的 `BakedSlice`（每片 = 16×16 列 × 48 × 3 平面 ≈ 37 KB 原始，`ResourceSaver.FLAG_COMPRESS` ZSTD 压缩态随 pck；480² = 900 片），**不是一整块 33 MB 资源**。进图时 `BakedSource.load(spec, sched)` **不做全量 `load()`**：主线程按"脚下圈 → 近 → 远"逐片 `load()` + 解压写入平面（事实 10b ✅：单线程 `.res` 反序列化在主线程同步完成 → 每片必须小），每帧 ≤2 ms / 1–4 片，受帧预算表（4.12）限速，在**过渡页期间**进行；脚下圈 9 片就绪即揭幕（闸封顶 600 ms），远景片边解压边入 Q4 网格化。压缩比**无官方数字** ⚠️：先烘一张 160² 量 ZSTD 比例外推（S12）。退路（S12 判据不成立时）：① 光平面降精度（单 nibble 天光 + 方块光查表）→ 片减 1/3；② 换 RLE + ZSTD；③ 首载只带 home 图、三张远征图按需拉次级 pck（`load_resource_pack` ⚠️ S7）。切图峰值不再有 2× 平面副本：旧图在过渡幕盖住后释放、新图分片写入，峰值 ≈ 1× 平面 + 在途片。

### 4.2 网格化与帧预算

- **决策**：网格化是**纯函数** `Mesher.build(区块 + 一圈边界切片, 图集布局) → 顶点数组`，有两个适配器共一个接口：`MeshBuilderGd`（typed GDScript，参考实现，桌面 / headless 用）与 `MeshBuilderJs`（`JavaScriptBridge`：区块 3 平面 + 一圈边界 ≈46.7 KB 经 `Marshalls.raw_to_base64` 成 ≈62 KB 字符串传入、JS 侧 `atob`→`Uint8Array`，返回 `Float32Array/Int32Array` 由桥 memcpy 进 `Packed*Array`——桥**非对称**：去程无数组通道、回程有，事实 6e ✅），Web 启动按 `OS.has_feature("web")` 选适配器；CI 差分比对两者逐字节相等。输出经 `ArrayMesh.add_surface_from_arrays` 直灌 Packed 数组（事实 6b ✅，不走 `SurfaceTool` 中间层）。每区块一个 `ArrayMesh`，≤4 个 surface：[0] 不透明（图集 + mip）· [1] 镂空（图集禁 mip、alpha 裁切、十字片双面）· [2] 透渲（水 / 玻璃，顶点 alpha = 水位）· [3] 自发光（夜灯 / 篝火火苗，加色）；全部区块共用 **4 个 ShaderMaterial**（同一张 256² 程序图集，uniform `u_dim` 昼夜、`u_fog` 边缘渐变、`u_glow` 随身光）。顶点 = `POSITION`(3f) + `COLOR`（RGBA8：r 方块光 / g 天光 / b 面向明暗 / a 水位或 AO），**无法线、无逐顶点光更新**。所有重活经 **FrameScheduler**：**四类队列**，每帧 `run_budget(usec)` 一次、按固定优先序出队——**Q1 脚下圈**（3×3，最高）→ **Q2 脏块重建**（编辑 → 所在块与边界邻块标脏 → 下帧重建，≤2 帧）→ **Q3 结算分片**（`edit_batch` 按 ≤32 格/片切片：每片同步做级联 + 增量光 + 流体计划 + 标脏 + 账本追加，跨帧完成；TNT 半径 3.5 ≈180 格 ≈6 片 ≈6 帧；**分片结算 ≡ 一次性结算**由 CI 锁；烘图分片解压与账本重放也走此队列）→ **Q4 铺满**（待建区块按距玩家排序，吃每帧剩余预算）。基线"远景数帧铺满"在 900 块 / 单线程下**改口为"按视距分帧铺满"**：脚下圈 ≤200 ms、全铺 ≤5 s，需要稳态 ≥180 块/s → S1 阈值（§10 A9）。清场次号 + 区块递增令牌作废陈旧结果；出生 / 传送只重排**未派发**部分。**不用** `WorkerThreadPool`（单线程构建回落到调用线程同步执行，事实 6d ✅）。LOD：`MeshPolicy.decide(距离) → {full | coarse | none}` 是可插拔接口，v0.1 只实现 `full`（🔴2 默认），`coarse` 的参数占位（R / B / N）按 W1-2 定稿登记但**不实现**。
- **理由**：单线程 Web 无 Worker（硬约束）→ "构建不占主帧"只能靠分帧；Godot 没有 Compatibility 可用的 voxel mesher；四通道分离 + 共享材质让 draw call = 区块数 × ≤4、无状态切换；烘光进顶点色避免逐帧光照计算（4.3）。
- **备选与为何不选**：`SurfaceTool` 逐面 add → 每块多一次对象往返，ArrayMesh 直接喂 `Packed*Array` 更快且与 JS 适配器同形；`MultiMesh` 每方块一个实例 → 万级实例 + 不能剔面，不选；Godot `occlusion` / LOD 节点 → 与"全细节常驻"冲突且 Compatibility 支持有限 ⚠️。
- **后果**：GDScript 吞吐是 **Spike S1**（阈值见 §8）；不过则 Web 走 JS 适配器（桥开销 ≈ 一次 ≈62 KB base64 字符串去、typed array 回，远小于计算，S1 含微基准）；`coarse` 预留缝不产生代码；"主线程被占住时动效不停"（基线 §6 ⑤）靠 §4.12 主线程预算表闭合（过渡页期间单帧 ≤16 ms）保证，不靠合成器线程——DOM/CSS 合成器过渡层作备选登记在 §10 A9。
- **灵敏度**：分帧调度 + 作废协议 + 四通道 🔵；每帧毫秒预算 / 派发数 🟡（S1 后定）；LOD 开关 🟡（🔴2）。

| surface | 材质（全区块共享） | 图集过滤 | 顶点 `COLOR` 语义 | 放什么 |
|---|---|---|---|---|
| [0] 不透明 | 无光照 ShaderMaterial，`u_dim` `u_fog` | `NEAREST_WITH_MIPMAPS`（修远处沸腾） | r 方块光 · g 天光 · b 面向明暗 × 色调 · a 预留 AO | 实心方块、岩浆、细件实心部件 |
| [1] 镂空 | 同上 + `alpha_scissor`，双面 | `NEAREST`（禁 mip 防边缘串色） | 同上 | 十字片（花草 / 树苗）、火把、薄板、门、细件薄片、玻璃板 |
| [2] 透渲 | 透明、深度写关、按区块排序 | `NEAREST_WITH_MIPMAPS` | a = 水位 / 9（上方同流体 = 1） | 水、玻璃 |
| [3] 自发光 | 加色 / unshaded 发光 | `NEAREST` | r = 自发光强度 | 篝火火苗、夜灯 glow、TNT 闪烁、灯笼 |

> 每区块 `ArrayMesh` 只建非空 surface（经 `add_surface_from_arrays` 直灌 Packed 数组）；`MeshInstance3D` 位于区块原点（顶点局部坐标，4d ✅）；碰撞**不**从网格生成（自写 AABB 读体素数据），省掉一份 `ConcavePolygonShape3D`；两网格适配器逐字节差分比对在 CI。

### 4.3 光照

- **决策**：`LightCore` 双通道体素光（天光 0–15 列顶直灌、六邻 −1；方块光火把 14 / 灯块 15 六邻 −1；挡光 = 实心且非玻璃非薄块非细件），整数 BFS；**全量结算 `settle_all()` 只在 Live 源建场时跑一次**（≤96² / 160² 回归基线）；**Baked 源的光场随图烘入，运行时从不 `settle_all()`**——账本重放与玩家编辑走**同一条增量管线** `LightCore.on_edit(cells)`（挖 = 去除 BFS + 重灌，放 = 单点扩散，每格 O(邻域)），返回脏包围盒 → 标脏区块（R-01；否则等于每次进图在 iPad 主线程重跑 1100 万格 BFS，与决策 3 自相矛盾）。顶点光烘进 `COLOR.rg`；昼夜 = 每帧改一次共享材质 `u_dim`，**零重建**；非昼夜模式 `u_dim` 恒 1.0。动态灯**全场景 ≤2 盏** `OmniLight3D`（玩家随身光、坦克炮口 / TNT 闪光），火把 / 灯笼 / 篝火 / 镇夜灯**不是**动态灯——它们是方块光发射体 + surface[3] 自发光面；**不开阴影**（R2a-FR-047）。
- **理由**：Compatibility 每网格动态灯 Omni 8 / Spot 8、全场 32 / 视图，**超限静默丢弃**（事实 4a ✅；4.7 起按 mesh 选最近相关光 GH-107234，10c ✅，但本文不依赖）；渲染器"低基础成本、高扩展成本"——物体 / 光数量是主要代价（4c ✅）→ 顶点烘光 + 无光照材质 + ≤2 盏灯是 WebGL2 最省路径；NFR-08 "夜灯零逐帧动态光源"；阴影是唯一多 pass 项（4a ✅）故不开；auto-exposure 在 Compatibility 不可用（10c ✅）→ 昼夜只靠 `u_dim`。WebGL2 下深度 24 bit 无 reverse-Z（4d ✅）→ 相机 far ≤256、顶点坐标以**区块原点为局部原点**（4.2）。
- **备选与为何不选**：Godot `OmniLight3D` 每火把一盏 → 夜晚 60+ 盏超每网格上限且逐帧开销，不选；`LightmapGI` / `VoxelGI` → Compatibility 不支持；`u_glow` 做随身光 → 保留为材质缝（与旧 `uGlowPos` 同义），动态灯只是可选叠加。
- **后果**：增量 ≡ 全量不变量由 CI **差分比对锁**执法：对每张发布烘图，headless 随机 200 步编辑后 `settle_all()` 全量算一次逐字节比对（`settle_all()` 只出现在 Live 源建场与此差分比对，运行时 Baked 路径零调用——质量门禁：`res://src/engine/gen/baked_source.gd` 与 `app/` 不得引用 `settle_all`）；烘入光场本身是不动点（构建期由生成器 `settle_all` 产出）；"天 / 雾随到边距离渐变"走 `u_fog` uniform（零分配）。
- **灵敏度**：🔵（渲染器硬约束 + NFR-08）；光源表 / 挡光规则 🟡（数据）。

### 4.4 物理与碰撞

- **决策**：**自写 AABB 核心**，不用 `CharacterBody3D` / Godot 物理服务做体素碰撞。`AabbCore.step(state, intents, 1/60)`：按格判定碰撞、细件按 `ShapeCore` 盒判定（恰好贴面不算重叠）；贴地水平受阻 → **先试步高 0.6**，否则自动跳（触屏默认开 / 桌面默认关）；轴向子步 ≤0.25 格、坠落限速 −30；六分支：步行 4.317 / 疾跑 5.612、飞行、游泳（0.55×、浮力、气尽 15 s 后 2/s）、岩浆、蹚水、滑翔（离地 >2 自动展翼、缓降 −0.7、水平 5.0、取消闩锁）+ 气流乘流。**只报事件** `landed(fall)` `void_fall` `splash` `stepped_up`，伤害归模式。玩家位置 / 速度 / 贴地 / 朝向 / 飞行态**只有物理每帧写**，其余走意图入口（传送、飞行切换、滑翔装备、疾跑政策）。怪物与玩家共用同一 `AabbCore`（AI 写意图）。射线 `RayCore` = Amanatides-Woo DDA + 细件盒求交，供瞄准 / 相机防穿墙 / 怪物落地。渲染层用 `SmoothFollower` 在两次物理状态间**手动插值**（`physics_interpolation` 默认关、8b ✅，不依赖它）。**怪物理分档（R-04）**：探险 / 坦克的怪（同屏敌对 ≤18 已封顶）与玩家共用 `AabbCore` 全步；竞技场怪（单队上限 1000）走轻量运动学 **`MobKinematics`**（整数格步进：AI 意图 → 下一格 + 朝向，碰撞只查格实心与细件盒，无子步 / 无六分支），**按游戏刻轮转**——每游戏刻只推进 `Clock.tick % S == k` 的分片，S 由 S1 的"1000 怪 × 1 tick"基准定；轮转表由游戏刻索引决定，**与帧率无关**（掉帧 = 慢放，不跳片；🔴6"游玩模式行为面不回归"因此不破）。渲染经 `SmoothFollower` 插值掩盖步进。血条归 `HudCore`（`MobHealthBar` 子项，惰性重绘：hp 变化帧才写、离屏不画；NFR-08）。
- **理由**：官方原文 **"Physics in Godot … is not deterministic"**（事实 8e ✅）→ 任何要进重放 / 回归的状态都不能建立在 Godot 物理服务上；步高 0.6、细件盒、六分支、子步防穿透都是体素语义，Godot 物理服务给不了；自写核心 = headless 零引擎依赖直测（NFR-10）；单线程下省掉每区块碰撞形状的构建与物理服务开销。
- **备选与为何不选**：`CharacterBody3D` + 每区块 `ConcavePolygonShape3D` → 碰撞网格与渲染网格双份构建、步高要自写、headless 要起物理服务，不选；Jolt（4.4+ 默认）→ 同上；只用 Godot `PhysicsRayQueryParameters3D` 做射线 → 不认细件盒，不选。
- **后果**：物理可在 `--headless` 下逐帧轨迹哈希回归（自洽确定性，🔴6 默认）；`physics_ticks_per_second=60` 固定步长保证确定性；可考虑导出时裁掉 3D 物理模块省 wasm（S7 之后）。
- **灵敏度**：自写 + 固定 tick 🔵；分支数值表 / 步高 / 缓降 🟡（数据）。

### 4.5 确定性与重放

- **决策**：① `RandCore` = 自写整数 LCG（GDScript `int` 64 位，显式整数运算），**单一派生式** `seed = base ⊕ level ⊕ board ⊕ trial`（基线 🟡8）；`randf / randi / randomize / RandomNumberGenerator` 在 `RandCore` 外禁用（质量门禁）。② `Clock`：`physics_ticks_per_second=60` 固定累加（事实 8b ✅ 默认即 60），20 tps 游戏刻每 3 个物理 tick 推进一次；计划刻用 `(tick, seq)` 键的优先队列保证稳定序；暂停冻结；引擎掉帧时 `max_physics_steps_per_frame=8` 最多追 133 ms（官方语义是**慢放**不跳步，接受）；后台切回**丢弃积压**（累加器钳到 ≤1 tick），既不灌时长也不爆刻。③ 浮点：引擎 `real_t` 在标准构建是 **32 位**（`Vector3` 等），GDScript `float` 是 double（8c ⚠️ 低置信）→ 游戏状态**只用整数与四则**，物理状态统一用 GDScript 标量（不混用 `Vector3`）避免精度层级混乱；`sin/cos/sqrt/pow` 跨 libm 不保证 → 只许在表现层。玩家 / 怪物坐标是 double 但**不进重放状态**（不进重放 ≠ 不存档：见下表）。④ 重放：账本按插入序经**运行时同一条 `VoxelWorld.edit()` 管线**重放（重放期关级联 / 流体 / 掉落，但**光照照常走增量 `LightCore.on_edit`**，每格 O(邻域)，与玩家编辑零差别），重放经 FrameScheduler Q3 分帧限速（≈13k 条 / 图）；**重放后不 `settle_all()`**——烘入光场已是不动点，"增量累计 ≡ 全量"改由 CI 差分比对锁执法（§4.3 后果）；`settle_all()` 仅 Live 源建场调用（R-01）。
- **理由**：PR-140 / NFR-09 是全组最高频红线；跨引擎逐字节一致**不作需求**（🔴6 默认），所以不必复刻旧 LCG 常数与 `hashRand [0,0.5)` 值域。
- **备选与为何不选**：`RandomNumberGenerator.seed`（PCG32，同 seed 同序列，事实 8a ✅）→ 可用，但无雪崩效应须 hash 种子、默认种子每次启动不同、常数不归我们控、质量门禁难分"合法使用"；自写 LCG 让"禁用 `randf`"的质量门禁规则一刀切，不选引擎 RNG；`Engine.get_physics_interpolation_fraction` 做插值 → 表现层可用，但不碰状态。
- **后果**：两次建场哈希、随机 200 步编辑后重放哈希、增量 ≡ 全量，三类锁在 CI；`Time.get_*` 零墙钟质量门禁（R5）。
- **灵敏度**：🔵；LCG 常数 / 种子派生式 🟡（一个常量文件）。

| 状态 | 类型 | 进重放？ | 不变量 / 测试 |
|---|---|---|---|
| 方块 id / 光场 / 水位 / 账本序 / 计划刻队列 / 游戏刻计数 / 日期键 | 整数 | **是** | 两次建场哈希、随机 200 步编辑后重放哈希、增量 ≡ 全量 |
| 玩家 / 怪物 / 傀儡 / 矿位（`EcoCore` 位置账本）坐标速度 | double | 否（**但以 double 存档**：JSON 数字，GDScript `float` 序列化走 `String.num()` 17 位有效数字往返，同平台逐位相等；跨平台 libm 不保证故只作"位置提示"，进图后经 `AabbCore` 落地校正 ≤1 格） | 单次运行内逐帧轨迹哈希（自洽回归）；存档往返同平台逐位相等 |
| 出题 / 判分 / 掷骰 / 布局种子 | 整数（RandCore 单派生式） | **是** | 同关同题序（🟡8）、200 种子生成即可解 |
| 粒子（按格派生整数流）· 表现插值 / 相机 / 动画（double + 超越函数） | 混合 | 否 | 同格同流（NFR-09）；表现层不进任何存档与事件 |

### 4.6 模式框架

- **决策**：模式清单 = `res://data/modes/*.tres`，每行一个 `ModeSpec`（`id` `title` `icon_key` `scene` `klass ∈ {play, camp, dev}` `budget ∈ {play, camp_focus, camp_math, camp_robot, none}` `mood` `save_policy ∈ {none, own, ledger}` `gated` `dev_only` `has_config_page` `chrome[]` `touch_actions[]` `phrase_key`）。`ModeBase` 生命周期 `init(host) → enter(params) → pause ↔ resume → exit → cleanup`；两个壳是其子类：`PlayShell`（HUD 显隐 + ≤10Hz 节流、触屏动作键声明、暂停面板、坠虚兜底、关页钩子）与 `CampShell`（今日页五层骨架、战利品 HUD、图章仪式、家长门、结算件、预算账本接口）——竞技场 / 坦克 / 建造继承 `PlayShell`，三营继承 `CampShell`，探险 / 体验馆直接继承 `ModeBase`。**切换协议只有一处**（`ModeHost.enter(id)`，深模块）：有按下前导则盖幕 → `await process_frame` 一帧 → 旧 `exit()` → **host 统一清场**（`World.clear()`、实体 / 载具 / 掉落释放、手持清空、飞行态关、会话回调解除）→ 旧 `cleanup()` 并释放场景 → 实例化新场景 → `init()` → `enter()` → 等揭幕闸（脚下圈就绪，封顶 600ms）→ 揭幕。主菜单卡、时限成员、限额文案、BGM 情绪、存档政策、过渡幕皮肤**全部从 ModeSpec 派生**。
- **理由**：PR-130/131/132 要求"一处登记全部派生"与"清场在新模式初始化前完成"；旧仓"兜底五件"长在模式文件里正是因为清场没有单一主人。清场集中在 host 后，"哪些东西跨模式存活"变成 host 的一张声明表，而不是每个模式的自觉。
- **备选与为何不选**：每模式一个 autoload（`godot-reset-prep` 的设想）→ 8 个全局单例、什么都能被谁碰到，清场无法集中，不选；`get_tree().change_scene_to_file()` → 没有"旧清完再新初始化"的时序钩子，不选；用 Godot 的 `PackedScene` 继承做壳 → 场景继承对 HUD 这种深树很脆，用脚本继承 + 组合。
- **后果**：新模式 = 一个 `.tres` + 一个目录（`<id>.tscn` + `<id>.gd` + core + kit）；质量门禁：每个 ModeSpec 的场景存在且根脚本继承正确的壳；每个 `ModeBase` 子类有且仅有一个 ModeSpec（双向）；`?preview=1`（🔴5）= `dev_only` 行的只读子模式，仍走同一 `enter()`，只是 store 换成只读包装。
- **灵敏度**：框架 + 清场协议 🔵；ModeSpec 字段集 / 三类政策 🟡（PO 改目录只改 .tres）。

| 钩子 | 何时 | 谁调 | 模式必须做 | 模式不得做 |
|---|---|---|---|---|
| `init(host)` | 场景实例化入树后、`enter` 前，一次 | ModeHost | 读 ModeSpec、建子节点、订阅事件 | 读档写档（档由壳统一） |
| `enter(params)` · `pause()` / `resume()` | `init` 后、揭幕前；暂停键 / 失焦 / 过渡时 | ModeHost / PlayShell | 装场（`World.load` + 入队）、施加 chrome、开始计时；暂停时冻结本模式计时（清按住由壳做） | 直接释放共享实体；停 `Clock`（全局，由 host 统一） |
| `exit()` | 收到退出意图（返回 / 到量 / 切模式） | ModeHost | **同步 flush** 本模式账本（幂等） | 新模式初始化后还写档 |
| `cleanup()` | `exit` 后、释放前 | ModeHost | 解除订阅、释放模式私有节点 | 碰 `World` / 实体账（host 清） |

> **host 清场**（无钩子、不可覆盖）发生在旧 `exit` 与新 `init` 之间：`World.clear()` · 实体 / 载具 / 掉落释放 · 手持清空 · 飞行关 · 会话回调解除 · 在途网格作废。任一钩子抛错 → host 撕掉过渡幕并回主菜单（不留死页，PR-094 A9）；`exit`/`cleanup` 双路径都调 flush，但 flush 幂等（脏标记清除）。

### 4.7 数据驱动注册表

- **决策**：每张表 = `src/data/<x>_def.gd`（`extends Resource`，`@export` 字段 + `@export_enum` 提示）+ `res://data/<表>/` 目录；**行数 ≤50 的表一行一 `.tres`**（方块 / 物品 / 配方 / 怪 / 造型 / 维度 / 地图 / 蓝图 / 音效 / 话术 / 模式），**大表单文件数组**（三营关卡 100/120/100、提示表）。`Registries`（`Game` 持有）启动时目录扫描 + 按 `id` 排序，对外只给类型化数组；"加一行 = 加一个文件，不改代码"。**唯一权威的守卫**（GUT headless）= 引用闭合：`recipe.out ⊆ items`、`mob.drops ⊆ items`、`mode.mood ∈ 曲库情绪`、代码中 `sfx("…")` 字面量 ⊆ 音效表、图标键 ⊆ 工坊键、`phrase_key` 用到的 ⊆ 话术表、`block.shape ∈ 形状表`、`map.dim ∈ 维度表`、id 唯一。导出时 Godot **自动把 `.tres` 序列化为二进制 `.res`**（事实 10b ✅：运行时含 Web pck 无文本解析成本）；资源类型一律 `class_name XxxDef`、不用脚本 inner class（10a ✅ 否则序列化失败）；质量门禁加一条"加载全部 `.tres` 无断引用"。
- **理由**：数据与算法分家（§6 原则）；Resource 有编辑器与类型提示、`.tres` 可 diff；NFR-12/14 要求"加一行不改代码 + 防错网"。
- **备选与为何不选**：JSON/CSV 文件 → 无类型、启动期 `JSON.parse` 占主线程、编辑器零支持，不选（但 `tools/` 可提供 JSON→`.tres` 转换给非程序员）；GDScript 常量表（旧 `config.js` 形态）→ 数值写进代码、合并冲突、不可被编辑器读，不选；第三方数据库插件 → 过度设计。
- **后果**：注册表反射能力天然解决旧仓 `MODES` 影子清单问题（目录即清单）；"两份几何"由 `ShapeCore` 单源守卫；掉落表 `MOB_DROPS` 等行内注释承载的折算出处迁为 `note` 字段。
- **灵敏度**：机制 🔵；表内容与字段集 🟡（便宜）。

### 4.8 存档

- **决策**：`SaveStore` 接口（`read(key)` `write(key, bytes)` `flush()` `persistent`）四个适配器：`LocalStorageStore`（JS 桥同步写 `localStorage`，写即落、无异步窗口；配额 ≈5 MB，**计量单位 UTF-8 / UTF-16 未核** ⚠️ → S3）· `UserDirStore`（`user://save/<key>.json`，**桌面默认**；Web 上底层是 IDBFS，写入先进 MEMFS、**写关闭后的下一帧才异步 sync 一次、一次一在途、无完成回调**——事实 1a/1b ✅，页面在此之前被关即丢最后一段）· **`DualStore`（Web 默认，S-02）**：同一笔写**先同步写 `localStorage` 再写 `user://`**；读序 = localStorage 有且可解 → 用之，否则回落 `user://`（覆盖 localStorage 被驱逐的情形），两份都坏 → 保留原字节 + 默认；`persistent` = 两者皆 true。**为什么是双写而不是换介质**：事实 1b ✅ 只证明 `user://` 单写有"写关闭 → 下一帧异步"窗口，**不足以否定基线 🔴8 的 IndexedDB 默认**（IDBFS 真实丢档窗口未量、`force_fs_sync` + 等 ≥1 s 的补救链未测）——所以 v0.1.1 保留两者，S3 出数后二选一（§10 A4）· `MemoryStore`（开发态隔离）。Web 若 `localStorage` 不可用（禁 cookie）回落 `UserDirStore` + 每次写后 `JavaScriptBridge.force_fs_sync()` + 关页前 ≥1 s 等待（仍不保证）。上层 `SaveSlot`：每槽 `{_v, data}` JSON；`decode()` 沿迁移链逐级升；**未来版本回落默认但原字节保留**（`<key>.raw_future`）；损坏 → 默认 + 原字节保留（`<key>.corrupt`）；默认值只补缺失键。写策略：**即时档**（预算 / 背包 / 三营 / 轮换 / 音量）每笔事务直写；**世界档**（探险 7 桶、建造按场景）按游戏刻 5 s 节流 + `exit()`/`cleanup()` 双路径幂等 `flush_all()` + **pagehide 兜底**（JS 桥注册 `window.pagehide` → 回调 `Save.flush_all()`；经 `create_callback` 回 GDScript 是否在卸载前执行 ⚠️ 未核 → S10，故兜底只算**尽力而为**，正确性只靠即时档直写 + 世界档 ≤5 s 节流这一明示的可接受损失）。**localStorage 总量预算（S-02）**：探险世界档 7 桶 + 建造 2 桶各 ≤190 k 字符 ≈1.7 M、即时档（三营 3 + 任务 + 背包 + 大宝箱 + 轮换 + 图章 + 音量 ≈9 槽 × ≤30 k）≈0.27 M → **合计 ≈2.0 M 字符**；按 UTF-8 ≈2 MB、若浏览器按 UTF-16 计 ≈4 MB（5 MB 配额下余量 <20%）。超限策略三级：① 单槽 >190 k 字符 → 拒写 + 孩子可感知 toast、不清脏（PR-045）；② 浏览器抛 **`QuotaExceededError` → 可感知**（toast"存档空间满了，请导出备份"）+ 自动降级：非当前维度的世界档只保留 `user://` 副本（IndexedDB 配额远大于 localStorage），当前维度与即时档照写；③ 两者皆拒 → 拒写最新 + 提示导出；永不静默丢。尺寸档对账在读档时做纯平移（K=1，y 不动，幂等）。首屏"开始"后经 JS 桥调 `navigator.storage.persist()`（引擎不替你调，事实 1c ✅；**它对 localStorage 的覆盖面** ⚠️ 未核 → S3，官方目标介质是 IndexedDB），`persistent=false` 时提示"这次进度不会被记住"（事实 1d ✅：官方无任何"保证持久"承诺）。dev：非产线档 / demo → `MemoryStore`；`?dev=1` → 真档（🔴5）；`?preview=1` → `ReadOnlyStore` 包装（写入落内存覆盖层）。导出 / 导入：Web `JavaScriptBridge.download_buffer()`（官方明说用于存档下载，须在用户手势内 ⚠️1d）、`<input type=file>` 导入 ⚠️；桌面 `FileDialog`。
- **理由**：PR-040~046 "永不抛、永不空、失败不丢档"是 Core；🔴8 默认把服务端降为可选增强，于是"换设备也能继续"改口为"导出存档带走"，家长加时改走本机家长面板 GUI（`parent_extra` 槽，按日期作用域）。
- **备选与为何不选**：`ConfigFile`（INI）→ 无嵌套，不选；`ResourceSaver` 存 `.res` → 家长不可读、不可手备份，不选；保留 `SyncDB` 式服务端双写 → 需要自架服务端与设备 ID，违背 🔴8 默认；可作**未来 `HttpStore` 镜像适配器**（接口已留）不在 v0.1 实现。
- **后果**：PR-041（镜像回填后再建账）与 PR-050（失联冻结）随 🔴8 **默认消失**（§6 标 ❌）；Web 同步介质 = 双写（Safari 对脚本可写存储有驱逐政策 ⚠️，S3 一并实测杀标签页持久性、IDBFS 丢档窗口与 `persist()` 覆盖面）；`user://` 在 Web 同时承担双写备份与导入 / 导出的中转。
- **灵敏度**：版本链 / 迁移 / 不丢档 🔵；介质（Web 双写 vs IndexedDB 单写 vs `localStorage` 单写）🟡 待 S3；服务端 🔴8。

### 4.9 UI 框架

- **决策**：全 Control 树 + 锚点。全局 `display/window/stretch/mode=canvas_items` + `aspect=expand`（事实 3c ✅：3D 不受影响、2D 按目标分辨率渲染）；基准 1024×768（iPad 2048×1536 恰为 2×），`scale_mode=fractional`（`integer` 在**窗口小于基准尺寸时会裁切**，事实 3d ✅；Safari 工具栏收起是否触发这一裁切 = 3d 的**待验项**而非已核结论 → S6）；像素图标以 4× 源纹理 + `NEAREST` 过滤绘制，避免缩放伪影。安全区：`DisplayServer.get_display_safe_area()` 在 Web **未实现**（事实 3b ✅，回落窗口矩形）；**保留默认 HTML shell（无 `viewport-fit=cover`）**，canvas 不会被铺到刘海 / Home 条下 → 窗口矩形 ≈ 安全区，零代码；若日后自定义 shell 加了 `viewport-fit=cover`，则经 JS 桥读 CSS `env(safe-area-inset-*)` 注入根 `Control` 四边 margin。热区：**以 CSS px 定义**——`TouchSize.ensure(design_px) → ≥48 CSS px`（热区 ≥ 视觉区且不随拉伸缩放变小，PR-085）。换算：基准单位 → CSS px 的系数 k = canvas CSS 宽 / 1024（经 JS 桥读 `getBoundingClientRect`，每次 resize 更新）；横屏 iPad 2048×1536 时 k = 1（1 单位 = 1 CSS px），竖屏 1536×2048 时 k = 0.75 → 最小热区 = 48 / k = **64 单位**（v0.1 写 48 单位 = 36 CSS px，**失守**，S-03）。**竖屏策略**：默认 `aspect=expand` 下竖屏只是多露内容、热区按上式换算已不小于 48 CSS px，但横屏设计的 HUD 在竖屏是否可用属体验决策——**锁横屏（竖屏显示"请横过来"过渡页）vs 竖屏单独布局**列 §10 A10 待 PO；Web canvas 像素是否含 DPR ⚠️ 事实文件无 → S6 验。面板族共享 `PanelShell` 场景（遮罩 + 头部 + 格区），`PanelStack` 管模态与 Esc/✕ 统一关闭；HUD 经 `HudCore` ≤10 Hz 节流且不变不写、Signal 事件驱动。零文字：所有文案经 `PhraseTable`，图标经 `IconWorkshop`；`TextFallback` 气泡只在 TTS 无声时出现。**字体**：Godot 内建字体无 CJK → 构建期按话术表**子集化**一款开源 CJK 字体（仅话术用到字符，预计 ≤300 KB），这是"不引字体"红线的合规形态（红线针对图标 / 素材字体）。减弱动效：JS 桥 `matchMedia('(prefers-reduced-motion: reduce)')` ⚠️ 一次性读取。对比度 ≥4.5:1、无纯黑纯白：调色板表在 `data/`。
- **备选与为何不选**：`stretch/mode=viewport`（官方"推荐像素风"）→ 3D 也按基准分辨率渲染再放大，iPad 上世界糊掉，不选；3D 与 UI 分 `SubViewport` 各取所需 → 多一层合成与坐标换算，留作 S6 备选；用 `Theme` + `StyleBoxFlat` 做品牌框 → **采纳**（厚边 / 硬投影用 stylebox 表达，不画位图）。
- **后果**：像素 HUD 在 1.5× 等非整数缩放下会有轻微不均——S6 实机判定是否需切 `viewport`；热区换算依赖 JS 桥给出的 CSS 尺寸（不再声称"与 DPR 无关"）；过渡页对读屏隐藏：`TransitionVeil` 根节点在无障碍树标"装饰 / 隐藏"（Godot 4.7 无障碍属性 + JS 桥 ARIA ⚠️ S10，NFR-20）。
- **灵敏度**：框架 / 面板栈 / 节流 🔵；基准尺寸 / 热区数值 / 皮肤 token 🟡（便宜）。

### 4.10 输入抽象

- **决策**：InputMap 定义**语义动作**（`move_*` `jump` `ascend` `descend` `attack`=主动作 `use` `pause` `view_toggle` `hotbar_*` `inventory`），桌面键鼠绑定；触屏控件（`TouchScreenButton` 动作键、自绘动态摇杆 `Control`）**发同样的动作**——玩法代码只读动作，不知道设备。`emulate_mouse_from_touch=true` 保持默认（事实 3a ✅）供 UI `Button` 吃触摸；世界层手势吃**原始** `InputEventScreenTouch/Drag`（`_input()` + `set_input_as_handled()`），S5 验证"已处理的触摸是否仍派发模拟鼠标"——若否则加一帧抑制窗（R2a-FR-024）。`GestureCore`（纯）分类：轻点 ≤250 ms / ≤12 px = 指尖放置 / 交互；拖动 = 视角（另一指可同时按键）；静止 ≥250 ms 无动作；主动作按手持分派：可放置物一按一放、空手 / 工具 / 铲子按住 ≈250 ms/块连挖松手停（PR-081），图标随手持切换。桌面指针锁 = `MOUSE_MODE_CAPTURED`；触屏"进行中"= 同一状态位（暂停 / 菜单 / 恢复对偶）。失焦 / 切后台 / 解锁 → `NOTIFICATION_APPLICATION_FOCUS_OUT` 等 → `InputRouter.clear_holds()`（键、摇杆、连挖场）。防捏合 / 双击缩放 / 拖蓝：JS 桥给 canvas 加 `touch-action:none` / `user-select:none` + 拦 `gesturestart` ⚠️。相机：三视角循环、统一瞄准射线（眼 → 准星或触点；越肩先推到肩平面）、防穿墙走 `RayCore`、第一人称手物在独立 `SubViewport`（永不插墙）。
- **备选与为何不选**：关掉鼠标模拟、UI 全用 `TouchScreenButton` → 它是 Node2D、不进 Control 布局，UI 要自己排版，不选；只吃模拟鼠标、不读 ScreenTouch → 多指并行（摇杆 + 视角 + 按钮）做不了，不选。
- **后果**：桌面"右键 = 放 / 用"与触屏"轻点 = 放"都映射到 `use`；灵敏度差异（🟡20）作设置项延后；`?touch=1` 桌面预览 = JS 桥或 `emulate_touch_from_mouse` 运行时切换。
- **灵敏度**：统一语义动作 + 失焦清按住 🔵（PR-083/084）；键位 / 阈值 / 按钮尺寸 🟡（数据）。

### 4.11 音频与 TTS

- **决策**：总线 Master / Music / SFX 三条；Web 默认 **Sample 播放**（事实 5a ✅：首播时在主线程把整条流解码成 PCM 常驻，3 s 立体声 ≈1 MB）→ 短音效（≤3 s）用 Sample 并在"开始"后**预热**（音量 0 各播一次）；**BGM：≤4 首、每首 ≤60 s**（Sample 下常驻 PCM = 帧数 × 2 ch × 4 B——事实 5a ✅ `createBuffer(2,…)` 是立体声 Float32，**单声道源不减半**；是否按引擎 mix_rate 44.1 kHz 重采样 ⚠️ 未核 → S9 量。按 44.1 kHz 上界估 1 首 ≈21 MB、≤4 首 ≈84 MB，入 §4.12 内存表；v0.1 的"单声道 22 kHz ≤8 首 ≈ ½ 体积"低估一倍以上、最坏 ≈255 MB，撤回）。**切 Stream 的退路与调研冲突**：`godot-web-export-research` §⑦ 建议 Web **勿切 Stream**（threadless 下延迟大）——故默认不切；仅当 S9 实测 Stream 切歌延迟 ≤1.5 s **且** PCM 实测超内存表时才允许切，S9 两项同测；高频音效（脚步）走单个 `AudioStreamPolyphonic`（事实 5b ✅，默认 32 复音）而非 N 个播放器。音效表 `SfxDef{stream, synth{kind, params}, gain_desktop, gain_touch, priority, cooldown_ms, credits}`；`VoiceGateCore`（纯）：同时发声 ≤8（触屏）/ ≤12（桌面），超限抢占最老且最低优先级，同类冷却窗不重复；播放器池启动期建好、播完回收（PR-069）。**合成回退 = 启动期按 `synth` 参数程序生成的 `AudioStreamWAV`**（正弦 / 噪声 / 包络），不是 WebAudio 振荡器——Sample 模式下同样可播、零节点管理；样本缺失 / 加载失败即落回退（永不哑）。BGM：`MusicDirectorCore` 纯状态机 idle→waiting→playing→silence，稀疏调度（首曲 0.8–2 s、曲毕留白 4–10 s、换情绪 1.2 s 交叉、同情绪不打断；允许单曲循环但保留留白，🟡18）；情绪唯一权威 = `ModeSpec.mood`。响度：总线基线 music .30/.25 · sfx .9/.8 · master .8 × 家长滑杆；素材入库归一 −21 LUFS、真峰 ≤ −2 dBTP；每条 5 ms 淡入；增益变化平滑。解锁：**"开始"必须是游戏 canvas 内的 Control**（事实 5c ✅：引擎在 canvas 输入回调里自动 `resume()`，HTML 按钮不算）；iOS 手势前排队的音频不补播 → resume 后再 `play()`；切后台后挂起期排队事件**丢弃陈旧**不扎堆。**TTS**：`SpeechWeb` **走 JS 桥自建 utterance**（`get_interface("speechSynthesis")`，设 `lang="zh-CN"`、`onend/onerror` 经 `create_callback` 回传、回调引用持有——事实 2d ✅），**不用** `DisplayServer.tts_*` 的 Web 封装：它按 `voice.name` 精确匹配、不设 `lang`、无 `voiceschanged` 监听、首屏声音列表常空（事实 2a/2b ✅）；桌面适配器 `SpeechDesktop`（`DisplayServer.tts_*` 原生）；`SpeechSilent` 兜底。iOS 首次 `speak` 须在手势调用栈内（2c ⚠️ 中）→ **JS 侧一次性 `touchend/click` 监听器预热**（空 utterance；"空 utterance 是否算有效 speak"未核 → S4 用非空静音句对照）+ 声音列表 500 ms × 5 次重试取 zh-CN。**降级触发必须可检测（S-04）**：iOS 拒绝是"无 error 无事件"（2c），不能靠 `onerror` → 加 **`onstart` 看门狗**：`speak()` 后 1500 ms 内无 `onstart` 即记一次"哑"，**连续 3 次哑 → `fallback_mode=true`**（本次会话）；"零 zh 声音"的判别时机 = 预热后 500 ms × 5 次仍空 → 定案，每次"开始"重新探测。**显式降级链**（🔴4 新 FR）：不可用 / 零 zh 声音 / 连续哑 → `fallback_mode=true` → 每次 `say(key)` 同时发 `fallback_text(key)` → `TextFallback` 气泡 + 图标高亮；可选 ≤20 句关键话术预录（体积预算门控）。让路：`speech_started/ended` → Music 总线 ×0.08（0.25 s）再回升（0.8 s），**只降不升**（目标 = min(当前, 压低值)）。延迟口径：Web 总延迟 ≈27 ms + 浏览器基线 5–20 ms（事实 5e ✅）→ 训练营反应时以**刺激呈现帧**计时，音频延迟作为固定系统偏差登记在家长面板说明。
- **备选与为何不选**：`DisplayServer.tts_*` 作 Web 主通道 → 已核实可用但有 2b 三处缺陷（不设 `lang` / 无 `voiceschanged` / 名字精确匹配），不选；全部预录 → 话术带变量（"你连续答对 N 个"）无法预录、体积不可控；Godot `AudioStreamGenerator` 做合成 → **事实文件无"Sample 模式不支持程序化生成"此条** ⚠️（v0.1 误引 5c，S9 顺带验）；即便可用，单线程下每帧喂数据与帧预算冲突，不选；BGM 不设上限地走 Sample 全量解码 → 最坏 ≈255 MB 与 NFR-01 冲突，不选（故 ≤4 首 × ≤60 s 并入内存表）。
- **后果**：iOS 静音拨片 / 后台中断行为 ⚠️5d（社区共识 Web Audio 不受拨片控制，置信度中）归 S9；BGM PCM 真实字节数（是否重采样到 44.1 k）与按播放器切 Stream 的能力 / 延迟 ⚠️ 未核 → S9；TTS 看门狗 1500 ms × 3 次为初值 → S4 校准；TTS 在 Godot 音频图之外，让路靠 `Sound` 内部联动而非总线侧链。
- **灵敏度**：永不哑 / 发声门 / 让路 🔵（PR-060/062/066）；调度区间 / 响度数值 🟡；TTS 通道 🔴4。

### 4.12 性能预算与分档

- **决策**：`QualityCore`（纯）启动分档：触屏 = `DisplayServer.is_touchscreen_available()`；低核 = `OS.get_processor_count() ≤ 2` ⚠️（Web 上是否映射 `hardwareConcurrency` 待核）→ 低核触屏初始 3D 分辨率缩放封顶（`rendering/scaling_3d/scale` 台阶 1.0 / 0.85 / 0.7 / 0.55 ⚠️Compatibility 生效性 4b ✅ 未列、bilinear 推定可用，S6）；降快（持续 <45 fps）升慢（持续 >55 fps）、45~55 死区不动、升档观察窗内再降 = 该档本场封顶、档位不跨会话；LPM 守卫：帧间隔紧带（≈33 ms × 60 帧）判定为系统钉帧 → **冻结降档**（误判方向 = 不降，保守无害）。零回归纪律：每条优化的触发条件严格窄于"触屏"（NFR-04），写进 `QualityCore` 的条件表（数据）。内存：数据平面固定（480² ≈ 33 MB）；顶点 16 B（旧 44 B）→ 常驻网格目标 ≤150 MB；**BGM PCM 入表**（S-01，见下表）；烘图分片压缩随 pck、一次只驻留一张图（切维度释放前图）；WASM 峰值目标 ≤600 MB（S8 实测，分项见内存表）。观测：`?perf=1` HUD（fps / 缩放档 / draw calls / 三角形 / LPM / **各帧预算片实测** / 上下文丢失计数 ⚠️经 JS 桥监听 `webglcontextlost` / 疑似击杀重载计数经 JS `sessionStorage` 心跳，与旧 PerfKit 同法）。**帧预算（R-03 / S-06）**：NFR-02 说"游戏逻辑不设毫秒预算"——这约束的是**玩法逻辑不得按时序分支**；但 Web 单线程硬约束下"主线程每帧总预算"必须**闭合**，否则过渡幕定住、爆炸冻结。v0.1.1 补**主线程预算表**（下表）：它是调度器参数 + 质量门禁阈值（每片自测、超限走"超了怎么办"列），不是玩法时序依赖；建议值标 🟡，S1 后由 PO 认可（§10 A6）。
- **备选与为何不选**：DPR 封顶（旧手段）→ Web 上 canvas 像素比由导出 `canvas_resize_policy` 控制，无逐项目 DPR 设置 ⚠️；用 `viewport` 拉伸整体降分辨率 → 连 HUD 一起糊，不选。
- **后果**：粒子总量上界且低核档减半、每帧派发减半、发声 ≤8；流体预算 **128 格 / 游戏刻**（20 tps，即每物理 tick 平摊 ≈43 格；🟡16 可行性归 S1 同批 spike，阈值 4 ms/刻）——全文统一按"刻"口径，不再与"每帧"混用。
- **灵敏度**：分档机制 🔵（NFR-03/04）；阈值 / 台阶 / 预算数字 🟡。

| 常驻项（480² 产线） | 估算 | 口径 / 来源 |
|---|---|---|
| 3 平面数据 | ≈33 MB | 11.06 M 格 × 3 B |
| 常驻网格顶点 | ≤150 MB | 顶点 16 B；S8 校正 |
| **BGM PCM（Sample 模式，S-01）** | **≤84 MB（上界）/ ≈42 MB（若按源采样率）** | ≤4 首 × ≤60 s × 2 ch × 4 B × 44.1 k（事实 5a：立体声 Float32 8 B/帧，单声道源不减半；是否重采样 ⚠️ S9） |
| 音效 PCM + 合成回退 + 账本 Dictionary + 烘图在途片 | ≈12 MB | ≤3 s × ≈30 条 ≈8 MB；13k 条账本 ≈2 MB；≤4 片 × 37 KB |
| 引擎 + 渲染 + 场景树 | ≈100 MB ⚠️ | S8 实测 |
| **WASM 峰值目标** | **≤600 MB** | 合计 ≈380 MB 留余量；超 → 让步顺序①视距→②密度→③K→④M，BGM 减到 2 首 |

| 每帧谁在跑（60 fps = 16.6 ms） | 跑在哪 | 触发条件 | 上限（预算，🟡 待 S1） | 谁量 · 何时量 | 超了怎么办 |
|---|---|---|---|---|---|
| 渲染提交：≤900 `MeshInstance3D` × ≤4 surface，共享 4 材质 | 引擎（`RenderingServer`） | 每帧 | ≤3600 dc；CPU 侧 ≤4 ms（`Performance.get_monitor(TIME_PROCESS)`，Web 可得性 ⚠️ S6） | `?perf=1` HUD · S1 / S8 实机 | 让步顺序①视距（降驻留半径）；再不够 → 远区块 `MultiMesh` 合并 |
| 玩家物理 `AabbCore.step` ×1 + `SmoothFollower` 插值 | `_physics_process` | 每 tick（60 Hz） | ≤0.5 ms/tick | S1 单测基准 | 子步上限钳制（单实体，无退路需求） |
| 怪物物理（分档，§4.4）：探险 / 坦克 `AabbCore` 全步（≤18 只）；竞技场 `MobKinematics` **按游戏刻轮转片** | `_physics_process` | 有怪时 | ≤2 ms/帧 **且** ≤N 只/刻（N 由 S1"1000 怪 × 1 tick"定） | S1（1000 怪基准）· M3 验收 | N 减半 = 慢放不跳片；**禁止**全量同步步进 |
| 怪物 AI 意图 | `_physics_process` | 有怪时 | ≤2 ms/帧（1/N 按刻轮转） | S1 | 轮转周期拉长 |
| 游戏刻（每 3 tick）：流体 ≤128 格 + 计划刻到期 | `_physics_process` | 每 3 tick | ≤4 ms/刻（平摊 ≤1.3 ms/tick；🟡16） | S1（流体 128 格基准） | 128 → 64 格/刻（回 PO）；水文分片入 Q3 |
| `FrameScheduler.run_budget`：Q1 脚下圈 → Q2 脏块 → Q3 结算分片（爆炸 / 连挖 / 账本重放 / 烘图解压）→ Q4 铺满 | `_process`，每帧一次 | 有待办时 | 合计 ≤8 ms（触屏 ≤6 ms）🟡 A6；其中烘图解压 ≤2 ms / 1–4 片 | S1 / S11 / S12 帧间隔分布 · 每片自测 | 切片更细；Q4 饿死可接受（Q1/Q2 优先） |
| 账本序列化 `JSON.stringify`（≈13k 条）+ 写 `localStorage` | `_process`（游戏刻触发） | 脏且距上次 ≥5 s | ≤2 ms/次 | S1 · 长玩 10 分钟（S8 同批） | 分桶增量序列化；或只在过渡页 / 暂停时写 |
| 其余：HUD（`HudCore` ≤10 Hz 且不变不写；血条惰性重绘）· 音频池 ≤8/≤12 + Polyphonic 1 节点（首播解码经预热前移）· 过渡幕 1 个全屏 pass | 引擎 / `_process` | 每帧 | 各 <0.5 ms，合计 ≤2 ms | S8 | HUD 节流到 5 Hz；减弱动效时整层淡出 |

### 4.13 测试与规范质量门禁

- **决策**：GUT **9.7.1**（`godot_4_7` 分支 → 4.7.x，事实 9a ✅；4.7.2 未显式列出，S7 首项验证）在 `--headless` 跑：`godot --headless -d -s addons/gut/gut_cmdln.gd --path . -gdir=res://test -ginclude_subdirs -gexit`，`.gutconfig.json` 存默认参数；测试 `extends GutTest`、`test_*` 方法、被测对象 `MyClass.new()`，**不要求场景树**（9c ✅）；纯核心 = 普通对象直测（`VoxelWorld.new(spec)`、`AabbCore.step(...)`），`--headless` 的 dummy 渲染下 `ArrayMesh` 仍只是数据。gdUnit4 v6.2.x（→ 4.7.1）作备选，自带 HTML + JUnit 报告（9b ✅）。目录镜像 `src/`。三类测试：① 单元（core）② 质量门禁（静态扫描，§3.1 R1–R5 + §4.7 引用闭合 + 音效名 / 图标键 / 曲库情绪字面量 ⊆ 表）③ **boot 冒烟**（`--headless` 实例化 `main.tscn`，遍历 `Registries.modes` 逐个 `Game.enter(id)`、推进 N 刻、断言零 `push_error`、`back_to_menu()`——"每个模式都能进、切换不抛"）。黄金标样校验（自洽确定性，🔴6）：160² 七场景三平面哈希、网格哈希、两网格适配器差分比对、**增量 ≡ 全量（差分比对锁：每张发布烘图随机 200 步编辑后全量 `settle_all()` 一次逐字节比对）**、**分片结算 ≡ 一次性结算**（TNT 180 格按 32 格/片 vs 同步一次）、`MobKinematics` 轮转结果与帧率无关（同一刻数下 30 / 60 / 120 fps 喂入同哈希）、物理逐帧轨迹哈希、曲线不变量（NFR-11）。变异测试：质量门禁用例附"故意坏的夹具必须变红"的自测。CI：GitHub Actions 用社区 `chickensoft-games/setup-godot@v2`（只装引擎，`version: 4.7.2-stable`）+ 自接 GUT 步骤；导出另起 job 用 `firebelley/godot-export@v8`（事实 9d ✅）→ 质量门禁 + 单元 + 冒烟 + **烘图哈希校验**（发布用分片 `.res` 逐片哈希 = 生成器现算，且分片装入 ≡ 整体装入；重烘工作流见 §4.15）。规范：`docs/conventions.md` 重写为 Godot 版（`*_core.gd` / `*_kit.gd` 后缀、`class_name` 帕斯卡、中文注释、`====` 五要素头注释随迁、`-registry` 唯一权威改为目录即清单）。
- **理由**：NFR-10 Core：核心纯函数零引擎依赖可 headless 测试；质量门禁漏行当场红。
- **备选与为何不选**：只靠编辑器内手动跑 → 不进 CI 等于没有；用 `pytest`+`gdscript` 外部解析 → 不是真跑。
- **后果**：S7 第一项 = GUT 9.7.1 在 4.7.2 headless 跑通（版本表只列到 4.7.1，patch 级推定兼容）；不可用则 gdUnit4 v6.2.x，再不可用则自写 50 行测试运行器（`SceneTree` 脚本 + 断言计数）。
- **灵敏度**：🔵。

### 4.14 构建 / 导出 / 发布

- **决策**：三个导出 preset：**Web**（`variant/thread_support=false`、`variant/extensions_support=false`——冒烟脚手架已验证 exit 0、`gl_compatibility`、音频默认 Sample、`canvas_resize_policy=Adaptive`、PWA 默认关——7d ✅：SW 以引擎版本为键，换项目版本不清缓存）· **Windows Desktop** · **macOS Desktop**（🔴7 默认：桌面双击 = 零安装入口；一键脚本起 http 服务 = 备入口）。产物 5 类（事实 7a ✅）：`.wasm`（冒烟实测 37.7 MB 裸，gzip ≈1/4，事实 7b ✅）+ `.pck` + `.js` + `.html` + `.png`；发布前 `.wasm/.pck` 预压 brotli（`.br`）并由托管方加 `Content-Encoding`，`.wasm` 必须 `application/wasm` MIME。**pck 预算与首载体积（R-02 重算）**：wasm br ≈9.4 MB（37.7 / 4，7b ✅）+ 主 pck（数据表 / 图集 ≈1 MB、字体子集 ≤0.3 MB、home 烘图压缩态估 ≈2 MB、音效 ≈3 MB、1 首 calm BGM ≈2.5 MB）≈7 MB → **首载（br 后）≈16 MB**；其余 BGM（≤3 首 ≈17 MB）与三张远征烘图（≈6 MB）拆**次级 pck 懒加载**（点"开始"后、过渡页期间；`ProjectSettings.load_resource_pack()` 在 Web 的可用性 ⚠️ 事实文件无 → S7），总下载 ≈41 MB。**"首载 ≤35 MB"是目标值，待 S7 / S12 实测校正**——v0.1 的分项之和 25 + 8 + 0.3 + 9.4 ≈ 43 MB 已超目标，故默认分包；若 S7 证明分包不可用，则须把目标上调到 ≥45 MB 或音频降到 ≤12 MB（§10 A11 请 PO 定）。版本号：`config/version` + `tools/export.gd` 读 git 短哈希注入 `ProjectSettings` 自定义键 → 页脚（NFR-19）；**缓存击穿靠发布目录带版本号**（`/v1.2.3/index.html`，非 PWA 模式只有浏览器 HTTP 缓存、无官方口径，事实 7d ✅；PWA 的 SW 以 Godot 版本串为 `CACHE_VERSION`，换引擎版本才清缓存）。启动序：HTML 启动图 → 引擎 boot 场景（安抚动效 + 淡出兜底时限）→ "开始"一次点击（canvas 内 Control，解锁音频 / TTS / `persist()`）→ 主菜单。裁剪：首版不裁模块；S7 量后再评估关闭 3D 物理 / 导航等模块缩 wasm（需自编译模板，列为可选）。调试导出 = 带 `dev/` 的 debug 包（`export_filter` 排除规则只对 release 生效）。
- **备选与为何不选**：itch.io 托管 → 可行但不控响应头与缓存策略，作备选；自编译裁剪模板 → 收益（官方称"显著缩小"）但维护成本高，推迟到量出首载体积后。
- **后果**：PWA 关 = 无离线缓存（NFR-18 "离线可用"由桌面导出承担，Web 需在线）；PR-049 "无服务端自动降级"在 Web 形态下恒成立（纯本地）。
- **灵敏度**：preset 形态 🔵；压缩 / 托管 / 版本号方案 🟡。

### 4.15 开发期能力

- **决策**：**唯一 `DEV` 开关**：Web 在 boot 时 `JavaScriptBridge.eval("location.search")` 解析 `?dev=1`；桌面 `OS.get_cmdline_args()` 含 `--dev`；两者都只写 `Game.dev`，全项目只有这一处读旗标（PR-101）。效果（**只旁路读侧**）：`dev_only` 模式卡可见；`Budget.exhausted()` / `Rotation.allows()` 两处判定读 `Game.dev` 即放行；选关视图全开。写档照常（🔴5）。`?preview=1` → `Save` 换 `ReadOnlyStore`（内容预览不持久化）。非产线尺寸档 / `?demo=1` → `MemoryStore`（第二判定面，PR-047）。**体验馆** = `ModeSpec{klass=dev, dev_only=true, save_policy=none}`，跑的就是**探险模式的场景**，只换 `AdventureProfile` 适配器（`NormalProfile` 读任务 / 物资表；`ShowroomProfile` 返回全解锁 / 顶格 / 房内出生 / 原地复活 / 固定夜怪点）+ 内存世界 + 展馆图 + 派生账本——两个适配器 = 真实的缝，"派生不复制"由构造保证。调参 demo 宿主（R12-FR-054/055）：`dev/demo_host.tscn`（档位条 / 书签条 / 读数条 / CSV 模板导出）、`dev/tier_gallery`、`tools/bake_world.gd`；**重烘工作流（S-09）**：命令行 `godot --headless -s tools/bake_world.gd -- --map <id> [--size 480] [--region x0,z0,x1,z1] [--out dir]`——PO 改生成参数 → 提 PR → CI runner **全量重烘 4 张**（桌面级 CPU，分钟级，S2 顺带量）→ 逐片哈希锁 + 差分比对锁（§4.13）→ 发布；**局部重烘** `--region` 只重跑该区域生成 + 光照（光场跨区域：边界补 ≤15 格一圈后增量治愈），替换对应分片、其余片哈希不变；R13 环带 40/85/150 只在 ≥300² 显现 → 烘图验证一律用 480² 全尺寸在 CI 跑，demo 宿主的 240² 只看观感不验数。`dev/` 与 `tools/` 被 release preset 排除，"丢弃式纪律"= 文件在 `dev/` 内、不改默认路径、拍板后删未选档。诊断：`?perf=1` 性能 HUD（§4.12）；`?log=1` 屏上日志环；Web 上 `print()`/`push_error` 直接进浏览器控制台（iPad 用 Mac 的 Safari Web Inspector 看）；HUD 帧率 / 位置行供家长排查（PR-104）；GL 上下文丢失 → JS 桥监听 → 儿童话术提示条 + 计数（NFR-15）。
- **备选与为何不选**：每模式自带 dev 分支（旧 robot 做法）→ 三套口径，不选；dev 作为独立场景复制探险 → 复制粘贴漂移，不选。
- **后果**：孩子的 URL 不带参数 → `dev/` 代码根本不在发布包里（PR-103 零可见的最强形态）。
- **灵敏度**：单 DEV 开关 🔴5；demo 宿主范围 🟡（Important）。

## 5. 关键场景走查

> 序列图用文字：`A → B：动作`。涉及模块见 §3.3，决策见 §4 编号。

### 5.1 Web 首屏加载 → 主菜单

1. 浏览器取 `index.html` + `.wasm`（br）/ `.pck`（br）→ 引擎启动 → HTML 启动图（事实 7a）。
2. `Game`（autoload，加载序末位 §3.4；`Clock` `Save` `Sound` 已就绪）：读 `?dev=1 / ?preview=1 / ?perf=1`（JS 桥 `location.search`，唯一读点 §4.15）→ `Save.use_store(...)`（§4.8）→ `add_child(World)`；`main.tscn` 作为项目主场景在 `_enter_tree` 调 `Game.bind_root(self)`。
3. boot 场景：安抚动效（不确定式来回条，无百分比）+ 淡出兜底计时**从数据装载完成后起表**（PR-095）。
4. `Registries.load_all()`：目录扫描 `data/*`（§4.7）→ `IconWorkshop` 生成像素图集与图标纹理 → `AtlasCore` 生成 256² 方块图集（同 seed 同图，R12-FR-025）→ `Sound` 建总线 / 播放器池 / 合成回退样本（§4.11）。
5. 显示 **"开始"** 大按钮（canvas 内 Control，一次点击）：`Sound.unlock()`（5c ✅）→ `Speech.probe()`（异步取 zh 声音列表，决定 `fallback_mode`）→ `navigator.storage.persist()`（1c ✅）。
6. 进主菜单：`Shell` 品牌框 + 背景 = 游戏 3D 实景（一个空世界 + 相机缓推，走 `World` 但零模式）→ 模式卡从 `Registries.modes` 派生：`dev_only ∧ !Game.dev` 隐藏；`!Rotation.allows(id, today)` **彻底隐藏**（不置灰，PR-006）；`Budget.exhausted(kind)` → 降透明 + 🌙 + 拦截（PR-001）；悬停 0.65 s → `Sound.say(mode.phrase_key)`、移出 `cancel`（PR-071）；BGM `mood=calm` 起曲（§4.11）。

### 5.2 进训练营一关（预算 / 结算 / 图章 / 存档）

1. 按下 focus 卡 → `TransitionVeil.cover()` **同帧盖上**（按下即盖，PR-091）→ `await process_frame` 一帧确认未拖走 → `Game.enter("focus")`（§4.6 协议：清场 → 实例化 → `init` → `enter`）。
2. `CampShell.enter()`：读 `focus_camp_save`（`SaveSlot.decode` 走迁移链）→ 今日页五层骨架；`Budget.kind = camp_focus`；`mood=none` → `MusicDirector` 淡出到静默。
3. 点主行动卡 → `LevelHost.start(level_def)`：`RandCore.seed_for(base, level, trial=0)` → 出题；`Clock` 开始计**关内刻**（发呆不计：`LevelHost` 只在刺激在场时 `Budget.accrue`，PR-008；后台切回丢积压 §4.5）。
4. 每试次：`FocusCore.trial()` 报 `{ok, streak, dim}` → `HudCore` ≤10 Hz 刷新；表扬经 `PhraseTable`（夸努力不夸聪明）。
5. 到量前 1 分钟 → `Budget.warn` Signal（每日一次）→ TTS 温和提示（PR-004）；到量 → `limit` Signal → 本关打完再锁（预算核心不直接强制，PR-003）。
6. 结算 = **`CampSettle.settle(result)` 一次原子事务**（修正旧仓 `noteCampResult` 必须先于 `count(1)` 的顺序耦合）：写星级 → 记历史（滚动 90 天）→ 计关 → 掉落进 `InventoryCore`（只产不耗，满包静默 + 每关至多一次提示）→ 图章（≥1 章 / ≥3 大章，同日 max）→ **一笔直写** `focus_camp_save` + `daily_budget` + `inventory_save` + `stamps`。
7. 结算演出：三星逐颗 + 行为计数 + 战利品列队 + 自动续程可跳过；图章仪式；BGM 仍 none。返回今日页 → 锁定页仍可体检 / 宝物柜 / 家长面板（PR-002）。

### 5.3 探险进图 → 挖 → 合成 → 熔炉 → 切图 → 关页存档

1. 进探险：`Game.enter("adventure")` → `AdventureMode.enter({dim:"overworld", map:"home"})` → `World.load(WorldSource.Baked, map_spec)`：**过渡幕先盖住** → 分片解压 3 平面（含烘入光场，§4.1：脚下圈 9 片优先、每帧 ≤2 ms）→ **重放该图账本**（`JournalCore.replay` 经**同一条 `VoxelWorld.edit()`**，分帧入 Q3；关级联 / 流体 / 掉落，**光照照常增量 `on_edit`**，每格 O(邻域)；**不调 `settle_all()`**）→ `FluidCore.activate_all()`（分帧到不动点）→ 全部区块按距玩家入 Q4 铺满队列（R12-FR-029）。进图耗时分解 = 解压 + 重放 + 增量光 + 铺满，四项分别计时进 CSV（S12 判据）。
2. `FrameScheduler.run_budget` 每帧出队：脚下圈 3×3 优先 → 揭幕闸放行（`foot_circle_ready`，封顶 600 ms）→ 过渡幕格片揭开（中心先清）→ 远景按视距分帧铺满（Q4，全铺 ≤5 s）；期间孩子已可动（PR-092）。
3. 挖：`InputRouter` 按住连挖 → `Game.world.edit([p→0])`（**唯一编辑入口 `VoxelWorld.edit()`**，`set_block` 是其单格封装）→ `LightCore.on_edit` 增量 → `FluidCore.schedule(邻接)` → 级联清单（整树倒：`CascadeCore`）→ 脏区块 → 下帧重建（≤2 帧）→ 账本追加 `"x,y,z"→0` → `edited` Signal → 探险层记账掉落（保底不空手）→ 手持动画。
4. 合成：开背包 `PanelStack.push(inventory)`（`PanelShell` 骨架）→ 配方卡从 `Registries.recipes` 派生、缺料灰版 → 点选搬运（零拖拽）→ `InventoryCore.craft(recipe)`。
5. 熔炉：右键 / 轻点熔炉 → `FurnaceCore`（每炉独立五元组，断火暂停不倒退）→ 计时走 `Clock.schedule`（零墙钟）→ 炉态随世界档落盘。
6. 切图：踩地图门站桩 2 s 可反悔 → 紫幕盖住 → 释放前图 → `World.load(next_map)`（分片解压 → 重放走增量光 → 铺满，同步 1）≤5 s 红线（PR-096；分解计时 S12）；维度期间 `pos=null`（r6）。关页：**即时档早已直写**（localStorage 同步，不依赖任何卸载钩子）；世界档最多丢最后 ≤5 s 节流窗内的改动；浏览器 `pagehide` → JS 桥回调 → `Save.flush_all()` 为尽力而为（卸载前是否执行 ⚠️ S10）→ 再由 `exit/cleanup` 幂等路径兜底（PR-042）；若 `persistent=false`（隐身）首屏已提示（§4.8）。

### 5.4 触屏 iPad：按住连挖与面板操作

1. `QualityCore` 启动判档：触屏 ∧ 低核 → 3D 缩放封顶 0.85、粒子减半、发声 ≤8、调度预算 ≤6 ms（§4.12）。
2. 左拇指按下摇杆区 → 动态摇杆起杆跟手 → `move_*` 动作（推满 = 疾跑，R2a-FR-009）；右拇指全屏拖动 = 视角（`GestureCore` 判为 drag，`CameraRig` 旋转）；两指并行互不抢。
3. 右拇指按住主动作键（手持镐）→ `GestureCore.hold_mine` 每 250 ms 一格 → `RayCore.raycast` 从**准星**发（中心准星常显）→ `set_block` → 连挖松手停；切到手持方块 → 图标切成砖块、一按一放（PR-081）。
4. 直接**轻点世界**（≤250 ms / ≤12 px）→ `CameraRig.aim_ray` 瞬态穿过触点 → 放置（点哪放哪，R2a-FR-001）；长按静止 ≥250 ms 无动作。
5. 打开背包：`PanelShell` 遮罩 + 头部 + 27 格；热区经 `TouchSize.ensure` ≥48 **CSS px**（换算系数 §4.9，竖屏 k=0.75 时取 64 单位）；默认 HTML shell 不铺到 Home 条下，HUD 自然避开（§4.9）；三明治框架：返回恒左上、唯一滚动区、主键右下（PR-086）。
6. 切后台 / 锁屏 / 来电 → `NOTIFICATION_APPLICATION_FOCUS_OUT` → `InputRouter.clear_holds()`（键、摇杆、连挖全清，回游戏人物不自己走，PR-083）；`Clock` 暂停；回来 → 丢弃积压刻 → 音频恢复、挂起期事件不扎堆（PR-068）。双指捏合 / 双击缩放 / 长按选择被 canvas `touch-action:none` + `gesturestart` 拦截（JS 桥，S10）；系统"减弱动效" → 过渡幕整层淡出（PR-098）。

## 6. 需求 → 架构映射矩阵

> 状态：✅ 有组件负责并可直接验收 · ⚠️ 有负责组件但依赖未核实事实 / Spike（标注编号）· ❌ 默认架构**不覆盖**（随某条 🔴 的默认选项消失或改口，PO 若推翻默认则需补设计）。组件名见 §3.3，决策见 §4。

### 6.1 基线 §5 全部 20 条 NFR

| NFR | 一句话 | 负责组件 | 决策 | 状态 |
|---|---|---|---|---|
| NFR-01 | 内存优先；不闪退 > 地图尺寸 > ≥30fps > 余量；让步顺序不分设备岔路 | 3 平面定长数据 · 共享材质 · 顶点 16 B · **BGM PCM 入内存表（≤4 首）** · QualityCore 让步表 · S8 实测 | 4.1 · 4.2 · 4.11 · 4.12 | ✅（内存峰值待 S8） |
| NFR-02 | fps 降 <45 / 升 ≥55 / 死区；无独立毫秒帧预算 | QualityCore 阈值表；FrameScheduler 预算标 🟡 待 PO 认可 | 4.12 | ✅ |
| NFR-03 | 低端机开局即稳定档；DPR 封顶；降快升慢；观察窗封顶不跨会话；LPM 守卫 | QualityCore 分档 + 封顶 + LPM 紧带判定；`scaling_3d/scale` 作杠杆 | 4.12 | ⚠️ S6（Compatibility 下 `scaling_3d` 生效性 4b ✅ 未列、推定可用）/ 处理器核数在 Web 的可得性 |
| NFR-04 | 机队全设备零回归：触发条件严格窄于"已出问题的设备" | QualityCore 条件表（数据）+ 质量门禁用例断言每条条件含"低核"合取 | 4.12 | ✅ |
| NFR-05 | 建场分帧、脚下圈 ≤0.2 s、远景数帧铺满、编辑滞后 ≤2 帧；iPad5 可并行主路径 | FrameScheduler 四队列 + 脚下圈优先 + 结算分片（爆炸 / 连挖入 Q3）+ 作废协议；烘图分片缩短建场 | 4.2 · 4.1 · 4.12 | ⚠️ S1（吞吐，真实区块 16×16×48）；**两处改口**（§10 A9）："可并行主路径"→ 主线程分帧 + JS 适配器（无线程可并行）；"数帧铺满"→ 按视距分帧铺满（脚下圈 ≤200 ms、全铺 ≤5 s） |
| NFR-06 | 内存有上界：常驻量 ≤ 区块数 | 数据不切块、网格全驻留（LOD 关）；顶点 16 B | 4.1 · 4.2 | ✅（常驻网格 ≤150 MB 待 S8） |
| NFR-07 | 切图 ≤5 s；揭幕不依赖主线程；160² 零退化 | 烘图**分片**解压 + 账本重放走增量光（无 `settle_all`）+ 分帧铺满 + 揭幕闸封顶 600 ms | 4.1 · 4.2 · 4.3 · 4.6 | ⚠️ S1 / **S12**（进图分解：解压 / 重放 / 增量光 / 铺满各段耗时）；**改口**（§10 A9）："揭幕不依赖主线程"→ 过渡页期间单帧 ≤16 ms 由帧预算表执法，合成器过渡层为备选 |
| NFR-08 | 千怪不冻结；dc 增量 ≤100；粒子上界；夜灯零逐帧光源；流体 128 格/刻 | 发声门 / MultiMesh 怪物合批 / 粒子上界 / 自发光面 / FluidCore 预算 / **怪物理分档 `MobKinematics` 按刻轮转** / **血条 = HudCore 惰性重绘** | 4.3 · 4.4 · 4.11 · 4.12 | ⚠️ S1（流体 128 格/刻 🟡16；1000 怪 × 1 tick 片耗定 N） |
| NFR-09 | 零墙钟；同 seed 同输出；两次建场逐字节；增量 ≡ 全量；粒子按格派生 | Clock · RandCore 单派生式 · 烘图哈希 · LightCore 差分比对锁 · ParticlesCore 格派生 · 存档 double 口径（4.5 表） | 4.5 · 4.1 · 4.3 | ✅ |
| NFR-10 | 纯核心零 DOM / 零引擎依赖直测；boot 冒烟；质量门禁漏行当场红 | `*_core.gd` 纪律（R4）· GUT headless · boot 冒烟遍历模式 · 质量门禁扫描 | 3.1 · 4.13 | ⚠️ S7（GUT 在 4.7.2 headless） |
| NFR-11 | 曲线不变量由测试执法；黄金标样校验 / 差分比对锁 / 变异测试 | GUT 黄金标样校验（哈希）· 两网格适配器差分比对 · 质量门禁自测夹具 | 4.13 | ✅ |
| NFR-12 | 注册表唯一权威；派生不复制；防第二份几何 | `Registries` 目录即清单 · `ShapeCore` 单源 · `AdventureProfile` 两适配器 | 4.7 · 4.15 · 3.3 | ✅ |
| NFR-13 | 引擎层不知道玩法；新模式 = 一行 + 一目录；布局即契约；不可逆决策立 ADR | 依赖规则 R1/R2 质量门禁 · ModeSpec + 模式目录 · `VoxelIndex` 唯一归属 | 3.1 · 4.6 · 4.1 | ✅ |
| NFR-14 | 防错网：音效名 / 图标键 / 素材 + CREDITS / 新怪五处 / 提示键 / 掉落表 / mood ⊆ 表 | 质量门禁用例引用闭合清单 | 4.7 · 4.13 | ✅ |
| NFR-15 | iPad Safari 可运行；GL 上下文丢失有话术 + 计数；疑似击杀代理计数；不白屏 | 单线程 Web preset · JS 桥 `webglcontextlost` · `sessionStorage` 心跳 · 不用 CSS（`:has()` 问题自然消失） | 4.14 · 4.12 | ⚠️ S8 / S10 |
| NFR-16 | 儿童安全边界：预算硬锁 / 零惩罚 / 诚实宣称 / 无账号 / dev 零可见 / 界外不可写 / y0 / 落点缓冲 | BudgetCore 单闸门 · PhraseTable 宣称红线 · dev 旗标唯一读点 + `dev/` 不进发布包 · VoxelWorld 界外语义 · **`SpawnCore.safe_spot`（传送落点避开索敌圈 / 岩浆 / 界外，经 `intent_teleport` 内建）** | 4.6 · 4.15 · 4.1 · 3.5 | ✅ |
| NFR-17 | 健壮性：读不懂回落默认；迁移失败保留；无死过渡页；后台不灌；时钟回拨保留未来日期；音频不劣化 | SaveSlot · TransitionVeil 建场抛错必撤 · Clock 丢积压 · StampCore 保留未来日期 · 播放器池 | 4.8 · 4.6 · 4.5 · 4.11 | ✅ |
| NFR-18 | 无服务端 / 离线 / 旧设备可用；降级自动功能不缺 | Web 形态恒纯本地（PR-049 自动成立）；离线由桌面导出承担 | 4.14 · 4.8 | ⚠️ Web 端需在线（PWA 关） |
| NFR-19 | CSV 口径稳定；页脚版本号；性能 HUD；fps / 位置行 | `CampSettle` 历史表 → CSV 导出（Web 经 `download_buffer`，1d ✅）· `ProjectSettings` 版本戳 · `?perf=1` HUD | 4.15 · 4.14 · 3.3 | ✅ |
| NFR-20 | 对比度 ≥4.5:1；无纯黑纯白；过渡页对读屏隐藏；减弱动效；无障碍名 | 调色板表 · **`TransitionVeil` 根节点无障碍属性标"装饰 / 隐藏"（4.9）** · JS 桥 `prefers-reduced-motion` · `TouchScreenButton`/`Button` 的 `accessibility_name` ⚠️ | 4.9 | ⚠️ S10（Web 读屏 / 无障碍名与过渡页隐藏经 ARIA 的可得性） |

### 6.2 基线 §3.1 总表逐行（模式 / 系统 → 组件）

| §3.1 行 | 负责组件（层） | 关键决策 | 状态 |
|---|---|---|---|
| 专注训练营 focus | `modes/focus/`（FocusCore 六维螺旋 + 自适应 + 三星 + 连败换路）· CampShell · CampSettle · `focus_camp_save` | 4.6 · 4.5 | ✅ |
| ├ 回声矿洞 | `LevelDef.block ∈ {spiral, echo, checkup, devil}` 一等公民元数据（🟡7）· EchoCore · 按日记录 | 4.7 · 4.6 | ✅ |
| ├ 每日体检 + 魔鬼特训 | CheckupCore（六维短跑 / 三档火苗 vs 自己 7 日基线）· DevilCore（每日一次、倒计时为例外 🟡6）· `checks` / `devil` 槽 | 4.6 · 4.8 | ✅ |
| 数学冒险岛 math | `modes/math/`（PuzzleCore 六族 26 形态 + 世界轨 ≤32² 小场景走 World Live 源）· `math_camp_save` | 4.6 · 4.1 | ✅ |
| 怪物指挥官 robot | `modes/robot/`（RobotCore 出题三闸 + BFS 可解性 + 回放）· 前沿派生 · `?preview=1` 只读子模式（🔴5） | 4.6 · 4.15 | ✅ |
| 共用训练营壳 | CampShell（今日页五层 / 战利品 HUD / 图章仪式 / 家长门 / 结算件）· BudgetCore · RotationCore · StampCore · InventoryCore | 4.6 · 3.3 | ✅ |
| 竞技场 arena | `modes/arena/`（ArenaCore 配平 / 晋升 / 克制 / 技能）· MobCore · **MobKinematics 按刻轮转（怪物理分档）** · MultiMesh 合批 · MobHealthBar · PlayShell；`save_policy=none` | 4.6 · 4.4 · 4.12 | ✅ |
| 坦克演习场 tank | `modes/tank/`（TankCore 六款注册表 · 方向不变量）· CameraRig 载具锁定 · 96×96 Live 源；`save_policy=none` | 4.10 · 4.1 | ✅ |
| 建造模式 build | `modes/build/`· 场景表 `data/maps/build_*.tres` · 按场景分桶账本 + 超限 toast · 手持分派 | 4.8 · 4.10 | ✅ |
| 体验馆 + dev 能力 | ShowroomProfile 适配器（复用探险场景）· `dev/` demo 宿主 · `Game.dev` 单开关 · MemoryStore | 4.15 · 4.8 | ✅ |
| 游玩模式壳（模式框架契约） | PlayShell（chrome 声明 / 节流 / 触屏动作键 / 暂停 / 坠虚 / 关页钩子）· ModeHost 清场 | 4.6 | ✅ |
| 探险模式（主条） | `modes/adventure/`（AdventureShell + Profile）· World · JournalCore 7 桶 · `InventoryCore` · 大宝箱槽 | 4.1 · 4.6 · 4.8 | ✅ |
| ├ 冒险壳 · 多地图 · 维度 · 刷怪 · 昼夜 · 任务 · 世界边缘 | DimDef / MapDef 行（§4.7）· DayNightCore · SpawnCore（环带 / CAP / 火把圈）· QuestDef 28 条 · EdgeCore（160 基准表派生）· TransitionVeil 三色皮 | 4.7 · 4.5 · 4.6 | ✅ |
| ├ 生存 · 物品 | ItemDef / RecipeDef · InventoryCore（27/33）· FurnaceCore · HungerCore（三值、HP≤10 停）· EquipCore 五槽 · EcoCore 位置账本 | 4.7 · 4.5 | ✅ |
| ├ 世界机制（级联 / 液体 / 门窗 / 配对 / 细件） | VoxelWorld 唯一编辑入口 · CascadeCore · FluidCore · ShapeCore（结构即 id）· 配对回收 | 4.1 · 4.5 | ✅ |
| ├ 篝火 · 热气流 · 滑翔 · 光照 · TNT · 特效 | UpdraftCore 气流源注册面 · AabbCore 滑翔分支 · LightCore · TntCore（引信走 Clock，🟡15）· ParticlesCore · surface[3] 自发光 | 4.4 · 4.3 · 4.5 | ✅ |
| ├ 怪物 · 战斗 · 生物 · 巢穴副本 · 造型档案 | MobDef / LookDef（62 档）· MobCore（AabbCore 共用）· CombatCore · DenCore（5 波封顶）· RanchCore · 掉落保底 | 4.7 · 4.4 | ✅ |
| ├ 城镇 | MapDef `town` 维度行 · TownCore（保护判据三缝同口径）· 镇 HUD 四层 · DialogCore 九态 · TTS 五级仲裁 | 4.7 · 4.11 · 4.9 | ✅ |
| ├ 森林重规划增量（R13） | ForestGen（K/N/S/U + R0~R3）在**构建期**烘入；交界接口表 16 锚 + 8 足迹为生成器数据 | 4.1 · 4.7 | ✅（随 🔴3 默认） |
| 世界底座能力（独立系统） | engine/ 全部：VoxelWorld · LightCore · FluidCore · AabbCore / MobKinematics / RayCore / ShapeCore · Mesher · FrameScheduler · WorldSource（分片 Baked / Live）· GameClock · RandCore · JournalCore · dev 宿主 | 4.1–4.5 · 4.15 | ⚠️ S1 / S2 / S12 |

### 6.3 横切 PR 组与各域 Core FR 组

| 组 | 覆盖组件 | 状态 | 备注 |
|---|---|---|---|
| PR-001~004 / 011 时限与预算 | BudgetCore（一天一本账、双维、午夜惰性、到量只回调、每日一次预警）· ModeSpec.budget | ✅ | 预算核心零渲染 / 零语音（纯核心） |
| PR-005 家长加时（服务端权威） | 家长面板 GUI → `parent_extra` 本机槽 | ⚠️ | 随 🔴8 默认**失去"服务端权威、客户端冲不掉"**——本机文件对孩子同样不可达（家长门后），但非密码学意义 |
| PR-006~010 轮换 / 表现奖励 / 图章 / 永不锁内容 | RotationCore（纯日期函数）· CampSettle 原子事务 · StampCore · ModeSpec 派生隐藏 | ✅ | |
| PR-020~023 家长面板 | PanelShell 家长面板 · 历史表 → 迷你折线 · CSV 导出（手势内 `download_buffer`）· 宣称红线在 PhraseTable | ✅ | |
| PR-030~037 共享背包与经济 | InventoryCore（唯一背包）· DropPolicy 适配器（focus 治理版 / math·robot p=.45）· 掉落表 ⊆ ITEMS 质量门禁 | ✅ | |
| PR-040 / 041 进度双写 + 镜像回填 | — | ❌ | 随 🔴8 默认消失：改口为浏览器持久存储（**双写** `localStorage` + IndexedDB，§4.8）+ 导出 / 导入；若 PO 推翻，补 `HttpStore` 镜像适配器（接口已留 §4.8） |
| PR-042~047 存档纪律 | SaveSlot / SaveStore（DualStore）· pagehide 兜底（尽力而为）· 版本链 · layout 纯平移 · MemoryStore 隔离 · QuotaExceededError 可感知 | ⚠️ S3 / S10 | 关页 flush 不作正确性依据：即时档直写 + 世界档 ≤5 s 节流是明示口径 |
| PR-048 dev 照常写档 / PR-049 自动降级 / PR-051 隐私 / PR-052 存档政策是模式行属性 | `Game.dev` 不碰 store · Web 恒纯本地 · 无账号无云 · ModeSpec.save_policy | ✅ | PR-051 的"局域网服务端日志"随 🔴8 默认不存在 |
| PR-050 服务器失联冻结 | — | ❌ | 无服务端则无失联 |
| PR-060~064 / 065 / 067~070 音频 · mood 唯一权威 | Sound 总线 · VoiceGateCore · SynthFallback · MusicDirectorCore（情绪来自 `ModeSpec.mood`）· SfxDef 清单 · 增益表 | ⚠️ S9 | iOS 后台 / 静音开关 |
| PR-066 TTS 共用接口 + 让路只降不升 | SpeechService（Web / 桌面 / 静音适配器）· Sound 让路 | ⚠️ S4 | 零降级缺口 → 新 FR（§4.11 降级链） |
| PR-080~089 触控与输入 · PR-071 悬停报名 | InputRouter · GestureCore · TouchControls · CameraRig · TouchSize · `TouchScreenButton` 动作键 · Shell 悬停计时 → say | ⚠️ S5 / S10 | 合成鼠标抑制、防缩放拦截；触屏无悬停 → 改为按下即读（设计差异，需 PO 确认） |
| PR-090~098 过场与加载 | TransitionVeil（盖 / 闸 / 格片揭幕 / 输入吞噬 / 三色皮 / 读屏隐藏）· boot 场景 · Shell 层级秩序 | ✅ | 幕的"一直在动"靠主线程预算表（4.12）执法；"揭幕不依赖主线程"改口见 §10 A9 |
| PR-100~104 dev 与体验馆 · PR-110~114 内容坐标与扩容 | `Game.dev` 单开关 · ShowroomProfile · `dev/` · `?perf=1` HUD · WorldSpec · `WorldSource` 缝注入偏移 · 边缘几何 160 基准表 · 烘图按档 | ✅ | |
| PR-120~124 图标与像素画风 · PR-130~135 模式框架 | IconWorkshop / AtlasCore（程序自绘，同 seed）· 图标统一出口 · 质量门禁 · Theme 品牌框 · PanelShell · ModeSpec · ModeHost · ModeBase · PlayShell / CampShell · 清场协议 | ✅ | 字体子集化是唯一"字体"（§4.9）；PR-135 回归口径随 🔴6 |
| PR-140~148 世界与引擎纪律 · R12 Core（38 条） | RandCore · Clock · VoxelWorld 唯一入口 · UpdraftCore 注册面 · 依赖质量门禁 · BlueprintDef · 界外语义 · engine/ 全部 + WorldSource + JournalCore | ⚠️ S1 / S2 | R12-FR-028 LOD → 接口预留默认关（🔴2） |
| R2a Core（27 条） | InputRouter / CameraRig / HandView / QualityCore | ⚠️ S5 / S6 | FR-043 `performance.memory` 读数 → ❌ 不存在，沿用代理指标 |
| R2b Core（29 条） | Sound / SpeechService / Shell / TransitionVeil / IconWorkshop | ⚠️ S4 / S9 | |
| R3 / R4 / R5 Core（三营） | `modes/{focus,math,robot}/` 的 core + CampShell | ✅ | 掉落分叉由 DropPolicy 适配器表达 |
| R6 / R7 / R8a / R8b / R9 / R10 Core（探险域） | `modes/adventure/` 子模块 + engine | ✅ | 数值全在 `data/` |
| R11a / R11b Core（游玩 + 建造 + 体验馆）· R13 Core（22 条，增量） | `modes/{arena,tank,build,showroom}/` + PlayShell · ForestGen（烘）· QuestDef / NestDef 增量行 | ✅ | R13 随 🔴3；🟡1 死亡血 5 待 PO |
| **无组件负责（显式）** | 账号 / 云端 / 服务端 / 跨引擎逐字节一致 / 远处区块卸载 / 红石 | ❌ | 均为基线明示"不进基线"或 🔴 默认不采 |

## 7. 与旧架构的关系

> 旧项目只在"它验证过的工程红线"上有参考价值（基线 §6 左列）；右列的实现偶然一条不带。本节回答：什么**原样延续**、什么**换了形态**、什么是新底座**新增**的。

| 类别 | 内容 | 落在本文 |
|---|---|---|
| **延续的红线（原样）** | 引擎层不知道玩法、应用可依赖引擎反之禁止 · 注册表唯一权威、派生不复制 · 确定性重放（同 seed 同图 / 同编辑序同终态 / 增量 ≡ 全量 / 零墙钟）· 核心 / 装配分层、核心纯函数零引擎依赖可 headless 直测 · 唯一编辑入口 + 级联自动跟随 · 结构即 id · 唯一背包 / 唯一预算账本 / 唯一偏移权威 / 唯一隔离判定面 · 数据与算法分家 · 防错网惯例（字面量 ⊆ 表）· 不可逆决策立 ADR · "通用动画系统"等大件不引入 | §3.1 R1–R5 · §4.1 · 4.5 · 4.6 · 4.7 · 4.13 |
| **换形态（需求不变、实现换）** | Web Worker 网格构建 → **FrameScheduler 主线程分帧**（+ JS 桥适配器备选）· `BufferGeometry + onBeforeCompile` 光照钩 → **ArrayMesh 顶点烘光 + 共享 ShaderMaterial** · 四个 `Uint8Array` + 内联 idx → **三个 `PackedByteArray` + `VoxelIndex` 唯一归属**（`meta` 平面删，S-12） · `localStorage` / `SyncDB` → **四适配器 SaveStore（Web `DualStore` 双写 / 桌面 `user://` / 内存）** · `pagehide` → JS 桥同名事件回调 · DOM / CSS 过渡页 → **TransitionVeil（Control + 着色器格片）**，"动效不停"从合成器线程改为预算≤8 ms/片 · `speechSynthesis` 直调 → **JS 桥 + 桌面适配器 + 显式降级链** · `mkVoiceGate` 振荡器合成 → **启动期生成 `AudioStreamWAV`** · CSS `env()` 安全区 → **默认 shell 不铺到 Home 条下，零代码**（自定义 shell 才经 JS 桥读 `env()`）· `?dev=1` URL → 同名参数经 JS 桥 + 桌面 `--dev` · `vm` 装载测试 / 假 DOM / 字面量扫描 → **GUT headless + `FileAccess`+`RegEx` 质量门禁** · 一文件一模块 `-core`/`-kit` 后缀 → **`*_core.gd` / `*_kit.gd`**（Godot 一文件一 `class_name`，天然成立）· `MODES` 影子清单 → **目录即清单**（Resource 反射）· 零构建 → **Godot 导出 preset + 烘图 / 字体子集两步构建期工具** | §4.2 · 4.3 · 4.1 · 4.8 · 4.6 · 4.11 · 4.9 · 4.15 · 4.13 · 4.14 |
| **新增（新底座带来、旧仓没有）** | **烘图**：产线地图与光场构建期生成、按区块带分片压缩随 pck、CI 逐片哈希锁 + 差分比对锁、命令行 / CI 重烘工作流（含局部重烘） · **FrameScheduler 四队列主线程预算表**（含结算分片与烘图解压）· **怪物理分档 `MobKinematics`** · **双网格适配器**（GDScript 参考 / JS 桥热循环）与差分比对测试 · **ModeHost 统一清场协议**（旧仓清场散在模式文件）· **结算原子事务** `CampSettle`（修正旧仓顺序耦合）· **TTS 显式降级链**（无声 → 文字 / 图标）· **ReadOnlyStore 预览子模式** · **话术字体子集化**（旧仓靠浏览器系统字体）· **QualityCore 以 `scaling_3d/scale` 为杠杆**（旧仓是 DPR 封顶）· **桌面双导出**作零安装入口（🔴7）· **存档导出 / 导入**（🔴8） | §4.1 · 4.2 · 4.6 · 4.11 · 4.15 · 4.9 · 4.12 · 4.14 · 4.8 |
| **明确不带** | 经典 `<script>` 共享词法环境 / 加载序即依赖序 / 顶层 `let` · 三重命名约定与 `index.html` 逐条断言 · `box-shadow` / keyframes 结算演出 · `data/play-extra.json` 手改 · `/progress` 协议与设备 IP 分配 · `demo-*` 16 文件（只保留"调参宿主 + 记录表"**能力**，在 `dev/` 重做）· ADR 重号（新仓从 0001 重编，旧 ADR 只作历史引用） | — |

## 8. 风险与 Spike 清单

> Spike = 1–3 天内可在 iPad 真机 / headless 上做完的验证；每个写清"**什么结果意味着方案不成立**"与退路。优先级按对架构的破坏力排序。

| # | 风险 / 未知 | 影响 | 验证方法 | 不成立的判据 → 退路 | 决策 |
|---|---|---|---|---|---|
| **S1** | GDScript 网格化吞吐（typed GDScript + `PackedByteArray` 剔面 + `ArrayMesh` 喂数）在 iPad Safari 上的真实值——官方只有定性"typed / packed 更快"无数字（6a ✅）；单线程下 WorkerThreadPool 回落同步（6d ✅）；怪物理 / 流体 / 账本序列化同批 | 脚下圈 ≤0.2 s、编辑 ≤2 帧、全铺 ≤5 s、千怪不冻结、切图 ≤5 s 全部依赖它 | **真实区块 16×16×48**（12,288 格，非 16³）典型地形 + 最坏（森林 + 细件）各建 100 次取中位数；**桥微基准**：三平面 + 边界圈 ≈46.7 KB → base64 ≈62 KB 一次往返（6e ✅ 非对称桥，无先例）；流体 128 格/刻；光增量；**1000 怪 × 1 tick**（`AabbCore` 全步 vs `MobKinematics` 分片各量，定轮转片数 S）；账本 `JSON.stringify` 13k 条 | 脚下圈 9 块 >200 ms **或** 稳态 <180 块/s（900 块 / 5 s）**或** 流体 128 格 >4 ms **或** 1000 怪任一片 >2 ms **或** 序列化 >2 ms → Web 切 **JS 桥适配器**（§4.2 预留）；桥往返 >1 ms/块 → 改"JS 常驻镜像 + 编辑增量推送"；`MobKinematics` 轮转片 S 加大到行为可接受为止（仍按刻、与帧率无关）；JS 版也不达标 → 让步顺序①视距（降 CHUNK 驻留半径）并回 PO | 4.2 · 4.4 · 4.12 |
| **S2** | GDScript 运行时建场 480²（1100 万格 + 结构 + 全量光）的真实耗时（文档无口径，只能实机量） | 切图 / 进维 ≤5 s；启动 | 用 `LiveSource` 在 iPad 跑 480² home 计时；96² / 32² 同测 | 480² >2 s → **烘图为默认**（本文默认）；若 ≤2 s 烘图降为可选。96² >500 ms → 小场景也烘 | 4.1 |
| **S3** | Web 存档持久性：`user://` 已核实"写关闭后下一帧异步 sync、无完成回调"（1b ✅），但 **IDBFS 真实丢档窗口未量**（`force_fs_sync` + 等 ≥1 s 的官方补救链未测）；`localStorage` 的 Safari 驱逐政策 ⚠️、杀标签页 / 崩溃后保留 ⚠️、`persist()` 对 localStorage 的覆盖面 ⚠️、配额按 UTF-8 还是 UTF-16 计量 ⚠️ 均未核 | "进度不丢"承诺；A4 介质取舍；总量预算（§4.8） | iPad：① 写 `user://` + `force_fs_sync` 后 0 / 0.3 / 1 / 3 s 杀标签页，找丢档窗口；② localStorage 写后立即杀标签页 / 崩 Safari → 重开；③ 隐身模式；④ `persist()` 前后 `navigator.storage.estimate()` 与 7 天不访问；⑤ 写满 5 MB 看 `QuotaExceededError` 与计量单位 | localStorage 杀页丢档 → 双写退为 `user://` 单写 + 等 ≥1 s；IDBFS 0 s 杀页零丢档 → A4 回归基线默认 IndexedDB 单写；驱逐 → 家长面板加"备份提醒" | 4.8 |
| **S4** | `speechSynthesis` 经 JS 桥在 iPad Safari：首次须手势内（2c ⚠️ 中）、`getVoices()` 首次空、utterance 被 GC 致 `onend` 不回、静音拨片；**`onstart` 看门狗初值（1500 ms × 3 次）**是否误判；**预热用"空 utterance"是否算有效 speak** | 零文字依赖红线（Core 缺口） | 最小页：canvas 内按钮 → JS 预热 → 桥调 speak 三句（短 / 长 / 含数字）→ 回调 onstart / onend；冷启 / 切后台 / 拨片各测；预热改用**非空静音句**对照 | 无 zh 声音或 onend 不回 → Web 以 **文字 + 图标降级链为主**、TTS 为增强，并请 PO 定是否预录关键句；看门狗误判（正常起播却被判哑）→ 阈值放宽到 2.5 s | 4.11 |
| **S5** | `emulate_mouse_from_touch=true` 下，已被 `set_input_as_handled()` 的触摸是否仍派发模拟鼠标（R2a-FR-024 双触发）✅3a | 轻点放一格变两格；UI 按钮双响应 | iPad：世界层吃 ScreenTouch 后记录 Mouse 事件计数 | 仍派发 → 加一帧抑制窗（旧仓同法） | 4.10 |
| **S6** | Compatibility：`scaling_3d/scale` 是否生效（4b ✅ 未列 FSR2，bilinear 缩放推定可用）、同图集双材质 mip / 禁 mip、`SubViewport` 第一人称手、`canvas_items` 下像素 HUD 清晰度（3c ✅ 官方提示有缩放伪影）、24 bit 深度下区块局部原点的 z-fighting（4d ✅）、**Web canvas 像素是否含 DPR（事实文件无）**、竖屏 1536×2048 下热区 k=0.75 换算实测、`Performance.get_monitor(TIME_PROCESS)` 在 Web 的可得性、`integer` 在 Safari 工具栏收起时是否裁切（3d 待验项） | 画质分档杠杆、远处沸腾、HUD 观感、热区 ≥48 CSS px | 各做一张测试场景在 iPad 截图对比；竖屏一张 | `scaling_3d` 无效 → 以 `SubViewportContainer` 固定 3D 分辨率替代；HUD 糊 → 切 `viewport` 拉伸或 4× 源纹理；z-fighting → 远区块细分或拉近 far；热区换算失准 → 竖屏锁横屏（A10） | 4.12 · 4.2 · 4.9 |
| **S7** | GUT 9.7.1 在 **4.7.2** `--headless`（版本表只列到 4.7.1，9a ✅）；`setup-godot@v2` + GUT 步骤在 Actions 跑通；`.res` 数据表装载耗时（10b ✅ 导出自动二进制化，成本未量）；wasm / pck 实际体积（7b ✅ 只给比例）；**`ProjectSettings.load_resource_pack()` 次级 pck 在 Web 单线程导出的可用性（事实文件无，§4.14 分包前提）** | 测试与质量门禁链、首载体积、分包 | 跑一个 GUT 用例 + GitHub Actions 一次；量 `.wasm` `.pck` br 前后；`Registries.load_all()` 计时；导出主 pck + 次级 pck 各一，点"开始"后 `load_resource_pack` 看能否取到 BGM | GUT 不可用 → gdUnit4 v6.2.x → 自写 50 行运行器；首载 br 后 >35 MB → 音频再分包 / 裁模块模板；**分包不可用 → 回 PO 调目标或砍音频（A11）**；表装载 >300 ms → 大表拆分懒加载 | 4.13 · 4.14 · 4.7 |
| **S8** | WASM 峰值内存：480² 全细节网格 + 33 MB 数据 + **BGM PCM（≤84 MB 上界，S-01）** + 烘图在途片（#70621）；顺带量稳态 fps（旧实测 480² 恒 30）与账本序列化长玩耗时 | jetsam 整页杀（NFR-01 首要）；NFR-02 "稳 55+"可能守不住 | iPad 5 实机 480² 走 10 分钟，心跳重载计数；桌面 Chrome `--enable-precise-memory-info` 对照；`?perf=1` 看内存表各项 | 峰值 >600 MB 或被杀 → 让步顺序①视距→②密度，BGM 减到 2 首；仍不够 → 回 PO 定"远处卸载"（🟡9）。fps 只稳 30 → 按 NFR-02 自身口径降级，不触发架构改动 | 4.1 · 4.12 |
| **S9** | iOS 音频：静音拨片、后台 / 来电中断恢复（5d ⚠️ 中）；Sample 模式首播整条解码的卡顿量（5a ✅）；**BGM 解码后 PCM 的真实字节数**（是否重采样到 44.1 k、立体声 8 B/帧——内存表上界 84 MB 的依据）；**按播放器切 Stream 的切歌延迟**（调研 §⑦ 警告 threadless 延迟大，与之冲突）；`AudioStreamGenerator` 在 Web Sample 模式可用性（事实文件无此条） | 永不哑、不炸响、内存上界 | iPad 切后台 / 锁屏 / 来电各一次；预热前后各播一首量帧间隔；`AudioServer.get_memory_usage()` 前后差；查 `AudioStreamPlayer` 播放类型覆盖并量 Stream 切歌延迟 | 恢复后哑 → 首手势常驻监听重建播放器池；PCM 实测 >84 MB → BGM 减到 ≤2 首；Stream 切歌延迟 >1.5 s → **不切 Stream**（与调研 §⑦ 一致，内存靠减首数守） | 4.11 · 4.12 |
| **S10** | JS 桥杂项：`<input type=file>` 导入 ⚠️（导出 `download_buffer` 已核 1d ✅，须手势内）、`webglcontextlost` 监听 ⚠️、`prefers-reduced-motion` ⚠️、canvas `touch-action:none` / `gesturestart` ⚠️、无障碍名在 Web 的暴露 ⚠️、**过渡页对读屏隐藏（ARIA）** ⚠️、**`pagehide` → `create_callback` 回 GDScript 是否在卸载前执行** ⚠️（§4.8 兜底只算尽力而为） | 存档导入、上下文丢失话术、防误触、NFR-20、关页 flush | 一个最小导出页逐项验证 | 任一不可得 → 该功能在 Web 标 ❌ 并登记 §6，由 PO 定取舍；pagehide 回调不可靠 → 维持"即时档直写"为唯一正确性依据 | 4.8 · 4.9 · 4.10 · 4.12 |
| **S11** | 过渡幕"一直在动"：主线程预算表能否闭合——填满期无 >16 ms 帧（JSON 大账本解析 / 分片 `Resource` 解压 / 图集生成 / 账本序列化都是同步长任务）；**进图耗时分解**（解压 / 重放 13k 条 / 增量光 / 铺满各段） | PR-090 核心观感；NFR-07 改口（A9）的执法依据 | iPad 上填满期录帧间隔分布，按预算表逐片计时进 CSV | 出现定住帧 → 所有同步长任务前移到 boot 期、或再切细片；仍不行 → Web 保留默认 shell 的 DOM/CSS 过渡层（合成器线程，A9 备选） | 4.2 · 4.6 · 4.12 |
| **S12** | 烘图加载：分片 `.res` 的 ZSTD 实际压缩比（无官方数字）、每片 `load()` + 解压在 iPad 的耗时、480² 进图总耗时分解（解压 / 账本重放 / 增量光 / 铺满）、首载体积分项实测 | NFR-07 切图 ≤5 s、过渡幕不定住（NFR-05）、首载目标 ≤35 MB | 先烘一张 160² 量压缩比并外推 480²；iPad 上 480² 进图录每片耗时与帧间隔；S7 导出后量 wasm / 主 pck / 次级 pck 的 br 字节 | 480² 首载解压 >1.5 s **或** 单片 >2 ms（预算表）→ ① 光平面降精度 / ② 换 RLE + ZSTD / ③ 首载只带 home 图、远征图按需拉次级 pck；重放 13k 条 >1 s → 账本分桶并行重放；进图仍 >5 s → 回 PO 定 480² 是否产线 | 4.1 · 4.12 · 4.14 |
| R2 | pck 体积膨胀（音频 25 MB + 烘图 + 字体）拖慢首载；分项之和 v0.1 已超目标（§4.14 重算） | 家长网络体验 | S7 / S12 量 | 超目标 → BGM 分包已为默认；再超 → 音频转更低码率 OGG、烘图光平面降精度；分包不可用 → A11 回 PO | 4.14 |
| R3 | Godot 4.7.2 Web 平台已知 bug（官方 `platform:web` 列表） | 不可预测 | 上线前通读列表 + 真机回归 | 阻断级 bug → 跟进 4.7.x 补丁版 | 4.14 |
| R4 | PO 推翻 🔴8（要服务端找回）或 🔴6（要跨引擎逐字节一致） | 存档层 / RNG 与遍历序 | — | 前者补 `HttpStore` 镜像适配器 + 设备 ID + 心跳（接口已留，中等成本）；后者须复刻旧 LCG 常数、`hashRand` 值域与遍历序（成本高，建议不作） | 4.8 · 4.5 |

## 9. 落地路线建议（非最终）

> 原则：**每个里程碑都是一条能在 iPad Safari 上双击 / 打开就能玩的垂直切片**，且每个切片都把一条 Spike 的判据顺带量掉。顺序是建议，PO 可调；标注"硬"的顺序不建议调（后面的切片依赖它）。

| 里程碑 | 垂直切片（打通什么） | 顺带关闭的 Spike | 验收 |
|---|---|---|---|
| **M0 · Web 壳（硬，先做）** | Web preset 导出 → boot 场景 → "开始"解锁 → 主菜单（品牌框 + 一张卡）→ `Game.enter("focus")` 进空场景再退出；4 个 autoload（序 §3.4）、`Registries` 目录扫描、GUT headless 跑通一个用例 + 质量门禁 R1–R5；GitHub Actions 一次绿 | S7（GUT / CI / 体积）、S5（触摸双触发初测） | iPad Safari 打开不白屏；`?dev=1` 可见 dev 卡；CI 红→绿一次 |
| **M1 · 专注营一关（硬）** | 今日页 → 一关 cpt → 结算三星 → 掉落进背包 → 图章 → 关页兜底存档 → 家长门 + 面板 + CSV；TTS 经桥播一句 + 无声降级气泡 | S3（落盘）、S4（TTS）、S10（下载）、S9（音频解锁） | 结算后立即杀标签页重开进度在；拔掉 TTS 仍有文字；预算到量锁卡 |
| **M2 · 方块世界最小切片（硬）** | 建造模式地下室场景（≤96² Live 源）：走 / 跳 / 挖 / 放 / 光增量 / 脏块重建 / 账本落盘；桌面双导出能双击 | **S1**（吞吐，决定 JS 适配器是否上）、S6（渲染）、S2（96² 建场） | iPad 脚下圈 ≤0.2 s、编辑 ≤2 帧、连续挖 2 分钟不掉档 |
| **M3 · 游玩壳 + 竞技场 / 坦克** | PlayShell（HUD / 触屏动作键 / 暂停 / 坠虚）→ 竞技场千怪分帧 + 合批 → 坦克（载具相机锁定）；摇杆 + 主动作键 + 轻点放置 | S11（填满期帧间隔） | 1000 怪部署：怪物理片 ≤2 ms/帧、AI 片 ≤2 ms/帧、30 / 60 / 120 fps 喂入同刻数行为哈希相同（掉帧只慢放）；触屏三手势判据表驱动测试绿 |
| **M4 · 探险最小闭环** | 烘图工具 → home 160² 烘入 → 进图 → 挖 → 合成 13 条随身配方 → 熔炉 → 地图门切到一张远征图 → 关页存档四份档 | S2（480² 判据数据）、S12（分片压缩比与进图分解首测） | 切图 ≤5 s（分解计时在 CSV）；两次建场哈希相同；关页后世界改动在 |
| **M5 · 三营齐 + 训练营壳** | math（屏流 + 世界轨 32² Live 源）/ robot（出题三闸 + 回放 + `?preview=1`）接入 CampShell；轮换 / 表现奖励 / 体检 / 魔鬼 / 回声一等公民 | — | 三营各自结算原子事务；轮换按日期隐藏卡；robot 预览零写盘 |
| **M6 · 探险全量 + 城镇 + 体验馆** | 生存 / 饥饿 / 装备 / 生态 / 夜怪 / 副本 / R13 森林 480² 烘入 / 小镇维度 / ShowroomProfile | S8（480² 内存） | 480² 走 10 分钟不被杀；体验馆进出真实档逐字节不变 |
| **M7 · 性能加固 + 发布形态** | QualityCore 分档 + LPM 守卫 + 性能 HUD；`scaling_3d` 杠杆；brotli 预压 + 版本戳 + 缓存击穿；桌面 Win/macOS 安装包 | S6 / S7 收尾 | iPad 5 低电量模式 5 分钟画质不下滑；首载目标 ≤35 MB（br，S7 / S12 校正后定稿） |

- **为什么 M2 用建造而不是探险**：建造是"世界 + 账本"的最小玩法面，没有怪 / 饥饿 / 维度干扰，S1 的数据最干净；探险（M4/M6）在世界机器稳定后再上。**为什么 M0 就要 CI 与质量门禁**：质量门禁（R1–R5、引用闭合）在第一行玩法代码之前就有效力，否则"引擎层不知道玩法"会在第三个模式时失守。
- **丢弃式纪律**（R12-FR-055）：Spike 代码一律放 `dev/spikes/`，拍板后删除或按正式票重做，不直接升格。
- **PO 介入点**：M0 后拍 §10 全部；M2 后用 demo 宿主在 iPad 上做 LOD / 档位 / 质量台阶的走查（`dev/demo_host`）。

## 10. 待 PO 拍板的决策点

> 前八条 = 基线 §7.1 的 🔴，逐条对齐并给默认；后一组是架构自身的分叉。"默认"= PO 不表态时架构按此走；"推翻代价"= 改主意的最小返工面。

### 10.1 基线 🔴 八项（硬要求，逐条对齐）

| # | 问题 | **默认选项**（架构已按此设计） | 推翻代价 | 对齐决策 |
|---|---|---|---|---|
| 🔴1 | 目标输入设备矩阵 | **双端同一套玩法语义**（InputMap 语义动作；触屏控件发同样的动作）；**iPad Safari 为验收设备**；所有可点元素满足 48 **CSS px** / 分档热区（换算与竖屏策略 §4.9 / A10）；MISSION 删"触屏 out of scope"与"无指针锁定"（桌面仍用指针锁） | 若改为"桌面优先、触屏 Nice"：删 TouchControls 即可，输入层不变；若改为"触屏 only"：删指针锁路径 | §4.10 · §4.9 |
| 🔴2 | LOD 二选一 | **可插拔接口、默认关闭**：`MeshPolicy.decide()` 只实现 `full`（现行全细节常驻）；`coarse` 参数占位登记不实现；480² 起可启用 | 若 PO 选"480² 必启用 LOD"：实现 coarse 网格器（与 JS 适配器同一纯函数缝），内存预算重算；若选"永不 LOD"：删接口，一行 | §4.2 · §4.1 |
| 🔴3 | 基线锚点 | **4fa622d 为基线 + R13 作增量附录**；生成器以 R13 环带递进为准烘图；R13 零新存档键 | 改锚 main@499ac2b：只影响生成器数据表与烘图重跑；🟡1 死亡血 5 仍需单独确认 | §4.1 · §4.7 · §6.2 R13 行 |
| 🔴4 | TTS 零降级缺口 | **JS 桥 `speechSynthesis` 为主通道 + 显式降级链为新 FR**（无声 → 文字气泡 / 图标高亮 / 可选 ≤20 句预录）；桌面用 `DisplayServer.tts_*` | 若桥不可用（S4 失败）：Web 以文字 + 图标为主、TTS 为增强；若 PO 要全预录：话术表须去变量化 + 体积预算重估 | §4.11 · §4.9 |
| 🔴5 | `?dev=1` 三套口径 | **唯一 `DEV` 开关**（Web `?dev=1` / 桌面 `--dev`，`Game.dev` 唯一读点）；dev=照常写档；robot 的"家长免刷看后续带"拆为 **`?preview=1` 只读子模式**（ReadOnlyStore）；内存隔离保留为非产线档第二判定面 | 若 PO 要"dev 一律内存隔离"：换 `MemoryStore` 一行；若要 robot 也写：删 preview 模式 | §4.15 · §4.8 |
| 🔴6 | "竞技场不受影响"范围 | **自洽确定性为需求**（新底座两次建场逐字节、同编辑序同终态、行为等价）；**跨引擎逐字节一致不作需求**；回归面写成全集口径"游玩模式行为面不回归"（竞技场 + 坦克 + 建造 + 探险） | 若 PO 要跨引擎一致：复刻旧 LCG 常数 / `hashRand [0,0.5)` / 遍历序，金样全用旧哈希——成本高（§8 R4） | §4.5 · §4.13 |
| 🔴7 | file:// 直开不成立 | **保留政策、替换形态**：桌面原生导出双击（主，Win / macOS）+ 一键脚本起 http 服务（备）；Web 托管任选静态主机；MISSION Constraints 改引擎无关表述 | 若 PO 只要 Web：删两个桌面 preset；若要 PWA 离线：开 PWA 但接受 SW 缓存坑 | §4.14 |
| 🔴8 | 无服务端进度找回 | **浏览器持久存储 + 导出 / 导入存档文件**：Web 默认**双写**——`localStorage` 同步写（关页即落，崩溃安全主路径）+ `user://`（IndexedDB，**即基线默认介质**）异步备份，读序 localStorage 优先、回落 IndexedDB；总量预算 ≈2 M 字符（UTF-16 计 ≈4 MB）+ `QuotaExceededError` 可感知降级（§4.8）。**与基线默认的关系**：事实 1b ✅ 只证明 `user://` 单写有"写关闭后下一帧异步落盘、页面先关即丢"窗口，**证据不足以否定 IndexedDB 默认**（IDBFS 真实丢档窗口未量）→ S3 出数后二选一：窗口可接受 → 回归 IndexedDB 单写；不可接受 → 维持双写。"换设备也能继续"改口"导出存档带走"；家长加时改本机家长面板 GUI；服务端同步降为可选增强（`HttpStore` 接口预留、不实现） | 若 PO 要服务端：补 `HttpStore` + 设备 ID + 心跳冻结 + 镜像回填时序（PR-041/050 复活），中等成本；若 PO 坚持 IndexedDB 单写：换 `UserDirStore` 一行 + `force_fs_sync`，接受关页丢尾段风险 | §4.8 · §6.3 |

### 10.2 架构自身的分叉

| # | 分叉 | 默认 | 备选 | 何时定 |
|---|---|---|---|---|
| A1 | 体素碰撞：自写 AABB vs `CharacterBody3D` | **自写**（headless 可测、步高 / 细件 / 六分支都是体素语义） | Godot 物理 + 碰撞网格 | M2 前不用再议；仅当 PO 要求"物理甩尾 / 斜坡滑行"等非体素手感时重开 |
| A2 | 480² 建场：构建期烘焙 vs 运行时现算 | **烘焙**（默认） | 现算（S2 若 ≤2 s 可选） | S2 出数后 |
| A3 | 网格化热循环：GDScript 单实现 vs + JS 桥适配器 | **GDScript 先行，JS 适配器按 S1 判据启用** | 第一天就双实现（多一份差分比对成本、少一次返工） | S1 出数后（M2 内） |
| A4 | 存档介质：Web 端 `localStorage` vs `user://`（IndexedDB） vs 双写 | **双写**（`localStorage` 同步为主路径 + IndexedDB 备份；读序前者优先）——与基线 🔴8 默认不对立 | S3 证明 IDBFS 窗口可接受 → **IndexedDB 单写（= 基线默认）**；S3 证明 localStorage 杀页即丢 → IndexedDB + `force_fs_sync` 单写 | S3 出数后（M1 内） |
| A5 | UI 拉伸：`canvas_items` vs `viewport` | **`canvas_items` + `expand`，基准 1024×768** | `viewport` + `integer`（像素最锐，3D 变糊） | S6 截图后 |
| A6 | 主线程帧预算表（§4.12） | **调度 ≤8 ms（触屏 ≤6 ms），各片上限按表**；NFR-02 "无毫秒预算"口径下这是**调度器参数 + 质量门禁阈值，不是游戏逻辑预算** | 更保守 5 ms / 更激进 12 ms | S1 后由 PO 认可 |
| A7 | 模式卡报名时机 | 桌面悬停 0.65 s；**触屏改为按下即读** | 触屏长按 0.65 s（与"长按无动作"冲突，不建议） | M0 评审 |
| A8 | 导出模块裁剪（缩 wasm） | **首版不裁** | 自编译模板关 3D 物理 / 导航 | S7 量出体积后 |
| A9 | **NFR-05 / NFR-07 三处改口**（受单线程硬约束） | **① "可并行主路径"→ 主线程分帧 + JS 适配器；② "远景数帧铺满"→ 按视距分帧铺满（脚下圈 ≤200 ms、全铺 ≤5 s）；③ "揭幕不依赖主线程"→ 过渡页期间单帧 ≤16 ms 由预算表执法** | ③ 的备选：Web 保留默认 shell 的 DOM/CSS 过渡层（合成器线程，不占主线程；需自定义 shell + JS 桥同步揭幕时机，S11 定住帧时启用） | M0 后请 PO 确认 |
| A10 | **竖屏热区与布局** | **热区以 CSS px 定义（竖屏 k=0.75 → 64 单位 = 48 CSS px）；布局锁横屏**（竖屏显示"请横过来"过渡页 + 图标） | 竖屏单独布局（HUD 锚点重排，工作量 ≈ 一个皮肤 token 集） | S6 竖屏截图后 |
| A11 | **首载分包** | **次级 pck 懒加载**（BGM 余曲 + 远征烘图；首载 ≈16 MB，总 ≈41 MB；目标 ≤35 MB 待 S7/S12 校正） | 不分包（首载 ≈43 MB，目标须上调到 ≥45 MB）或音频砍到 ≤12 MB | S7 证明 `load_resource_pack` 在 Web 可用后 |

> **基线 §7 🟡 全 20 项（S-13；默认已采，逐项一行；"架构处置"列给组件 / 决策编号）**

| 🟡 | 基线标题 | 架构处置 |
|---|---|---|
| 1 | 死亡处置张力（R13 血 5） | 数据行 + 救护话术随 🔴3 烘入；**待 PO 单独确认**"血 5 是代价不是惩罚" |
| 2 | 建造模式定位 | 保留独立 `ModeSpec` 行 + 独立档（2 桶）；PO 收编则只改注册表行与存档键 |
| 3 | 训练营 2.0 结构层随迁 | 视为基线不可裁剪：CampShell 今日页五层 / RotationCore / StampCore / DevilCore / CheckupCore（4.6 / 6.2） |
| 4 | 里程碑工具不进包 | 采"不进包"：`InventoryCore` 无 tools 槽；`focus_camp_save.tools` 字段随迁 |
| 5 | MISSION 须修订清单 | 文档线，不影响架构；验收按修订后 MISSION（🔴1 / 6 / 7 已对齐） |
| 6 | 魔鬼特训倒计时例外 | 唯一例外：`DevilCore` 倒计时走 `Clock.tick`（零墙钟）；MISSION 红线加注 |
| 7 | 回声矿洞定位 | `LevelDef.block ∈ {spiral, echo, checkup, devil}` 一等元数据（6.2）；n-back 扩展位预留字段 |
| 8 | 掉落治理分叉 + 种子派生 | `DropPolicy` 适配器两套政策；`RandCore` 单一派生式 `base ⊕ level ⊕ board ⊕ trial`（4.5） |
| 9 | 世界性能三项 | 切图 ≤5 s 走烘图分片 + 过渡闸（S12）；远处卸载**不预设**（数据不切块，内存不够按让步顺序回报）；双材质 mip（4.2） |
| 10 | 旧存档不迁移 | 不迁移；`SaveMigration` 只管新底座内 `_v` 链；一次性导入为可选 |
| 11 | 生成规则权威 | 随 🔴3：R13 环带递进为准烘图；`ADV_NEWLAND` 两档仅开发档回落；数据表不并列两套数字 |
| 12 | 世界内容范围三项 | 任务 28 条（QuestDef）；红石不进基线（只留 TNT / 门类）；掉落保底不空手；boss 附加件退役 |
| 13 | R13 待表态缺省 | 追认缺省：MobDef / LookDef 造型档案件数、水透明分路按 R13 烘入；不认可回炉只改数据行 |
| 14 | 镇与副本三项 | 镇 = `MapDef town` 维度行（ADR 0011）；废弃文档族不随迁、按维度过场缝重建；东带 v2、镇 HUD 双表面由 PO 定；副本 = 会话内整波重铺 + 关页快照续局 |
| 15 | TNT 引信计时 | 统一走 `Clock.schedule` 计划刻（`TntCore`，4.5）；不再有帧 dt 浮点引信 |
| 16 | 流体 128 格/刻 | **S1 量**（阈值 4 ms/刻）；不可行 → 64 格/刻回 PO（预算表已留口径） |
| 17 | 过渡页三项 | ≤5 s 按 480² 重新口径化（S12 分解计时）；X1 下界门 / X2 死亡回家无过渡页 → PO 定是否盖页（本架构可复用 `TransitionVeil` 三色皮，成本低）；等待期语音叠话由 `Sound` 说话让路兜住 |
| 18 | 音频口径三项 | `MusicDirectorCore` 保留稀疏留白、允许单曲循环；仪式音全部 prio 4 豁免冷却；删"马上就好" |
| 19 | 存档与家长三项 | 家长加时走本机 GUI（`parent_extra` 槽）；"设备 = 玩家"：无账号、设备身份由持久存储定义（与 A4 双写一致）；体验馆 = `ShowroomProfile` 适配器，不复刻 dev profile 架构 |
| 20 | 触控四项 | 现有偏离为终局；灵敏度作设置项延后；删长按手势位；例外清单（桌面右键铲子无操作 / TNT 空手短按）登记为终局 |

## 附录 A · 术语表

> 新底座术语（`domain-modeling` 口径：术语 / 定义 / _Avoid_ 旧名）。定义只说"是什么"，不说怎么实现；实现名只在 _Avoid_ 列出现，提示"别再这么叫"。新仓 `GLOSSARY.md` 以此为种子。

| 术语 | 定义 | _Avoid_（旧名 / 实现名） |
|---|---|---|
| 体素世界 VoxelWorld | 有限尺寸、确定性、带双通道光与水位的方块世界；8 个模式共用的"方块世界机器"的数据面 | `world.js`、`World`（全局单例——v0.1.1 已降为 `Game` 的子节点，只经 `Game.world` 访问）、"四个 Uint8Array"、`meta` 平面 |
| 区块 Chunk | 16×16×48 的**网格化与调度**粒度；不是数据分块 | `chunkMeshes Map`、`'cx,cz'` 键 |
| 世界源 WorldSource | 提供某张图基座数据（含光场）的来源：烘好的（按区块带分片、逐片解压、**运行时从不全量算光**），或现算的 | `loadScene(buildFn)`、建场函数、`settle_all()` 进图 |
| 烘图 Baked World | 构建期生成并压缩打包的基座数据；与生成器现算逐字节相同 | — （新概念） |
| 世界改动账本 Edit Journal | 玩家改动的差异记录，按序重放即得终态；只存差异 | `world-journal-core`、`edits Map`、`"x,y,z"→id` 字符串键 |
| 布局 Layout / 内容偏移 Content Offset | 布局 = 存档里的世界尺寸记录；内容偏移 = 由布局派生、永不持久化的平移量 | `layout{w,d}`、`o=(S−160)/2` 公式、`advShiftAll` |
| 格内细件 Detail Part / 形状核心 ShapeCore | 占不满一格的方块及其"结构即 id"的盒 / 部件 / 谓词单一权威 | `shape-core`、`mkPolicy(BLOCKS)`、id 号段 83~97 簿记 |
| 游戏钟 Game Clock / 计划刻 Scheduled Tick | 全游戏唯一时间源（整数刻）；计划刻 = 在未来某刻结算一次 | "计划刻泵"、`20tps 计划刻游戏钟`、`_process` 墙钟 |
| 帧调度器 Frame Scheduler | 把重活切成每帧预算内的小片、按优先级出队的主人 | `mesh-worker`、`VIEW.dispatch 8/帧`、`postMessage {gen,token}` |
| 网格策略 Mesh Policy / 网格构建器 Mesh Builder | 策略决定某区块该建何种网格（全细节 / 粗块 / 无）；构建器是执行它的纯函数 | "距离环"、`LOD_TIERS`、`lod-policy-core`、`mesh-core` |
| 意图入口 Intent | 模式向引擎表达"想做什么"（传送 / 飞行 / 滑翔 / 疾跑政策）的唯一通道；引擎只回事件 | `setFly`、`setGliderEquipped`、`sprintPolicy` |
| 模式规格 Mode Spec | 模式清单的一行数据：类别 / 预算归属 / 情绪 / 存档政策 / 可见性 | `mode-registry` 行、`MODES` 影子、`cardXxx/menuXxx`、`PLAY_LIMIT_MODES` |
| 模式主机 Mode Host / 游玩壳 Play Shell / 训练营壳 Camp Shell | 模式主机 = 切换协议与**清场**（释放上一场共享实体与跨模式存活状态）的唯一主人；两个壳 = 两类模式共用的习惯壳（HUD / 暂停 / 触屏键；今日页 / 结算 / 家长门） | `main.js:231` 插入位、`mkMode`、`onStop` 钩子注册表、"兜底五件"、守恒契约、`mode-kit`、`CampKit`、`opts` 注入 |
| 存档槽 Save Slot / 存档库 Save Store | 一份带版本号、可迁移的存档；承载它的介质 | `mkSaveSlot(storage,key,schema)`、`SyncDB`、`localStorage` 供给 |
| 预览模式 Preview | 只读子模式：看内容不持久化（camp 内容预览） | robot `dev 预览`、`mathLevelUnlocked` 短路 |
| 开发开关 DEV Flag | 唯一的读侧旁路开关：可见性 / 限额放行，不碰写档 | `?dev=1` 三套口径、`config.DEV`、`body.dev-on` |
| 体验馆 Showroom / 冒险档案 Adventure Profile | 体验馆 = 冒险全开实验室（dev 调试场）；冒险档案 = 探险模式的政策适配器（正常 / 体验馆） | `dev profile 换装`、`mkShowroomStore`、`__nightMob` |
| 预算账本 Budget Ledger / 结算事务 Camp Settle | 一天一本账（时长 + 关数）；结算事务 = 一关结果的原子写入 | `daily_budget_save` 形状、`noteCampResult` 顺序耦合 |
| 声音门 Voice Gate / 合成回退 Synth Fallback | 发声准入（上限 / 抢占 / 冷却）；样本缺席时的可听兜底 | `mkVoiceGate`、`admit()→{act,victim}`、WebAudio 振荡器解释器 |
| 话术表 Phrase Table / 文字兜底 Text Fallback | 全游戏唯一文案源；TTS 无声时的文字 / 图标呈现 | 散落文案、`MATH_PRAISE` 表 |
| 过渡幕 Transition Veil / 揭幕闸 Reveal Gate | 进图过渡页（盖 → 等 → 揭）；揭幕闸 = 等脚下圈就绪的闸 | `#transCard`、`#portalVeil`、108 片揭幕层、`transition-page-core` |
| 气流源 Updraft Source | 引擎层的可复用升力机制注册面；篝火只是第一个源 | `updraft-core`、`mkSim(env)` |
| 画质核心 Quality Core | 开局分档、降快升慢、LPM 守卫、零回归条件表 | `quality-core`、`LOWCORE_DPR_MAX`、PerfKit 心跳键 |
| 注册表 Registry / 质量门禁用例 Guard Test / 黄金标样校验 Golden Lock | 目录即清单的唯一权威；扫描源码执法的测试；哈希锁住确定性 | `-registry` 必配单测、字面量扫描、快照 sha256 |
| 热区 Hit Area / 指针锁 Pointer Lock / 进行中 In Session | 热区 = 触屏按钮实际可命中范围（≥ 视觉区、不随缩放变小）；指针锁 = 桌面锁定鼠标；进行中 = 触屏下的对偶状态位 | `touch.css` 热区写法、88/64/62/46 px 字面值、`locked`、`touchMove` 全局 |

## 附录 B · 参考来源

> Godot 事实以 [`godot-facts-verification.md`](godot-facts-verification.md) 为准（本附录只列本文直接引用的条目）；需求来源见 [`requirements-baseline.md`](requirements-baseline.md) §8 追溯矩阵。

**需求侧（仓库内）**
- [需求基线 v0.1](requirements-baseline.md)（§3.1 总表 / §4 PR / §5 NFR / §6 偶然 / §7 🔴🟡）
- [r12 世界底座能力](requirements/r12-world-engine-capabilities.md)（§1 Core / §6 / §7 Q1 Q3 Q7 Q11 / §9）
- [r1 产品与横切](requirements/r1-product-and-cross-cutting.md) §4 存档架构 · §6 · [r2a 输入/触控/性能](requirements/r2a-input-touch-camera-performance.md) §1 Core · §9 · [r2b 音频/TTS/UI](requirements/r2b-audio-tts-ui-shell-icons.md) §1 Core · §9
- 综合中间件：`.scratch/godot-reset-synth/{world,modes}-part.md` A / B / E / G 节
- 旧仓 ADR（历史引用，编号有重号，引用带文件名）：`docs/adr/0001`（迁移幂等）· `0003`（音频响度）· `0004`（液体身份恒一）· `0014/0019`（零惩罚例外）· `0022~0026`、`0028`（尺寸档 / 内容坐标 / 外扩居中 / 快照锁 / 存档迁移 / 细件；**无 0027**）· `0017-town-day-cycle-unfreeze` · `0018-town-protection-criteria`

**Godot 侧（官方，均经调研员打开一手页面）**
- Web 导出总页：[Exporting for the Web (stable/4.7)](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) —— 单线程默认 / C# 不可 / Compatibility 唯一 / Sample 音频 / `user://`=IndexedDB / Limitations
- 官方博客：[Progress report: web export in 4.3](https://godotengine.org/article/progress-report-web-export-in-4-3/#single-threaded-web-export) —— 单线程回移植、Sample 播放修复爆音、Apple 平台兼容问题消失
- [ProjectSettings 类参考](https://docs.godotengine.org/en/stable/classes/class_projectsettings.html) —— `emulate_mouse_from_touch` 默认 true、`stretch/mode` 三值、`stretch/aspect`、`stretch/scale_mode`
- 体素渲染模式：[ArrayMesh 教程](https://docs.godotengine.org/en/stable/tutorials/3d/procedural_geometry/arraymesh.html) · [SurfaceTool](https://docs.godotengine.org/en/stable/classes/class_surfacetool.html) · [官方 3d/voxel demo](https://github.com/godotengine/godot-demo-projects/tree/master/3d/voxel) · [MultiMesh](https://docs.godotengine.org/en/stable/tutorials/performance/using_multimesh.html)
- 输入：[InputEventScreenTouch](https://docs.godotengine.org/en/stable/classes/class_inputeventscreentouch.html) · [TouchScreenButton](https://docs.godotengine.org/en/stable/classes/class_touchscreenbutton.html) · [4.7 ProjectSettings.xml（emulate 默认值源码）](https://raw.githubusercontent.com/godotengine/godot/4.7/doc/classes/ProjectSettings.xml#L11)
- 已知 issue：WASM 内存上限 [#70621](https://github.com/godotengine/godot/issues/70621) · iOS 黑模 [#62377](https://github.com/godotengine/godot/issues/62377) · WorldEnvironment [#62450](https://github.com/godotengine/godot/issues/62450) · 后台音频 [#53945](https://github.com/godotengine/godot/issues/53945) · WebKit 崩溃 [#116750](https://github.com/godotengine/godot/issues/116750) · [platform:web 开放 issue 列表](https://github.com/godotengine/godot/issues?q=is%3Aopen+is%3Aissue+label%3Aplatform%3Aweb)
- 本地调研：[godot-web-export-research.md](../godot-web-export-research.md) · [godot-voxel-ecosystem-research.md](../godot-voxel-ecosystem-research.md) · [godot-reset-prep.md](../godot-reset-prep.md) · 冒烟脚手架 `.scratch/godot-smoke/{project.godot,export_presets.cfg}`（Web 导出 exit 0，wasm 37.7 MB）

**事实核查状态**：[`godot-facts-verification.md`](godot-facts-verification.md) 43 条中 **38 行 ✅**（多为 4.7 源码级）、**5 行 ⚠️**：1e（纠偏项，结论高置信）、2c（iOS TTS 限制，中）、5d（iOS 静音 / 后台，中）、7d（非 PWA 缓存头，中）、8c（WASM 与桌面浮点一致，低；本文用整数状态绕开）；另有子结论中置信的行（1c / 2b / 4d / 6a / 6b / 6e / 9a·9b）。只能实机量的三项（6a GDScript 吞吐、5d iOS 音频行为、5a 解码 PCM 真实字节数）各归 S1 / S9。事实文件**未覆盖**而本文新增的待核项（`AudioStreamGenerator` Web 可用性、`load_resource_pack` 分包、localStorage 配额计量 / `persist` 覆盖面、canvas 像素是否含 DPR）一律标 ⚠️ 并各归 S9 / S7 / S3 / S6，不计入 ✅。本文未做二次 web 研究。

## 修订记录

### v0.1.1（2026-12-03）— 回应对抗审查 R-01～R-05 / S-01～S-15（`.scratch/godot-reset-review/architecture-review.md`）

| # | 改了什么 | 在哪节 |
|---|---|---|
| R-01 | 烘图路径删 `settle_all()`：账本重放走运行时同一条 `VoxelWorld.edit()` 管线（逐格增量光、Q3 分帧）；"增量累计 ≡ 全量"改为 CI 差分比对锁（每张发布图随机 200 步编辑后全量算一次比对）；`settle_all()` 仅 Live 源建场 | §0 决策 3 · §3.3 · §4.3 · §4.5 ④ · §4.13 · §5.3 · §6.1 NFR-07 |
| R-02 | 补"烘图加载与解压"设计（按 16×16 区块带分片、主线程逐片 ≤2 ms/帧、过渡页期间、Q3 限速）；新增 Spike S12（判据 + 三条退路）；首载 ≤35 MB 改"目标值待 S7/S12 校正"，分项重算为首载 ≈16 MB + 懒加载 ≈25 MB，分包进 §10 A11 | §4.1 · §4.14 · §8 S7/S8/S11/S12/R2 · §9 · §10 |
| R-03 | 帧预算表补全 9 行（渲染 / 玩家物理 / 怪物理 / AI / 游戏刻 / 调度器含解压与结算 / 序列化 / UI，各含触发条件、上限、谁量何时量、超限处置）；FrameScheduler 三队列 → 四队列（+Q3 结算分片，TNT 180 格按 32 格/片）；NFR-05 两处改口显式化并进 §10 A9 | §0 · §1 D3 · §3.3 · §4.2 · §4.12 · §5.3 · §6.1 · §10 |
| R-04 | 怪物理分档：探险 / 坦克 `AabbCore` 全步（≤18 只），竞技场 `MobKinematics` 按游戏刻轮转（与帧率无关，掉帧只慢放）；血条归 `HudCore.MobHealthBar` 惰性重绘；S1 加"1000 怪 × 1 tick"基准；M3 验收改按片 | §3.2 · §3.3 · §4.4 · §4.12 · §6.1 NFR-08 · §6.2 · §8 S1 · §9 |
| R-05 | 事实表逐条核对：删"AudioStreamGenerator 不可用（5a/5c ✅）"改 ⚠️ 归 S9；文件头 / §2.2 尾注 / 附录 B 的置信汇总改为"43 条：38 ✅、5 行 ⚠️（1e/2c/5d/7d/8c）+ 子项中置信"；2a+2b 行"高"改"高 / 中"；新增"事实文件未覆盖"清单 | 文件头 · §2.2 · §4.11 · 附录 B |
| S-01 | BGM PCM 按立体声 Float32 8 B/帧重算（v0.1 "≤8 首 ≈ ½ 体积"低估一倍以上，最坏 ≈255 MB 撤回）→ 默认 ≤4 首 × ≤60 s，新增 §4.12 内存估算表（峰值 ≈380 MB / 目标 ≤600）；切 Stream 退路标注与 `godot-web-export-research` §⑦ 冲突，S9 同测延迟 ≤1.5 s 才允许 | §2.2 5a · §4.11 · §4.12 · §6.1 NFR-01 · §8 S8/S9 |
| S-02 | 存档改**双写** `DualStore`（localStorage 同步主路径 + IndexedDB 备份，读序前者优先）；总量估算 ≈2 M 字符（UTF-16 计 ≈4 MB）；`QuotaExceededError` 可感知三级降级；`persist()` 覆盖面 / UTF-16 计量 / IDBFS 真实丢档窗口 / pagehide 回调可靠性 ⚠️ 入 S3 / S10；A4 与 🔴8 改为"与基线 IndexedDB 默认不对立，S3 后二选一" | §0 风险 2 · §4.8 · §5.3 · §6.3 · §7 · §8 S3/S10 · §10 A4 / 🔴8 |
| S-03 | 热区改以 **CSS px** 定义 + 换算系数（竖屏 k=0.75 → 64 单位 = 48 CSS px，v0.1 的 48 单位 = 36 CSS px 失守）；竖屏锁横屏 vs 单独布局进 §10 A10；"canvas 像素是否含 DPR" ⚠️ 入 S6 | §1 D10 · §4.9 · §5.4 · §8 S6 · §10 A10 / 🔴1 |
| S-04 | TTS 加 `onstart` 看门狗（1500 ms × 3 次哑 → `fallback_mode`）、零 zh 声音判别时机（500 ms × 5 次）、空 utterance vs 非空静音句对照入 S4 | §4.11 · §8 S4 |
| S-05 | S1 改测真实区块 16×16×48；桥载荷三平面 + 边界圈 ≈46.7 KB → base64 ≈62 KB（§4.2 同步）；阈值改 ≥180 块/s；流体口径统一"128 格/刻（20 tps）" | §4.2 · §4.12 · §8 S1 · §0 风险 1 |
| S-06 | 帧预算表每行补触发条件 / 上限 / 谁量何时量，S1 / S8 / S11 / S12 阈值与表对齐 | §4.12 · §8 |
| S-07 | `Game` 二选一 = autoload（`main.tscn` 只是 UI 根，`bind_root` 登记）；`World` 降为 `Game` 子节点（4 个 autoload）；写明加载序 Clock→Save→Sound→Game；删 §5.1 "建 `Clock`"；附录 A _Avoid_ 冲突消解 | §0 · §3.2 · §3.4 · §5.1 · §9 · 附录 A |
| S-08 | R1 守卫补口：engine/ 不得 connect app/modes 的 Signal、不得引用 autoload 名 / `/root/` / `get_main_loop()`；"事件消费者词表"改为 `.connect` 目标类型白名单 | §3.1 · §3.5 |
| S-09 | 补 PO 改生成参数 → 重烘 → 发布工作流（命令行 + CI 全量重烘 + `--region` 局部重烘；R13 验证一律 480²，240² 只看观感） | §4.13 · §4.15 · §7 |
| S-10 | NFR-07 "揭幕不依赖主线程"改口进 §10 A9，DOM/CSS 合成器过渡层登记为备选；S11 判据联动 | §4.2 · §6.1 · §6.3 · §8 S11 · §10 A9 |
| S-11 | double 坐标"不进重放**但以 double 存档**"，定义 JSON 往返精度与进图落地校正 ≤1 格 | §4.5 表 · §6.1 NFR-09 |
| S-12 | 删 `meta` 平面（4 → 3 平面，480² ≈33 MB，全文件数字同步）；"唯一编辑入口"统一为 `VoxelWorld.edit()`，`set_block` / `edit_batch` 为封装 | §0 · §3.3 · §3.5 · §4.1 · §4.13 · §5.3 · §7 · 附录 A |
| S-13 | §10.2 🟡 列全 20 项（逐项一行 + 架构处置） | §10.2 |
| S-14 | NFR-08 血条 / NFR-16 传送落点（`SpawnCore.safe_spot` 内建于 `intent_teleport`）/ NFR-20 过渡页读屏隐藏补组件；流体预算统一"刻"口径 | §3.3 · §3.5 · §4.9 · §4.12 · §6.1 |
| S-15 | §0 术语软化（去 PackedByteArray / DDA / AABB）；"`integer` Safari 工具栏裁切"改为 3d 待验项 → S6；ADR 列表去 0027；"Clock 唯一豁免"改"R5 白名单 4 处之一" | §0 · §3.4 · §4.9 · §8 S6 · 附录 B |
