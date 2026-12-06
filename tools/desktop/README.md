# tools/desktop — 桌面服务面板（家长用）

给游戏服务 `node server.js` 配的 Windows 桌面小工具：打开显示服务状态，
没启动就点「▶ 启动游戏服务」一键启动（等同在项目根目录跑 `node server.js`）。
零依赖，只用系统自带 PowerShell + WinForms，游戏运行时不需要 node_modules。

## 文件

| 文件 | 作用 |
| --- | --- |
| `game-service-panel.ps1` | 面板本体（WinForms 窗口）：状态灯 + 启动/停止/打开游戏按钮 + 平板访问地址 |
| `create-desktop-shortcut.ps1` | 在桌面创建快捷方式（图标 = shell32.dll 第 80 号彩色积木） |
| `install-desktop-shortcut.bat` | 双击一次，触发上面的创建脚本（内容刻意纯 ASCII，原因见文件内注释） |

## 使用

1. 双击 `install-desktop-shortcut.bat`（只需一次），桌面出现「方块乐园 · 游戏服务」。
2. 以后双击桌面图标 → 看状态灯：
   - 绿色 ● 服务运行中，可以开玩啦（面板显示平板访问地址）
   - 红色 ● 服务未启动 → 点绿色大按钮启动
   - 橙色 ● 端口被其他程序占用 → 面板不会误启动也不会代关别人程序

## 面板的探测/停止逻辑（安全设计）

- 状态探测先 TCP 连 127.0.0.1:8080（本地无监听时毫秒级拒绝，界面不卡），
  有监听再请求 server.js 的 `/ping`（回 `ok` 才认定是本游戏），所以能区分
  「游戏服务在跑 / 端口被别的程序占 / 没服务」三种状态。
- 「停止服务」按端口找到监听进程后，校验进程是 node.exe 且命令行含
  `server.js` 才终止——不会误伤恰好占用 8080 的其他程序。
- 启动的 node 控制台最小化挂在任务栏，想看启动日志（平板地址/防火墙提示）可点开。

## CLI 模式（冒烟测试/脚本化）

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools\desktop\game-service-panel.ps1 -Port 18080 -CheckOnly
# 输出 status=running|stopped|occupied
powershell -NoProfile -ExecutionPolicy Bypass -File tools\desktop\game-service-panel.ps1 -Start
powershell -NoProfile -ExecutionPolicy Bypass -File tools\desktop\game-service-panel.ps1 -Stop
```

## 维护注意

- 两个 `.ps1` **必须保持 UTF-8 with BOM**：Windows PowerShell 5.1 对无 BOM
  的脚本按 ANSI(GBK) 解析，中文会乱码甚至语法报错。仓库其余文本统一无 BOM
  是 `js/css/test/docs` 的守门范围，`tools/` 不在其中，此处属于刻意例外。
- `.bat` 保持纯 ASCII（cmd 按 OEM 代码页解析 bat，中文会乱码）。
- 改端口：面板和快捷方式默认 8080，与 server.js 一致；面板支持 `-Port` 传参。
