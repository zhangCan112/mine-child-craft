extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _ChunkView := preload("res://mc_engine/internal/chunk_view.gd")

const VANILLA := "res://packs/vanilla"
const ATLAS_JSON := "res://packs/vanilla/textures/atlas/block_atlas.json"
const GROUPS: Array = [["water_still", &"water_anim", &"water_frame"],
	["lava_still", &"lava_anim", &"lava_frame"], ["fire_0", &"fire_anim", &"fire_frame"]]

func before_each() -> void:
	_WorldReset.reset_all(self)
	assert_true(Mc.packs.load(VANILLA), "vanilla 包载入")

func after_each() -> void:
	_WorldReset.reset_all(self)

func _meta() -> Dictionary:
	var res: Variant = load(ATLAS_JSON)
	return ((res as JSON).data as Dictionary)["_meta"] as Dictionary

func _frame(name: StringName) -> float:
	return float(Mc.world.block_material.get_shader_parameter(name))

func test_atlas_is_512_grid_32_with_headroom() -> void:
	var meta := _meta()
	assert_eq(int(meta["size"]), 512, "图集 512×512")
	assert_eq(int(meta["grid"]), 32, "grid = 32（1024 槽）")
	assert_true(int(meta["slots"]) <= 1024, "占用槽数 ≤ 1024（实测 %d）" % int(meta["slots"]))
	assert_gte(1024 - int(meta["slots"]), 400, "余量 ≥ 400 槽（结构模板方块进图集后占 332 槽；传送门/红石 11 块 + 下界传送门 32 帧动画后占 433 槽；红石输入与输出元件 41 块后占 500 槽；感应类元件 9 块后占 536 槽）")
	var tex: Texture2D = Mc.world.block_material.get_shader_parameter(&"atlas")
	assert_eq(tex.get_width(), 512, "注入贴图宽 512")
	assert_eq(tex.get_height(), 512, "注入贴图高 512")
	assert_eq(int(Mc.world.block_material.get_meta(&"atlas_grid", 0)), 32, "atlas_grid meta = 32")

func test_three_animation_groups_armed_together() -> void:
	var anim: Dictionary = _meta()["anim"]
	var grid := int(_meta()["grid"])
	var mat: ShaderMaterial = Mc.world.block_material
	for g: Array in GROUPS:
		assert_true(anim.has(g[0]), "%s 在图集动画元数据中" % g[0])
		var a: Dictionary = anim[g[0]]
		var cell0 := int(a["cell0"])
		var v: Vector4 = mat.get_shader_parameter(g[1])
		assert_almost_eq(v.x, float(cell0 % grid) / float(grid), 0.0001, "%s 首帧格 u" % g[0])
		assert_almost_eq(v.y, float(cell0 / grid) / float(grid), 0.0001, "%s 首帧格 v" % g[0])
		assert_almost_eq(v.z, 1.0 / float(grid), 0.0001, "%s 格边长 = 1/32" % g[0])
		assert_almost_eq(v.w, float(int(a["cols"])), 0.0001, "%s 帧布局列数 = %d" % [g[0], int(a["cols"])])
		assert_false(v == Vector4.ZERO, "%s 动画已启用（非零 rect）" % g[0])
		assert_eq(int(a["frames"]), 32 if g[0] != "lava_still" else 38, "%s 帧数" % g[0])

func test_frames_of_water_lava_fire_advance_together() -> void:
	for g: Array in GROUPS:
		assert_almost_eq(_frame(g[2]), 0.0, 0.0001, "%s 开局帧 0" % g[0])
	Mc.clock.tick.emit(1)
	assert_almost_eq(_frame(&"water_frame"), 0.0, 0.0001, "tick 1：水 frametime 2 → 帧 0")
	assert_almost_eq(_frame(&"lava_frame"), 0.0, 0.0001, "tick 1：岩浆 frametime 2 → 帧 0")
	assert_almost_eq(_frame(&"fire_frame"), 1.0, 0.0001, "tick 1：火焰 frametime 1 → 帧 1")
	Mc.clock.tick.emit(2)
	assert_almost_eq(_frame(&"water_frame"), 1.0, 0.0001, "tick 2：水 → 帧 1")
	assert_almost_eq(_frame(&"lava_frame"), 1.0, 0.0001, "tick 2：岩浆 → 帧 1")
	assert_almost_eq(_frame(&"fire_frame"), 2.0, 0.0001, "tick 2：火焰 → 帧 2")
	Mc.clock.tick.emit(3)
	assert_almost_eq(_frame(&"water_frame"), 1.0, 0.0001, "tick 3：水非 frametime 倍数 → 不变")
	assert_almost_eq(_frame(&"fire_frame"), 3.0, 0.0001, "tick 3：火焰 → 帧 3")
	for n in range(4, 34):
		Mc.clock.tick.emit(n)
	assert_almost_eq(_frame(&"water_frame"), 16.0, 0.0001, "tick 33：水 16 步 → 帧 16")
	assert_almost_eq(_frame(&"lava_frame"), 16.0, 0.0001, "tick 33：岩浆 16 步 → 帧 16")
	assert_almost_eq(_frame(&"fire_frame"), 1.0, 0.0001, "tick 33：火焰 33 步 mod 32 → 帧 1（回绕）")

func test_unload_resets_every_group() -> void:
	Mc.clock.tick.emit(4)
	var mat: ShaderMaterial = Mc.world.block_material
	assert_true(Mc.packs.unload(&"vanilla"))
	for g: Array in GROUPS:
		assert_eq(mat.get_shader_parameter(g[1]), Vector4.ZERO, "unload → %s 复位（无动画）" % g[0])
		assert_almost_eq(float(mat.get_shader_parameter(g[2])), 0.0, 0.0001, "unload → %s 帧归零" % g[0])
	Mc.clock.tick.emit(6)
	for g: Array in GROUPS:
		assert_almost_eq(float(mat.get_shader_parameter(g[2])), 0.0, 0.0001, "unload 后时钟不再驱动 %s" % g[0])

func test_translucent_material_shares_all_groups() -> void:
	var mat: ShaderMaterial = Mc.world.block_material
	var view := _ChunkView.new()
	add_child_autofree(view)
	view._translucent_material()
	var tm: ShaderMaterial = _ChunkView._trans_mat
	for g: Array in GROUPS:
		assert_eq(tm.get_shader_parameter(g[1]), mat.get_shader_parameter(g[1]), "半透明材质同步 %s rect" % g[0])
	assert_eq(tm.get_shader_parameter(&"biome_lut"), mat.get_shader_parameter(&"biome_lut"), "半透明材质同步群系查找表")
	Mc.clock.tick.emit(2)
	assert_almost_eq(float(tm.get_shader_parameter(&"water_frame")), 0.0, 0.0001, "包推进帧后、世界同步前半透明仍 0")
	Mc.world._sync_shared_materials(2)
	assert_almost_eq(float(tm.get_shader_parameter(&"water_frame")), 1.0, 0.0001, "世界每刻同步后半透明水帧 = 1")
	assert_almost_eq(float(tm.get_shader_parameter(&"fire_frame")), 1.0, 0.0001, "半透明火焰帧 = 1（仅 tick 2 一步）")

func test_translucent_material_resyncs_on_take() -> void:
	var view := _ChunkView.new()
	add_child_autofree(view)
	var tm: ShaderMaterial = view._translucent_material()
	assert_eq(tm, _ChunkView._trans_mat, "半透明材质是进程内单例")
	var mat: ShaderMaterial = Mc.world.block_material
	mat.set_shader_parameter(&"water_frame", 7.0)
	mat.set_shader_parameter(&"lava_anim", Vector4(0.25, 0.5, 0.03125, 3.0))
	var tm2: ShaderMaterial = view._translucent_material()
	assert_almost_eq(float(tm2.get_shader_parameter(&"water_frame")), 7.0, 0.0001, "取用即同步：不必等下一刻")
	assert_eq(tm2.get_shader_parameter(&"lava_anim"), Vector4(0.25, 0.5, 0.03125, 3.0), "取用即同步：动画 rect")

func _anim_uv(uv: Vector2, a: Vector4, frame: float) -> Vector2:
	var rel := uv - Vector2(a.x, a.y)
	if a.z > 0.0 and rel.x >= 0.0 and rel.y >= 0.0 and rel.x < a.z and rel.y < a.z:
		var col: float = frame - a.w * floorf(frame / a.w)
		var row: float = floorf(frame / a.w)
		return Vector2(a.x, a.y) + Vector2(col, row) * a.z + rel
	return uv

func test_every_frame_maps_into_its_own_atlas_cell() -> void:
	var meta := _meta()
	var grid := int(meta["grid"])
	var cs := 1.0 / float(grid)
	var anim: Dictionary = meta["anim"]
	var first_rect := Vector4.ZERO
	var first_origin := Vector2.ZERO
	for g: Array in GROUPS:
		var a: Dictionary = anim[g[0]]
		var cell0 := int(a["cell0"])
		var frames := int(a["frames"])
		var cols := float(int(a["cols"]))
		var rect := Vector4(float(cell0 % grid) * cs, float(cell0 / grid) * cs, cs, cols)
		if first_rect == Vector4.ZERO:
			first_rect = rect
			first_origin = Vector2(rect.x, rect.y)
		var origin := Vector2(rect.x, rect.y)
		var seen: Dictionary = {}
		for k in range(frames):
			var cell := -1
			for rel: Vector2 in [Vector2(0.001, 0.001), Vector2(cs, cs) * 0.5, Vector2(cs, cs) - Vector2(0.001, 0.001)]:
				var uv := _anim_uv(origin + rel, rect, float(k))
				var cx := int(floor(uv.x / cs))
				var cy := int(floor(uv.y / cs))
				assert_true(cx >= 0 and cx < grid and cy >= 0 and cy < grid, "%s 帧 %d 落在图集内" % [g[0], k])
				var c2 := cx + cy * grid
				if cell < 0:
					cell = c2
				assert_eq(c2, cell, "%s 帧 %d 整格像素同格" % [g[0], k])
				assert_true(absf((uv.x - origin.x) - rel.x - float(k % int(cols)) * cs) < 0.0001, "%s 帧 %d 格内偏移保持" % [g[0], k])
			assert_eq(cell, cell0 + (k % int(cols)) + int(k / int(cols)) * grid, "%s 帧 %d 格 = 首帧格 + (k mod cols, k / cols)" % [g[0], k])
			seen[cell] = true
		assert_eq(seen.size(), frames, "%s 各帧格互不相同" % g[0])
	var outside := _anim_uv(Vector2(first_origin.x + cs * 2.0, first_origin.y), first_rect, 5.0)
	assert_almost_eq(outside.x, first_origin.x + cs * 2.0, 0.0001, "首帧格外的片元不动")

func test_static_faces_keep_first_frame_cell() -> void:
	var anim: Dictionary = _meta()["anim"]
	var grid := int(_meta()["grid"])
	var res: Variant = load(ATLAS_JSON)
	var map: Dictionary = (res as JSON).data
	var lava: Dictionary = map["minecraft:lava"]
	var fire: Dictionary = map["minecraft:fire"]
	for slot: Array in [["side", lava], ["top", lava], ["cross", fire]]:
		var rect: Array = (slot[1] as Dictionary)[slot[0]]
		var cell := int(round(float(rect[0]) * 512.0 / 16.0)) + int(round(float(rect[1]) * 512.0 / 16.0)) * grid
		var name := "lava_still" if slot[0] != "cross" else "fire_0"
		assert_eq(cell, int((anim[name] as Dictionary)["cell0"]), "%s %s 面指向 %s 首帧格" % [name, slot[0], name])
