# ============================================================
# quota-sentinel 探针脚本 v3 — bigmodel 5 小时窗口哨兵 (scrum-master 岗流程保障件)
# 职责: 每 10 分钟两班作业——
#   (1) 探针: 对模型端点发 1-token 请求 → ok/out/auth/net → out→ok 翻转唤醒 scrum-master;
#   (2) 页面真值: 无头 Edge 读用量页(登录态在独立配置副本) → 已用 % + 重置时间 进状态账,
#       唤醒消息带上「用了多少/几点重置」; 页面读失败不阻塞探针主判。
#   (3) 锚点唤醒链: 页面读出重置时间后算 nextWakeAt(当日 resetTime+5min)写进 state,
#       scrum-master 据此排一次性 automation 唤醒班; 本脚本只算准并登记, 排班编排不归它。
# 纪律: 探针 1 token/次; 唤醒只在探针拿到 200 之后发出(先探后叫, 恢复才叫得醒);
#       副本登录态失效(页面读连续落空)在唤醒语里提示人工重登。
# 红线(前两版踩过的坑, 防回归): PS 5.1 兼容; .ps1 必须 UTF-8 带 BOM(无 BOM 中文串解析炸);
#       PS5.1 调原生程序会丢空字符串参数(参数槽不许留空); 页面解析走文件不走控制台
#       (控制台代码页会花); 浏览器工作区已落籍仓库 browser\(v3 前 %TEMP% 会被清掉登录态)。
# ============================================================
$ErrorActionPreference = 'SilentlyContinue'
$dir    = 'E:\my-craft-demo\.scratch\quota-sentinel'
$stateF = Join-Path $dir 'state.json'
$logF   = Join-Path $dir 'log.txt'
$authF  = Join-Path $env:USERPROFILE '.local\share\opencode\auth.json'
$url    = 'https://open.bigmodel.cn/api/coding/paas/v4/chat/completions'
$wakeTo = 'ses_ddabad752ffe3iTz7P3kWfmPmj'   # scrum-master 会话
$now    = Get-Date

# ---- 无头读页面参数 ----
$br        = 'E:\my-craft-demo\.scratch\quota-sentinel\browser'   # v3 落籍仓库(%TEMP% 会被清, 登录态副本丢不起)
$copy      = Join-Path $br 'edge-default-copy'
$edgeExe   = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$cdpPort   = 9225
$pageUrl   = 'https://bigmodel.cn/coding-plan/personal/usage'
$readerJs  = Join-Path $br 'read-usage.cjs'
$textF     = Join-Path $dir 'usage-text.txt'

if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }

# --- 载入状态 (首跑 prev 为空 → 只记录不唤醒) ---
$state = [ordered]@{ last = ''; outSince = $null; lastCheck = ''; lastCode = 0; resetHint = ''; inconclusiveStreak = 0; pctUsed = ''; resetTime = ''; nextWakeAt = ''; resetTimeSource = ''; pageOkStreak = 0 }
if (Test-Path $stateF) { try { $j = Get-Content $stateF -Raw | ConvertFrom-Json; if ($j) { $state.last = [string]$j.last; $state.outSince = $j.outSince; $state.lastCheck = [string]$j.lastCheck; $state.lastCode = [int]$j.lastCode; $state.resetHint = [string]$j.resetHint; $state.inconclusiveStreak = [int]$j.inconclusiveStreak; $state.pctUsed = [string]$j.pctUsed; $state.resetTime = [string]$j.resetTime; if ($null -ne $j.pageOkStreak) { $state.pageOkStreak = [int]$j.pageOkStreak }; if ($null -ne $j.nextWakeAt) { $state.nextWakeAt = [string]$j.nextWakeAt }; if ($null -ne $j.resetTimeSource) { $state.resetTimeSource = [string]$j.resetTimeSource } } } catch {} }

# --- 取 key (运行期读盘) ---
$key = $null
try { $key = (Get-Content $authF -Raw | ConvertFrom-Json).'zhipuai-coding-plan'.key } catch {}
if (-not $key) { Add-Content $logF "$($now.ToString('s')) AUTH-FAIL no-key"; exit 1 }

# ===== (1) 探针 =====
$reqF = Join-Path $dir 'req.json'; $resF = Join-Path $dir 'resp.json'; $hdrF = Join-Path $dir 'resp.hdr'
Set-Content $reqF '{"model":"glm-5.3-flash","messages":[{"role":"user","content":"1"}],"max_tokens":1}' -Encoding ascii -NoNewline
$raw = curl.exe -s -m 30 -o $resF -D $hdrF -w "%{http_code}" -X POST $url -H "Authorization: Bearer $key" -H "Content-Type: application/json" -d "@$reqF" 2>$null
$code = 0; try { $code = [int]([string]$raw).Trim() } catch {}
$body = ''
if (Test-Path $resF) { $body = Get-Content $resF -Raw }

$cls = 'unknown'
if ($code -ge 200 -and $code -lt 300) { $cls = 'ok' }
elseif ($code -eq 401 -or $code -eq 403) { $cls = 'auth' }
elseif ($code -eq 429) { $cls = 'out' }
elseif ($code -eq 0) { $cls = 'net' }

$hint = ''
if ($cls -eq 'out') {
  if ($body -match '(reset[_-]?[a-z]*|retry[_-]?after|刷新|重置|恢复)"?\s*[:=]\s*"?[^,}",]{1,60}') { $hint = $Matches[0] }
  if (Test-Path $hdrF) { $m = Select-String -Path $hdrF -Pattern 'retry-after:\s*(\S+)'; if ($m -and $m.Matches.Count -gt 0) { $hint = ($hint + ' retry-after:' + $m.Matches[0].Groups[1].Value).Trim() } }
}

$state.lastCheck = $now.ToString('s'); $state.lastCode = $code

# ===== (2) 页面真值 (失败不阻塞主判) =====
function Read-UsagePage {
  # 收残留实例(只动挂在副本配置上的) → 无头启动 → 等 CDP → 读页 → 收浏览器
  $mine = Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*edge-default-copy*' }
  if ($mine) { $mine | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; Start-Sleep -Seconds 2 }
  $p = Start-Process -FilePath $edgeExe -ArgumentList @('--headless=new', "--remote-debugging-port=$cdpPort", "--user-data-dir=$copy", '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--window-size=1280,900', 'about:blank') -PassThru
  $up = $false
  foreach ($i in 1..20) { Start-Sleep -Milliseconds 700; try { $l = Invoke-RestMethod "http://127.0.0.1:$cdpPort/json/list" -TimeoutSec 2; if ($l.Count -ge 1) { $up = $true; break } } catch {} }
  if (-not $up) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue; return $false }
  node $readerJs $cdpPort $pageUrl 6000 $textF | Out-Null
  $rc = $LASTEXITCODE
  Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*edge-default-copy*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  return ($rc -eq 0)
}
$pageOk = $false
$pct = ''; $rst = ''
if ((Test-Path $copy) -and (Test-Path $readerJs)) {
  $pageOk = Read-UsagePage
  if ($pageOk -and (Test-Path $textF)) {
    $ptxt = Get-Content $textF -Raw -Encoding UTF8
    if ($ptxt -match '5小时额度\s*(\d{1,3})\s*%\s*已使用\s*重置时间[：:]\s*(\d{1,2}:[0-9]{2})') { $pct = $Matches[1]; $rst = $Matches[2] }
    elseif ($ptxt -match '5小时额度\s*(\d{1,3})\s*%') { $pct = $Matches[1] }
    elseif ($ptxt -match '登录|注册|拼图|安全验证') { $pageOk = $false }  # 登录墙 = 会话失效
  }
}
$prevRst = [string]$state.resetTime; $prevWakeAt = [string]$state.nextWakeAt   # 页面覆盖前留档, 供锚点幂等判据
if ($pageOk -and $pct -ne '') { $state.pctUsed = $pct; $state.resetTime = $rst; $state.pageOkStreak = 0 }
elseif (-not $pageOk) { $state.pageOkStreak = [int]$state.pageOkStreak + 1 }

# --- 锚点唤醒链 (v3): 页面重置时间 → 下一班唤醒时刻, 只算准只登记, 排班编排归 scrum-master ---
# 幂等: resetTime 与上次相同且 nextWakeAt 已有值 → 不重写; 陈旧: resetTime+5min 早于当前
# 时间超 60 分钟 → 置空并记 STALE-RESET(页面数据过期/错过窗口)。只排当日锚点, 跨日重置
# 由探针 out→ok 翻转唤醒兜底; 排班参数模板见同目录 RUNBOOK.md。
if ($pageOk -and $rst -ne '') {
  if ($rst -eq $prevRst -and $prevWakeAt -ne '') {
    # 同锚点且班次已在册, 幂等跳过
  }
  else {
    try {
      $pp = $rst.Trim().Split(':')
      $wakeAt = $now.Date.AddHours([int]$pp[0]).AddMinutes([int]$pp[1]).AddMinutes(5)
      if (($now - $wakeAt).TotalMinutes -gt 60) {
        $state.nextWakeAt = ''
        Add-Content $logF "$($now.ToString('s')) STALE-RESET resetTime=$rst computed=$($wakeAt.ToString('s')) now=$($now.ToString('s'))"
      } else {
        $state.nextWakeAt = $wakeAt.ToString('yyyy-MM-ddTHH:mm')
      }
      $state.resetTimeSource = 'page'
    } catch {
      Add-Content $logF "$($now.ToString('s')) ANCHOR-PARSE-FAIL resetTime=$rst"
    }
  }
}

if ($cls -eq 'unknown' -or $cls -eq 'net') {
  $state.inconclusiveStreak = [int]$state.inconclusiveStreak + 1
  Add-Content $logF "$($now.ToString('s')) INCONCLUSIVE code=$code streak=$($state.inconclusiveStreak) page=$pageOk pct=$pct rst=$rst"
  Set-Content $stateF ($state | ConvertTo-Json -Compress) -Encoding utf8
  exit 0
}
$state.inconclusiveStreak = 0
$state.resetHint = $hint

$prev = [string]$state.last
$state.last = $cls
if ($cls -eq 'out' -and $prev -ne 'out') { $state.outSince = $now.ToString('s') }
if ($cls -ne 'out') { $state.outSince = $null }

Add-Content $logF "$($now.ToString('s')) $cls code=$code hint=$hint page=$pageOk pct=$pct rst=$rst"

# --- 日志轮转 (上限 200KB, 留尾 400 行) ---
if ((Test-Path $logF) -and ((Get-Item $logF).Length -gt 200KB)) {
  $tail = Get-Content $logF -Tail 400; Set-Content $logF $tail -Encoding utf8
}

# --- 唤醒判定: out→ok 翻转 / auth 首次故障 ---
$wake = $false; $msg = ''
if ($cls -eq 'ok' -and $prev -eq 'out') {
  $wake = $true
  $extra = @()
  if ($pct -ne '') { $extra += "中断前页面已用约 $pct%" }
  if ($rst -ne '') { $extra += "页面登记的重置时间 $rst" }
  if ($hint -ne '') { $extra += "429 线索: $hint" }
  $msg = "【流量哨兵】5 小时窗口已恢复(探针 HTTP 200, 中断始于 $($state.outSince)$(if ($extra.Count -gt 0) { '; ' + ($extra -join '; ') }))。请: 1) 叫醒全队继续干活(设计线/工程线在岗会话逐一投递) 2) 核对哨兵自动化仍在岗(nextDueAt 前瞻) 3) 给 PO 报一句恢复。"
}
if ($cls -eq 'auth' -and $prev -ne 'auth') {
  $wake = $true
  $msg = "【流量哨兵】探针 401/403: API key 失效或被改, 哨兵探不了流量了, 请人工检查 auth.json 后知会我。"
}
if ($wake -and ([int]$state.pageOkStreak -ge 6)) {
  $msg += " 另: 用量页已连续 $($state.pageOkStreak) 班读不到(可能登录态过期)——有空重跑一次登录窗: edge --user-data-dir=$copy 打开 $pageUrl 登录即可。"
}

Set-Content $stateF ($state | ConvertTo-Json -Compress) -Encoding utf8

if ($wake) {
  & opencode run --session $wakeTo $msg 2>&1 | Out-Null
  Add-Content $logF "$($now.ToString('s')) WAKE-SENT exit=$LASTEXITCODE to=$wakeTo"
}
