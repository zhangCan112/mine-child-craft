## explosion.gd — internal
## 职责：爆炸结算（票 W8-02 契约 2，spec §7.4 S-26）——方块破坏 / 实体伤害 / 击退 / explosion 事件；细节见下方注释
## interface: static explode(world, center: Vector3, power: float, source: Node) -> void（mc_world.explode 转发）
## 依赖: Mc（events / entities）、internal/{rule_defaults, section}、McBlockState / McBlockDef
## 可测性: headless GUT tests/unit/test_hostile_others.gd（edit 造石墙 / 黑曜石 / 基岩对照）
## 禁止事项: 不加 class_name（internal 口径）；全 static；不 await；不用物理射线（world.raycast DDA）；
##   所有数值经 rule，仅 0.3（射线衰减步长 / 抗性系数，spec §7.4 结构常量）入 t3 file_allow
# 口径：半径 2×power；球内每格一条射线——每穿一格 I −= (0.3 + 0.3×rng)，命中非空气格再 −= (blast_resistance
# + 0.3)×0.3；到目标格 I > 0 且抗性 < cutoff → edit(pos, AIR, &"explosion")（掉落归 block_drops 钩子
# cause=explosion，W5-03 分支 + _flush_edits 结算）；抗性 ≥ cutoff（基岩 / 黑曜石）不破坏且阻断射线；
# 流体不破坏不阻断。实体伤害 (f²+f)×base×mult+add、击退沿爆心方向 × f × explosion_knockback；
# 视线被不透明方块挡 → f ×= explosion_occlusion_mult；末尾发 explosion 事件 [center: Vector3, power: float]。
extends RefCounted

const _Rule := preload("res://mc_engine/internal/rule_defaults.gd")
const _Section := preload("res://mc_engine/internal/section.gd")

# 射线步进 0.5 格（global_allow）：整数格跨度 ≤ 2 步即覆盖，视线判定足够
const _STEP := 0.5


# 爆炸入口（mc_world.explode 转发；world = Mc.world，同 tick 内所有 edit 同步入队、下一 tick 结算）
static func explode(world, center: Vector3, power: float, source: Node = null) -> void:
	var radius := 2.0 * power
	var cutoff := float(_Rule.value(&"explosion_resist_cutoff"))
	if radius <= 0.0 or cutoff <= 0.0:
		return  # 零包：cutoff 0 ⇒ 全部视为抗性 ⇒ 无爆炸（验收 1 ③ 口径）
	_destroy_blocks(world, center, radius, cutoff)
	_damage_entities(center, radius, source)
	Mc.events.emit(&"explosion", [center, power])


# 方块破坏：球内每格一条射线（从爆心到格心逐 0.5 格步进；I 初值 = 半径）
static func _destroy_blocks(world, center: Vector3, radius: float, cutoff: float) -> void:
	world._ensure_rng()
	var rng: RandomNumberGenerator = world._rng
	var c := Vector3i(floori(center.x), floori(center.y), floori(center.z))
	var ir := ceili(radius)
	for dx in range(-ir, ir + 1):
		for dy in range(-ir, ir + 1):
			for dz in range(-ir, ir + 1):
				var cell := c + Vector3i(dx, dy, dz)
				var target := Vector3(cell) + Vector3(0.5, 0.5, 0.5)
				if center.distance_to(target) > radius:
					continue
				_ray_destroy(world, center, target, radius, cutoff, rng)


# 单格射线：步进穿格衰减；抗性 ≥ cutoff 阻断（不破坏路径与目标）；流体不阻断不破坏
static func _ray_destroy(world, center: Vector3, target: Vector3, radius: float, cutoff: float,
		rng: RandomNumberGenerator) -> void:
	var to := target - center
	var dist := to.length()
	if dist < 0.01:
		return
	var dir := to / dist
	var steps := ceili(dist / _STEP)
	var intensity := radius  # I 初值 = R（契约 2 口径；按格距起算会让近格射线在到达前耗尽）
	var last := Vector3i(1 << 28, 0, 1 << 28)
	for i in range(1, steps + 1):
		var p := center + dir * (minf(float(i) * _STEP, dist))
		var cell := Vector3i(floori(p.x), floori(p.y), floori(p.z))
		if cell == last:
			continue
		last = cell
		intensity -= 0.3 + 0.3 * rng.randf()  # t3:allow 0.3 = 每进入一格衰减一次（spec §7.4「每格」口径；按半步衰减弹坑减半）
		if intensity <= 0.0:
			return
		var st = world.get_block(cell)  # 无类型赋值（world 参数无类型，:= 推断失败——mc_game 同款口径）
		if st == null or st.is_air():
			continue
		var d = st.def()
		if d == null or d.is_fluid:
			continue  # 流体不破坏不阻断
		if d.blast_resistance >= cutoff:
			return  # 基岩 / 黑曜石：阻断射线且自身不破坏
		intensity -= (d.blast_resistance + 0.3) * 0.3  # t3:allow 0.3 = 抗性衰减系数（spec §7.4 结构常量）
		if intensity <= 0.0:
			return
	# 到目标格仍有余量 → 破坏（同 tick 入队，下一 tick 结算事件 / 掉落 / 邻居）
	var tgt := Vector3i(floori(target.x), floori(target.y), floori(target.z))
	var ts = world.get_block(tgt)
	if ts == null or ts.is_air():
		return
	var td = ts.def()
	if td == null or td.is_fluid or td.blast_resistance >= cutoff:
		return
	world.edit(tgt, _Section._AIR, &"explosion")


# 实体伤害 + 击退：overlap 球（玩家 + 实体）；f = 1 − d/R；视线被方块挡 → f ×= occlusion_mult
static func _damage_entities(center: Vector3, radius: float, source: Node) -> void:
	var table_v: Variant = _Rule.value(&"explosion_damage")
	var table: Dictionary = table_v if table_v is Dictionary else {}
	var base := float(table.get("base", 0.0))
	var mult := float(table.get("mult", 0.0))
	var add := float(table.get("add", 0.0))
	var knock := float(_Rule.value(&"explosion_knockback"))
	var occl := float(_Rule.value(&"explosion_occlusion_mult"))
	var diff := float(_Rule.value(&"difficulty_scale"))
	for t_v in Mc.entities.overlap(center, radius,
			McEntities.LAYER_PLAYER | McEntities.LAYER_ENTITY):
		var t := t_v as Node3D
		if t == null or not is_instance_valid(t):
			continue
		if t == source:
			continue  # 票 W8-02 契约：爆源自爆走 despawn(true) 掉落链（先于爆炸自伤结算）
		var d := center.distance_to(t.global_position)
		var f := clampf(1.0 - d / radius, 0.0, 1.0)
		if f <= 0.0:
			continue
		var dir := (t.global_position - center) / maxf(d, 0.01)
		var aim := t.global_position + Vector3(0, 0.5, 0)  # 半高瞄准（脚部射线近距掠地误判，同 melee 口径）
		var adir := (aim - center).normalized()
		var origin := _clear_origin(center, adir)
		var hit := Mc.world.raycast(origin, adir, origin.distance_to(aim))
		if hit.hit_kind == &"block":
			f *= occl
		if f <= 0.0:
			continue
		if t.has_method("damage"):
			var dmg := ((f * f) + f) * base * mult + add
			if dmg > 0.0:
				t.call("damage", dmg * diff, {"kind": &"explosion", "attacker": source})
		if knock > 0.0 and t.has_method("knockback"):
			t.call("knockback", dir * f * knock)


# 视线起点净化：实体爆心取脚位（Java Creeper 口径），物理微沉降（y ≈ -1e-6）会让起点落在地面格内
# ⇒ 射线距离 0 命中 ⇒ 恒遮挡。起点在实心格内时沿射线每 _STEP 前移至离开该格（≤ 4 步覆盖单位格对角）。
static func _clear_origin(center: Vector3, dir: Vector3) -> Vector3:
	var c0 := Vector3i(floori(center.x), floori(center.y), floori(center.z))
	var probe := Mc.world.raycast(center, dir, 0.01)
	if probe.hit_kind != &"block":
		return center
	for k in range(4):  # 4 × _STEP = 2 格 > 单位格对角 √3
		var o := center + dir * (_STEP * float(k + 1))
		var ck := Vector3i(floori(o.x), floori(o.y), floori(o.z))
		if ck != c0:
			return o
	return center
