## break_settlement.gd — internal
## 职责：破坏结算（票 W4-05 契约 1）：settle = block_drops 钩子 → spawn mc:item → xp_reward 钩子 → spawn mc:xp_orb；apply_durability = 原 McPlayer._break_block 耐久段（R-12）。由 McWorld.edit() 的 tick 结算（_flush_edits）按 cause 调用，调用方不再"先 edit 再调 _settle_drops"
## interface: settle(world, pos, old, tool, cause) -> Array[McStack] · apply_durability(player, tool, drops, from_hit := false)
## 依赖: Mc（hooks/entities）、world_topology、McStack / McItemDef（引擎值类型）
## 可测性: headless GUT tests/unit/test_mining.gd（白盒直调 settle）；时序经 _flush_edits 下 tick 同拍验证
## 禁止事项: 不加 class_name（internal 口径）；全 static；钩子 handler 纯读（spawn 在本文件统一做）
extends RefCounted

const _Topo := preload("res://mc_engine/internal/world_topology.gd")


# 破坏掉落 / 经验结算（原 McWorld._settle_drops 逻辑原样搬入）：drops = block_drops 钩子
# （缺省 = 自身物品）→ 每 drop spawn mc:item 于 cell_center(pos)，初速 = world._rng 的
# (±0.1, 0.2, ±0.1) 格/刻；xp = xp_reward 钩子 > 0 → spawn mc:xp_orb。返回实际掉落 Array[McStack]。
static func settle(world, pos: Vector3i, old: McBlockState, tool: McStack, cause: StringName) -> Array:
	world._ensure_rng()
	var drops := _default_drops(old)
	if Mc.hooks != null:
		var cb := Mc.hooks.get_hook(&"block_drops")
		if cb.is_valid():
			drops = cb.call(old, tool, cause)
	var out: Array = []
	if drops is Array:
		for d_v in drops:
			if not (d_v is McStack):
				continue
			var d: McStack = d_v
			if d.is_empty():
				continue
			out.append(d)
			var e := Mc.entities.spawn(&"mc:item", _Topo.cell_center(pos), {
				"stack": {"item_id": d.item_id, "count": d.count, "data": d.data.duplicate()},
			})
			if e != null:
				e._v = Vector3(world._rng.randf_range(-0.1, 0.1), 0.2, world._rng.randf_range(-0.1, 0.1))  # t3:allow 掉落初速 ±0.1/0.2 格/刻（票 W2-04 契约 5）
	if Mc.hooks != null:
		var xcb := Mc.hooks.get_hook(&"xp_reward")
		if xcb.is_valid():
			var xp := int(xcb.call({"block": pos, "state": old}, {"tool": tool}))
			if xp > 0:
				Mc.entities.spawn(&"mc:xp_orb", _Topo.cell_center(pos), {"value": xp})
	return out


# 缺省掉落 = 自身物品（API §3.11 缺省列）；未注册物品 id → 无
static func _default_drops(old: McBlockState) -> Array:
	if old == null or old.is_air() or not Mc.items.has(old.def_id):
		return []
	return [Mc.items.stack(old.def_id, 1)]


# 耐久结算（原 McPlayer._break_block 耐久段）：drops 非空（挖掘路径）且 durability > 0 → data.damage + 1 →
# item_damaged；达上限清槽 + item_broke。仅在手持槽仍是同一栈对象时执行（期间换手持则不结算）。
# from_hit（票 W8-03 契约 2⑥）：攻击命中实体的耐久分支——跳过 drops 空 / mine 疲劳门，不新建函数
static func apply_durability(player, tool: McStack, drops: Array, from_hit := false) -> void:
	if not from_hit and drops.is_empty():
		return
	if not from_hit:
		player._exhaust(&"mine")  # 票 W5-04：破坏有掉落的方块 → mine 疲劳（表值 0.005 经 exhaustion 钩子）
	if tool.is_empty() or not Mc.items.has(tool.item_id):
		return
	if player.inventory.get_slot(player.selected_slot) != tool:
		return
	var idef := Mc.items.get_def(tool.item_id) as McItemDef
	if idef.durability <= 0:
		return
	var dmg := int(tool.data.get("damage", 0)) + 1
	tool.data["damage"] = dmg
	var snap := McStack.new()
	snap.item_id = tool.item_id
	snap.count = tool.count
	snap.data = tool.data.duplicate()
	Mc.events.emit(&"item_damaged", [player, snap, dmg])
	if dmg >= idef.durability:
		player.inventory.set_slot(player.selected_slot, McStack.new())
		Mc.events.emit(&"item_broke", [player, tool.item_id])
