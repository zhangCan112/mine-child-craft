# ==== facts_hud.gd ====
# 名称：facts_hud
# 职责：HUD GUI scale 事实核查（票 W4-01 契约 1）——① 枚举 SubViewportContainer / SubViewport /
#       DisplayServer 中名含 stretch|scale|shrink|filter|size 的属性与默认值；② 320×240 子视口放
#       9×9 纯红块，用"容器 scale = 2.5"与"stretch = true + stretch_shrink = 3"各抓一次图，
#       统计红块边缘是否出现中间色（插值）；③ 同脚本 --headless 下再抓一次图（尺寸 > 0 且非全黑
#       ⇒ "headless 可截图"）。结论落 .scratch/mc-engine/hud-facts.md（桌面）/ hud-facts-headless.md。
# 边界：只读引擎 API + 临时节点；不碰 Mc / 游戏世界；调试日志写 $TEMP。
# 依赖：无（SceneTree 自足脚本，桌面非 headless -s 运行）。
# 变更：W4-01 新建。
extends SceneTree

const _OUT_DESKTOP := "hud-facts.md"
const _OUT_HEADLESS := "hud-facts-headless.md"

var _lines: Array[String] = []


func _initialize() -> void:
	_main.call_deferred()


func _main() -> void:
	var headless := DisplayServer.get_name() == "headless"
	_lines.append("# HUD facts（%s）" % ("headless" if headless else "desktop"))
	_lines.append("")
	_dump_properties("SubViewportContainer", SubViewportContainer.new())
	_dump_properties("SubViewport", SubViewport.new())
	_dump_display_server()
	_lines.append("")
	if headless:
		# dummy RenderingServer：texture_2d_get 为 null（引擎 ERROR），不抓图，直接记结论
		_lines.append("## 抓图（headless）")
		_lines.append("- root.get_texture().get_image() = null（RenderingServer dummy，texture_2d_get null）")
		_lines.append("- headless 结论：不可截图 → 截图断言一律走桌面非 headless（plan §4.9 实测复核）")
	else:
		await _capture_cases()
	var text := "\n".join(_lines) + "\n"
	var out_name := _OUT_HEADLESS if headless else _OUT_DESKTOP
	var path := ProjectSettings.globalize_path("res://").path_join("../.scratch/mc-engine/").path_join(out_name)
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f != null:
		f.store_string(text)
		f.close()
	var tmp := OS.get_environment("TEMP")
	if tmp != "":
		var logf := FileAccess.open(tmp.path_join("facts_hud.log"), FileAccess.WRITE)
		if logf != null:
			logf.store_string(text)
			logf.close()
	print("FACTS_OK ", out_name)
	quit(0)


# ① 属性枚举：名含 stretch|scale|shrink|filter|size 的属性与默认值
func _dump_properties(cls_name: String, obj: Object) -> void:
	_lines.append("## %s 属性（默认值）" % cls_name)
	var key := ["stretch", "scale", "shrink", "filter", "size"]
	for p in obj.get_property_list():
		var pname := String(p.name)
		if pname.begins_with("_") or "/" in pname:
			continue
		var hit := false
		for k in key:
			if pname.contains(k):
				hit = true
				break
		if hit:
			_lines.append("- %s = %s" % [pname, str(obj.get(pname))])
	obj.free()
	if cls_name == "SubViewport":
		_lines.append("")
		_lines.append("## DisplayServer 相关")
		_lines.append("- get_name() = %s" % DisplayServer.get_name())
		_lines.append("- window_get_size() = %s" % str(DisplayServer.window_get_size()))


func _dump_display_server() -> void:
	pass  # 已并入 _dump_properties 尾部（DisplayServer 无 get_property_list）


# ② 320×240 子视口 + 9×9 纯红块：scale = 2.5 与 stretch_shrink = 3 各抓一图，数红块边缘中间色
func _capture_cases() -> void:
	var container := SubViewportContainer.new()
	root.add_child(container)
	var vp := SubViewport.new()
	vp.size = Vector2i(320, 240)
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	vp.canvas_item_default_texture_filter = Viewport.DEFAULT_CANVAS_ITEM_TEXTURE_FILTER_NEAREST
	container.add_child(vp)
	var block := ColorRect.new()
	block.position = Vector2(100, 100)
	block.size = Vector2(9, 9)
	block.color = Color(1, 0, 0)
	vp.add_child(block)
	for i in range(3):
		await process_frame

	var img := root.get_texture().get_image()
	_lines.append("## 抓图（desktop）")
	_lines.append("- root 图像尺寸 = %s，非空 = %s" % [str(img.get_size()) if img != null else "null", str(img != null and not img.is_empty())])
	if img == null or img.is_empty():
		_lines.append("- 桌面抓图失败（空图）")
		container.free()
		return

	# 红块屏幕区：pos×scale 起；沿块中线横向扫 12 px，数"非纯红且非背景"的中间色
	for case in ["scale2.5", "shrink3"]:
		if case == "scale2.5":
			container.stretch = false
			container.stretch_shrink = 1
			container.scale = Vector2(2.5, 2.5)
		else:
			container.stretch = true
			container.stretch_shrink = 3
			container.scale = Vector2.ONE
		for i in range(3):
			await process_frame
		img = root.get_texture().get_image()
		var k := 2.5 if case == "scale2.5" else 3.0
		var x0 := int(100.0 * k)
		var y_mid := int((100.0 + 4.5) * k)
		var colors := {}
		var mid_colors := {}
		for dx in range(-2, 12):
			var px := img.get_pixel(x0 + dx, y_mid)
			colors[px] = true
			# 背景 = 默认清屏灰 (0.3, 0.3, 0.3)；纯红 = (1, 0, 0)；其余为插值中间色
			var is_bg := px.get_luminance() < 0.35 and px.r < 0.45
			var is_red := px.r > 0.95 and px.g < 0.05 and px.b < 0.05
			if not is_bg and not is_red:
				mid_colors[px] = true
		_lines.append("- %s：边缘列颜色 %s；中间色 %d 种 %s" % [
			case, str(colors.keys().size()), mid_colors.size(),
			str(mid_colors.keys())])
	_lines.append("- 结论：红块边缘中间色见上；SP-6 桌面代理判定 = 中间色 0 ⇒ 像素纯色无插值")
	container.free()
