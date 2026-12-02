# Godot 体素生态与学习资料调研（Minecraft 风格重置用）

- 日期：2026-12-02 ｜ 调研代理：godot-voxel-research ｜ 面向版本：Godot **4.7 stable**（官方文档站标题「Godot Docs – 4.7 branch (stable)」已核实：https://docs.godotengine.org/en/stable/ ）
- 来源纪律：结论均以官方文档、官方仓库、项目官方文档/README 为一手依据；星数与活跃度因本环境 GitHub 直连受限，采信 ecosyste.ms / relatedrepos 聚合快照（2026-11~12 数据），已在表中标注。
- 本项目背景：6 岁儿童 Minecraft 风格体素注意力训练游戏，硬约束 = **浏览器（含 iPad Safari）Web 导出 + 触屏**。

## ① 官方文档核心页清单（4.7 stable，均已逐页核实存在）

| 阶段 | 页面 | 链接 |
| --- | --- | --- |
| 入门 | 核心概念：场景/节点/SceneTree/信号 | [key_concepts_overview](https://docs.godotengine.org/en/stable/getting_started/introduction/key_concepts_overview.html) |
| 入门 | 节点与场景 | [nodes_and_scenes](https://docs.godotengine.org/en/stable/getting_started/step_by_step/nodes_and_scenes.html) |
| 入门 | 使用信号（EventEmitter 对应物） | [signals](https://docs.godotengine.org/en/stable/getting_started/step_by_step/signals.html) |
| 语言 | GDScript 语言参考（权威） | [gdscript_basics](https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/gdscript_basics.html) |
| 语言 | 官方浏览器版 GDScript 交互教学 App（约 10 分钟级上手） | [learn_to_code_with_gdscript](https://docs.godotengine.org/en/stable/getting_started/introduction/learn_to_code_with_gdscript.html) |
| 3D | ArrayMesh 程序化网格（体素 mesh 基础） | [arraymesh](https://docs.godotengine.org/en/stable/tutorials/3d/procedural_geometry/arraymesh.html) |
| 3D | MultiMesh 优化（重复实例） | [using_multimesh](https://docs.godotengine.org/en/stable/tutorials/performance/using_multimesh.html) |
| 输入 | 鼠标/触摸坐标 | [mouse_and_input_coordinates](https://docs.godotengine.org/en/stable/tutorials/inputs/mouse_and_input_coordinates.html) |
| 导出 | 导出 Web 版（含浏览器限制说明） | [exporting_for_web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) |

补充 class 参考：[SurfaceTool](https://docs.godotengine.org/en/stable/classes/class_surfacetool.html)、[ArrayMesh](https://docs.godotengine.org/en/stable/classes/class_arraymesh.html)、[PackedInt32Array](https://docs.godotengine.org/en/stable/classes/class_packedint32array.html)。

## ② 体素插件与开源项目盘点

| 项目 | 活跃度/星数（快照） | Godot 支持 | Web 可用 | 许可证 | 链接 |
| --- | --- | --- | --- | --- | --- |
| Zylann/godot_voxel（体素 C++ 模块） | ~4.1k★，持续更新（2026-11 快照） | Module 版跟随最新 stable；**GDExtension 版要求官方 Godot 4.4.1+** | **有风险**：Module 版导出「线程在部分浏览器不可用」；GDExtension 预编译平台列表**不含 Web**（Win/Linux/macOS/iOS/Android） | MIT（见仓库 LICENSE.md） | [repo](https://github.com/Zylann/godot_voxel) ｜ [官方文档](https://voxel-tools.readthedocs.io/en/latest/) |
| TokisanGames/Terrain3D（GDExtension 地形） | 活跃（官方文档 © 2023-2026） | Godot 4 | 见其 [Supported Platforms](https://terrain3d.readthedocs.io/en/stable/docs/platforms.html) | MIT（见 [License](https://terrain3d.readthedocs.io/en/stable/docs/license.html)） | [repo](https://github.com/TokisanGames/Terrain3D) ｜ [文档](https://terrain3d.readthedocs.io/en/stable/) |
| godotengine/godot-demo-projects `3d/voxel`（官方 voxel demo） | 官方维护 | 4.x（分块 + 线程化 mesh 构建 + WorkerThreadPool） | 官方 demo 均含 web 变体；本项目主要作为代码参考 | MIT（demo 仓库惯例） | [3d/voxel](https://github.com/godotengine/godot-demo-projects/tree/master/3d/voxel) |
| Zylann/voxelgame（Minecraft 式原型，用其模块） | ~777★（2025-12 快照） | 跟随模块 | 同模块限制 | MIT | [repo](https://github.com/Zylann/voxelgame) |
| YouthHalo/Minecraft-Clone | 小型（2025-04 更新） | 4.X | 未知 | 仓库未列 | [repo](https://github.com/YouthHalo/Minecraft-Clone) |
| xen-42/Minecraft-Clone | ~56★（2021 停更） | Godot 3（过时） | 未知 | 仓库未列 | [repo](https://github.com/xen-42/Minecraft-Clone) |

核查备注：
- **Terrain3D 不是体素引擎**：它是高度图（heightmap）+ 纹理绘制地形，与「方块世界」玩法不匹配，仅适合参考其 GDExtension 工程实践。
- **"tinysurvival" 核查结论：不是 Godot 项目**——是 itch.io 上的 GameBoy 风格 Minecraft（iMakeStuffSc，[devlog](https://imakestuffsc.itch.io/tiny-survival/devlog/839504/v04-released)），与本调研无关；Godot 高星克隆以 Zylann 系与上表为准。
- godot_voxel 的关键一手结论（出自其官方文档 [Getting the Module](https://voxel-tools.readthedocs.io/en/latest/getting_the_module/)）：双形态发布；Module 版需**自带模块的自定义 Godot + 自定义导出模板**；「Supported platforms: This module supports all platforms Godot supports, on which threads are available」「Threads might not work on all browsers with the web export」。

## ③ 教程清单（社区教程，非官方）

| 教程 | 形式/时间 | 说明 | 链接 |
| --- | --- | --- | --- |
| LegionGames《Learn Godot by Making Minecraft》 | 视频系列，Godot 4.2.1 起步，2024–2025 持续更新（2025-12 仍在出新集：主菜单/Hotbar 等） | 新手向：第一人称控制器、GridMap/方块系统、射线放置与破坏方块 | [YouTube](https://www.youtube.com/watch?v=sAZ8D3rt5yU)（B 站搬运：[BV19dnAzPEcY](https://www.bilibili.com/video/BV19dnAzPEcY/)） |
| lucscout/minecraft-clone | 文字+源码，2025-05 | 按 LegionGames 教程实现的 Godot 4 学习项目，可作源码对照 | [repo](https://github.com/lucscout/minecraft-clone) |
| 官方《Your first 2D game》 | 官方分步教程 | 虽为 2D，但 `_process`/信号/输入的官方路径练习 | [first_2d_game](https://docs.godotengine.org/en/stable/getting_started/first_2d_game/index.html) |

## ④ 体素渲染实现模式摘要（可直接落地查证）

1. **分块 + ArrayMesh**：每个 chunk 一个 `MeshInstance3D`，用 `ArrayMesh`（顶点/UV/法线数组）或 `SurfaceTool` 构建，只生成与空气相邻的暴露面（面剔除）。官方教程与 API：[ArrayMesh](https://docs.godotengine.org/en/stable/tutorials/3d/procedural_geometry/arraymesh.html)、[SurfaceTool](https://docs.godotengine.org/en/stable/classes/class_surfacetool.html)。
2. **dirty chunk 按需重建**：方块增删只标记所在 chunk（及相邻 chunk）dirty，之后重建该 mesh；官方 demo 的分块管理即为按玩家位置增删 chunk、逐块构建（[godot-demo-projects/3d/voxel](https://github.com/godotengine/godot-demo-projects/tree/master/3d/voxel)）。
3. **线程化 mesh 构建**：官方 demo 用 `WorkerThreadPool` 在子线程构建网格；官方 Asset Library 条目对同一 demo 的一手说明：「生成碰撞必须留在主线程，因为 Godot 不支持在别的线程修改物理对象」（[asset 条目](https://godotengine.org/asset-library/asset/edit/3808)）。
4. **MultiMesh 只用于重复实例**（掉落物、草、树、破坏粒子），不是体素地形本身的惯用方案；见 [using_multimesh](https://docs.godotengine.org/en/stable/tutorials/performance/using_multimesh.html)。Zylann 模块的块状渲染则由内置 `VoxelMesherBlocky` 完成（[API](https://voxel-tools.readthedocs.io/en/latest/api/VoxelMesherBlocky/)）。
5. **存档**：方块数据用整型打包——`PackedInt32Array`/`PackedByteArray`（[class](https://docs.godotengine.org/en/stable/classes/class_packedint32array.html)）+ 分块序列化；Zylann 模块自带区域文件/SQLite/内存多套存档流与其压缩块格式规范（[specs](https://voxel-tools.readthedocs.io/en/latest/specs/block_format_v4/)），可作为存档格式设计参考。

## ⑤ Three.js → Godot 概念映射（基于官方文档概念的整理）

| Three.js / Web 概念 | Godot 对应 | 官方参考 |
| --- | --- | --- |
| `THREE.Scene` + scene graph | `SceneTree`（场景=可复用节点树） | [key_concepts_overview](https://docs.godotengine.org/en/stable/getting_started/introduction/key_concepts_overview.html) |
| `Object3D` | `Node3D`（节点） | 同上 |
| `requestAnimationFrame` 循环 | `_process(delta)`；物理步 `_physics_process(delta)` | [scripting_first_script](https://docs.godotengine.org/en/stable/getting_started/step_by_step/scripting_first_script.html) |
| `EventEmitter` / 回调 | `Signal` + `connect()`（可 `await signal`） | [signals](https://docs.godotengine.org/en/stable/getting_started/step_by_step/signals.html) |
| `addEventListener('pointerdown')` | `Input` 单例 / `_input(event)` / InputMap 动作 | [mouse_and_input_coordinates](https://docs.godotengine.org/en/stable/tutorials/inputs/mouse_and_input_coordinates.html) |
| `InstancedMesh` | `MultiMesh` + `MultiMeshInstance3D` | [using_multimesh](https://docs.godotengine.org/en/stable/tutorials/performance/using_multimesh.html) |
| 手写 `BufferGeometry` | `ArrayMesh` / `SurfaceTool` | [arraymesh](https://docs.godotengine.org/en/stable/tutorials/3d/procedural_geometry/arraymesh.html) |
| npm 包 / bundler | `addons/` 目录 + Asset Library（无强制构建步骤） | [scripting_languages](https://docs.godotengine.org/en/stable/getting_started/step_by_step/scripting_languages.html) |
| `dispose()` | `queue_free()`（对象生命周期由引擎管） | 同 key_concepts 页 |

GDScript 10 分钟级上手：官方浏览器互动教程 [Learn to code with GDScript](https://docs.godotengine.org/en/stable/getting_started/introduction/learn_to_code_with_gdscript.html)（App 链接在该页内；GDScript 语法参考见 ①）。

## ⑥ 触屏要点

- 两个开关（Project Settings → Input Devices → Pointing）：`emulate_mouse_from_touch`（**默认 true**：触摸自动转鼠标事件，写一套鼠标逻辑即可同时吃到触屏）与 `emulate_touch_from_mouse`（**默认 false**：桌面测试时模拟触屏）——一手来源为 Godot 4.7 分支源码定义：[ProjectSettings.xml](https://raw.githubusercontent.com/godotengine/godot/4.7/doc/classes/ProjectSettings.xml#L11)。
- 底层事件类：`InputEventScreenTouch` / `InputEventScreenDrag`（[class reference](https://docs.godotengine.org/en/stable/classes/class_inputeventscreentouch.html)）。
- 屏上游戏按钮：`TouchScreenButton` 天生支持多点触控，且注明要让普通 `Button` 节点响应触摸需开启 `emulate_mouse_from_touch`（[class_touchscreenbutton](https://docs.godotengine.org/en/stable/classes/class_touchscreenbutton.html)）→ 对本项目：UI 用 `Button`（默认设置即可被触屏驱动），地形拾取/相机拖拽走鼠标事件或显式 ScreenTouch 双轨。
- Web 版注意：触屏 + WebGL 需在真机 iPad Safari 实测；官方 Web 导出限制页 [exporting_for_web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)。

## ⑦ 对本项目的选型建议

**结论：自研体素渲染（GDScript + ArrayMesh/SurfaceTool 分块方案），不把 Zylann/godot_voxel 作为依赖。**

- Zylann 模块功能最强（块状 mesher、LOD、存档流、生成器图），但与「无构建步骤、跑浏览器」的约束正面冲突：Module 版需要**自定义编译的 Godot 编辑器 + 自定义 Web 导出模板**，且官方明说 Web 导出下线程「在部分浏览器不可用」；GDExtension 版的预编译平台列表**没有 Web**，需自行交叉编译 wasm（文档原话）。对本项目这是长期维护风险，不是当前收益。
- 官方 `3d/voxel` demo + LegionGames 教程覆盖了本项目玩法所需的全部模式（分块、放置/破坏、射线拾取、触屏），自研路径的每个环节都有一手参考（见 ①④）。
- Web 性能策略：iPad Safari 上避免线程假设——chunk 重建在主线程分帧执行（每帧限量 N 个 dirty chunk），存档用 `PackedInt32Array` + 分块懒加载；渲染器选 Compatibility（Web 导出唯一可用，见 [exporting_for_web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)）。
- 学习路线（动手时）：GDScript 浏览器 App → key concepts/signals → ArrayMesh/SurfaceTool → 抄官方 `3d/voxel` demo 结构 → 触屏双轨输入 → Web 导出真机验证；Zylann 文档的块序列化 specs 留作存档设计参考。
- 待验证项（动手前 1 天可完成）：iPad Safari 上 Godot 4.7 Web 导出的触摸与内存表现（官方文档未逐一保证旧 iPad 兼容）。
