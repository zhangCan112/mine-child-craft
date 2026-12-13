extends GutTest

const _MountBreed := preload("res://mc_engine/internal/mount_breed.gd")
const _MB := preload("res://mc_engine/internal/model_builder.gd")
const _Col := preload("res://mc_engine/internal/chunk_column.gd")

func before_each() -> void:
	assert_true(Mc.packs.load("res://packs/vanilla"))
	var col := _Col.new(0, 0)
	col.state = _Col._GENERATED
	Mc.world._put_column(Vector2i.ZERO, col)
	await get_tree().process_frame

func after_each() -> void:
	for e in Mc.entities.all():
		Mc.entities._forget(e)
		e.free()
	Mc.world._columns.clear()
	Mc.packs.unload(&"vanilla")

func test_animation_decimation_shrinks_tscn_and_preserves_accuracy() -> void:
	var txt := FileAccess.get_file_as_string("res://packs/vanilla/models/axolotl.tscn")
	assert_lt(txt.length(), 200000, "axolotl.tscn 无损抽稀后 < 200 KB（实测 %d）" % txt.length())
	var anim := _MB.load_json("res://packs/vanilla/models/anim/axolotl.json")
	var geo := _MB.load_json("res://packs/vanilla/models/geo/axolotl.json")
	var vis := _MB.build(&"test:ax", geo, anim, null)
	add_child_autofree(vis)
	var ap := vis.get_node("AnimationPlayer") as AnimationPlayer
	assert_true(ap.has_animation("swim"), "含 swim 动画")
	var sw := ap.get_animation("swim")
	var tracks: Dictionary = anim["animations"]["swim"]["tracks"]
	var rate := float(anim.get("sample_rate", 20))
	for ti in range(sw.get_track_count()):
		if sw.track_get_type(ti) != Animation.TYPE_ROTATION_3D:
			continue
		var pstr := String(sw.track_get_path(ti))
		var bname := pstr.get_slice("/", pstr.get_slice_count("/") - 1).to_lower()
		if not tracks.has(bname) or not (tracks[bname] as Dictionary).has("rot"):
			continue
		var frames: Array = (tracks[bname] as Dictionary)["rot"]
		for idx in [0, frames.size() / 2, frames.size() - 1]:
			var want := _MB._bedrock_basis(frames[idx] as Array).get_rotation_quaternion()
			var got: Quaternion = sw.rotation_track_interpolate(ti, float(idx) / rate)
			assert_lt(1.0 - absf(want.dot(got)), 0.001,
				"抽稀插值精度 < 1e-3（%s@%d）" % [bname, idx])

func test_zombie_natural_armor_and_baby_speed() -> void:
	for zid in [&"minecraft:zombie", &"minecraft:husk", &"minecraft:drowned", &"minecraft:zombie_villager"]:
		var z := Mc.entities.spawn(zid, Vector3(4.5, 0.1, 4.5))
		assert_ne(z, null)
		if z == null:
			continue
		assert_almost_eq(float(z.data.get("armor", 0.0)), 2.0, 0.001, "%s 具 2 点天然护甲" % zid)
		z.damage(4.0, {"kind": &"attack"})
		assert_almost_eq(float(z.health), 20.0 - 3.936, 0.01,
			"%s 4 伤经 2 护甲减为 3.936（剩余 %f）" % [zid, z.health])
	var baby_z := Mc.entities.spawn(&"minecraft:zombie", Vector3(6.5, 0.1, 4.5))
	assert_ne(baby_z, null)
	if baby_z == null:
		return
	baby_z.data.erase("baby")
	baby_z.data.erase("baby_speed_mult")
	var base_m: float = baby_z._speed_mult()
	baby_z.data["baby"] = true
	baby_z.data["baby_speed_mult"] = 1.5
	assert_almost_eq(baby_z._speed_mult(), base_m * 1.5, 0.001, "幼年僵尸 1.5 倍速生效")
	assert_false(baby_z.data.has(&"speed_mult"), "不污染 data[&speed_mult]")

func test_horse_donkey_random_mount_stats_and_polar_bear_freeze_immune() -> void:
	var p := McPlayer.new()
	add_child_autofree(p)
	var speeds: Array[float] = []
	for i in range(6):
		var h := Mc.entities.spawn(&"minecraft:horse", Vector3(4.5 + i, 0.1, 4.5))
		assert_ne(h, null)
		if h == null:
			continue
		var spd := float(h.data.get("ride_speed", 0.0))
		var jmp := float(h.data.get("jump_strength", 0.0))
		assert_between(spd, 0.225, 0.3375, "马速度区间")
		assert_between(jmp, 0.4, 0.7, "马跳跃区间")
		speeds.append(spd)
		var drv := _MountBreed.drive_vehicle(p, h, Vector2(1, 0), true, false)
		assert_almost_eq(drv.x, spd, 0.0001, "驱动速度 = 个体 ride_speed")
		assert_almost_eq(drv.y, jmp, 0.0001, "跳跃初速 = 个体 jump_strength")
	var distinct := false
	for s in speeds:
		if not is_equal_approx(s, speeds[0]):
			distinct = true
	assert_true(distinct, "多匹马具有不同个体速度")
	var d := Mc.entities.spawn(&"minecraft:donkey", Vector3(4.5, 0.1, 8.5))
	assert_ne(d, null)
	if d != null:
		assert_almost_eq(float(d.data.get("ride_speed", 0.0)), 0.175, 0.001, "驴固定速度 0.175")
		assert_almost_eq(float(d.data.get("jump_strength", 0.0)), 0.5, 0.001, "驴固定跳跃 0.5")
	var pb := Mc.entities.spawn(&"minecraft:polar_bear", Vector3(8.5, 0.1, 8.5))
	assert_ne(pb, null)
	if pb != null:
		assert_true(bool(pb.data.get("freeze_immune", false)), "北极熊免疫细雪冻伤")
