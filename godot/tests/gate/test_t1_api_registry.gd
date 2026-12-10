extends GutTest

var _leak_re: RegEx

func _ready() -> void:
	_leak_re = RegEx.new()
	_leak_re.compile("_Mc[A-Z]")

func test_registry_counts() -> void:
	var file := load("res://api_registry.json") as JSON
	assert_ne(file, null, "api_registry.json 可加载（JSON 资源）")
	if file == null:
		return
	var reg: Dictionary = file.data
	var classes: Array = reg["classes"]
	var missing := 0
	for c in classes:
		var cname: String = c["name"]
		var cpath: String = c["path"]
		if not ResourceLoader.exists(cpath):
			missing += 1
			continue
		var sc := load(cpath)
		assert_ne(sc, null, cpath + " 可加载")
		if sc == null:
			continue
		var methods := 0
		for m in sc.get_script_method_list():
			var mn := String(m["name"])
			if mn.begins_with("_"):
				continue
			if mn.begins_with("@"):
				continue
			methods += 1
			assert_false(_leak_re.search(str(m["return"].get("class_name", ""))) != null,
				cname + "." + mn + " 返回类型泄漏内部类")
			for a in m["args"]:
				assert_false(_leak_re.search(str(a.get("class_name", ""))) != null,
					cname + "." + mn + " 参数类型泄漏内部类")
		var sigs := 0
		for s in sc.get_script_signal_list():
			if not String(s["name"]).begins_with("_"):
				sigs += 1
		var props := 0
		var fields: Array = c.get("fields", [])
		for p in sc.get_script_property_list():
			if not (int(p["usage"]) & PROPERTY_USAGE_SCRIPT_VARIABLE):
				continue
			var pn := String(p["name"])
			if pn.begins_with("_") or fields.has(pn):
				continue
			props += 1
		var total := methods + sigs + props
		assert_true(total <= int(c["members"]),
			"%s 成员 %d > 登记 %d（func=%d signal=%d var=%d）" % [cname, total, int(c["members"]), methods, sigs, props])
	if missing > 0:
		print("T1 GUT: missing_in_repo=", missing, "/", classes.size(), "（W0 允许，W1+ 收紧）")
	assert_gt(classes.size() - missing, 0, "至少一个登记类在仓库可反射校验")
