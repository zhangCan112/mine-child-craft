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
