## facts_furnace_gui.gd — tools
## 职责：票 W5-03 提示：实测 furnace.png（256×256 图集）中 x ∈ [176, 256] 的非透明连通块包围盒
##   → 火焰（lit_progress）/ 箭头（burn_progress）两块 UV，供 java_desktop/furnace.tscn 的
##   AtlasTexture 区域使用。headless 可跑：
##   godot --headless --path godot -s res://tools/facts_furnace_gui.gd
## 依赖: Image.load_from_file（headless 可用）；零场景
extends SceneTree


func _init() -> void:
	var img := Image.load_from_file(
		"E:/my-craft-demo-godot-reset/godot/packs/vanilla/textures/gui/container/furnace.png")
	if img == null:
		push_error("furnace.png 加载失败")
		quit(1)
		return
	var w := img.get_width()
	var h := img.get_height()
	print("size=%dx%d" % [w, h])
	# 连通块（4 邻）标号；只扫 x ∈ [176, 256)
	var seen := {}
	for y in h:
		for x in range(176, w):
			if img.get_pixel(x, y).a > 0.01 and not seen.has(Vector2i(x, y)):
				var x0 := x
				var y0 := y
				var x1 := x
				var y1 := y
				var stack: Array[Vector2i] = [Vector2i(x, y)]
				seen[Vector2i(x, y)] = true
				while not stack.is_empty():
					var p: Vector2i = stack.pop_back()
					x0 = mini(x0, p.x)
					y0 = mini(y0, p.y)
					x1 = maxi(x1, p.x)
					y1 = maxi(y1, p.y)
					for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
						var q: Vector2i = p + d
						if q.x < 176 or q.x >= w or q.y < 0 or q.y >= h:
							continue
						if seen.has(q) or img.get_pixel(q.x, q.y).a <= 0.01:
							continue
						seen[q] = true
						stack.append(q)
				print("block: pos=(%d, %d) size=(%d, %d)" % [x0, y0, x1 - x0 + 1, y1 - y0 + 1])
	quit(0)
