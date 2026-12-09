## model_shot.gd — tool
## 职责：票 W7-03 契约 5 / 验收 3——三件试点截图：geo + anim JSON → model_builder 运行时懒建 →
##   相机 45° 俯视 2.5 格 + NEAREST 材质 → 抓 1280×720 PNG 存 test-results/models/<id>.png
## interface: 场景入口 tools/model_shot.tscn；user args --ids=zombie,creeper --out=res://test-results/models
##   （票 G-03：player 模型为死数据已删，缺省 ids 去掉 player；显式给 player 会因 geo 读不到而失败）
##   （偏差：票面 -s 直跑不可行——-s 编译期无 autoload，Mc 标识符编译失败，hud_shot 同款 tscn 备用路径）
## 依赖: mc_engine/internal/model_builder（tools 允许内部路径）、packs/vanilla/models + textures/entity
## 可测性: 桌面非 headless：godot --path godot --windowed --resolution 1280x720 res://tools/model_shot.tscn
##   -- --ids=zombie,creeper,player；判定 = 退出码 + PNG 留档（PO 目视：贴图不镜像、脸朝相机、无穿插）
## 禁止事项: 不改 W7-01 JSON；截图只许 DESK 单实例；不为过线改判据
extends Node

const _Builder := preload("res://mc_engine/internal/model_builder.gd")
const _TEX := {
	"zombie": "res://packs/vanilla/textures/entity/zombie/zombie.png",
	"creeper": "res://packs/vanilla/textures/entity/creeper/creeper.png",
	"player": "res://packs/vanilla/textures/entity/player/wide/steve.png",  # 票 G-03：player 模型已删，仅留贴图行（重烘后可直接用）
	# 票 W8-01 验收 3：僵尸族 4 + 骷髅族 3 贴图
	"zombie_villager": "res://packs/vanilla/textures/entity/zombie_villager/zombie_villager.png",
	"husk": "res://packs/vanilla/textures/entity/zombie/husk.png",
	"drowned": "res://packs/vanilla/textures/entity/zombie/drowned.png",
	"skeleton": "res://packs/vanilla/textures/entity/skeleton/skeleton.png",
	"stray": "res://packs/vanilla/textures/entity/skeleton/stray.png",
	"bogged": "res://packs/vanilla/textures/entity/skeleton/bogged.png",
	# 票 W8-04 验收 9：-- --all 14 敌对全图
	"spider": "res://packs/vanilla/textures/entity/spider/spider.png",
	"enderman": "res://packs/vanilla/textures/entity/enderman/enderman.png",
	"witch": "res://packs/vanilla/textures/entity/witch.png",
	"slime": "res://packs/vanilla/textures/entity/slime/slime.png",
	"phantom": "res://packs/vanilla/textures/entity/phantom.png",
	"creaking": "res://packs/vanilla/textures/entity/creaking/creaking.png",
	# 票 W9-04 契约 7：-- --all 扩到 28 被动 / 中性 / 水生（geo / 贴图 = W9-01/02/03 烘焙产物）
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
	# 看门狗：卡死 240 s 强退（tools 不受 T5 墙钟禁令）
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
	# 环境：中性底 + 环境光 + 平行光（无引擎依赖，纯表现）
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
		# R1-02 契约 ④：--anim=<名> --t=<秒> 帧序列——有轨道的动画 play + seek；
		# walk 无轨道（bedrock walk = tcos0 运行时变量，R1-02 偏差）⇒ apply_swing(phase=t, amp=0.7 rad = Java ±40°) 展示摆腿回退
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
		# 45° 俯视、距模型中部 2.5 格；模型面朝 −Z ⇒ 相机在 −Z 侧（脸朝相机，票 W7-03 验收 3）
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
