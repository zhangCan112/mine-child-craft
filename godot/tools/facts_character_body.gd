# ==== facts_character_body.gd ====
# 名称：facts_character_body
# 职责：事实核查 —— 枚举 CharacterBody3D 属性表中与步高/贴地/滑动/边距/地板/墙/
#       运动相关的属性名与默认值，判定 4.7.2 是否存在原生"自动上台阶"属性。
# 边界：只读引擎 API，不改任何状态；结论供 W0-06 / spec §1.3 ② 引用。
# 依赖：无（SceneTree 自足脚本，-s 运行）。
# 变更：W0-06 新建。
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
