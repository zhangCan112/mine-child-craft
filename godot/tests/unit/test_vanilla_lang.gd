extends GutTest

const DIR := "res://packs/vanilla"

func after_each() -> void:
	Mc.packs.unload(&"vanilla")
	TranslationServer.set_locale("")

func test_locale_and_translations() -> void:
	assert_true(Mc.packs.load(DIR))
	assert_eq(TranslationServer.get_locale(), "zh_CN")
	assert_eq(TranslationServer.translate("item.minecraft.stick"), "木棍")
	assert_eq(TranslationServer.translate("block.minecraft.crafting_table"), "工作台")
	assert_eq(TranslationServer.translate("block.minecraft.oak_log"), "橡木原木")

func test_item_name_place_block_key() -> void:
	assert_true(Mc.packs.load(DIR))
	var hd := load("res://mc_engine/internal/hud_text.gd")
	assert_eq(hd.item_name(&"minecraft:oak_planks"), "橡木木板")
	assert_eq(hd.item_name(&"minecraft:stick"), "木棍")

func test_item_name_falls_back_to_the_other_prefix() -> void:
	assert_true(Mc.packs.load(DIR))
	var hd := load("res://mc_engine/internal/hud_text.gd")
	assert_eq(hd.item_name(&"minecraft:wheat_seeds"), "小麦种子", "小麦种子：放置的方块叫 wheat，译名在 item 键下")
	assert_eq(hd.item_name(&"minecraft:redstone"), "红石粉", "红石粉：译名在 item 键下")
	assert_eq(hd.item_name(&"minecraft:string"), "线", "线：译名在 item 键下")

func test_every_registered_item_has_a_translated_name() -> void:
	assert_true(Mc.packs.load(DIR))
	var hd := load("res://mc_engine/internal/hud_text.gd")
	var raw: Array = []
	for id in Mc.items.in_tag(&"mc:all_items"):
		var shown: String = hd.item_name(id)
		if shown.begins_with("item.minecraft.") or shown.begins_with("block.minecraft."):
			raw.append(String(id))
	assert_eq(raw, [], "显示名仍是原始译键的道具")

func test_unload_restores_keys() -> void:
	assert_true(Mc.packs.load(DIR))
	assert_eq(TranslationServer.translate("item.minecraft.stick"), "木棍")
	assert_true(Mc.packs.unload(&"vanilla"))
	assert_eq(TranslationServer.translate("item.minecraft.stick"), "item.minecraft.stick")

func test_project_locale_override_wins() -> void:
	TranslationServer.set_locale("en")
	ProjectSettings.set_setting("mc/locale", "en")
	assert_true(Mc.packs.load(DIR))
	assert_eq(TranslationServer.get_locale(), "en")
	ProjectSettings.set_setting("mc/locale", "")
