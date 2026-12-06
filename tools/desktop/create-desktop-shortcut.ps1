# ============================================================
# 在桌面创建「方块乐园 · 游戏服务」快捷方式 (双击 install-desktop-shortcut.bat 触发)
# 快捷方式直接指向 powershell.exe + 面板脚本, 不依赖 bat 中转
# 图标用系统 shell32.dll 第 80 号 (彩色积木方块, 契合方块乐园主题)
# 编码注意: 必须保存为 UTF-8 with BOM (同 game-service-panel.ps1 的理由)
# ============================================================
$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$panel = Join-Path $root 'tools\desktop\game-service-panel.ps1'
if (-not (Test-Path $panel)) {
    Write-Host "找不到面板脚本: $panel"
    exit 1
}

$desktop = [Environment]::GetFolderPath('Desktop')
$lnkPath = Join-Path $desktop '方块乐园 · 游戏服务.lnk'

$shell = New-Object -ComObject WScript.Shell
$lnk = $shell.CreateShortcut($lnkPath)
$lnk.TargetPath = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
$lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$panel`""
$lnk.WorkingDirectory = Join-Path $root 'tools\desktop'
$lnk.IconLocation = "$env:SystemRoot\System32\shell32.dll,80"
$lnk.Description = '方块乐园游戏服务面板: 查看状态 / 一键启动 / 停止'
$lnk.Save()

Write-Host ''
Write-Host '已在桌面创建快捷方式:' $lnkPath
Write-Host '双击它即可打开游戏服务面板。'
