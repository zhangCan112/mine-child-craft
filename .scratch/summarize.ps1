$lines = Get-Content 'C:\Users\user\.local\share\opencode\worktree\1631a8\forest-t13\.scratch\full-run3.txt' -Encoding UTF8
$out = New-Object System.Collections.Generic.List[string]
$t = ''
foreach ($l in $lines) {
  if ($l -match '^test at ') { $t = $l }
  elseif ($l -match 'AssertionError|ReferenceError|Error \[') {
    $m = $l.Trim()
    if ($m.Length -gt 110) { $m = $m.Substring(0, 110) }
    $out.Add($t + '  ||  ' + $m)
  }
}
$out | Select-Object -First 20
