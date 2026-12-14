extends RefCounted

const _Brew := preload("res://mc_engine/internal/brewing_engine.gd")

var _world: McWorld = null
var _active: Dictionary = {}
var _watched: Dictionary = {}

func _init(world: McWorld) -> void:
	_world = world

func is_brewing(st: McBlockState) -> bool:
	if st == null or st.is_air():
		return false
	var d := st.def()
	return d != null and d.screen == &"brewing" and d.inventory_size >= 4 + 1

func on_edit(pos: Vector3i, old: McBlockState, new: McBlockState) -> void:
	var was := is_brewing(old)
	var now := is_brewing(new)
	if now and not was:
		watch(pos)
		wake(pos)
	elif now and was:
		wake(pos)
	elif was and not now:
		unwatch(pos)

func watch(pos: Vector3i) -> void:
	if _watched.has(pos) or _world == null:
		return
	var inv := _world.get_container(pos)
	if inv == null:
		return
	var cb := wake.bind(pos)
	if not inv.changed.is_connected(cb):
		inv.changed.connect(cb)
	_watched[pos] = {"inv": inv, "cb": cb}

func unwatch(pos: Vector3i) -> void:
	if _watched.has(pos):
		var w: Dictionary = _watched[pos]
		var inv: McInventory = w.get("inv")
		var cb: Callable = w.get("cb", Callable())
		if inv != null and is_instance_valid(inv) and cb.is_valid() \
				and inv.changed.is_connected(cb):
			inv.changed.disconnect(cb)
		_watched.erase(pos)
	_active.erase(pos)

func wake(pos: Vector3i) -> void:
	if _world == null:
		return
	if not is_brewing(_world.get_block(pos)):
		return
	watch(pos)
	_active[pos] = true

func tick() -> void:
	if _world == null or _active.is_empty():
		return
	var done: Array[Vector3i] = []
	for pos_v: Variant in _active.keys():
		var pos := pos_v as Vector3i
		var st := _world.get_block(pos)
		if not is_brewing(st):
			done.append(pos)
			continue
		var inv := _world.get_container(pos)
		if inv == null:
			done.append(pos)
			continue
		var data := _world.get_block_data(pos).duplicate()
		var before_brew := int(data.get("brew", 0))
		var before_fuel := int(data.get("fuel", 0))
		var next := _Brew.step(inv, data)
		var after_brew := int(next.get("brew", 0))
		var after_fuel := int(next.get("fuel", 0))
		if after_brew != before_brew or after_fuel != before_fuel:
			_world.set_block_data(pos, next)
		if before_brew > 0 and after_brew == 0:
			for i in range(4 + 1):
				inv.set_slot(i, inv.get_slot(i))
		if after_brew == 0 and not _Brew.can_brew(inv):
			done.append(pos)
	for pos in done:
		_active.erase(pos)

func clear() -> void:
	for pos_v: Variant in _watched.keys().duplicate():
		unwatch(pos_v as Vector3i)
	_active.clear()
