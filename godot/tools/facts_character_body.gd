extends SceneTree

func _initialize() -> void:
	var b := CharacterBody3D.new()
	var names: Array[String] = [
		"step", "snap", "slide", "margin", "floor", "wall", "motion", "up_direction",
	]
	for p in b.get_property_list():
		var pname := String(p.name)
		var hit := false
		for n in names:
			if pname.contains(n):
				hit = true
				break
		if not hit:
			continue
		print("%s = %s" % [pname, str(b.get(pname))])
		if pname.contains("step"):
			print("STEP_PROPERTY: ", pname)
	var has_step := false
	for p in b.get_property_list():
		if String(p.name).contains("step"):
			has_step = true
			break
	if not has_step:
		print("NO_STEP_PROPERTY")
	b.free()
	quit(0)
