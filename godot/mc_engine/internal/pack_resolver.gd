extends RefCounted

static func resolve(manifests: Array[Dictionary]) -> Dictionary:
	var known: Dictionary = {}
	var by_id: Dictionary = {}
	for m in manifests:
		var id := String(m.get("id", ""))
		if id == "":
			return _fail("manifest 缺 id")
		if known.has(id):
			return _fail("重复包 id %s" % id)
		known[id] = true
		by_id[id] = m
	for m in manifests:
		var id := String(m.get("id", ""))
		var deps_v: Variant = m.get("depends", [])
		if not (deps_v is Array):
			return _fail("%s depends 须为数组" % id)
		for dep_v: Variant in (deps_v as Array):
			var dep := String(dep_v)
			if not known.has(dep):
				return _fail("%s 依赖缺失 %s" % [id, dep])
	var indegree: Dictionary = {}
	var dependents: Dictionary = {}
	for id_v: Variant in known.keys():
		indegree[String(id_v)] = 0
		dependents[String(id_v)] = []
	for m in manifests:
		var id := String(m.get("id", ""))
		var seen: Dictionary = {}
		for dep_v: Variant in (m.get("depends", []) as Array):
			var dep := String(dep_v)
			if seen.has(dep):
				continue
			seen[dep] = true
			indegree[id] = int(indegree[id]) + 1
			dependents[dep].append(id)
	var ready: Array[Dictionary] = []
	var order: Array[Dictionary] = []
	for id_v: Variant in known.keys():
		var id := String(id_v)
		if int(indegree[id]) == 0:
			ready.append(by_id[id])
	while not ready.is_empty():
		var best_i := _pick(ready)
		var best: Dictionary = ready[best_i]
		ready.remove_at(best_i)
		order.append(best)
		var bid := String(best.get("id", ""))
		for child_v: Variant in dependents[bid]:
			var child := String(child_v)
			indegree[child] = int(indegree[child]) - 1
			if int(indegree[child]) == 0:
				ready.append(by_id[child])
	if order.size() != known.size():
		return _fail("依赖成环：%s" % _remaining(known, order))
	return {"ok": true, "order": order, "error": ""}

static func _pick(ready: Array[Dictionary]) -> int:
	var best_i := 0
	for i in range(1, ready.size()):
		if _before(ready[i], ready[best_i]):
			best_i = i
	return best_i

static func _before(a: Dictionary, b: Dictionary) -> bool:
	var pa := int(a.get("priority", 0))
	var pb := int(b.get("priority", 0))
	if pa != pb:
		return pa < pb
	return String(a.get("id", "")) < String(b.get("id", ""))

static func _remaining(known: Dictionary, order: Array[Dictionary]) -> String:
	var done: Dictionary = {}
	for m in order:
		done[String(m.get("id", ""))] = true
	var left := PackedStringArray()
	for id_v: Variant in known.keys():
		var id := String(id_v)
		if not done.has(id):
			left.append(id)
	return "、".join(left)

static func _fail(msg: String) -> Dictionary:
	return {"ok": false, "order": [], "error": msg}
