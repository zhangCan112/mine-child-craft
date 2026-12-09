## collision_builder.gd — internal
## 职责: 区段碰撞盒构建（票 R2-12 乙）——16³ 实心位图 → 贪心合并的长方体列表（纯函数：不读 Mc 门面、不碰节点）；取代每区段一个三角网格：Godot 自带物理对「胶囊 / 射线 对 三角网格」的窄相逐面扫描（实测每区段约 1200–2900 面，一次 move_and_slide 约 75 µs），盒子是凸体，窄相按盒数走
## interface: static solid_bitmap(ids, pal_solid) · static merge(solid)（内部，无 class_name）
## 依赖: 无（入参全是字节数组；实心判据由调用方按网格 solid 流同口径备好 pal_solid）
## 可测性: headless GUT tests/unit/test_collision_builder.gd（体积和 / 两两不重叠 / 逐格覆盖 / 全空 / 位图）
## 禁止事项: 不改位图；盒坐标一律整数格（局部，y 自区段底向上）；不设盒数上限（分布先看数据，由票面决定是否回落）
extends RefCounted

const EDGE: int = 16
const CELLS: int = EDGE * EDGE * EDGE  # 4096 = 16³（结构常量）

# vox 下标 = x + 16·z + 256·y（与 chunk_mesher.scan 同序）


# 调色板索引表 + 实心调色板（pal_solid[id] = 1 实心，口径同 streamer._pal_table("solid")）→ 实心位图
static func solid_bitmap(ids: PackedByteArray, pal_solid: PackedByteArray) -> PackedByteArray:
	var out := PackedByteArray()
	out.resize(ids.size())
	for i in range(ids.size()):
		var id := ids[i]
		if id < pal_solid.size():
			out[i] = 1 if pal_solid[id] != 0 else 0
	return out


# 贪心合并：按 y → z → x 扫描，未标记的实心格先沿 x 扩到头，再整排沿 z 扩，再整层沿 y 扩。
# 返回每盒 6 个整数（x, y, z, sx, sy, sz；最小角 + 边长，单位格）。平地层 = 一层一盒；全空 → 空表
static func merge(solid: PackedByteArray) -> PackedInt32Array:
	var used := PackedByteArray()
	used.resize(solid.size())
	var n: int = EDGE
	if solid.size() != CELLS:
		# 非标准边长（单测用小立方体）：按体积开立方还原边长，不是立方体 → 空表
		var r := 0
		while (r + 1) * (r + 1) * (r + 1) <= solid.size():
			r += 1
		if r < 1 or r * r * r != solid.size():
			return PackedInt32Array()
		n = r
	return _run_merge(solid, used, n)


static func _run_merge(solid: PackedByteArray, used: PackedByteArray, n: int) -> PackedInt32Array:
	var out := PackedInt32Array()
	var nn: int = n * n
	for y in range(n):
		for z in range(n):
			var row: int = nn * y + n * z
			for x in range(n):
				var i: int = row + x
				if used[i] != 0 or solid[i] == 0:
					continue
				var sx: int = 1
				while x + sx < n and solid[i + sx] != 0 and used[i + sx] == 0:
					sx += 1
				var sz: int = 1
				while z + sz < n and _row_free(solid, used, i + sz * n, sx):
					sz += 1
				var sy: int = 1
				while y + sy < n and _slab_free(solid, used, i + sy * nn, sx, sz, n):
					sy += 1
				for yy in range(sy):
					for zz in range(sz):
						var base: int = i + yy * nn + zz * n
						for xx in range(sx):
							used[base + xx] = 1
				out.append(x)
				out.append(y)
				out.append(z)
				out.append(sx)
				out.append(sy)
				out.append(sz)
	return out


# 自 row 起长 sx 的一排全为「实心且未用」
static func _row_free(solid: PackedByteArray, used: PackedByteArray, row: int, sx: int) -> bool:
	for xx in range(sx):
		var i: int = row + xx
		if solid[i] == 0 or used[i] != 0:
			return false
	return true


# 自 base 层起的 sz 排（每排 sx）全为「实心且未用」
static func _slab_free(solid: PackedByteArray, used: PackedByteArray, base: int, sx: int, sz: int, n: int) -> bool:
	for zz in range(sz):
		if not _row_free(solid, used, base + zz * n, sx):
			return false
	return true


# 盒数（每盒 6 整数）
static func shape_count(boxes: PackedInt32Array) -> int:
	return boxes.size() / 6
