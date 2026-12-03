# ==== check_addon_loads.gd ====
# 职责: headless 逐个 load() 指定目录下全部 .gd 脚本, 证明其可编译加载 (W0-08 验收 A12)
# 依赖: SceneTree 内建, 无外部依赖
# 边界: 只做加载校验, 不实例化, 不执行工具代码, 不修改任何文件
# 用法: Godot_console.exe --headless --path godot --log-file <log> -s res://tools/check_addon_loads.gd -- res://addons/wyvernbox
# ====
extends SceneTree

const DEFAULT_DIR := "res://addons/wyvernbox"


func _collect_gd_files(dir_path: String, out: Array) -> void:
	var dir := DirAccess.open(dir_path)
	if dir == null:
		printerr("CANNOT OPEN DIR: %s" % dir_path)
		return
	dir.list_dir_begin()
	var name := dir.get_next()
	while name != "":
		if name.begins_with("."):
			name = dir.get_next()
			continue
		var full := dir_path.path_join(name)
		if dir.current_is_dir():
			_collect_gd_files(full, out)
		elif name.ends_with(".gd"):
			out.append(full)
		name = dir.get_next()
	dir.list_dir_end()


func _init() -> void:
	var target := DEFAULT_DIR
	var args := OS.get_cmdline_user_args()
	if args.size() > 0:
		target = args[0]
	var files: Array = []
	_collect_gd_files(target, files)
	files.sort()
	var failed: Array = []
	for path in files:
		var s = load(path)
		if s == null:
			failed.append(path)
			continue
		var err: int = s.reload()
		if err != OK:
			failed.append(path)
			printerr("RELOAD FAILED (%d): %s" % [err, path])
	for path in failed:
		print("FAILED: %s" % path)
	print("LOADED %d FAILED %d" % [files.size() - failed.size(), failed.size()])
	quit(0 if failed.is_empty() else 1)
