## hud_text.gd — internal
## 职责：HUD 显示名解析——item_id → 物品 / 方块显示名（plan §1.7）：place_block 非空走
##   block.minecraft.<path>，否则 item.minecraft.<path>；TranslationServer 缺键回键
## interface: static item_name(item_id) -> String（无 class_name）
## 依赖: Mc（items / get_def）、TranslationServer
## 可测性: headless GUT tests/unit/test_hud_components.gd（⑥）与 W4-04 zh 用例
## 禁止事项: 不缓存（会话级解析）；不写原版 id / 贴图路径；不做字体 / 排版（W4-04）
extends RefCounted


# 显示名：键缺翻译回键本身（零包 / 未翻译键不断言原文）
static func item_name(item_id: StringName) -> String:
	var path := String(item_id).get_slice(":", 1)
	var key := "item.minecraft." + path
	if Mc.items.has(item_id):
		var def := Mc.items.get_def(item_id)
		if def != null and def.place_block != &"":
			key = "block.minecraft." + path
	var text: String = TranslationServer.translate(key)
	return key if text.is_empty() else text
