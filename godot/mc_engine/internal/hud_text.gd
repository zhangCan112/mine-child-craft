extends RefCounted

static func item_name(item_id: StringName) -> String:
	var path := String(item_id).get_slice(":", 1)
	var key := "item.minecraft." + path
	if Mc.items.has(item_id):
		var def := Mc.items.get_def(item_id)
		if def != null and def.place_block != &"":
			key = "block.minecraft." + path
	var text: String = TranslationServer.translate(key)
	return key if text.is_empty() else text

static func effect_name(effect_id: StringName) -> String:
	return _translated("effect", effect_id)

static func entity_name(entity_id: StringName) -> String:
	return _translated("entity", entity_id)

static func _translated(prefix: String, id: StringName) -> String:
	var path := String(id).get_slice(":", 1)
	var key := "%s.minecraft.%s" % [prefix, path]
	var text: String = TranslationServer.translate(key)
	return path if text.is_empty() or text == key else text
