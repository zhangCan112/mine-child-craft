extends GutTest

const PN := preload("res://tests/unit/fixtures/plain_night.gd")
const FX := preload("res://tests/unit/fixtures/goal_fixture.gd")
const V := preload("res://packs/vanilla/mob_variants.gd")

const ARROW_SCENE := "res://packs/vanilla/models/arrow.tscn"

const SHEEP_16: Array = ["white", "light_gray", "gray", "black", "brown", "pink",
	"red", "orange", "yellow", "lime", "green", "cyan", "light_blue", "blue",
	"purple", "magenta"]

const SHEEP_NATURAL_6: Array = ["white", "light_gray", "gray", "black", "brown", "pink"]

const DEFS: Array[String] = [
	"res://packs/vanilla/entities/tropical_fish.tres",
	"res://packs/vanilla/entities/sheep.tres",
	"res://packs/vanilla/entities/wolf.tres",
	"res://packs/vanilla/entities/bee.tres",
	"res://packs/vanilla/entities/axolotl.tres",
	"res://packs/vanilla/entities/parrot.tres",
	"res://packs/vanilla/entities/frog.tres",
	"res://packs/vanilla/entities/fox.tres",
	"res://packs/vanilla/entities/rabbit.tres",
	"res://packs/vanilla/entities/horse.tres",
	"res://packs/vanilla/entities/creeper.tres",
	"res://packs/vanilla/entities/spider.tres",
	"res://packs/vanilla/entities/llama_spit.tres",
	"res://packs/vanilla/entities/splash_potion.tres",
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

func _tint_eq(t_v: Variant, want: Array, msg := "") -> void:
	assert_true(t_v is Array, "%s tint 为数组" % msg)
	if not (t_v is Array):
		return
	var t := t_v as Array
	assert_eq(t.size(), 3, "%s tint 3 分量" % msg)
	if t.size() != 3:
		return
	for i in 3:
		assert_almost_eq(float(t[i]), float(want[i]), 0.001, "%s tint[%d]" % [msg, i])

func _part_tint_eq(e: McEntity, want: Array, msg := "") -> void:
	var pt_v: Variant = e.data.get("part_tint")
	assert_true(pt_v is Dictionary, "%s part_tint 为字典" % msg)
	if not (pt_v is Dictionary):
		return
	var wool_v: Variant = (pt_v as Dictionary).get("wool", null)
	_tint_eq(wool_v, want, "%s 羊毛层" % msg)

func _variant_in(e: McEntity, table: Dictionary, msg := "") -> void:
	assert_true(e.data.has("variant"), "%s 写 variant" % msg)
	assert_true(e.data.has("tint"), "%s 写 tint" % msg)
	var key := String(e.data.get("variant", ""))
	assert_true(table.has(key), "%s variant「%s」在表内" % [msg, key])
	if not table.has(key):
		return
	_tint_eq(e.data.get("tint"), table[key], "%s/%s" % [msg, key])

func _tex_eq(e: McEntity, want: String, msg := "") -> void:
	assert_eq(String(e.data.get("texture_path", "x")), want, "%s texture_path" % msg)

func _axolotl_tex_eq(e: McEntity, msg := "") -> void:
	_tex_eq(e, String(V.AXOLOTL_TEXES.get(String(e.data.get("variant", "lucy")), "")), msg)

func _parrot_tex_eq(e: McEntity, msg := "") -> void:
	_tex_eq(e, String(V.PARROT_TEXES.get(String(e.data.get("variant", "red_blue")), "")), msg)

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

func _scan_visual(n: Node, mat_ids: Dictionary, bad_meshes: Array, counter: Dictionary) -> void:
	if n == null:
		return
	for c in n.get_children():
		var mi := c as MeshInstance3D
		if mi != null:
			counter["meshes"] = int(counter.get("meshes", 0)) + 1
			var mesh := mi.mesh
			if mesh != null and (mesh as Mesh).get_surface_count() != 1:
				bad_meshes.append(String(mi.name))
			if not bool(mi.get_meta(&"emissive", false)) \
					and mi.material_override is StandardMaterial3D:
				mat_ids[(mi.material_override as Material).get_instance_id()] = true
		_scan_visual(c, mat_ids, bad_meshes, counter)

func test_tropical_fish_22_presets_and_tint_applied() -> void:
	assert_eq(V.TROPICAL_PRESETS.size(), 22, "恰 22 种原版热带鱼预设")
	var names := {}
	for p_v in V.TROPICAL_PRESETS:
		var p := p_v as Dictionary
		var key := String(p.get("name", ""))
		assert_true(key != "", "预设名非空")
		assert_false(names.has(key), "预设名唯一（%s）" % key)
		names[key] = true
		var t_v: Variant = p.get("tint", null)
		assert_true(t_v is Array and (t_v as Array).size() == 3, "%s tint 3 分量" % key)
		if not (t_v is Array):
			continue
		var t := t_v as Array
		var in_range := true
		for c_v in t:
			var c := float(c_v)
			in_range = in_range and c > 0.0 and c <= 1.0
		assert_true(in_range, "%s tint 分量在 (0,1]" % key)
		var r := float(t[0])
		var g := float(t[1])
		var b := float(t[2])
		assert_false(r > 0.95 and g > 0.95 and b > 0.95, "%s 非惨白" % key)
		assert_false(absf(r - g) < 0.01 and absf(g - b) < 0.01, "%s 非灰度" % key)
	var e := _spawn_ok(&"minecraft:tropical_fish", Vector3(7.5, 0.5, 7.5))
	if e == null:
		return
	assert_true(e.data.has("variant"), "生成即写 variant")
	assert_true(e.data.has("tint"), "生成即写 tint")
	var picked := String(e.data.get("variant", ""))
	assert_true(names.has(picked), "variant「%s」在预设表" % picked)
	_tint_eq(e.data.get("tint"), V.tropical_tint(picked), "预设 %s" % picked)
	var m := _find_mat(e._visual)
	assert_true(m is StandardMaterial3D, "热带鱼单材质可取")
	if m == null:
		return
	e._apply_mats()
	var ac := m.albedo_color
	assert_false(is_equal_approx(ac.r, 1.0) and is_equal_approx(ac.g, 1.0) \
		and is_equal_approx(ac.b, 1.0), "albedo 响应 tint 后非原白")
	var wt := e.data.get("tint") as Array
	if wt == null or wt.size() != 3:
		return
	var k := ac.r / float(wt[0])
	assert_almost_eq(ac.g, float(wt[1]) * k, 0.02, "albedo.g ∝ tint.g")
	assert_almost_eq(ac.b, float(wt[2]) * k, 0.02, "albedo.b ∝ tint.b")

func test_creeper_swell_flash_pure_white() -> void:
	var e := _spawn_ok(&"minecraft:creeper", Vector3(8.5, 0.1, 8.5))
	if e == null:
		return
	assert_false(e.data.has("variant"), "苦力怕不吃变体数据")
	assert_false(e.data.has("tint"), "苦力怕不吃 tint")
	var m := _find_mat(e._visual)
	assert_true(m is StandardMaterial3D, "苦力怕单材质可取")
	if m == null:
		return
	e.data["swell_flash"] = true
	e._apply_mats()
	assert_true(m.albedo_color.r > 1.5, "闪白 r > 1.5（实测 %f）" % m.albedo_color.r)
	assert_true(m.albedo_color.g > 1.5, "闪白 g > 1.5")
	assert_true(m.albedo_color.b > 1.5, "闪白 b > 1.5")
	e.data["swell_flash"] = false
	e._apply_mats()
	assert_true(m.albedo_color.r <= 1.0, "复原后 r ≤ 1")

func test_sheep_16_colors_and_set_color() -> void:
	assert_eq(V.SHEEP_COLORS.size(), 16, "羊毛 16 色表完整")
	for key_v in SHEEP_16:
		assert_true(V.SHEEP_COLORS.has(String(key_v)), "色表含 %s" % String(key_v))
	var e := _spawn_ok(&"minecraft:sheep", Vector3(4.5, 0.1, 4.5))
	if e == null:
		return
	assert_true(V.set_sheep_color(e, "blue"), "set_sheep_color blue 成功")
	assert_eq(String(e.data.get("sheep_color", "")), "blue", "sheep_color 写入")
	assert_eq(String(e.data.get("variant", "")), "blue", "variant 同步")
	assert_false(e.data.has("tint"), "绵羊不再吃整体验色")
	_part_tint_eq(e, V.SHEEP_COLORS["blue"], "blue")
	assert_true(V.set_sheep_color(e, "white"), "切回 white")
	_part_tint_eq(e, [1.0, 1.0, 1.0], "white 保持羊毛原白")
	assert_false(V.set_sheep_color(e, "chartreuse"), "非法色返回 false")
	var census := {}
	for i in 200:
		var s := Mc.entities.spawn(&"minecraft:sheep",
			Vector3(4.5 + (i % 10) * 0.2, 0.1, 4.5 + floori(i / 10.0) * 0.2))
		if s == null:
			continue
		var col := String(s.data.get("sheep_color", ""))
		assert_true(SHEEP_NATURAL_6.has(col), "自然色「%s」在自然分布内" % col)
		assert_eq(String(s.data.get("variant", "")), col, "variant 与 sheep_color 一致")
		assert_false(s.data.has("tint"), "自然 %s 不吃整体验色" % col)
		_part_tint_eq(s, V.SHEEP_COLORS.get(col, [0.0, 0.0, 0.0]), "自然 %s" % col)
		census[col] = int(census.get(col, 0)) + 1
	var white := int(census.get("white", 0))
	assert_true(white > 120, "白羊自然占比过半（实测 %d/200）" % white)
	for col_v in SHEEP_NATURAL_6:
		var other := String(col_v)
		if other != "white":
			assert_true(white > int(census.get(other, 0)), "white 多于 %s" % other)

func test_axolotl_parrot_frog_fox_rabbit_horse_variants() -> void:
	assert_eq(V.AXOLOTL_VARIANTS.size(), 5, "美西螈 5 色")
	for key_v in ["lucy", "wild", "gold", "cyan", "blue"]:
		assert_true(V.AXOLOTL_VARIANTS.has(String(key_v)), "美西螈含 %s" % String(key_v))
	assert_eq(V.PARROT_VARIANTS.size(), 5, "鹦鹉 5 色")
	assert_eq(V.FROG_VARIANTS.size(), 3, "青蛙 3 群系色")
	for key_v in ["temperate", "cold", "warm"]:
		assert_true(V.FROG_VARIANTS.has(String(key_v)), "青蛙含 %s" % String(key_v))
	assert_eq(V.FOX_VARIANTS.size(), 2, "狐狸 2 型")
	assert_eq(V.RABBIT_VARIANTS.size(), 6, "兔子 6 色")
	assert_eq(V.HORSE_VARIANTS.size(), 7, "马 7 毛色")
	for key_v in ["white", "creamy", "chestnut", "brown", "black", "gray", "dark_brown"]:
		assert_true(V.HORSE_VARIANTS.has(String(key_v)), "马含 %s" % String(key_v))
	Mc.world.set_biome(Vector3i(1, 0, 1), &"minecraft:snowy_plains")
	var ax := _spawn_ok(&"minecraft:axolotl", Vector3(1.5, 0.1, 1.5))
	if ax != null:
		var axk := String(ax.data.get("variant", ""))
		assert_true(["lucy", "wild", "gold", "cyan", "blue"].has(axk),
			"美西螈 variant「%s」在 5 色内" % axk)
		_axolotl_tex_eq(ax, "美西螈 %s 真贴图" % axk)
	var frog_cold := _spawn_ok(&"minecraft:frog", Vector3(2.5, 0.1, 1.5))
	if frog_cold != null:
		assert_eq(String(frog_cold.data.get("variant", "")), "cold", "寒冷群系青蛙 cold")
		_tex_eq(frog_cold, V.FROG_COLD_TEX, "cold 真贴图")
	Mc.world.set_biome(Vector3i(1, 0, 1), &"minecraft:desert")
	var frog_warm := _spawn_ok(&"minecraft:frog", Vector3(1.5, 0.1, 2.5))
	if frog_warm != null:
		assert_eq(String(frog_warm.data.get("variant", "")), "warm", "炎热群系青蛙 warm")
		_tex_eq(frog_warm, V.FROG_WARM_TEX, "warm 真贴图")
	Mc.world.set_biome(Vector3i(1, 0, 1), &"minecraft:plains")
	var frog_tem := _spawn_ok(&"minecraft:frog", Vector3(1.5, 0.1, 3.5))
	if frog_tem != null:
		assert_eq(String(frog_tem.data.get("variant", "")), "temperate", "温带青蛙 temperate")
		_tex_eq(frog_tem, "", "temperate 默认贴图")
	var fox_red := _spawn_ok(&"minecraft:fox", Vector3(2.5, 0.1, 2.5))
	if fox_red != null:
		assert_eq(String(fox_red.data.get("variant", "")), "red", "温带红狐")
		_tex_eq(fox_red, "", "red 狐默认贴图")
	Mc.world.set_biome(Vector3i(9, 0, 9), &"minecraft:desert")
	var rabbit_gold := _spawn_ok(&"minecraft:rabbit", Vector3(8.5, 0.1, 8.5))
	if rabbit_gold != null:
		assert_eq(String(rabbit_gold.data.get("variant", "")), "gold", "沙漠金兔")
		_tint_eq(rabbit_gold.data.get("tint"), V.RABBIT_VARIANTS["gold"], "gold")
	Mc.world.set_biome(Vector3i(9, 0, 9), &"minecraft:snowy_plains")
	var fox_snow := _spawn_ok(&"minecraft:fox", Vector3(8.5, 0.1, 9.5))
	if fox_snow != null:
		assert_eq(String(fox_snow.data.get("variant", "")), "snow", "雪原雪狐")
		_tex_eq(fox_snow, V.SNOW_FOX_TEX, "雪狐真贴图")
	var rabbit_white := _spawn_ok(&"minecraft:rabbit", Vector3(9.5, 0.1, 9.5))
	if rabbit_white != null:
		assert_eq(String(rabbit_white.data.get("variant", "")), "white", "雪原白兔")
		_tint_eq(rabbit_white.data.get("tint"), V.RABBIT_VARIANTS["white"], "white")
	Mc.world.set_biome(Vector3i(9, 0, 9), &"minecraft:plains")
	var rabbit_tem := _spawn_ok(&"minecraft:rabbit", Vector3(10.5, 0.1, 9.5))
	if rabbit_tem != null:
		_variant_in(rabbit_tem, V.RABBIT_VARIANTS, "rabbit")
	var parrot := _spawn_ok(&"minecraft:parrot", Vector3(12.5, 0.1, 12.5))
	if parrot != null:
		var pk := String(parrot.data.get("variant", ""))
		assert_true(["red_blue", "blue", "green", "cyan", "gray"].has(pk),
			"鹦鹉 variant「%s」在 5 色内" % pk)
		_parrot_tex_eq(parrot, "鹦鹉 %s 真贴图" % pk)
	var horse := _spawn_ok(&"minecraft:horse", Vector3(13.5, 0.1, 12.5))
	if horse != null:
		_variant_in(horse, V.HORSE_VARIANTS, "horse")
	var seen := {}
	for i in 20:
		var h := Mc.entities.spawn(&"minecraft:horse", Vector3(13.5, 0.1, 12.5))
		if h != null:
			seen[String(h.data.get("variant", ""))] = true
	assert_true(seen.size() >= 2, "马毛色随机分布（实测 %d 种）" % seen.size())

func test_wolf_and_bee_mood_visual_tints() -> void:
	var p := FX.make_player(self, Vector3(14.5, 0.1, 14.5))
	assert_ne(p, null, "玩家夹具")
	var wolf := _spawn_ok(&"minecraft:wolf", Vector3(4.5, 0.1, 4.5))
	if wolf == null:
		return
	assert_false(bool(wolf.data.get("tamed", false)), "初始野生")
	V.sync_mood_tint(wolf)
	assert_eq(String(wolf.data.get("mood", "")), "wild", "野生狼 mood")
	_tex_eq(wolf, "", "野生狼默认 wolf.png")
	assert_false(wolf.data.has("tint"), "狼不再吃整体验色")
	wolf.data["target"] = p
	V.sync_mood_tint(wolf)
	assert_eq(String(wolf.data.get("mood", "")), "angry", "狼发怒 mood")
	_tex_eq(wolf, V.WOLF_ANGRY_TEX, "发怒真贴图")
	wolf.data.erase("target")
	wolf.data["tamed"] = true
	V.sync_mood_tint(wolf)
	assert_eq(String(wolf.data.get("mood", "")), "tamed", "狼驯服 mood")
	_tex_eq(wolf, V.WOLF_TAME_RED_TEX, "驯服红项圈真贴图")
	assert_eq(String(wolf.data.get("collar_color", "")), "red", "项圈预设红")
	wolf.data.erase("tamed")
	V.sync_mood_tint(wolf)
	_tex_eq(wolf, "", "退回野生")
	var bee := _spawn_ok(&"minecraft:bee", Vector3(6.5, 0.1, 4.5))
	if bee == null:
		return
	V.sync_mood_tint(bee)
	assert_eq(String(bee.data.get("mood", "")), "calm", "平静蜂 mood")
	_tex_eq(bee, "", "平静蜂默认 bee.png")
	bee.data["target"] = p
	V.sync_mood_tint(bee)
	assert_eq(String(bee.data.get("mood", "")), "angry", "蜂发怒 mood")
	_tex_eq(bee, V.BEE_ANGRY_TEX, "蜂怒真贴图")
	bee.data.erase("target")
	bee.data["has_nectar"] = true
	V.sync_mood_tint(bee)
	assert_eq(String(bee.data.get("mood", "")), "nectar", "采粉 mood")
	_tex_eq(bee, V.BEE_NECTAR_TEX, "花粉真贴图")
	bee.data["target"] = p
	V.sync_mood_tint(bee)
	assert_eq(String(bee.data.get("mood", "")), "angry_nectar", "怒蜂采粉 mood")
	_tex_eq(bee, V.BEE_ANGRY_NECTAR_TEX, "怒蜂花粉真贴图")
	bee.data.erase("target")
	bee.data.erase("has_nectar")
	V.sync_mood_tint(bee)
	_tex_eq(bee, "", "蜂复原")
	wolf.data["target"] = p
	await PN.ticks(self, 12)
	assert_eq(String(wolf.data.get("mood", "")), "angry", "时钟轻扫描同步狼怒 mood")
	_tex_eq(wolf, V.WOLF_ANGRY_TEX, "时钟同步发怒真贴图")

func test_projectiles_llama_spit_and_splash_potion_visuals() -> void:
	var spit := load("res://packs/vanilla/entities/llama_spit.tres") as McEntityDef
	assert_ne(spit, null, "llama_spit def")
	if spit == null:
		return
	assert_true(spit.visual != null, "llama_spit 有独立视觉场景")
	if spit.visual != null:
		assert_ne(spit.visual.resource_path, ARROW_SCENE, "llama_spit 不再借 arrow.tscn")
	var potion := load("res://packs/vanilla/entities/splash_potion.tres") as McEntityDef
	assert_ne(potion, null, "splash_potion def")
	if potion == null:
		return
	assert_true(potion.visual != null, "splash_potion 有独立瓶身场景")
	if potion.visual != null:
		assert_ne(potion.visual.resource_path, ARROW_SCENE, "瓶身非 arrow.tscn")
	var cases := {
		"minecraft:slowness": [0.55, 0.68, 0.85],
		"minecraft:poison": [0.35, 0.88, 0.28],
		"minecraft:weakness": [0.50, 0.48, 0.56],
	}
	var seen := {}
	for id_v in cases:
		var id := String(id_v)
		var e := Mc.entities.spawn(&"minecraft:splash_potion", Vector3(4.5, 3.5, 4.5),
			{"effects": [{"id": id, "duration": 100, "amplifier": 0}]})
		assert_ne(e, null, "药水瓶生成 %s" % id)
		if e == null:
			continue
		_tint_eq(e.data.get("tint"), cases[id_v], id)
		seen[str(e.data.get("tint"))] = true
		assert_true(e._visual != null, "药水瓶有视觉节点")
	var plain := Mc.entities.spawn(&"minecraft:splash_potion", Vector3(6.5, 3.5, 4.5), {})
	assert_ne(plain, null, "瞬伤药水生成")
	if plain != null:
		_tint_eq(plain.data.get("tint"), [0.78, 0.16, 0.22], "瞬伤暗酒红")
		seen[str(plain.data.get("tint"))] = true
	assert_eq(seen.size(), 4, "迟缓/剧毒/虚弱/瞬伤染出 4 种不同颜色")
	var spit_e := Mc.entities.spawn(&"minecraft:llama_spit", Vector3(8.5, 3.5, 4.5), {})
	assert_ne(spit_e, null, "llama_spit 生成")
	if spit_e != null:
		var has_mesh := false
		for mi in spit_e.find_children("*", "MeshInstance3D", true, false):
			has_mesh = true
			break
		assert_true(has_mesh, "llama_spit 有投射网格")

func test_single_material_and_single_surface_invariant() -> void:
	for fid_v in ["tropical_fish", "sheep", "wolf", "bee", "axolotl", "parrot",
			"frog", "fox", "rabbit", "horse", "spider"]:
		var fid := String(fid_v)
		var e := Mc.entities.spawn(StringName("minecraft:" + fid), Vector3(4.5, 0.1, 4.5))
		assert_ne(e, null, "%s 生成" % fid)
		if e == null or e._visual == null:
			continue
		var mat_ids := {}
		var bad_meshes: Array = []
		var counter := {}
		_scan_visual(e._visual, mat_ids, bad_meshes, counter)
		assert_true(int(counter.get("meshes", 0)) > 0, "%s 有网格骨骼" % fid)
		assert_true(bad_meshes.is_empty(),
			"%s 每骨骼单 Surface（坏：%s）" % [fid, str(bad_meshes)])
		var want_mats := 2 if fid == "sheep" else 1
		assert_eq(mat_ids.size(), want_mats,
			"%s 非发光材质份数（实测 %d）" % [fid, mat_ids.size()])
		if fid == "spider":
			assert_not_null(e._visual.find_child("emissive_eyes_mesh", true, false),
				"spider 带发光眼节点（发光材质不计入单材质红线）")

func test_payload_variant_and_neutral_species_guard() -> void:
	var z := _spawn_ok(&"minecraft:zombie", Vector3(4.5, 0.1, 4.5))
	if z != null:
		assert_false(z.data.has("variant"), "僵尸不抽变体")
		assert_false(z.data.has("tint"), "僵尸不吃 tint")
	var fish := _spawn_ok(&"minecraft:tropical_fish", Vector3(5.5, 0.1, 4.5),
		{"variant": "blue_dory"})
	if fish != null:
		assert_eq(String(fish.data.get("variant", "")), "blue_dory", "payload variant 不被重抽")
		_tint_eq(fish.data.get("tint"), V.tropical_tint("blue_dory"), "payload variant 带出预设 tint")
	var potion := Mc.entities.spawn(&"minecraft:splash_potion", Vector3(6.5, 3.5, 4.5),
		{"effects": [
			{"id": "minecraft:poison", "duration": 10, "amplifier": 0},
			{"id": "minecraft:slowness", "duration": 10, "amplifier": 0},
		]})
	assert_ne(potion, null, "混合效果药水生成")
	if potion != null:
		_tint_eq(potion.data.get("tint"), [0.55, 0.68, 0.85], "迟缓优先于剧毒")
	var ax := _spawn_ok(&"minecraft:axolotl", Vector3(7.5, 0.1, 4.5), {"variant": "gold"})
	if ax != null:
		assert_eq(String(ax.data.get("variant", "")), "gold", "美西螈 payload variant 保留")
		_tex_eq(ax, V.AXOLOTL_GOLD_TEX, "gold 真贴图带出")
