# ============================================================
# 方块乐园 · 游戏服务面板 (家长用的桌面小工具)
# 功能: 实时显示服务状态 · 一键启动/停止 · 打开游戏 · 展示平板访问地址
# 零依赖: 只用 Windows PowerShell 5.1 自带的 WinForms, 不需要任何安装
#
# 用法:
#   双击桌面快捷方式(由 create-desktop-shortcut.ps1 创建), 或命令行:
#   powershell -NoProfile -ExecutionPolicy Bypass -File 本文件 [-Port 8080]
#   附带 CLI 模式(脚本自带, 供冒烟测试/脚本化使用):
#     -CheckOnly  只打印 status=running|stopped|occupied 然后退出
#     -Start      只执行启动逻辑然后退出
#     -Stop       只执行停止逻辑然后退出
#
# 编码注意: 本文件必须保存为 UTF-8 with BOM —
#   Windows PowerShell 5.1 对无 BOM 的 ps1 按 ANSI(GBK) 解析, 中文会乱码甚至语法报错
# ============================================================
param(
    [int]$Port = 8080,
    [switch]$CheckOnly,
    [switch]$Start,
    [switch]$Stop
)

# 项目根目录 (本文件在 tools/desktop/ 下, 上跳两级)
$script:Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

# ---------- 状态探测 ----------
# 返回 running=本游戏服务在跑 / occupied=端口被别的程序占用 / stopped=没有服务
# 先做 TCP 探测: 本地无监听时连接被立即拒绝(毫秒级返回), 界面不卡;
# 有监听才发 HTTP /ping 区分是不是本游戏(server.js 的 /ping 会回 ok)
function Get-ServiceStatus {
    $tcpOk = $false
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $async = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
        if ($async.AsyncWaitHandle.WaitOne(700) -and $client.Connected) { $tcpOk = $true }
    } catch {
        $tcpOk = $false
    } finally {
        $client.Close()
    }
    if (-not $tcpOk) { return 'stopped' }
    try {
        $req = [System.Net.HttpWebRequest]::Create("http://127.0.0.1:$Port/ping")
        $req.Method = 'GET'
        $req.Timeout = 1500
        $req.ReadWriteTimeout = 1500
        $resp = $req.GetResponse()
        try {
            $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
            $body = $reader.ReadToEnd()
        } finally {
            $resp.Close()
        }
        if ($body.Trim() -eq 'ok') { return 'running' }
        return 'occupied'
    } catch {
        return 'occupied'
    }
}

# ---------- 启动: 等同于在项目根目录跑 node server.js [端口] ----------
# 控制台窗口最小化挂在任务栏, 想看启动日志(平板访问地址等)可点开
function Start-GameServer {
    $nodeExe = Get-Command node.exe -ErrorAction SilentlyContinue
    if (-not $nodeExe) {
        return @{ ok = $false; msg = "没有找到 node.exe, 请先安装 Node.js, 并确认安装时勾选了加入 PATH" }
    }
    try {
        $proc = Start-Process -FilePath $nodeExe.Source -ArgumentList @('server.js', "$Port") -WorkingDirectory $script:Root -WindowStyle Minimized -PassThru
        return @{ ok = $true; msg = "服务已启动 (进程号 $($proc.Id), 日志窗口最小化在任务栏)" }
    } catch {
        return @{ ok = $false; msg = "启动失败: $($_.Exception.Message)" }
    }
}

# ---------- 停止: 只停"本项目的 node server.js", 不误伤别的程序 ----------
# 按 8080 端口找到监听进程, 校验它是 node.exe 且命令行带 server.js 才杀
function Stop-GameServer {
    $procIds = @()
    try {
        $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction Stop
        $procIds = @($conns | Select-Object -ExpandProperty OwningProcess -Unique | Where-Object { $_ -gt 0 })
    } catch {
        $procIds = @()
    }
    if ($procIds.Count -eq 0) {
        return @{ ok = $true; msg = '服务当前没有在运行' }
    }
    $stoppedAny = $false
    $foreign = $false
    foreach ($procId in $procIds) {
        $proc = Get-CimInstance Win32_Process -Filter "ProcessId = $procId" -ErrorAction SilentlyContinue
        $isOurs = ($null -ne $proc -and $proc.Name -match '^node(\.exe)?$' -and $proc.CommandLine -match 'server\.js')
        if ($isOurs) {
            Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
            $stoppedAny = $true
        } else {
            $foreign = $true
        }
    }
    if ($foreign -and -not $stoppedAny) {
        return @{ ok = $false; msg = "端口 $Port 被其他程序占用(不是本游戏), 面板不代为关闭, 请自行处理" }
    }
    return @{ ok = $true; msg = '服务已停止' }
}

# ---------- 局域网地址: 平板浏览器要访问的地址 ----------
function Get-LanUrls {
    $urls = @()
    try {
        $nicType = [System.Net.NetworkInformation.NetworkInterfaceType]
        $upState = [System.Net.NetworkInformation.OperationalStatus]::Up
        foreach ($nic in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
            if ($nic.OperationalStatus -ne $upState) { continue }
            if ($nic.NetworkInterfaceType -eq $nicType::Loopback) { continue }
            foreach ($addr in $nic.GetIPProperties().UnicastAddresses) {
                if ($addr.Address.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork) { continue }
                $ip = $addr.Address.ToString()
                if ($ip -like '169.254.*' -or $ip -like '127.*') { continue }
                $urls += "http://${ip}:${Port}"
            }
        }
    } catch {
        $urls = @()
    }
    return $urls
}

# ---------- CLI 模式: 不进界面, 供测试与脚本化调用 ----------
if ($CheckOnly) {
    Write-Output ("status=" + (Get-ServiceStatus))
    exit 0
}
if ($Start) {
    $result = Start-GameServer
    Write-Output ("start ok=$($result.ok) msg=$($result.msg)")
    exit 0
}
if ($Stop) {
    $result = Stop-GameServer
    Write-Output ("stop ok=$($result.ok) msg=$($result.msg)")
    exit 0
}

# ---------- 以下为图形界面 ----------
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$form = New-Object System.Windows.Forms.Form
$form.Text = '方块乐园 · 游戏服务'
$form.ClientSize = New-Object System.Drawing.Size(440, 320)
$form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::FixedDialog
$form.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
$form.MaximizeBox = $false
$form.BackColor = [System.Drawing.Color]::FromArgb(247, 248, 250)
$form.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 10)

# 标题
$lblTitle = New-Object System.Windows.Forms.Label
$lblTitle.Text = '方块乐园 · 游戏服务'
$lblTitle.Location = New-Object System.Drawing.Point(20, 14)
$lblTitle.Size = New-Object System.Drawing.Size(400, 32)
$lblTitle.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 15, [System.Drawing.FontStyle]::Bold)
$lblTitle.ForeColor = [System.Drawing.Color]::FromArgb(50, 50, 50)
$form.Controls.Add($lblTitle)

# 状态圆点
$lblDot = New-Object System.Windows.Forms.Label
$lblDot.Text = '●'
$lblDot.Location = New-Object System.Drawing.Point(22, 60)
$lblDot.Size = New-Object System.Drawing.Size(30, 30)
$lblDot.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 14)
$lblDot.ForeColor = [System.Drawing.Color]::Gray
$form.Controls.Add($lblDot)

# 状态文字
$lblStatus = New-Object System.Windows.Forms.Label
$lblStatus.Text = '正在检查服务状态…'
$lblStatus.Location = New-Object System.Drawing.Point(56, 64)
$lblStatus.Size = New-Object System.Drawing.Size(360, 26)
$lblStatus.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 12)
$form.Controls.Add($lblStatus)

# 访问地址区 (运行时显示本机 + 局域网地址)
$lblLan = New-Object System.Windows.Forms.Label
$lblLan.Text = ''
$lblLan.Location = New-Object System.Drawing.Point(56, 94)
$lblLan.Size = New-Object System.Drawing.Size(360, 48)
$lblLan.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 9)
$lblLan.ForeColor = [System.Drawing.Color]::FromArgb(110, 110, 110)
$form.Controls.Add($lblLan)

# 启动按钮 (绿色大按钮, 主操作)
$btnStart = New-Object System.Windows.Forms.Button
$btnStart.Text = '▶ 启动游戏服务'
$btnStart.Location = New-Object System.Drawing.Point(30, 152)
$btnStart.Size = New-Object System.Drawing.Size(180, 52)
$btnStart.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnStart.BackColor = [System.Drawing.Color]::FromArgb(46, 173, 75)
$btnStart.ForeColor = [System.Drawing.Color]::White
$btnStart.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 13, [System.Drawing.FontStyle]::Bold)
$btnStart.Cursor = [System.Windows.Forms.Cursors]::Hand
$btnStart.FlatAppearance.BorderSize = 0
$btnStart.Enabled = $false
$form.Controls.Add($btnStart)

# 打开游戏按钮 (在浏览器里打开游戏网页)
$btnOpen = New-Object System.Windows.Forms.Button
$btnOpen.Text = '打开游戏网页'
$btnOpen.Location = New-Object System.Drawing.Point(230, 152)
$btnOpen.Size = New-Object System.Drawing.Size(180, 52)
$btnOpen.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnOpen.BackColor = [System.Drawing.Color]::FromArgb(30, 136, 229)
$btnOpen.ForeColor = [System.Drawing.Color]::White
$btnOpen.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 12, [System.Drawing.FontStyle]::Bold)
$btnOpen.Cursor = [System.Windows.Forms.Cursors]::Hand
$btnOpen.FlatAppearance.BorderSize = 0
$btnOpen.Enabled = $false
$form.Controls.Add($btnOpen)

# 停止按钮 (白底红字, 次要操作)
$btnStop = New-Object System.Windows.Forms.Button
$btnStop.Text = '■ 停止服务'
$btnStop.Location = New-Object System.Drawing.Point(30, 214)
$btnStop.Size = New-Object System.Drawing.Size(180, 40)
$btnStop.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnStop.BackColor = [System.Drawing.Color]::White
$btnStop.ForeColor = [System.Drawing.Color]::FromArgb(211, 47, 47)
$btnStop.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 11)
$btnStop.Cursor = [System.Windows.Forms.Cursors]::Hand
$btnStop.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(211, 47, 47)
$btnStop.FlatAppearance.BorderSize = 1
$btnStop.Enabled = $false
$form.Controls.Add($btnStop)

# 底部小提示
$lblTip = New-Object System.Windows.Forms.Label
$lblTip.Text = "小提示: 平板打不开时, 请在 Windows 防火墙里允许 Node.js (专用网络)。端口 $Port。"
$lblTip.Location = New-Object System.Drawing.Point(30, 268)
$lblTip.Size = New-Object System.Drawing.Size(384, 44)
$lblTip.Font = New-Object System.Drawing.Font('Microsoft YaHei UI', 8.5)
$lblTip.ForeColor = [System.Drawing.Color]::FromArgb(140, 140, 140)
$form.Controls.Add($lblTip)

# ---------- 刷新界面: 按状态切圆点颜色 / 文案 / 按钮可用性 ----------
function Update-UI {
    $status = Get-ServiceStatus
    switch ($status) {
        'running' {
            $lblDot.ForeColor = [System.Drawing.Color]::FromArgb(46, 173, 75)
            $lblStatus.Text = '服务运行中, 可以开玩啦!'
            $lblStatus.ForeColor = [System.Drawing.Color]::FromArgb(30, 30, 30)
            $btnStart.Enabled = $false
            $btnOpen.Enabled = $true
            $btnStop.Enabled = $true
            $urls = Get-LanUrls
            $lines = @('平板/手机浏览器访问:')
            $lines += $urls
            if ($urls.Count -eq 0) { $lines += "本机访问: http://127.0.0.1:$Port" }
            $lblLan.Text = ($lines -join [System.Environment]::NewLine)
        }
        'stopped' {
            $lblDot.ForeColor = [System.Drawing.Color]::FromArgb(211, 47, 47)
            $lblStatus.Text = '服务未启动, 点绿色按钮即可启动'
            $lblStatus.ForeColor = [System.Drawing.Color]::FromArgb(30, 30, 30)
            $btnStart.Enabled = $true
            $btnOpen.Enabled = $false
            $btnStop.Enabled = $false
            $lblLan.Text = '启动后会在这里显示平板访问地址'
        }
        'occupied' {
            $lblDot.ForeColor = [System.Drawing.Color]::FromArgb(245, 166, 35)
            $lblStatus.Text = "端口 $Port 被其他程序占用, 启动不了"
            $lblStatus.ForeColor = [System.Drawing.Color]::FromArgb(30, 30, 30)
            $btnStart.Enabled = $false
            $btnOpen.Enabled = $false
            $btnStop.Enabled = $false
            $lblLan.Text = '请先关闭占用该端口的程序, 或联系会电脑的大人处理'
        }
    }
}

# ---------- 按钮事件 ----------
$btnStart.Add_Click({
    $btnStart.Enabled = $false
    $lblStatus.Text = '正在启动服务…'
    $lblDot.ForeColor = [System.Drawing.Color]::Gray
    $result = Start-GameServer
    if (-not $result.ok) {
        [void][System.Windows.Forms.MessageBox]::Show($form, $result.msg, '启动失败',
            [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Error)
    }
    Start-Sleep -Milliseconds 800   # 给 node 一点起服务的时间, 再刷新状态
    Update-UI
})

$btnStop.Add_Click({
    $btnStop.Enabled = $false
    $result = Stop-GameServer
    if (-not $result.ok) {
        [void][System.Windows.Forms.MessageBox]::Show($form, $result.msg, '无法停止',
            [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Warning)
    }
    Start-Sleep -Milliseconds 400
    Update-UI
})

$btnOpen.Add_Click({
    Start-Process "http://127.0.0.1:$Port"
})

# ---------- 定时刷新 (每 2 秒) + 主循环 ----------
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 2000
$timer.Add_Tick({ Update-UI })
$timer.Start()

$form.Add_Shown({ Update-UI })
[void]$form.ShowDialog()
