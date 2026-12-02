# Godot 重置准备包（引擎重置 · 前期准备产出）

> 日期：2026-12-02。本文是「游戏重置：Three.js → Godot，保留 Web 端」的前期准备汇总，供后面正式立项时直接引用。产出处：worktree `E:\my-craft-demo-godot-reset`（分支 `feat/godot-reset`）。

## 1. 已完成事项

| 事项 | 结果 |
|---|---|
| Worktree | `E:\my-craft-demo-godot-reset`，分支 `feat/godot-reset`（基于 main 4fa622d），代码图谱已全量构建（445 文件 / 11098 节点） |
| 引擎下载 | Godot **4.7.2-stable**（当前最新稳定版，2026-08-18 发布；4.8 仍在 beta 不取），Windows x86_64 标准版编辑器 + 全平台导出模板（含 Web 模板），官方 `godotengine/godot-builds` GitHub release |
| 下载位置 | `E:\godot\godot-download\`（zip/tpz 原始包 + 官方 SHA512-SUMS.txt，脚本 `godot-download.ps1` 断点续传） |
| 调研产出 | [godot-web-export-research.md](godot-web-export-research.md)（Web 导出约束，67 行）· [godot-voxel-ecosystem-research.md](godot-voxel-ecosystem-research.md)（体素生态与学习路径，86 行） |

下载完成后待执行的安装步骤（本节留给执行会话）：

> **✅ 2026-12-02 已全部完成**：编辑器解压至 `E:\godot\4.7.2-stable\`（单 exe 免安装），两包 SHA512 均校验 OK，模板 35 个文件（含 8 个 web 变体）已装入 `%APPDATA%\Godot\export_templates\4.7.2.stable\`，`--version`/`--headless --quit` 冒烟通过，并用 `.scratch/godot-smoke/` 脚手架实跑 `--export-release Web` 端到端导出成功（index.html + index.wasm 37.7MB + index.pck，exit 0）。下方为当时的执行步骤存档：

1. 解压 `Godot_v4.7.2-stable_win64.exe.zip` → `E:\godot\4.7.2-stable\Godot_v4.7.2-stable_win64.exe`（编辑器是单 exe，免安装）；
2. SHA512 校验两个包（对照官方 `SHA512-SUMS.txt`）；
3. tpz 改名 `.zip` 解压，把 `templates\` 目录整体复制到 `%APPDATA%\Godot\export_templates\4.7.2.stable\`（编辑器按此路径自动发现导出模板，否则首次导出会提示重新下载）；
4. 冒烟验证：`Godot_v4.7.2-stable_win64.exe --version` 与 `--headless --quit` 均正常退出。

## 2. 关键结论（详细论证见两份调研文档）

1. **可行，但形态唯一**：Godot 4.7 Web 导出只能走 **默认单线程（threadless）导出 + Compatibility（WebGL2）渲染器**；不能开 Thread Support，音频走 Sample 播放模式。
2. **语言锁定 GDScript**：Godot 4 的 C#/.NET 项目无法导出 Web（官方文档原句），迁 Godot 不能选 C#。
3. **体素方案选自研**：Zylann/godot_voxel 模块与「跑浏览器」约束冲突（GDExtension 预编译平台不含 Web）；官方 demo `3d/voxel`（分块 + WorkerThreadPool 建网格）+ LegionGames 教程覆盖自研所需全部模式。注意：Web 单线程导出下线程不可用，chunk 重建要改为主线程分帧执行。
4. **iPad Safari 是最大风险位**：WebGL2 兼容、WASM 2GB 内存上限（iOS 更早触发 OOM）、后台音频恢复——动手前需一天真机验证单线程导出表现。
5. **托管不折腾**：单线程导出**不需要** COOP/COEP 跨域隔离头，itch.io / 自托管 nginx（`application/wasm` MIME + gzip/brotli）即可；本地预览用编辑器一键「在默认浏览器打开」。

## 3. 现有架构 → Godot 的映射要点（迁移规划输入）

- `index.html` 多模式卡/页体系 → Godot 场景切换 + `mode-registry` 对应为场景注册表（autoload 单例模式）；「引擎层不知道玩法」的分层在 Godot 里用 autoload + 场景目录约定承接。
- 经典 `<script>` 共享词法环境 + `let` 跨文件绑定 → GDScript autoload 单例属性；跨模块消息走 signal。
- Web Worker 网格构建（`/progress` 同步）→ 单线程 Web 导出下无 Worker：改主线程分帧分批构建（每帧限量 dirty chunk）——这是与现架构最大的行为差异，需在重置 spec 里明确。
- localStorage 存档 → `user://` + `PackedInt32Array`/`PackedByteArray` 分块存档（IndexedDB 承载，iframe 内需允许 cookie）。
- 零文字依赖（图标+中文 TTS）→ Godot `DisplayServer.tts_get_voices`/TTS API 或预生成音频；图标管线不变。
- 防沉迷每日硬锁、家长面板 CSV → Godot 端照搬逻辑即可，无引擎障碍。

## 4. 学习路线（动手前 1–2 天，资料出处见体素调研文档 §①③⑤）

1. 官方浏览器互动教程 Learn to code with GDScript（≈10 分钟上手 GDScript 语法）；
2. key concepts overview + nodes and scenes + signals 三篇（SceneTree/信号心智模型，对照 §⑤ 映射表）；
3. ArrayMesh / SurfaceTool 文档 + 官方 `3d/voxel` demo 通读（对照现有 `js/` 里的 chunk 构建代码找等价物）；
4. LegionGames Minecraft 系列教程挑「方块放置/破坏/Hotbar」几集；
5. 编辑器里新建空项目 → 按 §1 装好模板 → Web preset 导出 → 浏览器 + iPad 真机各跑一次冒烟。

## 5. 待用户拍板后再开工的事

- 重置范围：全模式照搬 or 先迁「专注训练营」一个模式跑通全链路再扩（建议后者）；
- 美术资源复用策略：现有 PNG/音频直接入 Godot 工程，还是重排 atlas；
- iPad 真机验证的排期（决定风险是否升级为 ADR 议题）；
- 正式立项后按仓库惯例写 `docs/adr/00xx-godot-engine-reset.md` 与 spec/票据。
