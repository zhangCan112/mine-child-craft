# make-compare.ps1 — 前后对比拼图: 同机位 before/after 左右并排 640x360 + 标签条; 另出一张总览接触表
# 用法: powershell -File make-compare.ps1 -Before <dir> -After <dir> -Out <dir> [-LabelBefore "BEFORE 0240d08"] [-LabelAfter "AFTER xxx"]
param(
  [Parameter(Mandatory=$true)][string]$Before,
  [Parameter(Mandatory=$true)][string]$After,
  [Parameter(Mandatory=$true)][string]$Out,
  [string]$LabelBefore = 'BEFORE',
  [string]$LabelAfter = 'AFTER'
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force -Path $Out | Out-Null
$W = 640; $H = 360; $BAR = 28
$font = New-Object System.Drawing.Font('Consolas', 13, [System.Drawing.FontStyle]::Bold)
$brush = [System.Drawing.Brushes]::White
$names = Get-ChildItem -Path $After -Filter '*.png' -File | Where-Object { Test-Path (Join-Path $Before $_.Name) } | Sort-Object Name
$fontSmall = New-Object System.Drawing.Font('Consolas', 9)
foreach ($f in $names) {
  $bmp = New-Object System.Drawing.Bitmap ($W*2), ($H + $BAR)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.Clear([System.Drawing.Color]::FromArgb(30,30,30))
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $b = [System.Drawing.Image]::FromFile((Join-Path $Before $f.Name))
  $a = [System.Drawing.Image]::FromFile($f.FullName)
  $g.DrawImage($b, (New-Object System.Drawing.Rectangle 0,($BAR),$W,$H))
  $g.DrawImage($a, (New-Object System.Drawing.Rectangle $W,($BAR),$W,$H))
  $g.DrawString("$LabelBefore  |  $($f.BaseName)", $font, $brush, 8, 4)
  $g.DrawString($LabelAfter, $font, $brush, ($W+8), 4)
  $g.DrawString('<< BEFORE', $fontSmall, $brush, 8, ($BAR+6))
  $g.DrawString('AFTER >>', $fontSmall, $brush, ($W*2-70), ($BAR+6))
  $bmp.Save((Join-Path $Out ($f.BaseName + '-compare.png')), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose(); $b.Dispose(); $a.Dispose()
}
# 接触表: 每行 2 张对比图(缩到 960x291), 最多 22 张
$tiles = @(Get-ChildItem -Path $Out -Filter '*-compare.png' -File | Sort-Object Name)
if ($tiles.Count -gt 0) {
  $tw = 960; $th = [int](($H + $BAR) * $tw / ($W*2)); $cols = 2; $rows = [Math]::Ceiling($tiles.Count / $cols)
  $sheet = New-Object System.Drawing.Bitmap ($tw*$cols), ($th*$rows)
  $gs = [System.Drawing.Graphics]::FromImage($sheet); $gs.Clear([System.Drawing.Color]::Black)
  $gs.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  for ($i = 0; $i -lt $tiles.Count; $i++) {
    $img = [System.Drawing.Image]::FromFile($tiles[$i].FullName)
    $x = ($i % $cols) * $tw; $y = [Math]::Floor($i / $cols) * $th
    $gs.DrawImage($img, (New-Object System.Drawing.Rectangle $x,$y,$tw,$th))
    $img.Dispose()
  }
  $sheet.Save((Join-Path $Out 'contact-sheet.png'), [System.Drawing.Imaging.ImageFormat]::Png)
  $gs.Dispose(); $sheet.Dispose()
}
Write-Output ("compare tiles: {0}; sheet: {1}" -f $tiles.Count, (Test-Path (Join-Path $Out 'contact-sheet.png')))
