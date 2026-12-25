$p = 'godot/mc_engine/internal/light_engine.gd'
$t = [System.IO.File]::ReadAllText($p)
"before=" + ([regex]::Matches($t, 'world\._column_at\(')).Count
$t = $t.Replace(@'
static func _op_of(world, opcaches: Dictionary, p: Vector3i) -> int:
	if not WorldTopology.in_world(p.y):
		return -1
	var c := Vector2i(p.x >> 4, p.z >> 4)
	var col = world._column_at(c)
'@, @'
static func _op_of(world, opcaches: Dictionary, p: Vector3i) -> int:
	if not WorldTopology.in_world(p.y):
		return -1
	var c := Vector2i(p.x >> 4, p.z >> 4)
	var col = _col_of(world, c)
'@)
$t = $t.Replace(@'
	var center = world._column_at(c)
'@, "`tvar center = _col_of(world, c)`n")
$t = $t.Replace(@'
			var col = world._column_at(nc)
'@, "`t`t`tvar col = _col_of(world, nc)`n")
$t = $t.Replace("`t`t`t`t`tvar ncol = world._column_at(wc)", "`t`t`t`t`tvar ncol = _col_of(world, wc)")
$t = $t.Replace(@'
	var c := Vector2i(p.x >> 4, p.z >> 4)
	var col = world._column_at(c)
	if col == null:
		return -1
	var sy := WorldTopology.section_of(p.y)
	var key := Vector3i(c.x, c.y, sy)
	if not skycaches.has(key):
'@, @'
	var c := Vector2i(p.x >> 4, p.z >> 4)
	var col = _col_of(world, c)
	if col == null:
		return -1
	var sy := WorldTopology.section_of(p.y)
	var key := Vector3i(c.x, c.y, sy)
	if not skycaches.has(key):
'@)
$t = $t.Replace(@'
# 光照查询缝：列缺失 / 区段未建 / 越界 y → null（调用方按空气 op 0 处理）
'@, @'
# 列查询缝（T8 param_seams 登记处：world._column_at 本文件只此一处，其余经本函数）
static func _col_of(world, c: Vector2i) -> Variant:
	return world._column_at(c)


# 光照查询缝：列缺失 / 区段未建 / 越界 y → null（调用方按空气 op 0 处理）
'@)
[System.IO.File]::WriteAllText($p, $t, (New-Object System.Text.UTF8Encoding $false))
"after=" + ([regex]::Matches($t, 'world\._column_at\(')).Count
Select-String -Path $p -Pattern '_col_of\(' | ForEach-Object { "$($_.LineNumber): $($_.Line)" }
