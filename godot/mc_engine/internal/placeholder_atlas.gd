## placeholder_atlas.gd — internal
## 职责：程序化占位图集 —— 256×256、16×16 格，每格按格号纯色，供 W1-01 材质联调；
##       真实贴图由后续票接入（本票不接真实贴图）。
## interface: static make() -> ImageTexture
## 依赖：无（仅 Godot 原生 Image / ImageTexture / Color / Rect2i）。
## 可测性：纯函数；GUT 冒烟断言尺寸与格式。
extends RefCounted

const ATLAS_PX := 256  # t3:allow 图集结构常量（16×16 格 ×16px，§5.5 登记）
const CELL_PX := 16


static func make() -> ImageTexture:
	var img := Image.create_empty(ATLAS_PX, ATLAS_PX, false, Image.FORMAT_RGBA8)
	for cy in range(CELL_PX):
		for cx in range(CELL_PX):
			var cell := cy * CELL_PX + cx
			# 按格号程序化纯色（仅占位，无玩法语义）
			var col := Color(
				float((cell * 20) % ATLAS_PX) / float(ATLAS_PX),
				float((cell * 8 + 3) % ATLAS_PX) / float(ATLAS_PX),
				float((cell * 4 + 1) % ATLAS_PX) / float(ATLAS_PX),
				1.0)
			img.fill_rect(Rect2i(cx * CELL_PX, cy * CELL_PX, CELL_PX, CELL_PX), col)
	return ImageTexture.create_from_image(img)
