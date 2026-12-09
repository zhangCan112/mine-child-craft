## vanilla_pack.gd — pack
## 职责：VanillaPack 入口；_setup 注册 rule 表（rules/rules.json）与钩子：break_ticks / block_drops / xp_reward / can_edit（W2-04）+ 熔炉状态机（W5-03）+ exhaustion / death_penalty（W5-04）+ entity_hurt → hurt_by（W7-04）+ damage_amount / entity_drops / xp_reward 实体分支（W8-03：loot/entities 烘焙表 + mob_xp）+ 方块贴图图集经 block_material 材质缝注入（R2-02）+ 水面动画帧与群系着色色表经同一材质缝注入（R2-08）
## interface: 无公开成员（仅覆写 McPack._setup / _teardown，不写 class_name）
## 依赖: res://mc_engine/public/mc_pack.gd（extends McPack）、Mc.hooks / Mc.blocks / Mc.items / Mc.world
## 可测性: headless GUT godot/tests/unit/test_vanilla_pack.gd 与 test_mining / test_survival
## 禁止事项: 钩子 handler 纯且快、不 edit / 不 await / 不 spawn（T2/T6）；随机只用包内 _rng（禁全局 randf）；
##   常数只在本文件与 loot/blocks.json（包数据，不受 T3 扫）
extends McPack

# 生成器脚本（票 W4-05 契约 ⑤：随包 _setup 注册、unload 随包回滚；顺序固定）
const _GenTerrain := preload("res://packs/vanilla/gen/terrain_plains.gd")
const _GenWater := preload("res://packs/vanilla/gen/water_plains.gd")
const _GenCoal := preload("res://packs/vanilla/gen/ore_coal.gd")
const _GenTrees := preload("res://packs/vanilla/gen/trees_oak.gd")

# 钩子句柄；-1 = 未注册
var _rule_handle: int = -1
var _break_handle: int = -1
var _drops_handle: int = -1
var _xp_handle: int = -1
var _can_edit_handle: int = -1
# 票 W5-04：钩子句柄（exhaustion 疲劳表 / death_penalty 死亡罚则；引擎流程 W6-02 接）
var _exhaust_handle: int = -1
var _death_handle: int = -1
# 票 W7-05：can_spawn 钩子句柄
var _can_spawn_handle: int = -1
# 票 W8-03：damage_amount / entity_drops 钩子句柄
var _damage_handle: int = -1
var _eloot_handle: int = -1
# 掉落抽签 rng（懒播种自 Mc.world.seed）
var _rng: RandomNumberGenerator = null
# loot/blocks.json 解析缓存（_setup 期读一次）
var _loot: Dictionary = {}
# 票 W8-03：loot/entities/<id>.json 解析缓存（懒读，按 def id）
var _entity_loot: Dictionary = {}
# ===== 熔炉状态机（票 W5-03 契约 3；状态住本包对象，API §3.11 例外口径） =====
# pos → {burn_left: int, burn_max: int, cook: int, xp: float}
var _furnaces: Dictionary = {}
# pos → Mc.clock 计划刻 id（单飞防重排）
var _scheduled: Dictionary = {}
# pos → McInventory（已订阅 changed 的容器）
var _watched: Dictionary = {}
# chunk_ready 连接标记（teardown 断开）
var _chunk_connected: bool = false
# 计划刻执行中标记（tick 内 set_slot 触发 changed → wake 需抑制，防双重排）
var _ticking: bool = false
# 票 W8-02：Mc.clock.tick 激怒轮询连接标记（teardown 断开）
var _anger_connected: bool = false


func _setup() -> void:
	# JSON 资源（S-17）：.json 经 ResourceLoader.load 得 JSON，data 即 Dictionary
	var res: Variant = load("res://packs/vanilla/rules/rules.json")
	if not (res is JSON):
		push_error("vanilla: rules.json 加载失败或非 JSON 资源")
		return
	var rules: Dictionary = (res as JSON).data
	_rule_handle = Mc.hooks.set_hook(&"rule", func(name: StringName, default: Variant) -> Variant:
		var k := String(name)
		if rules.has(k):
			return rules[k]
		push_warning("vanilla: 未知 rule " + k)
		return default)
	var loot_res: Variant = load("res://packs/vanilla/loot/blocks.json")
	if loot_res is JSON and (loot_res as JSON).data is Dictionary:
		_loot = (loot_res as JSON).data
	else:
		push_error("vanilla: loot/blocks.json 加载失败，掉落回缺省 [自身物品]")
	_break_handle = Mc.hooks.set_hook(&"break_ticks", _on_break_ticks)
	_drops_handle = Mc.hooks.set_hook(&"block_drops", _on_block_drops)
	_xp_handle = Mc.hooks.set_hook(&"xp_reward", _on_xp_reward)
	_can_edit_handle = Mc.hooks.set_hook(&"can_edit", _on_can_edit)
	# ===== 票 W5-04：钩子段（置于熔炉段之后；lead 合并时保持熔炉段在前）=====
	_exhaust_handle = Mc.hooks.set_hook(&"exhaustion", _on_exhaustion)
	_death_handle = Mc.hooks.set_hook(&"death_penalty", _on_death_penalty)
	# 票 W7-05 契约 3：Java 1.18+ 敌对刷怪规则（blockLight==0 且有效天光 ≤7 再抽签 ≤rand(0..7)）
	_can_spawn_handle = Mc.hooks.set_hook(&"can_spawn", _on_can_spawn)
	# 票 W8-03 契约 5：damage_amount（难度缩放 1.0，儿童包切点）+ entity_drops（loot/entities 烘焙表）
	_damage_handle = Mc.hooks.set_hook(&"damage_amount", _on_damage_amount)
	_eloot_handle = Mc.hooks.set_hook(&"entity_drops", _on_entity_drops)
	# 票 W4-05 契约 ⑤：vanilla 生成器由包自己注册（归属本包，unload 自动 _rollback 摘除）；
	# 顺序 = 地形 → 水 → 煤 → 树（_gen_chunk 内按 stage / priority / 注册序排序）
	for gen_sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(gen_sc.new())
	# 票 W4-01 契约 6：登记 java_desktop 皮肤；票 W10-02：登记 bedrock_touch 皮肤——缺省皮肤由引擎开局按
	# Mc.input.is_touch 自动选（McHUD._on_world_started），本包不再读引擎私有成员
	Mc.hud.register_skin(load("res://packs/vanilla/hud/java_desktop/skin.tres"))
	Mc.hud.register_skin(load("res://packs/vanilla/hud/bedrock_touch/skin.tres"))
	# ===== 票 R2-02：方块贴图图集经 block_material 材质缝注入（atlas 纹理 + meta 映射表 / 格数 + 草 / 叶着色）=====
	_setup_atlas()
	# ===== 票 W5-03 契约 3：熔炉唤醒源 + 存档片段（须在世界开始前） =====
	Mc.events.on(&"block_edited", _on_furnace_block_edited)
	Mc.events.on(&"world_started", _on_furnace_world_started)
	Mc.events.on(&"world_ended", _on_furnace_world_ended)
	# 票 W7-04 契约 1：entity_hurt → data.hurt_by（Panic / HurtByTarget 读；attacker 失效则不写）
	Mc.events.on(&"entity_hurt", _on_entity_hurt)
	# 票 W9-02 契约 4/7：entity_spawned → 幼崽随机（北极熊 20%）+ 马 / 驴随机 HP（spawn 同源事件）
	Mc.events.on(&"entity_spawned", _on_entity_spawned)
	# ===== 票 W8-02：史莱姆分裂 + 末影人被直视激怒（ Mc.clock.tick 信号每 10 tick 一查）=====
	Mc.events.on(&"entity_died", _on_entity_died)
	Mc.clock.tick.connect(_on_clock_anger)
	_anger_connected = true
	Mc.world.chunk_ready.connect(_on_furnace_chunk_ready)
	_chunk_connected = true
	Mc.save.register_fragment(&"vanilla:furnaces", _furnaces_save, _furnaces_load)


func _teardown() -> void:
	_teardown_atlas()  # 票 R2-02：atlas 置空 → 引擎 Mc.world._begin 回落占位图集
	Mc.hud.set_skin(&"mc_bare")  # 卸包回落基皮肤（皮肤场景随包失效）
	for h in [_rule_handle, _break_handle, _drops_handle, _xp_handle, _can_edit_handle,
			_exhaust_handle, _death_handle, _can_spawn_handle, _damage_handle, _eloot_handle]:
		if h > 0:
			Mc.hooks.reset(h)
	_rule_handle = -1
	_break_handle = -1
	_drops_handle = -1
	_xp_handle = -1
	_can_edit_handle = -1
	_exhaust_handle = -1
	_death_handle = -1
	_can_spawn_handle = -1
	_damage_handle = -1
	_eloot_handle = -1
	_loot = {}
	_entity_loot = {}
	_rng = null
	# 票 W5-03 契约 3：取消全部计划刻、断开 chunk_ready、清 _watched（events 由 off_all 回收）
	for pos_v: Variant in _scheduled.keys():
		Mc.clock.cancel(int(_scheduled[pos_v]))
	_scheduled.clear()
	_ticking = false  # W5 审查 R1：卸包复位
	for pos_v: Variant in _watched.keys():
		_furnace_disconnect(Vector3i(pos_v))
	_watched.clear()
	if _chunk_connected and Mc.world != null:
		Mc.world.chunk_ready.disconnect(_on_furnace_chunk_ready)
		_chunk_connected = false
	if _anger_connected and Mc.clock != null:
		Mc.clock.tick.disconnect(_on_clock_anger)
		_anger_connected = false
	Mc.events.off_all(self)


# ===== 票 R2-02：方块贴图图集（tools/bake-block-atlas.mjs 烘焙 → textures/atlas/block_atlas.{png,json}）=====
# 经 block_material 既有缝注入：atlas uniform = PNG；meta atlas_map = JSON 映射（id → 槽 → 归一化格矩形），
# atlas_grid = 每行格数。
# 票 R2-08：① 水面动画 —— 图集 _meta.anim（全部帧格 + frametime）→ uniform water_anim（首帧格 / 格边长 / 列数），
#   帧号 water_frame 由 _on_clock_water 按 Mc.clock.tick 写（frametime tick 一换、循环；游戏暂停即停）；
#   ② 群系着色 —— textures/atlas/block_tints.json（tintindex 面着色类）→ meta tint_face；biome/biome_colors.json（jar 群系
#   + colormap 烘焙）→ shader uniform tint_colors[8] / tint_count（下标 = 着色类：1 grass / 2 foliage / 3 water；Godot 顶点色
#   按 8 位落 mesh，色值不能编码进顶点——顶点 a 只存类号 / 8）。色值全住本包（T3），引擎不写死。
#   群系来源：引擎暂无按坐标的群系数据面 → 单群系回退 _BIOME_ID（plains）；缺口记票 R2-08 报告。
const _ATLAS_PNG := "res://packs/vanilla/textures/atlas/block_atlas.png"
const _ATLAS_JSON := "res://packs/vanilla/textures/atlas/block_atlas.json"
const _TINTS_JSON := "res://packs/vanilla/textures/atlas/block_tints.json"  # 不住 blocks/：McPacks 把 blocks/*.json 当方块表加载
const _BIOME_JSON := "res://packs/vanilla/biome/biome_colors.json"
const _BIOME_ID := &"minecraft:plains"  # 单群系回退（M2：群系按坐标来源待建）
# 水面动画状态（_setup_atlas 读图集 _meta.anim；0 = 无动画）
var _water_frames: int = 0
var _water_frametime: int = 0
var _water_frame: int = 0
var _water_connected: bool = false


func _setup_atlas() -> void:
	var mat: ShaderMaterial = Mc.world.block_material
	var tex_v: Variant = load(_ATLAS_PNG)
	var json_v: Variant = load(_ATLAS_JSON)
	if not (tex_v is Texture2D) or not (json_v is JSON) or not ((json_v as JSON).data is Dictionary):
		push_error("vanilla: 方块图集缺失（先跑 node godot/tools/bake-block-atlas.mjs + godot --import），区块回占位图集")
		return
	var data: Dictionary = (json_v as JSON).data
	var meta_v: Variant = data.get(&"_meta", {})  # StringName 键形（W10-02 门禁：包零字符串反射 get 形态）
	var grid := int((meta_v as Dictionary).get("grid", 16)) if meta_v is Dictionary else 16
	mat.set_shader_parameter(&"atlas", tex_v)
	mat.set_meta(&"atlas_map", data)
	mat.set_meta(&"atlas_grid", grid)
	_setup_water(mat, meta_v if meta_v is Dictionary else {}, grid)
	_setup_tints(mat)


func _teardown_atlas() -> void:
	if Mc.world == null:
		return
	var mat: ShaderMaterial = Mc.world.block_material
	mat.set_shader_parameter(&"atlas", null)
	# 票 R2-08：水动画复位 / 断开；群系着色 meta 摘除
	if _water_connected and Mc.clock != null:
		Mc.clock.tick.disconnect(_on_clock_water)
	_water_connected = false
	_water_frames = 0
	_water_frametime = 0
	_water_frame = 0
	mat.set_shader_parameter(&"water_anim", Vector4.ZERO)
	mat.set_shader_parameter(&"water_frame", 0.0)
	mat.set_shader_parameter(&"tint_count", 0)  # 羨系着色关闭（tint_colors 数组留在材质上无害）
	for k in [&"atlas_map", &"atlas_grid", &"tint_face", &"tint_colors"]:
		if mat.has_meta(k):
			mat.remove_meta(k)


# 票 R2-08 ①：图集 _meta.anim.<贴图> = {cell0, frames, cols, frametime} → water_anim = (u0, v0, 格边长, 列数)；
# 当前包只有水一条动画条，取 anim 首项（多条时后续票扩为逐条 uniform）
func _setup_water(mat: ShaderMaterial, meta: Dictionary, grid: int) -> void:
	var anim_v: Variant = meta.get(&"anim", null)
	if not (anim_v is Dictionary) or (anim_v as Dictionary).is_empty():
		return
	var a: Variant = (anim_v as Dictionary).values()[0]
	if not (a is Dictionary):
		return
	var ad: Dictionary = a
	var cell0 := int(ad.get(&"cell0", 0))
	_water_frames = int(ad.get(&"frames", 0))
	_water_frametime = maxi(int(ad.get(&"frametime", 1)), 1)
	var cs := 1.0 / float(maxi(grid, 1))
	mat.set_shader_parameter(&"water_anim", Vector4(float(cell0 % grid) * cs, float(cell0 / grid) * cs, cs, float(int(ad.get(&"cols", 1)))))
	mat.set_shader_parameter(&"water_frame", 0.0)
	if _water_frames > 0 and Mc.clock != null:
		Mc.clock.tick.connect(_on_clock_water)
		_water_connected = true


# 票 R2-08 ①：Mc.clock.tick（游戏时间，暂停即停）→ 每 frametime tick 换一帧、循环；只写 uniform（零 draw call 增量）
func _on_clock_water(n: int) -> void:
	if _water_frames <= 0 or Mc.world == null:
		return
	if n % _water_frametime != 0:
		return
	_water_frame = (_water_frame + 1) % _water_frames
	Mc.world.block_material.set_shader_parameter(&"water_frame", float(_water_frame))


# 票 R2-08 ②：tint_face = block_tints.json（id → 六面着色类，StringName 键）；tint_colors / tint_count = 单群系 _BIOME_ID 的
# grass / foliage / water 色（shader uniform，下标 = 着色类，[0] 占位）。任一文件缺失 → push_warning、对应项不着色。
func _setup_tints(mat: ShaderMaterial) -> void:
	var tints_v: Variant = load(_TINTS_JSON)
	if tints_v is JSON and (tints_v as JSON).data is Dictionary:
		var src: Dictionary = (tints_v as JSON).data
		var face: Dictionary = {}
		for k: Variant in src.keys():
			var v: Variant = src[k]
			if String(k).begins_with("_") or not (v is Array) or (v as Array).size() != 6:
				continue
			var arr: PackedInt32Array = PackedInt32Array()
			for n: Variant in v:
				arr.append(int(n))
			face[StringName(String(k))] = arr
		mat.set_meta(&"tint_face", face)
	else:
		push_warning("vanilla: block_tints.json 缺失（先跑 node godot/tools/bake-block-atlas.mjs），群系着色关闭")
	var biome_v: Variant = load(_BIOME_JSON)
	if biome_v is JSON and (biome_v as JSON).data is Dictionary:
		var bdata: Dictionary = (biome_v as JSON).data
		var biomes: Variant = bdata.get(&"biomes", {})
		var b: Variant = (biomes as Dictionary).get(_BIOME_ID, null) if biomes is Dictionary else null
		if b is Dictionary:
			var bd: Dictionary = b
			# uniform tint_colors[8]（下标 = 着色类：1 grass / 2 foliage / 3 water，其余占位黑）+ tint_count = 4；色值只住 shader，不进顶点
			var colors := PackedColorArray([Color.BLACK,
				Color.html(String(bd.get(&"grass_color", "#FFFFFF"))),
				Color.html(String(bd.get(&"foliage_color", "#FFFFFF"))),
				Color.html(String(bd.get(&"water_color", bdata.get(&"default_water_color", "#FFFFFF"))))])
			var count := colors.size()  # 有效类号 1..count−1（1 grass / 2 foliage / 3 water）
			while colors.size() < 8:
				colors.append(Color.BLACK)
			mat.set_shader_parameter(&"tint_colors", colors)
			mat.set_shader_parameter(&"tint_count", count)
		else:
			push_warning("vanilla: biome_colors.json 缺群系 " + String(_BIOME_ID) + "，群系着色关闭")
	else:
		push_warning("vanilla: biome_colors.json 缺失（先跑 node godot/tools/bake-biome-colors.mjs），群系着色关闭")


# ===== break_ticks（B1 §2.3 / mc-canonical-verification #2/#3；返回破坏所需 tick 数） =====
# state/tool/ctx 纯读：ctx = {is_underwater, is_on_ground, haste, mining_fatigue}
func _on_break_ticks(state: McBlockState, tool: McStack, ctx: Dictionary) -> int:
	var def := state.def() if state != null else null
	if def == null:
		return 1
	var h := def.hardness
	if h < 0:
		return -1
	if h == 0:
		return 0
	var speed := 1.0
	var best := false
	var tier := 0
	var ttype := ""
	if tool != null and not tool.is_empty() and Mc.items.has(tool.item_id):
		var t: Dictionary = (Mc.items.get_def(tool.item_id) as McItemDef).tool
		if not t.is_empty() and t.has("type"):
			ttype = String(t["type"])
			tier = int(t.get("tier", 0))
			best = def.tags.has(StringName("minecraft:mineable/" + ttype))
			if best:
				speed = float(t.get("speed", 1))
	# canHarvest（V#2/#6）：采集等级需求 = loot 表 requires_tool（石/煤 = 木 0、铁系 = 石 1、
	# 钻系 = 铁 2、黑曜石 = 钻 3）为主，needs_* 标签 tier 叠加校验；表无 requires_tool → 徒手可采
	var req_type := ""
	var req_tier := -1
	var entry_v: Variant = _loot.get(String(def.id))
	if entry_v is Dictionary and (entry_v as Dictionary).has("requires_tool"):
		var req: Dictionary = (entry_v as Dictionary)["requires_tool"]
		req_type = String(req.get("type", ""))
		req_tier = int(req.get("tier", 0))
	var tag_need := 0
	if def.tags.has(&"minecraft:needs_diamond_tool"):
		tag_need = 3
	elif def.tags.has(&"minecraft:needs_iron_tool"):
		tag_need = 2
	elif def.tags.has(&"minecraft:needs_stone_tool"):
		tag_need = 1
	var can_harvest := true
	if req_tier >= 0:
		can_harvest = ttype == req_type and tier >= req_tier
	if tag_need > 0:
		can_harvest = can_harvest and tier >= tag_need
	if best and not can_harvest:
		speed = 1.0  # 最佳工具但等级不足 → 速度倍率直接取 1（V#2 补充）
	speed *= 1.0 + 0.2 * float(ctx.get("haste", 0))
	if bool(ctx.get("is_underwater", false)):
		speed /= 5.0
	if not bool(ctx.get("is_on_ground", true)):
		speed /= 5.0
	speed *= pow(0.3, minf(float(ctx.get("mining_fatigue", 0)), 4.0))
	if speed >= 30.0 * h:
		return 0  # 瞬破阈值 speed ≥ 30 × hardness
	var denom := 30.0 if can_harvest else 100.0
	return int(ceil(1.0 / (speed / h / denom)))


# ===== block_drops（loot/blocks.json 精简表；返回 Array[McStack]，纯函数不 spawn） =====
func _on_block_drops(state: McBlockState, tool: McStack, cause: StringName) -> Array:
	var def := state.def() if state != null else null
	if def == null or state.is_air():
		return []
	var entry_v: Variant = _loot.get(String(state.def_id))
	# 表缺 → [自身物品]（API §3.11 缺省列）
	if not (entry_v is Dictionary):
		return _self_drop(def.id)
	var entry: Dictionary = entry_v
	# 爆炸不查 requires_tool（Java：工具门控只在玩家挖掘路径；TNT 炸石头照样掉圆石）
	if cause != &"explosion" and not _tool_ok(def, entry, tool):
		return []
	var chance := 1.0
	if cause == &"explosion" and Mc.hooks != null:
		var rule_cb := Mc.hooks.get_hook(&"rule")
		chance = float(rule_cb.call(&"explosion_drop_chance", 1.0)) if rule_cb.is_valid() else 1.0
	var out: Array = []
	var stopped := false
	for pool_v in entry.get("drops", []):
		if stopped:
			break
		if not (pool_v is Dictionary):
			continue
		var pool: Dictionary = pool_v
		# 爆炸 → 每项按 rule("explosion_drop_chance") 抽签（R-10）；普通 → 按 pool.chance
		var p := chance if cause == &"explosion" else float(pool.get("chance", 1.0))
		if p < 1.0 and _loot_rng().randf() >= p:
			continue
		var n := int(pool.get("min", 1))
		var mx := int(pool.get("max", n))
		if mx > n:
			n = _loot_rng().randi_range(n, mx)
		var s := Mc.items.stack(StringName(String(pool.get("item", ""))), maxi(n, 1))  # 经门面工厂（S14 禁 pack new 公开类）
		out.append(s)
		if bool(pool.get("exclusive", false)):
			stopped = true
	return out


# requires_tool 不满足 → 无掉落（能破坏但无掉落，B1 §2.5）；无 requires_tool → 放行
func _tool_ok(def: McBlockDef, entry: Dictionary, tool: McStack) -> bool:
	var req_v: Variant = entry.get("requires_tool")
	if not (req_v is Dictionary):
		return true
	var req: Dictionary = req_v
	if tool == null or tool.is_empty() or not Mc.items.has(tool.item_id):
		return false
	var t: Dictionary = (Mc.items.get_def(tool.item_id) as McItemDef).tool
	if t.is_empty():
		return false
	var ttype := String(t.get("type", ""))
	var want := String(req.get("type", ""))
	var tier := int(t.get("tier", 0))
	var need := int(req.get("tier", 0))
	return ttype == want and tier >= need \
		and def.tags.has(StringName("minecraft:mineable/" + want))


# ===== xp_reward：source = {block, state} 读 loot 表 xp 区间；source = {entity} 读 rule("mob_xp")
# （票 W8-03 契约 5：玩家击杀门控 = ctx.attacker is McPlayer；非玩家击杀 → 无 XP）
func _on_xp_reward(source: Dictionary, ctx: Dictionary) -> int:
	var ent_v: Variant = source.get("entity")
	if ent_v is McEntity:
		var e := ent_v as McEntity
		if not (ctx.get("attacker") is McPlayer) or e.def == null:
			return 0
		var rule_cb := Mc.hooks.get_hook(&"rule")
		var table: Dictionary = rule_cb.call(&"mob_xp", {}) if rule_cb.is_valid() else {}
		var key := String(e.def.id)
		if not table.has(key):
			# 票 W9-01 契约 6：被动 XP = rule("passive_xp") 表（零包 / 键缺 → 0，T3 安全）
			table = rule_cb.call(&"passive_xp", {}) if rule_cb.is_valid() else {}
		var v: Variant = table.get(key, 0)
		return int(v)
	var state_v: Variant = source.get("state")
	if not (state_v is McBlockState):
		return 0
	var state: McBlockState = state_v
	var entry_v: Variant = _loot.get(String(state.def_id))
	if not (entry_v is Dictionary):
		return 0
	var xp_v: Variant = (entry_v as Dictionary).get("xp")
	if not (xp_v is Array) or (xp_v as Array).size() < 2:
		return 0
	var arr: Array = xp_v
	return _loot_rng().randi_range(int(arr[0]), int(arr[1]))


# ===== 票 W8-03 契约 5：damage_amount——amount × rule("difficulty_scale")（1.0 普通；儿童包切点）=====
# 票 W9-02 契约 8：犰狳缩壳减伤——victim data.shell 真 → amount × rule("shell_damage_mult")（0.1）
func _on_damage_amount(target, amount: float, _source: Dictionary) -> float:
	var rule_cb := Mc.hooks.get_hook(&"rule")
	var scale: float = rule_cb.call(&"difficulty_scale", 1.0) if rule_cb.is_valid() else 1.0
	if target is McEntity and (target as McEntity).def != null \
			and (target as McEntity).def.id == &"minecraft:armadillo" \
			and bool((target as McEntity).data.get("shell", false)):
		var mult: float = rule_cb.call(&"shell_damage_mult", 1.0) if rule_cb.is_valid() else 1.0
		return amount * scale * mult
	return amount * scale


# ===== 票 W8-03 契约 5：entity_drops——读 loot/entities/<id>.json（bake-entity-loot.mjs 从 jar 烘）：
# 条目 {item, min, max, chance, requires_player_kill, looting_bonus}；requires_player_kill →
# ctx.last_attacker is McPlayer 才掉；ctx.looting_level 每级 + looting_bonus（M1 恒 0，键留）
func _on_entity_drops(e: McEntity, ctx: Dictionary) -> Array:
	if e == null or e.def == null:
		return []
	var entries := _entity_loot_table(String(e.def.id))
	var by_player: bool = ctx.get("last_attacker") is McPlayer
	var looting := int(ctx.get("looting_level", 0))
	var out: Array = []
	for entry_v in entries:
		if not (entry_v is Dictionary):
			continue
		var entry: Dictionary = entry_v
		if bool(entry.get("requires_player_kill", false)) and not by_player:
			continue
		var chance := float(entry.get("chance", 1.0))
		if chance < 1.0 and _loot_rng().randf() >= chance:
			continue
		var lo: int = maxi(int(entry.get("min", 1)), 0)
		var hi := maxi(int(entry.get("max", lo)), lo)
		var n := _loot_rng().randi_range(lo, hi) + looting * int(entry.get("looting_bonus", 0))
		if n <= 0:
			continue
		var id := StringName(String(entry.get("item", "")))
		# 票 W9-04 契约 3③：着火死亡（ctx.burning，引擎 _settle_loot 塞——待 W9-03 后补 mc_entity 2 行）
		# → 有 cooked_item 的条目掉熟肉（jar furnace_smelt + entity_properties on_fire 分支烘）
		if bool(ctx.get("burning", false)) and entry.has("cooked_item"):
			id = StringName(String(entry.get("cooked_item", "")))
		if not Mc.items.has(id):
			continue
		out.append(Mc.items.stack(id, n))
	return out


# loot/entities/<id>.json 懒读缓存（表缺 / 非 JSON → 空表）
func _entity_loot_table(id: String) -> Array:
	if _entity_loot.has(id):
		return _entity_loot[id]
	var res: Variant = load("res://packs/vanilla/loot/entities/%s.json" % id.trim_prefix("minecraft:"))
	var arr: Array = []
	if res is JSON and (res as JSON).data is Array:
		arr = (res as JSON).data
	_entity_loot[id] = arr
	return arr


# can_edit 缺省放行（第一版无禁放清单；儿童包可再注册低 priority 覆盖）
func _on_can_edit(_kind: StringName, _pos: Vector3i, _state: McBlockState, _player) -> bool:
	return true


# ===== 票 W7-05 契约 3：can_spawn——Java 1.18+ 敌对规则（数值全经 rule，V#39–#41）=====
# 票 W9-04 契约 5：被动 / 环境分支——cap 按类别（mob_cap[category]）、不需黑暗 / 不抽签、
# spawn_passive_grass_only 真 → 脚下方块必须是草方块（ctx.ground 引擎塞）；ambient M1 平原
# 无洞穴不刷（spawn_table_ambient 留空 ⇒ 引擎侧天然不尝试，此分支仅兜底）；aquatic 不刷。
# 票 R2-10：ctx.from_generation 真（地形生成动物群）→ 跳过类别上限门，草方块门等其余条件照旧。
func _on_can_spawn(def: McEntityDef, _pos: Vector3, ctx: Dictionary) -> bool:
	if def == null or def.category == &"aquatic":
		return false
	var rules := Mc.hooks.get_hook(&"rule")
	var r := func(name: StringName, default: Variant) -> Variant:
		return rules.call(name, default) if rules.is_valid() else default
	var cap_table: Dictionary = r.call(&"mob_cap", {})
	var cap: int = int(float(cap_table.get(String(def.category), 0)) \
		* float(int(ctx.get("chunk_count", 0))) / 289.0)
	# 票 R2-10（lead 裁决，对齐原版）：地形生成动物群（ctx.from_generation）不做类别上限门；
	# 周期性刷新 ctx 不带此键 ⇒ 上限门照常
	if not bool(ctx.get("from_generation", false)) \
			and int(ctx.get("category_count", 0)) >= cap:
		return false
	if def.category != &"hostile":
		# 被动 / 环境：草方块门（规则开时）+ 不需黑暗（原版被动昼刷）
		if bool(r.call(&"spawn_passive_grass_only", false)) \
				and ctx.get("ground", &"") != &"minecraft:grass_block":
			return false
		return true
	if int(ctx.get("block_light", 0)) != 0:
		return false  # Java 1.18+ 敌对方块光必须 0
	var sky := int(ctx.get("sky_light", 0))
	if sky > int(r.call(&"spawn_max_sky_light", 0)):
		return false
	if sky > _loot_rng().randi_range(0, int(r.call(&"spawn_sky_roll_max", 0))):
		return false  # 抽签（V#39；rng 同 _loot_rng 世界种子派生）
	if not bool(ctx.get("is_surface", false)):
		return false  # M1 无洞穴
	return true


# ===== 票 W5-04：exhaustion 钩子——查 rule("exhaustion") 疲劳表原样返回（API §3.11）=====# amount = 1（事件型）/ 位移米数（sprint / swim）/ 回复 HP 数（regen）；表缺的 action = 0（如 damage:fall）
func _on_exhaustion(amount: float, action: StringName, _player) -> float:
	var rule_cb := Mc.hooks.get_hook(&"rule")
	var table: Dictionary = rule_cb.call(&"exhaustion", {}) if rule_cb.is_valid() else {}
	return float(table.get(String(action), 0.0)) * amount


# ===== 票 W5-04：death_penalty 钩子——引擎死亡流程 W6-02 接；先按 API §3.11 注册原版缺省 =====
# drop_inventory = !keepInventory；xp = 死亡经验倍率 1.0（引擎按等级公式折算，计划 §1.4）
func _on_death_penalty(_player) -> Dictionary:
	var rule_cb := Mc.hooks.get_hook(&"rule")
	var keep: bool = bool(rule_cb.call(&"keep_inventory", false)) if rule_cb.is_valid() else false
	return {"drop_inventory": not keep, "xp": 1.0}


func _self_drop(id: StringName) -> Array:
	if not Mc.items.has(id):
		return []
	var s := Mc.items.stack(id, 1)  # 经门面工厂（S14 禁 pack new 公开类）
	return [s]


func _loot_rng() -> RandomNumberGenerator:
	if _rng == null:
		_rng = RandomNumberGenerator.new()
		_rng.seed = Mc.world.seed if Mc.world != null else 0
	return _rng


# ===== 熔炉状态机（票 W5-03 契约 4/5；计划 §1.2 七步） =====

# 状态是否为熔炉类容器（对任何 screen == furnace 的 def 生效，TrialPack trial:oven 零脚本受益）
func _is_furnace(st: McBlockState) -> bool:
	return st != null and not st.is_air() and st.def() != null \
		and (st.def() as McBlockDef).screen == &"furnace"


# block_edited 唤醒源：新熔炉 → 订阅容器 + 唤醒；旧熔炉 → 非熔炉 → 退订 / 取消 / 掉经验
func _on_furnace_block_edited(pos: Vector3i, old: McBlockState, new: McBlockState,
		_cause: StringName) -> void:
	var new_is := _is_furnace(new)
	var old_is := _is_furnace(old)
	if new_is and not old_is:
		_furnace_watch(pos)
		_furnace_wake(pos)
	elif new_is and old_is:
		_furnace_wake(pos)  # lit 翻转（cause = pack）幂等唤醒；已有计划刻则不重排
	elif old_is and not new_is:
		_furnace_unwatch(pos)


# 订阅容器 changed（首次）；_watched[pos] = {inv, cb}——存 bound Callable，退订按同一对象比对
#（W5 审查 §2：此前用未 bind 的 _on_furnace_container_changed 做 is_connected / disconnect，Callable 不等 → 死退订）
func _furnace_watch(pos: Vector3i) -> void:
	if _watched.has(pos):
		return
	var inv := Mc.world.get_container(pos)
	if inv == null:
		return
	var cb := _on_furnace_container_changed.bind(pos)
	if not inv.changed.is_connected(cb):
		inv.changed.connect(cb)
	_watched[pos] = {"inv": inv, "cb": cb}


# 按登记的 bound Callable 断开容器订阅（容器失效 / 已断则跳过）
func _furnace_disconnect(pos: Vector3i) -> void:
	var w: Dictionary = _watched.get(pos, {})
	var inv: McInventory = w.get("inv")
	var cb: Callable = w.get("cb", Callable())
	if inv != null and is_instance_valid(inv) and cb.is_valid() and inv.changed.is_connected(cb):
		inv.changed.disconnect(cb)


func _furnace_unwatch(pos: Vector3i) -> void:
	if _watched.has(pos):
		_furnace_disconnect(pos)
		_watched.erase(pos)
	if _scheduled.has(pos):
		Mc.clock.cancel(int(_scheduled[pos]))
		_scheduled.erase(pos)
	# 原版：经验存方块内、破坏时掉（取产物不掉）；取整 ≥ 1 才掉 1 球（M1 不拆分）
	var f: Dictionary = _furnaces.get(pos, {})
	var xp := float(f.get("xp", 0.0))
	if xp >= 1.0:
		Mc.entities.spawn(&"mc:xp_orb", Vector3(pos) + Vector3(0.5, 0.5, 0.5),
			{"value": int(floor(xp))})
	_furnaces.erase(pos)


func _on_furnace_container_changed(pos: Vector3i) -> void:
	_furnace_wake(pos)


func _on_furnace_chunk_ready(cx: int, cz: int) -> void:
	for pos_v: Variant in _furnaces.keys():
		var pos := Vector3i(pos_v)
		if Mc.world.chunk_of(pos) == Vector2i(cx, cz):
			_furnace_wake(pos)


func _on_furnace_world_started(_seed: int, _slot: int) -> void:
	_rng = null  # W5 审查 §2：掉落 / 经验随机随世界重播种（此前跨世界沿用首世界 seed）
	for pos_v: Variant in _furnaces.keys():
		_furnace_wake(Vector3i(pos_v))


func _on_furnace_world_ended() -> void:
	for pos_v: Variant in _scheduled.keys():
		Mc.clock.cancel(int(_scheduled[pos_v]))
	_scheduled.clear()
	_ticking = false  # W5 审查 R1：会话结束复位（否则下一世界四个唤醒源全被 _furnace_wake 早退拦死）
	# W5 审查 §2：逐个断开容器订阅（容器若被 HUD / 测试持引用 → 悬挂连接跨会话）
	for pos_v: Variant in _watched.keys():
		_furnace_disconnect(Vector3i(pos_v))
	_watched.clear()
	_furnaces.clear()


# 票 W7-04 契约 1：受伤实体的 data["hurt_by"] = 攻击者（存活 Node3D；无攻击者 / 自伤 → 不写）。
# 票 W8-03 契约 4：entity_hurt 载荷改 3 元 [entity, amount, source]（API §3.10）
# 票 W8-02 契约 5：末影人被击 → data.angry = true + tp_cd = 0（下一刻立即可瞬移）
func _on_entity_hurt(entity: McEntity, _amount: float, source: Variant) -> void:
	var attacker: Variant = source.get("attacker") if source is Dictionary else null
	if attacker is Node3D and is_instance_valid(attacker) and attacker != entity:
		entity.data["hurt_by"] = attacker
	if entity != null and entity.def != null and entity.def.id == &"minecraft:enderman":
		entity.data["angry"] = true
		entity.data["tp_cd"] = 0
	# 票 W9-01 契约 7：狼群同仇——受害者为 wolf 且攻击者是玩家 / 实体 → 半径内同 def 写 hurt_by
	# （广播直写 data，不经 damage ⇒ 不发 entity_hurt ⇒ 天然不递归）
	if entity != null and entity.def != null and entity.def.id == &"minecraft:wolf" \
			and (attacker is McPlayer or attacker is McEntity):
		var rule_cb2 := Mc.hooks.get_hook(&"rule")
		var radius: float = rule_cb2.call(&"wolf_pack_radius", 0.0) if rule_cb2.is_valid() else 0.0
		if radius > 0.0:
			for other_v in Mc.entities.overlap(entity.global_position, radius):
				var other := other_v as McEntity
				if other != null and other != entity and other.def != null \
						and other.def.id == &"minecraft:wolf":
					other.data["hurt_by"] = attacker
	# 票 W9-02 契约 4：北极熊护幼——幼崽被打 → 半径内成年熊（baby != true）写 hurt_by；
	# 成年熊自身被击走常规 HurtByTarget（本分支只对幼崽）
	if entity != null and entity.def != null and entity.def.id == &"minecraft:polar_bear" \
			and bool(entity.data.get("baby", false)) \
			and (attacker is McPlayer or attacker is McEntity):
		var rule_cb3 := Mc.hooks.get_hook(&"rule")
		var cub_r: float = rule_cb3.call(&"polar_bear_cub_radius", 0.0) if rule_cb3.is_valid() else 0.0
		if cub_r > 0.0:
			for bear_v in Mc.entities.overlap(entity.global_position, cub_r):
				var bear := bear_v as McEntity
				if bear != null and bear != entity and bear.def != null \
						and bear.def.id == &"minecraft:polar_bear" \
						and not bool(bear.data.get("baby", false)):
					bear.data["hurt_by"] = attacker


# ===== 票 W9-02 契约 4/7：spawn 随机（e.rng 按 seed 派生 ⇒ 同 seed 可复现）=====
# 北极熊：20% 幼崽（data.baby = true + visual 缩 0.5，M1 简化；HP 不变记偏差）；
# 马 / 驴：health 只读 ⇒ heal(randi_range(15, 30) − health)（初值 = def 15 ⇒ 补到 15–30）
func _on_entity_spawned(payload: Array) -> void:
	if payload.size() < 1 or not (payload[0] is McEntity):
		return
	var e := payload[0] as McEntity
	if e.def == null:
		return
	var vis := e.find_child("visual", true, false) as Node3D
	if e.def.id == &"minecraft:polar_bear":
		var baby := e.rng.randf() < 0.2
		if baby:
			e.data["baby"] = true
			if vis != null:
				vis.scale = Vector3(0.5, 0.5, 0.5)
	elif e.def.id == &"minecraft:horse" or e.def.id == &"minecraft:donkey":
		e.heal(float(e.rng.randi_range(15, 30)) - e.health)


# ===== 票 W8-02 契约 7：史莱姆分裂（entity_died 回调；3 def 方案——大 / 中 / 小各自 def）=====
# 大 → 2–4 只 slime_medium、中 → slime_small、小 → 无；子代继承 data.hurt_by（HurtByTarget 链）
func _on_entity_died(entity: McEntity, _cause: StringName) -> void:
	if entity == null or entity.def == null:
		return
	var next := &""
	if entity.def.id == &"minecraft:slime":
		next = &"minecraft:slime_medium"
	elif entity.def.id == &"minecraft:slime_medium":
		next = &"minecraft:slime_small"
	if next == &"":
		return
	var n := 2 + entity.rng.randi_range(0, 2)
	var by: Variant = entity.data.get("hurt_by")
	for i in n:
		var off := Vector3(entity.rng.randf_range(-1.0, 1.0), 0.1, entity.rng.randf_range(-1.0, 1.0))
		var payload := {}
		if by is Node3D:
			payload["hurt_by"] = by
		Mc.entities.spawn(next, entity.global_position + off, payload)


# ===== 票 W8-02 契约 5：末影人被直视激怒（每 10 tick：玩家 look_target 命中该末影人 + 它能看见玩家眼）=====
# 偏差（记票尾）：契约原文「视线夹角 < 10°」以 look_target() 命中实体为代理（reach_entity 3 格口径，公开 API）
func _on_clock_anger(n: int) -> void:
	if n % 10 != 0:
		return
	var p := Mc.game.player if Mc.game != null else null
	if p == null or not is_instance_valid(p) or p.health <= 0.0:
		return
	for e in Mc.entities.all():
		if not is_instance_valid(e) or e.def == null or e.def.id != &"minecraft:enderman":
			continue
		if bool(e.data.get("angry", false)):
			continue
		var hit := p.look_target()
		if hit != null and hit.hit_kind == &"entity" and hit.entity == e \
				and e.can_see(p.eye_pos()):
			e.data["angry"] = true
			e.data["target"] = p


# 无计划刻且活跃〔容器存在 且（burn_left > 0 或 可开始）〕→ 排 1 刻
func _furnace_wake(pos: Vector3i) -> void:
	if _ticking or _scheduled.has(pos):
		return
	var inv := Mc.world.get_container(pos)
	if inv == null:
		return
	var f: Dictionary = _furnaces.get(pos, {"burn_left": 0, "burn_max": 0, "cook": 0, "xp": 0.0})
	var burn_left := int(f.get("burn_left", 0))
	if burn_left <= 0 and not _furnace_can_start(inv):
		return
	_furnaces[pos] = f
	_furnace_watch(pos)
	_scheduled[pos] = Mc.clock.schedule(1, _tick_furnace.bind(pos))


# 可烧：燃料非空且 > 0，且输入配方非空、输出可收；空槽（count 0 栈仍带 item_id）不算燃料
func _furnace_can_start(inv: McInventory) -> bool:
	if inv.get_slot(1).is_empty():
		return false
	if Mc.recipes.fuel_ticks(inv.get_slot(1).item_id) <= 0:
		return false
	return _furnace_recipe(inv) != null


# 输入槽配方；输出格满（同 id 且不可叠）→ null（不可烧，cook 保留）
func _furnace_recipe(inv: McInventory) -> McRecipe:
	var input := inv.get_slot(0)
	if input.is_empty():
		return null
	var recipe := Mc.recipes.smelt_result(input.item_id)
	if recipe == null:
		return null
	var out := inv.get_slot(2)
	if not out.is_empty() and (out.item_id != recipe.result_id
			or not out.can_merge(Mc.items.stack(recipe.result_id, out.count + recipe.result_count))):
		return null  # 输出满：按整份产量判叠（W5 审查 §2：原按 +1 判，result_count > 1 近 64 时 with_count 钳位静默丢件）
	return recipe


# 计划刻（每活跃熔炉每刻 1 次；handler 纯快，两次赋值级别）
func _tick_furnace(pos: Vector3i) -> void:
	_scheduled.erase(pos)  # 首行：单飞；末尾按条件再排
	_ticking = true  # 抑制 tick 内 set_slot → changed → wake 的重入（末尾统一决定去留）
	var inv := Mc.world.get_container(pos)
	if inv == null:
		# ① 列未加载 / 容器 null → 停排，状态保留。W5 审查 R1：早退必须复位 _ticking，否则全会话熔炉哑火
		#（chunk_ready / world_started / changed / block_edited 四个唤醒源全被 _furnace_wake 早退拦死）
		_ticking = false
		return
	var f: Dictionary = _furnaces.get(pos, {"burn_left": 0, "burn_max": 0, "cook": 0, "xp": 0.0})
	var burn_left := int(f.get("burn_left", 0))
	var burn_max := int(f.get("burn_max", 0))
	var cook := int(f.get("cook", 0))
	var xp := float(f.get("xp", 0.0))
	# ② 燃烧计时
	if burn_left > 0:
		burn_left -= 1
	# ③ 点火：burn 尽 + 可烧 + 燃料 > 0 → 整件燃料入炉（V#28 点火瞬间整件消耗）
	var recipe := _furnace_recipe(inv)
	if burn_left <= 0 and recipe != null and not inv.get_slot(1).is_empty():
		# 空槽（count 0 栈仍带 item_id）不得点火——is_empty 先判
		var ft := Mc.recipes.fuel_ticks(inv.get_slot(1).item_id)
		if ft > 0:
			burn_left = ft
			burn_max = ft
			var fuel := inv.get_slot(1)
			inv.set_slot(1, fuel.with_count(fuel.count - 1))
	# ④ 烧炼推进：burn > 0 且可烧 → cook +1；到 cook_ticks → 出货 / 输入 −1 / 累经验 / 清零
	recipe = _furnace_recipe(inv)
	if burn_left > 0 and recipe != null:
		cook += 1
		if cook >= recipe.cook_ticks:
			var out := inv.get_slot(2)
			if out.is_empty():
				inv.set_slot(2, Mc.items.stack(recipe.result_id, recipe.result_count))
			else:
				inv.set_slot(2, out.with_count(out.count + recipe.result_count))
			var input := inv.get_slot(0)
			inv.set_slot(0, input.with_count(input.count - 1))
			xp += recipe.xp
			cook = 0
	# ⑤ lit 应然态翻转（唯一写入口 Mc.world.edit，cause = pack；def 无 lit 属性则不翻）
	var st := Mc.world.get_block(pos)
	var want_lit := burn_left > 0
	if st != null and st.def() != null and (st.def() as McBlockDef).properties.has(&"lit") \
			and bool(st.get_prop(&"lit")) != want_lit:
		Mc.world.edit(pos, st.with({"lit": want_lit}), &"pack")
	# ⑥ 进度事件（比例 0–1）
	var burn_ratio := float(burn_left) / float(maxi(burn_max, 1))
	var cook_ratio := 0.0
	if recipe != null:
		cook_ratio = float(cook) / float(maxi(recipe.cook_ticks, 1))
	Mc.events.emit(&"furnace_progress", [pos, burn_ratio, cook_ratio])
	# ⑦ 仍活跃 → 再排；否则停（lit 翻回 false 已在 ⑤ 处理）
	f = {"burn_left": burn_left, "burn_max": burn_max, "cook": cook, "xp": xp}
	_furnaces[pos] = f
	var active := burn_left > 0
	if not active and _furnace_can_start(inv):
		active = true
	if active:
		_scheduled[pos] = Mc.clock.schedule(1, _tick_furnace.bind(pos))
	_ticking = false


# ===== 存档片段 vanilla:furnaces（票 W5-03 契约 3；{"x,y,z": [burn_left, burn_max, cook, xp]}） =====

func _furnaces_save() -> Dictionary:
	var out: Dictionary = {}
	for pos_v: Variant in _furnaces.keys():
		var pos := Vector3i(pos_v)
		var f: Dictionary = _furnaces[pos_v]
		out["%d,%d,%d" % [pos.x, pos.y, pos.z]] = [
			int(f.get("burn_left", 0)), int(f.get("burn_max", 0)),
			int(f.get("cook", 0)), float(f.get("xp", 0.0)),
		]
	return out


func _furnaces_load(data: Dictionary, _version: int) -> bool:
	_furnaces.clear()
	for key_v: Variant in data.keys():
		var parts := String(key_v).split(",")
		var arr_v: Variant = data[key_v]
		if parts.size() != 3 or not (arr_v is Array) or (arr_v as Array).size() < 4:
			push_warning("vanilla: furnaces 片段键坏（%s），跳过" % String(key_v))
			continue
		var arr: Array = arr_v
		_furnaces[Vector3i(int(parts[0]), int(parts[1]), int(parts[2]))] = {
			"burn_left": int(arr[0]), "burn_max": int(arr[1]),
			"cook": int(arr[2]), "xp": float(arr[3]),
		}
	return true
