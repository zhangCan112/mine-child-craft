## vanilla_pack.gd — pack
## 职责：VanillaPack 入口；_setup 注册 rule 表（rules/rules.json）与挖掘/掉落钩子：break_ticks /
##   block_drops（loot/blocks.json + 工具等级 + 爆炸抽签）/ xp_reward / can_edit——票 W2-04 契约 7（T3）
## interface: 无公开成员（仅覆写 McPack._setup / _teardown，不写 class_name）
## 依赖: res://mc_engine/public/mc_pack.gd（extends McPack）、Mc.hooks / Mc.blocks / Mc.items / Mc.world
## 可测性: headless GUT godot/tests/unit/test_vanilla_pack.gd 与 test_mining / test_block_drops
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
# 掉落抽签 rng（懒播种自 Mc.world.seed）
var _rng: RandomNumberGenerator = null
# loot/blocks.json 解析缓存（_setup 期读一次）
var _loot: Dictionary = {}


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
	# 票 W4-05 契约 ⑤：vanilla 生成器由包自己注册（归属本包，unload 自动 _rollback 摘除）；
	# 顺序 = 地形 → 水 → 煤 → 树（_gen_chunk 内按 stage / priority / 注册序排序）
	for gen_sc in [_GenTerrain, _GenWater, _GenCoal, _GenTrees]:
		Mc.world.register_generator(gen_sc.new())
	# 票 W4-01 契约 6：登记 java_desktop 皮肤；mc_bare + 桌面（非触控）→ 直接切换
	Mc.hud.register_skin(load("res://packs/vanilla/hud/java_desktop/skin.tres"))
	if str(Mc.hud.get("_current_skin")) == "mc_bare" and not Mc.input.is_touch:
		Mc.hud.set_skin(&"java_desktop")


func _teardown() -> void:
	Mc.hud.set_skin(&"mc_bare")  # 卸包回落基皮肤（皮肤场景随包失效）
	for h in [_rule_handle, _break_handle, _drops_handle, _xp_handle, _can_edit_handle]:
		if h > 0:
			Mc.hooks.reset(h)
	_rule_handle = -1
	_break_handle = -1
	_drops_handle = -1
	_xp_handle = -1
	_can_edit_handle = -1
	_loot = {}
	_rng = null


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
	if not _tool_ok(def, entry, tool):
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


# ===== xp_reward：source = {block, state} 分支读 loot 表 xp 区间掷随机；其余 0 =====
func _on_xp_reward(source: Dictionary, _ctx: Dictionary) -> int:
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


# can_edit 缺省放行（第一版无禁放清单；儿童包可再注册低 priority 覆盖）
func _on_can_edit(_kind: StringName, _pos: Vector3i, _state: McBlockState, _player) -> bool:
	return true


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
