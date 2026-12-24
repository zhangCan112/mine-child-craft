---
name: ios-ipa
description: 用 GitHub Actions 把 godot/ 里的 Godot 4.7.2 项目打成 iOS IPA，并用 godot-ai MCP 做上传前预检。用户要求打 iOS 包、导出 ipa、构建 iOS 版本或准备 TestFlight 上传时使用。
---

# iOS IPA 打包

把 `godot/` 项目变成可下载的 `.ipa`。未签名包由 GitHub Actions 的 `macos-26-intel` runner 构建；签名与上传需要 Apple Developer Program 账号，见「签名与上传」。

## 流程

1. 本地预检（godot-ai MCP 与门禁）
2. 触发 `.github/workflows/ios-ipa.yml`
3. 下载并核对 `.ipa` artifact

## 1. 本地预检

- 跑 `npm run test:fast`，必须全绿。
- 若 godot-ai MCP 有活跃会话：先 `session_manage(op="list")`；有会话时用 `editor_state` 确认 Godot 版本是 4.7.2、项目是 `McEngine`、没有在运行游戏。可选的运行冒烟：`project_run(mode="main")`，用 `logs_read(source="game")` 确认没有脚本错误，再 `project_manage(op="stop")`。没有会话就跳过，不要为此启动或关闭编辑器。
- 读 `godot/export_presets.cfg` 的 `[preset.1]`（`name="iOS"`）：`application/export_project_only=true`；`application/app_store_team_id` 与 `application/bundle_identifier` 非空。未签名阶段允许占位值 `ABCDE12345` / `com.example.minechildcraft`；正式签名前必须换成真实 Team ID 与已注册的 Bundle ID。
- `godot/project.godot` 的 `[rendering]` 必须保留 `textures/vram_compression/import_etc2_astc=true`，缺了 iOS 导出会以空错误失败。

godot-ai 插件的导出插件会在导出时自动从 pck 剥掉 `_mcp_game_helper` autoload，不需要改 `project.godot`。

## 2. 触发构建

工作流有两种触发方式：

- 目标分支已包含工作流并推到 origin：`gh workflow run ios-ipa.yml --ref <branch> -f configuration=release`。工作流没进默认分支且一次都没跑过时这条不可用，改用下一条。
- 给指定提交出包，或工作流还没进默认分支：打 tag 再推：

  ```
  git tag ios-build/<label>
  git push origin ios-build/<label>
  ```

  tag 指向的提交必须包含 `.github/workflows/ios-ipa.yml` 与 `godot/export_presets.cfg` 的 iOS 预设。

`configuration` 取 `release`（默认）或 `debug`；tag 触发时固定为 `release`。

找到本次 run 并等它结束：

```
gh run list --workflow ios-ipa.yml --limit 5
gh run watch <run-id> --exit-status
gh run view <run-id> --log-failed
```

工作流在 macOS runner 上依次执行：下载并缓存 Godot 4.7.2 与导出模板，`godot --headless --import`，`--export-release "iOS"` 生成 Xcode 工程，`xcodebuild archive CODE_SIGNING_ALLOWED=NO`，把 `Payload/` 打成未签名 IPA，用 PlistBuddy 与 lipo 核对 bundle id、版本号、`arm64`，最后上传 artifact `ios-ipa-<configuration>-unsigned`。首次缓存未命中要多花几分钟下载约 1.4 GB。

runner 固定用 `macos-26-intel`，不要换成 `macos-latest` 或 `macos-15-intel`：`macos-latest` 是 arm64，免费额度下常排队 15 分钟后被取消；`macos-15-intel` 默认 Xcode 16.4，链接 Godot 4.7.2 的 iOS 模板会缺 SDK 符号。

## 3. 取包与验收

```
gh run download <run-id> -n ios-ipa-release-unsigned -D godot/export/ios
```

得到 `godot/export/ios/MineChildCraft-unsigned.ipa`（`godot/export/` 已 gitignore，不要提交产物）。`gh run download` 在本机网络可能长时间无进度；此时在 run 页面下载 artifact，或用 `gh api repos/zhangCan112/mine-child-craft/actions/runs/<run-id>/artifacts` 找到 artifact id，解压 zip 后把 `.ipa` 放到同一路径。核对两项：

- run 的 Verify IPA 步骤打印了 bundle id、版本号与 `arm64`，job 为绿色。
- `unzip -l godot/export/ios/MineChildCraft-unsigned.ipa`（没有 unzip 就 `tar -tf`）含 `Payload/MineChildCraft.app/`，其中有 `Info.plist`、`MineChildCraft.pck` 与可执行文件 `MineChildCraft`。

未签名 IPA 不能直接装到 iPhone。只做临时试玩时，用 Sideloadly 或 AltStore 配合免费 Apple ID 侧载，有效期 7 天。

## 签名与上传（等 Apple Developer 账号）

当前工作流只出未签名包，不签名、不上传。需要正式安装、TestFlight 或 App Store 时，先停下来向用户索取，不要自己猜，也不要写进仓库：

- Apple Developer Program 的 Team ID（10 位）与已注册的 Bundle ID
- App Store Connect API 密钥（`.p8`、Key ID、Issuer ID）
- App Store Connect 里已创建的 App 记录
- 主屏显示名与隐私文案：当前显示名来自 `godot/project.godot` 的 `application/config/name`（`McEngine`），iOS 预设的 `privacy/camera_usage_description` 等三项为空；上架前改成实际值

拿到后：更新 `[preset.1.options]` 的 `application/app_store_team_id` 与 `application/bundle_identifier`；把证书、描述文件、API 密钥放进 GitHub Secrets，永不提交到仓库；扩展 `ios-ipa.yml`，增加签名归档（App Store 描述文件）、`xcodebuild -exportArchive` 导出可上传的 `.ipa`、以及 TestFlight 上传，并用新的真实 run 验证。
