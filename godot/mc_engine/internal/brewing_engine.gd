extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")

const FUEL_CHARGES := 20

static func fuel_id() -> StringName:
	return StringName(String(_Rule.value(&"brewing_fuel_item")))

static func accepts_fuel(stack: McStack) -> bool:
	var id := fuel_id()
	return id != &"" and stack != null and not stack.is_empty() and stack.item_id == id

static func can_brew(inv: McInventory) -> bool:
	return not _find(inv).is_empty()

static func step(inv: McInventory, state: Dictionary) -> Dictionary:
	var fuel := int(state.get("fuel", 0))
	var brew := int(state.get("brew", 0))
	if not can_brew(inv):
		state["brew"] = 0
		state["fuel"] = fuel
		return state
	var total := int(_Rule.value(&"brew_ticks"))
	if total <= 0:
		state["brew"] = 0
		state["fuel"] = fuel
		return state
	if fuel <= 0:
		var fs := inv.get_slot(4)
		if not accepts_fuel(fs):
			state["brew"] = 0
			state["fuel"] = 0
			return state
		_take(inv, 4)
		fuel = FUEL_CHARGES
	brew += 1
	if brew >= total:
		_finish(inv)
		brew = 0
		fuel -= 1
	state["brew"] = brew
	state["fuel"] = fuel
	return state

static func _recipes() -> Array:
	var v: Variant = _Rule.value(&"brewing_recipes")
	if v is Array:
		return v
	return []

static func _find(inv: McInventory) -> Dictionary:
	var ing := inv.get_slot(3)
	if ing.is_empty():
		return {}
	var ing_id := String(ing.item_id)
	for r_v: Variant in _recipes():
		if not (r_v is Dictionary):
			continue
		var r := r_v as Dictionary
		if String(r.get("ingredient", "")) != ing_id:
			continue
		for i in range(3):
			var s := inv.get_slot(i)
			if not s.is_empty() and _base_matches(s, r):
				return r
	return {}

static func _base_matches(s: McStack, r: Dictionary) -> bool:
	var base := String(s.data.get("potion", ""))
	var want := String(r.get("base", ""))
	if want != "*":
		return base == want
	if base.is_empty():
		return false
	var mod := String(r.get("modifier", ""))
	var done: Variant = s.data.get("brewed", {})
	if not (done is Dictionary):
		return true
	var marks: Dictionary = done
	if marks.has(mod):
		return false
	return not ((mod == "extend" and marks.has("amplify")) \
		or (mod == "amplify" and marks.has("extend")))

static func _finish(inv: McInventory) -> void:
	var r := _find(inv)
	if r.is_empty():
		return
	_take(inv, 3)
	for i in range(3):
		var s := inv.get_slot(i)
		if s.is_empty() or not _base_matches(s, r):
			continue
		_apply(s, r)

static func _take(inv: McInventory, i: int) -> void:
	var s := inv.get_slot(i)
	if s.is_empty():
		return
	s.count -= 1
	if s.count <= 0:
		inv.set_slot(i, McStack.new())

static func _apply(s: McStack, r: Dictionary) -> void:
	var mod := String(r.get("modifier", ""))
	if mod != "":
		var done: Variant = s.data.get("brewed", {})
		var marks: Dictionary = done if done is Dictionary else {}
		marks[mod] = true
		s.data["brewed"] = marks
	if mod == "extend":
		_scale(s, float(r.get("mult", 1.0)), 0)
		return
	if mod == "amplify":
		_scale(s, float(r.get("duration_mult", 1.0)), int(r.get("add_amp", 0)))
		return
	if mod == "splash":
		s.data["splash"] = true
		return
	s.data["potion"] = String(r.get("result", ""))
	var fx: Array = []
	if r.has("effect"):
		fx.append({
			"id": String(r.get("effect", "")),
			"duration": int(r.get("duration", 0)),
			"amplifier": int(r.get("amplifier", 0)),
		})
	s.data["effects"] = fx

static func _scale(s: McStack, mult: float, add_amp: int) -> void:
	if not (s.data.get("effects") is Array):
		return
	var out: Array = []
	for e_v: Variant in s.data["effects"]:
		if not (e_v is Dictionary):
			continue
		var e: Dictionary = (e_v as Dictionary).duplicate()
		if e.has("duration"):
			e["duration"] = int(float(int(e["duration"])) * mult)
		if e.has("amplifier"):
			e["amplifier"] = int(e["amplifier"]) + add_amp
		out.append(e)
	s.data["effects"] = out
