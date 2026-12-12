extends GutTest

const _Fixture := preload("res://tests/unit/fixtures/plain_blocks.gd")
const _Format := preload("res://mc_engine/internal/save_format.gd")
const _Codec := preload("res://mc_engine/internal/chunk_codec.gd")
const _Migration := preload("res://mc_engine/internal/save_migration.gd")
const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Section := preload("res://mc_engine/internal/section.gd")
const _WorldReset := preload("res://tests/unit/helpers/world_reset.gd")

const SLOT: int = 5

var _rule_handle: int = -1
var _frag_recv: Variant = null

func before_each() -> void:
	_remove_slots()
	_rule_handle = Mc.hooks.set_hook(&"rule", func(name: StringName, d: Variant) -> Variant:
		if name == &"save_compression":
			return true
		return d)

func after_each() -> void:
	Mc.save._fragments.erase(&"test:frag")
	Mc.save._frag_owner.erase(&"test:frag")
	Mc.entities._rollback(&"test")
	_WorldReset.reset_all(self, true)
	_Fixture.rollback()
	_remove_slots()

func _remove_slots() -> void:
	_WorldReset.remove_save_slots()

func _register_frag() -> void:
	_frag_recv = null
	var on_save := func() -> Dictionary:
		return {}
	var on_load := func(data: Dictionary, _version: int) -> bool:
		_frag_recv = data
		return true
	Mc.save.register_fragment(&"test:frag", on_save, on_load)

func _register_mob(id: StringName) -> void:
	Mc.entities._begin_pack(&"test")
	var def := McEntityDef.new()
	def.id = id
	def.kind = &"mob"
	def.physics_kind = &"character"
	def.category = &"misc"
	def.hitbox = Vector2(0.5, 0.5)
	def.visual = null
	def.despawns = false
	Mc.entities.register(def)
	Mc.entities._end_pack()

func _put_generated_column(c: Vector2i) -> void:
	var col := _Column.new(c.x, c.y)
	col.state = _Column._GENERATED
	col.modified = true
	Mc.world._put_column(c, col)

func _v1_column_dict() -> Dictionary:
	var ids := PackedByteArray()
	ids.resize(_Section._CELLS)
	ids[5] = 1
	return {"cx": 0, "cz": 0, "sections": {"0": {
		"pal": [[""], ["minecraft:stone"]],
		"ids": Marshalls.raw_to_base64(ids)}}}

func test_deflate_roundtrip_and_biomes() -> void:
	_Fixture.register()
	var col := _Column.new(0, 0)
	var sec := col.ensure_section(0)
	var stone := Mc.blocks.state(&"minecraft:stone")
	for i in range(_Section._CELLS):
		sec.set_cell(i, stone)
	col.set_biome(Vector3i(0, -64, 0), &"minecraft:plains")
	col.set_biome(Vector3i(15, 0, 15), &"minecraft:forest")
	var enc := _Codec.encode(col)
	var sec_enc: Dictionary = enc["sections"]["0"]
	assert_eq(str(sec_enc["codec"]), "deflate", "压缩开启 → 区段 codec deflate")
	assert_eq(str(enc["biomes_codec"]), "deflate", "群系 codec deflate")
	Mc.hooks.reset(_rule_handle)
	_rule_handle = -1
	var raw_enc := _Codec.encode(col)
	assert_eq(str((raw_enc["sections"]["0"] as Dictionary)["codec"]), "raw", "压缩关闭 → codec raw")
	assert_lt(JSON.stringify(enc).length(), JSON.stringify(raw_enc).length(),
		"deflate 编码显著小于 raw")
	var back = _Codec.decode(enc)
	var back_sec = back.section_at(0)
	assert_not_null(back_sec, "解码还原区段")
	assert_eq(back_sec.pal.size(), 2, "调色板还原 2 项")
	var all_stone := true
	for i in range(_Section._CELLS):
		if back_sec.get_cell(i).def_id != &"minecraft:stone":
			all_stone = false
			break
	assert_true(all_stone, "4096 格逐格还原 stone")
	assert_eq(back.biomes.size(), 4 * 4 * 4 * _Column._SECTION_COUNT, "群系数组长度还原")
	assert_eq(back.biome_pal.size(), col.biome_pal.size(), "群系调色板长度还原")
	assert_eq(back.get_biome(Vector3i(0, -64, 0)), &"minecraft:plains", "群系格 1 无损")
	assert_eq(back.get_biome(Vector3i(15, 0, 15)), &"minecraft:forest", "群系格 2 无损")
	var ents := [{"id": "mc:item", "pos": [1.0, 2.0, 3.0], "data": {}}]
	var enc2 := _Codec.encode(col, ents)
	assert_true(enc2.has("entities"), "col_entities 非空 → 写入 entities")
	assert_eq(_Codec.decode_entities(enc2).size(), 1, "decode_entities 取回 1 条")
	assert_eq(_Codec.decode_entities(raw_enc).size(), 0, "无实体列 decode_entities 空")
	var back_v1 := _Codec.decode(_Migration.migrate_chunk(_v1_column_dict()))
	var v1_sec = back_v1.section_at(0)
	assert_eq(v1_sec.get_cell(5).def_id, &"minecraft:stone", "v1 无 codec 列按 raw 解码")
	assert_eq(v1_sec.get_cell(0).def_id, &"", "v1 列 0 号格空气")
	assert_true(back_v1.biomes.is_empty(), "v1 列无群系数据")

func test_v1_meta_migration_idempotent() -> void:
	_Fixture.register()
	var slot := SLOT
	DirAccess.make_dir_recursive_absolute(_Format.slot_dir(slot))
	var old_meta := {
		"format": 1,
		"seed": 42,
		"spawn_point": [0.5, 70.0, 0.5],
		"player": {"hp": 20},
		"entities": [],
		"fragments": {"test:frag": {"version": 1, "data": {"n": 7}}},
		"tick_count": 123,
		"time_of_day": 3000,
		"label": "v1save",
	}
	assert_true(_Format.write_json(_Format.meta_path(slot), old_meta), "v1 meta 写入")
	assert_true(_Format.write_json(_Format.chunk_path(slot, 0, 0), _v1_column_dict()),
		"v1 列写入")
	Mc.world._end()
	_register_frag()
	assert_true(Mc.save.load(slot), "v1 存档迁移后载入 true")
	assert_eq(Mc.world.seed, 42, "seed 保留")
	assert_eq(Mc.world.spawn_point, Vector3(0.5, 70.0, 0.5), "spawn_point 保留")
	assert_eq(Mc.world.get_block(Vector3i(5, -64, 0)).def_id, &"minecraft:stone",
		"v1 列方块还原")
	assert_eq(Mc.clock.tick_count, 123, "tick_count 保留")
	assert_eq(Mc.clock.time_of_day, 3000, "time_of_day 保留")
	assert_true(Mc.save._loaded_player is Dictionary
		and (Mc.save._loaded_player as Dictionary).get("hp", 0) == 20, "player 保留")
	assert_true(_frag_recv is Dictionary and int((_frag_recv as Dictionary).get("n", -1)) == 7,
		"碎片数据经 on_load 保留")
	var lst := Mc.save.list()
	assert_eq(lst.size(), 1, "list 1 项")
	assert_eq(lst[0].version, 1, "load 不改盘：meta 仍 v1")
	assert_eq(str(lst[0].label), "v1save", "label 保留")
	var ok: bool = await Mc.save.save(slot)
	assert_true(ok, "重存 true")
	var meta2: Dictionary = JSON.parse_string(
		FileAccess.get_file_as_string(_Format.meta_path(slot)))
	assert_eq(int(meta2.get("format", 0)), 2, "重存升级 format = 2")
	assert_eq(int(meta2.get("seed", 0)), 42, "重存 seed 保留")
	assert_eq(int(meta2.get("tick_count", 0)), 123, "重存 tick_count 保留")
	var again: Dictionary = _Migration.migrate_meta(meta2)
	assert_eq(int(again.get("format", 0)), 2, "v2 迁移幂等 format 不变")
	assert_true(_Migration.migrate_meta(again) == again, "v2 迁移幂等字典相等")
	assert_eq(_Migration.migrate_meta({"format": 99}), {}, "更高版本拒绝")
	assert_eq(_Migration.migrate_meta({}), {}, "缺 format 拒绝")
	assert_eq(_Migration.migrate_meta({"format": 0}), {}, "format 0 拒绝")
	Mc.world._end()
	assert_true(Mc.save.load(slot), "v2 存档再载入 true")
	assert_eq(Mc.world.get_block(Vector3i(5, -64, 0)).def_id, &"minecraft:stone",
		"v2 压缩列方块再还原")
	assert_eq(int(_Format.read_json(_Format.meta_path(slot)).get("format", 0)), 2,
		"盘上 format 保持 2")

func test_entities_saved_per_chunk() -> void:
	_Fixture.register()
	var slot := SLOT
	Mc.world._end()
	Mc.world._begin(7)
	_put_generated_column(Vector2i.ZERO)
	_register_mob(&"test:mob")
	var item := Mc.entities.spawn(&"mc:item", Vector3(8.5, 70.0, 8.5),
		{"stack": {"item_id": &"minecraft:stone", "count": 1}})
	assert_not_null(item, "item 生成")
	var mob := Mc.entities.spawn(&"test:mob", Vector3(3.5, 70.0, 3.5), {"persistent": true})
	assert_not_null(mob, "持久 mob 生成")
	var ok: bool = await Mc.save.save(slot)
	assert_true(ok, "save true")
	var col_dict: Dictionary = _Format.read_json(_Format.chunk_path(slot, 0, 0))
	var ents_v: Variant = col_dict.get("entities", [])
	assert_true(ents_v is Array and (ents_v as Array).size() == 2,
		"修改列 JSON 含 2 条实体")
	var meta_dict: Dictionary = _Format.read_json(_Format.meta_path(slot))
	assert_eq((meta_dict.get("entities", []) as Array).size(), 0, "列内实体不进 meta")
	Mc.world._end()
	Mc.entities._clear_all()
	assert_eq(Mc.entities.all().size(), 0, "清场后实体 0")
	assert_true(Mc.save.load(slot), "读档 true")
	var loaded = Mc.world._column_at(Vector2i.ZERO)
	assert_not_null(loaded, "列已恢复")
	loaded.state = _Column._GENERATED
	Mc.entities._physics_process(0.016)
	assert_eq(Mc.entities.all().size(), 2, "实体原位还原 2 条")
	var saw_item := false
	var saw_mob := false
	for e in Mc.entities.all():
		if e.def.kind == &"item":
			saw_item = true
			assert_almost_eq(e.position.x, 8.5, 0.001, "item x 原位")
			var st: Dictionary = e.data.get("stack", {})
			assert_eq(st.get("item_id", &""), &"minecraft:stone", "item stack item_id 还原")
			assert_eq(int(st.get("count", 0)), 1, "item stack count 还原")
		else:
			saw_mob = true
			assert_eq(e.def.id, &"test:mob", "mob def 还原")
			assert_almost_eq(e.position.x, 3.5, 0.001, "mob x 原位")
			assert_true(bool(e.data.get("persistent", false)), "mob persistent 还原")
	assert_true(saw_item and saw_mob, "item 与 mob 均还原")

func test_frozen_unknown_thaw_on_register() -> void:
	var slot := SLOT
	DirAccess.make_dir_recursive_absolute(_Format.slot_dir(slot))
	var meta := {
		"format": 1,
		"seed": 5,
		"spawn_point": [0.5, 70.0, 0.5],
		"player": null,
		"entities": [{"id": "test:mystery_mob", "pos": [8.5, 70.0, 8.5],
			"data": {"persistent": true}}],
		"fragments": {},
	}
	assert_true(_Format.write_json(_Format.meta_path(slot), meta), "含未知实体的 meta 写入")
	assert_true(Mc.save.load(slot), "未知实体不崩溃，载入 true")
	assert_eq(Mc.entities._frozen_unknown.size(), 1, "未知实体收入冻结表")
	assert_eq(Mc.entities.all().size(), 0, "未知实体不生成")
	var ok: bool = await Mc.save.save(slot)
	assert_true(ok, "带冻结实体重存 true")
	var meta2: Dictionary = _Format.read_json(_Format.meta_path(slot))
	var ents2: Array = meta2.get("entities", [])
	assert_eq(ents2.size(), 1, "冻结实体原样写回 meta")
	assert_eq(str((ents2[0] as Dictionary).get("id", "")), "test:mystery_mob", "冻结 id 保留")
	_put_generated_column(Vector2i.ZERO)
	_register_mob(&"test:mystery_mob")
	assert_eq(Mc.entities.all().size(), 1, "注册 def 后自动解冻生成")
	assert_eq(Mc.entities._frozen_unknown.size(), 0, "冻结表清空")
	var e := Mc.entities.all()[0]
	assert_almost_eq(e.position.x, 8.5, 0.001, "解冻实体 x 原位")
	assert_almost_eq(e.position.z, 8.5, 0.001, "解冻实体 z 原位")
	assert_true(bool(e.data.get("persistent", false)), "解冻实体 data 保留")
