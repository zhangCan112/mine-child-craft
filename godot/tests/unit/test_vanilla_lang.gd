## test_vanilla_lang.gd — test
## 职责：票 W4-04 验收 2：vanilla 包 lang/locale 全链——TranslationServer 装载 / set_locale /
##   物品方块中文显示名（hud_text 经 place_block 选键）/ unload 回滚回键 / mc/locale 覆盖优先
## interface: test_*（GUT）；after_each 卸包 + 清 locale
## 依赖: 门面 Mc（packs / items）、HudText、TranslationServer、GUT
## 可测性: headless GUT（godot-headless.test.js 包装）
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
	# oak_planks 有 place_block → block.minecraft.oak_planks = 橡木木板（票面 GUT 用例）
	var hd := load("res://mc_engine/internal/hud_text.gd")
	assert_eq(hd.item_name(&"minecraft:oak_planks"), "橡木木板")
	# stick 纯物品 → item.minecraft.stick = 木棍
	assert_eq(hd.item_name(&"minecraft:stick"), "木棍")


func test_unload_restores_keys() -> void:
	assert_true(Mc.packs.load(DIR))
	assert_eq(TranslationServer.translate("item.minecraft.stick"), "木棍")
	assert_true(Mc.packs.unload(&"vanilla"))
	assert_eq(TranslationServer.translate("item.minecraft.stick"), "item.minecraft.stick")


func test_project_locale_override_wins() -> void:
	# 先置用户语言 en（本机 OS locale 恰为 zh_CN，缺省态会混入系统值）
	TranslationServer.set_locale("en")
	ProjectSettings.set_setting("mc/locale", "en")
	assert_true(Mc.packs.load(DIR))
	# 用户覆盖 mc/locale 非空 → manifest locale 不生效
	assert_eq(TranslationServer.get_locale(), "en")
	ProjectSettings.set_setting("mc/locale", "")
