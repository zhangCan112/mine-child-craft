extends GutTest

const ColumnScript := preload("res://mc_engine/internal/chunk_column.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Brew := preload("res://mc_engine/internal/brewing_engine.gd")

const VANILLA := "res://packs/vanilla"
const FAST_TPS := 240
const BREW_TICKS := 400
const WATER_POS := Vector3i(6, 0, 4)

var _player: McPlayer = null

func before_each() -> void:
	Engine.physics_ticks_per_second = FAST_TPS
	assert_true(Mc.packs.load(VANILLA))
	var col := ColumnScript.new(0, 0)
	col.state = ColumnScript._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	_floor()
	_player = null

func after_each() -> void:
	Input.action_release(&"mc_use")
	Engine.physics_ticks_per_second = 60
	if _player != null and is_instance_valid(_player):
		_player.free()
	_player = null
	_WorldReset.reset_all(self)

func _floor() -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(200, 1, 100)
	shape.shape = box
	body.add_child(shape)
	body.position = Vector3(50, -0.5, 49.5)
	add_child_autofree(body)

func _spawn_player() -> McPlayer:
	_player = McPlayer.new()
	add_child_autofree(_player)
	_player.global_position = Vector3(4.5, 0, 4.5)
	_player.rotation.y = -PI / 2
	var cam: Camera3D = _player.get("_camera")
	if cam != null:
		cam.rotation.x = -deg_to_rad(18)
	_player.set("_cam_pitch", -deg_to_rad(18))
	return _player

func _ticks(n: int) -> void:
	var p: McPlayer = _player
	for i in range(n):
		var frames := 0
		while int(p.get("_f")) == 0:
			await get_tree().physics_frame
		while int(p.get("_f")) != 0:
			await get_tree().physics_frame
			frames += 1
			if frames > 240:
				fail_test("等待玩家刻超时（McPlayer._f 未回 0）")
				return
	await get_tree().process_frame

func _find_stack(p: McPlayer, id: StringName) -> McStack:
	for i in range(p.inventory.size):
		var s := p.inventory.get_slot(i)
		if not s.is_empty() and s.item_id == id:
			return s
	return McStack.new()

func _splash_entities() -> Array:
	var out: Array = []
	for e in Mc.entities.all():
		if is_instance_valid(e) and e.def != null \
				and e.def.id == &"minecraft:splash_potion":
			out.append(e)
	return out

func _brewed_splash_swiftness() -> McStack:
	var inv := McInventory.new(5)
	inv.set_slot(0, Mc.items.stack(&"minecraft:potion", 1, {
		"potion": "swiftness",
		"effects": [{"id": "minecraft:speed", "duration": 3600, "amplifier": 0}],
	}))
	inv.set_slot(3, Mc.items.stack(&"minecraft:gunpowder", 1))
	inv.set_slot(4, Mc.items.stack(&"minecraft:blaze_powder", 1))
	var state := {}
	for i in range(BREW_TICKS):
		state = _Brew.step(inv, state)
	return inv.get_slot(0)

func test_glass_bottle_use_on_water_source_fills_water_bottle() -> void:
	assert_true(Mc.world.edit(WATER_POS, Mc.blocks.state(&"minecraft:water"), &"generation"),
		"前置：放下水源")
	var p := _spawn_player()
	await _ticks(3)
	assert_eq(Mc.world.fluid_level(WATER_POS), 8, "前置：水源满格")
	var look := p.look_target()
	assert_eq(look.hit_kind, &"none", "前置：注视水源时 use 路径命中穿过流体")
	assert_false(look.is_fluid, "前置：use 路径的 look_target 不带流体命中")
	p.inventory.set_slot(0, Mc.items.stack(&"minecraft:glass_bottle", 3))
	p.selected_slot = 0
	await _ticks(1)
	Input.action_press(&"mc_use")
	await _ticks(3)
	Input.action_release(&"mc_use")
	await _ticks(1)
	assert_eq(p.inventory.get_slot(0).item_id, &"minecraft:glass_bottle", "手持仍是玻璃瓶")
	assert_eq(int(p.inventory.get_slot(0).count), 2, "空瓶 −1")
	assert_eq(p.inventory.count_of(&"minecraft:glass_bottle"), 2, "玻璃瓶总数不复制")
	assert_eq(p.inventory.count_of(&"minecraft:potion"), 1, "得到 1 瓶水瓶且只有 1 瓶")
	var water := _find_stack(p, &"minecraft:potion")
	assert_eq(String(water.data.get("potion", "")), "water", "装到的是水瓶")
	assert_eq(int(water.count), 1, "水瓶数量 1")
	assert_eq(Mc.world.fluid_level(WATER_POS), 8, "水源不被取走")
	assert_true(Mc.world.edit(WATER_POS, Mc.blocks.state(&"minecraft:lava"), &"generation"),
		"换成岩浆源")
	Input.action_press(&"mc_use")
	await _ticks(3)
	Input.action_release(&"mc_use")
	await _ticks(1)
	assert_eq(p.inventory.get_slot(0).item_id, &"minecraft:glass_bottle", "对着岩浆仍是玻璃瓶")
	assert_eq(int(p.inventory.get_slot(0).count), 2, "岩浆装不出瓶子，空瓶不再减少")
	assert_eq(p.inventory.count_of(&"minecraft:potion"), 1, "岩浆不产出药水")

func test_brewed_splash_potion_use_throws_splash_projectile() -> void:
	var p := _spawn_player()
	var cam: Camera3D = p.get("_camera")
	if cam != null:
		cam.rotation.x = deg_to_rad(35)
	p.set("_cam_pitch", deg_to_rad(35))
	await _ticks(3)
	var stack := _brewed_splash_swiftness()
	assert_eq(stack.item_id, &"minecraft:potion", "前置：酿造产物 id 仍是 minecraft:potion")
	assert_true(bool(stack.data.get("splash", false)), "前置：火药酿出 splash 标记")
	assert_eq(String(stack.data.get("potion", "")), "swiftness", "前置：保留药水种类")
	var fx: Array = stack.data.get("effects", [])
	assert_eq(fx.size(), 1, "前置：带 1 项效果")
	assert_eq(_splash_entities().size(), 0, "前置：场上无喷溅投射物")
	p.inventory.set_slot(0, stack)
	p.selected_slot = 0
	await _ticks(1)
	Input.action_press(&"mc_use")
	await _ticks(2)
	Input.action_release(&"mc_use")
	await _ticks(1)
	var projs := _splash_entities()
	assert_eq(projs.size(), 1, "右键投出 1 个喷溅药水实体")
	assert_eq(p.inventory.count_of(&"minecraft:potion"), 0, "药水栈 −1（唯一一瓶被投出）")
	assert_true(p.inventory.get_slot(0).is_empty(), "手持格清空")
	if projs.size() == 1:
		var ent := projs[0] as McEntity
		assert_eq(ent.data.get("owner", null), p, "投掷者登记")
		var efx: Array = ent.data.get("effects", [])
		assert_eq(efx.size(), 1, "效果载荷随投射物携带")
		if efx.size() == 1 and efx[0] is Dictionary:
			assert_eq(String((efx[0] as Dictionary).get("id", "")), "minecraft:speed",
				"携带酿出的速度效果")

func test_brewed_splash_potion_use_does_not_drink() -> void:
	var p := _spawn_player()
	await _ticks(3)
	var stack := _brewed_splash_swiftness()
	p.hunger = 10
	p.set("_saturation", 0.0)
	p.inventory.set_slot(0, stack)
	p.selected_slot = 0
	await _ticks(1)
	Input.action_press(&"mc_use")
	var max_eat := 0
	for i in range(40):
		await _ticks(1)
		max_eat = maxi(max_eat, int(p.get("_eat_left")))
	Input.action_release(&"mc_use")
	await _ticks(1)
	assert_eq(max_eat, 0, "40 刻内从不进入饮用进度")
	assert_eq(int(p.get("_eat_left")), 0, "饮用进度保持 0")
	assert_true(p.get_effects().is_empty(), "不获得药水效果")
	assert_eq(p.hunger, 10, "饥饿不变")
	assert_almost_eq(float(p.saturation), 0.0, 0.001, "饱和不变")
	assert_eq(p.inventory.count_of(&"minecraft:glass_bottle"), 0, "不返还空瓶")
	assert_true(p.inventory.get_slot(0).is_empty(), "右键被投掷消费而非饮用")
