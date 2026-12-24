extends GutTest

const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")
const _Biomes := preload("res://packs/vanilla/gen/biomes_overworld.gd")
const _Structures := preload("res://packs/vanilla/gen/structures_overworld.gd")
const _Planner := preload("res://packs/vanilla/gen/structure_planner.gd")
const _Engine := preload("res://mc_engine/internal/structure_engine.gd")

const VANILLA := "res://packs/vanilla"
const SEED: int = 7
const SCAN: int = 8
const DOOR: StringName = &"minecraft:oak_door"
const _MISS_POS: Vector3i = Vector3i(-1000000, -1000000, -1000000)

var _plans: Dictionary = {}

func before_each() -> void:
	_WorldReset.reset_all(self)
	assert_true(Mc.packs.load(VANILLA), "vanilla 包载入")
	Mc.world._set_seed(SEED)

func after_each() -> void:
	_WorldReset.reset_all(self)

func _rules() -> Dictionary:
	return (load(VANILLA + "/rules/rules.json") as JSON).data

func _cfg() -> Dictionary:
	return _rules()["structure_templates"]

func _templates() -> Dictionary:
	return (load(_cfg()["source"]) as JSON).data["templates"]

func _all(kind: String) -> Array:
	if _plans.has(kind):
		return _plans[kind]
	var sp: Dictionary = _rules()["structure_spacing"][kind]
	var gen := _Structures.new()
	var height: Callable = _Structures._terrain.bind(SEED)
	var out: Array = []
	for cx in range(-SCAN, SCAN + 1):
		for cz in range(-SCAN, SCAN + 1):
			var sc: Vector2i = gen._grid_start(SEED, Vector2i(cx, cz), int(sp["spacing"]),
				int(sp["separation"]), int(sp["salt"]))
			var plan := _Planner.plan(kind, SEED, sc, _cfg(), height)
			if not plan.is_empty():
				out.append({"sc": sc, "plan": plan})
	_plans[kind] = out
	return out

func _find(kind: String, min_pieces: int = 1) -> Dictionary:
	for item: Dictionary in _all(kind):
		if int(item["plan"]["count"]) >= min_pieces:
			return item
	return {}

func _req_box(req: Dictionary) -> Dictionary:
	var lo: Vector3i = req["origin"]
	return {"min": lo, "max": lo + _Engine.placed_size(_size(_tpl(req)), int(req["rot"])) - Vector3i(1, 1, 1)}

func _find_block(box: Dictionary, id: StringName, dy_lo: int, dy_hi: int) -> Vector3i:
	for x in range((box["min"] as Vector3i).x, (box["max"] as Vector3i).x + 1):
		for z in range((box["min"] as Vector3i).z, (box["max"] as Vector3i).z + 1):
			for dy in range(dy_lo, dy_hi + 1):
				var p := Vector3i(x, (box["min"] as Vector3i).y + dy, z)
				if Mc.world.get_block(p).def_id == id:
					return p
	return _MISS_POS

func _tpl(req: Dictionary) -> Dictionary:
	return req["template"] if req["template"] is Dictionary else _templates()[String(req["template"])]

func _size(t: Dictionary) -> Vector3i:
	return Vector3i(int(t["size"][0]), int(t["size"][1]), int(t["size"][2]))

func _span(requests: Array) -> Dictionary:
	var lo := Vector3i(1000000, 1000000, 1000000)
	var hi := Vector3i(-1000000, -1000000, -1000000)
	for r: Dictionary in requests:
		var ps := _Engine.placed_size(_size(_tpl(r)), int(r["rot"]))
		var o: Vector3i = r["origin"]
		lo = Vector3i(mini(lo.x, o.x), mini(lo.y, o.y), mini(lo.z, o.z))
		hi = Vector3i(maxi(hi.x, o.x + ps.x - 1), maxi(hi.y, o.y + ps.y - 1), maxi(hi.z, o.z + ps.z - 1))
	return {"min": lo, "max": hi}

func _generate(span: Dictionary, margin: int = 1) -> void:
	for cx in range(((span["min"] as Vector3i).x >> 4) - margin, ((span["max"] as Vector3i).x >> 4) + margin + 1):
		for cz in range(((span["min"] as Vector3i).z >> 4) - margin, ((span["max"] as Vector3i).z >> 4) + margin + 1):
			Mc.world._gen_chunk(cx, cz)

func _capture(span: Dictionary, y_lo: int, y_hi: int) -> Dictionary:
	var out := {}
	var lo: Vector3i = span["min"]
	var hi: Vector3i = span["max"]
	for x in range(lo.x, hi.x + 1):
		for z in range(lo.z, hi.z + 1):
			for y in range(y_lo, y_hi + 1):
				var pos := Vector3i(x, y, z)
				var st := Mc.world.get_block(pos)
				if not st.is_air():
					out[pos] = st.def_id
	return out

func _count(map: Dictionary, id: StringName) -> int:
	var n := 0
	for p: Vector3i in map:
		if map[p] == id:
			n += 1
	return n

func _cells(t: Dictionary) -> PackedByteArray:
	return Marshalls.base64_to_raw(String(t["cells"]))

func _solid_under(req: Dictionary) -> int:
	var t := _tpl(req)
	var size := _size(t)
	var cells := _cells(t)
	var palette: Array = t["palette"]
	var bad := 0
	var origin: Vector3i = req["origin"]
	for z in range(size.z):
		for x in range(size.x):
			var code := cells[x + z * size.x]
			if code == 0 or code > palette.size():
				continue
			var id := String((palette[code - 1] as Dictionary).get("id", ""))
			if id == "":
				continue
			var pos: Vector3i = origin + _Engine.to_world(Vector3i(x, 0, z), size, int(req["rot"]), String(req["mirror"]))
			if Mc.world.get_block(pos).is_air() or Mc.world.get_block(pos + Vector3i(0, -1, 0)).is_air():
				bad += 1
	return bad

func _interior_air(req: Dictionary) -> int:
	var t := _tpl(req)
	var size := _size(t)
	var cells := _cells(t)
	var palette: Array = t["palette"]
	var bad := 0
	var checked := 0
	var origin: Vector3i = req["origin"]
	for y in range(1, size.y):
		for z in range(size.z):
			for x in range(size.x):
				var code := cells[x + z * size.x + y * size.x * size.z]
				if code == 0 or code > palette.size():
					continue
				if String((palette[code - 1] as Dictionary).get("id", "")) != "":
					continue
				checked += 1
				var pos: Vector3i = origin + _Engine.to_world(Vector3i(x, y, z), size, int(req["rot"]), String(req["mirror"]))
				if not Mc.world.get_block(pos).is_air():
					bad += 1
	return bad

func _doors_clear(req: Dictionary, length: int) -> Dictionary:
	var t := _tpl(req)
	var size := _size(t)
	var origin: Vector3i = req["origin"]
	var bad := 0
	var first := ""
	for door_v: Variant in t.get("doors", []):
		var door: Dictionary = door_v
		var dp: Array = door["pos"]
		var do: Array = door["out"]
		if int(dp[1]) > 3:
			continue
		var w: Vector3i = origin + _Engine.to_world(Vector3i(int(dp[0]), int(dp[1]), int(dp[2])), size,
			int(req["rot"]), String(req["mirror"]))
		var out: Vector3i = _Engine.rot_dir(Vector3i(int(do[0]), int(do[1]), int(do[2])), int(req["rot"]), String(req["mirror"]))
		var checks: Array = []
		if Mc.world.get_block(w).def_id != DOOR:
			checks.append("门块 %s=%s" % [str(w), String(Mc.world.get_block(w).def_id)])
		if _blocks(w + Vector3i(0, 1, 0)):
			checks.append("门上 %s=%s" % [str(w + Vector3i(0, 1, 0)), String(Mc.world.get_block(w + Vector3i(0, 1, 0)).def_id)])
		for dy in range(0, 2):
			if _blocks(w + out + Vector3i(0, dy, 0)):
				checks.append("台阶位 %s=%s" % [str(w + out), String(Mc.world.get_block(w + out).def_id)])
		var prev_y: int = _stand_y(w + out, w.y)
		if prev_y < -999:
			checks.append("台阶位 %s 无落脚面" % str(w + out))
		for k in range(2, length + 1):
			var col: Vector3i = w + out * k
			var y_s: int = _stand_y(col, w.y)
			if y_s < -999:
				checks.append("走道 %s 无落脚面" % str(col))
				continue
			if absi(y_s - prev_y) > 1:
				checks.append("走道 %s 落脚面 %d 与前一列 %d 高差 >1" % [str(col), y_s, prev_y])
			prev_y = y_s
			for dy in range(1, 3):
				var p := col + Vector3i(0, y_s + dy, 0)
				if _blocks(p):
					checks.append("走道 %s=%s" % [str(p), String(Mc.world.get_block(p).def_id)])
		bad += checks.size()
		if first == "" and not checks.is_empty():
			first = "%s@%s: %s" % [_piece_name(req), str(w), ", ".join(checks.slice(0, 4))]
	return {"bad": bad, "first": first}

func _stand_y(col: Vector3i, door_y: int) -> int:
	for y in range(door_y - 1, door_y - 5, -1):
		var st := Mc.world.get_block(Vector3i(col.x, y, col.z))
		if st.is_air() or not _blocks(Vector3i(col.x, y, col.z)):
			continue
		return y
	return -1000

func _blocks(p: Vector3i) -> bool:
	var st := Mc.world.get_block(p)
	if st.is_air():
		return false
	var d := st.def()
	if d == null:
		return false
	if String(d.hitbox) == "door":
		return false
	return not ["none", "carpet", "plate"].has(String(d.hitbox))

func _piece_name(req: Dictionary) -> String:
	return String(req["name"]).get_file()

func test_village_plan_is_deterministic() -> void:
	var found := _find("village", 20)
	assert_false(found.is_empty(), "seed %d 扫描半径 %d 内应找到村庄" % [SEED, SCAN])
	if found.is_empty():
		return
	var plan: Dictionary = found["plan"]
	var again := _Planner.plan("village", SEED, found["sc"], _cfg(), _Structures._terrain.bind(SEED))
	assert_eq(int(again["count"]), int(plan["count"]), "同 seed 同 cell 计划数一致")
	var a: Array = plan["requests"]
	var b: Array = again["requests"]
	for i in range(mini(a.size(), b.size())):
		assert_eq(a[i]["origin"], b[i]["origin"], "第 %d 件坐标一致" % i)
		assert_eq(a[i]["rot"], b[i]["rot"], "第 %d 件朝向一致" % i)

func test_village_pieces_sit_on_terrain_and_doors_are_clear() -> void:
	var found := _find("village", 20)
	assert_false(found.is_empty(), "应找到村庄")
	if found.is_empty():
		return
	var requests: Array = found["plan"]["requests"]
	var span := _span(requests)
	_generate(span)
	assert_eq(Mc.world._gen_warned.size(), 0, "村庄区块生成应零越界警告")
	var cfg := _cfg()
	var floating := 0
	var buried := 0
	var blocked := 0
	var houses := 0
	var kinds := {}
	for r: Dictionary in requests:
		kinds[String(r["name"]).get_file()] = true
		if r["ground"]["mode"] != "floor" or int(_tpl(r).get("solid", 0)) <= 0:
			continue
		floating += _solid_under(r)
		buried += _interior_air(r)
		if (_tpl(r).get("doors", []) as Array).size() > 0:
			houses += 1
			var doors := _doors_clear(r, int(cfg["entrance_length"]))
			blocked += int(doors["bad"])
			if String(doors["first"]) != "":
				print("DOOR_VIOLATION ", doors["first"])
	assert_gt(houses, 0, "村庄应含带门的房屋")
	assert_gt(requests.size(), 20, "村庄应含 20 件以上拼图件")
	assert_true(kinds.has("plains_lamp_1") or kinds.has("straight_01") or kinds.has("corner_01"),
		"村庄应含街道 / 路灯件")
	assert_eq(floating, 0, "落地层每格下方应非空（无悬空）")
	assert_eq(buried, 0, "模板空气格应保持空气（无埋地）")
	assert_eq(blocked, 0, "门块 / 门上 / 门前走道应畅通")

func test_village_generation_is_chunk_order_independent() -> void:
	var found := _find("village", 20)
	assert_false(found.is_empty(), "应找到村庄")
	if found.is_empty():
		return
	var span := _span(found["plan"]["requests"])
	var y_lo: int = (span["min"] as Vector3i).y - 10
	var y_hi: int = (span["max"] as Vector3i).y + 2
	_generate(span)
	var forward := _capture(span, y_lo, y_hi)
	_WorldReset.reset_all(self)
	assert_true(Mc.packs.load(VANILLA), "vanilla 包二次载入")
	Mc.world._set_seed(SEED)
	var cells: Array = []
	for cx in range(((span["min"] as Vector3i).x >> 4) - 1, ((span["max"] as Vector3i).x >> 4) + 2):
		for cz in range(((span["min"] as Vector3i).z >> 4) - 1, ((span["max"] as Vector3i).z >> 4) + 2):
			cells.append(Vector2i(cx, cz))
	cells.reverse()
	for c: Vector2i in cells:
		Mc.world._gen_chunk(c.x, c.y)
	var backward := _capture(span, y_lo, y_hi)
	assert_eq(Mc.world._gen_warned.size(), 0, "逆序生成零越界警告")
	assert_gt(forward.size(), 0, "正序捕获非空")
	var missing := 0
	var extra := 0
	for p: Vector3i in forward:
		if not backward.has(p):
			missing += 1
		elif backward[p] != forward[p]:
			extra += 1
	for p: Vector3i in backward:
		if not forward.has(p):
			extra += 1
	assert_eq(missing, 0, "逆序生成缺块数应为 0")
	assert_eq(extra, 0, "逆序生成多块 / 错块数应为 0")

func test_village_event_and_spawn_marker_fire_once() -> void:
	var found := _find("village", 2)
	assert_false(found.is_empty(), "应找到村庄")
	if found.is_empty():
		return
	var center: Vector3i = found["plan"]["center"]
	var hits: Array = []
	Mc.events.on(&"vanilla:village_house", func(pos_v: Variant) -> void:
		if pos_v is Vector3i:
			hits.append(pos_v))
	var span := _span(found["plan"]["requests"])
	_generate(span)
	assert_eq(hits.size(), 1, "村庄事件应恰发一次")
	if hits.size() == 1:
		assert_eq(hits[0], center, "事件坐标应为村庄中心")
	assert_eq(Mc.world.get_block_data(center), {"village_spawn": true}, "中心格块数据标记")

func test_igloo_outpost_and_portal_landmark_plans() -> void:
	var igloo := _find("igloo")
	var outpost := _find("pillager_outpost")
	var portal := _find("ruined_portal")
	assert_false(igloo.is_empty(), "应找到雪屋")
	assert_false(outpost.is_empty(), "应找到掠夺者前哨站")
	assert_false(portal.is_empty(), "应找到废弃传送门")
	if igloo.is_empty() or outpost.is_empty() or portal.is_empty():
		return
	var deep := _find("igloo", 3)
	assert_false(deep.is_empty(), "应找到带地下室的雪屋计划")
	if not deep.is_empty():
		var dReq: Array = deep["plan"]["requests"]
		assert_true(String(dReq[0]["name"]) == "igloo_top", "雪屋首件为顶层")
		var rising := true
		for i in range(1, dReq.size()):
			if int(dReq[i]["layer"]) != i:
				rising = false
		assert_true(rising, "井段与地下室层数应逐件递增")
		assert_eq(String(dReq[dReq.size() - 1]["name"]), "igloo_bottom", "地下室最后写入（层最高）")
	var oReq: Array = outpost["plan"]["requests"]
	assert_true(String(oReq[0]["name"]).get_file() == "base_plate", "前哨站首件为底板")
	var has_tower := false
	for r: Dictionary in oReq:
		if String(r["name"]).begins_with("pillager_outpost/watchtower"):
			has_tower = true
	assert_true(has_tower, "前哨站应含瞭望塔")
	assert_eq(int(portal["plan"]["count"]), 1, "废弃传送门为单件")

func test_igloo_basement_ladder_shaft_reaches_trapdoor() -> void:
	var rots := {}
	var checked := 0
	for item: Dictionary in _all("igloo"):
		var plan: Dictionary = item["plan"]
		if int(plan["count"]) < 3:
			continue
		var top: Dictionary = plan["requests"][0]
		if rots.has(int(top["rot"])):
			continue
		rots[int(top["rot"])] = true
		_WorldReset.reset_all(self)
		assert_true(Mc.packs.load(VANILLA), "vanilla 包载入")
		Mc.world._set_seed(SEED)
		_generate(_span(plan["requests"]), 0)
		assert_eq(Mc.world._gen_warned.size(), 0, "雪屋生成零越界警告")
		var td := _find_block(_req_box(top), &"minecraft:oak_trapdoor", 0, 1)
		assert_false(td == _MISS_POS, "旋转 %d 的雪屋应含活板门" % int(top["rot"]))
		if td == _MISS_POS:
			continue
		var run := 0
		var y := td.y - 1
		while Mc.world.get_block(Vector3i(td.x, y, td.z)).def_id == &"minecraft:ladder":
			run += 1
			y -= 1
		assert_true(run >= 6, "旋转 %d：活板门下梯子应连续 ≥6 格（实际 %d）" % [int(top["rot"]), run])
		assert_true(Mc.world.get_block(Vector3i(td.x, y, td.z)).is_air(), "旋转 %d：梯子底应为地下室内部空间" % int(top["rot"]))
		assert_false(Mc.world.get_block(Vector3i(td.x, y - 1, td.z)).is_air(),
			"旋转 %d：梯子底下一格应为地下室地面" % int(top["rot"]))
		checked += 1
	assert_gt(checked, 0, "应至少检验一个带地下室的雪屋")

func test_igloo_outpost_portal_generate_without_warnings() -> void:
	var expected := {"igloo": &"minecraft:snow_block", "pillager_outpost": &"minecraft:dark_oak_log",
		"ruined_portal": &"minecraft:obsidian"}
	for kind: String in expected:
		var found := _find(kind)
		assert_false(found.is_empty(), "应找到 " + kind)
		if found.is_empty():
			continue
		var span := _span(found["plan"]["requests"])
		_generate(span)
		assert_eq(Mc.world._gen_warned.size(), 0, "%s 生成零越界警告" % kind)
		var map := _capture(span, (span["min"] as Vector3i).y - 12, (span["max"] as Vector3i).y + 1)
		assert_gt(_count(map, expected[kind]), 0, "%s 应含特征方块 %s" % [kind, expected[kind]])
		var bad := 0
		for r: Dictionary in found["plan"]["requests"]:
			if (r.get("ground", {}) as Dictionary).get("mode", "") == "floor":
				bad += _solid_under(r)
		assert_eq(bad, 0, "%s 落地层无悬空" % kind)

func test_cartographer_chest_always_funds_first_enchanting_setup() -> void:
	var loot: Dictionary = (load(_cfg()["source"]) as JSON).data["loot"]
	for id: String in loot:
		for pool: Dictionary in loot[id]:
			for entry: Dictionary in pool["entries"]:
				assert_true(Mc.items.has(StringName(String(entry["item"]))),
					"结构战利品 %s 的 %s 已注册" % [id, entry["item"]])
	var table: Array = loot["minecraft:chests/village/village_cartographer"]
	Mc.world._gen_chunk(0, 0)
	var chest := Mc.blocks.state(&"minecraft:chest")
	var least := 999
	var total := 0
	var runs := 200
	for i in range(runs):
		var pos := Vector3i(1 + i % 14, 70, 1 + int(i / 14.0))
		Mc.world.edit(pos, chest, &"generation")
		Mc.world._flush_edits()
		_Engine._fill_loot(pos, table)
		var paper: int = Mc.world.get_container(pos).count_of(&"minecraft:paper")
		least = mini(least, paper)
		total += paper
	assert_gte(least, 12, "%d 个制图师箱子里纸最少 %d 张（附魔台 1 本 + 书架 3 本 = 12 张）" % [runs, least])
	assert_between(float(total) / runs, 15.0, 17.5, "平均纸数约 15.9（实测 %.2f）" % (float(total) / runs))
