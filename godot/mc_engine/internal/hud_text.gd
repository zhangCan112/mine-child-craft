extends RefCounted

static func item_name(item_id: StringName) -> String:
	var path := String(item_id).get_slice(":", 1)
	var item_key := "item.minecraft." + path
	var block_key := "block.minecraft." + path
	var key := item_key
	var alt := block_key
	if Mc.items.has(item_id):
		var def := Mc.items.get_def(item_id)
		if def != null and def.place_block != &"":
			key = block_key
			alt = item_key
	var text: String = TranslationServer.translate(key)
	if text.is_empty() or text == key:
		text = TranslationServer.translate(alt)
	return key if text.is_empty() or text == alt else text

static func effect_name(effect_id: StringName) -> String:
	return _translated("effect", effect_id)

static func entity_name(entity_id: StringName) -> String:
	return _translated("entity", entity_id)

static func _translated(prefix: String, id: StringName) -> String:
	var path := String(id).get_slice(":", 1)
	var key := "%s.minecraft.%s" % [prefix, path]
	var text: String = TranslationServer.translate(key)
	return path if text.is_empty() or text == key else text
