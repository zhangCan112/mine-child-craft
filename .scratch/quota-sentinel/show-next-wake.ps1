# ============================================================
# show-next-wake.ps1 — 锚点唤醒核对板 (quota-sentinel v3 配套)
# 用途: scrum-master 排下一班 automation 前核对——读 state.json, 打印 resetTime /
#       nextWakeAt / now 与「应排 automation 的 at 值」; 只读不写零副作用。
# 排班 procedure 与 automation.create 完整参数模板见同目录 RUNBOOK.md。
# 纪律: PS 5.1 兼容; .ps1 必须 UTF-8 带 BOM(无 BOM 中文串解析炸)。
# ============================================================
$ErrorActionPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch {}   # 输出走 UTF-8(agent 直读不花; 人工看先 chcp 65001)
$dir    = Split-Path -Parent $MyInvocation.MyCommand.Path
$stateF = Join-Path $dir 'state.json'
$now    = Get-Date

if (-not (Test-Path $stateF)) { Write-Host 'NO-STATE: state.json 不存在, 探针还没跑过, 等下一班再核。'; exit 1 }
$j = $null
try { $j = Get-Content $stateF -Raw | ConvertFrom-Json } catch {}
if (-not $j) { Write-Host 'BAD-STATE: state.json 解析失败, 查 probe.ps1 是否写坏账。'; exit 1 }

$rst    = [string]$j.resetTime
$wakeAt = [string]$j.nextWakeAt
$src    = [string]$j.resetTimeSource
$pct    = [string]$j.pctUsed
$last   = [string]$j.last
$code   = [string]$j.lastCode
$lchk   = [string]$j.lastCheck

Write-Host '=== quota-sentinel 唤醒锚点核对 ==='
Write-Host ("now         : {0}" -f $now.ToString('yyyy-MM-ddTHH:mm:ss'))
if ($rst) { Write-Host ("resetTime   : {0}  (来源: {1})" -f $rst, $(if ($src) { $src } else { '-' })) } else { Write-Host 'resetTime   : (空)' }
if ($wakeAt) { Write-Host ("nextWakeAt  : {0}" -f $wakeAt) } else { Write-Host 'nextWakeAt  : (空)' }
Write-Host ("探针近况    : last={0} lastCode={1} pctUsed={2}% lastCheck={3}" -f $last, $code, $(if ($pct) { $pct } else { '?' }), $lchk)

if (-not $wakeAt) {
  if ($rst) {
    Write-Host '判定        : [STALE] 页面锚点已陈旧(锚点+5min 早于当前超 60 分钟)被置空——勿手排, 等 10 分钟班刷新锚点; 恢复唤醒由探针 out→ok 翻转兜底。'
  } else {
    Write-Host '判定        : [未就绪] 页面还没读出重置时间——勿手排, 等探针下一班。'
  }
  exit 0
}

$wk = [datetime]::MinValue
$parsed = $false
try { $wk = [datetime]::ParseExact($wakeAt, 'yyyy-MM-ddTHH:mm', $null); $parsed = $true } catch {}
if (-not $parsed) { Write-Host ("判定        : [坏值] nextWakeAt 不是 yyyy-MM-ddTHH:mm 格式: {0}——查 probe.ps1 锚点段。" -f $wakeAt); exit 0 }

$diffMin = [int]([math]::Round(($wk - $now).TotalMinutes))
Write-Host ''
Write-Host '应排 automation.create (完整模板见 RUNBOOK.md §2):'
Write-Host ('  trigger.at = "{0}"   (tz Asia/Shanghai)' -f $wakeAt)
if ($diffMin -gt 0) {
  Write-Host ("判定        : [OK] 锚点有效, {0} 分钟后到期, 可排。" -f $diffMin)
} else {
  Write-Host ("判定        : [已过期] 过期 {0} 分钟——刚过期不久仍可排(到点即补发); 过久了按 STALE 处置: 勿重排, 等兜底班。" -f (-$diffMin))
}
exit 0
