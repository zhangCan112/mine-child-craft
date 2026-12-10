extends Node

const _Builder := preload("res://mc_engine/internal/model_builder.gd")
const _TEX := {
	"zombie": "res://packs/vanilla/textures/entity/zombie/zombie.png",
	"creeper": "res://packs/vanilla/textures/entity/creeper/creeper.png",
	"player": "res://packs/vanilla/textures/entity/player/wide/steve.png",
	"zombie_villager": "res://packs/vanilla/textures/entity/zombie_villager/zombie_villager.png",
	"husk": "res://packs/vanilla/textures/entity/zombie/husk.png",
	"drowned": "res://packs/vanilla/textures/entity/zombie/drowned.png",
	"skeleton": "res://packs/vanilla/textures/entity/skeleton/skeleton.png",
	"stray": "res://packs/vanilla/textures/entity/skeleton/stray.png",
	"bogged": "res://packs/vanilla/textures/entity/skeleton/bogged.png",
	"spider": "res://packs/vanilla/textures/entity/spider/spider.png",
	"enderman": "res://packs/vanilla/textures/entity/enderman/enderman.png",
	"witch": "res://packs/vanilla/textures/entity/witch.png",
	"slime": "res://packs/vanilla/textures/entity/slime/slime.png",
	"phantom": "res://packs/vanilla/textures/entity/phantom.png",
	"creaking": "res://packs/vanilla/textures/entity/creaking/creaking.png",
	"cow": "res://packs/vanilla/textures/entity/cow/cow.png",
	"mooshroom": "res://packs/vanilla/textures/entity/cow/red_mooshroom.png",
	"pig": "res://packs/vanilla/textures/entity/pig/pig.png",
	"sheep": "res://packs/vanilla/textures/entity/sheep/sheep.png",
	"chicken": "res://packs/vanilla/textures/entity/chicken.png",
	"rabbit": "res://packs/vanilla/textures/entity/rabbit/brown.png",
	"bat": "res://packs/vanilla/textures/entity/bat.png",
	"wolf": "res://packs/vanilla/textures/entity/wolf/wolf.png",
	"fox": "res://packs/vanilla/textures/entity/fox/fox.png",
	"llama": "res://packs/vanilla/textures/entity/llama/creamy.png",
	"polar_bear": "res://packs/vanilla/textures/entity/bear/polarbear.png",
	"goat": "res://packs/vanilla/textures/entity/goat/goat.png",
	"panda": "res://packs/vanilla/textures/entity/panda/panda.png",
	"armadillo": "res://packs/vanilla/textures/entity/armadillo.png",
	"ocelot": "res://packs/vanilla/textures/entity/cat/ocelot.png",
	"parrot": "res://packs/vanilla/textures/entity/parrot/parrot_red_blue.png",
	"horse": "res://packs/vanilla/textures/entity/horse/horse_white.png",
	"donkey": "res://packs/vanilla/textures/entity/horse/donkey.png",
	"frog": "res://packs/vanilla/textures/entity/frog/temperate_frog.png",
	"bee": "res://packs/vanilla/textures/entity/bee/bee.png",
	"cod": "res://packs/vanilla/textures/entity/fish/cod.png",
	"salmon": "res://packs/vanilla/textures/entity/fish/salmon.png",
	"tropical_fish": "res://packs/vanilla/textures/entity/fish/tropical_a.png",
	"pufferfish": "res://packs/vanilla/textures/entity/fish/pufferfish.png",
	"squid": "res://packs/vanilla/textures/entity/squid/squid.png",
	"dolphin": "res://packs/vanilla/textures/entity/dolphin.png",
	"turtle": "res://packs/vanilla/textures/entity/turtle/big_sea_turtle.png",
	"axolotl": "res://packs/vanilla/textures/entity/axolotl/axolotl_lucy.png",
}

const ALL_IDS := "zombie,zombie_villager,husk,drowned,skeleton,stray,bogged,creeper,spider,enderman,witch,slime,phantom,creaking,cow,mooshroom,pig,sheep,chicken,rabbit,bat,wolf,fox,llama,polar_bear,goat,panda,armadillo,ocelot,parrot,horse,donkey,frog,bee,cod,salmon,tropical_fish,pufferfish,squid,dolphin,turtle,axolotl"

func _ready() -> void:
	get_tree().create_timer(240.0).timeout.connect(func() -> void:
		print("MODEL_SHOT_FAIL watchdog timeout")
		get_tree().quit(2))
	var code: int = await _run()
	print("MODEL_SHOT_EXIT code=", code)
	get_tree().quit(code)

func _arg(key: String, def_v: String) -> String:
	for a in OS.get_cmdline_user_args():
		if a == "--all":
			return ALL_IDS
		if a.begins_with("--%s=" % key):
			return a.get_slice("=", 1)
	return def_v

func _fail(reason: String) -> int:
	print("MODEL_SHOT_FAIL " + reason)
	return 1

func _run() -> int:
	var ids := _arg("ids", "zombie,creeper").split(",")
	var out_dir := _arg("out", "res://test-results/models")
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.25, 0.28, 0.3)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(1, 1, 1)
	env.ambient_light_energy = 0.8
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-50, -30, 0)
	add_child(sun)
	var count := 0
	for id_v in ids:
		var sid := String(id_v).strip_edges()
		if sid.is_empty():
			continue
		var geo := _Builder.load_json("res://packs/vanilla/models/geo/%s.json" % sid)
		if geo.is_empty():
			return _fail("geo JSON 读不到 " + sid)
		var an := _Builder.load_json("res://packs/vanilla/models/anim/%s.json" % sid)
		var tex := load(_TEX[sid]) as Texture2D
		if tex == null:
			return _fail("贴图读不到 " + sid)
		var model := _Builder.build(StringName(sid), geo, an, tex)
		var anim_name := _arg("anim", "")
		var t := float(_arg("t", "0").to_float())
		if anim_name != "":
			var ap := model.get_node_or_null(NodePath("AnimationPlayer")) as AnimationPlayer
			if ap != null and ap.has_animation(anim_name) and ap.get_animation(anim_name).get_track_count() > 0:
				ap.play(anim_name)
				ap.seek(t, true, true)
			else:
				_Builder.apply_swing(model, t, 0.7)
		add_child(model)
		var cam := Camera3D.new()
		add_child(cam)
		var mid := Vector3(0, 0.9, 0)
		var d := 2.5 / sqrt(2.0)
		var eye := mid + Vector3(0, d, -d)
		cam.look_at_from_position(eye, mid, Vector3.UP)
		for i in range(4):
			await get_tree().process_frame
		await RenderingServer.frame_post_draw
		var img := get_viewport().get_texture().get_image()
		if img == null or img.is_empty():
			return _fail(sid + " 抓图为空")
		var path := ProjectSettings.globalize_path("%s/%s.png" % [out_dir, sid])
		DirAccess.make_dir_recursive_absolute(path.get_base_dir())
		if img.save_png(path) != OK:
			return _fail("PNG 存档失败 " + path)
		print("MODEL_SHOT_OK %s %dx%d" % [path, img.get_width(), img.get_height()])
		cam.free()
		model.free()
		count += 1
	if count == 0:
		return _fail("无有效 id")
	return 0
