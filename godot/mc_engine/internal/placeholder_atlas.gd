extends RefCounted

const ATLAS_PX := 256
const CELL_PX := 16

static func make() -> ImageTexture:
	var img := Image.create_empty(ATLAS_PX, ATLAS_PX, false, Image.FORMAT_RGBA8)
	for cy in range(CELL_PX):
		for cx in range(CELL_PX):
			var cell := cy * CELL_PX + cx
			var col := Color(
				float((cell * 20) % ATLAS_PX) / float(ATLAS_PX),
				float((cell * 8 + 3) % ATLAS_PX) / float(ATLAS_PX),
				float((cell * 4 + 1) % ATLAS_PX) / float(ATLAS_PX),
				1.0)
			img.fill_rect(Rect2i(cx * CELL_PX, cy * CELL_PX, CELL_PX, CELL_PX), col)
	return ImageTexture.create_from_image(img)
