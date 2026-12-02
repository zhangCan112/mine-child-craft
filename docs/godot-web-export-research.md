# 调研：Godot 4.7 Web 导出现状（面向本项目引擎重置评估）

> 来源与日期：本文结论全部取自一手来源——docs.godotengine.org 的 **stable 文档版本页**（stable 即 4.7，文档导航含「Upgrading from Godot 4.6 to 4.7」可证）、godotengine.org 官方博客、godotengine/godot GitHub 公开 issue、itch.io / CrazyGames / Poki 官方开发者文档。调研日期：2026-12-02。引用的 stable 页 URL 即 4.7 内容；博客与 issue 均标注原文链接。

## ① 一句话结论

**可行，但只能用默认的单线程（threadless）Web 导出 + Compatibility（WebGL2）渲染器**：C#/.NET 项目不能导出 Web、多线程导出对托管环境要求苛刻且 iOS 长期有兼容问题，官方文档明确「单线程导出是推荐的、也是当前默认的 Web 导出方式」（[Exporting for the Web, stable/4.7](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)）。

## ② 技术硬要求（官方 stable 文档原文）

| 项 | 要求 | 出处 |
|---|---|---|
| 浏览器能力 | 必须支持 **WebAssembly + WebGL 2.0** | [Exporting for the Web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) |
| 渲染器 | 只能 **Compatibility（WebGL2）**；Forward+/Mobile 不支持 Web，官方**不支持 WebGPU** | 同上，§WebGL version |
| C#/.NET | **Godot 4 的 C# 项目目前无法导出到 Web**（原文：*Projects written in C# using Godot 4 currently cannot be exported to the web*）；要用 C# 上 Web 只能用 Godot 3 | 同上页首 attention 块 |
| .pck/.wasm 服务 | `.wasm` 须以 `application/wasm` MIME 投递，否则部分启动优化失效；推荐 gzip/brotli 压缩 | 同上，§Serving the files |
| HTTPS | cookie/剪贴板/手柄等依赖 **secure context**（localhost 豁免） | 同上，§Limitations |

C# 不能上 Web 的技术原因（[官方 C# 平台现状博客](https://godotengine.org/article/platform-state-in-csharp-for-godot-4-2/#web)）：.NET 运行时只能被编译为 WASM **主模块**，而 Godot 的 WASM 已是主模块、不支持动态加载其他主模块（GDExtension 那种 side-module 方式对 .NET 行不通）。该文平台支持表里 Web 一栏为空。

## ③ 单线程 vs 多线程导出

| 维度 | 单线程（默认，4.3+） | 多线程（Thread Support） |
|---|---|---|
| 服务器头 | **无需** COOP/COEP | 必须 `Cross-Origin-Opener-Policy: same-origin` + `Cross-Origin-Embedder-Policy: require-corp`，且需 secure context；否则**项目无法运行**（[文档](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)） |
| 跨域隔离代价 | 无隔离要求，页面可挂广告/第三方 SDK | **完全跨域隔离**：不能有广告、不能有第三方集成（文档原文） |
| Thread 类 | **不可用**（不能使用线程） | 可用 |
| 性能 | 不如多线程导出 | 更好（引擎可多线程化） |
| 音频 | 默认走 Web Audio **Sample 播放**，无线程时也能低延迟；代价是不支持 AudioEffects/混响/多普勒/程序化生成，`Stream` 模式在线程关闭时**延迟显著增大** | Stream 低延迟且全功能 |
| macOS/iOS | 官方博客：单线程导出后 Apple 平台的历史兼容问题「消失」 | Safari/Firefox-Android 不支持 itch.io 所用的 `coep:credentialless` 方案 |
| 平台托管兼容 | 与 itch.io、Poki、CrazyGames「总体上更兼容」 | itch.io 仅为「实验性 SharedArrayBuffer 选项」 |

出处：[Exporting for the Web（stable/4.7）](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)、官方博客 [Progress report: web export in 4.3](https://godotengine.org/article/progress-report-web-export-in-4-3/#single-threaded-web-export)（4.0 曾「押错马」全押 SharedArrayBuffer 多线程，4.3 从 3.x 回移植单线程；单线程 Stream 音频在低端机上曾严重爆音，4.3 起用 Sample 播放修复，当时标为 experimental）。

## ④ 托管/平台兼容性

- **itch.io**：官方 HTML5 文档确认以 iframe 内嵌运行、ZIP 上传 `index.html`、支持 gzip/brotli 预压缩文件（`.gz`/`.br` 后缀自动识别）（[itch.io docs](https://itch.io/docs/creators/html5)）；线程支持只是实验性 SAB 选项且依赖 Safari 不支持的 `coep:credentialless`（[Godot 博客](https://godotengine.org/article/progress-report-web-export-in-4-3/#single-threaded-web-export)）。→ 单线程导出最稳。
- **CrazyGames**：FAQ 明确支持 Godot 引擎及 Godot HTML5 SDK 适配（[FAQ](https://docs.crazygames.com/faq/)）；其官方性能指南以 Godot 的 WASM 加载流程为例讲首帧优化（[Getting to the First Frame](https://docs.crazygames.com/resources/getting-to-the-first-frame/)）。
- **Poki**：提供官方 Godot SDK 集成文档（[PokiSDK: Godot](https://developers.poki.com/guide/sdk-godot)），页面有第三方 iframe 嵌入场景 → 不宜依赖跨域隔离头。
- **自托管静态服务器**：文档给了 `serve.py` 本地脚本与 nginx/AApache 建议，并明确「未加头/未启用 service worker 变通时**多线程导出直接跑不起来**」；不过勾选 PWA 后 service worker 可拦截请求注入 COOP/COEP 头，使多线程导出在无法改头的主机上也能跑（仍是 secure context）（[Exporting for the Web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)）。
- 各家都提供 on-the-fly 压缩或预压缩方案：文档列 GitHub Pages（gzip）有、itch.io/GitLab Pages 需预压缩；`.wasm` gzip 后约为原始 1/4（[文档](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)）。

## ⑤ iOS / iPad 注意点

- 官方文档承认 **Safari 的 WebGL2 问题比其他浏览器多**，建议优先 Chromium/Firefox（[Exporting for the Web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)）——本项目 iPad Safari 是硬目标，须实测。
- **WASM 内存上限**：WASM 32 位最大 2GB，在 iOS Safari 上更早触发 OOM（[#70621](https://github.com/godotengine/godot/issues/70621)）。体素场景必须控制堆内存。
- 渲染：iOS 15 Safari 曾把全部 3D 模型渲染成黑色（WebKit/ANGLE 上游 bug，[#62377](https://github.com/godotengine/godot/issues/62377)）；WorldEnvironment 被画在最前（[#62450](https://github.com/godotengine/godot/issues/62450)）。
- 音频：切后台后声音停止且不恢复（[#53945](https://github.com/godotengine/godot/issues/53945)）；游戏中播音频可致 WebKit 页面崩溃（[#116750](https://github.com/godotengine/godot/issues/116750)）。
- 内存告警重载：官方博客记录 Safari 弹「this webpage is using significant memory」并重载页面的案例（[博客](https://godotengine.org/article/progress-report-web-export-in-4-3/#single-threaded-web-export)）。
- 官方博客：**单线程导出后 Apple 平台的上述历史兼容问题基本消失**（同上）。iOS 14 Safari 加载失败为旧版问题（[#43473](https://github.com/godotengine/godot/issues/43473)）。

## ⑥ 已知坑与公开 issue 位置

- Web 导出已知 bug 的官方汇总入口（文档原文给出的链接）：[godotengine/godot label:platform:web 公开 issue 列表](https://github.com/godotengine/godot/issues?q=is%3Aopen+is%3Aissue+label%3Aplatform%3Aweb)。
- 单线程导出的功能限制（文档原文）：**不能用 Thread**；后台标签页 `_process`/`_physics_process` 暂停（多人联网会掉线）；全屏/鼠标捕获须在输入事件回调里触发；音频自动播放被浏览器拦截，需先点击/按键；低层网络（TCP/UDP）不实现，仅 HTTP/WebSocket/WebRTC；`user://` 持久化依赖 IndexedDB/允许 cookie（iframe 内还需第三方 cookie）（[Limitations 节](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)）。
- 体积与加载：WASM + 引擎使首载明显偏大；官方建议**编译裁剪过的导出模板**（关闭未用特性）可「显著缩小 WASM 载荷」，并开 gzip/brotli（[Mobile considerations / Serving](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)）。
- PWA service worker 有缓存不刷新坑：本地预览显示旧项目，需 DevTools 手动注销旧 service worker（[Troubleshooting](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)）。

## ⑦ 对本项目的落地建议

1. **导出参数**：Web preset，默认单线程；渲染器锁定 **Compatibility**；**不开 Thread Support/Extensions Support**；音频保持默认 Sample 播放（勿切 Stream，threadless 下延迟大）。
2. **内存纪律**：以 iPad Safari 为基准，压 WASM 堆用量（小地图、分块卸载、压缩纹理），把总内存目标压在远小于 2GB，否则触发 iOS OOM（#70621）。
3. **托管**：优先 **itch.io**（iframe 嵌入 + 预压缩 `.gz/.br`，官方文档明确支持）或自托管 nginx（配 `application/wasm` MIME + gzip/brotli）；不要为了 Web 导出去做 COOP/COEP 跨域隔离——那会禁止页面上的任何第三方嵌入，而且多线程对 iOS 本就不稳。
4. **响应头（自托管时）**：只需正确 MIME（`.wasm`→`application/wasm`）+ 压缩；单线程导出**不要求** COOP/COEP。
5. **本地预览**：无需额外服务器——编辑器 Stop/Play 按钮之间会出现「在默认浏览器中打开」的一键预览按钮（[Export options 节](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)）；导出后的项目也可用官方 `serve.py` 或任意本地静态服务器（localhost 属豁免的 secure context）。
6. **语言选择**：本项目若保持 Web 端，**不要迁 C#**——Godot 4 的 C# 不能导出 Web；用 GDScript（原生 JS 逻辑可平移为 GDScript/JSBridge）。
7. **风险位**：iPad 实机 WebGL2 渲染兼容（#62377/#62450 类 ANGLE bug）、后台切回音频恢复（#53945）、首载体积（对儿童家长网络敏感）；上线前按 Poki/CrazyGames 流程实测首帧与内存告警。
