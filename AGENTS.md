# my-craft-demo

Vanilla JS + Three.js r128 voxel game. Classic `<script>` shared global scope (load order = dependency order), no build step, zero runtime npm dependencies.

Run before finishing:
- `npm test`
- `npm run lint`

仓库里有两套代码，规范各管各的。两套代码的注释规范互不适用：动手前先确认自己改的是哪一套。

## Godot 版

目标：以 Godot 最佳实践为标准重建「我的世界底座」。三层框架 = Godot 引擎 → 引擎 `McEngine`（`godot/mc_engine/`，无内容机制层）+ `VanillaPack`（`godot/packs/vanilla/`，第 0 号内容包）→ 玩法内容（`godot/app/`，暂不进入）。

- **改引擎、写内容包、加公开成员前**读 [docs/mc-base/engine-api-v0.1.md](docs/mc-base/engine-api-v0.1.md)：公开 API 面的唯一权威（分层、预算、钩子 / 事件 / `rule` 表、质量门禁 T1–T10）。公开成员预算已满，新能力优先走钩子、事件、`rule` 键与内部机制。
- **查决策理由、设计取舍**读 [docs/godot-reset/decisions-log.md](docs/godot-reset/decisions-log.md)。
- **写代码**：自写代码零注释，范围 `godot/{app,mc_engine,packs,tests,tools}` + `test/mc-engine`，唯一例外是给工具看的指令行（`# gdlint…` / `// eslint-disable…`）；质量门禁 `test/mc-engine/no-comments.test.js` 对新增注释报红并给出 `文件:行号`。设计意图写进 `docs/`：模块说明在 [docs/mc-base/engine-modules.md](docs/mc-base/engine-modules.md)，门禁说明在 [docs/mc-base/quality-gates.md](docs/mc-base/quality-gates.md)。GDScript 用 Tab 缩进。
- **引擎与包的边界**：引擎零内容（不出现原版方块 id 与玩法数值），`res://packs/` 只经公开 API；数值进引擎的唯一通道是 `Mc.hooks.rule(name, default)`，值表住 `godot/packs/vanilla/rules/rules.json`。
- **结构约定由测试强制**（`test/mc-engine/module-structure.test.js`）：`public/` 脚本必有 `class_name Mc*` 且与文件名对应、`internal/` 零 `class_name`、引擎零墙钟、HUD 零帧回调。
- **改了 `chunk_mesher.gd` 或 `packs/vanilla/gen/*.gd` 的任何字节**后重生成 fixture，否则 `bridge-parity` 质量门禁报红：
  `Godot --headless --path godot res://tools/bridge_fixture.tscn -- --sections=16 --chunks=9`
- **启动游戏**：主场景是 `res://app/play.tscn`（编辑器 F5 即进游戏）；headless 探针必须走场景，`-s` 直跑 `.gd` 没有 autoload `Mc`。
- **进程纪律**：结束进程只按自己启动的 pid；PO 开着的 Godot 编辑器与游戏窗口不要动。两个 Godot 实例不同时跑 GUT——子代理先只写代码，由 lead 按序发放运行窗口。
- **文档**：LF、无 BOM、收尾换行；commit 用 `git commit -q -F <消息文件>`。

收尾前必跑，零错误才算过：

```
npm run test:fast   # 质量门禁 T1–T10 + bridge fixture 比对
npm run lint:gd     # gdlint
npm test            # 全量（含全量 GUT）
```

跑 GUT 子集：`$env:GUT_SELECT='<套件名>'; npm run test:gut; Remove-Item Env:GUT_SELECT`（套件名先在 `godot/tests/` 下确认存在）。
