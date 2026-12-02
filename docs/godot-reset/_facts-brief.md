# Godot 事实核查 agent 简报（内部工作文件，不是交付物）

你是一名** Godot 4.7 技术调研员**。架构提案会依赖下面 10 组事实，**不能凭记忆写**。你的任务：用 `web_search` / `web_fetch` 查**官方文档（docs.godotengine.org）与官方仓库（github.com/godotengine/godot、godot-demo-projects）**，逐条核实，写成 `docs/godot-reset/godot-facts-verification.md`（≤ 180 行）。

工作目录 `E:\my-craft-demo-godot-reset`。**纪律：一次只发一个工具调用；先写出全部条目的骨架（每条标 ⏳），每核实一条立刻落盘**（运行时偶有中断，防丢）。找不到官方来源的条目诚实标 ⚠️ 并写"未核实"。

## 必须核实的 10 组事实（Web 导出 / 单线程 / Compatibility / GDScript 口径）

1. **Web 导出 `user://` 持久化**：底层是否 IndexedDB/IDBFS；何时真正落盘（退出时 sync？周期？）；是否需要/如何请求 `navigator.storage.persist()`；浏览器清站点数据的风险；Godot 4.x 的相关 ProjectSettings（如 `filesystem/on_save/sync_on_save`？）与已知 issue。
2. **Web 上的 TTS**：`DisplayServer.tts_*` 在 Web 平台是否实现、是否基于 Web Speech API；中文（zh-CN）声音可得性；iOS Safari 对 speechSynthesis 的限制（需用户手势触发？ voices 异步加载？）；若 Godot 不提供，`JavaScriptBridge` 调 `speechSynthesis` 的可行性与同步/异步口径。
3. **触控与安全区**：`InputEventScreenTouch/Drag`、`emulate_mouse_from_touch`/`emulate_touch_from_mouse` 的取舍；安全区 API（`DisplayServer.get_display_safe_area()` 4.x 是否存在）；`display/window/stretch/mode`（`canvas_items`/`viewport`）与 `aspect`；`scale` 模式对像素画风与 iPad 分辨率（4:3 比例）的影响；`input_devices/pointing/emulate_mouse_from_touch` 默认值。
4. **Compatibility 渲染器能力边界**：每网格动态光上限（omni/spot 数量）；不支持的 Forward+/Vulkan 专属特性清单（SDFGI/VoxelGI/SSR/SSAO/部分后处理）；对"顶点色烘焙光照 + 少量动态光"体素场景的适用性；WebGL2 下的已知限制（纹理格式、顶点属性数、精度）。
5. **Web 音频**：AudioStreamMP3/OggVorbis/WAV 在 Web 上的播放与解码（是否解码到内存、加载耗时）；AudioStreamPlayer 多实例与 `AudioStreamPolyphonic`；首次用户手势前 AudioContext 被挂起的处理（Godot 是否自动 resume）；iOS 静音开关/后台行为；延迟。
6. **GDScript 性能特性**：typed GDScript 与 `Packed*Array` 热循环的性能口径（官方基准/文档陈述）；`ArrayMesh`/`SurfaceTool` 构建网格的推荐路径与开销；`RenderingServer` 直接接口；在不能 threads / C# / GDExtension 的前提下，体素网格化/光照 BFS 的可行边界；把最热循环放到 JS（经 `JavaScriptBridge`）或独立 WASM 模块的代价与先例（官方 issue/讨论）。
7. **Web 导出体积与首屏**：4.7 导出产物构成（wasm/pck/js/html）、wasm 裸体积与 brotli/gzip 后体积；`Variant/thread_support=false` 的影响；pck 加载与缓存（HTTP 缓存头、IndexedDB 缓存）；`ProjectSettings` 中与 Web 相关的键（`progressive_web_app`、`html/canvas_resize_policy`、`html/experimental_virtual_keyboard`）。
8. **确定性**：`RandomNumberGenerator` 种子与跨平台一致性说明；`physics/common/physics_ticks_per_second` 固定步长与 `physics_interpolation`；浮点在 WASM 与桌面的一致性口径；`Time.get_ticks_usec` 等墙钟 API 与"零墙钟"原则的冲突点；官方对确定性物理的陈述。
9. **测试与 CI**：GUT 9.x / gdUnit4 在 `--headless` 下的用法与版本要求（Godot 4.7 兼容性）；纯 `class_name` 脚本无场景测试的写法要点；GitHub Actions 跑 Godot headless 的官方 action（`chickensoft-games/setup-godot`？`firebelley/godot-export`？）——只记官方或广泛使用的事实。
10. **数据驱动与 4.7 发行说明**：自定义 `Resource`（`.tres`）作为数据表的实践（`@export`、`ResourceLoader`、在 Web 单线程下 `.tres` 的加载成本、`.res` 二进制）；Godot 4.7 官方发行说明中与 Web/性能/GDScript 相关的要点（从 `github.com/godotengine/godot/releases/tag/4.7.2-stable` 或官方 news 页取）。

## 输出格式（`docs/godot-reset/godot-facts-verification.md`）

```
# Godot 4.7.2 事实核查（架构提案 §2 的依据）
> 核查人 / 日期 2026-12-03 / 引擎版本 4.7.2-stable / 口径：只记官方或一手来源

| # | 事实 | 结论（给架构师用的一句话 + 关键数字/设置键） | 来源 URL | 置信度（高/中/低） | 落地前如何验证（spike/实机） |
|---|---|---|---|---|---|
| 1a | … | … | … | … | … |

## 对架构最关键的 8 条结论（≤ 20 行）
## 未核实 / 矛盾项
## 参考来源清单
```

规则：中文；每条事实都要有 URL（`web_fetch` 打开过才算核实，只看搜索摘要标"中/低"）；不要编造设置键名——没查到就写未核实；不改其他文件；不 git 提交。回复 ≤ 10 行：核实条数、未核实条数、最关键 3 条结论。
