# ==== McEngine W0-07 Web 导出冒烟脚本 ====
# 用途: headless 导出单线程 Web(Compatibility)构建并写冒烟记录
# 边界: 只做导出与产物检查, 不做浏览器验证(实机人工)
# 依赖: Godot 4.7.2 + Web 导出模板; godot/export_presets.cfg
# 退出码: 0=成功; 2=Godot 可执行缺失; 3=产物缺失/0字节; 4=日志含 ERROR 行; 5=--import 失败; 6=--export-release 失败
# 变更: 见 docs/mc-base/tickets/W0-07-web-export-smoke.md
$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path (Split-Path $PSScriptRoot)
$godot = $env:GODOT_BIN
if (-not $godot) { $godot = 'E:\godot\4.7.2-stable\Godot_v4.7.2-stable_win64_console.exe' }
if (-not (Test-Path $godot)) {
    [Console]::Error.WriteLine("错误: Godot 可执行文件不存在: $godot (可用环境变量 GODOT_BIN 覆盖)")
    exit 2
}

$out = Join-Path $repoRoot 'godot\export\web'
New-Item -ItemType Directory -Force -Path $out | Out-Null
Get-ChildItem -Path $out -Filter 'index.*' -ErrorAction SilentlyContinue | Remove-Item -Force

$proj = Join-Path $repoRoot 'godot'
$outPath = ($out -replace '\\', '/') + '/index.html'

Write-Host "== 步骤 1/2: --import 重建类缓存 =="
& $godot --headless --path $proj --import 2>&1 | Tee-Object -Variable importLog
$importExit = $LASTEXITCODE
Write-Host "--import exit=$importExit"
# S6: 两步退出码都断言（只记录会让坏导出装绿）
if ($importExit -ne 0) {
    [Console]::Error.WriteLine("错误: --import 退出码 $importExit（非 0）")
    exit 5
}

Write-Host "== 步骤 2/2: --export-release Web =="
& $godot --headless --path $proj --export-release Web $outPath 2>&1 | Tee-Object -Variable exportLog
$exportExit = $LASTEXITCODE
Write-Host "--export-release exit=$exportExit"
if ($exportExit -ne 0) {
    [Console]::Error.WriteLine("错误: --export-release 退出码 $exportExit（非 0）")
    exit 6
}

# ERROR 行检查(WARNING 允许): 大小写敏感 + 行首锚定, 防 warning 里小写 error 假红
$errLines = @($importLog + $exportLog) | Select-String -Pattern '^\s*(SCRIPT )?ERROR:' -CaseSensitive
if ($errLines.Count -gt 0) {
    $errLines | ForEach-Object { Write-Host $_.Line }
    [Console]::Error.WriteLine("错误: 导出日志含 $($errLines.Count) 条 ERROR 行")
    exit 4
}

# 产物检查
$names = 'index.html', 'index.js', 'index.wasm', 'index.pck'
$sizes = @{}
foreach ($n in $names) {
    $p = Join-Path $out $n
    if (-not (Test-Path $p) -or (Get-Item $p).Length -le 0) {
        [Console]::Error.WriteLine("错误: 产物缺失或为 0 字节: $n")
        exit 3
    }
    $sizes[$n] = (Get-Item $p).Length
}

# ERROR 检查交给导出输出本身; 此处检查 pck 是否含 tests/
$pckPath = Join-Path $out 'index.pck'
$pckHasTests = Select-String -Path $pckPath -Pattern 'res://tests/' -Quiet
$warnLines = @(@($importLog) + @($exportLog) | Select-String -Pattern 'WARNING')

$mb = { param($b) [math]::Round($b / 1MB, 2) }

$report = @"
# W0-07 Web 导出冒烟记录

- 日期: $(Get-Date -Format 'yyyy-MM-dd HH:mm')
- Godot: $godot
- --import 退出码: $importExit
- --export-release 退出码: $exportExit
- 产物体积:
  - index.html: $($sizes['index.html']) 字节 ($(& $mb $sizes['index.html']) MB)
  - index.js: $($sizes['index.js']) 字节 ($(& $mb $sizes['index.js']) MB)
  - index.wasm: $($sizes['index.wasm']) 字节 ($(& $mb $sizes['index.wasm']) MB)
  - index.pck: $($sizes['index.pck']) 字节 ($(& $mb $sizes['index.pck']) MB)
- pck 含 res://tests/: $pckHasTests (期望 False)
- WARNING 条数: $($warnLines.Count)
- 浏览器手开清单(实机人工):
  - [ ] node server.js 起服务
  - [ ] Chrome 打开 http://localhost:8080/godot/export/web/index.html
  - [ ] 看到黑底启动画面
  - [ ] DevTools Console 零 ERROR
  - [ ] 截图存 .scratch/mc-engine/web-smoke.png
"@

$reportPath = Join-Path $repoRoot '.scratch\mc-engine\web-smoke.md'
New-Item -ItemType Directory -Force -Path (Split-Path $reportPath) | Out-Null
[IO.File]::WriteAllText($reportPath, $report, [Text.UTF8Encoding]::new($false))

$wasmMb = [math]::Round($sizes['index.wasm'] / 1MB, 2)
$pckMb = [math]::Round($sizes['index.pck'] / 1MB, 2)
Write-Host ('{"ok":true,"wasm_mb":' + $wasmMb + ',"pck_mb":' + $pckMb + ',"exit":0}')
exit 0
