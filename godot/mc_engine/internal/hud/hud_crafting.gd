## hud_crafting.gd — internal
## 职责：两屏共用的合成消耗逻辑——合成格 changed → Mc.recipes.match（get_slot 快照）重算结果格；
##   结果格由非空变空（取走 1 次）→ 每个非空合成格 −1 + recipe_crafted 事件 + 重新 match（票 W3-04 契约 7）
## interface: setup(craft_inv, width, result_inv, player_inventory) · unbind()（无 class_name，仅 preload）
## 依赖: McInventory / McStack / Mc.recipes / Mc.items / Mc.events
## 可测性: headless GUT tests/unit/test_crafting_screen.gd
## 禁止事项: match 只吃 get_slot 快照（不传桥内 ItemStack）；_busy 守卫防 changed 回环；
##   回包（合成格 → 背包）由 hud_screen.gd 做，本文件不碰
extends RefCounted

var _craft: McInventory = null
var _width := 2
var _result: McInventory = null
var _player_inventory: McInventory = null
var _recipe: McRecipe = null
var _busy := false
var _had_result := false
var _consume_queued := false


func setup(craft_inv: McInventory, width: int, result_inv: McInventory,
		player_inventory: McInventory) -> void:
	_craft = craft_inv
	_width = width
	_result = result_inv
	_player_inventory = player_inventory
	_craft.changed.connect(_on_craft_changed)
	_result.changed.connect(_on_result_changed)
	_refresh()


# 断开全部连接（hud_screen.unbind 在回包前调用）；player_inventory 仅为后续 Shift 直入保留
func unbind() -> void:
	if _craft != null and _craft.changed.is_connected(_on_craft_changed):
		_craft.changed.disconnect(_on_craft_changed)
	if _result != null and _result.changed.is_connected(_on_result_changed):
		_result.changed.disconnect(_on_result_changed)
	_craft = null
	_result = null
	_player_inventory = null
	_recipe = null


# match 用快照（Array[McStack]），别传桥里的 ItemStack
func _snapshot() -> Array[McStack]:
	var grid: Array[McStack] = []
	for i in range(_width * _width):
		grid.append(_craft.get_slot(i))
	return grid


func _refresh() -> void:
	_recipe = Mc.recipes.match(_snapshot(), _width)
	_busy = true
	if _recipe != null:
		_result.set_slot(0, Mc.items.stack(_recipe.result_id, _recipe.result_count))
		_had_result = true
	else:
		_result.set_slot(0, McStack.new())
		_had_result = false
	_busy = false


func _on_craft_changed() -> void:
	if _busy:
		return
	_refresh()


# 结果格只拿（interaction_mode = 1）：由非空变空 = 取走 1 次 → 消耗；其余变化只同步标记。
# 消耗延迟到帧尾：取走发生在结果桥 push 回调内，同步消耗的补结果会撞上桥 _busy 守卫被丢（镜像失真，实测）
func _on_result_changed() -> void:
	if _busy:
		return
	var now_has := not _result.get_slot(0).is_empty()
	if _had_result and not now_has and _recipe != null and not _consume_queued:
		_consume_queued = true
		_consume.call_deferred()
	else:
		_had_result = now_has


# 取走 → 每个非空合成格 −1 → recipe_crafted → 重新 match（契约顺序）
func _consume() -> void:
	_consume_queued = false
	_busy = true
	var recipe := _recipe
	for i in range(_width * _width):
		var st := _craft.get_slot(i)
		if st.is_empty():
			continue
		if st.count <= 1:
			_craft.set_slot(i, McStack.new())
		else:
			st.count -= 1
			_craft.set_slot(i, st) # 经 set_slot 发 changed（镜像桥同步；_busy 守卫防回环）
	Mc.events.emit(&"recipe_crafted", [recipe, recipe.result_count])
	_busy = false
	_refresh()
