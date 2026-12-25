extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const V := preload("res://packs/vanilla/mob_variants.gd")

const VARIANT_TEXES: Array = [
	V.WOLF_TAME_RED_TEX,
	V.WOLF_ANGRY_TEX,
	V.BEE_ANGRY_TEX,
	V.BEE_NECTAR_TEX,
	V.BEE_ANGRY_NECTAR_TEX,
	V.SNOW_FOX_TEX,
	V.BROWN_MOOSHROOM_TEX,
	V.CREEPER_ARMOR_TEX,
	V.AXOLOTL_WILD_TEX,
	V.AXOLOTL_GOLD_TEX,
	V.AXOLOTL_CYAN_TEX,
	V.AXOLOTL_BLUE_TEX,
	V.PARROT_BLUE_TEX,
	V.PARROT_GREEN_TEX,
	V.PARROT_CYAN_TEX,
	V.PARROT_GRAY_TEX,
	V.FROG_COLD_TEX,
	V.FROG_WARM_TEX,
	V.PANDA_AGGRESSIVE_TEX,
	V.PANDA_LAZY_TEX,
	V.PANDA_PLAYFUL_TEX,
	V.PANDA_WORRIED_TEX,
	V.PANDA_WEAK_TEX,
	V.PANDA_BROWN_TEX,
]

const LIGHTNING_SCENE := "res://packs/vanilla/models/lightning.tscn"
const LIGHTNING_DMG := 5.0

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/skeleton.tres",
	"res://packs/vanilla/entities/stray.tres",
	"res://packs/vanilla/entities/bogged.tres",
	"res://packs/vanilla/entities/drowned.tres",
	"res://packs/vanilla/entities/fox.tres",
	"res://packs/vanilla/entities/sheep.tres",
	"res://packs/vanilla/entities/wolf.tres",
	"res://packs/vanilla/entities/bee.tres",
	"res://packs/vanilla/entities/axolotl.tres",
	"res://packs/vanilla/entities/parrot.tres",
	"res://packs/vanilla/entities/frog.tres",
	"res://packs/vanilla/entities/creeper.tres",
	"res://packs/vanilla/entities/mooshroom.tres",
	"res://packs/vanilla/entities/panda.tres",
	"res://packs/vanilla/entities/witch.tres",
]

func before_each() -> void:
	Mc.entities._seq = 0
	Mc.world._set_seed(0)
	await PN.setup(self, DEFS)

func after_each() -> void:
	PN.teardown(self)

func _spawn_ok(id: StringName, pos: Vector3, payload := {}) -> McEntity:
	var e := Mc.entities.spawn(id, pos, payload)
	assert_ne(e, null, "%s 生成" % id)
	return e

func _find_mat(n: Node) -> StandardMaterial3D:
	if n == null:
		return null
	for c in n.get_children():
		var mi := c as MeshInstance3D
		if mi != null and mi.material_override is StandardMaterial3D \
				and not bool(mi.get_meta(&"emissive", false)):
			return mi.material_override as StandardMaterial3D
		var sub := _find_mat(c)
		if sub != null:
			return sub
	return null

func _mesh_mats(root: Node, prefix: String) -> Array:
	var out: Array = []
	if root == null or not is_instance_valid(root):
		return out
	for c in root.get_children():
		var mi := c as MeshInstance3D
		if mi != null and String(mi.name).to_lower().begins_with(prefix) \
				and mi.material_override is StandardMaterial3D \
				and not bool(mi.get_meta(&"emissive", false)):
			out.append(mi.material_override as StandardMaterial3D)
		out.append_array(_mesh_mats(c, prefix))
	return out

func _mat_tex(e: McEntity) -> String:
	var m := _find_mat(e._visual)
	if m == null or m.albedo_texture == null:
		return ""
	return (m.albedo_texture as Texture2D).resource_path

func _tex_swap_eq(e: McEntity, want: String, base: String, msg: String) -> void:
	e._apply_mats()
	var got := _mat_tex(e)
	assert_eq(got, base if want == "" else want, msg)

func _assert_on_bone(sprite: Node, bone: String, msg: String) -> void:
	var n: Node = sprite.get_parent()
	while n != null:
		if String(n.name).to_lower() == bone:
			assert_true(true, msg)
			return
		n = n.get_parent()
	assert_true(false, msg)

func _visual_aabb(vis: Node3D) -> AABB:
	var out := AABB(Vector3.ZERO, Vector3.ZERO)
	var has := false
	for mi_v in vis.find_children("*", "MeshInstance3D", true, false):
		var mi := mi_v as MeshInstance3D
		if mi == null or mi.mesh == null:
			continue
		var ab := mi.global_transform * mi.get_aabb()
		if not has:
			out = ab
			has = true
		else:
			out = out.merge(ab)
	return out

func _register_villager_def() -> void:
	if Mc.entities._defs.has(&"minecraft:villager"):
		return
	var def := McEntityDef.new()
	def.id = &"minecraft:villager"
	def.kind = &"mob"
	def.physics_kind = &"character"
	def.category = &"passive"
	def.max_health = 20.0
	def.move_speed = 0.25
	def.follow_range = 16.0
	def.hitbox = Vector2(0.6, 1.95)
	def.despawns = false
	var prev: StringName = Mc.entities._loading_id
	Mc.entities._loading_id = &"test:w6_villager"
	Mc.entities.register(def)
	Mc.entities._loading_id = prev

func test_bow_and_trident_registered_and_held_on_mobs() -> void:
	assert_true(Mc.items.has(&"minecraft:bow"), "bow 已注册")
	assert_true(Mc.items.has(&"minecraft:trident"), "trident 已注册")
	var bow := Mc.items.get_def(&"minecraft:bow") as McItemDef
	var tri := Mc.items.get_def(&"minecraft:trident") as McItemDef
	assert_ne(bow, null, "bow def 可取")
	assert_ne(tri, null, "trident def 可取")
	if bow != null:
		assert_eq(int(bow.durability), 384, "bow 耐久 384")
		assert_eq(String(bow.tool.get("type", "")), "bow", "bow 类型")
		assert_true(bow.icon != null, "bow 贴图可取")
	if tri != null:
		assert_eq(int(tri.durability), 250, "trident 耐久 250")
		assert_eq(String(tri.tool.get("type", "")), "trident", "trident 类型")
		assert_almost_eq(float(tri.tool.get("attack_damage", 0.0)), 9.0, 0.001,
			"trident 攻伤 9")
		assert_almost_eq(float(tri.tool.get("attack_speed", 0.0)), 1.1, 0.001,
			"trident 攻速 1.1")
	for fid_v in ["skeleton", "stray", "bogged"]:
		var e := _spawn_ok(StringName("minecraft:" + String(fid_v)),
			Vector3(4.5, 0.1, 4.5))
		if e == null:
			continue
		assert_eq(StringName(String(e.data.get("held_item", ""))), &"minecraft:bow",
			"%s 出生配弓" % fid_v)
		assert_not_null(e.find_child("HeldItemSprite", true, false),
			"%s 挂点下出现 HeldItemSprite" % fid_v)
	var drowned := _spawn_ok(&"minecraft:drowned", Vector3(6.5, 0.1, 4.5),
		{"held_item": "minecraft:trident"})
	if drowned != null:
		assert_eq(StringName(String(drowned.data.get("held_item", ""))),
			&"minecraft:trident", "溺尸 payload 三叉戟不被覆盖")
		assert_not_null(drowned.find_child("HeldItemSprite", true, false), "溺尸挂三叉戟")
	var drowned2 := _spawn_ok(&"minecraft:drowned", Vector3(7.5, 0.1, 4.5), {})
	if drowned2 != null:
		var held := StringName(String(drowned2.data.get("held_item", "")))
		assert_true(held == &"" or held == &"minecraft:trident",
			"溺尸独立 RNG 15% 配三叉戟或空手")
	var fox := _spawn_ok(&"minecraft:fox", Vector3(8.5, 0.1, 4.5),
		{"held_item": "minecraft:sweet_berries"})
	if fox != null:
		var fsprite := fox.find_child("HeldItemSprite", true, false)
		assert_not_null(fsprite, "狐狸挂点出现 HeldItemSprite")
		if fsprite != null:
			_assert_on_bone(fsprite, "held_item", "狐狸浆果挂嘴部 held_item 骨骼")

func test_sheep_part_tint_dyes_wool_only_keeps_face_white() -> void:
	var e := _spawn_ok(&"minecraft:sheep", Vector3(4.5, 0.1, 4.5))
	if e == null:
		return
	assert_true(V.set_sheep_color(e, "red"), "设红羊毛")
	assert_false(e.data.has("tint"), "绵羊无整体验色")
	var pt_v: Variant = e.data.get("part_tint")
	assert_true(pt_v is Dictionary, "part_tint 为字典")
	if not (pt_v is Dictionary):
		return
	var wool_v: Variant = (pt_v as Dictionary).get("wool", null)
	assert_true(wool_v is Array, "part_tint.wool 3 分量")
	e._apply_mats()
	var head_mats := _mesh_mats(e._visual, "head")
	var wool_mats := _mesh_mats(e._visual, "wool_")
	assert_true(head_mats.size() >= 1, "head 主材质可取")
	assert_true(wool_mats.size() >= 1, "wool_* 骨骼材质可取")
	if head_mats.is_empty() or wool_mats.is_empty():
		return
	var head := (head_mats[0] as StandardMaterial3D).albedo_color
	assert_almost_eq(head.r, head.g, 0.05, "羊脸无色偏")
	assert_almost_eq(head.g, head.b, 0.05, "羊脸无色偏")
	var want: Array = V.SHEEP_COLORS["red"]
	for m_v in wool_mats:
		var c := (m_v as StandardMaterial3D).albedo_color
		assert_almost_eq(c.r / maxf(head.r, 0.001), float(want[0]), 0.03, "羊毛 r 染红")
		assert_almost_eq(c.g / maxf(head.g, 0.001), float(want[1]), 0.03, "羊毛 g 染红")
		assert_almost_eq(c.b / maxf(head.b, 0.001), float(want[2]), 0.03, "羊毛 b 染红")
		assert_true(c.r > c.g and c.r > c.b, "羊毛明显偏红")

func test_all_24_variant_textures_exist_and_apply_to_material() -> void:
	assert_eq(VARIANT_TEXES.size(), 24, "变体贴图常量表恰 24 张")
	for path_v in VARIANT_TEXES:
		var path := String(path_v)
		assert_true(FileAccess.file_exists(path), "贴图存在 %s" % path)
		assert_true(load(path) is Texture2D, "贴图可 load %s" % path)
	var p := FX.make_player(self, Vector3(14.5, 0.1, 14.5))
	assert_ne(p, null, "玩家夹具")
	var wolf := _spawn_ok(&"minecraft:wolf", Vector3(4.5, 0.1, 4.5))
	if wolf == null:
		return
	var wolf_base := _mat_tex(wolf)
	assert_true(wolf_base != "", "狼默认贴图可取")
	wolf.data["target"] = p
	V.sync_mood_tint(wolf)
	_tex_swap_eq(wolf, V.WOLF_ANGRY_TEX, wolf_base, "狼怒贴图上材质")
	wolf.data.erase("target")
	V.sync_mood_tint(wolf)
	_tex_swap_eq(wolf, wolf_base, wolf_base, "狼复原默认贴图")
	wolf.data["tamed"] = true
	V.sync_mood_tint(wolf)
	_tex_swap_eq(wolf, V.WOLF_TAME_RED_TEX, wolf_base, "狼驯服红项圈贴图上材质")
	var bee := _spawn_ok(&"minecraft:bee", Vector3(6.5, 0.1, 4.5))
	if bee != null:
		var bee_base := _mat_tex(bee)
		bee.data["target"] = p
		V.sync_mood_tint(bee)
		_tex_swap_eq(bee, V.BEE_ANGRY_TEX, bee_base, "蜂怒贴图上材质")
		bee.data.erase("target")
		bee.data["has_nectar"] = true
		V.sync_mood_tint(bee)
		_tex_swap_eq(bee, V.BEE_NECTAR_TEX, bee_base, "花粉贴图上材质")
		bee.data["target"] = p
		V.sync_mood_tint(bee)
		_tex_swap_eq(bee, V.BEE_ANGRY_NECTAR_TEX, bee_base, "怒蜂花粉贴图上材质")
		bee.data.erase("target")
		bee.data.erase("has_nectar")
		V.sync_mood_tint(bee)
		_tex_swap_eq(bee, bee_base, bee_base, "蜂复原")
	Mc.world.set_biome(Vector3i(9, 0, 9), &"minecraft:snowy_plains")
	var fox := _spawn_ok(&"minecraft:fox", Vector3(8.5, 0.1, 9.5))
	if fox != null:
		assert_eq(String(fox.data.get("variant", "")), "snow", "雪原雪狐 variant")
		var fox_base := "res://packs/vanilla/textures/entity/fox/fox.png"
		_tex_swap_eq(fox, V.SNOW_FOX_TEX, fox_base, "雪狐真贴图上材质")
		fox.data["variant"] = "red"
		V.apply_on_spawn(fox)
		_tex_swap_eq(fox, fox_base, fox_base, "红狐复原")
	var ax := _spawn_ok(&"minecraft:axolotl", Vector3(7.5, 0.1, 4.5), {"variant": "gold"})
	if ax != null:
		var ax_base := "res://packs/vanilla/textures/entity/axolotl/axolotl_lucy.png"
		_tex_swap_eq(ax, V.AXOLOTL_GOLD_TEX, ax_base, "美西螈 gold 贴图上材质")
		ax.data["variant"] = "blue"
		V.apply_on_spawn(ax)
		_tex_swap_eq(ax, V.AXOLOTL_BLUE_TEX, ax_base, "美西螈 blue 贴图上材质")
		ax.data["variant"] = "lucy"
		V.apply_on_spawn(ax)
		_tex_swap_eq(ax, ax_base, ax_base, "美西螈 lucy 复原")
	var parrot := _spawn_ok(&"minecraft:parrot", Vector3(12.5, 0.1, 12.5),
		{"variant": "blue"})
	if parrot != null:
		var parrot_base := "res://packs/vanilla/textures/entity/parrot/parrot_red_blue.png"
		_tex_swap_eq(parrot, V.PARROT_BLUE_TEX, parrot_base, "鹦鹉 blue 贴图上材质")
		parrot.data["variant"] = "green"
		V.apply_on_spawn(parrot)
		_tex_swap_eq(parrot, V.PARROT_GREEN_TEX, parrot_base, "鹦鹉 green 贴图上材质")
		parrot.data["variant"] = "cyan"
		V.apply_on_spawn(parrot)
		_tex_swap_eq(parrot, V.PARROT_CYAN_TEX, parrot_base, "鹦鹉 cyan 黄蓝贴图上材质")
		parrot.data["variant"] = "gray"
		V.apply_on_spawn(parrot)
		_tex_swap_eq(parrot, V.PARROT_GRAY_TEX, parrot_base, "鹦鹉 gray 灰贴图上材质")
		parrot.data["variant"] = "red_blue"
		V.apply_on_spawn(parrot)
		_tex_swap_eq(parrot, parrot_base, parrot_base, "鹦鹉 red_blue 复原")
	Mc.world.set_biome(Vector3i(2, 0, 1), &"minecraft:snowy_plains")
	var frog := _spawn_ok(&"minecraft:frog", Vector3(2.5, 0.1, 1.5))
	if frog != null:
		var frog_base := "res://packs/vanilla/textures/entity/frog/temperate_frog.png"
		_tex_swap_eq(frog, V.FROG_COLD_TEX, frog_base, "寒蛙贴图上材质")
		frog.data["variant"] = "warm"
		V.apply_on_spawn(frog)
		_tex_swap_eq(frog, V.FROG_WARM_TEX, frog_base, "暖蛙贴图上材质")
		frog.data["variant"] = "temperate"
		V.apply_on_spawn(frog)
		_tex_swap_eq(frog, frog_base, frog_base, "温蛙复原")
	var panda := _spawn_ok(&"minecraft:panda", Vector3(10.5, 0.1, 10.5))
	if panda != null:
		var panda_base := "res://packs/vanilla/textures/entity/panda/panda.png"
		var gene := String(panda.data.get("gene", ""))
		assert_true(V.PANDA_GENES.has(gene) or gene == "brown",
			"熊猫出生预设 gene「%s」" % gene)
		_tex_swap_eq(panda, String(V.PANDA_TEXES.get(gene, "")), panda_base,
			"熊猫出生基因贴图上材质")
		for gene_v in V.PANDA_TEXES.keys():
			var g := String(gene_v)
			panda.data["gene"] = g
			V.apply_panda_gene(panda)
			_tex_swap_eq(panda, String(V.PANDA_TEXES[gene_v]), panda_base,
				"熊猫基因 %s 贴图上材质" % g)
		panda.data["gene"] = "normal"
		V.apply_panda_gene(panda)
		_tex_swap_eq(panda, panda_base, panda_base, "熊猫 normal 复原")

func test_lightning_bolt_visual_scene() -> void:
	var def := load("res://packs/vanilla/entities/lightning.tres") as McEntityDef
	assert_ne(def, null, "lightning def")
	if def == null:
		return
	assert_true(def.visual != null, "lightning 有独立视觉场景")
	if def.visual != null:
		assert_eq((def.visual as PackedScene).resource_path, LIGHTNING_SCENE,
			"Visual 来自 lightning.tscn")
	var e := Mc.entities.spawn(&"minecraft:lightning", Vector3(8.5, 0.1, 8.5))
	assert_ne(e, null, "lightning 生成")
	if e == null:
		return
	var vis := e._visual
	assert_true(vis != null and is_instance_valid(vis), "lightning 有 Visual 节点")
	if vis == null or not is_instance_valid(vis):
		return
	var ab := _visual_aabb(vis as Node3D)
	assert_true(ab.size.y > 10.0, "闪电高度 > 10 格（实测 %f）" % ab.size.y)

func test_lightning_charges_creeper_and_doubles_blast_power() -> void:
	var e := _spawn_ok(&"minecraft:creeper", Vector3(8.5, 0.1, 8.5))
	if e == null:
		return
	assert_false(bool(e.data.get("charged", false)), "初始未高压")
	e.damage(LIGHTNING_DMG, {"kind": &"lightning"})
	assert_true(e.health > 0.0, "雷击转化不劈死（实测 %f）" % e.health)
	assert_true(bool(e.data.get("charged", false)), "charged 写入")
	var aura := e.find_child("charge_aura", true, false)
	assert_not_null(aura, "charge_aura 骨骼存在")
	if aura != null:
		assert_true((aura as Node3D).visible, "charge_aura 可见")
	e.data["primed"] = true
	e.data["fuse"] = 0
	var powers: Array = []
	Mc.events.on(&"explosion", func(_center: Vector3, power: float) -> void:
		powers.append(power))
	var guard := 0
	while guard < 60 and powers.is_empty() and is_instance_valid(e):
		guard += 1
		await PN.ticks(self, 1)
	assert_eq(powers.size(), 1, "自爆恰一次（guard %d）" % guard)
	if powers.size() == 1:
		assert_almost_eq(float(powers[0]), 6.0, 0.001, "高压威力 = creeper_power 3 × 2")

func test_lightning_converts_mooshroom_to_brown_and_back() -> void:
	var e := _spawn_ok(&"minecraft:mooshroom", Vector3(6.5, 0.1, 6.5))
	if e == null:
		return
	assert_eq(String(e.data.get("variant", "red")), "red", "初始红哞菇")
	e.damage(LIGHTNING_DMG, {"kind": &"lightning"})
	assert_true(e.health > 0.0, "雷击不致死（实测 %f）" % e.health)
	assert_eq(String(e.data.get("variant", "")), "brown", "雷击转棕")
	assert_eq(String(e.data.get("texture_path", "x")), V.BROWN_MOOSHROOM_TEX,
		"棕哞菇真贴图")
	e._apply_mats()
	var m := _find_mat(e._visual)
	assert_true(m is StandardMaterial3D, "哞菇主材质可取")
	if m != null:
		var t := m.albedo_texture
		assert_true(t != null, "哞菇有 albedo 贴图")
		if t != null:
			assert_eq((t as Texture2D).resource_path, V.BROWN_MOOSHROOM_TEX,
				"albedo 同步棕贴图")
	e.set("_invuln", 0)
	e.damage(LIGHTNING_DMG, {"kind": &"lightning"})
	assert_eq(String(e.data.get("variant", "")), "red", "再击转回红")
	assert_eq(String(e.data.get("texture_path", "x")), "", "回红恢复原贴图")

func test_lightning_converts_villager_to_witch_in_place() -> void:
	_register_villager_def()
	var pos := Vector3(10.5, 0.1, 6.5)
	var v := Mc.entities.spawn(&"minecraft:villager", pos, {"persistent": true})
	assert_ne(v, null, "村民生成（测试夹具 def）")
	if v == null:
		return
	v.damage(LIGHTNING_DMG, {"kind": &"lightning"})
	var witch: McEntity = null
	var villager_left := false
	for other_v in Mc.entities.all():
		var other := other_v as McEntity
		if other == null or other.def == null:
			continue
		if other.def.id == &"minecraft:witch":
			witch = other
		if other.def.id == &"minecraft:villager":
			villager_left = true
	assert_not_null(witch, "村民原地转女巫")
	assert_false(villager_left, "村民已移除")
	if witch != null:
		assert_true(bool(witch.data.get("persistent", false)), "女巫继承 persistent")
		assert_almost_eq(witch.global_position.x, pos.x, 0.05, "原位置 x")
		assert_almost_eq(witch.global_position.z, pos.z, 0.05, "原位置 z")
