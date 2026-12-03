## chunk_codec.gd — internal
## 职责：单列区块 ↔ JSON 字典编码（票 W1-07）：只编码非空区段，调色板只存到最大被引用索引 + 1
## interface: encode(col) -> Dictionary · decode(dict) -> ChunkColumn（静态）
## 依赖: internal/{chunk_column,section,world_topology}、Mc.blocks（state 归一化）
## 可测性: 纯静态 + Mc 门面；GUT tests/unit/test_save.gd round-trip
## 禁止事项: 不给本文件加 class_name；不做压缩 / 二进制容器（后续票）；不存光照（decode 重算）
extends RefCounted

const _Column := preload("res://mc_engine/internal/chunk_column.gd")
const _Section := preload("res://mc_engine/internal/section.gd")
const _Topology := preload("res://mc_engine/internal/world_topology.gd")


# 编码一列：{"cx","cz","sections":{"<sy>":{"pal":[[def_id,props],…],"ids":"<base64>"}}}
# 只收非空区段；调色板只存到最大被引用索引 + 1（未引用尾项丢弃，decode 索引不变）
static func encode(col: RefCounted) -> Dictionary:
	var sections: Dictionary = {}
	for sy in range(_Column._SECTION_COUNT):
		var sec = col.section_at(sy)
		if sec == null or sec.is_empty():
			continue
		var max_idx: int = 0
		for v in sec.ids:
			if int(v) > max_idx:
				max_idx = int(v)
		var pal: Array = []
		for i in range(max_idx + 1):
			var s: McBlockState = sec.pal[i]
			pal.append([String(s.def_id), s.props.duplicate()])
		sections[str(sy)] = {
			"pal": pal,
			"ids": Marshalls.raw_to_base64(sec.ids),
		}
	return {"cx": col.cx, "cz": col.cz, "sections": sections}


# 解码成列：state = GENERATED、modified = true、save_dirty = false（网格由 streamer 推进）；
# 未注册 def_id 原样保留；重算 heightmap
static func decode(dict: Dictionary) -> RefCounted:
	var col: RefCounted = _Column.new(int(dict.get("cx", 0)), int(dict.get("cz", 0)))
	var sections_v: Variant = dict.get("sections", {})
	if not (sections_v is Dictionary):
		return col
	for sy_s: String in sections_v:
		var sy := int(sy_s)
		if sy < 0 or sy >= _Column._SECTION_COUNT:
			continue
		var sec_v: Dictionary = sections_v[sy_s]
		var sec: RefCounted = col.ensure_section(sy)
		var pal_v: Array = sec_v.get("pal", [])
		# encode 已包含 pal[0] = AIR → 这里不再前置 AIR，逐项还原保持索引一致
		var pal: Array[McBlockState] = []
		for e_v: Variant in pal_v:
			var e: Array = e_v
			var def_id: StringName = StringName(str(e[0]))
			var props: Dictionary = {}
			if e.size() > 1 and e[1] is Dictionary:
				props = _restore_props(e[1])
			if def_id == &"":
				pal.append(_Section._AIR)  # 索引 0 恒共享 AIR 实例
			elif Mc.blocks.has(def_id):
				pal.append(Mc.blocks.state(def_id, props))
			else:
				# 未注册 id：原样保留 def_id 与 props（JSON 里 StringName 已变 String）
				var s := McBlockState.new()
				s.def_id = def_id
				s.props = props
				pal.append(s)
		if pal.is_empty():
			pal.append(_Section._AIR)
		sec.pal = pal
		var ids_v: Variant = sec_v.get("ids", "")
		var ids := Marshalls.base64_to_raw(str(ids_v))
		if ids.size() == _Section._CELLS:
			sec.ids = ids
	_recompute_heightmap(col)
	# 契约 2（R-03）：入表为 LOADING，recenter 视为未加载推 gen job → _do_gen 走 _gen_commit
	#（天光 → LIT → 视图 → 推 mesh）推进到 READY；若置 GENERATED，is_loaded 会跳过 → 永不 MESH → 挂死
	col.state = _Column._LOADING
	col.modified = true
	col.save_dirty = false
	return col


# JSON 里 props 键与值都被转成 String → StringName 还原（Mc.blocks.state 内部归一化）
static func _restore_props(props: Dictionary) -> Dictionary:
	var out: Dictionary = {}
	for k: String in props:
		var v: Variant = props[k]
		if v is String:
			v = StringName(v)
		out[StringName(k)] = v
	return out


# 与 McWorld._recompute_heightmap 同口径（每列最高非空格 y + 1）
static func _recompute_heightmap(col: RefCounted) -> void:
	for x in range(_Topology._SECTION):
		for z in range(_Topology._SECTION):
			var top: int = -1
			for sy in range(_Column._SECTION_COUNT - 1, -1, -1):
				var sec = col.section_at(sy)
				if sec == null:
					continue
				var found := false
				for ly in range(_Topology._SECTION - 1, -1, -1):
					var i: int = x + _Topology._SECTION * (z + _Topology._SECTION * ly)
					if sec.ids[i] != 0:
						top = sy * _Topology._SECTION + ly + _Topology._MIN_Y
						found = true
						break
				if found:
					break
			col.heightmap[x + _Topology._SECTION * z] = top + 1
